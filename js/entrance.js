// How a boss comes to the floor (specs/epic-bosses/, scenario 2): a teleport in his own colour. A circle of light
// opens, a column rises out of it, and the machine is put together in it from the floor up. Only a view: he is in
// his place already and the fight stands
(function (IS) {
  'use strict';
  var Renderer = IS.Renderer, U = IS.UTILS, PI2 = Math.PI * 2;
  var TALL = 460, FLAT = 0.88; // height of the column; the floor is seen a little from the side
  var LOW = 2, HIGH = 2.6;     // the machine from its barrels to its tail, in radii of the boss

  IS.BOSS_COMES = {
    crusher: '#ff8a3c', moloch: '#ff6a1e', leviathan: '#6fd4ff', behemoth: '#8fe03a', drowned_admiral: '#3fe0cc',
    dune_scorpion: '#ffc04a', archon_tesla: '#9a7cff', crimson_cardinal: '#ff4a5a', gear_juggernaut: '#ffb03a', iron_lord: '#ff3a26'
  };

  // k: 0..1 how far the teleport is; since: seconds after he is whole, below 0 before that
  function scene(game) {
    var v = game && game.goalView, V = IS.BOSS_VIEW;
    if (!v || !v.boss || v.wakes || v.door) return null; // one sleeps in his place, one drives in through the breach
    var since = v.t - V.go - V.roll;
    return { e: v.boss, t: v.t, color: IS.BOSS_COMES[v.boss.typeId], since: since, k: U.clamp((v.t - V.go * 0.6) / (V.go * 0.4 + V.roll), 0, 1), out: U.clamp(since / 0.45, 0, 1) };
  }

  function ease(k) { return k * k * (3 - 2 * k); }

  // How much of the machine is there, from the floor up
  function built(s) { return ease(U.clamp((s.k - 0.38) / 0.56, 0, 1)); }

  // Cuts the picture of the boss at the edge of the light. Returns how white he is, or -1: not seen yet
  Renderer.prototype._comeIn = function (ctx, e, come) {
    var game = IS.game, v = game.goalView, s = scene(game), r = e.radius;
    if (!v || v.boss !== e) return 0;
    if (v.door) { // the breach of a siege: he drives in
      ctx.translate(v.dx * (1 - come), v.dy * (1 - come));
      ctx.globalAlpha = Math.min(1, come * 3);
      return 0;
    }
    if (!s) return 0;
    var part = built(s);
    if (part <= 0) return -1;
    if (part < 1) {
      ctx.beginPath();
      ctx.rect(-r * 6, r * LOW - part * r * (LOW + HIGH), r * 12, r * 6);
      ctx.clip();
    }
    return s.since < 0 ? 1 - 0.35 * part : 0.65 * Math.max(0, 1 - s.since / 0.35);
  };

  // The circle on the floor, under the machines
  Renderer.prototype._drawEntranceFloor = function (ctx, game) {
    var s = scene(game), i;
    if (!s || s.out >= 1) return;
    var r = s.e.radius * 2.15 * ease(Math.min(1, s.k * 3)) * (1 + 0.25 * s.out), seen = 1 - s.out;
    ctx.save();
    ctx.translate(s.e.x, s.e.y);
    ctx.scale(1, FLAT);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = seen;
    this._drawSoft(ctx, 'glow', s.color, r * 1.7, 0.9);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, PI2); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, PI2); ctx.stroke();
    for (i = 0; i < 2; i++) { // two broken rings turn against each other
      ctx.save();
      ctx.rotate((i ? -1 : 1) * s.t * (2 + 3 * s.k));
      ctx.setLineDash(i ? [r * 0.1, r * 0.09] : [r * 0.5, r * 0.22]);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = i ? 7 : 3;
      ctx.beginPath(); ctx.arc(0, 0, r * (i ? 0.86 : 1.13), 0, PI2); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  };

  // The column of light, over the darkness
  Renderer.prototype._drawEntranceOver = function (ctx, game) {
    var s = scene(game), i;
    if (!s) return;
    var e = s.e, r = e.radius, fade = U.clamp((IS.BOSS_VIEW.go + IS.BOSS_VIEW.stay - s.t) / 0.3, 0, 1);
    // The rest of the floor is dimmer meanwhile
    ctx.save();
    ctx.globalAlpha = 0.45 * Math.min(1, s.t / 0.3) * fade;
    // Light around him, dark to every edge of the screen, wherever he stands on it
    var size = 2 * Math.max(e.x - this.camX, this.camX + game.viewW - e.x, e.y - this.camY, this.camY + game.viewH - e.y) + 60;
    ctx.drawImage(shade(), e.x - size / 2, e.y - size / 2, size, size);
    ctx.restore();
    if (s.out >= 1) return;
    var open = ease(U.clamp((s.k - 0.12) / 0.4, 0, 1)), wide = r * 1.9 * open * Math.pow(1 - s.out, 2), foot = e.y + r * 1.1, part = built(s);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (wide > 1) {
      ctx.globalAlpha = 0.55 + 0.45 * s.out;
      ctx.drawImage(column(s.color), e.x - wide, foot - TALL, wide * 2, TALL);
      // Sparks run up in it
      for (i = 0; i < 26; i++) {
        var up = (i * 0.618 + s.t * (1.1 + (i % 5) * 0.22)) % 1, side = Math.sin(i * 2.4) * wide * 0.85;
        ctx.globalAlpha = open * (1 - up) * (1 - s.out);
        ctx.fillStyle = i % 3 ? s.color : '#ffffff';
        ctx.fillRect(e.x + side, foot - up * TALL * 0.9, 2.2, 14 + 22 * ((i * 0.37) % 1));
      }
    }
    if (part > 0 && part < 1) { // the edge where he is being put together
      var y = e.y + r * LOW - part * r * (LOW + HIGH);
      ctx.globalAlpha = Math.min(1, part * 8, (1 - part) * 5);
      ctx.save();
      ctx.translate(e.x, y);
      ctx.scale(1, 0.1);
      this._drawSoft(ctx, 'glow', '#ffffff', r * 2.1, 1);
      this._drawSoft(ctx, 'glow', s.color, r * 3, 1);
      ctx.restore();
    }
    if (s.since >= 0) { // whole: one soft flash
      ctx.translate(e.x, e.y);
      ctx.globalAlpha = Math.pow(1 - s.out, 2);
      this._drawSoft(ctx, 'glow', s.color, r * (3.4 + 1.6 * s.out), 0.8);
    }
    ctx.restore();
  };

  // Light across: bright in the middle, soft at the sides; it melts at the top
  var columns = {}, dusk = null;
  function column(color) {
    if (columns[color]) return columns[color];
    var cv = document.createElement('canvas'), c, g;
    cv.width = 128; cv.height = 256;
    c = cv.getContext('2d');
    g = c.createLinearGradient(0, 0, 128, 0);
    [[0, color + '00'], [0.12, color + '66'], [0.2, color + 'ff'], [0.34, color + '88'], [0.5, '#ffffffaa'], [0.66, color + '88'], [0.8, color + 'ff'], [0.88, color + '66'], [1, color + '00']].forEach(function (p) { g.addColorStop(p[0], p[1]); });
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 256);
    c.globalCompositeOperation = 'destination-in';
    g = c.createLinearGradient(0, 0, 0, 256);
    [[0, 0], [0.45, 0.45], [0.9, 1], [1, 0]].forEach(function (p) { g.addColorStop(p[0], 'rgba(0, 0, 0, ' + p[1] + ')'); });
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 256);
    return (columns[color] = cv);
  }

  function shade() {
    if (dusk) return dusk;
    dusk = document.createElement('canvas');
    dusk.width = dusk.height = 128;
    var c = dusk.getContext('2d'), g = c.createRadialGradient(64, 64, 12, 64, 64, 64);
    g.addColorStop(0, 'rgba(0, 0, 0, 0)');
    g.addColorStop(0.45, 'rgba(0, 0, 0, 1)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    return dusk;
  }
})(window.IronSanctuary);
