// Ville Sim — le monde : terrain, camp de départ, plans de construction, zone des ressources, biome des monstres.
(function () {
  'use strict';
  var VS = window.VS, T = THREE, C = CANNON, TAU = Math.PI * 2;
  var rand = VS.rand, pick = VS.pick;
  var W = VS.W = { obstacles: [], nodes: [], animals: [], camps: [] };

  W.FIRE = { x: 0, z: 3 };
  W.DEPOT = { x: 13, z: 3 };
  W.FORGE = { x: 16.5, z: 3 };
  W.MONUMENT = { x: 0, z: -31 };
  W.GRAVES = { x: -52, z: -40 };
  // la vallée : à l'ouest les vivants, à l'est la terre morte ; la rivière sépare la ville de ses ressources
  var flip = Math.random() < 0.5;
  W.ZONES = {
    farm: { x0: -62, x1: -38, z0: 50, z1: 79, label: 'CHAMPS - cueillette' },
    hunt: flip ? { x0: -7, x1: 16, z0: 50, z1: 79, label: 'TERRAINS DE CHASSE' } : { x0: -35, x1: -12, z0: 50, z1: 79, label: 'TERRAINS DE CHASSE' },
    wood: flip ? { x0: -35, x1: -10, z0: 50, z1: 79, label: 'FORÊT DES BÛCHERONS' } : { x0: -9, x1: 16, z0: 50, z1: 79, label: 'FORÊT DES BÛCHERONS' },
    stone: { x0: 19, x1: 42, z0: 50, z1: 79, label: 'CARRIÈRE DE PIERRE' },
    mine: { x0: 45, x1: 68, z0: 50, z1: 79, label: 'MINE DE MINERAI PRÉCIEUX' }
  };
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // rivière : méandre propre à chaque partie, trois ponts dans l'axe des rues, un pont d'os à l'est
  var R0 = rand(0, 6), R1 = rand(0, 6), HW = 2.5; W.RIVER = { w: HW };
  W.rz = function (x) { return 43 + Math.sin(x * 0.045 + R0) * 0.75 + Math.sin(x * 0.11 + R1) * 0.35 + Math.max(0, x - 78) * 0.12 + Math.max(0, -66 - x) * 0.25; };
  W.BRIDGES = [-26.5, 0, 26.5, 72];
  function nz(x, z) { return Math.sin(x * 0.21 + R0) * Math.cos(z * 0.17 + R1) * 0.5 + Math.sin(x * 0.07 - z * 0.09 + R1) * 0.5; }
  function sst(a, b, v) { v = VS.clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  // relief : lit creusé, montagnes en couronne ; tout l'espace habité reste plat
  W.h = function (x, z) {
    var rim = Math.max(sst(83, 104, z) * (x > 40 ? 1.7 : 1), sst(-87, -108, z), sst(-82, -100, x), sst(142, 160, x) * 1.5), far = Math.max(z - 95, -95 - z, -90 - x, x - 145, 0);
    var h = rim * (9 + nz(x, z) * 7 + nz(z * 1.9, x * 1.7) * 3) * (1 - sst(18, 80, far)); var d = Math.abs(z - W.rz(x)); return h * sst(6, 16, d) - 1 * (1 - sst(HW - 0.7, HW + 0.8, d));
  };
  W.TOWERS = [[47, -22], [-47, -22], [47, 14], [-47, 14], [47, 34], [-47, 34]];
  W.PLOTS = [[-18, -15], [6, -15], [-6, 19], [18, 19], [-6, -15], [18, -15], [-18, 19], [6, 19]];
  W.DISTRICT = []; [-45, -58, -71].forEach(function (z) { [-42, -30, -18, 18, 30, 42].forEach(function (x) { W.DISTRICT.push({ x: x, z: z }); }); });

  shuffle(W.PLOTS); for (var dr = 0; dr < 3; dr++) { var rw = shuffle(W.DISTRICT.slice(dr * 6, dr * 6 + 6)); for (var dk = 0; dk < 6; dk++) W.DISTRICT[dr * 6 + dk] = rw[dk]; }

  // ---------- sol peint ----------
  var BOUNDS = W.BOUNDS = { x0: -90, x1: 145, z0: -95, z1: 95 };
  var PX = 6, cv = document.createElement('canvas');
  cv.width = (BOUNDS.x1 - BOUNDS.x0) * PX; cv.height = (BOUNDS.z1 - BOUNDS.z0) * PX;
  var g = cv.getContext('2d'), tex = new T.CanvasTexture(cv);
  tex.anisotropy = 4;
  function gx(x) { return (x - BOUNDS.x0) * PX; }
  function gz(z) { return (z - BOUNDS.z0) * PX; }
  function patch(x0, z0, x1, z1, color) { g.fillStyle = color; g.fillRect(gx(x0), gz(z0), (x1 - x0) * PX, (z1 - z0) * PX); }
  function noise(x0, z0, x1, z1, n, colors, size) { for (var i = 0; i < n; i++) { g.fillStyle = pick(colors); g.fillRect(gx(rand(x0, x1)), gz(rand(z0, z1)), size * PX * rand(0.5, 1.2), size * PX * rand(0.5, 1.2)); } }
  function blob(x, z, r, color) { var gr = g.createRadialGradient(gx(x), gz(z), 0, gx(x), gz(z), r * PX); gr.addColorStop(0, color); gr.addColorStop(0.65, color); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(gx(x - r), gz(z - r), r * 2 * PX, r * 2 * PX); }
  function paintGround() {
    patch(BOUNDS.x0, BOUNDS.z0, BOUNDS.x1, BOUNDS.z1, '#77805a');
    noise(BOUNDS.x0, BOUNDS.z0, BOUNDS.x1, BOUNDS.z1, 9000, ['#6f7953', '#7f8960', '#737c52', '#828763'], 1);
    blob(0, 2, 30, 'rgba(146,122,88,0.85)'); noise(-22, -14, 22, 20, 700, ['#8f7a57', '#9d8663', '#846f4e'], 0.5);
    trail([[-74, 37.6], [-40, 37.4], [0, 37.6], [40, 37.4], [74, 37.8]], 2.6, '#96835f'); patch(-2.2, 8, 2.2, 40, '#96835f');
    var Z = W.ZONES, k, r, i;
    // sentiers : du pont le plus proche jusqu'au cœur de chaque zone
    for (k in Z) { var cx = (Z[k].x0 + Z[k].x1) / 2, br = W.BRIDGES.slice(0, 3).sort(function (a, b) { return Math.abs(a - cx) - Math.abs(b - cx); })[0]; trail([[br, 46], [br + (cx - br) * 0.25, 48.4], [cx - (cx - br) * 0.2, 49.5], [cx, 58]], 2.2, '#94815e'); }
    shape(Z.farm, '#7a6440', function () { for (r = Z.farm.z0 - 2; r < Z.farm.z1 + 2; r += 1.5) patch(Z.farm.x0 - 3, r, Z.farm.x1 + 3, r + 0.6, '#69532f'); });
    shape(Z.hunt, '#66804a', function () { noise(Z.hunt.x0 - 3, Z.hunt.z0 - 2, Z.hunt.x1 + 3, Z.hunt.z1 + 3, 900, ['#739055', '#5a7340', '#8a9458'], 0.5); noise(Z.hunt.x0, Z.hunt.z0, Z.hunt.x1, Z.hunt.z1, 60, ['#c9b85a', '#b8a0c0', '#d8d4c0'], 0.25); });
    shape(Z.wood, '#4f6138', function () { noise(Z.wood.x0 - 3, Z.wood.z0 - 2, Z.wood.x1 + 3, Z.wood.z1 + 3, 1000, ['#46572f', '#5b6b40', '#6a5838'], 0.55); });
    shape(Z.stone, '#918b7e', function () { noise(Z.stone.x0 - 3, Z.stone.z0 - 2, Z.stone.x1 + 3, Z.stone.z1 + 3, 900, ['#a19b8e', '#7d776b', '#b0aa9c'], 0.6); });
    shape(Z.mine, '#5d5258', function () { noise(Z.mine.x0 - 3, Z.mine.z0 - 2, Z.mine.x1 + 3, Z.mine.z1 + 3, 900, ['#4b4048', '#6d5f6c', '#584a66'], 0.6); });
    // montagnes : la roche affleure sur les pentes
    for (i = 0; i < 9000; i++) { var mx = rand(BOUNDS.x0, BOUNDS.x1), mz = rand(BOUNDS.z0, BOUNDS.z1), mh = W.h(mx, mz); if (mh > 0.6 && mx < 90) { g.fillStyle = pick(mh > 3 ? ['#8b867b', '#7a756b', '#99948a'] : ['#6d7352', '#7a7760', '#667050']); g.fillRect(gx(mx), gz(mz), PX * rand(0.8, 2), PX * rand(0.6, 1.6)); } }
    // biome des monstres : terre morte à l'est
    var gr = g.createLinearGradient(gx(62), 0, gx(82), 0); gr.addColorStop(0, 'rgba(78,62,68,0)'); gr.addColorStop(1, 'rgba(78,62,68,1)');
    g.fillStyle = gr; g.fillRect(gx(62), 0, 20 * PX, gz(BOUNDS.z1)); patch(82, BOUNDS.z0, BOUNDS.x1, BOUNDS.z1, '#5c4a52');
    noise(76, BOUNDS.z0, BOUNDS.x1 - 2, BOUNDS.z1, 2600, ['#332529', '#46343a', '#2b2024', '#54333a'], 1.1);
    // berges : herbe grasse, sable mouillé, vase, puis l'eau noire des terres mortes
    [[4.6, 'rgba(92,112,62,0.75)'], [3.5, '#a3946c'], [2.8, '#6f6448'], [2, '#4c4a3c']].forEach(function (q) { var p = []; for (var x = BOUNDS.x0 - 4; x <= 80; x += 4) p.push([x, W.rz(x)]); trail(p, q[0] * 2, q[1]); });
    var p2 = []; for (var x2 = 78; x2 <= BOUNDS.x1 + 4; x2 += 4) p2.push([x2, W.rz(x2)]); trail(p2, 7, '#1f161c');
    tex.needsUpdate = true;
  }
  // trait courbe et lisse ; contour irrégulier d'une zone
  function trail(p, w, c) { g.strokeStyle = c; g.lineWidth = w * PX; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(gx(p[0][0]), gz(p[0][1])); for (var i = 1; i < p.length - 1; i++) g.quadraticCurveTo(gx(p[i][0]), gz(p[i][1]), gx((p[i][0] + p[i + 1][0]) / 2), gz((p[i][1] + p[i + 1][1]) / 2)); g.lineTo(gx(p[p.length - 1][0]), gz(p[p.length - 1][1])); g.stroke(); }
  function shape(Z, c, fill) {
    var cx = (Z.x0 + Z.x1) / 2, cz = (Z.z0 + Z.z1) / 2, rx = (Z.x1 - Z.x0) / 2, rzz = (Z.z1 - Z.z0) / 2, s = rand(0, 9);
    function path(k) { g.beginPath(); for (var i = 0; i <= 60; i++) { var a = i / 60 * TAU, ca = Math.cos(a), sa = Math.sin(a), q = Math.pow(Math.pow(Math.abs(ca), 5) + Math.pow(Math.abs(sa), 5), -0.2), j = 1 + (Math.sin(a * 3 + s) * 0.05 + Math.sin(a * 7 + s * 2) * 0.035) + k; g.lineTo(gx(cx + ca * q * rx * j), gz(cz + sa * q * rzz * Math.min(j, 1.06))); } g.closePath(); }
    g.save(); g.fillStyle = c; [0.14, 0.09, 0.045].forEach(function (k) { g.globalAlpha = 0.28; path(k); g.fill(); }); g.globalAlpha = 1; path(0); g.fill(); g.clip(); fill(); g.restore();
  }
  W.paint = { patch: patch, noise: noise, blob: blob, trail: trail, done: function () { tex.needsUpdate = true; } };
  paintGround();
  function terrain(w, d, sx, sz, cx, cz, mat, f) { var G = new T.PlaneGeometry(w, d, sx, sz); G.rotateX(-Math.PI / 2); var P = G.attributes.position; for (var i = 0; i < P.count; i++) P.setY(i, f(P.getX(i) + cx, P.getZ(i) + cz)); G.computeVertexNormals(); var m = new T.Mesh(G, mat); m.position.set(cx, 0, cz); m.receiveShadow = true; VS.scene.add(m); return m; }
  var BX = (BOUNDS.x0 + BOUNDS.x1) / 2, groundMesh = terrain(BOUNDS.x1 - BOUNDS.x0, BOUNDS.z1 - BOUNDS.z0, 235, 190, BX, 0, new T.MeshLambertMaterial({ map: tex }), W.h);
  var skirt = terrain(660, 620, 110, 104, BX, 0, new T.MeshLambertMaterial({ color: 0x6b6f56 }), function (x, z) { return x > BOUNDS.x0 + 2 && x < BOUNDS.x1 - 2 && z > BOUNDS.z0 + 2 && z < BOUNDS.z1 - 2 ? -5 : W.h(x, z) - 0.05; }); W.groundMat = groundMesh.material; W.skirtMat = skirt.material;
  // l'eau : ruban qui coule vers l'est et noircit en entrant chez la Horde
  (function water() {
    var n = 118, pos = [], uv = [], col = [], idx = [], c0 = new T.Color(0x6fa3a8), c1 = new T.Color(0x4a2038), c = new T.Color();
    for (var i = 0; i <= n; i++) { var x = -90 + i * 2; [-1, 1].forEach(function (s) { pos.push(x, -0.3, W.rz(x) + s * (HW + 0.7)); uv.push(x / 9, s * 0.35); c.copy(c0).lerp(c1, sst(56, 86, x)); col.push(c.r, c.g, c.b); }); if (i < n) { var k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    var G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); G.setAttribute('color', new T.Float32BufferAttribute(col, 3)); G.setIndex(idx); G.computeVertexNormals();
    var wc = document.createElement('canvas'); wc.width = 256; wc.height = 128; var w = wc.getContext('2d'); w.fillStyle = '#b8c4c4'; w.fillRect(0, 0, 256, 128); for (i = 0; i < 90; i++) { var y = rand(0, 128), xx = rand(0, 256), l = rand(20, 90); w.strokeStyle = pick(['rgba(255,255,255,0.35)', 'rgba(255,255,255,0.16)', 'rgba(30,60,70,0.25)']); w.lineWidth = rand(0.8, 2.4); [0, -256].forEach(function (o) { w.beginPath(); w.moveTo(xx + o, y); w.quadraticCurveTo(xx + o + l / 2, y + rand(-5, 5), xx + o + l, y); w.stroke(); }); }
    var wt = new T.CanvasTexture(wc); wt.wrapS = wt.wrapT = T.RepeatWrapping; W.water = wt; var m = new T.Mesh(G, new T.MeshPhongMaterial({ map: wt, vertexColors: true, transparent: true, opacity: 0.9, shininess: 90, specular: 0x9ab4bc })); m.receiveShadow = true; VS.scene.add(m);
  })();
  // ponts
  W.BRIDGES.forEach(function (x, bi) {
    var z = W.rz(x), L = HW + 1.5, bone = bi === 3, i, s; function b(sz, p, c, t, e) { VS.block(Object.assign({ s: sz, p: p, c: c, t: t }, e)); }
    for (i = 0; i < 13; i++) b([3.7, 0.18, L * 2 / 13 * 0.93], [x + (bone ? rand(-0.12, 0.12) : 0), -0.06, z - L + (i + 0.5) * L * 2 / 13], bone ? pick([0xcfc6ae, 0xb8ad94]) : pick([0x7d6242, 0x8a6d4a, 0x71583a]), bone ? 'plain' : 'plank');
    for (s = -1; s < 2; s += 2) { if (bone) for (i = 0; i < 6; i++) b([0.16, 1.7, 0.2], [x + s * 1.75, 0.6, z - L + 0.5 + i * 1.35], 0xd8cfb8, 'plain', { rz: s * 0.35 }); else { b([0.5, 0.75, L * 2 + 0.6], [x + s * 1.95, 0.24, z], 0x958d7e, 'brick'); b([0.62, 0.12, L * 2 + 0.8], [x + s * 1.95, 0.66, z], 0xb0a898); [-1, 1].forEach(function (e) { b([0.8, 1.3, 0.8], [x + s * 1.95, 0.5, z + e * (L + 0.3)], 0xa39b8b, 'brick'); b([0.36, 0.3, 0.36], [x + s * 1.95, 1.32, z + e * (L + 0.3)], 0xffd58a, 'glow'); }); } b([0.5, 0.7, L * 2], [x + s * 1.5, -0.45, z], bone ? 0x5a4a48 : 0x6f685c); }
  });
  // roseaux, pierres, nénuphars
  for (var ri = 0; ri < 150; ri++) { var rx = rand(-86, 66), side = Math.random() < 0.5 ? -1 : 1; if (W.BRIDGES.some(function (b) { return Math.abs(b - rx) < 4; })) continue; var rzv = W.rz(rx) + side * (HW + rand(0.1, 0.9)), q = Math.random(); if (q < 0.7) for (var rk = 0; rk < 3; rk++) { var rh = rand(0.7, 1.5); VS.block({ s: [0.07, rh, 0.07], p: [rx + rand(-0.4, 0.4), rh / 2 - 0.4, rzv + rand(-0.25, 0.25)], c: pick([0x6f8a42, 0x87984e, 0x5a7538]), rz: rand(-0.14, 0.14) }); } else if (q < 0.9) VS.block({ s: [rand(0.4, 1), rand(0.4, 0.7), rand(0.4, 0.9)], p: [rx, -0.15, rzv], c: 0x7f7a70, ry: rand(0, 3) }); else VS.block({ s: [0.5, 0.04, 0.5], p: [rx, -0.26, rzv - side * 1.2], c: 0x4f7a3c, ry: rand(0, 3) }); }

  // trottoirs et lampadaires : arrivent avec le premier bâtiment terminé
  W.lamps = [];
  W.paveStreets = function () {
    if (W.paved) return; W.paved = true;
    [[-51, -7.5, 51, -4.5], [-51, 10.5, 51, 13.5], [-28, -40, -25, 40], [25, -40, 28, 40], [-50, -39, 50, -36], [-2.5, -36, 2.5, -7], [-2, 13.5, 2, 40]].forEach(function (s) {
      patch(s[0] - 0.4, s[1] - 0.4, s[2] + 0.4, s[3] + 0.4, '#8d897f'); patch(s[0], s[1], s[2], s[3], '#b3aea2');
      for (var x = s[0]; x < s[2]; x += 1.5) patch(x, s[1], x + 0.12, s[3], '#8d897f');
    });
    tex.needsUpdate = true;
    var spots = [];
    for (var x = -36; x <= 36; x += 12) { spots.push([x, -8.2]); spots.push([x + 6, 14.2]); }
    for (var z = -32; z <= 32; z += 13) { spots.push([-29, z]); spots.push([29, z]); }
    spots.forEach(function (s) {
      VS.block({ s: [0.18, 3.6, 0.18], p: [s[0], 1.8, s[1]], c: 0x2c2a28 }, true);
      VS.block({ s: [0.55, 0.12, 0.55], p: [s[0], 3.93, s[1]], c: 0x2c2a28 }, true);
      W.lamps.push(VS.block({ s: [0.36, 0.3, 0.36], p: [s[0], 3.72, s[1]], c: 0xffd58a, t: 'glow' }, true));
    });
  };

  // ---------- obstacles ----------
  W.addObstacle = function (x, z, w, d, h) {
    var o = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 };
    var b = new C.Body({ mass: 0 }); b.addShape(new C.Box(new C.Vec3(w / 2, (h || 3) / 2, d / 2))); b.position.set(x, (h || 3) / 2, z); b.collisionFilterGroup = 1; b.collisionFilterMask = 2; VS.world.addBody(b);
    o.body = b; W.obstacles.push(o); return o;
  };
  W.removeObstacle = function (o) { var i = W.obstacles.indexOf(o); if (i >= 0) { W.obstacles.splice(i, 1); VS.world.removeBody(o.body); } };
  function segHit(ax, az, bx, bz, o, m) {
    var x0 = o.x0 - m, x1 = o.x1 + m, z0 = o.z0 - m, z1 = o.z1 + m, t0 = 0, t1 = 1, dx = bx - ax, dz = bz - az;
    var p = [-dx, dx, -dz, dz], q = [ax - x0, x1 - ax, az - z0, z1 - az];
    for (var i = 0; i < 4; i++) { if (p[i] === 0) { if (q[i] < 0) return -1; } else { var r = q[i] / p[i]; if (p[i] < 0) { if (r > t1) return -1; if (r > t0) t0 = r; } else { if (r < t0) return -1; if (r < t1) t1 = r; } } }
    return t0;
  }
  // point à viser pour contourner le premier bâtiment sur le chemin
  // d'une rive à l'autre, on passe par un pont
  W.waypoint = function (ax, az, bx, bz) {
    var sa = az - W.rz(ax), sb = bz - W.rz(bx), e = HW + 2.6;
    if (sa * sb < 0 || Math.abs(sa) < HW + 1.2) {
      var best = W.BRIDGES[0], bd = 1e9; W.BRIDGES.forEach(function (b) { var d = Math.abs(b - ax) * (Math.abs(sa) < HW + 1.2 ? 9 : 1) + Math.abs(b - bx); if (d < bd) { bd = d; best = b; } });
      var z = W.rz(best), go = sb > 0 ? 1 : -1; if (sa * sb < 0 || Math.abs(az - z) < HW + 1.2) { if (Math.abs(ax - best) < 1.3 && Math.abs(az - z) < e + 1) return { x: best, z: z + go * (e + 0.4) }; var end = { x: best, z: z - go * e }; return around(ax, az, end.x, end.z) || end; }
    }
    return around(ax, az, bx, bz);
  };
  function around(ax, az, bx, bz) {
    var first = null, ft = 2;
    for (var i = 0; i < W.obstacles.length; i++) { var o = W.obstacles[i], t = segHit(ax, az, bx, bz, o, 0.45); if (t >= 0 && t < ft && !(bx > o.x0 - 0.45 && bx < o.x1 + 0.45 && bz > o.z0 - 0.45 && bz < o.z1 + 0.45)) { ft = t; first = o; } }
    if (!first) return null;
    var m = 1.0, cs = [[first.x0 - m, first.z0 - m], [first.x1 + m, first.z0 - m], [first.x0 - m, first.z1 + m], [first.x1 + m, first.z1 + m]], best = null, bd = 1e9;
    for (var j = 0; j < 4; j++) { var c = cs[j], da = Math.hypot(c[0] - ax, c[1] - az); if (da < 0.7 || segHit(ax, az, c[0], c[1], first, 0.4) >= 0) continue; var d = da + Math.hypot(bx - c[0], bz - c[1]); if (d < bd) { bd = d; best = c; } }
    return best ? { x: best[0], z: best[1] } : null;
  }
  W.pushOut = function (a, r) {
    for (var i = 0; i < W.obstacles.length; i++) {
      var o = W.obstacles[i];
      if (a.x > o.x0 - r && a.x < o.x1 + r && a.z > o.z0 - r && a.z < o.z1 + r) {
        var l = a.x - (o.x0 - r), rr = o.x1 + r - a.x, u = a.z - (o.z0 - r), d = o.z1 + r - a.z, m = Math.min(l, rr, u, d);
        if (m === l) a.x = o.x0 - r; else if (m === rr) a.x = o.x1 + r; else if (m === u) a.z = o.z0 - r; else a.z = o.z1 + r;
      }
    }
    var rv = W.rz(a.x), dv = a.z - rv, lim = HW + 0.35; if (Math.abs(dv) < lim) { var on = null; for (i = 0; i < W.BRIDGES.length; i++) if (Math.abs(a.x - W.BRIDGES[i]) < 2.3) on = W.BRIDGES[i]; if (on != null) a.x = VS.clamp(a.x, on - 1.35, on + 1.35); else a.z = rv + (dv < 0 ? -lim : lim); }
    a.x = VS.clamp(a.x, BOUNDS.x0 + 2, BOUNDS.x1 - 2); a.z = VS.clamp(a.z, BOUNDS.z0 + 2, BOUNDS.z1 - 2);
  };

  // ---------- plans de construction (listes de blocs, posés du bas vers le haut) ----------
  function Plan() { this.p = []; } W.Plan = Plan;
  Plan.prototype.b = function (w, h, d, x, y, z, c, t, extra) { var o = { s: [w, h, d], p: [x, y, z], c: c, t: t }; if (extra) for (var k in extra) o[k] = extra[k]; this.p.push(o); return this; };
  // coque de murs en tronçons ; door = 'n' (-z), 's' (+z), 'e' (+x), 'w' (-x)
  Plan.prototype.walls = function (x, z, w, d, y0, rows, rh, c, t, door, win) {
    var self = this;
    ['n', 's', 'e', 'w'].forEach(function (side) {
      var along = side === 'n' || side === 's', len = along ? w : d, n = Math.max(3, Math.round(len / 1.5)), seg = len / n;
      for (var r = 0; r < rows; r++) for (var i = 0; i < n; i++) {
        var u = -len / 2 + seg * (i + 0.5), y = y0 + rh * (r + 0.5);
        var bx = along ? x + u : x + (side === 'e' ? 1 : -1) * (w / 2 - 0.15), bz = along ? z + (side === 's' ? 1 : -1) * (d / 2 - 0.15) : z + u;
        if (door === side && i === (n >> 1) && y - y0 < 2.2) continue;
        var isWin = win && (i % 2 === 1) && ((r % win.every) === win.row);
        if (isWin) self.b(along ? seg * 0.99 : 0.16, rh * 0.98, along ? 0.16 : seg * 0.99, bx, y, bz, win.c, win.glow ? 'glow' : 'plain');
        else self.b(along ? seg * 0.99 : 0.3, rh * 0.98, along ? 0.3 : seg * 0.99, bx, y, bz, c, t);
      }
    });
    return this;
  };
  Plan.prototype.gable = function (x, z, w, d, y, c, t) {
    for (var i = 0; i < 4; i++) { var dd = d + 0.8 - i * (d / 4 + 0.1); this.b(w + 0.7, 0.34, Math.max(0.5, dd), x, y + i * 0.33, z, VS.shade(c, 1 - i * 0.04), t); }
    return this;
  };
  Plan.prototype.sorted = function () { return this.p.sort(function (a, b) { return (a.p[1] - a.s[1] / 2) - (b.p[1] - b.s[1] / 2); }); };

  // cabane de fortune : planches et tôle rouillée
  W.shack = function (x, z, door, i) {
    var P = new Plan(), woods = [0x8a6a48, 0x776043, 0x917350, 0x685440], rust = [0x8d6248, 0x7b6a5e, 0x9a6b42];
    P.b(5, 0.14, 4.2, x, 0.07, z, 0x6b5a46, 'plank');
    ['n', 's', 'e', 'w'].forEach(function (side) {
      var along = side === 'n' || side === 's', len = along ? 4.8 : 4, n = along ? 6 : 5, seg = len / n;
      for (var k = 0; k < n; k++) {
        if (door === side && (k === 2 || k === 3)) continue;
        var u = -len / 2 + seg * (k + 0.5), h = rand(1.85, 2.25), tin = Math.random() < 0.3;
        P.b(along ? seg * 0.94 : 0.14, h, along ? 0.14 : seg * 0.94, along ? x + u : x + (side === 'e' ? 2.4 : -2.4), h / 2, along ? z + (side === 's' ? 2 : -2) : z + u, tin ? pick(rust) : woods[(i + k) % 4], tin ? 'metal' : 'plank');
      }
    });
    for (var r = 0; r < 4; r++) P.b(1.45, 0.1, 5.1, x - 2.1 + r * 1.4, 2.32 + (r % 2) * 0.06, z, pick(rust), 'metal', { rz: rand(-0.05, 0.05), ry: rand(-0.04, 0.04) });
    P.b(0.9, 0.12, 0.9, x + 1.2, 2.45, z - 1, 0x55504a, 'plain'); P.b(0.7, 0.7, 0.7, x + 3.1, 0.35, z + (door === 's' ? 1.6 : -1.6), 0x80603a, 'plank');
    return P.p;
  };
  // maison en briques
  W.house = function (x, z, door, i) {
    var P = new Plan(), wall = [0xb0644a, 0xa9785a, 0xc08a62, 0x9c5a48][i % 4], roof = [0x6a342c, 0x3f4d5c, 0x4d5a3a, 0x7a4a32][(i + 1) % 4];
    P.b(6.2, 0.3, 5.2, x, 0.15, z, 0x8b857a, 'plain');
    P.walls(x, z, 6, 5, 0.3, 5, 0.6, wall, 'brick', door, null);
    var dz = door === 's' ? 1 : -1;
    [-2, 2].forEach(function (u) { P.b(0.9, 0.9, 0.08, x + u, 1.9, z + dz * 2.52, 0xffdc9a, 'glow'); P.b(1.05, 0.12, 0.14, x + u, 1.4, z + dz * 2.55, 0xe6ddc8); });
    P.b(1.3, 0.18, 0.7, x, 2.6, z + dz * 2.75, roof, 'plank');
    P.gable(x, z, 6, 5, 3.45, roof, 'plank');
    P.b(0.6, 1.5, 0.6, x + 1.9, 4.3, z - 0.8, 0x7a4636, 'brick');
    return P.sorted();
  };
  var PUB = W.PUBLIC = {
    mairie: { n: 'Mairie', x: 34, z: -16, w: 9, d: 8, door: 'w', cost: 55, mat: 55, bonus: 'un maire, des décrets, le moral remonte' },
    boulangerie: { n: 'Boulangerie', x: 34, z: 3, w: 7, d: 6, door: 'w', cost: 30, mat: 34, bonus: 'du pain : nourriture régulière' },
    cafe: { n: 'Café', x: -34, z: 3, w: 7, d: 6, door: 'e', cost: 30, mat: 30, bonus: 'les colères retombent plus vite' },
    marche: { n: 'Marché', x: -34, z: 21, w: 8, d: 7, door: 'e', cost: 40, mat: 36, bonus: 'impôts +40 %, commerçants' },
    armurerie: { n: 'Armurerie', x: 34, z: 21, w: 7, d: 7, door: 'w', cost: 45, mat: 50, bonus: 'armes et armures moins chères' },
    ecole: { n: 'École', x: -34, z: -16, w: 9, d: 8, door: 'e', cost: 60, mat: 60, bonus: 'récoltes +20 %' },
    hopital: { n: 'Hôpital', x: -34, z: -31, w: 9, d: 7, door: 'e', cost: 70, mat: 70, bonus: 'moins de morts, les blessés guérissent' }
  };
  // chaque ville distribue autrement ses bâtiments autour de la place
  [['mairie', 'ecole', 'hopital'], ['boulangerie', 'cafe', 'marche', 'armurerie']].forEach(function (ks) { var spots = shuffle(ks.map(function (k) { return [PUB[k].x, PUB[k].z, PUB[k].door]; })); ks.forEach(function (k, i) { PUB[k].x = spots[i][0]; PUB[k].z = spots[i][1]; PUB[k].door = spots[i][2]; }); });
  W.publicPlan = function (key) {
    var B = PUB[key], P = new Plan(), x = B.x, z = B.z, w = B.w, d = B.d, dir = B.door === 'w' ? -1 : 1;
    var col = { mairie: 0xd8ccb2, boulangerie: 0xd9b384, cafe: 0x8f5d48, marche: 0xcbb48e, armurerie: 0x6e6a66, ecole: 0xc99a52, hopital: 0xe2ded4 }[key];
    var roof = { mairie: 0x3f4f68, boulangerie: 0x8c3b2e, cafe: 0x2f2a28, marche: 0x41643f, armurerie: 0x35373c, ecole: 0x9c4a2c, hopital: 0x78828c }[key];
    var floors = key === 'mairie' || key === 'hopital' || key === 'ecole' ? 2 : 1;
    P.b(w + 0.8, 0.3, d + 0.8, x, 0.15, z, 0x8f8a80);
    P.walls(x, z, w, d, 0.3, floors * 4, 0.75, col, key === 'hopital' ? 'plain' : 'brick', B.door, { every: 4, row: 2, c: 0xffd9a0, glow: true });
    var top = 0.3 + floors * 3;
    if (key === 'mairie') { for (var c = -3; c <= 3; c += 2) P.b(0.45, top, 0.45, x + dir * (w / 2 + 1), top / 2, z + c, 0xe8e2d2); P.b(1.5, 0.35, d, x + dir * (w / 2 + 0.8), top + 0.15, z, 0xe8e2d2); P.gable(x, z, w, d, top + 0.35, roof, 'plank'); P.b(0.14, 3, 0.14, x, top + 2.8, z, 0x2c2a28); P.b(0.06, 0.8, 1.3, x, top + 3.8, z + 0.65, 0x2f4a8c); }
    else if (key === 'armurerie') { P.b(w + 0.5, 0.4, d + 0.5, x, top + 0.2, z, roof, 'metal'); for (var m = 0; m < 4; m++) [-1, 1].forEach(function (s) { P.b(0.8, 0.6, 0.8, x - w / 2 + 0.4 + m * (w - 0.8) / 3, top + 0.7, z + s * (d / 2 - 0.3), 0x5c5854, 'brick'); }); P.b(1, 1.6, 1, x - dir * 2, top + 1, z - 2, 0x4a4440, 'brick'); }
    else P.gable(x, z, w, d, top + 0.17, roof, 'plank');
    if (key === 'boulangerie' || key === 'cafe' || key === 'marche') for (var a = 0; a < 5; a++) P.b(1.3, 0.12, d / 5, x + dir * (w / 2 + 0.7), 2.55, z - d / 2 + (a + 0.5) * d / 5, a % 2 ? 0xe9e2d0 : key === 'cafe' ? 0x3c5c44 : 0x9a3d32);
    if (key === 'cafe') [-2, 2].forEach(function (u) { P.b(1, 0.1, 1, x + dir * (w / 2 + 2), 0.85, z + u, 0xd8d0c0); P.b(0.12, 0.8, 0.12, x + dir * (w / 2 + 2), 0.42, z + u, 0x333030); });
    if (key === 'boulangerie') P.b(1, 2, 1, x - dir * 2, top + 1.2, z + 1.5, 0x7a4636, 'brick');
    if (key === 'marche') for (var s2 = -1; s2 <= 1; s2++) P.b(0.9, 0.7, 1.4, x + dir * (w / 2 + 1.3), 0.35, z + s2 * 2.2, pick([0x9a3d32, 0xc28a2c, 0x56733a]), 'plank');
    if (key === 'hopital') { P.b(0.1, 1.8, 0.55, x + dir * (w / 2 + 0.03), top - 0.9, z, 0xb8342c); P.b(0.1, 0.55, 1.8, x + dir * (w / 2 + 0.04), top - 0.9, z, 0xb8342c); }
    if (key === 'ecole') { P.b(1.6, 1.6, 1.6, x, top + 1.9, z, col, 'brick'); P.b(2, 0.3, 2, x, top + 2.85, z, roof); P.b(0.5, 0.5, 0.5, x + dir * 0.6, top + 2, z, 0xd8b04a); }
    return P.sorted();
  };
  W.monumentPlan = function () {
    var P = new Plan(), x = W.MONUMENT.x, z = W.MONUMENT.z, st = 0xb9b2a4, br = 0x8a6f3c;
    P.b(7, 0.5, 7, x, 0.25, z, st); P.b(5.4, 0.5, 5.4, x, 0.75, z, st);
    for (var i = 0; i < 3; i++) P.b(3.4, 0.7, 3.4, x, 1.35 + i * 0.7, z, st, 'brick');
    [-0.6, 0.6].forEach(function (u) { for (var k = 0; k < 3; k++) P.b(0.8, 0.8, 0.8, x + u, 3.5 + k * 0.8, z, br); });
    for (var t = 0; t < 3; t++) P.b(2.2, 0.9, 1.2, x, 5.9 + t * 0.9, z, br);
    P.b(1.3, 1.3, 1.3, x, 9, z, br); P.b(0.6, 3, 0.6, x - 1.4, 7.3, z, br); P.b(0.6, 3, 0.6, x + 1.4, 8.8, z, br); P.b(0.3, 2.6, 0.3, x + 1.4, 11.2, z, 0x5a4a2a);
    P.b(0.7, 0.9, 0.7, x + 1.4, 12.9, z, 0xff9a30, 'glow');
    return P.p;
  };
  W.towerPlan = function (x, z) {
    var P = new Plan();
    for (var lv = 0; lv < 5; lv++) { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { P.b(0.34, 1.2, 0.34, x + c[0] * 0.9, 0.6 + lv * 1.2, z + c[1] * 0.9, 0x6b4d30, 'plank'); }); if (lv % 2) P.b(2, 0.16, 0.16, x, lv * 1.2, z - 0.9, 0x5a4028, 'plank'); }
    P.b(3, 0.25, 3, x, 6.1, z, 0x86683f, 'plank');
    [[0, -1.4, 3, 0.16], [0, 1.4, 3, 0.16], [-1.4, 0, 0.16, 3], [1.4, 0, 0.16, 3]].forEach(function (q) { P.b(q[2], 0.7, q[3], x + q[0], 6.6, z + q[1], 0x6b4d30, 'plank'); });
    [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]].forEach(function (c) { P.b(0.14, 1.5, 0.14, x + c[0], 7.6, z + c[1], 0x5a4028); });
    P.gable(x, z, 3, 3, 8.45, 0x6a342c, 'plank');
    return P.p;
  };
  // quartier neuf : le style suit la richesse de la ville
  W.STYLES = [
    { k: 'bois', n: 'maison en bois', cost: 14, mat: 14, ore: 0, h: 2 },
    { k: 'tole', n: 'atelier en tôle', cost: 30, mat: 22, ore: 0, h: 3 },
    { k: 'moderne', n: 'immeuble moderne', cost: 70, mat: 36, ore: 0, h: 3 },
    { k: 'hauss', n: 'immeuble haussmannien', cost: 130, mat: 55, ore: 1, h: 4 },
    { k: 'gothique', n: 'maison gothique', cost: 210, mat: 65, ore: 3, h: 4 },
    { k: 'futur', n: 'tour futuriste', cost: 320, mat: 75, ore: 8, h: 6 }];
  W.stylePlan = function (k, x, z) {
    var P = new Plan(), i;
    if (k === 'bois') { P.b(7, 0.3, 6, x, 0.15, z, 0x6e553a, 'plank'); P.walls(x, z, 6.6, 5.6, 0.3, 5, 0.55, 0x8d6238, 'plank', 's', { every: 5, row: 2, c: 0xffd9a0, glow: true }); P.gable(x, z, 6.6, 5.6, 3.2, 0x5a3820, 'plank'); P.b(0.6, 1.6, 0.6, x + 2, 4, z - 1, 0x77716a, 'brick'); }
    else if (k === 'tole') { P.b(8, 0.3, 7, x, 0.15, z, 0x827d74); P.walls(x, z, 7.6, 6.6, 0.3, 4, 0.8, 0x7f858a, 'metal', 's', { every: 4, row: 2, c: 0xe8a858, glow: true }); P.b(8.2, 0.2, 7.2, x, 3.6, z, 0x6b5a4e, 'metal'); P.b(1.4, 2, 1.4, x + 2.4, 4.6, z - 1.8, 0x565a60, 'metal'); }
    else if (k === 'moderne') { P.b(8.2, 0.3, 8.2, x, 0.15, z, 0xcfccc6); for (i = 0; i < 3; i++) { var y = 0.3 + i * 2.8; P.walls(x, z, 7.6, 7.6, y, 3, 0.83, 0xe6e3dc, 'plain', i ? null : 's', { every: 3, row: 1, c: 0x6d93ac }); P.b(8.2, 0.28, 8.2, x, y + 2.64, z, 0xf0ede6); } P.b(2, 0.3, 2, x + 2, 8.9, z + 2, 0x5c8a48); }
    else if (k === 'hauss') { P.b(8.4, 0.4, 8.4, x, 0.2, z, 0xbfb49a); for (i = 0; i < 4; i++) { var y2 = 0.4 + i * 2.4; P.walls(x, z, 7.8, 7.8, y2, 3, 0.8, i ? 0xe4d8ba : 0xcfc2a2, 'plain', i ? null : 's', { every: 3, row: 1, c: 0x3b4652 }); P.b(8.1, 0.16, 8.1, x, y2 + 2.4, z, 0xd4c8aa); if (i === 1) P.b(8.4, 0.1, 0.6, x, y2 + 0.1, z + 4.1, 0x222222, 'metal'); } P.b(7.4, 1.1, 7.4, x, 10.6, z, 0x4a5560, 'metal'); P.b(5.8, 1, 5.8, x, 11.6, z, 0x42505c, 'metal'); [-2.5, 2.5].forEach(function (u) { P.b(0.7, 1.8, 0.7, x + u, 12.6, z, 0x9a4c3c, 'brick'); }); }
    else if (k === 'gothique') { var s = 0x66636a; P.b(8, 0.4, 8.4, x, 0.2, z, 0x55525a); for (i = 0; i < 3; i++) P.walls(x, z, 6.4, 7.4, 0.4 + i * 2.5, 3, 0.83, s, 'brick', i ? null : 's', { every: 3, row: 1, c: 0x9a63c8, glow: true }); for (i = 0; i < 4; i++) P.b(5.6 - i * 1.4, 0.8, 7.6, x, 8.3 + i * 0.75, z, 0x35333c, 'metal'); [-3.2, 3.2].forEach(function (u) { for (var t = 0; t < 6; t++) P.b(1.5 - t * 0.12, 1.8, 1.5 - t * 0.12, x + u, 1.3 + t * 1.8, z + 3.4, t < 4 ? s : 0x35333c, 'brick'); P.b(0.14, 1.8, 0.14, x + u, 12.6, z + 3.4, 0xb89a4a); }); }
    else { P.b(8.6, 0.4, 8.6, x, 0.2, z, 0xb6bec6, 'metal'); for (i = 0; i < 9; i++) { var y3 = 0.4 + i * 2, w = 6.6 - i * 0.34, ry = i * 0.19; P.b(w, 1.75, w, x, y3 + 0.88, z, 0xdde3ea, 'metal', { ry: ry }); P.b(w + 0.25, 0.2, w + 0.25, x, y3 + 1.88, z, 0x66d8e8, 'glow', { ry: ry }); } P.b(0.18, 4, 0.18, x, 20.4, z, 0xdde3ea); P.b(0.4, 0.4, 0.4, x, 22.5, z, 0x9ff4ff, 'glow'); }
    return P.sorted();
  };

  // ---------- camp de départ : feu, rondins, tentes, appentis, caisses, dépôt de bois ----------
  var block = VS.block;
  W.tents = [];
  (function camp() {
    var fx = W.FIRE.x, fz = W.FIRE.z, i;
    for (i = 0; i < 10; i++) { var a = i / 10 * TAU; block({ s: [0.38, 0.24, 0.38], p: [fx + Math.sin(a) * 0.8, 0.12, fz + Math.cos(a) * 0.8], c: 0x6f6b64, ry: a }); }
    [0, 1, 2].forEach(function (j) { block({ s: [0.16, 0.16, 1.1], p: [fx, 0.22, fz], c: 0x4a2f1a, t: 'plank', ry: j * 1.05 }); });
    W.flames = [0xff7a1c, 0xffb43a, 0xffe08a].map(function (c, k) { var m = new T.Mesh(VS.unit, VS.glowMat(c)); m.scale.set(0.55 - k * 0.14, 0.7 - k * 0.1, 0.55 - k * 0.14); m.position.set(fx, 0.55 + k * 0.14, fz); VS.scene.add(m); return m; });
    W.fireLight = new T.PointLight(0xff9a3c, 0.8, 18, 1.6); W.fireLight.position.set(fx, 1.6, fz); VS.scene.add(W.fireLight);
    W.seats = [];
    for (i = 0; i < 6; i++) { var b = i / 6 * TAU + 0.3, sx = fx + Math.sin(b) * 2.7, sz = fz + Math.cos(b) * 2.7; block({ s: [1.5, 0.4, 0.45], p: [sx, 0.2, sz], c: 0x6d4d2e, t: 'plank', ry: b }); W.seats.push({ x: fx + Math.sin(b) * 2.55, z: fz + Math.cos(b) * 2.55, yaw: b + Math.PI }); }
    [[-13, 3, 0x8c7c5c], [-9, 10, 0x6f7558], [9, 11, 0x7d6c5a]].forEach(function (q) {
      var hs = [-1, 1].map(function (s) { return block({ s: [2.5, 0.08, 2.8], p: [q[0] + s * 0.68, 0.92, q[1]], c: q[2], rz: -s * 0.95 }); });
      hs.push(block({ s: [0.1, 1.9, 0.1], p: [q[0], 0.95, q[1] + 1.4], c: 0x4a3826, t: 'plank' }));
      W.tents.push({ hs: hs, obs: W.addObstacle(q[0], q[1], 2.4, 2.6, 1.8) });
    });
    // entrepôt : appentis en tôle, caisses, bois
    for (i = 0; i < 4; i++) block({ s: [1.45, 0.12, 3.6], p: [11.1 + i * 1.4, 2.5 - i * 0.04, -0.4], c: pick([0x8a7e70, 0x8d6248]), t: 'metal', rx: 0.1 });
    [[-2.6, -1.9], [2.6, -1.9], [-2.6, 1.3], [2.6, 1.3]].forEach(function (c) { block({ s: [0.16, 2.4, 0.16], p: [13.2 + c[0], 1.2, -0.4 + c[1]], c: 0x5a4430, t: 'plank' }); });
    [[11.3, 0.4, -1.2], [12.2, 0.4, -1.3], [11.7, 1.15, -1.25], [15, 0.4, -1]].forEach(function (c) { block({ s: [0.78, 0.78, 0.78], p: c, c: 0x8a6a40, t: 'plank', ry: rand(-0.2, 0.2) }); });
    W.addObstacle(13.2, -0.9, 5.4, 2.2, 2);
    block({ s: [1.4, 0.7, 0.9], p: [W.FORGE.x + 1.5, 0.35, W.FORGE.z], c: 0x57504a, t: 'brick' }); block({ s: [0.8, 0.3, 0.4], p: [W.FORGE.x + 1.5, 0.85, W.FORGE.z], c: 0x3a3c40, t: 'metal' });
    VS.sign(13.2, -2.6, 'ENTREPÔT', 3.8, 5);
    W.woodStack = [];
    W.stoneStack = [];
  })();
  // le campement devient une place : pavés, bancs, bassins, puis bannières et braseros
  W.plaza = function (lv) {
    var i, a; function b(s, p, c, t, e) { VS.block(Object.assign({ s: s, p: p, c: c, t: t }, e), true); }
    if (lv === 1) {
      W.tents.forEach(function (q) { q.hs.forEach(function (h) { VS.puff(h.o.p[0], 1, h.o.p[2], h.o.c, 4, 2, 0.2); VS.unblock(h); }); W.removeObstacle(q.obs); });
      var cx = gx(0), cz = gz(3); for (var r = 10; r > 0; r--) { g.fillStyle = r % 2 ? '#a59c8b' : '#b4ab99'; g.beginPath(); g.arc(cx, cz, r * PX * 0.98, 0, TAU); g.fill(); } g.strokeStyle = '#8b8374'; for (i = 0; i < 20; i++) { a = i / 20 * TAU; g.beginPath(); g.moveTo(cx + Math.cos(a) * 2 * PX, cz + Math.sin(a) * 2 * PX); g.lineTo(cx + Math.cos(a) * 9.8 * PX, cz + Math.sin(a) * 9.8 * PX); g.stroke(); } tex.needsUpdate = true;
      for (i = 0; i < 4; i++) { a = i / 4 * TAU + 0.78; var x = Math.sin(a) * 8.6, z = 3 + Math.cos(a) * 8.6; if (x > 5 && z < 5) continue; b([2.4, 0.5, 0.9], [x, 0.25, z], 0x8f887a, 'plain', { ry: a }); b([2.1, 0.5, 0.6], [x, 0.65, z], 0x4d6b38, 'plain', { ry: a }); for (var k = -1; k < 2; k++) b([0.22, 0.22, 0.22], [x + Math.cos(a) * k * 0.6, 1, z - Math.sin(a) * k * 0.6], pick([0xd86a5a, 0xe8c860, 0xd8d0e8])); }
    } else if (lv === 2) {
      [[-13, 3]].forEach(function (q) { for (i = 0; i < 12; i++) { a = i / 12 * TAU; b([1.25, 0.7, 0.4], [q[0] + Math.sin(a) * 2.2, 0.35, q[1] + Math.cos(a) * 2.2], 0xb8b0a0, 'brick', { ry: a }); } b([3.6, 0.1, 3.6], [q[0], 0.45, q[1]], 0x6ab8d8, 'glow', { ry: 0.4 }); b([0.8, 2, 0.8], [q[0], 1, q[1]], 0xb8b0a0); b([1.9, 0.25, 1.9], [q[0], 2, q[1]], 0xa8a090, 'plain', { ry: 0.78 }); b([0.4, 0.9, 0.4], [q[0], 2.5, q[1]], 0xd0b050, 'metal'); W.addObstacle(q[0], q[1], 4, 4, 1); W.fountain = { x: q[0], z: q[1] }; });
      for (i = 0; i < 8; i++) { var tx = (i % 4 - 1.5) * 15, tz = i < 4 ? -9.4 : 15.4; if (Math.abs(tx) < 4) continue; b([0.35, 2, 0.35], [tx, 1, tz], 0x5e4229, 'plank'); b([1.7, 1.5, 1.7], [tx, 2.7, tz], 0x587a3c); b([1.1, 0.9, 1.1], [tx, 3.8, tz], 0x6a8c48); }
    } else [-30, -20, -10, 10, 20, 30].forEach(function (x) { [-3.6, 9.6].forEach(function (z) { b([0.16, 5.4, 0.16], [x, 2.7, z], 0x2c2622, 'metal'); b([0.08, 2.4, 0.95], [x, 3.9, z + 0.55], x % 20 ? 0x8a2a30 : 0x2f4a78); b([0.1, 0.3, 0.95], [x, 2.6, z + 0.55], 0xd8b04a, 'metal'); b([0.3, 0.3, 0.3], [x, 5.5, z], 0xd8b04a, 'metal'); }); });
  };
  // piles visibles dans l'entrepôt, suivant le stock
  W.showStock = function (wood, stone) {
    function fill(arr, n, mk) { while (arr.length < n) arr.push(block(mk(arr.length))); while (arr.length > n) VS.unblock(arr.pop()); }
    fill(W.woodStack, Math.min(30, wood / 5 | 0), function (i) { return { s: [0.34, 0.34, 2], p: [15.6 + (i % 5) * 0.37, 0.18 + (i / 5 | 0) * 0.34, 7], c: 0x7d5a34, t: 'plank' }; });
    fill(W.stoneStack, Math.min(30, stone / 5 | 0), function (i) { return { s: [0.55, 0.45, 0.55], p: [12 + (i % 5) * 0.58, 0.23 + (i / 10 | 0) * 0.46, 7 + (i / 5 | 0) % 2 * 0.6], c: 0x8d877a }; });
  };

  // ---------- le lieu-dit : une énigme différente à chaque partie, dont personne ne sait l'origine ----------
  (function landmark() {
    var at = pick([[-77, -58], [-76, 27], [-77, 62]]), x = at[0], z = at[1], a, i, k; function b(s, p, c, t, e) { block(Object.assign({ s: s, p: [x + p[0], p[1], z + p[2]], c: c, t: t }, e)); }
    var L = pick([
      { k: 'geant', n: 'les Os du Géant', de: 'des Os du Géant', f: function () { for (i = 0; i < 8; i++) { b([0.7, 0.6, 0.9], [0, 0.4, -5 + i * 1.3], 0xd6cdb6); if (i < 6) [-1, 1].forEach(function (s) { var h = 3.4 - Math.abs(i - 2) * 0.35; b([0.34, h * 0.6, 0.4], [s * 1.5, h * 0.3, -4.5 + i * 1.3], 0xd6cdb6, 'plain', { rz: s * 0.25 }); b([0.3, h * 0.55, 0.34], [s * 1.25, h * 0.78, -4.5 + i * 1.3], 0xcfc5ac, 'plain', { rz: -s * 0.6 }); }); } b([2.6, 2.2, 2.6], [0, 1.2, 7], 0xdcd4be); b([1.9, 0.7, 1.7], [0, 0.4, 8.6], 0xcfc5ac); [-0.6, 0.6].forEach(function (u) { b([0.7, 0.7, 0.2], [u, 1.5, 8.32], 0x1c1512); }); b([0.6, 0.6, 7], [5, 0.3, -2], 0xd6cdb6, 'plain', { ry: 0.5 }); } },
      { k: 'aqueduc', n: 'l\'Aqueduc brisé', de: 'de l\'Aqueduc brisé', f: function () { for (i = 0; i < 4; i++) { var h = [7, 7, 4.2, 2][i]; b([1.5, h, 1.8], [-6 + i * 4, h / 2, 0], 0xa39a88, 'brick'); if (i < 2) { b([4.4, 0.9, 1.9], [-4 + i * 4, 7.3, 0], 0xb0a794, 'brick'); b([4.4, 0.5, 0.4], [-4 + i * 4, 7.9, 0.8], 0x968d7c, 'brick'); } } for (i = 0; i < 9; i++) b([rand(0.7, 1.6), 0.8, rand(0.7, 1.4)], [rand(2, 8), 0.35, rand(-3, 3)], 0x988f7e, 'brick', { ry: rand(0, 3), rz: rand(-0.3, 0.3) }); } },
      { k: 'pierres', n: 'les Pierres qui Veillent', de: 'des Pierres qui Veillent', f: function () { for (i = 0; i < 9; i++) { a = i / 9 * TAU; k = rand(2.6, 4.2); if (i === 4) { b([1.2, 0.8, 3.6], [Math.sin(a) * 6, 0.4, Math.cos(a) * 6], 0x7d7a72, 'plain', { ry: a }); continue; } b([1.3, k, 0.8], [Math.sin(a) * 5.5, k / 2, Math.cos(a) * 5.5], 0x7d7a72, 'plain', { ry: a, rz: rand(-0.08, 0.08) }); } b([2.6, 0.7, 1.4], [0, 0.35, 0], 0x6c6962); b([0.9, 0.05, 0.9], [0, 0.73, 0], 0x7fc8c0, 'glow', { ry: 0.78 }); } },
      { k: 'navire', n: 'le Navire échoué', de: 'du Navire échoué', f: function () { for (i = -5; i <= 5; i++) { var w = 2.6 * Math.sqrt(1 - i * i / 36); [-1, 1].forEach(function (s) { for (k = 0; k < 3; k++) if (Math.random() < 0.84) b([0.2, 0.85, 1.25], [s * (w * (0.62 + k * 0.17)), 0.5 + k * 0.8, i * 1.25], pick([0x5e4630, 0x6d5238, 0x4d3a28]), 'plank', { rz: -s * 0.25 }); }); if (Math.abs(i) < 5) b([w * 1.9, 0.14, 1.2], [0, 1.9, i * 1.25], 0x7a6044, 'plank'); } b([0.4, 7, 0.4], [0, 4.5, 0.5], 0x5a4430, 'plank', { rz: 0.16 }); b([0.25, 0.25, 4.6], [-0.7, 6.4, 0.5], 0x5a4430, 'plank'); b([0.06, 2.2, 3.4], [-0.5, 5.2, 0.7], 0xb0a488, 'plain', { rz: 0.2 }); } },
      { k: 'epee', n: 'l\'Épée du Ciel', de: 'de l\'Épée du Ciel', f: function () { b([0.5, 8, 1.6], [0, 4, 0], 0x9aa2aa, 'metal', { rz: 0.14 }); b([0.56, 7.4, 0.4], [0, 4, 0], 0x6a727a, 'metal', { rz: 0.14 }); b([0.8, 0.8, 5], [-1.2, 8.3, 0], 0x7a6236, 'metal', { rz: 0.14 }); b([0.6, 3, 0.6], [-1.5, 10.1, 0], 0x3e2c20, 'plank', { rz: 0.14 }); b([1.1, 1.1, 1.1], [-1.75, 11.9, 0], 0x8a7040, 'metal', { rz: 0.14 }); for (i = 0; i < 12; i++) { a = i / 12 * TAU; b([1.2, rand(0.6, 1.5), 1], [Math.sin(a) * 2.6, 0.4, Math.cos(a) * 2.6], 0x6d6656, 'plain', { ry: a, rx: 0.4 }); } } },
      { k: 'souche', n: 'la Souche-Mère', de: 'de la Souche-Mère', f: function () { for (i = 0; i < 12; i++) { a = i / 12 * TAU; b([1.9, rand(2, 3.4), 1], [Math.sin(a) * 3.2, 1.3, Math.cos(a) * 3.2], pick([0x5a4430, 0x65503a, 0x4e3c2a]), 'plank', { ry: a }); b([0.9, 0.7, 3.4], [Math.sin(a) * 5, 0.2, Math.cos(a) * 5], 0x54402c, 'plank', { ry: a, rx: 0.12 }); } b([5.4, 0.2, 5.4], [0, 2, 0], 0xb0905e, 'plank', { ry: 0.4 }); b([3.4, 0.05, 3.4], [0, 2.12, 0], 0x957648, 'plank', { ry: 0.9 }); b([0.3, 1.6, 0.3], [0.4, 2.9, 0.3], 0x5f7a38); b([1.2, 0.8, 1.2], [0.4, 3.9, 0.3], 0x7f9a4a); } },
      { k: 'visage', n: 'le Visage enfoui', de: 'du Visage enfoui', f: function () { b([5, 4.4, 4], [0, 1.8, 0], 0x8f897c, 'plain', { rx: -0.35 }); b([5.6, 1, 4.4], [0, 4, -0.8], 0x857f72, 'plain', { rx: -0.35 }); b([1, 2, 1.2], [0, 2.1, 2.4], 0x9a9486, 'plain', { rx: -0.35 }); [-1.4, 1.4].forEach(function (u) { b([1.1, 0.6, 0.5], [u, 2.9, 1.9], 0x2a2622, 'plain', { rx: -0.35 }); b([1.6, 0.4, 0.8], [u, 3.5, 1.9], 0x857f72, 'plain', { rx: -0.35 }); }); b([2.2, 0.4, 0.6], [0, 0.7, 2.8], 0x4a4640, 'plain', { rx: -0.35 }); for (i = 0; i < 8; i++) b([1, 0.3, 1], [rand(-3, 3), rand(3.4, 4.6), rand(-2, 1)], 0x5f7a40, 'plain', { ry: i }); } },
      { k: 'moulin', n: 'le Moulin des Absents', de: 'du Moulin des Absents', f: function () { for (i = 0; i < 6; i++) for (k = 0; k < 8; k++) { a = k / 8 * TAU; if (i > 3 && k < 3) continue; b([1.9 - i * 0.12, 1.2, 0.4], [Math.sin(a) * (2.5 - i * 0.16), 0.6 + i * 1.2, Math.cos(a) * (2.5 - i * 0.16)], 0xa89c86, 'brick', { ry: a }); } b([0.5, 0.5, 1.6], [0, 6.4, 2.3], 0x4a3826, 'plank'); for (i = 0; i < 4; i++) { a = i / 4 * TAU + 0.4; var l = i === 2 ? 1.6 : 4.4; b([0.2, l, 0.2], [Math.sin(a) * l / 2, 6.4 + Math.cos(a) * l / 2, 3], 0x5a4430, 'plank', { rz: -a }); b([1, l * 0.75, 0.06], [Math.sin(a) * l * 0.6 + 0.4 * Math.cos(a), 6.4 + Math.cos(a) * l * 0.6 - 0.4 * Math.sin(a), 3], 0xb4a888, 'plain', { rz: -a }); } } }]);
    L.f(); W.LANDMARK = { k: L.k, n: L.n, de: L.de, x: x, z: z }; W.addObstacle(x, z, 6, 6, 3); W.paint.blob(x, z, 11, 'rgba(110,104,78,0.8)'); W.paint.trail([[x + 6, z], [(x - 60) / 2, z * 0.6], [-60, z > 40 ? 37.6 : z < -30 ? -30 : 12]], 1.4, '#8f8060'); W.paint.done(); VS.sign(x + 5, z + 5, L.n.toUpperCase(), 2.6, 6);
  })();

  // ---------- zone des ressources ----------
  function node(kind, x, z, hp, grp, rich) { grp.position.set(x, 0, z); if (rich > 1) grp.scale.setScalar(1 + (rich - 1) * 0.28); VS.scene.add(grp); var n = { kind: kind, x: x, z: z, hp: hp, hp0: hp, m: grp, regrow: 0, shake: 0, rich: rich || 1 }; W.nodes.push(n); return n; }
  (function zones() {
    var Z = W.ZONES, i, k, gp;
    for (var key in Z) VS.sign((Z[key].x0 + Z[key].x1) / 2, 48.4, Z[key].label, 3.8, 9);
    var MK = {
      farm: function (gp) { for (k = 0; k < 9; k++) { var sx = (k % 3 - 1) * 0.55, sz = ((k / 3 | 0) - 1) * 0.4, h = rand(0.7, 1); VS.box(gp, 0.08, h, 0.08, 0x8a8a3c, sx, h / 2, sz); VS.box(gp, 0.15, 0.28, 0.15, 0xd7b450, sx, h + 0.1, sz); } },
      wood: function (gp) { VS.box(gp, 0.55, 2.6, 0.55, 0x5e4229, 0, 1.3, 0); var lc = pick([0x3f5c30, 0x4a6a34, 0x55702f]); VS.box(gp, 2.5, 1, 2.5, lc, 0, 2.9, 0); VS.box(gp, 1.8, 1, 1.8, VS.shade(lc, 1.12), 0, 3.85, 0); VS.box(gp, 0.9, 0.8, 0.9, VS.shade(lc, 1.22), 0, 4.7, 0); },
      stone: function (gp) { for (k = 0; k < 4; k++) { var r = VS.box(gp, rand(0.8, 1.5), rand(0.6, 1.1), rand(0.8, 1.4), pick([0x8a857a, 0x7b766c, 0x9a9488]), rand(-0.5, 0.5), 0.35 + k * 0.3, rand(-0.5, 0.5)); r.rotation.y = rand(0, 1); } },
      ore: function (gp, i) { VS.box(gp, 1.5, 0.6, 1.5, 0x4a4248, 0, 0.3, 0); var cc = i % 2 ? 0xb07ae8 : 0x6fd0e0; for (k = 0; k < 4; k++) { var cr = VS.box(gp, 0.24, rand(0.8, 1.6), 0.24, VS.mat(cc, i % 2 ? 0x3a1466 : 0x114a56), rand(-0.45, 0.45), 0.9, rand(-0.45, 0.45)); cr.rotation.set(rand(-0.35, 0.35), rand(0, 1), rand(-0.35, 0.35)); } }
    };
    function put(kind, x, z, rich) { gp = new T.Group(); MK[kind](gp, W.nodes.length); node(kind, x, z, kind === 'farm' ? 3 : 4, gp, rich); }
    for (i = 0; i < 8; i++) put('farm', Z.farm.x0 + 4 + (i % 4) * 5.4, Z.farm.z0 + 6 + (i / 4 | 0) * 11);
    for (i = 0; i < 9; i++) put('wood', Z.wood.x0 + 4 + (i % 3) * 8 + rand(-1.5, 1.5), Z.wood.z0 + 5 + (i / 3 | 0) * 9 + rand(-1.5, 1.5));
    for (i = 0; i < 6; i++) put('stone', Z.stone.x0 + 4 + (i % 3) * 7 + rand(-1, 1), Z.stone.z0 + 7 + (i / 3 | 0) * 11);
    for (i = 0; i < 4; i++) put('ore', Z.mine.x0 + 6 + (i % 2) * 11, Z.mine.z0 + 9 + (i / 2 | 0) * 11);
    // gisements dispersés : sûrs à l'ouest, riches et disputés à l'est
    W.LODES = []; var spots = shuffle([[-74, -30], [-72, 6], [-60, -62], [-58, -80], [56, -46], [58, -66], [62, -84], [57, 30], [-74, 44]]).slice(0, 6).map(function (q) { return [q[0], q[1], 1.3]; }).concat(shuffle([[74, 14], [73, -52], [78, 30], [74, -80], [80, 60], [70, 34]]).slice(0, 4).map(function (q) { return [q[0], q[1], 1.9]; }), shuffle([[96, 24], [90, -68], [104, 64], [134, 22], [138, -70], [122, 58]]).slice(0, 3).map(function (q) { return [q[0], q[1], 2.7]; }));
    var bag = shuffle(['farm', 'wood', 'stone', 'ore', 'wood', 'stone']).concat(shuffle(['ore', 'stone', 'wood', 'ore']), ['ore', 'ore', 'stone']);
    spots.forEach(function (q, si) { if (W.LANDMARK && Math.hypot(q[0] - W.LANDMARK.x, q[1] - W.LANDMARK.z) < 14) q[1] -= 18; var kd = bag[si], n = q[2] > 2 ? 4 : 3; W.LODES.push({ x: q[0], z: q[1], kind: kd, rich: q[2] }); W.paint.blob(q[0], q[1], 7, { farm: 'rgba(122,100,64,0.8)', wood: 'rgba(79,97,56,0.8)', stone: 'rgba(145,139,126,0.8)', ore: 'rgba(93,82,96,0.85)' }[kd]); for (var kk = 0; kk < n; kk++) { var an = kk / n * TAU + si; put(kd, q[0] + Math.sin(an) * 3.6, q[1] + Math.cos(an) * 3.6, q[2]); } }); W.paint.done();
    // entrée de la mine
    block({ s: [12, 5, 3], p: [56.5, 2.5, 83.5], c: 0x5b5248, t: 'brick' }); block({ s: [9, 2, 2.4], p: [56.5, 5.8, 83.8], c: 0x52493f }); block({ s: [3, 3, 0.3], p: [56.5, 1.5, 81.9], c: 0x0d0b0c });
    [-1.7, 1.7].forEach(function (u) { block({ s: [0.4, 3.4, 0.4], p: [56.5 + u, 1.7, 81.7], c: 0x6b4a2a, t: 'plank' }); }); block({ s: [4, 0.4, 0.5], p: [56.5, 3.5, 81.7], c: 0x6b4a2a, t: 'plank' });
    // gibier
    for (i = 0; i < 9; i++) { var an = VS.makeCreature(pick(['cerf', 'biche', 'biche', 'sanglier'])); an.setScale(1.05); var a = { rig: an, x: rand(Z.hunt.x0 + 2, Z.hunt.x1 - 2), z: rand(Z.hunt.z0 + 2, Z.hunt.z1 - 2), yaw: rand(0, TAU), hp: 2, dead: false, back: 0, tx: 0, tz: 0, wait: 0 }; an.root.position.set(a.x, 0, a.z); W.animals.push(a); }
    // décor : bosquets en bordure du monde
    for (i = 0; i < 260; i++) { var x = rand(BOUNDS.x0 + 1, 74), zz = rand(BOUNDS.z0 + 1, BOUNDS.z1 - 1); if (x > -66 && x < 70 && zz > -82 && zz < 82 || Math.abs(zz - W.rz(x)) < 5 || Math.abs(zz - 7) < 9 || W.LANDMARK && Math.hypot(x - W.LANDMARK.x, zz - W.LANDMARK.z) < 9) continue; var s = rand(0.8, 1.7), c = pick([0x3d5630, 0x4a6234, 0x344c2e]), y = W.h(x, zz) - 0.2, pine = y > 1.5; block({ s: [0.45 * s, 1.8 * s, 0.45 * s], p: [x, y + 0.9 * s, zz], c: 0x54402c, t: 'plank' }); if (pine) for (var q = 0; q < 4; q++) block({ s: [(2.3 - q * 0.55) * s, 0.8 * s, (2.3 - q * 0.55) * s], p: [x, y + (1.6 + q * 0.75) * s, zz], c: VS.shade(0x2f4a34, 1 + q * 0.07), ry: q * 0.6 }); else { block({ s: [2.1 * s, 1.3 * s, 2.1 * s], p: [x, y + 2.2 * s, zz], c: c, ry: s }); block({ s: [1.3 * s, 1.1 * s, 1.3 * s], p: [x, y + 3.3 * s, zz], c: VS.shade(c, 1.15), ry: s * 2 }); } }
  })();

  // ---------- biome des monstres : arbres morts, ossements, camps de niveau croissant ----------
  (function biome() {
    for (var i = 0; i < 90; i++) {
      var x = rand(76, BOUNDS.x1 - 3), z = rand(BOUNDS.z0 + 3, BOUNDS.z1 - 6), r = Math.random(); if (Math.hypot(x - 114, z + 24) < 36 && Math.random() < 0.85 || Math.abs(z - W.rz(x)) < 5) continue;
      if (r < 0.5) { var h = rand(2, 4.5); block({ s: [0.4, h, 0.4], p: [x, h / 2, z], c: 0x241a1a, t: 'plank' }); block({ s: [1.4, 0.18, 0.18], p: [x + 0.5, h * 0.75, z], c: 0x241a1a, rz: 0.6 }); block({ s: [1.1, 0.16, 0.16], p: [x - 0.4, h * 0.6, z], c: 0x241a1a, rz: -0.7 }); }
      else if (r < 0.75) block({ s: [rand(0.6, 2), rand(0.5, 2.4), rand(0.6, 2)], p: [x, 0.5, z], c: 0x3f3338, ry: rand(0, 3), rz: rand(-0.3, 0.3) });
      else for (var k = 0; k < 3; k++) block({ s: [0.8, 0.12, 0.14], p: [x + rand(-0.8, 0.8), 0.08, z + rand(-0.8, 0.8)], c: 0xcfc6ae, ry: rand(0, 3) });
    }
  })();
})();
