window.IronSanctuary = window.IronSanctuary || {};

(function (IS) {
  var say = IS.say;
  var T = IS.TILES;
  var TS = IS.TILE_SIZE;
  var U = IS.UTILS;

  function Game() {
    this.canvas = document.getElementById('game-canvas');
    this.minimap = document.getElementById('minimap-canvas');
    this.meta = this.loadMeta();
    this._sortSaves();
    this.renderer = new IS.Renderer(this.canvas, this.minimap);
    this.ui = new IS.UIManager(this);

    this.running = false;
    this.rafId = null;
    this.time = 0;
    this.lastFrame = 0;
    this._simAccum = 0;
    this.activeAscension = 0;
    this.runDifficulty = 'easy';
    this.isDailyRun = false;
    this.fairDaily = false; // a Daily Run that does not look at the permanent progress
    this.isShortRun = false; // three floors with a ready tank
    this.runSystems = [];
    this.runSeed = '';
    this.victoryShown = false;
    this.circle = 1; // how many times this tank goes through the ten floors
    this.circleNext = false; // the portal of floor 10 leads to a new circle
    this.victoryStats = null; // the victory screen still waits for a choice
    this.shake = 0;    // 0..1, a drawing of the screen only
    this.hitStop = 0;  // real seconds the fight stands still
    this.slowMo = 0;   // real seconds of slow motion
    this.stopWait = 0; // real seconds before the next stop is allowed
    this.slowQueue = [];
    this.killRow = 0;  // kills less than IS.MOMENTS.rowTime apart
    this.killRowTimer = 0;
    this.camX = 0;
    this.camY = 0;
    this.portalGraceTimer = 0;
    this.activeRift = IS.RIFT_MODIFIERS[0];
    this.floorMode = 'altars'; // 'altars' | 'siege' | 'escort' | 'forges' | 'hunt'
    this.abyssMutations = {};
    this.props = [];
    this.forgeZones = [];
    this.hotWarnings = [];
    this.hotTiles = [];
    this.activeEvent = null;
    this.runCrew = []; // crew members of this run: they join on their floors
    this.rareDone = {}; // rare tasks taken in this run
    this.placesSeen = []; // ids of the places of this run
    this.prisoner = null; // who waits in the cage of this floor
    this.cage = null;
    this.freedCard = false;
    this.eventSpawnTimer = 26;
    this.cataclysmTimer = 18;
    this.evoStormTimer = 0.4;
    this.evoMeteorTimer = 2.4;
    this.bossBonusUniques = 0;
    this.smugglerBuys = 0; // chests bought in the forge on this floor
    this.shopTurns = 0; // times the goods were changed there
    this.siegeWave = 0;
    this.siegePrepTimer = 0;
    this.rewardWait = 0;
    this.rewardMark = '';
    this.findDebt = 0;
    this.promises = 0;
    this.emptyTimer = 0;
    this.emptyGroups = 0;
    this.escortProgress = 0;
    this.escortAmbushStep = 0;
    this.huntTargetsTotal = 0;
    this.huntTargetsKilled = 0;
    this.huntEnrageTimer = 22;
    this.buildMode = false;
    this.selectedBlueprint = 'brick';

    this.keys = {};
    this.mouse = { x: 0, y: 0, worldX: 0, worldY: 0, down: false };
    this.autoFire = !this.meta.manualFire;

    this.map = null;
    this.player = null;
    this.eagleHp = 800;
    this.eagleMaxHp = 800;
    this.eagleAlertTimer = 0;
    this.eagleAlarmCd = 0;

    this.enemies = [];
    this.altars = [];
    this.altarsTotal = 0;
    this.chests = [];
    this.projectiles = [];
    this.drills = []; // ice drills stuck in enemies
    this.pins = []; // enemies on a harpoon
    this.fires = []; // burning places of fire pots
    this.spills = []; // burning ground and poison of a boss
    this.walls = []; // shield bearers whose wings are out
    this.spillTick = 0;
    this.fireJumps = []; // flames on their way from one enemy to another
    this.suiteTrail = [[], []]; // the way of the tank, for each turret that follows
    this.suiteTimer = this.mateTimer = 0; // until a broken one is built again: the first and the second
    this.wires = []; // current between the tank and its turrets
    this.wireTimer = 0;
    this.fireSeq = 0;
    this.fireWave = null; // a ring of fire that goes over the field
    this.waveCd = 0;
    this.scorchAt = 0;
    this.mortars = [];
    this.mines = [];
    this.turrets = [];
    this.puddles = [];
    this.coilWalls = [];
    this.coilTimer = 0;
    this.lootDrops = [];
    this.particles = [];
    this.shockRings = [];
    this.blasts = [];
    this.casings = [];
    this.floatingTexts = [];
    this.lightningArcs = [];
    this.beamFlashes = [];
    this.decals = [];
    this.shopItems = [];

    this.activeBoss = null;
    this.siegeTriggered = false;
    this.siegeConfirmUntil = 0;
    this.freezeTimer = 0;
    this.patrolTimer = 18;
    this.playerFlow = null;
    this.eagleFlow = null;
    this.flowTimer = 0;
    this.eagleFlowTimer = 0;
    this.kills = 0;
    this.blownUp = 0; // by the barrel that explodes now
    this.hand = null; // whose shell strikes now, for contracts
    this.bossesKilled = 0;
    this.goldEarned = 0;
    this.entitySeq = 1;

    this.pace = { level: 0, n: 0, late: 0, first: 0, rest: PACE_REST, fixed: false };
    this._bindInputs();
    this._onResize();
    window.addEventListener('resize', this._onResize.bind(this));
    IS.Touch.init(this);
    IS.Gamepad.init(this);
    IS.Update.init(this);
    IS.Install.init(this);
  }

  Game.prototype._onResize = function () {
    var w = window.innerWidth, h = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1) * PACE_SHARP[this.pace.level];
    // On a phone more of the map fits in: the picture is drawn smaller
    this.zoom = IS.Touch.zoom(h);
    this.dpr = dpr * this.zoom;
    this.viewW = w / this.zoom;
    this.viewH = h / this.zoom;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.blank = true; // a new size empties the canvas: the next frame is drawn even under a window
  };

  // Where the player drives: the stick or the keys. Not longer than 1; zeros when standing
  Game.prototype._moveInput = function () {
    var x = 0, y = 0;
    if (IS.Touch.on) return IS.Touch.pull(IS.Touch.stick) || { x: 0, y: 0 };
    if (IS.Gamepad.on) return IS.Gamepad.drive || { x: 0, y: 0 };
    if (this.keys.KeyW || this.keys.ArrowUp) y -= 1;
    if (this.keys.KeyS || this.keys.ArrowDown) y += 1;
    if (this.keys.KeyA || this.keys.ArrowLeft) x -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) x += 1;
    var len = Math.sqrt(x * x + y * y);
    return len ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  };

  Game.prototype._bindInputs = function () {
    var self = this;

    // Before the handlers below: they find the camera at the tank. A key held since the last floor is no answer
    window.addEventListener('keydown', function (ev) {
      if (!ev.repeat) self._answerFloorStart(IS.FLOOR_START.keys.indexOf(ev.code) !== -1);
    }, true);
    window.addEventListener('pointerdown', function (ev) {
      self._answerFloorStart(ev.target === self.canvas || !!(ev.target.closest && ev.target.closest('.skill-slot, #flask-btn, #btn-crew-order, #btn-siege')));
    }, true);

    window.addEventListener('keydown', function (ev) {
      var code = ev.code;
      // A Mac says nothing when a letter is let go under Cmd: it would stay pressed
      if (ev.metaKey) {
        self.keys = {};
        return;
      }
      self.keys[code] = true;

      if (!self.running) return;
      IS.Sound.wake();

      // Hotkeys 1/2/3 inside Level-Up 3-Card choice modal (with 0.45s anti-misclick guard!)
      if (self.ui.levelUpOpen) {
        if (performance.now() - self.ui.levelUpOpenedAt < 450) return;
        if (code === 'Digit1') self.ui.pickLevelUpCard(0);
        else if (code === 'Digit2') self.ui.pickLevelUpCard(1);
        else if (code === 'Digit3') self.ui.pickLevelUpCard(2);
        return;
      }

      if (ev.repeat) return;
      if (self.cardStops() && !self.ui.isModalOpen()) {
        if (code === 'Tab') ev.preventDefault();
        if (['Enter', 'NumpadEnter', 'Space', 'Escape'].indexOf(code) !== -1 && performance.now() - self.ui.crewCardAt > 400) {
          ev.preventDefault();
          self.ui.dismissCrewRecruitShowcase();
        }
        return;
      }
      if (self.ui.trophyOpen) {
        if (code === 'Tab') ev.preventDefault();
        if (code === 'Escape') {
          self.portalGraceTimer = 2.2;
          self.ui.closeModals();
        } else if (performance.now() - self.ui.trophyOpenedAt >= 450) {
          var cardNo = ['Digit1', 'Digit2', 'Digit3'].indexOf(code);
          if (cardNo !== -1) self.ui.pickTrophyCard(cardNo);
        }
        return;
      }

      // The forge between the floors: Escape leaves the player on the cleared floor
      if (self.ui.forgeOpen) {
        if (code === 'Tab') ev.preventDefault();
        if (code === 'Escape') {
          self.portalGraceTimer = 2.2;
          self.ui.closeModals();
        } else if ((code === 'Enter' || code === 'NumpadEnter') && performance.now() - self.ui.forgeOpenedAt >= 450) {
          ev.preventDefault();
          self.ui.leaveForge();
        }
        return;
      }

      // The victory screen waits for one of its buttons
      if (self.ui.victoryOpen) {
        if (code === 'Tab') ev.preventDefault();
        return;
      }

      // Inside unified Command Center modal, Q/E cycles tabs cleanly!
      if (self.ui.commandOpen) {
        if (code === 'Escape' || code === 'Tab') {
          ev.preventDefault();
          if (self.ui.stopOpen) self.ui.openStop('shop'); // one step back
          else self.ui.closeModals();
          return;
        }
        if (self.ui.stopOpen) return;
        if (code === 'KeyQ') { self.ui.cycleCommandTab(-1); return; }
        if (code === 'KeyE') { self.ui.cycleCommandTab(1); return; }
        if (code === 'KeyI') { self.ui.openCommandCenter('gear'); return; }
        if (code === 'KeyK') { self.ui.openCommandCenter('skills'); return; }
        if (code === 'KeyC') { self.ui.openCommandCenter('cube'); return; }
        if (code === 'KeyU') { self.ui.openCommandCenter('tank'); return; }
        if (code === 'KeyP') { self.ui.openCommandCenter('tree'); return; }
        return;
      }

      if (code === 'Escape') {
        if (self.buildMode) {
          self.setBuildMode(false);
        } else if (self.ui.riftOpen) {
          self.portalGraceTimer = 2.2;
          self.ui.closeModals();
        } else if (self.ui.isModalOpen()) {
          self.ui.closeModals();
        } else {
          self.ui.togglePause();
        }
        return;
      }
      if (code === 'KeyM' && !self.ui.riftOpen) {
        self.ui.addLog(IS.Sound.toggleMute() ? say('Звук выключен [M]') : say('Звук включён [M]'));
        return;
      }
      if (code === 'KeyN' && !self.ui.riftOpen) {
        var mMuted = IS.Sound.toggleMusicMute();
        self.ui.addLog(mMuted ? say('Музыка выключена [N]') : say('Музыка включена [N]'));
        return;
      }
      if (self.ui.paused || self.ui.riftOpen) return;

      if (code === 'KeyI' || code === 'Tab') {
        ev.preventDefault();
        self.ui.openCommandCenter('gear');
        return;
      }
      if (code === 'KeyK') {
        ev.preventDefault();
        self.ui.openCommandCenter('skills');
        return;
      }
      if (code === 'KeyC') {
        ev.preventDefault();
        self.ui.openCommandCenter('cube');
        return;
      }
      if (code === 'KeyU') {
        ev.preventDefault();
        self.ui.openCommandCenter('tank');
        return;
      }
      if (code === 'KeyP') {
        ev.preventDefault();
        self.ui.openCommandCenter('tree');
        return;
      }
      if (code === 'KeyB') {
        ev.preventDefault();
        if (!self.ui.isModalOpen()) self.setBuildMode(!self.buildMode);
        return;
      }
      if (code === 'KeyT') {
        self.toggleAutoFire();
        return;
      }
      if (code === 'KeyV') {
        if (ev.shiftKey) self.cycleCrewOrder();
        else self.castCrewOrder();
        return;
      }
      if (code === 'KeyZ') {
        if (!self.ui.isModalOpen()) self.equipNearestGroundItem();
        return;
      }
      if (code === 'KeyX') {
        if (!self.ui.isModalOpen()) self.sellNearestGroundItem();
        return;
      }

      if (self.ui.isModalOpen()) return;

      // Build Mode number hotkeys 1-4 select blueprint
      if (self.buildMode) {
        if (code === 'Digit1') self.selectBlueprint('brick');
        else if (code === 'Digit2') self.selectBlueprint('steel');
        else if (code === 'Digit3') self.selectBlueprint('mine');
        else if (code === 'Digit4') self.selectBlueprint('turret');
        return;
      }

      // Clean progressive 4-slot skill controls: ПКМ/1, Q/2, E/3, R/4 + Space (Dash) + F (Flask)!
      if (code === 'Digit1') self.castLoadoutSlot(0);
      else if (code === 'KeyQ' || code === 'Digit2') self.castLoadoutSlot(1);
      else if (code === 'KeyE' || code === 'Digit3') self.castLoadoutSlot(2);
      else if (code === 'KeyR' || code === 'Digit4') self.castLoadoutSlot(3);
      else if (code === 'Space') {
        ev.preventDefault();
        self.castDash();
      }
      else if (code === 'KeyF') self.useFlask();
    });

    window.addEventListener('keyup', function (ev) {
      self.keys[ev.code] = false;
    });

    // Claude Bug #10 fix: clear stuck keys & mouse when tab/window loses focus
    window.addEventListener('blur', function () {
      self.keys = {};
      self.mouse.down = false;
    });
    window.addEventListener('pagehide', function () {
      if (self.running) self.saveRun();
    });
    window.addEventListener('storage', function () { self.syncMeta(); });
    document.addEventListener('visibilitychange', function () {
      IS.Sound.pageHidden(document.hidden);
      if (!document.hidden) self.syncMeta(); // a sleeping tab may have missed the news
    });

    this.canvas.addEventListener('mousemove', function (ev) {
      var rect = self.canvas.getBoundingClientRect();
      self.mouse.x = ev.clientX - rect.left;
      self.mouse.y = ev.clientY - rect.top;
    });

    this.canvas.addEventListener('mousedown', function (ev) {
      IS.Sound.init();
      if (ev.button === 2) {
        if (self.buildMode) {
          self.setBuildMode(false);
        } else if (self.running && !self.ui.isModalOpen()) {
          self.castLoadoutSlot(0); // Right-click triggers Active Skill Slot 1!
        }
        return;
      }
      if (ev.button === 0) {
        if (self.buildMode && self.running && !self.ui.isModalOpen()) {
          self.placeFortification(self.mouse.worldX, self.mouse.worldY);
          return;
        }
        self.mouse.down = true;
      }
    });

    window.addEventListener('mouseup', function (ev) {
      if (ev.button === 0) self.mouse.down = false;
    });

    this.canvas.addEventListener('contextmenu', function (ev) {
      ev.preventDefault();
    });
  };

  // ==================== META-PROGRESSION, ARSENAL UNLOCKS, CUBE, VAULT & BASE ====================
  Game.prototype.loadMeta = function () {
    var def = {
      glory: 0,
      unlockedClasses: ['paladin'],
      selectedClass: 'paladin',
      bestFloor: 0,
      bestKills: 0,
      unlockedWeapons: ['standard', 'twin', 'heavy'],
      unlockedSystems: ['gear', 'tank'],
      unlockedCrew: [],
      discoveredRecipes: [],
      vault: [],
      baseUpgrades: { walls: 0, towers: 0, beacon: 0, forge: 0, vault: 0 },
      totalBossesKilled: 0,
      totalChestsOpened: 0,
      maxAscensionUnlocked: 0,
      selectedAscension: 0,
      selectedDifficulty: 'easy', // the first run; the choice is offered after it
      runsDone: 0,
      earlyDefeats: 0,
      dailyBest: {},
      manualFire: false,
      manualEquip: false,
      noShake: false,
      noInstall: false
    };
    var raw = null;
    try {
      this.metaText = localStorage.getItem('iron_sanctuary_meta');
      raw = JSON.parse(this.metaText || 'null');
      if (raw) {
        def.glory = raw.glory || 0;
        // A broken profile: only tanks that exist, and the chosen one is among the opened
        def.unlockedClasses = IS.TANK_CLASSES.map(function (c) { return c.id; }).filter(function (id) { return id === 'paladin' || Array.isArray(raw.unlockedClasses) && raw.unlockedClasses.indexOf(id) !== -1; });
        def.selectedClass = def.unlockedClasses.indexOf(raw.selectedClass) !== -1 ? raw.selectedClass : 'paladin';
        def.bestFloor = raw.bestFloor || 0;
        def.bestKills = raw.bestKills || 0;
        def.manualFire = raw.manualFire === true;
        def.manualEquip = raw.manualEquip === true;
        def.noShake = raw.noShake === true;
        def.noInstall = raw.noInstall === true;
        if (Array.isArray(raw.unlockedWeapons) && raw.unlockedWeapons.length) def.unlockedWeapons = raw.unlockedWeapons;
        if (Array.isArray(raw.unlockedSystems) && raw.unlockedSystems.length) {
          def.unlockedSystems = raw.unlockedSystems.slice();
          if (def.unlockedSystems.indexOf('gear') === -1) def.unlockedSystems.push('gear');
          if (def.unlockedSystems.indexOf('tank') === -1) def.unlockedSystems.push('tank');
        } else {
          // Migrate veteran saves automatically based on already-reached milestones
          if (def.bestFloor >= 2) {
            def.unlockedSystems.push('skills', 'crew');
          }
          if (def.bestFloor >= 3) {
            def.unlockedSystems.push('tree');
          }
          if (def.bestFloor >= 4 || def.totalBossesKilled >= 2) {
            def.unlockedSystems.push('cube');
          }
        }
        if (Array.isArray(raw.unlockedCrew)) {
          def.unlockedCrew = raw.unlockedCrew.slice();
        } else if (IS.CREW_ROSTER) {
          for (var ci = 0; ci < IS.CREW_ROSTER.length; ci++) {
            if (def.bestFloor >= IS.CREW_PLACES[ci].floor) {
              def.unlockedCrew.push(IS.CREW_ROSTER[ci].id);
            }
          }
        }
        if (Array.isArray(raw.discoveredRecipes)) def.discoveredRecipes = raw.discoveredRecipes;
        if (Array.isArray(raw.vault)) {
          def.vault = raw.vault;
          def.vault.forEach(IS.Loot.renew);
          if (IS.Loot && IS.Loot.syncUidCounter) IS.Loot.syncUidCounter(def.vault);
        }
        if (raw.baseUpgrades) def.baseUpgrades = Object.assign(def.baseUpgrades, raw.baseUpgrades);
        def.totalBossesKilled = raw.totalBossesKilled || 0;
        def.totalChestsOpened = raw.totalChestsOpened || 0;
        def.maxAscensionUnlocked = Math.max(0, Math.min(10, raw.maxAscensionUnlocked || 0));
        def.selectedAscension = Math.max(0, Math.min(def.maxAscensionUnlocked, raw.selectedAscension || 0));
        // Profiles from before the named difficulties only have the step
        var knownDiff = IS.DIFFICULTIES.some(function (d) { return d.id === raw.selectedDifficulty; });
        def.selectedDifficulty = knownDiff ? raw.selectedDifficulty : (def.selectedAscension > 0 ? 'ascension' : 'normal');
        if (def.selectedDifficulty === 'ascension' && def.maxAscensionUnlocked < 1) def.selectedDifficulty = 'normal';
        def.earlyDefeats = raw.earlyDefeats || 0;
        // Profiles from before the counter: a record means at least one finished run
        def.runsDone = raw.runsDone !== undefined ? raw.runsDone : (def.bestFloor > 0 ? 1 : 0);
        if (raw.dailyBest && typeof raw.dailyBest === 'object') def.dailyBest = raw.dailyBest;
      }
    } catch (e) {}
    IS.Contracts.load(raw, def);
    IS.Lessons.load(raw, def);
    IS.Bestiary.load(raw, def);
    return def;
  };

  Game.prototype.genLootItem = function (level, forcedSlot, forcedRarity) {
    // Smart Loot Pity / Anti-Bad-RNG: prevents dry spells without a Cannon & avoids repeat slot streaks!
    if (!this.lootPity) this.lootPity = { noWeaponDrops: 0, slotHistory: [] };
    var slot = forcedSlot || null;
    if (!slot) {
      if (this.lootPity.noWeaponDrops >= 3) {
        slot = 'cannon';
      } else {
        var allSlots = ['cannon', 'hull', 'tracks', 'relic'];
        var lastSlot = this.lootPity.slotHistory.length ? this.lootPity.slotHistory[this.lootPity.slotHistory.length - 1] : null;
        var recent = this.lootPity.slotHistory.slice(-3);
        var weights = [];
        var totalW = 0;
        for (var si = 0; si < allSlots.length; si++) {
          var sId = allSlots[si];
          var w = 1.0;
          if (sId === lastSlot) w = 0.40;
          else if (recent.indexOf(sId) === -1) w = 2.1;
          weights.push(w);
          totalW += w;
        }
        var roll = IS.RNG.next() * totalW;
        for (si = 0; si < allSlots.length; si++) {
          roll -= weights[si];
          if (roll <= 0) { slot = allSlots[si]; break; }
        }
        if (!slot) slot = 'cannon';
      }
    }
    var classId = this.player ? this.player.classId : null;
    var allowed = this.getOpenWeapons().slice();
    // The first floors give only the kind the tank started with. Daily Run may hand out a class
    // whose cannon is not in the player's arsenal yet
    var start = this.startStyle;
    if (start && this.map && this.map.floor <= IS.FIRST_KIND_FLOORS && this.circle === 1) allowed = [start];
    else if (start && allowed.length && allowed.indexOf(start) === -1) allowed.push(start);
    // From floor 3 the first cannon of a floor is of a kind this run has not had yet. The Daily Run gives
    // everyone the same, whatever they found before, so there it is left to the seed
    var fresh = null, floorKey = this.map ? this.circle + '-' + this.map.floor : null;
    if (!forcedSlot && slot === 'cannon' && start && !this.fairDaily && allowed.length > 1 && this.freshKindFloor !== floorKey) {
      var had = this.kindsHad.concat(this.player.equipment.cannon.style, this.player.inventory.map(function (it) { return it.style; }));
      fresh = allowed.filter(function (st) {
        return IS.isNativeWeapon(classId, st) && had.indexOf(st) === -1 && (forcedRarity !== 'unique' || IS.Loot.hasUnique(st));
      });
      if (fresh.length) allowed = fresh;
      else fresh = null;
    }
    var item = IS.Loot.generateItem(level, slot, forcedRarity, allowed, classId);
    // A unique of no such kind comes as armor or a relic: then the next cannon is the new one
    if (fresh && item.slot === 'cannon') {
      IS.Loot.matchStrength(item, this.player.equipment.cannon);
      this.freshKindFloor = floorKey;
    }
    if (!forcedSlot && item && item.slot === 'cannon' && this.kindsHad.indexOf(item.style) === -1) this.kindsHad.push(item.style);
    if (!forcedSlot && item) {
      if (item.slot === 'cannon') this.lootPity.noWeaponDrops = 0;
      else this.lootPity.noWeaponDrops++;
      this.lootPity.slotHistory.push(item.slot);
      if (this.lootPity.slotHistory.length > 8) this.lootPity.slotHistory.shift();
    }
    return item;
  };

  // Cannon styles that can drop in this run
  Game.prototype.getOpenWeapons = function () {
    if (this.fairDaily) return IS.WEAPON_UNLOCKS.map(function (u) { return u.style; });
    return (this.meta && this.meta.unlockedWeapons) || [];
  };

  // A find of the Daily Run: the same for everyone, whatever was found or opened before it.
  // In other runs fn just runs.
  Game.prototype._fairFind = function (key, fn) {
    if (!this.fairDaily) return fn.call(this);
    var pity = this.lootPity;
    this.lootPity = null;
    try {
      return IS.RNG.withSeed(this.runSeed + '-F' + this.map.floor + '-' + key, fn.bind(this));
    } finally {
      this.lootPity = pity;
    }
  };

  // Who comes during a floor of the Daily Run: the same tank in the same place for everyone, whatever was shot before.
  // who: what brings it; came counts them
  Game.prototype._fairFoe = function (who, make) {
    if (!this.fairDaily) return make.call(this);
    this.came[who] = (this.came[who] || 0) + 1;
    return IS.RNG.withSeed(this.runSeed + '-F' + this.map.floor + '-foe|' + who + '|' + this.came[who], make.bind(this));
  };

  // The search of a free place takes one number, however long it lasts: a taken place does not change the tank itself
  Game.prototype._fairPlace = function (find) {
    return this.fairDaily ? IS.RNG.withSeed('place|' + IS.RNG.next(), find.bind(this)) : find.call(this);
  };

  Game.prototype._checkWeaponUnlocks = function () {
    if (!this.meta || !IS.WEAPON_UNLOCKS || this.isShortRun) return;
    var p = this.player;
    var fl = this.map ? this.map.floor : 1;
    var changed = false;
    for (var i = 0; i < IS.WEAPON_UNLOCKS.length; i++) {
      var u = IS.WEAPON_UNLOCKS[i];
      if (this.meta.unlockedWeapons.indexOf(u.style) !== -1) continue;
      var ok = !!u.starter;
      if (u.reqType === 'kills' && this.kills >= u.reqVal) ok = true;
      else if (u.reqType === 'bosses' && this.meta.totalBossesKilled >= u.reqVal) ok = true;
      else if (u.reqType === 'level' && p && p.level >= u.reqVal) ok = true;
      else if (u.reqType === 'chests' && this.meta.totalChestsOpened >= u.reqVal) ok = true;
      else if (u.reqType === 'floor' && fl >= u.reqVal) ok = true;
      if (ok) {
        this.meta.unlockedWeapons.push(u.style);
        changed = true;
        // Told only to the tank that can use it
        if (this.ui && p && IS.isNativeWeapon(p.classId, u.style)) {
          IS.Sound.playLevelUp();
          // At the start of a floor the task is read, so the news is a quiet line
          if (this.startHold) this.ui.addLog(say('Новое оружие: {name}', { name: u.name }));
          else this.ui.showBanner(say('Новое оружие: {name}', { name: u.icon + ' ' + u.name }), 'unique');
        }
      }
    }
    if (changed) this.saveMeta();
  };

  Game.prototype.isSystemUnlocked = function (sysId) {
    var def = IS.SYSTEM_UNLOCKS && IS.SYSTEM_UNLOCKS[sysId];
    if (this.lessons) return IS.Lessons.open(this, sysId);
    if (!def || def.starter) return true;
    if (this.fairDaily) return this.runSystems.indexOf(sysId) !== -1;
    var list = (this.meta && this.meta.unlockedSystems) || ['gear', 'tank'];
    return list.indexOf(sysId) !== -1;
  };

  Game.prototype._checkSystemUnlocks = function (silent) {
    if (!this.meta || !IS.SYSTEM_UNLOCKS || this.lessons) return; // the learning plan has its own order
    if (!Array.isArray(this.meta.unlockedSystems)) this.meta.unlockedSystems = ['gear', 'tank'];
    var p = this.player;
    var fl = this.map ? this.map.floor : 1;
    var lvl = p ? p.level : 1;
    var bosses = (this.meta.totalBossesKilled || 0);
    var newlyUnlocked = [];
    var changed = false;
    var keys = Object.keys(IS.SYSTEM_UNLOCKS);
    for (var i = 0; i < keys.length; i++) {
      var u = IS.SYSTEM_UNLOCKS[keys[i]];
      var byRun = !!u.starter || (u.reqFloor && fl >= u.reqFloor) || (u.reqLevel && lvl >= u.reqLevel);
      if (this.meta.unlockedSystems.indexOf(u.id) === -1 && (byRun || (u.reqBosses && bosses >= u.reqBosses))) {
        this.meta.unlockedSystems.push(u.id);
        changed = true;
        if (!this.fairDaily) newlyUnlocked.push(u);
      }
      if (this.fairDaily && this.runSystems.indexOf(u.id) === -1 && (byRun || (u.reqBosses && this.bossesKilled >= u.reqBosses))) {
        this.runSystems.push(u.id);
        if (!u.starter) newlyUnlocked.push(u);
      }
    }
    if (changed) this.saveMeta();
    if (newlyUnlocked.length > 0) {
      if (!silent && this.ui) {
        IS.Sound.playLevelUp();
        var names = newlyUnlocked.map(function (x) { return x.name + (x.hotkey ? ' [' + x.hotkey + ']' : ''); }).reduce(function (a, b) { return say('{a} и {b}', { a: a, b: b }); });
        this.ui.showBanner(say('Открыто: {what}', { what: names }), 'unique');
        this.ui.updateHud(true);
      }
    }
  };

  Game.prototype.isCrewUnlocked = function (crewId) {
    return this.runCrew.indexOf(crewId) !== -1;
  };

  // The four people of this tank in the order they join
  Game.prototype.crewList = function () {
    return IS.crewOf(this.player.classId);
  };

  // Who still has to join by this floor. By the number and not by the person: a run saved with another order goes on without
  // a crowd at once. The first time one joins on a floor, later on the usual floors (IS.CREW_PLACES)
  // ahead: the floor is not reached yet
  Game.prototype.crewDue = function (floor, ahead) {
    var self = this;
    var due = IS.CREW_PLACES.filter(function (p) {
      return floor >= p.floor && (ahead ? IS.Lessons.openOn(self, p.lesson, floor) : IS.Lessons.open(self, p.lesson));
    }).length;
    var left = this.crewList().filter(function (man) { return !self.isCrewUnlocked(man.id); });
    return left.slice(0, Math.max(0, due - this.runCrew.length));
  };

  Game.prototype._checkCrewUnlocks = function (silent) {
    var self = this;
    var newlyRecruited = this.crewDue(this.map ? this.map.floor : 1).filter(function (man) { return man.id !== self.prisoner; });
    if (newlyRecruited.length > 0) {
      newlyRecruited.forEach(function (man) { self.runCrew.push(man.id); });
      if (this.player) this.player.recomputeStats(false);
      if (!silent) {
        IS.Sound.playLevelUp();
        if (this.player) {
          this.spawnShockRing(this.player.x, this.player.y, 125, '#ffd85e');
          this.spawnParticles(this.player.x, this.player.y, '#ffd85e', 28, 175);
        }
        for (var j = 0; j < newlyRecruited.length; j++) {
          var rec = newlyRecruited[j];
          if (this.ui) {
            if (this.ui.showCrewRecruitShowcase) this.ui.showCrewRecruitShowcase(rec);
          }
        }
        if (this.ui) this.ui.updateHud(true);
      }
    }
  };

  // Who joins on this floor; of several the last one
  Game.prototype.joinsOn = function (floor) {
    return this.crewDue(floor, true).pop() || null;
  };

  // The place the three paths lead to: one that was not seen in this run. By the seed and the places seen, so a reload
  // and a Daily Run give the same one. The paths differ by the trial and the reward (specs/choose-the-trial/)
  Game.prototype.placesTo = function (floor) {
    var late = IS.LATE_PLACES.find(function (t) { return t.floor === floor; });
    if (late) return [late.id, late.id, late.id];
    var self = this, key = (this.runSeed || 'RESUME') + '|place|' + floor;
    var between = IS.FLOOR_THEMES.filter(function (t) { return t.id !== 'catacombs' && t.id !== 'obsidian_citadel'; });
    var left = between.filter(function (t) { return self.placesSeen.indexOf(t.id) === -1; });
    var ids = (left.length ? left : between).map(function (t) {
      return { id: t.id, at: IS.RNG.at(key + t.id) };
    }).sort(function (a, b) { return a.at - b.at; }).map(function (d) { return d.id; });
    return [ids[0], ids[0], ids[0]];
  };

  // A place with its boss. A late one takes the boss of a place that this run has not seen, and that place is then passed:
  // it stands right after the late one in the list
  Game.prototype.placeOf = function (id) {
    var place = IS.place(id) || IS.FLOOR_THEMES[0], at = this.placesSeen.indexOf(place.id);
    if (place.bossId) return place;
    var home = (at !== -1 && IS.place(this.placesSeen[at + 1])) || IS.place(this.placesTo(place.floor + '|boss')[0]);
    return Object.assign({}, place, { bossId: home.bossId, home: home.id });
  };

  // The paths to a floor. The place is a new one, and a rare task stands on one of them, by the seed: the saved graph stays as it is
  Game.prototype.routeRow = function (floor) {
    var row = this.campaignGraph && this.campaignGraph[floor], self = this;
    if (!row) return null;
    if (floor < (IS.CAMPAIGN_FLOORS || 10)) {
      var places = this.placesTo(floor);
      row = row.map(function (node, i) { return Object.assign({}, node, { biomeId: places[i] }); });
    } else row = row.slice();
    // After the last floor of a short raid there is no forge to be cheaper: the other three rewards
    if (this.isShortRun && floor === IS.SHORT.last) {
      var useful = IS.ROUTE_BONUSES.filter(function (b) { return b.id !== 'forge'; }).sort(function (a, b) { return a.worth - b.worth; });
      row.forEach(function (node, i) { node.bonusId = useful[i].id; });
    }
    var free = row.map(function (_, i) { return i; });
    Object.keys(IS.RARE_TASKS).forEach(function (id) {
      var rule = IS.RARE_TASKS[id];
      if (floor < rule.from || floor > rule.to || self.rareDone[id] || !free.length) return;
      if (id === 'rescue' && !self.joinsOn(floor)) return;
      var at = free.splice(Math.floor(IS.RNG.at((self.runSeed || 'RESUME') + '|rare|' + id + floor) * free.length), 1)[0];
      row[at] = Object.assign({}, row[at], { modeId: id, bonusId: id === 'rescue' ? null : row[at].bonusId });
      // "Behind the enemy" starts at the portal, and there the run would be over at once
      if (id === 'run' && row[at].riftId === 'breakout') {
        var behind = IS.RIFT_MODIFIERS.find(function (r) { return r.id === 'breakout'; });
        var rules = IS.RIFT_MODIFIERS.filter(function (r) { return r !== behind && r.weight === behind.weight && !row.some(function (n) { return n.riftId === r.id; }); });
        row[at].riftId = rules[Math.floor(IS.RNG.at((self.runSeed || 'RESUME') + '|rare|rule' + floor) * rules.length)].id;
      }
    });
    return row;
  };

  Game.prototype.getBaseUpgradeLevel = function (partId) {
    if (this.fairDaily) return 0;
    return (this.meta && this.meta.baseUpgrades && this.meta.baseUpgrades[partId]) || 0;
  };

  // The Beacon repairs the tank now: it is damaged and stands inside the ring of lamps
  Game.prototype.beaconMends = function () {
    var p = this.player;
    if (!p || p.dead || p.hp >= p.stats.maxHp || this.getBaseUpgradeLevel('beacon') < 1) return false;
    var at = this.map.getEagleWorldPos();
    return U.dist(p.x, p.y, at.x, at.y) < IS.BEACON.reach;
  };

  Game.prototype.getBaseTier = function () {
    var b = (!this.fairDaily && this.meta && this.meta.baseUpgrades) || {};
    var sum = (b.walls || 0) + (b.towers || 0) + (b.beacon || 0) + (b.forge || 0) + (b.vault || 0);
    if (sum >= 16) return { tier: 5, name: say('Стальная Твердыня'), total: sum };
    if (sum >= 11) return { tier: 4, name: say('Золотая Цитадель'), total: sum };
    if (sum >= 6)  return { tier: 3, name: say('Укреплённый Бастион'), total: sum };
    if (sum >= 2)  return { tier: 2, name: say('Каменный Форпост'), total: sum };
    return { tier: 1, name: say('Руины Святилища'), total: sum };
  };

  Game.prototype._spawnBaseDefenseTowers = function () {
    var tLvl = this.getBaseUpgradeLevel('towers');
    if (tLvl <= 0 || !this.map || this.floorMode === 'escort' || this.floorMode === 'run') return;
    for (var i = this.turrets.length - 1; i >= 0; i--) {
      if (this.turrets[i].isBaseTower) this.turrets.splice(i, 1);
    }
    var ec = this.map.eagleTile.c;
    var er = this.map.eagleTile.r;
    var spots = [
      { c: ec - 3, r: er - 2 },
      { c: ec + 3, r: er - 2 },
      { c: ec - 3, r: er + 1 },
      { c: ec + 3, r: er + 1 }
    ];
    var baseDmg = Math.round(((this.player && this.player.stats.finalDmg) || 26) * (0.72 + tLvl * 0.18));
    for (var s = 0; s < Math.min(4, tLvl); s++) {
      var pt = spots[s];
      this.map.setTile(pt.c, pt.r, T.FLOOR);
      var tw = new IS.SentryTurret(pt.c * TS + TS / 2, pt.r * TS + TS / 2, baseDmg, 999999, true);
      tw.isBaseTower = true;
      tw.baseLevel = tLvl;
      tw.maxHp = 320 + tLvl * 75;
      tw.hp = tw.maxHp;
      this.turrets.push(tw);
    }
  };

  // In the menu, for Glory: there is no gold between runs. From the profile, not from the last run:
  // after a Daily Run its closed base must not close the menu
  Game.prototype.upgradeBasePart = function (partId) {
    var def = IS.BASE_UPGRADES.find(function (u) { return u.id === partId; });
    var cur = this.meta.baseUpgrades[partId] || 0;
    if (!def || cur >= def.maxLevel || this.meta.glory < def.gloryCost[cur]) return false;
    this.meta.glory -= def.gloryCost[cur];
    this.meta.baseUpgrades[partId] = cur + 1;
    this.saveMeta();
    IS.Sound.playLevelUp();
    return true;
  };

  Game.prototype.getVaultCapacity = function () {
    // From the profile: a Daily Run closes the vault, but does not make it smaller
    return 1 + ((this.meta && this.meta.baseUpgrades && this.meta.baseUpgrades.vault) || 0);
  };

  Game.prototype.stashItemToVault = function (source, slotOrIdx) {
    var p = this.player;
    if (!p) return { ok: false, reason: 'no_player' };
    if (this.isDailyRun || this.isShortRun) return { ok: false, reason: 'closed' };
    if (this.meta.vault.length >= this.getVaultCapacity()) {
      return { ok: false, reason: 'full' };
    }
    var item = null;
    if (source === 'bag') {
      item = p.inventory[slotOrIdx];
      if (!item) return { ok: false, reason: 'missing' };
      if (item.isStarter) return { ok: false, reason: 'starter' };
      p.inventory.splice(slotOrIdx, 1);
    } else if (source === 'equip') {
      item = p.equipment[slotOrIdx];
      if (!item) return { ok: false, reason: 'missing' };
      if (item.isStarter) return { ok: false, reason: 'starter' };
      var starter = IS.Loot.createStarterEquipment(p.classId)[slotOrIdx];
      p.equipment[slotOrIdx] = starter;
      p.recomputeStats(false);
    }
    if (!item) return { ok: false, reason: 'missing' };
    item = IS.Loot.releaseItem(JSON.parse(JSON.stringify(item)));
    this.meta.vault.push(item);
    this.saveMeta();
    this.saveRun();
    IS.Sound.playEquip();
    return { ok: true, item: item };
  };

  // Marks in the menu which items go into the next run: one for each place on the tank
  Game.prototype.toggleVaultItem = function (vaultIdx) {
    var vault = this.meta.vault, item = vault[vaultIdx];
    if (!item) return;
    var take = !item.take;
    vault.forEach(function (it) { if (it.slot === item.slot) delete it.take; });
    if (take) item.take = true;
    this.saveMeta();
  };

  Game.prototype._takeFromVault = function () {
    var p = this.player, level = this.getPowerLevel();
    var taken = this.meta.vault.filter(function (it) { return it.take && IS.fitsTank(it, p.classId); });
    if (!taken.length) return;
    this.meta.vault = this.meta.vault.filter(function (it) { return taken.indexOf(it) === -1; });
    taken.forEach(function (it) {
      delete it.take;
      p.equipment[it.slot] = IS.Loot.limitItem(it, level);
    });
    p.recomputeStats(false);
    p.hp = p.stats.maxHp;
    this.saveRun(); // first the run: a closed tab must not lose the items
    this.saveMeta();
  };

  Game.prototype.fuseCubeItems = function (refA, refB, branchIdx) {
    var p = this.player;
    if (!p || !refA || !refB) return { ok: false, reason: 'invalid' };
    if (refA.source === refB.source && refA.key === refB.key) return { ok: false, reason: 'same' };

    var itemA = refA.source === 'equip' ? p.equipment[refA.key] : p.inventory[refA.key];
    var itemB = refB.source === 'equip' ? p.equipment[refB.key] : p.inventory[refB.key];
    if (!itemA || !itemB) return { ok: false, reason: 'missing' };
    if (itemA.slot !== itemB.slot) return { ok: false, reason: 'slot_mismatch' };

    var fused = IS.Loot.fuseItems(itemA, itemB, this.getBaseUpgradeLevel('forge'), branchIdx);
    if (!fused) return { ok: false, reason: 'failed' };

    var wasEquipSlot = refA.source === 'equip' ? refA.key : (refB.source === 'equip' ? refB.key : null);
    var bagIdxs = [];
    if (refA.source === 'bag') bagIdxs.push(refA.key);
    if (refB.source === 'bag') bagIdxs.push(refB.key);
    bagIdxs.sort(function (a, b) { return b - a; });
    for (var i = 0; i < bagIdxs.length; i++) p.inventory.splice(bagIdxs[i], 1);

    if (wasEquipSlot) {
      p.equipment[wasEquipSlot] = fused;
      p.recomputeStats(false);
    } else {
      p.inventory.push(fused);
    }

    if (fused.recipeId && this.meta.discoveredRecipes.indexOf(fused.recipeId) === -1) {
      this.meta.discoveredRecipes.push(fused.recipeId);
      this.saveMeta();
    }
    if (fused.slot === 'cannon') IS.Contracts.note(this, 'fuse', { rarity: fused.rarity });
    this.saveRun();
    IS.Sound.playLootDrop(fused.rarity === 'mythic' ? 'mythic' : 'unique');
    if (this.ui) {
      this.ui.updateHud(true);
    }
    return { ok: true, item: fused };
  };

  Game.prototype.saveMeta = function () {
    try {
      var text = JSON.stringify(this.meta);
      localStorage.setItem('iron_sanctuary_meta', text);
      this.metaText = text;
    } catch (e) {}
  };

  // Another tab has written the profile: this one goes on from there, or its next save would take the progress back
  Game.prototype.syncMeta = function () {
    var text = null;
    try { text = localStorage.getItem('iron_sanctuary_meta'); } catch (e) {}
    if (!text || text === this.metaText) return;
    this.meta = this.loadMeta();
    if (this.ui && !this.running && !this.ui.els.titleScreen.classList.contains('hidden')) this.ui.renderTitleScreen();
  };

  Game.prototype.selectOrUnlockClass = function (classId) {
    var cls = IS.TANK_CLASSES.find(function (c) { return c.id === classId; });
    if (!cls) return false;
    if (this.meta.unlockedClasses.indexOf(classId) !== -1) {
      this.meta.selectedClass = classId;
      this.saveMeta();
      return true;
    }
    if (this.meta.glory >= cls.cost) {
      this.meta.glory -= cls.cost;
      this.meta.unlockedClasses.push(classId);
      this.meta.selectedClass = classId;
      this.saveMeta();
      IS.Sound.playLevelUp();
      return true;
    }
    return false;
  };

  // The kind of the raid that is played, or was the last one. After it the functions of the save take a kind too
  Game.prototype.runKind = function () { return this.isDailyRun ? 'daily' : this.isShortRun ? 'short' : 'big'; };

  Game.prototype.getSavedRun = function (kind) {
    try {
      return JSON.parse(localStorage.getItem(IS.RUN_SAVES[kind || this.runKind()]) || 'null');
    } catch (e) { return null; }
  };

  // The Raid of the Day of today that was left, or null: yesterday's one is over
  Game.prototype.getSavedDaily = function () {
    var saved = this.getSavedRun('daily');
    return saved && saved.player && saved.runSeed === 'DAILY-' + IS.RNG.getDailySeed() ? saved : null;
  };

  // Before the raids were saved apart, a Raid of the Day lay in the place of the big one
  Game.prototype._sortSaves = function () {
    var old = this.getSavedRun('big'), keys = IS.RUN_SAVES;
    if (!old || !old.isDailyRun) return;
    try {
      if (!localStorage.getItem(keys.daily)) localStorage.setItem(keys.daily, localStorage.getItem(keys.big));
      localStorage.removeItem(keys.big);
    } catch (e) {} // no room: it stays there and can be continued
  };

  // ---- Floor snapshot: leaving to the menu must not respawn enemies/altars/chests or heal the tank ----
  var FLOOR_SCALARS = [
    'siegeTriggered', 'bossBonusUniques', 'siegeWave', 'siegePrepTimer', 'escortProgress', 'escortAmbushStep',
    'huntTargetsTotal', 'huntTargetsKilled', 'huntEnrageTimer', 'eventSpawnTimer', 'cataclysmTimer', 'patrolTimer',
    'freezeTimer', 'bossEclipseTimer', 'crewOrderCd', 'driverSurgeTimer', 'entitySeq',
    'fireSeq', 'suiteTimer', 'mateTimer', 'waveCd', 'rewardWait', 'findDebt', 'promises', 'emptyTimer', 'emptyGroups', 'altarsTotal', 'smugglerBuys', 'shopTurns',
    'raid', 'raidWarning', 'raidNo', 'breaches', 'eagleLost', 'eagleMended', 'siegeDoor', 'barricades', 'huntNext', 'prisoner', 'cage', 'hq', 'lava', 'came', 'wonder'
  ];
  var FLOOR_LISTS = ['altars', 'chests', 'props', 'forgeZones', 'mines', 'lootDrops', 'hotWarnings', 'hotTiles', 'shopItems'];
  var FLOOR_PLAYER_KEYS = [
    'x', 'y', 'hullAngle', 'turretAngle', 'hp', 'energy', 'flaskKills', 'cooldowns', 'shieldTimer', 'shieldHp',
    'overchargeTimer', 'slowTimer', 'autoAegisCd', 'citadelBarrierCd', 'autoMortarTimer', 'flywheel', 'clockTimer', 'currentTimer', 'surge', 'notches'
  ];
  // References to other entities (re-linked by uid or recomputed every frame) + absolute-time stamps
  var ENEMY_SKIP_KEYS = { linkedPylon: true, healBeamTarget: true, _shatterIcd: true };

  function reviveEntity(Ctor, data) {
    return Object.assign(Object.create(Ctor.prototype), data);
  }

  Game.prototype._captureFloorState = function () {
    var self = this;
    var m = this.map;
    var p = this.player;
    var fs = {
      floor: m.floor,
      tiles: m.tiles,
      tileHp: m.tileHp,
      tileMaxHp: m.tileMaxHp,
      plan: m.plan,
      soft: m.soft.map(function (q) { return q.x + '_' + q.y; }),
      crushed: m.soft.filter(function (q) { return q.broken; }).map(function (q) { return q.x + '_' + q.y; }),
      explored: m.explored.map(function (row) { return row.map(function (v) { return v ? 1 : 0; }).join(''); }),
      eagleOverridePos: m.eagleOverridePos,
      exitTile: m.exitTile,
      scalars: {},
      player: {},
      turrets: this.turrets.filter(function (t) { return !t.body; }), // converted elites live 8 s
      coilWalls: this.coilWalls,
      fires: this.fires,
      spills: this.spills,
      bossUid: this.activeBoss ? this.activeBoss.uid : null,
      bossPylonUid: (this.activeBoss && this.activeBoss.linkedPylon) ? this.activeBoss.linkedPylon.uid : null
    };
    FLOOR_SCALARS.forEach(function (k) { fs.scalars[k] = self[k]; });
    FLOOR_LISTS.forEach(function (k) { fs[k] = self[k]; });
    FLOOR_PLAYER_KEYS.forEach(function (k) { fs.player[k] = p[k]; });
    fs.enemies = this.enemies.filter(function (e) { return e && e.hp > 0; }).map(function (e) {
      var o = {};
      for (var k in e) {
        if (Object.prototype.hasOwnProperty.call(e, k) && !ENEMY_SKIP_KEYS[k]) o[k] = e[k];
      }
      return o;
    });
    if (this.activeEvent) {
      fs.activeEvent = Object.assign({}, this.activeEvent, { entity: null });
      fs.eventEntityUid = this.activeEvent.entity ? this.activeEvent.entity.uid : null;
    }
    return fs;
  };

  Game.prototype._isFloorStateValid = function (fs, floorNum) {
    if (!fs || fs.floor !== floorNum || !fs.scalars || !fs.player || !(fs.player.hp > 0)) return false;
    var rows = IS.MAP_ROWS, cols = IS.MAP_COLS;
    var gridsOk = [fs.tiles, fs.tileHp, fs.tileMaxHp, fs.explored].every(function (grid) {
      return Array.isArray(grid) && grid.length === rows && grid.every(function (row) { return row && row.length === cols; });
    });
    return gridsOk && FLOOR_LISTS.concat(['enemies', 'turrets']).every(function (k) {
      return Array.isArray(fs[k]) && fs[k].every(function (o) { return o && typeof o === 'object'; });
    });
  };

  // Floors saved before the ids of two bosses and three bonuses changed. The boss is known by
  // its name ("Химера: ..." in the Abyss), its second kit by the map.
  var OLD_BONUSES = { clock: 'frost_seal', grenade: 'censer', helmet: 'reliquary' };
  function renewFloorIds(fs, theme) {
    fs.enemies.forEach(function (e) {
      if (e.tier !== 'boss') return;
      if (!IS.BOSSES[e.typeId]) {
        var name = String(e.name || '').split(': ').pop();
        e.typeId = Object.keys(IS.BOSSES).find(function (id) { return IS.BOSSES[id].name === name; }) || theme.bossId;
      }
      if (e.chimeraBossId && !IS.BOSSES[e.chimeraBossId]) e.chimeraBossId = theme.chimeraBossId || null;
    });
    fs.lootDrops.forEach(function (d) {
      if (OLD_BONUSES[d.kind]) d.kind = OLD_BONUSES[d.kind];
      if (d.kind === 'item') IS.Loot.renew(d.data);
    });
    fs.shopItems.forEach(IS.Loot.renew);
  }

  Game.prototype._restoreFloorState = function (fs, portalOpen) {
    var self = this;
    var m = this.map;
    renewFloorIds(fs, m.theme);
    // Older saves have an anvil on the map: now it is plain floor
    m.tiles = fs.tiles.map(function (row) { return row.map(function (t) { return t === T.ANVIL ? T.FLOOR : t; }); });
    // A floor saved before the place had its landmarks stays without them
    m.landmarks = m.landmarks.filter(function (l) {
      for (var r = l.r0; r <= l.r1; r++) for (var c = l.c0; c <= l.c1; c++) if (m.inLandmark(l, c, r) && m.tiles[r][c] !== T.STEEL) return false;
      return true;
    });
    // Another plan than today's: what was painted for today's does not fit it. Of old saves only the block of ice and the anvil are known
    if (fs.plan !== m.plan) m.decks = m.laid = m.soft = m.holes = [];
    if (fs.plan !== m.plan) m.landmarks = m.landmarks.filter(function (l) { return !l.walk; });
    m.lightUp();
    if (fs.soft) m.soft = m.soft.filter(function (q) { return fs.soft.indexOf(q.x + '_' + q.y) >= 0; }); // some have given way to a fort
    m.soft.forEach(function (q) { q.broken = (fs.crushed || []).indexOf(q.x + '_' + q.y) >= 0; });
    m.tileHp = fs.tileHp;
    m.tileMaxHp = fs.tileMaxHp;
    m.explored = fs.explored.map(function (row) { return row.split('').map(function (v) { return v === '1'; }); });
    m.eagleOverridePos = fs.eagleOverridePos || null;
    m.exitTile = fs.exitTile || null;
    m.portalOpen = portalOpen;
    m.minimapDirty = true;

    FLOOR_SCALARS.forEach(function (k) { if (fs.scalars[k] !== undefined) self[k] = fs.scalars[k]; });
    FLOOR_LISTS.forEach(function (k) { self[k] = fs[k]; });
    this.altars = fs.altars.map(function (o) {
      var al = reviveEntity(IS.DarkAltar, o);
      al.roleMeta = al.role === 'hq' ? IS.HQ_ROLE : IS.ALTAR_ROLES[al.role] || al.roleMeta; // the save carries older words
      return al;
    });
    this.altarsTotal = Math.max(this.altarsTotal, this.altars.length); // an older save has no total
    this.chests = fs.chests.map(function (o) { return reviveEntity(IS.TreasureChest, o); });
    this.lootDrops = fs.lootDrops.map(function (o) { return reviveEntity(IS.LootDrop, o); });
    this.coilWalls = Array.isArray(fs.coilWalls) ? fs.coilWalls : [];
    this.fires = Array.isArray(fs.fires) ? fs.fires : [];
    this.spills = Array.isArray(fs.spills) ? fs.spills : [];
    this.turrets = fs.turrets.map(function (o) { return reviveEntity(IS.SentryTurret, o); });
    // Floor already cleared: keep the open Portal peaceful, but do not let a player
    // shake off the enemies of a running cursed chest trial by leaving and coming back
    var trial = fs.activeEvent && fs.activeEvent.kind === 'cursed_chest' && fs.activeEvent.activated;
    this.enemies = portalOpen && !trial ? [] : fs.enemies.map(function (o) { return reviveEntity(IS.EnemyTank, o); });
    this.enemies.forEach(function (e) { e.tellName(); });
    this.walls = this.enemies.filter(function (e) { return e.typeId === 'shieldbearer' && e.strikeOn && e.wing; });
    if (portalOpen) {
      this.siegeTriggered = true;
      this.portalGraceTimer = 1.5;
    }

    var byUid = function (list, uid) {
      return (uid !== null && uid !== undefined && list.find(function (o) { return o.uid === uid; })) || null;
    };
    this.activeBoss = byUid(this.enemies, fs.bossUid);
    if (this.activeBoss) {
      this.activeBoss.linkedPylon = byUid(this.props, fs.bossPylonUid);
      if (this.activeBoss.teslaWardActive && !this.activeBoss.linkedPylon) this.activeBoss.teslaWardActive = false;
    }
    this.activeEvent = fs.activeEvent || null;
    if (this.activeEvent && this.activeEvent.kind !== 'cursed_chest') {
      this.activeEvent.entity = byUid(this.enemies, fs.eventEntityUid);
      if (!this.activeEvent.entity) this.activeEvent = null;
    }

    var p = this.player;
    FLOOR_PLAYER_KEYS.forEach(function (k) { if (fs.player[k] !== undefined) p[k] = fs.player[k]; });
    p.hp = Math.min(p.stats.maxHp, p.hp);
    p.energy = Math.min(p.stats.maxEnergy, p.energy);
    this.floorSpawnPos = { x: p.x, y: p.y };
    if (IS.Loot && IS.Loot.syncUidCounter) {
      IS.Loot.syncUidCounter(this.shopItems.concat(this.lootDrops.filter(function (d) { return d.kind === 'item'; }).map(function (d) { return d.data; })));
    }
  };

  Game.prototype.saveRun = function () {
    if (!this.player || !this.map || this.player.dead) return;
    try {
      var p = this.player;
      var data = {
        floor: this.map.floor,
        themeId: this.map.theme ? this.map.theme.id : null,
        riftId: this.activeRift ? this.activeRift.id : 'normal',
        floorMode: this.floorMode || 'altars',
        abyssMutations: this.abyssMutations || {},
        activeAscension: this.activeAscension || 0,
        runDifficulty: this.runDifficulty,
        isDailyRun: !!this.isDailyRun,
        fairDaily: !!this.fairDaily,
        isShortRun: !!this.isShortRun,
        touchAim: !!this.touchAim,
        lessons: !!this.lessons,
        runSeed: this.runSeed || null,
        victoryShown: !!this.victoryShown,
        circle: this.circle,
        circleNext: this.circleNext,
        trophyFloor: this.trophyFloor,
        trophyPool: this.trophyPool,
        runGoals: this.runGoals,
        victoryStats: this.victoryStats,
        portalOpen: !!(this.map && this.map.portalOpen),
        eagleHp: this.eagleHp,
        eagleMaxHp: this.eagleMaxHp,
        kills: this.kills,
        bossesKilled: this.bossesKilled,
        goldEarned: this.goldEarned,
        runElapsedSec: this.runElapsedSec || 0,
        campaignGraph: this.campaignGraph || null,
        activeRouteBonus: this.activeRouteBonus || null,
        lootPity: this.lootPity || { noWeaponDrops: 0, slotHistory: [] },
        startStyle: this.startStyle,
        kindsHad: this.kindsHad,
        freshKindFloor: this.freshKindFloor,
        runCrew: this.runCrew,
        rareDone: this.rareDone,
        placesSeen: this.placesSeen,
        player: {
          classId: p.classId,
          level: p.level,
          xp: p.xp,
          xpToNext: p.xpToNext,
          pendingLevelUps: p.pendingLevelUps || 0,
          gold: p.gold,
          treePoints: p.treePoints,
          treeNodes: p.treeNodes,
          talents: p.talents,
          trophies: p.trophies,
          sealed: p.sealed,
          sealBroken: p.sealBroken,
          upgrades: p.upgrades,
          crew: p.crew,
          equipment: p.equipment,
          inventory: p.inventory,
          flaskCharges: p.flaskCharges,
          skillLoadout: p.skillLoadout,
          skillRanks: p.skillRanks,
          unlockedSkills: p.unlockedSkills
        },
        floorState: this._captureFloorState()
      };
      localStorage.setItem(IS.RUN_SAVES[this.runKind()], JSON.stringify(data));
      return true; // only when it is really written
    } catch (e) {}
  };

  // The run is over or given up: what it added to long contracts joins the profile
  Game.prototype.clearSavedRun = function (kind) {
    var own = this.runKind(), k = kind || own;
    IS.Contracts.endRun(this, k === own ? this.runGoals : null, this.getSavedRun(k)); // a raid of another kind waits with its part
    this.saveMeta();
    try { localStorage.removeItem(IS.RUN_SAVES[k]); } catch (e) {}
  };

  Game.prototype.selectAscension = function (lvl) {
    var maxU = (this.meta && this.meta.maxAscensionUnlocked) || 0;
    this.meta.selectedAscension = U.clamp(lvl, 0, maxU);
    this.meta.selectedDifficulty = this.meta.selectedAscension > 0 ? 'ascension' : 'normal';
    this.saveMeta();
  };

  Game.prototype.selectDifficulty = function (id) {
    if (id === 'ascension') {
      if (this.meta.maxAscensionUnlocked >= 1) this.selectAscension(Math.max(1, this.meta.selectedAscension || 0));
      return;
    }
    if (!IS.DIFFICULTIES.some(function (d) { return d.id === id; })) return;
    this.meta.selectedDifficulty = id;
    this.saveMeta();
  };

  // The Ascension step of the next run: 0 on the three named difficulties
  Game.prototype.getSelectedLevel = function () {
    if (this.meta.selectedDifficulty !== 'ascension') return 0;
    return U.clamp(this.meta.selectedAscension || 0, 0, this.meta.maxAscensionUnlocked || 0);
  };

  // "Тяжёлая" or "Вознесение 4"
  Game.prototype.difficultyLabel = function (id, level) {
    return level > 0 ? say('Вознесение {n}', { n: level }) : IS.difficultyRules(id).name;
  };

  Game.prototype._startLoop = function () {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.running = true;
    this.lastFrame = performance.now();
    this._simAccum = 0;
    this.rafId = requestAnimationFrame(this._loop.bind(this));
  };

  Game.prototype.startNewRun = function (opts) {
    var o = opts || {};
    this.clearSavedRun(o.daily ? 'daily' : o.short ? 'short' : 'big');
    this.ui.closeModals();
    this.ui._riftCache = null;
    this.setBuildMode(false);
    this.kills = 0;
    this.bossesKilled = 0;
    this.goldEarned = 0;
    this.powersMet = {}; // powers whose card this run has shown
    this.findDebt = 0;
    this.runElapsedSec = 0;
    this.runCrew = [];
    this.rareDone = {};
    this.placesSeen = [];
    this.ui.clearCrewRecruits();
    this.activeRouteBonus = null;
    this.forgeDiscount = 1.0;
    this.victoryShown = false;
    this.circle = 1;
    this.circleNext = false;
    this.trophyFloor = 0; // the last floor whose trophy was taken or refused
    IS.Contracts.startRun(this);
    IS.Contracts.fact(this, 'bought', false);
    this.victoryStats = null;
    this.crewOrderCd = 0;
    this.driverSurgeTimer = 0;
    this.lootPity = { noWeaponDrops: 0, slotHistory: [] };
    this._chainProcIcd = 0;
    this.activeRift = IS.RIFT_MODIFIERS[0];
    this.floorMode = 'altars';
    this.abyssMutations = {};

    this.isDailyRun = !!o.daily;
    this.isShortRun = !!o.short; // one of shortTanks()
    this.touchAim = false;
    this.fairDaily = this.isDailyRun;
    this.lessons = !this.isDailyRun;
    this.runSystems = [];
    this.activeAscension = this.isDailyRun ? 0 : this.getSelectedLevel();
    this.runDifficulty = this.isDailyRun ? 'normal' : this.meta.selectedDifficulty;
    // Trophies opened by contracts; fixed for the run, so that a reload shows the same cards
    this.trophyPool = this.isDailyRun ? [] : IS.Contracts.openTrophies(this.meta);
    if (this.isDailyRun) {
      this.runSeed = 'DAILY-' + IS.RNG.getDailySeed();
      IS.RNG.setSeed(this.runSeed);
    } else if (o.short) {
      this.runSeed = o.short.seed;
      IS.RNG.setSeed(this.runSeed);
    } else if (o.seed) {
      this.runSeed = String(o.seed);
      IS.RNG.setSeed(this.runSeed);
    } else {
      this.runSeed = 'RUN-' + Math.floor(Math.random() * 999999);
      IS.RNG.setSeed(this.runSeed);
    }

    // Generate deterministic 10-Floor Branching Campaign Map from runSeed!
    this.campaignGraph = this._generateCampaignGraph(this.runSeed);

    // Daily Run locks everyone to the same fair Daily Tank Class (playable even if not yet unlocked!)
    var classIdToUse = o.short ? o.short.classId : this.isDailyRun ? this.getDailyClassId(this.runSeed) : this.meta.selectedClass;
    var cls = IS.TANK_CLASSES.find(function (c) { return c.id === classIdToUse; }) || IS.TANK_CLASSES[0];
    var kit = this.isDailyRun || o.short ? null : IS.Contracts.kitOf(this.meta, cls.id);
    var startStyle = this.startStyle = o.short ? o.short.style : kit ? kit.style : cls.weaponStyle;
    this.kindsHad = [startStyle]; // kinds of cannons found in this run
    this.freshKindFloor = null; // the floor that has given a new kind already
    if (!this.isDailyRun && !o.short && startStyle && this.meta.unlockedWeapons.indexOf(startStyle) === -1) {
      this.meta.unlockedWeapons.push(startStyle);
      this.saveMeta();
    }
    this._resetEagle(cls);

    this.player = new IS.PlayerTank(0, 0, cls.id, kit);
    this.ui.showGameHud();
    if (o.short) this._startShort();
    else this.loadFloor(1, IS.RIFT_MODIFIERS[0], 'altars');
    if (!this.isDailyRun && !o.short) this._takeFromVault();
    this._startLoop();
  };

  // ==================== SHORT RAID (specs/short-raid/) ====================
  // The enemies and the tasks of its floors are met in the big raid first
  Game.prototype.shortOpen = function () {
    return this.meta.runsDone > 0 && this.meta.learnedFloor > IS.SHORT.last;
  };

  // Three ready tanks of three classes, bought or not. The key and what the player has found decide everything about them
  Game.prototype.shortTanks = function (key) {
    var known = this.meta.unlockedWeapons, left = IS.TANK_CLASSES.slice(), seed = 'SHORT-' + key;
    var one = function (list) { return Math.floor(IS.RNG.next() * list.length); };
    return IS.RNG.withSeed(seed, function () {
      return [0, 1, 2].map(function () {
        var cls = left.splice(one(left), 1)[0];
        var guns = cls.nativeStyles.filter(function (st) { return st === cls.weaponStyle || known.indexOf(st) !== -1; });
        return { classId: cls.id, style: guns[one(guns)], seed: seed + '-' + cls.id };
      });
    });
  };

  Game.prototype._startShort = function () {
    var S = IS.SHORT, self = this;
    // Those who join before are in the tank already, so nobody is a prisoner on the first floor
    this.runCrew = this.crewDue(S.first).map(function (man) { return man.id; });
    var row = this.routeRow(S.first), path = row[Math.floor(IS.RNG.at(this.runSeed + '|first') * row.length)];
    this.loadFloor(S.first, IS.RIFT_MODIFIERS[0], path.modeId, null, path.biomeId);
    IS.RNG.withSeed(this.runSeed + '-TANK', function () { self._readyTank(); });
    this._spawnBaseDefenseTowers(); // they shoot as hard as the tank: again, now that it is ready
    this.saveRun();
  };

  // What an ordinary raid gives before its fourth floor: levels, cards, a branch, items and the work of the forge
  Game.prototype._readyTank = function () {
    var S = IS.SHORT, p = this.player, style = this.startStyle, one = function (list) { return list[Math.floor(IS.RNG.next() * list.length)]; };
    while (p.level < S.level) p.levelUp();
    p._checkSkillProgression(null);
    p.newSkillBadge = 0;
    for (; p.pendingLevelUps > 0; p.pendingLevelUps--) p.applyTalent(one(this.ui.levelUpCards()).id, null);

    var road = one(IS.PassiveTree.ROADS), step;
    while (p.treePoints > 0 && (step = IS.PassiveTree.nextStep(p.treeNodes, road))) p.allocateTreeNode(step);

    var best = function (slot, styles) {
      var item, found = null;
      for (var i = 0; i < S.tries; i++) {
        var rarity = IS.Loot.rollRarity(S.first - 1, 20);
        item = IS.Loot.generateItem(S.first, slot, rarity === 'unique' ? 'rare' : rarity, styles, p.classId); // a unique one is found in a fight
        if (!found || IS.Loot.getItemScore(item) > IS.Loot.getItemScore(found)) found = item;
      }
      return found;
    };
    ['hull', 'tracks', 'relic'].forEach(function (slot) { p.equipment[slot] = best(slot); });
    // An ordinary tank has chosen the strongest of all its kinds by now, so this one is not weaker
    var guns = IS.TANK_CLASSES.find(function (c) { return c.id === p.classId; }).nativeStyles;
    p.equipment.cannon = IS.Loot.matchStrength(best('cannon', [style]), best('cannon', guns));

    p.gold = S.gold;
    var cheapest = function () {
      return IS.TANK_UPGRADES.filter(function (u) { return p.upgrades[u.id] < u.maxLevel; })
        .sort(function (a, b) { return p.getUpgradeCost(a.id) - p.getUpgradeCost(b.id); })[0];
    };
    for (var upg = cheapest(); upg && p.getUpgradeCost(upg.id) <= p.gold; upg = cheapest()) {
      p.gold -= p.getUpgradeCost(upg.id);
      p.upgrades[upg.id]++;
    }
    p.recomputeStats(false);
    p.hp = p.stats.maxHp;
    p.energy = p.stats.maxEnergy;
    p.flaskCharges = p.maxFlaskCharges;
  };

  // The number the player sees
  Game.prototype.shownFloor = function (floor, short) {
    return short ? floor - IS.SHORT.first + 1 : floor;
  };

  // Its last boss has fallen. Of the profile only the Glory grows
  Game.prototype._shortWon = function () {
    var S = IS.SHORT, self = this;
    this.victoryShown = true;
    var glory = this._victoryGlory(S.win);
    this.meta.glory += glory;
    this.saveMeta();
    this.victoryStats = { short: true, floor: this.map.floor, trophies: this.player.trophies.slice(), timeSec: this.runElapsedSec, gloryEarned: glory };
    this.saveRun(); // the tab may be closed before the results are open
    this.afterSlow(function () { self.ui.openVictoryModal(self.victoryStats); });
  };

  // share: of the reward for the whole way; bosses and enemies count by themselves
  Game.prototype._victoryGlory = function (share) {
    return Math.round((220 * share + this.bossesKilled * 26 + Math.floor(this.kills * 0.45)) * IS.gloryMult(this.runDifficulty, this.activeAscension));
  };

  // The fight is over and nothing goes on in it
  Game.prototype.stopRun = function () {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    if (IS.Sound && IS.Sound.setMusicState) IS.Sound.setMusicState('explore', true);
  };

  Game.prototype.resumeSavedRun = function (kind) {
    var k = kind || this.runKind(), saved = this.getSavedRun(k);
    if (!saved || !saved.player) {
      if (k === 'short') this.ui.showTitleScreen('short');
      else this.startNewRun({ daily: k === 'daily' });
      return;
    }
    this.ui.closeModals();
    this.ui._riftCache = null;
    this.setBuildMode(false);
    this.kills = saved.kills || 0;
    this.bossesKilled = saved.bossesKilled || 0;
    this.goldEarned = saved.goldEarned || 0;
    this.activeAscension = saved.activeAscension || 0;
    // Runs from before the difficulties go on by the rules they started with
    this.runDifficulty = saved.runDifficulty || 'easy';
    this.isDailyRun = !!saved.isDailyRun;
    this.isShortRun = !!saved.isShortRun;
    this.touchAim = !!saved.touchAim;
    // A Daily Run from before the equal conditions goes on by the rules it started with
    this.fairDaily = this.isDailyRun && !!saved.fairDaily;
    this.lessons = !!saved.lessons; // a run from before the learning plan stays full
    this.runSystems = [];
    this.runSeed = saved.runSeed || null;
    this.runElapsedSec = saved.runElapsedSec || 0;
    this.campaignGraph = saved.campaignGraph || this._generateCampaignGraph(this.runSeed || 'RESUME');
    this.activeRouteBonus = saved.activeRouteBonus || null;
    this.victoryShown = !!saved.victoryShown;
    this.circle = saved.circle || 1;
    this.circleNext = !!saved.circleNext;
    this.trophyFloor = saved.trophyFloor || 0;
    this.trophyPool = Array.isArray(saved.trophyPool) ? saved.trophyPool : [];
    IS.Contracts.resumeRun(this, saved.runGoals);
    this.victoryStats = saved.victoryStats || null;
    this.lootPity = saved.lootPity || { noWeaponDrops: 0, slotHistory: [] };
    // A run from before the own cannons: the usual one of the tank
    this.startStyle = saved.startStyle || (IS.TANK_CLASSES.find(function (c) { return c.id === saved.player.classId; }) || IS.TANK_CLASSES[0]).weaponStyle;
    this.kindsHad = Array.isArray(saved.kindsHad) ? saved.kindsHad : [this.startStyle];
    this.freshKindFloor = saved.freshKindFloor || null;
    this._chainProcIcd = 0;
    this.eagleMaxHp = saved.eagleMaxHp || 800;
    this.eagleHp = saved.eagleHp !== undefined ? saved.eagleHp : this.eagleMaxHp;

    // Runs saved before the crew joined in every run: keep the crew the profile had
    this.runCrew = (Array.isArray(saved.runCrew) ? saved.runCrew : (this.meta.unlockedCrew || [])).slice();
    this.rareDone = saved.rareDone || {};
    this.placesSeen = Array.isArray(saved.placesSeen) ? saved.placesSeen : []; // an older save begins with its floor
    this.ui.clearCrewRecruits();

    var sp = saved.player;
    var p = new IS.PlayerTank(0, 0, sp.classId || 'paladin');
    p.level = sp.level || 1;
    p.xp = sp.xp || 0;
    p.xpToNext = sp.xpToNext || 100;
    p.pendingLevelUps = sp.pendingLevelUps || 0;
    p.gold = sp.gold !== undefined ? sp.gold : 35;
    p.treePoints = sp.treePoints || 0;
    p.treeNodes = sp.treeNodes || { origin: true };
    p.talents = sp.talents || {};
    p.trophies = (Array.isArray(sp.trophies) ? sp.trophies : []).filter(IS.trophy);
    p.sealed = sp.sealed || 0;
    p.sealBroken = !!sp.sealBroken;
    p.upgrades = sp.upgrades || p.upgrades;
    p.crew = sp.crew || p.crew;
    if (sp.equipment) {
      p.equipment = sp.equipment;
      if (IS.Loot && IS.Loot.syncUidCounter) IS.Loot.syncUidCounter(Object.values(p.equipment));
    }
    if (Array.isArray(sp.inventory)) {
      p.inventory = sp.inventory;
      if (IS.Loot && IS.Loot.syncUidCounter) IS.Loot.syncUidCounter(p.inventory);
    }
    if (Array.isArray(sp.skillLoadout) && sp.skillLoadout.length === 4) p.skillLoadout = sp.skillLoadout;
    if (sp.skillRanks) p.skillRanks = Object.assign(p.skillRanks, sp.skillRanks);
    // As saved: with another starting kit the usual first skill of the tank is not open
    if (sp.unlockedSkills) p.unlockedSkills = Object.assign({}, sp.unlockedSkills);
    p.recomputeStats(false);
    p.hp = p.stats.maxHp;
    p.energy = p.stats.maxEnergy;
    p.flaskCharges = sp.flaskCharges !== undefined ? Math.min(sp.flaskCharges, p.maxFlaskCharges) : p.maxFlaskCharges;
    this.player = p;

    var rift = IS.RIFT_MODIFIERS.find(function (r) { return r.id === saved.riftId; }) || IS.RIFT_MODIFIERS[0];
    this.abyssMutations = saved.abyssMutations || {};
    this.ui.showGameHud();
    this.loadFloor(saved.floor || 1, rift, saved.floorMode || 'altars', null, saved.themeId || null, {
      isResume: true,
      portalOpen: !!saved.portalOpen,
      floorState: saved.floorState
    });
    this._startLoop();
    if (this.victoryStats) this.ui.openVictoryModal(this.victoryStats);
    else if (p.pendingLevelUps > 0) this.ui.openLevelUpModal();
  };

  Game.prototype.loadFloor = function (floorNum, riftModifier, floorMode, newMutationId, forcedThemeId, opts) {
    this._clearMoments();
    this.startHold = true;
    this.ui.clearBanners(); // news of the floor before
    IS.Sprites.dropLarge();
    this.pace.n = this.pace.late = 0;
    this.pace.rest = PACE_REST;
    var loadOpts = opts || {};
    var isResume = !!loadOpts.isResume;
    if (!isResume) {
      ['eagleHit', 'altarFell', 'burned'].forEach(function (name) { IS.Contracts.fact(this, name, false); }, this);
      if (this.player) this._countSeal();
    }
    if (this.player) this.player.smoke = null;
    this.activeRouteBonus = loadOpts.routeBonusId || (isResume ? this.activeRouteBonus : null);
    this.forgeDiscount = (this.activeRouteBonus === 'forge') ? 0.70 : 1.0;
    this.activeRift = riftModifier || IS.RIFT_MODIFIERS[0];
    this.floorMode = floorMode || 'altars';
    if (!isResume) this.victoryStats = null;
    if (newMutationId) {
      this.abyssMutations[newMutationId] = true;
    }
    this.setBuildMode(false);
    this.lessonHint = null;
    this.ui.showLessonHint('');
    IS.Lessons.reach(this, floorNum);
    this.prisoner = this.cage = this.hq = this.lava = null;
    this.freedCard = false;
    if (this.floorMode === 'rescue') {
      var was = isResume && loadOpts.floorState && loadOpts.floorState.scalars, who = this.joinsOn(floorNum);
      if (was) this.prisoner = was.prisoner || null;
      else if (who && !loadOpts.portalOpen) this.prisoner = who.id;
      else if (!isResume) this.floorMode = 'altars'; // nobody to free
    }
    if (!isResume && IS.RARE_TASKS[this.floorMode]) this.rareDone[this.floorMode] = true;
    if (this.player) {
      var power = IS.powerLevel(floorNum, this.circle);
      this.player.inventory.concat(Object.values(this.player.equipment)).forEach(function (it) { IS.Loot.refitItem(it, power); });
      this.player.recomputeStats(true);
    }
    // Re-seed deterministically per floor when runSeed is set (Daily Run consistency!)
    if (this.runSeed) IS.RNG.setSeed(this.runSeed + '-F' + floorNum);
    this.map = new IS.DungeonMap(floorNum, forcedThemeId);
    if (IS.LATE_PLACES.indexOf(this.map.theme) !== -1) this.map.theme = this.placeOf(this.map.theme.id);
    IS.Sound.place = this.map.theme;
    IS.Sound.ear = this.player;
    IS.Sound.view = this;
    if (this.placesSeen.indexOf(this.map.theme.id) === -1) {
      this.placesSeen.push(this.map.theme.id);
      if (this.map.theme.home) this.placesSeen.push(this.map.theme.home);
    }
    // The pictures of this place, and of those the paths lead to: a floor earlier
    IS.Sprites.place(this.map.theme.layout);
    if (floorNum + 1 < (IS.CAMPAIGN_FLOORS || 10) && !(this.isShortRun && floorNum === IS.SHORT.last)) this.placesTo(floorNum + 1).forEach(function (id) { IS.Sprites.place(IS.place(id).layout); });
    this._checkSystemUnlocks(floorNum === 1 || isResume);
    this._checkCrewUnlocks(floorNum === 1 || isResume);
    var rm = (this.activeRift && this.activeRift.mods) || {};
    // Rule-Bending Rift: BREAKOUT starts you at the northern Portal surrounded by elites!
    var behind = rm.breakout && this.floorMode !== 'run';
    // Two tiles below the portal: farther the map may hold a pool or a wall
    var spawn = behind ? { x: this.map.getPortalWorldPos().x, y: this.map.getPortalWorldPos().y + TS * 2 } : this.map.getPlayerSpawn();
    this.player.x = spawn.x;
    this.player.y = spawn.y;
    this.player.hullAngle = behind ? Math.PI / 2 : -Math.PI / 2;
    this.player.turretAngle = this.player.hullAngle;

    // Scale Sanctuary fortification with deeper floors + permanent Base Walls upgrades (never re-grant on resume!)
    var eagle = this._eagleOnFloor(floorNum);
    this.eagleMaxHp = eagle.max;
    this.eagleHp = isResume ? Math.min(eagle.max, Math.max(1, this.eagleHp)) : eagle.hp;
    var wallsLvl = this.getBaseUpgradeLevel('walls');
    if (wallsLvl > 0) {
      for (var wc = 0; wc < this.map.eagleWallCoords.length; wc++) {
        var wp = this.map.eagleWallCoords[wc];
        var whp = 6 + wallsLvl * 2;
        this.map.tileHp[wp.r][wp.c] = whp;
        this.map.tileMaxHp[wp.r][wp.c] = whp;
      }
    }
    var vaultLvl = this.getBaseUpgradeLevel('vault');
    if (vaultLvl > 0 && !isResume) {
      this.player.gold += vaultLvl * 35;
    }

    this.enemies = [];
    this.altars = [];
    this.altarsTotal = 0;
    this.chests = [];
    this.projectiles = [];
    this.drills = []; // ice drills stuck in enemies
    this.pins = []; // enemies on a harpoon
    this.fires = []; // burning places of fire pots
    this.spills = []; // burning ground and poison of a boss
    this.walls = []; // shield bearers whose wings are out
    this.spillTick = 0;
    this.fireJumps = []; // flames on their way from one enemy to another
    this.suiteTrail = [[], []]; // the way of the tank, for each turret that follows
    this.suiteTimer = this.mateTimer = 0; // until a broken one is built again: the first and the second
    this.wires = []; // current between the tank and its turrets
    this.wireTimer = 0;
    this.fireSeq = 0;
    this.fireWave = null; // a ring of fire that goes over the field
    this.waveCd = 0;
    this.scorchAt = 0;
    if (this.player) {
      this.player.cover = null;
      this.player.charge = this.player.driveTime = 0;
      this.player.armFrom = null;
      this.player.beam = null;
    }
    this.wayWorked = false; // the hint about the tank comes when its own way is at work
    this.mortars = [];
    this.mines = [];
    this.turrets = [];
    this.puddles = [];
    this.coilWalls = [];
    this.coilTimer = 0;
    this.lootDrops = [];
    this.particles = [];
    this.shockRings = [];
    this.blasts = [];
    this.casings = [];
    this.floatingTexts = [];
    this.lightningArcs = [];
    this.beamFlashes = [];
    this.decals = [];
    this.props = [];
    this.forgeZones = [];
    this.hotWarnings = [];
    this.hotTiles = [];
    this.activeEvent = null;
    this.eventSpawnTimer = U.rand(22, 34);
    this.cataclysmTimer = floorNum >= 2 ? 16 : 999;
    this.evoStormTimer = 0.4;
    this.evoMeteorTimer = 2.4;
    this.bossBonusUniques = 0;
    this.smugglerBuys = 0; // chests bought in the forge on this floor
    this.shopTurns = 0; // times the goods were changed there
    this.siegeWave = 0;
    this.siegePrepTimer = 0;
    this.rewardWait = 0;
    this.rewardMark = '';
    if (isResume) this.findDebt = 0; // the snapshot below brings it back; a new floor keeps the debt
    this.promises = 0;
    this.emptyTimer = 0;
    this.emptyGroups = 0;
    this.escortProgress = 0;
    this.escortAmbushStep = 0;
    this.huntTargetsTotal = 0;
    this.huntTargetsKilled = 0;
    this.huntEnrageTimer = 22;
    this.activeBoss = null;
    this.siegeTriggered = false;
    this.wonder = null;
    this.bossEclipseTimer = 0;
    this.portalGraceTimer = 0;
    this.floorGraceTimer = rm.breakout ? 0.9 : 2.4;
    this.floorSpawnPos = { x: this.player.x, y: this.player.y };
    this.freezeTimer = 0;
    this.flowTimer = 0;
    this.eagleFlowTimer = 0;
    this.patrolTimer = IS.EAGLE_RULES.first;
    this.raid = this.raidWarning = null;
    this.raidNo = 0;
    this.came = {}; // how many have come from where on this floor, see _fairFoe
    this.breaches = [];
    this.eagleSaid = -99; // when the player was told about danger to the Eagle
    this.siegeDoor = null; // where the next wave comes from
    this.barricades = []; // on the road of the convoy
    this.huntNext = IS.TASKS.hunt.first; // seconds until the next titan goes hunting
    this.eagleMended = 0; // what auras gave him on this floor, a share of his HP
    this.eagleLost = 0; // what he lost on this floor, a share of his HP
    this._eagleDmgWindow = [];

    var restoreFloor = isResume && this._isFloorStateValid(loadOpts.floorState, floorNum);
    if (restoreFloor) {
      this._restoreFloorState(loadOpts.floorState, !!loadOpts.portalOpen);
    } else if (loadOpts.portalOpen) {
      // Save without a floor snapshot (older version): floor was already cleared before closing the tab — preserve open Portal with zero boss re-farming!
      this.map.portalOpen = true;
      this.siegeTriggered = true;
      this.portalGraceTimer = 1.5;
    } else {
      // Own seed: first-time crew/system unlock effects above also draw from IS.RNG and would shift every spawn
      if (this.runSeed) IS.RNG.setSeed(this.runSeed + '-F' + floorNum + '-SPAWN');
      this._populateDungeon(floorNum);
      this.altarsTotal = this.altars.length;
      this._initFloorMode(floorNum);
      this._spawnInteractiveProps(floorNum);
      if (!isResume && this.activeRouteBonus) {
        this._applyRouteNodeBonus(this.activeRouteBonus);
      }
    }
    if (!restoreFloor) this._spawnBaseDefenseTowers();
    this._checkWeaponUnlocks();
    if (this.runSeed) IS.RNG.setSeed(this.runSeed + '-F' + floorNum + '-SHOP');
    if (!restoreFloor) this.refreshShopItems();
    var ep = this.map.getEagleWorldPos();
    this.eagleFlow = this.map.buildFlowField(ep.x, ep.y, true);
    this.playerFlow = this.map.buildFlowField(this.player.x, this.player.y, true);

    this._cameraHome();

    this.saveRun();
    this.ui.goalCardDue = true;
    this.calm = calmScreen();
    this.goalViewDue = !isResume && !this.calm;
    this.ui.updateHud(true);
    if (!isResume && this.player) IS.Contracts.note(this, 'floor', { tank: this.player.classId, floor: floorNum });
  };

  // The Eagle at the start of a new floor: he grows stronger and keeps his wounds, as the tank does.
  // Nothing is repaired for free (specs/round-end)
  Game.prototype._eagleOnFloor = function (floorNum) {
    var classId = this.player && this.player.classId;
    var cls = IS.TANK_CLASSES.find(function (c) { return c.id === classId; }) || IS.TANK_CLASSES[0];
    var whole = 800 + ((cls.bonuses && cls.bonuses.eagleMaxHp) || 0) + this.getBaseUpgradeLevel('walls') * 150 +
      Math.max(0, (IS.powerLevel(floorNum, this.circle) - 1) * 100);
    if (this.activeAscension >= 6) whole = Math.round(whole * 0.80);
    var max = Math.max(this.eagleMaxHp, whole);
    // The wounds grow with him: the same share of his HP is missing
    return { max: max, hp: Math.max(1, Math.round(max * this.eagleHp / this.eagleMaxHp)) };
  };

  Game.prototype._resetEagle = function (cls) {
    var hp = 800 + ((cls.bonuses && cls.bonuses.eagleMaxHp) || 0) + this.getBaseUpgradeLevel('walls') * 150;
    if (this.activeAscension >= 6) hp = Math.round(hp * 0.80);
    this.eagleMaxHp = hp;
    this.eagleHp = hp;
  };

  // "Этаж 3", from the second circle on "Круг 2 · Этаж 3"
  Game.prototype.floorLabel = function (floor, circle, short) {
    return (circle > 1 ? say('Круг {n}', { n: circle }) + ' · ' : '') + say('Этаж {n}', { n: this.shownFloor(floor, short) });
  };

  Game.prototype.getPowerLevel = function () {
    return IS.powerLevel(this.map ? this.map.floor : 1, this.circle);
  };

  // The choice on the victory screen: where the portal of floor 10 leads
  Game.prototype.chooseAfterVictory = function (newCircle) {
    this.circleNext = !!(newCircle && this.victoryStats && this.victoryStats.canCircle);
    this.victoryStats = null;
    this.saveRun();
  };

  Game.prototype.enterPortal = function () {
    if (this.circleNext) this.startNewCircle();
    else if (this.getTrophyOffer().length) this.ui.openTrophyModal();
    else this.ui.openForge();
  };

  // ==================== BOSS TROPHIES ====================
  // Whose trophy a floor gives. In the Abyss it is the second boss inside the chimera.
  Game.prototype.trophyBossId = function (floor, themeBossId) {
    var last = IS.CAMPAIGN_FLOORS || 10;
    if (floor === last) return 'iron_lord';
    return floor > last ? IS.chimeraBossId(floor) : themeBossId;
  };

  // The boss's own trophy, if a floor gives one that the player does not have yet
  Game.prototype.ownTrophyOf = function (floor, themeBossId) {
    if (this.isShortRun && floor === IS.SHORT.last) return null; // the raid is over before it is given
    if (floor < IS.TROPHY_FLOOR || !IS.Lessons.open(this, 'trophies')) return null;
    var bossId = this.trophyBossId(floor, themeBossId), p = this.player;
    return IS.TROPHIES.find(function (t) { return t.boss === bossId && t.notFor !== p.classId && !p.hasTrophy(t.id); }) || null;
  };

  // Up to three trophies for the boss of this floor. Computed from the seed, the floor and the
  // taken trophies: a reload shows the same cards, and a Daily Run is equal for everyone.
  Game.prototype.getTrophyOffer = function () {
    var p = this.player, floor = this.map.floor;
    if (floor < IS.TROPHY_FLOOR || this.trophyFloor === floor || !IS.Lessons.open(this, 'trophies')) return [];
    var key = (this.runSeed || 'RESUME') + '|trophy|';
    var pool = this.trophyPool || [];
    var order = IS.TROPHIES.filter(function (t) { return !t.boss && t.notFor !== p.classId && (!t.contract || pool.indexOf(t.id) !== -1); }).map(function (t) {
      return { t: t, at: IS.RNG.at(key + t.id) };
    }).sort(function (a, b) { return a.at - b.at; });
    var own = this.ownTrophyOf(floor, this.map.theme.bossId);
    var offer = own ? [own] : [];
    // Every floor goes on along one order of the run, so cards repeat as late as possible
    for (var i = 0; i < order.length && offer.length < 3; i++) {
      var t = order[((floor - IS.TROPHY_FLOOR) * 2 + i) % order.length].t;
      if (!p.hasTrophy(t.id)) offer.push(t);
    }
    return offer;
  };

  Game.prototype.trophyRefusalGold = function () {
    return 100 * this.getPowerLevel();
  };

  // id null: the player refuses and takes the gold
  Game.prototype.closeTrophyOffer = function (id) {
    var p = this.player, offer = this.getTrophyOffer();
    if (!offer.length || (id && !offer.some(function (t) { return t.id === id; }))) return false;
    if (id) {
      p.trophies.push(id);
      p.recomputeStats(true);
    } else {
      p.gold += this.trophyRefusalGold();
      this.goldEarned += this.trophyRefusalGold();
      IS.Contracts.note(this, 'refuse');
    }
    this.trophyFloor = this.map.floor;
    this.saveRun();
    return true;
  };

  // The next Ascension step from floor 1 with the same tank: gear, bag, crew, level, talents
  // and tank upgrades stay; gold, trophies, buildings, the route and the counters start afresh.
  Game.prototype.startNewCircle = function () {
    var p = this.player;
    if (!p || p.dead || this.isDailyRun || !this.circleNext) return false;
    this.ui.closeModals();
    this.ui._riftCache = null;
    this.circle += 1;
    this.circleNext = false;
    this.rareDone = {};
    this.placesSeen = [];
    this.victoryStats = null;
    this.victoryShown = false;
    this.activeAscension = Math.min(IS.ASCENSION_LEVELS.length - 1, this.activeAscension + 1);
    this.runDifficulty = 'ascension';
    this.kills = 0;
    this.bossesKilled = 0;
    this.goldEarned = 0;
    this.runElapsedSec = 0;
    this.abyssMutations = {};
    this.runSeed = 'RUN-' + Math.floor(Math.random() * 999999);
    IS.RNG.setSeed(this.runSeed);
    this.campaignGraph = this._generateCampaignGraph(this.runSeed);
    this._resetEagle(IS.TANK_CLASSES.find(function (c) { return c.id === p.classId; }) || IS.TANK_CLASSES[0]);
    p.gold = new IS.PlayerTank(0, 0, p.classId).gold;
    p.trophies = [];
    p.flywheel = 0;
    p.clockTimer = 0;
    p.surge = false;
    p.notches = p.sealed = 0;
    this.trophyFloor = 0;
    this.trophyPool = IS.Contracts.openTrophies(this.meta);
    p.recomputeStats(false);
    p.hp = p.stats.maxHp;
    p.energy = p.stats.maxEnergy;
    p.flaskCharges = p.maxFlaskCharges;
    this.loadFloor(1, IS.RIFT_MODIFIERS[0], 'altars');
    this.ui.showBanner(say('Новый круг: {name}', { name: this.difficultyLabel(this.runDifficulty, this.activeAscension) }), 'unique');
    return true;
  };

  // The forge raises an item of the last circle to the strength of the current floor
  Game.prototype.getRaisePrice = function (item) {
    if (this.circle < 2 || !item || item.full || item.isStarter || item.level >= this.getPowerLevel()) return 0;
    var mult = { common: 0.5, magic: 0.7, rare: 1, unique: 1.4, mythic: 1.8 }[item.rarity] || 1;
    return Math.round(IS.CIRCLE.raisePrice * this.getPowerLevel() * mult * this.getForgePrices().mult);
  };

  Game.prototype.forgeRaiseItem = function (slot) {
    var p = this.player, item = p.equipment[slot], price = this.getRaisePrice(item);
    if (!price || p.gold < price) return false;
    p.gold -= price;
    this._bought();
    IS.Loot.scaleItem(item, item, this.getPowerLevel());
    p.recomputeStats(true);
    IS.Sound.playLevelUp();
    this.saveRun();
    return true;
  };

  Game.prototype.getDailyClassId = function (seed) {
    var s = String(seed || ('DAILY-' + IS.RNG.getDailySeed()));
    var h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    var classes = IS.TANK_CLASSES || [{ id: 'paladin' }];
    return classes[h % classes.length].id;
  };

  Game.prototype._generateCampaignGraph = function (seed) {
    IS.RNG.setSeed(String(seed || 'CAMPAIGN') + '-ROUTE');
    var finalFloor = IS.CAMPAIGN_FLOORS || 10;
    var graph = {};
    var nonStartBiomes = IS.FLOOR_THEMES.filter(function (t) { return t.id !== 'catacombs'; });
    var modes = ['altars', 'siege', 'escort', 'forges', 'hunt'];
    var specials = IS.RIFT_MODIFIERS.slice(1);
    var draw = function (pool) { return pool.splice(Math.floor(IS.RNG.next() * pool.length), 1)[0]; };

    for (var fl = 2; fl < finalFloor; fl++) {
      var bPool = nonStartBiomes.slice();
      var mPool = modes.slice();
      var rPool = specials.slice(), gifts = IS.ROUTE_BONUSES.slice();
      // The first path has no rule, the harder rule is on the last one; three different rewards, the dearer for the harder path
      var rules = [IS.RIFT_MODIFIERS[0]].concat([draw(rPool), draw(rPool)].sort(function (a, b) { return a.weight - b.weight; }));
      draw(gifts);
      gifts.sort(function (a, b) { return a.worth - b.worth; });
      var row = [];
      for (var c = 0; c < 3; c++) {
        var bIdx = Math.floor(IS.RNG.next() * bPool.length);
        var biome = bPool.splice(bIdx, 1)[0] || IS.FLOOR_THEMES[(fl + c) % IS.FLOOR_THEMES.length];
        var mIdx = Math.floor(IS.RNG.next() * mPool.length);
        var modeId = mPool.splice(mIdx, 1)[0] || 'altars';
        row.push({
          floor: fl,
          col: c,
          biomeId: biome.id,
          modeId: modeId,
          riftId: rules[c].id,
          bonusId: gifts[c].id
        });
      }
      graph[fl] = row;
    }
    graph[finalFloor] = [
      { floor: finalFloor, col: 0, biomeId: 'obsidian_citadel', modeId: 'altars', riftId: 'normal', bonusId: 'camp' },
      { floor: finalFloor, col: 1, biomeId: 'obsidian_citadel', modeId: 'siege',  riftId: specials[0] ? specials[0].id : 'normal', bonusId: 'vault' },
      { floor: finalFloor, col: 2, biomeId: 'obsidian_citadel', modeId: 'hunt',   riftId: specials[1] ? specials[1].id : 'normal', bonusId: 'elite' }
    ];
    return graph;
  };

  Game.prototype._applyRouteNodeBonus = function (bonusId) {
    var p = this.player;
    if (!p || !this.map) return;
    if (bonusId === 'camp') {
      p.hp = p.stats.maxHp;
      p.flaskCharges = Math.min(p.maxFlaskCharges, p.flaskCharges + 1);
      this.eagleHp = Math.min(this.eagleMaxHp, this.eagleHp + 350);
      this.ui.addLog(say('🛡️ Привал: танк починен, Орлу +350 HP, +1 ремкомплект'));
    } else if (bonusId === 'vault') {
      var nRoom = this.map.rooms[0];
      var spot = nRoom && this._findFreeSpotInRoom(nRoom, 0);
      if (spot) this.chests.push(new IS.TreasureChest(spot.x, spot.y, 'golden'));
      this.ui.addLog(say('💎 Тайник: лишний золотой сундук, золото +25%'));
    } else if (bonusId === 'forge') {
      this.map.rebuildEagleWalls(true, [p], this.getBaseUpgradeLevel('walls'));
      this.ui.addLog(say('🔨 Полевая кузница: стены крепче, цены −30%'));
    } else if (bonusId === 'elite') {
      // He is promised on the card of the path: if his room is full, he stands at the nearest free place
      var eRoom = this.map.rooms[1] || this.map.rooms[0];
      var eSpot = eRoom && (this._findFreeSpotInRoom(eRoom, 420) || this._freeSpotAround(eRoom));
      if (eSpot) {
        var guard = new IS.EnemyTank(eSpot.x, eSpot.y, 'heavy', this.map.floor, 'unique', (this.activeRift && this.activeRift.mods) || {}, this.abyssMutations);
        guard.uid = this.entitySeq++;
        guard.tellName('guard');
        guard.guaranteedUniqueDrop = true;
        this.enemies.push(guard);
        this.ui.addLog(say('⚔️ На этаже Хранитель Реликвии. С него выпадет уникальный предмет'));
      }
    }
  };

  Game.prototype.computeDailyScore = function (clearedFinal) {
    var fl = this.map ? this.map.floor : 1;
    var eaglePct = this.eagleMaxHp > 0 ? Math.round((this.eagleHp / this.eagleMaxHp) * 100) : 0;
    var speedBonus = Math.max(0, Math.round(2400 - (this.runElapsedSec || 0) * 2));
    var winBonus = clearedFinal ? 2000 : 0;
    return fl * 1000 + this.bossesKilled * 600 + this.kills * 15 + eaglePct * 5 + speedBonus + winBonus;
  };

  Game.prototype.formatDailyShareText = function (info) {
    var seed = this.runSeed || ('DAILY-' + IS.RNG.getDailySeed());
    var clsDef = IS.TANK_CLASSES.find(function (c) { return c.id === (this.player && this.player.classId); }.bind(this)) || IS.TANK_CLASSES[0];
    var mins = Math.floor((this.runElapsedSec || 0) / 60);
    var secs = Math.floor((this.runElapsedSec || 0) % 60);
    var tStr = mins + ':' + (secs < 10 ? '0' : '') + secs;
    var ePct = this.eagleMaxHp > 0 ? Math.round((this.eagleHp / this.eagleMaxHp) * 100) : 0;
    var tag = info && info.victory ? say('🏆 Победа') : say('Этаж {n}/{all}', { n: info.floor || 1, all: IS.CAMPAIGN_FLOORS || 10 });
    return ['TANKONAUT · ' + seed, clsDef.name, tag, say('Счёт: {n}', { n: info.dailyScore || 0 }), say('Время {time}', { time: tStr }), say('Орёл {n}%', { n: ePct })]
      .concat(this.touchAim ? say('Автоприцел') : []).join(' | ');
  };

  // The day a Daily Run belongs to: it may end after midnight
  Game.prototype.getDailyDate = function () {
    return this.runSeed ? String(this.runSeed).replace('DAILY-', '') : IS.RNG.getDailySeed();
  };

  Game.prototype._recordDailyResult = function (clearedFinal) {
    if (!this.isDailyRun) return null;
    var dKey = this.getDailyDate();
    var score = this.computeDailyScore(clearedFinal);
    var prevRaw = this.meta.dailyBest && this.meta.dailyBest[dKey];
    var prevScore = typeof prevRaw === 'object' && prevRaw ? (prevRaw.score || 0) : (typeof prevRaw === 'number' ? prevRaw * 1000 : 0);
    var delta = score - prevScore;
    if (score >= prevScore) {
      this.meta.dailyBest[dKey] = {
        floor: this.map ? this.map.floor : 1,
        score: score,
        timeSec: Math.round(this.runElapsedSec || 0),
        classId: this.player ? this.player.classId : 'paladin',
        eaglePct: this.eagleMaxHp > 0 ? Math.round((this.eagleHp / this.eagleMaxHp) * 100) : 0
      };
    }
    return { score: score, prevScore: prevScore, delta: delta, isNewBest: score > prevScore };
  };

  var FORGE_ROOMS = [0, 2, 4];

  Game.prototype._populateDungeon = function (floorNum) {
    var rooms = this.map.rooms.slice();
    var isAltarMode = this.floorMode === 'altars';
    var lesson = IS.Lessons.floorRules(this);
    var firstFloor = this.lessons && this.meta.learnedFloor === 1;
    var altarCount = firstFloor ? 2 : (floorNum >= 3 ? 4 : 3);
    var altarRoomIdx = isAltarMode ? [0, 2, 1, 3].slice(0, altarCount) : [];
    var rolesPool = firstFloor ? ['blood', 'wrath'] : ['shield', 'blood', 'wrath', 'abyss'];
    var task = IS.TASKS[this.floorMode] || IS.TASKS.altars;
    var ownRoom = this.floorMode === 'rescue' ? this._placeCage() : (this.floorMode === 'hq' ? this._placeFort() : -1);

    for (var i = 0; i < rooms.length; i++) {
      if (i === ownRoom) continue; // has its own guard
      var rmRoom = rooms[i];
      var rx = rmRoom.cx * TS + TS / 2;
      var ry = rmRoom.cy * TS + TS / 2;
      var rm = (this.activeRift && this.activeRift.mods) || {};

      var aPosIdx = altarRoomIdx.indexOf(i), share = task.crowd;
      if (this.floorMode === 'forges' && FORGE_ROOMS.indexOf(i) !== -1) share = task.guard;
      if (aPosIdx !== -1) {
        this.map.setTile(rmRoom.cx, rmRoom.cy, T.FLOOR);
        var roleId = rolesPool[aPosIdx % rolesPool.length];
        this.altars.push(new IS.DarkAltar(rx, ry, floorNum, roleId, this.circle));
      } else if (IS.RNG.next() < 0.40) {
        this.map.setTile(rmRoom.cx, rmRoom.cy, T.FLOOR);
        this.chests.push(new IS.TreasureChest(rx, ry, IS.RNG.next() < 0.25 ? 'golden' : 'normal'));
        share = Math.max(share, task.guard); // a chest is never left alone
      }

      // Keep the Southern Courtyard room right in front of the Eagle 100% enemy-free at floor start!
      var epStart = this.map.getEagleWorldPos();
      var rmDistToEagle = U.dist(rx, ry, epStart.x, epStart.y);
      if (!rm.breakout && rmDistToEagle < 430) continue;

      // Ascension V adds +35% elite density!
      var diff = IS.difficultyRules(this.runDifficulty);
      var eliteMult = (rm.eliteMult || 1.0) * (this.activeAscension >= 5 ? 1.35 : 1.0);
      var packSize = U.randInt(2 + Math.min(2, Math.floor(floorNum / 2)) + (i < 3 ? 1 : 0), 3 + Math.min(3, floorNum) + (i < 3 ? 1 : 0));
      packSize = Math.round((packSize * IS.ENEMY_DENSITY.packMult * diff.pack + (floorNum - 1) * IS.ENEMY_DENSITY.packPerFloor) * share);
      if (lesson && packSize) packSize = Math.max(1, Math.round(packSize * lesson.pack));
      var pack = [];
      var hasElite = (i <= 2) || IS.RNG.next() < Math.min(0.95, (0.45 + floorNum * 0.1) * eliteMult);
      for (var k = 0; k < packSize; k++) {
        var safeDist = rm.breakout ? 200 : 420;
        var pos = this._findFreeSpotInRoom(rmRoom, safeDist);
        if (!pos) continue;
        var typeId = this._pickEnemyType(floorNum);
        var tier = 'normal';
        if (hasElite && k === 0) {
          tier = IS.RNG.next() < Math.min(0.85, (0.30 + floorNum * 0.08) * eliteMult) ? 'unique' : 'champion';
        } else if ((floorNum >= 3 || eliteMult > 1.5) && k === 1 && IS.RNG.next() < 0.35 * eliteMult) {
          tier = 'champion';
        } else if (diff.elite > 0 && IS.RNG.next() < diff.elite) {
          tier = 'champion';
        }
        tier = IS.Lessons.tierOf(this, tier);
        var en = new IS.EnemyTank(pos.x, pos.y, typeId, floorNum, tier, rm, this.abyssMutations);
        en.uid = this.entitySeq++;
        if (hasElite && k === 0 && tier !== 'normal') this._maybeGiveTrick(en, i);
        if (lesson && tier === 'normal') en.lessonPay = lesson.pay / lesson.pack;
        this.enemies.push(en);
        pack.push(en);
      }
      this._makeSquad(pack);
    }

    var pPos = this.map.getPortalWorldPos();
    this.chests.push(new IS.TreasureChest(pPos.x + TS * 3, pPos.y + TS, 'normal'));
    var extraChests = (this.activeRift && this.activeRift.mods && this.activeRift.mods.extraChests) || 0;
    for (var ecIdx = 0; ecIdx < extraChests; ecIdx++) {
      var cRoom = rooms[ecIdx % rooms.length];
      var cSpot = this._findFreeSpotInRoom(cRoom);
      if (cSpot) this.chests.push(new IS.TreasureChest(cSpot.x, cSpot.y, 'golden'));
    }
  };

  // By the seed, the floor and the room, without a step of the common random sequence
  Game.prototype._maybeGiveTrick = function (en, room) {
    if (IS.powerLevel(this.map.floor, this.circle) < IS.TRICK_POWER || en.isKamikaze) return;
    var key = (this.runSeed || 'RESUME') + '|trick|' + this.map.floor + '|' + room;
    if (IS.RNG.at(key) >= IS.TRICK_CHANCE) return;
    en.giveTrick(IS.ELITE_TRICKS[Math.floor(IS.RNG.at(key + '|which') * IS.ELITE_TRICKS.length)].id);
  };

  Game.prototype._initFloorMode = function (floorNum) {
    var self = this;
    var rooms = this.map.rooms;
    var rm = (this.activeRift && this.activeRift.mods) || {};
    if (this.floorMode === 'rescue') {
      this._guardCage(floorNum, rm);
    } else if (this.floorMode === 'hq') {
      this._armFort(floorNum, rm);
    } else if (this.floorMode === 'run') {
      this._startLava();
    } else if (this.floorMode === 'siege') {
      this.siegeWave = 0;
      this.siegePrepTimer = this.wavePause();
      this.siegeDoor = this._waveDoor();
    } else if (this.floorMode === 'escort') {
      // Clear a convoy highway straight from Eagle to Portal and mount Eagle onto Armored Rail-Cart!
      var ec = this.map.eagleTile.c;
      var er = this.map.eagleTile.r;
      var pr = this.map.portalTile.r;
      for (var r = pr + 2; r <= er; r++) {
        for (var dc = -1; dc <= 1; dc++) {
          var t = this.map.getTile(ec + dc, r);
          if (t === T.BRICK || t === T.STEEL || t === T.LAVA) this.map.setTile(ec + dc, r, T.FLOOR);
        }
      }
      this.escortProgress = 0;
      this.escortAmbushStep = 0;
      this.map.eagleOverridePos = { x: ec * TS + TS / 2, y: er * TS + TS / 2 };
      this._blockRoad();
      this._guardRoad(floorNum, rm);
    } else if (this.floorMode === 'forges') {
      for (var fi = 0; fi < FORGE_ROOMS.length && fi < rooms.length; fi++) {
        var rObj = rooms[FORGE_ROOMS[fi] % rooms.length];
        var fx = rObj.cx * TS + TS / 2;
        var fy = rObj.cy * TS + TS / 2;
        this.map.setTile(rObj.cx, rObj.cy, T.FLOOR);
        this.forgeZones.push({ x: fx, y: fy, radius: 74, progress: 0, captured: false, spawnCd: 1 });
      }
    } else if (this.floorMode === 'hunt') {
      this.huntTargetsTotal = 3;
      this.huntTargetsKilled = 0;
      this.huntEnrageTimer = 22;
      var northRooms = rooms.filter(function (rObj) {
        return rObj.cy <= 17;
      });
      if (northRooms.length === 0) northRooms = rooms.slice(0, 3);
      // Three different kinds, so that each hunts in its own way
      var kinds = ['heavy', 'tesla', 'sniper', 'flamer', 'cryo'].filter(function (id) { return IS.Lessons.open(self, id); });
      var from = U.randInt(0, kinds.length - 1);
      for (var hi = 0; hi < 3; hi++) {
        var hRoom = northRooms[hi % northRooms.length];
        var hSpot = this._findFreeSpotInRoom(hRoom, 420) || { x: hRoom.cx * TS + TS / 2, y: hRoom.cy * TS + TS / 2 };
        var hType = kinds[(from + hi) % kinds.length];
        var titan = new IS.EnemyTank(hSpot.x, hSpot.y, hType, floorNum, 'unique', rm, this.abyssMutations);
        titan.uid = this.entitySeq++;
        titan.tellName('hunt' + (hi + 1));
        titan.isHuntTarget = true;
        titan.maxHp = Math.round(titan.maxHp * 1.45);
        titan.hp = titan.maxHp;
        this.enemies.push(titan);
      }
      // The last of the titans sleeps at the portal until his turn, or until he is hit
      var boss = this._makeBoss(this.map.getPortalWorldPos().x, this.map.getPortalWorldPos().y + TS * 2);
      boss.waits = true;
      this.enemies.push(boss);
    }
  };

  // Two barricades close the road of the convoy: they must be shot
  Game.prototype._blockRoad = function () {
    var m = this.map, rule = IS.TASKS.escort, c = m.eagleTile.c;
    var start = m.eagleTile.r * TS + TS / 2, way = start - ((m.portalTile.r + 3) * TS + TS / 2);
    this.barricades = rule.ambush.map(function (share) {
      var r = Math.floor((start - way * share) / TS) - 2;
      while (m.beltAt(c, r) || m.beltAt(c, r + 1)) r--; // not on a belt, nor with its front over one
      for (var k = -1; k <= 1; k++) {
        m.setTile(c + k, r, T.BRICK);
        m.tileHp[r][c + k] = m.tileMaxHp[r][c + k] = rule.wall;
      }
      return { c: c, r: r, x: c * TS + TS / 2, y: r * TS + TS / 2 };
    });
    m.minimapDirty = true;
    // The crowd of the rooms is already here: nobody stays inside the bricks
    this.enemies.forEach(function (e) {
      if (!this._collidesMap(e.x, e.y, 16, false, false)) return;
      var at = this._findFreeSpotNear(e.x, e.y);
      e.x = at.x;
      e.y = at.y;
    }, this);
  };

  // The barricade right before the convoy
  Game.prototype.roadBlock = function () {
    var at = this.map.getEagleWorldPos(), near = IS.TASKS.escort.block + 6;
    return this.barricades.find(function (b) { return at.y > b.y && at.y - b.y < near; }) || null;
  };

  // One hole, and the whole barricade falls apart
  Game.prototype._updateBarricades = function () {
    var m = this.map, self = this;
    this.barricades = this.barricades.filter(function (b) {
      if ([-1, 0, 1].every(function (k) { return m.getTile(b.c + k, b.r) === T.BRICK; })) return true;
      [-1, 0, 1].forEach(function (k) { if (m.getTile(b.c + k, b.r) === T.BRICK) m.setTile(b.c + k, b.r, T.FLOOR); });
      m.minimapDirty = true;
      self.flowTimer = self.eagleFlowTimer = 0;
      self.spawnParticles(b.x, b.y, '#8a7a68', 28, 190);
      self.spawnBlast(b.x, b.y, 70, 'fire');
      self.dropLoot(b.x, b.y, 'gold', IS.TASKS.escort.gold * self.getPowerLevel());
      IS.Sound.playExplosion(true);
      return false;
    });
  };

  // The crowd of the convoy stands along its road, not in the far rooms
  Game.prototype._guardRoad = function (floorNum, rm) {
    var m = this.map, rule = IS.TASKS.escort, lesson = IS.Lessons.floorRules(this), self = this;
    var x = m.eagleTile.c * TS + TS / 2, start = m.eagleTile.r * TS + TS / 2, way = start - ((m.portalTile.r + 3) * TS + TS / 2);
    var size = Math.round((4 + Math.min(3, floorNum)) * IS.difficultyRules(this.runDifficulty).pack + (floorNum - 1) * IS.ENEMY_DENSITY.packPerFloor);
    if (lesson) size = Math.max(2, Math.round(size * lesson.pack));
    rule.groups.forEach(function (share, group) {
      self._postGuards(size, group % 2 ? 'champion' : 'unique', rm, function () { return { x: x + U.rand(-190, 190), y: start - way * share + U.rand(-75, 75) }; });
    });
  };

  // A pack in the places that spot() gives; the first of it is an elite. Far from the Eagle and from the tank
  Game.prototype._postGuards = function (size, elite, rm, spot) {
    var floorNum = this.map.floor, lesson = IS.Lessons.floorRules(this), eagle = this.map.getEagleWorldPos(), self = this, out = [];
    var south = (this.map.eagleTile.r - 10) * TS; // the courtyard of the Eagle begins here
    for (var i = 0; i < size; i++) {
      var at = null;
      for (var tries = 0; tries < 30 && !at; tries++) {
        var q = spot();
        if (q.y >= south || this._collidesMap(q.x, q.y, 16, false, false) || U.dist(q.x, q.y, eagle.x, eagle.y) < 530 || U.dist(q.x, q.y, this.player.x, this.player.y) < (rm.breakout ? 200 : 420)) continue;
        if (!this.enemies.some(function (e) { return U.dist(e.x, e.y, q.x, q.y) < 42; })) at = q;
      }
      if (!at) continue;
      var tier = IS.Lessons.tierOf(this, i === 0 ? elite : 'normal');
      var en = new IS.EnemyTank(at.x, at.y, this._pickEnemyType(floorNum), floorNum, tier, rm, this.abyssMutations);
      en.uid = self.entitySeq++;
      if (lesson && tier === 'normal') en.lessonPay = lesson.pay / lesson.pack;
      this.enemies.push(en);
      out.push(en);
    }
    return out;
  };

  // One of the northern rooms, by the seed, and not beside the tank: a break-out begins in the north.
  // half: how far from its middle the enemies stand; all of them are 530 px from the Eagle
  Game.prototype._northRoom = function (key, least, half) {
    var m = this.map, eagle = m.getEagleWorldPos(), p = this.player, away = function (o) { return U.dist(o.x, o.y, p.x, p.y); };
    var north = m.rooms.map(function (r, i) { return { i: i, x: r.cx * TS + TS / 2, y: r.cy * TS + TS / 2, c: r.cx, r: r.cy }; })
      .filter(function (o) { return o.r <= m.eagleTile.r - 13 && U.dist(o.x, o.y, eagle.x, eagle.y) >= 530 + half; });
    var free = north.filter(function (o) { return m.clearOf(o.c, o.r, key === 'fort' ? 3 : 1); }); // never upon a great thing
    if (free.length) north = free;
    var far = north.filter(function (o) { return away(o) >= least; });
    if (!far.length) far = north.sort(function (a, b) { return away(b) - away(a); }).slice(0, 1);
    return far[Math.floor(IS.RNG.at((this.runSeed || 'RESUME') + '|' + key + '|' + m.floor) * far.length)];
  };

  // Returns the number of the room of the cage
  Game.prototype._placeCage = function () {
    var m = this.map, room = this._northRoom('cage', IS.TASKS.rescue.away, IS.TASKS.rescue.from);
    for (var k = 0; k < 9; k++) m.setTile(room.c - 1 + k % 3, room.r - 1 + Math.floor(k / 3), T.FLOOR);
    this.cage = { x: room.x, y: room.y, progress: 0, open: false, shut: true, guards: 0 };
    return room.i;
  };

  // The fort: a square of brick with a gate to the south, a gun in every corner and the headquarters in the middle.
  // A free way goes around it, so that it closes no road. Returns the number of its room
  Game.prototype._placeFort = function () {
    var m = this.map, room = this._northRoom('fort', IS.TASKS.hq.away, TS * 3);
    m.clearFor(room.c - 3, room.r - 3, room.c + 3, room.r + 3);
    for (var r = -3; r <= 3; r++) {
      for (var c = -3; c <= 3; c++) {
        var x = room.c + c, y = room.r + r, wall = Math.max(Math.abs(c), Math.abs(r)) === 2;
        if (x < 1 || y < 1 || x > m.cols - 2 || y > m.rows - 2 || m.getTile(x, y) === T.PORTAL) continue;
        m.setTile(x, y, wall && c && Math.abs(c) + Math.abs(r) < 4 || wall && r === -2 && !c ? T.BRICK : T.FLOOR);
      }
    }
    this.altars.push(new IS.DarkAltar(room.x, room.y, m.floor, 'hq', this.circle));
    this.hq = { x: room.x, y: room.y, fallen: false };
    return room.i;
  };

  Game.prototype._armFort = function (floorNum, rm) {
    var rule = IS.TASKS.hq, at = this.hq;
    for (var k = 0; k < 4; k++) {
      var gun = new IS.EnemyTank(at.x + (k % 2 ? 2 : -2) * TS, at.y + (k > 1 ? 2 : -2) * TS, rule.gun, floorNum, 'normal', rm, this.abyssMutations);
      gun.uid = this.entitySeq++;
      gun.fixed = true;
      gun.tellName('gun');
      gun.range = rule.gunRange;
      gun.hp = gun.maxHp = Math.round(gun.maxHp * rule.gunHp);
      this.enemies.push(gun);
    }
  };

  // The living headquarters or nothing
  Game.prototype._hqStands = function () {
    return this.altars.find(function (a) { return a.role === 'hq'; }) || null;
  };

  // Nobody drives over the building
  Game.prototype._keepOffHq = function (hq) {
    var self = this;
    this.enemies.concat(this.player).forEach(function (o) {
      var d = U.dist(o.x, o.y, hq.x, hq.y), least = hq.radius + Math.min(16, o.radius);
      if (o.fixed || d >= least || (o.move && self._offGround(o))) return;
      var a = d > 1 ? Math.atan2(o.y - hq.y, o.x - hq.x) : Math.PI / 2;
      self._moveTank(o, Math.cos(a) * (least - d), Math.sin(a) * (least - d), false);
    });
  };

  // It falls: the guns are silent, no more squads. The floor is done when the boss has fallen too
  Game.prototype._onHqFallen = function (hq) {
    var gold = IS.TASKS.hq.gold * this.getPowerLevel(), self = this;
    this.hq = { x: hq.x, y: hq.y, fallen: true };
    this.raidWarning = null;
    this.player.gold += gold;
    this._goldText(hq, gold);
    this.spawnBlast(hq.x, hq.y, 130, 'fire');
    this.spawnShockRing(hq.x, hq.y, 170, '#ff8a3d');
    this.enemies.filter(function (e) { return e.fixed; }).forEach(function (e) { e.takeDamage(1e9, false, self, true); });
    if (!this.siegeTriggered) this._startBossSiege();
    else if (!this.activeBoss) {
      this._leaveOpen(hq.x, hq.y);
      this.ui.showBanner(say('Штаб разбит, портал открыт'), 'unique');
      return;
    }
    this.ui.showBanner(say('Штаб разбит, отрядов больше не будет'), 'unique');
  };

  // "Run for the portal": the Eagle is there already, the portal is lit, the find of the boss lies before it
  Game.prototype._startLava = function () {
    var m = this.map, rule = IS.TASKS.run, gate = m.getPortalWorldPos(), pc = m.portalTile.c, pr = m.portalTile.r;
    for (var r = pr; r <= pr + 3; r++) {
      for (var c = pc - 4; c <= pc + 1; c++) {
        if (c !== pc || r !== pr) m.setTile(c, r, T.FLOOR);
      }
    }
    m.eagleOverridePos = { x: gate.x - TS * 3, y: gate.y + TS };
    this.lava = { y: (m.eagleTile.r + rule.from) * TS, stop: gate.y + rule.stop * TS, row: m.rows, tick: 0,
      way: U.dist(this.player.x, this.player.y, gate.x, gate.y) };
    this._fairFind('RUN', function () {
      this.dropLoot(gate.x, gate.y + TS * 2, 'item', this.genLootItem(this.getLootLevel() + 1, null, 'unique'));
    });
    this.floatingTexts = []; // its name would fly up under the card of the task
  };

  // One field with one edge. Under it walls melt, so that nobody is locked in, and what stands there sinks
  Game.prototype._updateLava = function (dt) {
    var L = this.lava, rule = IS.TASKS.run, m = this.map, p = this.player, self = this;
    if (!L) return;
    L.y = Math.max(L.stop, L.y - (L.y - p.y > rule.far ? rule.chase : rule.speed) * dt);
    var row = Math.ceil(L.y / TS);
    if (row < L.row) {
      for (var r = row; r < Math.min(L.row, m.rows - 1); r++) {
        for (var c = 1; c < m.cols - 1; c++) if (m.getTile(c, r) !== T.FLOOR) m.setTile(c, r, T.FLOOR);
      }
      L.row = row;
      m.minimapDirty = true;
      this.flowTimer = 0;
    }
    var dry = function (o) {
      if (o.y < L.y + 8) return true;
      self.spawnParticles(o.x, o.y, '#ff8a3a', 10, 90);
      return false;
    };
    this.chests = this.chests.filter(dry);
    this.props = this.props.filter(dry);
    this.turrets = this.turrets.filter(dry);
    this.mines = this.mines.filter(dry);
    // Nobody gets anything for the drowned
    this.enemies = this.enemies.filter(function (e) {
      if (e.y < L.y + e.radius * 0.5) { e.sink = 0; return true; }
      e.sink = (e.sink || 0) + dt;
      if (e.sink < rule.sink) return true;
      e.hp = 0;
      self.spawnParticles(e.x, e.y, '#ff8a3a', 18, 130);
      self.spawnBlast(e.x, e.y, 46, 'fire');
      return false;
    });
    L.tick -= dt;
    if (L.tick <= 0 && this.inLava(p)) {
      L.tick = rule.every;
      IS.Contracts.fact(this, 'burned', true);
      p.takeDamage(p.stats.maxHp * rule.burn, null, this);
      this.spawnParticles(p.x, p.y, '#ff8a3a', 8, 110);
    }
  };

  Game.prototype.inLava = function (o) {
    return !!this.lava && o.y > this.lava.y;
  };

  // The tank has come to the portal: what a boss gives is here, and once
  Game.prototype._gotAway = function () {
    var rule = IS.TASKS.run, p = this.player, gate = this.map.getPortalWorldPos(), power = this.getPowerLevel(), rm = (this.activeRift && this.activeRift.mods) || {};
    this.map.portalOpen = true;
    this.siegeTriggered = true;
    this.portalGraceTimer = 1.4; // all finds fly to the tank meanwhile
    p.treePoints += 1;
    p.gainXp(Math.round(rule.xp * power * (rm.xpMult || 1)), this);
    p.gainCrewXp(85, this, 'commander');
    this.dropLoot(gate.x, gate.y + TS, 'gold', Math.round(rule.gold * power * (rm.goldMult || 1)));
    IS.Contracts.note(this, 'cleared', { rule: this.activeRift && this.activeRift.id });
    IS.Contracts.note(this, 'away');
    IS.Sound.playLevelUp();
    this.ui.showBanner(say('Вы ушли от лавы'), 'unique');
  };

  // The floor is done: the portal opens here
  Game.prototype._leaveOpen = function (x, y) {
    this.map.portalOpen = true;
    this._openPortal(x, y);
    this.portalGraceTimer = 2.6;
  };

  Game.prototype._guardCage = function (floorNum, rm) {
    var rule = IS.TASKS.rescue, at = this.cage, lesson = IS.Lessons.floorRules(this), all = [];
    var size = Math.round((4 + Math.min(3, floorNum)) * IS.difficultyRules(this.runDifficulty).pack + (floorNum - 1) * IS.ENEMY_DENSITY.packPerFloor);
    if (lesson) size = Math.max(2, Math.round(size * lesson.pack));
    for (var n = 0; n < rule.guards; n++) {
      all = all.concat(this._postGuards(size, n ? 'champion' : 'unique', rm, function () {
        var a = U.rand(0, Math.PI * 2), d = U.rand(rule.from, rule.to);
        return { x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d };
      }));
    }
    all.forEach(function (e) { e.guard = true; });
    at.guards = all.length;
  };

  // The lock yields when nobody of the enemy is near. After the card of the freed one the boss comes
  Game.prototype._updateCage = function (dt) {
    var c = this.cage, rule = IS.TASKS.rescue, p = this.player;
    if (!c || c.open) {
      this._startBossSiege();
      return;
    }
    var near = U.dist(p.x, p.y, c.x, c.y) <= rule.radius;
    c.shut = this._enemyWithin(c.x, c.y, rule.clear);
    if (near && !c.shut) c.progress = Math.min(100, c.progress + dt * 100 / rule.open);
    else if (!near) c.progress = Math.max(0, c.progress - dt * 25);
    if (c.progress < 100) return;
    c.open = true;
    IS.Contracts.note(this, 'cage');
    var gold = rule.gold * this.getPowerLevel(), who = this.prisoner;
    p.gold += gold;
    this._goldText(c, gold);
    this.spawnShockRing(c.x, c.y, 120, '#ffd85e');
    this.spawnParticles(c.x, c.y, '#c9d4e0', 24, 170);
    if (!who) return;
    this.prisoner = null;
    Object.assign(p.crew[who], { level: 2, xp: 0, xpToNext: Math.round(130 * 1.52) }); // his first skill can be chosen at once
    this.freedCard = true;
    this._checkCrewUnlocks(false);
  };

  // From which side the next wave comes: known before it, and never the same twice in a row
  Game.prototype._waveDoor = function () {
    var key = (this.runSeed || 'RESUME') + '|' + this.map.floor + '|wave|', sides = ['left', 'right', 'front'], last = null;
    for (var w = 0; w <= this.siegeWave; w++) {
      var free = sides.filter(function (s) { return s !== last; });
      last = free[Math.floor(IS.RNG.at(key + w) * free.length)];
    }
    var door = last !== 'front' && this._doorAt([last], key + this.siegeWave, true);
    if (door) return door;
    var at = this._pointOnWay(this.map.getEagleWorldPos(), this.map.getPortalWorldPos(), IS.QUICK.waveFrom);
    return { side: 'front', x: at.x, y: at.y };
  };

  // Where danger comes from next: the arrow and the minimap show it
  Game.prototype.dangerAt = function () {
    return this.raidWarning || (this.raid && this.raid.sly && this.raid.sly.shown > 0 ? this.raid.sly.door : null) || (this.siegePrepTimer > 0 && !this.siegeTriggered ? this.siegeDoor : null);
  };

  Game.prototype._spawnInteractiveProps = function (floorNum) {
    var rooms = this.map.rooms;
    var barrelKinds = ['fire', 'cryo', 'acid'];
    // 1. Explosive Elemental Barrels (6-8 per floor — chain-detonate & trigger elemental reactions!)
    for (var i = 0; i < rooms.length && IS.Lessons.open(this, 'barrel'); i++) {
      var rm = rooms[i];
      var bCount = i < 3 ? 2 : 1;
      for (var b = 0; b < bCount; b++) {
        var sp = this._findFreeSpotInRoom(rm);
        if (!sp) continue;
        this.props.push({
          uid: this.entitySeq++,
          kind: 'barrel',
          element: barrelKinds[(i + b) % barrelKinds.length],
          x: sp.x, y: sp.y,
          radius: 13, hp: 18, maxHp: 18, hitFlash: 0
        });
      }
    }
    // 2. Neutral Capturable Turrets (2 per floor — stand nearby 2.8s to hack into permanent ally!)
    for (var nt = 0; nt < 2 && nt < rooms.length && IS.Lessons.open(this, 'turret'); nt++) {
      var ntRoom = rooms[(nt * 3 + 1) % rooms.length];
      var ntSp = this._findFreeSpotInRoom(ntRoom);
      if (ntSp) {
        this.props.push({
          uid: this.entitySeq++,
          kind: 'neutral_turret',
          x: ntSp.x, y: ntSp.y,
          radius: 16, capture: 0, captured: false
        });
      }
    }
    // 3. Tesla Arc Pylons (2 per floor, or 4 in Storm Inquisition Spire!)
    var pylonCount = (this.map.theme && this.map.theme.layout === 'storm_spire') ? 4 : 2;
    for (var tp = 0; tp < pylonCount && tp < rooms.length && IS.Lessons.open(this, 'pylon'); tp++) {
      var tpRoom = rooms[(tp * 2 + 1) % rooms.length];
      var tpSp = this._findFreeSpotInRoom(tpRoom) || this._findFreeSpotInRoom(rooms[(tp * 2 + 2) % rooms.length]); // a small room may be full of enemies
      if (tpSp) {
        this.props.push({
          uid: this.entitySeq++,
          kind: 'tesla_pylon',
          x: tpSp.x, y: tpSp.y,
          radius: 14, cooldown: 0, hitFlash: 0
        });
      }
    }
  };

  // What to do now. The line at the top, the arrow, the mark on the field and the minimap all read it.
  // step: 0 task of the floor, 1 boss, 2 portal. targets: every place of the step, target: the nearest.
  // lights: what stands in golden light when it is not the targets. top: how high above the target its mark hangs.
  // done of total: dots, share: a bar.
  Game.prototype.getFloorGoal = function () {
    var p = this.player, eagle = this.map.getEagleWorldPos();
    var ends = this.isShortRun && this.map.floor === IS.SHORT.last; // with its boss, and no portal
    var out = { step: 0, text: '', note: ends ? say('Дальше: последний босс') : say('Дальше: босс и портал'), targets: [], target: null, top: 46, done: 0, total: 0, share: null };
    if (this.map.portalOpen) {
      out.step = 2;
      out.text = say('Заезжайте в портал');
      out.note = '';
      out.top = 56;
      out.targets = [this.map.getPortalWorldPos()];
    } else if (this.activeBoss || (this.siegeTriggered && !this._hqStands())) {
      out.step = 1;
      out.text = say('Уничтожьте босса');
      out.note = (IS.TASKS[this.floorMode] || IS.TASKS.altars).boss;
      out.top = 74;
      out.targets = this.activeBoss ? [this.activeBoss] : [];
    } else {
      out.text = (IS.FLOOR_MODES[this.floorMode] || IS.FLOOR_MODES.altars).goal;
      if (this.floorMode === 'siege') {
        out.targets = [eagle];
        out.total = 4;
        out.done = Math.max(0, this.siegePrepTimer > 0 ? this.siegeWave : this.siegeWave - 1);
        if (this.siegePrepTimer > 0) {
          out.note = { left: say('Волна придёт слева'), right: say('Волна придёт справа') }[(this.siegeDoor || {}).side] || say('Волна придёт от портала');
          if (IS.Lessons.open(this, 'build')) out.note += say('. Стройка: B');
        }
      } else if (this.floorMode === 'escort') {
        var block = this.roadBlock();
        out.targets = [block || eagle];
        out.lights = [block || eagle, this.map.getPortalWorldPos()]; // who is driven and where to
        out.share = Math.min(1, this.escortProgress / IS.TASKS.escort.bossAt);
        if (block) out.note = say('Дорогу закрыла баррикада. Расстреляйте её');
        else if (U.dist(p.x, p.y, eagle.x, eagle.y) >= 240) out.note = say('Вернитесь к Орлу, без вас он стоит');
        else if (this._enemyWithin(eagle.x, eagle.y, 62)) out.note = say('Враг не даёт Орлу проехать');
      } else if (this.floorMode === 'forges') {
        out.targets = this.forgeZones.filter(function (z) { return !z.captured; });
        out.total = this.forgeZones.length;
        out.done = out.total - out.targets.length;
      } else if (this.floorMode === 'hunt') {
        var titans = this.enemies.filter(function (e) { return e.isHuntTarget && e.hp > 0; });
        var sleeper = this.enemies.filter(function (e) { return e.waits; });
        out.targets = titans.concat(sleeper);
        out.arrow = titans.length ? titans : sleeper; // the boss is the last one
        out.total = this.huntTargetsTotal + sleeper.length;
        if (sleeper.length) out.note = say('Последним проснётся босс');
        out.done = this.huntTargetsKilled;
        out.top = 78;
      } else if (this.floorMode === 'rescue' && this.cage) {
        var cage = this.cage, guards = this.enemies.filter(function (e) { return e.guard && e.hp > 0; }).length;
        out.targets = [cage];
        out.lights = [{ x: cage.x, y: cage.y - 60 }]; // behind the cage, so that the man in it is seen
        out.top = 84;
        out.share = cage.guards ? 1 - guards / cage.guards : 1;
        if (cage.shut) out.note = U.dist(p.x, p.y, cage.x, cage.y) <= IS.TASKS.rescue.radius ? say('Враги рядом не дают открыть клетку') : say('Разбейте охрану у клетки');
        else out.note = say('Путь свободен. Подъезжайте к клетке');
      } else if (this.floorMode === 'hq' && this._hqStands()) {
        var hq = this._hqStands();
        out.targets = [hq];
        out.lights = [{ x: hq.x, y: hq.y - 62 }];
        out.top = 88;
        out.share = 1 - hq.hp / hq.maxHp;
        out.note = this.siegeTriggered ? say('Босса больше нет, остался штаб') : say('Когда он наполовину разбит, выйдет босс');
      } else if (this.floorMode === 'run' && this.lava) {
        var gate = this.map.getPortalWorldPos();
        out.targets = [gate];
        out.top = 56;
        out.share = U.clamp(1 - U.dist(p.x, p.y, gate.x, gate.y) / this.lava.way, 0, 1);
        out.note = say('Портал уже открыт');
      } else {
        out.targets = this.altars;
        out.top = 68;
        out.total = this.altarsTotal;
        out.done = out.total - this.altars.length;
      }
    }
    var best = Infinity;
    (out.arrow || out.targets).forEach(function (t) {
      var d = U.dist(t.x, t.y, p.x, p.y);
      if (d < best) { best = d; out.target = t; }
    });
    return out;
  };

  // Who must not stand near the Eagle at the start. On the run he waits at the portal, out of the fight:
  // the free ground is around his place in the south
  Game.prototype._guardedPlace = function () {
    var at = this.map.eagleTile;
    return this.lava ? { x: (at.c + 0.5) * TS, y: (at.r + 0.5) * TS } : this.map.getEagleWorldPos();
  };

  // The free place nearest to the middle of a room, by the same rules, wherever it is in the north
  Game.prototype._freeSpotAround = function (rm) {
    var m = this.map, p = this.player, ep = this._guardedPlace(), self = this, best = null, bestD = Infinity;
    var flow = m.buildFlowField(p.x, p.y, true), taken = this.enemies.concat(this.altars, this.chests);
    var near = function (o, x, y, d) { return !!o && U.dist(o.x, o.y, x, y) < d; };
    for (var r = 2; r <= m.eagleTile.r - 11; r++) {
      for (var c = 2; c < m.cols - 2; c++) {
        var x = (c + 0.5) * TS, y = (r + 0.5) * TS, d = U.dist(x, y, (rm.cx + 0.5) * TS, (rm.cy + 0.5) * TS);
        if (d >= bestD || flow[r * m.cols + c] >= 32000 || near(p, x, y, 420) || near(ep, x, y, 530) || near(this.cage, x, y, 90) || near(this.hq, x, y, 190)) continue;
        if (self._collidesMap(x, y, 18, false, false) || taken.some(function (o) { return near(o, x, y, 42); })) continue;
        best = { x: x, y: y };
        bestD = d;
      }
    }
    return best;
  };

  Game.prototype._findFreeSpotInRoom = function (rm, minPlayerDist) {
    var ep = this._guardedPlace();
    var p = this.player;
    var reqP = minPlayerDist || 0;
    var reqE = reqP > 0 ? Math.max(530, reqP + 110) : 0;
    var maxEnemyRow = reqP > 0 ? (this.map.eagleTile.r - 11) : (this.map.rows - 2);
    for (var tries = 0; tries < 44; tries++) {
      var c = U.randInt(rm.x1 + 1, rm.x2 - 1);
      var r = U.randInt(rm.y1 + 1, rm.y2 - 1);
      if (c === rm.cx && r === rm.cy) continue;
      if (this.cage && U.dist(c * TS + TS / 2, r * TS + TS / 2, this.cage.x, this.cage.y) < 90) continue;
      if (this.hq && U.dist(c * TS + TS / 2, r * TS + TS / 2, this.hq.x, this.hq.y) < 190) continue;
      if (reqP > 0 && r > maxEnemyRow) continue;
      var wx = c * TS + TS / 2;
      var wy = r * TS + TS / 2;
      if (this._collidesMap(wx, wy, 16, false, false) || this.map.beltAt(c, r)) continue;
      if (!reqP && this.map.keptFree(c, r)) continue;
      if (reqP > 0 && p && U.dist(wx, wy, p.x, p.y) < reqP) continue;
      if (reqE > 0 && ep && U.dist(wx, wy, ep.x, ep.y) < reqE) continue;
      var crowded = false;
      for (var ei = 0; ei < this.enemies.length; ei++) {
        if (U.dist(wx, wy, this.enemies[ei].x, this.enemies[ei].y) < 42) { crowded = true; break; }
      }
      if (crowded) continue;
      for (var ai = 0; ai < this.altars.length; ai++) {
        if (U.dist(wx, wy, this.altars[ai].x, this.altars[ai].y) < 42) { crowded = true; break; }
      }
      if (crowded) continue;
      return { x: wx, y: wy };
    }
    return null;
  };

  // Who comes on a floor, and how often: [type, weight]
  Game.prototype.enemyTable = function (floor) {
    var layout = this.map && this.map.theme ? this.map.theme.layout : 'catacombs';
    var table;
    // Keep distinct biome enemy identity across ALL 10 floors (only the Obsidian Arena & late Catacombs use generic Hell Legion!)
    if (layout === 'lava_bridges') {
      table = [['flamer', 24], ['heavy', 20], ['mortar', 18], ['sapper', 14], ['kamikaze', 16], ['shieldbearer', 14], ['medic', 10], ['soldier', 12]];
    } else if (layout === 'frost_ring') {
      table = [['cryo', 28], ['sniper', 20], ['tesla', 18], ['sapper', 12], ['shieldbearer', 14], ['scout', 14], ['medic', 10], ['kamikaze', 8]];
    } else if (layout === 'toxic_ruins') {
      table = [['kamikaze', 22], ['medic', 16], ['sapper', 15], ['mortar', 18], ['flamer', 18], ['tesla', 14], ['heavy', 16], ['shieldbearer', 12]];
    } else if (layout === 'sunken_crypt') {
      table = [['cryo', 22], ['shieldbearer', 18], ['sapper', 16], ['medic', 14], ['heavy', 16], ['sniper', 14], ['tesla', 12], ['soldier', 10]];
    } else if (layout === 'ash_desert') {
      table = [['sniper', 24], ['mortar', 22], ['flamer', 20], ['scout', 18], ['kamikaze', 14], ['sapper', 12], ['heavy', 12]];
    } else if (layout === 'storm_spire') {
      table = [['tesla', 30], ['sniper', 18], ['shieldbearer', 16], ['scout', 14], ['sapper', 14], ['medic', 12], ['cryo', 10]];
    } else if (layout === 'blood_cathedral') {
      table = [['kamikaze', 22], ['flamer', 20], ['heavy', 20], ['medic', 18], ['shieldbearer', 16], ['sapper', 14], ['mortar', 12]];
    } else if (layout === 'clockwork_vault') {
      table = [['heavy', 22], ['mortar', 20], ['sapper', 18], ['tesla', 18], ['shieldbearer', 16], ['scout', 12], ['sniper', 12]];
    } else if (layout === 'factory') {
      table = [['soldier', 26], ['scout', 18], ['tesla', 14], ['sapper', 14], ['mortar', 14], ['heavy', 12], ['flamer', 12], ['kamikaze', 10], ['shieldbearer', 8], ['medic', 6]];
    } else if (layout === 'city') {
      table = [['soldier', 24], ['scout', 20], ['sniper', 14], ['mortar', 14], ['cryo', 12], ['sapper', 12], ['heavy', 12], ['medic', 12], ['shieldbearer', 8], ['kamikaze', 8]];
    } else if (floor >= 5 || layout === 'obsidian_arena') {
      table = [['tesla', 16], ['cryo', 14], ['flamer', 14], ['shieldbearer', 14], ['sapper', 14], ['medic', 12], ['kamikaze', 14], ['heavy', 16], ['mortar', 14], ['sniper', 12]];
    } else {
      table = [['scout', 26], ['soldier', 28], ['kamikaze', 14], ['flamer', 12], ['shieldbearer', 10], ['sniper', 10], ['heavy', 6]];
      if (this.activeAscension >= 4) table.push(['sapper', 14]);
    }
    return IS.Lessons.enemyTable(this, table, floor);
  };

  Game.prototype._pickEnemyType = function (floor) {
    var table = this.enemyTable(floor), sum = 0;
    for (var i = 0; i < table.length; i++) sum += table[i][1];
    var roll = IS.RNG.next() * sum;
    for (i = 0; i < table.length; i++) {
      roll -= table[i][1];
      if (roll <= 0) return table[i][0];
    }
    return 'soldier';
  };

  // ==================== LOOP ====================
  Game.prototype._loop = function (now) {
    if (!this.running) return;
    var rawDt = Math.min(0.08, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    // Safari gives whole milliseconds: 16, 17, 17. Counted as they are, some frames would get no step and the next two
    if (Math.abs(rawDt - 1 / 60) < 0.0021) rawDt = 1 / 60;
    else if (Math.abs(rawDt - 1 / 120) < 0.0012) rawDt = 1 / 120;

    var rawFrame = rawDt;
    var upright = IS.Touch.upright(); // the fight, slow motion too, waits until the phone is turned
    if (!upright && !this.ui.isModalOpen()) rawDt *= this._timeScale(rawDt);
    var modalOpen = upright || this.ui.isModalOpen();
    this.ui.syncWindowState();
    this.rafId = requestAnimationFrame(this._loop.bind(this));
    try {
      if (!modalOpen && this._stepFloorStart(rawDt)) {
        this._simAccum = 0;
        this.ui.updateHud();
        this.renderer.render(this);
        this._lookAt = null;
      } else if (!modalOpen) {
        this._watchPace(rawFrame);
        // Fixed 1/60s physics & combat timestep (consistent DPS & zero bullet tunneling on low FPS!)
        var FIXED_DT = 1 / 60;
        this._simAccum += rawDt;
        this.inFrame = true;
        var steps = 0;
        while (this._simAccum + 1e-6 >= FIXED_DT && steps < 4) {
          this.update(FIXED_DT);
          this._simAccum = Math.max(0, this._simAccum - FIXED_DT);
          steps++;
          if (!this.running || this.ui.isModalOpen() || this.fightStands()) { // a boss comes or a card opens: the fight stands from this step
            this._simAccum = 0;
            break;
          }
        }
        this.inFrame = false;
        // Discard leftover accumulator after lag spikes (<15 FPS) so the game never fast-forwards!
        if (steps >= 4 && this._simAccum > FIXED_DT) this._simAccum = 0;
        // A screen of 120 frames a second: between two steps nothing has moved but the mouse
        var look = this.mouse.x + '|' + this.mouse.y;
        if (this.running && (steps || this.blank || look !== this._lookAt)) this.renderer.render(this);
        this._lookAt = look;
        this.blank = false;
      } else {
        this._simAccum = 0;
        if (this.blank) this.renderer.render(this); // the fight stands behind the window, but it is seen
        this.blank = false;
      }
      // Dynamic Gothic Soundtrack mood driver (explore / combat / boss + gentle modal ducking)
      if (IS.Sound && IS.Sound.setMusicState) {
        var mood = 'explore';
        var siegeActive = this.floorMode === 'siege' && this.siegeWave > 0 && this.siegePrepTimer <= 0 && !this.map.portalOpen;
        if ((this.activeBoss && this.activeBoss.hp > 0) || this.eagleAlertTimer > 0 || siegeActive) {
          mood = 'boss';
        } else {
          var aggroCount = 0;
          for (var ai = 0; ai < this.enemies.length; ai++) {
            if (this.enemies[ai].aggro) aggroCount++;
          }
          if (aggroCount >= 3 || this.activeEvent) mood = 'combat';
        }
        IS.Sound.setMusicState(mood, modalOpen);
      }
    } catch (err) {
      console.error('Tankonaut frame error:', err);
    }
  };

  // A weak phone (specs/steady-frames/): while too many frames come late, the game gives up the rays of light, then
  // some sharpness, step by step. If all the steps did not help, the frames are late for another reason (a phone
  // that saves its battery shows 30 to everybody), and the full picture comes back for good.
  var PACE_FRAMES = 100, PACE_REST = 40, PACE_LATE = 0.2, PACE_SHARP = [1, 1, 0.82, 0.68];
  Game.prototype._watchPace = function (dt) {
    var p = this.pace, last = PACE_SHARP.length - 1;
    if (p.fixed || dt <= 0) return;
    if (p.rest > 0) { p.rest--; return; } // the first moments after a change or on a new floor
    p.n++;
    if (dt > 1 / 46) p.late++;
    if (p.n < PACE_FRAMES) return;
    var share = p.late / p.n;
    p.n = p.late = 0;
    if (share <= PACE_LATE) return;
    if (!p.level) p.first = share;
    if (p.level < last) return this._setPace(p.level + 1);
    p.fixed = true;
    if (share > p.first * 0.75) this._setPace(0);
  };

  Game.prototype._setPace = function (level) {
    this.pace.level = level;
    this.pace.rest = PACE_REST;
    this._onResize();
  };

  // ---- Strong moments (specs/quick-joy/, scenario 4) ----
  // Time is bent only here, between the frames: the fight itself is counted as always.
  Game.prototype._timeScale = function (rawDt) {
    if (this.stopWait > 0) this.stopWait -= rawDt;
    if (this.hitStop > 0) {
      this.hitStop -= rawDt;
      return 0;
    }
    if (this.slowMo > 0) {
      this.slowMo -= rawDt;
      if (this.slowMo > 0) return IS.MOMENTS.slowScale;
      this._endSlow();
    }
    return 1;
  };

  Game.prototype._endSlow = function () {
    this.slowMo = 0;
    this.slowQueue.splice(0).forEach(function (fn) { fn(); });
  };

  // A window that would cut the moment waits for its end
  Game.prototype.afterSlow = function (fn) {
    if (this.slowMo > 0) this.slowQueue.push(fn);
    else fn();
  };

  Game.prototype._clearMoments = function () {
    this.hitStop = this.slowMo = this.stopWait = this.shake = 0;
    this.killRow = this.killRowTimer = 0;
    this.slowQueue = [];
    this.goalViewDue = false;
    this.goalView = null;
    this.startHold = false;
  };

  // ---- The start of a floor (specs/living-floors/, scenario 1) ----
  // A new member of the crew, then the goal, then the fight waits for the first move. Nothing is counted
  // meanwhile. True while the fight stands.
  Game.prototype.floorWaits = function () {
    return this.startHold && IS.FLOOR_START.waits;
  };

  // The card of a new member stops the fight at the start of a floor and at the open cage
  Game.prototype.cardStops = function () {
    return this.ui.crewCardOpen && (this.floorWaits() || this.freedCard);
  };

  // Nothing may be fired, spent or built: the fight has not begun, a card holds it, or the camera shows a boss who comes
  Game.prototype.fightStands = function () {
    return this.floorWaits() || this.cardStops() || !!(this.goalView && this.goalView.boss);
  };

  Game.prototype._stepFloorStart = function (dt) {
    var waits = this.floorWaits(), stands = this.cardStops();
    if (waits && !this.goalView) this._cameraHome(); // the screen may have been turned meanwhile
    stands = stands || this._stepGoalView(dt);
    if (!stands && waits) {
      var move = this._moveInput();
      if (move.x || move.y) this.startHold = false;
      else stands = true;
    }
    if (stands) this.waitClock = (this.waitClock || 0) + dt; // torches and lights live on
    return stands;
  };

  // An input ends the view to the goal; the next one, if it is one of the fight, starts the fight.
  // Skills, repair and orders do nothing while the floor waits, so the first one is not wasted
  Game.prototype._answerFloorStart = function (fights) {
    if (!this.running || this.ui.isModalOpen() || this.cardStops()) return;
    if (this.goalView && this.goalView.boss) return; // keys are held in a fight: they must not cut the entrance
    if (this.goalView || this.goalViewDue) this.endGoalView();
    else if (fights) this.startHold = false;
  };

  // The camera goes to the nearest target and comes back. Nothing of the fight is counted meanwhile.
  // True while it lasts.
  Game.prototype._stepGoalView = function (dt) {
    var v = this.goalView, V = v && v.boss ? IS.BOSS_VIEW : IS.GOAL_VIEW;
    if (this.goalViewDue) {
      this.goalViewDue = false;
      var at = this._goalViewPoint();
      if (!at) return false;
      v = this.goalView = { t: 0, x1: at.x, y1: at.y };
    }
    if (!v) return false;
    v.t += dt;
    if (v.boss) {
      this.shake = Math.max(0, this.shake - dt * 2.2);
      if (!v.landed && v.t >= V.go + (v.wakes ? 0 : V.roll)) { // the whole weight comes to a stop, or the engine starts
        v.landed = true;
        this.shakeScreen(v.wakes || v.door ? 1 : 0.5);
        if (v.wakes || v.door) IS.Sound.playExplosion(true);
        else IS.Sound.playTeleport(true);
      }
    }
    if (v.t >= V.wait + V.go + V.stay + V.back) {
      this.endGoalView();
      return false;
    }
    this._cameraHome();
    var at = this.viewAfter(0);
    this.camX = at.x;
    this.camY = at.y;
    return true;
  };

  // Where the camera of this view will be in so many seconds: the ground there is painted before it comes
  Game.prototype.viewAfter = function (sec) {
    var v = this.goalView, V = v.boss ? IS.BOSS_VIEW : IS.GOAL_VIEW, t = v.t + sec;
    var home = this._clampCamera(this.player.x - this.viewW / 2, this.player.y - this.viewH / 2);
    var k = t < V.wait + V.go + V.stay ? U.clamp((t - V.wait) / V.go, 0, 1) : U.clamp(1 - (t - V.wait - V.go - V.stay) / V.back, 0, 1);
    k = k * k * (3 - 2 * k);
    return { x: home.x + (v.x1 - home.x) * k, y: home.y + (v.y1 - home.y) * k };
  };

  // The boss comes in while the fight stands. Only a view: he is in his place already. By the
  // teleport (js/entrance.js), through the breach of a siege, and a sleeping one wakes where he is
  Game.prototype._showBossEntrance = function (boss, wakes) {
    if (calmScreen()) return;
    var cam = this._clampCamera(boss.x - this.viewW / 2, boss.y - this.viewH * 0.55);
    cam.y = Math.min(cam.y, boss.y - this.viewH * 0.55); // clear of the bar with his name, even at the northern edge
    var door = this.floorMode === 'siege' && this.siegeDoor, from = door || boss;
    var dx = from.x - boss.x, dy = from.y - boss.y, len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1) { dx = 0; dy = -1; len = 1; }
    var way = wakes ? 0 : IS.BOSS_VIEW.way / len;
    this.goalViewDue = false;
    this.goalView = { t: 0, x1: cam.x, y1: cam.y, boss: boss, landed: false, door: !!door, wakes: !!wakes, dx: dx * way, dy: dy * way };
    if (!wakes && !door) IS.Sound.playTeleport(false);
  };

  // How far the boss has come out, 0..1; 1 when there is no entrance
  Game.prototype.bossEntrance = function (boss) {
    var v = this.goalView, V = IS.BOSS_VIEW;
    if (!v || v.boss !== boss || v.wakes) return 1;
    var k = U.clamp((v.t - V.go) / V.roll, 0, 1);
    return 1 - (1 - k) * (1 - k);
  };

  // Any key, click or touch: back to the tank at once
  Game.prototype.endGoalView = function () {
    var v = this.goalView;
    this.goalViewDue = false;
    this.goalView = null;
    if (v) this._cameraHome();
  };

  Game.prototype._cameraHome = function () {
    var cam = this._clampCamera(this.player.x - this.viewW / 2, this.player.y - this.viewH / 2);
    this.camX = cam.x;
    this.camY = cam.y;
  };

  // Where the camera stands to see the target, or null when it is on the screen already.
  // The way of the Eagle is known by its end, so the escort shows the portal.
  Game.prototype._goalViewPoint = function () {
    var at = this.floorMode === 'escort' ? this.map.getPortalWorldPos() : this.getFloorGoal().target;
    if (!at) return null;
    var sx = at.x - this.camX, sy = at.y - this.camY;
    if (sx > 90 && sx < this.viewW - 90 && sy > 90 && sy < this.viewH - 150) return null;
    // Below the card with the task, even when it is at the northern edge of the map
    var y = at.y - this.viewH * 0.64, cam = this._clampCamera(at.x - this.viewW / 2, y);
    cam.y = Math.min(cam.y, y);
    return cam;
  };

  function calmScreen() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  Game.prototype.shakeScreen = function (power) {
    if (!this.meta.noShake && !calmScreen()) this.shake = Math.max(this.shake, power);
  };

  // How a kill is felt. Many at once stop the game only once.
  Game.prototype._feelKill = function (en) {
    var M = IS.MOMENTS;
    var bend = this.inFrame && !calmScreen(); // inFrame: only a running game, not a reload or a test
    if (en.tier === 'boss') {
      IS.Sound.playBossDeath();
      IS.Gamepad.buzz('boss');
      this.shakeScreen(1);
      if (bend) this.slowMo = M.slowTime;
    } else if (en.tier !== 'normal') {
      if (bend && this.stopWait <= 0) {
        this.hitStop = M.stopTime;
        this.stopWait = M.stopWait;
      }
    }

    // A row of kills. Enemies without pay keep it going, but it grows only from the others.
    this.killRowTimer = M.rowTime;
    if (en.unpaid) return;
    this.killRow++;
    if (this.killRow > 1) IS.Sound.playKillRow(this.killRow);
    var orb = M.rowOrbs[this.killRow], p = this.player;
    if (orb === 'mana' && !IS.Lessons.open(this, 'dash')) orb = 'heal'; // no energy yet
    if (orb) this.dropLoot(en.x + (p.x - en.x) * 0.4, en.y + (p.y - en.y) * 0.4, orb, 1);
  };

  Game.prototype.update = function (dt) {
    this.time += dt;
    this.runElapsedSec = (this.runElapsedSec || 0) + dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.2);
    if (this.killRowTimer > 0 && (this.killRowTimer -= dt) <= 0) this.killRow = 0;
    if (this.eagleAlertTimer > 0) this.eagleAlertTimer -= dt;
    if (this.eagleAlarmCd > 0) this.eagleAlarmCd -= dt;
    if (this.freezeTimer > 0) this.freezeTimer = Math.max(0, this.freezeTimer - dt);

    this._updatePlayer(dt);
    if (!this.running) return;
    // Periodically refresh BFS flow fields (<0.1ms each) so enemies never get stuck behind steel/lava!
    this.flowTimer -= dt;
    if (this.flowTimer <= 0) {
      this.flowTimer = 0.35;
      this.playerFlow = this.map.buildFlowField(this.player.x, this.player.y, true);
      this._renewSides();
    }
    this.eagleFlowTimer -= dt;
    if (this.eagleFlowTimer <= 0) {
      this.eagleFlowTimer = 0.9;
      var ep = this.map.getEagleWorldPos();
      this.eagleFlow = this.map.buildFlowField(ep.x, ep.y, true);
    }
    this._updateAltars(dt);
    this._updateLava(dt);
    this._updateFloorMode(dt);
    this._updateEmptyFloor(dt);
    this._updateRewardWait(dt);
    this._updateProps(dt);
    this._updateEvents(dt);
    this._updateBiomeCataclysm(dt);
    this._updateEvolutions(dt);
    this._updatePatrols(dt);
    this._updateSquads(dt);
    this._updateEnemies(dt);
    this._updateTurrets(dt);
    this._updateWonder(dt); // js/wonders.js
    this._crushSoft();
    this._updateTrophies(dt);
    this._updateBelts(dt);
    this._updateTowers(dt);
    this._separateTanks(dt);
    this._updateProjectiles(dt);
    this._updateDrills(dt);
    this._updatePins(dt);
    this._updateFires(dt);
    this._updateSpills(dt);
    if (this.player.beam && (this.player.beam.life -= dt) <= 0) this.player.beam = null;
    this._updateMortars(dt);
    this._updateMines(dt);
    this._updateLootDrops(dt);
    this._updateEffects(dt);
    this._updateContextPrompt();
    IS.Lessons.update(this, dt);
    IS.Bestiary.update(this);

    if (this.player.dead || this.player.hp <= 0) {
      this._triggerGameOver(this.inLava(this.player) ? say('Танк сгорел в лаве') : say('Танк уничтожен'));
      return;
    }

    // Smooth camera follow with bottom HUD padding (+135px so Eagle is never obscured!) & wide-screen centering
    var targetCamX = this.player.x - this.viewW / 2 + (this.mouse.x - this.viewW / 2) * 0.12;
    var targetCamY = this.player.y - this.viewH / 2 + (this.mouse.y - this.viewH / 2) * 0.12;
    var cam = this._clampCamera(targetCamX, targetCamY);
    this.camX += (cam.x - this.camX) * Math.min(1, dt * 8);
    this.camY += (cam.y - this.camY) * Math.min(1, dt * 8);

    this.mouse.worldX = this.mouse.x + this.camX;
    this.mouse.worldY = this.mouse.y + this.camY;

    this.ui.updateHud();
  };

  // The camera does not leave the map; a map smaller than the screen stands in the middle
  Game.prototype._clampCamera = function (x, y) {
    var padBottom = 135, m = this.map;
    return {
      x: this.viewW >= m.width ? -(this.viewW - m.width) / 2 : U.clamp(x, 0, m.width - this.viewW),
      y: this.viewH >= m.height + padBottom ? -(this.viewH - m.height) / 2 : U.clamp(y, 0, m.height + padBottom - this.viewH)
    };
  };

  // ==================== PLAYER ====================
  Game.prototype._updatePlayer = function (dt) {
    var p = this.player;
    var s = p.stats;

    // Timers & regeneration
    if (p.fireTimer > 0) p.fireTimer -= dt;
    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.muzzleFlash > 0) p.muzzleFlash -= dt;
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 28);
    if (p.shieldTimer > 0) p.shieldTimer = Math.max(0, p.shieldTimer - dt);
    if (p.autoAegisCd > 0) p.autoAegisCd = Math.max(0, p.autoAegisCd - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.overchargeTimer > 0) p.overchargeTimer = Math.max(0, p.overchargeTimer - dt);
    if (p.slowTimer > 0) p.slowTimer = Math.max(0, p.slowTimer - dt);
    if (p.clockTimer > 0) p.clockTimer = Math.max(0, p.clockTimer - dt);
    if (p.currentTimer > 0) p.currentTimer = Math.max(0, p.currentTimer - dt);
    if (p.gold >= 1000) IS.Contracts.note(this, 'gold', { gold: p.gold });
    if (s.fullest >= 4 || s.uniques >= 3) IS.Contracts.note(this, 'worn', { set: s.fullest, uniques: s.uniques });
    if (p.smoke && (p.smoke.left -= dt) <= 0) p.smoke = null;
    if (p.levelShockwave > 0) p.levelShockwave = Math.max(0, p.levelShockwave - dt * 1.9);
    if (p.frostNovaWave > 0) p.frostNovaWave = Math.max(0, p.frostNovaWave - dt * 2.2);
    if (p.equipFx > 0) p.equipFx = Math.max(0, p.equipFx - dt * 1.6);

    var cds = ['fan', 'shield', 'dash', 'mortar', 'nova', 'turret', 'overcharge'];
    var cdRate = (p.hasTrophy('leash') ? (p.nearEagleBuff ? 1.5 : 0.85) : 1) / (p.hasTrophy('notches') ? 1.25 : 1);
    for (var i = 0; i < cds.length; i++) {
      if (p.cooldowns[cds[i]] > 0) p.cooldowns[cds[i]] = Math.max(0, p.cooldowns[cds[i]] - dt * cdRate);
    }

    p.energy = Math.min(s.maxEnergy, p.energy + s.energyRegen * dt);
    if (s.hpRegen > 0 && p.hp > 0 && p.hp < s.maxHp) {
      p.hp = Math.min(s.maxHp, p.hp + s.hpRegen * dt);
    }
    var beaconLvl = this.getBaseUpgradeLevel('beacon');
    var totalEagleAura = (s.eagleAura || 0) + beaconLvl * IS.BEACON.eagle;
    if (totalEagleAura > 0 && this.eagleHp < this.eagleMaxHp) {
      this._mendEagle(totalEagleAura * dt);
    }
    if (this.beaconMends()) p.hp = Math.min(s.maxHp, p.hp + beaconLvl * IS.BEACON.tank * dt);

    var aims = IS.Touch.on || IS.Gamepad.on; // no mouse: the game aims, or a thumb
    if (aims) IS.Touch.aim();
    // Turret aims at mouse
    p.turretAngle = Math.atan2(this.mouse.worldY - p.y, this.mouse.worldX - p.x);

    // Movement or Iron Dash
    var mx = 0, my = 0;
    p.isMoving = false;
    if (p.dashTimer > 0) {
      p.isMoving = true;
      p.dashTimer -= dt;
      var dashSpd = s.moveSpeed * 3.1;
      mx = p.dashDirX * dashSpd;
      my = p.dashDirY * dashSpd;
      this._moveTank(p, mx * dt, my * dt, true);
      if (p.hasPerk('driver', 'fire_trail')) this._trailFire();

      // Smash through enemies during dash!
      for (i = 0; i < this.enemies.length; i++) {
        var en = this.enemies[i];
        if (!en || en.hp <= 0) continue;
        if (!p.dashHitSet[en.uid] && U.dist(p.x, p.y, en.x, en.y) < p.radius + en.radius + 10) {
          p.dashHitSet[en.uid] = true;
          var bossMult = en.tier === 'boss' ? (s.bossAltarDmgMult || 1) : 1;
          var dashRankMult = 1 + ((p.getSkillRank('dash') - 1) * 0.28);
          var ramDmg = Math.round(s.finalDmg * 1.9 * dashRankMult * (1 + s.skillPower / 100) * (1 + (s.dashDmgPct || 0) / 100) * bossMult * (p.hasTrophy('saw') ? 2 : 1) * (p.hasTrophy('surge') ? 0.5 : 1));
          if (en.stunImmunity <= 0) {
            en.stunTimer = Math.max(en.stunTimer, en.tier === 'boss' ? 0.35 : 1.0);
            if (en.tier === 'boss') en.stunImmunity = 2.8;
          }
          en.takeDamage(ramDmg, true, this);
          if (en.hp <= 0 && p.card('pal_through', 'ready')) {
            p.cooldowns.dash = 0;
            p.energy = Math.min(s.maxEnergy, p.energy + (p.dashCost || 0) * p.card('pal_through', 'energy'));
            p.dashCost = 0;
            this.spawnShockRing(p.x, p.y, 40, '#ffd85e');
          }
          if (en.hp <= 0 && !en.unpaid) IS.Contracts.note(this, 'ram', { elite: en.tier === 'champion' || en.tier === 'unique', tank: p.classId });
          p.gainCrewXp(14, this, 'driver');
          if (s.dashHealPct > 0 && !p.dead) {
            var dHeal = Math.round(s.maxHp * s.dashHealPct);
            p.hp = Math.min(s.maxHp, p.hp + dHeal);
            this.spawnShockRing(p.x, p.y, 44, '#ff4d6d');
            this.spawnParticles(p.x, p.y, '#ff5c77', 10, 120);
            this.addFloatingText(p.x, p.y - 24, '🩸 +' + dHeal + ' HP', '#ff6e88', 13);
          }
          this.spawnParticles(en.x, en.y, '#ff9d2e', 14, 150);
        }
      }

      if (p.talents.pal_plow) this._plowAside(dt);

      // Unique Phantom Tracks: drop explosive mines while dashing
      if (s.phantomDashMines) {
        p.dashMineTimer -= dt;
        if (p.dashMineTimer <= 0) {
          p.dashMineTimer = 0.09;
          this.mines.push({
            x: p.x, y: p.y, fromPlayer: true,
            damage: Math.round(s.finalDmg * 1.6),
            life: 12
          });
        }
      }
      if (p.dashTimer <= 0 && p.hasTrophy('saw') && p.hasTrophy('sapper')) this._dropRamMine();
      if (p.dashTimer <= 0 && p.classId === 'paladin') {
        this._raiseCover();
        if (p.talents.pal_sky) this._ramFlash();
      }
    } else {
      var go = this._moveInput(), ix = go.x, iy = go.y;

      if (ix !== 0 || iy !== 0) {
        p.isMoving = true;
        var onIce = this.map.getTile(Math.floor(p.x / TS), Math.floor(p.y / TS)) === T.ICE;
        var chillMult = (p.slowTimer > 0 && !p.treeNodes.b_key) ? 0.68 : 1.0;
        var surgeMult = (this.driverSurgeTimer > 0) ? 1.35 : 1.0;
        var spdMult = (onIce ? 1.32 : 1.0) * (p.overchargeTimer > 0 ? 1.35 : 1.0) * surgeMult * chillMult * (1 + p.hotRun * IS.CREW_PERKS.hot_run.step);
        var targetAngle = Math.atan2(iy, ix);
        p.hullAngle = U.lerpAngle(p.hullAngle, targetAngle, Math.min(1, dt * (onIce ? 6 : 13)));
        this._moveTank(p, ix * s.moveSpeed * spdMult * dt, iy * s.moveSpeed * spdMult * dt, false);
        p.driveXpAccum += dt;
        if (p.driveXpAccum >= 2.2) {
          p.driveXpAccum = 0;
          p.gainCrewXp(6, this, 'driver');
        }
        p.treadTimer -= dt;
        if (p.treadTimer <= 0) {
          p.treadTimer = 0.085;
          this.decals.push({ kind: 'tread', x: p.x, y: p.y, angle: p.hullAngle, life: 7, maxLife: 7, alpha: 0.35,
            ghost: !!IS.Sprites.lookOf(p.equipment.tracks) });
          if (this.decals.length > 180) this.decals.shift();
          // Turbo engine exhaust sparks!
          if (p.upgrades.engine >= 2) {
            this.spawnParticles(
              p.x - Math.cos(p.hullAngle) * 16,
              p.y - Math.sin(p.hullAngle) * 16,
              '#ff8a33', 1, 55
            );
          }
        }
      }
    }

    // Reveal minimap fog of war (Commander boosts vision!)
    this.map.revealAround(p.x, p.y, s.visionRadius || 7);

    // Level-Up Talent: Orbiting Combat Drones!
    if (s.droneCount > 0) {
      p.droneAngle += dt * 2.4;
      p.droneFireTimer -= dt;
      if (p.droneFireTimer <= 0 && this.enemies.length > 0) {
        p.droneFireTimer = Math.max(0.32, 0.72 - s.droneCount * 0.08);
        for (var di = 0; di < s.droneCount; di++) {
          var da = p.droneAngle + (Math.PI * 2 / s.droneCount) * di;
          var dx = p.x + Math.cos(da) * 40;
          var dy = p.y + Math.sin(da) * 40;
          var target = this._findNearestEnemy(dx, dy, 340);
          if (target) {
            var ang = Math.atan2(target.y - dy, target.x - dx);
            this.projectiles.push(new IS.Projectile({
              x: dx, y: dy,
              vx: Math.cos(ang) * 520, vy: Math.sin(ang) * 520,
              radius: 3.8,
              fromPlayer: true, stray: true, owner: p,
              damage: Math.round(s.finalDmg * 0.40),
              brickPower: 1,
              color: '#5cf2ff'
            }));
          }
        }
      }
    }

    // Level-Up Talent: Infernal Fire Aura!
    if (s.fireAuraLevel > 0) {
      p.fireAuraTick -= dt;
      if (p.fireAuraTick <= 0) {
        p.fireAuraTick = 0.42;
        var auraR = 72 + s.fireAuraLevel * 18;
        var auraDmg = Math.round(s.finalDmg * (0.28 + s.fireAuraLevel * 0.14));
        for (var fi = this.enemies.length - 1; fi >= 0; fi--) {
          var fe = this.enemies[fi];
          if (!fe || fe.hp <= 0) continue;
          if (U.dist(p.x, p.y, fe.x, fe.y) <= auraR + fe.radius) {
            fe.burnTimer = 2.4;
            fe.burnDps = Math.max(fe.burnDps, Math.round(auraDmg * 0.55));
            fe.takeDamage(auraDmg, false, this, true);
            this.spawnParticles(fe.x, fe.y, '#ff6a26', 3, 70);
          }
        }
      }
    }

    // Level-Up Talent: Auto-Mortar!
    if (s.autoMortarLevel > 0) {
      p.autoMortarTimer -= dt;
      if (p.autoMortarTimer <= 0) {
        var mTarget = this._findNearestEnemy(p.x, p.y, 460);
        if (mTarget) {
          p.autoMortarTimer = Math.max(2.1, 5.2 - s.autoMortarLevel * 0.9);
          this.mortars.push(new IS.MortarStrike({
            x: mTarget.x + U.rand(-20, 20),
            y: mTarget.y + U.rand(-20, 20),
            radius: 68 + s.autoMortarLevel * 10,
            delay: 0.85,
            damage: Math.round(s.finalDmg * (1.35 + s.autoMortarLevel * 0.4)),
            fromPlayer: true,
            canBreakSteel: false,
            brickPower: 3
          }));
          IS.Sound.playSkill('mortar');
        } else {
          p.autoMortarTimer = 0.6;
        }
      }
    }

    // ==================== EQUIPMENT SET BONUSES (PASSIVE TICK EFFECTS) ====================
    var sc = s.setCounts || {};
    if (p.citadelBarrierCd > 0) p.citadelBarrierCd = Math.max(0, p.citadelBarrierCd - dt);
    var eaglePos = this.map.getEagleWorldPos();
    p.nearEagleBuff = U.dist(p.x, p.y, eaglePos.x, eaglePos.y) <= 320;

    // Inferno 2/4: Пылающий След — fiery scorch wake when moving or dashing!
    if (sc.inferno >= 2 && (p.isMoving || p.dashTimer > 0)) {
      p.setInfernoTrailTimer -= dt;
      if (p.setInfernoTrailTimer <= 0) {
        p.setInfernoTrailTimer = p.dashTimer > 0 ? 0.08 : 0.24;
        this.spawnParticles(p.x, p.y, '#ff6a26', 4, 55);
        var trailDmg = Math.max(6, Math.round(s.finalDmg * 0.32));
        for (var ti = this.enemies.length - 1; ti >= 0; ti--) {
          var te = this.enemies[ti];
          if (te && te.hp > 0 && U.dist(p.x, p.y, te.x, te.y) <= 68 + te.radius) {
            te.burnTimer = Math.max(te.burnTimer, 2.8);
            te.burnDps = Math.max(te.burnDps, Math.round(trailDmg * 0.7));
            te.takeDamage(trailDmg, false, this, true);
          }
        }
      }
    }

    // Storm 4/4: Матрица Теслы — auto-strikes up to 3 nearby enemies every 2.2s!
    if (sc.storm >= 4) {
      p.setStormTimer -= dt;
      if (p.setStormTimer <= 0) {
        var stormTargets = [];
        for (var sti = 0; sti < this.enemies.length; sti++) {
          var ste = this.enemies[sti];
          if (ste && ste.hp > 0 && U.dist(p.x, p.y, ste.x, ste.y) <= 270) {
            stormTargets.push(ste);
          }
        }
        if (stormTargets.length > 0) {
          p.setStormTimer = 2.2;
          stormTargets.sort(function (a, b) { return U.dist(p.x, p.y, a.x, a.y) - U.dist(p.x, p.y, b.x, b.y); });
          var zDmg = Math.round(s.finalDmg * 0.85);
          for (var z = 0; z < Math.min(3, stormTargets.length); z++) {
            var zt = stormTargets[z];
            this.lightningArcs.push({ x1: p.x, y1: p.y, x2: zt.x, y2: zt.y, life: 0.24, maxLife: 0.24, color: '#66d4ff' });
            zt.takeDamage(zDmg, false, this, true);
          }
          IS.Sound.playShot('lightning');
        } else {
          p.setStormTimer = 0.4;
        }
      }
    }

    // Auto-open nearby chests on touch (zero key conflict with Shield/Flask!)
    for (var ci = 0; ci < this.chests.length; ci++) {
      var ch = this.chests[ci];
      if (!ch.opened && U.dist(p.x, p.y, ch.x, ch.y) < 36) {
        this._openChest(ch);
      }
    }

    // How many burning enemies drive the tank on (Жаркий ход)
    p.hotRun = p.hasPerk('driver', 'hot_run') ? Math.min(IS.CREW_PERKS.hot_run.most, this.enemies.filter(function (e) { return e.hp > 0 && e.burnTimer > 0; }).length) : 0;

    p.stillTime = p.isMoving ? 0 : p.stillTime + dt;
    this._updateWay(dt);

    // Primary cannon fire (paused while placing fortifications in Build Mode)
    if (!this.buildMode && (this.autoFire || this.mouse.down || (aims && IS.Touch.byHand)) && p.dashTimer <= 0) {
      if (aims && IS.Touch.target) this.touchAim = true;
      if (p.fireTimer <= 0) this._firePlayerPrimary();
      if (p.classId === 'cryo_sniper' && p.charge >= 1 && !(p.chargeGap > 0)) this._fireCharged();
    }

    // Open Rift Portal Choice modal when driving onto open Hellgate Portal (after 2.2s boss loot grace!)
    if (this.crewOrderCd > 0) this.crewOrderCd = Math.max(0, this.crewOrderCd - dt);
    if (this.driverSurgeTimer > 0) this.driverSurgeTimer = Math.max(0, this.driverSurgeTimer - dt);
    if (this.bossEclipseTimer > 0) this.bossEclipseTimer = Math.max(0, this.bossEclipseTimer - dt);
    if (this.floorGraceTimer > 0) this.floorGraceTimer = Math.max(0, this.floorGraceTimer - dt);
    if (this.portalGraceTimer > 0) this.portalGraceTimer = Math.max(0, this.portalGraceTimer - dt);
    if (this.map.portalOpen && this.portalGraceTimer <= 0) {
      var pt = this.map.getPortalWorldPos();
      if (U.dist(p.x, p.y, pt.x, pt.y) < 36) {
        IS.Sound.playLevelUp();
        this.enterPortal();
      }
    }
  };

  Game.prototype.setAutoFire = function (on) {
    this.autoFire = on;
    this.meta.manualFire = !on;
    this.saveMeta();
  };

  Game.prototype.toggleAutoFire = function () {
    this.setAutoFire(!this.autoFire);
    this.ui.showBanner(this.autoFire ? say('Автоогонь включён') : say('Автоогонь выключен. Огонь: ЛКМ'), '');
    this.ui.updateHud();
  };

  // Turrets, allies and stray shells let the sleeping boss sleep while the player is far from him
  Game.prototype._sleepsOn = function (e) {
    return !!e.waits && U.dist(this.player.x, this.player.y, e.x, e.y) > IS.QUICK.near;
  };

  Game.prototype._findNearestEnemy = function (x, y, maxDist, stray) {
    var best = null;
    var bestD = maxDist;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (!e || e.hp <= 0 || this._offGround(e) || (stray && this._sleepsOn(e))) continue;
      var d = U.dist(x, y, e.x, e.y);
      if (d >= maxDist) continue;
      if (this._wallStops(x, y, e.x, e.y)) d += maxDist; // behind the wall of a shield bearer: only if there is nobody else
      if (!best || d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  };

  Game.prototype.triggerLevelShockwave = function () {
    var p = this.player;
    this.spawnParticles(p.x, p.y, '#ffd85e', 34, 210);
    this.addFloatingText(p.x, p.y - 30, say('Уровень {n}', { n: p.level }), '#ffd85e', 20);
    var waveDmg = Math.round(p.stats.finalDmg * 2.4);
    for (var i = this.enemies.length - 1; i >= 0; i--) {
      var e = this.enemies[i];
      if (!e || e.hp <= 0) continue;
      var d = U.dist(p.x, p.y, e.x, e.y);
      if (d < 220) {
        var ang = Math.atan2(e.y - p.y, e.x - p.x);
        this._moveTank(e, Math.cos(ang) * 42, Math.sin(ang) * 42, false);
        e.stunTimer = Math.max(e.stunTimer, e.tier === 'boss' ? 0.3 : 1.0);
        e.takeDamage(waveDmg, true, this, true);
      }
    }
  };

  // ==================== WHAT EACH TANK DOES IN ITS OWN WAY (IS.WAYS) ====================
  // What the cannon deals in a second, with the bites of a drill and with shells that hit more than once
  Game.prototype._gunStrength = function () {
    var s = this.player.stats, way = IS.GUN_WAYS[s.cannonStyle];
    return s.finalDmg * (s.projCount || 1) * s.finalRof * (1 + (s.drill || 0) * IS.DRILL.bite) * (way ? way.hits : 1);
  };

  Game.prototype._updateWay = function (dt) {
    var p = this.player, rule = IS.WAYS[p.classId];
    if (p.cover) {
      var ep = this.map.getEagleWorldPos();
      p.cover.left -= dt;
      p.cover.near = !!p.talents.pal_far || U.dist(p.x, p.y, ep.x, ep.y) < IS.WAYS.paladin.reach;
      if (p.cover.left <= 0 || p.cover.hp <= 0) p.cover = null;
    }
    if (p.classId === 'techno') {
      p.circuitCd = Math.max(0, (p.circuitCd || 0) - dt);
      this._updateSuite(dt, 0);
      if (p.talents.eng_pair) this._updateSuite(dt, 1);
      this._updateWires(dt);
    }
    if (p.classId === 'pyro') this._updateFireWave(dt);
    if (p.classId !== 'cryo_sniper') return;
    if (p.talents.ice_cold) this._chillAround(dt);
    var was = p.charge || 0;
    p.chargeGap = Math.max(0, (p.chargeGap || 0) - dt);
    p.driveTime = p.isMoving ? (p.driveTime || 0) + dt : Math.max(0, (p.driveTime || 0) - dt);
    var held = IS.CREW_PERKS.hold_breath;
    p.holds = !p.isMoving && p.hasPerk('gunner', 'hold_breath') && !this._findNearestEnemy(p.x, p.y, held.far);
    if (!p.isMoving) p.charge = Math.min(1, was + dt / rule.time * (p.holds ? held.rate : 1));
    else if (p.driveTime > p.card('ice_head', 'time')) p.charge = 0;
    if (!p.charge) p.chargePower = 1;
    if (p.charge > 0.4 && this._findNearestEnemy(p.x, p.y, 600)) this.wayWorked = true;
    if (p.charge >= 1 && was < 1) IS.Sound.playCharged();
  };

  Game.prototype._raiseCover = function () {
    var p = this.player, rule = IS.WAYS.paladin;
    var ep = this.map.getEagleWorldPos();
    p.cover = {
      left: rule.time, time: rule.time, hp: Math.round(p.stats.maxHp * rule.share), eagleHp: Math.round(this.eagleMaxHp * rule.eagle * (p.card('pal_far', 'eagle') || 1)),
      near: !!p.talents.pal_far || U.dist(p.x, p.y, ep.x, ep.y) < rule.reach
    };
    this.wayWorked = true;
  };

  // Огненный след: places of one and the same fire on the way of the ram
  Game.prototype._trailFire = function () {
    var p = this.player, rule = IS.CREW_PERKS.fire_trail, last = p.trail;
    if (last && U.dist(last.x, last.y, p.x, p.y) < rule.gap) return;
    var id = last ? last.id : (this.fireSeq = (this.fireSeq || 0) + 1);
    p.trail = { x: p.x, y: p.y, id: id };
    this._burnGround(p.x, p.y, rule.radius, rule.time, rule.share, id);
  };

  // Широкий отвал: those beside the way of the ram are pushed off it
  Game.prototype._plowAside = function (dt) {
    var p = this.player, reach = p.card('pal_plow', 'reach'), step = p.card('pal_plow', 'speed') * dt, stun = p.card('pal_plow', 'stun');
    this.enemies.forEach(function (e) {
      if (e.hp <= 0 || e.tier === 'boss') return;
      var side = p.plowed[e.uid]; // once touched, it flies aside until the ram is over
      if (!side) {
        if (U.dist(p.x, p.y, e.x, e.y) > p.radius + e.radius + reach) return;
        side = p.plowed[e.uid] = (e.y - p.y) * p.dashDirX - (e.x - p.x) * p.dashDirY >= 0 ? 1 : -1;
      }
      this._moveTank(e, -p.dashDirY * side * step, p.dashDirX * side * step, false);
      e.stunTimer = Math.max(e.stunTimer, stun);
      if (Math.random() < 0.3) this.spawnParticles(e.x, e.y, '#c9b28a', 2, 80);
    }, this);
  };

  // Небесный таран: a flash at the end of the ram
  Game.prototype._ramFlash = function () {
    var p = this.player, reach = p.card('pal_sky', 'reach'), stun = p.card('pal_sky', 'stun');
    this.spawnShockRing(p.x, p.y, reach, '#ffe9a0');
    this.spawnShockRing(p.x, p.y, reach * 0.6, '#ffffff');
    this.spawnBlast(p.x, p.y, reach, 'holy');
    this.shakeScreen(0.35);
    IS.Sound.playSkill('nova');
    this.enemies.forEach(function (e) {
      if (e.hp <= 0 || U.dist(p.x, p.y, e.x, e.y) > reach + e.radius) return;
      if (e.tier === 'boss') {
        if (e.stunImmunity > 0) return;
        e.stunImmunity = 2.8;
      }
      e.stunTimer = Math.max(e.stunTimer, e.tier === 'boss' ? 0.35 : stun);
    });
  };

  // Отражение: a shell flies back from the shield to the one who fired it. Returns false when it goes on
  Game.prototype._mirror = function (pr, x, y, part) {
    var p = this.player, cover = p.cover;
    if (!cover || !(cover[part] > 0) || !p.talents.pal_mirror) return false;
    cover[part] -= Math.max(1, Math.round(pr.damage * p.card('pal_mirror', 'wear')));
    var from = pr.owner && pr.owner.hp > 0 ? Math.atan2(pr.owner.y - y, pr.owner.x - x) : pr.angle + Math.PI;
    pr.fromPlayer = true;
    pr.hitIds = {};
    this._aimShell(pr, from);
    pr.damage *= p.card('pal_mirror', 'power');
    pr.procCoeff = 0.3;
    pr.life = Math.max(pr.life, 1.6);
    pr.color = '#ffd84a';
    IS.Sound.playSteelHit();
    this.spawnParticles(pr.x, pr.y, '#ffe680', 6, 120);
    return true;
  };

  // Стужа: enemies near the standing tank grow cold and freeze. A boss is only slowed down
  Game.prototype._chillAround = function (dt) {
    var p = this.player, reach = p.card('ice_cold', 'reach'), time = p.card('ice_cold', 'time'), on = !p.isMoving && p.stillTime > 0.4;
    p.coldRing = U.clamp((p.coldRing || 0) + (on ? dt * 2.5 : -dt * 4), 0, 1);
    this.enemies.forEach(function (e) {
      e.cold = Math.max(0, (e.cold || 0) - dt * 0.5);
      if (!on || e.hp <= 0 || U.dist(p.x, p.y, e.x, e.y) > reach + e.radius) return;
      e.slowTimer = Math.max(e.slowTimer, 0.4);
      if (e.tier === 'boss' || e.stunImmunity > 0 || (e.cold += dt * 1.5) < time) return;
      e.cold = 0;
      e.stunTimer = Math.max(e.stunTimer, p.card('ice_cold', 'stun'));
      e.stunImmunity = e.stunTimer + 2;
      this.spawnParticles(e.x, e.y, '#9cf8ff', 10, 110);
      this.spawnShockRing(e.x, e.y, 34, '#80f4ff');
    }, this);
  };

  // Горячая земля: the place of a hit burns
  Game.prototype._scorch = function (x, y) {
    var p = this.player, radius = p.card('pyro_ground', 'radius'), time = p.card('pyro_ground', 'time');
    if (!radius || this.time < this.scorchAt) return;
    this.scorchAt = this.time + 0.25;
    var near = this.fires.find(function (f) { return f.ground && U.dist(f.x, f.y, x, y) < radius * 0.8; });
    if (near) near.life = Math.max(near.life, near.maxLife * 0.8);
    else this._burnGround(x, y, radius, time, p.card('pyro_ground', 'share')).ground = true;
  };

  // share: of the burning that a shell of the tank gives
  Game.prototype._burnGround = function (x, y, radius, time, share, fireId) {
    var f = { x: x, y: y, radius: radius, life: time, maxLife: time, dps: Math.max(1, Math.round(this._gunStrength() * IS.WAYS.pyro.fire * 0.45 * share)) };
    if (fireId) f.id = fireId;
    this.fires.push(f);
    if (this.fires.length > 14) this.fires.shift();
    return f;
  };

  // Огненный вал: a crowd on fire sends a wave of fire from the tank over the field
  Game.prototype._updateFireWave = function (dt) {
    var p = this.player, w = this.fireWave, self = this;
    this.waveCd = Math.max(0, this.waveCd - dt);
    if (!w) {
      if (!p.talents.pyro_wave || this.waveCd > 0) return;
      if (this.enemies.filter(function (e) { return e.hp > 0 && e.burnTimer > 0; }).length < p.card('pyro_wave', 'crowd')) return;
      this.waveCd = p.card('pyro_wave', 'again');
      this.fireWave = { x: p.x, y: p.y, r: 24, hit: {} };
      this.shakeScreen(0.4);
      IS.Sound.playExplosion(true);
      return;
    }
    w.r += p.card('pyro_wave', 'speed') * dt;
    var burn = Math.max(1, Math.round(this._gunStrength() * IS.WAYS.pyro.fire * 0.45 * p.card('pyro_wave', 'share')));
    this.enemies.forEach(function (e) {
      if (e.hp <= 0 || w.hit[e.uid] || U.dist(w.x, w.y, e.x, e.y) > w.r + e.radius) return;
      w.hit[e.uid] = true;
      e.burnTimer = Math.max(e.burnTimer, IS.WAYS.pyro.time);
      e.burnDps = Math.max(e.burnDps, burn);
      if (!w.id) {
        self._light(e);
        w.id = e.fireId;
      } else self._light(e, w.id);
      self.spawnParticles(e.x, e.y, '#ff8533', 5, 90);
    });
    if (w.r >= p.card('pyro_wave', 'reach')) this.fireWave = null;
  };

  // Проводка hits those who cross the current, Ремонтный рукав repairs the tank beside a turret that has dug in
  Game.prototype._updateWires = function (dt) {
    var p = this.player, self = this, reach = p.card('eng_wire', 'reach');
    var arm = p.hp > 0 && p.hp < p.stats.maxHp && p.talents.eng_arm && this.turrets.find(function (t) {
      return t.suite && t.hp > 0 && t.dug >= 1 && U.dist(t.x, t.y, p.x, p.y) < p.card('eng_arm', 'reach');
    });
    p.armFrom = arm || null;
    if (arm) p.hp = Math.min(p.stats.maxHp, p.hp + p.stats.maxHp * p.card('eng_arm', 'heal') * dt);
    this.wires = reach ? this.turrets.filter(function (t) {
      return !t.body && t.hp > 0 && U.dist(t.x, t.y, p.x, p.y) < reach && self.map.hasLineOfSight(p.x, p.y, t.x, t.y);
    }).map(function (t) { return { x1: p.x, y1: p.y, x2: t.x, y2: t.y }; }) : [];
    if (!this.wires.length || (this.wireTimer -= dt) > 0) return;
    this.wireTimer = 0.25;
    var dmg = Math.max(1, Math.round(this._gunStrength() * p.card('eng_wire', 'share') * 0.25));
    this.enemies.slice().forEach(function (e) {
      if (e.hp <= 0 || !self.wires.some(function (w) { return U.segDist(e.x, e.y, w.x1, w.y1, w.x2, w.y2) < e.radius + 6; })) return;
      self.spawnParticles(e.x, e.y, '#c3a6ff', 5, 110);
      e.takeDamage(dmg * (e.tier === 'boss' ? p.stats.bossAltarDmgMult || 1 : 1), false, self, true);
    });
  };

  // Приманка: the turret that an enemy aims at instead of the tank
  Game.prototype._baitFor = function (e, dPlayer) {
    var best = null, bestD = Math.min(dPlayer, this.player.card('eng_bait', 'reach'));
    for (var i = 0; i < this.turrets.length; i++) {
      var t = this.turrets[i], d = U.dist(e.x, e.y, t.x, t.y);
      if (t.body || t.hp <= 0 || d >= bestD || !this.map.hasLineOfSight(e.x, e.y, t.x, t.y)) continue;
      best = t;
      bestD = d;
    }
    return best;
  };

  // Общий залп: turrets of the suite repeat the shells that the tank has just fired, each at its own target
  Game.prototype._salvo = function (from) {
    var p = this.player, self = this, shells = this.projectiles.slice(from).filter(function (pr) { return !pr.mirrored; }), way = IS.GUN_WAYS.beam;
    this.turrets.forEach(function (t) {
      if (!t.suite || t.hp <= 0) return;
      t.salvoAt = self.time;
      var foe = self._findNearestEnemy(t.x, t.y, t.range, true);
      if (!foe) return;
      var aim = Math.atan2(foe.y - t.y, foe.x - t.x), far = U.dist(t.x, t.y, foe.x, foe.y);
      var share = (p.currentTimer > 0 ? IS.CREW_PERKS.double_current.rate : 1) * p.card('eng_salvo', 'share') * (t.nth ? p.card('eng_pair', 'share') : 1) * (t.dug >= 1 ? 1 : 0.6);
      t.angle = aim;
      t.muzzleFlash = 0.06;
      if (p.stats.cannonStyle === 'beam') {
        var ray = self._castBeam(t.x, t.y, aim, way.reach), x = t.x + Math.cos(aim) * ray.len, y = t.y + Math.sin(aim) * ray.len;
        self.beamFlashes.push({ x1: t.x, y1: t.y, x2: x, y2: y, life: 0.12, maxLife: 0.12, color: way.color, width: 3.5 });
      }
      shells.forEach(function (pr) {
        var copy = Object.assign(Object.create(IS.Projectile.prototype), pr, { hitIds: {}, missed: false, stray: true, turret: true, by: t, charged: false, damage: pr.damage * share, procCoeff: pr.procCoeff * 0.4, vampiric: false });
        copy.x = ray ? x : t.x + Math.cos(aim) * 14;
        copy.y = ray ? y : t.y + Math.sin(aim) * 14;
        self._aimShell(copy, aim + U.angleDiff(p.turretAngle, pr.angle));
        if (pr.reach) copy.reach = far;
        if (pr.lob) {
          copy.lob = { x0: copy.x, y0: copy.y, x: foe.x, y: foe.y };
          copy.life = copy.maxLife = 0.28 + far / 650;
        }
        self.projectiles.push(copy);
      });
    });
  };

  // The enemy burns with a new fire, or with the one that jumped over. The same fire never lights
  // one enemy twice, so a crowd does not burn for ever.
  Game.prototype._light = function (en, fireId) {
    if (this.player.classId !== 'pyro') return;
    if (!fireId) this.fireSeq = (this.fireSeq || 0) + 1;
    en.fireId = fireId || this.fireSeq;
    IS.Contracts.note(this, 'burn', { now: this.enemies.filter(function (e) { return e.hp > 0 && e.burnTimer > 0; }).length });
    if (this.player.talents.pyro_panic && en.tier !== 'boss' && !(en.calmTimer > 0)) {
      en.panicTimer = this.player.card('pyro_panic', 'time');
      en.calmTimer = 5; // not again before that, or a fire would silence them for good
    }
  };

  // Fire jumps to those who stand close, not through walls
  Game.prototype._spreadFire = function (en, dt) {
    var rule = IS.WAYS.pyro, reach = rule.reach + this.player.card('pyro_sparks', 'reach'), over = !!this.player.talents.pyro_sparks;
    en.fireAge = (en.fireAge || 0) + dt;
    if (en.fireAge < rule.every) return;
    en.fireAge = 0;
    for (var i = 0; i < this.enemies.length; i++) {
      var o = this.enemies[i];
      if (o === en || o.hp <= 0 || (o.fireId || 0) >= en.fireId) continue;
      if (U.dist(o.x, o.y, en.x, en.y) > reach + o.radius + en.radius || (!over && !this.map.hasLineOfSight(en.x, en.y, o.x, o.y))) continue;
      if (o.burnTimer <= 0) {
        this.fireJumps.push({ x1: en.x, y1: en.y, x2: o.x, y2: o.y, life: 0.3, maxLife: 0.3 });
        this.spawnParticles(o.x, o.y, '#ff8533', 6, 90);
        o.fireAge = 0;
        this.wayWorked = true;
      }
      o.burnTimer = Math.max(o.burnTimer, rule.time);
      o.burnDps = Math.max(o.burnDps, Math.round(en.burnDps * rule.fade));
      this._light(o, en.fireId);
    }
  };

  // The turret on tracks goes the way the tank went, so it never gets stuck and never blocks anybody
  Game.prototype._updateSuite = function (dt, nth) {
    var p = this.player, rule = IS.WAYS.techno, s = p.stats, trail = this.suiteTrail[nth], self = this, timer = nth ? 'mateTimer' : 'suiteTimer';
    var gap = rule.gap * (1 + nth);
    if (p.dead) return;
    var t = this.turrets.find(function (q) { return q.suite && (q.nth || 0) === nth; });
    var maxHp = Math.round(rule.hp + s.maxHp * rule.hpShare);
    if (!t) {
      if (this[timer] > 0 && (this[timer] -= dt) > 0) return;
      t = new IS.SentryTurret(p.x, p.y, 1, 1);
      // Beside the tank, where there is room
      [Math.PI, 2.4, -2.4, Math.PI / 2, -Math.PI / 2, 0].some(function (side) {
        var x = p.x + Math.cos(p.hullAngle + side) * rule.gap, y = p.y + Math.sin(p.hullAngle + side) * rule.gap;
        if (self._collidesMap(x, y, 14, false, false, false)) return false;
        t.x = x;
        t.y = y;
        return true;
      });
      Object.assign(t, { suite: true, nth: nth, radius: 11, dug: 0, hull: p.hullAngle, angle: p.turretAngle, hp: maxHp, maxHp: maxHp });
      this.turrets.push(t);
      trail.length = 0;
      this.spawnParticles(t.x, t.y, '#b69cff', 12, 90);
    }
    if (t.maxHp !== maxHp) {
      t.hp = Math.max(1, Math.round(t.hp * maxHp / t.maxHp));
      t.maxHp = maxHp;
    }
    t.damage = Math.max(1, Math.round(this._gunStrength() * rule.damage * rule.dug * (1 + (s.turretDmgBonus || 0)) * (nth ? p.card('eng_pair', 'share') : 1)));

    var last = trail[trail.length - 1];
    if (!last || U.dist(last.x, last.y, p.x, p.y) >= 8) trail.push({ x: p.x, y: p.y });
    var way = U.dist(t.x, t.y, trail[0].x, trail[0].y) + (trail.length - 1) * 8, going = way > gap;
    var step = Math.max(s.moveSpeed * 1.15, way * 1.6) * dt;
    while (going && step > 0 && trail.length) {
      var to = trail[0], d = U.dist(t.x, t.y, to.x, to.y);
      // A wall was put on the way, or a loaded game stands behind one: it appears beside the tank
      if (this.map.isSolidForTank(Math.floor(to.x / TS), Math.floor(to.y / TS)) || (d > 40 && !this.map.hasLineOfSight(t.x, t.y, to.x, to.y))) {
        t.x = p.x;
        t.y = p.y;
        trail.length = 0;
        break;
      }
      if (d > 1) t.hull = U.lerpAngle(t.hull, Math.atan2(to.y - t.y, to.x - t.x), Math.min(1, dt * 10));
      if (d <= step) {
        t.x = to.x;
        t.y = to.y;
        trail.shift();
      } else {
        t.x += (to.x - t.x) / d * step;
        t.y += (to.y - t.y) / d * step;
      }
      step -= d;
    }
    var was = t.dug;
    t.dug = U.clamp(t.dug + (!going && p.stillTime > 0.3 ? dt / rule.settle : -dt / 0.15), 0, 1);
    if (t.dug >= 1 && was < 1) this.spawnParticles(t.x, t.y, '#b8a894', 8, 70);
    if (this._findNearestEnemy(t.x, t.y, t.range)) this.wayWorked = true;
  };

  // The charged shot of the sniper: through everybody on its line, up to a wall. It breaks no walls.
  // It waits in the barrel until somebody is on the line, so it is never shot into nothing.
  Game.prototype._fireCharged = function () {
    var p = this.player, over = p.card('ice_wall', 'reach'), a = p.turretAngle, cos = Math.cos(a), sin = Math.sin(a), reach = 0;
    var out = over ? 20 : this._barrelOut(a), x = p.x + cos * out, y = p.y + sin * out, mult = ((this.activeRift && this.activeRift.mods) || {}).playerDmgMult || 1;
    if (over) reach = over; // through walls, but not at those who are off the screen
    else while (reach < 1000 && !this.map.isSolidForBullet(Math.floor((x + cos * reach) / TS), Math.floor((y + sin * reach) / TS)) &&
      !this._wallStops(x + cos * reach, y + sin * reach, x + cos * (reach + 12), y + sin * (reach + 12))) reach += 12; // nor through the wall of a shield bearer
    var last = 0, lastUid = null;
    var onLine = this.enemies.concat(this.altars).filter(function (e) {
      var along = (e.x - x) * cos + (e.y - y) * sin;
      var hit = e.hp > 0 && along > -10 && along < reach && Math.abs((e.y - y) * cos - (e.x - x) * sin) < e.radius + 5;
      if (hit && e.tier && along >= last) {
        last = along;
        lastUid = e.uid;
      }
      return hit;
    });
    if (!onLine.length) return;
    p.charge = 0;
    this.beamFlashes.push({ x1: x, y1: y, x2: x + cos * reach, y2: y + sin * reach, life: 0.32, maxLife: 0.32, color: '#8ef6ff', width: 9 });
    this.projectiles.push(new IS.Projectile({
      x: x, y: y, vx: cos * 1500, vy: sin * 1500, radius: 7, fromPlayer: true, owner: p,
      damage: this._gunStrength() * IS.WAYS.cryo_sniper.power * mult * (p.chargePower || 1),
      pierce: 999, chill: true, procCoeff: 0.5, style: 'frost', life: over ? over / 1500 : 0.7, ghost: !!over, color: '#8ef6ff'
    }));
    var shot = this.projectiles[this.projectiles.length - 1];
    shot.charged = true;
    shot.lastUid = lastUid; // Осколки: it breaks at the last one on the line
    p.chargePower = 1;
    p.recoil = 11;
    this.spawnShockRing(x, y, 34, '#8ef6ff');
    IS.Sound.playShot('rail');
  };

  Game.prototype._firePlayerPrimary = function () {
    var p = this.player;
    var s = p.stats;
    var rofBoost = p.overchargeTimer > 0 ? 1.65 : 1.0;
    if (p.clockTimer > 0) rofBoost *= 1.35;
    if (p.cover && p.hasPerk('commander', 'behind_shield')) rofBoost *= IS.CREW_PERKS.behind_shield.rate;
    if (p.hasTrophy('flywheel')) rofBoost *= 1 + Math.min(0.3, p.flywheel * 0.02);
    var shotInterval = 1 / Math.max(0.5, s.finalRof * rofBoost);
    p.fireTimer = Math.max(0.016, p.fireTimer + shotInterval);
    p.recoil = s.cannonStyle === 'beam' ? 1 : s.rapid ? 2.5 : 6;
    p.muzzleFlash = 0.06;

    var count = s.projCount || 1;
    var spread = s.spread || 0;
    var out = this._barrelOut(p.turretAngle);
    var muzzleX = p.x + Math.cos(p.turretAngle) * out;
    var muzzleY = p.y + Math.sin(p.turretAngle) * out;

    var color = '#ffcf5c';
    if (s.cannonStyle === 'lightning') color = '#75dcff';
    else if (s.cannonStyle === 'plasma') color = '#b07cff';
    else if (s.cannonStyle === 'frost' || s.cannonStyle === 'drill') color = '#7af5ff';
    else if (s.cannonStyle === 'acid') color = '#8eff47';
    else if (s.cannonStyle === 'shotgun') color = '#ffb84d';
    else if (s.cannonStyle === 'gatling') color = '#ffe875';
    else if (s.cannonStyle === 'flame') color = '#ff6b2b';
    else if (s.cannonStyle === 'rail') color = '#a3e4ff';
    else if (s.cannonStyle === 'heavy') color = '#ff9c3b';
    var way = IS.GUN_WAYS[s.cannonStyle] || null;
    if (way) color = way.color;

    var rm = (this.activeRift && this.activeRift.mods) || {};
    var pDmgMult = rm.playerDmgMult || 1.0;
    var extraRico = rm.mirrorRicochet ? 2 : 0;
    var sc = s.setCounts || {};
    var style = s.cannonStyle || 'standard';
    var isMythicGun = !!(p.equipment.cannon && p.equipment.cannon.rarity === 'mythic');
    p.setShotCounter = (p.setShotCounter || 0) + 1;

    // Citadel 2/4: +22% dmg near Eagle & every 3rd shot heals Eagle +12 HP!
    if (sc.citadel >= 2) {
      if (p.nearEagleBuff) pDmgMult *= 1.22;
      if (p.setShotCounter % 3 === 0 && this.eagleHp < this.eagleMaxHp) {
        this._mendEagle(12);
        var ewp = this.map.getEagleWorldPos();
        this.spawnParticles(ewp.x, ewp.y, '#ffd85e', 4, 65);
      }
    }

    if (p.nearEagleBuff && p.hasPerk('commander', 'banner')) pDmgMult *= IS.CREW_PERKS.banner.gun;
    // Trophies that change the strength of a shot
    if (p.hasTrophy('anchor')) {
      if (p.stillTime >= 1) pDmgMult *= 1.3;
      else if (p.isMoving) pDmgMult *= 0.9;
    }
    if (p.hasTrophy('brink') && p.hp < s.maxHp / 3) pDmgMult *= 1.4;
    if (p.hasTrophy('feather')) pDmgMult *= this.eagleHp >= this.eagleMaxHp * IS.EAGLE_RULES.cracked ? 1.15 : 0.9; // as his picture shows it
    if (p.hasTrophy('seal')) pDmgMult *= 1 + 0.05 * p.sealed;
    if (p.hasTrophy('purse')) pDmgMult *= 1 + 0.02 * Math.min(15, Math.floor(p.gold / 100));
    if (p.surge) {
      p.surge = false;
      pDmgMult *= 3;
    }
    if (p.hasTrophy('rod') && p.setShotCounter % 5 === 0) this._rodStrike(s.finalDmg * (s.projCount || 1) * pDmgMult);
    if (p.hasTrophy('stern')) {
      this.projectiles.push(new IS.Projectile({
        x: p.x - Math.cos(p.turretAngle) * 20, y: p.y - Math.sin(p.turretAngle) * 20,
        vx: -Math.cos(p.turretAngle) * s.projSpeed, vy: -Math.sin(p.turretAngle) * s.projSpeed,
        fromPlayer: true, owner: p, damage: s.finalDmg * pDmgMult * 0.7, brickPower: 1, procCoeff: 0.5, style: style, color: color
      }));
      pDmgMult *= 0.9;
    }
    if (p.hasTrophy('furnace')) this._feedFurnace(s.finalDmg * (s.projCount || 1) * pDmgMult);

    // Railgun instant electromagnetic laser beam flash along aim vector!
    if (style === 'rail' || (isMythicGun && style === 'lightning')) {
      var bx = muzzleX, by = muzzleY;
      var stepX = Math.cos(p.turretAngle) * 18, stepY = Math.sin(p.turretAngle) * 18;
      for (var bi = 0; bi < 28; bi++) {
        bx += stepX; by += stepY;
        var bc = Math.floor(bx / TS), br = Math.floor(by / TS);
        if (this.map.getTile(bc, br) === T.STEEL) break;
      }
      this.beamFlashes.push({
        x1: muzzleX, y1: muzzleY, x2: bx, y2: by,
        life: 0.22, maxLife: 0.22,
        color: isMythicGun ? '#ff8ff0' : '#7ef5ff',
        width: isMythicGun ? 6.5 : 4.5
      });
    }

    // A flame goes through four by itself; what skills, runes and gifts add comes on top
    var ownPierce = ((p.equipment.cannon && p.equipment.cannon.stats) || {}).pierce || 0;
    var flamePierce = Math.max(ownPierce, 4) + Math.max(0, s.pierce - ownPierce);
    var fireCount = style === 'flame' ? Math.max(count, 2) : count;
    var fireSpread = style === 'flame' ? Math.max(spread, 0.14) : spread;
    var perpX = -Math.sin(p.turretAngle);
    var perpY = Math.cos(p.turretAngle);
    // Flame and cannons with a wide spread of their own (buckshot, ice shards, some uniques) open like a fan.
    // Other volleys fly side by side: in a fan, two shells passed on both sides of the target
    var isFan = style === 'flame' || spread >= 0.14;

    // One shot does not break a whole brick, the talent does
    var volley = (p.talents || {}).wallbreaker ? null : {};
    if (style === 'beam') {
      p.beam = { life: 0.2, rays: [], heat: p.beam ? p.beam.heat : 0, on: p.beam ? p.beam.on : 0 };
      // Warmed by what the barrel looks at, however many beams there are
      var look = this._castBeam(muzzleX, muzzleY, p.turretAngle, way.reach), back = this._mirrorRay(muzzleX, muzzleY, p.turretAngle, look);
      this._warmBeam(p.beam, look.en || (back && back.en), shotInterval);
    }
    var firstShell = this.projectiles.length;
    for (var i = 0; i < fireCount; i++) {
      var lane = i - (fireCount - 1) / 2;
      var offAngle = fireCount === 1 ? 0 : (isFan ? (lane / (fireCount - 1)) * fireSpread * 2 : lane * 0.006);
      var jitter = style === 'flame' ? U.rand(-0.07, 0.07) : (style === 'gatling' ? U.rand(-0.03, 0.03) : U.rand(-0.014, 0.014));
      var ang = p.turretAngle + offAngle + jitter;
      var isCrit = Math.random() * 100 < s.critChance;
      var flameSplit = (style === 'flame' && fireCount > count) ? (count / fireCount) : 1;
      var dmg = s.finalDmg * flameSplit * pDmgMult * (isCrit ? (s.critDmg / 100) : 1);

      // Barrel origin offsets so Twin fires two distinct parallel streams & Gatling rotates barrels!
      // A volley is never wider than a tank
      var latOff = isFan ? 0 : lane * Math.min(style === 'twin' ? 11 : 9, 27 / Math.max(1, fireCount - 1));
      if (style === 'gatling') {
        latOff += Math.sin(p.setShotCounter * 1.6) * 4.5;
      } else if (style === 'flame') {
        latOff = U.rand(-4, 4);
      }
      var sx = muzzleX + perpX * latOff;
      var sy = muzzleY + perpY * latOff;
      var pSpd = style === 'flame' ? s.projSpeed * U.rand(0.92, 1.16) : s.projSpeed;
      var pRad = (style === 'heavy' || style === 'drill' ? 7.8 : (style === 'flame' ? 6.5 : (style === 'gatling' || style === 'shotgun' ? 3.8 : 4.8))) + (s.projSizeBonus || 0);
      if (way) pRad = way.radius + (s.projSizeBonus || 0);
      if (style === 'ball' && p.hasPerk('gunner', 'ap_shells')) pRad = Math.min(IS.GUN_PERKS.ball.ap_shells.most, pRad * IS.GUN_PERKS.ball.ap_shells.size); // never larger than a tank
      var missed = false, mirror = null;
      var life = style === 'flame' ? 0.56 : (style === 'shotgun' ? 0.95 : (style === 'gatling' ? 1.35 : 2.1)), lob = null;
      if (way) life = way.life;
      var aim = U.dist(p.x, p.y, this.mouse.worldX, this.mouse.worldY);
      if (style === 'mortar') {
        var far = U.clamp(aim, way.near, way.far), side = lane * 48;
        lob = { x0: sx, y0: sy, x: p.x + Math.cos(p.turretAngle) * far + perpX * side, y: p.y + Math.sin(p.turretAngle) * far + perpY * side };
        life = 0.28 + far / 650;
      } else if (style === 'beam') {
        var ray = this._castBeam(sx, sy, ang, way.reach);
        dmg *= way.cold + way.heat * p.beam.heat;
        p.beam.rays.push({ lat: latOff, off: offAngle, len: ray.len, hit: ray.hit });
        mirror = this._mirrorRay(sx, sy, ang, ray);
        if (mirror) p.beam.rays.push(mirror);
        missed = !ray.hit; // turrets of a common salvo repeat it at their own targets
        if (missed && !p.talents.eng_salvo) continue;
        // The shell of a beam is born at its end, so it hits as any other
        sx += Math.cos(ang) * ray.len;
        sy += Math.sin(ang) * ray.len;
      }

      var baseProc = IS.WEAPON_PROC_COEFF[s.rapid ? 'gatling' : style] || 0.8;
      var procCoeff = +(baseProc / Math.max(1, fireCount * 0.65)).toFixed(3);

      var hot = !!this.wonder && this.wonder.hot > 0; // from the great anvil, js/wonders.js
      if (hot) this.wonder.hot--;
      this.projectiles.push(new IS.Projectile({
        x: sx,
        y: sy,
        vx: Math.cos(ang) * pSpd,
        vy: Math.sin(ang) * pSpd,
        radius: pRad,
        fromPlayer: true,
        owner: p,
        damage: dmg,
        isCrit: isCrit,
        brickPower: s.brickPower,
        volley: volley,
        canBreakSteel: !!(isCrit && s.critBreaksSteel),
        splash: s.splash,
        pierce: style === 'disc' || style === 'ball' ? 99 : style === 'flame' ? flamePierce : s.pierce,
        ricochet: (s.ricochet || 0) + extraRico,
        burn: s.burn || hot,
        chill: s.chill,
        critFreeze: s.critFreeze,
        acid: s.acid,
        drill: s.drill,
        knockback: s.knockback,
        procCoeff: procCoeff,
        chainLightning: s.chainLightning,
        style: style,
        isMythic: isMythicGun,
        drag: style === 'flame' ? 2.2 : 0,
        growRate: style === 'flame' ? 24 : 0,
        life: life,
        way: way,
        lob: lob,
        reach: style === 'shard' ? Math.max(90, aim) : 0,
        color: color
      }));
      if (missed) this.projectiles[this.projectiles.length - 1].missed = true;
      // The second part of the beam is a shell of its own, so neither of them bounces as others do: it would hit twice
      if (mirror) this.projectiles[this.projectiles.length - 1].ricochetLeft = 0;
      if (mirror && mirror.hit) {
        var second = Object.assign(Object.create(IS.Projectile.prototype), this.projectiles[this.projectiles.length - 1], {
          x: mirror.x + Math.cos(mirror.angle) * mirror.len, y: mirror.y + Math.sin(mirror.angle) * mirror.len, hitIds: {}, damage: dmg * IS.GUN_PERKS.beam.ricochet_shot.share, mirrored: true
        });
        this._aimShell(second, mirror.angle);
        this.projectiles.push(second);
      }
    }
    if (p.talents.eng_salvo) {
      this._salvo(firstShell);
      this.projectiles = this.projectiles.filter(function (pr) { return !pr.missed; });
    }

    // Abyss 4/4: Эхо Пустоты — every 4th shot launches a phantom triple volley passing through walls & enemies!
    if (sc.abyss >= 4 && p.setShotCounter % 4 === 0) {
      for (var ph = -1; ph <= 1; ph++) {
        var phAng = p.turretAngle + ph * 0.14;
        this.projectiles.push(new IS.Projectile({
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(phAng) * (s.projSpeed * 1.15),
          vy: Math.sin(phAng) * (s.projSpeed * 1.15),
          radius: 5.5,
          fromPlayer: true,
          owner: p,
          damage: Math.round(s.finalDmg * pDmgMult * 1.30),
          isCrit: true,
          brickPower: 0,
          pierce: 12,
          ghost: true,
          color: '#d175ff',
          life: 1.5
        }));
      }
      this.spawnParticles(muzzleX, muzzleY, '#d175ff', 8, 120);
    }

    IS.Sound.playShot(s.rapid && style !== 'beam' ? 'gatling' : s.cannonStyle);
    if (style !== 'beam') this.spawnParticles(muzzleX, muzzleY, color, s.cannonStyle === 'gatling' ? 2 : 5, 95);

    // Eject spinning brass shell casing sideways from turret!
    if (s.cannonStyle !== 'lightning' && s.cannonStyle !== 'plasma' && s.cannonStyle !== 'frost' && s.cannonStyle !== 'flame' && !way) {
      var ejectAng = p.turretAngle + Math.PI / 2 + U.rand(-0.35, 0.35);
      var spd = U.rand(55, 105);
      this.casings.push({
        x: p.x + Math.cos(ejectAng) * 8,
        y: p.y + Math.sin(ejectAng) * 8,
        vx: Math.cos(ejectAng) * spd,
        vy: Math.sin(ejectAng) * spd,
        z: 10,
        vz: U.rand(45, 85),
        angle: Math.random() * Math.PI * 2,
        vAngle: U.rand(-14, 14),
        life: 6.5,
        maxLife: 6.5
      });
      if (this.casings.length > 70) this.casings.shift();
    }
  };

  // ==================== SKILLS ====================
  // Every 6th shot adds a mortar shell. Fast guns would drop several in a second:
  // they get one with the strength of all.
  Game.prototype._feedFurnace = function (dmg) {
    var p = this.player;
    p.furnaceShots = (p.furnaceShots || 0) + 1;
    if (p.furnaceShots < 6 || this.time < (p.furnaceReady || 0)) return;
    var mx = this.mouse.worldX, my = this.mouse.worldY;
    var target = this._findNearestEnemy(mx, my, 90);
    if (target) { mx = target.x; my = target.y; }
    var d = U.dist(p.x, p.y, mx, my), k = d > 460 ? 460 / d : 1;
    this.mortars.push(new IS.MortarStrike({
      x: p.x + (mx - p.x) * k, y: p.y + (my - p.y) * k, radius: 70, delay: 0.7,
      damage: Math.round(dmg * p.furnaceShots / 6), fromPlayer: true, brickPower: 3
    }));
    p.furnaceShots = 0;
    p.furnaceReady = this.time + 0.9;
    IS.Sound.playSkill('mortar');
  };

  // Every fifth shot: lightning from the tank into the nearest enemy and on to two more
  Game.prototype._rodStrike = function (dmg) {
    var p = this.player, en = this._findNearestEnemy(p.x, p.y, 420);
    if (!en) return;
    this.lightningArcs.push({ x1: p.x, y1: p.y, x2: en.x, y2: en.y, life: 0.2, maxLife: 0.2 });
    this._doChainLightning(en, dmg * 0.8, 2);
    en.takeDamage(dmg * 0.8, false, this, true);
  };

  Game.prototype._dropRamMine = function () {
    var p = this.player;
    this.mines.push({ x: p.x, y: p.y, fromPlayer: true, damage: Math.round(p.stats.finalDmg * 1.6), life: 12 });
  };

  // Price of a skill in energy with trophies and sets: what is taken is what is shown
  Game.prototype.getSkillCost = function (skillId) {
    var p = this.player;
    var trophy = skillId === 'dash' ? (p.hasTrophy('sapper') ? 1.4 : 1) : (p.hasTrophy('clock') ? 1.25 : 1);
    return Math.max(1, Math.round(IS.SKILLS[skillId].cost * trophy * (p.stats.energyCostMult || 1)));
  };

  // With blood magic skills cost HP
  Game.prototype._getSkillHpCost = function () {
    return Math.max(8, Math.round(this.player.stats.maxHp * 0.08));
  };

  Game.prototype.canPaySkill = function (skillId) {
    var p = this.player;
    return p.stats.bloodMagic ? p.hp > this._getSkillHpCost() + 2 : p.energy >= this.getSkillCost(skillId);
  };

  Game.prototype._spendSkillCost = function (skillId) {
    var p = this.player;
    if (!this.canPaySkill(skillId)) return false;
    var clock = p.hasTrophy('clock') && skillId !== 'dash';
    if (skillId !== 'dash' && p.hasPerk('loader', 'double_current')) p.currentTimer = IS.CREW_PERKS.double_current.time;
    if (p.stats.bloodMagic) {
      var hpCost = this._getSkillHpCost();
      p.hp -= hpCost;
      this.addFloatingText(p.x, p.y - 14, '-' + hpCost + ' HP', '#ff4769', 11);
      if (clock) p.clockTimer = 3;
      return true;
    }
    p.energy -= this.getSkillCost(skillId);
    if (clock) p.clockTimer = 3;
    return true;
  };

  Game.prototype.castLoadoutSlot = function (slotIdx) {
    var p = this.player;
    if (!p || this.fightStands() || !IS.Lessons.open(this, 'skill' + (slotIdx + 1))) return;
    if (!p.isSkillSlotUnlocked(slotIdx)) {
      var req = IS.ACTIVE_SLOTS[slotIdx] ? IS.ACTIVE_SLOTS[slotIdx].unlockLevel : 2;
      this.addFloatingText(p.x, p.y - 24, say('Слот с уровня {n}', { n: req }), '#b8a894', 11);
      return;
    }
    var sid = p.skillLoadout[slotIdx];
    if (!sid) {
      this.ui.openCommandCenter('skills');
      return;
    }
    IS.Lessons.used(this, 'skill' + (slotIdx + 1));
    this.castSkillById(sid);
  };

  Game.prototype.castSkillById = function (skillId) {
    if (skillId === 'fan') this.castFan();
    else if (skillId === 'shield') this.castShield();
    else if (skillId === 'dash') this.castDash();
    else if (skillId === 'mortar') this.castMortar();
    else if (skillId === 'nova') this.castFrostNova();
    else if (skillId === 'turret') this.castTurret();
    else if (skillId === 'overcharge') this.castOvercharge();
  };

  Game.prototype.castFan = function () {
    var p = this.player;
    var sk = IS.SKILLS.fan;
    var rBonus = p.getSkillRank('fan') - 1;
    if (p.cooldowns.fan > 0 || !this._spendSkillCost('fan')) return;
    p.cooldowns.fan = sk.cooldown * (1 - (p.stats.cooldownReduction || 0));
    p.recoil = 8;
    p.muzzleFlash = 0.09;

    var riftDmgMult = (this.activeRift && this.activeRift.mods && this.activeRift.mods.playerDmgMult) || 1.0;
    var mult = (1 + p.stats.skillPower / 100) * (1 + rBonus * 0.18) * riftDmgMult;
    var shots = 5 + rBonus;
    var mid = (shots - 1) / 2;
    for (var i = 0; i < shots; i++) {
      var ang = p.turretAngle + (i - mid) * 0.15;
      var isCrit = Math.random() * 100 < p.stats.critChance;
      var dmg = p.stats.finalDmg * 1.15 * mult * (isCrit ? p.stats.critDmg / 100 : 1);
      this.projectiles.push(new IS.Projectile({
        x: p.x + Math.cos(ang) * this._barrelOut(ang),
        y: p.y + Math.sin(ang) * this._barrelOut(ang),
        vx: Math.cos(ang) * 450,
        vy: Math.sin(ang) * 450,
        radius: 5.5,
        fromPlayer: true,
        owner: p,
        damage: dmg,
        isCrit: isCrit,
        brickPower: 3,
        splash: 38 + rBonus * 4,
        burn: true,
        color: '#ff6e2e'
      }));
    }
    IS.Sound.playSkill('fan');
    p.gainCrewXp(10, this, 'loader');
  };

  Game.prototype.castShield = function () {
    var p = this.player;
    var sk = IS.SKILLS.shield;
    var rBonus = p.getSkillRank('shield') - 1;
    if (p.cooldowns.shield > 0 || !this._spendSkillCost('shield')) return;
    var baseCd = Math.max(4.5, sk.cooldown - rBonus * 0.8);
    p.cooldowns.shield = baseCd * (1 - (p.stats.cooldownReduction || 0)) * (p.hasTrophy('mirror') ? 1.3 : 1);
    p.shieldTimer = sk.duration + rBonus * 0.8;
    p.shieldHp = Math.round(p.stats.maxHp * 0.65 * (1 + rBonus * 0.35) * (1 + p.stats.skillPower / 100) * (1 + (p.stats.shieldPowerBonus || 0)));
    IS.Sound.playSkill('shield');
    p.gainCrewXp(12, this, 'loader');
    this.spawnParticles(p.x, p.y, '#73c2ff', 18, 130);
  };

  Game.prototype.castDash = function () {
    var p = this.player;
    var sk = IS.SKILLS.dash;
    var rBonus = p.getSkillRank('dash') - 1;
    var energyWas = p.energy;
    if (this.fightStands() || !IS.Lessons.open(this, 'dash')) return;
    if (p.cooldowns.dash > 0 || p.dashTimer > 0 || !this._spendSkillCost('dash')) return;
    IS.Lessons.used(this, 'dash');
    p.dashCost = energyWas - p.energy;
    p.surge = p.hasTrophy('surge');
    var totalDashCdr = Math.min(0.65, (p.stats.dashCdReduction || 0) + (p.stats.cooldownReduction || 0));
    var baseCd = Math.max(2.2, sk.cooldown - rBonus * 0.35);
    p.cooldowns.dash = Math.max(1.4, baseCd * (1 - totalDashCdr)) * (p.hasTrophy('saw') ? 1.4 : 1) * (p.hasTrophy('smoke') ? 1.3 : 1);
    if (p.hasTrophy('smoke')) p.smoke = { x: p.x, y: p.y, left: 3 };
    if (p.hasTrophy('sapper')) this._dropRamMine();
    p.dashTimer = 0.28;
    // The ram tears the chain of a harpooner
    for (var hk = 0; hk < this.enemies.length; hk++) {
      if (this.enemies[hk].trick === 'harpoon' && this.enemies[hk].trickOn) this._breakTrick(this.enemies[hk]);
    }
    p.dashHitSet = {};
    p.plowed = {};
    p.trail = null;
    p.dashMineTimer = 0;

    // Dash toward movement input, or toward turret aim if standing still
    var go = this._moveInput(), dx = go.x, dy = go.y;
    if (dx === 0 && dy === 0) {
      dx = Math.cos(p.turretAngle);
      dy = Math.sin(p.turretAngle);
    }
    p.dashDirX = dx;
    p.dashDirY = dy;
    p.hullAngle = Math.atan2(dy, dx);

    IS.Sound.playSkill('dash');
    IS.Gamepad.buzz('ram');
    p.gainCrewXp(8, this, 'driver');
    this.spawnParticles(p.x, p.y, '#ffaa3b', 16, 140);

    // Storm 2/4: Грозовой Рывок — shock ring of lightning + stun on Dash!
    if (p.stats.setCounts && p.stats.setCounts.storm >= 2) {
      this.spawnShockRing(p.x, p.y, 160, '#66d4ff');
      var sdmg = Math.round(p.stats.finalDmg * 1.15);
      for (var si = this.enemies.length - 1; si >= 0; si--) {
        var se = this.enemies[si];
        if (se && se.hp > 0 && U.dist(p.x, p.y, se.x, se.y) <= 160 + se.radius) {
          this.lightningArcs.push({ x1: p.x, y1: p.y, x2: se.x, y2: se.y, life: 0.22, maxLife: 0.22, color: '#66d4ff' });
          if (se.stunImmunity <= 0) {
            se.stunTimer = Math.max(se.stunTimer, se.tier === 'boss' ? 0.35 : 1.1);
            if (se.tier === 'boss') se.stunImmunity = 2.8;
          }
          se.takeDamage(sdmg, false, this, true);
        }
      }
    }
  };

  Game.prototype.castMortar = function () {
    var p = this.player;
    var sk = IS.SKILLS.mortar;
    var rBonus = p.getSkillRank('mortar') - 1;
    if (p.cooldowns.mortar > 0 || !this._spendSkillCost('mortar')) return;
    p.cooldowns.mortar = sk.cooldown * (1 - (p.stats.cooldownReduction || 0));

    var riftDmgMult = (this.activeRift && this.activeRift.mods && this.activeRift.mods.playerDmgMult) || 1.0;
    var tx = U.clamp(this.mouse.worldX, TS, this.map.width - TS);
    var ty = U.clamp(this.mouse.worldY, TS, this.map.height - TS);
    var dmg = Math.round(p.stats.finalDmg * 3.8 * (1 + rBonus * 0.24) * (1 + p.stats.skillPower / 100) * riftDmgMult);
    var rad = 95 + rBonus * 14;
    this.mortars.push(new IS.MortarStrike({
      x: tx,
      y: ty,
      radius: rad,
      delay: 0.92,
      damage: dmg,
      fromPlayer: true,
      canBreakSteel: true,
      brickPower: 5
    }));
    // Loader Tier 2 Perk: Twin Mortar!
    if (p.stats.twinMortar) {
      this.mortars.push(new IS.MortarStrike({
        x: U.clamp(tx + U.rand(-65, 65), TS, this.map.width - TS),
        y: U.clamp(ty + U.rand(-65, 65), TS, this.map.height - TS),
        radius: Math.round(rad * 0.9),
        delay: 1.22,
        damage: Math.round(dmg * 0.78),
        fromPlayer: true,
        canBreakSteel: true,
        brickPower: 5
      }));
    }
    IS.Sound.playSkill('mortar');
    p.gainCrewXp(16, this, 'loader');
  };

  Game.prototype.castFrostNova = function () {
    var p = this.player;
    var sk = IS.SKILLS.nova;
    var rBonus = p.getSkillRank('nova') - 1;
    if (p.cooldowns.nova > 0 || !this._spendSkillCost('nova')) return;
    p.cooldowns.nova = sk.cooldown * (1 - (p.stats.cooldownReduction || 0));
    p.frostNovaWave = 1.0;

    var radius = 230 + rBonus * 24;
    var riftDmgMult = (this.activeRift && this.activeRift.mods && this.activeRift.mods.playerDmgMult) || 1.0;
    var dmg = Math.round(p.stats.finalDmg * 1.9 * (1 + rBonus * 0.25) * (1 + p.stats.skillPower / 100) * riftDmgMult);
    var freezeDur = 2.6 + rBonus * 0.6;
    for (var i = this.enemies.length - 1; i >= 0; i--) {
      if (i >= this.enemies.length) i = this.enemies.length - 1;
      if (i < 0) break;
      var en = this.enemies[i];
      if (!en || en.hp <= 0) continue;
      if (U.dist(p.x, p.y, en.x, en.y) <= radius + en.radius) {
        en.slowTimer = Math.max(en.slowTimer, 4.5 + rBonus * 0.7);
        if (en.stunImmunity <= 0) {
          en.stunTimer = Math.max(en.stunTimer, en.tier === 'boss' ? (0.9 + rBonus * 0.15) : freezeDur);
          if (en.tier === 'boss') en.stunImmunity = 3.5;
        }
        en.takeDamage(dmg, false, this, true);
        this.spawnParticles(en.x, en.y, '#80f4ff', 10, 120);
      }
    }

    IS.Sound.playSkill('nova');
    p.gainCrewXp(14, this, 'loader');
    this.spawnParticles(p.x, p.y, '#8cf5ff', 28, 200);
  };

  Game.prototype.castTurret = function () {
    var p = this.player;
    var sk = IS.SKILLS.turret;
    var rBonus = p.getSkillRank('turret') - 1;
    if (p.cooldowns.turret > 0 || !this._spendSkillCost('turret')) return;
    p.cooldowns.turret = sk.cooldown * (1 - (p.stats.cooldownReduction || 0));

    var maxT = (p.stats.maxTurrets || 2) + (rBonus >= 3 ? 1 : 0);
    var tempCount = 0;
    for (var ti = 0; ti < this.turrets.length; ti++) {
      if (!this.turrets[ti].permanent && !this.turrets[ti].suite) tempCount++;
    }
    while (tempCount >= maxT) {
      var idx = this.turrets.findIndex(function (t) { return !t.permanent && !t.suite; });
      if (idx === -1) break;
      this.turrets.splice(idx, 1);
      tempCount--;
    }
    var riftDmgMult = (this.activeRift && this.activeRift.mods && this.activeRift.mods.playerDmgMult) || 1.0;
    var tDmg = Math.round(p.stats.finalDmg * 0.72 * (1 + rBonus * 0.26) * (1 + p.stats.skillPower / 100) * (1 + (p.stats.turretDmgBonus || 0)) * riftDmgMult);
    this.turrets.push(new IS.SentryTurret(p.x, p.y, tDmg, 14 + rBonus * 3));

    IS.Sound.playSkill('turret');
    p.gainCrewXp(14, this, 'loader');
    this.spawnParticles(p.x, p.y, '#ffd85e', 18, 120);
  };

  Game.prototype.castOvercharge = function () {
    var p = this.player;
    var sk = IS.SKILLS.overcharge;
    var rBonus = p.getSkillRank('overcharge') - 1;
    if (p.cooldowns.overcharge > 0 || !this._spendSkillCost('overcharge')) return;
    var baseCd = Math.max(8.0, sk.cooldown - rBonus * 1.2);
    p.cooldowns.overcharge = baseCd * (1 - (p.stats.cooldownReduction || 0));
    p.overchargeTimer = sk.duration + rBonus * 1.0;

    // Instant chain-lightning storm bolt hitting up to 5 enemies in 380px!
    var riftDmgMult = (this.activeRift && this.activeRift.mods && this.activeRift.mods.playerDmgMult) || 1.0;
    var stormDmg = Math.round(p.stats.finalDmg * 2.4 * (1 + rBonus * 0.25) * (1 + p.stats.skillPower / 100) * riftDmgMult);
    var hitCount = 0;
    for (var i = this.enemies.length - 1; i >= 0 && hitCount < 5 + Math.floor(rBonus / 2); i--) {
      if (i >= this.enemies.length) i = this.enemies.length - 1;
      if (i < 0) break;
      var en = this.enemies[i];
      if (!en || en.hp <= 0) continue;
      if (U.dist(p.x, p.y, en.x, en.y) <= 380) {
        this.lightningArcs.push({ x1: p.x, y1: p.y, x2: en.x, y2: en.y, life: 0.28, maxLife: 0.28 });
        en.takeDamage(stormDmg, true, this, true);
        hitCount++;
      }
    }

    IS.Sound.playSkill('overcharge');
    p.gainCrewXp(18, this, 'loader');
    this.spawnParticles(p.x, p.y, '#9be8ff', 28, 190);
  };

  // ==================== ACTIVE CREW TACTICAL ORDERS ([V] / Shift+V) ====================
  Game.prototype.getActiveCrewOrderId = function () {
    var list = this.runCrew;
    if (list.length === 0) return null;
    if (this.selectedCrewOrderId && list.indexOf(this.selectedCrewOrderId) !== -1) {
      return this.selectedCrewOrderId;
    }
    this.selectedCrewOrderId = list[0];
    return this.selectedCrewOrderId;
  };

  Game.prototype.cycleCrewOrder = function () {
    var list = this.runCrew;
    if (list.length <= 1) return;
    var cur = this.getActiveCrewOrderId();
    var idx = list.indexOf(cur);
    this.selectedCrewOrderId = list[(idx + 1) % list.length];
    var ord = IS.CREW_ORDERS && IS.CREW_ORDERS[this.selectedCrewOrderId];
    if (this.ui && ord) {
      this.ui.addLog(say('Приказ [V]: {name}', { name: ord.name }));
      this.ui.updateHud(true);
    }
  };

  Game.prototype.castCrewOrder = function () {
    var p = this.player;
    if (!p || p.dead || this.fightStands()) return false;
    var cid = this.getActiveCrewOrderId();
    if (!cid) {
      if (this.ui && IS.Lessons.open(this, 'crew')) this.ui.addLog(say('Приказы откроются на этаже 2'));
      return false;
    }
    if ((this.crewOrderCd || 0) > 0) return false;
    var ord = IS.CREW_ORDERS && IS.CREW_ORDERS[cid];
    if (!ord) return false;
    var riftDmgMult = (this.activeRift && this.activeRift.mods && this.activeRift.mods.playerDmgMult) || 1.0;
    IS.Lessons.used(this, 'crew');
    this.crewOrderCd = +(ord.cooldown * (1 - (p.stats.cooldownReduction || 0))).toFixed(2);

    if (cid === 'commander') {
      var best = this.activeBoss && this.activeBoss.hp > 0 ? this.activeBoss : null;
      if (!best) {
        var bestHp = 0;
        for (var i = 0; i < this.enemies.length; i++) {
          var e = this.enemies[i];
          if (e && e.hp > bestHp && U.dist(p.x, p.y, e.x, e.y) < 760) { bestHp = e.hp; best = e; }
        }
      }
      if (best) {
        best.markedTimer = 8.0;
        this.spawnShockRing(best.x, best.y, 85, '#ffd85e');
        this.addFloatingText(best.x, best.y - best.radius - 14, say('Метка: +35% урона'), '#ffd85e', 14);
      } else {
        p.overchargeTimer = Math.max(p.overchargeTimer || 0, 3.0);
        this.spawnShockRing(p.x, p.y, 90, '#ffd85e');
      }
      IS.Sound.playLevelUp();
    } else if (cid === 'driver') {
      var healAmt = Math.round(p.stats.maxHp * 0.25);
      p.hp = Math.min(p.stats.maxHp, p.hp + healAmt);
      this.driverSurgeTimer = 4.5;
      this.spawnShockRing(p.x, p.y, 95, '#ff8a3d');
      this.spawnParticles(p.x, p.y, '#ff9c38', 22, 160);
      this.addFloatingText(p.x, p.y - 26, say('Форсаж +{n} HP', { n: healAmt }), '#ffad42', 14);
      IS.Sound.playSkill('dash');
    } else if (cid === 'gunner') {
      var ang = p.turretAngle;
      var sDmg = Math.round(p.stats.finalDmg * 4.2 * (1 + p.stats.skillPower / 100) * riftDmgMult);
      var bx = p.x + Math.cos(ang) * 20, by = p.y + Math.sin(ang) * 20;
      var ex = bx + Math.cos(ang) * 620, ey = by + Math.sin(ang) * 620;
      this.beamFlashes.push({ x1: bx, y1: by, x2: ex, y2: ey, life: 0.36, maxLife: 0.36, color: '#ff5268', width: 8.5 });
      this.projectiles.push(new IS.Projectile({
        x: bx, y: by, vx: Math.cos(ang) * 980, vy: Math.sin(ang) * 980,
        radius: 7.5, fromPlayer: true, owner: p, damage: sDmg, isCrit: true,
        brickPower: 6, canBreakSteel: true, pierce: 12, procCoeff: 1.0,
        style: 'rail', color: '#ff5268', life: 0.9
      }));
      IS.Sound.playSkill('overcharge');
      this.addFloatingText(p.x, p.y - 26, say('Пробой'), '#ff5268', 14);
    } else if (cid === 'loader') {
      var enGain = Math.round(p.stats.maxEnergy * 0.60);
      p.energy = Math.min(p.stats.maxEnergy, p.energy + enGain);
      for (var ck in p.cooldowns) {
        if (p.cooldowns[ck] > 0) p.cooldowns[ck] *= 0.5;
      }
      this.spawnShockRing(p.x, p.y, 115, '#6ec6ff');
      this.spawnParticles(p.x, p.y, '#8ef0ff', 24, 170);
      this.addFloatingText(p.x, p.y - 26, say('+{n} энергии', { n: enGain }), '#6ec6ff', 14);
      IS.Sound.playSkill('shield');
    }

    p.gainCrewXp(18, this, cid);
    if (this.ui && this.ui.showCrewCallout) {
      this.ui.showCrewCallout(this.crewList().find(function (man) { return man.id === cid; }));
      this.ui.updateHud(true);
    }
    return true;
  };

  // ==================== CITADEL FORTRESS BUILDER ====================
  Game.prototype.setBuildMode = function (enabled) {
    this.buildMode = !!enabled && IS.Lessons.open(this, 'build');
    document.body.classList.toggle('building', this.buildMode);
    if (this.buildMode) IS.Lessons.used(this, 'build');
    var bar = document.getElementById('build-bar');
    if (bar) bar.classList.toggle('hidden', !this.buildMode);
    if (this.buildMode) {
      this.ui.closeModals();
      this.ui.renderBuildBar();
      if (!IS.Gamepad.on) this.ui.addLog(IS.Touch.on ? say('🏗️ Стройка: коснитесь пола') : say('🏗️ Стройка: клик по полу. Выбор: 1–4, выход: ПКМ или Esc'));
    }
  };

  Game.prototype.selectBlueprint = function (bpId) {
    this.selectedBlueprint = bpId;
    this.ui.renderBuildBar();
  };

  Game.prototype.blueprintCost = function (bp) {
    return Math.round(bp.cost * (this.player.hasTrophy('coil') ? 1.3 : 1));
  };

  Game.prototype.placeFortification = function (wx, wy) {
    var bp = IS.BUILD_BLUEPRINTS.find(function (b) { return b.id === this.selectedBlueprint; }.bind(this));
    if (!bp || this.fightStands()) return false;
    var p = this.player;
    var price = this.blueprintCost(bp);
    if (p.gold < price) {
      this.ui.addLog(say('{name}: нужно {n}●', { name: bp.name, n: price }));
      return false;
    }
    var c = Math.floor(wx / TS);
    var r = Math.floor(wy / TS);
    if (c <= 1 || r <= 1 || c >= this.map.cols - 2 || r >= this.map.rows - 2) return false;
    var cx = c * TS + TS / 2;
    var cy = r * TS + TS / 2;

    // Prevent building on top of walls, lava, Eagle, Portal, Player, or Enemies!
    var tile = this.map.getTile(c, r);
    if ((tile !== T.FLOOR && tile !== T.ICE && tile !== T.BUSH) || this.map.taken(c, r)) return false;
    if (c === this.map.eagleTile.c && r === this.map.eagleTile.r) return false;
    if (c === this.map.portalTile.c && r === this.map.portalTile.r) return false;

    if (bp.id === 'brick' || bp.id === 'steel') {
      if (U.dist(cx, cy, p.x, p.y) < p.radius + TS * 0.45) return false;
      for (var i = 0; i < this.enemies.length; i++) {
        var en = this.enemies[i];
        if (en && U.dist(cx, cy, en.x, en.y) < en.radius + TS * 0.45) return false;
      }
      this.map.setTile(c, r, bp.id === 'brick' ? T.BRICK : T.STEEL);
      if (bp.id === 'steel') {
        var stHp = 18 + this.getBaseUpgradeLevel('walls') * 3;
        this.map.tileHp[r][c] = stHp;
        this.map.tileMaxHp[r][c] = stHp;
      } else {
        this.map.tileHp[r][c] = 5;
        this.map.tileMaxHp[r][c] = 5;
      }
      if (p.hasTrophy('coil')) this.coilWalls.push({ c: c, r: r });
      this.eagleFlowTimer = 0;
      this.flowTimer = 0;
    } else if (bp.id === 'mine') {
      this.mines.push({
        x: cx, y: cy, fromPlayer: true,
        damage: Math.round(p.stats.finalDmg * 2.8),
        life: 999
      });
    } else if (bp.id === 'turret') {
      var permCount = this.turrets.filter(function (t) { return t.permanent && !t.isBaseTower && !t.forge && !t.machine; }).length;
      if (permCount >= 4) {
        this.ui.addLog(say('На этаже уже 4 турели, больше нельзя'));
        return false;
      }
      var tDmg = Math.round(p.stats.finalDmg * 0.85 * (1 + p.stats.skillPower / 100) * (1 + (p.stats.turretDmgBonus || 0)));
      this.turrets.push(new IS.SentryTurret(cx, cy, tDmg, 99999, true));
    }

    p.gold -= price;
    IS.Sound.playSkill('turret');
    this.spawnParticles(cx, cy, '#ffd85e', 14, 110);
    this.ui.renderBuildBar();
    this.ui.updateHud();
    return true;
  };

  Game.prototype._updateTurrets = function (dt) {
    for (var i = this.turrets.length - 1; i >= 0; i--) {
      var t = this.turrets[i];
      if (!t.permanent && !t.suite) t.life -= dt;
      if (t.muzzleFlash > 0) t.muzzleFlash -= dt;
      if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - dt);
      if (t.life <= 0 || t.hp <= 0) {
        this.spawnParticles(t.x, t.y, '#ffd85e', 10, 90);
        this.turrets.splice(i, 1);
        if (t.suite) this[t.nth ? 'mateTimer' : 'suiteTimer'] = IS.WAYS.techno.again;
        if (!t.body && t.hp <= 0 && this.player.talents.eng_bait) {
          this.spawnShockRing(t.x, t.y, this.player.card('eng_bait', 'radius'), '#c3a6ff');
          this.spawnBlast(t.x, t.y, this.player.card('eng_bait', 'radius'), 'fire');
          this._doSplash(t.x, t.y, this.player.card('eng_bait', 'radius'), this._gunStrength() * this.player.card('eng_bait', 'share'), true, null);
        }
        if (t.body && this.player.hasTrophy('powder')) this._powderBlast(t.x, t.y, 95, this.player.stats.finalDmg * 1.2);
        continue;
      }
      if (t.body) this._driveConverted(t, dt);
      if (t.machine) this._driveMachine(t, dt);
      var iceShells = !t.body && this.player.hasTrophy('sentry');
      var target = this._findNearestEnemy(t.x, t.y, t.range, true);
      if (target) {
        var ang = Math.atan2(target.y - t.y, target.x - t.x);
        t.angle = U.lerpAngle(t.angle, ang, Math.min(1, dt * 12));
        t.fireTimer -= dt * ((this.player && this.player.stats.turretRofMult) || 1) * (t.suite && this.player.currentTimer > 0 ? IS.CREW_PERKS.double_current.rate : 1);
        // In a common salvo its own gun is silent
        if (t.fireTimer <= 0 && !(Math.abs(this.time - t.salvoAt) < 0.6)) {
          t.fireTimer = t.suite ? IS.WAYS.techno[t.dug >= 1 ? 'dug' : 'moving'] : t.body ? 0.5 : t.machine ? IS.WONDERS.block.reload : 0.34;
          t.muzzleFlash = 0.06;
          this.projectiles.push(new IS.Projectile({
            x: t.x + Math.cos(t.angle) * 14,
            y: t.y + Math.sin(t.angle) * 14,
            vx: Math.cos(t.angle) * 560,
            vy: Math.sin(t.angle) * 560,
            radius: 4,
            fromPlayer: true,
            stray: true,
            turret: !t.isBaseTower && !t.forge && !t.body && !t.machine,
            by: t.suite ? t : null,
            owner: this.player,
            damage: t.damage * (iceShells ? 0.8 : 1),
            chill: iceShells,
            brickPower: 1,
            splash: t.machine ? 44 : 0,
            color: iceShells ? '#8ef8ff' : t.suite ? '#c3a6ff' : '#ffe066'
          }));
          IS.Sound.at(t.x, t.y).playShot(t.machine ? 'heavy' : 'gatling', true);
        }
      }
    }
  };

  // An elite that fights for the player: a turret on tracks in the body of the killed tank
  Game.prototype._convertElite = function (en) {
    var t = new IS.SentryTurret(en.x, en.y, Math.round(this.player.stats.finalDmg * 0.5), 8, false);
    t.body = Object.assign(Object.create(IS.EnemyTank.prototype), en, {
      hp: 1, tier: 'normal', hitFlash: 0, stunTimer: 0, burnTimer: 0, acidTimer: 0, slowTimer: 0, shieldHp: 0, healBeamTarget: null
    });
    t.radius = en.radius;
    t.angle = en.turretAngle;
    t.hp = t.maxHp = Math.max(130, Math.round(en.maxHp * 0.25));
    this.turrets.push(t);
    this.spawnShockRing(en.x, en.y, 60, '#ffd85e');
  };

  Game.prototype._driveConverted = function (t, dt) {
    var b = t.body, foe = this._findNearestEnemy(t.x, t.y, 900, true);
    if (foe && U.dist(t.x, t.y, foe.x, foe.y) > 200) {
      var ang = Math.atan2(foe.y - t.y, foe.x - t.x);
      b.hullAngle = U.lerpAngle(b.hullAngle, ang, Math.min(1, dt * 6));
      this._moveTank(t, Math.cos(ang) * b.speed * dt, Math.sin(ang) * b.speed * dt, false);
    }
    b.x = t.x;
    b.y = t.y;
    b.turretAngle = t.angle;
  };

  // Explosion of the powder magazine: hurts enemies and sets them on fire
  Game.prototype._powderBlast = function (x, y, radius, dmg) {
    this.spawnShockRing(x, y, radius, '#ff6e2e');
    this.spawnBlast(x, y, radius, 'fire');
    this.enemies.slice().forEach(function (e) {
      if (e.hp <= 0 || U.dist(x, y, e.x, e.y) > radius + e.radius) return;
      e.burnTimer = Math.max(e.burnTimer, 3);
      e.burnDps = Math.max(e.burnDps, Math.round(dmg * 0.3));
      e.takeDamage(dmg, false, this, true);
    }, this);
  };

  // Acid puddles, shocking walls and the cold around the Eagle
  Game.prototype._updateTrophies = function (dt) {
    var p = this.player, self = this;
    for (var i = this.puddles.length - 1; i >= 0; i--) {
      this.puddles[i].life -= dt;
      if (this.puddles[i].life <= 0) this.puddles.splice(i, 1);
    }
    var inPuddle = function (o) {
      return self.puddles.some(function (q) { return U.dist(q.x, q.y, o.x, o.y) < q.radius + o.radius * 0.5; });
    };
    if (p.hasTrophy('ice')) {
      var ep = this.map.getEagleWorldPos();
      this.enemies.forEach(function (e) {
        if (U.dist(e.x, e.y, ep.x, ep.y) < 260) e.slowTimer = Math.max(e.slowTimer, 0.3);
      });
    }
    if (this.puddles.length) {
      this.enemies.forEach(function (e) {
        if (!inPuddle(e)) return;
        var slowed = e.slowTimer > 0 || e.stunTimer > 0;
        e.acidTimer = Math.max(e.acidTimer, 0.8);
        e.acidDps = Math.max(e.acidDps, Math.round(p.stats.finalDmg * (slowed ? 0.44 : 0.22)));
        if (p.hasTrophy('powder')) {
          e.burnTimer = Math.max(e.burnTimer, 0.8);
          e.burnDps = Math.max(e.burnDps, Math.round(p.stats.finalDmg * 0.15));
        }
      });
      // Not a hit: the flywheel goes on. Shield, helmet and ram protect.
      this.puddleTick = (this.puddleTick || 0) + dt;
      if (this.puddleTick >= 0.5) {
        this.puddleTick = 0;
        if (inPuddle(p) && p.shieldTimer <= 0 && p.invulnTimer <= 0 && p.dashTimer <= 0) {
          var burn = Math.max(1, Math.round(p.stats.maxHp * 0.02));
          p.hp = Math.max(0, p.hp - burn);
          this.addFloatingText(p.x, p.y - 18, '-' + burn, '#9cff5c', 12);
        }
      }
    }
    if (!this.coilWalls.length) return;
    this.coilTimer += dt;
    if (this.coilTimer < 1) return;
    this.coilTimer = 0;
    this.coilWalls = this.coilWalls.filter(function (w) {
      var tile = self.map.getTile(w.c, w.r);
      return tile === T.BRICK || tile === T.STEEL;
    });
    // One shock a second for each enemy, however many walls stand around it
    this.enemies.slice().forEach(function (e) {
      if (e.hp <= 0) return;
      var wall = self.coilWalls.find(function (w) { return U.dist(e.x, e.y, (w.c + 0.5) * TS, (w.r + 0.5) * TS) < 120; });
      if (!wall) return;
      var dmg = p.stats.finalDmg * 0.8, wet = e.acidTimer > 0 && p.hasTrophy('vat');
      self.lightningArcs.push({ x1: (wall.c + 0.5) * TS, y1: (wall.r + 0.5) * TS, x2: e.x, y2: e.y, life: 0.2, maxLife: 0.2 });
      if (wet) self._doChainLightning(e, dmg, 2);
      e.takeDamage(dmg, false, self, true);
    });
  };

  Game.prototype.useFlask = function () {
    var p = this.player;
    if (this.fightStands()) return;
    var rm = (this.activeRift && this.activeRift.mods) || {};
    if (rm.bloodPact) {
      this.addFloatingText(p.x, p.y - 24, say('Чинят только убийства'), '#ff5c77', 11);
      return;
    }
    if (p.dead || p.hp <= 0 || p.flaskCharges <= 0) return;
    var feedsEagle = p.hasTrophy('vow') && this.eagleHp < this.eagleMaxHp;
    if (p.hp >= p.stats.maxHp && !feedsEagle) return;
    p.flaskCharges--;
    IS.Lessons.used(this, 'kit');
    IS.Contracts.fact(this, 'flask', true);
    if (feedsEagle) {
      this.eagleHp = Math.min(this.eagleMaxHp, this.eagleHp + Math.round(this.eagleMaxHp * 0.15));
      var eagle = this.map.getEagleWorldPos();
      this.spawnShockRing(eagle.x, eagle.y, 60, '#6eff7a');
    }
    var heal = Math.round(p.stats.maxHp * (p.hasTrophy('brink') ? 0.3 : 0.45));
    p.hp = Math.min(p.stats.maxHp, p.hp + heal);
    IS.Sound.playSkill('flask');
    this.spawnParticles(p.x, p.y, '#ff4d4d', 16, 100);
    this.addFloatingText(p.x, p.y - 22, '+' + heal + ' HP', '#6eff7a', 15);
  };

  Game.prototype.isStronger = function (item) {
    return this.compareToWorn(item).sign > 0;
  };

  // The same judgement everywhere: the arrow, the advice, what is put on by itself
  Game.prototype.compareToWorn = function (item) {
    return IS.Loot.compareItems(item, this.player.equipment[item.slot]);
  };

  Game.prototype.tankNeedsRepair = function () {
    var p = this.player;
    return p.hp < p.stats.maxHp || p.flaskCharges < p.maxFlaskCharges;
  };

  Game.prototype.eagleNeedsRepair = function () {
    var next = this._eagleOnFloor(this.map.floor + 1);
    return next.hp < next.max;
  };

  // ==================== INTERACTIONS (LOOT / PORTAL / CHEST) ====================
  Game.prototype.getLootLevel = function () {
    return this.getPowerLevel();
  };

  Game.prototype._findNearestGroundItem = function (maxDist) {
    var p = this.player;
    var bestIdx = -1;
    var bestD = maxDist;
    for (var i = 0; i < this.lootDrops.length; i++) {
      var d = this.lootDrops[i];
      if (d.kind !== 'item') continue;
      var dist = U.dist(p.x, p.y, d.x, d.y);
      if (dist < bestD) {
        bestD = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  // What a new item changed, for the pickup card: the biggest changes first.
  Game.prototype._statChanges = function (a, b) {
    var list = [
      [say('Урон'), 'finalDmg'], [say('Прочность'), 'maxHp'], [say('Броня'), 'armor'],
      [say('Скорость'), 'moveSpeed'], [say('Энергия'), 'maxEnergy']
    ].map(function (s) {
      var d = Math.round((b[s[1]] || 0) - (a[s[1]] || 0));
      return { text: s[0] + ' ' + (d > 0 ? '+' : '−') + Math.abs(d), good: d > 0, d: d, rel: Math.abs(d) / Math.max(1, a[s[1]] || 1) };
    }).filter(function (c) { return c.d !== 0; });
    list.sort(function (x, y) { return y.rel - x.rel; });
    return list.slice(0, 3);
  };

  Game.prototype._pickupFx = function (kind, sprite, color) {
    this.ui.pickupFx(kind, this.player.x - this.camX, this.player.y - this.camY, sprite, color);
  };

  Game.prototype.equipNearestGroundItem = function () {
    var idx = this._findNearestGroundItem(64);
    if (idx === -1) return false;
    var drop = this.lootDrops[idx];
    var item = drop.data;
    this.lootDrops.splice(idx, 1);
    var before = Object.assign({}, this.player.stats);
    var res = this.player.equipDirect(item);
    IS.Sound.playLootDrop(item.rarity);
    var changes = this._statChanges(before, this.player.stats);
    if (res.soldGold > 0) changes.push({ text: say('старое продано +{n} ●', { n: res.soldGold }), good: true });
    this.addFloatingText(this.player.x, this.player.y - 26, '▲ ' + item.name, '#7bff8d', 14);
    this.ui.showPickupCard(IS.Icons.itemSrc(item), item.name, changes, IS.RARITIES[item.rarity].color);
    this.ui.updateHud();
    return true;
  };

  Game.prototype.sellNearestGroundItem = function () {
    var idx = this._findNearestGroundItem(64);
    if (idx === -1) return false;
    var drop = this.lootDrops[idx];
    var gold = Math.max(5, Math.round(drop.data.value * 0.65));
    this.lootDrops.splice(idx, 1);
    this.player.gold += gold;
    this.goldEarned += gold;
    IS.Sound.playGold();
    this.addFloatingText(this.player.x, this.player.y - 22, say('+{n} ● продано', { n: gold }), '#ffd54f', 12);
    return true;
  };

  Game.prototype.tryInteract = function () {
    var p = this.player;
    // Direct equip from ground (works even when backpack is full!)
    if (this.equipNearestGroundItem()) return true;
    return this.tryPortalOrChest();
  };

  Game.prototype.tryPortalOrChest = function () {
    var p = this.player;
    // Open nearby chest
    for (var i = 0; i < this.chests.length; i++) {
      var ch = this.chests[i];
      if (!ch.opened && U.dist(p.x, p.y, ch.x, ch.y) < 52) {
        this._openChest(ch);
        return true;
      }
    }
    // Enter open Portal to descend to next floor!
    if (this.map.portalOpen) {
      var pt = this.map.getPortalWorldPos();
      if (U.dist(p.x, p.y, pt.x, pt.y) < 58) {
        IS.Sound.playLevelUp();
        this.enterPortal();
        return true;
      }
    }
    return false;
  };

  Game.prototype._openChest = function (ch) {
    ch.opened = true;
    this.rewardWait = 0;
    if (!this.isShortRun) this.meta.totalChestsOpened = (this.meta.totalChestsOpened || 0) + 1;
    this.saveMeta();
    IS.Sound.playLootDrop(ch.quality === 'golden' ? 'rare' : 'magic');
    this.spawnParticles(ch.x, ch.y, '#ffd54f', 18, 120);

    this._fairFind('CHEST-' + Math.round(ch.x) + '-' + Math.round(ch.y), function () {
      var gold = U.randInt(25, 55) * this.getPowerLevel() * (ch.quality === 'golden' ? 2 : 1);
      this.dropLoot(ch.x, ch.y, 'gold', gold);

      var mf = this.player.stats.lootBonusChance || 0;
      var lootLvl = this.getLootLevel();
      var dropItem = ch.quality === 'golden' || (this.fairDaily ? IS.RNG.next() : Math.random()) < 0.70;
      if (dropItem) {
        var rar = ch.quality === 'golden'
          ? IS.Loot.rollRarity(this.getPowerLevel(), 48 + mf)
          : IS.Loot.rollRarity(this.getPowerLevel(), 18 + mf);
        var item = this.genLootItem(lootLvl, null, rar);
        this.dropLoot(ch.x + U.rand(-20, 20), ch.y + U.rand(-20, 20), 'item', item);
      }
    });
    if (this.player.hasTrophy('bottom')) this._falseBottom(ch);
    this._checkWeaponUnlocks();
    this._checkSystemUnlocks();
  };

  // The trophy "Двойное дно": two items in every chest, also in one that would have none
  Game.prototype._falseBottom = function (ch) {
    var luck = (ch.quality === 'golden' ? 48 : 18) + (this.player.stats.lootBonusChance || 0);
    var had = this.lootDrops.filter(function (d) { return d.kind === 'item' && d.age === 0 && U.dist(d.x, d.y, ch.x, ch.y) < 40; }).length;
    for (var i = had; i < 2; i++) {
      this.dropLoot(ch.x + U.rand(-20, 20), ch.y + U.rand(-20, 20), 'item', this.genLootItem(this.getLootLevel(), null, IS.Loot.rollRarity(this.getPowerLevel(), luck)));
    }
  };

  // The trophy "Пломба": floors without a purchase in the forge, counted when the next one begins
  Game.prototype._countSeal = function () {
    var p = this.player;
    p.sealed = p.hasTrophy('seal') && !p.sealBroken ? Math.min(6, (p.sealed || 0) + 1) : 0;
    p.sealBroken = false;
  };

  Game.prototype._bought = function () {
    IS.Contracts.fact(this, 'bought', true);
    this.player.sealed = 0;
    this.player.sealBroken = true;
  };

  Game.prototype._updateContextPrompt = function () {
    var p = this.player;
    var dropIdx = this._findNearestGroundItem(64);
    if (dropIdx !== -1) {
      var it = this.lootDrops[dropIdx].data;
      var sign = this.compareToWorn(it).sign;
      var sellG = Math.max(5, Math.round(it.value * 0.65));
      var tag = sign > 0 ? say('▲ лучше') : (sign < 0 ? say('▼ хуже') : say('почти как надетая'));
      var names = { name: it.name, tag: tag, n: sellG };
      if (IS.Touch.on) this.ui.setContextPrompt((sign > 0 ? say('Лучше: {name}', names) : (sign < 0 ? say('Хуже: {name}', names) : say('Почти такая же: {name}', names))), [[say('Надеть'), 'equipNearestGroundItem'], [say('Продать: {n}●', names), 'sellNearestGroundItem']]);
      else if (IS.Gamepad.on) this.ui.setContextPrompt(say('[Z] Надеть: {name} {tag} · держать: продать {n}●', names));
      else this.ui.setContextPrompt(say('[Z] Надеть: {name} ({tag}) · [X] Продать за {n}●', names));
      return;
    }
    if (this.map.portalOpen) {
      var pt = this.map.getPortalWorldPos();
      if (U.dist(p.x, p.y, pt.x, pt.y) < 92) {
        this.ui.setContextPrompt(this.portalGraceTimer > 0
          ? say('Соберите добычу. Портал через {n} с', { n: Math.ceil(this.portalGraceTimer) })
          : this.circleNext ? say('Заезжайте в портал: новый круг') : say('Заезжайте в портал: этаж {n}', { n: this.shownFloor(this.map.floor + 1, this.isShortRun) }));
        return;
      }
    }
    this.ui.setContextPrompt(this._getAltarHint(240));
  };

  // What the nearest altar does. Once the boss is here, its part of the text is old news.
  Game.prototype._getAltarHint = function (range) {
    var best = null;
    for (var i = 0; i < this.altars.length; i++) {
      var d = U.dist(this.player.x, this.player.y, this.altars[i].x, this.altars[i].y);
      if (d < range) {
        range = d;
        best = this.altars[i];
      }
    }
    // From the table: an altar in an older save carries the older texts
    var meta = best && IS.ALTAR_ROLES[best.role];
    if (!meta) return '';
    return meta.name + ': ' + (this.siegeTriggered || !IS.Lessons.open(this, 'early') ? meta.desc
      : say('{what}. Если уцелеет, {boss}', { what: meta.desc, boss: meta.bossDesc }));
  };

  Game.prototype._findFreeSpotNear = function (wx, wy, rad) {
    return this._fairPlace(function () { return this._searchSpot(wx, wy, rad); });
  };

  Game.prototype._searchSpot = function (wx, wy, rad) {
    var p = this.player;
    for (var tries = 0; tries < 100; tries++) {
      var ang = U.rand(0, Math.PI * 2);
      var d = tries < 20 ? U.rand(22, rad || 48) : 24 + (tries - 20) * 2; // crowded: the nearest free place
      var cx = U.clamp(wx + Math.cos(ang) * d, TS * 1.5, this.map.width - TS * 1.5);
      var cy = U.clamp(wy + Math.sin(ang) * d, TS * 1.5, this.map.height - TS * 1.5);
      if (this._collidesMap(cx, cy, 16, false, false)) continue;
      if (tries < 14 && p && U.dist(cx, cy, p.x, p.y) < 110) continue;
      var overlaps = false;
      for (var ei = 0; ei < this.enemies.length; ei++) {
        if (U.dist(cx, cy, this.enemies[ei].x, this.enemies[ei].y) < 34) { overlaps = true; break; }
      }
      if (!overlaps) return { x: cx, y: cy };
    }
    return this._collidesMap(wx, wy, 16, false, false) ? this._nearTile(wx, wy) : { x: wx, y: wy };
  };

  // Chance has found nothing, as in a passage of one tile: the middle of the nearest tile with room
  Game.prototype._nearTile = function (wx, wy) {
    var best = { x: wx, y: wy }, least = Infinity;
    for (var r = 1; r < this.map.rows - 1; r++) for (var c = 1; c < this.map.cols - 1; c++) {
      var x = c * TS + TS / 2, y = r * TS + TS / 2, d = U.dist(wx, wy, x, y);
      if (d >= least || this._collidesMap(x, y, 16, false, false)) continue;
      least = d;
      best = { x: x, y: y };
    }
    return best;
  };

  // ==================== TACTICAL ALTARS, FLOOR MODES, PROPS, EVENTS, CATACLYSMS & EVOLUTIONS ====================
  Game.prototype._hasAltarRole = function (roleId) {
    for (var i = 0; i < this.altars.length; i++) {
      if (this.altars[i].role === roleId) return true;
    }
    return false;
  };

  Game.prototype._updateAltars = function (dt) {
    for (var i = this.altars.length - 1; i >= 0; i--) {
      var al = this.altars[i];
      if (al.hitFlash > 0) al.hitFlash -= dt;
      if (al.role === 'hq') { // sends its squads in _updatePatrols
        this._keepOffHq(al);
        continue;
      }
      var dPlayer = U.dist(al.x, al.y, this.player.x, this.player.y);
      if (dPlayer < 420) al.active = true;

      // Tactical Role Auras!
      al.auraTimer -= dt;
      if (al.auraTimer <= 0) {
        al.auraTimer = 3.2;
        if (al.role === 'blood') {
          for (var ei = 0; ei < this.enemies.length; ei++) {
            var enH = this.enemies[ei];
            if (enH && enH.hp > 0 && enH.hp < enH.maxHp && U.dist(al.x, al.y, enH.x, enH.y) < 260) {
              var healA = Math.max(10, Math.round(enH.maxHp * 0.08));
              enH.hp = Math.min(enH.maxHp, enH.hp + healA);
              this.addFloatingText(enH.x, enH.y - 16, '+' + healA, '#ff5c77', 10);
            }
          }
        } else if (al.role === 'wrath' && !this.siegeTriggered && this.patrolTimer > 6) {
          this.patrolTimer -= 2.0; // Wrath Altar hastens Eagle raids!
        }
      }

      if (al.active && this.enemies.length < IS.ENEMY_DENSITY.reinforceLimit) {
        al.spawnTimer -= dt;
        if (al.spawnTimer <= 0) {
          al.spawnTimer = Math.max(5.5, 10 - this.map.floor * 0.8);
          var en = this._fairFoe('altar' + al.x + ':' + al.y, function () {
            var spot = this._findFreeSpotNear(al.x, al.y, 34), rm = (this.activeRift && this.activeRift.mods) || {};
            return new IS.EnemyTank(spot.x, spot.y, this._pickEnemyType(this.map.floor), this.map.floor, 'normal', rm, this.abyssMutations);
          });
          en.uid = this.entitySeq++;
          en.aggro = true;
          en.unpaid = true; // it never ends, so it is no way to earn
          this.enemies.push(en);
          this.spawnParticles(al.x, al.y, al.roleMeta ? al.roleMeta.color : '#ff3870', 12, 90);
        }
      }
    }
  };

  Game.prototype.wavePause = function () {
    return IS.Lessons.open(this, 'build') ? IS.QUICK.wavePauseBuild : IS.QUICK.wavePause;
  };

  Game.prototype._enemyWithin = function (x, y, dist) {
    return this.enemies.some(function (e) { return e.hp > 0 && U.dist(e.x, e.y, x, y) < dist; });
  };

  // The portal of a cleared floor opens where the boss fell: on the nearest tile that is open on
  // all sides and can be reached without breaking walls. If there is none, it stays in the north.
  Game.prototype._openPortal = function (x, y) {
    var m = this.map, p = this.player, best = null, bestD = Infinity;
    var flow = m.buildFlowField(p.x, p.y, false);
    var away = [
      { at: p, d: TS * 4 }, { at: m.getEagleWorldPos(), d: TS * 5 }
    ];
    this.chests.concat(this.props, this.turrets).forEach(function (o) { if (!o.opened) away.push({ at: o, d: TS * 2 }); });
    for (var r = 2; r < m.rows - 2; r++) {
      for (var c = 2; c < m.cols - 2; c++) {
        var wx = c * TS + TS / 2, wy = r * TS + TS / 2, d = U.dist(wx, wy, x, y);
        if (d >= bestD || flow[r * m.cols + c] >= 32000) continue;
        var clear = true;
        for (var k = 0; k < 9 && clear; k++) {
          var t = m.getTile(c - 1 + k % 3, r - 1 + Math.floor(k / 3));
          clear = t === T.FLOOR || t === T.ICE || t === T.BUSH;
        }
        if (!clear || away.some(function (o) { return U.dist(wx, wy, o.at.x, o.at.y) < o.d; })) continue;
        best = { c: c, r: r };
        bestD = d;
      }
    }
    if (best) m.movePortal(best.c, best.r);
  };

  // Everybody is dead, but the task is not done: a group comes from the nearest altar or forge,
  // or towards the convoy.
  // It pays nothing (en.unpaid), so waiting for it is no way to earn.
  Game.prototype._updateEmptyFloor = function (dt) {
    if (this.siegeTriggered || this.map.portalOpen) return;
    var p = this.player, goals = this.floorMode === 'altars' || this.floorMode === 'hq' ? this.altars
      : (this.floorMode === 'forges' ? this.forgeZones.filter(function (z) { return !z.captured; })
        : (this.floorMode === 'escort' ? [this.map.getPortalWorldPos()] : []));
    if (this._enemyWithin(p.x, p.y, IS.QUICK.near)) {
      this.emptyTimer = 0;
      return;
    }
    if (this.enemies.length) {
      this.emptyTimer += dt;
      if (this.emptyTimer < IS.QUICK.roadDelay) return;
      this.emptyTimer = 0;
      this._callNearest();
      return;
    }
    if (!goals.length) return;
    this.emptyTimer += dt;
    var lesson = IS.Lessons.floorRules(this), slow = lesson && this.map.floor <= 3;
    if (this.emptyTimer < (slow ? IS.QUICK.emptyDelayNew : IS.QUICK.emptyDelay)) return;
    this.emptyTimer = 0;
    var goal = goals.slice().sort(function (a, b) { return U.dist(a.x, a.y, p.x, p.y) - U.dist(b.x, b.y, p.x, p.y); })[0];
    var at = this._pointOnWay(p, goal, IS.QUICK.groupFrom);
    var rm = (this.activeRift && this.activeRift.mods) || {};
    var size = slow ? Math.min(3, 2 + this.emptyGroups) : Math.min(IS.QUICK.groupMax, IS.QUICK.group + this.emptyGroups);
    this.emptyGroups++;
    for (var i = 0; i < size; i++) {
      var en = this._fairFoe('group', function () {
        var sp = this._findFreeSpotNear(at.x, at.y, 60);
        return new IS.EnemyTank(sp.x, sp.y, this._pickEnemyType(this.map.floor), this.map.floor, 'normal', rm, this.abyssMutations);
      });
      en.uid = this.entitySeq++;
      en.aggro = true;
      en.unpaid = true;
      this.enemies.push(en);
      this.spawnShockRing(en.x, en.y, 44, '#ff5938');
    }
  };

  // The nearest living tank and its neighbours come to the player. Those with their own task stay.
  Game.prototype._callNearest = function () {
    var p = this.player, best = null, bestD = Infinity;
    this.enemies.forEach(function (e) {
      var d = U.dist(e.x, e.y, p.x, p.y);
      if (!e.aggro && !e.fixed && !e.targetEagle && !e.isConvoy && !e.isHuntTarget && d < bestD) { best = e; bestD = d; }
    });
    if (!best) return;
    this.enemies.forEach(function (e) {
      if (!e.targetEagle && !e.isConvoy && !e.isHuntTarget && U.dist(e.x, e.y, best.x, best.y) < 175) e.aggro = true;
    });
  };

  // A place on the way from one point to another, not closer than dist to the first
  // and not next to the Eagle. If the way has none (the goal is too close), the reachable place
  // nearest to the goal that is far enough
  Game.prototype._pointOnWay = function (from, goal, dist) {
    var m = this.map, eagle = m.getEagleWorldPos();
    var place = function (c, r) {
      var x = c * TS + TS / 2, y = r * TS + TS / 2;
      return U.dist(x, y, from.x, from.y) >= dist && U.dist(x, y, eagle.x, eagle.y) >= 360 && !m.isSolidForTank(c, r) ? { x: x, y: y } : null;
    };
    var flow = m.buildFlowField(goal.x, goal.y, true);
    var c = Math.floor(from.x / TS), r = Math.floor(from.y / TS);
    for (var step = 0; step < 200; step++) {
      var next = null, low = flow[r * m.cols + c];
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (o) {
        var f = flow[(r + o[1]) * m.cols + c + o[0]];
        if (f < low) { low = f; next = o; }
      });
      if (!next) break;
      c += next[0];
      r += next[1];
      var at = place(c, r);
      if (at) return at;
    }
    var best = null, bestD = Infinity;
    flow = m.buildFlowField(from.x, from.y, true);
    for (var i = 0; i < flow.length; i++) {
      var spot = flow[i] < 32000 && place(i % m.cols, Math.floor(i / m.cols));
      if (!spot) continue;
      var d = U.dist(spot.x, spot.y, goal.x, goal.y);
      if (d < bestD) { best = spot; bestD = d; }
    }
    return best || { x: goal.x, y: goal.y };
  };

  // Seconds of fight since the last find, chest, level or step of the task
  Game.prototype._updateRewardWait = function (dt) {
    if (this.map.portalOpen) return;
    var mark = [this.player.level, this.altars.length, this.huntTargetsKilled, this.siegeWave,
      this.forgeZones.filter(function (z) { return z.captured; }).length, !!(this.cage && this.cage.open)].join();
    if (mark !== this.rewardMark) {
      if (this.rewardMark) this.rewardWait = 0;
      this.rewardMark = mark;
    }
    if (this._enemyWithin(this.player.x, this.player.y, IS.QUICK.near)) this.rewardWait += dt;
  };

  // Chance that an enemy leaves an item, and the bonus to its rarity
  Game.prototype._findOdds = function (en, pay) {
    if (en.tier === 'boss' || en.unpaid || (en.tier === 'normal' && this.player.hasTrophy('bottom'))) return { chance: 0, rarity: 0 };
    var task = (IS.TASKS[this.floorMode] || IS.TASKS.altars).pay;
    if (en.tier === 'unique') return { chance: Math.min(0.9, 0.45 * task), rarity: 48 };
    if (en.tier === 'champion') return { chance: Math.min(0.6, 0.20 * task), rarity: 32 };
    return { chance: (0.022 + this._findBonus() * 0.0006) * pay, rarity: 12 };
  };

  Game.prototype._findBonus = function () {
    var rm = (this.activeRift && this.activeRift.mods) || {};
    return (this.player.stats.lootBonusChance || 0) + (rm.lootBonus || 0) + (this.abyssMutations.double_patrol ? 30 : 0);
  };

  Game.prototype._killPay = function (en) {
    // More ordinary enemies per floor, so each one pays less (see IS.ENEMY_DENSITY)
    var task = en.tier === 'boss' ? 1 : (IS.TASKS[this.floorMode] || IS.TASKS.altars).pay;
    return task * (en.tier === 'normal' ? IS.ENEMY_DENSITY.normalReward / IS.difficultyRules(this.runDifficulty).pack : 1) * (en.lessonPay || 1);
  };

  // After a long fight without a reward the next kill gives one. An item only if the living enemies
  // would leave one anyway: it is a debt that the next lucky roll pays, so the sum stays.
  Game.prototype.promisedReward = function (en, item) {
    if (this.rewardWait < IS.QUICK.rewardWait || this.map.portalOpen) return;
    var self = this, p = this.player, key = 'PROMISE-' + (++this.promises);
    var left = this.enemies.reduce(function (s, e) { return s + (e.guaranteedUniqueDrop ? 0 : self._findOdds(e, self._killPay(e)).chance); }, 0);
    if (item && left - this.findDebt >= 1 && !(en.tier === 'normal' && p.hasTrophy('bottom'))) {
      this.findDebt++;
      this._fairFind(key, function () {
        var rar = IS.Loot.rollRarity(this.getPowerLevel(), this._findOdds(en, 1).rarity + this._findBonus());
        this.dropLoot(en.x, en.y, 'item', this.genLootItem(this.getLootLevel(), null, rar));
      });
    } else {
      var kinds = IS.QUICK.powers, at = IS.RNG.at((this.runSeed || 'RESUME') + '|' + this.map.floor + '|' + key);
      // Thrown towards the player: under a living boss it could not be taken
      this.dropLoot(en.x + (p.x - en.x) * 0.4, en.y + (p.y - en.y) * 0.4, kinds[Math.floor(at * kinds.length)], 1);
      this.rewardWait = 0;
    }
  };

  // The card of a power explains it once in a run; later its name flies up over the tank
  Game.prototype._powerCard = function (sprite, title, changes, color) {
    var met = this.powersMet || (this.powersMet = {});
    if (met[sprite]) this.addFloatingText(this.player.x, this.player.y - 26, title, color, 14);
    else this.ui.showPickupCard(sprite, title, changes, color);
    met[sprite] = true;
  };

  // Gold for a part of the task flies up over its place
  Game.prototype._goldText = function (at, gold) {
    this.addFloatingText(at.x, at.y - 30, '+' + gold + '●', '#ffd85e', 16);
  };

  Game.prototype._updateFloorMode = function (dt) {
    this._updateBarricades(); // the boss may be called before the road is free
    if (this.siegeTriggered && this.floorMode === 'rescue' && this.cage && !this.cage.open) this._updateCage(dt); // and before the cage is open
    if (this.siegeTriggered || this.map.portalOpen) return;
    var p = this.player;
    var rm = (this.activeRift && this.activeRift.mods) || {};

    if (this.floorMode === 'rescue') {
      this._updateCage(dt);
    } else if (this.floorMode === 'run') {
      var gate = this.map.getPortalWorldPos();
      if (!p.dead && U.dist(p.x, p.y, gate.x, gate.y) < IS.TASKS.run.near) this._gotAway();
    } else if (this.floorMode === 'hq') {
      var fort = this._hqStands();
      if (fort && fort.hp <= fort.maxHp * IS.TASKS.hq.bossAt) this._startBossSiege();
    } else if (this.floorMode === 'siege') {
      // 4 escalating defense waves with build-prep pauses!
      if (this.siegePrepTimer > 0) {
        this.siegePrepTimer -= dt;
        if (this.siegePrepTimer <= 0) {
          this.siegeWave++;
          var wCount = Math.round((3 + this.siegeWave + Math.min(3, Math.floor(this.map.floor / 2))) * IS.ENEMY_DENSITY.waveMult);
          if (this.abyssMutations.double_patrol) wCount = Math.round(wCount * 1.35);
          var lesson = IS.Lessons.floorRules(this);
          if (lesson) wCount = Math.max(2, Math.round(wCount * lesson.pack));
          var door = this.siegeDoor || this._waveDoor(); // an older save knows no side
          this._breach(door);
          var wave = [];
          for (var wi = 0; wi < wCount; wi++) {
            var tier = IS.Lessons.tierOf(this, (wi === 0 && this.siegeWave >= 3) ? 'unique' : (wi < 2 && this.siegeWave >= 2 ? 'champion' : 'normal'));
            var en = this._fairFoe('wave', function () {
              var sp = door.side === 'front' ? this._findFreeSpotNear(door.x + U.rand(-150, 150), door.y - TS, 32) : this._byDoor(door, wi);
              return new IS.EnemyTank(sp.x, sp.y, this._pickEnemyType(this.map.floor), this.map.floor, tier, rm, this.abyssMutations);
            });
            en.uid = this.entitySeq++;
            en.aggro = true;
            en.targetEagle = true;
            if (lesson && tier === 'normal') en.lessonPay = lesson.pay / lesson.pack;
            this.enemies.push(en);
            wave.push(en);
            this.spawnShockRing(en.x, en.y, 44, '#ff5938');
          }
          this._makeSquad(wave);
          IS.Sound.playAlarm();
          if (this.siegeWave >= 4) this._startBossSiege(); // he comes with the last wave
        }
      } else if (this.siegeWave > 0 && this.enemies.length <= 1) {
        if (this.siegeWave >= 4) { // a save from before: the last wave came without him
          this._startBossSiege();
        } else {
          this.siegePrepTimer = this.wavePause();
          this.siegeDoor = this._waveDoor();
          var waveGold = IS.TASKS.siege.gold * this.getPowerLevel();
          p.gold += waveGold;
          this._goldText(p, waveGold);
        }
      }
    } else if (this.floorMode === 'escort') {
      // Armored Rail-Cart carries Eagle northward when player is near (< 240px) & no enemy blocks!
      var startY = this.map.eagleTile.r * TS + TS / 2;
      var endY = (this.map.portalTile.r + 3) * TS + TS / 2;
      var curPos = this.map.getEagleWorldPos();
      var dPlayer = U.dist(p.x, p.y, curPos.x, curPos.y);
      var blocked = false;
      for (var ei = 0; ei < this.enemies.length; ei++) {
        if (U.dist(this.enemies[ei].x, this.enemies[ei].y, curPos.x, curPos.y) < 62) { blocked = true; break; }
      }
      var block = this.roadBlock();
      if (block && curPos.y - block.y < IS.TASKS.escort.block) blocked = true;
      if (dPlayer < 240 && !blocked) {
        var calm = !this._enemyWithin(p.x, p.y, IS.QUICK.near) && !this._enemyWithin(curPos.x, curPos.y, IS.QUICK.near);
        var step = (30 * (calm ? IS.QUICK.calmCart : 1) * dt) / Math.max(1, startY - endY);
        this.escortProgress = Math.min(1, this.escortProgress + step);
        var ny = startY - (startY - endY) * this.escortProgress;
        this.map.eagleOverridePos = { x: curPos.x, y: ny };
        // Clear any brick blocking the convoy rail
        var rc = Math.floor(curPos.x / TS), rr = Math.floor((ny - 20) / TS);
        if (this.map.getTile(rc, rr) === T.BRICK) this.map.damageTile(rc, rr, 10, false);

        // At each barricade an ambush waits
        var ambThresholds = IS.TASKS.escort.ambush;
        if (this.escortAmbushStep < ambThresholds.length && this.escortProgress >= ambThresholds[this.escortAmbushStep]) {
          this.escortAmbushStep++;
          var ambCount = Math.round(3 * IS.ENEMY_DENSITY.waveMult);
          for (var ai = 0; ai < ambCount; ai++) {
            var amb = this._fairFoe('ambush', function () {
              var asp = this._findFreeSpotNear(curPos.x + (ai - (ambCount - 1) / 2) * 110, Math.max(TS * 3, ny - 160), 34);
              return new IS.EnemyTank(asp.x, asp.y, this._pickEnemyType(this.map.floor), this.map.floor, IS.Lessons.tierOf(this, ai === 0 ? 'champion' : 'normal'), rm, this.abyssMutations);
            });
            amb.uid = this.entitySeq++;
            amb.aggro = true;
            amb.targetEagle = true;
            this.enemies.push(amb);
            this.spawnShockRing(amb.x, amb.y, 44, '#ff5938');
          }
          IS.Sound.playAlarm();
        }
        if (this.escortProgress >= IS.TASKS.escort.bossAt) this._startBossSiege(); // on the road, between the Eagle and the portal
      }
    } else if (this.floorMode === 'forges') {
      // King-of-the-Hill: stand inside each Forge Circle to charge 0 -> 100%!
      var allCaptured = this.forgeZones.length > 0;
      for (var fi = 0; fi < this.forgeZones.length; fi++) {
        var fz = this.forgeZones[fi];
        if (fz.captured) continue;
        allCaptured = false;
        var inside = U.dist(p.x, p.y, fz.x, fz.y) <= fz.radius;
        if (inside) {
          fz.progress = Math.min(100, fz.progress + dt * 14.5);
          fz.spawnCd -= dt;
          if (fz.spawnCd <= 0 && this.enemies.length < IS.ENEMY_DENSITY.reinforceLimit) {
            fz.spawnCd = 3.8;
            var fEn = this._fairFoe('forge' + fi, function () {
              var fsp = this._findFreeSpotNear(fz.x + U.rand(-110, 110), fz.y + U.rand(-110, 110), 30);
              return new IS.EnemyTank(fsp.x, fsp.y, this._pickEnemyType(this.map.floor), this.map.floor, IS.Lessons.tierOf(this, IS.RNG.next() < 0.35 ? 'champion' : 'normal'), rm, this.abyssMutations);
            });
            fEn.uid = this.entitySeq++;
            fEn.aggro = true;
            fEn.unpaid = true; // it never ends, so it is no way to earn
            this.enemies.push(fEn);
          }
          if (fz.progress >= 100) {
            fz.captured = true;
            this._lightForge(fz);
            IS.Sound.playLevelUp();
            this.spawnShockRing(fz.x, fz.y, 120, '#ffd85e');
            var forgeGold = IS.TASKS.forges.gold * this.getPowerLevel();
            p.gold += forgeGold;
            if (Math.random() < 0.45) {
              this.dropLoot(fz.x, fz.y, 'item', this.genLootItem(this.getLootLevel(), null, IS.Loot.rollRarity(this.getPowerLevel(), 38)));
            }
            this._goldText(fz, forgeGold);
          }
        } else if (fz.progress > 0) {
          fz.progress = Math.max(0, fz.progress - dt * 3.5);
        }
      }
      if (allCaptured) this._startBossSiege();
    } else if (this.floorMode === 'hunt') {
      this._sendTitan(dt);
      // Titans on the hunt enrage every 22s while alive!
      this.huntEnrageTimer -= dt;
      if (this.huntEnrageTimer <= 0) {
        this.huntEnrageTimer = 22;
        for (var hi = 0; hi < this.enemies.length; hi++) {
          var ht = this.enemies[hi];
          if (ht && ht.isHuntTarget && ht.aggro && ht.hp > 0) {
            ht.speed = Math.min(180, ht.speed * 1.12);
            ht.damage = Math.round(ht.damage * 1.12);
            this.spawnShockRing(ht.x, ht.y, 70, '#ff4d4d');
          }
        }
      }
      if (this.huntTargetsKilled >= this.huntTargetsTotal && this.huntTargetsTotal > 0) {
        this._startBossSiege();
      }
    }
  };

  // The titans leave their rooms and come for the tank one after another
  Game.prototype._sendTitan = function (dt) {
    var rule = IS.TASKS.hunt, titans = this.enemies.filter(function (e) { return e.isHuntTarget && e.hp > 0; });
    var next = titans.find(function (e) { return !e.aggro; });
    if (!next) return;
    this.huntNext -= dt;
    if (titans.every(function (e) { return !e.aggro; })) this.huntNext = Math.min(this.huntNext, rule.soon); // nobody hunts: no long wait
    if (this.huntNext > 0) return;
    this.huntNext = rule.next;
    next.aggro = true;
    this.spawnShockRing(next.x, next.y, 90, '#ff4d4d');
    IS.Sound.playAlarm();
    this.ui.showBanner(say('🎯 Титан вышел на охоту за вами'), 'danger');
  };

  // A captured forge shoots at everybody near it until the floor ends or somebody puts it out
  Game.prototype._lightForge = function (fz) {
    var rule = IS.TASKS.forges, t = new IS.SentryTurret(fz.x, fz.y, Math.max(4, Math.round(this.player.stats.finalDmg * rule.damage)), 99999, true);
    t.forge = true;
    t.range = rule.range;
    t.maxHp = t.hp = rule.hp + rule.hpPower * this.getPowerLevel();
    this.turrets.push(t);
  };

  // The forge that the boss wants back, and the way to it
  Game.prototype._forgeFor = function (e) {
    var best = null, bestD = Infinity;
    this.turrets.forEach(function (t) {
      var d = t.forge && t.hp > 0 ? U.dist(e.x, e.y, t.x, t.y) : Infinity;
      if (d < bestD) { best = t; bestD = d; }
    });
    if (best && (this._forgeWayTo !== best || this.time > this._forgeWayUntil)) {
      this._forgeWay = this.map.buildFlowField(best.x, best.y, true);
      this._forgeWayTo = best;
      this._forgeWayUntil = this.time + 1;
    }
    return best;
  };

  Game.prototype._updateProps = function (dt) {
    var p = this.player;
    for (var i = this.props.length - 1; i >= 0; i--) {
      var prp = this.props[i];
      if (prp.hitFlash > 0) prp.hitFlash -= dt;
      if (prp.kind === 'tesla_pylon' && prp.cooldown > 0) prp.cooldown -= dt;
      if (prp.kind === 'neutral_turret' && !prp.captured) {
        if (U.dist(p.x, p.y, prp.x, prp.y) <= 68) {
          prp.capture += dt / 2.6;
          if (prp.capture >= 1) {
            prp.captured = true;
            var tDmg = Math.round(p.stats.finalDmg * 0.85 * (1 + p.stats.skillPower / 100));
            this.turrets.push(new IS.SentryTurret(prp.x, prp.y, tDmg, 9999, true));
            IS.Sound.playLevelUp();
            this.spawnShockRing(prp.x, prp.y, 85, '#6eff80');
            this.addFloatingText(prp.x, prp.y - 24, say('Турель захвачена'), '#6eff80', 14);
            this.props.splice(i, 1);
          }
        } else if (prp.capture > 0) {
          prp.capture = Math.max(0, prp.capture - dt * 0.25);
        }
      }
    }
  };

  Game.prototype._detonateBarrel = function (idx) {
    var b = this.props[idx];
    if (!b) return;
    this.props.splice(idx, 1);
    var p = this.player, before = this.blownUp;
    this.blownUp = 0; // counted in onEnemyKilled; a barrel next to it counts its own
    var dmg = Math.round((p ? p.stats.finalDmg : 30) * 3.0);
    var rad = 112;
    var col = b.element === 'cryo' ? '#7ef5ff' : (b.element === 'acid' ? '#8cff47' : '#ff7326');
    IS.Sound.at(b.x, b.y).playExplosion(true, b.element);
    this.spawnParticles(b.x, b.y, col, 26, 200);
    this.spawnShockRing(b.x, b.y, rad, col);
    this.spawnBlast(b.x, b.y, rad, b.element === 'cryo' || b.element === 'acid' ? b.element : 'fire');
    this.addFloatingText(b.x, b.y - 20, b.element === 'cryo' ? say('Холод') : (b.element === 'acid' ? say('Кислота') : say('Взрыв')), col, 14);

    // Apply elemental effect + chain reactions to all enemies in radius!
    for (var i = this.enemies.length - 1; i >= 0; i--) {
      if (i >= this.enemies.length) i = this.enemies.length - 1;
      if (i < 0) break;
      var en = this.enemies[i];
      if (!en || en.hp <= 0) continue;
      if (U.dist(b.x, b.y, en.x, en.y) <= rad + en.radius) {
        if (b.element === 'cryo') {
          en.slowTimer = Math.max(en.slowTimer, 4.5);
          if (en.stunImmunity <= 0) en.stunTimer = Math.max(en.stunTimer, en.tier === 'boss' ? 0.6 : 2.2);
        } else if (b.element === 'acid') {
          en.acidTimer = 5.0;
          en.acidDps = Math.max(en.acidDps, Math.round(dmg * 0.25));
        } else {
          en.burnTimer = 4.0;
          en.burnDps = Math.max(en.burnDps, Math.round(dmg * 0.25));
          if (en.slowTimer > 0 || en.stunTimer > 0) this._triggerShatter(en, dmg);
        }
      }
    }
    this._doSplash(b.x, b.y, rad, dmg, true);
    IS.Contracts.note(this, 'barrel', { kills: this.blownUp });
    this.blownUp = before;
  };

  Game.prototype._triggerTeslaPylon = function (pylon) {
    if (pylon.cooldown > 0) return;
    pylon.cooldown = 1.6;
    pylon.hitFlash = 0.2;
    var dmg = Math.round(this.player.stats.finalDmg * 1.9);
    IS.Sound.playSkill('overcharge');
    this.spawnShockRing(pylon.x, pylon.y, 110, '#c48aff');
    this.addFloatingText(pylon.x, pylon.y - 22, say('Разряд'), '#d4a6ff', 13);
    for (var i = this.enemies.length - 1; i >= 0; i--) {
      if (i >= this.enemies.length) i = this.enemies.length - 1;
      if (i < 0) break;
      var en = this.enemies[i];
      if (en && en.hp > 0 && U.dist(pylon.x, pylon.y, en.x, en.y) <= 230) {
        this.lightningArcs.push({ x1: pylon.x, y1: pylon.y, x2: en.x, y2: en.y, life: 0.3, maxLife: 0.3 });
        en.takeDamage(en.acidTimer > 0 ? dmg * 1.45 : dmg, true, this, true);
      }
    }
    // Interactive Boss Mechanic: Shooting Archon Tesla's linked pylon OVERLOADS & STUNS him!
    if (this.activeBoss && this.activeBoss.hp > 0 && this.activeBoss.linkedPylon === pylon) {
      var ab = this.activeBoss;
      ab.linkedPylon = null;
      ab.teslaWardActive = false;
      ab.shieldHp = 0;
      ab.stunTimer = Math.max(ab.stunTimer || 0, 2.2);
      var shockDmg = Math.max(dmg * 2, Math.round(ab.maxHp * 0.10));
      this.lightningArcs.push({ x1: pylon.x, y1: pylon.y, x2: ab.x, y2: ab.y, life: 0.55, maxLife: 0.55 });
      this.spawnShockRing(ab.x, ab.y, 135, '#78d2ff');
      ab.takeDamage(shockDmg, true, this, true);
      this.addFloatingText(ab.x, ab.y - ab.radius - 16, say('Оглушён'), '#78d2ff', 16);
    }
    // Arc to another Tesla Pylon!
    for (var pi = 0; pi < this.props.length; pi++) {
      var other = this.props[pi];
      if (other !== pylon && other.kind === 'tesla_pylon' && other.cooldown <= 0 && U.dist(pylon.x, pylon.y, other.x, other.y) <= 440) {
        this.lightningArcs.push({ x1: pylon.x, y1: pylon.y, x2: other.x, y2: other.y, life: 0.35, maxLife: 0.35 });
        this._triggerTeslaPylon(other);
      }
    }
  };

  // A convoy, a cursed chest or a rival somewhere on the floor
  Game.prototype._startEvent = function () {
    var rm = (this.activeRift && this.activeRift.mods) || {};
    var kind = U.pick(['convoy', 'cursed_chest', 'rival']);
    var evEp = this.map.getEagleWorldPos();
    var safeRooms = this.map.rooms.filter(function (rObj) {
      return U.dist(rObj.cx * TS + TS / 2, rObj.cy * TS + TS / 2, evEp.x, evEp.y) >= 470;
    });
    var spRoom = U.pick(safeRooms.length ? safeRooms : [this.map.rooms[0]]);
    var sp = this._fairPlace(function () { return this._findFreeSpotInRoom(spRoom, 360); }) || { x: spRoom.cx * TS + TS / 2, y: spRoom.cy * TS + TS / 2 };

    if (kind === 'convoy') {
      var conv = new IS.EnemyTank(sp.x, sp.y, 'scout', this.map.floor, 'unique', rm, this.abyssMutations);
      conv.uid = this.entitySeq++;
      conv.tellName('convoy');
      conv.color = '#d99e26';
      conv.trim = '#fff099';
      conv.isConvoy = true;
      conv.speed = 92;
      conv.maxHp = Math.round(conv.maxHp * 1.35);
      conv.hp = conv.maxHp;
      this.enemies.push(conv);
      this.activeEvent = { kind: 'convoy', entity: conv, timer: 28, coinTick: 1.0, x: conv.x, y: conv.y };
      this.ui.showBanner(say('💰 Золотой конвой уходит к порталу'), 'unique');
    } else if (kind === 'cursed_chest') {
      this.activeEvent = { kind: 'cursed_chest', x: sp.x, y: sp.y, activated: false, timer: 18, spawnCd: 2.0 };
      this.ui.showBanner(say('☠️ На этаже проклятый сундук'), 'unique');
    } else {
      var riv = new IS.EnemyTank(sp.x, sp.y, 'soldier', this.map.floor, 'unique', rm, this.abyssMutations);
      riv.uid = this.entitySeq++;
      riv.tellName('rival');
      riv.color = '#6e1b4f';
      riv.trim = '#ff66cc';
      riv.isRival = true;
      riv.aggro = true;
      riv.fanCd = 3.5;
      riv.maxHp = Math.round(riv.maxHp * 1.5);
      riv.hp = riv.maxHp;
      this.enemies.push(riv);
      this.activeEvent = { kind: 'rival', entity: riv, x: riv.x, y: riv.y };
      this.ui.showBanner(say('⚔️ На этаже танк-соперник'), 'danger');
    }
  };

  Game.prototype._updateEvents = function (dt) {
    var p = this.player;
    var rm = (this.activeRift && this.activeRift.mods) || {};

    if (!this.activeEvent) {
      // No new events on a cleared floor, but one already on the map goes on:
      // the cursed chest must still open.
      if (this.map.portalOpen || this.lava || !IS.Lessons.open(this, 'events')) return;
      this.eventSpawnTimer -= dt;
      if (this.eventSpawnTimer <= 0 && this.map.rooms.length > 0) {
        this.eventSpawnTimer = 55;
        this._fairFoe('event', this._startEvent);
      }
      return;
    }

    var ev = this.activeEvent;
    if (ev.kind === 'convoy') {
      var cEn = ev.entity;
      if (!cEn || cEn.hp <= 0 || this.enemies.indexOf(cEn) === -1) {
        this.activeEvent = null;
        return;
      }
      ev.x = cEn.x; ev.y = cEn.y;
      ev.timer -= dt;
      ev.coinTick -= dt;
      if (ev.coinTick <= 0) {
        ev.coinTick = 1.4;
        this.dropLoot(cEn.x, cEn.y, 'gold', 12 * this.getPowerLevel());
      }
      var pt = this.map.getPortalWorldPos();
      if (ev.timer <= 0 || U.dist(cEn.x, cEn.y, pt.x, pt.y) < 50) {
        var idx = this.enemies.indexOf(cEn);
        if (idx !== -1) this.enemies.splice(idx, 1);
        this.ui.addLog(say('💰 Золотой конвой ушёл'));
        this.activeEvent = null;
      }
    } else if (ev.kind === 'cursed_chest') {
      if (!ev.activated) {
        if (U.dist(p.x, p.y, ev.x, ev.y) < 42) {
          ev.activated = true;
          IS.Sound.playAlarm();
          this.ui.showBanner(say('☠️ Продержитесь 18 с'), 'danger');
        }
      } else {
        ev.timer -= dt;
        ev.spawnCd -= dt;
        if (ev.spawnCd <= 0 && this.enemies.length < IS.ENEMY_DENSITY.reinforceLimit) {
          ev.spawnCd = 3.2;
          for (var ci = 0; ci < 2; ci++) {
            var cen = this._fairFoe('trial', function () {
              var csp = this._findFreeSpotNear(ev.x + U.rand(-120, 120), ev.y + U.rand(-120, 120), 28);
              return new IS.EnemyTank(csp.x, csp.y, this._pickEnemyType(this.map.floor), this.map.floor, ci === 0 ? 'champion' : 'normal', rm, this.abyssMutations);
            });
            cen.uid = this.entitySeq++;
            cen.aggro = true;
            this.enemies.push(cen);
          }
        }
        if (ev.timer <= 0) {
          IS.Sound.playLootDrop('unique');
          this.spawnShockRing(ev.x, ev.y, 130, '#ff8c24');
          this.dropLoot(ev.x, ev.y, 'item', this.genLootItem(this.getLootLevel() + 1, null, 'unique'));
          this.dropLoot(ev.x + 18, ev.y, 'gold', 70 * this.getPowerLevel());
          this.activeEvent = null;
        }
      }
    } else if (ev.kind === 'rival') {
      var rEn = ev.entity;
      if (!rEn || rEn.hp <= 0 || this.enemies.indexOf(rEn) === -1) {
        this.activeEvent = null;
        return;
      }
      ev.x = rEn.x; ev.y = rEn.y;
      rEn.fanCd -= dt;
      if (rEn.fanCd <= 0 && U.dist(rEn.x, rEn.y, p.x, p.y) < 360) {
        rEn.fanCd = 4.2;
        var baseAng = Math.atan2(p.y - rEn.y, p.x - rEn.x);
        for (var fi = -2; fi <= 2; fi++) {
          var a = baseAng + fi * 0.16;
          this.projectiles.push(new IS.Projectile({
            x: rEn.x + Math.cos(a) * 18, y: rEn.y + Math.sin(a) * 18,
            vx: Math.cos(a) * 380, vy: Math.sin(a) * 380,
            radius: 5, fromPlayer: false, owner: rEn,
            damage: Math.round(rEn.damage * 0.9), brickPower: 2, color: '#ff66cc'
          }));
        }
      }
    }
  };

  Game.prototype._updateBiomeCataclysm = function (dt) {
    // 1. Update telegraphed HOT warnings -> turn tile into walkable scorching T.HOT!
    for (var wi = this.hotWarnings.length - 1; wi >= 0; wi--) {
      var hw = this.hotWarnings[wi];
      hw.timer -= dt;
      if (hw.timer <= 0) {
        if (this.map.getTile(hw.c, hw.r) === T.FLOOR || this.map.getTile(hw.c, hw.r) === T.ICE) {
          this.map.setTile(hw.c, hw.r, T.HOT);
          this.hotTiles.push({ c: hw.c, r: hw.r, life: 4.5, tick: 0.25 });
        }
        this.hotWarnings.splice(wi, 1);
      }
    }
    // 2. Active HOT magma tiles scorch anyone standing on them (both player & enemies!) then cool down
    for (var hi = this.hotTiles.length - 1; hi >= 0; hi--) {
      var ht = this.hotTiles[hi];
      ht.life -= dt;
      ht.tick -= dt;
      if (ht.tick <= 0) {
        ht.tick = 0.45;
        var wx = ht.c * TS + TS / 2, wy = ht.r * TS + TS / 2;
        if (!this.player.dead && U.dist(this.player.x, this.player.y, wx, wy) < TS * 0.65) {
          this.player.takeDamage(Math.round(8 + this.getPowerLevel() * 3), null, this);
        }
        for (var ei = this.enemies.length - 1; ei >= 0; ei--) {
          if (ei >= this.enemies.length) ei = this.enemies.length - 1;
          if (ei < 0) break;
          var en = this.enemies[ei];
          if (en && en.hp > 0 && U.dist(en.x, en.y, wx, wy) < TS * 0.7) {
            if (en.typeId === 'gear_juggernaut' && !(en.steamVulnerableTimer > 0)) {
              en.steamVulnerableTimer = 6.5;
              this.spawnShockRing(en.x, en.y, 95, '#ffcf5c');
              this.addFloatingText(en.x, en.y - 30, say('Броня вскрыта'), '#ffcf5c', 14);
            }
            en.takeDamage(Math.round(14 * this.getPowerLevel()), false, this, true);
          }
        }
      }
      if (ht.life <= 0) {
        if (this.map.getTile(ht.c, ht.r) === T.HOT) this.map.setTile(ht.c, ht.r, T.FLOOR);
        this.hotTiles.splice(hi, 1);
      }
    }

    // 3. Trigger periodic biome-specific cataclysms (Floor 2+)
    if (this.map.floor < 2 || this.map.theme.home || this.map.portalOpen || this.lava || !IS.Lessons.open(this, 'cataclysm')) return;
    this.cataclysmTimer -= dt;
    if (this.cataclysmTimer > 0) return;
    this.cataclysmTimer = 18;
    var layout = this.map.theme.layout;
    var pc = Math.floor(this.player.x / TS), pr = Math.floor(this.player.y / TS);

    if (layout === 'lava_bridges' || layout === 'obsidian_arena' || layout === 'blood_cathedral' || layout === 'sunken_crypt') {
      // Magma / Blood / Geyser Surge: telegraph 6 walkable floor tiles near combat for 2.0s before erupting!
      var placed = 0;
      for (var tries = 0; tries < 24 && placed < 6; tries++) {
        var tc = U.clamp(pc + U.randInt(-6, 6), 2, this.map.cols - 3);
        var tr = U.clamp(pr + U.randInt(-5, 5), 2, this.map.rows - 3);
        if (this.map.getTile(tc, tr) === T.FLOOR) {
          this.hotWarnings.push({ c: tc, r: tr, timer: 2.0 });
          placed++;
        }
      }
    } else if (layout === 'storm_spire') {
      // Sky Lightning Barrage: 4 telegraphed mortar-style lightning strikes near combat!
      for (var li = 0; li < 4; li++) {
        var lx = U.clamp(this.player.x + U.rand(-220, 220), TS * 2, this.map.width - TS * 2);
        var ly = U.clamp(this.player.y + U.rand(-180, 180), TS * 2, this.map.height - TS * 2);
        this.mortars.push(new IS.MortarStrike({
          x: lx, y: ly, radius: 62, delay: 1.45,
          damage: Math.round(18 + this.getPowerLevel() * 7), fromPlayer: false, brickPower: 1
        }));
      }
    } else if (layout === 'ash_desert') {
      // Ash Sandstorm: 4 scorching ember pockets + brief slow on nearby enemies!
      var aPlaced = 0;
      for (var at = 0; at < 16 && aPlaced < 4; at++) {
        var ac = U.clamp(pc + U.randInt(-6, 6), 2, this.map.cols - 3);
        var ar = U.clamp(pr + U.randInt(-5, 5), 2, this.map.rows - 3);
        if (this.map.getTile(ac, ar) === T.FLOOR) {
          this.hotWarnings.push({ c: ac, r: ar, timer: 2.1 });
          aPlaced++;
        }
      }
      for (var ae = 0; ae < this.enemies.length; ae++) {
        if (this.enemies[ae] && this.enemies[ae].hp > 0) {
          this.enemies[ae].slowTimer = Math.max(this.enemies[ae].slowTimer || 0, 2.5);
        }
      }
    } else if (layout === 'clockwork_vault') {
      // Steam & Oil Vent: hot steam pockets + slick oiled conveyor tiles!
      for (var ci = 0; ci < 3; ci++) {
        var sc = U.clamp(pc + U.randInt(-5, 5), 2, this.map.cols - 3);
        var sr = U.clamp(pr + U.randInt(-4, 4), 2, this.map.rows - 3);
        if (this.map.getTile(sc, sr) === T.FLOOR) {
          if (ci === 0) this.map.setTile(sc, sr, T.ICE);
          else this.hotWarnings.push({ c: sc, r: sr, timer: 2.0 });
        }
      }
    } else if (layout === 'frost_ring') {
      // Blizzard freezes nearby floor tiles to slick ICE & chills enemies
      for (var fi = 0; fi < 5; fi++) {
        var fc = U.clamp(pc + U.randInt(-5, 5), 2, this.map.cols - 3);
        var fr = U.clamp(pr + U.randInt(-4, 4), 2, this.map.rows - 3);
        if (this.map.getTile(fc, fr) === T.FLOOR) this.map.setTile(fc, fr, T.ICE);
      }
    } else if (layout === 'toxic_ruins') {
      // Swamp overgrowth sprouts fresh BUSH tiles (great wildfire fuel!)
      for (var bi = 0; bi < 4; bi++) {
        var bc = U.clamp(pc + U.randInt(-6, 6), 2, this.map.cols - 3);
        var br = U.clamp(pr + U.randInt(-5, 5), 2, this.map.rows - 3);
        if (this.map.getTile(bc, br) === T.FLOOR && Math.abs(bc - pc) + Math.abs(br - pr) >= 2) {
          this.map.setTile(bc, br, T.BUSH);
        }
      }
    }
  };

  Game.prototype._updateEvolutions = function (dt) {
    var p = this.player;
    var evos = (p && p.stats && p.stats.evolutions) || [];
    if (evos.length === 0) return;

    // Evolution 1: ⚡ STORM NET (Drones + Storm Rune = electric web between drones & tank!)
    if (evos.indexOf('storm_net') !== -1 && p.stats.droneCount > 0) {
      this.evoStormTimer -= dt;
      if (this.evoStormTimer <= 0) {
        this.evoStormTimer = 0.48;
        var arcDmg = Math.round(p.stats.finalDmg * 0.65);
        for (var di = 0; di < p.stats.droneCount; di++) {
          var da = p.droneAngle + (Math.PI * 2 / p.stats.droneCount) * di;
          var dx = p.x + Math.cos(da) * 40, dy = p.y + Math.sin(da) * 40;
          var nextA = p.droneAngle + (Math.PI * 2 / p.stats.droneCount) * ((di + 1) % p.stats.droneCount);
          var nx = p.stats.droneCount > 1 ? (p.x + Math.cos(nextA) * 40) : p.x;
          var ny = p.stats.droneCount > 1 ? (p.y + Math.sin(nextA) * 40) : p.y;
          this.lightningArcs.push({ x1: dx, y1: dy, x2: nx, y2: ny, life: 0.22, maxLife: 0.22 });
          for (var ei = this.enemies.length - 1; ei >= 0; ei--) {
            if (ei >= this.enemies.length) ei = this.enemies.length - 1;
            if (ei < 0) break;
            var en = this.enemies[ei];
            if (en && en.hp > 0 && U.dist(dx, dy, en.x, en.y) < 75) {
              this.lightningArcs.push({ x1: dx, y1: dy, x2: en.x, y2: en.y, life: 0.22, maxLife: 0.22 });
              en.takeDamage(arcDmg, false, this, true);
            }
          }
        }
      }
    }

    // Evolution 2: ☄️ METEOR RAIN (Fire Aura + Inferno Rune = periodic falling meteors!)
    if (evos.indexOf('meteor_rain') !== -1 && this.enemies.length > 0) {
      this.evoMeteorTimer -= dt;
      if (this.evoMeteorTimer <= 0) {
        this.evoMeteorTimer = 2.4;
        var best = null, bestD = 380;
        for (var mi = 0; mi < this.enemies.length; mi++) {
          var cand = this.enemies[mi];
          var d = U.dist(p.x, p.y, cand.x, cand.y);
          if (d < bestD) { bestD = d; best = cand; }
        }
        if (best) {
          this.mortars.push(new IS.MortarStrike({
            x: best.x, y: best.y, radius: 74, delay: 0.65,
            damage: Math.round(p.stats.finalDmg * 2.5),
            fromPlayer: true, canBreakSteel: false, brickPower: 3
          }));
        }
      }
    }
  };

  // Raids on the Eagle (specs/eagle-matters/): a warning, a breach in the side wall, a squad.
  // The next one is counted from the end of the last.
  Game.prototype._updatePatrols = function (dt) {
    var R = IS.EAGLE_RULES, next = this.raidWarning;
    this._updateSly(dt); // it has begun and goes on also beside the boss
    // Waves and ambushes are the attack on the floors where the Eagle is the task
    if (this.map.portalOpen || (this.siegeTriggered && !this._hqStands()) || this.hq && this.hq.fallen || this.floorMode === 'siege' || this.floorMode === 'escort' || this.lava) {
      this.raidWarning = null;
      return;
    }
    if (next) {
      next.left -= dt;
      if (next.left <= 0) {
        this.raidWarning = null;
        this._startRaid(next);
      }
      return;
    }
    if (this.enemies.some(function (e) { return e.raider; }) || this._thievesToCome()) return;
    if (this.raidNo && this.getPowerLevel() === 1) return; // floor 1 only shows what a raid is
    this.patrolTimer -= dt;
    if (this.patrolTimer > 0 || this.enemies.length >= IS.ENEMY_DENSITY.patrolLimit) return;
    this.patrolTimer = Math.round(R.pause * (this._doubleRaid() ? 0.72 : 1));
    this.raidNo++;
    this.eagleSaid = this.time;
    var sly = this._slyDoors();
    this.raidWarning = sly ? Object.assign(sly.first, { left: R.warn, sly: sly.second }) : Object.assign(this._raidDoor(), { left: R.warn });
    IS.Sound.playBossHorn();
    if (!IS.Lessons.saysNext(this, 'eagle') && !IS.Lessons.saysNext(this, 'raid')) {
      if (sly) this.ui.showBanner(sly.first.side === 'left' ? say('Враги прорываются слева') : say('Враги прорываются справа'), 'danger'); // not "to the Eagle": the line does not lie
      else this.ui.showBanner(this.raidWarning.hq ? say('Из штаба вышел отряд к Орлу') : { left: say('Отряд прорывается к Орлу слева'), right: say('Отряд прорывается к Орлу справа'), front: say('Отряд врага идёт к Орлу') }[this.raidWarning.side], 'danger');
    }
  };

  Game.prototype._doubleRaid = function () {
    return this.activeAscension >= 10 || !!(this.abyssMutations && this.abyssMutations.double_patrol);
  };

  // Where the raid enters: the left or the right wall, the one farther from the player, out of sight, with a way to the Eagle.
  // On floor 1 and where both sides are closed: the portal.
  Game.prototype._raidDoor = function () {
    var m = this.map, at = m.getPortalWorldPos(), eagle = m.getEagleWorldPos(), p = this.player;
    var hq = this._hqStands();
    if (hq) return { side: 'front', hq: true, x: hq.x, y: hq.y + TS * 3 };
    var front = { side: 'front', x: at.x, y: at.y + TS * 2 };
    if (this.getPowerLevel() === 1) return front;
    return this._doorAt(p.x > eagle.x ? ['left', 'right'] : ['right', 'left'], (this.runSeed || 'RAID') + '|' + m.floor + '|' + this.raidNo) || front;
  };

  // A place in one of the side walls, far from the Eagle, with a way to him. A raid comes from out of sight; a wave is
  // announced long before, so its place does not depend on the player and the size of the screen (Daily Run).
  // to: the nearest places to it, and not to the Eagle
  Game.prototype._doorAt = function (sides, key, inSight, to) {
    var m = this.map, eagle = m.getEagleWorldPos(), p = this.player, flow = m.buildFlowField(eagle.x, eagle.y, true);
    for (var i = 0; i < sides.length; i++) {
      var c = sides[i] === 'left' ? 1 : m.cols - 2, step = sides[i] === 'left' ? 1 : -1, found = [];
      // Not beside the yard of the Eagle: the ways round the field are narrow, and a wave would come out at his wall
      for (var r = 6; r < m.rows - 8; r++) {
        var x = c * TS + TS / 2, y = r * TS + TS / 2;
        if (U.dist(x, y, eagle.x, eagle.y) < IS.EAGLE_RULES.far) continue;
        if (!inSight && Math.abs(x - p.x) < this.viewW / 2 + 60 && Math.abs(y - p.y) < this.viewH / 2 + 60) continue;
        // Behind the wall: at most five tiles of brick up to the first open one
        for (var k = 0; k < 6; k++) {
          var t = m.getTile(c + step * k, r);
          if (t === T.STEEL || t === T.LAVA) break;
          if (t === T.BRICK) continue;
          if (U.dist(x + step * k * TS, y, eagle.x, eagle.y) >= IS.EAGLE_RULES.far && flow[r * m.cols + c + step * k] < 32000) found.push({ side: sides[i], c: c, r: r, dig: k, step: step, x: x, y: y, way: flow[r * m.cols + c + step * k] });
          break;
        }
      }
      if (!found.length) continue;
      var far = function (d) { return to ? U.dist(d.x, d.y, to.x, to.y) : d.way; };
      found.sort(function (a, b) { return far(a) - far(b) || a.r - b.r; });
      return found[Math.floor(IS.RNG.at(key + '|door') * (to ? Math.min(3, found.length) : Math.ceil(found.length / 2)))]; // one of the nearer half
    }
    return null;
  };

  // The wall falls in. heard: not farther away than so many px for the ear
  Game.prototype._breach = function (door, heard) {
    var last = this.breaches[this.breaches.length - 1];
    if (door.side === 'front' || (last && last.x === door.x && last.y === door.y)) return;
    for (var k = 0; k <= door.dig; k++) {
      if (this.map.getTile(door.c + door.step * k, door.r) === T.BRICK) this.map.setTile(door.c + door.step * k, door.r, T.FLOOR);
    }
    this.breaches.push({ side: door.side, x: door.x, y: door.y });
    this.spawnParticles(door.x, door.y, '#8a7a68', 26, 190);
    var p = this.player, near = heard ? Math.min(1, heard / (U.dist(door.x, door.y, p.x, p.y) || 1)) : 1;
    IS.Sound.at(p.x + (door.x - p.x) * near, p.y + (door.y - p.y) * near).playExplosion(true);
    this.eagleFlowTimer = 0;
  };

  Game.prototype._byDoor = function (door, i) {
    return this._findFreeSpotNear(door.x + door.step * TS * Math.min(i, door.dig + 1), door.y, 26);
  };

  Game.prototype._raidCount = function () {
    return Math.min(3, 1 + Math.floor(this.map.floor / 2)) * (this._doubleRaid() ? 2 : 1) + IS.ENEMY_DENSITY.raidExtra;
  };

  Game.prototype._raidKind = function () {
    var type = this._pickEnemyType(this.map.floor);
    return type === 'mortar' || type === 'kamikaze' ? 'soldier' : type;
  };

  // pick: says { type, tier } once the place is found
  Game.prototype._addRaider = function (door, i, pick) {
    var en = this._fairFoe('raid' + this.raidNo, function () {
      var at = door.side === 'front' ? this._findFreeSpotNear(door.x + (i - 1) * 42, door.y, 24) : this._byDoor(door, i), is = pick.call(this);
      return new IS.EnemyTank(at.x, at.y, is.type, this.map.floor, is.tier, (this.activeRift && this.activeRift.mods) || {});
    });
    en.uid = this.entitySeq++;
    en.targetEagle = true;
    en.raider = true;
    en.raidNo = this.raidNo;
    en.aggro = true;
    this.enemies.push(en);
    return en;
  };

  Game.prototype._startRaid = function (door) {
    var floor = this.map.floor, R = IS.EAGLE_RULES, count = this._raidCount();
    this.raid = { no: this.raidNo, took: 0, share: this.getPowerLevel() === 1 ? R.lesson : R.raid[IS.difficultyRules(this.runDifficulty).id] };
    this._breach(door);
    if (door.sly) {
      this._startSly(door, count);
      return;
    }
    for (var i = 0; i < count; i++) {
      this._addRaider(door, i, function () {
        return { type: this._raidKind(), tier: IS.Lessons.tierOf(this, i === 0 && IS.RNG.at((this.runSeed || 'RAID') + '|' + floor + '|' + this.raidNo + '|lead') < (0.30 + floor * 0.08) ? 'champion' : 'normal') };
      });
    }
  };

  // The raid has taken its share: from now on it hunts the player
  Game.prototype._endRaid = function () {
    if (this.raid && this.raid.sly) this.raid.sly.hold = this.raid.sly.thieves.length = 0; // those who have not come yet do not come
    this.enemies.forEach(function (e) {
      if (!e.raider) return;
      e.raider = e.targetEagle = e.atEagle = false;
      e.part = null;
      e.aggro = true;
    });
  };

  Game.prototype.triggerSiegeEarly = function () {
    if (this.fightStands() || this.siegeTriggered || this.map.portalOpen || this.lava || !IS.Lessons.open(this, 'early')) return;
    IS.Lessons.used(this, 'early');
    if (this.time > this.siegeConfirmUntil) {
      this.siegeConfirmUntil = this.time + 3.5;
      var bonus = this.floorMode === 'altars' ? this.altars.length : 0;
      var extraMsg = bonus > 0 ? ' ' + say('Он будет сильнее, но уникальных предметов: +{n}', { n: bonus }) : '';
      this.ui.showBanner(say('Нажмите ещё раз, чтобы вызвать босса.') + extraMsg, bonus > 0 ? 'unique' : '');
      return;
    }
    this._startBossSiege(this.running && !!this.rafId);
  };

  // seen: called by a button between two frames, and the player is there to see him come
  Game.prototype._startBossSiege = function (seen) {
    if (this.siegeTriggered) return;
    this.siegeTriggered = true;
    IS.Contracts.fact(this, 'flask', false);
    IS.Contracts.fact(this, 'chilled', false);
    IS.Contracts.fact(this, 'fightAt', this.runElapsedSec);

    var pPos = this.map.getPortalWorldPos();
    var rmB = (this.activeRift && this.activeRift.mods) || {};
    var boss = this.enemies.find(function (e) { return e.waits; }); // the last titan is here since the start
    var wakes = !!boss;
    if (boss) {
      boss.waits = false;
      this.spawnShockRing(boss.x, boss.y, 120, '#ff4d4d');
    } else {
      if (this.floorMode === 'siege' && this.siegeDoor) this._breach(this.siegeDoor); // before his seed: the sparks take random numbers
      boss = this._fairFoe('boss', function () {
        var place = this._bossPlace();
        return this._makeBoss(place.x, place.y);
      });
      this.enemies.push(boss);
    }
    // Where he goes while nobody draws him off
    boss.duty = { siege: 'eagle', forges: 'forges' }[this.floorMode] || null;

    // Tactical Altars Risk/Reward: surviving altars buff the Boss AND grant +1 GUARANTEED UNIQUE each!
    this.bossBonusUniques = this._hqStands() ? 0 : this.altars.length;
    if (this.bossBonusUniques > 0) {
      boss.altarBuffs = {};
      for (var ai = 0; ai < this.altars.length; ai++) {
        boss.altarBuffs[this.altars[ai].role] = true;
      }
      if (boss.altarBuffs.shield) {
        boss.shieldMaxHp = Math.round(boss.maxHp * 0.25);
        boss.shieldHp = boss.shieldMaxHp;
        boss.shieldNoRegen = true;
      }
      if (boss.altarBuffs.wrath) {
        boss.speed *= 1.22;
        boss.fireRate *= 0.80;
      }
      boss.maxHp = Math.round(boss.maxHp * (1 + this.altars.length * 0.14));
      boss.hp = boss.maxHp;
    }

    this.activeBoss = boss;

    // Escort vanguard (scales with floor!). The last wave is a guard already, and the titan hunts alone
    var escCount = this.floorMode === 'siege' || this.floorMode === 'hunt' ? 0 : Math.min(4, 2 + Math.floor((this.map.floor - 1) / 2));
    for (var i = 0; i < escCount; i++) {
      // At both sides of the boss, never on him
      var escSide = (i % 2 ? 1 : -1) * (boss.radius + 62 + Math.floor(i / 2) * 50);
      var esc = this._fairFoe('escort', function () {
        var escSpot = this._fairPlace(function () {
          var side = this._findFreeSpotNear(boss.x + escSide, boss.y + TS * 0.5, 22);
          return this._collidesMap(side.x, side.y, 16, false, false) ? this._findFreeSpotNear(boss.x, boss.y + TS * 3, 70) : side; // a narrow road
        });
        return new IS.EnemyTank(escSpot.x, escSpot.y, this._pickEnemyType(this.map.floor), this.map.floor,
          IS.Lessons.tierOf(this, i === 0 && this.map.floor >= 2 ? 'unique' : 'champion'), rmB, this.abyssMutations);
      });
      esc.uid = this.entitySeq++;
      esc.targetEagle = true;
      esc.aggro = true;
      this.enemies.push(esc);
    }

    IS.Sound.playBossHorn();
    this.shakeScreen(1);
    if (this.inFrame || seen) this._showBossEntrance(boss, wakes); // not in a reload or a test
  };

  Game.prototype._makeBoss = function (x, y) {
    var rm = (this.activeRift && this.activeRift.mods) || {};
    // Floor 10 Grand Finale ALWAYS spawns the true Iron Lord boss (no biome cheesing!)
    var id = this.map.floor === (IS.CAMPAIGN_FLOORS || 10) ? 'iron_lord' : this.map.theme.bossId;
    var boss = new IS.EnemyTank(x, y, id, this.map.floor, 'boss', rm, this.abyssMutations);
    boss.uid = this.entitySeq++;
    // Floor 11+ Abyss Chimera Boss: inherits a second boss's special attack kit!
    if (this.map.theme.chimeraBossId) {
      boss.chimeraBossId = this.map.theme.chimeraBossId;
      boss.tellName();
    }
    return boss;
  };

  // The siege: with the last wave. The convoy: on the road before the portal. Otherwise at the portal
  Game.prototype._bossPlace = function () {
    var at = this.map.getPortalWorldPos(), eagle = this.map.getEagleWorldPos(), door = this.siegeDoor;
    if (this.floorMode === 'siege' && door) {
      if (door.side === 'front') return { x: door.x, y: door.y };
      return this._byDoor(door, door.dig + 1);
    }
    if (this.floorMode === 'escort') {
      if (U.dist(eagle.x, at.y + TS, eagle.x, eagle.y) >= 220) return { x: eagle.x, y: at.y + TS };
      var spot = this._findFreeSpotNear(at.x + TS * 7, at.y + TS * 6, 80);
      return U.dist(spot.x, spot.y, eagle.x, eagle.y) >= 220 ? spot : this._findFreeSpotNear(at.x - TS * 7, at.y + TS * 6, 80);
    }
    return { x: at.x, y: at.y + TS * 2 };
  };

  // ==================== ENEMIES & BOSS AI ====================
  Game.prototype._updateEnemies = function (dt) {
    var p = this.player;
    var eaglePos = this.map.getEagleWorldPos();

    for (var i = this.enemies.length - 1; i >= 0; i--) {
      if (i >= this.enemies.length) i = this.enemies.length - 1;
      if (i < 0) break;
      var e = this.enemies[i];
      if (!e || e.hp <= 0) continue;
      if (e.waits) continue; // sleeps until his turn or a hit

      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.recoil > 0) e.recoil = Math.max(0, e.recoil - dt * 22);

      // Burn DoT (reset burnDps when burn expires)
      if (p.hasTrophy('ice')) e.burnTimer = e.burnDps = 0;
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e._burnTick = (e._burnTick || 0) + dt;
        if (e._burnTick >= 0.45) {
          e._burnTick = 0;
          var bMult = e.tier === 'boss' ? (p.stats.bossAltarDmgMult || 1) : 1;
          e.takeDamage(Math.round(e.burnDps * bMult), false, this, true);
          if (e.hp <= 0) continue;
        }
        if (e.burnTimer <= 0) e.burnDps = 0;
        else if (e.fireId && p.classId === 'pyro') this._spreadFire(e, dt);
      }

      // Acid Corrosive DoT (+ Evolution 4: Plague Harvest heals player & Eagle on acid ticks!)
      if (e.acidTimer > 0) {
        e.acidTimer -= dt;
        e._acidTick = (e._acidTick || 0) + dt;
        if (e._acidTick >= 0.5) {
          e._acidTick = 0;
          e.takeDamage(Math.max(2, e.acidDps), false, this, true);
          if (p.stats.evolutions && p.stats.evolutions.indexOf('plague_harvest') !== -1 && !p.dead) {
            p.hp = Math.min(p.stats.maxHp, p.hp + 5);
            this._mendEagle(4);
          }
          if (e.hp <= 0) continue;
        }
        if (e.acidTimer <= 0) e.acidDps = 0;
      }

      if (e.panicTimer > 0) e.panicTimer = Math.max(0, e.panicTimer - dt);
      if (e.calmTimer > 0) e.calmTimer = Math.max(0, e.calmTimer - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.blastCd > 0) e.blastCd -= dt;
      if (e.meltTimer > 0) e.meltTimer -= dt;
      if (e.abyssCurseTimer > 0) e.abyssCurseTimer = Math.max(0, e.abyssCurseTimer - dt);

      // Shielded elite regen (skip for one-time Boss Shield Altar barriers!)
      if (e.shieldMaxHp > 0 && e.shieldHp <= 0 && !e.shieldNoRegen) {
        e.shieldRegenCd += dt;
        if (e.shieldRegenCd >= 7.5) {
          e.shieldRegenCd = 0;
          e.shieldHp = e.shieldMaxHp;
        }
      }

      // Boss phase-shift barrier ALWAYS ticks down even when stunned/frozen!
      if (e.markedTimer > 0) e.markedTimer = Math.max(0, e.markedTimer - dt);
      if (e.steamVulnerableTimer > 0) e.steamVulnerableTimer = Math.max(0, e.steamVulnerableTimer - dt);
      if (e.tier === 'boss' && e.phaseInvulnTimer > 0) {
        e.phaseInvulnTimer = Math.max(0, e.phaseInvulnTimer - dt);
      }
      // Archon Tesla interactive ward link check
      if (e.tier === 'boss' && e.linkedPylon) {
        if (this.props.indexOf(e.linkedPylon) === -1 || e.linkedPylon.cooldown > 0) {
          e.linkedPylon = null;
          e.teslaWardActive = false;
        }
      }

      // Frost seal freeze OR stun
      if (e.stunImmunity > 0) e.stunImmunity = Math.max(0, e.stunImmunity - dt);
      if (e.trickOn && (e.stunTimer > 0 || this.freezeTimer > 0)) this._breakTrick(e);
      if (e.strikeOn && (e.stunTimer > 0 || this.freezeTimer > 0)) this._endStrike(e);
      if (e.move && e.stunTimer > 0) this._endBossMove(e);
      if (this.freezeTimer > 0 && e.tier !== 'boss') continue;
      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        continue;
      }

      // Berserker elite affix: enrages below 50% HP!
      if (!e.enraged && e.hasAffix('berserker') && e.hp < e.maxHp * 0.5) {
        e.enraged = true;
        e.speed *= 1.48;
        e.fireRate *= 0.72;
        this.spawnParticles(e.x, e.y, '#ff3636', 18, 150);
        this.addFloatingText(e.x, e.y - 22, say('Берсерк'), '#ff4747', 14);
      }

      // Decide target & aggro: wake up on proximity, LOS, damage, or raider/boss duty
      var dPlayer = U.dist(e.x, e.y, p.x, p.y);
      var dEagle = U.dist(e.x, e.y, eaglePos.x, eaglePos.y);

      if (this.floorGraceTimer > 0 && this.floorSpawnPos && U.dist(p.x, p.y, this.floorSpawnPos.x, this.floorSpawnPos.y) > 120) {
        this.floorGraceTimer = 0;
      }

      var canAggroNow = (this.floorGraceTimer <= 0);
      if (!e.aggro && canAggroNow && (dPlayer < 310 || (dPlayer < 450 && this.map.hasLineOfSight(e.x, e.y, p.x, p.y)))) {
        e.aggro = true;
        // Pack aggro: alert nearby squadmates in the same room!
        for (var ai = 0; ai < this.enemies.length; ai++) {
          var ally = this.enemies[ai];
          if (ally && !ally.aggro && U.dist(e.x, e.y, ally.x, ally.y) < 175) {
            ally.aggro = true;
          }
        }
      }

      // Special Event: Golden Convoy flees toward the northern Portal!
      if (e.isConvoy) {
        var ptPos = this.map.getPortalWorldPos();
        var fAng = Math.atan2(ptPos.y - e.y, ptPos.x - e.x);
        e.hullAngle = U.lerpAngle(e.hullAngle, fAng, Math.min(1, dt * 8));
        e.turretAngle = e.hullAngle + Math.PI;
        var cSpd = e.slowTimer > 0 ? e.speed * 0.55 : e.speed;
        this._moveTank(e, Math.cos(fAng) * cSpd * dt, Math.sin(fAng) * cSpd * dt, false);
        continue;
      }

      if (e.fixed && !e.aggro) continue; // a gun of the fort waits
      var lost = p.smoke && e.tier !== 'boss'; // it aims at the smoke that the ram left
      if (e.trick && this._updateTrick(e, dt, lost ? Infinity : dPlayer)) continue;

      var targetX, targetY, targetIsEagle = false, hunts = false; // hunts: the player himself, not the smoke or a bait
      // Others with Eagle duty prefer the player when the player is nearer
      // Raiders go for the Eagle wherever the player is; coming close or shooting them draws them off
      if (e.raider || e.duty) {
        if (dPlayer <= 220 || ((e.hitFlash > 0 || e.shieldHit) && dPlayer < 520)) e.provokedTimer = 3;
        else if (e.provokedTimer > 0) e.provokedTimer -= dt;
        e.shieldHit = false;
      }
      var forge = e.duty === 'forges' && !(e.provokedTimer > 0) ? this._forgeFor(e) : null;
      if (forge) {
        targetX = forge.x;
        targetY = forge.y;
      } else if (e.raider || e.duty === 'eagle' ? !(e.provokedTimer > 0) && e.part !== 'decoy' : (e.targetEagle && !this.lava && dPlayer > 220 && e.hitFlash <= 0 && dEagle < dPlayer * 1.05)) {
        targetX = eaglePos.x;
        targetY = eaglePos.y;
        targetIsEagle = true;
      } else if (e.aggro || e.tier === 'boss' || e.targetEagle) {
        var bait = p.talents.eng_bait && e.tier !== 'boss' ? this._baitFor(e, dPlayer) : null;
        targetX = (bait || (lost ? p.smoke : p)).x;
        targetY = (bait || (lost ? p.smoke : p)).y;
        hunts = !bait && !lost;
      } else {
        // Active Room/Corridor Patrolling (never frozen, and never wanders south into Eagle's Sanctuary!)
        var sanctuaryGuardY = (this.map.eagleTile.r - 9) * TS;
        e.aiTimer -= dt;
        if (e.y > sanctuaryGuardY) {
          e.patrolAngle = -Math.PI / 2 + U.rand(-0.45, 0.45);
        } else if (e.aiTimer <= 0) {
          e.aiTimer = U.rand(1.6, 3.2);
          e.patrolAngle += U.rand(-1.3, 1.3);
        }
        var pPrevX = e.x, pPrevY = e.y;
        var pSpd = e.speed * 0.55;
        e.hullAngle = U.lerpAngle(e.hullAngle, e.patrolAngle, Math.min(1, dt * 6));
        e.turretAngle = U.lerpAngle(e.turretAngle, e.patrolAngle, Math.min(1, dt * 5));
        this._moveTank(e, Math.cos(e.patrolAngle) * pSpd * dt, Math.sin(e.patrolAngle) * pSpd * dt, false);
        if (U.dist(pPrevX, pPrevY, e.x, e.y) < pSpd * dt * 0.35) {
          e.patrolAngle += Math.PI * 0.65 + U.rand(-0.4, 0.4);
        }
        continue;
      }

      e.atEagle = targetIsEagle;
      var distToTarget = U.dist(e.x, e.y, targetX, targetY);
      var angToTarget = Math.atan2(targetY - e.y, targetX - e.x);
      var hasLOS = this.map.hasLineOfSight(e.x, e.y, targetX, targetY);
      e.turretAngle = U.lerpAngle(e.turretAngle, e.panicTimer > 0 ? angToTarget + Math.sin(this.time * 9 + e.uid) * 1.5 : angToTarget, Math.min(1, dt * 7));

      // Special Role 1: Kamikaze Bomb-Runner detonates on contact with Player or Eagle!
      if (e.isKamikaze) {
        var detDist = targetIsEagle ? 44 : (p.radius + e.radius + 14);
        if (distToTarget <= detDist) {
          this._detonateKamikaze(e);
          continue;
        }
        if (!targetIsEagle && distToTarget < 230) IS.Sound.at(e.x, e.y).playWarning('fuse');
      }

      if (e.tier === 'boss') {
        this._bossPhases(e);
        if (this._updateBossMove(e, dt, hasLOS, targetX, targetY)) continue;
      }
      if (IS.STRIKES[e.typeId] && !e.fixed && this._updateStrike(e, dt, distToTarget, angToTarget, hasLOS && !targetIsEagle && !lost)) continue;

      // Special Role 2: Techno-Priest Medic heals nearby wounded enemy tanks!
      e.healBeamTarget = null;
      if (e.isMedic) {
        var bestHurt = null;
        var lowestPct = 0.96;
        for (var hi = 0; hi < this.enemies.length; hi++) {
          var cand = this.enemies[hi];
          if (!cand || cand === e || cand.hp <= 0) continue;
          var pct = cand.hp / cand.maxHp;
          if (pct < lowestPct && U.dist(e.x, e.y, cand.x, cand.y) <= 250 && (!this._knowsPlace('medic') || this.map.hasLineOfSight(e.x, e.y, cand.x, cand.y)) && !this._mendedEnough(e, cand)) {
            lowestPct = pct;
            bestHurt = cand;
          }
        }
        if (bestHurt) {
          e.healBeamTarget = bestHurt;
          e.healCd -= dt;
          if (e.healCd <= 0) {
            e.healCd = bestHurt.tier === 'boss' ? 1.5 : 0.95;
            // Claude Fix: cap Medic healing on Bosses to 1.5% max HP so bosses stay killable!
            var healPct = bestHurt.tier === 'boss' ? 0.015 : 0.08;
            var hAmt = Math.max(8, Math.round(bestHurt.maxHp * healPct));
            bestHurt.hp = Math.min(bestHurt.maxHp, bestHurt.hp + hAmt);
            this.addFloatingText(bestHurt.x, bestHurt.y - bestHurt.radius - 6, '+' + hAmt, '#6eff96', 11);
          }
        }
      }

      // Movement AI using BFS Flow Field around steel & lava!
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiTimer = U.rand(0.9, 1.8);
        if (Math.random() < 0.45) e.strafeDir = -e.strafeDir;
      }

      var flow = targetIsEagle ? this.eagleFlow : (forge ? this._forgeWay : this.playerFlow);
      var flowAng = this.map.getFlowAngle(flow, e.x, e.y);
      // Only drive directly toward target if the corridor is wide enough for THIS tank's full radius!
      var around = !hunts ? null : this._wayAround(e, distToTarget, hasLOS);
      if (around !== null) flowAng = around;
      var clearDirect = around === null && hasLOS && this._hasClearTankPath(e.x, e.y, targetX, targetY, e.radius * 0.9);
      var moveAngle = (!clearDirect && flowAng !== null) ? flowAng : angToTarget;
      // A shield bearer stands behind its open wall, and those it covers fire from there
      var shouldMove = !e.fixed && !(e.hasFrontShield && e.strikeOn) && !(hasLOS && !targetIsEagle && distToTarget < e.range && this._covered(e));
      var preferredRange = e.isKamikaze ? 0 : (e.isFlamer ? 115 : (e.isMortar ? 300 : (e.typeId === 'sniper' ? 280 : (e.isMedic ? 235 : (e.tier === 'boss' ? (IS.BOSS_GUNS[e.typeId] ? IS.BOSS_GUNS[e.typeId].keep : 175) :
        (e.typeId === 'heavy' && e.strikeCd <= 0 && this._canStrike(e) ? 90 : 145))))));

      var place = around !== null || !hunts || e.fixed ? null : this._placeOf(e, dt, distToTarget, angToTarget, hasLOS);
      if (e.raider && this.raid && this.raid.lost > 0) shouldMove = false; // without its leader
      if (around !== null) {
        moveAngle = around;
      } else if (place) {
        if (place.go === null) shouldMove = false;
        else moveAngle = place.go;
      } else if (!targetIsEagle && !e.isKamikaze && distToTarget < preferredRange && hasLOS) {
        // Shieldbearer keeps advancing slowly facing player; others strafe
        if (e.hasFrontShield) {
          moveAngle = angToTarget;
          if (distToTarget < 110) shouldMove = false;
        } else {
          moveAngle = angToTarget + (Math.PI / 2) * (hunts ? this._circling(e) : e.strafeDir);
        }
      } else if (targetIsEagle && !e.isKamikaze && distToTarget < 115 && hasLOS) {
        shouldMove = false;
      }

      if (shouldMove) {
        // Shieldbearer keeps hull angled toward player in LOS to protect with front barrier!
        var hullAim = (e.hasFrontShield && hasLOS && !targetIsEagle) ? angToTarget : moveAngle;
        e.hullAngle = U.lerpAngle(e.hullAngle, hullAim, Math.min(1, dt * 9));
        var prevX = e.x, prevY = e.y;
        var effSpd = e.slowTimer > 0 ? e.speed * 0.55 : e.speed;
        if (place && place.most) effSpd = Math.min(effSpd, place.most);
        var smash = e.tier === 'boss';
        this._moveTank(e, Math.cos(moveAngle) * effSpd * dt, Math.sin(moveAngle) * effSpd * dt, smash);

        // Corner/wall-slide recovery so wide bosses & heavy tanks NEVER wedge on steel corners or lava bridges!
        var actualDist = U.dist(prevX, prevY, e.x, e.y);
        if (actualDist < effSpd * dt * 0.28) {
          var aheadC = Math.floor((e.x + Math.cos(moveAngle) * (e.radius + 12)) / TS);
          var aheadR = Math.floor((e.y + Math.sin(moveAngle) * (e.radius + 12)) / TS);
          if (this.map.getTile(aheadC, aheadR) === T.BRICK && e.fireTimer <= 0.15 && !e.isKamikaze) {
            e.turretAngle = moveAngle;
            if (e.isMortar) {
              this.map.damageTile(aheadC, aheadR, 2, false);
              e.fireTimer = 1.2;
              IS.Sound.at(e.x, e.y).playImpact('wall');
            } else {
              this._fireEnemyWeapon(e, targetX, targetY);
            }
          }
          // Clipping a corner by a few px while following the flow field: first line up with the current tile's
          // center line. The tangent nudges below can push left/right on alternate frames and jitter forever.
          var aligned = false;
          if (flowAng !== null && moveAngle === flowAng) {
            var step = effSpd * dt;
            var alongY = Math.abs(Math.sin(flowAng)) >= Math.abs(Math.cos(flowAng));
            var lateral = alongY
              ? (Math.floor(e.x / TS) * TS + TS / 2) - e.x
              : (Math.floor(e.y / TS) * TS + TS / 2) - e.y;
            if (Math.abs(lateral) > 0.5) {
              var latMove = U.clamp(lateral, -step, step);
              var alX = e.x, alY = e.y;
              this._moveTank(e, alongY ? latMove : 0, alongY ? 0 : latMove, smash);
              aligned = U.dist(alX, alY, e.x, e.y) >= Math.abs(latMove) * 0.5;
            }
          }
          // Try flow field + cardinal/diagonal tangent nudges to slip cleanly around bridge corners!
          var baseSlide = flowAng !== null ? flowAng : moveAngle;
          var slideOffsets = [0, 0.78, -0.78, 1.57, -1.57, 2.35, -2.35];
          for (var si = 0; !aligned && si < slideOffsets.length; si++) {
            var tryA = baseSlide + slideOffsets[si];
            if (this._moveTank(e, Math.cos(tryA) * effSpd * dt, Math.sin(tryA) * effSpd * dt, smash)) {
              if (U.dist(prevX, prevY, e.x, e.y) >= effSpd * dt * 0.30) break;
            }
          }
          // Re-center slightly toward current tile center when wedged on a narrow bridge mouth
          if (!aligned && U.dist(prevX, prevY, e.x, e.y) < effSpd * dt * 0.20) {
            var tcx = Math.floor(e.x / TS) * TS + TS / 2;
            var tcy = Math.floor(e.y / TS) * TS + TS / 2;
            var cAng = Math.atan2(tcy - e.y, tcx - e.x);
            this._moveTank(e, Math.cos(cAng) * effSpd * dt * 0.85, Math.sin(cAng) * effSpd * dt * 0.85, smash);
          }
        }
      }

      // Miner elite drops mines
      if (e.hasAffix('miner')) {
        e.mineCd -= dt;
        if (e.mineCd <= 0 && dPlayer < 380) {
          e.mineCd = 3.8;
          this.mines.push({ x: e.x, y: e.y, fromPlayer: false, damage: Math.round(e.damage * 1.4), life: 16 });
        }
      }

      // Summoner elite periodically spawns flanking scout on safe walkable tile!
      if (e.hasAffix('summoner') && this.enemies.length < IS.ENEMY_DENSITY.reinforceLimit) {
        e.summonCd -= dt;
        if (e.summonCd <= 0 && dPlayer < 450) {
          e.summonCd = 6.8;
          var sSpot = this._findFreeSpotNear(e.x, e.y, 34);
          var sc = new IS.EnemyTank(sSpot.x, sSpot.y, 'scout', this.map.floor, 'normal', this.activeRift && this.activeRift.mods);
          sc.uid = this.entitySeq++;
          sc.aggro = true;
          sc.unpaid = true; // it never ends, so it is no way to earn
          this.enemies.push(sc);
          this.spawnParticles(e.x, e.y, '#d470ff', 14, 120);
        }
      }

      // Regular weapon firing (no blind cross-map sniping of the Eagle!)
      e.fireTimer -= dt;
      if (!e.isKamikaze && e.fireTimer <= 0 && distToTarget < e.range && !(e.side && !this._onScreen(e))) {
        var canShoot = hasLOS || (e.isMortar && (!targetIsEagle || distToTarget < 260)) || (targetIsEagle && distToTarget < 160);
        if (canShoot && e.typeId === 'sniper' && !targetIsEagle && this._canStrike(e)) {
          if (this._strikeTurn(e)) this._startStrike(e, angToTarget);
        } else if (canShoot) {
          this._fireEnemyWeapon(e, targetX, targetY);
        }
      }
    }
  };

  // Three phases and changes of the arena, at the health gates of 66% and 33%
  Game.prototype._bossPhases = function (e) {
    if (e.hp <= Math.ceil(e.maxHp * 0.66) && e.bossPhase === 1) {
      e.bossPhase = 2;
      e.speed *= 1.18;
      e.fireRate *= 0.82;
      this.spawnParticles(e.x, e.y, '#ff5233', 30, 200);
      this.shakeScreen(0.7);
      this._triggerBossArenaShift(e, 2);
    } else if (e.hp <= Math.ceil(e.maxHp * 0.33) && e.bossPhase === 2) {
      e.bossPhase = 3;
      e.speed *= 1.18;
      e.fireRate *= 0.78;
      this.spawnParticles(e.x, e.y, '#ff1f3d', 42, 240);
      this.shakeScreen(0.7);
      this._triggerBossArenaShift(e, 3);
      // Summon desperate boss flankers
      if (this.enemies.length < IS.ENEMY_DENSITY.bossSummonLimit) {
        for (var bf = 0; bf < 2; bf++) {
          var gTank = this._fairFoe('flank', function () {
            var gSpot = this._findFreeSpotNear(e.x + (bf === 0 ? -36 : 36), e.y, 26);
            return new IS.EnemyTank(gSpot.x, gSpot.y, 'scout', this.map.floor, IS.Lessons.tierOf(this, 'champion'), this.activeRift && this.activeRift.mods);
          });
          gTank.uid = this.entitySeq++;
          gTank.aggro = true;
          gTank.targetEagle = true;
          this.enemies.push(gTank);
        }
      }
    }
  };

  // ---- Attacks with a warning: IS.STRIKES (specs/readable-fights/, scenario 4) ----
  Game.prototype._canStrike = function (e) {
    var rule = IS.STRIKES[e.typeId];
    return !!rule && !e.trick && !(e.panicTimer > 0) && !this.player.dead && (!rule.lesson || IS.Lessons.open(this, rule.lesson));
  };

  Game.prototype._startStrike = function (e, angle) {
    e.strikeOn = 'warn';
    e.strikeTimer = IS.STRIKES[e.typeId].warn;
    e.strikeAngle = angle;
    if (e.typeId !== 'shieldbearer') (this.strikeRow = this.strikeRow || []).push(this.time);
    IS.Sound.at(e.x, e.y).playWarning({ sniper: 'aim', scout: 'rush', heavy: 'slam', flamer: 'fire', shieldbearer: 'unfold' }[e.typeId]);
  };

  Game.prototype._endStrike = function (e) {
    e.strikeOn = '';
    e.strikeCd = IS.STRIKES[e.typeId].cd || 0;
    if (e.typeId === 'sniper') e.fireTimer = Math.max(e.fireTimer, e.fireRate * 0.5);
  };

  // One step. True: the enemy is busy with the attack, it neither drives nor fires.
  // sees: the player is the target and nothing stands between
  Game.prototype._updateStrike = function (e, dt, dist, angle, sees) {
    var p = this.player, rule = IS.STRIKES[e.typeId];
    if (!e.strikeOn) {
      if (e.strikeCd === undefined) e.strikeCd = 1.5; // a run saved before the attacks
      e.strikeCd -= dt;
      // The sniper starts instead of its shot
      if (e.typeId === 'sniper' || e.strikeCd > 0 || !sees || dist > rule.reach || !this._canStrike(e) || !this._strikeTurn(e)) return false;
      if (e.typeId === 'scout') {
        // From the side of the tank; after a while from any side
        var side = Math.abs(U.angleDiff(p.hullAngle, angle + Math.PI)) > 0.9 || e.strikeCd < -2.5;
        var rushing = this.enemies.filter(function (o) { return o.typeId === 'scout' && o.strikeOn; }).length;
        if (dist < rule.near || !side || rushing >= 2 || !this._hasClearTankPath(e.x, e.y, p.x, p.y, e.radius * 0.9)) return false;
      }
      if (e.typeId === 'flamer' && this._stripsBurn(e) >= rule.most) return false;
      if (e.typeId === 'shieldbearer') {
        var open = this.enemies.filter(function (o) { return o.typeId === 'shieldbearer' && o.strikeOn; }).length;
        if (open >= rule.most || Math.abs(U.angleDiff(e.hullAngle, angle)) > 0.6 || !this._hasToCover(e, rule.help, angle)) return false;
        this._startStrike(e, angle);
        return false; // it goes on shooting over its shield
      }
      this._startStrike(e, angle);
      return true;
    }

    e.strikeTimer -= dt;
    if (e.typeId === 'shieldbearer') {
      this._holdWall(e, rule, dt);
      return false;
    }
    if (e.strikeOn === 'act' && e.typeId === 'flamer') {
      e.turretAngle = e.strikeAngle;
      this._layStrip(e, rule, dt);
    } else if (e.strikeOn === 'act') {
      this._rush(e, rule, dt);
    } else if (e.strikeOn === 'warn') {
      // Always the player, even if the enemy turns to the Eagle in the middle of the aiming
      if (e.typeId === 'sniper' && e.strikeTimer > rule.lock) e.strikeAngle = Math.atan2(p.y - e.y, p.x - e.x);
      if (e.typeId !== 'heavy') e.turretAngle = e.strikeAngle;
      if (e.typeId === 'scout') e.hullAngle = U.lerpAngle(e.hullAngle, e.strikeAngle, Math.min(1, dt * 12));
    }
    if (e.strikeTimer > 0 || !e.strikeOn) return true;

    if (e.strikeOn === 'warn' && e.typeId === 'sniper') {
      var speed = e.projSpeed;
      e.strikeOn = '';
      e.projSpeed = speed * rule.speed;
      this._fireEnemyWeapon(e, p.x, p.y);
      e.projSpeed = speed;
      e.fireTimer = Math.max(0.3, e.fireTimer - rule.warn); // aiming is a part of the pause
      e.shift = IS.POSTS.sniper.shift; // and then another place
    } else if (e.strikeOn === 'warn' && (e.typeId === 'scout' || e.typeId === 'flamer')) {
      e.strikeOn = 'act';
      e.strikeTimer = rule.act;
    } else if (e.strikeOn === 'rest') {
      this._endStrike(e);
    } else {
      if (e.typeId === 'heavy') this._slam(e, rule);
      e.strikeOn = 'rest';
      e.strikeTimer = rule.rest;
    }
    return true;
  };

  Game.prototype._rush = function (e, rule, dt) {
    var p = this.player, x = e.x, y = e.y;
    var step = Math.min(14, rule.speed * (e.slowTimer > 0 ? 0.55 : 1) * dt);
    this._moveTank(e, Math.cos(e.strikeAngle) * step, Math.sin(e.strikeAngle) * step, false);
    if (!p.dead && U.dist(e.x, e.y, p.x, p.y) < e.radius + p.radius + 4) {
      p.takeDamage(Math.round(e.damage * rule.hit), e, this);
      this.spawnParticles((e.x + p.x) / 2, (e.y + p.y) / 2, '#ffb27a', 10, 140);
      e.strikeTimer = 0;
    } else if (U.dist(x, y, e.x, e.y) < step * 0.35) {
      // Into a wall: it is stunned, the player has a moment
      IS.Sound.at(e.x, e.y).playImpact('block', { shell: 'heavy' });
      this._endStrike(e);
      e.stunTimer = Math.max(e.stunTimer, 0.8);
    }
  };

  // Fire runs along the lane: pool after pool, up to the first wall. The timer says how many lie already
  Game.prototype._layStrip = function (e, rule, dt) {
    var had = Math.floor((1 - Math.min(1, (e.strikeTimer + dt) / rule.act)) * rule.pools);
    var now = Math.floor((1 - Math.max(0, e.strikeTimer) / rule.act) * rule.pools + 1e-6);
    for (var i = had; i < now; i++) {
      var far = e.radius + rule.width * 0.8 + i * (rule.far - e.radius - rule.width * 1.6) / (rule.pools - 1);
      var x = e.x + Math.cos(e.strikeAngle) * far, y = e.y + Math.sin(e.strikeAngle) * far;
      var pool = this.map.hasLineOfSight(e.x, e.y, x, y) && this._spill(e, 'fire', x, y, rule.width, rule.life);
      if (!pool) return;
      pool.by = pool.strip = e.uid;
      pool.hit = Math.max(1, Math.round(e.damage * rule.hit));
    }
  };

  // The lane of a flamer: from it to the first wall
  Game.prototype._strip = function (e, rule) {
    var end = this._lineEnd(e.x, e.y, e.strikeAngle), k = Math.min(1, rule.far / (U.dist(e.x, e.y, end.x, end.y) || 1));
    return { x: e.x, y: e.y, x2: e.x + (end.x - e.x) * k, y2: e.y + (end.y - e.y) * k, a: e.strikeAngle };
  };

  // Strips of the other flamers: those that burn and those that are about to
  Game.prototype._stripsBurn = function (e) {
    var seen = {};
    this.spills.forEach(function (s) { if (s.by) seen[s.by] = 1; });
    this.enemies.forEach(function (o) { if (o.typeId === 'flamer' && (o.strikeOn === 'warn' || o.strikeOn === 'act')) seen[o.uid] = 1; });
    delete seen[e.uid];
    return Object.keys(seen).length;
  };

  // ---- The wall of a shield bearer: two wings that slide out of its shield (specs/foe-attacks/) ----
  // Is there anybody to cover: near and, with an angle, not in front. Not another shield bearer: two would stand in turns for ever
  Game.prototype._hasToCover = function (e, reach, angle) {
    return this.enemies.some(function (o) {
      if (o === e || o.hp <= 0 || o.typeId === 'shieldbearer' || o.tier === 'boss' || o.fixed || U.dist(e.x, e.y, o.x, o.y) > reach) return false;
      return angle === undefined || (o.x - e.x) * Math.cos(angle) + (o.y - e.y) * Math.sin(angle) < 12;
    });
  };

  Game.prototype._holdWall = function (e, rule, dt) {
    var p = this.player, turn = rule.turn * dt;
    e.hullAngle += U.clamp(U.angleDiff(e.hullAngle, Math.atan2(p.y - e.y, p.x - e.x)), -turn, turn);
    e.wing = [this._wingReach(e, -1, rule), this._wingReach(e, 1, rule)];
    this.walls = this.enemies.filter(function (o) { return o.typeId === 'shieldbearer' && o.strikeOn && o.wing; });
    if (p.dashTimer > 0 && !p.dead) {
      // The ram folds the wings, wherever it hits them
      var front = this._beforeWall(e, p.x, p.y), side = this._sideOfWall(e, p.x, p.y);
      if (Math.abs(front) < p.radius + 8 && side > -e.wing[0] - p.radius && side < e.wing[1] + p.radius) {
        this._endStrike(e);
        e.stunTimer = Math.max(e.stunTimer, rule.stun);
        IS.Sound.at(e.x, e.y).playSteelHit();
        this.spawnParticles(p.x, p.y, '#c9d4e0', 14, 170);
        return;
      }
    }
    if (e.strikeOn === 'act' && e.strikeTimer > 0.25 && !this._hasToCover(e, rule.help * 1.5)) e.strikeTimer = 0.25; // nobody is left
    if (e.strikeTimer > 0) return;
    if (e.strikeOn === 'warn') {
      e.strikeOn = 'act';
      e.strikeTimer = rule.act;
    } else this._endStrike(e);
  };

  // How far a wing slides out: up to a wall of the map
  Game.prototype._wingReach = function (e, side, rule) {
    var c = Math.cos(e.hullAngle), s = Math.sin(e.hullAngle), x = e.x + c * rule.ahead * 0.8, y = e.y + s * rule.ahead * 0.8;
    for (var far = e.radius; far < rule.half; far += 6) {
      if (this.map.isSolidForBullet(Math.floor((x - s * side * (far + 6)) / TS), Math.floor((y + c * side * (far + 6)) / TS))) return far;
    }
    return rule.half;
  };

  // Pixels in front of the wall, behind it they are below zero; and along it
  Game.prototype._beforeWall = function (e, x, y) {
    return (x - e.x) * Math.cos(e.hullAngle) + (y - e.y) * Math.sin(e.hullAngle) - IS.STRIKES.shieldbearer.ahead;
  };
  Game.prototype._sideOfWall = function (e, x, y) {
    return (y - e.y) * Math.cos(e.hullAngle) - (x - e.x) * Math.sin(e.hullAngle);
  };

  // Stands behind a wall that is open or opens. A runner with a charge has no use for it
  Game.prototype._covered = function (e) {
    return !e.isKamikaze && e.tier !== 'boss' && this.walls.some(function (w) {
      if (w === e || w.hp <= 0 || !w.strikeOn) return false;
      var a = this._beforeWall(w, e.x, e.y), side = this._sideOfWall(w, e.x, e.y);
      return a < -e.radius && a > -IS.STRIKES.shieldbearer.help && side > -w.wing[0] && side < w.wing[1];
    }, this);
  };

  // The shield bearer whose wall stands on the way from one place to another, seen from its front
  Game.prototype._wallStops = function (x0, y0, x1, y1) {
    for (var i = 0; i < this.walls.length; i++) {
      var w = this.walls[i];
      if (w.hp <= 0 || w.strikeOn !== 'act') continue;
      var a = this._beforeWall(w, x0, y0), b = this._beforeWall(w, x1, y1);
      if (b >= a || a < -6 || b > 0) continue; // a little behind: the wall turns while a shell flies
      var k = a > 0 ? a / (a - b) : 0, side = this._sideOfWall(w, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k);
      if (side > -w.wing[0] - 3 && side < w.wing[1] + 3) return w;
    }
    return null;
  };

  // Where a shell of the player is born, from the middle of the tank. Not beyond the wall it stands against
  Game.prototype._barrelOut = function (angle) {
    var p = this.player;
    return this._wallStops(p.x, p.y, p.x + Math.cos(angle) * 20, p.y + Math.sin(angle) * 20) ? 0 : 20;
  };

  // A shell meets the wall as it meets steel. True: the shell is gone
  Game.prototype._hitWall = function (pr, wall) {
    IS.Sound.at(pr.x, pr.y).playImpact('steel');
    this.spawnParticles(pr.x, pr.y, '#c8d8f0', 6, 110);
    wall.aggro = true;
    if (pr.way && pr.style === 'disc') {
      this._turnDisc(pr);
      return false;
    }
    var ball = pr.way && pr.style === 'ball' && (pr.bounced = (pr.bounced || 0) + 1) <= pr.way.bounces;
    if (ball || pr.ricochetLeft > 0) {
      var c = Math.cos(wall.hullAngle), s = Math.sin(wall.hullAngle), into = pr.vx * c + pr.vy * s;
      pr.vx -= 2 * into * c;
      pr.vy -= 2 * into * s;
      pr.angle = Math.atan2(pr.vy, pr.vx);
      if (ball) {
        pr.damage *= pr.way.grow;
        pr.hitIds = {};
        pr.altarHit = null;
        this._aimBall(pr);
      } else pr.ricochetLeft--;
      this.spawnShockRing(pr.x, pr.y, 24, pr.color);
      return false;
    }
    if (this.player.talents.pyro_ground) this._scorch(pr.x, pr.y);
    if (pr.splash > 0) this._doSplash(pr.x, pr.y, pr.splash, pr.damage * 0.65, true, null, null, wall);
    return true;
  };

  Game.prototype._slam = function (e, rule) {
    var p = this.player;
    IS.Sound.at(e.x, e.y).playExplosion(true);
    this.spawnShockRing(e.x, e.y, rule.radius, '#ff8878');
    this.spawnParticles(e.x, e.y, '#c9a68a', 22, 190);
    this.decals.push({ kind: 'scorch', x: e.x, y: e.y, radius: 42, life: 14, maxLife: 14, alpha: 0.4 });
    if (U.dist(e.x, e.y, p.x, p.y) < rule.radius && this.map.hasLineOfSight(e.x, e.y, p.x, p.y)) {
      p.takeDamage(Math.round(e.damage * rule.hit), e, this);
    }
  };

  // Where a line of fire ends: at a wall or far away
  Game.prototype._lineEnd = function (x, y, angle) {
    var dx = Math.cos(angle) * 8, dy = Math.sin(angle) * 8;
    for (var i = 0; i < 200 && !this.map.isSolidForBullet(Math.floor(x / TS), Math.floor(y / TS)); i++) { x += dx; y += dy; }
    return { x: x, y: y };
  };

  // One step of an elite's behaviour. True: it is busy with it, neither drives nor fires.
  Game.prototype._updateTrick = function (e, dt, dPlayer) {
    var p = this.player, rule = IS.TRICKS[e.trick];
    if (!e.trickOn) {
      e.trickCd -= dt;
      if (e.trickCd > 0 || !e.aggro || p.dead || dPlayer > rule.reach || !this.map.hasLineOfSight(e.x, e.y, p.x, p.y)) return false;
      if (e.trick === 'harpoon' && this.enemies.some(function (o) { return o.trick === 'harpoon' && o.trickOn; })) return false;
      e.trickOn = 'warn';
      e.trickTimer = rule.warn;
      e.ringX = e.x;
      e.ringY = e.y;
      IS.Sound.playSkill(e.trick === 'harpoon' ? 'turret' : 'shield');
      return e.trick === 'ring';
    }

    e.trickTimer -= dt;
    if (e.trickOn === 'act' && e.trick === 'harpoon') this._pullChain(e, dPlayer, dt);
    if (!e.trickOn) return false; // the chain broke
    if (e.trickTimer > 0) {
      e.turretAngle = U.lerpAngle(e.turretAngle, Math.atan2(p.y - e.y, p.x - e.x), Math.min(1, dt * 7));
      return e.trick !== 'harpoon';
    }

    if (e.trickOn === 'warn' && e.trick === 'ring') {
      this._ringBlast(e, rule);
    } else if (e.trickOn === 'warn') {
      var caught = e.trick !== 'harpoon' ||
        (dPlayer < rule.reach + 40 && p.dashTimer <= 0 && p.invulnTimer <= 0 && this.map.hasLineOfSight(e.x, e.y, p.x, p.y));
      if (caught) {
        e.trickOn = 'act';
        e.trickTimer = rule.act;
        e.swallowed = 0;
        e.leash = Math.max(140, dPlayer);
        if (e.trick === 'harpoon') IS.Sound.playSteelHit();
        return e.trick !== 'harpoon';
      }
    } else if (e.trick === 'absorb' && e.swallowed > 0) {
      this._throwBack(e);
    }
    e.trickOn = '';
    e.trickCd = rule.cd;
    return false;
  };

  // Ram, stun or the frost clock: the chain falls, swallowed shells are lost
  Game.prototype._breakTrick = function (e) {
    e.trickOn = '';
    e.trickCd = IS.TRICKS[e.trick].cd;
    e.swallowed = 0;
    IS.Sound.playSteelHit();
    this.spawnParticles(e.x, e.y, '#c9d4e0', 12, 150);
  };

  Game.prototype._pullChain = function (e, dPlayer, dt) {
    var p = this.player, longest = IS.TRICKS.harpoon.leash;
    // Caught from afar: the chain is wound in, not jerked
    if (e.leash > longest) e.leash = Math.max(longest, e.leash - 160 * dt);
    // Steps shorter than a tile: a longer one would carry the tank through a wall
    var over = Math.min(14, dPlayer - e.leash);
    if (over <= 0) return;
    var ang = Math.atan2(e.y - p.y, e.x - p.x);
    this._moveTank(p, Math.cos(ang) * over, Math.sin(ang) * over, false);
    // A wall between the two is stronger than the chain
    if (U.dist(e.x, e.y, p.x, p.y) > e.leash + 60) this._breakTrick(e);
  };

  Game.prototype._ringBlast = function (e, rule) {
    var p = this.player, d = U.dist(e.ringX, e.ringY, p.x, p.y);
    IS.Sound.at(e.ringX, e.ringY).playExplosion(true);
    for (var i = 0; i < 14; i++) {
      var a = i * Math.PI / 7, r = rule.inner + (rule.outer - rule.inner) * (i % 2 ? 0.72 : 0.3);
      this.spawnBlast(e.ringX + Math.cos(a) * r, e.ringY + Math.sin(a) * r, 62, 'fire');
    }
    if (d > rule.inner && d < rule.outer) p.takeDamage(Math.round(e.damage * 1.6), e, this);
  };

  Game.prototype._throwBack = function (e) {
    var n = U.clamp(e.swallowed, 6, 18), turn = Math.atan2(this.player.y - e.y, this.player.x - e.x);
    IS.Sound.playSkill('fan');
    this.spawnShockRing(e.x, e.y, 70, '#ffa03c');
    for (var i = 0; i < n; i++) {
      var a = turn + i * Math.PI * 2 / n;
      this.projectiles.push(new IS.Projectile({
        x: e.x + Math.cos(a) * (e.radius + 6), y: e.y + Math.sin(a) * (e.radius + 6),
        vx: Math.cos(a) * 290, vy: Math.sin(a) * 290, radius: 5, fromPlayer: false, owner: e,
        damage: Math.round(e.damage * 0.6), brickPower: 1, color: '#ffa03c', sparesEagle: true
      }));
    }
    e.swallowed = 0;
  };

  Game.prototype._detonateKamikaze = function (e) {
    var idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);
    e.hp = 0;
    IS.Sound.at(e.x, e.y).playExplosion(true);
    this.spawnParticles(e.x, e.y, '#ff5c26', 28, 210);
    this.decals.push({ kind: 'scorch', x: e.x, y: e.y, radius: 42, life: 20, maxLife: 20, alpha: 0.45 });

    // Blast bricks & damage Player/Eagle in 82px radius!
    var rad = 82;
    var c0 = Math.floor((e.x - rad) / TS), c1 = Math.floor((e.x + rad) / TS);
    var r0 = Math.floor((e.y - rad) / TS), r1 = Math.floor((e.y + rad) / TS);
    for (var r = r0; r <= r1; r++) {
      for (var c = c0; c <= c1; c++) {
        if (U.dist(e.x, e.y, c * TS + TS / 2, r * TS + TS / 2) <= rad) {
          this.map.damageTile(c, r, 3, false);
        }
      }
    }
    if (!this.player.dead && U.dist(e.x, e.y, this.player.x, this.player.y) <= rad + this.player.radius) {
      this.player.takeDamage(e.damage, null, this);
    }
    var ep = this.map.getEagleWorldPos();
    if (U.dist(e.x, e.y, ep.x, ep.y) <= rad + 22) {
      this._damageEagle(e.damage, e);
    }
  };

  Game.prototype._fireEnemyWeapon = function (e, tx, ty) {
    if (e.panicTimer > 0) return;
    e.fireTimer = e.fireRate * U.rand(0.88, 1.15);
    e.recoil = e.isFlamer ? 2 : 5;

    if (e.isMortar) {
      this.mortars.push(new IS.MortarStrike({
        x: tx + U.rand(-30, 30),
        y: ty + U.rand(-30, 30),
        radius: 64,
        delay: 1.25,
        damage: e.damage,
        fromPlayer: false,
        atEagle: e.atEagle ? e : null,
        brickPower: 2
      }));
      this._enemyShotSound(e);
      if (U.dist(tx, ty, this.player.x, this.player.y) < 160) IS.Sound.playWarning('shell');
      return;
    }

    var gun = (e.tier === 'boss' && IS.BOSS_GUNS[e.typeId]) || null;
    if (gun) {
      e.fireTimer *= gun.rate;
      if (!e.atEagle) { // ahead of a tank that drives
        var flight = gun.lead * U.dist(e.x, e.y, tx, ty) / (e.projSpeed * gun.speed);
        e.turretAngle = Math.atan2(ty + (e.driveY || 0) * flight - e.y, tx + (e.driveX || 0) * flight - e.x);
      }
    }
    if (e.burst > 0) { // a short burst at the Eagle in place of an attack with a warning
      e.burst--;
      e.fireTimer = 0.24;
    }
    var count = gun ? gun.n : (e.hasAffix('multishot') || e.isTesla || e.tier === 'boss') ? 3 : 1;
    var spread = gun ? 0 : e.isTesla ? 0.16 : (count > 1 ? 0.22 : 0);
    var fiery = e.hasAffix('fiery') || e.isFlamer || e.tier === 'boss';
    var pColor = fiery ? '#ff702e' : (e.isCryo ? '#7ef5ff' : (e.isTesla ? '#c28aff' : (e.isMedic ? '#6eff96' : (e.typeId === 'sniper' ? '#63c8ff' : '#ff4040'))));

    var rmF = (this.activeRift && this.activeRift.mods) || {};
    var enemyRico = rmF.mirrorRicochet ? 2 : 0;
    var isVampShot = e.hasAffix('vampiric') || (e.altarBuffs && e.altarBuffs.blood) || (this.abyssMutations.vamp_elites && e.tier !== 'normal');

    for (var i = 0; i < count; i++) {
      var ang = e.turretAngle + (count === 1 ? 0 : (i - 1) * spread) + (e.isFlamer ? U.rand(-0.14, 0.14) : 0);
      if (gun && gun.alt) e.barrel = e.barrel === 1 ? -1 : 1;
      var aside = !gun ? 0 : gun.alt ? gun.side * e.barrel : (i - (count - 1) / 2) * 2 * (gun.side || 0), fast = e.projSpeed * (gun ? gun.speed : 1);
      this.projectiles.push(new IS.Projectile({
        x: e.x + Math.cos(ang) * (e.radius + 6) - Math.sin(ang) * aside,
        y: e.y + Math.sin(ang) * (e.radius + 6) + Math.cos(ang) * aside,
        vx: Math.cos(ang) * fast,
        vy: Math.sin(ang) * fast,
        style: gun ? gun.style : undefined,
        radius: gun ? gun.radius : e.tier === 'boss' ? 6 : (e.isSapper ? 5.5 : (e.isFlamer ? 5 : 4)),
        fromPlayer: false,
        owner: e,
        damage: gun ? Math.round(e.damage * gun.share) : e.damage,
        brickPower: gun && gun.brick ? gun.brick : e.isSapper ? 5 : e.brickPower,
        canBreakSteel: !!(e.isSapper || (e.tier === 'boss' && this.activeAscension >= 7)),
        ricochet: enemyRico,
        splash: gun ? gun.splash || 0 : (fiery && !e.isFlamer) ? 26 : (e.isSapper ? 28 : 0),
        vampiric: isVampShot || !!(gun && gun.drains),
        enemyChill: !!e.isCryo || !!(gun && gun.chill),
        life: e.isFlamer ? 0.72 : 2.1,
        color: gun ? gun.color : e.isSapper ? '#ffcf38' : pColor
      }));
    }
    this._enemyShotSound(e);
  };

  Game.prototype._enemyShotSound = function (e) {
    var def = IS.ENEMY_TYPES[e.typeId];
    IS.Sound.at(e.x, e.y).playEnemyShot(e.tier === 'boss' ? e.typeId : def && (def.voice || def.role));
  };

  Game.prototype._castBossSpecial = function (boss, tx, ty) {
    boss.bossSpecialCd = boss.bossPhase === 3 ? 2.1 : (boss.bossPhase === 2 ? 3.0 : 4.2);
    this._callBossGuard(boss);
    var kit = this._nextBossKit(boss);
    if (this._canBossMove(boss, kit, this.map.hasLineOfSight(boss.x, boss.y, tx, ty))) this._startBossMove(boss, kit);
    // Surviving Abyss Altar grants Boss a void pulse!
    if (boss.altarBuffs && boss.altarBuffs.abyss) {
      for (var va = 0; va < 8; va++) {
        var vang = (Math.PI * 2 / 8) * va + this.time;
        this.projectiles.push(new IS.Projectile({
          x: boss.x + Math.cos(vang) * 26, y: boss.y + Math.sin(vang) * 26,
          vx: Math.cos(vang) * 310, vy: Math.sin(vang) * 310,
          radius: 5.5, fromPlayer: false, owner: boss,
          damage: Math.round(boss.damage * 0.8), brickPower: 2, color: '#b56eff'
        }));
      }
    }
  };

  // Dynamic Boss Phase Arena Transformations at 66% (Phase 2) and 33% (Phase 3)!
  Game.prototype._triggerBossArenaShift = function (boss, phase) {
    var layout = (this.map.theme && this.map.theme.layout) || 'catacombs';
    var bc = Math.floor(boss.x / TS), br = Math.floor(boss.y / TS);
    var placed = 0;

    // 1. Phase 2: Shatter brick cover around the boss (opens tactical sightlines!) + Biome terrain shift
    if (phase === 2) {
      for (var dr = -4; dr <= 4; dr++) {
        for (var dc = -4; dc <= 4; dc++) {
          var tc = bc + dc, tr = br + dr;
          if (tc <= 1 || tr <= 1 || tc >= this.map.cols - 2 || tr >= this.map.rows - 2) continue;
          if (Math.abs(tc - this.map.eagleTile.c) <= 3 && Math.abs(tr - this.map.eagleTile.r) <= 3) continue;
          if (this.map.getTile(tc, tr) === T.BRICK && (dc * dc + dr * dr <= 18)) {
            this.map.setTile(tc, tr, T.FLOOR);
            this.spawnParticles(tc * TS + TS / 2, tr * TS + TS / 2, '#b85037', 4, 120);
          }
        }
      }
      if (layout === 'frost_ring') {
        for (var f = -5; f <= 5; f++) {
          if (this.map.getTile(bc + f, br) === T.FLOOR) this.map.setTile(bc + f, br, T.ICE);
          if (this.map.getTile(bc, br + f) === T.FLOOR) this.map.setTile(bc, br + f, T.ICE);
        }
      } else if (layout === 'storm_spire') {
        for (var l = 0; l < 6; l++) {
          var la = (Math.PI * 2 / 6) * l;
          this.mortars.push(new IS.MortarStrike({
            x: U.clamp(boss.x + Math.cos(la) * 165, TS * 2, this.map.width - TS * 2),
            y: U.clamp(boss.y + Math.sin(la) * 165, TS * 2, this.map.height - TS * 2),
            radius: 66, delay: 1.35, damage: Math.round(boss.damage * 1.15), fromPlayer: false, atEagle: boss.atEagle ? boss : null, brickPower: 2
          }));
        }
      } else {
        for (var tries = 0; tries < 28 && placed < 8; tries++) {
          var hc = U.clamp(bc + U.randInt(-6, 6), 2, this.map.cols - 3);
          var hr = U.clamp(br + U.randInt(-5, 5), 2, this.map.rows - 3);
          if (this.map.getTile(hc, hr) === T.FLOOR) {
            this.hotWarnings.push({ c: hc, r: hr, timer: 1.7 });
            placed++;
          }
        }
      }
    } else if (phase === 3) {
      // 2. Phase 3: Dramatic Arena Eclipse (7s darkened atmosphere) + Biome Climax!
      this.bossEclipseTimer = 7.0;
      this.spawnShockRing(boss.x, boss.y, 240, '#ff2b4a');
      if (layout === 'storm_spire') {
        for (var pi = 0; pi < this.props.length; pi++) {
          if (this.props[pi] && this.props[pi].kind === 'tesla_pylon') this.props[pi].cooldown = 0;
        }
      } else if (layout === 'toxic_ruins') {
        for (var tb = 0; tb < 3; tb++) {
          var bsp = this._findFreeSpotNear(boss.x + U.rand(-150, 150), boss.y + U.rand(-120, 120), 40);
          this.props.push({ uid: this.entitySeq++, kind: 'barrel', element: 'acid', x: bsp.x, y: bsp.y, radius: 13, hp: 18, maxHp: 18, hitFlash: 0 });
        }
      } else {
        for (var tr3 = 0; tr3 < 30 && placed < 10; tr3++) {
          var hc3 = U.clamp(bc + U.randInt(-7, 7), 2, this.map.cols - 3);
          var hr3 = U.clamp(br + U.randInt(-6, 6), 2, this.map.rows - 3);
          if (this.map.getTile(hc3, hr3) === T.FLOOR) {
            this.hotWarnings.push({ c: hc3, r: hr3, timer: 1.6 });
            placed++;
          }
        }
      }
    }
  };

  // ==================== MOVEMENT & TILE COLLISION ====================
  Game.prototype._hasClearTankPath = function (x1, y1, x2, y2, radius) {
    var d = U.dist(x1, y1, x2, y2);
    if (d < 8) return true;
    var steps = Math.min(28, Math.ceil(d / 18));
    var nx = -(y2 - y1) / d;
    var ny = (x2 - x1) / d;
    var offsets = [0, radius, -radius];
    for (var s = 1; s < steps; s++) {
      var t = s / steps;
      var bx = x1 + (x2 - x1) * t;
      var by = y1 + (y2 - y1) * t;
      for (var o = 0; o < offsets.length; o++) {
        var cx = Math.floor((bx + nx * offsets[o]) / TS);
        var cy = Math.floor((by + ny * offsets[o]) / TS);
        if (this.map.isSolidForTank(cx, cy)) return false;
      }
    }
    return true;
  };

  Game.prototype._moveTank = function (tank, dx, dy, smashBricks) {
    if (tank.fixed) return false;
    var moved = false;
    // Cap wall-collision half-width to 16px (32px footprint inside 38px tile) so wide Bosses NEVER wedge in 1-tile gaps!
    var r = Math.min(16, tank.radius * 0.82);
    var isBulldozer = (tank === this.player && this.player.stats.bulldozer);
    var cutsSteel = smashBricks && tank === this.player && this.player.hasTrophy('saw');

    // X axis
    var nx = tank.x + dx;
    if (!this._collidesMap(nx, tank.y, r, smashBricks, isBulldozer, cutsSteel)) {
      tank.x = nx;
      moved = true;
    }

    // Y axis
    var ny = tank.y + dy;
    if (!this._collidesMap(tank.x, ny, r, smashBricks, isBulldozer, cutsSteel)) {
      tank.y = ny;
      moved = true;
    }

    // Keep inside map bounds
    tank.x = U.clamp(tank.x, TS + r, this.map.width - TS - r);
    tank.y = U.clamp(tank.y, TS + r, this.map.height - TS - r);
    return moved;
  };

  // Wooden benches go to pieces under tracks
  Game.prototype._crushSoft = function () {
    var self = this, tanks = null;
    this.map.soft.forEach(function (q) {
      if (q.broken) return;
      tanks = tanks || [self.player].concat(self.enemies);
      var x = q.x * TS, y = q.y * TS, half = q.w * TS / 2;
      if (!tanks.some(function (t) { return t.hp > 0 && Math.abs(t.y - y) < t.radius + 2 && Math.abs(t.x - x) < half + t.radius * 0.6; })) return;
      q.broken = true;
      self.spawnParticles(x, y, '#7a5636', 14, 130);
      IS.Sound.at(x, y)._rec('scrap', 0.28, { rate: 1.3 });
    });
  };

  // The belts of the factory carry what lies or drives on them, the same way and no further than their end.
  // What is built in stays, and so does an attack that has already marked its place
  Game.prototype._updateBelts = function (dt) {
    var map = this.map, self = this;
    if (!map.belts.length) return;
    var beltUnder = function (o) { return map.beltAt(Math.floor(o.x / TS), Math.floor(o.y / TS)); };
    var step = IS.BELT_SPEED * dt;
    [this.player].concat(this.enemies, this.turrets).forEach(function (o) {
      if (!o || o.hp <= 0 || o.fixed || o.suite || o.isBaseTower || o.forge || o.move || o.trickOn || o.strikeOn) return;
      var b = beltUnder(o);
      if (b) self._moveTank(o, b.dir * step, 0, false);
    });
    [this.lootDrops, this.mines, this.casings, this.decals].forEach(function (list) {
      for (var i = list.length - 1; i >= 0; i--) {
        var o = list[i], b = beltUnder(o);
        if (!b) continue;
        if (o.kind === 'scorch') list.splice(i, 1); // a burnt place would lie half on the floor beside
        else o.x = U.clamp(o.x + b.dir * step, b.c0 * TS + 14, (b.c1 + 1) * TS - 14);
      }
    });
  };

  // The clock of the searchlights: slower where the player asked for less motion
  Game.prototype.beamTime = function () {
    return this.time * (this.calm ? 0.4 : 1);
  };

  // The searchlights of the city. A tank that stays in a beam is noticed, and the nearest enemies that
  // stand idle come to it. Nobody new appears, and those with a task of their own keep to it
  Game.prototype._updateTowers = function (dt) {
    var map = this.map, p = this.player, rule = IS.BEAM, self = this;
    if (!map.towers.length) return;
    map.towers.forEach(function (t) {
      t.red = Math.max(0, (t.red || 0) - dt);
      t.rest = Math.max(0, (t.rest || 0) - dt);
      var lit = !p.dead && !t.rest && map.inBeam(t, self.beamTime(), p.x, p.y);
      var idle = lit ? self._idleNear(p, rule.from) : [];
      // Out of the light, it forgets the tank twice as fast
      t.seen = Math.max(0, Math.min(1, (t.seen || 0) + (idle.length ? dt : -2 * dt) / rule.notice));
      if (t.seen < 1) return;
      t.seen = 0;
      t.red = rule.red;
      t.rest = rule.rest;
      idle.slice(0, rule.calls).forEach(function (e) { e.aggro = true; });
      IS.Sound.playAlarm();
      self.addFloatingText(p.x, p.y - 30, say('Вас заметили'), '#ff8a5c', 14);
    });
  };

  // Enemies that know nothing of the player and have no task, the nearest first
  Game.prototype._idleNear = function (at, reach) {
    var far = function (e) { return U.dist(e.x, e.y, at.x, at.y); };
    return this.enemies.filter(function (e) {
      return e.hp > 0 && !e.aggro && !e.fixed && !e.waits && !e.raider && !e.duty && !e.targetEagle && !e.isConvoy && !e.isHuntTarget && e.tier !== 'boss' && far(e) < reach;
    }).sort(function (a, b) { return far(a) - far(b); });
  };

  // Tank-to-tank soft separation so enemy tanks don't stack on top of each other
  Game.prototype._separateTanks = function (dt) {
    var list = [this.player].concat(this.enemies);
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (!a || a.hp <= 0) continue;
      for (var j = i + 1; j < list.length; j++) {
        var b = list[j];
        if (!b || b.hp <= 0) continue;
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        var minD = (a.radius + b.radius) * 0.92;
        if (d <= 0.01) { // one exactly on the other: any way out will do
          dx = Math.cos(i * 2.4);
          dy = Math.sin(i * 2.4);
          d = 1;
        }
        if (d < minD && !this._offGround(a) && !this._offGround(b)) {
          var push = (minD - d) * Math.min(1, dt * 9);
          var nx = dx / d;
          var ny = dy / d;
          if (a !== this.player) this._moveTank(a, -nx * push * 0.5, -ny * push * 0.5, false);
          this._moveTank(b, nx * push * (a === this.player ? 0.8 : 0.5), ny * push * (a === this.player ? 0.8 : 0.5), false);
        }
      }
    }
  };

  Game.prototype._collidesMap = function (x, y, r, smashBricks, bulldozer, cutsSteel) {
    var c0 = Math.floor((x - r) / TS);
    var c1 = Math.floor((x + r) / TS);
    var r0 = Math.floor((y - r) / TS);
    var r1 = Math.floor((y + r) / TS);

    for (var row = r0; row <= r1; row++) {
      for (var col = c0; col <= c1; col++) {
        if (this.map.isSolidForTank(col, row)) {
          if (cutsSteel && this.map.getTile(col, row) === T.STEEL && this.map.damageTile(col, row, 999, true).destroyed) {
            IS.Sound.at(x, y).playImpact('block', { shell: 'blade', broken: true });
            this.spawnParticles(col * TS + TS / 2, row * TS + TS / 2, '#c9d4e0', 12, 140);
            continue;
          }
          var isWeakBrick = bulldozer && this.map.getTile(col, row) === T.BRICK && this.map.tileHp[row][col] <= 1;
          if ((smashBricks || isWeakBrick) && this.map.getTile(col, row) === T.BRICK) {
            var res = this.map.damageTile(col, row, 4, false);
            if (res.destroyed) {
              IS.Sound.at(x, y).playImpact('wall', { shell: 'heavy', broken: true });
              this.spawnParticles(col * TS + TS / 2, row * TS + TS / 2, '#9e4733', 10, 110);
              continue;
            }
          }
          return true;
        }
      }
    }
    return false;
  };

  // ==================== PROJECTILES, MORTARS, MINES ====================
  // An ice drill stuck in an enemy bites it a few times more and keeps it cold
  Game.prototype._updateDrills = function (dt) {
    for (var i = this.drills.length - 1; i >= 0; i--) {
      var d = this.drills[i], en = d.en;
      if (en.hp > 0 && (d.timer -= dt) <= 0) {
        d.timer += IS.DRILL.gap;
        d.left--;
        en.slowTimer = Math.max(en.slowTimer, 1.2);
        this.spawnParticles(en.x - Math.cos(d.angle) * en.radius, en.y - Math.sin(d.angle) * en.radius, '#c4fbff', 5, 120);
        IS.Sound.shell = { style: 'drill' };
        en.takeDamage(d.damage, false, this, false, d.angle + Math.PI);
        IS.Sound.shell = null;
      }
      if (en.hp <= 0 || d.left <= 0) {
        this.drills.splice(i, 1);
        this._boreThrough(d);
      }
    }
  };

  // Бронебойные of a drill: it comes out behind the enemy and sticks in the next one, once
  Game.prototype._boreThrough = function (d) {
    var was = d.shell, en = d.en, rule = IS.GUN_PERKS.drill.ap_shells;
    if (!was || was.through || was.stray || !this.player.hasPerk('gunner', 'ap_shells')) return;
    var hitIds = {}, out = en.radius + was.radius;
    hitIds[en.uid] = true;
    this.projectiles.push(Object.assign(Object.create(IS.Projectile.prototype), was, {
      x: en.x + Math.cos(d.angle) * out, y: en.y + Math.sin(d.angle) * out, vx: Math.cos(d.angle) * IS.DRILL.speed, vy: Math.sin(d.angle) * IS.DRILL.speed, angle: d.angle,
      through: true, charged: false, hitIds: hitIds, damage: was.damage * rule.share, life: rule.life, maxLife: rule.life, age: 0
    }));
    this.spawnParticles(en.x + Math.cos(d.angle) * out, en.y + Math.sin(d.angle) * out, '#c4fbff', 9, 160);
  };

  // Everything a shell of the player does to the enemy it hits. Returns the damage
  Game.prototype._strikeEnemy = function (pr, en) {
    var p = this.player;
    pr.hitIds[en.uid] = true;
    if (en.waits) this._startBossSiege(); // a shell of the player wakes the boss from any distance; a stray one flies past, see _sleepsOn
    var hitDmg = en.tier === 'boss' ? pr.damage * (p.stats.bossAltarDmgMult || 1) : pr.damage;
    var hitFromAng = pr.lob ? undefined : Math.atan2(pr.y - en.y, pr.x - en.x); // a pot falls from above, over a shield
    var whole = !en.stung && en.hp >= en.maxHp;
    if (p.hasTrophy('sting') && whole) hitDmg *= 2;
    if (whole && !pr.stray && p.hasPerk('gunner', 'first_shot')) {
      hitDmg *= IS.CREW_PERKS.first_shot.gun;
      this.spawnShockRing(en.x, en.y, en.radius + 14, '#c9f7ff');
      this.spawnParticles(pr.x, pr.y, '#e6fcff', 6, 170);
    }
    // Общая цепь: a hit of the turret that follows sends energy to the tank
    if (pr.by && !(p.circuitCd > 0) && p.energy < p.stats.maxEnergy && p.hasPerk('loader', 'common_circuit')) {
      p.circuitCd = IS.CREW_PERKS.common_circuit.gap;
      p.energy = Math.min(p.stats.maxEnergy, p.energy + p.stats.maxEnergy * IS.CREW_PERKS.common_circuit.energy);
      this.lightningArcs.push({ x1: pr.by.x, y1: pr.by.y, x2: p.x, y2: p.y, life: 0.16, maxLife: 0.16, color: '#b69cff' });
    }
    // Точно в люк: the bomb falls on the enemy itself and not beside
    if (pr.lob && !pr.stray && p.hasPerk('gunner', 'ap_shells') && U.dist(pr.x, pr.y, en.x, en.y) <= en.radius + pr.radius) {
      hitDmg *= IS.GUN_PERKS.mortar.ap_shells.gun;
      this.spawnShockRing(en.x, en.y, en.radius + 12, '#fff0c2');
      this.spawnParticles(en.x, en.y, '#ffe6a3', 9, 210);
      IS.Sound.at(en.x, en.y).playSteelHit();
    }
    if (pr.style === 'flame' && !pr.stray && p.hasPerk('gunner', 'ap_shells')) {
      en.meltTimer = IS.GUN_PERKS.flame.ap_shells.time;
      this.spawnParticles(pr.x, pr.y, '#ffd27a', 3, 70);
    }
    en.stung = true;
    var lit = en.burnTimer > 0;
    en.takeDamage(hitDmg, pr.isCrit, this, false, hitFromAng);
    if (lit && pr.isCrit && p.stats.critBurn && !pr.stray) this._blowFire(pr, en);
    if (en.hp <= 0) {
      pr.kills = (pr.kills || 0) + 1;
      if (pr.charged && p.talents.ice_ready) {
        p.charge = 1;
        p.chargePower = p.card('ice_ready', 'power');
        p.chargeGap = 0.45;
      }
      IS.Contracts.note(this, 'shot', { style: pr.style, kills: pr.kills });
    }
    p.gainCrewXp(pr.isCrit ? 6 : 2, this, 'gunner');
    this.spawnParticles(pr.x, pr.y, pr.color, 6, 100);

    var pCoeff = pr.procCoeff !== undefined ? pr.procCoeff : 1.0;

    // Lifesteal (scaled by weapon Proc Coefficient so Gatling & Heavy heal evenly per DPS!)
    if (p.stats.lifesteal > 0 && !p.dead) {
      var ls = hitDmg * (p.stats.lifesteal / 100) * Math.max(0.45, pCoeff);
      p.hp = Math.min(p.stats.maxHp, p.hp + ls);
    }
    // Every cannon of the pyromancer sets on fire
    if (p.classId === 'pyro' && pr.style !== 'mortar') this._scorch(pr.x, pr.y);
    if (p.classId === 'pyro' && en.hp > 0 && IS.isNativeWeapon('pyro', pr.style)) {
      var fire = this._gunStrength() * IS.WAYS.pyro.fire * 0.45; // a tick comes every 0.45 s
      en.burnTimer = Math.max(en.burnTimer, IS.WAYS.pyro.time);
      en.burnDps = Math.max(en.burnDps, 1, Math.round(fire));
      this._light(en);
    }
    // Burn (weapon burn OR Gunner's Inferno Crits!)
    if ((pr.burn || (pr.isCrit && p.stats.critBurn)) && en.hp > 0) {
      en.burnTimer = 3.2;
      en.burnDps = Math.max(en.burnDps, Math.round(hitDmg * 0.25 * Math.max(0.55, pCoeff)));
      this._light(en);
      if (pr.isCrit && p.stats.critBurn) {
        this.spawnShockRing(en.x, en.y, 38, '#ff6a24');
        this.spawnParticles(en.x, en.y, '#ff8533', 10, 130);
      }
    }
    // Abyss 2/4: Жатва Крови — crits apply Abyss Curse (+25% dmg taken for 4s!)
    if (pr.isCrit && p.stats.abyssCurse && en.hp > 0) {
      en.abyssCurseTimer = Math.max(en.abyssCurseTimer, 4.0);
    }
    // Frost Chill & Unique Ice Reaper Crit Freeze (gated by Proc Coefficient!)
    if ((pr.chill || (pr.isCrit && p.hasTrophy('rime'))) && en.hp > 0) {
      en.slowTimer = Math.max(en.slowTimer, 2.6);
      if (pr.critFreeze && pr.isCrit && en.stunImmunity <= 0 && Math.random() < Math.min(1, pCoeff * 1.15)) {
        en.stunTimer = Math.max(en.stunTimer, en.tier === 'boss' ? 0.55 : 1.7);
        if (en.tier === 'boss') en.stunImmunity = 3.0;
        this.addFloatingText(en.x, en.y - 20, say('Заморожен'), '#8cf5ff', 12);
      }
    }
    // Corrosive Acid DoT + 20% armor melt!
    if (pr.acid && en.hp > 0) {
      en.acidTimer = 4.0;
      en.acidDps = Math.max(en.acidDps, Math.round(hitDmg * 0.22));
    }
    // Shotgun / Siege Thunderer knockback!
    if (pr.knockback > 0 && en.hp > 0 && en.tier !== 'boss') {
      // A ball throws aside, other shells push back
      var push = pr.style === 'ball' ? Math.atan2(en.y - pr.y, en.x - pr.x) : pr.angle;
      this._moveTank(en, Math.cos(push) * pr.knockback, Math.sin(push) * pr.knockback, false);
    }
    // Splash AoE (+ Elemental Reaction 2: FROST + EXPLOSION = SHATTER!)
    if (pr.splash > 0) {
      if (en.slowTimer > 0 || en.stunTimer > 0) {
        this._triggerShatter(en, hitDmg);
      }
      this._doSplash(pr.x, pr.y, pr.splash, pr.damage * 0.6, true, en.uid);
    }
    // Chain Lightning (+ 0.16s Internal Cooldown + Proc Coefficient + ELECTROLYSIS!)
    if (pr.chainLightning > 0 && this.time >= (this._chainProcIcd || 0) && Math.random() < Math.min(1, pCoeff * 1.25)) {
      this._chainProcIcd = this.time + 0.16;
      var extraJumps = en.acidTimer > 0 ? 3 : 0;
      var elecMult = en.acidTimer > 0 ? 1.45 : 1.0;
      if (extraJumps > 0) {
        this.addFloatingText(en.x, en.y - 26, say('Электролиз'), '#a3ff66', 14);
        this.spawnShockRing(en.x, en.y, 64, '#9cff5c');
      }
      this._doChainLightning(en, pr.damage * 0.65 * elecMult, pr.chainLightning + extraJumps);
    }
    return hitDmg;
  };

  // Адские криты of a cannon that burns by itself. It is no shell, so it sets off no other blast
  Game.prototype._blowFire = function (pr, en) {
    var rule = (IS.GUN_PERKS[pr.style] || {}).inferno_crits;
    if (!rule || en.blastCd > 0) return;
    en.blastCd = rule.gap;
    this.spawnBlast(en.x, en.y, rule.radius, 'fire');
    IS.Sound.at(en.x, en.y).playExplosion(false);
    this._doSplash(en.x, en.y, rule.radius, pr.damage * rule.share, true, null);
  };

  // ==================== CANNONS WITH THEIR OWN WAY (IS.GUN_WAYS) ====================
  // What a beam meets first: a wall, an enemy, an altar or a thing that can be shot
  Game.prototype._castBeam = function (x, y, ang, reach) {
    var self = this, dx = Math.cos(ang), dy = Math.sin(ang), touches = function (o) { return U.dist(x, y, o.x, o.y) < o.radius + 3; };
    for (var len = 0; len < reach; len += 8, x += dx * 8, y += dy * 8) {
      if (this.map.isSolidForBullet(Math.floor((x + dx * 8) / TS), Math.floor((y + dy * 8) / TS)) || this._wallStops(x, y, x + dx * 8, y + dy * 8)) return { len: len, hit: true, en: null };
      var en = this.enemies.find(function (e) { return e.hp > 0 && touches(e) && !self._offGround(e); });
      if (en) return { len: len, hit: true, en: en };
      if (this.altars.some(touches) || this.props.some(function (o) { return o && (o.kind === 'barrel' || o.kind === 'tesla_pylon') && touches(o); })) return { len: len, hit: true, en: null };
    }
    return { len: reach, hit: false, en: null };
  };

  // Рикошет of a beam: its second part, from the wall that the first one has met. Null without the skill or the wall
  Game.prototype._mirrorRay = function (x, y, ang, ray) {
    var rule = IS.GUN_PERKS.beam.ricochet_shot;
    if (!ray.hit || ray.en || !this.player.hasPerk('gunner', 'ricochet_shot')) return null;
    var ex = x + Math.cos(ang) * ray.len, ey = y + Math.sin(ang) * ray.len, nx = ex + Math.cos(ang) * 8, ny = ey + Math.sin(ang) * 8;
    var col = Math.floor(nx / TS), row = Math.floor(ny / TS), c0 = Math.floor(ex / TS), r0 = Math.floor(ey / TS);
    if (!this.map.isSolidForBullet(col, row) || (c0 === col && r0 === row)) return null;
    var side = c0 !== col && (r0 === row || this.map.isSolidForBullet(col, r0)), up = r0 !== row && (c0 === col || this.map.isSolidForBullet(c0, row));
    if (!side && !up) side = up = true; // right into a corner
    var turned = Math.atan2(up ? -Math.sin(ang) : Math.sin(ang), side ? -Math.cos(ang) : Math.cos(ang));
    var part = this._castBeam(ex, ey, turned, IS.GUN_WAYS.beam.reach * rule.reach);
    return { x: ex, y: ey, angle: turned, len: part.len, hit: part.hit, en: part.en };
  };

  // The longer the beam stays on one enemy, the stronger it is
  Game.prototype._warmBeam = function (beam, en, dt) {
    var on = en ? en.uid : 0;
    beam.heat = on && on === beam.on ? Math.min(1, beam.heat + dt / IS.GUN_WAYS.beam.warm) : 0;
    beam.on = on;
  };

  // Flies on its own way. Returns true when the shell is gone
  Game.prototype._guideShell = function (pr, dt) {
    var w = pr.way, p = this.player, self = this;
    if (pr.style === 'disc') {
      if (!pr.returning && pr.age >= w.out) this._turnDisc(pr);
      if (pr.returning) {
        if (pr.lap) return this._circleDisc(pr, dt);
        if (U.dist(pr.x, pr.y, p.x, p.y) < p.radius + 10) {
          if (!p.hasPerk('gunner', 'ricochet_shot')) return true;
          pr.lap = { a: pr.angle, left: IS.GUN_PERKS.disc.ricochet_shot.time };
          pr.damage *= IS.GUN_PERKS.disc.ricochet_shot.share;
          pr.hitIds = {};
          pr.altarHit = null;
          return this._circleDisc(pr, dt);
        }
        this._aimShell(pr, Math.atan2(p.y - pr.y, p.x - pr.x));
      }
    } else if (pr.style === 'rockets') {
      var target = this._findNearestEnemy(pr.x, pr.y, w.sight, pr.stray);
      if (target) this._aimShell(pr, pr.angle + U.clamp(U.angleDiff(pr.angle, Math.atan2(target.y - pr.y, target.x - pr.x)), -w.turn * dt, w.turn * dt));
      if (Math.random() < 0.5) this.particles.push({ x: pr.x, y: pr.y, vx: U.rand(-14, 14), vy: U.rand(-14, 14), life: 0.3, maxLife: 0.3, size: 3.2, color: '#6b5a52' });
    } else if (pr.style === 'orb') {
      pr.pulse = (pr.pulse || 0) - dt;
      if (pr.pulse > 0) return false;
      pr.pulse = w.gap;
      var storm = p.hasPerk('gunner', 'ap_shells') && !pr.stray ? IS.GUN_PERKS.orb.ap_shells : w;
      var near = this.enemies.filter(function (e) { return e.hp > 0 && !self._offGround(e) && U.dist(pr.x, pr.y, e.x, e.y) < storm.reach + e.radius && !(pr.stray && self._sleepsOn(e)); })
        .sort(function (a, b) { return U.dist(pr.x, pr.y, a.x, a.y) - U.dist(pr.x, pr.y, b.x, b.y); }).slice(0, storm.most);
      var full = pr.damage;
      pr.damage = full * w.share;
      near.forEach(function (e) {
        self.lightningArcs.push({ x1: pr.x, y1: pr.y, x2: e.x, y2: e.y, life: 0.16, maxLife: 0.16 });
        if (e.hp > 0) self._strikeEnemy(pr, e);
      });
      pr.damage = full;
    } else if (pr.style === 'shard' && !pr.bit && pr.age * Math.hypot(pr.vx, pr.vy) >= pr.reach) {
      this._burstShard(pr, null);
      return true;
    }
    return false;
  };

  // Раскрутка: every enemy makes the disc stronger, larger and hotter
  Game.prototype._spinDisc = function (pr) {
    var rule = IS.GUN_PERKS.disc.ap_shells, full = (rule.most - 1) / rule.grow, was = 1 + rule.grow * pr.spun;
    if (pr.spun >= full) return;
    pr.spun++;
    pr.damage *= (1 + rule.grow * pr.spun) / was;
    pr.radius *= (1 + rule.size * pr.spun / full) / (1 + rule.size * (pr.spun - 1) / full);
    this.spawnParticles(pr.x, pr.y, '#ffb347', 4 + pr.spun * 2, 190);
  };

  // Последний круг: the disc goes once round the tank, wherever it drives
  Game.prototype._circleDisc = function (pr, dt) {
    var p = this.player, rule = IS.GUN_PERKS.disc.ricochet_shot, lap = pr.lap;
    if (lap.left <= 0 || p.dead) return true;
    lap.left -= dt;
    lap.a += Math.PI * 2 / rule.time * dt;
    pr.life = Math.max(pr.life, 0.1);
    pr.vx = (p.x + Math.cos(lap.a) * rule.far - pr.x) / dt;
    pr.vy = (p.y + Math.sin(lap.a) * rule.far - pr.y) / dt;
    pr.angle = lap.a + Math.PI / 2;
    return false;
  };

  Game.prototype._aimShell = function (pr, angle) {
    var speed = Math.hypot(pr.vx, pr.vy);
    pr.angle = angle;
    pr.vx = Math.cos(angle) * speed;
    pr.vy = Math.sin(angle) * speed;
  };

  // Верный отскок: a ball that has come off a wall flies at the nearest enemy it can reach
  Game.prototype._aimBall = function (pr) {
    if (pr.stray || !this.player.hasPerk('gunner', 'ricochet_shot')) return;
    var self = this, best = null, far = IS.GUN_PERKS.ball.ricochet_shot.sight;
    this.enemies.forEach(function (e) {
      var d = U.dist(pr.x, pr.y, e.x, e.y);
      if (e.hp > 0 && d < far && !self._offGround(e) && !self._sleepsOn(e) && self.map.hasLineOfSight(pr.x, pr.y, e.x, e.y) && !self._wallStops(pr.x, pr.y, e.x, e.y)) { best = e; far = d; }
    });
    if (best) this._aimShell(pr, Math.atan2(best.y - pr.y, best.x - pr.x));
  };

  // On the way back a disc goes over walls and hits everybody once more
  Game.prototype._turnDisc = function (pr) {
    pr.returning = true;
    pr.hitIds = {};
    pr.altarHit = null;
  };

  // Pieces fly on in a fan behind the enemy that was hit
  Game.prototype._burstShard = function (pr, en, how) {
    var w = how || pr.way, x = en ? en.x : pr.x, y = en ? en.y : pr.y;
    var pierce = !how && !pr.stray && this.player.hasPerk('gunner', 'ap_shells') ? IS.GUN_PERKS.shard.ap_shells.pierce : 0;
    for (var i = 0; i < w.bits; i++) {
      var a = pr.angle + (i / (w.bits - 1) * 2 - 1) * w.fan, speed = Math.hypot(pr.vx, pr.vy);
      var bit = new IS.Projectile({
        x: x, y: y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, radius: pr.radius * 0.62, fromPlayer: true, owner: pr.owner,
        damage: pr.damage * w.share, isCrit: pr.isCrit, brickPower: pr.brickPower, volley: pr.volley, chill: pr.chill, burn: pr.burn, acid: pr.acid,
        critFreeze: pr.critFreeze, procCoeff: pr.procCoeff * 0.4, style: 'shard', way: w, bit: true, pierce: pierce, isMythic: pr.isMythic, life: 0.42, color: pr.color, stray: pr.stray
      });
      if (en) bit.hitIds[en.uid] = true;
      this.projectiles.push(bit);
    }
    this.spawnParticles(x, y, '#c4fbff', 8, 140);
  };

  // A harpoon carries an enemy away. At a wall it is hurt again and held
  Game.prototype._pin = function (pr, en, dmg) {
    this.pins = this.pins.filter(function (q) { return q.en !== en; });
    this.pins.push({ en: en, angle: pr.angle, left: pr.way.carry, held: 0, damage: dmg * pr.way.wall, size: pr.radius });
  };

  Game.prototype._updatePins = function (dt) {
    var w = IS.GUN_WAYS.harpoon;
    for (var i = this.pins.length - 1; i >= 0; i--) {
      var q = this.pins[i], en = q.en;
      if (en.hp > 0 && q.held > 0) q.held -= dt;
      else if (en.hp > 0 && q.left > 0) {
        q.left -= dt;
        var x = en.x, y = en.y, step = w.speed * dt;
        en.stunTimer = Math.max(en.stunTimer, 0.1);
        this._moveTank(en, Math.cos(q.angle) * step, Math.sin(q.angle) * step, false);
        if (U.dist(x, y, en.x, en.y) < step * 0.5) {
          q.left = 0;
          // Strong enemies are held for a shorter time and not again at once
          var strong = en.tier === 'champion' || en.tier === 'unique';
          q.held = strong ? (en.stunImmunity > 0 ? 0.05 : w.hold / 2) : w.hold;
          if (strong && !(en.stunImmunity > 0)) en.stunImmunity = 3;
          en.stunTimer = Math.max(en.stunTimer, q.held);
          this.spawnShockRing(en.x, en.y, 40, '#8fe9ff');
          this.spawnParticles(en.x, en.y, '#c4fbff', 10, 150);
          IS.Sound.playSteelHit();
          en.takeDamage(q.damage, false, this, true);
        }
      }
      if (en.hp <= 0 || (q.held <= 0 && q.left <= 0)) this.pins.splice(i, 1);
    }
  };

  // A fire pot falls: a hit from above, then the place burns
  Game.prototype._landPot = function (pr) {
    pr.x = pr.lob.x;
    pr.y = pr.lob.y;
    this.map.damageTile(Math.floor(pr.x / TS), Math.floor(pr.y / TS), pr.brickPower, false, pr.volley);
    var en = this._findNearestEnemy(pr.x, pr.y, pr.splash + 14, pr.stray);
    if (en) this._strikeEnemy(pr, en);
    else this._doSplash(pr.x, pr.y, pr.splash, pr.damage * 0.6, true, null);
    this.spawnBlast(pr.x, pr.y, pr.splash, 'fire');
    this.props.forEach(function (o) { // the pot flies over a pylon, so it is switched on by the blast
      if (o.kind === 'tesla_pylon' && U.dist(pr.x, pr.y, o.x, o.y) <= pr.splash + o.radius) this._triggerTeslaPylon(o);
    }, this);
    IS.Sound.at(pr.x, pr.y).playExplosion(false);
    if (pr.hop) return;
    var p = this.player, perks = IS.GUN_PERKS.mortar;
    this.fires.push({ x: pr.x, y: pr.y, radius: pr.splash * 0.85, life: pr.way.fire, maxLife: pr.way.fire, dps: Math.max(1, Math.round(pr.damage * pr.way.burn)) });
    if (this.fires.length > 14) { // the one that would go out first makes room
      var weak = this.fires.reduce(function (a, b) { return b.life < a.life ? b : a; });
      this.fires.splice(this.fires.indexOf(weak), 1);
    }
    if (!pr.stray && p.hasPerk('gunner', 'ricochet_shot')) this._hopPot(pr, perks.ricochet_shot);
  };

  // Отскок: the bomb flies on a little, lower and weaker. It leaves no fire of its own, or it would push out the old ones
  Game.prototype._hopPot = function (pr, rule) {
    var way = Math.atan2(pr.lob.y - pr.lob.y0, pr.lob.x - pr.lob.x0), edge = TS * 1.5;
    this.projectiles.push(Object.assign(Object.create(IS.Projectile.prototype), pr, {
      hop: true, hitIds: {}, age: 0, life: rule.time, maxLife: rule.time, damage: pr.damage * rule.share, splash: pr.splash * rule.splash, procCoeff: pr.procCoeff * rule.share,
      lob: {
        x0: pr.x, y0: pr.y,
        x: U.clamp(pr.x + Math.cos(way) * rule.far, edge, this.map.width - edge),
        y: U.clamp(pr.y + Math.sin(way) * rule.far, edge, this.map.height - edge)
      }
    }));
  };

  Game.prototype._updateFires = function (dt) {
    for (var i = this.fires.length - 1; i >= 0; i--) {
      var f = this.fires[i];
      f.life -= dt;
      this.enemies.forEach(function (e) {
        if (U.dist(e.x, e.y, f.x, f.y) > f.radius + e.radius * 0.5) return;
        e.burnTimer = Math.max(e.burnTimer, 0.6);
        e.burnDps = Math.max(e.burnDps, f.dps);
        if (!f.id) {
          this._light(e);
          f.id = e.fireId;
        } else if (!(e.fireId >= f.id)) this._light(e, f.id);
      }, this);
      if (f.life <= 0) this.fires.splice(i, 1);
    }
  };

  Game.prototype._updateProjectiles = function (dt) {
    var p = this.player;
    var eaglePos = this.map.getEagleWorldPos();

    for (var i = this.projectiles.length - 1; i >= 0; i--) {
      var pr = this.projectiles[i];
      this.hand = pr.turret ? 'turret' : pr.charged ? 'charged' : null;
      IS.Sound.shell = pr; // whatever it hits now is heard as hit by it
      pr.life -= dt;
      pr.age = (pr.age || 0) + dt;
      if (pr.drag > 0) {
        var damp = Math.max(0.25, 1 - pr.drag * dt);
        pr.vx *= damp;
        pr.vy *= damp;
      }
      if (pr.growRate > 0) {
        pr.radius += pr.growRate * dt;
      }
      if (pr.life <= 0 || (pr.way && !pr.lob && this._guideShell(pr, dt))) {
        this.projectiles.splice(this.projectiles.indexOf(pr), 1);
        if (pr.lob) this._landPot(pr);
        continue;
      }
      // A fire pot flies over everything
      if (pr.lob) {
        pr.x += (pr.lob.x - pr.lob.x0) / pr.maxLife * dt;
        pr.y += (pr.lob.y - pr.lob.y0) / pr.maxLife * dt;
        continue;
      }

      // Signature in-flight weapon trails (Howitzer smoke, Frost crystal dust, Acid drips!)
      if (pr.fromPlayer) {
        if (pr.style === 'heavy' && Math.random() < 0.42) {
          this.particles.push({ x: pr.x, y: pr.y, vx: U.rand(-18, 18), vy: U.rand(-18, 18), life: 0.34, maxLife: 0.34, size: 4.5, color: '#423836' });
        } else if (pr.style === 'frost' && Math.random() < 0.30) {
          this.particles.push({ x: pr.x, y: pr.y, vx: U.rand(-22, 22), vy: U.rand(-22, 22), life: 0.24, maxLife: 0.24, size: 2.4, color: '#c4fbff' });
        } else if (pr.style === 'acid' && Math.random() < 0.30) {
          this.particles.push({ x: pr.x, y: pr.y, vx: U.rand(-15, 15), vy: U.rand(5, 25), life: 0.26, maxLife: 0.26, size: 2.6, color: '#8cff47' });
        }
      }

      var nx = pr.x + pr.vx * dt;
      var ny = pr.y + pr.vy * dt;
      var col = Math.floor(nx / TS);
      var row = Math.floor(ny / TS);

      // Wall hit (ghost projectiles from Abyss 4/4 phase right through walls!)
      if (!pr.ghost && !pr.returning && this.map.isSolidForBullet(col, row)) {
        var wallIs = this.map.getTile(col, row) === T.STEEL ? 'block' : 'wall';
        var tileRes = pr.charged ? { steel: true } : this.map.damageTile(col, row, pr.brickPower, pr.canBreakSteel, pr.volley);
        if (pr.fromPlayer && !pr.stray && tileRes.steel) this._touchWonder(col, row, pr);
        // A cogwheel of a boss rolls on from any wall
        if (pr.rolls) {
          if (pr.rolls-- <= 1) {
            this.spawnParticles(pr.x, pr.y, pr.color, 12, 150);
            this.projectiles.splice(i, 1);
            continue;
          }
          var across = Math.floor(pr.x / TS) !== col, along = Math.floor(pr.y / TS) !== row;
          if (across || !along) pr.vx = -pr.vx;
          if (along || !across) pr.vy = -pr.vy;
          pr.angle = Math.atan2(pr.vy, pr.vx);
          IS.Sound.at(nx, ny).playImpact(wallIs, { broken: tileRes.destroyed });
          this.spawnParticles(nx, ny, '#ffd28a', 7, 120);
          continue;
        }
        // A disc turns back at a wall, a ball bounces off any wall and grows stronger
        if (pr.way && (pr.style === 'disc' || (pr.style === 'ball' && (pr.bounced = (pr.bounced || 0) + 1) <= pr.way.bounces))) {
          IS.Sound.at(nx, ny).playImpact(wallIs, { broken: tileRes.destroyed });
          this.spawnParticles(nx, ny, tileRes.steel ? '#c8d8f0' : '#b85037', 8, 120);
          if (pr.style === 'disc') this._turnDisc(pr);
          else {
            var sideways = Math.floor(pr.x / TS) !== col, upright = Math.floor(pr.y / TS) !== row;
            // Fired with the barrel in a wall: it goes back from the tank itself
            if (!sideways && !upright) {
              pr.x = p.x;
              pr.y = p.y;
            }
            if (sideways || !upright) pr.vx = -pr.vx;
            if (upright || !sideways) pr.vy = -pr.vy;
            pr.angle = Math.atan2(pr.vy, pr.vx);
            pr.damage *= pr.way.grow;
            pr.hitIds = {};
            pr.altarHit = null;
            this.spawnShockRing(pr.x, pr.y, 24, pr.color);
            this._aimBall(pr);
          }
          continue;
        }
        IS.Sound.at(nx, ny).playImpact(wallIs, { broken: tileRes.destroyed });
        if (tileRes.steel) {
          this.spawnParticles(pr.x, pr.y, '#c8d8f0', 6, 110);
          if (pr.ricochetLeft > 0) {
            pr.ricochetLeft--;
            var prevCol = Math.floor(pr.x / TS);
            if (prevCol !== col) pr.vx = -pr.vx;
            else pr.vy = -pr.vy;
            pr.angle = Math.atan2(pr.vy, pr.vx);
            if (pr.fromPlayer) {
              this.spawnShockRing(pr.x, pr.y, 26, '#ffd85e');
              this.spawnParticles(pr.x, pr.y, '#ffe680', 8, 130);
            }
            continue;
          }
        } else {
          this.spawnParticles(nx, ny, '#b85037', tileRes.destroyed ? 12 : 5, 110);
        }
        if (pr.fromPlayer && p.talents.pyro_ground) this._scorch(pr.x, pr.y);
        if (pr.splash > 0) this._doSplash(pr.x, pr.y, pr.splash, pr.damage * 0.65, pr.fromPlayer, null, pr.sparesEagle ? null : pr.owner);
        this.projectiles.splice(i, 1);
        continue;
      }

      // The wall of a shield bearer: steel for every shell of the player's side that does not break steel
      var wall = pr.fromPlayer && !pr.ghost && !pr.returning && !pr.canBreakSteel && this._wallStops(pr.x, pr.y, nx, ny);
      if (wall) {
        if (this._hitWall(pr, wall)) this.projectiles.splice(i, 1);
        continue;
      }

      pr.x = nx;
      pr.y = ny;

      // Elemental Reaction 1: FIRE + BUSH = WILDFIRE! Burns away bushes & torches enemies hiding inside!
      if (pr.burn && this.map.getTile(col, row) === T.BUSH) {
        this._igniteBush(col, row, Math.max(12, Math.round(pr.damage * 0.75)));
      }

      // Check Interactive Props (Barrels & Tesla Pylons — both player & enemy shots can trigger barrels!)
      var propHit = false;
      for (var pi = this.props.length - 1; pi >= 0; pi--) {
        var prp = this.props[pi];
        if (!prp || prp.kind === 'neutral_turret') continue;
        if (U.dist(pr.x, pr.y, prp.x, prp.y) < prp.radius + pr.radius) {
          if (prp.kind === 'barrel') {
            prp.hp -= pr.damage;
            prp.hitFlash = 0.1;
            IS.Sound.at(prp.x, prp.y).playImpact('drum');
            if (prp.hp <= 0) this._detonateBarrel(pi);
            propHit = true;
            break;
          } else if (prp.kind === 'tesla_pylon' && pr.fromPlayer) {
            IS.Sound.at(prp.x, prp.y).playImpact('machine');
            this._triggerTeslaPylon(prp);
            propHit = true;
            break;
          }
        }
      }
      if (propHit && !pr.charged) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Player projectiles hit Enemies & Altars
      if (pr.fromPlayer) {
        var consumed = false;

        // Check Altars (Shield Altar reduces damage to OTHER altars by 55%!)
        for (var a = this.altars.length - 1; a >= 0; a--) {
          var al = this.altars[a];
          if (pr.altarHit !== al && U.dist(pr.x, pr.y, al.x, al.y) < al.radius + pr.radius) {
            var shieldAltarMult = (al.role !== 'shield' && this._hasAltarRole('shield')) ? 0.45 : 1.0;
            var altarDmg = Math.max(1, Math.round(pr.damage * (p.stats.bossAltarDmgMult || 1) * shieldAltarMult));
            al.hp -= altarDmg;
            al.hitFlash = 0.1;
            IS.Sound.at(al.x, al.y).playHit(pr.isCrit, 'crystal');
            this.addFloatingText(al.x, al.y - 20, shieldAltarMult < 1 ? say('{n} (щит)', { n: altarDmg }) : String(altarDmg), shieldAltarMult < 1 ? '#73c2ff' : '#ff85a2', 13);
            this.spawnParticles(pr.x, pr.y, al.roleMeta ? al.roleMeta.color : '#ff3870', 6, 90);
            if (al.hp <= 0) {
              this._onAltarDestroyed(a);
            }
            pr.altarHit = al;
            consumed = pr.style !== 'disc' && pr.style !== 'ball' && !pr.charged;
            break;
          }
        }
        if (consumed) {
          this.projectiles.splice(i, 1);
          continue;
        }

        // Check Enemies (Claude Bug #1 CRITICAL FIX: guard against array mutation during splash/chain kills!)
        for (var eIdx = this.enemies.length - 1; eIdx >= 0; eIdx--) {
          if (eIdx >= this.enemies.length) eIdx = this.enemies.length - 1;
          if (eIdx < 0) break;
          var en = this.enemies[eIdx];
          if (!en || en.hp <= 0 || pr.hitIds[en.uid] || this._offGround(en) || (pr.way && pr.style === 'orb')) continue; // a ball of lightning strikes around, see _guideShell
          if (pr.stray && this._sleepsOn(en)) continue;
          if (U.dist(pr.x, pr.y, en.x, en.y) < en.radius + pr.radius) {
            if (en.trick === 'absorb' && en.trickOn === 'act') {
              en.swallowed++;
              en.aggro = true;
              this.spawnParticles(pr.x, pr.y, '#ffa03c', 5, 90);
              consumed = true;
              break;
            }
            var hitDmg = this._strikeEnemy(pr, en);
            if (pr.charged && pr.lastUid === en.uid && p.talents.ice_shards) {
              this._burstShard(pr, en, Object.assign({}, IS.GUN_WAYS.shard, { bits: p.card('ice_shards', 'bits'), share: p.card('ice_shards', 'share') }));
            }
            if (pr.way && pr.style === 'shard' && !pr.bit) {
              this._burstShard(pr, en);
              consumed = true;
              break;
            }
            if (pr.way && pr.style === 'disc' && p.hasPerk('gunner', 'ap_shells')) this._spinDisc(pr);
            if (pr.way && pr.style === 'harpoon' && en.hp > 0 && en.tier !== 'boss' && !en.fixed) this._pin(pr, en, hitDmg);
            if (pr.drill && en.hp > 0) {
              this.drills.push({ en: en, damage: hitDmg * IS.DRILL.bite, left: pr.drill, timer: IS.DRILL.gap, angle: pr.angle, size: pr.radius, shell: pr });
              consumed = true;
              break;
            }
            if (pr.pierceLeft > 0) {
              pr.pierceLeft--;
            } else {
              consumed = true;
              break;
            }
          }
        }

        if (consumed) {
          this.projectiles.splice(i, 1);
          continue;
        }
      } else {
        // Enemy projectile hits Player
        if (U.dist(pr.x, pr.y, p.x, p.y) < p.radius + pr.radius) {
          // If Arcane Shield is active, reflect projectile back!
          if (p.shieldTimer > 0 && p.shieldHp > 0) {
            pr.fromPlayer = true;
            pr.vx = -pr.vx * 1.35;
            pr.vy = -pr.vy * 1.35;
            pr.angle = Math.atan2(pr.vy, pr.vx);
            pr.damage = Math.round(pr.damage * 1.8);
            pr.color = '#73c2ff';
            if (p.hasTrophy('mirror')) {
              pr.splash = Math.max(pr.splash, 70);
              pr.burn = pr.burn || p.hasTrophy('powder');
            }
            pr.hitIds = {};
            p.shieldHp = Math.max(0, p.shieldHp - Math.round(pr.damage * 0.25));
            if (p.shieldHp <= 0) p.shieldTimer = 0; // Claude fix: drop visual shield when depleted!
            IS.Sound.playImpact('shield');
            this.addFloatingText(p.x, p.y - 20, say('Отражено'), '#73c2ff', 12);
            continue;
          }

          if (!(p.invulnTimer > 0) && this._mirror(pr, p.x, p.y, 'hp')) continue;
          var dealt = p.takeDamage(pr.damage, pr.owner, this);
          if (pr.enemyChill && !p.dead && !p.treeNodes.b_key) {
            p.slowTimer = Math.max(p.slowTimer, 2.2);
            IS.Contracts.fact(this, 'chilled', true);
          }
          if (pr.vampiric && pr.owner && pr.owner.hp > 0 && dealt > 0) {
            pr.owner.hp = Math.min(pr.owner.maxHp, pr.owner.hp + Math.round(dealt * 0.9));
          }
          this.spawnParticles(pr.x, pr.y, '#ff5947', 7, 100);
          this.projectiles.splice(i, 1);
          continue;
        }

        // Enemy projectile hits Player Sentry Turrets / Base Defense Towers (Live Defense!)
        var hitTurret = false;
        for (var tti = this.turrets.length - 1; tti >= 0; tti--) {
          var tur = this.turrets[tti];
          if (tur && tur.hp > 0 && U.dist(pr.x, pr.y, tur.x, tur.y) < tur.radius + pr.radius) {
            IS.Sound.at(tur.x, tur.y).playImpact('tin');
            tur.takeDamage(pr.damage * (pr.owner && pr.owner.isSapper ? 1.8 : 1.0), this);
            hitTurret = true;
            break;
          }
        }
        if (hitTurret) {
          this.projectiles.splice(i, 1);
          continue;
        }

        // Enemy projectile hits Sacred Eagle!
        if (U.dist(pr.x, pr.y, eaglePos.x, eaglePos.y) < 22 + pr.radius) {
          if (p.cover && p.cover.near && !pr.sparesEagle && this._mirror(pr, eaglePos.x, eaglePos.y, 'eagleHp')) continue;
          IS.Sound.at(eaglePos.x, eaglePos.y).playImpact('bronze');
          if (!pr.sparesEagle) this._damageEagle(pr.damage, pr.owner);
          this.spawnParticles(pr.x, pr.y, '#ffd54f', 10, 120);
          this.projectiles.splice(i, 1);
          continue;
        }
      }
    }
    this.hand = null;
    IS.Sound.shell = null;
  };

  // ==================== ELEMENTAL REACTIONS ====================
  Game.prototype._triggerShatter = function (en, baseDmg) {
    if (!en || (en._shatterIcd && this.time < en._shatterIcd)) return;
    en._shatterIcd = this.time + 0.55;
    en.slowTimer = 0;
    var shatterDmg = Math.round(baseDmg * 1.45);
    this.addFloatingText(en.x, en.y - 28, say('Раскол'), '#8cf5ff', 15);
    this.spawnParticles(en.x, en.y, '#9cf8ff', 20, 190);
    this.spawnShockRing(en.x, en.y, 92, '#80f4ff');
    IS.Sound.playSkill('nova');
    for (var i = this.enemies.length - 1; i >= 0; i--) {
      if (i >= this.enemies.length) i = this.enemies.length - 1;
      if (i < 0) break;
      var other = this.enemies[i];
      if (!other || other.hp <= 0) continue;
      if (U.dist(en.x, en.y, other.x, other.y) <= 95 + other.radius) {
        other.takeDamage(shatterDmg, true, this, true);
      }
    }
  };

  Game.prototype._igniteBush = function (c, r, burnDmg) {
    if (this.map.getTile(c, r) !== T.BUSH) return;
    this.map.setTile(c, r, T.FLOOR);
    var wx = c * TS + TS / 2;
    var wy = r * TS + TS / 2;
    this.spawnParticles(wx, wy, '#ff7326', 12, 110);
    this.addFloatingText(wx, wy - 12, say('Пожар'), '#ff8c33', 11);
    for (var i = this.enemies.length - 1; i >= 0; i--) {
      if (i >= this.enemies.length) i = this.enemies.length - 1;
      if (i < 0) break;
      var en = this.enemies[i];
      if (en && en.hp > 0 && U.dist(wx, wy, en.x, en.y) <= 52 + en.radius) {
        en.burnTimer = 3.5;
        en.burnDps = Math.max(en.burnDps, Math.round(burnDmg * 0.5));
        en.takeDamage(burnDmg, false, this, true);
      }
    }
    // Spread wildfire to adjacent bushes!
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var d = 0; d < dirs.length; d++) {
      var nc = c + dirs[d][0], nr = r + dirs[d][1];
      if (this.map.getTile(nc, nr) === T.BUSH && Math.random() < 0.45) {
        this._igniteBush(nc, nr, Math.round(burnDmg * 0.8));
      }
    }
  };

  Game.prototype._doSplash = function (x, y, radius, dmg, fromPlayer, skipUid, atEagle, wall) {
    this.spawnParticles(x, y, '#ff8533', 10, 130);
    if (fromPlayer) {
      var bMult = this.player.stats.bossAltarDmgMult || 1;
      for (var i = this.enemies.length - 1; i >= 0; i--) {
        if (i >= this.enemies.length) i = this.enemies.length - 1;
        if (i < 0) break;
        var en = this.enemies[i];
        if (!en || en.uid === skipUid || en.hp <= 0 || (wall && this._beforeWall(wall, en.x, en.y) < 0)) continue;
        if (U.dist(x, y, en.x, en.y) <= radius + en.radius) {
          en.takeDamage(en.tier === 'boss' ? dmg * bMult : dmg, false, this, true);
        }
      }
      // Splash also damages Dark Altars & chain-detonates Explosive Barrels!
      for (var ai = this.altars.length - 1; ai >= 0; ai--) {
        var al = this.altars[ai];
        if (al && U.dist(x, y, al.x, al.y) <= radius + al.radius) {
          var sMult = (al.role !== 'shield' && this._hasAltarRole('shield')) ? 0.45 : 1.0;
          al.hp -= Math.max(1, Math.round(dmg * bMult * sMult));
          al.hitFlash = 0.1;
          if (al.hp <= 0) this._onAltarDestroyed(ai);
        }
      }
      for (var bi = this.props.length - 1; bi >= 0; bi--) {
        var bp = this.props[bi];
        if (bp && bp.kind === 'barrel' && U.dist(x, y, bp.x, bp.y) <= radius + bp.radius) {
          this._detonateBarrel(bi);
        }
      }
    } else {
      // Claude Bug #5 fix: Enemy fiery splash hurts Player and Sacred Eagle!
      var p = this.player;
      if (p && !p.dead && U.dist(x, y, p.x, p.y) <= radius + p.radius) {
        p.takeDamage(Math.round(dmg * 0.7), null, this);
      }
      var eaglePos = this.map.getEagleWorldPos();
      if (atEagle && U.dist(x, y, eaglePos.x, eaglePos.y) <= radius + 20) {
        this._damageEagle(Math.round(dmg * 0.4), atEagle);
      }
    }
  };

  Game.prototype._doChainLightning = function (sourceEnemy, dmg, jumps) {
    var visited = {};
    visited[sourceEnemy.uid] = true;
    var curr = sourceEnemy;
    for (var j = 0; j < jumps; j++) {
      var best = null;
      var bestD = 185;
      for (var i = 0; i < this.enemies.length; i++) {
        var cand = this.enemies[i];
        if (cand.hp <= 0 || visited[cand.uid]) continue;
        var d = U.dist(curr.x, curr.y, cand.x, cand.y);
        if (d < bestD) {
          bestD = d;
          best = cand;
        }
      }
      if (!best) break;
      visited[best.uid] = true;
      this.lightningArcs.push({ x1: curr.x, y1: curr.y, x2: best.x, y2: best.y, life: 0.18, maxLife: 0.18 });
      best.takeDamage(dmg, false, this, true);
      curr = best;
    }
  };

  Game.prototype._updateMortars = function (dt) {
    var p = this.player;
    var eaglePos = this.map.getEagleWorldPos();

    for (var i = this.mortars.length - 1; i >= 0; i--) {
      var m = this.mortars[i];
      m.delay -= dt;
      if (m.delay > 0) continue;

      // Impact!
      IS.Sound.at(m.x, m.y).playExplosion(true);
      this.spawnParticles(m.x, m.y, '#ff8c24', 28, 220);
      this.spawnShockRing(m.x, m.y, m.radius, '#ff9c38');
      this.spawnBlast(m.x, m.y, m.radius, 'fire');
      this.decals.push({ kind: 'scorch', x: m.x, y: m.y, radius: m.radius * 0.55, life: 22, maxLife: 22, alpha: 0.45 });

      // Damage tiles inside blast radius
      var c0 = Math.floor((m.x - m.radius) / TS);
      var c1 = Math.floor((m.x + m.radius) / TS);
      var r0 = Math.floor((m.y - m.radius) / TS);
      var r1 = Math.floor((m.y + m.radius) / TS);
      for (var r = r0; r <= r1; r++) {
        for (var c = c0; c <= c1; c++) {
          if (U.dist(m.x, m.y, c * TS + TS / 2, r * TS + TS / 2) <= m.radius) {
            this.map.damageTile(c, r, m.brickPower, m.canBreakSteel);
          }
        }
      }

      if (m.fromPlayer) {
        var bMult = p.stats.bossAltarDmgMult || 1;
        for (var eIdx = this.enemies.length - 1; eIdx >= 0; eIdx--) {
          if (eIdx >= this.enemies.length) eIdx = this.enemies.length - 1;
          if (eIdx < 0) break;
          var en = this.enemies[eIdx];
          if (!en || en.hp <= 0) continue;
          if (U.dist(m.x, m.y, en.x, en.y) <= m.radius + en.radius) {
            if (en.typeId === 'gear_juggernaut' && !(en.steamVulnerableTimer > 0)) {
              en.steamVulnerableTimer = 6.5;
              this.addFloatingText(en.x, en.y - 30, say('Броня вскрыта'), '#ffcf5c', 14);
            }
            if (en.slowTimer > 0 || en.stunTimer > 0) this._triggerShatter(en, m.damage * 0.7);
            en.takeDamage(en.tier === 'boss' ? Math.round(m.damage * bMult) : m.damage, true, this);
          }
        }
        for (var a = this.altars.length - 1; a >= 0; a--) {
          var al = this.altars[a];
          if (U.dist(m.x, m.y, al.x, al.y) <= m.radius + al.radius) {
            al.hp -= Math.round(m.damage * bMult * (al.role !== 'shield' && this._hasAltarRole('shield') ? 0.45 : 1));
            al.hitFlash = 0.1;
            if (al.hp <= 0) this._onAltarDestroyed(a);
          }
        }
      } else {
        if (U.dist(m.x, m.y, p.x, p.y) <= m.radius + p.radius) {
          p.takeDamage(m.damage, null, this);
        }
        if (m.atEagle && U.dist(m.x, m.y, eaglePos.x, eaglePos.y) <= m.radius + 20) {
          this._damageEagle(Math.round(m.damage * 0.55), m.atEagle);
        }
      }

      this.mortars.splice(i, 1);
    }
  };

  Game.prototype._updateMines = function (dt) {
    var p = this.player;
    for (var i = this.mines.length - 1; i >= 0; i--) {
      var m = this.mines[i];
      m.life -= dt;
      if (m.life <= 0) {
        this.mines.splice(i, 1);
        continue;
      }

      var triggered = false;
      if (m.fromPlayer) {
        for (var eIdx = this.enemies.length - 1; eIdx >= 0; eIdx--) {
          var en = this.enemies[eIdx];
          if (!this._offGround(en) && U.dist(m.x, m.y, en.x, en.y) < en.radius + 16) {
            triggered = true;
            break;
          }
        }
        if (triggered) {
          IS.Sound.at(m.x, m.y).playExplosion(false);
          this._doSplash(m.x, m.y, 68, m.damage, true);
          this.mines.splice(i, 1);
        }
      } else {
        if (U.dist(m.x, m.y, p.x, p.y) < p.radius + 15) {
          IS.Sound.at(m.x, m.y).playExplosion(false);
          p.takeDamage(m.damage, null, this);
          this.spawnParticles(m.x, m.y, '#ff5233', 16, 150);
          this.mines.splice(i, 1);
        }
      }
    }
  };

  // ==================== KILLS, EAGLE DAMAGE, LOOT ====================
  // Auras and sets. Without a limit they healed every wound within a floor
  Game.prototype._mendEagle = function (hp) {
    var left = (IS.EAGLE_RULES.self - this.eagleMended) * this.eagleMaxHp;
    var add = Math.max(0, Math.min(hp, left, this.eagleMaxHp - this.eagleHp));
    this.eagleHp += add;
    this.eagleMended += add / this.eagleMaxHp;
  };

  // from: the enemy who did it
  Game.prototype._damageEagle = function (amount, from) {
    if (this.slowMo > 0 || this.lava) return; // the boss is already dead, or the Eagle is out of the fight
    var R = IS.EAGLE_RULES, mult = (this.player && this.player.stats.eagleDmgMult) || 1;
    var raid = from && from.raidNo ? this.raid : null;
    if (from && from.raidNo && (!raid || raid.no !== from.raidNo || raid.took >= raid.share)) return; // shells of a raid that is over
    // Sanctuary Ward: 45% armor + 10% per-hit cap + 18% max HP per-second rolling DPS cap (prevents late-floor 1s volley melts!)
    var dmg = Math.max(1, Math.min(Math.max(15, Math.round(this.eagleMaxHp * 0.10)), Math.round(amount * 0.55 * mult)));
    // Ordinary enemies together and the boss have lower limits. A Брандер bursts once and has only the common one
    var kind = !from || from.isKamikaze ? 'any' : (from.tier === 'boss' ? 'boss' : 'team');

    if (!this._eagleDmgWindow) this._eagleDmgWindow = [];
    var nowT = this.time, all = 0, same = 0;
    this._eagleDmgWindow = this._eagleDmgWindow.filter(function (w) { return nowT - w.t <= 1; });
    this._eagleDmgWindow.forEach(function (w) {
      all += w.d;
      if (w.kind === kind) same += w.d;
    });
    var left = Math.max(30, Math.round(this.eagleMaxHp * 0.18)) - all;
    if (kind !== 'any') {
      left = Math.min(left, Math.round(this.eagleMaxHp * R.perSecond[IS.difficultyRules(this.runDifficulty).id] * (kind === 'boss' ? R.boss : 1)) - same);
    }
    if (raid) left = Math.min(left, Math.ceil((raid.share - raid.took) * this.eagleMaxHp));
    if (left <= 0) return;
    dmg = Math.min(dmg, left);
    this._eagleDmgWindow.push({ t: nowT, d: dmg, kind: kind });
    if (raid) {
      raid.took += dmg / this.eagleMaxHp;
      if (raid.took >= raid.share) this._endRaid();
    }

    // The shield after a ram takes what would have reached him: the limits above stay
    var cover = this.player && this.player.cover;
    if (cover && cover.near && cover.eagleHp > 0) {
      var held = Math.min(cover.eagleHp, dmg);
      cover.eagleHp -= held;
      dmg -= held;
      if (dmg <= 0) return;
    }

    this.eagleHp = Math.max(0, this.eagleHp - dmg);
    this.eagleLost += dmg / this.eagleMaxHp;
    IS.Contracts.fact(this, 'eagleHit', true);
    this.eagleAlertTimer = 2.6;
    var pos = this.map.getEagleWorldPos();
    this.addFloatingText(pos.x, pos.y - 24, '-' + dmg, '#ff4538', 15);
    if (this.eagleAlarmCd <= 0) {
      this.eagleAlarmCd = 3.0;
      IS.Sound.playAlarm();
      // Far away, and not told a moment ago
      if (this.time > this.eagleSaid + 15 && U.dist(pos.x, pos.y, this.player.x, this.player.y) > IS.QUICK.near) {
        this.eagleSaid = this.time;
        this.ui.showBanner(say('Орёл под огнём'), 'danger');
      }
    }
    if (this.eagleHp <= 0) {
      IS.Sound.playExplosion(true);
      this._triggerGameOver(say('Орёл разрушен'));
    }
  };

  Game.prototype._onAltarDestroyed = function (idx) {
    var al = this.altars[idx];
    this.altars.splice(idx, 1);
    IS.Sound.at(al.x, al.y).playExplosion(true, 'cryo');
    this.shakeScreen(0.6);
    this.spawnParticles(al.x, al.y, '#ff3870', 30, 190);
    if (al.role === 'hq') return this._onHqFallen(al);
    IS.Contracts.fact(this, 'altarFell', true);
    this.player.gainXp(65 * this.getPowerLevel(), this);
    this.player.gainCrewXp(35, this, 'commander');

    // Reward from Dark Altar (gold always, high-quality item on 45% roll)
    this.dropLoot(al.x, al.y, 'gold', U.randInt(28, 50) * this.getPowerLevel());
    if (Math.random() < 0.45) {
      var item = this.genLootItem(this.getLootLevel(), null, IS.Loot.rollRarity(this.getPowerLevel(), 38));
      this.dropLoot(al.x + 14, al.y + 8, 'item', item);
    }

    // What it did ends in the same moment
    if (al.role === 'wrath') {
      this.raidWarning = null;
      this._endRaid();
    }
    if (this.altars.length === 0 && !this.siegeTriggered) {
      this._startBossSiege();
    } else {
      var fell = (IS.ALTAR_ROLES[al.role] || {}).fell;
      if (fell) this.ui.showBanner(fell, '');
    }
  };

  Game.prototype.onEnemyKilled = function (en) {
    var self = this;
    var idx = this.enemies.indexOf(en);
    if (idx !== -1) this.enemies.splice(idx, 1);
    if (en.leads) this._loseSquad(en);
    if (en.leadsRaid) this._loseRaid(en);

    if (en.burnTimer > 0 && this.player.talents.pyro_embers) {
      this._burnGround(en.x, en.y, this.player.card('pyro_embers', 'radius'), this.player.card('pyro_embers', 'time'), this.player.card('pyro_embers', 'share'), en.fireId);
    }

    if (!en.unpaid) {
      this.kills++;
      this.blownUp++;
      IS.Contracts.note(this, 'kill', { burning: en.burnTimer > 0 });
      if (this.hand) IS.Contracts.note(this, 'hand', { by: this.hand });
      if (en.isRival || en.isConvoy) IS.Contracts.note(this, 'guest', { rival: en.isRival, convoy: en.isConvoy });
    }
    var isBig = en.tier === 'boss' || en.tier === 'unique';
    if (en.tier !== 'boss') IS.Sound.at(en.x, en.y).playDeath((IS.ENEMY_TYPES[en.typeId] || {}).body, en.tier !== 'normal'); // a boss has a death of its own
    this._feelKill(en);
    this.spawnParticles(en.x, en.y, en.trim || '#ff8a33', isBig ? 36 : 16, isBig ? 220 : 140);
    this.spawnShockRing(en.x, en.y, isBig ? 95 : 42, en.trim || '#ff9c38');
    this.spawnBlast(en.x, en.y, isBig ? 80 : en.radius * 1.8, 'fire');
    this.decals.push({ kind: 'scorch', x: en.x, y: en.y, radius: en.radius * 1.1, life: 24, maxLife: 24, alpha: 0.4 });

    // Refill flask charge every 6 kills
    var p = this.player;
    var byHorn = p.hasTrophy('horn');
    if (!byHorn && !en.unpaid) p.flaskKills++;
    if (byHorn ? en.tier !== 'normal' : p.flaskKills >= 6) {
      p.flaskKills = 0;
      if (p.flaskCharges < p.maxFlaskCharges) {
        p.flaskCharges++;
        this.addFloatingText(p.x, p.y - 26, say('+1 ремкомплект'), '#ff8570', 12);
      }
    }
    p.flywheel = Math.min(15, p.flywheel + 1);
    if (p.hasTrophy('notches') && !en.unpaid && ++p.notches >= 10) {
      p.notches = 0;
      Object.keys(p.cooldowns).forEach(function (k) { p.cooldowns[k] = 0; });
      this.spawnShockRing(p.x, p.y, 52, '#ffd85e');
    }
    if (p.hasTrophy('pump') && !p.dead) p.hp = Math.min(p.stats.maxHp, p.hp + Math.max(1, Math.round(p.stats.maxHp * 0.02)));
    if (p.hasTrophy('vat')) {
      this.puddles.push({ x: en.x, y: en.y, radius: 46, life: 5, maxLife: 5 });
      if (this.puddles.length > 20) this.puddles.shift();
    }
    if (p.hasTrophy('powder')) this._powderBlast(en.x, en.y, 80, p.stats.finalDmg * 0.6);
    if (p.hasTrophy('crown') && (en.tier === 'champion' || en.tier === 'unique')) this._convertElite(en);
    if (p.stats.eagleKillEnergy > 0) {
      p.energy = Math.min(p.stats.maxEnergy, p.energy + p.stats.eagleKillEnergy);
      // Visual energy siphon beam from killed enemy straight into tank (Loader Soul Siphon / Eagle Aegis!)
      if (U.dist(en.x, en.y, p.x, p.y) < 480) {
        this.lightningArcs.push({ x1: en.x, y1: en.y, x2: p.x, y2: p.y, life: 0.26, maxLife: 0.26 });
        this.spawnParticles(p.x, p.y, '#78d4ff', 6, 90);
      }
    }

    // Rule-Bending Rift: Blood Pact heals 10% HP + 14 energy on every kill!
    var rm = (this.activeRift && this.activeRift.mods) || {};
    if (rm.bloodPact && !p.dead) {
      var bpHeal = Math.round(p.stats.maxHp * 0.10);
      p.hp = Math.min(p.stats.maxHp, p.hp + bpHeal);
      p.energy = Math.min(p.stats.maxEnergy, p.energy + 14);
      this.addFloatingText(p.x, p.y - 24, '🩸 +' + bpHeal + ' HP', '#ff5c77', 11);
    }

    // Floor Mode: Hunt Target progress
    if (en.isHuntTarget) {
      this.huntTargetsKilled++;
      var titanGold = IS.TASKS.hunt.gold * this.getPowerLevel();
      p.gold += titanGold;
      this._goldText(en, titanGold);
    }

    // Special Events: Golden Convoy & Rival rewards!
    if (en.isConvoy) {
      this.dropLoot(en.x, en.y, 'gold', 110 * this.getPowerLevel());
      this.dropLoot(en.x + 16, en.y, 'item', this.genLootItem(this.getLootLevel() + 1, null, IS.Loot.rollRarity(this.getPowerLevel(), 55)));
    } else if (en.isRival) {
      p.gainXp(120 * this.getPowerLevel(), this);
      this.dropLoot(en.x, en.y, 'item', this.genLootItem(this.getLootLevel() + 1, null, IS.Loot.rollRarity(this.getPowerLevel(), 55)));
    }

    // Inferno 4/4: Детонация Пепла — burning enemies explode on death in a fiery chain reaction!
    if (p.stats && p.stats.setCounts && p.stats.setCounts.inferno >= 4 && en.burnTimer > 0) {
      var ashDmg = Math.round(p.stats.finalDmg * 1.40);
      this.spawnShockRing(en.x, en.y, 88, '#ff6e2e');
      this.spawnBlast(en.x, en.y, 88, 'fire');
      this.spawnParticles(en.x, en.y, '#ff6e2e', 18, 175);
      for (var ai2 = this.enemies.length - 1; ai2 >= 0; ai2--) {
        var ae = this.enemies[ai2];
        if (ae && ae !== en && ae.hp > 0 && U.dist(en.x, en.y, ae.x, ae.y) <= 88 + ae.radius) {
          ae.burnTimer = Math.max(ae.burnTimer, 3.0);
          ae.burnDps = Math.max(ae.burnDps, Math.round(ashDmg * 0.25));
          ae.takeDamage(ashDmg, false, this, true);
        }
      }
    }

    // Evolution 3: ❄️ CRYO SHATTER STORM (chilled enemy kills burst 6 piercing ice shards!)
    var evos = (p.stats && p.stats.evolutions) || [];
    if (evos.indexOf('cryo_shatter_storm') !== -1 && (en.slowTimer > 0 || en.stunTimer > 0)) {
      for (var cs = 0; cs < 6; cs++) {
        var cAng = (Math.PI * 2 / 6) * cs;
        this.projectiles.push(new IS.Projectile({
          x: en.x, y: en.y, vx: Math.cos(cAng) * 520, vy: Math.sin(cAng) * 520,
          radius: 4.5, fromPlayer: true, stray: true, owner: p, damage: Math.round(p.stats.finalDmg * 1.15),
          pierce: 2, chill: true, brickPower: 1, color: '#8ef8ff'
        }));
      }
      this.spawnShockRing(en.x, en.y, 75, '#8ef8ff');
    }

    // Evolution 4: ☣️ PLAGUE HARVEST (spreads acid to nearby enemies on death!)
    if (evos.indexOf('plague_harvest') !== -1 && en.acidTimer > 0) {
      for (var ph = 0; ph < this.enemies.length; ph++) {
        var nb = this.enemies[ph];
        if (nb && nb.hp > 0 && U.dist(en.x, en.y, nb.x, nb.y) < 150) {
          nb.acidTimer = 4.0;
          nb.acidDps = Math.max(nb.acidDps, Math.round(p.stats.finalDmg * 0.35));
        }
      }
    }

    // Endgame Abyss Mutations (Floor 6+): Split Kamikaze & Explosive Death!
    if (this.abyssMutations.split_kamikaze && (en.tier === 'champion' || en.tier === 'unique') && !en.isKamikaze && this.enemies.length < IS.ENEMY_DENSITY.patrolLimit) {
      for (var sk = 0; sk < 2; sk++) {
        var ksp = this._findFreeSpotNear(en.x + (sk === 0 ? -24 : 24), en.y, 26);
        var mk = new IS.EnemyTank(ksp.x, ksp.y, 'kamikaze', this.map.floor, 'normal', rm, this.abyssMutations);
        mk.uid = this.entitySeq++;
        mk.maxHp = Math.round(mk.maxHp * 0.55);
        mk.hp = mk.maxHp;
        mk.aggro = true;
        this.enemies.push(mk);
      }
    }
    if (this.abyssMutations.explosive_death && en.tier !== 'boss') {
      this.mortars.push(new IS.MortarStrike({
        x: en.x, y: en.y, radius: 58, delay: 0.9,
        damage: Math.round(en.damage * 1.15), fromPlayer: false, brickPower: 1
      }));
    }

    if (en.unpaid) {
      this.promisedReward(en, false);
      return;
    }
    var pay = this._killPay(en);
    p.gainXp(Math.max(1, Math.round(en.xp * pay * (en.leads ? IS.SQUAD.xp : 1))), this);
    p.gainCrewXp(en.tier === 'boss' ? 85 : (en.tier === 'normal' ? 6 : 28), this, 'commander');

    // Tight, strategic Gold drop curve (grows smoothly per floor without runaway inflation!)
    var mutGold = this.abyssMutations.double_patrol ? 1.35 : 1.0;
    var routeGold = (this.activeRouteBonus === 'vault') ? 1.25 : 1.0;
    var goldMult = (1 + (p.stats.goldFind || 0) / 100) * (rm.goldMult || 1.0) * mutGold * routeGold;
    var floorGoldScale = 1 + (this.getPowerLevel() - 1) * 0.36;
    var gAmt = Math.max(4, Math.round(U.randInt(en.goldRange[0], en.goldRange[1]) * 0.56 * floorGoldScale * goldMult * pay));
    this.dropLoot(en.x, en.y, 'gold', gAmt);

    // Health / Mana orb + Rare bonuses (Frost Seal / Censer / Reliquary)
    if (Math.random() < 0.16 * pay) this.dropLoot(en.x + U.rand(-15, 15), en.y + U.rand(-15, 15), 'heal', 35);
    if (Math.random() < 0.12 * pay && IS.Lessons.open(this, 'dash')) this.dropLoot(en.x + U.rand(-15, 15), en.y + U.rand(-15, 15), 'mana', 30);
    var bonusChance = en.tier === 'normal' ? 0.04 * pay : 0.18;
    if (Math.random() < bonusChance) {
      var bonusType = U.pick(['frost_seal', 'censer', 'reliquary']);
      this.dropLoot(en.x + U.rand(-18, 18), en.y + U.rand(-18, 18), bonusType, 1);
    }

    // Equipment drops (Quality-over-spam: ~3x fewer drops so every drop feels meaningful!)
    var mf = this._findBonus();
    var lootLvl = this.getLootLevel();
    if (en.tier === 'boss') {
      this.bossesKilled++;
      IS.Contracts.note(this, 'boss', { id: en.typeId });
      IS.Contracts.note(this, 'cleared', { rule: this.activeRift && this.activeRift.id });
      if (!this.isShortRun) this.meta.totalBossesKilled = (this.meta.totalBossesKilled || 0) + 1;
      this.saveMeta();
      this.activeBoss = null;
      this.spills = [];
      var hqStands = this._hqStands(); // the floor is done when both have fallen
      var shortEnd = this.isShortRun && this.map.floor === IS.SHORT.last; // the results open, and no portal
      if (!hqStands && !shortEnd) this._leaveOpen(en.x, en.y);
      p.treePoints += 1;
      // First his own find, equal for everyone in a Daily Run; then one for each altar
      var own = IS.bossGivesUnique(this.map.floor) ? 'unique' : 'rare', sure = 1 + (this.bossBonusUniques || 0);
      var eagleWhole = this.eagleLost <= IS.EAGLE_RULES.whole;
      var totalDrops = shortEnd ? 0 : sure + (eagleWhole ? 1 : 0); // the last find is for the Eagle
      for (var b = 0; b < totalDrops; b++) {
        this._fairFind('BOSS-' + en.typeId + '-' + b, function () {
          var bRar = b >= sure ? IS.Loot.rollRarity(this.getPowerLevel(), 45 + mf) : (b ? 'unique' : own);
          var bItem = this.genLootItem(lootLvl + 1, null, bRar);
          this.dropLoot(en.x + U.rand(-48, 48), en.y + U.rand(-48, 48), 'item', bItem);
        });
      }
      if (!shortEnd) this.ui.showBanner(hqStands ? say('Босс уничтожен, остался штаб') : say('Босс уничтожен, портал открыт'), 'unique');
      if (eagleWhole && !shortEnd) this.ui.showBanner(say('Орёл цел, за это ещё одна находка'));

      if (shortEnd && !this.victoryShown) this._shortWon();

      // Grand Campaign Final Boss Victory (Floor 10) + Ascension Unlock + Choice to Enter Endless Abyss!
      var finalFloor = IS.CAMPAIGN_FLOORS || 10;
      if (this.map.floor === finalFloor && !this.victoryShown) {
        this.victoryShown = true;
        var vGlory = this._victoryGlory(1);
        this.meta.glory += vGlory;
        this.meta.runsDone++;
        if (!this.isDailyRun) this.meta.earlyDefeats = 0;
        var unlockedNewAsc = false;
        var onLadder = this.runDifficulty === 'hard' || this.activeAscension > 0;
        if (onLadder && !this.isDailyRun && this.activeAscension >= (this.meta.maxAscensionUnlocked || 0) && this.meta.maxAscensionUnlocked < 10) {
          this.meta.maxAscensionUnlocked = this.activeAscension + 1;
          unlockedNewAsc = true;
        }
        if (this.map.floor > this.meta.bestFloor) this.meta.bestFloor = this.map.floor;
        if (this.kills > this.meta.bestKills) this.meta.bestKills = this.kills;
        var dailySummary = this._recordDailyResult(true);
        this.saveMeta();
        this.victoryStats = {
          floor: this.map.floor,
          level: this.player.level,
          kills: this.kills,
          bosses: this.bossesKilled,
          trophies: p.trophies.slice(),
          contracts: this.runGoals.done.slice(),
          timeSec: this.runElapsedSec,
          goldEarned: this.goldEarned,
          gloryEarned: vGlory,
          ascension: this.activeAscension,
          unlockedNewAsc: unlockedNewAsc,
          nextAsc: this.meta.maxAscensionUnlocked,
          circle: this.circle,
          canCircle: onLadder && !this.isDailyRun,
          belowLadder: !onLadder && !this.isDailyRun && this.meta.maxAscensionUnlocked < 1,
          isDaily: this.isDailyRun,
          dailySummary: dailySummary,
          dailyShareText: this.isDailyRun ? this.formatDailyShareText({ victory: true, floor: this.map.floor, dailyScore: dailySummary.score }) : ''
        };
        this.saveRun();
        this.afterSlow(function () { self.ui.openVictoryModal(self.victoryStats); });
      }
    } else if (en.guaranteedUniqueDrop) {
      var gItem = this.genLootItem(lootLvl + 1, null, 'unique');
      this.dropLoot(en.x, en.y, 'item', gItem);
    } else {
      var odds = this._findOdds(en, pay);
      if (Math.random() < odds.chance) {
        if (this.findDebt > 0) this.findDebt--; // this item was given earlier
        else this.dropLoot(en.x + U.rand(-15, 15), en.y + U.rand(-15, 15), 'item',
          this.genLootItem(lootLvl, null, IS.Loot.rollRarity(this.getPowerLevel(), odds.rarity + mf)));
      }
    }
    this.promisedReward(en, true);
    this._checkWeaponUnlocks();
    this._checkSystemUnlocks();
  };

  Game.prototype.dropLoot = function (x, y, kind, data) {
    if (kind === 'gold' && this.getPowerLevel() >= IS.GROWTH.lateFloor) data = Math.round(data * IS.GROWTH.lateGold);
    var drop = new IS.LootDrop(x, y, kind, data);
    this.lootDrops.push(drop);
    if (kind === 'item') {
      this.rewardWait = 0;
      IS.Sound.playLootDrop(data.rarity);
      if (data.rarity === 'unique') {
        this.addFloatingText(x, y - 26, '★ ' + data.name, '#ff8c24', 15);
      }
    }
  };

  // A better find is put on at once. Never instead of a unique item, and never out of a set that works.
  Game.prototype._autoEquips = function (item) {
    var p = this.player, worn = p.equipment[item.slot];
    if (this.meta.manualEquip) return false;
    if (!worn) return true;
    if (worn.rarity === 'unique' || worn.rarity === 'mythic') return false;
    return !(worn.setId && worn.setId !== item.setId && (p.stats.setCounts || {})[worn.setId] >= 2);
  };

  Game.prototype._updateLootDrops = function (dt) {
    var p = this.player;
    for (var i = this.lootDrops.length - 1; i >= 0; i--) {
      var d = this.lootDrops[i];
      d.age += dt;
      var dist = U.dist(d.x, d.y, p.x, p.y);

      // The floor is cleared: everything flies to the tank, through walls
      if (this.map.portalOpen && !d.stays && d.age > 0.6 && !p.dead) {
        var fly = Math.min(dist, 900 * dt);
        d.x += ((p.x - d.x) / Math.max(1, dist)) * fly;
        d.y += ((p.y - d.y) / Math.max(1, dist)) * fly;
        dist -= fly;
      } else if (d.kind !== 'item' && dist < 110) { // Gentle magnet pull for gold & orbs
        var pull = 280 * dt;
        d.x += ((p.x - d.x) / Math.max(1, dist)) * pull;
        d.y += ((p.y - d.y) / Math.max(1, dist)) * pull;
      }

      if (dist < 28) {
        if (d.kind === 'gold') {
          p.gold += d.data;
          this.goldEarned += d.data;
          IS.Sound.playGold();
          this.addFloatingText(p.x, p.y - 18, '+' + d.data + ' ●', '#ffd54f', 12);
          this._pickupFx('gold', 'drop_gold', '#ffd54f');
          this.lootDrops.splice(i, 1);
        } else if (d.kind === 'heal') {
          if (!p.dead) {
            var h = Math.round(p.stats.maxHp * 0.22);
            p.hp = Math.min(p.stats.maxHp, p.hp + h);
            IS.Sound.playSkill('flask');
            this.addFloatingText(p.x, p.y - 18, '+' + h + ' HP', '#6eff7a', 12);
            this._pickupFx('heal', 'drop_heal', '#6eff7a');
          }
          this.lootDrops.splice(i, 1);
        } else if (d.kind === 'mana') {
          p.energy = Math.min(p.stats.maxEnergy, p.energy + 35);
          IS.Sound.playGold();
          this.addFloatingText(p.x, p.y - 18, say('+35 энергии'), '#73c2ff', 12);
          this._pickupFx('mana', 'drop_mana', '#73c2ff');
          this.lootDrops.splice(i, 1);
        } else if (d.kind === 'frost_seal') {
          this.freezeTimer = 5.5;
          IS.Sound.playSkill('shield');
          this._powerCard('drop_frost_seal', say('Печать стужи'), [{ text: say('враги замёрзли'), good: true }], '#7ef5ff');
          this.lootDrops.splice(i, 1);
        } else if (d.kind === 'reliquary') {
          p.invulnTimer = 6.0;
          IS.Sound.playSkill('shield');
          this._powerCard('drop_reliquary', say('Святой реликварий'), [{ text: say('танк ненадолго неуязвим'), good: true }], '#ffe169');
          this.lootDrops.splice(i, 1);
        } else if (d.kind === 'censer') {
          IS.Sound.playExplosion(true);
          this.shakeScreen(1);
          this.spawnParticles(p.x, p.y, '#ff8533', 36, 260);
          var gDmg = Math.round(p.stats.finalDmg * 4.5);
          for (var gi = this.enemies.length - 1; gi >= 0; gi--) {
            if (gi >= this.enemies.length) gi = this.enemies.length - 1;
            if (gi < 0) break;
            var ge = this.enemies[gi];
            if (ge && ge.hp > 0 && U.dist(p.x, p.y, ge.x, ge.y) <= 340) {
              ge.takeDamage(gDmg, true, this, true);
            }
          }
          this._powerCard('drop_censer', say('Кадило гнева'), [{ text: say('взрыв задел всех врагов рядом'), good: true }], '#ff8533');
          this.lootDrops.splice(i, 1);
        } else if (d.kind === 'item') {
          var rar = IS.RARITIES[d.data.rarity];
          var isUpgrade = this.isStronger(d.data);

          if (isUpgrade && this._autoEquips(d.data)) {
            var sold = p.equipDirect(d.data).soldGold; // the old item, when the bag is full
            this.goldEarned += sold;
            this.addFloatingText(p.x, p.y - 22, '▲ ' + d.data.name, '#7bff8d', 13);
            this._pickupFx('item', IS.Sprites.forItem(d.data), rar.color);
            this.spawnShockRing(p.x, p.y, 40, '#7bff8d');
            IS.Sound.playEquip();
            this.lootDrops.splice(i, 1);
          } else if (p.addToInventory(d.data)) {
            this.addFloatingText(p.x, p.y - 22, (isUpgrade ? '▲ ' : '+ ') + d.data.name, isUpgrade ? '#7bff8d' : rar.color, 12);
            this._pickupFx('item', IS.Sprites.forItem(d.data), rar.color);
            IS.Sound.playGold();
            this.lootDrops.splice(i, 1);
          } else if (!isUpgrade && d.data.rarity !== 'unique' && d.data.rarity !== 'mythic') {
            // Backpack full + weaker non-unique/mythic drop -> auto-salvage into instant gold!
            var autoGold = Math.max(4, Math.round(d.data.value * 0.38));
            p.gold += autoGold;
            this.goldEarned += autoGold;
            IS.Sound.playGold();
            this.addFloatingText(p.x, p.y - 22, '+' + autoGold + '●', '#ffd54f', 11);
            this.lootDrops.splice(i, 1);
          } else {
            // Backpack full + BETTER or UNIQUE/MYTHIC drop -> auto-sell weakest unprotected item in bag!
            var weakestIdx = -1;
            var weakestDelta = Infinity;
            for (var bi = 0; bi < p.inventory.length; bi++) {
              var bagIt = p.inventory[bi];
              if (bagIt.rarity === 'unique' || bagIt.rarity === 'mythic') continue;
              var bDelta = IS.Loot.getItemScore(bagIt) - IS.Loot.getItemScore(p.equipment[bagIt.slot]);
              if (bDelta < weakestDelta) {
                weakestDelta = bDelta;
                weakestIdx = bi;
              }
            }
            if (weakestIdx !== -1) {
              var removed = p.inventory.splice(weakestIdx, 1)[0];
              var soldG = Math.max(4, Math.round(removed.value * 0.38));
              p.gold += soldG;
              this.goldEarned += soldG;
              p.addToInventory(d.data);
              IS.Sound.playLootDrop(d.data.rarity);
              this._pickupFx('item', IS.Sprites.forItem(d.data), rar.color);
              this.addFloatingText(p.x, p.y - 24, '▲ ' + d.data.name, '#7bff8d', 13);
              this.lootDrops.splice(i, 1);
            } else if (d.age > 2) {
              d.age = 0;
              d.stays = true;
              this.addFloatingText(p.x, p.y - 22, IS.Touch.on || IS.Gamepad.on ? say('Рюкзак полон') : say('Рюкзак полон. [Z] Надеть'), '#7bff8d', 12);
            }
          }
        }
      }
    }
  };

  // ==================== FORGE / SHOP / SALVAGE ====================
  Game.prototype.getForgePrices = function () {
    var fl = this.getPowerLevel();
    var disc = (1 - this.getBaseUpgradeLevel('forge') * 0.08) * (this.forgeDiscount || 1.0);
    var ascTax = this.activeAscension >= 8 ? 1.25 : 1.0;
    var mult = disc * ascTax * (this.player && this.player.hasTrophy('purse') ? 1.25 : 1);
    return {
      mult: mult,
      repairTank: Math.max(10, Math.round((20 + fl * 10) * mult)),
      healEagle: Math.max(20, Math.round((70 * fl + 12 * fl * fl) * mult)), // about a sixth of what a floor brings
      // Without the discounts: a find from the chest is sold for more than the cheapest chest would cost
      gamble: Math.max(25, Math.round((85 + fl * 30) * mult / disc)),
      refresh: Math.round(40 * mult)
    };
  };

  // Goods follow the same discounts and taxes. Even the largest discount must stay above the best
  // price of a sale (0.65 of the value), or gold could be made out of nothing.
  Game.prototype.getItemPrice = function (item) {
    return Math.round(item.value * 1.45 * this.getForgePrices().mult);
  };

  Game.prototype.refreshShopItems = function () {
    var fl = this.getLootLevel();
    var fBonus = this.getBaseUpgradeLevel('forge') * 10;
    this.shopItems = [
      this.genLootItem(fl, 'cannon', IS.Loot.rollRarity(fl, 22 + fBonus)),
      this.genLootItem(fl, 'hull', IS.Loot.rollRarity(fl, 22 + fBonus)),
      this.genLootItem(fl, 'tracks', IS.Loot.rollRarity(fl, 22 + fBonus)),
      this.genLootItem(fl, 'relic', IS.Loot.rollRarity(fl, 22 + fBonus))
    ];
  };

  Game.prototype.forgeRepairTank = function () {
    var p = this.player, price = this.getForgePrices().repairTank;
    if (!this.tankNeedsRepair() || p.gold < price) return false;
    p.gold -= price;
    this._bought();
    p.hp = p.stats.maxHp;
    p.energy = p.stats.maxEnergy;
    p.flaskCharges = p.maxFlaskCharges;
    IS.Sound.playSkill('flask');
    this.saveRun();
    return true;
  };

  Game.prototype.forgeHealEagle = function () {
    var price = this.getForgePrices().healEagle;
    if (!this.eagleNeedsRepair() || this.player.gold < price) return false;
    this.player.gold -= price;
    this._bought();
    var share = this.eagleHp / this.eagleMaxHp + IS.EAGLE_RULES.repair;
    this.eagleHp = Math.min(this.eagleMaxHp, Math.round(this.eagleMaxHp * share));
    IS.Sound.playLevelUp();
    this.saveRun();
    return true;
  };

  // The item found in the smuggler's chest, or null
  Game.prototype.forgeGamble = function () {
    var p = this.player, price = this.getForgePrices().gamble;
    if (p.gold < price || p.inventory.length >= p.maxInventory) return null;
    p.gold -= price;
    this._bought();
    var fBonus = this.getBaseUpgradeLevel('forge') * 0.04;
    var item = this._fairFind('SMUGGLER-' + this.smugglerBuys++, function () {
      var r = this.fairDaily ? IS.RNG.next() : Math.random();
      var rar = r < (0.16 + fBonus) ? 'unique' : (r < (0.56 + fBonus) ? 'rare' : 'magic');
      return this.genLootItem(this.getLootLevel(), null, rar);
    });
    p.addToInventory(item);
    IS.Sound.playLootDrop(item.rarity);
    this.saveRun();
    return item;
  };

  Game.prototype.forgeRefreshShop = function () {
    var price = this.getForgePrices().refresh;
    if (this.player.gold < price) return false;
    this.player.gold -= price;
    this._bought();
    // Every turn has goods of its own: after a reload the common sequence would bring the last ones again
    IS.RNG.withSeed(this.runSeed + '-F' + this.map.floor + '-SHOP' + (++this.shopTurns), this.refreshShopItems.bind(this));
    IS.Sound.playGold();
    this.saveRun();
    return true;
  };

  Game.prototype.buyShopItem = function (idx) {
    var p = this.player, item = this.shopItems[idx];
    var price = item ? this.getItemPrice(item) : 0;
    if (!item || p.gold < price || p.inventory.length >= p.maxInventory) return false;
    p.gold -= price;
    this._bought();
    p.addToInventory(item);
    if (this.isStronger(item)) p.equipItem(p.inventory.indexOf(item)); // the old one goes to the backpack
    this.shopItems.splice(idx, 1);
    IS.Sound.playLootDrop(item.rarity);
    this.saveRun();
    return true;
  };

  // What "Продать слабое" sells: not a point better than the worn one, and nothing special
  Game.prototype._isJunk = function (it) {
    return it.rarity !== 'unique' && it.rarity !== 'mythic' && IS.Loot.getItemScore(it) <= IS.Loot.getItemScore(this.player.equipment[it.slot]);
  };

  Game.prototype.hasJunk = function () {
    return this.player.inventory.some(this._isJunk, this);
  };

  Game.prototype.salvageJunk = function () {
    var p = this.player;
    var gained = 0;
    var count = 0;
    for (var i = p.inventory.length - 1; i >= 0; i--) {
      var it = p.inventory[i];
      if (this._isJunk(it)) {
        gained += Math.max(4, Math.round(it.value * 0.38));
        p.inventory.splice(i, 1);
        count++;
      }
    }
    if (gained > 0) {
      p.gold += gained;
      this.goldEarned += gained;
      IS.Sound.playGold();
      this.ui.showBanner(say('Продано вещей: {n}, +{gold}●', { n: count, gold: gained }), '');
    } else {
      this.ui.showBanner(say('Слабых вещей в рюкзаке нет'), '');
    }
  };

  // ==================== HANGAR: TANK UPGRADES & CREW ====================
  Game.prototype.upgradeTankPart = function (upgId) {
    var p = this.player;
    var def = IS.TANK_UPGRADES.find(function (u) { return u.id === upgId; });
    if (!def) return false;
    var cur = p.upgrades[upgId] || 0;
    if (cur >= def.maxLevel) return false;
    var cost = p.getUpgradeCost(upgId);
    if (p.gold < cost) return false;

    var prevTier = p.getTankTier().code;
    p.gold -= cost;
    p.upgrades[upgId] = cur + 1;
    p.recomputeStats(false);
    // Heal bonus HP added by plating or top up new flask slot
    if (upgId === 'plating') p.hp = Math.min(p.stats.maxHp, p.hp + 45);
    if (upgId === 'fieldRepair' && (p.upgrades[upgId] === 2 || p.upgrades[upgId] === 4)) {
      p.flaskCharges = Math.min(p.maxFlaskCharges, p.flaskCharges + 1);
    }

    IS.Sound.playLevelUp();
    var newTier = p.getTankTier();
    if (newTier.code !== prevTier) {
      this.ui.showBanner(say('Новый танк: {name}', { name: newTier.code + ' ' + newTier.name }), 'unique');
    } else {
      this.ui.showBanner(say('{name}: уровень {n}', { name: def.name, n: p.upgrades[upgId] }), '');
    }
    this.ui.updateHud();
    return true;
  };

  // How strong the tank is, as a sum of logarithms: +0.1 is about ten percent stronger.
  function tankStrength(s) {
    var ln = Math.log;
    var crit = 1 + (s.critChance / 100) * (s.critDmg / 100 - 1);
    return ln(s.finalDmg * s.finalRof * s.projCount * crit) + ln(s.maxHp / (1 - s.damageReduction)) +
      0.35 * ln(s.moveSpeed) + 0.15 * ln(s.maxEnergy) + 0.25 * ln(s.energyRegen) + 0.15 * ln(1 + s.hpRegen) +
      0.2 * ln(1 + s.maxFlaskCharges) + 0.3 * ln(1 + s.skillPower / 100) - 0.3 * ln(1 - s.cooldownReduction) +
      0.1 * ln(1 + s.splash / 40) + 0.01 * s.lifesteal + 0.06 * (s.pierce + s.chainLightning) +
      0.06 * ((s.burn ? 1 : 0) + (s.chill ? 1 : 0) + (s.acid ? 1 : 0));
  }

  // Everything gold can buy in the command center now: { tab, key, cost, gain }
  Game.prototype.getGoldUpgrades = function () {
    var p = this.player, list = [], self = this;
    var kept = { stats: p.stats, hp: p.hp, energy: p.energy, flaskCharges: p.flaskCharges, maxFlaskCharges: p.maxFlaskCharges };
    var base = tankStrength(p.stats);
    // Tries a change on the tank and takes it back
    var gainOf = function (box, key, value) {
      var had = Object.prototype.hasOwnProperty.call(box, key), was = box[key];
      box[key] = value;
      p.recomputeStats(false);
      var gain = tankStrength(p.stats) - base;
      if (had) box[key] = was;
      else delete box[key];
      Object.assign(p, kept);
      return gain;
    };
    var add = function (tab, key, cost, gain) {
      if (cost <= p.gold && gain > 0) list.push({ tab: tab, key: key, cost: cost, gain: gain });
    };

    if (!this.isSystemUnlocked('tank')) return list; // gold comes into play on floor 2
    IS.TANK_UPGRADES.forEach(function (def) {
      var lvl = p.upgrades[def.id] || 0;
      if (lvl < def.maxLevel) add('tank', 'upgrade:' + def.id, p.getUpgradeCost(def.id), gainOf(p.upgrades, def.id, lvl + 1));
    });
    var cannon = p.equipment.cannon;
    if (cannon && (cannon.temper || 0) < 10) add('gear', 'temper', p.getWeaponTemperCost(), gainOf(cannon, 'temper', (cannon.temper || 0) + 1));
    // A rune in place is the player's choice: only an empty cannon gets advice
    if (cannon && !cannon.rune) {
      IS.WEAPON_RUNES.forEach(function (r) { add('gear', 'rune:' + r.id, r.cost, gainOf(cannon, 'rune', r.id)); });
    }
    if (this.isSystemUnlocked('skills')) {
      ['dash'].concat(p.skillLoadout).forEach(function (id) {
        var cost = id && p.getSkillUpgradeCost(id);
        if (cost) add('skills', 'skill:' + id, cost, (id === 'dash' ? 0.04 : 0.08) / p.getSkillRank(id));
      });
    }
    if (this.isSystemUnlocked('crew')) {
      IS.CREW_ROSTER.forEach(function (def) {
        var m = p.crew[def.id];
        // One lesson gives about two thirds of a level
        if (m && self.isCrewUnlocked(def.id)) add('crew', 'train:' + def.id, p.getCrewTrainCost(def.id), gainOf(m, 'level', m.level + 1) * 0.65);
      });
    }
    return list;
  };

  // One piece of advice for the whole command center: free improvements first,
  // then the upgrade that gives the most for its price. null when there is nothing to do.
  Game.prototype.getUpgradeAdvice = function () {
    var p = this.player;
    if (!p) return null;
    if (this.ui._hasBagUpgrade(p)) return { tab: 'gear', key: 'equip', cost: 0 };
    if (this.isSystemUnlocked('tree') && p.canSpendTreePoint()) return { tab: 'tank', key: 'tree', cost: 0 };
    if (this.isSystemUnlocked('crew') && p.countUnselectedPerks() > 0) return { tab: 'crew', key: 'perk', cost: 0 };
    return this.getGoldUpgrades().reduce(function (best, u) {
      return !best || u.gain / u.cost > best.gain / best.cost ? u : best;
    }, null);
  };

  Game.prototype.trainCrewMember = function (crewId) {
    if (!this.isCrewUnlocked(crewId)) return false;
    var p = this.player;
    var cost = p.getCrewTrainCost(crewId);
    if (p.gold < cost) return false;
    p.gold -= cost;
    var m = p.crew[crewId];
    var xpGrant = Math.max(45, Math.round(m.xpToNext * 0.65));
    p.gainCrewXp(xpGrant, this, crewId);
    IS.Sound.playGold();
    this.ui.updateHud();
    return true;
  };

  Game.prototype.selectCrewPerk = function (crewId, tierKey, perkId) {
    if (!this.isCrewUnlocked(crewId)) return false;
    var p = this.player;
    var def = IS.CREW_ROSTER.find(function (c) { return c.id === crewId; });
    var m = p.crew[crewId];
    if (!def || !m) return false;
    if (m.level < def.perks[tierKey].reqLevel) return false;
    m[tierKey] = perkId;
    p.recomputeStats(false);
    IS.Sound.playSkill('shield');
    this.ui.updateHud();
    return true;
  };

  // ==================== VISUAL EFFECTS & GAME OVER ====================
  Game.prototype.spawnParticles = function (x, y, color, count, speed) {
    if (this.particles.length >= 220) return;
    var allowed = Math.min(count, 220 - this.particles.length);
    for (var i = 0; i < allowed; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = U.rand(speed * 0.25, speed);
      var life = U.rand(0.22, 0.58);
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: color,
        size: U.rand(2.5, 5.5),
        life: life,
        maxLife: life
      });
    }
  };

  Game.prototype.spawnShockRing = function (x, y, maxRadius, color) {
    this.shockRings.push({
      x: x,
      y: y,
      maxRadius: maxRadius || 55,
      color: color || '#ff9c38',
      life: 0.34,
      maxLife: 0.34
    });
  };

  // Painted explosion. Only for the eye: damage is dealt elsewhere.
  // kind: fire | cryo | acid. Math.random on purpose - the seeded IS.RNG must not move.
  Game.prototype.spawnBlast = function (x, y, radius, kind) {
    if (this.blasts.length >= 24) this.blasts.shift();
    this.blasts.push({ x: x, y: y, radius: radius, kind: kind || 'fire', rot: Math.random() * Math.PI * 2, life: 0.8, maxLife: 0.8 });
  };

  Game.prototype.addFloatingText = function (x, y, text, color, size) {
    if (this.floatingTexts.length >= 45) this.floatingTexts.shift();
    this.floatingTexts.push({
      x: x,
      y: y,
      text: IS.Icons.plain(text),
      color: color || '#fff',
      size: size || 13,
      life: 0.95
    });
  };

  Game.prototype._updateEffects = function (dt) {
    var i;
    for (i = this.particles.length - 1; i >= 0; i--) {
      var pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (i = this.floatingTexts.length - 1; i >= 0; i--) {
      var ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y -= 32 * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
    for (i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }
    for (i = this.fireJumps.length - 1; i >= 0; i--) {
      this.fireJumps[i].life -= dt;
      if (this.fireJumps[i].life <= 0) this.fireJumps.splice(i, 1);
    }
    for (i = this.beamFlashes.length - 1; i >= 0; i--) {
      this.beamFlashes[i].life -= dt;
      if (this.beamFlashes[i].life <= 0) this.beamFlashes.splice(i, 1);
    }
    for (i = this.decals.length - 1; i >= 0; i--) {
      this.decals[i].life -= dt;
      if (this.decals[i].life <= 0) this.decals.splice(i, 1);
    }
    for (i = this.blasts.length - 1; i >= 0; i--) {
      this.blasts[i].life -= dt;
      if (this.blasts[i].life <= 0) this.blasts.splice(i, 1);
    }
    for (i = this.shockRings.length - 1; i >= 0; i--) {
      this.shockRings[i].life -= dt;
      if (this.shockRings[i].life <= 0) this.shockRings.splice(i, 1);
    }
    for (i = this.casings.length - 1; i >= 0; i--) {
      var cs = this.casings[i];
      cs.life -= dt;
      if (cs.life <= 0) {
        this.casings.splice(i, 1);
        continue;
      }
      if (cs.z > 0 || cs.vz !== 0) {
        cs.x += cs.vx * dt;
        cs.y += cs.vy * dt;
        cs.z += cs.vz * dt;
        cs.vz -= 260 * dt;
        cs.angle += cs.vAngle * dt;
        if (cs.z <= 0) {
          cs.z = 0;
          cs.vz = Math.abs(cs.vz) > 25 ? Math.abs(cs.vz) * 0.42 : 0;
          cs.vx *= 0.48;
          cs.vy *= 0.48;
          cs.vAngle *= 0.4;
        }
      }
    }
  };

  Game.prototype._triggerGameOver = function (reason) {
    this._clearMoments();
    if (!this.running) return;
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.setBuildMode(false);
    this.clearSavedRun();
    if (IS.Sound && IS.Sound.setMusicState) IS.Sound.setMusicState('explore', true);

    // Award Glory Points for Meta-Progression (scaled by Ascension!)
    var gloryEarned = Math.round((this.shownFloor(this.map.floor, this.isShortRun) * 16 + this.bossesKilled * 20 + Math.floor(this.kills * 0.45)) * IS.gloryMult(this.runDifficulty, this.activeAscension));
    this.meta.glory += gloryEarned;
    var big = !this.isShortRun; // of a short raid only the Glory is kept
    if (!this.victoryShown && big) this.meta.runsDone++; // a won run was counted at the victory
    // The third defeat in a row on floors 1-3 offers the easy difficulty, once per streak
    var offerEasy = false;
    if (!this.isDailyRun && big) {
      var early = this.circle === 1 && this.map.floor <= 3 && this.runDifficulty !== 'easy';
      this.meta.earlyDefeats = early ? (this.meta.earlyDefeats || 0) + 1 : 0;
      offerEasy = this.meta.earlyDefeats === 3;
    }
    var record = big && this.map.floor > this.meta.bestFloor;
    if (record) this.meta.bestFloor = this.map.floor;
    if (big && this.kills > this.meta.bestKills) this.meta.bestKills = this.kills;
    var dailySummary = this._recordDailyResult(false);
    this.saveMeta();

    this.ui.showGameOver(reason, {
      short: this.isShortRun,
      record: record,
      floor: this.map.floor,
      circle: this.circle,
      level: this.player.level,
      kills: this.kills,
      bosses: this.bossesKilled,
      trophies: this.player.trophies.slice(),
      contracts: this.runGoals.done.slice(),
      timeSec: this.runElapsedSec,
      goldEarned: this.goldEarned,
      gloryEarned: gloryEarned,
      bestFloor: this.meta.bestFloor,
      offerEasy: offerEasy,
      isDaily: this.isDailyRun,
      dailySummary: dailySummary,
      dailyShareText: this.isDailyRun ? this.formatDailyShareText({ victory: false, floor: this.map.floor, dailyScore: dailySummary.score }) : ''
    });
  };

  IS.Game = Game;

  // Boot game when DOM is ready
  window.addEventListener('DOMContentLoaded', function () {
    var start = function () { IS.game = new Game(); };
    if (!IS.HomeScreen.take(start)) start();
  });
})(window.IronSanctuary);
