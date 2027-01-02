// The story of the great thing of a floor (specs/memorable-places/): it feels who is near, goes along with the task, answers to
// shells and remembers the victory. One thing a floor; what it shows of itself is in js/places.js.
// Nothing here hurts the player or the Eagle, and no seeded random number is spent: the same floor stays the same.
(function (IS) {
  'use strict';
  var Game = IS.Game, U = IS.UTILS, TS = IS.TILE_SIZE;
  var say = IS.say;

  function sound(at, name, gain, rate, wait) { IS.Sound.at(at.x, at.y)._rec(name, gain, { rate: rate || 1, at: wait || 0 }); }
  function foes(g, at, far) {
    return g.enemies.filter(function (e) { return e.hp > 0 && !e.waits && U.dist(e.x, e.y, at.x, at.y) < far; })
      .sort(function (a, b) { return U.dist(a.x, a.y, at.x, at.y) - U.dist(b.x, b.y, at.x, at.y); });
  }
  // The dry floor nearest to a point
  function dry(g, x, y) {
    var best = null, far = Infinity, m = g.map;
    for (var r = 2; r < m.rows - 2; r++) for (var c = 2; c < m.cols - 2; c++) {
      var d = U.dist((c + 0.5) * TS, (r + 0.5) * TS, x, y);
      if (d < far && !m.isSolidForTank(c, r)) { far = d; best = { x: (c + 0.5) * TS, y: (r + 0.5) * TS }; }
    }
    return best || { x: g.player.x, y: g.player.y };
  }
  // Every shell counts up; at the last one the trick is done and the thing rests
  function counted(w, need, rest) {
    if (w.rest > 0) return false;
    w.hits = (w.hits || 0) + 1;
    if (w.hits < need) return false;
    w.hits = 0;
    w.rest = rest;
    return true;
  }

  // start: its state, kept in the save; near: who stands close, several times a second; part: the task went on by so much, 0 to 1;
  // touch: a shell of the player; boss: he has come; won: he has fallen; tick: every frame
  var WONDERS = IS.WONDERS = {
    // An old war machine frozen in a block. The task, shells and above all fire melt it; at the latest the boss wakes it
    block: {
      reload: 1.15, speed: 74, damage: 0.95, hp: 420, hpPower: 120, // it must not win alone
      start: function () { return { thaw: 0, seen: 0 }; },
      near: function (g, w, l, at) {
        if (l.open) return;
        // The cold around it
        g.enemies.concat(g.player).forEach(function (e) {
          if (e.hp > 0 && U.dist(e.x, e.y, at.x, at.y) < 150) e.slowTimer = Math.max(e.slowTimer || 0, 0.5);
        });
      },
      part: function (g, w, l, at, by) { this.warm(g, w, l, at, by * 0.8); },
      touch: function (g, w, l, at, pr) { this.warm(g, w, l, at, pr.burn || pr.style === 'flame' ? 0.03 : 0.014); },
      boss: function (g, w, l, at) { this.warm(g, w, l, at, 1); },
      warm: function (g, w, l, at, by) {
        if (l.open) return;
        var was = Math.floor(w.thaw * 5);
        w.thaw = Math.min(1, w.thaw + by);
        if (w.thaw >= 1) return this.wake(g, w, l, at);
        if (Math.floor(w.thaw * 5) === was) return;
        IS.Sound.at(at.x, at.y)._rec('ice_b', 0.5, { rate: 0.8 });
        g.spawnParticles(at.x, at.y - 90, '#dff6ff', 14, 120);
      },
      wake: function (g, w, l, at) {
        l.open = w.open = true;
        IS.Sound.at(at.x, at.y)._rec('ice_a', 0.9, { rate: 0.75 });
        IS.Sound.at(at.x, at.y)._rec('ice_d', 0.7, { at: 0.12, rate: 0.9 });
        g.spawnShockRing(at.x, at.y - 30, 150, '#bff1ff');
        g.spawnBlast(at.x, at.y - 40, 90, 'cryo');
        g.spawnParticles(at.x, at.y - 60, '#e6f9ff', 46, 260);
        g.shakeScreen(7);
        // Down the steps, or to another side if something is there
        var map = g.map, out = [[at.x, (l.r1 + 2) * TS], [(l.c0 - 1) * TS, at.y], [(l.c1 + 2) * TS, at.y], [at.x, (l.r0 - 1) * TS]].find(function (q) {
          return [-20, 20].every(function (x) { return [-20, 20].every(function (y) { return !map.isSolidForTank(Math.floor((q[0] + x) / TS), Math.floor((q[1] + y) / TS)); }); });
        }) || [g.player.x, g.player.y];
        var t = new IS.SentryTurret(out[0], out[1], Math.max(6, Math.round(g.player.stats.finalDmg * this.damage)), 99999, true);
        t.machine = true;
        t.radius = 20;
        t.hullAngle = t.angle = Math.PI / 2;
        t.range = 400;
        t.maxHp = t.hp = this.hp + this.hpPower * g.getPowerLevel();
        g.turrets.push(t);
      }
    },

    // The great anvil of the Forge: who strikes it well gets red-hot shells
    anvil: {
      need: 4, shells: 12,
      start: function () { return { hits: 0, hot: 0, ring: 0 }; },
      tick: function (g, w, l, at, dt) { w.ring = Math.max(0, w.ring - dt * 2); },
      touch: function (g, w, l, at) {
        w.ring = 1;
        sound(at, ['ping_a', 'ping_b'][w.hits % 2], 0.7, 0.72);
        g.spawnParticles(at.x, at.y - 70, '#ffc46a', 9, 190);
        if (!counted(w, this.need, 10)) return;
        w.hot = this.shells;
        sound(at, 'bong', 0.6, 0.8);
        g.spawnShockRing(at.x, at.y - 40, 130, '#ff9a3c');
        g.spawnParticles(g.player.x, g.player.y, '#ff9a3c', 20, 150);
      },
      won: function (g, w) { w.cold = true; }
    },

    // The fallen crown of fire throws its coals about
    crown: {
      need: 6, coals: 5,
      start: function () { return { hits: 0, leap: 0 }; },
      tick: function (g, w, l, at, dt) { w.leap = Math.max(0, w.leap - dt * 1.3); },
      touch: function (g, w, l, at) {
        w.leap = 1;
        sound(at, 'plate_b', 0.5, 0.7);
        g.spawnParticles(at.x, at.y - 40, '#ffb45a', 10, 170);
        if (!counted(w, this.need, 12)) return;
        sound(at, 'boom_low', 0.5, 1.1);
        g.spawnShockRing(at.x, at.y, 190, '#ff9a3c');
        for (var k = 0, lit = 0; k < 16 && lit < this.coals; k++) {
          var a = k * 2.4, x = at.x + Math.cos(a) * 178, y = at.y + Math.sin(a) * 150;
          if (g.map.isSolidForTank(Math.floor(x / TS), Math.floor(y / TS))) continue;
          g._burnGround(x, y, 52, 4.5, 0.6);
          g.spawnBlast(x, y, 46, 'fire');
          lit++;
        }
      }
    },

    // The fallen bell: deaf and dizzy are the enemies near it. It tolls when a raid on the Eagle sets out
    bell: {
      need: 5, far: 300, held: 1.1,
      start: function () { return { hits: 0, swing: 0, toll: 0, next: 0, told: false }; },
      tick: function (g, w, l, at, dt) {
        w.swing = Math.max(0, w.swing - dt * 0.7);
        if (g.raidWarning && !w.told) w.toll = 2;
        w.told = !!g.raidWarning;
        if (w.toll < 1 || (w.next -= dt) > 0) return;
        w.toll--;
        w.next = 1.3;
        this.ring(g, w, at, 0.75);
      },
      ring: function (g, w, at, loud) {
        w.swing = 1;
        sound(at, 'bong', loud, 0.6);
        g.spawnShockRing(at.x, at.y, 130 + loud * 90, '#ffd79a');
      },
      touch: function (g, w, l, at) {
        this.ring(g, w, at, 0.5);
        if (!counted(w, this.need, 14)) return;
        sound(at, 'gong', 0.9, 0.8);
        g.spawnShockRing(at.x, at.y, this.far, '#ffe6b8');
        g.shakeScreen(5);
        foes(g, at, this.far).forEach(function (e) {
          if (!(e.stunImmunity > 0)) e.stunTimer = Math.max(e.stunTimer || 0, e.tier === 'boss' ? 0.35 : WONDERS.bell.held);
        });
      },
      won: function (g, w) { w.toll = 5; w.next = 0.6; }
    },

    // The great gear in the floor carries whoever stands on it. At each stroke of its clock it goes the other way; a shell at a wheel does it at once
    gear: {
      also: 'wheel', pace: 0.1, fast: 0.26, beat: 12, far: 205,
      start: function () { return { turn: 0, way: 1, speed: 0, beat: 12, haste: 0 }; },
      tick: function (g, w, l, at, dt) {
        w.haste = Math.max(0, w.haste - dt);
        w.beat -= dt;
        if (w.beat <= 0 && !w.still) this.stroke(g, w, at, 0.3);
        // Iron so heavy comes to rest first and then sets out the other way
        var want = w.still ? 0 : w.way * (w.haste > 0 ? this.fast : this.pace);
        w.speed += Math.max(-dt * 0.16, Math.min(dt * 0.16, want - w.speed));
        var by = w.speed * dt, far = this.far, on = function (o) { return o && U.dist(o.x, o.y, at.x, at.y) < far; };
        w.turn = (w.turn + by) % (Math.PI * 2);
        if (Math.abs(by) < 1e-6) return;
        [g.player].concat(g.enemies, g.turrets).forEach(function (o) {
          if (!on(o) || o.hp <= 0 || o.fixed || o.suite || o.isBaseTower || o.forge || o.move || o.trickOn || o.strikeOn || o.waits) return;
          g._moveTank(o, -(o.y - at.y) * by, (o.x - at.x) * by, false);
          if (o.hullAngle !== undefined) o.hullAngle += by;
        });
        [g.lootDrops, g.mines, g.casings, g.decals].forEach(function (list) {
          list.forEach(function (o) {
            if (!on(o)) return;
            var x = o.x - at.x, y = o.y - at.y;
            o.x -= y * by;
            o.y += x * by;
          });
        });
      },
      stroke: function (g, w, at, loud) {
        w.way = -w.way;
        w.beat = this.beat;
        sound(at, 'latch', loud, 0.6);
        sound(at, 'slab_b', loud * 0.7, 0.8, 0.07);
      },
      touch: function (g, w, l, at) {
        sound(at, 'ping_b', 0.45, 0.8);
        if (w.rest > 0 || w.still) return;
        w.rest = 1.2;
        w.haste = 5;
        this.stroke(g, w, at, 0.6);
      },
      won: function (g, w, l, at) { w.still = true; sound(at, 'slab', 0.7, 0.7); }
    },

    // The drowned king looks after the one who passes. Once he opens his hoard
    king: {
      need: 8, gold: 26,
      start: function () { return { hits: 0, look: 1.6, calm: 0, glow: 0, given: false }; },
      tick: function (g, w, l, at, dt) {
        var p = g.player, to = p;
        w.glow = Math.max(0, w.glow - dt * 1.4);
        w.calm = w.px !== undefined && U.dist(p.x, p.y, w.px, w.py) < 20 * dt ? w.calm + dt : 0;
        w.px = p.x;
        w.py = p.y;
        // Who stands still before him is shown where the work is
        if (w.calm > 2 && U.dist(p.x, p.y, at.x, at.y) < 330) to = g.getFloorGoal().target || p;
        w.shown = to !== p;
        w.look = U.lerpAngle(w.look, Math.atan2(to.y - at.y, to.x - at.x), Math.min(1, dt * 3));
      },
      touch: function (g, w, l, at) {
        w.glow = 1;
        sound(at, 'rock_b', 0.5, 0.75);
        g.spawnParticles(at.x, at.y - 30, '#9fb0a6', 8, 120);
        if (w.given || !counted(w, this.need, 1)) return;
        w.given = true;
        sound(at, 'slab', 0.8, 0.7);
        sound(at, 'coins', 0.8, 1, 0.35);
        g.shakeScreen(5);
        var a = Math.atan2(g.player.y - at.y, g.player.x - at.x), far = U.dist(g.player.x, g.player.y, at.x, at.y) * 0.6;
        for (var k = -1; k <= 1; k++) {
          var q = dry(g, at.x + Math.cos(a + k * 0.3) * Math.max(190, far), at.y + Math.sin(a + k * 0.3) * Math.max(190, far));
          if (k) g.dropLoot(q.x, q.y, 'gold', this.gold * g.getPowerLevel());
          else g.dropLoot(q.x, q.y, 'item', g.genLootItem(g.getLootLevel(), null, 'rare'));
          g.spawnParticles(q.x, q.y, '#ffd76a', 10, 120);
        }
      },
      won: function (g, w) { w.shut = true; }
    },

    // The dead tank in the dune: a radio that still hears its crew, and one last shell in the barrel
    hulk: {
      need: 7, far: 620, hits: 4,
      lines: [say('…держим дюну…'), say('…топлива на час…'), say('…слышим мотор. Свой?…'), say('…одного снаряда не дослали…')],
      last: say('…смену сдали. Дальше вы…'),
      start: function () { return { hits: 0, line: 0, wait2: 0, fired: false }; },
      tick: function (g, w, l, at, dt) { w.wait2 = Math.max(0, w.wait2 - dt); },
      speak: function (g, w, at, text) {
        sound(at, 'zap_b', 0.12, 0.6);
        g.addFloatingText(at.x, at.y - 96, text, '#d8c8a0', 14);
      },
      near: function (g, w, l, at) {
        if (w.wait2 > 0 || w.line >= this.lines.length || U.dist(g.player.x, g.player.y, at.x, at.y) > 190) return;
        w.wait2 = 14;
        this.speak(g, w, at, this.lines[w.line++]);
      },
      touch: function (g, w, l, at) {
        sound(at, 'plate_c', 0.55, 0.72);
        g.spawnParticles(at.x, at.y - 20, '#c89a62', 8, 130);
        if (w.fired || !counted(w, this.need, 1)) return;
        // The gun looks to the left and can no more be turned: the shell flies there
        var tip = { x: at.x - 136, y: at.y - 43 }, foe = foes(g, tip, this.far).filter(function (e) { return e.x < tip.x; })[0];
        w.fired = true;
        sound(at, 'cannon_low', 1, 0.8);
        sound(at, 'boom_a', 0.8, 0.8, 0.05);
        g.shakeScreen(10);
        g.spawnBlast(tip.x, tip.y, 64, 'fire');
        w.fly = { x0: tip.x, y0: tip.y, x: foe ? foe.x : tip.x - 300, y: foe ? foe.y : tip.y, at: 0, time: 0.45, hits: this.hits };
      },
      won: function (g, w, l, at) { this.speak(g, w, at, this.last); }
    },

    // The coil gathers each shell and gives it back as lightning; by itself it strikes its rods: an enemy beside one is hit, the player never
    coil: {
      need: 5, far: 560, hits: 1.1, rod: 0.4, pause: 9,
      start: function () { return { hits: 0, next: 9, glow: 0, turn: 0 }; },
      tick: function (g, w, l, at, dt) {
        w.glow = Math.max(0, w.glow - dt * 1.2);
        if (w.calm || (w.next -= dt) > 0) return;
        w.next = this.pause / (1 + w.part);
        var rods = g.map.landmarks.filter(function (o) { return o.art === 'rod'; }).map(function (o) { return g._wonderAt(o); });
        if (!rods.length) return;
        var busy = rods.filter(function (q) { return foes(g, q, 92).length; }), q = (busy.length ? busy : rods)[w.turn++ % (busy.length || rods.length)];
        this.strike(g, w, at, { x: q.x, y: q.y - 62 }, 0.35);
        foes(g, q, 92).forEach(function (e) { e.takeDamage(Math.max(1, Math.round(g._gunStrength() * WONDERS.coil.rod)), false, g, true); });
      },
      strike: function (g, w, at, to, loud) {
        w.glow = 1;
        g.lightningArcs.push({ x1: at.x, y1: at.y - 165, x2: to.x, y2: to.y, life: 0.26, maxLife: 0.26, color: '#a9c8ff' });
        g.spawnParticles(to.x, to.y, '#cfe0ff', 10, 150);
        sound(to, ['zap_a', 'zap_b', 'zap_c'][w.turn % 3], loud, 0.9);
      },
      touch: function (g, w, l, at) {
        w.glow = Math.max(w.glow, 0.35 + w.hits * 0.13);
        sound(at, 'steel_b', 0.5, 0.8);
        g.spawnParticles(at.x, at.y - 120, '#cfe0ff', 8, 130);
        if (!counted(w, this.need, 8)) return;
        sound(at, 'thunder', 0.8, 1.15);
        foes(g, at, this.far).slice(0, 4).forEach(function (e) {
          this.strike(g, w, at, e, 0.6);
          e.takeDamage(Math.max(1, Math.round(g._gunStrength() * this.hits)), false, g, true);
        }, this);
      },
      won: function (g, w) { w.calm = true; }
    },

    // The siege gun of the throne: every third of the task brings it a shell, a shot at it fires one at the strongest enemy
    gun: {
      most: 4, hits: 3.4,
      start: function () { return { shells: 1, kick: 0 }; },
      tick: function (g, w, l, at, dt) {
        w.kick = Math.max(0, w.kick - dt * 1.6);
        if (!w.salute || (w.next -= dt) > 0) return;
        w.salute--;
        w.next = 0.8;
        this.bang(g, w, at);
        g.spawnBlast(at.x + 150 - w.salute * 50, at.y - 190 + w.salute * 14, 62, 'fire');
      },
      part: function (g, w, l, at, by) {
        var was = Math.floor(w.part * 3 + 0.01), now = Math.floor((w.part + by) * 3 + 0.01);
        if (now <= was) return;
        w.shells = Math.min(this.most, w.shells + now - was);
        sound(at, 'breech', 0.6, 0.7);
      },
      bang: function (g, w, at) {
        w.kick = 1;
        sound(at, 'cannon_low', 1, 0.7);
        sound(at, 'boom_low', 0.9, 0.9, 0.05);
        g.shakeScreen(9);
        g.spawnBlast(at.x + 80, at.y - 132, 60, 'fire');
      },
      touch: function (g, w, l, at) {
        sound(at, 'plate_a', 0.5, 0.65);
        g.spawnParticles(at.x, at.y - 30, '#ffc46a', 7, 130);
        if (w.rest > 0 || w.shells < 1 || w.fly) return;
        var foe = foes(g, at, 1100).filter(function (e) { var line = g.map.explored[Math.floor(e.y / TS)]; return line && line[Math.floor(e.x / TS)]; }).sort(function (a, b) { return b.maxHp - a.maxHp; })[0];
        if (!foe) return;
        w.shells--;
        w.rest = 2.5;
        this.bang(g, w, at);
        w.fly = { x0: at.x + 80, y0: at.y - 132, x: foe.x, y: foe.y, uid: foe.uid, at: 0, time: 1.1, hits: this.hits };
      },
      won: function (g, w) { w.salute = 3; w.next = 0.8; }
    },

    // The dead tree: its crows know first who comes, its mushrooms burst, and at the end it blossoms
    tree: {
      need: 6, far: 235, cloud: 6,
      start: function () { return { hits: 0, up: 0, cloud: 0 }; },
      tick: function (g, w, l, at, dt) {
        w.up = Math.max(0, w.up - dt);
        w.cloud = Math.max(0, w.cloud - dt);
      },
      scare: function (w, at) {
        if (w.up <= 0) sound(at, 'sheet_b', 0.14, 1.7);
        w.up = w.up > 7 ? w.up : w.up > 0 ? Math.max(w.up, 6) : 9; // 9: they set out; down to 6: in the air
      },
      near: function (g, w, l, at) {
        if (foes(g, at, 330).length) this.scare(w, at);
        if (w.cloud > 0) foes(g, at, this.far).forEach(function (e) { e.slowTimer = Math.max(e.slowTimer || 0, 0.6); });
      },
      touch: function (g, w, l, at) {
        this.scare(w, at);
        sound(at, 'rubble_b', 0.35, 1.2);
        g.spawnParticles(at.x, at.y - 30, '#8a7a4a', 8, 110);
        if (!counted(w, this.need, 14)) return;
        w.cloud = this.cloud;
        sound(at, 'rubble_d', 0.5, 0.7);
        g.spawnParticles(at.x, at.y, '#c8c08a', 40, 220);
      },
      won: function (g, w) { w.bloom = true; }
    }
  };

  // The one great shell in the air, of the siege gun or of the dead tank; it goes where its enemy goes
  Game.prototype._flyWonder = function (w, dt) {
    var f = w.fly, foe;
    if (!f) return;
    foe = f.uid !== undefined && this.enemies.find(function (e) { return e.uid === f.uid && e.hp > 0; });
    if (foe && f.at < f.time * 0.8) { f.x = foe.x; f.y = foe.y; }
    f.at += dt;
    if (f.at < f.time) return;
    w.fly = null;
    sound(f, 'boom_b', 1, 0.8);
    this.shakeScreen(8);
    this.spawnBlast(f.x, f.y, 130, 'fire');
    this.spawnShockRing(f.x, f.y, 130, '#ffc46a');
    this._doSplash(f.x, f.y, 105, Math.max(1, Math.round(this._gunStrength() * f.hits)), true);
  };

  Game.prototype._wonderMark = function () {
    return this.map.landmarks.find(function (l) { return WONDERS[l.art]; }) || null;
  };

  Game.prototype._wonderAt = function (l) { return { x: (l.c0 + l.c1 + 1) / 2 * TS, y: (l.r0 + l.r1 + 1) / 2 * TS }; };

  Game.prototype._updateWonder = function (dt) {
    var l = this._wonderMark();
    if (!l) return;
    var kind = WONDERS[l.art], w = this.wonder, at = this._wonderAt(l);
    if (!w || w.art !== l.art) w = this.wonder = Object.assign({ art: l.art, wait: 0, part: 0, step: 0, rest: 0 }, kind.start());
    if (w.open) l.open = true; // after a save
    if (w.rest > 0) w.rest -= dt;
    if (kind.tick) kind.tick(this, w, l, at, dt);
    this._flyWonder(w, dt);
    w.wait -= dt;
    if (w.wait > 0) return;
    w.wait = 0.25;
    if (kind.near) kind.near(this, w, l, at);
    var goal = this.getFloorGoal(), part = goal.step ? 1 : goal.share !== null ? goal.share : goal.total ? goal.done / goal.total : 0;
    if (part > w.part) { // the last part of a task ends it, and the boss comes at once: it counts too
      if (kind.part) kind.part(this, w, l, at, part - w.part);
      w.part = part;
    }
    if (goal.step >= 1 && w.step < 1 && kind.boss) kind.boss(this, w, l, at);
    if (goal.step >= 2 && w.step < 2 && kind.won) kind.won(this, w, l, at);
    w.step = Math.max(w.step, goal.step);
  };

  // A shell of the player has met a wall that it did not break: is it the great thing?
  Game.prototype._touchWonder = function (col, row, pr) {
    var l = this.map.landmarkAt(col, row), w = this.wonder, kind = l && w && (l.art === w.art || WONDERS[w.art].also === l.art) ? WONDERS[w.art] : null;
    if (!kind || !kind.touch || Math.abs(this.time - w.hitAt) < 0.07) return; // after a save the clock may be behind
    w.hitAt = this.time;
    kind.touch(this, w, l, this._wonderAt(l), pr);
  };

  // It keeps beside the tank and goes for who comes near; over the same way as those who look for the player
  Game.prototype._driveMachine = function (t, dt) {
    var p = this.player, foe = this._findNearestEnemy(p.x, p.y, 460, true), far = U.dist(t.x, t.y, p.x, p.y), go = null, speed = WONDERS.block.speed;
    if (foe && this.map.hasLineOfSight(t.x, t.y, foe.x, foe.y)) {
      if (U.dist(t.x, t.y, foe.x, foe.y) > 210) go = Math.atan2(foe.y - t.y, foe.x - t.x);
    } else if (far > 120) go = this.playerFlow ? this.map.getFlowAngle(this.playerFlow, t.x, t.y) : null;
    if (go === null || go === undefined) return;
    if (far > 420) speed *= 1.7;
    t.hullAngle = U.lerpAngle(t.hullAngle || 0, go, Math.min(1, dt * 5));
    this._moveTank(t, Math.cos(go) * speed * dt, Math.sin(go) * speed * dt, false);
  };
})(window.IronSanctuary);
