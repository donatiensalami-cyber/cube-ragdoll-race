// Relay transport: when the page is served by the home relay server (launcher on the host's PC),
// everything goes through one WebSocket to that server. No WebRTC, so it works on any network.
// Same public API as net.js / net-room.js. Only active when window.RELAY_WS is set (injected by the server).
(function () {
  'use strict';
  if (!window.RELAY_WS) return;
  var Base = window.Net; // still used for solo (offline)
  var handlers = {};
  function emit(evt, a, b) { (handlers[evt] || []).slice().forEach(function (cb) { try { cb(a, b); } catch (e) { console.error(e); } }); }

  var N = { players: new Map(), isHost: false, id: null, roomCode: null, connected: false, isOffline: false, rtt: 0, interpDelay: 150, MAX_PLAYERS: 4 };
  var ws = null, offset = 0, target = null, samples = [], pingTimer = null, pending = null, mode = 'online';

  function pnow() { return performance.now(); }
  N.now = function () {
    if (mode === 'offline') return Base.now();
    if (target != null) offset += (target - offset) * 0.1;
    return pnow() + offset;
  };
  function setPlayers(list) {
    var m = new Map();
    (list || []).forEach(function (p) { m.set(p.id, { id: p.id, name: p.name, color: p.color, isHost: !!p.isHost }); });
    N.players = m; emit('players', m);
  }
  function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
  function close(reason) {
    clearInterval(pingTimer);
    var w = ws; ws = null;
    if (w) { w.onclose = null; try { w.close(); } catch (e) { } }
    var was = N.connected;
    N.connected = false; N.players = new Map(); N.roomCode = null; N.isHost = false;
    if (pending) { var p = pending; pending = null; p.rej(new Error(reason)); }
    else if (was && reason) emit('disconnected', reason);
  }
  function open(first) {
    return new Promise(function (res, rej) {
      pending = { res: res, rej: rej };
      try { ws = new WebSocket(window.RELAY_WS); } catch (e) { pending = null; return rej(new Error('Serveur hors ligne')); }
      var to = setTimeout(function () { close('Serveur hors ligne (le PC qui héberge est éteint ?)'); }, 9000);
      ws.onopen = function () { samples = []; target = null; send(first); };
      ws.onclose = function () { clearTimeout(to); close('Serveur hors ligne (le PC qui héberge est éteint ou la fenêtre est fermée)'); };
      ws.onmessage = function (ev) {
        var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        switch (m.t) {
          case 'welcome':
            clearTimeout(to);
            N.id = m.id; N.roomCode = m.code; N.isHost = !!m.host; N.connected = true;
            send({ t: 'ping', c: pnow() });
            clearInterval(pingTimer);
            pingTimer = setInterval(function () { send({ t: 'ping', c: pnow() }); }, 1000);
            setPlayers(m.players);
            // a few quick pings for the clock, then resolve
            var n = 0, q = setInterval(function () { send({ t: 'ping', c: pnow() }); if (++n >= 4) clearInterval(q); }, 120);
            setTimeout(function () { if (pending) { var p = pending; pending = null; p.res(m.code); } }, 520);
            break;
          case 'err': clearTimeout(to); close(m.msg || 'Erreur'); break;
          case 'players': setPlayers(m.players); break;
          case 'pong': {
            var t = pnow(), rtt = t - m.c; if (rtt < 0 || rtt > 10000) break;
            samples.push({ rtt: rtt, off: m.s + rtt / 2 - t }); if (samples.length > 10) samples.shift();
            var best = samples.reduce(function (a, b) { return b.rtt < a.rtt ? b : a; });
            if (target == null) offset = best.off;
            target = best.off; N.rtt = rtt; emit('ping', rtt);
            break;
          }
          case 'msg': emit('msg', m.f, m.d); break;
          case 'st': emit('state', m.f, m.s); break;
          case 'bye': close(m.msg || "L'hôte a quitté la partie"); break;
        }
      };
    });
  }

  N.on = function (evt, cb) { (handlers[evt] = handlers[evt] || []).push(cb); return function () { N.off(evt, cb); }; };
  N.off = function (evt, cb) { var a = handlers[evt] || []; var i = a.indexOf(cb); if (i >= 0) a.splice(i, 1); };
  ['players', 'msg', 'state', 'disconnected', 'ping'].forEach(function (e) {
    Base.on(e, function (a, b) { if (mode === 'offline') emit(e, a, b); });
  });
  ['players', 'isHost', 'id', 'roomCode', 'connected', 'isOffline'].forEach(function (k) {
    var v = N[k]; delete N[k];
    var store = { v: v };
    Object.defineProperty(N, k, {
      get: function () { return mode === 'offline' ? Base[k] : store.v; },
      set: function (x) { store.v = x; }, enumerable: true
    });
  });
  N.transport = function () { return Promise.resolve('relay'); };
  N.host = function (info) { mode = 'online'; close(); return open({ t: 'host', name: info.name, color: info.color }); };
  N.join = function (code, info) {
    mode = 'online'; close();
    code = String(code || '').toUpperCase().replace(/[\s-]/g, '');
    if (!/^[A-Z0-9]{4,6}$/.test(code)) return Promise.reject(new Error('Code de salle invalide'));
    return open({ t: 'join', code: code, name: info.name, color: info.color });
  };
  N.offline = function (info) { close(); mode = 'offline'; return Base.offline(info); };
  N.leave = function () { if (mode === 'offline') return Base.leave(); send({ t: 'leave' }); close(); };
  N.send = function (d) { if (mode === 'offline') return Base.send(d); send({ t: 'msg', d: d }); };
  N.sendTo = function (id, d) { if (mode === 'offline') return Base.sendTo(id, d); send({ t: 'msg', to: id, d: d }); };
  N.sendState = function (st) {
    if (mode === 'offline') return Base.sendState(st);
    var p = st.p, q = new Array(p.length);
    for (var i = 0; i < p.length; i++) q[i] = Math.round(p[i] * 1000) / 1000;
    send({ t: 'st', s: { t: st.t, p: q } });
  };
  N.setSignalServer = function () { };
  window.Net = N;
})();
