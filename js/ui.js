window.IronSanctuary = window.IronSanctuary || {};

(function (IS) {
  var say = IS.say;
  // A picture of a window that did not come: a phone loses a request now and then. It is asked for three times more
  document.addEventListener('error', function (ev) {
    var im = ev.target;
    if (!im || im.tagName !== 'IMG') return;
    var url = im.src, tries = im.dataset.lost === url ? Number(im.dataset.tries) + 1 : 1; // one place may show many pictures
    if (tries > 3) return;
    im.dataset.lost = url;
    im.dataset.tries = tries;
    setTimeout(function () { if (im.isConnected && im.src === url && !im.naturalWidth) im.src = url; }, tries * 1500);
  }, true);

  function UIManager(game) {
    this.game = game;
    this.commandOpen = false;
    this.commandTab = 'gear'; // 'gear' | 'cube' (both under "Вещи") | 'tank' | 'skills' | 'crew'
    this.forgeTab = 'shop'; // 'shop' | 'raise'
    this.forgePick = null; // a good, 'chest', a slot in 'raise', or the item just found in the chest
    this.selectedSkillSlot = 0;
    this._emptyCube();
    this.victoryOpen = false;
    this._lastSlotSkillIds = [null, null, null, null];
    this.forgeOpen = false;
    this.stopOpen = false; // the end of a round: the forge and the command center are one window
    this.levelUpOpen = false;
    this.levelUpOpenedAt = 0;
    this.riftOpen = false;
    this.trophyOpen = false;
    this._crewRecruitQueue = [];
    this._sayNext = []; // banners that wait
    this._windowWasOpen = false;
    this._crewRecruitTimer = null;
    this._crewCalloutTimer = null;
    this._orderMan = null; // whose face is on the button of the order
    this.paused = false;
    this.levelUpChoices = [];
    this.gearPick = null; // the chosen item: its uid, or the slot of a worn one; null is the best choice
    this.runeAsked = null;
    this.lastEquippedSlot = null;

    // Constellation Tree camera (pan + wide galaxy zoom!)
    this.crewPick = null; // whose trick is being chosen: { id, tier }
    this.skillPick = null; // the skill in the panel of the skills tab
    this.tankPick = null; // what the panel of the tank tab shows: { kind: 'up' | 'road' | 'trophy', id }
    this.respecConfirmUntil = 0;
    this._lastHudTick = 0;

    this.els = {
      topHud: document.getElementById('top-hud'),
      bottomHud: document.getElementById('bottom-hud'),
      floorLabel: document.getElementById('floor-label'),
      goalPanel: document.getElementById('goal-panel'),
      goalText: document.getElementById('goal-text'),
      goalPips: document.getElementById('goal-pips'),
      goalBar: document.getElementById('goal-bar'),
      goalFill: document.getElementById('goal-fill'),
      goalNote: document.getElementById('goal-note'),
      goalCard: document.getElementById('goal-card'),
      relicPanel: document.getElementById('relic-panel'),
      relicHpText: document.getElementById('relic-hp-text'),
      relicHpBar: document.getElementById('relic-hp-bar'),
      bossPanel: document.getElementById('boss-panel'),
      bossFace: document.getElementById('boss-face'),
      bossName: document.getElementById('boss-name'),
      bossHpBar: document.getElementById('boss-hp-bar'),
      goldCount: document.getElementById('gold-count'),
      levelCount: document.getElementById('level-count'),
      hpOrbFill: document.getElementById('hp-orb-fill'),
      hpOrbText: document.getElementById('hp-orb-text'),
      mpOrbFill: document.getElementById('mp-orb-fill'),
      mpOrbText: document.getElementById('mp-orb-text'),
      flaskCharges: document.getElementById('flask-charges'),
      xpBarFill: document.getElementById('xp-bar-fill'),
      xpBarText: document.getElementById('xp-bar-text'),
      buffBar: document.getElementById('buff-bar'),
      cmdBadgeDot: document.getElementById('cmd-badge-dot'),
      bannerContainer: document.getElementById('banner-container'),
      eventLog: document.getElementById('event-log'),
      contextPrompt: document.getElementById('context-prompt'),
      commandModal: document.getElementById('command-modal'),
      forgeModal: document.getElementById('forge-modal'),
      levelUpModal: document.getElementById('levelup-modal'),
      riftModal: document.getElementById('rift-modal'),
      trophyModal: document.getElementById('trophy-modal'),
      pauseModal: document.getElementById('pause-modal'),
      tooltip: document.getElementById('item-tooltip'),
      titleScreen: document.getElementById('title-screen'),
      gameoverScreen: document.getElementById('gameover-screen'),
      victoryModal: document.getElementById('victory-modal')
    };

    this._bindEvents();
    this.showMenuStep('main');
    this._waitForMenu();
  }

  // ==================== LOADING ====================
  // The cover of index.html is over the game from the first moment. It goes when what the menu shows has come,
  // and returns only if a fight is started before the pictures of the field are here: no invisible enemies.
  var LONGEST_WAIT = 45000; // a file that hangs must not lock the game

  // Calls done when check() says so, on the same moment if it already does
  UIManager.prototype._cover = function (check, share, done) {
    var cover = document.getElementById('loader'), bar = document.getElementById('loader-fill'), from = Date.now();
    if (check()) { cover.classList.add('hidden'); done(); return; }
    cover.classList.remove('hidden');
    this.covered = true;
    var self = this, timer = setInterval(function () {
      bar.style.transform = 'scaleX(' + Math.max(0.03, share()) + ')';
      if (!check() && Date.now() - from < LONGEST_WAIT) return;
      clearInterval(timer);
      self.covered = false;
      cover.classList.add('hidden');
      done();
    }, 60);
  };

  UIManager.prototype._waitForMenu = function () {
    if (typeof Image === 'undefined' || !document.images) return;
    var self = this, scene = new Image();
    scene.src = IS.Icons.path('menu_scene');
    var pics = [scene].concat(Array.prototype.filter.call(document.images, function (im) { return im.closest('#menu-main'); }));
    var come = function () { return pics.filter(function (im) { return im.complete; }).length; };
    this._cover(function () { return come() === pics.length; }, function () { return come() / pics.length; }, function () {
      self.menuCame = true;
      IS.Update.menuHere();
      self._afterLang();
    });
  };

  // Starts a fight from the menu
  UIManager.prototype._whenFieldIsHere = function (start) {
    if (this.covered) return;
    this._cover(function () { return IS.Sprites.progress() >= 1; }, IS.Sprites.progress, start);
  };

  UIManager.prototype._bindEvents = function () {
    var self = this;
    var g = this.game;

    // After a click the same place may hold another button. The second half of a double click must not press it
    var last = { at: -1000 };
    document.addEventListener('click', function (ev) {
      var btn = ev.target.closest && ev.target.closest('button'), now = ev.timeStamp; // of the press itself: a new window may take long to draw
      if (!ev.detail) return; // pressed by a key
      var again = now - last.at < 450 && Math.abs(ev.clientX - last.x) + Math.abs(ev.clientY - last.y) < 30;
      var stray = again && btn && btn !== last.btn && btn.matches('.once, #btn-tank-next, #btn-to-battle');
      last = { at: now, x: ev.clientX, y: ev.clientY, btn: stray ? last.btn : btn };
      if (!stray) return;
      ev.stopPropagation();
      ev.preventDefault();
    }, true);
    // A button of the fight keeps no focus: Space is the ram, and would press it again
    ['bottom-hud', 'top-hud', 'build-bar'].forEach(function (id) {
      document.getElementById(id).addEventListener('click', function (ev) {
        var btn = ev.target.closest('button');
        if (btn) btn.blur();
      });
    });

    // The very first run starts at once; later the tank and the difficulty are chosen
    document.getElementById('btn-start-game').addEventListener('click', function () {
      IS.Sound.init();
      if (g.meta.runsDone > 0) self.showMenuStep('tank');
      else self._whenFieldIsHere(function () { g.startNewRun(); });
    });
    document.getElementById('btn-home').addEventListener('click', function () { self.showMenuStep('home'); });
    document.getElementById('btn-home-back').addEventListener('click', function () { self.showMenuStep('main'); });
    document.getElementById('btn-home-next').addEventListener('click', function () { self.showMenuStep('tank'); });
    document.getElementById('btn-tank-back').addEventListener('click', function () { self.showMenuStep('main'); });
    document.getElementById('btn-tank-next').addEventListener('click', function () {
      if (g.meta.unlockedClasses.indexOf(self.viewedClass) !== -1) self.showMenuStep('difficulty');
      else if (g.selectOrUnlockClass(self.viewedClass)) self.renderTitleScreen();
    });
    document.getElementById('btn-diff-back').addEventListener('click', function () { self.showMenuStep('tank'); });
    document.getElementById('btn-to-battle').addEventListener('click', function () {
      IS.Sound.init();
      self._whenFieldIsHere(function () { g.startNewRun(); });
    });

    var dailyBtn = document.getElementById('btn-daily-run');
    if (dailyBtn) {
      dailyBtn.addEventListener('click', function () {
        IS.Sound.init();
        self._whenFieldIsHere(function () {
          if (g.getSavedDaily()) g.resumeSavedRun('daily');
          else g.startNewRun({ daily: true });
        });
      });
    }

    document.getElementById('btn-short-raid').addEventListener('click', function () {
      IS.Sound.init();
      if (g.getSavedRun('short')) self._whenFieldIsHere(function () { g.resumeSavedRun('short'); });
      else self.showMenuStep('short');
    });
    document.getElementById('btn-short-back').addEventListener('click', function () { self.showMenuStep('main'); });

    var ascPrev = document.getElementById('btn-asc-prev');
    if (ascPrev) {
      ascPrev.addEventListener('click', function () {
        g.selectAscension(((g.meta && g.meta.selectedAscension) || 0) - 1);
        self.renderTitleScreen();
      });
    }
    var ascNext = document.getElementById('btn-asc-next');
    if (ascNext) {
      ascNext.addEventListener('click', function () {
        g.selectAscension(((g.meta && g.meta.selectedAscension) || 0) + 1);
        self.renderTitleScreen();
      });
    }

    var vicAbyss = document.getElementById('btn-victory-abyss');
    if (vicAbyss) {
      vicAbyss.addEventListener('click', function () {
        self.chooseVictory(false);
        self.showBanner(say('Портал в Бездну открыт'), 'unique');
      });
    }
    document.getElementById('btn-victory-circle').addEventListener('click', function () {
      self.chooseVictory(true);
      self.showBanner(say('Портал в новый круг открыт. Золото с собой не взять'), 'unique');
    });
    document.getElementById('btn-victory-again').addEventListener('click', function () { self.showTitleScreen('short'); });
    var vicFinish = document.getElementById('btn-victory-finish');
    if (vicFinish) {
      vicFinish.addEventListener('click', function () {
        g.stopRun();
        g.clearSavedRun();
        self.showTitleScreen();
      });
    }

    document.getElementById('btn-contracts').addEventListener('click', function () { self.showMenuStep('contracts'); });
    document.getElementById('btn-contracts-back').addEventListener('click', function () { self.showMenuStep('main'); });
    document.getElementById('btn-contracts-next').addEventListener('click', function () { self.showMenuStep('tank'); });
    document.getElementById('btn-bestiary').addEventListener('click', function () { self.showMenuStep('bestiary'); });
    document.getElementById('btn-bestiary-back').addEventListener('click', function () { self.showMenuStep('main'); });
    document.getElementById('btn-bestiary-next').addEventListener('click', function () { self.showMenuStep('tank'); });
    window.addEventListener('keydown', function (ev) {
      if (ev.code !== 'Escape' || self.els.titleScreen.classList.contains('hidden')) return;
      if (self.menuStep !== 'main') self.showMenuStep(self.menuStep === 'difficulty' ? 'tank' : 'main');
    });
    document.getElementById('btn-resume-saved').addEventListener('click', function () {
      IS.Sound.init();
      self._whenFieldIsHere(function () { g.resumeSavedRun('big'); });
    });

    document.getElementById('btn-restart-game').addEventListener('click', function () {
      IS.Sound.init();
      self._again();
    });

    // Enter is enough for the next try. Not Space: it is the ram, and a player may still hold it
    window.addEventListener('keydown', function (ev) {
      if (ev.code !== 'Enter' && ev.code !== 'NumpadEnter') return;
      var over = self.els.gameoverScreen, on = document.activeElement;
      if (ev.repeat || over.classList.contains('hidden') || performance.now() - self.gameOverAt < 450) return;
      if (on && over.contains(on) && on !== over) return; // Enter presses the chosen button
      document.getElementById('btn-restart-game').click();
    });

    document.getElementById('btn-go-menu').addEventListener('click', function () {
      self.showTitleScreen(g.isShortRun ? 'main' : 'tank');
    });

    document.getElementById('flask-btn').addEventListener('click', function () {
      g.useFlask();
    });

    document.getElementById('btn-command').addEventListener('click', function () {
      if (self.commandOpen) self.closeModals();
      else self.openCommandCenter('gear');
    });

    document.getElementById('close-command').addEventListener('click', function () {
      self.closeModals();
    });
    document.getElementById('btn-stop-next').addEventListener('click', function () { self.leaveForge(); });

    document.getElementById('btn-build').addEventListener('click', function () {
      if (!self.isModalOpen()) g.setBuildMode(!g.buildMode);
    });

    document.getElementById('btn-forge-next').addEventListener('click', function () { self.leaveForge(); });

    document.getElementById('btn-siege').addEventListener('click', function () {
      g.triggerSiegeEarly();
    });

    this._bindSettings();
    document.getElementById('btn-pause').addEventListener('click', function () {
      self.togglePause();
    });

    document.getElementById('btn-resume-game').addEventListener('click', function () {
      IS.Sound.init();
      self.togglePause();
    });

    document.getElementById('btn-save-menu').addEventListener('click', function () {
      g.saveRun();
      g.stopRun();
      self.showTitleScreen();
    });

    // The first press asks on the button itself, any other press takes the question back
    this.els.pauseModal.addEventListener('click', function (ev) {
      var now = performance.now(), ready = self.restartAskedAt && now - self.restartAskedAt > 400;
      if (!ev.target.closest('#btn-pause-restart')) self._askRestart(false);
      else if (ready) self._again();
      else self._askRestart(true); // a double click or a held Enter is not an answer
    });

    document.getElementById('btn-crb-close').addEventListener('click', function () { self.dismissCrewRecruitShowcase(); });

    var crewOrderBtn = document.getElementById('btn-crew-order');
    if (crewOrderBtn) {
      crewOrderBtn.addEventListener('click', function () {
        g.castCrewOrder();
      });
      crewOrderBtn.addEventListener('contextmenu', function (ev) {
        ev.preventDefault();
        g.cycleCrewOrder();
      });
      crewOrderBtn.addEventListener('mouseenter', function (ev) {
        var cid = g.getActiveCrewOrderId();
        var ord = cid && IS.CREW_ORDERS && IS.CREW_ORDERS[cid];
        var def = cid && g.crewList().find(function (c) { return c.id === cid; });
        if (!ord || !def) return;
        self.els.tooltip.className = '';
        self.els.tooltip.innerHTML =
          '<div class="tooltip-box rarity-rare">' +
            '<div class="tt-name" style="color:' + ord.color + '">' + ord.name + ' · ' + def.name + '</div>' +
            '<div class="tt-type">' + IS.PadSigns.keys('[V]') + ' · ' + say('откат {n} с', { n: ord.cooldown }) + '</div>' +
            '<div class="tt-affix" style="color:#efe6d4">' + ord.desc + '</div>' +
            '<div class="tt-hint">' + (IS.Gamepad.on ? say('Держать: другой приказ') : say('ПКМ или [Shift+V]: другой приказ')) + '</div>' +
          '</div>';
        self.moveTooltip(ev);
      });
      crewOrderBtn.addEventListener('mousemove', function (ev) { self.moveTooltip(ev); });
      crewOrderBtn.addEventListener('mouseleave', function () { self.hideTooltip(); });
    }

    // Command Center tabs
    var cTabs = document.querySelectorAll('#cmd-tabs .cmd-tab, #forge-tabs .cmd-tab');
    for (var ti = 0; ti < cTabs.length; ti++) {
      cTabs[ti].addEventListener('click', function () {
        var tab = this.getAttribute('data-forge') || this.getAttribute('data-tab');
        if (self.stopOpen) self.openStop(tab);
        else self.switchCommandTab(tab);
      });
    }

    // Inventory actions
    document.getElementById('btn-salvage-junk').addEventListener('click', function () {
      g.salvageJunk();
      self._gearChanged();
    });

    document.getElementById('btn-equip-best').addEventListener('click', function () {
      var changed = self.equipAllBest();
      if (changed > 0) {
        IS.Sound.playLevelUp();
        self.addLog(say('Надето вещей: {n}', { n: changed }));
        self._gearChanged();
      } else {
        self.addLog(say('Лучшее уже надето'));
      }
    });

    var doors = { 'btn-open-cube': 'cube', 'btn-close-cube': 'gear' };
    Object.keys(doors).forEach(function (id) {
      document.getElementById(id).addEventListener('click', function () { self.switchCommandTab(doors[id]); });
    });

    document.getElementById('btn-cube-clear').addEventListener('click', function () {
      self._emptyCube();
      self.renderCommandCenter();
    });
    document.getElementById('btn-cube-recipes').addEventListener('click', function () {
      self.cubeRecipes = !self.cubeRecipes;
      self.renderCommandCenter();
    });

    document.getElementById('btn-respec-tree').addEventListener('click', function () {
      var now = performance.now();
      if (now > self.respecConfirmUntil) {
        self.respecConfirmUntil = now + 3500;
        this.textContent = say('Точно сбросить?');
        return;
      }
      if (g.player.respecTree(IS.TREE_RESET_COST)) {
        IS.Sound.playSkill('shield');
        self.tankPick = self.skillPick = self.crewPick = null;
        self.updateHud(true);
      }
      self.renderCommandCenter();
    });

    // Skill bar clicks & rich hover tooltips!
    var primarySlot = document.querySelector('.skill-slot[data-skill="primary"]');
    if (primarySlot) primarySlot.addEventListener('click', function () { g.toggleAutoFire(); });

    var dashSlot = document.querySelector('.skill-slot[data-skill="dash"]');
    if (dashSlot) {
      dashSlot.addEventListener('click', function () { g.castDash(); });
      dashSlot.addEventListener('mouseenter', function (ev) { self.showSkillTooltip('dash', say('Пробел'), ev); });
      dashSlot.addEventListener('mousemove', function (ev) { self.moveTooltip(ev); });
      dashSlot.addEventListener('mouseleave', function () { self.hideTooltip(); });
    }

    for (var si = 0; si < 4; si++) {
      (function (slotIdx) {
        var el = document.getElementById('active-slot-' + slotIdx);
        if (!el) return;
        el.addEventListener('click', function () {
          var p = g.player;
          if (!p) return;
          if (!p.isSkillSlotUnlocked(slotIdx) || !p.skillLoadout[slotIdx]) {
            self.selectedSkillSlot = p.isSkillSlotUnlocked(slotIdx) ? slotIdx : 0;
            self.openCommandCenter('skills');
            return;
          }
          g.castLoadoutSlot(slotIdx);
        });
        el.addEventListener('mouseenter', function (ev) {
          var p = g.player;
          if (!p) return;
          var sl = IS.ACTIVE_SLOTS[slotIdx];
          if (p.isSkillSlotUnlocked(slotIdx) && p.skillLoadout[slotIdx]) {
            self.showSkillTooltip(p.skillLoadout[slotIdx], sl.keyLabel + ' / ' + sl.altKey, ev);
          }
        });
        el.addEventListener('mousemove', function (ev) { self.moveTooltip(ev); });
        el.addEventListener('mouseleave', function () { self.hideTooltip(); });
      })(si);
    }

  };

  UIManager.prototype.isModalOpen = function () {
    return this.commandOpen || this.forgeOpen || this.levelUpOpen || this.riftOpen || this.trophyOpen || this.victoryOpen || this.paused;
  };

  // ==================== ONE-TIME POST-FIRST-BATTLE INTERFACE TOUR ====================
  // ==================== TITLE SCREEN & META CLASSES ====================
  UIManager.prototype.showTitleScreen = function (step) {
    this.clearCrewRecruits();
    this.closeModals();
    this.syncWindowState(); // the game loop is stopped here
    this.els.topHud.classList.add('hidden');
    this.els.bottomHud.classList.add('hidden');
    this.els.gameoverScreen.classList.add('hidden');
    this.clearBanners(); // a message of the battle would lie over the menu
    this.hideGoalCard();
    this.els.titleScreen.classList.remove('hidden');
    this.showMenuStep(step || 'main');
  };

  // The same kind of raid once more. The Raid of the Day has no limit of tries. For a short one the tank is chosen anew,
  // and until then the one that was played can still be continued
  UIManager.prototype._again = function () {
    var g = this.game;
    if (!g.isShortRun) { g.startNewRun({ daily: g.isDailyRun }); return; }
    if (g.running) g.saveRun();
    g.stopRun();
    this.showTitleScreen('short');
  };

  // Three ready tanks. They stay the same until one of them is taken
  UIManager.prototype._renderShort = function () {
    if (this.menuStep !== 'short') return;
    var self = this, g = this.game, box = document.getElementById('short-tanks');
    if (!this.shortKey) this.shortKey = Math.floor(Math.random() * 1e9);
    box.innerHTML = '';
    g.shortTanks(this.shortKey).forEach(function (tank) {
      var cls = IS.TANK_CLASSES.find(function (c) { return c.id === tank.classId; }), gun = IS.WEAPON_STYLE_LABELS[tank.style];
      var card = document.createElement('button');
      card.className = 'short-tank';
      card.setAttribute('data-class', tank.classId);
      card.innerHTML = '<span class="short-pic">' + IS.Icons.classPortrait(tank.classId, 'tank-picture') + '</span>' +
        '<span class="short-about"><b>' + cls.short + '</b><span>' + gun + '</span></span>' +
        '<img class="short-gun" src="assets/icons/item_gun_' + tank.style + '.png" alt="" draggable="false">';
      card.onclick = function () {
        IS.Sound.init();
        self._whenFieldIsHere(function () {
          self.shortKey = null;
          g.startNewRun({ short: tank });
        });
      };
      box.appendChild(card);
    });
  };

  // One question on a screen: 'main', 'short', 'home', 'tank' or 'difficulty'
  UIManager.prototype.showMenuStep = function (step) {
    var self = this;
    this.menuStep = step;
    this.viewedClass = this.game.meta.selectedClass;
    this.askedPaint = null;
    this.askedEagle = null;
    this.viewedDeal = null;
    this.foeTab = null;
    this.els.titleScreen.setAttribute('data-step', step);
    this.els.titleScreen.scrollTop = 0;
    ['main', 'short', 'home', 'contracts', 'bestiary', 'tank', 'difficulty'].forEach(function (id) {
      document.getElementById('menu-' + id).classList.toggle('hidden', id !== self.menuStep);
    });
    this.renderTitleScreen();
    // Enter goes on with the main button
    var saved = !document.getElementById('btn-resume-saved').classList.contains('hidden');
    var main = document.getElementById({ main: saved ? 'btn-resume-saved' : 'btn-start-game', home: 'btn-home-next', contracts: 'btn-contracts-next', bestiary: 'btn-bestiary-next', tank: 'btn-tank-next', difficulty: 'btn-to-battle' }[step]);
    if (step === 'short') main = document.querySelector('.short-tank');
    if (main.focus) main.focus({ preventScroll: true });
    if (step === 'main') IS.Update.moment();
  };

  UIManager.prototype.renderTitleScreen = function () {
    var g = this.game, meta = g.meta, started = meta.runsDone > 0;
    if (!this.viewedClass) this.viewedClass = meta.selectedClass;

    // Step 1. Before the first finished run there is nothing to choose from
    var saved = g.getSavedRun('big'), savedDaily = g.getSavedDaily();
    var resumable = !!(saved && saved.player);
    var byId = function (id) { return document.getElementById(id); };
    // A row of the menu: its word and one quiet line, which goes away when there is nothing to say
    var row = function (id, word, note) {
      byId(id).querySelector('b').textContent = word;
      byId(id).querySelector('small').textContent = note || '';
    };
    var resumeBtn = byId('btn-resume-saved'), startBtn = byId('btn-start-game');
    resumeBtn.classList.toggle('hidden', !resumable);
    if (resumable) {
      var tank = IS.TANK_CLASSES.find(function (c) { return c.id === saved.player.classId; });
      row('btn-resume-saved', say('Продолжить'), (saved.isDailyRun ? say('Рейд дня') + ' · ' : '') + g.floorLabel(saved.floor, saved.circle || 1) + (tank && !saved.isDailyRun ? ' · ' + tank.short : ''));
      resumeBtn.title = saved.isDailyRun ? say('Рейд дня') : say('Сложность: {name}', { name: g.difficultyLabel(saved.runDifficulty, saved.activeAscension || 0) });
    }
    var first = !started && !resumable;
    row('btn-start-game', first ? say('В бой') : say('Новый рейд'), meta.bestFloor > 0 ? say('Рекорд: этаж {n}', { n: meta.bestFloor }) : first ? say('Берегите Орла') : '');
    startBtn.querySelector('img').src = 'assets/icons/' + (first ? 'crest' : 'item_gun_twin') + '.png';
    startBtn.classList.toggle('primary-btn', !resumable);
    this.els.titleScreen.setAttribute('data-first', String(!started));
    ['menu-more', 'group-raid', 'btn-daily-run', 'menu-glory'].forEach(function (id) { byId(id).classList.toggle('hidden', !started); });
    byId('btn-home').classList.toggle('hidden', !(started && IS.Lessons.homeOpen(meta)));
    ['btn-home-next', 'btn-contracts-next', 'btn-bestiary-next', 'btn-settings-next'].forEach(function (id) {
      byId(id).textContent = resumable ? say('Новый рейд') : say('В бой');
    });
    byId('meta-glory-val').textContent = meta.glory;

    var savedShort = g.getSavedRun('short'), short = g.shortOpen() || !!savedShort;
    row('btn-short-raid', say('Короткий рейд'), savedShort ? say('Продолжить, этаж {n}', { n: g.shownFloor(savedShort.floor, true) }) : say('Три этажа'));
    byId('btn-short-raid').classList.toggle('hidden', !short);
    this.els.titleScreen.setAttribute('data-short', String(short));

    var dSeed = IS.RNG.getDailySeed();
    var dClsId = g.getDailyClassId('DAILY-' + dSeed);
    var dCls = IS.TANK_CLASSES.find(function (c) { return c.id === dClsId; }) || IS.TANK_CLASSES[0];
    var dBest = meta.dailyBest && meta.dailyBest[dSeed];
    var tried = !dBest ? '' : dBest.score ? say('Рекорд: {n}', { n: dBest.score }) : dBest > 0 ? say('Рекорд: этаж {n}', { n: dBest }) : '';
    row('btn-daily-run', say('Рейд дня'), savedDaily ? say('Продолжить, этаж {n}', { n: savedDaily.floor }) : tried || new Date().toLocaleDateString(IS.LANG, { day: 'numeric', month: 'long' }));
    byId('daily-new').classList.toggle('hidden', !!(tried || savedDaily));
    byId('btn-daily-run').title = dCls.name + '. ' + say('Равные условия для всех: одна карта, «Обычная» сложность, без сейфа и улучшений базы');

    var deals = IS.CONTRACTS.filter(function (c) { return IS.Contracts.isDone(g, c); }).length;
    row('btn-contracts', say('Контракты'), outOf(deals, IS.CONTRACTS.length));
    var left = IS.BASE_UPGRADES.map(function (u) { return u.gloryCost[meta.baseUpgrades[u.id] || 0]; }).filter(function (price, i) { return (meta.baseUpgrades[IS.BASE_UPGRADES[i].id] || 0) < IS.BASE_UPGRADES[i].maxLevel; });
    row('btn-home', say('База'), !left.length ? say('Всё построено') : Math.min.apply(null, left) <= meta.glory ? say('Хватает на улучшение') : '');
    var foes = [].concat.apply([], IS.Bestiary.groups().map(function (q) { return q.ids; }));
    row('btn-bestiary', say('Бестиарий'), outOf(foes.filter(function (id) { return meta.met[id]; }).length, foes.length));

    this._renderShort();
    this._renderHome();
    this._renderContracts(IS.Contracts.waiting(g));
    this._renderBestiary();
    this._renderMenuTank();
    this._renderKitRow();
    this._renderPaintRow();
    this._renderMenuDifficulty();
    document.getElementById('menu-warning').classList.toggle('hidden', !resumable);
  };

  // Step 2: one tank in full, all four as small pictures. A closed one can be looked at,
  // and Glory is spent only by the button that names the price.
  UIManager.prototype._renderMenuTank = function () {
    var self = this, meta = this.game.meta, viewed = this.viewedClass;
    var cls = IS.TANK_CLASSES.find(function (c) { return c.id === viewed; });
    var owned = function (id) { return meta.unlockedClasses.indexOf(id) !== -1; };
    // With a paint, also a closed one that is looked at, the tank stands here as it is in the fight
    document.getElementById('tank-stage').innerHTML = meta.paint || this.askedPaint ? '<canvas class="tank-picture" width="900" height="900"></canvas>' : IS.Icons.classPortrait(cls.id, 'tank-picture');
    document.getElementById('tank-head').innerHTML =
      '<div class="tank-name">' + cls.name + '</div>' +
      '<div class="tank-role">' + cls.role + '</div>';
    // Only the cannons that can be found already
    document.getElementById('tank-guns').innerHTML = cls.nativeStyles.filter(function (st) {
      return st === cls.weaponStyle || meta.unlockedWeapons.indexOf(st) !== -1;
    }).map(function (st) {
      return '<span title="' + IS.WEAPON_STYLE_LABELS[st] + '"><img src="assets/sprites/gun_' + st + '.png" alt="' + IS.WEAPON_STYLE_LABELS[st] + '"></span>';
    }).join('');
    var next = document.getElementById('btn-tank-next');
    next.innerHTML = owned(cls.id) ? say('Далее') : say('Открыть', null, 'новый танк') + '<small>' + say('{n} Славы', { n: cls.cost }) + '</small>';
    next.disabled = !owned(cls.id) && meta.glory < cls.cost;

    var grid = document.getElementById('class-grid');
    grid.innerHTML = '';
    IS.TANK_CLASSES.forEach(function (c) {
      var card = document.createElement('button');
      card.className = 'class-card' + (c.id === viewed ? ' selected' : '') + (owned(c.id) ? '' : ' locked');
      card.setAttribute('data-class', c.id);
      card.setAttribute('aria-pressed', c.id === viewed ? 'true' : 'false');
      card.innerHTML = IS.Icons.classPortrait(c.id, 'class-portrait') +
        '<span class="cc-name">' + c.short + (owned(c.id) ? '' : '<small>' + IS.Icons.sign('ui_glory') + c.cost + '</small>') + '</span>';
      card.onclick = function () {
        IS.Sound.init();
        self.viewedClass = c.id;
        self.askedPaint = null;
        if (owned(c.id)) self.game.selectOrUnlockClass(c.id);
        self.renderTitleScreen();
      };
      grid.appendChild(card);
    });
  };

  // Step 3: three open from the start, then the ladder won step by step
  UIManager.prototype._renderMenuDifficulty = function () {
    var self = this, g = this.game, meta = g.meta;
    var maxAsc = meta.maxAscensionUnlocked || 0;
    var curDiff = meta.selectedDifficulty || 'normal';
    var curLevel = g.getSelectedLevel();
    var row = document.getElementById('diff-row');
    row.innerHTML = '';
    IS.DIFFICULTIES.forEach(function (d) {
      var ladder = d.id === 'ascension', locked = ladder && maxAsc < 1;
      var btn = document.createElement('button');
      btn.className = 'diff-btn' + (d.id === curDiff ? ' selected' : '') + (locked ? ' locked' : '');
      btn.setAttribute('data-diff', d.id);
      btn.setAttribute('aria-pressed', d.id === curDiff ? 'true' : 'false');
      btn.innerHTML = '<div class="diff-art">' + (ladder ? IS.Icons.boss('iron_lord') : '<canvas width="680" height="680"></canvas>') + '</div>' +
        '<div class="diff-text"><b>' + d.name + '</b><span>' + (ladder && !locked ? say('Каждая ступень труднее') : d.desc) + '</span></div>';
      if (d.id === curDiff) document.getElementById('diff-show').innerHTML = IS.Icons.boss(d.boss);
      btn.disabled = locked;
      btn.onclick = function () {
        g.selectDifficulty(d.id);
        self.renderTitleScreen();
      };
      row.appendChild(btn);
    });
    var draw = function () {
      row.querySelectorAll('canvas').forEach(function (cv, i) {
        var ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.save();
        ctx.translate(340, 340);
        ctx.scale(11.9, 11.9);
        g.renderer.drawEnemyPortrait(ctx, IS.DIFFICULTIES[i].foe, false, false, true);
        ctx.restore();
      });
    };
    this._drawAsLoaded('difficulty', draw);
    if (this.menuStep === 'difficulty') IS.DIFFICULTIES.forEach(function (d) {
      if (d.foe) IS.Sprites.whenLarge(['foe_' + d.foe + '_hull', 'foe_' + d.foe + '_gun'], function () { if (self.menuStep === 'difficulty') draw(); });
    });
    var onLadder = curDiff === 'ascension';
    var step = IS.ASCENSION_LEVELS[Math.max(0, curLevel)] || IS.ASCENSION_LEVELS[0];
    document.getElementById('asc-ctrl').classList.toggle('hidden', !onLadder);
    document.getElementById('asc-label').textContent = say('Ступень {name}', { name: step.name });
    document.getElementById('btn-asc-prev').disabled = curLevel <= 1;
    document.getElementById('btn-asc-next').disabled = curLevel >= maxAsc;
    document.getElementById('asc-desc').textContent = onLadder ? step.desc : '';
  };

  function outOf(n, all) { return say('{n} из {all}', { n: n, all: all }); }
  function glorySign() { return '<img src="assets/icons/ui_glory.png" alt="' + say('Слава') + '">'; }
  function kitWords(kit) { return say('{a} и {b}', { a: IS.WEAPON_STYLE_LABELS[kit.style], b: IS.SKILLS[kit.skill].short }); }
  function coat(paint) { return paint ? say('Окраска «{name}»', { name: paint.name }) : say('Своя окраска'); }

  // ==================== CONTRACTS ====================
  // The starts of the chosen tank as pictures: a cannon and a skill. The line over them names the chosen one.
  // All but the usual one are opened by contracts
  UIManager.prototype._renderKitRow = function () {
    var self = this, g = this.game, id = this.viewedClass, row = document.getElementById('kit-row');
    var kits = g.meta.unlockedClasses.indexOf(id) !== -1 ? IS.Contracts.kitsOf(g.meta, id) : [], open = kits.length > 0;
    document.getElementById('kit-block').classList.toggle('hidden', !open);
    document.getElementById('guns-block').classList.toggle('hidden', open);
    row.innerHTML = '';
    if (!open) return;
    var cls = IS.TANK_CLASSES.find(function (c) { return c.id === id; }), own = IS.Contracts.kitOf(g.meta, id);
    [{ id: '', name: say('Обычный набор'), style: cls.weaponStyle, skill: cls.starterSkill }].concat(kits).forEach(function (o) {
      var btn = document.createElement('button'), chosen = own ? own.id === o.id : !o.id;
      var words = kitWords(o);
      if (chosen) document.getElementById('kit-note').textContent = say('Начать рейд: {what}', { what: words });
      btn.className = 'kit-btn' + (chosen ? ' selected' : '');
      btn.setAttribute('aria-pressed', chosen ? 'true' : 'false');
      btn.title = o.id ? say('Набор «{name}»', { name: o.name }) : o.name;
      btn.setAttribute('aria-label', words);
      btn.innerHTML = '<img src="assets/icons/item_gun_' + o.style + '.png" alt="" draggable="false">' + IS.Icons.skillPicture(o.skill, 'kit-skill');
      btn.onclick = function () {
        g.meta.kits[id] = o.id;
        g.saveMeta();
        self.renderTitleScreen();
      };
      row.appendChild(btn);
    });
  };

  // What a contract opens. A paint is the tank itself in that paint
  function dealPicture(c) {
    var r = c.reward;
    if (r.trophy) return IS.Icons.trophy(r.trophy, 'deal-pic');
    if (r.kit) return '<img class="deal-pic gun" src="assets/icons/item_gun_' + IS.kit(r.kit).style + '.png" alt="" draggable="false">';
    if (r.eagle) return '<canvas class="deal-pic" width="400" height="400" data-eagle="' + r.eagle + '"></canvas>';
    return '<canvas class="deal-pic" width="400" height="400" data-paint="' + r.paint + '"></canvas>';
  }

  // The tank of the game in a paint, large
  UIManager.prototype._drawTankOnStage = function (cv, tank, paint) {
    var ctx = cv.getContext('2d'), z = cv.width / 68;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.save();
    ctx.translate(cv.width * 0.45, cv.height * 0.52); // the longest barrel fits
    ctx.scale(z, z);
    tank.paint = paint;
    this.game.renderer.drawPlayerChassis(ctx, tank, 0, 'stage');
    ctx.restore();
  };

  // The Eagle in one of his metals; '' is his own
  function drawEagle(cv, metal) {
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.save();
    ctx.translate(cv.width / 2, cv.height / 2);
    IS.Sprites.draw(ctx, 'eagle', { fit: cv.width * 0.86, large: true, paint: IS.eagle(metal) });
    ctx.restore();
  }

  UIManager.prototype._drawPaints = function (boxId, tank) {
    var g = this.game;
    document.querySelectorAll('#' + boxId + ' canvas').forEach(function (cv) {
      var ctx = cv.getContext('2d');
      if (cv.hasAttribute('data-eagle')) return drawEagle(cv, cv.getAttribute('data-eagle'));
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.save();
      ctx.translate(200, 208);
      ctx.scale(6.6, 6.6);
      tank.paint = cv.getAttribute('data-paint');
      g.renderer.drawPlayerChassis(ctx, tank, 0, true);
      ctx.restore();
    });
  };

  // A tab for each kind of a reward
  var DEAL_TABS = [
    { id: 'trophy', name: say('Трофеи'), has: function (r) { return r.trophy; } },
    { id: 'kit', name: say('Наборы'), has: function (r) { return r.kit; } },
    { id: 'look', name: say('Окраски'), has: function (r) { return r.paint || r.eagle; } }
  ];

  // The rewards of a tab as pictures and the chosen contract in words. A secret contract keeps a lock until it is done.
  UIManager.prototype._renderContracts = function (run) {
    var self = this, g = this.game, C = IS.Contracts;
    var grid = document.getElementById('deal-grid'), box = document.getElementById('deal-card'), tabs = document.getElementById('deal-tabs');
    grid.innerHTML = tabs.innerHTML = '';
    if (this.menuStep !== 'contracts') return;
    var tank = new IS.PlayerTank(0, 0, g.meta.selectedClass);
    var secret = function (c) { return !!c.hint && !C.isDone(g, c); };
    var state = function (c) { return C.isDone(g, c) ? ' done' : secret(c) ? ' secret' : ''; };
    var words = function (c) { return secret(c) ? '«' + c.hint + '»' : c.text; };
    var picture = function (c) { return secret(c) ? IS.Icons.img('ui_lock', 'deal-pic lock') : dealPicture(c); };
    var bar = function (c) {
      return '<div class="deal-bar"><i style="width:' + Math.round(C.progress(g, c, run) / c.n * 100) + '%"></i></div>';
    };
    var draw = function () { self._drawPaints('menu-contracts', tank); };
    var show = function (c) {
      var r = c.reward, done = C.isDone(g, c), kit = r.kit && IS.kit(r.kit);
      var more = secret(c) ? '' : kit ? kitWords(kit) : r.trophy ? IS.trophy(r.trophy).good : '';
      self.viewedDeal = c.id;
      box.className = 'deal-card' + state(c);
      box.innerHTML = picture(c) + '<div class="deal-text"><b' + (c.more ? ' title="' + c.more + '"' : '') + '>' + words(c) + '</b>' +
        (c.n > 1 && !done && !secret(c) ? '<div class="deal-progress">' + bar(c) + '<span>' + outOf(C.progress(g, c, run), c.n) + '</span></div>' : '') +
        '<em>' + dealGives(c, done) + '</em>' + (more ? '<span>' + more + '</span>' : '') + '</div>';
      grid.querySelectorAll('.deal-btn').forEach(function (b) {
        var on = b.getAttribute('data-deal') === c.id;
        b.classList.toggle('selected', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      self._drawAsLoaded('contracts', draw);
    };
    var near = C.closest(g, run, IS.CONTRACTS.length), chosen = C.find(this.viewedDeal) || near[0] || IS.CONTRACTS[0];
    var tab = DEAL_TABS.find(function (t) { return t.has(chosen.reward); });
    var mine = function (t) { return function (c) { return t.has(c.reward); }; };
    DEAL_TABS.forEach(function (t) {
      var btn = document.createElement('button');
      btn.className = 'foe-tab' + (t === tab ? ' selected' : '');
      btn.setAttribute('data-deals', t.id);
      btn.setAttribute('aria-pressed', t === tab ? 'true' : 'false');
      btn.textContent = t.name;
      btn.onclick = function () {
        self.viewedDeal = (near.find(mine(t)) || IS.CONTRACTS.find(mine(t))).id;
        self._renderContracts(run);
        document.querySelector('[data-deals="' + t.id + '"]').focus({ preventScroll: true });
      };
      tabs.appendChild(btn);
    });
    if (tab.id === 'look') IS.Sprites.whenLarge(['eagle'], function () { if (grid.offsetParent) draw(); });
    IS.CONTRACTS.filter(mine(tab)).sort(function (a, b) { return !!a.reward.eagle - !!b.reward.eagle; }).forEach(function (c) { // the Eagles after the tanks
      var btn = document.createElement('button');
      btn.className = 'deal-btn' + state(c);
      btn.setAttribute('data-deal', c.id);
      btn.setAttribute('aria-label', words(c));
      btn.innerHTML = picture(c) + (!C.isDone(g, c) && !secret(c) && C.progress(g, c, run) > 0 ? bar(c) : '');
      btn.onclick = function () { show(c); };
      grid.appendChild(btn);
    });
    document.getElementById('deal-count').textContent = outOf(IS.CONTRACTS.filter(function (c) { return C.isDone(g, c); }).length, IS.CONTRACTS.length);
    show(chosen);
  };

  // Draws the canvases of a menu step. Their pictures may still be on their way, so it draws again as they come.
  UIManager.prototype._drawAsLoaded = function (step, draw) {
    var self = this, seen = IS.Sprites.loadedCount(), tries = 12;
    var open = typeof step === 'function' ? step : function () { return self.menuStep === step; };
    if (!open()) return;
    draw();
    clearInterval(this.drawTimer);
    this.drawTimer = setInterval(function () {
      if (--tries < 0 || !open()) return clearInterval(self.drawTimer);
      if (IS.Sprites.loadedCount() !== seen) { seen = IS.Sprites.loadedCount(); draw(); }
    }, 200);
  };

  // The paint is worn by any tank. A closed one is only looked at: its contract or its price is named,
  // and the second press buys it.
  UIManager.prototype._renderPaintRow = function () {
    var self = this, g = this.game, meta = g.meta, asked = IS.paint(this.askedPaint);
    var row = document.getElementById('paint-row'), scrolled = row.scrollLeft;
    row.innerHTML = '';
    if (this.menuStep !== 'tank') return;
    var tank = new IS.PlayerTank(0, 0, this.viewedClass), samples = [];
    var stage = document.querySelector('#tank-stage canvas');
    var draw = function () {
      if (stage) self._drawTankOnStage(stage, tank, asked ? asked.id : meta.paint);
      samples.forEach(function (cv) {
        var ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.save();
        ctx.translate(44, 44);
        ctx.scale(1.5, 1.5);
        tank.paint = cv.parentNode.getAttribute('data-paint');
        g.renderer.drawPlayerChassis(ctx, tank, 0, true);
        ctx.restore();
      });
    };
    [{ id: '', name: say('Своя') }].concat(IS.PAINTS).forEach(function (paint) {
      var open = !paint.id || IS.Contracts.hasPaint(meta, paint.id), chosen = meta.paint === paint.id;
      var btn = document.createElement('button');
      btn.className = 'paint-btn' + (chosen ? ' selected' : '') + (open ? '' : ' locked') + (asked === paint ? ' asked' : '');
      btn.setAttribute('data-paint', paint.id);
      btn.setAttribute('aria-pressed', chosen ? 'true' : 'false');
      btn.setAttribute('aria-label', coat(paint.id && paint));
      btn.title = paint.name;
      var cv = document.createElement('canvas');
      cv.width = cv.height = 88;
      btn.appendChild(cv);
      samples.push(cv);
      btn.onclick = function () {
        var buys = !open && paint.cost && meta.glory >= paint.cost;
        if (buys && self.askedPaint !== paint.id) {
          self.askedPaint = paint.id;
          self.paintAskedAt = performance.now();
        } else if (buys && performance.now() - self.paintAskedAt < 400) {
          return; // a double click is not a yes
        } else {
          var ok = IS.Contracts.choosePaint(g, paint.id);
          if (ok && !open) IS.Sound.playGold();
          self.askedPaint = ok ? null : paint.id;
        }
        self.renderTitleScreen();
      };
      row.appendChild(btn);
    });

    this._drawAsLoaded('tank', draw);
    if (stage) IS.Sprites.whenLarge(g.renderer.wornParts(tank), function () { if (stage.isConnected) draw(); }); // not for a tank that is left already
    row.scrollLeft = scrolled; // a small phone scrolls the row
    var mark = row.querySelector('.asked') || row.querySelector('.selected'), at = mark.offsetLeft - row.offsetLeft;
    if (at < row.scrollLeft || at + mark.offsetWidth > row.scrollLeft + row.clientWidth - 28) row.scrollLeft = at - (row.clientWidth - mark.offsetWidth) / 2;

    var worn = IS.paint(meta.paint), text = coat(worn);
    if (asked) {
      var by = IS.CONTRACTS.find(function (c) { return c.reward.paint === asked.id; });
      text = by ? say('Контракт: {what}', { what: by.hint ? '«' + by.hint + '»' : by.text })
        : meta.glory < asked.cost ? say('«{name}»: {n} Славы, у вас {have}', { name: asked.name, n: asked.cost, have: meta.glory })
        : say('«{name}»: {n} Славы. Нажмите ещё раз, чтобы купить', { name: asked.name, n: asked.cost });
    }
    document.getElementById('paint-note').textContent = text;
  };

  // ==================== BESTIARY ====================
  // A tab, its enemies as pictures and the chosen one in words. Who has not been met is a dark shape;
  // an elite is a common tank with the part of its main property.
  UIManager.prototype._renderBestiary = function () {
    var self = this, g = this.game, met = g.meta.met;
    var tabs = document.getElementById('foe-tabs'), grid = document.getElementById('foe-grid'), box = document.getElementById('foe-card');
    tabs.innerHTML = grid.innerHTML = box.innerHTML = '';
    if (this.menuStep !== 'bestiary') return;
    var known = function (id) { return !!met[id]; };
    var all = IS.Bestiary.groups(), open = all.filter(function (q) { return q.ids.some(known); });
    var group = all.find(function (q) { return q.id === self.foeTab; }) || open[0] || all[0];
    var picture = '<canvas class="deal-pic" width="400" height="400"></canvas>';
    var portrait = function (cv, id) {
      var big = cv.width > 400, ctx = cv.getContext('2d'), zoom = group.boss ? 5.4 : group.elite ? 5.8 : 7.4;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.save();
      ctx.scale(cv.width / 400, cv.width / 400);
      ctx.translate(200, 200);
      ctx.scale(zoom, zoom);
      g.renderer.drawEnemyPortrait(ctx, group.elite ? 'soldier' : id, group.boss, group.elite && id.slice(6), big);
      ctx.restore();
    };
    var draw = function () {
      document.querySelectorAll('#menu-bestiary canvas').forEach(function (cv) {
        portrait(cv, cv.parentNode.getAttribute('data-foe'));
      });
    };
    var show = function (id) {
      var entry = IS.Bestiary.entry(id);
      box.setAttribute('data-foe', id);
      box.innerHTML = picture.replace(/400/g, '800') + '<div class="deal-text"><b>' + entry.name + '</b><span>' + entry.text + '</span></div>';
      grid.querySelectorAll('.deal-btn').forEach(function (b) {
        var on = b.getAttribute('data-foe') === id;
        b.classList.toggle('selected', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      self._drawAsLoaded('bestiary', draw);
      var art = (group.boss ? 'boss_' : 'foe_') + (group.elite ? 'soldier' : id);
      IS.Sprites.whenLarge([art + '_hull', art + '_gun', art + '_top', id], function () {
        if (self.menuStep === 'bestiary' && box.getAttribute('data-foe') === id) draw();
      });
    };

    if (open.length > 1) open.forEach(function (q) {
      var tab = document.createElement('button');
      tab.className = 'foe-tab' + (q === group ? ' selected' : '');
      tab.setAttribute('data-tab', q.id);
      tab.setAttribute('aria-pressed', q === group ? 'true' : 'false');
      tab.textContent = q.name;
      tab.onclick = function () {
        self.foeTab = q.id;
        self._renderBestiary();
        document.querySelector('[data-tab="' + q.id + '"]').focus({ preventScroll: true });
      };
      tabs.appendChild(tab);
    });
    grid.className = 'deal-grid foe-grid ' + group.id;
    group.ids.forEach(function (id) {
      var btn = document.createElement('button'), name = IS.Bestiary.entry(id).name;
      btn.className = 'deal-btn foe-btn';
      btn.setAttribute('data-foe', id);
      btn.setAttribute('aria-label', known(id) ? name : say('Ещё не встречен'));
      btn.disabled = !known(id);
      btn.innerHTML = picture;
      btn.onclick = function () { show(id); };
      grid.appendChild(btn);
    });
    var first = group.ids.find(known);
    if (first) return show(first);
    box.innerHTML = '<div class="deal-text"><span>' + say('Здесь появятся враги, которых вы встретите') + '</span></div>';
    this._drawAsLoaded('bestiary', draw);
  };

  // ==================== SETTINGS: ONE WINDOW FOR THE MENU AND THE PAUSE ====================
  var SPEAKER = 'M3 9v6h4l5 5V4L7 9z';
  var SPEAKER_ON = SPEAKER + 'M14 8a5 5 0 0 1 0 8M16.5 5a9 9 0 0 1 0 14', SPEAKER_OFF = SPEAKER + 'M15.5 9l6 6M21.5 9l-6 6';
  var LANG_NOTE = 'iron_sanctuary_lang_note'; // of this tab: the page was loaded again by the settings
  var FULL_ON = 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', FULL_OFF = 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5';
  UIManager.prototype._bindSettings = function () {
    var self = this, g = this.game;
    var byId = function (id) { return document.getElementById(id); };
    ['btn-settings', 'btn-pause-settings'].forEach(function (id) {
      byId(id).addEventListener('click', function () { self.openSettings(byId(id)); });
    });
    byId('btn-settings-close').addEventListener('click', function () { self.closeSettings(); IS.Update.moment(); });
    byId('btn-settings-next').addEventListener('click', function () { // goes on with what the settings were opened from
      self.closeSettings();
      if (self.paused) self.togglePause();
      else byId('btn-start-game').click();
    });
    document.querySelectorAll('#lang-pick button').forEach(function (el) {
      el.addEventListener('click', function () { self.pickLang(el.lang); });
    });
    byId('set-volume').addEventListener('input', function () { IS.Sound.init(); IS.Sound.setVolume(this.value / 10); self.syncSettings(); });
    byId('set-volume').addEventListener('change', function () { IS.Sound.playGold(); }); // to hear the new volume
    byId('set-music').addEventListener('input', function () { IS.Sound.init(); IS.Sound.setVolume(this.value / 10, true); self.syncSettings(); });
    byId('btn-mute').addEventListener('click', function () { IS.Sound.init(); IS.Sound.toggleMute(); self.syncSettings(); });
    byId('btn-mute-music').addEventListener('click', function () { IS.Sound.init(); IS.Sound.toggleMusicMute(); self.syncSettings(); });
    byId('set-autofire').addEventListener('click', function () { g.setAutoFire(!g.autoFire); self.syncSettings(); });
    [['set-equip', 'manualEquip'], ['set-shake', 'noShake']].forEach(function (s) {
      byId(s[0]).addEventListener('click', function () { g.meta[s[1]] = !g.meta[s[1]]; g.saveMeta(); self.syncSettings(); });
    });
    var turnFull = function () {
      var change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
      if (change && change.catch) change.catch(function () {}); // the browser may refuse; the switch then stays as it was
    };
    ['set-fullscreen', 'btn-full', 'btn-pause-full'].forEach(function (id) { byId(id).addEventListener('click', turnFull); });
    byId('set-home-screen').addEventListener('click', function () { self.showHomeWay(true); });
    byId('btn-turn-full').addEventListener('click', function () { self.fullFromTurn(); });
    this.noTurn = !(window.screen && screen.orientation && screen.orientation.lock);
    this.syncTurn();
    byId('btn-home-way-close').addEventListener('click', function () { self.showHomeWay(false); });
    document.addEventListener('fullscreenchange', function () { self.syncSettings(); });
    this._syncFull();
    // The window lies over the pause: while it is open, the keys do not reach the game
    window.addEventListener('keydown', function (ev) {
      if (byId('settings-screen').classList.contains('hidden')) return;
      ev.stopPropagation();
      if (ev.code === 'Escape' && !byId('home-way').classList.contains('hidden')) self.showHomeWay(false);
      else if (ev.code === 'Escape') { self.closeSettings(); IS.Update.moment(); }
      else if (ev.code === 'KeyM') IS.Sound.toggleMute();
      else if (ev.code === 'KeyN') IS.Sound.toggleMusicMute();
      else if (ev.code === 'KeyT') g.setAutoFire(!g.autoFire);
      else return;
      self.syncSettings();
    }, true);
  };

  UIManager.prototype.openSettings = function (from) {
    this.settingsFrom = from;
    if (this.paused) document.getElementById('btn-settings-next').textContent = say('Продолжить');
    this.syncSettings();
    var el = document.getElementById('settings-screen');
    el.classList.remove('hidden');
    document.getElementById('btn-settings-close').focus({ preventScroll: true });
  };

  // The tables of the game are written in one language when they load, so another one loads the page again
  UIManager.prototype.pickLang = function (lang) {
    if (lang === IS.LANG || !IS.keepLang(lang)) return;
    this.game.saveMeta();
    try { sessionStorage.setItem(LANG_NOTE, '1'); } catch (e) {} // without it the page opens on the menu
    location.reload();
  };

  // Back in the settings, on the language that was pressed
  UIManager.prototype._afterLang = function () {
    try {
      if (!sessionStorage.getItem(LANG_NOTE)) return;
      sessionStorage.removeItem(LANG_NOTE);
    } catch (e) { return; }
    if (this.game.running) return;
    this.openSettings(document.getElementById('btn-settings'));
    document.querySelector('#lang-pick [lang="' + IS.LANG + '"]').focus({ preventScroll: true });
  };

  UIManager.prototype.closeSettings = function () {
    document.getElementById('settings-screen').classList.add('hidden');
    this.settingsFrom.focus({ preventScroll: true });
  };

  // The steps to the full screen on an iPhone take the place of the settings
  UIManager.prototype.showHomeWay = function (on) {
    var way = document.getElementById('home-way');
    way.classList.toggle('hidden', !on);
    if (on) IS.HomeScreen.leave(this.game).then(function (moved) {
      document.getElementById('home-way-progress').textContent = moved === 'run' ? say('Рейд и прогресс перейдут') : moved ? say('Прогресс перейдёт туда') : say('Прогресс там начнётся заново');
    });
    way.previousElementSibling.classList.toggle('hidden', on);
    if (!on && this.wayFromTurn) { // back to the request to turn the phone, or to the fight when it is turned
      this.wayFromTurn = false;
      document.getElementById('settings-screen').classList.add('hidden');
      if (this.paused) this.togglePause();
      return;
    }
    document.getElementById(on ? 'btn-home-way-close' : 'set-home-screen').focus({ preventScroll: true });
  };

  // The button under the request to turn the phone. An iPhone gets the steps, the fight is on pause meanwhile
  UIManager.prototype.fullFromTurn = function () {
    var self = this;
    if (!document.fullscreenEnabled) {
      this.wayFromTurn = true;
      document.getElementById('settings-screen').classList.remove('hidden');
      if (!this.paused) this.togglePause();
      this.showHomeWay(true);
      return;
    }
    Promise.resolve(document.fullscreenElement || document.documentElement.requestFullscreen()).then(function () {
      if (!self.noTurn) return screen.orientation.lock('landscape');
    }).catch(function () { if (document.fullscreenElement) self.noTurn = true; }) // refused: the player turns the phone
      .then(function () { self.syncTurn(); });
  };

  UIManager.prototype.syncTurn = function () {
    var can = !IS.Install.full && (document.fullscreenEnabled ? !document.fullscreenElement || !this.noTurn : navigator.standalone === false);
    document.getElementById('btn-turn-full').classList.toggle('hidden', !can);
  };

  UIManager.prototype.syncSettings = function () {
    var flip = function (id, on) {
      document.getElementById(id).setAttribute('aria-checked', String(on));
    };
    var slide = function (id, value) {
      var el = document.getElementById(id);
      el.value = value;
      el.style.setProperty('--at', value * 10 + '%');
    };
    slide('set-volume', IS.Sound.muted ? 0 : Math.round(IS.Sound.volume * 10));
    slide('set-music', IS.Sound.musicMuted ? 0 : Math.round(IS.Sound.musicVolume * 10));
    var mute = function (id, off, words, key) {
      var el = document.getElementById(id);
      el.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="' + (off ? SPEAKER_OFF : SPEAKER_ON) + '"/></svg>';
      el.classList.toggle('off', off);
      el.title = words + ' [' + key + ']';
      el.setAttribute('aria-label', el.title);
    };
    mute('btn-mute', IS.Sound.muted, IS.Sound.muted ? say('Включить весь звук') : say('Выключить весь звук'), 'M');
    mute('btn-mute-music', IS.Sound.musicMuted, IS.Sound.musicMuted ? say('Включить музыку') : say('Выключить музыку'), 'N');
    document.querySelectorAll('#lang-pick button').forEach(function (el) {
      el.classList.toggle('selected', el.lang === IS.LANG);
      el.setAttribute('aria-checked', String(el.lang === IS.LANG));
    });
    // A new language loads the page again: not in a fight
    document.getElementById('lang-pick').classList.toggle('hidden', this.game.running || !IS.canPickLang);
    flip('set-autofire', this.game.autoFire);
    flip('set-equip', !this.game.meta.manualEquip);
    flip('set-shake', !this.game.meta.noShake);
    flip('set-fullscreen', !!document.fullscreenElement);
    this.syncTurn();
    document.getElementById('set-fullscreen').classList.toggle('hidden', !document.fullscreenEnabled || IS.Install.full);
    // An iPhone gives the full screen only to videos: the row opens the way over the home screen
    document.getElementById('set-home-screen').classList.toggle('hidden', !!document.fullscreenEnabled || navigator.standalone !== false);
    this._syncFull();
  };

  // The same switch as a button in the corner of the menu and of the pause. No button on an iPhone, which cannot do it,
  // and in the installed game, which has no bars
  UIManager.prototype._syncFull = function () {
    var full = !!document.fullscreenElement;
    ['btn-full', 'btn-pause-full'].forEach(function (id) {
      var el = document.getElementById(id);
      el.classList.toggle('hidden', !document.fullscreenEnabled || IS.Install.full);
      el.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28"><path d="' + (full ? FULL_OFF : FULL_ON) + '"/></svg>';
      el.title = full ? say('Выйти из полного экрана') : say('Полный экран');
      el.setAttribute('aria-label', el.title);
    });
  };

  UIManager.prototype.showGameHud = function () {
    this.els.titleScreen.classList.add('hidden');
    this.els.gameoverScreen.classList.add('hidden');
    this.els.topHud.classList.remove('hidden');
    this.els.bottomHud.classList.remove('hidden');
  };

  UIManager.prototype.chooseVictory = function (newCircle) {
    this.closeModals();
    this.game.chooseAfterVictory(newCircle);
    this.openLevelUpModal(); // the boss may have given a level
  };

  UIManager.prototype.openVictoryModal = function (stats) {
    this.closeModals();
    this.victoryOpen = true;
    if (!this.els.victoryModal) return;
    this.els.victoryModal.classList.remove('hidden');
    if (stats.short) { // it is over: nothing is left to go on with
      this.game.stopRun();
      this.game.clearSavedRun();
    }
    this.hideGoalCard(); // it would cover the heading
    this.clearBanners();
    document.getElementById('vic-subtitle').textContent = stats.short ? say('Короткий рейд пройден') : (stats.isDaily ? say('Рейд дня') + ' · ' : '') +
      (stats.circle > 1 ? say('Круг {n}', { n: stats.circle }) + ' · ' : '') + say('Все {n} этажей пройдены', { n: stats.floor });
    // One red button: the new circle, or the Abyss when no circle is open
    var circle = document.getElementById('btn-victory-circle'), abyss = document.getElementById('btn-victory-abyss');
    circle.classList.toggle('hidden', !stats.canCircle);
    abyss.classList.toggle('primary-btn', !stats.canCircle);
    abyss.classList.toggle('hidden', !!stats.short);
    document.getElementById('btn-victory-again').classList.toggle('hidden', !stats.short);
    document.getElementById('vic-actions').classList.toggle('three', !!stats.canCircle);
    this._renderEnd('vic', stats, true);
  };

  // What a contract gives, or has given
  function dealGives(c, done) {
    var what = { what: IS.Contracts.rewardText(c) };
    return done ? say('Открыто: {what}', what) : say('Награда: {what}', what);
  }

  function dealsText(done) {
    return done.length > 1 ? say('Контракты выполнены: {n}', { n: done.length }) : say('Контракт выполнен');
  }

  function dealsMore(done) {
    return done.map(function (c) { return c.text + ': ' + IS.Contracts.rewardText(c); }).join('\n');
  }

  // The one thing of the end screen: a result to share, an offer, or what came closer, so that the next run has a reason
  UIManager.prototype._endThing = function (stats, won) {
    var self = this, g = this.game, m = g.meta, C = IS.Contracts, ds = stats.isDaily && stats.dailySummary;
    if (ds) {
      return {
        pic: IS.Icons.bare('ui_glory', 'deal-pic'), text: say('Счёт: {n}', { n: ds.score }), sub: ds.delta > 0 ? say('Новый рекорд дня') : say('Рекорд дня: {n}', { n: ds.prevScore }),
        button: say('Скопировать'), press: function (box) { self._copyResult(box, stats.dailyShareText || ''); }
      };
    }
    if (stats.offerEasy) {
      return {
        pic: IS.Icons.bare('ui_repair', 'deal-pic'), text: say('На «Лёгкой» враги слабее'), button: say('Выбрать'),
        press: function (box) {
          g.selectDifficulty('easy');
          box.querySelector('b').textContent = say('Следующий рейд пройдёт на «Лёгкой»');
          box.querySelector('button').remove();
        }
      };
    }
    var next = won && stats.unlockedNewAsc && IS.ASCENSION_LEVELS[stats.nextAsc];
    if (next) return { pic: IS.Icons.bare('ui_rift', 'deal-pic'), text: say('Открыто вознесение'), sub: next.name, more: next.desc };
    if (won && stats.belowLadder) return { pic: IS.Icons.img('ui_lock', 'deal-pic'), text: say('Вознесение откроет победа на «Тяжёлой»') };
    var done = (stats.contracts || []).map(C.find).filter(Boolean);
    if (done.length) {
      return {
        deals: true, pic: done.slice(0, 2).map(dealPicture).join(''), text: dealsText(done),
        sub: done.length === 1 && dealGives(done[0], true), more: dealsMore(done)
      };
    }
    var portrait = function (id) { return IS.Icons.classPortrait(id, 'deal-pic'); };
    if (m.runsDone === 1 && !stats.short) return { pic: portrait(m.selectedClass), text: say('Теперь можно выбрать танк и сложность') };
    var tank = IS.TANK_CLASSES.filter(function (c) { return m.unlockedClasses.indexOf(c.id) === -1; })
      .sort(function (a, b) { return a.cost - b.cost; })[0];
    if (tank && m.glory >= tank.cost) return { pic: portrait(tank.id), text: say('Славы хватает на танк «{name}»', { name: tank.name }) };
    if (stats.record) return { pic: IS.Icons.bare('ui_glory', 'deal-pic'), text: say('Новый рекорд: этаж {n}', { n: stats.floor }) };
    var goal = !stats.short && C.closest(g, g.runGoals, 1)[0], had = goal ? C.progress(g, goal, g.runGoals) : 0;
    if (goal && (!tank || had / goal.n > m.glory / tank.cost)) {
      return { pic: dealPicture(goal), text: goal.text, part: goal.n > 1 && had / goal.n, count: outOf(had, goal.n), more: dealGives(goal) };
    }
    if (tank) return { pic: portrait(tank.id), text: say('Танк «{name}»', { name: tank.name }), part: m.glory / tank.cost, count: outOf(m.glory, tank.cost) + glorySign() };
    return null;
  };

  UIManager.prototype._renderEnd = function (prefix, stats, won) {
    var self = this, thing = this._endThing(stats, won), box = document.getElementById(prefix + '-next');
    IS.Install.offerOn(box);
    box.classList.toggle('hidden', !thing);
    box.classList.toggle('done', !!(thing && thing.deals));
    box.classList.toggle('asks', !!(thing && thing.button));
    box.classList.remove('to-copy');
    box.innerHTML = '';
    var deals = (stats.contracts || []).map(IS.Contracts.find).filter(Boolean); // named also under a thing that matters more
    if (thing) {
      box.innerHTML = thing.pic + '<div class="deal-text"><b>' + thing.text + '</b>' +
        (typeof thing.part === 'number' ? '<div class="deal-progress"><div class="deal-bar"><i style="width:' + Math.round(thing.part * 100) + '%"></i></div><span>' + thing.count + '</span></div>' : '') +
        (thing.sub ? '<em>' + thing.sub + '</em>' : '') + (deals.length && !thing.deals ? '<em class="also">' + dealsText(deals) + '</em>' : '') + '</div>' + (thing.button ? '<button class="row-btn">' + thing.button + '</button>' : '');
      box.title = [thing.more].concat(thing.deals ? [] : dealsMore(deals)).filter(Boolean).join('\n');
      if (thing.button) box.querySelector('button').onclick = function () { thing.press(box); };
      if (box.querySelector('canvas')) {
        var tank = new IS.PlayerTank(0, 0, this.game.meta.selectedClass);
        this._drawAsLoaded(function () { return box.offsetParent; }, function () { self._drawPaints(box.id, tank); });
      }
    }
    var fact = function (name, value, cls) { return '<div' + (cls ? ' class="' + cls + '"' : '') + '><b>' + value + '</b><span>' + name + '</span></div>'; };
    var trophies = stats.trophies || [];
    document.getElementById(prefix + '-stats').innerHTML =
      (typeof stats.timeSec === 'number' ? fact(say('Время'), clock(stats.timeSec)) : '') + // none in a victory saved by an older version
      fact(say('Слава'), '+' + (stats.gloryEarned || 0)) +
      (trophies.length ? fact(say('Трофеи'), trophies.map(function (id) { return IS.Icons.trophy(id, 'end-trophy'); }).join(''), 'end-trophies' + (trophies.length > 12 ? ' crowd' : trophies.length > 5 ? ' many' : '')) : '');
  };

  // Without the clipboard the result itself is shown, ready to be selected
  UIManager.prototype._copyResult = function (box, text) {
    var btn = box.querySelector('button'), copied = function () { btn.textContent = say('Скопировано'); };
    var show = function () {
      btn.remove();
      box.querySelector('b').textContent = text;
      box.classList.add('to-copy');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(copied, show);
    else show();
  };

  UIManager.prototype.showGameOver = function (reason, stats) {
    this.clearCrewRecruits();
    this.closeModals();
    this.syncWindowState();
    this.els.eventLog.innerHTML = ''; // the last messages of the fight would cover the results
    this.clearBanners();
    this.hideGoalCard();
    this.els.gameoverScreen.classList.remove('hidden');
    document.getElementById('go-reason').textContent = (stats.isDaily ? say('Рейд дня') + ' · ' : stats.short ? say('Короткий рейд') + ' · ' : '') + this.game.floorLabel(stats.floor, stats.circle, stats.short) + (reason ? ' · ' + reason : '');
    document.getElementById('btn-go-menu').textContent = stats.short ? say('Закончить') : say('Сменить танк');
    this._renderEnd('go', stats, false);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    this.gameOverAt = performance.now();
  };

  // ==================== BANNERS & QUIET EVENT LOG ====================
  // Banners and the log never lie over an open window: they wait hidden and their time stands still,
  // and an answer to an action in the window is one line under it.
  UIManager.prototype.syncWindowState = function () {
    var open = this.isModalOpen();
    if (open === this._windowWasOpen) return;
    this._windowWasOpen = open;
    document.body.classList.toggle('window-open', open);
    if (open) {
      clearTimeout(this._sayTimer);
      this._windowSince = performance.now();
      return;
    }
    document.getElementById('window-note').classList.add('hidden');
    var now = this.els.bannerContainer.children[0], hid = performance.now() - this._windowSince;
    this._sayNext.forEach(function (m) { m._since += hid; });
    if (!now) return;
    if (this._windowSince - now._shown < 1500) this._show(now); // not read yet: said again
    else this._sayDone(now);
  };

  UIManager.prototype._windowNote = function (text) {
    var el = document.getElementById('window-note');
    this.syncWindowState();
    el.innerHTML = IS.Icons.rich(text);
    el.classList.remove('hidden');
    if (this._windowNoteTimer) clearTimeout(this._windowNoteTimer);
    this._windowNoteTimer = setTimeout(function () { el.classList.add('hidden'); }, 3450);
  };

  UIManager.prototype.showBanner = function (text, kind) {
    if (this.isModalOpen()) {
      if (text) this._windowNote(text);
      return;
    }
    var div = document.createElement('div');
    div.className = 'banner-toast' + (kind ? (' ' + kind) : '');
    div.innerHTML = IS.PadSigns.keys(IS.Icons.rich(IS.Touch.text(text)));
    this._say(div, /danger/.test(kind || ''));
  };

  // One message at a time (specs/calm-fight/). The next waits its turn; danger comes at once, and what it has
  // cut short is said again after it. What has waited too long is old news.
  UIManager.prototype._say = function (div, danger) {
    var box = this.els.bannerContainer, now = box.children[0];
    div._danger = danger;
    div._since = performance.now();
    if (now && now.textContent === div.textContent) return;
    if (now && !(danger && !now._danger)) {
      this._sayNext = this._sayNext.filter(function (m) { return m.textContent !== div.textContent; }).slice(-2);
      if (danger) this._sayNext.unshift(div); // before the quiet ones
      else this._sayNext.push(div);
      return;
    }
    if (now) {
      box.removeChild(now);
      if (performance.now() - now._shown < 1500) this._sayNext.unshift(now);
    }
    this._show(div);
  };

  UIManager.prototype._show = function (div) {
    var self = this;
    div._shown = performance.now();
    IS.PadSigns.swap(div); // the input may have changed while it waited
    this.els.bannerContainer.appendChild(div);
    clearTimeout(this._sayTimer);
    this._sayTimer = setTimeout(function () { self._sayDone(div); }, 3450);
  };

  UIManager.prototype._sayDone = function (div) {
    if (div.parentNode) div.parentNode.removeChild(div);
    var next;
    while ((next = this._sayNext.shift()) && performance.now() - next._since > 6000);
    if (next) this._show(next);
  };

  UIManager.prototype.clearBanners = function () {
    this._sayNext = [];
    clearTimeout(this._sayTimer);
    this.els.bannerContainer.innerHTML = '';
  };

  // Something is written over the fight: the card of the goal or a banner
  UIManager.prototype.messageUp = function () {
    return this.els.bannerContainer.children.length > 0 || !this.els.goalCard.classList.contains('hidden');
  };

  // ==================== PICKUP REACTIONS ====================
  // A picture flies from the tank to the place that changed, and that place pulses.
  // kind: gold | heal | mana | item. x, y: position on the screen.
  var PICKUP_TARGETS = { gold: '.gold-pill', heal: '.hp-orb', mana: '.mp-orb', item: '#btn-command' };
  var MAX_FLYING = 6;

  UIManager.prototype.pickupFx = function (kind, x, y, sprite, color) {
    var target = document.querySelector(PICKUP_TARGETS[kind]);
    if (!target) return;
    var pulse = function () {
      target.style.setProperty('--pulse', color || '#ffd54f');
      target.classList.remove('pickup-pulse');
      void target.offsetWidth; // restart the animation
      target.classList.add('pickup-pulse');
    };
    var url = IS.Sprites.url(sprite);
    var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Many pickups at once: the rest only pulse, so the fight stays visible.
    if (!url || calm || (this._flying || 0) >= MAX_FLYING) { pulse(); return; }
    var self = this;
    var r = target.getBoundingClientRect();
    var im = document.createElement('img');
    im.className = 'pickup-fly';
    im.alt = '';
    im.src = url;
    im.style.left = x + 'px';
    im.style.top = y + 'px';
    document.body.appendChild(im);
    this._flying = (this._flying || 0) + 1;
    void im.offsetWidth;
    im.style.transform = 'translate(' + (r.left + r.width / 2 - x) + 'px,' + (r.top + r.height / 2 - y) + 'px) scale(0.6)';
    im.style.opacity = '0.35';
    setTimeout(function () {
      self._flying--;
      if (im.parentNode) im.parentNode.removeChild(im);
      pulse();
    }, 480);
  };

  // Banner with a picture: what was picked up and what it does.
  // changes: [{ text, good }], shown green or red.
  UIManager.prototype.showPickupCard = function (sprite, title, changes, color) {
    if (this.isModalOpen()) return;
    var div = document.createElement('div');
    div.className = 'banner-toast pickup-card';
    div.style.setProperty('--card', color || '#ffd54f');
    var url = IS.Sprites.url(sprite) || sprite; // a sprite of the field or the picture of an item
    if (url) {
      var im = document.createElement('img');
      im.alt = '';
      im.src = url;
      div.appendChild(im);
    }
    var name = document.createElement('span');
    name.className = 'pickup-title';
    name.textContent = title;
    div.appendChild(name);
    (changes || []).forEach(function (c) {
      var s = document.createElement('span');
      s.className = c.good ? 'pickup-good' : 'pickup-bad';
      s.textContent = c.text;
      div.appendChild(s);
    });
    this._say(div, false);
  };

  UIManager.prototype.addLog = function (text) {
    if (!this.els.eventLog) return;
    if (this.isModalOpen()) {
      this._windowNote(text);
      return;
    }
    while (this.els.eventLog.children.length >= 2) {
      this.els.eventLog.removeChild(this.els.eventLog.firstChild);
    }
    var div = document.createElement('div');
    div.className = 'log-line';
    div.innerHTML = IS.PadSigns.keys(IS.Icons.rich(IS.Touch.text(text)));
    this.els.eventLog.appendChild(div);
    setTimeout(function () {
      if (div.parentNode) div.parentNode.removeChild(div);
    }, 4200);
  };

  // ==================== ANIMATED CREW RECRUITMENT SHOWCASE ====================
  UIManager.prototype.showCrewRecruitShowcase = function (crewDef) {
    if (!crewDef) return;
    this._crewRecruitQueue.push(crewDef);
    this.crewCardOpen = true; // the floor waits until the player has read it
    var el = document.getElementById('crew-recruit-banner');
    if (el && el.classList.contains('hidden')) {
      this._displayNextCrewRecruit();
    }
  };

  // Another run begins: its crew is not the one on the screen
  UIManager.prototype.clearCrewRecruits = function () {
    this._crewRecruitQueue = [];
    this.dismissCrewRecruitShowcase();
  };

  UIManager.prototype._displayNextCrewRecruit = function () {
    var self = this;
    var el = document.getElementById('crew-recruit-banner');
    if (!el) return;
    if (this._crewRecruitTimer) {
      clearTimeout(this._crewRecruitTimer);
      this._crewRecruitTimer = null;
    }
    var def = this._crewRecruitQueue.shift();
    if (!def) {
      el.classList.add('hidden');
      return;
    }
    var portrait = document.getElementById('crb-portrait');
    var nameEl = document.getElementById('crb-name');
    var roleEl = document.getElementById('crb-role');
    var bonusEl = document.getElementById('crb-bonus');
    if (portrait) portrait.src = IS.Icons.crewSrc(def);
    if (nameEl) nameEl.textContent = def.name;
    if (roleEl) roleEl.textContent = def.role;
    if (bonusEl) bonusEl.textContent = def.passiveDesc;
    el.style.setProperty('--recruit-accent', def.accentColor || '#ffd85e');

    // Restart entrance animation cleanly
    el.classList.remove('hidden', 'crb-leaving', 'crb-enter');
    void el.offsetWidth;
    el.classList.add('crb-enter');

    this.crewCardAt = performance.now();
  };

  UIManager.prototype.dismissCrewRecruitShowcase = function () {
    var self = this, el = document.getElementById('crew-recruit-banner');
    if (this._crewRecruitQueue.length === 0) this.crewCardOpen = false;
    if (!el || el.classList.contains('hidden')) return;
    el.classList.add('crb-leaving');
    clearTimeout(this._crewRecruitTimer);
    this._crewRecruitTimer = setTimeout(function () {
      el.classList.add('hidden');
      el.classList.remove('crb-leaving', 'crb-enter');
      if (self._crewRecruitQueue.length > 0) self._displayNextCrewRecruit();
    }, 240);
  };

  UIManager.prototype.showCrewCallout = function (man) {
    var el = document.getElementById('crew-callout-toast');
    if (!el || !man) return;
    var img = document.getElementById('cct-portrait');
    var txtEl = document.getElementById('cct-text');
    if (img) img.src = IS.Icons.crewSrc(man);
    if (txtEl) txtEl.innerHTML = say('«{line}»', { line: IS.PadSigns.keys(IS.Icons.rich(IS.Touch.text(man.call))) });
    el.style.borderColor = man.accentColor;
    el.classList.remove('hidden');
    if (this._crewCalloutTimer) clearTimeout(this._crewCalloutTimer);
    this._crewCalloutTimer = setTimeout(function () {
      el.classList.add('hidden');
    }, 3000);
  };

  // actions, for a finger: [label, method of the game]
  UIManager.prototype.setContextPrompt = function (text, actions) {
    var el = this.els.contextPrompt, g = this.game;
    el.classList.toggle('hidden', !text && !actions);
    // Called on every step: a button must not be replaced under the finger
    var key = JSON.stringify([text, actions]);
    if (key === this._promptKey) return;
    this._promptKey = key;
    el.textContent = '';
    if (text) el.appendChild(document.createElement('span')).innerHTML = IS.PadSigns.keys(IS.Icons.rich(text));
    (actions || []).forEach(function (a) {
      var btn = document.createElement('button');
      btn.textContent = a[0];
      btn.addEventListener('click', function () { if (!g.ui.isModalOpen()) g[a[1]](); });
      el.appendChild(btn);
    });
  };

  // ==================== BUILD BAR ====================
  UIManager.prototype.sayGoalGo = function () {
    document.getElementById('goal-card-go').innerHTML = IS.PadSigns.keys(this.goalCardTeaches ? IS.Lessons.phrase('move') : say('Поезжайте, когда готовы'));
  };

  // One line of the learning plan; the fight goes on
  UIManager.prototype.showLessonHint = function (text) {
    var el = document.getElementById('lesson-hint');
    el.innerHTML = IS.PadSigns.keys(IS.Icons.rich(IS.Touch.text(text)), true);
    el.classList.toggle('hidden', !text);
  };

  UIManager.prototype.renderBuildBar = function () {
    var g = this.game;
    var p = g.player;
    var bar = document.getElementById('build-bar');
    if (!bar || !p) return;
    var side = function (name) { // LB and RB choose what to build
      var el = document.createElement('span');
      el.className = 'pad-only';
      el.innerHTML = IS.PadSigns.sign(name);
      bar.appendChild(el);
    };
    bar.innerHTML = '';
    side('LB');
    for (var i = 0; i < IS.BUILD_BLUEPRINTS.length; i++) {
      (function (bp, idx) {
        var btn = document.createElement('button');
        btn.className = 'bp-btn' + (g.selectedBlueprint === bp.id ? ' active' : '');
        btn.title = bp.desc;
        btn.innerHTML = '<span class="keys-only">' + (idx + 1) + '</span> ' + IS.Icons.sign(bp.art || 'ui_brick') + '<span>' + bp.name + ' (' + g.blueprintCost(bp) + '●)</span>';
        if (p.gold < g.blueprintCost(bp)) btn.style.opacity = '0.45';
        btn.onclick = function () { g.selectBlueprint(bp.id); };
        bar.appendChild(btn);
      })(IS.BUILD_BLUEPRINTS[i], i);
    }
    side('RB');
    var exitBtn = document.createElement('button');
    exitBtn.className = 'bp-btn';
    exitBtn.innerHTML = IS.PadSigns.keys(IS.Touch.text(say('✕ Выход [Esc]')));
    exitBtn.onclick = function () { g.setBuildMode(false); };
    bar.appendChild(exitBtn);
  };

  // ==================== MODAL CONTROLLERS ====================
  UIManager.prototype._notifyLockedSystem = function (sysId) {
    var def = IS.SYSTEM_UNLOCKS && IS.SYSTEM_UNLOCKS[sysId];
    if (!def || this.game.lessons) return; // the learning plan does not speak of closed things
    this.addLog('🔒 ' + def.name + ': ' + def.reqText);
  };

  // The tab of the crew is there only while somebody is in the crew
  UIManager.prototype._tabOpen = function (tab) {
    return this.game.isSystemUnlocked(tab) && (tab !== 'crew' || this.game.runCrew.length > 0);
  };

  UIManager.prototype.openCommandCenter = function (tab) {
    if (!this.game.running || this.levelUpOpen || this.riftOpen || this.trophyOpen || this.forgeOpen || this.victoryOpen) return;
    var reqTab = tab || 'gear';
    if (!this._tabOpen(reqTab)) {
      this._notifyLockedSystem(reqTab);
      return;
    }
    if (reqTab === 'tree') reqTab = 'tank'; // the tree is a part of the tank tab
    if (this.commandOpen && this.commandTab === reqTab) {
      this.closeModals();
      return;
    }
    this.closeModals();
    this.game.setBuildMode(false);
    this._showCommand(reqTab);
  };

  UIManager.prototype._showCommand = function (tab) {
    this.commandOpen = true;
    this.commandTab = tab;
    this.gearPick = this.runeAsked = this.tankPick = this.skillPick = this.crewPick = null;
    this._emptyCube();
    IS.Lessons.used(this.game, 'gear');
    this.els.commandModal.classList.remove('hidden');
    this.renderCommandCenter();
  };

  UIManager.prototype.switchCommandTab = function (tab) {
    if (!this._tabOpen(tab)) {
      this._notifyLockedSystem(tab);
      return;
    }
    this.commandTab = tab === 'tree' ? 'tank' : tab;
    this._emptyCube();
    this.renderCommandCenter();
  };

  UIManager.prototype.cycleCommandTab = function (dir) {
    var self = this;
    var order = ['gear', 'cube', 'tank', 'skills', 'crew'].filter(function (t) {
      return self._tabOpen(t);
    });
    if (order.length === 0) order = ['gear'];
    var idx = order.indexOf(this.commandTab);
    if (idx === -1) idx = 0;
    this.commandTab = order[(idx + dir + order.length) % order.length];
    this.renderCommandCenter();
  };

  // The end of a round: after the trophy, before the route
  UIManager.prototype.openForge = function () {
    this.game.setBuildMode(false);
    this.forgeOpenedAt = performance.now();
    this.clearBanners(); // a late banner would cover the heading
    IS.Lessons.used(this.game, 'forge');
    this.openStop('shop');
  };

  // For the player it is one window with one row of tabs: the forge and everything that makes the tank stronger.
  // part: 'shop', 'raise' or a tab of the command center
  UIManager.prototype.openStop = function (part) {
    var inForge = part === 'shop' || part === 'raise';
    this.closeModals();
    this.stopOpen = true;
    if (inForge) {
      this.forgeOpen = true;
      this.forgeTab = part;
      this.forgePick = null;
      this.els.forgeModal.classList.remove('hidden');
      this.renderForge();
    } else this._showCommand(part);
  };

  // Which tabs there are, which one is open, and where the advice is
  UIManager.prototype._renderTabs = function (advice) {
    var open = this.forgeOpen ? this.forgeTab : (this.commandTab === 'cube' ? 'gear' : this.commandTab), raise = this._raisable().length > 0;
    var tabs = document.querySelectorAll(this.forgeOpen ? '#forge-tabs .cmd-tab' : '#cmd-tabs .cmd-tab');
    for (var i = 0; i < tabs.length; i++) {
      var forge = tabs[i].getAttribute('data-forge'), tab = tabs[i].getAttribute('data-tab'), badge = tabs[i].querySelector('.inline-badge');
      tabs[i].classList.toggle('hidden', forge ? !this.stopOpen || (forge === 'raise' && !raise) : !this._tabOpen(tab));
      tabs[i].classList.toggle('active', (forge || tab) === open);
      if (badge) badge.classList.toggle('hidden', !advice || advice.tab !== tab);
    }
  };

  // Worn items of the last circle
  UIManager.prototype._raisable = function () {
    var g = this.game;
    return Object.keys(IS.SLOTS).filter(function (slot) { return g.getRaisePrice(g.player.equipment[slot]) > 0; });
  };

  UIManager.prototype.leaveForge = function () {
    if (!this.stopOpen) return;
    this.updateHud(true);
    this.openRiftChoiceModal();
  };

  // Everything about the run that is not needed in a fight
  UIManager.prototype._runRules = function () {
    var g = this.game, rift = g.activeRift;
    var out = [g.isDailyRun ? say('Рейд дня') : g.difficultyLabel(g.runDifficulty, g.activeAscension)];
    if (rift && rift.id !== 'normal') out.push(rift.name);
    IS.ABYSS_MUTATIONS.forEach(function (m) { if ((g.abyssMutations || {})[m.id]) out.push(m.name); });
    return out.join(' · ');
  };

  // The line of the goal, and the card at the start of a floor
  UIManager.prototype._updateGoal = function (nowMs) {
    var g = this.game, goal = g.getFloorGoal(), els = this.els;
    var pips = '';
    for (var i = 0; i < goal.total; i++) pips += '<i' + (i < goal.done ? ' class="on"' : '') + '></i>';
    // Refreshed many times a second: touch the page only when something changes
    var key = [goal.text, goal.note, pips].join('|');
    if (key !== this._goalKey) {
      this._goalKey = key;
      els.goalText.textContent = goal.text;
      els.goalPips.innerHTML = pips;
      els.goalNote.textContent = IS.Touch.text(goal.note);
    }
    els.goalBar.classList.toggle('hidden', goal.share === null);
    if (goal.share !== null) els.goalFill.style.width = Math.round(goal.share * 100) + '%';
    var mark = [g.map.floor, goal.step, goal.done].join();
    if (mark !== this._goalMark) {
      this._goalMark = mark;
      els.goalPanel.classList.remove('goal-new');
      void els.goalPanel.offsetWidth; // starts the animation again
      els.goalPanel.classList.add('goal-new');
    }

    // It waits for a window or a new member of the crew to go away
    if (this.goalCardDue && !this.isModalOpen() && document.getElementById('crew-recruit-banner').classList.contains('hidden')) {
      this.goalCardDue = false;
      if (goal.step === 0) {
        document.getElementById('goal-card-floor').textContent = els.floorLabel.textContent;
        document.getElementById('goal-card-text').textContent = goal.text;
        document.getElementById('goal-card-why').textContent = IS.FLOOR_MODES[g.floorMode].why;
        // Somebody new to the game learns here how to drive
        this.goalCardTeaches = IS.Lessons.saysNext(g, 'move');
        this.sayGoalGo();
        this._goalCardUntil = nowMs + 5000;
      }
    }
    // While the floor waits the card stays; it goes soon after the first move
    var waits = g.floorWaits();
    if (waits && this._goalCardUntil) this._goalCardUntil = nowMs + 2500;
    document.getElementById('goal-card-go').classList.toggle('hidden', !waits);
    els.goalCard.classList.toggle('hidden', goal.step > 0 || !(nowMs < this._goalCardUntil));
  };

  UIManager.prototype.hideGoalCard = function () {
    this.goalCardDue = false;
    this._goalCardUntil = 0;
    this.els.goalCard.classList.add('hidden');
  };

  UIManager.prototype._askRestart = function (asks) {
    var btn = document.getElementById('btn-pause-restart');
    this.restartAskedAt = asks ? performance.now() : 0;
    btn.textContent = asks ? say('Точно? Этот рейд пропадёт') : say('Начать заново');
    btn.classList.toggle('asks', asks);
  };

  UIManager.prototype.togglePause = function () {
    if (!this.game.running || this.levelUpOpen || this.riftOpen || this.trophyOpen || this.forgeOpen || this.victoryOpen) return;
    if (this.paused) {
      this.paused = false;
      this.els.pauseModal.classList.add('hidden');
    } else {
      this.closeModals();
      this.paused = true;
      this._askRestart(false);
      document.getElementById('pause-run').textContent = (this.game.floorLabel(this.game.map.floor, 1, this.game.isShortRun) + ' · ' + this._runRules()).replace(/ (?=\d)/g, '\u00a0'); // a number stays with its word
      this.els.pauseModal.classList.remove('hidden');
      IS.Update.moment();
    }
  };

  UIManager.prototype.closeModals = function () {
    this.commandOpen = false;
    this.forgeOpen = false;
    this.stopOpen = false;
    this.levelUpOpen = false;
    this.riftOpen = false;
    this.trophyOpen = false;
    this.victoryOpen = false;
    this.paused = false;
    this.els.commandModal.classList.add('hidden');
    this.els.forgeModal.classList.add('hidden');
    this.els.levelUpModal.classList.add('hidden');
    this.els.riftModal.classList.add('hidden');
    this.els.trophyModal.classList.add('hidden');
    this.els.pauseModal.classList.add('hidden');
    if (this.els.victoryModal) this.els.victoryModal.classList.add('hidden');
    this.hideTooltip();
  };

  // ==================== LEVEL-UP & RIFT PORTAL MODALS ====================
  // How far an upgrade has gone, without numbers
  function pipsHtml(have, max) {
    var html = '';
    for (var k = 0; k < max; k++) html += '<div class="upg-pip' + (k < have ? ' filled' : '') + '"></div>';
    return html;
  }

  UIManager.prototype.levelUpCards = function () {
    var p = this.game.player;
    // Cards depend on the seed and on how many talents are taken: equal for everyone in a
    // Daily Run, and a reload does not deal new ones
    var taken = 0;
    for (var tid in p.talents) taken += p.talents[tid] || 0;
    var dealKey = (this.game.runSeed || 'RESUME') + '|talent|' + taken + '|';
    var deal = function (list) {
      return list.filter(function (t) { return (p.talents[t.id] || 0) < t.maxStacks; }).map(function (t) {
        return { t: t, order: IS.RNG.at(dealKey + t.id) };
      }).sort(function (a, b) { return a.order - b.order; }).map(function (c) { return c.t; });
    };
    // The first card belongs to the tank, the finale before the others. The Паладин has none until he can ram
    var floor = this.game.getPowerLevel(); // later circles start from floor 1 again
    var own = p.classId === 'paladin' && !IS.Lessons.open(this.game, 'dash') ? [] : deal(IS.CLASS_TALENTS.filter(function (t) {
      return t.classId === p.classId && t.from <= floor;
    }));
    own = (own.filter(function (t) { return t.maxStacks === 1; }).concat(own)).slice(0, 1);
    var common = deal(IS.LEVEL_TALENTS);
    if (common.length < 3) common = IS.LEVEL_TALENTS.slice();
    return own.concat(common).slice(0, 3);
  };

  UIManager.prototype.openLevelUpModal = function () {
    var self = this;
    var p = this.game.player;
    if (!p || p.pendingLevelUps <= 0) return;

    this.closeModals();
    var choices = this.levelUpChoices = this.levelUpCards();
    this.levelUpOpen = true;
    this.levelUpOpenedAt = performance.now();
    document.getElementById('levelup-num').textContent = p.level;

    var cardsEl = document.getElementById('levelup-cards');
    cardsEl.innerHTML = '';
    for (var i = 0; i < choices.length; i++) {
      (function (choice, cardIdx) {
        var curStacks = p.talents[choice.id] || 0;
        var card = document.createElement('button');
        card.className = 'pick-card' + (choice.classId ? ' own' + (choice.maxStacks === 1 ? ' finale' : '') : '');
        if (choice.classId) {
          var look = IS.WAYS[choice.classId];
          card.style.setProperty('--own', look.color);
          card.style.setProperty('--own-dark', look.dark);
          card.style.setProperty('--own-glow', look.color + '66');
        }
        card.innerHTML =
          (choice.classId ? IS.Icons.classPortrait(choice.classId, 'pick-tank') : '') +
          IS.Icons.talent(choice.id, 'pick-pic') +
          '<span class="pick-name">' + choice.name + '</span>' +
          '<span class="upg-pips">' + pipsHtml(curStacks, choice.maxStacks) + '</span>' +
          '<span class="pick-text">' + choice.desc + '</span>';
        card.onclick = function () { self.pickLevelUpCard(cardIdx); };
        cardsEl.appendChild(card);
      })(choices[i], i);
    }

    this.els.levelUpModal.classList.remove('hidden');
  };

  UIManager.prototype.pickLevelUpCard = function (idx) {
    var choice = this.levelUpChoices[idx];
    if (!choice) return;
    var p = this.game.player;
    p.applyTalent(choice.id, this.game);
    p.pendingLevelUps = Math.max(0, p.pendingLevelUps - 1);
    IS.Sound.playLootDrop('rare');
    this.game.addFloatingText(p.x, p.y - 26, choice.name, '#ffd85e', 15);
    this.addLog((choice.icon ? choice.icon + ' ' : '') + choice.name);

    this.levelUpOpen = false;
    this.els.levelUpModal.classList.add('hidden');
    this.updateHud(true);

    if (p.pendingLevelUps > 0) {
      this.openLevelUpModal();
    }
  };

  // What a trophy gives, what it costs and what it does with the ones already taken
  function trophyTextHtml(t, taken) {
    var told = {}, pairs = '';
    IS.TROPHY_PAIRS.forEach(function (pr) {
      if (pr.ids.indexOf(t.id) === -1 || told[pr.text]) return;
      var mate = pr.ids[0] === t.id ? pr.ids[1] : pr.ids[0];
      if (taken.indexOf(mate) === -1) return;
      told[pr.text] = true;
      pairs += '<span class="tr-pair">' + say('С трофеем «{name}»: {what}', { name: IS.trophy(mate).name, what: pr.text }) + '</span>';
    });
    return '<span class="tr-good" title="' + t.gain + '">▲ ' + t.good + '</span><span><span class="tr-bad" title="' + t.cost + '">▼ ' + t.bad + '</span>' + pairs + '</span>';
  }

  // Time in the fight; windows and pauses do not count
  function clock(sec) {
    var two = function (n) { return (n < 10 ? '0' : '') + n; }, h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60;
    return (h ? h + ':' + two(m) : m) + ':' + two(Math.floor(sec % 60));
  }

  // A fallen boss leaves one trophy of three; the route map opens after the choice
  UIManager.prototype.openTrophyModal = function () {
    var self = this, g = this.game;
    if (this.trophyOpen) return;
    this.closeModals();
    this.trophyChoices = g.getTrophyOffer();
    this.trophyOpen = true;
    this.trophyOpenedAt = performance.now();
    this.clearBanners(); // a late banner would cover the heading
    var cardsEl = document.getElementById('trophy-cards');
    cardsEl.innerHTML = '';
    this.trophyChoices.forEach(function (t, i) {
      var card = document.createElement('button');
      card.className = 'pick-card trophy-card';
      card.innerHTML =
        IS.Icons.trophy(t.id, 'pick-pic on-black') +
        '<span class="pick-name">' + t.name + '</span>' +
        trophyTextHtml(t, g.player.trophies);
      card.onclick = function () { self.pickTrophyCard(i); };
      cardsEl.appendChild(card);
    });
    var refuse = document.getElementById('btn-trophy-refuse');
    refuse.innerHTML = priced(say('Отказаться'), '+' + g.trophyRefusalGold());
    refuse.onclick = function () { self.pickTrophyCard(-1); };
    this.els.trophyModal.classList.remove('hidden');
  };

  // idx -1: refuse
  UIManager.prototype.pickTrophyCard = function (idx) {
    var t = this.trophyChoices[idx];
    if (!this.trophyOpen || (idx !== -1 && !t)) return;
    if (!this.game.closeTrophyOffer(t ? t.id : null)) return;
    if (t) IS.Sound.playLootDrop('unique');
    else IS.Sound.playGold();
    this.trophyOpen = false;
    this.els.trophyModal.classList.add('hidden');
    this.updateHud(true);
    this.openForge();
  };

  // One card of the route: the place, its boss, the task, the reward, the rule (and the mutation in the Abyss).
  // Words only; the numbers are in the hint over a line
  function routeCardHtml(c) {
    var row = function (label, text, cls, hint) {
      return '<span class="rc-key">' + label + '</span><span class="rc-val ' + cls + '"' + (hint ? ' title="' + hint + '"' : '') + '>' + text + '</span>';
    };
    return '<span class="rc-view">' +
        (c.biome ? '<img class="rc-scene" src="assets/icons/biome_' + ((c.biome.views || [])[c.at] || c.biome.layout) + '.webp" alt="" draggable="false">' : '') +
        (c.boss ? IS.Icons.boss(c.boss.id, 'rc-face') + '<b class="rc-boss">' + c.boss.name + '</b>' : '') +
      '</span><span class="rc-body"><b class="rc-place">' + (c.biome ? c.biome.name : c.rift.name) + '</b><span class="rc-rows">' +
        row(say('Задача'), (IS.FLOOR_MODES[c.modeId] || IS.FLOOR_MODES.altars).goal, '') +
        (c.bonus ? row(say('Награда'), c.bonus.word, 'good', c.bonus.desc) : '') +
        (c.trophy ? row(say('Трофей'), c.trophy.name, 'gold', c.trophy.gain + '. ' + c.trophy.cost) : '') +
        (c.rift.id === 'normal' ? '' : row(say('Правило'), c.rift.word, 'bad', c.rift.cost + '. ' + c.rift.gain)) +
        (c.mutation ? row(say('Мутация'), c.mutation.word, 'bad', c.mutation.desc) : '') +
      '</span></span>';
  }

  UIManager.prototype.openRiftChoiceModal = function () {
    var self = this;
    var g = this.game;
    if (this.riftOpen) return;
    this.closeModals();
    var plan = IS.Lessons.plannedFloor(g, g.map.floor + 1);
    if (plan) {
      g.loadFloor(g.map.floor + 1, IS.RIFT_MODIFIERS[0], plan.modeId, null, plan.biomeId, { routeBonusId: plan.bonusId });
      return;
    }
    this.riftOpen = true;
    this.clearBanners(); // a late banner would cover the heading
    var nextFl = g.map.floor + 1;
    var finalFloor = IS.CAMPAIGN_FLOORS || 10;
    document.getElementById('rift-next-floor').textContent = g.floorLabel(nextFl, 1, g.isShortRun);
    document.getElementById('rift-sub').textContent = nextFl > finalFloor ? say('Бездна. Выберите путь') : say('Выберите путь');

    // Pull planned Campaign Route nodes for Floors 2..10, or roll fresh Abyss cards for Floor 11+!
    var cardsEl = document.getElementById('rift-cards');
    cardsEl.innerHTML = '';
    var availMuts = IS.ABYSS_MUTATIONS.filter(function (m) { return !g.abyssMutations[m.id]; });

    var routeRow = nextFl <= finalFloor && g.routeRow(nextFl);
    if (routeRow) {
      // A trophy helps to choose only when the paths have different bosses: the last floor has one for all
      var ownTrophies = routeRow.map(function (node) {
        var theme = g.placeOf(node.biomeId);
        return g.ownTrophyOf(nextFl, theme.bossId);
      });
      var sameTrophy = routeRow.length > 1 && ownTrophies.every(function (t) { return t === ownTrophies[0]; });
      // All paths to floors 7-10 lead to one place, so each card shows another corner of it: views. Of different places, each shows its main one
      var samePlace = routeRow.every(function (node) { return node.biomeId === routeRow[0].biomeId; });
      for (var ri2 = 0; ri2 < routeRow.length; ri2++) {
        (function (node, at) {
          var rift = (IS.Lessons.open(g, 'rules') && IS.RIFT_MODIFIERS.find(function (r) { return r.id === node.riftId; })) || IS.RIFT_MODIFIERS[0];
          var modeId = node.modeId || 'altars';
          var biome = g.placeOf(node.biomeId);
          var bonus = IS.ROUTE_BONUSES && IS.ROUTE_BONUSES.find(function (x) { return x.id === node.bonusId; });
          if (modeId === 'rescue') bonus = { word: g.joinsOn(nextFl).skilled, desc: say('Сядет в танк уже обученным: первый навык можно выбрать сразу') };
          var bossObj = IS.BOSSES[(nextFl === finalFloor) ? 'iron_lord' : biome.bossId];
          var card = document.createElement('button');
          card.className = 'route-card';
          card.innerHTML = routeCardHtml({ at: samePlace ? at : 0, modeId: modeId, rift: rift, biome: biome, boss: modeId === 'run' ? null : bossObj, bonus: bonus, trophy: sameTrophy ? null : g.ownTrophyOf(nextFl, biome.bossId) });
          card.onclick = function () {
            self.riftOpen = false;
            self.els.riftModal.classList.add('hidden');
            g.loadFloor(nextFl, rift, modeId, null, biome.id, { routeBonusId: node.bonusId });
          };
          cardsEl.appendChild(card);
        })(routeRow[ri2], ri2);
      }
      this.els.riftModal.classList.remove('hidden');
      return;
    }

    // The boss of a floor of the Abyss is the same on every path, so its trophy is not on the cards: it decides nothing
    // Endless Abyss (Floor 11+) procedural Rift & Mutation roll (cached per floor!)
    if (!this._riftCache || this._riftCache.floor !== nextFl) {
      // Three random ones; in a Daily Run the order comes from its seed, equal for everyone
      var deal = function (list, count) {
        return list.map(function (x) {
          return { x: x, at: g.fairDaily ? IS.RNG.at(g.runSeed + '|route|' + nextFl + '|' + (x.id || x)) : Math.random() };
        }).sort(function (a, b) { return a.at - b.at; }).slice(0, count).map(function (d) { return d.x; });
      };
      var chosenModes = deal(['siege', 'escort', 'forges', 'hunt', 'altars', 'hq', 'run'].filter(function (m) { return m !== g.floorMode && !(m === 'run' && g.rareDone.run); }), 3);
      var picks = [IS.RIFT_MODIFIERS[0]].concat(deal(IS.RIFT_MODIFIERS.slice(1), 2));
      // The run for the portal cannot start behind the enemy: it takes the path without a rule
      var runAt = chosenModes.indexOf('run');
      if (runAt > 0 && picks[runAt].id === 'breakout') {
        chosenModes[runAt] = chosenModes[0];
        chosenModes[0] = 'run';
      }
      var curThemeId = (g.map && g.map.theme && g.map.theme.id) || 'catacombs';
      var chosenBiomes = deal(IS.FLOOR_THEMES.filter(function (th) { return th.id !== curThemeId; }), 3);
      this._riftCache = { floor: nextFl, picks: picks, chosenModes: chosenModes, availMuts: availMuts, chosenBiomes: chosenBiomes };
    }
    var picks = this._riftCache.picks;
    var chosenModes = this._riftCache.chosenModes;
    var cachedMuts = this._riftCache.availMuts;
    var chosenBiomes = this._riftCache.chosenBiomes || [];

    for (var i = 0; i < picks.length; i++) {
      (function (rift, modeId, mut, biome) {
        IS.Sprites.place(biome.layout); // the next place of the Abyss is known only now
        var card = document.createElement('button');
        card.className = 'route-card';
        card.innerHTML = routeCardHtml({ modeId: modeId, rift: rift, biome: biome, mutation: mut });
        card.onclick = function () {
          self.riftOpen = false;
          self.els.riftModal.classList.add('hidden');
          g.loadFloor(nextFl, rift, modeId, mut ? mut.id : null, biome ? biome.id : null);
        };
        cardsEl.appendChild(card);
      })(picks[i], chosenModes[i] || 'altars', cachedMuts[i % Math.max(1, cachedMuts.length)] || null, chosenBiomes[i] || null);
    }

    this.els.riftModal.classList.remove('hidden');
  };

  // ==================== HUD UPDATE (THROTTLED ~15Hz FOR SILKY 60 FPS!) ====================

  // Rank 1 is the default and stays silent; upgrades show as Р.2, Р.3...
  // Roman, so that it is not taken for the price in the other corner
  function rankLabel(rank) {
    return ['', '', 'II', 'III', 'IV', 'V'][rank] || '';
  }

  // The panel is refreshed 15 times a second: the page is touched only where something has changed
  function put(el, text) {
    text = String(text);
    if (el.textContent !== text) el.textContent = text;
  }
  function putHtml(el, html) {
    if (el._html === html) return;
    el._html = html;
    el.innerHTML = html;
  }

  UIManager.prototype.updateHud = function (force) {
    var nowMs = performance.now();
    if (!force && nowMs - this._lastHudTick < 65) return;
    this._lastHudTick = nowMs;

    var g = this.game;
    var p = g.player;
    var map = g.map;
    if (!p || !map) return;

    put(this.els.floorLabel, g.floorLabel(map.floor, g.circle, g.isShortRun) + ' · ' + map.theme.name);
    this.els.floorLabel.title = (map.theme && map.theme.shortDesc) || '';
    this._updateGoal(nowMs);

    var siegeBtn = document.getElementById('btn-siege');
    if (siegeBtn) {
      var showEarly = IS.Lessons.open(g, 'early') && !map.portalOpen && !g.activeBoss && !g.siegeTriggered && !g.lava;
      siegeBtn.classList.toggle('hidden', !showEarly);
    }

    // Sacred Eagle HP
    var eaglePct = Math.max(0, Math.min(100, (g.eagleHp / g.eagleMaxHp) * 100));
    put(this.els.relicHpText, Math.ceil(g.eagleHp) + ' / ' + g.eagleMaxHp);
    this.els.relicHpBar.style.width = eaglePct + '%';
    this.els.relicPanel.classList.toggle('under-attack', g.eagleAlertTimer > 0);

    // Boss bar (exclusive top-center spotlight!)
    if (g.activeBoss && g.activeBoss.hp > 0) {
      this.els.bossPanel.classList.remove('hidden');
      if (this._bossFace !== g.activeBoss.typeId) {
        this._bossFace = g.activeBoss.typeId;
        this.els.bossFace.src = IS.Icons.path('boss_' + this._bossFace);
      }
      put(this.els.bossName, g.activeBoss.name);
      this.els.bossHpBar.style.width = Math.max(0, (g.activeBoss.hp / g.activeBoss.maxHp) * 100) + '%';
    } else {
      this.els.bossPanel.classList.add('hidden');
    }

    put(this.els.goldCount, p.gold);
    put(this.els.levelCount, p.level);

    var hpPct = Math.max(0, Math.min(100, (p.hp / p.stats.maxHp) * 100));
    var mpPct = Math.max(0, Math.min(100, (p.energy / p.stats.maxEnergy) * 100));
    this.els.hpOrbFill.style.setProperty('--fill', hpPct + '%'); // the height of an orb, the width of a bar on a phone
    putHtml(this.els.hpOrbText, '<b>' + Math.ceil(p.hp) + '</b><small>/ ' + p.stats.maxHp + '</small>');
    document.getElementById('hp-orb').classList.toggle('low-hp', hpPct < 30);
    this.els.mpOrbFill.style.setProperty('--fill', mpPct + '%');
    putHtml(this.els.mpOrbText, '<b>' + Math.floor(p.energy) + '</b><small>/ ' + p.stats.maxEnergy + '</small>');
    put(this.els.flaskCharges, p.flaskCharges);
    document.getElementById('flask-btn').classList.toggle('empty', p.flaskCharges <= 0);

    var xpPct = Math.min(100, (p.xp / p.xpToNext) * 100);
    this.els.xpBarFill.style.width = xpPct + '%';
    put(this.els.xpBarText, p.xp + ' / ' + p.xpToNext);
    put(document.getElementById('xp-level'), say('Ур. {n}', { n: p.level }));

    // Single unified Command Center badge count (only for UNLOCKED systems!)
    var treeUnlocked = g.isSystemUnlocked('tree');
    var crewUnlocked = g.isSystemUnlocked('crew');
    var skillsUnlocked = g.isSystemUnlocked('skills');
    var totalAlerts =
      (treeUnlocked && p.canSpendTreePoint() ? p.treePoints : 0) +
      (crewUnlocked ? p.countUnselectedPerks() : 0) +
      (this._hasBagUpgrade(p) ? 1 : 0) +
      (skillsUnlocked && p.newSkillBadge > 0 ? 1 : 0);
    if (totalAlerts > 0) {
      this.els.cmdBadgeDot.classList.remove('hidden');
      put(this.els.cmdBadgeDot, totalAlerts);
    } else {
      this.els.cmdBadgeDot.classList.add('hidden');
    }

    // The panel grows with the player: what is not open is not on the screen
    var open = function (id) { return IS.Lessons.open(g, id); };
    document.getElementById('slot-auto').classList.toggle('hidden', !open('dash'));
    document.getElementById('slot-dash').classList.toggle('hidden', !open('dash'));
    document.getElementById('mp-orb').classList.toggle('hidden', !open('dash'));
    this.els.bottomHud.classList.toggle('no-energy', !open('dash'));
    document.getElementById('skill-sep').classList.toggle('hidden', !open('skill1'));
    document.getElementById('btn-build').classList.toggle('hidden', !open('build'));
    var fresh = IS.Lessons.fresh(g).join();
    if (this._freshEls !== fresh) {
      (this._freshEls || '').split(',').forEach(function (id) { if (id) document.getElementById(id).classList.remove('lesson-new'); });
      fresh.split(',').forEach(function (id) { if (id) document.getElementById(id).classList.add('lesson-new'); });
      this._freshEls = fresh;
    }

    // Active Crew Tactical Order Slot [V]
    var orderSlot = document.getElementById('btn-crew-order');
    if (orderSlot) {
      var activeCid = g.getActiveCrewOrderId ? g.getActiveCrewOrderId() : null;
      orderSlot.classList.toggle('hidden', !activeCid);
      if (activeCid) {
        var ord = IS.CREW_ORDERS && IS.CREW_ORDERS[activeCid];
        var man = g.crewList().find(function (c) { return c.id === activeCid; });
        if (this._orderMan !== man) {
          this._orderMan = man;
          document.getElementById('crew-order-img').src = IS.Icons.crewSrc(man);
          orderSlot.style.borderColor = (ord && ord.color) || '#ffd85e';
        }
        var cdOrd = document.getElementById('cd-crew-order');
        if (cdOrd) {
          var remOrd = g.crewOrderCd || 0;
          cdOrd.classList.toggle('active', remOrd > 0.05);
          put(cdOrd, remOrd > 0.05 ? remOrd.toFixed(1) : '');
        }
        var tagOrd = document.getElementById('crew-order-tag');
        if (tagOrd) {
          var cnt = g.runCrew.length;
          put(tagOrd, cnt > 1 ? ((g.runCrew.indexOf(activeCid) + 1) + '/' + cnt) : say('Приказ'));
        }
      }
    }

    // Only TEMPORARY active combat buffs + Active Sets + discovered Build Evolutions in buff bar!
    var buffsHtml = '';
    if (p.stats.activeSets && p.stats.activeSets.length > 0) {
      for (var asi = 0; asi < p.stats.activeSets.length; asi++) {
        var asEntry = p.stats.activeSets[asi];
        var sDef = IS.ITEM_SETS && IS.ITEM_SETS[asEntry.id];
        if (sDef) {
          buffsHtml += '<span class="buff-tag" style="border-color:' + sDef.color + ';background:rgba(20,14,22,0.88);color:' + sDef.color + '">' +
            IS.Icons.set(asEntry.id, 'xs') + sDef.name + ' ' + asEntry.count + '/4</span>';
        }
      }
    }
    if (p.stats.evolutions && p.stats.evolutions.length > 0) {
      for (var evi = 0; evi < p.stats.evolutions.length; evi++) {
        var evDef = IS.BUILD_EVOLUTIONS.find(function (b) { return b.id === p.stats.evolutions[evi]; });
        if (evDef) buffsHtml += '<span class="buff-tag" style="border-color:#ffd85e;background:rgba(120,85,18,0.82);color:#fff2b2">' + IS.Icons.rich(evDef.name) + '</span>';
      }
    }
    if (p.stats.bloodMagic) buffsHtml += '<span class="buff-tag" style="border-color:#ff4769;background:rgba(150,20,40,0.75)">' + IS.Icons.sign('tal_vamp') + say('Магия крови') + '</span>';
    if (p.invulnTimer > 0) buffsHtml += '<span class="buff-tag">' + IS.Icons.sign('slot_hull') + say('Неуязвим {n} с', { n: p.invulnTimer.toFixed(1) }) + '</span>';
    if (g.freezeTimer > 0) buffsHtml += '<span class="buff-tag">' + IS.Icons.sign('skill_nova') + say('Заморозка {n} с', { n: g.freezeTimer.toFixed(1) }) + '</span>';
    if (p.shieldTimer > 0) buffsHtml += '<span class="buff-tag">' + IS.Icons.sign('slot_hull') + say('Эгида {n} с', { n: p.shieldTimer.toFixed(1) }) + '</span>';
    if (p.overchargeTimer > 0) buffsHtml += '<span class="buff-tag">' + IS.Icons.sign('tal_chain') + say('Перегрузка {n} с', { n: p.overchargeTimer.toFixed(1) }) + '</span>';
    putHtml(this.els.buffBar, buffsHtml);

    var primaryKey = document.querySelector('.skill-slot[data-skill="primary"] .skill-key');
    if (primaryKey) IS.PadSigns.put(primaryKey, g.autoFire ? say('Авто') : say('ЛКМ'), g.autoFire ? say('Авто') : say('ЛКМ'));

    // Update universal Dash [Space] slot
    var dashCd = document.getElementById('cd-dash');
    if (dashCd) {
      var dashSlot = dashCd.parentElement;
      var dRem = p.cooldowns.dash || 0;
      dashCd.classList.toggle('active', dRem > 0.05);
      put(dashCd, dRem > 0.05 ? dRem.toFixed(1) : '');
      var dRankEl = document.getElementById('rank-dash');
      if (dRankEl) put(dRankEl, rankLabel(p.getSkillRank('dash')));
      var dCost = dashSlot.querySelector('.skill-cost');
      if (p.stats.bloodMagic) {
        if (dCost) { put(dCost, '8%HP'); dCost.style.color = '#ff6b82'; }
      } else {
        if (dCost) { put(dCost, String(g.getSkillCost('dash'))); dCost.style.color = '#74b4ff'; }
      }
      dashSlot.classList.toggle('no-mana', !g.canPaySkill('dash'));
    }

    // Update 4 Progressive Active Skill Slots (ПКМ, Q, E, R)
    var emptyShown = false;
    for (var s = 0; s < 4; s++) {
      var slMeta = IS.ACTIVE_SLOTS[s];
      var sEl = document.getElementById('active-slot-' + s);
      var iconEl = document.getElementById('icon-slot-' + s);
      var rankEl = document.getElementById('rank-slot-' + s);
      var costEl = document.getElementById('cost-slot-' + s);
      var cdEl = document.getElementById('cd-slot-' + s);
      if (!sEl) continue;

      var unlocked = p.isSkillSlotUnlocked(s);
      var sid = unlocked ? p.skillLoadout[s] : null;
      sEl.classList.toggle('locked-slot', !unlocked || !sid);
      sEl.classList.toggle('empty-slot', unlocked && !sid);
      // One invitation is enough: other empty cells wait for their turn
      sEl.classList.toggle('hidden', !unlocked || (!sid && emptyShown));
      if (unlocked && !sid) emptyShown = true;

      if (!unlocked) {
        cdEl.classList.remove('active');
      } else if (!sid) {
        if (this._lastSlotSkillIds[s] !== '__empty__') {
          this._lastSlotSkillIds[s] = '__empty__';
          iconEl.innerHTML = '+';
        }
        put(rankEl, '');
        put(costEl, say('Выбрать'));
        costEl.style.color = '#ffd85e';
        cdEl.classList.remove('active');
        put(cdEl, '');
        sEl.classList.remove('no-mana');
      } else {
        if (this._lastSlotSkillIds[s] !== sid) {
          this._lastSlotSkillIds[s] = sid;
          iconEl.innerHTML = IS.Icons.skill(sid);
        }
        put(rankEl, rankLabel(p.getSkillRank(sid)));
        var rem = p.cooldowns[sid] || 0;
        cdEl.classList.toggle('active', rem > 0.05);
        put(cdEl, rem > 0.05 ? rem.toFixed(1) : '');
        if (p.stats.bloodMagic) {
          put(costEl, '8%HP');
          costEl.style.color = '#ff6b82';
        } else {
          put(costEl, String(g.getSkillCost(sid)));
          costEl.style.color = '#74b4ff';
        }
        sEl.classList.toggle('no-mana', !g.canPaySkill(sid));
      }
    }
  };

  UIManager.prototype._skillCostText = function (skillId) {
    return this.game.player.stats.bloodMagic ? say('8% HP') : say('{n} энергии', { n: this.game.getSkillCost(skillId) });
  };

  UIManager.prototype.showSkillTooltip = function (skillId, keyLabel, ev) {
    var p = this.game.player;
    var sk = IS.SKILLS[skillId];
    if (!p || !sk) return;
    var rank = p.getSkillRank(skillId);
    var html =
      '<div class="tooltip-box rarity-rare">' +
        '<div class="tt-name" style="color:' + (sk.color || '#ffd85e') + '">' + sk.name + ' · ' + say('ранг {n}/{all}', { n: rank, all: sk.maxRank || 5 }) + '</div>' +
        '<div class="tt-type">' + IS.PadSigns.keys('[' + keyLabel + ']') + ' · ' + say('откат {n} с', { n: sk.cooldown }) + ' · ' + this._skillCostText(skillId) + '</div>' +
        '<div class="tt-affix" style="color:#efe6d4">' + sk.desc + '</div>' +
        '<div class="tt-affix" style="color:#6eff80;margin-top:5px">▲ ' + sk.rankDesc + '</div>' +
        '<div class="tt-hint">' + IS.PadSigns.keys(say('Сменить или улучшить: [K]')) + '</div>' +
      '</div>';
    this.els.tooltip.className = '';
    this.els.tooltip.innerHTML = html;
    this.moveTooltip(ev);
  };

  // ==================== UNIFIED COMMAND CENTER ====================
  UIManager.prototype.renderCommandCenter = function () {
    var p = this.game.player;
    if (!p) return;
    if (this.commandTab === 'tank') IS.Lessons.used(this.game, 'tree');
    if (this.commandTab === 'cube') IS.Lessons.used(this.game, 'cube');

    var invGold = document.getElementById('inv-gold-val');
    if (invGold) {
      var prevGold = parseInt(invGold.textContent || '0', 10);
      invGold.textContent = p.gold;
      if (p.gold > prevGold && invGold.parentElement) {
        var wrap = invGold.parentElement;
        wrap.classList.remove('gold-flash');
        void wrap.offsetWidth;
        wrap.classList.add('gold-flash');
        setTimeout(function () { wrap.classList.remove('gold-flash'); }, 350);
      }
    }

    // Guard against locked active tab
    if (!this._tabOpen(this.commandTab)) this.commandTab = 'gear';

    // At the end of a round the way on stands in the place of the cross
    this.els.commandModal.classList.toggle('round-end', this.stopOpen);
    document.getElementById('close-command').classList.toggle('hidden', this.stopOpen);
    document.getElementById('btn-stop-next').classList.toggle('hidden', !this.stopOpen);
    var panes = ['gear', 'cube', 'tank', 'skills', 'crew'];
    for (var i = 0; i < panes.length; i++) {
      document.getElementById('cmd-pane-' + panes[i]).classList.toggle('hidden', panes[i] !== this.commandTab);
    }
    document.getElementById('btn-open-cube').classList.toggle('hidden', !this.game.isSystemUnlocked('cube'));

    if (this.commandTab === 'gear') this.renderGearTab();
    else if (this.commandTab === 'cube') this.renderCubeTab();
    else if (this.commandTab === 'tank') this._renderTankTab();
    else if (this.commandTab === 'skills') this.renderSkillsTab();
    else if (this.commandTab === 'crew') this._renderCrew();
    this._markAdvice();
  };

  // "Советуем" stands at one thing of the whole command center, and only its tab has a badge
  UIManager.prototype._markAdvice = function () {
    var advice = this.game.getUpgradeAdvice();
    this._renderTabs(advice);
    var old = document.querySelectorAll('#command-modal .advice-tag');
    for (var i = 0; i < old.length; i++) old[i].remove();
    var target = advice && document.querySelector('#command-modal [data-advice="' + advice.key + '"]');
    // Sharpening and runes are seen only while the worn cannon is chosen
    if (!target && advice && advice.tab === 'gear') target = document.querySelector('.equip-slot[data-slot="cannon"]');
    if (!target) return;
    var tag = document.createElement('span');
    tag.className = 'advice-tag';
    tag.textContent = say('Советуем');
    target.appendChild(tag);
  };

  // Places on the left, every skill on top, the chosen one below. The lit place is where "Поставить" puts it
  UIManager.prototype.renderSkillsTab = function () {
    var self = this, p = this.game.player;
    if (!p) return;
    p.newSkillBadge = 0;
    if (!p.isSkillSlotUnlocked(this.selectedSkillSlot)) this.selectedSkillSlot = 0;
    var pick = this.skillPick || (this.skillPick = this._firstSkillPick());

    function card(cls, id, html, onclick) {
      var btn = document.createElement('button');
      btn.className = 'tank-card ' + cls;
      btn.innerHTML = html;
      btn.onclick = function () { onclick(); self.renderCommandCenter(); };
      if (id) btn.setAttribute('data-advice', 'skill:' + id);
      return btn;
    }
    function place(id, key, chosen, onclick) {
      return card('skill-place' + (chosen ? ' chosen' : ''), id,
        (id ? IS.Icons.skillPicture(id, 'tank-card-pic') : '<span class="tank-card-pic skill-hole"></span>') +
        '<span class="tank-card-body"><b>' + (id ? IS.SKILLS[id].name : say('Свободно')) + '</b>' +
        (id ? '<span class="upg-pips">' + pipsHtml(p.getSkillRank(id), IS.SKILLS[id].maxRank) + '</span>' : '') + '</span><kbd>' + IS.PadSigns.keys('[' + key + ']').replace(/\[|\]/g, '') + '</kbd>', onclick);
    }

    var slots = document.getElementById('skill-places');
    slots.innerHTML = '';
    slots.appendChild(place('dash', say('Пробел'), pick === 'dash', function () { self.skillPick = 'dash'; }));
    IS.ACTIVE_SLOTS.slice(0, p.slotLimit).forEach(function (slot) {
      var open = p.isSkillSlotUnlocked(slot.idx), id = open ? p.skillLoadout[slot.idx] : null;
      var btn = place(id, slot.keyLabel, open && pick !== 'dash' && self.selectedSkillSlot === slot.idx, function () {
        self.selectedSkillSlot = slot.idx;
        self.skillPick = self._firstSkillPick();
      });
      if (!open) {
        btn.disabled = true;
        btn.querySelector('b').textContent = say('Уровень {n}', { n: slot.unlockLevel });
      }
      slots.appendChild(btn);
    });

    // Before the first place opens there is nowhere to put a skill
    var tiles = document.getElementById('skill-tiles'), any = p.isSkillSlotUnlocked(0);
    tiles.classList.toggle('hidden', !any);
    tiles.innerHTML = '';
    if (any) IS.CUSTOMIZABLE_SKILLS.forEach(function (id) {
      var worn = p.skillLoadout.indexOf(id) !== -1;
      var btn = card('skill-tile' + (pick === id ? ' chosen' : '') + (worn ? ' worn' : '') + (p.isSkillUnlocked(id) ? '' : ' locked'),
        worn ? null : id, IS.Icons.skillPicture(id, 'tank-card-pic'), function () { self.skillPick = id; });
      btn.setAttribute('aria-label', IS.SKILLS[id].name);
      tiles.appendChild(btn);
    });
    this._renderSkillPick(pick);
  };

  // The skill of the lit place; for a free place the first skill that can be put there
  UIManager.prototype._firstSkillPick = function () {
    var p = this.game.player;
    if (!p.isSkillSlotUnlocked(this.selectedSkillSlot)) return 'dash';
    return p.skillLoadout[this.selectedSkillSlot] || IS.CUSTOMIZABLE_SKILLS.find(function (id) {
      return p.isSkillUnlocked(id) && p.skillLoadout.indexOf(id) === -1;
    }) || 'dash';
  };

  UIManager.prototype._renderSkillPick = function (id) {
    var self = this, p = this.game.player, sk = IS.SKILLS[id], slot = this.selectedSkillSlot;
    var open = p.isSkillUnlocked(id), cost = p.getSkillUpgradeCost(id), inPlace = id === 'dash' || p.skillLoadout[slot] === id;
    var before = !inPlace && p.skillLoadout[slot], note = '', buttons = [];
    if (!open) note = say('Откроется на уровне {n}', { n: sk.unlockLevel });
    else {
      if (!inPlace) {
        if (before) note = say('Вместо: {name}', { name: IS.SKILLS[before].name });
        buttons.push([say('Поставить'), false, function () {
          if (!p.equipSkillToSlot(slot, id)) return;
          IS.Sound.playEquip();
          self.addLog('⚡ ' + say('{name} теперь на [{key}]', { name: sk.name, key: IS.ACTIVE_SLOTS[slot].keyLabel }));
          self.renderCommandCenter();
          self.updateHud(true);
        }]);
      }
      if (cost !== null) {
        buttons.push([priced(say('Улучшить'), cost), p.gold < cost, function () {
          if (!p.upgradeSkill(id).ok) return;
          IS.Sound.playLevelUp();
          self.addLog('⚡ ' + say('{name}: сильнее', { name: sk.name }));
          self.renderCommandCenter();
          self.updateHud(true);
        }]);
      } else if (inPlace) note = say('Улучшено до конца');
    }
    var box = document.getElementById('skill-pick');
    box.classList.toggle('locked', !open);
    box.innerHTML = '<div class="gp-picture">' + IS.Icons.skillPicture(id, 'tank-pick-pic') + '</div><div class="gp-body"><div class="gp-text">' +
      '<b>' + sk.name + '</b><span class="sk-what" title="' + this._skillCostText(id) + ' · ' + say('откат {n} с', { n: sk.cooldown }) + '">' + sk.desc + '</span>' +
      (open && cost !== null ? '<span class="tr-good">▲ ' + sk.rankDesc + '</span>' : '') +
      (note ? '<em>' + note + '</em>' : '') + '</div><div class="gp-actions"></div></div>';
    buttons.forEach(function (b, i) {
      var btn = gearButton(i ? '' : 'primary-btn', b[0], b[2]);
      btn.disabled = b[1];
      box.querySelector('.gp-actions').appendChild(btn);
    });
  };

  // Class tag of a cannon: green for the current tank's own cannon, muted class name otherwise
  UIManager.prototype._weaponClassPill = function (item) {
    var cls = item && item.slot === 'cannon' && IS.getWeaponClass(item.style);
    if (!cls) return '';
    var p = this.game.player;
    var own = !!p && p.classId === cls.id;
    var col = own ? '#7bff8d' : '#a8967d';
    return '<div class="set-pill-tag" style="color:' + col + ';border-color:' + col + '">' +
      (own ? say('✓ Ваш класс') : cls.name) + '</div>';
  };

  var GEAR_SLOTS = ['cannon', 'hull', 'tracks', 'relic'];

  // What an item is in a few words; its numbers are in the hint over the picture
  function itemWords(item) {
    var out = [];
    if (item.slot === 'cannon') out.push(IS.WEAPON_STYLE_LABELS[item.style]);
    if (item.uniqueDesc && !/\d/.test(item.uniqueDesc)) out.push(item.uniqueDesc.replace(/\.$/, ''));
    else {
      var words = (item.affixes || []).map(function (a) { return IS.Loot.affixWord(a.key); }).filter(Boolean).slice(0, 2).join(', ');
      if (words) out.push(say.line(words));
    }
    return out.join('. ');
  }

  // What the item gives and takes against the worn one: two short lines instead of a number.
  // About the same: the lines say what is different, and nothing is advised.
  UIManager.prototype._changeWords = function (item) {
    var p = this.game.player, worn = p.equipment[item.slot], c = IS.Loot.compareItems(item, worn);
    if (!worn) return '<em class="better">▲ ' + say('Лучше') + '</em>';
    var sets = p.stats.setCounts || {}, other = worn.setId !== item.setId;
    if (other && item.setId && sets[item.setId] % 2 === 1) c.gain.unshift(say('соберётся комплект'));
    if (other && worn.setId && sets[worn.setId] && sets[worn.setId] % 2 === 0) c.loss.unshift(say('распадётся комплект'));
    var line = function (cls, sign, verdict, words) {
      if (!words.length) return '';
      var text = verdict ? verdict + ': ' + words[0] : say.line(words[0]);
      if (words[1]) text += '<i class="gp-more">, ' + words[1] + '</i>';
      return '<em class="' + cls + '">' + sign + ' ' + text + '</em>';
    };
    var up = line('better', '▲', c.sign > 0 ? say('Лучше') : '', c.gain), down = line('worse', '▼', c.sign < 0 ? say('Хуже') : '', c.loss);
    return (c.sign < 0 ? down + up : up + down) || '<em>' + say('Почти такая же') + '</em>';
  };

  // The bag, the best first. After a press on a worn item its kind stands before the others
  UIManager.prototype._bagEntries = function () {
    var g = this.game, p = g.player, kind = GEAR_SLOTS.indexOf(this.gearPick) !== -1 ? this.gearPick : null;
    return p.inventory.map(function (item, idx) {
      return { item: item, idx: idx, delta: IS.Loot.getItemScore(item) - IS.Loot.getItemScore(p.equipment[item.slot]), better: g.isStronger(item), dim: !!kind && item.slot !== kind };
    }).sort(function (a, b) { return a.dim - b.dim || b.better - a.better || b.delta - a.delta; });
  };

  UIManager.prototype._gearChanged = function () {
    this.gearPick = this.runeAsked = null;
    this.hideTooltip();
    this.renderCommandCenter();
    this.updateHud(true);
  };

  UIManager.prototype._wearFromBag = function (item) {
    var p = this.game.player;
    this.lastEquippedSlot = item.slot;
    p.equipItem(p.inventory.indexOf(item));
    IS.Sound.playLootDrop(item.rarity);
    this._gearChanged();
  };

  // The tank between the worn items is put together from them, as on the field
  UIManager.prototype._drawWornTank = function () {
    var g = this.game, cv = document.getElementById('worn-tank');
    var draw = function () {
      var size = Math.round(cv.clientWidth * Math.min(3, window.devicePixelRatio || 1));
      if (!size) return; // the window is closed
      if (cv.width !== size) cv.width = cv.height = size;
      g.renderer.drawWornTank(cv.getContext('2d'), g.player, size);
    };
    draw();
    IS.Sprites.whenLarge(g.renderer.wornParts(g.player), draw);
  };

  UIManager.prototype.renderGearTab = function () {
    var self = this;
    var p = this.game.player;
    this._drawWornTank();

    var entries = this._bagEntries();
    var chosen = entries.find(function (e) { return e.item.uid === self.gearPick; });
    var worn = GEAR_SLOTS.indexOf(this.gearPick) !== -1 ? this.gearPick : null;
    if (!chosen && !worn) {
      this.gearPick = null;
      if (entries.length && entries[0].better) chosen = entries[0];
      else worn = 'cannon';
    }

    // Around the tank
    GEAR_SLOTS.forEach(function (slotId) {
      var el = document.querySelector('.equip-slot[data-slot="' + slotId + '"]');
      var item = p.equipment[slotId];
      el.className = 'equip-slot' + (worn === slotId ? ' chosen' : '') + (self.lastEquippedSlot === slotId ? ' just-equipped' : '');
      var tile = el.querySelector('.gear-tile');
      tile.className = 'gear-tile' + (item ? ' rarity-' + item.rarity : '');
      tile.innerHTML = item ? IS.Icons.itemPicture(item) : '';
      el.disabled = !item;
      el.onclick = function () {
        self.gearPick = self.gearPick === slotId ? null : slotId;
        self.runeAsked = null;
        self.renderCommandCenter();
      };
    });

    // Only the sets that already give something
    var counts = (p.stats && p.stats.setCounts) || {};
    var sets = IS.ITEM_SET_IDS.filter(function (id) { return (counts[id] || 0) >= 2; });
    var setsBar = document.getElementById('active-sets-bar');
    setsBar.classList.toggle('hidden', !sets.length);
    setsBar.innerHTML = '';
    sets.forEach(function (sid) {
      var chip = document.createElement('div');
      chip.className = 'active-set-chip' + (counts[sid] >= 4 ? ' tier4' : ' tier2');
      chip.style.borderColor = IS.ITEM_SETS[sid].color;
      chip.innerHTML = IS.Icons.set(sid, 'xs') + '<b>' + counts[sid] + '/4</b>';
      chip.onmouseenter = function (ev) { self.showSetTooltip(sid, counts[sid], ev); };
      chip.onmousemove = function (ev) { self.moveTooltip(ev); };
      chip.onmouseleave = function () { self.hideTooltip(); };
      setsBar.appendChild(chip);
    });

    // The bag: pictures only
    var bagGrid = document.getElementById('bag-grid');
    bagGrid.innerHTML = '';
    entries.forEach(function (entry) {
      var item = entry.item;
      var tile = document.createElement('button');
      tile.className = 'bag-card gear-tile rarity-' + item.rarity + (entry.dim ? ' dim' : '') + (chosen === entry ? ' chosen' : '');
      tile.setAttribute('aria-label', item.name + (entry.better ? say(', лучше надетой') : ''));
      tile.innerHTML = IS.Icons.itemPicture(item) + (entry.better ? '<i class="better">▲</i>' : '');
      tile.onclick = function () {
        var now = performance.now(), again = self._bagTap && self._bagTap.uid === item.uid && now - self._bagTap.at < 400;
        self._bagTap = { uid: item.uid, at: now };
        if (again) return self._wearFromBag(item);
        self.gearPick = item.uid;
        self.runeAsked = null;
        self.renderCommandCenter();
      };
      bagGrid.appendChild(tile);
    });
    for (var free = entries.length; free < p.maxInventory; free++) {
      var cell = document.createElement('span');
      cell.className = 'gear-tile free';
      bagGrid.appendChild(cell);
    }

    if (chosen) this._renderPickedItem(chosen);
    else this._renderWornItem(worn);
    this.lastEquippedSlot = null;
  };

  // The panel under the bag: the picture and the name have the full hint with the numbers
  UIManager.prototype._gearPanel = function (item, note, compareTo, extra, boxId, name) {
    var self = this;
    var box = document.getElementById(boxId || 'gear-pick');
    box.className = 'gear-pick rarity-' + item.rarity + (item.slot === 'cannon' && this.game.player.equipment.cannon === item ? ' of-cannon' : '');
    box.innerHTML = '<div class="gp-picture">' + IS.Icons.itemPicture(item) + (item.setId && IS.ITEM_SETS[item.setId] ? IS.Icons.set(item.setId, 'gp-set') : '') + '</div>' +
      '<div class="gp-body"><div class="gp-text"><b>' + (name || item.name) + (item.temper ? ' +' + item.temper : '') + '</b>' + note + '</div>' +
      (extra || '') + '<div class="gp-actions"></div></div>';
    ['.gp-picture', '.gp-text'].forEach(function (part) {
      var el = box.querySelector(part);
      el.onmouseenter = function (ev) { self.showTooltip(item, compareTo, ev); self._tooltipAbove(box, ev); };
      el.onmousemove = function (ev) { self._tooltipAbove(box, ev); };
      el.onmouseleave = function () { self.hideTooltip(); };
    });
    return box.querySelector('.gp-actions');
  };

  // 'once' among the classes: what it spends cannot be taken back, a double click counts as one
  function gearButton(cls, html, onclick) {
    var btn = document.createElement('button');
    btn.className = 'menu-big ' + cls;
    btn.innerHTML = html;
    btn.onclick = onclick;
    return btn;
  }

  UIManager.prototype._renderPickedItem = function (entry) {
    var self = this, g = this.game, p = g.player, item = entry.item;
    var sellGold = Math.max(4, Math.round(item.value * 0.38));
    var actions = this._gearPanel(item, this._changeWords(item), p.equipment[item.slot]);
    actions.appendChild(gearButton('once bag-wear-btn' + (entry.better ? ' primary-btn' : ''), say('Надеть'), function () { self._wearFromBag(item); }));
    actions.appendChild(gearButton('once bag-sell-btn', priced(say('Продать'), sellGold), function () {
      p.gold += sellGold;
      p.inventory.splice(p.inventory.indexOf(item), 1);
      IS.Sound.playGold();
      self._gearChanged();
    }));
    this._addVaultButton(actions, 'bag', p.inventory.indexOf(item), item);
  };

  // An item for the next runs, from the bag or from the tank
  UIManager.prototype._addVaultButton = function (actions, source, key, item) {
    var self = this, g = this.game;
    if (!IS.Lessons.open(g, 'base') || g.isDailyRun || g.isShortRun || item.isStarter) return;
    var full = g.meta.vault.length >= g.getVaultCapacity();
    var btn = gearButton('once bag-vault-btn', full ? say('Сейф полон') : say('В сейф'), function () {
      if (!g.stashItemToVault(source, key).ok) return;
      IS.Lessons.used(g, 'base');
      self._gearChanged();
      self.addLog(say('В сейфе: {name}', { name: item.name }));
    });
    btn.title = full ? say('Место добавляет база в главном меню') : say('Вещь останется для следующих рейдов');
    btn.disabled = full;
    actions.appendChild(btn);
  };

  UIManager.prototype._renderWornItem = function (slotId) {
    var self = this, p = this.game.player, item = p.equipment[slotId];
    if (!item) {
      document.getElementById('gear-pick').className = 'gear-pick';
      document.getElementById('gear-pick').innerHTML = '';
      return;
    }
    if (slotId !== 'cannon') {
      this._addVaultButton(this._gearPanel(item, '<em>' + say('Надето') + '</em><span>' + itemWords(item) + '</span>', null), 'equip', slotId, item);
      return;
    }

    // The cannon: ten marks of sharpening, five runes, one button for both
    var lvl = item.temper || 0;
    var asked = IS.WEAPON_RUNES.find(function (r) { return r.id === self.runeAsked && r.id !== item.rune; });
    var set = IS.WEAPON_RUNES.find(function (r) { return r.id === item.rune; });
    var shown = asked || set;
    var marks = '';
    for (var i = 0; i < 10; i++) marks += '<i' + (i < lvl ? ' class="on"' : '') + '></i>';
    var actions = this._gearPanel(item, '<span class="' + (asked ? 'gp-asked' : 'gp-own') + '">' + (shown ? shown.word : itemWords(item)) + '</span>', null,
      '<div class="gp-marks" title="' + (lvl ? say('+{n}% урона', { n: lvl * IS.TEMPER_DMG_PCT }) : say('Пушка не усилена')) + '">' + marks + '</div>');

    var cost = asked ? asked.cost : p.getWeaponTemperCost();
    var btn = gearButton('primary-btn', asked ? priced(say('Вставить'), cost)
      : (lvl >= 10 ? say('Усилена') : priced(say('Усилить'), cost)), function () {
      if (asked ? !p.socketWeaponRune(asked.id) : !p.temperEquippedCannon()) return;
      if (asked) IS.Sound.playLootDrop('rare');
      else IS.Sound.playLevelUp();
      self.lastEquippedSlot = 'cannon';
      self.runeAsked = null;
      self.gearPick = 'cannon';
      self.renderCommandCenter();
      self.updateHud(true);
    });
    btn.id = 'btn-temper-weapon';
    btn.setAttribute('data-advice', asked ? 'rune:' + asked.id : 'temper');
    btn.disabled = p.gold < cost || (!asked && lvl >= 10);
    actions.appendChild(btn);
    this._addVaultButton(actions.parentNode, 'equip', slotId, item); // beside the name: the row below is full

    var runes = document.createElement('div');
    runes.className = 'gp-runes';
    runes.id = 'wf-runes';
    IS.WEAPON_RUNES.forEach(function (rune) {
      var on = rune.id === item.rune;
      var chip = document.createElement('button');
      chip.className = 'rune-chip' + (on ? ' active' : '') + (rune === asked ? ' chosen' : '');
      chip.setAttribute('data-rune', rune.id);
      chip.setAttribute('aria-label', rune.name);
      if (rune !== asked) chip.setAttribute('data-advice', 'rune:' + rune.id);
      chip.title = rune.name + ': ' + rune.desc;
      chip.innerHTML = IS.Icons.rune(rune.id, '');
      chip.onclick = function () {
        self.runeAsked = on || rune === asked ? null : rune.id;
        self.gearPick = 'cannon';
        self.renderCommandCenter();
      };
      runes.appendChild(chip);
    });
    actions.appendChild(runes);
  };

  UIManager.prototype._hasBagUpgrade = function (p) {
    for (var i = 0; i < p.inventory.length; i++) {
      var it = p.inventory[i];
      if (this.game.isStronger(it)) return true;
    }
    return false;
  };

  UIManager.prototype.equipAllBest = function () {
    var p = this.game.player;
    var slots = ['cannon', 'hull', 'tracks', 'relic'];
    var changed = 0;
    for (var s = 0; s < slots.length; s++) {
      var slotId = slots[s];
      var bestIdx = -1;
      var bestScore = IS.Loot.getItemScore(p.equipment[slotId]);
      for (var i = 0; i < p.inventory.length; i++) {
        var it = p.inventory[i];
        if (it.slot === slotId) {
          var sc = IS.Loot.getItemScore(it);
          if (sc > bestScore && this.game.isStronger(it)) { bestScore = sc; bestIdx = i; }
        }
      }
      if (bestIdx !== -1) {
        p.equipItem(bestIdx);
        changed++;
      }
    }
    return changed;
  };

  // ==================== FORGE ====================
  UIManager.prototype.renderForge = function () {
    var self = this, g = this.game, p = g.player;
    document.getElementById('forge-gold-val').textContent = p.gold;

    var old = this._raisable();
    if (this.forgeTab === 'raise' && !old.length) { this.forgeTab = 'shop'; this.forgePick = null; }
    this._renderTabs(g.getUpgradeAdvice());

    // One red button: what is broken most, then a better item, else the way on
    var advice = 'next';
    var prices = g.getForgePrices(), eagle = g._eagleOnFloor(g.map.floor + 1);
    var tankPart = p.hp / p.stats.maxHp, eaglePart = eagle.hp / eagle.max;
    if (tankPart < 0.4 && p.gold >= prices.repairTank) advice = 'tank';
    else if (eaglePart < 0.4 && p.gold >= prices.healEagle) advice = 'eagle';
    var fix = document.getElementById('forge-fix'), kits = '';
    for (var k = 0; k < p.maxFlaskCharges; k++) kits += IS.Icons.bare('ui_repair', 'forge-kit' + (k < p.flaskCharges ? '' : ' spent'));
    fix.innerHTML = '';
    fix.appendChild(this._repairCard(say('Танк'), IS.Icons.classPortrait(p.classId, 'fix-pic'), tankPart, kits, g.tankNeedsRepair(), prices.repairTank, advice === 'tank', function () { g.forgeRepairTank(); }));
    fix.appendChild(this._repairCard(say('Орёл'), '<img class="fix-pic" src="assets/icons/item_eagle.png" alt="">', eaglePart, '', g.eagleNeedsRepair(), prices.healEagle, advice === 'eagle', function () { g.forgeHealEagle(); }));
    if (this.forgeTab === 'raise') { if (this._renderRaise(old, advice === 'next')) advice = 'pick'; }
    else if (this._renderGoods(prices, advice === 'next')) advice = 'pick';
    document.getElementById('btn-forge-next').classList.toggle('primary-btn', advice === 'next');
  };

  UIManager.prototype._repairCard = function (name, picture, part, extra, broken, price, red, repair) {
    var self = this, card = document.createElement('div');
    card.className = 'fix-card';
    card.innerHTML = '<div class="fix-view">' + picture + '</div><div class="fix-body"><div class="fix-name"><b>' + name + '</b>' + extra + '</div>' +
      '<div class="fix-bar"><i class="' + (part > 0.66 ? 'good' : (part > 0.33 ? 'worn' : 'bad')) + '" style="width:' + Math.round(part * 100) + '%"></i></div></div>';
    var action = document.createElement('span');
    action.className = 'fix-whole'; // a full bar says it all
    if (broken) {
      action = gearButton('fix-btn' + (red ? ' primary-btn' : ''), priced(say('Починить'), price), function () { repair(); self.renderForge(); });
      action.disabled = this.game.player.gold < price;
    }
    card.querySelector('.fix-body').appendChild(action);
    return card;
  };

  function priced(word, price) { return word + '&nbsp;' + priceHtml(price); }

  function priceHtml(price) { return '<span class="gold-text">' + price + '&nbsp;●</span>'; }

  // A cell of the forge: a picture and a price
  UIManager.prototype._forgeCell = function (cls, picture, name, price, pick) {
    var self = this, cell = document.createElement('button');
    cell.className = 'forge-cell ' + cls + (this.forgePick === pick ? ' chosen' : '') + (this.game.player.gold < price ? ' poor' : '');
    cell.setAttribute('aria-label', name);
    cell.innerHTML = picture + priceHtml(price);
    cell.onclick = function () { self.forgePick = pick; self.renderForge(); };
    return cell;
  };

  var AGAIN = '<svg class="item-picture" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6M20 4v7h-7"/></svg>';

  // Four goods, the chest and other goods. Returns whether the button of the panel is the red one
  UIManager.prototype._renderGoods = function (prices, mayAdvise) {
    var self = this, g = this.game, p = g.player, room = p.inventory.length < p.maxInventory;
    var found = this.forgePick && p.inventory.indexOf(this.forgePick) !== -1 ? this.forgePick : null;
    if (!found && this.forgePick !== 'chest' && g.shopItems.indexOf(this.forgePick) === -1) {
      var better = g.shopItems.filter(function (it) { return g.isStronger(it); });
      this.forgePick = better.filter(function (it) { return p.gold >= g.getItemPrice(it); })[0] || better[0] || g.shopItems[0] || 'chest';
    }
    var box = document.getElementById('forge-goods');
    box.className = 'forge-goods';
    box.innerHTML = '';
    for (var i = 0; i < 4; i++) {
      var good = g.shopItems[i];
      if (good) {
        // The arrow of the panel, on every item: no need to open them one by one. Equal ones have none
        var sign = g.compareToWorn(good).sign;
        var mark = sign > 0 ? '<i class="better">▲</i>' : (sign < 0 ? '<i class="worse">▼</i>' : '');
        box.appendChild(this._forgeCell('rarity-' + good.rarity, IS.Icons.itemPicture(good) + mark,
          good.name + (sign > 0 ? say(', лучше надетой') : (sign < 0 ? say(', хуже надетой') : '')), g.getItemPrice(good), good));
      } else box.appendChild(document.createElement('span')).className = 'forge-cell sold';
    }
    var chestArt = '<img class="item-picture" src="assets/icons/item_chest.png" alt="">';
    var chest = this._forgeCell('of-chest', chestArt, say('Сундук контрабандиста'), prices.gamble, 'chest');
    chest.classList.toggle('chosen', this.forgePick === 'chest' || !!found);
    box.appendChild(chest);
    var other = this._forgeCell('of-other', AGAIN, say('Другие товары'), prices.refresh, null);
    other.title = say('Другие товары');
    other.disabled = p.gold < prices.refresh;
    other.onclick = function () { g.forgeRefreshShop(); self.forgePick = null; self.renderForge(); };
    box.appendChild(other);

    var item = this.forgePick, actions, red = false, full = '<em class="worse">' + say('Рюкзак полон') + '</em>';
    var sellWeak = function () {
      return gearButton('forge-buy', say('Продать слабое'), function () { g.salvageJunk(); self.renderForge(); });
    };
    if (item === 'chest') {
      var panel = document.getElementById('forge-pick');
      panel.className = 'gear-pick of-chest';
      panel.innerHTML = '<div class="gp-picture">' + chestArt + '</div><div class="gp-body"><div class="gp-text"><b>' + say('Сундук контрабандиста') + '</b>' +
        (room ? '<em>' + say('Случайная вещь') + '</em>' : full) + '</div><div class="gp-actions"></div></div>';
      actions = panel.querySelector('.gp-actions');
      if (!room && g.hasJunk()) { actions.appendChild(sellWeak()); return false; }
      var openBtn = gearButton('once forge-buy', priced(say('Открыть'), prices.gamble), function () {
        self.forgePick = g.forgeGamble() || 'chest';
        self.renderForge();
      });
      openBtn.disabled = !room || p.gold < prices.gamble;
      actions.appendChild(openBtn);
      return false;
    }
    var worn = p.equipment[item.slot], better = g.isStronger(item);
    actions = this._gearPanel(item, room || found ? this._changeWords(item) : full, worn, '', 'forge-pick');
    if (found) {
      red = mayAdvise && better;
      actions.appendChild(gearButton('once forge-buy' + (red ? ' primary-btn' : ''), say('Надеть'), function () {
        p.equipItem(p.inventory.indexOf(item));
        IS.Sound.playLootDrop(item.rarity);
        g.saveRun();
        self.forgePick = 'chest';
        self.hideTooltip();
        self.renderForge();
      }));
      return red;
    }
    if (!room && g.hasJunk()) { actions.appendChild(sellWeak()); return false; }
    var price = g.getItemPrice(item), can = room && p.gold >= price;
    red = mayAdvise && can && better;
    var buy = gearButton('once forge-buy' + (red ? ' primary-btn' : ''), priced(say('Купить'), price), function () {
      g.buyShopItem(g.shopItems.indexOf(item));
      self.forgePick = null;
      self.hideTooltip();
      self.renderForge();
    });
    buy.disabled = !can;
    actions.appendChild(buy);
    return red;
  };

  // Worn items of the last circle: the forge brings them to the strength of this floor
  UIManager.prototype._renderRaise = function (slots, mayAdvise) {
    var self = this, g = this.game, p = g.player;
    if (slots.indexOf(this.forgePick) === -1) {
      this.forgePick = slots.filter(function (slot) { return p.gold >= g.getRaisePrice(p.equipment[slot]); })[0] || slots[0];
    }
    var box = document.getElementById('forge-goods');
    box.className = 'forge-goods raise';
    box.innerHTML = '';
    slots.forEach(function (slot) {
      var worn = p.equipment[slot];
      box.appendChild(self._forgeCell('rarity-' + worn.rarity, IS.Icons.itemPicture(worn), worn.name, g.getRaisePrice(worn), slot));
    });
    var pick = this.forgePick, item = p.equipment[pick], price = g.getRaisePrice(item), can = p.gold >= price;
    var after = IS.Loot.scaleItem(JSON.parse(JSON.stringify(item)), item, g.getPowerLevel());
    var actions = this._gearPanel(after, '<em class="better">▲ ' + say('Станет сильнее') + '</em><span>' + itemWords(item) + '</span>', item, '', 'forge-pick');
    var btn = gearButton('once forge-buy' + (mayAdvise && can ? ' primary-btn' : ''), priced(say('Усилить'), price), function () {
      g.forgeRaiseItem(pick);
      self.hideTooltip();
      self.renderForge();
    });
    btn.disabled = !can;
    actions.appendChild(btn);
    return mayAdvise && can;
  };

  // ==================== HINTS OF ITEMS ====================
  // Two items in one table: what differs stands first and is coloured, what is the same is dim
  UIManager.prototype._buildCompareBox = function (item, worn) {
    var p = this.game.player, rar = IS.RARITIES[item.rarity], raised = worn.uid === item.uid;
    var full = function (it) { return it.name + (it.temper ? ' +' + it.temper : ''); };
    // The set of the item, with how many pieces there will be
    var own = IS.ITEM_SETS[item.setId], had = IS.ITEM_SETS[worn.setId], setLine = '', pieces = 0;
    if (own) {
      pieces = (p.stats.setCounts[item.setId] || 0) + (own === had ? 0 : 1);
      setLine = '<div class="tt-set-title" style="color:' + own.color + '">' + IS.Icons.set(item.setId, 'xs') + own.name + ' ' + pieces + '/4</div>';
    }
    var html = '<div class="tooltip-box tt-compare rarity-' + item.rarity + '">' +
      '<div class="tt-name" style="color:' + rar.color + '">' + full(item) + '</div>' +
      '<div class="tt-type">' + rar.label + ' · ' + IS.SLOTS[item.slot].label + ' · ' + say('уровень {n}', { n: item.level }) + setLine + '</div>' +
      '<table><tr><th></th><th>' + (raised ? say('Станет') : say('Эта')) + '</th><th>' + (raised ? say('Сейчас') : say('Надета')) + '</th></tr>';
    IS.Loot.compareItems(item, worn).rows.forEach(function (r) {
      var cls = r.worth > 0 ? 'up' : (r.worth < 0 ? 'down' : 'same');
      html += '<tr class="' + cls + '"><td>' + r.label + '</td><td>' + (r.worth > 0 ? '▲ ' : (r.worth < 0 ? '▼ ' : '')) + r.now + '</td><td>' + r.before + '</td></tr>';
    });
    html += '</table>';
    // What has no number: the special power, the rune, the set. Only what differs
    var line = function (now, before) {
      if (now === before) return;
      if (now) html += '<div class="tt-swap up">▲ ' + now + '</div>';
      if (before) html += '<div class="tt-swap down">▼ ' + say('Пропадёт: {what}', { what: before }) + '</div>';
    };
    var rune = function (it) { var r = IS.WEAPON_RUNES.find(function (x) { return x.id === it.rune; }); return r ? r.name : ''; };
    line(item.uniqueDesc, worn.uniqueDesc);
    line(rune(item), rune(worn));
    if (own !== had) {
      line(own && pieces === 2 ? own.bonus2Desc : (own && pieces === 4 ? own.bonus4Desc : ''), '');
      line('', had && had.name);
    }
    if (item.full) html += '<div class="tt-swap">' + say('Из сейфа: растёт с этажами до уровня {n}', { n: item.full.level }) + '</div>';
    return html + '</div>';
  };

  UIManager.prototype._buildTooltipBox = function (item, tagText) {
    var rar = IS.RARITIES[item.rarity];
    var html = '<div class="tooltip-box rarity-' + item.rarity + '">';
    if (tagText) html += '<div class="tt-tag">' + tagText + '</div>';
    var dName = item.name + (item.temper ? (' +' + item.temper) : '');
    html += '<div class="tt-name" style="color:' + rar.color + '">' + dName + '</div>';
    html += '<div class="tt-type">' + rar.label + ' · ' + IS.SLOTS[item.slot].label + ' · ' + say('уровень {n}', { n: item.level }) + '</div>';
    html += '<div class="tt-main-stat">' + IS.Loot.getItemPrimarySummary(item) + '</div>';
    if (item.full) html += '<div class="tt-type">' + say('Из сейфа: растёт с этажами до уровня {n}', { n: item.full.level }) + '</div>';
    html += this._weaponClassPill(item);

    if (item.slot === 'cannon') {
      if (item.rune) {
        var rm = IS.WEAPON_RUNES.find(function (r) { return r.id === item.rune; });
        if (rm) html += '<div class="tt-affix" style="color:' + rm.color + '">' + IS.Icons.rune(rm.id, 'xs') + ' ' + rm.name + '</div>';
      }
      if (item.stats.splash) html += '<div class="tt-affix">• ' + say('Радиус взрыва: {n}', { n: item.stats.splash }) + '</div>';
      if (item.stats.pierce) html += '<div class="tt-affix">• ' + say('Пробитие: +{n}', { n: item.stats.pierce }) + '</div>';
      if (item.stats.chainLightning) html += '<div class="tt-affix">• ' + say('Цепная молния, целей: {n}', { n: item.stats.chainLightning }) + '</div>';
      if (item.stats.burn) html += '<div class="tt-affix">• ' + say('Поджигает врагов и кусты') + '</div>';
      if (item.stats.chill) html += '<div class="tt-affix">• ' + say('Холод: замедляет на 45%') + '</div>';
      if (item.stats.acid) html += '<div class="tt-affix">• ' + say('Кислота: +22% урона по врагу') + '</div>';
      if (item.stats.knockback) html += '<div class="tt-affix">• ' + say('Отбрасывает врагов') + '</div>';
    }

    for (var i = 0; i < (item.affixes || []).length; i++) {
      html += '<div class="tt-affix">✦ ' + item.affixes[i].text + '</div>';
    }
    if (item.uniqueDesc) {
      html += '<div class="tt-unique-effect">★ ' + item.uniqueDesc + '</div>';
    }

    // Equipment Set bonus breakdown (2/4 & 4/4)
    if (item.setId && IS.ITEM_SETS && IS.ITEM_SETS[item.setId]) {
      var sDef = IS.ITEM_SETS[item.setId];
      var eqCnt = (this.game.player && this.game.player.stats && this.game.player.stats.setCounts && this.game.player.stats.setCounts[item.setId]) || 0;
      html += '<div class="tt-set-block">';
      html += '<div class="tt-set-title" style="color:' + sDef.color + '">' + IS.Icons.set(item.setId, 'xs') + sDef.name + ' (' + eqCnt + '/4)</div>';
      html += '<div class="tt-set-line' + (eqCnt >= 2 ? ' active' : '') + '"><b>(2) ' + sDef.bonus2Title + ':</b> ' + sDef.bonus2Desc + '</div>';
      html += '<div class="tt-set-line' + (eqCnt >= 4 ? ' active' : '') + '"><b>(4) ' + sDef.bonus4Title + ':</b> ' + sDef.bonus4Desc + '</div>';
      html += '</div>';
    }

    html += '<div class="tt-footer"><span>' + say('Продажа: {n} ●', { n: Math.max(4, Math.round(item.value * 0.38)) }) + '</span></div>';
    html += '</div>';
    return html;
  };

  UIManager.prototype.showSetTooltip = function (setId, count, ev) {
    var sDef = IS.ITEM_SETS && IS.ITEM_SETS[setId];
    if (!sDef) return;
    var html =
      '<div class="tooltip-box" style="border-color:' + sDef.color + '">' +
        '<div class="tt-name" style="color:' + sDef.color + '">' + IS.Icons.set(setId, 'sm') + sDef.name + ' (' + count + '/4)</div>' +
        '<div class="tt-type">' + say('Комплект из 4 вещей') + '</div>' +
        '<div class="tt-set-line' + (count >= 2 ? ' active' : '') + '"><b>(2) ' + sDef.bonus2Title + ':</b> ' + sDef.bonus2Desc + '</div>' +
        '<div class="tt-set-line' + (count >= 4 ? ' active' : '') + '" style="margin-top:5px"><b>(4) ' + sDef.bonus4Title + ':</b> ' + sDef.bonus4Desc + '</div>' +
      '</div>';
    this.els.tooltip.className = '';
    this.els.tooltip.innerHTML = html;
    this.moveTooltip(ev);
  };

  UIManager.prototype.showTooltip = function (item, equippedCompare, ev) {
    var html = equippedCompare ? this._buildCompareBox(item, equippedCompare) : this._buildTooltipBox(item, say('Надето'));
    this.els.tooltip.className = '';
    this.els.tooltip.innerHTML = html;
    this.moveTooltip(ev);
  };

  // Over the panel, so that it does not cover the words it explains; beside the mouse if there is no room
  UIManager.prototype._tooltipAbove = function (box, ev) {
    var tt = this.els.tooltip, size = tt.getBoundingClientRect(), at = box.getBoundingClientRect();
    if (at.top - size.height < 18) return this.moveTooltip(ev);
    tt.style.left = Math.max(10, Math.min(at.left, window.innerWidth - size.width - 10)) + 'px';
    tt.style.top = at.top - size.height - 8 + 'px';
  };

  UIManager.prototype.moveTooltip = function (ev) {
    var tt = this.els.tooltip;
    var pad = 16;
    var x = ev.clientX + pad;
    var y = ev.clientY + pad;
    var rect = tt.getBoundingClientRect();
    if (x + rect.width > window.innerWidth - 10) x = Math.max(10, ev.clientX - rect.width - pad);
    if (y + rect.height > window.innerHeight - 10) y = Math.max(10, ev.clientY - rect.height - pad);
    tt.style.left = x + 'px';
    tt.style.top = y + 'px';
  };

  UIManager.prototype.hideTooltip = function () {
    this.els.tooltip.classList.add('hidden');
  };

  // ==================== CUBE, ARSENAL CODEX, VAULT & BASE UPGRADES ====================
  UIManager.prototype._emptyCube = function () {
    this.cubeItems = [];     // up to two items lying in the cube
    this.cubeBranch = 0;     // which of the two outcomes of an evolution
    this.cubeMade = null;    // the item that has just come out
    this.cubeRecipes = false;
  };

  // Two that would give nothing new are no pair: the second one would be lost for nothing
  function canMelt(a, b) {
    return a !== b && a.slot === b.slot && !!(IS.Loot.findFusionRecipe(a, b) || IS.Loot.meltGains(a, b));
  }

  // Worn items and the bag by kind; the kind that lies in the cube goes first
  UIManager.prototype._cubeEntries = function () {
    var p = this.game.player, first = this.cubeItems[0];
    var worn = GEAR_SLOTS.map(function (s) { return p.equipment[s]; }).filter(Boolean);
    return worn.concat(p.inventory).map(function (item) {
      return { item: item, worn: p.equipment[item.slot] === item, kind: first && first.slot === item.slot ? -1 : GEAR_SLOTS.indexOf(item.slot), score: IS.Loot.getItemScore(item) };
    }).sort(function (a, b) { return a.kind - b.kind || b.worn - a.worn || b.score - a.score; });
  };

  UIManager.prototype._putInCube = function (item) {
    var at = this.cubeItems.indexOf(item), first = this.cubeItems[0];
    if (at !== -1) this.cubeItems.splice(at, 1);
    else if (first && canMelt(first, item)) this.cubeItems = [first, item];
    else this.cubeItems = [item];
    this.cubeBranch = 0;
    this.cubeMade = null;
    this.renderCommandCenter();
  };

  UIManager.prototype._meltCube = function () {
    var p = this.game.player;
    var refs = this.cubeItems.map(function (item) {
      return p.equipment[item.slot] === item ? { source: 'equip', key: item.slot } : { source: 'bag', key: p.inventory.indexOf(item) };
    });
    var res = this.game.fuseCubeItems(refs[0], refs[1], this.cubeBranch);
    if (!res.ok) return;
    this._emptyCube();
    this.cubeMade = res.item;
    this.cubeFlash = true;
    this.hideTooltip();
    this.renderCommandCenter();
    this.updateHud(true);
  };

  UIManager.prototype.renderCubeTab = function () {
    var self = this, g = this.game, p = g.player;
    if (!p) return;
    var entries = this._cubeEntries();
    var owned = function (item) { return entries.some(function (e) { return e.item === item; }); };
    this.cubeItems = this.cubeItems.filter(owned);
    if (this.cubeMade && !owned(this.cubeMade)) this.cubeMade = null;
    var first = this.cubeItems[0], second = this.cubeItems[1];
    var recipe = second && IS.Loot.findFusionRecipe(first, second);
    var forge = g.getBaseUpgradeLevel('forge');
    var out = second && IS.Loot.previewFusion(first, second, forge, this.cubeBranch);
    var pane = document.getElementById('cmd-pane-cube');
    pane.classList.toggle('recipes-open', this.cubeRecipes);
    pane.classList.toggle('cube-ready', !!(out || this.cubeMade));

    // Two places above, the outcome below
    pane.querySelectorAll('.cube-in').forEach(function (el, i) {
      var item = self.cubeItems[i];
      el.className = 'cube-in gear-tile' + (item ? ' rarity-' + item.rarity : ' hole');
      el.innerHTML = item ? IS.Icons.itemPicture(item) : '';
      el.disabled = !item;
      el.onclick = function () { self._putInCube(item); };
    });
    var outBox = document.getElementById('cube-out');
    outBox.innerHTML = '';
    if (recipe) {
      recipe.branches.forEach(function (branch, i) {
        var btn = document.createElement('button');
        btn.className = 'cube-branch' + (i === self.cubeBranch ? ' chosen' : '');
        btn.innerHTML = '<span class="gear-tile rarity-mythic">' + IS.Icons.itemPicture(out) + '</span>' + branch.name;
        btn.onclick = function () {
          self.cubeBranch = i;
          self.renderCommandCenter();
        };
        outBox.appendChild(btn);
      });
    } else {
      var shown = out || this.cubeMade;
      outBox.innerHTML = '<span class="gear-tile' + (shown ? ' rarity-' + shown.rarity : ' hole') + (this.cubeFlash ? ' made' : '') + '">' + (shown ? IS.Icons.itemPicture(shown) : '') + '</span>';
    }

    this.cubeFlash = false;

    // The bag together with the worn items
    var bag = document.getElementById('cube-bag');
    bag.innerHTML = '';
    var pair = false;
    entries.forEach(function (entry) {
      var item = entry.item, inside = self.cubeItems.indexOf(item) !== -1;
      var fits = !!first && canMelt(first, item);
      if (fits) pair = true;
      var evolves = fits && !!IS.Loot.findFusionRecipe(first, item);
      var tile = document.createElement('button');
      tile.className = 'gear-tile rarity-' + item.rarity + (inside || item === self.cubeMade ? ' chosen' : (first && !fits ? ' dim' : '')) + (evolves && !inside ? ' evolves' : '');
      tile.setAttribute('aria-label', item.name + (entry.worn ? say(', надето') : ''));
      tile.innerHTML = IS.Icons.itemPicture(item) + (entry.worn ? '<i class="on-tank">✓</i>' : '');
      tile.onclick = function () { self._putInCube(item); };
      bag.appendChild(tile);
    });
    for (var free = entries.length; free < p.maxInventory; free++) {
      var cell = document.createElement('span');
      cell.className = 'gear-tile free';
      bag.appendChild(cell);
    }

    document.getElementById('btn-cube-clear').classList.toggle('hidden', !first || this.cubeRecipes);
    document.getElementById('btn-cube-recipes').textContent = this.cubeRecipes ? say('Назад') : say('Рецепты');
    if (this.cubeRecipes) return this._renderRecipes(entries);

    if (out) {
      var best = Math.max(IS.Loot.getItemScore(first), IS.Loot.getItemScore(second));
      var note = recipe ? '<span>' + recipe.branches[this.cubeBranch].word + '</span>'
        : (IS.Loot.getItemScore(out) > best ? '<em class="better">▲ ' + say('Сильнее обеих') + '</em>' : '') + '<span>' + itemWords(out) + '</span>';
      this._gearPanel(out, note, null, '', 'cube-pick', recipe && recipe.name)
        .appendChild(gearButton('once primary-btn', say('Переплавить'), function () { self._meltCube(); })).id = 'btn-cube-fuse';
    } else if (first) {
      this._gearPanel(first, '<em>' + (pair ? say('Выберите вторую вещь') : say('Пары для неё пока нет')) + '</em>', null, '', 'cube-pick');
    } else if (this.cubeMade) {
      var made = this.cubeMade, worn = p.equipment[made.slot], isWorn = worn === made;
      var better = this.game.isStronger(made);
      var actions = this._gearPanel(made, isWorn ? '<em>' + say('Надето') + '</em>' : (better ? '<em class="better">▲ ' + say('Лучше надетой') + '</em>' : '<em>' + say('Лежит в рюкзаке') + '</em>'), isWorn ? null : worn, '', 'cube-pick');
      if (!isWorn) actions.appendChild(gearButton('once' + (better ? ' primary-btn' : ''), say('Надеть'), function () { self._wearFromBag(made); }));
    } else {
      var box = document.getElementById('cube-pick');
      box.className = 'gear-pick';
      box.innerHTML = '<p class="gp-empty">' + say('Две вещи одного вида станут одной, сильнее') + '</p>';
    }
  };

  // Five evolutions in pictures: bright is what the player has, a press puts both cannons in the cube
  UIManager.prototype._renderRecipes = function (entries) {
    var self = this;
    var list = document.getElementById('cube-recipes');
    list.innerHTML = '';
    IS.FUSION_RECIPES.forEach(function (recipe) {
      var pair = recipe.inputs.map(function (style) {
        var found = entries.filter(function (e) { return e.item.slot === 'cannon' && e.item.style === style && !e.item.recipeId; });
        return found.length ? found[0].item : null;
      });
      var ready = !!(pair[0] && pair[1]);
      var pics = recipe.inputs.map(function (style, i) {
        var weapon = IS.WEAPON_UNLOCKS.find(function (w) { return w.style === style; });
        return '<span class="gear-tile' + (pair[i] ? '' : ' dim') + '">' + IS.Icons.itemPicture({ slot: 'cannon', style: style, name: weapon.name }) + '</span>';
      });
      var row = document.createElement('button');
      row.className = 'recipe-row' + (ready ? ' ready' : '');
      row.disabled = !ready;
      row.innerHTML = pics[0] + '<i>+</i>' + pics[1] + '<i>=</i><span class="gear-tile' + (ready ? ' rarity-mythic' : ' dim') + '">' +
        IS.Icons.itemPicture({ slot: 'cannon', recipeId: recipe.id, name: recipe.name }) + '</span><b>' + recipe.name + '</b>';
      row.onclick = function () {
        self._emptyCube();
        self.cubeItems = pair;
        self.renderCommandCenter();
      };
      list.appendChild(row);
    });
  };

  // ==================== BASE AND VAULT IN THE MENU ====================
  UIManager.prototype._renderHome = function () {
    var self = this, g = this.game, meta = g.meta;
    var base = document.getElementById('home-base'), vault = document.getElementById('home-vault');
    base.innerHTML = '';
    IS.BASE_UPGRADES.forEach(function (def) {
      var lvl = meta.baseUpgrades[def.id] || 0, pips = '', card = document.createElement('div');
      for (var i = 0; i < def.maxLevel; i++) pips += '<div class="upg-pip' + (i < lvl ? ' filled' : '') + '"></div>';
      card.className = 'home-card';
      card.title = def.more || '';
      card.innerHTML = IS.Icons.base(def.id, 'home-pic') + '<b class="home-name">' + def.name + '</b><span class="home-desc">' + def.desc + '</span><div class="upg-pips">' + pips + '</div>';
      if (lvl >= def.maxLevel) card.insertAdjacentHTML('beforeend', '<span class="home-done">' + say('Построено') + '</span>');
      else {
        var price = def.gloryCost[lvl];
        var btn = gearButton('', price + glorySign(), function () {
          if (!g.upgradeBasePart(def.id)) return;
          self.renderTitleScreen();
          var again = document.querySelector('[data-base="' + def.id + '"]');
          if (again) again.focus({ preventScroll: true });
        });
        btn.className = 'home-buy';
        btn.setAttribute('data-base', def.id);
        btn.setAttribute('aria-label', say('Улучшить: {name}, цена: {n}', { name: def.name, n: price }));
        btn.disabled = meta.glory < price;
        card.appendChild(btn);
      }
      base.appendChild(card);
    });

    vault.innerHTML = '';
    var places = Math.max(g.getVaultCapacity(), meta.vault.length);
    for (var i = 0; i < places; i++) vault.appendChild(this._vaultCell(meta.vault[i], i));
    this._renderEagles();
  };

  // The metals of the Eagle, from the first one that a contract has opened. A closed one names its contract
  UIManager.prototype._renderEagles = function () {
    var self = this, g = this.game, row = document.getElementById('eagle-row'), box = document.getElementById('home-eagles');
    var open = function (e) { return !e.id || IS.Contracts.has(g.meta, 'eagle', e.id); };
    var any = IS.EAGLES.some(open), asked = IS.eagle(this.askedEagle);
    box.classList.toggle('hidden', !any);
    row.innerHTML = '';
    if (!any || this.menuStep !== 'home') return;
    var worn = IS.eagle(g.meta.eagle), by = asked && IS.CONTRACTS.find(function (c) { return c.reward.eagle === asked.id; });
    document.getElementById('eagle-note').textContent = by ? say('Контракт: {what}', { what: by.text }) : worn ? worn.name : say('Обычный Орёл');
    [{ id: '', name: say('Обычный Орёл') }].concat(IS.EAGLES).forEach(function (e) {
      var btn = document.createElement('button'), chosen = g.meta.eagle === e.id;
      btn.className = 'paint-btn eagle-btn' + (chosen ? ' selected' : '') + (open(e) ? '' : ' locked') + (asked === e ? ' asked' : '');
      btn.setAttribute('data-metal', e.id);
      btn.setAttribute('aria-pressed', chosen ? 'true' : 'false');
      btn.setAttribute('aria-label', e.name);
      btn.title = e.name;
      btn.innerHTML = '<canvas width="240" height="240"></canvas>';
      btn.onclick = function () {
        self.askedEagle = IS.Contracts.chooseEagle(g, e.id) ? null : e.id;
        self._renderEagles();
        document.querySelector('[data-metal="' + e.id + '"]').focus({ preventScroll: true });
      };
      row.appendChild(btn);
    });
    var draw = function () {
      row.querySelectorAll('canvas').forEach(function (cv) { drawEagle(cv, cv.parentNode.getAttribute('data-metal')); });
    };
    this._drawAsLoaded('home', draw);
    IS.Sprites.whenLarge(['eagle'], function () { if (row.offsetParent) draw(); });
  };

  UIManager.prototype._vaultCell = function (item, idx) {
    var self = this, g = this.game, cell = document.createElement(item ? 'button' : 'span');
    if (!item) {
      cell.className = 'home-cell free';
      cell.textContent = say('Место в сейфе');
      return cell;
    }
    // A cannon waits here for its own tank
    var waits = !IS.fitsTank(item, g.meta.selectedClass), taken = item.take && !waits;
    cell.className = 'home-cell rarity-' + item.rarity + (taken ? ' taken' : '');
    cell.disabled = waits;
    cell.setAttribute('aria-pressed', !!taken);
    cell.setAttribute('aria-label', item.name + (waits ? '. ' + IS.getWeaponClass(item.style).name : ''));
    cell.title = item.name + ': ' + IS.Loot.getItemPrimarySummary(item);
    cell.innerHTML = '<span class="home-item">' + IS.Icons.itemPicture(item) + '</span><span class="home-cell-text"><b>' + item.name + '</b><em>' + (waits ? IS.Icons.classPortrait(IS.getWeaponClass(item.style).id, 'home-owner') : taken ? say('В рейд') : say('В сейфе')) + '</em></span>';
    cell.onclick = function () {
      g.toggleVaultItem(idx);
      IS.Sound.playEquip();
      self._renderHome();
      document.getElementById('home-vault').children[idx].focus({ preventScroll: true });
    };
    return cell;
  };

  // ==================== TANK AND CREW TABS ====================
  // Upgrades, branches and trophies are pictures; the panel says in words what the chosen one does
  UIManager.prototype._renderTankTab = function () {
    var self = this, g = this.game, p = g.player, PT = IS.PassiveTree;
    var open = g.isSystemUnlocked('tree');
    var pick = this.tankPick || (this.tankPick = this._firstTankPick(open));
    this.respecConfirmUntil = 0;

    function card(cls, kind, id, html) {
      var btn = document.createElement('button');
      btn.className = 'tank-card ' + cls + (pick.kind === kind && pick.id === id ? ' chosen' : '');
      btn.innerHTML = html;
      btn.onclick = function () {
        self.tankPick = { kind: kind, id: id };
        self.renderCommandCenter();
      };
      return btn;
    }
    function fill(boxId, cards) {
      var box = document.getElementById(boxId);
      box.innerHTML = '';
      cards.forEach(function (c) { box.appendChild(c); });
      return box;
    }

    fill('tank-upgrade-grid', IS.TANK_UPGRADES.map(function (def) {
      var btn = card('upgrade-card', 'up', def.id, IS.Icons.tankUpgrade(def.id, 'tank-card-pic') +
        '<span class="tank-card-body"><b>' + def.name + '</b><span class="upg-pips">' + pipsHtml(p.upgrades[def.id] || 0, def.maxLevel) + '</span></span>');
      btn.setAttribute('data-advice', 'upgrade:' + def.id);
      return btn;
    }));

    var roads = fill('tank-roads', open ? PT.ROADS.map(function (road) {
      var done = road.steps.filter(function (id) { return p.treeNodes[id]; }).length;
      return card('road-card', 'road', road.id, IS.Icons.bare(road.icon, 'tank-card-pic') +
        '<span class="tank-card-body"><b>' + road.name + '</b><span class="upg-pips">' + pipsHtml(done, road.steps.length) + '</span></span>');
    }) : []);
    roads.classList.toggle('hidden', !open);
    var look = document.getElementById('tank-look');
    look.classList.toggle('hidden', open);
    look.innerHTML = open ? '' : IS.Icons.classPortrait(p.classId, 'gear-portrait');

    document.getElementById('tank-top').classList.toggle('hidden', !open && !p.trophies.length);
    var points = document.getElementById('tree-points-badge');
    points.classList.toggle('hidden', !open);
    points.textContent = say('Очки: {n}', { n: p.treePoints });
    points.setAttribute('data-advice', 'tree');
    fill('trophy-strip', p.trophies.map(function (id) {
      var btn = card('trophy-btn', 'trophy', id, IS.Icons.trophy(id, 'tank-card-pic'));
      btn.setAttribute('aria-label', IS.trophy(id).name);
      return btn;
    }));
    var reset = document.getElementById('btn-respec-tree');
    reset.classList.toggle('hidden', !open || p.getSpentTreePoints() <= 0);
    reset.disabled = p.gold < IS.TREE_RESET_COST;
    reset.innerHTML = priced(say('Сбросить'), IS.TREE_RESET_COST);

    this._renderTankPick(pick);
  };

  // Something is always chosen: the advice, then the branch of this tank, then the first upgrade
  UIManager.prototype._firstTankPick = function (open) {
    var g = this.game, p = g.player, advice = g.getUpgradeAdvice();
    if (advice && /^upgrade:/.test(advice.key)) return { kind: 'up', id: advice.key.slice(8) };
    if (!open) return { kind: 'up', id: IS.TANK_UPGRADES[0].id };
    var own = { paladin: 'armor', pyro: 'blast', techno: 'turret', cryo_sniper: 'crit' }[p.classId];
    var best = null, bestScore = -1;
    IS.PassiveTree.ROADS.forEach(function (road) {
      var done = road.steps.filter(function (id) { return p.treeNodes[id]; }).length;
      var score = done === road.steps.length ? -1 : done + (road.id === own ? 0.5 : 0);
      if (score > bestScore) { best = road; bestScore = score; }
    });
    return { kind: 'road', id: (best || IS.PassiveTree.ROADS[0]).id };
  };

  UIManager.prototype._renderTankPick = function (pick) {
    var self = this, g = this.game, p = g.player, PT = IS.PassiveTree;
    var art, name, text, button = null, note = '';
    if (pick.kind === 'up') {
      var def = IS.TANK_UPGRADES.find(function (u) { return u.id === pick.id; });
      var cost = p.getUpgradeCost(def.id);
      art = IS.Icons.tankUpgrade(def.id, 'tank-pick-pic');
      name = def.name;
      text = '<span>' + def.desc + '</span>';
      if ((p.upgrades[def.id] || 0) >= def.maxLevel) note = say('Улучшено до конца');
      else {
        button = gearButton('primary-btn', priced(say('Улучшить'), cost), function () {
          if (g.upgradeTankPart(def.id)) self.renderCommandCenter();
        });
        button.disabled = p.gold < cost;
      }
    } else if (pick.kind === 'road') {
      var road = PT.ROADS.find(function (r) { return r.id === pick.id; });
      var step = PT.nextStep(p.treeNodes, road);
      art = IS.Icons.bare(road.icon, 'tank-pick-pic');
      name = road.name;
      text = step ? '<span class="tr-good" title="' + PT.NODE_MAP[step].desc + '">▲ ' + PT.stepText(road, step) + '</span>' : '';
      if (step !== road.key) text += '<span title="' + PT.NODE_MAP[road.key].desc + '">' + (step ? say('В конце: {what}', { what: road.end }) : PT.stepText(road, road.key)) + '</span>';
      if (!step) note = say('Изучено до конца');
      else if (p.treePoints <= 0) note = say('Очко даст новый уровень или босс');
      else {
        button = gearButton('primary-btn', say('Изучить'), function () {
          if (!p.allocateTreeNode(step)) return;
          IS.Sound.playLevelUp();
          if (step === road.key) self.showBanner(say('Ветка «{name}» изучена', { name: road.name }), 'unique');
          self.renderCommandCenter();
          self.updateHud(true);
        });
      }
    } else {
      var t = IS.trophy(pick.id);
      art = IS.Icons.trophy(t.id, 'tank-pick-pic on-black');
      name = t.name;
      text = trophyTextHtml(t, p.trophies.filter(function (o) { return o !== t.id; }));
    }
    var box = document.getElementById('tank-pick');
    box.innerHTML = '<div class="gp-picture">' + art + '</div><div class="gp-text"><b>' + name + '</b>' + text + '</div><div class="gp-actions">' + (note ? '<em>' + note + '</em>' : '') + '</div>';
    if (button) box.querySelector('.gp-actions').appendChild(button);
  };

  // Only those who are in the crew; the tank stands in the rest of the row. A mark fills up as the man learns
  UIManager.prototype._renderCrew = function () {
    var self = this, g = this.game, p = g.player, grid = document.getElementById('crew-grid');
    var asked = this.crewPick, called = false;
    grid.innerHTML = '';
    grid.classList.toggle('choosing', !!asked);

    function manCard(def, marks, button) {
      var card = document.createElement('div');
      card.className = 'crew-man';
      card.innerHTML = '<div class="crew-face">' + '<img class="art-icon crew-photo" src="' + IS.Icons.crewSrc(def) + '" alt="" draggable="false">' + '<div class="crew-tricks"></div></div>' +
        '<div class="crew-words"><b title="' + def.role + '">' + def.name + '</b><span>' + def.passiveDesc + '</span></div>' + marks;
      card.appendChild(button);
      return card;
    }
    function open(def, tier) {
      self.crewPick = { id: def.id, tier: tier };
      self.renderCommandCenter();
    }

    if (asked) {
      var man = g.crewList().find(function (d) { return d.id === asked.id; });
      var back = function () { self.crewPick = null; self.renderCommandCenter(); };
      grid.appendChild(manCard(man, '', gearButton('', say('Назад'), back)));
      man.perks[asked.tier].options.forEach(function (opt) {
        opt = IS.gunPerk(opt, p.stats.cannonStyle);
        var btn = document.createElement('button');
        btn.className = 'tank-card trick-card' + (p.crew[man.id][asked.tier] === opt.id ? ' chosen' : '');
        btn.innerHTML = IS.Icons.trick(opt.art || opt.id, 'trick-pic') + '<b>' + opt.name + '</b><span>' + opt.desc + '</span>';
        btn.onclick = function () { if (g.selectCrewPerk(man.id, asked.tier, opt.id)) back(); };
        grid.appendChild(btn);
      });
      return;
    }

    var crew = g.crewList().filter(function (def) { return g.isCrewUnlocked(def.id); });
    crew.forEach(function (def) {
      var m = p.crew[def.id], ranks = IS.CREW_RANKS, button, marks = '';
      var free = ['tier1', 'tier2'].find(function (t) { return m.level >= def.perks[t].reqLevel && !m[t]; });
      for (var k = 0; k < ranks.length; k++) {
        var part = k === m.level ? Math.min(100, Math.round(m.xp / m.xpToNext * 100)) : 0;
        marks += '<div class="upg-pip' + (k < m.level ? ' filled' : '') + '"' + (part ? ' style="background:linear-gradient(90deg,#b87c1e ' + part + '%,#140d0c ' + part + '%)"' : '') + '></div>';
      }
      if (free) {
        // One red button at a time: the next one lights up after this choice
        button = gearButton(called ? '' : 'primary-btn', say('Новый навык'), function () { open(def, free); });
        if (!called) button.setAttribute('data-advice', 'perk');
        called = true;
      } else {
        var cost = p.getCrewTrainCost(def.id);
        button = gearButton('', priced(say('Учить'), cost), function () {
          if (g.trainCrewMember(def.id)) self.renderCommandCenter();
        });
        button.disabled = p.gold < cost;
        button.setAttribute('data-advice', 'train:' + def.id);
      }
      var card = manCard(def, '<div class="upg-pips" title="' + ranks[Math.min(ranks.length, m.level) - 1] + '">' + marks + '</div>', button);
      ['tier1', 'tier2'].forEach(function (t) {
        var opt = IS.gunPerk(IS.crewPerk(def.id, t, m[t]), p.stats.cannonStyle);
        if (!opt) return;
        var btn = document.createElement('button');
        btn.className = 'tank-card trophy-btn';
        btn.title = opt.name + ': ' + opt.desc;
        btn.setAttribute('aria-label', opt.name);
        btn.innerHTML = IS.Icons.trick(opt.art || opt.id, 'tank-card-pic');
        btn.onclick = function () { open(def, t); };
        card.querySelector('.crew-tricks').appendChild(btn);
      });
      grid.appendChild(card);
    });
    if (crew.length < IS.CREW_ROSTER.length) {
      var look = document.createElement('div');
      look.className = 'tank-look';
      look.style.setProperty('--free', IS.CREW_ROSTER.length - crew.length);
      look.innerHTML = IS.Icons.classPortrait(p.classId, 'gear-portrait');
      grid.appendChild(look);
    }
  };

  IS.UIManager = UIManager;
})(window.IronSanctuary);
