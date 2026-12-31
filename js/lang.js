// The texts of the game (specs/languages/). Every text that a player can see goes through IS.say: the Russian text stands
// where it is used and will be the key of its translation.
window.IronSanctuary = window.IronSanctuary || {};
(function (IS) {
  'use strict';

  // The language (specs/english/): the one that was chosen. Without it Russian for a player with progress, who has always
  // played so, then the one of the device. It is kept at once: on the next visit a new player has progress too
  var KEY = 'iron_sanctuary_lang', NEAR = /^(ru|uk|be|kk)\b/i; // the devices whose owners read Russian
  var tables = IS.TABLES || {}, kept, played;
  try { kept = localStorage.getItem(KEY); played = !!localStorage.getItem('iron_sanctuary_meta'); } catch (e) {}
  if (!IS.LANG) {
    IS.LANG = kept === 'ru' || tables[kept] ? kept : played || !tables.en || NEAR.test(window.navigator && navigator.language || 'ru') ? 'ru' : 'en';
    IS.WORDS = tables[IS.LANG];
  }
  IS.TABLES = null; // the others are not needed

  // Gives false when the storage is closed
  IS.keepLang = function (lang) {
    try {
      localStorage.setItem(KEY, lang);
      return localStorage.getItem(KEY) === lang;
    } catch (e) { return false; }
  };
  IS.canPickLang = IS.keepLang(IS.LANG);

  function fill(text, put) {
    return put ? text.replace(/\{(\w+)\}/g, function (all, name) { return name in put ? put[name] : all; }) : text;
  }

  function own(text, about) { return IS.WORDS && (about && IS.WORDS[text + ' (' + about + ')'] || IS.WORDS[text]) || text; }

  // say('Этаж {n}', { n: 3 }). IS.WORDS: the table of another language, from the Russian text to its own.
  // about: for a word with two meanings, say('Открыть', null, 'новый танк'): each has a translation of its own
  IS.say = function (text, put, about) { return fill(own(text, about), put); };

  // For a table whose Russian text is needed too: it is only marked here, and goes through the door where it is shown
  IS.say.later = function (text) { return text; };
  IS.say.russian = fill;

  // The form that a number asks for: say.n('{n} снаряд|{n} снаряда|{n} снарядов', 3). A language gives as many forms as it
  // needs, in the order of Intl: one, two, few, many, other. In Russian a part of a whole takes the second one, "1.5 часа"
  var rules = new Intl.PluralRules(IS.LANG), kinds = IS.LANG === 'ru' ? ['one', 'few', 'many'] : ['zero', 'one', 'two', 'few', 'many', 'other'].filter(function (kind) {
    return rules.resolvedOptions().pluralCategories.indexOf(kind) !== -1;
  });
  IS.say.n = function (forms, n, shown) {
    var all = own(forms).split('|'), at = kinds.indexOf(rules.select(Math.abs(n)));
    return fill(all[at === -1 ? 1 : at] || all[all.length - 1], { n: shown === undefined ? n : shown });
  };

  // The one change of letters: the first one of a line, for words that also stand inside a phrase
  IS.say.line = function (text) { return text.charAt(0).toUpperCase() + text.slice(1); };

  // The page is written in Russian. In another language its texts change once, before the game starts
  if (IS.WORDS) {
    var walk = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT), told = ['title', 'alt', 'aria-label'];
    while (walk.nextNode()) {
      var text = walk.currentNode.data.trim();
      if (text && !/^(SCRIPT|STYLE)$/.test(walk.currentNode.parentNode.tagName)) walk.currentNode.data = walk.currentNode.data.replace(text, function () { return own(text); });
    }
    document.querySelectorAll('[title], [alt], [aria-label]').forEach(function (el) {
      told.forEach(function (name) { if (el.getAttribute(name)) el.setAttribute(name, own(el.getAttribute(name))); });
    });
    document.documentElement.lang = IS.LANG;
  }
})(window.IronSanctuary);
