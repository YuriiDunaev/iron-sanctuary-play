window.IronSanctuary = window.IronSanctuary || {};

(function (IS) {
  var say = IS.say;
  var T = IS.TILES;
  var TS = IS.TILE_SIZE;

  function Renderer(canvas, minimapCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false }); // nothing is seen through the field
    this.mmCanvas = minimapCanvas;
    this.mmCtx = minimapCanvas.getContext('2d');
    this.tileSprites = {};
    this.themeName = '';

    // Offscreen Dynamic Colored Lightmap (quarter-res bilinear-smoothed for silky 60 FPS volumetric lighting!)
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = 320;
    this.lightCanvas.height = 180;
    this.lightCtx = this.lightCanvas.getContext('2d');

    // Cached static minimap terrain canvas (redrawn only when map.minimapDirty is true!)
    this.mmTerrainCanvas = document.createElement('canvas');
    this.mmTerrainCanvas.width = minimapCanvas ? minimapCanvas.width : 176;
    this.mmTerrainCanvas.height = minimapCanvas ? minimapCanvas.height : 136;
    this.mmTerrainCtx = this.mmTerrainCanvas.getContext('2d');
    this.mmCachedFloor = -1;

    this.ambientMotes = [];
    for (var i = 0; i < 64; i++) {
      this.ambientMotes.push({
        x: Math.random(),
        y: Math.random(),
        size: 1.4 + Math.random() * 2.5,
        speed: 0.015 + Math.random() * 0.038,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  Renderer.prototype.buildSprites = function (theme) {
    // Pictures of another place that arrive in the middle of a fight change nothing here
    var artKey = theme.name + '#' + IS.Sprites.loadedCount() + (IS.Sprites.place(theme.layout) ? '+' : '');
    if (this.themeName === artKey) return;
    this.themeName = artKey;
    this.mmCachedFloor = -1; // the minimap takes its colours from the same pictures
    if (this.lastTheme !== theme.name) this._dropOldArt(theme.name);
    // Also when the pictures of this place come late: the liquid that stood in for them would keep 3 MB until the browser sweeps.
    // The ground is made anew in this same frame (its key has themeName), so nobody draws them any more
    var old = this.tileSprites;
    Object.keys(old).forEach(function (k) { if (old[k].base) { letGo(old[k].base); letGo(old[k].glow); } });
    this.tileSprites = {};
    this._buildPaintedTiles(theme, WALL_FRONT - 4); // height of a wall's front face
    this._flameStrip('#ff8a2e'); // a boss burns in his last phases: made now, not in the middle of the fight
  };

  // ==================== PAINTED TILES ====================
  // Tiles from painted grey textures in the colours of the biome, at double size for
  // sharp screens. A kind whose picture is still loading is left out.
  var FLOOR_ART = {
    lava_bridges: 'cracked', toxic_ruins: 'cracked', obsidian_arena: 'cracked',
    ash_desert: 'sand', storm_spire: 'metal', clockwork_vault: 'metal', factory: 'metal'
  };
  var LIQUID_BIOMES = { toxic_ruins: 1, frost_ring: 1, sunken_crypt: 1, blood_cathedral: 1, storm_spire: 1 };
  // What is slippery: a thick sheet of ice, or oil that lies flat. side: the edge of the sheet below, wash: a veil over it,
  // rim: cloudy near the edge, line: the edge itself
  var ICE = { side: '#3f6f8f', tint: '#8fdcff', wash: 'rgba(110, 205, 255, 0.24)', rim: 'rgba(226, 246, 255, 0.1)', line: 'rgba(232, 248, 255, 0.8)' };
  var OIL = { tint: '#ffffff', wash: 'rgba(170, 150, 190, 0.07)', rim: 'rgba(8, 4, 6, 0.12)', line: 'rgba(214, 190, 160, 0.34)' };
  var TEX_TILES = 4; // one texture spans this many tiles
  var RES = 2;
  // Sizes in tex_wall_brick (scripts/art/bricks.mjs): height of the front, depth of the edge course
  var WALL_FRONT = 22, WALL_EDGE = 13;
  var SHEET_SIZE = 2048, SHEET_H = 608, SHEET_TILE_H = TS + WALL_FRONT - 4; // the tallest tile is a wall with its front
  var PAGE = 4, PAGES = 48; // blocks on a page; pages
  var VOID = '#060407'; // nothing, outside the map
  var ROCK_DEEP = 6; // so many tiles of rock lie outside the map before it is dark
  // Which bush of tile_bush.png grows in a biome: leaves, thorns, frost, seaweed, mushrooms, torn cable
  var BUSH_KIND = {
    catacombs: 0, blood_cathedral: 0, lava_bridges: 1, ash_desert: 1, obsidian_arena: 1,
    frost_ring: 2, sunken_crypt: 3, toxic_ruins: 4, storm_spire: 5, clockwork_vault: 5, factory: 5, city: 2
  };
  // Turrets that do not stand in the middle of the hull: so far along it
  var TURRET_AT = { scout: -6, sapper: -3.7, sniper: 2.8 };
  // The part that shows the main property of an elite: where it is bolted, and how far its middle
  // stands from that place along the tank. Where the nose has a drill or a shield, it stands on the stern.
  var ELITE_PART = {
    miner: ['rear', 0], vampiric: ['rear', 1], shielded: ['rear', 1], summoner: ['rear', 1], fast: ['rear', -1], fiery: ['rear', 1],
    ring: ['rear', 1], absorb: ['rear', 1], harpoon: ['nose', 3], berserker: ['nose', 0], sniper: ['gun', 0], multishot: ['gun', 0]
  };
  // The mast of a commander (specs/foe-squads/): its foot on the hull from the stern and aside, the lamp above the foot,
  // and how much higher the signs over him stand
  var MAST = { rear: 5, aside: 8, lamp: 29.5, signs: 20 };
  var NOSE_BUSY = { sapper: 1, shieldbearer: 1, kamikaze: 1 };
  // Frames of a flame: px pixels for a unit, n frames in loop seconds, the root so far down the frame
  var FLAME = { w: 72, h: 84, px: 3, n: 28, loop: 1.4, root: 0.8 };
  var DECOR_H = 160; // top band of the sheet: things that lie on the floor of the biome
  // Places of the six things in the picture: x, y, side; then their length on the field
  var THINGS = [[0, 0, 160, 74], [160, 0, 160, 74], [320, 0, 80, 36], [400, 0, 80, 36], [320, 80, 80, 36], [400, 80, 80, 36]];
  var NO_ROW = [];
  // Broken edge of a sheet of ice in one tile; banks as in tracePool. Points [x, y, rim] go round
  // the ice, rim: the shore comes to this point. Shores cross into the next tile at one place.
  function iceEdge(banks, seed) {
    var IN = 4, CUT = 10, out = [];
    for (var q = 0; q < 4; q++) {
      var open = banks & (1 << q), prev = banks & (1 << ((q + 3) % 4)), next = banks & (1 << ((q + 1) % 4));
      // s goes along the side clockwise, d into the tile
      var add = function (s, d, rim) {
        out.push(q === 0 ? [s, d, rim] : q === 1 ? [TS - d, s, rim] : q === 2 ? [TS - s, TS - d, rim] : [d, TS - s, rim]);
      };
      if (open && prev) { add(IN, CUT, true); add(CUT, IN, true); }
      else if (open) add(0, IN, false);
      else if (prev) add(IN, 0, true);
      else if (banks & (16 << q)) { add(0, IN, false); add(IN, 0, true); }
      else add(0, 0, false);
      if (!open) continue;
      var from = prev ? CUT : 0, to = next ? TS - CUT : TS, n = to - from > 22 ? 4 : 3;
      for (var i = 1; i < n; i++) {
        var h = (seed * 5 + q * 3 + i * 4) % 7;
        add(from + (to - from) * (i + (h % 3 - 1) * 0.22) / n, IN - 2.6 + h * 0.95, true);
      }
    }
    return out;
  }

  // Ice has no shore where it goes on under a wall
  function isIce(tile) { return tile === T.ICE || isWall(tile); }
  // Beyond the map a wall goes on
  function isWall(tile) { return tile === T.BRICK || tile === T.STEEL || tile === undefined; }

  function channels(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  // Colour to multiply a texture of average brightness one half by.
  // calm: 0..1, how far the colour moves towards grey, so stone still looks like stone.
  // One of two pictures by the place on the map, without a visible order
  function shapeOf(c, r) {
    var h = Math.imul(c + 1, 374761393) ^ Math.imul(r + 1, 668265263);
    return (Math.imul(h ^ (h >>> 13), 1274126177) >>> 16) & 1;
  }

  function tintFor(hexA, hexB, gain, calm) {
    var a = channels(hexA), b = channels(hexB);
    var v = a.map(function (x, i) { return (x + b[i]) * gain; });
    var grey = v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11;
    v = v.map(function (x) { return x + (grey - x) * calm; });
    // Too bright: dim all channels together, otherwise the hue would shift.
    var over = Math.max(1, Math.max.apply(null, v) / 255);
    return 'rgb(' + v.map(function (x) { return Math.round(x / over); }).join(',') + ')';
  }

  // Shore of one pool tile. banks: 1 top, 2 right, 4 bottom, 8 left - sides that end
  // the pool; 16, 32, 64, 128 - floor only at the corner (top left, top right, bottom
  // right, bottom left), where the shore turns inwards. rimOnly leaves out the sides shared with the next pool tile.
  function tracePool(c, banks, seed, rimOnly) {
    var top = banks & 1, right = banks & 2, bottom = banks & 4, left = banks & 8;
    var inset = 4, R = 13;
    var x0 = left ? inset : 0, x1 = right ? TS - inset : TS;
    var y0 = top ? inset : 0, y1 = bottom ? TS - inset : TS;
    // Inner corners are cut by a small arc that joins the banks of the neighbours
    var cut = function (bit) { return !rimOnly && (banks & bit) ? inset : 0; };
    var tl = top && left ? R : cut(16), tr = top && right ? R : cut(32);
    var br = bottom && right ? R : cut(64), bl = bottom && left ? R : cut(128);
    // A gentle bend, always zero at the ends, so neighbours still meet
    var bend = function (k) { return ((seed * 7 + k * 5) % 7) - 3; };
    var side = function (open, ax, ay, bx, by, nx, ny, k) {
      if (!open) { if (rimOnly) c.moveTo(bx, by); else c.lineTo(bx, by); return; }
      var d = bend(k);
      c.quadraticCurveTo((ax + bx) / 2 + nx * d, (ay + by) / 2 + ny * d, bx, by);
    };
    c.beginPath();
    c.moveTo(x0 + tl, y0);
    side(top, x0 + tl, y0, x1 - tr, y0, 0, 1, 1);
    if (tr) c.quadraticCurveTo(x1, y0, x1, y0 + tr);
    side(right, x1, y0 + tr, x1, y1 - br, 1, 0, 2);
    if (br) c.quadraticCurveTo(x1, y1, x1 - br, y1);
    side(bottom, x1 - br, y1, x0 + bl, y1, 0, 1, 3);
    if (bl) c.quadraticCurveTo(x0, y1, x0, y1 - bl);
    side(left, x0, y1 - bl, x0, y0 + tl, 1, 0, 4);
    if (tl) c.quadraticCurveTo(x0, y0, x0 + tl, y0);
    if (rimOnly) {
      [[16, 0, 0, 1, 1], [32, TS, 0, -1, 1], [64, TS, TS, -1, -1], [128, 0, TS, 1, -1]].forEach(function (k) {
        if (!(banks & k[0])) return;
        c.moveTo(k[1] + k[3] * inset, k[2]);
        c.quadraticCurveTo(k[1] + k[3] * inset, k[2] + k[4] * inset, k[1], k[2] + k[4] * inset);
      });
    }
  }

  // Ground that burns for a while: the same shores as a pool, always hot lava. Or a hole with steam or scarlet fire, one on a tile
  // Pictures made for the colours of the last biome are let go, or they pile up from floor to floor
  Renderer.prototype._dropOldArt = function (name) {
    var self = this;
    this.lastTheme = name;
    ['flames', 'lightCache', 'softCache', 'outCache', 'rankHulls', 'stills'].forEach(function (kind) {
      Object.keys(self[kind] || {}).forEach(function (k) { if (self[kind][k]) letGo(self[kind][k]); });
      self[kind] = {};
    });
    IS.Sprites.dropGlows();
    IS.Sprites.dropFoes();
  };

  Renderer.prototype._hotTile = function (i, j, banks) {
    var key = 'phot_' + i + '_' + j + '_' + banks;
    var hole = this.placeArt && this.placeArt.hot;
    if (hole) key = 'phot_own';
    if (this.tileSprites[key]) return this.tileSprites[key];
    if (hole) return (this.tileSprites[key] = this._paintTile(TS, function (c) {
      var k = TS / Math.max(hole.width, hole.height);
      c.drawImage(hole, (TS - hole.width * k) / 2, (TS - hole.height * k) / 2, hole.width * k, hole.height * k);
    }));
    var img = IS.Sprites.image('tex_lava');
    if (!img) return null;
    var q = img.width / TEX_TILES;
    var seed = i + j * TEX_TILES;
    this.tileSprites[key] = this._paintTile(TS, function (c) {
      c.save();
      tracePool(c, banks, seed, false);
      c.clip();
      c.drawImage(img, i * q, j * q, q, q, 0, 0, TS, TS);
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = '#ff8a3a';
      c.fillRect(0, 0, TS, TS);
      c.restore();
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(20, 6, 4, 0.75)';
      c.lineWidth = 3;
      tracePool(c, banks, seed, true);
      c.stroke();
    });
    return this.tileSprites[key];
  };

  // White steam over a hot hole: bright below, thin above
  Renderer.prototype._drawSteam = function (ctx, hot, now) {
    var seed = (hot.c * 5 + hot.r * 3) % 7;
    ctx.save();
    ctx.translate(hot.x, hot.y);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    this._drawSoft(ctx, 'glow', '#e8f6ff', 24, 0.42 + 0.1 * Math.sin(now * 5 + seed));
    ctx.restore();
    for (var i = 0; i < 3; i++) {
      var t = (now * 0.8 + i / 3 + seed * 0.13) % 1;
      ctx.save();
      ctx.translate(Math.sin(seed * 9 + i * 2 + now) * 5 * t, -t * 26);
      ctx.rotate(seed + i + t);
      ctx.globalAlpha = 0.85 * Math.min(1, t * 5) * (1 - t);
      IS.Sprites.draw(ctx, 'fx_smoke', { fit: 30 * (0.6 + t), color: '#f2fbff' });
      ctx.restore();
    }
    ctx.restore();
  };

  // Two layers of a pool tile: the painted surface with its bank, and the glow that pulses.
  Renderer.prototype._poolTile = function (i, j, banks) {
    var key = 'pool_' + i + '_' + j + '_' + banks;
    if (this.tileSprites[key]) return this.tileSprites[key];
    var art = this.poolArt;
    var q = art.img.width / TEX_TILES;
    var seed = i + j * TEX_TILES;
    var paint = function (c) { c.drawImage(art.img, i * q, j * q, q, q, 0, 0, TS, TS); };
    var base = this._paintTile(TS, function (c) {
      c.save();
      tracePool(c, banks, seed, false);
      c.clip();
      paint(c);
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = art.tint;
      c.fillRect(0, 0, TS, TS);
      c.globalCompositeOperation = 'source-over';
      // The bank throws a soft shadow on the surface: it lies below the floor
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(0, 0, 0, 0.2)';
      for (var w = 18; w >= 6; w -= 4) {
        c.lineWidth = w;
        tracePool(c, banks, seed, true);
        c.stroke();
      }
      c.restore();
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(10, 6, 8, 0.85)';
      c.lineWidth = 5;
      tracePool(c, banks, seed, true);
      c.stroke();
      c.strokeStyle = art.bank;
      c.lineWidth = 2.4;
      tracePool(c, banks, seed, true);
      c.stroke();
    });
    var glow = this._paintTile(TS, function (c) {
      tracePool(c, banks, seed, false);
      c.clip();
      paint(c);
      // Only the brightest parts remain
      c.globalCompositeOperation = 'multiply';
      paint(c);
      paint(c);
      c.fillStyle = art.spark;
      c.fillRect(0, 0, TS, TS);
    });
    this.tileSprites[key] = { base: base, glow: glow };
    return this.tileSprites[key];
  };

  Renderer.prototype._paintTile = function (h, drawFn) {
    return this._makeSizedTile(TS * RES, h * RES, function (c) {
      c.imageSmoothingQuality = 'high';
      c.scale(RES, RES);
      drawFn(c);
    });
  };

  // Floor, bush, steel and rock tiles lie on one common sheet, painted once for a floor: the graphics card draws them
  // in one go. With a picture of its own for every tile it changes the picture hundreds of times
  // in a frame, and that was measured as slower.
  Renderer.prototype._sheetTile = function (h, drawFn) {
    var w = TS * RES, slotH = SHEET_TILE_H * RES, cols = Math.floor(SHEET_SIZE / w);
    if (!this.sheet) {
      this.sheet = document.createElement('canvas');
      this.sheet.width = SHEET_SIZE;
      this.sheet.height = SHEET_H;
      this.sheetCtx = this.sheet.getContext('2d');
    }
    var n = this.sheetUsed++;
    var t = { x: (n % cols) * w, y: DECOR_H + Math.floor(n / cols) * slotH, w: w, h: h * RES };
    var c = this.sheetCtx;
    c.save();
    c.beginPath();
    c.rect(t.x, t.y, w, slotH);
    c.clip();
    c.clearRect(t.x, t.y, w, slotH);
    c.translate(t.x, t.y);
    c.scale(RES, RES);
    c.imageSmoothingQuality = 'high';
    drawFn(c);
    c.restore();
    return t;
  };

  // Blocks of walls and ice are painted in the middle of a fight, whenever a wall is hit. Safari copies a whole picture
  // that is changed after it was used, so they lie on small pages and not on the common sheet: a frame with a new broken
  // brick took 10 to 50 ms
  Renderer.prototype._pageTile = function (h, drawFn) {
    var w = TS * RES, slotH = SHEET_TILE_H * RES, pages = this.pages = this.pages || [], page = pages[pages.length - 1];
    if (!page || page.used === PAGE) {
      if (pages.length === PAGES) this._dropPages(); // only after very many kinds of blocks
      page = { cv: document.createElement('canvas'), used: 0 };
      page.cv.width = w * PAGE;
      page.cv.height = slotH;
      this.pages.push(page);
    }
    var t = { cv: page.cv, x: page.used++ * w, y: 0, w: w, h: h * RES }, c = page.cv.getContext('2d');
    c.save();
    c.beginPath();
    c.rect(t.x, 0, w, slotH);
    c.clip();
    c.translate(t.x, 0);
    c.scale(RES, RES);
    c.imageSmoothingQuality = 'high';
    drawFn(c);
    c.restore();
    return t;
  };

  Renderer.prototype._dropPages = function () {
    (this.pages || []).forEach(function (p) { letGo(p.cv); });
    this.pages = [];
    if (this.wallArt) this.wallArt.tiles.length = 0; // the same lists: a block may be on its way into one
    if (this.iceArt) this.iceArt.tiles.length = 0;
  };

  Renderer.prototype._buildPaintedTiles = function (theme, depth) {
    var self = this;
    this.sheetUsed = 0;
    this._dropPages();
    this.sheetTheme = theme;
    var S = IS.Sprites;
    // Part (i, j) of a texture, drawn into the rectangle and coloured
    var part = function (c, img, i, j, x, y, w, h, color, span) {
      var q = img.width / (span || TEX_TILES);
      c.drawImage(img, i * q, j * q, q, q * (h / w), x, y, w, h);
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
      c.globalCompositeOperation = 'source-over';
    };
    var own = S.place(theme.layout) || {}; // some places have their own pictures
    this.placeArt = own;
    if (this.poolMask) this.poolMask.width = this.poolMask.height = 0; // js/places.js: not every place has shallow water
    // Painted in their own colours, they take only the brightness of the tint of an older place.
    // Ice keeps some of its blue and the marble of the cathedral some of its red: without it, they look green
    // A remembered place (js/places.js) is never dyed: stone stays stone, the colour comes from its fire, water and moss
    var natural = own.floor && IS.PLACE_LOOK && IS.PLACE_LOOK[theme.layout];
    var keeps = !natural && (theme.layout === 'frost_ring' || theme.layout === 'blood_cathedral');
    var calm = function (usual) { return natural ? 1 : own.floor && !theme.light ? (keeps ? Math.max(0.6, usual) : 1) : usual; };
    var even = function (usual, grey) { return natural ? 'rgb(' + (grey.join ? grey : [grey, grey, grey]).join(',') + ')' : usual; };
    var floor = own.floor || S.image('tex_floor_' + (FLOOR_ART[theme.layout] || 'stone'));
    var brick = own.wall || S.image('tex_wall_brick');
    var core = own.core || S.image('tex_wall_core');
    var ice = own.slick || S.image('tex_ice');
    var steel = [own.steel || S.image('tile_steel'), own.steel_2 || S.image('tile_steel_2')];
    var steelSide = own.steel_side || S.image('tile_steel_side');
    var bush = S.image('tile_bush');
    var rock = S.image('tex_rock');
    // A floor of its own is painted dot for dot: the wider it is, the later it repeats
    var span = this.floorSpan = own.floor ? Math.round(own.floor.width / (TS * RES)) : TEX_TILES;
    var each = function (n, fn) {
      for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) fn(i, j);
    };

    if (floor) {
      // A little darker than the shared floors: enemies are seen on it as well as before
      var fTint = even(tintFor(theme.floorA, theme.floorB, theme.floorLight || (calm(0) ? 1.35 : 1.6), calm(0.45)), natural && natural.floor || 190);
      each(span, function (i, j) {
        self.tileSprites['pfloor_' + i + '_' + j] = self._sheetTile(TS, function (c) {
          part(c, floor, i, j, 0, 0, TS, TS, fTint, span);
        });
      });
    }
    this.iceArt = ice ? { img: ice, tiles: [], look: own.slick ? OIL : ICE } : null;

    // Things on the floor, with a soft shadow and a little of the colour of the floor
    var things = own.things || S.image('decor_' + theme.layout);
    this.hasThings = !!things;
    if (things) {
      if (!this.sheet) this._sheetTile(TS, function () {});
      var dc = this.sheetCtx;
      dc.save();
      // The shadows must not reach the floor tiles below
      dc.beginPath();
      dc.rect(0, 0, SHEET_SIZE, DECOR_H);
      dc.clip();
      dc.clearRect(0, 0, SHEET_SIZE, DECOR_H);
      dc.shadowColor = 'rgba(0, 0, 0, 0.8)';
      dc.shadowBlur = 5;
      dc.shadowOffsetY = 1.5;
      dc.drawImage(things, 0, 0);
      dc.shadowColor = 'rgba(0, 0, 0, 0)';
      dc.globalCompositeOperation = 'source-atop';
      dc.globalAlpha = 0.34;
      dc.fillStyle = theme.floorB;
      dc.fillRect(0, 0, SHEET_SIZE, DECOR_H);
      dc.restore();
    }

    this.poolArt = null;
    var pool = S.image(LIQUID_BIOMES[theme.layout] ? 'tex_liquid' : 'tex_lava');
    if (pool) {
      var mid = theme.hazardMid || [190, 55, 15];
      var pinkish = mid[0] > mid[1] && mid[2] > mid[1];
      var toHex = function (v) { return '#' + v.map(function (n) { return ('0' + Math.min(255, Math.round(n)).toString(16)).slice(-2); }).join(''); };
      var baseTint = tintFor(theme.hazardBase || '#3a0c08', toHex(mid), LIQUID_BIOMES[theme.layout] ? 0.85 : 1.1, pinkish ? 0.4 : 0.12);
      this.poolArt = {
        img: pool,
        tint: baseTint,
        // Warm lava may shine; pink and violet are calmed, or they look like neon
        spark: tintFor(theme.hazardSpark || '#ffd04d', '#000000', pinkish ? 0.7 : 1, pinkish ? 0.4 : 0.1),
        bank: tintFor(theme.floorA, theme.floorB, 1.1, 0.5)
      };
    }

    // Every steel block keeps its own edges: it is destroyed block by block.
    var topH = TS - 4;
    var block = function (c, h) {
      c.fillStyle = 'rgba(0, 0, 0, 0.35)';
      c.fillRect(TS - 0.7, 0, 0.7, h);
      c.fillRect(0, 0, TS, 0.7);
      c.fillStyle = 'rgba(255, 240, 220, 0.30)';
      c.fillRect(0, topH - 1.5, TS, 1.5);
      c.fillStyle = 'rgba(0, 0, 0, 0.22)';
      c.fillRect(0, topH, TS, h - topH);
      c.fillStyle = 'rgba(0, 0, 0, 0.6)';
      c.fillRect(0, h - 2, TS, 2);
    };
    // Brick is painted in _wallTile, when a block with such open sides is first seen
    this.wallArt = brick && core ? {
      brick: brick,
      core: core,
      tint: even(tintFor(theme.brickA, theme.brickB, 1.05, calm(0.34)), natural && natural.wall || 190),
      // Stone slabs along the edge: only a touch of the colour of the bricks
      edgeTint: even(tintFor(theme.brickA, theme.brickB, 1.12, calm(0.78)), natural && natural.wall || 190),
      coreTint: even(tintFor(theme.brickA, theme.brickB, 1.12, calm(0.42)), natural && natural.core || 120),
      depth: depth,
      span: own.core ? Math.max(TEX_TILES, Math.round(core.width / (TS * RES))) : TEX_TILES, // as the floor: the wider, the later it repeats
      tiles: []
    } : null;
    if (steel[0] && steel[1] && steelSide) {
      var sTint = even(tintFor(theme.steelA, theme.steelB, 1.5, calm(0.35)), 200);
      steel.forEach(function (top, n) {
        self.tileSprites['psteel_' + n] = self._sheetTile(TS + depth, function (c) {
          var h = TS + depth;
          c.fillStyle = theme.steelA;
          c.fillRect(0, 0, TS, h);
          c.drawImage(top, 0, 0, TS, topH);
          c.drawImage(steelSide, 0, topH, TS, h - topH);
          c.globalCompositeOperation = 'multiply';
          c.fillStyle = sTint;
          c.fillRect(0, 0, TS, h);
          c.globalCompositeOperation = 'source-over';
          block(c, h);
        });
      });
    }
    if (bush) {
      [0, 1].forEach(function (n) {
        self.tileSprites['pbush_' + n] = self._sheetTile(TS, function (c) {
          var q = bush.width / 6;
          c.drawImage(bush, (BUSH_KIND[theme.layout] || 0) * q, n * q, q, q, -1, -1, TS + 2, TS + 2);
          c.globalCompositeOperation = 'source-atop';
          c.globalAlpha = natural ? 0.34 : 0.22;
          c.fillStyle = natural && natural.bush || theme.bushB;
          c.fillRect(0, 0, TS, TS);
        });
      });
    }
    if (rock) {
      var rTint = tintFor(theme.floorA, theme.floorB, 2.1, 0.35);
      each(TEX_TILES, function (i, j) {
        self.tileSprites['prock_' + i + '_' + j] = self._sheetTile(TS, function (c) {
          part(c, rock, i, j, 0, 0, TS, TS, rTint);
        });
      });
    }
  };

  // Rock behind the outer wall goes into the dark, so the world does not end in a void
  Renderer.prototype._drawRock = function (ctx, map, x0, y0, x1, y1) {
    var w = map.cols * TS, h = map.rows * TS, deep = ROCK_DEEP * TS;
    if ((x0 >= 0 && y0 >= 0 && x1 <= w && y1 <= h) || !this.tileSprites.prock_0_0) return;
    var c0 = Math.max(-ROCK_DEEP, Math.floor(x0 / TS)), c1 = Math.min(map.cols + ROCK_DEEP - 1, Math.floor(x1 / TS));
    var r0 = Math.max(-ROCK_DEEP, Math.floor(y0 / TS)), r1 = Math.min(map.rows + ROCK_DEEP - 1, Math.floor(y1 / TS));
    for (var r = r0; r <= r1; r++) for (var c = c0; c <= c1; c++) {
      if (r >= 0 && r < map.rows && c >= 0 && c < map.cols) { c = map.cols - 1; continue; }
      this._putTile(ctx, 'prock_' + (c & 3) + '_' + (r & 3), c * TS, r * TS);
    }
    // One picture for the four sides, dark at its left end: left, right, top, bottom
    var dark = this._softArt('dusk', VOID);
    for (var n = 0; n < 4; n++) {
      if (![x0 < 0, x1 > w, y0 < 0, y1 > h][n]) continue;
      var across = n < 2, len = (across ? h : w) + deep * 2;
      ctx.save();
      if (!across) ctx.transform(0, 1, 1, 0, 0, 0); // x and y change places
      ctx.translate(n % 2 ? (across ? w : h) + deep : -deep, -deep);
      if (n % 2) ctx.scale(-1, 1);
      ctx.drawImage(dark, 0, 0, deep, len);
      ctx.restore();
    }
  };

  // One tile of an ice field. banks: as in tracePool, sides where the ice ends.
  Renderer.prototype._iceTile = function (banks, i, j) {
    var key = (banks * TEX_TILES + i) * TEX_TILES + j;
    if (this.iceArt.tiles[key]) return this.iceArt.tiles[key];
    var img = this.iceArt.img, look = this.iceArt.look, q = img.width / TEX_TILES, seed = i + j * TEX_TILES;
    this.iceArt.tiles[key] = this._pageTile(TS, function (c) {
      var pts = iceEdge(banks, seed);
      var body = function (dy) {
        c.beginPath();
        pts.forEach(function (p, n) { if (n) c.lineTo(p[0], p[1] + dy); else c.moveTo(p[0], p[1] + dy); });
        c.closePath();
      };
      var rim = function (color, w) {
        c.beginPath();
        pts.forEach(function (p, n) {
          if (!p[2]) return;
          var from = pts[(n + pts.length - 1) % pts.length];
          c.moveTo(from[0], from[1]);
          c.lineTo(p[0], p[1]);
        });
        c.strokeStyle = color;
        c.lineWidth = w;
        c.stroke();
      };
      c.save();
      c.beginPath();
      c.rect(0, 0, TS, TS);
      c.clip();
      c.lineCap = c.lineJoin = 'round';
      // The sheet of ice is thick: its side shows below, with a shadow on the floor
      if (look.side) {
        rim('rgba(4, 10, 20, 0.5)', 5);
        body(2.4);
        c.fillStyle = look.side;
        c.fill();
      }
      body(0);
      c.save();
      c.clip();
      c.drawImage(img, i * q, j * q, q, q, 0, 0, TS, TS);
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = look.tint;
      c.fillRect(0, 0, TS, TS);
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = look.wash;
      c.fillRect(0, 0, TS, TS);
      // Cloudy and white near the edge
      for (var w = 22; w >= 4; w -= 3) rim(look.rim, w);
      c.restore();
      rim(look.line, 1.1);
      c.restore();
    });
    return this.iceArt.tiles[key];
  };

  // Things that lie on the floor. Their places depend only on the place on the map and the floor
  // number: the same after a reload and in a Daily Run, and no seeded random number is spent.
  Renderer.prototype._floorThings = function (map) {
    if (this.thingsMap === map) return this.things;
    this.thingsMap = map;
    var list = this.things = [], floor = map.floor || 1;
    var chance = function (c, r, n) {
      var h = Math.imul(c + 1, 374761393) ^ Math.imul(r + 1, 668265263) ^ Math.imul(n + floor * 16, 1442695041);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    for (var r = 0; r < map.rows; r += 4) for (var c = 0; c < map.cols; c += 4) for (var n = 0; n < 2; n++) {
      var roll = chance(c, r, n * 6);
      if (n === 0 ? roll > 0.85 : roll > 0.45) continue;
      var kind = n === 0 && roll < 0.3 ? (roll < 0.15 ? 0 : 1) : 2 + Math.floor(chance(c, r, n * 6 + 1) * 4);
      var half = THINGS[kind][3] / 2;
      var x = (c + 4 * chance(c, r, n * 6 + 2)) * TS, y = (r + 4 * chance(c, r, n * 6 + 3)) * TS;
      list.push({
        kind: kind, x: x, y: y, half: half,
        turn: chance(c, r, n * 6 + 4) * Math.PI * 2, flip: chance(c, r, n * 6 + 5) < 0.5 ? -1 : 1,
        c0: Math.floor((x - half * 0.9) / TS), c1: Math.floor((x + half * 0.9) / TS),
        r0: Math.floor((y - half * 0.9) / TS), r1: Math.floor((y + half * 0.9) / TS)
      });
    }
    return list;
  };

  // Plain floor all around, walls may cover a part: nothing lies on lava, ice or the portal
  Renderer.prototype._thingFits = function (map, t) {
    var open = false, belts = map.belts && map.belts.length;
    var onTrack = function (l) { return l.c === undefined ? t.r0 <= l.r && t.r1 >= l.r : t.c0 <= l.c && t.c1 >= l.c && t.r1 >= l.r0 && t.r0 <= l.r1; };
    if (map.rails && map.rails.some(onTrack)) return false;
    for (var r = t.r0; r <= t.r1; r++) for (var c = t.c0; c <= t.c1; c++) {
      var tile = map.tiles[r] ? map.tiles[r][c] : T.STEEL;
      if (belts && (map.beltAt(c, r) || map.beltAt(c, r - 1) || map.beltAt(c, r + 1))) return false;
      if (tile === T.FLOOR || tile === T.BUSH) open = true;
      else if (tile !== undefined && !isWall(tile)) return false;
    }
    return open;
  };

  Renderer.prototype._drawFloorThings = function (ctx, map, x0, y0, x1, y1) {
    if (!this.hasThings) return;
    var list = this._floorThings(map);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 0.85;
    for (var i = 0; i < list.length; i++) {
      var t = list[i], p = THINGS[t.kind];
      if (t.x + t.half < x0 || t.x - t.half > x1 || t.y + t.half < y0 || t.y - t.half > y1 || !this._thingFits(map, t)) continue;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.turn);
      ctx.scale(t.flip, 1);
      ctx.drawImage(this.sheet, p[0], p[1], p[2], p[2], -t.half, -t.half, t.half * 2, t.half * 2);
      ctx.restore();
    }
    ctx.restore();
  };

  // ---- Belts of the factory (specs/late-floors/) ----
  // The rubber moves over the finished ground; the rails and the stripes beside it stand still, so they are a part of the ground
  var BELT_LONG = TS * TEX_TILES, RAIL = 7, STRIPE = 9;
  Renderer.prototype._drawBelts = function (ctx, map, camX, camY, W, H, now, still) {
    var art = this.placeArt && this.placeArt.belt; // while it loads: plain dark rubber, but the belt carries already
    if (!(map.belts && map.belts.length)) return;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    for (var i = 0; i < map.belts.length; i++) {
      var b = map.belts[i], y = b.r0 * TS + RAIL, h = (b.r1 - b.r0 + 1) * TS - RAIL * 2;
      if (y > camY + H || y + h < camY) continue;
      var x0 = Math.max(b.c0 * TS, camX), x1 = Math.min((b.c1 + 1) * TS, camX + W);
      if (x1 <= x0) continue;
      var way = ((now * IS.BELT_SPEED * b.dir) % BELT_LONG + BELT_LONG) % BELT_LONG;
      var x = Math.floor((x0 - way) / BELT_LONG) * BELT_LONG + way;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y, x1 - x0, h);
      ctx.clip();
      if (!art) {
        ctx.fillStyle = '#2c3036';
        ctx.fillRect(x0, y, x1 - x0, h);
        ctx.fillStyle = '#1d2024';
        for (var rib = x; rib < x1; rib += BELT_LONG / 12) ctx.fillRect(rib, y, 2, h);
      }
      for (; art && x < x1; x += BELT_LONG) ctx.drawImage(art, 0, 0, art.width, art.height, x, y, BELT_LONG, h);
      // Less motion: the rubber stands still, arrows show where it goes
      for (x = Math.ceil(x0 / BELT_LONG - 1) * BELT_LONG + BELT_LONG / 2; still && x < x1 + 12; x += BELT_LONG) {
        ctx.beginPath();
        ctx.moveTo(x - 7 * b.dir, y + h / 2 - 12);
        ctx.lineTo(x + 7 * b.dir, y + h / 2);
        ctx.lineTo(x - 7 * b.dir, y + h / 2 + 12);
        ctx.strokeStyle = 'rgba(214, 178, 72, 0.6)';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  };

  Renderer.prototype._drawBeltSides = function (ctx, map, x0, x1) {
    var art = this.placeArt && this.placeArt.belt_side; // the rail above, the stripe below
    if (!art || !(map.belts && map.belts.length)) return;
    var half = art.height / 2;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    map.belts.forEach(function (b) {
      var top = b.r0 * TS, bottom = (b.r1 + 1) * TS;
      for (var x = b.c0 * TS; x < (b.c1 + 1) * TS; x += BELT_LONG) {
        var long = Math.min(BELT_LONG, (b.c1 + 1) * TS - x), w = art.width * long / BELT_LONG;
        if (x > x1 || x + long < x0) continue;
        ctx.drawImage(art, 0, half, w, half, x, top - STRIPE - 2, long, STRIPE);
        ctx.drawImage(art, 0, half, w, half, x, bottom + 2, long, STRIPE);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(x, bottom, long, 2);
        ctx.drawImage(art, 0, 0, w, half, x, top, long, RAIL);
        ctx.drawImage(art, 0, 0, w, half, x, bottom - RAIL, long, RAIL);
      }
    });
    ctx.restore();
  };

  // ---- The city at dawn (specs/late-floors/) ----
  // Tram tracks lie in the street: a part of the ground, houses and the courtyard cover them
  Renderer.prototype._drawTracks = function (ctx, map) {
    var art = this.placeArt && this.placeArt.rail;
    if (!art || !(map.rails && map.rails.length)) return;
    var high = BELT_LONG * art.height / art.width;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    map.rails.forEach(function (t) {
      var up = t.c !== undefined, from = up ? t.r0 : 1, to = up ? t.r1 : map.cols - 2;
      ctx.save();
      ctx.translate((up ? t.c : from) * TS + (up ? TS / 2 : 0), (up ? from : t.r) * TS + (up ? 0 : TS / 2));
      if (up) ctx.rotate(Math.PI / 2);
      for (var x = 0, end = (to - from + 1) * TS; x < end; x += BELT_LONG) {
        var long = Math.min(BELT_LONG, end - x);
        ctx.drawImage(art, 0, 0, art.width * long / BELT_LONG, art.height, x, -high / 2, long, high);
      }
      ctx.restore();
    });
    ctx.restore();
  };

  // A searchlight on its block: the light turns, its beam lies on the street. Shot down, it stays there broken
  Renderer.prototype._drawTowers = function (ctx, map, time, sees) {
    var art = this.placeArt || {}; // while it loads, the beams are there already: they notice
    if (!(map.towers && map.towers.length)) return;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    for (var i = 0; i < map.towers.length; i++) {
      var t = map.towers[i], at = { x: t.c * TS + TS / 2, y: t.r * TS + TS / 2 - 2 };
      if (!sees(at, IS.BEAM.far)) continue;
      ctx.save();
      ctx.translate(at.x, at.y);
      if (!map.towerLit(t)) {
        if (art.dead) ctx.drawImage(art.dead, -24, -24, 48, 48);
      } else {
        if (art.tower) ctx.drawImage(art.tower, -23, -23, 46, 46);
        ctx.rotate(map.beamAngle(t, time));
        ctx.globalCompositeOperation = 'lighter';
        // It turns red while it holds the tank, and stays red for a moment after the alarm
        var red = Math.max(t.seen || 0, Math.min(1, (t.red || 0) * 2));
        for (var k = 0; k < 2; k++) {
          var beam = this._beamArt(k), far = IS.BEAM.far, wide = far * beam.height / beam.width;
          ctx.globalAlpha = k ? red : 1 - red;
          if (ctx.globalAlpha > 0.01) ctx.drawImage(beam, 8, -wide / 2, far, wide);
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        var w = 34, h = art.light ? w * art.light.height / art.light.width : 0;
        if (h) ctx.drawImage(art.light, -w * 0.45, -h / 2, w, h); // it turns on its plate, not in the middle of the picture
      }
      ctx.restore();
    }
    ctx.restore();
  };

  // A wide soft cone, its point at the left. Its edges and its end fade. 0: calm, 1: red
  Renderer.prototype._beamArt = function (red) {
    this.beamPics = this.beamPics || [];
    if (this.beamPics[red]) return this.beamPics[red];
    var w = 150, half = IS.BEAM.half * 1.25, h = Math.ceil(w * Math.tan(half) * 2) + 2;
    var c = this.beamPics[red] = document.createElement('canvas');
    c.width = w;
    c.height = h;
    var x = c.getContext('2d'), d = x.createImageData(w, h);
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var dy = j - (h - 1) / 2, far = Math.sqrt(i * i + dy * dy) / w, side = Math.abs(Math.atan2(dy, i + 3)) / half, k = (j * w + i) * 4;
      var a = Math.max(0, 1 - side * side) * Math.max(0, 1 - far * far) * Math.min(1, far * 6 + 0.3);
      d.data[k] = 255; d.data[k + 1] = red ? 74 : 226; d.data[k + 2] = red ? 40 : 150;
      d.data[k + 3] = (red ? 165 : 105) * a;
    }
    x.putImageData(d, 0, 0);
    return c;
  };

  // One block of a brick wall as it looks from above and a little from the front: along every
  // open side lies a course of stone slabs, inside are mortar and broken bricks,
  // and the open lower side shows even rows of bricks.
  // open: 1 top, 2 right, 4 bottom, 8 left - no wall there; 16, 32, 64, 128 - no wall only at
  // the corner (top left, top right, bottom right, bottom left).
  // Every kind of block is painted once: in play a block costs one ready picture.
  Renderer.prototype._wallTile = function (open, stage, i, j) {
    // A number as the key: a string put together for every block of every frame is slow
    var self = this, art = this.wallArt, span = art.span;
    var key = ((open * 4 + stage) * span + i) * span + j;
    if (art.tiles[key]) return art.tiles[key];
    var top = open & 1, right = open & 2, bottom = open & 4, left = open & 8;
    var h = bottom ? TS - 4 : TS;              // the top of the wall
    var full = bottom ? TS + art.depth : TS;   // with the front
    var q = art.core.width / span, k = art.brick.width / (TS * TEX_TILES), ci = i, cj = j;
    i %= TEX_TILES; // the front and the edge repeat after four
    j %= TEX_TILES;
    var tinted = function (c, x, y, w, hh, color) {
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = color;
      c.fillRect(x, y, w, hh);
      c.globalCompositeOperation = 'source-over';
    };
    // A piece of the edge course, len long, from its start at (x, y), along a row or a column
    // src: how much of the course to take when it is not len: whole bricks are squeezed a little
    // beside a corner, where a cut one would leave a splinter.
    var edge = function (c, x, y, len, from, column, src) {
      var E = WALL_EDGE, w = column ? E : len, hh = column ? len : E;
      if (column) c.drawImage(art.brick, i * E * k, ((WALL_FRONT + E) * 4 + j * TS + from) * k, E * k, (src || len) * k, x, y, w, hh);
      else c.drawImage(art.brick, (i * TS + from) * k, (WALL_FRONT * 4 + j * E) * k, len * k, E * k, x, y, w, hh);
      tinted(c, x, y, w, hh, art.edgeTint);
    };
    art = this.wallArt;
    art.tiles[key] = this._pageTile(full, function (c) {
      var E = WALL_EDGE;
      c.drawImage(art.core, ci * q, cj * q, q, q * h / TS, 0, 0, TS, h);
      tinted(c, 0, 0, TS, h, art.coreTint);
      // The edge stands a little higher and throws a soft shadow on the middle
      c.fillStyle = 'rgba(0, 0, 0, 0.16)';
      for (var s = 1; s <= 2; s++) {
        var d = E + s * 0.9;
        if (top) c.fillRect(0, 0, TS, d);
        if (bottom) c.fillRect(0, h - d, TS, d);
        if (left) c.fillRect(0, 0, d, h);
        if (right) c.fillRect(TS - d, 0, d, h);
        if (open & 16) c.fillRect(0, 0, d, d);
        if (open & 32) c.fillRect(TS - d, 0, d, d);
        if (open & 64) c.fillRect(TS - d, h - d, d, d);
        if (open & 128) c.fillRect(0, h - d, d, d);
      }
      var y0 = top ? E : 0, y1 = bottom ? h - E : h;
      var side = y1 - y0 > 14 ? TS : 0;
      if (left) edge(c, 0, y0, y1 - y0, 0, true, side);
      if (right) edge(c, TS - E, y0, y1 - y0, 0, true, side);
      if (top) edge(c, 0, 0, TS, 0, false);
      if (bottom) edge(c, 0, h - E, TS, 0, false);
      if (open & 16) edge(c, 0, 0, E, 0, false);
      if (open & 32) edge(c, TS - E, 0, E, TS - E, false);
      if (open & 64) edge(c, TS - E, h - E, E, TS - E, false);
      if (open & 128) edge(c, 0, h - E, E, 0, false);
      // Light comes from the upper left
      c.fillStyle = 'rgba(255, 236, 210, 0.28)';
      if (top) c.fillRect(0, 0, TS, 1);
      if (left) c.fillRect(0, 0, 1, h);
      c.fillStyle = 'rgba(0, 0, 0, 0.45)';
      if (right) c.fillRect(TS - 1.2, 0, 1.2, full);
      if (bottom) {
        c.drawImage(art.brick, i * TS * k, (j % 4) * WALL_FRONT * k, TS * k, WALL_FRONT * k, 0, h, TS, full - h);
        tinted(c, 0, h, TS, full - h, art.tint);
        var g = c.createLinearGradient(0, h, 0, full);
        g.addColorStop(0, 'rgba(6, 2, 4, 0.7)');
        g.addColorStop(0.2, 'rgba(6, 2, 4, 0.24)');
        g.addColorStop(0.65, 'rgba(6, 2, 4, 0.3)');
        g.addColorStop(1, 'rgba(6, 2, 4, 0.72)');
        c.fillStyle = g;
        c.fillRect(0, h, TS, full - h);
        c.fillStyle = 'rgba(0, 0, 0, 0.45)';
        if (right) c.fillRect(TS - 1.2, h, 1.2, full - h);
      }
      if (stage < 3) self._drawBrickDamage(c, stage, i + j * TEX_TILES, full);
    });
    return art.tiles[key];
  };

  // Painted cracks inside one block. power 0..1: from a few cracks to a broken hole.
  // turn 0..1 picks the rotation, so neighbours do not repeat each other.
  Renderer.prototype._drawCracks = function (c, x, y, power, turn, heat) {
    var S = IS.Sprites;
    c.save();
    c.translate(x, y);
    c.rotate(Math.floor(turn * 4) * Math.PI / 2);
    if (heat) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      this._drawSoft(c, 'glow', '#ff7a2e', 19, heat);
      c.restore();
    }
    if (power > 0.5) S.draw(c, 'fx_crack_2', { fit: 26 + power * 7 });
    S.draw(c, 'fx_crack_1', { fit: 34 });
    c.restore();
  };

  // A damaged brick block. stage 2: cracked, 1: nearly broken.
  Renderer.prototype._drawBrickDamage = function (c, stage, seed, h) {
    var v = Math.sin((seed + 1) * 12.9898 + 7 * 78.233) * 43758.5453;
    this._drawCracks(c, TS / 2, TS / 2 - 1, stage === 1 ? 1 : 0.4, v - Math.floor(v));
    if (stage === 1) {
      // Nearly gone: the whole block is darker, so three stages differ at a glance
      c.fillStyle = 'rgba(0, 0, 0, 0.28)';
      c.fillRect(0, 0, TS, h);
    }
  };

  Renderer.prototype._putTile = function (ctx, name, x, y) {
    var t = this.tileSprites[name];
    if (t) this._drawTile(ctx, this.sheet, t.x, t.y, t.w, t.h, x, y, t.h / RES);
  };

  // Tiles must meet exactly on the pixels of the screen. With a screen scale of 125 or 150 % an
  // edge between two pixels would let the dark ground through as a line.
  Renderer.prototype._snap = function (v, cam) {
    var dpr = this.dpr || 1;
    return Math.round((v - cam) * dpr) / dpr + cam;
  };

  // One tile of a picture, TS wide and h high
  Renderer.prototype._drawTile = function (ctx, img, sx, sy, sw, sh, x, y, h) {
    var x0 = this._snap(x, this.camX || 0), y0 = this._snap(y, this.camY || 0);
    ctx.drawImage(img, sx, sy, sw, sh, x0, y0, this._snap(x + TS, this.camX || 0) - x0, this._snap(y + h, this.camY || 0) - y0);
  };

  Renderer.prototype._makeSizedTile = function (w, h, drawFn) {
    var off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    drawFn(off.getContext('2d'), w, h);
    return off;
  };

  Renderer.prototype.render = function (game) {
    var ctx = this.ctx;
    var dpr = game.dpr || 1;
    var W = game.viewW || this.canvas.width;
    var H = game.viewH || this.canvas.height;
    var map = game.map;
    this.buildSprites(map.theme);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    // Rock-solid crisp camera
    var jolt = IS.MOMENTS.shakePx * game.shake * game.shake; // only the picture: aiming does not move
    var camX = Math.round(game.camX + jolt * Math.sin(game.time * 71));
    var camY = Math.round(game.camY + jolt * Math.sin(game.time * 89 + 1));
    this.signs = (map.theme.light && map.theme.light.signs) || 1;
    this.dpr = dpr;
    this.viewW = W;
    this.viewH = H;
    this.camX = camX;
    this.camY = camY;
    var now = game.time + (game.waitClock || 0);
    this.now = now;

    ctx.save();
    ctx.translate(-camX, -camY);

    var ground = this._drawGround(ctx, game, camX, camY, W, H);
    var bushTiles = ground.bushes, lavaTiles = ground.lava.concat(ground.hot);
    // What is out of sight is not drawn. m: how far the picture reaches from its middle
    var sees = function (o, m) { return o.x > camX - m && o.x < camX + W + m && o.y > camY - m && o.y < camY + H + m; };

    this._drawBelts(ctx, map, camX, camY, W, H, game.calm ? 0 : game.time, game.calm);
    this._drawTowers(ctx, map, game.beamTime(), sees);
    if (!(this.placeArt && this.placeArt.flow)) for (var li = 0; li < ground.lava.length; li++) this._drawLavaGlow(ctx, ground.lava[li], now, map.theme);
    for (var hi = 0; hi < ground.hot.length; hi++) {
      var hot = ground.hot[hi];
      if (hot.steam) { this._drawSteam(ctx, hot, now); continue; }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(hot.x, hot.y);
      this._drawSoft(ctx, 'glow', hot.flare ? '#ff2348' : '#ff6a1c', 26, 0.45 + 0.08 * Math.sin(now * 2.5 + hot.c + hot.r));
      if (hot.flare) ctx.translate(0, 6); // out of the middle of its ring
      else ctx.translate(((hot.c * 5 + hot.r) % 3 - 1) * 8, 8);
      this._drawFlame(ctx, hot.flare ? '#ff3d5e' : '#ff9436', now + hot.c * 0.37 + hot.r * 0.53, 0.8);
      ctx.restore();
    }
    this._drawLandmarks(ctx, game, now, sees);
    if (game.lava) this._drawSea(ctx, game.lava, camX, camY, W, H, now);
    // The portal is larger than its tile, so it goes over the finished floor
    for (var pi = 0; pi < ground.portals.length; pi++) {
      // Closed, it means something only to the Eagle on his way: after a boss it opens where he fell
      var opened = map.portalOpen || !!game.lava;
      if (opened || game.floorMode === 'escort') this._drawPortalTile(ctx, ground.portals[pi].x, ground.portals[pi].y, now, opened);
    }

    // 2. Tread Marks, Cooling Hot Magma Scorch Craters & Spinning Brass Shell Casings!
    for (var i = 0; i < game.decals.length; i++) {
      var d = game.decals[i];
      if (!sees(d, 90)) continue;
      ctx.save();
      var lifeRatio = Math.min(1, d.life / d.maxLife);
      if (d.kind === 'scorch') {
        ctx.translate(d.x, d.y);
        ctx.save();
        ctx.rotate((d.x * 7 + d.y * 13) % 6.28);
        ctx.globalAlpha = Math.min(1, lifeRatio * d.alpha * 2);
        IS.Sprites.draw(ctx, 'fx_crater', { fit: d.radius * 2.2 });
        ctx.restore();
        // The middle stays hot during the first third of its life
        if (lifeRatio > 0.65) {
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'lighter';
          this._drawSoft(ctx, 'glow', '#ff6e26', d.radius * 0.9, (lifeRatio - 0.65) / 0.35 * 0.6);
        }
      } else {
        ctx.globalAlpha = Math.min(1, lifeRatio * d.alpha * 1.9);
        ctx.translate(d.x, d.y);
        ctx.rotate(d.angle);
        ctx.drawImage(this._softArt('tread', '#050303'), -4, -16.5, 8, 33);
        // The prints of unique tracks burn for a moment
        if (d.ghost && lifeRatio > 0.8) {
          ctx.globalAlpha = (lifeRatio - 0.8) * 4.5;
          ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(this._softArt('tread', '#8b4dff'), -4, -21, 8, 42);
        }
      }
      ctx.restore();
    }

    // Spinning ejected brass shell casings with bounce height shadow!
    for (i = 0; i < (game.casings || []).length; i++) {
      var cs = game.casings[i];
      ctx.save();
      ctx.globalAlpha = Math.min(1, cs.life / 1.5);
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(cs.x - 2, cs.y - 1, 5, 2.5);
      // Brass casing body raised by cs.z
      ctx.translate(cs.x, cs.y - cs.z);
      ctx.rotate(cs.angle);
      ctx.drawImage(this._softArt('casing', '#d9a23a'), -3.2, -1.6, 6.4, 3.2);
      ctx.restore();
    }

    // 2B. Escort Mode: rails to the portal and the cart, under the Eagle
    if (game.floorMode === 'escort') this._drawEscortTrack(ctx, map);

    // 2C. Holes in the side walls where raids came through
    for (i = 0; i < game.breaches.length; i++) {
      var hole = game.breaches[i];
      ctx.save();
      ctx.translate(hole.x + (hole.side === 'left' ? -TS : TS), hole.y);
      if (hole.side === 'right') ctx.scale(-1, 1);
      IS.Sprites.draw(ctx, 'raid_breach', {});
      ctx.restore();
    }

    // 3. Sacred Eagle Relic (gothic gold)
    this._drawEagle(ctx, game, now);

    // 4. Torches / Braziers
    for (i = 0; i < map.torches.length; i++) {
      var tc = map.torches[i];
      if (game.inLava(tc) || tc.x < camX - 40 || tc.x > camX + W + 40 || tc.y < camY - 40 || tc.y > camY + H + 40) continue;
      this._drawTorch(ctx, tc.x, tc.y, IS.PLACE_LOOK && IS.PLACE_LOOK[map.theme.layout] && tc.color === map.theme.torchColor ? '#ff9a44' : tc.color, now + i * 1.7); // fire is fire
    }

    // 5. Treasure Chests & Dark Altars
    for (i = 0; i < game.chests.length; i++) {
      if (sees(game.chests[i], 50)) this._drawChest(ctx, game.chests[i], now);
    }
    var hasSiegeLock = game.player && game.player.hasPerk && game.player.hasPerk('commander', 'siege_tactician');
    for (i = 0; i < game.barricades.length; i++) {
      ctx.save();
      ctx.translate(game.barricades[i].x, game.barricades[i].y);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(-60, -4, 126, 28);
      IS.Sprites.draw(ctx, 'prop_barricade', {});
      ctx.globalCompositeOperation = 'lighter'; // as bright as the walls around
      ctx.globalAlpha = 0.45;
      IS.Sprites.draw(ctx, 'prop_barricade', {});
      ctx.restore();
    }
    this._drawAltarWork(ctx, game, now);
    for (i = 0; i < game.altars.length; i++) {
      if (!sees(game.altars[i], 80)) continue;
      if (game.altars[i].role === 'hq') this._drawHq(ctx, game.altars[i], now);
      else this._drawAltar(ctx, game.altars[i], now, game._hasAltarRole && game._hasAltarRole('shield'));
      if (hasSiegeLock) this._drawSiegeTargetReticle(ctx, game.altars[i].x, game.altars[i].y, 29, now);
    }

    // 5B. Biome Magma Surge Warnings, Floor Mode Zones (Escort Track & Forge Circles), Interactive Props & Cursed Chest!
    for (i = 0; i < (game.hotWarnings || []).length; i++) {
      var hw = game.hotWarnings[i];
      ctx.save();
      ctx.translate(hw.c * TS + TS / 2, hw.r * TS + TS / 2);
      ctx.fillStyle = 'rgba(255, 80, 25, ' + (0.18 + 0.08 * Math.sin(now * 9)) + ')';
      ctx.fillRect(-TS / 2 + 1, -TS / 2 + 1, TS - 2, TS - 2);
      ctx.save();
      ctx.rotate(((hw.c * 5 + hw.r * 3) % 4) * Math.PI / 2);
      IS.Sprites.draw(ctx, 'fx_crack_1', { fit: 37, tint: '#ff9a3c', glow: '#ff5a14' });
      ctx.restore();
      ctx.globalCompositeOperation = 'lighter';
      this._drawSoft(ctx, 'glow', '#ff6a1c', 28, 0.6 + 0.25 * Math.sin(now * 9));
      ctx.restore();
    }

    // Forges Mode: Glowing Runic Capture Circles!
    for (i = 0; i < (game.forgeZones || []).length; i++) {
      var fz = game.forgeZones[i];
      ctx.save();
      var colF = fz.captured ? '#6eff80' : '#ff9c38';
      ctx.save();
      ctx.translate(fz.x, fz.y);
      var lit = fz.captured && game.turrets.some(function (t) { return t.forge && t.x === fz.x && t.y === fz.y; });
      if (!fz.captured) this._drawRuneCircle(ctx, fz.radius, colF, now, 1, fz.progress / 100);
      IS.Sprites.draw(ctx, lit ? 'prop_forge_lit' : 'prop_forge', {});
      if (lit) {
        ctx.globalCompositeOperation = 'lighter';
        this._drawSoft(ctx, 'glow', '#ff7a1c', 62 + 4 * Math.sin(now * 5), 0.6);
      }
      ctx.restore();
      ctx.restore();
    }

    if (game.hq && game.hq.fallen && sees(game.hq, 100)) {
      ctx.save();
      ctx.translate(game.hq.x, game.hq.y);
      IS.Sprites.draw(ctx, 'prop_hq_broken', {});
      ctx.restore();
    }

    // The cage of the prisoner. Its circle fills while the tank opens the lock
    if (game.cage && sees(game.cage, 100)) {
      ctx.save();
      ctx.translate(game.cage.x, game.cage.y);
      if (!game.cage.open && !game.cage.shut) this._drawRuneCircle(ctx, IS.TASKS.rescue.radius, '#ffd85e', now, 1, game.cage.progress / 100);
      IS.Sprites.draw(ctx, game.cage.open ? 'prop_cage_open' : 'prop_cage', {});
      ctx.restore();
    }

    // Interactive Map Props (Explosive Barrels, Neutral Capturable Turrets, Tesla Pylons!)
    for (i = 0; i < (game.props || []).length; i++) {
      if (sees(game.props[i], 60)) this._drawProp(ctx, game.props[i], now);
    }

    // Special Event: Cursed Chest on Map!
    if (game.activeEvent && game.activeEvent.kind === 'cursed_chest') {
      var cc = game.activeEvent;
      ctx.save();
      ctx.translate(cc.x, cc.y);
      ctx.fillStyle = 'rgba(255, 40, 70, ' + (0.28 + 0.08 * Math.sin(now * 3)) + ')';
      ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fill();
      this._drawPaintedProp(ctx, 'prop_chest_cursed', 14, false, '#ff4268');
      ctx.font = '800 11px "Fira Sans", "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff85a2';
      ctx.fillText(cc.activated ? say('Продержитесь {n} с', { n: Math.ceil(cc.timer) }) : say('Проклятый сундук'), 0, -18);
      ctx.restore();
    }

    // Acid puddles and walls under current (boss trophies)
    // The poison and the fire of a boss look the same with a red edge
    this._drawSpillBeds(ctx, game);
    var pools = game.puddles.concat(game.spills.filter(function (q) { return q.look === 'poison'; }));
    for (i = 0; i < pools.length; i++) {
      var pud = pools[i], fade = Math.min(1, pud.life, (pud.maxLife - pud.life) * 4);
      ctx.save();
      ctx.translate(pud.x, pud.y);
      ctx.rotate((pud.x * 7 + pud.y * 13) % 6.28);
      ctx.scale(1, 0.86);
      this._drawSoft(ctx, 'glow', '#1d3a08', pud.radius * 1.15, 0.85 * fade);
      this._drawSoft(ctx, 'glow', '#7ed321', pud.radius * 0.95, (0.5 + 0.08 * Math.sin(now * 3 + pud.x)) * fade);
      for (var bub = 0; bub < 3; bub++) {
        var bt = (now * 0.7 + bub * 0.37 + pud.x * 0.013) % 1, ba = bub * 2.1 + pud.y;
        ctx.globalAlpha = (1 - bt) * 0.7 * fade;
        ctx.strokeStyle = '#d9ff8a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(Math.cos(ba) * pud.radius * 0.45, Math.sin(ba) * pud.radius * 0.45, 1.5 + bt * 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Burning places of fire pots
    var flames = game.fires.concat(game.spills.filter(function (q) { return q.look === 'fire'; }));
    for (i = 0; i < flames.length; i++) {
      var fire = flames[i], left = Math.min(1, fire.life, (fire.maxLife - fire.life) * 6);
      ctx.save();
      ctx.translate(fire.x, fire.y);
      this._drawSoft(ctx, 'glow', '#5a1a06', fire.radius * 1.15, 0.8 * left);
      ctx.globalCompositeOperation = 'lighter';
      this._drawSoft(ctx, 'glow', '#ff7a26', fire.radius * (fire.strip ? 1.5 : 1), (0.42 + 0.06 * Math.sin(now * 5 + fire.x)) * left);
      for (var tongue = 0; tongue < 7; tongue++) {
        var ta = tongue * 2.4 + fire.y, tr = fire.radius * (tongue ? 0.35 + 0.3 * ((tongue * 7) % 3) / 2 : 0), tt = (now * 1.1 + tongue * 0.31) % 1;
        ctx.globalAlpha = Math.sin(tt * Math.PI) * 0.85 * left;
        ctx.save();
        ctx.translate(Math.cos(ta) * tr, Math.sin(ta) * tr - tt * 12);
        ctx.rotate(ta + tt);
        IS.Sprites.draw(ctx, 'shot_flame', { fit: fire.radius * (0.55 + 0.3 * tt) * (fire.strip ? 1.5 : 1) });
        ctx.restore();
      }
      ctx.restore();
    }
    this._drawCards(ctx, game, now);
    for (i = 0; i < game.coilWalls.length; i++) {
      var cw = game.coilWalls[i], cwx = (cw.c + 0.5) * TS, cwy = (cw.r + 0.5) * TS;
      if (map.getTile(cw.c, cw.r) !== T.BRICK && map.getTile(cw.c, cw.r) !== T.STEEL) continue;
      ctx.save();
      ctx.translate(cwx, cwy);
      ctx.globalCompositeOperation = 'lighter';
      this._drawSoft(ctx, 'glow', '#3f9dff', TS * 0.8, 0.4 + 0.1 * Math.sin(now * 3 + cw.c * 2 + cw.r));
      ctx.restore();
    }

    // 6. Mines (Mortar danger telegraphs moved ABOVE Lightmap for 100% crisp readability!)
    for (i = 0; i < game.mines.length; i++) {
      var m = game.mines[i];
      ctx.save();
      ctx.translate(m.x, m.y);
      IS.Sprites.draw(ctx, 'mine', { glow: m.fromPlayer ? '#ff9d2e' : '#ff3636' });
      this._drawSoft(ctx, 'glow', m.fromPlayer ? '#ff9d2e' : '#ff3a24', 21, 0.4 + 0.25 * Math.sin(now * 4));
      ctx.restore();
    }

    // 7. Loot Drops on Ground (with light beams)
    for (i = 0; i < game.lootDrops.length; i++) {
      if (sees(game.lootDrops[i], 130)) this._drawLootDrop(ctx, game.lootDrops[i], now, game.player, game.floorWaits());
    }

    // 8. Sentry Turrets, Medic Heal Beams & Enemy Tanks
    for (i = 0; i < game.turrets.length; i++) {
      if (sees(game.turrets[i], 90)) this._drawTurret(ctx, game.turrets[i], now);
    }
    for (i = 0; i < game.enemies.length; i++) {
      var me = game.enemies[i];
      if (me.isMedic && me.healBeamTarget && me.healBeamTarget.hp > 0) {
        this._drawBeam(ctx, me.x, me.y, me.healBeamTarget.x, me.healBeamTarget.y, '#5cff8a', 5, 0.65 + 0.12 * Math.sin(now * 4), true);
      }
    }
    // Archon Tesla Power Conduit Beam linking Boss to active Tesla Pylon!
    if (game.activeBoss && game.activeBoss.hp > 0 && game.activeBoss.linkedPylon) {
      var lp = game.activeBoss.linkedPylon;
      var paused = game.ui.isModalOpen();
      this._drawBeam(ctx, lp.x, lp.y, game.activeBoss.x, game.activeBoss.y, '#4fb4ff', 6, 0.5 + 0.12 * Math.sin(now * 4));
      this._drawBolt(ctx, lp.x, lp.y, game.activeBoss.x, game.activeBoss.y, '#8fd8ff', 3.5, 0.9, paused);
    }
    // Bosses last: nobody of the escort stands over them
    this._drawEntranceFloor(ctx, game, now);
    var ranks = game.enemies.filter(function (en) { return en.tier !== 'boss'; })
      .concat(game.enemies.filter(function (en) { return en.tier === 'boss'; }));
    for (i = 0; i < ranks.length; i++) {
      if (!sees(ranks[i], ranks[i].tier === 'boss' ? 240 : 110)) continue; // a boss has tall parts, smoke and a way to come
      this._drawEnemyTank(ctx, ranks[i], now, game.freezeTimer > 0, ranks[i].tier === 'boss' ? game.bossEntrance(ranks[i]) : 1);
      if (hasSiegeLock && ranks[i].tier === 'boss' && game.bossEntrance(ranks[i]) === 1) {
        this._drawSiegeTargetReticle(ctx, ranks[i].x, ranks[i].y, ranks[i].radius + 14, now);
      }
      if (ranks[i].markedTimer > 0) {
        this._drawSiegeTargetReticle(ctx, ranks[i].x, ranks[i].y, ranks[i].radius + 18, now * 1.9);
      }
    }
    // Harpoons in the enemies they carry or hold
    for (i = 0; i < game.pins.length; i++) {
      var pin = game.pins[i];
      ctx.save();
      ctx.translate(pin.en.x - Math.cos(pin.angle) * pin.en.radius * 0.7, pin.en.y - Math.sin(pin.angle) * pin.en.radius * 0.7);
      ctx.rotate(pin.angle);
      IS.Sprites.draw(ctx, 'shot_harpoon', { fit: pin.size * 5.6 });
      ctx.restore();
    }
    if (game.player.beam) this._drawPlayerBeam(ctx, game.player, now);
    // Ice drills stuck in enemies tremble and go deeper with every bite
    for (i = 0; i < game.drills.length; i++) {
      var dr = game.drills[i], deep = dr.en.radius * (0.55 + 0.1 * dr.left) + Math.sin(now * 11) * 1.2;
      ctx.save();
      ctx.translate(dr.en.x - Math.cos(dr.angle) * deep, dr.en.y - Math.sin(dr.angle) * deep);
      ctx.rotate(dr.angle);
      IS.Sprites.draw(ctx, 'shot_drill', { fit: dr.size * 4 });
      ctx.restore();
    }

    // 9. Player Tank
    if (game.player.hp > 0) {
      this._drawKillRow(ctx, game, now);
      this._drawPlayerTank(ctx, game.player, now);
    }
    if (this._drawTall && map.landmarks.length) this._drawTall(ctx, game, sees);
    if (this.placeArt && this._drawOver) this._drawOver(ctx, game, now, sees);
    if (this.placeArt && IS.PLACE_LOOK && IS.PLACE_LOOK[map.theme.layout]) this._drawSteam(ctx, map, IS.PLACE_LOOK[map.theme.layout], now, game.calm, sees);

    // The smoke of the ram, where the enemies look for the tank
    var fog = game.player.smoke;
    for (i = 0; fog && i < 7; i++) {
      var turn = i * 2.4 + now * 0.25, wide = i ? 24 + (i % 3) * 7 : 0;
      ctx.save();
      ctx.translate(fog.x + Math.cos(turn) * wide, fog.y + Math.sin(turn) * wide);
      ctx.rotate(i + now * 0.2);
      ctx.globalAlpha = 0.6 * Math.min(1, fog.left / 0.9, (3 - fog.left) * 5);
      IS.Sprites.draw(ctx, 'fx_smoke', { fit: 62 + (3 - fog.left) * 8, color: '#c9c4ba' });
      ctx.restore();
    }

    // 9B. Explosions: under the shells, so an enemy shell is never hidden by fire
    for (i = 0; i < (game.blasts || []).length; i++) this._drawBlast(ctx, game.blasts[i]);

    // 10. Projectiles, Railgun Beam Flashes & Lightning Arcs
    for (i = 0; i < (game.beamFlashes ? game.beamFlashes.length : 0); i++) {
      var bf = game.beamFlashes[i];
      var bAlpha = Math.max(0, bf.life / bf.maxLife);
      this._drawBeam(ctx, bf.x1, bf.y1, bf.x2, bf.y2, bf.color, (bf.width || 5) * (0.5 + bAlpha * 0.9), bAlpha, true);
    }
    for (i = 0; i < game.fireJumps.length; i++) this._drawFireJump(ctx, game.fireJumps[i]);
    for (i = 0; i < game.projectiles.length; i++) {
      if (game.projectiles[i].fromPlayer) this._drawProjectile(ctx, game.projectiles[i], now); // the enemy's: _drawSigns
    }
    for (i = 0; i < game.lightningArcs.length; i++) {
      var arc = game.lightningArcs[i];
      this._drawBolt(ctx, arc.x1, arc.y1, arc.x2, arc.y2, arc.color || '#7fd4ff', 4, arc.life / arc.maxLife, game.ui.isModalOpen());
    }

    // 11. Bushes overlay (so tanks hide under foliage)
    ctx.save();
    ctx.globalAlpha = 0.86;
    for (i = 0; i < bushTiles.length; i++) {
      this._putTile(ctx, 'pbush_' + bushTiles[i].shape, bushTiles[i].x, bushTiles[i].y);
    }
    ctx.restore();

    // 12. HD-2D Additive Bloom Layer (Volumetric Headlights, Explosion Shock Rings, Lava/Torch Underglow & Glowing Particles!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 12A. Player Tank Volumetric Twin Headlight Cone!
    if (game.player && game.player.hp > 0) {
      var pl = game.player;
      ctx.save();
      ctx.translate(pl.x, pl.y);
      ctx.rotate(pl.hullAngle);
      ctx.drawImage(this._headlightArt(), 12, -62, 163, 124);
      ctx.restore();
    }

    // 12B. Subtle Lava / Acid / Hellfire Underglow Bloom
    var lavaGlow = this._lightArt('rgba(255, 180, 90');
    ctx.globalAlpha = 0.08;
    for (i = 0; i < lavaTiles.length; i++) {
      if (!lavaTiles[i].steam && !lavaTiles[i].flare) ctx.drawImage(lavaGlow, lavaTiles[i].x - 48, lavaTiles[i].y - 48, 96, 96);
    }
    ctx.globalAlpha = 1;

    // 12C. Expanding Additive Explosion Shock Rings!
    for (i = 0; i < (game.shockRings || []).length; i++) {
      var sr = game.shockRings[i];
      var sProg = 1 - sr.life / sr.maxLife;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(sr.x, sr.y);
      this._drawSoft(ctx, 'ring', sr.color, 8 + sProg * sr.maxRadius, (sr.life / sr.maxLife) * 0.8);
      ctx.restore();
    }

    // 12D. Luminous Sparks & Particles
    ctx.save();
    for (i = 0; i < game.particles.length; i++) {
      var p = game.particles[i];
      var spark = p.size * (0.6 + 0.9 * p.life / p.maxLife);
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.drawImage(this._softArt('glow', p.color), p.x - spark, p.y - spark, spark * 2, spark * 2);
    }
    ctx.restore();
    ctx.restore();

    ctx.restore(); // End world camera transform before screen-space Lightmap!

    // 13. TRUE HD-2D DYNAMIC COLORED LIGHTMAP (multiply pass — real colored lights illuminate 2.5D walls & tanks!)
    this._applyDynamicLightmap(ctx, game, W, H, camX, camY, lavaTiles, now);

    // 14. Volumetric Diagonal God-Rays + Biome Ambient Particles + Diorama Framing
    if (!game.pace.level) this._drawGodRays(ctx, W, H, map.theme, now);
    this._drawAmbientMotes(ctx, W, H, map.theme, now);

    var goal = game.getFloorGoal();
    // 15. CRISP UNLIT WORLD UI LAYER (above Lightmap: Enemy Projectiles, Mortar Telegraphs, HP Bars, Elite Names, Build Preview & Damage Numbers!)
    ctx.save();
    ctx.translate(-camX, -camY);

    this._drawEntranceOver(ctx, game, now);
    this._drawSpillEdges(ctx, game);
    this._drawSigns(ctx, game);

    // 15A. Mortar Telegraphs (razor-sharp above darkness!)
    for (i = 0; i < game.enemies.length; i++) {
      if (game.enemies[i].trickOn) this._drawTrick(ctx, game.enemies[i], game.player, now);
      if (game.enemies[i].strikeOn) this._drawStrike(ctx, game, game.enemies[i]);
      if (game.enemies[i].move) this._drawBossMove(ctx, game.enemies[i], now);
    }
    for (i = 0; i < game.mortars.length; i++) {
      var ms = game.mortars[i];
      var prog = 1 - ms.delay / ms.maxDelay;
      ctx.save();
      ctx.translate(ms.x, ms.y);
      this._drawDisc(ctx, 0, 0, 0, ms.radius, prog, true, ms.fromPlayer ? '255, 176, 50' : null);
      // Shadow of the falling shell
      ctx.fillStyle = 'rgba(0, 0, 0, ' + (0.15 + 0.4 * prog) + ')';
      ctx.beginPath();
      ctx.ellipse(0, 0, 4 + 7 * prog, 3 + 4.5 * prog, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(-ms.x, -ms.y);
      var dropY = ms.y - (1 - prog) * 180;
      ctx.translate(ms.x, dropY);
      ctx.rotate(Math.PI / 2);
      IS.Sprites.draw(ctx, 'shot_heavy', { fit: 26, glow: ms.fromPlayer ? '#ffb84d' : '#ff4136' });
      ctx.restore();
    }

    // 15B. Crisp Enemy HP Bars & Elite Names (never darkened by Lightmap!)
    for (i = 0; i < game.enemies.length; i++) {
      var en = game.enemies[i];
      if (!en || en.hp <= 0 || en.tier === 'boss' || (game.goalView && game.goalView.boss) || !sees(en, 90)) continue; // no names in the entrance
      if (en.hp < en.maxHp || en.tier !== 'normal') {
        var barW = en.tier === 'normal' ? 30 : 42, top = this._signTop(en);
        var barColor = en.tier === 'unique' ? '#ffaa2b' : (en.tier === 'champion' ? '#5aa9ff' : '#e63c3c');
        this._drawHpBar(ctx, en.x - barW / 2, top - 12, barW, 4, en.hp / en.maxHp, barColor);
        if (en.tier !== 'normal') {
          var word = IS.Icons.plain(en.mainWord());
          ctx.font = '700 12px "Fira Sans", "Trebuchet MS", sans-serif';
          ctx.textAlign = 'center';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#000';
          ctx.strokeText(word, en.x, top - 17);
          ctx.fillStyle = barColor;
          ctx.fillText(word, en.x, top - 17);
        }
      }
    }

    // 15C. Build Mode Placement Grid Ghost Preview!
    if (game.buildMode && !IS.Touch.on) {
      this._drawBuildPreview(ctx, game);
    }

    this._drawGoalLight(ctx, goal, now);
    this._drawGoalMark(ctx, goal, now);

    // 15D. Floating Damage / Reaction Texts
    ctx.textAlign = 'center';
    for (i = 0; i < game.floatingTexts.length; i++) {
      var ft = game.floatingTexts[i];
      ctx.save();
      ctx.globalAlpha = Math.min(1, ft.life / 0.35);
      ctx.font = '800 ' + ft.size + 'px "Fira Sans", "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#000';
      ctx.fillText(ft.text, ft.x + 1.2, ft.y + 1.2);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
    ctx.restore();

    // 16. Arrows at the edge of the screen: the goal, the Eagle under attack, an event
    if (!game.goalView) this._drawEdgeIndicators(ctx, game, goal, W, H, camX, camY, now);

    // 17. Custom Animated Gothic HD Crosshair!
    if (game.running && !game.goalView && !game.ui.isModalOpen()) {
      this._drawCrosshair(ctx, game, now);
    }

    // 18. The minimap: often enough for dots that crawl, and not at all while a phone hides it
    this.mmWait = (this.mmWait || 0) - 1;
    if (this.mmWait <= 0 && !(IS.Touch.on && !document.body.classList.contains('map-open'))) {
      this.mmWait = 4;
      this._drawMinimap(game, goal);
    }
  };

  // ==================== THE GROUND IN PIECES (specs/steady-frames/) ====================
  // Rock, floor, pools, walls and their shadows hardly ever change. They are painted into pieces of
  // PIECE x PIECE tiles, and a frame only puts the pieces in their places. A piece is painted again
  // when the mark made of its tiles changes.
  var PIECE = 6, SPARE_PIECES = 6;
  Renderer.prototype._drawGround = function (ctx, game, camX, camY, W, H) {
    var map = game.map, dpr = this.dpr, size = PIECE * TS, g = this.ground;
    var yard = this._yardArt(game);
    var key = this.themeName + '|' + dpr + '|' + game.barricades.length + '|' + (yard ? yard.src : '') + '|' +
      (IS.Sprites.image('fx_lamp') && !map.eagleOverridePos ? game.getBaseUpgradeLevel('beacon') : 0);
    if (!g || g.map !== map || g.key !== key) {
      var free = g ? g.free : [];
      if (g) g.pieces.forEach(function (p) { free.push(p.cv); });
      if (g && g.dpr !== dpr) free = free.filter(letGo);
      g = this.ground = { map: map, key: key, dpr: dpr, pieces: new Map(), free: free, camX: camX, camY: camY, frame: 0 };
    }
    var i0 = Math.floor(camX / size), i1 = Math.floor((camX + W) / size), j0 = Math.floor(camY / size), j1 = Math.floor((camY + H) / size);
    var out = { bushes: [], lava: [], under: [], hot: [], portals: [] }, i, j, p;
    // As many pieces as the screen can show, and a few more: a turn back does not paint them again
    g.most = (Math.ceil(W / size) + 1) * (Math.ceil(H / size) + 1) + SPARE_PIECES;
    g.view = [i0, i1, j0, j1];
    g.frame++;

    var seen = [];
    for (j = j0; j <= j1; j++) for (i = i0; i <= i1; i++) {
      if (game.lava && j * size > game.lava.y + 8) continue; // all of it is under the lava
      p = this._piece(game, i, j);
      p.seen = g.frame;
      seen.push(p);
      for (var kind in out) for (var n = 0; n < p[kind].length; n++) out[kind].push(p[kind][n]);
    }
    if (this.placeArt && this.placeArt.flow) {
      var wet = out.lava.concat(out.under), placeLook = IS.PLACE_LOOK && IS.PLACE_LOOK[map.theme.layout];
      if (placeLook) this._drawLiquid(ctx, map, wet, this.now, game.calm, placeLook);
      else this._drawMolten(ctx, wet, this.now, game.calm);
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Each up to where the next begins: where two lie over each other, a half-clear shadow over living lava would be dark twice
    for (n = 0; n < seen.length; n++) {
      var px = Math.round((seen[n].i * size - camX) * dpr), py = Math.round((seen[n].j * size - camY) * dpr);
      var pw = Math.round(((seen[n].i + 1) * size - camX) * dpr) - px, ph = Math.round(((seen[n].j + 1) * size - camY) * dpr) - py;
      ctx.drawImage(seen[n].cv, 0, 0, pw, ph, px, py, pw, ph);
    }
    ctx.restore();

    // One piece ahead of the camera, so that a whole row does not have to be painted in one frame.
    // Only when the row is near: painted too early, it would push out pieces that are still needed
    var dx = camX - g.camX, dy = camY - g.camY;
    g.camX = camX;
    g.camY = camY;
    var ahead = [];
    var soon = size / 3;
    if (dx > 0 ? (i1 + 1) * size - camX - W < soon : dx < 0 && camX - i0 * size < soon) for (j = j0; j <= j1; j++) ahead.push([dx > 0 ? i1 + 1 : i0 - 1, j]);
    if (dy > 0 ? (j1 + 1) * size - camY - H < soon : dy < 0 && camY - j0 * size < soon) for (i = i0; i <= i1; i++) ahead.push([i, dy > 0 ? j1 + 1 : j0 - 1]);
    // The camera flies to the boss or to the goal: its way is known, and it is fast, so two pieces at a time
    var fast = game.goalView && !this.onStage, at;
    for (var t = 1; fast && t <= 8 && ahead.length < SPARE_PIECES; t++) {
      at = game.viewAfter(t / 30);
      for (j = Math.floor(at.y / size); j <= Math.floor((at.y + H) / size); j++) for (i = Math.floor(at.x / size); i <= Math.floor((at.x + W) / size); i++) {
        if ((i < i0 || i > i1 || j < j0 || j > j1) && !ahead.some(function (a) { return a[0] === i && a[1] === j; })) ahead.push([i, j]);
      }
    }
    var left = fast ? 2 : 1;
    for (i = 0; i < ahead.length && i < SPARE_PIECES && left; i++) {
      p = g.pieces.get(ahead[i][0] * 1000 + ahead[i][1]);
      if (p) { p.seen = g.frame; continue; }
      this._piece(game, ahead[i][0], ahead[i][1]);
      left--;
    }
    while (g.free.length && g.free.length + g.pieces.size > g.most) letGo(g.free.pop());
    while (g.pieces.size > g.most) letGo(this._oldPiece(g)); // the screen has become smaller
    return out;
  };

  // The paving of the yard. The Eagle on his way to the portal has none
  Renderer.prototype._yardArt = function (game) {
    var level = game.getBaseUpgradeLevel ? game.getBaseUpgradeLevel('walls') : 0;
    return level > 0 && !game.map.eagleOverridePos ? IS.Sprites.yard(level) : null;
  };

  // Its ring lies around the Eagle, its slabs on the tiles: five across, from the upper wall to the lower one
  Renderer.prototype._drawYard = function (ctx, game) {
    var art = this._yardArt(game), at = game.map.eagleTile;
    if (!art) return;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(art, (at.c - 2) * TS, (at.r - 2) * TS, 5 * TS, 4 * TS);
    ctx.restore();
  };

  // The lamps of the Beacon stand in the floor on the border of its repair, the first one straight above the Eagle.
  // Not in a wall or under its front, not in lava, a pool of fire, a bush or a portal. The Eagle on his way has none
  Renderer.prototype._beaconLamps = function (map, level) {
    var n = IS.BEACON.lamps[level] || 0, at = map.getEagleWorldPos(), out = [];
    if (map.eagleOverridePos) return out;
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2 - Math.PI / 2, x = at.x + Math.cos(a) * IS.BEACON.reach, y = at.y + Math.sin(a) * IS.BEACON.reach;
      var tile = function (dx, dy) { return (map.tiles[Math.floor((y + dy) / TS)] || NO_ROW)[Math.floor((x + dx) / TS)]; };
      var here = tile(0, 0);
      if ((here === T.FLOOR || here === T.ICE) && !isWall(tile(-8, -26)) && !isWall(tile(8, -26)) && !isWall(tile(-8, 7)) && !isWall(tile(8, 7))) out.push({ x: x, y: y });
    }
    return out;
  };

  // The light of the lamps: a little more on a higher level, much more while the tank is being repaired
  Renderer.prototype._drawBeaconLight = function (ctx, game, level, now) {
    var at = game.map.getEagleWorldPos(), self = this;
    this.beaconOn = (this.beaconOn || 0) + ((game.beaconMends() ? 1 : 0) - (this.beaconOn || 0)) * 0.08;
    var on = this.beaconOn * (0.85 + 0.15 * Math.sin(now * 5));
    ctx.save();
    ctx.translate(at.x, at.y);
    this._drawSoft(ctx, 'ring', '#ffc45a', IS.BEACON.reach / 0.93, 0.08 + 0.04 * level + 0.35 * on);
    ctx.restore();
    this._beaconLamps(game.map, level).forEach(function (l, i) {
      ctx.save();
      ctx.translate(l.x, l.y);
      self._drawSoft(ctx, 'glow', '#ffb648', 17 + 10 * on, 0.34 + 0.05 * level + 0.06 * Math.sin(now * 2 + i) + 0.4 * on);
      ctx.restore();
    });
  };

  // Braziers on the corners of the wall: [column, row] from the Eagle. A broken corner holds none
  Renderer.prototype._yardFires = function (map, level) {
    if (level < 2 || map.eagleOverridePos) return [];
    return [[-2, 1], [2, 1]].concat(level >= 3 ? [[-2, -2], [2, -2]] : []).filter(function (p) {
      return isWall((map.tiles[map.eagleTile.r + p[1]] || NO_ROW)[map.eagleTile.c + p[0]]);
    });
  };

  // The memory of a canvas is let go at once, not when the browser finds the time
  function letGo(cv) { cv.width = cv.height = 0; }

  // A number made of everything that the look of a piece depends on
  Renderer.prototype._pieceMark = function (map, i, j) {
    var h = 7;
    for (var r = j * PIECE - 2; r < (j + 1) * PIECE + 2; r++) {
      var row = map.tiles[r];
      if (!row) continue;
      for (var c = i * PIECE - 2; c < (i + 1) * PIECE + 2; c++) {
        var t = row[c];
        if (t === undefined) continue;
        if (t === T.BRICK) t = 100 + brickStage(map, c, r);
        else if (t === T.STEEL) t = 200 + Math.round(map.tileHp[r][c] * 4);
        h = (Math.imul(h, 1000003) + t) | 0;
      }
    }
    // A chain reaches from post to post, farther than the rows above: a broken post takes it from this piece too
    (map.posts || []).forEach(function (q) {
      if (q.c >= i * PIECE - 2 && q.c < (i + 1) * PIECE + 2 && q.r >= j * PIECE - 6 && q.r < (j + 1) * PIECE + 6) {
        h = (Math.imul(h, 1000003) + (map.tiles[q.r][q.c] === T.STEEL ? 1 : 0)) | 0;
      }
    });
    (map.soft || []).forEach(function (q, n) { if (q.broken) h = (Math.imul(h, 1000003) + n + 50) | 0; });
    (map.landmarks || []).forEach(function (l, n) { if (l.open) h = (Math.imul(h, 1000003) + n + 1) | 0; });
    return h;
  };

  function brickStage(map, c, r) {
    var left = map.tileHp[r][c] / Math.max(1, map.tileMaxHp[r][c]);
    return left > 0.66 ? 3 : (left > 0.33 ? 2 : 1);
  }

  // No room for one more: the piece that was off the screen longest gives its canvas
  Renderer.prototype._oldPiece = function (g) {
    var v = g.view, old = null, oldKey;
    if (g.pieces.size < g.most) return null;
    g.pieces.forEach(function (p, key) {
      if (p.i >= v[0] && p.i <= v[1] && p.j >= v[2] && p.j <= v[3] || old && old.seen <= p.seen) return;
      old = p;
      oldKey = key;
    });
    if (!old) return null;
    g.pieces.delete(oldKey);
    return old.cv;
  };

  Renderer.prototype._piece = function (game, i, j) {
    var g = this.ground, key = i * 1000 + j, p = g.pieces.get(key), mark = this._pieceMark(game.map, i, j);
    if (p && p.mark === mark) return p;
    var side = Math.ceil(PIECE * TS * g.dpr) + 1; // one pixel more: no gap between two pieces
    if (!p) {
      p = { i: i, j: j, seen: g.frame, cv: g.free.pop() || this._oldPiece(g) || document.createElement('canvas') };
      g.pieces.set(key, p);
    }
    if (p.cv.width !== side) p.cv.width = p.cv.height = side;
    p.mark = mark;
    p.bushes = [];
    p.lava = [];
    p.under = []; // molten metal under a great thing that stands in it
    p.hot = [];
    p.portals = [];
    var x = i * PIECE * TS, y = j * PIECE * TS, camX = this.camX, camY = this.camY;
    this.camX = x; // tiles meet on the pixels of the piece
    this.camY = y;
    var c = p.cv.getContext('2d'); // may have windows over living lava
    c.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
    c.imageSmoothingEnabled = false;
    c.fillStyle = VOID;
    c.fillRect(0, 0, side, side);
    c.translate(-x, -y);
    this._paintGround(c, game, p, x, y, x + side / g.dpr, y + side / g.dpr);
    this.camX = camX;
    this.camY = camY;
    return p;
  };

  // ---- Landmarks: one great thing of a place (specs/epic-places/) ----
  // w: width of the picture on the field; x, y: its middle from the middle of its tiles. hot: where it glows, x, y, radius, strength.
  // lamp: its light on the place, x, y, radius, strength. sparks: where they rise, x, y, width, how many
  var LANDMARKS = {
    anvil: { w: 242, x: 0, y: -27, shade: 0.6, color: '#ff7a1e', rgb: '255, 84, 34', hot: [24, -104, 92, 0.62], lamp: [10, -50, 430, 0.85], sparks: [24, -108, 110, 14] },
    furnace: { w: 130, x: 0, y: 5, shade: 0, color: '#ff7a1c', rgb: '255, 88, 34', hot: [0, 18, 52, 0.62], lamp: [0, 62, 235, 0.85], sparks: [0, 12, 46, 5] }
  };
  IS.LANDMARKS = LANDMARKS; // those of the other places: js/places.js
  function middleOf(l) { return { x: ((l.c0 + l.c1 + 1) / 2 + (l.dx || 0)) * TS, y: ((l.r0 + l.r1 + 1) / 2 + (l.dy || 0)) * TS }; }

  // The picture lies on the finished ground; while it loads, its blocks are common steel
  Renderer.prototype._landmarkArt = function (map, c, r) {
    var l = map.landmarks && map.landmarks.length && map.landmarkAt(c, r);
    return l ? this.placeArt && this.placeArt[l.art] : null;
  };

  Renderer.prototype._paintLandmarks = function (ctx, map, x0, y0, x1, y1) {
    for (var i = 0; i < (map.landmarks || []).length; i++) {
      var l = map.landmarks[i], look = LANDMARKS[l.art], art = this.placeArt && this.placeArt[l.art], shade = look.shade;
      if (!art || look.live) continue;
      if (l.open && look.open && this.placeArt[look.open]) {
        art = this.placeArt[look.open];
        look = look.openAt;
      }
      var at = middleOf(l), w = look.w, h = w * art.height / art.width, x = at.x + look.x - w / 2, y = at.y + look.y - h / 2;
      if (x > x1 || x + w < x0 || y > y1 || y + h < y0) continue;
      ctx.save();
      if (shade) {
        ctx.fillStyle = 'rgba(0, 0, 0, ' + shade + ')';
        ctx.beginPath();
        ctx.ellipse(at.x + 7, at.y + 12, w * 0.49, look.tall ? w * 0.3 : h * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (l.flip) {
        ctx.translate(at.x * 2, 0);
        ctx.scale(-1, 1);
        x = at.x - look.x - w / 2;
      }
      ctx.drawImage(art, x, y, w, h);
      ctx.restore();
    }
  };

  // What lives in it: the hot metal breathes and sparks rise
  Renderer.prototype._landmarkSpot = middleOf;
  Renderer.prototype._drawLandmarks = function (ctx, game, now, sees) {
    var map = game.map, calm = game.calm;
    if (this._livePlace) this._livePlace(ctx, game, now, sees);
    for (var i = 0; i < (map.landmarks || []).length; i++) {
      var l = map.landmarks[i], look = LANDMARKS[l.art], at = middleOf(l);
      if (!(this.placeArt && this.placeArt[l.art]) || !sees(at, look.reach || 260)) continue;
      if (this._liveLandmark) {
        ctx.save();
        ctx.translate(at.x, at.y);
        this._liveLandmark(ctx, l, game, now);
        ctx.restore();
      }
      if (!look.hot || l.open || (game.wonder && game.wonder.cold && game.wonder.art === l.art)) continue;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(at.x, at.y);
      ctx.save();
      ctx.translate(look.hot[0], look.hot[1]);
      this._drawSoft(ctx, 'glow', look.color, look.hot[2], look.hot[3] * (calm ? 1 : 0.86 + 0.14 * Math.sin(now * 1.9 + i * 2.1)));
      ctx.restore();
      ctx.fillStyle = look.spark || '#ffd28a';
      for (var k = 0; k < (calm ? 0 : look.sparks[3]); k++) {
        // Each has its own pace and place; they come from the clock, so a pause stops them
        var pace = 0.24 + (k * 37 % 11) / 60, life = (now * pace + k * 0.618 + i * 0.31) % 1, turn = Math.floor(now * pace + k * 0.618 + i * 0.31);
        var from = ((k * 53 + turn * 29) % 100) / 100 - 0.5;
        ctx.globalAlpha = Math.min(1, life * 8) * (1 - life) * 0.85;
        var s = 2.2 * (1 - life * 0.5);
        ctx.fillRect(look.sparks[0] + from * look.sparks[2] + Math.sin(now * 2 + k) * 7 * life, look.sparks[1] - life * 74 * (look.rise || 1), s, s);
      }
      ctx.restore();
    }
  };

  Renderer.prototype._paintGround = function (ctx, game, p, x0, y0, x1, y1) {
    var map = game.map, wallTiles = [], pools = [], hots = [], self = this, molten = this.placeArt && this.placeArt.flow;
    var look = this.placeArt && IS.PLACE_LOOK && IS.PLACE_LOOK[map.theme.layout]; // js/places.js
    var decks = molten && this.placeArt.bridge && map.bridges && map.bridges.length;
    var own = function (c, r) { return c >= p.i * PIECE && c < (p.i + 1) * PIECE && r >= p.j * PIECE && r < (p.j + 1) * PIECE; };
    // One more row and column: walls and their shadows reach over the edge
    var c0 = Math.max(0, p.i * PIECE - 1), c1 = Math.min(map.cols - 1, (p.i + 1) * PIECE);
    var r0 = Math.max(0, p.j * PIECE - 1), r1 = Math.min(map.rows - 1, (p.j + 1) * PIECE);

    this._drawRock(ctx, map, x0, y0, x1, y1);

    // 1A. Floor, pools, ice
    for (var r = r0; r <= r1; r++) {
      for (var c = c0; c <= c1; c++) {
        var tile = map.tiles[r][c], tx = c * TS, ty = r * TS, mine = own(c, r);
        this._putTile(ctx, 'pfloor_' + (c % this.floorSpan) + '_' + (r % this.floorSpan), tx, ty);
        // Under a bridge the metal flows on; its deck comes after the shore
        var deck = decks && map.onBridge(c, r);
        if (deck) {
          pools.push({ x: tx + TS / 2, y: ty + TS / 2, c: c, r: r, banks: lavaBanks(map, c, r), under: true, deck: true });
          if (mine) p.under.push(pools[pools.length - 1]);
        }
        // Not where the boss comes: it looks like a hatch he climbed out of
        // A rare grate on the painted floor, never two side by side
        if (Math.max(Math.abs(c - (map.cols >> 1)), Math.abs(r - 5)) > 3 && tile === T.FLOOR && !deck && !look && !(map.belts && map.belts.length) && map.floorVar[r][c] === 3 && (c * 7 + r * 5) % 13 === 0) {
          ctx.save();
          ctx.translate(tx + TS / 2, ty + TS / 2);
          ctx.globalAlpha = 0.7;
          IS.Sprites.draw(ctx, 'tile_grate');
          ctx.restore();
        }

        if (tile === T.BRICK && game.barricades.some(function (b) { return b.r === r && Math.abs(b.c - c) <= 1; })) continue; // has its own picture
        if (tile === T.STEEL && this._landmarkArt(map, c, r)) { // its picture comes after the walls
          if (molten && (map.landmarkAt(c, r).round || LANDMARKS[map.landmarkAt(c, r).art].flat) && !map.landmarkAt(c, r).on) {
            pools.push({ x: tx + TS / 2, y: ty + TS / 2, c: c, r: r, banks: 0, under: true });
            if (mine) p.under.push(pools[pools.length - 1]);
          }
          if (LANDMARKS[map.landmarkAt(c, r).art].wall) wallTiles.push({ c: c, r: r, x: tx, y: ty, tile: T.BRICK }); // it hangs in a wall
          continue;
        }
        if (tile === T.STEEL && this.placeArt && this.placeArt.post && isPost(map, c, r)) continue; // so does a post
        if (tile === T.BRICK || tile === T.STEEL) {
          wallTiles.push({ c: c, r: r, x: tx, y: ty, tile: tile });
        } else if (tile === T.LAVA) {
          var banks = lavaBanks(map, c, r), glow = molten ? null : this._drawLavaTile(ctx, tx, ty, c, r, map.theme, banks);
          // cutX, cutY: what the shadow and the front of a wall cover, the light does not pulse there
          var pool = {
            x: tx + TS / 2, y: ty + TS / 2, c: c, r: r, glow: glow, banks: banks,
            cutX: isWall(map.tiles[r][c - 1]) ? 8 : 0, cutY: isWall((map.tiles[r - 1] || NO_ROW)[c]) ? 19 : 0
          };
          if (mine) p.lava.push(pool);
          if (molten) pools.push(pool);
        } else if (tile === T.HOT) {
          // Walkable scorching magma surge tile!
          var scarlet = map.theme.layout === 'blood_cathedral';
          var isHot = function (cc, rr) { return map.tiles[rr] && map.tiles[rr][cc] === T.HOT; };
          var hotArt = this._hotTile(c % TEX_TILES, r % TEX_TILES, (isHot(c, r - 1) ? 0 : 1) | (isHot(c + 1, r) ? 0 : 2) |
            (isHot(c, r + 1) ? 0 : 4) | (isHot(c - 1, r) ? 0 : 8));
          if (hotArt && deck) hots.push({ art: hotArt, x: tx, y: ty });
          else if (hotArt) this._drawTile(ctx, hotArt, 0, 0, hotArt.width, hotArt.height, tx, ty, TS);
          if (mine) p.hot.push({ x: tx + TS / 2, y: ty + TS / 2, c: c, r: r, steam: !!this.placeArt.hot && !scarlet, flare: !!this.placeArt.hot && scarlet });
        } else if (tile === T.ICE) {
          if (this.iceArt && !(look && this.placeArt.lake)) {
            var iu = map.tiles[r - 1] || NO_ROW, im = map.tiles[r], id = map.tiles[r + 1] || NO_ROW;
            var shore = (isIce(iu[c]) ? 0 : 1) | (isIce(im[c + 1]) ? 0 : 2) | (isIce(id[c]) ? 0 : 4) | (isIce(im[c - 1]) ? 0 : 8);
            if (!(shore & 9) && !isIce(iu[c - 1])) shore |= 16;
            if (!(shore & 3) && !isIce(iu[c + 1])) shore |= 32;
            if (!(shore & 6) && !isIce(id[c + 1])) shore |= 64;
            if (!(shore & 12) && !isIce(id[c - 1])) shore |= 128;
            var iceTile = this._iceTile(shore, c % TEX_TILES, r % TEX_TILES);
            this._drawTile(ctx, iceTile.cv, iceTile.x, iceTile.y, iceTile.w, iceTile.h, tx, ty, TS);
          }
        } else if (mine && tile === T.BUSH) {
          p.bushes.push({ x: tx, y: ty, shape: shapeOf(c, r) });
        } else if (mine && tile === T.PORTAL) {
          p.portals.push({ x: tx, y: ty });
        }
      }
    }

    if (look) this._paintPlace(ctx, map, look, x0, y0, x1, y1);
    else this._drawFloorThings(ctx, map, x0, y0, x1, y1);
    if (pools.length && !look) this._paintShore(ctx, map, pools, x0, y0);
    if (decks) this._paintBridges(ctx, map, x0, y0, x1, y1);
    hots.forEach(function (q) { self._drawTile(ctx, q.art, 0, 0, q.art.width, q.art.height, q.x, q.y, TS); });
    this._drawBeltSides(ctx, map, x0, x1);
    this._drawTracks(ctx, map);
    this._drawYard(ctx, game);
    this._beaconLamps(map, game.getBaseUpgradeLevel ? game.getBaseUpgradeLevel('beacon') : 0).forEach(function (l) {
      if (l.x < x0 - TS || l.x > x1 + TS || l.y < y0 - TS || l.y > y1 + TS) return;
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      IS.Sprites.draw(ctx, 'fx_lamp');
      ctx.restore();
    });

    // 1B. The shadow of every wall on the floor beside it
    ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
    for (var wi = 0; wi < wallTiles.length; wi++) {
      var wt = wallTiles[wi];
      var shX = self._snap(wt.x + 8, x0), shY = self._snap(wt.y + 19, y0);
      ctx.fillRect(shX, shY, self._snap(wt.x + 8 + TS, x0) - shX, self._snap(wt.y + 19 + TS, y0) - shY);
    }

    // The top lies exactly on the block's own tile and the front hangs below it, over the floor:
    // drawn higher, the wall would run under the tracks of a tank that stands behind it.
    // 1C. Brick and steel blocks, from the top row to the bottom one
    for (wi = 0; wi < wallTiles.length; wi++) {
      var w = wallTiles[wi];
      if (w.tile === T.BRICK) {
        if (this.wallArt) {
          var up = map.tiles[w.r - 1] || NO_ROW, row = map.tiles[w.r], down = map.tiles[w.r + 1] || NO_ROW, wc = w.c;
          var open = (isWall(up[wc]) ? 0 : 1) | (isWall(row[wc + 1]) ? 0 : 2) | (isWall(down[wc]) ? 0 : 4) | (isWall(row[wc - 1]) ? 0 : 8);
          if (!(open & 9) && !isWall(up[wc - 1])) open |= 16;
          if (!(open & 3) && !isWall(up[wc + 1])) open |= 32;
          if (!(open & 6) && !isWall(down[wc + 1])) open |= 64;
          if (!(open & 12) && !isWall(down[wc - 1])) open |= 128;
          var wallArt = this._wallTile(open, brickStage(map, w.c, w.r), wc % this.wallArt.span, w.r % this.wallArt.span);
          this._drawTile(ctx, wallArt.cv, wallArt.x, wallArt.y, wallArt.w, wallArt.h, w.x, w.y, wallArt.h / RES);
        }
      } else {
        this._putTile(ctx, 'psteel_' + shapeOf(w.c, w.r), w.x, w.y);
        var sMax = map.tileMaxHp[w.r][w.c] || 18;
        var sHp = map.tileHp[w.r][w.c];
        if (sHp > 0 && sHp < sMax) {
          var dmgFrac = 1 - (sHp / sMax);
          // Hot metal glows in a steel block that is about to give way
          this._drawCracks(ctx, w.x + TS / 2, w.y + TS / 2 - 2, dmgFrac, ((w.c * 5 + w.r * 3) % 4) / 4, dmgFrac > 0.55 ? 0.7 : 0);
        }
      }
    }
    this._paintPosts(ctx, map, x0, y0, x1, y1);
    this._paintLandmarks(ctx, map, x0, y0, x1, y1);
  };

  function isPost(map, c, r) {
    return (map.posts || []).some(function (q) { return q.c === c && q.r === r; });
  }

  // An iron deck on two girders. The gaps between its plates are holes: the metal below moves and shines through them.
  // The girders stand over the metal, the way between them is as wide as the three tiles
  var BRIDGE_W = 146;
  Renderer.prototype._paintBridges = function (ctx, map, x0, y0, x1, y1) {
    var art = this.placeArt.bridge, h = BRIDGE_W * art.height / art.width, dpr = this.ground.dpr;
    map.bridges.forEach(function (b, n) {
      var x = b.c * TS + TS / 2 - BRIDGE_W / 2, y = (b.r0 + b.r1 + 1) / 2 * TS - h / 2;
      if (x - 30 > x1 || x + BRIDGE_W + 30 < x0 || y - 30 > y1 || y + h + 30 < y0) return;
      ctx.save();
      // Below it is dusk: deep over the banks, where the ground is near, and light over the metal, which shines itself
      var dusk = ctx.createLinearGradient(0, y, 0, y + h), bank = (b.r0 * TS - y) / h;
      dusk.addColorStop(0, 'rgba(6, 3, 3, 0.72)');
      dusk.addColorStop(bank, 'rgba(6, 3, 3, 0.62)');
      dusk.addColorStop(bank + 0.13, 'rgba(20, 4, 0, 0.05)');
      dusk.addColorStop(1 - bank - 0.13, 'rgba(20, 4, 0, 0.05)');
      dusk.addColorStop(1 - bank, 'rgba(6, 3, 3, 0.62)');
      dusk.addColorStop(1, 'rgba(6, 3, 3, 0.72)');
      ctx.fillStyle = dusk;
      ctx.fillRect(x + 4, y + 4, BRIDGE_W - 8, h - 8);
      // Over the metal it hangs high: a wide soft shadow beside it, more to the right. Its ends lie on the slabs
      [[x + 6, -14], [x + BRIDGE_W - 6, 26]].forEach(function (e) {
        var g = ctx.createLinearGradient(e[0], 0, e[0] + e[1], 0);
        g.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
        g.addColorStop(0.4, 'rgba(0, 0, 0, 0.6)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(Math.min(e[0], e[0] + e[1]), b.r0 * TS - 6, Math.abs(e[1]), (b.r1 - b.r0 + 1) * TS + 12);
      });
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 5 * dpr;
      ctx.shadowOffsetY = 2 * dpr;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.translate(x + BRIDGE_W / 2, y);
      ctx.scale(n % 2 ? -1 : 1, 1); // the same scratches not side by side
      ctx.drawImage(art, -BRIDGE_W / 2, 0, BRIDGE_W, h);
      ctx.restore();
    });
  };

  // The posts of a bridge: their round foot stands in the crust of the shore. It fills the block and hangs below it as a wall does
  // Between the two posts of a side hangs a chain; without one of them it is gone
  var POST_W = 54, CHAIN_W = 13;
  Renderer.prototype._paintPosts = function (ctx, map, x0, y0, x1, y1) {
    var art = this.placeArt && this.placeArt.post;
    if (!art) return;
    var h = POST_W * art.height / art.width, neck = h * 0.62, self = this;
    var stands = function (c, r) { return isPost(map, c, r) && map.tiles[r][c] === T.STEEL; };
    // From north to south: a chain goes over the post where it begins and ends behind the cap of the next one
    var all = (map.posts || []).map(function (q) { return { r: q.r, post: q }; });
    if (this.placeArt.chain) (map.bridges || []).forEach(function (b) {
      [b.c - 2, b.c + 2].forEach(function (c) {
        if (stands(c, b.r0 - 1) && stands(c, b.r1 + 1)) all.push({ r: b.r0, x: c * TS + TS / 2, y: b.r0 * TS + 15 - neck, end: (b.r1 + 2) * TS + 15 - neck });
      });
    });
    all.sort(function (m, n) { return m.r - n.r; }).forEach(function (k) {
      if (!k.post) return self._paintChain(ctx, k, x0, y0, x1, y1);
      var q = k.post;
      var x = q.c * TS + TS / 2, foot = (q.r + 1) * TS + 15;
      if (map.tiles[q.r][q.c] !== T.STEEL || x + 60 < x0 || x - 60 > x1 || foot + 20 < y0 || foot - h > y1) return;
      ctx.save();
      // It presses on the crust: dark all around the foot, longer to the right as with all walls
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 8 * self.ground.dpr;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.beginPath();
      ctx.ellipse(x + 5, foot - POST_W * 0.3, POST_W * 0.5, POST_W * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = 'rgba(0, 0, 0, 0)';
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(art, x - POST_W / 2, foot - h, POST_W, h);
      var left = map.tileHp[q.r][q.c] / (map.tileMaxHp[q.r][q.c] || 18);
      if (left > 0 && left < 1) self._drawCracks(ctx, x, foot - h * 0.62, 1 - left, ((q.c * 5 + q.r * 3) % 4) / 4, left < 0.45 ? 0.7 : 0);
      ctx.restore();
    });
  };

  // The picture is one flat link and two halves of the links beside it, lying; it is put one after another
  Renderer.prototype._paintChain = function (ctx, k, x0, y0, x1, y1) {
    var art = this.placeArt.chain, long = CHAIN_W * art.width / art.height, n = Math.round((k.end - k.y) / long), step = (k.end - k.y) / n;
    if (k.x + 30 < x0 || k.x - 30 > x1 || k.end < y0 || k.y > y1) return;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(k.x, k.y);
    ctx.rotate(Math.PI / 2);
    // Its shadow lies deep below it; offsets of a shadow do not turn with the canvas
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 3 * this.ground.dpr;
    ctx.shadowOffsetX = 5 * this.ground.dpr;
    ctx.shadowOffsetY = 4 * this.ground.dpr;
    for (var pass = 0; pass < 2; pass++) { // all shadows first, then all links
      for (var i = 0; i < n; i++) ctx.drawImage(art, i * step, -CHAIN_W / 2, step + 0.3, CHAIN_W);
      ctx.shadowColor = 'rgba(0, 0, 0, 0)';
    }
    ctx.restore();
  };

  // Where a pool ends, as in tracePool. Under a landmark it goes on: the great thing stands in it
  function lavaBanks(map, c, r) {
    var isPool = function (cc, rr) {
      return map.tiles[rr] && (map.tiles[rr][cc] === T.LAVA || (map.landmarks && map.landmarks.length && (map.landmarkAt(cc, rr) || {}).round && map.landmarkAt(cc, rr).on !== 'ice') || (map.bridges && map.bridges.length && map.onBridge(cc, rr)));
    };
    var banks = (isPool(c, r - 1) ? 0 : 1) | (isPool(c + 1, r) ? 0 : 2) |
      (isPool(c, r + 1) ? 0 : 4) | (isPool(c - 1, r) ? 0 : 8);
    if (!(banks & 9) && !isPool(c - 1, r - 1)) banks |= 16;
    if (!(banks & 3) && !isPool(c + 1, r - 1)) banks |= 32;
    if (!(banks & 6) && !isPool(c + 1, r + 1)) banks |= 64;
    if (!(banks & 12) && !isPool(c - 1, r + 1)) banks |= 128;
    return banks;
  }

  // Living lava (specs/epic-places). The ground has windows in it: the liquid is drawn first, in every frame, and the
  // ground over it. So the crust, its shore, the walls and the great things in the lava are painted once
  // The crust has two streams, one below the other, and would show the same boulders again and again. So every stretch of the
  // river between two bridges has a part of its own: from: the column where it begins, at: that place on the picture, y: its
  // stream on the picture, flip: mirrored, big: size. Under the bridges nobody sees where one ends and the next begins.
  // What the second stretch of the lower stream takes twice lies under the anvil
  var CRUST = [
    { from: 2, at: 590, y: 408, flip: -1, big: 1 },
    { from: 10, at: 760, y: 128, flip: 1, big: 1 },
    { from: 24, at: 0, y: 408, flip: 1, big: 1 },
    { from: 37, at: 900, y: 128, flip: -1, big: 1.22 }
  ], RIVER = 16.5 * TS;
  function stretchOf(map, c) {
    return (map.bridges || []).filter(function (b) { return b.c + 1 < c; }).length % CRUST.length; // it goes on to the far girder
  }
  Renderer.prototype._crustFill = function (ctx, n) {
    var q = CRUST[n], k = q.big / RES;
    this._moltenFill(ctx, this.placeArt.crust, k, q.from * TS - q.flip * q.at * k, RIVER - q.y * k, q.flip);
  };
  Renderer.prototype._moltenFill = function (ctx, img, scale, dx, dy, flip) {
    var kinds = this.moltenArt = this.moltenArt || new Map(), p = kinds.get(img);
    if (!p) kinds.set(img, p = ctx.createPattern(img, 'repeat'));
    p.setTransform(new DOMMatrix([scale * (flip || 1), 0, 0, scale, dx, dy]));
    ctx.fillStyle = p;
    ctx.fill();
  };

  // One path for all of it: a shape of its own for every tile would show seams
  function poolPath(ctx, tiles) {
    ctx.beginPath();
    tiles.forEach(function (l) { ctx.rect(l.x - TS / 2, l.y - TS / 2, TS, TS); });
  }

  // One closed uneven line around a stone. h: three numbers from 0 to 1, they make its form
  function stonePath(ctx, m) {
    var n = 9, at = [];
    for (var k = 0; k < n; k++) {
      var a = k / n * Math.PI * 2, far = m.r * (0.8 + 0.36 * Math.abs(Math.sin(k * 2.4 + m.h[0] * 9) * Math.cos(k * 1.3 + m.h[1] * 7)));
      var u = Math.cos(a) * far * 1.4, v = Math.sin(a) * far;
      at.push(m.side % 2 ? [m.x - v, m.y + u] : [m.x + u, m.y + v]);
    }
    for (k = 0; k <= n; k++) {
      var p = at[k % n], q = at[(k + 1) % n];
      if (!k) ctx.moveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      else ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    ctx.closePath();
  }

  // The lava has crept over the slabs and cooled there: one ridge of boulders along each bank, with an uneven edge.
  // tiles: pools with their banks, also those of the next pieces beside this one. x0, y0: the corner of this piece
  var LOBE_W = 48, LOBE_H = 32, LOBES = 8; // one place on the sheet, on the field, and how many in a row
  var ROCKS = [278, 556], EDGE = 14; // the dark rocks between the streams of the crust; how far a shadow reaches over the piece
  Renderer.prototype._paintShore = function (ctx, map, tiles, x0, y0) {
    var art = this.placeArt, self = this, dpr = this.ground.dpr, ridges = {}, lay = [];
    // No random numbers: pieces must meet
    var mix = function (l, side, k) {
      var h = Math.imul(l.c * 73 + l.r * 151 + side * 37 + k * 59 + 11, 2654435761) >>> 0;
      h = Math.imul(h ^ h >>> 15, 2246822519) >>> 0;
      h = (h ^ h >>> 13) >>> 0;
      return [(h & 1023) / 1023, (h >>> 10 & 1023) / 1023, (h >>> 20 & 1023) / 1023, h >>> 5 & 7];
    };
    var put = function (l, side, along, out) {
      return { x: l.x + [along, out, along, -out][side], y: l.y + [-out, along, out, along][side], side: side };
    };
    tiles.forEach(function (l) {
      for (var side = 0; side < 4; side++) {
        if (!(l.banks & 1 << side)) continue;
        var line = (side % 2 ? l.c : l.r) + (side === 1 || side === 2 ? 1 : 0), key = (side % 2) * 1000 + line;
        var ridge = ridges[key] = ridges[key] || { down: side % 2 === 1, line: line * TS, n: line * 5 + side, stones: [] };
        for (var k = 0; k < 3; k++) {
          var v = mix(l, side, k), at = put(l, side, (k - 1) * TS / 3 + (v[0] - 0.5) * 9, TS / 2 - 4 + v[1] * v[1] * 11);
          at.r = 9 + v[2] * 8;
          at.h = v;
          ridge.stones.push(at);
        }
        var w = mix(l, side, 9);
        if (w[0] < 0.3) lay.push(Object.assign(put(l, side, (w[1] - 0.5) * TS, TS / 2 + 4 + w[2] * 8), { size: 0.5 + w[2] * 0.75, kind: w[3], turn: w[1] * 6.3 }));
        w = mix(l, side, 10);
        if (w[0] < 0.55) lay.push(Object.assign(put(l, side, (w[1] - 0.5) * TS, TS / 2 + 14 + w[2] * 14), { size: 0.12 + w[2] * 0.2, kind: 8 + w[3], turn: w[1] * 6.3 }));
      }
    });
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // The floor around is black with soot
    ctx.shadowColor = '#000';
    ctx.fillStyle = '#0b0809';
    poolPath(ctx, tiles);
    [44, 22].forEach(function (far) {
      ctx.shadowBlur = far * dpr;
      ctx.fill();
    });
    ctx.shadowColor = 'rgba(0, 0, 0, 0)';
    // The windows over the liquid, and the crust in them
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    CRUST.forEach(function (q, n) { // the same river goes on below the bridges
      poolPath(ctx, tiles.filter(function (l) { return stretchOf(map, l.c) === n; }));
      self._crustFill(ctx, n);
    });

    var side = Math.ceil((PIECE * TS + EDGE * 2) * dpr) + 1, left = x0 - EDGE, top = y0 - EDGE;
    var sheets = this.shoreSheets = this.shoreSheets || [0, 1].map(function () { return document.createElement('canvas'); });
    var pens = sheets.map(function (cv) {
      if (cv.width !== side) cv.width = cv.height = side;
      var c = cv.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, -left * dpr, -top * dpr);
      return c;
    });
    Object.keys(ridges).map(Number).sort(function (a, b) { return b - a; }).forEach(function (key) {
      var q = ridges[key], rock = pens[0], air = pens[1], wide = side / dpr;
      var shape = function (c) {
        c.beginPath();
        q.stones.forEach(function (m) { stonePath(c, m); });
      };
      [rock, air].forEach(function (c) {
        c.globalCompositeOperation = 'source-over';
        c.fillStyle = '#0b0809';
        c.fillRect(left, top, wide, wide);
      });
      // The rocks between two streams of the same crust lie along the bank, each bank has another part of them
      var k = 1 / RES, flip = q.n % 2 ? -1 : 1, along = q.n * 211, p;
      rock.beginPath();
      rock.rect(left, top, wide, wide);
      if (!q.down) self._moltenFill(rock, art.crust, k, along, q.line - ROCKS[q.n % 2] * k, flip);
      else {
        self._moltenFill(rock, art.crust, k, 0, 0); // makes the pattern
        p = self.moltenArt.get(art.crust);
        p.setTransform(new DOMMatrix([0, k * flip, -k, 0, q.line + ROCKS[q.n % 2] * k, along]));
        rock.fill();
      }
      // Nothing flows under it: what glows on the painting is nearly cold here
      rock.globalCompositeOperation = 'color';
      rock.fillStyle = 'rgba(74, 77, 84, 0.85)';
      rock.fillRect(left, top, wide, wide);
      rock.globalCompositeOperation = 'destination-in';
      shape(rock);
      rock.fillStyle = '#000';
      rock.fill();
      // Round and heavy: the edge of the ridge is dark, more so at the lower right. The shadow of the air around falls on it
      air.globalCompositeOperation = 'destination-out';
      shape(air);
      air.fill();
      rock.globalCompositeOperation = 'source-atop';
      rock.save();
      rock.setTransform(1, 0, 0, 1, 0, 0);
      rock.shadowColor = '#000';
      [[9, -2], [3, 0]].forEach(function (e) {
        rock.shadowBlur = e[0] * dpr;
        rock.shadowOffsetX = rock.shadowOffsetY = e[1] * dpr;
        rock.drawImage(sheets[1], 0, 0);
      });
      rock.restore();
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 6 * dpr;
      ctx.shadowOffsetY = 2 * dpr;
      ctx.drawImage(sheets[0], left, top, wide, wide);
    });
    // Here and there a lobe of its own, and splinters farther out
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 4 * dpr;
    ctx.shadowOffsetY = 1.5 * dpr;
    var qw = art.lobes.width / LOBES, qh = art.lobes.height / 2;
    lay.forEach(function (m) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.turn);
      ctx.scale(m.size, m.size);
      ctx.drawImage(art.lobes, m.kind % LOBES * qw, Math.floor(m.kind / LOBES) * qh, qw, qh, -LOBE_W / 2, -LOBE_H / 2, LOBE_W, LOBE_H);
      ctx.restore();
    });
    ctx.restore();
  };

  // The liquid flows to the right under the crust. A second, larger and faster copy of it gives the living shine.
  // With less motion it stands still
  Renderer.prototype._drawMolten = function (ctx, tiles, now, calm) {
    var art = this.placeArt, t = calm ? 0 : now, i;
    if (!tiles.length) return;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    poolPath(ctx, tiles);
    this._moltenFill(ctx, art.flow, 0.6, t * 17 % (art.flow.width * 0.6), 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5 + 0.14 * Math.sin(t * 0.9);
    this._moltenFill(ctx, art.flow, 0.9, t * 31 % (art.flow.width * 0.9), 60 + Math.sin(t * 0.35) * 7);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    // Now and then a bubble swells, bursts and throws drops
    for (i = 0; i < (calm ? 0 : tiles.length); i++) {
      var l = tiles[i], h = (l.c * 31 + l.r * 17) % 13;
      if (h > 1 || l.under) continue;
      var ph = (now * 0.27 + h * 0.37 + l.c * 0.13) % 1;
      if (ph > 0.6) continue;
      ctx.save();
      ctx.translate(l.x + h * 5 - 5, l.y + 4);
      if (ph < 0.4) this._drawSoftGlow(ctx, '#ffc65a', 2 + ph * 19);
      else {
        var fly = (ph - 0.4) * 5;
        ctx.globalAlpha = 1 - fly;
        ctx.fillStyle = '#ffdf8e';
        for (var d = 0; d < 5; d++) ctx.fillRect(Math.cos(d * 2.4 + h) * 17 * fly - 1, Math.sin(d * 2.4 + h) * 7 * fly - 34 * fly * (1 - fly) - 1, 2.4, 2.4);
      }
      ctx.restore();
    }
    ctx.restore();
  };

  // The resting part of a pool: its light at the lowest. Gives the picture of the light back
  Renderer.prototype._drawLavaTile = function (ctx, x, y, c, r, theme, banks) {
    if (!this.poolArt) return null;
    var liquid = theme && LIQUID_BIOMES[theme.layout];
    var layers = this._poolTile(c % TEX_TILES, r % TEX_TILES, banks);
    this._drawTile(ctx, layers.base, 0, 0, layers.base.width, layers.base.height, x, y, TS);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (liquid ? 0.75 : 0.6) * 0.4;
    this._drawTile(ctx, layers.glow, 0, 0, layers.glow.width, layers.glow.height, x, y, TS);
    ctx.restore();
    return layers.glow;
  };

  // The living part of a pool. The same speed everywhere and a slow phase, so tiles do not blink one by one.
  // Dim enough for shells to stay visible over the pool.
  Renderer.prototype._drawLavaGlow = function (ctx, l, now, theme) {
    if (!l.glow) return;
    var c = l.c, r = l.r, x = l.x - TS / 2, y = l.y - TS / 2;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (LIQUID_BIOMES[theme.layout] ? 0.75 : 0.6) * 0.3 * (1 + Math.sin(now * 1.3 + c * 0.35 + r * 0.25));
    var x0 = this._snap(x + l.cutX, this.camX), y0 = this._snap(y + l.cutY, this.camY);
    ctx.drawImage(l.glow, l.cutX * RES, l.cutY * RES, (TS - l.cutX) * RES, (TS - l.cutY) * RES,
      x0, y0, this._snap(x + TS, this.camX) - x0, this._snap(y + TS, this.camY) - y0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // Now and then a bubble swells and bursts, away from the bank
    var h = (c * 31 + r * 17) % 11;
    if (h < 3) {
      var ph = (now * 0.35 + h * 0.37 + c * 0.13) % 1;
      if (ph < 0.5) {
        var bk = ph * 2;
        ctx.save();
        ctx.globalAlpha = bk < 0.85 ? 0.8 : (1 - bk) * 5;
        ctx.translate(x + 14 + h * 5, y + 15 + ((c + r) % 3) * 4);
        this._drawSoftGlow(ctx, this.poolArt.spark, 2 + bk * 5);
        ctx.restore();
      }
    }
  };

  // The rising lava: one field from its edge down to the bottom of the screen
  var HEAT = 'rgb(255, 176, 104)', SEA_SIDE = 256; // half of tex_sea: sharp on a fine screen
  Renderer.prototype._heatStrip = function () {
    if (this.heatStrip) return this.heatStrip;
    var cv = this.heatStrip = document.createElement('canvas'), c;
    cv.width = 1;
    cv.height = 64;
    c = cv.getContext('2d');
    var g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(255, 176, 104, 0)');
    g.addColorStop(1, HEAT);
    c.fillStyle = g;
    c.fillRect(0, 0, 1, 64);
    return cv;
  };

  Renderer.prototype._seaArt = function () {
    var img = IS.Sprites.image('tex_sea'), side = SEA_SIDE;
    if (this.seaArt || !img) return this.seaArt;
    this.seaArt = this._makeSizedTile(side * RES, side * RES, function (c) {
      c.imageSmoothingQuality = 'high';
      c.scale(RES, RES);
      c.drawImage(img, 0, 0, side, side);
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = '#e8823e';
      c.fillRect(0, 0, side, side);
    });
    return this.seaArt;
  };

  Renderer.prototype._drawSea = function (ctx, lava, camX, camY, W, H, now) {
    var art = this._seaArt(), side = SEA_SIDE, x, y;
    if (!art || lava.y - 70 > camY + H) return;
    var edge = function (at) { return lava.y + Math.sin(at * 0.031 + now * 0.9) * 4 + Math.sin(at * 0.083 - now * 0.6) * 2.5; };
    var from = Math.floor(camX / 16) * 16, to = camX + W + 16;
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(this._heatStrip(), camX, lava.y - 70, W, 70);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    for (x = from; x <= to; x += 16) ctx.lineTo(x, edge(x));
    ctx.save();
    ctx.lineTo(to, Math.max(camY + H, lava.y) + 10);
    ctx.lineTo(from, Math.max(camY + H, lava.y) + 10);
    ctx.clip();
    var dx = Math.sin(now * 0.11) * 14, top = Math.max(camY, lava.y - 8);
    for (y = Math.floor(top / side) * side; y < camY + H; y += side) {
      for (x = Math.floor((camX - dx) / side) * side + dx; x < camX + W; x += side) ctx.drawImage(art, x, y, side + 0.5, side + 0.5);
    }
    ctx.restore();
    ctx.beginPath();
    for (x = from; x <= to; x += 16) ctx.lineTo(x, edge(x));
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255, 106, 28, 0.55)';
    ctx.lineWidth = 11;
    ctx.stroke();
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 3;
    ctx.stroke();
    // A few flames along the edge: they stand still, the edge goes on under them
    for (x = Math.floor(camX / 118) * 118; x < camX + W + 40; x += 118) {
      ctx.save();
      ctx.translate(x + (x * 7) % 43, edge(x) + 4);
      this._drawFlame(ctx, '#ff9436', now + x * 0.013, 1.1);
      ctx.restore();
    }
    ctx.restore();
  };

  Renderer.prototype._drawPortalTile = function (ctx, x, y, now, isOpen) {
    var cx = x + TS / 2;
    var cy = y + TS / 2;
    ctx.save();
    ctx.translate(cx, cy);
    IS.Sprites.draw(ctx, 'portal_ring', { glow: isOpen ? '#b066ff' : null, glowAlpha: 0.7 + 0.3 * Math.sin(now * 4) });
    if (isOpen) {
      ctx.save();
      ctx.rotate(-now * 1.4);
      IS.Sprites.draw(ctx, 'portal_vortex', { scale: 1 + 0.04 * Math.sin(now * 5) });
      ctx.restore();
      var pg = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
      pg.addColorStop(0, 'rgba(243, 217, 255, 0.55)');
      pg.addColorStop(0.4, 'rgba(150, 60, 255, 0.28)');
      pg.addColorStop(1, 'rgba(90, 20, 180, 0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  };

  Renderer.prototype._drawEagle = function (ctx, game, now) {
    var pos = game.map.getEagleWorldPos();
    var hpPct = game.eagleHp / game.eagleMaxHp;
    var wallsLvl = game.getBaseUpgradeLevel ? game.getBaseUpgradeLevel('walls') : 0;
    var beaconLvl = game.getBaseUpgradeLevel ? game.getBaseUpgradeLevel('beacon') : 0;
    var vaultLvl = game.getBaseUpgradeLevel ? game.getBaseUpgradeLevel('vault') : 0;
    var baseTier = game.getBaseTier ? game.getBaseTier().tier : 1;

    if (beaconLvl >= 1) this._drawBeaconLight(ctx, game, beaconLvl, now);
    ctx.save();
    ctx.translate(pos.x, pos.y);

    // 1. Fires on the corners of the wall; the paving of the yard is a part of the ground (_drawYard)
    this._yardFires(game.map, wallsLvl).forEach(function (f, i) {
      this._drawTorch(ctx, f[0] * TS, f[1] * TS - 4, wallsLvl >= 4 ? '#fff0b0' : '#ff9436', now + i * 1.3);
    }, this);

    // 2. Pedestal Glow & Imperial Shield Halo (wallsLvl === 4!)
    var hasEagleBlessing = game.player && game.player.hasPerk && game.player.hasPerk('commander', 'eagle_blessing');
    if (hasEagleBlessing) this._drawSoft(ctx, 'ring', '#ffe9a0', 46 + Math.sin(now * 3) * 2, 0.4 + 0.12 * Math.sin(now * 3));
    var glowR = 46 + wallsLvl * 8 + beaconLvl * 6 + Math.sin(now * 3) * 4;
    var g = ctx.createRadialGradient(0, 0, 6, 0, 0, glowR);
    var underAtk = game.eagleAlertTimer > 0;
    g.addColorStop(0, underAtk ? 'rgba(255, 50, 40, 0.6)' : (wallsLvl >= 4 ? 'rgba(255, 224, 120, 0.46)' : 'rgba(255, 204, 72, 0.42)'));
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    // 3. The safe beside the Eagle, a golden one from the third level, over the glow
    if (vaultLvl >= 1 && !game.map.eagleOverridePos) {
      ctx.save();
      ctx.translate(34, 14);
      this._drawPaintedProp(ctx, vaultLvl >= 3 ? 'prop_vault_gold' : 'prop_vault', 12, false);
      ctx.restore();
    }

    var eScale = 1 + Math.min(0.22, (baseTier - 1) * 0.055);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath(); ctx.ellipse(2, 17, 20 * eScale, 8 * eScale, 0, 0, Math.PI * 2); ctx.fill();
    var hurt = hpPct < IS.EAGLE_RULES.broken ? '_broken' : (hpPct < IS.EAGLE_RULES.cracked ? '_hurt' : '');
    IS.Sprites.draw(ctx, (wallsLvl >= 3 ? 'eagle_royal' : 'eagle') + hurt, {
      scale: eScale, paint: IS.eagle(game.meta.eagle), glow: underAtk ? '#ff3b28' : null, tint: hurt === '_hurt' ? '#1c100a' : null // soot: the cracks alone are too small
    });
    if (hurt === '_broken') {
      for (var sm = 0; sm < 3; sm++) { // smoke over the broken wing
        var up = (now * 0.45 + sm / 3) % 1;
        ctx.save();
        ctx.translate(12 + Math.sin(now * 2 + sm * 2) * 3, -6 - up * 36);
        this._drawSoft(ctx, 'glow', '#9a8b7e', 8 + up * 14, 0.9 * (1 - up));
        ctx.restore();
      }
    }
    if (wallsLvl >= 4) this._drawSoft(ctx, 'ring', '#ffe07a', 38 + Math.sin(now * 4) * 1.5, 0.35);
    var cover = game.player && game.player.cover;
    if (cover && cover.near && cover.eagleHp > 0) this._drawSoft(ctx, 'bubble', '#ffd84a', 46 + Math.sin(now * 4), Math.min(0.95, cover.left * 2.5));
    ctx.restore();
  };

  Renderer.prototype._drawEscortTrack = function (ctx, map) {
    var S = IS.Sprites;
    var col = map.eagleTile.c;
    for (var row = map.portalTile.r + 3; row <= map.eagleTile.r; row++) {
      // Walls stand on the rails until they are broken
      var under = map.getTile(col, row);
      if (under === T.BRICK || under === T.STEEL) continue;
      ctx.save();
      ctx.translate(col * TS + TS / 2, row * TS + TS / 2);
      ctx.rotate(Math.PI / 2);
      S.draw(ctx, 'fx_rail', { fit: TS + 1 });
      ctx.restore();
    }
    var at = map.getEagleWorldPos();
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(at.x - 22, at.y - 18, 50, 46);
    ctx.translate(at.x, at.y + 2);
    S.draw(ctx, 'fx_cart', { fit: 54 });
    ctx.restore();
  };

  // Glowing rune circle on the ground. progress 0..1 runs along its edge.
  Renderer.prototype._drawRuneCircle = function (ctx, r, color, now, alpha, progress) {
    ctx.save();
    this._drawSoft(ctx, 'glow', color, r * 1.05, 0.16 * alpha);
    this._drawSoft(ctx, 'ring', color, r / 0.93, 0.55 * alpha);
    ctx.save();
    ctx.rotate(now * 0.25);
    ctx.globalAlpha *= (0.6 + 0.12 * Math.sin(now * 2.5)) * alpha;
    IS.Sprites.draw(ctx, 'fx_rune', { fit: r * 1.86, color: color });
    ctx.restore();
    if (progress > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#ffd85e';
      for (var k = 0; k < 3; k++) {
        ctx.globalAlpha = [0.18, 0.35, 0.9][k];
        ctx.lineWidth = [11, 6, 2.6][k];
        ctx.beginPath();
        ctx.arc(0, 0, r - 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, progress));
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  // How bright a fire is now, about 1. Slow waves that never fall into one beat, small enough that
  // the light breathes and does not blink.
  function fireLight(t) {
    return 1 + 0.03 * Math.sin(t * 2.3) + 0.02 * Math.sin(t * 3.7 + 1) + 0.015 * Math.sin(t * 5.9 + 2);
  }

  Renderer.prototype._drawTorch = function (ctx, x, y, color, t) {
    var lamp = this.placeArt && this.placeArt.lamp;
    ctx.save();
    ctx.translate(x, y);
    if (lamp) {
      var lh = 24, lw = lh * lamp.width / lamp.height;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(lamp, -lw / 2, -lh * 0.8, lw, lh);
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(0, -lh * 0.55);
      this._drawSoft(ctx, 'glow', color, 34, 0.4);
      ctx.restore();
      return;
    }
    this._drawSoft(ctx, 'glow', '#ff8a30', 50, 0.3 * fireLight(t));
    IS.Sprites.draw(ctx, 'torch_base');
    ctx.translate(0, -3);
    this._drawFlame(ctx, color, t, 1);
    ctx.restore();
  };

  // A burning flame with its root at the current origin, tip up. The frames are made once for a
  // colour: waves run up the picture and bend it, wider to the tip. The last frame meets the first.
  Renderer.prototype._drawFlame = function (ctx, color, t, scale) {
    var strip = this._flameStrip(color);
    if (!strip) return;
    var n = Math.floor((((t / FLAME.loop) % 1) + 1) % 1 * FLAME.n);
    var w = FLAME.w * scale / FLAME.px, h = FLAME.h * scale / FLAME.px, smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(strip, n * FLAME.w, 0, FLAME.w, FLAME.h, -w / 2, -h * FLAME.root, w, h);
    ctx.imageSmoothingEnabled = smooth;
  };

  Renderer.prototype._flameStrip = function (color) {
    this.flames = this.flames || {};
    if (this.flames[color]) return this.flames[color];
    if (!IS.Sprites.image('torch_flame')) return null;
    var one = document.createElement('canvas'), cv = document.createElement('canvas');
    one.width = FLAME.w;
    one.height = FLAME.h;
    cv.width = FLAME.w * FLAME.n;
    cv.height = FLAME.h;
    var o = one.getContext('2d'), c = cv.getContext('2d');
    var tongue = function (col, sx, sy, glow) {
      o.save();
      o.translate(FLAME.w / 2, FLAME.h * FLAME.root);
      o.scale(FLAME.px * sx, FLAME.px * sy);
      IS.Sprites.draw(o, 'torch_flame', { color: col, glow: glow ? col : null });
      o.restore();
    };
    for (var n = 0; n < FLAME.n; n++) {
      var a = n / FLAME.n * Math.PI * 2;
      o.globalCompositeOperation = 'source-over';
      o.clearRect(0, 0, FLAME.w, FLAME.h);
      tongue(color, 1 + 0.03 * Math.sin(a + 1), 1 + 0.05 * Math.sin(a), true);
      o.globalCompositeOperation = 'lighter';
      tongue('#fff0c0', 0.55, 0.6 + 0.05 * Math.sin(a * 2 + 2), false);
      for (var y = 0; y < FLAME.h; y += 2) {
        var up = Math.max(0, 1 - y / (FLAME.h * FLAME.root)); // 0 at the root, 1 at the top
        var dx = Math.pow(up, 1.3) * FLAME.px * (1.7 * Math.sin(a - up * 4) + 0.8 * Math.sin(a * 2 - up * 8 + 1));
        c.drawImage(one, 0, y, FLAME.w, 2, n * FLAME.w + dx, y, FLAME.w, 2);
      }
    }
    letGo(one);
    this.flames[color] = cv;
    return cv;
  };

  // Field object with its shadow.
  // What does not change is painted once and then put as one picture: lines and letters cost much more than a picture.
  // `halfW` and `halfH` are how far it reaches from its middle, `grow` makes it larger
  Renderer.prototype._still = function (ctx, key, halfW, halfH, paint, grow) {
    var art = (this.stills = this.stills || {})[key], px = 3, w = halfW * (grow || 1), h = halfH * (grow || 1), smooth = ctx.imageSmoothingEnabled;
    if (!art) {
      art = this.stills[key] = document.createElement('canvas');
      art.width = halfW * 2 * px;
      art.height = halfH * 2 * px;
      var c = art.getContext('2d');
      c.scale(px, px);
      c.translate(halfW, halfH);
      paint(c);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(art, -w, -h, w * 2, h * 2);
    ctx.imageSmoothingEnabled = smooth;
  };
  Renderer.prototype._drawPaintedProp = function (ctx, name, shadowR, isHit, glow, color) {
    if (!IS.Sprites.image(name)) return;
    var half = Math.ceil(IS.Sprites.MANIFEST[name][0] * 0.66) + 8;
    this._still(ctx, name + shadowR + glow + color, half, half, function (c) { // with its light and its shadow
      c.fillStyle = 'rgba(0, 0, 0, 0.45)';
      c.beginPath();
      c.ellipse(2, shadowR * 0.6, shadowR, shadowR * 0.55, 0, 0, Math.PI * 2);
      c.fill();
      IS.Sprites.draw(c, name, { glow: glow || null, color: color || null });
    });
    if (isHit) IS.Sprites.white(ctx, name, 0.85);
  };

  Renderer.prototype._drawChest = function (ctx, ch, now) {
    ctx.save();
    ctx.translate(ch.x, ch.y);
    if (!ch.opened && ch.quality === 'golden') {
      ctx.globalAlpha = 0.45 + 0.15 * Math.sin(now * 3);
      this._drawSoftGlow(ctx, '#ffd246', 38);
      ctx.globalAlpha = 1;
    }
    var chestArt = ch.quality === 'golden' ? 'prop_chest_golden' : 'prop_chest';
    if (ch.opened) {
      chestArt += '_open';
      // An empty chest is dim: nothing to come back for
      ctx.globalAlpha = 0.75;
    }
    this._drawPaintedProp(ctx, chestArt, 17, false);
    ctx.restore();
  };

  Renderer.prototype._drawProp = function (ctx, prp, now) {
    ctx.save();
    ctx.translate(prp.x, prp.y);
    if (prp.kind === 'barrel') {
      this._drawPaintedProp(ctx, 'prop_barrel_' + (prp.element || 'fire'), 12, prp.hitFlash > 0);
    } else if (prp.kind === 'neutral_turret') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.arc(2, 3, 15, 0, Math.PI * 2); ctx.fill();
      IS.Sprites.draw(ctx, 'tower_base', { glow: '#7bff8d' });
      ctx.save();
      ctx.rotate(-Math.PI / 2 + Math.sin(now * 0.7) * 0.5);
      IS.Sprites.draw(ctx, 'tower_gun');
      ctx.restore();
      this._drawRuneCircle(ctx, 40, '#6eff80', now, 0.75, prp.capture);
      ctx.font = '800 10px "Fira Sans", "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8cff9c';
      ctx.fillText(prp.capture > 0 ? say('Захват {n}%', { n: Math.round(prp.capture * 100) }) : say('Захватить'), 0, -46);
    } else if (prp.kind === 'tesla_pylon') {
      var ready = prp.cooldown <= 0;
      this._drawPaintedProp(ctx, 'prop_pylon', 12, false, ready ? '#c48aff' : null);
      if (ready) {
        this._word(ctx, say('Тесла'), 700, 9, '#d4a6ff', -30);
      }
    }
    ctx.restore();
  };

  Renderer.prototype._drawSiegeTargetReticle = function (ctx, x, y, r, now) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(now * 0.85);
    ctx.strokeStyle = 'rgba(255, 200, 74, ' + (0.58 + 0.22 * Math.sin(now * 6)) + ')';
    ctx.lineWidth = 1.8;
    for (var k = 0; k < 4; k++) {
      var a = k * (Math.PI / 2);
      ctx.beginPath();
      ctx.arc(0, 0, r, a - 0.28, a + 0.28);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 5), Math.sin(a) * (r - 5));
      ctx.lineTo(Math.cos(a) * (r + 4), Math.sin(a) * (r + 4));
      ctx.stroke();
    }
    ctx.restore();
  };

  // ---- Who is who (specs/readable-fights/): above the darkness of the floor ----
  // What lies around the shape of the pictures. Made once for every set of pictures.
  // color: the light of the player, nothing for an enemy.
  // parts: [sprite, y, flipY]
  var OUT_HALF = 32, OUT_PX = 2;
  Renderer.prototype._outlineArt = function (parts, color) {
    var key = parts.join('|') + color;
    this.outCache = this.outCache || {};
    if (this.outCache[key]) return this.outCache[key];
    if (!parts.every(function (p) { return IS.Sprites.image(p[0]); })) return null; // still loading
    var side = OUT_HALF * 2 * OUT_PX;
    var layer = function (paint) {
      var cv = document.createElement('canvas');
      cv.width = cv.height = side;
      paint(cv.getContext('2d'));
      return cv;
    };
    var shape = layer(function (c) {
      c.translate(side / 2, side / 2);
      c.scale(OUT_PX, OUT_PX);
      parts.forEach(function (p) {
        c.save();
        c.translate(0, p[1]);
        IS.Sprites.draw(c, p[0], { flipY: p[2] });
        c.restore();
      });
    });
    var solid = function (fill) {
      return layer(function (c) {
        c.drawImage(shape, 0, 0);
        c.globalCompositeOperation = 'source-in';
        c.fillStyle = fill;
        c.fillRect(0, 0, side, side);
      });
    };
    this.outCache[key] = layer(function (c) {
      // No line around a tank: a soft shadow parts it from the floor, whatever the floor is.
      // The player also stands in a round pool of light.
      if (color === IS.SIGNS.own) {
        var pool = c.createRadialGradient(side / 2, side / 2, side * 0.16, side / 2, side / 2, side / 2);
        pool.addColorStop(0, IS.SIGNS.own + '80');
        pool.addColorStop(0.5, IS.SIGNS.own + '38');
        pool.addColorStop(1, IS.SIGNS.own + '00');
        c.fillStyle = pool;
        c.fillRect(0, 0, side, side);
      }
      c.shadowColor = 'rgba(0,0,0,0.85)';
      c.shadowBlur = 3 * OUT_PX;
      var black = solid('#000000');
      c.drawImage(black, 0, 0);
      letGo(black);
      c.shadowColor = 'transparent';
      c.globalCompositeOperation = 'destination-out';
      c.drawImage(shape, 0, 0);
    });
    letGo(shape);
    return this.outCache[key];
  };

  Renderer.prototype._drawOutline = function (ctx, parts, color, x, y, angle, scale) {
    var im = this._outlineArt(parts, color);
    if (!im) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(im, -OUT_HALF, -OUT_HALF, OUT_HALF * 2, OUT_HALF * 2);
    ctx.restore();
  };

  // The edges of the screen are dark: a round light without an edge gives a tank its own colours back
  Renderer.prototype._drawLift = function (ctx, x, y, r) {
    var cv = this.liftArt;
    if (!cv) {
      cv = this.liftArt = document.createElement('canvas');
      cv.width = cv.height = 64;
      var c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(140,134,126,1)');
      g.addColorStop(0.5, 'rgba(140,134,126,0.85)');
      g.addColorStop(1, 'rgba(140,134,126,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    }
    ctx.globalCompositeOperation = 'color-dodge';
    ctx.drawImage(cv, x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
  };

  // The shape of a role, 12 px
  Renderer.prototype._drawRoleMark = function (ctx, role, x, y) {
    this.roleArt = this.roleArt || {};
    var cv = this.roleArt[role], side = 15, px = 4; // the sign is 11 wide, its dark edge goes around it
    if (!cv) {
      cv = this.roleArt[role] = document.createElement('canvas');
      cv.width = cv.height = side * px;
      var c = cv.getContext('2d'), path = new Path2D(IS.ROLES[role].glyph);
      c.scale(px, px);
      c.translate((side - 11) / 2, (side - 11) / 2);
      c.scale(11 / 24, 11 / 24);
      c.lineJoin = 'round';
      c.lineWidth = 6;
      c.strokeStyle = '#080506';
      c.stroke(path);
      c.fillStyle = IS.ROLES[role].color;
      c.fill(path);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cv, x - side / 2, y - side / 2, side, side);
  };

  Renderer.prototype._drawSigns = function (ctx, game) {
    var p = game.player, i;
    ctx.save();
    for (i = 0; i < game.enemies.length; i++) {
      var e = game.enemies[i], def = IS.ENEMY_TYPES[e.typeId], boss = e.tier === 'boss';
      if (boss && game.bossEntrance(e) < 1) continue; // his outline would wait for him in his place
      if (e.hp <= 0 || game._offGround(e) || e.x < this.camX - 110 || e.y < this.camY - 110 || e.x > this.camX + game.viewW + 110 || e.y > this.camY + game.viewH + 110) continue;
      // On a dark floor only the near ones are clear: that is its rule
      var far = this.darkFloor ? (Math.hypot(e.x - p.x, e.y - p.y) - 260) / 160 : 0;
      var seen = 1 - 0.75 * Math.max(0, Math.min(1, far));
      var edge = seen * Math.min(0.8, Math.hypot(e.x - p.x, e.y - p.y) / 320);
      if (edge > 0.15) {
        ctx.globalAlpha = edge;
        this._drawLift(ctx, e.x, e.y, e.radius * 2.6);
      }
      ctx.globalAlpha = seen;
      var rank = IS.enemyRank(e.floor, e.circle);
      var parts = [[e.fixed ? 'fort_base' : (boss ? 'boss_' : 'foe_') + e.typeId + '_hull', 0, false]];
      this._drawOutline(ctx, parts, '', e.x, e.y, e.hullAngle, (e.radius / 15) * rank.size);
      if (!boss && !(game.goalView && game.goalView.boss)) {
        var bar = e.hp < e.maxHp || e.tier !== 'normal' ? (e.tier === 'normal' ? 30 : 42) / 2 + 9 : 0;
        this._drawRoleMark(ctx, def.role, e.x - bar, this._signTop(e) - 11);
      }
    }
    ctx.restore();
    if (p.hp > 0) this._drawOutline(ctx, this._chassisParts(p), IS.SIGNS.own, p.x, p.y, p.hullAngle, this._chassisScale(p));

    // A shell that hurts flies above the darkness, with red fire behind it. Nothing covers its picture
    for (i = 0; i < game.projectiles.length; i++) {
      if (!game.projectiles[i].fromPlayer) this._drawHotShell(ctx, game.projectiles[i]);
    }
  };

  Renderer.prototype._drawHotShell = function (ctx, pr) {
    // A boss has shells of his own
    var art = SHOTS[pr.style] || SHOTS.enemy, own = art[0] !== 'shot_enemy', wheel = own && art[3];
    var r = pr.radius, len = own ? r * art[1] : Math.max(18, r * 5), wide = r + 1.5, trail = this._softArt('trail', IS.SIGNS.danger), tail = wheel ? r * 3.2 : len * 2.3;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(pr.x + 2, pr.y + 8, len * 0.32, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(pr.angle);
    for (var n = this.signs > 1 ? 2 : 1; n > 0; n--) this._drawSoftGlow(ctx, IS.SIGNS.danger, len * (wheel ? 0.8 : 0.95));
    // Twice: one layer of the fire is too thin for a bright floor. Inside it is the colour of the effect
    ctx.drawImage(trail, -tail, -wide, tail, wide * 2);
    ctx.drawImage(trail, -tail, -wide, tail, wide * 2);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(this._softArt('trail', pr.color || '#ff9a5a'), -tail * 0.65, -r * 0.7, tail * 0.65, r * 1.4);
    ctx.globalCompositeOperation = 'source-over';
    if (wheel) ctx.rotate(pr.age * 11);
    IS.Sprites.draw(ctx, art[0], { fit: len });
    ctx.restore();
  };

  // A row of kills: a ring of fire that grows with every kill and burns down with the time left
  Renderer.prototype._drawKillRow = function (ctx, game, now) {
    var n = Math.min(15, game.killRow), left = game.killRowTimer / IS.MOMENTS.rowTime;
    if (n < 2 || left <= 0) return;
    var R = 27 + n * 1.3, from = -Math.PI / 2;
    ctx.save();
    ctx.translate(game.player.x, game.player.y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    [[7 + n * 0.5, 0.16, '#ff5a1f'], [2.5 + n * 0.12, 0.75, n >= 10 ? '#ffd9a0' : '#ff9a3d']].forEach(function (l) {
      ctx.lineWidth = l[0];
      ctx.globalAlpha = l[1];
      ctx.strokeStyle = l[2];
      ctx.beginPath();
      ctx.arc(0, 0, R + 0.6 * Math.sin(now * 4), from, from + Math.PI * 2 * left);
      ctx.stroke();
    });
    ctx.restore();
  };

  // The light around an altar: pale, so that the stone and what shines on it keep their own colours
  var ALTAR_LIGHT = {
    shield: 'rgba(190, 220, 255, 0.85)', blood: 'rgba(255, 190, 190, 0.85)', wrath: 'rgba(255, 212, 170, 0.85)', abyss: 'rgba(222, 198, 255, 0.85)'
  };

  // What each altar does now, as a beam from it to those it works on
  Renderer.prototype._drawAltarWork = function (ctx, game, now) {
    var self = this, x0 = this.camX - 20, y0 = this.camY - 20, x1 = this.camX + game.viewW + 20, y1 = this.camY + game.viewH + 20;
    // Most crystals are far away: a beam or a ring that does not touch the screen is not drawn
    var seen = function (ax, ay, bx, by) { return Math.max(ax, bx) > x0 && Math.min(ax, bx) < x1 && Math.max(ay, by) > y0 && Math.min(ay, by) < y1; };
    game.altars.forEach(function (al) {
      var col = (IS.ALTAR_ROLES[al.role] || {}).color, to = [], top = al.y - 15, breath = 0.75 + 0.25 * Math.sin(now * 3 + al.pulse);
      if (al.role === 'shield') to = game.altars.filter(function (o) { return o !== al; });
      if (al.role === 'blood') to = game.enemies.filter(function (e) { return e.hp > 0 && e.hp < e.maxHp && IS.UTILS.dist(al.x, al.y, e.x, e.y) < 260; });
      if (al.role === 'wrath') to = game.raidWarning ? [game.raidWarning] : game.enemies.filter(function (e) { return e.raider; }).slice(0, 4);
      to.forEach(function (o) {
        var y = o.y - (o.role ? 15 : 0);
        if (seen(al.x, top, o.x, y)) self._drawBeam(ctx, al.x, top, o.x, y, col, 5, 0.55 * breath, true);
      });
      if (al.role === 'abyss' && seen(al.x - 220, top - 260, al.x + 220, top + 220)) { // the darkness goes up and spreads over the floor
        for (var k = 0; k < 3; k++) {
          var way = (now * 0.35 + k / 3) % 1;
          ctx.save();
          ctx.translate(al.x, top);
          self._drawSoft(ctx, 'ring', col, 30 + way * 190, 0.5 * (1 - way));
          ctx.restore();
        }
        self._drawBeam(ctx, al.x, top, al.x, top - 260, col, 12, 0.5 * breath, true);
      }
    });
  };

  // The more it is broken, the hotter it glows from inside
  Renderer.prototype._drawHq = function (ctx, hq, now) {
    var left = hq.hp / hq.maxHp;
    ctx.save();
    ctx.translate(hq.x, hq.y);
    IS.Sprites.shadow(ctx, 'prop_hq', 4, 7);
    IS.Sprites.draw(ctx, 'prop_hq', { flash: hq.hitFlash > 0 ? 0.6 : 0, glow: '#ffb070', glowAlpha: 0.7 + 0.15 * Math.sin(now * 3) });
    if (left < 0.75) {
      ctx.globalCompositeOperation = 'lighter';
      this._drawSoft(ctx, 'glow', '#ff7a1e', 44, (0.75 - left) * (0.9 + 0.2 * Math.sin(now * 7)));
      ctx.globalCompositeOperation = 'source-over';
    }
    if (left < 1) this._drawHpBar(ctx, -36, -58, 72, 6, left, '#ff4a3d');
    ctx.restore();
  };

  // A word under or over a thing, as a picture. Until its font has come it is written anew, not kept in another font
  Renderer.prototype._word = function (ctx, word, weight, size, color, y) {
    var font = weight + ' ' + size + 'px "Fira Sans", "Trebuchet MS", sans-serif', write = function (c) {
      c.font = font;
      c.textAlign = 'center';
      c.fillStyle = color;
      c.fillText(word, 0, 0);
    };
    ctx.translate(0, y);
    if (document.fonts && !document.fonts.check(font, word)) write(ctx);
    else this._still(ctx, word + weight + size + color, 64, size + 2, write);
    ctx.translate(0, -y);
  };
  Renderer.prototype._drawAltar = function (ctx, al, now, shieldActive) {
    ctx.save();
    ctx.translate(al.x, al.y);
    var col = (al.roleMeta && al.roleMeta.color) || '#ff3864';
    var p = 0.5 + 0.5 * Math.sin(now * 4 + al.pulse);
    this._drawSoft(ctx, 'glow', col, 40 + p * 8, 0.6);

    // Protective shield dome if a Shield Altar is alive and protecting this altar!
    if (shieldActive && al.role !== 'shield') {
      this._still(ctx, 'dome', 36, 44, function (c) {
        c.strokeStyle = 'rgba(100, 195, 255, 0.72)';
        c.lineWidth = 2.2;
        c.beginPath(); c.arc(0, -8, 34, 0, Math.PI * 2); c.stroke();
      });
    }

    // Every crystal sits in what tells its work: a shield, a bowl of blood, a brazier, a ring of claws
    this._drawPaintedProp(ctx, 'altar_' + (IS.ALTAR_ROLES[al.role] ? al.role : 'wrath'), 20, al.hitFlash > 0, col);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(0, -19); // the middle of what shines
    this._drawSoft(ctx, 'glow', col, 15 + p * 4, 0.2 + 0.25 * p);
    ctx.restore();

    // Tactical Role label
    if (al.roleMeta) {
      this._word(ctx, al.roleMeta.name, 800, 10, col, 39);
    }

    // Health bar
    if (al.hp < al.maxHp) {
      this._drawHpBar(ctx, -20, -50, 40, 5, al.hp / al.maxHp, col);
    }
    ctx.restore();
  };

  Renderer.prototype._drawDropShadow = function (ctx, r) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(1, 9, r, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  var PICKUP_GLOWS = {
    gold: '#ffb300', heal: '#ff4a3d', mana: '#3f9dff', frost_seal: '#6ef2ff', censer: '#ff6a33', reliquary: '#ffd85e'
  };
  Renderer.prototype._drawLootDrop = function (ctx, drop, now, player, unnamed) { // unnamed: the card of the task lies over the field
    var bob = Math.sin(now * 4 + drop.bob) * 2.5;
    ctx.save();
    ctx.translate(drop.x, drop.y);

    if (drop.kind !== 'item') {
      this._drawDropShadow(ctx, 8);
      ctx.translate(0, bob);
      IS.Sprites.draw(ctx, 'drop_' + drop.kind, { glow: PICKUP_GLOWS[drop.kind], glowAlpha: 0.8 });
    } else {
      var rar = IS.RARITIES[drop.data.rarity] || IS.RARITIES.common;
      var beamH = drop.data.rarity === 'mythic' ? 112 : (drop.data.rarity === 'unique' ? 88 : (drop.data.rarity === 'rare' ? 54 : 32));
      // Vertical light beam
      var bg = ctx.createLinearGradient(0, 0, 0, -beamH);
      bg.addColorStop(0, 'rgba(0,0,0,0)'); // no cut at its foot: it is seen through a hull
      bg.addColorStop(0.3, rar.beamColor);
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(-5, -beamH, 10, beamH);

      // The item itself, glowing in its rarity colour
      this._drawDropShadow(ctx, 12);
      ctx.save();
      ctx.translate(0, bob);
      ctx.rotate(-0.5);
      var art = IS.Sprites.forItem(drop.data), own = art === IS.Sprites.lookOf(drop.data); // a unique item lies there larger
      IS.Sprites.draw(ctx, art, { fit: own && drop.data.slot !== 'relic' ? 44 : 30, glow: rar.color });
      ctx.restore();

      // Floating name tag with ▲ ЛУЧШЕ upgrade badge when player is close or item is Rare/Unique/Upgrade
      var d = IS.UTILS.dist(drop.x, drop.y, player.x, player.y);
      var eqSlot = player.equipment && player.equipment[drop.data.slot];
      var isBetter = !!eqSlot && IS.Loot.compareItems(drop.data, eqSlot).sign > 0;
      if (!unnamed && (d < 210 || isBetter || drop.data.rarity === 'mythic' || drop.data.rarity === 'unique' || drop.data.rarity === 'rare')) {
        ctx.font = '700 11px "Fira Sans", "Trebuchet MS", sans-serif';
        var label = (isBetter ? '▲ ' : '') + drop.data.name;
        var tw = ctx.measureText(label).width + 12;
        ctx.fillStyle = isBetter ? 'rgba(12, 28, 14, 0.92)' : 'rgba(10, 7, 8, 0.85)';
        var top = (own ? -36 : -26) + bob;
        ctx.fillRect(-tw / 2, top, tw, 16);
        ctx.strokeStyle = isBetter ? '#6eff80' : rar.color;
        ctx.lineWidth = isBetter ? 1.5 : 1;
        ctx.strokeRect(-tw / 2, top, tw, 16);
        ctx.fillStyle = isBetter ? '#7bff8d' : rar.color;
        ctx.textAlign = 'center';
        ctx.fillText(label, 0, top + 12);
      }
    }
    ctx.restore();
  };

  Renderer.prototype._drawPlayerTank = function (ctx, p, now) {
    ctx.save();
    ctx.translate(p.x, p.y);

    // Subtle golden sanctuary aura if Eagle Aura equipped
    if (p.stats.eagleAura > 0) {
      this._drawSoft(ctx, 'ring', '#ffd250', 29 + Math.sin(now * 4) * 2, 0.4);
    }

    // Commander Level 3+: Subtle Periodic Tactical Radar Sweep Ping (+visionRadius visual!)
    var cmdUnlockedLive = !p.isCrewMemberUnlocked || p.isCrewMemberUnlocked('commander');
    var cmdLvlLive = (cmdUnlockedLive && p.crew && p.crew.commander && p.crew.commander.level) || 0;
    if (cmdLvlLive >= 3) {
      var pingPhase = (now * 0.42) % 1;
      if (pingPhase < 0.55) {
        var pr = 22 + (pingPhase / 0.55) * 48;
        this._drawSoft(ctx, 'ring', '#ffd85e', pr, (1 - pingPhase / 0.55) * 0.4);
      }
    }

    // Driver Perk "Iron Momentum": Shimmering Forward Kinetic Deflector Arc while moving!
    if (p.isMoving && p.hasPerk && p.hasPerk('driver', 'iron_momentum')) {
      ctx.save();
      ctx.rotate(p.hullAngle);
      this._drawSoft(ctx, 'arc', '#6ee0ff', 30, 0.65 + 0.1 * Math.sin(now * 4));
      ctx.restore();
    }

    // Driver Perk "Nitro Leech": Vampiric Crimson Ram Blaze during Dash!
    if (p.dashTimer > 0 && p.hasPerk && p.hasPerk('driver', 'nitro_leech')) {
      ctx.save();
      ctx.rotate(p.hullAngle);
      this._drawSoft(ctx, 'arc', '#ff3e5c', 32, 0.95);
      ctx.restore();
    }

    // Loader Perk "Auto Aegis": Orbiting Standby Emergency Shield Hex when ready!
    if (p.hasPerk && p.hasPerk('loader', 'auto_aegis') && (p.autoAegisCd || 0) <= 0) {
      this._drawSoft(ctx, 'ring', '#73c2ff', 29, 0.4 + 0.14 * Math.sin(now * 5));
    }

    // Level-Up Expanding Golden Shockwave!
    if (p.levelShockwave > 0) {
      var swProg = 1 - p.levelShockwave;
      this._drawSoft(ctx, 'ring', '#ffd85e', 25 + swProg * 210, p.levelShockwave * 0.9);
      this._drawSoft(ctx, 'glow', '#ffd85e', 60, p.levelShockwave * 0.5);
    }

    // Frost Nova Expanding Icy Crystal Ring!
    if (p.frostNovaWave > 0) {
      var fnProg = 1 - p.frostNovaWave;
      var fnR = 20 + fnProg * 225;
      this._drawSoft(ctx, 'bubble', '#8cf5ff', fnR, p.frostNovaWave * 0.8);
      for (var fc = 0; fc < 16; fc++) {
        ctx.save();
        ctx.rotate(fc * Math.PI / 8 + 0.2);
        ctx.translate(fnR * (0.84 + 0.06 * (fc % 3)), 0);
        ctx.globalAlpha = Math.min(1, p.frostNovaWave * 1.4);
        IS.Sprites.draw(ctx, 'shot_frost', { fit: 24 + (fc % 3) * 5 });
        ctx.restore();
      }
    }

    // Overcharge Golden-Cyan Lightning Aura!
    if (p.overchargeTimer > 0) {
      this._drawSoft(ctx, 'ring', '#8ef0ff', 31 + Math.sin(now * 5), 0.7);
      for (var oc = 0; oc < 3; oc++) {
        ctx.save();
        ctx.rotate(now * 5 + oc * 2.09);
        ctx.translate(29, 0);
        this._drawSoft(ctx, 'glow', oc === 1 ? '#ffe07a' : '#b6f6ff', 6, 1);
        ctx.restore();
      }
    }

    // Level-Up Talent: Infernal Fire Aura ring!
    if (p.stats.fireAuraLevel > 0) {
      var auraR = 72 + p.stats.fireAuraLevel * 18;
      this._drawSoft(ctx, 'ring', '#ff7a28', auraR, 0.32 + 0.06 * Math.sin(now * 7));
      // Tongues of flame stand along the true edge of the aura
      var tongues = 14 + p.stats.fireAuraLevel * 4;
      for (var fa = 0; fa < tongues; fa++) {
        ctx.save();
        ctx.rotate(now * 0.35 + fa * Math.PI * 2 / tongues);
        ctx.translate(auraR * 0.9, 0);
        ctx.rotate(Math.PI / 2);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.6;
        this._drawFlame(ctx, '#ff8a2e', now + fa * 0.41, 0.8);
        ctx.restore();
      }
    }

    // Dash flame trail aura
    if (p.dashTimer > 0) {
      ctx.save();
      ctx.rotate(p.hullAngle);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.8;
      ctx.drawImage(this._softArt('trail', '#ff8223'), -72, -17, 72, 34);
      this._drawSoft(ctx, 'glow', '#ff8223', 34, 0.7);
      ctx.restore();
    }

    // У знамени: golden light under the tank beside the Eagle
    if (p.nearEagleBuff && p.hasPerk('commander', 'banner')) this._drawSoft(ctx, 'glow', '#ffcf4a', 46, 0.6);

    // 1. Hull, Treads, Turret, Cannon & Relic visual evolution (driven by Equipment + Upgrades + Level + Talents!)
    this.drawPlayerChassis(ctx, p, now, false);

    // 3. Arcane Shield Dome / Helmet Invulnerability
    if (p.cover) {
      this._drawSoft(ctx, 'bubble', '#ffd84a', 33 + Math.sin(now * 4), Math.min(0.95, p.cover.left * 2.5));
      // Из-за щита: a second bright rim while the gun fires faster
      if (p.hasPerk('commander', 'behind_shield')) this._drawSoft(ctx, 'ring', '#fff0b0', 26 + 1.5 * Math.sin(now * 6), Math.min(0.9, p.cover.left * 2.5));
    }
    if (!p.cover && p.invulnTimer > 0) {
      this._drawSoft(ctx, 'bubble', '#ffd84a', 31 + Math.sin(now * 4), 0.9);
    } else if (!p.cover && p.shieldTimer > 0) {
      this._drawSoft(ctx, 'bubble', '#5fb4ff', 30 + 0.7 * Math.sin(now * 4), 0.9);
    }

    // Задержать дыхание: a ring of cold air closes around the tank until the charge is full
    if (p.holds && p.charge > 0 && p.charge < 1) this._drawSoft(ctx, 'ring', '#bff4ff', 68 - 40 * p.charge, 0.25 + 0.55 * p.charge);

    // 4. Orbiting Combat Drones!
    if (p.stats.droneCount > 0) {
      for (var di = 0; di < p.stats.droneCount; di++) {
        var da = p.droneAngle + (Math.PI * 2 / p.stats.droneCount) * di;
        var dx = Math.cos(da) * 40;
        var dy = Math.sin(da) * 40;
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(dx + 3, dy + 10, 7, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(dx, dy + Math.sin(now * 4 + di * 2) * 1.2);
        ctx.rotate(da);
        IS.Sprites.draw(ctx, 'fx_drone', { glow: '#5cf2ff', glowAlpha: 0.5 });
        ctx.restore();
      }
    }

    ctx.restore();
  };

  Renderer.prototype._drawShadedBarrel = function (ctx, x, yCenter, len, thick, darkCol, midCol, lightCol, accentCol) {
    var half = thick / 2;
    // Cylindrical 3D metallic shading (dark underside -> bright upper specular -> mid top)
    var bg = ctx.createLinearGradient(0, yCenter - half, 0, yCenter + half);
    bg.addColorStop(0, darkCol || '#14171d');
    bg.addColorStop(0.28, lightCol || '#6c7788');
    bg.addColorStop(0.55, midCol || '#333a46');
    bg.addColorStop(1, '#0b0c10');

    // Armored gun mantlet / recoil sleeve at breech
    var sleeveLen = Math.min(len * 0.34, 7.5);
    ctx.fillStyle = darkCol || '#161920';
    ctx.fillRect(x - 1, yCenter - half - 1.1, sleeveLen + 1, thick + 2.2);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 0.6;
    ctx.strokeRect(x - 1, yCenter - half - 1.1, sleeveLen + 1, thick + 2.2);

    // Main cylindrical tube
    ctx.fillStyle = bg;
    ctx.fillRect(x + sleeveLen * 0.6, yCenter - half, len - sleeveLen * 0.6, thick);

    // Mid-barrel thermal collar band
    ctx.fillStyle = accentCol || '#b89b6a';
    ctx.fillRect(x + len * 0.56, yCenter - half - 0.5, 2.4, thick + 1);

    // Bore opening shadow
    ctx.fillStyle = '#070709';
    ctx.fillRect(x + len - 1.2, yCenter - half * 0.55, 1.5, thick * 0.55 * 2);
  };

  // Player tank from painted layers: tracks, armour, class body, gun, relic. The item
  // kind picks the picture, the rarity colours its glow. A layer still loading is left out.
  // How far before the axis of the turret its hatch is painted; with two hatches, the middle between them.
  // The relic closes the hatch, so it lies exactly on it
  var HATCH = Renderer.HATCH = {
    gun_standard: 0.45, gun_acid: -0.3, gun_drill: 0.7, gun_disc: 0.5, gun_ball: -2.4, gun_rockets: 1.4, gun_mortar: -2.25,
    gun_beam: -2.65, gun_orb: -2.9, gun_shard: 0.85, gun_harpoon: -0.7, gun_flame: 1.3, gun_frost: 0.8, gun_gatling: -1.7,
    gun_heavy: -1.3, gun_lightning: -0.9, gun_plasma: -2.7, gun_rail: -0.75, gun_shotgun: -0.25, gun_twin: -1.4
  };
  Renderer.prototype._drawPaintedChassis = function (ctx, p, now, isPreview, gear, x) {
    var S = IS.Sprites;
    var eq = p.equipment || {};
    var parts = this._chassisParts(p), trkId = parts[0][0], armId = parts[2][0], bodyId = parts[3][0];
    var gunId = this._gunOf(p), relId = S.forItem(eq.relic) || 'relic_seal';

    var flash = isPreview ? 0 : this._hitLight(p, now);
    // The paint of the profile; the paint shop shows a tank with a paint of its own
    var paint = IS.paint(p.paint !== undefined ? p.paint : (IS.game && IS.game.meta ? IS.game.meta.paint : ''));
    var stage = isPreview === 'stage', big = isPreview === 'window' || stage; // stage: a large one that stands aslant
    // Only the relic shines when it is better than common: a glow around the hull, the tracks and
    // the gun was one more coloured line in the shape of the tank
    var relGlow = eq.relic && eq.relic.rarity !== 'common' && IS.RARITIES[eq.relic.rarity] ? IS.RARITIES[eq.relic.rarity].color : null;
    var pulse = 0.7 + 0.2 * Math.sin(now * 3);

    ctx.save();
    var hullA = big && !stage ? -Math.PI / 2 : (isPreview ? -Math.PI / 4 : p.hullAngle);
    ctx.rotate(hullA);
    // The light comes from above left, whichever way the tank is turned
    var shX = 2.5 * Math.cos(hullA) + 3.5 * Math.sin(hullA), shY = 3.5 * Math.cos(hullA) - 2.5 * Math.sin(hullA);
    S.shadow(ctx, armId, shX, shY);
    // Exhaust flame grows with the driver's level and the dash
    if (!isPreview && (p.dashTimer > 0 || (p.isMoving && (x.drvLvl >= 2 || p.hotRun)))) {
      for (var e = -1; e <= 1; e += 2) {
        ctx.save();
        ctx.translate(-18, e * 6);
        ctx.rotate(-Math.PI / 2);
        this._drawFlame(ctx, '#ff8a2e', now * 1.6 + e * 0.3, p.dashTimer > 0 ? 1.1 : 0.5 + 0.18 * (p.hotRun || 0)); // Жаркий ход: the more burn, the longer
        ctx.restore();
      }
    }
    for (var s = -1; s <= 1; s += 2) {
      ctx.save();
      ctx.translate(0, parts[s < 0 ? 0 : 1][1]);
      S.draw(ctx, trkId, { large: big, flash: flash, flipY: s > 0 });
      ctx.restore();
    }
    // Armour goes under the body and shows around it, so the class stays recognisable
    S.draw(ctx, armId, { large: big, paint: paint, flash: flash });
    S.draw(ctx, bodyId, { large: big, paint: paint, flash: flash });
    if (x.bulldozer) {
      ctx.save();
      ctx.translate(23, 0);
      S.draw(ctx, 'kit_teeth', { large: big, flash: flash });
      ctx.restore();
    }
    ctx.restore();

    var rec = isPreview ? 0 : p.recoil;
    ctx.save();
    ctx.rotate(big ? hullA + (stage ? 0.5 : 0) : isPreview ? (-Math.PI / 4 + Math.sin(now * 1.1) * 0.38) : p.turretAngle);
    if (x.multishot >= 1) {
      this._drawShadedBarrel(ctx, 2 - rec * 0.7, -10.8, 14.5, 3.0, '#181c24', '#37404f', '#728096', '#d9a441');
      this._drawShadedBarrel(ctx, 2 - rec * 0.7, 10.8, 14.5, 3.0, '#181c24', '#37404f', '#728096', '#d9a441');
    }
    ctx.save();
    ctx.translate(-rec * 0.6, 0);
    S.draw(ctx, gunId, { large: big, paint: paint, gun: true, flash: flash });
    ctx.restore();
    if (x.temper >= 3) {
      ctx.fillStyle = x.temper >= 9 ? '#ff7b29' : (x.temper >= 6 ? '#ffd85e' : '#73d4ff');
      ctx.globalAlpha = 0.75 + 0.12 * Math.sin(now * 3);
      ctx.fillRect(10 - rec, -0.9, 10, 1.8);
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.translate((HATCH[gunId] || 0) - rec * 0.6, 0); // the recoil moves it together with the turret
    S.draw(ctx, relId, { large: big, glow: relGlow, glowAlpha: pulse });
    ctx.restore();
    this._drawTurretGear(ctx, gear, now, isPreview);
    if (!isPreview && p.charge > 0) this._drawCharge(ctx, p.charge, S.muzzle(gunId) - rec, now);
    this._drawMuzzleFlash(ctx, p, S.muzzle(gunId) - rec, isPreview);
    ctx.restore();

    if (!isPreview && p.equipFx > 0) {
      ctx.save();
      ctx.globalAlpha = p.equipFx * 0.9;
      ctx.strokeStyle = p.equipFxColor;
      ctx.lineWidth = 1 + p.equipFx * 4;
      ctx.beginPath();
      ctx.arc(0, 0, 24 + (1 - p.equipFx) * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  };

  // Ice light fills the barrel of the sniper from the turret to the muzzle
  Renderer.prototype._drawCharge = function (ctx, charge, muzzle, now) {
    var from = 5, tip = from + (muzzle - from) * charge;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    [[5, 'rgba(60, 190, 255, 0.45)'], [1.8, 'rgba(225, 252, 255, 0.95)']].forEach(function (l) {
      ctx.lineWidth = l[0];
      ctx.strokeStyle = l[1];
      ctx.beginPath();
      ctx.moveTo(from, 0);
      ctx.lineTo(tip, 0);
      ctx.stroke();
    });
    if (charge >= 1) {
      ctx.translate(muzzle, 0);
      this._drawSoft(ctx, 'glow', '#7fe9ff', 15 + 2 * Math.sin(now * 8), 0.95);
    }
    ctx.restore();
  };

  // Flames on their way from a burning enemy to the next one
  // What the cards of the tanks put on the ground: a ring of cold, a wave of fire, current, a repair arm
  Renderer.prototype._drawCards = function (ctx, game, now) {
    var p = game.player, self = this, i, a;
    if (p.coldRing > 0 && p.talents.ice_cold) {
      var reach = p.card('ice_cold', 'reach') * (0.7 + 0.3 * p.coldRing);
      ctx.save();
      ctx.translate(p.x, p.y);
      this._drawSoft(ctx, 'ring', '#8ef6ff', reach, 0.5 * p.coldRing);
      this._drawSoft(ctx, 'glow', '#5fc8ff', reach, 0.28 * p.coldRing);
      for (i = 0; i < 8; i++) {
        a = i * Math.PI / 4 + 0.2;
        ctx.save();
        ctx.translate(Math.cos(a) * reach * 0.84, Math.sin(a) * reach * 0.84);
        ctx.rotate(a);
        ctx.globalAlpha = 0.85 * p.coldRing;
        IS.Sprites.draw(ctx, 'shot_shard', { fit: 30 });
        ctx.restore();
      }
      ctx.restore();
    }
    var w = game.fireWave;
    if (w) {
      var fade = Math.min(1, (p.card('pyro_wave', 'reach') - w.r) / 160), n = Math.min(44, Math.round(w.r / 9) + 8);
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.globalCompositeOperation = 'lighter';
      this._drawSoft(ctx, 'arc', '#ff6a1f', w.r * 1.08, 0.75 * fade);
      for (i = 0; i < n; i++) {
        a = i / n * Math.PI * 2 + (i % 3) * 0.05;
        ctx.save();
        ctx.rotate(a);
        ctx.translate(w.r * (0.94 + 0.05 * (i % 3)), 0);
        ctx.globalAlpha = 0.9 * fade;
        IS.Sprites.draw(ctx, 'shot_flame', { fit: 40 + 9 * (i % 3) });
        ctx.restore();
      }
      ctx.restore();
    }
    game.wires.forEach(function (l) {
      self._drawBeam(ctx, l.x1, l.y1, l.x2, l.y2, '#8f6bff', 3.5, 0.5 + 0.1 * Math.sin(now * 9));
      self._drawBolt(ctx, l.x1, l.y1, l.x2, l.y2, '#c3a6ff', 3, 0.85, game.ui.isModalOpen());
    });
    if (p.armFrom) this._drawBeam(ctx, p.armFrom.x, p.armFrom.y, p.x, p.y, '#6dffb0', 4, 0.6 + 0.15 * Math.sin(now * 7), true);
  };

  Renderer.prototype._drawFireJump = function (ctx, j) {
    var k = 1 - j.life / j.maxLife;
    for (var i = 0; i < 4; i++) {
      var at = Math.min(1, k * 1.5 - i * 0.14);
      if (at <= 0) continue;
      ctx.save();
      ctx.translate(j.x1 + (j.x2 - j.x1) * at, j.y1 + (j.y2 - j.y1) * at - Math.sin(at * Math.PI) * 7);
      ctx.rotate(at * 5 + i);
      ctx.globalAlpha *= Math.min(1, j.life / 0.12) * (1 - i * 0.18);
      IS.Sprites.draw(ctx, 'shot_flame', { fit: 21 - i * 3 });
      ctx.restore();
    }
  };

  // The engineer's turret on tracks. Dug in, it stands on four legs.
  Renderer.prototype._drawSuite = function (ctx, t) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(2, 3, 16, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(t.hull);
    if (t.dug > 0) IS.Sprites.draw(ctx, 'suite_legs', { scale: 0.55 + 0.45 * t.dug });
    IS.Sprites.draw(ctx, 'suite_base');
    if (IS.game.player.currentTimer > 0) this._drawSoft(ctx, 'ring', '#b48cff', 17 + 1.5 * Math.sin(this.now * 6), 0.95); // Двойной ток
    ctx.rotate(t.angle - t.hull);
    if (t.muzzleFlash > 0) ctx.translate(-1.5, 0);
    IS.Sprites.draw(ctx, 'suite_gun');
    if (t.muzzleFlash > 0) {
      ctx.translate(18, 0);
      this._drawSoft(ctx, 'glow', '#c3a6ff', 11, 0.95);
    }
    ctx.restore();
  };

  // Tank visibly grows with level, hull rarity and upgrades
  var RARITY_STEP = { common: 0, magic: 1, rare: 2, unique: 3, mythic: 4 };
  Renderer.prototype._chassisScale = function (p) {
    var hull = p.equipment && p.equipment.hull, upgrades = p.getTotalUpgradeLevels ? p.getTotalUpgradeLevels() : 0;
    return 1 + Math.min(0.22, (p.level - 1) * 0.018 + ((hull && RARITY_STEP[hull.rarity]) || 0) * 0.035 + upgrades * 0.005);
  };

  // Pictures of the hull, as _drawPaintedChassis puts them: [sprite, y, flipY]
  Renderer.prototype._chassisParts = function (p) {
    var eq = p.equipment || {}, tracks = IS.Sprites.forItem(eq.tracks) || 'tracks_steel', armour = IS.Sprites.forItem(eq.hull) || 'armor_riveted';
    // The armour covers ordinary tracks. Unique ones stand further out: their fire is seen at its edge
    var out = tracks === IS.Sprites.lookOf(eq.tracks) ? IS.Sprites.half(armour) - 0.5 : 13.5;
    return [[tracks, -out, false], [tracks, out, true], [armour, 0, false],
      ['body_' + (p.classId === 'cryo_sniper' ? 'cryo' : (p.classId || 'paladin')), 0, false]];
  };

  Renderer.prototype._gunOf = function (p) {
    var gun = p.equipment && p.equipment.cannon;
    return gun && IS.Sprites.lookOf(gun) ? IS.Sprites.forItem(gun) : 'gun_' + ((p.stats && p.stats.cannonStyle) || 'standard');
  };

  // All parts of the tank as it is worn now, with the own pictures of its unique items that are still on their way
  Renderer.prototype.wornParts = function (p) {
    var eq = p.equipment || {}, S = IS.Sprites;
    return this._chassisParts(p).map(function (part) { return part[0]; }).concat(
      this._gunOf(p), S.forItem(eq.relic) || 'relic_seal', 'kit_pennant', 'kit_teeth',
      Object.keys(eq).map(function (slot) { return S.lookOf(eq[slot]); }).filter(Boolean));
  };

  // The worn tank for the window, gun up, the turret in the middle. size: side of the square canvas in its own pixels.
  Renderer.prototype.drawWornTank = function (ctx, p, size) {
    // The longest gun reaches 39 units from the middle
    var k = size / 80 / this._chassisScale(p);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.scale(k, k);
    this.drawPlayerChassis(ctx, p, 0, 'window');
    ctx.restore();
  };

  // isPreview: true for a small sample, 'window' for the large tank between the worn items,
  // 'stage' for the large one in a window that shows a paint
  Renderer.prototype.drawPlayerChassis = function (ctx, p, now, isPreview) {
    var eq = p.equipment || {};
    var multishotStacks = (p.talents && p.talents.multishot) || 0;
    var temper = (eq.cannon && eq.cannon.temper) || 0;

    // Crew Levels & Perks (only RECRUITED crew members visibly upgrade the tank model!)
    var crew = p.crew || {};
    var isRec = function (cid) { return !p.isCrewMemberUnlocked || p.isCrewMemberUnlocked(cid); };
    var cmdLvl = (isRec('commander') && crew.commander) ? crew.commander.level : 0;
    var gunLvl = (isRec('gunner') && crew.gunner) ? crew.gunner.level : 0;
    var drvLvl = (isRec('driver') && crew.driver) ? crew.driver.level : 0;
    var ldrLvl = (isRec('loader') && crew.loader) ? crew.loader.level : 0;
    var hasP = function (cid, pid) { return !!(p.hasPerk && p.hasPerk(cid, pid)); };
    var hasBulldozer = hasP('driver', 'bulldozer');
    var hasEagleBless = hasP('commander', 'eagle_blessing');
    var hasInfernoCrits = hasP('gunner', 'inferno_crits');
    var hasApShells = hasP('gunner', 'ap_shells');
    var hasRicochetPerk = hasP('gunner', 'ricochet_shot');
    var hasRapidCycle = hasP('loader', 'rapid_cycle');
    var hasTwinMortar = hasP('loader', 'twin_mortar');
    var hasAutoAegis = hasP('loader', 'auto_aegis');

    var gear = {
      gunLvl: gunLvl, ldrLvl: ldrLvl, cmdLvl: cmdLvl,
      laserCol: hasInfernoCrits ? '#ff6a2b' : (hasApShells ? '#7cf6ff' : (hasRicochetPerk ? '#ffd85e' : '#ff4258')),
      hasRapidCycle: hasRapidCycle, hasTwinMortar: hasTwinMortar, hasAutoAegis: hasAutoAegis, hasEagleBless: hasEagleBless,
      banner: !isPreview && p.nearEagleBuff && hasP('commander', 'banner') // his pennant shines beside the Eagle
    };

    var scale = this._chassisScale(p);

    ctx.save();
    ctx.scale(scale, scale);

    this._drawPaintedChassis(ctx, p, now, isPreview, gear, { temper: temper, multishot: multishotStacks, bulldozer: hasBulldozer, drvLvl: drvLvl });
    ctx.restore();
  };

  // Crew levels and perks shown on the turret, over the painted gun.
  Renderer.prototype._drawTurretGear = function (ctx, gear, now, isPreview) {
    var gunLvl = gear.gunLvl;
    var laserCol = gear.laserCol;
    var ldrLvl = gear.ldrLvl;
    var hasRapidCycle = gear.hasRapidCycle;
    var hasTwinMortar = gear.hasTwinMortar;
    var hasAutoAegis = gear.hasAutoAegis;
    var hasEagleBless = gear.hasEagleBless;
    var cmdLvl = gear.cmdLvl;

    // Gunner Level 2+: Sleek Optical Laser Target Designator Beam along turret aim!
    if (gunLvl >= 2) {
      var lLen = isPreview ? 22 : (48 + Math.min(44, (gunLvl - 2) * 14));
      var lGrad = ctx.createLinearGradient(6, 4.0, 6 + lLen, 4.0);
      lGrad.addColorStop(0, laserCol);
      lGrad.addColorStop(1, 'rgba(255, 80, 60, 0)');
      ctx.save();
      ctx.globalAlpha = gunLvl >= 4 ? 0.62 : 0.42;
      ctx.strokeStyle = lGrad;
      ctx.lineWidth = gunLvl >= 4 ? 1.45 : 1.0;
      ctx.beginPath();
      ctx.moveTo(6.5, 4.0);
      ctx.lineTo(6.5 + lLen, 4.0);
      ctx.stroke();
      ctx.restore();
    }

    // Loader Level 2+: Mounted Runic Capacitor Coils on rear turret cheeks!
    if (ldrLvl >= 2) {
      var coilPulse = 0.75 + 0.2 * Math.sin(now * (hasRapidCycle ? 5 : 3));
      var coilCol = hasRapidCycle ? '#9ceeff' : '#6cb8ff';
      for (var lc = -1; lc <= 1; lc += 2) {
        var cy = lc * 7.8;
        ctx.fillStyle = '#1b2030';
        ctx.fillRect(-10.2, cy - 1.6, 5.2, 3.2);
        ctx.fillStyle = coilCol;
        ctx.globalAlpha = coilPulse;
        ctx.fillRect(-9.4, cy - 0.9, 1.5, 1.8);
        ctx.fillRect(-6.8, cy - 0.9, 1.5, 1.8);
        ctx.globalAlpha = 1;
      }
    }

    // Loader Perk "Twin Mortar": Twin miniature brass mortar tubes on rear bustle!
    if (hasTwinMortar) {
      ctx.fillStyle = '#5c4526';
      ctx.strokeStyle = '#ffd85e';
      ctx.lineWidth = 0.7;
      for (var mt = -1; mt <= 1; mt += 2) {
        ctx.beginPath();
        ctx.arc(-11.4, mt * 3.4, 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#140c0a';
        ctx.beginPath();
        ctx.arc(-11.4, mt * 3.4, 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5c4526';
      }
    }

    // Loader Perk "Auto Aegis" preview indicator ring on cupola
    if (isPreview && hasAutoAegis) {
      ctx.strokeStyle = 'rgba(115, 194, 255, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(-1.6, 0, 7.6, now * 1.4, now * 1.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Commander Perk "Eagle Blessing": Golden Sacred Sigil ring around cupola
    if (hasEagleBless) {
      ctx.strokeStyle = 'rgba(255, 224, 110, 0.78)';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(-1.6, 0, 6.7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Commander of level 2 and more: his pennant on a short mast behind the hatch. It grows with him
    if (cmdLvl >= 2) {
      ctx.save();
      ctx.translate(-8.6, -6.4);
      ctx.rotate(Math.sin(now * 7.5) * 0.12);
      ctx.scale(1, 1 + 0.12 * Math.cos(now * 6.2));
      IS.Sprites.draw(ctx, 'kit_pennant', { large: isPreview === 'window' || isPreview === 'stage', scale: (cmdLvl >= 4 ? 1 : 0.75) * (gear.banner ? 1.35 : 1), glow: gear.banner ? '#ffd250' : null });
      ctx.restore();
    }
  };

  // mBase: distance from the turret centre to the muzzle.
  Renderer.prototype._drawMuzzleFlash = function (ctx, p, mBase, isPreview) {
    // Directional HD Spiky Muzzle Blast Cone in combat!
    if (!isPreview && p.muzzleFlash > 0) {
            var mLen = 14 + (p.stats.projSizeBonus || 0) * 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#ff9c38';
      ctx.beginPath();
      ctx.moveTo(mBase, -4);
      ctx.lineTo(mBase + mLen + 6, 0);
      ctx.lineTo(mBase, 4);
      ctx.lineTo(mBase + mLen * 0.55, 8);
      ctx.lineTo(mBase + 2, 0);
      ctx.lineTo(mBase + mLen * 0.55, -8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fffbe0';
      ctx.beginPath();
      ctx.moveTo(mBase, -2.5);
      ctx.lineTo(mBase + mLen, 0);
      ctx.lineTo(mBase, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  };

  Renderer.prototype._drawTurret = function (ctx, t, now) {
    if (t.body) { // an elite that fights for the player
      ctx.save();
      ctx.translate(t.x, t.y);
      this._drawSoft(ctx, 'ring', '#ffd85e', t.radius + 12, Math.min(1, t.life) * (0.8 + 0.2 * Math.sin(now * 6)));
      ctx.restore();
      t.body.hitFlash = t.hitFlash;
      this._drawEnemyTank(ctx, t.body, now, false);
      return;
    }
    if (t.suite) this._drawSuite(ctx, t);
    else if (t.forge) this._drawForgeGun(ctx, t);
    else if (t.machine) this._drawMachine(ctx, t, now); // js/places.js
    else this._drawTower(ctx, t);

    // Live Defense Turret HP Bar (shown when damaged!)
    if (t.maxHp && t.hp < t.maxHp) {
      ctx.save();
      var bw = 28;
      var pct = Math.max(0, t.hp / t.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.82)';
      ctx.fillRect(t.x - bw / 2, t.y - 24, bw, 4);
      ctx.fillStyle = pct > 0.45 ? '#6eff80' : '#ff6b42';
      ctx.fillRect(t.x - bw / 2, t.y - 24, bw * pct, 4);
      ctx.restore();
    }
  };

  // The gun over the fire of a captured forge
  Renderer.prototype._drawForgeGun = function (ctx, t) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.angle);
    IS.Sprites.draw(ctx, 'tower_gun', { scale: 0.85 });
    if (t.muzzleFlash > 0) {
      ctx.translate(20, 0);
      this._drawSoft(ctx, 'glow', '#ffd27a', 12, 0.9);
    }
    ctx.restore();
  };

  Renderer.prototype._drawTower = function (ctx, t) {
    ctx.save();
    ctx.translate(t.x, t.y);

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.arc(2, 3, 14.5, 0, Math.PI * 2);
    ctx.fill();

    IS.Sprites.draw(ctx, 'tower_base', { glow: t.permanent ? '#ffd85e' : null });

    // Remaining lifetime ring (permanent Citadel turrets display golden fortress halo!)
    if (t.permanent) {
      ctx.strokeStyle = 'rgba(255, 216, 94, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 16.5, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      var ratio = Math.max(0, t.life / t.maxLife);
      ctx.strokeStyle = '#ffd85e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 16.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
    }

    ctx.rotate(t.angle);
    IS.Sprites.draw(ctx, 'tower_gun');

    if (t.muzzleFlash > 0) {
      ctx.fillStyle = '#fff5b8';
      ctx.beginPath();
      ctx.arc(19.5, -4, 4.2, 0, Math.PI * 2);
      ctx.arc(19.5, 4, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  // Armour kit that shows how far the enemy has grown by this floor.
  Renderer.prototype._drawRankHull = function (ctx, hull, rank, hit) {
    var art = this._rankHull(hull, rank);
    if (!art) return;
    var m = IS.Sprites.MANIFEST[hull], k = m[0] / art.long, smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(art, -(art.width - 2 * art.pad) * k * m[1] - art.pad * k, -(art.height - 2 * art.pad) * k * m[2] - art.pad * k, art.width * k, art.height * k);
    ctx.imageSmoothingEnabled = smooth;
    if (hit > 0) IS.Sprites.white(ctx, hull, hit);
  };

  // The hull with the light of its rank under it and the plates of the rank on it, in one picture. The plates are cut to
  // the shape of the hull: the rank is seen and the shape stays its own. Made once for every hull and rank of a floor.
  Renderer.prototype._rankHull = function (hull, rank) {
    this.rankHulls = this.rankHulls || {};
    var key = hull + rank.kit + rank.glow;
    if (this.rankHulls[key]) return this.rankHulls[key];
    var im = IS.Sprites.image(hull), plates = rank.kit ? IS.Sprites.image('rank_' + rank.kit) : null;
    if (!im || rank.kit && !plates) return null;
    var cv = document.createElement('canvas'), c = cv.getContext('2d'), w = im.width, h = im.height, light = rank.glow && IS.Sprites.outline(hull, rank.glow);
    cv.long = Math.max(w, h);
    cv.pad = light ? light.pad : 0;
    cv.width = w + cv.pad * 2;
    cv.height = h + cv.pad * 2;
    if (plates) {
      c.drawImage(im, cv.pad, cv.pad);
      c.globalCompositeOperation = 'source-in';
      c.drawImage(plates, cv.pad - 1, cv.pad - 1, w + 2, h + 2);
      c.globalCompositeOperation = 'destination-over';
    }
    c.drawImage(im, cv.pad, cv.pad);
    c.globalCompositeOperation = 'destination-over';
    c.globalAlpha = 0.8;
    if (light) c.drawImage(light.img, 0, 0, cv.width, cv.height);
    this.rankHulls[key] = cv;
    return cv;
  };

  // A round place that will be hit, as light on the floor: strong at its edge, gone behind it. r0: a safe middle. k: the
  // inner light runs out to the edge and comes there with the blow, from: where it starts. A small place only grows
  // brighter: a light that runs in it looks like one more ring. rgb: another colour
  Renderer.prototype._drawDisc = function (ctx, x, y, r0, r, k, still, rgb, from) {
    from = Math.max(r0, from || 0);
    k = Math.max(0, Math.min(1, k));
    rgb = 'rgba(' + (rgb || '255, 45, 35') + ', ';
    var more = this.signs || 1, rim = (still ? 0.4 : 0.26) * more, light = (still ? 0.28 : 0.2) * more;
    (r - r0 < 90 ? [[r, (0.12 + 0.2 * k) * more, rim + light * k, 0.9]] : [[r, 0.06, rim, 0.93], [from + (r - from) * k, 0, light, 0.6 + 0.32 * k * k]]).forEach(function (part) {
      var far = part[0], in0 = r0 / far, at = function (q) { return in0 + (1 - in0) * q; };
      if (far - r0 < 1) return;
      var g = ctx.createRadialGradient(x, y, 0, x, y, far);
      g.addColorStop(in0, rgb + (r0 ? 0 : part[1]) + ')');
      if (r0) g.addColorStop(at(0.1), rgb + part[2] * 0.7 + ')'); // the edge of the safe middle
      g.addColorStop(at(part[3] * 0.6), rgb + (part[1] + part[2]) / 2.6 + ')');
      g.addColorStop(at(part[3]), rgb + part[2] + ')');
      g.addColorStop(1, rgb + '0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, far, 0, Math.PI * 2);
      if (r0) ctx.arc(x, y, r0, 0, Math.PI * 2, true);
      ctx.fill();
    });
  };

  // The warning of an attack (IS.STRIKES): the line of a sniper, the lane of a scout, the circle of a heavy
  Renderer.prototype._drawStrike = function (ctx, game, e) {
    var rule = IS.STRIKES[e.typeId], i;
    var k = Math.max(0, Math.min(1, 1 - e.strikeTimer / rule.warn));
    ctx.save();
    if (e.strikeOn === 'warn' && e.typeId === 'sniper') {
      var fixed = e.strikeTimer <= rule.lock, spread = e.hasAffix('multishot') ? 0.22 : 0;
      for (i = spread ? -1 : 0; i <= (spread ? 1 : 0); i++) {
        var a = e.strikeAngle + i * spread, x = e.x + Math.cos(a) * (e.radius + 8), y = e.y + Math.sin(a) * (e.radius + 8);
        var end = game._lineEnd(x, y, a);
        this._drawDangerLine(ctx, { x: x, y: y, x2: end.x, y2: end.y }, fixed);
      }
    } else if (e.strikeOn === 'warn' && e.typeId === 'scout') {
      var len = rule.speed * rule.act, sa = e.strikeAngle;
      this._drawLane(ctx, { x: e.x, y: e.y, x2: e.x + Math.cos(sa) * len, y2: e.y + Math.sin(sa) * len, a: sa }, e.radius + 5, k, k > 0.4, 1, e.radius);
    } else if (e.strikeOn === 'warn' && e.typeId === 'heavy') {
      this._drawDisc(ctx, e.x, e.y, 0, rule.radius, k, true, null, e.radius);
    } else if (e.typeId === 'flamer') {
      var lane = game._strip(e, rule);
      if (e.strikeOn === 'warn') this._drawLane(ctx, lane, rule.width, k, true, 1, e.radius);
      else if (e.strikeOn === 'act') this._drawJet(ctx, lane, rule.width, game.time, e.radius * 0.8, Math.min(1, (rule.act - e.strikeTimer) / rule.act * 1.3));
      else if (e.strikeOn === 'rest' && e.strikeTimer > rule.rest - 0.35) this._drawJet(ctx, lane, rule.width, game.time, e.radius * 0.8, 1, (rule.rest - e.strikeTimer) / 0.35);
    } else if (e.typeId === 'shieldbearer') {
      ctx.restore(); // its wings are drawn with its hull
      return;
    } else if (e.strikeOn === 'act') {
      ctx.translate(e.x, e.y);
      ctx.rotate(e.strikeAngle);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(this._softArt('trail', '#ff6a4a'), -78, -e.radius, 78, e.radius * 2);
    }
    ctx.restore();
  };

  // The wings of a shield bearer slide out from under its shield, and back at the end. In the axes of the hull
  Renderer.prototype._drawWings = function (ctx, e, scale, flash) {
    var rule = IS.STRIKES.shieldbearer, len = IS.Sprites.MANIFEST.shield_wing[0], edge = 14; // the edge of the shield itself
    var k = e.strikeOn === 'warn' ? 1 - e.strikeTimer / rule.warn : Math.min(1, e.strikeTimer / 0.25);
    for (var i = 0; i < 2; i++) {
      var out = e.wing[i] / scale;
      if (out <= edge) continue;
      ctx.save();
      ctx.scale(1, i ? 1 : -1);
      ctx.beginPath();
      ctx.rect(0, 0, 60, 90);
      ctx.clip(); // each on its own side
      ctx.translate(19, edge + (out - edge) * Math.max(0, k) - len / 2);
      ctx.rotate(Math.PI / 2);
      IS.Sprites.draw(ctx, 'shield_wing', { flash: flash });
      ctx.restore();
    }
  };

  // What an elite of the second half is doing right now: the shell eater, the ring on the floor, the chain
  Renderer.prototype._drawTrick = function (ctx, e, p, now) {
    var rule = IS.TRICKS[e.trick], warn = e.trickOn === 'warn', left = Math.max(0, e.trickTimer);
    var k = warn ? 1 - left / rule.warn : 1, i, a, q;
    ctx.save();
    if (e.trick === 'absorb') {
      ctx.translate(e.x, e.y);
      var R = e.radius + 14 + Math.min(18, e.swallowed) * 1.1;
      this._drawSoft(ctx, 'glow', '#ff8a1e', R * 1.5, (warn ? 0.2 : 0.35) * k + Math.min(0.4, e.swallowed * 0.03));
      this._drawSoft(ctx, 'ring', '#ffa03c', R / 0.93, warn ? 0.35 * k : 0.95);
      ctx.fillStyle = '#ffd28a';
      for (i = 0; i < 10; i++) {
        q = 1 - (now * 1.5 + i * 0.31) % 1; // sparks fly inwards
        a = i * 0.628 + now * 0.8;
        ctx.globalAlpha = k * (1 - q);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (R + q * 46), Math.sin(a) * (R + q * 46), 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.trick === 'ring') {
      this._drawDisc(ctx, e.ringX, e.ringY, rule.inner, rule.outer, k, true);
    } else {
      var dx = p.x - e.x, dy = p.y - e.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
      if (warn) {
        this._drawBeam(ctx, e.x, e.y, p.x, p.y, '#ff4b4b', 1.5 + 2 * k, 0.35 + 0.5 * k);
      } else {
        var tight = Math.max(0, Math.min(1, (len - e.leash * 0.75) / (e.leash * 0.25)));
        ctx.translate(e.x, e.y);
        ctx.rotate(Math.atan2(dy, dx));
        if (tight > 0) this._drawBeam(ctx, 0, 0, len, 0, '#ff3a2a', 5, 0.55 * tight);
        var sag = (1 - tight) * 16;
        for (i = 0; i * 9 < len; i++) {
          q = i * 9 / len;
          ctx.save();
          ctx.translate(i * 9, Math.sin(q * Math.PI) * sag);
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#0a0808';
          ctx.beginPath();
          ctx.ellipse(0, 0, 6, i % 2 ? 1.4 : 3.6, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.lineWidth = 2;
          ctx.strokeStyle = tight > 0.6 ? '#ff7a5c' : '#b9c2cc';
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    ctx.restore();
  };

  // Moving parts over a painted hull: they carry combat signals.
  Renderer.prototype._drawEnemyLiveParts = function (ctx, e, now) {
    if (e.isKamikaze) {
      // The charge beats like a heart, about twice a second
      this._drawSoft(ctx, 'glow', '#ff3026', 11, 0.75);
      this._drawSoft(ctx, 'glow', '#ffd84d', 8, 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(now * 11), 3));
      for (var s = -1; s <= 1; s += 2) {
        ctx.save();
        ctx.translate(-17, s * 5);
        ctx.rotate(-Math.PI / 2);
        this._drawFlame(ctx, '#ff8a2e', now * 1.6 + s * 0.3, 0.6);
        ctx.restore();
      }
    } else if (e.hasFrontShield) {
      ctx.globalAlpha *= 0.92 + 0.08 * Math.sin(now * 3);
      ctx.translate(26, 0);
      IS.Sprites.draw(ctx, 'fx_shield');
    }
  };

  // What stands over an enemy begins here: over an elite higher, clear of the part on its stern
  Renderer.prototype._signTop = function (e) {
    return e.y - e.radius - (e.tier === 'champion' || e.tier === 'unique' ? 9 : 0) - (e.leads || e.leadsRaid ? MAST.signs : 0);
  };

  // The part of an elite, in the axes of the hull or, onGun, of the turret
  Renderer.prototype._drawElitePart = function (ctx, trait, typeId, onGun, opts) {
    var at = trait && ELITE_PART[trait], hull = 'foe_' + typeId + '_hull', m = IS.Sprites.MANIFEST[hull];
    if (!at || !m || (at[0] === 'gun' && typeId !== 'kamikaze') !== onGun) return; // the kamikaze has no turret
    var nose = at[0] === 'nose' && !NOSE_BUSY[typeId];
    ctx.save();
    if (at[0] !== 'gun') ctx.translate(nose ? IS.Sprites.muzzle(hull) + at[1] : -IS.Sprites.tail(hull) + at[1], 0);
    if (at[0] === 'nose' && !nose) ctx.rotate(Math.PI); // a harpoon or a ram on the stern looks back
    IS.Sprites.draw(ctx, 'elite_' + trait, opts);
    ctx.restore();
  };

  // It stands up to the top of the screen, whichever way the hull is turned. The lamp glows, and flashes with an order
  Renderer.prototype._drawMast = function (ctx, e, angle, scale, hit, now) {
    var at = onHull([-IS.Sprites.tail('foe_' + e.typeId + '_hull') + MAST.rear, MAST.aside], angle, scale);
    var call = e.signal > 0 ? 0.5 + 0.5 * Math.cos((IS.SQUAD.signal - e.signal) * 18) : 0;
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.scale(scale, scale);
    this._drawSoft(ctx, 'glow', '#000000', 9, 0.7);
    IS.Sprites.draw(ctx, 'squad_antenna', { flash: hit });
    ctx.translate(0, -MAST.lamp);
    this._drawSoft(ctx, 'glow', '#ff3326', 8 + 10 * call, 0.75 + 0.1 * Math.sin(now * 3) + 0.15 * call);
    if (call > 0) this._drawSoft(ctx, 'glow', '#ffffff', 5, call);
    ctx.restore();
  };

  var PORTRAIT = 35; // half of the frame of a boss in the bestiary, in units of the picture
  // The picture of an enemy for the bestiary, looking up and to the right. elite: the id of its main
  // property; such a tank stands in its ring. A boss faces the viewer: only so do his tall parts, which
  // stand up to the top of the screen, go along the hull and stay clear of the gun
  Renderer.prototype.drawEnemyPortrait = function (ctx, typeId, boss, elite, large) {
    if (elite) this._drawSoft(ctx, 'ring', '#4da6ff', 32, 0.9);
    var art = (boss ? 'boss_' : 'foe_') + typeId, angle = boss ? Math.PI / 2 : -Math.PI / 4, opts = { large: large };
    var cos = Math.cos(angle), sin = Math.sin(angle);
    ctx.save();
    if (boss) { // a tail or a spire that is higher than the frame: the whole machine is moved down and made smaller
      var high = Renderer.bossHeight(typeId), k = Math.min(1, 2 * PORTRAIT / (high + PORTRAIT));
      ctx.scale(k, k);
      ctx.translate(0, Math.max(0, high - PORTRAIT) / 2);
    }
    ctx.save();
    ctx.rotate(angle);
    IS.Sprites.shadow(ctx, art + '_hull', 2 * cos + 3 * sin, 3 * cos - 2 * sin);
    IS.Sprites.draw(ctx, art + '_hull', opts);
    this._drawElitePart(ctx, elite, typeId, false, opts);
    ctx.restore();
    if (boss) this._drawBossTops(ctx, typeId, angle, 1, false, opts);
    ctx.save();
    ctx.rotate(angle);
    ctx.translate(boss ? 0 : TURRET_AT[typeId] || 0, 0);
    IS.Sprites.draw(ctx, art + '_gun', opts);
    this._drawElitePart(ctx, elite, typeId, true, opts);
    ctx.restore();
    if (boss) this._drawBossTops(ctx, typeId, angle, 1, true, opts);
    ctx.restore();
  };

  // How far a boss who faces the viewer reaches up from his middle
  Renderer.bossHeight = function (id) {
    var top = IS.Sprites.MANIFEST['boss_' + id + '_top'];
    return Math.max.apply(null, BOSS_LIFE[id].tops.map(function (p) { return top[0] * top[2] - p[0]; }));
  };

  // White light of a hit: it fades at once, and under a hail of shells it comes at most twice a
  // second, so a tank under a machine gun neither blinks nor turns into a white spot.
  Renderer.prototype._hitLight = function (body, now) {
    this.hits = this.hits || new WeakMap();
    var last = this.hits.get(body);
    if (body.hitFlash > 0 && (last === undefined || now - last > 0.5 || now < last)) this.hits.set(body, last = now);
    return last === undefined || now < last ? 0 : 0.5 * Math.max(0, 1 - (now - last) / 0.16);
  };

  // come: 0..1, how far a boss has rolled out of the portal
  Renderer.prototype._drawEnemyTank = function (ctx, e, now, isFrozen, come) {
    var boss = e.tier === 'boss';
    if (come === undefined) come = 1;
    if (boss && e.move && e.move.under) return this._drawMound(ctx, e, now);
    ctx.save();
    ctx.translate(e.x, e.y);
    if (boss && e.move && e.move.up > 0) { // in a leap: his shadow stays on the floor
      this._drawSoft(ctx, 'glow', '#000000', e.radius * 2.1, 0.55);
      ctx.translate(0, -46 * e.move.up);
      ctx.scale(1 + 0.22 * e.move.up, 1 + 0.22 * e.move.up);
    }
    var white = boss ? this._comeIn(ctx, e, come) : 0;
    if (white < 0) return ctx.restore(); // the teleport has not begun to build him
    if (boss && come < 1 && !IS.game.goalView.door) come = 1; // his legs stand still in it

    var r = e.radius;
    // The picture grows with the floor, the hitbox does not.
    var rank = IS.enemyRank(e.floor, e.circle);
    var scale = (r / 15) * rank.size;
    // Rings and shields go around the whole boss, not around his turret
    var body = boss ? IS.Sprites.MANIFEST['boss_' + e.typeId + '_hull'][0] / 2 * scale : r;
    var hit = Math.max(white, this._hitLight(e, now));
    var trait = e.tier === 'champion' || e.tier === 'unique' ? e.mainTrait() : null;
    trait = trait && trait.id;

    if (boss) {
      // His own light on the floor under him
      if (!e.waits) this._drawSoft(ctx, 'glow', e.trim || '#ff3326', body * 1.5, 0.3 + 0.06 * Math.sin(now * 2));
    } else if (e.tier === 'champion' || e.tier === 'unique') {
      // The ring is the main sign of an elite: always outside the hull
      var artLen = IS.Sprites.MANIFEST['foe_' + e.typeId + '_hull'][0];
      this._drawSoft(ctx, 'ring', e.tier === 'unique' ? '#ffb833' : '#4da6ff', Math.max(r + 6, artLen / 2 * scale + 3) / 0.93, 0.8 + 0.1 * Math.sin(now * 3));
    }

    var legs = boss && BOSS_LIFE[e.typeId].legs;
    var ha = legs ? e.turretAngle : e.hullAngle; // a walker steps sideways and backwards, a tank cannot
    ctx.save();
    ctx.rotate(ha);
    ctx.scale(scale, scale);

    // Grounded contact shadow
    var artId = (e.tier === 'boss' ? 'boss_' : 'foe_') + e.typeId, hullArt = e.fixed ? 'fort_base' : artId + '_hull', gunArt = e.fixed ? 'fort_gun' : artId + '_gun';
    IS.Sprites.shadow(ctx, hullArt, 2 * Math.cos(ha) + 3 * Math.sin(ha), 3 * Math.cos(ha) - 2 * Math.sin(ha));

    if (e.hasFrontShield && e.strikeOn && e.wing) this._drawWings(ctx, e, scale, hit);
    var rankGlow = 0.8 + 0.1 * Math.sin(now * 2 + r);
    if (legs) this._drawWalker(ctx, e, hullArt, { flash: hit }, come);
    else if (boss || e.fixed) IS.Sprites.draw(ctx, hullArt, { flash: hit, glow: rank.glow, glowAlpha: rankGlow });
    else this._drawRankHull(ctx, hullArt, rank, hit);
    this._drawElitePart(ctx, trait, e.typeId, false, { flash: hit });
    this._drawEnemyLiveParts(ctx, e, now);
    this._drawBossLights(ctx, e, 'hull', now);
    ctx.restore();

    if (boss) this._drawBossTops(ctx, e.typeId, e.turretAngle, scale, false, { flash: hit }, legs ? 0 : e.recoil);

    // The turret turns on its own; the kamikaze has none
    if (!e.isKamikaze) {
      ctx.save();
      var at = e.tier === 'boss' || e.fixed ? 0 : (TURRET_AT[e.typeId] || 0) * scale;
      ctx.translate(Math.cos(ha) * at, Math.sin(ha) * at);
      ctx.rotate(e.turretAngle);
      ctx.scale(scale, scale);
      ctx.translate(-e.recoil, 0);
      IS.Sprites.draw(ctx, gunArt, { flash: hit });
      this._drawElitePart(ctx, trait, e.typeId, true, { flash: hit });
      this._drawBossLights(ctx, e, 'gun', now);
      ctx.restore();
    }

    if (boss) {
      this._drawBossTops(ctx, e.typeId, e.turretAngle, scale, true, { flash: hit }, legs ? 0 : e.recoil);
      this._drawBossLife(ctx, e, now, scale, come);
    }

    if (e.leads || e.leadsRaid) this._drawMast(ctx, e, ha, scale, hit, now);

    // Shielded elite bubble or Clock freeze crystal
    if (isFrozen && e.tier !== 'boss') {
      this._drawSoft(ctx, 'bubble', '#8cefff', r + 5, 0.9);
      IS.Sprites.draw(ctx, 'fx_frost', { fit: r * 2 + 14 });
    }
    if (e.tier === 'boss' && (e.phaseInvulnTimer || 0) > 0) {
      this._drawSoft(ctx, 'ring', '#ffb83c', body + 12, 0.85 + 0.12 * Math.sin(now * 5));
    }
    if (e.teslaWardActive) {
      this._drawSoft(ctx, boss ? 'ring' : 'bubble', '#6cc8ff', body + 14, 0.85 + 0.12 * Math.sin(now * 5));
    }
    if (e.steamVulnerableTimer > 0) this._drawOpenValves(ctx, e, body, now);
    if (e.shieldHp > 0) {
      this._drawSoft(ctx, boss ? 'ring' : 'bubble', '#7ea6ff', body + 7, 0.8);
    }

    // Burning / Chilled / Corroded status visuals: small and see-through
    if (e.burnTimer > 0) {
      this._drawSoft(ctx, 'glow', '#ff7a1e', r + 8, 0.45);
      for (var bi = 0; bi < 3; bi++) {
        ctx.save();
        ctx.translate(Math.sin(now * 5 + bi * 2.1) * r * 0.6, Math.cos(now * 4 + bi * 2.6) * r * 0.5);
        ctx.rotate(now * 4 + bi);
        ctx.globalAlpha *= 0.7;
        IS.Sprites.draw(ctx, 'shot_flame', { fit: 10 + 1.5 * Math.sin(now * 4 + bi * 2) });
        ctx.restore();
      }
    }
    if (e.acidTimer > 0) {
      this._drawSoft(ctx, 'ring', '#8cff47', r + 5, 0.6);
      for (var ac = 0; ac < 3; ac++) {
        var rise = (now * 0.9 + ac * 0.33) % 1;
        ctx.save();
        ctx.translate((ac - 1) * r * 0.55, r * 0.4 - rise * r);
        this._drawSoft(ctx, 'glow', '#b8ff6a', 2 + rise * 3, 1 - rise);
        ctx.restore();
      }
    }
    if (e.slowTimer > 0 && !isFrozen) {
      this._drawSoft(ctx, 'glow', '#73f0ff', r + 7, 0.45);
      this._drawSoft(ctx, 'ring', '#a8f6ff', r + 4, 0.45);
    }

    // Stun stars circle over the turret
    if (e.stunTimer > 0) {
      for (var ss = 0; ss < 3; ss++) {
        var sa = now * 4 + ss * 2.09;
        ctx.save();
        ctx.translate(Math.cos(sa) * r * 0.8, -r * 0.7 + Math.sin(sa) * r * 0.3);
        ctx.rotate(now * 2 + ss);
        this._drawSoft(ctx, 'star', '#ffe45e', 6, 1);
        ctx.restore();
      }
    }

    // HP bars moved to unlit World UI layer (Pass 15B) so they never darken under Lightmap!
    ctx.restore();
  };

  Renderer.prototype._drawHpBar = function (ctx, x, y, w, h, ratio, color) {
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, w * ratio), h);
  };

  // Soft light shapes, made once per colour: no flat circles and lines.
  // glow, trail, ring, bubble (dome), arc (front part of a ring), beam (across its width),
  // star, tread, casing.
  var SOFT_SIZE = { trail: [128, 32], ring: [256, 256], bubble: [160, 160], arc: [160, 160], beam: [8, 64], lane: [256, 64], wave: [256, 64], tread: [32, 104], casing: [32, 16] };
  function radialStops(c, r, stops) {
    var g = c.createRadialGradient(r, r, 0, r, r, r);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], 'rgba(255,255,255,' + stops[i][1] + ')');
    return g;
  }
  Renderer.prototype._softArt = function (kind, color) {
    this.softCache = this.softCache || {};
    var key = kind + color;
    if (this.softCache[key]) return this.softCache[key];
    var size = SOFT_SIZE[kind] || [64, 64];
    var W = size[0], H = size[1];
    var cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    var c = cv.getContext('2d');
    var g;
    if (kind === 'trail') {
      // Hot at the right end, nothing at the left end
      c.beginPath();
      c.moveTo(0, 16);
      c.quadraticCurveTo(90, 2, 118, 5);
      c.quadraticCurveTo(128, 16, 118, 27);
      c.quadraticCurveTo(90, 30, 0, 16);
      c.clip();
      g = c.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.6, 'rgba(255,255,255,0.35)');
      g.addColorStop(1, 'rgba(255,255,255,1)');
    } else if (kind === 'dusk') {
      g = c.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
    } else if (kind === 'beam') {
      g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
      g.addColorStop(0.5, 'rgba(255,255,255,1)');
      g.addColorStop(0.65, 'rgba(255,255,255,0.35)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
    } else if (kind === 'lane' || kind === 'wave') {
      g = c.createLinearGradient(0, 0, 0, H);
      (kind === 'lane' ? [[0, 0], [0.09, 0.5], [0.15, 1], [0.24, 0.5], [0.5, 0.26], [0.76, 0.5], [0.85, 1], [0.91, 0.5], [1, 0]] : [[0, 0], [0.2, 0.3], [0.5, 1], [0.8, 0.3], [1, 0]]).forEach(function (stop) {
        g.addColorStop(stop[0], 'rgba(255,255,255,' + stop[1] + ')');
      });
    } else if (kind === 'ring') {
      g = radialStops(c, W / 2, [[0, 0], [0.72, 0], [0.86, 0.25], [0.93, 1], [0.97, 0.35], [1, 0]]);
    } else if (kind === 'arc') {
      g = radialStops(c, W / 2, [[0, 0], [0.6, 0], [0.84, 0.35], [0.92, 1], [1, 0]]);
    } else if (kind === 'bubble') {
      g = radialStops(c, W / 2, [[0, 0.04], [0.55, 0.1], [0.82, 0.32], [0.92, 0.85], [0.97, 0.3], [1, 0]]);
    } else if (kind === 'pool') { // even up to its edge
      g = radialStops(c, W / 2, [[0, 0.8], [0.8, 0.8], [1, 0]]);
    } else {
      g = radialStops(c, W / 2, [[0, 0.95], [0.3, 0.42], [0.65, 0.1], [1, 0]]);
    }
    if (kind === 'star') {
      c.beginPath();
      for (var i = 0; i < 8; i++) {
        var a = i * Math.PI / 4, rr = i % 2 ? 9 : 31;
        c.lineTo(32 + Math.cos(a) * rr, 32 + Math.sin(a) * rr);
      }
      c.closePath();
      c.fillStyle = '#fff';
      c.fill();
    } else if (kind === 'tread') {
      // Two rows of link prints, softer to the edges
      for (var side = 0; side < 2; side++) for (var k = 0; k < 3; k++) {
        for (var soft = 0; soft < 3; soft++) {
          c.fillStyle = 'rgba(255,255,255,0.33)';
          c.fillRect(2 + k * 10 + soft, 4 + side * 76 + soft * 2, 7 - soft * 2, 20 - soft * 4);
        }
      }
    } else if (kind === 'casing') {
      c.fillStyle = '#fff';
      c.fillRect(2, 3, 24, 10);
      c.fillRect(26, 2, 4, 12);
    } else {
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
    if (kind === 'lane' || kind === 'wave') {
      // Light on the floor along x: soft sides; a lane melts away at its end, a wave is hot in front and has a long tail
      c.globalCompositeOperation = 'destination-in';
      var lg = c.createLinearGradient(0, 0, W, 0);
      (kind === 'lane' ? [[0, 0], [0.06, 0.8], [0.5, 1], [0.8, 0.55], [1, 0]] : [[0, 0], [0.4, 0.12], [0.72, 0.7], [0.82, 1], [0.9, 0.6], [1, 0]]).forEach(function (stop) {
        lg.addColorStop(stop[0], 'rgba(255,255,255,' + stop[1] + ')');
      });
      c.fillStyle = lg;
      c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'source-over';
    }
    if (kind === 'arc') {
      // Only the part turned to the right remains
      c.globalCompositeOperation = 'destination-in';
      var ag = c.createRadialGradient(W * 0.95, H / 2, 0, W * 0.95, H / 2, W * 0.55);
      ag.addColorStop(0, 'rgba(255,255,255,1)');
      ag.addColorStop(0.5, 'rgba(255,255,255,0.8)');
      ag.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = ag;
      c.fillRect(0, 0, W, H);
    }
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-atop';
    if (kind === 'bubble') {
      // Light falls on the dome from the upper left
      var hl = c.createRadialGradient(W * 0.3, H * 0.24, 0, W * 0.3, H * 0.24, W * 0.24);
      hl.addColorStop(0, 'rgba(255,255,255,0.75)');
      hl.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = hl;
      c.fillRect(0, 0, W, H);
    } else if (kind === 'casing') {
      var bg = c.createLinearGradient(0, 2, 0, 14);
      bg.addColorStop(0, 'rgba(60,30,0,0.6)');
      bg.addColorStop(0.35, 'rgba(255,250,210,0.75)');
      bg.addColorStop(0.6, 'rgba(255,220,120,0)');
      bg.addColorStop(1, 'rgba(40,18,0,0.75)');
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);
    }
    this.softCache[key] = cv;
    return cv;
  };
  Renderer.prototype._drawSoft = function (ctx, kind, color, radius, alpha) {
    var was = ctx.globalAlpha;
    ctx.globalAlpha = was * Math.max(0, Math.min(1, alpha));
    ctx.drawImage(this._softArt(kind, color), -radius, -radius, radius * 2, radius * 2);
    ctx.globalAlpha = was;
  };

  // Glowing beam: wide coloured light and a white core. caps: the ends taper off in a round glow, without a straight cut.
  Renderer.prototype._drawBeam = function (ctx, x1, y1, x2, y2, color, width, alpha, caps) {
    var dx = x2 - x1, dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.5 || alpha <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x1, y1);
    ctx.rotate(Math.atan2(dy, dx));
    this._beamStrip(ctx, color, len, width * 1.6, Math.min(1, alpha) * 0.85, caps ? width * 2.4 : 0);
    this._beamStrip(ctx, '#ffffff', len, width * 0.55, Math.min(1, alpha), caps ? width * 1.6 : 0);
    if (caps) {
      this._drawSoftGlow(ctx, color, width * 2.2);
      ctx.translate(len, 0);
      this._drawSoftGlow(ctx, color, width * 2.2);
    }
    ctx.restore();
  };

  // One light of a beam along x. taper: so many px of each end fade out and grow thin
  Renderer.prototype._beamStrip = function (ctx, color, len, half, alpha, taper) {
    var art = this._softArt('beam', color), end = Math.min(taper, len * 0.4);
    ctx.globalAlpha = alpha;
    ctx.drawImage(art, end, -half, len - end * 2, half * 2);
    if (!end) return;
    var tips = this._beamTips(color), w = tips.width / 2;
    ctx.drawImage(tips, 0, 0, w, tips.height, 0, -half, end, half * 2);
    ctx.drawImage(tips, w, 0, w, tips.height, len - end, -half, end, half * 2);
  };

  // Both ends of a beam in one picture, the left one and the right one: they grow thinner and melt
  Renderer.prototype._beamTips = function (color) {
    var art = this._softArt('beam', color), key = 'tips' + color; // the first line makes the list of soft pictures
    if (this.softCache[key]) return this.softCache[key];
    var cv = document.createElement('canvas'), c = cv.getContext('2d'), W = 48, H = cv.height = 64;
    cv.width = W * 2;
    for (var i = 0; i < W; i++) {
      var k = (i + 0.5) / W, h = H * Math.sqrt(k);
      c.globalAlpha = k;
      c.drawImage(art, i, (H - h) / 2, 1, h);
      c.drawImage(art, W * 2 - i - 1, (H - h) / 2, 1, h);
    }
    return (this.softCache[key] = cv);
  };

  // Lightning: a broken beam. calm: do not shake (the game is paused).
  Renderer.prototype._drawBolt = function (ctx, x1, y1, x2, y2, color, width, alpha, calm) {
    var dx = x2 - x1, dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var n = Math.max(2, Math.min(10, Math.round(len / 22)));
    var px = x1, py = y1;
    for (var i = 1; i <= n; i++) {
      var k = i / n;
      // A new shape 12 times a second, not in every frame
      var off = i === n ? 0 : Math.sin(i * 2.4 + (calm ? 0 : Math.floor(this.now * 12) * 1.9 + x1)) * 10;
      var qx = x1 + dx * k - dy / len * off;
      var qy = y1 + dy * k + dx / len * off;
      this._drawBeam(ctx, px, py, qx, qy, color, width, alpha);
      px = qx;
      py = qy;
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x2, y2);
    this._drawSoft(ctx, 'glow', color, width * 3.4, alpha);
    ctx.restore();
  };

  // Fire ball that turns into smoke. Never wider than its radius.
  Renderer.prototype._drawBlast = function (ctx, b) {
    var S = IS.Sprites;
    var t = 1 - b.life / b.maxLife;
    var D = b.radius * 2;
    var stage = function (a, z) { return Math.max(0, Math.min(1, (t - a) / (z - a))); };
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);
    var elem = b.kind === 'cryo' ? '#9defff' : (b.kind === 'acid' ? '#9cff5c' : null);
    if (b.kind === 'holy') {
      // Light only: the stunned tanks must be seen
      ctx.globalCompositeOperation = 'lighter';
      this._drawSoft(ctx, 'glow', '#fff2c4', b.radius * (0.6 + 0.5 * stage(0, 0.3)), 0.95 * (1 - stage(0.05, 0.55)));
      this._drawSoft(ctx, 'ring', '#ffd84a', b.radius * (0.3 + 0.75 * stage(0, 0.45)), 1 - stage(0.3, 0.7));
      ctx.restore();
      return;
    }
    var show = function (name, fit, alpha, color) {
      if (alpha <= 0) return;
      ctx.globalAlpha = Math.min(1, alpha);
      S.draw(ctx, name, { fit: D * fit, color: color || null });
    };
    show('fx_smoke', 0.6 + 0.4 * t, 0.7 * stage(0.12, 0.35) * (1 - stage(0.45, 1)), elem || '#b5a79b');
    if (b.kind === 'cryo') {
      // Cold and acid cover a wide area: the tanks inside must stay visible
      show('fx_frost', 0.4 + 0.55 * stage(0, 0.25), 0.55 * (1 - stage(0.3, 0.9)));
      show('fx_shatter', 0.35 + 0.65 * stage(0, 0.4), 0.8 * (1 - stage(0.15, 0.55)));
    } else if (b.kind === 'acid') {
      show('fx_splash', 0.3 + 0.68 * stage(0, 0.28), 0.85 * (1 - stage(0.18, 0.7)));
    } else {
      // Flares, swells, breaks apart
      show('fx_blast_3', 0.72 + 0.26 * stage(0.2, 0.75), stage(0.2, 0.36) * (1 - stage(0.45, 0.85)));
      show('fx_blast_2', 0.5 + 0.45 * stage(0, 0.35), stage(0, 0.08) * (1 - stage(0.22, 0.48)) * 1.3);
      show('fx_blast_1', 0.35 + 0.5 * stage(0, 0.15), 1 - stage(0.08, 0.25));
      if (b.radius >= 60) show('fx_burst', 0.4 + 0.6 * stage(0, 0.5), 1 - stage(0.3, 0.65));
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 1;
    this._drawSoft(ctx, 'glow', elem || '#ff9a3c', b.radius, 0.8 * (1 - stage(0, 0.4)));
    ctx.restore();
  };

  Renderer.prototype._drawSoftGlow = function (ctx, color, radius) {
    this._drawSoft(ctx, 'glow', color, radius, 1);
  };

  // Small fires and lamps of the painted bosses, in units of the picture: [x, y, radius, colour].
  // They burn brighter with every phase of the fight.
  var BOSS_LIGHTS = {
    moloch: { gun: [[3.5, 0, 8, '#ff7a1e']], hull: [[0, -12, 5, '#ff5a1e'], [0, 12, 5, '#ff5a1e']] },
    behemoth: { gun: [[0, 0, 8, '#9cff52']], hull: [[15, -5, 4, '#9cff52'], [15, 5, 4, '#9cff52']] },
    iron_lord: { gun: [[4, -1.9, 3.5, '#ff2a1a'], [4, 1.9, 3.5, '#ff2a1a']], hull: [] },
    leviathan: { gun: [], hull: [[-1, -17, 7, '#78d2ff'], [-1, 17, 7, '#78d2ff']] },
    dune_scorpion: { gun: [[5.6, 0, 6, '#ff5a28']], hull: [] },
    archon_tesla: { gun: [[6.6, 0, 7, '#6cc8ff']], hull: [[0, -16.5, 6, '#6cc8ff'], [0, 16.5, 6, '#6cc8ff']] }
  };
  Renderer.prototype._drawBossLights = function (ctx, e, part, now) {
    var lights = e.tier === 'boss' && !e.waits && BOSS_LIGHTS[e.typeId]; // asleep: no fire in him
    if (!lights) return;
    var power = 0.4 + 0.15 * (e.bossPhase || 1) + 0.08 * Math.sin(now * 3);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    lights[part].forEach(function (l) {
      ctx.save();
      ctx.translate(l[0], l[1]);
      this._drawSoft(ctx, 'glow', l[3], l[2], power);
      ctx.restore();
    }, this);
    ctx.restore();
  };

  // What stands and moves on a boss (specs/epic-bosses/), in units of the picture. Everything is fixed to metal.
  // tops: feet of the tall parts, [x, y, mirrored]. They stand on the turret behind the gun and turn with it, like
  // the boiler of a steam crane, so no barrel ever goes through them. smoke: its colour, it rises from the tall
  // parts, or from vents of the hull; turn: a bent part leans outwards ('out') or to where the boss looks ('face');
  // arcs: lightning jumps between the tall parts; burns: where he is on fire, when the usual places are empty there.
  // legs: [hip, foot] of a walker. He turns his whole body to the target, so his tail stays on the hull.
  var BOSS_LIFE = {
    crusher: { tops: [[-9, -6], [-9, 6]], smoke: '#8d8279' },
    moloch: { tops: [[-1, -10], [-1, 10]], turn: 'out', vents: [[-14, -4], [-14, 4]], smoke: '#a8674a', burns: [[-15.7, 18.5], [15.8, -18.5], [-15.7, -18.5], [15.8, 18.5]] },
    leviathan: { tops: [[-9, 0]], vents: [[-16, 0], [12, 0]], smoke: '#cfefff', burns: [[-16, 12], [13, -12], [-9, -12], [9, 12]] },
    behemoth: { tops: [[-10, -8], [-10, 8, true]], smoke: '#8fb84e' },
    iron_lord: { tops: [[-9, -8], [-9, 8, true]], smoke: '#7d6a66' },
    drowned_admiral: { tops: [[-10, 0]], smoke: '#9fc4bd' },
    dune_scorpion: { tops: [[-17, 0]], turn: 'face', vents: [[-14, -5], [-14, 5]], smoke: '#c9a56e', burns: [[-14, 5], [9, -12.5], [-14, -5], [9, 12.5]],
      legs: [[[-7.5, -7.7], [-21.5, -21.5]], [[-3.6, -9], [-7.4, -27.1]], [[2.4, -9], [8.1, -26.8]], [[-7.5, 7.7], [-21.5, 21.5]], [[-3.6, 9], [-7.4, 27.1]], [[2.4, 9], [8.1, 26.8]]] },
    archon_tesla: { tops: [[-8, -7], [3, -9.5], [3, 9.5], [-8, 7]], arcs: true },
    crimson_cardinal: { tops: [[-10, -7], [-10, 7, true], [2, -10], [2, 10, true]], vents: [[-20, 0]], smoke: '#a3777c' },
    gear_juggernaut: { tops: [[-9, -7.5], [-9, 7.5, true]], smoke: '#d8d2c4', burns: [[-16, 19], [15, -19], [-9, -19], [9, 19]] }
  };
  Renderer.BOSS_LIFE = BOSS_LIFE;
  Renderer.BOSS_LIGHTS = BOSS_LIGHTS;
  // Where a phase sets the boss on fire: two places in the second, all in the last. At the edges: the picture stays clear
  function bossBurns(id) {
    var hull = IS.Sprites.image('boss_' + id + '_hull'), wide = hull ? Math.min(1, hull.height / hull.width / 0.85) : 1;
    return BOSS_LIFE[id].burns || [[-16, 12], [15, -13], [-9, -15], [9, 15]].map(function (w) { return [w[0], w[1] * wide]; });
  }
  Renderer.bossBurns = bossBurns;

  // The hull of a walker: every leg swings about its hip with the way he has gone, three in turn with the other three
  Renderer.prototype._drawWalker = function (ctx, e, art, opts, come) {
    var legs = BOSS_LIFE[e.typeId].legs, w = this.walk;
    if (!w || w.boss !== e) w = this.walk = { boss: e, x: e.x, y: e.y, way: 0 };
    w.way += Math.min(20, Math.sqrt((e.x - w.x) * (e.x - w.x) + (e.y - w.y) * (e.y - w.y)));
    w.x = e.x;
    w.y = e.y;
    var step = (w.way + IS.BOSS_VIEW.way * (come - 1)) / 9;
    var limb = function (l) {
      var dx = l[1][0] - l[0][0], dy = l[1][1] - l[0][1], n = Math.sqrt(dx * dx + dy * dy), ux = dx / n, uy = dy / n;
      ctx.moveTo(l[0][0] - uy * 2.4, l[0][1] + ux * 2.4);
      ctx.lineTo(l[0][0] + uy * 2.4, l[0][1] - ux * 2.4);
      ctx.lineTo(l[1][0] + ux * 3 + uy * 3.4, l[1][1] + uy * 3 - ux * 3.4);
      ctx.lineTo(l[1][0] + ux * 3 - uy * 3.4, l[1][1] + uy * 3 + ux * 3.4);
      ctx.closePath();
    };
    legs.forEach(function (l, i) {
      ctx.save();
      ctx.translate(l[0][0], l[0][1]);
      ctx.rotate(0.2 * Math.sin(step + (i % 2 === (i > 2 ? 1 : 0) ? 0 : Math.PI)));
      ctx.translate(-l[0][0], -l[0][1]);
      ctx.beginPath();
      limb(l);
      ctx.clip();
      IS.Sprites.draw(ctx, art, opts);
      ctx.restore();
    });
    ctx.save();
    ctx.beginPath();
    ctx.rect(-60, -60, 120, 120);
    legs.forEach(limb);
    ctx.clip('evenodd');
    IS.Sprites.draw(ctx, art, opts);
    ctx.restore();
  };

  // A point of the hull or the turret in the axes of the screen
  function onHull(p, angle, scale) {
    var c = Math.cos(angle) * scale, s = Math.sin(angle) * scale;
    return { x: p[0] * c - p[1] * s, y: p[0] * s + p[1] * c, mirror: p[2] };
  }

  // The tall parts stand up to the top of the screen like the walls, whichever way the boss is turned.
  // front: those nearer to the viewer than the turret; the others are drawn before it
  Renderer.prototype._drawBossTops = function (ctx, id, angle, scale, front, opts, recoil) {
    var art = 'boss_' + id + '_top', self = this;
    if (!BOSS_LIFE[id] || !IS.Sprites.MANIFEST[art]) return;
    BOSS_LIFE[id].tops.map(function (p) { return onHull([p[0] - (recoil || 0), p[1], p[2]], angle, scale); })
      .filter(function (p) { return p.y >= 0 === front; })
      .sort(function (a, b) { return a.y - b.y; })
      .forEach(function (p) {
        ctx.save();
        ctx.translate(p.x, p.y);
        self._drawSoft(ctx, 'glow', '#000000', 7 * scale, 0.55);
        var turn = BOSS_LIFE[id].turn; // bent parts are painted leaning to the left
        var mirror = turn === 'out' ? p.x > 0 : (turn === 'face' ? Math.cos(angle) > 0 : p.mirror);
        ctx.scale(mirror ? -scale : scale, scale);
        IS.Sprites.draw(ctx, art, opts);
        ctx.restore();
      });
  };

  // Axes of the screen: smoke and flames go up, whichever way the boss is turned
  Renderer.prototype._drawBossLife = function (ctx, e, now, scale, come) {
    var life = BOSS_LIFE[e.typeId], phase = e.bossPhase || 1, self = this;
    if (!life || e.waits) return;
    var top = IS.Sprites.MANIFEST['boss_' + e.typeId + '_top'], high = top ? top[0] * top[2] * scale : 0;
    var at = function (p) { return onHull(p, life.legs ? e.turretAngle : e.hullAngle, scale); };
    var tips = life.tops.map(function (p) { return onHull(p, e.turretAngle, scale); });
    tips.forEach(function (t) { t.y -= high * 0.9; });
    var puff = function (p, color, size, alpha, seed) {
      for (var i = 0; i < 3; i++) {
        var t = (now * 0.55 + i / 3 + seed) % 1;
        ctx.save();
        ctx.translate(p.x + Math.sin(seed * 9 + i * 2 + now) * 4 * t, p.y - t * 34);
        ctx.rotate(seed * 5 + i + t);
        ctx.globalAlpha *= alpha * Math.min(1, t * 5) * (1 - t);
        IS.Sprites.draw(ctx, 'fx_smoke', { fit: size * (0.6 + t), color: color });
        ctx.restore();
      }
    };
    if (life.smoke) (life.vents ? life.vents.map(at) : tips).forEach(function (v, i) { puff(v, life.smoke, (life.vents ? 22 : 34) + 6 * phase, life.vents ? 0.35 : 0.75, i * 0.37); }); // over the hull only a haze
    if (life.arcs) {
      // A pair of neighbours at a time, more with every phase
      var n = tips.length, step = Math.floor(now * 5);
      for (var i = 0; i < phase + 1; i++) {
        var a = tips[(step * 3 + i) % n], b = tips[(step * 3 + i + 1 + (step + i) % 2) % n];
        this._drawBolt(ctx, a.x, a.y, b.x, b.y, '#8fd8ff', 3, 0.75);
      }
    }
    bossBurns(e.typeId).slice(0, phase > 2 ? 4 : (phase - 1) * 2).forEach(function (w, i) {
      var p = at(w);
      puff(p, '#6a5f58', 32 + 4 * phase, 0.55, i * 0.29 + 0.1);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      self._drawSoft(ctx, 'glow', '#ff6a1e', 18 + 4 * phase, 0.4 + 0.1 * Math.sin(now * 9 + i * 2));
      ctx.restore();
      self._drawFlame(ctx, '#ff8a2e', now * 1.3 + i * 0.27, (phase > 2 ? 1.5 : 1.2) * (i % 2 ? 0.8 : 1));
      ctx.restore();
    });
    if (come < 1) return;
    // Dust of the stop at the breach, or of the waking, while the entrance is still shown
    var view = IS.game && IS.game.goalView;
    var since = view && view.boss === e && (view.wakes || view.door) ? view.t - IS.BOSS_VIEW.go - (view.wakes ? 0 : IS.BOSS_VIEW.roll) : -1;
    if (since < 0 || since > 0.7) return;
    for (var d = 0; d < 12; d++) {
      var da = d * Math.PI / 6 + 0.2, far = e.radius * (1.7 + since * 1.6); // around him, not over him
      ctx.save();
      ctx.translate(Math.cos(da) * far, Math.sin(da) * far * 0.8);
      ctx.rotate(d);
      ctx.globalAlpha *= 0.45 * (1 - since / 0.7);
      IS.Sprites.draw(ctx, 'fx_smoke', { fit: 34 + 40 * since, color: '#b09a80' });
      ctx.restore();
    }
  };

  // sprite, length in shell radii, trail length in radii, does it turn by itself
  var SHOTS = {
    boss_crusher: ['shot_boss_crusher', 3.2, 4], boss_moloch: ['shot_boss_moloch', 3.4, 5], boss_leviathan: ['shot_boss_leviathan', 5, 5], boss_behemoth: ['shot_boss_behemoth', 3, 3],
    boss_drowned_admiral: ['shot_boss_drowned_admiral', 2.4, 3, true], boss_dune_scorpion: ['shot_boss_dune_scorpion', 5.6, 6], boss_crimson_cardinal: ['shot_boss_crimson_cardinal', 3.8, 5], boss_iron_lord: ['shot_boss_iron_lord', 4, 5],
    boss_archon_tesla: ['shot_boss_archon_tesla', 3, 4, true], boss_gear_juggernaut: ['shot_boss_gear_juggernaut', 4.4, 5],
    cog: ['shot_cog', 2.3, 0, true],
    standard: ['shot_shell', 4.6, 5.5], twin: ['shot_shell', 4.2, 5], heavy: ['shot_heavy', 3.7, 4.5],
    shotgun: ['shot_shotgun', 3.8, 4], frost: ['shot_frost', 5.2, 5], acid: ['shot_acid', 4.2, 3.5],
    plasma: ['shot_plasma', 3, 4, true], lightning: ['shot_lightning', 3, 4, true],
    disc: ['shot_disc', 3, 3, true], ball: ['shot_ball', 2.5, 3, true], rockets: ['shot_rockets', 5.2, 5], mortar: ['shot_mortar', 3, 0, true],
    orb: ['shot_orb', 3, 0, true], shard: ['shot_shard', 4.4, 4], harpoon: ['shot_harpoon', 5.6, 5], drill: ['shot_drill', 4, 4], rail: ['shot_rail', 8, 10], gatling: ['shot_gatling', 5, 7], enemy: ['shot_enemy', 4.6, 5]
  };
  Renderer.SHOTS = SHOTS;
  Renderer.BUSH_KIND = BUSH_KIND;
  // The beam follows the barrel between the shots; it grows wider and whiter the longer it stays on one enemy
  Renderer.prototype._drawPlayerBeam = function (ctx, p, now) {
    var b = p.beam, color = IS.GUN_WAYS.beam.color, width = 5 + 6 * b.heat, alpha = Math.min(1, b.life / 0.1) * (0.75 + 0.06 * Math.sin(now * 11));
    for (var i = 0; i < b.rays.length; i++) {
      var ray = b.rays[i], a = p.turretAngle + ray.off;
      var x = p.x + Math.cos(p.turretAngle) * 20 - Math.sin(p.turretAngle) * ray.lat, y = p.y + Math.sin(p.turretAngle) * 20 + Math.cos(p.turretAngle) * ray.lat;
      if (ray.lat === undefined) { a = ray.angle; x = ray.x; y = ray.y; } // from a wall, not from the barrel
      var ex = x + Math.cos(a) * ray.len, ey = y + Math.sin(a) * ray.len;
      this._drawBeam(ctx, x, y, ex, ey, color, width, alpha, true);
      if (b.heat > 0.6) this._drawBolt(ctx, x, y, ex, ey, '#d9ccff', 2, 0.5 * b.heat);
      if (!ray.hit) continue;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.globalCompositeOperation = 'lighter';
      this._drawSoft(ctx, 'glow', '#c9b8ff', 14 + 14 * b.heat, 0.8 * alpha);
      ctx.restore();
    }
  };

  Renderer.prototype._drawPaintedShot = function (ctx, pr, style, t) {
    var def = SHOTS[style] || (pr.fromPlayer ? SHOTS.standard : SHOTS.enemy);
    var r = pr.radius, up = 0;
    if (pr.lob) {
      // A pot flies over walls: it goes up, its shadow stays on the ground
      up = Math.sin(Math.PI * Math.min(1, pr.age / pr.maxLife));
      r *= 1 + 0.5 * up;
    }
    var glow = pr.isMythic ? '#ff52e5' : (pr.ghost ? '#c45cff' : pr.color);
    var len = Math.max(14, r * def[1]);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(pr.x + 2, pr.y + 8, len * 0.32, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(pr.x, pr.y - up * (pr.hop ? 26 : 62));
    ctx.rotate(pr.angle);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.8;
    if (def[2]) ctx.drawImage(this._softArt('trail', glow), -r * def[2], -r * 1.1, r * def[2], r * 2.2);
    ctx.globalAlpha = pr.fromPlayer ? 0.5 : 0.7;
    this._drawSoftGlow(ctx, glow, Math.min(len * 0.7, r * 4));
    ctx.globalCompositeOperation = 'source-over';
    // An echo shot is a ghost of the shell itself
    ctx.globalAlpha = pr.ghost ? 0.55 : 1;
    if (def[3]) ctx.rotate(t * 9);
    IS.Sprites.draw(ctx, def[0], { fit: len, glow: pr.ghost ? glow : null });
  };

  Renderer.prototype._drawProjectile = function (ctx, pr, now) {
    ctx.save();
    var t = now || 0;
    var st = pr.style || 'standard';
    var r = pr.radius;

    if (st === 'beam' && pr.way) {
      // Only the end of a beam: the beam itself is drawn from the barrel
    } else if (st === 'flame') {
      // A puff that turns, grows and burns out
      var fl = Math.max(0, pr.life / (pr.maxLife || 0.56));
      ctx.translate(pr.x, pr.y);
      ctx.rotate(pr.angle + t * 5 + pr.y * 0.05);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.9, fl * 1.3);
      IS.Sprites.draw(ctx, 'shot_flame', { fit: r * (2.5 - fl * 0.4) });
    } else {
      this._drawPaintedShot(ctx, pr, st, t);
    }
    ctx.restore();
  };

  // ==================== TRUE HD-2D DYNAMIC COLORED LIGHTMAP ====================
  // rgb: the beginning of an rgba() colour, without its alpha: 'rgba(255, 200, 90'
  Renderer.prototype._lightArt = function (rgb) {
    this.lightCache = this.lightCache || {};
    if (this.lightCache[rgb]) return this.lightCache[rgb];
    var cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    var c = cv.getContext('2d');
    var g = c.createRadialGradient(64, 64, 5, 64, 64, 64);
    g.addColorStop(0, rgb + ', 1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    this.lightCache[rgb] = cv;
    return cv;
  };

  Renderer.prototype._applyDynamicLightmap = function (ctx, game, W, H, camX, camY, lavaTiles, now) {
    var lCanvas = this.lightCanvas;
    var lCtx = this.lightCtx;
    var lw = lCanvas.width;
    var lh = lCanvas.height;
    var sx = lw / Math.max(1, W);
    var sy = lh / Math.max(1, H);
    var map = game.map;
    var layout = (map.theme && map.theme.layout) || 'catacombs';
    var own = map.theme && map.theme.light; // of a late place

    // Biome atmospheric ambient shadow tone (deepens during Abyss Eclipse rift, living Abyss Altar, OR Boss Phase 3 Eclipse!)
    var isDarkRift = (game.activeRift && game.activeRift.mods && game.activeRift.mods.dark)
      || (game._hasAltarRole && game._hasAltarRole('abyss'))
      || ((game.bossEclipseTimer || 0) > 0);
    this.darkFloor = isDarkRift;
    var ambientColor = isDarkRift ? '#292233' : '#665d70';
    var placeLook = this.placeArt && this.placeArt.floor && IS.PLACE_LOOK && IS.PLACE_LOOK[layout]; // js/places.js
    if (!isDarkRift) {
      if (placeLook && placeLook.ambient) ambientColor = placeLook.ambient;
      else if (layout === 'lava_bridges') ambientColor = '#ac7566';
      else if (layout === 'frost_ring') ambientColor = '#6585a6';
      else if (layout === 'toxic_ruins') ambientColor = '#4d6e56';
      else if (layout === 'obsidian_arena') ambientColor = '#614270';
      else if (layout === 'sunken_crypt') ambientColor = '#3f6e78';
      else if (layout === 'ash_desert') ambientColor = '#7d6847';
      else if (layout === 'storm_spire') ambientColor = '#4c4e82';
      else if (layout === 'blood_cathedral') ambientColor = '#703d4b';
      else if (layout === 'clockwork_vault') ambientColor = '#6b5e49';
      else if (own) ambientColor = own.ambient;
    }

    lCtx.globalCompositeOperation = 'source-over';
    lCtx.fillStyle = ambientColor;
    lCtx.fillRect(0, 0, lw, lh);
    lCtx.globalCompositeOperation = 'lighter';

    var self = this, lamps = own && !isDarkRift ? own.lamps : placeLook && !isDarkRift ? 0.58 : 1; // more, and two warm lights together would clip to green
    function punchLight(wx, wy, radius, color) {
      var lx = (wx - camX) * sx;
      var ly = (wy - camY) * sy;
      var lr = radius * sx;
      if (lx + lr < 0 || ly + lr < 0 || lx - lr > lw || ly - lr > lh) return;
      // One ready picture per colour, its strength comes from the alpha: a new gradient for
      // every enemy and shell in every frame is too slow
      var cutAt = color.lastIndexOf(',');
      lCtx.globalAlpha = Math.max(0, Math.min(1, parseFloat(color.slice(cutAt + 1)))) * (radius > 60 || lamps === 1 ? lamps : 0.42); // a small one shows a thing in its own colours
      lCtx.drawImage(self._lightArt(color.slice(0, cutAt)), lx - lr, ly - lr, lr * 2, lr * 2);
      lCtx.globalAlpha = 1;
    }

    // 1. Player Tank Warm Lantern + Forward Headlights + Muzzle Flash Burst!
    var p = game.player;
    if (p && p.hp > 0) {
      punchLight(p.x, p.y, 260, 'rgba(255, 232, 190, 0.92)');
      // Forward headlight pool illuminating corridors ahead!
      punchLight(p.x + Math.cos(p.hullAngle) * 105, p.y + Math.sin(p.hullAngle) * 105, 185, 'rgba(255, 224, 155, 0.72)');
      if (p.muzzleFlash > 0) {
        punchLight(p.x + Math.cos(p.turretAngle) * 32, p.y + Math.sin(p.turretAngle) * 32, 175, 'rgba(255, 195, 95, 0.95)');
      }
    }

    // 2. Sacred Eagle Shrine & Open Hellgate Portal
    var ep = map.getEagleWorldPos();
    punchLight(ep.x, ep.y, 195, game.eagleAlertTimer > 0 ? 'rgba(255, 70, 50, 0.95)' : 'rgba(255, 215, 110, 0.9)');
    if (map.portalOpen || game.lava) {
      var pp = map.getPortalWorldPos();
      punchLight(pp.x, pp.y, 210, 'rgba(185, 105, 255, 0.95)');
    }

    // 3. Flickering Wall Torches / Braziers (distinct color for all 10 biomes!)
    var torchRgb = own ? own.torch : placeLook && placeLook.torch ? placeLook.torch : layout === 'lava_bridges' ? '255, 112, 50' // red enough: on cast iron more green would look like moss
      : layout === 'frost_ring' ? '110, 225, 255'
      : (layout === 'toxic_ruins' ? '140, 255, 95'
      : (layout === 'obsidian_arena' ? '220, 95, 255'
      : (layout === 'sunken_crypt' ? '80, 232, 218'
      : (layout === 'ash_desert' ? '255, 200, 82'
      : (layout === 'storm_spire' ? '125, 185, 255'
      : (layout === 'blood_cathedral' ? '255, 72, 102'
      : (layout === 'clockwork_vault' ? '255, 178, 72' : '255, 150, 65')))))));
    for (var i = 0; i < map.torches.length; i++) {
      var tc = map.torches[i];
      if (!game.inLava(tc)) punchLight(tc.x, tc.y, 150 * fireLight(now + i * 1.7), 'rgba(' + torchRgb + ', 0.7)');
    }

    // 4. Lava / Acid / Water / Plasma / Blood Underglow illuminating adjacent walls!
    var hazRgb = own ? own.hazard : placeLook && placeLook.glow ? placeLook.glow : layout === 'lava_bridges' ? (this.placeArt && this.placeArt.flow ? '255, 100, 64' : '255, 66, 26') : layout === 'toxic_ruins' ? '115, 245, 75'
      : (layout === 'frost_ring' ? '34, 78, 150'
      : (layout === 'obsidian_arena' ? '235, 55, 145'
      : (layout === 'sunken_crypt' ? '45, 215, 230'
      : (layout === 'ash_desert' ? '245, 148, 45'
      : (layout === 'storm_spire' ? '155, 105, 255'
      : (layout === 'blood_cathedral' ? '230, 35, 68'
      : (layout === 'clockwork_vault' ? '240, 165, 48' : '255, 115, 35')))))));
    for (i = 0; i < lavaTiles.length; i++) {
      if (lavaTiles[i].steam) punchLight(lavaTiles[i].x, lavaTiles[i].y, 70, 'rgba(226, 240, 255, 0.6)');
      else if (lavaTiles[i].flare) punchLight(lavaTiles[i].x, lavaTiles[i].y, 80, 'rgba(255, 60, 90, 0.6)');
      else punchLight(lavaTiles[i].x, lavaTiles[i].y, 92, 'rgba(' + hazRgb + ', 0.23)');
    }

    // 4B. What burns in the place lights it
    for (i = 0; i < (map.landmarks || []).length; i++) {
      var mark = map.landmarks[i], markLook = LANDMARKS[mark.art], lamp = mark.open && markLook.openAt ? markLook.openAt.lamp : markLook.lamp, mid = middleOf(mark);
      if (lamp && !game.inLava({ x: mid.x, y: mid.y })) punchLight(mid.x + lamp[0], mid.y + lamp[1], lamp[2] * (game.calm ? 1 : 0.97 + 0.03 * Math.sin(now * 2.3 + i)), 'rgba(' + LANDMARKS[mark.art].rgb + ', ' + lamp[3] + ')');
    }

    if (game.lava && game.lava.y - 90 < camY + H) {
      var edgeY = (game.lava.y - camY) * sy;
      lCtx.drawImage(this._heatStrip(), 0, edgeY - 90 * sy, lw, 90 * sy + 1);
      lCtx.fillStyle = HEAT;
      lCtx.fillRect(0, edgeY, lw, Math.max(0, lh - edgeY));
    }

    // 5. Dark Altars
    for (i = 0; i < game.altars.length; i++) {
      if (game.altars[i].role === 'hq') punchLight(game.altars[i].x, game.altars[i].y, 190, 'rgba(255, 226, 190, 0.9)');
      else punchLight(game.altars[i].x, game.altars[i].y, 125, ALTAR_LIGHT[game.altars[i].role] || ALTAR_LIGHT.wrath);
    }

    // 5B. Drops, chests and enemies: a small neutral light, so the painted art keeps its
    // own colours in the dark. In a darkness rift enemies stay almost hidden.
    for (i = 0; i < game.lootDrops.length; i++) {
      punchLight(game.lootDrops[i].x, game.lootDrops[i].y, 44, 'rgba(255, 250, 240, 0.85)');
    }
    for (i = 0; i < game.chests.length; i++) {
      if (!game.chests[i].opened) punchLight(game.chests[i].x, game.chests[i].y, 46, 'rgba(255, 235, 200, 0.5)');
    }
    for (i = 0; i < game.enemies.length; i++) {
      var lit = game.enemies[i];
      if (lit.tier !== 'boss') {
        punchLight(lit.x, lit.y, lit.radius * 3, 'rgba(255, 245, 240, ' + (isDarkRift ? 0.12 : 0.8) + ')');
        continue;
      }
      // A boss is seen from afar, and even in a darkness rift there is something of him
      punchLight(lit.x, lit.y, lit.radius * 4, 'rgba(255, 245, 240, ' + (isDarkRift ? 0.3 : 0.7) + ')');
    }
    // The place where the boss comes is lit
    var gate = game.goalView && game.goalView.boss;
    if (gate) {
      var flare = Math.max(0, Math.min(1, game.goalView.t / 0.35, (IS.BOSS_VIEW.go + IS.BOSS_VIEW.stay - game.goalView.t) / 0.5));
      punchLight(gate.x, gate.y - 20, 220, 'rgba(255, 245, 240, ' + (0.55 * flare) + ')');
    }

    // 6. Flying Projectiles illuminate corridors as they pass!
    for (i = 0; i < game.projectiles.length; i++) {
      var pr = game.projectiles[i];
      punchLight(pr.x, pr.y, pr.fromPlayer ? 75 : 58, pr.fromPlayer ? 'rgba(255, 215, 130, 0.55)' : 'rgba(255, 85, 75, 0.5)');
      // The shell itself is seen in its own colours even in the dark
      punchLight(pr.x, pr.y, 26, 'rgba(255, 250, 240, 0.9)');
    }

    // 6A. Capture circles are seen from afar
    for (i = 0; i < (game.forgeZones || []).length; i++) {
      punchLight(game.forgeZones[i].x, game.forgeZones[i].y, game.forgeZones[i].radius * 1.35, 'rgba(255, 245, 225, 0.6)');
    }
    if (game.cage) punchLight(game.cage.x, game.cage.y, 130, 'rgba(255, 232, 190, 0.85)'); // a lamp burns in it
    for (i = 0; i < (game.props || []).length; i++) {
      if (game.props[i].kind === 'neutral_turret') punchLight(game.props[i].x, game.props[i].y, 58, 'rgba(235, 255, 235, 0.55)');
    }

    // 6B. Fire, smoke and beams are seen in their own colours
    for (i = 0; i < (game.blasts || []).length; i++) {
      var bl = game.blasts[i];
      var bk = bl.life / bl.maxLife;
      punchLight(bl.x, bl.y, bl.radius * 1.5, 'rgba(255, 235, 210, ' + (0.35 + 0.6 * bk) + ')');
    }
    var litBeam = function (x1, y1, x2, y2, k) {
      var steps = Math.min(12, Math.ceil(IS.UTILS.dist(x1, y1, x2, y2) / 34));
      for (var q = 0; q <= steps; q++) {
        punchLight(x1 + (x2 - x1) * q / steps, y1 + (y2 - y1) * q / steps, 34, 'rgba(255, 255, 255, ' + (0.8 * k) + ')');
      }
    };
    for (i = 0; i < (game.beamFlashes || []).length; i++) {
      var lb = game.beamFlashes[i];
      litBeam(lb.x1, lb.y1, lb.x2, lb.y2, Math.max(0, lb.life / lb.maxLife));
    }
    for (i = 0; i < game.lightningArcs.length; i++) {
      var la = game.lightningArcs[i];
      litBeam(la.x1, la.y1, la.x2, la.y2, Math.max(0, la.life / la.maxLife));
    }

    // 7. Explosion Shock Rings flash the whole surrounding area!
    for (i = 0; i < (game.shockRings || []).length; i++) {
      var sr = game.shockRings[i];
      punchLight(sr.x, sr.y, sr.maxRadius * 2.2, 'rgba(255, 175, 80, ' + ((sr.life / sr.maxLife) * 0.95) + ')');
    }

    // The edges are dark around the tank, or around the goal while it is shown
    this._darkenEdges(lCtx, lw, lh, W, H, game.goalView ? W / 2 : game.player.x - camX, game.goalView ? H / 2 : game.player.y - camY);

    // Composite smooth colored lightmap over the 2.5D scene via MULTIPLY!
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(lCanvas, 0, 0, W, H);
    ctx.restore();
  };

  // ==================== VOLUMETRIC DIAGONAL GOD-RAYS ====================
  Renderer.prototype._drawGodRays = function (ctx, W, H, theme, now) {
    var layout = (theme && theme.layout) || 'catacombs';
    var rayRgb = '255, 210, 145';
    if (layout === 'lava_bridges') rayRgb = '255, 135, 65';
    else if (layout === 'frost_ring') rayRgb = '145, 228, 255';
    else if (layout === 'toxic_ruins') rayRgb = '135, 255, 110';
    else if (layout === 'obsidian_arena') rayRgb = '225, 95, 255';
    else if (theme && theme.light) rayRgb = theme.light.ray;
    if (this.placeArt && IS.PLACE_LOOK && IS.PLACE_LOOK[layout]) rayRgb = IS.PLACE_LOOK[layout].ray || '255, 232, 205';

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = true;
    for (var i = 0; i < 4; i++) {
      var x0 = W * (0.12 + i * 0.27) + Math.sin(now * 0.25 + i) * 28;
      ctx.globalAlpha = 0.048 + 0.027 * Math.sin(now * 0.6 + i * 1.9);
      ctx.drawImage(this._rayArt(rayRgb, i % 2), x0, 0, i % 2 ? 340 : 295, H * 0.78);
    }
    ctx.restore();
  };

  // One ray of light, drawn once: strong at the top, soft at both sides, gone at the bottom.
  Renderer.prototype._rayArt = function (rgb, wide) {
    return this._readyArt('ray' + rgb + wide, 85, 128, function (c, W, H) {
      var w = wide ? 130 : 85, all = w + 210, k = W / all;
      var g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(' + rgb + ', 0.25)');
      g.addColorStop(0.62, 'rgba(' + rgb + ', 0.11)');
      g.addColorStop(1, 'rgba(' + rgb + ', 0)');
      c.fillStyle = g;
      c.globalCompositeOperation = 'lighter';
      for (var s = 0; s < 4; s++) {
        var d = s * w * 0.11;
        c.beginPath();
        c.moveTo(d * k, 0);
        c.lineTo((w - d) * k, 0);
        c.lineTo((all - d) * k, H);
        c.lineTo((170 + d) * k, H);
        c.closePath();
        c.fill();
      }
    });
  };

  // The light of the tank's lamps, drawn once
  Renderer.prototype._headlightArt = function () {
    return this._readyArt('headlight', 163, 124, function (c) {
      // Gone before the far end of the cone, so the light has no edge there
      var g = c.createRadialGradient(0, 62, 6, 0, 62, 158);
      g.addColorStop(0, 'rgba(255, 230, 165, 0.24)');
      g.addColorStop(0.5, 'rgba(255, 205, 130, 0.13)');
      g.addColorStop(1, 'rgba(255, 180, 90, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, 52);
      c.lineTo(163, 0);
      c.lineTo(163, 124);
      c.lineTo(0, 72);
      c.closePath();
      c.fill();
    });
  };

  // A picture made once and kept: a gradient made anew in every frame is slow.
  Renderer.prototype._readyArt = function (key, w, h, paint) {
    this.readyArt = this.readyArt || {};
    if (!this.readyArt[key]) {
      var cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      paint(cv.getContext('2d'), w, h);
      this.readyArt[key] = cv;
    }
    return this.readyArt[key];
  };

  // ==================== CUSTOM GOTHIC HD CROSSHAIR ====================
  Renderer.prototype._drawCrosshair = function (ctx, game, now) {
    var mx = game.mouse.x;
    var my = game.mouse.y;
    var wx = game.mouse.worldX;
    var wy = game.mouse.worldY;

    // Detect if aiming directly at an enemy or Dark Altar -> snap crimson!
    var locked = false;
    for (var i = 0; i < game.enemies.length; i++) {
      var e = game.enemies[i];
      if (e && e.hp > 0 && IS.UTILS.dist(wx, wy, e.x, e.y) <= e.radius + 14) {
        locked = true;
        break;
      }
    }
    if (!locked) {
      for (i = 0; i < game.altars.length; i++) {
        var al = game.altars[i];
        if (IS.UTILS.dist(wx, wy, al.x, al.y) <= al.radius + 14) {
          locked = true;
          break;
        }
      }
    }

    var spread = 9 + (game.player ? game.player.recoil * 1.15 : 0);
    var col = locked ? '#ff4747' : '#ffd85e';

    ctx.save();
    ctx.translate(mx, my);

    // Subtle rotating outer gothic compass arcs
    ctx.strokeStyle = locked ? 'rgba(255, 70, 70, 0.85)' : 'rgba(255, 215, 95, 0.55)';
    ctx.lineWidth = 1.5;
    var rot = now * (locked ? 2.4 : 0.75);
    for (var k = 0; k < 4; k++) {
      var a = rot + k * (Math.PI / 2);
      ctx.beginPath();
      ctx.arc(0, 0, spread + 4, a - 0.35, a + 0.35);
      ctx.stroke();
    }

    // Crisp 4 recoil ticks
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-spread - 6, 0); ctx.lineTo(-spread + 2, 0);
    ctx.moveTo(spread - 2, 0);  ctx.lineTo(spread + 6, 0);
    ctx.moveTo(0, -spread - 6); ctx.lineTo(0, -spread + 2);
    ctx.moveTo(0, spread - 2);  ctx.lineTo(0, spread + 6);
    ctx.stroke();

    // Center pinpoint dot
    ctx.fillStyle = locked ? '#ff9c9c' : '#fff8d6';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  Renderer.prototype._drawAmbientMotes = function (ctx, W, H, theme, now) {
    var layout = (theme && theme.layout) || 'catacombs';
    var moteColor = '#ffcf82';
    var rise = -1;
    if (layout === 'lava_bridges') { moteColor = '#ff8a33'; rise = -1.6; }
    else if (layout === 'frost_ring') { moteColor = '#c4f4ff'; rise = 0.9; }
    else if (layout === 'toxic_ruins') { moteColor = '#9cff5c'; rise = -0.5; }
    else if (layout === 'obsidian_arena') { moteColor = '#ff59a8'; rise = -1.3; }
    else if (theme && theme.light) { moteColor = theme.light.mote; rise = theme.light.rise; }

    var grain = (theme && theme.light && theme.light.grain) || 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // All of one strength are one path: 64 paths in a frame cost more than the ground. A step of strength is not seen
    var steps = 6, list = [];
    for (var i = 0; i < this.ambientMotes.length; i++) {
      var m = this.ambientMotes[i], k = Math.min(steps - 1, Math.floor((0.5 + 0.5 * Math.sin(now * 1.4 + m.phase)) * steps));
      (list[k] = list[k] || []).push(m);
    }
    ctx.fillStyle = moteColor;
    list.forEach(function (motes, k) {
      ctx.globalAlpha = 0.2 + 0.14 * (k + 0.5) / steps;
      ctx.beginPath();
      motes.forEach(function (m) {
        var px = (((m.x + Math.sin(now * 0.7 + m.phase) * 0.03) % 1 + 1) % 1) * W, py = (((m.y + now * m.speed * rise) % 1 + 1) % 1) * H;
        ctx.moveTo(px + m.size * grain, py);
        ctx.arc(px, py, m.size * grain, 0, Math.PI * 2);
      });
      ctx.fill();
    });
    ctx.restore();
  };

  // The dark edges of the screen: around the tank, and a little at the top and the bottom. They go into the
  // small light map, so they cost nothing at the full size of the screen (specs/steady-frames/)
  Renderer.prototype._darkenEdges = function (lCtx, lw, lh, W, H, px, py) {
    var Q = 8, vg = this.vignette;
    if (!vg || vg.forW !== W || vg.forH !== H) {
      vg = document.createElement('canvas');
      vg.width = Math.ceil(W * 2 / Q);
      vg.height = Math.ceil(H * 2 / Q);
      vg.forW = W;
      vg.forH = H;
      var vc = vg.getContext('2d');
      var grad = vc.createRadialGradient(W / Q, H / Q, 240 / Q, W / Q, H / Q, Math.max(W, H) * 0.78 / Q);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(0.65, 'rgba(4, 2, 6, 0.08)');
      grad.addColorStop(1, 'rgba(3, 1, 5, 0.38)');
      vc.fillStyle = grad;
      vc.fillRect(0, 0, vg.width, vg.height);
      this.vignette = vg;
    }
    var bars = this._readyArt('bars', 4, 180, function (c, w, h) {
      var g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(4, 2, 6, 0.42)');
      g.addColorStop(0.14, 'rgba(4, 2, 6, 0)');
      g.addColorStop(0.86, 'rgba(4, 2, 6, 0)');
      g.addColorStop(1, 'rgba(4, 2, 6, 0.50)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    });
    var vx = Math.max(0, Math.min(W, px)), vy = Math.max(0, Math.min(H, py));
    lCtx.globalCompositeOperation = 'source-over';
    lCtx.drawImage(vg, (W - vx) / Q, (H - vy) / Q, W / Q, H / Q, 0, 0, lw, lh);
    lCtx.drawImage(bars, 0, 0, lw, lh);
  };

  Renderer.prototype._drawBuildPreview = function (ctx, game) {
    var bp = IS.BUILD_BLUEPRINTS.find(function (b) { return b.id === game.selectedBlueprint; });
    if (!bp) return;
    var c = Math.floor(game.mouse.worldX / TS);
    var r = Math.floor(game.mouse.worldY / TS);
    var tx = c * TS;
    var ty = r * TS;
    var tile = game.map.getTile(c, r);
    var valid = (tile === T.FLOOR || tile === T.ICE || tile === T.BUSH) && !game.map.taken(c, r) &&
      c > 1 && r > 1 && c < game.map.cols - 2 && r < game.map.rows - 2 &&
      game.player.gold >= game.blueprintCost(bp);

    ctx.save();
    ctx.fillStyle = valid ? 'rgba(90, 235, 110, 0.25)' : 'rgba(255, 65, 55, 0.25)';
    ctx.strokeStyle = valid ? '#6eff80' : '#ff5247';
    ctx.lineWidth = 2;
    ctx.fillRect(tx + 1, ty + 1, TS - 2, TS - 2);
    ctx.strokeRect(tx + 1, ty + 1, TS - 2, TS - 2);
    var bpImg = IS.Icons.getCanvasImage(bp.art);
    if (bpImg) {
      ctx.globalAlpha = 0.85;
      ctx.drawImage(bpImg, tx + 6, ty + 6, TS - 12, TS - 12);
    }
    if (IS.Gamepad.on && valid) { // which button puts it down
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(tx + TS + 15, ty + TS / 2, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#120c0a';
      ctx.fill();
      ctx.strokeStyle = '#c9974a';
      ctx.stroke();
      ctx.font = '600 15px "Fira Sans Condensed", "Fira Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe9b8';
      ctx.fillText('A', tx + TS + 15, ty + TS / 2 + 5.5);
    }
    ctx.restore();
  };

  // One colour for everything that is the goal, and for nothing else at the edge of the screen
  var GOAL_COLOR = '#ffd54f';

  // A column of light over every target of the task and over the portal: the walls do not hide it.
  // The boss has none, he is seen anyway.
  var LIGHT_W = 64, LIGHT_H = 300;
  Renderer.prototype._drawGoalLight = function (ctx, goal, now) {
    if (goal.step === 1) return;
    var art = this.goalLight;
    if (!art) {
      art = this.goalLight = document.createElement('canvas');
      art.width = LIGHT_W;
      art.height = LIGHT_H;
      var c = art.getContext('2d');
      var side = c.createLinearGradient(0, 0, LIGHT_W, 0);
      side.addColorStop(0, 'rgba(255, 196, 60, 0)');
      side.addColorStop(0.36, 'rgba(255, 196, 60, 0.6)');
      side.addColorStop(0.5, 'rgba(255, 226, 140, 1)');
      side.addColorStop(0.64, 'rgba(255, 196, 60, 0.6)');
      side.addColorStop(1, 'rgba(255, 196, 60, 0)');
      c.fillStyle = side;
      c.fillRect(0, 0, LIGHT_W, LIGHT_H);
      var up = c.createLinearGradient(0, 0, 0, LIGHT_H);
      up.addColorStop(0, 'rgba(0, 0, 0, 0)');
      up.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
      up.addColorStop(0.94, 'rgba(0, 0, 0, 0.8)');
      up.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = up;
      c.fillRect(0, 0, LIGHT_W, LIGHT_H);
    }
    var lights = goal.lights || goal.targets;
    ctx.save();
    for (var i = 0; i < lights.length; i++) {
      var t = lights[i], breath = 0.5 + 0.5 * Math.sin(now * 2.2 + i);
      if (Math.abs(t.x - this.camX - this.viewW / 2) > this.viewW / 2 + LIGHT_W || t.y < this.camY - 40 || t.y > this.camY + this.viewH + LIGHT_H + 40) continue;
      var foot = t.y - LIGHT_H + (t instanceof IS.DarkAltar && t.role !== 'hq' ? -26 : 10); // an altar keeps its own colours
      // First as paint, so that it stays gold on a blue or green floor, then as light
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.5 + 0.15 * breath;
      ctx.drawImage(art, t.x - LIGHT_W / 2, foot);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.25 + 0.15 * breath;
      ctx.drawImage(art, t.x - LIGHT_W / 2, foot);
      ctx.translate(t.x, t.y + 6);
      this._still(ctx, 'goal', 37, 20, function (c) {
        c.strokeStyle = GOAL_COLOR;
        c.lineWidth = 2.4;
        c.beginPath();
        c.ellipse(0, 0, 34, 17, 0, 0, Math.PI * 2);
        c.stroke();
      }, 1 + 0.118 * breath);
      ctx.translate(-t.x, -t.y - 6);
    }
    ctx.restore();
  };

  // Where the panels lie on the field: the corners at the top, on a phone also the buttons under the thumb
  Renderer.prototype._panelAt = function (x, y, W, H, room) {
    var boxes = IS.Touch.on ? [[0, 0, 345, 82], [W - 405, 0, W, 66], [W - 375, H - (H > W ? 300 : 205), W, H]] : [[0, 0, 275, 145], [W - 205, 0, W, 190]];
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i];
      if (x > b[0] - room && x < b[2] + room && y > b[1] - room && y < b[3] + room) return b;
    }
    return null;
  };

  // An arrow head that hangs above the target, or stands below it where the upper place is under a panel
  Renderer.prototype._drawGoalMark = function (ctx, goal, now) {
    if (!goal.target || (IS.game && IS.game.goalView && IS.game.goalView.boss)) return; // the entrance needs no arrow
    var t = goal.target, top = t.y - goal.top - (this.camY || 0);
    var below = top < 14 || !!this._panelAt(t.x - (this.camX || 0), top, this.viewW, this.viewH, 14);
    ctx.save();
    ctx.translate(t.x, t.y + (below ? goal.top : -goal.top) + 4 * Math.sin(now * 4));
    if (below) ctx.scale(1, -1);
    ctx.beginPath();
    ctx.moveTo(0, 11); ctx.lineTo(-13, -7); ctx.lineTo(0, -2); ctx.lineTo(13, -7);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(12, 8, 10, 0.85)';
    ctx.stroke();
    ctx.fillStyle = GOAL_COLOR;
    ctx.fill();
    ctx.restore();
  };

  // The sign stands on the way from the tank to the target, where the screen or a panel ends it, and points at the target
  // from its own place. From the middle of the screen it lied near the edge of the map, where the camera stands and the tank drives.
  Renderer.prototype._edgePlace = function (from, sx, sy, W, H) {
    var self = this, R = 24, padX = 56, padY = 85, low = H - 150;
    var free = function (x, y) { return !self._panelAt(x, y, W, H, R); };
    var x = IS.UTILS.clamp(from.x, padX, W - padX), y = IS.UTILS.clamp(from.y, padY, low), b = this._panelAt(x, y, W, H, R);
    if (b) { // the tank is under a panel: the nearest free place beside it
      if (b[1] > 0) { if (b[0] - R > padX) x = b[0] - R; else y = b[1] - R; } else y = b[3] + R;
    }
    var dx = sx - x, dy = sy - y, way = Math.hypot(dx, dy) || 1, x0 = x, y0 = y;
    for (var d = 6; d < way - 50; d += 6) {
      var px = x0 + dx / way * d, py = y0 + dy / way * d;
      var qx = IS.UTILS.clamp(px, padX, W - padX), qy = IS.UTILS.clamp(py, padY, low);
      if (free(qx, qy)) { x = qx; y = qy; } // a panel on the way is passed by
      if (d >= 90 && (px !== qx || py !== qy)) break; // the edge; but not upon a tank that is at the edge itself
    }
    return { x: x, y: y };
  };

  Renderer.prototype._drawEdgeIndicators = function (ctx, game, goal, W, H, camX, camY, now) {
    var self = this, taken = null, from = { x: game.player.x - camX, y: game.player.y - camY }, was = this._edgeWas = this._edgeWas || {};
    // kind: 'goal', 'alarm', or 'extra' for what the player may skip
    function drawArrow(wx, wy, color, kind, label) {
      var sx = wx - camX;
      var sy = wy - camY;
      // On the screen the mark is enough, unless a panel lies on the target
      if (sx > 40 && sx < W - 40 && sy > 60 && sy < H - 110 && !self._panelAt(sx, sy, W, H, 0)) return;
      var at = self._edgePlace(from, sx, sy, W, H), ex = at.x, ey = at.y;
      // Two arrows to one side stand next to each other
      if (taken && Math.hypot(ex - taken.x, ey - taken.y) < 58) {
        var side = taken.x > W / 2 ? -62 : 62, beside = [[side, 0], [-side, 0], [0, 62], [0, -62]].filter(function (o) {
          var x = taken.x + o[0], y = taken.y + o[1];
          return x >= 40 && x <= W - 40 && y >= 60 && y <= H - 110 && !self._panelAt(x, y, W, H, 24);
        })[0] || [side, 0];
        ex = taken.x + beside[0];
        ey = taken.y + beside[1];
      }
      // It slides to a new place: past the corner of a panel it would jump
      var old = was[kind], dt = old ? now - old.t : 0;
      if (dt > 0 && dt < 0.3) {
        var k0 = Math.min(1 - Math.exp(-14 * dt), 900 * dt / (Math.hypot(ex - old.x, ey - old.y) || 1));
        ex = old.x + (ex - old.x) * k0;
        ey = old.y + (ey - old.y) * k0;
      }
      was[kind] = { x: ex, y: ey, t: now };
      if (kind === 'goal') taken = { x: ex, y: ey };
      var ang = Math.atan2(sy - ey, sx - ex);

      ctx.save();
      ctx.translate(ex, ey);
      if (kind === 'extra') {
        ctx.globalAlpha = 0.7;
        ctx.font = '700 11px "Fira Sans", "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000';
        ctx.fillText(label, 1, 23);
        ctx.fillStyle = color;
        ctx.fillText(label, 0, 22);
      } else {
        ctx.globalAlpha = kind === 'alarm' ? 0.8 + 0.2 * Math.sin(now * 6) : 1;
        ctx.fillStyle = 'rgba(12, 8, 10, 0.9)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 21, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.rotate(ang);
      var k = kind === 'extra' ? 0.6 : 1, push = kind === 'goal' ? 2 * Math.sin(now * 5) : 0;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(15 * k + push, 0); ctx.lineTo(-11 * k + push, -8 * k); ctx.lineTo(-6 * k + push, 0); ctx.lineTo(-11 * k + push, 8 * k); // longer than wide: one tip
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    var ep = game.map.getEagleWorldPos(), alarm = game.eagleAlertTimer > 0;
    var toEagle = goal.target && goal.target.x === ep.x && goal.target.y === ep.y;
    if (goal.target && !(alarm && toEagle)) drawArrow(goal.target.x, goal.target.y, GOAL_COLOR, 'goal');
    if (alarm) drawArrow(ep.x, ep.y, '#ff4747', 'alarm');
    else if (game.dangerAt()) drawArrow(game.dangerAt().x, game.dangerAt().y, '#ff4747', 'alarm');
    var ev = game.activeEvent;
    if (ev) drawArrow(ev.x, ev.y, '#d8c7ae', 'extra', ev.kind === 'convoy' ? say('Конвой') : (ev.kind === 'cursed_chest' ? say('Сундук') : say('Соперник')));
  };

  // Rooms are the light part of the map. A wall is a thin line at the edge of a room and rock behind
  // it stays dark: filled with the colour of its brick it was the brightest thing on the screen.
  Renderer.prototype._drawMinimapGround = function (map, scale) {
    var c = this.mmTerrainCtx, th = map.theme, s = scale * 2;
    var open = function (x, y) {
      if (!map.explored[y] || !map.explored[y][x]) return false;
      var t = map.tiles[y][x];
      return t !== T.BRICK && t !== T.STEEL;
    };
    var lay = function (x, y, color, alpha) {
      c.globalAlpha = alpha;
      c.fillStyle = color;
      c.fillRect(x * s, y * s, s, s);
      c.globalAlpha = 1;
    };
    c.fillStyle = '#0b0809';
    c.fillRect(0, 0, this.mmTerrainCanvas.width, this.mmTerrainCanvas.height);
    for (var y = 0; y < map.rows; y++) {
      for (var x = 0; x < map.cols; x++) {
        if (!map.explored[y][x]) continue;
        var t = map.tiles[y][x];
        if (t === T.BRICK || t === T.STEEL) {
          // The side of a block that looks into a room
          c.fillStyle = t === T.STEEL ? '#6f7178' : th.brickA;
          c.globalAlpha = 0.8;
          if (open(x, y - 1)) c.fillRect(x * s, y * s, s, 3);
          if (open(x, y + 1)) c.fillRect(x * s, (y + 1) * s - 3, s, 3);
          if (open(x - 1, y)) c.fillRect(x * s, y * s, 3, s);
          if (open(x + 1, y)) c.fillRect((x + 1) * s - 3, y * s, 3, s);
          c.globalAlpha = 1;
          continue;
        }
        lay(x, y, '#3a3230', 1);
        if (t === T.ICE) lay(x, y, this.placeArt && this.placeArt.slick ? '#0b0809' : '#3c99cc', this.placeArt && this.placeArt.slick ? 0.6 : 0.22);
        else if (t === T.LAVA) lay(x, y, th.hazardSpark || '#d94d1a', 0.45);
        else if (t === T.PORTAL && (map.portalOpen || IS.game.lava || IS.game.floorMode === 'escort')) lay(x, y, map.portalOpen || IS.game.lava ? '#c675ff' : '#4a3a5c', 1);
      }
    }
  };

  Renderer.prototype._drawMinimap = function (game, goal) {
    var ctx = this.mmCtx;
    var map = game.map;
    var scale = 4; // 44*4 = 176, 34*4 = 136
    var now = game.time;

    // Rebuild cached static terrain ONLY when map changes or fog reveals new tiles!
    if (map.minimapDirty || this.mmCachedFloor !== map.floor) {
      map.minimapDirty = false;
      this.mmCachedFloor = map.floor;
      this._drawMinimapGround(map, scale);
    }

    // Two pixels of the canvas for one of the page: signs are sharp on a fine screen
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.mmTerrainCanvas, 0, 0);
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    var dot = function (x, y, r) {
      ctx.beginPath();
      ctx.arc((x / TS) * scale, (y / TS) * scale, r, 0, Math.PI * 2);
      ctx.fill();
    };

    // Sacred Eagle marker (tracks moving Escort cart live!)
    var epLive = map.getEagleWorldPos();
    var ec = (epLive.x / TS) * scale;
    var er = (epLive.y / TS) * scale;
    ctx.fillStyle = (game.eagleAlertTimer > 0 && Math.floor(game.time * 8) % 2 === 0) ? '#ff2b2b' : '#ffd54f';
    ctx.fillRect(ec - 3, er - 3, 6, 6);

    // Altars
    ctx.fillStyle = '#ff3870';
    for (var i = 0; i < game.altars.length; i++) {
      var al = game.altars[i];
      dot(al.x, al.y, 2.6);
    }

    // Enemies
    for (i = 0; i < game.enemies.length; i++) {
      var e = game.enemies[i];
      if (e.tier === 'boss') {
        ctx.fillStyle = '#ff2626';
        dot(e.x, e.y, 3.8);
      } else if (e.tier !== 'normal') {
        ctx.fillStyle = e.tier === 'unique' ? '#ffaa2b' : '#5aa9ff';
        dot(e.x, e.y, 2.3);
      } else {
        ctx.fillStyle = '#d44848';
        dot(e.x, e.y, 1.6);
      }
      // A raid on the Eagle blinks, so it can be told from the rest at a glance
      if (e.raider && Math.floor(game.time * 4) % 2 === 0) {
        ctx.fillStyle = '#ffffff';
        dot(e.x, e.y, 2.5);
      }
    }

    if (game.lava) {
      var seaY = Math.min(map.rows, game.lava.y / TS) * scale;
      ctx.fillStyle = 'rgba(255, 112, 32, 0.8)';
      ctx.fillRect(0, seaY, map.cols * scale, map.rows * scale - seaY);
    }

    // Where the next raid or wave will come from
    var breach = game.dangerAt();
    if (breach) {
      ctx.strokeStyle = '#ff4747';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc((breach.x / TS) * scale, (breach.y / TS) * scale, 5 + 3 * Math.sin(now * 8), 0, Math.PI * 2);
      ctx.stroke();
    }

    // The goal: every place of the step is gold, the nearest has a pulsing ring
    ctx.fillStyle = GOAL_COLOR;
    goal.targets.forEach(function (t) { dot(t.x, t.y, 3); });
    if (goal.target) {
      ctx.strokeStyle = GOAL_COLOR;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc((goal.target.x / TS) * scale, (goal.target.y / TS) * scale, 8 + 2 * Math.sin(now * 4), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Player
    var px = (game.player.x / TS) * scale;
    var py = (game.player.y / TS) * scale;
    // An arrow that shows where the tank is heading
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(game.player.hullAngle);
    ctx.beginPath();
    ctx.moveTo(5, 0);
    ctx.lineTo(-3.5, 3.6);
    ctx.lineTo(-1.8, 0);
    ctx.lineTo(-3.5, -3.6);
    ctx.closePath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0b0809';
    ctx.stroke();
    ctx.fillStyle = IS.SIGNS.own;
    ctx.fill();
    ctx.restore();
  };

  IS.Renderer = Renderer;
})(window.IronSanctuary);
