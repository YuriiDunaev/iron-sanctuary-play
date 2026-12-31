// Names of things from older saves (specs/languages/). They are Russian there and have no parts yet, so the parts are read
// from the words. Every adjective was masculine once, and the first word of a rare thing was drawn by lot.
window.IronSanctuary = window.IronSanctuary || {};
(function (IS) {
  'use strict';

  var LOT = /^(?:Гнев|Клык|Молот|Щит|Ужас|Коготь|Клинок|Гром|Оплот) (\S+)(?: · .+)?$/;
  var LOST = 'Цитадели'; // the word of a set that a thing without a set had once

  function starts(text, word) { return text.toLowerCase().indexOf(word.toLowerCase()) === 0; }

  IS.OldNames = {
    // The kind of a base that the name tells
    kind: function (item, bases) {
      var low = (item.name || '').toLowerCase(), base = bases.find(function (b) { return low.indexOf(b.name.toLowerCase()) !== -1; });
      return base && base.kind;
    },

    // The parts of the name. A unique thing of an older id, and a kind, are written into the thing itself
    read: function (item) {
      var P = IS.Loot.PARTS, full = item.name || '', star = full.indexOf('★ ') === 0, name = star ? full.slice(2) : full;
      var named = star ? { star: true } : {}, known = function (id) { return IS.Loot.UNIQUES.concat(IS.FUSION_RECIPES).some(function (u) { return (u.uniqueId || u.id) === id; }); };
      if (item.uniqueId) {
        var own = !known(item.uniqueId) && IS.Loot.UNIQUES.find(function (u) { return u.slot === item.slot && u.name === name; });
        if (own) item.uniqueId = own.uniqueId;
        if (!known(item.uniqueId)) named.own = name;
        return named;
      }
      if (item.isStarter || !name) return named;
      var base = P.baseOf(item);
      if (!item.kind) item.kind = base.kind || base.style;
      if (item.setId && IS.ITEM_SETS[item.setId]) return named;

      var word = function (list, text) { return list.find(function (x) { return x.text === text; }); };
      var lot = LOT.exec(name), second = lot ? lot[1] : starts(name, base.noun + ' ') && name.slice(base.noun.length + 1), end = word(P.RARE_SECOND, second);
      if (lot && (end || second === LOST)) named.end = P.rareEnd(base, end && end.id);
      else if (name === base.name) return named;
      else if (end) named.end = end.id;
      else {
        var pre = P.PREFIXES.find(function (x) { return x.text.split('|').some(function (form) { return starts(name, form + ' '); }); });
        var rest = pre ? name.slice(name.indexOf(' ') + 1) : '', tail = starts(rest, base.name) ? rest.slice(base.name.length + 1) : null;
        var whose = tail && word(P.SUFFIXES, tail);
        if (pre && (tail === '' || whose)) {
          named.pre = pre.id;
          if (whose) named.end = whose.id;
        } else named.own = name;
      }
      return named;
    }
  };
})(window.IronSanctuary);
