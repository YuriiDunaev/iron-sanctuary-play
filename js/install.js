// The game as an app (specs/pwa/): the offer to install it on Android, and the copy for playing without a network.
// Only the installed game keeps a copy. sw.js gives it out, this file loads it: only here it is known that no fight goes on.
window.IronSanctuary = window.IronSanctuary || {};
(function (IS) {
  'use strict';
  var say = IS.say;

  var CACHE = 'tankonaut';  // the same names are in sw.js
  var KEPT = 'kept.json';   // the page and the list of its files, written when every file is there
  var NEWER = 'newer';
  var AT_ONCE = 4;

  function each(id, fn) { fn(document.getElementById(id)); }

  function mode(name) {
    return !!window.matchMedia && window.matchMedia('(display-mode: ' + name + ')').matches;
  }

  function address(name, hash) { return encodeURI(name) + '?v=' + hash; }

  function good(res) {
    if (!res.ok) throw new Error(res.status + ' ' + res.url);
    return res;
  }

  function hashOf(bytes) {
    return crypto.subtle.digest('SHA-256', bytes).then(function (sum) {
      return Array.prototype.map.call(new Uint8Array(sum, 0, 4), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    });
  }

  IS.Install = {
    app: false,             // opened from its icon
    full: false,            // without the bars of the system: nothing to switch on
    event: null,            // the right to install, given by the browser
    state: '',              // of the offer: 'going', 'done'

    init: function (game) {
      if (!window.location || !/^http/.test(location.protocol)) return; // opened from a file: nothing of this
      var self = this;
      this.game = game;
      this.full = !document.fullscreenElement && mode('fullscreen') && window.matchMedia('(pointer: coarse)').matches;
      this.app = this.full || mode('standalone') || navigator.standalone === true;
      each('install-go', function (el) { el.addEventListener('click', function () { self.press(); }); });
      each('install-no', function (el) { el.addEventListener('click', function () { self.refuse(); }); });
      ['set-install', 'btn-install'].forEach(function (id) {
        each(id, function (el) { el.addEventListener('click', function () { self.press(); }); });
      });
      window.addEventListener('beforeinstallprompt', function (ev) {
        if (!document.body.classList.contains('touch')) return; // a computer has its own button in the browser
        ev.preventDefault();
        self.event = ev;
        self.sync();
      });
      window.addEventListener('appinstalled', function () {
        self.event = null;
        self.state = 'done';
        self.sync();
        self.keep(); // the icon may be opened for the first time without a network
      });
      window.addEventListener('online', function () { if (self.app) self.keep(); });
      if (navigator.standalone === undefined) { // an iPhone goes by the tags of the page
        var link = document.createElement('link');
        link.rel = 'manifest';
        link.href = 'manifest.webmanifest';
        document.head.appendChild(link);
      }
      if (this.full) game.ui.syncSettings(); // the buttons of the full screen are there already
      if (this.app) this.keep();
    },

    // ---------- The offer ----------
    press: function () {
      var self = this, ev = this.event;
      if (!ev) return;
      this.event = null; // it asks only once, the browser may give another one
      Promise.resolve(ev.prompt()).then(function () { return ev.userChoice; }).then(function (choice) {
        if (choice.outcome !== 'accepted') self.refuse();
        else if (!self.state) self.state = 'going';
      }).catch(function () {}).then(function () { self.sync(); });
    },

    refuse: function () {
      this.game.meta.noInstall = true;
      this.game.saveMeta();
      this.sync();
    },

    // After a raid it lies on the picture of the end screen
    offerOn: function (box) {
      if (!this.game) return;
      this.state = '';
      box.closest('.end-panels').before(document.getElementById('install-offer'));
      this.sync();
    },

    sync: function () {
      var can = !!this.event, state = this.state, refused = this.game.meta.noInstall;
      each('install-offer', function (el) {
        el.classList.toggle('hidden', !state && (!can || refused));
        el.classList.toggle('told', !!state);
      });
      each('install-go', function (el) {
        el.disabled = !!state;
        el.querySelector('b').textContent = state === 'done' ? say('Игра установлена') : state ? say('Игра устанавливается') : say('Установить игру');
        el.querySelector('em').textContent = state === 'done' ? say('Значок уже на экране') : state ? say('Значок появится на экране') : say('Работает и без интернета');
      });
      ['set-install', 'btn-install'].forEach(function (id) {
        each(id, function (el) { el.classList.toggle('hidden', !can); });
      });
    },

    // ---------- The copy ----------
    keep: function () {
      var self = this;
      if (this.keeping || !navigator.serviceWorker || !window.caches || !window.crypto || !crypto.subtle) return;
      this.keeping = true;
      navigator.serviceWorker.register('sw.js').then(function () { return self._load(); })
        .catch(function () {}) // no network, no room: what is there stays, the next start goes on
        .then(function () { self.keeping = false; });
    },

    // Resolves when the menu or the pause is there and the game itself has all its pictures
    _calm: function () {
      var g = this.game;
      return new Promise(function (go) {
        (function look() {
          if (g.ui && g.ui.menuCame && !g.ui.covered && (!g.running || g.ui.paused) && IS.Sprites.progress() >= 1) go();
          else setTimeout(look, 500);
        })();
      });
    },

    _load: function () {
      var self = this, cache, files, page;
      return this._calm().then(function () {
        return Promise.all([caches.open(CACHE), fetch('files.json', { cache: 'no-store' }), fetch('./', { cache: 'no-store' })]);
      }).then(function (got) {
        cache = got[0];
        return Promise.all([good(got[1]).json(), good(got[2]).text(), cache.match(KEPT).then(function (r) { return r && r.json(); })]);
      }).then(function (got) {
        var was = got[2], found = /(?:src|href)="([^"?]+)\?v=(\w+)"/g, m;
        files = got[0];
        page = got[1];
        if (was && was.page === page && JSON.stringify(was.files) === JSON.stringify(files)) return;
        // In the minutes of a publication the web may give an old page with a new list
        while ((m = found.exec(page))) if (files[m[1]] !== m[2]) throw new Error('two versions');
        return cache.keys().then(function (keys) {
          var here = {}, names;
          keys.forEach(function (k) { here[k.url] = true; });
          names = Object.keys(files).filter(function (n) { return !here[new URL(address(n, files[n]), location.href).href]; });
          var next = function () {
            var name = names.pop();
            return name && self._calm().then(function () { return self._file(cache, name, files[name]); }).then(next);
          };
          return Promise.all(Array.from({ length: AT_ONCE }, next));
        }).then(function () { return self._finish(cache, page, files); });
      });
    },

    // The browser may have the picture already. A file of another version is asked for again by its version
    _file: function (cache, name, hash) {
      var own = address(name, hash);
      var take = function (url) {
        return fetch(url).then(good).then(function (res) {
          return res.arrayBuffer().then(function (bytes) {
            return hashOf(bytes).then(function (h) {
              return h === hash && new Response(bytes, { headers: { 'content-type': res.headers.get('content-type') || '' } });
            });
          });
        });
      };
      return take(/\.(js|css)$/.test(name) ? own : encodeURI(name)).then(function (res) { return res || take(own); }).then(function (res) {
        if (!res) throw new Error('another version of ' + name);
        return cache.put(own, res);
      });
    },

    _finish: function (cache, page, files) {
      return cache.put(KEPT, new Response(JSON.stringify({ page: page, files: files }))).then(function () {
        return cache.keys();
      }).then(function (keys) {
        var need = {};
        [KEPT].concat(Object.keys(files).map(function (n) { return address(n, files[n]); })).forEach(function (a) { need[new URL(a, location.href).href] = true; });
        return Promise.all(keys.filter(function (k) { return !need[k.url]; }).map(function (k) { return cache.delete(k); })); // NEWER too
      }).then(function () { return navigator.serviceWorker.ready; }).then(function (reg) { reg.active.postMessage('kept'); });
    }
  };
})(window.IronSanctuary);
