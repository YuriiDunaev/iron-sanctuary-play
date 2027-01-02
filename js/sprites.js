// Painted sprites for tanks, enemies, drops and field objects.
// Files live in assets/sprites and are made by scripts/art/cut.mjs (drawn by an image
// service) or scripts/art/forged.mjs (painted by code).
window.IronSanctuary = window.IronSanctuary || {};
(function (IS) {
  'use strict';

  // name: [length on the field, pivot x, pivot y]
  //   length: size of the picture's longer side in world units;
  //   pivot: the point (0..1 of width and height) that sits on the object's centre
  //   and that the sprite turns around.
  // An entry means that assets/sprites/<name>.png exists.
  var MANIFEST = {
    altar_abyss: [58, 0.5, 0.68],
    altar_blood: [54, 0.5, 0.66],
    altar_shield: [58, 0.5, 0.68],
    altar_wrath: [60, 0.5, 0.69],
    armor_bastion: [45, 0.5, 0.5],
    armor_cuirass: [45, 0.5, 0.5],
    armor_gothic: [45, 0.5, 0.5],
    armor_riveted: [45, 0.5, 0.5],
    body_cryo: [40, 0.433, 0.5],
    body_paladin: [37, 0.5, 0.5],
    body_pyro: [37, 0.487, 0.5],
    body_techno: [36, 0.5, 0.5],
    boss_archon_tesla_gun: [46, 0.262, 0.5],
    boss_archon_tesla_hull: [49, 0.501, 0.498],
    boss_archon_tesla_top: [23, 0.5, 0.93],
    boss_behemoth_gun: [46, 0.328, 0.5],
    boss_behemoth_hull: [51, 0.483, 0.498],
    boss_behemoth_top: [24, 0.5, 0.93],
    boss_crimson_cardinal_gun: [46, 0.302, 0.5],
    boss_crimson_cardinal_hull: [52, 0.49, 0.499],
    boss_crimson_cardinal_top: [29, 0.5, 0.93],
    boss_crusher_gun: [47, 0.26, 0.5],
    boss_crusher_hull: [55, 0.421, 0.488],
    boss_crusher_top: [22, 0.5, 0.93],
    boss_drowned_admiral_gun: [46, 0.276, 0.5],
    boss_drowned_admiral_hull: [62, 0.5, 0.494],
    boss_drowned_admiral_top: [27, 0.5, 0.93],
    boss_dune_scorpion_gun: [46, 0.264, 0.5],
    boss_dune_scorpion_hull: [56, 0.458, 0.491],
    boss_dune_scorpion_top: [36, 0.5, 0.93],
    boss_gear_juggernaut_gun: [46, 0.264, 0.5],
    boss_gear_juggernaut_hull: [52, 0.499, 0.498],
    boss_gear_juggernaut_top: [26, 0.5, 0.93],
    boss_iron_lord_gun: [46, 0.262, 0.5],
    boss_iron_lord_hull: [53, 0.497, 0.48],
    boss_iron_lord_top: [28, 0.5, 0.93],
    boss_leviathan_gun: [46, 0.302, 0.5],
    boss_leviathan_hull: [54, 0.496, 0.491],
    boss_leviathan_top: [28, 0.5, 0.93],
    boss_moloch_gun: [46, 0.288, 0.5],
    boss_moloch_hull: [52, 0.486, 0.499],
    boss_moloch_top: [26, 0.5, 0.93],
    decor_ash_desert: [240, 0.5, 0.5],
    decor_blood_cathedral: [240, 0.5, 0.5],
    decor_catacombs: [240, 0.5, 0.5],
    decor_clockwork_vault: [240, 0.5, 0.5],
    decor_frost_ring: [240, 0.5, 0.5],
    decor_lava_bridges: [240, 0.5, 0.5],
    decor_obsidian_arena: [240, 0.5, 0.5],
    decor_storm_spire: [240, 0.5, 0.5],
    decor_sunken_crypt: [240, 0.5, 0.5],
    decor_toxic_ruins: [240, 0.5, 0.5],
    drop_censer: [31, 0.5, 0.5],
    drop_frost_seal: [26, 0.5, 0.5],
    drop_gold: [26, 0.5, 0.5],
    drop_heal: [26, 0.5, 0.5],
    drop_mana: [26, 0.5, 0.5],
    drop_reliquary: [26, 0.5, 0.5],
    eagle: [46, 0.5, 0.5],
    eagle_royal: [46, 0.5, 0.5],
    eagle_hurt: [46, 0.5, 0.5],
    eagle_broken: [42.9, 0.681, 0.497],
    eagle_royal_hurt: [46, 0.5, 0.479],
    eagle_royal_broken: [42.2, 0.735, 0.472],
    raid_breach: [96, 0.2, 0.5],
    prop_barricade: [150, 0.5, 0.5],
    prop_forge: [84, 0.5, 0.5],
    prop_hq: [95, 0.5, 0.5],
    prop_hq_broken: [95, 0.5, 0.5],
    prop_cage: [76, 0.5, 0.47],
    prop_cage_open: [71.5, 0.5, 0.5],
    prop_forge_lit: [84, 0.5, 0.5],
    elite_absorb: [24, 0.5, 0.5],
    elite_berserker: [26, 0.5, 0.5],
    elite_fast: [30, 0.7, 0.5],
    elite_fiery: [25, 0.5, 0.5],
    elite_harpoon: [36, 0.42, 0.5],
    elite_miner: [27, 0.5, 0.5],
    elite_multishot: [34, 0.3, 0.5],
    elite_ring: [25, 0.5, 0.5],
    elite_shielded: [24, 0.5, 0.5],
    elite_sniper: [52, 0.2, 0.5],
    elite_summoner: [26, 0.5, 0.5],
    elite_vampiric: [25, 0.5, 0.5],
    foe_cryo_gun: [31, 0.319, 0.5],
    foe_cryo_hull: [42, 0.478, 0.494],
    foe_flamer_gun: [33, 0.262, 0.5],
    foe_flamer_hull: [39, 0.493, 0.497],
    fort_gun: [54, 0.367, 0.5],
    fort_base: [52, 0.5, 0.52],
    foe_heavy_gun: [38, 0.319, 0.5],
    foe_heavy_hull: [38, 0.499, 0.497],
    foe_kamikaze_hull: [42, 0.467, 0.5],
    foe_medic_gun: [26, 0.338, 0.5],
    foe_medic_hull: [38, 0.5, 0.5],
    foe_mortar_gun: [29, 0.4, 0.5],
    foe_mortar_hull: [38, 0.483, 0.495],
    foe_sapper_gun: [28, 0.296, 0.5],
    foe_sapper_hull: [42, 0.43, 0.498],
    foe_scout_gun: [25, 0.281, 0.5],
    foe_scout_hull: [40, 0.5, 0.496],
    foe_shieldbearer_gun: [30, 0.262, 0.5],
    shield_wing: [36, 0.5, 0.42],
    foe_shieldbearer_hull: [42, 0.404, 0.499],
    foe_sniper_gun: [50, 0.208, 0.5],
    foe_sniper_hull: [42, 0.55, 0.497],
    foe_soldier_gun: [35, 0.273, 0.5],
    foe_soldier_hull: [38, 0.508, 0.497],
    foe_tesla_gun: [33, 0.27, 0.5],
    foe_tesla_hull: [38, 0.493, 0.492],
    fx_blast_1: [60, 0.5, 0.5],
    fx_blast_2: [60, 0.5, 0.5],
    fx_blast_3: [60, 0.5, 0.5],
    fx_burst: [60, 0.5, 0.5],
    fx_cart: [60, 0.5, 0.5],
    fx_crack_1: [60, 0.5, 0.45],
    fx_crack_2: [60, 0.5, 0.5],
    fx_crater: [60, 0.5, 0.5],
    fx_drone: [20, 0.478, 0.493],
    fx_frost: [60, 0.5, 0.5],
    fx_lamp: [16, 0.5, 0.5],
    fx_rail: [60, 0.5, 0.5],
    fx_rune: [60, 0.498, 0.5],
    fx_shatter: [60, 0.5, 0.5],
    fx_shield: [38, 0.5, 0.5],
    fx_smoke: [60, 0.5, 0.5],
    fx_splash: [60, 0.5, 0.5],
    gun_acid: [41, 0.25, 0.5],
    gun_drill: [48, 0.241, 0.5],
    gun_disc: [42, 0.29, 0.5],
    gun_ball: [40, 0.356, 0.5],
    gun_rockets: [42, 0.259, 0.5],
    gun_mortar: [41, 0.287, 0.5],
    gun_beam: [47, 0.228, 0.5],
    gun_orb: [40, 0.3, 0.5],
    gun_shard: [48, 0.237, 0.5],
    gun_harpoon: [50, 0.228, 0.5],
    gun_flame: [41, 0.25, 0.5],
    gun_frost: [48, 0.237, 0.5],
    gun_gatling: [41, 0.29, 0.5],
    gun_heavy: [43, 0.256, 0.5],
    gun_lightning: [42, 0.256, 0.5],
    gun_plasma: [36, 0.294, 0.5],
    gun_rail: [50, 0.231, 0.5],
    gun_shotgun: [38, 0.306, 0.5],
    gun_standard: [43, 0.235, 0.5],
    gun_twin: [44, 0.27, 0.5],
    kit_pennant: [17, 0.93, 0.5],
    kit_teeth: [23, 0.5, 0.5],
    mine: [22, 0.5, 0.5],
    portal_ring: [62, 0.5, 0.5],
    portal_vortex: [40, 0.5, 0.5],
    prop_barrel_acid: [33, 0.5, 0.52],
    prop_barrel_cryo: [33, 0.5, 0.52],
    prop_barrel_fire: [33, 0.5, 0.52],
    prop_chest: [40, 0.5, 0.5],
    prop_chest_cursed: [40, 0.5, 0.5],
    prop_chest_golden: [40, 0.5, 0.5],
    prop_chest_golden_open: [40, 0.5, 0.5],
    prop_chest_open: [40, 0.5, 0.5],
    prop_pylon: [42, 0.5, 0.66],
    prop_vault: [25, 0.5, 0.6],
    prop_vault_gold: [25, 0.5, 0.6],
    rank_2: [43, 0.5, 0.5],
    rank_3: [43, 0.5, 0.5],
    rank_4: [43, 0.5, 0.5],
    rank_5: [43, 0.5, 0.5],
    relic_crystal: [9, 0.5, 0.5],
    relic_eye: [9, 0.5, 0.5],
    relic_heart: [9, 0.5, 0.5],
    relic_seal: [9, 0.5, 0.5],
    squad_antenna: [40, 0.5, 0.97],
    shot_acid: [22, 0.5, 0.5],
    shot_drill: [22, 0.5, 0.5],
    shot_disc: [22, 0.5, 0.5],
    shot_ball: [22, 0.5, 0.5],
    shot_rockets: [22, 0.5, 0.5],
    shot_mortar: [22, 0.5, 0.5],
    shot_orb: [30, 0.5, 0.5],
    shot_shard: [22, 0.5, 0.5],
    shot_harpoon: [30, 0.5, 0.5],
    shot_enemy: [22, 0.5, 0.5],
    shot_pike: [60, 0.5, 0.95],
    shot_charge: [30, 0.5, 0.5],
    shot_flask: [30, 0.5, 0.5],
    shot_boss_iron_lord: [22, 0.5, 0.5],
    shot_boss_crimson_cardinal: [22, 0.5, 0.5],
    shot_boss_dune_scorpion: [22, 0.5, 0.5],
    shot_boss_drowned_admiral: [22, 0.5, 0.5],
    shot_boss_behemoth: [22, 0.5, 0.5],
    shot_boss_leviathan: [22, 0.5, 0.5],
    shot_boss_moloch: [22, 0.5, 0.5],
    shot_saw: [36, 0.5, 0.5],
    shot_cog: [36, 0.5, 0.5],
    shot_boss_gear_juggernaut: [22, 0.5, 0.5],
    shot_boss_archon_tesla: [22, 0.5, 0.5],
    shot_boss_crusher: [22, 0.5, 0.5],
    shot_flame: [22, 0.5, 0.5],
    shot_frost: [22, 0.5, 0.5],
    shot_gatling: [22, 0.5, 0.5],
    shot_heavy: [22, 0.5, 0.5],
    shot_lightning: [22, 0.5, 0.5],
    shot_plasma: [22, 0.5, 0.5],
    shot_rail: [22, 0.5, 0.5],
    shot_shell: [22, 0.5, 0.5],
    shot_shotgun: [22, 0.5, 0.5],
    tile_bush: [38, 0.5, 0.5],
    suite_base: [31, 0.485, 0.5],
    suite_gun: [27, 0.345, 0.5],
    suite_legs: [44, 0.5, 0.5],
    tile_grate: [38, 0.5, 0.5],
    tile_steel: [38, 0.5, 0.5],
    tile_steel_2: [38, 0.5, 0.5],
    tile_steel_side: [38, 0.5, 0.5],
    torch_base: [14, 0.5, 0.4],
    torch_flame: [15, 0.5, 0.85],
    tower_base: [42, 0.5, 0.5],
    tower_gun: [40, 0.38, 0.5],
    tracks_assault: [38, 0.5, 0.5],
    tracks_phantom: [38, 0.5, 0.5],
    tracks_spiked: [38, 0.5, 0.5],
    tracks_steel: [38, 0.5, 0.5]
  };

  // Grey seamless textures of the floor and walls: assets/sprites/<name>.jpg
  var TEXTURES = ['tex_lava', 'tex_sea', 'tex_liquid', 'tex_floor_stone', 'tex_wall_brick', 'tex_wall_core', 'tex_floor_cracked', 'tex_floor_sand', 'tex_floor_metal', 'tex_ice', 'tex_rock'];

  var cache = {};

  var loaded = 0, asked = 0, settled = 0; // settled: loaded or failed, there is nothing more to wait for

  // Unique items as they are seen on the tank and on the floor, the same numbers as above.
  // An entry 'u_<uniqueId>' means that assets/unique/<uniqueId>.png exists; it loads when the item is met.
  var LOOKS = {
    u_abyss_fang: [47, 0.21, 0.5],
    u_armageddon_volcano: [43, 0.245, 0.5],
    u_bastion_hull: [44, 0.48, 0.5],
    u_bastion_wrath: [38, 0.28, 0.5],
    u_blizzard_scatter: [44, 0.283, 0.5],
    u_eagle_aegis: [11, 0.5, 0.5],
    u_forge_reactor: [11, 0.5, 0.5],
    u_hell_vulcan: [42, 0.265, 0.5],
    u_ice_reaper: [42, 0.229, 0.315],
    u_imperial_triplex: [40, 0.28, 0.5],
    u_inquisitor_hull: [45, 0.5, 0.5],
    u_phantom_tracks: [38, 0.5, 0.5],
    u_plague_maw: [44, 0.27, 0.5],
    u_plague_shredder: [42, 0.27, 0.5],
    u_siege_thunderer: [40, 0.295, 0.5],
    u_starfire_rail: [50, 0.215, 0.5],
    u_storm_hammer: [46, 0.231, 0.5],
    u_zeus_lance: [48, 0.215, 0.5]
  };
  var PREFIX = { cannon: 'gun_', hull: 'armor_', tracks: 'tracks_', relic: 'relic_' };

  function sizes(name) { return MANIFEST[name] || LOOKS[name]; }

  // The field does not wait for it: nothing is counted in the progress
  function loadLook(name) {
    var e = cache[name];
    if (e) return e;
    e = cache[name] = { img: null, ready: false, tints: {}, glows: {}, wait: [] };
    if (typeof Image === 'undefined') return e;
    var im = e.img = new Image();
    im.onload = function () {
      e.ready = true;
      e.wait.forEach(function (done) { done(); });
      e.wait = [];
    };
    im.src = 'assets/unique/' + name.slice(2) + '.png';
    return e;
  }

  function load(name) {
    if (LOOKS[name]) return loadLook(name);
    var e = cache[name];
    if (e) return e;
    e = cache[name] = { img: null, ready: false, tints: {}, glows: {} };
    var isTexture = TEXTURES.indexOf(name) !== -1;
    if ((!MANIFEST[name] && !isTexture) || typeof Image === 'undefined') return e;
    var im = new Image();
    e.img = im;
    asked++;
    im.onload = function () { e.ready = true; loaded++; settled++; };
    im.onerror = function () { settled++; };
    im.src = 'assets/sprites/' + name + (isTexture ? '.jpg' : '.png');
    return e;
  }

  // Large pictures for the windows: the parts of the player's tank and the enemies of the bestiary.
  // They load when a window first asks.
  var large = {};
  function loadLarge(name) {
    if (LOOKS[name]) return loadLook(name); // one picture for both
    var e = large[name];
    if (e) return e;
    e = large[name] = { img: null, ready: false, tints: {}, glows: {}, wait: [] };
    if (typeof Image === 'undefined') return e;
    var im = e.img = new Image();
    im.onload = function () {
      e.ready = true;
      e.wait.forEach(function (done) { done(); });
      e.wait = [];
    };
    im.src = name.indexOf('relic_') === 0 || name === 'eagle' ? 'assets/icons/item_' + name + '.png' :
      (/^(foe|boss|elite)_/.test(name) ? 'assets/foes/' : 'assets/tank/') + name + '.png';
    return e;
  }

  // Pictures of the places that have their own, assets/places/<layout>/. They come a floor earlier and all at once: until
  // then the usual floor and walls are drawn
  var PLACES = {
    factory: ['floor.jpg', 'core.jpg', 'wall.jpg', 'steel.png', 'steel_2.png', 'steel_side.png', 'things.png', 'belt.jpg', 'belt_side.png', 'lamp.png'],
    city: ['floor.jpg', 'core.jpg', 'wall.jpg', 'steel.png', 'steel_2.png', 'steel_side.png', 'things.png', 'rail.png', 'lamp.png', 'tower.png', 'light.png', 'dead.png'],
    catacombs: ['floor.webp', 'core.webp', 'crown.webp', 'niche.webp', 'arco.webp', 'tomb.webp', 'bits.webp'],
    toxic_ruins: ['floor.webp', 'core.webp', 'flow.webp', 'tree.webp', 'logs.webp', 'bank.webp', 'bits.webp', 'crows.webp'],
    obsidian_arena: ['floor.webp', 'core.webp', 'cliff.webp', 'flow.webp', 'gun.webp', 'bowl.webp', 'deck.webp'],
    ash_desert: ['floor.webp', 'core.webp', 'hulk.webp', 'ribs.webp', 'ribs_top.webp', 'rock_a.webp', 'rock_b.webp', 'rock_c.webp', 'rock_d.webp', 'bits.webp'],
    clockwork_vault: ['floor.webp', 'core.jpg', 'wall.jpg', 'steel.png', 'steel_2.png', 'steel_side.png', 'slick.jpg', 'hot.png', 'gear.webp', 'wheel.webp', 'dial.webp'],
    sunken_crypt: ['floor.webp', 'core.jpg', 'wall.jpg', 'steel.png', 'steel_2.png', 'steel_side.png', 'hot.png', 'flow.webp', 'kerb.webp', 'king.webp', 'pillar.webp', 'bits.webp'],
    storm_spire: ['floor.webp', 'core.jpg', 'wall.jpg', 'steel.png', 'steel_2.png', 'steel_side.png', 'flow.webp', 'coil.webp', 'rod.webp', 'deck.webp'],
    frost_ring: ['floor.webp', 'core.jpg', 'wall.jpg', 'steel.png', 'steel_2.png', 'steel_side.png', 'block.webp', 'open.webp', 'column.webp', 'stump.webp', 'gate.webp', 'crack.webp', 'lake.webp', 'flow.webp', 'drifts.webp', 'hull.webp', 'gun.webp', 'hole_a.webp', 'hole_a_w.webp', 'hole_b.webp', 'hole_b_w.webp', 'bank.webp'],
    lava_bridges: ['floor.webp', 'core.webp', 'wall.webp', 'steel.png', 'steel_2.png', 'steel_side.png', 'anvil.webp', 'furnace.webp', 'flow.webp', 'crust.webp', 'lobes.webp', 'post.webp', 'bridge.webp', 'chain.webp'],
    blood_cathedral: ['floor.webp', 'core.jpg', 'wall.jpg', 'steel.png', 'steel_2.png', 'steel_side.png', 'hot.png', 'bell.webp', 'organ.webp', 'bench.webp', 'carpet.webp', 'window_a.webp', 'window_b.webp', 'shine_a.webp', 'shine_b.webp', 'bits.webp']
  };
  var places = {};
  function place(layout) {
    var e = places[layout];
    if (!PLACES[layout] || typeof Image === 'undefined') return null;
    if (!e) {
      e = places[layout] = { art: {}, left: PLACES[layout].length };
      PLACES[layout].forEach(function (file) {
        var im = e.art[file.split('.')[0]] = new Image();
        im.onload = function () { e.left--; }; // not in the count: only the place itself is painted anew, see buildSprites
        im.src = 'assets/places/' + layout + '/' + file;
      });
    }
    return e.left ? null : e.art;
  }

  // The paving under the Eagle, by the level of «Цитадель». It loads when somebody who has one starts a run
  var yards = {};
  function yard(level) {
    var name = level >= 3 ? 'yard_royal' : 'yard_stone', e = yards[name];
    if (level < 1 || typeof Image === 'undefined') return null;
    if (!e) {
      e = yards[name] = { img: new Image(), ready: false };
      e.img.onload = function () { e.ready = true; };
      e.img.src = 'assets/base/' + name + '.jpg';
    }
    return e.ready ? e.img : null;
  }

  function canvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // Solid silhouette in one colour (white for the hit flash). Pixels are only
  // drawn, never read back, so this works over file://.
  function tint(e, color) {
    if (e.tints[color]) return e.tints[color];
    var c = canvas(e.img.width, e.img.height);
    var x = c.getContext('2d');
    x.drawImage(e.img, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, c.width, c.height);
    e.tints[color] = c;
    return c;
  }

  // A grey picture coloured as a whole: white becomes the colour, black stays black.
  function colored(e, color) {
    var key = 'c' + color;
    if (e.tints[key]) return e.tints[key];
    var c = canvas(e.img.width, e.img.height);
    var x = c.getContext('2d');
    x.drawImage(e.img, 0, 0);
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = color;
    x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(e.img, 0, 0);
    e.tints[key] = c;
    return c;
  }

  // A pattern of a paint, assets/paints/. It loads when a tank in this paint is first drawn
  var patterns = {};
  function pattern(name) {
    var e = patterns[name];
    if (!e && typeof Image !== 'undefined') {
      e = patterns[name] = { img: new Image(), ready: false };
      e.img.onload = function () { e.ready = true; loaded++; };
      e.img.src = 'assets/paints/' + name + '.webp';
    }
    return e && e.ready ? e.img : null;
  }

  // The picture in another paint, as a coat over the armour: the metal under it loses a part of its own colour, the paint
  // is multiplied, so that brass and lamps can still be told apart, and a little of the bare metal shows as wear.
  // turret: where the turret ends in the picture of a gun (share of its width). The barrel after it stays steel.
  // A paint with a pattern lays the pattern on every part by itself, so on the turret it turns with the turret.
  function painted(e, paint, turret) {
    var key = 'p' + paint.id, art = paint.art && pattern(paint.art);
    if (e.tints[key]) return e.tints[key];
    if (paint.art && !art) return e.img; // the pattern is on its way
    var w = e.img.width, h = e.img.height, c = canvas(w, h), x = c.getContext('2d'), tile = Math.max(w, h) * (turret ? 0.5 : 0.62);
    var lay = function (mode, alpha, color) {
      x.globalCompositeOperation = mode;
      x.globalAlpha = alpha;
      if (!color) {
        for (var i = 0; i < w; i += tile) for (var j = 0; j < h; j += tile) x.drawImage(art, i, j, tile, tile);
        return;
      }
      x.fillStyle = color;
      x.fillRect(0, 0, w, h);
    };
    x.drawImage(e.img, 0, 0);
    lay('saturation', 0.6, '#777777');
    // The turrets are of darker steel than the hulls
    var v = Math.round(255 * (1 - 1 / (paint.light * (turret ? 1.45 : 1.25))));
    lay('color-dodge', 1, 'rgb(' + v + ',' + v + ',' + v + ')');
    if (art) {
      lay('multiply', 0.75);
      lay('hard-light', 0.28);
    } else {
      lay('color', 0.7, paint.color);
      lay('multiply', 0.7, paint.color);
    }
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 0.16;
    x.drawImage(e.img, 0, 0);
    x.globalCompositeOperation = 'destination-in';
    x.globalAlpha = 1;
    x.drawImage(e.img, 0, 0);
    if (turret) {
      var edge = x.createLinearGradient(w * (turret - 0.01), 0, w * (turret + 0.07), 0);
      edge.addColorStop(0, '#000');
      edge.addColorStop(1, 'rgba(0, 0, 0, 0)');
      x.fillStyle = edge;
      x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = 'destination-over';
      x.drawImage(e.img, 0, 0);
    }
    e.tints[key] = c;
    return c;
  }

  // Soft coloured outline, made once per sprite and colour: shadowBlur on every
  // frame would be slow. Half the size is enough for something this blurred.
  function glow(e, color) {
    if (e.glows[color]) return e.glows[color];
    var pad = Math.round(Math.max(e.img.width, e.img.height) * 0.12);
    var c = canvas((e.img.width + pad * 2) / 2, (e.img.height + pad * 2) / 2);
    var x = c.getContext('2d');
    x.scale(0.5, 0.5);
    x.shadowColor = color;
    x.shadowBlur = pad * 0.4; // not scaled by the canvas transform
    x.drawImage(e.img, pad, pad);
    x.drawImage(e.img, pad, pad);
    e.glows[color] = { img: c, pad: pad };
    return e.glows[color];
  }

  IS.Sprites = {
    MANIFEST: MANIFEST,
    LOOKS: LOOKS,
    TEXTURES: TEXTURES,

    // Grows with every loaded picture: ready tiles are rebuilt when it changes.
    loadedCount: function () { return loaded; },

    // How much of the field has come from the network, 0..1. A file that failed is not waited for
    progress: function () { return asked ? settled / asked : 1; },

    // The picture itself (sprite or texture), or null while it is not available.
    image: function (name) {
      var e = load(name);
      return e.ready ? e.img : null;
    },

    yard: yard,
    place: place,
    PLACES: PLACES,

    // Calls back every time one of the large pictures arrives
    whenLarge: function (names, done) {
      names.forEach(function (name) {
        if (!sizes(name)) return; // an enemy without a turret
        var e = loadLarge(name);
        if (!e.ready) e.wait.push(done);
      });
    },

    // Shadow in the shape of the sprite. dx, dy: offset in the current axes.
    shadow: function (ctx, name, dx, dy, scale) {
      var m = sizes(name);
      if (!m || !load(name).ready) return;
      var im = tint(load(name), '#000000');
      var k = (m[0] * (scale || 1)) / Math.max(im.width, im.height);
      var a = ctx.globalAlpha;
      ctx.globalAlpha = a * 0.5;
      ctx.drawImage(im, dx - im.width * k * m[1], dy - im.height * k * m[2], im.width * k, im.height * k);
      ctx.globalAlpha = a;
    },

    // The ordinary picture of the kind of an item
    kindOf: function (item) {
      return item ? PREFIX[item.slot] + IS.Loot.getItemKind(item) : null;
    },

    // The own picture of a unique item, null for any other
    lookOf: function (item) {
      var name = item && 'u_' + item.uniqueId;
      return name && LOOKS[name] ? name : null;
    },

    // Sprite of an item on the tank, on the ground or flying to the interface: its own one as soon as it has come
    forItem: function (item) {
      var own = this.lookOf(item);
      return own && load(own).ready ? own : this.kindOf(item);
    },

    url: function (name) {
      if (LOOKS[name]) return 'assets/unique/' + name.slice(2) + '.png';
      return MANIFEST[name] ? 'assets/sprites/' + name + '.png' : null;
    },

    // Draws the sprite around the current origin; nothing while the picture is loading.
    // opts: fit (length instead of the manifest's), scale, flash (0..1 white), tint (colour),
    // color (for grey art: colours it as a whole), paint (an entry of IS.PAINTS; gun: only its turret), glow (colour), glowAlpha, flipY,
    // large: the picture for the window, the one of the field until it has come
    draw: function (ctx, name, opts) {
      var m = sizes(name);
      if (!m) return;
      var o = opts || {};
      var e = o.large && loadLarge(name).ready ? loadLarge(name) : load(name);
      if (!e.ready) return;
      var k = ((o.fit || m[0]) * (o.scale || 1)) / Math.max(e.img.width, e.img.height);
      var w = e.img.width * k, h = e.img.height * k;
      var x = -w * m[1], y = -h * m[2];
      // The field is drawn without smoothing, which would make a shrunken sprite grainy.
      var smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = true;
      if (o.flipY) { ctx.save(); ctx.scale(1, -1); }
      if (o.glow) {
        var g = glow(e, o.glow), a = ctx.globalAlpha;
        ctx.globalAlpha = a * (o.glowAlpha === undefined ? 1 : o.glowAlpha);
        ctx.imageSmoothingQuality = 'low';
        ctx.drawImage(g.img, x - g.pad * k, y - g.pad * k, w + g.pad * 2 * k, h + g.pad * 2 * k);
        ctx.globalAlpha = a;
      }
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(o.paint ? painted(e, o.paint, o.gun ? Math.min(0.9, 2 * m[1]) : 0) : (o.color ? colored(e, o.color) : e.img), x, y, w, h);
      if (o.tint) {
        var ta = ctx.globalAlpha;
        ctx.globalAlpha = ta * 0.45;
        ctx.drawImage(tint(e, o.tint), x, y, w, h);
        ctx.globalAlpha = ta;
      }
      if (o.flash > 0) {
        var fa = ctx.globalAlpha;
        ctx.globalAlpha = fa * Math.min(1, o.flash);
        ctx.drawImage(tint(e, '#ffffff'), x, y, w, h);
        ctx.globalAlpha = fa;
      }
      if (o.flipY) ctx.restore();
      ctx.imageSmoothingEnabled = smooth;
    },

    // The coloured outline by itself: { img (half the size), pad }
    outline: function (name, color) { return glow(load(name), color); },

    // Only the white light of a hit, over what is drawn already
    white: function (ctx, name, alpha) {
      var m = sizes(name), e = load(name), was = ctx.globalAlpha;
      if (!e.ready) return;
      var k = m[0] / Math.max(e.img.width, e.img.height), w = e.img.width * k, h = e.img.height * k, smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = was * Math.min(1, alpha);
      ctx.drawImage(tint(e, '#ffffff'), -w * m[1], -h * m[2], w, h);
      ctx.globalAlpha = was;
      ctx.imageSmoothingEnabled = smooth;
    },

    // Distance from the pivot to the right edge: where the barrel ends.
    muzzle: function (name) {
      var m = sizes(name), im = m && load(name).img;
      if (!im || !im.width) return 25;
      return m[0] * (im.width / Math.max(im.width, im.height)) * (1 - m[1]);
    },

    // The longer side on the field, px
    size: function (name) { var m = sizes(name); return m ? m[0] : 0; },

    // Half of the height on the field: how far an armour reaches to the side
    half: function (name) {
      var m = sizes(name), im = m && load(name).img;
      if (!im || !im.width) return 19;
      return m[0] * (im.height / Math.max(im.width, im.height)) / 2;
    },

    // Distance from the pivot to the left edge: where the tank ends
    tail: function (name) {
      var m = sizes(name), im = m && load(name).img;
      if (!im || !im.width) return 19;
      return m[0] * (im.width / Math.max(im.width, im.height)) * m[1];
    },

    // The large enemies of the bestiary are looked at once in a while: they do not stay for the fight
    dropLarge: function () {
      Object.keys(large).forEach(function (name) {
        if (!/^(foe|boss|elite)_/.test(name) || !large[name].ready) return;
        Object.keys(large[name].tints).forEach(function (k) { large[name].tints[k].width = 0; });
        delete large[name];
      });
    },

    // Shadows and white shapes of the enemies: another floor has others, and they are rehearsed there (js/rehearse.js)
    dropFoes: function () {
      Object.keys(cache).forEach(function (name) {
        if (!/^(foe|boss|elite)_/.test(name)) return;
        var e = cache[name];
        Object.keys(e.tints).forEach(function (k) { e.tints[k].width = e.tints[k].height = 0; });
        e.tints = {};
      });
    },

    // Coloured outlines are made again when they are needed: a biome has its own colours
    dropGlows: function () {
      Object.keys(cache).forEach(function (name) {
        var e = cache[name];
        Object.keys(e.glows).forEach(function (k) { e.glows[k].img.width = e.glows[k].img.height = 0; });
        e.glows = {};
      });
    },

    preload: function () {
      Object.keys(MANIFEST).concat(TEXTURES).forEach(load);
    }
  };

  IS.Sprites.preload();
})(window.IronSanctuary);
