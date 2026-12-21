// FUCKING COOL GAME — LE TRAIN (classic mode, map 2)
// The race runs from the rear wagon to the locomotive cab of a moving train. The train stays near the
// origin and the world scrolls past (stable physics). The wagons are kinematic bodies that shake
// (turbulence, impacts, a loose wagon) and carry the riders; at the end they become free dynamic bodies
// (derailment or rear-end crash chosen by the first finisher from the cab).
// Parts: 1 roofs + passenger car + crates | 2 barrel throwers, rockfall, signal gantry, loose wagon |
// 3 tank car, giant spider, gargoyle, tender, loco cab (finish).
(function () {
  'use strict';
  var LK = window.LevelKit, Kit = LK.Kit;
  var GAP = 1.6, CW = 3.6, FLOOR = 1.4, ROOF = 4.2, V0 = 24;

  function build(ctx) {
    var T = ctx.THREE || THREE, C = CANNON;
    var k = new Kit(ctx, { bpm: 124, length: 300 });
    k.env({ seed: 4242, fogNear: 160, fogFar: 620,
      pano: { skyTop: 0x2a5aa8, skyMid: 0x7aa8d8, horizon: 0xd8e8f0, fog: 0xc8d8e0, zenith: 0x1a3a8a, ground: 0x5a7a3a, sun: { color: 0xfff0c0, y: 160, r: 30, glow: 520 }, clouds: 18, cloudDark: 0xb8c0d0,
        layers: [{ type: 'hills', color: 0x6a7a8a, haze: 0.6, base: -4, h: 120 }, { type: 'hills', color: 0x5a6a4a, haze: 0.35, base: -2, h: 60 }] },
      hemiSky: 0xfff0d8, hemiGround: 0x6a7a4a, hemiI: 0.55, sun: 0xffe8c0, sunI: 0.9, sunDir: [-0.6, 0.6, -0.3] });
    var rng = k.rng, S = { v: 0, vt: V0, started: false, end: null, endT: 0, cars: [], dyn: [], fx: [], scen: [], tilt: 0 };

    // ---------------- turbulence schedule (same on every client: seeded) ----------------
    var EV = []; (function () { var t = 9; while (t < 400) { t += 7 + rng() * 8; EV.push({ t: t, dur: 1.4 + rng() * 0.8, roll: (rng() < 0.5 ? -1 : 1) * (0.1 + rng() * 0.1), bump: 0.18 + rng() * 0.22 }); } })();
    var ZMAX = 0;
    function turb(t, zc) {
      var d = (ZMAX - zc) / 70, tt = t - d, o = { y: 0.025 * Math.sin(t * 23 + zc), r: 0.006 * Math.sin(t * 7 + zc * 0.3), x: 0, on: 0 };
      for (var i = 0; i < EV.length; i++) { var e = EV[i], u = tt - e.t; if (u < 0) break; if (u > e.dur) continue;
        var env = Math.sin(Math.PI * u / e.dur); o.r += e.roll * Math.sin(u * 9) * env; o.y += e.bump * Math.abs(Math.sin(u * 11)) * env; o.x += 0.12 * Math.sin(u * 7) * env; o.on = Math.max(o.on, env); }
      return o;
    }
    S.turbAt = function (t) { var best = 0; for (var i = 0; i < EV.length; i++) { var u = t - EV[i].t; if (u >= 0 && u <= EV[i].dur) best = Math.max(best, Math.sin(Math.PI * u / EV[i].dur)); } return best; };

    // ---------------- wagons ----------------
    var CARS = [
      { t: 'box', L: 14, w: 7, spawn: true }, { t: 'box', L: 16, pu: 2 }, { t: 'box', L: 16, pu: 2, cp: true },
      { t: 'pass', L: 18, npc: 4, inGang: true, outGang: true }, { t: 'flat', L: 14, crates: true, stairs: true },
      { t: 'box', L: 16, throwers: true, cp: true, pu: 1 }, { t: 'hopper', L: 16, rocks: true, step: true }, { t: 'pass', L: 18, npc: 3, side: true, inGang: true, outGang: true, cp: true },
      { t: 'box', L: 16, loose: true, ladder: true, pu: 2 }, { t: 'tank', L: 16, cp: true }, { t: 'box', L: 16, spider: true, pu: 2 },
      { t: 'box', L: 16, garg: true, cp: true, pu: 1 }, { t: 'tender', L: 12 }, { t: 'loco', L: 20 }
    ];
    var z = 0; CARS.forEach(function (c, i) { c.i = i; c.z0 = z; c.z1 = z + c.L; c.zc = z + c.L / 2; z = c.z1 + GAP; }); ZMAX = z;
    function top(c) { return c.t === 'flat' ? FLOOR : c.t === 'hopper' ? 3.2 : c.t === 'tank' ? 4.4 : c.t === 'tender' ? 3.6 : c.t === 'loco' ? 3.6 : ROOF; }

    function wheels(P, L) { [-1, 1].forEach(function (e) { var bz = e * (L / 2 - 2.4);
      P.push({ size: [2.6, 0.5, 3.2], off: [0, 0.75, bz], color: 0x2a2a2a, tex: 'metal', nobody: true });
      [-1.2, 1.2].forEach(function (wz) { [-1, 1].forEach(function (s) { P.push({ size: [0.2, 0.9, 0.9], off: [s * 1.25, 0.45, bz + wz], color: 0x1a1a1a, nobody: true }); }); }); }); }
    function shell(P, c, col, tex, win) { var CW = c.w || 3.6, L = c.L, h = ROOF - 0.3 - FLOOR, yc = FLOOR + h / 2, dw = 1.3, dh = 2.2;
      [-1, 1].forEach(function (s) { P.push({ size: [0.2, h, L], off: [s * (CW / 2 - 0.1), yc, 0], color: col, tex: tex });
        if (win) for (var wz = -L / 2 + 2; wz < L / 2 - 1.5; wz += 2.4) P.push({ size: [0.04, 0.8, 1.6], off: [s * (CW / 2 + 0.01), FLOOR + 1.7, wz + 0.8], color: 0x9ad8f0, nobody: true }); });
      [-1, 1].forEach(function (e) { var ez = e * (L / 2 - 0.1), sw = (CW - dw) / 2;
        if (c.inGang && e < 0 || c.outGang && e > 0) { [-1, 1].forEach(function (s) { P.push({ size: [sw, h, 0.2], off: [s * (dw / 2 + sw / 2), yc, ez], color: col, tex: tex }); }); P.push({ size: [dw, h - dh, 0.2], off: [0, FLOOR + dh + (h - dh) / 2, ez], color: col, tex: tex }); }
        else P.push({ size: [CW, h, 0.2], off: [0, yc, ez], color: col, tex: tex }); });
      P.push({ size: [CW + 0.2, 0.3, L + 0.1], off: [0, ROOF - 0.15, 0], color: 0x6a6a6a, tex: 'metal' }); }
    function person(col, x, y, z0) { return [{ size: [0.55, 1.8, 0.4], off: [0, 0.9, 0], invisible: true }, { size: [0.2, 0.8, 0.22], off: [-0.13, 0.4, 0], color: 0x2a3a5a, nobody: true }, { size: [0.2, 0.8, 0.22], off: [0.13, 0.4, 0], color: 0x2a3a5a, nobody: true },
      { size: [0.5, 0.6, 0.3], off: [0, 1.1, 0], color: col, nobody: true }, { size: [0.14, 0.55, 0.14], off: [-0.33, 1.1, 0], color: col, nobody: true }, { size: [0.14, 0.55, 0.14], off: [0.33, 1.1, 0], color: col, nobody: true },
      { size: [0.3, 0.32, 0.3], off: [0, 1.58, 0], color: 0xe0b090, nobody: true }]; }

    CARS.forEach(function (c) {
      var P = [], L = c.L, tp = top(c), w = c.w || CW;
      P.push({ size: [w, 0.3, L], off: [0, FLOOR - 0.15, 0], color: c.t === 'flat' ? 0x8a6a48 : 0x4a4a4e, tex: c.t === 'flat' ? 'planks' : 'metal' });
      P.push({ size: [2.4, 0.5, L - 1], off: [0, 1.0, 0], color: 0x2a2a2e, tex: 'metal' });
      wheels(P, L);
      if (c.t === 'box') shell(P, c, [0x8a3a2a, 0x3a5a7a, 0x5a6a3a, 0x7a5a2a][c.i % 4], 'corrugated', false);
      if (c.t === 'pass') { shell(P, c, 0x2a6a4a, 'metal', true);
        for (var sz = -L / 2 + 2.5; sz < L / 2 - 2; sz += 2.2) [-1, 1].forEach(function (s) { P.push({ size: [1.0, 0.5, 0.6], off: [s * 1.15, FLOOR + 0.25, sz], color: 0x8a2a2a }); P.push({ size: [1.0, 0.8, 0.15], off: [s * 1.15, FLOOR + 0.8, sz - 0.3], color: 0x7a2424 }); });
        for (var lz = -L / 2 + 2; lz < L / 2; lz += 3) P.push({ size: [0.6, 0.05, 0.3], off: [0, ROOF - 0.33, lz], color: 0xfff6d0, nobody: true });
        [-4, 3].forEach(function (az) { P.push({ size: [1.4, 0.5, 1.6], off: [0, ROOF + 0.25, az], color: 0x9a9a9a, tex: 'metal' }); }); }
      if (c.t === 'flat' && c.crates) { [[-1, -3, 1.2], [1.1, 1, 1.0], [-0.9, 3.5, 1.4]].forEach(function (q) { P.push({ size: [1.2, q[2], 1.2], off: [q[0], FLOOR + q[2] / 2, q[1]], color: 0xc8945a, tex: 'crate' }); }); }
      if (c.stairs) [[0.7, 1], [1.4, 2], [2.1, 3], [2.8, 4]].forEach(function (q, i) { P.push({ size: [2.2, q[0], 1.0], off: [0, FLOOR + q[0] / 2, L / 2 - 4.6 + i * 1.0], color: 0xb08050, tex: 'crate' }); });
      if (c.spawn) for (var ry = FLOOR + 0.4; ry < ROOF; ry += 0.45) P.push({ size: [0.08, 0.08, 0.9], off: [w / 2 + 0.12, ry, -L / 2 + 4], color: 0x9a9a9a, nobody: true });
      if (c.spawn) [-0.45, 0.45].forEach(function (dz) { P.push({ size: [0.08, ROOF - FLOOR + 0.6, 0.08], off: [w / 2 + 0.12, (ROOF + FLOOR) / 2 + 0.3, -L / 2 + 4 + dz], color: 0x9a9a9a, nobody: true }); });
      if (c.t === 'hopper') { [-1, 1].forEach(function (s) { P.push({ size: [0.2, 2.0, L], off: [s * (CW / 2 - 0.1), FLOOR + 1.0 + 0.4, 0], color: 0x5a5048, tex: 'metal' }); });
        P.push({ size: [CW - 0.4, 1.8, L - 0.4], off: [0, FLOOR + 0.9, 0], color: 0x5a5048, tex: 'metal' }); P.push({ size: [CW - 0.4, 0.2, L - 0.6], off: [0, 3.1, 0], color: 0x6a6460, tex: 'concrete' });
        [-1, 1].forEach(function (e) { P.push({ size: [CW, 2.0, 0.2], off: [0, FLOOR + 1.4, e * (L / 2 - 0.1)], color: 0x5a5048, tex: 'metal' }); });
        if (c.step) P.push({ size: [2.0, 0.6, 1.4], off: [0, 3.5, L / 2 - 1.2], color: 0xb08050, tex: 'crate' }); }
      if (c.t === 'tank') { P.push({ cyl: true, r: 1.5, len: L - 1, off: [0, 2.9, 0], color: 0xd8d8d0, tex: 'metal' }); P.push({ size: [0.6, 0.4, 0.6], off: [0, 4.5, 0], color: 0x8a8a8a, nobody: true }); }
      if (c.t === 'tender') { P.push({ size: [CW, 2.0, L], off: [0, FLOOR + 1.0, 0], color: 0x2a2a2e, tex: 'metal' }); P.push({ size: [CW - 0.4, 0.4, L - 1], off: [0, 3.4 + 0.2, 0], color: 0x1a1a1a }); }
      if (c.t === 'loco') { var hoodL = L - 6; P.push({ size: [CW - 0.6, 2.0, hoodL], off: [0, FLOOR + 1.0 + 0.2, -L / 2 + hoodL / 2], color: 0xd8a020, tex: 'metal' });
        P.push({ size: [CW - 0.4, 0.2, hoodL], off: [0, 3.5, -L / 2 + hoodL / 2], color: 0x3a3a3a, tex: 'metal' });
        var cz0 = -L / 2 + hoodL, cl = 6, cfy = 3.6, ch = 2.6; // cab: floor at hood level, door in the rear wall
        P.push({ size: [CW, cfy - FLOOR, cl], off: [0, (cfy + FLOOR) / 2, cz0 + cl / 2], color: 0xc83a20, tex: 'metal' });
        [-1, 1].forEach(function (s) { P.push({ size: [0.2, ch, cl], off: [s * (CW / 2 - 0.1), cfy + ch / 2, cz0 + cl / 2], color: 0xd8a020, tex: 'metal' }); P.push({ size: [0.05, 0.9, 2.4], off: [s * (CW / 2 + 0.02), cfy + 1.6, cz0 + cl / 2], color: 0x9ad8f0, nobody: true });
          P.push({ size: [(CW - 1.3) / 2, ch, 0.2], off: [s * (0.65 + (CW - 1.3) / 4), cfy + ch / 2, cz0 + 0.1], color: 0xd8a020, tex: 'metal' }); });
        P.push({ size: [1.3, ch - 2.2, 0.2], off: [0, cfy + 2.2 + (ch - 2.2) / 2, cz0 + 0.1], color: 0xd8a020, tex: 'metal' });
        P.push({ size: [CW, ch, 0.2], off: [0, cfy + ch / 2, cz0 + cl - 0.1], color: 0xd8a020, tex: 'metal' }); P.push({ size: [CW - 0.8, 1.0, 0.05], off: [0, cfy + 1.7, cz0 + cl + 0.02], color: 0x9ad8f0, nobody: true });
        P.push({ size: [CW + 0.2, 0.3, cl + 0.2], off: [0, cfy + ch + 0.15, cz0 + cl / 2], color: 0xc83a20, tex: 'metal' });
        P.push({ size: [CW - 0.6, 1.0, 0.8], off: [0, cfy + 0.5, cz0 + cl - 0.7], color: 0x3a3a3a, tex: 'metal' }); P.push({ size: [0.3, 0.4, 0.1], off: [-0.6, cfy + 1.1, cz0 + cl - 0.75], color: 0xff3a2a, emissive: 1, nobody: true }); P.push({ size: [0.3, 0.4, 0.1], off: [0.6, cfy + 1.1, cz0 + cl - 0.75], color: 0x3aff6a, emissive: 1, nobody: true });
        P.push({ size: [0.5, 0.5, 0.2], off: [0, cfy + 0.3, L / 2 + 0.1], color: 0xfff6c0, emissive: 1, nobody: true });
        c.cab = { z0: c.z0 + L / 2 + cz0, z1: c.z0 + L / 2 + cz0 + cl, y: cfy }; }
      var base = [0, 0, c.zc];
      var m = k.kin(P, base, { mat: c.t === 'tank' ? 'ice' : undefined });
      c.m = m; c.extra = { x: 0, y: 0, r: 0, p: 0 };
      m.fn = LK.fPath(C, function (t) { var o = turb(t, c.zc), e = c.extra; return [o.x + e.x, o.y + e.y, c.zc, e.p, 0, o.r + e.r]; });
      S.cars.push(c);
    });
    // gangway plates where the corridor goes through a passenger car (fall-safe)
    CARS.forEach(function (c) { if (c.inGang) { var g = k.kin([{ size: [1.6, 0.2, GAP + 0.4], off: [0, 0, 0], color: 0x3a3a3a, tex: 'metal' }], [0, FLOOR - 0.1, c.z0 - GAP / 2]); g.fn = LK.fPath(C, function (t) { var o = turb(t, c.z0); return [o.x, FLOOR - 0.1 + o.y, c.z0 - GAP / 2, 0, 0, o.r]; }); }
      if (c.outGang) { var g2 = k.kin([{ size: [1.6, 0.2, GAP + 0.4], off: [0, 0, 0], color: 0x3a3a3a, tex: 'metal' }], [0, FLOOR - 0.1, c.z1 + GAP / 2]); g2.fn = LK.fPath(C, function (t) { var o = turb(t, c.z1); return [o.x, FLOOR - 0.1 + o.y, c.z1 + GAP / 2, 0, 0, o.r]; }); } });
    // ladders: from the gangway / flat floor up to a roof
    CARS.forEach(function (c) { if (c.inGang || c.ladder) k.ladder(1.0, c.z0 - 0.05, FLOOR, ROOF, Math.PI, 0.7); });

    // ---------------- NPC passengers walking the aisle ----------------
    CARS.forEach(function (c) { if (!c.npc) return; for (var n = 0; n < c.npc; n++) (function (n) {
      var cols = [0x3a6aaa, 0xaa3a3a, 0xd8c040, 0x6a3a8a, 0x2a8a6a], ph = n * 2.1, span = c.L / 2 - 1.5;
      var m = k.kin(person(cols[n % cols.length]), [0, FLOOR, c.zc]);
      m.fn = LK.fPath(C, function (t) { var o = turb(t, c.zc), u = Math.sin(t * (0.45 + n * 0.12) + ph); return [o.x + Math.sin(t * 3 + n) * 0.05, FLOOR + o.y, c.zc + u * span, 0, u > 0 ? 0 : Math.PI, 0]; });
    })(n); });

    // ---------------- route, checkpoints, power-ups (roofs only) ----------------
    function wp(x, y, z, w) { k.route.push({ x: x, y: y + 2, z: z, w: w || CW, h: 4, d: w || CW, yaw: 0, wp: true }); }
    CARS.forEach(function (c) { var tp = top(c);
      if (c.cp) k.checkpoint(0, c.z0 + 1.2, tp, CW);
      if (c.t === 'loco') { wp(0, 3.6, c.z0 + 2); return; }
      wp(0, tp, c.z0 + 1.5); if (c.stairs || c.spawn) wp(0, ROOF, c.z1 - 1); else wp(0, c.step ? 4.1 : tp, c.z1 - 1.2);
      if (c.pu && tp >= 3.5) for (var p = 0; p < c.pu; p++) k.powerups.push({ x: 0, y: tp + 1, z: c.z0 + c.L * (p + 1) / (c.pu + 1) }); });
    var loco = CARS[CARS.length - 1], fin = k.tBox({ x: 0, y: loco.cab.y + 1.6, z: loco.cab.z0 + 2.6, w: CW - 0.6, h: 3, d: 1.2 }); fin.yaw = 0;
    k.length = ZMAX;
    var c0 = CARS[0], spawn = { x: 0, y: ROOF + 1.2, z: c0.z0 + 6, yaw: 0 };

    // ---------------- ground, rails, scrolling scenery ----------------
    function cvTex(w, h, draw, rx, ry) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); var tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(rx, ry); k.textures.push(tx); return tx; }
    var gTex = cvTex(512, 512, function (g, w, h) { // patchwork of fields: meadows, wheat, ploughed earth, rapeseed
      var cols = ['#6a9a3a', '#7aa844', '#c8b050', '#8a6a3a', '#5a8a34', '#d8c848', '#7a9a4a', '#a89a48'], n = 4, cw = w / n;
      for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) { var c = cols[(i * 3 + j * 5) % cols.length]; g.fillStyle = c; g.fillRect(i * cw, j * cw, cw, cw);
        if ((i + j) % 3 === 0) { g.fillStyle = 'rgba(0,0,0,0.12)'; for (var r = 0; r < cw; r += 8) g.fillRect(i * cw, j * cw + r, cw, 3); }
        for (var q = 0; q < 260; q++) { g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '255,255,220' : '20,40,0') + ',0.12)'; g.fillRect(i * cw + Math.random() * cw, j * cw + Math.random() * cw, 3, 3); }
        g.fillStyle = 'rgba(40,60,20,0.55)'; g.fillRect(i * cw, j * cw, cw, 3); g.fillRect(i * cw, j * cw, 3, cw); } }, 8, 8);
    var ground = new T.Mesh(new T.PlaneGeometry(1600, 1600), new T.MeshLambertMaterial({ map: gTex })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.02, ZMAX / 2); ground.receiveShadow = true; ground.userData.noCamBlock = true; k.root0.add(ground);
    var bTex = cvTex(64, 64, function (g, w, h) { g.fillStyle = '#7a7068'; g.fillRect(0, 0, w, h); for (var i = 0; i < 300; i++) { g.fillStyle = Math.random() < 0.5 ? '#5a5048' : '#9a9088'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.fillStyle = '#5a3a22'; g.fillRect(0, 22, w, 20); }, 1, 900);
    var bed = new T.Mesh(new T.PlaneGeometry(4.4, 1800), new T.MeshLambertMaterial({ map: bTex })); bed.rotation.x = -Math.PI / 2; bed.position.set(0, 0.01, ZMAX / 2); bed.userData.noCamBlock = true; k.root0.add(bed);
    [-0.75, 0.75].forEach(function (x) { var r = new T.Mesh(new T.BoxGeometry(0.12, 0.14, 1800), new T.MeshLambertMaterial({ color: 0x9a9aa2 })); r.position.set(x, 0.08, ZMAX / 2); k.root0.add(r); });
    var gb = new C.Body({ mass: 0, material: k.mat() }); gb.addShape(new C.Box(new C.Vec3(400, 0.5, 900))); gb.position.set(0, -0.5, ZMAX / 2); k._body(gb);
    var SPAN = 900, SZ0 = -300;
    function scen(obj, z0, x) { obj.position.x = x; obj.userData.z = z0; k.root0.add(obj); S.scen.push(obj); return obj; }
    function boxM(s, c) { return new T.Mesh(new T.BoxGeometry(s[0], s[1], s[2]), new T.MeshLambertMaterial({ color: c })); }
    function grp(list) { var g = new T.Group(); list.forEach(function (q) { var m = boxM([q[0], q[1], q[2]], q[6]); m.position.set(q[3], q[4], q[5]); if (q[7]) m.rotation.z = q[7]; m.castShadow = true; g.add(m); }); return g; }
    function near(o) { return o.userData.z > -60 && o.userData.z < 320; }
    // trees: scattered and in hedgerows
    for (var i = 0; i < 90; i++) { var tr = 1 + rng() * 1.6, kind = rng(), tg;
      if (kind < 0.35) tg = grp([[0.5, 3 * tr, 0.5, 0, 1.5 * tr, 0, 0x6a4a2a], [1.6 * tr, 2.6 * tr, 1.6 * tr, 0, 3.6 * tr, 0, 0x2a5a2a], [1.0 * tr, 1.4 * tr, 1.0 * tr, 0, 5.4 * tr, 0, 0x2a5a2a]]);
      else tg = grp([[0.5, 3 * tr, 0.5, 0, 1.5 * tr, 0, 0x6a4a2a], [2.4 * tr, 2.2 * tr, 2.4 * tr, 0, 3.4 * tr, 0, [0x4a7a3a, 0x5a8a3a, 0x3a6a2a, 0x7a9a3a][i % 4]], [1.4 * tr, 1.2 * tr, 1.4 * tr, 0.5 * tr, 4.8 * tr, 0.3, [0x5a8a3a, 0x6a9a3a][i % 2]]]);
      scen(tg, rng() * SPAN, (rng() < 0.5 ? -1 : 1) * (10 + rng() * 80)); }
    // telegraph poles + fence along the track
    for (var p2 = 0; p2 < 22; p2++) { scen(grp([[0.25, 7, 0.25, 0, 3.5, 0, 0x5a4030], [1.6, 0.15, 0.15, 0, 6.6, 0, 0x5a4030], [0.12, 0.2, 0.12, -0.6, 6.8, 0, 0xe8e8e8], [0.12, 0.2, 0.12, 0.6, 6.8, 0, 0xe8e8e8]]), p2 * 40, 5.5); }
    for (var f2 = 0; f2 < 45; f2++) scen(grp([[0.15, 1.1, 0.15, 0, 0.55, -10, 0x8a6a4a], [0.15, 1.1, 0.15, 0, 0.55, 0, 0x8a6a4a], [0.08, 0.12, 20, 0, 0.9, -5, 0xa88a6a], [0.08, 0.12, 20, 0, 0.5, -5, 0xa88a6a]]), f2 * 20, -7);
    for (var r2 = 0; r2 < 20; r2++) { var rk = boxM([2 + rng() * 4, 1 + rng() * 2.5, 2 + rng() * 4], 0x8a8a80); rk.position.y = 0.6; rk.rotation.y = rng() * 3; scen(rk, rng() * SPAN, (rng() < 0.5 ? -1 : 1) * (12 + rng() * 50)); }
    // farms: house, red barn, silo, haystacks
    function house(col, roof) { var g = grp([[6, 4, 5, 0, 2, 0, col], [0.9, 1.6, 0.1, 0, 0.8, 2.55, 0x5a3a22], [1, 1, 0.1, -1.8, 2.4, 2.55, 0x9ad8f0], [1, 1, 0.1, 1.8, 2.4, 2.55, 0x9ad8f0], [0.8, 2, 0.8, 1.8, 6, -1, 0x8a4a3a]]);
      [-1, 1].forEach(function (s2) { var r = boxM([3.6, 0.3, 5.6], roof); r.position.set(s2 * 1.45, 5.0, 0); r.rotation.z = -s2 * 0.62; r.castShadow = true; g.add(r); }); return g; }
    for (var fm = 0; fm < 7; fm++) { var side = fm % 2 ? 1 : -1, fx = side * (30 + rng() * 40), fz = fm * 130 + rng() * 40;
      var h1 = house([0xe8d8b8, 0xf0e0c0, 0xd8c8a8][fm % 3], 0x9a3a2a); h1.rotation.y = rng() * 3; scen(h1, fz, fx);
      var barn = grp([[8, 6, 10, 0, 3, 0, 0xa83020], [3, 4, 0.1, 0, 2, 5.05, 0xe8e8e8], [8.4, 0.4, 10.4, 0, 6.2, 0, 0x5a5a5a]]); barn.rotation.y = rng() * 3; scen(barn, fz + 16, fx + side * 12);
      var silo = new T.Mesh(new T.CylinderGeometry(2, 2, 12, 10), new T.MeshLambertMaterial({ color: 0xc8c8c0 })); silo.position.y = 6; var sg2 = new T.Group(); sg2.add(silo); var dome = new T.Mesh(new T.SphereGeometry(2, 10, 6, 0, 6.3, 0, 1.6), new T.MeshLambertMaterial({ color: 0x8a8a8a })); dome.position.y = 12; sg2.add(dome); scen(sg2, fz + 26, fx + side * 6);
      for (var hs = 0; hs < 4; hs++) { var hy = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, 1.4, 10), new T.MeshLambertMaterial({ color: 0xd8b850 })); hy.rotation.z = Math.PI / 2; hy.position.y = 0.9; scen(hy, fz - 10 - hs * 4, fx - side * (6 + hs * 3)); } }
    // the village: houses, a church with a steeple
    for (var vh = 0; vh < 9; vh++) { var hv = house([0xf0e8d0, 0xe8c8a0, 0xd8d8c8, 0xf0d0b0][vh % 4], [0x9a3a2a, 0x5a4a4a][vh % 2]); hv.rotation.y = (vh % 2) * Math.PI / 2; scen(hv, 610 + (vh % 3) * 12, -18 - Math.floor(vh / 3) * 11 + (vh % 3) * 1.5); }
    var church = grp([[8, 7, 14, 0, 3.5, 0, 0xd8d0b8], [4, 14, 4, 0, 7, 8, 0xd8d0b8], [0.1, 1.6, 1.6, 2.05, 11, 8, 0x5a5a5a]]); var spire = new T.Mesh(new T.ConeGeometry(2.6, 7, 4), new T.MeshLambertMaterial({ color: 0x4a4a5a })); spire.position.set(0, 17.5, 8); spire.rotation.y = Math.PI / 4; church.add(spire); scen(church, 640, -50);
    // wind turbines, blades turning
    for (var wt = 0; wt < 7; wt++) { var tw = new T.Group(), mast = new T.Mesh(new T.CylinderGeometry(0.5, 0.9, 30, 8), new T.MeshLambertMaterial({ color: 0xf0f0f0 })); mast.position.y = 15; tw.add(mast); var hub = boxM([1.2, 1.2, 3], 0xf0f0f0); hub.position.set(0, 30, 0.5); tw.add(hub);
      var rot = new T.Group(); rot.position.set(0, 30, 2.1); for (var bl = 0; bl < 3; bl++) { var bd = boxM([0.7, 13, 0.25], 0xf8f8f8); bd.geometry.translate(0, 6.5, 0); bd.rotation.z = bl * 2.094; rot.add(bd); } tw.add(rot); tw.rotation.y = 0.6;
      tw.userData.anim = (function (rot, ph) { return function (t) { rot.rotation.z = t * 1.1 + ph; }; })(rot, wt); scen(tw, 300 + wt * 34, 70 + (wt % 3) * 22); }
    // cows and sheep grazing (heads bob, legs shuffle)
    function beast(cow) { var bc = cow ? 0xf4f4f0 : 0xf0ece0, g = grp(cow ? [[1.1, 1.0, 2.0, 0, 1.2, 0, bc], [0.6, 0.5, 0.2, 0.3, 1.5, 0.4, 0x1a1a1a], [0.5, 0.6, 0.2, -0.2, 1.2, -0.5, 0x1a1a1a]] : [[1.0, 0.9, 1.3, 0, 1.0, 0, bc]]);
      var head = boxM(cow ? [0.6, 0.6, 0.7] : [0.45, 0.5, 0.5], cow ? 0xf4f4f0 : 0x2a2a2a); head.position.set(0, cow ? 1.5 : 1.25, cow ? 1.2 : 0.8); g.add(head);
      var legs = []; [[-0.35, -0.6], [0.35, -0.6], [-0.35, 0.6], [0.35, 0.6]].forEach(function (q) { var l = boxM([0.22, 0.75, 0.22], cow ? 0xf4f4f0 : 0x2a2a2a); l.geometry.translate(0, -0.37, 0); l.position.set(q[0], 0.75, q[1] * (cow ? 1.2 : 0.8)); g.add(l); legs.push(l); });
      g.userData.anim = function (t) { var u = t * 1.3 + g.id; head.position.y = (cow ? 1.3 : 1.05) + Math.sin(u) * 0.2; head.rotation.x = 0.4 + Math.sin(u) * 0.35; legs.forEach(function (l, i) { l.rotation.x = Math.sin(t * 3 + i * 1.7 + g.id) * 0.15; }); }; return g; }
    for (var hd = 0; hd < 8; hd++) { var cow = hd % 2 === 0, side = rng() < 0.5 ? -1 : 1, hx = side * (14 + rng() * 30), hz = rng() * SPAN;
      for (var an = 0; an < (cow ? 4 : 6); an++) { var be = beast(cow); be.rotation.y = rng() * 6.3; scen(be, hz + (rng() - 0.5) * 14, hx + (rng() - 0.5) * 10); } }
    // a road beside the track with cars (some overtake the train, some come the other way)
    var road = new T.Mesh(new T.PlaneGeometry(7, 1800), new T.MeshLambertMaterial({ map: cvTex(64, 64, function (g, w, h) { g.fillStyle = '#4a4a4e'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e8e0'; g.fillRect(30, 0, 4, 30); }, 1, 300) }));
    road.rotation.x = -Math.PI / 2; road.position.set(-24, 0.02, ZMAX / 2); road.userData.noCamBlock = true; k.root0.add(road); var rTex = road.material.map;
    for (var cr2 = 0; cr2 < 9; cr2++) { var dir = cr2 % 3 === 0 ? -1 : 1, cc = [0xd82a2a, 0x2a6ad8, 0xf0c020, 0xe8e8e8, 0x2a9a4a, 0x8a2ad8][cr2 % 6];
      var car = grp([[1.8, 0.8, 4, 0, 0.7, 0, cc], [1.6, 0.7, 2.2, 0, 1.45, -0.2, 0x9ad8f0], [0.4, 0.5, 0.5, -0.9, 0.3, 1.3, 0x1a1a1a], [0.4, 0.5, 0.5, 0.9, 0.3, 1.3, 0x1a1a1a], [0.4, 0.5, 0.5, -0.9, 0.3, -1.3, 0x1a1a1a], [0.4, 0.5, 0.5, 0.9, 0.3, -1.3, 0x1a1a1a]]);
      if (dir < 0) car.rotation.y = Math.PI; car.userData.vz = dir > 0 ? 22 + rng() * 14 : -18; scen(car, rng() * SPAN, -24 + (dir > 0 ? -1.7 : 1.7)); }
    // a river crossing under a bridge
    var riv = new T.Mesh(new T.PlaneGeometry(400, 26), new T.MeshLambertMaterial({ color: 0x3a8ac8, transparent: true, opacity: 0.9 })); riv.rotation.x = -Math.PI / 2; riv.position.y = 0.05; riv.userData.noCamBlock = true; scen(riv, 470, 0);
    var bridge = grp([[0.3, 1.2, 28, -3.2, 0.9, 0, 0x6a6a6a], [0.3, 1.2, 28, 3.2, 0.9, 0, 0x6a6a6a], [7, 0.4, 28, 0, 0.1, 0, 0x5a5a5a]]); scen(bridge, 470, 0);
    for (var bt = 0; bt < 2; bt++) { var boat = grp([[2, 0.6, 4, 0, 0.3, 0, 0x8a5a2a], [0.15, 3, 0.15, 0, 1.8, 0, 0x5a3a22], [0.05, 2.2, 1.6, 0.1, 2.2, 0.4, 0xf8f8f0]]); boat.rotation.y = Math.PI / 2; boat.userData.anim = (function (b2, i) { return function (t) { b2.position.x = (i ? 1 : -1) * (30 + ((t * 2 + i * 40) % 120)); b2.rotation.z = Math.sin(t * 2) * 0.05; }; })(boat, bt); scen(boat, 470 + (bt - 0.5) * 6, 40); }
    // level crossing with people waving at the train
    var lc = grp([[0.2, 1.2, 0.2, -4.5, 0.6, -2, 0xe8e8e8], [0.2, 1.2, 0.2, 4.5, 0.6, 2, 0xe8e8e8], [3, 0.15, 0.15, -6, 1.2, -2, 0xd82a2a], [3, 0.15, 0.15, 6, 1.2, 2, 0xd82a2a], [9, 0.05, 5, 0, 0.04, 0, 0x5a5a5e]]); scen(lc, 760, 0);
    for (var wv = 0; wv < 4; wv++) { var pp = new T.Group(); person(([0x3a6aaa, 0xd82a8a, 0xf0c020, 0x2a9a4a])[wv]).forEach(function (q) { if (!q.nobody) return; var m = boxM(q.size, q.color); m.position.set(q.off[0], q.off[1], q.off[2]); pp.add(m); });
      var arm = pp.children[4]; arm.geometry.translate(0, 0.25, 0); pp.rotation.y = wv < 2 ? Math.PI / 2 : -Math.PI / 2;
      pp.userData.anim = (function (arm, i) { return function (t) { arm.rotation.z = 2.6 + Math.sin(t * 9 + i) * 0.5; }; })(arm, wv); scen(pp, 755 + wv * 1.5, (wv < 2 ? -1 : 1) * (6 + wv * 0.8)); }
    // birds flying along, and a hot-air balloon
    var birds = []; for (var fl = 0; fl < 3; fl++) for (var bi = 0; bi < 7; bi++) { var bd2 = new T.Group(), bb = boxM([0.3, 0.25, 0.6], 0x2a2a2a); bd2.add(bb); var wl = boxM([1.0, 0.06, 0.4], 0x2a2a2a), wr = wl.clone(); wl.geometry = wl.geometry.clone(); wl.geometry.translate(-0.5, 0, 0); wr.geometry = wl.geometry.clone(); wr.geometry.translate(1.0, 0, 0); bd2.add(wl); bd2.add(wr);
      var row = Math.ceil(bi / 2), sd = bi % 2 ? 1 : -1; bd2.userData.off = { x: sd * row * 1.6 + (fl - 1) * 50, y: 16 + fl * 6 + row * 0.3, z: -row * 1.6 + fl * 80 + 40, ph: bi + fl * 3 }; bd2.userData.w = [wl, wr]; k.root0.add(bd2); birds.push(bd2); }
    var bal = new T.Group(), env2 = new T.Mesh(new T.SphereGeometry(5, 12, 10), new T.MeshLambertMaterial({ color: 0xe84a2a })); env2.scale.y = 1.2; env2.position.y = 9; bal.add(env2); var str = boxM([0.1, 5, 0.1], 0x5a3a22); str.position.y = 3; bal.add(str); bal.add(boxM([1.6, 1.2, 1.6], 0x8a5a2a)); bal.position.set(-60, 38, 200); k.root0.add(bal);
    // ---------------- chaos in the countryside: chases, heist, crashes, fires, a UFO ----------------
    function basic(c, op) { return new T.MeshBasicMaterial({ color: c, transparent: op != null, opacity: op == null ? 1 : op, depthWrite: op == null }); }
    function bmesh(sz, mat) { return new T.Mesh(new T.BoxGeometry(sz[0], sz[1], sz[2]), mat); }
    function smoke(g, x, y, z, n, dark, sc) { var puffs = []; for (var i = 0; i < n; i++) { var m = bmesh([1, 1, 1], basic(dark ? 0x2a2a2a : 0x9a9a9a, 0.6)); g.add(m); puffs.push(m); }
      return function (t) { puffs.forEach(function (m, i) { var u = ((t * 0.35 + i / n) % 1); m.position.set(x + Math.sin(i * 7 + t * 0.5) * u * 2 + u * 3, y + u * 14 * (sc || 1), z + Math.cos(i * 5) * u * 1.5); m.scale.setScalar((0.8 + u * 3.2) * (sc || 1)); m.material.opacity = 0.65 * (1 - u); m.rotation.set(u * 3, i, u * 2); }); }; }
    function fire(g, x, y, z, n, sc) { var fl = []; for (var i = 0; i < n; i++) { var m = bmesh([0.8, 1.2, 0.8], basic([0xff6a10, 0xffb020, 0xff3a10][i % 3])); m.position.set(x + (i % 3 - 1) * 0.9 * (sc || 1), y, z + (Math.floor(i / 3) - 1) * 0.9 * (sc || 1)); g.add(m); fl.push(m); }
      return function (t) { fl.forEach(function (m, i) { var k2 = 0.7 + 0.6 * Math.abs(Math.sin(t * 9 + i * 2.1)); m.scale.set(k2 * (sc || 1), k2 * 1.6 * (sc || 1), k2 * (sc || 1)); m.position.y = y + k2 * 0.6 * (sc || 1); }); }; }
    function flashers(list) { return function (t) { var on = Math.floor(t * 6) % 2; list.forEach(function (m, i) { m.material.color.setHex((on + i) % 2 ? 0xff1a1a : 0x1a4aff); }); }; }
    function vehicle(col, len, extra) { var g = grp([[1.9, 0.9, len, 0, 0.75, 0, col], [1.7, 0.7, len * 0.5, 0, 1.55, -len * 0.08, 0x9ad8f0], [0.4, 0.55, 0.55, -0.95, 0.3, len * 0.32, 0x1a1a1a], [0.4, 0.55, 0.55, 0.95, 0.3, len * 0.32, 0x1a1a1a], [0.4, 0.55, 0.55, -0.95, 0.3, -len * 0.32, 0x1a1a1a], [0.4, 0.55, 0.55, 0.95, 0.3, -len * 0.32, 0x1a1a1a]].concat(extra || [])); return g; }
    function cop() { var g = vehicle(0xf0f0f0, 4.2, [[1.92, 0.3, 1.6, 0, 0.95, 0.2, 0x1a3a8a]]); var l1 = bmesh([0.5, 0.25, 0.3], basic(0xff1a1a)), l2 = bmesh([0.5, 0.25, 0.3], basic(0x1a4aff)); l1.position.set(-0.35, 2.0, -0.4); l2.position.set(0.35, 2.0, -0.4); g.add(l1); g.add(l2); g.userData.lights = [l1, l2]; return g; }
    function dude(col, extra) { var g = new T.Group(); person(col).forEach(function (q) { if (!q.nobody) return; var m = boxM(q.size, q.color); m.position.set(q.off[0], q.off[1], q.off[2]); g.add(m); }); (extra || []).forEach(function (q) { var m = boxM([q[0], q[1], q[2]], q[6]); m.position.set(q[3], q[4], q[5]); g.add(m); }); return g; }
    function signTex(txt, bg, fg) { var cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; var g = cv.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 256, 64); g.fillStyle = fg; g.font = '900 44px Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 128, 34); var tx = new T.CanvasTexture(cv); k.textures.push(tx); return tx; }
    function bills(g, x, y, z, n, spread) { var bs = []; for (var i = 0; i < n; i++) { var m = bmesh([0.5, 0.02, 0.25], basic(0x5aba4a)); g.add(m); bs.push(m); }
      return function (t) { bs.forEach(function (m, i) { var u = (t * 0.4 + i / n) % 1; m.position.set(x + Math.sin(i * 3.1) * spread * u, y + Math.sin(u * Math.PI) * 4 + u * 2, z + Math.cos(i * 1.7) * spread * u - u * 6); m.rotation.set(t * 5 + i, t * 3 + i, i); }); }; }

    // 1. police chase on the road: getaway car, 3 police cars, a helicopter; banknotes flying out
    var chase = new T.Group(), getaway = vehicle(0x1a1a1a, 4.4); chase.add(getaway);
    var cops = [cop(), cop(), cop()]; cops.forEach(function (c2, i) { c2.position.set(i === 1 ? 1.7 : 0, 0, -9 - i * 7); chase.add(c2); });
    var heli = grp([[2.2, 1.8, 5, 0, 0, 0, 0x2a3a6a], [0.5, 0.5, 4, 0, 0.3, -4, 0x2a3a6a], [0.2, 1.4, 0.6, 0, 0.9, -6, 0x2a3a6a], [1.8, 0.1, 0.4, 0, -1.2, 0, 0x1a1a1a]]); var rotor = bmesh([9, 0.08, 0.4], basic(0x1a1a1a)); rotor.position.y = 1.1; heli.add(rotor);
    var beam = new T.Mesh(new T.CylinderGeometry(0.3, 4, 20, 12, 1, true), basic(0xfff8c0, 0.18)); beam.position.y = -10; heli.add(beam); heli.position.set(0, 22, -8); chase.add(heli);
    var chaseBills = bills(chase, 0, 1.6, -2, 10, 3), chaseLights = flashers([].concat(cops[0].userData.lights, cops[1].userData.lights, cops[2].userData.lights));
    chase.userData.vz = 31; chase.userData.anim = function (t) { chaseLights(t); chaseBills(t); rotor.rotation.y = t * 25; getaway.position.x = Math.sin(t * 1.7) * 1.4; getaway.rotation.y = Math.cos(t * 1.7) * 0.25; cops.forEach(function (c2, i) { c2.rotation.y = Math.sin(t * 1.5 + i) * 0.15; }); heli.rotation.z = Math.sin(t * 0.8) * 0.1; };
    scen(chase, 80, -24 - 1.7);

    // 2. a bank robbery in a small town: robbers with loot running out, police surrounding it
    var heist = new T.Group(), bank = grp([[14, 8, 10, 0, 4, 0, 0xe8e0d0], [14.6, 0.8, 10.6, 0, 8.4, 0, 0xc8c0b0], [2.6, 3.4, 0.1, 0, 1.7, 5.05, 0x3a2a1a]]);
    [-5, -2.6, 2.6, 5].forEach(function (cx) { var col = boxM([0.8, 7, 0.8], 0xf0f0e8); col.position.set(cx, 3.5, 5.6); bank.add(col); });
    var sign = new T.Mesh(new T.PlaneGeometry(7, 1.6), new T.MeshBasicMaterial({ map: signTex('BANQUE', '#1a2a4a', '#ffd84a') })); sign.position.set(0, 7, 5.1); bank.add(sign); bank.rotation.y = -Math.PI / 2; heist.add(bank);
    var robbers = []; for (var rb = 0; rb < 3; rb++) { var r3 = dude(0x1a1a1a, [[0.34, 0.2, 0.34, 0, 1.62, 0, 0x1a1a1a], [0.7, 0.7, 0.7, 0.4, 0.9, -0.3, 0xd8c8a0]]); heist.add(r3); robbers.push(r3); }
    var hcops = [cop(), cop(), cop(), cop()]; hcops.forEach(function (c2, i) { c2.position.set(-10 - (i % 2) * 5, 0, -12 + i * 7); c2.rotation.y = 0.6 + i * 0.7; heist.add(c2); });
    var hLights = flashers([].concat.apply([], hcops.map(function (c2) { return c2.userData.lights; }))), hBills = bills(heist, -7, 1.5, 0, 14, 6);
    var swat = []; for (var sw = 0; sw < 4; sw++) { var s3 = dude(0x1a2a3a, [[0.5, 0.15, 0.6, 0, 1.2, 0.35, 0x2a2a2a]]); s3.position.set(-14 - (sw % 2) * 2, 0, -6 + sw * 4); s3.rotation.y = Math.PI / 2; heist.add(s3); swat.push(s3); }
    var hSmoke = smoke(heist, 3, 8, 0, 6, true, 0.6);
    heist.userData.anim = function (t) { hLights(t); hBills(t); hSmoke(t); robbers.forEach(function (r3, i) { var u = (t * 0.25 + i * 0.33) % 1; r3.position.set(-7 - u * 22, Math.abs(Math.sin(t * 12 + i)) * 0.3, -3 + i * 2.5 + Math.sin(t * 2 + i) * 2); r3.rotation.y = -Math.PI / 2; });
      swat.forEach(function (s3, i) { s3.position.x = -14 - (i % 2) * 2 + Math.sin(t * 3 + i) * 0.3; }); };
    scen(heist, 220, 40);

    // 3. a pile-up on the road: crumpled cars, one on its roof, fire, smoke, an ambulance and a tow truck
    var pile = new T.Group(); [[0xd82a2a, 0, 0, 0.5, 0], [0x2a6ad8, 1.8, 3.2, -0.6, 0], [0xf0c020, -1.2, -4, 0.2, Math.PI], [0x2a9a4a, 2.4, 7, 1.4, 0]].forEach(function (q) { var v = vehicle(q[0], 4); v.position.set(q[1], q[4] ? 2.1 : 0, q[2]); v.rotation.y = q[3]; if (q[4]) v.rotation.z = q[4]; pile.add(v); });
    var amb = vehicle(0xf8f8f8, 5.5, [[1.95, 1.6, 3, 0, 1.6, -0.8, 0xf8f8f8], [1.96, 0.3, 3, 0, 1.4, -0.8, 0xd82a2a]]); amb.position.set(-2, 0, 14); pile.add(amb); var aL = [bmesh([0.5, 0.25, 0.3], basic(0xff1a1a)), bmesh([0.5, 0.25, 0.3], basic(0x1a4aff))]; aL[0].position.set(-0.4, 2.55, 0.6); aL[1].position.set(0.4, 2.55, 0.6); amb.add(aL[0]); amb.add(aL[1]);
    var pFire = fire(pile, 0, 1.4, 0, 6, 1), pSmoke = smoke(pile, 0, 2, 0, 8, true, 1), pL = flashers(aL);
    var meds = [dude(0xf8f8f8), dude(0xf8f8f8), dude(0xe0a040)]; meds.forEach(function (m, i) { m.position.set(-4 + i * 1.3, 0, 10 + i); pile.add(m); });
    pile.userData.anim = function (t) { pFire(t); pSmoke(t); pL(t); meds.forEach(function (m, i) { m.position.x = -4 + i * 1.3 + Math.sin(t * 2 + i * 2) * 1.2; m.rotation.y = Math.sin(t * 2 + i * 2) > 0 ? 1.5 : -1.5; }); };
    scen(pile, 420, -24);

    // 4. a farmhouse on fire, firemen spraying water
    var blaze = new T.Group(), bh = house(0xe8d8b8, 0x9a3a2a); blaze.add(bh); var bF = fire(blaze, 0, 5.5, 0, 9, 1.6), bS = smoke(blaze, 0, 7, 0, 10, true, 1.4);
    var truck = vehicle(0xd8201a, 8, [[2.1, 1.8, 5, 0, 1.6, -1.2, 0xd8201a], [0.3, 0.3, 6, 0, 2.7, -1, 0xc8c8c8]]); truck.position.set(12, 0, 4); truck.rotation.y = -0.3; blaze.add(truck);
    var drops = []; for (var dr = 0; dr < 14; dr++) { var d3 = bmesh([0.35, 0.35, 0.35], basic(0x6ac8ff, 0.8)); blaze.add(d3); drops.push(d3); }
    var firemen = [dude(0x2a2a2a, [[0.4, 0.2, 0.4, 0, 1.78, 0, 0xffd820]]), dude(0x2a2a2a, [[0.4, 0.2, 0.4, 0, 1.78, 0, 0xffd820]])]; firemen.forEach(function (f3, i) { f3.position.set(7, 0, 1 + i * 2); f3.rotation.y = -Math.PI / 2; blaze.add(f3); });
    blaze.userData.anim = function (t) { bF(t); bS(t); drops.forEach(function (d3, i) { var u = (t * 1.2 + i / drops.length) % 1, from = firemen[i % 2].position; d3.position.set(from.x - u * 6.5, 1.3 + Math.sin(u * Math.PI) * 4 + u * 2, from.z + (Math.random() - 0.5) * 0.3); }); };
    scen(blaze, 560, 45);

    // 5. an overturned truck at the level crossing, barrels rolling everywhere
    var spill = new T.Group(), tk2 = grp([[2.4, 2.6, 4, 0, 1.3, 2.5, 0x3a6aaa], [2.6, 3, 9, 0, 1.5, -4, 0xc8c8c8]]); tk2.rotation.z = Math.PI / 2; tk2.position.set(-1, 1.3, 0); spill.add(tk2);
    var barrels = []; for (var br2 = 0; br2 < 8; br2++) { var bm = new T.Mesh(new T.CylinderGeometry(0.45, 0.45, 1.1, 10), new T.MeshLambertMaterial({ color: [0x2a7ac8, 0xd82a2a, 0xf0c020][br2 % 3] })); bm.rotation.x = Math.PI / 2; spill.add(bm); barrels.push(bm); }
    var sp2 = smoke(spill, -1, 3, -4, 5, false, 0.8), sl = new T.Mesh(new T.CircleGeometry(5, 16), basic(0x3aff4a, 0.5)); sl.rotation.x = -Math.PI / 2; sl.position.set(4, 0.06, -2); spill.add(sl);
    spill.userData.anim = function (t) { sp2(t); barrels.forEach(function (bm, i) { var u = (t * 0.15 + i / 8) % 1; bm.position.set(2 + u * 14 + i * 0.4, 0.45, -6 + i * 1.6); bm.rotation.y = 0; bm.rotation.z = u * 30; }); };
    scen(spill, 740, -30);

    // 6. a UFO abducting a cow
    var ufo = new T.Group(), disc = new T.Mesh(new T.CylinderGeometry(6, 8, 1.4, 20), new T.MeshLambertMaterial({ color: 0x9aa0b0 })); ufo.add(disc); var cup = new T.Mesh(new T.SphereGeometry(3, 14, 8, 0, 6.3, 0, 1.6), new T.MeshLambertMaterial({ color: 0x8af0ff, transparent: true, opacity: 0.7 })); cup.position.y = 0.6; ufo.add(cup);
    var uL = []; for (var ul = 0; ul < 10; ul++) { var lm = bmesh([0.6, 0.4, 0.6], basic(0x3aff6a)); lm.position.set(Math.cos(ul * 0.628) * 7, -0.4, Math.sin(ul * 0.628) * 7); ufo.add(lm); uL.push(lm); }
    var ubeam = new T.Mesh(new T.CylinderGeometry(2.5, 5, 24, 16, 1, true), basic(0x8aff9a, 0.22)); ubeam.position.y = -12.5; ufo.add(ubeam); var ucow = beast(true); ucow.position.y = -14; ufo.add(ucow);
    ufo.userData.anim = function (t) { ufo.position.y = 26 + Math.sin(t * 0.9) * 1.5; ufo.rotation.y = t * 0.6; uL.forEach(function (lm, i) { lm.material.color.setHex((Math.floor(t * 8) + i) % 3 ? 0x3aff6a : 0xff3aff); }); var u = (t * 0.12) % 1; ucow.position.y = -24 + u * 22; ucow.rotation.set(u * 6, u * 9, u * 4); ucow.visible = u < 0.95; };
    scen(ufo, 340, -55); S.chaos = [chase, heist, pile, blaze, spill, ufo];
    S.lifeStep = function (t, dt) {
      S.scen.forEach(function (o) { var a = o.userData.anim; if (a && near(o)) a(t); if (o.userData.vz) o.userData.z += o.userData.vz * dt; });
      if (rTex) rTex.offset.y -= S.v * dt / 6;
      birds.forEach(function (b2) { var o = b2.userData.off; b2.position.set(o.x + Math.sin(t * 0.3 + o.ph) * 2, o.y + Math.sin(t * 1.4 + o.ph) * 0.6, o.z + Math.sin(t * 0.2) * 20); var fa = Math.sin(t * 10 + o.ph) * 0.6; b2.userData.w[0].rotation.z = fa; b2.userData.w[1].rotation.z = -fa; });
      bal.position.z -= (S.v - 3) * dt; if (bal.position.z < -300) bal.position.z += 900; bal.position.y = 38 + Math.sin(t * 0.3) * 2; };
    // canyon: high cliffs on both sides for a part of the loop
    // relief: irregular low-poly rock hills (canyon), rolling green hills, snowy mountains far away (slower parallax)
    function lump(rx, ry, rz, col, jit, snow) { var g = new T.IcosahedronGeometry(1, 2), pa = g.attributes.position, cols = [], cA = new T.Color(col), cS = new T.Color(0xf4f6fa), cD = new T.Color(col).multiplyScalar(0.8);
      for (var i = 0; i < pa.count; i++) { var x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), hsh = Math.sin(Math.round(x * 50) * 12.9898 + Math.round(y * 50) * 78.233 + Math.round(z * 50) * 37.719) * 43758.5453, j = 1 + ((hsh - Math.floor(hsh)) - 0.5) * jit;
        if (y < 0) y = y * 0.2; pa.setXYZ(i, x * j * rx, Math.max(-0.3, y) * j * ry, z * j * rz); var c = snow && y > 0.62 ? cS : (Math.floor(i / 3) % 3 === 0 ? cD : cA); cols.push(c.r, c.g, c.b); }
      g.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); g.computeVertexNormals(); var m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })); m.castShadow = !snow; m.receiveShadow = true; m.userData.noCamBlock = true; return m; }
    for (var cz = 0; cz < 280; cz += 16) [-1, 1].forEach(function (s) { var cg = new T.Group(), h = 14 + rng() * 16, rk1 = lump(10 + rng() * 5, h, 12 + rng() * 4, [0xb07a4a, 0xa86e44, 0xc0885a][Math.floor(rng() * 3)], 0.45);
      cg.add(rk1); if (rng() < 0.6) { var rk2 = lump(5 + rng() * 3, h * 0.55, 6, 0x9a6a42, 0.5); rk2.position.set(-s * 6, 0, rng() * 8 - 4); cg.add(rk2); } if (rng() < 0.5) { var bsh = lump(1.6, 1.4, 1.6, 0x4a7a2a, 0.3); bsh.position.set(-s * 4, 0.6, rng() * 6 - 3); cg.add(bsh); }
      scen(cg, 380 + cz, s * (19 + rng() * 4)); });
    for (var hl = 0; hl < 34; hl++) { var side2 = hl % 2 ? 1 : -1, hm = lump(18 + rng() * 30, 5 + rng() * 14, 18 + rng() * 30, [0x5a8a34, 0x6a9a3a, 0x4a7a2e, 0x7a9a44][hl % 4], 0.25); scen(hm, rng() * SPAN, side2 * (60 + rng() * 120)); }
    var mounts = []; for (var mt = 0; mt < 16; mt++) { var mm2 = lump(50 + rng() * 50, 60 + rng() * 70, 50 + rng() * 40, [0x6a7a8a, 0x7a8090, 0x5a6a7a][mt % 3], 0.35, true); mm2.position.set((mt % 2 ? 1 : -1) * (260 + rng() * 160), -2, -400 + mt * 110 + rng() * 40); k.root0.add(mm2); mounts.push(mm2); }
    S.mounts = mounts;
    // the station (only seen at the start)
    var st = new T.Group(); var plat = boxM([6, 1.2, 60], 0xa8a090); plat.position.y = 0.6; st.add(plat); var roof = boxM([6, 0.3, 30], 0x8a3a2a); roof.position.set(0, 5, 0); st.add(roof);
    [-12, 0, 12].forEach(function (pz) { var col = boxM([0.3, 4, 0.3], 0x5a5a5a); col.position.set(-2, 3, pz); st.add(col); }); var bld = boxM([5, 6, 14], 0xd8c8a0); bld.position.set(4, 3, 4); st.add(bld);
    st.position.set(6.6, 0, c0.zc + 10); st.userData.z = c0.zc + 10; st.userData.once = true; k.root0.add(st); S.scen.push(st);
    var ctl = new T.Group(); [[0.22, 0.8, 0.24, -0.13, 0.4, 0x1a2a4a], [0.22, 0.8, 0.24, 0.13, 0.4, 0x1a2a4a], [0.55, 0.65, 0.32, 0, 1.1, 0x1a2a6a], [0.32, 0.32, 0.32, 0, 1.6, 0xe0b090], [0.4, 0.1, 0.4, 0, 1.8, 0x1a2a6a]].forEach(function (q) { var b = boxM([q[0], q[1], q[2]], q[5]); b.position.set(q[3], q[4], 0); ctl.add(b); });
    var ctlArm = boxM([0.14, 0.6, 0.14], 0x1a2a6a); ctlArm.position.set(0.36, 1.35, 0); ctlArm.geometry.translate(0, 0.25, 0); ctl.add(ctlArm); ctl.position.set(-1.2, 1.2, -6); ctl.rotation.y = -Math.PI / 2; st.add(ctl);
    // signal gantry over the track: a physical bar swept along the whole train (the one "signal" obstacle)
    var SIG = { per: 31, h: 5.3 }; var sigM = k.kin([{ size: [6, 0.5, 0.5], off: [0, 0, 0], color: 0x3a3a3a, tex: 'metal' }, { size: [0.5, 0.5, 0.2], off: [0, 0.5, 0.3], color: 0xff2a10, emissive: 1, nobody: true },
      { size: [0.4, SIG.h, 0.4], off: [-3, -SIG.h / 2, 0], color: 0x3a3a3a, nobody: true }, { size: [0.4, SIG.h, 0.4], off: [3, -SIG.h / 2, 0], color: 0x3a3a3a, nobody: true }], [0, SIG.h, -500]);
    var sigZ = -500, sigLast = -99;
    sigM.fn = function (t, b, dt) { b.position.set(0, SIG.h, sigZ); b.velocity.set(0, 0, -S.v); b.angularVelocity.set(0, 0, 0); };

    // ---------------- dynamic projectiles / rocks ----------------
    var sphG = new T.IcosahedronGeometry(1, 0), boxG = new T.BoxGeometry(1, 1, 1);
    function dyn(kind, pos, vel, size, col, life) {
      var b = new C.Body({ mass: kind === 'rock' ? 60 : 8, material: k.mat() }); if (kind === 'rock') b.addShape(new C.Sphere(size)); else b.addShape(new C.Box(new C.Vec3(size * 0.5, size * 0.75, size * 0.5)));
      b.position.set(pos[0], pos[1], pos[2]); b.velocity.set(vel[0], vel[1], vel[2]); b.angularVelocity.set(rng() * 4 - 2, rng() * 4 - 2, rng() * 4 - 2); b.collisionFilterGroup = 1; b.collisionFilterMask = -1; ctx.world.addBody(b);
      var m = new T.Mesh(kind === 'rock' ? sphG : boxG, new T.MeshLambertMaterial({ color: col })); if (kind === 'rock') m.scale.setScalar(size); else m.scale.set(size, size * 1.5, size); m.castShadow = true; k.root0.add(m);
      var d = { b: b, m: m, life: life || 6, kind: kind, hitDone: false }; S.dyn.push(d); return d; }
    function warnRing(x, y, z, dur) { var m = new T.Mesh(new T.RingGeometry(0.7, 1.0, 20), new T.MeshBasicMaterial({ color: 0xff2a10, transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.05, z); k.root0.add(m); S.fx.push({ m: m, t: 0, dur: dur }); }

    // ---------------- throwers (car with throwers: 2 NPCs on the front of its roof) ----------------
    var TH = CARS.filter(function (c) { return c.throwers; })[0], thrM = [];
    [-0.9, 0.9].forEach(function (x, i) { var mm = k.kin(person(0x8a2a2a), [x, ROOF, TH.z1 - 1.5]); mm.fn = LK.fPath(C, function (t) { var o = turb(t, TH.zc); return [x + o.x, ROOF + o.y, TH.z1 - 1.5, 0, Math.PI, 0]; }); thrM.push({ m: mm, x: x, next: 2 + i * 1.1 }); });
    // ---------------- the giant spider (car with spider) ----------------
    var SP = CARS.filter(function (c) { return c.spider; })[0], spLegs = [];
    var spParts = [{ size: [1.6, 0.9, 2.0], off: [0, 1.0, 0], color: 0x1a1a1a }, { size: [1.0, 0.7, 0.9], off: [0, 0.9, 1.3], color: 0x2a1a1a, nobody: true }, { size: [0.14, 0.14, 0.05], off: [-0.22, 1.05, 1.76], color: 0xff2010, emissive: 1, nobody: true }, { size: [0.14, 0.14, 0.05], off: [0.22, 1.05, 1.76], color: 0xff2010, emissive: 1, nobody: true },
      { size: [0.8, 0.5, 0.8], off: [0, 1.5, -0.4], color: 0xaa2010, nobody: true }];
    var spM = k.kin(spParts, [0, ROOF, SP.zc]);
    for (var lg = 0; lg < 8; lg++) { var s = lg < 4 ? -1 : 1, li = lg % 4, leg = new T.Group(), up = boxM([1.4, 0.14, 0.14], 0x1a1a1a); up.position.x = s * 0.7; up.rotation.z = -s * 0.6; leg.add(up); var lo = boxM([0.14, 1.3, 0.14], 0x1a1a1a); lo.position.set(s * 1.3, 0.1, 0); leg.add(lo);
      leg.position.set(s * 0.6, 1.0, -0.6 + li * 0.45); leg.rotation.y = s * (li - 1.5) * 0.35; spM.mesh.add(leg); spLegs.push(leg); }
    var spZ = SP.zc, spNext = 3; spM.fn = LK.fPath(C, function (t) { var o = turb(t, SP.zc); spZ = SP.zc + Math.sin(t * 0.35) * (SP.L / 2 - 3); return [o.x, ROOF + o.y, spZ, 0, Math.cos(t * 0.35) > 0 ? 0 : Math.PI, o.r]; });
    // ---------------- the gargoyle (perched on the car with garg) ----------------
    var GC = CARS.filter(function (c) { return c.garg; })[0], gar = new T.Group(), stone = 0x6a6a72;
    [[1.2, 1.4, 0.9, 0, 1.4, 0], [0.8, 0.7, 0.8, 0, 2.5, 0.2], [0.18, 0.5, 0.18, -0.25, 3.0, 0.2], [0.18, 0.5, 0.18, 0.25, 3.0, 0.2], [0.4, 0.9, 0.4, -0.4, 0.45, 0], [0.4, 0.9, 0.4, 0.4, 0.45, 0]].forEach(function (q) { var b = boxM([q[0], q[1], q[2]], stone); b.position.set(q[3], q[4], q[5]); gar.add(b); });
    [-1, 1].forEach(function (s) { var e = boxM([0.14, 0.1, 0.06], 0xffaa10); e.material = new T.MeshBasicMaterial({ color: 0xffaa10 }); e.position.set(s * 0.18, 2.6, 0.62); gar.add(e); });
    var garW = [-1, 1].map(function (s) { var w = new T.Group(); w.position.set(s * 0.5, 2.0, -0.3); var a = boxM([2.4, 0.12, 1.0], 0x5a5a62); a.position.x = s * 1.2; w.add(a); var b2 = boxM([1.4, 0.1, 0.8], 0x5a5a62); b2.position.set(s * 2.6, 0.2, -0.2); w.add(b2); gar.add(w); w.userData.s = s; return w; });
    var garArms = [-1, 1].map(function (s) { var a = boxM([0.22, 1.0, 0.22], stone); a.geometry.translate(0, -0.5, 0); a.position.set(s * 0.65, 2.0, 0.2); gar.add(a); return a; });
    gar.scale.setScalar(1.6); gar.traverse(function (o) { o.castShadow = true; }); k.root0.add(gar);
    var G = { st: 'perch', t: 0, cd: 10, imm: 0, from: null, to: null, home: { x: 1.2, y: ROOF, z: GC.z1 - 2 } }; gar.position.set(G.home.x, G.home.y, G.home.z); gar.rotation.y = Math.PI;

    // ---------------- per-frame ----------------
    var prevT = null, sfxT = 0, introSaid = 0;
    function localRacers(R) { var L = [{ id: Net.id, rig: R.rig, me: true }]; Object.keys(R.remotes || {}).forEach(function (id) { L.push({ id: id, rig: R.remotes[id] }); }); if (R.botsInit && window.Bots) Bots.list().forEach(function (b) { L.push({ id: b.id, rig: b.rig, bot: true }); }); return L; }
    function onRoof(p) { return Math.abs(p.x) < CW / 2 + 0.6 && p.y > 3.4; }
    function hitLocal(R, v, stun) { if (R.rig && !R.finished) R.rig.applyHit(new C.Vec3(v[0], v[1], v[2]), stun); }
    function onFrame(R, dt, t, cam, H) {
      if (!dt || dt <= 0) return; var me = R.rig ? R.rig.position() : null, mc = R.rig ? R.rig.chestPosition() : null, host = !window.Net || Net.isHost || (window.__game && __game.solo);
      // --- train speed: stopped at the station until GO, then pulls away ---
      if (!S.end) { if (t < 0) S.v = 0; else { if (!S.started) { S.started = true; H.sfx('airhorn'); } S.v += (S.vt - S.v) * Math.min(1, dt * (S.vt > S.v ? 0.35 : 0.6)); } }
      else S.v = Math.max(0, S.v - dt * 9);
      // --- intro: the stowaways come from the platform and climb the ladder onto the roof ---
      climbIntro(R, t, host);
      // --- intro: the conductor yells at the stowaways ---
      if (t < 0 && t > -4.2) { ctlArm.rotation.x = -2.4 + Math.sin(performance.now() / 90) * 0.5; if (introSaid < 1 && t > -3.2) { introSaid = 1; H.flash('LE CONTRÔLEUR : HÉ ! DESCENDEZ DE CE TOIT !'); H.sfx('buzzer'); } }
      else if (introSaid < 2 && t >= 0) { introSaid = 2; H.flash('TROP TARD, LE TRAIN PART !'); H.sfx('whistle'); }
      // --- scrolling world ---
      var dz = S.v * dt; gTex.offset.y -= dz / (1600 / 8); bTex.offset.y -= dz / 2;
      S.scen.forEach(function (o) { o.userData.z -= dz; if (o.userData.once) { o.position.z = o.userData.z; if (o.userData.z < -400) o.visible = false; return; } var zz = o.userData.z; if (zz < SZ0) o.userData.z += SPAN; else if (zz > SZ0 + SPAN) o.userData.z -= SPAN; o.position.z = o.userData.z; });
      S.lifeStep(Math.max(0, t) + 20, dt); S.mounts.forEach(function (m3) { m3.position.z -= dz * 0.12; if (m3.position.z < -500) m3.position.z += 1760; });
      // signal gantry: every SIG.per s it comes from far ahead and sweeps the whole train
      var sp = Math.floor(Math.max(0, t) / SIG.per); if (S.v > 5 && sp !== sigLast && (t % SIG.per) > SIG.per - 1) { sigLast = sp; sigZ = ZMAX + 260; }
      sigZ -= dz; if (sigZ > ZMAX + 30 && sigZ < ZMAX + 30 + dz * 1.01 + 0.01 && me && onRoof(me)) H.flash('PANNEAU ! SAUTE !');
      if (sigZ < ZMAX + 60 && sigZ > ZMAX + 60 - dz - 0.01) H.sfx('riser');
      // --- turbulence: knock riders off the roofs (local player; bots on the host) ---
      var tb = S.turbAt(t); if (tb > 0.5 && !S.end) { sfxT -= dt; if (sfxT <= 0) { sfxT = 0.35; H.shake(0.25); var sg = Math.sin(t * 9) > 0 ? 1 : -1;
        localRacers(R).forEach(function (o) { if (!(o.me || (o.bot && host))) return; var p = o.rig.position(); if (onRoof(p) && o.rig.grounded) o.rig.addVel(new C.Vec3(sg * (3 + tb * 3), 2.5, 0)); }); } }
      // --- loose wagon: its front coupling is broken: it pitches down and sways ---
      CARS.forEach(function (c) { var e = c.extra; e.x = 0; e.y = 0; e.r = 0; e.p = 0;
        if (c.loose && !S.end) { var u = (t % 7) / 7, dip = u > 0.55 && u < 0.9 ? Math.sin((u - 0.55) / 0.35 * Math.PI) : 0; e.p = 0.09 * dip; e.y = -0.5 * dip; e.r = 0.05 * Math.sin(t * 2.3); }
        if (c.side && !S.end) { var w = t % 11; if (w > 9.6 && w < 11) { var kk = Math.exp(-(w - 9.6) * 2.5) * Math.sin((w - 9.6) * 14); e.x = 0.45 * kk; e.r = 0.16 * kk;
          if (w - dt <= 9.6) { H.sfx('boom'); if (me && Math.abs(me.z - c.zc) < c.L / 2 + 1 && me.y > 1) { H.shake(0.5); hitLocal(R, [-7, 4, 0], 1); } var rock = boxM([3, 3, 3], 0x8a7a6a); rock.position.set(9, 1.5, c.zc); k.root0.add(rock); S.fx.push({ m: rock, t: 0, dur: 1.4, fly: [9, 3, -S.v] }); } } } });
      // --- throwers: barrels at the closest rider behind them ---
      thrM.forEach(function (th) { th.next -= dt; var hp = th.m.body.position; th.m.mesh.children[4].rotation.x = th.next < 0.35 ? -2.2 : 0;
        if (th.next > 0 || t < 0 || S.end) return; th.next = 2.4 + rng() * 0.8;
        var best = null, bd = 1e9; localRacers(R).forEach(function (o) { var p = o.rig.chestPosition(), d = hp.z - p.z; if (d > 2 && d < 32 && Math.abs(p.x) < 6 && d < bd) { bd = d; best = p; } });
        if (!best) return; var ft = 0.7 + bd / 40, tx = best.x - hp.x, ty = best.y - (hp.y + 1.5), tz = best.z - hp.z;
        dyn('barrel', [hp.x, hp.y + 1.6, hp.z - 0.6], [tx / ft, ty / ft + 4.9 * ft, tz / ft], 0.6, [0x8a3a1a, 0x3a5a8a, 0xc8a040][(rng() * 3) | 0], 5); H.sfx('swing'); });
      // --- rockfall onto the roofs of the rock car and the next one ---
      CARS.forEach(function (c) { if (!c.rocks || S.end || t < 0) return; c.rk = (c.rk || 1) - dt; if (c.rk > 0) return; c.rk = 2.2 + rng() * 1.2;
        var rz = c.z0 + rng() * (c.L * 2), rx = (rng() - 0.5) * 2, ty = rz < c.z1 ? 3.3 : ROOF; warnRing(rx, ty, rz, 1.3);
        (function (rx, rz) { S.fx.push({ t: 0, dur: 1.3, done: function () { dyn('rock', [rx, 22, rz], [0, -18, 0], 0.8 + rng() * 0.5, 0x7a6a5a, 4); } }); })(rx, rz); });
      // --- spider: webs the local player (glued to the roof) ---
      spLegs.forEach(function (l, i) { l.rotation.x = Math.sin(t * 8 + i * 1.3) * 0.3; });
      spNext -= dt; if (spNext <= 0 && R.rig && !R.finished && t > 0 && !S.end) { spNext = 2.6; var sp0 = spM.body.position, d2 = Math.hypot(mc.x - sp0.x, mc.z - sp0.z);
        if (d2 < 14) { var wb = boxM([0.4, 0.4, 0.4], 0xf0f0f0); wb.position.set(sp0.x, sp0.y + 1.2, sp0.z); k.root0.add(wb); S.fx.push({ m: wb, t: 0, dur: 0.55, web: { a: [sp0.x, sp0.y + 1.2, sp0.z], b: [mc.x, mc.y, mc.z] } }); H.sfx('swing'); } }
      // --- gargoyle: grabs the local player on its wagon, or the leader who is too far ahead, and throws them back ---
      gargStep(R, dt, t, H, me, mc);
      // --- fx + dynamic bodies ---
      for (var i = S.fx.length - 1; i >= 0; i--) { var f = S.fx[i]; f.t += dt; var kf = f.t / f.dur;
        if (f.fly && f.m) { f.m.position.x -= f.fly[0] * dt * 0.0 + 6 * dt; f.m.position.z += f.fly[2] * dt * 0.2; f.m.rotation.x += dt * 5; }
        if (f.web) { var a = f.web.a, b = f.web.b; f.m.position.set(a[0] + (b[0] - a[0]) * kf, a[1] + (b[1] - a[1]) * kf + Math.sin(kf * Math.PI) * 1.5, a[2] + (b[2] - a[2]) * kf);
          if (kf >= 1 && R.rig && Math.hypot(R.rig.chestPosition().x - b[0], R.rig.chestPosition().z - b[2]) < 1.6) { R.rig.freezeT = Math.max(R.rig.freezeT || 0, 2.2); R.rig.slowT = 3.5; H.flash('ENGLUÉ PAR L\'ARAIGNÉE !'); var pad = new T.Mesh(new T.CircleGeometry(1.1, 10), new T.MeshBasicMaterial({ color: 0xf8f8f8, transparent: true, opacity: 0.8 })); pad.rotation.x = -Math.PI / 2; var mp2 = R.rig.position(); pad.position.set(mp2.x, mp2.y - 0.85, mp2.z); k.root0.add(pad); S.fx.push({ m: pad, t: 0, dur: 3 }); } }
        if (f.m && !f.web && !f.fly && f.m.material && f.m.material.opacity != null) f.m.material.opacity = 0.8 * (1 - kf) + 0.2 * Math.abs(Math.sin(f.t * 12));
        if (kf >= 1) { if (f.done) f.done(); if (f.m) { k.root0.remove(f.m); if (f.m.geometry) f.m.geometry.dispose(); } S.fx.splice(i, 1); } }
      for (var j = S.dyn.length - 1; j >= 0; j--) { var d = S.dyn[j], bp = d.b.position; d.life -= dt; d.b.position.z -= 0; d.m.position.set(bp.x, bp.y, bp.z); d.m.quaternion.set(d.b.quaternion.x, d.b.quaternion.y, d.b.quaternion.z, d.b.quaternion.w);
        if (mc && !d.hitDone && !R.finished) { var vv = d.b.velocity, sp2 = Math.hypot(vv.x, vv.y, vv.z); if (sp2 > 5 && Math.hypot(bp.x - mc.x, bp.y - mc.y, bp.z - mc.z) < (d.kind === 'rock' ? 1.6 : 1.1)) { d.hitDone = true; hitLocal(R, [vv.x * 0.8, 6, vv.z * 0.8 + (d.kind === 'rock' ? 0 : -4)], d.kind === 'rock' ? 1.8 : 1.2); H.sfx('knock'); } }
        if (bp.y < 0.6 && !d.slid) { d.slid = true; d.b.velocity.z = -S.v; } // fell on the ballast: left behind
        if (d.life <= 0 || bp.y < -5 || bp.z < -60) { ctx.world.removeBody(d.b); k.root0.remove(d.m); d.m.material.dispose(); S.dyn.splice(j, 1); } }
      if (S.ff == null && R.finishTimes && Object.keys(R.finishTimes).length) S.ff = t;
      if (host && S.ff != null && !S.end && t - S.ff > 50) inst.autoEnd(R, H);
      // --- the end: cars are free bodies now: sync them ---
      if (S.end) endStep(R, dt, t, H);
    }
    var CL = null, LADX = c0.w / 2 + 0.55, LADZ = c0.z0 + 4;
    function climbIntro(R, t, host) {
      if (t >= -3.2) { if (CL && !CL.done) { CL.done = true; CL.list.forEach(function (o) { o.r.respawn(o.p, 0); }); } return; }
      if (t < -8.5) return;
      if (!CL) { CL = { list: [] }; localRacers(R).forEach(function (o) { if (!(o.me || (o.bot && host))) return; var p = o.rig.position(); CL.list.push({ r: o.rig, p: { x: p.x, y: p.y, z: p.z } }); }); }
      CL.list.forEach(function (o, i) { var t0 = -8.2 + i * 0.55, u = t - t0, x, y, z, yaw, py = 2.4, top = ROOF + 1.15;
        var qz = o.p.z + 4 + i * 0.6; // queue on the platform, then one by one up the ladder
        if (u < 0) { x = 6.4; y = py; z = qz; yaw = -Math.PI / 2; }
        else if (u < 0.8) { var a = u / 0.8; x = 6.4 + (LADX + 0.35 - 6.4) * a; z = qz + (LADZ - qz) * a; y = py + Math.abs(Math.sin(a * 9)) * 0.12; yaw = Math.atan2(LADX - 6.4, LADZ - qz); }
        else if (u < 2.4) { var b = (u - 0.8) / 1.6; x = LADX + 0.35; z = LADZ + Math.sin(b * 20) * 0.04; y = py + (top - py) * b; yaw = -Math.PI / 2; }
        else if (u < 3.0) { var e = (u - 2.4) / 0.6; x = LADX + (o.p.x - LADX) * e; z = LADZ + (o.p.z - LADZ) * e; y = top + Math.sin(e * Math.PI) * 0.4; yaw = Math.atan2(o.p.x - LADX, o.p.z - LADZ); }
        else { x = o.p.x; y = o.p.y; z = o.p.z; yaw = 0; if (o.landed) return; o.landed = true; }
        o.r.respawn({ x: x, y: y, z: z }, yaw); });
    }
    function gargStep(R, dt, t, H, me, mc) {
      var g = G; g.t += dt; garW.forEach(function (w) { w.rotation.z = w.userData.s * (g.st === 'perch' ? 0.2 : 0.4 + 0.6 * Math.sin(t * 12)); });
      if (!R.rig || R.finished || S.end) { if (g.st !== 'perch') { g.st = 'perch'; gar.position.set(g.home.x, g.home.y, g.home.z); } return; }
      if (g.st === 'perch') { g.cd -= dt; gar.position.y = g.home.y + turb(t, GC.zc).y;
        var lead = false; if (window.Bots && R.botsInit) { var second = -1e9; localRacers(R).forEach(function (o) { if (!o.me) second = Math.max(second, o.rig.position().z); }); lead = me.z - second > 80; }
        var near = Math.abs(me.z - g.home.z) < 8 && onRoof(me) && Math.random() < 0.002;
        if (g.cd <= 0 && t > 0 && t > g.imm && (near || lead)) { g.st = 'swoop'; g.t = 0; g.from = gar.position.clone(); g.tg = { x: mc.x, y: mc.y, z: mc.z + 3 }; H.flash('LA GARGOUILLE PLONGE : ESQUIVE !'); H.sfx('riser'); if (lead) H.flash('LA GARGOUILLE VIENT POUR LE PREMIER !'); } return; }
      if (g.st === 'swoop') { var u = Math.min(1, g.t / 1.4), tg = g.tg; gar.position.set(g.from.x + (tg.x - g.from.x) * u, g.from.y + (tg.y + 1.2 - g.from.y) * u + Math.sin(u * Math.PI) * 4, g.from.z + (tg.z - g.from.z) * u); gar.lookAt(tg.x, gar.position.y, tg.z);
        if (u >= 1) { if (Math.hypot(mc.x - gar.position.x, mc.z - gar.position.z) < 1.6) { g.st = 'carry'; g.t = 0; g.c0 = { x: mc.x, y: mc.y, z: mc.z }; g.imm = t + 45; H.flash('ATTRAPÉ PAR LA GARGOUILLE !'); H.sfx('buzzer'); } else { g.st = 'back'; g.t = 0; g.from = gar.position.clone(); } } return; }
      if (g.st === 'carry') { var u2 = Math.min(1, g.t / 1.4), cx = g.c0.x + 4 * Math.sin(u2 * 3), cy = g.c0.y + 7 * Math.sin(u2 * Math.PI * 0.6), cz = g.c0.z - 8 * u2;
        gar.position.set(cx, cy + 1.6, cz); garArms.forEach(function (a) { a.rotation.x = 0.8; }); R.rig.respawn({ x: cx, y: cy - 0.2, z: cz }, Math.PI);
        if (u2 >= 1) { R.rig.applyHit(new C.Vec3(0, 6, -12), 1.6); g.st = 'back'; g.t = 0; g.from = gar.position.clone(); garArms.forEach(function (a) { a.rotation.x = 0; }); } return; }
      if (g.st === 'back') { var u3 = Math.min(1, g.t / 1.6); gar.position.set(g.from.x + (g.home.x - g.from.x) * u3, g.from.y + (g.home.y - g.from.y) * u3 + Math.sin(u3 * Math.PI) * 5, g.from.z + (g.home.z - g.from.z) * u3); if (u3 >= 1) { g.st = 'perch'; g.cd = 35; gar.rotation.set(0, Math.PI, 0); } }
    }

    // ---------------- the cab: the first to finish drives the train ----------------
    var other = null;
    function freeCars(push) { S.cars.forEach(function (c, i) { var b = c.m.body; b.type = C.Body.DYNAMIC; b.mass = 3000; b.updateMassProperties(); b.linearDamping = 0.05; b.angularDamping = 0.2;
      var p = push(c, i); b.velocity.set(p[0], p[1], p[2]); b.angularVelocity.set(p[3] || 0, p[4] || 0, p[5] || 0); b.wakeUp && b.wakeUp(); c.m.fn = function () { }; }); }
    function startEnd(kind, R, H) {
      if (S.end) return; S.end = kind; S.endT = 0;
      if (kind === 'derail') { H.sfx('boom'); H.shake(1); H.flash('DÉRAILLEMENT !!!');
        freeCars(function (c, i) { var s = i % 2 ? 1 : -1, n = CARS.length; return [s * (9 + rng() * 9), 7 + rng() * 7, 8 + (n - i) * 1.6, (rng() - 0.5) * 3, s * (0.5 + rng()), s * (1.6 + rng() * 1.6)]; });
        localRacers(R).forEach(function (o) { if (o.me) R.rig.applyHit(new C.Vec3((rng() - 0.5) * 14, 14, 10), 2.5); }); }
      if (kind === 'crash') { H.flash('UN TRAIN ARRIVE PAR DERRIÈRE !!!'); H.sfx('airhorn');
        other = k.kin([{ size: [CW, 4.4, 24], off: [0, 2.2, 0], color: 0x2a4a8a, tex: 'metal' }, { size: [CW - 0.6, 1.2, 0.1], off: [0, 3.2, 12.05], color: 0x9ad8f0, nobody: true }, { size: [0.6, 0.6, 0.1], off: [0, 1.4, 12.05], color: 0xfff6c0, emissive: 1, nobody: true }], [0, 0, -180]);
        other.z = -180; other.fn = function (tt, b, d) { other.z += 34 * (d || 1 / 60); b.position.set(0, 0, other.z); b.velocity.set(0, 0, 34); }; }
    }
    function endStep(R, dt, t, H) {
      S.endT += dt;
      if (S.end === 'crash' && other && !S.hit && other.z + 12 > CARS[0].z0 - 0.5) { S.hit = true; H.sfx('boom'); H.sfx('explosion'); H.shake(1.2); H.flash('CARAMBOLAGE !!!');
        freeCars(function (c, i) { var k2 = Math.max(0.15, 1 - i / CARS.length); return [(rng() - 0.5) * 14, 6 + rng() * 10 * k2, 34 * k2 + 6, (rng() - 0.5) * 4, (rng() - 0.5) * 2, (rng() - 0.5) * 4]; });
        localRacers(R).forEach(function (o) { if (o.me) R.rig.applyHit(new C.Vec3((rng() - 0.5) * 10, 12, 18), 2.5); }); }
      if (S.end === 'crash' && other && S.hit) { other.fn = function (tt, b, d) { other.z += 10 * (d || 1 / 60); b.position.set(0, 0, other.z); b.velocity.set(0, 0, 10); }; }
      if (R.lvlEndT0 == null && (S.end === 'derail' || S.hit)) R.lvlEndT0 = t; // the race ends ~14 s after the wreck
    }
    var drive = { send: 0, hold: 0 };
    // returns true when it takes the local input (the first finisher is in the cab)
    function cabInput(R, I, dt, H) {
      if (!R.finished || !R.firstMine || S.end) return false;
      if (!drive.hint) { drive.hint = true; H.flash('TU CONDUIS LE TRAIN : Z accélérer / S freiner'); }
      if (I.f > 0) S.vt = Math.min(80, S.vt + dt * 14); else if (I.f < 0) S.vt = Math.max(0, S.vt - dt * 18);
      drive.send -= dt; if (drive.send <= 0 && window.Net) { drive.send = 0.2; Net.send({ type: 'train', vt: S.vt }); }
      if (S.v > 58) { drive.hold += dt; if (drive.hold > 2) { startEnd('derail', R, H); if (window.Net) Net.send({ type: 'train', ev: 'derail' }); } } else if (S.v < 1 && S.vt === 0) { drive.hold += dt; if (drive.hold > 1.5) { startEnd('crash', R, H); if (window.Net) Net.send({ type: 'train', ev: 'crash' }); } } else drive.hold = 0;
      return true;
    }
    var inst = k.instance(spawn, fin, -50, {});
    inst.kit = k; inst.ownIntro = true; inst.funName = 'Le Train'; inst.noCollapse = true; inst.noMecha = true; inst.pickRespawn = 9; inst.trainState = S;
    inst.walkPts = CARS.map(function (c) { return { x: 0, z: c.zc, y: top(c), w: c.L, m: 'g' }; });
    // falling off: off the sides -> back to the checkpoint at once; in a gap -> as soon as you hit the ballast
    inst.killAt = function (x, zz) { if (S.end || !S.started) return -60; if (Math.abs(x) > (zz < CARS[0].z1 ? 5 : CW / 2 + 1.6)) return 1e4; return 0.8; };
    inst.onFrame = onFrame;
    inst.takeInput = function (R, I, dt, H) { return cabInput(R, I, dt, H); };
    inst.netMsg = function (R, m, H) { if (m.vt != null) S.vt = m.vt; if (m.ev) startEnd(m.ev, R, H); };
    inst.autoEnd = function (R, H) { if (!S.end) { startEnd('crash', R, H); if (window.Net) Net.send({ type: 'train', ev: 'crash' }); } };
    return inst;
  }

  window.Levels = window.Levels || [];
  window.Levels.push({ id: 'train', bpm: 124, name: 'Le Train', rname: 'Le Train', size: 'grande', classic: true,
    description: "Du dernier wagon jusqu'à la cabine de la loco, sur un train lancé à pleine vitesse : turbulences, lanceurs de tonneaux, éboulements, panneau de signalisation, wagon décroché, araignée géante et gargouille. Le premier arrivé conduit le train.",
    build: function (ctx) { return build(ctx); } });
})();
