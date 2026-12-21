// Cube Ragdoll Race — race intros, played before the countdown.
// Classic: a camera flyover of the course (start -> finish) with the level name.
// Rhythm: every runner gets a cartoon syringe of glowing "sérum" in the arm: they glow and start to bounce.
(function () {
  'use strict';
  var T = THREE, I = null;
  var LEN = 4.2, END = -3.3; // the intro runs over raceTime [END - LEN, END]
  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function ease(u) { return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; }

  function start(R, kind, H) {
    stop();
    I = { R: R, kind: kind, H: H, objs: [], subs: [], shown: false };
    if (kind === 'drop') { I.drop = []; I.crowd = crowd(R); }
    if (kind === 'fly') {
      var sp = R.lvl.spawn || { x: 0, y: 0, z: 0 }, pts = [{ x: sp.x, y: sp.y, z: sp.z }];
      (R.lvl.route || R.lvl.checkpoints || []).forEach(function (p) { pts.push({ x: p.x, y: p.y, z: p.z }); });
      if (R.lvl.finish) pts.push({ x: R.lvl.finish.x, y: R.lvl.finish.y, z: R.lvl.finish.z });
      var cum = [0];
      for (var i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z));
      I.pts = pts; I.cum = cum; I.total = cum[cum.length - 1] || 1;
    }
  }
  function at(s) {
    var P = I.pts, C = I.cum; s = Math.max(0, Math.min(I.total, s));
    for (var i = 1; i < P.length; i++) if (C[i] >= s) { var u = (s - C[i - 1]) / ((C[i] - C[i - 1]) || 1); return { x: P[i - 1].x + (P[i].x - P[i - 1].x) * u, y: P[i - 1].y + (P[i].y - P[i - 1].y) * u, z: P[i - 1].z + (P[i].z - P[i - 1].z) * u }; }
    return P[P.length - 1];
  }
  function rigs() {
    var R = I.R, L = [];
    if (R.rig && !R.spec) L.push(R.rig);
    if (window.Bots) Bots.list().forEach(function (b) { L.push(b.rig); });
    Object.keys(R.remotes || {}).forEach(function (id) { var r = R.remotes[id]; if (r.hasPose && r.hasPose()) L.push(r); });
    return L;
  }
  // ---- classic start: everyone drops from the sky onto the start pen, a crowd cheers ----
  var box = new T.BoxGeometry(1, 1, 1), mats = {};
  function M(c) { return mats[c] || (mats[c] = new T.MeshLambertMaterial({ color: c })); }
  function bx(par, w, h, d, x, y, z, c) { var m = new T.Mesh(box, M(c)); m.scale.set(w, h, d); m.position.set(x, y, z); par.add(m); return m; }
  function fan(i) {
    var SK = [0xffd8b0, 0xe8b088, 0xb07850, 0x7a4a2a], SH = [0xff4f6a, 0x3ac8ff, 0xffd23f, 0x7dff6a, 0xff8a1a, 0xb86aff, 0xffffff], sk = SK[i % 4], g = new T.Group(), aL = new T.Group(), aR = new T.Group();
    bx(g, 0.22, 0.72, 0.24, -0.14, 0.36, 0, 0x2a3a5a); bx(g, 0.22, 0.72, 0.24, 0.14, 0.36, 0, 0x2a3a5a); bx(g, 0.56, 0.68, 0.3, 0, 1.08, 0, SH[(i * 3) % SH.length]); bx(g, 0.42, 0.42, 0.42, 0, 1.66, 0, sk); bx(g, 0.44, 0.13, 0.44, 0, 1.9, 0, [0x2a1a0a, 0xe8c858, 0x1a1a1a][i % 3]);
    aL.position.set(-0.37, 1.38, 0); aR.position.set(0.37, 1.38, 0); bx(aL, 0.17, 0.62, 0.17, 0, -0.3, 0, sk); bx(aR, 0.17, 0.62, 0.17, 0, -0.3, 0, sk); g.add(aL); g.add(aR);
    if (i % 3 === 0) { var sign = bx(aR, 0.9, 0.55, 0.05, 0, -0.75, 0.1, [0xffd23f, 0xff4f6a, 0x3ac8ff][i % 3]); }
    return { g: g, aL: aL, aR: aR, ph: i * 1.37 };
  }
  function crowd(R) {
    var sp = R.lvl.spawn || { x: 0, y: 0, z: 0 }, g = new T.Group(), fans = [], yaw = R.lvl.spawnYaw || 0;
    // bleachers both sides of the start pen + a row behind it
    [-1, 1].forEach(function (s) {
      for (var r = 0; r < 2; r++) { var bh = 4.0 + r * 0.9; bx(g, 1.4, bh, 14, s * (10.4 + r * 1.4), bh / 2, -8.5, r ? 0xff4f6a : 0x3ac8ff);
        for (var i = 0; i < 7; i++) { var f = fan(fans.length); f.g.position.set(s * (10.4 + r * 1.4), bh, -14 + i * 1.9 + r * 0.6); f.g.rotation.y = -s * Math.PI / 2; f.base = f.g.position.y; g.add(f.g); fans.push(f); } }
    });
    var ban = new T.Mesh(new T.PlaneGeometry(10, 1.4), new T.MeshBasicMaterial({ map: bannerTex(), side: T.DoubleSide })); ban.position.set(0, 7.2, -15.6); g.add(ban);
    [-5, 5].forEach(function (x) { bx(g, 0.2, 7.6, 0.2, x, 3.8, -15.6, 0xffffff); });
    g.position.set(sp.x, (sp.y || 0) - 0.95, sp.z + 13.6); R.ctx.scene.add(g);
    var C = { g: g, fans: fans, R: R };
    (function loop() { if (!window.__game || window.__game.race !== R || !g.parent) return; var t = performance.now() / 1000;
      fans.forEach(function (f) { var j = Math.max(0, Math.sin(t * 7 + f.ph)); f.g.position.y = f.base + j * 0.3; f.aL.rotation.z = -2.5 - j * 0.5; f.aR.rotation.z = 2.5 + j * 0.5; });
      requestAnimationFrame(loop); })();
    return C;
  }
  function bannerTex() { var c = document.createElement('canvas'); c.width = 512; c.height = 72; var g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, 512, 72);
    var cols = ['#ff3a5a', '#ff9a1a', '#ffe23a', '#5aff6a', '#3ae0ff', '#b86aff'], txt = 'ALLEZ LES RAGDOLLS !', x = 18; g.font = '900 48px Impact, Arial Black, sans-serif'; g.textBaseline = 'middle';
    for (var i = 0; i < txt.length; i++) { g.fillStyle = cols[i % cols.length]; g.fillText(txt[i], x, 38); x += g.measureText(txt[i]).width; } return new T.CanvasTexture(c); }
  function dropCam(cam, u) {
    var R = I.R, H = I.H, sp = R.lvl.spawn || { x: 0, y: 0, z: 0 };
    if (!I.shown) { I.shown = true; H.center(R.L && R.L.name ? R.L.name : ''); H.sfx('riser');
      var mine = []; if (R.rig && !R.spec) mine.push(R.rig); if (window.Bots && (!window.Net || Net.isHost || (window.__game && __game.solo))) Bots.list().forEach(function (bb) { mine.push(bb.rig); }); mine.forEach(function (r) { var p = r.position(); I.drop.push({ r: r, x: p.x, y: p.y, z: p.z, yaw: r.yaw || 0, landed: false }); }); }
    var hold = u < 0.3;
    I.drop.forEach(function (d, i) { var r = d.r;
      if (hold) r.respawn({ x: d.x, y: d.y + 28 + i * 1.5, z: d.z }, d.yaw);
      else if (!d.landed) { var p = r.position(); if (Math.random() < 0.5) H.part({ x: p.x, y: p.y + 0.5, z: p.z }, 0xffffff, 0.25, 0.4, { x: 0, y: 3, z: 0 });
        if (p.y < d.y + 0.6) { d.landed = true; H.spawnRing({ x: p.x, y: d.y - 0.8, z: p.z }, 0xffd23f); for (var k = 0; k < 18; k++) { var a = Math.random() * 6.28; H.part({ x: p.x, y: d.y - 0.6, z: p.z }, [0xff3a5a, 0xffe23a, 0x3ae0ff, 0x7dff6a][k % 4], 0.3, 0.7, { x: Math.cos(a) * 4, y: 3 + Math.random() * 4, z: Math.sin(a) * 4 }); }
          if (r.addVel) r.addVel(new CANNON.Vec3(0, 7, 0)); H.sfx('boing'); H.shake(0.35); } } });
    if (u > 0.3 && !I.said1) { I.said1 = true; H.center('ILS TOMBENT DU CIEL'); }
    if (u > 0.72 && !I.said2) { I.said2 = true; H.center('SPLAT !'); }
    var who = R.spec && window.Bots ? (Bots.list()[R.specIdx || 0] || {}).rig : R.rig, f = who && who.forward ? who.forward() : { x: 0, z: 1 };
    var c = who ? who.position() : sp, k = ease(clamp((u - 0.25) / 0.6));
    cam.position.set(sp.x + f.x * 10 - f.z * 6, sp.y + 6 + (1 - k) * 2, sp.z + f.z * 10 + f.x * 6);
    var ty = u < 0.3 ? sp.y + 26 : Math.max(sp.y, c.y);
    cam.lookAt(sp.x, ty, sp.z);
    return true;
  }
  // a cartoon syringe: glass tube, glowing liquid, plunger, needle (local -y = needle tip)
  function syringe() {
    var g = new T.Group();
    var glass = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.6, 14, 1, true), new T.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: T.DoubleSide }));
    var liq = new T.Mesh(new T.CylinderGeometry(0.095, 0.095, 0.56, 14), new T.MeshBasicMaterial({ color: 0x7dff6a }));
    var plg = new T.Group(); plg.add(new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.5, 8), new T.MeshLambertMaterial({ color: 0xdddddd })));
    var cap = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 0.04, 14), new T.MeshLambertMaterial({ color: 0xff2bd6 })); cap.position.y = 0.25; plg.add(cap);
    var head = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.04, 14), new T.MeshLambertMaterial({ color: 0x333333 })); head.position.y = -0.25; plg.add(head);
    plg.position.y = 0.55;
    var wing = new T.Mesh(new T.BoxGeometry(0.42, 0.03, 0.08), new T.MeshLambertMaterial({ color: 0xff2bd6 })); wing.position.y = 0.3;
    var tip = new T.Mesh(new T.CylinderGeometry(0.04, 0.09, 0.08, 10), new T.MeshLambertMaterial({ color: 0xbbbbbb })); tip.position.y = -0.34;
    var ndl = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.36, 6), new T.MeshLambertMaterial({ color: 0xeeeeee })); ndl.position.y = -0.56;
    g.add(glass, liq, plg, wing, tip, ndl);
    g.userData = { liq: liq, plg: plg };
    return g;
  }
  // per render frame; returns true when it drove the camera
  function camera(cam, dt) {
    if (!I) return false;
    var R = I.R, H = I.H, t = H.raceTime(), u = clamp((t - (END - LEN)) / LEN);
    if (t >= END) { finish(); return false; }
    if (I.kind === 'drop') return dropCam(cam, u);
    if (I.kind === 'fly') {
      if (!I.shown) { I.shown = true; H.center(R.L && R.L.name ? R.L.name : ''); H.sfx('riser'); }
      var s = ease(u) * I.total, p = at(s), q = at(s + 14), dx = q.x - p.x, dz = q.z - p.z, dl = Math.hypot(dx, dz) || 1;
      var side = Math.sin(u * Math.PI * 2) * 4;
      cam.position.set(p.x - dx / dl * 7 - dz / dl * side, p.y + 7 + 3 * Math.sin(u * Math.PI), p.z - dz / dl * 7 + dx / dl * side);
      cam.lookAt(q.x, q.y + 1, q.z);
      if (u > 0.8 && !I.fin) { I.fin = true; H.center('ARRIVÉE'); }
      return true;
    }
    // sérum: everyone gets a shot at the same time, the camera on the local player (or the watched bot)
    if (!I.shown) {
      I.shown = true; H.center('INJECTION DU SÉRUM'); H.sfx('riser');
      rigs().forEach(function (r) { var sy = syringe(); R.ctx.scene.add(sy); I.subs.push({ r: r, s: sy, done: false }); });
    }
    var who = R.spec && window.Bots ? (Bots.list()[R.specIdx || 0] || {}).rig : R.rig;
    I.subs.forEach(function (o) {
      var r = o.r, c = r.chestPosition(), f = r.forward ? r.forward() : { x: 0, z: 1 }, sx = -f.z, sz = f.x; // shoulder side
      var arm = { x: c.x + sx * 0.34, y: c.y + 0.12, z: c.z + sz * 0.34 };
      var k = clamp((u - 0.12) / 0.3), push = clamp((u - 0.45) / 0.3);
      var off = 0.9 * (1 - ease(k)) + 0.32;
      o.s.position.set(arm.x + sx * off, arm.y + off * 0.6, arm.z + sz * off);
      o.s.lookAt(arm.x, arm.y, arm.z); o.s.rotateX(Math.PI / 2); // local +y away from the arm
      o.s.rotateX(Math.PI);
      o.s.userData.plg.position.y = 0.55 - push * 0.5;
      o.s.userData.liq.scale.y = Math.max(0.02, 1 - push); o.s.userData.liq.position.y = -0.28 * push;
      o.s.visible = u < 0.85;
      if (push > 0.05 && push < 1 && Math.random() < 0.5) H.part(arm, 0x7dff6a, 0.18, 0.3, { x: (Math.random() - 0.5) * 2, y: 1.5, z: (Math.random() - 0.5) * 2 });
      if (push >= 1 && !o.done) {
        o.done = true; H.spawnRing(c, 0x7dff6a); H.spawnPop(c, 0x7dff6a);
        for (var i = 0; i < 26; i++) { var a = Math.random() * 6.28, v = 2 + Math.random() * 4; H.part(c, i % 2 ? 0x7dff6a : 0xff2bd6, 0.35, 0.6, { x: Math.cos(a) * v, y: 2 + Math.random() * 4, z: Math.sin(a) * v }); }
        if (r === who) { H.sfx('boing'); H.shake(0.4); H.center('SÉRUM INJECTÉ — CALE-TOI SUR LE BEAT !'); }
      }
      if (o.done && Math.random() < 0.6) H.part({ x: c.x + (Math.random() - 0.5) * 0.6, y: c.y - 0.5 + Math.random(), z: c.z + (Math.random() - 0.5) * 0.6 }, 0x7dff6a, 0.2, 0.5, { x: 0, y: 2, z: 0 });
    });
    if (who) {
      var c2 = who.chestPosition(), f2 = who.forward ? who.forward() : { x: 0, z: 1 }, ang = 0.9 - u * 0.9, zoom = 2.6 + u * 1.6;
      var ca = Math.cos(ang), sa = Math.sin(ang), dx2 = f2.x * ca - f2.z * sa, dz2 = f2.x * sa + f2.z * ca;
      cam.position.set(c2.x + dx2 * zoom, c2.y + 0.5 + u * 0.8, c2.z + dz2 * zoom);
      cam.lookAt(c2.x, c2.y + 0.1, c2.z);
    }
    return true;
  }
  function finish() {
    if (!I) return;
    I.subs.forEach(function (o) { I.R.ctx.scene.remove(o.s); });
    if (I.shown && I.H.centerText().match(/SÉRUM|ARRIVÉE|^[^0-9]/) && !/^[0-9]$/.test(I.H.centerText())) I.H.center('Prêts ?');
    I = null;
  }
  function stop() { if (I) { I.subs.forEach(function (o) { if (o.s.parent) o.s.parent.remove(o.s); }); } I = null; }
  window.Intro = { start: start, camera: camera, stop: stop, active: function () { return !!I; }, LEN: LEN };
})();
