// Cube Ragdoll Race — v7 "Flow" tracks.
// One builder for every course: a single continuous ribbon (straights, smooth arcs, ramps, launch jumps)
// with obstacle blocks laid one after another, never overlapping. Every block = telegraph (stripes + sign +
// lights flashing half a beat before the hit) -> the obstacle (all on the beat, pure f(t)) -> a reward
// (boost pad, sometimes a power-up) + checkpoint. Speed: boost pads, downhill runs, launch jumps, poles and
// arches close to the track for parallax, chevrons flashing on the beat in the turns. No slow passages,
// no rides to wait for, no invisible walls. Visual themes (sky, fog, ground, materials) reuse levels.js.
(function () {
  'use strict';
  var LK = window.LevelKit, Kit = LK.Kit, Course = LK.Course, TAU = LK.TAU;

  var THEMES = {
    buildPark: function (k) {
      var st = { floor: { tex: 'grass', tint: 0xffffff }, base: { tex: 'concrete', tint: 0x7a7060, bottom: -4 }, fence: 'wood', truss: 0x2a4a3a, killY: -2.4 };
      k.env({ seed: 11, fogNear: 70, fogFar: 260,
      pano: { skyTop: 0x5f8fc8, skyMid: 0x9cbcdc, horizon: 0xd4dee4, fog: 0xc9d6dc, zenith: 0x3f6fb0, ground: 0x6a7a50,
        sun: { color: 0xfff0d0, y: 330, r: 22, glow: 520 }, clouds: 26, cloudDark: 0xb8c4d0,
        layers: [
          { type: 'city', color: 0x8a96a4, haze: 0.62, base: -2, h: 150, windows: 0xdde4ea, lit: 0.15, footA: 0.5 },
          { type: 'hills', color: 0x6a8060, haze: 0.5, base: 2, h: 70 },
          { type: 'trees', color: 0x4a6440, haze: 0.32, base: 6, h: 70 },
          { type: 'trees', color: 0x34482e, haze: 0.12, base: 18, h: 120, gap: 10, footA: 0.2 }] },
      hemiSky: 0xdfe8f2, hemiGround: 0x5a6a40, hemiI: 0.8, sun: 0xfff1dc, sunI: 0.95, sunDir: [-0.45, 0.75, -0.55] });
      k.water(-3.0, 0x9ab0a8);
      return st;
    },
    buildSite: function (k) {
      var st = { floor: { tex: 'gravel', tint: 0xc8b8a0 }, base: { tex: 'concrete', tint: 0x8a867c, bottom: -6 }, fence: 'jersey', truss: 0xd8a820, killY: -5 };
      k.env({ seed: 22, fogNear: 60, fogFar: 250,
      pano: { skyTop: 0x7a9cbc, skyMid: 0xb0c0cc, horizon: 0xe2dccc, fog: 0xd8d2c4, zenith: 0x5a80a8, ground: 0x8a7d6a,
        sun: { color: 0xfff0d0, y: 260, r: 18, glow: 600 }, clouds: 14,
        layers: [
          { type: 'city', color: 0x98a0a8, haze: 0.6, base: -4, h: 190, windows: 0xd8dde0, lit: 0.12, tall: 2 },
          { type: 'cranes', color: 0x707478, haze: 0.45, base: -4, h: 270, n: 5, foot: false },
          { type: 'city', color: 0x7a7e82, haze: 0.35, base: 4, h: 120, windows: 0xc0c8d0, lit: 0.1 },
          { type: 'industry', color: 0x5e6062, haze: 0.18, base: 14, h: 70, smoke: 0xd0d0d0, footA: 0.3 }] },
      hemiSky: 0xe8e4dc, hemiGround: 0x6a5a48, hemiI: 0.75, sun: 0xfff0d8, sunI: 0.95, sunDir: [0.5, 0.85, -0.35] });
      k.groundPlane(-6, 'gravel', 0x9a8a74);
      return st;
    },
    buildDocks: function (k) {
      var st = { floor: { tex: 'concrete', tint: 0xb4aea4 }, base: { tex: 'concrete', tint: 0x6a6660, bottom: -5 }, fence: 'metal', truss: 0x3a6a9a,
      edge: { tex: 'stripes', tint: 0xe8c020, w: 0.35 }, killY: -3.0 };
      k.env({ seed: 33, fogNear: 70, fogFar: 270,
      pano: { skyTop: 0x34507e, skyMid: 0x8a7a96, horizon: 0xf0a46a, fog: 0xc98a6a, zenith: 0x203a66, ground: 0x30404a,
        sun: { color: 0xffb070, y: 640, r: 34, glow: 900, disk: 0xfff0c8 }, clouds: 18, cloudLight: 0xffc890, cloudDark: 0x8a6a7a, waterGlint: true,
        layers: [
          { type: 'hills', color: 0x6a5a6e, haze: 0.55, base: -2, h: 80 },
          { type: 'city', color: 0x5a4a5c, haze: 0.4, base: 0, h: 140, windows: 0xffc070, lit: 0.08 },
          { type: 'harbour', color: 0x3a2e3c, haze: 0.2, base: 4, h: 210, footA: 0.35 }] },
      hemiSky: 0xffc9a0, hemiGround: 0x40384a, hemiI: 0.62, sun: 0xffb070, sunI: 1.05, sunDir: [0.3, 0.38, 1] });
      k.tideWater(k.water(-2.4, 0x7a8a9a), -2.4, 0.8);
      return st;
    },
    buildRoofs: function (k) {
      var st = { floor: { tex: 'gravel', tint: 0xb0aaa0 }, base: { tex: 'facadeNight', tint: 0xffffff, bottom: -40, kind: 'lit', inset: 0.3 }, fence: 'parapet', truss: 0x8a8e92, killY: -12 };
      k.env({ seed: 44, fogNear: 70, fogFar: 270,
      pano: { skyTop: 0x2a3866, skyMid: 0x7a6a9a, horizon: 0xe89870, fog: 0x8a6a7a, zenith: 0x161f40, ground: 0x2a2630,
        sun: { color: 0xff9a60, y: 700, r: 0, glow: 800 }, clouds: 16, cloudLight: 0xffa880, cloudDark: 0x5a4a6e, stars: 120,
        layers: [
          { type: 'city', color: 0x4a4460, haze: 0.5, base: -2, h: 240, windows: 0xffd890, lit: 0.25, tall: 1.2 },
          { type: 'city', color: 0x2e2a3c, haze: 0.28, base: 6, h: 190, windows: 0xffc880, lit: 0.35, wmin: 40, wmax: 110 },
          { type: 'city', color: 0x1c1a26, haze: 0.08, base: 30, h: 130, windows: 0xffd090, lit: 0.4, wmin: 60, wmax: 160, footA: 0.2 }] },
      hemiSky: 0x9a90c0, hemiGround: 0x30283a, hemiI: 0.6, sun: 0xffa070, sunI: 0.75, sunDir: [-0.7, 0.45, 0.55], ambient: 0x4a4466, ambientI: 0.25 });
      k.groundPlane(-40, 'asphalt', 0x4a4a50);
      return st;
    },
    buildRue: function (k) {
      var st = { floor: { tex: 'asphalt', tint: 0x9a9a9a }, base: { tex: 'concrete', tint: 0x5a5650, bottom: -6 }, fence: 'metal', truss: 0x6a7076, killY: -8 };
      k.env({ seed: 55, fogNear: 70, fogFar: 260,
      pano: { skyTop: 0x2a3a6a, skyMid: 0x8a6a8a, horizon: 0xf0a070, fog: 0xb08a80, zenith: 0x1a2650, ground: 0x2a2830,
        sun: { color: 0xffa060, y: 690, r: 30, glow: 700, disk: 0xffe0b0 }, clouds: 16, cloudLight: 0xffb890, cloudDark: 0x6a5a7a,
        layers: [
          { type: 'city', color: 0x6a5a72, haze: 0.55, base: -2, h: 220, windows: 0xffd890, lit: 0.2, tall: 1.3 },
          { type: 'city', color: 0x3e3448, haze: 0.3, base: 6, h: 170, windows: 0xffc880, lit: 0.3, wmin: 40, wmax: 110 },
          { type: 'city', color: 0x231e2a, haze: 0.1, base: 26, h: 120, windows: 0xffd090, lit: 0.35, wmin: 60, wmax: 150, footA: 0.2 }] },
      hemiSky: 0xffd0b0, hemiGround: 0x3a3440, hemiI: 0.72, sun: 0xffb27a, sunI: 0.95, sunDir: [-0.55, 0.5, 0.65], ambient: 0x4a4460, ambientI: 0.2 });
      k.groundPlane(-6, 'asphalt', 0x3a3a40);
      return st;
    },
    buildLaverie: function (k) {
      var st = { floor: { tex: 'concrete', tint: 0xd8dce0 }, base: { tex: 'concrete', tint: 0x6a6660, bottom: -3 }, fence: 'metal', truss: 0x3a6ab0, killY: -2.5 };
      k.env({ seed: 61, fogNear: 50, fogFar: 200,
      pano: { skyTop: 0x1a2650, skyMid: 0x4a4a7a, horizon: 0x8a6a8a, fog: 0x4a4460, zenith: 0x0e1430, ground: 0x2a2630,
        sun: { color: 0xc8d0ff, y: 700, r: 0, glow: 300 }, clouds: 10, cloudLight: 0x8a8ab0, cloudDark: 0x3a3a5a, stars: 140,
        layers: [
          { type: 'city', color: 0x3a3450, haze: 0.45, base: -2, h: 160, windows: 0xffd890, lit: 0.3, tall: 1.1 },
          { type: 'city', color: 0x1e1a28, haze: 0.1, base: 20, h: 110, windows: 0xffc880, lit: 0.4, wmin: 40, wmax: 110, footA: 0.2 }] },
      hemiSky: 0xb0b8e0, hemiGround: 0x3a3440, hemiI: 0.75, sun: 0xd0d8ff, sunI: 0.55, sunDir: [-0.4, 0.8, -0.3], ambient: 0x6a6a8a, ambientI: 0.35 });
      k.groundPlane(-3, 'asphalt', 0x2a2a30);
      return st;
    },
    buildParking: function (k) {
      var st = { floor: { tex: 'concrete', tint: 0xa8a8a4 }, base: null, fence: 'jersey', truss: 0x2a5aa8, killY: -3 };
      k.env({ seed: 72, fogNear: 60, fogFar: 230,
      pano: { skyTop: 0x5a7aa8, skyMid: 0x9aaac0, horizon: 0xd8d4cc, fog: 0xc0c4c8, zenith: 0x3a5a88, ground: 0x5a5a5a,
        sun: { color: 0xfff0d0, y: 300, r: 18, glow: 500 }, clouds: 30, cloudDark: 0xa0a8b4,
        layers: [
          { type: 'city', color: 0x8a92a0, haze: 0.6, base: -2, h: 200, windows: 0xdde4ea, lit: 0.1, tall: 1.6 },
          { type: 'city', color: 0x6a707a, haze: 0.3, base: 4, h: 130, windows: 0xc8d0d8, lit: 0.08, footA: 0.3 }] },
      hemiSky: 0xe0e6ee, hemiGround: 0x5a5a5a, hemiI: 0.8, sun: 0xfff0dc, sunI: 0.85, sunDir: [0.5, 0.8, -0.4] });
      k.groundPlane(-2, 'asphalt', 0x6a6a6a);
      return st;
    },
    buildPlage: function (k) {
      var st = { floor: { tex: 'gravel', tint: 0xf0dca8 }, base: { tex: 'concrete', tint: 0xb8ac90, bottom: -3 }, fence: 'wood', truss: 0x2a8ab8, killY: -2.3 };
      k.env({ seed: 83, fogNear: 80, fogFar: 300,
      pano: { skyTop: 0x3a7ac8, skyMid: 0x8ab8e0, horizon: 0xe0ecf0, fog: 0xd0e0ea, zenith: 0x2a5aa8, ground: 0x5a8aa8,
        sun: { color: 0xfff4d8, y: 380, r: 26, glow: 600 }, clouds: 14, cloudDark: 0xc0ccd8, waterGlint: true,
        layers: [
          { type: 'hills', color: 0x8aa0a8, haze: 0.6, base: -2, h: 60 },
          { type: 'city', color: 0xc8c0b0, haze: 0.45, base: 0, h: 70, windows: 0xe0e8f0, lit: 0.05, footA: 0.3 }] },
      hemiSky: 0xe8f2fa, hemiGround: 0xc8b890, hemiI: 0.85, sun: 0xfff4e0, sunI: 1.0, sunDir: [-0.3, 0.8, -0.5] });
      k.water(-2.6, 0x6aa8c8);
      return st;
    }
  };

  function Flow(k, th) {
    this.k = k; this.th = th; this.W = th.W; this.x = 0; this.z = 0; this.y = 0; this.yaw = 0;
    this.dist = 0; this.blocks = 0; this.wallH = 1.3;
  }
  var F = Flow.prototype;
  F.frame = function () { this.k.setXf(this.x, this.z, this.yaw); };
  F.adv = function (len) { this.x += Math.sin(this.yaw) * len; this.z += Math.cos(this.yaw) * len; this.dist += len; };
  F.foot = function (len) {
    var mx = this.x + Math.sin(this.yaw) * len / 2, mz = this.z + Math.cos(this.yaw) * len / 2, r = len / 2 + this.W / 2 + 1;
    this.k.footprint.push({ x: mx, z: mz, w: 2 * r, d: 2 * r });
  };
  // floor slab + base (local frame, from z0 to z1)
  F.slab = function (z0, z1, top) {
    var k = this.k, th = this.th, W = this.W;
    k.solid([W, 0.6, z1 - z0], [0, top - 0.3, (z0 + z1) / 2], th.floorTint, { tex: th.floorTex });
    var h = top - 0.6 - th.gy;
    if (h > 0.1) k.deco([W - 0.6, h, Math.max(0.2, z1 - z0 - 0.4)], [0, th.gy + h / 2, (z0 + z1) / 2], th.baseTint, { tex: th.baseTex, kind: 'far' });
    // edge lines
    k.deco([0.18, 0.02, z1 - z0], [-W / 2 + 0.35, top + 0.01, (z0 + z1) / 2], th.lineTint);
    k.deco([0.18, 0.02, z1 - z0], [W / 2 - 0.35, top + 0.01, (z0 + z1) / 2], th.lineTint);
  };
  F.walls = function (z0, z1, top, h) {
    var k = this.k, W = this.W, th = this.th; h = h || this.wallH;
    [-1, 1].forEach(function (s) {
      k.solid([0.4, h, z1 - z0], [s * (W / 2 + 0.2), top + h / 2, (z0 + z1) / 2], th.wallTint, { tex: th.wallTex });
      k.deco([0.6, 0.12, z1 - z0], [s * (W / 2 + 0.2), top + h + 0.06, (z0 + z1) / 2], th.capTint);
    });
  };
  F.props = function (len, top) {
    var th = this.th, k = this.k, W = this.W;
    for (var z = 4; z < len - 2; z += 9) {
      var s = (Math.floor(this.dist + z) / 9) % 2 ? 1 : -1;
      k.lampPost(s * (W / 2 + 0.7), top, z, s, th.night);
      if (th.prop) for (var j = 0; j < 2; j++) { var sd = j ? 1 : -1; th.prop(k, sd * (W / 2 + 4 + k.rng() * 9), th.gy, z + k.rng() * 6, sd, top); }
    }
  };
  // ---------------- rhythm mode: no obstacles, a 'groove' stretch made of themed decor that dances on the drop ----------------
  F.groove = function (len) {
    var k = this.k, W = this.W, th = this.th, top = this.y, T = k.T;
    this.straight(len, { pad: len * 0.4, padSpeed: 11 });
    this.frame(); // frame at the piece end: decor is placed backwards (local z < 0)
    var list = k.beatDeco = k.beatDeco || [], neon = th.neon || 0xff2bd6, cols = [neon, 0xff2bd6, 0x3fe0ff, 0xffd23f, 0x7dff6a];
    var self = this;
    function mesh(geo, col, x, y, z, kind, ph) {
      var m = new T.Mesh(geo, new T.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.35 }));
      m.position.set(x, y, z); m.castShadow = true; k.root.add(m);
      list.push({ m: m, kind: kind, ph: ph, y0: y, s0: m.scale.clone() }); return m;
    }
    for (var z = -len + 3; z < -1; z += 4) {
      [-1, 1].forEach(function (sd, si) {
        var ph = ((z / 4) | 0) * 0.25 + si * 0.5, x = sd * (W / 2 + 1.6);
        // equalizer column (rises on the beat)
        var eq = mesh(new T.BoxGeometry(0.9, 1, 0.9), cols[(((z / 4) | 0) + si) % cols.length], x, top + 0.5, z, 'eq', ph);
        eq.geometry.translate(0, 0.5, 0); eq.position.y = top;
        // themed floating shape above (bounces)
        if (((z / 4) | 0) % 2 === 0) mesh([new T.IcosahedronGeometry(0.5, 0), new T.TorusGeometry(0.45, 0.15, 8, 16), new T.OctahedronGeometry(0.55, 0)][((z / 8) | 0) % 3], cols[(si + 2) % cols.length], sd * (W / 2 + 4.5), top + 3.2, z, 'float', ph);
      });
    }
    // parkour shortcut (rooftop-runner style): ramp up to a raised catwalk with a gap to leap and boost pads on top,
    // then a ramp back down; vault crates on the floor. Faster but riskier than the floor.
    var sd = this.pk = -(this.pk || 1), cx = sd * (W / 2 - 1.35), H = 2.2, cw = 2.4, RED = 0xff2a2a;
    if (len >= 22) {
      var z0 = -len + 3, z1 = z0 + 5, z4 = -3, z3 = z4 - 5, gapA = (z1 + z3) / 2 - 1, gapB = gapA + 2.2;
      k.ramp(cx, z0, top, z1, top + H, cw, 0xf2f2f2, {});
      [[z1, gapA], [gapB, z3]].forEach(function (q) {
        if (q[1] - q[0] < 1) return;
        k.solid([cw, 0.4, q[1] - q[0]], [cx, top + H - 0.2, (q[0] + q[1]) / 2], 0xf2f2f2, {});
        k.deco([0.12, 0.06, q[1] - q[0]], [cx - sd * (cw / 2 - 0.06), top + H + 0.03, (q[0] + q[1]) / 2], RED);
        k.deco([0.4, H - 0.4, 0.4], [cx, top + (H - 0.4) / 2, (q[0] + q[1]) / 2], 0xb8b8c0, { tex: 'metal' });
        if (q[1] - q[0] > 4) k.boostPad(cx, (q[0] + q[1]) / 2, top + H, cw - 0.4, 2.4, 13);
      });
      k.deco([cw, 0.05, 0.3], [cx, top + H + 0.03, gapA - 0.2], RED); // take-off line before the leap
      k.ramp(cx, z3, top + H, z4, top, cw, 0xf2f2f2, {});
      // vault crates on the floor (other side)
      for (var vz = z0 + 6; vz < z4 - 3; vz += 9) k.solid([1.8, 0.7, 1.2], [-sd * (W / 4) + ((vz | 0) % 2 ? 0.8 : -0.8), top + 0.35, vz], 0xe8e8ec, {});
    }
    // speaker stacks at the start of the stretch
    [-1, 1].forEach(function (sd) {
      var sp = mesh(new T.BoxGeometry(1.6, 2.2, 1.4), 0x15171a, sd * (W / 2 + 3.2), top + 1.1, -len + 1.5, 'speaker', 0);
      var cone = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 0.12, 20), new T.MeshLambertMaterial({ color: 0x444444, emissive: neon, emissiveIntensity: 0.2 }));
      cone.rotation.x = Math.PI / 2; cone.position.set(0, -0.2, 0.72 * (sd > 0 ? 1 : 1)); sp.add(cone);
    });
  };
  // ---------------- pieces ----------------
  F.straight = function (len, o) {
    o = o || {};
    var top = this.y; this.frame(); this.foot(len);
    this.slab(0, len, top); this.walls(0, len, top, o.wallH);
    if (!o.bare) this.props(len, top);
    if (!o.bare && len >= 18) this.arch(len / 2, top);
    if (o.pad) this.k.boostPad(0, o.pad, top, 4, 3.2, o.padSpeed || 10.5);
    this.adv(len);
  };
  // speed arch over the lane with a light bar flashing on the beat
  F.arch = function (z, top) {
    var k = this.k, W = this.W, th = this.th, H = 5.2;
    [-1, 1].forEach(function (s) { k.deco([0.5, H, 0.5], [s * (W / 2 + 0.7), top + H / 2, z], th.archTint, { tex: 'metal' }); });
    k.deco([W + 1.9, 0.5, 0.5], [0, top + H, z], th.archTint, { tex: 'metal' });
    k.beatLights('arch', [{ s: [W + 1.2, 0.18, 0.56], p: [0, top + H - 0.3, z] }], th.neon, 1, 0);
  };
  // smooth arc: deg > 0 turns toward local +X
  F.curve = function (deg, R) {
    var k = this.k, W = this.W, th = this.th, top = this.y;
    var n = Math.max(4, Math.ceil(Math.abs(deg) / 9)), d = deg * Math.PI / 180 / n, ad = Math.abs(d), L = R * ad;
    var outer = deg > 0 ? -1 : 1, chev = [];
    k.route.push({ x: this.x, y: top + 2, z: this.z, w: W, h: 4, d: W, yaw: this.yaw, wp: true });
    var mid = null;
    for (var i = 0; i < n; i++) {
      this.yaw += d / 2; this.frame(); this.foot(L);
      k.solid([W, 0.6, L + W * ad + 0.3], [0, top - 0.3, L / 2], th.floorTint, { tex: th.floorTex });
      var h = top - 0.6 - th.gy;
      if (h > 0.1) k.deco([W - 0.6, h, L + 0.2], [0, th.gy + h / 2, L / 2], th.baseTint, { tex: th.baseTex, kind: 'far' });
      var lo = (R + W / 2 + 0.4) * ad + 0.5, li = Math.max(0.4, (R - W / 2) * ad + 0.4), wh = this.wallH + 0.5;
      k.solid([0.4, wh, lo], [outer * (W / 2 + 0.2), top + wh / 2, L / 2], th.wallTint, { tex: th.wallTex });
      k.solid([0.4, this.wallH, li], [-outer * (W / 2 + 0.2), top + this.wallH / 2, L / 2], th.wallTint, { tex: th.wallTex });
      var p = k.tp(outer * (W / 2 - 0.02), L / 2);
      chev.push({ s: [0.1, 0.9, Math.max(0.8, L * 0.55)], p: [p[0], top + 1.0, p[1]], r: [0, this.yaw, 0] });
      if (i % 2 === 0) k.lampPost(outer * (W / 2 + 0.8), top, L / 2, outer, th.night);
      this.adv(L); this.yaw += d / 2;
      if (i === Math.floor(n / 2) - 1) k.route.push({ x: this.x, y: top + 2, z: this.z, w: W, h: 4, d: W, yaw: this.yaw, wp: true });
    }
    k.setXf(0, 0, 0);
    k.beatLights('chev', chev, th.neon, 1, 0);
    k.route.push({ x: this.x, y: top + 2, z: this.z, w: W, h: 4, d: W, yaw: this.yaw, wp: true });
  };
  F.ramp = function (len, dy) {
    var k = this.k, W = this.W, th = this.th, top = this.y, h = this.wallH;
    this.frame(); this.foot(len);
    k.ramp(0, 0, top, len, top + dy, W, th.floorTint, { tex: th.floorTex });
    [-1, 1].forEach(function (s) { k.ramp(s * (W / 2 + 0.2), 0, top + h, len, top + dy + h, 0.4, th.wallTint, { th: h, tex: th.wallTex }); });
    var lo = Math.min(top, top + dy) - 0.6 - th.gy;
    if (lo > 0.1) k.deco([W - 0.6, lo, len], [0, th.gy + lo / 2, len / 2], th.baseTint, { tex: th.baseTex, kind: 'far' });
    if (dy < 0) k.boostPad(0, len - 2.5, top + dy * (len - 2.5) / len, 4, 2.6, 10); // downhill: extra kick
    this.adv(len); this.y += dy;
  };
  // verticality: floating steps up over the void, then the track carries on higher (bring it down later with a ramp)
  F.climb = function (n) {
    var k = this.k, W = this.W, th = this.th, top = this.y, st = 0.85, sp = 3.1, len = 3 + n * sp + 6, cols = [th.obs, 0xffd23f, 0x3fe0ff, 0xff2bd6];
    this.frame(); this.foot(len);
    this.slab(0, 3, top); this.walls(0, 3, top, 2.8);
    for (var i = 0; i < n; i++) {
      var y = top + (i + 1) * st, z = 3 + i * sp + sp / 2 + 0.3, x = (i % 2 ? 1 : -1) * W / 8;
      k.solid([W - 2.4, 0.6, 2.3], [x, y - 0.3, z], cols[i % cols.length], { tex: 'stripes' });
      k.deco([0.5, y - th.gy, 0.5], [x, (y + th.gy) / 2, z], th.baseTint, { tex: 'metal', kind: 'far' });
    }
    var hy = top + n * st;
    k.sign(0, top + 4.6, 1.5, 'GRIMPE ! +' + Math.round(n * st) + ' m', { w: 3.4, post: false, bg: '#2a8ab8' });
    this.slab(len - 6, len, hy); this.walls(len - 6, len, hy);
    k.checkpoint(0, len - 3, hy, W);
    this.adv(len); this.y = hy;
  };
  // launch jump: boost + kicker pad throws you over a gap
  F.jump = function (gap) {
    var k = this.k, W = this.W, th = this.th, top = this.y;
    this.straight(14, { bare: true });
    this.frame();
    k.boostPad(0, -9, top, 4, 3, 11);
    k.boostPad(0, -2.2, top, W - 1.5, 2.6, 11, { vy: 9.5, color: 0xff3a6a });
    k.deco([W - 1, 0.25, 1.2], [0, top + 0.12, -0.6], 0xff3a6a, { tex: 'stripes' });
    k.sign(0, top + 4.6, -6, 'SAUT !', { w: 3, post: false, bg: '#ff3a6a' });
    k.route.push({ x: this.x, y: top + 2, z: this.z, w: W, h: 4, d: W, yaw: this.yaw, wp: true, jump: gap });
    this.adv(gap); // the void (killY below)
    this.straight(12, { bare: true });
  };
  // ---------------- obstacle blocks (lane walls 2.8 m: no climbing around them) ----------------
  var OBS = {};
  // telegraph light: flashes `lead` beats before beat `at` of a 2-beat cycle shifted by p
  function warn(k, boxes, at, p, every) { k.beatLights('warn', boxes, 0xff2a2a, every || 2, (((at - 0.5 - p) % 2) + 4) % 2); }
  OBS.pistons = function (f, n) { // wall pistons, alternate sides, slam out on the beat
    var k = f.k, W = f.W, top = f.y, sp = 4.8, len = n * sp + 3, Wp = W * 0.7, col = f.th.obs;
    f.slab(0, len, top); f.walls(0, len, top, 2.8);
    for (var i = 0; i < n; i++) {
      var z = 3 + i * sp, s = i % 2 ? 1 : -1, p = i % 2, bx = s * (W / 2 + Wp / 2 + 0.05);
      var m = k.kin([{ size: [Wp, 1.6, 1.5], color: col, tex: 'metal' }, { size: [0.2, 1.4, 1.6], off: [-s * Wp / 2, 0, 0], color: 0xff3a2a, emissive: 0.5 }], [bx, top + 0.8, z]);
      m.fn = k.fBeat([bx, top + 0.8, z], [-s * (Wp + 0.05), 0, 0], [[0, 0], [0.55, 0], [0.85, 1], [1.4, 1], [1.75, 0], [2, 0]], 2, p);
      warn(k, [{ s: [0.5, 0.5, 1.6], p: [s * (W / 2 + 0.2), top + 3.0, z] }], 0.8, p);
    }
    return len;
  };
  OBS.hammers = function (f, n) { // pendulums across the lane, one pass per beat, staggered half a beat
    var k = f.k, W = f.W, top = f.y, sp = 5.2, len = n * sp + 2, col = f.th.obs, C = k.C;
    f.slab(0, len, top); f.walls(0, len, top, 2.8);
    for (var i = 0; i < n; i++) {
      var z = 3 + i * sp, base = [0, top + 7.2, z];
      [-1, 1].forEach(function (s) { k.deco([0.5, 7.6, 0.5], [s * (W / 2 + 0.7), top + 3.8, z], f.th.archTint, { tex: 'metal' }); });
      k.deco([W + 2, 0.5, 0.6], [0, top + 7.5, z], f.th.archTint, { tex: 'metal' });
      var m = k.kin([{ size: [0.25, 5.4, 0.25], off: [0, -2.7, 0], color: 0x3a3e42, tex: 'metal' }, { size: [2.1, 1.8, 1.8], off: [0, -5.6, 0], color: col, tex: 'stripes' }], base);
      m.fn = (function (f) { return function (t, b) { f(t, b); b.angularVelocity.scale(0.3, b.angularVelocity); }; })(LK.fSwing(C, base, [0, 0, 1], 0.85, k.bt(2), i * Math.PI / 2)); // softer contact
    }
    return len;
  };
  OBS.risers = function (f, n) { // bars pop out of the floor on the beat: hop them in rhythm
    var k = f.k, W = f.W, top = f.y, sp = 4.0, len = n * sp + 3, col = f.th.obs;
    f.slab(0, len, top); f.walls(0, len, top, 2.8);
    for (var i = 0; i < n; i++) {
      var z = 3 + i * sp, p = i % 2, by = top - 0.35;
      var m = k.kin([{ size: [W, 0.55, 0.45], color: col, tex: 'stripes' }], [0, by, z]);
      m.fn = k.fBeat([0, by, z], [0, 1.05, 0], [[0, 1], [0.8, 1], [0.95, 0], [1.8, 0], [1.95, 1], [2, 1]], 2, p);
      k.deco([W - 0.4, 0.02, 0.6], [0, top + 0.012, z], 0x1a1a1e);
      warn(k, [{ s: [0.3, 0.3, 0.5], p: [-W / 2 - 0.2, top + 3.0, z] }, { s: [0.3, 0.3, 0.5], p: [W / 2 + 0.2, top + 3.0, z] }], 1.95, p);
    }
    return len;
  };
  OBS.stompers = function (f, n) { // blocks slam down in a wave across 3 lanes (shadow + light warn you)
    var k = f.k, W = f.W, top = f.y, sp = 3.8, len = n * sp + 3, col = f.th.obs, lanes = [-1, 1, 0, 1, -1, 0];
    f.slab(0, len, top); f.walls(0, len, top, 2.8);
    for (var i = 0; i < n; i++) {
      var z = 3 + i * sp, x = lanes[i % lanes.length] * W / 3, p = (i % 4) * 0.5, b = [x, top + 1.0, z], s3 = W / 3 - 0.2;
      var m = k.kin([{ size: [s3, 2, 3.0], color: col, tex: 'metal' }, { size: [s3 + 0.1, 0.2, 3.1], off: [0, -1.05, 0], color: 0xff3a2a, emissive: 0.5 }], b);
      m.fn = k.fBeat(b, [0, 5, 0], [[0, 1], [0.72, 1], [0.84, 0], [1.5, 0], [1.9, 1], [2, 1]], 2, p);
      k.deco([s3, 0.02, 3.0], [x, top + 0.012, z], 0x111114);
      warn(k, [{ s: [s3 - 0.4, 0.03, 0.4], p: [x, top + 0.03, z - 1.7] }], 0.84, p);
    }
    return len;
  };
  OBS.sliders = function (f) { // a pit crossed on two platforms that snap side to side on the beat
    var k = f.k, W = f.W, top = f.y, G = 11, col = f.th.obs;
    f.slab(0, 3, top); f.walls(0, 3 + G, top, 2.8);
    [[4.7, 0], [9.3, 1]].forEach(function (q) {
      var b = [-W / 4, top - 0.25, 3 + q[0] - 0.5];
      var m = k.kin([{ size: [W / 2 - 1.2, 0.5, 2.8], color: col, tex: 'planks' }, { size: [W / 2 - 0.4, 0.08, 0.2], off: [0, 0.26, -1.6], color: 0xffd23f, emissive: 0.4 }], b);
      m.fn = k.fBeat(b, [W / 2, 0, 0], [[0, 0], [0.8, 0], [1.0, 1], [1.8, 1], [2, 0]], 2, q[1]);
    });
    k.sign(0, top + 4.6, 1.5, 'SAUTE DE PLATEFORME EN PLATEFORME', { w: 4, post: false, bg: '#c8231e' });
    f.slab(3 + G, 3 + G + 3, top); f.walls(3 + G, 3 + G + 3, top, 2.8);
    return 3 + G + 3;
  };
  OBS.sweeper = function (f, n) { // rotating bars, a quarter turn per beat
    var k = f.k, W = f.W, top = f.y, sp = W + 2, len = n * sp + 2;
    f.slab(0, len, top); f.walls(0, len, top, 2.8);
    for (var i = 0; i < n; i++) k.beatSweeper(0, 1 + sp / 2 + i * sp, top, W / 2 - 0.4, i % 2 ? -1 : 1, i * 0.5, f.th.obs);
    return len;
  };
  OBS.chicane = function (f, n) { // static slalom gates at speed: read the line
    var k = f.k, W = f.W, top = f.y, sp = 5.5, len = n * sp + 3, gw = 2.7;
    f.slab(0, len, top); f.walls(0, len, top, 2.8);
    for (var i = 0; i < n; i++) {
      var z = 3 + i * sp, s = i % 2 ? 1 : -1, ww = W - gw;
      k.solid([ww, 2.6, 0.5], [s * (W / 2 - ww / 2), top + 1.3, z], f.th.obs, { tex: 'stripes' });
    }
    k.boostPad(0, len / 2, top, 2.2, 2.4, 6);
    return len;
  };
  OBS.doors = function (f, n) { // a wall with one opening that jumps left/right on the beat
    var k = f.k, W = f.W, top = f.y, sp = 6.2, len = n * sp + 3, gw = 2.9, col = f.th.obs;
    f.slab(0, len, top); f.walls(0, len, top, 2.8);
    for (var i = 0; i < n; i++) {
      var z = 3 + i * sp, p = i % 2, ww = W - gw, b = [-W / 2 + ww / 2 - (W - ww) / 2 + gw / 2, top + 1.3, z];
      // one long block (W - gw wide) slides between "gap right" and "gap left"
      b = [-gw / 2, top + 1.3, z];
      var m = k.kin([{ size: [ww, 2.6, 0.6], color: col, tex: 'stripes' }], b);
      m.fn = k.fBeat(b, [gw, 0, 0], [[0, 0], [0.85, 0], [1.0, 1], [1.85, 1], [2, 0]], 2, p);
      warn(k, [{ s: [0.4, 0.4, 0.7], p: [-W / 2 - 0.2, top + 3.0, z] }, { s: [0.4, 0.4, 0.7], p: [W / 2 + 0.2, top + 3.0, z] }], 1.0, p);
    }
    return len;
  };
  var COMBO = { pistons: 'risers', risers: 'hammers', hammers: 'chicane', stompers: 'doors', doors: 'pistons', chicane: 'stompers', sweeper: 'risers', sliders: null };
  // ---- party pieces (classic mode): open, readable, a bit silly ----
  OBS.disc = function (f) { // a turntable over the void with a spinning bar on it: hop the bar, don't get flung
    var k = f.k, W = f.W, top = f.y, R = W / 2 - 0.1, zc = 3 + R + 0.5, len = 3 + 2 * R + 1 + 3, col = f.th.obs;
    f.slab(0, 3, top); f.walls(0, 3, top, 2.8);
    var m = k.kin([{ cyl: true, r: R, len: 0.5, seg: 28, rot: [Math.PI / 2, 0, 0], off: [0, -0.25, 0], color: 0xf2ece0, tex: 'stripes' },
      { size: [2 * R - 0.6, 0.75, 0.6], off: [0, 0.38, 0], color: col, tex: 'stripes' },
      { cyl: true, r: 0.6, len: 1.2, seg: 14, rot: [Math.PI / 2, 0, 0], off: [0, 0.6, 0], color: 0xffd23f, emissive: 0.3 }], [0, top, zc]);
    m.body._ride = true;
    m.fn = LK.fSpin(k.C, [0, top, zc], [0, 1, 0], TAU / k.bt(6), 0);
    k.deco([0.6, 0.6, 0.6], [0, f.th.gy + 0.3, zc], 0x2a2a2e, { tex: 'metal', kind: 'far' });
    k.sign(0, top + 4.6, 1.5, 'LE MANÈGE', { w: 3, post: false, bg: '#c8231e' });
    f.slab(len - 3, len, top); f.walls(len - 3, len, top, 2.8);
    return len;
  };
  OBS.seesaw = function (f, n) { // planks over the void that rock side to side: stay in the middle
    var k = f.k, W = f.W, top = f.y, pl = 6, gap = 0.7, len = 3 + n * (pl + gap) + 3, col = f.th.obs;
    f.slab(0, 3, top); f.walls(0, 3, top, 2.8);
    for (var i = 0; i < n; i++) {
      var z = 3 + gap / 2 + i * (pl + gap) + pl / 2, b = [0, top - 0.25, z];
      var m = k.kin([{ size: [W - 2.2, 0.5, pl], color: i % 2 ? col : 0xf2ece0, tex: 'planks' },
        { size: [0.5, 0.08, pl], off: [0, 0.27, 0], color: 0xffd23f, emissive: 0.4 },
        { size: [0.6, 1.4, 0.6], off: [0, -0.9, 0], color: 0x2a2a2e, tex: 'metal', nobody: true }], b);
      m.body._ride = true;
      m.fn = LK.fSwing(k.C, b, [0, 0, 1], 0.32, k.bt(4), i * Math.PI);
    }
    k.sign(0, top + 4.6, 1.5, 'BASCULES : RESTE AU MILIEU', { w: 4, post: false, bg: '#c8231e' });
    f.slab(len - 3, len, top); f.walls(len - 3, len, top, 2.8);
    return len;
  };
  OBS.trampo = function (f, n) { // islands with trampolines: bounce across the void, zig-zag
    var k = f.k, W = f.W, top = f.y, sp = 7, len = 3 + n * sp + 4;
    f.slab(0, 3, top); f.walls(0, 3, top, 2.8);
    k.boostPad(0, 1.8, top, W - 2, 2, 6.4, { vy: 11, color: 0x2ad0ff });
    for (var i = 0; i < n; i++) {
      var z = 3 + sp * (i + 1) - 1.8, x = (i % 2 ? 1 : -1) * W / 12;
      k.solid([3.6, 0.6, 3.6], [x, top - 0.3, z], 0x2ad0ff, { tex: 'stripes' });
      k.deco([0.8, top - f.th.gy, 0.8], [x, (top + f.th.gy) / 2 - 0.3, z], 0x2a2a2e, { tex: 'metal', kind: 'far' });
      k.boostPad(x, z, top, 3, 3, 6.4, { vy: 11, color: 0x2ad0ff });
    }
    k.sign(0, top + 4.6, 1.5, 'TRAMPOLINES', { w: 3, post: false, bg: '#2a8ab8' });
    f.slab(len - 4, len, top); f.walls(len - 4, len, top, 2.8);
    return len;
  };
  OBS.balls = function (f, n) { // giant balls roll down the lane at you, 3 lanes, staggered on the beat
    var k = f.k, W = f.W, top = f.y, len = 30, r = 1.25, P = k.bt(4), C = k.C;
    f.slab(0, len, top); f.walls(0, len, top, 2.8);
    var cols = [0xff3a6a, 0xffd23f, 0x2ad0ff, 0x7dd640];
    for (var i = 0; i < n; i++) {
      var lx = [-1, 0, 1, 0][i % 4] * W / 3, ph = i / n;
      var m = k.kin([{ sph: true, r: r, color: cols[i % 4], tex: 'stripes' }], [lx, top - 2, len - 1]);
      (function (lx, ph) {
        m.fn = LK.fPath(C, function (t) {
          var u = ((t / P + ph) % 1 + 1) % 1, y, z;
          if (u < 0.12) { z = len - 1.5; y = top - r - 0.6 + (u / 0.12) * (2 * r + 0.6); }
          else if (u < 0.9) { z = len - 1.5 - (u - 0.12) / 0.78 * (len - 3); y = top + r; }
          else { z = 1.5; y = top + r - (u - 0.9) / 0.1 * (2 * r + 0.6); }
          return [lx, y, z, -(len - 1.5 - z) / r, 0, 0];
        });
      })(lx, ph);
    }
    [1.5, len - 1.5].forEach(function (z) { k.deco([W - 0.4, 0.03, 2.8], [0, top + 0.02, z], 0x111114); });
    k.sign(0, top + 4.6, 1.5, 'BOULES EN APPROCHE', { w: 4, post: false, bg: '#c8231e' });
    return len;
  };
  var LABEL = { pistons: 'PISTONS', hammers: 'MARTEAUX', risers: 'BARRES : SAUTE EN RYTHME', stompers: 'ÉCRASEURS', sliders: 'LE GOUFFRE', sweeper: 'BALAYEUSES', chicane: 'CHICANE', doors: 'PORTES', disc: 'LE MANÈGE', seesaw: 'BASCULES', trampo: 'TRAMPOLINES', balls: 'BOULES' };
  // telegraph header + obstacle + reward/checkpoint
  F.block = function (type, n, o) {
    o = o || {};
    var k = this.k, W = this.W, top = this.y;
    this.frame(); this.foot(5);
    this.slab(0, 5, top); this.walls(0, 5, top, 2.8);
    k.deco([W - 0.8, 0.03, 1.2], [0, top + 0.02, 2.5], 0xffffff, { tex: 'stripes' });
    k.sign(0, top + 4.4, 2.5, LABEL[type], { w: 4, post: false, bg: '#c8231e' });
    [-1, 1].forEach(function (s) { k.deco([0.5, 4.6, 0.5], [s * (W / 2 + 0.6), top + 2.3, 2.5], 0x2a2a2e, { tex: 'metal' }); });
    this.adv(5);
    this.frame();
    var len = OBS[type](this, n);
    this.foot(len); this.adv(len);
    if (o.combo && OBS[o.combo]) { // a second, different obstacle right after: read both before committing
      this.frame(); this.foot(3); this.slab(0, 3, top); this.walls(0, 3, top, 2.8); this.adv(3);
      this.frame(); var len2 = OBS[o.combo](this, 2); this.foot(len2); this.adv(len2);
    }
    // reward: checkpoint + boost (+ power-up)
    this.frame(); this.foot(10);
    this.slab(0, 10, top); this.walls(0, 10, top);
    k.checkpoint(0, 1.2, top, W);
    k.boostPad(0, 5, top, 4, 3.2, 11);
    if (o.power || (this.blocks++ % 2 === 0)) k.powerup(0, top, 8.4);
    this.adv(10);
  };
  F.finish = function () {
    var k = this.k, W = this.W, top = this.y;
    this.frame(); this.foot(18);
    this.slab(0, 18, top); this.walls(0, 18, top);
    k.solid([W, 1.2, 0.4], [0, top + 0.6, 18.2], 0xb8b6ae, { tex: 'concrete' });
    k.gantry(0, 12, top, W - 2, true, this.th.archTint);
    var fb = k.tBox({ x: 0, y: top + 2.5, z: 12.6, w: W, h: 5, d: 2 }); fb.yaw = this.yaw;
    this.adv(18);
    return fb;
  };
  // ---------------- themes: visuals per course ----------------
  function box(k, s, p, c, o) { k.deco(s, p, c, o || { kind: 'far' }); }
  var LOOK = {
    parc: { env: 'buildPark', W: 10, floorTex: 'grass', floorTint: 0xffffff, baseTex: 'concrete', baseTint: 0x7a7060, wallTex: 'planks', wallTint: 0xb08a5a, capTint: 0x6a4a2a, lineTint: 0xf2f2ea, archTint: 0x2a4a3a, neon: 0x7dff6a, obs: 0xe8631c, gy: -3,
      prop: function (k, x, y, z) { k.tree(x, y, z, 0.8 + k.rng() * 0.6, k.rng() < 0.3 ? 'pine' : 'round'); } },
    chantier: { env: 'buildSite', W: 10, floorTex: 'gravel', floorTint: 0xc8b8a0, baseTex: 'concrete', baseTint: 0x8a867c, wallTex: 'concrete', wallTint: 0xb8b6ae, capTint: 0xd8a820, lineTint: 0xe8c020, archTint: 0xd8a820, neon: 0xffb020, obs: 0xe8c020, gy: -6,
      prop: function (k, x, y, z) { box(k, [2.4, 2.6, 6], [x, y + 1.3, z], [0xc8231e, 0x2a6a9a, 0xd8a820][(k.rng() * 3) | 0], { kind: 'far', tex: 'corrugated' }); } },
    docks: { env: 'buildDocks', W: 10, floorTex: 'concrete', floorTint: 0xb4aea4, baseTex: 'concrete', baseTint: 0x6a6660, wallTex: 'corrugated', wallTint: 0x5a6a7a, capTint: 0xe8c020, lineTint: 0xe8c020, archTint: 0x3a6a9a, neon: 0x3af0ff, obs: 0xc8231e, gy: -2.4,
      prop: function (k, x, y, z) { var n = 1 + (k.rng() * 3 | 0); for (var i = 0; i < n; i++) box(k, [2.5, 2.6, 6], [x, y + 1.3 + i * 2.6, z], [0xc8231e, 0x2a6a9a, 0x2a8a5a, 0xe8631c][(k.rng() * 4) | 0], { kind: 'far', tex: 'corrugated' }); } },
    toits: { env: 'buildRoofs', W: 10, floorTex: 'gravel', floorTint: 0xb0aaa0, baseTex: 'facadeNight', baseTint: 0xffffff, wallTex: 'brick', wallTint: 0xffffff, capTint: 0xa8a6a0, lineTint: 0xf2f2ea, archTint: 0x8a8e92, neon: 0xff5ad8, obs: 0xff8a20, gy: -40, night: true,
      prop: function (k, x, y, z, s, top) { if (k.rng() < 0.5) k.building(x + s * 6, z, 12, 12, -40, top - 6 - k.rng() * 14, true); } },
    rue: { env: 'buildRue', W: 10, floorTex: 'asphalt', floorTint: 0x9a9a9a, baseTex: 'concrete', baseTint: 0x5a5650, wallTex: 'concrete', wallTint: 0xb8b6ae, capTint: 0xc8231e, lineTint: 0xf2f2ea, archTint: 0x6a7076, neon: 0xffd23f, obs: 0x2a8ab8, gy: -6,
      prop: function (k, x, y, z, s, top) { if (k.rng() < 0.6) k.building(x + s * 8, z, 12, 10, y, top + 8 + k.rng() * 22, false); } },
    laverie: { env: 'buildLaverie', W: 9, floorTex: 'concrete', floorTint: 0xd8dce0, baseTex: 'concrete', baseTint: 0x6a6660, wallTex: 'metal', wallTint: 0x8a9aa8, capTint: 0x3a6ab0, lineTint: 0x3af0ff, archTint: 0x3a6ab0, neon: 0xff3ad8, obs: 0x3a8ae8, gy: -3, night: true,
      prop: function (k, x, y, z) { box(k, [1.6, 1.6, 1.6], [x, y + 0.8, z], 0xf2f2f2); box(k, [1.0, 0.05, 1.0], [x, y + 1.62, z], 0x2a2a2e); } },
    parking: { env: 'buildParking', W: 9, floorTex: 'concrete', floorTint: 0xa8a8a4, baseTex: 'concrete', baseTint: 0x6a6a6a, wallTex: 'concrete', wallTint: 0xb8b6ae, capTint: 0x2a5aa8, lineTint: 0xf2c230, archTint: 0x2a5aa8, neon: 0x3af0ff, obs: 0xf2c230, gy: -2,
      prop: function (k, x, y, z, s) { k.car(x, y, z, k.rng() * 6, [0xc8231e, 0x2a6a9a, 0xe8e4dc, 0x2a2a2a][(k.rng() * 4) | 0]); } },
    plage: { env: 'buildPlage', W: 9, floorTex: 'planks', floorTint: 0xe8d8b8, baseTex: 'planks', baseTint: 0x6a5a48, wallTex: 'planks', wallTint: 0xf2ece0, capTint: 0x2a8ab8, lineTint: 0x2a8ab8, archTint: 0x2a8ab8, neon: 0xffd23f, obs: 0xe8631c, gy: -2.6,
      prop: function (k, x, y, z) { box(k, [0.08, 2.2, 0.08], [x, y + 1.1, z], 0xe8e4dc, { kind: 'solid' }); box(k, [2.4, 0.15, 2.4], [x, y + 2.2, z], [0xe8631c, 0x2a8ab8, 0xffd23f][(k.rng() * 3) | 0]); } }
  };
  // ---------------- course recipes ----------------
  // S len | C deg R | U len dy (ramp) | J gap (launch) | B type n (obstacle block) | P len (boost straight)
  var RECIPES = {
    parc: [['S', 16], ['C', 90, 15], ['B', 'disc'], ['B', 'pistons', 4], ['C', -90, 14], ['V', 5], ['P', 10], ['U', 18, -4.2], ['B', 'risers', 5], ['C', -90, 16], ['J', 6], ['B', 'hammers', 3], ['C', 90, 14], ['S', 20], ['B', 'balls', 3], ['C', 90, 15], ['B', 'seesaw', 2], ['C', -90, 14], ['U', 12, 2.5], ['U', 14, -2.5], ['B', 'pistons', 5], ['C', -90, 16], ['P', 18]],
    chantier: [['S', 16], ['C', -90, 15], ['B', 'balls', 4], ['B', 'stompers', 5], ['C', 90, 14], ['J', 6], ['B', 'risers', 5], ['C', 90, 15], ['V', 6], ['B', 'doors', 4], ['U', 20, -5.1], ['C', -90, 15], ['B', 'hammers', 4], ['C', -90, 14], ['P', 16], ['B', 'trampo', 3], ['C', 90, 16], ['J', 6], ['B', 'disc'], ['C', 90, 14], ['P', 18]],
    docks: [['S', 16], ['C', 90, 16], ['B', 'seesaw', 3], ['C', -90, 15], ['P', 14], ['B', 'sweeper', 2], ['C', -90, 15], ['J', 6], ['B', 'pistons', 5], ['C', 90, 14], ['V', 5], ['U', 18, -4.2], ['B', 'trampo', 4], ['C', 90, 16], ['B', 'doors', 5], ['C', -90, 14], ['S', 16], ['B', 'sweeper', 3], ['C', -90, 15], ['P', 18]],
    toits: [['S', 16], ['C', -90, 15], ['B', 'trampo', 3], ['C', 90, 15], ['J', 6], ['B', 'hammers', 4], ['C', 90, 14], ['P', 14], ['B', 'risers', 6], ['C', -90, 15], ['J', 6], ['B', 'disc'], ['C', -90, 14], ['V', 6], ['U', 20, -5.1], ['B', 'hammers', 5], ['C', 90, 16], ['J', 6], ['P', 18]],
    rue: [['S', 16], ['C', 90, 15], ['B', 'balls', 4], ['C', -90, 15], ['B', 'doors', 4], ['C', -90, 14], ['J', 6], ['B', 'stompers', 5], ['C', 90, 15], ['P', 16], ['B', 'pistons', 6], ['C', 90, 14], ['V', 5], ['U', 18, -4.2], ['B', 'seesaw', 2], ['C', -90, 16], ['B', 'disc'], ['C', -90, 15], ['P', 18]],
    laverie: [['S', 14], ['C', 90, 13], ['B', 'disc'], ['V', 4], ['C', -90, 13], ['J', 6], ['B', 'pistons', 4], ['C', -90, 13], ['B', 'balls', 3], ['C', 90, 13], ['P', 14]],
    parking: [['S', 14], ['C', -90, 13], ['B', 'doors', 3], ['C', 90, 13], ['V', 4], ['U', 16, -3.4], ['B', 'seesaw', 2], ['C', 90, 13], ['J', 6], ['B', 'trampo', 3], ['C', -90, 13], ['P', 14]],
    plage: [['S', 14], ['V', 4], ['C', 90, 13], ['B', 'balls', 3], ['C', -90, 13], ['B', 'disc'], ['C', -90, 13], ['J', 6], ['B', 'seesaw', 2], ['C', 90, 13], ['P', 14]]
  };
  function build(id, bpm) {
    return function (ctx, bopts) {
      bopts = bopts || {};
      var L = LOOK[id], k = new Kit(ctx, { bpm: bpm, length: 400 });
      var st = THEMES[L.env](k);
      var th = {}; for (var a in L) th[a] = L[a];
      // pen (contract: puzzleArea, startGate, spawn) — built by the shared Course helper
      var c = new Course(k, { floor: { tex: th.floorTex, tint: th.floorTint }, base: { tex: th.baseTex, tint: th.baseTint, bottom: th.gy }, fence: 'jersey', truss: th.archTint, killY: st.killY });
      c.x = 0; c.top = 0; c.startPen({ tex: th.floorTex, tint: th.floorTint, wallTex: th.wallTex, wallTint: th.wallTint });
      var f = new Flow(k, th); f.z = c.z;
      RECIPES[id].forEach(function (r) {
        var SC = bopts.rhythm ? 1.15 : 1.0; // rhythm mode runs faster: longer straights, wider curves
        if (r[0] === 'S') f.straight(Math.round(r[1] * SC));
        else if (r[0] === 'P') f.straight(Math.round(r[1] * SC), { pad: r[1] * SC / 2, padSpeed: 11 });
        else if (r[0] === 'C') f.curve(r[1], r[2] * SC);
        else if (r[0] === 'U') f.ramp(r[1], r[2]);
        else if (r[0] === 'J') f.jump(r[1]);
        else if (r[0] === 'V') f.climb(r[1]);
        else if (r[0] === 'B') { if (bopts.rhythm) f.groove(26 * (r[2] || 1)); else f.block(r[1], (r[2] || 1) + (/^(sliders|sweeper|disc|seesaw|trampo|balls)$/.test(r[1]) ? 0 : 1), { combo: COMBO[r[1]] }); }
      });
      var fin = f.finish();
      k.length = f.dist;
      var killY = Math.min(st.killY, th.gy + 0.5);
      var inst = k.instance(c.spawn, fin, killY, { startGate: c.startGate, puzzleArea: c.puzzleArea }); inst.kit = k; inst.beatDeco = k.beatDeco || []; return inst;
    };
  }
  var DEFS = [
    ['parc', 126, 'Le Parc', 'grande', "Course de vitesse dans le jardin : pistons, barres au tempo, marteaux, chicane et le gouffre — tout tombe sur le beat."],
    ['chantier', 128, 'Le Chantier', 'grande', "Les écraseurs du chantier : blocs qui tombent en vague, portes qui sautent sur le tempo, marteaux de démolition, sauts au-dessus des fouilles."],
    ['docks', 124, 'Les Docks', 'grande', "Les quais à fond : portes de hangar sur le tempo, balayeuses géantes, pistons de grue, plateformes au-dessus de l'eau."],
    ['toits', 130, 'Les Toits', 'grande', "Sur les toits la nuit : sauts entre immeubles, gouffres à plateformes, marteaux et barres au tempo."],
    ['rue', 132, 'La Rue', 'grande', "La rue en rythme : chicanes à pleine vitesse, portes, écraseurs, pistons et balayeuses."],
    ['laverie', 130, 'La Laverie', 'petite', "Sprint dans la laverie : barres, pistons, écraseurs."],
    ['parking', 128, 'Le Parking', 'petite', "Sprint au parking : portes, balayeuses, saut, chicane."],
    ['plage', 124, 'La Plage', 'petite', "Sprint sur la jetée : marteaux, le gouffre, barres au tempo."]
  ];
  window.Levels = DEFS.map(function (d) { return { id: d[0], bpm: d[1], name: d[2], size: d[3], description: d[4], build: build(d[0], d[1]) }; });
})();
