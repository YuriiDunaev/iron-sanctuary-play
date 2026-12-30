window.IronSanctuary = window.IronSanctuary || {};

(function (IS) {
  var U = IS.UTILS;
  var nextItemUid = 1;

  // Radically distinct weapon archetypes so every cannon drop plays & feels completely different!
  var CANNON_BASES = [
    { name: 'Штурмовая пушка', gender: 'f',       noun: 'Пушка', style: 'standard', dmg: 32, rof: 2.25, projSpeed: 500, brickPower: 1, critChance: 12, spread: 0, count: 1 },
    { name: 'Спаренный автопулемёт', gender: 'm', noun: 'Автопулемёт', style: 'twin',     dmg: 14, rof: 2.60, projSpeed: 510, brickPower: 1, spread: 0.08, count: 2 },
    { name: 'Осадная гаубица', gender: 'f',       noun: 'Гаубица', style: 'heavy',    dmg: 62, rof: 1.05, projSpeed: 390, brickPower: 3, splash: 74, knockback: 18, spread: 0, count: 1 },
    { name: 'Инферно-огнемёт', gender: 'm',       noun: 'Огнемёт', style: 'flame',    dmg: 19, rof: 3.20, projSpeed: 380, brickPower: 1, burn: true, splash: 42, spread: 0.08, count: 1 },
    { name: 'Штормовой рельсотрон', gender: 'm',  noun: 'Рельсотрон', style: 'rail',     dmg: 46, rof: 1.45, projSpeed: 840, brickPower: 2, pierce: 3, critChance: 10, spread: 0, count: 1 },
    { name: 'Осадная картечница', gender: 'f',    noun: 'Картечница', style: 'shotgun',  dmg: 12, rof: 1.35, projSpeed: 430, brickPower: 2, knockback: 22, spread: 0.28, count: 6 },
    { name: 'Плазмомёт Теслы', gender: 'm',       noun: 'Плазмомёт', style: 'plasma',   dmg: 40, rof: 2.00, projSpeed: 530, brickPower: 1, chainLightning: 3, spread: 0.02, count: 1 },
    { name: 'Крио-копьё', gender: 'n',            noun: 'Копьё', style: 'frost',    dmg: 25, rof: 2.40, projSpeed: 560, brickPower: 1, chill: true, pierce: 1, spread: 0.01, count: 1 },
    { name: 'Чумной кислотомёт', gender: 'm',     noun: 'Кислотомёт', style: 'acid',     dmg: 28, rof: 1.70, projSpeed: 420, brickPower: 1, acid: true, splash: 54, spread: 0.04, count: 1 },
    { name: 'Вулкан-Гатлинг', gender: 'm',        noun: 'Гатлинг', style: 'gatling',  dmg: 8,  rof: 7.40, projSpeed: 560, brickPower: 1, ricochet: 1, spread: 0.11, count: 1 },
    { name: 'Грозовая катушка', gender: 'f',      noun: 'Катушка', style: 'lightning', dmg: 38, rof: 1.30, projSpeed: 600, brickPower: 1, chainLightning: 5, spread: 0, count: 1 },
    // drill: how many times the shell bites the enemy it is stuck in
    { name: 'Ледяной бур', gender: 'm',           noun: 'Бур', style: 'drill',    dmg: 25, rof: 0.95, projSpeed: 400, brickPower: 2, drill: 4, chill: true, spread: 0, count: 1 },
    { name: 'Пильный дискомёт', gender: 'm',      noun: 'Дискомёт', style: 'disc',     dmg: 32, rof: 1.25, projSpeed: 460, brickPower: 1, spread: 0, count: 1 },
    { name: 'Крепостная бомбарда', gender: 'f',   noun: 'Бомбарда', style: 'ball',     dmg: 64, rof: 1.00, projSpeed: 340, brickPower: 2, knockback: 26, spread: 0, count: 1 },
    { name: 'Залповая ракетница', gender: 'f',    noun: 'Ракетница', style: 'rockets', dmg: 20, rof: 1.25, projSpeed: 330, brickPower: 1, burn: true, splash: 34, spread: 0.24, count: 3 },
    { name: 'Огненная мортира', gender: 'f',      noun: 'Мортира', style: 'mortar',    dmg: 43, rof: 0.95, projSpeed: 520, brickPower: 3, burn: true, splash: 64, spread: 0, count: 1 },
    { name: 'Призменный лучемёт', gender: 'm',    noun: 'Лучемёт', style: 'beam',      dmg: 7,  rof: 10, projSpeed: 600, brickPower: 1, spread: 0, count: 1 },
    { name: 'Шаровой разрядник', gender: 'm',     noun: 'Разрядник', style: 'orb',     dmg: 48, rof: 0.80, projSpeed: 150, brickPower: 2, spread: 0, count: 1 },
    { name: 'Ледяной осколочник', gender: 'm',    noun: 'Осколочник', style: 'shard',  dmg: 50, rof: 1.25, projSpeed: 520, brickPower: 1, chill: true, spread: 0, count: 1 },
    { name: 'Гарпунная пушка', gender: 'f',       noun: 'Гарпун', style: 'harpoon',    dmg: 62, rof: 0.95, projSpeed: 620, brickPower: 2, spread: 0, count: 1 }
  ];

  var HULL_BASES = [
    { kind: 'riveted', name: 'Клёпаный корпус', gender: 'm', noun: 'Корпус', hp: 55, armor: 5 },
    { kind: 'cuirass', name: 'Катакомбная кираса', gender: 'f', noun: 'Кираса', hp: 80, armor: 8 },
    { kind: 'bastion', name: 'Бастионная броня', gender: 'f', noun: 'Броня', hp: 105, armor: 12 },
    { kind: 'gothic', name: 'Готический панцирь', gender: 'm', noun: 'Панцирь', hp: 70, armor: 10 }
  ];

  var TRACK_BASES = [
    { kind: 'steel', name: 'Стальные траки', gender: 'p', noun: 'Траки', speed: 18, dashCd: 0.06 },
    { kind: 'assault', name: 'Штурмовые гусеницы', gender: 'p', noun: 'Гусеницы', speed: 30, dashCd: 0.12 },
    { kind: 'spiked', name: 'Шипованный привод', gender: 'm', noun: 'Привод', speed: 24, dashCd: 0.08 },
    { kind: 'phantom', name: 'Призрачные звенья', gender: 'p', noun: 'Звенья', speed: 36, dashCd: 0.15 }
  ];

  var RELIC_BASES = [
    { kind: 'seal', name: 'Печать Святилища', gender: 'f', noun: 'Печать', energy: 22, energyRegen: 2.4 },
    { kind: 'crystal', name: 'Кристалл Орла', gender: 'm', noun: 'Кристалл', energy: 30, energyRegen: 3.0 },
    { kind: 'heart', name: 'Сердце Кузни', gender: 'n', noun: 'Сердце', energy: 26, energyRegen: 3.4 },
    { kind: 'eye', name: 'Око Бездны', gender: 'n', noun: 'Око', energy: 35, energyRegen: 2.6 }
  ];

  // Adjectives agree with the noun: he, she, it, they (gender of a base)
  var PREFIXES = [
    { m: 'Кровавый', f: 'Кровавая', n: 'Кровавое', p: 'Кровавые' },
    { m: 'Железный', f: 'Железная', n: 'Железное', p: 'Железные' },
    { m: 'Пылающий', f: 'Пылающая', n: 'Пылающее', p: 'Пылающие' },
    { m: 'Древний', f: 'Древняя', n: 'Древнее', p: 'Древние' },
    { m: 'Проклятый', f: 'Проклятая', n: 'Проклятое', p: 'Проклятые' },
    { m: 'Штормовой', f: 'Штормовая', n: 'Штормовое', p: 'Штормовые' },
    { m: 'Священный', f: 'Священная', n: 'Священное', p: 'Священные' },
    { m: 'Титановый', f: 'Титановая', n: 'Титановое', p: 'Титановые' },
    { m: 'Багровый', f: 'Багровая', n: 'Багровое', p: 'Багровые' }
  ];
  // Adjectives that repeat the base or argue with it; the next one is taken instead
  var PREFIX_CLASH = {
    'Штормовой рельсотрон': ['Штормовой'],
    'Крио-копьё': ['Пылающий'],
    'Ледяной бур': ['Пылающий'],
    'Грозовая катушка': ['Штормовой'],
    'Ледяной осколочник': ['Пылающий'],
    'Огненная мортира': ['Пылающий'],
    'Стальные траки': ['Железный', 'Титановый'],
    'Печать Святилища': ['Священный']
  };
  var SUFFIXES = ['Тирана', 'Рока', 'Бездны', 'Стража', 'Ярости', 'Молнии', 'Осады', 'Вампира', 'Пепла'];

  // 'Печать Святилища' after an adjective: 'печать Святилища'
  function lowerFirstWord(name) {
    return name.replace(/^\S+/, function (w) { return w.toLowerCase(); });
  }

  function magicName(base, affixCount) {
    var at = PREFIXES.indexOf(U.pick(PREFIXES));
    while ((PREFIX_CLASH[base.name] || []).indexOf(PREFIXES[at].m) !== -1) at = (at + 1) % PREFIXES.length;
    var name = PREFIXES[at][base.gender] + ' ' + lowerFirstWord(base.name);
    if (affixCount >= 2) {
      var suffix = U.pick(SUFFIXES);
      // 'Око Бездны' already says whose it is
      if (!/ [А-ЯЁ]/.test(base.name)) name += ' ' + suffix;
    }
    return name;
  }

  // Names in older saves: every adjective was masculine, every noun in small letters
  // Unique items from saves made before their ids changed: the name tells which one it is
  function tidyUnique(item) {
    nameByPicture(item);
    if (!item || !item.uniqueId || !item.name) return item;
    if (UNIQUE_TEMPLATES.some(function (u) { return u.uniqueId === item.uniqueId; })) return item;
    var name = item.name.replace('★ ', '');
    var own = UNIQUE_TEMPLATES.find(function (u) { return u.slot === item.slot && u.name === name; });
    if (own) item.uniqueId = own.uniqueId;
    return item;
  }

  function tidyName(item) {
    if (!item || !item.name) return item;
    tidyUnique(item);
    var star = item.name.indexOf('★ ') === 0 ? '★ ' : '';
    var name = item.name.slice(star.length);
    var pre = PREFIXES.find(function (x) { return name.indexOf(x.m + ' ') === 0; });
    if (!pre) return item;
    var rest = name.slice(pre.m.length + 1);
    var bases = BASES[item.slot] || [];
    var base = bases.find(function (b) { return rest.toLowerCase().indexOf(b.name.toLowerCase()) === 0; });
    if (base) item.name = star + pre[base.gender] + ' ' + lowerFirstWord(base.name) + rest.slice(base.name.length);
    return item;
  }

  var RARE_SECOND = ['Стали', 'Тьмы', 'Орла', 'Кузни', 'Бездны', 'Огня', 'Черепа', 'Рока', 'Титана'];
  var RARE_CLASH = { 'Огнемёт': ['Огня'], 'Копьё': ['Огня'], 'Бур': ['Огня'], 'Осколочник': ['Огня'] };
  var OLD_RARE = new RegExp('^(?:★ )?(?:Гнев|Клык|Молот|Щит|Ужас|Коготь|Клинок|Гром|Оплот) (' + RARE_SECOND.concat('Цитадели').join('|') + ')(?: · .+)?$');
  var BASES = { cannon: CANNON_BASES, hull: HULL_BASES, tracks: TRACK_BASES, relic: RELIC_BASES };

  // A rare item is called by what is on its picture: "Печать Черепа". A piece of a set has the word of
  // the set in the second place, and no other item has these words: "Печать Грозы", "Кираса Грозы".
  function baseOf(item) {
    var kind = getItemKind(item);
    return BASES[item.slot].find(function (b) { return (b.kind || b.style) === kind; }) || BASES[item.slot][0];
  }
  function rareName(base, second) {
    var at = Math.max(0, RARE_SECOND.indexOf(second)), name; // a word of a set in an older name is not used
    do {
      name = base.noun + ' ' + RARE_SECOND[at];
      at = (at + 1) % RARE_SECOND.length;
    } while (name === base.name || (RARE_CLASH[base.noun] || []).indexOf(name.slice(base.noun.length + 1)) !== -1);
    return name;
  }
  // Pieces of sets, and rare items from older saves: their first word was drawn by lot
  function nameByPicture(item) {
    if (!item || !item.name || item.uniqueId || !BASES[item.slot]) return item;
    var set = item.setId && IS.ITEM_SETS[item.setId], old = OLD_RARE.exec(item.name);
    if (!set && !old) return item;
    var base = baseOf(item);
    item.kind = base.kind || base.style;
    item.name = (item.name.indexOf('★ ') === 0 ? '★ ' : '') + (set ? base.noun + ' ' + set.of : rareName(base, old[1]));
    return item;
  }

  var AFFIX_POOL = [
    { key: 'damagePct', word: 'сильнее бьёт', label: '+{v}% урона', min: 8, max: 22, slots: ['cannon', 'relic'] },
    { key: 'fireRatePct', word: 'чаще стреляет', label: '+{v}% скорострельности', min: 6, max: 18, slots: ['cannon', 'tracks'] },
    { key: 'critChance', word: 'чаще криты', label: '+{v}% шанса крита', min: 4, max: 12, slots: ['cannon', 'relic'] },
    { key: 'critDmg', word: 'сильнее криты', label: '+{v}% урона крита', min: 15, max: 40, slots: ['cannon', 'relic'] },
    { key: 'maxHp', word: 'больше прочности', label: '+{v} HP', min: 25, max: 75, slots: ['hull', 'relic'] },
    { key: 'armor', word: 'крепче броня', label: '+{v} брони', min: 3, max: 11, slots: ['hull', 'tracks'] },
    { key: 'hpRegen', word: 'чинит танк', label: '+{v} HP/с', min: 1, max: 4, slots: ['hull', 'relic'] },
    { key: 'moveSpeed', word: 'быстрее едет', label: '+{v} к скорости', min: 10, max: 28, slots: ['tracks'] },
    { key: 'lifesteal', word: 'лечит за урон', label: '+{v}% вампиризма', min: 3, max: 8, slots: ['cannon', 'relic'] },
    { key: 'splash', word: 'шире взрыв', label: '+{v} к радиусу взрыва', min: 14, max: 32, slots: ['cannon'] },
    { key: 'ricochet', word: 'рикошет', label: '+{v} к рикошетам', min: 1, max: 2, flat: true, slots: ['cannon'] },
    { key: 'pierce', word: 'пробивает насквозь', label: '+{v} к пробитию', min: 1, max: 2, flat: true, slots: ['cannon'] },
    { key: 'maxEnergy', word: 'больше энергии', label: '+{v} энергии', min: 15, max: 40, slots: ['relic', 'hull'] },
    { key: 'skillPower', word: 'сильнее умения', label: '+{v}% мощи умений', min: 10, max: 28, slots: ['relic', 'cannon'] },
    { key: 'goldFind', word: 'больше золота', label: '+{v}% золота', min: 12, max: 35, slots: ['relic', 'tracks'] },
    { key: 'eagleAura', word: 'чинит Орла', label: 'Орлу +{v} HP/с', min: 2, max: 6, slots: ['relic', 'hull'] }
  ];

  var UNIQUE_TEMPLATES = [
    {
      slot: 'cannon',
      name: 'Гнев Бастиона',
      style: 'heavy',
      uniqueId: 'bastion_wrath',
      uniqueDesc: 'Залп из 3 разрывных снарядов.',
      base: { dmg: 18, rof: 1.95, projSpeed: 490, brickPower: 3, splash: 36, count: 3, spread: 0.17 },
      fixedAffixes: [
        { key: 'damagePct', value: 20 },
        { key: 'critChance', value: 10 },
        { key: 'splash', value: 18 }
      ]
    },
    {
      slot: 'cannon',
      name: 'Клык Бездны',
      style: 'flame',
      uniqueId: 'abyss_fang',
      uniqueDesc: 'Снаряды пробивают и поджигают врагов.',
      base: { dmg: 38, rof: 2.25, projSpeed: 540, brickPower: 2, pierce: 2, burn: true, splash: 26, count: 1, spread: 0 },
      fixedAffixes: [
        { key: 'lifesteal', value: 9 },
        { key: 'damagePct', value: 28 },
        { key: 'critDmg', value: 40 }
      ]
    },
    {
      slot: 'cannon',
      name: 'Молот Грозы',
      style: 'lightning',
      uniqueId: 'storm_hammer',
      uniqueDesc: 'Снаряды бьют молнией соседних врагов.',
      base: { dmg: 34, rof: 2.4, projSpeed: 600, brickPower: 2, chainLightning: 3, count: 1, spread: 0 },
      fixedAffixes: [
        { key: 'fireRatePct', value: 18 },
        { key: 'critChance', value: 12 },
        { key: 'skillPower', value: 25 }
      ]
    },
    {
      slot: 'cannon',
      name: 'Ледяной Жнец',
      style: 'frost',
      uniqueId: 'ice_reaper',
      uniqueDesc: '3 копья замедляют врагов, криты замораживают.',
      base: { dmg: 22, rof: 2.15, projSpeed: 540, brickPower: 1, pierce: 1, chill: true, critFreeze: true, count: 3, spread: 0.14 },
      fixedAffixes: [
        { key: 'critChance', value: 14 },
        { key: 'damagePct', value: 20 },
        { key: 'skillPower', value: 20 }
      ]
    },
    {
      slot: 'cannon',
      name: 'Вулкан Преисподней',
      style: 'gatling',
      uniqueId: 'hell_vulcan',
      uniqueDesc: 'Пули рикошетят от стали и поджигают врагов.',
      base: { dmg: 11, rof: 7.4, projSpeed: 570, brickPower: 1, burn: true, count: 1, spread: 0.08 },
      fixedAffixes: [
        { key: 'ricochet', value: 2 },
        { key: 'fireRatePct', value: 22 },
        { key: 'critDmg', value: 35 }
      ]
    },
    {
      slot: 'cannon',
      name: 'Чумная Пасть',
      style: 'acid',
      uniqueId: 'plague_maw',
      uniqueDesc: '2 кислотные бомбы. Враг в кислоте получает +22% урона.',
      base: { dmg: 21, rof: 2.1, projSpeed: 450, brickPower: 2, acid: true, splash: 46, count: 2, spread: 0.12 },
      fixedAffixes: [
        { key: 'splash', value: 20 },
        { key: 'lifesteal', value: 6 },
        { key: 'damagePct', value: 22 }
      ]
    },
    {
      slot: 'cannon',
      name: 'Осадный Громобой',
      style: 'shotgun',
      uniqueId: 'siege_thunderer',
      uniqueDesc: 'Залп из 7 снарядов ломает кирпич и отбрасывает врагов.',
      base: { dmg: 12, rof: 1.75, projSpeed: 460, brickPower: 3, knockback: 26, count: 7, spread: 0.28 },
      fixedAffixes: [
        { key: 'damagePct', value: 24 },
        { key: 'critChance', value: 12 },
        { key: 'pierce', value: 1 }
      ]
    },
    {
      slot: 'cannon',
      name: 'Копьё Звёздного Огня',
      style: 'rail',
      uniqueId: 'starfire_rail',
      uniqueDesc: 'Пробивает врагов и бьёт молнией, криты ломают сталь.',
      base: { dmg: 44, rof: 1.75, projSpeed: 740, brickPower: 3, pierce: 4, chainLightning: 2, critBreaksSteel: true, count: 1, spread: 0 },
      fixedAffixes: [
        { key: 'critChance', value: 16 },
        { key: 'critDmg', value: 50 },
        { key: 'damagePct', value: 22 }
      ]
    },
    {
      slot: 'hull',
      name: 'Панцирь Вечного Бастиона',
      uniqueId: 'bastion_hull',
      uniqueDesc: 'Отражает 35% урона.',
      base: { hp: 165, armor: 18 },
      fixedAffixes: [
        { key: 'maxHp', value: 85 },
        { key: 'hpRegen', value: 5 },
        { key: 'eagleAura', value: 7 }
      ]
    },
    {
      slot: 'hull',
      name: 'Броня Железного Инквизитора',
      uniqueId: 'inquisitor_hull',
      uniqueDesc: 'Самый прочный корпус.',
      base: { hp: 195, armor: 22 },
      fixedAffixes: [
        { key: 'maxHp', value: 110 },
        { key: 'armor', value: 10 },
        { key: 'hpRegen', value: 6 }
      ]
    },
    {
      slot: 'tracks',
      name: 'Призрачные Траки Хаоса',
      uniqueId: 'phantom_tracks',
      uniqueDesc: 'Таран оставляет мины. Его откат −35%.',
      base: { speed: 46, dashCd: 0.35 },
      fixedAffixes: [
        { key: 'moveSpeed', value: 26 },
        { key: 'fireRatePct', value: 15 },
        { key: 'armor', value: 8 }
      ]
    },
    {
      slot: 'relic',
      name: 'Эгида Золотого Орла',
      uniqueId: 'eagle_aegis',
      uniqueDesc: '+14 энергии за убийство.',
      base: { energy: 55, energyRegen: 5.5 },
      fixedAffixes: [
        { key: 'eagleAura', value: 10 },
        { key: 'skillPower', value: 35 },
        { key: 'lifesteal', value: 6 }
      ]
    },
    {
      slot: 'relic',
      name: 'Реактор Первородной Кузни',
      uniqueId: 'forge_reactor',
      uniqueDesc: 'Усиливает урон, криты и умения.',
      base: { energy: 65, energyRegen: 6.2 },
      fixedAffixes: [
        { key: 'damagePct', value: 24 },
        { key: 'critChance', value: 12 },
        { key: 'skillPower', value: 42 }
      ]
    }
  ];

  // Smooth 10-Floor ARPG Item Scaling (Floor 1..10: 1.0x -> 1.81x at F5 -> 3.80x at F10 — controlled power budget!)
  function scaleVal(val, level, mult) {
    var lvl = Math.max(1, level || 1);
    var tierCurve = Math.pow(1.16, lvl - 1);
    return Math.max(1, Math.round(val * tierCurve * mult));
  }

  // The same item at another level: numbers follow the level, properties stay
  function scaleItem(item, src, level) {
    var from = src.level || 1;
    var ratio = Math.pow(1.16, level - from);
    var pct = (1 + (level - 1) * 0.14) / (1 + (from - 1) * 0.14);
    var st = Object.assign({}, src.stats);
    ['dmg', 'hp', 'armor', 'energy'].forEach(function (k) {
      if (st[k]) st[k] = Math.max(1, Math.round(st[k] * ratio));
    });
    if (st.speed) st.speed = Math.max(1, Math.round(st.speed + (level - from) * 3));
    if (st.energyRegen) st.energyRegen = Math.max(0.5, +(st.energyRegen + (level - from) * 0.35).toFixed(1));
    item.stats = st;
    item.affixes = (src.affixes || []).map(function (a) {
      var meta = AFFIX_POOL.find(function (p) { return p.key === a.key; });
      if (!meta || meta.flat) return Object.assign({}, a);
      var v = Math.max(1, Math.round(a.value * pct));
      return { key: a.key, value: v, text: meta.label.replace('{v}', v) };
    });
    item.level = level;
    item.value = Math.max(5, Math.round(src.value * (45 + level * 22) / (45 + from * 22)));
    return item;
  }

  // An item from the vault works at the strength of the floor and opens up to its own level.
  // item.full keeps its real numbers while it is held back.
  function limitItem(item, power) {
    if ((item.level || 1) <= power) return item;
    item.full = { level: item.level, stats: item.stats, affixes: item.affixes, value: item.value, temper: item.temper || 0 };
    item.temper = 0;
    return refitItem(item, power);
  }

  function refitItem(item, power) {
    tidyName(item);
    if (!item || !item.full) return item;
    if (power >= item.full.level) return releaseItem(item);
    scaleItem(item, item.full, power);
    item.temper = Math.max(item.temper || 0, Math.min(item.full.temper, power - 1));
    return item;
  }

  function releaseItem(item) {
    if (!item || !item.full) return item;
    var f = item.full;
    item.level = f.level;
    item.stats = f.stats;
    item.affixes = f.affixes;
    item.value = f.value;
    item.temper = Math.max(item.temper || 0, f.temper);
    delete item.full;
    return item;
  }

  // kit: another start from IS.KITS, or nothing
  function createStarterEquipment(classId, kit) {
    var cls = IS.TANK_CLASSES.find(function (c) { return c.id === classId; }) || IS.TANK_CLASSES[0];
    var start = kit ? kit.style : cls.weaponStyle;
    var baseCannon = CANNON_BASES.find(function (b) { return b.style === start; }) || CANNON_BASES[0];
    return {
      cannon: {
        uid: nextItemUid++,
        slot: 'cannon',
        rarity: classId && classId !== 'paladin' ? 'magic' : 'common',
        level: 1,
        isStarter: true,
        name: (kit || cls).weaponName || 'Ржавая 75-мм пушка',
        style: baseCannon.style,
        temper: 0,
        rune: null,
        stats: {
          dmg: kit ? Math.round(baseCannon.dmg * kit.dmgMult) : baseCannon.dmg,
          rof: baseCannon.rof,
          projSpeed: baseCannon.projSpeed,
          brickPower: baseCannon.brickPower || 1,
          count: baseCannon.count || 1,
          spread: baseCannon.spread || 0,
          splash: baseCannon.splash || 0,
          pierce: baseCannon.pierce || 0,
          chainLightning: baseCannon.chainLightning || 0,
          burn: !!baseCannon.burn,
          chill: !!baseCannon.chill,
          acid: !!baseCannon.acid,
          ricochet: baseCannon.ricochet || 0,
          critChance: baseCannon.critChance || 0,
          knockback: baseCannon.knockback || 0
        },
        affixes: [],
        value: 20
      },
      hull: {
        uid: nextItemUid++,
        slot: 'hull',
        rarity: 'common',
        level: 1,
        isStarter: true,
        name: 'Клёпаный корпус ополченца',
        stats: { hp: 50, armor: 4 },
        affixes: [],
        value: 15
      },
      tracks: {
        uid: nextItemUid++,
        slot: 'tracks',
        rarity: 'common',
        level: 1,
        isStarter: true,
        name: 'Старые траки',
        stats: { speed: 12, dashCd: 0 },
        affixes: [],
        value: 15
      },
      relic: {
        uid: nextItemUid++,
        slot: 'relic',
        rarity: 'common',
        level: 1,
        isStarter: true,
        name: 'Тусклый амулет Орла',
        stats: { energy: 15, energyRegen: 2.0 },
        affixes: [],
        value: 15
      }
    };
  }

  function rollRarity(floor, bonusChance) {
    // Quality-over-spam rarity curve: zero white trash from Floor 2+, juicy Rares & Uniques!
    var bonus = Math.min(45, bonusChance || 0);
    var flBonus = Math.min(10, (floor - 1) * 2.0);
    // A unique item by luck is an event; bosses and tasks give the others (specs/unique-looks)
    var uChance = 0.5 + flBonus * 0.08 + bonus * 0.035;
    var rChance = 23.5 + flBonus * 2.05 + bonus * 0.77;
    var mChance = rChance + 42 + bonus * 0.25;
    var r = IS.RNG.next() * 100;
    if (r < uChance) return 'unique';
    if (r < rChance) return 'rare';
    if (r < mChance || floor >= 2) return 'magic';
    return 'common';
  }

  function rollSetForItem(slot, style, uniqueId, rarityId) {
    if (!IS.ITEM_SET_IDS) return null;
    if (rarityId === 'common' || rarityId === 'magic') return null;
    if (rarityId === 'rare' && IS.RNG.next() > 0.42) return null;
    if (rarityId === 'unique' && IS.RNG.next() > 0.80) return null;

    // Thematic affinity for iconic uniques & weapon styles
    if (uniqueId === 'abyss_fang' || uniqueId === 'hell_vulcan' || uniqueId === 'forge_reactor' || uniqueId === 'phantom_tracks') return 'inferno';
    if (uniqueId === 'storm_hammer' || uniqueId === 'starfire_rail') return 'storm';
    if (uniqueId === 'bastion_hull' || uniqueId === 'eagle_aegis' || uniqueId === 'bastion_wrath') return 'citadel';
    if (uniqueId === 'ice_reaper' || uniqueId === 'plague_maw' || uniqueId === 'inquisitor_hull') return 'abyss';

    if (slot === 'cannon') {
      if (['flame', 'heavy', 'rockets', 'mortar'].indexOf(style) !== -1) return IS.RNG.next() < 0.72 ? 'inferno' : U.pick(IS.ITEM_SET_IDS);
      if (['plasma', 'lightning', 'rail', 'beam', 'orb'].indexOf(style) !== -1) return IS.RNG.next() < 0.72 ? 'storm' : U.pick(IS.ITEM_SET_IDS);
      if (['acid', 'frost', 'drill', 'shard', 'harpoon'].indexOf(style) !== -1) return IS.RNG.next() < 0.72 ? 'abyss' : U.pick(IS.ITEM_SET_IDS);
      if (['standard', 'twin', 'disc', 'ball'].indexOf(style) !== -1) return IS.RNG.next() < 0.65 ? 'citadel' : U.pick(IS.ITEM_SET_IDS);
    }
    return U.pick(IS.ITEM_SET_IDS);
  }

  // classId: only cannons of this class. Without it any of them, a tank is not known
  function generateItem(level, forcedSlot, forcedRarity, unlockedWeapons, classId) {
    var lvl = Math.max(1, level || 1);
    var rarityId = forcedRarity || rollRarity(lvl, 0);
    var rar = IS.RARITIES[rarityId] || IS.RARITIES.common;
    var allowSet = Array.isArray(unlockedWeapons) && unlockedWeapons.length ? unlockedWeapons : null;
    var fits = function (gun) {
      return (!classId || IS.isNativeWeapon(classId, gun.style)) && (!allowSet || allowSet.indexOf(gun.style) !== -1);
    };

    if (rarityId === 'unique') {
      // Balance Unique drops evenly across all 4 slots unless a slot is forced
      var targetSlot = forcedSlot || U.pick(['cannon', 'hull', 'tracks', 'relic']);
      var ofSlot = function (u) { return u.slot === targetSlot; };
      var candidates = UNIQUE_TEMPLATES.filter(function (u) { return ofSlot(u) && (u.slot !== 'cannon' || fits(u)); });
      if (!candidates.length) {
        // No unique cannon of the kinds this tank may find now: the find is something else
        if (classId) targetSlot = U.pick(['hull', 'tracks', 'relic']);
        candidates = UNIQUE_TEMPLATES.filter(ofSlot);
      }
      var ut = U.pick(candidates);
      var uStats = Object.assign({}, ut.base);
      if (uStats.dmg) uStats.dmg = scaleVal(uStats.dmg, lvl, 1.15);
      if (uStats.hp) uStats.hp = scaleVal(uStats.hp, lvl, 1.15);
      if (uStats.armor) uStats.armor = scaleVal(uStats.armor, lvl, 1.1);
      if (uStats.energy) uStats.energy = scaleVal(uStats.energy, lvl, 1.08);

      var uAffixes = ut.fixedAffixes.map(function (a) {
        var meta = AFFIX_POOL.find(function (p) { return p.key === a.key; });
        var v = meta && meta.flat ? a.value : Math.round(a.value * (1 + (lvl - 1) * 0.12));
        return {
          key: a.key,
          value: v,
          text: meta ? meta.label.replace('{v}', v) : (a.key + ' +' + v)
        };
      });

      return {
        uid: nextItemUid++,
        slot: ut.slot,
        rarity: 'unique',
        level: lvl,
        name: ut.name,
        style: ut.style || 'standard',
        uniqueId: ut.uniqueId,
        uniqueDesc: ut.uniqueDesc,
        setId: rollSetForItem(ut.slot, ut.style || 'standard', ut.uniqueId, 'unique'),
        stats: uStats,
        affixes: uAffixes,
        value: Math.round((45 + lvl * 22) * rar.valueMult)
      };
    }

    var slot = forcedSlot || U.pick(['cannon', 'hull', 'tracks', 'relic']);
    var base, stats = {}, style = 'standard', baseName;

    if (slot === 'cannon') {
      var cannonPool = CANNON_BASES.filter(fits);
      if (!cannonPool.length) cannonPool = CANNON_BASES.filter(function (b) { return !classId || IS.isNativeWeapon(classId, b.style); });
      base = U.pick(cannonPool);
      baseName = base.name;
      style = base.style;
      stats = {
        dmg: scaleVal(base.dmg, lvl, rar.powerMult),
        rof: +(base.rof * (0.94 + IS.RNG.next() * 0.16)).toFixed(2),
        projSpeed: base.projSpeed,
        brickPower: base.brickPower + (lvl >= 3 && IS.RNG.next() < 0.35 ? 1 : 0),
        count: base.count || 1,
        spread: base.spread || 0,
        splash: base.splash || 0,
        pierce: base.pierce || 0,
        chainLightning: base.chainLightning || 0,
        burn: !!base.burn,
        chill: !!base.chill,
        acid: !!base.acid,
        ricochet: base.ricochet || 0,
        critChance: base.critChance || 0,
        knockback: base.knockback || 0,
        drill: base.drill || 0,
        critBreaksSteel: (base.style === 'rail' && (rarityId === 'rare' || lvl >= 3))
      };
    } else if (slot === 'hull') {
      base = U.pick(HULL_BASES);
      baseName = base.name;
      stats = {
        hp: scaleVal(base.hp, lvl, rar.powerMult),
        armor: scaleVal(base.armor, lvl, rar.powerMult)
      };
    } else if (slot === 'tracks') {
      base = U.pick(TRACK_BASES);
      baseName = base.name;
      stats = {
        speed: Math.round(base.speed * rar.powerMult + (lvl - 1) * 3),
        dashCd: +(base.dashCd * rar.powerMult).toFixed(2)
      };
    } else {
      base = U.pick(RELIC_BASES);
      baseName = base.name;
      stats = {
        energy: scaleVal(base.energy, lvl, rar.powerMult),
        energyRegen: +(base.energyRegen * rar.powerMult + (lvl - 1) * 0.35).toFixed(1)
      };
    }

    // Roll distinct affixes without dropping count on duplicates
    var numAffixes = U.randInt(rar.affixCount[0], rar.affixCount[1]);
    var pool = AFFIX_POOL.filter(function (a) { return a.slots.indexOf(slot) !== -1; });
    var affixes = [];
    for (var i = 0; i < numAffixes && pool.length > 0; i++) {
      var pickIdx = Math.floor(IS.RNG.next() * pool.length);
      var pick = pool.splice(pickIdx, 1)[0];
      var raw = Math.round(U.randInt(pick.min, pick.max) * (rar.affixMult || 1));
      var val = pick.flat ? raw : Math.round(raw * (1 + (lvl - 1) * 0.14));
      affixes.push({
        key: pick.key,
        value: val,
        text: pick.label.replace('{v}', val)
      });
    }

    var name = baseName;
    if (rarityId === 'magic') {
      name = magicName(base, affixes.length);
    } else if (rarityId === 'rare') {
      IS.RNG.next(); // once the first word; the order of rolls stays as it was
      name = rareName(base, U.pick(RARE_SECOND));
    }

    return nameByPicture({
      uid: nextItemUid++,
      slot: slot,
      kind: slot === 'cannon' ? style : base.kind,
      rarity: rarityId,
      level: lvl,
      name: name,
      style: style,
      setId: rollSetForItem(slot, style, null, rarityId),
      stats: stats,
      affixes: affixes,
      value: Math.round((24 + lvl * 14) * rar.valueMult)
    });
  }

  // Which picture an item uses: the cannon style, or the base of armour, tracks and
  // relics. Appearance only. Items from older saves have no kind: it comes from the
  // unique id, the name or the closest stats, so it is the same on every load.
  var UNIQUE_KINDS = {
    bastion_hull: 'bastion', inquisitor_hull: 'gothic', phantom_tracks: 'phantom',
    eagle_aegis: 'seal', forge_reactor: 'heart'
  };
  function getItemKind(item) {
    if (!item) return null;
    if (item.slot === 'cannon') return item.style || 'standard';
    if (UNIQUE_KINDS[item.uniqueId]) return UNIQUE_KINDS[item.uniqueId];
    if (item.kind) return item.kind;
    var bases = BASES[item.slot];
    if (item.isStarter) return bases[0].kind;
    var low = (item.name || '').toLowerCase();
    var named = bases.find(function (b) { return low.indexOf(b.name.toLowerCase()) !== -1; });
    if (named) return named.kind;
    var st = item.stats || {};
    var ratio = function (o) {
      if (item.slot === 'hull') return o.hp / Math.max(1, o.armor);
      if (item.slot === 'tracks') return (o.speed || 0) / Math.max(0.01, o.dashCd || 0);
      return o.energy / Math.max(0.1, o.energyRegen);
    };
    var want = ratio(st) || 0, best = bases[0];
    bases.forEach(function (b) {
      if (Math.abs(ratio(b) - want) < Math.abs(ratio(best) - want)) best = b;
    });
    return best.kind;
  }

  function getItemPrimarySummary(item) {
    if (!item) return '';
    if (item.slot === 'cannon') {
      var st = item.stats || {};
      var multi = st.count > 1 ? (' ×' + st.count) : '';
      var trait = '';
      if (IS.GUN_WAYS[item.style]) trait = ' · ' + IS.GUN_WAYS[item.style].trait;
      else if (st.drill > 0) trait = ' · Сверлит';
      else if (st.chainLightning > 0) trait = ' · Цепь ×' + st.chainLightning;
      else if (st.pierce > 0) trait = ' · Пробитие ' + st.pierce;
      else if (st.splash >= 40) trait = ' · Взрыв ' + st.splash;
      else if (st.ricochet > 0) trait = ' · Рикошет';
      else if (st.burn) trait = ' · Огонь';
      else if (st.chill) trait = ' · Крио';
      else if (st.acid) trait = ' · Кислота';
      else if (st.critChance > 0) trait = ' · Крит +' + st.critChance + '%';
      return 'Урон ' + st.dmg + multi + ' · ' + st.rof + '/с' + trait;
    }
    if (item.slot === 'hull') {
      return 'HP +' + item.stats.hp + ' · Броня +' + item.stats.armor;
    }
    if (item.slot === 'tracks') {
      return 'Скорость +' + item.stats.speed;
    }
    return 'Энергия +' + item.stats.energy + ' · +' + item.stats.energyRegen + '/с';
  }

  // What a point of a property is worth. The same whether it is in the base of an item or among its affixes.
  var WORTH = {
    maxHp: 1, armor: 6.5, hpRegen: 14, eagleAura: 3.5, moveSpeed: 3.2, dashCd: 120, maxEnergy: 2, energyRegen: 18,
    splash: 0.9, pierce: 28, ricochet: 26, critChance: 3, lifesteal: 3.5, burn: 18, chill: 20, acid: 24, chainLightning: 32, drill: 5,
    damagePct: 1.4, fireRatePct: 1.4, critDmg: 1.4, skillPower: 1.4, goldFind: 1.4
  };
  var BASE_KEYS = { hp: 'maxHp', speed: 'moveSpeed', energy: 'maxEnergy' }; // the others have the same name

  // Everything an item gives, the base and the affixes together: { maxHp: 259, armor: 20 }.
  // Damage and pace of a cannon are not here: they multiply each other, see getShot
  function getItemGifts(item) {
    var out = {}, gun = item.slot === 'cannon';
    var add = function (key, value) {
      if (WORTH[key] && value && !(gun && (key === 'damagePct' || key === 'fireRatePct'))) out[key] = (out[key] || 0) + Number(value);
    };
    for (var stat in item.stats) add(BASE_KEYS[stat] || stat, item.stats[stat]);
    (item.affixes || []).forEach(function (a) { add(a.key, a.value); });
    return out;
  }

  // One shot of a cannon with its affixes and tempering, and shots per second. A drill counts with all
  // its bites, buckshot with the pellets that hit: all of them do only at arm's length
  function getShot(item) {
    var pct = function (key) { return (item.affixes || []).reduce(function (sum, a) { return a.key === key ? sum + a.value : sum; }, 0); };
    var temper = item.temper || 0;
    return {
      dmg: item.stats.dmg * (item.stats.count || 1) * (1 + (item.stats.drill || 0) * IS.DRILL.bite) * (IS.GUN_WAYS[item.style] ? IS.GUN_WAYS[item.style].hits : item.stats.spread >= 0.2 ? IS.FAN_HITS : 1) * (1 + temper * IS.TEMPER_DMG_PCT / 100) * (1 + pct('damagePct') / 100),
      rof: item.stats.rof * (temper >= 9 ? 1.12 : 1) * (1 + pct('fireRatePct') / 100)
    };
  }

  // What has no number to show
  function getItemExtras(item) {
    var temper = item.slot === 'cannon' ? item.temper || 0 : 0;
    return {
      rune: item.slot === 'cannon' && item.rune ? 38 : 0,
      marks: (temper >= 3 ? 16 : 0) + (temper >= 6 ? 16 : 0),
      unique: item.rarity === 'mythic' ? 140 : (item.rarity === 'unique' ? 65 : 0)
    };
  }

  function getItemScore(item) {
    if (!item) return 0;
    var s = 0, key, gifts = getItemGifts(item), extras = getItemExtras(item);
    if (item.slot === 'cannon') {
      var shot = getShot(item);
      s = shot.dmg * shot.rof;
    }
    for (key in gifts) s += gifts[key] * WORTH[key];
    for (key in extras) s += extras[key];
    return Math.round(s);
  }

  // A cannon of a new kind is worth trying: at least as strong as the worn one, the same tempering
  function matchStrength(item, worn) {
    item.temper = Math.max(item.temper || 0, worn.temper || 0);
    var lack = getItemScore(worn) - getItemScore(item), shot = getShot(item);
    if (lack > 0) item.stats.dmg = Math.ceil(item.stats.dmg * (1 + (lack + 1) / (shot.dmg * shot.rof)));
    return item;
  }

  // [more, less, now has it, has it no more]
  var CHANGE_WORDS = {
    dmg: ['сильнее бьёт', 'слабее бьёт'],
    rof: ['чаще стреляет', 'реже стреляет'],
    unique: ['выше качество', 'ниже качество', 'особая сила', 'без особой силы'],
    rune: ['есть руна', 'без руны'],
    marks: ['сильнее закалка', 'слабее закалка'],
    maxHp: ['больше прочности', 'меньше прочности'],
    armor: ['крепче броня', 'слабее броня'],
    hpRegen: ['лучше чинит танк', 'хуже чинит танк', 'чинит танк', 'не чинит танк'],
    eagleAura: ['лучше чинит Орла', 'хуже чинит Орла', 'чинит Орла', 'не чинит Орла'],
    moveSpeed: ['быстрее едет', 'медленнее едет'],
    dashCd: ['чаще таран', 'реже таран'],
    maxEnergy: ['больше энергии', 'меньше энергии'],
    energyRegen: ['быстрее копит энергию', 'медленнее копит энергию'],
    splash: ['шире взрыв', 'меньше взрыв'],
    pierce: ['лучше пробивает', 'хуже пробивает', 'пробивает насквозь', 'не пробивает насквозь'],
    ricochet: ['больше рикошетов', 'меньше рикошетов', 'есть рикошет', 'нет рикошета'],
    critChance: ['чаще криты', 'реже криты'],
    critDmg: ['сильнее криты', 'слабее криты'],
    lifesteal: ['больше лечит за урон', 'меньше лечит за урон', 'лечит за урон', 'не лечит за урон'],
    burn: ['поджигает', 'не поджигает'],
    chill: ['замедляет врагов', 'не замедляет врагов'],
    acid: ['разъедает врагов', 'не разъедает врагов'],
    drill: ['дольше сверлит', 'меньше сверлит', 'сверлит врага', 'не сверлит врага'],
    chainLightning: ['больше молний', 'меньше молний', 'бьёт молнией', 'не бьёт молнией'],
    damagePct: ['сильнее бьёт', 'слабее бьёт'],
    fireRatePct: ['чаще стреляет', 'реже стреляет'],
    skillPower: ['сильнее умения', 'слабее умения'],
    goldFind: ['больше золота', 'меньше золота']
  };
  // The same properties in the hint with numbers. No unit: a plain number; 'yes': the item has it or not.
  var FACTS = {
    dmg: ['Урон выстрела'], rof: ['Выстрелов в секунду'],
    maxHp: ['Прочность'], armor: ['Броня'], hpRegen: ['Ремонт танка'], eagleAura: ['Ремонт Орла'],
    moveSpeed: ['Скорость'], dashCd: ['Таран чаще', '%'], maxEnergy: ['Энергия'], energyRegen: ['Энергия в секунду'],
    splash: ['Радиус взрыва'], pierce: ['Пробивает врагов'], ricochet: ['Рикошеты'], critChance: ['Шанс крита', '%'],
    critDmg: ['Урон крита', '%'], lifesteal: ['Лечит за урон', '%'], burn: ['Поджигает', 'yes'], chill: ['Замедляет', 'yes'],
    acid: ['Разъедает', 'yes'], drill: ['Сверлит', 'yes'], chainLightning: ['Молнии'], damagePct: ['Урон', '%'], fireRatePct: ['Скорострельность', '%'],
    skillPower: ['Сила умений', '%'], goldFind: ['Золото', '%']
  };
  function factText(key, value) {
    if (!value) return '—';
    if (FACTS[key][1] === 'yes') return '✓';
    return String(+(key === 'dashCd' ? value * 100 : value).toFixed(key === 'dashCd' ? 0 : (value < 10 ? 2 : (value < 100 ? 1 : 0)))) + (FACTS[key][1] || '');
  }
  var CLOSE_SCORE = 0.05; // a smaller difference is not worth advice
  var SMALL_CHANGE = 0.03; // and a smaller change is not worth a word

  // An item against the worn one. sign: 1 better, -1 worse, 0 about the same.
  // gain, loss: what changes, in words, the most important first. rows: every property of the two with numbers.
  function compareItems(item, worn) {
    var a = getItemScore(item), b = getItemScore(worn), diff = a - b;
    var out = { sign: Math.abs(diff) <= b * CLOSE_SCORE ? 0 : (diff > 0 ? 1 : -1), gain: [], loss: [], rows: [] };
    if (!item || !worn) return out;
    var had = getItemGifts(worn), has = getItemGifts(item), changes = [];
    var note = function (key, now, before, worth) {
      var same = false;
      if (FACTS[key] && (now || before)) {
        var row = { label: FACTS[key][0], now: factText(key, now), before: factText(key, before), worth: worth };
        same = row.now === row.before; // equal numbers: no arrow and no word
        if (same) row.worth = 0;
        out.rows.push(row);
      }
      if (same || !worth) return;
      var w = CHANGE_WORDS[key], word = worth > 0 ? (!before && w[2]) || w[0] : (!now && w[3]) || w[1];
      changes.push({ word: word, worth: worth });
    };
    // The parts add up to the difference of the two ratings exactly, so a verdict always has its reason
    var key;
    for (key in WORTH) note(key, has[key], had[key], ((has[key] || 0) - (had[key] || 0)) * WORTH[key]);
    if (item.slot === 'cannon') {
      // One word about the shot and one about its pace, whatever they are made of
      var now = getShot(item), was = getShot(worn);
      var power = now.dmg * now.rof, before = was.dmg * was.rof;
      var share = Math.abs(power - before) < 1e-6 ? before : (power - before) / Math.log(power / before);
      note('dmg', now.dmg, was.dmg, share * Math.log(now.dmg / was.dmg));
      note('rof', now.rof, was.rof, share * Math.log(now.rof / was.rof));
    }
    var special = getItemExtras(item), wasSpecial = getItemExtras(worn);
    for (key in special) note(key, special[key], wasSpecial[key], special[key] - wasSpecial[key]);
    out.rows.sort(function (x, y) { return Math.abs(y.worth) - Math.abs(x.worth); });
    changes.sort(function (x, y) { return Math.abs(y.worth) - Math.abs(x.worth); }).forEach(function (c) {
      var list = c.worth > 0 ? out.gain : out.loss;
      // Many small changes may make a verdict together: then the largest of them is its reason
      var reason = !list.length && c.worth * out.sign > 0;
      if (!reason && Math.abs(c.worth) <= b * SMALL_CHANGE) return;
      if (list.indexOf(c.word) === -1) list.push(c.word);
    });
    return out;
  }

  // ==================== CUBE ITEM FUSION ====================
  function findFusionRecipe(itemA, itemB) {
    if (!itemA || !itemB || itemA.slot !== 'cannon' || itemB.slot !== 'cannon') return null;
    var sA = itemA.style, sB = itemB.style;
    for (var i = 0; i < IS.FUSION_RECIPES.length; i++) {
      var rec = IS.FUSION_RECIPES[i];
      if ((rec.inputs[0] === sA && rec.inputs[1] === sB) || (rec.inputs[0] === sB && rec.inputs[1] === sA)) {
        return rec;
      }
    }
    return null;
  }

  function syncUidCounter(items) {
    if (!Array.isArray(items)) return;
    for (var i = 0; i < items.length; i++) {
      if (items[i] && items[i].uid >= nextItemUid) {
        nextItemUid = items[i].uid + 1;
      }
    }
  }

  var FUSION_SPEED_BOOST = 1.15; // speed grows less than the rest
  var FUSION_MAIN = { cannon: 'dmg', hull: 'hp', tracks: 'speed', relic: 'energy' };

  // Rarity and stat growth of a plain fusion (no evolution recipe), or null. The cube
  // window shows the same numbers.
  function getFusionOutcome(itemA, itemB, forgeLvl) {
    if (itemA.rarity === 'mythic' || itemB.rarity === 'mythic') return null;
    var order = ['common', 'magic', 'rare', 'unique', 'mythic'];
    var rA = Math.max(0, order.indexOf(itemA.rarity));
    var rB = Math.max(0, order.indexOf(itemB.rarity));
    // Only two items of one rarity give the next one; otherwise the higher rarity stays
    var rarity = order[rA === rB ? rA + 1 : Math.max(rA, rB)];
    var boost = (rarity === 'mythic' ? 1.32 : 1.24) * (1 + (forgeLvl || 0) * 0.05);
    return {
      rarity: rarity,
      promoted: rA === rB,
      level: Math.max(itemA.level || 1, itemB.level || 1),
      boost: boost,
      main: FUSION_MAIN[itemA.slot], // the stat named in the window
      mainBoost: itemA.slot === 'tracks' ? FUSION_SPEED_BOOST : boost
    };
  }

  // Chance here depends on the pair alone: the outcome shown in the cube is the one that comes out,
  // and a look into the cube does not move the shared sequence of a Daily Run
  function fuseItems(itemA, itemB, forgeLvl, branchIdx) {
    if (!itemA || !itemB || itemA.slot !== itemB.slot) return null;
    var key = [itemA, itemB].map(function (it) { return it.uid + '|' + it.name; }).sort().join('|');
    return IS.RNG.withSeed('cube|' + key, function () { return melt(itemA, itemB, forgeLvl, branchIdx); });
  }

  function melt(itemA, itemB, forgeLvl, branchIdx) {
    var lvl = Math.max(itemA.level || 1, itemB.level || 1);
    var fBonus = 1 + (forgeLvl || 0) * 0.05;
    var recipe = findFusionRecipe(itemA, itemB);

    // 1. MYTHIC WEAPON EVOLUTION WITH 2 TACTICAL BRANCHES!
    if (recipe) {
      var bIdx = (branchIdx === 1 && recipe.branches && recipe.branches[1]) ? 1 : 0;
      var branch = (recipe.branches && recipe.branches[bIdx]) || null;
      var mStats = Object.assign({}, recipe.base);
      var bm = (branch && branch.mods) || {};
      if (bm.count !== undefined) mStats.count = bm.count;
      if (bm.spread !== undefined) mStats.spread = bm.spread;
      if (bm.splash !== undefined) mStats.splash = bm.splash;
      if (bm.pierce !== undefined) mStats.pierce = bm.pierce;
      if (bm.ricochet !== undefined) mStats.ricochet = bm.ricochet;
      if (bm.chainLightning !== undefined) mStats.chainLightning = bm.chainLightning;
      if (bm.knockback !== undefined) mStats.knockback = bm.knockback;
      if (bm.critBreaksSteel !== undefined) mStats.critBreaksSteel = bm.critBreaksSteel;
      if (bm.rofMult) mStats.rof = +(mStats.rof * bm.rofMult).toFixed(2);
      mStats.dmg = scaleVal(mStats.dmg, lvl, 1.05 * fBonus * (bm.dmgMult || 1));

      var mAffixes = recipe.affixes.map(function (a) {
        var meta = AFFIX_POOL.find(function (p) { return p.key === a.key; });
        var v = meta && meta.flat ? a.value : Math.round(a.value * (1 + (lvl - 1) * 0.14));
        return { key: a.key, value: v, text: meta ? meta.label.replace('{v}', v) : (a.key + ' +' + v) };
      });
      if (bm.extraAffix) {
        var eaMeta = AFFIX_POOL.find(function (p) { return p.key === bm.extraAffix.key; });
        var existEa = mAffixes.find(function (x) { return x.key === bm.extraAffix.key; });
        if (existEa) {
          existEa.value += bm.extraAffix.value;
          if (eaMeta) existEa.text = eaMeta.label.replace('{v}', existEa.value);
        } else {
          mAffixes.push({
            key: bm.extraAffix.key,
            value: bm.extraAffix.value,
            text: eaMeta ? eaMeta.label.replace('{v}', bm.extraAffix.value) : (bm.extraAffix.key + ' +' + bm.extraAffix.value)
          });
        }
      }
      // Inherit 1 extra affix from inputs if unique!
      var combined = (itemA.affixes || []).concat(itemB.affixes || []);
      for (var ci = 0; ci < combined.length && mAffixes.length < 5; ci++) {
        var cand = combined[ci];
        if (!mAffixes.some(function (x) { return x.key === cand.key; })) {
          mAffixes.push(Object.assign({}, cand));
        }
      }
      var recipeSets = {
        armageddon_volcano: 'inferno',
        zeus_lance: 'storm',
        blizzard_scatter: 'abyss',
        plague_shredder: 'abyss',
        imperial_triplex: 'citadel'
      };
      return {
        uid: nextItemUid++,
        slot: 'cannon',
        rarity: 'mythic',
        level: lvl,
        name: recipe.name + (branch ? (' · ' + branch.name) : ''),
        style: recipe.style,
        uniqueId: recipe.id,
        uniqueDesc: branch ? (branch.name + ': ' + branch.desc) : recipe.desc,
        setId: recipeSets[recipe.id] || itemA.setId || itemB.setId || 'inferno',
        evolved: true,
        branchId: branch ? branch.id : null,
        temper: Math.max(itemA.temper || 0, itemB.temper || 0),
        rune: itemA.rune || itemB.rune || null,
        stats: mStats,
        affixes: mAffixes,
        value: Math.round((85 + lvl * 35) * IS.RARITIES.mythic.valueMult),
        recipeId: recipe.id
      };
    }

    // 2. UNIVERSAL CUBE FUSION (Same Slot -> Requires BOTH inputs of matching tier to promote! No trash-to-Mythic exploit!)
    var outcome = getFusionOutcome(itemA, itemB, forgeLvl);
    if (!outcome) return null;
    var nextRar = outcome.rarity;

    // If fusing into Mythic armor/tracks/relic or Mythic cannon, supercharge the stronger base item!
    // Equally strong: the older one, whichever was put in first
    var ahead = getItemScore(itemA) - getItemScore(itemB) || itemB.uid - itemA.uid;
    var baseItem = ahead >= 0 ? itemA : itemB;
    var otherItem = baseItem === itemA ? itemB : itemA;
    var out = JSON.parse(JSON.stringify(baseItem));
    delete out.full; // melted at the strength it has here
    out.uid = nextItemUid++;
    out.rarity = nextRar;
    out.level = lvl;
    out.fused = true;

    var boost = outcome.boost;
    if (out.stats.dmg) out.stats.dmg = Math.round(out.stats.dmg * boost);
    if (out.stats.hp) out.stats.hp = Math.round(out.stats.hp * boost);
    if (out.stats.armor) out.stats.armor = Math.round(out.stats.armor * (1.20 * fBonus));
    if (out.stats.speed) out.stats.speed = Math.round(out.stats.speed * FUSION_SPEED_BOOST);
    if (out.stats.energy) out.stats.energy = Math.round(out.stats.energy * boost);
    if (out.stats.energyRegen) out.stats.energyRegen = +(out.stats.energyRegen * 1.20).toFixed(1);
    if (out.slot === 'cannon') {
      out.temper = Math.max(itemA.temper || 0, itemB.temper || 0);
      out.rune = itemA.rune || itemB.rune || null;
    }

    // Merge affixes from both items (up to 5 distinct affixes!)
    var merged = (baseItem.affixes || []).map(function (a) { return Object.assign({}, a); });
    var otherAff = otherItem.affixes || [];
    for (var oi = 0; oi < otherAff.length && merged.length < 5; oi++) {
      var oa = otherAff[oi];
      var existing = merged.find(function (m) { return m.key === oa.key; });
      if (existing) {
        existing.value = Math.round(existing.value + Math.max(1, oa.value * 0.45));
        var meta = AFFIX_POOL.find(function (p) { return p.key === existing.key; });
        if (meta) existing.text = meta.label.replace('{v}', existing.value);
      } else {
        merged.push(Object.assign({}, oa));
      }
    }
    out.affixes = merged;
    out.setId = baseItem.setId || otherItem.setId || (nextRar === 'mythic' ? rollSetForItem(out.slot, out.style, out.uniqueId, 'mythic') : null);
    nameByPicture(out);
    if (nextRar === 'mythic' && out.name.indexOf('★') !== 0) {
      out.name = '★ ' + out.name;
      out.uniqueDesc = out.uniqueDesc || 'Выковано в кубе из двух вещей.';
    }
    out.value = Math.round((45 + lvl * 24) * IS.RARITIES[nextRar].valueMult);
    return out;
  }

  IS.Loot = {
    hasUnique: function (style) { return UNIQUE_TEMPLATES.some(function (u) { return u.slot === 'cannon' && u.style === style; }); },
    scaleItem: scaleItem,
    limitItem: limitItem,
    refitItem: refitItem,
    tidyName: tidyName,
    tidyUnique: tidyUnique,
    releaseItem: releaseItem,
    UNIQUES: UNIQUE_TEMPLATES,
    CANNONS: CANNON_BASES,
    createStarterEquipment: createStarterEquipment,
    generateItem: generateItem,
    rollRarity: rollRarity,
    getItemPrimarySummary: getItemPrimarySummary,
    getItemScore: getItemScore,
    matchStrength: matchStrength,
    compareItems: compareItems,
    getItemKind: getItemKind,
    // What an affix does, in a word or two without its number
    affixWord: function (key) {
      var meta = AFFIX_POOL.find(function (p) { return p.key === key; });
      return meta ? meta.word : '';
    },
    ITEM_KINDS: {
      cannon: CANNON_BASES.map(function (b) { return b.style; }),
      hull: HULL_BASES.map(function (b) { return b.kind; }),
      tracks: TRACK_BASES.map(function (b) { return b.kind; }),
      relic: RELIC_BASES.map(function (b) { return b.kind; })
    },
    findFusionRecipe: findFusionRecipe,
    fuseItems: fuseItems,
    // The same item, but only to look at: it takes no number of its own
    previewFusion: function (itemA, itemB, forgeLvl, branchIdx) {
      var keep = nextItemUid;
      var item = fuseItems(itemA, itemB, forgeLvl, branchIdx);
      nextItemUid = keep;
      return item;
    },
    getFusionOutcome: getFusionOutcome,
    syncUidCounter: syncUidCounter
  };
})(window.IronSanctuary);
