window.IronSanctuary = window.IronSanctuary || {};

(function (IS) {
  var say = IS.say;
  IS.TILE_SIZE = 38;
  IS.MAP_COLS = 44;
  IS.MAP_ROWS = 34;

  IS.TILES = {
    FLOOR: 0,
    BRICK: 1,
    STEEL: 2,
    LAVA: 3,
    BUSH: 4,
    PORTAL: 5,
    ANVIL: 6, // only in saves made before the forge went between the floors
    ICE: 7,
    HOT: 8
  };

  IS.RARITIES = {
    common: {
      id: 'common',
      label: say('Обычный'),
      color: '#d6d6d6',
      beamColor: 'rgba(220, 220, 220, 0.35)',
      affixCount: [0, 1],
      powerMult: 1.0,
      valueMult: 1.0
    },
    magic: {
      id: 'magic',
      label: say('Магический'),
      color: '#5aa9ff',
      beamColor: 'rgba(85, 165, 255, 0.55)',
      affixCount: [1, 2],
      powerMult: 1.22,
      valueMult: 1.7
    },
    rare: {
      id: 'rare',
      label: say('Редкий'),
      color: '#ffd54f',
      beamColor: 'rgba(255, 213, 79, 0.7)',
      affixCount: [3, 4],
      powerMult: 1.5, // with affixMult: carries the raid while unique items are rare (specs/unique-looks)
      affixMult: 1.1,
      valueMult: 3.1
    },
    unique: {
      id: 'unique',
      label: say('Уникальный'),
      color: '#ff8c24',
      beamColor: 'rgba(255, 140, 36, 0.95)',
      affixCount: [3, 4],
      powerMult: 1.72,
      valueMult: 6.0
    },
    mythic: {
      id: 'mythic',
      label: say('Мифический'),
      color: '#ff52e5',
      beamColor: 'rgba(255, 82, 229, 0.98)',
      affixCount: [4, 5],
      powerMult: 2.18,
      valueMult: 11.0
    }
  };

  IS.SLOTS = {
    cannon: { id: 'cannon', label: say('Пушка'), icon: '🔫' },
    hull:   { id: 'hull',   label: say('Броня'), icon: '🛡️' },
    tracks: { id: 'tracks', label: say('Траки'), icon: '⚙️' },
    relic:  { id: 'relic',  label: say('Реликвия'), icon: '💎' }
  };

  IS.FLOOR_THEMES = [
    {
      id: 'catacombs',
      wall: 'brick', block: 'steel', // how they sound, see IS.SOUND_KINDS
      name: say('Катакомбы Стали'),
      roman: 'I',
      layout: 'catacombs',
      shortDesc: say('Классические каменные залы и стальные бастионы.'),
      floorA: '#1d191b',
      floorB: '#252023',
      brickA: '#8c3a2b',
      brickB: '#63251b',
      steelA: '#3d4552',
      steelB: '#5c6778',
      bushB: '#275938',
      hazardBase: '#3a0c08',
      hazardMid: [195, 62, 16],
      hazardSpark: '#ffd04d',
      torchColor: '#ff9436',
      bossId: 'crusher'
    },
    {
      id: 'lava_bridges',
      wall: 'machine', block: 'steel', // how they sound, see IS.SOUND_KINDS
      name: say('Кузня Багрового Пламени'),
      roman: 'II',
      layout: 'lava_bridges',
      views: ['lava_bridges', 'lava_bridges_hammer', 'lava_bridges_furnace'],
      floorLight: 2, // its cast iron is painted darker than the other floors
      shortDesc: say('Река лавы, 3 узких моста и периодические приливы магмы.'),
      floorA: '#261412',
      floorB: '#301916',
      brickA: '#b84b1f',
      brickB: '#852e12',
      steelA: '#4a3630',
      steelB: '#7a584a',
      bushB: '#5e321a',
      hazardBase: '#4d0e04',
      hazardMid: [225, 78, 12],
      hazardSpark: '#ffe46b',
      torchColor: '#ff6e1f',
      bossId: 'moloch'
    },
    {
      id: 'frost_ring',
      wall: 'ice', block: 'steel', // how they sound, see IS.SOUND_KINDS
      name: say('Ледяной Склеп Забвения'),
      roman: 'III',
      layout: 'frost_ring',
      views: ['frost_ring', 'frost_ring_tomb', 'frost_ring_gate'],
      shortDesc: say('Скользкое ледяное кольцо и бури, замораживающие пол.'),
      floorA: '#132133',
      floorB: '#1a2d45',
      floorLight: 2.5, // trodden snow
      brickA: '#3c85b8',
      brickB: '#27608a',
      steelA: '#395570',
      steelB: '#6d9ec7',
      bushB: '#2d7085',
      hazardBase: '#071b30',
      hazardMid: [28, 118, 185],
      hazardSpark: '#bdf2ff',
      torchColor: '#6be5ff',
      bossId: 'leviathan'
    },
    {
      id: 'toxic_ruins',
      wall: 'brick', block: 'steel', // how they sound, see IS.SOUND_KINDS
      name: say('Чумные Топи Бездны'),
      roman: 'IV',
      layout: 'toxic_ruins',
      views: ['toxic_ruins', 'toxic_ruins_mill', 'toxic_ruins_tree'],
      shortDesc: say('Кислотные озёра, заросшие руины и живые засады.'),
      floorA: '#132118',
      floorB: '#1b2e22',
      brickA: '#4b7a3f',
      brickB: '#325429',
      steelA: '#34473c',
      steelB: '#577562',
      bushB: '#337d3b',
      hazardBase: '#0c2b10',
      hazardMid: [66, 185, 42],
      hazardSpark: '#d4ff66',
      torchColor: '#8cff47',
      bossId: 'behemoth'
    },
    {
      id: 'obsidian_citadel',
      wall: 'brick', block: 'steel', // how they sound, see IS.SOUND_KINDS
      name: say('Трон Пепла и Железа'),
      roman: 'V',
      layout: 'obsidian_arena',
      views: ['obsidian_arena', 'obsidian_arena_gate', 'obsidian_arena_cannon'],
      shortDesc: say('Обсидиановый колизей, стальные монолиты и огненные рвы.'),
      floorA: '#1c1026',
      floorB: '#261636',
      brickA: '#8c2356',
      brickB: '#5c1438',
      steelA: '#452b4f',
      steelB: '#7a4a8c',
      bushB: '#57225e',
      hazardBase: '#2e061f',
      hazardMid: [195, 24, 96],
      hazardSpark: '#ff85c2',
      torchColor: '#d95cff',
      bossId: 'iron_lord'
    },
    {
      id: 'sunken_crypt',
      wall: 'stone', block: 'steel', // how they sound, see IS.SOUND_KINDS
      name: say('Затонувшая Усыпальница'),
      roman: 'VI',
      layout: 'sunken_crypt',
      views: ['sunken_crypt', 'sunken_crypt_statue', 'sunken_crypt_door'],
      shortDesc: say('Глубокие водные каналы, дамбы и прорывающиеся гейзеры.'),
      floorA: '#102024',
      floorB: '#162b30',
      brickA: '#33736b',
      brickB: '#214d48',
      steelA: '#2d4b52',
      steelB: '#56858f',
      bushB: '#246b60',
      hazardBase: '#051f26',
      hazardMid: [22, 148, 166],
      hazardSpark: '#8cf9ff',
      torchColor: '#4fe6d8',
      bossId: 'drowned_admiral'
    },
    {
      id: 'ash_desert',
      wall: 'brick', block: 'steel', // how they sound, see IS.SOUND_KINDS
      name: say('Пепельная Цитадель Дюн'),
      roman: 'VII',
      layout: 'ash_desert',
      views: ['ash_desert', 'ash_desert_wreck', 'ash_desert_tower'],
      shortDesc: say('Открытый амфитеатр дюн, смоляные ямы и пепельные бури.'),
      floorA: '#261d14',
      floorB: '#33271a',
      brickA: '#b8823c',
      brickB: '#855a24',
      steelA: '#5c4a32',
      steelB: '#94784d',
      bushB: '#6e5a2b',
      hazardBase: '#3b1e08',
      hazardMid: [214, 118, 28],
      hazardSpark: '#ffe184',
      torchColor: '#ffc44d',
      bossId: 'dune_scorpion'
    },
    {
      id: 'storm_spire',
      wall: 'machine', block: 'steel', // how they sound, see IS.SOUND_KINDS
      name: say('Грозовой Шпиль'),
      roman: 'VIII',
      layout: 'storm_spire',
      views: ['storm_spire', 'storm_spire_coil', 'storm_spire_dynamo'],
      shortDesc: say('Грозовые генераторы, тесла-пилоны и удары молний с неба.'),
      floorA: '#141529',
      floorB: '#1c1e38',
      brickA: '#544a94',
      brickB: '#373066',
      steelA: '#3a4263',
      steelB: '#6f7eb3',
      bushB: '#393680',
      hazardBase: '#12082e',
      hazardMid: [112, 72, 224],
      hazardSpark: '#c9a6ff',
      torchColor: '#78b8ff',
      bossId: 'archon_tesla'
    },
    {
      id: 'blood_cathedral',
      wall: 'bone', block: 'stone', // how they sound, see IS.SOUND_KINDS
      name: say('Багровый Собор Костей'),
      roman: 'IX',
      layout: 'blood_cathedral',
      views: ['blood_cathedral', 'blood_cathedral_organ', 'blood_cathedral_bell'],
      shortDesc: say('Колоннады собора, каналы крови и алые ритуальные вспышки.'),
      floorA: '#211116',
      floorB: '#2b161d',
      brickA: '#992638',
      brickB: '#661724',
      steelA: '#544147',
      steelB: '#8f727b',
      bushB: '#612136',
      hazardBase: '#33050d',
      hazardMid: [198, 22, 52],
      hazardSpark: '#ff7890',
      torchColor: '#ff4262',
      bossId: 'crimson_cardinal'
    },
    {
      id: 'clockwork_vault',
      wall: 'brass', block: 'brass', // how they sound, see IS.SOUND_KINDS
      name: say('Механический Свод Шестерён'),
      roman: 'X',
      layout: 'clockwork_vault',
      views: ['clockwork_vault', 'clockwork_vault_pendulum', 'clockwork_vault_door'],
      shortDesc: say('Залы-шестерни, масляные конвейеры и паровые выбросы.'),
      floorA: '#1c1916',
      floorB: '#26221d',
      brickA: '#9e6233',
      brickB: '#6e411f',
      steelA: '#4d4638',
      steelB: '#877a5e',
      bushB: '#475737',
      hazardBase: '#2e1a05',
      hazardMid: [212, 138, 32],
      hazardSpark: '#ffe07d',
      torchColor: '#ffad42',
      bossId: 'gear_juggernaut'
    }
  ];

  // Places far behind the enemy's lines (specs/late-floors/), each on one floor only. They have no boss of their own:
  // it is one the raid has not met yet. The Abyss and the draw of places count by the ten above, so these stand apart
  IS.LATE_PLACES = [
    {
      id: 'tank_factory',
      wall: 'machine', block: 'steel', // how they sound, see IS.SOUND_KINDS
      floor: 7,
      name: say('Танковый завод'),
      roman: 'XI',
      layout: 'factory',
      views: ['factory', 'factory_melt', 'factory_crane'],
      shortDesc: say('Светлые цеха, станки и сборочные ленты.'),
      floorA: '#7d868e',
      floorB: '#959da4',
      brickA: '#6f7a84',
      brickB: '#8b959e',
      steelA: '#4c545c',
      steelB: '#7b858f',
      bushB: '#4a5a4a',
      hazardBase: '#5a2408',
      hazardMid: [240, 110, 30],
      hazardSpark: '#ffc45a',
      torchColor: '#e6f2ff',
      // The hall is light by itself. lamps: how strong the other lights are; signs: the same for warnings on the floor
      light: { ambient: '#b4bec7', lamps: 0.25, signs: 1.5, torch: '225, 238, 255', hazard: '255, 190, 120', ray: '205, 225, 245', mote: '#66727e', rise: -0.4 }
    },
    {
      id: 'dawn_city',
      wall: 'brick', block: 'stone', // how they sound, see IS.SOUND_KINDS
      floor: 8,
      name: say('Город на рассвете'),
      roman: 'XII',
      layout: 'city',
      views: ['city', 'city_tram', 'city_bridge'],
      shortDesc: say('Заснеженные улицы, разбитые дома и прожекторы.'),
      floorA: '#868b98',
      floorB: '#9ea3af',
      brickA: '#8a7a76',
      brickB: '#a5938e',
      steelA: '#5a5c62',
      steelB: '#85888f',
      bushB: '#5a6468',
      hazardBase: '#22384a',
      hazardMid: [120, 170, 200],
      hazardSpark: '#cfe8ff',
      torchColor: '#ffe2ae',
      light: { ambient: '#c0c0cc', lamps: 0.25, signs: 1.5, torch: '255, 226, 174', hazard: '190, 220, 240', ray: '236, 226, 214', mote: '#aab2c0', rise: -0.6, grain: 0.6 }
    }
  ];
  IS.PLACES = IS.FLOOR_THEMES.concat(IS.LATE_PLACES);
  IS.place = function (id) {
    return IS.PLACES.find(function (t) { return t.id === id; }) || null;
  };
  // A belt of the factory: how far it goes in a second, px
  IS.BELT_SPEED = 30;
  // A searchlight of the city: how far its beam reaches, half of its width (an angle), how fast it sweeps.
  // A tank that stays in it for so many seconds is noticed: the nearest sleeping enemies come, so many from no further than
  // this. Then the searchlight looks at nobody for a while
  IS.BEAM = { far: 300, half: 0.2, speed: 0.45, notice: 0.9, calls: 4, from: 1000, red: 1.6, rest: 9 };

  // Staged Progression Unlocks — systems open floor-by-floor and stay unlocked permanently in meta!
  IS.SYSTEM_UNLOCKS = {
    gear:   { id: 'gear',   name: say('Снаряжение'),       hotkey: 'I', starter: true, reqText: say('Доступно сразу') },
    tank:   { id: 'tank',   name: say('Ангар танка'),      hotkey: 'U', starter: true, reqText: say('Доступно сразу') },
    skills: { id: 'skills', name: say('Арсенал Умений'),   hotkey: 'K', reqFloor: 2, reqText: say('Этаж 2') },
    crew:   { id: 'crew',   name: say('Экипаж танка'),     hotkey: 'Tab', reqFloor: 2, reqText: say('Этаж 2') },
    tree:   { id: 'tree',   name: say('Ветки танка'),  hotkey: 'P', reqFloor: 3, reqText: say('Этаж 3') },
    cube:   { id: 'cube',   name: say('Тигель, Сейф и База'), hotkey: 'C', reqFloor: 4, reqBosses: 3, reqText: say('Этаж 4 или 3 босса') }
  };

  IS.ACTIVE_SLOTS = [
    { idx: 0, keyLabel: say('ПКМ'), altKey: '1', unlockLevel: 1 },
    { idx: 1, keyLabel: 'Q',   altKey: '2', unlockLevel: 2 },
    { idx: 2, keyLabel: 'E',   altKey: '3', unlockLevel: 4 },
    { idx: 3, keyLabel: 'R',   altKey: '4', unlockLevel: 6 }
  ];

  IS.CUSTOMIZABLE_SKILLS = ['fan', 'shield', 'mortar', 'nova', 'turret', 'overcharge'];

  IS.SKILLS = {
    dash: {
      id: 'dash',
      name: say('Стальной таран'),
      key: 'SPC',
      cost: 18,
      cooldown: 4.2,
      unlockLevel: 1,
      maxRank: 5,
      upgradeBaseCost: 55,
      color: '#ffd85e',
      desc: say('Рывок: танк неуязвим, ломает кирпич и оглушает врагов'),
      rankDesc: say('Улучшение: таран сильнее и готов раньше')
    },
    fan: {
      id: 'fan',
      name: say('Веерный залп'),
      short: say('веерный залп'),
      key: say('ПКМ'),
      cost: 22,
      cooldown: 3.4,
      unlockLevel: 1,
      maxRank: 5,
      upgradeBaseCost: 60,
      color: '#ff9c38',
      desc: say('Веер снарядов поджигает врагов и ломает кирпич'),
      rankDesc: say('Улучшение: снарядов больше, и они сильнее')
    },
    shield: {
      id: 'shield',
      name: say('Энергощит Эгиды'),
      short: say('щит'),
      key: 'Q',
      cost: 28,
      cooldown: 9.5,
      duration: 4.5,
      unlockLevel: 1,
      maxRank: 5,
      upgradeBaseCost: 60,
      color: '#6ec2ff',
      desc: say('Купол поглощает урон и отражает снаряды'),
      rankDesc: say('Улучшение: купол крепче и держится дольше')
    },
    mortar: {
      id: 'mortar',
      name: say('Мортира Ада'),
      short: say('мортира'),
      key: 'E',
      cost: 42,
      cooldown: 10.5,
      unlockLevel: 2,
      maxRank: 5,
      upgradeBaseCost: 70,
      color: '#ff6e26',
      desc: say('Удар по точке прицела. Оглушает и ломает сталь'),
      rankDesc: say('Улучшение: взрывы сильнее и шире')
    },
    nova: {
      id: 'nova',
      name: say('Ледяная Нова'),
      short: say('нова'),
      key: 'R',
      cost: 28,
      cooldown: 8.5,
      unlockLevel: 3,
      maxRank: 5,
      upgradeBaseCost: 70,
      color: '#80f4ff',
      desc: say('Замораживает врагов вокруг. По замороженным взрывы сильнее'),
      rankDesc: say('Улучшение: бьёт дальше, замораживает дольше')
    },
    turret: {
      id: 'turret',
      name: say('Авто-турель'),
      short: say('турель'),
      key: 'E',
      cost: 36,
      cooldown: 12.5,
      unlockLevel: 4,
      maxRank: 5,
      upgradeBaseCost: 80,
      color: '#ffd85e',
      desc: say('Ставит турель, она сама стреляет по врагам'),
      rankDesc: say('Улучшение: турель сильнее и стоит дольше')
    },
    overcharge: {
      id: 'overcharge',
      name: say('Перегрузка Бездны'),
      short: say('перегрузка'),
      key: 'R',
      cost: 40,
      cooldown: 15.0,
      duration: 5.0,
      unlockLevel: 5,
      maxRank: 5,
      upgradeBaseCost: 85,
      color: '#b882ff',
      desc: say('Молния бьёт врагов рядом, танк ненадолго быстрее'),
      rankDesc: say('Улучшение: молния сильнее, ускорение дольше')
    }
  };

  // What an enemy asks from the player (specs/readable-fights/). Colour and shape say the same.
  // No list explains them in the game: a hint names each enemy when it is first met, the
  // bestiary in the main menu tells the rest (js/lessons.js).
  // None of the colours is the green of the player or the gold of the goal. Each is light enough
  // (luminance 0.4) that it or the black line around it has a contrast of 3:1 on any floor.
  IS.ROLES = {
    assault: { color: '#ff8878', glyph: 'M12 2l11 20H1z' },
    blast: { color: '#ffa632', glyph: 'M12 0l3 6.800L22 4l-2.600 7L24 14.500l-6.500 1.400L18 24l-6-4.500L6 24l.5-8.100L0 14.500 4.600 11 2 4l7 2.800z' },
    ranged: { color: '#f2f5fa', glyph: 'M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24zM12 4.500a7.500 7.500 0 1 1 0 15 7.500 7.500 0 0 1 0-15zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z' },
    element: { color: '#ff86de', glyph: 'M12 0c4 6.500 8.500 10 8.500 15.300a8.500 8.500 0 0 1-17 0C3.500 10 8 6.500 12 0z' },
    support: { color: '#4fe0ff', glyph: 'M8 0h8v8h8v8h-8v8H8v-8H0V8h8z' }
  };
  // Attacks with a warning (specs/readable-fights/, scenario 4). Seconds, px, share of the damage.
  // They replace ordinary shots: the damage to a tank that stands still stays within 10%.
  // lock: the line of the sniper stands still for so long. lesson: opens with the learning plan.
  IS.STRIKES = {
    sniper: { warn: 0.9, lock: 0.55, speed: 1.6 },
    scout: { warn: 0.6, act: 0.6, rest: 1.1, cd: 6.5, near: 80, reach: 230, speed: 430, hit: 0.8, lesson: 'charge' },
    heavy: { warn: 1, rest: 1, cd: 9, reach: 120, radius: 135, hit: 1.2 },
    // A strip of burning floor (specs/foe-attacks/). act: the fire runs along it. most: strips at a time
    flamer: { warn: 0.8, act: 0.35, rest: 1, cd: 6, reach: 205, far: 240, width: 24, pools: 6, life: 2.6, hit: 0.85, most: 2 },
    // Its shield unfolds into a wall that covers those behind it. half: of the width. help: who is near enough to be covered
    shieldbearer: { warn: 0.5, act: 2.5, cd: 8, reach: 330, half: 57, ahead: 27, turn: 0.5, help: 130, stun: 1.2, most: 2 }
  };
  // A squad and the elite that leads it (specs/foe-squads/). Seconds, px. power: of the floor, from which there are squads
  // around: how many go around the player, stay: so many stay with him. arc: the front is so wide to each side, wide: so far
  // from the player the common way is dear, dear: how much. longer, plus: a way around may be so much longer, in tiles
  // lost: without the elite. turns: so many attacks with a warning may begin within `apart`
  // xp: the leader gives so many times more, because some of his squad hide and are never met
  IS.SQUAD = {
    power: 5, least: 4, around: { easy: 1, normal: 2, hard: 3 }, stay: 2, again: 8, retry: 2.5, time: 9, far: 900, signal: 0.7,
    arc: 1, wide: 330, close: 150, dear: 12, longer: 2, plus: 12, lost: 3, turns: 2, apart: 1, xp: 1.25, strayed: 2
  };
  // Who stands where (specs/foe-squads/). power: of the floor, from which it is so. Seconds, px, shares of health
  IS.POSTS = {
    sniper: { power: 4, near: 220, shift: 1.3 },                          // near: backs off, shift: drives aside after a shot
    mortar: { power: 6, near: 190, reach: 5, every: 1.2 },                // reach: looks for a wall so many tiles around
    medic: { power: 8, reach: 320, behind: 70, most: 380, together: 2 },  // behind: further than most of the others, together: mend one tank
    wounded: { power: 8, hp: 0.35, enough: 0.6, reach: 420, time: 6, most: 2 }
  };
  // Attacks of the bosses (specs/boss-attacks/): one for each phase. Владыка takes those of two others, his own at the end.
  IS.BOSS_KITS = {
    crusher: ['ram', 'saws', 'rams'],
    moloch: ['flame', 'embers', 'grates'],
    leviathan: ['crack', 'spikes', 'cracks'],
    behemoth: ['flasks', 'cloud', 'bursts'],
    drowned_admiral: ['broadside', 'charges', 'broadsides'],
    dune_scorpion: ['sting', 'leap', 'dig'],
    crimson_cardinal: ['toll', 'cross', 'tolls'],
    iron_lord: ['gaze', 'fence', 'spiral'],
    archon_tesla: ['arcs', 'arms', 'storm'],
    gear_juggernaut: ['cogs', 'steam', 'cogstorm']
  };
  // Seconds, px, share of the damage. lock: the warning stands still for so long before the blow, at least 0.5
  IS.BOSS_MOVES = {
    ram: { shape: 'ram', warn: 1, lock: 0.5, speed: 480, far: 520, times: 1, rest: 0.6, hit: 2.2, stun: 1.3 },
    rams: { shape: 'ram', warn: 0.8, lock: 0.5, speed: 520, far: 520, times: 3, rest: 0.7, hit: 2, stun: 1.3 },
    saws: { shape: 'saws', warn: 0.95, lock: 0.5, speed: 400, far: 400, blades: 3, spread: 0.42, radius: 17, rest: 0.4, hit: 1.6 },
    arcs: { shape: 'line', warn: 1, lock: 0.55, lines: 3, far: 640, width: 13, times: 1, rest: 0.4, hit: 2.1 },
    storm: { shape: 'line', warn: 0.8, lock: 0.5, lines: 4, far: 640, width: 13, times: 3, rest: 0.6, hit: 1.9 },
    arms: { shape: 'arms', warn: 0.8, act: 3.4, arms: 3, turn: 0.8, far: 270, width: 12, rest: 0.4, hit: 1.7, gap: 0.5 },
    cogs: { shape: 'cogs', warn: 0.8, count: 3, spread: 0.5, speed: 250, radius: 15, bounces: 5, life: 5, rest: 0.4, hit: 2, open: 2 },
    cogstorm: { shape: 'cogs', warn: 1, count: 8, speed: 250, radius: 15, bounces: 3, life: 4, times: 2, rest: 0.5, hit: 2, open: 2 },
    steam: { shape: 'sector', look: 'steam', half: 0.785, warn: 0.9, far: 235, times: 2, rest: 0.5, hit: 2, open: 2.2 },
    // a jet of fire: width to each side; the ground burns after it
    flame: { shape: 'jet', look: 'fire', warn: 0.9, lock: 0.5, act: 1.2, far: 260, width: 24, times: 1, rest: 0.4, hit: 1.3, gap: 0.4, spill: 3.2 },
    grates: { shape: 'arms', look: 'fire', warn: 0.9, act: 3.2, arms: 4, turn: 0.62, far: 215, width: 15, rest: 0.4, hit: 2, gap: 0.5 },
    // places on the floor, one after another: n, step in seconds, radius
    embers: { shape: 'places', look: 'fire', fly: 'shot_boss_moloch', warn: 1, n: 5, step: 0.12, radius: 48, rest: 0.4, hit: 1.7, spill: 3.2 },
    flasks: { shape: 'places', look: 'poison', fly: 'shot_flask', warn: 1, n: 3, step: 0.15, radius: 52, rest: 0.4, hit: 1.4, spill: 7 },
    bursts: { shape: 'places', look: 'poison', fly: 'shot_flask', warn: 1, n: 6, step: 0.35, radius: 60, rest: 0.5, hit: 1.7, spill: 2.4 },
    charges: { shape: 'places', look: 'blast', fly: 'shot_charge', warn: 1, n: 5, step: 0.2, radius: 47, rest: 0.4, hit: 1.9 },
    spikes: { shape: 'places', look: 'ice', warn: 0.95, n: 3, step: 0.55, radius: 150, rest: 0.4, hit: 1.6, chill: 2 },
    crack: { shape: 'crack', look: 'ice', warn: 0.85, lock: 0.5, speed: 460, rays: 1, far: 460, width: 15, times: 1, rest: 0.4, hit: 2.3, chill: 2.2 },
    cracks: { shape: 'crack', look: 'ice', warn: 0.85, lock: 0.5, speed: 420, rays: 6, far: 330, width: 14, times: 2, rest: 0.5, hit: 1.9, chill: 1.8 },
    cloud: { shape: 'sector', look: 'poison', warn: 0.9, lock: 0.5, act: 1.7, half: 0.55, far: 235, rest: 0.4, hit: 1, gap: 0.45, spill: 4 },
    claws: { shape: 'sector', look: 'claws', warn: 0.65, lock: 0.5, half: 0.8, far: 105, rest: 0.5, hit: 2 },
    broadside: { shape: 'balls', warn: 0.95, lock: 0.5, n: 7, spread: 0.15, side: 12, speed: 250, radius: 9, far: 330, times: 1, rest: 0.4, hit: 1.9 },
    broadsides: { shape: 'balls', warn: 0.85, lock: 0.5, n: 7, spread: 0.15, side: 12, speed: 265, radius: 9, far: 330, times: 2, rest: 0.5, hit: 1.8 },
    // two beams from the eyes close from the sides, side: how far from the tank each begins, so it is as far to get out near him as away from him. They do not follow the tank: it has to get out from between them
    gaze: { shape: 'gaze', warn: 1.35, act: 1.1, side: 78, far: 430, width: 9, times: 1, rest: 0.5, hit: 2.4, gap: 0.6 },
    // n pikes fall around the tank, gap: half of the way out; after act the place inside bursts
    fence: { shape: 'fence', warn: 0.8, n: 12, step: 0.05, act: 1.5, radius: 100, gap: 0.5, rest: 0.5, hit: 2.4 },
    spiral: { shape: 'places', look: 'fire', fly: 'shot_boss_iron_lord', warn: 1, n: 8, arms: 3, step: 0.13, radius: 40, times: 2, rest: 0.7, hit: 2.1 },
    // near: the claws when the tank is close
    sting: { shape: 'line', look: 'sting', warn: 0.95, lock: 0.5, far: 560, width: 9, times: 1, rest: 0.4, hit: 2.7, near: { dist: 112, kind: 'claws' } },
    cross: { shape: 'line', look: 'holy', warn: 1, lock: 0.55, far: 250, width: 14, times: 2, rest: 0.5, hit: 1.8, drain: 0.5 },
    leap: { shape: 'leap', warn: 1, lock: 0.5, act: 0.42, far: 430, radius: 82, rest: 0.7, hit: 2.4 },
    dig: { shape: 'dig', warn: 1.8, lock: 0.6, far: 460, radius: 78, rest: 0.8, hit: 2.5 },
    toll: { shape: 'bell', warn: 0.9, n: 1, speed: 175, gap: 0.5, far: 340, rest: 0.4, hit: 2.3, drain: 0.5 },
    tolls: { shape: 'bell', warn: 0.9, n: 4, step: 0.85, speed: 175, gap: 0.55, far: 320, rest: 0.5, hit: 1.7, drain: 0.5 }
  };
  IS.BOSS_PAUSE = [3.2, 2.6, 2]; // between two attacks, by phase
  IS.BOSS_SPILL = { hit: 0.32, gap: 0.5, most: 26 }; // burning ground and poison on the floor
  // Ordinary shots. alt: the barrels fire in turn. keep: the distance he likes, lead: how well he shoots ahead, n shells, side: px between barrels, rate: share of the usual pause
  IS.BOSS_GUNS = {
    crusher: { style: 'boss_crusher', keep: 150, n: 1, radius: 9, speed: 0.85, rate: 0.8, lead: 0.7, share: 1.9, brick: 4, splash: 40, color: '#ff8a47' },
    moloch: { style: 'boss_moloch', keep: 165, n: 1, side: 8, alt: true, radius: 8, speed: 0.8, rate: 0.62, lead: 0.7, share: 1.45, splash: 34, color: '#ff9a3c' },
    leviathan: { style: 'boss_leviathan', keep: 190, n: 2, side: 13, radius: 6, speed: 1.1, rate: 0.85, lead: 0.8, share: 0.95, chill: true, color: '#9fe8ff' },
    behemoth: { style: 'boss_behemoth', keep: 180, n: 1, side: 14, alt: true, radius: 9, speed: 0.72, rate: 0.7, lead: 0.8, share: 1.5, splash: 38, color: '#b8e04a' },
    drowned_admiral: { style: 'boss_drowned_admiral', keep: 200, n: 2, side: 12, radius: 7, speed: 0.95, rate: 0.95, lead: 0.8, share: 0.95, brick: 4, color: '#6fe0d0' },
    dune_scorpion: { style: 'boss_dune_scorpion', keep: 190, n: 1, radius: 5, speed: 1.3, rate: 0.42, lead: 0.4, share: 0.8, color: '#ffc35c' },
    crimson_cardinal: { style: 'boss_crimson_cardinal', keep: 185, n: 1, side: 10, alt: true, radius: 6, speed: 1.15, rate: 0.45, lead: 0.8, share: 1, drains: true, color: '#ff5a72' },
    iron_lord: { style: 'boss_iron_lord', keep: 175, n: 2, side: 7, radius: 7, speed: 1.05, rate: 0.92, lead: 0.35, share: 1.15, splash: 28, color: '#ff7a3c' },
    archon_tesla: { style: 'boss_archon_tesla', keep: 215, n: 2, side: 9, radius: 6, speed: 1.3, rate: 0.5, lead: 0.8, share: 0.46, color: '#b48cff' },
    gear_juggernaut: { style: 'boss_gear_juggernaut', keep: 180, n: 2, side: 11, radius: 6, speed: 1, rate: 0.72, lead: 0.9, share: 0.66, splash: 26, color: '#ffb84d' }
  };
  IS.SIGNS = { own: '#57ff8a', danger: '#ff3b30' };

  IS.ENEMY_TYPES = {
    scout: {
      id: 'scout',
      body: 'tin',
      role: 'assault',
      name: say('Гончая Бездны'),
      color: '#a34a2f',
      trim: '#e08955',
      radius: 13,
      hp: 46,
      speed: 118,
      damage: 11,
      fireRate: 1.35,
      projSpeed: 310,
      range: 280,
      xp: 18,
      gold: [6, 13],
      weight: 35
    },
    soldier: {
      id: 'soldier',
      body: 'armour',
      role: 'assault',
      name: say('Железный Легионер'),
      color: '#6b4752',
      trim: '#c98899',
      radius: 15,
      hp: 82,
      speed: 82,
      damage: 17,
      fireRate: 1.55,
      projSpeed: 300,
      range: 330,
      xp: 26,
      gold: [9, 18],
      weight: 40
    },
    sniper: {
      id: 'sniper',
      body: 'tin',
      role: 'ranged',
      name: say('Егерь Рока'),
      color: '#3f5a75',
      trim: '#7ec4ff',
      radius: 14,
      hp: 64,
      speed: 90,
      damage: 25,
      fireRate: 2.1,
      projSpeed: 470,
      range: 460,
      xp: 34,
      gold: [12, 24],
      weight: 18
    },
    heavy: {
      id: 'heavy',
      body: 'plate',
      role: 'assault',
      voice: 'heavy', // its gun sounds not as those of its role do
      name: say('Джаггернаут'),
      color: '#52433a',
      trim: '#d49a4a',
      radius: 18,
      hp: 175,
      speed: 58,
      damage: 28,
      fireRate: 2.0,
      projSpeed: 280,
      range: 310,
      brickPower: 2,
      xp: 52,
      gold: [18, 34],
      weight: 16
    },
    mortar: {
      id: 'mortar',
      body: 'armour',
      role: 'ranged',
      voice: 'mortar', // its gun sounds not as those of its role do
      name: say('Осадная Мортира'),
      color: '#5c2d3b',
      trim: '#ff6659',
      radius: 17,
      hp: 115,
      speed: 52,
      damage: 34,
      fireRate: 3.1,
      projSpeed: 220,
      range: 480,
      isMortar: true,
      xp: 48,
      gold: [16, 30],
      weight: 14
    },
    kamikaze: {
      id: 'kamikaze',
      body: 'tin',
      role: 'blast',
      name: say('Адский Брандер'),
      color: '#7a2018',
      trim: '#ff4d2e',
      radius: 13,
      hp: 42,
      speed: 144,
      damage: 44,
      fireRate: 9.0,
      projSpeed: 260,
      range: 46,
      isKamikaze: true,
      xp: 28,
      gold: [10, 18],
      weight: 16
    },
    flamer: {
      id: 'flamer',
      body: 'armour',
      role: 'element',
      voice: 'fire', // its gun sounds not as those of its role do
      name: say('Инфернальный Огнемётчик'),
      color: '#753318',
      trim: '#ff8c2e',
      radius: 16,
      hp: 112,
      speed: 78,
      damage: 10,
      fireRate: 0.34,
      projSpeed: 290,
      range: 205,
      isFlamer: true,
      xp: 38,
      gold: [13, 24],
      weight: 16
    },
    cryo: {
      id: 'cryo',
      body: 'armour',
      role: 'element',
      voice: 'ice', // its gun sounds not as those of its role do
      name: say('Крио-Страж'),
      color: '#235275',
      trim: '#7ef5ff',
      radius: 15,
      hp: 96,
      speed: 86,
      damage: 18,
      fireRate: 1.45,
      projSpeed: 365,
      range: 360,
      isCryo: true,
      xp: 38,
      gold: [13, 25],
      weight: 16
    },
    medic: {
      id: 'medic',
      body: 'tin',
      role: 'support',
      name: say('Ремонтник'),
      color: '#23543b',
      trim: '#6eff96',
      radius: 15,
      hp: 95,
      speed: 80,
      damage: 14,
      fireRate: 1.9,
      projSpeed: 310,
      range: 300,
      isMedic: true,
      xp: 44,
      gold: [15, 28],
      weight: 12
    },
    tesla: {
      id: 'tesla',
      body: 'machine',
      role: 'element',
      name: say('Тесла-Танк'),
      color: '#3c2966',
      trim: '#b882ff',
      radius: 16,
      hp: 108,
      speed: 84,
      damage: 15,
      fireRate: 1.75,
      projSpeed: 385,
      range: 340,
      isTesla: true,
      xp: 46,
      gold: [16, 28],
      weight: 14
    },
    shieldbearer: {
      id: 'shieldbearer',
      body: 'plate',
      role: 'support',
      name: say('Фаланга-Щитовик'),
      color: '#3a4654',
      trim: '#73c2ff',
      radius: 18,
      hp: 160,
      speed: 62,
      damage: 21,
      fireRate: 1.85,
      projSpeed: 300,
      range: 290,
      hasFrontShield: true,
      xp: 50,
      gold: [18, 32],
      weight: 14
    },
    sapper: {
      id: 'sapper',
      body: 'armour',
      role: 'blast',
      name: say('Сапёр Цитадели'),
      color: '#4f381c',
      trim: '#ffcf38',
      radius: 16,
      hp: 125,
      speed: 78,
      damage: 24,
      fireRate: 1.55,
      projSpeed: 310,
      range: 240,
      isSapper: true,
      xp: 48,
      gold: [18, 34],
      weight: 11
    }
  };

  // 10 Ascension Difficulty Levels (unlocked after defeating Floor 5 Victory Boss!)
  IS.ASCENSION_LEVELS = [
    { level: 0,  name: say('Обычный рейд'),       gloryMult: 1.00, desc: say('Без усложнений.') },
    { level: 1,  name: say('I · Закалённый Легион'), gloryMult: 1.15, desc: say('Враги и боссы крепче.') },
    { level: 2,  name: say('II · Огненная Дисциплина'), gloryMult: 1.25, desc: say('Враги бьют сильнее.') },
    { level: 3,  name: say('III · Скудный Ремонт'), gloryMult: 1.35, desc: say('Ещё меньше ремкомплектов.') },
    { level: 4,  name: say('IV · Сапёры Цитадели'),  gloryMult: 1.45, desc: say('Сапёры ломают сталь уже с первого этажа.') },
    { level: 5,  name: say('V · Элитный Штурм'),     gloryMult: 1.60, desc: say('Элиты заметно больше.') },
    { level: 6,  name: say('VI · Хрупкий Орёл'),     gloryMult: 1.75, desc: say('Орёл слабее.') },
    { level: 7,  name: say('VII · Бронебойные Боссы'), gloryMult: 1.95, desc: say('Боссы быстрее и ломают сталь.') },
    { level: 8,  name: say('VIII · Жадность Кузни'), gloryMult: 2.15, desc: say('В кузнице всё дороже.') },
    { level: 9,  name: say('IX · Ярость Авангарда'), gloryMult: 2.35, desc: say('Враги быстрее и чаще стреляют.') },
    { level: 10, name: say('X · Владыка Железа'),    gloryMult: 2.75, desc: say('Налёты на Орла вдвое больше.') }
  ];

  // Multipliers over the base curve in EnemyTank. "Лёгкая" is that curve itself.
  // pack: size of a room's pack; rooms fill up, so the real growth is smaller.
  // elite: chance that an ordinary enemy of a pack is elite instead.
  // "Вознесение" adds its steps on top of the rules of "Тяжёлая".
  IS.DIFFICULTIES = [
    // foe: whose picture stands in the row, boss: who is shown when it is chosen
    { id: 'easy',   foe: 'scout', name: say('Лёгкая'),  hp: 1,    bossHp: 1,    dmg: 1,   pack: 1,    elite: 0,    flask: 0,  glory: 1,
      boss: 'dune_scorpion', desc: say('Ошибки прощаются') },
    { id: 'normal', foe: 'soldier', name: say('Обычная'), hp: 1.25, bossHp: 1.2,  dmg: 1.6, pack: 1.15, elite: 0.07, flask: 0,  glory: 1.25,
      boss: 'crusher', desc: say('Враги бьют больно') },
    { id: 'hard',   foe: 'heavy', name: say('Тяжёлая'), hp: 1.5,  bossHp: 1.45, dmg: 2.3, pack: 1.3,  elite: 0.18, flask: -1, glory: 1.6,
      boss: 'moloch', desc: say('Много элиты, мало ремонта') },
    { id: 'ascension', name: say('Вознесение'), boss: 'iron_lord', desc: say('Победите на «Тяжёлой»') }
  ];
  IS.difficultyRules = function (id) {
    var key = id === 'ascension' ? 'hard' : id;
    return IS.DIFFICULTIES.find(function (d) { return d.id === key; }) || IS.DIFFICULTIES[0];
  };
  IS.gloryMult = function (id, level) {
    return IS.difficultyRules(id).glory * (IS.ASCENSION_LEVELS[level] || IS.ASCENSION_LEVELS[0]).gloryMult;
  };

  // glyph: a shape in a 24x24 box, drawn over the elite and in the pause
  IS.ELITE_AFFIXES = [
    { id: 'fast', label: say('Ускоренный') },
    { id: 'fiery', label: say('Огненный') },
    { id: 'multishot', label: say('Залповый') },
    { id: 'vampiric', label: say('Вампир') },
    { id: 'shielded', label: say('Щитоносец') },
    { id: 'miner', label: say('Минёр') },
    { id: 'berserker', label: say('Берсерк') },
    { id: 'sniper', label: say('Снайпер') },
    { id: 'summoner', label: say('Призыватель') }
  ];

  // Behaviour kept for the second half of a run: the first elite of a room may get one from this
  // strength on (floor 6 of the first circle). Shooting from the usual distance is the wrong answer.
  IS.TRICK_POWER = 6;
  IS.TRICK_CHANCE = 0.6;
  IS.TRICKS = {
    absorb:  { warn: 0.6, act: 2.0, cd: 3.4, reach: 460 },
    ring:    { warn: 1.6, act: 0,   cd: 5.0, reach: 480, inner: 120, outer: 440 },
    harpoon: { warn: 0.7, act: 4.0, cd: 6.0, reach: 300, leash: 230 }
  };
  IS.ELITE_TRICKS = [
    { id: 'absorb', label: say('Поглотитель') },
    { id: 'ring', label: say('Обстрельщик') },
    { id: 'harpoon', label: say('Гарпунщик') }
  ];
  // One word over an elite: the property that changes the fight most. The order of the tables above
  // cannot say it, because the seeded choice goes by that order.
  IS.ELITE_MAIN = ['absorb', 'ring', 'harpoon', 'summoner', 'miner', 'vampiric', 'shielded', 'sniper', 'multishot', 'fiery', 'berserker', 'fast'];

  // What kind of a blow a shell gives, by the style of its cannon (specs/rich-sound). Who is not here: by what the shell does, see IS.Sound.kindOf
  IS.SHELL_KINDS = {
    standard: 'shell', twin: 'shell', heavy: 'heavy', ball: 'heavy', mortar: 'heavy', shotgun: 'bullet', gatling: 'bullet',
    lightning: 'spark', plasma: 'spark', orb: 'spark', beam: 'spark', frost: 'frost', shard: 'frost', flame: 'flame', acid: 'acid',
    disc: 'blade', rail: 'pierce', harpoon: 'pierce', drill: 'pierce', rockets: 'rocket',
    boss_crusher: 'heavy', boss_moloch: 'flame', boss_leviathan: 'frost', boss_behemoth: 'acid', boss_iron_lord: 'heavy',
    boss_drowned_admiral: 'heavy', boss_dune_scorpion: 'pierce', boss_archon_tesla: 'spark', boss_crimson_cardinal: 'flame', boss_gear_juggernaut: 'shell'
  };

  IS.BOSSES = {
    crusher: {
      id: 'crusher',
      body: 'plate',
      name: say('Крушитель-МК1'),
      subtitle: say('Король Кирпичей'),
      color: '#7a1f1b',
      trim: '#ff8a47',
      radius: 35,
      hp: 950,
      speed: 74,
      damage: 32,
      xp: 260,
      gold: [120, 180]
    },
    moloch: {
      id: 'moloch',
      body: 'plate',
      name: say('Багровый Молох'),
      subtitle: say('Владыка Осады'),
      color: '#5e1424',
      trim: '#ffb638',
      radius: 38,
      hp: 1450,
      speed: 68,
      damage: 40,
      xp: 420,
      gold: [180, 260]
    },
    leviathan: {
      id: 'leviathan',
      body: 'ice',
      name: say('Ледяной Левиафан'),
      subtitle: say('Владыка Вечной Мерзлоты'),
      color: '#173e61',
      trim: '#80f4ff',
      radius: 39,
      hp: 1750,
      speed: 74,
      damage: 42,
      xp: 520,
      gold: [220, 320]
    },
    behemoth: {
      id: 'behemoth',
      body: 'plate',
      name: say('Чумной Бегемот'),
      subtitle: say('Гниющий Осадный Титан'),
      color: '#254a24',
      trim: '#9cff52',
      radius: 41,
      hp: 2050,
      speed: 64,
      damage: 46,
      xp: 600,
      gold: [250, 370]
    },
    iron_lord: {
      id: 'iron_lord',
      body: 'plate',
      name: say('Железный Владыка'),
      subtitle: say('Повелитель Стали и Ужаса'),
      color: '#3b0c18',
      trim: '#ff3b3b',
      radius: 40,
      hp: 2150,
      speed: 80,
      damage: 48,
      xp: 680,
      gold: [280, 420]
    },
    drowned_admiral: {
      id: 'drowned_admiral',
      body: 'plate',
      name: say('Адмирал Пучины'),
      subtitle: say('Хозяин Затонувших Дамб'),
      color: '#13474f',
      trim: '#5ef2e6',
      radius: 38,
      hp: 1620,
      speed: 72,
      damage: 41,
      xp: 480,
      gold: [210, 310]
    },
    dune_scorpion: {
      id: 'dune_scorpion',
      body: 'armour',
      name: say('Пепельный Скорпион'),
      subtitle: say('Снайпер-Тиран Дюн'),
      color: '#6e4816',
      trim: '#ffcf5c',
      radius: 36,
      hp: 1580,
      speed: 82,
      damage: 44,
      xp: 500,
      gold: [220, 320]
    },
    archon_tesla: {
      id: 'archon_tesla',
      body: 'machine',
      name: say('Архонт Теслы'),
      subtitle: say('Повелитель Грозового Шпиля'),
      color: '#25216b',
      trim: '#78d2ff',
      radius: 38,
      hp: 1850,
      speed: 75,
      damage: 45,
      xp: 560,
      gold: [240, 350]
    },
    crimson_cardinal: {
      id: 'crimson_cardinal',
      body: 'bronze',
      name: say('Багровый Кардинал'),
      subtitle: say('Собор на гусеницах'),
      color: '#590d22',
      trim: '#ff5275',
      radius: 39,
      hp: 1920,
      speed: 74,
      damage: 46,
      xp: 580,
      gold: [250, 360]
    },
    gear_juggernaut: {
      id: 'gear_juggernaut',
      body: 'brass',
      name: say('Шестерённый Колосс'),
      subtitle: say('Бронированный Механизм Свода'),
      color: '#4f4328',
      trim: '#ffb84d',
      radius: 41,
      hp: 2020,
      speed: 65,
      damage: 47,
      xp: 620,
      gold: [260, 380]
    }
  };

  // Active Crew Tactical Orders ([V], shared cooldown) + Live Combat Callouts!
  IS.CREW_ORDERS = {
    commander: {
      id: 'commander',
      name: say('Огненная Метка'),
      cooldown: 16,
      color: '#ffd85e',
      desc: say('Босс или сильнейший враг ненадолго становится уязвимее.')
    },
    driver: {
      id: 'driver',
      name: say('Полевой Форсаж'),
      cooldown: 16,
      color: '#ff8a3d',
      desc: say('Чинит танк и ненадолго ускоряет его.')
    },
    gunner: {
      id: 'gunner',
      name: say('Снайперский Пробой'),
      cooldown: 16,
      color: '#ff5268',
      desc: say('Очень сильный выстрел сквозь врагов и сталь.')
    },
    loader: {
      id: 'loader',
      name: say('Перегрузка Реактора'),
      cooldown: 16,
      color: '#6ec6ff',
      desc: say('Возвращает больше половины энергии, умения готовы раньше.')
    }
  };

  // The rewards of a path. worth: the dearer one goes to the harder path (specs/choose-the-trial/). pic: its picture on the card
  IS.ROUTE_BONUSES = [
    { id: 'camp', worth: 2, pic: 'tab_repair',  name: say('Привал'), word: say('Ремонт танка и Орла'),       color: '#6eff80', desc: say('Ремонт танка, Орлу +350 HP, +1 ремкомплект') },
    { id: 'vault', worth: 3, pic: 'item_chest', name: say('Тайник'), word: say('Золотой сундук'),       color: '#ffd85e', desc: say('Золотой сундук, золото +25%') },
    { id: 'forge', worth: 1, pic: 'tab_forge', name: say('Полевая кузница'), word: say('Скидка в кузнице'), color: '#ff9c38', desc: say('Цены в кузнице −30%, стены починены') },
    { id: 'elite', worth: 4, pic: 'item_forge_reactor', name: say('Элитный Бой'), word: say('Уникальная вещь у стража'),  color: '#d97aff', desc: say('Уникальный предмет у стража') }
  ];

  IS.TANK_UPGRADES = [
    {
      id: 'gunBore',
      name: say('Калибр орудия'),
      icon: '💥',
      maxLevel: 8,
      baseCost: 55,
      costStep: 55,
      desc: say('Пушка бьёт сильнее, а потом и лучше ломает кирпич')
    },
    {
      id: 'autoloader',
      name: say('Автомат заряжания'),
      icon: '⚙️',
      maxLevel: 8,
      baseCost: 55,
      costStep: 55,
      desc: say('Пушка стреляет чаще, умения готовы раньше')
    },
    {
      id: 'plating',
      name: say('Реактивная броня'),
      icon: '🛡️',
      maxLevel: 8,
      baseCost: 50,
      costStep: 50,
      desc: say('Танк крепче, попадания по нему слабее')
    },
    {
      id: 'engine',
      name: say('Турбодизель Бездны'),
      icon: '🔥',
      maxLevel: 8,
      baseCost: 50,
      costStep: 50,
      desc: say('Танк быстрее, таран сильнее')
    },
    {
      id: 'reactor',
      name: say('Рунный реактор'),
      icon: '⚡',
      maxLevel: 8,
      baseCost: 55,
      costStep: 55,
      desc: say('Больше энергии, и она быстрее возвращается')
    },
    {
      id: 'fieldRepair',
      name: say('Полевая рембаза'),
      icon: '🔧',
      maxLevel: 8,
      baseCost: 60,
      costStep: 60,
      desc: say('Танк и Орёл чинятся сами, а потом прибавятся и ремкомплекты')
    }
  ];

  // Gold for giving back all points of the branches
  IS.TREE_RESET_COST = 120;

  IS.TANK_TIERS = [
    { minPts: 0,  code: 'Mk I',   name: say('Разведчик Святилища') },
    { minPts: 6,  code: 'Mk II',  name: say('Штурмовой Таран') },
    { minPts: 14, code: 'Mk III', name: say('Тяжёлый Рыцарь') },
    { minPts: 24, code: 'Mk IV',  name: say('Стальной Исполин') },
    { minPts: 36, code: 'Mk V',   name: say('Титан Вечной Кузни') }
  ];

  IS.CAMPAIGN_FLOORS = 10;
  // Each kind of raid has a save of its own, so one never erases another (specs/short-raid/)
  IS.RUN_SAVES = { big: 'iron_sanctuary_run', daily: 'iron_sanctuary_daily', short: 'iron_sanctuary_short' };

  // The short raid (specs/short-raid/): floors of the big one with a tank that is ready for them
  IS.SHORT = {
    first: 4, last: 6,   // the player sees them as 1-3
    level: 7,            // with a card for every second level and a branch begun
    gold: 5000,          // spent in the forge before the first floor
    tries: 14,           // the best of so many items for each place of the tank
    win: 1 / 3           // share of the Glory for a won big raid
  };

  // How many enemies a floor has. Only ordinary enemies are added: elite chances per
  // room stay, and an ordinary enemy pays less, so a floor's total grows only slightly.
  IS.ENEMY_DENSITY = {
    packMult: 1.6,         // room packs at the start of a floor
    packPerFloor: 0.25,    // extra enemies per room for every floor after the first
    waveMult: 1.4,         // siege waves and convoy ambushes
    raidExtra: 1,          // extra tanks in a raid on the Eagle
    reinforceLimit: 34,    // altars and forges stop sending enemies at this number
    patrolLimit: 36,
    bossSummonLimit: 24,   // a boss calls helpers only below this number
    normalReward: 0.6      // experience, gold and drop chance of an ordinary enemy
  };

  // Strong moments (specs/quick-joy/), real seconds
  IS.MOMENTS = {
    stopTime: 0.06,   // an elite dies: the game stands still
    stopWait: 0.5,    // and not more often than this
    slowTime: 0.5,    // a boss dies: slow motion
    slowScale: 0.25,
    shakePx: 5,       // the farthest the picture moves
    rowTime: 3,       // kills less than this apart are a row
    rowOrbs: { 5: 'heal', 10: 'mana', 15: 'frost_seal' }
  };

  // The view to the goal at the start of a floor (specs/living-floors/), seconds
  IS.GOAL_VIEW = { wait: 0.2, go: 0.75, stay: 0.75, back: 0.55 };

  // The entrance of a boss (specs/epic-bosses/, scenario 2, js/entrance.js), seconds: the camera goes, `roll` is
  // the time from there to the blow, `stay` holds the camera, then it comes back
  IS.BOSS_VIEW = { wait: 0, go: 0.35, stay: 1.2, back: 0.4, roll: 0.75, way: 84 };

  // A floor waits for the first move of the player: there is time to read (tests of the fight switch it off)
  IS.FLOOR_START = { waits: true, keys: ['Space', 'KeyF', 'KeyQ', 'KeyE', 'KeyR', 'KeyV', 'KeyZ', 'KeyX', 'Digit1', 'Digit2', 'Digit3', 'Digit4'] };

  // Pace of a floor (specs/quick-joy/): no empty time, no long wait for a reward
  IS.QUICK = {
    near: 620,          // an enemy closer than this makes it a fight
    emptyDelay: 0.7,    // seconds without a living enemy before a group comes; for a new player longer
    emptyDelayNew: 0.9,
    group: 3,           // tanks in the first group of a floor; on the first floors of a new player 2, then 3
    groupMax: 6,        // every next group is one tank larger, so the task cannot wait forever
    roadDelay: 2,       // seconds without an enemy near, then the nearest living ones come
    groupFrom: 470,     // how far from the player on the way to the goal it appears
    waveFrom: 620,      // a siege wave starts this far from the Eagle, not at the northern gate
    wavePause: 4,       // between waves of a siege; with building open there is time to build
    wavePauseBuild: 8.5,
    calmCart: 2,        // speed of the convoy while nobody is near
    rewardWait: 12,     // seconds of fight without a reward, then the next kill gives one
    powers: ['censer', 'frost_seal', 'reliquary']
  };

  // How strong an enemy looks. Depends on the floor only, so nothing is saved.
  // kit: painted armour (0 = none), glow: colour of the outline or null,
  // size: growth of the picture (the hitbox stays).
  var CIRCLE_RANK_COLOR = '#f4e7b2';
  var RANK_COLORS = ['#c9ced6', '#c9ced6', '#ffb24a', '#ff5a2e', '#ff2d55'];
  // New circle: floor 1 of the next one goes on where floor 10 left off. Items, gold and prices
  // follow the strength; enemies have their own growth, in shares of floor 10 of the first circle.
  IS.CIRCLE = {
    levels: 10,
    hp: 1.35, hpGrowth: 1.2,
    boss: 1.44, bossGrowth: 1.2,
    dmg: 1.7, bossDmg: 1.2, dmgGrowth: 1.12,
    raisePrice: 350
  };
  IS.powerLevel = function (floor, circle) {
    return Math.max(1, floor || 1) + (Math.max(1, circle || 1) - 1) * IS.CIRCLE.levels;
  };

  // The Eagle and the raids on him (specs/eagle-matters/). Shares are of his whole HP.
  IS.EAGLE_RULES = {
    perSecond: { easy: 0.028, normal: 0.038, hard: 0.045 }, // all ordinary enemies together: there is time to come back
    boss: 2,          // a boss takes this many times more
    raid: { easy: 0.34, normal: 0.4, hard: 0.44 }, // one raid takes no more, then it hunts the player
    lesson: 0.1,      // the only raid of floor 1
    first: 18,        // seconds before the first raid of a floor
    pause: 22,        // and between the end of one and the next
    warn: 5,          // from the horn to the breach
    far: 530,         // the breach is not nearer to him
    self: 0.05,       // auras and sets repair no more of him on one floor
    repair: 0.25,     // one repair in the forge
    whole: 0.1,       // lost no more on a floor: he is whole, and there is a find for it
    cracked: 0.67,    // below these shares his picture changes
    broken: 0.34,
    // The sly raid (specs/sly-raid/): a decoy holds the player, thieves go to the Eagle from the other side. Seconds and px
    sly: {
      power: 7,                               // of the floor, from which they come
      near: 700,                              // a player so near to the Eagle cannot be lured away from him
      second: 3,                              // the second wall falls so long after the first: while the decoy is still on its way
      dust: 1,                                // and the thieves come out so much later
      shown: 3,                               // the arrow points at the second breach
      hold: 12,                               // the decoy goes on so long after the meeting
      meets: 430, away: 650, home: 500,       // it has met him; he has left it; he is with the Eagle already
      back: 220, keep: 290,                   // it backs off from the nearer one and comes up to the farther one
      slow: 0.85,                             // and backs off no faster than this share of the speed of the tank
      thieves: { easy: 1, normal: 2, hard: 2 }, most: 3,
      heard: 420                              // the noise of the second wall is never farther away
    }
  };

  // «Маяк» (specs/beacon-light): the lamps in the floor stand where the repair of the tank ends
  IS.BEACON = {
    reach: 190,
    tank: 4,   // HP a second for each level
    eagle: 3,
    lamps: [0, 8, 12, 16, 24] // by level
  };

  IS.enemyRank = function (floor, circle) {
    var f = Math.max(1, floor || 1);
    var abyss = f > IS.CAMPAIGN_FLOORS;
    var step = Math.min(5, Math.ceil(f / 2));
    return {
      kit: circle > 1 ? 5 : (step >= 2 ? step : 0),
      glow: abyss ? '#b45cff' : circle > 1 ? CIRCLE_RANK_COLOR : (f % 2 === 0 ? RANK_COLORS[step - 1] : null),
      size: 1 + (circle > 1 ? 0.18 : Math.min(0.18, (f - 1) * 0.02))
    };
  };

  // Risk-of-Rain / ARPG Proc Coefficients: slow heavy weapons proc on-hit effects at 100%,
  // while rapid/pellet weapons scale down so Gatling/Flamer never break chain/leech/freeze balance!
  IS.WEAPON_PROC_COEFF = {
    heavy: 1.0,
    rail: 1.0,
    plasma: 0.90,
    frost: 0.85,
    acid: 0.82,
    drill: 0.80,
    harpoon: 1.0,
    mortar: 1.0,
    ball: 0.70,
    disc: 0.60,
    shard: 0.60,
    rockets: 0.60,
    orb: 0.40,
    beam: 0.24,
    standard: 0.80,
    lightning: 0.72,
    twin: 0.52,
    shotgun: 0.36,
    flame: 0.34,
    gatling: 0.30
  };

  IS.CREW_RANKS = [say('Новобранец'), say('Ефрейтор'), say('Сержант'), say('Ветеран'), say('Гвардеец'), say('Офицер'), say('Легенда')];

  // What each role of the crew does; it is the same in every tank
  IS.CREW_ROSTER = [
    {
      id: 'commander',
      role: say('Командир'),
      skilled: say('Опытный командир'), // from a cage
      accentColor: '#ffd85e',
      passiveDesc: say('Больше опыта и золота'),
      perks: {
        tier1: {
          reqLevel: 2,
          options: [
            { id: 'eagle_eye', name: say('Зоркий глаз'), desc: say('Криты чаще') },
            { id: 'siege_tactician', name: say('Тактик осады'), desc: say('Крушит боссов и кристаллы') }
          ]
        },
        tier2: {
          reqLevel: 4,
          options: [
            { id: 'eagle_blessing', name: say('Клятва Орла'), desc: say('Орёл крепче и чинится сам') },
            { id: 'treasure_hunter', name: say('Охотник за реликвиями'), desc: say('Чаще попадаются редкие вещи') }
          ]
        }
      }
    },
    {
      id: 'driver',
      role: say('Механик-водитель'),
      skilled: say('Опытный механик-водитель'),
      accentColor: '#ff8a3d',
      passiveDesc: say('Танк быстрее и крепче'),
      perks: {
        tier1: {
          reqLevel: 2,
          options: [
            { id: 'evasion_drift', name: say('Мастер манёвра'), desc: say('Часть снарядов проходит мимо') },
            { id: 'bulldozer', name: say('Бульдозер'), desc: say('Таран сильнее, корпус сносит слабый кирпич') }
          ]
        },
        tier2: {
          reqLevel: 4,
          options: [
            { id: 'nitro_leech', name: say('Кровавый таран'), desc: say('Таран по врагу чинит танк') },
            { id: 'iron_momentum', name: say('Стальной напор'), desc: say('На ходу танк получает меньше урона') }
          ]
        }
      }
    },
    {
      id: 'gunner',
      role: say('Наводчик'),
      skilled: say('Опытный наводчик'),
      accentColor: '#ff5268',
      passiveDesc: say('Пушка бьёт сильнее, особенно критом'),
      perks: {
        tier1: {
          reqLevel: 2,
          options: [
            { id: 'ap_shells', name: say('Бронебойные'), desc: say('Снаряды пробивают больше врагов') },
            { id: 'ricochet_shot', name: say('Рикошет'), desc: say('Снаряд ещё раз отскакивает от стали') }
          ]
        },
        tier2: {
          reqLevel: 4,
          options: [
            { id: 'cluster_rounds', name: say('Осколочный заряд'), desc: say('Взрывы шире') },
            { id: 'inferno_crits', name: say('Адские криты'), desc: say('Криты поджигают врагов') }
          ]
        }
      }
    },
    {
      id: 'loader',
      role: say('Инженер-заряжающий'),
      skilled: say('Опытный инженер-заряжающий'),
      accentColor: '#6ec6ff',
      passiveDesc: say('Пушка стреляет чаще, умения сильнее'),
      perks: {
        tier1: {
          reqLevel: 2,
          options: [
            { id: 'rapid_cycle', name: say('Ускоритель циклов'), desc: say('Умения готовы раньше') },
            { id: 'soul_siphon', name: say('Поглотитель искр'), desc: say('Убийства дают энергию') }
          ]
        },
        tier2: {
          reqLevel: 4,
          options: [
            { id: 'auto_aegis', name: say('Аварийная Эгида'), desc: say('Щит включается сам, когда танк почти разбит') },
            { id: 'twin_mortar', name: say('Двойная мортира'), desc: say('Мортира Ада бьёт дважды') }
          ]
        }
      }
    }
  ];

  // The crew of each tank (specs/tank-crews/). main: who joins first; call: what they say when their order is given
  IS.CREWS = {
    paladin: {
      main: 'commander',
      // own skills, each in place of a common one
      own: {
        eagle_eye: { id: 'banner', name: say('У знамени'), desc: say('Рядом с Орлом пушка бьёт сильнее') },
        treasure_hunter: { id: 'behind_shield', name: say('Из-за щита'), desc: say('Пока цел щит, пушка стреляет чаще') }
      },
      commander: { name: say('Майор Вальтер'), call: say('Цель помечена — сосредоточить огонь!') },
      driver: { name: say('Сержант Марта'), call: say('Подлатала. Держитесь крепче!') },
      gunner: { name: say('Тихий Олаф'), call: say('Тише… Вот теперь насквозь.') },
      loader: { name: say('Дед Матвей'), call: say('Всё готово, родные. Палите!') }
    },
    pyro: {
      main: 'driver',
      // own skills, each in place of a common one
      own: {
        evasion_drift: { id: 'fire_trail', name: say('Огненный след'), desc: say('Таран оставляет за танком полосу огня') },
        iron_momentum: { id: 'hot_run', name: say('Жаркий ход'), desc: say('Чем больше врагов горит, тем быстрее танк') }
      },
      commander: { name: say('Капитан Агата'), call: say('Вот этого сожгите первым!') },
      driver: { name: say('Железный Брут'), call: say('Броня залатана — даю полный газ!') },
      gunner: { name: say('Поджигатель Юн'), call: say('Смотрите, как прожжёт!') },
      loader: { name: say('Кочегар Бо'), call: say('Топка полная. Работаем дальше.') }
    },
    techno: {
      main: 'loader',
      // own skills, each in place of a common one
      own: {
        soul_siphon: { id: 'common_circuit', name: say('Общая цепь'), desc: say('Попадания турели дают энергию') },
        twin_mortar: { id: 'double_current', name: say('Двойной ток'), desc: say('После умения турель стреляет чаще') }
      },
      commander: { name: say('Профессор Ирма'), call: say('Слабое место найдено. Бейте туда!') },
      driver: { name: say('Монтёр Лука'), call: say('Починил! Стало даже лучше, чем было!') },
      gunner: { name: say('Радистка Зоя'), call: say('Слышу их. Бью сквозь сталь!') },
      loader: { name: say('Электрик Грим'), call: say('Реактор на максимум — все системы готовы!') }
    },
    cryo_sniper: {
      main: 'gunner',
      // own skills, each in place of a common one
      own: {
        ricochet_shot: { id: 'first_shot', name: say('Первый выстрел'), desc: say('Целого врага пушка бьёт сильнее') },
        cluster_rounds: { id: 'hold_breath', name: say('Задержать дыхание'), desc: say('Заряд копится быстрее, если враг далеко') }
      },
      commander: { name: say('Шкипер Норд'), call: say('Вижу крупного зверя. Бейте его!') },
      driver: { name: say('Каюр Айна'), call: say('Залатала на ходу. Понеслись!') },
      gunner: { name: say('Снайпер Кассия'), call: say('Сквозной выстрел — чисто в цель!') },
      loader: { name: say('Медведь Густав'), call: say('Всё прогрел. Можно работать.') }
    }
  };

  // When each of the four joins: the floor, and the lesson that opens it for a new player
  IS.CREW_PLACES = [{ floor: 2, lesson: 'crew' }, { floor: 3, lesson: 'driver' }, { floor: 5, lesson: 'gunner' }, { floor: 7, lesson: 'loader' }];

  // How strong the own skills of the main ones are. Shares, so they grow with the tank
  IS.CREW_PERKS = {
    banner: { gun: 1.2 },
    behind_shield: { rate: 1.35 },
    fire_trail: { gap: 28, radius: 24, time: 2.4, share: 0.7 }, // share: of the burning that a shell gives
    hot_run: { step: 0.04, most: 5 }, // speed for each burning enemy, and how many count
    common_circuit: { energy: 0.012, gap: 0.3 }, // a part of all energy, not more often than that
    double_current: { time: 4, rate: 1.8 },
    first_shot: { gun: 1.5 },
    hold_breath: { far: 300, rate: 1.6 }
  };

  // What a skill of the gunner is on a cannon where the usual one would do nothing. The id in the save stays,
  // so the skill follows the cannon and nothing is chosen anew
  // Адские криты where the cannon burns by itself: a blast on an enemy that is on fire, not oftener than once in gap seconds
  var burst = { name: say('Адские криты'), desc: say('Крит по горящему врагу вызывает взрыв'), radius: 62, share: 0.5, gap: 0.8 };
  IS.GUN_PERKS = {
    mortar: {
      ricochet_shot: { art: 'bomb_hop', name: say('Отскок'), desc: say('Бомба подпрыгивает и взрывается ещё раз'), far: 74, time: 0.34, share: 0.45, splash: 0.85 },
      ap_shells: { art: 'down_hatch', name: say('Точно в люк'), desc: say('Прямое попадание бьёт сильнее'), gun: 1.8 },
      inferno_crits: burst
    },
    flame: { inferno_crits: burst, ap_shells: { name: say('Бронебойные'), desc: say('Огонь плавит броню врагов'), armor: 0.5, time: 1.5 } },
    rockets: { inferno_crits: burst },
    drill: { ap_shells: { name: say('Бронебойные'), desc: say('Бур проходит насквозь и летит дальше'), share: 0.6, life: 0.7 } },
    shard: { ap_shells: { name: say('Бронебойные'), desc: say('Осколки летят сквозь врагов'), pierce: 2 } },
    disc: {
      ap_shells: { art: 'disc_fury', name: say('Раскрутка'), desc: say('С каждым врагом диск бьёт сильнее'), grow: 0.2, most: 2, size: 0.35 },
      ricochet_shot: { art: 'disc_orbit', name: say('Последний круг'), desc: say('Вернувшись, диск облетает танк'), far: 68, time: 0.6, share: 0.6 }
    },
    ball: {
      ap_shells: { art: 'ball_big', name: say('Большое ядро'), desc: say('Ядро крупнее и задевает больше врагов'), size: 1.5, most: 16.5 },
      ricochet_shot: { art: 'ball_aim', name: say('Верный отскок'), desc: say('От стены ядро летит прямо во врага'), sight: 380 }
    },
    orb: { ap_shells: { art: 'orb_storm', name: say('Большая гроза'), desc: say('Шар достаёт дальше и бьёт больше врагов'), most: 6, reach: 130 } },
    beam: { ricochet_shot: { name: say('Рикошет'), desc: say('Луч отражается от стен'), share: 0.7, reach: 0.7 } }
  };
  IS.gunPerk = function (opt, style) {
    var own = opt && IS.GUN_PERKS[style] && IS.GUN_PERKS[style][opt.id];
    return own ? { id: opt.id, art: own.art || opt.id, name: own.name, desc: own.desc } : opt;
  };

  // A skill by its id, also one from a saved run that the main one no longer offers
  IS.crewPerk = function (roleId, tier, id) {
    var lists = IS.TANK_CLASSES.map(function (c) { return IS.crewOf(c.id); }).concat([IS.CREW_ROSTER]);
    for (var i = 0; i < lists.length; i++) {
      var man = lists[i].find(function (m) { return m.id === roleId; });
      var perk = man.perks[tier].options.find(function (o) { return o.id === id; });
      if (perk) return perk;
    }
    return null;
  };

  // The four people of a tank in the order they join: the main one, then the rest as in the roster
  var crews = {};
  IS.crewOf = function (classId) {
    var own = IS.CREWS[classId];
    return crews[classId] || (crews[classId] = IS.CREW_ROSTER.map(function (role) {
      var man = Object.assign({ classId: classId }, role, own[role.id]);
      if (role.id === own.main) man.perks = ['tier1', 'tier2'].reduce(function (all, tier) {
        all[tier] = { reqLevel: role.perks[tier].reqLevel, options: role.perks[tier].options.map(function (o) { return own.own[o.id] || o; }) };
        return all;
      }, {});
      return man;
    }).sort(function (a, b) { return (b.id === own.main) - (a.id === own.main); }));
  };

  IS.LEVEL_TALENTS = [
    {
      id: 'multishot',
      name: say('Дополнительный ствол'),
      icon: '🔫',
      maxStacks: 3,
      desc: say('Ещё один снаряд за выстрел, но каждый слабее')
    },
    {
      id: 'drone',
      name: say('Боевой дрон'),
      icon: '🛸',
      maxStacks: 3,
      desc: say('Дрон летает рядом и сам стреляет по врагам')
    },
    {
      id: 'fire_aura',
      name: say('Инфернальная аура'),
      icon: '🔥',
      maxStacks: 3,
      desc: say('Огненное кольцо жжёт врагов рядом с танком')
    },
    {
      id: 'explosive_shells',
      name: say('Фугасные боеголовки'),
      icon: '💥',
      maxStacks: 4,
      desc: say('Взрывы шире и сильнее')
    },
    {
      id: 'chain_arc',
      name: say('Штормовые разряды'),
      icon: '⚡',
      maxStacks: 3,
      desc: say('Молния от выстрела перескакивает на врагов рядом')
    },
    {
      id: 'auto_mortar',
      name: say('Авто-мортира'),
      icon: '☄️',
      maxStacks: 3,
      desc: say('Мортира сама бьёт по врагам')
    },
    {
      id: 'wallbreaker',
      name: say('Стенолом'),
      icon: '🧱',
      maxStacks: 3,
      desc: say('Снаряды пробивают врагов и рушат кирпич с одного выстрела')
    },
    {
      id: 'overdrive',
      name: say('Овердрайв затвора'),
      icon: '⚙️',
      maxStacks: 4,
      desc: say('Пушка стреляет чаще, танк быстрее, умения готовы раньше')
    },
    {
      id: 'ricochet_storm',
      name: say('Рикошетный шторм'),
      icon: '🎯',
      maxStacks: 3,
      desc: say('Снаряды отскакивают от стен, криты чаще и сильнее')
    },
    {
      id: 'vampiric_citadel',
      name: say('Кровавый бастион'),
      icon: '🛡️',
      maxStacks: 4,
      desc: say('Танк крепче, попадания чинят его. Орёл чинится сразу')
    }
  ];

  // What each tank does in its own way (specs/class-ways/, Scenario 2). It works with all its cannons.
  // Strength is a share of the tank's own damage or HP, so it grows with the tank.
  // step: what each step of a card of the tank adds to the damage of its cannon
  IS.WAYS = {
    // A shield after a ram; reach: so close to the Eagle it covers him too
    paladin: { color: '#ffd24d', dark: '#3b2a0c', step: 0.15, time: 2.6, share: 0.22, eagle: 0.08, reach: 230 },
    // fire: share of the cannon's damage a second; reach: the gap between two tanks that fire jumps over
    pyro: { color: '#ff7a33', dark: '#3d180b', step: 0.12, fire: 0.12, time: 3.2, every: 0.35, reach: 46, fade: 0.8 },
    // A turret on tracks: gap to the tank, seconds between shots on the move and dug in, until a new one is built
    techno: { color: '#a98bff', dark: '#221a3d', step: 0.095, gap: 46, damage: 0.24, moving: 0.62, dug: 0.32, settle: 0.45, hp: 80, hpShare: 4, again: 8 },
    // Seconds of standing for a charged shot; power: how many seconds of fire it is worth
    cryo_sniper: { color: '#7fe6ff', dark: '#0f2c36', step: 0.085, time: 2, power: 0.8 }
  };

  // Growth from floor 1 to floor 10 without a stop (specs/living-floors/, Scenario 3): about 1.5 levels a floor
  IS.GROWTH = {
    first: 205, power: 2.4, // experience for a new level
    steep: 17, steepBy: 1.44, // after floor 10 levels are as rare as they were
    price: 2.2, step: 3.1, // an upgrade of the tank: from baseCost and costStep
    lateFloor: 6, lateGold: 1.25
  };
  IS.xpForLevel = function (level) {
    var G = IS.GROWTH;
    return Math.round(G.first * Math.pow((Math.min(level, G.steep) + 1) / 2, G.power) * Math.pow(G.steepBy, Math.max(0, level - G.steep)));
  };

  // Cards of a new level that belong to one tank (specs/class-ways/, Scenario 3). from: the first floor they come on.
  // The one with a single step is the finale: from its floor on it comes first, until it is taken.
  IS.CLASS_TALENTS = [
    { id: 'pal_plow', classId: 'paladin', from: 1, maxStacks: 2, name: say('Широкий отвал'), desc: say('Таран расталкивает врагов по сторонам') },
    { id: 'pal_far', classId: 'paladin', from: 1, maxStacks: 2, name: say('Дальний заслон'), desc: say('Щит после тарана закрывает Орла, где бы вы ни были') },
    { id: 'pal_mirror', classId: 'paladin', from: 4, maxStacks: 2, name: say('Отражение'), desc: say('Снаряды отскакивают от щита в тех, кто стрелял') },
    { id: 'pal_through', classId: 'paladin', from: 4, maxStacks: 2, name: say('Напролом'), desc: say('Таран, убивший врага, сразу готов снова') },
    { id: 'pal_sky', classId: 'paladin', from: 7, maxStacks: 1, name: say('Небесный таран'), desc: say('Таран кончается вспышкой и оглушает всех вокруг') },
    { id: 'pyro_sparks', classId: 'pyro', from: 1, maxStacks: 2, name: say('Искры'), desc: say('Огонь перелетает дальше и даже через стены') },
    { id: 'pyro_ground', classId: 'pyro', from: 1, maxStacks: 2, name: say('Горячая земля'), desc: say('Там, куда попал снаряд, ещё горит земля') },
    { id: 'pyro_panic', classId: 'pyro', from: 4, maxStacks: 2, name: say('Паника'), desc: say('Горящие враги на миг перестают стрелять') },
    { id: 'pyro_embers', classId: 'pyro', from: 4, maxStacks: 2, name: say('Угли'), desc: say('Сгоревший враг оставляет угли, и они жгут других') },
    { id: 'pyro_wave', classId: 'pyro', from: 7, maxStacks: 1, name: say('Огненный вал'), desc: say('Когда горит целая толпа, по полю идёт волна огня') },
    { id: 'eng_pair', classId: 'techno', from: 1, maxStacks: 2, name: say('Напарник'), desc: say('За танком едет вторая турель') },
    { id: 'eng_arm', classId: 'techno', from: 1, maxStacks: 2, name: say('Ремонтный рукав'), desc: say('Окопавшиеся турели чинят танк рядом с собой') },
    { id: 'eng_wire', classId: 'techno', from: 4, maxStacks: 2, name: say('Проводка'), desc: say('Ток между танком и турелями бьёт тех, кто его пересёк') },
    { id: 'eng_bait', classId: 'techno', from: 4, maxStacks: 2, name: say('Приманка'), desc: say('Враги целятся в турели, а сломанная взрывается') },
    { id: 'eng_salvo', classId: 'techno', from: 7, maxStacks: 1, name: say('Общий залп'), desc: say('Турели стреляют из вашей пушки вместе с вами') },
    { id: 'ice_head', classId: 'cryo_sniper', from: 1, maxStacks: 2, name: say('Холодная голова'), desc: say('Если чуть отъехать, заряд не пропадёт') },
    { id: 'ice_shards', classId: 'cryo_sniper', from: 1, maxStacks: 2, name: say('Осколки'), desc: say('Заряженный выстрел разлетается ледяными осколками') },
    { id: 'ice_cold', classId: 'cryo_sniper', from: 4, maxStacks: 2, name: say('Стужа'), desc: say('Пока вы стоите, враги рядом замерзают') },
    { id: 'ice_ready', classId: 'cryo_sniper', from: 4, maxStacks: 2, name: say('Наготове'), desc: say('Убьёте заряженным выстрелом, и следующий уже готов') },
    { id: 'ice_wall', classId: 'cryo_sniper', from: 7, maxStacks: 1, name: say('Сквозь стены'), desc: say('Заряженный выстрел проходит сквозь стены') }
  ];
  // What a card does when it is taken once and twice. Strength is a share of the cannon's, as in IS.WAYS.
  IS.CLASS_CARDS = {
    pal_plow: { reach: [30, 52], speed: [330, 470], stun: [0.4, 0.8] },
    pal_far: { eagle: [1, 1.7] },
    pal_mirror: { power: [1.8, 3], wear: [0.5, 0.3] }, // wear: how much of the shell the shield still takes
    pal_through: { ready: [1, 1], energy: [0, 1] },
    pal_sky: { reach: [175], stun: [1.6] },
    pyro_sparks: { reach: [34, 70] },
    pyro_ground: { radius: [26, 36], time: [1.6, 2.6], share: [0.5, 0.7] },
    pyro_panic: { time: [1, 1.8] },
    pyro_embers: { radius: [40, 54], time: [2.5, 4], share: [0.6, 0.8] },
    pyro_wave: { crowd: [5], again: [12], speed: [560], reach: [720], share: [1.6] },
    eng_pair: { share: [0.5, 1] },
    eng_arm: { heal: [0.02, 0.035], reach: [130, 130] },
    eng_wire: { share: [0.3, 0.5], reach: [340, 340] },
    eng_bait: { reach: [250, 360], share: [1.2, 2], radius: [90, 115] },
    eng_salvo: { share: [0.32] },
    ice_head: { time: [0.6, 1.2] },
    ice_shards: { bits: [5, 7], share: [0.14, 0.17] },
    ice_cold: { reach: [120, 165], time: [1.3, 0.9], stun: [1, 1.4] },
    ice_ready: { power: [1, 1.4] },
    ice_wall: { reach: [620] }
  };

  // gun: a share of the cannon's damage, so that a boss falls in about the same time with every tank
  IS.TANK_CLASSES = [
    {
      id: 'paladin',
      name: say('Паладин Святилища'),
      short: say('Паладин'),
      icon: '🛡️',
      cost: 0,
      weaponStyle: 'standard',
      nativeStyles: ['standard', 'twin', 'shotgun', 'disc', 'ball'],
      weaponName: say.later('Освящённая 75-мм пушка'),
      starterSkill: 'fan',
      role: say('Таранит и прикрывает Орла щитом'),
      bonuses: { maxHp: 50, eagleMaxHp: 100, armor: 3, gun: 1.05 }
    },
    {
      id: 'pyro',
      name: say('Пиромант Осады'),
      short: say('Пиромант'),
      icon: '🔥',
      cost: 220,
      weaponStyle: 'flame',
      nativeStyles: ['flame', 'heavy', 'acid', 'rockets', 'mortar'],
      weaponName: say.later('Осадный огнемёт'),
      starterSkill: 'mortar',
      role: say('Огонь бежит от врага к врагу'),
      bonuses: { splash: 22, fireDamagePct: 15 } // fireDamagePct: only while the cannon ignites targets
    },
    {
      id: 'techno',
      name: say('Штормовой Инженер'),
      short: say('Инженер'),
      icon: '⚡',
      cost: 480,
      weaponStyle: 'plasma',
      nativeStyles: ['plasma', 'gatling', 'lightning', 'beam', 'orb'],
      weaponName: say.later('Разрядник Теслы'),
      starterSkill: 'turret',
      role: say('Турель едет следом и окапывается'),
      bonuses: { maxTurrets: 1, cooldownReduction: 0.15, maxEnergy: 25 }
    },
    {
      id: 'cryo_sniper',
      name: say('Ледяной Снайпер'),
      short: say('Снайпер'),
      icon: '❄️',
      cost: 850,
      weaponStyle: 'frost',
      nativeStyles: ['frost', 'rail', 'drill', 'shard', 'harpoon'],
      weaponName: say.later('Крио-копьё Забвения'),
      starterSkill: 'nova',
      role: say('Стоя копит выстрел сквозь всех'),
      bonuses: { critChance: 15, pierce: 1, moveSpeed: 14, gun: 0.83 }
    }
  ];

  // Class cannons (specs/class-ways/): every style belongs to exactly one class, and a tank finds only its own.
  // Foreign ones may still be on tanks of older saves.
  IS.TEMPER_DMG_PCT = 7; // base damage per tempering level (used by both the stats and the UI text)
  IS.GUN_POWER = 1.13; // in place of the bonus of an own cannon: the tank is as strong as it was with it
  IS.FAN_HITS = 0.75; // so many pellets of a wide fan hit an enemy at the usual distance
  IS.FIRST_KIND_FLOORS = 2; // so many floors give only the kind of cannon the tank started with
  // Cannons whose shell goes its own way (specs/class-ways/, scenario 1b).
  // hits: how many times over a shell deals its damage in a usual fight, for the strength of an item; trait: one word for the hint
  IS.GUN_WAYS = {
    disc:    { color: '#ffd9a0', radius: 9, life: 3, hits: 1.8, trait: say('Возвращается'), out: 0.6 }, // out: seconds until it turns back
    ball:    { color: '#ffb066', radius: 10, life: 2.6, hits: 1.25, trait: say('Отскакивает'), bounces: 5, grow: 1.25 },
    rockets: { color: '#ff7a33', radius: 5, life: 1.6, hits: 1, trait: say('Находит цель'), turn: 5.5, sight: 320 },
    mortar:  { color: '#ff8c33', radius: 8, life: 1, hits: 1.5, trait: say('Через стены'), near: 90, far: 430, fire: 3, burn: 0.3 },
    beam:    { color: '#9a7bff', radius: 4, life: 0.1, hits: 1.3, trait: say('Луч'), reach: 380, cold: 0.7, heat: 0.7, warm: 1.5 }, // damage grows from cold by heat in warm seconds
    orb:     { color: '#75c8ff', radius: 13, life: 3, hits: 1.7, trait: say('Бьёт вокруг'), reach: 105, gap: 0.35, share: 0.4, most: 3 },
    shard:   { color: '#a8f4ff', radius: 6, life: 1.6, hits: 1.4, trait: say('Осколки'), bits: 5, fan: 0.55, share: 0.45 },
    harpoon: { color: '#8fe9ff', radius: 5.5, life: 1.4, hits: 1.3, trait: say('Пригвождает'), speed: 430, carry: 0.42, wall: 0.7, hold: 1.4 }
  };
  IS.DRILL = { bite: 0.5, gap: 0.22, speed: 400 }; // a bite of a stuck drill as a share of its hit, seconds between bites, how fast it comes out
  IS.WEAPON_STYLE_LABELS = {
    standard: say('Штурмовая'), twin: say('Спаренная'), shotgun: say('Картечь'), flame: say('Огнемёт'), heavy: say('Гаубица'), acid: say('Кислотомёт'),
    plasma: say('Плазма'), lightning: say('Катушка'), gatling: say('Гатлинг'), frost: say('Крио-копьё'), rail: say('Рельсотрон'), drill: say('Ледяной бур'),
    disc: say('Дискомёт'), ball: say('Бомбарда'), rockets: say('Ракетница'), mortar: say('Мортира'), beam: say('Лучемёт'), orb: say('Шаровой разрядник'),
    shard: say('Осколочник'), harpoon: say('Гарпунная пушка')
  };
  IS.getWeaponClass = function (style) {
    return IS.TANK_CLASSES.find(function (c) { return c.nativeStyles.indexOf(style) !== -1; }) || null;
  };
  IS.fitsTank = function (item, classId) {
    return item.slot !== 'cannon' || IS.isNativeWeapon(classId, item.style);
  };
  IS.isNativeWeapon = function (classId, style) {
    var cls = IS.getWeaponClass(style);
    return !!cls && cls.id === classId;
  };

  // goal: what to do, the same words in the line, on the card and on a route. why: one line for the card.
  IS.FLOOR_MODES = {
    altars: { id: 'altars', goal: say('Разбейте кристаллы'), why: say('За последним выйдет босс') },
    siege: { id: 'siege', goal: say('Защитите Орла'), why: say('Босс придёт с последней волной') },
    escort: { id: 'escort', goal: say('Проводите Орла к порталу'), why: say('Он едет, пока вы рядом') },
    forges: { id: 'forges', goal: say('Захватите горны'), why: say('Встаньте в круг, и горн начнёт бить врагов') },
    hunt: { id: 'hunt', goal: say('Уничтожьте титанов'), why: say('Они охотятся по одному, босс последний') },
    rescue: { id: 'rescue', goal: say('Освободите экипаж'), why: say('Клетку открывают, когда рядом нет врагов') },
    hq: { id: 'hq', goal: say('Разбейте вражеский штаб'), why: say('Оттуда идут отряды к Орлу') },
    run: { id: 'run', goal: say('Бегите к порталу'), why: say('С юга поднимается лава') }
  };

  // Rare tasks: offered on these floors in place of one of the paths until taken, once in a run
  IS.RARE_TASKS = {
    rescue: { from: 3, to: 9 }, // only where somebody joins the crew
    hq: { from: 7, to: 9 },
    run: { from: 9, to: 9 }
  };

  // How each task plays (specs/living-floors/, scenario 2).
  // crowd: share of the usual pack in a room, guard: the same in the rooms of the task, or beside a chest.
  // pay: what an enemy of this floor pays, so that a whole floor gives as much as one with altars.
  // gold: for a wave, a barricade, a forge or a titan, times the strength of the floor. boss: what he does, under the goal.
  IS.TASKS = {
    altars: { crowd: 1, guard: 1, pay: 1.05, boss: say('Он идёт к Орлу') },
    siege: { crowd: 0, guard: 0.2, pay: 1.33, gold: 26, boss: say('Он идёт к Орлу') },
    escort: { crowd: 0.2, guard: 0.2, pay: 1.05, gold: 48, boss: say('Он перекрыл дорогу к порталу'),
      groups: [0.68, 0.8, 0.92], // the crowd stands along the road, shares of the way, all far from the start of the Eagle
      ambush: [0.3, 0.6],              // here the road is closed and an ambush waits
      bossAt: 0.84, block: 62, wall: 12 },
    forges: { crowd: 0.35, guard: 1.8, pay: 1.26, gold: 36, boss: say('Он идёт гасить горны'),
      damage: 0.3, range: 300, hp: 420, hpPower: 130 },
    hunt: { crowd: 0.35, guard: 0.35, pay: 1.8, gold: 50, boss: say('Он последний из титанов'),
      first: 3, next: 40, soon: 3 },
    rescue: { crowd: 0.3, guard: 0.3, pay: 1.3, gold: 100, boss: say('Он сторожил клетку'),
      guards: 3,                       // usual packs around the cage
      from: 80, to: 300,               // how far from the cage they stand
      away: 480,                       // how far from the start of the tank the cage is
      radius: 74, clear: 230, open: 1.6 }, // the tank stands so near, no enemy so near, for so many seconds
    hq: { crowd: 0.7, guard: 0.7, pay: 1.6, gold: 170, boss: say('Он вышел защищать штаб'),
      hp: 6,                           // of an altar of this floor
      radius: 38, bossAt: 0.5,         // the boss comes when this share of it is left
      away: 480,                       // how far from the start of the tank it is
      gun: 'soldier', gunRange: 430, gunHp: 1.8 }, // what stands in its corners shoots as this enemy
    run: { crowd: 0.8, guard: 0.8, pay: 1.4, gold: 250, xp: 900, // gold and xp lie at the portal, in place of the boss
      from: 2.5, stop: 6,              // the lava starts so many tiles south of the place of the Eagle and stops so many before the portal
      speed: 14,                       // pixels a second, the slowest tank makes 86
      far: 300, chase: 40,             // so far behind the tank it rises faster, so that it is always near
      burn: 0.05, every: 0.45,         // this share of the whole HP of the tank, so often
      sink: 0.8,                       // seconds an enemy stays on the surface
      near: 150 }                      // who is so near to the portal got away
  };

  // The headquarters of the enemy is hurt by everything that hurts an altar
  // Enemies with a name of their own: enemy.called
  IS.FOE_NAMES = {
    guard: say.later('Хранитель Реликвии'), gun: say.later('Пушка форта'), convoy: say.later('Золотой конвой'), rival: say.later('Танк-соперник'),
    hunt1: say.later('🎯 Железный Жнец'), hunt2: say.later('🎯 Багровый Палач'), hunt3: say.later('🎯 Грозовой Сталкер')
  };
  IS.HQ_ROLE = { id: 'hq', name: say('Штаб врага'), color: '#ff4a3d' };

  // desc: what the altar does now; bossDesc: what the boss gets if it is still standing
  IS.ALTAR_ROLES = {
    shield: { id: 'shield', name: say('Кристалл Щита'), icon: '🛡️', color: '#63b8ff', desc: say('прикрывает остальные кристаллы'), fell: say('Остальные остались без щита'), bossDesc: say('у босса будет щит') },
    blood:  { id: 'blood',  name: say('Кристалл Крови'), icon: '🩸', color: '#ff4268', desc: say('лечит врагов рядом'), fell: say('Враги больше не лечатся'), bossDesc: say('босс будет лечиться попаданиями') },
    wrath:  { id: 'wrath',  name: say('Кристалл Гнева'), icon: '🔥', color: '#ff852b', desc: say('чаще шлёт отряды к Орлу'), fell: say('Орла оставили в покое'), bossDesc: say('босс будет быстрее') },
    abyss:  { id: 'abyss',  name: say('Кристалл Бездны'), icon: '🌑', color: '#b56eff', desc: say('на этаже темно'), fell: say('На этаже снова светло'), bossDesc: say('босс будет бить кольцами Бездны') }
  };

  IS.BUILD_EVOLUTIONS = [
    {
      id: 'storm_net',
      name: say('⚡ Грозовая Сеть'),
      reqText: say('Дрон-спутник + Руна Шторма'),
      desc: say('Дроны бьют молниями врагов рядом с собой.')
    },
    {
      id: 'meteor_rain',
      name: say('☄️ Метеоритный Дождь'),
      reqText: say('Огненная Аура + Руна Инферно'),
      desc: say('Каждые 2.4 с на ближайшего врага падает метеор.')
    },
    {
      id: 'cryo_shatter_storm',
      name: say('❄️ Осколочный Шторм'),
      reqText: say('Сдвоенный Залп + Руна Мороза'),
      desc: say('Замедленный враг при гибели разлетается на 6 осколков.')
    },
    {
      id: 'plague_harvest',
      name: say('☣️ Чумная Жатва'),
      reqText: say('Вампир Цитадели + Руна Чумы'),
      desc: say('Кислота чинит танк и Орла и переходит с убитых на соседей.')
    }
  ];

  IS.ABYSS_MUTATIONS = [
    { id: 'split_kamikaze',    name: say('Деление Камикадзе'), word: say('Из элиты вылетают камикадзе'),  icon: '💣', desc: say('Убитая элита выпускает 2 камикадзе') },
    { id: 'vamp_elites',       name: say('Кровожадные Элиты'), word: say('Элита лечится, попадая по вам'),  icon: '🩸', desc: say('Элита лечится, попадая по вам') },
    { id: 'hyper_projectiles', name: say('Гипер-снаряды'), word: say('Снаряды врагов быстрее'),      icon: '⚡', desc: say('Снаряды врагов быстрее на 30%') },
    { id: 'explosive_death',   name: say('Посмертный Взрыв'), word: say('Убитые враги взрываются'),   icon: '🔥', desc: say('Убитые враги взрываются через 0.9 с') },
    { id: 'shielded_vanguard', name: say('Щиты Авангарда'), word: say('У всех врагов щиты'),     icon: '🛡️', desc: say('У всех врагов щит на 25% HP') },
    { id: 'double_patrol',     name: say('Двойной Штурм'), word: say('Вдвое больше налётов, больше золота'),      icon: '🚨', desc: say('Двойные налёты, волны и золото +35%') }
  ];

  // word: what a route card says about the rule, only its cost. weight: how hard it is, so the harder path gets the dearer reward. cost and gain with the numbers are in the hint over it;
  // verify_balance.js compares them with the rule.
  IS.RIFT_MODIFIERS = [
    {
      id: 'normal',
      name: say('Обычный спуск'),
      icon: '🌀',
      cost: '',
      gain: '',
      mods: { enemyHpMult: 1.0, enemyDmgMult: 1.0, eliteMult: 1.0, lootBonus: 0, goldMult: 1.0, xpMult: 1.0 }
    },
    {
      id: 'mirror_ricochet',
      weight: 1,
      name: say('Зеркальный Рикошет'),
      word: say('Снаряды рикошетят'),
      icon: '🪞',
      cost: say('Все снаряды дважды отскакивают от стали'),
      gain: say('Редкие вещи чаще, золото +25%'),
      mods: { enemyHpMult: 1.10, enemyDmgMult: 1.10, eliteMult: 1.2, lootBonus: 30, goldMult: 1.25, xpMult: 1.20, mirrorRicochet: true }
    },
    {
      id: 'glass_world',
      weight: 3,
      name: say('Стеклянный Мир'),
      word: say('Урон у всех вдвое выше'),
      icon: '💎',
      cost: say('Весь урон ×2, у врагов +15% HP'),
      gain: say('Опыт +60%, золото +50%'),
      mods: { enemyHpMult: 1.15, enemyDmgMult: 2, playerDmgMult: 2, eliteMult: 1.3, lootBonus: 20, goldMult: 1.50, xpMult: 1.60, glassWorld: true }
    },
    {
      id: 'blood_pact',
      weight: 3,
      name: say('Кровавый Договор'),
      word: say('Танк чинят только убийства'),
      icon: '🩸',
      cost: say('Ремкомплекты не работают'),
      gain: say('Убийство чинит 10% прочности, золото +40%'),
      mods: { enemyHpMult: 1.15, enemyDmgMult: 1.15, eliteMult: 1.5, lootBonus: 25, goldMult: 1.40, xpMult: 1.30, bloodPact: true }
    },
    {
      id: 'breakout',
      weight: 3,
      name: say('Прорыв из Окружения'),
      word: say('Старт в тылу врага'),
      icon: '🚨',
      cost: say('Старт у портала, урон врагов +20%'),
      gain: say('2 золотых сундука, опыт +45%'),
      mods: { enemyHpMult: 1.15, enemyDmgMult: 1.20, eliteMult: 1.6, lootBonus: 28, goldMult: 1.45, xpMult: 1.45, breakout: true, extraChests: 2 }
    },
    {
      id: 'abyss_dark',
      weight: 2,
      name: say('Затмение Бездны'),
      word: say('Темно, враги крепче'),
      icon: '🌑',
      cost: say('Темно, у врагов +20% HP'),
      gain: say('Опыт +55%'),
      mods: { enemyHpMult: 1.20, enemyDmgMult: 1.10, eliteMult: 1.3, lootBonus: 15, goldMult: 1.25, xpMult: 1.55, dark: true }
    },
    {
      id: 'iron_blitz',
      weight: 2,
      name: say('Штурмовой Блиц'),
      word: say('Враги быстрее'),
      icon: '⚡',
      cost: say('Враги быстрее на 30%, их урон +25%'),
      gain: say('2 золотых сундука, золото +60%'),
      mods: { enemyHpMult: 1.10, enemyDmgMult: 1.25, enemySpdMult: 1.30, eliteMult: 1.3, lootBonus: 18, goldMult: 1.60, xpMult: 1.15, extraChests: 2 }
    }
  ];

  // Progressive Roguelite Weapon Unlocks (permanently unlocked across runs)
  IS.WEAPON_UNLOCKS = [
    { style: 'standard', name: say('Штурмовая пушка'),       icon: '🔫', starter: true,  reqText: say('Открыто сразу') },
    { style: 'twin',     name: say('Спаренный автопулемёт'), icon: '💥', starter: true,  reqText: say('Открыто сразу') },
    { style: 'heavy',    name: say('Осадная гаубица'),       icon: '💣', starter: true,  reqText: say('Открыто сразу') },
    { style: 'shotgun',  name: say('Осадная картечница'),    icon: '💢', reqType: 'kills',  reqVal: 20, reqText: say('Убить 20 врагов') },
    { style: 'flame',    name: say('Инферно-огнемёт'),       icon: '🔥', reqType: 'bosses', reqVal: 1,  reqText: say('Победить босса') },
    { style: 'rail',     name: say('Штормовой рельсотрон'),  icon: '⇶',  reqType: 'level',  reqVal: 4,  reqText: say('Достичь 4-го уровня') },
    { style: 'plasma',   name: say('Плазмомёт Теслы'),       icon: '⚡', reqType: 'chests', reqVal: 4,  reqText: say('Открыть 4 сундука') },
    { style: 'frost',    name: say('Крио-копьё'),            icon: '❄️', reqType: 'floor',  reqVal: 2,  reqText: say('Дойти до 2-го этажа') },
    { style: 'acid',     name: say('Чумной кислотомёт'),     icon: '☣️', reqType: 'floor',  reqVal: 3,  reqText: say('Дойти до 3-го этажа') },
    { style: 'gatling',  name: say('Вулкан-Гатлинг'),        icon: '🌀', reqType: 'bosses', reqVal: 2,  reqText: say('Победить 2 боссов') },
    { style: 'lightning', name: say('Грозовая катушка'),     icon: '⚡', reqType: 'bosses', reqVal: 3,  reqText: say('Победить 3 боссов') },
    { style: 'drill',    name: say('Ледяной бур'),           icon: '❄️', reqType: 'floor', reqVal: 3,  reqText: say('Дойти до 3-го этажа') },
    { style: 'disc',     name: say('Пильный дискомёт'),      icon: '💥', reqType: 'bosses', reqVal: 4,  reqText: say('Победить 4 боссов') },
    { style: 'rockets',  name: say('Залповая ракетница'),    icon: '🔥', reqType: 'bosses', reqVal: 5,  reqText: say('Победить 5 боссов') },
    { style: 'beam',     name: say('Призменный лучемёт'),    icon: '⚡', reqType: 'bosses', reqVal: 5,  reqText: say('Победить 5 боссов') },
    { style: 'shard',    name: say('Ледяной осколочник'),    icon: '❄️', reqType: 'bosses', reqVal: 6,  reqText: say('Победить 6 боссов') },
    { style: 'ball',     name: say('Крепостная бомбарда'),   icon: '💣', reqType: 'bosses', reqVal: 7,  reqText: say('Победить 7 боссов') },
    { style: 'mortar',   name: say('Огненная мортира'),      icon: '🔥', reqType: 'bosses', reqVal: 8,  reqText: say('Победить 8 боссов') },
    { style: 'orb',      name: say('Шаровой разрядник'),     icon: '⚡', reqType: 'bosses', reqVal: 9,  reqText: say('Победить 9 боссов') },
    { style: 'harpoon',  name: say('Гарпунная пушка'),       icon: '❄️', reqType: 'bosses', reqVal: 10, reqText: say('Победить 10 боссов') }
  ];

  // 5 Mythic Weapon Evolution Recipes — normalized base DPS (~1.35x Rare + signature mechanics & 2 tactical branches!)
  // Both cannons and the result belong to one class. rapid: fires like the gatling whatever its style is
  // The boss of every second floor leaves a unique item, the others a rare one (specs/unique-looks)
  IS.bossGivesUnique = function (floor) { return floor > 1 && (floor % 2 === 1 || floor % 10 === 0); };

  IS.FUSION_RECIPES = [
    {
      id: 'armageddon_volcano',
      inputs: ['flame', 'heavy'],
      name: say('Вулкан Армагеддона'),
      icon: '☄️',
      style: 'heavy',
      desc: say('Ядра поджигают, криты ломают сталь.'),
      base: { dmg: 54, rof: 1.30, projSpeed: 430, brickPower: 4, splash: 98, burn: true, critBreaksSteel: true, knockback: 24, count: 1, spread: 0 },
      affixes: [{ key: 'damagePct', value: 24 }, { key: 'splash', value: 22 }, { key: 'critChance', value: 12 }],
      branches: [
        { id: 'cataclysm', name: say('Катаклизм'), word: say('Огромный взрыв, отбрасывает'), desc: say('Радиус взрыва 128, +18% урона, отбрасывает'), mods: { dmgMult: 1.18, splash: 128, knockback: 34 } },
        { id: 'barrage',   name: say('Шквал Магмы'), word: say('Три ядра, стреляет чаще'),      desc: say('3 ядра слабее обычных, +18% скорострельности'), mods: { dmgMult: 0.45, count: 3, spread: 0.16, rofMult: 1.18, splash: 78 } }
      ]
    },
    {
      id: 'zeus_lance',
      inputs: ['plasma', 'gatling'],
      name: say('Копьё Зевса'),
      icon: '🌩️',
      style: 'lightning',
      desc: say('Луч пробивает врагов и бьёт молнией соседних.'),
      base: { dmg: 42, rof: 1.75, projSpeed: 880, brickPower: 3, pierce: 4, chainLightning: 5, critBreaksSteel: true, count: 1, spread: 0 },
      affixes: [{ key: 'critChance', value: 14 }, { key: 'critDmg', value: 42 }, { key: 'skillPower', value: 28 }],
      branches: [
        { id: 'thunderlord', name: say('Владыка Бури'), word: say('Молния по многим целям'),  desc: say('Молния по 8 целям, +40% мощи умений'), mods: { chainLightning: 8, extraAffix: { key: 'skillPower', value: 40 } } },
        { id: 'sky_sniper',  name: say('Снайпер Небес'), word: say('Бьёт насквозь, криты сильнее'), desc: say('Пробитие 7, +16% урона, +55% урона крита'), mods: { pierce: 7, dmgMult: 1.16, extraAffix: { key: 'critDmg', value: 55 } } }
      ]
    },
    {
      id: 'blizzard_scatter',
      inputs: ['frost', 'rail'],
      name: say('Ледяной Шквал Бури'),
      icon: '❄️',
      style: 'frost',
      desc: say('Веер осколков отбрасывает, криты замораживают.'),
      base: { dmg: 10, rof: 1.55, projSpeed: 520, brickPower: 2, pierce: 2, chill: true, critFreeze: true, knockback: 24, count: 6, spread: 0.25 },
      affixes: [{ key: 'critChance', value: 14 }, { key: 'damagePct', value: 20 }, { key: 'fireRatePct', value: 12 }],
      branches: [
        { id: 'winter_storm', name: say('Вечная Зима'), word: say('Широкий веер, отбрасывает'),    desc: say('8 осколков, сильнее отбрасывает, −15% урона'), mods: { count: 8, dmgMult: 0.85, spread: 0.30, knockback: 32 } },
        { id: 'ice_needle',   name: say('Ледяная Игла'), word: say('Кучный веер, бьёт насквозь'),   desc: say('4 осколка кучно, +45% урона, пробитие 5'), mods: { count: 4, spread: 0.11, pierce: 5, dmgMult: 1.45 } }
      ]
    },
    {
      id: 'plague_shredder',
      inputs: ['flame', 'acid'],
      name: say('Чумной Шредер'),
      icon: '☣️',
      style: 'acid',
      desc: say('Быстрая стрельба кислотой, пули рикошетят.'),
      base: { dmg: 9.5, rof: 7.6, projSpeed: 590, brickPower: 2, rapid: true, acid: true, ricochet: 2, splash: 26, count: 1, spread: 0.09 },
      affixes: [{ key: 'lifesteal', value: 6 }, { key: 'fireRatePct', value: 16 }, { key: 'damagePct', value: 16 }],
      branches: [
        { id: 'ricochet_vortex', name: say('Вихрь Рикошетов'), word: say('Стреляет чаще, больше рикошетов'), desc: say('+18% скорострельности, 4 рикошета'), mods: { rofMult: 1.18, ricochet: 4 } },
        { id: 'plague_rain',     name: say('Чумной Дождь'), word: say('Большой взрыв, лечит за урон'),    desc: say('Радиус взрыва 52, +15% урона, +5% вампиризма'), mods: { splash: 52, dmgMult: 1.15, extraAffix: { key: 'lifesteal', value: 5 } } }
      ]
    },
    {
      id: 'imperial_triplex',
      inputs: ['twin', 'standard'],
      name: say('Золотой Триплекс'),
      icon: '👑',
      style: 'twin',
      desc: say('Залп из нескольких стволов: пробивает и рикошетит.'),
      base: { dmg: 12, rof: 2.35, projSpeed: 600, brickPower: 2, pierce: 1, ricochet: 1, critChance: 16, count: 3, spread: 0.11 },
      affixes: [{ key: 'damagePct', value: 22 }, { key: 'critDmg', value: 38 }, { key: 'fireRatePct', value: 12 }],
      branches: [
        { id: 'five_barrels',   name: say('Золотой Пятиствол'), word: say('Пять стволов, стреляет чаще'), desc: say('5 стволов, −32% урона каждого, +12% скорострельности'), mods: { count: 5, spread: 0.15, dmgMult: 0.68, rofMult: 1.12 } },
        { id: 'armor_arbiter',  name: say('Бронебойный Судья'), word: say('Бьёт насквозь, криты ломают сталь'),    desc: say('3 ствола, пробитие 4, +18% урона, криты ломают сталь'), mods: { count: 3, pierce: 4, critBreaksSteel: true, dmgMult: 1.18 } }
      ]
    }
  ];

  // Permanent Roguelite Citadel Base Upgrades (persist across runs + visually evolve your Sanctuary!)

  IS.BASE_UPGRADES = [
    {
      id: 'walls',
      name: say('Цитадель'),
      maxLevel: 4,
      gloryCost: [45, 95, 165, 260],
      desc: say('Орёл и стены крепче')
    },
    {
      id: 'towers',
      name: say('Башни'),
      maxLevel: 4,
      gloryCost: [55, 110, 180, 280],
      desc: say('Ставит башню у Орла'),
      more: say('Башни сами стреляют по врагам')
    },
    {
      id: 'beacon',
      name: say('Маяк'),
      maxLevel: 4,
      gloryCost: [40, 85, 150, 240],
      desc: say('Чинит Орла и ваш танк'),
      more: say('Танк чинится, пока стоит рядом с Орлом')
    },
    {
      id: 'forge',
      name: say('Кузница'),
      maxLevel: 4,
      gloryCost: [45, 95, 165, 260],
      desc: say('Дешевле в кузнице'),
      more: say('И редкие вещи там попадаются чаще')
    },
    {
      id: 'vault',
      name: say('Сейф'),
      maxLevel: 4,
      gloryCost: [40, 80, 140, 220],
      desc: say('Ещё место в сейфе'),
      more: say('И даёт немного золота в начале этажа')
    }
  ];

  IS.BUILD_BLUEPRINTS = [
    { id: 'brick',  name: say('Кирпич'),   icon: '🧱', art: 'ui_brick',    cost: 15, desc: say('Укрытие, 5 HP') },
    { id: 'steel',  name: say('Сталь'),    icon: '🛡️', art: 'ui_steel',    cost: 45, desc: say('Обычные снаряды её не пробивают') },
    { id: 'mine',   name: say('Мина'),     icon: '💣', art: 'ui_mine',     cost: 28, desc: say('Взрывается под врагом') },
    { id: 'turret', name: say('Турель'),   icon: '🗼', art: 'base_towers', cost: 85, desc: say('Стоит до конца этажа. Можно поставить 4') }
  ];

  // ==================== BOSS TROPHIES (one per boss from floor 3; each changes a rule and has a price) ====================
  IS.TROPHY_FLOOR = 3;
  // boss: only this boss offers it. The boss of floor 1 gives no trophy, so his saw is a common one.
  // good, bad: the words on a card; gain, cost: the exact rule, in the hint over it
  IS.TROPHIES = [
    { id: 'saw',      name: say('Пила'),               gain: say('Таран режет и сталь, а бьёт вдвое сильнее'),             cost: say('Таран откатывается на 40% дольше'),
      good: say('Таран режет сталь и бьёт вдвое сильнее'), bad: say('Таран перезаряжается дольше') },
    { id: 'furnace',  name: say('Печь'),               boss: 'moloch',           gain: say('Каждый 6-й выстрел добавляет снаряд мортиры'),       cost: say('Танк на 10% медленнее'),
      good: say('Иногда выстрел добавляет снаряд мортиры'), bad: say('Танк медленнее') },
    { id: 'ice',      name: say('Вечный лёд'),         boss: 'leviathan',        gain: say('Враги рядом с Орлом замедлены'),                     cost: say('Огонь танка больше не поджигает'),
      good: say('Рядом с Орлом враги медленнее'), bad: say('Ваш огонь не поджигает'), notFor: 'pyro' },
    { id: 'vat',      name: say('Чумной чан'),         boss: 'behemoth',         gain: say('Убитые враги оставляют кислотную лужу'),             cost: say('Лужа вредит и танку'),
      good: say('Убитые враги оставляют кислоту'), bad: say('Кислота вредит и вам') },
    { id: 'crown',    name: say('Железная корона'),    boss: 'iron_lord',           gain: say('Убитая элита ещё 8 с воюет за вас'),                cost: say('У элиты на 20% больше прочности'),
      good: say('Убитая элита недолго воюет за вас'), bad: say('Элита крепче') },
    { id: 'anchor',   name: say('Якорь'),              boss: 'drowned_admiral',  gain: say('После секунды на месте выстрелы на 30% сильнее'),           cost: say('На ходу выстрелы на 10% слабее'),
      good: say('Если постоять на месте, выстрелы сильнее'), bad: say('На ходу выстрелы слабее'), notFor: 'cryo_sniper' },
    { id: 'sting',    name: say('Жало'),               boss: 'dune_scorpion',    gain: say('Первый выстрел по целому врагу вдвое сильнее'),          cost: say('Скорострельность ниже на 10%'),
      good: say('Первый выстрел по врагу вдвое сильнее'), bad: say('Пушка стреляет реже') },
    { id: 'coil',     name: say('Катушка'),            boss: 'archon_tesla',     gain: say('Построенные стены бьют врагов током'),         cost: say('Стройка дороже на 30%'),
      good: say('Ваши стены бьют врагов током'), bad: say('Стройка дороже') },
    { id: 'vow',      name: say('Обет'),               boss: 'crimson_cardinal', gain: say('Ремкомплект чинит и Орла'),                          cost: say('На один ремкомплект меньше'),
      good: say('Ремкомплект чинит и Орла'), bad: say('Ремкомплектов меньше') },
    { id: 'flywheel', name: say('Маховик'),            boss: 'gear_juggernaut',  gain: say('Каждое убийство: +2% скорострельности, до 30%'),     cost: say('Одно попадание по танку сбрасывает всё'),
      good: say('С каждым убийством пушка стреляет чаще'), bad: say('Попадание по танку сбрасывает всё') },
    { id: 'powder',   name: say('Пороховой погреб'),   gain: say('Убитый враг взрывается и поджигает соседей'),        cost: say('Танк получает на 10% больше урона'),
      good: say('Убитый враг взрывается и жжёт соседей'), bad: say('Урон по танку выше') },
    { id: 'sapper',   name: say('Сапёрная сумка'),     gain: say('Таран оставляет за собой мину'),                     cost: say('Таран тратит на 40% больше энергии'),
      good: say('Таран оставляет мину'), bad: say('Таран тратит больше энергии') },
    { id: 'stern',    name: say('Кормовое орудие'),    gain: say('Каждый выстрел летит ещё и назад'),                       cost: say('Вперёд снаряды на 10% слабее'),
      good: say('Каждый выстрел летит ещё и назад'), bad: say('Выстрел вперёд слабее') },
    { id: 'rime',     name: say('Иней'),               gain: say('Крит замедляет врага'),                              cost: say('Урон крита ниже на 20%'),
      good: say('Крит замедляет врага'), bad: say('Крит слабее') },
    { id: 'horn',     name: say('Охотничий рог'),      gain: say('За убитую элиту: ремкомплект'),                      cost: say('За обычных врагов ремкомплекта нет'),
      good: say('За убитую элиту даётся ремкомплект'), bad: say('С обычных врагов ремкомплектов нет') },
    { id: 'ransom',   name: say('Откуп'),              gain: say('Треть урона по танку оплачивает золото'),             cost: say('Единица урона стоит 1 золото'),
      good: say('Золото оплачивает треть урона по танку'), bad: say('Золото тает в бою') },
    { id: 'brink',    name: say('Последний рубеж'),    gain: say('Прочность ниже трети: выстрелы на 40% сильнее'),     cost: say('Ремкомплект чинит на треть меньше'),
      good: say('Подбитый танк стреляет сильнее'), bad: say('Ремкомплект чинит меньше') },
    { id: 'sentry',   name: say('Ледовый караул'),     gain: say('Снаряды турелей замедляют врагов'),                  cost: say('Урон турелей ниже на 20%'),
      good: say('Турели замедляют врагов'), bad: say('Турели бьют слабее') },
    { id: 'mirror',   name: say('Осколок зеркала'),    gain: say('Отбитые щитом снаряды взрываются'),                  cost: say('Щит откатывается на 30% дольше'),
      good: say('Отбитые щитом снаряды взрываются'), bad: say('Щит перезаряжается дольше') },
    { id: 'leash',    name: say('Цепь Орла'),          gain: say('Рядом с Орлом умения откатываются в 1,5 раза быстрее'), cost: say('Вдали от Орла: на 15% медленнее'),
      good: say('Возле Орла умения перезаряжаются быстрее'), bad: say('Вдали от Орла медленнее') },
    // Opened by contracts: they join from the next run and never in the Daily Run
    { id: 'pump',     contract: true, name: say('Кровавый насос'),        gain: say('Каждое убийство чинит 2% прочности'),             cost: say('Прочность танка ниже на 15%'),
      good: say('Каждое убийство чинит танк'), bad: say('Прочность танка ниже') },
    { id: 'core',     contract: true, name: say('Бронебойный сердечник'), gain: say('Снаряды пробивают ещё двух врагов'),              cost: say('Выстрелы на 12% слабее'),
      good: say('Снаряды пробивают врагов насквозь'), bad: say('Выстрелы слабее') },
    { id: 'rod',      contract: true, name: say('Громоотвод'),            gain: say('Каждый 5-й выстрел бьёт током трёх врагов'),      cost: say('Запас энергии меньше на 25%'),
      good: say('Иногда выстрел бьёт врагов током'), bad: say('Запас энергии меньше') },
    { id: 'clock',    contract: true, name: say('Часовой механизм'),      gain: say('После умения пушка 3 с стреляет на 35% чаще'),         cost: say('Умения тратят на 25% больше энергии'),
      good: say('После умения пушка стреляет чаще'), bad: say('Умения тратят больше энергии') },
    { id: 'surge',    contract: true, name: say('Разгон'),                gain: say('После тарана следующий выстрел втрое сильнее'),   cost: say('Сам таран бьёт вдвое слабее'),
      good: say('После тарана выстрел втрое сильнее'), bad: say('Сам таран слабее') },
    { id: 'purse',    contract: true, name: say('Казна'),                 gain: say('За каждые 100 золота +2% урона, до 30%'),         cost: say('В кузнице всё дороже на 25%'),
      good: say('Чем больше золота, тем сильнее выстрелы'), bad: say('В кузнице всё дороже') },
    { id: 'notches',  contract: true, webp: true, name: say('Зарубки на стволе'),     gain: say('Каждый 10-й убитый враг перезаряжает все умения'), cost: say('Сами умения откатываются на 25% дольше'),
      good: say('Каждый десятый враг перезаряжает умения'), bad: say('Сами умения перезаряжаются дольше') },
    { id: 'feather',  contract: true, webp: true, name: say('Перо Орла'),             gain: say('Пока Орёл цел, выстрелы на 15% сильнее'),         cost: say('Если Орёл повреждён, выстрелы на 10% слабее'),
      good: say('Пока Орёл цел, выстрелы сильнее'), bad: say('Если Орёл повреждён, выстрелы слабее') },
    { id: 'bottom',   contract: true, webp: true, name: say('Двойное дно'),           gain: say('В каждом сундуке по две вещи'),                   cost: say('Обычные враги вещей не роняют'),
      good: say('В каждом сундуке по две вещи'), bad: say('Обычные враги вещей не роняют') },
    { id: 'seal',     contract: true, webp: true, name: say('Пломба'),                gain: say('Каждый этаж без покупок в кузнице: +5% урона, до 30%'), cost: say('Любая покупка в кузнице срывает пломбу'),
      good: say('Не покупаете в кузнице: выстрелы сильнее'), bad: say('Любая покупка срывает пломбу') },
    { id: 'smoke',    contract: true, webp: true, name: say('Дымовая шашка'),         gain: say('Таран оставляет дым, и враги 3 с целят в него'),  cost: say('Таран откатывается на 30% дольше'),
      good: say('Таран оставляет дым, враги теряют вас'), bad: say('Таран перезаряжается дольше') }
  ];
  // What two trophies give only together
  IS.TROPHY_PAIRS = [
    { ids: ['vat', 'ice'],       text: say('замедленному врагу лужа вредит вдвое') },
    { ids: ['vat', 'rime'],      text: say('замедленному врагу лужа вредит вдвое') },
    { ids: ['vat', 'sentry'],    text: say('замедленному врагу лужа вредит вдвое') },
    { ids: ['vat', 'powder'],    text: say('лужа горит') },
    { ids: ['vat', 'coil'],      text: say('ток из лужи бьёт ещё двух врагов') },
    { ids: ['mirror', 'powder'], text: say('отбитые снаряды поджигают') },
    { ids: ['crown', 'powder'],  text: say('союзная элита в конце взрывается') },
    { ids: ['saw', 'sapper'],    text: say('таран оставляет вторую мину в конце') }
  ];
  IS.trophy = function (id) {
    return IS.TROPHIES.find(function (t) { return t.id === id; }) || null;
  };
  // ==================== CONTRACTS ====================
  // Goals between runs; the conditions are in contracts.js under the same id. They open variety,
  // never strength. The order is from easy to hard: it decides which goals a new player sees.
  // n: how much is needed. mode: 'sum' over all runs, 'max' the best run, 'run' within one run,
  // 'each' once with every tank, over all runs.
  // hint: a hidden contract shows this instead of its text until it is finished.
  IS.CONTRACTS = [
    { id: 'dry',     n: 1,   mode: 'run', text: say('Победите босса без ремкомплектов'),                         reward: { trophy: 'pump' } },
    { id: 'paladin', n: 4,   mode: 'max', text: say('Дойдите Паладином до 4-го этажа'),                          reward: { kit: 'paladin' },     tank: 'paladin' },
    { id: 'calm',    n: 1,   mode: 'run', text: say('Пройдите этаж, на котором Орёл не получил урона'),          reward: { paint: 'temple' } },
    { id: 'ash',     n: 100, mode: 'sum', text: say('Сожгите 100 врагов'),                                       reward: { paint: 'ash' } },
    { id: 'rail',    n: 1,   mode: 'run', text: say('Снайпером убейте 3 врагов одним выстрелом рельсотрона'), reward: { trophy: 'core' }, tank: 'cryo_sniper' },
    { id: 'quick',   n: 1,   mode: 'run', text: say('Победите Молоха быстрее чем за минуту'),                    reward: { paint: 'coal' } },
    { id: 'mythic',  n: 1,   mode: 'run', text: say('Выплавите мифическую пушку в тигле'),                         reward: { trophy: 'rod' } },
    { id: 'pyro',    n: 5,   mode: 'max', text: say('Дойдите Пиромантом до 5-го этажа'),                         reward: { kit: 'pyro' },        tank: 'pyro' },
    { id: 'techno',  n: 5,   mode: 'max', text: say('Дойдите Инженером до 5-го этажа'),                          reward: { kit: 'techno' },      tank: 'techno' },
    { id: 'sniper',  n: 5,   mode: 'max', text: say('Дойдите Снайпером до 5-го этажа'),                          reward: { kit: 'cryo_sniper' }, tank: 'cryo_sniper' },
    { id: 'thaw',    n: 1,   mode: 'run', text: say('Победите Левиафана, ни разу не замёрзнув'),                 reward: { paint: 'polar' } },
    { id: 'pact',    n: 2,   mode: 'run', text: say('Пройдите 2 этажа с «Кровавым Договором» за один рейд'),    reward: { paint: 'crimson' } },
    { id: 'guard',   n: 1,   mode: 'run', text: say('Победите босса с 5-го этажа, сохранив Орла почти целым'), more: say('У Орла должно остаться не меньше 90% прочности'), reward: { trophy: 'clock' } },
    { id: 'hard5',   n: 1,   mode: 'run', text: say('Победите босса 5-го этажа на «Тяжёлой»'),                   reward: { paint: 'steel' } },
    { id: 'throne',  n: 1,   mode: 'run', text: say('Победите босса 10-го этажа'),                               reward: { paint: 'gold' } },
    { id: 'ram',     n: 1,   mode: 'run', text: say('Убейте элиту тараном'),                                     reward: { trophy: 'surge' },    hint: say('Танку не всегда нужна пушка') },
    { id: 'purse',   n: 1,   mode: 'run', text: say('Держите при себе 1000 золота'),                             reward: { trophy: 'purse' },    hint: say('Полный кошель тоже оружие') },
    { id: 'proud',   n: 2,   mode: 'run', text: say('Откажитесь от двух трофеев за один рейд'),                 reward: { paint: 'ghost' },     hint: say('Гордый уходит с пустыми руками') },
    // The second half (specs/more-contracts)
    { id: 'crystals', n: 1,  mode: 'run', text: say('Победите босса, не разбив ни одного кристалла'),            reward: { trophy: 'notches' } },
    { id: 'rams',    n: 30,  mode: 'sum', text: say('Паладином убейте тараном 30 врагов'),                       reward: { kit: 'disc' },        tank: 'paladin' },
    { id: 'rescue',  n: 3,   mode: 'sum', text: say('Освободите экипаж из клетки три раза'),                     reward: { paint: 'forest' } },
    { id: 'escort',  n: 1,   mode: 'run', text: say('Проводите Орла к порталу без единой царапины'),             reward: { trophy: 'feather' } },
    { id: 'forges',  n: 1,   mode: 'run', text: say('Победите босса, пока горят все горны'),                     reward: { paint: 'rust' } },
    { id: 'blaze',   n: 1,   mode: 'run', text: say('Пиромантом подожгите сразу 6 врагов'),                      reward: { kit: 'rockets' },     tank: 'pyro' },
    { id: 'crew',    n: 50,  mode: 'sum', text: say('Турелями Инженера убейте 50 врагов'),                       reward: { kit: 'orb' },         tank: 'techno' },
    { id: 'still',   n: 40,  mode: 'sum', text: say('Снайпером убейте 40 врагов заряженным выстрелом'),          reward: { kit: 'harpoon' },     tank: 'cryo_sniper' },
    { id: 'set',     n: 1,   mode: 'run', text: say('Наденьте полный комплект'),                                 reward: { trophy: 'bottom' } },
    { id: 'hq',      n: 1,   mode: 'run', text: say('Победите босса раньше, чем падёт его штаб'),                reward: { eagle: 'bronze' } },
    { id: 'lava',    n: 1,   mode: 'run', text: say('Убегите от лавы, ни разу не обжёгшись'),                    reward: { eagle: 'black' } },
    { id: 'thrift',  n: 1,   mode: 'run', text: say('Победите босса 5-го этажа, ничего не купив в кузнице'),     reward: { trophy: 'seal' } },
    { id: 'relics',  n: 1,   mode: 'run', text: say('Наденьте три уникальные вещи сразу'),                       reward: { paint: 'tiger' } },
    { id: 'hard10',  n: 1,   mode: 'run', text: say('Победите босса 10-го этажа на «Тяжёлой»'),                  reward: { eagle: 'steel' } },
    { id: 'four',    n: 4,   mode: 'each', text: say('Пройдите 10 этажей каждым из четырёх танков'),             reward: { eagle: 'marble' } },
    { id: 'barrel',  n: 1,   mode: 'run', text: say('Убейте трёх врагов одной бочкой'),                          reward: { paint: 'winter' },    hint: say('Не каждый выстрел нужен врагу') },
    { id: 'rival',   n: 1,   mode: 'run', text: say('Уничтожьте танк соперника'),                                reward: { trophy: 'smoke' },    hint: say('Двоим здесь тесно') },
    { id: 'convoy',  n: 1,   mode: 'run', text: say('Остановите золотой конвой'),                                reward: { paint: 'snake' },     hint: say('Золото любит быстрых') }
  ];
  // Other starts for a tank: a cannon of its own kind and another first skill, equal strength.
  // The first one has the id of its tank. dmgMult levels the damage with the usual start.
  IS.KITS = {
    paladin: [
      { id: 'paladin', name: say('Штурмовик'), style: 'shotgun', skill: 'shield', weaponName: say.later('Картечница штурмовика'), dmgMult: 1.25 },
      { id: 'disc', name: say('Пильщик'), style: 'disc', skill: 'overcharge', weaponName: say.later('Дискомёт пильщика'), dmgMult: 1 }
    ],
    pyro: [
      { id: 'pyro', name: say('Осадный'), style: 'heavy', skill: 'fan', weaponName: say.later('Гаубица осады'), dmgMult: 1.04 },
      { id: 'rockets', name: say('Ракетчик'), style: 'rockets', skill: 'shield', weaponName: say.later('Полевая ракетница'), dmgMult: 0.97 }
    ],
    techno: [
      { id: 'techno', name: say('Грозовой'), style: 'lightning', skill: 'overcharge', weaponName: say.later('Грозовая катушка'), dmgMult: 1.1 },
      { id: 'orb', name: say('Шаровой'), style: 'orb', skill: 'mortar', weaponName: say.later('Полевой разрядник'), dmgMult: 1.05 }
    ],
    cryo_sniper: [
      { id: 'cryo_sniper', name: say('Рельсовый'), style: 'rail', skill: 'mortar', weaponName: say.later('Полевой рельсотрон'), dmgMult: 0.86 },
      { id: 'harpoon', name: say('Гарпунщик'), style: 'harpoon', skill: 'fan', weaponName: say.later('Гарпун охотника'), dmgMult: 0.96 }
    ]
  };
  IS.kit = function (id) {
    return Object.keys(IS.KITS).reduce(function (all, tank) { return all.concat(IS.KITS[tank]); }, []).find(function (k) { return k.id === id; }) || null;
  };
  // Another metal for the Eagle: the same coat as a paint of a tank
  IS.EAGLES = [
    { id: 'bronze', name: say('Бронзовый Орёл'),  color: '#8a5a34', light: 1.25 },
    { id: 'steel',  name: say('Стальной Орёл'),   color: '#7b8794', light: 1.35 },
    { id: 'black',  name: say('Чёрный Орёл'),     color: '#3a3940', light: 0.9 },
    { id: 'marble', name: say('Мраморный Орёл'),  color: '#d9d4c8', light: 1.7 }
  ];
  IS.eagle = function (id) {
    return IS.EAGLES.find(function (e) { return e.id === id; }) || null;
  };
  // color: the coat over the armour, muted as army paint is; light: how much the metal under it is lightened. cost: for Glory.
  IS.PAINTS = [
    { id: 'temple',  name: say('Храмовая'),  color: '#52705f', light: 1.35 },
    { id: 'ash',     name: say('Пепельная'), color: '#7d786f', light: 1.3 },
    { id: 'coal',    name: say('Угольная'),  color: '#46454a', light: 1.0 },
    { id: 'polar',   name: say('Полярная'),  color: '#b4bec1', light: 1.45 },
    { id: 'crimson', name: say('Багровая'),  color: '#7e2a26', light: 1.3 },
    { id: 'steel',   name: say('Стальная'),  color: '#4c627c', light: 1.4 },
    { id: 'gold',    name: say('Золотая'),   color: '#a07d34', light: 1.4 },
    { id: 'ghost',   name: say('Призрачная'), color: '#5f5478', light: 1.4 },
    // art: a pattern from assets/paints in place of one colour
    { id: 'forest',  name: say('Лесная'),    art: 'forest', light: 1.5 },
    { id: 'rust',    name: say('Ржавая'),    art: 'rust', light: 1.45 },
    { id: 'tiger',   name: say('Тигровая'),  art: 'tiger', light: 1.4 },
    { id: 'winter',  name: say('Зимняя'),    art: 'winter', light: 1.35 },
    { id: 'snake',   name: say('Змеиная'),   art: 'snake', light: 1.4 },
    { id: 'marsh',   name: say('Болотная'),  color: '#5c6236', light: 1.35, cost: 400 },
    { id: 'sand',    name: say('Песчаная'),  color: '#a08760', light: 1.4, cost: 700 },
    { id: 'amber',   name: say('Янтарная'),  color: '#9c5626', light: 1.35,  cost: 1200 }
  ];
  IS.paint = function (id) {
    return IS.PAINTS.find(function (p) { return p.id === id; }) || null;
  };
  // The second boss inside the chimera of an Abyss floor
  IS.chimeraBossId = function (floor) {
    var second = IS.FLOOR_THEMES[(floor + 3) % IS.FLOOR_THEMES.length];
    return second.bossId === 'iron_lord' ? 'leviathan' : second.bossId;
  };

  // ==================== EQUIPMENT SETS (2/4 & 4/4 BONUSES) ====================
  IS.ITEM_SETS = {
    inferno: {
      id: 'inferno',
      name: say('Комплект Пекла'),
      of: say.later('Пекла'),
      color: '#ff6e2e',
      art: 'tal_fire_aura',
      bonus2Title: say('Пылающий След'),
      bonus2Desc: say('Танк на ходу поджигает врагов рядом. Радиус взрыва +25%.'),
      bonus4Title: say('Детонация Пепла'),
      bonus4Desc: say('Горящий враг при гибели взрывается: 140% урона, поджигает соседей.')
    },
    storm: {
      id: 'storm',
      name: say('Комплект Грозы'),
      of: say.later('Грозы'),
      color: '#66b8ff',
      art: 'tal_chain',
      bonus2Title: say('Грозовой Рывок'),
      bonus2Desc: say('Таран бьёт молниями вокруг и оглушает на 1.1 с. Его откат −25%.'),
      bonus4Title: say('Матрица Теслы'),
      bonus4Desc: say('Каждые 2.2 с молния бьёт 3 врагов. Умения дешевле на 25%.')
    },
    citadel: {
      id: 'citadel',
      name: say('Комплект Цитадели'),
      of: say.later('Цитадели'),
      color: '#ffd85e',
      art: 'base_walls',
      bonus2Title: say('Благословение Орла'),
      bonus2Desc: say('Рядом с Орлом: +22% урона, −20% урона по танку. Каждый 3-й выстрел чинит Орла на 12 HP.'),
      bonus4Title: say('Несокрушимый Бастион'),
      bonus4Desc: say('Турели стреляют чаще на 45%. Раз в 8 с барьер гасит удар.')
    },
    abyss: {
      id: 'abyss',
      name: say('Комплект Пустоты'),
      of: say.later('Пустоты'),
      color: '#d175ff',
      art: 'ui_rift',
      bonus2Title: say('Жатва Крови'),
      bonus2Desc: say('+10% вампиризма, +18% шанса крита. После крита враг получает +25% урона.'),
      bonus4Title: say('Эхо Пустоты'),
      bonus4Desc: say('Каждый 4-й выстрел: ещё 3 снаряда сквозь стены, 130% урона.')
    }
  };
  IS.ITEM_SET_IDS = ['inferno', 'storm', 'citadel', 'abyss'];

  // ==================== HAND-PAINTED GOTHIC ART ICON REGISTRY ====================
  var CLASS_ART = {
    paladin: 'class_paladin',
    pyro: 'class_pyro',
    techno: 'class_techno',
    cryo_sniper: 'class_cryo'
  };
  // The picture without a background for each square one that has it
  var BARE_ART = {
    slot_cannon: 'slot_cannon', slot_hull: 'item_armor_cuirass', slot_tracks: 'item_tracks_steel', slot_relic: 'slot_relic',
    tal_chain: 'tal_chain', tal_explosive: 'tal_explosive', tal_fire_aura: 'tal_fire_aura', tal_overdrive: 'tal_overdrive', tal_mortar: 'skill_mortar',
    ui_repair: 'tab_repair', ui_rift: 'tile_rift', ui_glory: 'ui_glory', ui_chest: 'item_chest', ui_skull: 'tile_bestiary', base_walls: 'tile_home', base_towers: 'skill_turret'
  };
  var BASE_ART = {
    walls: 'base_walls',
    towers: 'base_towers',
    beacon: 'base_beacon',
    forge: 'base_forge',
    vault: 'base_vault'
  };
  var TALENT_ART = {
    multishot: 'tal_multi',
    multi_shot: 'tal_multi',
    drone: 'tal_drone',
    orbit_drone: 'tal_drone',
    fire_aura: 'tal_fire_aura',
    explosive_shells: 'tal_explosive',
    chain_arc: 'tal_chain',
    auto_mortar: 'tal_mortar',
    wallbreaker: 'tal_wallbreaker',
    overdrive: 'tal_overdrive',
    ricochet_storm: 'tal_ricochet',
    vampiric_citadel: 'tal_vamp'
  };
  var TANK_UPG_ART = {
    gunBore: 'slot_cannon',
    cannon_caliber: 'slot_cannon',
    plating: 'upg_plating',
    reactive_armor: 'upg_plating',
    autoloader: 'upg_autoloader',
    engine: 'upg_engine',
    turbo_engine: 'upg_engine',
    reactor: 'upg_reactor',
    arcane_reactor: 'upg_reactor',
    fieldRepair: 'ui_repair',
    citadel_ward: 'base_walls'
  };
  var EMOJI_ART = {
    '🛡️': 'slot_hull', '🛡': 'slot_hull',
    '🔥': 'tal_fire_aura', '🌋': 'item_armageddon_volcano',
    '⚡': 'tal_chain', '🌩️': 'tal_chain', '🌩': 'tal_chain',
    '❄️': 'skill_nova', '❄': 'skill_nova',
    '☣️': 'item_gun_acid', '☣': 'item_gun_acid',
    '🔫': 'item_gun_standard', '💥': 'tal_explosive', '💢': 'item_gun_shotgun',
    '💣': 'ui_mine', '☄️': 'tal_mortar', '☄': 'tal_mortar',
    '🎯': 'item_gun_rail', '⚙️': 'tal_overdrive', '⚙': 'tal_overdrive',
    '🩸': 'tal_vamp', '💚': 'tal_vamp', '❤️': 'tal_vamp',
    '💎': 'slot_relic', '🔋': 'slot_relic', '🔮': 'ui_crucible',
    '🧱': 'ui_brick', '🗼': 'base_towers', '🏰': 'base_walls',
    '🏦': 'base_vault', '⚒️': 'base_forge', '⚒': 'base_forge',
    '🔧': 'ui_repair', '🔒': 'ui_lock', '🏆': 'ui_glory',
    '🦅': 'item_eagle', '💀': 'ui_skull', '🌀': 'ui_rift',
    '🌑': 'ui_rift', '🚨': 'tal_wallbreaker', '🛸': 'tal_drone',
    '💨': 'slot_tracks', '🌪️': 'item_plague_shredder', '🌪': 'item_plague_shredder',
    '⚔️': 'slot_cannon', '⚔': 'slot_cannon', '✨': 'base_beacon',
    '👑': 'item_imperial_triplex', '✦': 'base_beacon', '★': 'ui_glory',
    '⛩️': 'base_beacon', '🚂': 'item_eagle', '🪞': 'item_gun_rail',
    '🎲': 'ui_chest', '🪖': 'slot_hull', '⏱️': 'skill_nova',
    '⇶': 'item_gun_rail', '🧬': 'ui_rift'
  };
  // Signs that systems draw as colour pictures. Written as codes: no emoji in the source.
  var EMOJI_RX = /(?:[\uD83C-\uD83E][\uDC00-\uDFFF]|[\u231A\u231B\u23E9-\u23FA\u2600-\u2604\u2614\u2615\u2620-\u2623\u2638\u2692-\u2699\u26A0\u26A1\u26CF-\u26FD\u2728\u2744\u2747\u2763\u2764\u267B\u2B06\u2B07]|[\u2190-\u2BFF]\uFE0F)[\uFE0F\u200D]*/g;
  var canvasImgCache = {};

  IS.Icons = {
    path: function (id) {
      return 'assets/icons/' + id + '.jpg';
    },
    img: function (id, cls, alt) {
      return '<img class="art-icon' + (cls ? (' ' + cls) : '') + '" src="assets/icons/' + id + '.jpg" alt="' + (alt || '') + '" draggable="false">';
    },
    // A large picture of a unique item or of the kind of the item: the ones of the field are made for 40 pixels and blur here
    itemSrc: function (item) {
      if (IS.FUSION_RECIPES.some(function (r) { return r.id === item.recipeId; })) return 'assets/icons/item_' + item.recipeId + '.png';
      var own = IS.Loot.UNIQUES.some(function (u) { return u.uniqueId === item.uniqueId; });
      return 'assets/icons/item_' + (own ? item.uniqueId : IS.Sprites.kindOf(item)) + '.png';
    },
    itemPicture: function (item) {
      return '<img class="item-picture" src="' + IS.Icons.itemSrc(item) + '" alt="' + item.name + '" draggable="false">';
    },
    classPortrait: function (id, cls) { return IS.Icons.img(CLASS_ART[id] || 'class_paladin', cls); },
    trick: function (id, cls) { return '<img class="art-icon ' + cls + ' on-black" src="assets/icons/trick_' + id + '.webp" alt="" draggable="false">'; },
    // man: one of IS.crewOf
    crewSrc: function (man) { return 'assets/icons/crew_' + man.classId + '_' + man.id + '.webp'; },
    base: function (id, cls) { return IS.Icons.img(BASE_ART[id] || 'base_walls', cls); },
    talent: function (id, cls) { var art = TALENT_ART[id] || 'tal_' + id; return BARE_ART[art] ? IS.Icons.bare(art, cls) : IS.Icons.img(art, cls + ' on-black'); },
    skill: function (id, cls) { return IS.Icons.img('skill_' + id, cls); },
    // The same picture without a background, for a card or a panel
    bare: function (id, cls) { return '<img class="art-icon bare ' + cls + '" src="assets/icons/' + (BARE_ART[id] || id) + '.png" alt="" draggable="false">'; },
    // A small one in a line of text
    sign: function (id) { return BARE_ART[id] || /^(item|skill)_/.test(id) ? IS.Icons.bare(id, 'xs') : IS.Icons.img(id, 'xs on-black'); },
    skillPicture: function (id, cls) { return IS.Icons.bare('skill_' + id, cls); },
    boss: function (id, cls) { return IS.Icons.img('boss_' + id, cls); },
    trophy: function (id, cls) {
      var t = IS.trophy(id) || {}, html = IS.Icons.img('trophy_' + id, cls, t.name);
      return t.webp ? html.replace('.jpg"', '.webp"') : html;
    },
    tankUpgrade: function (id, cls) { return IS.Icons.bare(TANK_UPG_ART[id] || 'slot_cannon', cls); },
    rune: function (id, cls) { return IS.Icons.img('rune_' + id, cls + ' on-black'); },
    set: function (setId, cls) {
      var s = IS.ITEM_SETS && IS.ITEM_SETS[setId];
      return s ? IS.Icons.bare(s.art, cls) : IS.Icons.img('ui_crucible', cls);
    },
    // Text for the screen without colour emoji. Plain signs (check, cross, star) stay.
    plain: function (text) {
      return String(text === undefined || text === null ? '' : text)
        .replace(EMOJI_RX, '').replace(/ {2,}/g, ' ').replace(/^ +/, '');
    },
    // The same as safe HTML: the first emoji becomes its painted icon.
    rich: function (text) {
      var src = String(text === undefined || text === null ? '' : text);
      var found = src.match(EMOJI_RX);
      var body = IS.Icons.plain(src).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      if (!found) return body;
      var em = found[0];
      var art = EMOJI_ART[em] || EMOJI_ART[em.replace('\uFE0F', '')] || EMOJI_ART[em + '\uFE0F'];
      return (art ? IS.Icons.sign(art) + ' ' : '') + body;
    },
    getCanvasImage: function (id, onLoad) {
      var key = id || 'base_beacon';
      var entry = canvasImgCache[key];
      if (!entry) {
        if (typeof Image === 'undefined') return null;
        var im = new Image();
        entry = { img: im, loaded: false, failed: false, cbs: [] };
        canvasImgCache[key] = entry;
        im.onload = function () {
          entry.loaded = true;
          var list = entry.cbs.slice();
          entry.cbs.length = 0;
          for (var i = 0; i < list.length; i++) list[i]();
        };
        im.onerror = function () {
          entry.failed = true;
          entry.cbs.length = 0;
        };
        im.src = 'assets/icons/' + key + '.jpg';
      }
      if (entry.loaded) return entry.img;
      if (entry.failed) return null;
      if (onLoad && entry.cbs.indexOf(onLoad) === -1) entry.cbs.push(onLoad);
      return null;
    }
  };

  // ==================== DETERMINISTIC SEEDED PRNG (MULBERRY32 + DAILY RUN SEED) ====================
  function hashSeedStr(str) {
    var h = 2166136261 >>> 0;
    var s = String(str || 'IRON');
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1;
  }

  var rngState = 0;
  var rngSeeded = false;
  IS.RNG = {
    seedStr: '',
    setSeed: function (seedStr) {
      if (!seedStr) {
        rngSeeded = false;
        this.seedStr = '';
        return;
      }
      this.seedStr = String(seedStr);
      rngState = hashSeedStr(this.seedStr);
      rngSeeded = true;
    },
    clear: function () {
      rngSeeded = false;
      this.seedStr = '';
    },
    next: function () {
      if (!rngSeeded) return Math.random();
      rngState = (rngState + 0x6D2B79F5) >>> 0;
      var t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    // Number from 0 to 1 for a key. Does not touch the shared sequence above.
    at: function (key) {
      var t = (hashSeedStr(key) + 0x6D2B79F5) >>> 0;
      t = Math.imul(t ^ (t >>> 15), 1 | t);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    // Runs fn on its own sequence for a key, then puts the shared one back where it was
    withSeed: function (key, fn) {
      var state = rngState, seeded = rngSeeded, str = this.seedStr;
      this.setSeed(key);
      try {
        return fn();
      } finally {
        rngState = state;
        rngSeeded = seeded;
        this.seedStr = str;
      }
    },
    getDailySeed: function () {
      var d = new Date();
      var y = d.getFullYear();
      var m = String(d.getMonth() + 1).padStart(2, '0');
      var day = String(d.getDate()).padStart(2, '0');
      return y + '-' + m + '-' + day;
    }
  };

  IS.UTILS = {
    clamp: function (v, min, max) {
      return v < min ? min : (v > max ? max : v);
    },
    rand: function (min, max) {
      return min + IS.RNG.next() * (max - min);
    },
    randInt: function (min, max) {
      return Math.floor(min + IS.RNG.next() * (max - min + 1));
    },
    pick: function (arr) {
      return arr[Math.floor(IS.RNG.next() * arr.length)];
    },
    dist: function (x1, y1, x2, y2) {
      var dx = x2 - x1;
      var dy = y2 - y1;
      return Math.sqrt(dx * dx + dy * dy);
    },
    // From a point to a segment
    segDist: function (x, y, x1, y1, x2, y2) {
      var dx = x2 - x1, dy = y2 - y1, k = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(x - x1 - dx * k, y - y1 - dy * k);
    },
    angleDiff: function (a, b) {
      var d = b - a;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    },
    lerpAngle: function (a, b, t) {
      return a + IS.UTILS.angleDiff(a, b) * t;
    }
  };
})(window.IronSanctuary);
