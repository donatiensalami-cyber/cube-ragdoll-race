// Ville Sim — l'arsenal : lames, haches, masses, armes d'hast, boucliers, torches ; qui porte quoi, et comment.
(function () {
  'use strict';
  var VS = window.VS, S = VS.S, T = THREE, M = VS.M, rand = VS.rand, pick = VS.pick, clamp = VS.clamp, dist = VS.dist, TAU = Math.PI * 2;
  var G = VS.GEAR, K = VS.gearKit, shaft = K.shaft, wrap = K.wrap, blade = K.blade, WE = VS.WEAPONS;
  var STEEL = 0xc4cad0, DARK = 0x6e747b, IRON = 0x8d949b, BRASS = 0xa98a4a, OAK = 0x6b4a2c, ASH = 0x8a6a44;
  function m(c) { return { c: c, b: 'o', t: M.metal }; }
  function ball(S, z, r, c) { S.ball(0, 0, z, r, r, r * 0.9, m(c)); }
  // garde : barre transversale dans le plan du tranchant
  function guard(S, z, w, r, c, bend) { S.loft([-1, -0.55, 0, 0.55, 1].map(function (u) { return [0, u * w, z + Math.abs(u) * (bend || 0), r * (Math.abs(u) === 1 ? 1.25 : 1), r * (Math.abs(u) === 1 ? 1.25 : 1)]; }), Object.assign({ n: 8, tube: true }, m(c))); }
  // plaque découpée : [z, y bas, y haut, demi-épaisseur]
  function plate(S, rows, c) { S.loft(rows.map(function (q) { return [0, (q[1] + q[2]) / 2, q[0], q[3], (q[2] - q[1]) / 2]; }), Object.assign({ n: 10, e: 2.2, cap: 0.02 }, m(c))); }
  function gutter(S, a, b, w, th) { S.slab(0, 0, (a + b) / 2, th, w, (b - a) / 2, m(DARK)); }
  // fer de hache : du manche (y=0) vers le tranchant (y négatif)
  function axeHead(S, z, reach, h, th, c, beard) { S.loft([[0, 0.03, z, th * 1.1, h * 0.36], [0, -0.03, z, th, h * 0.34], [0, -reach * 0.5, z - (beard || 0) * 0.4, th * 0.6, h * 0.55], [0, -reach * 0.86, z - (beard || 0), th * 0.32, h * 0.92], [0, -reach, z - (beard || 0), th * 0.05, h]], Object.assign({ n: 10, e: 3, cap: 0.02 }, m(c))); }
  function bands(S, zs, r) { zs.forEach(function (z) { S.loft([[0, 0, z - 0.012, r], [0, 0, z + 0.012, r]], Object.assign({ n: 10, tube: true }, m(DARK))); }); }

  Object.assign(G, {
    poignard: { tip: 0.4, f: function (S) { shaft(S, -0.055, 0.06, 0.012); wrap(S, -0.05, 0.05, 0.015); ball(S, -0.065, 0.018, BRASS); guard(S, 0.065, 0.055, 0.008, BRASS, 0.012); blade(S, 0.07, 0.4, 0.022, 0.007, STEEL); gutter(S, 0.09, 0.26, 0.004, 0.0078); } },
    couperet: { tip: 0.42, f: function (S) { shaft(S, -0.09, 0.09, 0.016, 0x4a3020); bands(S, [-0.05, 0.04], 0.019); plate(S, [[0.08, -0.028, 0.02, 0.006], [0.11, -0.095, 0.03, 0.007], [0.2, -0.112, 0.032, 0.007], [0.34, -0.118, 0.032, 0.007], [0.4, -0.108, 0.026, 0.006], [0.415, -0.09, 0.01, 0.002]], 0xa4a7a4); plate(S, [[0.112, -0.1, -0.082, 0.0032], [0.2, -0.119, -0.1, 0.0036], [0.34, -0.125, -0.106, 0.0036], [0.398, -0.114, -0.098, 0.003]], 0xd8dcdc); S.ball(0, 0.004, 0.36, 0.009, 0.012, 0.012, m(0x1c1a1a)); } },
    epee_courte: { tip: 0.62, f: function (S) { shaft(S, -0.08, 0.09, 0.014); wrap(S, -0.065, 0.065, 0.0175); ball(S, -0.095, 0.025, BRASS); guard(S, 0.095, 0.075, 0.013, BRASS); blade(S, 0.1, 0.62, 0.041, 0.0085, STEEL); gutter(S, 0.13, 0.42, 0.008, 0.0095); } },
    epee_large: { tip: 0.88, f: function (S) { shaft(S, -0.09, 0.1, 0.0155); wrap(S, -0.075, 0.075, 0.019); S.loft([[0, -0.03, -0.112, 0.014, 0.012], [0, 0, -0.12, 0.018, 0.026], [0, 0.03, -0.112, 0.014, 0.012]], Object.assign({ n: 8 }, m(DARK))); guard(S, 0.105, 0.12, 0.014, DARK, 0.022); blade(S, 0.11, 0.88, 0.062, 0.0095, 0xb8bec4); gutter(S, 0.15, 0.62, 0.013, 0.0108); } },
    epee_longue: { tip: 1.1, two: -0.13, f: function (S) { shaft(S, -0.2, 0.1, 0.0145); wrap(S, -0.19, 0.08, 0.0178); ball(S, -0.22, 0.026, IRON); guard(S, 0.105, 0.135, 0.011, IRON, -0.006); blade(S, 0.11, 1.1, 0.036, 0.0088, 0xd0d6dc); gutter(S, 0.15, 0.7, 0.007, 0.0098); } },
    hachette: { tip: 0.4, f: function (S) { shaft(S, -0.12, 0.37, 0.014, ASH); wrap(S, -0.1, -0.02, 0.017); axeHead(S, 0.31, 0.12, 0.052, 0.017, 0xa0a6ac, 0.012); } },
    hache_b: { tip: 0.82, two: 0.27, f: function (S) { shaft(S, -0.3, 0.8, 0.0185, ASH); S.ball(0, 0.008, -0.31, 0.024, 0.032, 0.022, { c: ASH, b: 'o', t: M.leather }); wrap(S, -0.24, -0.1, 0.0215); axeHead(S, 0.72, 0.2, 0.095, 0.027, 0x8f969d, 0.018); S.slab(0, 0.055, 0.72, 0.026, 0.028, 0.036, m(DARK)); bands(S, [0.64, 0.8], 0.023); } },
    masse: { tip: 0.62, f: function (S) { shaft(S, -0.13, 0.5, 0.0145, 0x50555c); wrap(S, -0.11, 0.09, 0.0185); ball(S, -0.14, 0.022, IRON); ball(S, 0.54, 0.036, DARK); for (var i = 0; i < 7; i++) { var a = i / 7 * TAU, x = Math.cos(a), y = Math.sin(a); S.loft([[x * 0.03, y * 0.03, 0.46, 0.006], [x * 0.062, y * 0.062, 0.5, 0.011], [x * 0.078, y * 0.078, 0.55, 0.012], [x * 0.055, y * 0.055, 0.6, 0.01], [x * 0.02, y * 0.02, 0.63, 0.005]], Object.assign({ n: 5, tube: true }, m(IRON))); } S.spike(0, 0, 0.58, 0, 0, 0.085, 0.017, m(STEEL)); } },
    // arme d'hast : longue lame courbe à un seul tranchant
    hast: { tip: 1.62, two: 0.42, f: function (S) { shaft(S, -0.85, 1.1, 0.0175, ASH); wrap(S, -0.08, 0.08, 0.0205); wrap(S, 0.36, 0.5, 0.0205); bands(S, [-0.84, 1.0, 1.1], 0.024); plate(S, [[1.1, -0.026, 0.024, 0.011], [1.16, -0.052, 0.03, 0.011], [1.3, -0.066, 0.026, 0.0105], [1.44, -0.055, 0.034, 0.009], [1.55, -0.02, 0.05, 0.007], [1.63, 0.045, 0.062, 0.002]], 0xb2b8be); S.spike(0, 0.02, 1.2, 0, 0.085, -0.03, 0.015, m(IRON)); S.loft([[0, -0.02, 0.97, 0.012], [0.02, -0.1, 0.9, 0.014], [0, -0.17, 0.84, 0.003]], { c: 0x35506a, b: 'o', t: M.cloth, n: 6, tube: true }); } },
    hallebarde: { tip: 1.68, two: 0.42, f: function (S) { shaft(S, -0.85, 1.22, 0.018, OAK); wrap(S, -0.08, 0.08, 0.021); wrap(S, 0.36, 0.5, 0.021); bands(S, [-0.84, 0.98, 1.24], 0.025); axeHead(S, 1.13, 0.215, 0.13, 0.02, 0xaab0b6, 0); S.loft([[0, 0.02, 1.13, 0.014, 0.036], [0, 0.09, 1.125, 0.011, 0.024], [0, 0.17, 1.09, 0.003, 0.005]], Object.assign({ n: 7 }, m(0xaab0b6))); blade(S, 1.22, 1.7, 0.026, 0.012, STEEL); } },
    torche: { tip: 0.6, f: function (S) { shaft(S, -0.16, 0.42, 0.017); S.loft([[0, 0, 0.36, 0.022], [0, 0, 0.42, 0.04], [0, 0, 0.52, 0.044], [0, 0, 0.56, 0.026]], { c: 0x2a211c, b: 'o', t: M.cloth, n: 9, tube: true, f: function (a, i) { return 1 + Math.sin(a * 3 + i * 2) * 0.09; } }); bands(S, [0.375], 0.03); } },
    lampe: { tip: 0.2, f: function (S) { S.loft([[0, 0, -0.1, 0.017], [0, 0, -0.095, 0.021], [0, 0, 0.07, 0.021], [0, 0, 0.1, 0.034], [0, 0, 0.15, 0.036]], Object.assign({ n: 12, tube: true }, m(0x2c3036))); for (var z = -0.07; z < 0.05; z += 0.02) S.loft([[0, 0, z, 0.0225], [0, 0, z + 0.008, 0.0225]], Object.assign({ n: 12, tube: true }, m(0x454a52))); S.ball(0, 0, 0.15, 0.03, 0.03, 0.008, { c: 0xfff2c8, b: 'o', g: 1.6, n: 12 }); S.ball(0, 0.022, 0.02, 0.006, 0.005, 0.011, m(0xa83a2c)); } },
    // boucliers : face vers +z, haut vers +y
    bouclier: { f: function (S) {
      var R = [[-0.4, 0.012], [-0.35, 0.085], [-0.24, 0.17], [-0.08, 0.232], [0.1, 0.255], [0.24, 0.256], [0.3, 0.25], [0.315, 0.235]];
      function sh(k, z0, th, c, t) { S.loft(R.map(function (q) { return [0, q[0] * k, z0 - q[1] * q[1] * 0.3, q[1] * k, th]; }), { c: c, b: 'o', t: t, n: 24, e: 3.4 }); }
      sh(1.045, 0, 0.012, 0x596068, M.metal); sh(0.97, 0.008, 0.013, function (a) { return VS.shade(0x7d3a30, 0.82 + Math.abs(Math.sin(a * 5)) * 0.3); }, M.leather);
      S.loft([[0, -0.36, 0.022, 0.018, 0.012], [0, 0, 0.03, 0.022, 0.016], [0, 0.29, 0.012, 0.022, 0.014]], Object.assign({ n: 8 }, m(BRASS))); S.loft([[-0.235, 0.12, 0, 0.012, 0.016], [0, 0.12, 0.028, 0.013, 0.02], [0.235, 0.12, 0, 0.012, 0.016]], Object.assign({ n: 8 }, m(BRASS))); S.ball(0, 0.12, 0.035, 0.062, 0.062, 0.042, m(IRON)); S.ball(0, 0.12, 0.074, 0.018, 0.018, 0.016, m(BRASS));
      S.loft([[-0.07, 0, -0.03, 0.012], [0, 0, -0.062, 0.013], [0.07, 0, -0.03, 0.012]], { c: 0x3a2618, b: 'o', t: M.leather, n: 7, tube: true });
    } },
    buckler: { f: function (S) { S.ball(0, 0, 0, 0.165, 0.165, 0.026, Object.assign({ n: 24, m: 8 }, m(0x8b9299))); var R = [], i; for (i = 0; i <= 20; i++) { var a = i / 20 * TAU; R.push([Math.cos(a) * 0.163, Math.sin(a) * 0.163, 0.002, 0.011]); } S.tube(R, m(BRASS)); S.ball(0, 0, 0.02, 0.06, 0.06, 0.046, m(0xb6bcc2)); S.spike(0, 0, 0.06, 0, 0, 0.055, 0.013, m(STEEL)); for (i = 0; i < 8; i++) S.ball(Math.cos(i * TAU / 8) * 0.12, Math.sin(i * TAU / 8) * 0.12, 0.019, 0.01, 0.01, 0.008, m(BRASS)); } }
  });

  // ---------- caractère de chaque arme ----------
  // t : qualité ; hands 1/2 ; sweep : ennemis pris dans l'arc ; burn, stun, back : effets
  function arm(k, n, t, hands, reach, dmg, cd, force, style, mat, ore, x) { WE[k] = Object.assign({ n: n, t: t, hands: hands, reach: reach, dmg: dmg, cd: cd, force: force, style: style, mat: mat, ore: ore }, x); }
  arm('torche', 'torche', 0, 1, 1.6, 2, 0.95, 0.4, 'fendre', 3, 0, { burn: 3, info: 'met le feu à ce qu\'elle touche' });
  arm('poignard', 'dague', 1, 1, 1.35, 2, 0.52, 0.3, 'thrust', 4, 0, { back: 2.2, info: 'rapide, mortelle dans le dos' });
  arm('couperet', 'couperet', 1, 1, 1.45, 2.7, 0.78, 0.5, 'fendre', 4, 0, { info: 'un outil de boucher, brutal de près' });
  arm('hachette', 'hachette', 1, 1, 1.55, 2.8, 0.85, 0.6, 'fendre', 5, 0, { info: 'compacte, tranche net' });
  arm('epee_courte', 'épée courte', 1, 1, 1.65, 2.6, 0.75, 0.55, 'slash', 6, 0, { info: 'vive, idéale avec un bouclier' });
  arm('lance', 'lance', 1, 2, 2.8, 2.8, 1, 0.65, 'thrust', 7, 0, { info: 'garde l\'ennemi à distance' });
  arm('arc', 'arc', 1, 2, 13, 2.2, 1.5, 0.4, 'shoot', 6, 0, { ranged: true, info: 'frappe de loin' });
  arm('masse', 'masse', 2, 1, 1.65, 3.4, 1, 0.95, 'fendre', 9, 0, { stun: 1.4, info: 'étourdit' });
  arm('epee_large', 'épée large', 2, 1, 1.85, 3.5, 1, 0.75, 'slash', 10, 0, { info: 'lourde lame à une main' });
  arm('epee_longue', 'épée longue', 2, 2, 2.1, 3.6, 0.95, 0.75, 'slash', 11, 0, { info: 'équilibrée, belle allonge' });
  arm('hache_b', 'hache de bûcheron', 2, 2, 2, 4.9, 1.5, 1, 'lourd', 8, 0, { info: 'ouvre un tronc, ou un troll' });
  arm('hast', 'arme d\'hast', 2, 2, 2.9, 3.8, 1.2, 0.7, 'fauche', 11, 0, { sweep: 1.7, info: 'fauche plusieurs ennemis' });
  arm('epee_2m', 'épée à deux mains', 3, 2, 2.45, 4.8, 1.3, 1, 'fauche', 15, 1, { sweep: 1.7, info: 'grands arcs, il faut de la place' });
  arm('hallebarde', 'hallebarde', 3, 2, 3, 4.8, 1.4, 0.95, 'fauche', 14, 1, { sweep: 1.4, info: 'hache, crochet et pique à la fois' });
  arm('masse2', 'grande masse', 3, 2, 2.2, 6, 1.95, 1.5, 'slam', 16, 1, { aoe: 2.1, stun: 2, info: 'écrase le sol et tout ce qui s\'y trouve' });
  arm('espadon', 'espadon du bourreau', 4, 2, 2.75, 8.4, 2.2, 1.5, 'lourd', 24, 3, { sweep: 2.4, slow: 0.84, info: 'un demi-triangle de fer que peu savent lever' });
  arm('cathedrale', 'épée de cathédrale', 4, 2, 2.5, 6.4, 1.6, 1.15, 'fauche', 20, 2, { sweep: 1.9, slow: 0.94, info: 'large comme un vitrail, faite pour les colosses' });
  arm('grande_hache', 'grande hache', 4, 2, 2.35, 7.6, 1.9, 1.3, 'lourd', 20, 2, { sweep: 1.8, slow: 0.92, info: 'son croissant fend une porte et ce qu\'il y a derrière' });
  arm('crosse', 'crosse des suppliciés', 3, 2, 10, 4, 1.7, 0.6, 'cast', 14, 2, { ranged: true, magic: 0xd8b060, info: 'ce que les corps de bronze murmurent brûle les vivants et les morts' });
  arm('baton', 'bâton-lanterne', 2, 2, 9.5, 2.9, 1.5, 0.5, 'cast', 10, 1, { ranged: true, magic: 0xff7a5a, light: true, info: 'canalise la magie et éclaire la nuit' });
  delete WE.epee; delete WE.marteau; Object.assign(WE.cristal, { t: 4, hands: 1, info: 'taillée dans le minerai précieux' });
  VS.OFF = { bouclier: { n: 'bouclier', mat: 9, block: 0.4 }, buckler: { n: 'buckler', mat: 6, block: 0.24, parry: true }, torche: { n: 'torche', mat: 2, light: true }, lampe: { n: 'lampe torche', mat: 5, light: true } };

  // ---------- gestes ajoutés ----------
  Object.assign(VS.MOVES, {
    fendre: { k: [
      { o: [-0.03, -0.03, -0.14], hips: [-0.1, -0.35, 0], spine: [-0.15, -0.2, 0], chest: [-0.24, -0.4, 0.05], head: [0.15, 0.6, 0], armUR: [-2.85, 0, -0.2], armLR: [-1.45, 0, 0], handR: [-0.4, 0, 0], armUL: [-0.9, 0, 0.35], armLL: [-1.3, 0, 0], fR: [-0.04, 0, -0.2], fL: [0.02, 0, 0.1] },
      { o: [0.03, -0.2, 0.32], hips: [0.25, 0.25, 0], spine: [0.28, 0.15, 0], chest: [0.34, 0.3, 0], head: [-0.45, -0.4, 0], armUR: [-1.25, 0, 0.1], armLR: [-0.08, 0, 0], handR: [0.5, 0, 0], armUL: [-0.2, 0, 0.55], armLL: [-1.1, 0, 0], fL: [0.03, 0, 0.42], fR: [-0.04, 0, -0.22] },
      { o: [0.04, -0.26, 0.34], hips: [0.32, 0.32, 0], spine: [0.34, 0.2, 0], chest: [0.44, 0.4, 0], head: [-0.5, -0.5, 0], armUR: [-0.65, 0, 0.25], armLR: [-0.25, 0, 0], handR: [0.4, 0, 0], armUL: [0.1, 0, 0.55], armLL: [-0.9, 0, 0], fL: [0.03, 0, 0.42], fR: [-0.04, 0.02, -0.18] }] },
    fauche: { pow: 1.25, k: [
      { o: [-0.08, -0.15, -0.1], hips: [0.02, -0.65, 0], spine: [0.08, -0.4, 0], chest: [0.06, -0.8, 0.05], head: [0, 1.2, 0], armUR: [-0.75, 0, -0.95], armLR: [-0.85, 0, 0], handR: [0.7, 0, 0], armUL: [-1.2, 0, -0.3], armLL: [-0.7, 0, 0], fR: [-0.1, 0, -0.26], fL: [0.05, 0, 0.12] },
      { o: [0.04, -0.22, 0.28], hips: [0.1, 0.35, 0], spine: [0.14, 0.25, 0], chest: [0.16, 0.5, -0.05], head: [-0.15, -0.6, 0], armUR: [-1.25, 0, 0.1], armLR: [-0.15, 0, 0], handR: [1.1, 0, 0], armUL: [-1.1, 0, 0.1], armLL: [-0.5, 0, 0], fL: [0.08, 0, 0.42], fR: [-0.08, 0, -0.26] },
      { o: [0.1, -0.22, 0.26], hips: [0.1, 0.85, 0.04], spine: [0.12, 0.5, 0], chest: [0.16, 1.05, -0.1], head: [-0.1, -1.4, 0], armUR: [-1.15, 0, 0.7], armLR: [-0.4, 0, 0], handR: [0.9, 0, 0], armUL: [-0.7, 0, 0.5], armLL: [-0.9, 0, 0], fL: [0.08, 0, 0.42], fR: [-0.06, 0.03, -0.12] }] },
    lourd: { pow: 1.7, k: [
      { o: [-0.08, 0.0, -0.22], hips: [-0.18, -0.55, 0], spine: [-0.22, -0.3, 0.05], chest: [-0.3, -0.65, 0.15], head: [0.2, 1, 0], armUR: [-2.75, 0, -0.45], armLR: [-1.5, 0, 0], handR: [-0.6, 0, 0], armUL: [-2.5, 0, -0.35], armLL: [-1.3, 0, 0], fR: [-0.1, 0, -0.32], fL: [0.05, 0, 0.12] },
      { o: [0.05, -0.34, 0.44], hips: [0.35, 0.3, 0], spine: [0.38, 0.2, 0], chest: [0.45, 0.4, -0.1], head: [-0.6, -0.5, 0], armUR: [-1.25, 0, 0.12], armLR: [-0.06, 0, 0], handR: [0.5, 0, 0], armUL: [-1.2, 0, 0.1], armLL: [-0.2, 0, 0], fL: [0.08, 0, 0.62], fR: [-0.08, 0, -0.3] },
      { o: [0.12, -0.42, 0.46], hips: [0.45, 0.6, 0.05], spine: [0.45, 0.35, 0], chest: [0.6, 0.75, -0.2], head: [-0.7, -0.9, 0], armUR: [-0.7, 0, 0.5], armLR: [-0.2, 0, 0], handR: [0.4, 0, 0], armUL: [-0.7, 0, 0.35], armLL: [-0.4, 0, 0], fL: [0.08, 0, 0.62], fR: [-0.08, 0.03, -0.22] }] }
  });
  VS.HITT = { slam: 0.46, shoot: 0.42, lourd: 0.6, fauche: 0.44, fendre: 0.34 };

  // ---------- qui porte quoi ----------
  var JOB = { 'bûcheron': ['hachette', 'hache_b'], chasseur: ['arc', 'poignard'], policier: ['masse', 'epee_courte'], 'enquêteur': ['poignard', 'epee_courte'], constructeur: ['masse', 'masse2'], porteur: ['masse', 'masse2'], cueilleur: ['lance', 'hast'], mineur: ['masse', 'masse2'], 'commerçant': ['couperet', 'poignard'] };
  function brawn(p) { var m = p.morph || {}; return (m.mu || 1) + (m.type === 'trapu' ? 0.12 : 0) + VS.rank(p) * 0.05 - (p.years > 60 ? 0.35 : 0); }
  VS.weaponFor = function (p) {
    var C = VS.city, top = Math.min(4, 1 + (C.built.armurerie === true ? 1 : 0) + (VS.rank(p) >= 1 ? 1 : 0) + (VS.rank(p) >= 3 || C.built.fonderie === true ? 1 : 0)), cur = p.weapon ? WE[p.weapon].t : -1, b = brawn(p);
    var l = Object.keys(WE).filter(function (k) { var w = WE[k]; return w.t > cur && w.t <= top && w.t >= Math.min(1, top) && k !== 'cristal' && k !== 'torche' && (k !== 'baton' && k !== 'crosse' || p.power && !VS.POWERS[p.power].form) && !(k === 'grande_hache' && b < 1.02) && !(k === 'espadon' && b < 1.12) && !(k === 'masse2' && b < 1) && !(w.t < top - 1); });
    if (!l.length) return null; if (l.indexOf('crosse') >= 0) return 'crosse'; if (l.indexOf('baton') >= 0) return 'baton'; var pref = (JOB[p.job] || []).filter(function (k) { return l.indexOf(k) >= 0; }); if (b > 1.18 && l.indexOf('espadon') >= 0) return 'espadon'; if (pref.length && Math.random() < 0.6) return pick(pref);
    var n = {}; S.people.forEach(function (q) { if (q.weapon) n[q.weapon] = (n[q.weapon] || 0) + 1; }); return l.sort(function (a, b) { return (n[a] || 0) - (n[b] || 0) - (VS.famWorth(VS.FAMILY[a]) * VS.hardened(VS.FAMILY[a]) - VS.famWorth(VS.FAMILY[b]) * VS.hardened(VS.FAMILY[b])) * 5 + rand(-0.9, 0.9); })[0]; // la ville évite les doublons
  };
  VS.offFor = function (p) { var w = WE[p.weapon]; if (p.job === 'enquêteur') return 'lampe'; if (w && w.hands === 2 || !w) return p.off ? null : pick(['torche', 'torche', 'lampe']); return has(p, 'peureux') || p.job === 'policier' ? 'bouclier' : pick(['bouclier', 'bouclier', 'buckler', 'torche']); };
  function has(p, t) { return p.traits.indexOf(t) >= 0; }

  // parade : le bouclier avale le coup, le buckler le renvoie
  VS.guarded = function (p, by, fx, fz) {
    if (by.k === 'mutant') return 1; // ses poings passent à travers le bois
    var o = VS.OFF[p.off], w = WE[p.weapon]; if (!o || !o.block || p.form || p.down > 0 || w && w.hands === 2) return 1; var a = Math.atan2(fx - p.x, fz - p.z) - p.yaw; if (Math.cos(a) < 0.1 || Math.random() > o.block + VS.rank(p) * 0.03) return 1;
    VS.sfx('sword', p); VS.puff(p.x + Math.sin(p.yaw) * 0.6, 1.25, p.z + Math.cos(p.yaw) * 0.6, 0xffe0a0, 9, 4, 0.06); p.blocked = S.t; if (o.parry && by) { p.cd = 0; by.cd = Math.max(by.cd || 0, 1); by.slow = Math.max(by.slow || 0, 0.8); } return o.parry ? 0.15 : 0.25;
  };
  // effets au contact
  VS.weaponHit = function (p, m, w) {
    var k = 1; if (w.back && Math.cos(Math.atan2(p.x - m.x, p.z - m.z) - m.yaw) < -0.1) k = w.back; if (w.stun && !m.boss && Math.random() < 0.5) m.slow = Math.max(m.slow || 0, w.stun); if (w.burn) VS.ignite(m, w.burn, p);
    if (w.sweep) S.mobs.slice().forEach(function (o) { if (o !== m && !o.dead && !o.gone && dist(o, m) < w.sweep + (o.radius || 0.4)) VS.hurtMob(o, w.dmg * 0.55 * VS.dmgK(p, o), p.x, p.z, w.force * 0.8, p); }); return k;
  };
  VS.ignite = function (m, t, p) { if (m.k === 'demon') return; m.burn = Math.max(m.burn || 0, t); m.burnBy = p; };
  VS.stepBurn = function (m, dt) { if (!(m.burn > 0)) return; m.burn -= dt; m.burnT = (m.burnT || 0) - dt; if (Math.random() < dt * 16) VS.puff(m.x + rand(-0.3, 0.3), rand(0.4, m.height || 1.5), m.z + rand(-0.3, 0.3), pick([0xff7a1c, 0xffc04a]), 1, 1.4, 0.13); if (m.burnT <= 0) { m.burnT = 0.7; VS.hurtMob(m, 0.7, m.x + rand(-1, 1), m.z + rand(-1, 1), 0.05, m.burnBy); } };

  // ---------- port : arme au dos ou à la ceinture, bouclier devant soi, lumière la nuit ----------
  var Z = new T.Vector3(0, 0, 1), v = new T.Vector3(), q = new T.Quaternion(), FWD = new T.Quaternion();
  function aim(o, x, y, z) { o.quaternion.setFromUnitVectors(Z, v.set(x, y, z).normalize()); }
  function wear(p) {
    var r = p.rig, sig = [p.weapon, p.off, r.monster].join(); if (r.wornSig === sig && r.wornRoot === r.j.chest) return; r.wornSig = sig; r.wornRoot = r.j.chest; (r.worn || []).forEach(function (m) { if (m.parent) m.parent.remove(m); }); r.worn = []; r.backArm = r.backOff = r.guardM = null; if (r.monster) return;
    var w = p.weapon && WE[p.weapon], fat = (r.morph && r.morph.fat || 0) * 0.07, m;
    if (w) {
      if (p.weapon === 'arc') { r.hold('arc'); m = r.gear[0]; r.hold(null); m = m.clone(); m.rotation.set(0, Math.PI, 0.55); m.position.set(0.02, 0.05, -0.17 - fat); r.j.chest.add(m); }
      else { m = VS.prop(p.weapon, G[p.weapon].f); var long = G[p.weapon].tip, wide = { espadon: 1, cathedrale: 1, grande_hache: 1, epee_2m: 1, masse2: 1 }[p.weapon]; if (w.hands === 1) { m.position.set(0.17 + fat, 0.02, 0.0); aim(m, 0.12, -0.9, -0.42); r.j.hips.add(m); } else if ((long > 1.45 || p.weapon === 'baton' || p.weapon === 'crosse') && !wide) { m.position.set(-0.1, -0.12, -0.17 - fat); aim(m, 0.17, 1, -0.03); r.j.chest.add(m); } else { m.position.set(-0.2, 0.36, -0.18 - fat); aim(m, 0.42, -0.9, -0.07); if (wide) m.position.set(-0.27, 0.52, -0.21 - fat); if (p.weapon === 'espadon') { m.position.set(-0.12, 0.62, -0.23 - fat); aim(m, 0.2, -0.95, -0.12); m.rotateZ(Math.PI); } r.j.chest.add(m); } }
      r.backArm = m; r.worn.push(m);
    }
    if (p.off) {
      m = VS.prop(p.off, G[p.off].f); if (p.off === 'bouclier') { m.position.set(0, 0.05, -0.2 - fat); m.rotation.y = Math.PI; r.j.chest.add(m); } else if (p.off === 'buckler') { m.position.set(-0.2 - fat, -0.05, -0.02); m.rotation.y = -Math.PI / 2; r.j.hips.add(m); } else { m.position.set(-0.17 - fat, 0.02, -0.03); aim(m, -0.1, -0.9, -0.3); r.j.hips.add(m); } r.backOff = m; r.worn.push(m);
      m = VS.prop(p.off, G[p.off].f); if (VS.OFF[p.off].block) r.root.add(m); else { m.position.set(-0.02, -0.1, 0.004); if (p.off === 'lampe') m.rotation.x = 1.75; r.j.handL.add(m); } m.visible = false; r.guardM = m; r.worn.push(m);
      if (p.off === 'torche') { var f = new T.Group(); [[0xf0641a, 1], [0xffb43a, 0.68], [0xffecae, 0.38]].forEach(function (c) { var g = new T.Mesh(FL, VS.glowMat(c[0])); g.scale.setScalar(c[1]); f.add(g); }); var h = VS.smokeSprite(0xff8a30, 0.34); h.material.blending = T.AdditiveBlending; h.scale.setScalar(1.5); f.add(h); f.position.z = 0.6; f.rotation.x = Math.PI / 2; m.add(f); r.flame = f; }
      else r.flame = null; if (p.off === 'lampe') { var b = new T.Mesh(BEAM, BM); b.position.z = 0.16; b.rotation.x = -Math.PI / 2; m.add(b); }
    }
  }
  var FL = new T.LatheGeometry([[0, -0.12], [0.05, -0.09], [0.075, -0.02], [0.055, 0.08], [0.02, 0.17], [0, 0.24]].map(function (a) { return new T.Vector2(a[0], a[1]); }), 7);
  var BEAM = new T.CylinderGeometry(1.5, 0.03, 7, 16, 1, true); BEAM.translate(0, 3.5, 0); BEAM.rotateX(Math.PI);
  (function () { var c = [], P = BEAM.attributes.position; for (var i = 0; i < P.count; i++) { var k = Math.abs(P.getY(i)) < 1 ? 1 : 0; c.push(k, k * 0.94, k * 0.75); } BEAM.setAttribute('color', new T.Float32BufferAttribute(c, 3)); })();
  var BM = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.2, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false, fog: false });
  VS.dark = function () { return VS.nightK > 0.45 || VS.weather && VS.weather.F && VS.weather.F.fog > 0.5; };
  var lit = [], lamps = [0, 1].map(function () { var l = new T.PointLight(0xffa050, 0, 13, 1.7); VS.scene.add(l); return l; });
  // appelé pour chaque habitant avant l'animation : décide de ce qu'il tient dans la main gauche
  VS.stepGear = function (p, st, dt) {
    if (VS.silent) return; wear(p); var r = p.rig, w = WE[p.weapon], o = VS.OFF[p.off], two = r.two || r.held === 'arc', busy = p.carry || st.sit || st.work || st.cheer || st.carry || r.doll || p.monster;
    if (r.backArm) r.backArm.visible = r.held !== p.weapon; var up = o && !busy && !two && !r.monster && (o.block ? st.combat && r.held : VS.dark() || st.combat && p.off === 'torche'); if (r.guardM) { r.guardM.visible = !!up; r.backOff.visible = !up && !(p.off === 'torche' && VS.dark() && !busy && false); }
    st.light = up && o.light; st.guard = up && o.block; st.block = S.t - (p.blocked || -9) < 0.25;
    if (up && o.block) { r.j.handL.getWorldPosition(v); r.root.worldToLocal(v); r.guardM.position.set(v.x * 0.75, v.y + 0.02, v.z + 0.09); q.setFromEuler(new T.Euler(st.block ? -0.25 : -0.08, (r.b.chest ? r.b.chest.r[1] : 0) * 0.5 + 0.12, 0.06)); r.guardM.quaternion.slerp(q, Math.min(1, dt * 14)); }
    if (up && r.flame) { var t = S.t * 9 + p.id; r.flame.children.forEach(function (c, i) { if (c.isMesh) { c.scale.y = [1, 0.68, 0.38][i] * (1.1 + Math.sin(t * (1 + i * 0.4)) * 0.22); c.rotation.y = t * 0.3; } }); if (Math.random() < dt * 3) VS.puff(p.x + Math.sin(p.yaw) * 0.5, 2.1, p.z + Math.cos(p.yaw) * 0.5, 0xffa030, 1, 0.8, 0.035); }
    if (up && o.light) lit.push(p);
  };
  // deux vraies lumières, prêtées aux porteurs les plus proches du regard
  VS.stepLamps = function () {
    var V = VS.cine.on && VS.cine.look ? VS.cine.look : VS.view; lit.sort(function (a, b) { return dist(a, V) - dist(b, V); }); lamps.forEach(function (l, i) { var p = lit[i]; if (!p || p.gone) { l.intensity *= 0.8; return; } var f = p.off === 'lampe' ? 2.6 : 0.6; l.color.setHex(p.off === 'lampe' ? 0xfff0cc : 0xff9a48); l.position.set(p.x + Math.sin(p.yaw) * f, 1.9, p.z + Math.cos(p.yaw) * f); l.intensity = p.off === 'lampe' ? 0.9 : 1.15 + Math.sin(S.t * 14 + p.id) * 0.12; }); lit.length = 0;
  };
})();
