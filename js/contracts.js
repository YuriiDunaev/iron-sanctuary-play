// Contracts: goals between runs. The list is IS.CONTRACTS in constants.js.
//
// The profile keeps finished contracts and the sums of finished runs. The run keeps its own part
// (game.runGoals), which is saved with the run: a reload returns the fight together with its
// facts, so nothing is counted twice. When a run ends or is given up, its sums join the profile.
window.IronSanctuary = window.IronSanctuary || {};
(function (IS) {
  'use strict';
  var say = IS.say;

  // What a contract looks at. game: the current state, d: the event, f: facts of this run.
  // Returns how much the contract moves: true is 1, a number is added (or compared, for 'max').
  // A fact that an older save does not know is not taken for a kept promise, so it is compared with false.
  var RULES = {
    boss: {
      dry:     function (g, d, f) { return !f.flask; },
      thaw:    function (g, d, f) { return d.id === 'leviathan' && !f.chilled; },
      quick:   function (g, d, f) { return d.id === 'moloch' && g.runElapsedSec - f.fightAt < 60; },
      throne:  function (g) { return last(g); },
      guard:   function (g) { return g.map.floor >= 5 && g.eagleHp >= g.eagleMaxHp * 0.9; },
      hard5:   function (g) { return g.map.floor >= 5 && IS.difficultyRules(g.runDifficulty).id === 'hard'; },
      hard10:  function (g) { return last(g) && IS.difficultyRules(g.runDifficulty).id === 'hard'; },
      four:    function (g) { return last(g) && 1 << IS.TANK_CLASSES.findIndex(function (c) { return c.id === g.player.classId; }); },
      escort:  function (g, d, f) { return g.floorMode === 'escort' && f.eagleHit === false; },
      hq:      function (g) { return !!g._hqStands(); },
      thrift:  function (g, d, f) { return g.map.floor >= 5 && f.bought === false; },
      crystals: function (g, d, f) { return f.altarFell === false && g.altars.some(function (a) { return a.role !== 'hq'; }); },
      forges:  function (g) {
        var all = g.floorMode === 'forges' ? g.forgeZones.length : 0;
        return all > 0 && g.turrets.filter(function (t) { return t.forge && t.hp > 0; }).length >= all;
      }
    },
    floor: {
      paladin: function (g, d) { return d.tank === 'paladin' && d.floor; },
      pyro:    function (g, d) { return d.tank === 'pyro' && d.floor; },
      techno:  function (g, d) { return d.tank === 'techno' && d.floor; },
      sniper:  function (g, d) { return d.tank === 'cryo_sniper' && d.floor; }
    },
    cleared: {
      calm:    function (g, d, f) { return !f.eagleHit; },
      pact:    function (g, d) { return d.rule === 'blood_pact'; }
    },
    shot:    { rail: function (g, d) { return d.style === 'rail' && d.kills >= 3; } },
    kill:    { ash: function (g, d) { return d.burning; } },
    fuse:    { mythic: function (g, d) { return d.rarity === 'mythic'; } },
    ram:     {
      ram:     function (g, d) { return d.elite; },
      rams:    function (g, d) { return d.tank === 'paladin'; }
    },
    // The enemy fell by this hand: 'turret' of the engineer or 'charged' shot of the sniper
    hand:    {
      crew:    function (g, d) { return d.by === 'turret' && g.player.classId === 'techno'; },
      still:   function (g, d) { return d.by === 'charged'; }
    },
    burn:    { blaze: function (g, d) { return d.now >= 6; } },
    barrel:  { barrel: function (g, d) { return d.kills >= 3; } },
    guest:   {
      rival:   function (g, d) { return d.rival; },
      convoy:  function (g, d) { return d.convoy; }
    },
    cage:    { rescue: function () { return true; } },
    away:    { lava: function (g, d, f) { return f.burned === false; } },
    worn:    {
      set:     function (g, d) { return d.set >= 4; },
      relics:  function (g, d) { return d.uniques >= 3; }
    },
    gold:    { purse: function (g, d) { return d.gold >= 1000; } },
    refuse:  { proud: function () { return true; } }
  };

  function part() {
    return { key: Date.now() + '-' + Math.random(), sums: {}, facts: {}, done: [] };
  }

  function last(g) { return g.map.floor === (IS.CAMPAIGN_FLOORS || 10); }

  // The sum of an 'each' contract is a set of bits, one for a tank
  function add(c, was, more) {
    if (c.mode === 'each') return was | more;
    return Math.min(c.n, c.mode === 'max' ? Math.max(was, more) : was + more);
  }

  function reached(c, sum) {
    if (c.mode !== 'each') return sum;
    for (var n = 0; sum; sum >>= 1) n += sum & 1;
    return n;
  }

  // Joins the part of a run to the profile, once
  function join(meta, run) {
    if (!run || run.closed) return;
    run.closed = true;
    IS.CONTRACTS.forEach(function (c) {
      var more = run.sums && Number(run.sums[c.id]);
      if (c.mode !== 'run' && more > 0) meta.contracts.sums[c.id] = add(c, meta.contracts.sums[c.id] || 0, more);
    });
  }

  IS.Contracts = {
    RULES: RULES,

    find: function (id) { return IS.CONTRACTS.find(function (c) { return c.id === id; }) || null; },

    // Profile fields, repaired: an unknown contract or paint is dropped, the rest stays
    load: function (raw, meta) {
      var src = (raw && raw.contracts) || {}, self = this;
      var out = { done: [], sums: {} };
      (Array.isArray(src.done) ? src.done : []).forEach(function (id) {
        if (self.find(id) && out.done.indexOf(id) === -1) out.done.push(id);
      });
      IS.CONTRACTS.forEach(function (c) {
        var v = src.sums && Number(src.sums[c.id]);
        if (v > 0) out.sums[c.id] = c.mode === 'each' ? v & ((1 << c.n) - 1) : Math.min(c.n, v);
      });
      // Ascension opens only with a victory on the hard difficulty: that finishes three contracts
      if (meta.maxAscensionUnlocked >= 1) {
        ['throne', 'hard5', 'hard10'].forEach(function (id) { if (out.done.indexOf(id) === -1) out.done.push(id); });
      }
      meta.contracts = out;
      meta.paints = (raw && Array.isArray(raw.paints) ? raw.paints : []).filter(function (id) { return IS.paint(id) && IS.paint(id).cost; });
      meta.paint = raw && this.hasPaint(meta, raw.paint) ? raw.paint : '';
      meta.eagle = raw && this.has(meta, 'eagle', raw.eagle) ? raw.eagle : '';
      meta.kits = raw && raw.kits && typeof raw.kits === 'object' ? raw.kits : {};
    },

    startRun: function (g) { g.runGoals = part(); },
    resumeRun: function (g, saved) {
      var r = saved && saved.key && saved.sums && saved.facts ? saved : part();
      if (!Array.isArray(r.done)) r.done = [];
      g.runGoals = r;
    },
    // The saved run is thrown away: the live part of the same run is newer than the saved one.
    // live: null when another kind of raid was played last, and that one still waits.
    endRun: function (g, live, saved) {
      var old = saved && saved.runGoals, self = this;
      join(g.meta, live && old && live.key !== old.key ? old : (live || old));
      // Two raids that waited beside each other may fill a contract only together
      IS.CONTRACTS.forEach(function (c) { if (self.progress(g, c) >= c.n) self.finish(g, c); });
    },

    isDone: function (g, c) { return g.meta.contracts.done.indexOf(c.id) !== -1; },

    // The parts of the raids that wait. The Raid of the Day of yesterday is over: it adds what it gathered,
    // but nothing that takes one raid can be finished in it
    waiting: function (g) {
      var big = g.getSavedRun('big'), day = g.getSavedRun('daily'), out = [];
      if (big && big.runGoals) out.push(big.runGoals);
      if (day && day.runGoals) out.push({ sums: day.runGoals.sums, closed: day.runGoals.closed, over: !g.getSavedDaily() });
      return out;
    },

    // run: the part of the run to count in; the title screen passes a list, one for each saved run
    progress: function (g, c, run) {
      if (this.isDone(g, c)) return c.n;
      return reached(c, [].concat(run || []).reduce(function (was, r) {
        var more = !r.closed && r.sums ? Number(r.sums[c.id]) || 0 : 0;
        if (more <= 0 || (r.over && c.mode === 'run')) return was;
        return c.mode === 'run' ? Math.max(was, add(c, 0, more)) : add(c, was, more); // one raid does it, or all together
      }, c.mode === 'run' ? 0 : g.meta.contracts.sums[c.id] || 0));
    },

    // Something happened in the fight
    note: function (g, event, data) {
      var run = g.runGoals, rules = RULES[event];
      if (!run || run.closed || g.isShortRun) return; // a ready tank would do half of them at once
      for (var id in rules) {
        var c = this.find(id);
        if (!c || this.isDone(g, c)) continue;
        var more = Number(rules[id](g, data || {}, run.facts)) || 0;
        if (more <= 0) continue;
        run.sums[id] = add(c, run.sums[id] || 0, more);
        if (this.progress(g, c, run) >= c.n) this.finish(g, c);
      }
    },

    // Facts that a later event asks about
    fact: function (g, name, value) {
      if (g.runGoals) g.runGoals.facts[name] = value;
    },

    finish: function (g, c) {
      if (this.isDone(g, c)) return;
      g.meta.contracts.done.push(c.id);
      if (g.runGoals) g.runGoals.done.push(c.id);
      g.saveMeta();
      IS.Sound.playLevelUp();
      g.ui.showBanner(say('Контракт выполнен: {what}', { what: this.rewardText(c) }), 'unique');
    },

    rewardText: function (c) {
      var r = c.reward;
      if (r.trophy) return say('трофей «{name}»', { name: IS.trophy(r.trophy).name });
      if (r.kit) return say('набор «{name}»', { name: IS.kit(r.kit).name });
      if (r.eagle) return IS.eagle(r.eagle).name;
      return say('окраска «{name}»', { name: IS.paint(r.paint).name });
    },

    // Open goals, the nearest to the end first; at equal distance the easier one, in the order of
    // the list. Hidden ones and those of a tank that is not open yet are left out.
    closest: function (g, run, count) {
      var self = this;
      return IS.CONTRACTS.filter(function (c) {
        return !c.hint && !self.isDone(g, c) && (!c.tank || g.meta.unlockedClasses.indexOf(c.tank) !== -1);
      }).map(function (c, i) {
        return { c: c, i: i, part: self.progress(g, c, run) / c.n };
      }).sort(function (a, b) { return b.part - a.part || a.i - b.i; }).slice(0, count).map(function (o) { return o.c; });
    },

    // Rewards follow from the finished contracts, so none can be given twice
    has: function (meta, kind, id) {
      return IS.CONTRACTS.some(function (c) { return c.reward[kind] === id && meta.contracts.done.indexOf(c.id) !== -1; });
    },
    openTrophies: function (meta) {
      var self = this;
      return IS.TROPHIES.filter(function (t) { return t.contract && self.has(meta, 'trophy', t.id); }).map(function (t) { return t.id; });
    },
    hasPaint: function (meta, id) {
      return !!IS.paint(id) && ((meta.paints || []).indexOf(id) !== -1 || this.has(meta, 'paint', id));
    },
    // Takes a paint, or buys the one that costs Glory. '' is the tank's own colour.
    choosePaint: function (g, id) {
      var m = g.meta, paint = IS.paint(id);
      if (id && !paint) return false;
      if (id && !this.hasPaint(m, id)) {
        if (!paint.cost || m.glory < paint.cost) return false;
        m.glory -= paint.cost;
        m.paints.push(id);
      }
      m.paint = id;
      g.saveMeta();
      return true;
    },
    // Another metal for the Eagle. '' is his own
    chooseEagle: function (g, id) {
      if (id && !this.has(g.meta, 'eagle', id)) return false;
      g.meta.eagle = id;
      g.saveMeta();
      return true;
    },
    // The kits of a tank that are open
    kitsOf: function (meta, tankId) {
      var self = this;
      return (IS.KITS[tankId] || []).filter(function (k) { return self.has(meta, 'kit', k.id); });
    },
    // The kit for a new run of this tank, or null for the usual start. true: a choice from the time of one kit
    kitOf: function (meta, tankId) {
      var id = meta.kits[tankId] === true ? tankId : meta.kits[tankId];
      return this.kitsOf(meta, tankId).find(function (k) { return k.id === id; }) || null;
    }
  };
})(window.IronSanctuary);
