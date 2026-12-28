// Ville Sim — la nature : gisements semés dans toute la vallée, essences et roches variées, prairie, gibier.
// Aucune zone tracée : chaque partie sème ses bosquets, vergers, affleurements et veines, de plus en plus riches vers l'est.
(function () {
  'use strict';
  var VS = window.VS, W = VS.W, T = THREE, rand = VS.rand, pick = VS.pick, TAU = Math.PI * 2, sh = VS.shade, B = W.BOUNDS, O = { x: 116, z: -24 };
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // ---------- modèles fondus en un seul maillage, couleurs peintes par facette ----------
  var MAT = new T.MeshLambertMaterial({ vertexColors: true }), GEM = { v: new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x3a1466 }), c: new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x114a56 }) };
  var FACE = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
  var m4 = new T.Matrix4(), q4 = new T.Quaternion(), e3 = new T.Euler(), v3 = new T.Vector3(), s3 = new T.Vector3(), p3 = new T.Vector3(), C3 = new T.Color();
  function Mold() { this.P = []; this.N = []; this.C = []; }
  // boîte orientée ; top < 1 : la face du dessus se resserre
  Mold.prototype.b = function (w, h, d, c, x, y, z, rx, ry, rz, top) {
    q4.setFromEuler(e3.set(rx || 0, ry || 0, rz || 0)); m4.compose(p3.set(x, y, z), q4, s3.set(1, 1, 1)); var self = this; top = top == null ? 1 : top;
    FACE.forEach(function (f, fi) {
      var q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (k) { var a = [0, 1, 2].map(function (i) { return f[0][i] + f[1][i] * k[0] + f[2][i] * k[1]; }), t = a[1] > 0 ? top : 1; return new T.Vector3(a[0] * w / 2 * t, a[1] * h / 2, a[2] * d / 2 * t).applyMatrix4(m4); });
      v3.set(f[0][0], f[0][1], f[0][2]).applyQuaternion(q4); C3.setHex(c); var k = (fi === 2 ? 1.08 : fi === 3 ? 0.8 : 1) * rand(0.96, 1.04);
      [0, 1, 2, 0, 2, 3].forEach(function (i) { self.P.push(q[i].x, q[i].y, q[i].z); self.N.push(v3.x, v3.y, v3.z); self.C.push(C3.r * k, C3.g * k, C3.b * k); });
    }); return this;
  };
  Mold.prototype.mesh = function (mat) { var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.C, 3)); var m = new T.Mesh(g, mat || MAT); m.castShadow = m.receiveShadow = true; return m; };

  VS.Mold = Mold;
  var FOL = { chene: [0x4a6a34, 0x55702f, 0x3f5f30], bouleau: [0x8a9a48, 0x7c9242, 0x9aa050], roux: [0xa8702c, 0x9a5a28, 0xb88a34], pin: [0x2f4a34, 0x35523a, 0x2a4430] };
  function crown(M, y, r, c, n) { for (var i = 0; i < n; i++) { var a = i / n * TAU + rand(0, 1), k = i ? r * rand(0.35, 0.6) : 0, s = r * (i ? rand(0.9, 1.25) : 1.5); M.b(s, s * rand(0.62, 0.8), s, sh(c, rand(0.88, 1.14)), Math.sin(a) * k, y + (i ? rand(-0.3, 0.45) * r : r * 0.35), Math.cos(a) * k, rand(-0.12, 0.12), rand(0, 1.5), rand(-0.12, 0.12)); } }
  var KIND = {
    chene: function (M, R) { var h = rand(1.7, 2.4), c = pick(FOL.chene), l = rand(-0.08, 0.08); M.b(0.5, h, 0.5, 0x5e4229, 0, h / 2, 0, l, rand(0, 1), l, 0.7); [0, 1, 2].forEach(function (i) { var a = i * 2.1 + l * 9; M.b(0.3, 0.22, 0.75, 0x54391f, Math.sin(a) * 0.3, 0.1, Math.cos(a) * 0.3, 0.12, a, 0); }); M.b(0.2, 1.1, 0.2, 0x54391f, 0.45, h * 0.8, 0, 0, 0, -0.8); crown(M, h + 0.75, 1.35, c, 6); R.b(0.55, 0.4, 0.55, 0x5e4229, 0, 0.2, 0, 0, 0.4, 0, 0.9).b(0.46, 0.04, 0.46, 0xc09a62, 0, 0.42, 0, 0, 0.4, 0); },
    bouleau: function (M, R) { var h = rand(2.6, 3.4), n = pick([1, 2, 2]), c = pick(FOL.bouleau.concat(FOL.roux)); for (var k = 0; k < n; k++) { var x = n > 1 ? (k - 0.5) * 0.7 : 0, l = n > 1 ? -(k - 0.5) * 0.18 : 0; M.b(0.24, h, 0.24, 0xd9d4c6, x - l * h * 0.5, h / 2, 0, 0, 0.4, l, 0.75); for (var i = 0; i < 4; i++) M.b(0.26, 0.07, 0.26, 0x3a3630, x - l * (0.5 + i * 0.6), 0.5 + i * 0.6, 0, 0, 0.4, l); crown(M, h + 0.2, 0.8, sh(c, 1 - k * 0.1), 5); R.b(0.27, 0.32, 0.27, 0xd9d4c6, x, 0.16, 0, 0, 0.4, 0).b(0.2, 0.04, 0.2, 0xcbb48a, x, 0.34, 0, 0, 0.4, 0); } },
    pin: function (M, R) { var h = rand(4.6, 6), c = pick(FOL.pin), n = 5; M.b(0.4, h * 0.6, 0.4, 0x4c3524, 0, h * 0.3, 0, 0, 0.3, 0, 0.5); for (var i = 0; i < n; i++) { var u = i / n; M.b(2.5 * (1 - u * 0.78), h * 0.2, 2.5 * (1 - u * 0.78), sh(c, 0.92 + u * 0.3), 0, h * (0.3 + u * 0.7), 0, 0, i * 0.63, 0, 0.5); } R.b(0.44, 0.36, 0.44, 0x4c3524, 0, 0.18, 0, 0, 0.3, 0).b(0.34, 0.04, 0.34, 0xb08a58, 0, 0.38, 0, 0, 0.3, 0); },
    mort: function (M, R) { var h = rand(2.6, 3.8), c = 0x3a2a2c; M.b(0.46, h, 0.46, c, 0, h / 2, 0, 0.05, 0.5, 0.06, 0.4); for (var i = 0; i < 5; i++) { var a = i * 1.35, y = h * (0.45 + i * 0.11), l = rand(0.8, 1.4); M.b(0.15, l, 0.15, sh(c, 1.15), Math.sin(a) * l * 0.4, y + l * 0.3, Math.cos(a) * l * 0.4, Math.cos(a) * 0.85, 0, -Math.sin(a) * 0.85, 0.4); if (i % 2) M.b(0.5, 0.3, 0.5, 0x7a2f2c, Math.sin(a) * l * 0.85, y + l * 0.68, Math.cos(a) * l * 0.85, 0, a, 0); } R.b(0.46, 0.34, 0.46, c, 0, 0.17, 0, 0, 0.5, 0).b(0.34, 0.04, 0.34, 0x7a4a44, 0, 0.36, 0, 0, 0.5, 0); },
    ble: function (M, R) { for (var k = 0; k < 20; k++) { var a = rand(0, TAU), q = Math.sqrt(Math.random()) * 1.15, x = Math.sin(a) * q, z = Math.cos(a) * q, h = rand(0.7, 1.15), rx = rand(-0.16, 0.16), rz = rand(-0.16, 0.16); M.b(0.05, h, 0.05, pick([0x9a9444, 0xa89a4a]), x, h / 2, z, rx, 0, rz).b(0.11, 0.26, 0.11, pick([0xd7b450, 0xc9a040, 0xe0c468]), x - rz * h * 0.55, h + 0.08, z + rx * h * 0.55, rx, 0.6, rz, 0.5); if (k % 2) R.b(0.05, 0.16, 0.05, 0xb09a58, x, 0.08, z, rx, 0, rz); } },
    baies: function (M, R) { var c = pick([0x3f6236, 0x4c6a3a]), f = pick([0xb8283c, 0x4a4a9c, 0xd06a2c]); for (var k = 0; k < 5; k++) { var a = k * 1.4, q = k ? 0.5 : 0, s = rand(0.7, 0.95); M.b(s, s * 0.8, s, sh(c, rand(0.86, 1.14)), Math.sin(a) * q, 0.42 + (k ? 0 : 0.28), Math.cos(a) * q, 0, a, 0, 0.8); } for (k = 0; k < 14; k++) { var a2 = k * 0.93, h = rand(0.25, 1), r = 0.93 - Math.abs(h - 0.5) * 0.45; M.b(0.12, 0.12, 0.12, f, Math.sin(a2) * r, h, Math.cos(a2) * r, 0, a2, 0); } for (k = 0; k < 6; k++) R.b(0.06, 0.4, 0.06, 0x5a4630, Math.sin(k) * 0.28, 0.2, Math.cos(k) * 0.28, Math.cos(k) * 0.5, 0, -Math.sin(k) * 0.5); },
    pommier: function (M, R) { var h = 1.35, c = pick([0x5f8038, 0x6b8a40]), f = pick([0xc2362c, 0xd8b040]); M.b(0.34, h, 0.34, 0x634a34, 0, h / 2, 0, 0.1, 0, -0.08, 0.7); M.b(0.16, 0.9, 0.16, 0x634a34, 0.32, h, 0, 0, 0, -0.8); crown(M, h + 0.5, 0.95, c, 6); for (var k = 0; k < 11; k++) { var a = k * 2.4, y = h + 0.1 + (k % 5) * 0.2; M.b(0.17, 0.17, 0.17, f, Math.sin(a) * 1.12, y, Math.cos(a) * 1.12, 0, a, 0); } R.b(0.36, 0.5, 0.36, 0x634a34, 0, 0.25, 0, 0, 0.3, 0).b(0.14, 0.6, 0.14, 0x634a34, 0.18, 0.62, 0, 0, 0, -0.5); },
    champi: function (M, R) { for (var k = 0; k < 6; k++) { var a = k * 1.2, q = k ? rand(0.4, 0.85) : 0, h = k ? rand(0.35, 0.8) : 1.2, x = Math.sin(a) * q, z = Math.cos(a) * q; M.b(0.22, h, 0.22, 0xcabfae, x, h / 2, z, 0, a, 0, 0.8).b(h * 0.85, 0.24, h * 0.85, pick([0x9a3a52, 0x7c3a78]), x, h + 0.05, z, 0, a, 0, 0.45).b(0.1, 0.05, 0.1, 0xe0d0c0, x + h * 0.14, h + 0.18, z, 0, a, 0); R.b(0.18, 0.12, 0.18, 0xb0a494, x, 0.06, z, 0, a, 0); } },
    roche: function (M, R) { var c = pick([0x8a857a, 0x7b766c, 0x958f80]), n = VS.irand(3, 5); for (var k = 0; k < n; k++) { var a = k * 1.9 + rand(0, 0.5), q = k ? rand(0.5, 0.85) : 0, s = k ? rand(0.6, 1) : rand(1.2, 1.6); M.b(s, s * rand(0.7, 1), s * rand(0.8, 1.1), sh(c, rand(0.88, 1.12)), Math.sin(a) * q, s * 0.32, Math.cos(a) * q, rand(-0.2, 0.2), rand(0, 1.5), rand(-0.2, 0.2), rand(0.55, 0.85)); if (Math.random() < 0.6) M.b(s * 0.5, 0.08, s * 0.45, 0x6b7a45, Math.sin(a) * q, s * 0.74, Math.cos(a) * q, 0, a, 0, 0.8); } for (k = 0; k < 7; k++) R.b(rand(0.15, 0.4), rand(0.12, 0.25), rand(0.15, 0.4), sh(c, rand(0.85, 1.1)), rand(-0.8, 0.8), 0.08, rand(-0.8, 0.8), 0, rand(0, 1.5), 0, 0.7); },
    dalle: function (M, R) { var c = pick([0x9a9184, 0x85807a]), a = rand(0, 3), k; for (k = 0; k < 4; k++) { var h = [2.1, 1.5, 1.1, 0.7][k]; M.b(0.45, h, 1.2 - k * 0.18, sh(c, rand(0.9, 1.1)), (k - 1.4) * 0.48, h * 0.42, rand(-0.25, 0.25), 0, a * 0.1, -0.22, 0.75); } for (k = 0; k < 6; k++) R.b(rand(0.2, 0.45), rand(0.12, 0.28), rand(0.2, 0.4), sh(c, rand(0.85, 1.1)), rand(-0.9, 0.9), 0.08, rand(-0.7, 0.7), 0, rand(0, 1.5), 0, 0.7); },
    gemme: function (M, R, X) { var c = 0x4a4248, col = X.k === 'v' ? 0xb07ae8 : 0x6fd0e0, k; for (k = 0; k < 5; k++) { var a = k * 1.3, s = rand(0.6, 0.95); M.b(s, s * 0.6, s, sh(c, rand(0.85, 1.2)), Math.sin(a) * (k ? 0.55 : 0), s * 0.22, Math.cos(a) * (k ? 0.55 : 0), rand(-0.2, 0.2), a, rand(-0.2, 0.2), 0.65); R.b(s * 0.7, s * 0.3, s * 0.7, c, Math.sin(a) * (k ? 0.5 : 0), 0.08, Math.cos(a) * (k ? 0.5 : 0), 0, a, 0, 0.7); } for (k = 0; k < 7; k++) { var b = k * 0.95, h = k ? rand(0.5, 1.1) : 1.7, t = k ? rand(0.25, 0.6) : 0.06, w = k ? rand(0.13, 0.22) : 0.3; X.b(w, h, w, sh(col, rand(0.85, 1.15)), Math.sin(b) * (0.22 + t * h * 0.4) * (k ? 1 : 0), 0.35 + h * 0.42, Math.cos(b) * (0.22 + t * h * 0.4) * (k ? 1 : 0), Math.cos(b) * t, 0.78, -Math.sin(b) * t, 0.45); } }
  };
  var USE = { farm: [['ble', 'baies', 'pommier'], ['champi']], wood: [['chene', 'bouleau', 'pin'], ['mort']], stone: [['roche', 'dalle'], ['roche', 'dalle']], ore: [['gemme'], ['gemme']] };

  W.nodes = []; W.LODES = []; var grid = {}; function key(x, z) { return ((x + 200) / 6 | 0) + '|' + ((z + 200) / 6 | 0); }
  function put(kind, spec, x, z, rich, gem) {
    var M = new Mold(), R = new Mold(), X = new Mold(), g = new T.Group(); X.k = gem; KIND[spec](M, R, X); g.add(M.mesh()); if (X.P.length) g.add(X.mesh(GEM[gem])); var rest = R.mesh(); rest.visible = false; rest.position.set(x, 0, z); g.position.set(x, 0, z); g.rotation.y = rest.rotation.y = rand(0, TAU);
    var k = (1 + (rich - 1) * 0.24) * rand(0.88, 1.12); g.scale.setScalar(k); rest.scale.setScalar(k); VS.scene.add(g); VS.scene.add(rest); var hp = kind === 'farm' ? 3 : 4;
    var n = { kind: kind, spec: spec, x: x, z: z, hp: hp, hp0: hp, m: g, rest: rest, k: k, regrow: 0, grow: 1, shake: 0, rich: rich, r: { chene: 0.45, bouleau: 0.4, pin: 0.4, mort: 0.4, pommier: 0.35, roche: 0.95, dalle: 0.95, gemme: 0.85 }[spec] || 0 }; W.nodes.push(n); if (n.r) (grid[key(x, z)] = grid[key(x, z)] || []).push(n);
    // la terre porte la trace de ce qui y pousse
    var tone = { farm: 'rgba(126,112,62,0.2)', wood: 'rgba(74,84,46,0.2)', stone: 'rgba(146,140,126,0.24)', ore: 'rgba(82,72,92,0.28)' }[kind]; for (var i = 0; i < 3; i++) W.paint.blob(x + rand(-1.3, 1.3), z + rand(-1.3, 1.3), rand(1.4, 3), tone); return n;
  }
  W.stepNodes = function (dt) {
    for (var i = 0; i < W.nodes.length; i++) { var n = W.nodes[i], down = n.hp <= 0; if (down && VS.S.t > n.regrow) { n.hp = n.hp0; n.m.visible = true; n.grow = 0.15; down = false; } if (n.rest.visible !== down) n.rest.visible = down; if (n.grow < 1) { n.grow = Math.min(1, n.grow + dt * 0.25); n.m.scale.setScalar(n.k * n.grow); } if (n.shake > 0) { n.shake -= dt; n.m.rotation.z = Math.sin(n.shake * 60) * Math.max(0, n.shake) * 0.25; } }
  };
  // troncs et rochers arrêtent la marche
  W.pushNodes = function (a, r) { var gx = (a.x + 200) / 6 | 0, gz = (a.z + 200) / 6 | 0; for (var i = -1; i < 2; i++) for (var j = -1; j < 2; j++) { var l = grid[(gx + i) + '|' + (gz + j)]; if (l) for (var k = 0; k < l.length; k++) { var n = l[k]; if (n.hp <= 0) continue; var dx = a.x - n.x, dz = a.z - n.z, R = n.r * n.k + r * 0.7, d = dx * dx + dz * dz; if (d < R * R && d > 1e-6) { d = Math.sqrt(d); a.x += dx / d * (R - d); a.z += dz / d * (R - d); } } } };
  // un chantier défriche son terrain
  var deco = []; W.clear = function (x, z, w, d) {
    function inside(q, m) { return Math.abs(q.x - x) < w / 2 + m && Math.abs(q.z - z) < d / 2 + m; }
    W.nodes = W.nodes.filter(function (n) { if (!inside(n, 1.6)) return true; n.hp = 0; n.regrow = 1e12; VS.scene.remove(n.m); VS.scene.remove(n.rest); n.m.children.concat(n.rest).forEach(function (m) { m.geometry.dispose(); }); var l = grid[key(n.x, n.z)]; if (l && l.indexOf(n) >= 0) l.splice(l.indexOf(n), 1); return false; });
    deco = deco.filter(function (q) { if (!inside(q, 0.5)) return true; q.h.forEach(VS.unblock); return false; });
  };

  // ---------- où semer ----------
  var ROADS = [[-51, -7.5, 51, -4.5], [-51, 10.5, 51, 13.5], [-28, -40, -25, 48], [25, -40, 28, 48], [-50, -39, 50, -36], [-2.5, -36, 2.5, 48], [-90, -1.5, -46, 11.5], [46, -1.5, 90, 11.5], [-76, 35, 76, 48]];
  var KEEP = [[W.FIRE.x, W.FIRE.z, 21], [-14, 32, 8.5], [W.MONUMENT.x, W.MONUMENT.z, 7], [W.GRAVES.x + 4, W.GRAVES.z - 4, 12], [W.LANDMARK.x, W.LANDMARK.z, 10], [O.x, O.z, 40], [O.x, O.z + 42, 11], [O.x - 31, O.z, 11], [56.5, 83, 5]].concat(W.SEATS.h.concat(W.SEATS.m).map(function (q) { return [q[0], q[1], 12]; }), W.TOWERS.map(function (q) { return [q[0], q[1], 4]; }), W.WALLS ? [] : []);
  function free(x, z, m) {
    if (x < B.x0 + 5 || x > B.x1 - 6 || z < B.z0 + 6 || z > B.z1 - 6 || W.h(x, z) > 0.25 || Math.abs(z - W.rz(x)) < 6.5 + m) return false; if ((Math.abs(x - 64) < 4 || Math.abs(x + 66) < 4) && z > -42 && z < 38) return false;
    var i; for (i = 0; i < ROADS.length; i++) { var q = ROADS[i]; if (x > q[0] - m - 1 && x < q[2] + m + 1 && z > q[1] - m - 1 && z < q[3] + m + 1) return false; } for (i = 0; i < KEEP.length; i++) if (Math.hypot(x - KEEP[i][0], z - KEEP[i][1]) < KEEP[i][2] + m) return false;
    for (i = 0; i < W.WAY.length - 1; i++) { var a = W.WAY[i], b = W.WAY[i + 1], u = VS.clamp((x - a[0]) / (b[0] - a[0]), 0, 1); if (Math.abs(x - a[0] - u * (b[0] - a[0])) < 1 && Math.abs(z - a[1] - u * (b[1] - a[1])) < 2.2 + m * 0.4) return false; } return true;
  }
  function town(x, z) { return Math.abs(x) < 54 && z < 40; }
  // le meilleur parmi quarante tirages : loin des autres gisements, plus loin encore de ceux du même genre
  function lode(kind, rich, test, gap) {
    var best = null, bs = -1; for (var i = 0; i < 60; i++) { var x = rand(B.x0 + 8, B.x1 - 10), z = rand(B.z0 + 9, B.z1 - 9); if (!test(x, z) || !free(x, z, 2.5)) continue; var d = 60; W.LODES.forEach(function (l) { d = Math.min(d, Math.hypot(l.x - x, l.z - z) * (l.kind === kind ? 0.55 : 1)); }); if (d > bs) { bs = d; best = { x: x, z: z }; } } if (!best || bs < (gap || 9)) return;
    var L = { x: best.x, z: best.z, kind: kind, rich: rich }, dead = best.x > 80 ? 1 : 0, mix = shuffle(USE[kind][dead].slice()), n = { farm: VS.irand(3, 5), wood: VS.irand(4, 7), stone: VS.irand(2, 4), ore: VS.irand(2, 3) }[kind], R = { farm: 5, wood: 7, stone: 4.5, ore: 3.8 }[kind], gem = pick(['v', 'c']), mine = [], ax = rand(0, 3), t = 0; W.LODES.push(L);
    while (mine.length < n && t++ < 90) { var a = rand(0, TAU), q = Math.sqrt(Math.random()) * R, u = Math.sin(a) * q, v = Math.cos(a) * q * 0.55, px = L.x + u * Math.cos(ax) - v * Math.sin(ax), pz = L.z + u * Math.sin(ax) + v * Math.cos(ax); if (!free(px, pz, 0) || mine.some(function (m) { return Math.hypot(m.x - px, m.z - pz) < (kind === 'wood' ? 2.3 : 2.4); })) continue; mine.push(put(kind, Math.random() < 0.72 ? mix[0] : pick(mix), px, pz, rich, gem)); } L.n = mine.length;
  }
  (function sow() {
    function west(x, z) { return x < 58 && !town(x, z); } function front(x) { return x > 62 && x < 82; } function horde(x) { return x > 86; } function north(x, z) { return town(x, z) && z < -42; }
    // autour de la ville, de quoi vivre sans tout au même endroit
    shuffle(['farm', 'wood', 'stone', 'ore']).concat(shuffle(['farm', 'wood', 'stone', 'ore']), shuffle(['farm', 'wood', 'farm', 'wood', 'stone', 'ore'])).forEach(function (k) { lode(k, 1, west); });
    shuffle(['wood', 'stone', 'farm']).forEach(function (k) { lode(k, 1, north, 7); }); shuffle(['ore', 'stone', 'wood', 'farm', 'ore']).forEach(function (k) { lode(k, 1.8, front); }); shuffle(['ore', 'ore', 'stone', 'wood', 'farm']).forEach(function (k) { lode(k, 2.6, horde); });
    // solitaires, jusque dans les terrains que la ville n'a pas encore bâtis
    for (var i = 0, t = 0; i < 26 && t < 700; t++) { var x = rand(B.x0 + 6, 80), z = rand(B.z0 + 8, B.z1 - 8); if (!free(x, z, 0.8) || W.nodes.some(function (n) { return Math.hypot(n.x - x, n.z - z) < 7; })) continue; var k = pick(['wood', 'wood', 'wood', 'farm', 'stone']); put(k, pick(USE[k][0]), x, z, 1); i++; }
  })();

  // ---------- la prairie : herbes, fleurs, cailloux, souches ----------
  (function meadow() {
    function d(x, z, l) { deco.push({ x: x, z: z, h: l.map(function (o) { return VS.block(o); }) }); } var i, x, z, r;
    for (i = 0; i < 620; i++) {
      x = rand(B.x0 + 3, 82); z = rand(B.z0 + 4, B.z1 - 4); if (!free(x, z, -0.6)) continue; r = Math.random(); var g = pick([0x748a4a, 0x66803f, 0x8a9150]);
      if (r < 0.6) d(x, z, [0, 1, 2].map(function (k) { var h = rand(0.22, 0.5); return { s: [0.07, h, 0.07], p: [x + rand(-0.25, 0.25), h / 2, z + rand(-0.25, 0.25)], c: g, rz: rand(-0.35, 0.35), rx: rand(-0.35, 0.35) }; }));
      else if (r < 0.8) { var c = pick([0xe8d060, 0xd8d4e8, 0xb890d0, 0xd87a5a]); d(x, z, [].concat.apply([], [0, 1, 2].map(function () { var h = rand(0.25, 0.45), u = x + rand(-0.4, 0.4), v = z + rand(-0.4, 0.4); return [{ s: [0.05, h, 0.05], p: [u, h / 2, v], c: g }, { s: [0.15, 0.09, 0.15], p: [u, h, v], c: c, ry: h * 9 }]; }))); }
      else if (r < 0.93) d(x, z, [{ s: [rand(0.25, 0.6), rand(0.16, 0.36), rand(0.25, 0.5)], p: [x, 0.09, z], c: pick([0x8f8a7e, 0x7d786d]), ry: rand(0, 3) }]);
      else if (r < 0.97) d(x, z, [{ s: [1.5, 0.34, 0.34], p: [x, 0.16, z], c: 0x5c4630, t: 'plank', ry: rand(0, 3) }]);
      else d(x, z, [{ s: [0.8, 0.55, 0.8], p: [x, 0.26, z], c: pick([0x55703a, 0x4a6636]), ry: rand(0, 1) }, { s: [0.55, 0.45, 0.55], p: [x + 0.4, 0.2, z + 0.2], c: 0x5f7a42, ry: rand(0, 1) }]);
    }
    // forêts en couronne, sur les pentes
    for (i = 0; i < 260; i++) { x = rand(B.x0 + 1, 74); z = rand(B.z0 + 1, B.z1 - 1); var y = W.h(x, z); if (y < 0.35 && !(x < -80 || z < -84 || z > 84) || Math.abs(z - W.rz(x)) < 5 || Math.abs(z - 5) < 9 || Math.hypot(x - W.LANDMARK.x, z - W.LANDMARK.z) < 9 || Math.hypot(x - 56.5, z - 83) < 7) continue; var s = rand(0.8, 1.7), cc = pick([0x3d5630, 0x4a6234, 0x344c2e]), pine = y > 1.5; y -= 0.2; VS.block({ s: [0.45 * s, 1.8 * s, 0.45 * s], p: [x, y + 0.9 * s, z], c: 0x54402c, t: 'plank' }); if (pine) for (var q = 0; q < 4; q++) VS.block({ s: [(2.3 - q * 0.55) * s, 0.8 * s, (2.3 - q * 0.55) * s], p: [x, y + (1.6 + q * 0.75) * s, z], c: sh(0x2f4a34, 1 + q * 0.07), ry: q * 0.6 }); else { VS.block({ s: [2.1 * s, 1.3 * s, 2.1 * s], p: [x, y + 2.2 * s, z], c: cc, ry: s }); VS.block({ s: [1.3 * s, 1.1 * s, 1.3 * s], p: [x, y + 3.3 * s, z], c: sh(cc, 1.15), ry: s * 2 }); } }
    // vieille galerie dans la montagne
    VS.block({ s: [12, 5, 3], p: [56.5, 2.5, 83.5], c: 0x5b5248, t: 'brick' }); VS.block({ s: [9, 2, 2.4], p: [56.5, 5.8, 83.8], c: 0x52493f }); VS.block({ s: [3, 3, 0.3], p: [56.5, 1.5, 81.9], c: 0x0d0b0c }); [-1.7, 1.7].forEach(function (u) { VS.block({ s: [0.4, 3.4, 0.4], p: [56.5 + u, 1.7, 81.7], c: 0x6b4a2a, t: 'plank' }); }); VS.block({ s: [4, 0.4, 0.5], p: [56.5, 3.5, 81.7], c: 0x6b4a2a, t: 'plank' });
  })();

  // ---------- gibier : des petites hardes qui changent de pâture ----------
  W.pasture = function () { for (var i = 0; i < 200; i++) { var x = rand(B.x0 + 12, 78), z = rand(B.z0 + 14, B.z1 - 14); if (!town(x, z) && free(x, z, 4)) break; } return { x0: x - 9, x1: x + 9, z0: z - 7, z1: z + 7 }; };
  W.animals = []; [3, 3, 2, 2].forEach(function (n) { var H = W.pasture(); for (var i = 0; i < n; i++) { var an = VS.makeCreature(n === 2 ? 'sanglier' : i ? 'biche' : 'cerf'); an.setScale(1.05); var a = { rig: an, home: H, x: rand(H.x0 + 3, H.x1 - 3), z: rand(H.z0 + 3, H.z1 - 3), yaw: rand(0, TAU), hp: 2, dead: false, back: 0, tx: 0, tz: 0, wait: 0 }; an.root.position.set(a.x, 0, a.z); W.animals.push(a); } });
  W.paint.done();
})();
