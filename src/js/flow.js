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
    var sm = this.k.fsamp || (this.k.fsamp = []), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    for (var d = 0; d <= len; d += 2) sm.push({ x: this.x + sy * d, z: this.z + cy * d, y: this.y, w: this._wide || this.W, m: this._mode || 'g' });
  };
  // floor slab + base (local frame, from z0 to z1)
  F.slab = function (z0, z1, top) {
    var k = this.k, th = this.th, W = this.W;
    var fc = th.floorCols ? th.floorCols[(this._fc = (this._fc || 0) + 1) % th.floorCols.length] : th.floorTint;
    k.solid([W, 0.6, z1 - z0], [0, top - 0.3, (z0 + z1) / 2], fc, { tex: th.floorTex });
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
      if (!th.dream && !th.fun) k.lampPost(s * (W / 2 + 0.7), top, z, s, th.night);
      if (th.prop) for (var j = 0; j < 2; j++) { var sd = j ? 1 : -1; th.prop(k, sd * (W / 2 + 4 + k.rng() * 9), th.fun ? top : th.gy, z + k.rng() * 6, sd, top); }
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
    if (this.th.fun && !o.bare) { chevrons(this.k, 2.5, top, 3); if (len >= 14 && this.k.rng() < 0.45) rain(this, len, top); }
    if (!o.bare && len >= 14 && this.k.rng() < 0.45) { var gs = this.k.rng() < 0.5 ? -1 : 1; this.k.slowZone(gs * this.W / 4, len * 0.72, top, this.W / 2, 4); }
    if (!o.bare && len >= 8 && this.k.rng() < 0.95) { // physics junk to bump into / punch around
      var KS = this.dream ? ['balls', 'pins', 'balls'] : ['stack', 'barrels', 'pins', 'cones', 'balls', 'tires', 'wall', 'dominos'];
      var ks = KS[(this.k.rng() * KS.length) | 0], sd = this.k.rng() < 0.5 ? -1 : 1, lz = len * (0.3 + this.k.rng() * 0.3), lx = ks === 'wall' ? 0 : sd * Math.max(0, this.W / 2 - 1.6);
      var wp = this.k.tp(lx, lz); this.k.propSet(ks, wp[0], top, wp[1], this.yaw);
    }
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
      if (i % 2 === 0) { if (th.dream) th.prop(k, outer * (W / 2 + 5 + k.rng() * 6), th.gy, L / 2, outer, top); else if (th.fun) th.prop(k, outer * (W / 2 + 5 + k.rng() * 6), top, L / 2, outer, top); else k.lampPost(outer * (W / 2 + 0.8), top, L / 2, outer, th.night); }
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
    this.frame(); this._mode = 'void'; this.foot(len); this._mode = null;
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
    this._mode = 'void'; this.foot(gap); this._mode = null;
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
  // ---- fun pieces (classic mode): moving platforms, floating blocks, pinball, dropping tiles, a fork ----
  var VOIDS = /^(sliders|disc|seesaw|trampo|lift|blocks|tiles)$/;
  var FUNC = [0xff4f9a, 0xffd23f, 0x2ad0ff, 0x8a5cff, 0x3aea7a, 0xff8a1a];
  function wpAt(f, lx, lz, y, w) { var p = f.k.tp(lx, lz); f.k.route.push({ x: p[0], y: y + 2, z: p[1], w: w || 3, h: 4, d: w || 3, yaw: f.yaw, wp: true }); }
  function coin(k, x, y, z) { var T = k.T, m = new T.Mesh(k.geo('coin', function () { var g = new T.CylinderGeometry(0.38, 0.38, 0.09, 18); g.rotateX(Math.PI / 2); return g; }), k._coinM || (k._coinM = new T.MeshLambertMaterial({ color: 0xffc21a, emissive: 0xc87a00, emissiveIntensity: 0.5 })));
    m.position.set(x, y, z); k.root.add(m); (k.funSpin = k.funSpin || []).push({ m: m, ax: 'y', sp: 3, bob: 0.15, y0: y, ph: x + z }); }
  function chevrons(k, z, top, n) { for (var i = 0; i < n; i++) [-1, 1].forEach(function (s) { k.deco([0.28, 0.03, 1.3], [s * 0.45, top + 0.02, z + i * 1.6], 0xffffff, { rot: [0, s * 0.785, 0], kind: 'flat' }); }); }
  OBS.lift = function (f, n) { // moving staircase over the void: each step bobs on its own rhythm, the course ends higher
    var k = f.k, W = f.W, top = f.y, st = 0.75, sp = 3.4, len = 3 + n * sp + 4, C = k.C;
    f.slab(0, 3, top); f.walls(0, 3, top, 2.8);
    for (var i = 0; i < n; i++) {
      var z = 3 + i * sp + sp / 2, y = top + (i + 1) * st, x = (i % 2 ? 1 : -1) * W / 10;
      var m = k.kin([{ size: [W - 2.6, 0.5, 2.7], color: FUNC[i % FUNC.length], tex: 'fgDots' }, { size: [W - 2.4, 0.12, 0.25], off: [0, 0.27, -1.25], color: 0xffffff, emissive: 0.5 }], [x, y - 0.25, z]);
      m.body._ride = true;
      m.fn = LK.fPath(C, (function (x, y, z, ph) { return function (t) { return [x, y - 0.25 + Math.sin(t * 1.7 + ph) * 0.28, z, 0, 0, 0]; }; })(x, y, z, i * 1.4));
      wpAt(f, x, z, y);
    }
    var hy = top + n * st;
    f.slab(len - 4, len, hy); f.walls(len - 4, len, hy, 1.3);
    f.y = hy; return len;
  };
  OBS.blocks = function (f, n) { // floating question blocks over the void: hop hop hop, some slide
    var k = f.k, W = f.W, top = f.y, C = k.C, z = 3, s = 2.6, HS = [0, 0.6, 1.1, 0.5, 0, 0.8], XS = [0, -1, 1, 0, 1, -1];
    f.slab(0, 3, top); f.walls(0, 3, top, 2.8);
    for (var i = 0; i < n; i++) {
      z += 1.3 + s / 2; var y = top + HS[i % 6], x = XS[i % 6] * W / 5;
      if (i % 3 === 2) {
        var m = k.kin([{ size: [s, 1.2, s], color: 0xffffff, tex: 'qblock' }], [x, y - 0.6, z]); m.body._ride = true;
        m.fn = LK.fPath(C, (function (y, z, ph) { return function (t) { return [Math.sin(t * 1.3 + ph) * W / 4, y - 0.6, z, 0, 0, 0]; }; })(y, z, i));
        wpAt(f, 0, z, y);
      } else { k.solid([s, 1.2, s], [x, y - 0.6, z], 0xffffff, { tex: 'qblock' }); wpAt(f, x, z, y); }
      coin(k, x, y + 1.3, z);
      if (i % 2 === 0) k.deco([s * 1.5, 0.5, 0.5], [x + (i % 4 ? 2.4 : -2.4), y + 3.2, z], 0xd8642a, { tex: 'brick', kind: 'far' });
      z += s / 2;
    }
    z += 1.3; f.slab(z, z + 4, top); f.walls(z, z + 4, top, 1.3);
    return z + 4;
  };
  OBS.bumpers = function (f, n) { // pinball alley: spinning crosses, bouncy candy posts, triangles
    var k = f.k, W = f.W, top = f.y, len = n * 7 + 4;
    f.slab(0, len, top); f.walls(0, len, top, 2.8);
    for (var i = 0; i < n; i++) {
      var z = 2 + i * 7 + 3.5;
      [-1, 1].forEach(function (sd, j) { k.beatSweeper(sd * W / 4, z, top, 1.9, (i + j) % 2 ? 1 : -1, j * 0.5, FUNC[(i * 2 + j) % FUNC.length]); });
      [-1, 0, 1].forEach(function (c) {
        var bz = z + 3.5, x = c * W / 3 + (i % 2 ? 0.8 : -0.8);
        if (bz > len - 1.5) return;
        k.kin([{ cyl: true, r: 0.55, len: 1.6, seg: 16, rot: [Math.PI / 2, 0, 0], color: 0xffffff, tex: 'candy' }, { cyl: true, r: 0.62, len: 0.25, seg: 16, rot: [Math.PI / 2, 0, 0], off: [0, 0.9, 0], color: 0xffd23f, emissive: 0.3, nobody: true }], [x, top + 0.8, bz], { mat: 'bouncy' });
      });
    }
    return len;
  };
  OBS.tiles = function (f, n) { // checker of tiles over the void: they drop out in a rolling pattern
    var k = f.k, W = f.W, top = f.y, tw = W / 3 - 0.3, td = 2.6, sp = 3.0, len = 3 + n * sp + 3;
    f.slab(0, 3, top); f.walls(0, 3 + n * sp, top, 2.8);
    for (var r = 0; r < n; r++) for (var c = 0; c < 3; c++) {
      var x = (c - 1) * W / 3, z = 3 + r * sp + sp / 2, b = [x, top - 0.25, z], ph = ((c * 1.4 + r * 0.9) % 4);
      var m = k.kin([{ size: [tw, 0.5, td], color: (r + c) % 2 ? 0xff4f9a : 0x2ad0ff, tex: 'fgDots' }], b); m.body._ride = true;
      m.fn = k.fBeat(b, [0, -7, 0], [[0, 0], [2.5, 0], [2.8, 1], [3.7, 1], [3.95, 0], [4, 0]], 4, ph);
      if (c === 1) wpAt(f, 0, z, top, 4);
    }
    f.slab(len - 3, len, top); f.walls(len - 3, len, top, 1.3);
    return len;
  };
  OBS.split = function (f) { // the fork: left lane moving doors (safe), right lane sweepers + boosts (fast)
    var k = f.k, W = f.W, top = f.y, L = 26, len = L + 10, X = W / 2 + 0.5, Wo = 2 * W + 1, ft = f.th.floorTint;
    k.solid([Wo, 0.6, len], [0, top - 0.3, len / 2], f.th.floorCols ? f.th.floorCols[1] : ft, { tex: f.th.floorTex });
    [-1, 1].forEach(function (s) {
      k.solid([0.4, 2.8, len], [s * (W + 0.7), top + 1.4, len / 2], f.th.wallTint, { tex: f.th.wallTex });
      [0, len].forEach(function (zz) { k.solid([W / 2 + 0.6, 2.8, 0.4], [s * (W / 2 + 0.4 + (W / 2 + 0.6) / 2), top + 1.4, zz], f.th.wallTint, { tex: f.th.wallTex }); });
    });
    k.solid([1, 2.8, L], [0, top + 1.4, 5 + L / 2], f.th.capTint, { tex: 'candy' });
    k.sign(-X, top + 4.4, 4, 'TRANQUILLE', { w: 3, post: false, bg: '#2a8ab8' }); k.sign(X, top + 4.4, 4, 'RAPIDE', { w: 3, post: false, bg: '#ff3a6a' });
    for (var i = 0; i < 3; i++) { // left: sliding doors
      var z = 9 + i * 7, gw = 3, ww = W - gw, b = [-X - gw / 2, top + 1.3, z];
      var m = k.kin([{ size: [ww, 2.6, 0.6], color: FUNC[i], tex: 'fgPad' }], b);
      m.fn = k.fBeat(b, [gw, 0, 0], [[0, 0], [0.85, 0], [1.0, 1], [1.85, 1], [2, 0]], 2, i % 2);
    }
    [12, 24].forEach(function (z, i) { k.beatSweeper(X, z, top, W / 2 - 0.5, i ? 1 : -1, i * 0.5, FUNC[3 + i]); });
    [7, 18, 29].forEach(function (z) { k.boostPad(X, z, top, 3.4, 2.6, 13); });
    wpAt(f, 0, 1, top, 4); wpAt(f, -X, 6, top, 4); wpAt(f, -X, 5 + L / 2, top, 4); wpAt(f, -X, 5 + L - 1, top, 4);
    return len;
  };
  function axes(k) { var o = k.tp(0, 0), a = k.tp(1, 0), b = k.tp(0, 1); return { o: o, ex: [a[0] - o[0], a[1] - o[1]], ez: [b[0] - o[0], b[1] - o[1]] }; }
  function W2(A, lx, lz) { return [A.o[0] + A.ex[0] * lx + A.ez[0] * lz, A.o[1] + A.ex[1] * lx + A.ez[1] * lz]; }
  OBS.cannons = function (f, n) { // side cannons lob heavy balls across the lane on the beat
    var k = f.k, W = f.W, top = f.y, sp = 5, len = n * sp + 4, A = axes(k), P = k.bt(4), C = k.C;
    f.slab(0, len, top); f.walls(0, len, top, 2.8);
    for (var i = 0; i < n; i++) {
      var z = 3 + i * sp, sd = i % 2 ? 1 : -1, base = [sd * (W / 2 + 0.9), top + 1.3, z];
      var m = k.kin([{ cyl: true, r: 0.6, len: 1.8, seg: 14, rot: [0, Math.PI / 2, 0], color: 0x2a2a34 }, { cyl: true, r: 0.7, len: 0.3, seg: 14, rot: [0, Math.PI / 2, 0], off: [-sd * 0.8, 0, 0], color: FUNC[i % FUNC.length], emissive: 0.4, nobody: true }], base);
      var mouth = W2(A, sd * (W / 2 - 0.4), z), dir = [-sd * A.ex[0], -sd * A.ex[1]], pool = [0, 1].map(function (j) { var w = W2(A, sd * (W / 2 - 1.2 - j), z + 0.8); return k.prop('ball', w[0], top + 0.2, w[1], { s: 1.5, color: FUNC[(i + j + 2) % FUNC.length] }); });
      m.fn = (function (base, mouth, dir, pool, ph) { var last = -1, q = 0; return function (t, b) { b.position.set(base[0], base[1], base[2]);
        var cyc = Math.floor(t / P + ph); if (cyc !== last) { if (last >= 0) { var bl = pool[q++ % 2].body; bl.position.set(mouth[0], top + 1.4, mouth[1]); bl.velocity.set(dir[0] * 15, 2.5, dir[1] * 15); bl.angularVelocity.set(0, 0, 0); bl.wakeUp(); } last = cyc; } }; })(base, mouth, dir, pool, i / n);
    }
    return len;
  };
  function rain(f, len, top) { // a cloud tips beach balls and crates onto the lane, forever
    var k = f.k, W = f.W, A = axes(k), C = k.C, pool = [];
    for (var i = 0; i < 4; i++) { var w = W2(A, (k.rng() - 0.5) * (W - 3), 2 + k.rng() * (len - 4)); pool.push({ r: k.prop(i % 2 ? 'beach' : 'crate', w[0], top + 10 + i * 3, w[1], { s: i % 2 ? 1.8 : 1.1, color: FUNC[i] }), next: 0 }); }
    var cw = W2(A, 0, len / 2), cl = k.kin([{ size: [W + 2, 1.4, len * 0.7], color: 0xffffff, tex: 'fgDots' }], [0, top + 16, len / 2]);
    cl.fn = function (t, b) { b.position.set(0, top + 16 + Math.sin(t) * 0.3, len / 2);
      for (var i = 0; i < pool.length; i++) { var o = pool[i], bd = o.r.body; if (t > o.next || bd.position.y < top - 8) { o.next = t + 3 + ((i * 1.7 + t) % 2.5); var w = W2(A, (Math.random() - 0.5) * (W - 3), 2 + Math.random() * (len - 4)); bd.position.set(w[0], top + 15, w[1]); bd.velocity.set(0, -2, 0); bd.angularVelocity.set(Math.random() * 4, 0, Math.random() * 4); bd.wakeUp(); } } };
    k.sign(0, top + 4.4, 1, 'IL PLEUT DES TRUCS', { w: 3.4, post: false, bg: '#ff4f9a' });
  }
  var COMBO_F = { bumpers: 'cannons', blocks: 'hammers', lift: 'cannons', hammers: 'bumpers', balls: 'cannons', stompers: 'bumpers', pistons: 'cannons', doors: 'sweeper', sweeper: 'cannons', disc: 'hammers', cannons: 'sweeper' };
  var LABEL = { cannons: 'LES CANONS', lift: 'L\'ASCENSEUR', blocks: 'BLOCS SURPRISE', bumpers: 'LE FLIPPER', tiles: 'DALLES PIÉGÉES', split: 'DEUX CHEMINS', pistons: 'PISTONS', hammers: 'MARTEAUX', risers: 'BARRES : SAUTE EN RYTHME', stompers: 'ÉCRASEURS', sliders: 'LE GOUFFRE', sweeper: 'BALAYEUSES', chicane: 'CHICANE', doors: 'PORTES', disc: 'LE MANÈGE', seesaw: 'BASCULES', trampo: 'TRAMPOLINES', balls: 'BOULES' };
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
    if (this.th.obsCols) this.th.obs = this.th.obsCols[this.blocks % this.th.obsCols.length];
    var y0 = this.y, len = OBS[type](this, n);
    var yN = this.y; this.y = y0; this._mode = VOIDS.test(type) ? 'void' : null; this._wide = type === 'split' ? 2 * W + 2 : null;
    this.foot(len); this._mode = null; this._wide = null; this.y = yN; this.adv(len); top = this.y;
    if (o.combo && OBS[o.combo]) { // a second, different obstacle right after: read both before committing
      this.frame(); this.foot(3); this.slab(0, 3, top); this.walls(0, 3, top, 2.8); this.adv(3);
      this.frame(); var len2 = OBS[o.combo](this, 2); this.foot(len2); this.adv(len2);
    }
    // reward: checkpoint + boost (+ power-up)
    top = this.y; this.frame(); this.foot(10);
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
  // ================= DREAM worlds (rhythm mode): surreal floating courses, simple static obstacles, boost pads =================
  function dmat(k, col, em, o) { var key = col + ':' + (em || 0) + ':' + (o && o.tex || ''); k._dm = k._dm || {}; if (k._dm[key] && !(o && o.own)) return k._dm[key];
    var m = new k.T.MeshLambertMaterial({ color: col, emissive: em || 0x000000, emissiveIntensity: em ? 0.3 : 0 }); if (o && o.tex) { m.map = k.tex(o.tex); } if (o && o.op) { m.transparent = true; m.opacity = o.op; }
    if (!(o && o.own)) k._dm[key] = m; return m; }
  function dmesh(k, geo, mat, x, y, z, glow) { var m = new k.T.Mesh(geo, mat); m.position.set(x, y, z); k.root.add(m); if (glow) (k.beatDeco = k.beatDeco || []).push({ m: m, kind: 'glow', ph: k.rng(), y0: y }); return m; }
  function dice(k) { if (k._dice) return k._dice; var cv = document.createElement('canvas'); cv.width = cv.height = 128; var g = cv.getContext('2d'); g.fillStyle = '#f6f4ef'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#15171a';
    [[32, 32], [96, 32], [32, 64], [96, 64], [32, 96], [96, 96]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 11, 0, 6.283); g.fill(); }); var t = new k.T.CanvasTexture(cv); k._dice = new k.T.MeshLambertMaterial({ map: t }); return k._dice; }
  var DP = { // prop painters (local coords; x outside the lane, y = track top)
    cloud: function (k, x, y, z, warm) { var T = k.T, g = new T.Group(), n = 5 + (k.rng() * 4 | 0); for (var i = 0; i < n; i++) { var r = 1.6 + k.rng() * 2.4, m = new T.Mesh(new T.SphereGeometry(r, 10, 8), dmat(k, i % 3 ? 0xffffff : (warm ? 0xffc8a8 : 0xdde8ff), warm ? 0x402010 : 0)); m.position.set((k.rng() - 0.5) * 7, (k.rng() - 0.3) * 2.2, (k.rng() - 0.5) * 4); g.add(m); } g.position.set(x, y + 6 + k.rng() * 10, z); k.root.add(g); },
    checkWave: function (k, x, y, z, tex) { var m = dmesh(k, new k.T.SphereGeometry(9 + k.rng() * 8, 16, 8, 0, 6.283, 0, Math.PI / 2), dmat(k, 0xffffff, 0, { tex: tex }), x, y - 14 - k.rng() * 6, z); m.scale.y = 0.35; },
    cube: function (k, x, y, z, tex) { var s = 1.5 + k.rng() * 2.5, m = dmesh(k, new k.T.BoxGeometry(s, s, s), dmat(k, 0xffffff, 0, { tex: tex }), x, y + 3 + k.rng() * 9, z); m.rotation.set(k.rng(), k.rng(), k.rng()); },
    door: function (k, x, y, z) { var T = k.T, g = new T.Group(), mt = dmat(k, 0xffffff, 0, { tex: 'porcelain' }); [[-1.4, 0], [1.4, 0]].forEach(function (p) { var w = new T.Mesh(new T.BoxGeometry(1.2, 5, 0.6), mt); w.position.set(p[0], 2.5, 0); g.add(w); }); var t = new T.Mesh(new T.BoxGeometry(4, 1.2, 0.6), mt); t.position.y = 5.6; g.add(t);
      var sky = new T.Mesh(new T.PlaneGeometry(1.6, 4.4), dmat(k, 0x8ac8ff, 0x3a7ad8)); sky.position.set(0, 2.2, 0.31); g.add(sky); g.position.set(x, y - 0.1, z); g.rotation.y = (k.rng() - 0.5) * 1.2; k.root.add(g); (k.beatDeco = k.beatDeco || []).push({ m: sky, kind: 'glow', ph: k.rng() }); },
    stairs: function (k, x, y, z, col) { var n = 10 + (k.rng() * 10 | 0), a0 = k.rng() * 6.28, mt = dmat(k, col || 0xf2f6ff, 0, { tex: col ? null : 'cloudFloor' }); for (var i = 0; i < n; i++) { var a = a0 + i * 0.32, m = dmesh(k, new k.T.BoxGeometry(1.8, 0.25, 0.8), mt, x + Math.cos(a) * 3, y + i * 0.55, z + Math.sin(a) * 3); m.rotation.y = -a; } },
    die: function (k, x, y, z) { var s = 1.4 + k.rng() * 2, m = dmesh(k, new k.T.BoxGeometry(s, s, s), dice(k), x, y + s / 2 + k.rng() * 6, z); m.rotation.set(k.rng() * 0.8, k.rng() * 3, k.rng() * 0.8); },
    pawn: function (k, x, y, z) { var mt = dmat(k, 0xd81e1e, 0x400000); dmesh(k, new k.T.ConeGeometry(0.9, 2.6, 16), mt, x, y + 1.3, z, true); dmesh(k, new k.T.SphereGeometry(0.55, 12, 10), mt, x, y + 2.9, z); },
    arches: function (k, x, y, z) { var T = k.T, mt = dmat(k, 0xc89a90, 0, { tex: 'marble' }); [-1, 1].forEach(function (s) { dmesh(k, new T.CylinderGeometry(0.4, 0.45, 6, 12), mt, x, y + 3, z + s * 2.2); }); var a = dmesh(k, new T.TorusGeometry(2.2, 0.35, 8, 20, Math.PI), mt, x, y + 6, z); a.rotation.y = Math.PI / 2; },
    clock: function (k, x, y, z) { var T = k.T, g = new T.Group(), wood = dmat(k, 0xc89a3a, 0x302000); var b = new T.Mesh(new T.BoxGeometry(1.1, 3.4, 0.7), wood); b.position.y = 1.7; g.add(b); var f = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.05, 20), dmat(k, 0xffffff, 0x404040)); f.rotation.x = Math.PI / 2; f.position.set(0, 2.7, 0.37); g.add(f);
      var h = new T.Mesh(new T.BoxGeometry(0.04, 0.34, 0.02), dmat(k, 0x15171a)); h.position.set(0, 2.82, 0.41); h.rotation.z = k.rng() * 6; g.add(h); g.position.set(x, y, z); k.root.add(g); },
    sand: function (k, x, y, z) { var T = k.T, gl = dmat(k, 0xffffff, 0, { op: 0.35 }), w = dmat(k, 0xc89a3a); dmesh(k, new T.CylinderGeometry(0.9, 0.9, 0.15, 14), w, x, y + 0.07, z); dmesh(k, new T.CylinderGeometry(0.9, 0.9, 0.15, 14), w, x, y + 2.6, z); dmesh(k, new T.ConeGeometry(0.75, 1.2, 14), gl, x, y + 1.95, z).rotation.x = Math.PI; dmesh(k, new T.ConeGeometry(0.75, 1.2, 14), gl, x, y + 0.75, z); dmesh(k, new T.ConeGeometry(0.5, 0.5, 14), dmat(k, 0xff7ac8, 0x401030), x, y + 0.4, z, true); },
    eye: function (k, x, y, z) { var T = k.T, r = 0.8 + k.rng() * 1.4, g = new T.Group(); g.add(new T.Mesh(new T.SphereGeometry(r, 16, 12), dmat(k, 0xffffff, 0x202020))); var ir = new T.Mesh(new T.CircleGeometry(r * 0.45, 20), dmat(k, 0x2a7ae8, 0x1040a0)); ir.position.z = r * 0.99; g.add(ir); var pu = new T.Mesh(new T.CircleGeometry(r * 0.2, 16), dmat(k, 0x05060a)); pu.position.z = r * 1.0; g.add(pu);
      g.position.set(x, y + 4 + k.rng() * 8, z); g.lookAt(0, y + 1, z - 8); k.root.add(g); (k.beatDeco = k.beatDeco || []).push({ m: ir, kind: 'glow', ph: k.rng() }); },
    mushroom: function (k, x, y, z) { var T = k.T, s = 0.8 + k.rng() * 1.2; dmesh(k, new T.CylinderGeometry(0.35 * s, 0.5 * s, 2.2 * s, 12), dmat(k, 0xf0e0c8), x, y + 1.1 * s, z); var c = dmesh(k, new T.SphereGeometry(1.6 * s, 16, 10, 0, 6.283, 0, Math.PI / 2), dmat(k, 0xd81e2a, 0x400000), x, y + 2.1 * s, z, true); c.scale.y = 0.6; for (var i = 0; i < 6; i++) { var a = i * 1.05; dmesh(k, new T.SphereGeometry(0.2 * s, 8, 6), dmat(k, 0xffffff), x + Math.cos(a) * s, y + 2.6 * s, z + Math.sin(a) * s); } },
    cypress: function (k, x, y, z) { var s = 1 + k.rng(); dmesh(k, new k.T.ConeGeometry(0.9 * s, 7 * s, 10), dmat(k, 0x1f4a2a), x, y + 3.5 * s, z); },
    drop: function (k, x, y, z) { var m = dmesh(k, new k.T.SphereGeometry(0.6 + k.rng() * 0.8, 14, 10), dmat(k, 0xbfe8ff, 0x203040, { op: 0.45 }), x, y + 5 + k.rng() * 9, z, true); m.scale.y = 1.4; },
    balloon: function (k, x, y, z) { var r = 1.4 + k.rng(); dmesh(k, new k.T.SphereGeometry(r, 16, 12), dmat(k, 0xff7ac8, 0x401030), x, y + 8 + k.rng() * 6, z, true); },
    turbine: function (k, x, y, z) { var T = k.T, H = 14 + k.rng() * 6, mt = dmat(k, 0xf4f4f0); dmesh(k, new T.CylinderGeometry(0.25, 0.45, H, 10), mt, x, y + H / 2 - 2, z); dmesh(k, new T.CylinderGeometry(0.5, 0.5, 0.6, 10), dmat(k, 0xe8a020), x, y - 1.7, z);
      var hub = new T.Group(); hub.position.set(x, y + H - 2, z + 0.4); for (var i = 0; i < 3; i++) { var b = new T.Mesh(new T.BoxGeometry(0.35, 7, 0.08), mt); b.position.y = 3.5; var p = new T.Group(); p.rotation.z = i * 2.094 + k.rng(); p.add(b); hub.add(p); } k.root.add(hub); },
    monolith: function (k, x, y, z) { var m = dmesh(k, new k.T.BoxGeometry(3, 7, 1.2), dmat(k, 0x1a1614, 0x000000), x, y + 3, z); m.rotation.set(0.08, k.rng() * 3, 0.06); },
    hill: function (k, x, y, z) { var m = dmesh(k, new k.T.SphereGeometry(10 + k.rng() * 10, 16, 8, 0, 6.283, 0, Math.PI / 2), dmat(k, 0x7aa04a, 0, { tex: 'grass' }), x, y - 6, z); m.scale.y = 0.4; }
  };
  function skyOf(o) { return { seed: o.seed, fogNear: 90, fogFar: 380, pano: { skyTop: o.top, skyMid: o.mid, horizon: o.hz, fog: o.fog || o.hz, zenith: o.zen || o.top, ground: o.ground || 0x000000, sun: o.sun || { color: 0xfff0d0, y: 300, r: 20, glow: 600 }, clouds: o.clouds == null ? 30 : o.clouds, cloudLight: o.cl || 0xffffff, cloudDark: o.cd || 0xd0c0c8, stars: o.stars || 0, layers: o.layers || [] },
    hemiSky: o.hemi || 0xf0f0ff, hemiGround: o.hemiG || 0x8090b0, hemiI: 0.95, sun: 0xfff4e8, sunI: 0.85, sunDir: [-0.4, 0.8, -0.45] }; }
  function DTH(o) { var th = { dream: true, W: 10, floorTex: o.floor, floorTint: 0xffffff, baseTex: o.base || o.floor, baseTint: o.baseTint || 0xffffff, wallTex: o.wall || o.floor, wallTint: 0xffffff, capTint: o.cap, lineTint: o.line || 0xffffff, archTint: o.arch || 0xf2f2f2, neon: o.neon, obs: o.obs, gy: -3, sky: o.sky, props: o.props, world: o.world, name: o.name };
    th.prop = function (k, x, y, z, sd, top) { if (k.rng() < 0.15) return; var list = o.props, pk = list[(k.rng() * list.length) | 0]; DP[pk](k, x + sd * k.rng() * 8, top, z, o.ptex); }; return th; }
  var DREAM = {
    parc: DTH({ name: 'Damier Rouge', floor: 'checkRed', cap: 0xc8202a, neon: 0xff3a4a, obs: 0xc8202a, ptex: 'checkRed', props: ['cloud', 'cloud', 'checkWave', 'cube'],
      sky: skyOf({ seed: 101, top: 0x2a4a9a, mid: 0x6a8ad0, hz: 0xf0c8b0, cl: 0xffe0d0, cd: 0xe89a80, clouds: 40 }) }),
    chantier: DTH({ name: 'Porcelaine', floor: 'checkBW', wall: 'porcelain', cap: 0x1e3a8a, neon: 0x3a7ad8, obs: 0x1e3a8a, ptex: 'checkBW', props: ['cube', 'door', 'stairs', 'cloud'],
      sky: skyOf({ seed: 102, top: 0x2a6ac8, mid: 0x6aa8e8, hz: 0xd8ecff, clouds: 26 }) }),
    docks: DTH({ name: 'Cosmos', floor: 'marble', cap: 0xc8a030, neon: 0xffd23f, obs: 0xc8a030, props: ['arches', 'arches', 'clock', 'sand'], world: 'earth',
      sky: skyOf({ seed: 103, top: 0x02030a, mid: 0x05081a, hz: 0x101830, fog: 0x0a0e20, zen: 0x000000, clouds: 0, stars: 900, sun: { color: 0xfff0d0, y: 200, r: 10, glow: 200 }, hemi: 0xc8c8ff, hemiG: 0x303040 }) }),
    toits: DTH({ name: 'Escalier Céleste', floor: 'cloudFloor', cap: 0xd81e1e, neon: 0x3fe0ff, obs: 0xd81e1e, props: ['stairs', 'stairs', 'die', 'pawn', 'cloud'],
      sky: skyOf({ seed: 104, top: 0x0a1a6a, mid: 0x2a4ab0, hz: 0x8ab0f0, cl: 0xe0f0ff, cd: 0x8aa0d0, clouds: 34 }) }),
    rue: DTH({ name: 'Surréaliste', floor: 'checkBW', base: 'grass', wall: 'checkBW', cap: 0xd81e5a, neon: 0xff5aa8, obs: 0xd81e2a, props: ['eye', 'mushroom', 'cypress', 'clock', 'drop', 'balloon', 'sand'],
      sky: skyOf({ seed: 105, top: 0x1a5ad8, mid: 0x4a8ae8, hz: 0xd0e8ff, clouds: 34 }) }),
    laverie: DTH({ name: 'Les Collines', floor: 'grass', wall: 'checkBW', cap: 0x1a1614, neon: 0xe8a020, obs: 0x1a1614, props: ['turbine', 'monolith', 'hill', 'hill', 'cloud'],
      sky: skyOf({ seed: 106, top: 0x2a5ab8, mid: 0x7aa0d8, hz: 0xf0dcc0, cl: 0xfff0e0, cd: 0xc8a890, clouds: 40, layers: [{ type: 'hills', color: 0x7aa04a, haze: 0.4, base: 2, h: 60 }] }) }),
    parking: DTH({ name: 'Damier Rose', floor: 'checkPink', wall: 'checkPink', cap: 0xff2b8a, neon: 0xff5aa8, obs: 0xff2b8a, ptex: 'checkPink', props: ['eye', 'balloon', 'cube', 'drop', 'cloud'],
      sky: skyOf({ seed: 107, top: 0x6a3ad8, mid: 0xb07ae8, hz: 0xffd0e8, cl: 0xffe8f4, cd: 0xe8a0c8, clouds: 34 }) }),
    plage: DTH({ name: 'Mer de Nuages', floor: 'cloudFloor', cap: 0x2a8ab8, neon: 0x3fe0ff, obs: 0x2a8ab8, props: ['cloud', 'cloud', 'die', 'stairs', 'pawn'],
      sky: skyOf({ seed: 108, top: 0x1a3a9a, mid: 0x4a7ad8, hz: 0xc8e0ff, clouds: 44 }) })
  };
  function dreamWorld(k, th) {
    k.env(th.sky);
    var T = k.T, mid = k.length / 2;
    // a sea of clouds far below
    if (th.world !== 'earth') { // a sea of clouds far below, tinted by the sky
      var sea = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshBasicMaterial({ color: th.sky.pano.skyMid, map: k.tex('cloudFloor'), fog: false })); sea.material.map = sea.material.map.clone(); sea.material.map.needsUpdate = true; sea.material.map.repeat.set(20, 20);
      sea.rotation.x = -Math.PI / 2; sea.position.set(0, -45, mid); sea.userData.noCamBlock = true; k.root0.add(sea);
      for (var c = 0; c < 26; c++) DP.cloud(k, (k.rng() - 0.5) * 240, -30 + k.rng() * 20, mid + (k.rng() - 0.5) * 300, th.sky.pano.cloudDark !== 0xd0c0c8);
    }
    if (th.world === 'earth') { // a planet hanging in space
      var cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; var g = cv.getContext('2d'), r = k.rng; g.fillStyle = '#1e4aa8'; g.fillRect(0, 0, 512, 256);
      for (var i = 0; i < 40; i++) { g.fillStyle = i % 3 ? '#3a8a4a' : '#c8a860'; g.beginPath(); g.ellipse(r() * 512, 40 + r() * 176, 20 + r() * 60, 10 + r() * 30, r() * 3, 0, 6.283); g.fill(); }
      for (i = 0; i < 50; i++) { g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(r() * 512, r() * 256, 20 + r() * 50, 4 + r() * 8, 0, 0, 6.283); g.fill(); }
      var e = new T.Mesh(new T.SphereGeometry(70, 32, 20), new T.MeshLambertMaterial({ map: new T.CanvasTexture(cv), emissive: 0x0a1a40, emissiveIntensity: 0.5, fog: false }));
      e.position.set(-170, 10, mid); e.userData.noCamBlock = true; k.root0.add(e);
    }
    return { killY: -10 };
  }
  // simple static obstacles for the dream courses (nothing moves: jump, dodge, read the line)
  F.simple = function (kind, n) {
    var k = this.k, W = this.W, th = this.th, top = this.y, col = th.obs, sp = 6, len = n * sp + 6;
    this.frame(); this.foot(len);
    if (kind !== 'holes') { this.slab(0, len, top); this.walls(0, len, top); }
    k.boostPad(0, 2, top, 4, 2.6, 11);
    for (var i = 0; i < n; i++) {
      var z = 6 + i * sp, s = i % 2 ? 1 : -1;
      if (kind === 'hurdles') { k.solid([W, 0.45, 0.5], [0, top + 0.225, z], col, {}); k.deco([W, 0.08, 0.52], [0, top + 0.47, z], 0xffffff); }
      else if (kind === 'pillars') { for (var j = 0; j < 2; j++) { var x = ((i + j) % 3 - 1) * W / 3; k.solid([1.1, 3, 1.1], [x, top + 1.5, z + j * 2.5], th.archTint, { tex: th.wallTex }); } }
      else if (kind === 'slalom') { k.solid([W * 0.55, 1.6, 0.8], [s * W * 0.225, top + 0.8, z], col, { tex: th.wallTex }); }
      else if (kind === 'holes') { k.solid([W, 0.6, sp - 2.4], [0, top - 0.3, z - 1.2 - (sp - 2.4) / 2 + 1.2], th.floorTint, { tex: th.floorTex }); k.boostPad(0, z - 2.2, top, W - 2, 1.6, 10.5, { vy: 6.5 }); }
      else if (kind === 'steps') { k.solid([W, 0.5 * ((i % 3) + 1), 2.2], [0, top + 0.25 * ((i % 3) + 1), z], col, { tex: th.floorTex }); }
    }
    if (kind === 'holes') { k.solid([W, 0.6, 4], [0, top - 0.3, 2], th.floorTint, { tex: th.floorTex }); k.solid([W, 0.6, 4], [0, top - 0.3, len - 2], th.floorTint, { tex: th.floorTex }); }
    this.adv(len);
  };
  var RECIPES_R = {
    parc: [['S', 14], ['O', 'hurdles', 3], ['C', 90, 16], ['P', 14], ['O', 'pillars', 3], ['C', -90, 15], ['G', 1], ['J', 7], ['C', -90, 16], ['O', 'holes', 3], ['V', 5], ['U', 18, -4.2], ['C', 90, 15], ['O', 'slalom', 4], ['P', 16], ['C', 90, 16], ['G', 1], ['S', 10]],
    chantier: [['S', 14], ['O', 'slalom', 4], ['C', -90, 15], ['O', 'steps', 3], ['P', 14], ['C', 90, 15], ['G', 1], ['V', 6], ['U', 20, -5.1], ['C', 90, 15], ['O', 'holes', 3], ['J', 6], ['C', -90, 15], ['O', 'pillars', 3], ['P', 14], ['C', -90, 14], ['O', 'hurdles', 4], ['S', 10]],
    docks: [['S', 14], ['O', 'pillars', 4], ['C', 90, 16], ['P', 16], ['O', 'hurdles', 3], ['C', -90, 15], ['J', 7], ['G', 1], ['C', -90, 15], ['V', 5], ['U', 18, -4.2], ['O', 'slalom', 4], ['C', 90, 16], ['O', 'holes', 3], ['C', 90, 15], ['P', 14], ['S', 10]],
    toits: [['S', 14], ['O', 'steps', 3], ['C', -90, 15], ['O', 'holes', 4], ['C', 90, 15], ['P', 14], ['V', 6], ['U', 20, -5.1], ['C', 90, 14], ['G', 1], ['J', 7], ['C', -90, 15], ['O', 'slalom', 4], ['O', 'hurdles', 3], ['C', -90, 15], ['P', 16], ['S', 10]],
    rue: [['S', 14], ['O', 'slalom', 3], ['C', 90, 15], ['O', 'hurdles', 3], ['P', 14], ['C', -90, 15], ['O', 'pillars', 4], ['J', 6], ['C', -90, 14], ['G', 1], ['V', 5], ['U', 18, -4.2], ['C', 90, 15], ['O', 'holes', 3], ['C', 90, 15], ['P', 16], ['S', 10]],
    laverie: [['S', 12], ['O', 'hurdles', 3], ['C', 90, 13], ['O', 'pillars', 3], ['P', 12], ['C', -90, 13], ['J', 6], ['V', 4], ['C', -90, 13], ['O', 'holes', 2], ['C', 90, 13], ['P', 12]],
    parking: [['S', 12], ['O', 'slalom', 3], ['C', -90, 13], ['O', 'steps', 3], ['C', 90, 13], ['G', 1], ['C', 90, 13], ['O', 'holes', 3], ['J', 6], ['C', -90, 13], ['P', 12]],
    plage: [['S', 12], ['O', 'holes', 3], ['C', 90, 13], ['V', 4], ['U', 16, -3.4], ['O', 'pillars', 3], ['C', -90, 13], ['P', 12], ['O', 'hurdles', 3], ['C', -90, 13], ['J', 6], ['C', 90, 13], ['P', 12]]
  };
  // ---------------- party look (classic mode): candy-coloured urban obstacle course on a terraformed island ----------------
  function FL(o) { return o; }
  var FUN = {
    parc: FL({ name: 'Parc Bonbon', floors: [0x3a8cff, 0x9a5cff, 0xff4f9a, 0x2ad0ff], wall: 0xff3a8a, cap: 0xffd23f, base: 0x7a4ad8, low: 0x9be35a, mid: 0x6fd04a, high: 0x3fae3a, peak: 0xfff27a, hill: 14, scatter: 'tree', water: 0xff7ad8,
      sky: [0x3a9aff, 0x8ad0ff, 0xffe4f4], city: [0xffb0d8, 0xa8c8ff, 0xfff0a0] }),
    chantier: FL({ name: 'Chantier Pop', floors: [0xffb81a, 0x2a8cff, 0xff6a2a, 0x3aea7a], wall: 0x2a5aff, cap: 0xffe14a, base: 0xff6a2a, low: 0xffc070, mid: 0xf09a50, high: 0xd8704a, peak: 0xfff0c0, hill: 16, scatter: 'rock', water: 0x3ad8ff,
      sky: [0x4aa0ff, 0x9ad4ff, 0xfff0d0], city: [0xffc890, 0x9ab8ff, 0xffe070] }),
    docks: FL({ name: 'Port Acidulé', floors: [0x2ad0ff, 0x3a6aff, 0xff5ac8, 0xffd23f], wall: 0xff4f9a, cap: 0xffffff, base: 0x2a6aff, low: 0x7af0c8, mid: 0x4ad0b0, high: 0x2a9aa0, peak: 0xffffff, hill: 12, scatter: 'palm', water: 0x3ad8ff,
      sky: [0x2a8cff, 0x7ac8ff, 0xe8fff8], city: [0x8af0e0, 0xffa8d8, 0xb0c0ff] }),
    toits: FL({ name: 'Toits Arc-en-ciel', floors: [0xff5ac8, 0x9a5cff, 0x3a8cff, 0xffb81a], wall: 0xffd23f, cap: 0xff3a8a, base: 0x6a3ae0, low: 0xd8a0ff, mid: 0xb87aff, high: 0x8a5ae0, peak: 0xffe0ff, hill: 20, scatter: 'rock', water: 0xff9ae8,
      sky: [0x6a7aff, 0xffa8e0, 0xffe0b0], city: [0xd0a8ff, 0xffb0c8, 0xa8d8ff] }),
    rue: FL({ name: 'Rue Pop', floors: [0xff3a6a, 0x2ad0ff, 0xffb81a, 0x8a5cff], wall: 0x7a3aff, cap: 0xffd23f, base: 0x2a5aff, low: 0xc8ff3a, mid: 0x9ae02a, high: 0x6ac020, peak: 0xffff9a, hill: 14, scatter: 'tree', water: 0xff6ad8,
      sky: [0x3a8cff, 0x9ad8ff, 0xfff0e8], city: [0xffa0c0, 0xa0b8ff, 0xffe08a] }),
    laverie: FL({ name: 'Laverie Bulles', floors: [0x7ad8ff, 0xff9ad8, 0x9a8cff, 0x3aea9a], wall: 0x3a8aff, cap: 0xffffff, base: 0x3a6ad8, low: 0xa8f0d0, mid: 0x7ad8b0, high: 0x4ab890, peak: 0xffffff, hill: 10, scatter: 'tree', water: 0x7ae0ff,
      sky: [0x5ab0ff, 0xb0e0ff, 0xf8fcff], city: [0xc0e8ff, 0xffc8e8, 0xd8d0ff] }),
    parking: FL({ name: 'Parking Fluo', floors: [0x2affb0, 0xff5ac8, 0xffd23f, 0x2ab0ff], wall: 0x1a6aff, cap: 0xff5ac8, base: 0x1a4ac8, low: 0xffa84a, mid: 0xff8a3a, high: 0xe0602a, peak: 0xfff0a0, hill: 14, scatter: 'cactus', water: 0x2ae0ff,
      sky: [0x2a9aff, 0x90d0ff, 0xfff4d8], city: [0xffd0a0, 0xa0ffd8, 0xffa8d0] }),
    plage: FL({ name: 'Plage Sorbet', floors: [0xffd88a, 0x2ad0ff, 0xff7aa8, 0x7af07a], wall: 0x2ab0ff, cap: 0xffffff, base: 0xff7aa8, low: 0xfff0a0, mid: 0xffd870, high: 0x7ad85a, peak: 0x4ab84a, hill: 10, scatter: 'palm', water: 0x2ae0ff,
      sky: [0x2aa0ff, 0x8ad8ff, 0xfff8e0], city: [0xffe0a0, 0xa0e8ff, 0xffb8c8] })
  };
  var RECIPES_F = {
    parc: [['S', 14], ['B', 'bumpers', 2], ['C', 90, 15], ['B', 'lift', 4], ['B', 'blocks', 6], ['C', -90, 14], ['B', 'split'], ['J', 6], ['B', 'hammers', 3], ['C', -90, 15], ['B', 'tiles', 4], ['B', 'disc'], ['C', 90, 14], ['B', 'cannons', 4], ['U', 14, 2.4], ['B', 'blocks', 7], ['B', 'lift', 5], ['S', 10]],
    chantier: [['S', 14], ['B', 'stompers', 4], ['C', -90, 15], ['B', 'lift', 5], ['B', 'balls', 4], ['C', 90, 14], ['B', 'split'], ['B', 'blocks', 6], ['C', 90, 15], ['B', 'tiles', 5], ['J', 6], ['B', 'cannons', 4], ['C', -90, 15], ['B', 'lift', 6], ['B', 'sweeper', 2], ['S', 10]],
    docks: [['S', 14], ['B', 'tiles', 4], ['C', 90, 16], ['B', 'seesaw', 3], ['B', 'bumpers', 2], ['C', -90, 15], ['B', 'split'], ['B', 'blocks', 6], ['C', -90, 15], ['B', 'sliders'], ['B', 'lift', 4], ['C', 90, 14], ['B', 'cannons', 4], ['B', 'tiles', 6], ['S', 10]],
    toits: [['S', 14], ['B', 'blocks', 6], ['C', -90, 15], ['B', 'doors', 3], ['B', 'lift', 4], ['C', 90, 15], ['B', 'cannons', 3], ['B', 'split'], ['C', 90, 14], ['B', 'blocks', 8], ['J', 7], ['B', 'hammers', 3], ['C', -90, 15], ['B', 'tiles', 5], ['B', 'lift', 6], ['S', 10]],
    rue: [['S', 14], ['B', 'split'], ['C', 90, 15], ['B', 'cannons', 3], ['B', 'blocks', 5], ['C', -90, 15], ['B', 'bumpers', 2], ['B', 'lift', 4], ['C', -90, 14], ['B', 'tiles', 4], ['J', 6], ['B', 'split'], ['C', 90, 15], ['B', 'stompers', 4], ['B', 'lift', 5], ['S', 10]],
    laverie: [['S', 12], ['B', 'bumpers', 2], ['C', 90, 13], ['B', 'tiles', 3], ['B', 'lift', 4], ['C', -90, 13], ['B', 'blocks', 5], ['S', 8]],
    parking: [['S', 12], ['B', 'split'], ['C', -90, 13], ['B', 'blocks', 5], ['B', 'lift', 4], ['C', 90, 13], ['B', 'bumpers', 2], ['S', 8]],
    plage: [['S', 12], ['B', 'trampo', 3], ['C', 90, 13], ['B', 'tiles', 4], ['B', 'blocks', 5], ['C', -90, 13], ['B', 'lift', 4], ['S', 8]]
  };
  function funWorld(k, U) {
    k.env({ seed: 300 + U.name.length, fogNear: 180, fogFar: 600,
      pano: { skyTop: U.sky[0], skyMid: U.sky[1], horizon: U.sky[2], fog: U.sky[2], zenith: U.sky[0], ground: U.low, sun: { color: 0xfff4e0, y: 360, r: 24, glow: 520 }, clouds: 30, cloudDark: 0xd8e4f4,
        layers: [{ type: 'city', color: U.city[0], haze: 0.55, base: -2, h: 170, windows: 0xffffff, lit: 0.12 }, { type: 'city', color: U.city[1], haze: 0.35, base: 4, h: 120, windows: 0xffffff, lit: 0.1, wmin: 40, wmax: 100 }, { type: 'hills', color: U.mid, haze: 0.3, base: 6, h: 60 }] },
      hemiSky: 0xe8f0ff, hemiGround: U.mid, hemiI: 0.62, sun: 0xfff2e0, sunI: 0.8, sunDir: [-0.45, 0.8, -0.4] });
    return { killY: -9 };
  }
  function funProp(U) { // candy-urban painters beside the lane (local coords, y = track level)
    return function (k, x, y, z, sd, top) {
      var T = k.T, r = k.rng(), c = FUNC[(k.rng() * FUNC.length) | 0];
      if (r < 0.3) { var h = 3 + k.rng() * 5; [0, 1, 2].forEach(function (i) { k.deco([1.2, h / 3, 1.2], [x, y + h / 6 + i * h / 3, z], FUNC[(i + (r * 10 | 0)) % FUNC.length], { kind: 'far', tex: 'fgPad' }); }); k.deco([1.6, 0.3, 1.6], [x, y + h + 0.15, z], 0xffffff, { kind: 'far' }); }
      else if (r < 0.55) { // propeller on a pole
        k.deco([0.35, 6, 0.35], [x, y + 3, z], 0xffffff, { kind: 'far', tex: 'candy' });
        var g = new T.Group(), mt = k._propM || (k._propM = new T.MeshLambertMaterial({ color: 0xffd23f }));
        for (var i = 0; i < 3; i++) { var b = new T.Mesh(k.geo('pblade', function () { return new T.BoxGeometry(0.5, 2.6, 0.08); }), mt); b.position.y = 1.3; var pv = new T.Group(); pv.rotation.z = i * 2.094; pv.add(b); g.add(pv); }
        g.position.set(x, y + 6, z + 0.3); k.root.add(g); (k.funSpin = k.funSpin || []).push({ m: g, ax: 'z', sp: 4 + k.rng() * 3 });
      }
      else if (r < 0.8) { var w = 4 + k.rng() * 4, hh = 5 + k.rng() * 10, bx = x + sd * w / 2; k.deco([w, hh, w], [bx, y + hh / 2 - 1, z], c, { kind: 'far', tex: 'fgPad' });
        for (var f = 1; f < hh / 2.2; f++) k.deco([w + 0.1, 0.5, w * 0.7], [bx, y - 1 + f * 2.2, z], 0xffffff, { kind: 'far' }); k.deco([w + 0.6, 0.4, w + 0.6], [bx, y + hh - 0.8, z], 0xffffff, { kind: 'far' }); }
      else { var bm = new T.Mesh(k.geo('fball', function () { return new T.SphereGeometry(1.3, 16, 12); }), new T.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.15 })); bm.position.set(x, y + 4 + k.rng() * 4, z); k.root.add(bm); (k.funSpin = k.funSpin || []).push({ m: bm, ax: 'y', sp: 0.5, bob: 0.6, y0: bm.position.y, ph: k.rng() * 6 }); }
    };
  }
  function build(id, bpm) {
    return function (ctx, bopts) {
      bopts = bopts || {};
      if (bopts.rhythm && window.Rush) return window.Rush.build(ctx, id, bpm);
      var dream = !!bopts.rhythm, L = dream ? DREAM[id] : LOOK[id], k = new Kit(ctx, { bpm: bpm, length: 400 }), U = !dream && FUN[id];
      var st = dream ? dreamWorld(k, L) : U ? funWorld(k, U) : THEMES[L.env](k);
      var th = {}; for (var a in L) th[a] = L[a];
      if (U) { th.fun = true; th.night = false; th.floorTex = 'fgTile'; th.floorCols = U.floors; th.floorTint = U.floors[0]; th.baseTex = 'fgPad'; th.baseTint = U.base; th.wallTex = 'fgPad'; th.wallTint = U.wall; th.capTint = U.cap; th.lineTint = 0xffffff; th.archTint = U.wall; th.obsCols = FUNC; th.obs = FUNC[0]; th.neon = U.cap; th.gy = -8; th.prop = funProp(U); }
      // pen (contract: puzzleArea, startGate, spawn) — built by the shared Course helper
      var c = new Course(k, { floor: { tex: th.floorTex, tint: th.floorTint }, base: { tex: th.baseTex, tint: th.baseTint, bottom: th.gy }, fence: 'jersey', truss: th.archTint, killY: st.killY });
      c.x = 0; c.top = 0; c.startPen({ tex: th.floorTex, tint: th.floorTint, wallTex: th.wallTex, wallTint: th.wallTint });
      var f = new Flow(k, th); f.z = c.z; f.dream = dream;
      (dream ? RECIPES_R[id] : U ? RECIPES_F[id] : RECIPES[id]).forEach(function (r) {
        var SC = bopts.rhythm ? 1.15 : 1.0; // rhythm mode runs faster: longer straights, wider curves
        if (r[0] === 'S') f.straight(Math.round(r[1] * SC));
        else if (r[0] === 'P') f.straight(Math.round(r[1] * SC), { pad: r[1] * SC / 2, padSpeed: 11 });
        else if (r[0] === 'C') f.curve(r[1], r[2] * SC);
        else if (r[0] === 'U') f.ramp(r[1], r[2]);
        else if (r[0] === 'J') f.jump(r[1]);
        else if (r[0] === 'V') f.climb(r[1]);
        else if (r[0] === 'O') f.simple(r[1], r[2]);
        else if (r[0] === 'G') f.groove(26 * (r[1] || 1));
        else if (r[0] === 'B') { if (bopts.rhythm) f.groove(26 * (r[2] || 1)); else f.block(r[1], (r[2] || 1) + (/^(sliders|sweeper|disc|seesaw|trampo|balls|lift|blocks|tiles|bumpers|split|cannons)$/.test(r[1]) ? 0 : 1), { combo: U ? COMBO_F[r[1]] : COMBO[r[1]] }); }
      });
      var fin = f.finish();
      k.length = f.dist;
      var killY = Math.min(st.killY, th.gy + 0.5);
      if (U && window.Rush && Rush.terrain && k.fsamp) {
        try { k.setXf(0, 0, 0); Rush.terrain(k, { hill: U.hill, rough: 1.1, low: U.low, mid: U.mid, high: U.high, peak: U.peak, scatter: U.scatter, floor: 0, neon: 0 }, k.fsamp); } catch (e) { console.error(e); }
        k.water(-12, U.water); killY = -14;
      }
      var inst = k.instance(c.spawn, fin, killY, { startGate: c.startGate, puzzleArea: c.puzzleArea }); inst.kit = k; inst.beatDeco = k.beatDeco || [];
      if (k.funSpin) { var up0 = inst.update; inst.update = function (t, dt, a3, env) { up0(t, dt, a3, env); for (var i = 0; i < k.funSpin.length; i++) { var o = k.funSpin[i]; o.m.rotation[o.ax] = t * o.sp; if (o.bob) o.m.position.y = o.y0 + Math.sin(t * 2 + o.ph) * o.bob; } }; }
      if (U) inst.funName = U.name;
      return inst;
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
  window.Levels = DEFS.map(function (d) { return { id: d[0], bpm: d[1], name: d[2], rname: DREAM[d[0]].name, size: d[3], description: d[4], rdesc: 'Rêve : ' + DREAM[d[0]].props.length + ' merveilles, obstacles fixes, pads de boost — ça va vite.', build: build(d[0], d[1]) }; });
})();
