/* Cube Ragdoll Race — netcode (window.Net)
 * PeerJS (WebRTC) star topology: clients <-> host, host relays everything.
 *
 * Per client connection: ONE PeerJS DataConnection (reliable, ordered, JSON) for
 * messages/roster, plus ONE extra pre-negotiated RTCDataChannel on the same
 * RTCPeerConnection (ordered:false, maxRetransmits:0, binary) for player state
 * and ping/pong. If that extra channel cannot be created, state falls back to
 * the reliable channel. Messages are sent immediately (no batching).
 *
 * Reliable wire (JSON objects, field k = kind):
 *   C->H {k:'hello', v, name, color}
 *   H->C {k:'welcome', v, id, num, hostId, players:[...], hostNow}
 *   H->C {k:'reject', reason}
 *   H->C {k:'roster', players:[{id,num,name,color,isHost}]}
 *   C->H {k:'m', to?, d}           H->C {k:'m', f, d}
 *   C->H {k:'info', name?, color?}
 *   both {k:'hb'} heartbeat, {k:'bye'} clean leave
 *   fallback when no unreliable channel: {k:'b', b:[bytes of a binary packet]}
 *
 * Unreliable wire (ArrayBuffer, little endian, header 8 bytes):
 *   u8 type, u8 enc, u16 senderNum, u16 seq, u16 count
 *   type 1 STATE: f64 t, then
 *        enc 1: f32 ax,ay,az (anchor = p[0..2]) + count*int16
 *               (p.length%7==0, groups [x,y,z,qx,qy,qz,qw]: xyz = (v-anchor)*1000 (1 mm, ±32 m),
 *                quat = v*32767)
 *        enc 0: count*f32 (fallback when values do not fit)
 *   type 4 STATE-JSON: f64 t, then UTF-8 JSON of the whole stateObj (states with extra keys)
 *   type 2 PING: f64 clientTime          type 3 PONG: f64 clientTime, f64 hostTime
 * The host relays a client's state by copying the buffer and stamping senderNum.
 */
(function () {
  'use strict';

  var PROTO = 1;
  var APP_PREFIX = 'cuberagrace-v1-';
  var ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I L O 0 1
  var CODE_LEN = 4;
  var MAX_PLAYERS = 4;
  var JOIN_TIMEOUT = 16000;
  var OPEN_TIMEOUT = 12000;
  var DEAD_TIMEOUT = 6000;
  var PING_INTERVAL = 1000;
  var HB_INTERVAL = 2000;
  var STATE_CH_ID = 7;
  var MAX_BUFFERED = 64 * 1024;

  var DEFAULT_ICE = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: ['stun:stun2.l.google.com:19302', 'stun:stun3.l.google.com:19302'] },
    // PeerJS' own public TURN (same as PeerJS default); helps some strict NATs (best effort).
    { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }
  ];

  var ERR = {
    badCode: 'Code de salle invalide',
    notFound: 'Salle introuvable',
    timeout: 'Salle introuvable (délai dépassé)',
    server: 'Impossible de joindre le serveur de connexion',
    full: 'Salle pleine (' + MAX_PLAYERS + ' joueurs max)',
    closed: 'La salle n\'accepte plus de joueurs',
    version: 'Version du jeu différente de celle de l\'hôte — rechargez la page',
    noWebRTC: 'Votre navigateur ne supporte pas WebRTC',
    hostLeft: 'L\'hôte a quitté la partie',
    hostLost: 'Connexion à l\'hôte perdue',
    kicked: 'Vous avez été exclu de la salle',
    left: 'Vous avez quitté la salle',
    noPeer: 'PeerJS introuvable'
  };

  function localNow() { return performance.now(); }
  function frError(msg, code) { var e = new Error(msg); e.code = code || 'net'; return e; }

  // ---------------------------------------------------------------- state
  var signalOpts = {};
  var listeners = {};
  var peer = null;
  var session = 0;           // incremented on each host/join/leave to invalidate old callbacks
  var timers = [];
  var myNum = 0;
  var nextNum = 1;
  var seqOut = 0;
  var lastSeq = {};          // num -> last seq accepted
  var accepting = true;
  var links = {};            // host: peerId -> link ; client: 'host' -> link
  var hostLink = null;
  var clock, stats;
  var myInfo = { name: 'Joueur', color: 0xffffff };

  var Net = {
    PROTOCOL: PROTO,
    MAX_PLAYERS: MAX_PLAYERS,
    isHost: false,
    id: null,
    roomCode: null,
    connected: false,
    isOffline: false,
    rtt: 0,
    players: new Map()
  };

  function emit(evt) {
    var arr = listeners[evt];
    if (!arr) return;
    var args = Array.prototype.slice.call(arguments, 1);
    arr.slice().forEach(function (cb) {
      try { cb.apply(null, args); } catch (e) { console.error('[Net] listener error', evt, e); }
    });
  }

  Net.on = function (evt, cb) {
    (listeners[evt] = listeners[evt] || []).push(cb);
    return function () { Net.off(evt, cb); };
  };
  Net.off = function (evt, cb) {
    var arr = listeners[evt];
    if (!arr) return;
    var i = arr.indexOf(cb);
    if (i >= 0) arr.splice(i, 1);
  };

  Net.setSignalServer = function (opts) { signalOpts = Object.assign({}, opts || {}); };

  function peerOptions() {
    var o = Object.assign({ debug: 0 }, signalOpts);
    if (!o.config) o.config = { iceServers: DEFAULT_ICE };
    return o;
  }

  function later(fn, ms) { var h = setTimeout(fn, ms); timers.push(h); return h; }
  function every(fn, ms) { var h = setInterval(fn, ms); timers.push(h); return h; }
  function clearTimers() { timers.forEach(function (h) { clearTimeout(h); clearInterval(h); }); timers = []; }

  function genCode() {
    var s = '';
    var buf = new Uint32Array(CODE_LEN);
    window.crypto.getRandomValues(buf);
    for (var i = 0; i < CODE_LEN; i++) s += ALPHABET[buf[i] % ALPHABET.length];
    return s;
  }
  function normCode(c) { return String(c == null ? '' : c).toUpperCase().replace(/[\s\-_.]/g, ''); }

  function pid(num) { return 'p' + num; }
  function sanitizeInfo(info) {
    info = info || {};
    var name = String(info.name == null ? 'Joueur' : info.name).slice(0, 24) || 'Joueur';
    var color = Number(info.color);
    if (!isFinite(color)) color = 0xffffff;
    return { name: name, color: (color >>> 0) & 0xffffff };
  }
  function rosterArray() {
    var arr = [];
    Net.players.forEach(function (p) { arr.push({ id: p.id, num: p.num, name: p.name, color: p.color, isHost: p.isHost }); });
    return arr;
  }
  function setRoster(arr) {
    var m = new Map();
    arr.forEach(function (p) { m.set(p.id, { id: p.id, num: p.num, name: p.name, color: p.color, isHost: !!p.isHost }); });
    Net.players = m;
  }
  function freshClock() { return { offset: 0, target: 0, samples: [], lastLocal: localNow(), lastOut: -Infinity, synced: false, frozen: false }; }
  function freshStats() { return { bytesOut: 0, bytesIn: 0, stateOut: 0, stateIn: 0, msgsOut: 0, msgsIn: 0, since: localNow() }; }
  clock = freshClock(); stats = freshStats();

  function resetAll() {
    session++;
    clearTimers();
    Object.keys(links).forEach(function (k) { closeLink(links[k], false); });
    links = {};
    hostLink = null;
    if (peer) { try { peer.destroy(); } catch (e) {} }
    peer = null;
    Net.isHost = false; Net.id = null; Net.roomCode = null; Net.connected = false; Net.isOffline = false; Net.rtt = 0;
    Net.players = new Map();
    myNum = 0; nextNum = 1; seqOut = 0; lastSeq = {}; accepting = true;
    clock = freshClock(); stats = freshStats();
  }

  // ---------------------------------------------------------------- links
  // link = { conn (PeerJS DataConnection), ch (RTCDataChannel|null), num, id, lastSeen, joined, closed }
  function makeLink(conn) {
    return { conn: conn, ch: null, num: 0, id: null, lastSeen: localNow(), joined: false, closed: false };
  }
  function openStateChannel(link, onMsg) {
    try {
      var pc = link.conn.peerConnection;
      if (!pc || !pc.createDataChannel) return;
      var ch = pc.createDataChannel('state', { negotiated: true, id: STATE_CH_ID, ordered: false, maxRetransmits: 0 });
      ch.binaryType = 'arraybuffer';
      ch.onmessage = function (ev) {
        if (link.closed) return;
        link.lastSeen = localNow();
        if (ev.data instanceof ArrayBuffer) { stats.bytesIn += ev.data.byteLength; onMsg(link, ev.data); }
      };
      link.ch = ch;
    } catch (e) {
      console.warn('[Net] unreliable channel unavailable, using reliable fallback', e);
      link.ch = null;
    }
  }
  function sendRel(link, obj) {
    if (!link || link.closed || !link.conn || !link.conn.open) return false;
    try { link.conn.send(obj); stats.msgsOut++; return true; } catch (e) { return false; }
  }
  function sendBin(link, buf) {
    if (!link || link.closed) return;
    var ch = link.ch;
    if (ch && ch.readyState === 'open') {
      if (ch.bufferedAmount > MAX_BUFFERED) return; // congested: drop (latest-only semantics)
      try { ch.send(buf); stats.bytesOut += buf.byteLength; } catch (e) {}
    } else if (!ch || ch.readyState === 'closed') {
      sendRel(link, { k: 'b', b: Array.prototype.slice.call(new Uint8Array(buf)) });
    }
    // 'connecting': drop silently
  }
  function closeLink(link, sendBye) {
    if (!link || link.closed) return;
    if (sendBye) sendRel(link, { k: 'bye' });
    link.closed = true;
    var c = link.conn, ch = link.ch;
    setTimeout(function () {
      try { if (ch) ch.close(); } catch (e) {}
      try { c.close(); } catch (e) {}
    }, sendBye ? 150 : 0);
  }

  // ---------------------------------------------------------------- binary codec
  function writeHeader(dv, type, enc, num, seq, count) {
    dv.setUint8(0, type); dv.setUint8(1, enc); dv.setUint16(2, num, true); dv.setUint16(4, seq, true); dv.setUint16(6, count, true);
  }
  function encodeState(st, num, seq) {
    var t = +st.t || 0;
    var p = st.p;
    var plain = !!p && typeof p.length === 'number';
    if (plain) { for (var key in st) { if (key !== 't' && key !== 'p') { plain = false; break; } } }
    if (!plain) {
      var bytes = new TextEncoder().encode(JSON.stringify(st));
      var bj = new ArrayBuffer(16 + bytes.length);
      var dj = new DataView(bj);
      writeHeader(dj, 4, 0, num, seq, 0);
      dj.setFloat64(8, t, true);
      new Uint8Array(bj, 16).set(bytes);
      return bj;
    }
    var n = Math.min(p.length, 0xffff), i, v;
    var q = n > 0 && n % 7 === 0;
    if (q) {
      var anc = [Math.fround(p[0]), Math.fround(p[1]), Math.fround(p[2])];
      for (i = 0; i < n; i++) {
        v = p[i];
        var r = i % 7;
        if (r < 3) { v = Math.round((v - anc[r]) * 1000); if (!(v >= -32767 && v <= 32767)) { q = false; break; } }
        else if (!(v >= -1.0001 && v <= 1.0001)) { q = false; break; }
      }
      if (q) {
        var b = new ArrayBuffer(28 + n * 2);
        var dv = new DataView(b);
        writeHeader(dv, 1, 1, num, seq, n);
        dv.setFloat64(8, t, true);
        dv.setFloat32(16, anc[0], true); dv.setFloat32(20, anc[1], true); dv.setFloat32(24, anc[2], true);
        for (i = 0; i < n; i++) {
          var rr = i % 7;
          v = rr < 3 ? Math.round((p[i] - anc[rr]) * 1000) : Math.round(Math.max(-1, Math.min(1, p[i])) * 32767);
          dv.setInt16(28 + i * 2, v, true);
        }
        return b;
      }
    }
    var b0 = new ArrayBuffer(16 + n * 4);
    var d0 = new DataView(b0);
    writeHeader(d0, 1, 0, num, seq, n);
    d0.setFloat64(8, t, true);
    for (i = 0; i < n; i++) d0.setFloat32(16 + i * 4, +p[i], true);
    return b0;
  }
  function decodeState(buf) {
    var dv = new DataView(buf);
    var type = dv.getUint8(0), enc = dv.getUint8(1), n = dv.getUint16(6, true);
    var t = dv.getFloat64(8, true);
    if (type === 4) return JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 16)));
    var p = new Array(n), i;
    if (enc === 1) {
      var anc = [dv.getFloat32(16, true), dv.getFloat32(20, true), dv.getFloat32(24, true)];
      for (i = 0; i < n; i++) {
        var v = dv.getInt16(28 + i * 2, true), r = i % 7;
        p[i] = r < 3 ? anc[r] + v / 1000 : v / 32767;
      }
    } else {
      for (i = 0; i < n; i++) p[i] = dv.getFloat32(16 + i * 4, true);
    }
    return { t: t, p: p };
  }
  // accept only packets newer than the last one from that sender (u16 wrap-aware)
  function seqNewer(num, seq) {
    var last = lastSeq[num];
    if (last === undefined) { lastSeq[num] = seq; return true; }
    var d = (seq - last) & 0xffff;
    if (d === 0) return false;
    if (d < 0x8000) { lastSeq[num] = seq; return true; }
    if (d < 0xff00) { lastSeq[num] = seq; return true; } // far backwards jump = sender restarted, resync
    return false;                                         // slightly older = stale/reordered, drop
  }
  function deliverState(buf) {
    var dv = new DataView(buf);
    var num = dv.getUint16(2, true), seq = dv.getUint16(4, true);
    if (num === myNum) return;
    if (!seqNewer(num, seq)) return;
    var st;
    try { st = decodeState(buf); } catch (e) { return; }
    stats.stateIn++;
    emit('state', pid(num), st);
  }

  // ---------------------------------------------------------------- clock
  function pingBuf() {
    var b = new ArrayBuffer(16), dv = new DataView(b);
    writeHeader(dv, 2, 0, myNum, 0, 0);
    dv.setFloat64(8, localNow(), true);
    return b;
  }
  function addClockSample(t0, th, t2) {
    var rtt = t2 - t0;
    if (!(rtt >= 0) || rtt > 10000) return;
    var s = { rtt: rtt, off: th - (t0 + t2) / 2 };
    // every sample bounds the true offset to [off - rtt/2, off + rtt/2]. If the new bound does
    // not overlap an old one, a clock moved (suspend, clock jump, drift): forget older samples.
    clock.samples = clock.samples.filter(function (o) { return Math.abs(o.off - s.off) <= (o.rtt + s.rtt) / 2 + 2; });
    clock.samples.push(s);
    if (clock.samples.length > 12) clock.samples.shift();   // ~12 s window
    var best = clock.samples[0];
    clock.samples.forEach(function (s) { if (s.rtt < best.rtt) best = s; });
    clock.target = best.off;
    if (!clock.synced) { clock.offset = clock.target; clock.synced = true; }
    var rs = clock.samples.slice(-5).map(function (s) { return s.rtt; }).sort(function (a, b) { return a - b; });
    Net.rtt = Math.round(rs[rs.length >> 1]);
    emit('ping', Net.rtt);
  }

  Net.now = function () {
    var l = localNow();
    if (Net.isHost || Net.isOffline || !hostLink) return l;
    var dt = l - clock.lastLocal;
    clock.lastLocal = l;
    var diff = clock.target - clock.offset;
    if (!clock.frozen || Math.abs(diff) > 1000) {
      clock.offset = clock.target; // before join resolves, or huge error: snap
    } else if (diff !== 0) {
      var step = Math.max(0, dt) * 0.1; // slew 10%: 100 ms error corrected in ~1 s
      clock.offset += Math.max(-step, Math.min(step, diff));
    }
    var out = l + clock.offset;
    if (clock.frozen) {               // after join: monotonic
      if (out < clock.lastOut) out = clock.lastOut;
      clock.lastOut = out;
    }
    return out;
  };

  // ---------------------------------------------------------------- host
  function forEachJoined(fn, except) {
    Object.keys(links).forEach(function (k) { var l = links[k]; if (l.joined && !l.closed && l !== except) fn(l); });
  }
  function linkById(id) {
    var found = null;
    forEachJoined(function (l) { if (l.id === id) found = l; });
    return found;
  }
  function hostBroadcastRoster() {
    var players = rosterArray();
    forEachJoined(function (l) { sendRel(l, { k: 'roster', players: players }); });
    emit('players', Net.players);
  }
  function hostRemove(link) {
    if (!link) return;
    var key = link.conn.peer;
    if (links[key] === link) delete links[key];
    var wasJoined = link.joined;
    closeLink(link, false);
    link.joined = false;
    if (wasJoined && link.id && Net.players.has(link.id)) {
      Net.players.delete(link.id);
      delete lastSeq[link.num];
      hostBroadcastRoster();
    }
  }
  function hostOnBinary(link, buf) {
    if (!link.joined || buf.byteLength < 8) return;
    var dv = new DataView(buf);
    var type = dv.getUint8(0);
    if (type === 2 && buf.byteLength >= 16) { // ping -> pong
      var b = new ArrayBuffer(24), d2 = new DataView(b);
      writeHeader(d2, 3, 0, myNum, 0, 0);
      d2.setFloat64(8, dv.getFloat64(8, true), true);
      d2.setFloat64(16, localNow(), true);
      sendBin(link, b);
      return;
    }
    if ((type === 1 || type === 4) && buf.byteLength >= 16) {
      dv.setUint16(2, link.num, true); // stamp true sender
      deliverState(buf);
      forEachJoined(function (l) { sendBin(l, buf); }, link);
    }
  }
  function hostOnData(link, data) {
    if (!data || typeof data !== 'object') return;
    link.lastSeen = localNow();
    stats.msgsIn++;
    switch (data.k) {
      case 'hello': {
        if (link.joined) return;
        var reason = null;
        if (data.v !== PROTO) reason = ERR.version;
        else if (!accepting) reason = ERR.closed;
        else if (Net.players.size >= MAX_PLAYERS) reason = ERR.full;
        if (reason) {
          sendRel(link, { k: 'reject', reason: reason, v: PROTO });
          setTimeout(function () { hostRemove(link); }, 600);
          return;
        }
        var info = sanitizeInfo(data);
        link.num = nextNum++;
        if (nextNum > 0xfff0) nextNum = 2;
        link.id = pid(link.num);
        link.joined = true;
        Net.players.set(link.id, { id: link.id, num: link.num, name: info.name, color: info.color, isHost: false });
        sendRel(link, { k: 'welcome', v: PROTO, id: link.id, num: link.num, hostId: Net.id, players: rosterArray(), hostNow: localNow() });
        hostBroadcastRoster();
        return;
      }
      case 'm': {
        if (!link.joined) return;
        var to = data.to;
        if (to == null) {
          forEachJoined(function (l) { sendRel(l, { k: 'm', f: link.id, d: data.d }); }, link);
          emit('msg', link.id, data.d);
        } else if (to === Net.id) {
          emit('msg', link.id, data.d);
        } else {
          var target = linkById(to);
          if (target) sendRel(target, { k: 'm', f: link.id, d: data.d });
        }
        return;
      }
      case 'info': {
        var p = Net.players.get(link.id);
        if (!p) return;
        var inf = sanitizeInfo({ name: data.name != null ? data.name : p.name, color: data.color != null ? data.color : p.color });
        p.name = inf.name; p.color = inf.color;
        hostBroadcastRoster();
        return;
      }
      case 'b': if (Array.isArray(data.b)) hostOnBinary(link, new Uint8Array(data.b).buffer); return;
      case 'bye': hostRemove(link); return;
    }
  }

  function hostAccept(conn) {
    var link = makeLink(conn);
    var old = links[conn.peer];
    if (old) hostRemove(old);
    links[conn.peer] = link;
    var onOpen = function () { openStateChannel(link, hostOnBinary); };
    if (conn.open) onOpen(); else conn.on('open', onOpen);
    conn.on('data', function (d) { if (!link.closed) hostOnData(link, d); });
    conn.on('close', function () { hostRemove(link); });
    conn.on('error', function () { hostRemove(link); });
    later(function () { if (!link.joined && !link.closed) hostRemove(link); }, JOIN_TIMEOUT + 3000);
  }

  function tryOpenPeer(id, sess) {
    return new Promise(function (resolve, reject) {
      if (typeof Peer === 'undefined') { reject(frError(ERR.noPeer, 'no-peer')); return; }
      var p;
      try { p = id ? new Peer(id, peerOptions()) : new Peer(peerOptions()); }
      catch (e) { reject(frError(ERR.noWebRTC, 'browser-incompatible')); return; }
      var done = false;
      var to = setTimeout(function () {
        if (done) return; done = true;
        try { p.destroy(); } catch (e) {}
        reject(frError(ERR.server, 'server-timeout'));
      }, OPEN_TIMEOUT);
      p.on('open', function () {
        if (done) return; done = true; clearTimeout(to);
        if (sess !== session) { try { p.destroy(); } catch (e) {} reject(frError(ERR.left, 'aborted')); return; }
        resolve(p);
      });
      p.on('error', function (err) {
        if (done) return; done = true; clearTimeout(to);
        try { p.destroy(); } catch (e) {}
        var t = err && err.type;
        if (t === 'unavailable-id') reject(frError('id pris', 'unavailable-id'));
        else if (t === 'browser-incompatible') reject(frError(ERR.noWebRTC, t));
        else reject(frError(ERR.server, t || 'server'));
      });
    });
  }

  Net.host = function (playerInfo) {
    resetAll();
    var sess = session;
    myInfo = sanitizeInfo(playerInfo);
    var attempt = 0;
    function go() {
      var code = genCode();
      return tryOpenPeer(APP_PREFIX + code, sess).then(function (p) {
        return { p: p, code: code };
      }, function (e) {
        if (e.code === 'unavailable-id' && ++attempt < 8 && sess === session) return go();
        throw e;
      });
    }
    return go().then(function (r) {
      if (sess !== session) { try { r.p.destroy(); } catch (e) {} throw frError(ERR.left, 'aborted'); }
      peer = r.p;
      Net.isHost = true;
      Net.connected = true;
      Net.roomCode = r.code;
      myNum = 1; nextNum = 2;
      Net.id = pid(1);
      Net.players = new Map([[Net.id, { id: Net.id, num: 1, name: myInfo.name, color: myInfo.color, isHost: true }]]);
      peer.on('connection', function (conn) { if (sess === session) hostAccept(conn); });
      peer.on('disconnected', function () {
        // lost the signalling server: existing peers keep working; reconnect for new joiners
        if (sess !== session) return;
        later(function () { if (sess === session && peer && peer.disconnected && !peer.destroyed) { try { peer.reconnect(); } catch (e) {} } }, 2000);
      });
      peer.on('error', function (err) {
        if (sess !== session) return;
        console.warn('[Net] host peer error', err && err.type, err);
        if (err && (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error' || err.type === 'socket-closed')) {
          later(function () { if (sess === session && peer && peer.disconnected && !peer.destroyed) { try { peer.reconnect(); } catch (e) {} } }, 5000);
        }
      });
      // watchdog: keep the room registered on the signalling server (mobile tabs / sleep drop it)
      function revive() { if (sess === session && peer && peer.disconnected && !peer.destroyed) { try { peer.reconnect(); } catch (e) {} } }
      every(revive, 3000);
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', function () { if (!document.hidden) revive(); });
      if (typeof window !== 'undefined') { window.addEventListener('online', revive); window.addEventListener('focus', revive); }
      every(function () {
        var now = localNow();
        forEachJoined(function (l) {
          if (now - l.lastSeen > DEAD_TIMEOUT) hostRemove(l);
          else sendRel(l, { k: 'hb' });
        });
      }, HB_INTERVAL);
      emit('players', Net.players);
      return r.code;
    });
  };

  // ---------------------------------------------------------------- client
  function clientDisconnected(reason, sess) {
    if (sess !== session || !Net.connected) return;
    resetAll();
    emit('disconnected', reason);
  }
  function clientOnBinary(link, buf) {
    if (buf.byteLength < 8) return;
    var dv = new DataView(buf), type = dv.getUint8(0);
    if (type === 3 && buf.byteLength >= 24) { addClockSample(dv.getFloat64(8, true), dv.getFloat64(16, true), localNow()); return; }
    if ((type === 1 || type === 4) && buf.byteLength >= 16) deliverState(buf);
  }
  function sendPing(link) { sendBin(link, pingBuf()); }

  Net.join = function (roomCode, playerInfo) {
    resetAll();
    var sess = session;
    myInfo = sanitizeInfo(playerInfo);
    var code = normCode(roomCode);
    var valid = code.length >= 4 && code.length <= 5;
    for (var i = 0; valid && i < code.length; i++) if (ALPHABET.indexOf(code[i]) < 0) valid = false;
    if (!valid) return Promise.reject(frError(ERR.badCode, 'bad-code'));

    return new Promise(function (resolve, reject) {
      var settled = false;
      function fail(e) {
        if (settled) return; settled = true;
        if (sess === session) resetAll();
        reject(e);
      }
      later(function () { fail(frError(ERR.timeout, 'timeout')); }, JOIN_TIMEOUT + OPEN_TIMEOUT);
      tryOpenPeer(null, sess).then(function (p) {
        if (settled || sess !== session) { try { p.destroy(); } catch (e) {} return; }
        peer = p;
        var connTimer = later(function () { fail(frError(ERR.timeout, 'timeout')); }, JOIN_TIMEOUT);
        p.on('error', function (err) {
          var t = err && err.type;
          if (sess !== session) return;
          if (!settled) {
            if (t === 'peer-unavailable') fail(frError(ERR.notFound, 'not-found'));
            else if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') fail(frError(ERR.server, t));
            else if (t === 'webrtc' || t === 'negotiation-failed') fail(frError(ERR.hostLost, t));
            else console.warn('[Net] peer error', t, err);
          } else console.warn('[Net] peer error', t, err);
        });
        var conn = p.connect(APP_PREFIX + code, { label: 'r', serialization: 'json', reliable: true, metadata: { v: PROTO } });
        var link = makeLink(conn);
        hostLink = link;
        links.host = link;
        conn.on('open', function () {
          if (sess !== session) return;
          openStateChannel(link, clientOnBinary);
          sendRel(link, { k: 'hello', v: PROTO, name: myInfo.name, color: myInfo.color });
        });
        conn.on('error', function () {
          if (!settled) fail(frError(ERR.notFound, 'conn-error'));
          else clientDisconnected(ERR.hostLost, sess);
        });
        conn.on('close', function () {
          if (!settled) fail(frError(ERR.notFound, 'closed'));
          else clientDisconnected(ERR.hostLost, sess);
        });
        conn.on('data', function (d) {
          if (sess !== session || !d || typeof d !== 'object') return;
          link.lastSeen = localNow();
          stats.msgsIn++;
          switch (d.k) {
            case 'reject':
              fail(frError(d.reason || ERR.notFound, 'rejected'));
              return;
            case 'welcome': {
              if (d.v !== PROTO) { fail(frError(ERR.version, 'version')); return; }
              clearTimeout(connTimer);
              myNum = d.num; Net.id = d.id; Net.roomCode = code; Net.isHost = false;
              link.joined = true;
              setRoster(d.players);
              clock.target = clock.offset = d.hostNow - localNow(); // rough until pongs arrive
              var pings = 0;
              var burst = every(function () {
                if (sess !== session || ++pings > 6) { clearInterval(burst); return; }
                sendPing(link);
              }, 80);
              sendPing(link);
              var waited = 0;
              var waitSync = every(function () {
                waited += 50;
                if (sess !== session) { clearInterval(waitSync); return; }
                if (clock.samples.length >= 3 || waited >= 1500) {
                  clearInterval(waitSync);
                  if (settled) return;
                  settled = true;
                  Net.now();           // snap to best estimate
                  clock.frozen = true; // from now on: smooth + monotonic
                  Net.connected = true;
                  every(function () { if (sess === session) sendPing(link); }, PING_INTERVAL);
                  every(function () {
                    if (sess !== session) return;
                    if (localNow() - link.lastSeen > DEAD_TIMEOUT) clientDisconnected(ERR.hostLost, sess);
                    else sendRel(link, { k: 'hb' });
                  }, HB_INTERVAL);
                  emit('players', Net.players);
                  resolve();
                }
              }, 50);
              return;
            }
            case 'roster':
              setRoster(d.players);
              if (settled) emit('players', Net.players);
              return;
            case 'm':
              if (settled) emit('msg', d.f, d.d);
              return;
            case 'b':
              if (Array.isArray(d.b)) clientOnBinary(link, new Uint8Array(d.b).buffer);
              return;
            case 'bye':
              if (!settled) fail(frError(ERR.hostLeft, 'host-left'));
              else clientDisconnected(ERR.hostLeft, sess);
              return;
          }
        });
      }, fail);
    });
  };

  // ---------------------------------------------------------------- common API
  Net.leave = function () {
    if (Net.isHost) forEachJoined(function (l) { closeLink(l, true); });
    else if (hostLink) closeLink(hostLink, true);
    var p = peer;
    peer = null;          // keep the peer alive a moment so 'bye' can flush
    links = {}; hostLink = null;
    resetAll();
    if (p) setTimeout(function () { try { p.destroy(); } catch (e) {} }, 300);
  };

  Net.send = function (msg) {
    if (Net.isOffline || !Net.connected) return;
    if (Net.isHost) forEachJoined(function (l) { sendRel(l, { k: 'm', f: Net.id, d: msg }); });
    else sendRel(hostLink, { k: 'm', d: msg });
  };

  Net.sendTo = function (id, msg) {
    if (Net.isOffline || !Net.connected || id === Net.id) return;
    if (Net.isHost) { var l = linkById(id); if (l) sendRel(l, { k: 'm', f: Net.id, d: msg }); }
    else sendRel(hostLink, { k: 'm', to: id, d: msg });
  };

  Net.sendState = function (st) {
    if (Net.isOffline || !Net.connected || !st) return;
    seqOut = (seqOut + 1) & 0xffff;
    var buf = encodeState(st, myNum, seqOut);
    stats.stateOut++;
    if (Net.isHost) forEachJoined(function (l) { sendBin(l, buf); });
    else sendBin(hostLink, buf);
  };

  // ---- additions beyond the contract (all optional)
  Net.setInfo = function (info) {                    // rename / recolour self -> 'players' everywhere
    var p = Net.players.get(Net.id);
    var inf = sanitizeInfo(Object.assign({}, p || myInfo, info || {}));
    myInfo = inf;
    if (p) { p.name = inf.name; p.color = inf.color; }
    if (!Net.connected) { if (p) emit('players', Net.players); return; }
    if (Net.isHost) hostBroadcastRoster();
    else sendRel(hostLink, { k: 'info', name: inf.name, color: inf.color });
  };
  Net.setAccepting = function (on) { accepting = !!on; };
  Net._peer = function () { return peer; }; // tests
  Net.roomOnline = function () { return !Net.isHost || !peer || !peer.disconnected; };   // host: refuse new joiners
  Net.kick = function (id) {                                 // host only
    if (!Net.isHost) return;
    var l = linkById(id);
    if (l) { sendRel(l, { k: 'bye' }); setTimeout(function () { hostRemove(l); }, 200); }
  };
  Net.stats = function () {
    var secs = Math.max(0.001, (localNow() - stats.since) / 1000);
    return Object.assign({ secs: secs, outBps: stats.bytesOut / secs, inBps: stats.bytesIn / secs }, stats);
  };

  Net.offline = function (playerInfo) {
    resetAll();
    if (playerInfo) myInfo = sanitizeInfo(playerInfo);
    Net.isOffline = true;
    Net.isHost = true;
    Net.connected = false;
    Net.roomCode = null;
    myNum = 1;
    Net.id = pid(1);
    Net.players = new Map([[Net.id, { id: Net.id, num: 1, name: myInfo.name, color: myInfo.color, isHost: true }]]);
    emit('players', Net.players);
  };

  Net._codec = { encodeState: encodeState, decodeState: decodeState, seqNewer: seqNewer, ALPHABET: ALPHABET, APP_PREFIX: APP_PREFIX, ERR: ERR };

  window.addEventListener('pagehide', function () { if (peer) Net.leave(); });

  window.Net = Net;
})();
