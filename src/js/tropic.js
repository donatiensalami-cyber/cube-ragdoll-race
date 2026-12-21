// PLUGG RACE — L'ÎLE TROPICALE (classic mode, hand-built)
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
    c.x = 0; c.top = 0; c.startPen({ open: true, tex: 'sand', tint: 0xffffff });
    var P = { x: 0, z: c.z, yaw: 0, y: 0, d: 0 }, pts = [], waterKill = [], tubeRects = [], tubeIn = [], holes = [], FX = { zones: [], crabs: [], waves: [], geysers: [], planks: [], clams: [], currents: [], fish: [], tsu: null, spin: [] };
    for (var pz = -16; pz < c.z; pz += 2) pts.push({ x: 0, z: pz, y: 0, m: 'g', w: 16 });

    // ---------- helpers (local frame: +z forward) ----------
    function frame() { k.setXf(P.x, P.z, P.yaw); }
    // breakables (local coords of the current frame): a hyper-muscle charge smashes them
    var BRK = [], BG = 0;
    function brk(lx, ly, lz, w, h, d, g, col, tex) { var b = new C.Body({ mass: 0, material: k.mat() }); b.addShape(new C.Box(new C.Vec3(w / 2, h / 2, d / 2))); b.position.set(lx, ly, lz); k._body(b);
      var m = new T.Mesh(new T.BoxGeometry(w, h, d), k.kmat(col, tex)); m.position.copy(b.position); m.quaternion.copy(b.quaternion); m.castShadow = true; k.root0.add(m);
      BRK.push({ id: BRK.length, g: g, b: b, m: m, x: b.position.x, y: b.position.y, z: b.position.z, r: Math.max(w, d) / 2 + 0.2, h: h / 2, col: col, broken: false }); }
    function crateWall(x0, x1, y, z) { var g = BG++, n = Math.max(3, Math.round((x1 - x0) / 1.4)), cw = (x1 - x0) / n; for (var c = 0; c < n; c++) for (var r = 0; r < 2; r++) brk(x0 + cw * (c + 0.5), y + 0.6 + r * 1.2, z, cw - 0.04, 1.18, 0.9, g, r ? 0xc8945a : 0xa8763e, 'planks'); }
    function cratePile(x, y, z) { var g = BG++; [[3, 0], [2, 1], [1, 2]].forEach(function (rw) { for (var c = 0; c < rw[0]; c++) brk(x + (c - (rw[0] - 1) / 2) * 1.25, y + 0.6 + rw[1] * 1.2, z, 1.2, 1.2, 1.2, g, 0xd8a868, 'crate'); }); }
    function adv(len) { P.x += Math.sin(P.yaw) * len; P.z += Math.cos(P.yaw) * len; P.d += len; }
    function axes() { var o = k.tp(0, 0), a = k.tp(1, 0), b = k.tp(0, 1); return { o: o, ex: [a[0] - o[0], a[1] - o[1]], ez: [b[0] - o[0], b[1] - o[1]], yaw: P.yaw }; }
    function toL(A, x, z) { var dx = x - A.o[0], dz = z - A.o[1]; return [dx * A.ex[0] + dz * A.ex[1], dx * A.ez[0] + dz * A.ez[1]]; }
    function toWv(A, lx, lz) { return [lx * A.ex[0] + lz * A.ez[0], lx * A.ex[1] + lz * A.ez[1]]; }
    function sample(len, m, y0, y1, w) { for (var s = 0; s <= len; s += 2) { var u = len ? s / len : 0, wp = k.tp(0, s); pts.push({ x: wp[0], z: wp[1], y: y0 + (y1 - y0) * u, m: m, w: w || W }); } }
    function wp(y, w, lx, lz) { var p = k.tp(lx || 0, lz || 0); k.route.push({ x: p[0], y: y + 2, z: p[1], w: w || W, h: 4, d: w || W, yaw: P.yaw, wp: true }); }
    function rect(lx0, lx1, lz0, lz1) { var a = k.tp(lx0, lz0), b = k.tp(lx1, lz0), cc = k.tp(lx0, lz1), d = k.tp(lx1, lz1); return { x0: Math.min(a[0], b[0], cc[0], d[0]), x1: Math.max(a[0], b[0], cc[0], d[0]), z0: Math.min(a[1], b[1], cc[1], d[1]), z1: Math.max(a[1], b[1], cc[1], d[1]) }; }
    function sandFloor(z0, z1, y, w, lx) { k.solid([w || W, 1.2, z1 - z0], [lx || 0, y - 0.6, (z0 + z1) / 2], SAND, { tex: 'sand' }); k.footprint.push(k.tBox({ x: lx || 0, z: (z0 + z1) / 2, w: w || W, d: z1 - z0 })); }
    function plankFloor(z0, z1, y, w, lx) { k.solid([w || W, 0.5, z1 - z0], [lx || 0, y - 0.25, (z0 + z1) / 2], PLANK, { tex: 'planks' }); }
    function rails(z0, z1, y, w, h) { return; /* open edges: falling is the fun */ w = w || W; [-1, 1].forEach(function (s) { k.solid([0.4, h || 1.6, z1 - z0], [s * (w / 2 + 0.2), y + (h || 1.6) / 2, (z0 + z1) / 2], 0, { invisible: true }); }); }
    function rope(z0, z1, y, w) { w = w || W; [-1, 1].forEach(function (s) { for (var z = z0; z <= z1; z += 3) k.deco([0.22, 1.1, 0.22], [s * (w / 2 + 0.2), y + 0.55, z], 0x8a5a2a, { tex: 'planks' }); k.deco([0.08, 0.08, z1 - z0], [s * (w / 2 + 0.2), y + 1.0, (z0 + z1) / 2], 0xe8d8b0); }); }
    function rockWall(z0, z1, y, side, h, w) { return; w = w || W; k.solid([1.4, h || 2.2, z1 - z0], [side * (w / 2 + 0.7), y + (h || 2.2) / 2 - 0.2, (z0 + z1) / 2], 0x9a8a72, { tex: 'concrete' }); }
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
    function zone(lx, lz, kind, r) { var w = k.tp(lx, lz); pts.push({ x: w[0], z: w[1], y: P.y, m: 'g', w: (r || 12) * 2, zone: true }); FX.zones.push({ x: w[0], z: w[1], y: P.y, yaw: P.yaw, kind: kind, r: r || 12 }); }
    function cp() { frame(); k.checkpoint(0, 1, P.y, W); }
    function sign() { } // no announcement boards in front of the obstacles

    // ======================= 1. LA PLAGE =======================
    k.boostPad(0, 4, 0, 4, 3, 10); frame(); zone(22, 12, 'walk', 11); zone(-21, 18, 'sun', 10);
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
      var y = P.y, L = 40, WW = 16; frame(); zone(-25, 20, 'castle', 11); sandFloor(0, L, y, WW); rails(0, L, y, WW, 1.4); [-1, 1].forEach(function (s) { rockWall(0, L, y, s, 1.6, WW); }); sample(L, 'g', y, y, WW);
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
      crateWall(1.5, WW / 2, y, 37);
      wp(y, WW, 0, 14); wp(y, WW, 0, 28);
      adv(L);
    })();
    turn(-60, 40, 12);
    // ======================= 4. LES VAGUES =======================
    cp(); sign('LES VAGUES : CACHE-TOI DERRIÈRE LES ROCHERS', '#2a8ab8');
    (function () {
      var y = P.y, L = 52, WW = 12; frame(); sandFloor(0, L, y, WW); k.deco([WW / 2, 0.03, L], [WW / 4, y + 0.01, L / 2], 0xd8b878, { kind: 'flat' });
      sample(L, 'g', y, y, WW); // no wall on the sea side: the wave can sweep you off
      var rocks = [[3.2, 9], [-1.2, 18], [3.4, 27], [0.6, 36], [3, 45]];
      rocks.forEach(function (r) { k.solid([2.6, 3.6, 1.8], [r[0], y + 1.7, r[1]], 0x8a7a68, { tex: 'concrete' }); k.addGeo('far|', blob, [r[0], y + 3.5, r[1]], [0.3, 0.7, 0], [1.5, 0.8, 1.1], 0x7a6a58); });
      var A = axes(), g = new T.Group(); g.position.set(A.o[0], 0, A.o[1]); g.rotation.y = P.yaw; k.root0.add(g);
      var wm = new T.Mesh(new T.BoxGeometry(2.6, 6, L), new T.MeshLambertMaterial({ color: 0x3ad8e8, transparent: true, opacity: 0.75, emissive: 0x0a5a6a })); wm.userData.noCamBlock = true; g.add(wm);
      var foam = new T.Mesh(new T.BoxGeometry(1.2, 0.5, L), new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x808080 })); foam.position.set(-0.9, 3.1, 0); wm.add(foam);
      FX.waves.push({ A: A, y: y, L: L, WW: WW, rocks: rocks, mesh: wm, per: 6.5 });
      wp(y, WW, 0, 18); wp(y, WW, 0, 36);
      adv(L);
    })();
    // ======================= 5. LES GEYSERS =======================
    cp(); sign('GEYSERS', '#2a8ab8');
    (function () {
      var y = P.y, L = 30, WW = 12; frame(); zone(22, 14, 'walk', 11); sandFloor(0, L, y, WW); rails(0, L, y, WW); sample(L, 'g', y, y, WW); decoBeach(0, L, y);
      var A = axes();
      for (var r = 0; r < 4; r++) for (var cc = 0; cc < 3; cc++) {
        var lx = (cc - 1) * 3.6 + (r % 2 ? 1.2 : -1.2), lz = 5 + r * 6.5, w = k.tp(lx, lz);
        k.deco([1.6, 0.04, 1.6], [lx, y + 0.02, lz], 0x8a6a4a, { kind: 'flat' }); k.deco([1.0, 0.05, 1.0], [lx, y + 0.03, lz], 0x2a6a8a, { kind: 'flat' });
        var col = new T.Mesh(new T.CylinderGeometry(0.75, 0.95, 1, 12, 1, true), new T.MeshLambertMaterial({ color: 0x7ae8ff, transparent: true, opacity: 0.8, emissive: 0x1a6a8a, side: T.DoubleSide })); col.visible = false; col.userData.noCamBlock = true; k.root0.add(col);
        FX.geysers.push({ x: w[0], z: w[1], y: y, ph: (r * 1.3 + cc * 2.1) % 3.2, col: col });
      }
      crateWall(-WW / 2, -1.5, y, 28);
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
    cp(); sign('LE PONTON AUX REQUINS', '#8a2a2a'); plankFloor(0, 3, P.y); sample(3, 'g', P.y, P.y); adv(3); frame();
    (function () {
      var y = P.y, rows = 16, pd = 1.9, A = axes();
      for (var r = 0; r < rows; r++) for (var cc = 0; cc < 3; cc++) {
        var lx = (cc - 1) * 3.2, lz = r * pd + pd / 2, st = { fall: 0 };
        var m = k.kin([{ size: [3.05, 0.35, pd - 0.08], color: (r + cc) % 3 ? 0xb8864a : 0xa0703a, tex: 'planks' }], [lx, y - 0.18, lz]); m.body._ride = true;
        m.fn = (function (lx, lz, st) { return LK.fPath(C, function (t) { if (st.fall && t > st.fall + 4.5) st.fall = 0; var dy = 0, rx = 0;
          if (st.fall) { if (t < st.fall) { rx = Math.sin(t * 60) * 0.04; } else { var e = t - st.fall; dy = -Math.min(14, 20 * e * e); rx = e * 0.9; } }
          var ph = lx * 1.7 + lz * 0.9, wob = 0.07 + 0.05 * Math.sin(t * 0.7 + ph); // never stable: every plank rocks on the swell
          return [lx, y - 0.18 + dy + Math.sin(t * 2.1 + ph) * 0.12, lz, rx + Math.sin(t * 1.6 + ph) * wob, 0, Math.sin(t * 1.3 + ph * 1.3) * wob * 1.3]; }); })(lx, lz, st);
        var w = k.tp(lx, lz); FX.planks.push({ x: w[0], z: w[1], y: y, st: st, r: 1.55, delay: 0.16 });
        if (cc === 1 && r % 3 === 1) wp(y, 3, lx, lz);
      }
      for (var p2 = 0; p2 <= rows; p2 += 2) [-1, 1].forEach(function (s) { k.deco([0.35, 4, 0.35], [s * 4.9, y - 2, p2 * pd], 0x6a4a2a, { tex: 'planks', kind: 'far' }); });
      var L = rows * pd; waterKill.push(rect(-9, 9, 0, L)); sample(L, 'void', y, y, 12);
      // sharks circling under the pontoon: fins cut the water, and whoever falls in gets a lunge
      var SH = [], gm = new T.MeshStandardMaterial({ color: 0x5a6a78, roughness: 0.6 }), bm = new T.MeshStandardMaterial({ color: 0xe8ecef, roughness: 0.7 }), em = new T.MeshBasicMaterial({ color: 0x0a0a0a });
      function shark() { var g = new T.Group(), b = new T.Mesh(new T.ConeGeometry(0.55, 3.2, 7), gm); b.rotation.x = Math.PI / 2; g.add(b);
        var belly = new T.Mesh(new T.ConeGeometry(0.42, 2.6, 7), bm); belly.rotation.x = Math.PI / 2; belly.position.set(0, -0.2, 0.1); g.add(belly);
        var fin = new T.Mesh(new T.ConeGeometry(0.32, 1.0, 4), gm); fin.position.set(0, 0.75, -0.1); fin.scale.z = 0.35; fin.rotation.x = -0.35; g.add(fin);
        var tail = new T.Mesh(new T.ConeGeometry(0.4, 1.0, 4), gm); tail.position.set(0, 0.25, -1.85); tail.scale.z = 0.25; tail.rotation.x = -0.6; g.add(tail);
        [-1, 1].forEach(function (sd) { var e = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 0.08), em); e.position.set(sd * 0.3, 0.12, 1.05); g.add(e); var pf = new T.Mesh(new T.BoxGeometry(0.9, 0.06, 0.4), gm); pf.position.set(sd * 0.6, -0.25, 0.4); pf.rotation.z = sd * -0.3; g.add(pf); });
        k.root0.add(g); return g; }
      for (var si = 0; si < 4; si++) SH.push({ g: shark(), ph: si * 1.57, rx: 6 + (si % 2) * 1.5, rz: L / 2 - 1, dir: si % 2 ? 1 : -1, lunge: null });
      var Az = A, mid = L / 2;
      FX.sharkList = SH; FX.pontY = y;
      FX.sharks = function (R, dt, t, H) {
        var me = R.rig.position(), ml = toL(Az, me.x, me.z), inZone = ml[0] > -9 && ml[0] < 9 && ml[1] > 0 && ml[1] < L;
        if (inZone && me.y < SEA_Y + 0.6 && !FX.sharkCd) { FX.sharkCd = 2.5; var best = SH[0]; SH.forEach(function (sk) { if (!sk.lunge) best = sk; }); best.lunge = { t: 0, x: me.x, z: me.z }; H.sfx('bat'); H.flash('CROQUÉ PAR UN REQUIN'); H.shake(0.4); }
        if (FX.sharkCd) FX.sharkCd = Math.max(0, FX.sharkCd - dt);
        SH.forEach(function (sk) { var a = t * 0.45 * sk.dir + sk.ph, lx = Math.cos(a) * sk.rx, lz = mid + Math.sin(a) * sk.rz, w = toWv(Az, lx, lz), x = Az.o[0] + w[0], z = Az.o[1] + w[1], y = SEA_Y - 0.62 + Math.sin(t * 2 + sk.ph) * 0.05;
          var tx = -Math.sin(a) * sk.dir * sk.rx, tz = Math.cos(a) * sk.dir * sk.rz, tw = toWv(Az, tx, tz), yaw = Math.atan2(tw[0], tw[1]), pitch = 0;
          if (sk.lunge) { var u = sk.lunge.t += dt; if (u > 1.4) sk.lunge = null; else { var e = Math.min(1, u / 0.35); x = x + (sk.lunge.x - x) * e; z = z + (sk.lunge.z - z) * e; y = SEA_Y - 0.6 + Math.sin(Math.min(1, u / 1.1) * Math.PI) * 2.6; pitch = -Math.cos(Math.min(1, u / 1.1) * Math.PI) * 0.9; } }
          sk.g.position.set(x, y, z); sk.g.rotation.set(pitch, yaw, 0, 'YXZ'); });
      };
      adv(L);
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
      tubeRects.push(rect(-(TW / 2 + 3), TW / 2 + 3, -2, LL + 2)); tubeIn.push({ A: A, x0: -(TW / 2 + 0.4), x1: TW / 2 + 0.4, z0: -2, z1: LL + 2 });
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
    cp(); sign('LA TOUR DE CAISSES', '#c87a2a'); sandFloor(0, 4, P.y); rails(0, 4, P.y); sample(4, 'g', P.y, P.y); adv(4); frame();
    (function () {
      var y = P.y, B = 1.8, A = axes();
      var MAP = { mcGrass: ['planks', 0xc8945a], mcSand: ['sand', 0xf0d49a], mcWood: ['planks', 0xa8763e], mcSlime: ['stripes', 0xff5a9a], mcIce: ['corrugated', 0x6ad0ff] };
      function blk(x, top, z, tex, o) { o = o || {}; k.solid([o.w || B, o.h || B, o.d || B], [x, y + top - (o.h || B) / 2, z], MAP[tex][1], { tex: MAP[tex][0], mat: o.mat }); if (!o.nowp) wp(y + top, 2, x, z); }
      // A. escalier d'herbe
      // spaced out (a real jump each time), zigzag, climbing all the way to the high platform: always reachable
      [[0, 0.8, 0.6], [2.3, 3.2, 1.6], [0, 5.6, 2.6], [-2.3, 8.0, 3.6], [0, 10.4, 4.6], [2.3, 12.8, 5.4]].forEach(function (q, i) { blk(q[0], q[2], q[1], i % 2 ? 'mcSand' : 'mcGrass'); });
      k.solid([4, 0.8, 4], [0, y + 6.0 - 0.4, 16.8], 0xc8945a, { tex: 'planks' }); wp(y + 6, 4, 0, 16.8);
      // C. sable qui tombe
      for (var i = 0; i < 5; i++) { (function (i) { var lx = (i % 2 ? 1.25 : -1.25), lz = 20.6 + i * 2.5, st = { fall: 0 };
        var m = k.kin([{ size: [B, B, B], color: 0xf0d49a, tex: 'sand' }], [lx, y + 6 - B / 2, lz]); m.body._ride = true;
        m.fn = LK.fPath(C, function (t) { if (st.fall && t > st.fall + 5) st.fall = 0; var dy = 0, rx = 0; if (st.fall) { if (t < st.fall) rx = Math.sin(t * 50) * 0.05; else { var e = t - st.fall; dy = -Math.min(16, 10 * e * e); } } return [lx, y + 6 - B / 2 + dy, lz, rx, 0, 0]; });
        var w = k.tp(lx, lz); FX.planks.push({ x: w[0], z: w[1], y: y + 6, st: st, r: 1.0, delay: 0.55 }); wp(y + 6, 2, lx, lz); })(i); }
      // D. pont de bois + pistons qui poussent sur le côté
      k.solid([2.2, 0.6, 9.6], [0, y + 6 - 0.3, 36.8], 0xa8763e, { tex: 'planks' }); wp(y + 6, 2, 0, 33); wp(y + 6, 2, 0, 40.6);
      [33.5, 36.8, 40.1].forEach(function (pz, i) { var side = i % 2 ? 1 : -1, ph = i * 0.9;
        k.solid([B, B * 2, B], [side * 4.4, y + 6 + B - 0.9, pz], 0xa8763e, { tex: 'planks' });
        var m = k.kin([{ size: [2.2, 1.4, 1.6], color: 0x3ac8ff, tex: 'stripes' }, { size: [0.4, 0.4, 0.4], off: [side * 1.3, 0, 0], color: 0x8a8a8a, nobody: true }], [side * 3.0, y + 6.7, pz]);
        m.fn = LK.fPath(C, function (t) { var u = (t * 0.7 + ph) % 1.6, e = u < 0.18 ? u / 0.18 : u < 0.7 ? 1 : u < 1.1 ? 1 - (u - 0.7) / 0.4 : 0; return [side * (3.0 - e * 3.6), y + 6.7, pz, 0, 0, 0]; }); });
      // E. la TNT : clignote puis explose
      k.solid([5, 0.8, 5], [0, y + 6.8 - 0.4, 45.4], 0xc8945a, { tex: 'planks' }); wp(y + 6.8, 5, 0, 45.4);
      var tnt = new T.Mesh(new T.CylinderGeometry(0.6, 0.6, 1.2, 14), new T.MeshLambertMaterial({ map: k.tex('stripes'), color: 0xff3a2a, emissive: 0x000000 })); var tw = k.tp(1.6, 45.4); tnt.position.set(tw[0], y + 7.4, tw[1]); k.root0.add(tnt);
      FX.tnt = { mesh: tnt, x: tw[0], z: tw[1], y: y + 7.4 };
      // F. glace glissante + bloc mouvant
      blk(-1.8, 7.4, 50.3, 'mcIce', { mat: 'ice' }); blk(1.8, 8.0, 53.5, 'mcIce', { mat: 'ice' });
      var mv = k.kin([{ size: [B, B, B], color: 0xff5a9a, tex: 'stripes' }], [0, y + 8.6 - B / 2, 56.4]); mv.body._ride = true; mv.fn = LK.fPath(C, function (t) { return [Math.sin(t * 1.3) * 2.4, y + 8.6 - B / 2, 56.4, 0, 0, 0]; }); wp(y + 8.6, 2, 0, 56.4);
      // nuages
      for (var cl = 0; cl < 16; cl++) { var cx = (hash(cl, 3) - 0.5) * 32, cz = hash(cl, 7) * 60, cy = y + 3 + hash(cl, 9) * 9; for (var q2 = 0; q2 < 3; q2++) k.addGeo('far|', blob, [cx + q2 * 1.2, cy, cz + q2 * 0.5], null, [2, 1.1, 1.6], 0xffffff); }
      var top = y + 8.6; k.solid([6, 0.6, 4], [0, top - 0.3, 59.4], 0xc8945a, { tex: 'planks' }); wp(top, 6, 0, 59.4);
      // toboggan
      k.ramp(0, 61.4, top, 89, y, 4, 0x3ad8ff, { tex: 'stripes', th: 0.6 }); [-1, 1].forEach(function (s) { k.ramp(s * 2.2, 61.4, top + 0.6, 89, y + 0.6, 0.3, 0xffffff, { th: 1.2 }); });
      waterKill.push(rect(-12, 12, 0, 89)); sample(89, 'void', y, y, 14); adv(89);
    })();
    straight(10, { pad: 4 });
    // ======================= 11. LE TSUNAMI =======================
    cp(); sign('TSUNAMI : MONTE SUR LES TOURS QUAND ÇA SONNE', '#e8432a');
    (function () {
      var y = P.y, L = 100, WW = 14; frame(); zone(-27, 48, 'volley', 15); zone(-24, 86, 'castle', 10); zone(23, 20, 'sun', 10); sandFloor(0, L, y, WW); rails(0, L, y, WW, 1.6); sample(L, 'g', y, y, WW); decoBeach(0, L, y);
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
      crateWall(0.5, WW / 2, y, 26); crateWall(-WW / 2, -0.5, y, 46); cratePile(0, y, 66); crateWall(0.5, WW / 2, y, 84);
      wp(y, WW, 0, 30); wp(y, WW, 0, 60); wp(y, WW, 0, 90);
      adv(L);
    })();
    // ======================= 12. LE PHARE (arrivée) =======================
    slope(18, 4);
    frame(); var ft = P.y; sandFloor(0, 22, ft, 12); rails(0, 22, ft, 12); sample(22, 'g', ft, ft, 12);
    k.gantry(0, 12, ft, W, true, 0xff4f3a); zone(-20, 12, 'cheer', 10);
    for (var lh = 0; lh < 8; lh++) k.deco([3.2 - lh * 0.15, 2, 3.2 - lh * 0.15], [9, ft + 1 + lh * 2, 18], lh % 2 ? 0xffffff : 0xe8432a, { kind: 'far' });
    k.deco([2.4, 2, 2.4], [9, ft + 17, 18], 0xfff6a0, { kind: 'lit' }); k.deco([3, 0.5, 3], [9, ft + 18.3, 18], 0x2a2a2a, { kind: 'far' });
    var fin = k.tBox({ x: 0, y: ft + 2.5, z: 12.6, w: W, h: 5, d: 2 }); fin.yaw = P.yaw;
    adv(22); k.length = P.d;

    var TR = terrain(k, T, pts);
    var sea = seaPlane(k, T, pts, holes);
    // power-ups: ONE box per spot, spread along the whole route (often enough to matter, never two side by side,
    // so holding two at once for a god power means carrying the first through a whole section)
    (function () { var rr = k.rng, world = k.ctx.world, ray = new C.RaycastResult(), prev = null, run = 0, next = 3 + rr() * 4;
      // rows of crates ONLY on the course floor: every candidate is checked with a ray onto a static block of the track
      function floorAt(x, y, z) { ray.reset(); world.raycastClosest(new C.Vec3(x, y + 2.5, z), new C.Vec3(x, y - 1.2, z), { collisionFilterMask: 1, skipBackfaces: true }, ray); return ray.hasHit && ray.body && ray.body.type === C.Body.STATIC && !ray.body._terrain ? ray.hitPointWorld.y : null; }
      for (var i = 0; i < pts.length; i++) { var p = pts[i]; if (p.zone) continue;
        if (prev) { var st = Math.hypot(p.x - prev.x, p.z - prev.z); if (st < 6) run += st; else run = next; } var pv = prev; prev = p;
        if (p.m !== 'g' || run < next || !pv) continue; run = 0; next = 38;
        var dx = p.x - pv.x, dz = p.z - pv.z, dl = Math.hypot(dx, dz) || 1, sx = dz / dl, sz = -dx / dl, w = Math.min(p.w || 6, 16);
        (w >= 9 ? [-3, 0, 3] : w >= 4.5 ? [-1.4, 1.4] : [0]).forEach(function (o) { var x = p.x + sx * o, z = p.z + sz * o, fy = floorAt(x, p.y, z); if (fy != null) k.powerups.push({ x: x, y: fy + 1.0, z: z }); });
      }
    })();
    var LIFE = beachLife(k, T, FX, TR);
    var inst = k.instance(c.spawn, fin, -3, { startGate: c.startGate, puzzleArea: c.puzzleArea });
    inst.pickRespawn = 7; inst.walkPts = pts;
    inst.kit = k; inst.beatDeco = k.beatDeco || []; inst.funName = 'Île Tropicale';
    inst.breakables = BRK;
    inst.breakIt = function (id) { var B = BRK[id]; if (!B || B.broken) return null; var out = []; BRK.forEach(function (o) { if (o.g === B.g && !o.broken) { o.broken = true; if (o.b.world) o.b.world.remove(o.b); else if (k.ctx.world.bodies.indexOf(o.b) >= 0) k.ctx.world.remove(o.b); o.m.visible = false; if (o.m.parent) o.m.parent.remove(o.m); out.push(o); } }); return out; };
    function inR(L, x, z) { for (var i = 0; i < L.length; i++) { var r = L[i]; if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return true; } return false; }
    inst.killAt = function (x, z) { for (var ti = 0; ti < tubeIn.length; ti++) { var tr = tubeIn[ti], lm0 = toL(tr.A, x, z); if (lm0[0] > tr.x0 && lm0[0] < tr.x1 && lm0[1] > tr.z0 && lm0[1] < tr.z1) return -16; } if (inR(tubeRects, x, z)) return SEA_Y + 0.2; if (inR(waterKill, x, z)) return -1.6;
      // no shortcuts: wander more than 8 m past the edge of the course and you go back to your checkpoint
      var off = 1e9; for (var i = 0; i < pts.length; i++) { var q = pts[i], d = Math.hypot(q.x - x, q.z - z) - q.w / 2; if (d < off) { off = d; if (off < 8) break; } }
      if (off > 8) return 1e4; return SEA_Y + 0.2; };
    var fogSave = null;
    // intro: the racers walk out of the sea, then hop into the start pen
    inst.ownIntro = true; inst.noPuzzle = true; inst._fx = FX; var EM = null;
    function seaPoint(i) { var sp = c.spawn, base = Math.PI + (i % 2 ? 1 : -1) * (0.15 + Math.floor(i / 2) * 0.16);
      for (var a = 0; a < 12; a++) { var ang = base + (a % 2 ? 1 : -1) * Math.ceil(a / 2) * 0.35, dx = Math.sin(ang), dz = Math.cos(ang), last = null;
        for (var d = 10; d < 90; d += 2) { var x = sp.x + dx * d, z = sp.z + dz * d; if (TR.h(x, z) < SEA_Y - 1.4) return { x: x + dx * 3, z: z + dz * 3, sx: last ? last.x : x, sz: last ? last.z : z }; last = { x: x, z: z }; } }
      return { x: sp.x - 30, z: sp.z - 30, sx: sp.x - 14, sz: sp.z - 14 }; }
    function emergeIntro(R, t, H) {
      if (t >= 0) return;
      if (t >= -0.8) { if (EM) EM.list.forEach(function (o) { var q = o.r.position(); if (Math.hypot(q.x - o.p.x, q.z - o.p.z) > 0.6) o.r.respawn(o.p, 0); }); return; } // hold on the line until GO
      if (t < -8.6) return;
      if (!EM) { EM = { list: [], t0: t }; H.flash('ILS SORTENT DE L\'EAU'); var i = 0, host = hostish(), L = [{ rig: R.rig, me: true }]; if (R.botsInit && window.Bots) Bots.list().forEach(function (b) { L.push({ rig: b.rig, bot: true }); });
        L.forEach(function (o) { if (!o.rig || !o.rig.position || (o.bot && !host)) return;
          var p = o.rig.position(), sp = seaPoint(i++); EM.list.push({ r: o.rig, p: { x: p.x, y: p.y, z: p.z }, s: sp, d0: (i - 1) * 0.06 }); }); }
      EM.list.forEach(function (o) { var u = (t - EM.t0 - o.d0) / Math.max(1.5, -0.8 - EM.t0 - 0.3), x, y, z, yaw, S0 = o.s, gy = function (x, z) { return Math.max(SEA_Y, TR.h(x, z)) + 0.9; };
        if (u < 0) u = 0;
        if (u < 0.45) { var a = u / 0.45; x = S0.x + (S0.sx - S0.x) * a; z = S0.z + (S0.sz - S0.z) * a; y = SEA_Y - 1.6 + (gy(S0.sx, S0.sz) - SEA_Y + 1.6) * Math.min(1, a * 1.15) + Math.abs(Math.sin(a * 14)) * 0.08; yaw = Math.atan2(S0.sx - S0.x, S0.sz - S0.z); }
        else if (u < 0.8) { var b = (u - 0.45) / 0.35, ex = o.p.x - (o.p.x - S0.sx) * 0.0, bx = S0.sx + (o.p.x - S0.sx) * b * 0.82, bz = S0.sz + (o.p.z - S0.sz) * b * 0.82; x = bx; z = bz; y = gy(bx, bz) + Math.abs(Math.sin(b * 16)) * 0.1; yaw = Math.atan2(o.p.x - S0.sx, o.p.z - S0.sz); }
        else { var e = Math.min(1, (u - 0.8) / 0.2), fx = S0.sx + (o.p.x - S0.sx) * 0.82, fz = S0.sz + (o.p.z - S0.sz) * 0.82; x = fx + (o.p.x - fx) * e; z = fz + (o.p.z - fz) * e; y = gy(fx, fz) + (o.p.y + 0.2 - gy(fx, fz)) * e + Math.sin(e * Math.PI) * 0.5; yaw = 0; }
        o.r.respawn({ x: x, y: y, z: z }, yaw); });
    }
    inst.onFrame = function (R, dt, t, cam, H) { emergeIntro(R, t, H); if (FX.sharks && dt > 0) FX.sharks(R, dt, t, H); frameFx(R, dt, t, cam, H); LIFE(dt, t, R); };

    // ---------------- per-frame gameplay + visuals ----------------
    var hitCd = {};
    function rigs(R) { var out = [{ id: 'me', rig: R.rig, me: true }]; if (hostish() && R.botsInit && window.Bots) Bots.list().forEach(function (b) { out.push({ id: b.id, rig: b.rig }); }); return out; }
    function allPos(R) { var out = [R.rig.position()]; Object.keys(R.remotes || {}).forEach(function (id) { try { out.push(R.remotes[id].position()); } catch (e) { } }); if (R.botsInit && window.Bots) Bots.list().forEach(function (b) { out.push(b.rig.position()); }); return out; }
    function hit(o, v, stun, t, msg, H, cdKey) { var key = o.id + (cdKey || ''); if (hitCd[key] > t) return; hitCd[key] = t + 0.9; if (o.rig.mods && o.rig.mods.shield) return; o.rig.applyHit(o.me ? v : new C.Vec3(v.x, v.y, v.z), stun); if (o.me) { H.sfx('hit'); H.shake(0.3); } }
    function frameFx(R, dt, t, cam, H) {
      var list = rigs(R);
      // crabs: pinch on contact, claws snap
      FX.crabs.forEach(function (cr, i) { var b = cr.m.body.position, ch = cr.m.mesh.children, sn = Math.sin(t * 10 + i) * 0.4; if (ch[2]) { ch[2].rotation.y = sn; ch[3].rotation.y = -sn; }
        list.forEach(function (o) { var q = o.rig.position(), dx = q.x - b.x, dz = q.z - b.z, d = Math.hypot(dx, dz); if (d < 1.6 && Math.abs(q.y - b.y) < 1.8) { var iv = 1 / Math.max(d, 0.3); hit(o, { x: dx * iv * 15, y: 9, z: dz * iv * 15 }, 1.1, t, 'PINCÉ PAR UN CRABE !', H, 'crab'); } }); });
      // waves: sweep across from the sea side, rocks shelter you
      FX.waves.forEach(function (W2) { var u = (t % W2.per) / 3.6, x = W2.WW / 2 + 12 - u * 2.2 * (W2.WW + 12), on = u < 0.45; W2.mesh.position.set(x, W2.y + 3.0, W2.L / 2); W2.mesh.visible = on; W2.mesh.scale.y = on ? 1 : 0.01;
        if (!on) return;
        list.forEach(function (o) { var q = o.rig.position(), l = toL(W2.A, q.x, q.z); if (l[1] < 0 || l[1] > W2.L || Math.abs(l[0] - x) > 1.7 || q.y > W2.y + 6.5) return;
          for (var r = 0; r < W2.rocks.length; r++) { var rk = W2.rocks[r]; if (Math.abs(l[1] - rk[1]) < 1.3 && l[0] < rk[0] + 0.5) return; }
          var v = toWv(W2.A, -21, -3); hit(o, { x: v[0], y: 8, z: v[1] }, 1.1, t, 'EMPORTÉ PAR LA VAGUE !', H, 'wave'); });
        if (Math.random() < 0.6) { var wp2 = W2.A; var lz = Math.random() * W2.L, pw = [wp2.o[0] + x * wp2.ex[0] + lz * wp2.ez[0], wp2.o[1] + x * wp2.ex[1] + lz * wp2.ez[1]]; H.part({ x: pw[0], y: W2.y + 6.1, z: pw[1] }, 0xffffff, 0.5, 0.5, { x: 0, y: 2, z: 0 }); } });
      // geysers: bubble, then a column that launches you
      FX.geysers.forEach(function (g) { var u = (t + g.ph) % 3.2, warn = u > 1.4 && u < 2.2, up = u >= 2.2 && u < 3.0;
        if (warn && Math.random() < 0.5) H.part({ x: g.x + (Math.random() - 0.5) * 0.8, y: g.y + 0.1, z: g.z + (Math.random() - 0.5) * 0.8 }, 0xbff4ff, 0.3, 0.4, { x: 0, y: 2, z: 0 });
        g.col.visible = up; if (up) { var h = Math.min(1, (u - 2.2) / 0.15) * 7; g.col.scale.set(1, h, 1); g.col.position.set(g.x, g.y + h / 2, g.z); if (Math.random() < 0.5) H.part({ x: g.x, y: g.y + h, z: g.z }, 0xffffff, 0.6, 0.6, { x: (Math.random() - 0.5) * 4, y: 3, z: (Math.random() - 0.5) * 4 });
          list.forEach(function (o) { var q = o.rig.position(); if (Math.hypot(q.x - g.x, q.z - g.z) < 1.1 && q.y < g.y + 3) hit(o, { x: (Math.random() - 0.5) * 6, y: 24, z: (Math.random() - 0.5) * 6 }, 0.8, t, 'GEYSER !', H, 'gey'); }); } });
      // collapsing pier: anyone standing on a plank starts its fall
      if (FX.planks.length) { var ps = allPos(R); FX.planks.forEach(function (pl) { if (pl.st.fall) return; for (var i = 0; i < ps.length; i++) { var q = ps[i]; if (Math.abs(q.x - pl.x) < pl.r && Math.abs(q.z - pl.z) < pl.r && q.y > pl.y - 0.2 && q.y < pl.y + 2.4) { pl.st.fall = t + (pl.delay || 0.4); if (i === 0) H.sfx('step'); break; } } }); }
      // underwater current: pushes you back
      FX.currents.forEach(function (cu) { list.forEach(function (o) { var q = o.rig.position(), l = toL(cu.A, q.x, q.z); if (l[1] > cu.z0 && l[1] < cu.z1 && q.y < cu.D + 3 && o.rig.addVel) { var v = toWv(cu.A, 0, -9 * dt); o.rig.addVel(new C.Vec3(v[0], 0, v[1])); } });
        if (Math.random() < 0.8) { var lz = cu.z0 + Math.random() * (cu.z1 - cu.z0), lx = (Math.random() - 0.5) * 8, pw = [cu.A.o[0] + lx * cu.A.ex[0] + lz * cu.A.ez[0], cu.A.o[1] + lx * cu.A.ex[1] + lz * cu.A.ez[1]], bv = toWv(cu.A, 0, -5); H.part({ x: pw[0], y: cu.D + Math.random() * 3, z: pw[1] }, 0xdff8ff, 0.18, 0.7, { x: bv[0], y: 0.5, z: bv[1] }); } });
      // clams: open... SNAP
      FX.clams.forEach(function (cl) { var u = (t * 0.6 + cl.ph) % 2, open = u < 1.5 ? Math.min(1, u / 0.3) : Math.max(0, 1 - (u - 1.5) / 0.08); cl.hinge.rotation.x = -open * 1.0;
        if (u > 1.5 && u < 1.62) list.forEach(function (o) { var q = o.rig.position(); if (Math.hypot(q.x - cl.x, q.z - cl.z) < 2.1 && q.y < cl.y + 2.5) hit(o, { x: (Math.random() - 0.5) * 8, y: 20, z: (Math.random() - 0.5) * 8 }, 1.2, t, 'CROQUÉ PAR UNE PALOURDE !', H, 'clam'); }); });
      // TNT
      var tn = FX.tnt; if (tn) { var cyc = Math.floor(t / 5), u3 = t - cyc * 5; tn.mesh.visible = u3 > 0.5; tn.mesh.material.emissive.setHex(u3 > 3.4 && ((u3 * 8) | 0) % 2 ? 0xffffff : 0x000000); var sc3 = u3 > 4.6 ? 1 + (u3 - 4.6) * 0.8 : 1; tn.mesh.scale.set(sc3, sc3, sc3);
        if (tn.last !== cyc && t > 2) { tn.last = cyc; for (var e3 = 0; e3 < 26; e3++) H.part({ x: tn.x, y: tn.y, z: tn.z }, [0xff3a5a, 0xffe23a, 0x3ae0ff, 0x7dff6a, 0xff4ad8][e3 % 5], 0.5, 0.7, { x: (Math.random() - 0.5) * 12, y: Math.random() * 9, z: (Math.random() - 0.5) * 12 });
          var me3 = R.rig.position(); if (Math.hypot(me3.x - tn.x, me3.z - tn.z) < 14) { H.sfx('knock'); H.shake(0.5); }
          list.forEach(function (o) { var q = o.rig.position(), dx = q.x - tn.x, dz = q.z - tn.z, d = Math.hypot(dx, dz); if (d < 3.6 && Math.abs(q.y - tn.y) < 2.6) { var iv = 1 / Math.max(d, 0.4); hit(o, { x: dx * iv * 19, y: 15, z: dz * iv * 19 }, 1.4, t, 'BOUM ! FEU D\'ARTIFICE !', H, 'tnt'); } }); } }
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
        if (near && u2 > 1 && u2 < 4) { if (!ts.warned || ts.warned < t - ts.per + 5) { ts.warned = t; H.sfx('riser'); H.shake(0.3); } }
        if (u2 >= 4 && u2 < 6.4) list.forEach(function (o) { var q = o.rig.position(), l = toL(ts.A, q.x, q.z); if (l[1] < -2 || l[1] > ts.L + 2) return; if (Math.abs(l[0] - wx) < 4 && q.y < ts.y + 2.4) { var v = toWv(ts.A, -16, -30); hit(o, { x: v[0], y: 16, z: v[1] }, 2.6, t, 'EMPORTÉ PAR LE TSUNAMI !', H, 'tsu'); if (o.me) H.shake(0.9); } });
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
    // the sand around the course is solid ground (a heightfield) wherever it is dry beach next to a sand stretch
    try { var C0 = k.C, data = [];
      for (var hi = 0; hi < nx; hi++) { var col0 = []; for (var hj = nz - 1; hj >= 0; hj--) { var wx = x0 + hi * cell, wz = z0 + hj * cell, nn = nearest(wx, wz), ee = nn.d - (nn.p.w / 2 + 0.6), hy = pos[(hj * nx + hi) * 3 + 1];
        col0.push(nn.p.m === 'g' && ee < 16 && hy > -0.7 ? hy : -30); } data.push(col0); }
      var hf = new C0.Heightfield(data, { elementSize: cell }), hb = new C0.Body({ mass: 0 }); hb.addShape(hf);
      hb.quaternion.setFromEuler(-Math.PI / 2, 0, 0); hb.position.set(x0, 0, z0 + (nz - 1) * cell); hb._terrain = true; hb.collisionFilterGroup = 1; hb.collisionFilterMask = -1;
      k.ctx.world.addBody(hb); k.bodies.push(hb); } catch (e) { console.error(e); }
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
    return { x0: x0, x1: x1, z0: z0, z1: z1, h: height };
  }
  // ---------------- beach life: voxel people walking, sunbathing, building sandcastles, swimming, a volleyball tournament, boats ----------------
  function beachLife(k, T, FX, TR) {
    var root = new T.Group(); k.root0.add(root); var mats = {}, box = new T.BoxGeometry(1, 1, 1), all = [], sand = [], boats = [];
    function M(c) { return mats[c] || (mats[c] = new T.MeshLambertMaterial({ color: c })); }
    function part(par, w, h, d, x, y, z, c) { var m = new T.Mesh(box, M(c)); m.scale.set(w, h, d); m.position.set(x, y, z); par.add(m); return m; }
    var SK = [0xffd8b0, 0xe8b088, 0xb07850, 0x7a4a2a, 0xf2c8a0], SH = [0xff4f6a, 0x3ac8ff, 0xffd23f, 0x7dff6a, 0xff8a1a, 0xb86aff, 0xffffff, 0x2a2a2a], HA = [0x2a1a0a, 0x6a3a1a, 0xe8c858, 0x1a1a1a, 0xc85a2a];
    function person(seed) { var r = function (a) { return a[(hash(seed, a.length) * a.length) | 0]; }, sk = r(SK), sh = SH[(hash(seed, 3.3) * SH.length) | 0];
      var g = new T.Group(), hipL = new T.Group(), hipR = new T.Group(), shL = new T.Group(), shR = new T.Group();
      hipL.position.set(-0.14, 0.72, 0); hipR.position.set(0.14, 0.72, 0); part(hipL, 0.22, 0.72, 0.24, 0, -0.36, 0, sk); part(hipR, 0.22, 0.72, 0.24, 0, -0.36, 0, sk);
      part(hipL, 0.24, 0.28, 0.26, 0, -0.1, 0, SH[(hash(seed, 5.1) * SH.length) | 0]); part(hipR, 0.24, 0.28, 0.26, 0, -0.1, 0, SH[(hash(seed, 5.1) * SH.length) | 0]);
      part(g, 0.56, 0.68, 0.3, 0, 1.08, 0, hash(seed, 7) < 0.35 ? sk : sh); var head = part(g, 0.42, 0.42, 0.42, 0, 1.66, 0, sk); part(g, 0.44, 0.14, 0.44, 0, 1.9, -0.02, r(HA));
      part(g, 0.08, 0.08, 0.02, -0.1, 1.7, 0.21, 0x111111); part(g, 0.08, 0.08, 0.02, 0.1, 1.7, 0.21, 0x111111);
      if (hash(seed, 9) < 0.3) part(g, 0.5, 0.08, 0.5, 0, 1.94, 0.06, 0xf2e2a0);
      shL.position.set(-0.37, 1.38, 0); shR.position.set(0.37, 1.38, 0); part(shL, 0.17, 0.62, 0.17, 0, -0.3, 0, sk); part(shR, 0.17, 0.62, 0.17, 0, -0.3, 0, sk);
      g.add(hipL); g.add(hipR); g.add(shL); g.add(shR); root.add(g); return { g: g, lL: hipL, lR: hipR, aL: shL, aR: shR, head: head, ph: hash(seed, 11) * 6 }; }
    function ground(x, z, fb) { var h = TR.h(x, z); return h < -0.95 ? null : h; }
    function spot(Z, i, rad) { for (var tries = 0; tries < 8; tries++) { var a = hash(i, tries + Z.x) * 6.283, rr = Math.sqrt(hash(tries, i + Z.z)) * (rad || Z.r * 0.8), x = Z.x + Math.cos(a) * rr, z = Z.z + Math.sin(a) * rr, h = ground(x, z); if (h != null) return [x, h, z]; } return [Z.x, Z.y - 0.35, Z.z]; }
    var seed = 1;
    FX.zones.forEach(function (Z, zi) {
      var cy = Math.cos(Z.yaw), sy = Math.sin(Z.yaw);
      function towel(x, h, z, c, yaw) { var t = part(root, 0.9, 0.04, 1.9, x, h + 0.02, z, c); t.rotation.y = yaw; part(root, 0.9, 0.05, 0.25, x, h + 0.03, z, 0xffffff).rotation.y = yaw; }
      function umbrella(x, h, z, c) { part(root, 0.08, 2.3, 0.08, x, h + 1.15, z, 0xffffff); var u = new T.Mesh(new T.ConeGeometry(1.5, 0.6, 8), M(c)); u.position.set(x, h + 2.45, z); root.add(u); }
      if (Z.kind === 'volley') {
        var vh = Z.y - 0.35, ax = [cy, -sy], az = [sy, cy]; // court axis = track forward
        function cw(lx, lz) { return [Z.x + lx * cy + lz * sy, Z.z - lx * sy + lz * cy]; }
        var court = part(root, 8, 0.03, 16, Z.x, vh + 0.03, Z.z, 0xf2d898); court.rotation.y = Z.yaw;
        [[-4, 0, 0.08, 16], [4, 0, 0.08, 16], [0, -8, 8, 0.08], [0, 8, 8, 0.08]].forEach(function (L) { var w = cw(L[0], L[1]); var m = part(root, L[2], 0.04, L[3], w[0], vh + 0.05, w[1], 0x2a6ad8); m.rotation.y = Z.yaw; });
        [-4.6, 4.6].forEach(function (lx) { var w = cw(lx, 0); part(root, 0.12, 2.6, 0.12, w[0], vh + 1.3, w[1], 0xffffff); });
        var nw = cw(0, 0), net = part(root, 9.2, 0.9, 0.04, nw[0], vh + 2.0, nw[1], 0x222222); net.rotation.y = Z.yaw; net.material = new T.MeshLambertMaterial({ color: 0x222222, transparent: true, opacity: 0.55 });
        var bn = part(root, 9.2, 0.14, 0.06, nw[0], vh + 2.5, nw[1], 0xffffff); bn.rotation.y = Z.yaw;
        var sgw = cw(-6.5, 0), sg = k.sign ? null : null;
        var team = [], ball = new T.Mesh(new T.SphereGeometry(0.28, 12, 8), M(0xffe23a)); root.add(ball);
        [[-2, -5], [2, -3], [-2, 3], [2, 5]].forEach(function (q, i) { var pp = person(seed++); var w = cw(q[0], q[1]); pp.home = [q[0], q[1]]; pp.cw = cw; pp.side = q[1] < 0 ? -1 : 1; pp.g.position.set(w[0], vh, w[1]); pp.g.rotation.y = Z.yaw + (q[1] < 0 ? 0 : Math.PI); pp.act = 'volley'; pp.vh = vh; team.push(pp); all.push(pp); });
        // stands + crowd
        for (var c2 = 0; c2 < 10; c2++) { var lz2 = -7 + c2 * 1.55, w2 = cw(-7.2 - (c2 % 2) * 0.9, lz2), pp2 = person(seed++); pp2.g.position.set(w2[0], vh + (c2 % 2) * 0.5, w2[1]); pp2.g.rotation.y = Z.yaw + Math.PI / 2; pp2.act = 'cheer'; pp2.base = vh + (c2 % 2) * 0.5; all.push(pp2); }
        var bw = cw(-7.6, 0), bench = part(root, 1.8, 0.5, 16, bw[0], vh + 0.25, bw[1], 0x9a6a3e); bench.rotation.y = Z.yaw;
        FX.volley = { team: team, ball: ball, cw: cw, vh: vh, t0: 0, from: 0, to: 2, dur: 1.3 };
        return;
      }
      var n = Z.kind === 'cheer' ? 10 : 6;
      for (var i = 0; i < n; i++) { var sp = spot(Z, i + zi * 17), pp = person(seed++); pp.g.position.set(sp[0], sp[1], sp[2]); pp.base = sp[1]; pp.g.rotation.y = hash(i, zi) * 6.28;
        var kind = Z.kind;
        if (kind === 'walk' && i % 3 === 2) kind = 'sun';
        if (kind === 'sun') { pp.act = 'sun'; pp.g.rotation.set(-Math.PI / 2, 0, hash(i, 2) * 6.28, 'YXZ'); pp.g.position.y = sp[1] + 0.2; towel(sp[0], sp[1], sp[2], SH[i % SH.length], pp.g.rotation.z); if (i % 2 === 0) umbrella(sp[0] + 1.3, sp[1], sp[2] + 0.4, SH[(i + 3) % SH.length]); }
        else if (kind === 'castle') { pp.act = 'dig'; pp.g.position.y = sp[1] - 0.45; pp.lL.rotation.x = pp.lR.rotation.x = -1.5; var fwd = pp.g.rotation.y, cx = sp[0] + Math.sin(fwd) * 0.9, cz = sp[2] + Math.cos(fwd) * 0.9; pp.dig = [cx, sp[1], cz];
          if (i % 2 === 0) { part(root, 1.1, 0.6, 1.1, cx, sp[1] + 0.3, cz, 0xead098); part(root, 0.4, 0.5, 0.4, cx - 0.3, sp[1] + 0.85, cz - 0.3, 0xe2c890); part(root, 0.4, 0.5, 0.4, cx + 0.3, sp[1] + 0.85, cz + 0.3, 0xe2c890); part(root, 0.3, 0.3, 0.3, cx, sp[1] + 1.0, cz, 0xead098); }
          else { var bk = part(root, 0.4, 0.45, 0.4, cx, sp[1] + 0.22, cz, SH[i % SH.length]); } }
        else if (kind === 'cheer') { pp.act = 'cheer'; pp.g.rotation.y = Z.yaw + Math.PI / 2 + (hash(i, 4) - 0.5) * 0.6; }
        else { pp.act = 'walk'; var s2 = spot(Z, i + 50 + zi * 9); pp.p0 = sp; pp.p1 = s2; pp.u = hash(i, 8); }
        all.push(pp); }
      // a couple of swimmers off the beach
      for (var w = 0; w < 3; w++) { var a = hash(w, zi) * 6.28, x = Z.x + Math.cos(a) * (Z.r + 8), z = Z.z + Math.sin(a) * (Z.r + 8); if (TR.h(x, z) > -1.3) continue; var sw = person(seed++); sw.act = 'swim'; sw.cx = x; sw.cz = z; sw.g.position.set(x, -1.75, z); all.push(sw); }
    });
    // boats around the island
    var cx = (TR.x0 + TR.x1) / 2, cz = (TR.z0 + TR.z1) / 2, rx = (TR.x1 - TR.x0) / 2 - 90, rz = (TR.z1 - TR.z0) / 2 - 90;
    for (var b = 0; b < 4; b++) { var g = new T.Group(), sail = b % 2 === 1, col = [0xffffff, 0xff4f3a, 0x3ac8ff, 0xffd23f][b];
      part(g, 2.6, 1.0, 7, 0, 0.2, 0, col); part(g, 2.0, 0.6, 2.0, 0, 0.2, 3.9, col).rotation.y = 0.785; part(g, 2.7, 0.25, 7.1, 0, -0.15, 0, 0x2a4a8a);
      if (sail) { part(g, 0.18, 7, 0.18, 0, 4, 0.3, 0x8a5a2a); var sg2 = new T.Mesh(new T.ConeGeometry(2.4, 6, 3), M(0xfff6e8)); sg2.scale.set(0.12, 1, 1); sg2.position.set(0, 4.2, -0.8); g.add(sg2); }
      else { part(g, 1.8, 1.2, 2.2, 0, 1.3, -0.8, 0xe8f4ff); part(g, 1.9, 0.2, 2.3, 0, 1.95, -0.8, 0x2a2a2a); }
      g.scale.set(1.4, 1.4, 1.4); root.add(g); boats.push({ g: g, ph: b * 1.57 + 0.3, sp: (sail ? 0.012 : 0.022) * (b % 3 ? 1 : -1) }); }
    // where the boats' loop crosses land: a ramp on each shore, and the boat jumps clean over the sand
    var NS = 720, jumps = [], onLand = function (ph) { return TR.h(cx + Math.cos(ph) * rx, cz + Math.sin(ph) * rz) > -1.15; }, prev = onLand(0), st = null, k0 = 0;
    for (var si = 1; si <= NS * 2 && jumps.length < 4; si++) { var ph0 = si / NS * Math.PI * 2, l0 = onLand(ph0); if (l0 && !prev) st = ph0; if (!l0 && prev && st != null) jumps.push([st, ph0]); prev = l0; if (si >= NS && st == null) break; }
    jumps = jumps.filter(function (j, i) { return i === 0 || Math.abs(j[0] - jumps[0][0] - Math.PI * 2) > 0.01; }).map(function (j) { var a = j[0] - 0.05, b = j[1] + 0.05, len = (b - a) * (rx + rz) / 2; return { a: a, b: b, h: Math.min(34, 5 + len * 0.18) }; });
    jumps.forEach(function (J) { [[J.a, 1], [J.b, -1]].forEach(function (e) { var ph = e[0], x = cx + Math.cos(ph) * rx, z = cz + Math.sin(ph) * rz, tx = -Math.sin(ph) * rx, tz = Math.cos(ph) * rz, tl = Math.hypot(tx, tz);
      var r = new T.Group(); r.position.set(x - tx / tl * 6 * e[1], -1.2, z - tz / tl * 6 * e[1]); r.rotation.y = Math.atan2(tx * e[1], tz * e[1]); root.add(r);
      var deck = part(r, 5, 0.3, 12, 0, 1.6, 0, 0xc8a070); deck.rotation.x = -0.28; [-2.2, 2.2].forEach(function (sx) { part(r, 0.3, 0.6, 12, sx, 1.95, 0, 0xff4f3a).rotation.x = -0.28; for (var pi = 0; pi < 3; pi++) part(r, 0.35, 1 + pi * 1.6, 0.35, sx, (1 + pi * 1.6) / 2 - 0.2, -4 + pi * 4, 0x6a4a2a); }); }); });
    function boatY(ph) { var p = ((ph % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); for (var i = 0; i < jumps.length; i++) { var J = jumps[i], a = J.a - 0.06, b = J.b + 0.06, q = p < a - 1 ? p + Math.PI * 2 : p; if (q > a && q < b) { var u = (q - a) / (b - a); return { y: Math.sin(u * Math.PI) * J.h, pitch: Math.cos(u * Math.PI) * 0.45 }; } } return null; }
    // beach-goers wear real rig bodies (visual only): swimwear, shorts, tank tops, sunglasses; the voxel puppets above just drive their pose
    var RP = window.Rig && Rig.P, PT = window.Rig && Rig.PARTS, _v = new T.Vector3(), _q = new T.Quaternion(), _e = new T.Euler();
    if (window.Rig && Rig.buildVis) all.forEach(function (p, i) { var h = hash(i, 77), skin = (h * 6) | 0, bright = SH[(hash(i, 78) * SH.length) | 0], fem = hash(i, 79) < 0.5;
      var look = { skin: skin, top: hash(i, 80) < 0.35 ? (fem ? 'crop' : 'debardeur') : hash(i, 81) < 0.5 ? 'chemise' : (fem ? 'crop' : 'debardeur'), topC: bright, bot: 'short', botC: SH[(hash(i, 82) * SH.length) | 0],
        shoe: 'baskets', hat: ['aucun', 'bob', 'casquette', 'aucun'][(hash(i, 83) * 4) | 0], hatC: SH[(hash(i, 84) * SH.length) | 0], acc: hash(i, 85) < 0.5 ? 'lunettes_soleil' : 'aucun',
        hair: fem ? ['long', 'queue', 'chignon', 'tresses', 'carre'][(hash(i, 86) * 5) | 0] : ['court', 'rase', 'boucles', 'meche', 'afro'][(hash(i, 86) * 5) | 0], eyes: fem ? 'cils' : 'normal', beard: fem ? 'aucune' : ['aucune', 'legere', 'aucune'][(hash(i, 87) * 3) | 0], chest: fem ? 'moyenne' : 'aucune' };
      look = Rig.normLook(look, bright, 'beach' + i); look.shoeC = [0xffd8b0, 0xe8b088, 0xb07850, 0x7a4a2a, 0xf2c8a0, 0xd8a070][skin % 6]; // barefoot
      p.vis = Rig.buildVis(T, root, bright, 'beach' + i, look); p.g.visible = false; });
    function limb(p, iu, il, px, py, rot) { _q.setFromEuler(_e.set(rot.x, rot.y || 0, rot.z)); [iu, il].forEach(function (pi) { var c = PT[pi][2]; _v.set(c[0] - px, c[1] - py, c[2]).applyQuaternion(_q); _v.x += px; _v.y += py; put(p, pi, _v.x, _v.y, _v.z, _q); }); }
    function put(p, pi, lx, ly, lz, q) { var m = p.vis.meshes[pi], g = p.g; m.position.set(lx, ly, lz).applyQuaternion(g.quaternion).add(g.position); m.quaternion.copy(g.quaternion); if (q) m.quaternion.multiply(q); }
    function rigPose(p) { if (!p.vis) return; [RP.pelvis, RP.torso, RP.head].forEach(function (pi) { var c = PT[pi][2]; put(p, pi, c[0], c[1], c[2], null); });
      limb(p, RP.uArmR, RP.lArmR, -0.29, 1.49, p.aL.rotation); limb(p, RP.uArmL, RP.lArmL, 0.29, 1.49, p.aR.rotation); limb(p, RP.thighR, RP.shinR, -0.11, 0.78, p.lL.rotation); limb(p, RP.thighL, RP.shinL, 0.11, 0.78, p.lR.rotation); }
    var sandMat = M(0xe8c888), cubes = [];
    function sandBurst(x, y, z, n, up) { for (var i = 0; i < n; i++) { var c = cubes.length < 70 ? null : cubes.shift(); if (!c) { c = new T.Mesh(box, sandMat); root.add(c); } var s = 0.08 + Math.random() * 0.1; c.scale.set(s, s, s); c.position.set(x, y, z); c.visible = true; c.userData = { vx: (Math.random() - 0.5) * 3, vy: (up || 3) * (0.6 + Math.random() * 0.6), vz: (Math.random() - 0.5) * 3, gy: y - 0.3, life: 1.6 }; cubes.push(c); } }
    return function (dt, t, R) {
      dt = Math.min(dt, 0.05);
      all.forEach(function (p) { var tt = t + p.ph;
        if (p.act === 'walk') { p.u += dt * 0.06; var f = (Math.sin(p.u * 3.1416) + 1) / 2, x = p.p0[0] + (p.p1[0] - p.p0[0]) * f, z = p.p0[2] + (p.p1[2] - p.p0[2]) * f, dir = Math.cos(p.u * 3.1416) > 0 ? 1 : -1;
          p.g.position.set(x, p.p0[1] + (p.p1[1] - p.p0[1]) * f + Math.abs(Math.sin(tt * 7)) * 0.05, z); p.g.rotation.y = Math.atan2((p.p1[0] - p.p0[0]) * dir, (p.p1[2] - p.p0[2]) * dir); var sw = Math.sin(tt * 7) * 0.6; p.lL.rotation.x = sw; p.lR.rotation.x = -sw; p.aL.rotation.x = -sw * 0.8; p.aR.rotation.x = sw * 0.8; }
        else if (p.act === 'sun') { p.aR.rotation.x = -0.3 + Math.sin(tt * 0.5) * 0.2; p.aL.rotation.z = Math.sin(tt * 0.3) * 0.2 - 0.3; }
        else if (p.act === 'dig') { var sw2 = Math.sin(tt * 5); p.aL.rotation.x = -1.1 + sw2 * 0.6; p.aR.rotation.x = -1.1 - sw2 * 0.6; if (Math.random() < dt * 2.5) sandBurst(p.dig[0], p.dig[1] + 0.15, p.dig[2], 4, 3); }
        else if (p.act === 'cheer') { var j = Math.max(0, Math.sin(tt * 6)); p.g.position.y = p.base + j * 0.35; p.aL.rotation.z = -2.6 - j * 0.4; p.aR.rotation.z = 2.6 + j * 0.4; p.aL.rotation.x = p.aR.rotation.x = 0; }
        else if (p.act === 'swim') { var a = tt * 0.25; p.g.position.set(p.cx + Math.cos(a) * 4, -1.75 + Math.sin(tt * 2) * 0.06, p.cz + Math.sin(a) * 4); p.g.rotation.y = -a; p.aL.rotation.x = tt * 4; p.aR.rotation.x = tt * 4 + 3.14; }
      });
      // volleyball rally
      var V = FX.volley; if (V) { var u = (t - V.t0) / V.dur;
        if (u >= 1) { V.t0 = t; V.from = V.to; var other = V.team[V.from].side; var opts = V.team.map(function (p, i) { return i; }).filter(function (i) { return V.team[i].side !== other; }); V.to = opts[(Math.random() * opts.length) | 0]; V.dur = 1.1 + Math.random() * 0.5; V.aim = [V.team[V.to].home[0] + (Math.random() - 0.5) * 3, V.team[V.to].home[1] + (Math.random() - 0.5) * 2]; if (Math.random() < 0.25) sandBurst.apply(null, V.lastAt || [0, 0, 0, 0]); u = 0; }
        var A0 = V.team[V.from], ax = A0.g.position, aim = V.aim || A0.home, bw = V.cw(aim[0], aim[1]), bx = ax.x + (bw[0] - ax.x) * u, bz = ax.z + (bw[1] - ax.z) * u;
        V.ball.position.set(bx, V.vh + 2.6 + Math.sin(u * Math.PI) * 4.2 - (u > 0.9 ? (u - 0.9) * 6 : 0), bz);
        V.team.forEach(function (p, i) { var tgt = i === V.to ? V.aim || p.home : p.home, w = V.cw(tgt[0], tgt[1]); p.g.position.x += (w[0] - p.g.position.x) * Math.min(1, dt * 2.5); p.g.position.z += (w[1] - p.g.position.z) * Math.min(1, dt * 2.5);
          var jump = i === V.to && u > 0.8 ? Math.sin((u - 0.8) / 0.2 * Math.PI) * 0.8 : 0; p.g.position.y = p.vh + jump; var up = i === V.to && u > 0.7; p.aL.rotation.z = up ? -2.8 : -0.2; p.aR.rotation.z = up ? 2.8 : 0.2; var sw3 = Math.sin(t * 8 + i) * 0.3; p.lL.rotation.x = sw3; p.lR.rotation.x = -sw3; if (i === V.to) V.lastAt = [p.g.position.x, p.vh + 0.1, p.g.position.z, 6]; });
      }
      all.forEach(rigPose);
      boats.forEach(function (b) { b.ph += b.sp * dt * 6; var x = cx + Math.cos(b.ph) * rx, z = cz + Math.sin(b.ph) * rz; var jy = boatY(b.ph); b.g.position.set(x, -1 + (jy ? jy.y : Math.sin(t * 1.4 + b.ph * 9) * 0.15), z); b.jp = jy ? jy.pitch * Math.sign(b.sp) : 0; b.g.rotation.y = Math.atan2(-Math.sin(b.ph) * rx * Math.sign(b.sp), Math.cos(b.ph) * rz * Math.sign(b.sp)); b.g.rotation.z = Math.sin(t * 1.1 + b.ph) * 0.05; b.g.rotation.order = 'YXZ'; b.g.rotation.x = -(b.jp || 0); });
      for (var i = cubes.length - 1; i >= 0; i--) { var c = cubes[i], d = c.userData; if (!c.visible) continue; d.vy -= 14 * dt; c.position.x += d.vx * dt; c.position.y += d.vy * dt; c.position.z += d.vz * dt; c.rotation.x += dt * 5; c.rotation.y += dt * 4; d.life -= dt; if (c.position.y < d.gy) { c.position.y = d.gy; d.vx *= 0.5; d.vz *= 0.5; d.vy = 0; } if (d.life <= 0) c.visible = false; }
    };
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
