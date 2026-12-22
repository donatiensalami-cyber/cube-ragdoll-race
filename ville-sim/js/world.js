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
  W.ZONES = {
    farm: { x0: -62, x1: -38, z0: 45, z1: 74, label: 'CHAMPS - cueillette' },
    hunt: { x0: -35, x1: -12, z0: 45, z1: 74, label: 'TERRAINS DE CHASSE' },
    wood: { x0: -9, x1: 16, z0: 45, z1: 74, label: 'FORÊT DES BÛCHERONS' },
    stone: { x0: 19, x1: 42, z0: 45, z1: 74, label: 'CARRIÈRE DE PIERRE' },
    mine: { x0: 45, x1: 68, z0: 45, z1: 74, label: 'MINE DE MINERAI PRÉCIEUX' }
  };
  W.TOWERS = [[47, -22], [-47, -22], [47, 14], [-47, 14], [47, 34], [-47, 34]];
  W.PLOTS = [[-18, -15], [6, -15], [-6, 19], [18, 19], [-6, -15], [18, -15], [-18, 19], [6, 19]];
  W.DISTRICT = []; [-45, -58, -71].forEach(function (z) { [-42, -30, -18, 18, 30, 42].forEach(function (x) { W.DISTRICT.push({ x: x, z: z }); }); });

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
    patch(-70, 37, 74, 41, '#96835f'); patch(-2.5, 8, 2.5, 39, '#96835f');
    var Z = W.ZONES;
    patch(Z.farm.x0, Z.farm.z0, Z.farm.x1, Z.farm.z1, '#7a6440'); for (var r = Z.farm.z0 + 2; r < Z.farm.z1; r += 3) patch(Z.farm.x0 + 1, r, Z.farm.x1 - 1, r + 1.2, '#69532f');
    patch(Z.hunt.x0, Z.hunt.z0, Z.hunt.x1, Z.hunt.z1, '#66804a'); noise(Z.hunt.x0, Z.hunt.z0, Z.hunt.x1 - 1, Z.hunt.z1 - 1, 260, ['#739055', '#5a7340', '#8a9458'], 0.7);
    patch(Z.wood.x0, Z.wood.z0, Z.wood.x1, Z.wood.z1, '#4f6138'); noise(Z.wood.x0, Z.wood.z0, Z.wood.x1 - 1, Z.wood.z1 - 1, 300, ['#46572f', '#5b6b40', '#6a5838'], 0.8);
    patch(Z.stone.x0, Z.stone.z0, Z.stone.x1, Z.stone.z1, '#918b7e'); noise(Z.stone.x0, Z.stone.z0, Z.stone.x1 - 1, Z.stone.z1 - 1, 350, ['#a19b8e', '#7d776b', '#b0aa9c'], 0.6);
    patch(Z.mine.x0, Z.mine.z0, Z.mine.x1, Z.mine.z1, '#5d5258'); noise(Z.mine.x0, Z.mine.z0, Z.mine.x1 - 1, Z.mine.z1 - 1, 300, ['#4b4048', '#6d5f6c', '#584a66'], 0.7);
    // biome des monstres : terre morte à l'est
    var gr = g.createLinearGradient(gx(62), 0, gx(82), 0); gr.addColorStop(0, 'rgba(58,44,50,0)'); gr.addColorStop(1, 'rgba(58,44,50,1)');
    g.fillStyle = gr; g.fillRect(gx(62), 0, 20 * PX, gz(40)); patch(82, BOUNDS.z0, BOUNDS.x1, 40, '#3a2c32');
    noise(78, BOUNDS.z0, BOUNDS.x1 - 2, 38, 1400, ['#332529', '#46343a', '#2b2024', '#54333a'], 1.1);
    tex.needsUpdate = true;
  }
  paintGround();
  var groundMesh = new T.Mesh(new T.PlaneGeometry(BOUNDS.x1 - BOUNDS.x0, BOUNDS.z1 - BOUNDS.z0), new T.MeshLambertMaterial({ map: tex }));
  groundMesh.rotation.x = -Math.PI / 2; groundMesh.position.set((BOUNDS.x0 + BOUNDS.x1) / 2, 0, (BOUNDS.z0 + BOUNDS.z1) / 2); groundMesh.receiveShadow = true; VS.scene.add(groundMesh);
  var skirt = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshLambertMaterial({ color: 0x5f684a })); skirt.rotation.x = -Math.PI / 2; skirt.position.y = -0.05; VS.scene.add(skirt); W.groundMat = groundMesh.material; W.skirtMat = skirt.material;

  // trottoirs et lampadaires : arrivent avec le premier bâtiment terminé
  W.lamps = [];
  W.paveStreets = function () {
    if (W.paved) return; W.paved = true;
    [[-41, -7.5, 41, -4.5], [-41, 10.5, 41, 13.5], [-28, -40, -25, 37], [25, -40, 28, 37], [-46, -39, 46, -36], [-2.5, -36, 2.5, -7]].forEach(function (s) {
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
  W.waypoint = function (ax, az, bx, bz) {
    var first = null, ft = 2;
    for (var i = 0; i < W.obstacles.length; i++) { var o = W.obstacles[i], t = segHit(ax, az, bx, bz, o, 0.45); if (t >= 0 && t < ft && !(bx > o.x0 - 0.45 && bx < o.x1 + 0.45 && bz > o.z0 - 0.45 && bz < o.z1 + 0.45)) { ft = t; first = o; } }
    if (!first) return null;
    var m = 1.0, cs = [[first.x0 - m, first.z0 - m], [first.x1 + m, first.z0 - m], [first.x0 - m, first.z1 + m], [first.x1 + m, first.z1 + m]], best = null, bd = 1e9;
    for (var j = 0; j < 4; j++) { var c = cs[j], da = Math.hypot(c[0] - ax, c[1] - az); if (da < 0.7 || segHit(ax, az, c[0], c[1], first, 0.4) >= 0) continue; var d = da + Math.hypot(bx - c[0], bz - c[1]); if (d < bd) { bd = d; best = c; } }
    return best ? { x: best[0], z: best[1] } : null;
  };
  W.pushOut = function (a, r) {
    for (var i = 0; i < W.obstacles.length; i++) {
      var o = W.obstacles[i];
      if (a.x > o.x0 - r && a.x < o.x1 + r && a.z > o.z0 - r && a.z < o.z1 + r) {
        var l = a.x - (o.x0 - r), rr = o.x1 + r - a.x, u = a.z - (o.z0 - r), d = o.z1 + r - a.z, m = Math.min(l, rr, u, d);
        if (m === l) a.x = o.x0 - r; else if (m === rr) a.x = o.x1 + r; else if (m === u) a.z = o.z0 - r; else a.z = o.z1 + r;
      }
    }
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

  // ---------- zone des ressources ----------
  function node(kind, x, z, hp, grp) { grp.position.set(x, 0, z); VS.scene.add(grp); var n = { kind: kind, x: x, z: z, hp: hp, hp0: hp, m: grp, regrow: 0, shake: 0 }; W.nodes.push(n); return n; }
  (function zones() {
    var Z = W.ZONES, i, k, gp;
    for (var key in Z) VS.sign((Z[key].x0 + Z[key].x1) / 2, 43, Z[key].label, 3.8, 11);
    VS.sign(0, 33, 'ZONE DES RESSOURCES', 4.6, 10);
    for (i = 0; i < 12; i++) { gp = new T.Group(); for (k = 0; k < 9; k++) { var sx = (k % 3 - 1) * 0.55, sz = ((k / 3 | 0) - 1) * 0.4, h = rand(0.7, 1); VS.box(gp, 0.08, h, 0.08, 0x8a8a3c, sx, h / 2, sz); VS.box(gp, 0.15, 0.28, 0.15, 0xd7b450, sx, h + 0.1, sz); } node('farm', Z.farm.x0 + 4 + (i % 4) * 5.4, Z.farm.z0 + 5 + (i / 4 | 0) * 9, 3, gp); }
    for (i = 0; i < 14; i++) { gp = new T.Group(); VS.box(gp, 0.55, 2.6, 0.55, 0x5e4229, 0, 1.3, 0); var lc = pick([0x3f5c30, 0x4a6a34, 0x55702f]); VS.box(gp, 2.5, 1, 2.5, lc, 0, 2.9, 0); VS.box(gp, 1.8, 1, 1.8, VS.shade(lc, 1.12), 0, 3.85, 0); VS.box(gp, 0.9, 0.8, 0.9, VS.shade(lc, 1.22), 0, 4.7, 0); node('wood', Z.wood.x0 + 3 + (i % 5) * 4.8 + rand(-1, 1), Z.wood.z0 + 4 + (i / 5 | 0) * 9 + rand(-1.5, 1.5), 4, gp); }
    for (i = 0; i < 10; i++) { gp = new T.Group(); for (k = 0; k < 4; k++) { var r = VS.box(gp, rand(0.8, 1.5), rand(0.6, 1.1), rand(0.8, 1.4), pick([0x8a857a, 0x7b766c, 0x9a9488]), rand(-0.5, 0.5), 0.35 + k * 0.3, rand(-0.5, 0.5)); r.rotation.y = rand(0, 1); } node('stone', Z.stone.x0 + 3 + (i % 4) * 5.6 + rand(-1, 1), Z.stone.z0 + 5 + (i / 4 | 0) * 9, 4, gp); }
    for (i = 0; i < 6; i++) { gp = new T.Group(); VS.box(gp, 1.5, 0.6, 1.5, 0x4a4248, 0, 0.3, 0); var cc = i % 2 ? 0xb07ae8 : 0x6fd0e0; for (k = 0; k < 4; k++) { var cr = VS.box(gp, 0.24, rand(0.8, 1.6), 0.24, VS.mat(cc, i % 2 ? 0x3a1466 : 0x114a56), rand(-0.45, 0.45), 0.9, rand(-0.45, 0.45)); cr.rotation.set(rand(-0.35, 0.35), rand(0, 1), rand(-0.35, 0.35)); } node('ore', Z.mine.x0 + 4 + (i % 3) * 7.5, Z.mine.z0 + 8 + (i / 3 | 0) * 9, 4, gp); }
    // entrée de la mine
    block({ s: [12, 5, 3], p: [56.5, 2.5, 77.5], c: 0x5b5248, t: 'brick' }); block({ s: [9, 2, 2.4], p: [56.5, 5.8, 77.8], c: 0x52493f }); block({ s: [3, 3, 0.3], p: [56.5, 1.5, 75.9], c: 0x0d0b0c });
    [-1.7, 1.7].forEach(function (u) { block({ s: [0.4, 3.4, 0.4], p: [56.5 + u, 1.7, 75.7], c: 0x6b4a2a, t: 'plank' }); }); block({ s: [4, 0.4, 0.5], p: [56.5, 3.5, 75.7], c: 0x6b4a2a, t: 'plank' });
    // gibier
    for (i = 0; i < 7; i++) { var an = VS.makeCreature(pick(['cerf', 'biche', 'biche', 'sanglier'])); an.setScale(1.05); var a = { rig: an, x: rand(Z.hunt.x0 + 2, Z.hunt.x1 - 2), z: rand(Z.hunt.z0 + 2, Z.hunt.z1 - 2), yaw: rand(0, TAU), hp: 2, dead: false, back: 0, tx: 0, tz: 0, wait: 0 }; an.root.position.set(a.x, 0, a.z); W.animals.push(a); }
    // décor : bosquets en bordure du monde
    for (i = 0; i < 110; i++) { var x = rand(BOUNDS.x0 + 3, 72), zz = rand(BOUNDS.z0 + 3, BOUNDS.z1 - 3); if (x > -66 && x < 70 && zz > -80 && zz < 82) continue; var s = rand(0.8, 1.6), c = pick([0x3d5630, 0x4a6234, 0x344c2e]); block({ s: [0.45 * s, 1.8 * s, 0.45 * s], p: [x, 0.9 * s, zz], c: 0x54402c, t: 'plank' }); block({ s: [2.1 * s, 1.3 * s, 2.1 * s], p: [x, 2.2 * s, zz], c: c }); block({ s: [1.3 * s, 1.1 * s, 1.3 * s], p: [x, 3.3 * s, zz], c: VS.shade(c, 1.15) }); }
  })();

  // ---------- biome des monstres : arbres morts, ossements, camps de niveau croissant ----------
  (function biome() {
    for (var i = 0; i < 90; i++) {
      var x = rand(76, BOUNDS.x1 - 3), z = rand(BOUNDS.z0 + 3, 36), r = Math.random();
      if (r < 0.5) { var h = rand(2, 4.5); block({ s: [0.4, h, 0.4], p: [x, h / 2, z], c: 0x241a1a, t: 'plank' }); block({ s: [1.4, 0.18, 0.18], p: [x + 0.5, h * 0.75, z], c: 0x241a1a, rz: 0.6 }); block({ s: [1.1, 0.16, 0.16], p: [x - 0.4, h * 0.6, z], c: 0x241a1a, rz: -0.7 }); }
      else if (r < 0.75) block({ s: [rand(0.6, 2), rand(0.5, 2.4), rand(0.6, 2)], p: [x, 0.5, z], c: 0x3f3338, ry: rand(0, 3), rz: rand(-0.3, 0.3) });
      else for (var k = 0; k < 3; k++) block({ s: [0.8, 0.12, 0.14], p: [x + rand(-0.8, 0.8), 0.08, z + rand(-0.8, 0.8)], c: 0xcfc6ae, ry: rand(0, 3) });
    }
  })();
  W.CAMPS = [{ x: 88, z: -24, lvl: 1, name: 'le camp des crocs' }, { x: 110, z: 8, lvl: 2, name: 'le repaire des trolls' }, { x: 126, z: -56, lvl: 3, name: 'le sanctuaire noir' }];
  W.buildCamp = function (camp) {
    var x = camp.x, z = camp.z, L = camp.lvl, hs = camp.blocks = [];
    function b(o) { hs.push(VS.block(o, true)); }
    for (var i = 0; i < 16; i++) { var a = i / 16 * TAU; if (i % 8 === 4) continue; var h = rand(1.6, 2.4) + L * 0.4; b({ s: [0.5, h, 0.5], p: [x + Math.sin(a) * 8, h / 2, z + Math.cos(a) * 8], c: 0x2b1e1c, t: 'plank', rz: rand(-0.12, 0.12) }); b({ s: [0.3, 0.3, 0.3], p: [x + Math.sin(a) * 8, h + 0.18, z + Math.cos(a) * 8], c: 0xcfc6ae }); }
    for (i = 0; i < 1 + L; i++) { var a2 = i * 2.1 + 0.5, hx = x + Math.sin(a2) * 4.6, hz = z + Math.cos(a2) * 4.6; [-1, 1].forEach(function (s) { b({ s: [2.6, 0.1, 2.6], p: [hx + s * 0.7, 0.95, hz], c: 0x5a3a36, rz: -s * 0.95 }); }); }
    b({ s: [1.2, 0.3, 1.2], p: [x, 0.15, z], c: 0x4a3a3e }); b({ s: [0.6, 1.2, 0.6], p: [x, 0.8, z], c: L === 3 ? 0xb05cff : L === 2 ? 0x6ad06a : 0xff5a2a, t: 'glow' });
    for (i = 0; i < L; i++) { var tx = x - 2 + i * 2, th = 2.6 + L * 0.6; b({ s: [0.55, th, 0.55], p: [tx, th / 2, z - 6], c: 0x3c2420, t: 'plank' }); b({ s: [1.5, 0.8, 0.6], p: [tx, th + 0.3, z - 6], c: 0xcfc6ae }); b({ s: [0.25, 0.2, 0.1], p: [tx - 0.35, th + 0.38, z - 5.68], c: 0xff3a1a, t: 'glow' }); b({ s: [0.25, 0.2, 0.1], p: [tx + 0.35, th + 0.38, z - 5.68], c: 0xff3a1a, t: 'glow' }); }
    if (!camp.sign) { camp.sign = VS.textSprite('CAMP - niveau ' + L, 'rgba(70,16,16,0.85)', 7); camp.sign.position.set(x, 6 + L, z - 6); VS.scene.add(camp.sign); }
    camp.sign.visible = true;
  };
  W.razeCamp = function (camp) { (camp.blocks || []).forEach(function (h) { if (h) { VS.puff(h.o.p[0], h.o.p[1], h.o.p[2], h.o.c, 2, 3, 0.3); VS.unblock(h); } }); camp.blocks = []; if (camp.sign) camp.sign.visible = false; };
})();
