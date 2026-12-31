// Attacks of the bosses (specs/boss-attacks/). A boss keeps the attack he is busy with in e.move, a plain
// object that is saved with him: { kind, kit, phase, on: 'warn' | 'act' | 'rest', t: seconds left of the
// stage, past: seconds since the start, n: blows done, angle, spots: what the attack covers }. Numbers are in
// IS.BOSS_MOVES, the ways to aim, strike and draw in SHAPES below.
(function (IS) {
  'use strict';
  var say = IS.say;
  var Game = IS.Game, Renderer = IS.Renderer, U = IS.UTILS, TS = IS.TILE_SIZE, T = IS.TILES;
  var EAGLE_ROOM = 150; // a ram, a leap and a tunnel stop here
  var GUARDS = { leviathan: ['cryo'], behemoth: ['kamikaze'], iron_lord: ['tesla', 'kamikaze'] };
  var OVER_WALLS = { ram: true, places: true, leap: true, dig: true, fence: true };
  var TINT = { fire: '#ffb27a', ice: '#bff0ff', poison: '#c8f060', holy: '#ffd9b0', steam: '#f0e6d8', sting: '#ffd28a', claws: '#ffd28a', blast: '#ffb27a' };
  var SHAPES = {};

  function toSegment(x, y, s) {
    var dx = s.x2 - s.x, dy = s.y2 - s.y, len = dx * dx + dy * dy;
    var k = len ? U.clamp(((x - s.x) * dx + (y - s.y) * dy) / len, 0, 1) : 0;
    return U.dist(x, y, s.x + dx * k, s.y + dy * k);
  }
  function anySpot(m, x, y, near) { return m.spots.some(function (s) { return toSegment(x, y, s) < near; }); }

  // A line to the first wall, not longer than far
  function ray(g, x, y, a, far, uid) {
    var end = g._lineEnd(x, y, a), len = U.dist(x, y, end.x, end.y), k = Math.min(1, far / (len || 1));
    return { x: x, y: y, x2: x + (end.x - x) * k, y2: y + (end.y - y) * k, a: a, uid: uid || 0 };
  }
  // The muzzle on the tip of the Scorpion's tail, as it is drawn: the tail stands up and bends to the target
  function tailTip(e, a) {
    var k = (e.radius / 15) * IS.enemyRank(e.floor, e.circle).size, c = Math.cos(a), foot = Renderer.BOSS_LIFE.dune_scorpion.tops[0][0];
    return { x: e.x + (foot * c + (c > 0 ? 9.5 : -9.5)) * k, y: e.y + (foot * Math.sin(a) - 26.5) * k };
  }
  function toPlayer(g, e) { return Math.atan2(g.player.y - e.y, g.player.x - e.x); }

  // The place nearest to the wanted one where he can stand, on the way back to where he began
  function landing(g, from, x, y) {
    var d = U.dist(x, y, from.x, from.y), nest = g.map.getEagleWorldPos();
    for (var back = 0; back < d; back += 10) {
      var k = 1 - back / d, q = { x: from.x + (x - from.x) * k, y: from.y + (y - from.y) * k };
      if (!g._collidesMap(q.x, q.y, 16, false, false) && U.dist(q.x, q.y, nest.x, nest.y) >= EAGLE_ROOM) return q;
    }
    return { x: from.x, y: from.y };
  }

  // The middle of a way out of the fence that no wall closes
  function wayOut(g, p, rule) {
    var ways = [];
    for (var i = 0; i < 16; i++) { // along the corridors too: always the same angles
      var a = i * Math.PI / 8, free = true;
      for (var d = 12; d <= rule.radius + 36 && free; d += 12) free = !g._collidesMap(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 13, false, false);
      if (free) ways.push(a);
    }
    return ways.length ? U.pick(ways) : null;
  }

  // A point of the turret as it is drawn; high: how far a tall part stands up
  function onTurret(e, p, high) {
    var k = (e.radius / 15) * IS.enemyRank(e.floor, e.circle).size, c = Math.cos(e.turretAngle) * k, s = Math.sin(e.turretAngle) * k;
    return { x: e.x + p[0] * c - p[1] * s, y: e.y + p[0] * s + p[1] * c - (high || 0) * k };
  }

  function kindOf(g, e, kit) {
    var kind = IS.BOSS_KITS[kit][(e.bossPhase || 1) - 1], near = IS.BOSS_MOVES[kind].near;
    return near && U.dist(e.x, e.y, g.player.x, g.player.y) < near.dist ? near.kind : kind;
  }
  function soundOf(rule) { return rule.look || rule.shape; }

  // ---- The course of an attack ----
  // One step. True: the boss is busy with the attack, he neither drives nor fires.
  Game.prototype._updateBossMove = function (e, dt, sees, tx, ty) {
    var m = e.move, p = this.player;
    // How the tank drives, smoothed: the gun shoots ahead of it
    if (e.eyeX !== undefined && dt > 0) {
      var k = Math.min(1, dt * 5);
      e.driveX = (e.driveX || 0) * (1 - k) + U.clamp((p.x - e.eyeX) / dt, -300, 300) * k;
      e.driveY = (e.driveY || 0) * (1 - k) + U.clamp((p.y - e.eyeY) / dt, -300, 300) * k;
    }
    e.eyeX = p.x;
    e.eyeY = p.y;
    if (m) {
      // A new phase brings a new attack at once
      if (p.dead || m.phase !== e.bossPhase || !IS.BOSS_MOVES[m.kind]) {
        this._endBossMove(e, 0.9);
        return false;
      }
      this._stepBossMove(e, m, IS.BOSS_MOVES[m.kind], dt);
      return true;
    }
    e.bossSpecialCd -= dt;
    if (e.bossSpecialCd > 0 || p.dead || !IS.BOSS_KITS[e.typeId]) return false;
    if (e.atEagle) {
      // The Eagle cannot step aside: only the gun
      if (!sees) return false;
      e.burst = 4;
      e.fireTimer = 0;
    } else if (!this._canBossMove(e, this._nextBossKit(e), sees)) return false;
    this._castBossSpecial(e, tx, ty);
    return !!e.move;
  };

  // A chimera takes the attacks of its two bosses in turn
  Game.prototype._nextBossKit = function (e) {
    var kits = [e.typeId, e.chimeraBossId].filter(function (id) { return IS.BOSS_KITS[id]; });
    return kits[(e.moveNo || 0) % kits.length];
  };

  Game.prototype._canBossMove = function (e, kit, sees) {
    var p = this.player, rule = IS.BOSS_MOVES[kindOf(this, e, kit)], d = U.dist(e.x, e.y, p.x, p.y);
    if (p.dead || e.atEagle || d > Math.min(rule.far || 420, 460)) return false;
    if (!OVER_WALLS[rule.shape]) return sees;
    if (rule.shape === 'fence') return wayOut(this, p, rule) !== null;
    // Bricks do not stop a ram
    return rule.shape !== 'ram' || this._ramLength(e, toPlayer(this, e), d) >= d - 24;
  };

  Game.prototype._startBossMove = function (e, kit) {
    var kind = kindOf(this, e, kit), rule = IS.BOSS_MOVES[kind];
    e.moveNo = (e.moveNo || 0) + 1;
    e.burst = 0;
    e.move = { kind: kind, kit: kit, phase: e.bossPhase, on: 'warn', t: rule.warn, past: 0, n: 0, angle: toPlayer(this, e), spots: [], wait: 0 };
    if (kit === 'archon_tesla' && e.typeId === kit) this._linkPylon(e);
    SHAPES[rule.shape].aim(this, e, e.move, rule);
    IS.Sound.playWarning(soundOf(rule));
  };

  Game.prototype._endBossMove = function (e, pause) {
    if (this._offGround(e)) { // stopped in the air or under the floor
      var q = this._findFreeSpotNear(e.x, e.y, 30);
      e.x = q.x;
      e.y = q.y;
    }
    e.move = null;
    e.bossSpecialCd = pause || IS.BOSS_PAUSE[(e.bossPhase || 1) - 1];
  };

  // In a leap or under the floor: nothing touches him
  Game.prototype._offGround = function (e) {
    return !!(e.move && (e.move.under || e.move.up > 0));
  };

  Game.prototype._stepBossMove = function (e, m, rule, dt) {
    var shape = SHAPES[rule.shape];
    m.t -= dt;
    m.past += dt;
    if (m.flash > 0) m.flash -= dt;
    if (m.wait > 0) m.wait -= dt;
    if (m.on === 'warn') {
      // Until the lock the lines follow the player, then they stand still
      if (rule.lock && m.t > rule.lock) shape.aim(this, e, m, rule);
      if (shape.warn) shape.warn(this, e, m, rule, dt);
      if (!shape.round) e.turretAngle = m.angle;
      if (m.t > 0) return;
      IS.Sound.playBossBlow(soundOf(rule));
      m.hits = [];
      m.wait = 0;
      if (shape.act && (rule.act || shape.long)) {
        m.on = 'act';
        m.t = rule.act || 0;
        m.far = 0;
        m.stuck = 0;
        if (shape.strike) shape.strike(this, e, m, rule);
      } else {
        shape.strike(this, e, m, rule);
        this._againBossMove(e, m, rule);
      }
    } else if (m.on === 'act') shape.act(this, e, m, rule, dt);
    else if (m.t <= 0) this._endBossMove(e);
  };

  Game.prototype._againBossMove = function (e, m, rule) {
    m.n++;
    m.past = 0;
    if (m.n < (rule.times || 1)) {
      m.on = 'warn';
      m.t = rule.warn;
      SHAPES[rule.shape].aim(this, e, m, rule);
      IS.Sound.playWarning(soundOf(rule));
      return;
    }
    m.on = 'rest';
    m.t = rule.rest;
    m.spots = [];
    // The Juggernaut lets off steam after his work: his valves are open for a moment
    if (rule.open && e.typeId === 'gear_juggernaut') e.steamVulnerableTimer = Math.max(e.steamVulnerableTimer || 0, rule.open);
  };

  Game.prototype._bossBlow = function (e, rule, color) {
    var p = this.player;
    if (p.dead) return;
    var dealt = p.takeDamage(Math.round(e.damage * rule.hit), e, this);
    this.spawnParticles(p.x, p.y, color || TINT[rule.look] || '#ffb27a', 12, 150);
    if (rule.chill && !p.dead && !p.treeNodes.b_key) {
      p.slowTimer = Math.max(p.slowTimer, rule.chill);
      IS.Contracts.fact(this, 'chilled', true);
    }
    if (rule.drain && dealt > 0) e.hp = Math.min(e.maxHp, e.hp + Math.round(dealt * rule.drain));
  };

  // What is seen for a moment after a blow
  function flash(m, spots) {
    m.flash = 0.35;
    m.marks = spots || m.spots;
  }

  // The barrel is silent, the last of the fire flies on. It hurts nobody
  function lastFire(r, ctx, e, m, rule, t, now) {
    m.marks.forEach(function (s) { r._drawJet(ctx, s, rule.width, now, e.radius * 0.8, 1, t); });
  }

  // ---- Burning ground and poison: they hurt only the player ----
  Game.prototype._spill = function (e, look, x, y, radius, life) {
    if (this.map.isSolidForBullet(Math.floor(x / TS), Math.floor(y / TS))) return;
    var s = { look: look, x: x, y: y, radius: radius, life: life, maxLife: life, hit: Math.max(1, Math.round(e.damage * IS.BOSS_SPILL.hit)) };
    this.spills.push(s);
    if (this.spills.length > IS.BOSS_SPILL.most) this.spills.shift();
    return s;
  };

  Game.prototype._updateSpills = function (dt) {
    var p = this.player, worst = 0;
    this.spillTick = Math.max(0, this.spillTick - dt);
    for (var i = this.spills.length - 1; i >= 0; i--) {
      var s = this.spills[i];
      s.life -= dt;
      if (s.life <= 0) this.spills.splice(i, 1);
      else if (s.maxLife - s.life > (s.by ? 0.1 : 0.5) && U.dist(p.x, p.y, s.x, s.y) < s.radius) worst = Math.max(worst, s.hit); // half a second to leave, the strip of a flamer has been seen before
    }
    if (!worst || this.spillTick > 0 || p.dead) return;
    this.spillTick = IS.BOSS_SPILL.gap; // several pools hurt as one
    p.takeDamage(worst, null, this);
  };

  Game.prototype._callBossGuard = function (e) {
    var kinds = GUARDS[e.typeId] || GUARDS[e.chimeraBossId];
    if (!kinds || this.enemies.length >= IS.ENEMY_DENSITY.bossSummonLimit) return;
    var guard = this._fairFoe('guard', function () {
      var at = this._findFreeSpotNear(e.x, e.y, 46);
      var en = new IS.EnemyTank(at.x, at.y, IS.Lessons.typeOf(this, U.pick(kinds)), this.map.floor, 'normal', this.activeRift && this.activeRift.mods);
      en.targetEagle = e.typeId === 'iron_lord' || (e.typeId === 'behemoth' && IS.RNG.next() < 0.4);
      return en;
    });
    guard.uid = this.entitySeq++;
    guard.aggro = true;
    guard.unpaid = true; // it never ends, so it is no way to earn
    this.enemies.push(guard);
  };

  // ---- The ram ----
  // Nothing but bricks lets him through. Same box as in _moveTank
  Game.prototype._ramLength = function (e, angle, far) {
    var dx = Math.cos(angle), dy = Math.sin(angle), r = Math.min(16, e.radius * 0.82), nest = this.map.getEagleWorldPos();
    for (var d = 8; d < far; d += 8) {
      var x = e.x + dx * d, y = e.y + dy * d;
      if (U.dist(x, y, nest.x, nest.y) < EAGLE_ROOM && U.dist(x, y, nest.x, nest.y) < U.dist(e.x, e.y, nest.x, nest.y)) return d - 8;
      for (var i = 0; i < 4; i++) {
        var c = Math.floor((x + (i % 2 ? r : -r)) / TS), w = Math.floor((y + (i > 1 ? r : -r)) / TS);
        if (this.map.isSolidForTank(c, w) && this.map.getTile(c, w) !== T.BRICK) return d;
      }
    }
    return far;
  };

  SHAPES.ram = {
    long: true,
    aim: function (g, e, m, rule) {
      m.angle = toPlayer(g, e);
      var d = g._ramLength(e, m.angle, rule.far);
      m.spots = [{ x: e.x, y: e.y, x2: e.x + Math.cos(m.angle) * d, y2: e.y + Math.sin(m.angle) * d, a: m.angle }];
    },
    warn: function (g, e, m, rule, dt) { e.hullAngle = U.lerpAngle(e.hullAngle, m.angle, Math.min(1, dt * 12)); },
    act: function (g, e, m, rule, dt) {
      var p = g.player, x = e.x, y = e.y, nest = g.map.getEagleWorldPos();
      var step = Math.min(14, rule.speed * (e.slowTimer > 0 ? 0.55 : 1) * dt);
      var near = U.dist(x, y, nest.x, nest.y), nx = x + Math.cos(m.angle) * step, ny = y + Math.sin(m.angle) * step;
      if (near < EAGLE_ROOM && U.dist(nx, ny, nest.x, nest.y) < near) return g._againBossMove(e, m, rule);
      g._moveTank(e, nx - x, ny - y, true);
      if (U.dist(nx, ny, e.x, e.y) > step * 0.1) {
        // He does not slide along a wall: the lane that was shown is the lane he takes
        e.x = x;
        e.y = y;
        m.stuck++;
      } else m.stuck = 0;
      m.far += step;
      var bow = { x: e.x + Math.cos(m.angle) * e.radius, y: e.y + Math.sin(m.angle) * e.radius };
      if (Math.random() < 0.7) g.spawnParticles(bow.x, bow.y, '#ffb070', 2, 170);
      g.turrets.forEach(function (t) {
        if (t.hp > 0 && U.dist(t.x, t.y, e.x, e.y) < t.radius + e.radius) t.takeDamage(e.damage * 6 * dt, g);
      });
      if (!p.dead && U.dist(e.x, e.y, p.x, p.y) < e.radius + p.radius + 4) {
        g._bossBlow(e, rule);
        g.shakeScreen(0.4);
        flash(m);
        g._againBossMove(e, m, rule);
      } else if (m.stuck >= 4) {
        IS.Sound.playExplosion(false);
        g.shakeScreen(0.5);
        g.spawnParticles(bow.x, bow.y, '#c8d8f0', 18, 190);
        g._endBossMove(e);
        e.stunTimer = Math.max(e.stunTimer || 0, rule.stun);
      } else if (m.far >= rule.far) {
        flash(m);
        g._againBossMove(e, m, rule);
      }
    },
    after: function (r, ctx, e, m, rule, t) {
      m.marks.forEach(function (s) { r._drawLane(ctx, s, e.radius + 5, 1, false, 0.45 * (1 - t), e.radius + U.dist(s.x, s.y, e.x, e.y)); });
    },
    draw: function (r, ctx, e, m, rule, v) {
      m.spots.forEach(function (s) { r._drawLane(ctx, s, e.radius + 5, v.k, v.still, v.warn ? 1 : 0.45, e.radius + (v.warn ? 0 : U.dist(s.x, s.y, e.x, e.y))); });
      if (e.typeId === 'crusher') return r._drawBowSaw(ctx, e, v.now * (6 + 22 * v.k), v.k);
      ctx.translate(e.x + Math.cos(e.hullAngle) * e.radius * 1.3, e.y + Math.sin(e.hullAngle) * e.radius * 1.3);
      r._drawSoftGlow(ctx, '#ff8a3c', 16 + 16 * v.k);
    }
  };

  // ---- The saws fly out along their lanes and come back ----
  SHAPES.saws = {
    long: true,
    aim: function (g, e, m, rule) {
      m.angle = toPlayer(g, e);
      m.spots = [];
      for (var i = 0; i < rule.blades; i++) m.spots.push(ray(g, e.x, e.y, m.angle + (i - (rule.blades - 1) / 2) * rule.spread, rule.far));
    },
    act: function (g, e, m, rule, dt) {
      var p = g.player, out = false;
      m.far += rule.speed * dt;
      m.spots.forEach(function (s, i) {
        var len = U.dist(s.x, s.y, s.x2, s.y2), d = m.far < len ? m.far : 2 * len - m.far, back = m.far >= len;
        s.gone = d <= 0;
        if (s.gone) return;
        out = true;
        s.px = s.x + (s.x2 - s.x) * d / len;
        s.py = s.y + (s.y2 - s.y) * d / len;
        if (back && !s.back) {
          s.back = true;
          g.spawnParticles(s.px, s.py, '#ffd28a', 10, 160);
          IS.Sound.playSteelHit();
        }
        var key = i + (back ? 'b' : 'a');
        if (m.hits.indexOf(key) >= 0 || m.wait > 0 || U.dist(s.px, s.py, p.x, p.y) >= p.radius + rule.radius) return;
        m.hits.push(key);
        m.wait = 0.35; // several blades at once are one blow
        g._bossBlow(e, rule);
      });
      if (!out) g._againBossMove(e, m, rule);
    },
    draw: function (r, ctx, e, m, rule, v) {
      if (v.warn) {
        m.spots.forEach(function (s) { r._drawLane(ctx, s, rule.radius, v.k, v.still, 1, e.radius); });
        if (e.typeId === 'crusher') r._drawBowSaw(ctx, e, v.now * (6 + 22 * v.k), v.k);
        return;
      }
      m.spots.forEach(function (s) {
        if (!s.gone && s.px !== undefined) r._drawAt(ctx, 'shot_saw', s.px, s.py, v.now * 20, rule.radius * 2.3, IS.SIGNS.danger);
      });
    }
  };

  // ---- Lines that strike at once: lightning, the sting, the cross of light ----
  SHAPES.line = {
    aim: function (g, e, m, rule) {
      var p = g.player, i;
      m.angle = toPlayer(g, e);
      if (rule.look === 'holy') { // over the tank itself, the second one between the arms of the first
        m.spots = [];
        for (i = 0; i < 4; i++) m.spots.push(ray(g, p.x, p.y, i * Math.PI / 2 + (m.n % 2) * Math.PI / 4, rule.far));
        return;
      }
      var from = e;
      if (rule.look === 'sting' && e.typeId === 'dune_scorpion') {
        var tip = tailTip(e, m.angle);
        if (g.map.hasLineOfSight(e.x, e.y, tip.x, tip.y) && g.map.hasLineOfSight(tip.x, tip.y, p.x, p.y)) from = tip;
      }
      m.spots = [ray(g, from.x, from.y, toPlayer(g, from), rule.far)];
      if (!rule.lines) return;
      // The pylons near him strike too, each along a line of its own
      g.props.forEach(function (o) {
        if (m.spots.length >= rule.lines || o.kind !== 'tesla_pylon' || o.cooldown > 0 || U.dist(o.x, o.y, e.x, e.y) > 520) return;
        if (g.map.hasLineOfSight(o.x, o.y, p.x, p.y)) m.spots.push(ray(g, o.x, o.y, Math.atan2(p.y - o.y, p.x - o.x), rule.far, o.uid));
      });
      // Every wave of a storm closes the way that was free in the last one
      var side = m.n % 2 ? 0.21 : 0.42;
      for (i = 0; m.spots.length < rule.lines; i++) m.spots.push(ray(g, e.x, e.y, m.angle + (i % 2 ? -1 : 1) * (side + Math.floor(i / 2) * 0.42), rule.far));
    },
    // A broken pylon takes its line away
    warn: function (g, e, m) {
      m.spots = m.spots.filter(function (s) {
        return !s.uid || g.props.some(function (o) { return o.uid === s.uid && !(o.cooldown > 0); });
      });
    },
    strike: function (g, e, m, rule) {
      var p = g.player;
      if (rule.look) flash(m);
      else m.spots.forEach(function (s) { g.lightningArcs.push({ x1: s.x, y1: s.y, x2: s.x2, y2: s.y2, life: 0.32, maxLife: 0.32 }); });
      if (anySpot(m, p.x, p.y, p.radius + rule.width)) g._bossBlow(e, rule, rule.look ? null : '#c9b8ff');
    },
    draw: function (r, ctx, e, m, rule, v) {
      m.spots.forEach(function (s) {
        if (rule.look === 'holy') return r._drawLane(ctx, s, rule.width, v.k, v.still, 1, 0);
        r._drawDangerLine(ctx, s, v.still, U.dist(s.x, s.y, e.x, e.y) < e.radius * 0.5 ? e.radius : 0);
        if (!rule.look) r._drawBolt(ctx, s.x, s.y, s.x + (s.x2 - s.x) * v.k, s.y + (s.y2 - s.y) * v.k, '#b48cff', 1.5 + 2 * v.k, 0.35 + 0.4 * v.k);
      });
      if (rule.look !== 'sting') return;
      ctx.translate(m.spots[0].x, m.spots[0].y);
      r._drawSoftGlow(ctx, '#ffb84d', 8 + 20 * v.k);
    },
    after: function (r, ctx, e, m, rule, t) {
      var color = rule.look === 'holy' ? '#ff9a7a' : '#ffc35c';
      m.marks.forEach(function (s) { r._drawBeam(ctx, s.x, s.y, s.x2, s.y2, color, rule.width * (1.6 - 0.8 * t), 1 - t, true); });
    }
  };

  // ---- Arms that turn around him: lightning of the coils, fire of the grates ----
  SHAPES.arms = {
    round: true,
    aim: function (g, e, m, rule) {
      if (!m.turn) {
        m.turn = e.strafeDir < 0 ? -1 : 1;
        m.angle = toPlayer(g, e) + Math.PI / rule.arms; // the player stands between the arms
      }
      m.spots = [];
      for (var i = 0; i < rule.arms; i++) m.spots.push(ray(g, e.x, e.y, m.angle + i * Math.PI * 2 / rule.arms, rule.far));
    },
    act: function (g, e, m, rule, dt) {
      m.angle += m.turn * rule.turn * dt;
      this.aim(g, e, m, rule);
      if (m.wait <= 0 && anySpot(m, g.player.x, g.player.y, g.player.radius + rule.width)) {
        m.wait = rule.gap;
        g._bossBlow(e, rule, rule.look ? null : '#c9b8ff');
      }
      if (m.t > 0) return;
      flash(m);
      g._againBossMove(e, m, rule);
    },
    // The last of the fire flies on, the current dies out
    after: function (r, ctx, e, m, rule, t, now) {
      m.marks.forEach(function (s) {
        if (rule.look === 'fire') return r._drawJet(ctx, s, rule.width, now, e.radius * 0.8, 1, t);
        r._drawBeam(ctx, s.x, s.y, s.x2, s.y2, IS.SIGNS.danger, rule.width * 0.9 * (1 - t), 0.55 * (1 - t), true);
        r._drawBolt(ctx, s.x, s.y, s.x2, s.y2, '#c9a6ff', 5 * (1 - t), 1 - t);
      });
    },
    draw: function (r, ctx, e, m, rule, v) {
      m.spots.forEach(function (s) {
        if (v.warn) {
          if (rule.look === 'fire') r._drawLane(ctx, s, rule.width, v.k, v.still, 0.8, e.radius);
          else r._drawDangerLine(ctx, s, v.still, U.dist(s.x, s.y, e.x, e.y) < e.radius * 0.5 ? e.radius : 0);
          r._drawTurnArrow(ctx, e, s.a, m.turn, v.k);
        } else if (rule.look === 'fire') r._drawJet(ctx, s, rule.width, v.now, e.radius * 0.8, Math.min(1, (rule.act - m.t) / 0.12));
        else {
          r._drawBeam(ctx, s.x, s.y, s.x2, s.y2, IS.SIGNS.danger, rule.width * 0.9, 0.55, true);
          r._drawBolt(ctx, s.x, s.y, s.x2, s.y2, '#c9a6ff', 5, 1);
        }
      });
    }
  };

  // ---- A jet of fire, the ground burns after it ----
  SHAPES.jet = {
    aim: function (g, e, m, rule) {
      m.angle = toPlayer(g, e);
      m.spots = [ray(g, e.x, e.y, m.angle, rule.far)];
    },
    act: function (g, e, m, rule) {
      if (m.wait <= 0 && anySpot(m, g.player.x, g.player.y, g.player.radius + rule.width)) {
        m.wait = rule.gap;
        g._bossBlow(e, rule);
      }
      if (m.t > 0) return;
      m.spots.forEach(function (s) {
        // One burning strip, without gaps between the pools
        var len = U.dist(s.x, s.y, s.x2, s.y2), from = Math.min(len, e.radius + rule.width), n = Math.max(1, Math.round((len - from) / (rule.width * 1.5)));
        for (var i = 0; i <= n; i++) {
          var far = from + (len - 6 - from) * i / n;
          var pool = g._spill(e, 'fire', s.x + Math.cos(s.a) * far, s.y + Math.sin(s.a) * far, rule.width * 1.25, rule.spill);
          if (pool) pool.strip = e.uid + '-' + Math.round(g.time * 100);
        }
      });
      flash(m);
      g._againBossMove(e, m, rule);
    },
    draw: function (r, ctx, e, m, rule, v) {
      m.spots.forEach(function (s) {
        if (v.warn) r._drawLane(ctx, s, rule.width, v.k, v.still, 1, e.radius);
        else r._drawJet(ctx, s, rule.width, v.now, e.radius * 0.8, Math.min(1, (rule.act - m.t) / 0.12));
      });
    },
    after: function (r, ctx, e, m, rule, t, now) { lastFire(r, ctx, e, m, rule, t, now); }
  };

  // ---- Places on the floor, struck one after another: s.at is the second of the blow ----
  SHAPES.places = {
    long: true,
    round: true,
    aim: function (g, e, m, rule) {
      var p = g.player, a = toPlayer(g, e), side = a + Math.PI / 2, i;
      var add = function (x, y, radius, inner) { m.spots.push({ x: x, y: y, r: radius, r0: inner || 0, at: rule.warn + m.spots.length * rule.step }); };
      m.spots = [];
      if (m.kind === 'spikes') { // the ring closes on him
        for (i = 0; i < rule.n; i++) add(p.x, p.y, rule.radius * (rule.n - i) / rule.n, rule.radius * (rule.n - i - 1) / rule.n);
      } else if (m.kind === 'spiral') { // arms that wind out of him, one of them goes over the tank; then the other way
        var way = m.n % 2 ? -1 : 1, turnOf = function (d) { return (d - 70) / 38 * 0.42 * way; };
        for (i = 0; i < rule.n * rule.arms; i++) {
          var step = Math.floor(i / rule.arms), far = 70 + step * 38, b = a - turnOf(U.dist(e.x, e.y, p.x, p.y)) + turnOf(far) + (i % rule.arms) * Math.PI * 2 / rule.arms;
          m.spots.push({ x: e.x + Math.cos(b) * far, y: e.y + Math.sin(b) * far, r: rule.radius, r0: 0, at: rule.warn + step * rule.step, tower: i % 2 });
        }
      } else if (m.kind === 'charges') { // a row across his way
        for (i = 0; i < rule.n; i++) add(p.x + Math.cos(side) * (i - 2) * 62, p.y + Math.sin(side) * (i - 2) * 62, rule.radius);
      } else {
        add(p.x, p.y, rule.radius);
        if (m.kind === 'bursts') g.spills.forEach(function (s) { // the pools that lie there burst too
          if (s.look === 'poison' && m.spots.length < 4 && U.dist(s.x, s.y, p.x, p.y) > 60) add(s.x, s.y, rule.radius);
        });
        var turn = U.rand(0, 6.28), left = rule.n - m.spots.length;
        for (i = 0; i < left; i++) add(p.x + Math.cos(turn + i * 6.28 / left) * rule.radius * 1.75, p.y + Math.sin(turn + i * 6.28 / left) * rule.radius * 1.75, rule.radius);
      }
    },
    act: function (g, e, m, rule) {
      var p = g.player, left = 0;
      m.spots.forEach(function (s) {
        if (s.done) return;
        if (m.past < s.at) { left++; return; }
        s.done = true;
        var d = U.dist(p.x, p.y, s.x, s.y);
        if (rule.look === 'ice') {
          for (var i = 0; i < 9; i++) g.spawnParticles(s.x + Math.cos(i * 0.7) * (s.r + s.r0) / 2, s.y + Math.sin(i * 0.7) * (s.r + s.r0) / 2, '#d8f8ff', 3, 90);
        } else {
          g.spawnBlast(s.x, s.y, s.r * 1.1, rule.look === 'poison' ? 'acid' : undefined);
          if (rule.spill) g._spill(e, rule.look, s.x, s.y, s.r * 0.85, rule.spill);
        }
        s.hot = m.past;
        IS.Sound.playBossBlow(soundOf(rule));
        if (d < s.r + p.radius * 0.5 && d >= s.r0 - p.radius * 0.5) g._bossBlow(e, rule);
      });
      if (!left && m.past > m.spots[m.spots.length - 1].at + 0.3) g._againBossMove(e, m, rule);
    },
    draw: function (r, ctx, e, m, rule, v) {
      m.spots.forEach(function (s) {
        if (s.done) {
          if (rule.look === 'ice') r._drawSpikes(ctx, s, U.clamp((m.past - s.hot) / 0.3, 0, 1));
          return;
        }
        r._drawPlace(ctx, s, U.clamp(m.past / s.at, 0, 1), s.at - m.past < 0.5);
        var fly = 1 - (s.at - m.past) / 0.75;
        if (!rule.fly || fly <= 0) return;
        // From the tops of the towers, if he has them
        var from = s.tower !== undefined && e.typeId === 'iron_lord' ? onTurret(e, Renderer.BOSS_LIFE.iron_lord.tops[s.tower], 26) : e;
        var h = Math.sin(fly * Math.PI) * 80, x = from.x + (s.x - from.x) * fly, y = from.y + (s.y - from.y) * fly;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.beginPath();
        ctx.ellipse(x, y + 4, 11, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        r._drawAt(ctx, rule.fly, x, y - h, v.now * 7 + s.at * 9 + s.x, 30, IS.SIGNS.danger);
      });
    }
  };

  // ---- The gaze: beams from both eyes of the skull close on the tank from the sides ----
  SHAPES.gaze = {
    aim: function (g, e, m, rule) {
      if (m.on === 'warn') m.angle = toPlayer(g, e);
      e.turretAngle = m.angle;
      if (m.on === 'warn') m.half = Math.min(0.65, Math.atan(rule.side / U.dist(e.x, e.y, g.player.x, g.player.y)));
      var off = m.half * (m.on === 'act' ? Math.max(0, m.t / rule.act) : 1);
      m.spots = [-1, 1].map(function (side) {
        var eye = e.typeId === 'iron_lord' ? onTurret(e, [4, 1.9 * side]) : e;
        return ray(g, eye.x, eye.y, m.angle + off * side, rule.far);
      });
    },
    act: function (g, e, m, rule) {
      this.aim(g, e, m, rule);
      if (m.wait <= 0 && anySpot(m, g.player.x, g.player.y, g.player.radius + rule.width)) {
        m.wait = rule.gap;
        g._bossBlow(e, rule, '#ff6a5a');
      }
      if (m.t > 0) return;
      flash(m);
      g._againBossMove(e, m, rule);
    },
    after: function (r, ctx, e, m, rule, t) { // the eyes close
      m.marks.forEach(function (s) {
        r._drawBeam(ctx, s.x, s.y, s.x2, s.y2, IS.SIGNS.danger, rule.width * 1.25 * (1 - t), 1 - t, true);
        ctx.save();
        ctx.translate(s.x, s.y);
        r._drawSoftGlow(ctx, '#ff3a24', 19 * (1 - t));
        ctx.restore();
      });
    },
    draw: function (r, ctx, e, m, rule, v) {
      if (v.warn) r._drawSector(ctx, { x: e.x, y: e.y, a: m.angle }, rule.far, m.half, v.k, v.still ? 1 : 0.7);
      m.spots.forEach(function (s, i) {
        if (v.warn) r._drawBeam(ctx, s.x, s.y, s.x2, s.y2, IS.SIGNS.danger, 3 + 3 * v.k, 0.35 + 0.4 * v.k, true);
        else r._drawBeam(ctx, s.x, s.y, s.x2, s.y2, IS.SIGNS.danger, rule.width * (1.25 + 0.15 * Math.sin(v.now * 40 + i)), 1, true);
        ctx.save();
        ctx.translate(s.x, s.y);
        r._drawSoftGlow(ctx, '#ff3a24', 7 + 12 * v.k);
        ctx.restore();
      });
    }
  };

  // ---- The fence: pikes of his crown fall around the tank and leave one way out, then the place inside bursts ----
  SHAPES.fence = {
    long: true,
    round: true,
    aim: function (g, e, m, rule) {
      var p = g.player, out = wayOut(g, p, rule), i;
      m.ring = { x: p.x, y: p.y, r: rule.radius, r0: 0, a: out === null ? toPlayer(g, e) : out };
      m.spots = [];
      for (i = 0; i < rule.n; i++) {
        var a = m.ring.a + rule.gap + i * (Math.PI * 2 - rule.gap * 2) / (rule.n - 1);
        m.spots.push({ x: p.x + Math.cos(a) * rule.radius, y: p.y + Math.sin(a) * rule.radius, at: rule.warn - (rule.n - 1 - i) * rule.step });
      }
    },
    warn: function (g, e, m) {
      m.spots.forEach(function (s) {
        if (s.down || m.past < s.at) return;
        s.down = true;
        g.spawnParticles(s.x, s.y, '#ffb27a', 4, 110);
        IS.Sound.playBossBlow('pike');
      });
    },
    act: function (g, e, m, rule) {
      var p = g.player, c = m.ring, d = U.dist(p.x, p.y, c.x, c.y);
      m.past = Math.max(m.past, rule.warn);
      SHAPES.fence.warn(g, e, m); // a pike that is late by a frame lands now
      // The iron is red-hot: he who drives over it is hurt, the way out is free
      if (m.wait <= 0 && Math.abs(d - c.r) < p.radius && Math.abs(U.angleDiff(c.a, Math.atan2(p.y - c.y, p.x - c.x))) > rule.gap) {
        m.wait = 0.6;
        g._bossBlow(e, rule);
      }
      if (m.t > 0) return;
      IS.Sound.playBossBlow('fire');
      g.shakeScreen(0.5);
      g.spawnBlast(c.x, c.y, c.r * 1.05);
      g.spawnShockRing(c.x, c.y, c.r, '#ffb87a');
      if (d < c.r) g._bossBlow(e, rule);
      flash(m);
      g._againBossMove(e, m, rule);
    },
    after: function (r, ctx, e, m, rule, t) { // the blast throws the pikes away
      var c = m.ring;
      m.marks.forEach(function (s, i) {
        var out = 1 + 0.9 * (1 - (1 - t) * (1 - t));
        ctx.save();
        ctx.globalAlpha = Math.min(1, 2 - 2 * t);
        ctx.translate(c.x + (s.x - c.x) * out, c.y + (s.y - c.y) * out - 40 * Math.sin(t * Math.PI));
        ctx.rotate((i % 2 ? 1 : -1) * t * 2.6);
        IS.Sprites.draw(ctx, 'shot_pike');
        ctx.restore();
      });
    },
    draw: function (r, ctx, e, m, rule, v) {
      var c = m.ring, k = v.warn ? 0 : 1 - Math.max(0, m.t / rule.act);
      r._drawDisc(ctx, c.x, c.y, 0, c.r, k, !v.warn);
      softEdge(ctx, v.warn ? 1.6 : 3.4, function () { ctx.arc(c.x, c.y, c.r, c.a + rule.gap, c.a - rule.gap + Math.PI * 2); });
      m.spots.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (s) {
        var left = s.down ? 0 : (s.at - m.past) / 0.4;
        if (left > 1) return;
        ctx.save();
        ctx.translate(s.x, s.y - left * 190);
        ctx.globalAlpha = 1 - left * 0.6;
        ctx.save();
        ctx.scale(0.45, 1);
        ctx.translate(0, -28);
        r._drawSoftGlow(ctx, '#ff7a3c', 40); // seen on a dark floor
        ctx.restore();
        IS.Sprites.draw(ctx, 'shot_pike');
        ctx.restore();
      });
    }
  };

  // ---- A crack runs over the floor ----
  SHAPES.crack = {
    long: true,
    aim: function (g, e, m, rule) {
      m.angle = toPlayer(g, e);
      m.spots = [];
      for (var i = 0; i < rule.rays; i++) m.spots.push(ray(g, e.x, e.y, m.angle + (i + (m.n % 2) / 2) * Math.PI * 2 / rule.rays, rule.far));
    },
    act: function (g, e, m, rule, dt) {
      var p = g.player, was = m.far, longest = 0;
      m.far += rule.speed * dt;
      m.spots.forEach(function (s) {
        var len = U.dist(s.x, s.y, s.x2, s.y2) || 1, a = Math.min(1, was / len), b = Math.min(1, m.far / len);
        longest = Math.max(longest, len);
        if (a === b || m.hits.length) return;
        // Only its head hurts
        var head = { x: s.x + (s.x2 - s.x) * a, y: s.y + (s.y2 - s.y) * a, x2: s.x + (s.x2 - s.x) * b, y2: s.y + (s.y2 - s.y) * b };
        if (toSegment(p.x, p.y, head) >= p.radius + rule.width) return;
        m.hits.push(1);
        g._bossBlow(e, rule);
      });
      if (m.far > longest + 90) g._againBossMove(e, m, rule);
    },
    draw: function (r, ctx, e, m, rule, v) {
      m.spots.forEach(function (s) {
        if (v.warn) r._drawLane(ctx, s, rule.width, v.k, v.still, 1, e.radius);
        else r._drawCrack(ctx, s, m.far, rule.width, e.radius);
      });
    }
  };

  // ---- A part of the circle around him: steam, poison, claws ----
  SHAPES.sector = {
    aim: function (g, e, m, rule) {
      if (rule.look === 'steam') { // two quarters, then the other two
        if (!m.spots.length) m.angle = toPlayer(g, e);
        m.spots = [0, 1].map(function (k) { return { x: e.x, y: e.y, a: m.angle + (m.n % 2) * Math.PI / 2 + k * Math.PI }; });
      } else {
        m.angle = toPlayer(g, e);
        m.spots = [{ x: e.x, y: e.y, a: m.angle }];
      }
    },
    round: false,
    inside: function (g, m, rule) {
      var p = g.player;
      return m.spots.some(function (s) {
        return U.dist(s.x, s.y, p.x, p.y) < rule.far + (rule.look === 'claws' ? p.radius : 0) &&
          Math.abs(U.angleDiff(s.a, Math.atan2(p.y - s.y, p.x - s.x))) < rule.half && g.map.hasLineOfSight(s.x, s.y, p.x, p.y);
      });
    },
    strike: function (g, e, m, rule) {
      if (rule.act) return;
      flash(m);
      if (this.inside(g, m, rule)) g._bossBlow(e, rule);
    },
    act: function (g, e, m, rule) {
      if (m.wait <= 0 && this.inside(g, m, rule)) {
        m.wait = rule.gap;
        g._bossBlow(e, rule);
      }
      if (m.t > 0) return;
      if (rule.spill) g._spill(e, rule.look, e.x + Math.cos(m.angle) * rule.far * 0.6, e.y + Math.sin(m.angle) * rule.far * 0.6, 46, rule.spill);
      flash(m);
      g._againBossMove(e, m, rule);
    },
    draw: function (r, ctx, e, m, rule, v) {
      m.spots.forEach(function (s) {
        r._drawSector(ctx, s, rule.far, rule.half, v.k, v.warn ? 1 : 0.5, e.radius);
        if (!v.warn) r._drawPuffs(ctx, s, rule, v.now, 0.75);
      });
    },
    after: function (r, ctx, e, m, rule, t, now) {
      m.marks.forEach(function (s) {
        if (rule.act) { // it rolls on where it was and thins out
          r._drawSector(ctx, s, rule.far, rule.half, 1, 0.5 * (1 - t), e.radius);
          r._drawPuffs(ctx, s, rule, now, 0.75 * (1 - t));
        } else if (rule.look === 'claws') r._drawClaws(ctx, s, rule.far, t);
        else r._drawPuffs(ctx, s, rule, t * 0.6, 0.85 * (1 - t));
      });
    }
  };

  // ---- Shells in a set order: cogwheels, a broadside with gaps ----
  function launch(g, e, s, rule, style, color, rolls, life) {
    var c = Math.cos(s.a), n = Math.sin(s.a);
    g.projectiles.push(new IS.Projectile({
      x: s.x + c * 20, y: s.y + n * 20, vx: c * rule.speed, vy: n * rule.speed, radius: rule.radius, owner: e, style: style,
      damage: Math.round(e.damage * rule.hit), rolls: rolls, life: life, color: color, brickPower: 3,
      sparesEagle: true // meant for the tank, even if he has turned to the Eagle meanwhile
    }));
  }

  SHAPES.cogs = {
    aim: function (g, e, m, rule) {
      var ring = !rule.spread, i;
      if (ring && m.aimOf !== m.n) { // the first time the player stands between two of them, then they fill the gaps
        m.aimOf = m.n;
        m.angle = toPlayer(g, e) + (m.n % 2 ? 0 : Math.PI / rule.count);
      }
      if (!ring) m.angle = toPlayer(g, e);
      m.spots = [];
      for (i = 0; i < rule.count; i++) {
        m.spots.push(ray(g, e.x, e.y, m.angle + (ring ? i * Math.PI * 2 / rule.count : (i - (rule.count - 1) / 2) * rule.spread), ring ? 130 : 150));
      }
    },
    round: true,
    strike: function (g, e, m, rule) {
      m.spots.forEach(function (s) { launch(g, e, s, rule, 'cog', '#ffb84d', rule.bounces, rule.life); });
    },
    draw: function (r, ctx, e, m, rule, v) {
      m.spots.forEach(function (s) {
        r._drawLane(ctx, s, rule.radius, v.k, v.still, 1, e.radius + 12);
        ctx.save();
        ctx.globalAlpha = v.k;
        r._drawAt(ctx, 'shot_cog', e.x + Math.cos(s.a) * (e.radius + 6), e.y + Math.sin(s.a) * (e.radius + 6), v.now * (3 + 12 * v.k), rule.radius * 2.3 * (0.5 + 0.5 * v.k));
        ctx.restore();
      });
    }
  };

  SHAPES.balls = {
    aim: function (g, e, m, rule) {
      var mid = (rule.n - 1) / 2;
      m.angle = toPlayer(g, e);
      if (m.gapsOf !== m.n) { // two gaps, one of them next to the middle, never straight at the tank
        m.gapsOf = m.n;
        var near = Math.random() < 0.5 ? -1 : 1;
        m.gaps = [mid + near, mid - near * U.pick([2, 3])];
        m.side = Math.sin(e.hullAngle - m.angle) >= 0 ? 1 : -1;
        if (m.n) m.side = -m.side; // the other board
      }
      m.spots = [];
      for (var i = 0; i < rule.n; i++) {
        if (m.gaps.indexOf(i) >= 0) continue;
        var along = (i - mid) * rule.side, a = m.angle + (i - mid) * rule.spread;
        m.spots.push(ray(g, e.x - Math.sin(m.angle) * along, e.y + Math.cos(m.angle) * along, a, rule.far));
      }
    },
    warn: function (g, e, m, rule, dt) { e.hullAngle = U.lerpAngle(e.hullAngle, m.angle + m.side * Math.PI / 2, Math.min(1, dt * 7)); },
    strike: function (g, e, m, rule) {
      m.spots.forEach(function (s) {
        launch(g, e, s, rule, 'boss_drowned_admiral', '#6fe0d0', 0, 2.4);
        g.spawnParticles(s.x + Math.cos(s.a) * 24, s.y + Math.sin(s.a) * 24, '#d8d0c0', 5, 120);
      });
      g.shakeScreen(0.35);
    },
    draw: function (r, ctx, e, m, rule, v) {
      m.spots.forEach(function (s) { r._drawLane(ctx, s, rule.radius + 1, v.k, v.still, 0.9, e.radius); });
    }
  };

  // ---- A leap on the tank ----
  SHAPES.leap = {
    aim: function (g, e, m, rule) {
      var q = landing(g, e, g.player.x, g.player.y);
      m.angle = toPlayer(g, e);
      m.spots = [{ x: q.x, y: q.y, r: rule.radius, r0: 0 }];
      m.from = { x: e.x, y: e.y };
    },
    act: function (g, e, m, rule) {
      var k = U.clamp(1 - m.t / rule.act, 0, 1), s = m.spots[0];
      e.x = m.from.x + (s.x - m.from.x) * k;
      e.y = m.from.y + (s.y - m.from.y) * k;
      m.up = m.t > 0 ? Math.max(0.01, Math.sin(k * Math.PI)) : 0;
      if (m.t > 0) return;
      this.land(g, e, m, rule, s);
      g._againBossMove(e, m, rule);
    },
    land: function (g, e, m, rule, s) {
      IS.Sound.playExplosion(true);
      g.shakeScreen(0.5);
      g.spawnShockRing(s.x, s.y, s.r, '#ffb87a');
      g.spawnParticles(s.x, s.y, '#c9a56e', 26, 210);
      if (U.dist(g.player.x, g.player.y, s.x, s.y) < s.r + g.player.radius * 0.5) g._bossBlow(e, rule);
    },
    draw: function (r, ctx, e, m, rule, v) { r._drawPlace(ctx, m.spots[0], v.warn ? v.k * 0.7 : 0.7 + 0.3 * (1 - m.t / rule.act), v.still || !v.warn); }
  };

  // ---- Under the floor to the tank, and out of it ----
  SHAPES.dig = {
    round: true,
    aim: function (g, e, m, rule) {
      m.from = m.from || { x: e.x, y: e.y }; // later he may be under a wall
      var q = landing(g, m.from, g.player.x, g.player.y);
      m.under = true;
      m.spots = [{ x: q.x, y: q.y, r: rule.radius, r0: 0 }];
    },
    warn: function (g, e, m, rule, dt) {
      var s = m.spots[0], d = U.dist(e.x, e.y, s.x, s.y), step = Math.min(d, 340 * dt);
      if (d > 0.5) {
        e.x += (s.x - e.x) * step / d;
        e.y += (s.y - e.y) * step / d;
        if (Math.random() < 0.5) g.spawnParticles(e.x, e.y, '#c9a56e', 2, 90);
      }
    },
    strike: function (g, e, m, rule) {
      var s = m.spots[0];
      e.x = s.x;
      e.y = s.y;
      m.under = false;
      SHAPES.leap.land(g, e, m, rule, s);
    },
    draw: function (r, ctx, e, m, rule, v) { r._drawPlace(ctx, m.spots[0], v.k, v.still); }
  };

  // ---- Rings of the bells, each with a gap ----
  SHAPES.bell = {
    long: true,
    round: true,
    aim: function (g, e, m, rule) {
      if (m.spots.length) return;
      var a = toPlayer(g, e) + (Math.random() < 0.5 ? -1 : 1) * U.rand(0.55, 0.8), way = Math.random() < 0.5 ? -1 : 1;
      for (var i = 0; i < rule.n; i++) {
        m.spots.push({ x: e.x, y: e.y, a: a, born: i * (rule.step || 0), r: 0 });
        if (Math.random() < 0.3) way = -way;
        a += way * 0.55; // the next gap can be reached
      }
    },
    act: function (g, e, m, rule, dt) {
      var p = g.player, left = false;
      m.far += dt;
      m.spots.forEach(function (s) {
        if (m.far < s.born) { left = true; return; }
        var was = s.r;
        if (!was) IS.Sound.playBossBlow('bell');
        s.r = (m.far - s.born) * rule.speed + 1;
        if (was > rule.far) return;
        left = true;
        var d = U.dist(p.x, p.y, s.x, s.y);
        if (s.hit || d > s.r + p.radius * 0.6 || d < was - p.radius * 0.6) return;
        s.hit = true; // it passes him once
        if (Math.abs(U.angleDiff(s.a, Math.atan2(p.y - s.y, p.x - s.x))) > rule.gap && g.map.hasLineOfSight(s.x, s.y, p.x, p.y)) g._bossBlow(e, rule);
      });
      if (!left) g._againBossMove(e, m, rule);
    },
    draw: function (r, ctx, e, m, rule, v) {
      m.spots.forEach(function (s) {
        var soon = v.warn ? (s.born === 0 ? v.k : 0) : 1 - (s.born - m.far) / 0.7;
        if (s.r > rule.far || soon <= 0) return;
        r._drawBell(ctx, e, s, rule, s.r, Math.min(1, soon));
      });
    }
  };

  // The Archon takes strength from the nearest pylon: half the damage until it is broken
  Game.prototype._linkPylon = function (boss) {
    if (boss.teslaWardActive) return;
    var best = null, near = 520;
    this.props.forEach(function (o) {
      var d = U.dist(boss.x, boss.y, o.x, o.y);
      if (o.kind === 'tesla_pylon' && o.cooldown <= 0 && d < near) { near = d; best = o; }
    });
    if (!best) return;
    boss.linkedPylon = best;
    boss.teslaWardActive = true;
    this.lightningArcs.push({ x1: best.x, y1: best.y, x2: boss.x, y2: boss.y, life: 0.4, maxLife: 0.4 });
    this.ui.addLog(say('⚡ Архонт заряжается от пилона. Сбейте пилон, чтобы его оглушить'));
  };

  // ==================== HOW IT LOOKS ====================
  Renderer.prototype._drawBossMove = function (ctx, e, now) {
    var m = e.move, rule = IS.BOSS_MOVES[m.kind];
    if (!rule) return;
    var shape = SHAPES[rule.shape];
    if (m.flash > 0 && shape.after) {
      ctx.save();
      shape.after(this, ctx, e, m, rule, 1 - m.flash / 0.35, now);
      ctx.restore();
    }
    if (m.on === 'rest') return;
    var warn = m.on === 'warn';
    ctx.save();
    shape.draw(this, ctx, e, m, rule, { now: now, warn: warn, k: warn ? U.clamp(1 - m.t / rule.warn, 0, 1) : 1, still: warn && m.t <= (rule.lock || 0.5) });
    ctx.restore();
  };

  // Two lines one over the other: a dark one and a red one
  function edge(ctx, wide, path) {
    [[wide + 2, 'rgba(0, 0, 0, 0.55)'], [wide, IS.SIGNS.danger]].forEach(function (line) {
      ctx.lineWidth = line[0];
      ctx.strokeStyle = line[1];
      ctx.beginPath();
      path();
      ctx.stroke();
    });
  }

  // The same as light: no hard line, the red dies out to both sides
  function softEdge(ctx, wide, path) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = IS.SIGNS.danger;
    var alpha = ctx.globalAlpha;
    [[6, 0.1], [4.2, 0.14], [2.6, 0.22], [1.2, 0.4]].forEach(function (line) {
      ctx.globalAlpha = alpha * line[1];
      ctx.lineWidth = wide * line[0];
      ctx.beginPath();
      path();
      ctx.stroke();
    });
    ctx.restore();
  }

  Renderer.prototype._drawAt = function (ctx, name, x, y, turn, fit, glow) {
    ctx.save();
    ctx.translate(x, y);
    if (glow) this._drawSoftGlow(ctx, glow, fit * 0.8);
    ctx.rotate(turn);
    IS.Sprites.draw(ctx, name, { fit: fit });
    ctx.restore();
  };

  // The parts of the edge of a pool that lie in no other pool of its look: [from, to] in radians
  IS.openArcs = function (s, all) {
    var full = Math.PI * 2, shut = [], open = [], at = 0;
    for (var i = 0; i < all.length; i++) {
      var o = all[i], d = U.dist(s.x, s.y, o.x, o.y);
      if (o === s || o.look !== s.look || d >= s.radius + o.radius || d <= s.radius - o.radius) continue;
      if (d <= o.radius - s.radius) return []; // it lies in the other one
      var mid = Math.atan2(o.y - s.y, o.x - s.x), half = Math.acos(U.clamp((s.radius * s.radius + d * d - o.radius * o.radius) / (2 * s.radius * d), -1, 1));
      var from = ((mid - half) % full + full) % full, to = from + half * 2;
      shut.push([from, Math.min(to, full)]);
      if (to > full) shut.push([0, to - full]);
    }
    shut.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (a) {
      if (a[0] > at) open.push([at, a[0]]);
      at = Math.max(at, a[1]);
    });
    if (at < full) open.push([at, full]);
    return open;
  };

  // The bed of a burning or poisoned place reaches its edge: the edge is not an empty ring. A strip is full without it
  Renderer.prototype._drawSpillBeds = function (ctx, game) {
    game.spills.forEach(function (s) {
      if (s.strip) return;
      var k = Math.min(1, s.life, (s.maxLife - s.life) * 4), poison = s.look === 'poison';
      ctx.save();
      ctx.translate(s.x, s.y);
      this._drawSoft(ctx, 'pool', poison ? '#16300a' : '#240a04', s.radius, 0.75 * k);
      this._drawSoft(ctx, 'pool', poison ? '#7ed321' : '#ff6a1e', s.radius, (poison ? 0.34 : 0.3) * k);
      ctx.restore();
    }, this);
  };

  // Burning ground and poison of a boss have a red edge, those of the player have none. Pools that meet have one edge,
  // a strip has a straight one
  Renderer.prototype._drawSpillEdges = function (ctx, game) {
    var strips = {};
    game.spills.forEach(function (s) {
      if (s.strip) {
        (strips[s.strip] = strips[s.strip] || []).push(s);
        return;
      }
      var arcs = IS.openArcs(s, game.spills);
      if (!arcs.length) return;
      ctx.save();
      ctx.globalAlpha = Math.min(1, s.life * 1.5) * 0.7;
      softEdge(ctx, 1.1, function () {
        arcs.forEach(function (a) {
          ctx.moveTo(s.x + Math.cos(a[0]) * s.radius, s.y + Math.sin(a[0]) * s.radius);
          ctx.arc(s.x, s.y, s.radius, a[0], a[1]);
        });
      });
      ctx.restore();
    });
    Object.keys(strips).forEach(function (id) {
      var from = strips[id][0], to = strips[id][strips[id].length - 1], a = Math.atan2(to.y - from.y, to.x - from.x);
      ctx.save();
      ctx.globalAlpha = Math.min(1, from.life * 1.5) * 0.7;
      softEdge(ctx, 1.1, function () {
        ctx.arc(from.x, from.y, from.radius, a + Math.PI / 2, a - Math.PI / 2);
        ctx.arc(to.x, to.y, to.radius, a - Math.PI / 2, a + Math.PI / 2);
        ctx.closePath();
      });
      ctx.restore();
    });
  };

  // A place that will be hit: a circle or a ring
  Renderer.prototype._drawPlace = function (ctx, s, k, still) {
    this._drawDisc(ctx, s.x, s.y, s.r0 || 0, s.r, k, still);
  };

  Renderer.prototype._drawSpikes = function (ctx, s, t) {
    var mid = (s.r + s.r0) / 2, n = Math.max(3, Math.round(mid / 9));
    ctx.save();
    ctx.globalAlpha = 1 - t * t;
    for (var i = 0; i < n; i++) {
      var a = i * Math.PI * 2 / n + s.r;
      this._drawAt(ctx, 'fx_shatter', s.x + Math.cos(a) * mid, s.y + Math.sin(a) * mid, a, (s.r - s.r0) * (0.8 + 0.5 * t));
    }
    ctx.restore();
  };

  // A jet of fire: tongues that run along it and part in a cloud at its end.
  // head: how far it has come out of the barrel, tail: how far the last of it has left the barrel, shares of the way
  Renderer.prototype._drawJet = function (ctx, s, half, now, from, head, tail) {
    var all = U.dist(s.x, s.y, s.x2, s.y2) - from, start = all * (tail || 0), len = all * (head === undefined ? 1 : head) - start, i, k;
    if (len <= 0) return;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.a);
    ctx.translate(from + start, 0);
    ctx.globalCompositeOperation = 'lighter';
    // The heat: soft spots, for a beam would end with a straight cut
    var self = this, spot = function (x, color, r, alpha) { ctx.translate(x, 0); self._drawSoft(ctx, 'glow', color, r, alpha); ctx.translate(-x, 0); };
    var thin = 1 - 0.5 * (tail || 0), n = Math.max(2, Math.round(len / (half * 0.55)));
    for (i = 0; i <= n; i++) {
      k = i / n;
      var wide = half * thin * (0.8 + 0.5 * k), hot = Math.min(1, (1 - k) * 3 + 0.15);
      spot(k * len, '#ff5a1e', wide * 1.9, 0.5);
      spot(k * len, '#fff0c8', wide * 0.95, 0.6 * hot);
    }
    n = Math.max(3, Math.round(len / 13));
    for (i = 0; i < n; i++) {
      k = (i / n + now * 1.7) % 1;
      ctx.globalAlpha = 0.9 * Math.min(1, (1 - k) * 4);
      this._drawAt(ctx, 'shot_flame', k * len, Math.sin(i * 5 + now * 9) * half * 0.4, i + now * 6, half * thin * (1.1 + 1.1 * k));
    }
    for (i = 0; i < 9; i++) { // the cloud: tongues fly apart from the end, most of them onwards
      k = (i * 0.37 + now * 2.3) % 1;
      var a = ((i * 5) % 9 - 4) * 0.36, far = half * (0.15 + 1.05 * k);
      ctx.globalAlpha = 0.8 * Math.sin(Math.min(1, k + 0.25) * Math.PI);
      this._drawAt(ctx, 'shot_flame', len + Math.cos(a) * far - half * 0.35, Math.sin(a) * far, i + now * 4, half * thin * (1.5 - 0.7 * k));
    }
    ctx.restore();
  };

  Renderer.prototype._drawCrack = function (ctx, s, far, half, from) {
    var len = U.dist(s.x, s.y, s.x2, s.y2) - from, head = Math.min(far - from, len), tail = Math.max(0, far - from - len), n = Math.max(2, Math.round(head / 20)), i;
    if (head <= 0) return; // still under him
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.a);
    ctx.translate(from, 0);
    ctx.globalAlpha = Math.max(0, 1 - tail / 90);
    [[half * 0.9, 'rgba(8, 30, 48, 0.85)'], [half * 0.5, '#7fdcff'], [2.4, '#ffffff']].forEach(function (line) {
      ctx.lineWidth = line[0];
      ctx.strokeStyle = line[1];
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (i = 1; i <= n; i++) ctx.lineTo(head * i / n, i === n ? 0 : Math.sin(i * 2.7 + s.a * 3) * half * 0.55);
      ctx.stroke();
    });
    for (i = 1; i <= n; i += 2) this._drawAt(ctx, 'fx_shatter', head * i / n, Math.sin(i * 1.9) * half * 0.5, i, half * 1.9);
    if (!tail) {
      ctx.translate(head, 0);
      this._drawSoftGlow(ctx, IS.SIGNS.danger, half * 2.2);
      IS.Sprites.draw(ctx, 'fx_shatter', { fit: half * 3 });
    }
    ctx.restore();
  };

  // A piece of a circle that will be hit. from: it begins at the edge of the machine, not on it
  Renderer.prototype._drawSector = function (ctx, s, far, half, k, alpha, from) {
    from = from || 0;
    var piece = function (r) {
      ctx.arc(s.x, s.y, r, s.a - half, s.a + half);
      ctx.arc(s.x, s.y, from, s.a + half, s.a - half, true);
      ctx.closePath();
    };
    ctx.save();
    ctx.globalAlpha = alpha;
    // Light on the floor: weak at the machine, strong at the far edge; the inner part runs out to it
    [[far, 0.05, 0.3], [from + (far - from) * k, 0, 0.32]].forEach(function (part) {
      if (part[0] < 2) return;
      var g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, part[0]);
      g.addColorStop(0, 'rgba(255, 45, 35, ' + part[1] + ')');
      g.addColorStop(0.92, 'rgba(255, 45, 35, ' + part[2] + ')');
      g.addColorStop(1, 'rgba(255, 45, 35, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      piece(part[0]);
      ctx.fill();
    });
    [-1, 1].forEach(function (side) { // the sides melt away at both ends
      var a = s.a + half * side;
      this._drawBeam(ctx, s.x + Math.cos(a) * from, s.y + Math.sin(a) * from, s.x + Math.cos(a) * far, s.y + Math.sin(a) * far, IS.SIGNS.danger, 2.6, 0.7 * alpha, true);
    }, this);
    ctx.restore();
  };

  // The valves of the Juggernaut are open: red-hot slots along his sides, steam beats out of them. ctx stands in his middle
  Renderer.prototype._drawOpenValves = function (ctx, e, body, now) {
    var k = Math.min(1, e.steamVulnerableTimer * 2.5);
    ctx.save();
    ctx.rotate(e.hullAngle);
    for (var i = 0; i < 6; i++) {
      var side = i % 2 ? 1 : -1, x = ((i >> 1) - 1) * body * 0.52, y = side * body * 0.62;
      ctx.save();
      ctx.translate(x, y);
      ctx.save();
      ctx.scale(1, 0.5);
      this._drawSoftGlow(ctx, '#ff7a1e', body * 0.42 * k);
      this._drawSoftGlow(ctx, '#ffe2a0', body * 0.24 * k);
      ctx.restore();
      for (var j = 0; j < 4; j++) {
        var t = (now * 1.9 + j / 4 + i * 0.23) % 1;
        ctx.globalAlpha = 0.62 * k * Math.sin(Math.min(1, t + 0.18) * Math.PI);
        this._drawAt(ctx, 'fx_smoke', ((i >> 1) - 1) * t * body * 0.25, side * t * body * 0.95, i + j * 1.7 + now, body * (0.2 + 0.5 * t));
      }
      ctx.restore();
    }
    ctx.restore();
  };

  // Steam or poison that rolls out of him
  Renderer.prototype._drawPuffs = function (ctx, s, rule, t, alpha) {
    var color = rule.look === 'poison' ? '#a8dc3c' : '#efe8dc';
    for (var i = 0; i < 12; i++) {
      var k = ((i * 0.61) % 1 + t * 0.9) % 1, a = s.a + ((i * 0.37) % 1 - 0.5) * rule.half * 1.7, d = rule.far * (0.15 + 0.77 * k);
      ctx.save();
      ctx.globalAlpha = alpha * Math.min(1, (1 - k) * 3, k * 6);
      ctx.translate(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d);
      ctx.rotate(i + t);
      IS.Sprites.draw(ctx, 'fx_smoke', { fit: 40 + 46 * k, color: color });
      ctx.restore();
    }
  };

  // Three scratches across the place
  Renderer.prototype._drawClaws = function (ctx, s, far, t) {
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.lineCap = 'round';
    for (var i = 0; i < 3; i++) {
      [[9 - 5 * t, '#ff9a3c'], [3.5, '#fff4dc']].forEach(function (line) {
        ctx.lineWidth = line[0];
        ctx.strokeStyle = line[1];
        ctx.beginPath();
        ctx.arc(s.x, s.y, far * (0.55 + 0.19 * i), s.a - 0.7, s.a - 0.7 + 1.4 * Math.min(1, t * 3 + 0.3));
        ctx.stroke();
      });
    }
    ctx.restore();
  };

  // A ring of sound with a gap; before it comes only the sides of the gap are seen
  Renderer.prototype._drawBell = function (ctx, e, s, rule, radius, k) {
    var from = s.a + rule.gap, to = s.a - rule.gap + Math.PI * 2;
    ctx.save();
    if (radius < 40) {
      ctx.globalAlpha = k;
      var g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, rule.far);
      g.addColorStop(0, 'rgba(255, 45, 35, 0.05)');
      g.addColorStop(0.9, 'rgba(255, 45, 35, 0.22)');
      g.addColorStop(1, 'rgba(255, 45, 35, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.arc(s.x, s.y, rule.far, from, to);
      ctx.closePath();
      ctx.fill();
      [from, to].forEach(function (a) { // the sides of the gap
        var x = Math.cos(a), y = Math.sin(a), near = e.radius * 1.6;
        this._drawBeam(ctx, s.x + x * near, s.y + y * near, s.x + x * rule.far, s.y + y * rule.far, IS.SIGNS.danger, 3, 0.8 * k, true);
      }, this);
    }
    if (radius) {
      ctx.globalAlpha = Math.min(1, (rule.far - radius) / 60 + 0.25);
      ctx.lineCap = 'round';
      [[26, 'rgba(255, 60, 50, 0.1)'], [18, 'rgba(255, 60, 50, 0.16)'], [11, 'rgba(255, 60, 50, 0.4)'], [6, 'rgba(255, 80, 60, 0.75)'], [2.4, 'rgba(255, 226, 184, 0.9)']].forEach(function (line) {
        ctx.lineWidth = line[0];
        ctx.strokeStyle = line[1];
        ctx.beginPath();
        ctx.arc(s.x, s.y, radius, from, to);
        ctx.stroke();
      });
    }
    ctx.restore();
  };

  // The floor swells over him while he digs
  Renderer.prototype._drawMound = function (ctx, e, now) {
    ctx.save();
    ctx.translate(e.x, e.y);
    this._drawSoft(ctx, 'glow', '#1a120a', e.radius * 2, 0.8);
    for (var i = 0; i < 7; i++) {
      var a = i * 0.9 + 0.3, d = i ? e.radius * 0.75 : 0;
      ctx.save();
      ctx.translate(Math.cos(a) * d, Math.sin(a) * d + Math.sin(now * 17 + i * 2) * 1.6);
      ctx.rotate(i * 1.7);
      IS.Sprites.draw(ctx, 'fx_smoke', { fit: e.radius * (i ? 1.1 : 1.7), color: i % 2 ? '#8a6a42' : '#b08a58' });
      ctx.restore();
    }
    ctx.restore();
  };

  // Over the saw that is painted on the hull: 0.41 of its length before the middle
  Renderer.prototype._drawBowSaw = function (ctx, e, turn, heat) {
    var len = IS.Sprites.size('boss_crusher_hull') * (e.radius / 15) * IS.enemyRank(e.floor, e.circle).size;
    var x = e.x + Math.cos(e.hullAngle) * len * 0.41, y = e.y + Math.sin(e.hullAngle) * len * 0.41;
    ctx.save();
    ctx.translate(x, y);
    this._drawSoftGlow(ctx, '#ff8a3c', len * (0.16 + 0.14 * heat));
    ctx.restore();
    this._drawAt(ctx, 'shot_saw', x, y, turn, len * 0.32);
  };

  // Which way the arms will turn
  Renderer.prototype._drawTurnArrow = function (ctx, e, from, turn, k) {
    var a = from + turn * 0.5 * k, w = a + turn * Math.PI / 2, R = 110, x = e.x + Math.cos(a) * R, y = e.y + Math.sin(a) * R;
    edge(ctx, 3, function () {
      ctx.arc(e.x, e.y, R, Math.min(from, a), Math.max(from, a));
      ctx.moveTo(x + Math.cos(w + 2.5) * 13, y + Math.sin(w + 2.5) * 13);
      ctx.lineTo(x, y);
      ctx.lineTo(x + Math.cos(w - 2.5) * 13, y + Math.sin(w - 2.5) * 13);
    });
  };

  // A lane that will be hit from side to side. from: it begins at the edge of the machine
  Renderer.prototype._drawLane = function (ctx, s, half, k, still, alpha, from) {
    var len = U.dist(s.x, s.y, s.x2, s.y2) - from, self = this;
    if (len <= 0) return;
    var strip = function (kind, color, long, wide, a) {
      if (long < 2) return;
      ctx.globalAlpha = alpha * a;
      ctx.drawImage(self._softArt(kind, color), 0, -wide, long, wide * 2);
    };
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.a);
    ctx.translate(from, 0);
    strip('lane', '#000000', len, half * 1.3, 0.35); // on a red floor too
    strip('lane', IS.SIGNS.danger, len, half * 1.12, still ? 1 : 0.6);
    ctx.globalCompositeOperation = 'lighter';
    strip('wave', '#ff4a30', len * Math.min(1, k * 1.1), half, still ? 0.6 : 0.45); // runs to the end as the blow comes
    ctx.restore();
  };

  // The way of a shot, thin; still: it will not move any more
  Renderer.prototype._drawDangerLine = function (ctx, s, still, from) {
    var a = Math.atan2(s.y2 - s.y, s.x2 - s.x), x = s.x + Math.cos(a) * (from || 0), y = s.y + Math.sin(a) * (from || 0);
    var red = IS.SIGNS.danger, len = U.dist(s.x, s.y, s.x2, s.y2) - (from || 0), wide = still ? 8 : 5;
    if (len <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.globalAlpha = 0.45;
    ctx.drawImage(this._softArt('beam', '#000000'), 0, -wide * 1.5, len, wide * 3);
    ctx.restore();
    this._drawBeam(ctx, x, y, s.x2, s.y2, red, still ? 4.5 : 2.4, still ? 1 : 0.75, true);
  };
})(window.IronSanctuary);
