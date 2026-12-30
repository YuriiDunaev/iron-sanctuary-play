// Playing with a gamepad (specs/gamepad/): the left stick drives, the right one aims, the buttons do what the keys do.
// The aim is the one of a phone (touch.js): it looks for a target itself while the right stick is let go.
window.IronSanctuary = window.IronSanctuary || {};
(function (IS) {
  'use strict';

  // The places of the buttons in the standard layout of browsers
  var A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, VIEW = 8, MENU = 9, UP = 12, DOWN = 13;
  var DEAD = 0.25;        // a worn stick does not return to the middle: a smaller move is none
  var WAKE = 0.5;         // a stick must go so far to take the play over from another input
  var PRESSED = 0.5;      // a trigger goes from 0 to 1
  var HOLD = 450;         // ms: a longer press is another wish
  var SKILLS = [RT, RB, LT, LB];
  // What a hand feels: [ms, heavy motor, light motor]. A stronger one is not cut short by a weaker one
  var BUZZ = { ram: [130, 0.35, 0.7], hit: [150, 0.4, 0.4], boss: [550, 1, 0.8] };
  var ORDER = ['ram', 'hit', 'boss'];
  var REST = 300;         // ms of stillness after a shake: under heavy fire it is a beat, not a drone
  var BUILD_AT = 62;      // px from the tank to the place of a building

  var P = IS.Gamepad = {
    on: false,
    index: null,          // the gamepad that was pressed last plays
    drive: null,          // directions of length 1, or null
    hand: null,

    init: function (game) {
      this.game = game;
      this.was = {};      // index -> what was pressed in the last frame
      this.holds = {};    // button -> { at, done }
      IS.PadSigns.init();
      var self = this, other = function (ev) { if (ev.isTrusted !== false) self.setOn(false); }; // B sends an Escape of its own
      window.addEventListener('gamepadconnected', function () { self._run(); });
      window.addEventListener('gamepaddisconnected', function (ev) {
        delete self.was[ev.gamepad.index];
        if (self.on && ev.gamepad.index === self.index) self._lost();
      });
      // The last used input decides
      window.addEventListener('keydown', other, true);
      window.addEventListener('pointerdown', other, true);
      window.addEventListener('pointermove', function (ev) {
        if (ev.pointerType === 'mouse' && (ev.movementX || ev.movementY)) other(ev); // a page that moves under a mouse is no input
      }, true);
      if (this._pads().length) this._run();
    },

    // Only gamepads with the standard layout: another one is not guessed
    _pads: function () {
      var list = navigator.getGamepads ? navigator.getGamepads() : [], out = [];
      for (var i = 0; i < list.length; i++) if (list[i] && list[i].connected && list[i].mapping === 'standard') out.push(list[i]);
      return out;
    },

    // A loop of its own, for the loop of the game stands still in the menu. No gamepad, no loop
    _run: function () {
      var self = this;
      if (this.raf) return;
      this.raf = requestAnimationFrame(function step() {
        var pads = self._pads();
        self.raf = pads.length ? requestAnimationFrame(step) : null;
        self.poll(pads, performance.now());
      });
    },

    setOn: function (on) {
      if (on === this.on) return;
      this.on = on;
      this.release();
      if (on) IS.Touch.setOn(false);
      if (on) this.game.ui.hideTooltip(); // what a mouse has left open names keys
      IS.Touch.target = null;
      if (!on) IS.PadMenu.leave();
      document.body.classList.toggle('pad', on);
      IS.PadSigns.show();
      this.game._onResize();
    },

    release: function () {
      this.drive = this.hand = null;
      this.holds = {};
    },

    // A short shake. more: 0 to 1, how much stronger than usual. Without a motor, or with the shaking off, nothing happens
    buzz: function (kind, more) {
      if (!this.on || this.game.meta.noShake) return;
      var self = this, now = performance.now(), rank = ORDER.indexOf(kind), b = BUZZ[kind];
      if (now < this.buzzEnd && rank <= this.buzzRank) return;
      var pad = this._pads().filter(function (p) { return p.index === self.index; })[0], motor = pad && pad.vibrationActuator;
      if (!motor || !motor.playEffect) return;
      this.buzzEnd = now + b[0] + REST;
      this.buzzRank = rank;
      var add = Math.min(1, more || 0) * 0.6;
      try {
        var done = motor.playEffect('dual-rumble', { startDelay: 0, duration: b[0], strongMagnitude: Math.min(1, b[1] + add), weakMagnitude: Math.min(1, b[2] + add) });
        if (done && done.catch) done.catch(function () {}); // a gamepad that cannot
      } catch (err) { /* a browser that cannot */ }
    },

    // Unplugged or an empty battery in a fight: the fight waits
    _lost: function () {
      var g = this.game;
      this.setOn(false);
      this.index = null;
      if (g.running && !g.ui.isModalOpen()) g.ui.togglePause();
    },

    _stick: function (pad, axis, dead) {
      var x = pad.axes[axis] || 0, y = pad.axes[axis + 1] || 0, d = Math.hypot(x, y);
      return d > dead ? { x: x / d, y: y / d } : null;
    },

    poll: function (pads, now) {
      var away = document.hidden || !document.hasFocus();
      for (var i = 0; i < pads.length; i++) {
        var pad = pads[i], first = !this.was[pad.index], was = this.was[pad.index] || [], is = [], fresh = [];
        for (var b = 0; b < pad.buttons.length; b++) {
          is[b] = pad.buttons[b].pressed || pad.buttons[b].value > PRESSED;
          if (is[b] && !was[b]) fresh.push(b);
        }
        this.was[pad.index] = is;
        if (away) continue; // what is pressed meanwhile counts as held: it has to be let go first
        // The press that has shown the gamepad to the page only wakes it
        var pushed = this._stick(pad, 0, WAKE) || this._stick(pad, 2, WAKE);
        if (fresh.length || (pushed && !(this.on && (this.drive || this.hand)))) { // two pushed sticks do not take turns
          if (pad.index !== this.index) this.release(); // what is held on the other one is over
          this.index = pad.index;
          this.setOn(true);
        }
        if (this.on && pad.index === this.index) this._play(pad, is, first ? [] : fresh, now);
      }
      if (away) this.release();
    },

    _play: function (pad, is, fresh, now) {
      var g = this.game, stood = !this.drive;
      this.drive = this._stick(pad, 0, DEAD);
      this.hand = this._stick(pad, 2, DEAD);
      if (fresh.length) IS.Sound.init();
      if (IS.PadMenu.step(pad, is, fresh, now) || !g.running || g.ui.isModalOpen()) return this.release();
      if (fresh.length || (stood && this.drive)) g._answerFloorStart(fresh.some(function (b) { return b !== MENU && b !== VIEW && b !== UP; }));
      for (var i = 0; i < fresh.length && !g.ui.isModalOpen(); i++) this._press(fresh[i], now);
      if (g.ui.isModalOpen()) return this.release(); // a window has just opened: a held button does nothing under it
      this._holds(is, now);
    },

    _press: function (b, now) {
      var g = this.game;
      if (b === MENU) return g.ui.togglePause();
      if (b === VIEW) return g.ui.openCommandCenter('gear');
      if (b === UP) return g.setBuildMode(!g.buildMode);
      if (g.buildMode && [A, B, LB, RB].indexOf(b) !== -1) return this._build(b);
      if (b === A) return g.castDash();
      if (b === B) return g.useFlask();
      if (b === X || b === Y || b === DOWN) { this.holds[b] = { at: now, done: false }; return; }
      var slot = SKILLS.indexOf(b);
      if (slot !== -1) g.castLoadoutSlot(slot);
    },

    _build: function (b) {
      var g = this.game, list = IS.BUILD_BLUEPRINTS;
      if (b === B) return g.setBuildMode(false);
      if (b === A) return g.placeFortification(g.mouse.worldX, g.mouse.worldY);
      var at = list.findIndex(function (bp) { return bp.id === g.selectedBlueprint; });
      g.selectBlueprint(list[(at + (b === RB ? 1 : list.length - 1)) % list.length].id);
    },

    // A short press puts the find on or gives the order; a long one sells it, changes the order, calls the boss.
    _holds: function (is, now) {
      var g = this.game;
      for (var key in this.holds) {
        var h = this.holds[key], b = +key;
        if (is[b] && !h.done && now - h.at >= HOLD) {
          h.done = true;
          if (b === X) g.sellNearestGroundItem();
          else if (b === Y) g.cycleCrewOrder();
          else g.triggerSiegeEarly();
        } else if (!is[b]) {
          delete this.holds[key];
          if (h.done) continue;
          if (b === X) g.equipNearestGroundItem();
          else if (b === Y) g.castCrewOrder();
          else if (g.time < g.siegeConfirmUntil) g.triggerSiegeEarly(); // "press once more", says the message after the long one
        }
      }
    },

    // The place for a building is in front of the tank: where the right stick shows, or where the hull looks
    buildAt: function () {
      var p = this.game.player;
      this.buildDir = this.hand || (p.isMoving || !this.buildDir ? { x: Math.cos(p.hullAngle), y: Math.sin(p.hullAngle) } : this.buildDir);
      return { x: p.x + this.buildDir.x * BUILD_AT, y: p.y + this.buildDir.y * BUILD_AT };
    }
  };
})(window.IronSanctuary);
