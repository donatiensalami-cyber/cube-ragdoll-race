// Cube Ragdoll Race — Replay: records every race of a PARTIE, scores the best moments and plays a
// 15–30 s highlight compilation (cut on the beat of one of the user's songs) into a render target.
//
// API (global window.Replay):
//   Replay.begin(partieId)                       new partie: forget everything
//   Replay.startRace({levelIdx, seed, startAt, players:[{id,name,color,look}], mode?:'race'|'ring'})
//   Replay.frame(raceT, states, coop?)           states = {id: Array|Float32Array(77)} (local + remotes); call every frame
//                                                (it samples at 15 Hz itself). coop = R.coopState (optional)
//   Replay.event(type, data)                     see EVENTS below; data.t (race time) optional
//   Replay.endRace()
//   Replay.prepare() -> Promise                  pre-load/decode the user's songs (call at the end of the partie)
//   Replay.plan()     -> plan | null             host: choose the highlights (JSON-able, ~1 KB) to broadcast
//   Replay.buildCompilation(plan?) -> comp|null  comp = {duration, plan, start(renderer, target|null), update(dt),
//                                                stop(), done:bool, time}
//   Replay.stats()                               debug: frames kept, moments
//   Replay.musicBase = 'music/'                  where the mp3s live
// EVENTS (type, data):
//   'hit'   {a, b, kind:'punch'|'mega'|'bat'|'tase'|'boom'|'throw'|'shock'|'hook'}  a hits b
//   'ko'    {a, b}   (b knocked out by a)     'duelko' {a: winner, b: loser}
//   'fall'  {id}     'finish' {id, rank, time}   'betray' {a, victims:[ids]}   'wtf' {kind}
//   'weapon' {id, kind}   'bigair' {id, h}   'grab' {a, b}   'throw' {a, b}   'boom' {id, pos:{x,y,z}}  'checkpoint' {id}
(function () {
  'use strict';
  var HZ = 15, ROLL = 9, PRE = 3.4, POST = 3.4, KEEP_RACE = 6, KEEP_PARTIE = 16;
  var SONGS = [
    { id: 'glass_city', file: 'glass_city.mp3', bpm: 128, phase: 0.41, offs: [30, 45, 71] },
    { id: 'OH_YEA_', file: 'OH_YEA_.mp3', bpm: 148, phase: 0.355, offs: [20, 50, 95] },
    { id: 'cook_bro', file: 'cook_bro.mp3', bpm: 120, phase: 0.458, offs: [30, 40, 70] },
    { id: 'glass_city_flexer', file: 'glass_city_flexer.mp3', bpm: 152, phase: 0.345, offs: [20, 40, 60] }
  ];
  var PROC = { id: 'proc', bpm: 126, phase: 0, offs: [0] }; // procedural fallback (Audio2 'replay' track)

  var SCORE = {
    hit: { punch: 1.5, mega: 3, bat: 7, tase: 5, boom: 6, throw: 4, shock: 4, hook: 3, _: 1.5 },
    ko: 9, duelko: 10, fall: 2, betray: 8, wtf: 3, weapon: 1, bigair: 4, grab: 1, throw: 4, boom: 7, checkpoint: 0
  };
  var TITLE = {
    punch: 'BAM !', mega: 'MÉGA-POING !', bat: 'HOME RUN !', tase: 'ÉLECTROCUTÉ !', boom: 'BOUM !', throw: 'VALDINGUE !', shock: 'ONDE DE CHOC !',
    hook: 'HARPONNÉ !', ko: 'K.O. !', duelko: 'K.O. !', fall: 'PLOUF !', betray: 'TRAHISON !', wtf: "N'IMPORTE QUOI !", bigair: 'VOL PLANÉ',
    grab: 'CHOPÉ !', finish1: 'VICTOIRE', finish: 'ARRIVÉE', photo: 'PHOTO FINISH !', combo: 'COMBO', weapon: 'ARMÉ !'
  };

  var partie = null, rec = null;
  function newPartie(id) { partie = { id: id || ('p' + Date.now()), races: [], seq: 0 }; rec = null; }

  // ------------------------------------------------------------------ recording
  function inWindows(r, t) { for (var i = 0; i < r.windows.length; i++) if (t >= r.windows[i][0] && t <= r.windows[i][1]) return true; return false; }
  function addWindow(r, a, b) {
    for (var i = 0; i < r.windows.length; i++) { var w = r.windows[i]; if (a <= w[1] && b >= w[0]) { w[0] = Math.min(w[0], a); w[1] = Math.max(w[1], b); return; } }
    r.windows.push([a, b]);
  }
  function flush(r, limit) {
    while (r.buf.length && r.buf[0].t < limit) { var f = r.buf.shift(); if (inWindows(r, f.t)) r.kept.push(f); }
  }
  function evScore(e) {
    if (e.type === 'hit') return SCORE.hit[e.kind] != null ? SCORE.hit[e.kind] : SCORE.hit._;
    if (e.type === 'finish') return e.rank === 1 ? 5 : 2.5;
    if (e.type === 'betray') return SCORE.betray + 1.5 * (e.victims ? e.victims.length : 1);
    if (e.type === 'bigair') return SCORE.bigair + Math.min(4, (e.h || 0) / 3);
    if (e.type === 'weapon') return e.kind === 'rc' ? 2 : 1;
    return SCORE[e.type] || 0;
  }
  function evTitle(e) {
    if (e.type === 'hit') return TITLE[e.kind] || TITLE.punch;
    if (e.type === 'finish') return e.rank === 1 ? TITLE.finish1 : TITLE.finish;
    return TITLE[e.type] || '';
  }
  // cluster events into moments, score, title
  function moments(r) {
    var evs = r.events.filter(function (e) { return evScore(e) > 0; }).sort(function (a, b) { return a.t - b.t; });
    var out = [], cl = null;
    evs.forEach(function (e) {
      if (cl && e.t - cl.last <= 2.2 && e.t - cl.first < 5) { cl.evs.push(e); cl.last = e.t; }
      else { cl = { evs: [e], first: e.t, last: e.t }; out.push(cl); }
    });
    return out.map(function (c) {
      var best = null, bs = -1, sc = 0;
      c.evs.forEach(function (e) { var s = evScore(e); sc += s; if (s >= bs) { bs = s; best = e; } });
      var title = evTitle(best), m = { key: r.key, li: r.levelIdx, mode: r.mode, imp: best.t, a: best.a, b: best.b, title: title, kind: best.kind || best.type };
      // combos: 3+ hits from the same attacker
      var byA = {}; c.evs.forEach(function (e) { if (e.type === 'hit' && e.a) byA[e.a] = (byA[e.a] || 0) + 1; });
      Object.keys(byA).forEach(function (a) { if (byA[a] >= 3) { sc += 2 * byA[a]; if (bs < 7) { m.title = TITLE.combo + ' x' + byA[a]; m.a = a; } } });
      // close finishes
      var fins = c.evs.filter(function (e) { return e.type === 'finish'; });
      if (fins.length >= 2) {
        fins.sort(function (x, y) { return (x.time || x.t) - (y.time || y.t); });
        if (Math.abs((fins[1].time || fins[1].t) - (fins[0].time || fins[0].t)) < 0.8) { sc += 8; m.title = TITLE.photo; m.a = fins[0].id; m.b = fins[1].id; m.imp = fins[0].t; m.kind = 'photo'; }
      }
      if (best.type === 'fall') m.imp = best.t - 0.7; // the drop happened just before the respawn
      if (best.type === 'finish' || best.type === 'bigair') m.a = best.id;
      if (best.type === 'fall') m.a = best.id;
      if (best.type === 'betray') { m.b = (best.victims || [])[0]; }
      if (best.type === 'boom' && best.pos) m.pos = best.pos;
      m.score = sc; m.t0 = c.first - 1.8; m.t1 = c.last + 1.8;
      m.id = r.key + ':' + Math.round(m.imp * 10);
      return m;
    });
  }
  function framesCover(r, t0, t1) {
    var k = r.kept; if (!k.length) return false;
    var n = 0; for (var i = 0; i < k.length; i++) if (k[i].t >= t0 && k[i].t <= t1) n++;
    return n >= Math.min((t1 - t0) * HZ * 0.6, 9); // ~0.6 s of footage is enough (a finish ends the recording right after)
  }
  function pruneRace(r, keepMs) {
    r.kept = r.kept.filter(function (f) { for (var i = 0; i < keepMs.length; i++) if (f.t >= keepMs[i].t0 - 1 && f.t <= keepMs[i].t1 + 1) return true; return false; });
  }
  function rankAll(list) { return list.slice().sort(function (a, b) { return b.score - a.score; }); }

  // ------------------------------------------------------------------ songs
  var songCache = {}; // id -> Promise<{buffer}|{el}|null>
  function songUrl(s) { return (R.musicBase || 'music/') + s.file; }
  function loadSong(s) {
    if (songCache[s.id]) return songCache[s.id];
    var url = songUrl(s);
    var p = new Promise(function (res) {
      var ac = window.Audio2 && Audio2.ctx && Audio2.ctx();
      function viaElement() {
        // file:// pages cannot fetch(): an <audio> element still plays the file (not analysable)
        try {
          var el = new Audio(); el.preload = 'auto'; var done = false;
          el.addEventListener('canplaythrough', function () { if (!done) { done = true; res({ el: el }); } });
          el.addEventListener('error', function () { if (!done) { done = true; res(null); } });
          setTimeout(function () { if (!done) { done = true; res(null); } }, 6000);
          el.src = url; el.load();
        } catch (e) { res(null); }
      }
      if (!ac || !window.fetch || location.protocol === 'file:') { viaElement(); return; }
      fetch(url).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); })
        .then(function (ab) { return new Promise(function (ok, ko) { var pr = ac.decodeAudioData(ab, ok, ko); if (pr && pr.then) pr.then(ok, ko); }); })
        .then(function (buf) { s.best = energeticOffset(buf, s); res({ buffer: buf }); })
        .catch(function () { viaElement(); });
    });
    songCache[s.id] = p;
    return p;
  }
  // loudest/most energetic 24 s window (RMS over 1 s blocks), snapped to the beat grid
  function energeticOffset(buf, s) {
    try {
      var d = buf.getChannelData(0), sr = buf.sampleRate, blk = sr, n = Math.floor(d.length / blk), rms = [];
      for (var i = 0; i < n; i++) { var acc = 0; for (var j = i * blk; j < (i + 1) * blk; j += 8) acc += d[j] * d[j]; rms.push(Math.sqrt(acc / (blk / 8))); }
      var W = 24, best = -1, bi = s.offs[0];
      for (i = 8; i + W < n - 4; i++) { var sum = 0; for (j = i; j < i + W; j++) sum += rms[j]; if (sum > best) { best = sum; bi = i; } }
      return bi;
    } catch (e) { return null; }
  }
  function snapBeat(s, t) { var beat = 60 / s.bpm; return s.phase + Math.max(0, Math.round((t - s.phase) / (beat * 4))) * beat * 4; }

  // ------------------------------------------------------------------ plan
  function allMoments() {
    if (!partie) return [];
    var list = [];
    partie.races.forEach(function (r, ri) {
      (r.moments || moments(r)).forEach(function (m) { if (framesCover(r, m.imp - 1, m.imp + 1)) { m.ri = ri; list.push(m); } });
    });
    // the final winning finish of the partie gets a bonus: good closer
    var last = partie.races.length - 1;
    list.forEach(function (m) { if (m.ri === last && (m.title === TITLE.finish1 || m.kind === 'photo')) m.score += 4; });
    return list;
  }
  var CAMS = ['orbit', 'low', 'follow', 'side', 'crane'];
  function makePlan(songPref) {
    var list = allMoments(); if (!list.length) return null;
    var avail = SONGS.filter(function (s) { return !s.failed; });
    var s = songPref || (avail.length ? avail[(Math.random() * avail.length) | 0] : PROC);
    var bar = 4 * 60 / s.bpm, nb = Math.max(2, Math.min(4, Math.round(4.2 / bar)));
    var picked = [], total = 0, seenTitle = {};
    var pool = rankAll(list);
    while (pool.length && picked.length < 6 && total < 26) {
      pool.forEach(function (m) { m._s = m.score * Math.pow(0.55, seenTitle[m.title] || 0); });
      pool.sort(function (a, b) { return b._s - a._s; });
      var m = pool.shift();
      if (picked.some(function (p) { return p.key === m.key && Math.abs(p.imp - m.imp) < 3; })) continue;
      var bars = nb + (m.score >= 9 && (nb + 1) * bar <= 6.2 ? 1 : 0);
      picked.push({ m: m, bars: bars }); total += bars * bar; seenTitle[m.title] = (seenTitle[m.title] || 0) + 1;
    }
    // stretch to >= 15 s
    var guard = 0;
    while (total < 15 && guard++ < 20) {
      var grown = false;
      for (var i = 0; i < picked.length && total < 15; i++) if ((picked[i].bars + 1) * bar <= 6.5) { picked[i].bars++; total += bar; grown = true; }
      if (!grown) break;
    }
    picked.sort(function (a, b) { return a.m.ri - b.m.ri || a.m.imp - b.m.imp; });
    var off0 = s.best != null ? s.best : s.offs[(Math.random() * s.offs.length) | 0];
    var camI = (Math.random() * CAMS.length) | 0;
    return {
      v: 1, song: s.id, bpm: s.bpm, off: s.id === 'proc' ? 0 : +snapBeat(s, off0).toFixed(3),
      clips: picked.map(function (p, i) {
        var m = p.m, cam = m.kind === 'fall' ? 'crane' : (m.title === TITLE.finish1 || m.kind === 'photo') ? 'low' : CAMS[(camI + i) % CAMS.length];
        return { k: m.key, li: m.li, mode: m.mode, imp: +m.imp.toFixed(2), dur: +(p.bars * bar).toFixed(3), title: m.title, a: m.a || null, b: m.b || null, cam: cam, pos: m.pos || null, slow: m.score >= 4 };
      })
    };
  }

  // ------------------------------------------------------------------ playback world (mirror of main.js makeWorld)
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function makeCtx(seed) {
    var scene = new THREE.Scene(), world = new CANNON.World();
    world.gravity.set(0, -20, 0);
    var materials = { ground: new CANNON.Material('ground'), ice: new CANNON.Material('ice'), bouncy: new CANNON.Material('bouncy'), player: new CANNON.Material('player') };
    var dynamic = [], geoCache = {};
    function addBox(o) {
      var s = o.size, p = o.pos;
      var body = new CANNON.Body({ mass: o.mass || 0, material: o.material || materials.ground });
      body.addShape(new CANNON.Box(new CANNON.Vec3(s[0] / 2, s[1] / 2, s[2] / 2)));
      body.position.set(p[0], p[1], p[2]);
      if (o.rot) body.quaternion.setFromEuler(o.rot[0], o.rot[1], o.rot[2], 'XYZ');
      if (o.kinematic) { body.type = CANNON.Body.KINEMATIC; body.mass = 0; body.updateMassProperties(); }
      world.addBody(body);
      var mesh = null;
      if (o.visible !== false) {
        var key = s.join(','), geo = geoCache[key] || (geoCache[key] = new THREE.BoxGeometry(s[0], s[1], s[2]));
        mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: o.color == null ? 0xcccccc : o.color }));
        mesh.castShadow = o.castShadow !== false; mesh.receiveShadow = o.receiveShadow !== false;
        mesh.position.copy(body.position); mesh.quaternion.copy(body.quaternion); scene.add(mesh);
      }
      var rec = { body: body, mesh: mesh };
      if (mesh && (o.mass || o.kinematic)) dynamic.push(rec);
      return rec;
    }
    return { THREE: THREE, CANNON: CANNON, scene: scene, world: world, materials: materials, dynamic: dynamic, addBox: addBox, rng: mulberry32(seed) };
  }
  function buildWorld(r) {
    var ctx = makeCtx(r.seed), lvl;
    try {
      if (r.mode === 'ring' && window.Arenas && Arenas.ring) lvl = Arenas.ring.build(ctx);
      else lvl = (window.Levels[r.levelIdx] || window.Levels[0]).build(ctx);
    } catch (e) { lvl = { update: function () { } }; console.warn('replay level build', e); }
    if (!ctx.scene.background) ctx.scene.background = new THREE.Color(0x87d8ff);
    var hasLight = false; ctx.scene.traverse(function (o) { if (o.isLight) hasLight = true; });
    if (!hasLight) { ctx.scene.add(new THREE.HemisphereLight(0xffffff, 0x667788, 0.8)); var d = new THREE.DirectionalLight(0xffffff, 0.8); d.position.set(10, 30, -10); ctx.scene.add(d); }
    var sun = lvl.sun || null;
    if (!sun) ctx.scene.traverse(function (o) { if (o.isDirectionalLight && !sun) sun = o; });
    if (sun) {
      sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
      var sc = sun.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 160; sc.updateProjectionMatrix();
      if (!sun.target.parent) ctx.scene.add(sun.target);
      sun.userData.rpOffset = sun.position.clone().sub(sun.target.position).normalize().multiplyScalar(60);
    }
    var W = { ctx: ctx, lvl: lvl, sun: sun, puppets: {}, r: r, fx: [] };
    Object.keys(r.players).forEach(function (id) {
      var p = r.players[id], o = { id: id, color: p.color, name: p.name, look: p.look };
      if (p.seedKey) o.seedKey = p.seedKey;
      try { W.puppets[id] = Rig.createRemote(ctx, o); W.puppets[id].setVisible(false); W.puppets[id]._vis = false; } catch (e) { console.warn('replay puppet', e); }
    });
    return W;
  }
  function disposeWorld(W) {
    Object.keys(W.puppets).forEach(function (id) { try { W.puppets[id].dispose(); } catch (e) { } });
    try { if (W.lvl && W.lvl.dispose) W.lvl.dispose(); } catch (e) { }
    W.ctx.scene.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
    });
  }

  // ------------------------------------------------------------------ overlay (letterbox, REPLAY tag, titles)
  function makeOverlay() {
    var cv = document.createElement('canvas'); cv.width = 1024; cv.height = 576;
    var g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv);
    tex.minFilter = THREE.LinearFilter;
    var scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    var mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    var state = '';
    function draw(o) {
      var key = JSON.stringify(o); if (key === state) return; state = key;
      g.clearRect(0, 0, 1024, 576);
      // letterbox
      g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 46); g.fillRect(0, 530, 1024, 46);
      if (o.fade > 0) { g.fillStyle = 'rgba(0,0,0,' + Math.min(1, o.fade) + ')'; g.fillRect(0, 0, 1024, 576); }
      if (o.flash > 0) { g.fillStyle = 'rgba(255,255,255,' + (0.6 * o.flash) + ')'; g.fillRect(0, 46, 1024, 484); }
      // REPLAY tag
      g.font = '700 22px Inter, Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
      g.fillStyle = (o.blink ? '#ff3b30' : '#7a1d18'); g.beginPath(); g.arc(30, 23, 8, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.fillText('REPLAY', 46, 24);
      g.textAlign = 'right'; g.fillStyle = '#d9d4ca'; g.font = '600 18px Inter, Arial, sans-serif';
      g.fillText('Meilleurs moments de la partie  ' + o.idx + '/' + o.n, 1000, 24);
      if (o.slow) { g.textAlign = 'left'; g.fillStyle = '#ffd23f'; g.font = '700 18px Inter, Arial, sans-serif'; g.fillText('RALENTI', 30, 553); }
      // title card
      if (o.title && o.ta > 0) {
        var s = o.ts, a = o.ta;
        g.save(); g.globalAlpha = a; g.translate(512, 404); g.rotate(-0.035); g.scale(s, s);
        g.font = '400 84px Anton, Impact, "Arial Black", sans-serif'; g.textAlign = 'center';
        var w = g.measureText(o.title).width + 60;
        g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(-w / 2 + 9, -52 + 9, w, 104);
        g.fillStyle = o.col || '#ff6a13'; g.fillRect(-w / 2, -52, w, 104);
        g.fillStyle = '#fff'; g.fillText(o.title, 0, 6);
        if (o.sub) {
          g.font = '700 28px Inter, Arial, sans-serif'; var w2 = g.measureText(o.sub).width + 30;
          g.fillStyle = '#15171a'; g.fillRect(-w2 / 2, 58, w2, 42); g.fillStyle = '#fff'; g.fillText(o.sub, 0, 80);
        }
        g.restore();
      }
      tex.needsUpdate = true;
    }
    return { scene: scene, cam: cam, draw: draw, dispose: function () { tex.dispose(); mat.dispose(); } };
  }
  var TITLE_COL = { 'TRAHISON !': '#c2361a', 'K.O. !': '#c2361a', 'HOME RUN !': '#2a9d8f', 'BOUM !': '#e8743b', 'VICTOIRE': '#d9a520', 'PHOTO FINISH !': '#3a7bd5', 'ÉLECTROCUTÉ !': '#3a7bd5' };

  // ------------------------------------------------------------------ compilation player
  function frameIndexAt(frames, t) { // last index with frames[i].t <= t
    var lo = 0, hi = frames.length - 1; if (hi < 0 || frames[0].t > t) return -1;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (frames[mid].t <= t) lo = mid; else hi = mid - 1; }
    return lo;
  }
  function build(plan) {
    if (!partie || !partie.races.length) return null;
    var local = makePlan(plan ? songById(plan.song) : null);
    if (!plan) plan = local;
    if (!plan || !plan.clips.length) return null;
    var byKey = {}; partie.races.forEach(function (r) { byKey[r.key] = r; });
    // resolve clips against local data; fill holes with local moments
    var spare = local ? local.clips.slice() : [];
    var clips = plan.clips.map(function (c) {
      var r = byKey[c.k];
      if (r && framesCover(r, c.imp - 1, c.imp + 1)) return { c: c, r: r };
      for (var i = 0; i < spare.length; i++) {
        var s = spare[i], rr = byKey[s.k];
        if (rr && !plan.clips.some(function (pc) { return pc.k === s.k && Math.abs(pc.imp - s.imp) < 3; })) { spare.splice(i, 1); var cc = JSON.parse(JSON.stringify(s)); cc.dur = c.dur; return { c: cc, r: rr }; }
      }
      return { c: c, r: null }; // shown as a title card on black
    });
    var t = 0;
    clips.forEach(function (x) { x.start = t; t += x.c.dur; });
    var duration = t;
    var song = songById(plan.song) || PROC;

    var comp = { duration: duration, plan: plan, time: 0, done: false };
    var worlds = {}, renderer = null, target = null, cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 600), ov = null;
    var curI = -1, W = null, vbase = 0, pushI = 0, camS = null, src = null, el = null, srcGain = null, acT0 = 0, usingProc = false;
    var lastEv = -1e9, slowNow = false, flash = 0, prepared = false;

    function prepare() {
      if (prepared) return; prepared = true;
      clips.forEach(function (x) { if (x.r && !worlds[x.r.key]) worlds[x.r.key] = buildWorld(x.r); });
      ov = makeOverlay();
    }
    comp.prepare = prepare;
    // recorded time for clip time tau: impact at 40%, slow-mo (0.35x) around the impact
    function mapTimes(x) {
      var c = x.c, n = Math.ceil(c.dur * 60) + 1, rt = new Float32Array(n), ti = Math.round(0.4 * c.dur * 60), dt = 1 / 60;
      function sp(r) { if (!c.slow) return 1; var d = (r - c.imp); return 1 - 0.65 * Math.exp(-(d * d) / (2 * 0.22 * 0.22)); }
      rt[ti] = c.imp;
      for (var i = ti + 1; i < n; i++) rt[i] = rt[i - 1] + dt * sp(rt[i - 1]);
      for (i = ti - 1; i >= 0; i--) rt[i] = rt[i + 1] - dt * sp(rt[i + 1]);
      x.rt = rt;
    }
    clips.forEach(mapTimes);
    function rtAt(x, tau) { var f = Math.max(0, Math.min(x.rt.length - 1.001, tau * 60)), i = Math.floor(f); return x.rt[i] + (x.rt[i + 1] - x.rt[i]) * (f - i); }

    function startSong() {
      var A = window.Audio2, ac = A && A.ctx && A.ctx();
      if (song.id === 'proc') { usingProc = true; if (A) A.play('replay', { restart: true, fade: 0.2 }); return; }
      loadSong(song).then(function (res) {
        if (comp.done || comp.stopped) return;
        if (res && res.buffer && ac) {
          if (A.duck) A.duck(true, 0.4);
          src = ac.createBufferSource(); src.buffer = res.buffer; srcGain = ac.createGain();
          src.connect(srcGain); srcGain.connect(A.musicOut());
          var now = ac.currentTime, lag = comp.time; // keep the cut grid: start the song where the video is
          acT0 = now + 0.03 - lag;
          srcGain.gain.setValueAtTime(0.0001, now); srcGain.gain.exponentialRampToValueAtTime(1, now + 0.35);
          var end = acT0 + duration; srcGain.gain.setValueAtTime(1, Math.max(now + 0.4, end - 1.3)); srcGain.gain.linearRampToValueAtTime(0.0001, end + 0.2);
          src.start(now + 0.03, plan.off + lag); src.stop(end + 0.3);
        } else if (res && res.el) {
          if (A && A.duck) A.duck(true, 0.4);
          el = res.el; var vol = 0.6; try { var st = JSON.parse(localStorage.getItem('crr_audio') || '{}'); if (st.music != null) vol = st.mute ? 0 : st.music; } catch (e) { }
          el.volume = Math.min(1, vol * 1.2); el.currentTime = plan.off + comp.time; el._vol = el.volume; var pr = el.play(); if (pr && pr.catch) pr.catch(function () { });
        } else { song.failed = true; usingProc = true; if (A) A.play('replay', { restart: true, fade: 0.2 }); }
      });
    }
    function clock(dt) {
      var A = window.Audio2, ac = A && A.ctx && A.ctx();
      if (src && ac) return Math.max(comp.time, ac.currentTime - acT0);
      if (el && !el.paused && el.currentTime > 0) { var t = el.currentTime - plan.off; if (Math.abs(t - comp.time) < 0.3) return Math.max(comp.time, t); }
      return comp.time + dt;
    }

    comp.start = function (rend, tgt) {
      renderer = rend; target = tgt || null; prepare();
      comp.time = 0; curI = -1; startSong();
    };
    function enterClip(i) {
      curI = i; var x = clips[i];
      W = x.r ? worlds[x.r.key] : null; vbase = (i + 1) * 1e7; slowNow = false; flash = 0;
      if (!W) return;
      var frames = x.r.kept;
      pushI = Math.max(0, frameIndexAt(frames, x.rt[0] - 0.4));
      Object.keys(W.puppets).forEach(function (id) { W.puppets[id].setVisible(false); W.puppets[id]._vis = false; });
      lastEv = x.rt[0];
      camS = { style: x.c.cam, pos: null, look: null, ang: Math.random() * 6.28, h: 0 };
      // FX: clear
      W.fx.forEach(function (f) { W.ctx.scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); }); W.fx = [];
    }
    function subjectPos(x) {
      var ids = [x.c.a, x.c.b].filter(function (id) { return id && W.puppets[id] && W.puppets[id]._vis; });
      if (!ids.length) ids = Object.keys(W.puppets).filter(function (id) { return W.puppets[id]._vis; });
      if (!ids.length) return null;
      var p = new THREE.Vector3(), lead = W.puppets[ids[0]].chestPosition();
      if (ids.length > 1 && x.c.b) { var q = W.puppets[ids[1]].chestPosition(); if (lead.distanceTo(q) < 9) { p.copy(lead).add(q).multiplyScalar(0.5); return { p: p, spread: lead.distanceTo(q), id: ids[0] }; } }
      return { p: p.copy(lead), spread: 0, id: ids[0] };
    }
    function velOf(x, id, rt) {
      var fr = x.r.kept, i = frameIndexAt(fr, rt), j = frameIndexAt(fr, rt - 0.4);
      if (i < 0 || j < 0 || !fr[i].s[id] || !fr[j].s[id] || i === j) return null;
      var A = fr[i].s[id], B = fr[j].s[id]; return new THREE.Vector3(A[0] - B[0], 0, A[2] - B[2]);
    }
    function spawnFx(kind, pos, col) {
      var m = new THREE.Mesh(new THREE.SphereGeometry(kind === 'boom' ? 1.2 : 0.45, 14, 10), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, depthWrite: false }));
      m.position.copy(pos); W.ctx.scene.add(m); W.fx.push({ m: m, t: 0, dur: kind === 'boom' ? 0.9 : 0.4, grow: kind === 'boom' ? 4 : 2.2 });
    }
    function eventsBetween(x, a, b) {
      var out = []; x.r.events.forEach(function (e) { if (e.t > a && e.t <= b) out.push(e); }); return out;
    }
    comp.update = function (dt) {
      if (comp.done || !renderer) return;
      comp.time = clock(dt);
      if (comp.time >= duration) { comp.done = true; return; }
      var i = curI; while (i + 1 < clips.length && comp.time >= clips[i + 1].start) i++;
      if (i < 0) i = 0;
      if (i !== curI) enterClip(i);
      var x = clips[i], tau = comp.time - x.start, rt = rtAt(x, tau);
      var titleA = Math.max(0, Math.min(1, tau / 0.12)) * Math.max(0, Math.min(1, (2.0 - tau) / 0.3)), titleS = 1 + 0.6 * Math.exp(-tau * 14);
      var fadeOut = Math.max(0, (comp.time - (duration - 0.6)) / 0.6), fadeIn = Math.max(0, 1 - comp.time / 0.35);
      var sub = '';
      if (x.r) {
        var nm = function (id) { return id && x.r.players[id] ? x.r.players[id].name : ''; };
        sub = nm(x.c.a) && nm(x.c.b) ? nm(x.c.a) + '  ->  ' + nm(x.c.b) : nm(x.c.a);
      }
      var slow = x.c.slow && Math.abs(rt - x.c.imp) < 0.45;
      if (slow && !slowNow) flash = 1;
      slowNow = slow; flash = Math.max(0, flash - dt * 4);
      var rtg = renderer.getRenderTarget(), ac0 = renderer.autoClear;
      if (W) {
        var frames = x.r.kept, ctx = W.ctx;
        // feed puppets up to rt + 0.25 s
        while (pushI < frames.length && frames[pushI].t <= rt + 0.25) {
          var f = frames[pushI++];
          Object.keys(f.s).forEach(function (id) { var pp = W.puppets[id]; if (pp) { pp.pushState(vbase + f.t * 1000, f.s[id]); if (!pp._vis && f.t <= rt + 0.1) { pp.setVisible(true); pp._vis = true; } } });
        }
        var tSec = performance.now() / 1000;
        Object.keys(W.puppets).forEach(function (id) { var pp = W.puppets[id]; if (pp._vis) pp.update(vbase + rt * 1000, dt, tSec, cam); });
        var fi = frameIndexAt(frames, rt), coop = fi >= 0 ? frames[fi].c : undefined;
        try { if (W.lvl.update) W.lvl.update(rt, x._lrt != null ? Math.max(1 / 600, Math.min(0.1, rt - x._lrt)) : 1 / 60, coop); } catch (e) { }
        x._lrt = rt;
        ctx.dynamic.forEach(function (d) { if (d.mesh) { d.mesh.position.copy(d.body.position); d.mesh.quaternion.copy(d.body.quaternion); } });
        // events -> fx + sfx
        eventsBetween(x, lastEv, rt).forEach(function (e) {
          var who = W.puppets[e.b || e.id || e.a], pos = e.pos ? new THREE.Vector3(e.pos.x, e.pos.y, e.pos.z) : who && who._vis ? who.chestPosition().clone() : null;
          var A = window.Audio2;
          if (e.type === 'boom' || e.kind === 'boom') { if (pos) spawnFx('boom', pos, 0xffa040); if (A) A.sfx('boom', { vol: 0.5 }); }
          else if (e.type === 'hit') { if (pos) spawnFx('hit', pos, e.kind === 'tase' ? 0x7fd6ff : 0xffffff); if (A) A.sfx(e.kind === 'bat' ? 'bat' : e.kind === 'tase' ? 'zap' : 'hit', { vol: 0.45 }); }
          else if (e.type === 'finish' && e.rank === 1) { if (A) A.sfx('cheer', { vol: 0.5 }); }
          else if (e.type === 'betray' && A) A.sfx('ko', { vol: 0.4 });
        });
        lastEv = rt;
        W.fx = W.fx.filter(function (f) {
          f.t += dt; var k = f.t / f.dur; f.m.scale.setScalar(1 + f.grow * k); f.m.material.opacity = 0.85 * (1 - k);
          if (k >= 1) { ctx.scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); return false; } return true;
        });
        // camera
        var sp = subjectPos(x);
        if (sp) {
          var v = velOf(x, sp.id, rt) || new THREE.Vector3(0, 0, 1); if (v.lengthSq() < 0.01) v.set(0, 0, 1); v.normalize();
          var side = new THREE.Vector3(v.z, 0, -v.x), d = (slow ? 3.6 : 5) + sp.spread * 0.6, P = sp.p, want = new THREE.Vector3(), look = P.clone();
          camS.ang += dt * (slow ? 0.25 : 0.6);
          var st = camS.style;
          if (st === 'orbit') want.set(P.x + Math.sin(camS.ang) * d, P.y + 1.4, P.z + Math.cos(camS.ang) * d);
          else if (st === 'low') { want.copy(P).addScaledVector(v, d * 0.9).addScaledVector(side, 1.6); want.y = P.y - 0.5; look.y += 0.4; }
          else if (st === 'follow') { want.copy(P).addScaledVector(v, -d).addScaledVector(side, 0.8); want.y = P.y + 2.2; }
          else if (st === 'side') { want.copy(P).addScaledVector(side, d * 1.1); want.y = P.y + 0.9; }
          else { var k2 = Math.min(1, tau / Math.max(0.5, x.c.dur)); want.copy(P).addScaledVector(v, -d * 0.6).addScaledVector(side, d * 0.5); want.y = P.y + 7 - 5 * k2; }
          if (!camS.pos) { camS.pos = want.clone(); camS.look = look.clone(); }
          var kk = 1 - Math.exp(-dt * (st === 'crane' ? 3 : 5));
          camS.pos.lerp(want, kk); camS.look.lerp(look, 1 - Math.exp(-dt * 9));
          cam.position.copy(camS.pos); cam.lookAt(camS.look);
          if (W.sun && W.sun.userData.rpOffset) { W.sun.target.position.copy(P); W.sun.position.copy(P).add(W.sun.userData.rpOffset); W.sun.target.updateMatrixWorld(); }
        }
        cam.aspect = target ? target.width / target.height : renderer.domElement.width / renderer.domElement.height; cam.updateProjectionMatrix();
        renderer.setRenderTarget(target); renderer.autoClear = true;
        renderer.render(ctx.scene, cam);
      } else {
        renderer.setRenderTarget(target); renderer.setClearColor(0x111111, 1); renderer.clear();
      }
      ov.draw({ idx: i + 1, n: clips.length, title: x.c.title, sub: sub, ta: W ? titleA : 1, ts: titleS, col: TITLE_COL[x.c.title], slow: slow, flash: +flash.toFixed(2), fade: +(Math.max(fadeOut, fadeIn)).toFixed(2), blink: (comp.time * 2 | 0) % 2 === 0 });
      renderer.autoClear = false; renderer.clearDepth(); renderer.render(ov.scene, ov.cam);
      renderer.autoClear = ac0; renderer.setRenderTarget(rtg);
    };
    comp.stop = function () {
      comp.stopped = true; comp.done = true;
      var A = window.Audio2, ac = A && A.ctx && A.ctx();
      if (src && ac) { try { srcGain.gain.cancelScheduledValues(ac.currentTime); srcGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.15); src.stop(ac.currentTime + 0.8); } catch (e) { } src = null; }
      if (el) { var e2 = el; var iv = setInterval(function () { e2.volume = Math.max(0, e2.volume - 0.08); if (e2.volume <= 0.01) { clearInterval(iv); e2.pause(); } }, 40); el = null; }
      if (A && A.duck) A.duck(false, 0.8);
      Object.keys(worlds).forEach(function (k) { disposeWorld(worlds[k]); }); worlds = {};
      if (ov) ov.dispose();
    };
    return comp;
  }
  function songById(id) { if (id === 'proc') return PROC; for (var i = 0; i < SONGS.length; i++) if (SONGS[i].id === id) return SONGS[i]; return null; }

  // ------------------------------------------------------------------ public
  var R = window.Replay = {
    musicBase: 'music/',
    SONGS: SONGS,
    begin: function (id) { newPartie(id); },
    startRace: function (o) {
      if (!partie) newPartie();
      if (rec) R.endRace();
      o = o || {};
      var players = {};
      (o.players || []).forEach(function (p) { players[p.id] = { name: p.name, color: p.color, look: p.look, seedKey: p.seedKey }; });
      rec = { key: o.startAt != null ? o.startAt : ++partie.seq, levelIdx: o.levelIdx | 0, seed: o.seed | 0, mode: o.mode || 'race', players: players, buf: [], kept: [], events: [], windows: [], lastRecT: -1e9, t: 0 };
      partie.races.push(rec);
    },
    frame: function (raceT, states, coop) {
      var r = rec; if (!r || !states) return;
      r.t = raceT;
      if (raceT < -0.5 || raceT - r.lastRecT < 1 / HZ - 0.004) return;
      r.lastRecT = raceT;
      var f = { t: raceT, s: {} };
      for (var id in states) { var a = states[id]; if (a && a.length >= 7) { f.s[id] = a instanceof Float32Array ? new Float32Array(a) : Float32Array.from(a); if (!r.players[id]) r.players[id] = { name: '?', color: 0x888888 }; } }
      if (coop) { var c = {}, any = false; for (var k in coop) { var v = coop[k]; if (v && typeof v === 'object') { c[k] = { active: !!v.active, count: v.count | 0 }; any = true; } } if (any) f.c = c; }
      r.buf.push(f);
      flush(r, raceT - ROLL);
    },
    event: function (type, data) {
      var r = rec; if (!r) return;
      data = data || {};
      var e = { type: type, t: data.t != null ? data.t : r.t, a: data.a || data.from || null, b: data.b || data.to || null, id: data.id || null, kind: data.kind || null,
        rank: data.rank, time: data.time, victims: data.victims, h: data.h, pos: data.pos || null };
      if (type === 'boom' && !e.kind) e.kind = 'boom';
      if (type === 'throw' && !e.kind) e.kind = 'throw';
      if (r.events.length > 400) r.events.shift();
      r.events.push(e);
      if (evScore(e) >= 1.5) addWindow(r, e.t - PRE, e.t + POST);
    },
    endRace: function () {
      var r = rec; if (!r) return; rec = null;
      flush(r, Infinity);
      r.buf = [];
      var ms = rankAll(moments(r)).slice(0, KEEP_RACE);
      r.moments = ms;
      pruneRace(r, ms);
      // partie-wide cap
      var all = [];
      partie.races.forEach(function (rr) { (rr.moments || []).forEach(function (m) { all.push({ m: m, r: rr }); }); });
      all.sort(function (a, b) { return b.m.score - a.m.score; });
      var keep = all.slice(0, KEEP_PARTIE);
      partie.races.forEach(function (rr) {
        var mine = keep.filter(function (k) { return k.r === rr; }).map(function (k) { return k.m; });
        rr.moments = mine; pruneRace(rr, mine);
      });
    },
    prepare: function () {
      return Promise.all(SONGS.map(function (s) { return loadSong(s).then(function (res) { if (!res) s.failed = true; return res; }); }));
    },
    plan: function () { if (rec) R.endRace(); return makePlan(); },
    buildCompilation: function (plan) { if (rec) R.endRace(); return build(plan || null); },
    // 77-float state from a rig's meshes (remote puppets: interpolated pose as seen on this client)
    fromMeshes: function (meshes) {
      var out = new Float32Array(meshes.length * 7);
      for (var i = 0; i < meshes.length; i++) { var m = meshes[i], o = i * 7; out[o] = m.position.x; out[o + 1] = m.position.y; out[o + 2] = m.position.z; out[o + 3] = m.quaternion.x; out[o + 4] = m.quaternion.y; out[o + 5] = m.quaternion.z; out[o + 6] = m.quaternion.w; }
      return out;
    },
    stats: function () {
      if (!partie) return null;
      return partie.races.map(function (r) { return { key: r.key, level: r.levelIdx, kept: r.kept.length, buf: r.buf.length, events: r.events.length, moments: (r.moments || []).map(function (m) { return m.title + ' ' + m.score.toFixed(1); }) }; });
    }
  };
})();
