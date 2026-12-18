// Transport switch: on a claude.ai artifact page, multiplayer runs over the platform's `room`
// capability (WebRTC is blocked there). Anywhere else (downloaded file) it uses PeerJS (net.js).
// Same public API as net.js, so main.js doesn't care which one runs.
(function () {
  'use strict';
  var PeerNet = window.Net;
  var G = 'crr1';            // protocol/game tag in presence
  var MAX = 4;
  var ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  var handlers = {};
  function emit(evt, a, b) { (handlers[evt] || []).slice().forEach(function (cb) { try { cb(a, b); } catch (e) { console.error(e); } }); }

  // ---------------- room backend ----------------
  function RoomNet(ns) {
    var R = {
      players: new Map(), isHost: false, id: null, roomCode: null, connected: false, isOffline: false,
      interpDelay: 170
    };
    var room = null, filterCode = null, myInfo = null, alive = false;
    var out = [], seq = 0, lastSeen = {}, lastStateT = {}, myState = null;
    var flushTimer = null, lastFlush = 0, pingTimer = null, pruneTimer = null, discTimer = null;
    var offset = 0, targetOffset = null, samples = [], unsub = [];
    var hostId = null;

    function now() { return performance.now(); }
    R.now = function () {
      if (R.isHost) return now();
      if (targetOffset != null) offset += (targetOffset - offset) * 0.1;
      return now() + offset;
    };

    function presenceObj() {
      var t = Date.now();
      out = out.filter(function (m) { return t - m.w < 3000; }).slice(-14);
      return {
        g: G, r: filterCode || null, h: R.isHost,
        i: { n: myInfo.name, c: myInfo.color },
        s: myState,
        m: out.map(function (m) { return m.to ? { s: m.s, to: m.to, d: m.d } : { s: m.s, d: m.d }; })
      };
    }
    function flush() {
      flushTimer = null;
      if (!room || !alive) return;
      lastFlush = now();
      room.presence(presenceObj()).catch(function (e) { if (e && e.code === 'invalid_argument') { out = out.slice(-4); } });
      // re-flush later so expired messages get pruned from presence
      clearTimeout(pruneTimer);
      if (out.length) pruneTimer = setTimeout(schedule, 3100);
    }
    function schedule() {
      if (flushTimer) return;
      var wait = Math.max(0, 40 - (now() - lastFlush));
      flushTimer = setTimeout(flush, wait);
    }
    function queue(to, d) { out.push({ s: ++seq, to: to || null, d: d, w: Date.now() }); schedule(); }

    function mine(p) { return p.presence && p.presence.g === G && (p.presence.r || null) === (filterCode || null); }
    function rebuild(peers) {
      var m = new Map();
      var changed = false;
      peers.forEach(function (p) {
        if (p.kind !== 'viewer') return;
        if (p.isMe && p.sameTab) {
          if (!R.id) R.id = p.peer;
          m.set(p.peer, { id: p.peer, name: myInfo.name, color: myInfo.color, isHost: R.isHost });
          return;
        }
        if (!mine(p)) return;
        var i = p.presence.i || {};
        m.set(p.peer, {
          id: p.peer, name: String(i.n || 'Cube').slice(0, 14), color: (Number(i.c) >>> 0) & 0xffffff,
          isHost: !!p.presence.h
        });
      });
      if (m.size !== R.players.size) changed = true;
      else m.forEach(function (v, k) { var o = R.players.get(k); if (!o || o.name !== v.name || o.color !== v.color || o.isHost !== v.isHost) changed = true; });
      R.players = m;
      return changed;
    }
    function handlePeer(p) {
      if (p.isMe || p.kind !== 'viewer' || !mine(p)) return;
      var pr = p.presence, id = p.peer;
      var msgs = Array.isArray(pr.m) ? pr.m.slice().sort(function (a, b) { return a.s - b.s; }) : [];
      if (lastSeen[id] == null) {
        // first sight: skip their backlog, except messages addressed to me
        var maxS = 0; msgs.forEach(function (x) { if (x.s > maxS) maxS = x.s; });
        msgs.forEach(function (x) { if (x.to && x.to === R.id) deliver(id, x.d); });
        lastSeen[id] = maxS;
      } else {
        msgs.forEach(function (x) {
          if (typeof x.s !== 'number' || x.s <= lastSeen[id]) return;
          lastSeen[id] = x.s;
          if (x.to && x.to !== R.id) return;
          deliver(id, x.d);
        });
      }
      var st = pr.s;
      if (st && typeof st.t === 'number' && Array.isArray(st.p) && (lastStateT[id] == null || st.t > lastStateT[id])) {
        lastStateT[id] = st.t;
        emit('state', id, { t: st.t, p: st.p });
      }
    }
    function deliver(from, d) {
      if (!d || typeof d !== 'object') return;
      if (d.type === '_ping') { if (R.isHost) queue(from, { type: '_pong', c: d.c, h: now() }); return; }
      if (d.type === '_pong') {
        if (R.isHost || typeof d.c !== 'number' || typeof d.h !== 'number') return;
        var t = now(), rtt = t - d.c;
        if (rtt < 0 || rtt > 10000) return;
        samples.push({ rtt: rtt, off: d.h + rtt / 2 - t });
        if (samples.length > 12) samples.shift();
        var best = samples.reduce(function (a, b) { return b.rtt < a.rtt ? b : a; });
        if (targetOffset == null) offset = best.off;
        targetOffset = best.off;
        R.rtt = rtt; emit('ping', rtt);
        return;
      }
      emit('msg', from, d);
    }
    function onPeers(ch) {
      var hadHost = hostId && R.players.has(hostId);
      var changed = rebuild(ch.peers);
      ch.joined.concat(ch.updated).forEach(handlePeer);
      ch.left.forEach(function (p) { delete lastSeen[p.peer]; delete lastStateT[p.peer]; });
      if (!R.isHost) {
        R.players.forEach(function (p) { if (p.isHost) hostId = p.id; });
        if (hadHost && !R.players.has(hostId)) { stop(); emit('disconnected', "L'hôte a quitté la partie"); return; }
      }
      if (changed) emit('players', R.players);
    }
    function stop() {
      alive = false;
      clearTimeout(flushTimer); flushTimer = null; clearInterval(pingTimer); clearTimeout(pruneTimer); clearTimeout(discTimer);
      unsub.forEach(function (u) { try { u(); } catch (e) { } }); unsub = [];
      var r = room; room = null;
      if (r && r.leave) r.leave().catch(function () { });
      else if (r) r.presence({ g: null, r: null, h: null, i: null, s: null, m: null }).catch(function () { });
      R.players = new Map(); R.connected = false;
    }

    function enter(code) {
      filterCode = null;
      var name = 'crr-' + code.toLowerCase();
      return ns.join(name).catch(function (e) {
        if (e && e.code === 'not_permitted') { filterCode = code; return ns; } // fall back to the lobby, filtered by code
        throw e;
      }).then(function (r) {
        room = r; alive = true; out = []; seq = 0; lastSeen = {}; lastStateT = {}; samples = []; targetOffset = null; offset = 0; hostId = null; R.id = null;
        unsub.push(r.onPeers(onPeers, function (e) { if (alive) { stop(); emit('disconnected', 'Connexion perdue'); } }));
        unsub.push(r.onConnection(function (c) {
          R.connected = c;
          clearTimeout(discTimer);
          if (!c && alive) discTimer = setTimeout(function () { if (alive && !r.connected()) { stop(); emit('disconnected', 'Connexion perdue'); } }, 10000);
        }));
        flush();
        // wait to know my own peer label
        return new Promise(function (res, rej) {
          var t0 = now();
          (function chk() {
            if (!alive) return rej(new Error('Connexion annulée'));
            r.peers().forEach(function (p) { if (p.isMe && p.sameTab) R.id = p.peer; });
            if (R.id) { rebuild(r.peers()); return res(); }
            if (now() - t0 > 10000) { stop(); return rej(new Error('Impossible de rejoindre la salle (connexion)')); }
            setTimeout(chk, 100);
          })();
        });
      });
    }

    R.host = function (info) {
      myInfo = { name: info.name, color: info.color };
      var code = ''; for (var i = 0; i < 4; i++) code += ALPHA[(Math.random() * ALPHA.length) | 0];
      R.isHost = true; R.roomCode = code;
      return enter(code).then(function () { emit('players', R.players); return code; });
    };
    R.join = function (code, info) {
      code = String(code || '').toUpperCase().replace(/[\s-]/g, '');
      if (!/^[A-Z0-9]{4,6}$/.test(code)) return Promise.reject(new Error('Code de salle invalide'));
      myInfo = { name: info.name, color: info.color };
      R.isHost = false; R.roomCode = code;
      return enter(code).then(function () {
        return new Promise(function (res, rej) {
          var t0 = now();
          (function wait() {
            if (!alive) return rej(new Error('Connexion perdue'));
            var host = null, others = 0;
            R.players.forEach(function (p) { if (p.id !== R.id) { others++; if (p.isHost) host = p; } });
            if (host) {
              if (others >= MAX) { stop(); return rej(new Error('Salle pleine (4 joueurs max)')); }
              hostId = host.id;
              // clock sync: a few quick pings, then every second
              var n = 0;
              pingTimer = setInterval(function () { queue(hostId, { type: '_ping', c: now() }); if (++n === 3) { clearInterval(pingTimer); pingTimer = setInterval(function () { queue(hostId, { type: '_ping', c: now() }); }, 1000); } }, 250);
              queue(hostId, { type: '_ping', c: now() });
              var t1 = now();
              (function synced() { if (samples.length >= 2 || now() - t1 > 2500) { emit('players', R.players); res(); } else setTimeout(synced, 50); })();
              return;
            }
            if (now() - t0 > 8000) { stop(); return rej(new Error('Salle introuvable')); }
            setTimeout(wait, 100);
          })();
        });
      });
    };
    R.leave = function () { stop(); R.isHost = false; R.roomCode = null; };
    R.send = function (msg) { if (alive) queue(null, msg); };
    R.sendTo = function (id, msg) { if (alive) queue(id, msg); };
    R.sendState = function (st) {
      if (!alive) return;
      var p = st.p, q = new Array(p.length);
      for (var i = 0; i < p.length; i++) q[i] = Math.round(p[i] * 1000) / 1000;
      myState = { t: st.t, p: q };
      schedule();
    };
    return R;
  }

  // ---------------- façade ----------------
  var backend = PeerNet;
  var roomNs; // undefined: not checked, null: unavailable
  function roomAvailable() {
    if (roomNs !== undefined) return Promise.resolve(roomNs);
    var c = window.claude;
    if (!c || typeof c.use !== 'function') { roomNs = null; return Promise.resolve(null); }
    return Promise.race([
      c.use('room').catch(function () { return null; }),
      new Promise(function (r) { setTimeout(function () { r(null); }, 8000); })
    ]).then(function (ns) { roomNs = ns ? RoomNet(ns) : null; return roomNs; });
  }
  // start probing early on artifact pages
  if (window.claude && typeof window.claude.use === 'function') roomAvailable();

  var F = {};
  ['players', 'isHost', 'id', 'roomCode', 'connected', 'isOffline', 'rtt', 'interpDelay'].forEach(function (k) {
    Object.defineProperty(F, k, { get: function () { return backend[k]; }, enumerable: true });
  });
  F.MAX_PLAYERS = MAX;
  F.on = function (evt, cb) { (handlers[evt] = handlers[evt] || []).push(cb); return function () { F.off(evt, cb); }; };
  F.off = function (evt, cb) { var a = handlers[evt] || []; var i = a.indexOf(cb); if (i >= 0) a.splice(i, 1); };
  // forward PeerJS events while it is the active backend
  ['players', 'msg', 'state', 'disconnected', 'ping'].forEach(function (e) {
    PeerNet.on(e, function (a, b) { if (backend === PeerNet) emit(e, a, b); });
  });
  // tells the UI which transport the online buttons will use
  F.transport = function () { return roomAvailable().then(function (r) { return r ? 'room' : 'peer'; }); };
  F.host = function (info) {
    return roomAvailable().then(function (r) { backend = r || PeerNet; return backend.host(info); });
  };
  F.join = function (code, info) {
    return roomAvailable().then(function (r) { backend = r || PeerNet; return backend.join(code, info); });
  };
  F.offline = function (info) { backend = PeerNet; return PeerNet.offline(info); };
  F.leave = function () { return backend.leave(); };
  F.send = function (m) { return backend.send(m); };
  F.sendTo = function (id, m) { return backend.sendTo(id, m); };
  F.sendState = function (s) { return backend.sendState(s); };
  F.now = function () { return backend.now(); };
  F.setSignalServer = function (o) { return PeerNet.setSignalServer && PeerNet.setSignalServer(o); };
  F.roomOnline = function () { return backend && backend.roomOnline ? backend.roomOnline() : true; };
  F._peer = PeerNet; F._RoomNet = RoomNet;
  window.Net = F;
})();
