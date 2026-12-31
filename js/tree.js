window.IronSanctuary = window.IronSanctuary || {};

(function (IS) {
  var say = IS.say;
  // 5 Socketable Weapon Runes
  IS.WEAPON_RUNES = [
    {
      id: 'inferno',
      name: say('Руна Инферно'),
      word: say('Руна поджигает'),
      icon: '🔥',
      color: '#ff6e2e',
      cost: 145,
      desc: say('Выстрелы поджигают, +24 к радиусу взрыва.')
    },
    {
      id: 'frost',
      name: say('Руна Мороза'),
      word: say('Руна замедляет'),
      icon: '❄️',
      color: '#7af5ff',
      cost: 145,
      desc: say('Выстрелы замедляют врагов на 45%, +10% шанса крита.')
    },
    {
      id: 'storm',
      name: say('Руна Шторма'),
      word: say('Руна бьёт молнией'),
      icon: '⚡',
      color: '#a87cff',
      cost: 175,
      desc: say('+1 цепная молния, +12% скорострельности.')
    },
    {
      id: 'plague',
      name: say('Руна Чумы'),
      word: say('Руна разъедает броню'),
      icon: '☣️',
      color: '#8cff47',
      cost: 175,
      desc: say('Кислота: урон со временем, броня врага вдвое слабее, +22% урона.')
    },
    {
      id: 'blood',
      name: say('Руна Вампира'),
      word: say('Руна лечит за урон'),
      icon: '💀',
      color: '#ff4268',
      cost: 210,
      desc: say('+6% вампиризма, +1 пробитие.')
    }
  ];

  // ==================== MASSIVE GALAXY CONSTELLATION TREE (125 NODES · 8 KEYSTONES!) ====================
  var NODES = [];
  var EDGES = [];
  var DEG = Math.PI / 180;

  function polar(deg, r) {
    return {
      x: Math.round(Math.cos(deg * DEG) * r),
      y: Math.round(Math.sin(deg * DEG) * r)
    };
  }

  // The text of a node is made from its effects, so it can not promise anything else.
  // p: percent, x: share shown as percent, minus: a value that lowers something.
  function num(v) {
    return (v < 0 ? '−' : '+') + String(+Math.abs(v).toFixed(2));
  }
  var EFFECT_TEXT = {
    damagePct: function (v) { return say('{n}% урона пушки', { n: num(v) }); },
    fireRatePct: function (v) { return say('{n}% скорострельности', { n: num(v) }); },
    projCount: function (v) { return say.n('{n} снаряд|{n} снаряда|{n} снарядов', v, num(v)); },
    brickPower: function (v) { return say('{n} к урону по кирпичу', { n: num(v) }); },
    critChance: function (v) { return say('{n}% шанса крита', { n: num(v) }); },
    critDmg: function (v) { return say('{n}% урона крита', { n: num(v) }); },
    splash: function (v) { return say('{n} к радиусу взрыва', { n: num(v) }); },
    pierce: function (v) { return say.n('{n} пробитие|{n} пробития|{n} пробитий', v, num(v)); },
    ricochet: function (v) { return say.n('{n} рикошет|{n} рикошета|{n} рикошетов', v, num(v)); },
    projSpeed: function (v) { return say('{n} к скорости снарядов', { n: num(v) }); },
    chainLightning: function (v) { return say.n('{n} цепная молния|{n} цепные молнии|{n} цепных молний', v, num(v)); },
    bossAltarBonus: function (v) { return say('{n}% урона боссам и кристаллам', { n: num(v * 100) }); },
    burn: function () { return say('выстрелы поджигают'); },
    chill: function () { return say('выстрелы замедляют'); },
    acid: function () { return say('выстрелы разъедают броню'); },
    critBreaksSteel: function () { return say('криты ломают сталь'); },
    skillPower: function (v) { return say('{n}% мощи умений', { n: num(v) }); },
    cooldownReduction: function (v) { return say('{n}% отката умений', { n: num(-v * 100) }); },
    maxEnergy: function (v) { return say('{n} энергии', { n: num(v) }); },
    energyRegen: function (v) { return say('{n} энергии/с', { n: num(v) }); },
    shieldPowerBonus: function (v) { return say('{n}% прочности щита', { n: num(v * 100) }); },
    maxTurretsBonus: function (v) { return say.n('{n} турель|{n} турели|{n} турелей', v, num(v)); },
    turretDmgBonus: function (v) { return say('{n}% урона турелей', { n: num(v * 100) }); },
    maxHp: function (v) { return say('{n} HP', { n: num(v) }); },
    armor: function (v) { return say('{n} брони', { n: num(v) }); },
    hpRegen: function (v) { return say('{n} HP/с', { n: num(v) }); },
    maxFlaskBonus: function (v) { return say.n('{n} ремкомплект|{n} ремкомплекта|{n} ремкомплектов', v, num(v)); },
    thornsReflect: function (v) { return say('отражает {n}% урона', { n: num(v * 100).slice(1) }); },
    eagleAura: function (v) { return say('Орлу {n} HP/с', { n: num(v) }); },
    eagleDmgReduction: function (v) { return say('Орлу {n}% урона', { n: num(-v * 100) }); },
    moveSpeed: function (v) { return say('{n} к скорости', { n: num(v) }); },
    moveSpeedPct: function (v) { return say('{n}% скорости', { n: num(v) }); },
    dodgeChance: function (v) { return say('{n}% уклонения', { n: num(v) }); },
    dashCdReduction: function (v) { return say('{n}% отката тарана', { n: num(-v * 100) }); },
    dashDmgPct: function (v) { return say('{n}% урона тарана', { n: num(v) }); },
    lifesteal: function (v) { return say('{n}% вампиризма', { n: num(v) }); }
  };
  // What a keystone does besides its numbers (PlayerTank.recomputeStats, _spendSkillCost)
  var KEYSTONE_TEXT = {
    blood_magic: say('умения тратят 8% HP вместо энергии'),
    iron_colossus: say('броня ×2, танк не замедляется и не уклоняется'),
    pierce_horizon: say('рикошетов нет'),
    glass_cannon: say('−30% HP'),
    phantom_vortex: say('−35% брони')
  };

  function describe(effects) {
    var parts = [];
    for (var key in effects) {
      if (EFFECT_TEXT[key]) parts.push(EFFECT_TEXT[key](effects[key]));
    }
    if (KEYSTONE_TEXT[effects.keystone]) parts.push(KEYSTONE_TEXT[effects.keystone]);
    return say.line(parts.join(', '));
  }

  function addNode(id, deg, r, size, branch, icon, name, effects) {
    var pt = (r === 0) ? { x: 0, y: 0 } : polar(deg, r);
    NODES.push({
      id: id,
      x: pt.x,
      y: pt.y,
      size: size,
      branch: branch,
      icon: icon,
      name: name,
      desc: id === 'origin' ? '' : describe(effects),
      effects: effects || {}
    });
  }

  function link(a, b) {
    EDGES.push([a, b]);
  }

  // Build an 8-node Archetype Wheel (entry -> left/right arms -> mid notables -> apex -> Keystone!)
  function addWheel(cfg) {
    var base = cfg.deg;
    var br = cfg.branch;
    var p = cfg.prefix;
    // Entry hub (r=255)
    addNode(p + '_e', base, 255, 'small', br, cfg.entry[0], cfg.entry[1], cfg.entry[2]);
    // Left arm (r=335, 420)
    addNode(p + '_l1', base - 9.5, 335, 'small', br, cfg.l1[0], cfg.l1[1], cfg.l1[2]);
    addNode(p + '_l2', base - 8.0, 422, 'notable', br, cfg.l2[0], cfg.l2[1], cfg.l2[2]);
    // Right arm (r=335, 420)
    addNode(p + '_r1', base + 9.5, 335, 'small', br, cfg.r1[0], cfg.r1[1], cfg.r1[2]);
    addNode(p + '_r2', base + 8.0, 422, 'notable', br, cfg.r2[0], cfg.r2[1], cfg.r2[2]);
    // Center core small node inside wheel (r=358)
    addNode(p + '_c', base, 358, 'small', br, cfg.center[0], cfg.center[1], cfg.center[2]);
    // Wheel apex notable (r=478)
    addNode(p + '_ap', base, 478, 'notable', br, cfg.apex[0], cfg.apex[1], cfg.apex[2]);
    // Outer Build-Defining Keystone (r=568)
    addNode(cfg.keyId, base, 568, 'keystone', br, cfg.key[0], cfg.key[1], cfg.key[2]);

    // Connect trunk -> entry -> wheel arms -> apex -> keystone
    link(cfg.parentId, p + '_e');
    link(p + '_e', p + '_l1');
    link(p + '_e', p + '_r1');
    link(p + '_e', p + '_c');
    link(p + '_l1', p + '_l2');
    link(p + '_r1', p + '_r2');
    link(p + '_c', p + '_l2');
    link(p + '_c', p + '_r2');
    link(p + '_l2', p + '_ap');
    link(p + '_r2', p + '_ap');
    link(p + '_ap', cfg.keyId);
  }

  // ==================== 0. ORIGIN ====================
  addNode('origin', 0, 0, 'origin', 'core', '🦅', say('Сердце Святилища'), {});

  // ==================== 1. INNER SECTOR TRUNKS (4 quadrants × 4 nodes = 16 nodes) ====================
  // DESTRUCTION (-45°)
  addNode('d1', -45, 92, 'small', 'dest', '💥', say('Тяжёлый порох'), { damagePct: 6 });
  addNode('d2', -58, 165, 'small', 'dest', '🔥', say('Запал'), { damagePct: 6, splash: 8 });
  addNode('d3', -32, 165, 'small', 'dest', '🎯', say('Нарезка ствола'), { critDmg: 12, damagePct: 4 });
  addNode('d_hub', -45, 215, 'notable', 'dest', '⚔️', say('Калибр Разрушения'), { damagePct: 12, brickPower: 1 });
  link('origin', 'd1'); link('d1', 'd2'); link('d1', 'd3'); link('d2', 'd_hub'); link('d3', 'd_hub');

  // STORM & ARCANA (-135°)
  addNode('s1', -135, 92, 'small', 'storm', '⚡', say('Рунная искра'), { skillPower: 8, maxEnergy: 12 });
  addNode('s2', -122, 165, 'small', 'storm', '⏳', say('Поток времени'), { cooldownReduction: 0.04, energyRegen: 1.0 });
  addNode('s3', -148, 165, 'small', 'storm', '🔋', say('Конденсатор'), { maxEnergy: 20, skillPower: 6 });
  addNode('s_hub', -135, 215, 'notable', 'storm', '🌩️', say('Сердце Бури'), { skillPower: 14, cooldownReduction: 0.05 });
  link('origin', 's1'); link('s1', 's2'); link('s1', 's3'); link('s2', 's_hub'); link('s3', 's_hub');

  // BASTION (+135°)
  addNode('b1', 135, 92, 'small', 'bastion', '🛡️', say('Кованая сталь'), { maxHp: 35, armor: 3 });
  addNode('b2', 148, 165, 'small', 'bastion', '💚', say('Полевой ремонт'), { hpRegen: 1.6, maxHp: 25 });
  addNode('b3', 122, 165, 'small', 'bastion', '🦅', say('Клятва Орла'), { eagleAura: 3, maxHp: 25 });
  addNode('b_hub', 135, 215, 'notable', 'bastion', '🏰', say('Оплот Бастиона'), { maxHp: 65, armor: 6, hpRegen: 2.0 });
  link('origin', 'b1'); link('b1', 'b2'); link('b1', 'b3'); link('b2', 'b_hub'); link('b3', 'b_hub');

  // PHANTOM (+45°)
  addNode('p1', 45, 92, 'small', 'phantom', '⚙️', say('Смазанный затвор'), { fireRatePct: 6, moveSpeed: 7 });
  addNode('p2', 32, 165, 'small', 'phantom', '🎯', say('Острый глаз'), { critChance: 5, fireRatePct: 5 });
  addNode('p3', 58, 165, 'small', 'phantom', '💨', say('Уход от огня'), { dodgeChance: 4, moveSpeed: 9 });
  addNode('p_hub', 45, 215, 'notable', 'phantom', '⚡', say('Рефлекс Фантома'), { fireRatePct: 10, moveSpeed: 12, critChance: 5 });
  link('origin', 'p1'); link('p1', 'p2'); link('p1', 'p3'); link('p2', 'p_hub'); link('p3', 'p_hub');

  // ==================== 2. 8 OUTER ARCHETYPE WHEELS & 8 KEYSTONES (8 × 8 = 64 nodes!) ====================

  // WHEEL 1A: PYRO & DEMOLITION (-63°, Destruction)
  addWheel({
    prefix: 'w_pyro', deg: -63, branch: 'dest', parentId: 'd2', keyId: 'd_key',
    entry:  ['🔥', say('Горючий состав'), { damagePct: 7, splash: 10 }],
    l1:     ['💣', say('Фугасная гильза'), { splash: 14 }],
    l2:     ['🌋', say('Напалмовые заряды'), { burn: true, damagePct: 12, splash: 14 }],
    r1:     ['🧱', say('Осадный заряд'), { brickPower: 1, damagePct: 8 }],
    r2:     ['💥', say('Детонатор Цитадели'), { bossAltarBonus: 0.18, damagePct: 12 }],
    center: ['✦', say('Жар печи'), { damagePct: 8, skillPower: 6 }],
    apex:   ['☄️', say('Катаклизм Осады'), { damagePct: 18, splash: 22, brickPower: 1 }],
    key:    ['☄️', say('Армагеддон-калибр'), { keystone: 'armageddon', damagePct: 70, splash: 45, fireRatePct: -22 }]
  });

  // WHEEL 1B: SNIPER & RAILGUN (-27°, Destruction)
  addWheel({
    prefix: 'w_snip', deg: -27, branch: 'dest', parentId: 'd3', keyId: 'sn_key',
    entry:  ['🎯', say('Дальний прицел'), { critChance: 6, projSpeed: 35 }],
    l1:     ['📐', say('Бронебойный наконечник'), { critDmg: 18, damagePct: 5 }],
    l2:     ['⇶', say('Пробойник Стали'), { pierce: 1, damagePct: 14 }],
    r1:     ['⚡', say('Разгон ствола'), { projSpeed: 55, damagePct: 6 }],
    r2:     ['💀', say('Казнь элиты'), { bossAltarBonus: 0.22, critDmg: 25 }],
    center: ['✦', say('Хладнокровие'), { critChance: 6, critDmg: 15 }],
    apex:   ['🏹', say('Выстрел Палача'), { pierce: 1, critChance: 10, critDmg: 30 }],
    key:    ['🔭', say('Пронзающий Горизонт'), { keystone: 'pierce_horizon', pierce: 3, critDmg: 45, critBreaksSteel: true }]
  });

  // WHEEL 2A: STORM & BLOOD ARCANA (-117°, Storm)
  addWheel({
    prefix: 'w_strm', deg: -117, branch: 'storm', parentId: 's2', keyId: 's_key',
    entry:  ['⚡', say('Ток высокого напряжения'), { skillPower: 10, maxEnergy: 15 }],
    l1:     ['🌩️', say('Грозовой разряд'), { skillPower: 10, critChance: 5 }],
    l2:     ['⚡', say('Дуга Теслы'), { chainLightning: 1, skillPower: 12 }],
    r1:     ['❄️', say('Крио-индукция'), { cooldownReduction: 0.05, energyRegen: 1.4 }],
    r2:     ['🌀', say('Перегрузка Арканы'), { skillPower: 22, maxEnergy: 30 }],
    center: ['✦', say('Импульс'), { skillPower: 8, cooldownReduction: 0.04 }],
    apex:   ['🌩️', say('Гнев Громовержца'), { chainLightning: 1, skillPower: 18, cooldownReduction: 0.06 }],
    key:    ['🩸', say('Кровавая Магия'), { keystone: 'blood_magic', skillPower: 50, cooldownReduction: 0.25 }]
  });

  // WHEEL 2B: ENGINEER & TURRETS (-153°, Storm)
  addWheel({
    prefix: 'w_eng', deg: -153, branch: 'storm', parentId: 's3', keyId: 'en_key',
    entry:  ['🔧', say('Автоматика заряжания'), { cooldownReduction: 0.05, maxEnergy: 18 }],
    l1:     ['🗼', say('Усиление турелей'), { turretDmgBonus: 0.18 }],
    l2:     ['⚙️', say('Инженер Святилища'), { maxTurretsBonus: 1, turretDmgBonus: 0.24 }],
    r1:     ['🛡️', say('Энергокупол'), { shieldPowerBonus: 0.22, energyRegen: 1.5 }],
    r2:     ['🔋', say('Вечный Реактор'), { maxEnergy: 40, energyRegen: 2.8, cooldownReduction: 0.06 }],
    center: ['✦', say('Техномантия'), { turretDmgBonus: 0.12, skillPower: 10 }],
    apex:   ['🗼', say('Цитадель Автоматонов'), { maxTurretsBonus: 1, turretDmgBonus: 0.25, cooldownReduction: 0.07 }],
    key:    ['🤖', say('Легион Турелей'), { keystone: 'turret_legion', maxTurretsBonus: 2, turretDmgBonus: 0.50, damagePct: -20 }]
  });

  // WHEEL 3A: UNBREAKABLE TITAN (+153°, Bastion)
  addWheel({
    prefix: 'w_tit', deg: 153, branch: 'bastion', parentId: 'b2', keyId: 'b_key',
    entry:  ['🛡️', say('Клёпаные плиты'), { maxHp: 45, armor: 4 }],
    l1:     ['💚', say('Наноремонт'), { hpRegen: 2.2, maxHp: 30 }],
    l2:     ['🔧', say('Запасливый Механик'), { maxFlaskBonus: 1, maxHp: 70, hpRegen: 3.0 }],
    r1:     ['🧱', say('Толстостенный корпус'), { armor: 6, maxHp: 40 }],
    r2:     ['⚔️', say('Шипастый Панцирь'), { thornsReflect: 0.22, maxHp: 85, armor: 8 }],
    center: ['✦', say('Монолит'), { maxHp: 55, armor: 5 }],
    apex:   ['🛡️', say('Броня Исполина'), { maxHp: 140, armor: 12, hpRegen: 3.5 }],
    key:    ['🗿', say('Железный Колосс'), { keystone: 'iron_colossus', maxHp: 300, moveSpeedPct: -12 }]
  });

  // WHEEL 3B: EAGLE GUARDIAN (+117°, Bastion)
  addWheel({
    prefix: 'w_eag', deg: 117, branch: 'bastion', parentId: 'b3', keyId: 'eg_key',
    entry:  ['🦅', say('Благословение Орла'), { eagleAura: 4, maxHp: 35 }],
    l1:     ['🛡️', say('Стены Святилища'), { eagleDmgReduction: 0.08, armor: 4 }],
    l2:     ['👑', say('Хранитель Цитадели'), { eagleDmgReduction: 0.14, eagleAura: 6, maxHp: 75 }],
    r1:     ['🩸', say('Жатва Защитника'), { lifesteal: 3, maxHp: 40 }],
    r2:     ['⚔️', say('Воздаяние'), { thornsReflect: 0.20, lifesteal: 4, maxHp: 60 }],
    center: ['✦', say('Святой Оплот'), { eagleAura: 4, armor: 5 }],
    apex:   ['🦅', say('Бастион Света'), { eagleDmgReduction: 0.12, eagleAura: 8, maxHp: 110 }],
    key:    ['🏛️', say('Небесная Эгида Орла'), { keystone: 'eagle_sanctum', eagleDmgReduction: 0.35, eagleAura: 12, thornsReflect: 0.45, damagePct: -15 }]
  });

  // WHEEL 4A: BULLET STORM (+27°, Phantom)
  addWheel({
    prefix: 'w_gun', deg: 27, branch: 'phantom', parentId: 'p2', keyId: 'p_key',
    entry:  ['⚙️', say('Лёгкий затвор'), { fireRatePct: 8, critChance: 4 }],
    l1:     ['↩️', say('Рикошет стали'), { ricochet: 1, projSpeed: 35 }],
    l2:     ['🔫', say('Двойной затвор'), { projCount: 1, fireRatePct: 8 }],
    r1:     ['🎯', say('Глаз хищника'), { critChance: 7, critDmg: 15 }],
    r2:     ['⚡', say('Пулемётный шквал'), { fireRatePct: 18, ricochet: 1 }],
    center: ['✦', say('Ритм стрельбы'), { fireRatePct: 8, critChance: 6 }],
    apex:   ['💎', say('Смертоносный Ливень'), { fireRatePct: 16, critChance: 12, critDmg: 25 }],
    key:    ['💎', say('Стеклянная Пушка'), { keystone: 'glass_cannon', damagePct: 45, fireRatePct: 35, critChance: 20 }]
  });

  // WHEEL 4B: PHANTOM DRIFT (+63°, Phantom)
  addWheel({
    prefix: 'w_drf', deg: 63, branch: 'phantom', parentId: 'p3', keyId: 'ph_key',
    entry:  ['💨', say('Турбонаддув'), { moveSpeed: 12, dodgeChance: 4 }],
    l1:     ['⚡', say('Откат Тарана'), { dashCdReduction: 0.12, dashDmgPct: 20 }],
    l2:     ['🚀', say('Штормовой рывок'), { dashCdReduction: 0.18, dashDmgPct: 35, moveSpeed: 18 }],
    r1:     ['🩸', say('Жажда охоты'), { lifesteal: 3, moveSpeed: 8 }],
    r2:     ['👻', say('Призрачный силуэт'), { dodgeChance: 10, moveSpeed: 18, lifesteal: 4 }],
    center: ['✦', say('Дрифт'), { dodgeChance: 6, moveSpeed: 10 }],
    apex:   ['🌪️', say('Неуловимый Фантом'), { dodgeChance: 10, moveSpeed: 22, fireRatePct: 12 }],
    key:    ['🌪️', say('Вихрь Фантома'), { keystone: 'phantom_vortex', moveSpeedPct: 28, dodgeChance: 16, dashCdReduction: 0.35 }]
  });

  // ==================== 3. 4 CARDINAL HYBRID CONSTELLATIONS (4 × 7 = 28 nodes!) ====================
  // NORTH (-90°, Destruction + Storm: Elemental Mastery)
  addNode('hn_1', -90, 118, 'small', 'hybrid', '✦', say('Искра Стихий'), { damagePct: 6, skillPower: 8 });
  addNode('hn_2', -90, 210, 'notable', 'hybrid', '🌈', say('Элементальный Хаос'), { chill: true, acid: true, damagePct: 8 });
  addNode('hn_l', -100, 305, 'small', 'hybrid', '❄️', say('Морозный натиск'), { critChance: 8, skillPower: 10 });
  addNode('hn_r', -80, 305, 'small', 'hybrid', '🔥', say('Термический шок'), { damagePct: 10, splash: 14 });
  addNode('hn_top', -90, 395, 'notable', 'hybrid', '☄️', say('Властелин Реакций'), { damagePct: 18, skillPower: 18, splash: 20, burn: true });
  link('origin', 'hn_1'); link('hn_1', 'hn_2'); link('s2', 'hn_2'); link('d2', 'hn_2');
  link('hn_2', 'hn_l'); link('hn_2', 'hn_r'); link('hn_l', 'hn_top'); link('hn_r', 'hn_top');
  link('hn_l', 'w_strm_r1'); link('hn_r', 'w_pyro_l1');

  // WEST (180°, Storm + Bastion: Arcane Fortress)
  addNode('hw_1', 180, 118, 'small', 'hybrid', '✦', say('Энергоброня'), { maxEnergy: 18, armor: 4 });
  addNode('hw_2', 180, 210, 'notable', 'hybrid', '🔮', say('Эгида Реактора'), { shieldPowerBonus: 0.35, maxEnergy: 30, maxHp: 55 });
  addNode('hw_t', -170, 305, 'small', 'hybrid', '⚡', say('Рунный контур'), { energyRegen: 1.6, armor: 4 });
  addNode('hw_b', 170, 305, 'small', 'hybrid', '🛡️', say('Закалка щита'), { maxHp: 45, shieldPowerBonus: 0.18 });
  addNode('hw_out', 180, 395, 'notable', 'hybrid', '💎', say('Непробиваемый Контур'), { maxHp: 90, armor: 8, maxEnergy: 40, cooldownReduction: 0.08 });
  link('origin', 'hw_1'); link('hw_1', 'hw_2'); link('s3', 'hw_2'); link('b2', 'hw_2');
  link('hw_2', 'hw_t'); link('hw_2', 'hw_b'); link('hw_t', 'hw_out'); link('hw_b', 'hw_out');
  link('hw_t', 'w_eng_r1'); link('hw_b', 'w_tit_l1');

  // SOUTH (+90°, Bastion + Phantom: Vampiric Bruiser)
  addNode('hs_1', 90, 118, 'small', 'hybrid', '✦', say('Живучесть бойца'), { maxHp: 40, moveSpeed: 8 });
  addNode('hs_2', 90, 210, 'notable', 'hybrid', '🩸', say('Кровавый Таран'), { lifesteal: 5, dashDmgPct: 35 });
  addNode('hs_l', 100, 305, 'small', 'hybrid', '💚', say('Жизненная сила'), { maxHp: 50, hpRegen: 2.0 });
  addNode('hs_r', 80, 305, 'small', 'hybrid', '💨', say('Бросок хищника'), { moveSpeed: 12, lifesteal: 3 });
  addNode('hs_bot', 90, 395, 'notable', 'hybrid', '🦇', say('Бессмертный Берсерк'), { lifesteal: 6, maxHp: 90, moveSpeed: 15 });
  link('origin', 'hs_1'); link('hs_1', 'hs_2'); link('b3', 'hs_2'); link('p3', 'hs_2');
  link('hs_2', 'hs_l'); link('hs_2', 'hs_r'); link('hs_l', 'hs_bot'); link('hs_r', 'hs_bot');
  link('hs_l', 'w_eag_r1'); link('hs_r', 'w_drf_r1');

  // EAST (0°, Destruction + Phantom: Ballistic Fury)
  addNode('he_1', 0, 118, 'small', 'hybrid', '✦', say('Агрессия'), { fireRatePct: 6, critChance: 5 });
  addNode('he_2', 0, 210, 'notable', 'hybrid', '🌠', say('Град Снарядов'), { pierce: 1, ricochet: 1, fireRatePct: 12 });
  addNode('he_t', -10, 305, 'small', 'hybrid', '🎯', say('Точный расчёт'), { critChance: 7, critDmg: 16 });
  addNode('he_b', 10, 305, 'small', 'hybrid', '⚙️', say('Беглый огонь'), { fireRatePct: 10, damagePct: 6 });
  addNode('he_out', 0, 395, 'notable', 'hybrid', '⚡', say('Шквал Уничтожения'), { damagePct: 15, fireRatePct: 15, critChance: 10 });
  link('origin', 'he_1'); link('he_1', 'he_2'); link('d3', 'he_2'); link('p2', 'he_2');
  link('he_2', 'he_t'); link('he_2', 'he_b'); link('he_t', 'he_out'); link('he_b', 'he_out');
  link('he_t', 'w_snip_r1'); link('he_b', 'w_gun_l1');

  // ==================== 4. INNER RING CONNECTIONS & OUTER CROSS-WHEEL BRIDGES (+16 nodes = 121 nodes!) ====================
  // 4 Quadrant Hub-to-Wheel Cross Links (so each quadrant's two wheels connect directly at mid-ring!)
  addNode('d_mid', -45, 315, 'small', 'dest', '✦', say('Усиленный затвор'), { damagePct: 8, critDmg: 12 });
  addNode('d_out', -45, 425, 'notable', 'dest', '🔥', say('Пламя и Сталь'), { damagePct: 16, splash: 16, critDmg: 15 });
  link('d_hub', 'd_mid'); link('d_mid', 'w_pyro_r1'); link('d_mid', 'w_snip_l1');
  link('d_mid', 'd_out'); link('d_out', 'w_pyro_r2'); link('d_out', 'w_snip_l2');

  addNode('s_mid', -135, 315, 'small', 'storm', '✦', say('Резонанс'), { skillPower: 10, cooldownReduction: 0.04 });
  addNode('s_out', -135, 425, 'notable', 'storm', '⚡', say('Буря Инженера'), { skillPower: 18, turretDmgBonus: 0.20, maxEnergy: 25 });
  link('s_hub', 's_mid'); link('s_mid', 'w_strm_l1'); link('s_mid', 'w_eng_l1');
  link('s_mid', 's_out'); link('s_out', 'w_strm_l2'); link('s_out', 'w_eng_l2');

  addNode('b_mid', 135, 315, 'small', 'bastion', '✦', say('Закалка брони'), { maxHp: 45, armor: 5 });
  addNode('b_out', 135, 425, 'notable', 'bastion', '🛡️', say('Непоколебимость'), { maxHp: 95, armor: 9, eagleAura: 5 });
  link('b_hub', 'b_mid'); link('b_mid', 'w_tit_r1'); link('b_mid', 'w_eag_l1');
  link('b_mid', 'b_out'); link('b_out', 'w_tit_r2'); link('b_out', 'w_eag_l2');

  addNode('p_mid', 45, 315, 'small', 'phantom', '✦', say('Импульсный привод'), { fireRatePct: 8, moveSpeed: 10 });
  addNode('p_out', 45, 425, 'notable', 'phantom', '💨', say('Танец Снарядов'), { fireRatePct: 12, dodgeChance: 8, moveSpeed: 16 });
  link('p_hub', 'p_mid'); link('p_mid', 'w_gun_r1'); link('p_mid', 'w_drf_l1');
  link('p_mid', 'p_out'); link('p_out', 'w_gun_r2'); link('p_out', 'w_drf_l2');

  // 8 Extra Golden Rim Travel Nodes (making outer ring traversal possible)
  addNode('rim_ne', -76, 485, 'small', 'hybrid', '✦', say('Пепельный путь'), { damagePct: 8, skillPower: 8 });
  addNode('rim_nw', -104, 485, 'small', 'hybrid', '✦', say('Грозовой путь'), { skillPower: 10, critChance: 5 });
  link('hn_top', 'rim_ne'); link('rim_ne', 'w_pyro_l2');
  link('hn_top', 'rim_nw'); link('rim_nw', 'w_strm_r2');

  addNode('rim_wn', -166, 485, 'small', 'hybrid', '✦', say('Путь Инженера'), { maxEnergy: 25, turretDmgBonus: 0.12 });
  addNode('rim_ws', 166, 485, 'small', 'hybrid', '✦', say('Путь Бастиона'), { maxHp: 50, armor: 5 });
  link('hw_out', 'rim_wn'); link('rim_wn', 'w_eng_r2');
  link('hw_out', 'rim_ws'); link('rim_ws', 'w_tit_l2');

  addNode('rim_sw', 104, 485, 'small', 'hybrid', '✦', say('Путь Стража'), { eagleAura: 4, maxHp: 45 });
  addNode('rim_se', 76, 485, 'small', 'hybrid', '✦', say('Путь Охотника'), { lifesteal: 4, moveSpeed: 10 });
  link('hs_bot', 'rim_sw'); link('rim_sw', 'w_eag_r2');
  link('hs_bot', 'rim_se'); link('rim_se', 'w_drf_r2');

  addNode('rim_es', 14, 485, 'small', 'hybrid', '✦', say('Путь Шквала'), { fireRatePct: 9, critDmg: 10 });
  addNode('rim_en', -14, 485, 'small', 'hybrid', '✦', say('Путь Снайпера'), { damagePct: 8, critChance: 6 });
  link('he_out', 'rim_es'); link('rim_es', 'w_gun_l2');
  link('he_out', 'rim_en'); link('rim_en', 'w_snip_r2');

  var NODE_MAP = {};
  var ADJ = {};
  for (var i = 0; i < NODES.length; i++) {
    NODE_MAP[NODES[i].id] = NODES[i];
    ADJ[NODES[i].id] = [];
  }
  for (var e = 0; e < EDGES.length; e++) {
    var a = EDGES[e][0], b = EDGES[e][1];
    if (ADJ[a] && ADJ[b]) {
      ADJ[a].push(b);
      ADJ[b].push(a);
    }
  }

  function canAllocate(allocatedMap, nodeId) {
    if (!NODE_MAP[nodeId] || allocatedMap[nodeId]) return false;
    var nbrs = ADJ[nodeId] || [];
    for (var i = 0; i < nbrs.length; i++) {
      if (allocatedMap[nbrs[i]]) return true;
    }
    return false;
  }

  // ==================== EIGHT BRANCHES ====================
  // The player sees eight branches of eight steps, not the map. A step is a node of the map, so a saved
  // run keeps what it has learned; the nodes outside the branches still work in such a run.
  // end: what the last step gives and what it takes away.
  var ROADS = [
    { id: 'blast',  name: say('Взрывы'), icon: 'tal_explosive', trunk: ['d1', 'd2'], wheel: 'w_pyro', key: 'd_key',  end: say('огромные взрывы, но выстрелы реже') },
    { id: 'crit',   name: say('Криты'),  icon: 'item_gun_rail',      trunk: ['d1', 'd3'], wheel: 'w_snip', key: 'sn_key', end: say('снаряды летят насквозь, но без рикошетов') },
    { id: 'storm',  name: say('Молнии', null, 'не одна'), icon: 'tal_chain',     trunk: ['s1', 's2'], wheel: 'w_strm', key: 's_key',  end: say('умения сильнее, но тратят прочность') },
    { id: 'turret', name: say('Турели'), icon: 'skill_turret',  trunk: ['s1', 's3'], wheel: 'w_eng',  key: 'en_key', end: say('ещё две турели, но пушка слабее') },
    { id: 'armor',  name: say('Броня'),  icon: 'slot_hull',     trunk: ['b1', 'b2'], wheel: 'w_tit',  key: 'b_key',  end: say('броня вдвое толще, но танк медленнее') },
    { id: 'eagle',  name: say('Орёл'),   icon: 'item_eagle',       trunk: ['b1', 'b3'], wheel: 'w_eag',  key: 'eg_key', end: say('Орёл намного крепче, но пушка слабее') },
    { id: 'salvo',  name: say('Шквал'),  icon: 'item_gun_gatling',   trunk: ['p1', 'p2'], wheel: 'w_gun',  key: 'p_key',  end: say('пушка сильнее и чаще, но танк хрупкий') },
    { id: 'ram',    name: say('Таран'),  icon: 'skill_dash',    trunk: ['p1', 'p3'], wheel: 'w_drf',  key: 'ph_key', end: say('танк очень быстрый, но броня тоньше') }
  ];
  ROADS.forEach(function (r) {
    r.steps = r.trunk.concat(['_e', '_c', '_l2', '_r2', '_ap'].map(function (part) { return r.wheel + part; }), r.key);
  });

  // What an effect means in words; the numbers are in the hint
  var STEP_WORDS = {
    damagePct: say('пушка бьёт сильнее'),
    fireRatePct: say('пушка стреляет чаще'),
    projCount: say('ещё один снаряд за выстрел'),
    brickPower: say('кирпич ломается быстрее'),
    critChance: say('криты чаще'),
    critDmg: say('криты сильнее'),
    splash: say('взрывы шире'),
    pierce: say('снаряды пробивают врагов'),
    ricochet: say('снаряды отскакивают от стен'),
    projSpeed: say('снаряды летят быстрее'),
    chainLightning: say('молния бьёт и соседей'),
    bossAltarBonus: say('боссам и кристаллам больнее'),
    burn: say('выстрелы поджигают'),
    skillPower: say('умения сильнее'),
    cooldownReduction: say('умения готовы раньше'),
    maxEnergy: say('больше энергии'),
    energyRegen: say('энергия быстрее копится'),
    maxTurretsBonus: say('ещё одна турель'),
    turretDmgBonus: say('турели бьют сильнее'),
    maxHp: say('танк крепче'),
    armor: say('броня толще'),
    hpRegen: say('танк чинится сам'),
    maxFlaskBonus: say('ещё один ремкомплект'),
    thornsReflect: say('броня бьёт в ответ'),
    eagleAura: say('Орёл чинится сам'),
    eagleDmgReduction: say('Орёл крепче'),
    moveSpeed: say('танк быстрее'),
    dodgeChance: say('снаряды чаще летят мимо'),
    dashCdReduction: say('таран готов раньше'),
    dashDmgPct: say('таран сильнее'),
    lifesteal: say('попадания чинят танк')
  };

  // The first step of a branch that can be learned now, or null when all are learned
  function nextStep(allocatedMap, road) {
    return road.steps.find(function (id) { return canAllocate(allocatedMap, id); }) || null;
  }

  // Two main effects are enough for a glance, the hint has them all
  function stepText(road, nodeId) {
    var text = nodeId === road.key ? road.end : Object.keys(NODE_MAP[nodeId].effects).slice(0, 2).map(function (key) { return STEP_WORDS[key]; }).join(', ');
    return say.line(text);
  }

  IS.PassiveTree = {
    NODES: NODES,
    EDGES: EDGES,
    NODE_MAP: NODE_MAP,
    EFFECT_TEXT: EFFECT_TEXT,
    ADJ: ADJ,
    canAllocate: canAllocate,
    ROADS: ROADS,
    nextStep: nextStep,
    stepText: stepText
  };
})(window.IronSanctuary);
