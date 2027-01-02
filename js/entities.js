window.IronSanctuary = window.IronSanctuary || {};

(function (IS) {
  var say = IS.say;
  var U = IS.UTILS;
  var TS = IS.TILE_SIZE;

  function PlayerTank(x, y, classId, kit) {
    this.x = x;
    this.y = y;
    this.classId = classId || 'paladin';
    this.radius = 15;
    this.hullAngle = -Math.PI / 2;
    this.turretAngle = -Math.PI / 2;
    this.recoil = 0;
    this.treadTimer = 0;
    this.vx = 0;
    this.vy = 0;

    // RPG Progression
    this.level = 1;
    this.xp = 0;
    this.xpToNext = IS.xpForLevel(1);
    this.gold = 25;
    this.statPoints = 0;
    this.alloc = {
      firepower: 0, // +dmg%, +critDmg
      armor: 0,     // +maxHp, +armor
      mobility: 0,  // +speed, +fireRate%
      arcane: 0     // +maxEnergy, +skillPower, +energyRegen
    };

    this.equipment = IS.Loot.createStarterEquipment(this.classId, kit);
    this.inventory = [];
    this.maxInventory = 24;

    // Tank Upgrades (0..5 each)
    this.upgrades = {
      gunBore: 0,
      autoloader: 0,
      plating: 0,
      engine: 0,
      reactor: 0,
      fieldRepair: 0
    };

    // Crew Members (role-based XP so each member levels from their actual specialty!)
    this.crew = {};
    for (var ci = 0; ci < IS.CREW_ROSTER.length; ci++) {
      var cm = IS.CREW_ROSTER[ci];
      this.crew[cm.id] = {
        id: cm.id,
        level: 1,
        xp: 0,
        xpToNext: 130,
        tier1: null,
        tier2: null
      };
    }

    // Level-Up Chosen Combat Talents & Passive Tree
    this.talents = {};
    this.trophies = []; // ids from IS.TROPHIES in the order they were taken
    this.flywheel = 0; // kills since the last hit, for the trophy of that name
    this.notches = 0; // kills for the trophy of that name
    this.sealed = 0; // floors without a purchase in the forge
    this.sealBroken = false;
    this.smoke = null; // where the enemies lost the tank
    this.stillTime = 0;
    this.clockTimer = 0;  // faster fire after a skill (trophy "clock")
    this.currentTimer = 0; // faster turret after a skill (Двойной ток)
    this.hotRun = 0; // burning enemies that make the tank faster (Жаркий ход)
    this.surge = false;   // the shot after a ram is stronger (trophy "surge")
    this.treePoints = 1; // Start with 1 tree point so players can feel the tree immediately!
    this.treeNodes = { origin: true };
    this.pendingLevelUps = 0;
    this.slotLimit = 4; // fewer while the learning plan opens skills one by one
    this.dead = false;
    this.invulnTimer = 0;
    this.droneAngle = 0;
    this.droneFireTimer = 0;
    this.fireAuraTick = 0;
    this.autoMortarTimer = 2.0;
    this.levelShockwave = 0;
    this.equipFx = 0;
    this.equipFxColor = '#ffffff';
    this.driveXpAccum = 0;
    this.citadelBarrierCd = 0;
    this.setStormTimer = 1.0;
    this.setInfernoTrailTimer = 0;
    this.setShotCounter = 0;
    this.nearEagleBuff = false;

    // Resources & Buffs
    this.stats = {};
    this.recomputeStats(true);
    this.hp = this.stats.maxHp;
    this.energy = this.stats.maxEnergy;

    this.maxFlaskCharges = this.stats.maxFlaskCharges || 3;
    this.flaskCharges = this.maxFlaskCharges;
    this.flaskKills = 0;

    // Progressive Active Skill Loadout (4 customizable slots unlocking at Lvls 1, 2, 4, 6 + Rank 1..5 upgrades!)
    var clsObj = IS.TANK_CLASSES.find(function (c) { return c.id === this.classId; }.bind(this)) || IS.TANK_CLASSES[0];
    var startSk = (kit && kit.skill) || (clsObj && clsObj.starterSkill) || 'fan';
    this.skillLoadout = [startSk, null, null, null];
    this.skillRanks = { dash: 1, fan: 1, shield: 1, mortar: 1, nova: 1, turret: 1, overcharge: 1 };
    this.unlockedSkills = { dash: true };
    this.unlockedSkills[startSk] = true;
    this.unlockedSkills[startSk === 'shield' ? 'fan' : 'shield'] = true;
    this.newSkillBadge = 0;

    this.fireTimer = 0;
    this.cooldowns = { fan: 0, shield: 0, dash: 0, mortar: 0, nova: 0, turret: 0, overcharge: 0 };
    this.shieldTimer = 0;
    this.shieldHp = 0;
    this.overchargeTimer = 0;
    this.frostNovaWave = 0;
    this.slowTimer = 0;
    this.autoAegisCd = 0;
    this.isMoving = false;
    this.dashTimer = 0;
    this.dashDirX = 0;
    this.dashDirY = 0;
    this.dashHitSet = {};
    this.dashMineTimer = 0;
    this.hitFlash = 0;
    this.muzzleFlash = 0;
  }

  PlayerTank.prototype.getTotalUpgradeLevels = function () {
    var sum = 0;
    for (var k in this.upgrades) {
      if (this.upgrades.hasOwnProperty(k)) sum += this.upgrades[k];
    }
    return sum;
  };

  PlayerTank.prototype.getTankTier = function () {
    var pts = this.getTotalUpgradeLevels();
    var tier = IS.TANK_TIERS[0];
    for (var i = 0; i < IS.TANK_TIERS.length; i++) {
      if (pts >= IS.TANK_TIERS[i].minPts) tier = IS.TANK_TIERS[i];
    }
    return tier;
  };

  PlayerTank.prototype.getUpgradeCost = function (upgId) {
    var def = IS.TANK_UPGRADES.find(function (u) { return u.id === upgId; });
    if (!def) return 9999;
    var lvl = this.upgrades[upgId] || 0;
    return Math.round(def.baseCost * IS.GROWTH.price + def.costStep * IS.GROWTH.step * lvl);
  };

  PlayerTank.prototype.isCrewMemberUnlocked = function (crewId) {
    if (IS.game && IS.game.isCrewUnlocked) return IS.game.isCrewUnlocked(crewId);
    return true;
  };

  PlayerTank.prototype.hasPerk = function (crewId, perkId) {
    if (!this.isCrewMemberUnlocked(crewId)) return false;
    var m = this.crew[crewId];
    return !!m && (m.tier1 === perkId || m.tier2 === perkId);
  };

  PlayerTank.prototype.countUnselectedPerks = function () {
    var count = 0;
    for (var i = 0; i < IS.CREW_ROSTER.length; i++) {
      var def = IS.CREW_ROSTER[i];
      if (!this.isCrewMemberUnlocked(def.id)) continue;
      var m = this.crew[def.id];
      if (!m) continue;
      if (m.level >= def.perks.tier1.reqLevel && !m.tier1) count++;
      if (m.level >= def.perks.tier2.reqLevel && !m.tier2) count++;
    }
    return count;
  };

  PlayerTank.prototype.getCrewTrainCost = function (crewId) {
    var m = this.crew[crewId];
    return Math.round(85 * Math.pow(1.48, (m ? m.level : 1) - 1));
  };

  // Points left after the last step of the last branch have nowhere to go: nothing calls to spend them
  PlayerTank.prototype.canSpendTreePoint = function () {
    var map = this.treeNodes, PT = IS.PassiveTree;
    return this.treePoints > 0 && PT.ROADS.some(function (road) { return PT.nextStep(map, road); });
  };

  PlayerTank.prototype.allocateTreeNode = function (nodeId) {
    if (this.treePoints <= 0) return false;
    if (!IS.PassiveTree || !IS.PassiveTree.canAllocate(this.treeNodes, nodeId)) return false;
    this.treeNodes[nodeId] = true;
    this.treePoints -= 1;
    this.recomputeStats(false);
    return true;
  };

  PlayerTank.prototype.getSpentTreePoints = function () {
    var count = 0;
    for (var k in this.treeNodes) {
      if (this.treeNodes.hasOwnProperty(k) && this.treeNodes[k] && k !== 'origin') count++;
    }
    return count;
  };

  PlayerTank.prototype.respecTree = function (cost) {
    var spent = this.getSpentTreePoints();
    if (spent <= 0 || this.gold < cost) return false;
    this.gold -= cost;
    this.treeNodes = { origin: true };
    this.treePoints += spent;
    this.recomputeStats(false);
    return true;
  };

  PlayerTank.prototype.getWeaponTemperCost = function () {
    var c = this.equipment.cannon;
    var lvl = (c && c.temper) || 0;
    return Math.round(80 * Math.pow(1.48, lvl));
  };

  PlayerTank.prototype.temperEquippedCannon = function () {
    var c = this.equipment.cannon;
    if (!c) return false;
    var lvl = c.temper || 0;
    if (lvl >= 10) return false;
    var cost = this.getWeaponTemperCost();
    if (this.gold < cost) return false;
    this.gold -= cost;
    c.temper = lvl + 1;
    this.recomputeStats(false);
    return true;
  };

  PlayerTank.prototype.socketWeaponRune = function (runeId) {
    var c = this.equipment.cannon;
    if (!c || c.rune === runeId) return false;
    var rune = IS.WEAPON_RUNES.find(function (r) { return r.id === runeId; });
    if (!rune || this.gold < rune.cost) return false;
    this.gold -= rune.cost;
    c.rune = runeId;
    this.recomputeStats(false);
    return true;
  };

  PlayerTank.prototype.recomputeStats = function (keepRatios) {
    var hpRatio = this.stats.maxHp ? this.hp / this.stats.maxHp : 1;
    var enRatio = this.stats.maxEnergy ? this.energy / this.stats.maxEnergy : 1;

    var eq = this.equipment;
    var c = eq.cannon.stats;
    var h = eq.hull.stats;
    var t = eq.tracks.stats;
    var r = eq.relic.stats;
    var upg = this.upgrades;
    var cr = this.crew;

    var cmdLvl = (cr.commander && this.isCrewMemberUnlocked('commander')) ? cr.commander.level : 0;
    var gunLvl = (cr.gunner && this.isCrewMemberUnlocked('gunner')) ? cr.gunner.level : 0;
    var drvLvl = (cr.driver && this.isCrewMemberUnlocked('driver')) ? cr.driver.level : 0;
    var ldrLvl = (cr.loader && this.isCrewMemberUnlocked('loader')) ? cr.loader.level : 0;
    var tal = this.talents || {};
    var tMulti = tal.multishot || 0;
    var tDrone = tal.drone || 0;
    var tFireAura = tal.fire_aura || 0;
    var tExpl = tal.explosive_shells || 0;
    var tChain = tal.chain_arc || 0;
    var tAutoMortar = tal.auto_mortar || 0;
    var tWall = tal.wallbreaker || 0;
    var tOver = tal.overdrive || 0;
    var tRico = tal.ricochet_storm || 0;
    var tVamp = tal.vampiric_citadel || 0;

    var s = {
      baseDmg: (c.dmg || 20) * (1 + (eq.cannon.temper || 0) * IS.TEMPER_DMG_PCT / 100),
      damagePct: (this.level - 1) * 5 + this.alloc.firepower * 6 + upg.gunBore * 8 + gunLvl * 5 + tExpl * 14 + tWall * 15,
      fireRate: c.rof || 2.2,
      fireRatePct: (this.level - 1) * 3 + this.alloc.mobility * 4 + upg.autoloader * 8 + ldrLvl * 5 + tOver * 28 + ((eq.cannon.temper || 0) >= 9 ? 12 : 0),
      projSpeed: (c.projSpeed || 460) + tOver * 35,
      projCount: (c.count || 1) + tMulti,
      spread: Math.max(c.spread || 0, ((c.count || 1) + tMulti) > 1 ? 0.11 : 0),
      projSizeBonus: Math.min(3.5, (this.level - 1) * 0.25 + tExpl * 0.9 + tWall * 0.5 + (eq.cannon.temper || 0) * 0.12),
      brickPower: (c.brickPower || 1) + (upg.gunBore >= 3 ? 1 : 0) + (upg.gunBore >= 5 ? 1 : 0) + (upg.gunBore >= 8 ? 1 : 0) + tWall * 2 + ((eq.cannon.temper || 0) >= 6 ? 1 : 0),
      splash: (c.splash || 0) + (this.hasPerk('gunner', 'cluster_rounds') ? 26 : 0) + tExpl * 34,
      pierce: (c.pierce || 0) + (this.hasPerk('gunner', 'ap_shells') ? 1 : 0) + tWall,
      ricochet: (c.ricochet || 0) + (this.hasPerk('gunner', 'ricochet_shot') ? 1 : 0) + tRico * 2,
      burn: !!c.burn,
      critBurn: this.hasPerk('gunner', 'inferno_crits'),
      chill: !!c.chill,
      critFreeze: !!c.critFreeze,
      acid: !!c.acid,
      drill: c.drill || 0,
      rapid: !!c.rapid || eq.cannon.style === 'gatling',
      knockback: c.knockback || 0,
      critBreaksSteel: !!c.critBreaksSteel,
      chainLightning: (c.chainLightning || 0) + tChain * 2,
      cannonStyle: eq.cannon.style || 'standard',
      droneCount: tDrone,
      fireAuraLevel: tFireAura,
      autoMortarLevel: tAutoMortar,

      maxHp: 110 + (h.hp || 0) + (this.level - 1) * 24 + this.alloc.armor * 24 + upg.plating * 45 + tVamp * 75,
      armor: 4 + (h.armor || 0) + this.alloc.armor * 3 + upg.plating * 4 + drvLvl * 3,
      hpRegen: 0.6 + upg.fieldRepair * 1.8,
      maxFlaskCharges: 3 + (upg.fieldRepair >= 2 ? 1 : 0) + (upg.fieldRepair >= 4 ? 1 : 0) + (upg.fieldRepair >= 7 ? 1 : 0),

      moveSpeed: 145 + (t.speed || 0) + this.alloc.mobility * 7 + upg.engine * 10 + drvLvl * 5 + tOver * 15,
      moveSpeedPct: 0,
      dashCdReduction: (t.dashCd || 0) + drvLvl * 0.04,
      dashDmgPct: upg.engine * 18 + (this.hasPerk('driver', 'bulldozer') ? 45 : 0),
      bulldozer: this.hasPerk('driver', 'bulldozer'),
      dodgeChance: this.hasPerk('driver', 'evasion_drift') ? 14 : 0,
      dashHealPct: this.hasPerk('driver', 'nitro_leech') ? 0.12 : 0,
      movingDmgMult: this.hasPerk('driver', 'iron_momentum') ? 0.85 : 1.0,

      maxEnergy: 80 + (r.energy || 0) + (this.level - 1) * 8 + this.alloc.arcane * 14 + upg.reactor * 22,
      energyRegen: 7.5 + (r.energyRegen || 0) + this.alloc.arcane * 1.1 + upg.reactor * 1.4 + ldrLvl * 0.6,
      skillPower: this.alloc.arcane * 10 + ldrLvl * 6,
      cooldownReduction: upg.autoloader * 0.04 + (this.hasPerk('loader', 'rapid_cycle') ? 0.18 : 0) + tOver * 0.10,
      shieldPowerBonus: 0,
      maxTurrets: 2,
      turretDmgBonus: 0,
      bloodMagic: false,
      hasAutoAegis: this.hasPerk('loader', 'auto_aegis'),
      twinMortar: this.hasPerk('loader', 'twin_mortar'),

      critChance: 8 + (c.critChance || 0) + this.alloc.firepower * 1.5 + (this.hasPerk('commander', 'eagle_eye') ? 10 : 0) + tRico * 15 + ((eq.cannon.temper || 0) >= 3 ? 5 : 0),
      critDmg: 165 + this.alloc.firepower * 8 + gunLvl * 7 + tRico * 35,
      lifesteal: tVamp * 7,
      xpBonusPct: cmdLvl * 5,
      goldFind: cmdLvl * 7,
      visionRadius: 7 + Math.floor(cmdLvl / 3),
      bossAltarDmgMult: this.hasPerk('commander', 'siege_tactician') ? 1.25 : 1.0,
      eagleDmgMult: this.hasPerk('commander', 'eagle_blessing') ? 0.75 : 1.0,
      lootBonusChance: this.hasPerk('commander', 'treasure_hunter') ? 24 : 0,
      eagleAura: upg.fieldRepair * 2.5 + (this.hasPerk('commander', 'eagle_blessing') ? 5 : 0),
      thornsReflect: eq.hull.uniqueId === 'bastion_hull' ? 0.35 : 0,
      phantomDashMines: eq.tracks.uniqueId === 'phantom_tracks',
      eagleKillEnergy: (eq.relic.uniqueId === 'eagle_aegis' ? 14 : 0) + (this.hasPerk('loader', 'soul_siphon') ? 9 : 0)
    };

    // Apply Starter Tank Class permanent bonuses!
    var clsDef = IS.TANK_CLASSES.find(function (cl) { return cl.id === this.classId; }.bind(this));
    if (clsDef && clsDef.bonuses) {
      var cb = clsDef.bonuses;
      if (cb.maxHp) s.maxHp += cb.maxHp;
      if (cb.armor) s.armor += cb.armor;
      if (cb.splash) s.splash += cb.splash;
      if (cb.damagePct) s.damagePct += cb.damagePct;
      if (cb.maxTurrets) s.maxTurrets += cb.maxTurrets;
      if (cb.cooldownReduction) s.cooldownReduction += cb.cooldownReduction;
      if (cb.maxEnergy) s.maxEnergy += cb.maxEnergy;
      if (cb.critChance) s.critChance += cb.critChance;
      if (cb.pierce) s.pierce += cb.pierce;
      if (cb.moveSpeed) s.moveSpeed += cb.moveSpeed;
    }
    // Every step of a card of the tank makes the cannon stronger too, so that it does not fall far behind a common card
    var self = this, steps = IS.CLASS_TALENTS.reduce(function (n, t) { return n + (t.classId === self.classId && self.talents[t.id] || 0); }, 0);
    s.baseDmg *= IS.GUN_POWER * ((clsDef && clsDef.bonuses.gun) || 1) * (1 + steps * ((IS.WAYS[this.classId] || {}).step || 0));

    // Apply Socketed Weapon Rune!
    var wRune = eq.cannon && eq.cannon.rune;
    if (wRune === 'inferno') { s.burn = true; s.splash += 24; }
    else if (wRune === 'frost') { s.chill = true; s.critChance += 10; }
    else if (wRune === 'storm') { s.chainLightning += 1; s.fireRatePct += 12; }
    else if (wRune === 'plague') { s.acid = true; }
    else if (wRune === 'blood') { s.lifesteal += 6; s.pierce += 1; }

    // Apply Allocated Passive Tree Nodes & 8 Keystones!
    var hasIronColossus = false;
    var hasGlassCannon = false;
    var hasPierceHorizon = false;
    var hasPhantomVortex = false;
    if (IS.PassiveTree && this.treeNodes) {
      for (var nid in this.treeNodes) {
        if (!this.treeNodes[nid]) continue;
        var node = IS.PassiveTree.NODE_MAP[nid];
        if (!node || !node.effects) continue;
        var ef = node.effects;
        if (ef.damagePct) s.damagePct += ef.damagePct;
        if (ef.fireRatePct) s.fireRatePct += ef.fireRatePct;
        if (ef.brickPower) s.brickPower += ef.brickPower;
        if (ef.critDmg) s.critDmg += ef.critDmg;
        if (ef.critChance) s.critChance += ef.critChance;
        if (ef.splash) s.splash += ef.splash;
        if (ef.pierce) s.pierce += ef.pierce;
        if (ef.ricochet) s.ricochet += ef.ricochet;
        if (ef.projSpeed) s.projSpeed += ef.projSpeed;
        if (ef.projCount) { s.projCount += ef.projCount; s.spread = Math.max(s.spread, 0.11); }
        if (ef.burn) s.burn = true;
        if (ef.chill) s.chill = true;
        if (ef.acid) s.acid = true;
        if (ef.critBreaksSteel) s.critBreaksSteel = true;
        if (ef.chainLightning) s.chainLightning += ef.chainLightning;
        if (ef.bossAltarBonus) s.bossAltarDmgMult += ef.bossAltarBonus;
        if (ef.skillPower) s.skillPower += ef.skillPower;
        if (ef.maxEnergy) s.maxEnergy += ef.maxEnergy;
        if (ef.energyRegen) s.energyRegen += ef.energyRegen;
        if (ef.cooldownReduction) s.cooldownReduction += ef.cooldownReduction;
        if (ef.maxTurretsBonus) s.maxTurrets += ef.maxTurretsBonus;
        if (ef.turretDmgBonus) s.turretDmgBonus += ef.turretDmgBonus;
        if (ef.maxHp) s.maxHp += ef.maxHp;
        if (ef.armor) s.armor += ef.armor;
        if (ef.hpRegen) s.hpRegen += ef.hpRegen;
        if (ef.eagleAura) s.eagleAura += ef.eagleAura;
        if (ef.thornsReflect) s.thornsReflect += ef.thornsReflect;
        if (ef.maxFlaskBonus) s.maxFlaskCharges += ef.maxFlaskBonus;
        if (ef.eagleDmgReduction) s.eagleDmgMult = Math.max(0.4, s.eagleDmgMult - ef.eagleDmgReduction);
        if (ef.moveSpeed) s.moveSpeed += ef.moveSpeed;
        if (ef.moveSpeedPct) s.moveSpeedPct += ef.moveSpeedPct;
        if (ef.dodgeChance) s.dodgeChance += ef.dodgeChance;
        if (ef.dashCdReduction) s.dashCdReduction += ef.dashCdReduction;
        if (ef.dashDmgPct) s.dashDmgPct += ef.dashDmgPct;
        if (ef.shieldPowerBonus) s.shieldPowerBonus += ef.shieldPowerBonus;
        if (ef.lifesteal) s.lifesteal += ef.lifesteal;
        if (ef.keystone === 'blood_magic') s.bloodMagic = true;
        if (ef.keystone === 'iron_colossus') hasIronColossus = true;
        if (ef.keystone === 'glass_cannon') hasGlassCannon = true;
        if (ef.keystone === 'pierce_horizon') hasPierceHorizon = true;
        if (ef.keystone === 'phantom_vortex') hasPhantomVortex = true;
      }
    }

    // Aggregate affixes & Equipment Set counts from all 4 equipped items
    var slots = ['cannon', 'hull', 'tracks', 'relic'];
    var setCounts = { inferno: 0, storm: 0, citadel: 0, abyss: 0 };
    for (var i = 0; i < slots.length; i++) {
      var item = eq[slots[i]];
      if (!item) continue;
      if (item.setId && setCounts[item.setId] !== undefined) setCounts[item.setId]++;
      if (!item.affixes) continue;
      for (var j = 0; j < item.affixes.length; j++) {
        var af = item.affixes[j];
        if (s[af.key] !== undefined) {
          s[af.key] += af.value;
        }
      }
    }
    s.setCounts = setCounts;
    s.fullest = Math.max(setCounts.inferno, setCounts.storm, setCounts.citadel, setCounts.abyss);
    s.uniques = slots.filter(function (k) { return eq[k] && eq[k].rarity === 'unique'; }).length;
    s.activeSets = [];
    s.energyCostMult = 1.0;
    s.turretRofMult = 1.0;
    s.abyssCurse = false;
    var setKeys = IS.ITEM_SET_IDS || ['inferno', 'storm', 'citadel', 'abyss'];
    for (var sk = 0; sk < setKeys.length; sk++) {
      var sid = setKeys[sk];
      if (setCounts[sid] >= 2) s.activeSets.push({ id: sid, count: setCounts[sid] });
    }
    if (setCounts.inferno >= 2) s.splash = Math.round((s.splash || 24) * 1.25);
    if (setCounts.storm >= 2) s.dashCdReduction = (s.dashCdReduction || 0) + 0.25;
    if (setCounts.storm >= 4) s.energyCostMult = 0.75;
    if (setCounts.citadel >= 4) s.turretRofMult = 1.45;
    if (setCounts.abyss >= 2) {
      s.lifesteal += 10;
      s.critChance += 18;
      s.abyssCurse = true;
    }

    // Pyro: fire bonus counts once every burn source (cannon, rune, tree) is known
    if (clsDef && clsDef.bonuses && clsDef.bonuses.fireDamagePct && s.burn) s.damagePct += clsDef.bonuses.fireDamagePct;

    // Apply Keystone trade-offs cleanly after additive stats
    if (hasIronColossus) {
      s.armor = Math.round(s.armor * 2);
      s.dodgeChance = 0;
    }
    if (hasGlassCannon) {
      s.maxHp = Math.max(60, Math.round(s.maxHp * 0.70));
    }
    if (hasPierceHorizon) {
      s.ricochet = 0;
    }
    if (hasPhantomVortex) {
      s.armor = Math.round(s.armor * 0.65);
    }
    s.moveSpeed = Math.max(95, Math.round(s.moveSpeed * (1 + s.moveSpeedPct / 100)));
    // True Linear-Then-Soft-Cap curves (small values match tooltips 1:1; extreme stacking tapers smoothly!)
    var rawCdr = Math.max(0, s.cooldownReduction);
    s.cooldownReduction = rawCdr <= 0.35
      ? +rawCdr.toFixed(3)
      : Math.min(0.62, +(0.35 + ((rawCdr - 0.35) * 0.27) / ((rawCdr - 0.35) + 0.35)).toFixed(3));

    // Soft-cap extreme fire rate bonuses above +100% so rapid builds stay punchy without breaking TTK
    var effRofPct = s.fireRatePct <= 100
      ? s.fireRatePct
      : 100 + ((s.fireRatePct - 100) * 140) / ((s.fireRatePct - 100) + 140);

    // Keep multishot exciting & punchy without 4x instant boss deletion
    var multiEff = s.projCount > 1 ? Math.max(0.62, 1 - (s.projCount - 1) * 0.12) : 1;
    s.finalDmg = Math.round(s.baseDmg * (1 + s.damagePct / 100) * multiEff);
    s.finalRof = +Math.max(0.6, s.fireRate * (1 + effRofPct / 100)).toFixed(2);
    s.critChance = Math.min(80, s.critChance);
    s.lifesteal = Math.min(24, s.lifesteal);
    var rawDodge = Math.max(0, s.dodgeChance);
    s.dodgeChance = rawDodge <= 20
      ? Math.round(rawDodge)
      : Math.min(38, Math.round(20 + ((rawDodge - 20) * 18) / ((rawDodge - 20) + 22)));
    s.damageReduction = Math.min(0.80, s.armor / (s.armor + 78));

    // Ascension III (-1 max flask charge) persists cleanly across all stat recomputations!
    if (IS.game && IS.game.activeAscension >= 3) {
      s.maxFlaskCharges = Math.max(1, s.maxFlaskCharges - 1);
    }
    s.maxFlaskCharges = Math.max(1, s.maxFlaskCharges + IS.difficultyRules(IS.game && IS.game.runDifficulty).flask);

    // Prices of trophies, after the soft caps: a price must cost the same on every tank
    if (this.hasTrophy('furnace')) s.moveSpeed = Math.round(s.moveSpeed * 0.9);
    if (this.hasTrophy('sting')) s.finalRof = +(s.finalRof * 0.9).toFixed(2);
    if (this.hasTrophy('rime')) s.critDmg -= 20;
    if (this.hasTrophy('pump')) s.maxHp = Math.round(s.maxHp * 0.85);
    if (this.hasTrophy('core')) {
      s.pierce = (s.pierce || 0) + 2;
      s.finalDmg = Math.max(1, Math.round(s.finalDmg * 0.88));
    }
    if (this.hasTrophy('rod')) s.maxEnergy = Math.round(s.maxEnergy * 0.75);
    if (this.hasTrophy('vow')) s.maxFlaskCharges = Math.max(1, s.maxFlaskCharges - 1);

    // Build Evolutions (Talent + Weapon Rune Synergies!)
    s.evolutions = [];
    if (s.droneCount >= 1 && wRune === 'storm') s.evolutions.push('storm_net');
    if (s.fireAuraLevel >= 1 && wRune === 'inferno') s.evolutions.push('meteor_rain');
    if ((tal.multishot || 0) >= 1 && wRune === 'frost') s.evolutions.push('cryo_shatter_storm');
    if ((tal.vampiric_citadel || 0) >= 1 && wRune === 'plague') s.evolutions.push('plague_harvest');

    this.stats = s;
    this.maxFlaskCharges = s.maxFlaskCharges;
    if (this.flaskCharges > this.maxFlaskCharges) this.flaskCharges = this.maxFlaskCharges;
    if (keepRatios) {
      this.hp = Math.min(s.maxHp, Math.max(1, Math.round(s.maxHp * hpRatio)));
      this.energy = Math.min(s.maxEnergy, Math.round(s.maxEnergy * enRatio));
    } else {
      this.hp = Math.min(this.hp, s.maxHp);
      this.energy = Math.min(this.energy, s.maxEnergy);
    }
  };

  PlayerTank.prototype.hasTrophy = function (id) {
    return this.trophies.indexOf(id) !== -1;
  };

  // A point for the branches with each level, and a card with every second one
  PlayerTank.prototype.levelUp = function () {
    this.level += 1;
    this.xpToNext = IS.xpForLevel(this.level);
    this.treePoints += 1;
    if (this.level % 2 === 0) this.pendingLevelUps += 1;
  };

  PlayerTank.prototype.gainXp = function (amount, game) {
    if (this.dead) return;
    var boosted = Math.round(amount * (1 + (this.stats.xpBonusPct || 0) / 100));
    this.xp += boosted;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.levelUp();
      if (this.level % 2 && game && game.ui) {
        var treeOpen = (!game.isSystemUnlocked || game.isSystemUnlocked('tree')) && this.canSpendTreePoint();
        if (treeOpen) game.ui.showBanner(say('Выберите ветку танка [P]'), ''); // the level itself flies up over the tank
      }
      this.recomputeStats(false);
      this.hp = this.stats.maxHp;
      this.energy = this.stats.maxEnergy;
      this.flaskCharges = this.maxFlaskCharges;
      this.levelShockwave = 1.0;
      IS.Sound.playLevelUp();
      if (game && game.triggerLevelShockwave) {
        game.triggerLevelShockwave();
      }
      this._checkSkillProgression(game);
      if (game && game._checkSystemUnlocks) {
        game._checkSystemUnlocks();
      }
    }
    if (this.pendingLevelUps > 0 && game && game.ui && !game.ui.levelUpOpen) {
      game.afterSlow(function () { if (game.player.pendingLevelUps > 0 && !game.ui.levelUpOpen) game.ui.openLevelUpModal(); });
    }
  };

  PlayerTank.prototype.isSkillSlotUnlocked = function (slotIdx) {
    var slot = IS.ACTIVE_SLOTS && IS.ACTIVE_SLOTS[slotIdx];
    return !!(slot && slotIdx < this.slotLimit && this.level >= slot.unlockLevel);
  };

  PlayerTank.prototype.isSkillUnlocked = function (skillId) {
    var sk = IS.SKILLS && IS.SKILLS[skillId];
    if (!sk) return false;
    return !!(this.unlockedSkills[skillId] || this.level >= (sk.unlockLevel || 1));
  };

  PlayerTank.prototype.getSkillRank = function (skillId) {
    return (this.skillRanks && this.skillRanks[skillId]) || 1;
  };

  PlayerTank.prototype.getSkillUpgradeCost = function (skillId) {
    var sk = IS.SKILLS && IS.SKILLS[skillId];
    if (!sk) return 9999;
    var rank = this.getSkillRank(skillId);
    if (rank >= (sk.maxRank || 5)) return null;
    return Math.round((sk.upgradeBaseCost || 60) * Math.pow(1.62, rank - 1));
  };

  PlayerTank.prototype.equipSkillToSlot = function (slotIdx, skillId) {
    if (!this.isSkillSlotUnlocked(slotIdx)) return false;
    if (!this.isSkillUnlocked(skillId) || skillId === 'dash') return false;
    var prevSlot = this.skillLoadout.indexOf(skillId);
    var currentInTarget = this.skillLoadout[slotIdx];
    if (prevSlot !== -1 && prevSlot !== slotIdx) {
      this.skillLoadout[prevSlot] = currentInTarget;
    }
    this.skillLoadout[slotIdx] = skillId;
    return true;
  };

  PlayerTank.prototype.upgradeSkill = function (skillId) {
    if (!this.isSkillUnlocked(skillId)) return { ok: false, reason: 'locked' };
    var sk = IS.SKILLS[skillId];
    var rank = this.getSkillRank(skillId);
    if (rank >= (sk.maxRank || 5)) return { ok: false, reason: 'max' };
    var cost = this.getSkillUpgradeCost(skillId);
    if (this.gold < cost) return { ok: false, reason: 'gold' };
    this.gold -= cost;
    this.skillRanks[skillId] = rank + 1;
    this.recomputeStats(false);
    return { ok: true, rank: rank + 1, cost: cost };
  };

  PlayerTank.prototype._checkSkillProgression = function (game) {
    // 1. Unlock any skill whose unlockLevel was reached
    var newlyUnlocked = [];
    for (var i = 0; i < IS.CUSTOMIZABLE_SKILLS.length; i++) {
      var sid = IS.CUSTOMIZABLE_SKILLS[i];
      var sk = IS.SKILLS[sid];
      if (!this.unlockedSkills[sid] && this.level >= (sk.unlockLevel || 1)) {
        this.unlockedSkills[sid] = true;
        newlyUnlocked.push(sid);
      }
    }

    // 2. Auto-equip any newly unlocked Active Slot (Lvls 2, 4, 6) so the player can immediately try it!
    for (var s = 0; s < IS.ACTIVE_SLOTS.length; s++) {
      var sl = IS.ACTIVE_SLOTS[s];
      if (this.isSkillSlotUnlocked(s) && !this.skillLoadout[s]) {
        // Prefer a newly unlocked skill, otherwise first unlocked unequipped skill
        var pick = null;
        for (var nu = 0; nu < newlyUnlocked.length; nu++) {
          if (this.skillLoadout.indexOf(newlyUnlocked[nu]) === -1) { pick = newlyUnlocked[nu]; break; }
        }
        if (!pick) {
          for (var j = 0; j < IS.CUSTOMIZABLE_SKILLS.length; j++) {
            var cand = IS.CUSTOMIZABLE_SKILLS[j];
            if (this.isSkillUnlocked(cand) && this.skillLoadout.indexOf(cand) === -1) { pick = cand; break; }
          }
        }
        if (pick) {
          this.skillLoadout[s] = pick;
          this.newSkillBadge++;
          if (game && game.ui) {
            game.ui.showBanner(say('Новое умение [{key}]: {name}', { key: sl.keyLabel, name: IS.SKILLS[pick].name }), 'unique');
          }
        }
      }
    }

    // 3. Notify if a new skill unlocked without a new slot (e.g., Level 3 Nova, Level 5 Overcharge)
    if (newlyUnlocked.length > 0 && game && game.ui && game.isSystemUnlocked('skills')) {
      for (var k = 0; k < newlyUnlocked.length; k++) {
        var uId = newlyUnlocked[k];
        if (this.skillLoadout.indexOf(uId) === -1) {
          this.newSkillBadge++;
          game.ui.showBanner(say('Открыто умение: {name} [K]', { name: IS.SKILLS[uId].name }), '');
        }
      }
    }
  };

  // What a card of this tank gives at the step it has, 0 without it (IS.CLASS_CARDS)
  PlayerTank.prototype.card = function (id, key) {
    var n = this.talents[id] || 0, steps = IS.CLASS_CARDS[id][key];
    return n ? steps[Math.min(n, steps.length) - 1] : 0;
  };

  PlayerTank.prototype.applyTalent = function (talentId, game) {
    this.talents[talentId] = (this.talents[talentId] || 0) + 1;
    this.recomputeStats(false);
    if (talentId === 'vampiric_citadel') {
      this.hp = Math.min(this.stats.maxHp, this.hp + 75);
      if (game) {
        game.eagleHp = Math.min(game.eagleMaxHp, game.eagleHp + 150);
      }
    }
  };

  PlayerTank.prototype.gainCrewXp = function (amount, game, singleCrewId) {
    if (this.dead || amount <= 0) return;
    var leveledAny = false;
    var people = IS.crewOf(this.classId);
    for (var i = 0; i < people.length; i++) {
      var def = people[i];
      if (singleCrewId && def.id !== singleCrewId) continue;
      if (!this.isCrewMemberUnlocked(def.id)) continue;
      var m = this.crew[def.id];
      m.xp += amount;
      while (m.xp >= m.xpToNext) {
        m.xp -= m.xpToNext;
        m.level += 1;
        m.xpToNext = Math.round(130 * Math.pow(1.52, m.level - 1));
        leveledAny = true;
        var perkUnlocked = (m.level === def.perks.tier1.reqLevel || m.level === def.perks.tier2.reqLevel);
        if (perkUnlocked && game && game.ui) game.ui.showBanner(say('{name}: новый навык [Tab]', { name: def.name }), 'unique');
      }
    }
    if (leveledAny) {
      this.recomputeStats(false);
      IS.Sound.playLevelUp();
    }
  };

  // Starts the flash in the rarity colour around the tank. Appearance only.
  PlayerTank.prototype.markEquipped = function (item) {
    this.equipFx = 1;
    this.equipFxColor = (IS.RARITIES[item.rarity] || IS.RARITIES.common).color;
  };

  PlayerTank.prototype.equipItem = function (bagIndex) {
    var item = this.inventory[bagIndex];
    if (!item) return false;
    var prev = this.equipment[item.slot];
    this.equipment[item.slot] = item;
    this.markEquipped(item);
    if (prev) {
      this.inventory[bagIndex] = prev;
    } else {
      this.inventory.splice(bagIndex, 1);
    }
    this.recomputeStats(false);
    return true;
  };

  PlayerTank.prototype.addToInventory = function (item) {
    if (this.inventory.length >= this.maxInventory) return false;
    this.inventory.push(item);
    return true;
  };

  PlayerTank.prototype.equipDirect = function (item) {
    var prev = this.equipment[item.slot];
    this.equipment[item.slot] = item;
    this.markEquipped(item);
    this.recomputeStats(false);
    var soldGold = 0;
    if (prev) {
      if (this.inventory.length < this.maxInventory) {
        this.inventory.push(prev);
      } else if (prev.rarity === 'unique' || prev.rarity === 'mythic') {
        // Never auto-destroy a Unique or Mythic! Replace a lower-tier item in bag instead
        var nonUniqIdx = this.inventory.findIndex(function (it) { return it.rarity !== 'unique' && it.rarity !== 'mythic'; });
        if (nonUniqIdx !== -1) {
          var dropped = this.inventory.splice(nonUniqIdx, 1)[0];
          soldGold = Math.max(5, Math.round(dropped.value * 0.65));
          this.gold += soldGold;
          this.inventory.push(prev);
        } else {
          this.inventory.push(prev); // Overflow safely rather than deleting a Unique
        }
      } else {
        soldGold = Math.max(5, Math.round(prev.value * 0.65));
        this.gold += soldGold;
      }
    }
    return { prev: prev, soldGold: soldGold };
  };

  PlayerTank.prototype.takeDamage = function (rawAmount, attacker, game) {
    if (this.dead || this.dashTimer > 0 || this.invulnTimer > 0) return 0; // Invuln during dash or reliquary
    if (game && game.slowMo > 0) return 0; // the boss is already dead
    // Set Bonus: Citadel 4/4 — Unbreakable Bastion auto-barrier absorbs 1 hit every 8s!
    if (this.stats.setCounts && this.stats.setCounts.citadel >= 4 && this.citadelBarrierCd <= 0) {
      this.citadelBarrierCd = 8.0;
      IS.Sound.playSkill('shield');
      if (game) {
        game.spawnShockRing(this.x, this.y, 68, '#ffd85e');
        game.addFloatingText(this.x, this.y - 24, say('Барьер'), '#ffd85e', 13);
      }
      return 0;
    }
    if (this.stats.dodgeChance > 0 && Math.random() * 100 < this.stats.dodgeChance) {
      game.spawnShockRing(this.x, this.y, 44, '#6ef2ff');
      game.spawnParticles(this.x, this.y, '#8ef8ff', 10, 135);
      game.addFloatingText(this.x, this.y - 20, say('Уклонение'), '#6ef2ff', 13);
      return 0;
    }

    var mult = this.isMoving ? (this.stats.movingDmgMult || 1) : 1;
    // Set Bonus: Citadel 2/4 — +20% damage reduction near Eagle
    if (this.nearEagleBuff && this.stats.setCounts && this.stats.setCounts.citadel >= 2) mult *= 0.80;
    if (this.hasTrophy('powder')) mult *= 1.1;
    var dmg = Math.max(1, Math.round(rawAmount * (1 - this.stats.damageReduction) * mult));

    if (this.shieldTimer > 0 && this.shieldHp > 0) {
      var absorbed = Math.min(this.shieldHp, dmg);
      this.shieldHp -= absorbed;
      dmg -= absorbed;
      game.addFloatingText(this.x, this.y - 20, say('Щит'), '#78c2ff', 12);
      if (this.shieldHp <= 0) this.shieldTimer = 0;
    }

    // The shield after a ram only takes damage: shells do not fly back from it
    if (dmg > 0 && this.cover) {
      var held = Math.min(this.cover.hp, dmg);
      this.cover.hp -= held;
      dmg -= held;
      if (held > 0) game.addFloatingText(this.x, this.y - 20, say('Щит'), '#ffd85e', 12);
    }

    if (dmg > 0 && this.hasTrophy('ransom')) {
      var paid = Math.min(Math.floor(dmg / 3), this.gold);
      this.gold -= paid;
      dmg -= paid;
    }

    if (dmg > 0) {
      if (this.flywheel >= 5 && this.hasTrophy('flywheel')) game.addFloatingText(this.x, this.y - 34, say('Маховик встал'), '#b8a894', 12);
      this.flywheel = 0;
      var low = this.stats.maxHp * 0.3, wasFine = this.hp >= low;
      this.hp = Math.max(0, this.hp - dmg);
      IS.Sound.playPlayerHit(dmg / this.stats.maxHp);
      IS.Gamepad.buzz('hit', dmg / this.stats.maxHp * 3);
      if (wasFine && this.hp < low && this.hp > 0) IS.Sound.playLowHp();
      this.hitFlash = 0.16;
      game.addFloatingText(this.x, this.y - 18, '-' + dmg, '#ff5947', 14);
      if (this.stats.thornsReflect > 0 && attacker && attacker.hp > 0) {
        var ref = Math.max(2, Math.round(rawAmount * this.stats.thornsReflect));
        attacker.takeDamage(ref, false, game, true);
      }

      if (this.hp <= 0) {
        this.dead = true;
        return dmg;
      }

      // Loader Tier 2 Perk: Auto Aegis emergency shield below 35% HP
      if (this.stats.hasAutoAegis && this.autoAegisCd <= 0 && this.hp < this.stats.maxHp * 0.35) {
        this.autoAegisCd = 20;
        this.shieldTimer = 4.2;
        this.shieldHp = Math.round(this.stats.maxHp * 0.55);
        IS.Sound.playSkill('shield');
        game.spawnShockRing(this.x, this.y, 76, '#73c2ff');
        game.spawnParticles(this.x, this.y, '#73c2ff', 24, 160);
        game.addFloatingText(this.x, this.y - 28, say('Аварийный щит'), '#73c2ff', 14);
      }
    }
    return dmg;
  };

  // ==================== ENEMY TANK ====================
  function EnemyTank(x, y, typeId, floor, tier, riftMods, abyssMutations) {
    // tier: 'normal', 'champion', 'unique', 'boss'
    this.x = x;
    this.y = y;
    this.tier = tier || 'normal';
    this.floor = floor || 1;
    this.hullAngle = Math.PI / 2;
    this.turretAngle = Math.PI / 2;
    this.recoil = 0;
    this.hitFlash = 0;
    this.stunTimer = 0;
    this.stunImmunity = 0;
    this.burnTimer = 0;
    this.burnDps = 0;
    this.slowTimer = 0;
    this.acidTimer = 0;
    this.acidDps = 0;
    this.abyssCurseTimer = 0;
    this.blastCd = 0; // until a crit can blow up its fire again, see IS.GUN_PERKS
    this.meltTimer = 0; // its armour is soft from a flame
    this.aiTimer = U.rand(0.2, 1.0);
    this.patrolAngle = U.rand(0, Math.PI * 2);
    this.aggro = false;
    this.enraged = false;
    this.strafeDir = IS.RNG.next() < 0.5 ? -1 : 1;
    this.targetEagle = false;
    this.affixes = [];
    this.called = '';
    this.shieldHp = 0;
    this.shieldMaxHp = 0;
    this.shieldRegenCd = 0;
    this.mineCd = 3.5;
    this.summonCd = 5.5;
    this.strikeOn = ''; // '', 'warn', 'act' or 'rest', see IS.STRIKES
    this.strikeCd = 1.5;
    this.chimeraBossId = null;
    this.altarBuffs = null;
    this.isConvoy = false;
    this.isRival = false;
    this.isHuntTarget = false;

    // Hand-tuned 10-Floor Grand Campaign difficulty curve + Endless Abyss scaling (Floor 11+ = x1.36 HP!)
    var rm = riftMods || {};
    var muts = abyssMutations || {};
    var asc = (IS.game && IS.game.activeAscension) || 0;
    var FLOOR_CURVE = [
      { hp: 0.78, dmg: 0.74, bossHp: 0.85, armor: 0.00 }, // Floor 1 (Fair, tense intro)
      { hp: 1.55, dmg: 1.15, bossHp: 1.85, armor: 0.06 }, // Floor 2 (Commander joins!)
      { hp: 2.75, dmg: 1.55, bossHp: 3.50, armor: 0.11 }, // Floor 3 (Driver joins!)
      { hp: 4.50, dmg: 2.00, bossHp: 6.10, armor: 0.15 }, // Floor 4
      { hp: 7.00, dmg: 2.50, bossHp: 8.70, armor: 0.19 }, // Floor 5 (Gunner joins!)
      { hp: 10.4, dmg: 3.05, bossHp: 12.8, armor: 0.22 }, // Floor 6
      { hp: 15.0, dmg: 3.65, bossHp: 19.0, armor: 0.25 }, // Floor 7 (Loader joins!)
      { hp: 21.0, dmg: 4.30, bossHp: 26.2, armor: 0.28 }, // Floor 8
      { hp: 28.5, dmg: 5.05, bossHp: 35.6, armor: 0.30 }, // Floor 9
      { hp: 38.0, dmg: 5.90, bossHp: 45.0, armor: 0.33 }  // Floor 10 (Grand Citadel Finale!)
    ];
    var fIdx = Math.max(0, this.floor - 1);
    var curve = FLOOR_CURVE[Math.min(fIdx, FLOOR_CURVE.length - 1)];
    this.circle = (IS.game && IS.game.circle) || 1;
    var power = IS.powerLevel(this.floor, this.circle);
    if (this.circle > 1) {
      var cr = IS.CIRCLE, last = FLOOR_CURVE[FLOOR_CURVE.length - 1];
      var steps = (this.circle - 2) * cr.levels + Math.min(fIdx, FLOOR_CURVE.length - 1);
      curve = {
        hp: last.hp * cr.hp * Math.pow(cr.hpGrowth, steps),
        dmg: last.dmg * (this.tier === 'boss' ? cr.bossDmg : cr.dmg) * Math.pow(cr.dmgGrowth, steps),
        bossHp: last.bossHp * cr.boss * Math.pow(cr.bossGrowth, steps),
        armor: last.armor
      };
    }
    var extraFloors = Math.max(0, fIdx - (FLOOR_CURVE.length - 1));
    var ascHpMult = asc >= 1 ? 1.18 : 1.0;
    var ascDmgMult = asc >= 2 ? 1.15 : 1.0;
    var diff = IS.difficultyRules(IS.game && IS.game.runDifficulty);
    var ascSpdMult = (asc >= 9 ? 1.15 : 1.0) * (this.tier === 'boss' && asc >= 7 ? 1.20 : 1.0);
    var ascRofMult = asc >= 9 ? 0.85 : 1.0;
    var hpScale = curve.hp * diff.hp * Math.pow(1.36, extraFloors) * (rm.enemyHpMult || 1.0) * ascHpMult;
    var dmgScale = curve.dmg * diff.dmg * Math.pow(1.20, extraFloors) * (rm.enemyDmgMult || 1.0) * ascDmgMult;
    var bossHpScale = curve.bossHp * diff.bossHp * Math.pow(1.40, extraFloors) * (rm.enemyHpMult || 1.0) * ascHpMult;
    this.armorReduction = Math.min(0.42, curve.armor + extraFloors * 0.02);
    var spdScale = (rm.enemySpdMult || 1.0) * ascSpdMult;
    var rofScale = Math.max(0.50, Math.pow(0.91, power - 1) * ascRofMult);
    var projScale = (1 + Math.min(0.45, (power - 1) * 0.10)) * (muts.hyper_projectiles ? 1.30 : 1.0);

    if (this.tier === 'boss') {
      var bDef = IS.BOSSES[typeId] || IS.BOSSES.crusher;
      this.typeId = bDef.id;
      this.name = bDef.name;
      this.subtitle = bDef.subtitle;
      this.color = bDef.color;
      this.trim = bDef.trim;
      this.radius = bDef.radius;
      this.maxHp = Math.round(bDef.hp * 1.45 * bossHpScale);
      this.hp = this.maxHp;
      this.speed = (bDef.speed + (this.floor - 1) * 6) * spdScale;
      this.damage = Math.round(bDef.damage * dmgScale);
      this.fireRate = Math.max(0.62, 1.15 * rofScale);
      this.projSpeed = Math.round(355 * projScale);
      this.range = 490;
      this.brickPower = 3;
      this.xp = Math.round(bDef.xp * Math.pow(1.35, power - 1) * (rm.xpMult || 1.0));
      this.goldRange = bDef.gold;
      this.bossPhase = 1;
      this.phaseGateStage = 0;
      this.phaseInvulnTimer = 0;
      this.bossSpecialCd = 2.8;
      this.targetEagle = true;
      this.aggro = true;
    } else {
      var def = IS.ENEMY_TYPES[typeId] || IS.ENEMY_TYPES.soldier;
      this.typeId = def.id;
      this.name = def.name;
      this.color = def.color;
      this.trim = def.trim;
      this.radius = def.radius;
      this.maxHp = Math.round(def.hp * hpScale);
      this.speed = (def.speed + Math.min(35, (power - 1) * 6)) * spdScale;
      this.damage = Math.round(def.damage * dmgScale);
      this.fireRate = Math.max(0.55, def.fireRate * rofScale);
      this.projSpeed = Math.round(def.projSpeed * projScale);
      this.range = def.range + Math.min(80, (power - 1) * 18);
      this.brickPower = def.brickPower || 1;
      this.isMortar = !!def.isMortar;
      this.isKamikaze = !!def.isKamikaze;
      this.isFlamer = !!def.isFlamer;
      this.isCryo = !!def.isCryo;
      this.isMedic = !!def.isMedic;
      this.isTesla = !!def.isTesla;
      this.hasFrontShield = !!def.hasFrontShield;
      this.isSapper = !!def.isSapper;
      if (this.isSapper) this.targetEagle = true;
      this.healBeamTarget = null;
      this.healCd = 0.6;
      this.xp = Math.round(def.xp * Math.pow(1.28, power - 1) * (rm.xpMult || 1.0));
      this.goldRange = def.gold;

      if (this.tier === 'champion' || this.tier === 'unique') {
        // On late floors a unique elite is dangerous, not endless: x3.2 HP on floors 1-2, x2.4 from floor 6 on
        var uniqueHp = 3.2 - 0.2 * U.clamp(power - 2, 0, 4);
        var multHp = this.tier === 'unique' ? uniqueHp : 2.1;
        var multDmg = this.tier === 'unique' ? 1.55 : 1.3;
        this.maxHp = Math.round(this.maxHp * multHp);
        this.damage = Math.round(this.damage * multDmg);
        this.radius += (this.tier === 'unique' ? 4 : 2);
        this.xp = Math.round(this.xp * (this.tier === 'unique' ? 3.5 : 2.1));

        var numAff = this.tier === 'unique' ? (this.floor >= 3 ? 3 : 2) : (this.floor >= 3 ? 2 : 1);
        var pool = IS.ELITE_AFFIXES.slice();
        for (var i = 0; i < numAff && pool.length > 0; i++) {
          var idx = Math.floor(IS.RNG.next() * pool.length);
          var aff = pool.splice(idx, 1)[0];
          this.affixes.push(aff);
          if (aff.id === 'fast') {
            this.speed *= 1.32;
            this.fireRate *= 0.78;
          }
          if (aff.id === 'sniper') {
            this.projSpeed *= 1.45;
            this.range += 110;
            this.damage = Math.round(this.damage * 1.2);
          }
          if (aff.id === 'shielded') {
            this.shieldMaxHp = Math.round(this.maxHp * 0.4);
            this.shieldHp = this.shieldMaxHp;
          }
        }
      }
      this.hp = this.maxHp;
      if (muts.shielded_vanguard && this.shieldMaxHp <= 0) {
        this.shieldMaxHp = Math.round(this.maxHp * 0.25);
        this.shieldHp = this.shieldMaxHp;
      }
    }

    this.fireTimer = U.rand(0.4, this.fireRate);
  }

  // A behaviour of the second half. Its sign stands with the other properties of the elite.
  EnemyTank.prototype.giveTrick = function (id) {
    this.trick = id;
    this.strikeOn = '';
    this.trickOn = '';     // '', 'warn' or 'act'
    this.trickTimer = 0;
    this.trickCd = 1.5;
    this.swallowed = 0;
    this.affixes.push(IS.ELITE_TRICKS.find(function (t) { return t.id === id; }));
  };

  // The words of the enemy from the tables, for a new name and after a save is loaded. called: a key of IS.FOE_NAMES
  EnemyTank.prototype.tellName = function (called) {
    var self = this, boss = this.tier === 'boss', def = (boss ? IS.BOSSES : IS.ENEMY_TYPES)[this.typeId];
    this.called = called || this.called || Object.keys(IS.FOE_NAMES).find(function (id) { return IS.FOE_NAMES[id] === self.name; }) || '';
    if (this.called) this.name = say(IS.FOE_NAMES[this.called]);
    else if (def) this.name = this.chimeraBossId ? say('Химера: {name}', { name: def.name }) : def.name;
    if (boss && def) this.subtitle = def.subtitle;
    this.affixes = this.affixes.map(function (a) {
      return IS.ELITE_AFFIXES.concat(IS.ELITE_TRICKS).find(function (own) { return own.id === a.id; }) || a;
    });
  };

  EnemyTank.prototype.mainTrait = function () {
    for (var i = 0; i < IS.ELITE_MAIN.length; i++) {
      for (var k = 0; k < this.affixes.length; k++) {
        if (this.affixes[k].id === IS.ELITE_MAIN[i]) return this.affixes[k];
      }
    }
    return null;
  };

  EnemyTank.prototype.mainWord = function () {
    var trait = this.mainTrait();
    return trait ? trait.label : this.name;
  };

  EnemyTank.prototype.hasAffix = function (id) {
    for (var i = 0; i < this.affixes.length; i++) {
      if (this.affixes[i].id === id) return true;
    }
    return false;
  };

  EnemyTank.prototype.takeDamage = function (amount, isCrit, game, silent, hitFromAngle) {
    if (this.hp <= 0) return;
    if (this.move && (this.move.under || this.move.up > 0)) return; // a boss under the floor or in a leap
    if (this.waits) { // the sleeping boss: a hit from near wakes him, a stray spark far from the player does nothing
      if (IS.UTILS.dist(this.x, this.y, game.player.x, game.player.y) > IS.QUICK.near) return;
      game._startBossSiege();
    }
    this.aggro = true; // Always wake up and hunt player when damaged from any distance!

    // Boss Phase-Shift Invulnerability Barrier (prevents burst-deleting bosses past their phases!)
    if (this.tier === 'boss' && (this.phaseInvulnTimer || 0) > 0) {
      if (!silent) IS.Sound.at(this.x, this.y).playImpact('shield');
      if (game && game.addFloatingText && Math.random() < 0.35) {
        game.addFloatingText(this.x, this.y - this.radius - 10, say('Щит'), '#ff9c38', 11);
      }
      return;
    }

    // The iron crown: 20% more HP for elites, wherever they come from
    if ((this.tier === 'champion' || this.tier === 'unique') && game.player && game.player.hasTrophy('crown')) amount /= 1.2;

    // Acid shreds half of enemy armor AND adds +22% vulnerability; Crits pierce 50% of enemy armor!
    var effArmor = this.armorReduction || 0;
    if (this.typeId === 'gear_juggernaut' && !(this.steamVulnerableTimer > 0)) {
      effArmor = Math.min(0.68, effArmor + 0.22);
    }
    if (this.steamVulnerableTimer > 0) effArmor *= 0.25;
    if (this.acidTimer > 0) effArmor *= 0.5;
    if (this.meltTimer > 0) effArmor *= IS.GUN_PERKS.flame.ap_shells.armor;
    if (isCrit) effArmor *= 0.5;
    var armorMult = 1 - effArmor;
    var acidMult = this.acidTimer > 0 ? 1.22 : 1.0;
    var curseMult = this.abyssCurseTimer > 0 ? 1.25 : 1.0;
    var markMult = this.markedTimer > 0 ? 1.35 : 1.0;
    var steamMult = this.steamVulnerableTimer > 0 ? 1.50 : 1.0;
    var wardMult = this.teslaWardActive ? 0.50 : 1.0;
    var shieldMult = 1.0;
    // Directional Front Riot Shield (Shieldbearer blocks 55% frontal projectile damage!)
    if (this.hasFrontShield && typeof hitFromAngle === 'number') {
      var diff = Math.abs(IS.UTILS.angleDiff(this.hullAngle, hitFromAngle));
      if (diff < 1.05) {
        shieldMult = 0.45;
        if (!silent) IS.Sound.at(this.x, this.y).playSteelHit();
        if (game && game.addFloatingText) {
          game.addFloatingText(this.x, this.y - this.radius - 10, say('Блок'), '#73c2ff', 10);
        }
      }
    }
    var dmg = Math.max(1, Math.round(amount * armorMult * acidMult * curseMult * markMult * steamMult * wardMult * shieldMult));

    if (this.shieldHp > 0) {
      var abs = Math.min(this.shieldHp, dmg);
      this.shieldHp -= abs;
      dmg -= abs;
      if (this.raider || this.duty) this.shieldHit = true; // the shield hides the hit, but a raider still notices it
      if (abs > 0 && !silent) IS.Sound.at(this.x, this.y).playImpact('shield');
      if (abs > 0) game.addFloatingText(this.x, this.y - this.radius - 6, '-' + abs, '#70a8ff', 11);
    }

    if (dmg > 0) {
      // Boss Health Gates at 66% (Phase 2) and 33% (Phase 3): clamp overkill so every boss phase plays out!
      if (this.tier === 'boss') {
        var gate1Hp = Math.ceil(this.maxHp * 0.66);
        var gate2Hp = Math.ceil(this.maxHp * 0.33);
        if ((this.phaseGateStage || 0) === 0 && (this.hp - dmg) <= gate1Hp) {
          dmg = Math.max(1, this.hp - gate1Hp);
          this.hp = gate1Hp;
          this.phaseGateStage = 1;
          this.phaseInvulnTimer = 1.2;
          this.hitFlash = 0.2;
          if (game && game.spawnShockRing) game.spawnShockRing(this.x, this.y, 130, '#ff7326');
          if (game && game.addFloatingText) game.addFloatingText(this.x, this.y - this.radius - 16, say('Фаза II'), '#ffd85e', 16);
          if (game && game.promisedReward) game.promisedReward(this, false);
          return;
        } else if ((this.phaseGateStage || 0) === 1 && (this.hp - dmg) <= gate2Hp) {
          dmg = Math.max(1, this.hp - gate2Hp);
          this.hp = gate2Hp;
          this.phaseGateStage = 2;
          this.phaseInvulnTimer = 1.2;
          this.hitFlash = 0.2;
          if (game && game.spawnShockRing) game.spawnShockRing(this.x, this.y, 150, '#ff2e4d');
          if (game && game.addFloatingText) game.addFloatingText(this.x, this.y - this.radius - 16, say('Фаза III'), '#ff5947', 16);
          if (game && game.promisedReward) game.promisedReward(this, false);
          return;
        }
      }

      this.hp -= dmg;
      this.hitFlash = 0.11;
      if (!silent) IS.Sound.at(this.x, this.y).playHit(isCrit, (IS.BOSSES[this.typeId] || IS.ENEMY_TYPES[this.typeId] || {}).body);
      game.addFloatingText(
        this.x + U.rand(-8, 8),
        this.y - this.radius - 4,
        isCrit ? (dmg + '!') : String(dmg),
        isCrit ? '#ffd54f' : '#ffffff',
        isCrit ? 16 : 12
      );
    }

    if (this.hp <= 0) {
      this.hp = 0;
      game.onEnemyKilled(this);
    }
  };

  // ==================== TACTICAL DARK ALTAR (WITH ROLES!) ====================
  function DarkAltar(x, y, floor, roleId, circle) {
    this.x = x;
    this.y = y;
    this.radius = 20;
    this.role = roleId || 'wrath';
    this.roleMeta = (this.role === 'hq' && IS.HQ_ROLE) || (IS.ALTAR_ROLES && IS.ALTAR_ROLES[this.role]) || { id: 'wrath', name: say('Кристалл Тьмы'), icon: '🔥', color: '#ff3864', desc: '' };
    var altarCurve = [150, 260, 520, 860, 1400];
    var aIdx = Math.max(0, (floor || 1) - 1);
    this.maxHp = aIdx < altarCurve.length ? altarCurve[aIdx] : Math.round(1400 * Math.pow(1.38, aIdx - 4));
    if (circle > 1) this.maxHp = Math.round(7010 * IS.CIRCLE.hp * Math.pow(IS.CIRCLE.hpGrowth, (circle - 2) * IS.CIRCLE.levels + Math.min(9, aIdx)) * Math.pow(1.38, Math.max(0, aIdx - 9)));
    if (this.role === 'hq') {
      this.radius = IS.TASKS.hq.radius;
      this.maxHp = Math.round(this.maxHp * IS.TASKS.hq.hp);
    }
    this.hp = this.maxHp;
    this.spawnTimer = U.rand(4.5, 8.0);
    this.auraTimer = 2.0;
    this.hitFlash = 0;
    this.pulse = Math.random() * Math.PI * 2;
    this.active = false;
  }

  // ==================== TREASURE CHEST ====================
  function TreasureChest(x, y, quality) {
    this.x = x;
    this.y = y;
    this.radius = 15;
    this.opened = false;
    this.quality = quality || 'normal'; // 'normal' or 'golden'
  }

  // ==================== PROJECTILE ====================
  function Projectile(opts) {
    this.x = opts.x;
    this.y = opts.y;
    this.vx = opts.vx;
    this.vy = opts.vy;
    this.angle = Math.atan2(opts.vy, opts.vx);
    this.radius = opts.radius || 4;
    this.fromPlayer = !!opts.fromPlayer;
    this.turret = !!opts.turret; // from a turret of the engineer
    this.stray = !!opts.stray; // not from the gun of the player: turrets, drones, splinters of a killed enemy
    this.owner = opts.owner || null;
    this.by = opts.by || null; // the turret that follows the engineer and fired it
    this.damage = opts.damage || 15;
    this.isCrit = !!opts.isCrit;
    this.brickPower = opts.brickPower || 1;
    this.canBreakSteel = !!opts.canBreakSteel;
    this.volley = opts.volley || null;
    this.splash = opts.splash || 0;
    this.pierceLeft = opts.pierce || 0;
    this.ricochetLeft = opts.ricochet || 0;
    this.burn = !!opts.burn;
    this.chill = !!opts.chill;
    this.critFreeze = !!opts.critFreeze;
    this.acid = !!opts.acid;
    this.drill = opts.drill || 0;
    this.way = opts.way || null; // see IS.GUN_WAYS
    this.bit = !!opts.bit; // a piece of a burst shell
    this.hop = !!opts.hop; // a bomb that has hopped already, see IS.GUN_PERKS
    this.spun = 0; // how many enemies have made a disc stronger
    this.lap = null; // the last circle of a disc round the tank: { a, left }
    this.rolls = opts.rolls || 0; // a cogwheel of a boss: how many times it comes off a wall
    this.lob = opts.lob || null; // where a pot flies: { x0, y0, x, y }
    this.reach = opts.reach || 0; // a burst shell opens here
    this.knockback = opts.knockback || 0;
    this.procCoeff = opts.procCoeff !== undefined ? opts.procCoeff : 1.0;
    this.chainLightning = opts.chainLightning || 0;
    this.vampiric = !!opts.vampiric;
    this.enemyChill = !!opts.enemyChill;
    // A shell meant for the player does not hurt the Eagle: to come back to him must never make it worse
    this.sparesEagle = !!opts.sparesEagle || !!(this.owner && !this.fromPlayer && !this.owner.atEagle);
    this.ghost = !!opts.ghost;
    this.style = opts.style || (this.fromPlayer ? 'standard' : 'enemy');
    this.isMythic = !!opts.isMythic;
    this.drag = opts.drag || 0;
    this.growRate = opts.growRate || 0;
    this.color = opts.color || (this.fromPlayer ? '#ffcf5c' : '#ff4d4d');
    this.life = opts.life || 2.1;
    this.maxLife = this.life;
    this.age = 0;
    this.hitIds = {};
  }

  // ==================== MORTAR STRIKE ====================
  function MortarStrike(opts) {
    this.x = opts.x;
    this.y = opts.y;
    this.radius = opts.radius || 75;
    this.delay = opts.delay || 1.15;
    this.maxDelay = this.delay;
    this.damage = opts.damage || 45;
    this.fromPlayer = !!opts.fromPlayer;
    this.atEagle = opts.atEagle || null; // the enemy who aimed at the Eagle
    this.canBreakSteel = !!opts.canBreakSteel;
    this.brickPower = opts.brickPower || 3;
  }

  // ==================== LOOT DROP ====================
  function LootDrop(x, y, kind, data) {
    // kind: 'gold', 'item', 'heal', 'mana'
    this.x = x;
    this.y = y;
    this.kind = kind;
    this.data = data;
    this.bob = Math.random() * Math.PI * 2;
    this.age = 0;
  }

  // ==================== SENTRY TURRET (DEPLOYABLE SKILL OR CITADEL FORTIFICATION) ====================
  function SentryTurret(x, y, damage, duration, permanent) {
    this.x = x;
    this.y = y;
    this.radius = 14;
    this.angle = -Math.PI / 2;
    this.damage = damage || 18;
    this.permanent = !!permanent;
    this.life = permanent ? 99999 : (duration || 14);
    this.maxLife = this.life;
    this.maxHp = permanent ? 220 : 130;
    this.hp = this.maxHp;
    this.hitFlash = 0;
    this.fireTimer = 0.25;
    this.range = permanent ? 390 : 360;
    this.muzzleFlash = 0;
  }

  SentryTurret.prototype.takeDamage = function (dmg, game) {
    if (this.hp <= 0) return;
    this.hp = Math.max(0, this.hp - Math.max(1, Math.round(dmg)));
    this.hitFlash = 0.12;
    if (game) {
      game.spawnParticles(this.x, this.y, '#ffaa44', 5, 95);
      if (this.hp <= 0) {
        IS.Sound.at(this.x, this.y).playExplosion(false);
        game.spawnParticles(this.x, this.y, '#ff6e2e', 16, 150);
        if (!this.body && !this.machine) game.addFloatingText(this.x, this.y - 16, this.forge ? say('Горн погас') : say('Турель разбита'), '#ff6b57', 12);
      }
    }
  };

  IS.PlayerTank = PlayerTank;
  IS.EnemyTank = EnemyTank;
  IS.DarkAltar = DarkAltar;
  IS.TreasureChest = TreasureChest;
  IS.Projectile = Projectile;
  IS.MortarStrike = MortarStrike;
  IS.LootDrop = LootDrop;
  IS.SentryTurret = SentryTurret;
})(window.IronSanctuary);
