// Squads (specs/foe-squads/). The elite of a squad leads it: while it lives, some of the squad go around the player;
// without it the squad is lost for a moment. Numbers are in IS.SQUAD.
// Plain fields of an enemy, kept in the save: squad - uid of the one who leads or led it, leads, side - goes around
// from the left (-1) or the right (1), sideLeft - seconds it may still take, post - came around and stays there, off - seconds it is not there any more,
// orderIn - seconds to the next order, front - of the leader: from which side of the player his squad stands.
(function (IS) {
  'use strict';
  var U = IS.UTILS, TS = IS.TILE_SIZE, Game = IS.Game;

  // Ready to lead: a power of the floor at which squads are known
  Game.prototype.hasSquads = function () {
    return IS.powerLevel(this.map.floor, this.circle) >= IS.SQUAD.power;
  };

  Game.prototype._makeSquad = function (list) {
    var head = this.hasSquads() && list.length >= IS.SQUAD.least && list.find(function (e) { return e.tier !== 'normal' && e.tier !== 'boss' && !e.isKamikaze && !e.fixed; });
    if (!head) return;
    list.forEach(function (e) { e.squad = head.uid; });
    head.leads = true;
    head.orderIn = 0;
  };

  Game.prototype._squadOf = function (head) {
    return this.enemies.filter(function (e) { return e !== head && e.squad === head.squad && e.hp > 0; });
  };

  // Others have their own orders: the raid, a duty, the way to the Eagle
  function obeys(e) {
    return !e.raider && !e.duty && !e.targetEagle && !e.isConvoy && !e.isHuntTarget && !e.fixed;
  }
  // Who is good at going around: quick, and does not have its own place behind the others
  function goesAround(e) {
    return obeys(e) && !e.leads && !e.isKamikaze && !e.isMedic && !e.isMortar && !e.hasFrontShield && e.typeId !== 'sniper' && e.typeId !== 'heavy';
  }

  Game.prototype._updateSquads = function (dt) {
    this.heads = {};
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.leads && e.hp > 0 && e.aggro && e.front !== undefined) this.heads[e.squad] = e;
      if (e.side && (e.sideLeft -= dt) <= 0) e.side = 0;
      if (!e.leads) continue;
      if (e.signal > 0) e.signal -= dt;
      if (!e.aggro || e.stunTimer > 0 || this.freezeTimer > 0 || this.player.dead) continue;
      e.orderIn -= dt;
      if (e.orderIn <= 0) e.orderIn = this._sendAround(e) ? IS.SQUAD.again : IS.SQUAD.retry;
    }
    for (i = 0; i < this.enemies.length; i++) if (this.enemies[i].post) this._keepPost(this.enemies[i], dt);
  };

  // The side of the player at which the common way of the squad ends
  Game.prototype._frontOf = function (e) {
    var at = this._walk(this.playerFlow, e.x, e.y);
    return at ? at.angle : Math.atan2(e.y - this.player.y, e.x - this.player.x);
  };

  // The front stands where the leader has come to, as long as he sees the player; so the line does not wander after him
  Game.prototype._holdFront = function (e) {
    var p = this.player, now = this._frontOf(e), stands = e.front !== undefined && U.dist(e.x, e.y, p.x, p.y) < e.range && this.map.hasLineOfSight(e.x, e.y, p.x, p.y);
    if (!stands || Math.abs(U.angleDiff(e.front, now)) > 0.7) e.front = now;
  };

  // Along a field to the player, tile by tile. angle: from which side of him the way comes, n: how many tiles it is
  Game.prototype._walk = function (flow, x, y) {
    var p = this.player;
    for (var n = 0; n < 90; n++) {
      if (U.dist(x, y, p.x, p.y) < IS.SQUAD.close) return { angle: Math.atan2(y - p.y, x - p.x), n: n };
      var a = this.map.getFlowAngle(flow, x, y);
      if (a === null) return null;
      x += Math.cos(a) * TS;
      y += Math.sin(a) * TS;
    }
    return null;
  };

  // A field in which the common way near the player is dear, and so is the other side of him
  Game.prototype._sideField = function (side) {
    var p = this.player, rule = IS.SQUAD, front = this.squadFront, lava = this.lava ? this.lava.y - 60 : Infinity;
    return this.map.buildFlowField(p.x, p.y, true, function (c, r) {
      var x = c * TS + TS / 2 - p.x, y = r * TS + TS / 2 - p.y, d = Math.hypot(x, y);
      if (y + p.y > lava) return rule.dear;
      if (d > rule.wide || d < TS) return 0;
      var turn = U.angleDiff(front, Math.atan2(y, x)) * side;
      return turn < rule.arc && turn > -2.4 ? rule.dear : 0;
    });
  };

  // True: somebody has gone
  Game.prototype._sendAround = function (head) {
    var self = this, rule = IS.SQUAD, p = this.player, most = rule.around[IS.difficultyRules(this.runDifficulty).id];
    var mates = this._squadOf(head).filter(function (e) { return obeys(e) && !(e.panicTimer > 0); });
    var able = mates.filter(function (e) { return goesAround(e) && !e.side && !e.post && !e.strikeOn && U.dist(e.x, e.y, p.x, p.y) < rule.far; });
    most = Math.min(most - mates.filter(function (e) { return e.side || e.post; }).length, mates.length - rule.stay);
    if (most <= 0 || !able.length || this.enemies.some(function (e) { return e.side && e.squad !== head.squad; })) return false; // one squad at a time
    able.sort(function (a, b) { return b.speed - a.speed || a.uid - b.uid; });
    this._holdFront(head);
    this.squadFront = head.front;
    var first = head.uid % 2 ? 1 : -1, sent = 0;
    this.sideFlow = { '1': this._sideField(1), '-1': this._sideField(-1) };
    able.forEach(function (e) {
      if (sent >= most) return;
      // From both sides only when three may go
      var sides = most > 2 && sent % 2 ? [-first, first] : [first, -first], common = self._walk(self.playerFlow, e.x, e.y);
      var here = Math.abs(U.angleDiff(self.squadFront, Math.atan2(e.y - p.y, e.x - p.x)));
      if (!common || here > rule.arc && U.dist(e.x, e.y, p.x, p.y) < rule.wide) return; // it is at the side already
      var side = sides.find(function (s) {
        var way = self._walk(self.sideFlow[s], e.x, e.y);
        return way && Math.abs(U.angleDiff(self.squadFront, way.angle)) > rule.arc && way.n <= common.n * rule.longer + rule.plus;
      });
      if (!side) return;
      if (!sent && most <= 2) first = side; // two go together
      e.side = side;
      e.sideLeft = rule.time;
      sent++;
    });
    if (!sent) return false;
    head.signal = rule.signal;
    IS.Sound.at(head.x, head.y).playWarning('order');
    return true;
  };

  // With the common field: the player drives on
  Game.prototype._renewSides = function () {
    var self = this, used = {}, heads = {}, head = null;
    this.enemies.forEach(function (e) {
      if (!e.leads || e.hp <= 0) return;
      if (e.aggro) self._holdFront(e);
      heads[e.squad] = e;
    });
    this.enemies.forEach(function (e) {
      if (!e.side) return;
      if (!heads[e.squad]) { e.side = 0; return; }
      head = heads[e.squad];
      used[e.side] = 1;
    });
    if (!used[1] && !used[-1]) { this.sideFlow = null; return; }
    if (head.front === undefined) this._holdFront(head);
    this.squadFront = head.front;
    this.sideFlow = {};
    [1, -1].forEach(function (s) { if (used[s]) self.sideFlow[s] = self._sideField(s); });
  };

  // Where the one who goes around drives now; null: it is there and fights like everybody
  Game.prototype._wayAround = function (e, dist, sees) {
    if (!e.side || !this.sideFlow || !this.sideFlow[e.side]) return null;
    var p = this.player, off = Math.abs(U.angleDiff(this.squadFront, Math.atan2(e.y - p.y, e.x - p.x)));
    if (sees && dist < e.range * 0.75 && off > IS.SQUAD.arc) {
      e.post = e.side;
      e.side = 0;
      return null;
    }
    return this.map.getFlowAngle(this.sideFlow[e.side], e.x, e.y);
  };

  // The player has driven on, and who came around is in front again or far behind: it is one of the others now, and may be sent anew
  Game.prototype._keepPost = function (e, dt) {
    var head = this.heads[e.squad], p = this.player;
    var there = head && U.dist(e.x, e.y, p.x, p.y) < IS.SQUAD.wide * 1.5 && Math.abs(U.angleDiff(head.front, Math.atan2(e.y - p.y, e.x - p.x))) > IS.SQUAD.arc * 0.7;
    e.off = there ? 0 : (e.off || 0) + dt;
    if (e.off > IS.SQUAD.strayed) e.post = e.off = 0;
  };

  // Around the player everybody keeps to his place: most with the leader, in front; those who went around, out of the front.
  // Returns the direction in which to circle, as strafeDir
  Game.prototype._circling = function (e) {
    var head = this.heads && this.heads[e.squad], p = this.player;
    if (!head || !obeys(e)) return e.strafeDir;
    var off = U.angleDiff(head.front, Math.atan2(e.y - p.y, e.x - p.x)), arc = IS.SQUAD.arc * (head === e ? 0.3 : 1); // the leader keeps his place
    // Going with strafeDir 1 turns the angle as seen from the player backwards
    if (e.post ? Math.abs(off) < arc * 1.3 : Math.abs(off) > arc * 0.8) e.strafeDir = (off > 0) !== !!e.post ? 1 : -1;
    return e.strafeDir;
  };

  // inset: so many px inside its edge
  Game.prototype._onScreen = function (e, inset) {
    inset = inset || 0;
    return Math.abs(e.x - this.camX - this.viewW / 2) < this.viewW / 2 - inset && Math.abs(e.y - this.camY - this.viewH / 2) < this.viewH / 2 - inset;
  };

  // Nobody leads any more: guns swing and are silent, those who went around turn back
  Game.prototype._loseSquad = function (head) {
    var lost = IS.SQUAD.lost;
    this._squadOf(head).forEach(function (e) {
      if (!obeys(e) && !e.targetEagle || e.raider || e.duty || e.isKamikaze) return;
      e.panicTimer = Math.max(e.panicTimer || 0, lost);
      e.side = e.post = 0;
      if (e.strikeOn === 'warn') this._endStrike(e);
    }, this);
  };

  // Attacks with a warning begin in turns: no more than two within a second. It is asked right before one begins
  Game.prototype._strikeTurn = function (e) {
    var now = this.time, rule = IS.SQUAD;
    if (e.typeId === 'shieldbearer' || !this.hasSquads()) return true; // it covers and does not hurt; the first floors stay as they are
    this.strikeRow = (this.strikeRow || []).filter(function (t) { return t <= now && now - t < rule.apart; });
    return this.strikeRow.length < rule.turns;
  };
})(window.IronSanctuary);

// ---- A place for everyone: the sniper, the mortar, the medic, the wounded ----
// Fields: shift - seconds the sniper still changes its place, spot - where the mortar stands behind a wall, spotIn - seconds
// to the next search, flees - seconds on the way to the medic, fled - it has been there, once in a life.
(function (IS) {
  'use strict';
  var U = IS.UTILS, TS = IS.TILE_SIZE, Game = IS.Game;

  Game.prototype._knowsPlace = function (kind) {
    return IS.powerLevel(this.map.floor, this.circle) >= IS.POSTS[kind].power;
  };

  // Free to drive a step there
  Game.prototype._freeWay = function (e, angle, far) {
    return this._hasClearTankPath(e.x, e.y, e.x + Math.cos(angle) * far, e.y + Math.sin(angle) * far, e.radius * 0.9) &&
      !this.map.isSolidForTank(Math.floor((e.x + Math.cos(angle) * far) / TS), Math.floor((e.y + Math.sin(angle) * far) / TS));
  };

  // Away from the player, and if a wall is there, aside; null: a corner
  Game.prototype._backOff = function (e, toPlayer) {
    var turns = [0, 0.6, -0.6, 1.2, -1.2];
    for (var i = 0; i < turns.length; i++) {
      var a = toPlayer + Math.PI + turns[i] * e.strafeDir;
      if (this._freeWay(e, a, 46)) return a;
    }
    return null;
  };

  // Where the enemy drives because of its place: { go: angle, or null to stand }. null: it has none now and fights as usual
  Game.prototype._placeOf = function (e, dt, dist, angle, sees) {
    if (e.part === 'decoy') return this._decoyPlace(e, dist, angle, sees);
    var way = this._flee(e, dt);
    if (way) return way;
    if (e.typeId === 'sniper' && this._knowsPlace('sniper')) return this._sniperPlace(e, dt, dist, angle, sees);
    if (e.isMortar && this._knowsPlace('mortar')) return this._mortarPlace(e, dt, dist, sees);
    if (e.isMedic && this._knowsPlace('medic')) return this._medicPlace(e, dist, angle, sees);
    return null;
  };

  Game.prototype._sniperPlace = function (e, dt, dist, angle, sees) {
    var rule = IS.POSTS.sniper, go;
    if (!sees) { e.shift = 0; return null; }
    if (!this._onScreen(e)) return null; // the player has to see who aims at him
    if (dist < rule.near && this._onScreen(e, 50)) {
      go = this._backOff(e, angle);
      return go === null ? null : { go: go };
    }
    if (!(e.shift > 0)) return dist < e.range * 0.8 ? { go: null } : null; // it has its place: stands and aims
    e.shift -= dt;
    go = angle + Math.PI / 2 * e.strafeDir;
    if (!this._freeWay(e, go, 40)) {
      e.strafeDir = -e.strafeDir;
      go = angle + Math.PI / 2 * e.strafeDir;
      if (!this._freeWay(e, go, 40)) { e.shift = 0; return { go: null }; }
    }
    return { go: go };
  };

  // A place near by that the player does not see, and not too close to him
  Game.prototype._mortarPlace = function (e, dt, dist, sees) {
    var rule = IS.POSTS.mortar, p = this.player;
    if (dist >= e.range || (this.lava && e.spot && e.spot.y > this.lava.y - 120)) e.spot = null; // he drives on, or the lava comes: after him
    if (dist >= e.range) return null;
    e.spotIn = (e.spotIn || 0) - dt;
    if (e.spot && (U.dist(e.spot.x, e.spot.y, p.x, p.y) < rule.near || (sees && U.dist(e.x, e.y, e.spot.x, e.spot.y) < 12))) e.spot = null;
    if (!e.spot && e.spotIn <= 0) {
      e.spotIn = rule.every;
      var c0 = Math.floor(e.x / TS), r0 = Math.floor(e.y / TS), best = null, bestD = Infinity;
      for (var r = r0 - rule.reach; r <= r0 + rule.reach; r++) {
        for (var c = c0 - rule.reach; c <= c0 + rule.reach; c++) {
          var x = c * TS + TS / 2, y = r * TS + TS / 2, d = U.dist(x, y, e.x, e.y), far = U.dist(x, y, p.x, p.y);
          if (d >= bestD || far < rule.near || far > e.range * 0.9 || this.map.isSolidForTank(c, r)) continue;
          if (this.map.hasLineOfSight(x, y, p.x, p.y) || !this._hasClearTankPath(e.x, e.y, x, y, e.radius * 0.9)) continue;
          if (this.lava && y > this.lava.y - 120) continue;
          best = { x: x, y: y };
          bestD = d;
        }
      }
      e.spot = best;
    }
    if (!e.spot) return null;
    return { go: U.dist(e.x, e.y, e.spot.x, e.spot.y) < 8 ? null : Math.atan2(e.spot.y - e.y, e.spot.x - e.x) };
  };

  // Behind the others: further from the player than most of those who are near it
  Game.prototype._medicPlace = function (e, dist, angle, sees) {
    var rule = IS.POSTS.medic, p = this.player;
    var far = this.enemies.filter(function (o) {
      return o !== e && o.hp > 0 && !o.isMedic && !o.isKamikaze && !o.side && !o.post && o.tier !== 'boss' && U.dist(o.x, o.y, e.x, e.y) < rule.reach;
    }).map(function (o) { return U.dist(o.x, o.y, p.x, p.y); }).sort(function (a, b) { return a - b; });
    if (!far.length) return null;
    if (!sees) return dist < rule.most ? { go: null } : null; // behind a wall is a good place too
    var want = Math.min(rule.most, far[Math.floor(far.length * 0.7)] + rule.behind);
    if (dist > want + 30 || !this._onScreen(e)) return null;
    if (dist > want - 20 || !this._onScreen(e, 50)) return { go: null };
    var go = this._backOff(e, angle);
    return go === null ? null : { go: go };
  };

  // Two medics at most mend one tank: four of them made it immortal
  Game.prototype._mendedEnough = function (e, hurt) {
    if (!this._knowsPlace('medic')) return false;
    var n = 0;
    for (var i = 0; i < this.enemies.length; i++) if (this.enemies[i] !== e && this.enemies[i].healBeamTarget === hurt && this.enemies[i].hp > 0) n++;
    return n >= IS.POSTS.medic.together;
  };

  // Once in a life a wounded tank drives back to the medic. Two at a time; the medic has to be near and in sight
  Game.prototype._flee = function (e, dt) {
    var rule = IS.POSTS.wounded, self = this;
    if (!(e.flees > 0)) {
      if (e.fled || e.hp > e.maxHp * rule.hp || e.tier === 'boss' || e.leads || e.isMedic || e.isKamikaze || e.isSapper || e.fixed || e.strikeOn || e.trickOn || !this._knowsPlace('wounded')) return null;
      if (this.enemies.filter(function (o) { return o.flees > 0; }).length >= rule.most) return null;
      var to = this.enemies.filter(function (o) {
        return o.isMedic && o !== e && o.hp > 0 && U.dist(o.x, o.y, e.x, e.y) < rule.reach && self._hasClearTankPath(e.x, e.y, o.x, o.y, e.radius * 0.9);
      }).sort(function (a, b) { return U.dist(a.x, a.y, e.x, e.y) - U.dist(b.x, b.y, e.x, e.y); })[0];
      if (!to) return null;
      e.fled = true;
      e.flees = rule.time;
      e.fleesTo = to.uid;
      e.side = e.post = 0;
    }
    e.flees -= dt;
    var medic = this.enemies.find(function (o) { return o.uid === e.fleesTo && o.hp > 0; });
    if (!medic || e.hp > e.maxHp * rule.enough || e.flees <= 0) {
      e.flees = 0;
      return null;
    }
    // Behind the medic, not in front of it
    var p = this.player, a = Math.atan2(medic.y - p.y, medic.x - p.x), x = medic.x + Math.cos(a) * 46, y = medic.y + Math.sin(a) * 46;
    if (this.map.isSolidForTank(Math.floor(x / TS), Math.floor(y / TS))) { x = medic.x; y = medic.y; }
    return { go: U.dist(e.x, e.y, x, y) < 30 ? null : Math.atan2(y - e.y, x - e.x) };
  };
})(window.IronSanctuary);

// ---- The sly raid on the Eagle (specs/sly-raid/): a decoy holds the player, thieves go to the Eagle from the other side ----
// raid.sly, plain data for the save: door - the second one, left - seconds to its fall, dust - to the coming of the thieves, thieves - who
// has not come yet, hold - seconds the decoy still goes on, met - it has seen the player, shown - seconds the arrow shows the second breach.
// raid.lost - seconds without a leader. An enemy: part - 'decoy', or nothing for a usual raider; leadsRaid.
(function (IS) {
  'use strict';
  var U = IS.UTILS, Game = IS.Game;

  // Both doors if the next raid is a sly one: the first of a floor, and never two in a row
  Game.prototype._slyDoors = function () {
    var rule = IS.EAGLE_RULES.sly, m = this.map, p = this.player, eagle = m.getEagleWorldPos();
    if (this.getPowerLevel() < rule.power || this._hqStands() || this.raid && this.raid.sly) return null;
    if (U.dist(p.x, p.y, eagle.x, eagle.y) < rule.near) return null;
    var key = (this.runSeed || 'RAID') + '|' + m.floor + '|' + this.raidNo + '|sly', side = p.x > eagle.x ? 'right' : 'left';
    var first = this._doorAt([side], key, false, p), second = first && this._doorAt([side === 'left' ? 'right' : 'left'], key + '2');
    return second ? { first: first, second: second } : null;
  };

  Game.prototype._thievesToCome = function () {
    return !!(this.raid && this.raid.sly && this.raid.sly.thieves.length);
  };

  Game.prototype._decoys = function () {
    var no = this.raid.no;
    return this.enemies.filter(function (e) { return e.part === 'decoy' && e.raidNo === no && e.hp > 0; });
  };

  // As many tanks as in any raid. The first leads and stays with the decoy, the fastest of the others are the thieves
  Game.prototype._startSly = function (door, count) {
    var rule = IS.EAGLE_RULES.sly, kinds = [], self = this;
    for (var i = 0; i < count; i++) kinds.push(this._fairFoe('sly' + this.raidNo, this._raidKind));
    var head = kinds.shift(), n = Math.min(rule.thieves[IS.difficultyRules(this.runDifficulty).id] * (this._doubleRaid() ? 2 : 1), rule.most, kinds.length);
    if (head === 'medic' || head === 'shieldbearer') head = 'soldier'; // a medic hides behind the others
    kinds.sort(function (a, b) { return IS.ENEMY_TYPES[b].speed - IS.ENEMY_TYPES[a].speed; });
    this.raid.sly = { door: door.sly, left: rule.second, dust: 0, thieves: kinds.splice(0, n), hold: rule.hold, met: false, shown: 0 };
    if (kinds.length) kinds[0] = 'shieldbearer'; // it covers the leader from the front: whoever wants him has to drive around
    [head].concat(kinds).forEach(function (type, k) {
      var en = self._addRaider(door, k, function () { return { type: type, tier: IS.Lessons.tierOf(self, k ? 'normal' : 'champion') }; });
      en.part = 'decoy';
      if (!k) en.leadsRaid = true;
    });
  };

  // The trick is over: they are a usual raid
  Game.prototype._dropSly = function () {
    this.raid.sly.hold = 0;
    this._decoys().forEach(function (e) { e.part = null; });
  };

  Game.prototype._updateSly = function (dt) {
    var raid = this.raid, sly = raid && raid.sly, rule = IS.EAGLE_RULES.sly, p = this.player, m = this.map, self = this;
    if (!sly) return;
    if (sly.shown > 0) sly.shown -= dt;
    this.enemies.forEach(function (e) { if (e.leadsRaid && e.signal > 0) e.signal -= dt; });
    if (m.portalOpen) sly.thieves.length = 0; // the floor is over: nobody else comes
    var lost = raid.lost > 0, decoys = this._decoys(), eagle = m.getEagleWorldPos();
    if (lost) raid.lost -= dt;
    if (sly.hold > 0) {
      var far = function (e) { return U.dist(e.x, e.y, p.x, p.y); };
      if (decoys.some(function (e) { return far(e) < rule.meets && m.hasLineOfSight(e.x, e.y, p.x, p.y); })) sly.met = true;
      if (sly.met) sly.hold -= dt;
      var left = sly.met ? decoys.every(function (e) { return far(e) > rule.away; }) : U.dist(p.x, p.y, eagle.x, eagle.y) < rule.home;
      if (sly.hold <= 0 || left) this._dropSly();
    }
    if (!sly.thieves.length || lost) return;
    if (sly.dust > 0) {
      if ((sly.dust -= dt) > 0) return;
      sly.thieves.splice(0).forEach(function (type, k) {
        self._addRaider(sly.door, k, function () { return { type: type, tier: 'normal' }; });
      });
      return;
    }
    sly.left -= dt;
    if (sly.left > 0) return;
    // The player has moved since the horn: a place that he does not see now
    sly.door = this._doorAt([sly.door.side], (this.runSeed || 'RAID') + '|' + m.floor + '|' + raid.no + '|sly2') || sly.door;
    this._breach(sly.door, rule.heard);
    sly.dust = rule.dust;
    sly.shown = rule.shown;
    decoys.forEach(function (e) { if (e.leadsRaid) e.signal = IS.SQUAD.signal; });
  };

  // Nobody leads the raid any more: all of it stands still for a moment, those who have not come yet come later
  Game.prototype._loseRaid = function (head) {
    if (!this.raid || !this.raid.sly || this.raid.no !== head.raidNo) return;
    this._dropSly();
    this.raid.lost = IS.SQUAD.lost;
    this.enemies.forEach(function (e) {
      if (!e.raider) return;
      e.panicTimer = Math.max(e.panicTimer || 0, IS.SQUAD.lost);
      if (e.strikeOn === 'warn') this._endStrike(e);
    }, this);
  };

  // It fights from a middle distance and draws the player after it: never nearer to the Eagle, out of the screen or faster than he is
  Game.prototype._decoyPlace = function (e, dist, angle, sees) {
    var rule = IS.EAGLE_RULES.sly, eagle = this.map.getEagleWorldPos(), turns = [0, 0.6, -0.6, 1.2, -1.2];
    if (e.hasFrontShield || !sees || dist > rule.keep || !this._onScreen(e)) return null; // the shield goes in front
    var most = this.player.stats.moveSpeed * rule.slow, side = angle + Math.PI / 2 * e.strafeDir;
    if (dist > rule.back || !this._onScreen(e, 50)) return this._freeWay(e, side, 40) ? { go: side, most: most } : { go: null }; // to and fro, a target that moves
    for (var i = 0; i < turns.length; i++) {
      var a = angle + Math.PI + turns[i] * e.strafeDir;
      if (Math.cos(a - Math.atan2(eagle.y - e.y, eagle.x - e.x)) < 0.1 && this._freeWay(e, a, 46)) return { go: a, most: most };
    }
    return null;
  };
})(window.IronSanctuary);
