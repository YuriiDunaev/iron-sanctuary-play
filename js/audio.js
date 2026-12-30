window.IronSanctuary = window.IronSanctuary || {};

(function (IS) {
  function SoundEngine() {
    this.ctx = null;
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
      if (this.ctx.state === 'suspended') this.ctx.resume();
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
    this._startMusicEngine();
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
    this.musicMaster.connect(this.out);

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
      self._musicStepTick();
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

  SoundEngine.prototype._tone = function (freqStart, freqEnd, dur, type, vol, delay) {
    if (this.muted || !this.ctx) return;
    var t = this.ctx.currentTime + (delay || 0);
    var osc = this.ctx.createOscillator();
    var gain = this.ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freqStart, t);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    }
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.out);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  };

  SoundEngine.prototype._noise = function (dur, filterFreq, vol, filterType, delay) {
    if (this.muted || !this.ctx || !this.noiseBuf) return;
    var t = this.ctx.currentTime + (delay || 0);
    var src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    var filter = this.ctx.createBiquadFilter();
    filter.type = filterType || 'lowpass';
    filter.frequency.setValueAtTime(filterFreq || 800, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, (filterFreq || 800) * 0.2), t + dur);

    var gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    src.start(t);
    src.stop(t + dur + 0.01);
  };

  SoundEngine.prototype.playShot = function (style) {
    if (style === 'heavy') {
      this._tone(135, 34, 0.22, 'sawtooth', 0.16);
      this._noise(0.18, 700, 0.18, 'lowpass');
    } else if (style === 'lightning' || style === 'plasma') {
      this._tone(780, 220, 0.12, 'sawtooth', 0.09);
      this._tone(1120, 320, 0.09, 'square', 0.06);
    } else if (style === 'frost') {
      this._tone(1180, 620, 0.11, 'sine', 0.09);
      this._tone(1680, 920, 0.08, 'triangle', 0.05);
    } else if (style === 'disc') {
      this._tone(1400, 620, 0.16, 'sawtooth', 0.06);
      this._noise(0.12, 2600, 0.08, 'highpass');
    } else if (style === 'ball' || style === 'mortar') {
      this._tone(110, 30, 0.26, 'sawtooth', 0.15);
      this._noise(0.2, 520, 0.16, 'lowpass');
    } else if (style === 'rockets') {
      this._noise(0.3, 1500, 0.12, 'bandpass');
      this._tone(240, 520, 0.2, 'sawtooth', 0.06);
    } else if (style === 'beam') {
      this._tone(520, 560, 0.3, 'sine', 0.05);
      this._tone(1040, 1100, 0.26, 'triangle', 0.02);
    } else if (style === 'orb') {
      this._tone(160, 420, 0.3, 'sawtooth', 0.07);
      this._tone(900, 300, 0.2, 'sine', 0.06);
    } else if (style === 'shard') {
      this._tone(1500, 700, 0.12, 'triangle', 0.08);
      this._noise(0.08, 3000, 0.06, 'highpass');
    } else if (style === 'harpoon') {
      this._tone(420, 120, 0.16, 'square', 0.09);
      this._noise(0.14, 1800, 0.1, 'bandpass');
    } else if (style === 'drill') {
      this._tone(320, 90, 0.2, 'sawtooth', 0.1);
      this._tone(1500, 700, 0.12, 'triangle', 0.05);
    } else if (style === 'acid') {
      this._noise(0.14, 900, 0.12, 'bandpass');
      this._tone(240, 140, 0.12, 'triangle', 0.08);
    } else if (style === 'shotgun') {
      this._noise(0.16, 850, 0.20, 'lowpass');
      this._tone(150, 38, 0.16, 'square', 0.14);
    } else if (style === 'gatling') {
      this._tone(250, 90, 0.05, 'square', 0.06);
      this._noise(0.04, 1500, 0.06, 'highpass');
    } else if (style === 'flame') {
      this._noise(0.16, 1200, 0.14, 'bandpass');
      this._tone(190, 90, 0.12, 'sawtooth', 0.08);
    } else if (style === 'rail') {
      this._tone(920, 140, 0.18, 'triangle', 0.12);
      this._noise(0.1, 2200, 0.1, 'highpass');
    } else {
      // Classic punchy 16-bit tank cannon
      this._tone(190, 48, 0.13, 'square', 0.11);
      this._noise(0.10, 1100, 0.12, 'lowpass');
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

  // Every role has its own voice. near: 0..1, 1 is next to the player
  SoundEngine.prototype.playEnemyShot = function (role, near) {
    if (this._tooSoon('shot-' + role, 0.09)) return;
    var v = 0.3 + 0.7 * (near === undefined ? 1 : near), f = 0.94 + Math.random() * 0.12;
    if (role === 'blast') {
      this._tone(98 * f, 38, 0.16, 'triangle', 0.13 * v);
      this._noise(0.12, 520, 0.1 * v, 'lowpass');
    } else if (role === 'ranged') {
      this._noise(0.05, 2800, 0.1 * v, 'highpass');
      this._tone(980 * f, 260, 0.1, 'sawtooth', 0.045 * v);
    } else if (role === 'element') {
      this._noise(0.12, 1900, 0.07 * v, 'bandpass');
      this._tone(560 * f, 860, 0.09, 'sine', 0.045 * v);
    } else if (role === 'support') {
      this._tone(330 * f, 330 * f, 0.08, 'triangle', 0.07 * v);
      this._tone(495 * f, 495 * f, 0.09, 'triangle', 0.06 * v, 0.06);
    } else if (role === 'crusher') { // a fat slug
      this._tone(74 * f, 26, 0.3, 'square', 0.1 * v);
      this._noise(0.2, 420, 0.15 * v, 'lowpass');
    } else if (role === 'archon_tesla') {
      this._tone(1250 * f, 190, 0.13, 'sawtooth', 0.05 * v);
      this._noise(0.09, 3600, 0.09 * v, 'highpass');
    } else if (role === 'gear_juggernaut') { // two barrels
      this._tone(150 * f, 48, 0.13, 'triangle', 0.14 * v);
      this._tone(620 * f, 300, 0.06, 'square', 0.03 * v);
      this._tone(150 * f, 48, 0.13, 'triangle', 0.12 * v, 0.07);
    } else if (role === 'moloch') { // a lump of slag is spat out
      this._noise(0.22, 800, 0.15 * v, 'lowpass');
      this._tone(130 * f, 62, 0.18, 'sawtooth', 0.07 * v);
    } else if (role === 'leviathan') {
      this._tone(1500 * f, 620, 0.12, 'triangle', 0.07 * v);
      this._noise(0.1, 4200, 0.09 * v, 'highpass');
    } else if (role === 'behemoth') {
      this._tone(210 * f, 82, 0.16, 'sine', 0.15 * v);
      this._noise(0.12, 500, 0.09 * v, 'bandpass');
    } else if (role === 'drowned_admiral') {
      this._tone(92 * f, 30, 0.32, 'triangle', 0.17 * v);
      this._noise(0.26, 480, 0.14 * v, 'lowpass');
    } else if (role === 'dune_scorpion') {
      this._tone(1700 * f, 420, 0.07, 'sawtooth', 0.05 * v);
      this._noise(0.05, 3200, 0.09 * v, 'highpass');
    } else if (role === 'crimson_cardinal') {
      this._tone(330 * f, 165, 0.1, 'square', 0.05 * v);
      this._tone(660 * f, 640, 0.14, 'sine', 0.05 * v);
    } else if (role === 'iron_lord') {
      this._tone(112 * f, 36, 0.2, 'sawtooth', 0.1 * v);
      this._noise(0.14, 700, 0.1 * v, 'lowpass');
    } else {
      this._tone(150 * f, 58, 0.09, 'square', 0.055 * v);
    }
  };

  // Danger that is worth looking up for: a shell on its way down, a bomb that runs to the player
  SoundEngine.prototype.playWarning = function (kind) {
    if (this._tooSoon('warn-' + kind, kind === 'fuse' ? 0.26 : 0.5)) return;
    if (kind === 'fuse') this._tone(920, 920, 0.06, 'square', 0.05);
    else if (kind === 'aim') this._tone(700, 1500, 0.8, 'sine', 0.04);
    else if (kind === 'rush') this._tone(90, 260, 0.55, 'sawtooth', 0.07);
    else if (kind === 'gaze') { // two voices that come together
      this._tone(300, 620, 0.95, 'sawtooth', 0.045);
      this._tone(940, 640, 0.95, 'sawtooth', 0.035);
    } else if (kind === 'fence') this._tone(1300, 260, 0.75, 'triangle', 0.07);
    else if (kind === 'slam') this._tone(60, 130, 0.85, 'square', 0.06);
    else if (kind === 'ram' || kind === 'saws') { // the saw spins up
      this._tone(120, 940, 0.8, 'sawtooth', 0.05);
      this._tone(60, 180, 0.8, 'square', 0.05);
    } else if (kind === 'line' || kind === 'arms') { // the coils load
      this._tone(210, 1700, 0.75, 'triangle', 0.06);
      this._noise(0.7, 4200, 0.03, 'highpass');
    } else if (kind === 'unfold') { // steel slides on steel, then locks
      this._noise(0.4, 2600, 0.07, 'bandpass');
      this._tone(150, 420, 0.42, 'sawtooth', 0.04);
      this._tone(95, 60, 0.14, 'square', 0.09, 0.42);
    } else if (kind === 'fire') { // the furnace draws air
      this._noise(0.85, 520, 0.13, 'lowpass');
      this._tone(70, 150, 0.85, 'sawtooth', 0.05);
    } else if (kind === 'ice') {
      this._tone(1900, 2600, 0.12, 'triangle', 0.05);
      this._tone(1500, 2300, 0.16, 'triangle', 0.05, 0.25);
      this._noise(0.6, 5200, 0.05, 'highpass', 0.1);
    } else if (kind === 'poison') {
      for (var q = 0; q < 4; q++) this._tone(150 + q * 30, 330 + q * 40, 0.11, 'sine', 0.09, q * 0.18);
    } else if (kind === 'balls') { // a ship's whistle, then the ports open
      this._tone(1250, 1650, 0.3, 'sine', 0.05);
      this._tone(1650, 1250, 0.3, 'sine', 0.05, 0.32);
    } else if (kind === 'blast') this._tone(1100, 300, 0.95, 'sine', 0.06);
    else if (kind === 'sting') this._tone(420, 1900, 0.85, 'triangle', 0.06);
    else if (kind === 'claws' || kind === 'leap') {
      for (var c = 0; c < 4; c++) this._tone(900, 500, 0.04, 'square', 0.05, c * 0.09);
    } else if (kind === 'dig') {
      this._noise(1.5, 260, 0.2, 'lowpass');
      this._tone(46, 80, 1.5, 'square', 0.04);
    } else if (kind === 'bell' || kind === 'holy') this._tone(196, 196, 0.8, 'sine', 0.1);
    else if (kind === 'cogs') { // a ratchet
      for (var r = 0; r < 7; r++) this._tone(340 + r * 45, 240, 0.045, 'square', 0.05, r * 0.1);
    } else if (kind === 'steam') this._noise(0.85, 2400, 0.09, 'bandpass');
    else this._tone(1500, 340, 1.05, 'sine', 0.055);
  };

  // A boss is brought in: a rising hum, then he is there with his whole weight
  SoundEngine.prototype.playTeleport = function (there) {
    if (there) {
      this._tone(1200, 90, 0.35, 'sine', 0.12);
      this._tone(70, 34, 0.45, 'triangle', 0.2);
      this._noise(0.25, 2600, 0.08, 'highpass');
      return;
    }
    this._tone(90, 760, 1.05, 'sine', 0.09);
    this._tone(135, 1140, 1.05, 'triangle', 0.04, 0.03);
    this._noise(1, 1800, 0.035, 'bandpass', 0.1);
  };

  // The warning of a boss is over: the blow itself
  SoundEngine.prototype.playBossBlow = function (kind) {
    if (this._tooSoon('blow-' + kind, 0.2)) return;
    if (kind === 'ram') {
      this._tone(150, 420, 0.6, 'sawtooth', 0.09);
      this._noise(0.6, 900, 0.12, 'bandpass');
    } else if (kind === 'gaze') {
      this._tone(640, 610, 1.1, 'sawtooth', 0.07);
      this._tone(320, 306, 1.1, 'square', 0.04);
    } else if (kind === 'pike' || kind === 'fence') { // iron in stone
      this._tone(1500, 900, 0.12, 'triangle', 0.09);
      this._noise(0.1, 1200, 0.12, 'bandpass');
    } else if (kind === 'saws') {
      this._tone(880, 520, 0.7, 'sawtooth', 0.05);
      this._noise(0.3, 3000, 0.08, 'highpass');
    } else if (kind === 'steam') {
      this._noise(0.6, 1700, 0.2, 'bandpass');
      this._tone(90, 40, 0.25, 'triangle', 0.14);
    } else if (kind === 'fire') {
      this._noise(0.8, 950, 0.2, 'lowpass');
      this._tone(110, 60, 0.5, 'sawtooth', 0.07);
    } else if (kind === 'ice') {
      this._noise(0.35, 4200, 0.16, 'highpass');
      this._tone(2300, 700, 0.18, 'triangle', 0.08);
    } else if (kind === 'poison') {
      this._noise(0.4, 800, 0.14, 'bandpass');
      this._tone(260, 70, 0.25, 'sine', 0.14);
    } else if (kind === 'balls' || kind === 'blast') {
      for (var b = 0; b < (kind === 'balls' ? 4 : 1); b++) {
        this._tone(105, 34, 0.24, 'triangle', 0.16, b * 0.05);
        this._noise(0.2, 600, 0.12, 'lowpass', b * 0.05);
      }
    } else if (kind === 'sting' || kind === 'claws') {
      this._tone(2100, 260, 0.14, 'sawtooth', 0.08);
      this._noise(0.12, 3400, 0.14, 'highpass');
    } else if (kind === 'leap' || kind === 'dig') {
      this._noise(0.4, 700, 0.16, 'bandpass');
    } else if (kind === 'bell' || kind === 'holy') { // the tones of a real bell
      [[196, 1.5, 0.13], [233, 1.1, 0.07], [392, 0.9, 0.07], [590, 0.5, 0.04]].forEach(function (n) { this._tone(n[0], n[0], n[1], 'sine', n[2]); }, this);
    } else if (kind === 'cogs') {
      this._tone(190, 70, 0.22, 'square', 0.09);
      this._tone(1400, 900, 0.12, 'triangle', 0.06, 0.03);
    } else {
      this._noise(0.28, 2600, 0.18, 'highpass');
      this._tone(1700, 90, 0.22, 'sawtooth', 0.09);
    }
  };

  // The tank is hit. share: damage of the whole strength
  SoundEngine.prototype.playPlayerHit = function (share) {
    if (this._tooSoon('hurt', 0.1)) return;
    this._tone(170, 52, 0.13, 'sawtooth', 0.12);
    this._noise(0.1, 1300, 0.13, 'bandpass');
    if (share > 0.12) this._tone(74, 28, 0.3, 'sine', 0.26);
  };

  SoundEngine.prototype.playLowHp = function () {
    if (this._tooSoon('low', 5)) return;
    this._tone(660, 660, 0.12, 'triangle', 0.13);
    this._tone(495, 495, 0.2, 'triangle', 0.13, 0.15);
  };

  SoundEngine.prototype.playBrickHit = function (destroyed) {
    this._noise(destroyed ? 0.18 : 0.09, destroyed ? 650 : 950, destroyed ? 0.16 : 0.1, 'bandpass');
    this._tone(destroyed ? 95 : 130, 40, 0.09, 'triangle', 0.09);
  };

  SoundEngine.prototype.playSteelHit = function () {
    this._tone(1150, 760, 0.08, 'triangle', 0.09);
    this._tone(1620, 920, 0.06, 'square', 0.04);
  };

  SoundEngine.prototype.playExplosion = function (big) {
    var dur = big ? 0.55 : 0.28;
    this._tone(big ? 95 : 120, 24, dur * 0.85, 'sawtooth', big ? 0.22 : 0.15);
    this._noise(dur, big ? 580 : 850, big ? 0.26 : 0.18, 'lowpass');
  };

  SoundEngine.prototype.playHit = function (isCrit) {
    if (isCrit) {
      this._tone(520, 880, 0.08, 'square', 0.09);
    } else {
      this._tone(210, 95, 0.06, 'triangle', 0.07);
    }
  };

  SoundEngine.prototype.playLootDrop = function (rarity) {
    if (rarity === 'mythic') {
      // Grand resonant mythic fanfare chime
      this._tone(523.25, 523.25, 0.5, 'triangle', 0.18, 0);
      this._tone(659.25, 659.25, 0.5, 'sine', 0.16, 0.06);
      this._tone(783.99, 783.99, 0.55, 'triangle', 0.16, 0.12);
      this._tone(1046.5, 1046.5, 0.75, 'sine', 0.15, 0.18);
    } else if (rarity === 'unique') {
      // Iconic resonant unique chime
      this._tone(587, 587, 0.45, 'triangle', 0.18, 0);
      this._tone(880, 880, 0.55, 'sine', 0.16, 0.07);
      this._tone(1174, 1174, 0.7, 'triangle', 0.14, 0.15);
    } else if (rarity === 'rare') {
      this._tone(660, 660, 0.18, 'triangle', 0.12, 0);
      this._tone(990, 990, 0.26, 'triangle', 0.11, 0.08);
    } else if (rarity === 'magic') {
      this._tone(740, 880, 0.16, 'sine', 0.09, 0);
    } else {
      this._tone(420, 360, 0.08, 'triangle', 0.06, 0);
    }
  };

  SoundEngine.prototype.playEquip = function () {
    this._tone(320, 540, 0.09, 'triangle', 0.11, 0);
    this._tone(540, 760, 0.11, 'sine', 0.09, 0.05);
  };

  SoundEngine.prototype.playGold = function () {
    this._tone(1320, 1760, 0.06, 'sine', 0.06, 0);
  };

  SoundEngine.prototype.playLevelUp = function () {
    var notes = [293.66, 369.99, 440, 587.33];
    for (var i = 0; i < notes.length; i++) {
      this._tone(notes[i], notes[i], 0.35, 'sawtooth', 0.09, i * 0.08);
      this._tone(notes[i] * 2, notes[i] * 2, 0.35, 'triangle', 0.06, i * 0.08);
    }
  };

  SoundEngine.prototype.playSkill = function (skillId) {
    if (skillId === 'shield') {
      this._tone(280, 620, 0.28, 'sine', 0.13);
      this._tone(420, 840, 0.24, 'triangle', 0.09, 0.04);
    } else if (skillId === 'dash') {
      this._noise(0.22, 1600, 0.16, 'bandpass');
      this._tone(160, 420, 0.18, 'sawtooth', 0.12);
    } else if (skillId === 'mortar') {
      this._tone(540, 120, 0.45, 'sine', 0.12);
    } else if (skillId === 'fan') {
      this._tone(240, 75, 0.18, 'sawtooth', 0.14);
      this._noise(0.16, 1300, 0.15, 'lowpass');
    } else if (skillId === 'nova') {
      this._tone(1280, 240, 0.34, 'sine', 0.14);
      this._noise(0.24, 2400, 0.12, 'highpass');
    } else if (skillId === 'turret') {
      this._tone(320, 480, 0.12, 'square', 0.09, 0);
      this._tone(480, 660, 0.15, 'triangle', 0.10, 0.09);
    } else if (skillId === 'overcharge') {
      this._tone(220, 880, 0.36, 'sawtooth', 0.14);
      this._tone(440, 1320, 0.32, 'triangle', 0.10, 0.06);
    } else if (skillId === 'flask') {
      this._tone(340, 520, 0.15, 'sine', 0.10, 0);
      this._tone(520, 740, 0.18, 'sine', 0.10, 0.09);
    }
  };

  // The sniper's shot is charged: a thin clear ring
  SoundEngine.prototype.playCharged = function () {
    this._tone(1180, 1760, 0.16, 'sine', 0.07);
  };

  // An elite falls: a low blow under the explosion
  SoundEngine.prototype.playEliteDeath = function () {
    this._tone(88, 30, 0.55, 'sine', 0.34);
    this._tone(176, 44, 0.3, 'triangle', 0.14);
  };

  // A boss falls: the blow, then a chord that goes down
  SoundEngine.prototype.playBossDeath = function () {
    this._tone(72, 22, 1.3, 'sine', 0.4);
    this._noise(1.1, 420, 0.24, 'lowpass');
    this._tone(293.66, 146.83, 1.1, 'sawtooth', 0.09, 0.12);
    this._tone(440, 220, 1.1, 'triangle', 0.11, 0.12);
  };

  // Kills in a row climb a scale; several at once are heard one after another
  SoundEngine.prototype.playKillRow = function (n) {
    if (!this.ctx) return;
    var STEPS = [0, 2, 4, 7, 9], i = Math.min(n, 16) - 2;
    var f = 392 * Math.pow(2, (STEPS[i % 5] + 12 * Math.floor(i / 5)) / 12);
    var now = this.ctx.currentTime, at = Math.max(now, (this._rowAt || 0) + 0.07);
    if (at - now > 0.4) return;
    this._rowAt = at;
    this._tone(f, f, 0.16, 'triangle', 0.1, at - now);
    this._tone(f * 2, f * 2, 0.1, 'sine', 0.04, at - now);
  };

  SoundEngine.prototype.playAlarm = function () {
    this._tone(480, 360, 0.16, 'sawtooth', 0.12, 0);
    this._tone(480, 360, 0.16, 'sawtooth', 0.12, 0.2);
  };

  SoundEngine.prototype.playBossHorn = function () {
    this._tone(110, 92, 0.9, 'sawtooth', 0.18, 0);
    this._tone(165, 138, 0.9, 'square', 0.10, 0.05);
  };

  IS.Sound = new SoundEngine();
})(window.IronSanctuary);
