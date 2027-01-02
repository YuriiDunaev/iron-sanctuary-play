window.IronSanctuary = window.IronSanctuary || {};

(function (IS) {
  function SoundEngine() {
    this.ctx = null;
    this.ear = null;   // who listens: the tank of the player
    this.view = null;  // what of the field is seen: { camX, camY, viewW, viewH }
    this.place = null; // of what the walls of the floor are made: { wall, block }
    this.shell = null; // the shell that flies now, see playImpact
    // The player's switches outlive the page
    var kept = {};
    try { kept = JSON.parse(localStorage.getItem('iron_sanctuary_sound')) || {}; } catch (e) {}
    this.muted = kept.muted === true;
    this.musicMuted = kept.musicMuted === true;
    // 0.1..1; silence is the switch above, so turning it back on returns the same volume
    var level = function (v) { return typeof v === 'number' && v > 0 && v <= 1 ? v : 1; };
    this.volume = level(kept.volume);
    this.musicVolume = level(kept.musicVolume);
    this.out = null;
    this.noiseBuf = null;

    // Dynamic Gothic Soundtrack state
    this.musicMood = 'explore'; // 'explore' | 'combat' | 'boss'
    this.musicDucked = false;
    this.musicRunning = false;
    this.musicStep = 0;
    this.musicTimer = null;
    this.musicMaster = null;
    this.musicFilter = null;
    this.musicDelay = null;
    this.droneGain = null;
    this.droneOscs = [];
  }

  SoundEngine.prototype.init = function () {
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume(); // also 'interrupted', after a call on an iPhone
      if (!this.musicRunning) this._startMusicEngine();
      return;
    }
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.out = this.ctx.createGain(); // everything goes through the volume
    this.out.gain.value = this.volume;
    this.out.connect(this.ctx.destination);

    // Prebuild white noise buffer for explosions, brick crumble & industrial drums
    var sr = this.ctx.sampleRate;
    var buf = this.ctx.createBuffer(1, sr * 1.2, sr);
    var data = buf.getChannelData(0);
    for (var i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuf = buf;
    this._startEffects();
    this._startMusicEngine();
  };

  // A key of the fight: the game may go on without a single click, after its own update too
  SoundEngine.prototype.wake = function () {
    if (!this.ctx || this.ctx.state !== 'running') this.init();
  };

  // The page is away: no music from a pocket
  SoundEngine.prototype.pageHidden = function (away) {
    if (!this.ctx) return;
    var change = away ? this.ctx.suspend() : this.ctx.resume();
    if (change && change.catch) change.catch(function () {}); // refused: the next touch wakes it
  };

  SoundEngine.prototype._saveSwitches = function () {
    try {
      localStorage.setItem('iron_sanctuary_sound', JSON.stringify({
        muted: this.muted, musicMuted: this.musicMuted, volume: this.volume, musicVolume: this.musicVolume
      }));
    } catch (e) {}
  };

  SoundEngine.prototype.toggleMute = function () {
    this.muted = !this.muted;
    this._saveSwitches();
    this._updateMusicMix();
    return this.muted;
  };

  // v: 0..1, 0 is silence. music: only the music, otherwise everything
  SoundEngine.prototype.setVolume = function (v, music) {
    this[music ? 'musicMuted' : 'muted'] = v <= 0;
    if (v > 0) this[music ? 'musicVolume' : 'volume'] = Math.min(1, v);
    if (this.out) this.out.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    this._saveSwitches();
    this._updateMusicMix();
  };

  SoundEngine.prototype.toggleMusicMute = function () {
    this.musicMuted = !this.musicMuted;
    this._saveSwitches();
    this._updateMusicMix();
    return this.musicMuted;
  };

  SoundEngine.prototype.setMusicState = function (mood, ducked) {
    var nextMood = mood || 'explore';
    var nextDuck = !!ducked;
    if (this.musicMood === nextMood && this.musicDucked === nextDuck) return;
    this.musicMood = nextMood;
    this.musicDucked = nextDuck;
    this._updateMusicMix();
  };

  SoundEngine.prototype._updateMusicMix = function () {
    if (!this.ctx || !this.musicMaster || !this.musicFilter) return;
    var t = this.ctx.currentTime;
    var off = this.muted || this.musicMuted;
    var baseVol = this.musicMood === 'boss' ? 0.24 : (this.musicMood === 'combat' ? 0.20 : 0.16);
    var targetVol = off ? 0.0001 : (this.musicDucked ? baseVol * 0.42 : baseVol) * this.musicVolume;
    var targetCut = this.musicMood === 'boss' ? 2400 : (this.musicMood === 'combat' ? 1450 : 720);
    if (this.musicDucked) targetCut = Math.min(targetCut, 540);
    this.musicMaster.gain.cancelScheduledValues(t);
    this.musicMaster.gain.setTargetAtTime(targetVol, t, 0.25);
    this.musicFilter.frequency.cancelScheduledValues(t);
    this.musicFilter.frequency.setTargetAtTime(targetCut, t, 0.35);
    if (this.droneGain) {
      var dVol = off ? 0.0001 : (this.musicMood === 'boss' ? 0.22 : 0.16);
      this.droneGain.gain.cancelScheduledValues(t);
      this.droneGain.gain.setTargetAtTime(dVol, t, 0.4);
    }
  };

  SoundEngine.prototype._startMusicEngine = function () {
    if (!this.ctx || this.musicRunning) return;
    this.musicRunning = true;

    // Master gothic music bus: warm lowpass + cathedral echo delay
    this.musicFilter = this.ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 720;
    this.musicFilter.Q.value = 1.4;

    this.musicMaster = this.ctx.createGain();
    this.musicMaster.gain.value = (this.muted || this.musicMuted) ? 0.0001 : 0.16 * this.musicVolume;

    // Subtle cathedral echo feedback loop
    var delay = this.ctx.createDelay(1.0);
    delay.delayTime.value = 0.31;
    var fb = this.ctx.createGain();
    fb.gain.value = 0.32;
    var wet = this.ctx.createGain();
    wet.gain.value = 0.28;
    var echoLp = this.ctx.createBiquadFilter();
    echoLp.type = 'lowpass';
    echoLp.frequency.value = 1100;

    this.musicFilter.connect(this.musicMaster);
    this.musicFilter.connect(delay);
    delay.connect(echoLp);
    echoLp.connect(fb);
    fb.connect(delay);
    echoLp.connect(wet);
    wet.connect(this.musicMaster);
    var beside = this.ctx.createGain(); // the effects are louder than the music was made for
    beside.gain.value = 1.7;
    this.beside = beside;
    this.musicMaster.connect(beside);
    beside.connect(this.out);

    // Continuous dark cathedral drone pad (D2 + A2 detuned low saw/triangle)
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = (this.muted || this.musicMuted) ? 0.0001 : 0.16;
    var droneLp = this.ctx.createBiquadFilter();
    droneLp.type = 'lowpass';
    droneLp.frequency.value = 260;
    this.droneGain.connect(droneLp);
    droneLp.connect(this.musicMaster);

    var droneFreqs = [73.42, 73.78, 110.0]; // D2, D2+detune, A2
    for (var i = 0; i < droneFreqs.length; i++) {
      var osc = this.ctx.createOscillator();
      osc.type = i === 2 ? 'triangle' : 'sawtooth';
      osc.frequency.value = droneFreqs[i];
      var g = this.ctx.createGain();
      g.gain.value = i === 2 ? 0.24 : 0.28;
      osc.connect(g);
      g.connect(this.droneGain);
      osc.start();
      this.droneOscs.push(osc);
    }

    var self = this;
    function tick() {
      if (!self.musicRunning) return;
      if (self.ctx.state === 'running') self._musicStepTick(); // notes of a stopped clock would all sound at once
      var bpm = self.musicMood === 'boss' ? 124 : (self.musicMood === 'combat' ? 110 : 92);
      var stepMs = Math.round((60000 / bpm) / 4); // 16th-note pulse
      self.musicTimer = setTimeout(tick, stepMs);
    }
    tick();
  };

  SoundEngine.prototype._musicNote = function (freq, dur, type, vol) {
    if (!this.ctx || !this.musicFilter || this.muted || this.musicMuted) return;
    var t = this.ctx.currentTime;
    var osc = this.ctx.createOscillator();
    var gain = this.ctx.createGain();
    osc.type = type || 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(gain);
    gain.connect(this.musicFilter);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };

  SoundEngine.prototype._musicKick = function (vol) {
    if (!this.ctx || !this.musicMaster || this.muted || this.musicMuted) return;
    var t = this.ctx.currentTime;
    var osc = this.ctx.createOscillator();
    var g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.14);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    osc.connect(g);
    g.connect(this.musicMaster);
    osc.start(t);
    osc.stop(t + 0.18);
  };

  SoundEngine.prototype._musicAnvilSnare = function (vol) {
    if (!this.ctx || !this.musicMaster || !this.noiseBuf || this.muted || this.musicMuted) return;
    var t = this.ctx.currentTime;
    var src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    var bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, t);
    bp.Q.value = 1.6;
    var g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.musicMaster);
    src.start(t);
    src.stop(t + 0.15);
  };

  SoundEngine.prototype._musicStepTick = function () {
    if (this.muted || this.musicMuted || !this.ctx || this.ctx.state !== 'running') return;
    var step = this.musicStep % 32;
    this.musicStep++;

    // D Phrygian / Gothic Minor scale frequencies
    var bassSeq = [
      73.42, 73.42, 73.42, 73.42,  73.42, 73.42, 87.31, 82.41, // D2 -> F2 -> E2
      73.42, 73.42, 73.42, 73.42,  116.54, 110.0, 98.0, 87.31  // D2 -> Bb2 -> A2 -> G2 -> F2
    ];
    var arpExplore = [
      293.66, 0, 0, 349.23, 0, 0, 440.0, 0,
      329.63, 0, 0, 0, 466.16, 0, 440.0, 0,
      293.66, 0, 0, 349.23, 0, 0, 523.25, 0,
      466.16, 0, 440.0, 0, 349.23, 0, 0, 0
    ];
    var arpBoss = [
      293.66, 311.13, 440.0, 293.66, 466.16, 440.0, 349.23, 311.13,
      293.66, 440.0, 587.33, 466.16, 440.0, 349.23, 329.63, 311.13
    ];

    var barStep = step % 16;
    var mood = this.musicMood;

    // 1. Driving Bass Ostinato
    if (mood === 'explore') {
      if (barStep % 4 === 0) this._musicNote(bassSeq[barStep], 0.42, 'triangle', 0.24);
    } else if (mood === 'combat') {
      if (barStep % 2 === 0) this._musicNote(bassSeq[barStep], 0.20, 'sawtooth', 0.26);
    } else {
      // Boss: relentless 16th industrial dieselpunk bass!
      this._musicNote(bassSeq[barStep], 0.14, 'sawtooth', barStep % 4 === 0 ? 0.34 : 0.22);
    }

    // 2. Gothic Cathedral Arpeggio / Organ Melody
    if (mood === 'explore') {
      var eNote = arpExplore[step];
      if (eNote) this._musicNote(eNote, 0.55, 'triangle', 0.13);
    } else if (mood === 'combat') {
      var cNote = arpExplore[step];
      if (cNote) {
        this._musicNote(cNote, 0.32, 'triangle', 0.16);
        if (barStep % 4 === 0) this._musicNote(cNote * 1.5, 0.24, 'sine', 0.08);
      }
    } else {
      // Boss: dramatic Phrygian organ lead + low brass fifths on downbeats!
      if (barStep % 2 === 0) this._musicNote(arpBoss[barStep], 0.22, 'sawtooth', 0.17);
      if (barStep === 0 || barStep === 8) {
        this._musicNote(146.83, 0.65, 'sawtooth', 0.22); // D3
        this._musicNote(220.0, 0.65, 'sawtooth', 0.16);  // A3 power fifth
      }
    }

    // 3. Industrial War Percussion (Combat & Boss only!)
    if (mood === 'combat') {
      if (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14) this._musicKick(0.45);
      if (barStep === 4 || barStep === 12) this._musicAnvilSnare(0.18);
    } else if (mood === 'boss') {
      if (barStep === 0 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 10 || barStep === 14) this._musicKick(0.58);
      if (barStep === 4 || barStep === 12) this._musicAnvilSnare(0.28);
      if (barStep % 2 === 1) this._musicAnvilSnare(0.06); // metallic hi-hat drive
    }
  };

  // ==================== EFFECTS (specs/rich-sound) ====================
  // An effect is made of layers, and every layer goes through _layer: a click, a body, a deep blow, steel, rubble.
  // They meet in one bus with a soft ceiling and a short echo. The music has its own way.
  var BUSY = 40, FULL = 64;   // layers at once: from BUSY on no tails, from FULL on nothing but short ones
  var MADE = 1.8;             // the plain tones and noises beside the layers
  var SOFT = {};
  var CEIL = new Float32Array(2048); // straight up to 0.7, then it bends
  for (var ci = 0; ci < 2048; ci++) { var cx = ci / 1023.5 - 1, ca = Math.abs(cx); CEIL[ci] = (ca < 0.7 ? ca : 0.7 + 0.25 * Math.tanh((ca - 0.7) / 0.25)) * (cx < 0 ? -1 : 1); }
  var BUSES = {
    danger: { eq: [['highpass', 110], ['highpass', 110]] }, // no booming: what is under it only hums on a phone and drones in headphones
    own:    { eq: [['highpass', 110], ['highpass', 110], ['peaking', 2400, 5]], echo: 1 },
    boom:   { eq: [['highpass', 110], ['highpass', 110]], echo: 1 },
    hits:   { eq: [['highpass', 170]] },
    far:    { eq: [['highpass', 160], ['lowpass', 2600]] }, // walls and the helpers of the player
    foe:    { eq: [['highpass', 130], ['lowpass', 6500]], echo: 0.7 }, // the guns of enemies
    gain:   { eq: [['highpass', 250]] }                     // loot, gold, rows, levels
  };

  function soft(k) {
    if (!SOFT[k]) {
      var c = SOFT[k] = new Float32Array(1024);
      for (var i = 0; i < 1024; i++) c[i] = Math.tanh(k * (i / 511.5 - 1)) / Math.tanh(k);
    }
    return SOFT[k];
  }

  // Its own random numbers: those of the game belong to the run
  var seed = Date.now() % 2147483646 + 1;
  function rnd() { return (seed = seed * 16807 % 2147483647) / 2147483647; }
  function about(v, k) { return v * (1 + (rnd() * 2 - 1) * k); }
  function one(list) { return list[Math.floor(rnd() * list.length)]; }

  // A gun and a blow begin with their stroke: in some recordings it comes up to 50 ms after the first noise, and the picture does not wait.
  // Where the sound first reaches half of its strength, by pieces of 2 ms
  var STRIKES = /^(gun|pump|sniper|auto|smg|cannon|boom|zap|plate|slab|arm|thunder)_?/;
  function stroke(x, from, rate) {
    var W = Math.round(rate * 0.002), end = Math.min(x.length - W, from + rate * 0.3), e = [], top = 0, n, k, sum;
    for (n = from; n < end; n += W) {
      for (sum = 0, k = n; k < n + W; k++) sum += x[k] * x[k];
      e.push(sum);
      top = Math.max(top, sum);
    }
    for (n = 0; n < e.length && e[n] < top * 0.25; n++);
    return from + (n < e.length ? n : 0) * W;
  }

  SoundEngine.prototype._startEffects = function () {
    var ctx = this.ctx, sr = ctx.sampleRate, i;
    var deep = ctx.createBuffer(1, sr * 2, sr), d = deep.getChannelData(0), v = 0;
    for (i = 0; i < d.length; i++) {
      v = (v + 0.02 * (rnd() * 2 - 1)) / 1.02;
      d[i] = v * 3.5;
    }
    this.deepBuf = deep;

    // The echo of the place: two walls, then a dark tail, not the same in both ears
    var ir = ctx.createBuffer(2, Math.floor(sr * 0.9), sr);
    for (var c = 0; c < 2; c++) {
      var e = ir.getChannelData(c), lp = 0;
      for (i = Math.floor(sr * 0.012); i < e.length; i++) {
        lp += (0.5 * Math.exp(-3 * i / sr) + 0.04) * (rnd() * 2 - 1 - lp);
        e[i] = lp * Math.exp(-6 * i / sr);
      }
      e[Math.floor((0.031 + c * 0.006) * sr)] += 0.8;
      e[Math.floor((0.067 - c * 0.009) * sr)] += 0.5;
    }

    // Each kind of sound has its own way, its own range and its own ducking; they meet before one limiter that works only on peaks
    var all = this.fx = ctx.createGain(), limit = ctx.createDynamicsCompressor(), top = ctx.createWaveShaper(), end = ctx.createGain();
    var echo = ctx.createConvolver(), thin = ctx.createBiquadFilter(), wet = ctx.createGain(), self = this;
    all.gain.value = 0.62;
    limit.threshold.value = -8; limit.knee.value = 4; limit.ratio.value = 12; limit.attack.value = 0.002; limit.release.value = 0.1;
    end.gain.value = 0.85; // takes back the make-up gain of the browser
    top.curve = CEIL;
    echo.buffer = ir; thin.type = 'highpass'; thin.frequency.value = 250; wet.gain.value = 0.14;
    thin.connect(echo); echo.connect(wet); wet.connect(all);
    all.connect(limit); limit.connect(end); end.connect(top); top.connect(this.out);
    this.bus = {}; this._voices = {}; this._down = {};
    var hall = this.hall = ctx.createGain(); // the guns of a boss roll away; the other signs of danger stay dry and clear
    hall.gain.value = 2.2;
    hall.connect(thin);
    Object.keys(BUSES).forEach(function (id) {
      var b = BUSES[id], first = ctx.createGain(), last = ctx.createGain(), node = first;
      (b.eq || []).forEach(function (q) {
        var f = ctx.createBiquadFilter();
        f.type = q[0]; f.frequency.value = q[1];
        if (q[2]) f.gain.value = q[2];
        node.connect(f); node = f;
      });
      node.connect(last); last.connect(all);
      if (b.echo) { var send = ctx.createGain(); send.gain.value = b.echo; last.connect(send); send.connect(thin); }
      self.bus[id] = { in: first, out: last };
    });

    // The recordings. Until they are read, and where they cannot be, the made sounds are heard in their place
    var files = IS.SOUND_FILES || {};
    this.recs = {};
    Object.keys(files).forEach(function (name, i) {
      setTimeout(read, 10 * Math.floor(i / 4), name); // a few at a time: the first press must not stop the picture
    });
    function read(name) {
      var raw = atob(files[name]), bytes = new Uint8Array(raw.length);
      for (var k = 0; k < raw.length; k++) bytes[k] = raw.charCodeAt(k);
      var none = function () {}, work = ctx.decodeAudioData(bytes.buffer, function (buf) { // the old form of the call: Safari before 14.1 has no other
        var x = buf.getChannelData(0), most = 0, s = 0, n;
        for (n = 0; n < x.length; n++) most = Math.max(most, Math.abs(x[n]));
        while (s < x.length && Math.abs(x[s]) < most * 0.03) s++;
        if (STRIKES.test(name)) s = stroke(x, s, buf.sampleRate);
        self.recs[name] = { buf: buf, from: Math.max(0, s / buf.sampleRate - 0.001) }; // AAC begins with silence
      }, none);
      if (work && work.catch) work.catch(none); // the new form tells of a failure a second time
    }
  };

  // Where the next sound comes from: its side and how near it is. Only for that one
  SoundEngine.prototype.at = function (x, y) {
    var ear = this.ear;
    if (!ear) return this;
    this._pan = Math.max(-0.7, Math.min(0.7, (x - ear.x) / 600));
    this._far = Math.hypot(x - ear.x, y - ear.y);
    // Off the screen. At the edge of the map, as beside the Eagle, the player is not in the middle of it
    var view = this.view || { camX: ear.x - 640, camY: ear.y - 400, viewW: 1280, viewH: 800 };
    this._off = x < view.camX - 40 || x > view.camX + view.viewW + 40 || y < view.camY - 40 || y > view.camY + view.viewH + 40;
    this._near = 1 / (1 + Math.pow(Math.max(0, this._far - 120) / 330, 1.5)); // -3 dB at 300, -6 at 450, -9 at 600
    return this;
  };

  // kind: 'tone' (from, to, wave), 'noise' (f, to, type, q, deep), 'rec' (name, rate).
  // at, dur, g, rise in seconds and levels, drive: how rough. Answers whether it is heard
  SoundEngine.prototype._layer = function (kind, o) {
    var ctx = this.ctx;
    if (this.muted || !ctx || !this.fx) return false;
    var rec = kind === 'rec' && this.recs[o.name], busy = this._busy || 0;
    if (kind === 'rec' && !rec) return false;
    var dur = rec ? Math.min(o.dur || 9, (rec.buf.duration - rec.from - (o.skip || 0)) / (o.rate || 1)) : o.dur, lead = this._lead;
    if (lead && lead.brief) { // one of many: only its beginning
      if (o.at > lead.brief * 0.75) return true;
      dur = Math.min(dur, lead.brief);
    }
    if (busy >= FULL && dur > 0.15 || busy >= BUSY && dur > 0.5) return true; // dropped on purpose: nothing has to stand in for it
    var t = ctx.currentTime + (o.at || 0) + ((lead && lead.wait) || 0), g = o.g * (this._up || 1), src, line, next;
    var add = function (node) { line.connect(node); line = node; };
    if (kind === 'tone') {
      src = ctx.createOscillator();
      src.type = o.wave || 'sine';
      src.frequency.setValueAtTime(o.from, t);
      if (o.to && o.to !== o.from) src.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur * (o.glide || 1));
    } else {
      src = ctx.createBufferSource();
      src.buffer = rec ? rec.buf : o.deep ? this.deepBuf : this.noiseBuf;
      if (rec) src.playbackRate.value = o.rate || 1;
      else src.loop = true;
    }
    line = src;
    if (o.f) {
      next = ctx.createBiquadFilter();
      next.type = o.type || 'lowpass';
      next.Q.value = o.q || 0.7;
      next.frequency.setValueAtTime(o.f, t);
      // `to` moves the filter of a tone as well: an engine that is revved gets duller. So it was heard and chosen
      next.frequency.exponentialRampToValueAtTime(Math.max(60, o.to || o.f), t + dur * 0.7);
      add(next);
    }
    if (o.drive) {
      next = ctx.createWaveShaper();
      next.curve = soft(o.drive);
      add(next);
    }
    next = ctx.createGain();
    var rise = o.rise || 0.001;
    next.gain.setValueAtTime(0.0001, t);
    next.gain.linearRampToValueAtTime(g, t + rise);
    if (rec && !o.dur && !(lead && lead.brief)) next.gain.setValueAtTime(g, t + Math.max(rise, dur - 0.02)); // a recording ends by itself
    else {
      if (o.hold) next.gain.setValueAtTime(g, t + Math.max(rise, dur - 0.14)); // even to the end, not a stroke
      next.gain.exponentialRampToValueAtTime(Math.max(0.0001, g * 0.006), t + Math.max(rise + 0.01, dur));
    }
    next.gain.linearRampToValueAtTime(0.00001, t + Math.max(rise + 0.01, dur) + 0.01);
    add(next);
    var voice = lead && lead.voice, self = this;
    line.connect(voice ? voice.in : this.fx);
    if (voice) voice.n++;
    this._busy = busy + 1;
    src.onended = function () { self._busy--; line.disconnect(); if (voice && !--voice.n) voice.out.disconnect(); };
    if (rec) src.start(t, rec.from + (o.skip || 0));
    else if (kind === 'noise') src.start(t, rnd());
    else src.start(t);
    src.stop(t + dur + 0.02);
    return true;
  };

  SoundEngine.prototype._tone = function (from, to, dur, wave, g, at) {
    this._layer('tone', { from: from, to: to, dur: dur, wave: wave || 'square', g: (g || 0.12) * MADE, at: at });
  };

  SoundEngine.prototype._noise = function (dur, f, g, type, at) {
    this._layer('noise', { f: f || 800, to: (f || 800) * 0.2, dur: dur, type: type, g: (g || 0.16) * MADE, at: at });
  };

  // ---------- Parts that many sounds are made of ----------
  // Recordings of one set that were made louder or quieter than the others of it
  var TAKES = { ping_b: 0.33, plate_c: 0.5, plate_a: 1.25, arm_c: 0.65, bone_a: 1.8, bone_c: 0.6, tin_b: 0.55, ice_a: 1.5, ice_b: 0.7, drum_a: 0.45, drum_b: 1.6, slab: 0.78, slab_b: 1.35, zap_a: 1.5, zap_b: 1.5, zap_c: 0.42 };

  SoundEngine.prototype._rec = function (names, g, o) {
    var name = typeof names === 'string' ? names : one(names);
    return this._layer('rec', Object.assign({}, o, { name: name, g: g * (name === names ? 1 : TAKES[name] || 1), rate: about((o && o.rate) || 1, 0.06) }));
  };

  SoundEngine.prototype._click = function (g, f) { this._layer('noise', { f: f || 2600, type: 'highpass', dur: 0.016, g: g }); };

  SoundEngine.prototype._body = function (g, f, to, dur, drive, at) { this._layer('noise', { f: about(f, 0.08), to: this._real() ? Math.max(to, f * 0.45) : to, dur: dur, g: g, drive: drive, at: at }); };

  // The first hundredth of a second of a blow, for what has no real shot in it
  SoundEngine.prototype._stroke = function (g, f) {
    this._layer('noise', { f: 9000, dur: 0.012, g: g });
    this._layer('noise', { f: f, to: f * 0.5, type: 'bandpass', q: 0.8, dur: 0.05, g: g * 1.3, drive: 2 });
  };

  // The blow that is felt: a deep tone that falls
  // Only where the recordings cannot be read: a made tone that falls is no gun (the owner, 2027-01-01)
  SoundEngine.prototype._blow = function (g, from, to, dur, at) { if (!this._real()) this._layer('tone', { from: about(from, 0.05), to: to, glide: 0.6, dur: dur, g: g, drive: 1.8, at: at }); };

  SoundEngine.prototype._rumble = function (g, f, dur, at) {
    if (this._real()) this._layer('noise', { f: f * 1.3, type: 'bandpass', dur: dur, g: g * 0.22, at: at }); // air and fire, it stays where it is
    else this._layer('noise', { deep: true, f: f, to: f * 0.12, dur: dur, g: g, at: at });
  };

  SoundEngine.prototype._real = function () { return !!(this.recs && this.recs.cannon_a); };

  // Metal rings with tones that do not fit each other, the high ones die first
  var RING = [[1, 1], [1.47, 0.8], [2.09, 0.7], [2.56, 0.55], [3.39, 0.45]];
  SoundEngine.prototype._ring = function (g, f, dur, at) {
    f = about(f, 0.04);
    for (var i = 0; i < RING.length; i++) this._layer('tone', { from: f * RING[i][0], dur: dur / (1 + i * 0.55), g: g * RING[i][1], at: at });
  };

  // Something loose trembles: short rings, each weaker than the last
  SoundEngine.prototype._rattle = function (g, f, n, gap, dur) {
    for (var i = 0; i < n; i++) this._ring(g * Math.pow(0.8, i), f * (1 + (i % 2) * 0.12), dur, about(i * gap, 0.15));
  };

  // Small pieces fall, each with its own little sound
  SoundEngine.prototype._crumbs = function (g, f, n, over, at) {
    for (var i = 0; i < n; i++) {
      var part = i / n;
      this._layer('noise', { f: about(f, 0.5), type: 'bandpass', q: 2.2, dur: about(0.045, 0.5), g: about(g * (1 - part * 0.7), 0.4), at: (at || 0) + Math.pow(part, 1.5) * over + rnd() * 0.02 });
    }
  };

  // ---------- Shots (specs/real-guns) ----------
  // Real shots of rifles and shotguns, made lower and denser: drive lifts what comes after the stroke. Each begins with a stroke,
  // the rest says what gun it is. What stands after a failed _rec is heard where the recordings cannot be read
  var SHOTS = {
    standard: function () {
      if (!this._rec(['pump_a', 'pump_b'], 0.55, { rate: 0.5, dur: 0.28, drive: 4 })) this._body(0.5, 5200, 240, 0.24, 4);
      this._rec('gun_b', 0.5, { rate: 0.6, dur: 0.3, drive: 3 });
      this._rec('cannon_low', 0.16, { rate: 1.1, dur: 0.3, at: 0.02 });
      this._blow(0.42, 150, 44, 0.26);
    },
    twin: function () { // two barrels one after another
      for (var i = 0; i < 2; i++) {
        if (!this._rec(['gun_a', 'auto_a'], 0.5, { rate: 0.72, dur: 0.16, drive: 4, at: i * 0.06 })) this._body(0.36, 5600, 380, 0.15, 4, i * 0.06);
        this._rec('pump_a', 0.35, { rate: 0.62, dur: 0.14, drive: 3, at: i * 0.06 });
      }
    },
    heavy: function () { // it rolls away, then the breech
      this._stroke(0.9, 700); // the recordings are so slow here that their own stroke is late
      if (!this._rec(['pump_a', 'pump_b'], 0.7, { rate: 0.44, dur: 0.5, drive: 5 })) this._body(0.6, 3800, 150, 0.36, 6);
      this._rec('gun_b', 0.65, { rate: 0.5, dur: 0.55, drive: 4 });
      if (!this._rec('cannon_low', 0.35, { rate: 0.9, dur: 0.9, at: 0.02 })) this._rumble(0.7, 700, 1.1, 0.03);
      this._blow(0.7, 118, 31, 0.5);
      this._rec('latch', 0.1, { rate: 0.75, at: 0.4, dur: 0.35 });
    },
    ball: function () { // black powder: a wide clap
      if (!this._rec('pump_far', 0.7, { rate: 0.42, dur: 0.6, drive: 4 })) this._body(0.35, 1500, 180, 0.3, 3);
      if (!this._rec('cannon_low', 0.55, { rate: 0.8, dur: 1, at: 0.01 })) this._rumble(0.7, 800, 0.9);
      this._body(0.2, 900, 400, 0.35, 2, 0.02);
      this._blow(0.6, 105, 34, 0.42);
    },
    mortar: function () { // dull, in a thick pipe; the plate hits the ground
      if (!this._rec('pump_b', 0.8, { rate: 0.55, dur: 0.3, drive: 4, f: 1500 })) this._body(0.5, 2200, 260, 0.2, 4);
      this._rec('drum_a', 0.3, { rate: 0.7, dur: 0.3 });
      if (!this._rec('cannon_low', 0.3, { rate: 1, dur: 0.6, at: 0.03 })) this._rumble(0.5, 700, 0.8, 0.02);
      this._blow(0.6, 135, 40, 0.16);
      this._rec('plate_b', 0.12, { rate: 0.6, at: 0.06, dur: 0.35 });
    },
    shotgun: function () { // wide, then the bolt
      if (!this._rec('pump_far', 0.6, { rate: 0.82, dur: 0.4, drive: 3 })) this._body(0.6, 4600, 300, 0.22, 6);
      this._rec(['pump_a', 'pump_b'], 0.55, { rate: 0.66, dur: 0.3, drive: 4 });
      this._blow(0.45, 145, 46, 0.24);
      this._rec('bolt', 0.2, { rate: 1.1, at: 0.24, dur: 0.3 });
    },
    gatling: function () {
      if (!this._rec(['auto_a', 'auto_b'], 0.5, { rate: 0.85, dur: 0.1, drive: 3 })) this._body(0.32, 4200, 420, 0.09, 4);
      this._rec('pump_a', 0.2, { rate: 0.9, dur: 0.06, drive: 2 });
    },
    rockets: function () { // it is lit with a pop, roars and flies away
      if (!this._rec('pump_a', 0.45, { rate: 0.75, dur: 0.16, drive: 3 })) this._body(0.35, 3000, 300, 0.12, 4);
      if (!this._rec('rocket', 0.85, { skip: 0.12, dur: 0.75 })) this._layer('noise', { f: 2600, to: 500, type: 'bandpass', dur: 0.8, rise: 0.02, g: 0.5, drive: 3 });
    },
    flame: function () { // it breathes, no stroke
      this._layer('noise', { f: 620, to: 1300, type: 'bandpass', dur: 0.36, rise: 0.02, g: 0.3, drive: 2 });
      this._layer('noise', { f: 2600, to: 1500, type: 'bandpass', dur: 0.3, rise: 0.03, g: 0.08 });
      this._rumble(0.3, 900, 0.34);
    },
    rail: function () { // the crack of a rifle and a discharge
      if (!this._rec('sniper', 0.55, { rate: 1.15, dur: 0.14, drive: 3 })) this._body(0.4, 6000, 500, 0.18, 5);
      this._rec('gun_c', 0.45, { rate: 0.8, dur: 0.3, drive: 3 });
      if (!this._rec('zap_a', 0.35, { rate: 1.3, dur: 0.22 })) this._crackle(0.3, 7, 0.07);
    },
    lightning: function () { // the air cracks, then it thunders
      this._stroke(0.8, 2200);
      if (!this._rec(['zap_a', 'zap_b', 'zap_c'], 0.8, { dur: 0.42 })) this._crackle(0.3, 7, 0.16);
      if (!this._rec('thunder', 0.3, { rate: 1.25, dur: 0.55, at: 0.02 })) this._rumble(0.3, 700, 0.5, 0.02); // short: the next one comes in half a second
    },
    plasma: function () { // a short shot with a discharge
      if (!this._rec('gun_a', 0.35, { rate: 0.95, dur: 0.14, drive: 2 })) this._body(0.4, 1500, 260, 0.16, 4);
      if (!this._rec(['zap_a', 'zap_b'], 0.5, { rate: 0.9, dur: 0.22 })) this._crackle(0.12, 3, 0.1);
    },
    beam: function () { // it burns without a break: every call takes over from the one before, from another place of the recording
      var now = this.ctx.currentTime, lit = now - (this._ray === undefined ? -9 : this._ray) < 1;
      this._ray = now;
      if (!this._rec('arc', 0.012, { dur: 0.75, rise: 0.06, hold: true, skip: rnd() * 0.8, f: 7500 })) this._layer('noise', { f: 5200, type: 'bandpass', dur: 0.6, rise: 0.06, hold: true, g: 0.01 });
      this._rec('mains', 0.12, { f: 240, dur: 0.75, rise: 0.06, hold: true, skip: rnd() * 0.3, rate: 1.5 });
      if (lit) return;
      this._rec(['zap_a', 'zap_b'], 0.6, { rate: 1.3, dur: 0.16 }); // it is lit
      this._blow(0.7, 140, 48, 0.14);
    },
    orb: function () { // a dull push, a ball of sparks is let go
      this._rec('pump_b', 0.45, { rate: 0.55, dur: 0.25, drive: 3, f: 1800 });
      if (!this._rec('zap_c', 0.6, { rate: 0.75, dur: 0.5 })) this._crackle(0.16, 6, 0.3);
      this._buzz(0.1, 78, 0.45, 0.02, 0.03);
    },
    frost: function () { // a light shot and ice
      if (!this._rec('smg', 0.4, { rate: 0.75, dur: 0.14, drive: 2 })) this._ring(0.022, 2100, 0.22);
      this._rec('ice_c', 0.35, { rate: 1.25, dur: 0.2 });
      this._layer('noise', { f: 6500, to: 2600, type: 'bandpass', dur: 0.18, g: 0.12 });
    },
    shard: function () { // a shot, glass breaks
      if (!this._rec('pump_a', 0.55, { rate: 0.72, dur: 0.25, drive: 3 })) this._body(0.3, 4500, 600, 0.12, 3);
      if (!this._rec(['ice_b', 'ice_c'], 0.45, { rate: 1.05, dur: 0.4 })) this._ring(0.04, 2300, 0.2);
    },
    disc: function () { // a light push, the saw flies away and sings
      this._rec('gun_a', 0.3, { rate: 0.95, dur: 0.14, drive: 2 });
      if (!this._rec('tin_c', 0.35, { rate: 0.9, dur: 0.25 })) this._ring(0.04, 1500, 0.2);
      this._layer('noise', { f: 5200, to: 3400, type: 'bandpass', q: 3, dur: 0.38, g: 0.22 });
      this._ring(0.02, 1480, 0.3);
    },
    harpoon: function () { // a dull push, a lock, the cable runs
      if (!this._rec('pump_b', 0.55, { rate: 0.68, dur: 0.2, drive: 3, f: 2600 })) this._body(0.35, 3000, 500, 0.14, 4);
      if (!this._rec('latch', 0.4, { rate: 1.1, dur: 0.25 })) this._ring(0.05, 700, 0.2);
      this._layer('noise', { f: 2200, to: 1500, type: 'bandpass', q: 1.3, dur: 0.4, at: 0.04, g: 0.12 });
    },
    drill: function () { // a heavy shot and teeth
      if (!this._rec('gun_c', 0.55, { rate: 0.58, dur: 0.35, drive: 4 })) this._body(0.35, 3600, 420, 0.16, 4);
      this._rec('pump_a', 0.3, { rate: 0.5, dur: 0.25, drive: 3 });
      this._teeth(0.2, 2300, 8, 0.34);
    },
    acid: function () { // a wet push and a splash
      this._rec('pump_a', 0.45, { rate: 0.7, dur: 0.14, drive: 2, f: 900 });
      this._layer('noise', { f: 1500, to: 700, type: 'bandpass', q: 1.5, dur: 0.24, rise: 0.008, g: 0.4 });
      this._crumbs(0.16, 1900, 6, 0.3, 0.06);
    }
  };

  // Current in a coil: a rough hum that stays where it is. No tone glides up or down the scale here: that is a toy's sound
  SoundEngine.prototype._buzz = function (g, f, dur, at, rise) {
    if (this._rec('arc', g * 0.5, { dur: dur, rise: rise || 0.01, at: at, skip: rnd() * 0.5 })) return; // a real arc
    // One tone and a still filter: two that are almost alike, or a filter that moves, would sing
    this._layer('tone', { from: about(f, 0.02), dur: dur, rise: rise, wave: 'sawtooth', f: f * 10, g: g * 1.7, drive: 3, at: at });
  };

  // Teeth of a gear, one after another
  SoundEngine.prototype._teeth = function (g, f, n, over) {
    for (var i = 0; i < n; i++) this._layer('noise', { f: about(f, 0.08), type: 'bandpass', q: 4, dur: 0.035, g: g, at: over * i / n });
  };

  // A low warm chord, without a melody
  SoundEngine.prototype._chord = function (g, tones, dur, at) {
    for (var i = 0; i < tones.length; i++) this._layer('tone', { from: tones[i], dur: dur * (1 - i * 0.13), rise: 0.05, wave: 'triangle', g: g * (1 - i * 0.17), at: at });
  };

  // Sparks: short cracks without order
  SoundEngine.prototype._crackle = function (g, n, over, at) {
    for (var i = 0; i < n; i++) this._layer('noise', { f: about(4600, 0.4), type: 'highpass', dur: about(0.014, 0.6), g: about(g, 0.5), at: (at || 0) + rnd() * over });
  };

  // turret: a helper of the player shoots, not the player
  SoundEngine.prototype.playShot = function (style, turret) {
    (SHOTS[style] || SHOTS.standard).call(this);
  };

  // ---------- A hit: the shell gives the first half, the material the second ----------
  // soft: how much of the material a shell wakes up. A flame does not make a wall ring
  var SHELLS = {
    shell: { wake: 1, play: function () { this._click(0.16); this._body(0.16, 3000, 500, 0.05, 3); this._blow(0.13, 175, 70, 0.06); } },
    heavy: { wake: 1.2, play: function () { this._body(0.26, 1800, 150, 0.12, 5); this._blow(0.27, 118, 40, 0.13); this._rumble(0.08, 500, 0.3); } },
    bullet: { wake: 0.6, play: function () { this._click(0.22, 3200); this._blow(0.06, 230, 110, 0.04); } },
    spark: { wake: 0.6, play: function () { if (!this._rec(['zap_a', 'zap_b'], 0.45, { rate: 1.35, dur: 0.2 })) { this._crackle(0.3, 8, 0.12); this._buzz(0.12, 110, 0.1); } } },
    frost: { wake: 0.65, play: function () { if (!this._rec('ice_c', 0.22, { rate: 1.3, dur: 0.1 })) this._ring(0.04, 2600, 0.1); this._layer('noise', { f: 7000, to: 3000, type: 'bandpass', dur: 0.14, g: 0.14 }); } },
    flame: { wake: 0.45, play: function () { this._layer('noise', { f: 1100, to: 380, type: 'bandpass', dur: 0.26, rise: 0.03, g: 0.26, drive: 2 }); this._crackle(0.06, 4, 0.25); } },
    acid: { wake: 0.45, play: function () { this._layer('noise', { f: 900, to: 380, type: 'bandpass', dur: 0.1, g: 0.3 }); this._layer('noise', { f: 5200, to: 3400, type: 'highpass', dur: 0.4, rise: 0.05, g: 0.07 }); } },
    blade: { wake: 0.8, play: function () { this._ring(0.05, 1320, 0.14); this._layer('noise', { f: 5400, to: 4000, type: 'bandpass', q: 3, dur: 0.16, g: 0.2 }); } },
    pierce: { wake: 1, play: function () { this._click(0.3, 3600); this._ring(0.05, 2300, 0.08); this._blow(0.14, 150, 56, 0.07); } },
    rocket: { wake: 1.5, play: function () { // a charge goes off: crack, fire, a short roll
      if (!this._rec('boom_b', 0.55, { rate: 1.05, dur: 0.4 })) this._body(0.45, 3600, 200, 0.28, 5);
      this._rec('boom_low', 0.3, { rate: 1.3, dur: 0.5 });
      this._click(0.3, 2200);
      this._blow(0.34, 125, 40, 0.18);
    } }
  };

  // The shell is the first moment, the material is louder and stays longer: the ear tells them by what comes after the blow.
  // k: how hard, broken: it falls apart
  var MATERIALS = {
    brick: function (k, broken) { // dry, grains fall
      if (!this._rec(['rock_b', 'rock_a'], 0.75 * k, { dur: broken ? 0.45 : 0.22 })) this._body(0.5 * k, 2400, 700, 0.1, 3);
      this._crumbs(0.55 * k, 2300, 9, 0.36, 0.03);
      if (broken && !this._rec(['rubble_a', 'rubble_b', 'rubble_c'], 0.8, { at: 0.03 })) this._crumbs(0.4, 1700, 12, 0.45);
    },
    stone: function (k, broken) { // a dull block, and water on it
      if (!this._rec(['slab', 'slab_b'], 0.9 * k, { rate: 0.7, dur: broken ? 0.6 : 0.4 })) this._body(0.6 * k, 700, 200, 0.25, 3);
      this._layer('noise', { f: 420, to: 240, type: 'bandpass', q: 3, dur: 0.24, g: 0.7 * k });
      if (broken && !this._rec(['rubble_d', 'rubble_a'], 0.8, { rate: 0.66, at: 0.04 })) this._crumbs(0.4, 700, 10, 0.5);
    },
    ice: function (k, broken) { // glass: it cracks and tinkles
      if (!this._rec(broken ? ['ice_a', 'ice_b'] : ['ice_c', 'ice_b'], (broken ? 0.8 : 0.6) * k, { dur: broken ? 0 : 0.22, rate: 1.15 })) this._crackle(0.2 * k, 5, 0.08);
      for (var i = 0; i < 4; i++) this._layer('tone', { from: about(3100 + i * 620, 0.12), dur: 0.11, g: 0.09 * k, at: 0.03 + i * 0.045 });
      if (broken && !this._rec('ice_d', 0.5, { at: 0.07, rate: 1.1 })) this._crumbs(0.26, 5200, 10, 0.4);
    },
    bone: function (k, broken) { // hollow: it knocks twice
      if (!this._rec(['bone_a', 'bone_c'], 0.7 * k, { rate: 0.95, dur: 0.2 })) this._body(0.4 * k, 1800, 900, 0.05, 2);
      for (var i = 0; i < 3; i++) this._layer('tone', { from: about([760, 980, 690][i], 0.05), dur: 0.055, wave: 'triangle', g: (0.34 - i * 0.08) * k, at: i * 0.075 });
      if (broken && !this._rec('bone_b', 0.8, { at: 0.04 })) this._crumbs(0.3, 2300, 9, 0.35);
    },
    machine: function (k, broken) { // sheet iron with something loose behind it
      if (!this._rec(['sheet_b', 'sheet_c'], 0.8 * k, { dur: 0.45 })) this._ring(0.08 * k, 420, 0.3);
      this._rattle(0.14 * k, 335, 6, 0.08, 0.06);
      if (broken && !this._rec('sheet_a', 0.8, { at: 0.04 })) this._ring(0.07, 700, 0.5, 0.05);
    },
    brass: function (k, broken) { // warm, it sings
      if (!this._rec(['brass_a', 'brass_b'], 0.55 * k, { rate: 1.1, dur: 0.5 })) this._body(0.2 * k, 2600, 900, 0.05, 2);
      this._layer('tone', { from: about(880, 0.02), dur: 0.9, g: 0.2 * k });
      this._layer('tone', { from: about(1768, 0.02), dur: 0.6, g: 0.1 * k });
      this._layer('tone', { from: about(2650, 0.02), dur: 0.35, g: 0.05 * k });
      if (broken && !this._rec('sheet_a', 0.6, { rate: 0.85, at: 0.05 })) this._ring(0.06, 880, 0.5, 0.08);
    },
    steel: function (k, broken) { // it throws the shell back and rings, hard and clear
      if (!this._rec(['steel_a', 'steel_b', 'steel_c'], 0.6 * k, { dur: 0.3 })) this._body(0.25 * k, 5000, 1500, 0.05, 2);
      if (!this._rec(['ping_a', 'ping_b'], 0.16 * k, { rate: 0.8 })) this._ring(0.05 * k, 1100, 0.3);
      this._ring(0.06 * k, 1020, 0.4);
      if (broken) this._rec('scrap', 0.6, { at: 0.05 });
    },
    tin: function (k) { // a light tank: thin, high, it rattles
      if (!this._rec(['tin_a', 'tin_b', 'tin_c'], 0.5 * k, { rate: 1.45, dur: 0.1 })) this._click(0.2 * k, 3600);
      this._rattle(0.34 * k, 2250, 6, 0.05, 0.09);
    },
    armour: function (k) { // a middle tank: one clear clang
      if (!this._rec(['arm_a', 'arm_b', 'arm_c'], 0.55 * k, { dur: 0.3 })) this._body(0.25 * k, 2200, 700, 0.05, 2);
      this._ring(0.22 * k, 540, 0.55);
    },
    plate: function (k) { // a heavy tank: a deep and long boom of thick iron, nothing high
      if (!this._rec(['plate_a', 'plate_b', 'plate_c'], 0.6 * k, { rate: 0.62, dur: 0.7 })) this._body(0.4 * k, 600, 160, 0.16, 3);
      this._ring(0.26 * k, 132, 1);
      this._blow(0.34 * k, 110, 44, 0.24);
    },
    crystal: function (k) { // a chime
      if (!this._rec('ice_c', 0.25 * k, { rate: 0.8, dur: 0.1 })) this._click(0.2 * k, 4000);
      this._layer('tone', { from: about(1480, 0.03), dur: 0.9, g: 0.15 * k });
      this._layer('tone', { from: about(2217, 0.03), dur: 0.75, g: 0.12 * k, at: 0.03 });
      this._layer('tone', { from: about(2960, 0.03), dur: 0.6, g: 0.09 * k, at: 0.06 });
    },
    drum: function (k) { // an empty barrel
      if (!this._rec(['drum_a', 'drum_b'], 0.9 * k, { dur: 0.5 })) this._body(0.3 * k, 900, 260, 0.1, 2);
      this._layer('tone', { from: about(248, 0.03), dur: 0.38, wave: 'triangle', g: 0.42 * k });
    },
    bronze: function (k) { // the Eagle: everybody must hear that it is hit
      if (!this._rec('bong', 0.6 * k, { rate: 0.8 })) this._body(0.2 * k, 2000, 500, 0.08, 2);
      this._ring(0.08 * k, 294, 1.1);
    },
    shield: function (k) { // a field under load: the blow sinks in it, it hums and sparks run over it
      this._buzz(0.2 * k, 104, 0.45);
      this._crackle(0.42 * k, 14, 0.38);
    }
  };
  IS.SOUND_KINDS = { shots: Object.keys(SHOTS), shells: Object.keys(SHELLS), materials: Object.keys(MATERIALS) }; // and below: foes, warnings, blows, skills

  // What kind of a blow a flying shell gives
  SoundEngine.prototype.kindOf = function (pr) {
    if (!pr) return 'shell';
    if (IS.SHELL_KINDS[pr.style]) return IS.SHELL_KINDS[pr.style];
    return pr.enemyChill || pr.chill ? 'frost' : pr.burn || (pr.owner && pr.owner.isFlamer) ? 'flame' : pr.acid ? 'acid' :
      pr.owner && pr.owner.isTesla ? 'spark' : pr.splash > 0 || pr.radius >= 6 ? 'heavy' : 'shell';
  };

  // material: a name or one of the two blocks of the present floor, 'wall' and 'block'. shell: a name, or nothing for the one that flies now
  SoundEngine.prototype.playImpact = function (material, o) {
    o = o || {};
    var name = (this.place && this.place[material]) || (MATERIALS[material] ? material : material === 'block' ? 'steel' : 'brick');
    var kind = o.shell || this.kindOf(this.shell);
    if (this._tooSoon('hit-' + kind + name + !!o.broken, 0.045)) return;
    SHELLS[kind].play.call(this);
    MATERIALS[name].call(this, SHELLS[kind].wake * (o.hard || 1), !!o.broken);
  };

  SoundEngine.prototype.playBrickHit = function (destroyed) { this.playImpact('wall', { broken: destroyed }); };

  SoundEngine.prototype.playSteelHit = function () { this.playImpact('steel'); };

  // Of what an enemy is made. Its shield is heard first
  SoundEngine.prototype.playHit = function (isCrit, body) {
    this.playImpact(body || 'armour', { hard: isCrit ? 1.25 : 1 });
    if (isCrit && !this._tooSoon('crit', 0.06)) {
      this._ring(0.03, 1250, 0.25);
      this._blow(0.35, 130, 46, 0.18);
    }
  };

  // Many enemies at once: a sound of one kind is heard not more often than every gap seconds
  SoundEngine.prototype._tooSoon = function (kind, gap) {
    if (!this.ctx) return true;
    this._last = this._last || {};
    var now = this.ctx.currentTime;
    if (now - (this._last[kind] || -9) < gap) return true;
    this._last[kind] = now;
    return false;
  };

  // Every role has its own voice. v: how near
  var ENEMY_SHOTS = {
    assault: function (v) { // an automatic rifle
      if (!this._rec(['auto_a', 'auto_b'], 0.55 * v, { rate: 0.72, dur: 0.3, drive: 3 })) this._body(0.28 * v, 3600, 400, 0.14, 3);
      this._rec('pump_a', 0.25 * v, { rate: 0.7, dur: 0.25, drive: 2 });
    },
    blast: function (v) { // dull and low
      if (!this._rec('pump_b', 0.6 * v, { rate: 0.48, dur: 0.5, drive: 4 })) this._rumble(0.3 * v, 800, 0.4);
      this._rec('cannon_low', 0.25 * v, { rate: 1.1, dur: 0.6, at: 0.02 });
    },
    ranged: function (v) { // a rifle
      if (!this._rec('gun_c', 0.5 * v, { rate: 1.1, dur: 0.4, drive: 2.5 })) this._body(0.3 * v, 5200, 900, 0.1, 4);
      this._rec('sniper', 0.45 * v, { rate: 1.1, dur: 0.1, drive: 2 });
    },
    element: function (v) { this._stroke(0.2 * v, 2600); if (!this._rec('zap_b', 0.5 * v, { rate: 1.2, dur: 0.28 })) this._crackle(0.16 * v, 5, 0.12); },
    support: function (v) { if (!this._rec('smg', 0.45 * v, { rate: 1, dur: 0.2, drive: 2 })) this._ring(0.07 * v, 392, 0.14); }, // short and light
    // Those whose gun is not that of the others of their role: `voice` in IS.ENEMY_TYPES
    heavy: function (v) { // a cannon, lower than that of the player
      if (!this._rec(['pump_a', 'pump_b'], 0.55 * v, { rate: 0.44, dur: 0.4, drive: 4 })) this._body(0.3 * v, 2400, 240, 0.2, 4);
      this._rec('gun_c', 0.35 * v, { rate: 0.55, dur: 0.35, drive: 3 });
    },
    mortar: function (v) { // a dull clap in a pipe
      if (!this._rec('pump_b', 0.8 * v, { rate: 0.55, dur: 0.3, drive: 4, f: 1500 })) this._body(0.35 * v, 1500, 200, 0.2, 3);
      this._rec('drum_a', 0.3 * v, { rate: 0.8, dur: 0.3 });
    },
    fire: function (v) { // it spits fire
      this._stroke(0.7 * v, 900);
      this._layer('noise', { f: 700, to: 1400, type: 'bandpass', dur: 0.3, rise: 0.008, g: 0.34 * v, drive: 2 });
      this._rumble(0.25 * v, 900, 0.3);
    },
    ice: function (v) { // a light shot and ice
      if (!this._rec('smg', 0.35 * v, { rate: 0.7, dur: 0.14, drive: 2 })) this._ring(0.04 * v, 2100, 0.2);
      this._rec(['ice_c', 'ice_b'], 0.45 * v, { rate: 1.15, dur: 0.25 });
      this._layer('noise', { f: 6000, to: 2600, type: 'bandpass', dur: 0.16, g: 0.1 * v });
    },
    crusher: function (v) { // a fat slug out of a short and wide barrel
      this._rec('cannon_b', 0.7 * v, { rate: 0.72, dur: 1.1 }); this._rec('boom_low', 0.45 * v, { rate: 0.8, dur: 1 });
      this._click(0.25 * v, 2200); this._blow(0.5 * v, 105, 30, 0.4); this._rec('plate_c', 0.16 * v, { rate: 0.6, at: 0.04, dur: 0.5 });
    },
    archon_tesla: function (v) { // a clap of thunder out of two coils
      if (!this._rec(['zap_a', 'zap_b', 'zap_c'], 0.6 * v, { rate: 0.9, dur: 0.5 })) this._crackle(0.26 * v, 8, 0.2);
      this._blow(0.7 * v, 135, 38, 0.26); this._rec('thunder', 0.3 * v, { rate: 1.15, dur: 0.9, at: 0.02 });
    },
    gear_juggernaut: function (v) { // two barrels one after another, the gears turn on
      for (var i = 0; i < 2; i++) { this._rec('cannon_a', 0.5 * v, { rate: 0.95, dur: 0.55, at: i * 0.08 }); this._blow(0.36 * v, 130, 40, 0.17, i * 0.08); }
      this._rec('cannon_low', 0.35 * v, { rate: 1, dur: 0.7, at: 0.08 }); this._rec('brass_a', 0.14 * v, { rate: 0.75, at: 0.16, dur: 0.35 });
    },
    moloch: function (v) { // the furnace bursts and throws out a lump of slag
      this._rec('boom_c', 0.55 * v, { rate: 0.85, dur: 0.9 }); this._rumble(0.5 * v, 800, 0.7);
      this._click(0.25 * v, 2000); this._blow(0.45 * v, 110, 35, 0.34); this._crackle(0.07 * v, 6, 0.5);
    },
    leviathan: function (v) { // a naval gun, the ice on it breaks
      this._rec('cannon_a', 0.6 * v, { rate: 0.78, dur: 0.8 }); this._rec('cannon_low', 0.5 * v, { rate: 0.95, dur: 0.9 });
      this._blow(0.42 * v, 130, 36, 0.3); this._rec('ice_b', 0.22 * v, { rate: 0.85, at: 0.03, dur: 0.4 });
    },
    behemoth: function (v) { // a bomb thrower: an iron barrel booms, something hisses after it
      this._rec('cannon_low', 0.8 * v, { rate: 0.82, dur: 1 }); this._rec('drum_b', 0.4 * v, { rate: 0.62, dur: 0.6 });
      this._click(0.3 * v, 2000); this._blow(0.45 * v, 115, 34, 0.3); this._layer('noise', { f: 2400, type: 'highpass', dur: 0.4, rise: 0.06, g: 0.05 * v, at: 0.08 });
    },
    drowned_admiral: function (v) { // the main battery of a ship
      this._rec('cannon_low', 0.9 * v, { rate: 0.78, dur: 1.4 }); this._rec('cannon_b', 0.65 * v, { rate: 0.8, dur: 1.1, at: 0.03 });
      this._click(0.3 * v, 2400); this._blow(0.5 * v, 95, 28, 0.45);
    },
    dune_scorpion: function (v) { // a long armour-piercing gun: a hard crack, then the breech
      this._rec('cannon_b', 0.65 * v, { rate: 1.1, dur: 0.5 }); this._rec('shot_a', 0.3 * v, { rate: 0.85, dur: 0.2 });
      this._blow(0.5 * v, 145, 40, 0.18); this._rec('cannon_low', 0.35 * v, { rate: 1.15, dur: 0.5 }); this._rec('latch', 0.07 * v, { rate: 0.9, at: 0.2, dur: 0.16 });
    },
    crimson_cardinal: function (v) { // the gun of a cathedral: iron that hums like a bell
      this._rec('cannon_a', 0.6 * v, { rate: 0.82, dur: 0.55 }); this._rec('cannon_low', 0.4 * v, { rate: 1.1, dur: 0.55 });
      this._blow(0.45 * v, 125, 40, 0.2); this._ring(0.045 * v, 196, 0.55);
    },
    iron_lord: function (v) { // the heaviest of all, plates of it answer
      this._rec('cannon_b', 0.75 * v, { rate: 0.7, dur: 1.2 }); this._rec('boom_low', 0.55 * v, { rate: 0.72, dur: 1.3 });
      this._click(0.3 * v, 2400); this._blow(0.6 * v, 108, 29, 0.42); this._rec('plate_a', 0.16 * v, { rate: 0.55, at: 0.05, dur: 0.6 });
    }
  };

  // near: 0..1, 1 is next to the player
  SoundEngine.prototype.playEnemyShot = function (role, near) {
    if (!(this._lead && this._lead.voice) && this._tooSoon('shot-' + role, 0.09)) return; // with buses VOLLEY says who is heard: two alike are its two strokes
    this._up = 1.6;
    if (IS.BOSSES[role]) { // whatever its gun is, it begins with a stroke
      this._rec('pump_a', 0.7, { rate: 0.5, dur: 0.6, drive: 5 });
      this._rec('gun_b', 0.35, { rate: 0.5, dur: 0.6, drive: 3 });
    }
    (ENEMY_SHOTS[role] || ENEMY_SHOTS.assault).call(this, 0.3 + 0.7 * (near === undefined ? 1 : near));
  };

  // Danger that is worth looking up for: a shell on its way down, a bomb that runs to the player
  // Each is a machine that gets ready, and each gets ready in its own way
  var WARNINGS = {
    fuse: function () { // it burns and ticks
      this._layer('noise', { f: 4800, type: 'highpass', dur: 0.25, rise: 0.02, g: 0.06 });
      this._teeth(0.2, 2600, 2, 0.13);
      this._blow(0.05, 150, 90, 0.06);
    },
    aim: function () { // the heavy turret turns on its gear, then the breech closes: from here the sniper does not turn any more (IS.STRIKES.sniper)
      this._layer('noise', { deep: true, f: 420, dur: 0.36, rise: 0.12, g: 0.34 });
      for (var a = 0; a < 3; a++) this._layer('noise', { f: 430 + a * 40, type: 'bandpass', q: 2.5, dur: 0.05, g: 0.5, at: 0.04 + a * 0.11 });
      this._rec('latch', 0.3, { rate: 0.62, f: 1100, at: 0.35 });
      this._blow(0.3, 120, 54, 0.15, 0.36);
    },
    rush: function () { // the engine is revved: its valves, faster and faster
      for (var i = 0; i < 12; i++) this._layer('noise', { f: about(900, 0.1), type: 'bandpass', q: 1.6, dur: 0.04, g: 0.25 + i * 0.03, at: 0.6 * Math.sqrt(i / 12) });
      this._rec('rocket', 0.16, { dur: 0.6, rise: 0.3 });
    },
    gaze: function () { this._buzz(0.07, 92, 0.95, 0, 0.7); this._buzz(0.05, 138, 0.95, 0.1, 0.6); },
    fence: function () { this._rattle(0.05, 820, 8, 0.09, 0.07); }, // a chain runs
    slam: function () { this._teeth(0.5, 850, 7, 0.7); this._rec('latch', 0.3, { rate: 0.8, at: 0.72 }); },
    saws: function () { // the saw spins up
      this._layer('noise', { f: 900, to: 3400, type: 'bandpass', q: 1.2, dur: 0.85, rise: 0.55, g: 0.22 });
    },
    line: function () { this._buzz(0.1, 100, 0.8, 0, 0.6); for (var i = 0; i < 4; i++) this._crackle(0.08, i + 1, 0.16, i * 0.18); }, // the coils load
    order: function () { // the radio of the commander: the key clicks, two short calls
      this._crackle(0.07, 2, 0.05);
      this._buzz(0.1, 311, 0.09, 0.07, 0.02);
      this._buzz(0.12, 415, 0.13, 0.2, 0.02);
      this._crackle(0.06, 2, 0.05, 0.34);
    },
    unfold: function () { // steel slides on steel, then locks
      this._layer('noise', { f: 1500, to: 2300, type: 'bandpass', q: 1.2, dur: 0.42, rise: 0.1, g: 0.14 });
      this._rec('latch', 0.2, { at: 0.38 });
      this._blow(0.2, 110, 52, 0.14, 0.42);
    },
    fire: function () { this._noise(0.85, 520, 0.13, 'lowpass'); this._layer('noise', { deep: true, f: 300, to: 1200, dur: 0.85, rise: 0.6, g: 0.5 }); }, // the furnace draws air
    ice: function () { // it cracks, more and more
      for (var i = 0; i < 3; i++) if (!this._rec('ice_c', 0.1 + i * 0.05, { rate: 0.8 + i * 0.1, at: i * 0.2 })) this._crackle(0.14, 3, 0.05, i * 0.2);
      this._noise(0.6, 5200, 0.05, 'highpass', 0.1);
    },
    poison: function () { // it boils
      for (var q = 0; q < 6; q++) this._layer('noise', { f: about(360, 0.3), type: 'bandpass', q: 2.5, dur: 0.09, rise: 0.02, g: 0.4, at: q * 0.12 });
      this._layer('noise', { f: 4200, type: 'highpass', dur: 0.8, rise: 0.3, g: 0.03 });
    },
    balls: function () { for (var i = 0; i < 4; i++) { this._rec('latch', 0.16, { rate: 0.8, dur: 0.25, at: i * 0.14 }); this._blow(0.16, 120, 60, 0.1, i * 0.14); } }, // the ports open one by one
    blast: function () { this._layer('noise', { f: 3800, type: 'highpass', dur: 0.95, rise: 0.6, g: 0.06 }); for (var i = 0; i < 4; i++) this._blow(0.14 + i * 0.05, 92, 50, 0.13, 0.9 * Math.sqrt(i / 4)); },
    sting: function () { for (var i = 0; i < 9; i++) this._layer('noise', { f: about(3300, 0.1), type: 'bandpass', q: 3, dur: 0.03, g: 0.08 + i * 0.015, at: 0.8 * Math.sqrt(i / 9) }); }, // the tail rattles
    claws: function () { this._teeth(0.2, 1500, 4, 0.36); this._rec('sheet_b', 0.1, { rate: 1.2 }); },
    dig: function () { this._rec('rubble_d', 0.35, { rate: 0.9, rise: 0.3 }); this._crumbs(0.4, 850, 14, 1.4); },
    bell: function () { if (!this._rec('bong', 0.16, { rate: 0.7 })) this._ring(0.05, 196, 0.8); this._tone(196, 196, 0.8, 'sine', 0.05); },
    cogs: function () { this._teeth(0.16, 1100, 7, 0.7); this._rattle(0.025, 620, 7, 0.1, 0.05); },
    steam: function () { this._noise(0.85, 2400, 0.09, 'bandpass'); },
    shell: function () { // the air before it, louder and louder
      this._layer('noise', { f: 1500, to: 620, type: 'bandpass', q: 1.1, dur: 1.1, rise: 0.9, g: 0.26 });
      this._layer('noise', { deep: true, f: 500, dur: 1.1, rise: 0.9, g: 0.4 });
    }
  };
  WARNINGS.ram = WARNINGS.saws;
  WARNINGS.arms = WARNINGS.line;
  WARNINGS.leap = WARNINGS.claws;
  WARNINGS.holy = WARNINGS.bell;

  SoundEngine.prototype.playWarning = function (kind) {
    if (this._tooSoon('warn-' + kind, kind === 'fuse' ? 0.26 : 0.5)) return;
    this._up = 2.6; // heard above the fight
    (WARNINGS[kind] || WARNINGS.shell).call(this);
  };

  // A boss is brought in: the hum grows, then he is there with his whole weight
  SoundEngine.prototype.playTeleport = function (there) {
    if (there) {
      this._crackle(0.35, 14, 0.25);
      this._blow(0.7, 90, 28, 0.6);
      this._body(0.4, 3200, 200, 0.3, 4);
      this._rec('boom_low', 0.5, { rate: 0.9 });
      return;
    }
    this._buzz(0.13, 62, 1.1, 0, 0.9);
    this._layer('noise', { f: 500, to: 1800, type: 'bandpass', dur: 1.1, rise: 0.9, g: 0.14 });
    for (var i = 0; i < 4; i++) this._crackle(0.1, i * 2 + 1, 0.25, i * 0.25);
  };

  // What the blow of a boss is made of, under its own voice
  var BLOW_BODY = {
    ram: function () { if (!this._rec('big_b', 0.5, { rate: 1, dur: 0.7 })) this._rumble(0.6, 900, 0.7); this._rec('scrap', 0.4, { rate: 0.8 }); this._rec('slab', 0.5, { rate: 0.9 }); },
    gaze: function () { this._buzz(0.14, 92, 1.1); this._buzz(0.07, 184, 1.1); this._layer('noise', { f: 2600, type: 'bandpass', dur: 1.1, rise: 0.03, g: 0.1 }); },
    pike: function () { MATERIALS.steel.call(this, 0.9); this._rec('slab', 0.5, { rate: 0.9 }); this._blow(0.4, 130, 40, 0.24); },
    fence: function () { this._rec('slab', 0.45, { rate: 0.8 }); this._blow(0.35, 120, 36, 0.3); MATERIALS.steel.call(this, 0.9); this._crackle(0.2, 6, 0.3); this._rattle(0.05, 760, 4, 0.06, 0.1); },
    saws: function () { this._rec('plate_a', 0.3, { rate: 0.6, dur: 0.6 }); this._blow(0.3, 115, 38, 0.3); SHELLS.blade.play.call(this); this._rec('sheet_a', 0.3); this._layer('noise', { f: 3600, to: 2400, type: 'bandpass', dur: 0.7, g: 0.24 }); },
    steam: function () { this._rumble(0.5, 900, 0.8); this._blow(0.4, 100, 40, 0.3); this._noise(0.6, 1700, 0.2, 'bandpass'); },
    fire: function () { this._rumble(0.8, 900, 1.1); this._body(0.35, 1800, 300, 0.7, 4); this._crackle(0.08, 9, 0.8); },
    ice: function () { MATERIALS.ice.call(this, 1.2, true); this._blow(0.4, 120, 40, 0.3); },
    poison: function () { this._rec('cannon_low', 0.4, { rate: 0.9, dur: 0.8 }); this._blow(0.3, 115, 36, 0.3); SHELLS.acid.play.call(this); this._layer('noise', { f: 800, to: 260, type: 'bandpass', q: 2, dur: 0.5, g: 0.4 }); },
    balls: function () { for (var i = 0; i < 4; i++) if (!this._rec('cannon_low', 0.5, { rate: 1 + i * 0.07, dur: 0.8, at: i * 0.05 })) { this._blow(0.4, 105, 34, 0.24, i * 0.05); this._rumble(0.3, 800, 0.6, i * 0.05); } },
    blast: function () { this._rec('boom_c', 0.7, { rate: 0.9 }); this._blow(0.6, 110, 32, 0.45); },
    sting: function () { // the whole tail strikes like a pile driver
      this._rec('cannon_b', 0.6, { rate: 0.72, dur: 0.9 }); this._rec('slab', 0.6, { rate: 0.7 }); this._blow(0.6, 125, 32, 0.4);
      MATERIALS.steel.call(this, 0.35); this._rec('rubble_d', 0.3, { rate: 0.8, at: 0.1 });
    },
    claws: function () { this._rec('slab', 0.35, { rate: 0.8 }); this._blow(0.3, 125, 38, 0.26); MATERIALS.steel.call(this, 0.9); this._layer('noise', { f: 4200, to: 2200, type: 'bandpass', q: 1.2, dur: 0.22, g: 0.2 }); },
    leap: function () { this._rec('rubble_d', 0.5, { rate: 0.75 }); this._rec('slab', 0.7, { rate: 0.7 }); this._blow(0.7, 90, 27, 0.5); },
    dig: function () { this._rec('rubble_d', 0.7, { rate: 0.7 }); this._rumble(0.7, 500, 0.9); },
    bell: function () { // the tones of a real bell
      this._rec('bong', 0.5, { rate: 0.6 });
      [[196, 1.5, 0.13], [233, 1.1, 0.07], [392, 0.9, 0.07], [590, 0.5, 0.04]].forEach(function (n) { this._tone(n[0], n[0], n[1], 'sine', n[2]); }, this);
    },
    holy: function () { BLOW_BODY.bell.call(this); },
    cogs: function () { this._rec('plate_a', 0.35, { rate: 0.55, dur: 0.7 }); this._blow(0.45, 110, 34, 0.34); MATERIALS.brass.call(this, 1, true); },
    other: function () { // the lightning of the archon
      if (!this._rec(['zap_a', 'zap_b', 'zap_c'], 0.7)) this._crackle(0.3, 9, 0.24);
      this._rec('thunder', 0.5, { rate: 1, dur: 1.4, at: 0.02 }); this._blow(0.5, 135, 36, 0.3);
    }
  };

  // The warning of a boss is over: the blow itself
  SoundEngine.prototype.playBossBlow = function (kind) {
    if (this._tooSoon('blow-' + kind, 0.2)) return;
    (BLOW_BODY[kind] || BLOW_BODY.other).call(this);
  };

  // The tank is hit. share: damage of the whole strength
  SoundEngine.prototype.playPlayerHit = function (share) {
    if (this._tooSoon('hurt', 0.1)) return;
    if (this.shell) SHELLS[this.kindOf(this.shell)].play.call(this);
    var hard = share > 0.06;
    if (!this._rec(['slab_b', 'plate_a'], hard ? 0.75 : 0.5, { rate: hard ? 0.7 : 1.05, dur: hard ? 0.55 : 0.22 })) this._ring(0.07, 210, 0.4);
    this._blow(0.4, 150, 48, 0.2);
    if (hard) { // the hull answers
      this._rec('boom_b', 0.4, { rate: 1.1, dur: 0.4 });
      this._rec('sheet_b', 0.3, { rate: 0.7, at: 0.05, dur: 0.5 });
    }
    if (share > 0.12) {
      this._blow(0.6, 84, 27, 0.45);
      this._rec('plate_b', 0.5, { rate: 0.7 });
    }
  };

  SoundEngine.prototype.playLowHp = function () {
    if (this._tooSoon('low', 5)) return;
    // The heart of the machine knocks
    for (var i = 0; i < 2; i++) { this._blow(0.6, 82, 44, 0.16, i * 0.22); this._rec('slab', 0.5, { rate: 0.9, dur: 0.16, at: i * 0.22 }); this._ring(0.05, 220, 0.3, i * 0.22); this._layer('noise', { f: 900, type: 'bandpass', q: 1.5, dur: 0.07, g: 0.7, at: i * 0.22 }); } // the last one is for a small loudspeaker
  };

  // kind: what was in it, 'cryo' or 'acid'
  SoundEngine.prototype.playExplosion = function (big, kind) {
    if (this._tooSoon('boom' + !!big, 0.05)) return;
    if (big) this._stroke(1.1, 700);
    this._rec('pump_b', big ? 1.1 : 0.5, { rate: big ? 0.5 : 0.6, dur: 0.5, drive: 5 }); // the stroke: the recordings below only roll
    if (big) {
      if (!this._rec('big_a', 0.85, { rate: 1.05 })) this._body(0.6, 3000, 90, 0.8, 8);
      if (!this._rec('big_b', 0.5, { rate: 0.9 })) this._crumbs(0.16, 1900, 14, 1, 0.2);
      this._blow(0.75, 95, 26, 0.75);
      this._rumble(0.6, 800, 1.5);
      this._rec('scrap', 0.14, { rate: 0.85, at: 0.3 });
      this._rec('rubble_d', 0.24, { rate: 0.8, at: 0.28 });
    } else {
      if (!this._rec(['boom_a', 'boom_b', 'boom_c'], 0.6, { rate: 0.97 })) this._body(0.5, 3200, 130, 0.45, 5);
      if (!this._rec('boom_low', 0.4, { rate: 1.3, dur: 0.7 })) this._rumble(0.5, 900, 0.8);
      this._blow(0.5, 112, 35, 0.36);
      this._rec(['rubble_c', 'scrap'], 0.13, { at: 0.14, dur: 0.6 });
    }
    if (kind === 'cryo') MATERIALS.ice.call(this, 1.3, true);
    else if (kind === 'acid') {
      SHELLS.acid.play.call(this);
      this._layer('noise', { f: 4200, to: 2600, type: 'highpass', dur: 0.9, rise: 0.08, g: 0.12 });
    }
  };

  SoundEngine.prototype.playLootDrop = function (rarity) {
    if (rarity === 'mythic') {
      this._rec('gong', 0.4, { rate: 0.8 });
      this._blow(0.5, 96, 38, 0.4);
      this._chord(0.17, [220, 330, 440, 660], 1.7, 0.05);
    } else if (rarity === 'unique') {
      this._rec('bong', 0.3, { rate: 1.2 });
      this._chord(0.16, [293.66, 440, 587.33], 1.2, 0.03);
    } else if (rarity === 'rare') {
      this._ring(0.05, 587, 0.4);
      this._ring(0.04, 880, 0.4, 0.07);
    } else if (rarity === 'magic') this._ring(0.08, 740, 0.3);
    else if (!this._rec('latch', 0.24, { rate: 1.5, dur: 0.15 })) this._click(0.1, 1800);
  };

  SoundEngine.prototype.playEquip = function () { // the new part is put in and locks
    if (!this._rec('latch', 0.4, { rate: 1.1 })) this._ring(0.04, 620, 0.2);
    this._rec('load', 0.35, { rate: 1.2, dur: 0.6 });
  };

  SoundEngine.prototype.playGold = function () {
    if (this._tooSoon('gold', 0.05)) return;
    this._rec('coins', 0.34, { rate: 1.25, dur: 0.25 });
    this._ring(0.045, 2350, 0.22);
  };

  SoundEngine.prototype.playLevelUp = function () {
    // A new part locks in its place, and the iron answers with a low warm chord
    if (!this._rec('breech', 0.4)) this._click(0.25, 1800);
    this._rec('plate_a', 0.3, { rate: 0.7, dur: 0.5, at: 0.2 });
    this._blow(0.45, 120, 46, 0.24, 0.2);
    this._chord(0.13, [146.83, 220, 293.66, 440], 1.5, 0.22);
  };

  var SKILLS = {
    dash: function () { // a charge in the exhaust throws the tank forward
      if (!this._rec('rocket', 0.6, { rate: 1.1, dur: 0.5 })) this._body(0.3, 900, 2200, 0.35, 2);
      this._rec('shot_b', 0.25, { rate: 0.8, dur: 0.2 });
    },
    mortar: function () { SHOTS.mortar.call(this); },
    fan: function () { SHOTS.shotgun.call(this); },
    nova: function () { if (!this._rec('boom_a', 0.6, { rate: 1.1, dur: 0.6 })) this._blow(0.6, 130, 36, 0.45); this._rec('zap_c', 0.4, { dur: 0.5 }); this._crackle(0.24, 10, 0.35); },
    turret: function () { if (!this._rec('load', 0.5, { rate: 1.1 })) this._teeth(0.2, 1500, 4, 0.3); this._rec('latch', 0.3, { at: 0.35 }); this._blow(0.3, 120, 50, 0.14, 0.36); },
    overcharge: function () { this._crackle(0.24, 14, 0.45); this._buzz(0.17, 98, 0.5, 0, 0.3); if (!this._rec(['zap_a', 'zap_b'], 0.6, { at: 0.42 })) this._blow(0.4, 110, 44, 0.24, 0.4); },
    flask: function () { // a valve opens, the metal warms up
      this._rec('latch', 0.24, { rate: 1.2, dur: 0.2 });
      this._layer('noise', { f: 3600, to: 1600, type: 'bandpass', dur: 0.5, rise: 0.05, g: 0.2, at: 0.06 });
      this._chord(0.1, [196, 293.66], 0.8, 0.1);
    },
    shield: function () { // the coils take the load, the field closes round the tank and hums
      this._rec('breech', 0.22, { rate: 0.9 });
      this._buzz(0.17, 78, 0.95, 0, 0.3);
      this._blow(0.34, 120, 52, 0.2, 0.3);
      this._crackle(0.12, 8, 0.4);
    }
  };

  SoundEngine.prototype.playSkill = function (skillId) {
    if (SKILLS[skillId]) SKILLS[skillId].call(this);
  };

  // The shot of the player's sniper is charged: a shell goes home into the barrel
  SoundEngine.prototype.playCharged = function () {
    this._rec('latch', 0.24, { rate: 0.75, f: 1300 });
    this._blow(0.2, 130, 60, 0.12, 0.03);
    this._layer('noise', { f: 520, type: 'bandpass', q: 1.5, dur: 0.06, g: 0.35, at: 0.03 });
  };

  // An enemy falls apart: what it is made of is heard. An elite bursts stronger. A boss has a death of its own, see below
  var DEATHS = {
    tin: function () {
      this._rec(['pump_a', 'pump_b'], 0.4, { rate: 0.8, dur: 0.4, drive: 5 });
      this._rec('boom_a', 0.5, { rate: 1.25, dur: 0.5 });
      this._rec('tin_b', 0.5, { rate: 0.85, at: 0.02, dur: 0.3 });
      return this._rec('scrap', 0.3, { rate: 1.3, at: 0.1, dur: 0.5 });
    },
    armour: function () {
      this._rec(['pump_a', 'pump_b'], 0.5, { rate: 0.58, dur: 0.4, drive: 5 });
      this._rec('boom_b', 0.65, { rate: 0.95, dur: 0.8 });
      this._rec('boom_low', 0.3, { rate: 1.2, dur: 0.6 });
      this._rec('arm_a', 0.35, { rate: 0.65, at: 0.03, dur: 0.5 });
      return this._rec('scrap', 0.28, { at: 0.14, dur: 0.7 });
    },
    plate: function () {
      this._rec(['pump_a', 'pump_b'], 0.65, { rate: 0.42, dur: 0.4, drive: 5 });
      this._rec('boom_c', 0.75, { rate: 0.8, dur: 1.1 });
      this._rec('boom_low', 0.6, { rate: 0.9, dur: 1 });
      this._rec('plate_b', 0.45, { rate: 0.55, at: 0.04, dur: 0.9 });
      return this._rec('scrap', 0.35, { rate: 0.75, at: 0.25, dur: 1 });
    },
    machine: function () {
      this._rec(['pump_a', 'pump_b'], 0.45, { rate: 0.7, dur: 0.4, drive: 5 });
      this._rec('boom_a', 0.55, { dur: 0.6 });
      this._rec('zap_a', 0.4, { rate: 0.9, at: 0.03, dur: 0.4 });
      return this._rec('sheet_a', 0.45, { at: 0.1, dur: 0.7 });
    }
  };

  // body: of what it is made, see IS.ENEMY_TYPES
  SoundEngine.prototype.playDeath = function (body, elite) {
    if (!(DEATHS[body] || DEATHS.armour).call(this)) { // the recordings cannot be read
      this._body(0.5, 3200, 130, 0.45, 5);
      this._rumble(0.5, 900, 0.8);
      this._blow(elite ? 0.8 : 0.5, elite ? 90 : 112, 30, elite ? 0.7 : 0.36);
    }
    if (!elite) return;
    this._rec('big_a', 0.45, { rate: 1.1, dur: 1.3 });
    this._rec('rubble_d', 0.25, { rate: 0.8, at: 0.3 });
  };

  // A boss falls: the blow under a dark chord
  SoundEngine.prototype.playBossDeath = function () {
    if (!this._rec('wreck', 0.9)) this._rumble(0.9, 500, 1.9);
    this._blow(0.9, 72, 22, 1.3);
    this._blow(0.8, 80, 24, 0.9, 0.55);
    this._rec('big_b', 0.6, { at: 0.55, rate: 0.8 });
    this._rec('big_a', 0.7, { at: 1.05, rate: 0.9 });
    this._rec('gong', 0.35, { at: 1.1, rate: 0.5 });
    this._chord(0.16, [73.42, 110, 146.83], 1.8, 0.12);
  };

  // Kills in a row climb a scale; several at once are heard one after another
  SoundEngine.prototype.playKillRow = function (n) {
    if (!this.ctx) return;
    var STEPS = [0, 2, 4, 7, 9], i = Math.min(n, 16) - 2;
    var f = 392 * Math.pow(2, (STEPS[i % 5] + 12 * Math.floor(i / 5)) / 12);
    var now = this.ctx.currentTime, at = Math.max(now, (this._rowAt || 0) + 0.07);
    if (at - now > 0.4) return;
    this._rowAt = at;
    this._ring(0.07, f, 0.26, at - now); // a hammer on iron
  };

  SoundEngine.prototype.playAlarm = function () {
    this._up = 1.8;
    // A klaxon: two short blasts
    for (var i = 0; i < 4; i++) this._layer('tone', { from: i % 2 ? 311 : 233, dur: 0.22, rise: 0.015, wave: 'sawtooth', f: 1500, g: 0.13, drive: 2, at: i < 2 ? 0 : 0.27 });
  };

  SoundEngine.prototype.playBossHorn = function () { // an iron bell, not a horn
    if (this._rec('gong', 0.6, { rate: 0.75 })) { this._rec('bong', 0.35, { rate: 0.5, at: 0.05 }); return; }
    this._tone(110, 92, 0.9, 'sawtooth', 0.18, 0);
    this._tone(165, 138, 0.9, 'square', 0.10, 0.05);
  };

  Object.assign(IS.SOUND_KINDS, { foes: Object.keys(ENEMY_SHOTS), warnings: Object.keys(WARNINGS), blows: Object.keys(BLOW_BODY), deaths: Object.keys(DEATHS), skills: Object.keys(SKILLS) });

  // ---------- Who is heard (specs/rich-sound, A Clear Fight) ----------
  // bus, g: trim; gap: seconds between two; whole: sooner than that, or always, it is brief (seconds) and weaker (again);
  // max: how many at once, the oldest is let go; duck: what steps back, to what level, for how long
  var GROUPS = {
    danger: { bus: 'danger', g: 3.4,  gap: 0.12, max: 3, duck: [{ own: 0.55, boom: 0.3, hits: 0.2, far: 0.2, foe: 0.25, gain: 0.3, music: 0.55 }, 0.35] },
    hurt:   { bus: 'danger', g: 1.4,  gap: 0.1,  whole: 0.35, brief: 0.18, again: 0.75, max: 3, duck: [{ own: 0.65, boom: 0.4, hits: 0.25, far: 0.2, foe: 0.35, gain: 0.3, music: 0.75 }, 0.16] },
    boss:   { bus: 'danger', g: 1.25, gap: 0.2, max: 2, duck: [{ own: 0.8, boom: 0.45, hits: 0.4, far: 0.3, foe: 0.5, gain: 0.3, music: 0.6 }, 0.3] },
    shot:   { bus: 'own',    g: 0.85, gap: 0.07, max: 1 }, // every shot is heard, and steps back only a little: a gun that is now loud, now quiet does not go with the picture
    ray:    { bus: 'own',    g: 0.8,  gap: 0.28, max: 1 }, // the beam burns on
    skill:  { bus: 'own',    g: 0.7,  gap: 0.35, max: 1, whole: 1.2, brief: 0.3, again: 0.7, duck: [{ hits: 0.6, far: 0.5 }, 0.15] },
    boom:   { bus: 'boom',   g: 0.5,  gap: 0.25, whole: 1, brief: 0.25, again: 0.7, max: 1, duck: [{ hits: 0.5, far: 0.5 }, 0.1] },
    big:    { bus: 'boom',   g: 0.5,  gap: 0.45, whole: 1.8, brief: 0.4, again: 0.6, max: 1, duck: [{ hits: 0.4, far: 0.4, gain: 0.5, music: 0.7 }, 0.22] },
    fall:   { bus: 'boom',   g: 0.6,  gap: 0,    max: 1, duck: [{ own: 0.8, hits: 0.3, far: 0.3, foe: 0.4, gain: 0.4, music: 0.4 }, 1.2] },
    eagle:  { bus: 'danger', g: 0.5,  gap: 1.2,  max: 1 },
    guard:  { bus: 'danger', g: 0.5,  gap: 0.4, max: 1 },
    death:  { bus: 'boom',   g: 1.05, gap: 0, max: 4, duck: [{ own: 0.8, hits: 0.35, far: 0.3, foe: 0.75, gain: 0.35, music: 0.65 }, 0.25] },
    body:   { bus: 'hits',   g: 0.62, gap: 0.16, whole: 0.4, brief: 0.12, max: 2 }, // under the shot, one after another only their beginnings; it hushes nobody
    wall:   { bus: 'far',    g: 0.16, gap: 1.2,  brief: 0.1, max: 1 },
    crash:  { bus: 'hits',   g: 0.58, gap: 0.3,  whole: 0.9, brief: 0.25, again: 0.7, max: 1 }, // a wall falls: the work of the player is done
    foe:    { bus: 'foe',    g: 0.95, gap: 0, max: 3 }, // see VOLLEY
    turret: { bus: 'far',    g: 0.7,  gap: 0.4,  max: 1 },
    gold:   { bus: 'gain',   g: 0.6,  gap: 0.6,  max: 1 },
    row:    { bus: 'gain',   g: 0.8,  gap: 0.6,  max: 1 },
    prize:  { bus: 'gain',   g: 0.8,  gap: 0.4,  max: 1 }, // a level, a find worth running for
    gain:   { bus: 'gain',   g: 0.7,  gap: 1,    max: 1 }
  };
  var VOLLEY = { together: 0.28, next: 0.08, far: 0.5, edge: 1000 }; // enemies that shoot within `together` are heard as two strokes; off the screen up to `edge` as a far clap
  var QUEUE = { gap: 0.11, longest: 0.4 };                            // deaths of one moment one after another
  var ROOM = { danger: 99, hurt: 99, boss: 99, shot: 99, ray: 99, eagle: 99, fall: 99, prize: 99, foe: 99, death: 99, body: 99, big: 8, crash: 8, boom: 7, skill: 7, gain: 7 };
  var LEAD = {
    playWarning: 'danger', playAlarm: 'danger', playLowHp: 'danger', playTeleport: 'danger', playBossHorn: 'danger',
    playBossBlow: 'boss', playPlayerHit: 'hurt', playShot: 'shot', playSkill: 'skill', playCharged: 'skill',
    playExplosion: 'boom', playDeath: 'death', playBossDeath: 'fall', playLevelUp: 'prize', playHit: 'body', playSteelHit: 'body', playBrickHit: 'wall',
    playEnemyShot: 'foe', playGold: 'gold', playKillRow: 'row'
  };
  // The recipes are up to 26 dB apart, so one sign shouted and another was lost. Here the sounds of a group are brought together;
  // measured through the whole chain by the loudness for the ear (specs/rich-sound, FR-011)
  var EVEN = {
    playWarning: { order: 4, fuse: 2.2, fence: 2.85, poison: 1.64, claws: 3, leap: 3, cogs: 4.77, sting: 3.19, steam: 0.94, balls: 4.29, ice: 1.01, aim: 1.25, saws: 0.49, ram: 0.48, gaze: 2.84, slam: 0.72, rush: 0.76, line: 2.19, arms: 2.13, dig: 0.96, bell: 0.75, shell: 0.59, holy: 0.75, unfold: 1.12, fire: 0.79 },
    playAlarm: 0.78,
    playShot: { standard: 0.72, twin: 0.27, heavy: 0.5, ball: 0.68, mortar: 0.65, shotgun: 0.84, gatling: 0.95, rockets: 0.59, flame: 0.5, rail: 0.88, lightning: 0.95, plasma: 2.26,
      beam: 0.45, orb: 0.46, frost: 1.43, shard: 0.96, disc: 1.56, harpoon: 0.91, drill: 0.71, acid: 1.41 },
    playEnemyShot: { element: 3.8, support: 2.5, ice: 2.2, ranged: 1.35, fire: 0.85, blast: 0.8, heavy: 0.85, mortar: 0.8,
      dune_scorpion: 0.78, crusher: 0.55, archon_tesla: 0.65, iron_lord: 0.52, gear_juggernaut: 0.56, moloch: 0.53, leviathan: 0.91, behemoth: 1.18, drowned_admiral: 0.92, crimson_cardinal: 1.06 },
    playBossBlow: { balls: 1.6, ram: 1.09, poison: 2.48, claws: 1.23, holy: 0.61, gaze: 2.25, steam: 1.38, cogs: 0.47, fire: 0.68, blast: 1.44, other: 1, fence: 0.93, sting: 0.84, bell: 0.62, leap: 0.78, saws: 0.99 },
    playSkill: { mortar: 0.75, overcharge: 0.6, fan: 1.25, flask: 0.64, nova: 0.55, shield: 0.69, turret: 0.32, dash: 1.78 },
    playImpact: { brick: 1.25, armour: 0.55, bronze: 0.66, brass: 0.5, plate: 1.23, shield: 0.85, ice: 1.4, steel: 1.52, crystal: 0.45, tin: 0.45, drum: 1.5 },
    crash: { brick: 1, steel: 0.75, stone: 0.62, ice: 1, bone: 0.62, machine: 0.4, brass: 0.38 },
    playBossHorn: 0.36,
    playLootDrop: { unique: 0.63, mythic: 0.71 },
    playTeleport: 0.76
  };

  // A place for the sound that is asked for now, or null: it is not heard
  SoundEngine.prototype._leadOf = function (name, a) {
    if (this.muted) return null;
    if (!this.bus) return {}; // the tests have no buses: the sound is played plainly
    var now = this.ctx.currentTime, last = this._last = this._last || {}, id = LEAD[name] || 'gain', kind = '', g = 1;
    if (name === 'playImpact') id = a[0] === 'bronze' ? 'eagle' : a[0] === 'wall' || a[0] === 'block' ? 'wall' : a[0] === 'shield' && this._near === undefined ? 'guard' : 'body';
    if (name === 'playBrickHit' ? a[0] : id === 'wall' && a[1] && a[1].broken) id = 'crash'; // the blows before it do not hush it
    if (name === 'playHit') kind = a[1] || 'armour';
    if (name === 'playImpact' && id === 'body') kind = a[0];
    if (name === 'playSteelHit') kind = 'steel';
    if (name === 'playExplosion' && a[0]) id = 'big';
    if (name === 'playEnemyShot' && IS.BOSSES[a[0]]) id = 'boss';
    if (name === 'playWarning') kind = a[0];
    if (name === 'playLootDrop' && (a[0] === 'unique' || a[0] === 'mythic')) id = 'prize';
    // What would be refused below must not take the place of another and make the fight step back
    if (name === 'playWarning' && now - (last['warn-' + kind] === undefined ? -9 : last['warn-' + kind]) < (kind === 'fuse' ? 0.26 : 0.5)) return null;
    if (name === 'playLowHp' && now - (last.low === undefined ? -9 : last.low) < 5) return null;
    if (name === 'playShot' && a[1]) id = 'turret';
    else if (name === 'playShot' && a[0] === 'beam') id = 'ray';
    var block = name === 'playBrickHit' ? 'wall' : a[0]; // a wall is made of what this place is made of
    var of = name === 'playSteelHit' ? 'steel' : name === 'playHit' ? a[1] || 'armour' : name === 'playImpact' || name === 'playBrickHit' ? (this.place && this.place[block]) || block : a[0];
    var even = EVEN[id === 'crash' ? id : /Hit$/.test(name) && name !== 'playPlayerHit' ? 'playImpact' : name];
    if (even && id !== 'turret' && id !== 'guard') g = typeof even === 'number' ? even : even[of] || (id === 'boss' && name === 'playEnemyShot' ? 0.6 : 1);
    var wait = 0, near = id === 'eagle' || this._near === undefined ? 1 : id === 'danger' || id === 'boss' ? Math.max(0.7, this._near) : this._near;
    if (this._off && (id === 'wall' || id === 'crash' || id === 'body')) return null;
    var rule = GROUPS[id], key = 'g-' + id, past = now - (last[key] === undefined ? -9 : last[key]);
    if (id === 'foe') {
      var first = now - (last.volley === undefined ? -9 : last.volley);
      if (this._off && (this._far > VOLLEY.edge || first < VOLLEY.far)) return null;
      if (this._off) g *= 0.5;
      if (first >= VOLLEY.together) { last.volley = now; last.guns = 1; }
      else if (++last.guns === 2) { g *= 0.7; wait = Math.max(0, VOLLEY.next - first); }
      else return null;
      near = Math.max(0.5, near);
    }
    if (id === 'death') {
      wait = Math.max(0, (last.fell === undefined ? -9 : last.fell) + QUEUE.gap - now);
      if (wait > QUEUE.longest) return null;
      last.fell = now + wait;
      near = Math.max(0.6, near);
    }
    if (past < rule.gap) return null;
    // A sign that comes again and again is known by then: weaker, and nothing steps back before it
    var again = id === 'danger' && (kind === 'fuse' ? 1.2 : kind === 'aim' ? 4 : 0);
    if (again) { again = last['again-' + kind] !== undefined && now - last['again-' + kind] < again; last['again-' + kind] = now; if (again) g *= 0.7; }
    // The small ones: not while something important starts, and not two in the same moment
    var small = id === 'wall' || id === 'gold' || id === 'row', since = function (k) { return now - (last[k] === undefined ? -9 : last[k]); };
    if (small && (since('small') < 0.25 || since('g-danger') < 0.35 || since('g-hurt') < 0.15 || since('g-big') < 0.25 || since('g-death') < 0.3)) return null;
    if (id === 'wall' && since('g-body') < 0.5 || id === 'body' && since('g-big') < 0.12) return null;
    if (id === 'boom' && since('g-big') < 0.4 || id === 'crash' && since('g-danger') < 0.2) return null;
    // No more than that in one second, whatever happens; danger and the gun of the player are not counted out
    var heard = last.heard = (last.heard || []).filter(function (t) { return now - t < 1 && t <= now; });
    if (heard.length >= (ROOM[id] || (small ? 4 : 6))) return null;
    if (id !== 'shot' && id !== 'ray' && id !== 'foe' && id !== 'body' && id !== 'death') heard.push(now);
    if (small) last.small = now;
    last[key] = now;
    var brief = rule.brief && (!rule.whole || past < rule.whole);
    // One sound has one gain and one side, so it can be let go as a whole
    var ctx = this.ctx, into = ctx.createGain(), out = into, all = this._voices = this._voices || {}, mine = all[id] = (all[id] || []).filter(function (v) { return v.n > 0; });
    into.gain.value = rule.g * g * near * (brief && rule.again || 1);
    if (this._pan && ctx.createStereoPanner) { out = ctx.createStereoPanner(); out.pan.value = this._pan; into.connect(out); }
    out.connect(this.bus[rule.bus].in);
    if (id === 'boss') out.connect(this.hall);
    while (mine.length >= rule.max) mine.shift().in.gain.setTargetAtTime(0, now, 0.03);
    var voice = { in: into, out: out, n: 0 };
    mine.push(voice);
    if (rule.duck && !again && !(id === 'hurt' && a[0] < 0.03) && near > 0.4) this._duck(rule.duck[0], rule.duck[1]);
    return { voice: voice, brief: brief ? rule.brief : 0, wait: wait };
  };

  // Each bus steps back by its own measure and comes back by itself; a weaker call does not lift a deeper one
  SoundEngine.prototype._duck = function (who, hold) {
    var t = this.ctx.currentTime, down = this._down = this._down || {}, self = this;
    Object.keys(who).forEach(function (id) {
      var node = id === 'music' ? self.beside : self.bus[id].out, d = down[id], full = id === 'music' ? 1.7 : 1;
      if (!node) return;
      var to = who[id], until = t + hold;
      if (d && d.until > t) { to = Math.min(to, d.to); until = Math.max(until, d.until); }
      down[id] = { to: to, until: until };
      node.gain.cancelScheduledValues(t);
      node.gain.setTargetAtTime(to * full, t, 0.012);
      node.gain.setTargetAtTime(full, until, 0.11);
    });
  };

  Object.keys(SoundEngine.prototype).filter(function (n) { return /^play/.test(n); }).forEach(function (n) {
    var play = SoundEngine.prototype[n];
    SoundEngine.prototype[n] = function () {
      var outer = !this._deep; // one sound may call another
      if (outer) this._lead = this.ctx ? this._leadOf(n, arguments) : null;
      this._deep = (this._deep || 0) + 1;
      try { if (!outer || this._lead) return play.apply(this, arguments); } finally {
        var voice = outer && this._lead && this._lead.voice;
        if (voice && !voice.n) voice.out.disconnect(); // nothing was played: no sound will end and free it
        if (!--this._deep) this._pan = this._near = this._far = this._off = this._up = this._lead = undefined;
      }
    };
  });
  IS.Sound = new SoundEngine();

})(window.IronSanctuary);
