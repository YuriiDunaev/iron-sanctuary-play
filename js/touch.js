// Playing with two thumbs (specs/touch-play/): the left one drives, the right one presses.
// The aim is written into game.mouse, so the turret, the skills and the camera work as with a mouse.
window.IronSanctuary = window.IronSanctuary || {};
(function (IS) {
  'use strict';

  var VIEW_H = 540;       // at least so much of the map fits in the height of a phone
  var STICK_R = 46;       // px of the screen: the base follows a thumb that goes further
  var DEAD = 10;          // px: a smaller move is a tremble, not a wish
  var TAP_MS = 280;
  var REACH = 520;        // automatic aim looks no further
  var KEEP = 0.75;        // another target must be so much nearer to take the aim over
  var EDGE = 24;          // an enemy half behind the edge of the screen is not a target yet

  var T = IS.Touch = {
    on: false,
    stick: null,          // { id, ox, oy, x, y } in px of the screen
    hand: null,           // the same for the aim by hand
    target: null,
    small: false,         // a phone or a tablet, also with a gamepad

    init: function (game) {
      this.game = game;
      var self = this;
      this.small = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      if (this.small) this.setOn(true);

      // The last used input decides
      window.addEventListener('pointerdown', function (ev) { self.setOn(ev.pointerType === 'touch'); }, true);
      window.addEventListener('pointermove', function (ev) { if (ev.pointerType === 'mouse') self.setOn(false); }, true);
      window.addEventListener('keydown', function () { self.setOn(false); }, true);
      // Browsers let the sound start when the finger goes up, not when it lands
      window.addEventListener('pointerup', function (ev) { if (ev.pointerType === 'touch') IS.Sound.init(); }, true);

      var canvas = game.canvas;
      canvas.addEventListener('touchstart', function (ev) { ev.preventDefault(); }, { passive: false }); // no mouse events after it
      canvas.addEventListener('pointerdown', function (ev) { if (ev.pointerType === 'touch') self.down(ev.pointerId, ev.clientX, ev.clientY); });
      window.addEventListener('pointermove', function (ev) { self.move(ev.pointerId, ev.clientX, ev.clientY); });
      window.addEventListener('pointerup', function (ev) { self.up(ev.pointerId, true); });
      window.addEventListener('pointercancel', function (ev) { self.up(ev.pointerId, false); });
      window.addEventListener('blur', function () { self.release(); });

      ['bottom-hud', 'top-hud', 'context-prompt', 'build-bar'].forEach(function (id) { self._pressButtons(document.getElementById(id)); });
      if (window.MutationObserver) {
        ['levelup-modal', 'trophy-modal', 'forge-modal', 'rift-modal', 'victory-modal', 'gameover-screen'].forEach(function (id) { self._guardChoice(document.getElementById(id)); });
      }
      document.getElementById('btn-map').addEventListener('click', function () { document.body.classList.toggle('map-open'); });

      // Two quick taps zoom the page on an iPhone. The second one is cancelled where there is nothing to press;
      // buttons keep it, a tap on them is a press (touch-action in styles.css forbids them the zoom)
      var tap = { at: -1000, x: 0, y: 0 };
      document.addEventListener('touchend', function (ev) {
        var t = ev.changedTouches[0], twice = ev.timeStamp - tap.at < 400 && Math.abs(t.clientX - tap.x) + Math.abs(t.clientY - tap.y) < 60;
        tap = { at: ev.timeStamp, x: t.clientX, y: t.clientY };
        var el = ev.target.closest ? ev.target : ev.target.parentNode; // Safari may name the text itself
        if (twice && ev.cancelable && !el.closest('button, a, input, select, label, .skill-slot')) ev.preventDefault();
      }, { passive: false });

      // A call or another tab: a phone may never come back to this page
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden || !self.on || !game.running) return;
        self.release();
        if (!game.ui.isModalOpen()) game.ui.togglePause();
        game.saveRun();
      });
    },

    // While one finger holds the stick, browsers send no click for the second one.
    // So a button answers to the touch, and the click of the browser is cancelled.
    _pressButtons: function (box) {
      var find = function (ev) { return ev.target.closest('button, .skill-slot'); };
      box.addEventListener('touchstart', function (ev) { if (find(ev)) ev.preventDefault(); }, { passive: false });
      box.addEventListener('pointerdown', function (ev) {
        var btn = ev.pointerType === 'touch' && find(ev);
        if (btn) btn.click();
      });
    },

    setOn: function (on) {
      if (on === this.on) return;
      this.on = on;
      this.release();
      document.body.classList.toggle('touch', on);
      this.game._onResize();
    },

    release: function () {
      this.stick = this.hand = this.target = null;
      this._show();
    },

    // How much smaller the picture is than the screen
    zoom: function (screenH) {
      return this.on || (IS.Gamepad.on && this.small) ? Math.min(1, screenH / VIEW_H) : 1;
    },

    // The fight needs the phone on its side
    upright: function () {
      return this.on && window.innerHeight > window.innerWidth;
    },

    down: function (id, x, y) {
      var side = x < window.innerWidth / 2 ? 'stick' : 'hand';
      if (this[side]) return;
      this[side] = { id: id, ox: x, oy: y, x: x, y: y, at: performance.now(), far: false };
      this._show();
    },

    move: function (id, x, y) {
      var f = this._finger(id);
      if (!f) return;
      f.x = x;
      f.y = y;
      var d = Math.hypot(x - f.ox, y - f.oy);
      if (d > DEAD) f.far = true;
      if (d > STICK_R) {
        f.ox = x - (x - f.ox) / d * STICK_R;
        f.oy = y - (y - f.oy) / d * STICK_R;
      }
      this._show();
    },

    up: function (id, tapped) {
      var f = this._finger(id), g = this.game;
      if (!f) return;
      if (this.stick === f) this.stick = null; else this.hand = null;
      this._show();
      if (tapped && !f.far && performance.now() - f.at < TAP_MS && g.buildMode && g.running && !g.ui.isModalOpen()) {
        g.placeFortification(f.x / g.zoom + g.camX, f.y / g.zoom + g.camY);
      }
    },

    _finger: function (id) {
      return this.stick && this.stick.id === id ? this.stick : (this.hand && this.hand.id === id ? this.hand : null);
    },

    _show: function () {
      var el = document.getElementById('touch-stick'), s = this.stick;
      el.classList.toggle('hidden', !s);
      if (!s) return;
      el.style.transform = 'translate(' + s.ox + 'px,' + s.oy + 'px)';
      el.firstElementChild.style.transform = 'translate(' + (s.x - s.ox) + 'px,' + (s.y - s.oy) + 'px)';
    },

    // Where the thumb pulls: a direction of length 1, or null
    pull: function (f) {
      if (!f) return null;
      var dx = f.x - f.ox, dy = f.y - f.oy, d = Math.hypot(dx, dy);
      return d > DEAD ? { x: dx / d, y: dy / d } : null;
    },

    // Called before the turret turns, for two thumbs on the glass and for a gamepad
    aim: function () {
      var g = this.game, p = g.player, pad = IS.Gamepad.on, dir = pad ? IS.Gamepad.hand : this.pull(this.hand), x, y;
      this.byHand = !!dir;
      if (dir) {
        this.target = null;
      } else {
        this.target = this._choose();
        if (this.target) {
          x = this.target.x;
          y = this.target.y;
        } else {
          dir = { x: Math.cos(p.hullAngle), y: Math.sin(p.hullAngle) };
        }
      }
      if (dir) {
        x = p.x + dir.x * 200;
        y = p.y + dir.y * 200;
      }
      if (pad && g.buildMode) {
        var at = IS.Gamepad.buildAt();
        x = at.x;
        y = at.y;
      }
      g.mouse.worldX = x;
      g.mouse.worldY = y;
      g.mouse.x = x - g.camX;
      g.mouse.y = y - g.camY;
    },

    // An enemy with a clear line, then an altar with one, then an enemy behind a wall
    _choose: function () {
      var g = this.game, p = g.player, kept = this.target;
      var best = null, bestCost = Infinity;
      var look = function (list, wall) {
        for (var i = 0; i < list.length; i++) {
          var o = list[i];
          if (!o || o.hp <= 0) continue;
          var sx = o.x - g.camX, sy = o.y - g.camY, d = IS.UTILS.dist(o.x, o.y, p.x, p.y);
          if (d > REACH || sx < EDGE || sy < EDGE || sx > g.viewW - EDGE || sy > g.viewH - EDGE) continue;
          if (g.map.hasLineOfSight(p.x, p.y, o.x, o.y) === wall) continue;
          var cost = (o === kept ? d * KEEP : d) + (g._wallStops(p.x, p.y, o.x, o.y) ? REACH : 0); // behind the wall of a shield bearer: last
          if (cost < bestCost) { bestCost = cost; best = o; }
        }
      };
      look(g.enemies, false);
      if (!best) look(g.altars, false);
      if (!best) look(g.enemies, true);
      return best;
    },

    // A window of choice opens under a thumb or a mouse that was pressing the fight: that is no choice.
    // Shots that go on move the moment when the window begins to answer, up to a second and a half
    _guardChoice: function (win) {
      var self = this, openedAt = 0, lastAt = 0, was = false;
      new window.MutationObserver(function () {
        var open = !win.classList.contains('hidden');
        if (open && !was) openedAt = lastAt = performance.now();
        was = open;
      }).observe(win, { attributes: true, attributeFilter: ['class'] });
      win.addEventListener('click', function (ev) {
        var now = ev.timeStamp; // of the press itself: the window may take long to draw
        if (!(self.on || IS.Gamepad.on || ev.detail) || now - lastAt >= 450 || now - openedAt >= 1500) return;
        if (ev.detail) lastAt = now;
        ev.stopPropagation();
        ev.preventDefault();
      }, true);
    },

    // Messages of the fight name no keys on a phone
    text: function (s) {
      return this.on && s ? s.replace(/\s*\[(?:[A-Z]|Tab|Esc)\]/g, '').replace(/: (?:[A-Z]|Tab)$/, '') : s;
    }
  };
})(window.IronSanctuary);
