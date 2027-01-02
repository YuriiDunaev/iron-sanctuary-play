window.IronSanctuary = window.IronSanctuary || {};

(function (IS) {
  var say = IS.say;
  var T = IS.TILES;
  var TS = IS.TILE_SIZE;
  var U = IS.UTILS;

  // Great things that hang in a wall: where they go, the wall is whole
  var IN_WALLS = ['niche', 'arco', 'window_a', 'window_b'];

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
    this.holes = []; // painted whole with their edge (specs/memorable-places/): { art, x, y, w }, in tiles
    this.plan = 2; // the plans of specs/memorable-places; a save with another number keeps its own floor
    this.decks = []; // strips with a painted deck or a carpet: { art, c0, r0, c1, r1, across, dry }; under one that is not dry the liquid flows on
    this.laid = []; // painted things that lie on the floor, a tank drives over them: { art, x, y, w, turn, flip, over }; over: and under them too
    this.soft = []; // wooden things a tank crushes: { art, x, y, w, flip }, in tiles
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
      // The Crypt of ice (specs/memorable-places/): a round hall with a frozen lake, a war machine in a block of ice stands on it.
      // Four side chapels, holes of open water in the ice, a ring of columns around the lake
      this._ellipse(22, 15.5, 16.4, 9.6, T.FLOOR);
      [[6, 9], [37, 9], [6, 22], [37, 22]].forEach(function (at) { this._ellipse(at[0], at[1], 4.4, 3.6, T.FLOOR); }, this);
      this._ellipse(22, 15.5, 11.6, 6.7, T.ICE);
      // No hole on the road of the Eagle, column 22
      this._hole('hole_a', 10, 10, 11, ['......~', '....~~~~~', '.~~~~~~~~', '.~~~~~~~', '.~~~~~'], 13);
      this._hole('hole_b', 23, 16, 9, ['..~~~~~', '..~~~~'], 20);
      this.rooms = [
        { cx: 6,  cy: 9,  x1: 3,  y1: 7,  x2: 10, y2: 12 },
        { cx: 22, cy: 16, x1: 18, y1: 13, x2: 25, y2: 19 },
        { cx: 37, cy: 9,  x1: 33, y1: 7,  x2: 40, y2: 12 },
        { cx: 6,  cy: 22, x1: 3,  y1: 19, x2: 10, y2: 24 },
        { cx: 37, cy: 22, x1: 33, y1: 19, x2: 40, y2: 24 },
        { cx: 22, cy: 9,  x1: 18, y1: 7,  x2: 26, y2: 11 }
      ];
      // Low walls between the columns: cover against who comes from the side
      [[8, 14, 8, 17], [35, 14, 35, 17]].forEach(function (w) { this._carveRect(w[0], w[1], w[2], w[3], T.BRICK); }, this);
      this._landmark('block', 26, 14, 31, 17, true, 'ice');
      [['column', 13, 8], ['stump', 17, 6], ['column', 29, 6], ['stump', 33, 8], ['stump', 9, 18], ['column', 14, 22], ['column', 31, 22], ['stump', 34, 18]].forEach(function (at, n) {
        this._landmark(at[0], at[1], at[2], at[1] + 1, at[2] + 1).flip = n % 3 === 1;
      }, this);
      this._landmark('gate', 35, 4, 38, 5);
      this._sideWays(6, 24, 36, 24);
    } else if (layout === 'toxic_ruins') {
      // The Plague marsh (specs/memorable-places/): islands of firm ground in a bog, joined by log roads; a dead tree holds a ruin
      this._carveRect(3, 7, this.cols - 4, this.rows - 9, T.LAVA);
      [[22, 9, 5.4, 3.4], [22, 16, 4.6, 4.6], [22, 23, 6.6, 3.8], [8, 10, 5.4, 3.6], [8.5, 21, 5.8, 4.4], [36, 9.5, 4.9, 3.5], [32.5, 16.5, 6.4, 4.4], [36, 23, 4.9, 2.8]].forEach(function (q) {
        this._ellipse(q[0], q[1], q[2], q[3], T.FLOOR);
      }, this);
      this._carveRect(20, 7, 24, 25, T.FLOOR);
      [[13, 9, 17, 11, 1], [14, 20, 16, 22, 1], [27, 8, 31, 10, 1], [26, 15, 27, 17, 1], [7, 13, 9, 17, 0], [36, 12, 38, 14, 0], [34, 19, 36, 21, 0]].forEach(function (q) {
        this._deck('logs', q[0], q[1], q[2], q[3], !!q[4]);
      }, this);
      // A narrow path between two pools in the south-east: a squad comes from two sides here too
      [[29.1, 20.3, 2.9, 1.7, T.LAVA], [30.2, 24.9, 3.2, 1.1, T.LAVA], [28.2, 23.2, 1.6, 1.1, T.FLOOR], [30.2, 22.7, 1.7, 1.1, T.FLOOR], [32.2, 22.4, 1.6, 1.1, T.FLOOR]].forEach(function (q) { this._ellipse(q[0], q[1], q[2], q[3], q[4]); }, this);
      this._landmark('tree', 30, 14, 35, 17, true, 'land');
      this._sideWays(8, 24, 34, 24);
      this.rooms = [
        { cx: 8,  cy: 10, x1: 4,  y1: 7,  x2: 13, y2: 13 },
        { cx: 36, cy: 9,  x1: 31, y1: 7,  x2: 40, y2: 12 },
        { cx: 22, cy: 15, x1: 18, y1: 12, x2: 26, y2: 20 },
        { cx: 36, cy: 23, x1: 31, y1: 18, x2: 40, y2: 25 },
        { cx: 8,  cy: 21, x1: 3,  y1: 17, x2: 14, y2: 25 },
        { cx: 22, cy: 9,  x1: 17, y1: 7,  x2: 27, y2: 11 }
      ];
      // Reeds to hide in, thick at the water
      for (r = 7; r < this.rows - 8; r++) {
        for (c = 3; c < this.cols - 3; c++) {
          if (this.tiles[r][c] !== T.FLOOR || Math.abs(c - 22) < 2 || this.deckAt(c, r)) continue;
          var wetBy = this.tiles[r][c - 1] === T.LAVA || this.tiles[r][c + 1] === T.LAVA || this.tiles[r - 1][c] === T.LAVA || this.tiles[r + 1][c] === T.LAVA;
          if (IS.RNG.next() < (wetBy ? 0.3 : 0.07)) this._safeSet(c, r, T.BUSH);
        }
      }
    } else if (layout === 'obsidian_arena') {
      // The Throne (specs/memorable-places/): a siege gun on a round stage in an abyss, iron bridges lead to it; a cleft runs through the east
      this._carveRect(4, 7, this.cols - 5, this.rows - 9, T.FLOOR);
      this._ellipse(12, 15.5, 8.2, 7.2, T.LAVA);
      this._ellipse(12, 15.5, 5.1, 4.3, T.FLOOR);
      [[34, 8.5, 2.2, 2.4], [32.5, 11.5, 2.4, 2.4], [33.5, 14, 2.2, 1.6], [33, 20, 2.1, 2.6], [34.5, 22.5, 2.6, 2.1]].forEach(function (q) { this._ellipse(q[0], q[1], q[2], q[3], T.LAVA); }, this);
      [[17, 14, 20, 16, 1], [11, 8, 13, 11, 0], [11, 20, 13, 23, 0]].forEach(function (q) { this._deck('deck', q[0], q[1], q[2], q[3], !!q[4]); }, this);
      this._landmark('gun', 10, 14, 14, 17, true, 'land');
      [[18, 9], [26, 9], [18, 22], [26, 22], [37, 15], [28, 15]].forEach(function (q, n) { this._landmark('bowl', q[0], q[1], q[0], q[1]).flip = n % 2 === 1; }, this);
      this.rooms = [
        { cx: 22, cy: 15, x1: 21, y1: 12, x2: 30, y2: 19 },
        { cx: 37, cy: 10, x1: 35, y1: 7,  x2: 39, y2: 13 },
        { cx: 22, cy: 9,  x1: 18, y1: 7,  x2: 30, y2: 11 },
        { cx: 12, cy: 18, x1: 8,  y1: 12, x2: 17, y2: 19 },
        { cx: 37, cy: 20, x1: 36, y1: 16, x2: 39, y2: 24 },
        { cx: 24, cy: 22, x1: 19, y1: 20, x2: 30, y2: 24 }
      ];
    } else if (layout === 'sunken_crypt') {
      // The Sunken tomb (specs/memorable-places/): flooded halls, the stone head of a king looks out of the largest one, a column lies in the other
      this._carveRect(4, 8, this.cols - 5, this.rows - 10, T.FLOOR);
      [[9, 8, 4, 2], [35, 8, 4, 2], [9, 23.5, 4.5, 2], [35, 23.5, 4.5, 2], [22, 24, 5, 2]].forEach(function (q) { this._ellipse(q[0], q[1], q[2], q[3], T.FLOOR); }, this);
      // Basins of stone with cut corners, as in an old cistern
      [[26, 11, 35, 20, 2], [6, 13, 15, 18, 1], [36, 7, 39, 9, 0], [32, 23, 37, 24, 0], [5, 22, 7, 24, 0]].forEach(function (q) { this._octagon(q[0], q[1], q[2], q[3], q[4], T.LAVA); }, this);
      this._landmark('king', 28, 13, 32, 17, true);
      this._landmark('pillar', 9, 14, 13, 16);
      [[17, 10], [25, 8], [17, 21], [25, 22], [9, 21], [38, 18], [5, 11], [38, 13]].forEach(function (q, n) { this._safeSet(q[0], q[1], T.STEEL); this._safeSet(q[0] + (n % 2 ? 1 : -1), q[1], T.BRICK); }, this);
      this.rooms = [
        { cx: 9,  cy: 9,  x1: 4,  y1: 7,  x2: 14, y2: 12 },
        { cx: 22, cy: 10, x1: 17, y1: 7,  x2: 27, y2: 13 },
        { cx: 32, cy: 8,  x1: 27, y1: 7,  x2: 39, y2: 11 },
        { cx: 10, cy: 22, x1: 4,  y1: 19, x2: 14, y2: 25 },
        { cx: 22, cy: 18, x1: 17, y1: 14, x2: 25, y2: 23 },
        { cx: 29, cy: 22, x1: 26, y1: 20, x2: 39, y2: 25 }
      ];
    } else if (layout === 'ash_desert') {
      // The Desert of ash (specs/memorable-places/): dunes without a straight edge, a rusted giant half under the sand, the ribs of a beast to drive through
      [[22, 16, 17.4, 8.8], [9, 11, 5.6, 4.2], [35, 11.5, 5.4, 4.4], [9.5, 21, 6, 4], [34.5, 21.5, 5.8, 3.8]].forEach(function (q) { this._ellipse(q[0], q[1], q[2], q[3], T.FLOOR); }, this);
      this._carveRect(19, 22, 25, 26, T.FLOOR); // the way out to the Eagle
      // and two more around it, between the dunes
      [[9, 25.5, 2.1, 2.6], [10.6, 28, 2.8, 1.7], [13.2, 29, 2.8, 1.5], [34.5, 25.5, 2.1, 2.6], [33.4, 28, 2.8, 1.7], [30.8, 29, 2.8, 1.5]].forEach(function (q) { this._ellipse(q[0], q[1], q[2], q[3], T.FLOOR); }, this);
      // What is left of a ring of walls: arcs with wide gaps
      for (var deg = 0; deg < 360; deg += 4) {
        var arc = deg / 180 * Math.PI, gap = [[72, 108], [252, 288], [160, 205], [330, 385], [30, 48], [126, 144], [222, 238]].some(function (q) { return deg >= q[0] && deg <= q[1] || deg + 360 <= q[1]; });
        if (!gap) this._safeSet(Math.floor(22.5 + Math.cos(arc) * 13.2), Math.floor(16 + Math.sin(arc) * 7), T.BRICK);
      }
      this._landmark('hulk', 27, 14, 32, 17, true, 'land');
      this._lay('ribs', 11.5, 16, 6.8).over = true;
      [['rock_a', 7, 9], ['rock_b', 37, 12], ['rock_c', 17, 12], ['rock_d', 27, 21], ['rock_a', 35, 23], ['rock_d', 6, 19], ['rock_b', 17, 20]].forEach(function (q, n) {
        this._landmark(q[0], q[1], q[2], q[1] + 1, q[2] + 1).flip = n > 3;
      }, this);
      for (var di = 0; di < 16; di++) {
        var dc = U.randInt(5, this.cols - 6);
        var dr = U.randInt(8, this.rows - 10);
        if (this.tiles[dr][dc] === T.FLOOR && Math.abs(dc - 22) > 3) this._safeSet(dc, dr, T.BUSH);
      }
      this.rooms = [
        { cx: 10, cy: 11, x1: 4,  y1: 7,  x2: 15, y2: 13 },
        { cx: 22, cy: 16, x1: 18, y1: 12, x2: 26, y2: 20 },
        { cx: 34, cy: 10, x1: 29, y1: 7,  x2: 40, y2: 12 },
        { cx: 10, cy: 21, x1: 4,  y1: 19, x2: 15, y2: 25 },
        { cx: 33, cy: 20, x1: 29, y1: 18, x2: 40, y2: 25 },
        { cx: 22, cy: 9,  x1: 17, y1: 7,  x2: 27, y2: 10 }
      ];
    } else if (layout === 'storm_spire') {
      // The Storm spire (specs/memorable-places/): iron platforms over the clouds, gangways between them, a coil as high as a tower
      this._carveRect(3, 7, this.cols - 4, this.rows - 9, T.LAVA);
      this._carveRect(19, 6, 25, 26, T.FLOOR);
      [[4, 9, 15, 22, 3], [30, 7, 39, 13, 2], [30, 18, 39, 24, 2]].forEach(function (q) { this._octagon(q[0], q[1], q[2], q[3], q[4], T.FLOOR); }, this);
      [[16, 14, 18, 16, 1], [26, 9, 29, 11, 1], [26, 20, 29, 22, 1], [34, 14, 36, 17, 0], [3, 13, 3, 15, 1], [40, 9, 40, 11, 1], [40, 20, 40, 22, 1]].forEach(function (q) { this._deck('deck', q[0], q[1], q[2], q[3], !!q[4]); }, this);
      // Two more ways over the gulf, from the platform of the coil to the halls
      this._deck('deck', 12, 23, 14, 25, false);
      this._carveRect(12, 24, 19, 26, T.FLOOR);
      this._sideWays(12, 26, 34, 26);
      this._deck('deck', 34, 25, 36, 25, false);
      this._landmark('coil', 7, 14, 12, 17, true, 'land');
      [[31, 11], [37, 8], [32, 19], [37, 22], [13, 20]].forEach(function (q, n) { this._landmark('rod', q[0], q[1], q[0] + 1, q[1] + 1).flip = n % 2 === 1; }, this);
      [[19, 12], [25, 12], [19, 19], [25, 19]].forEach(function (q) { this._safeSet(q[0], q[1], T.STEEL); }, this);
      this.rooms = [
        { cx: 9,  cy: 11, x1: 4,  y1: 9,  x2: 15, y2: 13 },
        { cx: 22, cy: 15, x1: 19, y1: 12, x2: 25, y2: 19 },
        { cx: 34, cy: 10, x1: 30, y1: 7,  x2: 39, y2: 13 },
        { cx: 9,  cy: 20, x1: 4,  y1: 18, x2: 15, y2: 22 },
        { cx: 35, cy: 21, x1: 30, y1: 18, x2: 39, y2: 24 },
        { cx: 22, cy: 9,  x1: 19, y1: 7,  x2: 25, y2: 11 }
      ];
    } else if (layout === 'blood_cathedral') {
      // The Cathedral (specs/memorable-places/): a cross of a long nave and a transept, an organ in the northern wall, a cracked bell where it fell
      this._carveRect(14, 7, 30, 26, T.FLOOR);
      this._carveRect(4, 13, 40, 18, T.FLOOR);
      [[33, 7, 39, 10, 35, 11, 37, 12], [5, 21, 11, 24, 7, 19, 9, 20], [33, 21, 39, 24, 35, 19, 37, 20]].forEach(function (q) { // chapels with their doors
        this._carveRect(q[0], q[1], q[2], q[3], T.FLOOR);
        this._carveRect(q[4], q[5], q[6], q[7], T.FLOOR);
      }, this);
      this._sideWays(7, 25, 35, 25); // the lower chapels have back doors: the nave is not the only way to the Eagle
      [8, 11, 19, 22, 25].forEach(function (q) { this._safeSet(17, q, T.STEEL); this._safeSet(27, q, T.STEEL); }, this);
      this._deck('carpet', 21, 7, 23, 26, false).dry = true;
      this._carveRect(16, 2, 16, 6, T.BRICK); // the walls between the choir and the windows beside it
      this._carveRect(28, 2, 28, 6, T.BRICK);
      [['a', 4, 10], ['b', 11, 10], ['b', 14, 4], ['a', 29, 4], ['a', 36, 4]].forEach(function (q) { this._window(q[0], q[1], q[2]); }, this);
      this._landmark('organ', 6, 8, 10, 12);
      this._landmark('bell', 32, 14, 37, 17, true, 'land');
      [[19, 20], [25.2, 20], [18.9, 22], [25, 22], [19.1, 24], [25.1, 24], [19, 9.6], [25, 9.4]].forEach(function (q, n) { this.soft.push({ art: 'bench', x: q[0] + 0.5, y: q[1] + 0.5, w: 2.7, flip: n % 3 === 1 }); }, this);
      this.rooms = [
        { cx: 9,  cy: 16, x1: 4,  y1: 13, x2: 15, y2: 18 },
        { cx: 22, cy: 10, x1: 14, y1: 7,  x2: 30, y2: 12 },
        { cx: 36, cy: 9,  x1: 32, y1: 7,  x2: 39, y2: 13 },
        { cx: 8,  cy: 22, x1: 5,  y1: 21, x2: 12, y2: 24 },
        { cx: 36, cy: 22, x1: 32, y1: 18, x2: 39, y2: 24 },
        { cx: 22, cy: 20, x1: 15, y1: 18, x2: 29, y2: 25 }
      ];
    } else if (layout === 'clockwork_vault') {
      // The Vault of gears (specs/memorable-places/): a round hall, a great gear turns in its floor and carries whoever stands on it. Three wheels with a third
      // of its teeth are in mesh with it. A clock lies in the floor of the western room
      this._ellipse(22, 15.5, 12.2, 9, T.FLOOR);
      [[7, 15.5, 4.8, 4], [37, 15.5, 4.2, 3.6]].forEach(function (q) { this._ellipse(q[0], q[1], q[2], q[3], T.FLOOR); }, this);
      [[4, 7, 11, 10], [32, 7, 39, 10], [4, 21, 11, 24], [32, 21, 39, 24], [6, 10, 8, 22], [36, 10, 38, 22], [10, 14, 13, 17], [31, 14, 34, 17], [11, 8, 17, 9], [27, 8, 33, 9], [11, 22, 17, 23], [27, 22, 33, 23]].forEach(function (q) {
        this._carveRect(q[0], q[1], q[2], q[3], T.FLOOR);
      }, this);
      this._carveRect(18, 23, 26, 26, T.FLOOR); // the way out to the Eagle
      var gear = { art: 'gear', c0: 17, r0: 11, c1: 27, r1: 20, round: true, on: 'land', walk: true };
      this.landmarks.push(gear);
      [[15, 10], [26, 10], [26, 19]].forEach(function (q) {
        var w = this._landmark('wheel', q[0], q[1], q[0] + 3, q[1] + 3, true, 'land'), x = q[0] + 2 - 22.5, y = q[1] + 2 - 16, far = 272.8 / TS / Math.hypot(x, y);
        w.dx = x * far - x; // in mesh: the centres stand at the sum of both pitch radii
        w.dy = y * far - y;
      }, this);
      this._lay('dial', 7.5, 16, 6.6);
      [[36, 15], [38, 16], [10, 8], [33, 23], [10, 23], [33, 8]].forEach(function (q, n) { this._safeSet(q[0], q[1], T.STEEL); if (n > 1) this._safeSet(q[0] + (n % 2 ? 1 : -1), q[1], T.BRICK); }, this);
      this.rooms = [
        { cx: 7,  cy: 9,  x1: 4,  y1: 7,  x2: 12, y2: 12 },
        { cx: 22, cy: 8,  x1: 16, y1: 7,  x2: 28, y2: 13 },
        { cx: 36, cy: 9,  x1: 31, y1: 7,  x2: 39, y2: 12 },
        { cx: 7,  cy: 22, x1: 4,  y1: 19, x2: 12, y2: 24 },
        { cx: 36, cy: 22, x1: 31, y1: 19, x2: 39, y2: 24 },
        { cx: 22, cy: 23, x1: 16, y1: 18, x2: 28, y2: 24 }
      ];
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
      // The Catacombs (specs/memorable-places/): three narrow galleries between walls of niches in the west, small crypts in the east,
      // and the round hall where an iron crown of fire fell from the vault
      this._ellipse(29, 15.5, 9.3, 7.2, T.FLOOR);
      [[4, 8, 20, 10], [4, 14, 20, 16], [4, 20, 20, 22], [4, 8, 6, 22], [13, 10, 14, 14], [9, 16, 10, 20], [34, 7, 40, 10], [34, 21, 40, 24], [34, 10, 36, 13], [34, 18, 36, 21], [25, 7, 31, 10]].forEach(function (q) {
        this._carveRect(q[0], q[1], q[2], q[3], T.FLOOR);
      }, this);
      this._carveRect(20, 7, 24, 26, T.FLOOR);
      this._landmark('crown', 26, 14, 31, 17, true, 'land');
      [['niche', 6, 6], ['arco', 11, 6], ['niche', 8, 12], ['arco', 16, 12], ['arco', 12, 18], ['niche', 16, 18], ['niche', 37, 5], ['arco', 37, 19]].forEach(function (q, n) {
        this._landmark(q[0], q[1], q[2], q[1] + 2, q[2] + 1).flip = n % 3 === 1;
      }, this);
      [[38, 8], [38, 22]].forEach(function (q, n) { this._landmark('tomb', q[0], q[1], q[0] + 1, q[1] + 1).flip = n === 1; }, this);
      [[24, 11], [34, 15], [25, 20], [33, 20], [18, 9], [18, 21], [11, 15]].forEach(function (q) { this._safeSet(q[0], q[1], T.STEEL); }, this);
      this.rooms = [
        { cx: 9,  cy: 9,  x1: 4,  y1: 7,  x2: 17, y2: 12 },
        { cx: 22, cy: 13, x1: 20, y1: 10, x2: 26, y2: 18 },
        { cx: 36, cy: 9,  x1: 32, y1: 7,  x2: 40, y2: 13 },
        { cx: 9,  cy: 21, x1: 4,  y1: 18, x2: 17, y2: 23 },
        { cx: 36, cy: 22, x1: 32, y1: 18, x2: 40, y2: 24 },
        { cx: 22, cy: 21, x1: 20, y1: 19, x2: 32, y2: 23 }
      ];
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

  // A strip over the liquid, or a carpet. across: from west to east
  DungeonMap.prototype._deck = function (art, c0, r0, c1, r1, across) {
    var d = { art: art, c0: c0, r0: r0, c1: c1, r1: r1, across: !!across, dry: false };
    this._carveRect(c0, r0, c1, r1, T.FLOOR);
    this.decks.push(d);
    return d;
  };

  // From the lower side rooms, at these columns and rows, down through the rock and round to the yard of the Eagle. Without them
  // a raid has only the middle of the field, where the tank fights, and few of it ever come to the Eagle
  DungeonMap.prototype._sideWays = function (left, top, right, top2) {
    this._carveRect(left, top, left + 2, 30, T.FLOOR);
    this._carveRect(left, 28, 14, 30, T.FLOOR);
    this._carveRect(right, top2, right + 2, 30, T.FLOOR);
    this._carveRect(30, 28, right + 2, 30, T.FLOOR);
  };

  // The deck over the liquid on this tile, or null
  DungeonMap.prototype.deckAt = function (c, r) {
    for (var i = 0; i < this.decks.length; i++) {
      var d = this.decks[i];
      if (!d.dry && c >= d.c0 && c <= d.c1 && r >= d.r0 && r <= d.r1) return d;
    }
    return null;
  };

  // x, y: the middle of the picture, w: its width, all in tiles
  DungeonMap.prototype._lay = function (art, x, y, w) {
    var l = { art: art, x: x, y: y, w: w, over: false };
    this.laid.push(l);
    return l;
  };

  // A rectangle without its corners
  DungeonMap.prototype._octagon = function (c0, r0, c1, r1, cut, tile) {
    for (var r = r0; r <= r1; r++) {
      var off = Math.max(0, cut - Math.min(r - r0, r1 - r));
      for (var c = c0 + off; c <= c1 - off; c++) this._safeSet(c, r, tile);
    }
  };

  // x, y, w: where its picture lies; rows: its tiles from row r on, columns from x rounded up
  DungeonMap.prototype._hole = function (art, x, y, w, rows, r) {
    this.holes.push({ art: art, x: x, y: y, w: w });
    rows.forEach(function (row, n) {
      for (var k = 0; k < row.length; k++) if (row[k] === '~') this._safeSet(Math.ceil(x) + k, r + n, T.LAVA);
    }, this);
  };

  // Every tile whose middle lies in the ellipse, in tiles
  DungeonMap.prototype._ellipse = function (cx, cy, rx, ry, tile) {
    for (var r = Math.floor(cy - ry); r <= Math.ceil(cy + ry); r++) {
      for (var c = Math.floor(cx - rx); c <= Math.ceil(cx + rx); c++) {
        var x = (c - cx) / rx, y = (r - cy) / ry;
        if (x * x + y * y <= 1) this._safeSet(c, r, tile);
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

  // on: 'ice' or 'land' when it does not stand in the liquid of the place. walk: it lies in the floor, see the Vault of gears
  // A coloured window in a northern wall, two tiles wide and three high, and what the sun throws through it on the floor:
  // the top of the window falls farthest from the wall, and all lean the same way, for there is one sun
  DungeonMap.prototype._window = function (kind, c, r) {
    this._landmark('window_' + kind, c, r, c + 1, r + 2);
    Object.assign(this._lay('shine_' + kind, c + 1, r + 3, 1.15), { lean: 0.18, light: 0.8 });
  };
  DungeonMap.prototype._landmark = function (art, c0, r0, c1, r1, round, on) {
    var l = { art: art, c0: c0, r0: r0, c1: c1, r1: r1, round: !!round, on: on || null };
    for (var r = r0; r <= r1; r++) {
      for (var c = c0; c <= c1; c++) if (this.inLandmark(l, c, r)) this.setTile(c, r, T.STEEL);
    }
    this.landmarks.push(l);
    return l;
  };

  // A round one leaves its four corners to what is around it
  DungeonMap.prototype.inLandmark = function (l, c, r) {
    return !l.walk && c >= l.c0 && c <= l.c1 && r >= l.r0 && r <= l.r1 && !(l.round && (c === l.c0 || c === l.c1) && (r === l.r0 || r === l.r1));
  };

  DungeonMap.prototype.onBridge = function (c, r) {
    return this.bridges.some(function (b) { return Math.abs(c - b.c) <= 1 && r >= b.r0 && r <= b.r1; });
  };

  // No great thing within so many tiles of this one
  DungeonMap.prototype.clearOf = function (c, r, far) {
    return this.landmarks.every(function (l) { return !l.round && !l.walk || c + far < l.c0 || c - far > l.c1 || r + far < l.r0 || r - far > l.r1; });
  };

  // Light lies on the floor only while its window is in the wall
  DungeonMap.prototype.lightUp = function () {
    var marks = this.landmarks;
    this.laid = this.laid.filter(function (d) { return !d.light || marks.some(function (l) { return l.c0 + 1 === d.x && l.r1 + 1 === d.y; }); });
  };

  // Something is built here: small things of the place go, a niche or a window leaves its wall. The great thing stays, rooms lie off it
  DungeonMap.prototype.clearFor = function (c0, r0, c1, r1) {
    var m = this, off = function (x0, y0, x1, y1) { return x1 < c0 || x0 > c1 || y1 < r0 || y0 > r1; };
    this.landmarks = this.landmarks.filter(function (l) {
      if (l.round || l.walk || off(l.c0, l.r0, l.c1, l.r1)) return true;
      for (var r = l.r0; r <= l.r1; r++) for (var c = l.c0; c <= l.c1; c++) m.setTile(c, r, IN_WALLS.indexOf(l.art) >= 0 ? T.BRICK : T.FLOOR);
      return false;
    });
    this.lightUp();
    this.soft = this.soft.filter(function (q) { return off(q.x - q.w / 2, q.y - 0.5, q.x + q.w / 2, q.y + 0.5); });
  };

  // What stands still belongs neither on a turning gear nor on the foot of a round great thing
  DungeonMap.prototype.keptFree = function (c, r) {
    return this.landmarks.some(function (l) {
      return l.walk ? Math.hypot(c + 0.5 - (l.c0 + l.c1 + 1) / 2, r + 0.5 - (l.r0 + l.r1 + 1) / 2) < 5.9 : l.round && c >= l.c0 && c <= l.c1 && r >= l.r0 - 4 && r <= l.r1; // nor behind a tall one
    });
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
