// PLUGG RACE — "Mes musiques": each player can pick music files from their own computer. They are kept in this
// browser only (IndexedDB), never uploaded, and play during that player's races instead of the generated music.
window.MySongs = (function () {
  'use strict';
  var list = [], db = null, cur = null, playing = false, last = -1, pool = null;
  // the game's own tracks per map (files in music/); the player's own songs, if any, take priority
  var MAPS = { tropique: ['broski', 'etage25'], train: ['terminal'], labo: ['plaines', 'discomfort'] };
  function open(cb) { if (db) return cb(db); try { var rq = indexedDB.open('plugg_songs', 1); rq.onupgradeneeded = function () { rq.result.createObjectStore('s', { autoIncrement: true }); }; rq.onsuccess = function () { db = rq.result; cb(db); }; rq.onerror = function () { cb(null); }; } catch (e) { cb(null); } }
  function load(done) { open(function (d) { if (!d) return done && done(); var out = [], tx = d.transaction('s', 'readonly'), cr = tx.objectStore('s').openCursor(); cr.onsuccess = function () { var c = cr.result; if (c) { out.push(c.value); c.continue(); } else { list = out; done && done(); } }; }); }
  function add(files, done) { open(function (d) { if (!d) return; var tx = d.transaction('s', 'readwrite'), st = tx.objectStore('s'); [].forEach.call(files, function (f) { st.add({ name: f.name, blob: f }); }); tx.oncomplete = function () { load(done); }; }); }
  function clear(done) { stop(); open(function (d) { if (!d) return; var tx = d.transaction('s', 'readwrite'); tx.objectStore('s').clear(); tx.oncomplete = function () { list = []; done && done(); }; }); }
  function playOne() {
    var L = pool || list; if (!L.length) return; var i = L.length > 1 ? (last + 1 + Math.floor(Math.random() * (L.length - 1))) % L.length : Math.floor(Math.random() * 1); last = i;
    var a = new Audio(pool ? 'music/' + L[i] + '.mp3' : URL.createObjectURL(L[i].blob)); a.crossOrigin = 'anonymous'; var ctx = window.Audio2 && Audio2.ctx && Audio2.ctx(), out = window.Audio2 && Audio2.musicOut && Audio2.musicOut();
    try { if (ctx && out) { var src = ctx.createMediaElementSource(a); src.connect(out); } } catch (e) { }
    a.onended = function () { if (playing) playOne(); }; a.play().catch(function () { }); if (cur) { cur.pause(); } cur = a;
  }
  function start(lvId) { pool = list.length ? null : (MAPS[lvId] || null); if (!list.length && !pool) return false; last = -1; playing = true; if (window.Audio2 && Audio2.duck) Audio2.duck(true); playOne(); return true; }
  function stop() { if (!playing) return; playing = false; if (cur) { cur.pause(); cur = null; } if (window.Audio2 && Audio2.duck) Audio2.duck(false); }
  load();
  return { add: add, clear: clear, start: start, stop: stop, count: function () { return list.length; }, playing: function () { return playing; }, reload: load };
})();
