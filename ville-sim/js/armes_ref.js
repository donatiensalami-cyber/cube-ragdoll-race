// Ville Sim — les grandes pièces de l'arsenal, relevées sur les références : hache à croissant gravé, lame du raider,
// triangle du bourreau, masse à ailettes, épée de cathédrale, crosse aux suppliciés, bâton-lanterne.
(function () {
  'use strict';
  var VS = window.VS, M = VS.M, G = VS.GEAR, K = VS.gearKit, TAU = Math.PI * 2, mix = VS.mix, sh = VS.shade;
  function met(c, x) { return Object.assign({ c: c, b: 'o', t: M.metal }, x); } function lea(c, x) { return Object.assign({ c: c, b: 'o', t: M.leather }, x); }
  // pièce à arêtes franches : stations = [u, [[a,b]...]] ; at(u,a,b) place le point ; col(i,j) couleur de la bande j
  function facets(S, st, at, col, t, open) {
    var n = st[0][1].length, c = [0, 0, 0], k = 0, i, j; st.forEach(function (s) { s[1].forEach(function (p) { var q = at(s[0], p[0], p[1]); c[0] += q[0]; c[1] += q[1]; c[2] += q[2]; k++; }); }); c = c.map(function (v) { return v / k; });
    function tri(a, b, d, A, B, D, m) { var ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (nx * (A[0] - m[0]) + ny * (A[1] - m[1]) + nz * (A[2] - m[2]) < 0) S.I.push(a, d, b); else S.I.push(a, b, d); }
    function mid(s) { var o = [0, 0, 0]; s[1].forEach(function (p) { var q = at(s[0], p[0], p[1]); o[0] += q[0] / n; o[1] += q[1] / n; o[2] += q[2] / n; }); return o; }
    for (j = 0; j < n; j++) { var row = []; for (i = 0; i < st.length; i++) { var p0 = at(st[i][0], st[i][1][j][0], st[i][1][j][1]), p1 = at(st[i][0], st[i][1][(j + 1) % n][0], st[i][1][(j + 1) % n][1]), cc = col(i, j), ca = cc.length ? cc[0] : cc, cb = cc.length ? cc[1] : cc; row.push([S.vert(p0[0], p0[1], p0[2], ca, 'o', t), S.vert(p1[0], p1[1], p1[2], cb, 'o', t), p0, p1, mid(st[i])]); } for (i = 0; i < row.length - 1; i++) { var a = row[i], b = row[i + 1]; tri(a[0], b[0], a[1], a[2], b[2], a[3], a[4]); tri(a[1], b[0], b[1], a[3], b[2], b[3], a[4]); } }
    if (!open) [0, st.length - 1].forEach(function (e) { var o = mid(st[e]), id = S.vert(o[0], o[1], o[2], col(e, 0).length ? col(e, 0)[0] : col(e, 0), 'o', t), pr = st[e].slice(), P = pr[1].map(function (p) { return at(pr[0], p[0], p[1]); }), V = P.map(function (q, j) { var cc = col(e, j); return S.vert(q[0], q[1], q[2], cc.length ? cc[0] : cc, 'o', t); }), inn = mid(st[e ? e - 1 : 1]); for (j = 0; j < n; j++) tri(id, V[j], V[(j + 1) % n], o, P[j], P[(j + 1) % n], inn); });
  }
  var Zat = function (u, a, b) { return [a, b, u]; };
  function ring(S, z, r, h, c, x) { S.loft([[0, 0, z - h / 2, r * 0.9], [0, 0, z - h / 4, r], [0, 0, z + h / 4, r], [0, 0, z + h / 2, r * 0.9]], Object.assign({ n: 12, tube: true }, met(c), x)); }
  // cuir torsadé : deux brins en spirale autour d'une âme
  function twist(S, a, b, r, c, turns, c2) { S.loft([[0, 0, a, r * 0.9], [0, 0, b, r * 0.9]], Object.assign({ n: 10, tube: true }, lea(sh(c, 0.6)))); for (var k = 0; k < 3; k++) { var P = [], n = Math.round(turns * 9); for (var i = 0; i <= n; i++) { var an = i / n * turns * TAU + k * TAU / 3; P.push([Math.cos(an) * r * 0.72, Math.sin(an) * r * 0.72, a + (b - a) * i / n, r * 0.5]); } S.tube(P, Object.assign({ n: 5 }, lea(k ? c : c2 || c))); } }
  // bandelettes croisées
  function strips(S, a, b, r, cols, w) { w = w || 0.03; for (var z = a, i = 0; z < b - 0.004; z += w * 0.86, i++) S.loft([[0, 0, z, r * 0.96], [0, 0, z + w * 0.5, r * 1.05], [0, 0, Math.min(b, z + w), r * 0.96]], { c: cols[i % cols.length], b: 'o', t: M.cloth, n: 9, tube: true }); }
  function studs(S, x, ys, zs, r, c) { [-1, 1].forEach(function (s) { ys.forEach(function (y) { zs.forEach(function (z) { S.ball(s * x, y, z, r * 0.7, r, r, met(c)); }); }); }); }
  function knob(S, z, r, h, c, lobes) { S.loft([[0, 0, z - h / 2, r * 0.35], [0, 0, z - h * 0.32, r * 0.86], [0, 0, z, r], [0, 0, z + h * 0.3, r * 0.8], [0, 0, z + h / 2, r * 0.5]], Object.assign({ n: 16, tube: true, f: function (a) { return 1 + Math.cos(a * (lobes || 8)) * 0.09; } }, met(c))); }

  // 1. la grande hache : croissant aux flancs creusés, bandeau gravé, collier double, talon évasé
  G.grande_hache = { tip: 1.12, two: -0.34, f: function (S) {
    var r = VS.rng(12), Z = 0.8, U = [], i; for (i = 0; i <= 26; i++) U.push(i / 13 - 1);
    var F = [0, 0.2, 0.5, 0.8, 0.9, 1], TH = [0.04, 0.034, 0.027, 0.02, 0.014, 0.001], sec = F.map(function (f, k) { return [TH[k], f]; }).concat(F.slice(0, 5).reverse().map(function (f, k) { return [-TH[4 - k], f]; }));
    var fl = U.map(function () { return F.map(function () { return r(); }); });
    facets(S, U.map(function (u) { return [u, sec]; }), function (u, x, f) { var z = u * (0.185 + 0.245 * Math.pow(f, 1.9)), y = -0.15 - f * (0.36 - 0.13 * u * u); return [x, y, Z + z]; }, function (i, j) {
      function c(k, l) { var f = F[k]; if (f > 0.85) return f === 1 ? 0xeef4f8 : 0xb6c4ce; if (f < 0.1) return 0x59646e; var g = fl[i][l]; return g > 0.62 ? mix(0x39434d, 0xa9b8c4, (g - 0.62) * 2.4) : mix(0x1c242c, 0x47525e, g); } var a = j < 6 ? j : 10 - j + 0, b = j + 1 < 6 ? j + 1 : 10 - (j + 1); a = Math.max(0, Math.min(5, a)); b = Math.max(0, Math.min(5, j === 10 ? 0 : b)); return [c(a, a), c(b, b)];
    }, M.metal);
    [[-0.155, 0.196, 0.05, 0x3a444e], [-0.12, 0.2, 0.056, 0x8896a2], [-0.055, 0.205, 0.062, 0x9aa8b4]].forEach(function (q) { S.slab(0, q[0], Z, q[2], 0.017, q[1], met(q[3])); });
    for (i = -7; i <= 7; i++) [-1, 1].forEach(function (s) { S.ball(s * 0.055, -0.088, Z + i * 0.025, 0.008, 0.013, 0.009, met(i % 2 ? 0xc2ced8 : 0x6c7a86)); });
    S.slab(0, 0.02, Z, 0.06, 0.075, 0.19, met(0x2a323a)); S.loft([[0, 0.09, Z, 0.062, 0.195], [0, 0.16, Z, 0.066, 0.2], [0, 0.21, Z, 0.074, 0.212], [0, 0.232, Z, 0.08, 0.228], [0, 0.238, Z, 0.06, 0.2]], Object.assign({ n: 16, e: 9, ref: 'z' }, met(function (a, i) { return [0x39424b, 0x6e7c88, 0xaebcc8, 0xd4e0ea, 0x8a98a4][i || 0]; })));
    K.shaft(S, -0.56, 0.98, 0.021, 0x5a3a26); strips(S, -0.42, 0.16, 0.0235, [0x4a3022, 0x3c261a, 0x54382a], 0.034); [-0.44, 0.18, 0.58].forEach(function (z) { ring(S, z, 0.028, 0.03, 0x6e6250); }); [0.28, 0.4, 0.5].forEach(function (z) { S.ball(0, -0.019, z, 0.007, 0.006, 0.007, met(0xb0a080)); }); knob(S, -0.6, 0.036, 0.075, 0x8a929a, 6); S.ball(0, 0, Z + 0.215, 0.026, 0.026, 0.022, met(0x5c5248));
  } };

  // 2. la lame du raider : longue, droite, gorge noire entre deux biseaux clairs, pointe coupée net, garde cloutée
  G.epee_2m = { tip: 1.5, two: -0.2, f: function (S) {
    var z0 = 0.17, z1 = 1.5, W = 0.062, D = 0.036, th = 0.013, st = [z0, z0 + 0.3, z0 + 0.7, z1 - 0.075].map(function (z, i) { var w = W * (1.02 - i * 0.02); return [z, [[0, -w], [th, -D], [th, D], [0, w], [-th, D], [-th, -D]]]; }); st.push([z1, [[0, -0.016], [th * 0.6, -0.01], [th * 0.6, 0.01], [0, 0.016], [-th * 0.6, 0.01], [-th * 0.6, -0.01]]]);
    facets(S, st, Zat, function (i, j) { return j === 1 || j === 4 ? [0x1b1d1f, 0x24272a] : j === 0 || j === 5 ? 0xe2e6ea : 0xb2b9c0; }, M.metal);
    S.slab(0, 0, 0.128, 0.04, 0.122, 0.021, met(0x25282b, { e: 9 })); S.slab(0, 0, 0.086, 0.04, 0.122, 0.019, met(0x2b2e31, { e: 9 })); S.slab(0, 0, 0.107, 0.036, 0.117, 0.006, met(0x8f979e)); studs(S, 0.041, [-0.1, -0.06, -0.02, 0.02, 0.06, 0.1], [0.128, 0.086], 0.0095, 0xe4e8ea);
    strips(S, -0.3, 0.068, 0.0195, [0xe8e4da, 0xdcd6c8, 0xf0ece2], 0.026); var P = 0.052; facets(S, [[-P, [[0, 0.001], [0.001, 0], [0, -0.001], [-0.001, 0]]], [0, [[0, P], [P, 0], [0, -P], [-P, 0]]], [P, [[0, 0.018], [0.018, 0], [0, -0.018], [-0.018, 0]]]], function (u, a, b) { return [a, b, -0.345 + u]; }, function () { return 0x2a2d2b; }, M.metal);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) { [[0.5, 0.5, 0], [0.34, 0.34, 0.3], [0.34, 0.34, -0.3], [0.68, 0.18, 0.08], [0.18, 0.68, 0.08]].forEach(function (k) { S.ball(q[0] * P * k[0], q[1] * P * k[1], -0.345 + P * k[2], 0.0072, 0.0072, 0.0072, met(0xdfe4e4)); }); });
  } };

  // 3. le triangle du bourreau : dos droit, tranchant oblique ébréché et sanglant, garde en éventail, long manche bandé
  G.espadon = { tip: 1.6, two: -0.36, f: function (S) {
    var r = VS.rng(5), L0 = 0.15, L1 = 1.6, back = 0.272, base = -0.468, n = 38, st = [], jag = [], i, k; for (i = 0; i <= n; i++) jag.push(r() < 0.2 ? r(0.008, 0.026) : r(0, 0.004));
    var cut = [0, 0.05, 0.16, 0.34, 0.56, 1], TH = [0.0008, 0.014, 0.02, 0.024, 0.027, 0.031]; // du tranchant à l'arête centrale
    // un demi-triangle : dos droit, base à peine inclinée, une seule arête oblique
    function at(z, a, b) { return [a, b, z + (back - b) * 0.092 * (1 - (z - L0) / (L1 - L0))]; }
    for (i = 0; i <= n; i++) { var u = i / n, tap = Math.max(0.03, 1 - Math.pow(u, 5)), e = base + (back - base) * u + jag[i] * (1 - u), rd = 0.03 + (back - 0.03) * u, P = cut.map(function (f, k) { return [TH[k] * tap, e + (rd - e) * f]; }); P.push([0.011 * tap, back]); var N = P.slice().reverse().map(function (q) { return [-q[0], q[1]]; }); st.push([L0 + (L1 - L0) * u, P.concat(N.slice(0, 6))]); }
    var drip = []; for (i = 0; i <= n; i++) drip.push(Math.pow(r(), 2.2) * 0.85 + 0.1);
    function tone(i, k) { var f = cut[k], u = i / n; if (k > 5) return mix(0x5f6b62, 0x47524b, u + r() * 0.3); var pale = mix(0xb9a49a, 0x9c8a80, r()), blood = mix(0x5c1210, 0x8e1f18, r()); return k === 0 ? 0x6e1a14 : f < drip[i] * 0.9 ? mix(blood, pale, Math.min(1, f / drip[i]) * 0.65) : k === 5 ? 0xc6b8aa : pale; }
    facets(S, st, at, function (i, j) { var a = j < 7 ? j : 13 - j, b = j + 1 < 7 ? j + 1 : 13 - (j + 1); if (j === 12) b = 0; if (j === 5 || j === 7) return [mix(0x6f7c70, 0x505c52, r()), mix(0x4f5a50, 0x3e4840, r())]; return [tone(i, Math.min(5, a)), tone(i, Math.min(5, b))]; }, M.metal);
    S.loft([[0, back + 0.004, L0 + 0.004, 0.033, 0.012], [0, base - 0.004, L0 + 0.004 + (back - base) * 0.092, 0.033, 0.012]], Object.assign({ n: 12, e: 6, cap: 0.02 }, met(0x6c665c))); [[0.4, 0.14], [0.83, 0.2], [1.1, 0.225]].forEach(function (q) { S.slab(0, q[1], q[0], 0.0275, 0.045, 0.004, met(0x39433c)); });
    // éventail de bronze : deux demi-disques emboîtés, rayons, perles
    [[0.215, 0.036, 0x2f382e], [0.2, 0.042, 0x3f4a3a], [0.115, 0.048, 0x2a322a], [0.1, 0.054, 0x4a5542]].forEach(function (q) { var pts = [], a; for (i = 0; i <= 14; i++) { a = -Math.PI / 2 + i / 14 * Math.PI; pts.push([Math.cos(a) * q[0], Math.sin(a) * q[0]]); } facets(S, [[-q[1], pts], [q[1], pts]], function (u, z, y) { return [u, y, L0 - 0.004 + z]; }, function () { return q[2]; }, M.metal); });
    for (i = 0; i <= 14; i++) { var a = -Math.PI / 2 + (i + 0.0) / 14 * Math.PI, ca = Math.cos(a), sa = Math.sin(a); [-1, 1].forEach(function (s) { S.tube([[s * 0.043, sa * 0.12, L0 + ca * 0.12, 0.0052], [s * 0.043, sa * 0.194, L0 + ca * 0.194, 0.0075]], met(0x6d785c)); S.tube([[s * 0.055, sa * 0.04, L0 + ca * 0.04, 0.004], [s * 0.055, sa * 0.094, L0 + ca * 0.094, 0.0058]], met(0x78836a)); if (i % 2) S.ball(s * 0.044, sa * 0.157, L0 + ca * 0.157, 0.006, 0.011, 0.011, met(0x1d231d)); }); }
    S.loft([[0, 0, 0.1, 0.03], [0, 0, 0.13, 0.034], [0, 0, 0.17, 0.05]], Object.assign({ n: 10, tube: true }, met(0x39433a)));
    S.loft([[0, 0, -0.62, 0.022], [0, 0, 0.13, 0.022]], Object.assign({ n: 8, tube: true }, lea(0x3a3026))); strips(S, -0.6, 0.11, 0.0275, [0xb8a68a, 0xa8947a, 0x2c3a2e, 0xb09a80, 0x7a3228, 0x34422f], 0.045); S.loft([[0, 0, -0.655, 0.025], [0, 0, -0.65, 0.031], [0, 0, -0.6, 0.03]], Object.assign({ n: 10, tube: true }, met(0x2a2c2a)));
    [[0.02, 1], [-0.014, 0.7]].forEach(function (q) { var P = []; for (i = 0; i < 9; i++) P.push([q[0] + Math.sin(i * 0.9) * 0.02, 0.03 + i * 0.012, -0.6 - i * 0.035 * q[1], 0.004 + 0.012 * Math.sin((i + 1) / 10 * 3.1), 0.003]); S.loft(P, { c: 0xa82a1c, b: 'o', t: M.cloth, n: 5, tube: true }); });
  } };

  // 4. la grande masse : pommeau taillé, cuir torsadé, hampe veinée d'argent, cage d'ailettes osseuses
  G.masse2 = { tip: 1.26, two: -0.36, f: function (S) {
    var B = 0x25262a, i, k; knob(S, -0.55, 0.036, 0.08, 0x3c3e44, 6); [[-0.5, 0.027], [-0.482, 0.031], [0.02, 0.031], [0.045, 0.034], [0.07, 0.03]].forEach(function (q, i) { ring(S, q[0], q[1], 0.02, i % 2 ? 0x8d9096 : 0x4a4c52); });
    twist(S, -0.47, 0.01, 0.0245, 0x37262a, 5, 0x51383a); S.loft([[0, 0, 0.07, 0.026], [0, 0, 0.7, 0.027]], Object.assign({ n: 12, tube: true }, met(0x2a2a30)));
    [0, 2.1, 4.2].forEach(function (o, n) { var P = [], j; for (j = 0; j <= 22; j++) { var a = o + Math.sin(j * 0.55 + n) * 0.8 + j * 0.08; P.push([Math.cos(a) * 0.027, Math.sin(a) * 0.027, 0.1 + j * 0.026, 0.0034 + (j % 5 === 0 ? 0.0025 : 0)]); } S.tube(P, met(0xc9ccd4)); });
    [[0.69, 0.035], [0.715, 0.038]].forEach(function (q) { ring(S, q[0], q[1], 0.022, 0x55575e); }); S.loft([[0, 0, 0.73, 0.03], [0, 0, 0.745, 0.05], [0, 0, 0.765, 0.052], [0, 0, 0.785, 0.034]], Object.assign({ n: 18, tube: true, f: function (a) { return 1 + Math.cos(a * 9) * 0.1; } }, met(0x6c6e76)));
    S.loft([[0, 0, 0.78, 0.034], [0, 0, 0.84, 0.066], [0, 0, 0.95, 0.098], [0, 0, 1.03, 0.09], [0, 0, 1.11, 0.054], [0, 0, 1.16, 0.036]], Object.assign({ n: 16, tube: true }, met(0x17171b)));
    var R = [[0.785, 0.036, 0.009], [0.81, 0.07, 0.011], [0.838, 0.098, 0.018], [0.862, 0.1, 0.012], [0.885, 0.112, 0.009], [0.93, 0.152, 0.01], [0.96, 0.175, 0.019], [0.985, 0.165, 0.011], [1.04, 0.13, 0.0095], [1.075, 0.112, 0.016], [1.1, 0.1, 0.01], [1.135, 0.066, 0.013], [1.155, 0.042, 0.009]];
    for (k = 0; k < 8; k++) { var a = k / 8 * TAU, ca = Math.cos(a), sa = Math.sin(a); S.tube(R.map(function (q) { return [ca * q[1], sa * q[1], q[0], q[2]]; }), met(function (an, i) { return R[i || 0] && R[i || 0][2] > 0.012 ? 0xeceef2 : 0xa4a8b2; })); facets(S, [0.8, 0.86, 0.96, 1.07, 1.14].map(function (z, i) { var o = [0.05, 0.092, 0.166, 0.106, 0.05][i]; return [z, [[0.004, 0.02], [0.004, o], [-0.004, o], [-0.004, 0.02]]]; }), function (u, x, y) { return [ca * y - sa * x, sa * y + ca * x, u]; }, function () { return 0x33343a; }, M.metal); var b2 = a + TAU / 16; [0.9, 0.955, 1.01].forEach(function (z, i) { var q = [0.092, 0.1, 0.09][i]; S.ball(Math.cos(b2) * q, Math.sin(b2) * q, z, 0.017, 0.017, 0.025, met(0x3c3d44)); }); }
    [[1.155, 0.044], [1.175, 0.034]].forEach(function (q) { ring(S, q[0], q[1], 0.016, 0xa0a4ac); }); S.loft([[0, 0, 1.18, 0.03], [0, 0, 1.21, 0.019], [0, 0, 1.225, 0.017], [0, 0, 1.265, 0.002]], Object.assign({ n: 8, tube: true }, met(0xd4d8de)));
  } };

  // 5. l'épée de cathédrale : lame de pilier, gorges sombres, arcs gothiques sous une garde évasée
  G.cathedrale = { tip: 1.42, two: -0.27, f: function (S) {
    var z0 = 0.13, z1 = 1.42, T1 = 1.23, W = 0.104, i, st = []; for (i = 0; i <= 12; i++) { var z = z0 + (T1 - z0) * i / 12, w = W * (1 - i * 0.002); st.push([z, [[0, -w], [0.011, -w * 0.8], [0.015, -w * 0.5], [0.014, -w * 0.12], [0.019, 0], [0.014, w * 0.12], [0.015, w * 0.5], [0.011, w * 0.8], [0, w], [-0.011, w * 0.8], [-0.015, w * 0.5], [-0.014, w * 0.12], [-0.019, 0], [-0.014, -w * 0.12], [-0.015, -w * 0.5], [-0.011, -w * 0.8]]]); }
    st.push([z1, st[0][1].map(function (p) { return [p[0] * 0.1, p[1] * 0.02]; })]); var r = VS.rng(9);
    facets(S, st, Zat, function (i, j) { var b = [0xaab2ae, 0x87908c, 0x6d756e, 0xb8beb4, 0xb8beb4, 0x6d756e, 0x87908c, 0xaab2ae][j % 8], z = st[i][0]; if (j % 8 === 5 && z > 0.42 && z < 1.12) b = 0x23262a; if (j % 8 === 2 && z > 0.5 && z < 1.12) b = 0x343a3a; return sh(b, 0.86 + r() * 0.24); }, M.metal);
    // arcs gothiques
    [-1, 1].forEach(function (s) { [[-0.075, 0.03], [0, 0.036], [0.075, 0.03]].forEach(function (q) { var P = []; for (i = 0; i <= 8; i++) { var u = i / 4 - 1; P.push([s * 0.017, q[0] + u * q[1], z0 + 0.03 + (1 - Math.pow(Math.abs(u), 1.6)) * 0.085, 0.0045]); } S.tube(P, met(0xd0d2c4)); }); [-0.052, 0.052].forEach(function (y) { S.tube([[s * 0.016, y, z0 + 0.02, 0.006], [s * 0.016, y, 0.44, 0.0045], [s * 0.012, y, 1.1, 0.003]], met(0xa8ada2)); S.ball(s * 0.016, y, 0.45, 0.009, 0.013, 0.013, met(0xc8ccbe)); }); });
    [-1, 1].forEach(function (s) { S.loft([[0, 0, 0.115, 0.03, 0.03], [0, s * 0.05, 0.12, 0.026, 0.028], [0, s * 0.1, 0.113, 0.02, 0.022], [0, s * 0.15, 0.098, 0.015, 0.013], [0, s * 0.178, 0.1, 0.012, 0.011], [0, s * 0.186, 0.118, 0.009, 0.009]], Object.assign({ n: 8 }, met(0x9da396))); S.tube([[0, s * 0.02, 0.15, 0.014], [0, s * 0.085, 0.145, 0.012], [0, s * 0.135, 0.118, 0.007]], met(0xc0c5b6)); });
    S.loft([[0, 0, 0.1, 0.034], [0, 0, 0.07, 0.03], [0, 0, 0.045, 0.02], [0, 0, -0.06, 0.018], [0, 0, -0.1, 0.021], [0, 0, -0.125, 0.03], [0, 0, -0.14, 0.026]].reverse(), Object.assign({ n: 8, tube: true }, met(0x7d8478))); for (i = 0; i < 4; i++) { var a = i * TAU / 4 + 0.4; S.tube([[Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0.09, 0.006], [Math.cos(a) * 0.019, Math.sin(a) * 0.019, 0.02, 0.005], [Math.cos(a) * 0.019, Math.sin(a) * 0.019, -0.08, 0.005], [Math.cos(a) * 0.028, Math.sin(a) * 0.028, -0.125, 0.006]], met(0xb4baa8)); }
    twist(S, -0.36, -0.14, 0.0205, 0x2c2a2e, 3, 0x47444a); ring(S, -0.365, 0.024, 0.02, 0x9da2a4); knob(S, -0.41, 0.038, 0.075, 0xa2a8a8, 8);
  } };

  // 6. la crosse aux suppliciés : bois noir, trois traverses brisées, corps de bronze enlacés
  G.crosse = { tip: 1.25, two: 0.4, f: function (S) {
    var W = 0x2a201c, BZ = 0x8a6a34, i; S.loft([[0, 0, -0.9, 0.019], [0, 0, 0.62, 0.017]], Object.assign({ n: 8, tube: true }, lea(0x211a18))); [[-0.89, 0.026], [0.62, 0.028], [0.665, 0.033]].forEach(function (q) { ring(S, q[0], q[1], 0.03, 0x4a3a2a); }); S.loft([[0, 0, 0.66, 0.024], [0.004, 0.004, 0.8, 0.032], [-0.006, 0, 0.92, 0.026], [0.004, -0.004, 1.08, 0.028], [0, 0, 1.22, 0.02], [0, 0, 1.25, 0.026]], Object.assign({ n: 7, tube: true }, lea(W)));
    [[1.09, 0.2, 0.021], [0.99, 0.12, 0.018], [0.89, 0.082, 0.015]].forEach(function (q) { S.loft([[0, -q[1], q[0] - 0.008, 0.005], [0, -q[1] * 0.86, q[0], q[2]], [0, 0, q[0] + 0.006, q[2] * 1.1], [0, q[1] * 0.86, q[0], q[2]], [0, q[1], q[0] + 0.012, 0.004]], Object.assign({ n: 6, tube: true }, lea(W))); });
    function body(z, a, s) { function P(l) { S.tube(l.map(function (q) { var an = a + q[0], rr = 0.034 + q[2]; return [Math.cos(an) * rr, Math.sin(an) * rr, z + q[1] * s, q[3]]; }), met(BZ)); } P([[0, 0.11, 0.004, 0.02], [0.15, 0.06, 0.006, 0.022], [0.3, 0, 0.004, 0.016], [0.5, -0.05, 0.004, 0.018]]); P([[0.5, -0.05, 0.004, 0.013], [0.9, -0.09, 0.012, 0.011], [0.5, -0.17, 0.006, 0.008], [0.3, -0.2, 0.004, 0.006]]); P([[0.5, -0.05, 0.004, 0.012], [0.1, -0.12, 0.014, 0.01], [0.6, -0.2, 0.004, 0.007]]); P([[0, 0.1, 0.004, 0.01], [-0.7, 0.13, 0.004, 0.008], [-1.5, 0.19, 0.004, 0.006]]); P([[0, 0.1, 0.004, 0.01], [0.9, 0.15, 0.006, 0.008], [1.7, 0.09, 0.004, 0.006]]); var h = a + 0.05; S.ball(Math.cos(h) * 0.046, Math.sin(h) * 0.046, z + 0.15 * s, 0.018, 0.018, 0.022, met(sh(BZ, 1.2))); }
    body(1.05, 0.5, 1); body(0.93, 2.8, 0.9); body(0.82, 4.6, 0.9);
  } };

  // 7. le bâton-lanterne : verre rouge, volutes, candélabre, ronces en double hélice
  G.baton = { tip: 1.22, two: 0.36, f: function (S) {
    var I = 0x54585a, L = 0x8f9490, GD = 0x8a7a44, i, k, a; S.loft([[0, 0, -0.95, 0.012], [0, 0, 0.98, 0.012]], Object.assign({ n: 10, tube: true }, met(0x3c4042)));
    [[-0.93, 0.034, 0.05, L], [-0.87, 0.024, 0.04, I], [-0.76, 0.022, 0.05, GD], [-0.7, 0.027, 0.02, GD], [-0.55, 0.018, 0.12, I], [-0.36, 0.021, 0.03, L], [-0.22, 0.017, 0.16, I], [-0.09, 0.021, 0.02, L], [0.1, 0.021, 0.02, L], [0.22, 0.02, 0.09, I], [0.3, 0.032, 0.02, L], [0.38, 0.024, 0.08, I], [0.46, 0.03, 0.03, L], [0.79, 0.03, 0.03, L], [0.98, 0.022, 0.05, GD], [1.04, 0.018, 0.06, I], [1.08, 0.056, 0.014, L], [1.185, 0.044, 0.014, L], [1.21, 0.026, 0.03, I], [1.235, 0.034, 0.014, L]].forEach(function (q) { ring(S, q[0], q[1], q[2], q[3]); }); knob(S, 1.262, 0.028, 0.034, 0x6a6e70, 9);
    S.loft([[0, 0, 1.09, 0.033], [0, 0, 1.18, 0.033]], { c: 0xff5a48, b: 'o', n: 12, tube: true, g: 0.75 }); S.ball(0, 0, 1.13, 0.014, 0.014, 0.03, { c: 0xffe0b0, b: 'o', g: 2 }); for (i = 0; i < 4; i++) { a = i * TAU / 4; S.tube([[Math.cos(a) * 0.037, Math.sin(a) * 0.037, 1.085, 0.0035], [Math.cos(a) * 0.037, Math.sin(a) * 0.037, 1.185, 0.0035]], met(L)); }
    [-1, 1].forEach(function (s) { S.tube([[0, s * 0.02, 0.96, 0.008], [0, s * 0.05, 0.985, 0.007], [0, s * 0.09, 1.02, 0.006], [0, s * 0.098, 1.055, 0.006], [0, s * 0.075, 1.075, 0.006], [0, s * 0.055, 1.06, 0.005], [0, s * 0.062, 1.045, 0.004]], met(L)); });
    for (i = 0; i < 4; i++) { a = i * TAU / 4 + 0.78; var c = Math.cos(a), d = Math.sin(a); S.tube([[c * 0.02, d * 0.02, 0.86, 0.006], [c * 0.055, d * 0.055, 0.845, 0.005], [c * 0.088, d * 0.088, 0.87, 0.005], [c * 0.09, d * 0.09, 0.895, 0.005]], met(GD)); S.loft([[c * 0.09, d * 0.09, 0.893, 0.009], [c * 0.09, d * 0.09, 0.915, 0.015]], Object.assign({ n: 7, tube: true }, met(GD))); S.loft([[c * 0.09, d * 0.09, 0.91, 0.008], [c * 0.09, d * 0.09, 0.945, 0.0075]], { c: 0xe8dcc0, b: 'o', n: 7, tube: true }); S.ball(c * 0.09, d * 0.09, 0.958, 0.005, 0.005, 0.012, { c: 0xffd27a, b: 'o', g: 2 }); }
    for (k = 0; k < 2; k++) { var P = []; for (i = 0; i <= 30; i++) { a = i / 30 * TAU * 1.75 + k * Math.PI; P.push([Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0.48 + i * 0.0102, 0.0065]); if (i % 3 === 1) S.spike(P[i][0], P[i][1], P[i][2], Math.cos(a) * 0.02, Math.sin(a) * 0.02, 0.008, 0.005, met(I)); } S.tube(P, met(0x474c4c)); }
  } };
})();
