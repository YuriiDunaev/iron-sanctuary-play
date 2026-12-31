// The signs of the gamepad on the screen (specs/gamepad/): while it plays, a button stands wherever a key is named.
// Everything that names a key carries data-key, so a change of the input swaps the signs in place and no window is drawn anew.
window.IronSanctuary = window.IronSanctuary || {};
(function (IS) {
  'use strict';
  var say = IS.say;

  // The key a text names -> the button that does the same. A key that is not here has no button: its name just goes
  var BUTTON = {
    'WASD': 'L', 'Q': 'RB', 'E': 'LT', 'R': 'LB', 'F': 'B', 'V': 'Y', 'Z': 'X',
    'Tab': 'view', 'P': 'view', 'K': 'view', 'C': 'view', 'I': 'view', 'U': 'view', 'B': 'up', 'Esc': 'B'
  };
  var SPACE = say('Пробел'), RIGHT = say('ПКМ');
  BUTTON[SPACE] = 'A';
  BUTTON[RIGHT] = 'RT';
  BUTTON[say('ЛКМ')] = 'R';
  var plain = function (word) { return word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }; // "R.Click" in another language
  var NAMED = new RegExp('\\[(' + plain(SPACE) + '|' + plain(RIGHT) + '|WASD|Tab|Esc|[A-Z])\\]', 'g');
  var BARE = new RegExp(': (' + plain(SPACE) + '|Tab|[A-Z])(?=$|\\.)', 'g'); // a hint names its key without brackets, at the end of a sentence

  var CROSS = 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7z';
  var RING = '<circle class="ps-body" cx="12" cy="12" r="10.8"/>';
  var stick = function (letter) { return RING + '<circle class="ps-knob" cx="12" cy="12" r="6.8"/><text x="12" y="15.6">' + letter + '</text>'; };
  var DRAWN = {
    L: stick('L'),
    R: stick('R'),
    up: '<path class="ps-body" d="' + CROSS + '"/><path class="ps-fill" d="M9 9V2.5h6V9z"/>',
    down: '<path class="ps-body" d="' + CROSS + '"/><path class="ps-fill" d="M9 15v6.5h6V15z"/>',
    view: RING + '<path class="ps-line" d="M6.5 7H14v6H6.5zM10 11h7.5v6H10z"/>',
    menu: RING + '<path class="ps-line" d="M7 8.5h10M7 12h10M7 15.5h10"/>'
  };

  IS.PadSigns = {
    // The sign of a button: letters are text, the rest is drawn
    sign: function (name) {
      if (!name) return '';
      return DRAWN[name]
        ? '<svg class="pad-sign" viewBox="0 0 24 24" aria-hidden="true">' + DRAWN[name] + '</svg>'
        : '<span class="pad-sign ps-' + name + '">' + name + '</span>';
    },

    _inside: function (key, word) { return IS.Gamepad.on ? this.sign(BUTTON[key]) : word; },

    // A text for innerHTML (what comes in is safe already): the keys it names can be swapped later
    keys: function (html, bare) {
      var self = this, wrap = function (key, word) {
        return '<span data-key="' + key + '" data-word="' + word + '">' + self._inside(key, word) + '</span>';
      };
      html = html.replace(NAMED, function (word, key) { return wrap(key, word); });
      return bare ? html.replace(BARE, function (all, key) { return ': ' + wrap(key, key); }) : html;
    },

    // The key of an element that is there all the time. word: what it says to a keyboard
    put: function (el, key, word) {
      if (el.getAttribute('data-key') === key && el.getAttribute('data-word') === word) return;
      el.setAttribute('data-key', key);
      el.setAttribute('data-word', word);
      el.innerHTML = this._inside(key, word);
    },

    init: function () {
      var self = this;
      document.querySelectorAll('.skill-key, .hotkey-tag').forEach(function (el) { self.put(el, el.textContent, el.textContent); });
      document.querySelectorAll('[data-sign]').forEach(function (el) { el.innerHTML = el.getAttribute('data-sign').split(' ').map(self.sign).join(''); });
      document.querySelectorAll('#btn-settings-close, [id^="btn-"][id$="-back"]').forEach(function (el) {
        el.insertAdjacentHTML('afterbegin', '<span class="pad-only back-sign">' + self.sign('B') + '</span>');
      });
    },

    swap: function (root) {
      var self = this;
      root.querySelectorAll('[data-key]').forEach(function (el) { el.innerHTML = self._inside(el.getAttribute('data-key'), el.getAttribute('data-word')); });
    },

    // The input has changed
    show: function () {
      this.swap(document);
      var g = IS.Gamepad.game; // a phrase may be another one, not only its key
      if (g.ui.goalCardTeaches) g.ui.sayGoalGo();
      if (g.lessonHint) g.ui.showLessonHint(IS.Lessons.phrase(g.lessonHint.id));
    }
  };
})(window.IronSanctuary);
