// FUCKING COOL GAME — Bac à sable: one big open map with physics testing platforms, a little village and
// autonomous "life" bots (eat together, play video games, dance, chat, build houses, drive cars, fight, test stuff).
// API: Sandbox.build(ctx) -> level instance (with botStep / botPost / botN) ; Sandbox.spawnProp(kind) ; Sandbox.resetProps()
(function () {
  'use strict';
  var S = null; // live state of the current sandbox
  var TAU = Math.PI * 2;
  function rnd(a) { return a[(Math.random() * a.length) | 0]; }
  function H() { return window.__sbFx || {}; }

  // ---------------- lines ----------------
  var LINES = {
    talk: ['Tu as entendu les hurlements cette nuit ?', 'Il faut renforcer les défenses', 'Les greniers sont pleins ?', 'Le maire fait du bon boulot', 'On manque de pierres', 'J\'ai vu des traces de loups', 'Ça va toi ?', 'La prochaine vague sera pire', 'Il faut plus de chasseurs', 'Tu as vu la nouvelle mairie ?', 'Les cristaux valent de l\'or', 'Mon toit fuit encore', 'Il paraît qu\'un cyclope rôde', 'On tiendra', 'Faut qu\'on s\'entraide', 'Raconte', 'Et toi alors ?', 'Le marché ouvre bientôt', 'Je garde une arme sous mon lit', 'Prudence ce soir'],
    eat: ['Miam', 'C\'est quoi ce plat ?', 'Passe-moi le sel', 'Trop bon', 'Encore une part ?', 'Qui a cuisiné ?', 'Les frites sont froides', 'À table !', 'Je reprends du gâteau', 'Santé !'],
    tv: ['GG', "T'as triché !", 'Revanche !', 'Je suis trop fort', 'Lag !', 'Encore une partie', 'Noooon', 'Passe la manette', 'Combo !'],
    dance: ['Ça bouge !', 'Regarde mon move', 'DJ, monte le son !', 'Wooo', 'Allez allez', 'Trop bien ce son'],
    build: ['Faut des planches', 'Pan pan pan', 'Bientôt fini', 'Je construis ma maison', 'Passe le marteau', 'Ça tient ?'],
    fight: ['Tu m\'as regardé de travers ?', 'Viens là !', 'Tu vas voir', 'Rends-moi mes frites !', 'Répète un peu ?', 'Toi et moi, maintenant'],
    hit: ['Aïe', 'Prends ça', 'Arrête !', 'Ouille', 'Hé !'],
    peace: ['Bon ok, on est quittes', 'Pardon frérot', 'On fait la paix ?', 'T\'as de la chance'],
    drive: ['Vroum', 'Je vais faire un tour', 'Attention, je passe !', 'Qui veut un taxi ?'],
    test: ['Voyons voir...', 'Expérience n°42', 'Et si je tape ça ?', 'Ça vole !', 'Pour la science', 'Intéressant', 'Encore une fois'],
    hello: ['Salut mon pote !', 'Hey !', 'Yo !', 'Ça fait longtemps !'],
    player: ['Salut toi', 'T\'es nouveau ici ?', 'Viens manger avec nous', 'Tu testes quoi ?'],
    runover: ['Le chauffard !', 'Tu m\'as écrasé !', 'Regarde la route !'],
    visit: ['Fais comme chez toi', 'Belle déco !', 'Tu veux un jus ?', 'C\'est cosy ici', 'Ma cuisine est neuve', 'On est bien là'],
    baby: ['Il a tes yeux', 'Trop mignon', 'On l\'appelle comment ?', 'Il est tout petit', 'Gouzi gouzi'],
    dispute: ['C\'est MA place !', 'Tu m\'as piqué mon goûter', 'Tu ronfles trop fort', 'Rends-moi mon marteau', 'Pff, n\'importe quoi', 'T\'es sérieux là ?', 'J\'en ai marre de toi'],
    combo: ['Ça déchire !', 'Combo validé', 'Pour la science !', 'Les mannequins ont rien compris', 'Encore !', 'Trop puissant'],
    create: ['J\'ai une idée de génie', 'Ça va être magnifique', 'Mon chef-d\'œuvre', 'Personne ne m\'arrête', 'Un peu d\'art dans ce monde'],
    monument: ['Pour la ville !', 'Il sera immense', 'Tous ensemble !', 'On entre dans l\'Histoire', 'Une pierre de plus'],
    bus: ['Il est en retard ce bus', 'J\'ai mon ticket', 'Prochain arrêt !', 'Pas de place assise ?'],
    party: ['C\'EST LA FÊTE !', 'Vive la ville !', 'Allez on danse !', 'Feu d\'artifice !', 'Meilleure soirée'],
    war: ['À L\'ATTAAAQUE !', 'Pour ma maison !', 'Chargez !', 'Vous allez voir !', 'GUERRE !', 'Personne ne recule !']
  };

  // ---------------- speech bubbles ----------------
  function bubble(o, text, dur) {
    if (!S) return;
    var T = S.T;
    if (!o.bub) {
      var cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
      var tx = new T.CanvasTexture(cv), sp = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: false, transparent: true }));
      sp.scale.set(4.4, 1.1, 1); sp.renderOrder = 10; S.scene.add(sp); o.bub = { cv: cv, tx: tx, sp: sp, until: 0 };
    }
    var b = o.bub, g = b.cv.getContext('2d');
    g.clearRect(0, 0, 512, 128);
    g.font = 'bold 34px Arial, sans-serif'; var fs = 34; while (g.measureText(text).width > 470 && fs > 18) { fs -= 2; g.font = 'bold ' + fs + 'px Arial, sans-serif'; }
    var w = Math.min(500, g.measureText(text).width + 34), x0 = 256 - w / 2;
    g.fillStyle = 'rgba(255,255,255,0.95)'; g.strokeStyle = '#15171a'; g.lineWidth = 5;
    g.beginPath(); if (g.roundRect) g.roundRect(x0, 8, w, 84, 22); else g.rect(x0, 8, w, 84); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(240, 90); g.lineTo(256, 120); g.lineTo(272, 90); g.fill();
    g.fillStyle = '#15171a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 51);
    b.tx.needsUpdate = true; b.until = S.t + (dur || 2.6); b.sp.visible = true;
  }

  // ---------------- small mesh helpers ----------------
  function mesh(geo, color, o) {
    var T = S.T; o = o || {};
    var m = new T.Mesh(geo, o.mat || S.k.kmat(color, o.tex || null, o.em || 0));
    m.castShadow = o.shadow !== false; m.receiveShadow = true; m.userData.noCamBlock = !!o.nocam;
    (o.parent || S.k.root0).add(m); return m;
  }
  function box(w, h, d, color, x, y, z, o) { var m = mesh(S.k.unitBox, color, o); m.scale.set(w, h, d); m.position.set(x, y, z); return m; }
  function staticBox(w, h, d, x, y, z, rotY, mat) { // runtime static body (houses)
    var C = S.C, b = new C.Body({ mass: 0, material: S.k.mat(mat) });
    b.addShape(new C.Box(new C.Vec3(w / 2, h / 2, d / 2))); b.position.set(x, y, z);
    if (rotY) b.quaternion.setFromEuler(0, rotY, 0, 'XYZ');
    b.collisionFilterGroup = 1; b.collisionFilterMask = -1; S.world.addBody(b); S.k.bodies.push(b); return b;
  }
  function canvasMat(w, h) {
    var T = S.T, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var tx = new T.CanvasTexture(cv); S.k.textures.push(tx);
    return { cv: cv, g: cv.getContext('2d'), tx: tx, mat: new T.MeshBasicMaterial({ map: tx }) };
  }

  // ---------------- world ----------------
  function build(ctx) {
    var LK = window.LevelKit, k = new LK.Kit(ctx, { bpm: 120, length: 110 }), T = ctx.THREE, C = ctx.CANNON;
    S = { k: k, T: T, C: C, world: ctx.world, scene: ctx.scene, t: 0, cars: [], houses: [], spots: {}, stations: [], cons: [], extra: [], wb: null, aff: {}, init: false }; S.ctx = ctx;
    k.env({ seed: 17, fogNear: 90, fogFar: 320,
      pano: { skyTop: 0x4f8fd8, skyMid: 0x9cc8ec, horizon: 0xdceef4, fog: 0xcfe2ea, zenith: 0x2f6fc0, ground: 0x6a8a50,
        sun: { color: 0xfff4d8, y: 340, r: 24, glow: 540 }, clouds: 30, cloudDark: 0xc0ccd8,
        layers: [
          { type: 'hills', color: 0x7a9a70, haze: 0.55, base: 0, h: 80 },
          { type: 'trees', color: 0x4a6a40, haze: 0.3, base: 6, h: 70 },
          { type: 'trees', color: 0x34502e, haze: 0.1, base: 16, h: 110, gap: 12, footA: 0.2 }] },
      hemiSky: 0xe4eef8, hemiGround: 0x5a7040, hemiI: 0.85, sun: 0xfff1dc, sunI: 0.95, sunDir: [-0.45, 0.8, -0.4] });
    k.setXf(0, 0, 0);
    // ground + roads
    k.solid([170, 1, 170], [0, -0.5, 4], 0xffffff, { tex: 'grass' });
    var road = [[-50, -58], [50, -58], [50, 62], [-50, 62]]; // loop corners (x, z)
    for (var i = 0; i < 4; i++) {
      var a = road[i], b = road[(i + 1) % 4], cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, len = Math.hypot(b[0] - a[0], b[1] - a[1]) + 6;
      k.deco(a[0] === b[0] ? [6, 0.04, len] : [len, 0.04, 6], [cx, 0.02, cz], 0x55585e, { kind: 'flat', tex: 'asphalt' });
    }
    // path from spawn to the village
    k.deco([4, 0.03, 50], [0, 0.015, 14], 0xd8ccb0, { kind: 'flat', tex: 'gravel' });
    k.deco([70, 0.03, 4], [0, 0.016, 4], 0xd8ccb0, { kind: 'flat', tex: 'gravel' });
    k.deco([4, 0.03, 60], [0, 0.015, -28], 0xd8ccb0, { kind: 'flat', tex: 'gravel' });
    [[-36, 22], [36, 24], [-20, 54], [22, 52], [-44, 44], [44, 40], [-6, 46], [30, -52], [-30, -54]].forEach(function (p, j) { k.tree(p[0], 0, p[1], 1.1 + (j % 3) * 0.25, j % 2 ? 'round' : 'pine', 'solid'); });

    k.solid([44, 1, 44], [-62, -40.5, -62], 0x000000, { invisible: true });
    [[0, 88.5, 172, 1], [0, -80.5, 172, 1], [85.5, 4, 1, 170], [-85.5, 4, 1, 170]].forEach(function (w) { k.solid([w[2], 8, w[3]], [w[0], 4, w[1]], 0x000000, { invisible: true }); }); // world edge: nobody falls off // drivers wait down here (rig hidden)
    // the new quarter's grid: two streets, lamps, plots waiting for builders
    [-21, -35].forEach(function (z) { k.deco([86, 0.03, 3.2], [0, 0.017, z], 0x8a8a8a, { kind: 'flat', tex: 'gravel' }); });
    [-36, -24, -12, 12, 24, 36].forEach(function (x) { [-14, -28, -42].forEach(function (z) { k.deco([9.4, 0.02, 9.4], [x, 0.012, z], 0x7a8a5a, { kind: 'flat', tex: 'gravel' }); }); });
    k.sign(5, 3, -8, 'QUARTIER NEUF', { w: 3.4, floor: 0, bg: '#2a3a5a' });
    S.babies = []; buildCity(k); buildVillage(k); buildCamp(k); buildCars(k); S.rooms = []; S.dummies = []; S.stations = [];
    var inst = k.instance({ x: 0, y: 0, z: 0, yaw: 0 }, null, -60, { sandbox: true });
    inst.kit = k; inst.botN = 8; inst.checkpoints = []; inst.route = [];
    inst.botStep = botStep; inst.botPost = botPost; inst.poorLook = poorLook;
    var up0 = inst.update; inst.update = function (t, dt, u, env) { up0(t, dt, u, env); worldStep(t, dt, env); };
    var dp0 = inst.dispose; inst.dispose = function () { dispose(); dp0(); };
    return inst;
  }

  // village: 4 house plots + a pile of planks
  function buildVillage(k) {
    k.deco([8, 0.04, 4], [0, 0.03, 32], 0xb89a6a, { kind: 'flat', tex: 'planks' });
    for (var i = 0; i < 6; i++) S.k.prop('plank', -2.5 + i, 0, 33 + (i % 2) * 0.4, { yaw: 1.57, color: 0xd8b880 });
    S.k.prop('crate', 3, 0, 31); S.k.prop('crate', 3.2, 0, 32.2);
    k.sign(0, 2.6, 30, 'DÉPÔT DE BOIS', { w: 3.4, floor: 0, bg: '#c8231e' });
    [-27, -11, 11, 27].forEach(function (px, i) {
      var pz = 42;
      k.deco([9, 0.05, 8], [px, 0.03, pz], 0x9a8a70, { kind: 'flat', tex: 'gravel' });
      S.houses.push({ x: px, z: pz, i: i, lvl: 0, objs: [], pieces: shackPieces(px, pz, i), n: 0, done: false, owners: [], spot: { x: px, z: pz - 5.2 }, prog: 0 });
      var hh0 = S.houses[S.houses.length - 1]; S.prebuild = true; while (!hh0.done) addPiece(hh0); S.prebuild = false;
    });
  }
  // a shack of salvaged planks and rusty sheet metal: where every city starts
  function shackPieces(px, pz, i) {
    var P = [], W = 6, D = 5, Hh = 2.2, y = 0.2 + Hh / 2, pl = [0x8a6a4a, 0x7a5a3a, 0x9a7a52, 0x6a5038][i % 4], pl2 = [0x6a5038, 0x8a6a4a, 0x7a5a3a, 0x9a7a52][i % 4], tin = 0x8a7a6a;
    P.push({ s: [W, 0.2, D], p: [px, 0.1, pz], c: 0x6a5a48, tex: 'planks' });
    P.push({ s: [W, Hh, 0.2], p: [px, y, pz + D / 2 - 0.1], c: pl, tex: 'planks' });
    P.push({ s: [0.2, Hh, D], p: [px - W / 2 + 0.1, y, pz], c: i % 2 ? tin : pl2, tex: i % 2 ? 'corrugated' : 'planks' });
    P.push({ s: [0.2, Hh, D], p: [px + W / 2 - 0.1, y, pz], c: pl2, tex: 'planks' });
    P.push({ s: [2.0, Hh, 0.2], p: [px - 2.0, y, pz - D / 2 + 0.1], c: pl, tex: 'planks' });
    P.push({ s: [2.0, Hh, 0.2], p: [px + 2.0, y, pz - D / 2 + 0.1], c: i % 2 ? pl2 : tin, tex: i % 2 ? 'planks' : 'corrugated' });
    P.push({ s: [W + 0.8, 0.12, D + 1.2], p: [px, 2.55, pz], c: 0x9a6a4a, tex: 'corrugated', rx: 0.12 });
    P.push({ s: [0.9, 0.9, 0.9], p: [px + 2.2, 0.45 + 0.2, pz - D / 2 - 0.8], c: 0x8a6a3a, tex: 'planks' });
    P.push({ s: [1.4, 0.06, 1.0], p: [px - 1.2, 1.4, pz - D / 2 - 0.05], c: 0x5a7a8a, tex: null, nob: true });
    return P;
  }
  function brickPieces(px, pz, i) {
    var P = [], W = 7, D = 6, Hh = 1.4, wc = [0xf2c6a0, 0xa0d8f2, 0xc6f2a0, 0xf2a0d8][i % 4], roofC = [0xc8231e, 0x2a4a9a, 0x3a7a2a, 0x8a2a9a][i % 4];
    P.push({ s: [W, 0.3, D], p: [px, 0.15, pz], c: 0x8a867c, tex: 'concrete' });
    for (var lv = 0; lv < 2; lv++) {
      var y = 0.3 + Hh / 2 + lv * Hh;
      P.push({ s: [W, Hh, 0.3], p: [px, y, pz + D / 2 - 0.15], c: wc, tex: 'brick' });
      P.push({ s: [0.3, Hh, D], p: [px - W / 2 + 0.15, y, pz], c: wc, tex: 'brick' });
      P.push({ s: [0.3, Hh, D], p: [px + W / 2 - 0.15, y, pz], c: wc, tex: 'brick' });
      P.push({ s: [2.5, Hh, 0.3], p: [px - 2.25, y, pz - D / 2 + 0.15], c: wc, tex: 'brick' });
      P.push({ s: [2.5, Hh, 0.3], p: [px + 2.25, y, pz - D / 2 + 0.15], c: wc, tex: 'brick' });
    }
    P.push({ s: [2.0, 0.6, 0.3], p: [px, 0.3 + Hh * 2 - 0.3, pz - D / 2 + 0.15], c: wc, tex: 'brick' });
    P.push({ s: [W + 0.6, 0.3, D / 2 + 0.9], p: [px, 3.6, pz - D / 4 - 0.2], c: roofC, tex: 'corrugated', rx: -0.45 });
    P.push({ s: [W + 0.6, 0.3, D / 2 + 0.9], p: [px, 3.6, pz + D / 4 + 0.2], c: roofC, tex: 'corrugated', rx: 0.45 });
    P.push({ s: [0.6, 1.4, 0.6], p: [px + 2, 4.2, pz + 1], c: 0x8a4a3a, tex: 'brick' });
    return P;
  }
  // renovation: once the city can afford it, a shack is torn down and rebuilt in brick, piece by piece
  function renoStep(list, dt, t) {
    var CY = S.city; if (!CY || CY.wave) return;
    if (!S.streets && CY.dist && CY.dist.list.some(function (x) { return x.done; })) { S.streets = true; news('la ville pose ses premiers trottoirs et lampadaires');
      [-1, 1].forEach(function (sd) { box(2.2, 0.08, 120, 0xc8c4bc, sd * 56, 0.04, 0, { tex: 'concrete', nocam: true }); for (var lz = -55; lz <= 55; lz += 14) { box(0.15, 4, 0.15, 0x2a2a2a, sd * 55.2, 2, lz); box(0.6, 0.25, 0.6, 0xfff2a0, sd * 55.2, 4.05, lz, { em: 0xaa9a40 }); } });
      [-42, -30, -18, 18, 30, 42].forEach(function (x) { [-21, -35].forEach(function (z) { box(0.16, 3.2, 0.16, 0x2a2a2a, x, 1.6, z + 1.9); box(0.5, 0.2, 0.5, 0xfff2c0, x, 3.3, z + 1.9, { em: 0x665a30 }); }); }); }
    if (!CY.reno) { var h0 = S.houses.filter(function (h) { return !h.lvl; })[0];
      if (h0 && t > (CY.renoT || S.now + 60) && CY.treasury >= 30 && CY.res && CY.res.mat >= 25) { CY.renoT = t + 40; CY.treasury -= 30; CY.res.mat -= 25;
        h0.objs.forEach(function (o) { if (o.isMesh) { if (o.parent) o.parent.remove(o); } else { S.world.removeBody(o); var bi = S.k.bodies.indexOf(o); if (bi >= 0) S.k.bodies.splice(bi, 1); } });
        h0.objs = []; h0.pieces = brickPieces(h0.x, h0.z, h0.i); h0.n = 0; h0.done = false; h0.lvl = 1; CY.reno = { h: h0, t: 0 };
        for (var d = 0; d < 8; d++) if (H().pop) H().pop({ x: h0.x + (Math.random() - 0.5) * 5, y: 1 + Math.random(), z: h0.z + (Math.random() - 0.5) * 4 }, 0x8a6a4a);
        news('la cabane ' + (h0.i + 1) + ' est démolie : une vraie maison en briques va la remplacer'); }
      else if (!CY.renoT) CY.renoT = S.now + 60;
      return; }
    var bld = list.filter(function (o) { return o.L.act === 'chantier' || (o.L.job && o.L.job.k === 'constructeur'); }).length;
    CY.reno.t += dt; if (CY.reno.t > 1.3 / Math.max(0.5, yieldK()) / (bld ? 1 : 0.6)) { CY.reno.t = 0; addPiece(CY.reno.h);
      if (CY.reno.h.done) { if (H().center) H().center('MAISON EN BRIQUES ' + (CY.reno.h.i + 1) + ' TERMINÉE'); vibe(5, 'maison rénovée'); CY.reno.h.owners.forEach(function (o) { if (!o.L.dead) { o.L.mood = Math.min(1, (o.L.mood || 0) + 0.5); bubble(o, 'Enfin une vraie maison !', 3); } }); CY.reno = null; } }
  }
  function addPiece(h) {
    var p = h.pieces[h.n++]; if (!p) return;
    var m = box(p.s[0], p.s[1], p.s[2], p.c, p.p[0], p.p[1], p.p[2], { tex: p.tex }); h.objs = h.objs || []; h.objs.push(m);
    if (p.rx) m.rotation.x = p.rx;
    if (!S.prebuild) { m.scale.y = 0.01; S.grow = S.grow || []; S.grow.push({ m: m, h: p.s[1], t: 0 }); }
    if (!p.nob) { var b = staticBox(p.s[0], p.s[1], p.s[2], p.p[0], p.p[1], p.p[2], 0); if (p.rx) b.quaternion.setFromEuler(p.rx, 0, 0, 'XYZ'); h.objs.push(b); }
    if (h.n >= h.pieces.length) h.done = true;
    if (!S.prebuild && H().pop) H().pop({ x: p.p[0], y: p.p[1] + 0.6, z: p.p[2] }, 0xffd23f);
  }

  // the camp: a fire with log seats (meals), tents, a scrap lean-to. No canteen, no ring: a poor start
  function buildCamp(k) {
    var fx = -19, fz = 30; S.spots.eat = [];
    k.solid([1.4, 0.25, 1.4], [fx, 0.12, fz], 0x4a4a48, { tex: 'concrete' });
    [0, 1, 2].forEach(function (j) { var lg = box(0.18, 0.18, 1.1, 0x5a3a1a, fx, 0.35, fz, { nocam: true }); lg.rotation.y = j * 1.05; });
    S.fire = [box(0.5, 0.6, 0.5, 0xff8a1a, fx, 0.6, fz, { em: 0xff5a00, nocam: true, shadow: false }), box(0.3, 0.5, 0.3, 0xffd23f, fx, 0.75, fz, { em: 0xffaa00, nocam: true, shadow: false })];
    for (var i = 0; i < 6; i++) { var a = i / 6 * TAU, sx = fx + Math.sin(a) * 2.6, sz = fz + Math.cos(a) * 2.6, lg2 = box(1.3, 0.35, 0.4, 0x6a4a2a, sx, 0.18, sz, { tex: 'planks' }); lg2.rotation.y = a + Math.PI / 2;
      S.spots.eat.push({ x: fx + Math.sin(a) * 3.3, z: fz + Math.cos(a) * 3.3, yaw: a + Math.PI, who: null }); }
    [[-34, 31, 0x8a7a5a], [-31, 22, 0x6a7a5a], [33, 31, 0x7a6a5a], [-6, 22, 0x8a6a4a]].forEach(function (q) {
      [-1, 1].forEach(function (sd) { var tp = box(2.6, 0.06, 2.4, q[2], q[0] + sd * 0.62, 0.9, q[1], {}); tp.rotation.z = sd * 0.95; });
      box(0.08, 1.8, 0.08, 0x4a3a2a, q[0], 0.9, q[1] - 1.2); box(0.08, 1.8, 0.08, 0x4a3a2a, q[0], 0.9, q[1] + 1.2); });
    k.solid([3.2, 0.12, 2.2], [16, 1.9, 34], 0x8a8478, { tex: 'corrugated' }); [[-1.5, -1], [1.5, -1], [-1.5, 1], [1.5, 1]].forEach(function (c) { k.solid([0.12, 1.9, 0.12], [16 + c[0], 0.95, 34 + c[1]], 0x5a4a3a); });
    S.k.prop('crate', 15.4, 0, 34.4); S.k.prop('crate', 16.6, 0, 33.6);
    S.spots.tv = []; S.spots.dance = []; S.ring = null;
  }

  // physics playground, south of the spawn (z < -8)
  function buildPlayground(k) {
    var C = S.C, T = S.T;
    k.sign(0, 3.2, -7, 'ZONE DE TEST PHYSIQUE', { w: 4, floor: 0, bg: '#ff2bd6' });
    // dominos: a long S line
    for (var i = 0; i < 22; i++) { var z = -12 - i * 0.75, x = -16 + Math.sin(i * 0.28) * 2.4; S.k.prop('plank', x, 0, z, { color: i % 2 ? 0xff2bd6 : 0xffd23f, yaw: Math.cos(i * 0.28) * 0.28 * 0.6 }); }
    S.stations.push({ x: -16, z: -10.6, yaw: Math.PI, name: 'dominos' });
    k.sign(-16, 2.4, -9.5, 'DOMINOS', { w: 2.2, floor: 0, bg: '#15171a' });
    // bowling lane
    k.solid([3, 0.12, 18], [-26, 0.06, -20], 0xe0c08a, { tex: 'planks' });
    k.propSet('pins', -26, 0.12, -27, Math.PI);
    S.k.prop('ball', -25.4, 0.12, -12.2, { s: 1.4, color: 0x2a2a3a }); S.k.prop('ball', -26.6, 0.12, -12.2, { s: 1.4, color: 0xc8231e });
    S.stations.push({ x: -26, z: -11.2, yaw: Math.PI, name: 'bowling' });
    k.sign(-26, 2.4, -10, 'BOWLING', { w: 2.2, floor: 0, bg: '#15171a' });
    // crate pyramid
    for (var r = 0; r < 4; r++) for (var c = 0; c < 4 - r; c++) S.k.prop('crate', -6 + (c - (3 - r) / 2) * 0.94, r * 0.92, -16, {});
    S.stations.push({ x: -6, z: -13.5, yaw: Math.PI, name: 'caisses' });
    // trampolines
    [6, 9.5, 13].forEach(function (x, j) { k.solid([2.6, 0.3, 2.6], [x, 0.15, -16], [0xff2bd6, 0x3fe0ff, 0xffd23f][j], { mat: 'bouncy', tex: 'stripes' }); k.boostPad(x, -16, 0.3, 2.4, 2.4, 0, { vy: 15 + j * 2, color: 0xff2bd6 }); S.stations.push({ x: x, z: -16, yaw: Math.PI, name: 'trampo', jump: true }); });
    k.sign(9.5, 3.4, -13.4, 'TRAMPOLINES', { w: 2.6, floor: 0, bg: '#15171a' });
    // catapult into the ball pit
    k.launcher(22, -12, 0, 12, 13, { dirX: 0, dirZ: -1, skin: 'cannon' });
    S.stations.push({ x: 22, z: -10, yaw: Math.PI, name: 'catapulte', walk: { x: 22, z: -12.5 } });
    var px = 22, pz = -30;
    [[0, -5, 10.6, 0.4], [0, 5, 10.6, 0.4], [-5.1, 0, 0.4, 10], [5.1, 0, 0.4, 10]].forEach(function (w) { k.solid([w[2], 0.8, w[3]], [px + w[0], 0.4, pz + w[1]], 0x3fe0ff); });
    for (var bi = 0; bi < 36; bi++) S.k.prop('beach', px - 4 + (bi % 6) * 1.5, 0.2 + ((bi / 6) | 0) * 0.3, pz - 4 + ((bi / 6) | 0) * 1.5, { color: [0xff2bd6, 0x3fe0ff, 0xffd23f, 0x7dff6a][bi % 4] });
    k.sign(px, 2.4, pz + 6, 'PISCINE A BOULES', { w: 2.8, floor: 0, bg: '#15171a' });
    // diving tower: stairs up to 6 m next to the pit
    for (var st = 0; st < 12; st++) k.solid([2, 0.5 * (st + 1), 0.8], [14, 0.25 * (st + 1), -22 - st * 0.8], 0x8a867c, { tex: 'concrete' });
    k.solid([3, 0.4, 3], [14.5, 5.8, -32.5], 0xc8231e, { tex: 'metal' }); k.solid([3, 0.2, 0.8], [16.4, 5.9, -32.5], 0xffd23f);
    S.stations.push({ x: 14, z: -20.6, yaw: Math.PI, name: 'plongeoir', walk: { x: 14, z: -31 } });
    // wall-jump chimney
    k.solid([0.6, 8, 4], [-8, 4, -30], 0xb8b6ae, { tex: 'concrete' }); k.solid([0.6, 8, 4], [-5, 4, -30], 0xb8b6ae, { tex: 'concrete' });
    k.solid([3.6, 0.4, 4], [-6.5, 8.2, -30], 0xffd23f); k.ladder(-9.5, -30, 0, 8.4, -Math.PI / 2, 0.9);
    k.sign(-6.5, 2.6, -27.5, 'WALL JUMP', { w: 2.2, post: false, bg: '#15171a' });
    S.stations.push({ x: -6.5, z: -30, yaw: 0, name: 'walljump', jump: true });
    // seesaw (real hinge)
    var sx = 4, sz = -30, base = new C.Body({ mass: 0 }); base.addShape(new C.Box(new C.Vec3(0.3, 0.5, 0.6))); base.position.set(sx, 0.5, sz); base.collisionFilterGroup = 1; base.collisionFilterMask = -1; S.world.addBody(base); k.bodies.push(base);
    box(0.6, 1, 1.2, 0x2a2a3a, sx, 0.5, sz);
    var pl = new C.Body({ mass: 8, angularDamping: 0.3 }); pl.addShape(new C.Box(new C.Vec3(3.5, 0.12, 0.8))); pl.position.set(sx, 1.15, sz); pl.collisionFilterGroup = 1; pl.collisionFilterMask = -1; S.world.addBody(pl); k.bodies.push(pl);
    var plm = box(7, 0.24, 1.6, 0xff6a13, sx, 1.15, sz, { tex: 'stripes' }); S.k.ctx.dynamic.push({ body: pl, mesh: plm });
    var hc = new C.HingeConstraint(base, pl, { pivotA: new C.Vec3(0, 0.65, 0), axisA: new C.Vec3(0, 0, 1), pivotB: new C.Vec3(0, 0, 0), axisB: new C.Vec3(0, 0, 1) });
    S.world.addConstraint(hc); S.cons.push(hc);
    S.k.prop('crate', sx + 3, 1.4, sz, { s: 0.8 });
    S.stations.push({ x: sx - 3, z: sz - 1.6, yaw: 0, name: 'bascule' });
    k.sign(sx, 2.6, sz + 2.4, 'BASCULE', { w: 2, floor: 0, bg: '#15171a' });
    // wrecking ball on a gantry
    var wx = -16, wz = -42;
    k.solid([0.5, 11, 0.5], [wx - 5, 5.5, wz], 0xd8a820, { tex: 'metal' }); k.solid([0.5, 11, 0.5], [wx + 5, 5.5, wz], 0xd8a820, { tex: 'metal' }); box(10.5, 0.5, 0.5, 0xd8a820, wx, 11, wz, { tex: 'metal' });
    var anc = new C.Body({ mass: 0 }); anc.position.set(wx, 10.8, wz); S.world.addBody(anc); k.bodies.push(anc);
    var ball = new C.Body({ mass: 40, linearDamping: 0.01, angularDamping: 0.3 }); ball.addShape(new C.Sphere(0.9)); ball.position.set(wx + 5, 6.3, wz); ball.collisionFilterGroup = 1; ball.collisionFilterMask = -1; S.world.addBody(ball); k.bodies.push(ball);
    var bm = mesh(new T.SphereGeometry(0.9, 16, 12), 0x2a2a30, { tex: 'metal' }); S.k.ctx.dynamic.push({ body: ball, mesh: bm });
    var pc = new C.PointToPointConstraint(anc, new C.Vec3(0, 0, 0), ball, new C.Vec3(0, 6.4, 0)); S.world.addConstraint(pc); S.cons.push(pc);
    var chain = box(0.12, 1, 0.12, 0x444448, wx, 8, wz, { shadow: false, nocam: true });
    S.wb = { ball: ball, anc: anc, chain: chain, x: wx, z: wz };
    k.sign(wx, 2.6, wz + 4, 'BOULE DE DEMOLITION', { w: 3, floor: 0, bg: '#c8231e' });
    S.stations.push({ x: wx, z: wz + 5, yaw: Math.PI, name: 'boule' });
    // ice rink with tires and barrels
    k.solid([12, 0.16, 12], [-34, 0.08, -34], 0xcfefff, { mat: 'ice' });
    k.propSet('tires', -36, 0.16, -34, 0); k.propSet('tires', -31, 0.16, -37, 0); k.propSet('barrels', -33, 0.16, -30, 0);
    k.sign(-34, 2.4, -27.4, 'PATINOIRE', { w: 2.2, floor: 0, bg: '#2a4a9a' });
    S.stations.push({ x: -34, z: -29, yaw: Math.PI, name: 'patinoire', walk: { x: -34, z: -35 } });
    // ramp jump over a pile of crates
    k.ramp(36, -14, 0, -24, 3, 4, 0xff6a13, { tex: 'stripes' }); k.solid([4, 3, 1], [36, 1.5, -24.5], 0xff6a13);
    k.propSet('wall', 36, 0, -30, 0); k.propSet('stack', 36, 0, -34, 0);
    k.ramp(36, -42, 3, -48, 0, 4, 0xff6a13, { tex: 'stripes' }); k.solid([4, 3, 2], [36, 1.5, -41], 0xff6a13);
    k.sign(36, 2.2, -12.6, 'TREMPLIN', { w: 2.2, floor: 0, bg: '#15171a' });
    S.stations.push({ x: 36, z: -11, yaw: Math.PI, name: 'tremplin', walk: { x: 36, z: -26 } });
    // cones slalom + barrels near the spawn
    k.propSet('cones', 0, 0, -6, 0); k.propSet('barrels', -40, 0, 8, 0); k.propSet('stack', 40, 0, 14, 0);
  }

  // cars driving the loop road (kinematic bodies, they shove anyone on the road)
  function buildCars(k) {
    var C = S.C, T = S.T, pts = [[-50, -58], [50, -58], [50, 62], [-50, 62]], segs = [], tot = 0;
    for (var i = 0; i < 4; i++) { var a = pts[i], b = pts[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push({ a: a, b: b, l: l, s0: tot }); tot += l; }
    S.loop = { segs: segs, len: tot };
    // bus stop / parking spots: on the -x side road, and +x side
    [{ s: segs[3].s0 + 30, col: 0xc8231e }, { s: segs[1].s0 + 40, col: 0x2a7ac8 }, { s: segs[0].s0 + 70, col: 0xffd23f }].forEach(function (cfg, i) {
      var mc = makeCar(T, cfg.col, i), g = mc.g, drv = mc.drv; k.root0.add(g);
      var body = new C.Body({ mass: 0, type: C.Body.KINEMATIC }); body.addShape(new C.Box(new C.Vec3(1, 0.55, 1.8)), new C.Vec3(0, 0.7, 0)); body.collisionFilterGroup = 1; body.collisionFilterMask = -1; S.world.addBody(body); k.bodies.push(body);
      var car = { g: g, body: body, drv: drv, wheels: mc.wheels, s: cfg.s, stop: cfg.s, speed: 0, driver: null, lap: 0 };
      var p = loopAt(car.s); g.position.set(p.x, 0, p.z); g.rotation.y = p.yaw; body.position.set(p.x, 0, p.z);
      S.cars.push(car);
    });
  }
  // a nice little car: painted body with curves, glass cabin, chrome, lights, rims; three styles (coupé, hatch, pickup)
  function makeCar(T, col, style) {
    var g = new T.Group(), k = S.k;
    var paint = new T.MeshPhongMaterial({ color: col, shininess: 90, specular: 0x666666 });
    var dark = new T.MeshPhongMaterial({ color: 0x15171a, shininess: 20 });
    var chrome = new T.MeshPhongMaterial({ color: 0xdde2e8, shininess: 120, specular: 0xffffff });
    var glass = new T.MeshPhongMaterial({ color: 0x1a2a3a, shininess: 140, specular: 0xaaccff, transparent: true, opacity: 0.72 });
    var head = new T.MeshBasicMaterial({ color: 0xfff6d8 }), tail = new T.MeshBasicMaterial({ color: 0xff2a2a }), orange = new T.MeshBasicMaterial({ color: 0xffa020 });
    function bx(w, h, d, m, x, y, z, rx) { var o = new T.Mesh(k.unitBox, m); o.scale.set(w, h, d); o.position.set(x, y, z); if (rx) o.rotation.x = rx; o.castShadow = true; o.receiveShadow = true; g.add(o); return o; }
    // lower body: rounded with a cylinder nose/tail
    bx(1.9, 0.5, 3.7, paint, 0, 0.72, 0);
    [1.85, -1.85].forEach(function (z) { var cy = new T.Mesh(new T.CylinderGeometry(0.25, 0.25, 1.9, 14), paint); cy.rotation.z = Math.PI / 2; cy.position.set(0, 0.72, z); cy.castShadow = true; g.add(cy); });
    bx(1.95, 0.12, 3.9, dark, 0, 0.44, 0); // skirt
    var pick = style === 2, hatch = style === 1;
    // hood + cabin
    var cz = pick ? 0.55 : hatch ? -0.25 : -0.15, cl = pick ? 1.5 : hatch ? 2.1 : 1.7;
    bx(1.6, 0.08, cl - 0.2, paint, 0, 1.6, cz); // roof
    bx(1.66, 0.62, cl, glass, 0, 1.3, cz); // glass box
    [-0.82, 0.82].forEach(function (x) { bx(0.06, 0.62, 0.1, paint, x, 1.3, cz - cl / 2 + 0.05); bx(0.06, 0.62, 0.1, paint, x, 1.3, cz + cl / 2 - 0.05); bx(0.06, 0.62, 0.08, paint, x, 1.3, cz); });
    bx(1.5, 0.5, 0.06, glass, 0, 1.28, cz + cl / 2 + 0.12, -0.55); // windscreen
    if (!hatch) bx(1.5, 0.45, 0.06, glass, 0, 1.28, cz - cl / 2 - 0.1, 0.6);
    if (pick) { bx(1.8, 0.35, 1.5, dark, 0, 1.1, -1.15); [-0.9, 0.9].forEach(function (x) { bx(0.08, 0.4, 1.6, paint, x, 1.15, -1.15); }); bx(1.8, 0.4, 0.08, paint, 0, 1.15, -1.95); }
    if (style === 0) { bx(1.7, 0.06, 0.35, dark, 0, 1.35, -1.85); [-0.7, 0.7].forEach(function (x) { bx(0.06, 0.3, 0.12, dark, x, 1.18, -1.8); }); } // spoiler
    bx(0.3, 0.32, 3.8, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }), 0, 0.98, 0).scale.set(0.28, 0.02, 3.6); // racing stripe
    // bumpers, grille, lights, mirrors, plate
    bx(2.0, 0.18, 0.18, chrome, 0, 0.55, 2.08); bx(2.0, 0.18, 0.18, chrome, 0, 0.55, -2.08);
    bx(0.9, 0.18, 0.04, dark, 0, 0.78, 2.11);
    [-0.65, 0.65].forEach(function (x) { bx(0.38, 0.16, 0.05, head, x, 0.82, 2.1); bx(0.36, 0.14, 0.05, tail, x, 0.82, -2.1); bx(0.12, 0.08, 0.05, orange, x * 1.35, 0.82, 2.09); });
    [-1, 1].forEach(function (s) { bx(0.2, 0.12, 0.08, paint, s * 1.02, 1.12, cz + cl / 2 - 0.1); });
    bx(0.5, 0.14, 0.03, new T.MeshBasicMaterial({ color: 0xf2f2ea }), 0, 0.6, -2.18);
    // wheels: tyre + rim + hub
    var tyre = new T.CylinderGeometry(0.42, 0.42, 0.32, 18); tyre.rotateZ(Math.PI / 2);
    var rim = new T.CylinderGeometry(0.27, 0.27, 0.34, 10); rim.rotateZ(Math.PI / 2);
    var wheels = [];
    [[-0.92, 1.25], [0.92, 1.25], [-0.92, -1.25], [0.92, -1.25]].forEach(function (w) {
      var wg = new T.Group(); wg.position.set(w[0], 0.42, w[1]); g.add(wg);
      var spin = new T.Group(); wg.add(spin);
      var ty = new T.Mesh(tyre, dark); ty.castShadow = true; spin.add(ty);
      var rm = new T.Mesh(rim, chrome); spin.add(rm);
      var sp = new T.Mesh(k.unitBox, dark); sp.scale.set(0.36, 0.5, 0.08); spin.add(sp); var sp2 = sp.clone(); sp2.rotation.x = Math.PI / 2; spin.add(sp2);
      wheels.push({ g: wg, spin: spin, front: w[1] > 0 });
      bx(0.12, 0.2, 1.0, paint, w[0] * 1.06, 0.92, w[1]); // wheel arch
    });
    // driver: a little head + torso behind the glass
    var drv = new T.Group(); drv.position.set(-0.35, 1.05, cz + 0.1); g.add(drv);
    var dm = new T.MeshLambertMaterial({ color: 0xffffff });
    var tor = new T.Mesh(k.unitBox, dm); tor.scale.set(0.5, 0.45, 0.32); tor.position.y = 0.1; drv.add(tor);
    var hd = new T.Mesh(k.unitBox, new T.MeshLambertMaterial({ color: 0xf0c8a0 })); hd.scale.set(0.34, 0.34, 0.34); hd.position.y = 0.52; drv.add(hd);
    drv.visible = false; drv.material = dm; // tinting via drv.material
    Object.defineProperty(drv, 'material', { get: function () { return dm; }, set: function (m) { if (m && m.color) dm.color.copy(m.color); } });
    return { g: g, drv: drv, wheels: wheels };
  }
  function spinWheels(c, dt, steer) {
    if (!c.wheels) return;
    c.wheels.forEach(function (w) { w.spin.rotation.x += c.speed * dt / 0.42; if (w.front) w.g.rotation.y += ((steer || 0) * 0.45 - w.g.rotation.y) * Math.min(1, dt * 8); });
  }
  function loopAt(s) {
    var L = S.loop; s = ((s % L.len) + L.len) % L.len;
    for (var i = 0; i < L.segs.length; i++) { var g = L.segs[i]; if (s <= g.s0 + g.l) { var u = (s - g.s0) / g.l, dx = g.b[0] - g.a[0], dz = g.b[1] - g.a[1]; return { x: g.a[0] + dx * u, z: g.a[1] + dz * u, yaw: Math.atan2(dx, dz), dx: dx / g.l, dz: dz / g.l }; } }
    return { x: 0, z: 0, yaw: 0, dx: 0, dz: 1 };
  }

  // ---------------- per-frame world animation (screens, cars, wrecking ball, houses growing) ----------------
  function worldStep(t, dt, env) {
    if (!S) return;
    S.t = t;
    // pong on the TV
    var P = S.pong, g = S.screen && S.screen.g;
    if (g && ((t * 15) | 0) !== S.scrF) {
      S.scrF = (t * 15) | 0; var h = 1 / 15;
      P.bx += P.vx * h; P.by += P.vy * h;
      if (P.by < 6 || P.by > 138) P.vy *= -1;
      P.l += (P.by - P.l) * 0.18; P.r += (P.by - P.r) * 0.14;
      if (P.bx < 18) { if (Math.abs(P.by - P.l) < 22) P.vx = Math.abs(P.vx) * 1.03; else { P.sr++; P.bx = 128; P.vx = 90; } }
      if (P.bx > 238) { if (Math.abs(P.by - P.r) < 22) P.vx = -Math.abs(P.vx) * 1.03; else { P.sl++; P.bx = 128; P.vx = -90; } }
      if (Math.abs(P.vx) > 260) P.vx = P.vx > 0 ? 120 : -120;
      g.fillStyle = '#101820'; g.fillRect(0, 0, 256, 144);
      g.fillStyle = '#3fe0ff'; g.fillRect(8, P.l - 18, 6, 36); g.fillStyle = '#ff2bd6'; g.fillRect(242, P.r - 18, 6, 36);
      g.fillStyle = '#ffd23f'; g.fillRect(P.bx - 4, P.by - 4, 8, 8);
      g.fillStyle = 'rgba(255,255,255,0.4)'; for (var y = 0; y < 144; y += 12) g.fillRect(127, y, 2, 6);
      g.fillStyle = '#ffffff'; g.font = 'bold 22px monospace'; g.textAlign = 'center'; g.fillText(P.sl + '   ' + P.sr, 128, 24);
      S.screen.tx.needsUpdate = true;
    }
    // dance floor tiles
    var fg = S.floor && S.floor.g, beat = (t * 2) | 0;
    if (fg && beat !== S.flB) {
      S.flB = beat; var cols = ['#ff2bd6', '#3fe0ff', '#ffd23f', '#7dff6a', '#8a5cff', '#ff6a13', '#15171a'];
      for (var i = 0; i < 6; i++) for (var j = 0; j < 6; j++) { fg.fillStyle = cols[(i * 3 + j * 5 + beat * 7 + ((i + j + beat) % 2) * 3) % cols.length]; fg.fillRect(i * 21.3, j * 21.3, 21.3, 21.3); }
      fg.strokeStyle = '#15171a'; fg.lineWidth = 2; for (var q = 0; q <= 6; q++) { fg.beginPath(); fg.moveTo(q * 21.3, 0); fg.lineTo(q * 21.3, 128); fg.stroke(); fg.beginPath(); fg.moveTo(0, q * 21.3); fg.lineTo(128, q * 21.3); fg.stroke(); }
      S.floor.tx.needsUpdate = true;
    }
    if (S.disco) S.disco.rotation.y = t * 1.5;
    // growing house pieces
    if (S.grow) S.grow = S.grow.filter(function (o) { o.t += dt; var u = Math.min(1, o.t / 0.45); o.m.scale.y = o.h * (u < 1 ? 1 - Math.pow(1 - u, 3) : 1); return u < 1; });
    // wrecking ball: chain + keep it swinging
    var W = S.wb;
    if (W) {
      var bp = W.ball.position, ap = W.anc.position, mx = (bp.x + ap.x) / 2, my = (bp.y + ap.y) / 2, mz = (bp.z + ap.z) / 2, dl = Math.hypot(bp.x - ap.x, bp.y - ap.y, bp.z - ap.z);
      W.chain.position.set(mx, my, mz); W.chain.scale.y = dl; W.chain.lookAt(bp.x, bp.y, bp.z); W.chain.rotateX(Math.PI / 2);
      var v = W.ball.velocity, sp = Math.hypot(v.x, v.z);
      if (sp < 5 && bp.y < ap.y - 6.2 && Math.abs(bp.x - ap.x) < 0.6) W.ball.velocity.x += (v.x >= 0 ? 1 : -1) * 2.5;
    }
    // cars
    S.cars.forEach(function (c) {
      if (c.free) { freeCar(c, dt); return; }
      var want = c.driver ? 10 : 0;
      c.speed += (want - c.speed) * Math.min(1, dt * 1.2);
      if (c.driver && c.s - c.stop > S.loop.len - 6) { want = 0; c.speed = Math.min(c.speed, Math.max(0.6, (S.loop.len - (c.s - c.stop)) * 1.2)); }
      var ds = c.speed * dt; c.s += ds;
      if (c.driver && c.s - c.stop >= S.loop.len) { c.s = c.stop; c.speed = 0; c.arrived = true; }
      var p = loopAt(c.s), yaw0 = c.g.rotation.y, dy = p.yaw - yaw0; while (dy > Math.PI) dy -= TAU; while (dy < -Math.PI) dy += TAU;
      var yaw = yaw0 + dy * Math.min(1, dt * 6);
      c.g.position.set(p.x, 0, p.z); c.g.rotation.y = yaw;
      spinWheels(c, dt, 0); c.body.position.set(p.x, 0, p.z); c.body.velocity.set(p.dx * c.speed, 0, p.dz * c.speed); c.body.quaternion.setFromEuler(0, yaw, 0, 'XYZ');
    });
    // props that fell off / flew away go home
    S.chk = (S.chk || 0) - dt;
    if (S.chk <= 0) { S.chk = 3; (S.k.props || []).forEach(function (pr) { var b = pr.body; if (b.position.y < -8 || !isFinite(b.position.y) || Math.abs(b.position.x) > 90 || Math.abs(b.position.z - 4) > 90) homeProp(pr); }); }
    // bubbles follow heads
    (S.bots || []).forEach(function (o) { if (!o.bub) return; var c = o.rig.chestPosition(); o.bub.sp.position.set(c.x, c.y + 1.45, c.z); o.bub.sp.visible = t < o.bub.until && !o.driving; });
  }
  // player driving: free car (W/S gas, A/D steer, Space brake)
  function freeCar(c, dt) {
    var I = c.pin || { f: 0, s: 0, b: false };
    if (c.driver === 'me') {
      var acc = I.f > 0 ? (c.speed < 0 ? 22 : 11) : I.f < 0 ? (c.speed > 0 ? -22 : -7) : -Math.sign(c.speed) * Math.min(Math.abs(c.speed), 4 * dt) / dt;
      if (I.b) acc = -Math.sign(c.speed) * Math.min(Math.abs(c.speed) / dt, 30);
      c.speed = Math.max(-8, Math.min(24, c.speed + acc * dt));
      c.fy += I.s * Math.min(1, Math.abs(c.speed) / 5) * (c.speed >= 0 ? 1 : -1) * 2.2 * dt;
    } else { c.speed *= Math.max(0, 1 - dt * 2); c.idle = (c.idle || 0) + dt; if (c.idle > 20) { c.free = false; c.idle = 0; c.speed = 0; c.s = c.stop; } }
    c.fx += Math.sin(c.fy) * c.speed * dt; c.fz += Math.cos(c.fy) * c.speed * dt;
    if (Math.abs(c.fx) > 82 || Math.abs(c.fz - 4) > 82) { c.fx = Math.max(-82, Math.min(82, c.fx)); c.fz = Math.max(-78, Math.min(86, c.fz)); c.speed *= -0.3; }
    c.g.position.set(c.fx, 0, c.fz); c.g.rotation.y = c.fy;
    c.body.position.set(c.fx, 0, c.fz); c.body.velocity.set(Math.sin(c.fy) * c.speed, 0, Math.cos(c.fy) * c.speed); c.body.quaternion.setFromEuler(0, c.fy, 0, 'XYZ');
    spinWheels(c, dt, I.s);
  }
  function nearCar(p) { var best = null, bd = 4.2; S.cars.forEach(function (c) { if (c.driver || c.claim) return; var d = Math.hypot(c.g.position.x - p.x, c.g.position.z - p.z); if (d < bd && Math.abs(c.speed) < 1.5) { bd = d; best = c; } }); return best; }
  // E: get in / out. Returns true when handled.
  function toggleDrive(rig, color) {
    if (!S) return false;
    var c = S.me;
    if (c) { // get out
      c.driver = null; c.pin = null; c.drv.visible = false; c.idle = 0; S.me = null;
      var sx = Math.cos(c.fy), sz = -Math.sin(c.fy);
      rig.respawn({ x: c.fx - sx * 2.4, y: 0.3, z: c.fz - sz * 2.4 }, c.fy); rig.setVisible(true);
      if (H().note) H().note('Tu sors de la voiture');
      return true;
    }
    c = nearCar(rig.position()); if (!c) return false;
    if (!c.free) { c.free = true; c.fx = c.g.position.x; c.fz = c.g.position.z; c.fy = c.g.rotation.y; }
    c.driver = 'me'; c.idle = 0; S.me = c; c.drv.material = S.k.kmat(color || 0xffffff); c.drv.visible = true;
    rig.setVisible(false); rig.respawn({ x: -45, y: -39, z: -45 }, 0);
    if (H().note) H().note('Z/W accélérer, S reculer, Q/D tourner, Espace frein, E sortir');
    return true;
  }
  function drive(inp) { if (S && S.me) S.me.pin = inp; }
  function driving() { return !!(S && S.me); }
  function carView() { var c = S && S.me; return c ? { x: c.fx, y: 1.2, z: c.fz, yaw: c.fy, speed: c.speed } : null; }
  function carNear(p) { return !!(S && !S.me && nearCar(p)); }
  function homeProp(pr) { var b = pr.body, h = pr.home; b.position.set(h.x, h.y, h.z); b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0); b.quaternion.setFromEuler(0, h.yaw || 0, 0, 'XYZ'); }

  // ---------------- life bots ----------------
  var ACTS = ['eat', 'tv', 'dance', 'talk', 'build', 'drive', 'test', 'fight'];
  // ---------------- power test rooms with training dummies ----------------
  function dummy(x, z) {
    var C = S.C, T = S.T, base = new C.Body({ mass: 0 }); base.position.set(x, 0.2, z); S.world.addBody(base);
    var b = new C.Body({ mass: 4, angularDamping: 0.4, linearDamping: 0.2 }); b.addShape(new C.Box(new C.Vec3(0.3, 0.85, 0.22))); b.position.set(x, 1.05, z); S.world.addBody(b);
    var con = new C.PointToPointConstraint(b, new C.Vec3(0, -0.85, 0), base, new C.Vec3(0, 0, 0)); S.world.addConstraint(con); S.cons.push(con);
    var g = new T.Group(), M = function (c) { return new T.MeshLambertMaterial({ color: c }); };
    var tor = new T.Mesh(new T.BoxGeometry(0.6, 1.1, 0.44), M(0xe8c890)); tor.position.y = 0.2; g.add(tor);
    var hd = new T.Mesh(new T.SphereGeometry(0.26, 12, 10), M(0xe8c890)); hd.position.y = 1.0; g.add(hd);
    var tg = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.03, 16), M(0xff3a3a)); tg.rotation.x = Math.PI / 2; tg.position.set(0, 0.35, 0.23); g.add(tg);
    var tg2 = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.04, 16), M(0xffffff)); tg2.rotation.x = Math.PI / 2; tg2.position.set(0, 0.35, 0.24); g.add(tg2);
    var pole = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.6, 8), M(0x555555)); pole.position.y = -0.6; g.add(pole);
    tor.castShadow = true; S.scene.add(g);
    var rec = { body: b, mesh: g, dummy: true }; S.k.props.push(rec); if (S.k.ctx.dynamic) S.k.ctx.dynamic.push(rec);
    S.dummies.push(rec); return rec;
  }
  function dummyStep(dt) { // spring back upright
    (S.dummies || []).forEach(function (d) { var b = d.body, up = b.quaternion.vmult(new S.C.Vec3(0, 1, 0)), w = b.angularVelocity;
      b.torque.x += (up.z * 60 - w.x * 6); b.torque.z += (-up.x * 60 - w.z * 6); b.torque.y -= w.y * 2; });
  }
  function slamDummies(room, k) { room.dummies.forEach(function (d) { var a = Math.random() * TAU; d.body.applyImpulse(new S.C.Vec3(Math.cos(a) * k, k * 0.5, Math.sin(a) * k), d.body.position); if (H().pop) H().pop({ x: d.body.position.x, y: 2, z: d.body.position.z }, 0xffd23f); }); }
  function buildTestRooms(k) {
    S.rooms = []; S.dummies = [];
    [-22, 0, 22].forEach(function (rx, i) { var rz = -49, W = 13, D = 10, col = [0x3ac8ff, 0xff4f6a, 0xffd23f][i];
      k.solid([W, 0.2, D], [rx, 0.1, rz], 0xe8e8e8, { tex: 'concrete' });
      k.solid([W, 1.4, 0.4], [rx, 0.7, rz - D / 2], col, { tex: 'concrete' });
      [-1, 1].forEach(function (s) { k.solid([0.4, 1.4, D], [rx + s * W / 2, 0.7, rz], col, { tex: 'concrete' }); });
      k.deco([W - 1, 0.03, 0.3], [rx, 0.22, rz + 1.5], 0xffd23f, { kind: 'flat' });
      k.sign(rx, 3.2, rz - D / 2, 'SALLE DE TEST ' + (i + 1), { w: 3.6, floor: 0, bg: '#15171a' });
      var room = { x: rx, z: rz, who: null, dummies: [] };
      for (var d = 0; d < 4; d++) room.dummies.push(dummy(rx - 4.5 + d * 3, rz - 2.2));
      S.rooms.push(room); });
    k.sign(0, 3.8, -40.5, 'SALLES DE TEST DES POUVOIRS', { w: 5, floor: 0, bg: '#ff2bd6' });
  }
  var POW = ['turbo', 'saut', 'muscle', 'bouclier', 'orbes', 'eclair', 'pluie', 'loup', 'oiseau', 'liane'], PNAME = { turbo: 'Turbo', saut: 'Super saut', muscle: 'Hyper musclé', bouclier: 'Bouclier', orbes: 'Boules', eclair: 'Foudre', pluie: 'Pluie', loup: 'Loup-garou', oiseau: 'Oiseau', liane: 'Liane' };
  function comboFor(a, b) { if (a === 'loup' || b === 'loup') return 'meute'; if (a === 'oiseau' || b === 'oiseau') return 'nuee'; if (a === 'liane' || b === 'liane') return 'jungle'; if ((a === 'muscle' && b === 'turbo') || (a === 'turbo' && b === 'muscle')) return 'comete'; return rnd(['lance', 'roche', 'vent', 'poing']); }

  // ---------------- mood ----------------
  function moodOf(o) { var L = o.L; return Math.max(-1, Math.min(1, (L.mood || 0) - L.anger * 1.2 - Math.max(0, L.hunger - 0.7))); }
  function moodTex(kind) {
    S.moodTex = S.moodTex || {}; if (S.moodTex[kind]) return S.moodTex[kind];
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), col = kind === 'h' ? '#5aff6a' : kind === 'a' ? '#ff3a3a' : '#ffd23f';
    g.fillStyle = col; g.beginPath(); g.arc(32, 32, 28, 0, TAU); g.fill(); g.lineWidth = 4; g.strokeStyle = '#111'; g.stroke();
    g.fillStyle = '#111'; g.fillRect(20, 22, 7, 9); g.fillRect(37, 22, 7, 9);
    g.beginPath(); if (kind === 'h') g.arc(32, 36, 13, 0.15 * Math.PI, 0.85 * Math.PI); else if (kind === 'a') { g.arc(32, 52, 12, 1.2 * Math.PI, 1.8 * Math.PI); g.moveTo(16, 16); g.lineTo(28, 22); g.moveTo(48, 16); g.lineTo(36, 22); } else { g.moveTo(20, 44); g.lineTo(44, 44); } g.stroke();
    var t = new S.T.CanvasTexture(c); S.moodTex[kind] = t; return t;
  }
  function moodBadge(o) {
    var m = moodOf(o), kind = o.L.anger > 0.6 || m < -0.35 ? 'a' : m > 0.3 ? 'h' : 'n';
    if (!o.mb) { o.mb = new S.T.Sprite(new S.T.SpriteMaterial({ map: moodTex(kind), depthTest: false, transparent: true })); o.mb.scale.set(0.45, 0.45, 1); o.mb.renderOrder = 5; S.scene.add(o.mb); o.mbK = kind; }
    if (o.mbK !== kind) { o.mb.material.map = moodTex(kind); o.mbK = kind; }
    var h = o.rig.headPosition ? o.rig.headPosition() : o.rig.chestPosition(); o.mb.position.set(h.x + 0.38, h.y + 0.55, h.z); o.mb.visible = !o.driving;
    return kind;
  }
  // ---------------- babies ----------------
  function makeBaby(a, b) {
    var T = S.T, g = new T.Group(), col = a.color || 0xffd8b0, M = function (c) { return new T.MeshLambertMaterial({ color: c }); };
    var bd = new T.Mesh(new T.BoxGeometry(0.3, 0.32, 0.22), M(b.color || 0x88ccff)); bd.position.y = 0.3; g.add(bd);
    var hd = new T.Mesh(new T.BoxGeometry(0.3, 0.3, 0.3), M(0xffd8b0)); hd.position.y = 0.62; g.add(hd);
    [-1, 1].forEach(function (s) { var l = new T.Mesh(new T.BoxGeometry(0.1, 0.16, 0.1), M(0xffd8b0)); l.position.set(s * 0.08, 0.08, 0); g.add(l); var e = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 0.02), M(0x111111)); e.position.set(s * 0.07, 0.66, 0.16); g.add(e); });
    var p = a.rig.position(); g.position.set(p.x, 0, p.z); S.scene.add(g);
    var baby = { g: g, mom: a, dad: b, ph: Math.random() * 6 }; S.babies.push(baby); a.L.baby = baby; b.L.baby = baby; return baby;
  }
  function babyStep(dt, t) {
    (S.babies || []).forEach(function (bb, i) { var par = (Math.floor(t / 20 + i) % 2 ? bb.dad : bb.mom), p = par.driving ? null : par.rig.position(); if (!p) return; var f = par.rig.forward(), tx = p.x - f.x * 1.2 + Math.sin(i) * 0.6, tz = p.z - f.z * 1.2 + Math.cos(i) * 0.6, g = bb.g;
      var dx = tx - g.position.x, dz = tz - g.position.z, d = Math.hypot(dx, dz); if (d > 0.3) { var k = Math.min(1, dt * 3); g.position.x += dx * k; g.position.z += dz * k; g.rotation.y = Math.atan2(dx, dz); }
      g.position.y = Math.max(0, p.y - 0.9) + Math.abs(Math.sin(t * 9 + bb.ph)) * (d > 0.3 ? 0.18 : 0.03); });
  }
  // ---------------- WAR ----------------
  function startWar(R, list, t) {
    var A = [], B = []; list.forEach(function (o) { var hi = S.houses.indexOf(o.L.home); (hi < 2 ? A : B).push(o); o.L.camp = hi < 2 ? 0 : 1; });
    S.war = { t0: t, dur: 45, camps: [A, B], next: t + 3, orbs: [], orbT: 0, cam: { focus: null, sw: 0, mode: 0, pos: null } };
    list.forEach(function (o) { if (o.driving) return; start(o, 'war', R, list); bubble(o, rnd(LINES.war), 2.5); });
    if (H().center) H().center('ÉMEUTE !'); if (H().sfx) { H().sfx('airhorn'); H().sfx('riser'); }
    if (H().cam) H().cam(warCam);
    spawnOrbs(14);
  }
  function spawnOrbs(n) {
    var T = S.T; for (var i = 0; i < n; i++) { var a = Math.random() * TAU, r = 4 + Math.random() * 18, x = Math.sin(a) * r, z = 10 + Math.cos(a) * r;
      var m = new T.Mesh(new T.IcosahedronGeometry(0.4, 0), new T.MeshBasicMaterial({ color: [0xff3a5a, 0xffd23f, 0x3ae0ff, 0x7dff6a, 0xb86aff][i % 5] })); m.position.set(x, 1, z); S.scene.add(m);
      S.war.orbs.push({ m: m, k: rnd(['turbo', 'muscle', 'loup', 'saut', 'bouclier', 'oiseau']) }); }
  }
  function endWar(R, list, t) {
    var W = S.war; S.war = null; S.warCd = t + 90;
    W.orbs.forEach(function (o) { S.scene.remove(o.m); o.m.geometry.dispose(); });
    list.forEach(function (o) { o.L.anger = 0; o.L.mood = 0.25; o.L.pow = null; if (o.L.act === 'war') end(o); if (Math.random() < 0.6) bubble(o, rnd(LINES.peace), 3); });
    W.camps[0].forEach(function (a) { W.camps[1].forEach(function (b) { aff(a, b, -0.1); }); });
    if (H().center) H().center('LA GUERRE EST FINIE'); if (H().cam) H().cam(null); if (H().sfx) H().sfx('finish');
  }
  function warCam(cam) {
    var W = S.war; if (!W) return false; var C = W.cam, now = performance.now() / 1000;
    var all = W.camps[0].concat(W.camps[1]).filter(function (o) { return !o.driving; }); if (!all.length) return false;
    if (!C.focus || now > C.sw) { C.focus = rnd(all.filter(function (o) { return o.L.pow; }).concat(all)); C.sw = now + 2.2 + Math.random() * 1.5; C.mode = (C.mode + 1 + ((Math.random() * 2) | 0)) % 4; C.t0 = now; C.cut = true; }
    var p = C.focus.rig.chestPosition(), f = C.focus.rig.forward(), u = now - C.t0, tx, ty, tz;
    if (C.mode === 0) { var a = u * 0.6; tx = p.x + Math.sin(a) * 4.5; tz = p.z + Math.cos(a) * 4.5; ty = p.y + 0.6; }
    else if (C.mode === 1) { tx = p.x - f.x * 3.5 + f.z * 1.2; tz = p.z - f.z * 3.5 - f.x * 1.2; ty = p.y + 1.4; }
    else if (C.mode === 2) { tx = p.x + 9 - u * 1.2; tz = p.z + 9; ty = p.y + 8 - u; }
    else { tx = p.x + f.x * 5 + f.z * 2; tz = p.z + f.z * 5 - f.x * 2; ty = p.y + 1.6; }
    if (C.cut || !C.pos) { C.pos = { x: tx, y: ty, z: tz }; C.cut = false; } else { var k = 0.12; C.pos.x += (tx - C.pos.x) * k; C.pos.y += (ty - C.pos.y) * k; C.pos.z += (tz - C.pos.z) * k; }
    cam.position.set(C.pos.x, Math.max(0.4, C.pos.y), C.pos.z); cam.lookAt(p.x, p.y + 0.2, p.z);
    return true;
  }
  function warStep(R, list, dt, t) {
    var W = S.war; if (!W) return;
    if (t > W.t0 + W.dur) { endWar(R, list, t); return; }
    W.orbs.forEach(function (ob) { ob.m.rotation.y += dt * 3; ob.m.position.y = 1 + Math.sin(t * 3 + ob.m.position.x) * 0.2; });
    if ((W.orbT += dt) > 7) { W.orbT = 0; spawnOrbs(5); }
    if (t > W.next) { // chaos: a random god power rips through the battlefield
      W.next = t + 3.5 + Math.random() * 3; var who = rnd(list.filter(function (o) { return !o.driving; })); if (who && H().godAs) { var a = Math.random() * TAU, cx = Math.sin(a) * 6, cz = 10 + Math.cos(a) * 6, pts = []; for (var i = 0; i < 12; i++) pts.push({ x: cx - Math.sin(a) * 30 + Math.sin(a) * i * 5, y: 2, z: cz - Math.cos(a) * 30 + Math.cos(a) * i * 5 }); H().godAs(who.id, rnd(['lance', 'roche', 'vent', 'meute', 'nuee', 'jungle', 'poing']), pts, { nowin: true }); } }
  }
  // ---------------- free creations, then the CITY (after 15 min): monument, civil code, festivals, bus ----------------
  var PLOTS = [[-32, 8], [-26, 30], [-42, 32], [-44, 12], [28, 32], [42, 34], [44, 12], [24, 8], [14, 56], [-14, 56]];
  var CREA = ['kiosque', 'tour', 'statue', 'fontaine', 'canard', 'arche', 'pyramide', 'potager', 'banc'];
  var CNAME = { kiosque: 'un kiosque', tour: 'une tour', statue: 'une statue de moi', fontaine: 'une fontaine', canard: 'un canard géant', arche: 'une arche', pyramide: 'une pyramide', potager: 'un potager', banc: 'un coin pique-nique' };
  var LAWS = [{ t: 'Interdit de se battre en ville', e: { fight: 0.3, dispute: 0.5 } }, { t: 'Service militaire : entraînement obligatoire', e: { gather: 1.3 } }, { t: 'Repas en commun obligatoire', e: { eat: 1.6 } },
    { t: 'Limitation de vitesse en ville', e: { drive: 0.6 } }, { t: 'Effort de reconstruction', e: { chantier: 1.6, monument: 1.4 } }, { t: 'Aide aux familles', e: { baby: 1.6 } },
    { t: 'Bus gratuit pour tous', e: { bus: 2.2 } }, { t: 'Médiation obligatoire des conflits', e: { dispute: 0.4, talk: 1.3 } }, { t: 'Rationnement de la nourriture', e: { eat: 0.6, gather: 1.4 } },
    { t: 'Couvre-feu après les attaques', e: { drive: 0.5, bus: 0.6 } }, { t: 'Solidarité entre voisins', e: { talk: 1.5, invite: 1.5 } }];
  function freePlot() { if (!S.plots) return null; var f = S.plots.filter(function (p) { return !p.who && !p.done; }); return f.length ? rnd(f) : null; }
  function placePiece(p) {
    if (!p) return; var m = box(p.s[0], p.s[1], p.s[2], p.c, p.p[0], p.p[1], p.p[2], { tex: p.tex, em: p.em });
    if (p.ry) m.rotation.y = p.ry; m.scale.y = 0.01; S.grow = S.grow || []; S.grow.push({ m: m, h: p.s[1], t: 0 });
    if (!p.nob) { var b = staticBox(p.s[0], p.s[1], p.s[2], p.p[0], p.p[1], p.p[2], p.ry || 0); }
    if (H().pop) H().pop({ x: p.p[0], y: p.p[1] + 0.6, z: p.p[2] }, p.c);
  }
  function creation(k, x, z, col) {
    var P = [], add = function (w, h, d, dx, y, dz, c, tex, o) { var q = { s: [w, h, d], p: [x + dx, y, z + dz], c: c, tex: tex }; if (o) for (var kk in o) q[kk] = o[kk]; P.push(q); };
    if (k === 'kiosque') { add(4, 0.2, 4, 0, 0.1, 0, 0xc8a878, 'planks'); [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]].forEach(function (q) { add(0.25, 2.6, 0.25, q[0], 1.4, q[1], 0xffffff); }); add(4.6, 0.3, 4.6, 0, 2.85, 0, col, 'corrugated'); add(3, 0.3, 3, 0, 3.15, 0, col, 'corrugated'); add(1.4, 0.3, 1.4, 0, 3.45, 0, 0xffd23f, null, { nob: 1 }); }
    else if (k === 'tour') { for (var i = 0; i < 5; i++) add(2.2 - i * 0.2, 1.5, 2.2 - i * 0.2, 0, 0.75 + i * 1.5, 0, i % 2 ? col : 0xe8e0d0, 'brick'); add(0.12, 2, 0.12, 0, 8.5, 0, 0x333333, null, { nob: 1 }); add(1, 0.6, 0.05, 0.5, 9.1, 0, col, null, { nob: 1 }); }
    else if (k === 'statue') { add(2.2, 1, 2.2, 0, 0.5, 0, 0xb8b6ae, 'concrete'); add(0.5, 1.6, 0.5, -0.35, 1.8, 0, col); add(0.5, 1.6, 0.5, 0.35, 1.8, 0, col); add(1.4, 1.6, 0.8, 0, 3.4, 0, col); add(0.45, 1.5, 0.45, -0.95, 4.6, 0, col, null, { nob: 1 }); add(0.45, 1.5, 0.45, 0.95, 4.6, 0, col, null, { nob: 1 }); add(1, 1, 1, 0, 4.75, 0, 0xf0c8a0); }
    else if (k === 'fontaine') { for (var a = 0; a < 8; a++) { var an = a / 8 * TAU; add(1.3, 0.6, 0.4, Math.sin(an) * 2, 0.3, Math.cos(an) * 2, 0xd8d0c0, 'concrete', { ry: an }); } add(3.4, 0.08, 3.4, 0, 0.45, 0, 0x3ab8ff, null, { nob: 1, em: 0x0a4a7a }); add(0.6, 1.8, 0.6, 0, 0.9, 0, 0xd8d0c0, 'concrete'); add(1.6, 0.3, 1.6, 0, 1.9, 0, 0xd8d0c0, 'concrete'); add(0.4, 0.8, 0.4, 0, 2.4, 0, 0x7ae8ff, null, { nob: 1, em: 0x2a8aba }); }
    else if (k === 'canard') { add(3.2, 1.6, 2, 0, 0.8, 0, 0xffd23f); add(1.2, 1.2, 1.2, 0, 2.1, -0.9, 0xffd23f); add(0.7, 0.3, 0.6, 0, 2, -1.7, 0xff8a1a, null, { nob: 1 }); add(0.2, 0.2, 0.1, -0.35, 2.35, -1.5, 0x111111, null, { nob: 1 }); add(0.2, 0.2, 0.1, 0.35, 2.35, -1.5, 0x111111, null, { nob: 1 }); add(0.6, 0.8, 1, 0, 1.6, 1.1, 0xffc81a, null, { nob: 1 }); }
    else if (k === 'arche') { add(1, 4, 1, -2, 2, 0, col, 'brick'); add(1, 4, 1, 2, 2, 0, col, 'brick'); add(5.4, 1, 1.2, 0, 4.5, 0, 0xe8e0d0, 'concrete'); add(3, 0.6, 1, 0, 5.3, 0, col, null, { nob: 1 }); }
    else if (k === 'pyramide') { [4, 3, 2, 1].forEach(function (w, i) { add(w, 0.9, w, 0, 0.45 + i * 0.9, 0, i % 2 ? 0xe8c890 : 0xd8b070, 'sand'); }); }
    else if (k === 'potager') { for (var g = 0; g < 6; g++) { var gx = (g % 3 - 1) * 1.5, gz = (g < 3 ? -1 : 1); add(1.2, 0.25, 1.2, gx, 0.12, gz, 0x6a4a2a, null, { nob: 1 }); add(0.5, 0.6, 0.5, gx, 0.55, gz, [0x3ad84a, 0xff3a3a, 0xff8a1a][g % 3], null, { nob: 1 }); } add(0.15, 1.6, 0.15, 2.6, 0.8, 0, 0x8a5a2a); add(1.2, 0.15, 0.15, 2.6, 1.3, 0, 0x8a5a2a, null, { nob: 1 }); }
    else { add(3, 0.2, 1, 0, 0.75, 0, 0x8a5a2a, 'planks'); add(3, 0.7, 0.2, 0, 1.2, 0.45, 0x8a5a2a, 'planks'); add(0.2, 3, 0.2, 2.2, 1.5, 0, 0x333333); add(0.6, 0.4, 0.6, 2.2, 3.1, 0, 0xfff2a0, null, { nob: 1, em: 0xaa9a40 }); add(2.4, 0.15, 1.6, -0.5, 0.08, -1.6, col, null, { nob: 1 }); }
    return P;
  }
  // THE RESOURCE ZONE: the whole north band past the ring road, split by trade (west to east):
  // fields (food) | hunting grounds (food) | woodcutters' forest (wood) | quarry (stone) | precious-ore mine (crystals)
  var RZ = { farm: { x: -70, z: 76 }, hunt: { x: -43, z: 76 }, wood: { x: -11, z: 76 }, stone: { x: 26, z: 76 }, mine: { x: 64, z: 76 } };
  function buildBiomes(k) {
    k.deco([166, 0.03, 1.2], [0, 0.02, 66.2], 0x8a7a5a, { kind: 'flat', tex: 'gravel' });
    k.sign(0, 3.6, 64.8, 'ZONE DES RESSOURCES : ATTENTION AUX MONSTRES', { w: 5.4, floor: 0, bg: '#5a3a1a' });
    // fields
    k.deco([24, 0.04, 20], [-70, 0.03, 77], 0x6a5a3a, { kind: 'flat', tex: 'gravel' });
    for (var r = 0; r < 7; r++) k.deco([22, 0.12, 0.7], [-70, 0.08, 69 + r * 2.7], 0x5a7a2a, { kind: 'flat' });
    k.sign(-70, 2.8, 66.4, 'CHAMPS', { w: 2.4, floor: 0, bg: '#7a8a2a' });
    // hunting grounds: open meadow, a few trees on its edges
    k.deco([26, 0.04, 20], [-43, 0.03, 77], 0x4a6a3a, { kind: 'flat', tex: 'grass' });
    [[-55, 84], [-50, 70], [-36, 85], [-31, 72]].forEach(function (q, j) { k.tree(q[0], 0, q[1], 1 + (j % 2) * 0.3, j % 2 ? 'pine' : 'round', 'solid'); });
    k.sign(-43, 2.8, 66.4, 'TERRAINS DE CHASSE', { w: 3.2, floor: 0, bg: '#3a7a2a' });
    // woodcutters' forest (the trees themselves are the resource nodes)
    k.deco([32, 0.04, 20], [-11, 0.03, 77], 0x3a5a2a, { kind: 'flat', tex: 'grass' });
    k.sign(-11, 2.8, 66.4, 'FORÊT DES BÛCHERONS', { w: 3.4, floor: 0, bg: '#5a3a1a' });
    // quarry
    k.deco([36, 0.04, 20], [26, 0.03, 77], 0x9a9488, { kind: 'flat', tex: 'gravel' }); k.sign(26, 2.8, 66.4, 'CARRIÈRE DE PIERRE', { w: 3.2, floor: 0, bg: '#6a5a4a' });
    // precious-ore mine: dark ground, a timbered entrance in the hillside
    k.deco([36, 0.04, 20], [64, 0.03, 77], 0x3a2a4a, { kind: 'flat', tex: 'gravel' }); k.sign(64, 2.8, 66.4, 'MINE DE MINERAI PRÉCIEUX', { w: 3.8, floor: 0, bg: '#6a2a9a' });
    k.solid([10, 6, 3], [64, 3, 86.5], 0x5a5048, { tex: 'concrete' }); k.deco([3.2, 3.2, 0.2], [64, 1.6, 84.9], 0x0a0a0c);
    [-1.8, 1.8].forEach(function (x) { k.solid([0.4, 3.6, 0.4], [64 + x, 1.8, 84.8], 0x6a4a2a, { tex: 'planks' }); }); k.solid([4.2, 0.4, 0.5], [64, 3.7, 84.8], 0x6a4a2a, { tex: 'planks' });
    for (var c = 0; c < 6; c++) k.deco([0.08, 0.06, 2.4], [62.6 + (c % 2) * 2.8, 0.05, 82 - Math.floor(c / 2) * 2.6], 0x5a5a5a, { tex: 'metal' });
    // depot + forge in the village
    k.deco([6, 0.05, 4], [10, 0.03, 27], 0x9a8a70, { kind: 'flat', tex: 'planks' }); k.sign(10, 2.6, 24.8, 'ENTREPÔT', { w: 2.4, floor: 0, bg: '#8a5a2a' });
    k.solid([1.6, 1.2, 1.2], [12.2, 0.6, 28.4], 0x7a4a2a, { tex: 'planks' }); k.deco([0.8, 0.5, 0.8], [12.2, 1.45, 28.4], 0x3a3a3a, { tex: 'metal' });
  }
  function buildCity(k) {
    buildBiomes(k);
    S.plots = PLOTS.map(function (q) { return { x: q[0], z: q[1], who: null, done: false }; });
    k.deco([8, 0.04, 8], [0, 0.03, 55], 0xb8b6ae, { kind: 'flat', tex: 'concrete' });
    k.sign(-4.4, 2, 50.8, 'FUTUR MONUMENT', { w: 2.6, floor: 0, bg: '#8a5cff' });
    // civil code board (filled once the city is born)
    var T = S.T, cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; var tx = new T.CanvasTexture(cv);
    var bd = new T.Mesh(new T.PlaneGeometry(3.4, 3.4), new T.MeshLambertMaterial({ map: tx, side: T.DoubleSide })); bd.position.set(-6.5, 2.4, 29.6); bd.rotation.y = Math.PI; k.root0.add(bd);
    box(0.2, 4, 0.2, 0x4a3a2a, -8.2, 2, 29.7); box(0.2, 4, 0.2, 0x4a3a2a, -4.8, 2, 29.7);
    S.board = { cv: cv, tx: tx }; drawBoard([]);
  }
  function drawBoard(laws) {
    var g = S.board.cv.getContext('2d'); g.fillStyle = '#f4ecd8'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#6a4a2a'; g.lineWidth = 14; g.strokeRect(7, 7, 498, 498);
    g.fillStyle = '#8a1a1a'; g.font = 'bold 46px Georgia, serif'; g.textAlign = 'center'; g.fillText('CODE CIVIL', 256, 66);
    g.fillStyle = '#2a2a2a'; g.font = 'bold 22px Georgia, serif'; g.textAlign = 'left';
    if (!laws.length) { g.textAlign = 'center'; g.fillText('(en attente de la ville...)', 256, 260); }
    laws.forEach(function (l, i) { var y = 120 + i * 62; g.fillText('Art. ' + (i + 1) + ' -', 26, y); var words = l.t.split(' '), line = '', ly = y; words.forEach(function (w) { if (g.measureText(line + w).width > 330) { g.fillText(line, 130, ly); line = ''; ly += 26; } line += w + ' '; }); g.fillText(line, 130, ly); });
    S.board.tx.needsUpdate = true;
  }
  function monumentPieces(x, z) {
    var P = [], add = function (w, h, d, dx, y, dz, c, tex, o) { var q = { s: [w, h, d], p: [x + dx, y, z + dz], c: c, tex: tex }; if (o) for (var kk in o) q[kk] = o[kk]; P.push(q); };
    add(7, 0.5, 7, 0, 0.25, 0, 0xd8d0c0, 'concrete'); add(5.5, 0.5, 5.5, 0, 0.75, 0, 0xd8d0c0, 'concrete'); add(4, 1.6, 4, 0, 1.8, 0, 0xc8c0b0, 'concrete');
    add(1.1, 3.2, 1.1, -0.8, 4.2, 0, 0xc8a040); add(1.1, 3.2, 1.1, 0.8, 4.2, 0, 0xc8a040); add(3, 3.4, 1.8, 0, 7.5, 0, 0xd8b050); add(0.9, 3.2, 0.9, -1.95, 8, 0, 0xd8b050, null, { nob: 1 });
    add(0.9, 3.4, 0.9, 1.95, 10.4, 0, 0xd8b050, null, { nob: 1 }); add(2, 2, 2, 0, 10.2, 0, 0xe8c060, null, { nob: 1 }); add(0.7, 0.9, 0.7, 1.95, 12.5, 0, 0xff6a1a, null, { nob: 1, em: 0xff4a00 }); add(4, 0.4, 0.2, 0, 2.2, -2.05, 0x8a5cff, null, { nob: 1 });
    return P;
  }
  function stopsInit() { var st = []; for (var i = 0; i < 4; i++) { var sv = S.loop.len * (0.125 + i * 0.25), p = loopAt(sv), sx = -p.dz, sz = p.dx, sd = (p.x + sx * 4) * (p.x + sx * 4) + (p.z + sz * 4) * (p.z + sz * 4) < p.x * p.x + p.z * p.z ? 1 : -1;
      var x = p.x + sx * 4.5 * sd, z = p.z + sz * 4.5 * sd; st.push({ s: sv, x: x, z: z, yaw: Math.atan2(-sx * sd, -sz * sd), n: i });
      box(0.15, 2.6, 0.15, 0x333333, x, 1.3, z); box(1.1, 0.7, 0.08, 0x1a6aff, x, 2.6, z, { tex: null }); box(3, 0.12, 1.4, 0x9ab0c0, x + sx * sd * 0.8, 2.4, z + sz * sd * 0.8); }
    return st; }
  function nearestStop(p) { var b = null, bd = 1e9; S.city.stops.forEach(function (s) { var d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; b = s; } }); return b; }
  function makeBus() {
    var T = S.T, g = new T.Group(); S.k.root0.add(g);
    var body = mesh(S.k.unitBox, 0xffc81a, { parent: g }); body.scale.set(2.6, 2.2, 8); body.position.y = 1.5;
    var win = mesh(S.k.unitBox, 0x1a2a3a, { parent: g }); win.scale.set(2.66, 0.8, 7.2); win.position.y = 2.0;
    var top = mesh(S.k.unitBox, 0xffffff, { parent: g }); top.scale.set(2.5, 0.15, 7.8); top.position.y = 2.65;
    var sgn = mesh(S.k.unitBox, 0x1a6aff, { parent: g }); sgn.scale.set(2.2, 0.4, 0.08); sgn.position.set(0, 2.45, 4.02);
    [[-1.2, -2.6], [1.2, -2.6], [-1.2, 2.6], [1.2, 2.6]].forEach(function (q) { var w = mesh(S.k.unitBox, 0x15171a, { parent: g }); w.scale.set(0.4, 0.9, 0.9); w.position.set(q[0], 0.45, q[1]); });
    return { g: g, s: S.city.stops[0].s - 20, wait: 0, at: null, riders: [], next: 0 };
  }
  function startCity(R, list) {
    S.city = { t0: S.now, laws: [], voteT: S.now + 25, fest: null, festT: S.now + 60, stops: stopsInit(), mon: { x: 0, z: 55, n: 0, done: false } };
    S.city.mon.pieces = monumentPieces(0, 55); S.city.bus = makeBus(); S.lawK = {}; S.city.treasury = 30; S.city.graves = []; S.city.waveT = S.now + 100; S.city.dist = distInit(); jobsInit(list); resInit(); S.city.happy = 60;
    if (H().center) H().center('LE VILLAGE DEVIENT UNE VILLE !'); if (H().sfx) { H().sfx('airhorn'); H().sfx('wow'); }
    if (H().note) H().note('Monument, code civil, fêtes et bus : la ville est née'); drawBoard([]);
    list.forEach(function (o) { if (!o.driving && Math.random() < 0.6) bubble(o, rnd(['On est une vraie ville !', 'Il nous faut un maire', 'Construisons un monument !', 'Faut des lois ici'])); });
  }
  function monumentDone(list) { if (H().center) H().center('MONUMENT TERMINÉ !'); if (H().sfx) H().sfx('airhorn'); S.city.festT = S.now; list.forEach(function (o) { o.L.mood = Math.min(1, (o.L.mood || 0) + 0.4); }); }
  function cityStep(R, list, dt, t) {
    if (!S.city) { if (S.forceCity || t > 3) { S.forceCity = false; startCity(R, list); } return; }
    var CY = S.city, B = CY.bus; districtStep(list, dt, t, R.rig && !R.spec ? R.rig : null); resStep(list, dt, t, R.rig && !R.spec ? R.rig : null); roamStep(list, dt, t, R.rig && !R.spec ? R.rig : null); renoStep(list, dt, t); moraleStep(list, dt, t, R.rig && !R.spec ? R.rig : null);
    // bus: drives the loop, waits 3 s at each stop
    if (B) {
      if (B.wait > 0) { B.wait -= dt; if (B.wait <= 0) { B.at = null; B.s += 0.5; } }
      else { B.s += dt * 8; var hit = null; CY.stops.forEach(function (st) { var ds = ((B.s - st.s) % S.loop.len + S.loop.len) % S.loop.len; if (ds < 0.4) hit = st; }); if (hit && B.last !== hit) { B.last = hit; B.at = hit; B.wait = 3;
        B.riders = B.riders.filter(function (o) { if (o.L.act !== 'bus') return false; if (hit === o.L.from) return true; o.L.left--; if (o.L.left > 0) return true; o.driving = false; o.rig.respawn({ x: hit.x, y: 0.2, z: hit.z }, hit.yaw); o.rig.setVisible(true); bubble(o, 'Merci chauffeur !', 2); end(o); return false; }); } }
      var bp = loopAt(B.s); B.g.position.set(bp.x, 0, bp.z); B.g.rotation.y = bp.yaw;
    }
    // civil code: a citizen proposes a law, the others vote
    if (!CY.vote && t > CY.voteT) { var cands = LAWS.filter(function (l) { return CY.laws.indexOf(l) < 0; }), who = rnd(list.filter(function (o) { return !o.driving; })); if (cands.length && who) { var law = rnd(cands); CY.vote = { law: law, who: who, end: t + 7 }; bubble(who, 'Je propose une loi : ' + law.t, 5); if (H().note) H().note('VOTE : ' + law.t); } else CY.voteT = t + 60; }
    if (CY.vote && t > CY.vote.end) { var V = CY.vote, yes = 0, no = 0; list.forEach(function (o) { if (o.driving) return; var y = Math.random() < 0.45 + (o.L.mood || 0) * 0.3 + aff(o, V.who) * 0.4; if (y) yes++; else no++; bubble(o, y ? 'POUR !' : 'CONTRE !', 2); });
      if (yes > no) { CY.laws.push(V.law); if (CY.laws.length > 6) CY.laws.shift(); S.lawK = {}; CY.laws.forEach(function (l) { for (var kk in l.e) S.lawK[kk] = (S.lawK[kk] || 1) * l.e[kk]; }); drawBoard(CY.laws); vibe(3, 'loi adoptée'); if (H().center) H().center('LOI ADOPTÉE (' + yes + ' contre ' + no + ')'); if (H().sfx) H().sfx('finish'); }
      else if ((vibe(-2, 'loi rejetée'), H().note)) H().note('Loi rejetée : ' + V.law.t + ' (' + yes + ' pour, ' + no + ' contre)');
      CY.vote = null; CY.voteT = t + 55 + Math.random() * 30; }
    // festivals
    if (!CY.fest && t > CY.festT) { CY.fest = { end: t + 30 }; vibe(12, 'fête'); list.forEach(function (o) { o.L.anger = 0; if (o.L.ven) o.L.ven *= 0.5; }); if (H().center) H().center('FÊTE DE LA VILLE !'); if (H().sfx) H().sfx('airhorn'); list.forEach(function (o) { if (!o.driving && ['war', 'bus', 'meet'].indexOf(o.L.act) < 0 && Math.random() < 0.85) start(o, 'party', R, list); }); }
    if (CY.fest) { if (H().pop && Math.random() < dt * 5) { var fa = Math.random() * TAU; H().pop({ x: 18 + Math.sin(fa) * 8, y: 7 + Math.random() * 6, z: 20 + Math.cos(fa) * 8 }, [0xff2bd6, 0x3fe0ff, 0xffd23f, 0x7dff6a][(Math.random() * 4) | 0]); }
      if (H().sfx && Math.random() < dt * 0.6) H().sfx('boom');
      if (t > CY.fest.end) { CY.fest = null; CY.festT = t + 140 + Math.random() * 60; list.forEach(function (o) { if (o.L.act === 'party') end(o); }); } }
  }
  // ---------------- THE DISTRICT: built piece by piece, economy, jobs, monster waves, funerals, revenge ----------------
  var BLD = [['mairie', 66, 8, 1, 40], ['boulangerie', 64, -16, 1, 25], ['cafe', 64, -34, 1, 25], ['police', 64, 26, 1, 35], ['immeuble', -66, 2, -1, 45], ['ecole', -66, -22, -1, 40],
    ['marche', -66, 24, -1, 30], ['hopital', 66, 46, 1, 45], ['immeuble', -66, 44, -1, 45], ['parc', 66, -54, 1, 20]];
  var BNAME = { mairie: 'la mairie', boulangerie: 'la boulangerie', cafe: 'le café', police: 'le commissariat', immeuble: 'un immeuble', ecole: 'l\'école', marche: 'le marché', hopital: 'l\'hôpital', parc: 'le parc' };
  var BLABEL = { mairie: 'MAIRIE', boulangerie: 'BOULANGERIE', cafe: 'CAFÉ', police: 'POLICE', immeuble: 'RÉSIDENCE', ecole: 'ÉCOLE', marche: 'MARCHÉ', hopital: 'HÔPITAL', parc: 'PARC' };
  var JOBOF = { mairie: 'maire', boulangerie: 'boulanger', cafe: 'serveur', police: 'policier', ecole: 'instituteur', marche: 'commerçant', hopital: 'médecin', parc: 'jardinier' };
  var JOBLINES = { constructeur: ['Pan pan pan', 'Passe-moi les briques', 'Ça avance !', 'Casque obligatoire'], boulanger: ['Baguette toute chaude !', 'Croissant ?', 'Pain au chocolat, pas chocolatine'], serveur: ['Un café ?', 'Et pour monsieur ?', 'L\'addition arrive'],
    policier: ['Circulez !', 'Tout va bien ici ?', 'Papiers s\'il vous plaît'], instituteur: ['Silence dans les rangs', 'Ouvrez vos cahiers', '2 + 2 ?'], commerçant: ['Tomates fraîches !', 'Deux pour le prix d\'un !', 'Approchez !'],
    médecin: ['Dites 33', 'Suivant !', 'Rien de grave'], jardinier: ['Belles fleurs hein', 'J\'arrose', 'Attention la pelouse'], maire: ['Mes chers concitoyens...', 'Je signe des papiers', 'Votez pour moi'] };
  var SAD = ['Repose en paix', 'Il nous manquera', 'Pourquoi lui...', 'Snif', 'C\'était un bon gars'];
  function label(text, x, y, z, ry, bg) { var T = S.T, cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; var g = cv.getContext('2d'); g.fillStyle = bg || '#15171a'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#fff'; g.font = 'bold 54px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50);
    var m = new T.Mesh(new T.PlaneGeometry(3.6, 0.68), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), side: T.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; S.k.root0.add(m); return m; }
  function bpieces(kind, x, z, side) { // front faces the road (toward -side*x)
    var P = [], add = function (dx, h, wz, ox, y, oz, c, tex, o) { var q = { s: [dx, h, wz], p: [x - side * ox, y, z + oz], c: c, tex: tex }; if (o) for (var kk in o) q[kk] = o[kk]; P.push(q); };
    var col = { mairie: 0xf0e6d0, boulangerie: 0xf2d8a8, cafe: 0xd8a888, police: 0xa8c0e8, immeuble: 0xd8c8b8, ecole: 0xf0d070, marche: 0xe8e0d0, hopital: 0xf4f4f4, parc: 0x5aa84a }[kind], roof = { mairie: 0x5a6a8a, boulangerie: 0xa83a2a, cafe: 0x3a2a2a, police: 0x1a3a8a, immeuble: 0x6a5a5a, ecole: 0xc8431e, marche: 0x2a8a4a, hopital: 0x9aa0a8 }[kind];
    if (kind === 'parc') { add(12, 0.15, 14, 0, 0.08, 0, 0x5aa84a, 'grass', { nob: 1 }); [[-3, -4], [3, 4], [-3, 5], [4, -5]].forEach(function (q) { add(0.5, 2.4, 0.5, q[0], 1.2, q[1], 0x7a4a2a); add(2.4, 2, 2.4, q[0], 3.2, q[1], 0x3a9a3a, null, { nob: 1 }); });
      add(1, 0.6, 3, -5, 0.5, 0, 0x8a5a2a, 'planks'); add(2.4, 0.5, 2.4, 0, 0.25, 0, 0xd8d0c0, 'concrete'); add(1.6, 0.06, 1.6, 0, 0.52, 0, 0x3ab8ff, null, { nob: 1, em: 0x0a4a7a }); return P; }
    var W = kind === 'immeuble' ? 9 : kind === 'mairie' || kind === 'hopital' || kind === 'ecole' ? 11 : 8, D = 8, fl = kind === 'immeuble' ? 4 : kind === 'mairie' || kind === 'hopital' ? 2 : 1, Hh = 3;
    add(D + 1, 0.3, W + 1, 0, 0.15, 0, 0xb8b6ae, 'concrete');
    for (var f = 0; f < fl; f++) { var y = 0.3 + Hh / 2 + f * Hh;
      add(0.3, Hh, W, D / 2, y, 0, col, 'brick'); add(D, Hh, 0.3, 0, y, -W / 2, col, 'brick'); add(D, Hh, 0.3, 0, y, W / 2, col, 'brick');
      if (f === 0) { add(0.3, Hh, W / 2 - 1, -D / 2, y, -(W / 4 + 0.5), col, 'brick'); add(0.3, Hh, W / 2 - 1, -D / 2, y, W / 4 + 0.5, col, 'brick'); }
      else add(0.3, Hh, W, -D / 2, y, 0, col, 'brick');
      for (var wi = 0; wi < (W > 9 ? 4 : 3); wi++) { var wz = -W / 2 + (wi + 0.5) * W / (W > 9 ? 4 : 3); if (f === 0 && Math.abs(wz) < 1.2) continue; add(0.1, 1.1, 1.1, -D / 2 - 0.12, y + 0.2, wz, 0x8ac8ff, null, { nob: 1, em: 0x1a3a5a }); } }
    var top = 0.3 + fl * Hh; add(D + 0.6, 0.4, W + 0.6, 0, top + 0.2, 0, roof || 0x666666, 'corrugated');
    if (kind === 'mairie') { for (var c = 0; c < 4; c++) add(0.5, top, 0.5, -D / 2 - 1.2, top / 2, -3 + c * 2, 0xffffff); add(1.4, 0.3, W, -D / 2 - 1.2, top + 0.15, 0, 0xffffff, 'concrete'); add(0.15, 4, 0.15, 0, top + 2.4, 0, 0x333333, null, { nob: 1 }); add(0.05, 1, 1.6, 0, top + 3.8, 0.8, 0x1a3aff, null, { nob: 1 }); add(0.2, 1.4, 1.4, -D / 2 - 0.2, top - 0.9, 0, 0xffffff, null, { nob: 1, em: 0x555555 }); }
    if (kind === 'boulangerie' || kind === 'cafe' || kind === 'marche') for (var a = 0; a < 5; a++) add(1.4, 0.15, W / 5, -D / 2 - 0.7, 2.7, -W / 2 + (a + 0.5) * W / 5, a % 2 ? 0xffffff : (kind === 'cafe' ? 0x2a6a3a : 0xc8231e), null, { nob: 1 });
    if (kind === 'cafe') [[-3], [3]].forEach(function (q) { add(1, 0.1, 1, -D / 2 - 2.6, 0.9, q[0], 0xffffff, null, { nob: 1 }); add(0.12, 0.9, 0.12, -D / 2 - 2.6, 0.45, q[0], 0x333333, null, { nob: 1 }); add(1.8, 0.1, 1.8, -D / 2 - 2.6, 2.2, q[0], 0xff6a3a, null, { nob: 1 }); });
    if (kind === 'police') add(0.6, 0.4, 0.6, 0, top + 0.6, 0, 0x2a6aff, null, { nob: 1, em: 0x1a4aff });
    if (kind === 'hopital') { add(0.1, 2, 0.6, -D / 2 - 0.2, top - 1.2, 0, 0xe8231e, null, { nob: 1, em: 0x8a0000 }); add(0.1, 0.6, 2, -D / 2 - 0.2, top - 1.2, 0, 0xe8231e, null, { nob: 1, em: 0x8a0000 }); }
    if (kind === 'ecole') { add(6, 1, 0.15, -D / 2 - 3.5, 0.5, -W / 2, 0xffffff, null, { nob: 1 }); add(6, 1, 0.15, -D / 2 - 3.5, 0.5, W / 2, 0xffffff, null, { nob: 1 }); add(0.1, 5, 0.1, -D / 2 - 6, 2.5, 0, 0x888888, null, { nob: 1 }); add(0.05, 0.8, 1.2, -D / 2 - 6, 4.6, 0.6, 0x1a3aff, null, { nob: 1 }); }
    return P;
  }
  function cityHud() {
    var el = document.getElementById('cityHud'); if (!el) { el = document.createElement('div'); el.id = 'cityHud'; el.style.cssText = 'position:fixed;left:18px;bottom:18px;z-index:30;pointer-events:none;font:700 13px/1.45 Arial,sans-serif;color:#fff;background:rgba(21,23,26,.72);padding:8px 12px;border-left:4px solid #ffd23f;border-radius:4px;max-width:250px'; document.body.appendChild(el); }
    var CY = S.city, D = CY.dist, built = D.list.filter(function (b) { return b.done; }).length, site = D.list.filter(function (b) { return b.started && !b.done; })[0];
    var h = '<b style="font:900 15px Anton,Impact,sans-serif;letter-spacing:1px">LA VILLE</b><br>Caisse : <b style="color:#ffd23f">' + Math.round(CY.treasury) + ' pièces</b><br>Bâtiments : ' + built + ' / ' + D.list.length + (site ? '<br>Chantier : ' + BNAME[site.k] + ' ' + Math.round(site.n / site.pieces.length * 100) + ' %' : D.next ? '<br>Prochain : ' + BNAME[D.next.k] + ' (' + D.next.cost + ' pièces)' : '') + (CY.res ? '<br>Nourriture : <b>' + Math.round(CY.res.food) + '</b> · Matériaux : <b>' + Math.round(CY.res.mat) + '</b> (bois ' + Math.round(CY.res.wood || 0) + ', pierre ' + Math.round(CY.res.stone || 0) + ') · Minerai précieux : <b style="color:#d08aff">' + Math.round(CY.res.crys) + '</b>' + (CY.focus ? '<br>Priorité : ' + RES_NAME[CY.focus] : '') + (CY.orbs && CY.orbs.length ? '<br>Power-ups forgés : ' + CY.orbs.length : '') : '') + '<br>Moral : <b style="color:' + (CY.happy >= 75 ? '#7dff6a' : CY.happy >= 50 ? '#fff' : CY.happy >= 25 ? '#ffb13f' : '#ff5a5a') + '">' + Math.round(CY.happy) + ' / 100 ' + (CY.happy >= 75 ? 'EUPHORIE (récolte x1.5, cadeaux)' : CY.happy >= 50 ? 'content' : CY.happy >= 25 ? 'mécontent (récolte x0.75)' : 'CRISE (grève, vols, départs)') + '</b>' + (CY.whyT > S.now ? ' <span style="opacity:.7">' + CY.lastWhy + '</span>' : '') + '<br>Maire : ' + (CY.mayor ? CY.mayor.name.split(' ')[0] : 'aucun') + (CY.wave ? '<br><b style="color:#ff5a5a">VAGUE ' + CY.wave.n + ' : ' + CY.wave.mobs.filter(function (m) { return !m.dead && !m.gone; }).length + ' monstres restants</b>' : '<br>Vague ' + ((CY.waveN || 0) + 1) + ' dans ' + Math.max(0, Math.round(CY.waveT - S.now)) + ' s') + '<br>Habitat : ' + S.houses.filter(function (h) { return h.lvl; }).length + ' maison(s) en briques / ' + S.houses.length + (CY.reno ? ' (rénovation en cours)' : '') + ((CY.roam || []).length ? '<br><b style="color:#ffb13f">Monstres errants : ' + CY.roam.length + '</b>' : '') + '<br>Tours de guet : ' + (CY.towers || []).length + (CY.tw ? ' (+1 en construction)' : '') + (CY.ex ? '<br>Quartier neuf : ' + CY.ex.done.length + ' / ' + EXPLOTS.length + (CY.ex.cur ? ' · chantier : ' + CY.ex.cur.st.n + ' ' + Math.round(CY.ex.cur.n / CY.ex.cur.pieces.length * 100) + ' %' : '') : '') + socHud() + (CY.graves.length ? '<br>Cimetière : ' + CY.graves.length : '');
    if (h !== el._h) { el._h = h; el.innerHTML = h; }
  }
  function distInit() {
    var D = { list: BLD.map(function (b) { return { k: b[0], x: b[1], z: b[2], side: b[3], cost: b[4], pieces: bpieces(b[0], b[1], b[2], b[3]), n: 0, started: false, done: false }; }) };
    // sidewalks + street lamps along the loop road (outside), right away
    return D;
  }
  function jobsInit(list) { var sh = list.slice().sort(function () { return Math.random() - 0.5; }); sh.forEach(function (o, i) { o.L.money = 15 + ((Math.random() * 15) | 0); o.L.hp = 3; o.L.job = i < 2 ? { k: 'constructeur' } : i === 2 ? { k: 'chasseur', g: 'food' } : i === 3 ? { k: 'carrier', g: 'mat' } : i === 4 ? { k: 'mineur', g: 'crys' } : null; }); }
  function socHud() { var B = S.bots || [], al = B.filter(function (o) { return !o.L.dead && !o.L.away; }), cp = al.filter(function (o) { return o.L.spouse; }).length / 2, bf = al.filter(function (o) { return o.L.bff; }).length / 2, ar = al.filter(function (o) { return o.L.weapon; }).length;
    var top = al.slice().sort(function (a, b) { return (b.L.xp || 0) - (a.L.xp || 0); })[0], loy = al.reduce(function (a, o) { return a + (o.L.loy == null ? 0.6 : o.L.loy); }, 0) / Math.max(1, al.length);
    return '<br>Couples : ' + cp + ' · Pactes d\'amitié : ' + bf + ' · Enfants : ' + (S.babies || []).length + '<br>Armés : ' + ar + ' / ' + al.length + ' · Loyauté : ' + Math.round(loy * 100) + ' %' + (top && top.L.xp > 6 ? '<br>Figure de la ville : ' + top.name.split(' ')[0] + ' (' + rankName(top).toLowerCase() + ')' : ''); }
  function giveJob(b, list) { var j = JOBOF[b.k]; if (!j) return; var free = list.filter(function (o) { return !o.L.job && !o.L.monster; }); if (!free.length) return; var o = rnd(free);
    o.L.job = { k: j, b: b, x: b.x - b.side * 5.6, z: b.z + (Math.random() - 0.5) * 2 }; bubble(o, 'Je suis ' + j + ' maintenant !', 3); news(o.name.split(' ')[0] + ' devient ' + j); if (j === 'maire') { S.city.mayor = o; crown(o); } }
  function crown(o) { if (o.crown) return; var T = S.T, g = new T.Group(); [[0, 0], [0.12, 0.1], [-0.12, 0.1]].forEach(function (q) { var m = new T.Mesh(new T.BoxGeometry(0.1, 0.18 + q[1], 0.1), new T.MeshBasicMaterial({ color: 0xffd23f })); m.position.set(q[0], 0.1, 0); g.add(m); }); var bnd = new T.Mesh(new T.BoxGeometry(0.4, 0.08, 0.4), new T.MeshBasicMaterial({ color: 0xffb000 })); g.add(bnd); S.scene.add(g); o.crown = g; }
  // ---------------- MORALE: every bad thing costs, every good thing pays ----------------
  function vibe(d, why) { var CY = S.city; if (!CY) return; var h0 = CY.happy; CY.happy = Math.max(0, Math.min(100, CY.happy + d)); CY.lastWhy = (d > 0 ? '+' : '') + (Math.abs(d) < 1 ? d.toFixed(1) : Math.round(d)) + ' ' + why; CY.whyT = S.now + 6;
    var tier = function (h) { return h >= 75 ? 3 : h >= 50 ? 2 : h >= 25 ? 1 : 0; }; if (tier(CY.happy) !== tier(h0)) { var msg = ['LA VILLE EST EN CRISE', 'LA VILLE EST MÉCONTENTE', 'LA VILLE VA BIEN', 'LA VILLE EST EN EUPHORIE'][tier(CY.happy)]; if (H().center) H().center(msg); news(['grève, vols et départs : les habitants n\'en peuvent plus', 'les habitants râlent et travaillent moins', 'le calme revient', 'tout le monde est heureux, la production explose'][tier(CY.happy)]); } }
  function hasB(k) { var D = S.city && S.city.dist; return !!(D && D.list.some(function (b) { return b.done && b.k === k; })); }
  function yieldK() { var h = S.city.happy; return (h >= 75 ? 1.5 : h >= 50 ? 1 : h >= 25 ? 0.75 : 0.5) * (hasB('ecole') ? 1.2 : 1); }
  function moraleStep(list, dt, t, me) {
    var CY = S.city; CY.mT = (CY.mT || 0) + dt; if (CY.mT < 1) return; CY.mT = 0; var h = CY.happy;
    var alive = list.filter(function (o) { return !o.L.dead && !o.L.away; }), ang = alive.reduce(function (a, o) { return a + o.L.anger; }, 0) / Math.max(1, alive.length);
    CY.happy = Math.max(0, Math.min(100, h + (55 - h) * (hasB('parc') ? 0.012 : 0.006) - ang * 0.4 + (CY.fest ? 0.5 : 0)));
    if (hasB('boulangerie') && t > (CY.bakeT || 0)) { CY.bakeT = t + 20; CY.res.food += 1; }
    if (hasB('cafe')) alive.forEach(function (o) { o.L.anger = Math.max(0, o.L.anger - 0.004); });
    if (hasB('hopital')) alive.forEach(function (o) { if ((o.L.hp || 3) < 3 && Math.random() < 0.05) o.L.hp = 3; });
    // euphoria: gifts, early festivals, fewer monster waves
    if (h >= 75) { if (t > (CY.giftT || 0)) { CY.giftT = t + 70; var gv = rnd(alive); if (gv) { if (CY.orbs.length < 3) { var T = S.T, ob = new T.Mesh(new T.IcosahedronGeometry(0.4, 0), new T.MeshLambertMaterial({ color: 0x7dff6a, emissive: 0x2a8a1a })); ob.position.set(13.5 + CY.orbs.length * 1.1, 1.2, 27); S.scene.add(ob); CY.orbs.push(ob); bubble(gv, 'Un cadeau pour le héros, à l\'entrepôt !', 3.5); news(gv.name.split(' ')[0] + ' offre un power-up (entrepôt)'); }
          CY.treasury += 8; } }
      if (!CY.fest && CY.festT - t > 40) CY.festT -= 2; if (!CY.wave && CY.waveT - t < 200) CY.waveT += 0.5;
      if (Math.random() < 0.3 && H().pop) { var po = rnd(alive); if (po) { var pp = po.rig.headPosition ? po.rig.headPosition() : po.rig.chestPosition(); H().pop({ x: pp.x, y: pp.y + 0.6, z: pp.z }, 0x7dff6a); } } }
    // crisis: strikes, thefts, people leaving town, riots
    if (h < 25) {
      if (t > (CY.theftT || 0)) { CY.theftT = t + 40; if (hasB('police')) { news('un voleur tente de piller la caisse, la police l\'arrête'); vibe(2, 'police'); } else { var lost = Math.round(CY.treasury * 0.2 + 2); CY.treasury = Math.max(0, CY.treasury - lost); var sl = ['food', 'mat'][(Math.random() * 2) | 0]; CY.res[sl] = Math.max(0, CY.res[sl] - 4); news('PILLAGE : ' + lost + ' pièces et des ' + RES_NAME[sl] + ' volés'); if (H().sfx) H().sfx('buzzer'); } }
      if (t > (CY.exoT || 0)) { CY.exoT = t + 55; var lv = rnd(alive.filter(function (o) { return !o.driving && !o.L.monster && o !== CY.mayor && ['war', 'defend', 'funeral'].indexOf(o.L.act) < 0; })); if (lv && alive.length > 4) { end(lv); bubble(lv, 'J\'en ai marre, je quitte cette ville !', 3); news(lv.name.split(' ')[0] + ' quitte la ville'); setTimeout(function () { if (!S || lv.L.dead) return; lv.L.away = true; lv.driving = true; lv.rig.setVisible(false); }, 2500); } }
      if (Math.random() < 0.08) { var ri = rnd(alive.filter(function (o) { return !o.driving && !o.L.monster; })); if (ri) { ri.L.anger = Math.min(1, ri.L.anger + 0.3); bubble(ri, rnd(['GRÈVE !', 'On veut à manger !', 'Démission du maire !', 'Ras le bol !']), 2.5); } }
    } else if (h >= 40) list.forEach(function (o) { if (o.L.away && Math.random() < 0.03) { o.L.away = false; o.driving = false; o.rig.respawn({ x: 0, y: 0.3, z: 4 }, 0); o.rig.setVisible(true); bubble(o, 'Il paraît que ça va mieux ici, je reviens !', 3); news(o.name.split(' ')[0] + ' revient en ville'); vibe(3, 'retour'); } });
    if (h < 50 && h >= 25 && Math.random() < 0.05) { var gr = rnd(alive.filter(function (o) { return !o.driving; })); if (gr) bubble(gr, rnd(['On bosse trop pour rien', 'C\'est nul ici en ce moment', 'Le maire fait rien', 'Grrr']), 2.5); }
  }
  function news(t) { if (H().note) H().note('LE JOURNAL : ' + t); }
  function pay(o, n, to) { n = Math.min(n, o.L.money); if (n <= 0) return false; o.L.money -= n; if (to === 'city') S.city.treasury += n; else if (to && to.L) to.L.money += n; var p = o.rig.chestPosition(); if (H().pop) H().pop({ x: p.x, y: p.y + 1, z: p.z }, 0xffd23f); return true; }
  function earn(o, n) { var tax = n * 0.25 * (hasB('marche') ? 1.5 : 1) * (S.city && S.city.happy >= 75 ? 1.3 : 1); o.L.money += n - tax; S.city.treasury += tax; }
  // ---------------- MONSTER WAVES: real ragdoll rigs (they collide, fall, get knocked), stronger every wave ----------------
  var MOB = {
    loup: { n: 'Loup', c: 0x6a5e54, e: 0, bulk: 0.2, sc: 0.95, hp: 4, spd: 1.35, dmg: 1, eye: 0xffe23a },
    gobelin: { n: 'Gobelin', c: 0x5a8a2a, e: 0, bulk: 0, sc: 0.78, hp: 3, spd: 1.15, dmg: 0.8, eye: 0xff3a1a },
    leopard: { n: 'Léopard', c: 0xd9a63a, e: 0, bulk: 0.1, sc: 0.95, hp: 5, spd: 1.6, dmg: 1.1, eye: 0x7dff6a, leap: true },
    mutant: { n: 'Mutant', c: 0x8aa040, e: 0x1a3000, bulk: 0.9, sc: 1.08, hp: 8, spd: 0.95, dmg: 1.5, eye: 0xd0ff3a },
    troll: { n: 'Troll', c: 0x6a7a6a, e: 0, bulk: 1.2, sc: 1.22, hp: 13, spd: 0.85, dmg: 2, eye: 0xffa03a },
    demon: { n: 'Démon', c: 0xa01818, e: 0x500000, bulk: 0.5, sc: 1.1, hp: 10, spd: 1.25, dmg: 2, eye: 0xffd23f, fire: true },
    cyclope: { n: 'Cyclope', c: 0xa08a70, e: 0, bulk: 1.6, sc: 1.45, hp: 22, spd: 0.8, dmg: 3, eye: 0xffffff, boss: true },
    cosmique: { n: 'Être cosmique', c: 0x1a0a3a, e: 0x5a20aa, bulk: 0.6, sc: 1.3, hp: 26, spd: 1.0, dmg: 2.6, eye: 0xff6aff, boss: true, blink: true }
  };
  var MOBPOOL = [[1, 'loup'], [1, 'gobelin'], [2, 'leopard'], [3, 'mutant'], [4, 'troll'], [4, 'demon'], [6, 'cyclope'], [8, 'cosmique']];
  function mobPos(mb) { return mb.rig.position(); }
  function mobAcc(mb) { // costume pieces parented to the rig's own meshes, so they follow every ragdoll flop
    var T = S.T, RP = window.Rig.P, M = mb.rig.meshes, D = MOB[mb.k], L = function (c, e) { return new T.MeshLambertMaterial({ color: c, emissive: e || 0 }); };
    function bx(par, w, h, d, x, y, z, m) { var b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); par.add(b); return b; }
    function cone(par, r, h, x, y, z, m, rx, rz) { var c = new T.Mesh(new T.ConeGeometry(r, h, 5), m); c.position.set(x, y, z); c.rotation.set(rx || 0, 0, rz || 0); par.add(c); return c; }
    var hd = M[RP.head], to = M[RP.torso], pe = M[RP.pelvis], fur = L(D.c, D.e), dark = L(new T.Color(D.c).multiplyScalar(0.45).getHex()), glow = new T.MeshBasicMaterial({ color: D.eye });
    if (D.n !== 'Cyclope') [-1, 1].forEach(function (s) { bx(hd, 0.06, 0.045, 0.02, s * 0.06, 0.03, 0.145, glow); });
    if (mb.k === 'loup' || mb.k === 'leopard') { bx(hd, 0.17, 0.12, 0.2, 0, -0.05, 0.2, fur); bx(hd, 0.07, 0.05, 0.04, 0, -0.01, 0.31, L(0x111111)); [-1, 1].forEach(function (s) { cone(hd, 0.05, 0.14, s * 0.09, 0.2, -0.02, fur); });
      var tl = bx(pe, 0.07, 0.07, 0.55, 0, 0.02, -0.33, fur); tl.rotation.x = -0.5; if (mb.k === 'leopard') { for (var i = 0; i < 14; i++) { var pp = [to, pe, M[RP.uArmL], M[RP.uArmR], M[RP.thighL], M[RP.thighR]][i % 6]; bx(pp, 0.05, 0.05, 0.01, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.3, 0.12, dark); } } }
    if (mb.k === 'gobelin') { [-1, 1].forEach(function (s) { cone(hd, 0.045, 0.26, s * 0.18, 0.04, -0.02, fur, 0, -s * 1.35); }); bx(hd, 0.05, 0.09, 0.05, 0, -0.02, 0.16, fur); var dg = bx(M[RP.lArmR], 0.03, 0.32, 0.03, 0, -0.26, 0.05, L(0xbbbbbb)); dg.rotation.x = 0.4; }
    if (mb.k === 'mutant') { for (var j = 0; j < 9; j++) { var bp = [to, hd, M[RP.uArmL], pe][j % 4], sp = new T.Mesh(new T.SphereGeometry(0.04 + Math.random() * 0.05, 6, 5), L(0xc0e040, 0x405000)); sp.position.set((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, 0.1 + Math.random() * 0.05); bp.add(sp); } M[RP.uArmL].scale.multiplyScalar(1.5); M[RP.lArmL].scale.multiplyScalar(1.6); }
    if (mb.k === 'troll') { bx(hd, 0.2, 0.06, 0.12, 0, -0.08, 0.1, fur); [-1, 1].forEach(function (s) { cone(hd, 0.03, 0.12, s * 0.07, -0.1, 0.17, L(0xf0e8d0), Math.PI); }); for (var q = 0; q < 6; q++) bx(to, 0.08, 0.08, 0.04, (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.4, 0.13, L(0x4a5a4a)); }
    if (mb.k === 'demon') { [-1, 1].forEach(function (s) { cone(hd, 0.05, 0.24, s * 0.1, 0.2, 0.02, L(0x2a0a0a), -0.3, -s * 0.4); }); var dt0 = bx(pe, 0.04, 0.04, 0.6, 0, 0, -0.35, fur); dt0.rotation.x = -0.4; cone(pe, 0.06, 0.12, 0, 0.12, -0.62, L(0x2a0a0a), -1.9); [-1, 1].forEach(function (s) { var w = bx(to, 0.5, 0.35, 0.02, s * 0.32, 0.12, -0.16, L(0x3a0a0a)); w.rotation.y = s * 0.5; }); }
    if (mb.k === 'cyclope') { var eye = new T.Mesh(new T.SphereGeometry(0.09, 12, 10), L(0xffffff, 0x333333)); eye.position.set(0, 0.03, 0.12); hd.add(eye); var pu = new T.Mesh(new T.SphereGeometry(0.045, 8, 6), L(0x111111)); pu.position.set(0, 0.03, 0.2); hd.add(pu);
      cone(hd, 0.04, 0.16, 0, 0.21, 0, L(0x3a2a1a)); bx(pe, 0.38, 0.14, 0.26, 0, -0.06, 0, L(0x6a4a2a)); var club = bx(M[RP.lArmR], 0.08, 0.7, 0.08, 0, -0.4, 0.06, L(0x5a3a1a)); bx(club, 0.16, 0.22, 0.16, 0, -0.32, 0, L(0x5a3a1a)); }
    if (mb.k === 'cosmique') { var halo = new T.Mesh(new T.TorusGeometry(0.26, 0.02, 6, 24), new T.MeshBasicMaterial({ color: 0xff6aff })); halo.position.set(0, 0.24, 0); halo.rotation.x = Math.PI / 2; hd.add(halo);
      for (var st = 0; st < 10; st++) { var star = new T.Mesh(new T.OctahedronGeometry(0.03, 0), new T.MeshBasicMaterial({ color: st % 2 ? 0xffffff : 0x8af0ff })); star.position.set((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.45, 0.135); to.add(star); }
      mb.orbit = new T.Group(); for (var ob = 0; ob < 3; ob++) { var o2 = new T.Mesh(new T.SphereGeometry(0.1, 8, 6), new T.MeshBasicMaterial({ color: [0xff6aff, 0x6ad0ff, 0xffd23f][ob] })); o2.position.set(Math.cos(ob * 2.1) * 0.9, 0, Math.sin(ob * 2.1) * 0.9); mb.orbit.add(o2); } S.scene.add(mb.orbit); }
  }
  function spawnMob(k, x, z, mul) {
    var D = MOB[k], yaw = Math.atan2(-x, 10 - z);
    var rig = window.Rig.createLocal(S.ctx, { color: D.c, name: D.n, seedKey: 'mob' + k + Math.random(), spawn: { x: x, y: 0.2, z: z }, yaw: yaw });
    rig.ladders = []; rig.mods.speed = D.spd * (0.95 + Math.random() * 0.1);
    rig.bodies.forEach(function (b) { b.collisionFilterGroup = 4; b.collisionFilterMask = 1 | 2 | 4; }); // bumps into players, citizens and other monsters
    var tc = new S.T.Color(D.c), recol = function (mt) { mt = mt.clone(); if (mt.color) mt.color.lerp(tc, mt.map ? 0.55 : 0.85); if (mt.emissive && D.e) mt.emissive.setHex(D.e); return mt; };
    rig.meshes.forEach(function (m) { m.traverse(function (o) { if (!o.material || o.isSprite) return; o.material = Array.isArray(o.material) ? o.material.map(recol) : recol(o.material); }); });
    if (rig.setBulk) rig.setBulk(D.bulk); rig.meshes.forEach(function (m) { m.scale.multiplyScalar(D.sc); });
    var mb = { k: k, rig: rig, hp: D.hp * mul, hp0: D.hp * mul, dmg: D.dmg * (1 + (mul - 1) * 0.6), cd: 1 + Math.random(), cd2: 2 + Math.random() * 3, inp: {} };
    mobAcc(mb); if (rig.sync) rig.sync(S.now || 0, null); return mb;
  }
  function killMobRig(mb) { if (mb.gone) return; mb.gone = true; if (mb.orbit) S.scene.remove(mb.orbit); try { mb.rig.dispose(); } catch (e) { } }
  function startWave(list) {
    var CY = S.city; CY.waveN = (CY.waveN || 0) + 1; var n = CY.waveN, mul = 1 + (n - 1) * 0.14, pool = MOBPOOL.filter(function (p) { return p[0] <= n; }).map(function (p) { return p[1]; }).filter(function (k) { return !MOB[k].boss; });
    var cnt = Math.min(11, 2 + n + ((Math.random() * 2) | 0)), kinds = [], sides = n >= 4 ? [-1, 1] : [Math.random() < 0.5 ? -1 : 1];
    for (var i = 0; i < cnt; i++) kinds.push(rnd(pool.slice(-3)));
    if (n % 3 === 0) kinds[0] = n >= 8 ? 'cosmique' : 'cyclope'; if (n >= 10) kinds[1] = 'cosmique';
    var mobs = kinds.map(function (k, i) { var sd = sides[i % sides.length]; return spawnMob(k, sd * (76 + Math.random() * 5), -40 + Math.random() * 80, mul); });
    var names = {}; kinds.forEach(function (k) { names[MOB[k].n] = (names[MOB[k].n] || 0) + 1; });
    var desc = Object.keys(names).map(function (k) { return names[k] + ' ' + k.toLowerCase() + (names[k] > 1 && k.slice(-1) !== 's' ? 's' : ''); }).join(', ');
    CY.wave = { mobs: mobs, t0: S.now, deaths: 0, maxD: 1 + Math.floor(n / 3), cw: CY.res && CY.res.crys > 0, n: n, desc: desc }; CY.warned = false;
    if (CY.wave.cw) { CY.res.crys--; news('armes en cristal distribuées !'); }
    if (H().center) H().center('VAGUE ' + n + ' : ' + desc.toUpperCase()); if (H().sfx) { H().sfx('airhorn'); H().sfx('growl'); if (kinds.some(function (k) { return MOB[k].boss; })) H().sfx('howl'); } news('vague ' + n + ' : ' + desc + (sides.length > 1 ? ' (des deux côtés !)' : ''));
    list.forEach(function (o) { if (o.driving || o.L.monster || o.L.dead) return; start(o, 'defend', null, list); bubble(o, rnd(['TOUS ENSEMBLE !', 'Protégez la ville !', 'Aux armes !', 'On les repousse !', 'Tenez la ligne !', o.L.ven ? 'Pour ' + o.L.venFor + ' !' : 'À l\'attaque !']), 2.5); });
  }
  // ROAMING MONSTERS: between raids, a few beasts prowl the resource zone and jump on gatherers
  function roamStep(list, dt, t, me) {
    var CY = S.city; CY.roam = CY.roam || []; if (!CY.roamT) CY.roamT = S.now + 45;
    var n = CY.waveN || 0, cap = Math.min(4, 1 + Math.floor(n / 2));
    if (!CY.wave && t > CY.roamT && CY.roam.length < cap) { CY.roamT = t + 30 + Math.random() * 25;
      var pool = n < 2 ? ['loup', 'gobelin'] : n < 4 ? ['loup', 'gobelin', 'leopard'] : ['loup', 'leopard', 'mutant', 'gobelin'], kk = rnd(pool), mb = spawnMob(kk, -78 + Math.random() * 156, 85, 1 + n * 0.1);
      mb.home = { x: mb.rig.position().x, z: 78 }; CY.roam.push(mb); news('un ' + MOB[kk].n.toLowerCase() + ' rôde dans la zone des ressources'); }
    var alive = list.filter(function (o) { return !o.driving && !o.L.dead && !o.L.monster; });
    CY.roam = CY.roam.filter(function (mb) {
      if (mb.gone) return false; var rig = mb.rig, p = mobPos(mb), D = MOB[mb.k], inp = { moveX: 0, moveZ: 0 };
      if (mb.hp <= 0 || p.y < -15) { if (!mb.dead) { mb.dead = true; mb.deadT = t; rig.knock(99); CY.res.food += 2; vibe(1, 'monstre errant abattu'); if (mb.by) { mb.by.L.kills = (mb.by.L.kills || 0) + 1; xp(mb.by, 3); bubble(mb.by, 'Et un de moins !', 2); } }
        if (t - mb.deadT > 4 || p.y < -15) { killMobRig(mb); return false; } rig.update(inp, dt, t); return true; }
      var tg = null, bd = 12; alive.forEach(function (o) { var q = o.rig.position(), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd && q.z > 56) { bd = d; tg = o; } });
      if (me) { var mq = me.position(), md = Math.hypot(mq.x - p.x, mq.z - p.z); if (md < bd) { bd = md; tg = { rig: me, me: true }; } }
      mb.cd -= dt; mb.cd2 -= dt;
      if (rig.knocked <= 0) {
        if (tg) { var q = tg.rig.position(), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1; rig.faceYaw = Math.atan2(dx, dz); rig.mods.speed = D.spd;
          if (d > 1.35) { var s = steer({ rig: rig }, q.x, q.z, 1); inp.moveX = s.moveX; inp.moveZ = s.moveZ; }
          if (D.leap && d > 3 && d < 8 && mb.cd2 <= 0 && rig.grounded) { mb.cd2 = 3; rig.addVel(new CANNON.Vec3(dx / d * 9, 6, dz / d * 9)); rig.airT = 0.3; }
          if (d < 1.7 && mb.cd <= 0) { mb.cd = 1.4; inp.punch = true; var f = 6 + mb.dmg * 3, v = new CANNON.Vec3(dx / d * f, 4 + mb.dmg * 2, dz / d * f); if (H().sfx) H().sfx('growl');
            if (tg.me) { if (window.__botHitMe) window.__botHitMe({ name: D.n, rig: null }, v); }
            else if (tg.rig.applyHit(v, 0.8 + mb.dmg * 0.3)) { tg.L.hp = Math.max(1, (tg.L.hp || 3) - mb.dmg); vibe(-0.3, 'habitant attaqué'); if (tg.carry) dropCarry(tg); if (tg.L.hp <= 1 && !tg.L.weapon) { bubble(tg, 'Au secours, un ' + D.n.toLowerCase() + ' !', 2.5); end(tg); } } } }
        else { if (!mb.wt || Math.hypot(mb.wt.x - p.x, mb.wt.z - p.z) < 1.5 || (mb.wtT -= dt) < 0) { mb.wt = { x: -78 + Math.random() * 156, z: 69 + Math.random() * 16 }; mb.wtT = 12; }
          rig.mods.speed = D.spd * 0.45; rig.faceYaw = null; var s2 = steer({ rig: rig }, mb.wt.x, mb.wt.z, 1); inp.moveX = s2.moveX; inp.moveZ = s2.moveZ; } }
      // gatherers defend themselves (weapons hit hard, bare fists barely tickle)
      alive.forEach(function (o) { if (o.L.act !== 'gather' && o.L.act !== 'defend') return; var q = o.rig.position(), d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 2.1 || o.rig.knocked > 0) return; o.L.rcd = (o.L.rcd || 0) - dt; if (o.L.rcd > 0) return;
        var Wp = o.L.weapon ? WEAP[o.L.weapon] : null; o.L.rcd = (Wp ? Wp.cd : 0.9) + Math.random() * 0.4; o.rig.faceYaw = Math.atan2(p.x - q.x, p.z - q.z); mb.by = o; hurtMob(mb, o.rig.forward(), (Wp ? Wp.dmg : 0.4) * (1 + rankOf(o) * 0.2)); setTimeout(function () { if (o.rig) o.rig.faceYaw = null; }, 400); });
      rig.update(inp, dt, t); return true;
    });
    if (me && me.punchT > 0.15 && !(S.mePunchCdR > t)) { var cp = me.chestPosition(); CY.roam.forEach(function (mb) { if (!mb.gone && mb.hp > 0) { var mp = mb.rig.chestPosition(); if (Math.hypot(mp.x - cp.x, mp.z - cp.z) < 1.9 && Math.abs(mp.y - cp.y) < 1.6) { hurtMob(mb, me.forward(), 1.5); S.mePunchCdR = t + 0.3; } } }); }
  }
  // poor, patched-up clothes for the first settlers
  function poorLook(i) {
    var h = (i * 2654435761) >>> 0, pk = function (a, sh) { return a[(h >>> sh) % a.length]; };
    var L = window.Rig.defaultLook(0x8a7a5a, 'settler' + i);
    L.top = pk(['tshirt', 'debardeur', 'chemise', 'tshirt'], 2); L.topC = pk([0x8a7a5a, 0x6a6458, 0x7a5a3a, 0x9a8a6a, 0x5a5a50], 5);
    L.bot = pk(['cargo', 'short', 'jogging'], 8); L.botC = pk([0x5a4a36, 0x4a4438, 0x6a5a44], 11);
    L.shoe = pk(['bottes', 'bottes', 'baskets'], 13); L.shoeC = pk([0x4a3a2a, 0x3a3028, 0x6a5a48], 15);
    L.hat = pk(['aucun', 'aucun', 'bonnet', 'chapeau_paille'], 17); L.hatC = 0x7a6a4a; L.acc = pk(['aucun', 'aucun', 'sacoche', 'sac'], 19);
    L.beard = pk(['legere', 'legere', 'barbe', 'aucune'], 21); L.eyes = pk(['fatigue', 'normal', 'fatigue'], 23);
    return L;
  }
  function waveStep(list, dt, t, me) {
    var CY = S.city, W = CY.wave;
    if (!W && !CY.funeral && !CY.warned && t > CY.waveT - 12) { CY.warned = true; if (H().center) H().center('LA SIRÈNE SONNE : VAGUE ' + ((CY.waveN || 0) + 1) + ' DANS 10 S'); if (H().sfx) H().sfx('airhorn'); news('les éclaireurs signalent des monstres, préparez-vous'); }
    if (!W) return;
    var alive = list.filter(function (o) { return !o.driving && !o.L.dead && !o.L.monster; }), now = performance.now() / 1000;
    W.mobs.forEach(function (mb) {
      if (mb.gone) return; var rig = mb.rig, p = mobPos(mb), D = MOB[mb.k], inp = { moveX: 0, moveZ: 0 };
      if (mb.hp <= 0 || p.y < -15) { if (!mb.dead) { mb.dead = true; mb.deadT = t; rig.knock(99); } if (t - mb.deadT > 4 || p.y < -15) { var dp = mobPos(mb); for (var i = 0; i < 6; i++) if (H().pop) H().pop({ x: dp.x + (Math.random() - 0.5), y: dp.y + Math.random(), z: dp.z + (Math.random() - 0.5) }, D.c); killMobRig(mb); return; } rig.update(inp, dt, t); return; }
      var tg = null, bd = 1e9; alive.forEach(function (o) { var q = o.rig.position(), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; tg = o; } });
      if (me) { var mq = me.position(), md = Math.hypot(mq.x - p.x, mq.z - p.z); if (md < bd * 1.15) { bd = md; tg = { rig: me, me: true }; } }
      mb.cd -= dt; mb.cd2 -= dt;
      if (tg && rig.knocked <= 0) { var q = tg.rig.position(), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1; rig.faceYaw = Math.atan2(dx, dz);
        if (d > 1.35) { var s = steer({ rig: rig }, q.x, q.z, 1); inp.moveX = s.moveX; inp.moveZ = s.moveZ; }
        if (D.leap && d > 3 && d < 8 && mb.cd2 <= 0 && rig.grounded) { mb.cd2 = 3; rig.addVel(new CANNON.Vec3(dx / d * 9, 6, dz / d * 9)); rig.airT = 0.3; if (H().sfx) H().sfx('growl'); }
        if (D.blink && mb.cd2 <= 0 && d > 6) { mb.cd2 = 6; if (H().pop) H().pop({ x: p.x, y: p.y + 1, z: p.z }, 0xff6aff); rig.respawn({ x: q.x - dx / d * 2.5, y: q.y + 0.3, z: q.z - dz / d * 2.5 }, rig.faceYaw); if (H().pop) H().pop({ x: q.x, y: q.y + 1, z: q.z }, 0x6ad0ff); if (H().sfx) H().sfx('whoosh'); }
        if (d < 1.7 + (D.boss ? 0.5 : 0) && mb.cd <= 0) { mb.cd = D.boss ? 1.8 : 1.2; inp.punch = true; var f = 6 + mb.dmg * 3, v = new CANNON.Vec3(dx / d * f, 4 + mb.dmg * 2.5, dz / d * f);
          if (tg.me) { if (window.__botHitMe) window.__botHitMe({ name: D.n, rig: null }, v); }
          else if (tg.rig.applyHit(v, 0.8 + mb.dmg * 0.4)) { tg.L.hp = (tg.L.hp || 3) - mb.dmg; if (H().sfx) H().sfx('hit'); vibe(-0.4, 'habitant blessé'); if (tg.L.hp <= 0) { if (W.deaths < W.maxD && Math.random() < (hasB('hopital') ? 0.3 : 0.6)) die(tg, list); else { tg.L.hp = 1; bubble(tg, 'Je suis blessé !', 2); } } }
          if (D.boss && H().pop) for (var sw = 0; sw < 8; sw++) H().pop({ x: p.x + Math.cos(sw) * 1.5, y: 0.3, z: p.z + Math.sin(sw) * 1.5 }, 0xc8b8a0); } }
      if (D.fire && H().pop && Math.random() < dt * 4) { var hp9 = rig.headPosition(); H().pop({ x: hp9.x, y: hp9.y + 0.3, z: hp9.z }, Math.random() < 0.5 ? 0xff6a00 : 0xffd23f); }
      if (mb.orbit) { var cp9 = rig.chestPosition(); mb.orbit.position.set(cp9.x, cp9.y, cp9.z); mb.orbit.rotation.y = now * 2.5; }
      rig.update(inp, dt, t);
    });
    // the player can punch monsters (ragdoll knockback + damage)
    if (me && me.punchT > 0.15 && !(S.mePunchCd > t)) { var cp = me.chestPosition(); W.mobs.forEach(function (mb) { if (!mb.gone && mb.hp > 0) { var mp = mb.rig.chestPosition(); if (Math.hypot(mp.x - cp.x, mp.z - cp.z) < 1.9 && Math.abs(mp.y - cp.y) < 1.6) { hurtMob(mb, me.forward(), 1.5); S.mePunchCd = t + 0.3; if (mb.hp <= 0) { vibe(2, 'le héros tue un monstre'); S.city.treasury += 2; } } } }); }
    if (W.mobs.every(function (m) { return m.dead || m.gone; }) && !W.over) { W.over = true; var wn = W.n; CY.waveT = t + Math.max(75, 190 - wn * 12);
      if (H().center) H().center('VAGUE ' + wn + ' REPOUSSÉE !'); if (H().sfx) H().sfx('finish'); news('la ville repousse la vague ' + wn + ' (prochaine dans ' + Math.round(CY.waveT - t) + ' s)');
      list.forEach(function (o) { if (o.L.act === 'defend') { end(o); o.L.mood = Math.min(1, (o.L.mood || 0) + 0.4); bubble(o, rnd(['On a gagné !', 'Ensemble on est plus forts', 'Bien joué l\'équipe !', 'Ils reviendront plus nombreux...']), 2.5); } list.forEach(function (p2) { if (p2 !== o) aff(o, p2, 0.05); }); });
      var loot = { crys: 1 + Math.floor(wn / 2), mat: 4 + wn * 2, food: 2 + wn }; CY.treasury += 10 + wn * 4; vibe(10, 'victoire'); CY.res.crys += loot.crys; CY.res.mat += loot.mat; CY.res.food += loot.food; news('butin : ' + loot.crys + ' cristaux, ' + loot.mat + ' matériaux, ' + loot.food + ' viande');
      setTimeout(function () { if (S && S.city && S.city.wave === W) { W.mobs.forEach(killMobRig); S.city.wave = null; if (S.city.funeral0 && S.city.funeral0.length) startFuneral(S.bots); } }, 4500); }
  }
  function hurtMob(mb, f, dmg) { if (mb.hp <= 0 || mb.gone) return; var D = MOB[mb.k]; mb.hp -= dmg; var res = D.boss ? 0.35 : D.bulk > 1 ? 0.6 : 1; mb.rig.applyHit(new CANNON.Vec3(f.x * 7 * res, 3.5 * res, f.z * 7 * res), mb.hp <= 0 ? 99 : (D.boss ? 0.25 : 0.55)); var p = mb.rig.chestPosition(); if (H().pop) H().pop({ x: p.x, y: p.y + 0.3, z: p.z }, 0xb84aff); if (H().sfx) H().sfx('punch');
    if (mb.hp <= 0) { if (H().sfx) H().sfx(D.boss ? 'boom' : 'knock'); if (D.boss) { if (H().center) H().center(D.n.toUpperCase() + ' EST TOMBÉ !'); news('le ' + D.n.toLowerCase() + ' est vaincu'); vibe(5, 'boss vaincu'); } } }
  function die(o, list) {
    var W = S.city.wave; if (W) W.deaths++; o.L.dead = true; vibe(-12, 'mort'); bubble(o, rnd(['Argh... dites à ma mère que...', 'Je... ne peux plus...', 'Protégez la ville...']), 3); if (H().sfx) H().sfx('buzzer');
    setTimeout(function () { if (!S || !o.L.dead) return; o.driving = true; o.rig.setVisible(false); o.rig.respawn({ x: -76 + S.bots.indexOf(o) * 2, y: -39, z: -62 }, 0); }, 1800);
    if (o.L.spouse) { var sp9 = o.L.spouse; sp9.L.spouse = null; sp9.L.ven = Math.max(sp9.L.ven || 0, 0.5); sp9.L.venFor = o.name.split(' ')[0]; sp9.L.loy = Math.max(0, (sp9.L.loy || 0.6) - 0.2); bubble(sp9, 'MON AMOUR !! NON !!', 3); o.L.spouse = null; }
    if (o.L.bff) { o.L.bff.L.loy = Math.max(0, (o.L.bff.L.loy || 0.6) - 0.15); bubble(o.L.bff, 'Pas toi... pas mon meilleur ami...', 3); o.L.bff.L.bff = null; o.L.bff = null; }
    S.bots.forEach(function (q) { if (q !== o && aff(q, o) > 0.35) q.L.loy = Math.max(0, (q.L.loy || 0.6) - 0.05); });
    (S.city.funeral0 = S.city.funeral0 || []).push(o); news(o.name.split(' ')[0] + ' est mort en défendant la ville');
    var fr = list.filter(function (q) { return q !== o && !q.L.dead; }).sort(function (a, b) { return aff(o, b) - aff(o, a); })[0]; if (fr && Math.random() < 0.7) { fr.L.ven = 0.35; fr.L.venFor = o.name.split(' ')[0]; bubble(fr, 'NOOON ! ' + fr.L.venFor + ' !!', 3); }
  }
  function startFuneral(list) {
    var CY = S.city, dead = CY.funeral0 || []; CY.funeral0 = null; if (!dead.length) return;
    if (!CY.cem) { CY.cem = true; placePiece({ s: [12, 0.1, 16], p: [-73, 0.05, -38], c: 0x4a6a3a, tex: 'grass', nob: 1 }); [[-79, -38, 0.15, 16], [-67, -38, 0.15, 16], [-73, -46, 12, 0.15], [-73, -30, 12, 0.15]].forEach(function (q) { placePiece({ s: [q[2], 1, q[3]], p: [q[0], 0.5, q[1]], c: 0x2a2a2a, nob: 1 }); }); label('CIMETIÈRE', -66.8, 2.2, -38, Math.PI / 2, '#2a2a2a'); }
    var gx = -72, gz0 = null;
    dead.forEach(function (o) { var k = CY.graves.length, gz = -44 + (k % 6) * 2.6, gxx = gx - Math.floor(k / 6) * 3.2; if (gz0 == null) gz0 = gz; placePiece({ s: [0.9, 1.3, 0.25], p: [gxx, 0.65, gz], c: 0x9a9a9a, tex: 'concrete' }); placePiece({ s: [1, 0.1, 2], p: [gxx + 1.2, 0.05, gz], c: 0x5a3a2a, nob: 1 }); label(o.name.split(' ')[0], gxx - 0.15, 1.5, gz, Math.PI / 2, '#555'); CY.graves.push(o.name); });
    CY.funeral = { who: dead, x: gx + 2, z: gz0, end: S.now + 22 }; var nm = dead.map(function (o) { return o.name.split(' ')[0]; }).join(', ');
    if (H().center) H().center('ENTERREMENT : ' + nm.toUpperCase()); news('adieu ' + nm);
    list.forEach(function (q, i) { if (dead.indexOf(q) >= 0 || q.driving || q.L.monster) return; start(q, 'funeral', null, list); var a = (i / list.length) * Math.PI - Math.PI / 2; q.L.tgt = { x: gx + 3 + Math.cos(a) * 3, z: gz0 + Math.sin(a) * 3 }; });
  }
  var NEWCOMERS = ['Léa', 'Hugo', 'Inès', 'Malik', 'Chloé', 'Yanis', 'Sarah', 'Théo', 'Nora', 'Rayan', 'Jade', 'Lucas'];
  function funeralEnd(list) { var F = S.city.funeral; S.city.funeral = null; list.forEach(function (q) { if (q.L.act === 'funeral') end(q); });
    F.who.forEach(function (o, j) { setTimeout(function () { if (!S) return; o.L.dead = false; o.L.hp = 3; o.driving = false; o.rig.respawn({ x: 0, y: 0.3, z: 4 }, 0); o.rig.setVisible(true);
      var nn = rnd(NEWCOMERS); o.name = nn + ' ' + rnd(['Martin', 'Bernard', 'Durand', 'Petit', 'Moreau', 'Laurent', 'Garcia', 'Roux']); o.L.ven = 0; o.L.anger = 0; o.L.money = 5; o.L.xp = 0; o.L.kills = 0; o.L.loy = 0.6; o.L.spouse = null; o.L.bff = null; o.L.weapon = null; if (o.weapMesh && o.weapMesh.parent) o.weapMesh.parent.remove(o.weapMesh); bubble(o, 'Bonjour, je viens m\'installer ici.', 3); news('un nouvel habitant arrive : ' + nn); }, 30000 + j * 8000); }); }
  // ======================= SOCIETY: ranks, loyalty, love, friendship, gifted children, weapons =======================
  var RANKS = { civ: ['Habitant', 'Apprenti', 'Compagnon', 'Maître', 'Notable'], mil: ['Recrue', 'Soldat', 'Sergent', 'Capitaine', 'Commandant'] }, RANK_XP = [0, 6, 18, 40, 80];
  function rankOf(o) { var x = o.L.xp || 0, r = 0; for (var i = 0; i < RANK_XP.length; i++) if (x >= RANK_XP[i]) r = i; return r; }
  function rankName(o) { return RANKS[(o.L.kills || 0) >= 3 ? 'mil' : 'civ'][rankOf(o)]; }
  function rankK(o) { return 1 + rankOf(o) * 0.15; }
  function xp(o, n) { if (!o || !o.L) return; var r0 = rankOf(o), mil0 = (o.L.kills || 0) >= 3; o.L.xp = (o.L.xp || 0) + n; var r1 = rankOf(o);
    if (r1 > r0) { var nm = rankName(o); bubble(o, 'Promu ' + nm + ' !', 3); news(o.name.split(' ')[0] + ' devient ' + nm.toLowerCase()); if (H().sfx) H().sfx('kaching'); var p = o.rig.headPosition(); for (var i = 0; i < 6; i++) if (H().pop) H().pop({ x: p.x, y: p.y + 0.5 + i * 0.15, z: p.z }, 0xffd23f); o.L.loy = Math.min(1, (o.L.loy || 0.6) + 0.1); } }
  function loyName(o) { var l = o.L.loy == null ? 0.6 : o.L.loy; return l > 0.8 ? 'dévoué' : l > 0.5 ? 'loyal' : l > 0.25 ? 'hésitant' : 'rebelle'; }
  function friendName(a, b) { var f = aff(a, b); return a.L.spouse === b ? 'en couple' : f > 0.8 ? 'meilleurs amis' : f > 0.6 ? 'amis proches' : f > 0.35 ? 'amis' : f < -0.4 ? 'ennemis' : 'connaissances'; }
  // ---- weapons: the armory turns materials (and crystals) into gear; a gun-free medieval-ish arsenal ----
  var WEAP = { epee: { n: 'épée', mat: 6, crys: 0, dmg: 1.5, cd: 0.6 }, lance: { n: 'lance', mat: 5, crys: 0, dmg: 1.3, cd: 0.6, reach: 2.8 }, marteau: { n: 'marteau', mat: 9, crys: 0, dmg: 2.1, cd: 1.0 },
    arc: { n: 'arc', mat: 4, crys: 0, dmg: 1.0, cd: 1.1, range: 13 }, cristal: { n: 'épée de cristal', mat: 4, crys: 2, dmg: 2.4, cd: 0.55 } };
  function weaponMesh(o, k) { var T = S.T, RP = window.Rig.P, arm = o.rig.meshes[RP.lArmR], g = new T.Group(), L = function (c, e) { return new T.MeshLambertMaterial({ color: c, emissive: e || 0 }); };
    function bx(w, h, d, x, y, z, m) { var b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; }
    if (k === 'epee' || k === 'cristal') { bx(0.04, 0.12, 0.04, 0, 0, 0, L(0x5a3a1a)); bx(0.16, 0.03, 0.05, 0, -0.07, 0, L(0x8a8a8a)); bx(0.05, 0.62, 0.02, 0, -0.4, 0, k === 'cristal' ? L(0xd08aff, 0x6a20aa) : L(0xd8dde4)); }
    else if (k === 'lance') { bx(0.035, 1.5, 0.035, 0, -0.3, 0, L(0x7a5a3a)); var tip = new T.Mesh(new T.ConeGeometry(0.06, 0.22, 4), L(0xc8ccd2)); tip.position.y = -1.15; tip.rotation.x = Math.PI; g.add(tip); }
    else if (k === 'marteau') { bx(0.04, 0.7, 0.04, 0, -0.3, 0, L(0x6a4a2a)); bx(0.26, 0.16, 0.16, 0, -0.65, 0, L(0x6a6e74)); }
    else if (k === 'arc') { var bow = new T.Mesh(new T.TorusGeometry(0.42, 0.025, 4, 12, Math.PI), L(0x8a5a2a)); bow.rotation.z = Math.PI / 2; bow.position.y = -0.2; g.add(bow); bx(0.005, 0.84, 0.005, -0.0, -0.2, 0, L(0xeeeeee)); }
    g.position.set(0, -0.15, 0.06); g.rotation.x = -1.2; arm.add(g); o.weapMesh = g; }
  function giveWeapon(o, k) { if (o.weapMesh && o.weapMesh.parent) o.weapMesh.parent.remove(o.weapMesh); o.L.weapon = k; weaponMesh(o, k); }
  // ---- gifted children: they grow and slowly cultivate a mini power they fire whenever they choose ----
  var KIDPOW = { foudre: 'mini-foudre', bourrasque: 'mini-bourrasque', bouclier: 'bulle protectrice', soin: 'vague de soin' }, KIDNAMES = ['Lou', 'Noé', 'Mia', 'Tom', 'Zoé', 'Léo', 'Lina', 'Sacha', 'Nina', 'Eden'];
  function kidInit(bb) { bb.name = rnd(KIDNAMES); bb.age = 0; bb.pow = rnd(Object.keys(KIDPOW)); bb.ch = 0; var T = S.T; bb.orb = new T.Mesh(new T.OctahedronGeometry(0.12, 0), new T.MeshBasicMaterial({ color: { foudre: 0x6ad0ff, bourrasque: 0x7dff6a, bouclier: 0x3a8aff, soin: 0xff7ad0 }[bb.pow] })); bb.g.add(bb.orb); bb.orb.position.y = 1.05;
    news('naissance de ' + bb.name + ', enfant de ' + bb.mom.name.split(' ')[0] + ' et ' + bb.dad.name.split(' ')[0] + ' (don : ' + KIDPOW[bb.pow] + ')'); vibe(5, 'naissance'); }
  function kidUse(bb, why) { var CY = S.city, p = bb.g.position, W = CY && CY.wave, T = S.T; bb.ch = 0; if (H().center) H().center(bb.name.toUpperCase() + ' : ' + KIDPOW[bb.pow].toUpperCase() + ' !'); if (H().sfx) H().sfx(bb.pow === 'foudre' ? 'boom' : 'wow');
    for (var i = 0; i < 16; i++) { var a = i / 16 * TAU; if (H().pop) H().pop({ x: p.x + Math.cos(a) * 1.5, y: p.y + 0.6, z: p.z + Math.sin(a) * 1.5 }, bb.orb.material.color.getHex()); }
    var live = W ? W.mobs.filter(function (m) { return !m.dead && !m.gone; }) : [];
    if (bb.pow === 'foudre') { var tg = null, bd = 16; live.forEach(function (m) { var q = mobPos(m), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; tg = m; } }); if (tg) { var q2 = tg.rig.chestPosition(), bolt = new T.Mesh(new T.BoxGeometry(0.15, 30, 0.15), new T.MeshBasicMaterial({ color: 0xbfe8ff })); bolt.position.set(q2.x, q2.y + 15, q2.z); S.scene.add(bolt); setTimeout(function () { if (S) S.scene.remove(bolt); }, 250); hurtMob(tg, { x: 0, z: 0 }, 5); } }
    else if (bb.pow === 'bourrasque') live.forEach(function (m) { var q = mobPos(m), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1; if (d < 8) hurtMob(m, { x: dx / d * 2.2, z: dz / d * 2.2 }, 1); });
    else if (bb.pow === 'bouclier') [bb.mom, bb.dad].forEach(function (pa) { if (pa.rig.mods) { pa.rig.mods.shield = true; setTimeout(function () { if (pa.rig.mods) pa.rig.mods.shield = false; }, 5000); bubble(pa, 'Merci mon trésor !', 2.5); } });
    else S.bots.forEach(function (q) { var qp = q.rig.position(); if (Math.hypot(qp.x - p.x, qp.z - p.z) < 9 && !q.L.dead) { q.L.hp = 3; q.L.anger = Math.max(0, q.L.anger - 0.3); } });
    news(bb.name + ' utilise son don (' + KIDPOW[bb.pow] + ')' + (why ? ' ' + why : '')); xp(bb.mom, 1); xp(bb.dad, 1); }
  function kidStep(dt, t) { (S.babies || []).forEach(function (bb) { if (!bb.name) kidInit(bb); bb.age += dt; var sc = Math.min(1.6, 1 + bb.age / 150); bb.g.scale.setScalar(sc);
      var hap = S.city ? S.city.happy : 50; bb.ch = Math.min(1, bb.ch + dt / (110 - hap * 0.5)); bb.orb.scale.setScalar(0.3 + bb.ch * 1.2); bb.orb.rotation.y += dt * 3; bb.orb.position.y = 1.05 + Math.sin(t * 3) * 0.06;
      if (bb.ch >= 1) { var W = S.city && S.city.wave, p = bb.g.position, near = W && W.mobs.some(function (m) { if (m.dead || m.gone) return false; var q = mobPos(m); return Math.hypot(q.x - p.x, q.z - p.z) < 12; });
        var hurt = [bb.mom, bb.dad].some(function (pa) { return (pa.L.hp || 3) < 2; });
        if (near) kidUse(bb, 'pour repousser les monstres'); else if (hurt && bb.pow === 'soin') kidUse(bb, 'pour soigner ses parents'); else if (!W && Math.random() < dt * 0.01) kidUse(bb, 'pour s\'amuser'); } }); }
  // ---- the social tick: loyalty, promotions, love, friendship rituals, donations, armory ----
  function societyStep(list, dt, t) {
    var CY = S.city; kidStep(dt, t); CY.sT = (CY.sT || 0) + dt; if (CY.sT < 1) return; CY.sT = 0;
    var alive = list.filter(function (o) { return !o.L.dead && !o.L.away; });
    alive.forEach(function (o) { var L = o.L; if (L.loy == null) L.loy = 0.55 + Math.random() * 0.2;
      L.loy = Math.max(0, Math.min(1, L.loy + (CY.happy - 50) / 50 * 0.004 + (CY.fest ? 0.01 : 0) - (L.hunger > 0.85 ? 0.006 : 0)));
      if (L.act === 'work' || L.act === 'chantier' || L.act === 'gather') xp(o, 0.05);
      if (L.loy > 0.85 && L.money > 20 && Math.random() < 0.01) { var don = Math.round(L.money * 0.3); L.money -= don; CY.treasury += don; bubble(o, 'Je fais un don à la ville', 2.5); news(o.name.split(' ')[0] + ' (' + rankName(o).toLowerCase() + ') donne ' + don + ' pièces'); }
      if (L.loy < 0.2 && CY.treasury > 20 && Math.random() < 0.006 && !hasB('police')) { var vol = Math.round(CY.treasury * 0.15); CY.treasury -= vol; L.money += vol; L.loy += 0.05; news('scandale : ' + o.name.split(' ')[0] + ' a détourné ' + vol + ' pièces'); vibe(-4, 'détournement'); list.forEach(function (q) { if (q !== o) aff(q, o, -0.2); }); } });
    // love: a strong bond may turn into a couple; a broken one splits
    if (Math.random() < 0.08) { var single = alive.filter(function (o) { return !o.L.spouse && !o.driving; }); for (var i = 0; i < single.length; i++) for (var j = i + 1; j < single.length; j++) { var a = single[i], b = single[j]; if (aff(a, b) > 0.55 && Math.random() < 0.15) { a.L.spouse = b; b.L.spouse = a; news(a.name.split(' ')[0] + ' et ' + b.name.split(' ')[0] + ' sont amoureux'); bubble(a, 'Je crois que je t\'aime...', 3); bubble(b, 'Moi aussi !', 3); vibe(3, 'nouveau couple'); i = j = 1e9; } } }
    alive.forEach(function (o) { var sp = o.L.spouse; if (!sp) return; if (sp.L.dead || aff(o, sp) < 0.1) { if (!sp.L.dead) { news('rupture entre ' + o.name.split(' ')[0] + ' et ' + sp.name.split(' ')[0]); bubble(o, 'C\'est fini entre nous.', 3); o.L.anger = Math.min(1, o.L.anger + 0.3); sp.L.spouse = null; } o.L.spouse = null; return; }
      var a0 = o.rig.position(), b0 = sp.rig.position(); if (Math.hypot(a0.x - b0.x, a0.z - b0.z) < 2.5) { aff(o, sp, 0.004); if (Math.random() < 0.15 && H().pop) H().pop({ x: (a0.x + b0.x) / 2, y: a0.y + 1.2, z: (a0.z + b0.z) / 2 }, 0xff4f8a); } });
    // platonic friendship: best friends pledge, meet up, cover each other in fights
    alive.forEach(function (o) { if (o.L.bff && (o.L.bff.L.dead || aff(o, o.L.bff) < 0.5)) o.L.bff = null; if (o.L.bff) return; var best = null, bv = 0.8; alive.forEach(function (q) { if (q !== o && q !== o.L.spouse && aff(o, q) > bv) { bv = aff(o, q); best = q; } });
      if (best && !best.L.bff) { o.L.bff = best; best.L.bff = o; news(o.name.split(' ')[0] + ' et ' + best.name.split(' ')[0] + ' font un pacte d\'amitié'); bubble(o, 'Amis pour la vie ?', 3); bubble(best, 'Pour la vie !', 3); } });
    // armory: once the city has some stock, forge weapons and hand them out (crystal blades for the best)
    CY.armT = (CY.armT || 0) + 1; if (CY.armT > 12 && CY.res) { CY.armT = 0; var unarmed = alive.filter(function (o) { return !o.L.weapon && !o.driving && !o.L.monster; }).sort(function (a, b) { return (b.L.xp || 0) - (a.L.xp || 0); });
      if (unarmed.length && CY.res.mat > 18) { var o2 = unarmed[0], k = CY.res.crys >= 4 && rankOf(o2) >= 2 ? 'cristal' : rnd(['epee', 'lance', 'arc', 'marteau']), W2 = WEAP[k];
        if (CY.res.mat >= W2.mat && CY.res.crys >= W2.crys) { CY.res.mat -= W2.mat; CY.res.crys -= W2.crys; giveWeapon(o2, k); bubble(o2, 'L\'armurerie me donne un' + (k === 'epee' || k === 'cristal' || k === 'lance' ? 'e ' : ' ') + W2.n + ' !', 3); news('armurerie : ' + W2.n + ' pour ' + o2.name.split(' ')[0]); CY.armed = (CY.armed || 0) + 1; } } }
  }
  // ======================= THE NEW QUARTER: 18 plots, the style follows the city's wealth =======================
  var STYLES = [
    { k: 'bois', n: 'cabane en bois', cost: 12, mat: 10, crys: 0 }, { k: 'tole', n: 'atelier en tôle', cost: 18, mat: 14, crys: 0 },
    { k: 'moderne', n: 'immeuble moderne', cost: 40, mat: 24, crys: 0 }, { k: 'hauss', n: 'immeuble haussmannien', cost: 60, mat: 32, crys: 0 },
    { k: 'gothique', n: 'chapelle gothique', cost: 85, mat: 38, crys: 1 }, { k: 'futur', n: 'tour futuriste', cost: 120, mat: 44, crys: 3 }];
  var EXPLOTS = []; [-14, -28, -42].forEach(function (z) { [-36, -24, -12, 12, 24, 36].forEach(function (x) { EXPLOTS.push({ x: x, z: z }); }); });
  function stylePieces(k, x, z) {
    var P = [], add = function (s, p, c, tex, o) { var q = { s: s, p: p, c: c, tex: tex }; if (o) for (var kk in o) q[kk] = o[kk]; P.push(q); };
    function walls(w, d, y0, h, c, tex, door) { add([w, h, 0.3], [x, y0 + h / 2, z + d / 2], c, tex); add([0.3, h, d], [x - w / 2, y0 + h / 2, z], c, tex); add([0.3, h, d], [x + w / 2, y0 + h / 2, z], c, tex);
      if (door) { var g = (w - 1.6) / 2; add([g, h, 0.3], [x - w / 2 + g / 2, y0 + h / 2, z - d / 2], c, tex); add([g, h, 0.3], [x + w / 2 - g / 2, y0 + h / 2, z - d / 2], c, tex); if (y0 + h > 2.4) add([1.6, h - 2.2, 0.3], [x, y0 + 2.2 + (h - 2.2) / 2, z - d / 2], c, tex); }
      else add([w, h, 0.3], [x, y0 + h / 2, z - d / 2], c, tex); }
    if (k === 'bois') { add([7, 0.3, 6], [x, 0.15, z], 0x8a6a4a, 'planks'); for (var lv = 0; lv < 4; lv++) walls(6.6, 5.6, 0.3 + lv * 0.6, 0.6, lv % 2 ? 0x9a6a3a : 0x8a5a2a, 'planks', true);
      for (var r = 0; r < 4; r++) add([7.4 - r * 1.8, 0.4, 6.4], [x, 2.9 + r * 0.4, z], 0x6a3a1a, 'planks'); add([0.6, 1.6, 0.6], [x + 2, 3.6, z + 1.5], 0x7a7a7a, 'brick'); add([1.4, 0.8, 0.1], [x - 2, 1.7, z - 2.85], 0x9ad0ff); }
    else if (k === 'tole') { add([8, 0.3, 7], [x, 0.15, z], 0x8a867c, 'concrete'); for (var lv2 = 0; lv2 < 2; lv2++) walls(7.6, 6.6, 0.3 + lv2 * 1.5, 1.5, lv2 ? 0x9a6a4a : 0x8a8f96, 'metal', true);
      add([8.4, 0.2, 7.4], [x, 3.4, z], 0x6a6e74, 'metal'); add([1.6, 1.8, 1.6], [x + 2.4, 4.4, z + 2], 0x5a5e64, 'metal'); add([0.2, 1.2, 0.2], [x - 3, 4, z - 3], 0x3a3a3a); add([2.4, 1.4, 0.1], [x, 1.3, z - 3.35], 0xffb03a, null, { em: 0x663300, nob: 1 }); }
    else if (k === 'moderne') { add([8.5, 0.3, 8.5], [x, 0.15, z], 0xd8d8d8, 'concrete');
      for (var f = 0; f < 3; f++) { var y = 0.3 + f * 3; [[-3.9, -3.9], [3.9, -3.9], [-3.9, 3.9], [3.9, 3.9]].forEach(function (c) { add([0.5, 3, 0.5], [x + c[0], y + 1.5, z + c[1]], 0xf2f2f2, 'concrete'); });
        add([8.2, 2.2, 0.15], [x, y + 1.4, z + 3.9], 0x6ab0e0, null, { em: 0x0a2030 }); add([0.15, 2.2, 8.2], [x - 3.9, y + 1.4, z], 0x6ab0e0, null, { em: 0x0a2030 }); add([0.15, 2.2, 8.2], [x + 3.9, y + 1.4, z], 0x6ab0e0, null, { em: 0x0a2030 }); add([8.2, 2.2, 0.15], [x, y + 1.4, z - 3.9], 0x6ab0e0, null, { em: 0x0a2030 }); add([8.6, 0.35, 8.6], [x, y + 3, z], 0xf2f2f2, 'concrete'); }
      [[0, -4.2, 8.6, 0.1], [0, 4.2, 8.6, 0.1], [-4.2, 0, 0.1, 8.6], [4.2, 0, 0.1, 8.6]].forEach(function (q) { add([q[2], 0.9, q[3]], [x + q[0], 9.8, z + q[1]], 0x9aa0a8, 'metal'); }); add([2, 0.2, 2], [x + 2, 9.5, z + 2], 0x4ac84a, 'grass'); }
    else if (k === 'hauss') { add([8.6, 0.4, 8.6], [x, 0.2, z], 0xc8bca0, 'concrete');
      for (var f2 = 0; f2 < 5; f2++) { var y2 = 0.4 + f2 * 2.4; walls(8, 8, y2, 2.4, f2 === 0 ? 0xd8ccb0 : 0xe8dcc0, 'concrete', f2 === 0);
        for (var wi = -1; wi <= 1; wi++) add([1, 1.5, 0.12], [x + wi * 2.5, y2 + 1.3, z - 4.1], 0x2a3a4a); if (f2 === 1 || f2 === 4) add([8.2, 0.12, 0.7], [x, y2 + 0.4, z - 4.4], 0x222222, 'metal'); if (f2 === 1 || f2 === 4) add([8.2, 0.7, 0.06], [x, y2 + 0.75, z - 4.75], 0x222222); add([8.3, 0.18, 8.3], [x, y2 + 2.4, z], 0xd8ccb0, 'concrete'); }
      add([8, 1.2, 8], [x, 13.2, z], 0x4a5560, 'metal'); add([6.4, 1.2, 6.4], [x, 14.4, z], 0x4a5560, 'metal'); [-2.5, 0, 2.5].forEach(function (dx) { add([0.9, 0.9, 0.6], [x + dx, 13.4, z - 4.1], 0x4a5560, 'metal'); }); add([0.7, 1.8, 0.7], [x - 2.8, 15.6, z + 1], 0xa04a3a, 'brick'); add([0.7, 1.8, 0.7], [x + 2.8, 15.6, z + 1], 0xa04a3a, 'brick'); }
    else if (k === 'gothique') { var st = 0x6a6a72; add([8, 0.4, 9], [x, 0.2, z], 0x5a5a62, 'concrete'); for (var g3 = 0; g3 < 3; g3++) walls(6.4, 8, 0.4 + g3 * 2.6, 2.6, st, 'concrete', g3 === 0);
      [-1, 1].forEach(function (sd) { [-2.5, 0, 2.5].forEach(function (bz) { for (var b = 0; b < 3; b++) add([0.8 - b * 0.2, 2.4, 0.8 - b * 0.2], [x + sd * (3.6 + b * 0.0), 1.6 + b * 2.4, z + bz], 0x5a5a62, 'concrete'); }); });
      add([2.2, 2.2, 0.2], [x, 6, z - 4.1], 0xb04ad8, null, { em: 0x4a0a6a }); add([5, 0.6, 8.4], [x, 8.4, z], 0x3a3a42, 'metal'); add([3.4, 0.6, 8.4], [x, 9, z], 0x3a3a42, 'metal'); add([1.8, 0.6, 8.4], [x, 9.6, z], 0x3a3a42, 'metal');
      [-1, 1].forEach(function (sd) { for (var tl = 0; tl < 7; tl++) { var ww = tl < 4 ? 1.6 : 1.6 - (tl - 3) * 0.35; add([ww, 2, ww], [x + sd * 2.6, 1.4 + tl * 2, z - 3.6], tl < 4 ? 0x6a6a72 : 0x3a3a42, 'concrete'); } add([0.15, 2, 0.15], [x + sd * 2.6, 16.4, z - 3.6], 0xd8c060); }); }
    else { var wh = 0xf0f4f8; add([9, 0.4, 9], [x, 0.2, z], 0xc8d0d8, 'metal'); for (var cs = 0; cs < 8; cs++) add([3, 2.5, 3], [x, 1.65 + cs * 2.5, z], 0xdfe6ee, 'metal');
      for (var f3 = 0; f3 < 8; f3++) { var y3 = 0.4 + f3 * 2.4, ry = f3 * 0.22; add([7.5 - f3 * 0.35, 2.1, 7.5 - f3 * 0.35], [x, y3 + 1.05, z], wh, 'metal', { ry: ry }); add([7.7 - f3 * 0.35, 0.18, 7.7 - f3 * 0.35], [x, y3 + 2.2, z], 0x3fe0ff, null, { ry: ry, em: 0x1a8aa0 }); }
      add([0.2, 5, 0.2], [x, 22.8, z], 0xdfe6ee, 'metal'); add([1, 0.3, 1], [x, 25.4, z], 0xff2bd6, null, { em: 0x8a0a6a }); add([6, 0.2, 0.6], [x, 12, z - 4.5], 0x3fe0ff, null, { em: 0x1a8aa0, nob: 1 }); }
    P.sort(function (a, b) { return (a.p[1] - a.s[1] / 2) - (b.p[1] - b.s[1] / 2); }); return P;
  }
  function anySite() { var CY = S.city; return !!(CY && ((CY.dist && CY.dist.cur) || (CY.ex && CY.ex.cur))); }
  function pickSite() { var CY = S.city, c = []; if (CY.dist && CY.dist.cur) c.push(CY.dist.cur); if (CY.ex && CY.ex.cur) c.push(CY.ex.cur); return c.length ? rnd(c) : null; }
  function expandStep(list, dt, t) {
    var CY = S.city, E = CY.ex || (CY.ex = { done: [], cur: null, next: 0, styles: {} });
    if (!E.cur && E.next < EXPLOTS.length && (!CY.dist || CY.dist.cur || CY.dist.list.every(function (b) { return b.started; }) || CY.treasury > 50)) {
      var best = null; STYLES.forEach(function (st) { if (CY.treasury >= st.cost && CY.res.mat >= st.mat && CY.res.crys >= st.crys) best = st; });
      if (best && (best.k !== 'bois' || CY.treasury < 40)) { var pl = EXPLOTS[E.next++]; CY.treasury -= best.cost; CY.res.mat -= best.mat; CY.res.crys -= best.crys;
        E.cur = { x: pl.x, z: pl.z, side: -1, pieces: stylePieces(best.k, pl.x, pl.z), n: 0, st: best, px: pl.x, pz: pl.z }; news('nouveau chantier dans le quartier neuf : ' + best.n + ' (' + best.cost + ' pièces)'); } }
    if (E.cur && E.cur.n >= E.cur.pieces.length) { var b = E.cur; b.done = true; E.cur = null; E.done.push(b); E.styles[b.st.k] = (E.styles[b.st.k] || 0) + 1; if (H().center) H().center(b.st.n.toUpperCase() + ' TERMINÉ'); if (H().sfx) H().sfx('wow'); vibe(b.st.cost > 50 ? 6 : 3, b.st.n); CY.treasury += 0; }
  }
  // ---------------- DEFENSES: watchtowers built with materials, archers shoot every monster in range ----------------
  var TOWERS = [[72, -25], [72, 17], [-72, -10], [-72, 34], [72, 52], [-72, -48]];
  function defenseStep(list, dt, t) {
    var CY = S.city; CY.towers = CY.towers || []; CY.arrows = CY.arrows || [];
    if (!CY.tw && (CY.waveN || 0) >= 1 && CY.towers.length < TOWERS.length && CY.res.mat >= 22 && CY.treasury >= 12 && !(CY.dist && CY.dist.cur && CY.res.mat < 40)) {
      var site = TOWERS[CY.towers.length], x = site[0], z = site[1], P = [];
      for (var lv = 0; lv < 5; lv++) [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]].forEach(function (c) { P.push({ s: [0.4, 1.2, 0.4], p: [x + c[0], 0.6 + lv * 1.2, z + c[1]], c: 0x6a4a2a, tex: 'planks' }); });
      P.push({ s: [3, 0.3, 3], p: [x, 6.15, z], c: 0x8a6a4a, tex: 'planks' }); [[0, -1.4, 3, 0.2], [0, 1.4, 3, 0.2], [-1.4, 0, 0.2, 3], [1.4, 0, 0.2, 3]].forEach(function (q) { P.push({ s: [q[2], 0.8, q[3]], p: [x + q[0], 6.7, z + q[1]], c: 0x6a4a2a, tex: 'planks' }); });
      P.push({ s: [3.4, 0.2, 3.4], p: [x, 8.2, z], c: 0xc8231e }); [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].forEach(function (c) { P.push({ s: [0.15, 1.3, 0.15], p: [x + c[0], 7.55, z + c[1]], c: 0x5a3a1a }); });
      CY.res.mat -= 22; CY.treasury -= 12; CY.tw = { x: x, z: z, P: P, n: 0, t: 0 }; news('construction d\'une tour de guet (' + (CY.towers.length + 1) + '/' + TOWERS.length + ')'); }
    if (CY.tw) { CY.tw.t += dt; var bld = list.filter(function (o) { return o.L.act === 'chantier' || (o.L.job && o.L.job.k === 'constructeur'); }).length; if (CY.tw.t > 1.6 / Math.max(0.5, yieldK()) / (bld ? 1 : 0.6)) { CY.tw.t = 0; placePiece(CY.tw.P[CY.tw.n++]); if (CY.tw.n >= CY.tw.P.length) { CY.towers.push({ x: CY.tw.x, z: CY.tw.z, cd: 0 }); CY.tw = null; if (H().center) H().center('TOUR DE GUET CONSTRUITE'); vibe(4, 'tour de guet'); } } }
    var W = CY.wave, T = S.T;
    CY.towers.forEach(function (tw) { tw.cd -= dt; if (!W || tw.cd > 0) return; var best = null, bd = 30; W.mobs.forEach(function (mb) { if (mb.dead || mb.gone) return; var p = mobPos(mb), d = Math.hypot(p.x - tw.x, p.z - tw.z); if (d < bd) { bd = d; best = mb; } });
      if (!best) return; tw.cd = CY.res.crys > 2 ? 1.0 : 1.5; var a = new T.Mesh(new T.BoxGeometry(0.06, 0.06, 0.8), new T.MeshBasicMaterial({ color: CY.res.crys > 2 ? 0xd08aff : 0xffe8a0 })); a.position.set(tw.x, 7.2, tw.z); S.scene.add(a); CY.arrows.push({ m: a, mb: best, u: 0, x0: tw.x, z0: tw.z, cr: CY.res.crys > 2 }); if (H().sfx && Math.random() < 0.3) H().sfx('whoosh'); });
    CY.arrows = CY.arrows.filter(function (ar) { ar.u += dt * 2.6; var q = ar.mb.gone ? null : ar.mb.rig.chestPosition(); if (!q || ar.u >= 1) { S.scene.remove(ar.m); if (q) hurtMob(ar.mb, { x: (q.x - ar.x0) / 30, z: (q.z - ar.z0) / 30 }, ar.dmg || (ar.cr ? 1.4 : 1)); return false; }
      var u = ar.u, x = ar.x0 + (q.x - ar.x0) * u, z = ar.z0 + (q.z - ar.z0) * u, y0a = ar.y0 != null ? ar.y0 : 7.2, y = y0a + (q.y - y0a) * u + Math.sin(u * Math.PI) * (ar.y0 != null ? 1.2 : 3); ar.m.position.set(x, y, z); ar.m.lookAt(q.x, q.y, q.z); return true; });
  }
  function becomeMonster(o, list) { o.L.monster = true; o.L.ven = 0; o.L.monT = S.now; o.L.monHits = 0; if (H().tint) H().tint(o.id, 0x8a1aff, 0.9); if (H().bulk) H().bulk(o.id, 1.5); o.rig.mods.speed = 1.25;
    bubble(o, 'LA VENGEANCE M\'A CHANGÉ... GRRRAAAH', 3.5); if (H().center) H().center(o.name.split(' ')[0].toUpperCase() + ' EST DEVENU UN MONSTRE'); if (H().sfx) { H().sfx('growl'); H().sfx('howl'); } news(o.name.split(' ')[0] + ' terrorise la ville'); vibe(-10, 'monstre en ville'); start(o, 'rampage', null, list); }
  function calmMonster(o) { o.L.monster = false; if (H().tint) H().tint(o.id, 0x000000, 0); if (H().bulk) H().bulk(o.id, 0); o.rig.mods.speed = o.baseSpeed || 0.85; bubble(o, 'Pardon... je ne sais pas ce qui m\'a pris', 3.5); news(o.name.split(' ')[0] + ' redevient normal'); vibe(5, 'monstre calmé'); end(o); }
  var BBONUS = { mairie: 'les décrets remontent le moral', boulangerie: 'pain gratuit, +1 nourriture toutes les 20 s', cafe: 'les habitants se calment plus vite', police: 'les vols sont empêchés', ecole: 'récolte +20 %', marche: 'impôts +50 %', hopital: 'moins de morts, les blessés guérissent', parc: 'le moral remonte plus vite', immeuble: 'plus de place pour tout le monde' };
  function districtStep(list, dt, t, me) {
    var CY = S.city, D = CY.dist; if (!D) return;
    if (!D.cur) { D.next = D.list.filter(function (b) { return !b.started; })[0]; if (D.next && CY.treasury >= D.next.cost && CY.res && CY.res.mat >= Math.round(D.next.cost * 0.6)) { CY.treasury -= D.next.cost; CY.res.mat -= Math.round(D.next.cost * 0.6); D.next.started = true; D.cur = D.next; D.next = null; news('début du chantier : ' + BNAME[D.cur.k]); } }
    else if (D.cur.n >= D.cur.pieces.length) { var b = D.cur; b.done = true; D.cur = null; label(BLABEL[b.k], b.x - b.side * 4.75, b.k === 'parc' ? 1.6 : 3.4, b.z, b.side > 0 ? -Math.PI / 2 : Math.PI / 2, b.k === 'police' ? '#1a3a8a' : b.k === 'hopital' ? '#c8231e' : '#15171a'); if (H().center) H().center(BNAME[b.k].toUpperCase() + ' EST CONSTRUIT' + (b.k === 'cafe' || b.k === 'ecole' || b.k === 'boulangerie' || b.k === 'marche' ? '' : '')); if (H().sfx) H().sfx('wow'); giveJob(b, list); vibe(8, 'nouveau bâtiment'); if (BBONUS[b.k]) news(BNAME[b.k] + ' : ' + BBONUS[b.k]); }
    // salaries flow into the city treasury via taxes even when nobody looks
    CY.payT = (CY.payT || 0) + dt; if (CY.payT > 3) { CY.payT = 0; list.forEach(function (o) { if (o.L.job && (o.L.act === 'work' || o.L.act === 'chantier')) earn(o, 2); }); CY.treasury += 0.6; }
    list.forEach(function (o) { if (o.crown) { var hp = o.rig.headPosition ? o.rig.headPosition() : o.rig.chestPosition(); o.crown.position.set(hp.x, hp.y + 0.42, hp.z); o.crown.visible = !o.driving; } });
    // waves, funerals, revenge
    if (!CY.wave && !CY.funeral && t > CY.waveT) startWave(list); defenseStep(list, dt, t); societyStep(list, dt, t); expandStep(list, dt, t);
    waveStep(list, dt, t, me);
    if (CY.funeral && t > CY.funeral.end) funeralEnd(list);
    list.forEach(function (o) { var L = o.L; if (L.ven && !L.monster && !L.dead) { L.ven += dt * (CY.wave ? -0.004 : 0.008); if (L.say < 0 && Math.random() < 0.3) { L.say = 6; bubble(o, rnd(['Je vengerai ' + L.venFor, 'Ils vont payer pour ' + L.venFor, 'Je ne dors plus...'])); } if (L.ven >= 1.2) becomeMonster(o, list); else if (L.ven < 0.05) { L.ven = 0; bubble(o, 'J\'ai fait mon deuil.', 2.5); } }
      if (L.monster && (t - L.monT > 50 || L.monHits >= 8)) calmMonster(o); });
    cityHud();
  }
  // ---------------- RESOURCES: food (hunting), materials (quarry), crystals (weapons + power-ups) ----------------
  var RES_NAME = { food: 'nourriture', mat: 'matériaux', crys: 'cristaux' }, DEPOT = { x: 9, z: 28.6 };
  function resInit() {
    var CY = S.city, T = S.T; CY.res = { food: 20, mat: 25, crys: 0 }; CY.orbs = []; CY.focus = null; CY.decT = S.now + 20; CY.eatT = S.now + 20;
    CY.animals = []; for (var i = 0; i < 7; i++) { var g = new T.Group(), bm = new T.MeshLambertMaterial({ color: i % 3 ? 0x6a4a2a : 0x8a6a4a }); var b = new T.Mesh(new T.BoxGeometry(0.8, 0.6, 1.3), bm); b.position.y = 0.6; g.add(b); var h = new T.Mesh(new T.BoxGeometry(0.5, 0.45, 0.5), bm); h.position.set(0, 0.75, 0.8); g.add(h); var sn = new T.Mesh(new T.BoxGeometry(0.3, 0.2, 0.15), new T.MeshLambertMaterial({ color: 0xd8a0a0 })); sn.position.set(0, 0.68, 1.1); g.add(sn);
      [[-0.28, -0.4], [0.28, -0.4], [-0.28, 0.4], [0.28, 0.4]].forEach(function (q) { var l = new T.Mesh(new T.BoxGeometry(0.18, 0.4, 0.18), bm); l.position.set(q[0], 0.2, q[1]); g.add(l); }); [-0.18, 0.18].forEach(function (x) { var tk = new T.Mesh(new T.BoxGeometry(0.06, 0.2, 0.06), new T.MeshLambertMaterial({ color: 0xffffff })); tk.position.set(x, 0.6, 1.18); g.add(tk); });
      g.position.set(-55 + Math.random() * 24, 0, 69 + Math.random() * 15); S.scene.add(g); CY.animals.push({ m: g, hp: 2, dead: false, tgt: null, t: 0 }); }
    CY.nodes = []; CY.res.wood = 0; CY.res.stone = 0;
    function node(kind, sub, g, hp) { S.scene.add(g); CY.nodes.push({ kind: kind, sub: sub, m: g, hp: hp, hp0: hp, x: g.position.x, z: g.position.z, regrow: 0 }); }
    for (var f = 0; f < 8; f++) { var fg = new T.Group(), wm = new T.MeshLambertMaterial({ color: 0xd8b84a }), gm = new T.MeshLambertMaterial({ color: 0x5a8a2a });
      for (var q0 = 0; q0 < 5; q0++) { var st = new T.Mesh(new T.BoxGeometry(0.12, 0.9, 0.12), gm); st.position.set((q0 - 2) * 0.3, 0.45, 0); fg.add(st); var ear = new T.Mesh(new T.BoxGeometry(0.16, 0.3, 0.16), wm); ear.position.set((q0 - 2) * 0.3, 1.0, 0); fg.add(ear); }
      fg.position.set(-79 + (f % 4) * 6 + Math.random(), 0, 69 + Math.floor(f / 4) * 10.8); node('food', 'farm', fg, 2); }
    for (var w = 0; w < 9; w++) { var tg = new T.Group(), tr = new T.Mesh(new T.CylinderGeometry(0.28, 0.36, 3.2, 7), new T.MeshLambertMaterial({ color: 0x6a4a2a })); tr.position.y = 1.6; tg.add(tr);
      var cn = new T.Mesh(new T.ConeGeometry(1.5, 3.4, 7), new T.MeshLambertMaterial({ color: w % 2 ? 0x2f5a2a : 0x3a6a2a })); cn.position.y = 4.2; tg.add(cn);
      tg.position.set(-24 + (w % 5) * 6.2 + Math.random() * 1.5, 0, 70 + Math.floor(w / 5) * 10 + Math.random() * 2); node('mat', 'wood', tg, 3); }
    for (var j = 0; j < 8; j++) { var rg = new T.Group(), rm = new T.MeshLambertMaterial({ color: j % 2 ? 0x8a8478 : 0x7a7468 }); for (var q = 0; q < 3; q++) { var rb = new T.Mesh(new T.BoxGeometry(1.2 - q * 0.25, 0.9 - q * 0.15, 1.1 - q * 0.2), rm); rb.position.set((Math.random() - 0.5) * 0.6, 0.45 + q * 0.6, (Math.random() - 0.5) * 0.6); rb.rotation.y = Math.random(); rg.add(rb); }
      rg.position.set(12 + (j % 4) * 9 + Math.random() * 3, 0, 70 + (j > 3 ? 10 : 0) + Math.random() * 3); node('mat', 'stone', rg, 4); }
    for (var c = 0; c < 6; c++) { var cg = new T.Group(), cm = new T.MeshLambertMaterial({ color: c % 2 ? 0xb84aff : 0x3ae8ff, emissive: c % 2 ? 0x4a0a8a : 0x0a6a8a }); for (var q2 = 0; q2 < 4; q2++) { var cr = new T.Mesh(new T.ConeGeometry(0.3, 1.4 + Math.random(), 5), cm); cr.position.set((Math.random() - 0.5) * 1, 0.7, (Math.random() - 0.5) * 1); cr.rotation.set((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6); cg.add(cr); }
      cg.position.set(50 + (c % 3) * 10 + Math.random() * 3, 0, 70 + (c > 2 ? 7 : 0)); node('crys', 'mine', cg, 3); }
  }
  function carryMesh(o, kind) { dropCarry(o); var T = S.T, m = kind === 'food' ? new T.Mesh(new T.BoxGeometry(0.6, 0.35, 0.8), new T.MeshLambertMaterial({ color: 0xc84a3a })) : kind === 'mat' ? (o.L && o.L.sub === 'wood' ? new T.Mesh(new T.BoxGeometry(0.3, 0.3, 1.3), new T.MeshLambertMaterial({ color: 0x7a5a32 })) : new T.Mesh(new T.BoxGeometry(0.7, 0.5, 0.7), new T.MeshLambertMaterial({ color: 0x8a8478 }))) : new T.Mesh(new T.OctahedronGeometry(0.35), new T.MeshLambertMaterial({ color: 0xb84aff, emissive: 0x6a1aaa })); S.scene.add(m); o.carry = m; }
  function dropCarry(o) { if (o.carry) { S.scene.remove(o.carry); o.carry = null; } }
  function resStep(list, dt, t, me) {
    var CY = S.city, R0 = CY.res, now = performance.now() / 1000;
    // animals wander / flee
    CY.animals.forEach(function (a) { var p = a.m.position; if (a.dead) { if (t > a.back) { a.dead = false; a.hp = 2; a.m.visible = true; p.set(-55 + Math.random() * 24, 0, 69 + Math.random() * 15); } return; }
      var hunter = list.filter(function (o) { return o.L.act === 'gather' && o.L.gk === 'food' && o.L.ph === 1; }).map(function (o) { return o.rig.position(); }).filter(function (q) { return Math.hypot(q.x - p.x, q.z - p.z) < 6; })[0];
      if (hunter) { var dx = p.x - hunter.x, dz = p.z - hunter.z, d = Math.hypot(dx, dz) || 1; p.x += dx / d * 2.2 * dt; p.z += dz / d * 2.2 * dt; a.m.rotation.y = Math.atan2(dx, dz); }
      else { if (!a.tgt || Math.hypot(a.tgt.x - p.x, a.tgt.z - p.z) < 0.5 || (a.t -= dt) < 0) { a.tgt = { x: -55 + Math.random() * 24, z: 69 + Math.random() * 15 }; a.t = 6; } var ddx = a.tgt.x - p.x, ddz = a.tgt.z - p.z, dd = Math.hypot(ddx, ddz) || 1; p.x += ddx / dd * 1.1 * dt; p.z += ddz / dd * 1.1 * dt; a.m.rotation.y = Math.atan2(ddx, ddz); }
      p.x = Math.max(-56, Math.min(-30, p.x)); p.z = Math.max(67, Math.min(86, p.z)); p.y = Math.abs(Math.sin(now * 8)) * 0.08; });
    CY.nodes.forEach(function (n) { if (n.hp <= 0 && t > n.regrow) { n.hp = n.hp0; n.m.visible = true; n.m.scale.setScalar(1); } if (n.kind === 'crys' && n.m.visible) n.m.rotation.y += dt * 0.2; });
    list.forEach(function (o) { if (o.carry) { var hp = o.rig.headPosition ? o.rig.headPosition() : o.rig.chestPosition(); o.carry.position.set(hp.x, hp.y + 0.55, hp.z); o.carry.visible = !o.driving; } });
    // the population eats; famine makes everyone grumpy
    if (t > CY.eatT) { CY.eatT = t + 18; var need = Math.ceil(list.length / 3); if (R0.food >= need) { R0.food -= need; vibe(R0.food > need * 3 ? 2 : 0.5, 'repas'); } else { R0.food = 0; vibe(-6, 'famine'); list.forEach(function (o) { o.L.hunger = Math.min(1, o.L.hunger + 0.2); o.L.anger = Math.min(1, o.L.anger + 0.08); }); if (!CY.famineSaid) { CY.famineSaid = true; news('FAMINE : les greniers sont vides'); } } if (R0.food > need) CY.famineSaid = false; }
    // the mayor (or the council) decides what the town needs
    if (t > CY.decT) { CY.decT = t + 45; var nxt = CY.dist && (CY.dist.cur || CY.dist.list.filter(function (b) { return !b.started; })[0]); var r = { food: R0.food / (list.length * 2), mat: R0.mat / ((nxt ? nxt.cost : 20) * 0.8), crys: R0.crys / 6 }, low = 'food'; for (var kk in r) if (r[kk] < r[low]) low = kk; CY.focus = low;
      var who = CY.mayor && !CY.mayor.driving ? CY.mayor : null, txt = { food: 'tout le monde à la chasse !', mat: 'tout le monde à la carrière !', crys: 'tous aux cristaux, il nous faut des armes !' }[low];
      if (who) { bubble(who, 'Décret du maire : ' + txt, 4); if (hasB('mairie')) vibe(1, 'décret'); } news((who ? 'le maire ' + who.name.split(' ')[0] : 'le conseil') + ' décide : ' + txt); }
    // the forge turns crystals into power-up orbs (and crystal weapons for the waves)
    if (R0.crys >= 4 && CY.orbs.length < 3) { R0.crys -= 4; var T = S.T, ob = new T.Mesh(new T.IcosahedronGeometry(0.4, 0), new T.MeshLambertMaterial({ color: 0xff2bd6, emissive: 0x8a0a6a })); ob.position.set(13.5 + CY.orbs.length * 1.1, 1.2, 27); S.scene.add(ob); CY.orbs.push(ob); news('la forge a fabriqué un power-up (à l\'entrepôt)'); if (H().sfx) H().sfx('kaching'); }
    CY.orbs = CY.orbs.filter(function (ob) { ob.rotation.y += dt * 2; ob.position.y = 1.2 + Math.sin(now * 3) * 0.15;
      if (me) { var mp = me.position(); if (Math.hypot(mp.x - ob.position.x, mp.z - ob.position.z) < 1.4) { S.scene.remove(ob); if (H().givePow) H().givePow(rnd(['turbo', 'saut', 'muscle', 'bouclier', 'loup', 'oiseau', 'liane'])); if (H().note) H().note('Power-up forgé par la ville !'); return false; } }
      var taker = list.filter(function (o) { return o.L.act === 'defend' && !o.L.pow; })[0]; if (taker && CY.wave) { S.scene.remove(ob); taker.L.pow = rnd(['muscle', 'turbo', 'loup']); bubble(taker, 'Je prends une arme de la forge !', 2.5); return false; } return true; });
  }
  function setup(R, list) {
    S.bots = list; S.init = true;
    list.forEach(function (o, i) {
      o.L = { act: null, ph: 0, tm: 0, say: 2 + Math.random() * 3, hunger: Math.random() * 0.6, social: Math.random() * 0.6, fun: Math.random() * 0.6, anger: 0, mood: 0, home: S.houses[i % 4] };
      S.houses[i % 4].owners.push(o);
      var a = i / list.length * TAU; o.rig.respawn({ x: Math.sin(a) * 6, y: 0.1, z: 8 + Math.cos(a) * 6 }, a + Math.PI);
      o.respawn = { x: Math.sin(a) * 6, y: 0, z: 8 + Math.cos(a) * 6, yaw: 0 };
    });
    list.forEach(function (o) { list.forEach(function (p) { if (o !== p) aff(o, p, (Math.random() - 0.4) * 0.6); }); });
    // owners of the same house start as friends
    S.houses.forEach(function (h) { if (h.owners.length > 1) aff(h.owners[0], h.owners[1], 0.6); });
  }
  function key(a, b) { return a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id; }
  function aff(a, b, d) { var kk = key(a, b); S.aff[kk] = Math.max(-1, Math.min(1, (S.aff[kk] || 0) + (d || 0))); return S.aff[kk]; }

  function freeSpot(arr, o) { var f = arr.filter(function (s) { return !s.who || s.who === o; }); return f.length ? rnd(f) : null; }
  function release(o) { var L = o.L; if (L.act === 'gather' && o.carry) dropCarry(o); if (L.act === 'bus' && o.driving && S.city) { var st9 = L.stop || S.city.stops[0]; o.driving = false; o.rig.respawn({ x: st9.x, y: 0.2, z: st9.z }, 0); o.rig.setVisible(true); if (S.city.bus) S.city.bus.riders = S.city.bus.riders.filter(function (q) { return q !== o; }); } if (L.plot && !L.plot.done) { L.plot.who = null; L.plot = null; } if (L.room) { if (L.room.who === o) L.room.who = null; L.room = null; } if (L.spot) { if (L.spot.who === o) L.spot.who = null; L.spot = null; } if (L.car && L.car.driver === o) { /* handled in drive */ } L.partner = null; o.rig.faceYaw = null; }

  function choose(o, R, list) {
    var L = o.L; if (L.dead || L.away) return; if (L.monster) return start(o, 'rampage', R, list); var w = {
      eat: 0.3 + L.hunger * 2.5, tv: 0, dance: 0, talk: 0.5 + L.social * 2, build: L.home && !L.home.done ? 1.1 : 0,
      drive: S.cars.some(function (c) { return !c.driver && !c.claim && !c.free; }) ? 0.45 : 0, test: 0, fight: 0.08 + L.anger * 2,
      combo: 0,
      create: 0,
      monument: S.city && S.city.mon && !S.city.mon.done ? 0.9 : 0, chantier: anySite() ? (L.job && L.job.k === 'constructeur' ? 8 : 1.2) * (S.city.happy < 25 ? 0.1 : 1) : 0,
      gather: S.city && S.city.res ? (L.job && L.job.g ? 3 : 0.5) * (S.city.focus ? 1.6 : 1) : 0,
      work: L.job && L.job.k !== 'constructeur' && !L.job.g ? 1.2 + (L.money < 5 ? 2 : 0) : 0, shop: S.city && L.money > 6 && S.city.dist && S.city.dist.list.some(function (b) { return b.done && (b.k === 'boulangerie' || b.k === 'cafe' || b.k === 'marche'); }) ? 0.6 : 0, bus: S.city && !o.L.noBus ? 0.35 : 0,
      invite: L.home && L.home.done ? 0.3 + L.social : 0, baby: L.spouse && !L.spouse.L.dead && !L.baby && S.babies.length < 6 ? 0.5 : 0, dispute: 0.06 + L.anger * 1.0
    };
    if (S.lawK) for (kk in w) if (S.lawK[kk]) w[kk] *= S.lawK[kk];
    var tot = 0, kk; for (kk in w) tot += w[kk];
    var r = Math.random() * tot; for (kk in w) { r -= w[kk]; if (r <= 0) break; }
    start(o, kk, R, list);
  }
  function start(o, act, R, list, extra) {
    var L = o.L; if (L.dead && act !== 'funeral') return; release(o); L.act = act; L.ph = 0; L.tm = 0; L.dur = 10 + Math.random() * 10; L.tgt = null; L.foe = null;
    if (act === 'eat') { var s = freeSpot(S.spots.eat, o); if (!s) return start(o, 'talk', R, list); s.who = o; L.spot = s; L.tgt = s; L.dur = 14 + Math.random() * 8;
      // invite a friend
      var fr = list.filter(function (p) { return p !== o && aff(o, p) > 0.25 && p.L.act !== 'eat' && p.L.act !== 'drive' && p.L.act !== 'fight'; })[0];
      if (fr && Math.random() < 0.6) { bubble(o, 'On mange ? Viens ' + fr.name.split(' ')[0] + ' !'); start(fr, 'eat', R, list); }
    } else if (act === 'tv') { var s2 = freeSpot(S.spots.tv, o); if (!s2) return start(o, 'talk', R, list); s2.who = o; L.spot = s2; L.tgt = s2; }
    else if (act === 'dance') { var s3 = freeSpot(S.spots.dance, o); if (!s3) return start(o, 'talk', R, list); s3.who = o; L.spot = s3; L.tgt = s3; L.dur = 9 + Math.random() * 8; }
    else if (act === 'combo') { var fr0 = S.rooms.filter(function (r) { return !r.who; }); if (!fr0.length) return start(o, 'test', R, list); var rm = rnd(fr0); rm.who = o; L.room = rm; L.tgt = { x: rm.x + (Math.random() - 0.5) * 2, z: rm.z + 2.6 }; var a1 = rnd(POW), a2 = rnd(POW.filter(function (q) { return q !== a1; })); L.combo = [a1, a2]; L.dur = 20; S.comboCd = (S.now || 0) + 12; }
    else if (act === 'meet') { var ex = extra || {}; L.kind = ex.kind; L.partner = ex.with; L.lead = !!ex.lead; L.dur = ex.kind === 'baby' ? 6 : 9 + Math.random() * 4; L.tgt = ex.tgt; }
    else if (act === 'war') { L.dur = 999; }
    else if (act === 'invite' || act === 'baby' || act === 'dispute') {
      var cands = list.filter(function (p) { return p !== o && !p.driving && ['fight', 'drive', 'war', 'meet', 'combo'].indexOf(p.L.act) < 0; });
      if (act === 'dispute') cands.sort(function (a, b) { return aff(o, a) - aff(o, b); }); else cands.sort(function (a, b) { return aff(o, b) - aff(o, a); }); if (act === 'baby') cands = cands.filter(function (q) { return q === L.spouse; });
      var pa = cands[0]; if (!pa || (act !== 'dispute' && aff(o, pa) < (act === 'baby' ? 0.4 : 0.05))) return start(o, 'talk', R, list);
      var q0 = o.rig.position(), tg = act === 'dispute' || !L.home || !L.home.spot ? { x: q0.x, z: q0.z } : L.home.spot, kind = act === 'invite' ? 'visit' : act;
      bubble(o, act === 'invite' ? 'Viens voir ma maison ' + pa.name.split(' ')[0] + ' !' : act === 'baby' ? 'On fonde une famille ?' : 'Toi ! Faut qu\'on parle.', 3);
      start(o, 'meet', R, list, { kind: kind, with: pa, tgt: { x: tg.x - 0.7, z: tg.z }, lead: true });
      start(pa, 'meet', R, list, { kind: kind, with: o, tgt: { x: tg.x + 0.7, z: tg.z } });
      return;
    }
    else if (act === 'create') { var pl = freePlot(); if (!pl) return start(o, 'talk', R, list); pl.who = o; L.plot = pl; var kd = rnd(CREA); L.proj = { kind: kd, pieces: creation(kd, pl.x, pl.z, o.color || 0xff8a3a), n: 0 }; L.tgt = { x: pl.x, z: pl.z - 4.2 }; L.dur = 90; bubble(o, 'Je vais construire ' + CNAME[kd] + ' !', 3); }
    else if (act === 'monument') { var mn = S.city.mon; L.tgt = { x: mn.x + (Math.random() - 0.5) * 6, z: mn.z - 5 }; L.dur = 40; }
    else if (act === 'bus') { var st0 = nearestStop(o.rig.position()); L.stop = st0; L.tgt = { x: st0.x, z: st0.z }; L.dur = 70; L.ride = 1 + ((Math.random() * 2) | 0); }
    else if (act === 'chantier') { var cb = pickSite(); if (!cb) return start(o, 'talk', R, list); L.site = cb; L.tgt = { x: cb.x - cb.side * 6, z: cb.z + (Math.random() - 0.5) * 6 }; L.dur = 45; }
    else if (act === 'work') { var J = L.job; L.tgt = { x: J.x, z: J.z }; L.dur = 25 + Math.random() * 15; if (J.k === 'policier') L.patrol = 0; }
    else if (act === 'gather') { var CYg = S.city, gk = L.job && L.job.g && Math.random() < 0.7 ? L.job.g : (CYg.focus && Math.random() < 0.7 ? CYg.focus : rnd(['food', 'mat', 'crys'])); L.gk = gk; L.dur = 80; L.sub = gk === 'food' ? (Math.random() < 0.5 ? 'hunt' : 'farm') : gk === 'mat' ? (Math.random() < 0.5 ? 'wood' : 'stone') : 'mine'; L.tgt = RZ[L.sub];
      if (Math.random() < 0.5) bubble(o, { hunt: 'Je pars chasser', farm: 'Je vais aux champs', wood: 'Je vais couper du bois', stone: 'Direction la carrière', mine: 'Je descends à la mine' }[L.sub], 2.5); }
    else if (act === 'shop') { var shops = S.city.dist.list.filter(function (b) { return b.done && (b.k === 'boulangerie' || b.k === 'cafe' || b.k === 'marche'); }); var sb = rnd(shops); L.shopB = sb; L.tgt = { x: sb.x - sb.side * 6.5, z: sb.z + (Math.random() - 0.5) * 3 }; L.dur = 30; }
    else if (act === 'defend' || act === 'rampage' || act === 'funeral') { L.dur = 999; }
    else if (act === 'flee') { L.dur = 12; }
    else if (act === 'party') { var pa0 = Math.random() * TAU, pr0 = 1.5 + Math.random() * 5; L.tgt = { x: 18 + Math.sin(pa0) * pr0, z: 20 + Math.cos(pa0) * pr0, yaw: pa0 }; L.dur = 999; }
    else if (act === 'build') { L.tgt = { x: 0 + (Math.random() - 0.5) * 4, z: 31 }; L.dur = 60; }
    else if (act === 'test') { var st = rnd(S.stations); L.st = st; L.tgt = { x: st.x + (Math.random() - 0.5) * 1.2, z: st.z + (Math.random() - 0.5) * 1.2 }; L.dur = 9 + Math.random() * 6; }
    else if (act === 'drive') { var cs = S.cars.filter(function (c) { return !c.driver && !c.claim && !c.free && c.speed < 0.5; }); if (!cs.length) return start(o, 'test', R, list); var c = rnd(cs); c.claim = o; L.car = c; var p = loopAt(c.s); L.tgt = { x: p.x - p.dz * 2.6, z: p.z + p.dx * 2.6 }; L.dur = 40; }
    else if (act === 'talk') {
      var cand = (extra && extra.with) || null;
      if (!cand) { var ps = list.filter(function (p) { return p !== o && !p.driving && p.L.act !== 'fight' && p.L.act !== 'drive'; }); ps.sort(function (a, b) { return aff(o, b) - aff(o, a) + (Math.random() - 0.5) * 0.8; }); cand = ps[0]; }
      if (!cand) return start(o, 'test', R, list);
      L.partner = cand; L.dur = 9 + Math.random() * 6;
      if (!(extra && extra.with) && cand.L.act !== 'eat') { start(cand, 'talk', R, list, { with: o }); cand.L.ph = 0; }
    } else if (act === 'fight') { if (S.city) vibe(-2, 'bagarre');
      var foe = extra && extra.foe;
      if (!foe) { var fs = list.filter(function (p) { return p !== o && !p.driving; }); fs.sort(function (a, b) { return aff(o, a) - aff(o, b); }); foe = fs[0]; }
      if (!foe) return start(o, 'test', R, list);
      L.foe = foe; L.dur = 7 + Math.random() * 5; bubble(o, rnd(LINES.fight), 2.4);
      if (foe.L && foe.L.act !== 'fight' && !foe.driving && Math.random() < 0.8) { start(foe, 'fight', R, list, { foe: o }); }
    }
  }

  function steer(o, tx, tz, spd) {
    var p = o.rig.position(), dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 0.01) return { moveX: 0, moveZ: 0, d: d };
    var s = Math.min(1, d / 1.2) * (spd || 0.75);
    return { moveX: dx / d * s, moveZ: dz / d * s, d: d };
  }

  function botStep(R, list, dt, t) {
    if (!S) return;
    if (!S.init) setup(R, list);
    var world = R.ctx.world, me = R.rig && !R.spec ? R.rig : null;
    S.now = t; dummyStep(dt); babyStep(dt, t);
    if (S.forceWar || (!S.war && !(S.city && (S.city.wave || S.city.funeral)) && t > (S.warCd || 60) && list.filter(function (o) { return o.mbK === 'a'; }).length >= Math.ceil(list.length * 0.45))) { S.forceWar = false; if (!S.war) startWar(R, list, t); }
    warStep(R, list, dt, t); cityStep(R, list, dt, t);
    var MON = list.filter(function (q) { return q.L && q.L.monster; });
    list.forEach(function (o) {
      var rig = o.rig, L = o.L, inp = { moveX: 0, moveZ: 0, jump: false, jumpHeld: false, punch: false };
      if (MON.length && !L.monster && !L.dead && !o.driving && !(L.job && L.job.k === 'policier')) { var mq0 = MON[0].rig.position(), oq0 = rig.position(), md0 = Math.hypot(mq0.x - oq0.x, mq0.z - oq0.z); if (md0 < 7 && L.act !== 'flee') { start(o, 'flee', R, list); bubble(o, rnd(['AU SECOURS !', 'Il est devenu fou !', 'COUREZ !']), 2); } if (L.act === 'flee') { if (md0 > 14) end(o); } }
      L.hunger = Math.min(1, L.hunger + dt * 0.006); L.social = Math.min(1, L.social + dt * 0.008); L.fun = Math.min(1, L.fun + dt * 0.007); L.anger = Math.max(0, L.anger - dt * 0.01);
      L.say -= dt; L.mood = (L.mood || 0) * (1 - dt * 0.01); if (L.hunger > 0.85) L.anger = Math.min(1, L.anger + dt * 0.012);
      if (L.act === 'eat' || L.act === 'dance' || L.act === 'tv' || L.act === 'talk') L.mood = Math.min(1, L.mood + dt * 0.02); else if (L.act === 'fight') L.mood = Math.max(-1, L.mood - dt * 0.04);
      moodBadge(o);
      // got knocked: who did it? (player nearby => grudge against the player)
      if (rig.knocked > 0 && !L.wasK) {
        L.wasK = true; L.anger = Math.min(1, L.anger + (S.war ? 0.05 : 0.3)); L.mood = Math.max(-1, (L.mood || 0) - 0.1);
        if (Math.random() < 0.6) bubble(o, rnd(LINES.hit), 1.6);
        if (me && L.act !== 'drive' && L.act !== 'war') { var mp = me.chestPosition(), cp = rig.chestPosition(); if (Math.hypot(mp.x - cp.x, mp.z - cp.z) < 2.4 && Math.random() < 0.55) { start(o, 'fight', R, list, { foe: { id: 'me', rig: me, L: null, name: 'toi' } }); L.foePlayer = true; } }
      }
      if (rig.knocked <= 0) L.wasK = false;
      if (o.driving) { rig.update(inp, dt, t); return; }
      if (!L.act) choose(o, R, list);
      L.tm += dt;
      if (rig.knocked > 0) { rig.update(inp, dt, t); return; }
      var act = L.act, s;
      if (act === 'eat' || act === 'tv' || act === 'dance') {
        s = steer(o, L.tgt.x, L.tgt.z);
        if (s.d > 0.5 && L.ph === 0) { inp.moveX = s.moveX; inp.moveZ = s.moveZ; }
        else {
          if (L.ph === 0) { L.ph = 1; L.tm = 0; }
          rig.faceYaw = act === 'dance' ? L.tgt.yaw + Math.sin(t * 2 + o.id.length) * 1.4 : L.tgt.yaw;
          if (s.d > 0.35) { inp.moveX = s.moveX * 0.6; inp.moveZ = s.moveZ * 0.6; }
          if (act === 'eat') { if (L.say < 0) { L.say = 2.5 + Math.random() * 4; bubble(o, rnd(LINES.eat.concat(LINES.talk))); } L.hunger = Math.max(0, L.hunger - dt * 0.08); if (Math.random() < dt * 0.6) inp.punch = true; }
          else if (act === 'tv') { if (L.say < 0) { L.say = 3 + Math.random() * 4; bubble(o, rnd(LINES.tv)); } L.fun = Math.max(0, L.fun - dt * 0.06); if (Math.random() < dt * 0.4 && rig.grounded) inp.jump = true; }
          else { if (L.say < 0) { L.say = 4 + Math.random() * 4; bubble(o, rnd(LINES.dance)); } L.fun = Math.max(0, L.fun - dt * 0.07);
            var ph = (t * 2.2 + o.id.length * 0.37) % 4; if (rig.grounded && ph < 0.12) { inp.jump = true; } if (((t * 4.4) | 0) % 3 === 0 && Math.random() < dt * 6) inp.punch = true;
            var sw = Math.sin(t * 4.4 + o.id.length); inp.moveX += Math.cos(L.tgt.yaw) * sw * 0.35; inp.moveZ -= Math.sin(L.tgt.yaw) * sw * 0.35; }
          if (L.tm > L.dur) end(o);
        }
      } else if (act === 'talk') {
        var pt = L.partner; if (!pt || pt.driving) { end(o); }
        else {
          var pp = pt.rig.position(), mp2 = rig.position(), dd = Math.hypot(pp.x - mp2.x, pp.z - mp2.z);
          if (dd > 1.7) { s = steer(o, pp.x, pp.z); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (L.tm > 25) end(o); }
          else {
            if (L.ph === 0) { L.ph = 1; L.tm = 0; L.say = Math.random() * 0.8; if (aff(o, pt) > 0.3 && Math.random() < 0.6) bubble(o, rnd(LINES.hello)); }
            rig.faceYaw = Math.atan2(pp.x - mp2.x, pp.z - mp2.z);
            if (L.say < 0) { L.say = 2.4 + Math.random() * 3; bubble(o, rnd(LINES.talk)); aff(o, pt, 0.04 + (Math.random() - 0.35) * 0.05); }
            L.social = Math.max(0, L.social - dt * 0.08);
            if (L.tm > L.dur) {
              var f = aff(o, pt);
              if (f > 0.5 && H().pop) H().pop({ x: (pp.x + mp2.x) / 2, y: pp.y + 1.6, z: (pp.z + mp2.z) / 2 }, 0xff6ab4);
              if (f < -0.35 && Math.random() < 0.5) start(o, 'fight', R, list, { foe: pt }); else end(o);
            }
          }
        }
      } else if (act === 'combo') {
        var rm = L.room;
        if (L.ph === 0) { s = steer(o, L.tgt.x, L.tgt.z); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 0.8) { L.ph = 1; L.tm = 0; bubble(o, 'Test : ' + PNAME[L.combo[0]] + ' + ' + PNAME[L.combo[1]], 2.5); } if (L.tm > 40) end(o); }
        else { rig.faceYaw = Math.PI;
          if (L.ph === 1 && L.tm > 1.6) { L.ph = 2; L.tm = 0; if (H().aura) H().aura(o.id, L.combo[0], 1.6); }
          else if (L.ph === 2 && L.tm > 1.6) { L.ph = 3; L.tm = 0; var k2 = comboFor(L.combo[0], L.combo[1]), pts = []; for (var i2 = 0; i2 < 10; i2++) pts.push({ x: rm.x - 7 + i2 * 1.6, y: 2.2, z: rm.z - 2.2 }); if (H().godAs) H().godAs(o.id, k2, pts, {}); L.slamAt = t + 0.9; }
          else if (L.ph === 3) { if (L.slamAt && t > L.slamAt) { L.slamAt = null; slamDummies(rm, 26); } if (L.tm > 4) { bubble(o, rnd(LINES.combo), 3); L.mood = Math.min(1, (L.mood || 0) + 0.25); L.fun = 0; end(o); } } }
      } else if (act === 'meet') {
        var pa = L.partner;
        if (!pa || pa.driving || pa.L.act !== 'meet' || L.tm > 40) { end(o); }
        else { var mp3 = rig.position(), pp3 = pa.rig.position(), d3 = Math.hypot(pp3.x - mp3.x, pp3.z - mp3.z);
          if (L.ph === 0) { s = steer(o, L.tgt.x, L.tgt.z); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 0.9 && d3 < 2.8) { L.ph = 1; L.tm = 0; } }
          else { rig.faceYaw = Math.atan2(pp3.x - mp3.x, pp3.z - mp3.z);
            if (L.say < 0) { L.say = 2 + Math.random() * 2.5; bubble(o, rnd(LINES[L.kind])); }
            if (L.kind === 'dispute') { L.anger = Math.min(1, L.anger + dt * 0.05); if (Math.random() < dt * 1.2 && rig.grounded) inp.jump = true; }
            else if (Math.random() < dt * 1.5 && H().pop) H().pop({ x: (mp3.x + pp3.x) / 2, y: mp3.y + 1.4, z: (mp3.z + pp3.z) / 2 }, 0xff6ab4);
            if (L.lead && L.tm > L.dur) meetOutcome(o, pa, R, list); } }
      } else if (act === 'war') {
        var W = S.war; if (!W) { end(o); } else {
          var mc = rig.chestPosition(), foe2 = null, bd2 = 1e9;
          W.camps[1 - L.camp].forEach(function (p) { if (p.driving) return; var q = p.rig.chestPosition(), d = Math.hypot(q.x - mc.x, q.z - mc.z) + (p.rig.knocked > 0 ? 6 : 0); if (d < bd2) { bd2 = d; foe2 = p; } });
          var tgt2 = foe2 ? foe2.rig.chestPosition() : { x: 0, z: 10 }, nob = null, nd = 7;
          for (var oi = W.orbs.length - 1; oi >= 0; oi--) { var ob = W.orbs[oi], dob = Math.hypot(ob.m.position.x - mc.x, ob.m.position.z - mc.z);
            if (dob < 1.3) { L.pow = ob.k; L.powT = t + 8; if (H().aura) H().aura(o.id, ob.k, 8); S.scene.remove(ob.m); ob.m.geometry.dispose(); W.orbs.splice(oi, 1); bubble(o, PNAME[ob.k] + ' !', 1.5); if (H().sfx) H().sfx('power'); }
            else if (dob < nd) { nd = dob; nob = ob; } }
          if (L.pow && t > L.powT) L.pow = null;
          if (!L.pow && nob) tgt2 = nob.m.position;
          var fd2 = Math.hypot(tgt2.x - mc.x, tgt2.z - mc.z); if (fd2 > 1.0) { s = steer(o, tgt2.x, tgt2.z, 1); inp.moveX = s.moveX; inp.moveZ = s.moveZ; }
          if ((L.pow === 'saut' || L.pow === 'loup' || L.pow === 'oiseau') && rig.grounded && Math.random() < dt * 1.5) { inp.jump = true; inp.jumpHeld = true; }
          if (foe2) { var fq2 = foe2.rig.chestPosition(), fdd = Math.hypot(fq2.x - mc.x, fq2.z - mc.z); rig.faceYaw = fdd < 4 ? Math.atan2(fq2.x - mc.x, fq2.z - mc.z) : null;
            L.pcd = (L.pcd || 0) - dt; if (fdd < 1.5 && L.pcd <= 0 && !(rig.knocked > 0)) { L.pcd = 0.5 + Math.random() * 0.6; inp.punch = true;
              var pw = L.pow === 'muscle' ? 2.6 : L.pow === 'loup' ? 1.8 : L.pow === 'turbo' ? 1.5 : 1, dl2 = fdd || 1;
              if (foe2.L.pow !== 'bouclier') { foe2.rig.applyHit(new CANNON.Vec3((fq2.x - mc.x) / dl2 * 8 * pw, 4 * pw, (fq2.z - mc.z) / dl2 * 8 * pw), 0.8 * pw); if (H().pop) H().pop(fq2, pw > 1 ? 0xff3a00 : 0xffffff); if (H().sfx && Math.random() < 0.4) H().sfx('hit'); } } }
          rig.mods.speed = (o.baseSpeed || 0.85) * (L.pow === 'turbo' || L.pow === 'oiseau' ? 1.6 : 1);
          if (L.say < 0) { L.say = 2 + Math.random() * 3; bubble(o, rnd(LINES.war), 1.6); }
        }
      } else if (act === 'build') {
        var hh = L.home;
        if (!hh || hh.done) { if (hh && hh.done && L.ph < 9) { bubble(o, 'Ma maison est finie !', 3); L.ph = 9; } end(o); }
        else if (L.ph === 0) { s = steer(o, L.tgt.x, L.tgt.z); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 0.8) { L.ph = 1; L.tm = 0; bubble(o, rnd(LINES.build)); } }
        else if (L.ph === 1) { rig.faceYaw = 0; if (L.tm > 1.2) { L.ph = 2; L.tm = 0; } }
        else if (L.ph === 2) { s = steer(o, hh.spot.x, hh.spot.z); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 0.9) { L.ph = 3; L.tm = 0; } if (L.tm > 30) end(o); }
        else if (L.ph === 3) { rig.faceYaw = 0; if (((L.tm * 3) | 0) !== L.hm) { L.hm = (L.tm * 3) | 0; inp.punch = true; } if (L.say < 0) { L.say = 3; bubble(o, rnd(LINES.build)); }
          if (L.tm > 2.2) { addPiece(hh); if (!hh.done) addPiece(hh); if (hh.done) { bubble(o, 'Ma maison est finie !', 3); hh.owners.forEach(function (w) { if (w !== o) aff(o, w, 0.2); }); } L.ph = 0; L.tm = 0; L.tgt = { x: (Math.random() - 0.5) * 4, z: 31 }; if (Math.random() < 0.35) end(o); } }
      } else if (act === 'create') {
        var PJ = L.proj;
        if (L.ph === 0) { s = steer(o, L.tgt.x, L.tgt.z); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 1) { L.ph = 1; L.tm = 0; } if (L.tm > 35) end(o); }
        else { rig.faceYaw = 0; if (((L.tm * 3) | 0) !== L.hm) { L.hm = (L.tm * 3) | 0; inp.punch = true; } if (L.say < 0) { L.say = 4 + Math.random() * 3; bubble(o, rnd(LINES.create)); }
          if (L.tm > 1.6) { L.tm = 0; placePiece(PJ.pieces[PJ.n++]); if (PJ.n >= PJ.pieces.length) { L.plot.done = true; L.plot.kind = PJ.kind; bubble(o, 'Et voilà : ' + CNAME[PJ.kind] + ' !', 3.5); L.mood = Math.min(1, L.mood + 0.5); L.fun = 0; if (H().sfx) H().sfx('wow'); L.plot = null; end(o); } } }
      } else if (act === 'monument') {
        var MN = S.city.mon;
        if (MN.done) end(o);
        else if (L.ph === 0) { s = steer(o, L.tgt.x, L.tgt.z); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 1) { L.ph = 1; L.tm = 0; bubble(o, rnd(LINES.monument)); } if (L.tm > 40) end(o); }
        else { rig.faceYaw = 0; if (((L.tm * 3) | 0) !== L.hm) { L.hm = (L.tm * 3) | 0; inp.punch = true; } if (L.say < 0) { L.say = 4 + Math.random() * 4; bubble(o, rnd(LINES.monument)); }
          if (L.tm > 2.4) { L.tm = 0; placePiece(MN.pieces[MN.n++]); if (MN.n >= MN.pieces.length) { MN.done = true; monumentDone(list); } if (Math.random() < 0.25) end(o); } }
      } else if (act === 'bus') {
        var ST = L.stop, BUS = S.city && S.city.bus;
        if (!BUS) end(o);
        else if (L.ph === 0) { s = steer(o, ST.x, ST.z); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 1.2) { L.ph = 1; L.tm = 0; bubble(o, rnd(LINES.bus)); } if (L.tm > 40) end(o); }
        else if (L.ph === 1) { rig.faceYaw = ST.yaw; if (BUS.wait > 0 && BUS.at === ST) { L.ph = 2; o.driving = true; rig.setVisible(false); var hold2 = S.bots.indexOf(o); rig.respawn({ x: -70 + hold2 * 2, y: -39, z: -66 }, 0); BUS.riders.push(o); L.left = L.ride; L.from = ST; } if (L.tm > 50) end(o); }
        else if (L.ph === 2) { /* riding: the bus drops us off */ }
      } else if (act === 'chantier') {
        var SB = L.site; if (!SB || SB.done || SB.n >= SB.pieces.length) end(o);
        else if (L.ph === 0) { s = steer(o, L.tgt.x, L.tgt.z); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 1) { L.ph = 1; L.tm = 0; } if (L.tm > 45) end(o); }
        else { rig.faceYaw = Math.atan2(SB.x - rig.position().x, SB.z - rig.position().z); if (((L.tm * 3) | 0) !== L.hm) { L.hm = (L.tm * 3) | 0; inp.punch = true; } if (L.say < 0) { L.say = 4 + Math.random() * 4; bubble(o, rnd(JOBLINES.constructeur)); }
          if (L.tm > 1.8 / (yieldK() * rankK(o))) { L.tm = 0; placePiece(SB.pieces[SB.n++]); earn(o, 1); xp(o, 0.5); if (Math.random() < 0.08) end(o); } }
      } else if (act === 'work') {
        var J = L.job;
        if (J.k === 'policier') { var fz = list.filter(function (q) { return q.L.act === 'fight' || q.L.monster; })[0];
          if (fz) { var fp = fz.rig.position(); s = steer(o, fp.x, fp.z, 1); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 1.8) { if (fz.L.monster) { inp.punch = true; fz.L.monHits = (fz.L.monHits || 0) + dt * 2; } else { bubble(o, 'POLICE ! On se calme !', 2.5); end(fz); if (fz.L.foe && fz.L.foe.L) end(fz.L.foe); pay(fz, 5, 'city'); } } }
          else { var PT = [[60, -40], [60, 40], [-60, 40], [-60, -40]][L.patrol % 4]; s = steer(o, PT[0], PT[1]); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 2) L.patrol++; if (L.say < 0) { L.say = 7; bubble(o, rnd(JOBLINES.policier)); } } }
        else if (L.ph === 0) { s = steer(o, L.tgt.x, L.tgt.z); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 1) { L.ph = 1; L.tm = 0; } if (L.tm > 50) end(o); }
        else { if (J.b) rig.faceYaw = J.b.side > 0 ? -Math.PI / 2 : Math.PI / 2; if (L.say < 0) { L.say = 5 + Math.random() * 4; bubble(o, rnd(JOBLINES[J.k] || ['Au boulot'])); } if (J.k === 'jardinier' && Math.random() < dt) inp.punch = true; }
        if (L.tm > L.dur) end(o);
      } else if (act === 'gather') {
        var CYr = S.city, mp3 = rig.position();
        if (L.ph === 0) { s = steer(o, L.tgt.x, L.tgt.z, 1); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 6) { L.ph = 1; L.tm = 0; } if (L.tm > 60) end(o); }
        else if (L.ph === 1) {
          if (L.gk === 'food' && L.sub !== 'farm') { var an = null, ad = 1e9; CYr.animals.forEach(function (a) { if (a.dead) return; var d = Math.hypot(a.m.position.x - mp3.x, a.m.position.z - mp3.z); if (d < ad) { ad = d; an = a; } });
            if (!an) { if (L.tm > 10) end(o); } else { s = steer(o, an.m.position.x, an.m.position.z, 1); inp.moveX = s.moveX; inp.moveZ = s.moveZ; rig.faceYaw = Math.atan2(an.m.position.x - mp3.x, an.m.position.z - mp3.z);
              L.pcd = (L.pcd || 0) - dt; if (ad < 1.7 && L.pcd <= 0) { L.pcd = 0.7; inp.punch = true; an.hp--; if (H().pop) H().pop({ x: an.m.position.x, y: 0.8, z: an.m.position.z }, 0xc84a3a); if (an.hp <= 0) { an.dead = true; an.back = t + 25; an.m.visible = false; carryMesh(o, 'food'); L.ph = 2; bubble(o, 'Ce soir on mange !', 2); } } } }
          else { var nd = null, ndd = 1e9; CYr.nodes.forEach(function (n) { if (n.kind !== L.gk || n.hp <= 0 || (L.sub && n.sub !== L.sub)) return; var d = Math.hypot(n.x - mp3.x, n.z - mp3.z); if (d < ndd) { ndd = d; nd = n; } });
            if (!nd) { if (L.tm > 10) end(o); } else { s = steer(o, nd.x, nd.z - 1.4); inp.moveX = s.moveX; inp.moveZ = s.moveZ; rig.faceYaw = Math.atan2(nd.x - mp3.x, nd.z - mp3.z);
              if (s.d < 1) { L.pcd = (L.pcd || 0) - dt; if (L.pcd <= 0) { L.pcd = 0.8; inp.punch = true; if (H().pop) H().pop({ x: nd.x, y: 1, z: nd.z }, L.gk === 'mat' ? 0x9a948a : 0xb84aff); L.hits = (L.hits || 0) + 1; if (L.hits >= 3) { L.hits = 0; nd.hp--; if (nd.hp <= 0) { nd.m.visible = false; nd.regrow = t + 45; } carryMesh(o, L.gk); L.ph = 2; } } } } }
          if (L.tm > 50) end(o); }
        else { s = steer(o, DEPOT.x, DEPOT.z, 1); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 1.6) { var amt = Math.max(1, Math.round((L.gk === 'food' ? 4 : L.gk === 'mat' ? 5 : 1) * yieldK())); vibe(0.3, 'récolte'); CYr.res[L.gk] += amt; if (L.sub === 'wood' || L.sub === 'stone') CYr.res[L.sub] += amt; earn(o, 3); xp(o, 1); dropCarry(o); if (H().pop) H().pop({ x: DEPOT.x, y: 1.5, z: DEPOT.z }, 0xffd23f); bubble(o, '+' + amt + ' ' + ({ wood: 'bois', stone: 'pierre', mine: 'minerai précieux' }[L.sub] || RES_NAME[L.gk]), 2); end(o); } if (L.tm > 90) { dropCarry(o); end(o); } }
      } else if (act === 'shop') {
        if (L.ph === 0) { s = steer(o, L.tgt.x, L.tgt.z); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 1) { L.ph = 1; L.tm = 0; var own = list.filter(function (q) { return q.L.job && q.L.job.b === L.shopB; })[0]; if (pay(o, 4, own || 'city')) { bubble(o, rnd(['Une baguette svp', 'Un café bien serré', 'C\'est combien ?', 'Je prends tout !']), 2.5); L.hunger = Math.max(0, L.hunger - 0.5); L.mood = Math.min(1, (L.mood || 0) + 0.2); if (own) bubble(own, 'Merci, bonne journée !', 2); } } if (L.tm > 40) end(o); }
        else if (L.tm > 4) end(o);
      } else if (act === 'defend') {
        var WV = S.city && S.city.wave; if (!WV) end(o);
        else { var mc = rig.position(), tg = null, bd = 1e9; WV.mobs.forEach(function (m) { if (m.hp <= 0 || m.gone) return; var mq0 = mobPos(m), d = Math.hypot(mq0.x - mc.x, mq0.z - mc.z); if (d < bd) { bd = d; tg = m; } });
          if (L.loy != null && L.loy < 0.2 && !L.ven) { if (L.say < 0) { L.say = 5; bubble(o, 'Débrouillez-vous sans moi !', 2); } s = steer(o, 0, 30, 1); inp.moveX = s.moveX; inp.moveZ = s.moveZ; tg = null; }
          if (tg) { var tq0 = mobPos(tg), Wp = L.weapon ? WEAP[L.weapon] : null, reach = Wp && Wp.range ? Wp.range : Wp && Wp.reach ? Wp.reach : 2;
            if (Wp && Wp.range && bd < 6) { s = steer(o, mc.x - (tq0.x - mc.x), mc.z - (tq0.z - mc.z), 1); } else s = steer(o, tq0.x, tq0.z, 1); if (!(Wp && Wp.range && bd < reach && bd > 6)) { inp.moveX = s.moveX; inp.moveZ = s.moveZ; } rig.faceYaw = Math.atan2(tq0.x - mc.x, tq0.z - mc.z);
            L.pcd = (L.pcd || 0) - dt; if (bd < reach && L.pcd <= 0 && !(rig.knocked > 0)) { L.pcd = (Wp ? Wp.cd : 0.6) + Math.random() * 0.4; inp.punch = true;
              var dmg = (L.ven ? 1.6 : 0.8) * (WV.cw ? 1.5 : 1) * (L.pow ? 1.6 : 1) * (Wp ? Wp.dmg : 1) * (1 + rankOf(o) * 0.2) * (L.loy > 0.8 ? 1.2 : 1) * (L.bff && L.bff.L.act === 'defend' && (L.bff.L.hp || 3) < 3 ? 1.3 : 1);
              if (Wp && Wp.range) { var T9 = S.T, ar = new T9.Mesh(new T9.BoxGeometry(0.05, 0.05, 0.7), new T9.MeshBasicMaterial({ color: 0xffe8a0 })), cp9 = rig.chestPosition(); ar.position.set(cp9.x, cp9.y, cp9.z); S.scene.add(ar); S.city.arrows = S.city.arrows || []; S.city.arrows.push({ m: ar, mb: tg, u: 0, x0: cp9.x, z0: cp9.z, y0: cp9.y, cr: false, dmg: dmg }); }
              else hurtMob(tg, rig.forward(), dmg); if (tg.hp <= 0) { L.kills = (L.kills || 0) + 1; xp(o, 3); } else xp(o, 0.3); } }
          if (L.say < 0) { L.say = 3 + Math.random() * 3; bubble(o, rnd(['Prends ça !', 'Couvre-moi !', 'Ensemble !', 'Derrière toi !', 'Pour la ville !'])); } }
      } else if (act === 'funeral') {
        var FN = S.city && S.city.funeral; if (!FN) end(o);
        else { s = steer(o, L.tgt.x, L.tgt.z); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 0.8) rig.faceYaw = Math.atan2(FN.x - 2 - rig.position().x, FN.z - rig.position().z); if (L.say < 0) { L.say = 5 + Math.random() * 5; bubble(o, rnd(SAD)); } L.mood = Math.max(-1, (L.mood || 0) - dt * 0.01); }
      } else if (act === 'rampage') {
        var mc2 = rig.position(), vic = null, vd = 1e9; list.forEach(function (q) { if (q === o || q.driving || q.L.dead) return; var qp = q.rig.position(), d = Math.hypot(qp.x - mc2.x, qp.z - mc2.z); if (d < vd) { vd = d; vic = q; } });
        if (vic) { var vp = vic.rig.position(); s = steer(o, vp.x, vp.z, 1); inp.moveX = s.moveX; inp.moveZ = s.moveZ; rig.faceYaw = Math.atan2(vp.x - mc2.x, vp.z - mc2.z);
          L.pcd = (L.pcd || 0) - dt; if (vd < 1.7 && L.pcd <= 0) { L.pcd = 1; inp.punch = true; vic.rig.applyHit(new CANNON.Vec3((vp.x - mc2.x) / vd * 10, 7, (vp.z - mc2.z) / vd * 10), 1.4); if (H().sfx) H().sfx('growl'); } }
        if (L.say < 0) { L.say = 4; bubble(o, rnd(['GRRAAAH', 'VOUS ALLEZ PAYER', 'PERSONNE N\'A SAUVÉ ' + (L.venFor || 'MON AMI').toUpperCase()])); }
        if (rig.knocked > 0 && !L.wk2) { L.wk2 = true; L.monHits = (L.monHits || 0) + 1; } if (rig.knocked <= 0) L.wk2 = false;
      } else if (act === 'flee') {
        var M0 = list.filter(function (q) { return q.L.monster; })[0]; if (!M0) end(o); else { var a0 = M0.rig.position(), b0 = rig.position(), dd0 = Math.hypot(b0.x - a0.x, b0.z - a0.z) || 1; inp.moveX = (b0.x - a0.x) / dd0; inp.moveZ = (b0.z - a0.z) / dd0; rig.mods.speed = (o.baseSpeed || 0.85) * 1.3; if (L.tm > L.dur) end(o); }
      } else if (act === 'party') {
        if (!S.city || !S.city.fest) end(o);
        else if (L.ph === 0) { s = steer(o, L.tgt.x, L.tgt.z); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 1) { L.ph = 1; L.tm = 0; } }
        else { rig.faceYaw = (t * 2 + o.id.length) % TAU; if (rig.grounded && Math.random() < dt * 2.5) { inp.jump = true; inp.jumpHeld = true; } if (Math.random() < dt * 3) inp.punch = true; L.mood = Math.min(1, L.mood + dt * 0.05); L.anger = Math.max(0, L.anger - dt * 0.05);
          if (L.say < 0) { L.say = 3 + Math.random() * 4; bubble(o, rnd(LINES.party)); } }
      } else if (act === 'test') {
        var st = L.st;
        if (L.ph === 0) { s = steer(o, L.tgt.x, L.tgt.z); inp.moveX = s.moveX; inp.moveZ = s.moveZ; if (s.d < 0.8) { L.ph = 1; L.tm = 0; bubble(o, rnd(LINES.test)); } if (L.tm > 40) end(o); }
        else {
          rig.faceYaw = st.yaw;
          if (st.walk && L.tm > 1) { s = steer(o, st.walk.x, st.walk.z, 1); inp.moveX = s.moveX; inp.moveZ = s.moveZ; }
          else if (L.tm > 0.6) { var fw = rig.forward(); inp.moveX = fw.x * 0.35 * Math.sin(L.tm * 2); inp.moveZ = fw.z * 0.35 * Math.sin(L.tm * 2); }
          if (st.jump && rig.grounded && Math.random() < dt * 2) { inp.jump = true; inp.jumpHeld = true; }
          if (Math.random() < dt * 1.5) { inp.punch = true; shoveProps(rig, 1.8, 10); }
          if (L.say < 0) { L.say = 4 + Math.random() * 3; bubble(o, rnd(LINES.test)); }
          L.fun = Math.max(0, L.fun - dt * 0.04);
          if (L.tm > L.dur) end(o);
        }
      } else if (act === 'drive') {
        var car = L.car;
        if (L.ph === 0) { var cp0 = loopAt(car.s); L.tgt = { x: cp0.x - cp0.dz * 2.4, z: cp0.z + cp0.dx * 2.4 }; s = steer(o, L.tgt.x, L.tgt.z, 0.9); inp.moveX = s.moveX; inp.moveZ = s.moveZ;
          if (s.d < 1.1) { L.ph = 1; o.driving = true; car.driver = o; car.claim = null; car.arrived = false; car.stop = car.s; car.drv.material = S.k.kmat(o.color || 0xffffff); car.drv.visible = true; rig.setVisible(false); var hold = S.bots.indexOf(o); rig.respawn({ x: -70 + hold * 2, y: -39, z: -70 }, 0); bubble(o, rnd(LINES.drive)); }
          if (L.tm > 35) { car.claim = null; end(o); } }
      } else if (act === 'fight') {
        var foe = L.foe, fr2 = foe && foe.rig;
        if (!fr2 || foe.driving || L.tm > L.dur) { if (foe && foe.L !== undefined && Math.random() < 0.6) bubble(o, rnd(LINES.peace)); if (foe && foe.id && foe.L) aff(o, foe, -0.15); L.anger = Math.max(0, L.anger - 0.4); L.foePlayer = false; end(o); }
        else {
          var fq = fr2.chestPosition(), cb = rig.chestPosition(), fd = Math.hypot(fq.x - cb.x, fq.z - cb.z);
          if (fd > 1.1) { s = steer(o, fq.x, fq.z, 1); inp.moveX = s.moveX; inp.moveZ = s.moveZ; }
          rig.faceYaw = Math.atan2(fq.x - cb.x, fq.z - cb.z);
          L.pcd = (L.pcd || 0) - dt;
          if (fd < 1.4 && L.pcd <= 0) { L.pcd = 0.7 + Math.random() * 0.8; inp.punch = true; L.punchAt = t + 0.18; }
          if (L.punchAt && t >= L.punchAt) {
            L.punchAt = null; var f2 = rig.fistPosition ? rig.fistPosition() : cb, q2 = fr2.chestPosition(), ex = q2.x - f2.x, ey = q2.y - f2.y, ez = q2.z - f2.z;
            if (ex * ex + ey * ey + ez * ez < 1.2) {
              var dl = fd || 1, pv = new CANNON.Vec3((fq.x - cb.x) / dl * 8, 3.5, (fq.z - cb.z) / dl * 8);
              if (fr2 === R.rig) { if (window.__botHitMe) window.__botHitMe(o, pv); }
              else if (fr2.applyHit && fr2.applyHit(pv, 0.9) && H().pop) { H().pop(q2, 0xffffff); if (H().sfx) H().sfx('hit'); }
            }
          }
          if (L.say < 0) { L.say = 2 + Math.random() * 2; bubble(o, rnd(LINES.hit.concat(LINES.fight))); }
        }
      }
      // greet the player now and then
      if (me && L.say < -1 && Math.random() < dt * 0.3) { var mq = me.chestPosition(), oc = rig.chestPosition(); if (Math.hypot(mq.x - oc.x, mq.z - oc.z) < 3.5) { L.say = 4; bubble(o, rnd(LINES.player)); } }
      // stuck: hop
      var pnow = rig.position();
      if ((Math.abs(inp.moveX) + Math.abs(inp.moveZ)) > 0.4 && rig.grounded) {
        if (L.lp && Math.hypot(pnow.x - L.lp.x, pnow.z - L.lp.z) < 0.25 * dt) { L.stk = (L.stk || 0) + dt; if (L.stk > 0.9) { inp.jump = true; inp.jumpHeld = true; L.stk = 0; } } else L.stk = 0;
      }
      L.lp = { x: pnow.x, z: pnow.z };
      rig.update(inp, dt, t);
      // pads (trampolines, catapult)
      var p = rig.position(), pads = S.k.pads;
      o.padCd = o.padCd || {};
      for (var j = 0; j < pads.length; j++) { var pd = pads[j]; if (p.x < pd.x0 || p.x > pd.x1 || p.z < pd.z0 || p.z > pd.z1 || p.y < pd.y0 || p.y > pd.y1) continue; if ((o.padCd[j] || -1) > t) continue; o.padCd[j] = t + 0.7; rig.addVel(new CANNON.Vec3(pd.vx, pd.vy, pd.vz)); if (pd.onFire) pd.onFire(t); }
    });
    // drivers: car back at its stop -> get out
    S.cars.forEach(function (c) {
      var o = c.driver; if (!o) return;
      if (c.arrived) {
        c.arrived = false; c.driver = null; c.drv.visible = false; o.driving = false;
        var p = loopAt(c.s); o.rig.respawn({ x: p.x - p.dz * 2.6, y: 0.2, z: p.z + p.dx * 2.6 }, p.yaw); o.rig.setVisible(true); end(o);
      }
    });
    // cars run people over
    var people = list.filter(function (o) { return !o.driving; }).map(function (o) { return { r: o.rig, o: o }; });
    if (me && !S.me) people.push({ r: me, o: null });
    S.cars.forEach(function (c) {
      if (Math.abs(c.speed) < 3) return; var cp = c.body.position, dir = c.speed < 0 ? -1 : 1, fx = Math.sin(c.g.rotation.y) * dir, fz = Math.cos(c.g.rotation.y) * dir, csp = Math.abs(c.speed);
      people.forEach(function (pe) {
        var q = pe.r.chestPosition(), dx = q.x - cp.x, dz = q.z - cp.z, along = dx * fx + dz * fz, side = -dx * fz + dz * fx;
        if (along > 0.8 && along < 2.8 && Math.abs(side) < 1.3 && q.y < 2.5 && !(pe.r.knocked > 0)) {
          var v = new CANNON.Vec3(fx * csp * 1.2 + (side > 0 ? -1 : 1) * fz * 3, 6, fz * csp * 1.2 - (side > 0 ? -1 : 1) * fx * 3);
          if (pe.o) { if (pe.r.applyHit(v, 1.2)) { bubble(pe.o, rnd(LINES.runover), 2); if (c.driver === 'me') { pe.o.L.anger = Math.min(1, pe.o.L.anger + 0.5); if (S.city) vibe(-3, 'le héros écrase un habitant'); if (H().note) H().note('Tu as renversé ' + pe.o.name.split(' ')[0] + ' !'); } else if (c.driver) { aff(pe.o, c.driver, -0.25); pe.o.L.anger = Math.min(1, pe.o.L.anger + 0.4); } if (H().sfx) H().sfx('hit'); } }
          else if (window.__botHitMe) window.__botHitMe(c.driver && c.driver !== 'me' ? c.driver : { name: 'Une voiture' }, v);
        }
      });
    });
  }
  function meetOutcome(o, pa, R, list) {
    var k = o.L.kind, p = o.rig.position();
    if (k === 'visit') { aff(o, pa, 0.3); o.L.mood = Math.min(1, o.L.mood + 0.3); pa.L.mood = Math.min(1, (pa.L.mood || 0) + 0.3); bubble(o, 'Reviens quand tu veux !', 2.5); end(o); end(pa); }
    else if (k === 'baby') { if (!o.L.baby && !pa.L.baby) { makeBaby(o, pa); bubble(o, 'C\'est un bébé !', 3); bubble(pa, 'On est parents !', 3); if (H().sfx) H().sfx('wow'); for (var i = 0; i < 6; i++) if (H().pop) H().pop({ x: p.x + (Math.random() - 0.5) * 2, y: p.y + 1 + Math.random(), z: p.z + (Math.random() - 0.5) * 2 }, 0xff6ab4); }
      o.L.mood = 1; pa.L.mood = 1; aff(o, pa, 0.3); end(o); end(pa); }
    else { aff(o, pa, -0.3); [o, pa].forEach(function (q) { q.L.mood = Math.max(-1, (q.L.mood || 0) - 0.3); q.L.anger = Math.min(1, q.L.anger + 0.3); });
      if (Math.random() < 0.45) { start(o, 'fight', R, list, { foe: pa }); } else { bubble(o, 'Pfff, laisse tomber.', 2); end(o); end(pa); } }
  }
  function end(o) { if (o.rig.mods && o.baseSpeed) o.rig.mods.speed = o.baseSpeed; release(o); o.L.act = null; o.L.ph = 0; o.L.tm = 0; o.L.foe = null; o.rig.faceYaw = null; }
  function shoveProps(rig, r, k) {
    var c = rig.chestPosition(), f = rig.forward();
    (S.k.props || []).forEach(function (pr) { var b = pr.body, dx = b.position.x - c.x, dz = b.position.z - c.z, d = Math.hypot(dx, dz); if (d < r && dx * f.x + dz * f.z > -0.2) { var m = Math.min(4, b.mass) * k; b.applyImpulse(new CANNON.Vec3(f.x * m, m * 0.4, f.z * m), b.position); } });
  }
  function botPost(R, list, t) {
    if (S && S.city && S.city.wave) S.city.wave.mobs.forEach(function (mb) { if (!mb.gone) mb.rig.sync(t, null); });
    if (S && S.city && S.city.roam) S.city.roam.forEach(function (mb) { if (!mb.gone) mb.rig.sync(t, null); });
    if (S && S.fire) { var fl = 0.8 + Math.sin(t * 13) * 0.12 + Math.sin(t * 7.3) * 0.1; S.fire[0].scale.y = 0.6 * fl; S.fire[1].scale.y = 0.5 * (1.7 - fl); }
    list.forEach(function (o) {
      if (o.driving) return;
      var p = o.rig.position();
      if (p.y < -20 || !isFinite(p.y)) { o.rig.respawn({ x: 0, y: 0.2, z: 6 }, 0); if (o.L) end(o); }
    });
  }

  // ---------------- player tools ----------------
  function spawnProp(kind, at) {
    if (!S || !at) return;
    var f = at.f || { x: 0, z: 1 }, rec = S.k.prop(kind, at.x + f.x * 2.5, at.y + 2.5, at.z + f.z * 2.5, { color: [0xff2bd6, 0x3fe0ff, 0xffd23f, 0x7dff6a][(Math.random() * 4) | 0] });
    if (!rec) return; S.extra.push(rec);
    if (S.extra.length > 40) { var old = S.extra.shift(); S.world.remove(old.body); if (old.mesh.parent) old.mesh.parent.remove(old.mesh); var i = S.k.props.indexOf(old); if (i >= 0) S.k.props.splice(i, 1); var d = S.k.ctx.dynamic.indexOf(old); if (d >= 0) S.k.ctx.dynamic.splice(d, 1); }
  }
  function resetProps() { if (!S) return; (S.k.props || []).forEach(function (pr) { if (S.extra.indexOf(pr) < 0) homeProp(pr); }); }
  function dispose() {
    if (!S) return;
    S.cons.forEach(function (c) { try { S.world.removeConstraint(c); } catch (e) { } });
    (S.bots || []).forEach(function (o) { if (o.mb) { S.scene.remove(o.mb); o.mb = null; } });
    if (S.war && H().cam) H().cam(null);
    var ch = document.getElementById('cityHud'); if (ch) ch.remove(); (S.bots || []).forEach(function (o) { dropCarry(o); }); if (S.city) { (S.city.animals || []).concat(S.city.nodes || []).forEach(function (a) { S.scene.remove(a.m); }); (S.city.orbs || []).forEach(function (ob) { S.scene.remove(ob); }); } (S.bots || []).forEach(function (o) { if (o.crown) { S.scene.remove(o.crown); o.crown = null; } if (o.L && o.L.monster && H().tint) H().tint(o.id, 0, 0); });
    if (S.city && S.city.wave) S.city.wave.mobs.forEach(killMobRig); if (S.city) (S.city.arrows || []).forEach(function (a) { S.scene.remove(a.m); });
    (S.bots || []).forEach(function (o) { if (o.bub) { S.scene.remove(o.bub.sp); o.bub.tx.dispose(); o.bub.sp.material.dispose(); o.bub = null; } });
    S = null;
  }
  window.Sandbox = { _S: function () { return S; }, _pp: function (q) { placePiece(q); }, city: function () { if (S) S.forceCity = true; }, wave: function () { if (S && S.city && !S.city.wave) startWave(S.bots); }, war: function () { if (S) S.forceWar = true; }, toggleDrive: toggleDrive, drive: drive, driving: driving, carView: carView, carNear: carNear, build: build, spawnProp: spawnProp, resetProps: resetProps, active: function () { return !!S; }, mobs: function (all) { var a = S && S.city && S.city.wave ? S.city.wave.mobs : []; if (all && S && S.city && S.city.roam) a = a.concat(S.city.roam); return a.filter(function (m) { return !m.gone && !m.dead; }); }, hurtMob: function (mb, f, d) { if (S) hurtMob(mb, f, d); }, waveN: function (n) { if (S && S.city) { S.city.waveN = n - 1; if (!S.city.wave) startWave(S.bots); } } };
})();
