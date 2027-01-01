window.IronSanctuary = window.IronSanctuary || {};

// The music (specs/live-orchestra): one score in D minor for three moods, played by the game itself on recorded notes
// (js/orchestra.js). It is written bar by bar while the fight goes on, so it can turn with the fight on any beat.
(function (IS) {
  // ==================== The score ====================
  var SCALE = [38, 40, 41, 43, 45, 46, 48]; // D E F G A Bb C
  var CHORDS = { Dm: [0], Eb: [1, 'flat'], Gm: [3], A: [4, 'sharp'], Bb: [5], C: [6] };
  var ROUND = ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'C', 'Bb', 'A'];
  // The theme of the Eagle over that round: bar, beat, note, beats
  var THEME = [[0, 0, 50, 2], [0, 2, 57, 2], [1, 0, 58, 1.5], [1, 1.5, 57, 0.5], [1, 2, 53, 2], [2, 0, 55, 1.5], [2, 1.5, 57, 0.5], [2, 2, 58, 2], [3, 0, 57, 4],
    [4, 0, 50, 2], [4, 2, 57, 2], [5, 0, 60, 1.5], [5, 1.5, 58, 0.5], [5, 2, 55, 2], [6, 0, 53, 1], [6, 1, 55, 1], [6, 2, 58, 1], [6, 3, 57, 1], [7, 0, 52, 2], [7, 2, 49, 2]];
  // bars: the harmony. theme: on which bar it begins. who: who plays it in each round, '' nobody: a long raid needs rests
  var MOODS = {
    explore: { bpm: 84, bars: ROUND, theme: 0, who: ['horn', '', 'cello', ''] },
    combat: { bpm: 112, bars: ROUND.concat('Gm', 'Gm', 'Eb', 'A'), theme: 0, who: ['', 'horn', 'horn'] },
    boss: { bpm: 126, bars: ['Dm', 'Dm', 'Eb', 'Dm'].concat(ROUND), theme: 4, who: ['horn', 'trombone'] }
  };
  var RUN = [0, 0, 0, 4, 0, 0, 2, 0, 0, 0, 4, 0, 5, 4, 2, 1]; // the strings of a fight, steps of the scale over the root
  var STABS = [0, 3, 6, 9, 12, 14];                         // the brass of a boss, sixteenths
  var CALM = { explore: 0, combat: 1, boss: 2 };

  function step(chord, n) {
    var c = CHORDS[chord], i = c[0] + n, k = ((i % 7) + 7) % 7, m = SCALE[k];
    if (c[1] === 'sharp' && k === 6) m++;
    if (c[1] === 'flat' && k === 1) m--;
    return m + 12 * Math.floor(i / 7);
  }

  // Everything that sounds in one bar: [instrument, note, beat, beats, strength]
  function bar(mood, n, round) {
    var M = MOODS[mood], chord = M.bars[n], out = [], r = step(chord, 0), last = n === M.bars.length - 1, i;
    var put = function (who, note, beat, beats, v) { out.push([who, note, beat, beats, v]); };
    if (r > 45) r -= 12;
    var low = r > 40 ? r - 12 : r; // for the tuba and the short basses
    var third = step(chord, 2), fifth = step(chord, 4), up = fifth + 24 > 74 ? fifth + 12 : fifth + 24, who = M.who[round % M.who.length];

    if (mood === 'explore') {
      put('bass', r - 12 < 28 ? r : r - 12, 0, 4.1, 0.5);
      put('cello', r + 12 > 57 ? r : r + 12, 0, 4.1, 0.42);
      put('cello', fifth + (fifth < 48 ? 12 : 0), 0, 4.1, 0.34);
      if (round % 2 === 0 || n > 3) put('violin', third + 24 > 72 ? third + 12 : third + 24, 0, 4.1, n < 4 ? 0.2 : 0.3);
      put('boom', 0, 0, 1, 0.5); put('boom', 0, 0.5, 1, 0.26); // a heart
      if (n % 2) put('anvil', 0, 2, 1, 0.16);                  // somebody works far away
      if (n > 3) for (i = 0; i < 8; i++) put('celloS', r + 12, i / 2, 0.3, 0.16 + 0.03 * (n - 4) + (i % 4 ? 0 : 0.06));
      if (n > 5) for (i = 8; i < 16; i += last ? 1 : 2) put('drum', i % 2, i / 4, 0.3, 0.12 + i * 0.02 + (last ? 0.12 : 0));
    }

    if (mood === 'combat') {
      var turn = n > 7; // the last four bars climb
      RUN.forEach(function (g, k) { put('celloS', step(chord, g) + (r < 41 ? 12 : 0), k / 4, 0.3, k % 16 === 0 || k === 3 || k === 6 || k === 10 || k === 12 ? 0.8 : 0.45); });
      for (i = 0; i < 8; i++) put('bassS', low, i / 2, 0.3, i % 4 ? 0.5 : 0.75);
      [[0, 1], [3, 0.5], [6, 0.8], [8, 0.45], [10, 0.7], [12, 0.9], [14, 0.5]].concat(n % 4 === 3 ? [[13, 0.5], [15, 0.7]] : []).forEach(function (d) { put('drum', d[0] % 2, d[0] / 4, 0.3, d[1] * 0.8); });
      put('boom', 0, 0, 1, 0.9); put('boom', 0, 2.5, 1, 0.5);
      put('anvil', 0, 1, 1, 0.4); put('anvil', 1, 3, 1, 0.5);
      if (n % 2 === 0 || turn) (turn ? [0, 3, 6, 8, 11, 14] : [0, 3, 6]).forEach(function (k) { put('tromboneS', r, k / 4, 0.4, 0.75); put('tromboneS', r + 7, k / 4, 0.4, 0.55); });
      put('cello', r + 12, 0, 4, 0.3);
      if (turn) { put('violinT', up, 0, 4, 0.4 + (n - 8) * 0.12); put('horn', fifth + (fifth < 48 ? 12 : 0), 0, 3.8, 0.5 + (n - 8) * 0.1); }
      if (last) for (i = 0; i < 16; i++) put('timpani', 33, i / 4, 0.3, 0.3 + i * 0.045);
    }

    if (mood === 'boss') {
      for (i = 0; i < 16; i++) {
        put('celloS', (i % 4 === 2 ? step(chord, 1) : r) + (r > 43 ? 0 : 12), i / 4, 0.3, STABS.indexOf(i) >= 0 ? 0.9 : 0.5);
        if (i % 2 === 0) put('bassS', low, i / 4, 0.3, 0.8);
        put('drum', i % 2, i / 4, 0.3, STABS.indexOf(i) >= 0 ? 0.9 : 0.3);
      }
      STABS.forEach(function (k) {
        put('tromboneS', r, k / 4, 0.4, 0.9); put('tubaS', low, k / 4, 0.4, 0.8);
        if (n < 4) put('tromboneS', r + (k === 9 ? 1 : 7), k / 4, 0.4, 0.7);
      });
      put('boom', 0, 0, 1, 1); put('boom', 0, 2.25, 1, 0.7);
      put('anvil', 0, 1, 1, 0.55); put('anvil', 0, 1.75, 1, 0.25); put('anvil', 1, 3, 1, 0.65);
      put('timpani', low, 0, 1.6, 0.8); put('timpani', low, 1.5, 1, 0.55);
      put('violinT', n < 4 ? 69 : up, 0, 4, n < 4 ? 0.35 + n * 0.08 : 0.42);
      put('celloT', r + 12, 0, 4, 0.4); put('tuba', low, 0, 3.6, 0.5);
      if (n === 0 || n === 4) put('gong', 0, 0, 12, n ? 0.45 : 0.8);
    }

    if (who) THEME.forEach(function (t) {
      if (t[0] !== n - M.theme) return;
      if (mood === 'explore') { put(who, t[2], t[1], t[3], who === 'cello' ? 0.7 : 0.5); return; }
      if (who === 'horn') put('horn', t[2], t[1], t[3] * 0.96, mood === 'boss' ? 1 : 0.85);
      put('violin', t[2] + 12, t[1], t[3], 0.62);
      if (mood === 'boss') put('trombone', t[2] - 12, t[1], t[3] * 0.95, who === 'trombone' ? 1 : 0.85);
    });
    return out;
  }

  // ==================== The orchestra ====================
  // The notes of each instrument: the recording and its real height in Hz, 0 for a drum
  var NOTES = {
    bass: [['cb_sus_E0', 41.2], ['cb_sus_A0', 58.3], ['cb_sus_D1', 73.4]], bassS: [['cb_sp_A0', 58.5], ['cb_sp_D1', 72.6]],
    cello: [['ce_sus_G1', 97.9], ['ce_sus_D2', 146.8], ['ce_sus_A2', 220.3]], celloT: [['ce_trem_D2', 146.1], ['ce_trem_A2', 219.8]],
    celloS: [['ce_sp_G1a', 98], ['ce_sp_G1b', 98.4], ['ce_sp_D2a', 147.8], ['ce_sp_D2b', 147.8], ['ce_sp_A2a', 220.5], ['ce_sp_A2b', 220.6], ['ce_sp_E3a', 329.6], ['ce_sp_E3b', 329.6]],
    violin: [['vn_sus_D3', 293.1], ['vn_sus_A3', 440.4], ['vn_sus_C4', 523]], violinT: [['vn_trem_D3', 292.2], ['vn_trem_A3', 440.4]],
    horn: [['hn_sus_D2', 146.7], ['hn_sus_F2', 173.8], ['hn_sus_A2', 219.6], ['hn_sus_C3', 261.3]],
    trombone: [['tb_sus_A0', 58.4], ['tb_sus_F1', 87.4], ['tb_sus_A1', 116.6], ['tb_sus_D2', 146.8]],
    tromboneS: [['tb_st_A0', 58.3], ['tb_st_F1', 87.4], ['tb_st_A1', 116.5], ['tb_st_F2', 174.8]],
    tuba: [['tu_sus_A0', 58.4], ['tu_sus_D1', 77.8]], tubaS: [['tu_st_A0', 57.8]], timpani: [['ti_2', 58.5], ['ti_3', 71.1]],
    drum: [['te_1', 0], ['te_2', 0], ['gi_1', 0], ['gi_2', 0]], boom: [['bd', 0], ['bd_m', 0]], anvil: [['brake', 0]], gong: [['gong', 0]]
  };
  // Where it sits, how much of the hall it gets, how loud; for those that hold a note: how it begins and ends, seconds
  var SEATS = {
    bass: [0.4, 0.2, 0.55, 0.06, 0.4], bassS: [0.4, 0.16, 0.5], cello: [0.28, 0.35, 0.4, 0.07, 0.45], celloS: [0.25, 0.25, 0.55], celloT: [0.3, 0.35, 0.34, 0.05, 0.35],
    violin: [-0.4, 0.45, 0.34, 0.05, 0.4], violinT: [-0.45, 0.45, 0.26, 0.06, 0.4], horn: [-0.2, 0.5, 0.46, 0.03, 0.3], trombone: [0.25, 0.35, 0.42, 0.02, 0.25], tromboneS: [0.28, 0.3, 0.5],
    tuba: [0.3, 0.25, 0.42, 0.03, 0.25], tubaS: [0.32, 0.2, 0.5], timpani: [-0.1, 0.35, 0.5], drum: [0, 0.25, 0.55], boom: [0, 0.2, 0.75], anvil: [-0.3, 0.4, 0.3], gong: [0.15, 0.5, 0.45]
  };
  var LEVEL = { explore: 0.23, combat: 0.23, boss: 0.18 }; // under the sounds of the fight; the parts are played softer and louder by themselves
  var AHEAD = 0.25;  // seconds: what is nearer than that is already given to the browser
  var PATIENCE = 6;  // seconds of quiet before the music calms down

  IS.Score = { moods: MOODS, bar: bar, notes: NOTES, seats: SEATS };

  function near(a, b) { return a + Math.random() * (b - a); } // its own chance, the chance of the game is not touched
  function hertz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  // Which recording plays this note, and how fast. turn: the next one of equal ones
  function choose(who, note, turn) {
    var list = NOTES[who], f = hertz(note);
    if (!list[0][1]) return who === 'drum' ? [list[(note ? 2 : 0) + turn % 2][0], near(0.97, 1.03)] : [list[turn % list.length][0], who === 'anvil' ? (note ? 1.06 : 0.94) : 1];
    var far = function (s) { return Math.abs(Math.log(f / s[1])); }, least = Math.min.apply(null, list.map(far));
    var good = list.filter(function (s) { return far(s) < least + 0.014; }), s = good[turn % good.length];
    return [s[0], f / s[1]];
  }
  IS.Score.choose = choose;

  var S = IS.Sound;

  // The recordings are read once; a browser that cannot read them keeps the music made of plain tones
  S.constructor.prototype._tune = function () {
    var files = IS.ORCHESTRA_FILES || {}, names = Object.keys(files), self = this, notes = {}, left = names.length, wrong = 0;
    if (this.orchestra || this._tuning) return;
    this._tuning = true;
    var done = function () {
      if (--left > 0) return;
      self._tuning = false;
      if (wrong) self.plainMusic = true;
      else self.orchestra = notes;
      self._startMusicEngine();
    };
    if (!left) { left = 1; wrong = 1; done(); return; }
    var next = function () {
      var n = names.shift();
      if (!n) return;
      var text = atob(files[n]), bytes = new Uint8Array(text.length), once = false;
      for (var i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
      var end = function (buf) {
        if (once) return;
        once = true;
        if (buf) notes[n] = buf;
        else wrong++;
        done();
        next();
      };
      var wait = self.ctx.decodeAudioData(bytes.buffer, end, function () { end(null); });
      if (wait && wait.catch) wait.catch(function () { end(null); });
    };
    for (var k = 0; k < 4; k++) next();
  };

  var plain = S._startMusicEngine, mix = S._updateMusicMix;
  S.constructor.prototype._startMusicEngine = function () {
    if (!this.ctx || this.musicRunning) return;
    if (this.plainMusic) { plain.call(this); return; }
    if (!this.orchestra) { this._tune(); return; }
    this.musicRunning = true;
    this._seat();
    var self = this;
    (function tick() {
      if (!self.musicRunning) return;
      if (self.ctx.state === 'running') self._conduct();
      self.musicTimer = setTimeout(tick, 60);
    })();
  };

  // The hall: every instrument has its seat, all go through the volume of the music, past the effects
  S.constructor.prototype._seat = function () {
    var ctx = this.ctx, sr = ctx.sampleRate, ir = ctx.createBuffer(2, Math.round(sr * 1.7), sr), self = this;
    for (var c = 0; c < 2; c++) for (var d = ir.getChannelData(c), i = Math.round(sr * 0.012), y = 0; i < d.length; i++) {
      y += Math.max(0.12, 0.75 - i / sr * 0.6) * ((Math.random() * 2 - 1) - y);
      d[i] = y * Math.exp(-i / sr * 3.4);
    }
    var hall = ctx.createConvolver(), thin = ctx.createBiquadFilter(), wet = ctx.createGain();
    hall.buffer = ir; thin.type = 'highpass'; thin.frequency.value = 220; wet.gain.value = 0.55;
    this.musicFilter = ctx.createBiquadFilter(); // the windows of the game muffle it
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 16000;
    this.musicMaster = ctx.createGain();
    this.musicMaster.gain.value = 0.0001;
    this.beside = ctx.createGain(); // steps back before danger, see _duck
    this.beside.gain.value = 1.7;
    thin.connect(hall); hall.connect(wet); wet.connect(this.musicFilter);
    this.musicFilter.connect(this.musicMaster); this.musicMaster.connect(this.beside); this.beside.connect(this.out);
    this.seats = {};
    Object.keys(SEATS).forEach(function (who) {
      var s = SEATS[who], seat = ctx.createGain(), side = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(), send = ctx.createGain();
      if (side.pan) side.pan.value = s[0];
      send.gain.value = s[1];
      seat.connect(side); side.connect(self.musicFilter); side.connect(send); send.connect(thin);
      self.seats[who] = seat;
    });
    this.tape = { mood: this.musicMood, bar: 0, beat: 0, round: 0, at: ctx.currentTime + 0.1, held: [], turn: {}, loud: ctx.currentTime };
    this._updateMusicMix();
  };

  S.constructor.prototype._updateMusicMix = function () {
    if (!this.tape) { mix.call(this); return; }
    var t = this.ctx.currentTime, off = this.muted || this.musicMuted;
    this.musicMaster.gain.cancelScheduledValues(t);
    this.musicMaster.gain.setTargetAtTime(off ? 0.0001 : LEVEL[this.tape.mood] * (this.musicDucked ? 0.45 : 1) * this.musicVolume, t, 0.25);
    this.musicFilter.frequency.cancelScheduledValues(t);
    this.musicFilter.frequency.setTargetAtTime(this.musicDucked ? 900 : 16000, t, 0.3);
  };

  // Gives the browser the beats that come next. The mood turns on a beat: up at once, down after some quiet
  S.constructor.prototype._conduct = function () {
    var now = this.ctx.currentTime, p = this.tape;
    if (CALM[this.musicMood] >= CALM[p.mood]) p.loud = now;
    if (p.at < now - 0.2) { p.at = now + 0.05; p.beat = 0; } // the page was away
    while (p.at < now + AHEAD) {
      var want = this.musicMood;
      if (want !== p.mood && (CALM[want] > CALM[p.mood] || now - p.loud > PATIENCE)) {
        this._turnTo(want, p.at);
      }
      var M = MOODS[p.mood], beat = 60 / M.bpm, self = this;
      if (!(this.muted || this.musicMuted)) bar(p.mood, p.bar, p.round).forEach(function (e) {
        if (Math.floor(e[2] + 0.001) === p.beat) self._note(e[0], e[1], p.at + (e[2] - p.beat) * beat, e[3] * beat, e[4]);
      });
      p.at += beat;
      if (++p.beat === 4) { p.beat = 0; if (++p.bar === M.bars.length) { p.bar = 0; p.round++; } }
    }
  };

  S.constructor.prototype._turnTo = function (mood, at) {
    var p = this.tape;
    p.held.forEach(function (v) { if (v.end > at) { v.gain.cancelScheduledValues(at); v.gain.setTargetAtTime(0, at, 0.12); } }); // the long notes of the old harmony
    p.held = [];
    p.mood = mood; p.bar = 0; p.beat = 0; p.round = 0;
    if (!(this.muted || this.musicMuted) && mood !== 'explore') this._note('boom', 0, at, 1, 1);
    this._updateMusicMix();
  };

  S.constructor.prototype._note = function (who, note, t, dur, v) {
    var p = this.tape, ctx = this.ctx, seat = SEATS[who], turn = p.turn[who] = (p.turn[who] || 0) + 1, is = choose(who, note, who === 'boom' ? (v > 0.8 ? 1 : 0) : turn);
    var buf = this.orchestra[is[0]], src = ctx.createBufferSource(), dull = ctx.createBiquadFilter(), g = ctx.createGain(), rise = seat[3] || 0.002, fall = seat[4] || 0.25;
    v *= near(0.93, 1.05);
    t = Math.max(ctx.currentTime, t + near(-0.005, 0.008)); // people, not a machine
    var loud = seat[2] * Math.pow(v, 1.2), off = t + (seat[3] ? Math.max(rise, dur) : who === 'gong' ? 6 : who === 'boom' || who === 'timpani' ? 1.5 : 0.5);
    src.buffer = buf;
    src.playbackRate.value = is[1];
    dull.type = 'lowpass';
    dull.frequency.value = 1400 + 11000 * v * v; // played softly it is darker
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud, t + rise);
    g.gain.setValueAtTime(loud, off);
    g.gain.setTargetAtTime(0, off, fall / 3);
    src.connect(dull); dull.connect(g); g.connect(this.seats[who]);
    src.start(t);
    src.stop(off + fall * 2.5);
    src.onended = function () { g.disconnect(); };
    if (seat[3]) {
      p.held = p.held.filter(function (h) { return h.end > t; });
      p.held.push({ gain: g.gain, end: off + fall });
    }
  };
})(window.IronSanctuary);
