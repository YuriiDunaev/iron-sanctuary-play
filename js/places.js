// How the remembered places are drawn (specs/memorable-places/): smooth shores of liquid and ice, what lies about in heaps and
// drifts, and the life of their great things. The Forge has its own shore of boulders, see _paintShore in js/renderer.js.
// Everything but the liquid and the life is painted once, into the pieces of the ground.
(function (IS) {
  'use strict';
  var Renderer = IS.Renderer, T = IS.TILES, TS = IS.TILE_SIZE, LANDMARKS = IS.LANDMARKS;

  // floor, wall, core: how bright their pictures are, 0 to 255; they keep the colours they are painted in. [r, g, b]: the common grey
  // masonry cut from the stone of this place
  // ambient: the light where no lamp shines; glow: the light of the liquid, r, g, b
  // pool: how the floor ends at the liquid. soft: so wide the floor goes on under shallow water, tint: its colour there; face: the height
  // of the cut edge of a floor over a gulf, seen below its northern side, faceArt: torn rock that hangs there, a band; rim: strokes along the edge; bank: a painted edge
  // decks: how wide each kind of strip is on the field; wind: dust that blows along the sand
  // liquid: scale of its picture, speed of its two copies, strength of the second, lumps that float in it
  // Holes that are painted whole stand in map.holes; then a place needs no shore. side: the front of the bank
  // shore: strokes from the outside inwards [width, colour, 1 when it fades out from the line]; they are laid before the liquid, so half of each is seen
  // deep: the shade of the bank on the liquid; line: the last thin line
  // ice: the same for a frozen lake, inner: strokes that are seen only on the ice
  // bits: things from a sheet; rows: for each row of the sheet where its things lie, how often, how wide, and how strongly they turn
  var LOOK = IS.PLACE_LOOK = {
    frost_ring: {
      ambient: '#8a97a4', torch: '255, 196, 140', ray: '214, 230, 240', floor: 205, wall: 175, core: 165,
      liquid: { scale: 0.5, slow: 4, fast: 7, shine: 0.5, steam: '#cfe6f4' }, // open water smokes in the frost
      ice: {
        scale: 0.5,
        outer: [[64, 'rgba(226, 240, 250, 0.5)', 1]],
        inner: [[96, 'rgba(206, 234, 248, 0.42)', 1]],
        bank: { art: 'bank', wide: 62, out: 34 }
      },
      bits: [
        { art: 'drifts', cols: 3, rows: 2, kinds: [0, 6], w: 104, at: 'wall', often: 0.42, turn: 0.5, flat: 0.62, alpha: 0.72 },
        { art: 'drifts', cols: 3, rows: 2, kinds: [0, 6], w: 96, at: 'ice', often: 0.2, turn: 0.5, flat: 0.5, alpha: 0.6 }
      ]
    },
    catacombs: {
      ambient: '#8d8780', torch: '255, 176, 104', floor: 200, wall: [205, 184, 156], core: 215,
      bits: [
        { art: 'bits', cols: 4, rows: 3, kinds: [0, 4], w: 34, at: 'wall', often: 0.1, turn: 0, alpha: 1, glow: '#ffb45a' },
        { art: 'bits', cols: 4, rows: 3, kinds: [4, 8], w: 40, at: 'wall', often: 0.13, turn: 0.5, alpha: 0.95 },
        { art: 'bits', cols: 4, rows: 3, kinds: [8, 12], w: 50, at: 'free', often: 0.035, turn: 0.6, alpha: 0.85 }
      ]
    },
    toxic_ruins: {
      ambient: '#8d9389', torch: '255, 186, 116', glow: '20, 24, 16', floor: 205, wall: [176, 184, 160], core: 205, bush: '#4a4f2a',
      liquid: { scale: 0.5, slow: 2, fast: 3, shine: 0.12, bubbles: '#8c8a5e' }, // the water of a bog is as dark as tea
      pool: { edge: 'rough', soft: 24, tint: 'rgba(18, 15, 8, 0.6)', bank: { art: 'bank', wide: 46, out: 30 } },
      decks: { logs: 132 },
      bits: [
        { art: 'bits', cols: 4, rows: 3, kinds: [0, 4], w: 42, at: 'free', often: 0.045, turn: 0.2, alpha: 1 },
        { art: 'bits', cols: 4, rows: 3, kinds: [4, 8], w: 46, at: 'pool', often: 0.3, turn: 0.2, alpha: 1 },
        { art: 'bits', cols: 4, rows: 3, kinds: [8, 12], w: 54, at: 'free', often: 0.05, turn: 0.4, alpha: 1 }
      ]
    },
    obsidian_arena: {
      ambient: '#8f8c94', torch: '255, 176, 110', glow: '8, 6, 12', floor: 215, wall: 175, core: 200, bush: '#3c3a40',
      liquid: { scale: 0.5, slow: 3, fast: -4, shine: 0.35 },
      pool: { edge: 'broken', face: 56, faceArt: 'cliff', inner: [[70, 'rgba(0, 0, 0, 0.45)', 1]], rim: [[5, 'rgba(8, 7, 9, 0.7)'], [1.2, 'rgba(176, 168, 170, 0.32)']] },
      decks: { deck: 132 },
      bits: []
    },
    sunken_crypt: {
      ambient: '#8b9696', torch: '255, 190, 124', glow: '14, 30, 32', floor: 200, wall: 190, core: 185,
      liquid: { scale: 0.62, slow: 3, fast: 4, shine: 0.22 }, // in the dark under a vault water is dark and mirrors little
      pool: { edge: 'straight', soft: 15, tint: 'rgba(10, 26, 26, 0.5)', inner: [[40, 'rgba(0, 0, 0, 0.55)', 1]], bank: { art: 'kerb', wide: 44, out: 31 } },
      bits: [
        { art: 'bits', cols: 4, rows: 3, kinds: [0, 4], w: 38, at: 'wall', often: 0.06, turn: 0.4, alpha: 1 },
        { art: 'bits', cols: 4, rows: 3, kinds: [4, 8], w: 38, at: 'pool', often: 0.2, turn: 0.4, alpha: 1 },
        { art: 'bits', cols: 4, rows: 3, kinds: [8, 12], w: 52, at: 'free', often: 0.04, turn: 0.4, alpha: 0.95 }
      ]
    },
    ash_desert: {
      ambient: '#b8aea0', torch: '255, 190, 118', floor: 215, wall: [238, 200, 150], core: [214, 202, 190], bush: '#7a6a44', wind: '#d8c8a8',
      bits: [
        { art: 'bits', cols: 4, rows: 3, kinds: [0, 4], w: 42, at: 'free', often: 0.022, turn: 3, alpha: 1 },
        { art: 'bits', cols: 4, rows: 3, kinds: [4, 8], w: 40, at: 'free', often: 0.03, turn: 3, alpha: 1 },
        { art: 'bits', cols: 4, rows: 3, kinds: [8, 12], w: 40, at: 'wall', often: 0.16, turn: 0.5, alpha: 1 }
      ]
    },
    storm_spire: {
      ambient: '#8c8f9c', torch: '255, 196, 138', glow: '30, 34, 52', floor: 205, wall: 185, core: 170,
      liquid: { scale: 0.62, slow: 9, fast: 14, shine: 0.3 },
      pool: { edge: 'straight', face: 26, faceShade: 'rgba(8, 8, 12, 0.6)', inner: [[60, 'rgba(4, 5, 12, 0.5)', 1]], rim: [[13, 'rgba(16, 15, 17, 0.95)'], [8, 'rgba(92, 88, 86, 1)'], [5, 'rgba(66, 62, 60, 1)'], [1.6, 'rgba(176, 112, 70, 0.9)']] },
      decks: { deck: 138 },
      bits: []
    },
    blood_cathedral: {
      ambient: '#948c88', torch: '255, 180, 112', floor: 205, wall: 180, core: 165,
      decks: { carpet: 104 },
      bits: [
        { art: 'bits', cols: 4, rows: 3, kinds: [0, 4], w: 38, at: 'wall', often: 0.12, turn: 0, alpha: 1, glow: '#ff9a5a' },
        { art: 'bits', cols: 4, rows: 3, kinds: [4, 8], w: 38, at: 'wall', often: 0.08, turn: 0.6, alpha: 0.95 },
        { art: 'bits', cols: 4, rows: 3, kinds: [8, 12], w: 34, at: 'free', often: 0.03, turn: 2, alpha: 0.95 }
      ]
    },
    clockwork_vault: {
      ambient: '#968f84', torch: '255, 190, 120', floor: 200, wall: 180, core: 165,
      bits: []
    }
  };

  // w, x, y, shade, hot, lamp, sparks as in js/renderer.js. open: another picture of it when its story is over, and where that lies.
  // reach: it is drawn while its middle is so near to the screen: the gear draws its wheels too
  // tall: this part of the picture, from its top, stands before whoever is behind it. rise -1: sparks fall
  Object.assign(LANDMARKS, {
    block: {
      w: 236, x: 0, y: -68, shade: 0.5, color: '#8fe6ff', rgb: '120, 214, 255', hot: [0, -96, 104, 0.3], lamp: [0, -70, 400, 0.72],
      sparks: [0, -52, 150, 7], spark: '#dff6ff', rise: -0.7, tall: 0.62, open: 'open', openAt: { w: 236, x: 0, y: -14, lamp: [0, 0, 250, 0.4] }
    },
    column: { w: 98, x: 0, y: -16, shade: 0.5, tall: 0.5 },
    stump: { w: 92, x: 0, y: -18, shade: 0.5, tall: 0.45 },
    crown: { w: 252, x: 0, y: -20, shade: 0.5, color: '#ff8a2e', rgb: '255, 132, 58', hot: [0, -30, 112, 0.4], lamp: [0, -20, 430, 0.85], sparks: [0, -40, 190, 16] },
    niche: { w: 120, x: 0, y: -1, shade: 0, color: '#ffb45a', rgb: '255, 168, 84', hot: [0, 4, 34, 0.3], lamp: [-4, 30, 150, 0.6], sparks: [0, 0, 1, 0] },
    arco: { w: 120, x: 0, y: -1, shade: 0, color: '#ffb45a', rgb: '255, 168, 84', hot: [8, 4, 34, 0.35], lamp: [-4, 30, 150, 0.6], sparks: [0, 0, 1, 0] },
    tomb: { w: 64, x: 0, y: -10, shade: 0.45, rgb: '255, 176, 96', lamp: [20, 20, 110, 0.45] },
    tree: { w: 272, x: 0, y: -44, shade: 0.35, tall: 0.42, rgb: '226, 232, 210', lamp: [0, 0, 260, 0.3] },
    gun: { w: 244, x: 0, y: -24, shade: 0.5, tall: 0.42, rgb: '255, 214, 176', lamp: [0, 0, 260, 0.35] },
    bowl: { w: 62, x: 0, y: -20, shade: 0.5, tall: 0.5, color: '#c05cff', rgb: '214, 168, 255', hot: [0, -34, 36, 0.5], lamp: [0, 0, 200, 0.6], sparks: [0, -40, 26, 6], spark: '#e6b0ff' },
    king: { w: 250, x: 0, y: -14, shade: 0, tall: 0.3, rgb: '236, 236, 226', lamp: [0, 0, 260, 0.42] },
    pillar: { w: 206, x: 0, y: -2, shade: 0, flat: true },
    hulk: { w: 296, x: 0, y: -14, shade: 0, tall: 0.3 },
    rock_a: { w: 84, x: 0, y: 0, shade: 0.45 },
    rock_b: { w: 92, x: 0, y: 0, shade: 0.45 },
    rock_c: { w: 86, x: 0, y: 0, shade: 0.45 },
    rock_d: { w: 86, x: 0, y: 0, shade: 0.45 },
    coil: { w: 246, x: 0, y: -66, shade: 0.5, tall: 0.55, color: '#8fb4ff', rgb: '206, 220, 255', hot: [0, -150, 92, 0.3], lamp: [0, -40, 360, 0.6], sparks: [0, -150, 150, 8], spark: '#cfe0ff' },
    rod: { w: 92, x: 0, y: -18, shade: 0.5, tall: 0.5, color: '#8fb4ff', rgb: '206, 220, 255', hot: [0, -66, 22, 0.25], lamp: [0, -10, 130, 0.35], sparks: [0, -66, 20, 2], spark: '#cfe0ff' },
    organ: { w: 206, x: 0, y: -24, shade: 0.4, rgb: '255, 168, 110', lamp: [0, 110, 260, 0.6] },
    window_a: { w: 62, x: 0, y: -3, shade: 0, wall: true, color: '#ffe2b4', rgb: '255, 236, 206', hot: [0, 0, 44, 0.22], lamp: [12, 100, 140, 0.5], sparks: [14, 150, 50, 4], spark: '#fff0d0', rise: 0.8 },
    window_b: { w: 61, x: 0, y: -3, shade: 0, wall: true, color: '#ffe2b4', rgb: '255, 236, 206', hot: [0, 0, 44, 0.22], lamp: [12, 100, 140, 0.5], sparks: [14, 150, 50, 4], spark: '#fff0d0', rise: 0.8 },
    bell: { w: 262, x: 0, y: -36, shade: 0.35, tall: 0.3, rgb: '255, 186, 110', lamp: [0, 40, 330, 0.6] },
    gear: { w: 433, x: 0, y: 0, live: true, reach: 360, rgb: '255, 196, 110', lamp: [0, 0, 420, 0.55] },
    wheel: { w: 159, x: 0, y: 0, live: true, rgb: '255, 196, 110', lamp: [0, 0, 150, 0.4] },
    gate: { w: 148, x: 0, y: -12, shade: 0.35, color: '#8fe6ff', rgb: '120, 214, 255', hot: [0, 0, 58, 0.55], lamp: [0, 40, 270, 0.75], sparks: [0, 30, 70, 5], spark: '#e6f8ff', rise: 0.5 }
  });

  // The same number for the same place: pieces must meet, and no seeded random number is spent
  function mix(a, b, n) {
    var h = Math.imul(a * 73 + b * 151 + n * 59 + 11, 2654435761) >>> 0;
    h = Math.imul(h ^ h >>> 15, 2246822519) >>> 0;
    return ((h ^ h >>> 13) >>> 0) / 4294967296;
  }

  // ---- Smooth shores ----
  // The border of a field of tiles as closed lines: corners are rounded and steps become slopes
  // kind: straight: masonry and iron, corners cut off and nothing else; broken: torn stone, angular; rough: soft ground, uneven; else a smooth line
  function shoresOf(map, inside, kind) {
    var from = new Map(), loops = [], key = function (x, y) { return y * 100 + x; };
    var add = function (x, y, x2, y2) { var k = key(x, y); if (!from.has(k)) from.set(k, []); from.get(k).push([x2, y2]); };
    for (var r = 0; r < map.rows; r++) {
      for (var c = 0; c < map.cols; c++) {
        if (!inside(c, r)) continue;
        if (!inside(c, r - 1)) add(c, r, c + 1, r);
        if (!inside(c + 1, r)) add(c + 1, r, c + 1, r + 1);
        if (!inside(c, r + 1)) add(c + 1, r + 1, c, r + 1);
        if (!inside(c - 1, r)) add(c, r + 1, c, r);
      }
    }
    from.forEach(function (ends, k) {
      while (ends.length) {
        var x0 = k % 100, y0 = (k - x0) / 100, line = [[x0, y0]], at = ends.pop();
        while (at[0] !== x0 || at[1] !== y0) {
          line.push(at);
          at = from.get(key(at[0], at[1])).pop();
        }
        loops.push(line);
      }
    });
    if (kind === 'straight' || kind === 'broken') {
      return loops.map(function (line) {
        // From middle to middle of the sides of the tiles: a stair becomes one straight slope
        var pts = line.map(function (p, i) { var q = line[(i + 1) % line.length]; return [(p[0] + q[0]) / 2 * TS, (p[1] + q[1]) / 2 * TS]; });
        if (kind === 'straight') {
          pts = pts.filter(function (p, i) { // points in the middle of a straight side say nothing
            var a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
            return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1;
          });
        } else pts = torn(torn(pts, 0.3), 0.26);
        pts.sharp = true;
        return pts;
      });
    }
    return loops.map(function (line) {
      var n = line.length, pts = line.map(function (p) { return [p[0] + (mix(p[0], p[1], 1) - 0.5) * 0.42, p[1] + (mix(p[0], p[1], 2) - 0.5) * 0.42]; });
      for (var turn = 0; turn < 2; turn++) {
        pts = pts.map(function (p, i) {
          var a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
          return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4];
        });
      }
      pts = pts.map(function (p) { return [p[0] * TS, p[1] * TS]; });
      if (kind !== 'rough') return pts;
      pts = torn(torn(pts, 0.3), 0.3);
      return pts;
    });
  }

  // A point more in the middle of each side, moved across it by a part of its length
  function torn(pts, part) {
    var out = [];
    pts.forEach(function (p, i) {
      var q = pts[(i + 1) % pts.length], off = (mix(Math.round(p[0]), Math.round(p[1]), 41) - 0.5) * 2 * part;
      out.push(p, [(p[0] + q[0]) / 2 - (q[1] - p[1]) * off, (p[1] + q[1]) / 2 + (q[0] - p[0]) * off]);
    });
    out.sharp = pts.sharp;
    return out;
  }

  function pathOf(loops) {
    var path = new Path2D();
    loops.forEach(function (pts) {
      if (pts.sharp) {
        pts.forEach(function (p, k) { if (k) path.lineTo(p[0], p[1]); else path.moveTo(p[0], p[1]); });
        path.closePath();
        return;
      }
      for (var i = 0, n = pts.length; i <= n; i++) {
        var p = pts[i % n], q = pts[(i + 1) % n], x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2;
        if (i) path.quadraticCurveTo(p[0], p[1], x, y);
        else path.moveTo(x, y);
      }
      path.closePath();
    });
    return path;
  }

  // Liquid goes on under a bridge and under a great thing that stands in it; ice also under its holes and under walls beside it
  function isPool(map, c, r) {
    var l;
    return !!map.tiles[r] && (map.tiles[r][c] === T.LAVA || (map.bridges.length > 0 && map.onBridge(c, r)) || (map.decks.length > 0 && !!map.deckAt(c, r)) ||
      (map.landmarks.length > 0 && !!(l = map.landmarkAt(c, r)) && !l.on && (l.round || !!LANDMARKS[l.art].flat)));
  }
  function isIce(map, c, r) {
    var l;
    return !!map.tiles[r] && (map.tiles[r][c] === T.ICE || map.tiles[r][c] === T.LAVA || (!!(l = map.landmarks.length && map.landmarkAt(c, r)) && l.on === 'ice'));
  }

  // Made once; a tile that changed makes them anew
  Renderer.prototype._shores = function (map) {
    var h = 7, s = this.shoreLines;
    for (var r = 0; r < map.rows; r++) for (var c = 0; c < map.cols; c++) {
      var t = map.tiles[r][c];
      if (t === T.LAVA || t === T.ICE) h = (Math.imul(h, 1000003) + r * 100 + c + t * 10000) | 0;
    }
    if (s && s.map === map && s.mark === h) return s;
    var look = LOOK[map.theme.layout], pool = shoresOf(map, function (c, r) { return isPool(map, c, r); }, look && look.pool && look.pool.edge), ice = shoresOf(map, function (c, r) { return isIce(map, c, r); });
    s = this.shoreLines = { map: map, mark: h, pool: pool.length ? pathOf(pool) : null, ice: ice.length ? pathOf(ice) : null, poolLines: pool, iceLines: ice };
    return s;
  };

  function strokes(ctx, path, list) {
    list.forEach(function (s) {
      var n = s[2] ? 9 : 1, colour = s[1];
      if (n > 1) colour = colour.replace(/[\d.]+\)$/, function (a) { return (1 - Math.pow(1 - parseFloat(a), 1 / n)).toFixed(4) + ')'; });
      ctx.strokeStyle = colour;
      for (var i = n; i > 0; i--) {
        ctx.lineWidth = s[0] * i / n;
        ctx.stroke(path);
      }
    });
  }

  // Cut stones of a basin: every side is one straight row, two rows meet in a mitre
  function mitred(ctx, pts, art, bank, k, long, x0, y0, x1, y1) {
    var n = pts.length, ways = pts.map(function (p, i) { var q = pts[(i + 1) % n], far = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / far, (q[1] - p[1]) / far, far]; });
    // Where the rows before and after a corner meet, so far to the inner side
    var corner = function (i, off) {
      var a = ways[(i + n - 1) % n], b = ways[i], turn = 1 + a[0] * b[0] + a[1] * b[1];
      return [pts[i][0] + (-a[1] - b[1]) / turn * off, pts[i][1] + (a[0] + b[0]) / turn * off];
    };
    pts.forEach(function (p, i) {
      var j = (i + 1) % n, w = ways[i], low = bank.wide - bank.out, form = [corner(i, -bank.out), corner(j, -bank.out), corner(j, low), corner(i, low)];
      if (form.every(function (q) { return q[0] < x0; }) || form.every(function (q) { return q[0] > x1; }) || form.every(function (q) { return q[1] < y0; }) || form.every(function (q) { return q[1] > y1; })) return;
      ctx.save();
      ctx.beginPath();
      form.forEach(function (q, m) { if (m) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
      ctx.closePath();
      ctx.clip();
      ctx.translate(p[0], p[1]);
      ctx.rotate(Math.atan2(w[1], w[0]));
      for (var at = -bank.wide - mix(i, n, 91) * long * 0.5; at < w[2] + bank.wide; at += long) ctx.drawImage(art, at, -bank.out, long + 0.5, bank.wide);
      ctx.restore();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)'; // the joint at the corner
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(form[0][0], form[0][1]);
      ctx.lineTo(form[3][0], form[3][1]);
      ctx.stroke();
    });
  }

  // A painted edge, bent along the shore. Its picture is a band that goes on from end to end: the outer side up, the inner side
  // down. wide: its height on the field, out: how much of it lies outside the line
  Renderer.prototype._paintBank = function (ctx, lines, bank, x0, y0, x1, y1) {
    var art = this.placeArt[bank.art], STEP = 5;
    if (!art) return;
    var k = bank.wide / art.height, long = art.width * k;
    (lines || []).forEach(function (pts) {
      if (pts.length < 4) return;
      if (pts.sharp) return mitred(ctx, pts, art, bank, k, long, x0, y0, x1, y1);
      // Points at even distances on the same curve as pathOf
      var fine = [], all = 0, n = pts.length, i, t;
      for (i = 0; i < n; i++) {
        var a = pts[(i + n - 1) % n], p = pts[i], q = pts[(i + 1) % n], sx = (a[0] + p[0]) / 2, sy = (a[1] + p[1]) / 2, ex = (p[0] + q[0]) / 2, ey = (p[1] + q[1]) / 2;
        for (t = 0; t < 1; t += 0.125) fine.push([sx * (1 - t) * (1 - t) + 2 * p[0] * t * (1 - t) + ex * t * t, sy * (1 - t) * (1 - t) + 2 * p[1] * t * (1 - t) + ey * t * t]);
      }
      var far = fine.map(function (p, j) { var b = fine[(j + 1) % fine.length]; return Math.hypot(b[0] - p[0], b[1] - p[1]); });
      far.forEach(function (d) { all += d; });
      var count = Math.round(all / STEP), step = all / count, pace = Math.max(1, Math.round(all / long)) * long / all, spots = [], at = 0, walked = 0;
      for (i = 0; i < count; i++) {
        while (walked + far[at] < i * step && at < fine.length - 1) walked += far[at++];
        var u = fine[at], v = fine[(at + 1) % fine.length], w = far[at] ? (i * step - walked) / far[at] : 0;
        spots.push([u[0] + (v[0] - u[0]) * w, u[1] + (v[1] - u[1]) * w]);
      }
      for (i = 0; i < count; i++) {
        var m = spots[i], b = spots[(i + count - 3) % count], e = spots[(i + 3) % count];
        if (m[0] < x0 - bank.wide || m[0] > x1 + bank.wide || m[1] < y0 - bank.wide || m[1] > y1 + bank.wide) continue;
        var from = i * step * pace / k % art.width, cut = step * pace / k;
        ctx.save();
        ctx.translate(m[0], m[1]);
        ctx.rotate(Math.atan2(e[1] - b[1], e[0] - b[0])); // the field lies to the right of its line: below, when the line goes to the right
        // Each slice a little wider than its place: no gaps on the outer side of a bend
        ctx.drawImage(art, Math.min(from, art.width - cut), 0, cut, art.height, -step * 0.5, -bank.out, step + 0.9, bank.wide);
        ctx.restore();
      }
    });
  };

  Renderer.prototype._fillWith = function (ctx, path, img, scale, dx, dy) {
    ctx.save();
    ctx.clip(path);
    ctx.beginPath();
    ctx.rect(0, 0, IS.MAP_COLS * TS, IS.MAP_ROWS * TS);
    this._moltenFill(ctx, img, scale, dx || 0, dy || 0);
    ctx.restore();
  };

  // Everything of a place that lies on its floor and under its walls
  Renderer.prototype._paintPlace = function (ctx, map, look, x0, y0, x1, y1) {
    var art = this.placeArt, s = this._shores(map);
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (look.ice && art.lake && s.ice) {
      strokes(ctx, s.ice, look.ice.outer);
      this._fillWith(ctx, s.ice, art.lake, look.ice.scale);
      ctx.save();
      ctx.clip(s.ice);
      strokes(ctx, s.ice, look.ice.inner);
      ctx.restore();
      if (look.ice.bank) this._paintBank(ctx, s.iceLines, look.ice.bank, x0, y0, x1, y1);
    }
    // A hole is painted with all its broken edge; its second picture is the form of the liquid in it, and a window
    (map.holes || []).forEach(function (h) {
      var edge = art[h.art], form = art[h.art + '_w'];
      if (!edge || !form) return;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(form, h.x * TS, h.y * TS, h.w * TS, h.w * TS);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(edge, h.x * TS, h.y * TS, h.w * TS, h.w * TS);
    });
    // A floor saved before the place had its holes: its water must not look like ice that carries a tank
    if (look.ice && !look.pool && !(map.holes || []).length && art.flow && s.pool) this._paintPool(ctx, { rim: [[5, 'rgba(226, 240, 250, 0.5)']] }, s, x0, y0, x1, y1);
    if (look.pool && art.flow && s.pool) this._paintPool(ctx, look.pool, s, x0, y0, x1, y1);
    this._paintDecks(ctx, map, look);
    (map.laid || []).forEach(function (l) { this._paintLaid(ctx, l, art[l.art]); }, this);
    ctx.restore();
    this._paintBits(ctx, map, look, x0, y0, x1, y1);
    this._paintSoft(ctx, map);
  };

  // The end of the floor at a liquid, and the window through which the liquid is seen
  Renderer.prototype._paintPool = function (ctx, q, s, x0, y0, x1, y1) {
    if (q.tint) {
      ctx.fillStyle = q.tint;
      ctx.fill(s.pool);
    }
    if (q.soft) this._softWindow(ctx, q, s, x0, y0, x1, y1);
    else {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      ctx.fill(s.pool);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (q.face && this.placeArt[q.faceArt]) this._paintCliff(ctx, s, q, this.placeArt[q.faceArt], x0, x1);
    else if (q.face) { // the cut of the floor: what the same edge, moved down, leaves of the gulf
      var side = new Path2D(), low = [[1, q.faceShade], [0.42, 'rgba(255, 255, 255, 0.07)']], far = 4000;
      low.forEach(function (one) {
        side = new Path2D();
        side.rect(-far, -far, far * 3, far * 3);
        side.addPath(s.pool, new DOMMatrix([1, 0, 0, 1, 0, q.face * one[0]]));
        ctx.save();
        ctx.clip(s.pool);
        ctx.clip(side, 'evenodd');
        ctx.beginPath();
        ctx.rect(x0, y0, x1 - x0, y1 - y0);
        if (one[0] === 1) this._moltenFill(ctx, this.placeArt.floor, 0.3, 0, 0);
        ctx.fillStyle = one[1];
        ctx.fill();
        ctx.restore();
      }, this);
    }
    if (q.inner) { // the shade of the edge on what lies below
      ctx.save();
      ctx.clip(s.pool);
      strokes(ctx, s.pool, q.inner);
      ctx.restore();
    }
    strokes(ctx, s.pool, q.rim || []);
    if (q.bank) this._paintBank(ctx, s.poolLines, q.bank, x0, y0, x1, y1);
  };

  // Shallow at the edge: the floor is still seen there. Its form is made aside and then taken out of the ground
  Renderer.prototype._softWindow = function (ctx, q, s, x0, y0, x1, y1) {
    var k = ctx.getTransform ? ctx.getTransform().a || 1 : 1, w = Math.ceil((x1 - x0) * k), h = Math.ceil((y1 - y0) * k);
    var m = this.poolMask = this.poolMask || document.createElement('canvas'), x = m.getContext('2d');
    if (m.width !== w || m.height !== h) { m.width = w; m.height = h; }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, w, h);
    x.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    x.fillStyle = '#000';
    x.fill(s.pool);
    x.globalCompositeOperation = 'destination-out';
    x.lineJoin = 'round';
    strokes(x, s.pool, [[q.soft * 2, 'rgba(0, 0, 0, 0.9)', 1]]);
    x.globalCompositeOperation = 'source-over';
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(m, x0, y0, x1 - x0, y1 - y0);
    ctx.globalCompositeOperation = 'source-over';
  };

  // Torn rock under the northern side of a gulf: it hangs straight down, as the fronts of the walls do, so it is never turned
  Renderer.prototype._paintCliff = function (ctx, s, q, art, x0, x1) {
    var k = q.face / art.height, step = 4;
    ctx.save();
    ctx.clip(s.pool);
    s.poolLines.forEach(function (pts) {
      pts.forEach(function (p, i) {
        var e = pts[(i + 1) % pts.length]; // the gulf lies to the right of its line: below, when the line goes to the right
        for (var x = Math.max(p[0], Math.floor(x0 / step) * step); x < e[0] && x < x1; x += step) {
          var w = Math.min(step, e[0] - x), y = p[1] + (e[1] - p[1]) * (x + w / 2 - p[0]) / (e[0] - p[0]);
          ctx.drawImage(art, x / k % (art.width - step / k), 0, w / k, art.height, x, y - 3, w + 0.6, q.face);
        }
      });
    });
    ctx.restore();
  };

  // Strips of logs, iron or cloth: the picture laid end to end
  Renderer.prototype._paintDecks = function (ctx, map, look) {
    var gulf = this._shores(map).pool;
    map.decks.forEach(function (d) {
      var art = this.placeArt[d.art], wide = (look.decks || {})[d.art] || 114, over = d.dry ? 0 : 15;
      if (!art) return;
      var long = ((d.across ? d.c1 - d.c0 : d.r1 - d.r0) + 1) * TS + over * 2, one = art.height * wide / art.width;
      ctx.save();
      ctx.translate((d.c0 + d.c1 + 1) / 2 * TS, (d.r0 + d.r1 + 1) / 2 * TS);
      if (!d.dry && gulf) { // its shade lies deep below, never on the ground beside
        ctx.save();
        ctx.translate(-(d.c0 + d.c1 + 1) / 2 * TS, -(d.r0 + d.r1 + 1) / 2 * TS);
        ctx.clip(gulf);
        ctx.translate((d.c0 + d.c1 + 1) / 2 * TS, (d.r0 + d.r1 + 1) / 2 * TS);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
        for (var s = 0; s < 4; s++) {
          if (d.across) ctx.fillRect(-long / 2, -wide / 2 + 6, long, wide + s * 5);
          else ctx.fillRect(-wide / 2, -long / 2, wide + s * 4, long);
        }
        ctx.restore();
      }
      if (d.across) ctx.rotate(-Math.PI / 2);
      for (var at = 0; at < long; at += one) {
        var part = Math.min(one, long - at);
        ctx.drawImage(art, 0, 0, art.width, art.height * part / one, -wide / 2, -long / 2 + at, wide, part + (part === one ? 0.5 : 0));
      }
      if (!d.dry) [-1, 1].forEach(function (end) { // where it lies on the ground: a soft shade, and on iron a sill
        var y = end * long / 2, g = ctx.createLinearGradient(0, y, 0, y + end * 9);
        g.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(-wide / 2 + 4, Math.min(y, y + end * 9), wide - 8, 9);
        if (d.art !== 'deck') return;
        ctx.fillStyle = '#1b1918';
        ctx.fillRect(-wide / 2, y - 5, wide, 10);
        ctx.fillStyle = '#4b4643';
        ctx.fillRect(-wide / 2 + 1, y - 4, wide - 2, 7);
        ctx.fillStyle = 'rgba(190, 176, 164, 0.4)';
        ctx.fillRect(-wide / 2 + 1, y - 4, wide - 2, 1);
        for (var q = -wide / 2 + 9; q < wide / 2 - 4; q += 15) {
          ctx.fillStyle = '#1b1918';
          ctx.fillRect(q - 1.6, y - 1.8, 3.6, 3.6);
          ctx.fillStyle = '#8a817a';
          ctx.fillRect(q - 1.2, y - 1.6, 2, 1.8);
        }
      });
      ctx.restore();
    }, this);
  };

  Renderer.prototype._paintLaid = function (ctx, l, art) {
    if (!art) return;
    var w = l.w * TS, h = w * art.height / art.width;
    ctx.save();
    ctx.translate(l.x * TS, l.y * TS);
    if (l.turn) ctx.rotate(l.turn);
    if (l.flip) ctx.scale(-1, 1);
    if (l.light) { // light that falls on the floor from a window over it: painted on black, only added
      ctx.globalCompositeOperation = 'lighter';
      ctx.transform(1, 0, l.lean, 1, 0, 0);
      var from = 27, far = from + h, n = 4;
      for (var k = 0; k < n; k++) { // its rays in the dust, one for each part of the window
        var x = -w / 2 + w * (k + 0.12) / n, wide = w * 0.76 / n, g = ctx.createLinearGradient(0, -6, 0, far);
        g.addColorStop(0, 'rgba(255, 236, 206, ' + (k % 2 ? 0.2 : 0.14) + ')');
        g.addColorStop(1, 'rgba(255, 236, 206, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x, -6, wide, far);
      }
      ctx.globalAlpha = l.light;
      ctx.drawImage(art, -w / 2, from, w, h);
      ctx.restore();
      return;
    }
    ctx.drawImage(art, -w / 2, -h / 2, w, h);
    ctx.restore();
  };

  // Wooden things, whole or crushed: then three pieces of the same picture lie apart
  Renderer.prototype._paintSoft = function (ctx, map) {
    (map.soft || []).forEach(function (q, n) {
      var art = this.placeArt[q.art];
      if (!art) return;
      var w = q.w * TS, h = w * art.height / art.width, sw = art.width / 3;
      ctx.save();
      ctx.translate(q.x * TS, q.y * TS);
      if (q.flip) ctx.scale(-1, 1);
      ctx.fillStyle = 'rgba(0, 0, 0, ' + (q.broken ? 0.22 : 0.4) + ')';
      ctx.beginPath();
      ctx.ellipse(4, h * 0.34, w * 0.5, h * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!q.broken) ctx.drawImage(art, -w / 2, -h / 2, w, h);
      else for (var k = 0; k < 3; k++) {
        ctx.save();
        ctx.translate((k - 1) * w * 0.36 + (mix(n, k, 31) - 0.5) * 16, (mix(n, k, 32) - 0.5) * 30);
        ctx.rotate((mix(n, k, 33) - 0.5) * 2.4);
        ctx.scale(1, 0.62); // flat on the floor
        ctx.globalAlpha = 0.92;
        ctx.drawImage(art, sw * k, 0, sw, art.height, -w / 6, -h / 2, w / 3, h);
        ctx.restore();
      }
      ctx.restore();
    }, this);
  };

  // Where a heap may lie on this tile: dx, dy point to what it leans on
  var SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  function leansOn(map, c, r, at) {
    for (var k = 0; k < 4; k++) {
      var s = SIDES[k], cc = c + s[0], rr = r + s[1], t = map.getTile(cc, rr), wall = t === T.BRICK || t === T.STEEL;
      if (at === 'wall' ? wall && !map.landmarkAt(cc, rr) : at === 'ice' ? t === T.ICE : at === 'pool' ? t === T.LAVA : true) return s;
    }
    return null;
  }

  Renderer.prototype._paintBits = function (ctx, map, look, x0, y0, x1, y1) {
    var art = this.placeArt, c0 = Math.floor(x0 / TS) - 2, c1 = Math.ceil(x1 / TS) + 2, r0 = Math.floor(y0 / TS) - 2, r1 = Math.ceil(y1 / TS) + 2;
    var eagle = map.eagleTile, portal = map.portalTile;
    (look.bits || []).forEach(function (b, n) {
      var sheet = art[b.art];
      if (!sheet) return;
      var qw = sheet.width / b.cols, qh = sheet.height / b.rows;
      for (var r = Math.max(1, r0); r <= Math.min(map.rows - 2, r1); r++) for (var c = Math.max(1, c0); c <= Math.min(map.cols - 2, c1); c++) {
        var tile = map.tiles[r][c], on = b.at === 'pool' && tile === T.ICE;
        if (tile !== T.FLOOR && !on || mix(c, r, n * 7 + 3) >= b.often || map.onBridge(c, r) || map.deckAt(c, r)) continue;
        if (Math.abs(c - eagle.c) <= 3 && Math.abs(r - eagle.r) <= 3 || Math.abs(c - portal.c) <= 1 && Math.abs(r - portal.r) <= 1) continue;
        var s = leansOn(map, c, r, b.at);
        if (!s || b.flat && s[0]) continue; // a drift lies along, not up
        var kind = b.kinds[0] + Math.floor(mix(c, r, n * 7 + 4) * (b.kinds[1] - b.kinds[0])), size = b.w * (0.72 + 0.5 * mix(c, r, n * 7 + 5));
        // To a wall above its front of 19 dots lies between
        var lean = b.at === 'free' ? 0 : b.at === 'wall' ? (s[1] < 0 ? -2 : 13) : 15, x = (c + 0.5) * TS + s[0] * lean, y = (r + 0.5) * TS + s[1] * lean;
        if (b.at === 'free') { x += (mix(c, r, 91) - 0.5) * 20; y += (mix(c, r, 92) - 0.5) * 20; }
        ctx.save();
        ctx.globalAlpha = b.alpha;
        ctx.translate(x, y);
        ctx.rotate((mix(c, r, n * 7 + 6) - 0.5) * b.turn);
        if (mix(c, r, n * 7 + 8) < 0.5) ctx.scale(-1, 1);
        if (b.flat) ctx.scale(1, b.flat);
        if (b.glow) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.translate(0, size * 0.05);
          this._drawSoft(ctx, 'glow', b.glow, size * 1.15, 0.34);
          ctx.restore();
        }
        ctx.drawImage(sheet, kind % b.cols * qw, Math.floor(kind / b.cols) * qh, qw, qh, -size / 2, -size * qh / qw / 2, size, size * qh / qw);
        ctx.restore();
      }
    }, this);
  };

  // The liquid below the windows, in every frame: two copies of its picture, and what floats in it
  Renderer.prototype._drawLiquid = function (ctx, map, tiles, now, calm, look) {
    var art = this.placeArt, t = calm ? 0 : now, q = look.liquid, side = art.flow.width, far = TS * 0.4;
    if (!tiles.length || !q) return;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.beginPath();
    tiles.forEach(function (l) { ctx.rect(l.x - TS / 2 - far, l.y - TS / 2 - far, TS + far * 2, TS + far * 2); }); // the smooth shore goes a little over the tiles
    map.decks.forEach(function (d) { if (!d.dry) ctx.rect(d.c0 * TS, d.r0 * TS, (d.c1 - d.c0 + 1) * TS, (d.r1 - d.r0 + 1) * TS); });
    (map.holes || []).forEach(function (h) { ctx.rect((h.x + 1) * TS, (h.y + 1) * TS, (h.w - 2) * TS, (h.w - 2) * TS); });
    this._moltenFill(ctx, art.flow, q.scale, t * q.slow % (side * q.scale), Math.sin(t * 0.21) * 5);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = q.shine * (0.85 + 0.15 * Math.sin(t * 0.8));
    this._moltenFill(ctx, art.flow, q.scale * 1.45, -t * q.fast % (side * q.scale * 1.45), 60 + Math.sin(t * 0.3) * 8);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (q.bubbles && !calm) { // gas of the bog: a dome swells, bursts and leaves a ring
      tiles.forEach(function (l) {
        var c = Math.floor(l.x / TS), r = Math.floor(l.y / TS), life = (now * (0.16 + mix(c, r, 52) * 0.1) + mix(c, r, 53)) % 1;
        if (mix(c, r, 51) > 0.3) return;
        var x = l.x + (mix(c, r, 54) - 0.5) * 22, y = l.y + (mix(c, r, 55) - 0.5) * 22, big = 2.5 + mix(c, r, 56) * 4;
        ctx.strokeStyle = q.bubbles;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        if (life < 0.6) {
          ctx.globalAlpha = 0.55;
          ctx.arc(x, y, big * (life / 0.6), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(70, 66, 36, 0.5)';
          ctx.fill();
        } else {
          ctx.globalAlpha = 0.45 * (1 - life) / 0.4;
          ctx.ellipse(x, y, big + (life - 0.6) * 26, (big + (life - 0.6) * 26) * 0.7, 0, 0, Math.PI * 2);
        }
        ctx.stroke();
      });
    }
    ctx.restore();
  };

  // Mist over open water: wide and weak, it rises and goes with the wind
  Renderer.prototype._drawSteam = function (ctx, map, look, now, calm, sees) {
    var q = look.liquid;
    if (!q || !q.steam || calm) return;
    (map.holes || []).forEach(function (h, n) {
      var x = (h.x + h.w / 2) * TS, y = (h.y + h.w / 2) * TS;
      if (!sees({ x: x, y: y }, h.w * TS / 2)) return;
      for (var k = 0; k < 7; k++) {
        var life = (now * (0.07 + k % 3 * 0.014) + k * 0.382 + n * 0.5) % 1, side = ((k * 0.618 + n * 0.27) % 1 - 0.5) * h.w * 0.56;
        ctx.save();
        ctx.translate(x + side * TS + life * 34, y + (k % 3 - 1) * 20 - life * 52);
        ctx.scale(1.7, 0.8);
        this._drawSoft(ctx, 'glow', q.steam, 26 + life * 34, Math.sin(life * Math.PI) * 0.2);
        ctx.restore();
      }
    }, this);
  };

  // ---- Great things ----
  // Whoever drives behind a tall thing is hidden by it: its upper part is drawn once more, over the tanks, a little clear
  Renderer.prototype._drawTall = function (ctx, game, sees) {
    var map = game.map, self = this;
    map.landmarks.forEach(function (l) {
      var look = LANDMARKS[l.art], art = self.placeArt && self.placeArt[l.art], at = self._landmarkSpot(l);
      if (!look.tall || l.open || !art || !sees(at, 260)) return;
      var w = look.w, h = w * art.height / art.width, x = at.x + look.x - w / 2, y = at.y + look.y - h / 2, cut = h * look.tall, low = l.r0 * TS;
      var behind = function (q) { return q && q.hp > 0 && q.y < low + 8 && q.y > y - 10 && q.x > x + w * 0.1 && q.x < x + w * 0.9; };
      var me = behind(game.player);
      if (!me && !game.enemies.some(behind) && !game.turrets.some(behind)) return;
      ctx.save();
      ctx.globalAlpha = 0.62;
      if (l.flip) { ctx.translate(at.x * 2, 0); ctx.scale(-1, 1); x = at.x - look.x - w / 2; }
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(art, 0, 0, art.width, art.height * look.tall, x, y, w, cut);
      ctx.restore();
    });
  };

  // What a great thing shows of its own story, over its picture
  var LIVES = {
    // The warmer the block, the more cracks, and the lamps of the machine inside come on
    block: function (r, ctx, l, game, now) {
      var thaw = (game.wonder && game.wonder.art === 'block' && game.wonder.thaw) || 0, crack = r.placeArt.crack, n = Math.floor(thaw * 5);
      if (l.open) return;
      ctx.save();
      ctx.beginPath(); // only on the two faces of the block
      [[-74, -128], [6, -102], [78, -130], [68, -6], [8, 8], [-64, -6]].forEach(function (p, k) { if (k) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
      ctx.clip();
      for (var i = 0; i < n && crack; i++) { // the middle of each lies at an edge: a whole star would look like a snowflake
        var s = [[-74, -96, 190, 0.3], [78, -40, 210, 2.1], [-50, 0, 200, 4], [60, -128, 230, 5.2]][i];
        if (!s) break;
        ctx.save();
        ctx.translate(s[0], s[1]);
        ctx.scale(0.8, 1);
        ctx.rotate(s[3]);
        ctx.globalAlpha = 0.8;
        ctx.drawImage(crack, -s[2] / 2, -s[2] / 2, s[2], s[2] * crack.height / crack.width);
        ctx.restore();
      }
      ctx.restore();
      if (thaw > 0.2) {
        var on = Math.min(1, thaw * 1.1) * (thaw < 0.7 && Math.sin(now * 23) * Math.sin(now * 7.3) > 0.35 ? 0.25 : 1); // a weak battery
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        [[-44, -70], [-14, -56]].forEach(function (p) {
          ctx.save();
          ctx.translate(p[0], p[1]);
          r._drawSoft(ctx, 'glow', '#ffdf9a', 26, on * 0.9);
          ctx.restore();
        });
        ctx.restore();
      }
    },
    // The gear and the three wheels in mesh with it, each in its pit. 36 teeth drive 12: a wheel turns three times as fast, the other way
    gear: function (r, ctx, l, game) {
      var art = r.placeArt, turn = storyOf(game, 'gear', 'turn'), mid = r._landmarkSpot(l), wheels = game.map.landmarks.filter(function (o) { return o.art === 'wheel'; });
      var spots = wheels.map(function (o) { var q = r._landmarkSpot(o); return { x: q.x - mid.x, y: q.y - mid.y }; });
      [{ x: 0, y: 0, r: 222 }].concat(spots.map(function (q) { return { x: q.x, y: q.y, r: 85 }; })).forEach(function (q) {
        ctx.fillStyle = 'rgba(6, 5, 4, 0.62)'; // the plates below, a hand deeper: a tank drives over them
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
        ctx.fill();
        [[9, 'rgba(0, 0, 0, 0.5)'], [3, 'rgba(150, 112, 62, 0.6)']].forEach(function (e) {
          ctx.lineWidth = e[0];
          ctx.strokeStyle = e[1];
          ctx.stroke();
        });
      });
      var put = function (img, w, x, y, a) {
        if (!img) return;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.drawImage(img, -w / 2, -w / 2, w, w);
        ctx.restore();
      };
      ctx.imageSmoothingEnabled = true;
      put(art.gear, LANDMARKS.gear.w, 0, 0, turn);
      spots.forEach(function (q) {
        var a = Math.atan2(q.y, q.x); // a tooth of the one lies in a gap of the other where they meet
        put(art.wheel, LANDMARKS.wheel.w, q.x, q.y, a + Math.PI - (Math.PI - 36 * (a - turn)) / 12);
      });
    },
    // His eyes follow; they burn when he is struck or shows the way
    king: function (r, ctx, l, game, now) {
      var w = game.wonder;
      if (!w || w.art !== 'king' || w.shut) return;
      var on = Math.min(1, 0.4 + w.glow * 0.6 + (w.shown ? 0.35 : 0)), x = Math.cos(w.look) * 3.4, y = Math.sin(w.look) * 1.5;
      ctx.globalCompositeOperation = 'lighter';
      [[-20, -22], [17.5, -22]].forEach(function (p) {
        ctx.save();
        ctx.translate(p[0] + x, p[1] + y);
        ctx.scale(1, 0.72);
        r._drawSoft(ctx, 'glow', '#ffb850', 11 + w.glow * 9, on * 0.8);
        r._drawSoft(ctx, 'glow', '#fff0c8', 4, on);
        ctx.restore();
      });
    },
    crown: function (r, ctx, l, game, now) {
      var w = game.wonder, high = w && w.art === 'crown' ? w.leap + w.part * 0.35 + (w.step >= 2 ? 0.3 : 0) : 0;
      if (high <= 0.02) return;
      ctx.globalCompositeOperation = 'lighter';
      for (var k = 0; k < 14; k++) {
        var a = k / 14 * Math.PI * 2, up = (0.6 + 0.4 * Math.sin(now * 9 + k * 2.3)) * high;
        ctx.save();
        ctx.translate(Math.cos(a) * 92, -34 + Math.sin(a) * 52 - up * 14);
        ctx.scale(0.62, 1.25);
        r._drawSoft(ctx, 'glow', k % 2 ? '#ff8a2e' : '#ffc25a', 15 + up * 17, Math.min(0.9, 0.35 + up * 0.5));
        ctx.restore();
      }
    },
    anvil: function (r, ctx, l, game) {
      var w = game.wonder;
      if (!w || w.art !== 'anvil' || !(w.ring > 0)) return;
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(24, -104);
      r._drawSoft(ctx, 'glow', '#ffe0a0', 60, w.ring * 0.7);
    },
    // Sparks creep over the crown of the coil, the more the nearer it is to its stroke
    coil: function (r, ctx, l, game, now) {
      var w = game.wonder, on = w && w.art === 'coil' ? Math.max(w.glow, w.hits * 0.14) : 0;
      if (on < 0.05) return;
      ctx.globalCompositeOperation = 'lighter';
      ctx.save();
      ctx.translate(0, -172);
      ctx.scale(1.25, 0.85);
      r._drawSoft(ctx, 'glow', '#9fc0ff', 74, on * 0.5);
      ctx.restore();
      if (game.calm) return;
      ctx.strokeStyle = '#d8e6ff';
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = Math.min(1, on);
      for (var k = 0, beat = Math.floor(now * 16); k < 4; k++) {
        var a = mix(beat, k, 61) * Math.PI * 2;
        ctx.beginPath();
        for (var j = 0; j < 5; j++) {
          var q = a + j * 0.13, f = 1 + (mix(beat + j, k, 62) - 0.5) * 0.24;
          if (j) ctx.lineTo(Math.cos(q) * 62 * f, -172 + Math.sin(q) * 42 * f);
          else ctx.moveTo(Math.cos(q) * 62 * f, -172 + Math.sin(q) * 42 * f);
        }
        ctx.stroke();
      }
    },
    // The shells it still has lie beside the gun
    gun: function (r, ctx, l, game) {
      var w = game.wonder, n = w && w.art === 'gun' ? w.shells : 0;
      [[62, 22], [78, 15], [70, 34], [87, 27]].slice(0, n).forEach(function (p) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.beginPath();
        ctx.ellipse(p[0] + 3, p[1] + 6, 9, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        var g = ctx.createRadialGradient(p[0] - 3, p[1] - 4, 1, p[0], p[1], 9);
        g.addColorStop(0, '#8d8a88');
        g.addColorStop(0.35, '#4a4746');
        g.addColorStop(1, '#171515');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p[0], p[1], 8.5, 0, Math.PI * 2);
        ctx.fill();
      });
    },
    // Green shoots for each part of the task, white blossom when the floor is free
    tree: function (r, ctx, l, game) {
      var w = game.wonder, n = !w || w.art !== 'tree' ? 0 : w.bloom ? 190 : Math.round(w.part * 60);
      TWIGS.slice(0, n).forEach(function (q, k) {
        var x = q[0], y = q[1], big = 1.5 + k % 3 * 0.7;
        ctx.fillStyle = w.bloom && k % 4 ? (k % 3 ? '#f1e6e2' : '#e3bcc0') : '#7f9a4a';
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(x, y, w.bloom && k % 4 ? big + 0.8 : big, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  };

  function storyOf(game, art, key) { return game.wonder && game.wonder.art === art ? game.wonder[key] || 0 : 0; }

  // The bare branches of the dead tree, as lines on its picture
  var BRANCHES = [
    [-60, -128, -80, -133, -92, -146, -103, -166], [-92, -144, -118, -152], [-80, -131, -115, -129], [-62, -136, -72, -150, -77, -165], [-52, -106, -62, -98, -85, -101, -104, -106], [-85, -100, -106, -90], [-60, -98, -69, -82],
    [-38, -152, -48, -160, -62, -164, -75, -172], [-48, -162, -55, -178, -60, -191], [12, -158, 23, -174, 35, -200], [24, -176, 48, -179], [12, -165, 8, -180, 0, -190], [14, -152, 38, -160], [32, -136, 42, -152, 52, -170],
    [50, -134, 62, -158, 80, -172, 92, -190], [66, -164, 69, -185], [62, -146, 78, -148, 98, -156], [78, -148, 84, -162], [38, -109, 56, -108, 70, -118, 78, -130, 103, -132], [70, -116, 84, -108, 102, -110], [36, -111, 34, -124], [82, -132, 99, -144]
  ], TWIGS = [];
  for (var bud = 0; bud < 190; bud++) {
    var line = BRANCHES[bud % BRANCHES.length], part = Math.pow(mix(bud, 3, 71), 0.6) * (line.length / 2 - 1), side = Math.min(line.length / 2 - 2, Math.floor(part)) * 2, on = part - side / 2;
    TWIGS.push([line[side] + (line[side + 2] - line[side]) * on + (mix(bud, 5, 72) - 0.5) * 7, line[side + 1] + (line[side + 3] - line[side + 1]) * on + (mix(bud, 7, 73) - 0.5) * 7]);
  }

  Renderer.prototype._liveLandmark = function (ctx, l, game, now) {
    if (LIVES[l.art] && this.placeArt) LIVES[l.art](this, ctx, l, game, now);
  };

  // What lives on the floor beside the great things: the clock in the floor goes as the clock of the player does
  Renderer.prototype._livePlace = function (ctx, game, now, sees) {
    var self = this;
    (game.map.laid || []).forEach(function (l) {
      var at = { x: l.x * TS, y: l.y * TS };
      if (l.art !== 'dial' || !self.placeArt || !self.placeArt.dial || !sees(at, 140)) return;
      var d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, hand = function (a, long, wide) {
        ctx.save();
        ctx.translate(at.x, at.y);
        ctx.rotate(a);
        [[2, 4, 'rgba(0, 0, 0, 0.5)'], [0, 0, '#b08a4c']].forEach(function (q) {
          ctx.fillStyle = q[2];
          ctx.beginPath();
          ctx.moveTo(q[0] - wide / 2, q[1] + 16);
          ctx.lineTo(q[0] - wide * 0.35, q[1] - long * 0.8);
          ctx.lineTo(q[0], q[1] - long);
          ctx.lineTo(q[0] + wide * 0.35, q[1] - long * 0.8);
          ctx.lineTo(q[0] + wide / 2, q[1] + 16);
          ctx.closePath();
          ctx.fill();
        });
        ctx.fillStyle = 'rgba(40, 24, 6, 0.45)'; // the side away from the light
        ctx.beginPath();
        ctx.moveTo(0, 16);
        ctx.lineTo(0, -long);
        ctx.lineTo(wide * 0.35, -long * 0.8);
        ctx.lineTo(wide / 2, 16);
        ctx.fill();
        ctx.restore();
      };
      hand((d.getHours() % 12 + m / 60) * Math.PI / 6, 56, 11);
      hand(m * Math.PI / 30, 88, 8);
      ctx.fillStyle = '#4a371c';
      ctx.beginPath();
      ctx.arc(at.x, at.y, 9, 0, Math.PI * 2);
      ctx.fill();
    });
  };

  // ---- Over the tanks ----
  var CROWS = [[-80, -142], [-66, -110], [-50, -172], [36, -143], [70, -178], [56, -119]];
  Renderer.prototype._drawOver = function (ctx, game, now, sees) {
    var map = game.map, art = this.placeArt, w = game.wonder, self = this, look = LOOK[map.theme.layout] || {};
    (map.laid || []).forEach(function (l) { // ribs reach over who drives through them
      if (l.over && art[l.art + '_top'] && sees({ x: l.x * TS, y: l.y * TS }, 160)) self._paintLaid(ctx, l, art[l.art + '_top']);
    });
    var mark = w && game._wonderMark && game._wonderMark(), at = mark && this._landmarkSpot(mark);
    if (mark && w.art === 'tree' && art.crows && sees(at, 420)) this._drawCrows(ctx, w, at, now, game.calm);
    if (mark && w.art === 'tree' && w.cloud > 0) {
      for (var k = 0; k < 16; k++) { // spores
        var a = k * 2.4 + now * 0.12, far = 60 + k * 11;
        ctx.save();
        ctx.translate(at.x + Math.cos(a) * far, at.y + Math.sin(a) * far * 0.8);
        this._drawSoft(ctx, 'glow', '#b8ad78', 62, 0.26 * Math.min(1, w.cloud));
        ctx.restore();
      }
    }
    if (w && w.fly) this._drawGreatShell(ctx, w.fly);
    if (look.wind && !game.calm) this._drawWind(ctx, map, look.wind, now, sees);
  };

  Renderer.prototype._drawCrows = function (ctx, w, at, now, calm) {
    var sheet = this.placeArt.crows, qw = sheet.width / 2, qh = sheet.height / 2, out = w.up <= 0 ? 0 : w.up > 7 ? (9 - w.up) / 2 : w.up < 2 ? w.up / 2 : 1;
    out = out * out * (3 - 2 * out);
    CROWS.forEach(function (q, n) {
      var turn = now * (0.8 + n * 0.05) + n * 1.05, far = 150 + n * 17, x = at.x + q[0] * (1 - out) + Math.cos(turn) * far * out, y = at.y + q[1] * (1 - out) + (Math.sin(turn) * far * 0.7 - 40) * out;
      var flies = out > 0.02, cell = flies ? 2 + (!calm && Math.sin(now * 13 + n * 2) > 0 ? 1 : 0) : n % 2, size = flies ? 44 : 30;
      if (flies) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.beginPath();
        ctx.ellipse(x + 14, y + 20 + out * 46, 13, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(flies ? Math.atan2(Math.cos(turn) * 0.7, -Math.sin(turn)) + Math.PI / 2 : (n - 2.5) * 0.3);
      ctx.drawImage(sheet, cell % 2 * qw, Math.floor(cell / 2) * qh, qw, qh, -size / 2, -size * qh / qw / 2, size, size * qh / qw);
      ctx.restore();
    });
  };

  Renderer.prototype._drawGreatShell = function (ctx, f) {
    var t = Math.min(1, f.at / f.time), spot = function (t) { return [f.x0 + (f.x - f.x0) * t, f.y0 + (f.y - f.y0) * t - Math.sin(t * Math.PI) * f.time * 120]; }, p = spot(t), q = spot(Math.max(0, t - 0.04));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(f.x0 + (f.x - f.x0) * t, f.y0 + (f.y - f.y0) * t + 12, 15, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    for (var k = 9; k > 0; k--) {
      var b = spot(Math.max(0, t - k * 0.035));
      ctx.save();
      ctx.translate(b[0], b[1]);
      this._drawSoft(ctx, 'glow', '#8a8078', 9 + k * 1.6, 0.3 * (1 - k / 10));
      ctx.restore();
    }
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(Math.atan2(p[1] - q[1], p[0] - q[0]));
    ctx.fillStyle = '#2b2826';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(214, 196, 176, 0.5)';
    ctx.beginPath();
    ctx.ellipse(2, -3, 9, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Dust close to the ground, across the ripples of the sand
  Renderer.prototype._drawWind = function (ctx, map, colour, now, sees) {
    var W = map.cols * TS, H = map.rows * TS;
    ctx.save();
    ctx.strokeStyle = colour;
    ctx.lineCap = 'round';
    for (var k = 0; k < 90; k++) {
      var pace = 90 + k % 7 * 16, x = (mix(k, 1, 81) * W + now * pace * 0.5) % W, y = (mix(k, 2, 82) * H + now * pace) % H, long = 26 + k % 5 * 9;
      if (!sees({ x: x, y: y }, 60) || map.getTile(Math.floor(x / TS), Math.floor(y / TS)) !== T.FLOOR) continue;
      var gust = Math.sin(now * 0.7 + x * 0.004 + y * 0.003);
      if (gust < 0) continue;
      ctx.globalAlpha = gust * 0.16;
      ctx.lineWidth = 1 + k % 3 * 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + long * 0.34, y + long * 0.4, x + long * 0.45, y + long);
      ctx.stroke();
    }
    ctx.restore();
  };

  // The old machine that came out of the ice; on another floor it is not there, so its pictures are those of the place
  Renderer.prototype._drawMachine = function (ctx, t, now) {
    var hull = this.placeArt && this.placeArt.hull, gun = this.placeArt && this.placeArt.gun;
    if (!hull || !gun) return this._drawTower(ctx, t);
    ctx.save();
    ctx.translate(t.x, t.y);
    this._drawSoft(ctx, 'ring', '#9fe8ff', t.radius + 13, 0.45 + 0.1 * Math.sin(now * 3)); // whose side it is on
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(4, 6, 28, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.imageSmoothingEnabled = true;
    ctx.save();
    ctx.rotate(t.hullAngle || 0);
    ctx.drawImage(hull, -29, -18, 58, 58 * hull.height / hull.width);
    ctx.restore();
    ctx.rotate(t.angle);
    var back = t.muzzleFlash > 0 ? 3 : 0;
    ctx.drawImage(gun, -17 - back, -12.6, 54, 54 * gun.height / gun.width);
    if (t.muzzleFlash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(38, 0);
      this._drawSoft(ctx, 'glow', '#ffd48a', 24, 1);
    }
    if (t.hitFlash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      this._drawSoft(ctx, 'glow', '#ffffff', 30, t.hitFlash * 5);
    }
    ctx.restore();
  };
})(window.IronSanctuary);
