// FUCKING COOL GAME — rhythm-mode courses ("Rush"): a real place every time. The track runs on terraformed ground
// (a heightfield that hugs the track, hills rising away, a painted landscape far off), and chains smoothly into
// wall-jump chasms, hop platforms over the void, sky sections and underground tunnels. No signs, no stops.
// Rush.build(ctx, id, bpm) -> level instance (same contract as flow.js courses). Loaded after flow.js.
(function () {
  'use strict';
  var LK = window.LevelKit, Kit = LK.Kit, Course = LK.Course;
  var W = 10;

  // ---------------- themes (one real environment per course) ----------------
  var TH = {
    parc: { name: 'Canyon Néon', floor: 0x6a6070, ftex: 'asphalt', neon: 0xff2bd6, neon2: 0x3fe0ff, wall: 0x4a2a2a, low: 0xd07a48, mid: 0xa8502e, high: 0x6a3024, peak: 0x8a4430, hill: 14, rough: 1.2, scatter: 'rock', water: null,
      env: { seed: 91, fogNear: 90, fogFar: 380, pano: { skyTop: 0x2a1850, skyMid: 0xa04a7a, horizon: 0xffa060, fog: 0xd08070, zenith: 0x180c38, ground: 0x7a3a28, sun: { color: 0xffd0a0, y: 290, r: 30, glow: 600 }, clouds: 14, cloudDark: 0x8a4a6a,
        layers: [{ type: 'hills', color: 0x8a3a3a, haze: 0.55, base: 0, h: 120 }, { type: 'hills', color: 0x6a2a2a, haze: 0.3, base: 4, h: 70 }] }, hemiSky: 0xffc8b0, hemiGround: 0x6a3020, hemiI: 0.8, sun: 0xffc090, sunI: 0.9, sunDir: [-0.6, 0.45, -0.5] } },
    chantier: { name: 'Forêt Boréale', floor: 0x70747c, ftex: 'asphalt', neon: 0x3fe0ff, neon2: 0x7dff6a, wall: 0x4a5048, low: 0x5a8a3a, mid: 0x3f6a32, high: 0x6a6a64, peak: 0xf2f4f6, hill: 22, rough: 1.4, scatter: 'pine', water: null,
      env: { seed: 92, fogNear: 80, fogFar: 360, pano: { skyTop: 0x4a80c8, skyMid: 0x9cc0e0, horizon: 0xdce8ec, fog: 0xc0d4dc, zenith: 0x2a60b0, ground: 0x3a5a30, sun: { color: 0xfff0d0, y: 330, r: 22, glow: 500 }, clouds: 24, cloudDark: 0xb0c0d0,
        layers: [{ type: 'hills', color: 0x7a8a98, haze: 0.6, base: 0, h: 160 }, { type: 'trees', color: 0x2f4a2c, haze: 0.3, base: 4, h: 80 }, { type: 'trees', color: 0x1f3a20, haze: 0.1, base: 14, h: 110, gap: 8 }] }, hemiSky: 0xdfe8f2, hemiGround: 0x3a5a30, hemiI: 0.85, sun: 0xfff1dc, sunI: 0.95, sunDir: [-0.45, 0.75, -0.55] } },
    docks: { name: 'Glacier', floor: 0x8098b0, ftex: 'concrete', neon: 0x9af6ff, neon2: 0xffffff, wall: 0x9ac8e0, low: 0xd4e4f0, mid: 0xa4c0da, high: 0x6c8cb0, peak: 0xffffff, hill: 20, rough: 1.3, scatter: 'ice', water: { y: -26, c: 0x5a8ab0 },
      env: { seed: 93, fogNear: 110, fogFar: 420, pano: { skyTop: 0x6a9ad8, skyMid: 0xb8d4ee, horizon: 0xf0f6fa, fog: 0xdce8f2, zenith: 0x3a70c0, ground: 0xdce8f0, sun: { color: 0xffffff, y: 300, r: 20, glow: 520 }, clouds: 18, cloudDark: 0xc8d8e8,
        layers: [{ type: 'hills', color: 0xc8d8e8, haze: 0.5, base: 0, h: 170 }, { type: 'hills', color: 0xa8c0d8, haze: 0.25, base: 6, h: 90 }] }, hemiSky: 0xeaf4ff, hemiGround: 0x8aa8c0, hemiI: 0.95, sun: 0xffffff, sunI: 0.85, sunDir: [-0.4, 0.7, -0.6] } },
    toits: { name: 'Volcan', floor: 0x4a4448, ftex: 'asphalt', neon: 0xff6a13, neon2: 0xffd23f, wall: 0x2a2224, low: 0x3a3034, mid: 0x2a2224, high: 0x1a1618, peak: 0x4a2a20, hill: 24, rough: 1.6, scatter: 'lava', water: { y: -24, c: 0xff5a10, lava: true },
      env: { seed: 94, fogNear: 60, fogFar: 300, pano: { skyTop: 0x1a0808, skyMid: 0x5a1a10, horizon: 0xc84a1a, fog: 0x5a2418, zenith: 0x0a0404, ground: 0x2a1a18, sun: { color: 0xff8040, y: 260, r: 34, glow: 700 }, clouds: 20, cloudDark: 0x3a1a1a,
        layers: [{ type: 'hills', color: 0x2a1414, haze: 0.4, base: 0, h: 190 }, { type: 'hills', color: 0x1a0c0c, haze: 0.2, base: 6, h: 90 }] }, hemiSky: 0xff9a70, hemiGround: 0x2a1010, hemiI: 0.7, ambient: 0x401010, ambientI: 0.3, sun: 0xff8a50, sunI: 0.8, sunDir: [-0.5, 0.5, -0.5] } },
    rue: { name: 'Nuit Synthwave', floor: 0x3a3050, ftex: 'asphalt', neon: 0xff2bd6, neon2: 0x3fe0ff, wall: 0x2a1a3a, low: 0x2a1a4a, mid: 0x3a1a5a, high: 0x1a1030, peak: 0x5a2a7a, hill: 16, rough: 1.0, scatter: 'palm', water: null,
      env: { seed: 95, fogNear: 70, fogFar: 330, pano: { skyTop: 0x0a0420, skyMid: 0x3a0a5a, horizon: 0xff4a9a, fog: 0x4a1a5a, zenith: 0x04020c, ground: 0x1a0a2a, sun: { color: 0xffa040, y: 240, r: 60, glow: 500 }, clouds: 6, cloudDark: 0x2a0a3a,
        layers: [{ type: 'hills', color: 0x2a0a4a, haze: 0.4, base: 0, h: 130 }, { type: 'city', color: 0x1a0830, haze: 0.2, base: 0, h: 90, windows: 0xff6ae0, lit: 0.4 }] }, hemiSky: 0xb070ff, hemiGround: 0x2a0a3a, hemiI: 0.75, ambient: 0x301050, ambientI: 0.35, sun: 0xff70c0, sunI: 0.6, sunDir: [-0.3, 0.5, -0.8] } },
    laverie: { name: 'Collines Vertes', floor: 0x787c88, ftex: 'asphalt', neon: 0x7dff6a, neon2: 0xffd23f, wall: 0x6a8a5a, low: 0x8ac85a, mid: 0x6aa84a, high: 0x4a8a3a, peak: 0x9a9a8a, hill: 12, rough: 0.8, scatter: 'tree', water: { y: -20, c: 0x4a9ab0 },
      env: { seed: 96, fogNear: 100, fogFar: 400, pano: { skyTop: 0x3a8ae8, skyMid: 0x8ac4f0, horizon: 0xe4f2f8, fog: 0xcce4ee, zenith: 0x2a6ad8, ground: 0x6aa84a, sun: { color: 0xfff6dc, y: 340, r: 22, glow: 520 }, clouds: 32, cloudDark: 0xd0dce8,
        layers: [{ type: 'hills', color: 0x7aa870, haze: 0.55, base: 0, h: 70 }, { type: 'trees', color: 0x4a7a3a, haze: 0.3, base: 4, h: 60 }] }, hemiSky: 0xe8f4ff, hemiGround: 0x5a8a3a, hemiI: 0.9, sun: 0xfff4dc, sunI: 1.0, sunDir: [-0.4, 0.8, -0.4] } },
    parking: { name: 'Dunes', floor: 0x887868, ftex: 'asphalt', neon: 0xff6a13, neon2: 0x3fe0ff, wall: 0xc8a070, low: 0xf0d098, mid: 0xe0b878, high: 0xc89858, peak: 0xf4dca8, hill: 10, rough: 0.6, scatter: 'cactus', water: null,
      env: { seed: 97, fogNear: 100, fogFar: 420, pano: { skyTop: 0x4a90d8, skyMid: 0x9ac8e8, horizon: 0xf4e4c8, fog: 0xead8b8, zenith: 0x2a70c8, ground: 0xe0c088, sun: { color: 0xffffff, y: 360, r: 26, glow: 640 }, clouds: 6, cloudDark: 0xe8e0d0,
        layers: [{ type: 'hills', color: 0xd8b880, haze: 0.5, base: 0, h: 60 }, { type: 'hills', color: 0xc8a068, haze: 0.25, base: 2, h: 40 }] }, hemiSky: 0xfff4e0, hemiGround: 0xc89858, hemiI: 0.95, sun: 0xfff2d8, sunI: 1.05, sunDir: [-0.3, 0.85, -0.4] } },
    plage: { name: 'Côte Tropicale', floor: 0x787c88, ftex: 'asphalt', neon: 0xff2bd6, neon2: 0x3fe0ff, wall: 0xe8d0a0, low: 0xf0dca8, mid: 0x6ab84a, high: 0x3a8a3a, peak: 0x5a7a4a, hill: 14, rough: 1.0, scatter: 'palm', water: { y: -3.5, c: 0x2ab0c8 },
      env: { seed: 98, fogNear: 100, fogFar: 400, pano: { skyTop: 0x2a90e8, skyMid: 0x8ad0f0, horizon: 0xf0f8f4, fog: 0xc8e8ee, zenith: 0x1a70d8, ground: 0x2ab0c8, sun: { color: 0xfffae0, y: 330, r: 24, glow: 600 }, clouds: 22, cloudDark: 0xdce8f0,
        layers: [{ type: 'hills', color: 0x5a9a6a, haze: 0.5, base: 0, h: 60 }] }, hemiSky: 0xeaf8ff, hemiGround: 0x6ab84a, hemiI: 0.95, sun: 0xfff6e0, sunI: 1.0, sunDir: [-0.4, 0.8, -0.5] } }
  };
  // recipes: r run, t turn(deg,R), s slope(len,dy), w wall-jump chasm(len), h hops(n), k sky section, u underground tunnel, p boost pad run
  var REC = {
    parc: [['p', 28], ['z'], ['r', 12], ['o'], ['t', 40, 60], ['q', 3], ['c', 7], ['r', 12], ['m', 4], ['t', -50, 55], ['k'], ['w', 10], ['p', 26]],
    chantier: [['p', 28], ['b', 3], ['r', 12], ['f', 12], ['t', -45, 60], ['q', 2], ['u', 50], ['r', 12], ['y', 6], ['t', 50, 55], ['h', 6], ['p', 26]],
    docks: [['p', 30], ['i'], ['m', 5], ['t', 55, 65], ['k'], ['r', 12], ['f', 14], ['t', -40, 60], ['b', 2], ['w', 9], ['p', 26]],
    toits: [['p', 28], ['y', 7], ['r', 12], ['j', 4], ['t', -40, 55], ['o'], ['u', 40], ['r', 12], ['n'], ['c', 6], ['p', 26]],
    rue: [['p', 30], ['n'], ['r', 12], ['q', 3], ['t', 45, 60], ['u', 46], ['m', 4], ['r', 12], ['z'], ['t', -50, 60], ['k'], ['p', 28]],
    laverie: [['p', 28], ['v', 2], ['j', 4], ['t', 40, 65], ['f', 12], ['r', 12], ['o'], ['t', -45, 60], ['b', 2], ['h', 5], ['p', 28]],
    parking: [['p', 30], ['x', 2], ['o'], ['t', -55, 60], ['y', 6], ['r', 12], ['n'], ['t', 45, 60], ['q', 3], ['u', 44], ['p', 26]],
    plage: [['p', 28], ['m', 5], ['t', 35, 70], ['h', 5], ['r', 12], ['n'], ['x', 2], ['t', -45, 60], ['j', 4], ['f', 12], ['p', 26]]
  };


  function smooth(u) { return u * u * (3 - 2 * u); }
  function hash(x, z) { var s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
  function vnoise(x, z) { var xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = smooth(xf), v = smooth(zf);
    var a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  function fbm(x, z) { return vnoise(x, z) * 0.55 + vnoise(x * 2.1, z * 2.1) * 0.28 + vnoise(x * 4.3, z * 4.3) * 0.17; }
  function mix(a, b, t) { var ca = new THREE.Color(a), cb = new THREE.Color(b); return ca.lerp(cb, Math.max(0, Math.min(1, t))); }

  function build(ctx, id, bpm) {
    var th = TH[id] || TH.parc, rec = REC[id] || REC.parc;
    var k = new Kit(ctx, { bpm: bpm, length: 400 }), T = ctx.THREE;
    k.env(th.env);
    var c = new Course(k, { floor: { tex: th.ftex, tint: th.floor }, base: { tex: 'concrete', tint: th.wall, bottom: -6 }, fence: 'jersey', truss: th.neon, killY: -30 });
    c.x = 0; c.top = 0; c.startPen({ tex: th.ftex, tint: th.floor, wallTex: 'concrete', wallTint: th.wall });
    var P = { x: 0, z: c.z, yaw: 0, y: 0, d: 0 }, pts = [], assists = [], minY = 0, glowEdges = [];
    for (var pz = -16; pz < c.z; pz += 2) pts.push({ x: 0, z: pz, y: 0, m: 'g', w: 20 });
    function frame() { k.setXf(P.x, P.z, P.yaw); }
    function adv(len) { P.x += Math.sin(P.yaw) * len; P.z += Math.cos(P.yaw) * len; P.d += len; }
    function sample(len, m, y0, y1, extra) { // centerline samples (world) along the current frame
      for (var s = 0; s <= len; s += 2) { var u = len ? s / len : 0, wp = k.tp(0, s); var o = { x: wp[0], z: wp[1], y: y0 + (y1 - y0) * (m === 'slope' ? smooth(u) : u), m: m === 'slope' ? 'g' : m, w: W }; if (extra) for (var e in extra) o[e] = extra[e]; pts.push(o); }
    }
    function wp(y, w) { var p = k.tp(0, 0); k.route.push({ x: p[0], y: y + 2, z: p[1], w: w || W, h: 4, d: w || W, yaw: P.yaw, wp: true }); }
    function edges(z0, z1, y, w) { // neon strips along both edges (flash on the beat)
      w = w || W; var L = z1 - z0;
      k.beatLights('edge', [{ s: [0.18, 0.1, L], p: [-w / 2 + 0.09, y + 0.05, (z0 + z1) / 2] }, { s: [0.18, 0.1, L], p: [w / 2 - 0.09, y + 0.05, (z0 + z1) / 2] }], th.neon, 1, 0);
    }
    function rails(z0, z1, y, w, h) { w = w || W; var L = z1 - z0; [-1, 1].forEach(function (s) { k.solid([0.4, h || 2.4, L], [s * (w / 2 + 0.2), y + (h || 2.4) / 2, (z0 + z1) / 2], 0, { invisible: true }); }); }
    function floor(z0, z1, y, w, tint) { k.solid([w || W, 1.2, z1 - z0], [0, y - 0.6, (z0 + z1) / 2], tint != null ? tint : th.floor, { tex: th.ftex }); k.footprint.push(k.tBox({ x: 0, z: (z0 + z1) / 2, w: w || W, d: z1 - z0 })); }
    function lane(z0, z1, y) { k.deco([0.25, 0.02, (z1 - z0) * 0.98], [0, y + 0.012, (z0 + z1) / 2], th.neon2, { kind: 'lit' }); }

    var OPS = {
      r: function (len, o) {
        o = o || {}; frame(); wp(P.y);
        floor(0, len, P.y); edges(0, len, P.y); rails(0, len, P.y);
        for (var z = 2; z < len; z += 6) k.deco([0.18, 0.02, 2.4], [0, P.y + 0.012, z], 0xf2f2ea, { kind: 'flat' });
        if (o.pad) k.boostPad(0, len * 0.4, P.y, 4, 3.2, 11);
        if (len >= 14 && k.rng() < 0.5) { var gs = k.rng() < 0.5 ? -1 : 1; k.slowZone(gs * W / 4, len * 0.75, P.y, W / 2, 3.5); }
        if (o.arch !== false && len >= 16) arch(len / 2, P.y);
        sample(len, 'g', P.y, P.y); adv(len);
      },
      p: function (len) { OPS.r(len, { pad: true }); },
      t: function (deg, R) {
        var n = Math.max(4, Math.ceil(Math.abs(deg) / 8)), d = deg * Math.PI / 180 / n, ad = Math.abs(d), L = R * ad;
        frame(); wp(P.y);
        for (var i = 0; i < n; i++) {
          P.yaw += d / 2; frame();
          var len = L + W * ad + 0.3;
          k.solid([W, 1.2, len], [0, P.y - 0.6, L / 2], th.floor, { tex: th.ftex }); k.footprint.push(k.tBox({ x: 0, z: L / 2, w: W, d: len }));
          edges(L / 2 - len / 2, L / 2 + len / 2, P.y); rails(L / 2 - len / 2, L / 2 + len / 2, P.y);
          sample(L, 'g', P.y, P.y); if (i === (n >> 1)) wp(P.y);
          adv(L); P.yaw += d / 2;
        }
      },
      s: function (len, dy, m, nowp, mat) { // eased slope made of short ramps
        var n = 6, y0 = P.y; frame(); if (!nowp) wp(P.y);
        for (var i = 0; i < n; i++) {
          var za = len * i / n, zb = len * (i + 1) / n, ya = y0 + dy * smooth(i / n), yb = y0 + dy * smooth((i + 1) / n);
          k.ramp(0, za - 0.05, ya, zb + 0.05, yb, W, mat ? 0xcfefff : th.floor, { tex: mat ? null : th.ftex, th: 1.2, mat: mat });
          rails(za, zb, Math.min(ya, yb), W, 2.4 + Math.abs(yb - ya));
          k.beatLights('edge', [{ s: [0.18, 0.1, zb - za], p: [-W / 2 + 0.09, (ya + yb) / 2 + 0.05, (za + zb) / 2], r: [-Math.atan2(yb - ya, zb - za), 0, 0] }, { s: [0.18, 0.1, zb - za], p: [W / 2 - 0.09, (ya + yb) / 2 + 0.05, (za + zb) / 2], r: [-Math.atan2(yb - ya, zb - za), 0, 0] }], th.neon, 1, 0);
        }
        sample(len, m || 'slope', y0, y0 + dy, m ? { ref: Math.max(y0, y0 + dy) } : null); adv(len); P.y = y0 + dy;
      },
      // wall-jump chasm: funnel into a narrow corridor, the floor drops away, jump from wall to wall
      w: function (len) {
        var cw = 3.6, y = P.y, H = 8;
        frame(); k.checkpoint(0, 1, y, W);
        floor(0, 8, y); edges(0, 8, y); sample(8, 'g', y, y);
        [-1, 1].forEach(function (s) { // funnel
          var a = Math.atan2((W - cw) / 2, 6), L = Math.hypot((W - cw) / 2, 6), cx = s * (cw / 2 + (W - cw) / 4 + 0.4), cz = 5;
          k.solid([0.8, H, L], [cx, y + H / 2 - 1, cz], th.wall, { rot: [0, -s * a, 0], tex: 'concrete' });
        });
        k.boostPad(0, 6.5, y, 3, 2.2, 6);
        adv(8); frame(); wp(y + 1, cw);
        [-1, 1].forEach(function (s) {
          k.solid([0.8, H + 6, len + 2], [s * (cw / 2 + 0.4), y + H / 2 - 3, len / 2], th.wall, { tex: 'concrete' });
          for (var z = 1; z < len; z += 2.2) k.beatLights('wj', [{ s: [0.06, H - 2, 0.25], p: [s * (cw / 2 + 0.02), y + H / 2 - 0.5, z] }], s < 0 ? th.neon : th.neon2, 2, z % 4.4 < 2.2 ? 0 : 1);
        });
        var bx = k.tBox({ x: 0, z: len / 2, w: cw, d: len }); assists.push({ x0: bx.x - bx.w / 2 - 1, x1: bx.x + bx.w / 2 + 1, z0: bx.z - bx.d / 2 - 1, z1: bx.z + bx.d / 2 + 1, y0: y - 6, y1: y + 9, dx: Math.sin(P.yaw), dz: Math.cos(P.yaw) });
        sample(len, 'void', y, y); adv(len); minY = Math.min(minY, y);
        frame(); wp(y); floor(0, 10, y); edges(0, 10, y); rails(0, 10, y); sample(10, 'g', y, y); adv(10);
      },
      // hop platforms over the void, close enough to chain quick hops
      h: function (n) {
        var y = P.y; frame(); k.checkpoint(0, 1, y, W); floor(0, 6, y); edges(0, 6, y); rails(0, 6, y); sample(6, 'g', y, y); adv(6);
        var lx = 0, ly = y, z = 2.4;
        frame();
        for (var i = 0; i < n; i++) {
          lx = (i % 2 ? 1 : -1) * (0.8 + k.rng() * 1.2); ly = y + (k.rng() - 0.35) * 1.0;
          k.solid([2.8, 0.8, 2.8], [lx, ly - 0.4, z + 1.4], th.floor, { tex: th.ftex });
          k.beatLights('hop', [{ s: [2.9, 0.12, 0.12], p: [lx, ly + 0.02, z + 0.02] }, { s: [2.9, 0.12, 0.12], p: [lx, ly + 0.02, z + 2.78] }, { s: [0.12, 0.12, 2.9], p: [lx - 1.42, ly + 0.02, z + 1.4] }, { s: [0.12, 0.12, 2.9], p: [lx + 1.42, ly + 0.02, z + 1.4] }], i % 2 ? th.neon : th.neon2, 1, i % 2);
          var pw = k.tp(lx, z + 1.4); k.route.push({ x: pw[0], y: ly + 2, z: pw[1], w: 3, h: 4, d: 3, yaw: P.yaw, wp: true });
          z += 2.8 + 2.2;
        }
        sample(z, 'void', y, y); adv(z); minY = Math.min(minY, y - 1);
        frame(); wp(y); floor(0, 8, y); edges(0, 8, y); rails(0, 8, y); sample(8, 'g', y, y); adv(8);
      },
      // sky: climb high above the land, run on floating slabs among the clouds, then dive back down
      k: function () {
        var y0 = P.y; frame(); k.checkpoint(0, 1, y0, W);
        OPS.s(46, 16, 'air', true);
        var y = P.y; frame(); wp(y);
        var segs = [[18, 0], [3.2, -1], [10, 0.2], [3.2, -1], [16, 0]], z = 0;
        segs.forEach(function (s, i) {
          if (s[1] < 0) { z += s[0]; return; }
          var lx = (i % 4 === 2 ? 1.5 : 0), w = i % 4 === 2 ? 6 : W;
          k.solid([w, 0.8, s[0]], [lx, y - 0.4, z + s[0] / 2], th.floor, { tex: th.ftex });
          k.beatLights('sky', [{ s: [0.18, 0.1, s[0]], p: [lx - w / 2 + 0.09, y + 0.05, z + s[0] / 2] }, { s: [0.18, 0.1, s[0]], p: [lx + w / 2 - 0.09, y + 0.05, z + s[0] / 2] }], th.neon2, 1, 0);
          var pw = k.tp(lx, z + s[0] / 2); k.route.push({ x: pw[0], y: y + 2, z: pw[1], w: w, h: 4, d: w, yaw: P.yaw, wp: true });
          z += s[0];
        });
        k.boostPad(0, 9, y, 4, 3, 11);
        // clouds drifting around (no collision)
        var blob = k.geo('rblob', function () { return new T.IcosahedronGeometry(1, 1); });
        for (var ci = 0; ci < 14; ci++) { var cx = (k.rng() < 0.5 ? -1 : 1) * (7 + k.rng() * 18), cz = k.rng() * z, cy = y - 6 + k.rng() * 10, cs = 2 + k.rng() * 3;
          for (var q = 0; q < 4; q++) k.addGeo('far|', blob, [cx + (k.rng() - 0.5) * cs * 2, cy + (k.rng() - 0.5) * cs * 0.5, cz + (k.rng() - 0.5) * cs], null, [cs, cs * 0.6, cs], 0xffffff); }
        sample(z, 'air', y, y, { ref: y0 }); adv(z);
        OPS.s(40, -16, 'air');
      },
      // underground: dive into the hill, neon-ringed tunnel, back out
      u: function (len) {
        var y0 = P.y; frame(); k.checkpoint(0, 1, y0, W);
        var yi = y0 - 7, Hc = 5.2;
        OPS.s(26, -7, 'cut', true);
        frame(); wp(yi);
        floor(0, len, yi, W, th.floor); lane(0, len, yi);
        [-1, 1].forEach(function (s) { k.solid([1, Hc + 1.2, len + 2], [s * (W / 2 + 0.5), yi + Hc / 2, len / 2], th.wall, { tex: 'concrete' }); });
        k.solid([W + 2, 1, len + 2], [0, yi + Hc + 0.5, len / 2], th.wall, { tex: 'concrete' });
        for (var z = 3; z < len; z += 5) k.beatLights('ring', [{ s: [0.25, Hc - 0.4, 0.25], p: [-W / 2 + 0.05, yi + Hc / 2, z] }, { s: [0.25, Hc - 0.4, 0.25], p: [W / 2 - 0.05, yi + Hc / 2, z] }, { s: [W, 0.25, 0.25], p: [0, yi + Hc - 0.1, z] }], ((z / 5) | 0) % 2 ? th.neon : th.neon2, 2, ((z / 5) | 0) % 2);
        k.boostPad(0, len * 0.5, yi, 4, 3.2, 11);
        // portals
        [0, len].forEach(function (pz) { k.deco([W + 3, 1.2, 1.2], [0, yi + Hc + 0.6, pz], 0x222228, { tex: 'metal' }); k.beatLights('portal', [{ s: [W + 1, 0.2, 0.2], p: [0, yi + Hc + 0.05, pz - 0.62] }], th.neon, 1, 0); });
        sample(len, 'tun', yi, yi, { ref: y0 }); adv(len); P.y = yi; minY = Math.min(minY, yi);
        OPS.s(26, 7, 'cut');
      }
    };
    function startPad(y) { frame(); k.checkpoint(0, 1, y, W); floor(0, 6, y); edges(0, 6, y); rails(0, 6, y); sample(6, 'g', y, y); adv(6); }
    function endPad(y, n) { frame(); wp(y); floor(0, n || 8, y); edges(0, n || 8, y); rails(0, n || 8, y); sample(n || 8, 'g', y, y); adv(n || 8); }
    function plat(lx, lz, y, w, d, col, nm) { // floating slab + neon outline + bot waypoint (local)
      k.solid([w, 0.8, d], [lx, y - 0.4, lz], th.floor, { tex: th.ftex });
      k.beatLights(nm || 'pl', [{ s: [w + 0.1, 0.12, 0.12], p: [lx, y + 0.02, lz - d / 2] }, { s: [w + 0.1, 0.12, 0.12], p: [lx, y + 0.02, lz + d / 2] }, { s: [0.12, 0.12, d + 0.1], p: [lx - w / 2, y + 0.02, lz] }, { s: [0.12, 0.12, d + 0.1], p: [lx + w / 2, y + 0.02, lz] }], col || th.neon, 1, 0);
      var pw = k.tp(lx, lz); k.route.push({ x: pw[0], y: y + 2, z: pw[1], w: Math.min(w, d), h: 4, d: Math.min(w, d), yaw: P.yaw, wp: true });
    }
    // per-map signature obstacles
    Object.assign(OPS, {
      // b: narrow beams (logs / ice bridges / neon rails) zigzagging between small islands
      b: function (n) {
        var y = P.y; startPad(y); frame();
        var z = 1.6, lx = 0;
        for (var i = 0; i < n; i++) {
          var nx = (i % 2 ? -1 : 1) * 1.8, L = 9, a = Math.atan2(nx - lx, L), bl = Math.hypot(nx - lx, L);
          var mw = k.tp((lx + nx) / 2, z + L / 2); k.route.push({ x: mw[0], y: y + 2, z: mw[1], w: 2.4, h: 4, d: 2.4, yaw: P.yaw + a, wp: true });
          k.solid([2.5, 0.7, bl + 0.6], [(lx + nx) / 2, y - 0.35, z + L / 2], th.scatter === 'ice' ? 0xbfe8ff : th.scatter === 'pine' || th.scatter === 'tree' ? 0x7a5a3a : th.floor, { rot: [0, a, 0], tex: th.scatter === 'ice' ? null : 'planks', mat: th.scatter === 'ice' ? 'ice' : null });
          k.beatLights('beam', [{ s: [0.08, 0.08, bl], p: [(lx + nx) / 2, y + 0.04, z + L / 2], r: [0, a, 0] }], th.neon2, 1, i % 2);
          z += L; plat(nx, z + 1.5, y, 3.4, 3, th.neon, 'isl'); z += 3; lx = nx;
        }
        var b2 = Math.hypot(lx, 6); k.solid([2.5, 0.7, b2 + 0.6], [lx / 2, y - 0.35, z + 3], th.floor, { rot: [0, Math.atan2(-lx, 6), 0], tex: 'planks' });
        z += 6; sample(z, 'void', y, y); adv(z); minY = Math.min(minY, y); endPad(y);
      },
      // j: bounce pads over the void (mushrooms / hay / neon springs)
      j: function (n) {
        var y = P.y; startPad(y); frame(); var z = 0;
        for (var i = 0; i < n; i++) {
          z += 5; var lx = (i % 2 ? 1 : -1) * 1.0;
          plat(lx, z + 1.6, y, 3.4, 3.2, th.neon2, 'bnc');
          k.solid([2.6, 0.25, 2.6], [lx, y + 0.12, z + 1.6], th.neon, { mat: 'bouncy', tex: 'stripes' });
          k.boostPad(lx, z + 1.6, y + 0.25, 2.6, 2.6, 3, { vy: 11, color: th.neon });
          z += 3.2;
        }
        z += 5; sample(z, 'void', y, y); adv(z); minY = Math.min(minY, y); endPad(y, 10);
      },
      // z: staggered walls (zig-zag wall jumps) over a chasm
      z: function () {
        var y = P.y, H = 8; startPad(y); frame();
        k.boostPad(0, 2, y, 3, 2.2, 7); floor(0, 4, y); sample(4, 'g', y, y); adv(4); frame();
        var segs = [[-1, 0, 6], [1, 3.5, 9.5], [-1, 7, 13], [1, 10.5, 16]], L = 16.5;
        segs.forEach(function (g, i) { k.solid([0.8, H + 6, g[2] - g[1]], [g[0] * 2.1, y + H / 2 - 3, (g[1] + g[2]) / 2], th.wall, { tex: 'concrete' });
          k.beatLights('zz', [{ s: [0.06, H - 2, g[2] - g[1] - 0.4], p: [g[0] * 1.68, y + H / 2 - 0.5, (g[1] + g[2]) / 2] }], i % 2 ? th.neon : th.neon2, 1, i % 2); });
        var bx = k.tBox({ x: 0, z: L / 2, w: 4.2, d: L }); assists.push({ x0: bx.x - bx.w / 2 - 1, x1: bx.x + bx.w / 2 + 1, z0: bx.z - bx.d / 2 - 1, z1: bx.z + bx.d / 2 + 1, y0: y - 6, y1: y + 9, dx: Math.sin(P.yaw), dz: Math.cos(P.yaw) });
        wp(y + 1, 3.6); sample(L, 'void', y, y); adv(L); minY = Math.min(minY, y); endPad(y, 10);
      },
      // c: columns rising out of the abyss / lava like stairs, up then down
      c: function (n) {
        var y = P.y; startPad(y); frame(); var z = 0, h = y;
        for (var i = 0; i < n; i++) {
          z += 1.8; h = y + (i < n / 2 ? i : n - 1 - i) * 0.6 + 0.3; var lx = Math.sin(i * 1.7) * 1.0;
          k.solid([3.2, 40, 3.2], [lx, h - 20, z + 1.6], th.wall, { tex: 'concrete' });
          k.beatLights('col', [{ s: [3.3, 0.14, 3.3], p: [lx, h - 0.05, z + 1.6] }], i % 2 ? th.neon : th.neon2, 1, i % 2);
          var pw = k.tp(lx, z + 1.6); k.route.push({ x: pw[0], y: h + 2, z: pw[1], w: 3.2, h: 4, d: 3.2, yaw: P.yaw, wp: true });
          z += 3.2;
        }
        z += 1.8; sample(z, 'void', y, y); adv(z); minY = Math.min(minY, y); endPad(y, 10);
      },
      // x: kicker ramps launching over gaps
      x: function (n) {
        for (var i = 0; i < n; i++) {
          var y = P.y; frame(); if (i === 0) k.checkpoint(0, 1, y, W); wp(y);
          floor(0, 10, y); edges(0, 10, y); rails(0, 10, y); k.boostPad(0, 4, y, 4, 2.4, 9);
          k.ramp(0, 6, y, 10, y + 1.8, W - 2, th.neon2, { tex: 'stripes', th: 1.2 });
          sample(10, 'g', y, y); adv(10); frame(); sample(8, 'void', y, y); adv(8); minY = Math.min(minY, y);
          frame(); wp(y - 1); floor(0, 12, y - 1); edges(0, 12, y - 1); rails(0, 12, y - 1); sample(12, 'g', y - 1, y - 1); adv(12); P.y = y - 1;
        }
      },
      // v: rolling bumps (hills to surf)
      v: function (n) { for (var i = 0; i < n; i++) { OPS.s(12, 2.2); OPS.s(12, -2.2); } },
      // i: icy downhill slide with pillars to dodge
      i: function () {
        var y = P.y; frame(); k.checkpoint(0, 1, y, W);
        OPS.s(34, -7, null, true, 'ice'); var y2 = P.y; frame(); wp(y2);
        k.solid([W, 1.2, 30], [0, y2 - 0.6, 15], 0xcfefff, { mat: 'ice' }); edges(0, 30, y2); rails(0, 30, y2);
        for (var q = 0; q < 7; q++) k.solid([1, 2.6, 1], [(k.rng() - 0.5) * (W - 2.5), y2 + 1.3, 4 + q * 3.6], 0x9ad8f0);
        sample(30, 'g', y2, y2); adv(30);
      }
    });
    // dynamic pieces: everything moves
    var C = k.C;
    function kplat(lx, lz, y, w, d, col, fn) { var m = k.kin([{ size: [w, 0.8, d], color: th.floor, tex: th.ftex }, { size: [w + 0.1, 0.14, 0.14], off: [0, 0.42, -d / 2], color: col || th.neon, emissive: 0.8 }, { size: [w + 0.1, 0.14, 0.14], off: [0, 0.42, d / 2], color: col || th.neon, emissive: 0.8 }], [lx, y - 0.4, lz]); m.body._ride = true; m.fn = LK.fPath(C, fn); return m; }
    function pwp(lx, lz, y, w) { var pw = k.tp(lx, lz); k.route.push({ x: pw[0], y: y + 2, z: pw[1], w: w || 3, h: 4, d: w || 3, yaw: P.yaw, wp: true }); }
    Object.assign(OPS, {
      // m: platforms sliding side to side over the void (floes / rafts / hover pads)
      m: function (n) {
        var y = P.y; startPad(y); frame(); var z = 0;
        for (var i = 0; i < n; i++) { z += 2.2; var zc = z + 1.8, ph = i * 1.9, sp = 1.5 + (i % 3) * 0.35;
          kplat(0, zc, y, 3.6, 3.6, i % 2 ? th.neon : th.neon2, (function (zc, ph, sp) { return function (t) { return [Math.sin(t * sp + ph) * 2.6, y - 0.4, zc, 0, 0, 0]; }; })(zc, ph, sp));
          pwp(0, zc, y); z += 3.6; }
        z += 2.2; sample(z, 'void', y, y); adv(z); minY = Math.min(minY, y); endPad(y);
      },
      // f: crumbling bridge: the tiles drop in a wave that chases you, keep running
      f: function (n) {
        var y = P.y; startPad(y); frame(); var td = 2.4, Pd = k.bt(8);
        for (var i = 0; i < n; i++) { var zc = i * td + td / 2;
          kplat(0, zc, y, W - 1, td - 0.15, i % 2 ? th.neon : th.neon2, (function (zc, i) { return function (t) { var u = ((t / Pd) % 1 + 1) % 1, a = 0.08 + i / n * 0.55, dn = u > a && u < a + 0.3 ? Math.min(1, (u - a) / 0.05) * Math.min(1, (a + 0.3 - u) / 0.05) : 0; return [0, y - 0.4 - dn * 9, zc, dn * 0.3, 0, 0]; }; })(zc, i));
          if (i % 3 === 1) pwp(0, zc, y, 4); }
        var z = n * td; rails(0, z, y); sample(z, 'void', y, y); adv(z); minY = Math.min(minY, y); endPad(y);
      },
      // q: low spinning bars to hop while sprinting
      q: function (n) {
        var y = P.y, len = n * 11 + 6; frame(); k.checkpoint(0, 1, y, W); wp(y);
        floor(0, len, y); edges(0, len, y); rails(0, len, y);
        for (var i = 0; i < n; i++) { var zc = 6 + i * 11, b = [0, y + 0.45, zc];
          var m = k.kin([{ size: [W - 0.8, 0.5, 0.5], color: i % 2 ? th.neon : th.neon2, emissive: 0.6 }, { cyl: true, r: 0.5, len: 1.0, seg: 12, rot: [Math.PI / 2, 0, 0], off: [0, -0.2, 0], color: 0x22222a, nobody: true }], b);
          m.fn = LK.fSpin(C, b, [0, 1, 0], (i % 2 ? -1 : 1) * 2.2, i * 0.7); }
        sample(len, 'g', y, y); adv(len);
      },
      // y: pumping pillars: run across column tops that breathe up and down
      y: function (n) {
        var y = P.y; startPad(y); frame(); var z = 0;
        for (var i = 0; i < n; i++) { z += 1.6; var zc = z + 1.7, lx = Math.sin(i * 1.3) * 1.2, ph = i * 0.9;
          var m = k.kin([{ size: [3.4, 30, 3.4], color: th.wall, tex: 'concrete' }, { size: [3.5, 0.16, 3.5], off: [0, 15.02, 0], color: i % 2 ? th.neon : th.neon2, emissive: 0.8, nobody: true }], [lx, y - 15, zc]);
          m.body._ride = true; m.fn = LK.fPath(C, (function (lx, zc, ph) { return function (t) { return [lx, y - 15 + 0.2 + Math.sin(t * 2.2 + ph) * 0.9, zc, 0, 0, 0]; }; })(lx, zc, ph));
          pwp(lx, zc, y + 0.2); z += 3.4; }
        z += 1.6; sample(z, 'void', y, y); adv(z); minY = Math.min(minY, y); endPad(y, 10);
      },
      // n: the cannon: a huge launch over a canyon to a landing ramp
      n: function () {
        var y = P.y, gap = 16; frame(); k.checkpoint(0, 1, y, W); wp(y);
        floor(0, 14, y); edges(0, 14, y); rails(0, 14, y); k.boostPad(0, 5, y, 4, 3, 12);
        k.boostPad(0, 11.5, y, W - 2, 2.6, 15, { vy: 13, color: th.neon }); k.deco([W - 1, 0.3, 1.4], [0, y + 0.15, 13.2], th.neon, { kind: 'lit' });
        [-1, 1].forEach(function (sd) { k.deco([0.6, 3.5, 0.6], [sd * (W / 2 + 0.5), y + 1.75, 13], 0x1a1a22, { tex: 'metal' }); });
        var pw = k.tp(0, 14); k.route.push({ x: pw[0], y: y + 2, z: pw[1], w: W, h: 4, d: W, yaw: P.yaw, wp: true, jump: gap });
        sample(14, 'g', y, y); adv(14); frame(); sample(gap, 'void', y, y); adv(gap); minY = Math.min(minY, y);
        frame(); var y2 = y + 1; wp(y2); floor(0, 14, y2, W + 4); edges(0, 14, y2, W + 4); rails(0, 14, y2, W + 4); k.boostPad(0, 7, y2, 4, 3, 12); sample(14, 'g', y2, y2); adv(14); P.y = y2;
      },
      // o: boulders rolling down a slope at you, dodge between them
      o: function () {
        var y0 = P.y, len = 44, dy = 6, Pd = k.bt(6); frame(); k.checkpoint(0, 1, y0, W);
        var A = k.tp(0, 0), yaw = P.yaw, x0 = P.x, z0 = P.z;
        OPS.s(len, dy, null, true);
        var sx = Math.sin(yaw), cx = Math.cos(yaw);
        k.setXf(x0, z0, yaw);
        [-1, 0, 1, 0].forEach(function (ln, i) {
          var m = k.kin([{ sph: true, r: 1.1, color: i % 2 ? th.neon : th.neon2, tex: 'stripes' }], [ln * W / 3, y0 - 3, len]);
          m.fn = LK.fPath(C, (function (lx, ph) { return function (t) { var u = ((t / Pd + ph) % 1 + 1) % 1, z = len - u * (len + 6), uu = Math.max(0, Math.min(1, z / len)), yy = z < -2 ? y0 - 3 : y0 + dy * smooth(uu) + 1.1; return [lx, yy, z, -z / 1.1, 0, 0]; }; })(ln * W / 3, i / 4));
        });
      }
    });
    function arch(z, y) { // neon speed arch
      var H = 5.6;
      [-1, 1].forEach(function (s) { k.deco([0.45, H, 0.45], [s * (W / 2 + 0.6), y + H / 2, z], 0x1a1a22, { tex: 'metal' }); });
      k.deco([W + 1.8, 0.45, 0.45], [0, y + H, z], 0x1a1a22, { tex: 'metal' });
      k.beatLights('arch', [{ s: [W + 1.2, 0.16, 0.5], p: [0, y + H - 0.28, z] }], th.neon, 1, 0);
    }
    // the course
    k.boostPad(0, 4, 0, 4, 3, 10);
    rec.forEach(function (r) { OPS[r[0]](r[1], r[2]); });
    // finish
    frame(); var ft = P.y; floor(0, 20, ft); edges(0, 20, ft); rails(0, 20, ft); sample(20, 'g', ft, ft);
    k.solid([W, 1.4, 0.4], [0, ft + 0.7, 20.2], th.wall, { tex: 'concrete' });
    k.gantry(0, 12, ft, W - 2, true, th.neon);
    var fin = k.tBox({ x: 0, y: ft + 2.5, z: 12.6, w: W, h: 5, d: 2 }); fin.yaw = P.yaw;
    adv(20);
    k.length = P.d;

    terrain(k, th, pts);
    if (th.water) { var wm = k.water(th.water.y, th.water.c); if (th.water.lava && wm && wm.material) { wm.material.emissive && wm.material.emissive.setHex(0xff3a00); } }
    var killY = minY - 9;
    var inst = k.instance(c.spawn, fin, killY, { startGate: c.startGate, puzzleArea: c.puzzleArea });
    inst.kit = k; inst.beatDeco = k.beatDeco || []; inst.botAssist = assists;
    return inst;
  }

  // ---------------- terrain: a heightfield shaped around the track ----------------
  function terrain(k, th, pts) {
    var T = k.T, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    pts.forEach(function (p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); });
    var M = 170; x0 -= M; x1 += M; z0 -= M; z1 += M;
    var cell = 3, nx = Math.ceil((x1 - x0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1;
    // coarse bucket grid for nearest-sample lookups
    var B = 24, bk = {};
    pts.forEach(function (p, i) { var key = Math.floor(p.x / B) + ',' + Math.floor(p.z / B); (bk[key] || (bk[key] = [])).push(i); });
    function nearest(x, z) {
      var bx = Math.floor(x / B), bz = Math.floor(z / B), best = -1, bd = 1e18;
      for (var r = 0; r <= 3 && (best < 0 || r <= 1); r++) {
        for (var i = -r; i <= r; i++) for (var j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; var l = bk[(bx + i) + ',' + (bz + j)]; if (!l) continue;
          for (var q = 0; q < l.length; q++) { var p = pts[l[q]], d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (d < bd) { bd = d; best = l[q]; } } }
      }
      if (best < 0) { for (var a = 0; a < pts.length; a += 3) { var pp = pts[a], dd = (pp.x - x) * (pp.x - x) + (pp.z - z) * (pp.z - z); if (dd < bd) { bd = dd; best = a; } } }
      return { p: pts[best], d: Math.sqrt(bd) };
    }
    var hill = th.hill, rough = th.rough;
    function height(x, z) {
      var n = nearest(x, z), p = n.p, e = n.d - (p.w / 2 + 0.7), y = p.y;
      var nz = fbm(x * 0.018, z * 0.018), far = Math.max(0, e);
      var rise = Math.pow(Math.max(0, far - 3) / 40, 1.5) * hill + nz * Math.min(1, far / 25) * hill * 0.9 * rough + (vnoise(x * 0.09, z * 0.09) - 0.5) * Math.min(1, far / 8) * 1.6;
      if (p.m === 'g') return e < 0 ? y - 0.35 : y - 0.35 + rise;
      if (p.m === 'void') return e < 7 ? y - 34 : y - 34 + Math.min(34 + rise, (e - 7) * 4.5);
      if (p.m === 'air') { var g = p.ref; return e < 4 ? Math.min(g - 6, y - 8) + (nz - 0.5) * 4 : Math.min(g - 6, y - 8) + rise * 1.2; }
      if (p.m === 'tun') return p.ref + 3.5 + rise * 0.8 + Math.max(0, 3 - Math.max(0, e)) * 0.6;
      if (p.m === 'cut') { if (e < 0) return y - 0.35; return Math.min(p.ref + rise, y - 0.35 + e * 2.2) + (p.ref > y ? Math.min(p.ref - y, e * 2.2) * 0 : 0); }
      return y - 0.35 + rise;
    }
    var pos = new Float32Array(nx * nz * 3), hs = new Float32Array(nx * nz), col = new Float32Array(nx * nz * 3);
    for (var j = 0; j < nz; j++) for (var i = 0; i < nx; i++) { var x = x0 + i * cell, z = z0 + j * cell, h = height(x, z), o = j * nx + i; pos[o * 3] = x; pos[o * 3 + 1] = h; pos[o * 3 + 2] = z; hs[o] = h; }
    var idx = [];
    for (var jj = 0; jj < nz - 1; jj++) for (var ii = 0; ii < nx - 1; ii++) { var a = jj * nx + ii, b = a + 1, c2 = a + nx, d = c2 + 1; idx.push(a, c2, b, b, c2, d); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx);
    g = g.toNonIndexed(); g.computeVertexNormals();
    var P2 = g.attributes.position, N = g.attributes.normal, C3 = new Float32Array(P2.count * 3), ref = 0;
    for (var v = 0; v < P2.count; v += 3) {
      var hy = (P2.getY(v) + P2.getY(v + 1) + P2.getY(v + 2)) / 3, ny = N.getY(v), cx = P2.getX(v), cz = P2.getZ(v);
      var t1 = (hy - ref + 6) / (th.hill * 1.6 + 8), steep = 1 - ny;
      var cc = mix(th.low, th.mid, t1 * 1.4).lerp(new T.Color(th.high), Math.max(0, t1 - 0.5) * 2 + steep * 0.9);
      if (hy > th.hill * 1.5) cc.lerp(new T.Color(th.peak), Math.min(1, (hy - th.hill * 1.5) / 8));
      var jit = (hash(cx * 0.37, cz * 0.37) - 0.5) * 0.08; cc.r += jit; cc.g += jit; cc.b += jit;
      for (var w = 0; w < 3; w++) { C3[(v + w) * 3] = cc.r; C3[(v + w) * 3 + 1] = cc.g; C3[(v + w) * 3 + 2] = cc.b; }
    }
    g.setAttribute('color', new T.BufferAttribute(C3, 3));
    var m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    m.receiveShadow = true; m.userData.noCamBlock = true; k.root0.add(m); k.geoCache.terrain = g; k.matCache.terrain = m.material;
    // scatter: trees / rocks / crystals on the land (not on the track, not in chasms)
    var blob = k.geo('tblob', function () { return new T.IcosahedronGeometry(1, 0); }), cone = k.geo('tcone', function () { return new T.ConeGeometry(1, 1, 6); }), cyl = k.geo('tcyl', function () { return new T.CylinderGeometry(0.5, 0.6, 1, 6); });
    k.setXf(0, 0, 0);
    var tries = 1400;
    for (var s = 0; s < tries; s++) {
      var sx = x0 + k.rng() * (x1 - x0), sz = z0 + k.rng() * (z1 - z0), nn = nearest(sx, sz), ee = nn.d - (nn.p.w / 2 + 0.7);
      if (ee < 5 || ee > 150 || nn.p.m === 'void' || nn.p.m === 'cut') continue;
      var sy = height(sx, sz), sc = 0.7 + k.rng() * 1.1, kind = th.scatter;
      if (kind === 'pine' || (kind === 'tree' && k.rng() < 0.3)) k.tree(sx, sy - 0.3, sz, sc, 'pine', 'far');
      else if (kind === 'tree') k.tree(sx, sy - 0.3, sz, sc, 'round', 'far');
      else if (kind === 'palm') { k.addGeo('far|', cyl, [sx, sy + 2.5 * sc, sz], [0.15, 0, 0.1], [0.4 * sc, 5 * sc, 0.4 * sc], th.scatter === 'palm' && th.neon === 0xff2bd6 && th.floor === 0x3a3050 ? 0x2a1a3a : 0x8a6a4a);
        for (var f = 0; f < 5; f++) k.addGeo('far|', blob, [sx + Math.cos(f * 1.26) * 1.2 * sc, sy + 5 * sc, sz + Math.sin(f * 1.26) * 1.2 * sc], [0, f * 1.26, 0.5], [1.6 * sc, 0.25 * sc, 0.6 * sc], th.floor === 0x3a3050 ? 0x3a1a5a : 0x3a8a3a); }
      else if (kind === 'cactus') { if (k.rng() < 0.6) { k.addGeo('far|', cyl, [sx, sy + 1.4 * sc, sz], null, [0.6 * sc, 2.8 * sc, 0.6 * sc], 0x4a8a3a); k.addGeo('far|', cyl, [sx + 0.6 * sc, sy + 1.8 * sc, sz], null, [0.35 * sc, 1.2 * sc, 0.35 * sc], 0x4a8a3a); } else k.addGeo('far|', blob, [sx, sy + 0.3, sz], [k.rng() * 3, k.rng() * 3, 0], [1.2 * sc, 0.7 * sc, 1 * sc], 0xb08858); }
      else if (kind === 'ice') k.addGeo('far|', cone, [sx, sy + 1.2 * sc, sz], [k.rng() * 0.3, k.rng() * 3, k.rng() * 0.3], [0.8 * sc, 2.6 * sc, 0.8 * sc], k.rng() < 0.5 ? 0xbfe8ff : 0x8ad0f0);
      else if (kind === 'lava') { k.addGeo('far|', blob, [sx, sy + 0.4, sz], [k.rng() * 3, k.rng() * 3, 0], [1.4 * sc, 1 * sc, 1.2 * sc], 0x1a1416); if (k.rng() < 0.25) k.addGeo('lit|', blob, [sx, sy + 0.05, sz], null, [1.6 * sc, 0.12, 1.4 * sc], 0xff5a10); }
      else k.addGeo('far|', blob, [sx, sy + 0.5 * sc, sz], [k.rng() * 3, k.rng() * 3, 0], [1.6 * sc, 1.2 * sc, 1.4 * sc], k.rng() < 0.5 ? th.mid : th.high);
    }
  }

  var DESC = { parc: 'Murs en zigzag, rochers qui dévalent, barres tournantes, plateformes mobiles.', chantier: 'Troncs, pont qui s\'effondre, tunnel, piliers qui respirent.', docks: 'Glissade, banquise mobile, ciel, pont de glace qui s\'écroule.', toits: 'Piliers de lave qui pompent, champignons, rochers, le canon.',
    rue: 'Le canon, barres tournantes, métro néon, plateformes hover.', laverie: 'Collines, rebonds, pont qui s\'effondre, rochers.', parking: 'Tremplins, rochers, piliers, le canon, barres.', plage: 'Radeaux mobiles, pontons, le canon, ressorts, pont qui coule.' };
  Object.keys(TH).forEach(function (kk) { TH[kk].desc = DESC[kk]; });
  window.Rush = { build: build, themes: TH, terrain: terrain };
  // rhythm names for the lobby
  (window.Levels || []).forEach(function (L) { var t = TH[L.id]; if (t) { L.rname = t.name; L.rdesc = t.desc; } });
})();
