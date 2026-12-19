// FUCKING COOL GAME — L'ÎLE TROPICALE (classic mode, hand-built)
// Plage -> dunes, palettes et palmiers -> crabes -> vagues -> geysers -> lagon (radeaux) -> ponton qui s'effondre
// -> passage sous-marin (courant, palourdes, bulles) -> rondins tournants -> parcours aérien en cubes -> tsunami -> phare.
(function () {
  'use strict';
  var LK = window.LevelKit, Kit = LK.Kit, Course = LK.Course;
  var W = 10, SEA_Y = -1, SAND = 0xf0d49a, PLANK = 0xc89a5a;
  function smooth(u) { return u * u * (3 - 2 * u); }
  function hash(x, z) { var s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
  function vnoise(x, z) { var xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = smooth(xf), v = smooth(zf);
    var a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  function hostish() { return !window.Net || Net.isHost || (window.__game && __game.solo); }

  function build(ctx) {
    var T = ctx.THREE || THREE, C = CANNON;
    var k = new Kit(ctx, { bpm: 118, length: 600 });
    k.env({ seed: 777, fogNear: 220, fogFar: 760,
      pano: { skyTop: 0x1a7aff, skyMid: 0x6ac8ff, horizon: 0xfff2d0, fog: 0xd8f0ff, zenith: 0x0a5ae0, ground: 0x2ad0d8, sun: { color: 0xfff6d8, y: 380, r: 26, glow: 560 }, clouds: 26, cloudDark: 0xd0e4f4,
        layers: [{ type: 'hills', color: 0x3a9a6a, haze: 0.55, base: -4, h: 90 }, { type: 'hills', color: 0x2a7a5a, haze: 0.3, base: -2, h: 50 }] },
      hemiSky: 0xeaf6ff, hemiGround: 0xf2d8a0, hemiI: 0.5, sun: 0xfff2dc, sunI: 0.85, sunDir: [-0.4, 0.8, -0.45] });
    var c = new Course(k, { floor: { tex: 'planks', tint: PLANK }, base: { tex: 'sand', tint: 0xffffff, bottom: -3 }, fence: 'wood', truss: 0x8a5a2a, killY: -3 });
    c.x = 0; c.top = 0; c.startPen({ tex: 'planks', tint: PLANK, wallTex: 'planks', wallTint: 0xb07a40 });
    var P = { x: 0, z: c.z, yaw: 0, y: 0, d: 0 }, pts = [], waterKill = [], tubeRects = [], holes = [], FX = { crabs: [], waves: [], geysers: [], planks: [], clams: [], currents: [], fish: [], tsu: null, spin: [] };
    for (var pz = -16; pz < c.z; pz += 2) pts.push({ x: 0, z: pz, y: 0, m: 'g', w: 16 });

    // ---------- helpers (local frame: +z forward) ----------
    function frame() { k.setXf(P.x, P.z, P.yaw); }
    function adv(len) { P.x += Math.sin(P.yaw) * len; P.z += Math.cos(P.yaw) * len; P.d += len; }
    function axes() { var o = k.tp(0, 0), a = k.tp(1, 0), b = k.tp(0, 1); return { o: o, ex: [a[0] - o[0], a[1] - o[1]], ez: [b[0] - o[0], b[1] - o[1]], yaw: P.yaw }; }
    function toL(A, x, z) { var dx = x - A.o[0], dz = z - A.o[1]; return [dx * A.ex[0] + dz * A.ex[1], dx * A.ez[0] + dz * A.ez[1]]; }
    function toWv(A, lx, lz) { return [lx * A.ex[0] + lz * A.ez[0], lx * A.ex[1] + lz * A.ez[1]]; }
    function sample(len, m, y0, y1, w) { for (var s = 0; s <= len; s += 2) { var u = len ? s / len : 0, wp = k.tp(0, s); pts.push({ x: wp[0], z: wp[1], y: y0 + (y1 - y0) * u, m: m, w: w || W }); } }
    function wp(y, w, lx, lz) { var p = k.tp(lx || 0, lz || 0); k.route.push({ x: p[0], y: y + 2, z: p[1], w: w || W, h: 4, d: w || W, yaw: P.yaw, wp: true }); }
    function rect(lx0, lx1, lz0, lz1) { var a = k.tp(lx0, lz0), b = k.tp(lx1, lz0), cc = k.tp(lx0, lz1), d = k.tp(lx1, lz1); return { x0: Math.min(a[0], b[0], cc[0], d[0]), x1: Math.max(a[0], b[0], cc[0], d[0]), z0: Math.min(a[1], b[1], cc[1], d[1]), z1: Math.max(a[1], b[1], cc[1], d[1]) }; }
    function sandFloor(z0, z1, y, w, lx) { k.solid([w || W, 1.2, z1 - z0], [lx || 0, y - 0.6, (z0 + z1) / 2], SAND, { tex: 'sand' }); k.footprint.push(k.tBox({ x: lx || 0, z: (z0 + z1) / 2, w: w || W, d: z1 - z0 })); }
    function plankFloor(z0, z1, y, w, lx) { k.solid([w || W, 0.5, z1 - z0], [lx || 0, y - 0.25, (z0 + z1) / 2], PLANK, { tex: 'planks' }); }
    function rails(z0, z1, y, w, h) { w = w || W; [-1, 1].forEach(function (s) { k.solid([0.4, h || 1.6, z1 - z0], [s * (w / 2 + 0.2), y + (h || 1.6) / 2, (z0 + z1) / 2], 0, { invisible: true }); }); }
    function rope(z0, z1, y, w) { w = w || W; [-1, 1].forEach(function (s) { for (var z = z0; z <= z1; z += 3) k.deco([0.22, 1.1, 0.22], [s * (w / 2 + 0.2), y + 0.55, z], 0x8a5a2a, { tex: 'planks' }); k.deco([0.08, 0.08, z1 - z0], [s * (w / 2 + 0.2), y + 1.0, (z0 + z1) / 2], 0xe8d8b0); }); }
    function rockWall(z0, z1, y, side, h, w) { w = w || W; k.solid([1.4, h || 2.2, z1 - z0], [side * (w / 2 + 0.7), y + (h || 2.2) / 2 - 0.2, (z0 + z1) / 2], 0x9a8a72, { tex: 'concrete' }); }
    var blob = k.geo('tblob', function () { return new T.IcosahedronGeometry(1, 0); }), cyl = k.geo('tcyl6', function () { return new T.CylinderGeometry(0.5, 0.6, 1, 7); }), cone = k.geo('tcone6', function () { return new T.ConeGeometry(1, 1, 7); });
    function palm(lx, lz, y, s, crown) { // curved trunk + fronds (deco)
      s = s || 1; var lean = (hash(lx, lz) - 0.5) * 0.5;
      for (var i = 0; i < 6; i++) k.addGeo('far|', cyl, [lx + Math.sin(i * 0.25) * lean * 2 * s, y + (0.5 + i) * 0.95 * s, lz], [0, 0, lean * 0.4], [0.55 * s, 1.0 * s, 0.55 * s], i % 2 ? 0x9a6a3e : 0x8a5a32);
      var tx = lx + Math.sin(1.5) * lean * 2 * s, ty = y + 6 * 0.95 * s;
      for (var f = 0; f < 7; f++) { var a = f / 7 * Math.PI * 2; k.addGeo('far|', blob, [tx + Math.cos(a) * 1.5 * s, ty - 0.2 * s, lz + Math.sin(a) * 1.5 * s], [0, -a, 0.35], [2.1 * s, 0.18 * s, 0.6 * s], f % 2 ? 0x3aa83a : 0x2a9a3a); }
      k.addGeo('far|', blob, [tx, ty - 0.3, lz], null, [0.5 * s, 0.4 * s, 0.5 * s], 0x6a4a2a);
      if (crown) return [tx, ty];
    }
    function parasol(lx, lz, y, col) { k.deco([0.1, 2.4, 0.1], [lx, y + 1.2, lz], 0xf2f2f2, { kind: 'far' }); k.addGeo('far|', cone, [lx, y + 2.5, lz], null, [1.6, 0.6, 1.6], col); }
    function hut(lx, lz, y, col) { k.deco([3, 2.4, 3], [lx, y + 1.2, lz], col, { kind: 'far', tex: 'planks' }); k.addGeo('far|', cone, [lx, y + 3.2, lz], [0, 0.785, 0], [2.6, 1.6, 2.6], 0xe8c878); }
    function decoBeach(z0, z1, y) { for (var z = z0 + 3; z < z1 - 2; z += 7) [-1, 1].forEach(function (s) { var r = hash(z, s); var x = s * (W / 2 + 3 + r * 6);
      if (r < 0.45) palm(x, z, y, 0.8 + r * 0.6); else if (r < 0.7) parasol(x, z, y, [0xff4f6a, 0xffd23f, 0x2ad0ff][(r * 30 | 0) % 3]); else if (r < 0.85) hut(s * (W / 2 + 6), z, y, [0x4ac0e0, 0xff7aa8, 0xffd27a][(r * 40 | 0) % 3]); else k.addGeo('far|', blob, [x, y + 0.3, z], [r * 3, r * 5, 0], [1.2, 0.7, 1], 0x8a8070); }); }
    function slope(len, dy, w) { var n = 6, y0 = P.y; frame(); wp(y0, w);
      for (var i = 0; i < n; i++) { var za = len * i / n, zb = len * (i + 1) / n, ya = y0 + dy * smooth(i / n), yb = y0 + dy * smooth((i + 1) / n); k.ramp(0, za - 0.05, ya, zb + 0.05, yb, w || W, SAND, { tex: 'sand', th: 1.4 }); rails(za, zb, Math.min(ya, yb), w, 1.6 + Math.abs(yb - ya)); }
      for (var s = 0; s <= len; s += 2) { var wq = k.tp(0, s); pts.push({ x: wq[0], z: wq[1], y: y0 + dy * smooth(s / len), m: 'g', w: w || W }); }
      adv(len); P.y = y0 + dy; }
    function turn(deg, R, w) { w = w || W; var n = Math.max(4, Math.ceil(Math.abs(deg) / 8)), d = deg * Math.PI / 180 / n, ad = Math.abs(d), L = R * ad; frame(); wp(P.y, w);
      for (var i = 0; i < n; i++) { P.yaw += d / 2; frame(); var len = L + w * ad + 0.3; k.solid([w, 1.2, len], [0, P.y - 0.6, L / 2], SAND, { tex: 'sand' }); k.footprint.push(k.tBox({ x: 0, z: L / 2, w: w, d: len })); rails(L / 2 - len / 2, L / 2 + len / 2, P.y, w);
        sample(L, 'g', P.y, P.y, w); if (i === (n >> 1)) wp(P.y, w); adv(L); P.yaw += d / 2; } }
    function straight(len, o) { o = o || {}; frame(); wp(P.y, o.w); if (o.planks) plankFloor(0, len, P.y, o.w); else sandFloor(0, len, P.y, o.w); rails(0, len, P.y, o.w); if (o.planks) rope(0, len, P.y, o.w); if (o.pad) k.boostPad(0, o.pad, P.y, 4, 3, 11); if (!o.bare) decoBeach(0, len, P.y); sample(len, 'g', P.y, P.y, o.w); adv(len); }
    function cp() { frame(); k.checkpoint(0, 1, P.y, W); }
    function sign(txt, col) { k.sign(0, P.y + 4.6, 2.5, txt, { w: 4, post: false, bg: col || '#ff7a1a' }); }

    // ======================= 1. LA PLAGE =======================
    k.boostPad(0, 4, 0, 4, 3, 10);
    straight(20, { planks: true });
    turn(50, 38);
    // ======================= 2. DUNES, PALETTES ET PALMIERS =======================
    slope(12, 2.6); slope(12, -2.6);
    cp(); sign('PALETTES ET PALMIERS', '#c87a2a'); sandFloor(0, 6, P.y); rails(0, 6, P.y); sample(6, 'g', P.y, P.y); adv(6); frame();
    (function () {
      var y = P.y, stacks = [[-1.6, 1.2, 0.35], [0.4, 3.8, 0.85], [2, 6.4, 1.35], [0.2, 9, 1.85], [-1.8, 11.6, 2.35]], crowns = [[0.2, 15.4, 2.9], [2.2, 19.6, 3.2], [-0.6, 23.8, 2.9]];
      stacks.forEach(function (s) { var h = s[2] + 2; k.solid([2.0, h, 1.6], [s[0], s[2] - h / 2, s[1]], 0xc8a060, { tex: 'planks' }); for (var q = s[2] - 0.3; q > -1.4; q -= 0.32) k.deco([2.04, 0.06, 1.64], [s[0], q, s[1]], 0x7a5a32); wp(s[2], 2.2, s[0], s[1]); });
      crowns.forEach(function (cw) { var cy = cw[2]; k.solid([3.2, 0.5, 3.2], [cw[0], cy - 0.25, cw[1]], 0x3aa83a, { tex: 'grass' });
        for (var f = 0; f < 8; f++) { var a = f / 8 * Math.PI * 2; k.addGeo('far|', blob, [cw[0] + Math.cos(a) * 1.9, cy - 0.35, cw[1] + Math.sin(a) * 1.9], [0, -a, 0.3], [1.9, 0.16, 0.7], f % 2 ? 0x3ab83a : 0x2a9a3a); }
        for (var i = 0; i < 4; i++) k.addGeo('far|', cyl, [cw[0], cy - 1 - i * 1.0, cw[1]], null, [0.7, 1.0, 0.7], i % 2 ? 0x9a6a3e : 0x8a5a32);
        k.addGeo('far|', blob, [cw[0] + 0.4, cy + 0.35, cw[1] - 0.3], null, [0.35, 0.35, 0.35], 0x6a4a2a); wp(cy, 3, cw[0], cw[1]); });
      k.ramp(-0.6, 25.4, 2.9, 33, 0, 3.2, 0xc8a060, { tex: 'planks', th: 0.5 }); // pallet slide
      waterKill.push(rect(-9, 9, 0, 33)); sample(33, 'void', y, y, 12);
      adv(33); P.y = y;
    })();
    straight(8, { bare: true }); slope(12, 2.2); slope(12, -2.2);
    // ======================= 3. LES CRABES =======================
    cp(); sign('ATTENTION AUX CRABES', '#e8432a');
    (function () {
      var y = P.y, L = 40, WW = 16; frame(); sandFloor(0, L, y, WW); rails(0, L, y, WW, 1.4); [-1, 1].forEach(function (s) { rockWall(0, L, y, s, 1.6, WW); }); sample(L, 'g', y, y, WW);
      [[-4.5, 8], [4, 15], [-2, 23], [5, 31]].forEach(function (q) { k.solid([1.8, 1.4, 1.8], [q[0], y + 0.7, q[1]], 0xf2d290, { tex: 'sand' }); [-0.6, 0.6].forEach(function (d) { k.deco([0.5, 0.9, 0.5], [q[0] + d, y + 1.85, q[1] + d], 0xead088, { tex: 'sand' }); k.addGeo('far|', cone, [q[0] + d, y + 2.5, q[1] + d], null, [0.35, 0.5, 0.35], 0xd8b870); }); });
      var A = axes();
      for (var i = 0; i < 8; i++) {
        var z = 4 + i * 4.4, ph = i * 1.7, sp = 0.8 + (i % 3) * 0.35, amp = WW / 2 - 1.5;
        var parts = [{ size: [1.5, 0.7, 1.0], color: 0xe8432a }, { geo: k.geo('crabShell', function () { return new T.SphereGeometry(0.85, 12, 8); }), color: 0xff5a3a },
          { size: [0.55, 0.45, 0.45], off: [-1.05, 0.15, 0.5], color: 0xff6a4a, nobody: true }, { size: [0.55, 0.45, 0.45], off: [1.05, 0.15, 0.5], color: 0xff6a4a, nobody: true },
          { size: [0.12, 0.4, 0.12], off: [-0.25, 0.6, 0.35], color: 0x2a2a2a, nobody: true }, { size: [0.12, 0.4, 0.12], off: [0.25, 0.6, 0.35], color: 0x2a2a2a, nobody: true }];
        for (var l = 0; l < 3; l++) [-1, 1].forEach(function (sd) { parts.push({ size: [0.9, 0.1, 0.12], off: [sd * 0.9, -0.2, -0.3 + l * 0.3], color: 0xc8331a, nobody: true }); });
        var m = k.kin(parts, [0, y + 0.45, z]); m.mesh.children[1].scale.set(1, 0.55, 0.8);
        m.fn = LK.fPath(C, (function (z, ph, sp, amp) { return function (t) { var u = Math.sin(t * sp + ph), dash = Math.max(0, Math.sin(t * 0.5 + ph * 2)) > 0.92 ? 1.8 : 1; return [Math.max(-amp, Math.min(amp, u * amp * dash)), y + 0.45 + Math.abs(Math.sin(t * 9 + ph)) * 0.08, z, 0, Math.sin(t * 2 + ph) * 0.3, 0]; }; })(z, ph, sp, amp));
        FX.crabs.push({ m: m });
      }
      wp(y, WW, 0, 14); wp(y, WW, 0, 28);
      adv(L);
    })();
    turn(-60, 40, 12);
    // ======================= 4. LES VAGUES =======================
    cp(); sign('LES VAGUES : CACHE-TOI DERRIÈRE LES ROCHERS', '#2a8ab8');
    (function () {
      var y = P.y, L = 52, WW = 12; frame(); sandFloor(0, L, y, WW); k.deco([WW / 2, 0.03, L], [WW / 4, y + 0.01, L / 2], 0xd8b878, { kind: 'flat' });
      rockWall(0, L, y, -1, 2.4, WW); rails(0, L, y, WW, 1.4); sample(L, 'g', y, y, WW);
      var rocks = [[3.2, 9], [-1.2, 18], [3.4, 27], [0.6, 36], [3, 45]];
      rocks.forEach(function (r) { k.solid([2.6, 2.2, 1.8], [r[0], y + 1.0, r[1]], 0x8a7a68, { tex: 'concrete' }); k.addGeo('far|', blob, [r[0], y + 1.9, r[1]], [0.3, 0.7, 0], [1.5, 0.8, 1.1], 0x7a6a58); });
      var A = axes(), g = new T.Group(); g.position.set(A.o[0], 0, A.o[1]); g.rotation.y = P.yaw; k.root0.add(g);
      var wm = new T.Mesh(new T.BoxGeometry(2.6, 2.2, L), new T.MeshLambertMaterial({ color: 0x3ad8e8, transparent: true, opacity: 0.75, emissive: 0x0a5a6a })); wm.userData.noCamBlock = true; g.add(wm);
      var foam = new T.Mesh(new T.BoxGeometry(1.2, 0.5, L), new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x808080 })); foam.position.set(-0.9, 1.2, 0); wm.add(foam);
      FX.waves.push({ A: A, y: y, L: L, WW: WW, rocks: rocks, mesh: wm, per: 3.6 });
      wp(y, WW, 0, 18); wp(y, WW, 0, 36);
      adv(L);
    })();
    // ======================= 5. LES GEYSERS =======================
    cp(); sign('GEYSERS', '#2a8ab8');
    (function () {
      var y = P.y, L = 30, WW = 12; frame(); sandFloor(0, L, y, WW); rails(0, L, y, WW); sample(L, 'g', y, y, WW); decoBeach(0, L, y);
      var A = axes();
      for (var r = 0; r < 4; r++) for (var cc = 0; cc < 3; cc++) {
        var lx = (cc - 1) * 3.6 + (r % 2 ? 1.2 : -1.2), lz = 5 + r * 6.5, w = k.tp(lx, lz);
        k.deco([1.6, 0.04, 1.6], [lx, y + 0.02, lz], 0x8a6a4a, { kind: 'flat' }); k.deco([1.0, 0.05, 1.0], [lx, y + 0.03, lz], 0x2a6a8a, { kind: 'flat' });
        var col = new T.Mesh(new T.CylinderGeometry(0.75, 0.95, 1, 12, 1, true), new T.MeshLambertMaterial({ color: 0x7ae8ff, transparent: true, opacity: 0.8, emissive: 0x1a6a8a, side: T.DoubleSide })); col.visible = false; col.userData.noCamBlock = true; k.root0.add(col);
        FX.geysers.push({ x: w[0], z: w[1], y: y, ph: (r * 1.3 + cc * 2.1) % 3.2, col: col });
      }
      wp(y, WW, 0, 15); adv(L);
    })();
    turn(55, 36);
    // ======================= 6. LE LAGON (plateformes mouvantes) =======================
    cp(); sign('LE LAGON : SAUTE DE RADEAU EN RADEAU', '#2ab0a0'); sandFloor(0, 5, P.y); rails(0, 5, P.y); sample(5, 'g', P.y, P.y); adv(5); frame();
    (function () {
      var y = P.y, z = 0, n = 6;
      for (var i = 0; i < n; i++) {
        z += 1.9; var zc = z + 1.7, ph = i * 1.6, sp = 0.9 + (i % 3) * 0.3, turtle = i % 2 === 1;
        var parts = turtle ? [{ size: [3.4, 0.6, 3.4], color: 0x3a8a4a }, { geo: k.geo('shell', function () { return new T.SphereGeometry(1.9, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); }), off: [0, -0.3, 0], color: 0x4aa85a }, { size: [0.8, 0.5, 0.9], off: [0, 0, 2.0], color: 0x6ac87a, nobody: true }]
          : [{ size: [3.4, 0.5, 3.4], color: 0xb8864a, tex: 'planks' }, { size: [3.5, 0.3, 0.3], off: [0, -0.1, -1.2], color: 0x7a5a32, nobody: true }, { size: [3.5, 0.3, 0.3], off: [0, -0.1, 1.2], color: 0x7a5a32, nobody: true }];
        var m = k.kin(parts, [0, y - 0.3, zc]); m.body._ride = true;
        if (turtle) m.mesh.children[1].scale.set(1, 0.35, 1);
        m.fn = LK.fPath(C, (function (zc, ph, sp) { return function (t) { return [Math.sin(t * sp + ph) * 3.2, y - 0.3 + Math.sin(t * 2.1 + ph) * 0.1, zc, 0, Math.sin(t * 0.7 + ph) * 0.25, 0]; }; })(zc, ph, sp));
        wp(y, 3, 0, zc); z += 3.4;
      }
      z += 1.9; waterKill.push(rect(-12, 12, 0, z)); sample(z, 'void', y, y, 14); adv(z);
    })();
    straight(6, { bare: true, planks: true });
    // ======================= 7. LE PONTON QUI S'EFFONDRE =======================
    cp(); sign('LE PONTON POURRI', '#8a5a2a'); plankFloor(0, 3, P.y); sample(3, 'g', P.y, P.y); adv(3); frame();
    (function () {
      var y = P.y, rows = 10, pd = 1.9, A = axes();
      for (var r = 0; r < rows; r++) for (var cc = 0; cc < 3; cc++) {
        var lx = (cc - 1) * 3.2, lz = r * pd + pd / 2, st = { fall: 0 };
        var m = k.kin([{ size: [3.05, 0.35, pd - 0.08], color: (r + cc) % 3 ? 0xb8864a : 0xa0703a, tex: 'planks' }], [lx, y - 0.18, lz]); m.body._ride = true;
        m.fn = (function (lx, lz, st) { return LK.fPath(C, function (t) { if (st.fall && t > st.fall + 4.5) st.fall = 0; var dy = 0, rx = 0;
          if (st.fall) { if (t < st.fall) { rx = Math.sin(t * 60) * 0.04; } else { var e = t - st.fall; dy = -Math.min(14, 9 * e * e); rx = e * 0.6; } }
          return [lx, y - 0.18 + dy, lz, rx, 0, 0]; }); })(lx, lz, st);
        var w = k.tp(lx, lz); FX.planks.push({ x: w[0], z: w[1], y: y, st: st, r: 1.55 });
        if (cc === 1 && r % 3 === 1) wp(y, 3, lx, lz);
      }
      for (var p2 = 0; p2 <= rows; p2 += 2) [-1, 1].forEach(function (s) { k.deco([0.35, 4, 0.35], [s * 4.9, y - 2, p2 * pd], 0x6a4a2a, { tex: 'planks', kind: 'far' }); });
      var L = rows * pd; waterKill.push(rect(-9, 9, 0, L)); sample(L, 'void', y, y, 12); adv(L);
    })();
    straight(10, { planks: true, bare: true });
    // ======================= 8. LE PASSAGE SOUS-MARIN =======================
    cp(); sign('LE PASSAGE SOUS-MARIN', '#1a6aa8');
    (function () {
      var y0 = P.y, D = -9, Lr = 30, Lt = 64, TW = 9, R = 5.2;
      frame(); var A = axes();
      // descent
      for (var i = 0; i < 6; i++) { var za = Lr * i / 6, zb = Lr * (i + 1) / 6, ya = y0 + (D - y0) * smooth(i / 6), yb = y0 + (D - y0) * smooth((i + 1) / 6); k.ramp(0, za - 0.05, ya, zb + 0.05, yb, TW, SAND, { tex: 'sand', th: 1.4 }); rails(za, zb, Math.min(ya, yb), TW, 4 + Math.abs(yb - ya)); }
      // tube floor
      sandFloor(Lr, Lr + Lt, D, TW); rails(Lr, Lr + Lt, D, TW, 5);
      // ascent
      for (var j = 0; j < 6; j++) { var zc = Lr + Lt + Lr * j / 6, zd = Lr + Lt + Lr * (j + 1) / 6, yc = D + (y0 - D) * smooth(j / 6), yd = D + (y0 - D) * smooth((j + 1) / 6); k.ramp(0, zc - 0.05, yc, zd + 0.05, yd, TW, SAND, { tex: 'sand', th: 1.4 }); rails(zc, zd, Math.min(yc, yd), TW, 4 + Math.abs(yd - yc)); }
      var LL = Lr * 2 + Lt;
      for (var s = 0; s <= LL; s += 2) { var u = s < Lr ? D * smooth(s / Lr) : s < Lr + Lt ? D : D * (1 - smooth((s - Lr - Lt) / Lr)), wq = k.tp(0, s); pts.push({ x: wq[0], z: wq[1], y: y0 + u, m: u < -4.5 ? 'sea' : 'g', w: TW }); }
      // glass tube (visual, no camera block)
      var glass = new T.MeshLambertMaterial({ color: 0xaaf0ff, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false, emissive: 0x0a3040 });
      var tg = new T.CylinderGeometry(R, R, Lt + 8, 24, 1, true, Math.PI / 2, Math.PI); tg.rotateX(Math.PI / 2);
      var tube = new T.Mesh(tg, glass); var mid = k.tp(0, Lr + Lt / 2); tube.position.set(mid[0], D, mid[1]); tube.rotation.y = P.yaw; tube.userData.noCamBlock = true; k.root0.add(tube);
      for (var rr = Lr - 4; rr <= Lr + Lt + 4; rr += 6) { var ring = new T.Mesh(new T.TorusGeometry(R, 0.12, 6, 24, Math.PI), new T.MeshLambertMaterial({ color: 0xe8f8ff, emissive: 0x3ae8ff, emissiveIntensity: 0.5 })); var rp = k.tp(0, rr); var ry = rr < Lr ? y0 + D * smooth(rr / Lr) : rr < Lr + Lt ? D : D * (1 - smooth((rr - Lr - Lt) / Lr)); ring.position.set(rp[0], ry, rp[1]); ring.rotation.y = P.yaw; ring.userData.noCamBlock = true; k.root0.add(ring); }
      // rock portals over the shallow ends (the sea surface has holes there)
      [[0, 20], [LL - 20, LL]].forEach(function (q) { var zz = (q[0] + q[1]) / 2; k.deco([TW + 4, 2, q[1] - q[0]], [0, y0 + 5.2, zz], 0x7a6a58, { tex: 'concrete' }); [-1, 1].forEach(function (sd) { k.deco([2, 12, q[1] - q[0]], [sd * (TW / 2 + 1), y0 - 1, zz], 0x8a7a68, { tex: 'concrete' }); });
        holes.push([k.tp(-(TW / 2 + 2), q[0]), k.tp(TW / 2 + 2, q[0]), k.tp(TW / 2 + 2, q[1]), k.tp(-(TW / 2 + 2), q[1])]);
        for (var sh = 0; sh < 6; sh++) k.addGeo('far|', cone, [(sh % 2 ? 1 : -1) * (TW / 2 + 0.3), y0 + 4 - sh * 0.3, q[0] + 2 + sh * 3], [0, 0, (sh % 2 ? 1 : -1) * 1.2], [0.5, 0.9, 0.5], [0xffb0c8, 0xfff0d8, 0xffd0a0][sh % 3]); });
      // the reef: corals, kelp, shells, starfish, a chest
      var cols = [0xff5a8a, 0xffa03a, 0xb86aff, 0xff3a5a, 0x3ae8c8, 0xffe04a];
      for (var cz = Lr - 6; cz < Lr + Lt + 6; cz += 2.2) [-1, 1].forEach(function (sd) { var h = hash(cz, sd), x = sd * (R + 1 + h * 10), fy = D - 0.4;
        if (h < 0.35) { for (var b = 0; b < 4; b++) k.addGeo('far|', cyl, [x + (b - 1.5) * 0.4, fy + 0.6 + b * 0.3, cz + b * 0.2], [0.3 * (b - 1.5), 0, 0.2], [0.35, 1.2 + b * 0.3, 0.35], cols[(b + (h * 10 | 0)) % cols.length]); }
        else if (h < 0.6) { for (var kk = 0; kk < 3; kk++) k.addGeo('far|', blob, [x + kk * 0.3, fy + 1.5 + kk * 1.4, cz], [0, h * 6, 0.2], [0.25, 1.4, 0.12], 0x2a9a4a); }
        else if (h < 0.75) k.addGeo('far|', blob, [x, fy + 0.5, cz], null, [1.3, 0.9, 1.3], cols[(h * 40 | 0) % cols.length]);
        else if (h < 0.88) { for (var st = 0; st < 5; st++) { var a = st / 5 * Math.PI * 2; k.addGeo('far|', cone, [x + Math.cos(a) * 0.35, fy + 0.1, cz + Math.sin(a) * 0.35], [Math.PI / 2, 0, -a + Math.PI / 2], [0.18, 0.7, 0.08], 0xff7a3a); } }
        else k.addGeo('far|', cone, [x, fy + 0.4, cz], [0.4, h * 5, 0], [0.7, 0.9, 0.7], 0xfff0e0); });
      k.deco([1.6, 1.0, 1.0], [R + 2.5, D + 0.1, Lr + Lt / 2], 0x8a5a2a, { tex: 'planks', kind: 'far' }); k.deco([1.7, 0.2, 1.1], [R + 2.5, D + 0.7, Lr + Lt / 2], 0xffd23f, { kind: 'far' });
      // obstacles: bubble current (push back), giant clams (snap), bubble jets (hop)
      FX.currents.push({ A: A, z0: Lr + 6, z1: Lr + 22, D: D });
      [[Lr + 30, -2], [Lr + 40, 2], [Lr + 50, -1.5]].forEach(function (q, i) {
        var top = new T.Mesh(new T.SphereGeometry(1.7, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshLambertMaterial({ color: 0xf4b8d8, emissive: 0x402030 })); var bot = top.clone(); bot.rotation.x = Math.PI;
        var g = new T.Group(); var wq = k.tp(q[1], q[0]); g.position.set(wq[0], D, wq[1]); g.rotation.y = P.yaw; top.scale.set(1, 0.6, 1); bot.scale.set(1, 0.4, 1); var hinge = new T.Group(); hinge.position.z = -1.6; top.position.z = 1.6; hinge.add(top); g.add(hinge); g.add(bot);
        var pearl = new T.Mesh(new T.SphereGeometry(0.4, 12, 10), new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8090a0 })); pearl.position.y = 0.3; g.add(pearl); k.root0.add(g);
        FX.clams.push({ x: wq[0], z: wq[1], y: D, hinge: hinge, ph: i * 1.1 });
        k.boostPad(q[1] > 0 ? -2.6 : 2.6, q[0] - 3, D, 2.6, 2.2, 7, { vy: 8, color: 0x7ae8ff });
      });
      // fish schools + light shafts
      for (var fs = 0; fs < 7; fs++) { var grp = new T.Group(), fc = cols[fs % cols.length]; for (var f2 = 0; f2 < 6; f2++) { var fish = new T.Mesh(new T.ConeGeometry(0.22, 0.8, 6), new T.MeshLambertMaterial({ color: fc, emissive: fc, emissiveIntensity: 0.2 })); fish.rotation.z = -Math.PI / 2; fish.position.set(f2 * 0.5 % 1.5, (f2 % 3) * 0.4, (f2 / 3 | 0) * 0.6); grp.add(fish); }
        var cz2 = Lr + 4 + fs * 9, ctr = k.tp((fs % 2 ? 1 : -1) * (R + 4), cz2); k.root0.add(grp); FX.fish.push({ g: grp, cx: ctr[0], cz: ctr[1], y: D + 2 + (fs % 3), r: 3 + (fs % 2) * 2, sp: 0.5 + fs * 0.07 }); }
      for (var ls = 0; ls < 8; ls++) { var sh2 = new T.Mesh(new T.PlaneGeometry(2.5, 14), new T.MeshBasicMaterial({ color: 0xc8f8ff, transparent: true, opacity: 0.12, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); var lp = k.tp((ls % 2 ? 1 : -1) * (R + 2 + ls), Lr + 4 + ls * 7.5); sh2.position.set(lp[0], D + 4, lp[1]); sh2.rotation.set(0, P.yaw + ls, 0.3); sh2.userData.noCamBlock = true; k.root0.add(sh2); }
      tubeRects.push(rect(-(TW / 2 + 3), TW / 2 + 3, -2, LL + 2));
      wp(D, TW, 0, Lr + 8); wp(D, TW, 0, Lr + 26); wp(D, TW, 0, Lr + Lt - 4);
      adv(LL); P.y = y0;
    })();
    straight(10, { pad: 5 });
    // ======================= 9. LES RONDINS TOURNANTS =======================
    cp(); sign('RONDINS TOURNANTS', '#8a5a2a'); sandFloor(0, 4, P.y); rails(0, 4, P.y); sample(4, 'g', P.y, P.y); adv(4); frame();
    (function () {
      var y = P.y, z = 0, R = 1.15;
      for (var i = 0; i < 3; i++) { var len = 8.5, zc = z + len / 2 + 0.6, b = [0, y - R, zc];
        var m = k.kin([{ cyl: true, r: R, len: len, seg: 14, color: 0x9a6a3e, tex: 'planks' }, { cyl: true, r: R + 0.05, len: 0.3, seg: 14, off: [0, 0, len / 2 - 0.2], color: 0xe8c890, nobody: true }, { cyl: true, r: R + 0.05, len: 0.3, seg: 14, off: [0, 0, -len / 2 + 0.2], color: 0xe8c890, nobody: true }], b);
        m.body._ride = true; m.fn = LK.fSpin(C, b, [0, 0, 1], (i % 2 ? -1 : 1) * 1.3, i);
        wp(y, 2, 0, zc); z += len + 1.3; }
      z += 0.6; waterKill.push(rect(-9, 9, 0, z)); sample(z, 'void', y, y, 12); adv(z);
    })();
    straight(6, { bare: true });
    // ======================= 10. LE PARCOURS AÉRIEN (cubes) =======================
    cp(); sign('PARCOURS DANS LES NUAGES', '#5dbb3a'); sandFloor(0, 4, P.y); rails(0, 4, P.y); sample(4, 'g', P.y, P.y); adv(4); frame();
    (function () {
      var y = P.y, B = 1.8, list = [], tex = ['mcGrass', 'mcSand', 'mcWood'];
      var steps = [[0, 1.4, 0.8], [1.6, 3.4, 1.6], [0, 5.4, 2.4], [-1.8, 7.4, 3.2], [0, 9.4, 4.0], [1.8, 11.4, 4.8], [0, 13.4, 5.6]]; // staircase up
      var path = [[0, 16.4, 5.6], [2.4, 19.4, 5.6, 'm'], [0, 22.6, 6.2], [-2.2, 25.4, 6.2], [-2.2, 28.4, 7.0], [0, 31.4, 7.0, 'm'], [2.2, 34.4, 7.0], [2.2, 37.4, 7.0], [0, 40.6, 7.6], [0, 43.6, 7.6]];
      steps.concat(path).forEach(function (q, i) {
        if (q[3] === 'm') { var m = k.kin([{ size: [B, B, B], color: 0xffffff, tex: tex[i % 3] }], [q[0], y + q[2] - B / 2, q[1]]); m.body._ride = true; m.fn = LK.fPath(C, (function (q, i) { return function (t) { return [q[0] + Math.sin(t * 1.4 + i) * 2.2, y + q[2] - B / 2, q[1], 0, 0, 0]; }; })(q, i)); wp(y + q[2], 2, 0, q[1]); }
        else { k.solid([B, B, B], [q[0], y + q[2] - B / 2, q[1]], 0xffffff, { tex: tex[i % 3] }); wp(y + q[2], 2, q[0], q[1]); }
      });
      // cloud puffs
      for (var cl = 0; cl < 14; cl++) { var cx = (hash(cl, 3) - 0.5) * 30, cz = hash(cl, 7) * 46, cy = y + 3 + hash(cl, 9) * 8; for (var q2 = 0; q2 < 3; q2++) k.addGeo('far|', blob, [cx + q2 * 1.2, cy, cz + q2 * 0.5], null, [2, 1.1, 1.6], 0xffffff); }
      var top = y + 7.6; k.solid([6, 0.6, 4], [0, top - 0.3, 47], 0xffffff, { tex: 'mcGrass' }); wp(top, 6, 0, 47);
      // the slide back down to the beach
      k.ramp(0, 49, top, 75, y, 4, 0x3ad8ff, { tex: 'stripes', th: 0.6 }); [-1, 1].forEach(function (s) { k.ramp(s * 2.2, 49, top + 0.6, 75, y + 0.6, 0.3, 0xffffff, { th: 1.2 }); });
      k.boostPad(0, 70, y + (top - y) * (75 - 70) / 26, 3, 2, 12);
      waterKill.push(rect(-12, 12, 0, 75)); sample(75, 'void', y, y, 14); adv(75);
    })();
    straight(10, { pad: 4 });
    // ======================= 11. LE TSUNAMI =======================
    cp(); sign('TSUNAMI : MONTE SUR LES TOURS QUAND ÇA SONNE', '#e8432a');
    (function () {
      var y = P.y, L = 100, WW = 14; frame(); sandFloor(0, L, y, WW); rails(0, L, y, WW, 1.6); sample(L, 'g', y, y, WW); decoBeach(0, L, y);
      var towers = [[-3.5, 16], [3.5, 36], [-3.5, 56], [3.5, 76], [0, 94]];
      towers.forEach(function (q) { var H = 2.8; k.solid([4.2, 0.5, 3.4], [q[0], y + H - 0.25, q[1]], 0xff4f3a, { tex: 'planks' }); k.ramp(q[0], q[1] - 7.5, y, q[1] - 1.7, y + H, 2.6, 0xe8c890, { tex: 'planks', th: 0.5 });
        [-1.8, 1.8].forEach(function (dx) { [-1.4, 1.4].forEach(function (dz) { k.deco([0.25, H, 0.25], [q[0] + dx, y + H / 2, q[1] + dz], 0xffffff, { kind: 'far' }); }); });
        k.deco([4.4, 0.12, 0.12], [q[0], y + H + 0.9, q[1] + 1.7], 0xffffff, { kind: 'far' }); k.addGeo('far|', cone, [q[0], y + H + 2.2, q[1]], [0, 0.785, 0], [2.6, 1, 2.6], 0xff4f3a); });
      var A = axes(), g = new T.Group(); g.position.set(A.o[0], 0, A.o[1]); g.rotation.y = P.yaw; k.root0.add(g);
      var wv = new T.Group(); g.add(wv);
      var body = new T.Mesh(new T.BoxGeometry(10, 12, L + 40), new T.MeshLambertMaterial({ color: 0x1ab8d8, transparent: true, opacity: 0.85, emissive: 0x0a4a6a })); body.position.y = 6; wv.add(body);
      var lip = new T.Mesh(new T.CylinderGeometry(3, 3, L + 40, 14, 1, false, 0, Math.PI), new T.MeshLambertMaterial({ color: 0x3ae8ff, transparent: true, opacity: 0.9, emissive: 0x0a5a7a })); lip.rotation.x = Math.PI / 2; lip.position.set(-4, 12, 0); wv.add(lip);
      var crest = new T.Mesh(new T.BoxGeometry(3, 1.2, L + 40), new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x909090 })); crest.position.set(-6, 13.5, 0); wv.add(crest);
      wv.position.set(80, y - 20, L / 2); body.userData.noCamBlock = lip.userData.noCamBlock = crest.userData.noCamBlock = true;
      FX.tsu = { A: A, y: y, L: L, wv: wv, per: 20, towers: towers };
      wp(y, WW, 0, 30); wp(y, WW, 0, 60); wp(y, WW, 0, 90);
      adv(L);
    })();
    // ======================= 12. LE PHARE (arrivée) =======================
    slope(18, 4);
    frame(); var ft = P.y; sandFloor(0, 22, ft, 12); rails(0, 22, ft, 12); sample(22, 'g', ft, ft, 12);
    k.gantry(0, 12, ft, W, true, 0xff4f3a);
    for (var lh = 0; lh < 8; lh++) k.deco([3.2 - lh * 0.15, 2, 3.2 - lh * 0.15], [9, ft + 1 + lh * 2, 18], lh % 2 ? 0xffffff : 0xe8432a, { kind: 'far' });
    k.deco([2.4, 2, 2.4], [9, ft + 17, 18], 0xfff6a0, { kind: 'lit' }); k.deco([3, 0.5, 3], [9, ft + 18.3, 18], 0x2a2a2a, { kind: 'far' });
    var fin = k.tBox({ x: 0, y: ft + 2.5, z: 12.6, w: W, h: 5, d: 2 }); fin.yaw = P.yaw;
    adv(22); k.length = P.d;

    terrain(k, T, pts);
    var sea = seaPlane(k, T, pts, holes);
    var inst = k.instance(c.spawn, fin, -3, { startGate: c.startGate, puzzleArea: c.puzzleArea });
    inst.kit = k; inst.beatDeco = k.beatDeco || []; inst.funName = 'Île Tropicale';
    function inR(L, x, z) { for (var i = 0; i < L.length; i++) { var r = L[i]; if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return true; } return false; }
    inst.killAt = function (x, z) { if (inR(tubeRects, x, z)) return -16; if (inR(waterKill, x, z)) return -1.6; return -4; };
    var fogSave = null;
    inst.onFrame = function (R, dt, t, cam, H) { frameFx(R, dt, t, cam, H); };

    // ---------------- per-frame gameplay + visuals ----------------
    var hitCd = {};
    function rigs(R) { var out = [{ id: 'me', rig: R.rig, me: true }]; if (hostish() && R.botsInit && window.Bots) Bots.list().forEach(function (b) { out.push({ id: b.id, rig: b.rig }); }); return out; }
    function allPos(R) { var out = [R.rig.position()]; Object.keys(R.remotes || {}).forEach(function (id) { try { out.push(R.remotes[id].position()); } catch (e) { } }); if (R.botsInit && window.Bots) Bots.list().forEach(function (b) { out.push(b.rig.position()); }); return out; }
    function hit(o, v, stun, t, msg, H, cdKey) { var key = o.id + (cdKey || ''); if (hitCd[key] > t) return; hitCd[key] = t + 0.9; if (o.rig.mods && o.rig.mods.shield) return; o.rig.applyHit(o.me ? v : new C.Vec3(v.x, v.y, v.z), stun); if (o.me) { H.flash(msg); H.sfx('hit'); H.shake(0.3); } }
    function frameFx(R, dt, t, cam, H) {
      var list = rigs(R);
      // crabs: pinch on contact, claws snap
      FX.crabs.forEach(function (cr, i) { var b = cr.m.body.position, ch = cr.m.mesh.children, sn = Math.sin(t * 10 + i) * 0.4; if (ch[2]) { ch[2].rotation.y = sn; ch[3].rotation.y = -sn; }
        list.forEach(function (o) { var q = o.rig.position(), dx = q.x - b.x, dz = q.z - b.z, d = Math.hypot(dx, dz); if (d < 1.6 && Math.abs(q.y - b.y) < 1.8) { var iv = 1 / Math.max(d, 0.3); hit(o, { x: dx * iv * 9, y: 7, z: dz * iv * 9 }, 0.9, t, 'PINCÉ PAR UN CRABE !', H, 'crab'); } }); });
      // waves: sweep across from the sea side, rocks shelter you
      FX.waves.forEach(function (W2) { var u = (t % W2.per) / W2.per, x = W2.WW / 2 + 12 - u * 2.2 * (W2.WW + 12), on = u < 0.45; W2.mesh.position.set(x, W2.y + 1.0, W2.L / 2); W2.mesh.visible = on; W2.mesh.scale.y = on ? 1 : 0.01;
        if (!on) return;
        list.forEach(function (o) { var q = o.rig.position(), l = toL(W2.A, q.x, q.z); if (l[1] < 0 || l[1] > W2.L || Math.abs(l[0] - x) > 1.6 || q.y > W2.y + 2.4) return;
          for (var r = 0; r < W2.rocks.length; r++) { var rk = W2.rocks[r]; if (Math.abs(l[1] - rk[1]) < 1.3 && l[0] < rk[0] + 0.5) return; }
          var v = toWv(W2.A, -11, -2); hit(o, { x: v[0], y: 4, z: v[1] }, 0.7, t, 'EMPORTÉ PAR LA VAGUE !', H, 'wave'); });
        if (Math.random() < 0.6) { var wp2 = W2.A; var lz = Math.random() * W2.L, pw = [wp2.o[0] + x * wp2.ex[0] + lz * wp2.ez[0], wp2.o[1] + x * wp2.ex[1] + lz * wp2.ez[1]]; H.part({ x: pw[0], y: W2.y + 2.2, z: pw[1] }, 0xffffff, 0.5, 0.5, { x: 0, y: 2, z: 0 }); } });
      // geysers: bubble, then a column that launches you
      FX.geysers.forEach(function (g) { var u = (t + g.ph) % 3.2, warn = u > 1.4 && u < 2.2, up = u >= 2.2 && u < 3.0;
        if (warn && Math.random() < 0.5) H.part({ x: g.x + (Math.random() - 0.5) * 0.8, y: g.y + 0.1, z: g.z + (Math.random() - 0.5) * 0.8 }, 0xbff4ff, 0.3, 0.4, { x: 0, y: 2, z: 0 });
        g.col.visible = up; if (up) { var h = Math.min(1, (u - 2.2) / 0.15) * 7; g.col.scale.set(1, h, 1); g.col.position.set(g.x, g.y + h / 2, g.z); if (Math.random() < 0.5) H.part({ x: g.x, y: g.y + h, z: g.z }, 0xffffff, 0.6, 0.6, { x: (Math.random() - 0.5) * 4, y: 3, z: (Math.random() - 0.5) * 4 });
          list.forEach(function (o) { var q = o.rig.position(); if (Math.hypot(q.x - g.x, q.z - g.z) < 1.1 && q.y < g.y + 3) hit(o, { x: (Math.random() - 0.5) * 4, y: 17, z: (Math.random() - 0.5) * 4 }, 0.5, t, 'GEYSER !', H, 'gey'); }); } });
      // collapsing pier: anyone standing on a plank starts its fall
      if (FX.planks.length) { var ps = allPos(R); FX.planks.forEach(function (pl) { if (pl.st.fall) return; for (var i = 0; i < ps.length; i++) { var q = ps[i]; if (Math.abs(q.x - pl.x) < pl.r && Math.abs(q.z - pl.z) < pl.r && q.y > pl.y - 0.2 && q.y < pl.y + 2.4) { pl.st.fall = t + 0.4; if (i === 0) H.sfx('step'); break; } } }); }
      // underwater current: pushes you back
      FX.currents.forEach(function (cu) { list.forEach(function (o) { var q = o.rig.position(), l = toL(cu.A, q.x, q.z); if (l[1] > cu.z0 && l[1] < cu.z1 && q.y < cu.D + 3 && o.rig.addVel) { var v = toWv(cu.A, 0, -9 * dt); o.rig.addVel(new C.Vec3(v[0], 0, v[1])); } });
        if (Math.random() < 0.8) { var lz = cu.z0 + Math.random() * (cu.z1 - cu.z0), lx = (Math.random() - 0.5) * 8, pw = [cu.A.o[0] + lx * cu.A.ex[0] + lz * cu.A.ez[0], cu.A.o[1] + lx * cu.A.ex[1] + lz * cu.A.ez[1]], bv = toWv(cu.A, 0, -5); H.part({ x: pw[0], y: cu.D + Math.random() * 3, z: pw[1] }, 0xdff8ff, 0.18, 0.7, { x: bv[0], y: 0.5, z: bv[1] }); } });
      // clams: open... SNAP
      FX.clams.forEach(function (cl) { var u = (t * 0.6 + cl.ph) % 2, open = u < 1.5 ? Math.min(1, u / 0.3) : Math.max(0, 1 - (u - 1.5) / 0.08); cl.hinge.rotation.x = -open * 1.0;
        if (u > 1.5 && u < 1.62) list.forEach(function (o) { var q = o.rig.position(); if (Math.hypot(q.x - cl.x, q.z - cl.z) < 2.1 && q.y < cl.y + 2.5) hit(o, { x: 0, y: 14, z: 0 }, 1.0, t, 'CROQUÉ PAR UNE PALOURDE !', H, 'clam'); }); });
      // fish
      FX.fish.forEach(function (f, i) { var a = t * f.sp + i; f.g.position.set(f.cx + Math.cos(a) * f.r, f.y + Math.sin(t * 1.3 + i) * 0.4, f.cz + Math.sin(a) * f.r); f.g.rotation.y = -a; });
      // sea shimmer
      if (sea && sea.material.map) { sea.material.map.offset.x = t * 0.012; sea.material.map.offset.y = t * 0.008; }
      // underwater look
      var sc = R.ctx.scene; if (sc.fog) { var under = cam.position.y < SEA_Y - 0.3 && inR(tubeRects, cam.position.x, cam.position.z);
        if (under && !fogSave) { fogSave = { c: sc.fog.color.getHex(), n: sc.fog.near, f: sc.fog.far }; sc.fog.color.setHex(0x1a8aa8); sc.fog.near = 6; sc.fog.far = 70; }
        else if (!under && fogSave) { sc.fog.color.setHex(fogSave.c); sc.fog.near = fogSave.n; sc.fog.far = fogSave.f; fogSave = null; } }
      // tsunami: siren, the sea pulls back, then a giant wave sweeps the beach; only the towers are safe
      var ts = FX.tsu; if (ts) { var u2 = (t + 6) % ts.per, me = R.rig.position(), lm = toL(ts.A, me.x, me.z), near = lm[1] > -40 && lm[1] < ts.L + 10;
        var wx; if (u2 < 4) wx = 80; else if (u2 < 6.2) wx = 80 - (u2 - 4) / 2.2 * 100; else wx = -20 - (u2 - 6.2) * 30;
        ts.wv.position.set(wx, u2 < 4 ? ts.y - 20 + Math.min(1, u2 / 4) * 20 : ts.y - 1, ts.L / 2); ts.wv.visible = wx > -60;
        if (near && u2 > 1 && u2 < 4) { H.center('TSUNAMI ! MONTE SUR UNE TOUR !'); if (!ts.warned || ts.warned < t - ts.per + 5) { ts.warned = t; H.sfx('riser'); H.shake(0.3); } }
        else if (near && u2 >= 4 && u2 < 4.1) H.center('');
        if (u2 >= 4 && u2 < 6.4) list.forEach(function (o) { var q = o.rig.position(), l = toL(ts.A, q.x, q.z); if (l[1] < -2 || l[1] > ts.L + 2) return; if (Math.abs(l[0] - wx) < 4 && q.y < ts.y + 2.4) { var v = toWv(ts.A, -6, -16); hit(o, { x: v[0], y: 7, z: v[1] }, 1.6, t, 'EMPORTÉ PAR LE TSUNAMI !', H, 'tsu'); if (o.me) H.shake(0.9); } });
        if (near && u2 >= 4 && u2 < 6.2) H.shake(0.15); }
    }
    return inst;
  }

  // ---------------- terrain: a sandy island strip around the track, sea all around, green hills behind ----------------
  function terrain(k, T, pts) {
    var x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    pts.forEach(function (p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); });
    var M = 150; x0 -= M; x1 += M; z0 -= M; z1 += M;
    var cell = 3, nx = Math.ceil((x1 - x0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1, B = 24, bk = {};
    pts.forEach(function (p, i) { var key = Math.floor(p.x / B) + ',' + Math.floor(p.z / B); (bk[key] || (bk[key] = [])).push(i); });
    function nearest(x, z) { var bx = Math.floor(x / B), bz = Math.floor(z / B), best = -1, bd = 1e18;
      for (var r = 0; r <= 4 && (best < 0 || r <= 1); r++) for (var i = -r; i <= r; i++) for (var j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; var l = bk[(bx + i) + ',' + (bz + j)]; if (!l) continue; for (var q = 0; q < l.length; q++) { var p = pts[l[q]], d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (d < bd) { bd = d; best = l[q]; } } }
      if (best < 0) { for (var a = 0; a < pts.length; a += 4) { var pp = pts[a], dd = (pp.x - x) * (pp.x - x) + (pp.z - z) * (pp.z - z); if (dd < bd) { bd = dd; best = a; } } }
      return { p: pts[best], d: Math.sqrt(bd) }; }
    var cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, peaks = [[cx + 40, cz - 30, 38, 70], [cx - 60, cz + 50, 26, 55], [cx + 10, cz + 120, 22, 50]];
    function height(x, z) {
      var n = nearest(x, z), p = n.p, e = n.d - (p.w / 2 + 0.6), y = p.y, bump = (vnoise(x * 0.08, z * 0.08) - 0.5) * 1.4 * Math.min(1, Math.max(0, e) / 6);
      var h;
      if (p.m === 'void') h = e < 1.5 ? -6 : Math.min(y - 0.35 - (e - 1.5) * 0.06, -6 + (e - 1.5) * 1.6);
      else if (p.m === 'sea') h = Math.min(-2.6, y - 0.4 + Math.max(0, e) * 0.18) + bump * 0.4;
      else h = e < 0 ? y - 0.35 : y - 0.35 - e * 0.07 + bump;
      var mtn = 0; peaks.forEach(function (pk) { var d = Math.hypot(x - pk[0], z - pk[1]); if (d < pk[3]) mtn = Math.max(mtn, pk[2] * Math.pow(1 - d / pk[3], 1.6) * (0.8 + vnoise(x * 0.05, z * 0.05) * 0.4)); });
      if (mtn > 0 && e > 12) h = Math.max(h, -3 + mtn * Math.min(1, (e - 12) / 20));
      return h;
    }
    var pos = new Float32Array(nx * nz * 3);
    for (var j = 0; j < nz; j++) for (var i = 0; i < nx; i++) { var x = x0 + i * cell, z = z0 + j * cell, o = j * nx + i; pos[o * 3] = x; pos[o * 3 + 1] = height(x, z); pos[o * 3 + 2] = z; }
    var idx = []; for (var jj = 0; jj < nz - 1; jj++) for (var ii = 0; ii < nx - 1; ii++) { var a = jj * nx + ii, b = a + 1, c2 = a + nx, d = c2 + 1; idx.push(a, c2, b, b, c2, d); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals();
    var P2 = g.attributes.position, N = g.attributes.normal, C3 = new Float32Array(P2.count * 3), col = new T.Color();
    for (var v = 0; v < P2.count; v += 3) { var hy = (P2.getY(v) + P2.getY(v + 1) + P2.getY(v + 2)) / 3, ny = N.getY(v);
      if (ny < 0.75 && hy > 1) col.setHex(0x8a7a62); else if (hy > 3) col.setHex(hy > 14 ? 0x3a8a3a : 0x5cbf48); else if (hy > 1.2) col.setHex(0xb8d870); else if (hy > -0.9) col.setHex(0xead098); else if (hy > -2.5) col.setHex(0xd8c08a); else col.setHex(0xa8c8b0);
      var jit = (hash(P2.getX(v) * 0.37, P2.getZ(v) * 0.37) - 0.5) * 0.06; col.r += jit; col.g += jit; col.b += jit;
      for (var w = 0; w < 3; w++) { C3[(v + w) * 3] = col.r; C3[(v + w) * 3 + 1] = col.g; C3[(v + w) * 3 + 2] = col.b; } }
    g.setAttribute('color', new T.BufferAttribute(C3, 3));
    var m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })); m.receiveShadow = true; m.userData.noCamBlock = true; k.root0.add(m); k.geoCache.tropTerrain = g; k.matCache.tropTerrain = m.material;
    // palms on the beaches and hills
    k.setXf(0, 0, 0); var blob = k.geo('tblob', function () { return new T.IcosahedronGeometry(1, 0); }), cyl = k.geo('tcyl6', function () { return new T.CylinderGeometry(0.5, 0.6, 1, 7); });
    for (var s = 0; s < 900; s++) { var sx = x0 + k.rng() * (x1 - x0), sz = z0 + k.rng() * (z1 - z0), nn = nearest(sx, sz), ee = nn.d - (nn.p.w / 2 + 0.7); if (ee < 6 || nn.p.m !== 'g') continue; var sy = height(sx, sz); if (sy < -0.6) continue; var sc = 0.7 + k.rng() * 0.8;
      for (var tr = 0; tr < 5; tr++) k.addGeo('far|', cyl, [sx + tr * 0.15 * sc, sy + (0.5 + tr) * sc, sz], [0, 0, 0.1], [0.45 * sc, sc, 0.45 * sc], 0x8a5a32);
      for (var f = 0; f < 6; f++) { var a2 = f / 6 * Math.PI * 2; k.addGeo('far|', blob, [sx + 0.75 * sc + Math.cos(a2) * 1.3 * sc, sy + 5 * sc, sz + Math.sin(a2) * 1.3 * sc], [0, -a2, 0.35], [1.8 * sc, 0.15 * sc, 0.5 * sc], f % 2 ? 0x3aa83a : 0x2a9a3a); } }
    return { x0: x0, x1: x1, z0: z0, z1: z1 };
  }
  // the sea: one big plane with holes where the underwater passage dives in/out
  function seaPlane(k, T, pts, holes) {
    var x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; pts.forEach(function (p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); });
    var M = 700; x0 -= M; x1 += M; z0 -= M; z1 += M;
    var sh = new T.Shape(); sh.moveTo(x0, -z0); sh.lineTo(x1, -z0); sh.lineTo(x1, -z1); sh.lineTo(x0, -z1); sh.lineTo(x0, -z0);
    holes.forEach(function (h) { var hp = new T.Path(); hp.moveTo(h[0][0], -h[0][1]); for (var i = 1; i < 4; i++) hp.lineTo(h[i][0], -h[i][1]); hp.lineTo(h[0][0], -h[0][1]); sh.holes.push(hp); });
    var g = new T.ShapeGeometry(sh); g.rotateX(-Math.PI / 2);
    var tex = k.tex('water').clone(); tex.needsUpdate = true; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(0.06, 0.06);
    var m = new T.Mesh(g, new T.MeshLambertMaterial({ map: tex, color: 0x2ad8e0, transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false, emissive: 0x0a4a5a, emissiveIntensity: 0.4 }));
    m.position.y = SEA_Y; m.userData.noCamBlock = true; m.renderOrder = 2; k.root0.add(m); k.textures.push(tex);
    return m;
  }

  window.Levels = window.Levels || [];
  window.Levels.forEach(function (L) { L.rhythmOnly = true; });
  window.Levels.push({ id: 'tropique', bpm: 118, name: 'Île Tropicale', rname: 'Île Tropicale', size: 'grande', classic: true,
    description: "Dunes et palettes jusqu'aux palmiers, crabes qui pincent, vagues, geysers, radeaux, ponton pourri, passage sous-marin, rondins, parcours dans les nuages et le TSUNAMI.",
    build: function (ctx) { return build(ctx); } });
})();
