/**
 * TANKONAUT — the learning plan (specs/first-steps/).
 * What is open depends only on the profile: the highest floor reached and the finished runs.
 * Something opened once stays open. A Daily Run and runs saved before the plan are always full.
 */
(function (IS) {
  'use strict';
  var say = IS.say;

  // floor / run: opens when the profile has reached this floor and finished this many runs.
  // text: one short line, shown once at the moment of use. el: what is highlighted until the first use.
  var near = function (g, range, test) {
    return g.enemies.some(function (e) {
      return e.hp > 0 && test(e) && IS.UTILS.dist(e.x, e.y, g.player.x, g.player.y) < range;
    });
  };
  var type = function (id) {
    return function (g) { return near(g, 430, function (e) { return e.typeId === id; }); };
  };
  var prop = function (kind) {
    return function (g) {
      return g.props.some(function (p) { return p.kind === kind && !p.captured && IS.UTILS.dist(p.x, p.y, g.player.x, g.player.y) < 260; });
    };
  };
  var crowd = function (g) { return near(g, 330, function () { return true; }) && g.player.energy >= 20; };
  var always = function () { return true; };
  var way = function (classId) {
    return function (g) { return g.player.classId === classId && g.wayWorked; };
  };
  // Something worth keeping, and a place for it
  var strongFind = function (g) {
    return g.meta.vault.length < g.getVaultCapacity() && g.player.inventory.some(function (it) { return it.rarity !== 'common' && it.rarity !== 'magic'; });
  };

  IS.LESSONS = [
    { id: 'move', floor: 1, text: say('Ехать: W, A, S, D'), pad: say('Ехать: [WASD]'), touch: say('Ведите левым пальцем, и танк поедет'), when: always,
      done: function (g) { return IS.UTILS.dist(g.player.x, g.player.y, g.floorSpawnPos.x, g.floorSpawnPos.y) > 80; } },
    { id: 'aim', floor: 1, text: say('Цельтесь мышью. Пушка стреляет сама'), pad: say('Пушка сама целится в ближнего врага'), touch: say('Пушка сама целится в ближнего врага'), when: function (g) { return near(g, 520, always); },
      done: function (g) { return g.kills > 0; } },
    { id: 'kit', floor: 1, text: say('Починить танк: F'), el: 'flask-btn',
      when: function (g) { return g.player.hp < g.player.stats.maxHp * 0.55 && g.player.flaskCharges > 0; } },
    { id: 'eagle', floor: 1, text: say('Враг идёт к Орлу. Без Орла рейд окончен'),
      when: function (g) { return !!g.raidWarning || g.enemies.some(function (e) { return e.raider; }); } },
    { id: 'gear', floor: 1, text: say('Ваши вещи: Tab'), el: 'btn-command', when: function (g) { return g.player.inventory.length > 0; } },

    { id: 'forge', floor: 1, text: say('За порталом ждёт кузница: там тратят золото'), when: function (g) { return g.map.portalOpen && g.player.gold >= 40; } },
    { id: 'tank', floor: 2 },
    { id: 'raid', floor: 2, text: say('Отряд обходит вас. Вернитесь к Орлу'),
      when: function (g) { return !!g.raidWarning && g.raidWarning.side !== 'front'; } },
    { id: 'kamikaze', floor: 2, enemy: true, text: say('Брандер взрывается. Стреляйте издали'), when: type('kamikaze') },
    { id: 'forges', floor: 2, mode: true },

    { id: 'dash', floor: 3, text: say('Таран: Пробел. В рывке танк неуязвим'), touch: say('Таран: большая кнопка. В рывке танк неуязвим'), el: 'slot-dash', when: function (g) { return near(g, 280, always); } },
    { id: 'shieldbearer', floor: 3, enemy: true, text: say('Щитовик закрыт спереди. Заезжайте сбоку'), when: type('shieldbearer') },

    { id: 'charge', floor: 3, text: say('Гончая разгоняется для тарана. Уйдите с её пути'),
      when: function (g) { return near(g, 430, function (e) { return e.typeId === 'scout' && e.strikeOn === 'warn'; }); } },

    { id: 'skill1', floor: 4, text: say('Умение: правая кнопка мыши'), pad: say('Умение: [ПКМ]'), touch: say('Это умение. Нажмите'), el: 'active-slot-0', when: crowd },
    { id: 'skills', floor: 4 },
    { id: 'barrel', floor: 4, text: say('Стреляйте по бочкам рядом с врагами'), when: prop('barrel') },
    { id: 'sniper', floor: 4, enemy: true, text: say('Егерь наводит луч и стреляет. Уйдите с луча'), when: type('sniper') },
    { id: 'siege', floor: 4, mode: true },

    { id: 'crew', floor: 5, text: say('Приказ экипажу: V'), el: 'btn-crew-order', when: function (g) { return g.runCrew.length > 0 && near(g, 420, always); } },
    { id: 'elite', floor: 5 },
    { id: 'leader', floor: 5, text: say('Элита ведёт отряд. Без неё он теряется'), when: function (g) { return near(g, 430, function (e) { return e.leads; }); } },
    { id: 'flamer', floor: 5, enemy: true, text: say('Огнемётчик поджигает пол. Съезжайте с полосы'), when: type('flamer') },
    { id: 'hunt', floor: 5, mode: true },

    { id: 'route', floor: 6 },
    { id: 'skill2', floor: 6, text: say('Второе умение: Q'), el: 'active-slot-1', when: crowd },
    { id: 'driver', floor: 6 },
    { id: 'heavy', floor: 6, enemy: true, text: say('Джаггернаут бьёт по земле вблизи. Держитесь дальше'), when: type('heavy') },
    { id: 'mortar', floor: 6, enemy: true, text: say('Мортира бьёт в круг на полу. Уезжайте из него'), when: type('mortar') },
    { id: 'escort', floor: 6, mode: true },

    { id: 'tree', floor: 7, text: say('Выберите ветку танка: P'), el: 'btn-command', when: function (g) { return g.player.canSpendTreePoint(); } },
    { id: 'sly', floor: 7, text: say('Вас отвлекают. Второй отряд идёт к Орлу'),
      when: function (g) { var s = g.raid && g.raid.sly; return !!s && (s.shown > 0 || s.dust > 0); } },
    { id: 'trophies', floor: 7 },
    { id: 'gunner', floor: 7 },
    { id: 'cryo', floor: 7, enemy: true, text: say('Крио-Страж замедляет. Уходите тараном'), when: type('cryo') },
    { id: 'tesla', floor: 7, enemy: true, text: say('Тесла-Танк стреляет веером. Уезжайте вбок'), when: type('tesla') },

    { id: 'build', floor: 8, text: say('Стены, мины и турели: B'), el: 'btn-build', when: function (g) { return g.player.gold >= 40; } },
    { id: 'turret', floor: 8, text: say('Постойте у турели, и она станет вашей'), when: prop('neutral_turret') },
    { id: 'pylon', floor: 8, text: say('Выстрелите в пилон: он ударит врагов молнией'), when: prop('tesla_pylon') },
    { id: 'skill3', floor: 8, text: say('Третье умение: E'), el: 'active-slot-2', when: crowd },
    { id: 'loader', floor: 8 },
    { id: 'sapper', floor: 8, enemy: true, text: say('Сапёр ломает сталь. Не пускайте его к Орлу'), when: type('sapper') },
    { id: 'medic', floor: 8, enemy: true, text: say('Ремонтник чинит врагов. Начните с него'), when: type('medic') },

    { id: 'early', floor: 9, text: say('Босса можно вызвать раньше ради награды'), el: 'btn-siege', when: always },
    { id: 'cube', floor: 9, text: say('Тигель переплавляет вещи: C'), el: 'btn-command', when: function (g) { return g.player.inventory.length >= 3; } },
    { id: 'skill4', floor: 9, text: say('Четвёртое умение: R'), el: 'active-slot-3', when: crowd },

    // What the tank does in its own way: said when it has worked for the first time
    { id: 'way_paladin', floor: 3, text: say('Щит после тарана прикроет и Орла, если он рядом'), when: way('paladin') },
    { id: 'way_pyro', floor: 1, text: say('Огонь перекидывается на соседей. Сгоняйте врагов в кучу'), when: way('pyro') },
    { id: 'way_techno', floor: 1, text: say('Остановитесь: турель окопается и будет стрелять чаще'), when: way('techno') },
    { id: 'way_cryo_sniper', floor: 1, text: say('Постойте на месте: пушка копит сильный выстрел'), when: way('cryo_sniper') },

    { id: 'rules', floor: 1, run: 2 },
    { id: 'events', floor: 5, run: 2 },
    { id: 'cataclysm', floor: 2, run: 2, text: say('Пол светится: сейчас ударит. Уезжайте'), when: function (g) { return g.hotWarnings.length > 0; } },
    { id: 'base', floor: 2, run: 3, text: say('Сильную вещь можно оставить в сейфе: Tab'), el: 'btn-command', when: strongFind }
  ];
  var BY_ID = {};
  IS.LESSONS.forEach(function (l) { BY_ID[l.id] = l; });

  // By the highest floor reached. pack: share of the usual number of enemies.
  // pay: how much more an enemy gives, so that floor 6 meets the level and gold it expects. Only for
  // the enemies that a floor has a fixed number of: endless reinforcements would become a farm.
  IS.LESSON_FLOORS = [
    { pack: 0.5, pay: 1.7, mode: 'altars' },
    { pack: 0.6, pay: 2.1, mode: 'forges' },
    { pack: 0.7, pay: 2.5, mode: 'altars' },
    { pack: 0.8, pay: 2.1, mode: 'siege' },
    { pack: 0.9, pay: 2.8, mode: 'hunt' }
  ];
  IS.LESSON_LAST_FLOOR = 10;
  var HINT_SEC = 7, HINT_MIN_SEC = 1.2;

  IS.Lessons = {
    open: function (g, id) {
      var l = BY_ID[id];
      if (id === 'base' && g.isShortRun) return false; // its vault is closed: no hint, no light on the button
      return !g.lessons || !l || (g.meta.learnedFloor >= l.floor && g.meta.runsDone >= (l.run || 0));
    },

    // Will it be open when this floor is reached
    openOn: function (g, id, floor) {
      var l = BY_ID[id];
      return this.open(g, id) || (Math.min(IS.LESSON_LAST_FLOOR, floor) >= l.floor && g.meta.runsDone >= (l.run || 0));
    },

    // The base in the main menu: there the plan of the last run says nothing
    homeOpen: function (meta) {
      return meta.learnedFloor >= BY_ID.base.floor && meta.runsDone >= BY_ID.base.run;
    },

    // The rules of the floors before the choice of the route; null when the plan does not hold them back
    floorRules: function (g) {
      return (g.lessons && IS.LESSON_FLOORS[g.meta.learnedFloor - 1]) || null;
    },

    // A new floor is reached: called before anything is put on it
    reach: function (g, floor) {
      if (g.isDailyRun) return;
      var reached = Math.min(IS.LESSON_LAST_FLOOR, floor);
      if (reached > (g.meta.learnedFloor || 0) && !g.isShortRun) {
        g.meta.learnedFloor = reached;
        g.saveMeta(); // the tab may be closed before anything else saves the profile
      }
      if (!g.lessons) return;
      var slots = 0;
      while (slots < 4 && this.open(g, 'skill' + (slots + 1))) slots++;
      g.player.slotLimit = slots;
      g.player._checkSkillProgression(null);
    },

    // An enemy of a kind that is not open yet comes as an ordinary one
    typeOf: function (g, typeId) { return this.open(g, typeId) ? typeId : 'soldier'; },
    tierOf: function (g, tier) { return tier === 'boss' || this.open(g, 'elite') ? tier : 'normal'; },

    // Weights of a biome without the closed kinds. On the first visit the new kind is always there;
    // later the biome has only its own.
    enemyTable: function (g, table, floor) {
      if (!g.lessons) return table;
      var self = this, firstVisit = g.meta.learnedFloor === floor;
      var has = function (list, id) { return list.some(function (row) { return row[0] === id; }); };
      var out = table.filter(function (row) { return self.open(g, row[0]); });
      IS.LESSONS.forEach(function (l) {
        if (firstVisit && l.enemy && l.floor === floor && !has(out, l.id)) out.push([l.id, 22]);
      });
      if (out.length < 3) {
        ['soldier', 'scout'].forEach(function (id) { if (!has(out, id)) out.push([id, 24]); });
      }
      return out;
    },

    // Where the portal leads while the route is not chosen by the player; null: the player chooses
    plannedFloor: function (g, floor) {
      if (this.open(g, 'route') || floor >= BY_ID.route.floor || !g.campaignGraph || !g.campaignGraph[floor]) return null;
      var node = g.campaignGraph[floor][0], fresh = floor > g.meta.learnedFloor;
      return {
        biomeId: g.placesTo(floor)[0],
        modeId: fresh ? IS.LESSON_FLOORS[floor - 1].mode : (this.open(g, node.modeId) ? node.modeId : 'altars'),
        bonusId: null // a reward is chosen: a camp on every floor would repair the tank and the Eagle for nothing
      };
    },

    // The player did it: no more highlight, and the line goes away
    used: function (g, id) {
      if (!g.lessons || !this.open(g, id) || g.meta.taught[id] === 2) return;
      g.meta.taught[id] = 2;
      g.saveMeta();
    },

    // The hint to show now, if there is one. On a phone it has the place of the banners, so it waits for them.
    next: function (g) {
      if (!g.lessons || g.lessonHint || (IS.Touch.on && g.ui.messageUp())) return null;
      var self = this;
      return IS.LESSONS.find(function (l) { return l.text && !g.meta.taught[l.id] && self.open(g, l.id) && l.when(g); }) || null;
    },

    phrase: function (id) { return (IS.Gamepad.on && BY_ID[id].pad) || (IS.Touch.on && BY_ID[id].touch) || BY_ID[id].text; },

    // The hint is about to say it: a banner with the same words is not needed
    saysNext: function (g, id) {
      var next = this.next(g);
      return !!next && next.id === id;
    },

    // One line at a time. It does not stop the fight.
    update: function (g, dt) {
      if (!g.lessons) return;
      var taught = g.meta.taught, now = g.lessonHint;
      if (now) {
        now.age += dt;
        var l = BY_ID[now.id], did = taught[now.id] === 2 || (l.done && l.done(g));
        if (now.age < HINT_MIN_SEC || (!did && now.age < HINT_SEC)) return;
        if (did || !l.el) taught[now.id] = 2;
        g.lessonHint = null;
        g.saveMeta();
        g.ui.showLessonHint('');
        return;
      }
      var next = this.next(g);
      if (!next) return;
      taught[next.id] = 1;
      g.lessonHint = { id: next.id, age: 0 };
      g.ui.showLessonHint(this.phrase(next.id));
    },

    // Buttons to highlight: open and not used yet
    fresh: function (g) {
      if (!g.lessons) return [];
      var self = this;
      return IS.LESSONS.filter(function (l) {
        return l.el && l.floor > 1 && g.meta.taught[l.id] !== 2 && self.open(g, l.id);
      }).map(function (l) { return l.el; });
    },

    // def: the profile being loaded, raw: what was stored. A profile from before the plan goes on
    // from its best floor and keeps the base and the vault, whatever its number of runs.
    load: function (raw, def) {
      def.learnedFloor = 0;
      def.taught = {};
      if (!raw) return;
      if (raw.learnedFloor !== undefined) {
        def.learnedFloor = raw.learnedFloor;
        def.taught = raw.taught || {};
        return;
      }
      if (!(def.bestFloor > 0)) return;
      def.learnedFloor = Math.min(IS.LESSON_LAST_FLOOR, def.bestFloor);
      def.runsDone = Math.max(3, def.runsDone);
      IS.LESSONS.forEach(function (l) { if (l.floor <= def.learnedFloor) def.taught[l.id] = 2; });
    }
  };

  // ---- Bestiary (specs/bestiary/): who has been met and what to do about them ----
  // An enemy with a hint has the text of the hint.
  var NOTES = {
    soldier: say('Легионер едет прямо на вас. Бейтесь лоб в лоб'),
    scout: say('Гончая заходит сбоку и таранит с разгона. Уйдите с её пути'),

    crusher: say('Стреляет во все стороны сразу. Вставайте между снарядами'),
    moloch: say('Обстреливает место, где вы стоите. Всё время двигайтесь'),
    leviathan: say('Его снаряды замедляют, и он зовёт помощников. Сначала уберите их'),
    behemoth: say('Оставляет мины и посылает к вам врагов. Держитесь от него дальше'),
    iron_lord: say('Бьёт во все стороны и посылает охрану к Орлу. Не забывайте об Орле'),
    drowned_admiral: say('Накрывает веером, его снаряды замедляют. Уходите вбок'),
    dune_scorpion: say('Стреляет быстро и точно. Не стойте на месте'),
    archon_tesla: say('Заряжается от пилона. Сбейте пилон, и босс замрёт'),
    crimson_cardinal: say('Чинится, когда попадает в вас. Уклоняйтесь от веера'),
    gear_juggernaut: say('Его снаряды отскакивают от стен. Броня слабеет, когда он попадает под пар или взрыв'),

    elite_absorb: say('Втягивает ваши снаряды и бросает их назад. Сбейте его тараном'),
    elite_ring: say('Бьёт кольцом по полу. Вплотную к нему безопасно'),
    elite_harpoon: say('Цепляет танк цепью. Таран её рвёт'),
    elite_summoner: say('Зовёт на помощь Гончих. Начните с него'),
    elite_miner: say('Оставляет за собой мины. Не гонитесь по его следу'),
    elite_vampiric: say('Чинится, когда попадает в вас. Уклоняйтесь'),
    elite_shielded: say('Его щит восстанавливается. Не давайте передышки'),
    elite_sniper: say('Бьёт дальше и больнее обычного. Не стойте на месте'),
    elite_multishot: say('Стреляет тремя снарядами сразу. Уезжайте вбок'),
    elite_fiery: say('Его снаряды взрываются. Не стойте у стен'),
    elite_berserker: say('Чем сильнее побит, тем злее. Добивайте сразу'),
    elite_fast: say('Ездит и стреляет быстрее обычного. Не дайте себя окружить')
  };
  var MET_RANGE = 430;

  IS.Bestiary = {
    groups: function () {
      return [
        { id: 'foes', name: say('Враги'), ids: Object.keys(IS.ENEMY_TYPES) },
        { id: 'bosses', name: say('Боссы'), ids: Object.keys(IS.BOSSES), boss: true },
        { id: 'elites', name: say('Элита'), ids: IS.ELITE_MAIN.map(function (id) { return 'elite_' + id; }), elite: true }
      ];
    },

    entry: function (id) {
      var def = IS.ENEMY_TYPES[id] || IS.BOSSES[id];
      var trait = IS.ELITE_AFFIXES.concat(IS.ELITE_TRICKS).find(function (a) { return 'elite_' + a.id === id; });
      return { name: def ? def.name : trait.label, text: NOTES[id] || BY_ID[id].text };
    },

    // Met: as near as for a hint. No message and no reward.
    update: function (g) {
      var met = g.meta.met, before = g.enemies.length, news = false;
      for (var i = 0; i < before; i++) {
        var e = g.enemies[i], elite = e.tier === 'champion' || e.tier === 'unique', word = elite ? e.mainTrait() : null;
        var key = word && 'elite_' + word.id;
        if (e.hp <= 0 || (met[e.typeId] && (!key || met[key]))) continue;
        if (IS.UTILS.dist(e.x, e.y, g.player.x, g.player.y) > MET_RANGE) continue;
        met[e.typeId] = true;
        if (key) met[key] = true;
        news = true;
      }
      if (news) g.saveMeta();
    },

    // Profiles from before the bestiary: the ordinary enemies of the floors they have reached
    load: function (raw, def) {
      def.met = {};
      if (!raw) return;
      if (raw.met && typeof raw.met === 'object') { def.met = raw.met; return; }
      Object.keys(IS.ENEMY_TYPES).forEach(function (id) {
        if (def.learnedFloor >= (BY_ID[id] ? BY_ID[id].floor : 1)) def.met[id] = true;
      });
    }
  };
})(window.IronSanctuary);
