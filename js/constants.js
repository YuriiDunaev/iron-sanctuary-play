window.IronSanctuary = window.IronSanctuary || {};

(function (IS) {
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
      label: 'Обычный',
      color: '#d6d6d6',
      beamColor: 'rgba(220, 220, 220, 0.35)',
      affixCount: [0, 1],
      powerMult: 1.0,
      valueMult: 1.0
    },
    magic: {
      id: 'magic',
      label: 'Магический',
      color: '#5aa9ff',
      beamColor: 'rgba(85, 165, 255, 0.55)',
      affixCount: [1, 2],
      powerMult: 1.22,
      valueMult: 1.7
    },
    rare: {
      id: 'rare',
      label: 'Редкий',
      color: '#ffd54f',
      beamColor: 'rgba(255, 213, 79, 0.7)',
      affixCount: [3, 4],
      powerMult: 1.5, // with affixMult: carries the raid while unique items are rare (specs/unique-looks)
      affixMult: 1.1,
      valueMult: 3.1
    },
    unique: {
      id: 'unique',
      label: 'Уникальный',
      color: '#ff8c24',
      beamColor: 'rgba(255, 140, 36, 0.95)',
      affixCount: [3, 4],
      powerMult: 1.72,
      valueMult: 6.0
    },
    mythic: {
      id: 'mythic',
      label: 'Мифический',
      color: '#ff52e5',
      beamColor: 'rgba(255, 82, 229, 0.98)',
      affixCount: [4, 5],
      powerMult: 2.18,
      valueMult: 11.0
    }
  };

  IS.SLOTS = {
    cannon: { id: 'cannon', label: 'Пушка', icon: '🔫' },
    hull:   { id: 'hull',   label: 'Броня', icon: '🛡️' },
    tracks: { id: 'tracks', label: 'Траки', icon: '⚙️' },
    relic:  { id: 'relic',  label: 'Реликвия', icon: '💎' }
  };

  IS.FLOOR_THEMES = [
    {
      id: 'catacombs',
      name: 'Катакомбы Стали',
      roman: 'I',
      layout: 'catacombs',
      shortDesc: 'Классические каменные залы и стальные бастионы.',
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
      name: 'Кузня Багрового Пламени',
      roman: 'II',
      layout: 'lava_bridges',
      shortDesc: 'Река лавы, 3 узких моста и периодические приливы магмы.',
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
      name: 'Ледяной Склеп Забвения',
      roman: 'III',
      layout: 'frost_ring',
      shortDesc: 'Скользкое ледяное кольцо и бури, замораживающие пол.',
      floorA: '#132133',
      floorB: '#1a2d45',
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
      name: 'Чумные Топи Бездны',
      roman: 'IV',
      layout: 'toxic_ruins',
      shortDesc: 'Кислотные озёра, заросшие руины и живые засады.',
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
      name: 'Трон Пепла и Железа',
      roman: 'V',
      layout: 'obsidian_arena',
      shortDesc: 'Обсидиановый колизей, стальные монолиты и огненные рвы.',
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
      name: 'Затонувшая Усыпальница',
      roman: 'VI',
      layout: 'sunken_crypt',
      shortDesc: 'Глубокие водные каналы, дамбы и прорывающиеся гейзеры.',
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
      name: 'Пепельная Цитадель Дюн',
      roman: 'VII',
      layout: 'ash_desert',
      shortDesc: 'Открытый амфитеатр дюн, смоляные ямы и пепельные бури.',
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
      name: 'Шпиль Грозовой Инквизиции',
      roman: 'VIII',
      layout: 'storm_spire',
      shortDesc: 'Грозовые генераторы, тесла-пилоны и удары молний с неба.',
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
      name: 'Багровый Собор Костей',
      roman: 'IX',
      layout: 'blood_cathedral',
      shortDesc: 'Колоннады собора, каналы крови и алые ритуальные вспышки.',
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
      name: 'Механический Свод Шестерён',
      roman: 'X',
      layout: 'clockwork_vault',
      shortDesc: 'Залы-шестерни, масляные конвейеры и паровые выбросы.',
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
  // it is one the raid has not met yet. All paths to their floor lead there, so each card shows another corner: views. The Abyss and the draw of places count by the ten above, so these stand apart
  IS.LATE_PLACES = [
    {
      id: 'tank_factory',
      floor: 7,
      name: 'Танковый завод',
      roman: 'XI',
      layout: 'factory',
      views: ['factory', 'factory_melt', 'factory_crane'],
      shortDesc: 'Светлые цеха, станки и сборочные ленты.',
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
      floor: 8,
      name: 'Город на рассвете',
      roman: 'XII',
      layout: 'city',
      views: ['city', 'city_tram', 'city_bridge'],
      shortDesc: 'Заснеженные улицы, разбитые дома и прожекторы.',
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
    gear:   { id: 'gear',   name: 'Снаряжение',       hotkey: 'I', starter: true, reqText: 'Доступно сразу' },
    tank:   { id: 'tank',   name: 'Ангар танка',      hotkey: 'U', starter: true, reqText: 'Доступно сразу' },
    skills: { id: 'skills', name: 'Арсенал Умений',   hotkey: 'K', reqFloor: 2, reqText: 'Этаж 2' },
    crew:   { id: 'crew',   name: 'Экипаж танка',     hotkey: 'Tab', reqFloor: 2, reqText: 'Этаж 2' },
    tree:   { id: 'tree',   name: 'Ветки танка',  hotkey: 'P', reqFloor: 3, reqText: 'Этаж 3' },
    cube:   { id: 'cube',   name: 'Куб, Сейф и База', hotkey: 'C', reqFloor: 4, reqBosses: 3, reqText: 'Этаж 4 или 3 босса' }
  };

  IS.ACTIVE_SLOTS = [
    { idx: 0, keyLabel: 'ПКМ', altKey: '1', unlockLevel: 1 },
    { idx: 1, keyLabel: 'Q',   altKey: '2', unlockLevel: 2 },
    { idx: 2, keyLabel: 'E',   altKey: '3', unlockLevel: 4 },
    { idx: 3, keyLabel: 'R',   altKey: '4', unlockLevel: 6 }
  ];

  IS.CUSTOMIZABLE_SKILLS = ['fan', 'shield', 'mortar', 'nova', 'turret', 'overcharge'];

  IS.SKILLS = {
    dash: {
      id: 'dash',
      name: 'Стальной таран',
      key: 'SPC',
      cost: 18,
      cooldown: 4.2,
      unlockLevel: 1,
      maxRank: 5,
      upgradeBaseCost: 55,
      color: '#ffd85e',
      desc: 'Рывок: танк неуязвим, ломает кирпич и оглушает врагов',
      rankDesc: 'Улучшение: таран сильнее и готов раньше'
    },
    fan: {
      id: 'fan',
      name: 'Веерный залп',
      short: 'веерный залп',
      key: 'ПКМ',
      cost: 22,
      cooldown: 3.4,
      unlockLevel: 1,
      maxRank: 5,
      upgradeBaseCost: 60,
      color: '#ff9c38',
      desc: 'Веер снарядов поджигает врагов и ломает кирпич',
      rankDesc: 'Улучшение: снарядов больше, и они сильнее'
    },
    shield: {
      id: 'shield',
      name: 'Энергощит Эгиды',
      short: 'щит',
      key: 'Q',
      cost: 28,
      cooldown: 9.5,
      duration: 4.5,
      unlockLevel: 1,
      maxRank: 5,
      upgradeBaseCost: 60,
      color: '#6ec2ff',
      desc: 'Купол поглощает урон и отражает снаряды',
      rankDesc: 'Улучшение: купол крепче и держится дольше'
    },
    mortar: {
      id: 'mortar',
      name: 'Мортира Ада',
      short: 'мортира',
      key: 'E',
      cost: 42,
      cooldown: 10.5,
      unlockLevel: 2,
      maxRank: 5,
      upgradeBaseCost: 70,
      color: '#ff6e26',
      desc: 'Удар по точке прицела. Оглушает и ломает сталь',
      rankDesc: 'Улучшение: взрывы сильнее и шире'
    },
    nova: {
      id: 'nova',
      name: 'Ледяная Нова',
      short: 'нова',
      key: 'R',
      cost: 28,
      cooldown: 8.5,
      unlockLevel: 3,
      maxRank: 5,
      upgradeBaseCost: 70,
      color: '#80f4ff',
      desc: 'Замораживает врагов вокруг. По замороженным взрывы сильнее',
      rankDesc: 'Улучшение: бьёт дальше, замораживает дольше'
    },
    turret: {
      id: 'turret',
      name: 'Авто-турель',
      short: 'турель',
      key: 'E',
      cost: 36,
      cooldown: 12.5,
      unlockLevel: 4,
      maxRank: 5,
      upgradeBaseCost: 80,
      color: '#ffd85e',
      desc: 'Ставит турель, она сама стреляет по врагам',
      rankDesc: 'Улучшение: турель сильнее и стоит дольше'
    },
    overcharge: {
      id: 'overcharge',
      name: 'Перегрузка Бездны',
      short: 'перегрузка',
      key: 'R',
      cost: 40,
      cooldown: 15.0,
      duration: 5.0,
      unlockLevel: 5,
      maxRank: 5,
      upgradeBaseCost: 85,
      color: '#b882ff',
      desc: 'Молния бьёт врагов рядом, танк ненадолго быстрее',
      rankDesc: 'Улучшение: молния сильнее, ускорение дольше'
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
      role: 'assault',
      name: 'Гончая Бездны',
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
      role: 'assault',
      name: 'Железный Легионер',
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
      role: 'ranged',
      name: 'Егерь Рока',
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
      role: 'assault',
      name: 'Джаггернаут',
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
      role: 'ranged',
      name: 'Осадная Мортира',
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
      role: 'blast',
      name: 'Адский Брандер',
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
      role: 'element',
      name: 'Инфернальный Огнемётчик',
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
      role: 'element',
      name: 'Крио-Страж',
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
      role: 'support',
      name: 'Техно-Жрец',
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
      role: 'element',
      name: 'Тесла-Танк',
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
      role: 'support',
      name: 'Фаланга-Щитовик',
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
      role: 'blast',
      name: 'Сапёр Цитадели',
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
    { level: 0,  name: 'Обычный рейд',       gloryMult: 1.00, desc: 'Без усложнений.' },
    { level: 1,  name: 'I · Закалённый Легион', gloryMult: 1.15, desc: 'Враги и боссы крепче.' },
    { level: 2,  name: 'II · Огненная Дисциплина', gloryMult: 1.25, desc: 'Враги бьют сильнее.' },
    { level: 3,  name: 'III · Скудный Ремонт', gloryMult: 1.35, desc: 'Ещё меньше ремкомплектов.' },
    { level: 4,  name: 'IV · Сапёры Цитадели',  gloryMult: 1.45, desc: 'Сапёры ломают сталь уже с первого этажа.' },
    { level: 5,  name: 'V · Элитный Штурм',     gloryMult: 1.60, desc: 'Элиты заметно больше.' },
    { level: 6,  name: 'VI · Хрупкий Орёл',     gloryMult: 1.75, desc: 'Орёл слабее.' },
    { level: 7,  name: 'VII · Бронебойные Боссы', gloryMult: 1.95, desc: 'Боссы быстрее и ломают сталь.' },
    { level: 8,  name: 'VIII · Жадность Кузни', gloryMult: 2.15, desc: 'В кузнице всё дороже.' },
    { level: 9,  name: 'IX · Ярость Авангарда', gloryMult: 2.35, desc: 'Враги быстрее и чаще стреляют.' },
    { level: 10, name: 'X · Владыка Железа',    gloryMult: 2.75, desc: 'Налёты на Орла вдвое больше.' }
  ];

  // Multipliers over the base curve in EnemyTank. "Лёгкая" is that curve itself.
  // pack: size of a room's pack; rooms fill up, so the real growth is smaller.
  // elite: chance that an ordinary enemy of a pack is elite instead.
  // "Вознесение" adds its steps on top of the rules of "Тяжёлая".
  IS.DIFFICULTIES = [
    // foe: whose picture stands in the row, boss: who is shown when it is chosen
    { id: 'easy',   foe: 'scout', name: 'Лёгкая',  hp: 1,    bossHp: 1,    dmg: 1,   pack: 1,    elite: 0,    flask: 0,  glory: 1,
      boss: 'dune_scorpion', desc: 'Ошибки прощаются' },
    { id: 'normal', foe: 'soldier', name: 'Обычная', hp: 1.25, bossHp: 1.2,  dmg: 1.6, pack: 1.15, elite: 0.07, flask: 0,  glory: 1.25,
      boss: 'crusher', desc: 'Враги бьют больно' },
    { id: 'hard',   foe: 'heavy', name: 'Тяжёлая', hp: 1.5,  bossHp: 1.45, dmg: 2.3, pack: 1.3,  elite: 0.18, flask: -1, glory: 1.6,
      boss: 'moloch', desc: 'Много элиты, мало ремонта' },
    { id: 'ascension', name: 'Вознесение', boss: 'iron_lord', desc: 'Победите на «Тяжёлой»' }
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
    { id: 'fast', label: 'Ускоренный' },
    { id: 'fiery', label: 'Огненный' },
    { id: 'multishot', label: 'Залповый' },
    { id: 'vampiric', label: 'Вампир' },
    { id: 'shielded', label: 'Щитоносец' },
    { id: 'miner', label: 'Минёр' },
    { id: 'berserker', label: 'Берсерк' },
    { id: 'sniper', label: 'Снайпер' },
    { id: 'summoner', label: 'Призыватель' }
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
    { id: 'absorb', label: 'Поглотитель' },
    { id: 'ring', label: 'Обстрельщик' },
    { id: 'harpoon', label: 'Гарпунщик' }
  ];
  // One word over an elite: the property that changes the fight most. The order of the tables above
  // cannot say it, because the seeded choice goes by that order.
  IS.ELITE_MAIN = ['absorb', 'ring', 'harpoon', 'summoner', 'miner', 'vampiric', 'shielded', 'sniper', 'multishot', 'fiery', 'berserker', 'fast'];

  IS.BOSSES = {
    crusher: {
      id: 'crusher',
      name: 'Крушитель-МК1',
      subtitle: 'Король Кирпичей',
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
      name: 'Багровый Молох',
      subtitle: 'Владыка Осады',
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
      name: 'Ледяной Левиафан',
      subtitle: 'Владыка Вечной Мерзлоты',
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
      name: 'Чумной Бегемот',
      subtitle: 'Гниющий Осадный Титан',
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
      name: 'Железный Владыка',
      subtitle: 'Повелитель Стали и Ужаса',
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
      name: 'Адмирал Пучины',
      subtitle: 'Хозяин Затонувших Дамб',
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
      name: 'Пепельный Скорпион',
      subtitle: 'Снайпер-Тиран Дюн',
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
      name: 'Архонт Теслы',
      subtitle: 'Повелитель Грозового Шпиля',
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
      name: 'Багровый Кардинал',
      subtitle: 'Инквизитор Костей',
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
      name: 'Шестерённый Колосс',
      subtitle: 'Бронированный Механизм Свода',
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
      name: 'Огненная Метка',
      cooldown: 16,
      color: '#ffd85e',
      desc: 'Босс или сильнейший враг ненадолго становится уязвимее.',
      callout: 'Цель помечена — сосредоточить огонь!'
    },
    driver: {
      id: 'driver',
      name: 'Полевой Форсаж',
      cooldown: 16,
      color: '#ff8a3d',
      desc: 'Чинит танк и ненадолго ускоряет его.',
      callout: 'Броня залатана — даю полный газ!'
    },
    gunner: {
      id: 'gunner',
      name: 'Снайперский Пробой',
      cooldown: 16,
      color: '#ff5268',
      desc: 'Очень сильный выстрел сквозь врагов и сталь.',
      callout: 'Сквозной выстрел — чисто в цель!'
    },
    loader: {
      id: 'loader',
      name: 'Перегрузка Реактора',
      cooldown: 16,
      color: '#6ec6ff',
      desc: 'Возвращает больше половины энергии, умения готовы раньше.',
      callout: 'Реактор на максимум — все системы готовы!'
    }
  };

  // Campaign Route Node Bonuses (shown on 2-3 floor Campaign Route Map!)
  IS.ROUTE_BONUSES = [
    { id: 'camp',  name: 'Привал', word: 'Ремонт танка и Орла',       color: '#6eff80', desc: 'Ремонт танка, Орлу +350 HP, +1 ремкомплект' },
    { id: 'vault', name: 'Тайник', word: 'Золотой сундук',       color: '#ffd85e', desc: 'Золотой сундук, золото +25%' },
    { id: 'forge', name: 'Полевая кузница', word: 'Скидка в кузнице', color: '#ff9c38', desc: 'Цены в кузнице −30%, стены починены' },
    { id: 'elite', name: 'Элитный Бой', word: 'Уникальная вещь у стража',  color: '#d97aff', desc: 'Уникальный предмет у стража' }
  ];

  IS.TANK_UPGRADES = [
    {
      id: 'gunBore',
      name: 'Калибр орудия',
      icon: '💥',
      maxLevel: 8,
      baseCost: 55,
      costStep: 55,
      desc: 'Пушка бьёт сильнее, а потом и лучше ломает кирпич'
    },
    {
      id: 'autoloader',
      name: 'Автомат заряжания',
      icon: '⚙️',
      maxLevel: 8,
      baseCost: 55,
      costStep: 55,
      desc: 'Пушка стреляет чаще, умения готовы раньше'
    },
    {
      id: 'plating',
      name: 'Реактивная броня',
      icon: '🛡️',
      maxLevel: 8,
      baseCost: 50,
      costStep: 50,
      desc: 'Танк крепче, попадания по нему слабее'
    },
    {
      id: 'engine',
      name: 'Турбодизель Бездны',
      icon: '🔥',
      maxLevel: 8,
      baseCost: 50,
      costStep: 50,
      desc: 'Танк быстрее, таран сильнее'
    },
    {
      id: 'reactor',
      name: 'Рунный реактор',
      icon: '⚡',
      maxLevel: 8,
      baseCost: 55,
      costStep: 55,
      desc: 'Больше энергии, и она быстрее возвращается'
    },
    {
      id: 'fieldRepair',
      name: 'Полевая рембаза',
      icon: '🔧',
      maxLevel: 8,
      baseCost: 60,
      costStep: 60,
      desc: 'Танк и Орёл чинятся сами, а потом прибавятся и ремкомплекты'
    }
  ];

  // Gold for giving back all points of the branches
  IS.TREE_RESET_COST = 120;

  IS.TANK_TIERS = [
    { minPts: 0,  code: 'Mk I',   name: 'Разведчик Святилища' },
    { minPts: 6,  code: 'Mk II',  name: 'Штурмовой Крестоносец' },
    { minPts: 14, code: 'Mk III', name: 'Тяжёлый Инквизитор' },
    { minPts: 24, code: 'Mk IV',  name: 'Дредноут Апокалипсиса' },
    { minPts: 36, code: 'Mk V',   name: 'Титан Вечной Кузни' }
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
    least: 0.25,      // he never starts a floor with less
    whole: 0.1,       // lost no more on a floor: he is whole, and there is a find for it
    cracked: 0.67,    // below these shares his picture changes
    broken: 0.34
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

  IS.CREW_RANKS = ['Новобранец', 'Ефрейтор', 'Сержант', 'Ветеран', 'Гвардеец', 'Офицер', 'Легенда'];

  IS.CREW_ROSTER = [
    {
      id: 'commander',
      role: 'Командир',
      name: 'Инквизитор Вальтер',
      icon: '🎖️',
      unlockFloor: 2,
      unlockText: 'Этаж 2',
      accentColor: '#ffd85e',
      quote: '«Железный Орёл не падёт, пока над башней реет наш штандарт!»',
      passiveDesc: 'Больше опыта и золота',
      perks: {
        tier1: {
          reqLevel: 2,
          options: [
            { id: 'eagle_eye', name: 'Зоркий глаз', desc: 'Криты чаще' },
            { id: 'siege_tactician', name: 'Тактик осады', desc: 'Крушит боссов и кристаллы' }
          ]
        },
        tier2: {
          reqLevel: 4,
          options: [
            { id: 'eagle_blessing', name: 'Клятва Орла', desc: 'Орёл крепче и чинится сам' },
            { id: 'treasure_hunter', name: 'Охотник за реликвиями', desc: 'Чаще попадаются редкие вещи' }
          ]
        }
      }
    },
    {
      id: 'driver',
      role: 'Механик-водитель',
      name: 'Железный Брут',
      icon: '🛞',
      unlockFloor: 3,
      unlockText: 'Этаж 3',
      accentColor: '#ff8a3d',
      quote: '«Выжмем из этих траков всё! Пусть их стены трещат под нашей бронёй.»',
      passiveDesc: 'Танк быстрее и крепче',
      perks: {
        tier1: {
          reqLevel: 2,
          options: [
            { id: 'evasion_drift', name: 'Мастер манёвра', desc: 'Часть снарядов проходит мимо' },
            { id: 'bulldozer', name: 'Бульдозер', desc: 'Таран сильнее, корпус сносит слабый кирпич' }
          ]
        },
        tier2: {
          reqLevel: 4,
          options: [
            { id: 'nitro_leech', name: 'Кровавый таран', desc: 'Таран по врагу чинит танк' },
            { id: 'iron_momentum', name: 'Стальной напор', desc: 'На ходу танк получает меньше урона' }
          ]
        }
      }
    },
    {
      id: 'gunner',
      role: 'Наводчик',
      name: 'Снайпер Кассия',
      icon: '🎯',
      unlockFloor: 5,
      unlockText: 'Этаж 5',
      accentColor: '#ff5268',
      quote: '«Лазер наведён. Назови цель — и от неё останется лишь пепел.»',
      passiveDesc: 'Пушка бьёт сильнее, особенно критом',
      perks: {
        tier1: {
          reqLevel: 2,
          options: [
            { id: 'ap_shells', name: 'Бронебойные', desc: 'Снаряды пробивают больше врагов' },
            { id: 'ricochet_shot', name: 'Рикошет', desc: 'Снаряд ещё раз отскакивает от стали' }
          ]
        },
        tier2: {
          reqLevel: 4,
          options: [
            { id: 'cluster_rounds', name: 'Осколочный заряд', desc: 'Взрывы шире' },
            { id: 'inferno_crits', name: 'Адские криты', desc: 'Криты поджигают врагов' }
          ]
        }
      }
    },
    {
      id: 'loader',
      role: 'Инженер-заряжающий',
      name: 'Рунный техник Грим',
      icon: '🔧',
      unlockFloor: 7,
      unlockText: 'Этаж 7',
      accentColor: '#6ec6ff',
      quote: '«Рунные катушки на полной мощности. Энергия потечёт рекой!»',
      passiveDesc: 'Пушка стреляет чаще, умения сильнее',
      perks: {
        tier1: {
          reqLevel: 2,
          options: [
            { id: 'rapid_cycle', name: 'Ускоритель циклов', desc: 'Умения готовы раньше' },
            { id: 'soul_siphon', name: 'Поглотитель искр', desc: 'Убийства дают энергию' }
          ]
        },
        tier2: {
          reqLevel: 4,
          options: [
            { id: 'auto_aegis', name: 'Аварийная Эгида', desc: 'Щит включается сам, когда танк почти разбит' },
            { id: 'twin_mortar', name: 'Двойная мортира', desc: 'Мортира Ада бьёт дважды' }
          ]
        }
      }
    }
  ];

  IS.LEVEL_TALENTS = [
    {
      id: 'multishot',
      name: 'Дополнительный ствол',
      icon: '🔫',
      maxStacks: 3,
      desc: 'Ещё один снаряд за выстрел, но каждый слабее'
    },
    {
      id: 'drone',
      name: 'Боевой дрон',
      icon: '🛸',
      maxStacks: 3,
      desc: 'Дрон летает рядом и сам стреляет по врагам'
    },
    {
      id: 'fire_aura',
      name: 'Инфернальная аура',
      icon: '🔥',
      maxStacks: 3,
      desc: 'Огненное кольцо жжёт врагов рядом с танком'
    },
    {
      id: 'explosive_shells',
      name: 'Фугасные боеголовки',
      icon: '💥',
      maxStacks: 4,
      desc: 'Взрывы шире и сильнее'
    },
    {
      id: 'chain_arc',
      name: 'Штормовые разряды',
      icon: '⚡',
      maxStacks: 3,
      desc: 'Молния от выстрела перескакивает на врагов рядом'
    },
    {
      id: 'auto_mortar',
      name: 'Авто-мортира',
      icon: '☄️',
      maxStacks: 3,
      desc: 'Мортира сама бьёт по врагам'
    },
    {
      id: 'wallbreaker',
      name: 'Стенолом',
      icon: '🧱',
      maxStacks: 3,
      desc: 'Снаряды пробивают врагов и рушат кирпич с одного выстрела'
    },
    {
      id: 'overdrive',
      name: 'Овердрайв затвора',
      icon: '⚙️',
      maxStacks: 4,
      desc: 'Пушка стреляет чаще, танк быстрее, умения готовы раньше'
    },
    {
      id: 'ricochet_storm',
      name: 'Рикошетный шторм',
      icon: '🎯',
      maxStacks: 3,
      desc: 'Снаряды отскакивают от стен, криты чаще и сильнее'
    },
    {
      id: 'vampiric_citadel',
      name: 'Кровавый бастион',
      icon: '🛡️',
      maxStacks: 4,
      desc: 'Танк крепче, попадания чинят его. Орёл чинится сразу'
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
    { id: 'pal_plow', classId: 'paladin', from: 1, maxStacks: 2, name: 'Широкий отвал', desc: 'Таран расталкивает врагов по сторонам' },
    { id: 'pal_far', classId: 'paladin', from: 1, maxStacks: 2, name: 'Дальний заслон', desc: 'Щит после тарана закрывает Орла, где бы вы ни были' },
    { id: 'pal_mirror', classId: 'paladin', from: 4, maxStacks: 2, name: 'Отражение', desc: 'Снаряды отскакивают от щита в тех, кто стрелял' },
    { id: 'pal_through', classId: 'paladin', from: 4, maxStacks: 2, name: 'Напролом', desc: 'Таран, убивший врага, сразу готов снова' },
    { id: 'pal_sky', classId: 'paladin', from: 7, maxStacks: 1, name: 'Небесный таран', desc: 'Таран кончается вспышкой и оглушает всех вокруг' },
    { id: 'pyro_sparks', classId: 'pyro', from: 1, maxStacks: 2, name: 'Искры', desc: 'Огонь перелетает дальше и даже через стены' },
    { id: 'pyro_ground', classId: 'pyro', from: 1, maxStacks: 2, name: 'Горячая земля', desc: 'Там, куда попал снаряд, ещё горит земля' },
    { id: 'pyro_panic', classId: 'pyro', from: 4, maxStacks: 2, name: 'Паника', desc: 'Горящие враги на миг перестают стрелять' },
    { id: 'pyro_embers', classId: 'pyro', from: 4, maxStacks: 2, name: 'Угли', desc: 'Сгоревший враг оставляет угли, и они жгут других' },
    { id: 'pyro_wave', classId: 'pyro', from: 7, maxStacks: 1, name: 'Огненный вал', desc: 'Когда горит целая толпа, по полю идёт волна огня' },
    { id: 'eng_pair', classId: 'techno', from: 1, maxStacks: 2, name: 'Напарник', desc: 'За танком едет вторая турель' },
    { id: 'eng_arm', classId: 'techno', from: 1, maxStacks: 2, name: 'Ремонтный рукав', desc: 'Окопавшиеся турели чинят танк рядом с собой' },
    { id: 'eng_wire', classId: 'techno', from: 4, maxStacks: 2, name: 'Проводка', desc: 'Ток между танком и турелями бьёт тех, кто его пересёк' },
    { id: 'eng_bait', classId: 'techno', from: 4, maxStacks: 2, name: 'Приманка', desc: 'Враги целятся в турели, а сломанная взрывается' },
    { id: 'eng_salvo', classId: 'techno', from: 7, maxStacks: 1, name: 'Общий залп', desc: 'Турели стреляют из вашей пушки вместе с вами' },
    { id: 'ice_head', classId: 'cryo_sniper', from: 1, maxStacks: 2, name: 'Холодная голова', desc: 'Если чуть отъехать, заряд не пропадёт' },
    { id: 'ice_shards', classId: 'cryo_sniper', from: 1, maxStacks: 2, name: 'Осколки', desc: 'Заряженный выстрел разлетается ледяными осколками' },
    { id: 'ice_cold', classId: 'cryo_sniper', from: 4, maxStacks: 2, name: 'Стужа', desc: 'Пока вы стоите, враги рядом замерзают' },
    { id: 'ice_ready', classId: 'cryo_sniper', from: 4, maxStacks: 2, name: 'Наготове', desc: 'Убьёте заряженным выстрелом, и следующий уже готов' },
    { id: 'ice_wall', classId: 'cryo_sniper', from: 7, maxStacks: 1, name: 'Сквозь стены', desc: 'Заряженный выстрел проходит сквозь стены' }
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
      name: 'Паладин Святилища',
      short: 'Паладин',
      icon: '🛡️',
      cost: 0,
      weaponStyle: 'standard',
      nativeStyles: ['standard', 'twin', 'shotgun', 'disc', 'ball'],
      weaponName: 'Освящённая 75-мм пушка',
      starterSkill: 'fan',
      role: 'Таранит и прикрывает Орла щитом',
      bonuses: { maxHp: 50, eagleMaxHp: 100, armor: 3, gun: 1.05 }
    },
    {
      id: 'pyro',
      name: 'Пиромант Осады',
      short: 'Пиромант',
      icon: '🔥',
      cost: 220,
      weaponStyle: 'flame',
      nativeStyles: ['flame', 'heavy', 'acid', 'rockets', 'mortar'],
      weaponName: 'Огнемёт Инквизиции',
      starterSkill: 'mortar',
      role: 'Огонь бежит от врага к врагу',
      bonuses: { splash: 22, fireDamagePct: 15 } // fireDamagePct: only while the cannon ignites targets
    },
    {
      id: 'techno',
      name: 'Штормовой Инженер',
      short: 'Инженер',
      icon: '⚡',
      cost: 480,
      weaponStyle: 'plasma',
      nativeStyles: ['plasma', 'gatling', 'lightning', 'beam', 'orb'],
      weaponName: 'Разрядник Теслы',
      starterSkill: 'turret',
      role: 'Турель едет следом и окапывается',
      bonuses: { maxTurrets: 1, cooldownReduction: 0.15, maxEnergy: 25 }
    },
    {
      id: 'cryo_sniper',
      name: 'Ледяной Снайпер',
      short: 'Снайпер',
      icon: '❄️',
      cost: 850,
      weaponStyle: 'frost',
      nativeStyles: ['frost', 'rail', 'drill', 'shard', 'harpoon'],
      weaponName: 'Крио-копьё Забвения',
      starterSkill: 'nova',
      role: 'Стоя копит выстрел сквозь всех',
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
    disc:    { color: '#ffd9a0', radius: 9, life: 3, hits: 1.8, trait: 'Возвращается', out: 0.6 }, // out: seconds until it turns back
    ball:    { color: '#ffb066', radius: 10, life: 2.6, hits: 1.25, trait: 'Отскакивает', bounces: 5, grow: 1.25 },
    rockets: { color: '#ff7a33', radius: 5, life: 1.6, hits: 1, trait: 'Находит цель', turn: 5.5, sight: 320 },
    mortar:  { color: '#ff8c33', radius: 8, life: 1, hits: 1.5, trait: 'Через стены', near: 90, far: 430, fire: 3, burn: 0.3 },
    beam:    { color: '#9a7bff', radius: 4, life: 0.1, hits: 1.3, trait: 'Луч', reach: 380, cold: 0.7, heat: 0.7, warm: 1.5 }, // damage grows from cold by heat in warm seconds
    orb:     { color: '#75c8ff', radius: 13, life: 3, hits: 1.7, trait: 'Бьёт вокруг', reach: 105, gap: 0.35, share: 0.4, most: 3 },
    shard:   { color: '#a8f4ff', radius: 6, life: 1.6, hits: 1.4, trait: 'Осколки', bits: 5, fan: 0.55, share: 0.45 },
    harpoon: { color: '#8fe9ff', radius: 5.5, life: 1.4, hits: 1.3, trait: 'Пригвождает', speed: 430, carry: 0.42, wall: 0.7, hold: 1.4 }
  };
  IS.DRILL = { bite: 0.5, gap: 0.22 }; // a bite of a stuck drill as a share of its hit, seconds between bites
  IS.WEAPON_STYLE_LABELS = {
    standard: 'Штурмовая', twin: 'Спаренная', shotgun: 'Картечь', flame: 'Огнемёт', heavy: 'Гаубица', acid: 'Кислотомёт',
    plasma: 'Плазма', lightning: 'Катушка', gatling: 'Гатлинг', frost: 'Крио-копьё', rail: 'Рельсотрон', drill: 'Ледяной бур',
    disc: 'Дискомёт', ball: 'Бомбарда', rockets: 'Ракетница', mortar: 'Мортира', beam: 'Лучемёт', orb: 'Шаровой разрядник',
    shard: 'Осколочник', harpoon: 'Гарпунная пушка'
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
    altars: { id: 'altars', goal: 'Разбейте кристаллы', why: 'За последним выйдет босс' },
    siege: { id: 'siege', goal: 'Защитите Орла', why: 'Босс придёт с последней волной' },
    escort: { id: 'escort', goal: 'Проводите Орла к порталу', why: 'Он едет, пока вы рядом' },
    forges: { id: 'forges', goal: 'Захватите горны', why: 'Встаньте в круг, и горн начнёт бить врагов' },
    hunt: { id: 'hunt', goal: 'Уничтожьте титанов', why: 'Они охотятся по одному, босс последний' },
    rescue: { id: 'rescue', goal: 'Освободите экипаж', why: 'Клетку открывают, когда рядом нет врагов' },
    hq: { id: 'hq', goal: 'Разбейте вражеский штаб', why: 'Оттуда идут отряды к Орлу' },
    run: { id: 'run', goal: 'Бегите к порталу', why: 'С юга поднимается лава' }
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
    altars: { crowd: 1, guard: 1, pay: 1.05, boss: 'Он идёт к Орлу' },
    siege: { crowd: 0, guard: 0.2, pay: 1.33, gold: 26, boss: 'Он идёт к Орлу' },
    escort: { crowd: 0.2, guard: 0.2, pay: 1.05, gold: 48, boss: 'Он перекрыл дорогу к порталу',
      groups: [0.68, 0.8, 0.92], // the crowd stands along the road, shares of the way, all far from the start of the Eagle
      ambush: [0.3, 0.6],              // here the road is closed and an ambush waits
      bossAt: 0.84, block: 62, wall: 12 },
    forges: { crowd: 0.35, guard: 1.8, pay: 1.26, gold: 36, boss: 'Он идёт гасить горны',
      damage: 0.3, range: 300, hp: 420, hpPower: 130 },
    hunt: { crowd: 0.35, guard: 0.35, pay: 1.8, gold: 50, boss: 'Он последний из титанов',
      first: 3, next: 40, soon: 3 },
    rescue: { crowd: 0.3, guard: 0.3, pay: 1.3, gold: 100, boss: 'Он сторожил клетку',
      guards: 3,                       // usual packs around the cage
      from: 80, to: 300,               // how far from the cage they stand
      away: 480,                       // how far from the start of the tank the cage is
      radius: 74, clear: 230, open: 1.6 }, // the tank stands so near, no enemy so near, for so many seconds
    hq: { crowd: 0.7, guard: 0.7, pay: 1.6, gold: 170, boss: 'Он вышел защищать штаб',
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
  IS.HQ_ROLE = { id: 'hq', name: 'Штаб врага', color: '#ff4a3d' };

  // desc: what the altar does now; bossDesc: what the boss gets if it is still standing
  IS.ALTAR_ROLES = {
    shield: { id: 'shield', name: 'Кристалл Щита', icon: '🛡️', color: '#63b8ff', desc: 'прикрывает остальные кристаллы', fell: 'Остальные остались без щита', bossDesc: 'у босса будет щит' },
    blood:  { id: 'blood',  name: 'Кристалл Крови', icon: '🩸', color: '#ff4268', desc: 'лечит врагов рядом', fell: 'Враги больше не лечатся', bossDesc: 'босс будет лечиться попаданиями' },
    wrath:  { id: 'wrath',  name: 'Кристалл Гнева', icon: '🔥', color: '#ff852b', desc: 'чаще шлёт отряды к Орлу', fell: 'Орла оставили в покое', bossDesc: 'босс будет быстрее' },
    abyss:  { id: 'abyss',  name: 'Кристалл Бездны', icon: '🌑', color: '#b56eff', desc: 'на этаже темно', fell: 'На этаже снова светло', bossDesc: 'босс будет бить кольцами Бездны' }
  };

  IS.BUILD_EVOLUTIONS = [
    {
      id: 'storm_net',
      name: '⚡ Грозовая Сеть',
      reqText: 'Дрон-спутник + Руна Шторма',
      desc: 'Дроны бьют молниями врагов рядом с собой.'
    },
    {
      id: 'meteor_rain',
      name: '☄️ Метеоритный Дождь',
      reqText: 'Огненная Аура + Руна Инферно',
      desc: 'Каждые 2.4 с на ближайшего врага падает метеор.'
    },
    {
      id: 'cryo_shatter_storm',
      name: '❄️ Осколочный Шторм',
      reqText: 'Сдвоенный Залп + Руна Мороза',
      desc: 'Замедленный враг при гибели разлетается на 6 осколков.'
    },
    {
      id: 'plague_harvest',
      name: '☣️ Чумная Жатва',
      reqText: 'Вампир Цитадели + Руна Чумы',
      desc: 'Кислота чинит танк и Орла и переходит с убитых на соседей.'
    }
  ];

  IS.ABYSS_MUTATIONS = [
    { id: 'split_kamikaze',    name: 'Деление Камикадзе', word: 'Из элиты вылетают камикадзе',  icon: '💣', desc: 'Убитая элита выпускает 2 камикадзе' },
    { id: 'vamp_elites',       name: 'Кровожадные Элиты', word: 'Элита лечится, попадая по вам',  icon: '🩸', desc: 'Элита лечится, попадая по вам' },
    { id: 'hyper_projectiles', name: 'Гипер-снаряды', word: 'Снаряды врагов быстрее',      icon: '⚡', desc: 'Снаряды врагов быстрее на 30%' },
    { id: 'explosive_death',   name: 'Посмертный Взрыв', word: 'Убитые враги взрываются',   icon: '🔥', desc: 'Убитые враги взрываются через 0.9 с' },
    { id: 'shielded_vanguard', name: 'Щиты Авангарда', word: 'У всех врагов щиты',     icon: '🛡️', desc: 'У всех врагов щит на 25% HP' },
    { id: 'double_patrol',     name: 'Двойной Штурм', word: 'Вдвое больше налётов, больше золота',      icon: '🚨', desc: 'Двойные налёты, волны и золото +35%' }
  ];

  // word: what a route card says about the rule. cost and gain with the numbers are in the hint over it;
  // verify_balance.js compares them with the rule.
  IS.RIFT_MODIFIERS = [
    {
      id: 'normal',
      name: 'Обычный спуск',
      icon: '🌀',
      cost: '',
      gain: '',
      mods: { enemyHpMult: 1.0, enemyDmgMult: 1.0, eliteMult: 1.0, lootBonus: 0, goldMult: 1.0, xpMult: 1.0 }
    },
    {
      id: 'mirror_ricochet',
      name: 'Зеркальный Рикошет',
      word: 'Снаряды рикошетят, редких вещей больше',
      icon: '🪞',
      cost: 'Все снаряды дважды отскакивают от стали',
      gain: 'Редкие вещи чаще, золото +25%',
      mods: { enemyHpMult: 1.05, enemyDmgMult: 1.05, eliteMult: 1.2, lootBonus: 30, goldMult: 1.25, xpMult: 1.20, mirrorRicochet: true }
    },
    {
      id: 'glass_world',
      name: 'Стеклянный Мир',
      word: 'Урон у всех вдвое выше, опыта больше',
      icon: '💎',
      cost: 'Весь урон ×2.2: и ваш, и вражеский',
      gain: 'Опыт +60%, золото +50%',
      mods: { enemyHpMult: 0.9, enemyDmgMult: 2.2, playerDmgMult: 2.2, eliteMult: 1.3, lootBonus: 20, goldMult: 1.50, xpMult: 1.60, glassWorld: true }
    },
    {
      id: 'blood_pact',
      name: 'Кровавый Договор',
      word: 'Танк чинят только убийства',
      icon: '🩸',
      cost: 'Ремкомплекты не работают',
      gain: 'Убийство чинит 10% прочности, золото +40%',
      mods: { enemyHpMult: 1.15, enemyDmgMult: 1.15, eliteMult: 1.5, lootBonus: 25, goldMult: 1.40, xpMult: 1.30, bloodPact: true }
    },
    {
      id: 'breakout',
      name: 'Прорыв из Окружения',
      word: 'Старт в тылу врага, сундуков больше',
      icon: '🚨',
      cost: 'Старт у портала, в тылу врага',
      gain: '2 золотых сундука, опыт +45%',
      mods: { enemyHpMult: 1.10, enemyDmgMult: 1.12, eliteMult: 1.6, lootBonus: 28, goldMult: 1.45, xpMult: 1.45, breakout: true, extraChests: 2 }
    },
    {
      id: 'abyss_dark',
      name: 'Затмение Бездны',
      word: 'Темно, враги крепче, опыта больше',
      icon: '🌑',
      cost: 'Темно, у врагов +20% HP',
      gain: 'Опыт +55%',
      mods: { enemyHpMult: 1.20, enemyDmgMult: 1.10, eliteMult: 1.3, lootBonus: 15, goldMult: 1.25, xpMult: 1.55, dark: true }
    },
    {
      id: 'iron_blitz',
      name: 'Штурмовой Блиц',
      word: 'Враги быстрее, сундуков больше',
      icon: '⚡',
      cost: 'Враги быстрее на 22%',
      gain: '2 золотых сундука, золото +60%',
      mods: { enemyHpMult: 1.05, enemyDmgMult: 1.12, enemySpdMult: 1.22, eliteMult: 1.3, lootBonus: 18, goldMult: 1.60, xpMult: 1.15, extraChests: 2 }
    }
  ];

  // Progressive Roguelite Weapon Unlocks (permanently unlocked across runs)
  IS.WEAPON_UNLOCKS = [
    { style: 'standard', name: 'Штурмовая пушка',       icon: '🔫', starter: true,  reqText: 'Открыто сразу' },
    { style: 'twin',     name: 'Спаренный автопулемёт', icon: '💥', starter: true,  reqText: 'Открыто сразу' },
    { style: 'heavy',    name: 'Осадная гаубица',       icon: '💣', starter: true,  reqText: 'Открыто сразу' },
    { style: 'shotgun',  name: 'Осадная картечница',    icon: '💢', reqType: 'kills',  reqVal: 20, reqText: 'Убить 20 врагов' },
    { style: 'flame',    name: 'Инферно-огнемёт',       icon: '🔥', reqType: 'bosses', reqVal: 1,  reqText: 'Победить босса' },
    { style: 'rail',     name: 'Штормовой рельсотрон',  icon: '⇶',  reqType: 'level',  reqVal: 4,  reqText: 'Достичь 4-го уровня' },
    { style: 'plasma',   name: 'Плазмомёт Теслы',       icon: '⚡', reqType: 'chests', reqVal: 4,  reqText: 'Открыть 4 сундука' },
    { style: 'frost',    name: 'Крио-копьё',            icon: '❄️', reqType: 'floor',  reqVal: 2,  reqText: 'Дойти до 2-го этажа' },
    { style: 'acid',     name: 'Чумной кислотомёт',     icon: '☣️', reqType: 'floor',  reqVal: 3,  reqText: 'Дойти до 3-го этажа' },
    { style: 'gatling',  name: 'Вулкан-Гатлинг',        icon: '🌀', reqType: 'bosses', reqVal: 2,  reqText: 'Победить 2 боссов' },
    { style: 'lightning', name: 'Грозовая катушка',     icon: '⚡', reqType: 'bosses', reqVal: 3,  reqText: 'Победить 3 боссов' },
    { style: 'drill',    name: 'Ледяной бур',           icon: '❄️', reqType: 'floor', reqVal: 3,  reqText: 'Дойти до 3-го этажа' },
    { style: 'disc',     name: 'Пильный дискомёт',      icon: '💥', reqType: 'bosses', reqVal: 4,  reqText: 'Победить 4 боссов' },
    { style: 'rockets',  name: 'Залповая ракетница',    icon: '🔥', reqType: 'bosses', reqVal: 5,  reqText: 'Победить 5 боссов' },
    { style: 'beam',     name: 'Призменный лучемёт',    icon: '⚡', reqType: 'bosses', reqVal: 5,  reqText: 'Победить 5 боссов' },
    { style: 'shard',    name: 'Ледяной осколочник',    icon: '❄️', reqType: 'bosses', reqVal: 6,  reqText: 'Победить 6 боссов' },
    { style: 'ball',     name: 'Крепостная бомбарда',   icon: '💣', reqType: 'bosses', reqVal: 7,  reqText: 'Победить 7 боссов' },
    { style: 'mortar',   name: 'Огненная мортира',      icon: '🔥', reqType: 'bosses', reqVal: 8,  reqText: 'Победить 8 боссов' },
    { style: 'orb',      name: 'Шаровой разрядник',     icon: '⚡', reqType: 'bosses', reqVal: 9,  reqText: 'Победить 9 боссов' },
    { style: 'harpoon',  name: 'Гарпунная пушка',       icon: '❄️', reqType: 'bosses', reqVal: 10, reqText: 'Победить 10 боссов' }
  ];

  // 5 Mythic Weapon Evolution Recipes — normalized base DPS (~1.35x Rare + signature mechanics & 2 tactical branches!)
  // Both cannons and the result belong to one class. rapid: fires like the gatling whatever its style is
  // The boss of every second floor leaves a unique item, the others a rare one (specs/unique-looks)
  IS.bossGivesUnique = function (floor) { return floor > 1 && (floor % 2 === 1 || floor % 10 === 0); };

  IS.FUSION_RECIPES = [
    {
      id: 'armageddon_volcano',
      inputs: ['flame', 'heavy'],
      name: 'Вулкан Армагеддона',
      icon: '☄️',
      style: 'heavy',
      desc: 'Ядра поджигают, криты ломают сталь.',
      base: { dmg: 54, rof: 1.30, projSpeed: 430, brickPower: 4, splash: 98, burn: true, critBreaksSteel: true, knockback: 24, count: 1, spread: 0 },
      affixes: [{ key: 'damagePct', value: 24 }, { key: 'splash', value: 22 }, { key: 'critChance', value: 12 }],
      branches: [
        { id: 'cataclysm', name: 'Катаклизм', word: 'Огромный взрыв, отбрасывает', desc: 'Радиус взрыва 128, +18% урона, отбрасывает', mods: { dmgMult: 1.18, splash: 128, knockback: 34 } },
        { id: 'barrage',   name: 'Шквал Магмы', word: 'Три ядра, стреляет чаще',      desc: '3 ядра слабее обычных, +18% скорострельности', mods: { dmgMult: 0.45, count: 3, spread: 0.16, rofMult: 1.18, splash: 78 } }
      ]
    },
    {
      id: 'zeus_lance',
      inputs: ['plasma', 'gatling'],
      name: 'Копьё Зевса',
      icon: '🌩️',
      style: 'lightning',
      desc: 'Луч пробивает врагов и бьёт молнией соседних.',
      base: { dmg: 42, rof: 1.75, projSpeed: 880, brickPower: 3, pierce: 4, chainLightning: 5, critBreaksSteel: true, count: 1, spread: 0 },
      affixes: [{ key: 'critChance', value: 14 }, { key: 'critDmg', value: 42 }, { key: 'skillPower', value: 28 }],
      branches: [
        { id: 'thunderlord', name: 'Владыка Бури', word: 'Молния по многим целям',  desc: 'Молния по 8 целям, +40% мощи умений', mods: { chainLightning: 8, extraAffix: { key: 'skillPower', value: 40 } } },
        { id: 'sky_sniper',  name: 'Снайпер Небес', word: 'Бьёт насквозь, криты сильнее', desc: 'Пробитие 7, +16% урона, +55% урона крита', mods: { pierce: 7, dmgMult: 1.16, extraAffix: { key: 'critDmg', value: 55 } } }
      ]
    },
    {
      id: 'blizzard_scatter',
      inputs: ['frost', 'rail'],
      name: 'Ледяной Шквал Бури',
      icon: '❄️',
      style: 'frost',
      desc: 'Веер осколков отбрасывает, криты замораживают.',
      base: { dmg: 10, rof: 1.55, projSpeed: 520, brickPower: 2, pierce: 2, chill: true, critFreeze: true, knockback: 24, count: 6, spread: 0.25 },
      affixes: [{ key: 'critChance', value: 14 }, { key: 'damagePct', value: 20 }, { key: 'fireRatePct', value: 12 }],
      branches: [
        { id: 'winter_storm', name: 'Вечная Зима', word: 'Широкий веер, отбрасывает',    desc: '8 осколков, сильнее отбрасывает, −15% урона', mods: { count: 8, dmgMult: 0.85, spread: 0.30, knockback: 32 } },
        { id: 'ice_needle',   name: 'Ледяная Игла', word: 'Кучный веер, бьёт насквозь',   desc: '4 осколка кучно, +45% урона, пробитие 5', mods: { count: 4, spread: 0.11, pierce: 5, dmgMult: 1.45 } }
      ]
    },
    {
      id: 'plague_shredder',
      inputs: ['flame', 'acid'],
      name: 'Чумной Шредер',
      icon: '☣️',
      style: 'acid',
      desc: 'Быстрая стрельба кислотой, пули рикошетят.',
      base: { dmg: 9.5, rof: 7.6, projSpeed: 590, brickPower: 2, rapid: true, acid: true, ricochet: 2, splash: 26, count: 1, spread: 0.09 },
      affixes: [{ key: 'lifesteal', value: 6 }, { key: 'fireRatePct', value: 16 }, { key: 'damagePct', value: 16 }],
      branches: [
        { id: 'ricochet_vortex', name: 'Вихрь Рикошетов', word: 'Стреляет чаще, больше рикошетов', desc: '+18% скорострельности, 4 рикошета', mods: { rofMult: 1.18, ricochet: 4 } },
        { id: 'plague_rain',     name: 'Чумной Дождь', word: 'Большой взрыв, лечит за урон',    desc: 'Радиус взрыва 52, +15% урона, +5% вампиризма', mods: { splash: 52, dmgMult: 1.15, extraAffix: { key: 'lifesteal', value: 5 } } }
      ]
    },
    {
      id: 'imperial_triplex',
      inputs: ['twin', 'standard'],
      name: 'Имперский Триплекс',
      icon: '👑',
      style: 'twin',
      desc: 'Залп из нескольких стволов: пробивает и рикошетит.',
      base: { dmg: 12, rof: 2.35, projSpeed: 600, brickPower: 2, pierce: 1, ricochet: 1, critChance: 16, count: 3, spread: 0.11 },
      affixes: [{ key: 'damagePct', value: 22 }, { key: 'critDmg', value: 38 }, { key: 'fireRatePct', value: 12 }],
      branches: [
        { id: 'five_barrels',   name: 'Пятиствол Императора', word: 'Пять стволов, стреляет чаще', desc: '5 стволов, −32% урона каждого, +12% скорострельности', mods: { count: 5, spread: 0.15, dmgMult: 0.68, rofMult: 1.12 } },
        { id: 'armor_arbiter',  name: 'Бронебойный Судья', word: 'Бьёт насквозь, криты ломают сталь',    desc: '3 ствола, пробитие 4, +18% урона, криты ломают сталь', mods: { count: 3, pierce: 4, critBreaksSteel: true, dmgMult: 1.18 } }
      ]
    }
  ];

  // Permanent Roguelite Citadel Base Upgrades (persist across runs + visually evolve your Sanctuary!)

  IS.BASE_UPGRADES = [
    {
      id: 'walls',
      name: 'Цитадель',
      maxLevel: 4,
      gloryCost: [45, 95, 165, 260],
      desc: 'Орёл и стены крепче'
    },
    {
      id: 'towers',
      name: 'Башни',
      maxLevel: 4,
      gloryCost: [55, 110, 180, 280],
      desc: 'Ставит башню у Орла',
      more: 'Башни сами стреляют по врагам'
    },
    {
      id: 'beacon',
      name: 'Маяк',
      maxLevel: 4,
      gloryCost: [40, 85, 150, 240],
      desc: 'Чинит Орла и ваш танк',
      more: 'Танк чинится, пока стоит рядом с Орлом'
    },
    {
      id: 'forge',
      name: 'Кузница',
      maxLevel: 4,
      gloryCost: [45, 95, 165, 260],
      desc: 'Дешевле в кузнице',
      more: 'И редкие вещи там попадаются чаще'
    },
    {
      id: 'vault',
      name: 'Сейф',
      maxLevel: 4,
      gloryCost: [40, 80, 140, 220],
      desc: 'Ещё место в сейфе',
      more: 'И даёт немного золота в начале этажа'
    }
  ];

  IS.BUILD_BLUEPRINTS = [
    { id: 'brick',  name: 'Кирпич',   icon: '🧱', art: 'ui_brick',    cost: 15, desc: 'Укрытие, 5 HP' },
    { id: 'steel',  name: 'Сталь',    icon: '🛡️', art: 'ui_steel',    cost: 45, desc: 'Обычные снаряды её не пробивают' },
    { id: 'mine',   name: 'Мина',     icon: '💣', art: 'ui_mine',     cost: 28, desc: 'Взрывается под врагом' },
    { id: 'turret', name: 'Турель',   icon: '🗼', art: 'base_towers', cost: 85, desc: 'Стоит до конца этажа. Можно поставить 4' }
  ];

  // ==================== BOSS TROPHIES (one per boss from floor 3; each changes a rule and has a price) ====================
  IS.TROPHY_FLOOR = 3;
  // boss: only this boss offers it. The boss of floor 1 gives no trophy, so his saw is a common one.
  // good, bad: the words on a card; gain, cost: the exact rule, in the hint over it
  IS.TROPHIES = [
    { id: 'saw',      name: 'Пила',               gain: 'Таран режет и сталь, а бьёт вдвое сильнее',             cost: 'Таран откатывается на 40% дольше',
      good: 'Таран режет сталь и бьёт вдвое сильнее', bad: 'Таран перезаряжается дольше' },
    { id: 'furnace',  name: 'Печь',               boss: 'moloch',           gain: 'Каждый 6-й выстрел добавляет снаряд мортиры',       cost: 'Танк на 10% медленнее',
      good: 'Иногда выстрел добавляет снаряд мортиры', bad: 'Танк медленнее' },
    { id: 'ice',      name: 'Вечный лёд',         boss: 'leviathan',        gain: 'Враги рядом с Орлом замедлены',                     cost: 'Огонь танка больше не поджигает',
      good: 'Рядом с Орлом враги медленнее', bad: 'Ваш огонь не поджигает', notFor: 'pyro' },
    { id: 'vat',      name: 'Чумной чан',         boss: 'behemoth',         gain: 'Убитые враги оставляют кислотную лужу',             cost: 'Лужа вредит и танку',
      good: 'Убитые враги оставляют кислоту', bad: 'Кислота вредит и вам' },
    { id: 'crown',    name: 'Железная корона',    boss: 'iron_lord',           gain: 'Убитая элита ещё 8 с воюет за вас',                cost: 'У элиты на 20% больше прочности',
      good: 'Убитая элита недолго воюет за вас', bad: 'Элита крепче' },
    { id: 'anchor',   name: 'Якорь',              boss: 'drowned_admiral',  gain: 'После секунды на месте выстрелы на 30% сильнее',           cost: 'На ходу выстрелы на 10% слабее',
      good: 'Если постоять на месте, выстрелы сильнее', bad: 'На ходу выстрелы слабее', notFor: 'cryo_sniper' },
    { id: 'sting',    name: 'Жало',               boss: 'dune_scorpion',    gain: 'Первый выстрел по целому врагу вдвое сильнее',          cost: 'Скорострельность ниже на 10%',
      good: 'Первый выстрел по врагу вдвое сильнее', bad: 'Пушка стреляет реже' },
    { id: 'coil',     name: 'Катушка',            boss: 'archon_tesla',     gain: 'Построенные стены бьют врагов током',         cost: 'Стройка дороже на 30%',
      good: 'Ваши стены бьют врагов током', bad: 'Стройка дороже' },
    { id: 'vow',      name: 'Обет',               boss: 'crimson_cardinal', gain: 'Ремкомплект чинит и Орла',                          cost: 'На один ремкомплект меньше',
      good: 'Ремкомплект чинит и Орла', bad: 'Ремкомплектов меньше' },
    { id: 'flywheel', name: 'Маховик',            boss: 'gear_juggernaut',  gain: 'Каждое убийство: +2% скорострельности, до 30%',     cost: 'Одно попадание по танку сбрасывает всё',
      good: 'С каждым убийством пушка стреляет чаще', bad: 'Попадание по танку сбрасывает всё' },
    { id: 'powder',   name: 'Пороховой погреб',   gain: 'Убитый враг взрывается и поджигает соседей',        cost: 'Танк получает на 10% больше урона',
      good: 'Убитый враг взрывается и жжёт соседей', bad: 'Урон по танку выше' },
    { id: 'sapper',   name: 'Сапёрная сумка',     gain: 'Таран оставляет за собой мину',                     cost: 'Таран тратит на 40% больше энергии',
      good: 'Таран оставляет мину', bad: 'Таран тратит больше энергии' },
    { id: 'stern',    name: 'Кормовое орудие',    gain: 'Каждый выстрел летит ещё и назад',                       cost: 'Вперёд снаряды на 10% слабее',
      good: 'Каждый выстрел летит ещё и назад', bad: 'Выстрел вперёд слабее' },
    { id: 'rime',     name: 'Иней',               gain: 'Крит замедляет врага',                              cost: 'Урон крита ниже на 20%',
      good: 'Крит замедляет врага', bad: 'Крит слабее' },
    { id: 'horn',     name: 'Охотничий рог',      gain: 'За убитую элиту: ремкомплект',                      cost: 'За обычных врагов ремкомплекта нет',
      good: 'За убитую элиту даётся ремкомплект', bad: 'С обычных врагов ремкомплектов нет' },
    { id: 'ransom',   name: 'Откуп',              gain: 'Треть урона по танку оплачивает золото',             cost: 'Единица урона стоит 1 золото',
      good: 'Золото оплачивает треть урона по танку', bad: 'Золото тает в бою' },
    { id: 'brink',    name: 'Последний рубеж',    gain: 'Прочность ниже трети: выстрелы на 40% сильнее',     cost: 'Ремкомплект чинит на треть меньше',
      good: 'Подбитый танк стреляет сильнее', bad: 'Ремкомплект чинит меньше' },
    { id: 'sentry',   name: 'Ледовый караул',     gain: 'Снаряды турелей замедляют врагов',                  cost: 'Урон турелей ниже на 20%',
      good: 'Турели замедляют врагов', bad: 'Турели бьют слабее' },
    { id: 'mirror',   name: 'Осколок зеркала',    gain: 'Отбитые щитом снаряды взрываются',                  cost: 'Щит откатывается на 30% дольше',
      good: 'Отбитые щитом снаряды взрываются', bad: 'Щит перезаряжается дольше' },
    { id: 'leash',    name: 'Цепь Орла',          gain: 'Рядом с Орлом умения откатываются в 1,5 раза быстрее', cost: 'Вдали от Орла: на 15% медленнее',
      good: 'Возле Орла умения перезаряжаются быстрее', bad: 'Вдали от Орла медленнее' },
    // Opened by contracts: they join from the next run and never in the Daily Run
    { id: 'pump',     contract: true, name: 'Кровавый насос',        gain: 'Каждое убийство чинит 2% прочности',             cost: 'Прочность танка ниже на 15%',
      good: 'Каждое убийство чинит танк', bad: 'Прочность танка ниже' },
    { id: 'core',     contract: true, name: 'Бронебойный сердечник', gain: 'Снаряды пробивают ещё двух врагов',              cost: 'Выстрелы на 12% слабее',
      good: 'Снаряды пробивают врагов насквозь', bad: 'Выстрелы слабее' },
    { id: 'rod',      contract: true, name: 'Громоотвод',            gain: 'Каждый 5-й выстрел бьёт током трёх врагов',      cost: 'Запас энергии меньше на 25%',
      good: 'Иногда выстрел бьёт врагов током', bad: 'Запас энергии меньше' },
    { id: 'clock',    contract: true, name: 'Часовой механизм',      gain: 'После умения пушка 3 с стреляет на 35% чаще',         cost: 'Умения тратят на 25% больше энергии',
      good: 'После умения пушка стреляет чаще', bad: 'Умения тратят больше энергии' },
    { id: 'surge',    contract: true, name: 'Разгон',                gain: 'После тарана следующий выстрел втрое сильнее',   cost: 'Сам таран бьёт вдвое слабее',
      good: 'После тарана выстрел втрое сильнее', bad: 'Сам таран слабее' },
    { id: 'purse',    contract: true, name: 'Казна',                 gain: 'За каждые 100 золота +2% урона, до 30%',         cost: 'В кузнице всё дороже на 25%',
      good: 'Чем больше золота, тем сильнее выстрелы', bad: 'В кузнице всё дороже' },
    { id: 'notches',  contract: true, webp: true, name: 'Зарубки на стволе',     gain: 'Каждый 10-й убитый враг перезаряжает все умения', cost: 'Сами умения откатываются на 25% дольше',
      good: 'Каждый десятый враг перезаряжает умения', bad: 'Сами умения перезаряжаются дольше' },
    { id: 'feather',  contract: true, webp: true, name: 'Перо Орла',             gain: 'Пока Орёл цел, выстрелы на 15% сильнее',         cost: 'Если Орёл повреждён, выстрелы на 10% слабее',
      good: 'Пока Орёл цел, выстрелы сильнее', bad: 'Если Орёл повреждён, выстрелы слабее' },
    { id: 'bottom',   contract: true, webp: true, name: 'Двойное дно',           gain: 'В каждом сундуке по две вещи',                   cost: 'Обычные враги вещей не роняют',
      good: 'В каждом сундуке по две вещи', bad: 'Обычные враги вещей не роняют' },
    { id: 'seal',     contract: true, webp: true, name: 'Пломба',                gain: 'Каждый этаж без покупок в кузнице: +5% урона, до 30%', cost: 'Любая покупка в кузнице срывает пломбу',
      good: 'Не покупаете в кузнице: выстрелы сильнее', bad: 'Любая покупка срывает пломбу' },
    { id: 'smoke',    contract: true, webp: true, name: 'Дымовая шашка',         gain: 'Таран оставляет дым, и враги 3 с целят в него',  cost: 'Таран откатывается на 30% дольше',
      good: 'Таран оставляет дым, враги теряют вас', bad: 'Таран перезаряжается дольше' }
  ];
  // What two trophies give only together
  IS.TROPHY_PAIRS = [
    { ids: ['vat', 'ice'],       text: 'Замедленному врагу лужа вредит вдвое' },
    { ids: ['vat', 'rime'],      text: 'Замедленному врагу лужа вредит вдвое' },
    { ids: ['vat', 'sentry'],    text: 'Замедленному врагу лужа вредит вдвое' },
    { ids: ['vat', 'powder'],    text: 'Лужа горит' },
    { ids: ['vat', 'coil'],      text: 'Ток из лужи бьёт ещё двух врагов' },
    { ids: ['mirror', 'powder'], text: 'Отбитые снаряды поджигают' },
    { ids: ['crown', 'powder'],  text: 'Союзная элита в конце взрывается' },
    { ids: ['saw', 'sapper'],    text: 'Таран оставляет вторую мину в конце' }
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
    { id: 'dry',     n: 1,   mode: 'run', text: 'Победите босса без ремкомплектов',                         reward: { trophy: 'pump' } },
    { id: 'paladin', n: 4,   mode: 'max', text: 'Дойдите Паладином до 4-го этажа',                          reward: { kit: 'paladin' },     tank: 'paladin' },
    { id: 'calm',    n: 1,   mode: 'run', text: 'Пройдите этаж, на котором Орёл не получил урона',          reward: { paint: 'temple' } },
    { id: 'ash',     n: 100, mode: 'sum', text: 'Сожгите 100 врагов',                                       reward: { paint: 'ash' } },
    { id: 'rail',    n: 1,   mode: 'run', text: 'Снайпером убейте 3 врагов одним выстрелом рельсотрона', reward: { trophy: 'core' }, tank: 'cryo_sniper' },
    { id: 'quick',   n: 1,   mode: 'run', text: 'Победите Молоха быстрее чем за минуту',                    reward: { paint: 'coal' } },
    { id: 'mythic',  n: 1,   mode: 'run', text: 'Соберите мифическую пушку в Кубе',                         reward: { trophy: 'rod' } },
    { id: 'pyro',    n: 5,   mode: 'max', text: 'Дойдите Пиромантом до 5-го этажа',                         reward: { kit: 'pyro' },        tank: 'pyro' },
    { id: 'techno',  n: 5,   mode: 'max', text: 'Дойдите Инженером до 5-го этажа',                          reward: { kit: 'techno' },      tank: 'techno' },
    { id: 'sniper',  n: 5,   mode: 'max', text: 'Дойдите Снайпером до 5-го этажа',                          reward: { kit: 'cryo_sniper' }, tank: 'cryo_sniper' },
    { id: 'thaw',    n: 1,   mode: 'run', text: 'Победите Левиафана, ни разу не замёрзнув',                 reward: { paint: 'polar' } },
    { id: 'pact',    n: 2,   mode: 'run', text: 'Пройдите 2 этажа с «Кровавым Договором» за один рейд',    reward: { paint: 'crimson' } },
    { id: 'guard',   n: 1,   mode: 'run', text: 'Победите босса с 5-го этажа, сохранив Орла почти целым', more: 'У Орла должно остаться не меньше 90% прочности', reward: { trophy: 'clock' } },
    { id: 'hard5',   n: 1,   mode: 'run', text: 'Победите босса 5-го этажа на «Тяжёлой»',                   reward: { paint: 'steel' } },
    { id: 'throne',  n: 1,   mode: 'run', text: 'Победите босса 10-го этажа',                               reward: { paint: 'gold' } },
    { id: 'ram',     n: 1,   mode: 'run', text: 'Убейте элиту тараном',                                     reward: { trophy: 'surge' },    hint: 'Танку не всегда нужна пушка' },
    { id: 'purse',   n: 1,   mode: 'run', text: 'Держите при себе 1000 золота',                             reward: { trophy: 'purse' },    hint: 'Полный кошель тоже оружие' },
    { id: 'proud',   n: 2,   mode: 'run', text: 'Откажитесь от двух трофеев за один рейд',                 reward: { paint: 'ghost' },     hint: 'Гордый уходит с пустыми руками' },
    // The second half (specs/more-contracts)
    { id: 'crystals', n: 1,  mode: 'run', text: 'Победите босса, не разбив ни одного кристалла',            reward: { trophy: 'notches' } },
    { id: 'rams',    n: 30,  mode: 'sum', text: 'Паладином убейте тараном 30 врагов',                       reward: { kit: 'disc' },        tank: 'paladin' },
    { id: 'rescue',  n: 3,   mode: 'sum', text: 'Освободите экипаж из клетки три раза',                     reward: { paint: 'forest' } },
    { id: 'escort',  n: 1,   mode: 'run', text: 'Проводите Орла к порталу без единой царапины',             reward: { trophy: 'feather' } },
    { id: 'forges',  n: 1,   mode: 'run', text: 'Победите босса, пока горят все горны',                     reward: { paint: 'rust' } },
    { id: 'blaze',   n: 1,   mode: 'run', text: 'Пиромантом подожгите сразу 6 врагов',                      reward: { kit: 'rockets' },     tank: 'pyro' },
    { id: 'crew',    n: 50,  mode: 'sum', text: 'Турелями Инженера убейте 50 врагов',                       reward: { kit: 'orb' },         tank: 'techno' },
    { id: 'still',   n: 40,  mode: 'sum', text: 'Снайпером убейте 40 врагов заряженным выстрелом',          reward: { kit: 'harpoon' },     tank: 'cryo_sniper' },
    { id: 'set',     n: 1,   mode: 'run', text: 'Наденьте полный комплект',                                 reward: { trophy: 'bottom' } },
    { id: 'hq',      n: 1,   mode: 'run', text: 'Победите босса раньше, чем падёт его штаб',                reward: { eagle: 'bronze' } },
    { id: 'lava',    n: 1,   mode: 'run', text: 'Убегите от лавы, ни разу не обжёгшись',                    reward: { eagle: 'black' } },
    { id: 'thrift',  n: 1,   mode: 'run', text: 'Победите босса 5-го этажа, ничего не купив в кузнице',     reward: { trophy: 'seal' } },
    { id: 'relics',  n: 1,   mode: 'run', text: 'Наденьте три уникальные вещи сразу',                       reward: { paint: 'tiger' } },
    { id: 'hard10',  n: 1,   mode: 'run', text: 'Победите босса 10-го этажа на «Тяжёлой»',                  reward: { eagle: 'steel' } },
    { id: 'four',    n: 4,   mode: 'each', text: 'Пройдите 10 этажей каждым из четырёх танков',             reward: { eagle: 'marble' } },
    { id: 'barrel',  n: 1,   mode: 'run', text: 'Убейте трёх врагов одной бочкой',                          reward: { paint: 'winter' },    hint: 'Не каждый выстрел нужен врагу' },
    { id: 'rival',   n: 1,   mode: 'run', text: 'Уничтожьте танк соперника',                                reward: { trophy: 'smoke' },    hint: 'Двоим здесь тесно' },
    { id: 'convoy',  n: 1,   mode: 'run', text: 'Остановите золотой конвой',                                reward: { paint: 'snake' },     hint: 'Золото любит быстрых' }
  ];
  // Other starts for a tank: a cannon of its own kind and another first skill, equal strength.
  // The first one has the id of its tank. dmgMult levels the damage with the usual start.
  IS.KITS = {
    paladin: [
      { id: 'paladin', name: 'Штурмовик', style: 'shotgun', skill: 'shield', weaponName: 'Картечница штурмовика', dmgMult: 1.25 },
      { id: 'disc', name: 'Пильщик', style: 'disc', skill: 'overcharge', weaponName: 'Дискомёт пильщика', dmgMult: 1 }
    ],
    pyro: [
      { id: 'pyro', name: 'Осадный', style: 'heavy', skill: 'fan', weaponName: 'Гаубица осады', dmgMult: 1.04 },
      { id: 'rockets', name: 'Ракетчик', style: 'rockets', skill: 'shield', weaponName: 'Полевая ракетница', dmgMult: 0.97 }
    ],
    techno: [
      { id: 'techno', name: 'Грозовой', style: 'lightning', skill: 'overcharge', weaponName: 'Грозовая катушка', dmgMult: 1.1 },
      { id: 'orb', name: 'Шаровой', style: 'orb', skill: 'mortar', weaponName: 'Полевой разрядник', dmgMult: 1.05 }
    ],
    cryo_sniper: [
      { id: 'cryo_sniper', name: 'Рельсовый', style: 'rail', skill: 'mortar', weaponName: 'Полевой рельсотрон', dmgMult: 0.86 },
      { id: 'harpoon', name: 'Гарпунщик', style: 'harpoon', skill: 'fan', weaponName: 'Гарпун охотника', dmgMult: 0.96 }
    ]
  };
  IS.kit = function (id) {
    return Object.keys(IS.KITS).reduce(function (all, tank) { return all.concat(IS.KITS[tank]); }, []).find(function (k) { return k.id === id; }) || null;
  };
  // Another metal for the Eagle: the same coat as a paint of a tank
  IS.EAGLES = [
    { id: 'bronze', name: 'Бронзовый Орёл',  color: '#8a5a34', light: 1.25 },
    { id: 'steel',  name: 'Стальной Орёл',   color: '#7b8794', light: 1.35 },
    { id: 'black',  name: 'Чёрный Орёл',     color: '#3a3940', light: 0.9 },
    { id: 'marble', name: 'Мраморный Орёл',  color: '#d9d4c8', light: 1.7 }
  ];
  IS.eagle = function (id) {
    return IS.EAGLES.find(function (e) { return e.id === id; }) || null;
  };
  // color: the coat over the armour, muted as army paint is; light: how much the metal under it is lightened. cost: for Glory.
  IS.PAINTS = [
    { id: 'temple',  name: 'Храмовая',  color: '#52705f', light: 1.35 },
    { id: 'ash',     name: 'Пепельная', color: '#7d786f', light: 1.3 },
    { id: 'coal',    name: 'Угольная',  color: '#46454a', light: 1.0 },
    { id: 'polar',   name: 'Полярная',  color: '#b4bec1', light: 1.45 },
    { id: 'crimson', name: 'Багровая',  color: '#7e2a26', light: 1.3 },
    { id: 'steel',   name: 'Стальная',  color: '#4c627c', light: 1.4 },
    { id: 'gold',    name: 'Золотая',   color: '#a07d34', light: 1.4 },
    { id: 'ghost',   name: 'Призрачная', color: '#5f5478', light: 1.4 },
    // art: a pattern from assets/paints in place of one colour
    { id: 'forest',  name: 'Лесная',    art: 'forest', light: 1.5 },
    { id: 'rust',    name: 'Ржавая',    art: 'rust', light: 1.45 },
    { id: 'tiger',   name: 'Тигровая',  art: 'tiger', light: 1.4 },
    { id: 'winter',  name: 'Зимняя',    art: 'winter', light: 1.35 },
    { id: 'snake',   name: 'Змеиная',   art: 'snake', light: 1.4 },
    { id: 'marsh',   name: 'Болотная',  color: '#5c6236', light: 1.35, cost: 400 },
    { id: 'sand',    name: 'Песчаная',  color: '#a08760', light: 1.4, cost: 700 },
    { id: 'amber',   name: 'Янтарная',  color: '#9c5626', light: 1.35,  cost: 1200 }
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
      name: 'Комплект Пекла',
      of: 'Пекла',
      color: '#ff6e2e',
      art: 'tal_fire_aura',
      bonus2Title: 'Пылающий След',
      bonus2Desc: 'Танк на ходу поджигает врагов рядом. Радиус взрыва +25%.',
      bonus4Title: 'Детонация Пепла',
      bonus4Desc: 'Горящий враг при гибели взрывается: 140% урона, поджигает соседей.'
    },
    storm: {
      id: 'storm',
      name: 'Комплект Грозы',
      of: 'Грозы',
      color: '#66b8ff',
      art: 'tal_chain',
      bonus2Title: 'Грозовой Рывок',
      bonus2Desc: 'Таран бьёт молниями вокруг и оглушает на 1.1 с. Его откат −25%.',
      bonus4Title: 'Матрица Теслы',
      bonus4Desc: 'Каждые 2.2 с молния бьёт 3 врагов. Умения дешевле на 25%.'
    },
    citadel: {
      id: 'citadel',
      name: 'Комплект Цитадели',
      of: 'Цитадели',
      color: '#ffd85e',
      art: 'base_walls',
      bonus2Title: 'Благословение Орла',
      bonus2Desc: 'Рядом с Орлом: +22% урона, −20% урона по танку. Каждый 3-й выстрел чинит Орла на 12 HP.',
      bonus4Title: 'Несокрушимый Бастион',
      bonus4Desc: 'Турели стреляют чаще на 45%. Раз в 8 с барьер гасит удар.'
    },
    abyss: {
      id: 'abyss',
      name: 'Комплект Пустоты',
      of: 'Пустоты',
      color: '#d175ff',
      art: 'ui_rift',
      bonus2Title: 'Жатва Крови',
      bonus2Desc: '+10% вампиризма, +18% шанса крита. После крита враг получает +25% урона.',
      bonus4Title: 'Эхо Пустоты',
      bonus4Desc: 'Каждый 4-й выстрел: ещё 3 снаряда сквозь стены, 130% урона.'
    }
  };
  IS.ITEM_SET_IDS = ['inferno', 'storm', 'citadel', 'abyss'];

  // ==================== HAND-PAINTED GOTHIC ART ICON REGISTRY ====================
  var RECIPE_ART = {
    armageddon_volcano: 'evo_armageddon',
    zeus_lance: 'evo_zeus',
    blizzard_scatter: 'evo_blizzard',
    plague_shredder: 'evo_plague',
    imperial_triplex: 'evo_imperial'
  };
  var WEAPON_ART = {
    standard: 'wpn_standard',
    twin: 'wpn_twin',
    heavy: 'wpn_heavy',
    shotgun: 'wpn_shotgun',
    flame: 'wpn_flame',
    rail: 'wpn_rail',
    plasma: 'wpn_plasma',
    lightning: 'wpn_plasma',
    frost: 'wpn_frost',
    drill: 'wpn_frost', shard: 'wpn_frost', harpoon: 'wpn_rail',
    disc: 'wpn_shotgun', ball: 'wpn_heavy', rockets: 'wpn_flame', mortar: 'wpn_heavy', beam: 'wpn_plasma', orb: 'wpn_plasma',
    acid: 'wpn_acid',
    gatling: 'wpn_gatling'
  };
  var SLOT_ART = {
    cannon: 'slot_cannon',
    hull: 'slot_hull',
    tracks: 'slot_tracks',
    relic: 'slot_relic'
  };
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
    wpn_rail: 'wpn_rail', wpn_gatling: 'wpn_gatling', wpn_flame: 'tal_fire_aura', wpn_frost: 'skill_nova', wpn_acid: 'item_gun_acid',
    ui_repair: 'tab_repair', ui_rift: 'tile_rift', ui_glory: 'ui_glory', ui_chest: 'item_chest', base_walls: 'tile_home', base_towers: 'skill_turret', crest: 'item_eagle'
  };
  var CREW_ART = {
    commander: 'crew_commander',
    gunner: 'crew_gunner',
    driver: 'crew_mechanic',
    mechanic: 'crew_mechanic',
    loader: 'crew_loader'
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
  var RIFT_ART = {
    normal: 'ui_rift',
    mirror_ricochet: 'wpn_rail',
    glass_world: 'evo_blizzard',
    blood_pact: 'tal_vamp',
    breakout: 'tal_wallbreaker',
    abyss_dark: 'ui_skull',
    iron_blitz: 'tal_overdrive'
  };
  var MODE_ART = {
    altars: 'base_beacon',
    siege: 'base_walls',
    escort: 'crest',
    forges: 'base_forge',
    hunt: 'ui_skull',
    rescue: 'ui_skull',
    hq: 'ui_skull',
    run: 'crest'
  };
  var EMOJI_ART = {
    '🛡️': 'slot_hull', '🛡': 'slot_hull',
    '🔥': 'wpn_flame', '🌋': 'evo_armageddon',
    '⚡': 'tal_chain', '🌩️': 'evo_zeus', '🌩': 'evo_zeus',
    '❄️': 'wpn_frost', '❄': 'wpn_frost',
    '☣️': 'wpn_acid', '☣': 'wpn_acid',
    '🔫': 'wpn_standard', '💥': 'tal_explosive', '💢': 'wpn_shotgun',
    '💣': 'ui_mine', '☄️': 'tal_mortar', '☄': 'tal_mortar',
    '🎯': 'wpn_rail', '⚙️': 'tal_overdrive', '⚙': 'tal_overdrive',
    '🩸': 'tal_vamp', '💚': 'tal_vamp', '❤️': 'tal_vamp',
    '💎': 'evo_blizzard', '🔋': 'slot_relic', '🔮': 'ui_cube',
    '🧱': 'ui_brick', '🗼': 'base_towers', '🏰': 'base_walls',
    '🏦': 'base_vault', '⚒️': 'base_forge', '⚒': 'base_forge',
    '🔧': 'ui_repair', '🔒': 'ui_lock', '🏆': 'ui_glory',
    '🦅': 'crest', '💀': 'ui_skull', '🌀': 'ui_rift',
    '🌑': 'ui_rift', '🚨': 'tal_wallbreaker', '🛸': 'tal_drone',
    '💨': 'slot_tracks', '🌪️': 'evo_plague', '🌪': 'evo_plague',
    '⚔️': 'slot_cannon', '⚔': 'slot_cannon', '✨': 'base_beacon',
    '👑': 'evo_imperial', '✦': 'base_beacon', '★': 'ui_glory',
    '⛩️': 'base_beacon', '🚂': 'crest', '🪞': 'wpn_rail',
    '🎲': 'ui_chest', '🪖': 'slot_hull', '⏱️': 'wpn_frost',
    '⇶': 'wpn_rail', '🧬': 'ui_rift', '🎖️': 'crew_commander'
  };
  // Signs that systems draw as colour pictures. Written as codes: no emoji in the source.
  var EMOJI_RX = /(?:[\uD83C-\uD83E][\uDC00-\uDFFF]|[\u231A\u231B\u23E9-\u23FA\u2600-\u2604\u2614\u2615\u2620-\u2623\u2638\u2692-\u2699\u26A0\u26A1\u26CF-\u26FD\u2728\u2744\u2747\u2763\u2764\u267B\u2B06\u2B07]|[\u2190-\u2BFF]\uFE0F)[\uFE0F\u200D]*/g;
  var canvasImgCache = {};

  IS.Icons = {
    path: function (id) {
      return 'assets/icons/' + (id || 'crest') + '.jpg';
    },
    img: function (id, cls, alt) {
      return '<img class="art-icon' + (cls ? (' ' + cls) : '') + '" src="assets/icons/' + (id || 'crest') + '.jpg" alt="' + (alt || '') + '" draggable="false">';
    },
    itemId: function (item) {
      if (!item) return 'slot_cannon';
      if (item.recipeId && RECIPE_ART[item.recipeId]) return RECIPE_ART[item.recipeId];
      if (item.slot === 'cannon') return WEAPON_ART[item.style] || 'wpn_standard';
      return SLOT_ART[item.slot] || 'slot_cannon';
    },
    item: function (item, cls) {
      return IS.Icons.img(IS.Icons.itemId(item), cls, item ? item.name : '');
    },
    // A large picture of a unique item or of the kind of the item: the ones of the field are made for 40 pixels and blur here
    itemSrc: function (item) {
      if (item.recipeId && RECIPE_ART[item.recipeId]) return IS.Icons.path(RECIPE_ART[item.recipeId]);
      var own = IS.Loot.UNIQUES.some(function (u) { return u.uniqueId === item.uniqueId; });
      return 'assets/icons/item_' + (own ? item.uniqueId : IS.Sprites.kindOf(item)) + '.png';
    },
    itemPicture: function (item) {
      if (item.recipeId && RECIPE_ART[item.recipeId]) return IS.Icons.img(RECIPE_ART[item.recipeId], 'item-picture on-black', item.name);
      return '<img class="item-picture" src="' + IS.Icons.itemSrc(item) + '" alt="' + item.name + '" draggable="false">';
    },
    weapon: function (style, cls) { return IS.Icons.img(WEAPON_ART[style] || 'wpn_standard', cls); },
    recipe: function (id, cls) { return IS.Icons.img(RECIPE_ART[id] || 'ui_cube', cls); },
    slot: function (slotId, cls) { return IS.Icons.img(SLOT_ART[slotId] || 'slot_cannon', cls); },
    classPortrait: function (id, cls) { return IS.Icons.img(CLASS_ART[id] || 'class_paladin', cls); },
    crew: function (id, cls) { return IS.Icons.img(CREW_ART[id] || 'crew_commander', cls); },
    trick: function (id, cls) { return IS.Icons.img('trick_' + id, cls + ' on-black'); },
    crewSrc: function (id) { return 'assets/icons/' + (CREW_ART[id] || 'crew_commander') + '.jpg'; },
    base: function (id, cls) { return IS.Icons.img(BASE_ART[id] || 'base_walls', cls); },
    talent: function (id, cls) { var art = TALENT_ART[id] || 'tal_' + id; return BARE_ART[art] ? IS.Icons.bare(art, cls) : IS.Icons.img(art, cls + ' on-black'); },
    skill: function (id, cls) { return IS.Icons.img('skill_' + id, cls); },
    // The same picture without a background, for a card or a panel
    bare: function (id, cls) { return '<img class="art-icon bare ' + cls + '" src="assets/icons/' + (BARE_ART[id] || id) + '.png" alt="" draggable="false">'; },
    // A small one in a line of text
    sign: function (id) { return BARE_ART[id] ? IS.Icons.bare(id, 'xs') : IS.Icons.img(id, 'xs on-black'); },
    skillPicture: function (id, cls) { return IS.Icons.bare('skill_' + id, cls); },
    boss: function (id, cls) { return IS.Icons.img('boss_' + id, cls); },
    trophy: function (id, cls) {
      var t = IS.trophy(id) || {}, html = IS.Icons.img('trophy_' + id, cls, t.name);
      return t.webp ? html.replace('.jpg"', '.webp"') : html;
    },
    tankUpgrade: function (id, cls) { return IS.Icons.bare(TANK_UPG_ART[id] || 'slot_cannon', cls); },
    rune: function (id, cls) { return IS.Icons.img('rune_' + id, cls + ' on-black'); },
    rift: function (id, cls) { return IS.Icons.img(RIFT_ART[id] || 'ui_rift', cls); },
    mode: function (id, cls) { return IS.Icons.img(MODE_ART[id] || 'base_beacon', cls); },
    set: function (setId, cls) {
      var s = IS.ITEM_SETS && IS.ITEM_SETS[setId];
      return s ? IS.Icons.bare(s.art, cls) : IS.Icons.img('ui_cube', cls);
    },
    mapEmoji: function (em) {
      return EMOJI_ART[em] || 'base_beacon';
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
