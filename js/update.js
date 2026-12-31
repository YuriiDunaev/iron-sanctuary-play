// A fresh game on return (specs/auto-update/): a phone keeps an old page alive for days.
// The version is in the addresses of the styles and scripts of the published page: game.js?v=2fbfd646
window.IronSanctuary = window.IronSanctuary || {};
(function (IS) {
  'use strict';

  var EVERY = 60000;        // ms between two questions to the web
  var AGAIN = 600000;       // the web may give the old page for so long after a publication
  var KEY = 'iron_sanctuary_update';

  function versions(list) {
    return list.filter(function (s) { return /\.(css|js)\?v=\w+$/.test(s); }).sort().join(' ');
  }

  function note(value) {
    try {
      if (value === undefined) return JSON.parse(sessionStorage.getItem(KEY) || 'null') || {};
      sessionStorage.setItem(KEY, JSON.stringify(value));
      return true;
    } catch (e) { return value === undefined ? {} : false; }
  }

  IS.Update = {
    fresh: '',              // the version that waits for a good moment

    init: function (game) {
      this.game = game;
      this.own = versions(Array.prototype.map.call(document.querySelectorAll('link[rel="stylesheet"], script[src]') || [],
        function (el) { return el.getAttribute('href') || el.getAttribute('src') || ''; }));
      if (!this.own || !/^http/.test(location.protocol)) return;
      var self = this, back = function () { if (!document.hidden) self.ask(); };
      document.addEventListener('visibilitychange', back);
      window.addEventListener('pageshow', function (ev) { if (ev.persisted) back(); });
      this.menuHere();
      this.ask();
    },

    ask: function () {
      var self = this, now = Date.now();
      if (this.fresh) { this.moment(); return; }
      if (this.askedAt && now - this.askedAt < EVERY) return;
      this.askedAt = now;
      fetch(location.pathname, { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (html) {
        var there = versions((html.match(/(?:src|href)="[^"]+"/g) || []).map(function (s) { return s.slice(s.indexOf('"') + 1, -1); }));
        var tried = note();
        if (!there || there === self.own || (tried.version === there && now - tried.at < AGAIN)) return;
        self.fresh = there;
        self.moment();
      }).catch(function () {}); // no network: the next return asks again
    },

    // Called when the main menu or the pause opens too. The other steps of the menu are a choice in progress
    moment: function () {
      if (!this.fresh || this.leaving) return;
      var g = this.game, ui = g.ui, fight = g.running && ui.paused;
      if (ui.covered || !ui.menuCame) return;
      if (!fight && (g.running || ui.menuStep !== 'main' || ui.els.titleScreen.classList.contains('hidden'))) return;
      if (!document.getElementById('settings-screen').classList.contains('hidden')) return;
      if (!this._saved(fight) || !note({ version: this.fresh, at: Date.now(), fight: fight, kind: g.runKind() })) return;
      this.leaving = true;
      location.reload();
    },

    // Reads the save back: the storage may be full or closed
    _saved: function (fight) {
      var g = this.game;
      try {
        g.saveMeta();
        if (localStorage.getItem('iron_sanctuary_meta') !== JSON.stringify(g.meta)) return false;
        if (!fight) return true;
        if (!g.saveRun()) return false;
        var run = g.getSavedRun();
        return !!run && run.floor === g.map.floor && g._isFloorStateValid(run.floorState, run.floor);
      } catch (e) { return false; }
    },

    // The first cover is gone: back to the fight that was broken off, still under the cover
    menuHere: function () {
      var g = this.game, was = note();
      if (!g || !g.ui.menuCame) return;
      if (!was.fight) { this.moment(); return; }
      was.fight = false;
      note(was);
      var kind = was.kind || (g.getSavedRun('big') ? 'big' : 'daily'); // an older page did not name it
      var run = g.getSavedRun(kind);
      if (!run || !run.player) return;
      g.ui._whenFieldIsHere(function () {
        g.resumeSavedRun(kind);
        if (!g.ui.isModalOpen()) g.ui.togglePause();
      });
    }
  };
})(window.IronSanctuary);
