window.IronSanctuary = window.IronSanctuary || {};

(function (IS) {
  var say = IS.say;
  var T = IS.TILES;
  var TS = IS.TILE_SIZE;
  var U = IS.UTILS;

  function DungeonMap(floorNum, forcedThemeId) {
    this.floor = floorNum;
    this.cols = IS.MAP_COLS;
    this.rows = IS.MAP_ROWS;
    this.width = this.cols * TS;
    this.height = this.rows * TS;
    // Pick forced biome theme (from Rift choice / saved run) or deterministic default by floor
    var baseTheme = null;
    if (forcedThemeId) {
      baseTheme = IS.place(forcedThemeId);
    }
    if (!baseTheme) baseTheme = IS.FLOOR_THEMES[(floorNum - 1) % IS.FLOOR_THEMES.length];
    var abyssStart = (IS.CAMPAIGN_FLOORS || 10) + 1;
    if (floorNum >= abyssStart) {
      this.theme = Object.assign({}, baseTheme, {
        name: say('Бездна: {place}', { place: baseTheme.name }),
        bossId: 'iron_lord',
        chimeraBossId: IS.chimeraBossId(floorNum),
        isAbyss: true
      });
    } else {
      this.theme = baseTheme;
    }

    this.tiles = [];
    this.tileHp = [];
    this.tileMaxHp = [];
    this.floorVar = [];
    this.explored = [];
    this.torches = [];
    this.rails = []; // of the city: tram tracks { r } from side to side or { c, r0, r1 } from north to south
    this.towers = []; // of the city: searchlights { c, r, mid, swing }, each stands on a block of steel and falls with it
    this.belts = []; // of the factory: { c0, c1, r0, r1, dir }, tiles; dir 1: to the right
    this.landmarks = []; // things larger than a block (specs/epic-places/): { art, c0, r0, c1, r1, round }, tiles; nothing breaks them
    this.bridges = []; // over molten metal, from north to south: { c, r0, r1 }, the middle column and the tiles with metal below
    this.posts = []; // blocks of steel that look like posts of a bridge { c, r }; each breaks as common steel does
    this.rooms = [];
    this.eagleTile = { c: Math.floor(this.cols / 2), r: this.rows - 4 };
    this.eagleOverridePos = null; // Used by Eagle Evacuation (Escort) floor mode!
    this.portalTile = { c: Math.floor(this.cols / 2), r: 3 };
    this.exitTile = null;
    this.portalOpen = false;
    this.eagleWallCoords = [];
    this.minimapDirty = true;

    this.generate();
  }

  DungeonMap.prototype.generate = function () {
    var r, c;
    for (r = 0; r < this.rows; r++) {
      this.tiles[r] = [];
      this.tileHp[r] = [];
      this.tileMaxHp[r] = [];
      this.floorVar[r] = [];
      this.explored[r] = [];
      for (c = 0; c < this.cols; c++) {
        var border = (r === 0 || c === 0 || r === this.rows - 1 || c === this.cols - 1);
        this.tiles[r][c] = border ? T.STEEL : T.BRICK;
        this.tileHp[r][c] = border ? 999 : 3;
        this.tileMaxHp[r][c] = border ? 999 : 3;
        this.floorVar[r][c] = Math.floor(IS.RNG.next() * 4);
        this.explored[r][c] = false;
      }
    }

    // 1. Carve Sanctuary Citadel (bottom center) around the Sacred Eagle
    var ec = this.eagleTile.c;
    var er = this.eagleTile.r;
    this._carveRect(ec - 7, er - 4, ec + 7, er + 2, T.FLOOR);

    // 2. Carve Boss/Portal Sanctum (top center)
    var pc = this.portalTile.c;
    var pr = this.portalTile.r;
    this._carveRect(pc - 6, pr - 1, pc + 6, pr + 4, T.FLOOR);
    this.setTile(pc, pr, T.PORTAL);

    // 3. Carve Biome-Specific Dungeon Architecture!
    var layout = this.theme.layout || 'catacombs';
    this.rooms = [];

    if (layout === 'lava_bridges') {
      // FLOOR 2: Volcanic Foundry — wide horizontal lava river & vertical side channels crossed by fortified bridges!
      this._carveRect(3, 7, this.cols - 4, this.rows - 9, T.FLOOR);
      // Lava river across the middle (row 15..17)
      for (c = 2; c < this.cols - 2; c++) {
        this._safeSet(c, 15, T.LAVA);
        this._safeSet(c, 16, T.LAVA);
        this._safeSet(c, 17, T.LAVA);
      }
      // 3 stone bridges across the lava river (left, center, right)
      var bridges = [8, 22, 35];
      for (var bi = 0; bi < bridges.length; bi++) {
        this._carveRect(bridges[bi] - 1, 14, bridges[bi] + 1, 18, T.FLOOR);
        this.bridges.push({ c: bridges[bi], r0: 15, r1: 17 });
        // Steel posts at the four corners of a bridge
        [[-2, 14], [2, 14], [-2, 18], [2, 18]].forEach(function (at) {
          this.posts.push({ c: bridges[bi] + at[0], r: at[1] });
          this._safeSet(bridges[bi] + at[0], at[1], T.STEEL);
        }, this);
      }
      // Brick foundry smelters & cover walls
      for (var fy = 9; fy <= 22; fy += 5) {
        if (fy >= 14 && fy <= 18) continue;
        for (var fx = 6; fx <= this.cols - 7; fx += 8) {
          if (fx === 22 && fy > 18) continue; // it would close the middle bridge between its posts
          this._safeSet(fx, fy, T.STEEL);
          this._safeSet(fx + 1, fy, T.BRICK);
          this._safeSet(fx - 1, fy, T.BRICK);
        }
      }
      this.rooms = [
        { cx: 8,  cy: 10, x1: 4,  y1: 7,  x2: 13, y2: 13 },
        { cx: 22, cy: 10, x1: 17, y1: 7,  x2: 27, y2: 13 },
        { cx: 35, cy: 10, x1: 30, y1: 7,  x2: 39, y2: 13 },
        { cx: 9,  cy: 21, x1: 4,  y1: 19, x2: 15, y2: 24 },
        { cx: 34, cy: 21, x1: 28, y1: 19, x2: 39, y2: 24 },
        { cx: 22, cy: 21, x1: 17, y1: 19, x2: 26, y2: 24 }
      ];
      this._carveCorridor(ec, er - 4, 22, 21, 2);
      this._carveCorridor(22, 10, pc, pr + 3, 2);
      // East of the middle bridge the river is a lake with the great anvil in it: the convoy goes up the middle
      for (var ly = 12; ly <= 19; ly++) {
        for (var lk = 25; lk <= 32; lk++) this._safeSet(lk, ly, T.LAVA);
      }
      this._landmark('anvil', 26, 14, 31, 17, true);
      // Furnaces burn in the northern wall
      [5, 11, 30, 36].forEach(function (fc) { this._landmark('furnace', fc, 5, fc + 2, 6); }, this);
    } else if (layout === 'frost_ring') {
      // FLOOR 3: Frozen Frost Crypt — giant icy ring arena + central glacial island + slippery ICE speedways!
      this._carveRect(4, 7, this.cols - 5, this.rows - 9, T.FLOOR);
      // Fill speedway ring with slippery ICE tiles!
      for (r = 9; r <= 23; r++) {
        for (c = 6; c <= this.cols - 7; c++) {
          var isOuterRing = (r <= 11 || r >= 21 || c <= 9 || c >= this.cols - 10);
          if (isOuterRing) this._safeSet(c, r, T.ICE);
        }
      }
      // Glacial fortress walls separating inner sanctuary from outer ring (with 4 gates)
      for (c = 13; c <= 30; c++) {
        if (Math.abs(c - 22) > 2) {
          this._safeSet(c, 12, T.BRICK);
          this._safeSet(c, 20, T.BRICK);
        }
      }
      for (r = 12; r <= 20; r++) {
        if (Math.abs(r - 16) > 1) {
          this._safeSet(13, r, T.STEEL);
          this._safeSet(30, r, T.STEEL);
        }
      }
      // Frozen abyss lakes in corners
      this._carveRect(15, 14, 17, 15, T.LAVA);
      this._carveRect(26, 17, 28, 18, T.LAVA);
      this.rooms = [
        { cx: 8,  cy: 10, x1: 5,  y1: 8,  x2: 11, y2: 13 },
        { cx: 22, cy: 16, x1: 18, y1: 13, x2: 25, y2: 19 },
        { cx: 35, cy: 10, x1: 32, y1: 8,  x2: 38, y2: 13 },
        { cx: 8,  cy: 22, x1: 5,  y1: 19, x2: 11, y2: 24 },
        { cx: 35, cy: 22, x1: 32, y1: 19, x2: 38, y2: 24 },
        { cx: 22, cy: 9,  x1: 18, y1: 7,  x2: 26, y2: 11 }
      ];
      this._carveCorridor(ec, er - 4, 22, 22, 2);
      this._carveCorridor(22, 9, pc, pr + 3, 2);
    } else if (layout === 'toxic_ruins') {
      // FLOOR 4: Plague Swamp Ruins — asymmetric winding chambers, acid pools & thick ambush brambles!
      var swampRooms = [
        { cx: 10, cy: 8,  hw: 6, hh: 3 },
        { cx: 31, cy: 9,  hw: 7, hh: 4 },
        { cx: 16, cy: 15, hw: 6, hh: 4 },
        { cx: 33, cy: 18, hw: 6, hh: 4 },
        { cx: 9,  cy: 22, hw: 6, hh: 4 },
        { cx: 24, cy: 22, hw: 5, hh: 3 }
      ];
      for (var si = 0; si < swampRooms.length; si++) {
        var sr = swampRooms[si];
        this._carveRect(sr.cx - sr.hw, sr.cy - sr.hh, sr.cx + sr.hw, sr.cy + sr.hh, T.FLOOR);
        this.rooms.push({ cx: sr.cx, cy: sr.cy, x1: sr.cx - sr.hw, y1: sr.cy - sr.hh, x2: sr.cx + sr.hw, y2: sr.cy + sr.hh });
      }
      this._carveCorridor(ec, er - 4, 24, 22, 2);
      this._carveCorridor(24, 22, 16, 15, 2);
      this._carveCorridor(16, 15, 10, 8, 2);
      this._carveCorridor(16, 15, 31, 9, 2);
      this._carveCorridor(31, 9, 33, 18, 2);
      this._carveCorridor(33, 18, 24, 22, 2);
      this._carveCorridor(9, 22, 16, 15, 2);
      this._carveCorridor(9, 22, ec - 6, er - 2, 2);
      this._carveCorridor(10, 8, pc, pr + 3, 2);
      this._carveCorridor(31, 9, pc + 4, pr + 2, 2);
      // Dense bushes and glowing acid pools
      for (r = 6; r < this.rows - 8; r++) {
        for (c = 3; c < this.cols - 3; c++) {
          if (this.tiles[r][c] === T.FLOOR) {
            var rnd = IS.RNG.next();
            if (rnd < 0.14) this._safeSet(c, r, T.BUSH);
            else if (rnd < 0.175 && U.dist(c, r, ec, er) > 9) this._safeSet(c, r, T.LAVA);
          }
        }
      }
    } else if (layout === 'obsidian_arena') {
      // FLOOR 5+: Grand Obsidian Colosseum — massive open central battleground with monumental steel pillars & hellfire moats!
      this._carveRect(4, 6, this.cols - 5, this.rows - 9, T.FLOOR);
      // Monumental Colosseum steel monoliths in symmetric pairs
      var pillars = [
        [11, 10], [32, 10], [17, 13], [26, 13],
        [11, 19], [32, 19], [17, 19], [26, 19]
      ];
      for (var pi = 0; pi < pillars.length; pi++) {
        var px = pillars[pi][0], py = pillars[pi][1];
        this._safeSet(px, py, T.STEEL);
        this._safeSet(px + 1, py, T.STEEL);
        this._safeSet(px, py + 1, T.BRICK);
        this._safeSet(px + 1, py + 1, T.BRICK);
      }
      // Flanking hellfire moats on far left & right edges
      for (r = 8; r <= 23; r++) {
        if (r % 5 !== 0) {
          this._safeSet(5, r, T.LAVA);
          this._safeSet(this.cols - 6, r, T.LAVA);
        }
      }
      this.rooms = [
        { cx: 9,  cy: 9,  x1: 6,  y1: 7,  x2: 14, y2: 12 },
        { cx: 22, cy: 14, x1: 18, y1: 11, x2: 26, y2: 18 },
        { cx: 34, cy: 9,  x1: 29, y1: 7,  x2: 37, y2: 12 },
        { cx: 9,  cy: 21, x1: 6,  y1: 18, x2: 14, y2: 24 },
        { cx: 34, cy: 21, x1: 29, y1: 18, x2: 37, y2: 24 },
        { cx: 22, cy: 22, x1: 18, y1: 20, x2: 26, y2: 24 }
      ];
      this._carveCorridor(ec, er - 4, 22, 22, 3);
      this._carveCorridor(22, 14, pc, pr + 3, 3);
    } else if (layout === 'sunken_crypt') {
      // BIOME VI: Sunken Crypt — twin vertical flooded canals splitting 3 island galleries with stone causeways!
      this._carveRect(3, 7, this.cols - 4, this.rows - 9, T.FLOOR);
      for (r = 7; r <= this.rows - 9; r++) {
        this._safeSet(14, r, T.LAVA);
        this._safeSet(15, r, T.LAVA);
        this._safeSet(28, r, T.LAVA);
        this._safeSet(29, r, T.LAVA);
      }
      // 3 stone causeway bridges across both flooded canals
      var causeways = [10, 16, 22];
      for (var cw = 0; cw < causeways.length; cw++) {
        this._carveRect(13, causeways[cw] - 1, 16, causeways[cw] + 1, T.FLOOR);
        this._carveRect(27, causeways[cw] - 1, 30, causeways[cw] + 1, T.FLOOR);
      }
      // Sunken masonry alcoves & mossy cover
      for (var sr2 = 8; sr2 <= 23; sr2 += 5) {
        this._safeSet(7, sr2, T.STEEL);
        this._safeSet(8, sr2, T.BRICK);
        this._safeSet(35, sr2, T.BRICK);
        this._safeSet(36, sr2, T.STEEL);
        if (sr2 !== 13) {
          this._safeSet(20, sr2, T.BRICK);
          this._safeSet(23, sr2, T.BRICK);
        }
      }
      this.rooms = [
        { cx: 8,  cy: 10, x1: 4,  y1: 7,  x2: 12, y2: 13 },
        { cx: 22, cy: 10, x1: 17, y1: 7,  x2: 26, y2: 13 },
        { cx: 35, cy: 10, x1: 31, y1: 7,  x2: 39, y2: 13 },
        { cx: 8,  cy: 21, x1: 4,  y1: 18, x2: 12, y2: 24 },
        { cx: 22, cy: 18, x1: 17, y1: 15, x2: 26, y2: 22 },
        { cx: 35, cy: 21, x1: 31, y1: 18, x2: 39, y2: 24 }
      ];
      this._carveCorridor(ec, er - 4, 22, 18, 2);
      this._carveCorridor(22, 10, pc, pr + 3, 2);
    } else if (layout === 'ash_desert') {
      // BIOME VII: Ash Dune Citadel — wide sniper desert amphitheater with concentric broken sandstone walls & tar pits!
      this._carveRect(3, 6, this.cols - 4, this.rows - 9, T.FLOOR);
      // Outer broken sandstone bastion ring with 4 wide breach gates
      for (c = 10; c <= 33; c++) {
        if (Math.abs(c - 22) > 3 && Math.abs(c - 14) > 1 && Math.abs(c - 29) > 1) {
          this._safeSet(c, 10, T.BRICK);
          this._safeSet(c, 22, T.BRICK);
        }
      }
      for (r = 10; r <= 22; r++) {
        if (Math.abs(r - 16) > 2) {
          this._safeSet(10, r, T.BRICK);
          this._safeSet(33, r, T.BRICK);
        }
      }
      // Corner brass obelisks & burning tar pits
      var obelisks = [[10, 10], [33, 10], [10, 22], [33, 22], [18, 14], [25, 14], [18, 18], [25, 18]];
      for (var oi = 0; oi < obelisks.length; oi++) {
        this._safeSet(obelisks[oi][0], obelisks[oi][1], T.STEEL);
      }
      this._carveRect(5, 14, 7, 17, T.LAVA);
      this._carveRect(this.cols - 8, 14, this.cols - 6, 17, T.LAVA);
      // Dry desert scrub ambushes
      for (var di = 0; di < 18; di++) {
        var dc = U.randInt(5, this.cols - 6);
        var dr = U.randInt(8, this.rows - 10);
        if (this.tiles[dr][dc] === T.FLOOR && Math.abs(dc - 22) > 3) this._safeSet(dc, dr, T.BUSH);
      }
      this.rooms = [
        { cx: 7,  cy: 9,  x1: 4,  y1: 7,  x2: 11, y2: 12 },
        { cx: 22, cy: 16, x1: 16, y1: 12, x2: 27, y2: 20 },
        { cx: 36, cy: 9,  x1: 32, y1: 7,  x2: 39, y2: 12 },
        { cx: 7,  cy: 21, x1: 4,  y1: 19, x2: 11, y2: 24 },
        { cx: 36, cy: 21, x1: 32, y1: 19, x2: 39, y2: 24 },
        { cx: 22, cy: 8,  x1: 17, y1: 6,  x2: 26, y2: 10 }
      ];
      this._carveCorridor(ec, er - 4, 22, 16, 3);
      this._carveCorridor(22, 8, pc, pr + 3, 3);
    } else if (layout === 'storm_spire') {
      // BIOME VIII: Storm Inquisition Spire — geometric cross dynamo hall + 4 capacitor bays + plasma conduits!
      this._carveRect(17, 6, 26, this.rows - 9, T.FLOOR);
      this._carveRect(4, 13, this.cols - 5, 19, T.FLOOR);
      var bays = [
        { cx: 9,  cy: 9,  x1: 5,  y1: 7,  x2: 13, y2: 11 },
        { cx: 34, cy: 9,  x1: 30, y1: 7,  x2: 38, y2: 11 },
        { cx: 9,  cy: 22, x1: 5,  y1: 20, x2: 13, y2: 24 },
        { cx: 34, cy: 22, x1: 30, y1: 20, x2: 38, y2: 24 }
      ];
      for (var bi2 = 0; bi2 < bays.length; bi2++) {
        var b2 = bays[bi2];
        this._carveRect(b2.x1, b2.y1, b2.x2, b2.y2, T.FLOOR);
        this._carveCorridor(b2.cx, b2.cy, 22, 16, 2);
        this._carveCorridor(b2.cx, b2.cy, b2.cx, 16, 2);
      }
      // Plasma conduit squares flanking the central core
      this._carveRect(15, 11, 16, 12, T.LAVA);
      this._carveRect(27, 11, 28, 12, T.LAVA);
      this._carveRect(15, 20, 16, 21, T.LAVA);
      this._carveRect(27, 20, 28, 21, T.LAVA);
      // Steel conductor nodes inside main halls
      var conds = [[19, 10], [24, 10], [19, 21], [24, 21], [13, 16], [30, 16]];
      for (var ci2 = 0; ci2 < conds.length; ci2++) {
        this._safeSet(conds[ci2][0], conds[ci2][1], T.STEEL);
      }
      this.rooms = [
        bays[0],
        { cx: 22, cy: 16, x1: 18, y1: 13, x2: 25, y2: 19 },
        bays[1],
        bays[2],
        bays[3],
        { cx: 22, cy: 9,  x1: 18, y1: 7,  x2: 25, y2: 11 }
      ];
      this._carveCorridor(ec, er - 4, 22, 16, 2);
      this._carveCorridor(22, 9, pc, pr + 3, 2);
    } else if (layout === 'blood_cathedral') {
      // BIOME IX: Crimson Cathedral of Bones — grand gothic nave with twin colonnades, blood canals & side chapels!
      this._carveRect(4, 6, this.cols - 5, this.rows - 9, T.FLOOR);
      // Twin colonnade pillars running down the grand nave
      for (r = 8; r <= 22; r += 3) {
        this._safeSet(16, r, T.STEEL);
        this._safeSet(16, r + 1, T.BRICK);
        this._safeSet(27, r, T.STEEL);
        this._safeSet(27, r + 1, T.BRICK);
      }
      // Flanking blood channels along outer aisles (with chapel crossings)
      for (r = 8; r <= 23; r++) {
        if (r !== 11 && r !== 12 && r !== 19 && r !== 20) {
          this._safeSet(11, r, T.LAVA);
          this._safeSet(32, r, T.LAVA);
        }
      }
      // Side chapel partitions
      for (c = 5; c <= 10; c++) {
        if (c !== 7 && c !== 8) this._safeSet(c, 15, T.BRICK);
      }
      for (c = 33; c <= 38; c++) {
        if (c !== 35 && c !== 36) this._safeSet(c, 15, T.BRICK);
      }
      this.rooms = [
        { cx: 7,  cy: 10, x1: 5,  y1: 7,  x2: 10, y2: 14 },
        { cx: 22, cy: 11, x1: 18, y1: 7,  x2: 25, y2: 15 },
        { cx: 36, cy: 10, x1: 33, y1: 7,  x2: 38, y2: 14 },
        { cx: 7,  cy: 20, x1: 5,  y1: 16, x2: 10, y2: 24 },
        { cx: 36, cy: 20, x1: 33, y1: 16, x2: 38, y2: 24 },
        { cx: 22, cy: 20, x1: 18, y1: 16, x2: 25, y2: 24 }
      ];
      this._carveCorridor(ec, er - 4, 22, 20, 3);
      this._carveCorridor(22, 11, pc, pr + 3, 3);
    } else if (layout === 'clockwork_vault') {
      // BIOME X: Clockwork Gear Vault — interlocking symmetrical gear chambers, oiled conveyor speedways & brass furnaces!
      this._carveRect(4, 7, this.cols - 5, this.rows - 9, T.FLOOR);
      // 4 symmetrical gear axle hubs (2x2 steel + brick teeth)
      var hubs = [[11, 11], [31, 11], [11, 20], [31, 20]];
      for (var hi = 0; hi < hubs.length; hi++) {
        var hx = hubs[hi][0], hy = hubs[hi][1];
        this._safeSet(hx, hy, T.STEEL);
        this._safeSet(hx + 1, hy, T.STEEL);
        this._safeSet(hx, hy + 1, T.STEEL);
        this._safeSet(hx + 1, hy + 1, T.STEEL);
        this._safeSet(hx - 1, hy, T.BRICK);
        this._safeSet(hx + 2, hy + 1, T.BRICK);
        this._safeSet(hx, hy - 1, T.BRICK);
        this._safeSet(hx + 1, hy + 2, T.BRICK);
      }
      // Oiled conveyor speed lanes (T.ICE) forming a central cross-gear track
      for (c = 15; c <= 28; c++) {
        this._safeSet(c, 15, T.ICE);
        this._safeSet(c, 16, T.ICE);
      }
      for (r = 9; r <= 22; r++) {
        this._safeSet(21, r, T.ICE);
        this._safeSet(22, r, T.ICE);
      }
      // Molten brass oil troughs on flanks
      this._carveRect(5, 15, 6, 17, T.LAVA);
      this._carveRect(this.cols - 7, 15, this.cols - 6, 17, T.LAVA);
      this.rooms = [
        { cx: 7,  cy: 9,  x1: 5,  y1: 7,  x2: 10, y2: 12 },
        { cx: 22, cy: 11, x1: 16, y1: 8,  x2: 27, y2: 14 },
        { cx: 36, cy: 9,  x1: 33, y1: 7,  x2: 38, y2: 12 },
        { cx: 7,  cy: 22, x1: 5,  y1: 19, x2: 10, y2: 24 },
        { cx: 36, cy: 22, x1: 33, y1: 19, x2: 38, y2: 24 },
        { cx: 22, cy: 21, x1: 16, y1: 18, x2: 27, y2: 24 }
      ];
      this._carveCorridor(ec, er - 4, 22, 21, 2);
      this._carveCorridor(22, 11, pc, pr + 3, 2);
    } else if (layout === 'factory') {
      // The tank factory: one long hall, two belts from wall to wall and islands of machines between them
      this._carveRect(3, 6, this.cols - 4, this.rows - 9, T.FLOOR);
      this.belts = [
        { c0: 3, c1: this.cols - 4, r0: 13, r1: 14, dir: 1 },
        { c0: 3, c1: this.cols - 4, r0: 20, r1: 21, dir: -1 }
      ];
      // A machine: a press or a generator in a block of steel panels. A row stays free above each belt for the front of a wall
      var machines = [[7, 7], [14, 8], [28, 8], [36, 7], [8, 16], [16, 16], [26, 16], [34, 16], [6, 24], [13, 23], [29, 23], [36, 24]];
      for (var mi = 0; mi < machines.length; mi++) {
        var mc = machines[mi][0], mr = machines[mi][1], wide = mr === 16 ? 2 : 1;
        for (c = mc - 1; c <= mc + wide; c++) {
          this._safeSet(c, mr, c === mc ? T.STEEL : T.BRICK);
          if (wide === 2) this._safeSet(c, mr + 1, c === mc + 1 ? T.STEEL : T.BRICK);
        }
      }
      // Troughs of molten steel at the side walls
      this._carveRect(3, 16, 4, 17, T.LAVA);
      this._carveRect(this.cols - 5, 16, this.cols - 4, 17, T.LAVA);
      this.rooms = [
        { cx: 10, cy: 9,  x1: 4,  y1: 6,  x2: 13, y2: 11 },
        { cx: 22, cy: 9,  x1: 17, y1: 6,  x2: 26, y2: 11 },
        { cx: 33, cy: 9,  x1: 30, y1: 6,  x2: 39, y2: 11 },
        { cx: 10, cy: 22, x1: 4,  y1: 18, x2: 12, y2: 25 },
        { cx: 33, cy: 22, x1: 31, y1: 18, x2: 39, y2: 25 },
        { cx: 22, cy: 17, x1: 18, y1: 14, x2: 25, y2: 19 }
      ];
      this._carveCorridor(ec, er - 4, 22, 22, 2);
      this._carveCorridor(22, 9, pc, pr + 3, 2);
    } else if (layout === 'city') {
      // The city at dawn: an avenue from north to south, three streets across it, houses and ruins between them
      this._carveRect(3, 6, this.cols - 4, this.rows - 9, T.FLOOR);
      this.rails = [{ r: 13 }, { c: 22, r0: pr + 1, r1: er - 3 }]; // from the portal to the wall of the Eagle
      // A house is a solid block, a ruin has only its walls: [c0, r0, c1, r1, then its gaps]
      [[3, 8, 5, 10], [15, 8, 17, 10], [27, 8, 29, 10], [38, 8, 40, 10], [12, 16, 16, 18], [28, 16, 32, 18],
        [3, 21, 5, 23], [15, 21, 17, 23], [27, 21, 29, 23], [38, 21, 40, 23],
        [5, 15, 9, 18, 7, 18, 9, 16], [35, 15, 39, 18, 37, 15, 35, 17]].forEach(function (h) {
        for (var hr = h[1]; hr <= h[3]; hr++) for (var hc = h[0]; hc <= h[2]; hc++) {
          var gap = h.length > 4 && ((hr > h[1] && hr < h[3] && hc > h[0] && hc < h[2]) || (hc === h[4] && hr === h[5]) || (hc === h[6] && hr === h[7]));
          if (!gap) this._safeSet(hc, hr, T.BRICK);
        }
      }, this);
      [[14, 12], [26, 11], [12, 24], [31, 24], [18, 19], [26, 15]].forEach(function (b) { this._safeSet(b[0], b[1], T.STEEL); }, this);
      // Their beams never reach the courtyard of the Eagle
      this.towers = [{ c: 18, r: 11, mid: 0.6, swing: 0.8 }, { c: 32, r: 14, mid: Math.PI, swing: 0.7 }, { c: 13, r: 20, mid: -0.3, swing: 0.6 }];
      this.towers.forEach(function (t) { this._safeSet(t.c, t.r, T.STEEL); }, this);
      this.rooms = [
        { cx: 10, cy: 9,  x1: 6,  y1: 6,  x2: 14, y2: 12 },
        { cx: 22, cy: 9,  x1: 18, y1: 7,  x2: 26, y2: 12 },
        { cx: 33, cy: 9,  x1: 30, y1: 6,  x2: 37, y2: 12 },
        { cx: 10, cy: 22, x1: 6,  y1: 19, x2: 14, y2: 25 },
        { cx: 33, cy: 22, x1: 30, y1: 19, x2: 37, y2: 25 },
        { cx: 22, cy: 17, x1: 18, y1: 14, x2: 26, y2: 20 }
      ];
      this._carveCorridor(ec, er - 4, 22, 22, 2);
      this._carveCorridor(22, 9, pc, pr + 3, 2);
    } else {
      // FLOOR 1: Gothic Catacombs (6 wing chambers + brick corridors)
      var roomTemplates = [
        { cx: 8,  cy: 9,  hw: 5, hh: 4 },
        { cx: 22, cy: 13, hw: 6, hh: 4 },
        { cx: 35, cy: 9,  hw: 5, hh: 4 },
        { cx: 8,  cy: 21, hw: 5, hh: 4 },
        { cx: 35, cy: 21, hw: 5, hh: 4 },
        { cx: 22, cy: 21, hw: 5, hh: 3 }
      ];
      for (var i = 0; i < roomTemplates.length; i++) {
        var rt = roomTemplates[i];
        var cx = U.clamp(rt.cx + U.randInt(-1, 1), 6, this.cols - 7);
        var cy = U.clamp(rt.cy + U.randInt(-1, 1), 7, this.rows - 9);
        this._carveRect(cx - rt.hw, cy - rt.hh, cx + rt.hw, cy + rt.hh, T.FLOOR);
        this.rooms.push({ cx: cx, cy: cy, x1: cx - rt.hw, y1: cy - rt.hh, x2: cx + rt.hw, y2: cy + rt.hh });
      }
      this._carveCorridor(ec, er - 4, this.rooms[5].cx, this.rooms[5].cy, 2);
      this._carveCorridor(this.rooms[5].cx, this.rooms[5].cy, this.rooms[1].cx, this.rooms[1].cy, 2);
      this._carveCorridor(this.rooms[1].cx, this.rooms[1].cy, pc, pr + 3, 2);
      this._carveCorridor(this.rooms[0].cx, this.rooms[0].cy, this.rooms[1].cx, this.rooms[1].cy, 2);
      this._carveCorridor(this.rooms[2].cx, this.rooms[2].cy, this.rooms[1].cx, this.rooms[1].cy, 2);
      this._carveCorridor(this.rooms[0].cx, this.rooms[0].cy, this.rooms[3].cx, this.rooms[3].cy, 2);
      this._carveCorridor(this.rooms[2].cx, this.rooms[2].cy, this.rooms[4].cx, this.rooms[4].cy, 2);
      this._carveCorridor(this.rooms[3].cx, this.rooms[3].cy, ec - 6, er - 2, 2);
      this._carveCorridor(this.rooms[4].cx, this.rooms[4].cy, ec + 6, er - 2, 2);
      this._carveCorridor(this.rooms[0].cx, this.rooms[0].cy, pc - 5, pr + 2, 2);
      this._carveCorridor(this.rooms[2].cx, this.rooms[2].cy, pc + 5, pr + 2, 2);

      for (i = 0; i < this.rooms.length; i++) {
        var rm = this.rooms[i];
        var pattern = U.randInt(0, 3);
        if (pattern === 0) {
          this._safeSet(rm.cx - 2, rm.cy - 1, T.STEEL);
          this._safeSet(rm.cx + 2, rm.cy - 1, T.STEEL);
          this._safeSet(rm.cx - 2, rm.cy + 1, T.BRICK);
          this._safeSet(rm.cx + 2, rm.cy + 1, T.BRICK);
        } else if (pattern === 1) {
          for (var lx = rm.cx - 2; lx <= rm.cx + 2; lx++) {
            if (lx !== rm.cx) this._safeSet(lx, rm.cy, T.LAVA);
          }
        } else if (pattern === 2) {
          this._safeSet(rm.cx - 2, rm.cy - 2, T.BRICK);
          this._safeSet(rm.cx - 1, rm.cy - 2, T.BRICK);
          this._safeSet(rm.cx + 1, rm.cy + 2, T.BRICK);
          this._safeSet(rm.cx + 2, rm.cy + 2, T.BRICK);
          this._safeSet(rm.cx + 2, rm.cy - 1, T.STEEL);
        } else {
          for (var by = rm.cy - 1; by <= rm.cy + 1; by++) {
            for (var bx = rm.cx - 2; bx <= rm.cx + 2; bx++) {
              if (IS.RNG.next() < 0.6) this._safeSet(bx, by, T.BUSH);
            }
          }
        }
      }
      for (r = 2; r < this.rows - 2; r++) {
        for (c = 2; c < this.cols - 2; c++) {
          if (this.tiles[r][c] === T.BRICK && IS.RNG.next() < 0.14) {
            if (Math.abs(c - ec) > 6 || r < er - 5) this.setTile(c, r, T.STEEL);
          }
        }
      }
    }

    // Ensure every room center is always walkable floor (never blocked by random hazard/pillar)
    for (var rc = 0; rc < this.rooms.length; rc++) {
      this.setTile(this.rooms[rc].cx, this.rooms[rc].cy, T.FLOOR);
    }

    // 6. Build the brick fortress around the Sacred Eagle (enclosed on all 4 sides)!
    this.eagleWallCoords = [
      { c: ec - 2, r: er - 2 }, { c: ec - 1, r: er - 2 }, { c: ec, r: er - 2 },
      { c: ec + 1, r: er - 2 }, { c: ec + 2, r: er - 2 },
      { c: ec - 2, r: er - 1 }, { c: ec + 2, r: er - 1 },
      { c: ec - 2, r: er },     { c: ec + 2, r: er },
      { c: ec - 2, r: er + 1 }, { c: ec - 1, r: er + 1 }, { c: ec, r: er + 1 },
      { c: ec + 1, r: er + 1 }, { c: ec + 2, r: er + 1 }
    ];
    // Clear inner sanctuary pad
    this._carveRect(ec - 1, er - 1, ec + 1, er + 1, T.FLOOR);
    // Clear outer walkway around fortress
    this._carveRect(ec - 5, er - 4, ec + 5, er - 3, T.FLOOR);
    this.rebuildEagleWalls(false);

    // Open floor by the left wall of the fortress
    this._carveRect(ec - 5, er - 1, ec - 3, er + 1, T.FLOOR);

    // Ensure portal pad is clear
    this._carveRect(pc - 2, pr - 1, pc + 2, pr + 2, T.FLOOR);
    this.setTile(pc, pr, T.PORTAL);

    // 7. Place atmospheric biome-colored torches around Citadel, Portal, and Rooms
    var tCol = this.theme.torchColor || '#ff9436';
    this.torches = [
      { x: (ec - 3) * TS + TS / 2, y: (er - 2) * TS + TS / 2, color: tCol },
      { x: (ec + 3) * TS + TS / 2, y: (er - 2) * TS + TS / 2, color: tCol },
      { x: (pc - 3) * TS + TS / 2, y: (pr + 1) * TS + TS / 2, color: '#a25cff' },
      { x: (pc + 3) * TS + TS / 2, y: (pr + 1) * TS + TS / 2, color: '#a25cff' }
    ];
    for (var ti = 0; ti < this.rooms.length; ti++) {
      var room = this.rooms[ti];
      this.torches.push({
        x: (room.x1 + 1) * TS + TS / 2,
        y: (room.y1 + 1) * TS + TS / 2,
        color: tCol
      });
      this.torches.push({
        x: (room.x2 - 1) * TS + TS / 2,
        y: (room.y2 - 1) * TS + TS / 2,
        color: tCol
      });
    }

    if (this.landmarks.length) {
      this.torches = this.torches.filter(function (t) { return !this.isSolidForTank(Math.floor(t.x / TS), Math.floor(t.y / TS)); }, this);
    }

    // Reveal starting Sanctuary Citadel on minimap
    this.revealAround(ec * TS + TS / 2, er * TS + TS / 2, 9);
  };

  // A tower is alive while its block stands
  DungeonMap.prototype.towerLit = function (t) {
    return this.getTile(t.c, t.r) === T.STEEL;
  };

  // Where its beam points now
  DungeonMap.prototype.beamAngle = function (t, time) {
    return t.mid + t.swing * Math.sin(time * IS.BEAM.speed + t.c);
  };

  // Is this point in the light of the tower. Its lamp is high up: houses do not cover from it
  DungeonMap.prototype.inBeam = function (t, time, x, y) {
    var dx = x - (t.c + 0.5) * TS, dy = y - (t.r + 0.5) * TS;
    if (!this.towerLit(t) || dx * dx + dy * dy > Math.pow(IS.BEAM.far * 0.85, 2)) return false;
    var off = Math.atan2(dy, dx) - this.beamAngle(t, time);
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < IS.BEAM.half;
  };

  // Nothing is built on a belt, nor where a searchlight stood: a new block would light it again
  DungeonMap.prototype.taken = function (c, r) {
    return !!this.beltAt(c, r) || this.towers.some(function (t) { return t.c === c && t.r === r; });
  };

  // The belt that this tile belongs to, or null
  DungeonMap.prototype.beltAt = function (c, r) {
    for (var i = 0; i < this.belts.length; i++) {
      var b = this.belts[i];
      if (c >= b.c0 && c <= b.c1 && r >= b.r0 && r <= b.r1) return b;
    }
    return null;
  };

  DungeonMap.prototype._carveRect = function (c1, r1, c2, r2, tile) {
    c1 = U.clamp(c1, 1, this.cols - 2);
    c2 = U.clamp(c2, 1, this.cols - 2);
    r1 = U.clamp(r1, 1, this.rows - 2);
    r2 = U.clamp(r2, 1, this.rows - 2);
    for (var r = r1; r <= r2; r++) {
      for (var c = c1; c <= c2; c++) {
        this.setTile(c, r, tile);
      }
    }
  };

  DungeonMap.prototype._carveCorridor = function (c1, r1, c2, r2, width) {
    var c = c1;
    var r = r1;
    var half = Math.floor(width / 2);
    while (c !== c2) {
      this._carveRect(c - half, r - half, c + half, r + half, T.FLOOR);
      c += (c2 > c ? 1 : -1);
    }
    while (r !== r2) {
      this._carveRect(c - half, r - half, c + half, r + half, T.FLOOR);
      r += (r2 > r ? 1 : -1);
    }
    this._carveRect(c2 - half, r2 - half, c2 + half, r2 + half, T.FLOOR);
  };

  DungeonMap.prototype._safeSet = function (c, r, tile) {
    if (c <= 1 || r <= 1 || c >= this.cols - 2 || r >= this.rows - 2) return;
    if (Math.abs(c - this.eagleTile.c) <= 3 && Math.abs(r - this.eagleTile.r) <= 3) return;
    if (Math.abs(c - this.portalTile.c) <= 2 && Math.abs(r - this.portalTile.r) <= 2) return;
    this.setTile(c, r, tile);
  };

  DungeonMap.prototype._landmark = function (art, c0, r0, c1, r1, round) {
    var l = { art: art, c0: c0, r0: r0, c1: c1, r1: r1, round: !!round };
    for (var r = r0; r <= r1; r++) {
      for (var c = c0; c <= c1; c++) if (this.inLandmark(l, c, r)) this.setTile(c, r, T.STEEL);
    }
    this.landmarks.push(l);
  };

  // A round one leaves its four corners to what is around it
  DungeonMap.prototype.inLandmark = function (l, c, r) {
    return c >= l.c0 && c <= l.c1 && r >= l.r0 && r <= l.r1 && !(l.round && (c === l.c0 || c === l.c1) && (r === l.r0 || r === l.r1));
  };

  DungeonMap.prototype.onBridge = function (c, r) {
    return this.bridges.some(function (b) { return Math.abs(c - b.c) <= 1 && r >= b.r0 && r <= b.r1; });
  };

  DungeonMap.prototype.landmarkAt = function (c, r) {
    for (var i = 0; i < this.landmarks.length; i++) {
      if (this.inLandmark(this.landmarks[i], c, r)) return this.landmarks[i];
    }
    return null;
  };

  DungeonMap.prototype.setTile = function (c, r, type) {
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return;
    this.tiles[r][c] = type;
    this.minimapDirty = true;
    if (type === T.BRICK) {
      this.tileHp[r][c] = 3;
      this.tileMaxHp[r][c] = 3;
    } else if (type === T.STEEL) {
      this.tileHp[r][c] = 12;
      this.tileMaxHp[r][c] = 12;
    } else {
      this.tileHp[r][c] = 0;
      this.tileMaxHp[r][c] = 0;
    }
  };

  DungeonMap.prototype.rebuildEagleWalls = function (reinforced, entities, baseWallLvl) {
    var rebuilt = 0;
    var bonus = (baseWallLvl || 0) * 2;
    for (var i = 0; i < this.eagleWallCoords.length; i++) {
      var pt = this.eagleWallCoords[i];
      var wx = pt.c * TS + TS / 2;
      var wy = pt.r * TS + TS / 2;
      var blocked = false;
      if (entities) {
        for (var k = 0; k < entities.length; k++) {
          var ent = entities[k];
          if (ent && U.dist(wx, wy, ent.x, ent.y) < (ent.radius || 16) + TS * 0.45) {
            blocked = true;
            break;
          }
        }
      }
      if (blocked) continue;
      var targetHp = (reinforced ? 10 : 6) + bonus;
      // Preserve player-built Steel blocks and repair their HP instead of overwriting with Brick!
      if (this.tiles[pt.r][pt.c] === T.STEEL) {
        var steelMax = this.tileMaxHp[pt.r][pt.c] || 18;
        if (this.tileHp[pt.r][pt.c] < steelMax) {
          this.tileHp[pt.r][pt.c] = steelMax;
          rebuilt++;
        }
      } else if (this.tiles[pt.r][pt.c] !== T.BRICK || this.tileHp[pt.r][pt.c] < targetHp) {
        this.setTile(pt.c, pt.r, T.BRICK);
        this.tileHp[pt.r][pt.c] = targetHp;
        this.tileMaxHp[pt.r][pt.c] = targetHp;
        rebuilt++;
      }
    }
    return rebuilt;
  };

  DungeonMap.prototype.getTile = function (c, r) {
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return T.STEEL;
    return this.tiles[r][c];
  };

  DungeonMap.prototype.isSolidForTank = function (c, r) {
    var t = this.getTile(c, r);
    return t === T.BRICK || t === T.STEEL || t === T.LAVA;
  };

  DungeonMap.prototype.isSolidForBullet = function (c, r) {
    var t = this.getTile(c, r);
    return t === T.BRICK || t === T.STEEL;
  };

  // volley: shared by all shells of one shot of the player's gun. A brick that was whole before the
  // shot is left standing with 1 point (specs/brick-strength/).
  DungeonMap.prototype.damageTile = function (c, r, brickPower, canBreakSteel, volley) {
    if (c <= 0 || r <= 0 || c >= this.cols - 1 || r >= this.rows - 1 || this.landmarkAt(c, r)) {
      return { hit: true, destroyed: false, steel: true };
    }
    var t = this.tiles[r][c];
    if (t === T.BRICK) {
      var key = c + '_' + r;
      if (volley && this.tileHp[r][c] >= this.tileMaxHp[r][c] && this.tileMaxHp[r][c] > 1) volley[key] = true;
      this.tileHp[r][c] -= (brickPower || 1);
      if (volley && volley[key]) this.tileHp[r][c] = Math.max(1, this.tileHp[r][c]);
      if (this.tileHp[r][c] <= 0) {
        this.tiles[r][c] = T.FLOOR;
        this.minimapDirty = true;
        return { hit: true, destroyed: true, steel: false };
      }
      return { hit: true, destroyed: false, steel: false };
    }
    if (t === T.STEEL) {
      if (canBreakSteel) {
        var dmgAmt = typeof brickPower === 'number' && brickPower >= 4 ? brickPower : 4;
        this.tileHp[r][c] -= dmgAmt;
        if (this.tileHp[r][c] <= 0) {
          this.tiles[r][c] = T.FLOOR;
          this.minimapDirty = true;
          return { hit: true, destroyed: true, steel: true };
        }
      }
      return { hit: true, destroyed: false, steel: true };
    }
    return { hit: false, destroyed: false, steel: false };
  };

  DungeonMap.prototype.revealAround = function (wx, wy, tileRadius) {
    var cc = Math.floor(wx / TS);
    var cr = Math.floor(wy / TS);
    var r2 = tileRadius * tileRadius;
    for (var r = cr - tileRadius; r <= cr + tileRadius; r++) {
      if (r < 0 || r >= this.rows) continue;
      for (var c = cc - tileRadius; c <= cc + tileRadius; c++) {
        if (c < 0 || c >= this.cols) continue;
        var dc = c - cc;
        var dr = r - cr;
        if (dc * dc + dr * dr <= r2 && !this.explored[r][c]) {
          this.explored[r][c] = true;
          this.minimapDirty = true;
        }
      }
    }
  };

  DungeonMap.prototype.hasLineOfSight = function (x1, y1, x2, y2) {
    var d = U.dist(x1, y1, x2, y2);
    var steps = Math.max(1, Math.ceil(d / (TS * 0.45)));
    for (var i = 1; i < steps; i++) {
      var t = i / steps;
      var x = x1 + (x2 - x1) * t;
      var y = y1 + (y2 - y1) * t;
      var c = Math.floor(x / TS);
      var r = Math.floor(y / TS);
      if (this.isSolidForBullet(c, r)) return false;
    }
    return true;
  };

  DungeonMap.prototype.getEagleWorldPos = function () {
    if (this.eagleOverridePos) {
      return { x: this.eagleOverridePos.x, y: this.eagleOverridePos.y };
    }
    return {
      x: this.eagleTile.c * TS + TS / 2,
      y: this.eagleTile.r * TS + TS / 2
    };
  };

  // The northern gate, or the place where the boss fell once the floor is cleared
  DungeonMap.prototype.getPortalWorldPos = function () {
    var at = this.exitTile || this.portalTile;
    return { x: at.c * TS + TS / 2, y: at.r * TS + TS / 2 };
  };

  DungeonMap.prototype.movePortal = function (c, r) {
    this.setTile(this.portalTile.c, this.portalTile.r, T.FLOOR);
    this.exitTile = { c: c, r: r };
    this.setTile(c, r, T.PORTAL);
  };

  DungeonMap.prototype.getPlayerSpawn = function () {
    return {
      x: this.eagleTile.c * TS + TS / 2,
      y: (this.eagleTile.r - 3) * TS + TS / 2
    };
  };

  // Fast Bucketed Dijkstra Flow Field (44x34 = 1496 cells, <0.12ms!) — true shortest paths with brick weight=4!
  DungeonMap.prototype.buildFlowField = function (targetWx, targetWy, allowBricks, dear) {
    var cols = this.cols;
    var rows = this.rows;
    var total = cols * rows;
    var dist = new Int16Array(total);
    for (var i = 0; i < total; i++) dist[i] = 32000;

    var tc = U.clamp(Math.floor(targetWx / TS), 1, cols - 2);
    var tr = U.clamp(Math.floor(targetWy / TS), 1, rows - 2);
    var startIdx = tr * cols + tc;
    dist[startIdx] = 0;

    // Dial's algorithm (32 buckets: a step costs 5 at most, `dear(c, r)` adds up to 20) — exact Dijkstra in O(V+E)!
    var buckets = [];
    for (i = 0; i < 32; i++) buckets.push([]);
    buckets[0].push(startIdx);
    var remaining = 1;
    var curDist = 0;

    var dirs = [1, -1, cols, -cols];
    while (remaining > 0) {
      var b = buckets[curDist & 31];
      if (b.length === 0) {
        curDist++;
        continue;
      }
      var cur = b.pop();
      remaining--;
      if (dist[cur] < curDist) continue;

      var cc = cur % cols;
      var cr = (cur - cc) / cols;

      for (var d = 0; d < 4; d++) {
        var next = cur + dirs[d];
        if (d === 0 && cc >= cols - 1) continue;
        if (d === 1 && cc <= 0) continue;
        if (d === 2 && cr >= rows - 1) continue;
        if (d === 3 && cr <= 0) continue;

        var nc = next % cols;
        var nr = (next - nc) / cols;
        var tile = this.tiles[nr][nc];
        if (tile === T.STEEL || tile === T.LAVA) continue;
        if (tile === T.BRICK && !allowBricks) continue;

        var stepCost = (tile === T.BRICK ? 4 : 1);
        // Slightly prefer corridor/bridge centers over hugging steel/lava corners!
        if (tile !== T.BRICK && (
          this.tiles[nr][nc - 1] === T.STEEL || this.tiles[nr][nc + 1] === T.STEEL ||
          this.tiles[nr - 1][nc] === T.STEEL || this.tiles[nr + 1][nc] === T.STEEL ||
          this.tiles[nr][nc - 1] === T.LAVA || this.tiles[nr][nc + 1] === T.LAVA
        )) {
          stepCost += 1;
        }
        if (dear) stepCost += dear(nc, nr);
        var nd = curDist + stepCost;
        if (nd < dist[next]) {
          dist[next] = nd;
          buckets[nd & 31].push(next);
          remaining++;
        }
      }
    }
    return dist;
  };

  DungeonMap.prototype.getFlowAngle = function (flowField, wx, wy) {
    if (!flowField) return null;
    var cols = this.cols;
    var rows = this.rows;
    var c = U.clamp(Math.floor(wx / TS), 1, cols - 2);
    var r = U.clamp(Math.floor(wy / TS), 1, rows - 2);

    var bestDist = 32000;
    var bestDc = 0;
    var bestDr = 0;
    var offsets = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [-1, 1], [1, -1], [-1, -1]
    ];

    for (var i = 0; i < offsets.length; i++) {
      var dc = offsets[i][0];
      var dr = offsets[i][1];
      var nc = c + dc;
      var nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      // Avoid diagonal corner cutting through solid walls
      if (dc !== 0 && dr !== 0) {
        if (this.isSolidForTank(c + dc, r) || this.isSolidForTank(c, r + dr)) continue;
      }
      var dVal = flowField[nr * cols + nc];
      if (dVal >= 0 && dVal < bestDist) {
        bestDist = dVal;
        bestDc = dc;
        bestDr = dr;
      }
    }

    if (bestDc === 0 && bestDr === 0) return null;
    // Aim smoothly toward center of the best neighbor tile
    var targetX = (c + bestDc) * TS + TS / 2;
    var targetY = (r + bestDr) * TS + TS / 2;
    return Math.atan2(targetY - wy, targetX - wx);
  };

  IS.DungeonMap = DungeonMap;
})(window.IronSanctuary);
