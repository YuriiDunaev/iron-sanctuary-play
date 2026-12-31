// The progress moves to the icon on the home screen of an iPhone (specs/pwa/).
// The icon has a storage of its own. When it is added, Safari gives it only the cookies of the page,
// so the saves lie there, packed, while the player follows the three steps.
window.IronSanctuary = window.IronSanctuary || {};
(function (IS) {
  'use strict';

  var NAME = 'tankonaut_move_';
  var RUNS = Object.keys(IS.RUN_SAVES).map(function (kind) { return IS.RUN_SAVES[kind]; }); // the big raid is the first
  var LANG = 'iron_sanctuary_lang'; // the icon has one of its own from its first moment: that is not progress
  var KEYS = ['iron_sanctuary_meta', 'iron_sanctuary_sound', LANG].concat(RUNS);
  var PART = 3500;          // characters: a browser keeps up to 4096 bytes in a cookie, with its name
  var HEAD = 16;            // the time, a point, the number of parts, a point
  var MOST = 8;             // cookies: the site takes 32,000 characters
  var STAY = 3600000;       // ms the copy stays in Safari: an older one would move old progress
  var KEEP = 7 * 24 * 3600; // s for the icon: it may be opened for the first time days later

  function put(i, value) {
    document.cookie = NAME + i + '=' + value + '; path=' + location.pathname.replace(/[^/]*$/, '') +
      '; max-age=' + (value ? KEEP : 0) + '; samesite=lax' + (location.protocol === 'https:' ? '; secure' : '');
  }

  // The first part begins with the time and the number of parts. An incomplete copy does not unpack
  function read() {
    var parts = {}, all = '', cookies = '';
    try { cookies = document.cookie || ''; } catch (e) {} // a closed frame: the game starts without them
    cookies.split('; ').forEach(function (c) {
      if (c.indexOf(NAME) === 0) parts[c.slice(NAME.length, c.indexOf('='))] = c.slice(c.indexOf('=') + 1);
    });
    var head = /^(\d+)\.(\d+)\.(.*)$/.exec(parts[0] || '');
    if (!head) return null;
    for (var i = 0; i < +head[2]; i++) {
      all += i ? parts[i] || '' : head[3];
    }
    return { at: +head[1], text: all };
  }

  function through(data, Stream) {
    return new Response(new Blob([data]).stream().pipeThrough(new Stream('gzip'))).arrayBuffer();
  }

  // gzip carries its own checksum: a damaged copy does not open
  function pack(saves) {
    return through(JSON.stringify(saves), window.CompressionStream).then(function (buf) {
      var s = '';
      new Uint8Array(buf).forEach(function (b) { s += String.fromCharCode(b); });
      return btoa(s).replace(/=+$/, '');
    });
  }

  function unpack(text) {
    return Promise.resolve().then(function () {
      var s = atob(text), bytes = new Uint8Array(s.length);
      for (var i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
      return through(bytes, window.DecompressionStream);
    }).then(function (buf) {
      var saves = JSON.parse(new TextDecoder().decode(buf));
      if (!JSON.parse(saves[KEYS[0]])) throw new Error('no profile');
      return saves;
    });
  }

  IS.HomeScreen = {
    // Safari gives the cookies to the icon since iOS 17.2; of other browsers it is not known
    moves: function () {
      var v = /Version\/(\d+)\.(\d+).* Safari\//.exec(navigator.userAgent || '');
      return !!v && (+v[1] > 17 || (+v[1] === 17 && +v[2] >= 2)) && !!window.CompressionStream && /^http/.test(location.protocol);
    },

    clear: function () { for (var i = 0; i < MOST; i++) put(i, ''); },

    // The clock of a page stands still in the background, so the age is looked at on every return
    expire: function () {
      var copy = navigator.standalone !== true && read();
      if (copy && Date.now() - copy.at >= STAY) this.clear();
    },

    // Called when the steps open. Gives what lies in the cookies: 'run' with the profile and every saved raid,
    // 'profile' when there is no raid or not all of them had room, or false
    leave: function (game) {
      var self = this, saves = {}, whole = true;
      var fits = function (text) { return text.length <= PART * MOST - HEAD; };
      // Too large: raids stay behind one by one, the big one last, and the profile moves alone
      var lighter = function (text) {
        var last = RUNS.filter(function (k) { return saves[k]; }).pop();
        if (fits(text) || !last) return text;
        saves[last] = null;
        whole = false;
        return pack(saves).then(lighter);
      };
      if (!this.moves()) return Promise.resolve(false);
      return Promise.resolve().then(function () {
        game.saveMeta();
        var run = !game.running || game.saveRun(); // from the pause: the fight as it stands now
        KEYS.forEach(function (k) { saves[k] = localStorage.getItem(k); });
        if (!run) { saves[IS.RUN_SAVES[game.runKind()]] = null; whole = false; }
        return pack(saves);
      }).then(lighter).then(function (text) {
        self.clear();
        if (!fits(text)) return false;
        var rest = Date.now() + '.' + Math.ceil((text.length + HEAD) / PART) + '.' + text;
        for (var i = 0; rest; i++) { put(i, rest.slice(0, PART)); rest = rest.slice(PART); }
        var there = read();
        if (!there || there.text !== text) { self.clear(); return false; }
        setTimeout(function () { self.expire(); }, STAY + 1000);
        return whole && RUNS.some(function (k) { return saves[k]; }) ? 'run' : 'profile';
      }).catch(function () { return false; });
    },

    // Called before the game reads its saves. Gives true when the start has to wait: then either the
    // page loads again with the progress, or start() is called
    take: function (start) {
      var self = this, copy, own;
      document.addEventListener('visibilitychange', function () { self.expire(); });
      this.expire();
      copy = navigator.standalone === true && read();
      if (!copy) return false;
      try { own = KEYS.some(function (k) { return k !== LANG && localStorage.getItem(k); }); } catch (e) { own = true; }
      if (own) { this.clear(); return false; }
      unpack(copy.text).then(function (saves) {
        try {
          KEYS.forEach(function (k) { if (saves[k]) localStorage.setItem(k, saves[k]); });
        } catch (e) { // all or nothing
          KEYS.forEach(function (k) { localStorage.removeItem(k); });
          throw e;
        }
        self.clear();
        location.reload(); // the sound has read its switches already
      }).catch(function () { self.clear(); start(); });
      return true;
    }
  };
})(window.IronSanctuary);
