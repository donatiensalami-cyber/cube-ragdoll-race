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
    if (I.kind === 'fly') {
      if (!I.shown) { I.shown = true; H.center(R.L && R.L.name ? R.L.name : ''); H.sfx('riser'); }
      var s = ease(u) * I.total, p = at(s), q = at(s + 14), dx = q.x - p.x, dz = q.z - p.z, dl = Math.hypot(dx, dz) || 1;
      var side = Math.sin(u * Math.PI * 2) * 4;
      cam.position.set(p.x - dx / dl * 7 - dz / dl * side, p.y + 7 + 3 * Math.sin(u * Math.PI), p.z - dz / dl * 7 + dx / dl * side);
      cam.lookAt(q.x, q.y + 1, q.z);
      if (u > 0.8 && !I.fin) { I.fin = true; H.center('🏁 ARRIVÉE'); }
      return true;
    }
    // sérum: everyone gets a shot at the same time, the camera on the local player (or the watched bot)
    if (!I.shown) {
      I.shown = true; H.center('💉 INJECTION DU SÉRUM'); H.sfx('riser');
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
        if (r === who) { H.sfx('boing'); H.shake(0.4); H.center('⚡ SÉRUM INJECTÉ — CALE-TOI SUR LE BEAT !'); }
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
