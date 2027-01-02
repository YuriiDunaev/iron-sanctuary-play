// The rehearsal of a floor (specs/steady-frames/): a tank, a boss or an explosion that is drawn for the first time costs
// many frames at once - its picture is opened, its shadow, its white shape and its light are made. So everybody who may
// come is drawn here before he comes, one a frame, and the real frame is painted over him at once.
(function (IS) {
  'use strict';
  var Renderer = IS.Renderer, render = Renderer.prototype.render;
  var SHELLS = 300; // speed of the rehearsed shells, only for the direction of their pictures

  // One after another: who is met first comes first. Each fills the empty stage with what the frame has to draw
  Renderer.prototype._casts = function (game) {
    var floor = game.map.floor, casts = [], types = [], elite = IS.Lessons.open(game, 'elite');
    var add = function (id) { if (IS.ENEMY_TYPES[id] && types.indexOf(id) < 0) types.push(id); };
    game.enemies.forEach(function (e) { add(e.typeId); });
    game.enemyTable(floor).forEach(function (row) { add(row[0]); });
    var foe = function (s, id, tier, trait) {
      var e = new IS.EnemyTank(s.at.x, s.at.y, id, floor, tier);
      if (trait) e.affixes = [trait];
      e.hp = e.maxHp / 2;
      e.hitFlash = 1;
      return e;
    };
    var shell = function (s, style, own) {
      return new IS.Projectile({ x: s.at.x, y: s.at.y, vx: SHELLS, vy: 0, radius: 6, style: style, fromPlayer: own });
    };

    // The fires of the whole floor, each in its colour, the breach of a raid and the open portal
    var fires = {}, self = this;
    game.map.torches.forEach(function (t) { fires[t.color] = 1; });
    Object.keys(fires).forEach(function (color) { casts.push(function () { self._flameStrip(color); }); });
    casts.push(function (s) { s.breaches = [{ x: s.at.x, y: s.at.y, side: 'left' }]; });
    types.forEach(function (id) { casts.push(function (s) {
      var e = foe(s, id, 'normal');
      if (e.isMedic) e.healBeamTarget = { x: s.at.x + 90, y: s.at.y, hp: 1 };
      s.enemies = [e];
    }); });
    casts.push(function (s) {
      s.projectiles = [shell(s, 'enemy', false)];
      s.player.muzzleFlash = 0.1;
      s.beamFlashes = [{ x1: s.at.x, y1: s.at.y, x2: s.at.x + 90, y2: s.at.y, life: 0.1, maxLife: 0.1, color: '#ff8a47' }];
      s.lightningArcs = [{ x1: s.at.x, y1: s.at.y, x2: s.at.x + 90, y2: s.at.y, life: 0.1, maxLife: 0.1 }];
      s.mortars = [new IS.MortarStrike({ x: s.at.x, y: s.at.y })];
      s.shockRings = ['#ff5938', '#ff4d4d', '#ffb347'].map(function (c) { return { x: s.at.x, y: s.at.y, life: 0.2, maxLife: 0.4, maxRadius: 90, color: c }; }); // a wave, a boss, a shell
      s.particles = ['#8a7a68', '#ff8a47', '#ffd85e'].map(function (c) { return { x: s.at.x, y: s.at.y, life: 0.2, maxLife: 0.3, size: 3, color: c }; });
      s.floatingTexts = ['#ffffff', '#ffd85e'].map(function (c) { return { x: s.at.x, y: s.at.y, text: '1234567890', color: c, size: 13, life: 0.9 }; });
    });
    casts.push(function (s) { self._drawDangerLine(self.ctx, { x: s.at.x - s.camX, y: s.at.y - s.camY, x2: s.at.x - s.camX + 90, y2: s.at.y - s.camY }, true); }); // where a shot will go
    [['fire', 0.7], ['fire', 0.4], ['fire', 0.15], ['cryo', 0.6], ['acid', 0.6]].forEach(function (b) {
      casts.push(function (s) { s.blasts = [{ x: s.at.x, y: s.at.y, radius: 60, kind: b[0], rot: 0, life: b[1] * 0.8, maxLife: 0.8 }]; });
    });
    // What stands on the floor far from the tank: the camera comes to it in one leap
    [['altars', 'role'], ['props', 'kind'], ['chests', 'quality']].forEach(function (list) {
      var met = {};
      game[list[0]].forEach(function (o) {
        var kind = o[list[1]] + (o.element || '');
        if (met[kind]) return;
        met[kind] = 1;
        casts.push(function (s) { s[list[0]] = [Object.assign(Object.create(o), { x: s.at.x, y: s.at.y })]; });
      });
    });
    casts.push(function (s) {
      self._drawPortalTile(self.ctx, s.at.x - s.camX, s.at.y - s.camY, 0, true);
      self._lightArt('rgba(185, 105, 255');
      s.eagleAlertTimer = 1;
      s.lootDrops = ['gold', 'heal', 'mana'].map(function (kind) { return { x: s.at.x, y: s.at.y, kind: kind, bob: 0 }; });
    });
    if (elite) IS.ELITE_AFFIXES.concat(IS.ELITE_TRICKS).filter(function (a) { return IS.ELITE_MAIN.indexOf(a.id) >= 0; }).forEach(function (a, i) {
      casts.push(function (s) {
        s.enemies = [foe(s, types[i % types.length], i % 2 ? 'champion' : 'unique', a)];
        if (!i) Object.assign(s.enemies[0], { leads: true, signal: 0.01 }); // with the mast of a commander, its lamp lit
      });
    });

    if (game.activeBoss || game.map.portalOpen) return casts; // he is here or has been
    var boss = game.map.floor === (IS.CAMPAIGN_FLOORS || 10) ? 'iron_lord' : game.map.theme.bossId, V = IS.BOSS_VIEW, one;
    casts.push(function (s) { // in his last phase, with all his lights
      one = foe(s, boss, 'boss');
      one.bossPhase = 3;
      s.enemies = [one];
    });
    casts.push(function (s) {
      s.enemies = [one];
      s.projectiles = [shell(s, IS.BOSS_GUNS[boss].style, false)];
    });
    [0.45, 0.8, 1.05].forEach(function (k) { // and how he comes in
      casts.push(function (s) {
        s.enemies = [one];
        s.goalView = { t: V.go + V.roll * k, x1: 0, y1: 0, boss: one, dx: 0, dy: 0 };
      });
    });
    return casts;
  };

  Renderer.prototype._rehearse = function (game) {
    if (this.stageOf !== game.map || this.stageTheme !== this.lastTheme) {
      this.stageOf = game.map;
      this.stageTheme = this.lastTheme;
      this.casts = this._casts(game);
    }
    if (!this.casts.length || IS.Sprites.progress() < 1) return;
    var cast = this.casts.shift(), real = IS.game, minimap = this.mmWait, walk = this.walk, self = this;
    // The stage is the game itself with other actors: what is written on it stays on it
    var s = Object.create(game);
    ['enemies', 'projectiles', 'blasts', 'mortars', 'shockRings', 'beamFlashes', 'lightningArcs', 'lootDrops', 'particles', 'floatingTexts', 'altars', 'props', 'chests'].forEach(function (k) { s[k] = []; });
    s.player = Object.create(game.player);
    s.goalView = null;
    s.at = { x: game.camX + game.viewW / 2, y: game.camY + game.viewH * 0.4 };
    this.onStage = true;
    IS.game = s;
    this.mmWait = 9;
    try {
      IS.RNG.withSeed('rehearsal', function () { // the numbers of the run are not touched
        cast(s);
        render.call(self, s);
      });
    } catch (err) {
      this.casts = [];
      console.error('Tankonaut rehearsal error:', err);
    } finally {
      IS.game = real;
      this.onStage = false;
      this.mmWait = minimap;
      this.walk = walk;
    }
  };

  Renderer.prototype.render = function (game) {
    this.buildSprites(game.map.theme);
    this._rehearse(game);
    render.call(this, game);
  };
})(window.IronSanctuary);
