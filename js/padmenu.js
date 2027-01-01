// Menus and windows with a gamepad (specs/gamepad/): a golden frame stands on a button, the stick or the cross
// moves it to the nearest one on that side, A presses it, B is Escape. The buttons themselves know nothing about it.
window.IronSanctuary = window.IronSanctuary || {};
(function (IS) {
  'use strict';

  var A = 0, B = 1, LB = 4, RB = 5, VIEW = 8, MENU = 9, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;
  // What lies over the screen, from the top down
  var WINDOWS = ['settings-screen', 'crew-recruit-banner', 'victory-modal', 'gameover-screen', 'title-screen', 'trophy-modal', 'levelup-modal', 'rift-modal', 'forge-modal', 'command-modal', 'pause-modal'];
  var PRESSABLE = 'button:not(:disabled), input[type=range]:not(:disabled), [tabindex="0"], .recipe-row.ready';
  var TABS = '.cmd-tab, .foe-tab:not([role="radio"])';
  var PUSH = 0.5;                        // the stick has to be pushed so far to move the frame
  var FIRST = 380, NEXT = 130;           // ms: a held side goes on by itself
  var STILL = 600;                       // ms on one place: then it shows what a mouse shows
  var LOOK = 150;                        // ms between two looks at a window where nothing is pressed
  var SCROLL = 14;                       // px a frame with the right stick pushed to the end
  var ROUND = 5;                         // px of the frame outside its button

  var M = IS.PadMenu = {
    root: null,         // the window under the frame
    at: null,           // the button under the frame
    since: 0,
    side: null,
    list: null,
    hovered: null,

    // The top open window, or null in a fight
    top: function () {
      if (IS.game.ui.covered) return null;
      for (var i = 0; i < WINDOWS.length; i++) {
        var el = document.getElementById(WINDOWS[i]);
        if (!el || !el.checkVisibility({ visibilityProperty: true })) continue; // the card of the crew hides under a pause
        if (el.id === 'crew-recruit-banner' && !IS.game.ui.crewCardOpen) continue; // only news over a fight
        return el;
      }
      return null;
    },

    // What can be pressed in it now. A list that scrolls gives its hidden part too, a closed panel gives nothing
    buttons: function (root) {
      return Array.prototype.filter.call(root.querySelectorAll(PRESSABLE), function (el) {
        var r = el.getBoundingClientRect();
        return r.width > 1 && r.height > 1 && el.checkVisibility({ visibilityProperty: true }) && getComputedStyle(el).pointerEvents !== 'none' &&
          !el.parentElement.closest('button');
      });
    },

    // The nearest one on that side: first those in line with it, then the others
    next: function (from, side, list) {
      var a = from.getBoundingClientRect(), best = null, bestCost = Infinity;
      var across = side === LEFT || side === RIGHT, sign = side === RIGHT || side === DOWN ? 1 : -1;
      list.forEach(function (el) {
        if (el === from) return;
        var b = el.getBoundingClientRect();
        var a1 = across ? a.left : a.top, a2 = across ? a.right : a.bottom, b1 = across ? b.left : b.top, b2 = across ? b.right : b.bottom;
        var c1 = across ? a.top : a.left, c2 = across ? a.bottom : a.right, d1 = across ? b.top : b.left, d2 = across ? b.bottom : b.right;
        var ahead = sign > 0 ? b1 - a2 : a1 - b2;
        // It has to lie further, not only to stick out: half of the smaller one may overlap
        if (ahead < -Math.min(a2 - a1, b2 - b1) / 2) return;
        var aside = Math.max(0, d1 - c2, c1 - d2);
        var cost = Math.max(0, ahead) + aside * 2.5 + (aside > 0 ? 40 : 0) + Math.abs((c1 + c2) - (d1 + d2)) / 2 * 0.15;
        if (cost < bestCost) { bestCost = cost; best = el; }
      });
      return best;
    },

    // A window drawn anew has other elements in the same places
    _place: function (el) {
      if (el.id) return { id: el.id };
      var box = el.parentElement.closest('[id]');
      return { box: box.id, no: this.buttons(box).indexOf(el) };
    },

    _again: function (list) {
      var p = this.place, el = p && document.getElementById(p.id || p.box);
      if (!el || !this.root.contains(el)) return null;
      if (p.box) {
        var inside = this.buttons(el);
        el = inside[Math.min(p.no, inside.length - 1)];
      }
      return list.indexOf(el) !== -1 ? el : null;
    },

    // Where the frame begins: on the button the menu gives the focus itself, in a window on what is chosen there.
    // The bright button comes after it, for it spends gold in the forge
    _main: function (list) {
      var on = document.activeElement, rest = list.filter(function (el) { return !el.matches(TABS + ', #close-command, #btn-close-cube'); });
      if (/screen$|^pause-modal$/.test(this.root.id) && list.indexOf(on) !== -1) return on;
      return ['.chosen', '.pick-card, .route-card', '.primary-btn', '*'].reduce(function (found, what) {
        return found || rest.find(function (el) { return el.matches(what); });
      }, null) || list[0] || null;
    },

    // A step of the menu and a tab are screens of their own
    _screen: function (root) {
      var ui = IS.game.ui;
      return root.id + (root.id === 'title-screen' ? ui.menuStep : root.id === 'command-modal' ? ui.commandTab : '');
    },

    // Once a frame, while the gamepad plays. True when a window takes the buttons
    step: function (pad, is, fresh, now) {
      var root = this.top();
      if (!root) { this.leave(); return false; }
      var screen = this._screen(root);
      if (root !== this.root || screen !== this.screen) {
        this.leave();
        this.root = root;
        this.screen = screen;
        this.place = null;
      }
      // The buttons are counted anew when something is pressed, and a few times a second: a window changes by itself too
      var idle = !fresh.length && this.side === null && Math.max(Math.abs(pad.axes[0] || 0), Math.abs(pad.axes[1] || 0)) <= PUSH;
      if (!idle || !this.list || !this.at || !this.at.isConnected || now - this.listedAt > LOOK) {
        this.list = this.buttons(root);
        this.listedAt = now;
        if (this.list.indexOf(this.at) === -1) this._stand(this._again(this.list) || this._main(this.list), now);
        this._sides(pad, is, fresh, this.list, now);
      }
      for (var i = 0; i < fresh.length && this.root; i++) this._press(fresh[i]);
      if (!this.root) return true;
      this._scroll(pad);
      if (this.at && !this.hovered && now - this.since > STILL) this._hover(this.at);
      this._draw();
      return true;
    },

    leave: function () {
      if (!this.root) return;
      this._hover(null);
      this.root = this.at = this.side = this.list = null;
      this._draw();
    },

    _stand: function (el, now) {
      this._hover(null);
      this.at = el;
      this.since = now;
      if (!el) return;
      this.place = this._place(el);
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    },

    _sides: function (pad, is, fresh, list, now) {
      var x = pad.axes[0] || 0, y = pad.axes[1] || 0, side = null;
      [UP, DOWN, LEFT, RIGHT].forEach(function (b) { if (is[b]) side = b; });
      if (side === null && Math.max(Math.abs(x), Math.abs(y)) > PUSH) side = Math.abs(x) > Math.abs(y) ? (x > 0 ? RIGHT : LEFT) : (y > 0 ? DOWN : UP);
      if (side === null || side !== this.side) {
        this.side = side;
        this.nextAt = now + FIRST;
        if (side === null) return;
      } else if (now < this.nextAt) return;
      else this.nextAt = now + NEXT;
      if (!this.at || this._slide(side)) return;
      var to = this.next(this.at, side, list);
      if (to) this._stand(to, now);
    },

    // A slider takes left and right until its end
    _slide: function (side) {
      var el = this.at;
      if (el.type !== 'range' || (side !== LEFT && side !== RIGHT)) return false;
      var was = el.value;
      if (side === RIGHT) el.stepUp(); else el.stepDown();
      if (el.value === was) return false;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },

    _press: function (b) {
      var ui = IS.game.ui;
      if (this.root.id === 'crew-recruit-banner' && performance.now() - ui.crewCardAt < 400) return;
      if (b === A && this.at) return this.at.click();
      if (b === B || (b === VIEW && this.root.id === 'command-modal') || (b === MENU && this.root.id === 'pause-modal')) return this._back();
      if (b !== LB && b !== RB) return;
      if (this.root.id === 'command-modal' && !ui.stopOpen) return ui.cycleCommandTab(b === RB ? 1 : -1);
      var tabs = this.buttons(this.root).filter(function (el) { return el.matches(TABS); });
      var on = tabs.findIndex(function (el) { return el.classList.contains('active') || el.classList.contains('selected') || el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-pressed') === 'true'; });
      if (tabs.length) tabs[(on + (b === RB ? 1 : tabs.length - 1)) % tabs.length].click();
    },

    // The order in which windows close is known to Escape already
    _back: function () {
      var close = this.root.id === 'crew-recruit-banner' && document.getElementById('btn-crb-close');
      if (close) return close.click();
      ['keydown', 'keyup'].forEach(function (type) {
        document.body.dispatchEvent(new KeyboardEvent(type, { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true }));
      });
    },

    _scroll: function (pad) {
      var y = pad.axes[3] || 0, el = this.at || this.root;
      if (Math.abs(y) < PUSH / 2) return;
      while (el && el !== document.body) {
        if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) { el.scrollTop += y * SCROLL; return; }
        el = el.parentElement;
      }
    },

    // What a mouse shows on hover. The buttons under a thing tell about the thing
    _hover: function (el) {
      var box = el && el.closest('.gear-pick');
      el = box && box.querySelector('.gp-picture') || el;
      if (this.hovered === el) return;
      var tell = function (to, type) {
        var r = to.getBoundingClientRect();
        to.dispatchEvent(new MouseEvent(type, { clientX: r.right - 8, clientY: r.top + 8 }));
      };
      if (this.hovered) {
        tell(this.hovered, 'mouseleave');
        IS.game.ui.hideTooltip(); // the element may have gone with its window
      }
      this.hovered = el;
      if (el) tell(el, 'mouseenter');
    },

    _draw: function () {
      var f = document.getElementById('pad-frame'), r = this.at && this.at.getBoundingClientRect();
      var seen = !!r && r.width > 1; // a press may have taken the button away; the next frame finds another one
      f.classList.toggle('hidden', !seen);
      if (!seen) return;
      f.classList.toggle('slides', this.at.tagName === 'INPUT');
      var side = this.at.classList.contains('word-btn') ? ROUND * 2 : ROUND; // a word has no edge of its own
      f.style.transform = 'translate(' + (r.left - side) + 'px,' + (r.top - ROUND) + 'px)';
      f.style.width = r.width + side * 2 + 'px';
      f.style.height = r.height + ROUND * 2 + 'px';
    }
  };
})(window.IronSanctuary);
