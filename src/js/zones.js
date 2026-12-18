// Cube Ragdoll Race — DUO CHOC: 2 teams fight over capture zones. Every round a new duo set (5 sets, each with an
// attacker and a support: own armour, weapon, idle animation, hit effect and mechanic). Teammates swap roles with a
// high five (E). Status effects: brûlure, électrifié, béni, maudit. Comeback events now and then for the trailing team.
// Host-authoritative scoring; bots (solo) are simulated by the host only.
(function () {
  'use strict';
  var T = THREE, Z = null, H = null;
  var TEAM = [{ n: 'ROUGES', c: 0xff3a3a, css: '#ff3a3a' }, { n: 'BLEUS', c: 0x3a8dff, css: '#3a8dff' }];
  var ROUND_PTS = 45, WIN_ROUNDS = 3, BASE_X = 16;
  // ---------------- the 5 duo sets ----------------
  var SETS = [
    { k: 'chev', name: '⚔️ CHEVALIERS', roles: [
      { k: 'paladin', n: 'Paladin', e: '🗡', d: 'ATTAQUE · Épée bénie : frappes ×1.6, coups lumineux', pow: 1.6, fx: 0xfff2a8 },
      { k: 'pretre', n: 'Prêtre', e: '✝', d: 'SOUTIEN · Bénit ses alliés proches (recul ÷2) · ses coups maudissent', aura: 'beni', st: 'maudit', fx: 0xffe066 }] },
    { k: 'pyro', name: '🔥 PYROS', roles: [
      { k: 'flamme', n: 'Lance-flammes', e: '🔥', d: 'ATTAQUE · Ses coups brûlent (plus lent, sautille)', st: 'brule', pow: 1.2, fx: 0xff7a1a },
      { k: 'forgeron', n: 'Forgeron', e: '🔨', d: 'SOUTIEN · Frappe en l\'air = onde de feu à l\'atterrissage · saute haut', pound: 'brule', jump: 1.3, fx: 0xff4a00 }] },
    { k: 'tesla', name: '⚡ TESLA', roles: [
      { k: 'electro', n: 'Électro', e: '⚡', d: 'ATTAQUE · Gants à bobines : ses coups électrocutent (stun)', st: 'elec', fx: 0x7fe8ff },
      { k: 'dynamo', n: 'Dynamo', e: '🔋', d: 'SOUTIEN · Compte double dans la zone · alliés proches survoltés (+25 % vitesse)', weight: 2, aura: 'volt', speed: 0.92, fx: 0x3fd0ff }] },
    { k: 'necro', name: '☠ NÉCROS', roles: [
      { k: 'faucheur', n: 'Faucheur', e: '💀', d: 'ATTAQUE · Faux : frappes ×1.3 qui maudissent', st: 'maudit', pow: 1.3, fx: 0xb04aff },
      { k: 'chaman', n: 'Chaman', e: '🪬', d: 'SOUTIEN · Aspire les ennemis proches vers lui · compte double', pull: 6.5, weight: 2, fx: 0x8a3aff }] },
    { k: 'mecha', name: '🦾 MÉCHAS', roles: [
      { k: 'belier', n: 'Bélier', e: '🦾', d: 'ATTAQUE · Bras-canon : frappes ×1.9, rapide', pow: 1.9, speed: 1.12, fx: 0xffd23f },
      { k: 'tremplin', n: 'Tremplin', e: '🌀', d: 'SOUTIEN · Saute très haut · ses alliés qui lui sautent sur la tête sont catapultés', jump: 1.55, bounce: true, fx: 0x7dff6a }] }
  ];
  var CFGS = [
    { n: 'LE TRÔNE', z: [[0, 1.2, 0, 3]] },
    { n: 'LES JUMELLES', z: [[0, 0, 9, 3], [0, 0, -9, 3]] },
    { n: 'LE TRIO', z: [[0, 1.2, 0, 2.4], [0, 0, 9.5, 2.4], [0, 0, -9.5, 2.4]] },
    { n: 'LA BALADEUSE', move: true, z: [[9, 0, 0, 3.2]] },
    { n: 'LES COINS', z: [[-9, 0, 9.5, 2.3], [9, 0, -9.5, 2.3], [9, 0, 9.5, 2.3], [-9, 0, -9.5, 2.3]] }
  ];
  var ST = { brule: { d: 3, n: 'BRÛLÉ', c: '#ff7a1a' }, elec: { d: 1.4, n: 'ÉLECTRIFIÉ', c: '#7fe8ff' }, beni: { d: 3, n: 'BÉNI', c: '#ffe066' }, maudit: { d: 5, n: 'MAUDIT', c: '#b04aff' } };

  // ---------------- arena ----------------
  var ARENAS = [
    { n: 'PLATEAU TÉLÉ 90s', bg: 0x1a1030, fa: '#f2ece0', fb: '#d8d0c4', base: 0x2a2640, tower: 0x5a4a8a, ramp: 0xffd23f, wall: 0xff2bd6, crate: 0x3fe0ff, deco: [0xff2bd6, 0x3fe0ff, 0xffd23f], kind: 'cube', hemi: [0xffeedd, 0x403060] },
    { n: 'NÉON TOKYO', bg: 0x05060f, fa: '#1a1c2a', fb: '#12131e', base: 0x0a0b14, tower: 0x1a1c2a, ramp: 0xff2bd6, wall: 0x3fe0ff, crate: 0xff2bd6, deco: [0xff2bd6, 0x3fe0ff, 0x8a5cff], kind: 'tower', hemi: [0x8080ff, 0x200030] },
    { n: 'TEMPLE MAYA', bg: 0x7ac8e8, fa: '#b8a888', fb: '#a89878', base: 0x6a5a40, tower: 0x8a7a5a, ramp: 0x5a8a3a, wall: 0x6a8a4a, crate: 0x9a8a6a, deco: [0x3a7a2a, 0x5a9a3a, 0x2a5a1a], kind: 'jungle', hemi: [0xffffee, 0x405020] },
    { n: 'FOSSE DE LAVE', bg: 0x2a0a05, fa: '#3a3030', fb: '#2a2222', base: 0x1a1414, tower: 0x4a3a3a, ramp: 0xff5a00, wall: 0x6a2a1a, crate: 0x5a4a4a, deco: [0xff5a00, 0xff2a00, 0xffd23f], kind: 'lava', hemi: [0xffa070, 0x401000] },
    { n: 'BANQUISE', bg: 0xbfe6ff, fa: '#f4fbff', fb: '#dcefff', base: 0x9ac8e8, tower: 0xbfe0f8, ramp: 0x7ac0ff, wall: 0x5aa0e8, crate: 0xe8f6ff, deco: [0xffffff, 0xbfe6ff, 0x9ad8ff], kind: 'ice', hemi: [0xffffff, 0x6080a0] }
  ];
  function build(ctx) {
    var sc = ctx.scene, add = ctx.addBox, A = ARENAS[(ctx.rng() * ARENAS.length) | 0];
    sc.background = new T.Color(A.bg); sc.fog = new T.Fog(A.bg, 60, 150);
    sc.add(new T.HemisphereLight(A.hemi[0], A.hemi[1], 0.8));
    var sun = new T.DirectionalLight(0xffffff, A.kind === 'tower' ? 0.45 : 0.85); sun.position.set(14, 40, 10); sc.add(sun); sc.add(sun.target);
    add({ size: [42, 1, 32], pos: [0, -0.5, 0], color: A.base });
    var cv = document.createElement('canvas'); cv.width = cv.height = 256; var g = cv.getContext('2d');
    for (var i = 0; i < 8; i++) for (var j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? A.fa : A.fb; g.fillRect(i * 32, j * 32, 32, 32); }
    if (A.kind === 'tower') { g.strokeStyle = '#3fe0ff'; g.lineWidth = 2; for (var q2 = 0; q2 <= 256; q2 += 64) { g.beginPath(); g.moveTo(q2, 0); g.lineTo(q2, 256); g.moveTo(0, q2); g.lineTo(256, q2); g.stroke(); } }
    var tex = new T.CanvasTexture(cv); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(10, 8);
    var fl = new T.Mesh(new T.PlaneGeometry(42, 32), new T.MeshLambertMaterial({ map: tex })); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.01; fl.receiveShadow = true; sc.add(fl);
    [-1, 1].forEach(function (s, ti) {
      var b = new T.Mesh(new T.PlaneGeometry(6, 10), new T.MeshBasicMaterial({ color: TEAM[ti].c, transparent: true, opacity: 0.55 })); b.rotation.x = -Math.PI / 2; b.position.set(s * BASE_X, 0.02, 0); sc.add(b);
      add({ size: [0.6, 5, 10], pos: [s * 20.7, 2.5, 0], color: TEAM[ti].c });
      for (var k = -1; k <= 1; k += 2) { var pil = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 9, 8), new T.MeshLambertMaterial({ color: TEAM[ti].c, emissive: TEAM[ti].c, emissiveIntensity: 0.4 })); pil.position.set(s * 20.7, 4.5, k * 5.4); sc.add(pil); }
    });
    add({ size: [7, 1.2, 7], pos: [0, 0.6, 0], color: A.tower });
    [-1, 1].forEach(function (s) { var L = 4.4, a = Math.atan2(1.2, L); add({ size: [L + 0.2, 0.3, 3.2], pos: [s * (3.5 + L / 2), 0.55, 0], rot: [0, 0, -s * a], color: A.ramp }); });
    [[-9, 0], [9, 0]].forEach(function (p) { add({ size: [1, 1.6, 4.5], pos: [p[0], 0.8, p[1]], color: A.wall }); });
    [[-5, 12], [5, -12], [-5, -12], [5, 12]].forEach(function (p) { add({ size: [1.6, 0.9, 1.6], pos: [p[0], 0.45, p[1]], color: A.crate }); });
    // theme decor around the arena
    var rnd = ctx.rng;
    for (var q = 0; q < 40; q++) {
      var a2 = q / 40 * Math.PI * 2, r = 36 + rnd() * 18, x = Math.cos(a2) * r, z = Math.sin(a2) * r, col = A.deco[q % 3], m;
      if (A.kind === 'cube') { m = new T.Mesh(new T.BoxGeometry(2, 2, 2), new T.MeshBasicMaterial({ color: col })); m.position.set(x, -6 + (q % 7) * 3, z); m.rotation.set(q, q * 2, 0); }
      else if (A.kind === 'tower') { var h = 15 + rnd() * 40; m = new T.Mesh(new T.BoxGeometry(5, h, 5), new T.MeshLambertMaterial({ color: 0x0c0d18, emissive: col, emissiveIntensity: 0.12 })); m.position.set(x, h / 2 - 20, z); var st = new T.Mesh(new T.BoxGeometry(5.1, 0.4, 5.1), new T.MeshBasicMaterial({ color: col })); st.position.y = h / 2 - 2; m.add(st); }
      else if (A.kind === 'jungle') { m = new T.Group(); var tr = new T.Mesh(new T.CylinderGeometry(0.6, 0.9, 20, 6), new T.MeshLambertMaterial({ color: 0x5a3a1a })); tr.position.y = 0; m.add(tr); var lf = new T.Mesh(new T.IcosahedronGeometry(5 + rnd() * 3, 0), new T.MeshLambertMaterial({ color: col })); lf.position.y = 11; m.add(lf); m.position.set(x, -12, z); }
      else if (A.kind === 'lava') { m = new T.Mesh(new T.ConeGeometry(3 + rnd() * 3, 10 + rnd() * 14, 6), new T.MeshLambertMaterial({ color: 0x2a1a1a, emissive: 0x401000 })); m.position.set(x, -10, z); }
      else { m = new T.Mesh(new T.ConeGeometry(2 + rnd() * 2, 6 + rnd() * 10, 5), new T.MeshLambertMaterial({ color: col })); m.position.set(x, -8, z); m.rotation.z = (rnd() - 0.5) * 0.4; }
      sc.add(m);
    }
    if (A.kind === 'lava') { var lv = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshBasicMaterial({ color: 0xff4a00 })); lv.rotation.x = -Math.PI / 2; lv.position.y = -9; sc.add(lv); sc.add(new T.PointLight(0xff5a00, 1.2, 60)); }
    if (A.kind === 'ice') { [[-5, 6], [5, -6]].forEach(function (p) { add({ size: [4, 0.06, 4], pos: [p[0], 0.03, p[1]], color: 0xbfe6ff, material: ctx.materials.ice }); }); var sea = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshLambertMaterial({ color: 0x1a5a8a })); sea.rotation.x = -Math.PI / 2; sea.position.y = -9; sc.add(sea); }
    if (A.kind === 'jungle') { var gr = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshLambertMaterial({ color: 0x2a5a1a })); gr.rotation.x = -Math.PI / 2; gr.position.y = -14; sc.add(gr); }
    return { id: 'zones', name: A.n, spawn: { x: -BASE_X, y: 0.1, z: 0, yaw: Math.PI / 2 }, killY: -8.5, ladders: [], checkpoints: [], powerups: [], sun: sun, update: function () { }, center: { x: 0, y: 0, z: 0 } };
  }

  // ---------------- gear (armour + weapon per role) ----------------
  function mat(c, em, o) { var m = new T.MeshLambertMaterial({ color: c, emissive: em || 0x000000, transparent: !!(o && o.op), opacity: o && o.op || 1 }); if (em) m.emissiveIntensity = (o && o.ei) || 0.6; return m; }
  function bx(w, h, d, c, x, y, z, em) { var m = new T.Mesh(new T.BoxGeometry(w, h, d), c.isMaterial ? c : mat(c, em)); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; return m; }
  function cy(r, h, c, x, y, z, em, seg) { var m = new T.Mesh(new T.CylinderGeometry(r, r, h, seg || 10), c.isMaterial ? c : mat(c, em)); m.position.set(x || 0, y || 0, z || 0); return m; }
  function grp() { var g = new T.Group(); for (var i = 0; i < arguments.length; i++) g.add(arguments[i]); return g; }
  function emoji(ch, size) {
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'); g.font = '52px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 32, 36);
    var s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); s.scale.set(size, size, 1); return s;
  }
  var GEAR = {
    paladin: function (tc) {
      var steel = mat(0xd8dde4, 0x222222, { ei: 0.2 }), blade = mat(0xffffff, 0xfff2a8, { ei: 0.9 });
      var helm = grp(bx(0.31, 0.33, 0.31, steel, 0, 0.01, 0), bx(0.25, 0.03, 0.02, 0x15171a, 0, 0.03, 0.16), bx(0.05, 0.16, 0.22, tc, 0, 0.24, -0.02, tc));
      var sword = grp(bx(0.05, 0.05, 0.1, 0x6a4a2a, 0, 0, 0), bx(0.26, 0.04, 0.05, 0xffd23f, 0, 0, 0.07), bx(0.06, 0.03, 0.85, blade, 0, 0, 0.5));
      sword.position.set(0, -0.22, 0.03);
      var shield = grp(bx(0.04, 0.46, 0.36, tc, 0, 0, 0, tc), bx(0.05, 0.32, 0.06, 0xffd23f, 0.01, 0, 0), bx(0.05, 0.06, 0.24, 0xffd23f, 0.01, 0.05, 0)); shield.position.set(0.09, -0.1, 0.04);
      return [{ part: 'head', obj: helm }, { part: 'torso', obj: grp(bx(0.47, 0.42, 0.29, steel, 0, 0.02, 0), bx(0.06, 0.3, 0.3, tc, 0, 0.02, 0.005, tc)) },
        { part: 'uArmL', obj: bx(0.17, 0.1, 0.16, steel, 0, 0.12, 0) }, { part: 'uArmR', obj: bx(0.17, 0.1, 0.16, steel, 0, 0.12, 0) },
        { part: 'lArmR', obj: sword, upd: function (t) { blade.emissiveIntensity = 0.6 + 0.4 * Math.sin(t * 6); } }, { part: 'lArmL', obj: shield }];
    },
    pretre: function (tc) {
      var orb = cy(0.09, 0.18, 0xffffff, 0, 0.75, 0, 0xffe066, 8);
      var staff = grp(cy(0.025, 1.4, 0xc89a3a, 0, 0.1, 0), orb, bx(0.2, 0.03, 0.03, 0xffd23f, 0, 0.62, 0)); staff.position.set(0, -0.2, 0.06);
      var halo = new T.Mesh(new T.TorusGeometry(0.17, 0.02, 6, 20), new T.MeshBasicMaterial({ color: 0xffe066 })); halo.rotation.x = Math.PI / 2; halo.position.y = 0.3;
      return [{ part: 'head', obj: grp(bx(0.2, 0.3, 0.2, 0xffffff, 0, 0.27, 0), bx(0.05, 0.3, 0.21, 0xffd23f, 0, 0.27, 0), halo), upd: function (t) { halo.rotation.z = t * 2; halo.position.y = 0.48 + 0.03 * Math.sin(t * 3); } },
        { part: 'torso', obj: grp(bx(0.46, 0.5, 0.28, 0xf6f2ea, 0, -0.04, 0), bx(0.06, 0.5, 0.29, tc, 0, -0.04, 0, tc)) },
        { part: 'pelvis', obj: bx(0.4, 0.42, 0.27, 0xf6f2ea, 0, -0.2, 0) },
        { part: 'lArmR', obj: staff, upd: function (t) { orb.material.emissiveIntensity = 0.6 + 0.5 * Math.sin(t * 4); } }];
    },
    flamme: function (tc) {
      var fl = new T.Sprite(new T.SpriteMaterial({ color: 0xff7a1a, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); fl.position.set(0, 0, 0.5);
      var noz = grp(cy(0.05, 0.45, 0x3a3a3a, 0, 0, 0.22), cy(0.07, 0.08, 0xff3a00, 0, 0, 0.45, 0xff3a00), fl); noz.children[0].rotation.x = Math.PI / 2; noz.children[1].rotation.x = Math.PI / 2; noz.position.set(0, -0.2, 0.03);
      return [{ part: 'torso', obj: grp(bx(0.46, 0.36, 0.27, 0x8a2a1a, 0, 0, 0), cy(0.09, 0.46, 0xd02a1a, -0.1, 0.02, -0.22, 0x400000), cy(0.09, 0.46, 0xd02a1a, 0.1, 0.02, -0.22, 0x400000), bx(0.47, 0.06, 0.28, tc, 0, -0.14, 0, tc)) },
        { part: 'head', obj: grp(bx(0.29, 0.3, 0.3, 0x3a3a3a, 0, 0, 0), cy(0.06, 0.05, 0x9ff4ff, -0.06, 0.04, 0.16, 0x204050), cy(0.06, 0.05, 0x9ff4ff, 0.06, 0.04, 0.16, 0x204050), cy(0.05, 0.1, 0x666666, 0, -0.08, 0.17)) },
        { part: 'lArmR', obj: noz, upd: function (t) { var s = 0.25 + 0.12 * Math.random(); fl.scale.set(s, s, 1); } }];
    },
    forgeron: function (tc) {
      var head = bx(0.22, 0.2, 0.32, 0x4a4a52, 0, 0.68, 0, 0xff4a00);
      var ham = grp(cy(0.03, 0.8, 0x6a4a2a, 0, 0.32, 0), head); ham.position.set(0, -0.2, 0.05);
      return [{ part: 'torso', obj: grp(bx(0.4, 0.46, 0.05, 0x7a4a2a, 0, -0.05, 0.14), bx(0.1, 0.1, 0.06, tc, 0, 0.1, 0.17, tc)) },
        { part: 'head', obj: grp(bx(0.3, 0.12, 0.3, 0x5a5a62, 0, 0.12, 0), bx(0.34, 0.03, 0.34, 0x5a5a62, 0, 0.07, 0), bx(0.27, 0.05, 0.03, 0x15171a, 0, 0.02, 0.15)) },
        { part: 'lArmR', obj: ham, upd: function (t) { head.material.emissiveIntensity = 0.3 + 0.3 * Math.sin(t * 5); } }];
    },
    electro: function (tc) {
      function coil() { var g = grp(cy(0.075, 0.24, 0xc87a3a, 0, -0.08, 0, 0x7fe8ff, 12)); for (var i = 0; i < 3; i++) { var r = new T.Mesh(new T.TorusGeometry(0.08, 0.015, 5, 14), new T.MeshBasicMaterial({ color: 0x7fe8ff })); r.rotation.x = Math.PI / 2; r.position.y = -0.17 + i * 0.08; g.add(r); } return g; }
      var cl = coil(), cr = coil();
      return [{ part: 'lArmL', obj: cl }, { part: 'lArmR', obj: cr, upd: function (t) { var k = Math.random() < 0.3 ? 1.2 : 0.4; cl.children[0].material.emissiveIntensity = k; cr.children[0].material.emissiveIntensity = k; } },
        { part: 'torso', obj: grp(bx(0.46, 0.4, 0.28, 0x1a2a4a, 0, 0, 0), bx(0.12, 0.2, 0.29, 0xffd23f, 0, 0.04, 0, 0x7fe8ff), bx(0.47, 0.05, 0.29, tc, 0, -0.15, 0, tc)) },
        { part: 'head', obj: grp(bx(0.29, 0.06, 0.06, 0x15171a, 0, 0.04, 0.14), cy(0.05, 0.04, 0x7fe8ff, -0.07, 0.04, 0.17, 0x7fe8ff), cy(0.05, 0.04, 0x7fe8ff, 0.07, 0.04, 0.17, 0x7fe8ff)) }];
    },
    dynamo: function (tc) {
      var top = new T.Mesh(new T.TorusGeometry(0.16, 0.05, 8, 18), mat(0xc0c8d0, 0x3fd0ff)); top.rotation.x = Math.PI / 2; top.position.set(0, 0.55, -0.22);
      var ball = cy(0.04, 0.06, 0xffffff, 0, 0.3, 0, 0x3fd0ff, 8);
      return [{ part: 'torso', obj: grp(bx(0.46, 0.4, 0.28, 0x2a3a4a, 0, 0, 0), cy(0.07, 0.7, 0xc87a3a, 0, 0.2, -0.22), top, bx(0.47, 0.05, 0.29, tc, 0, -0.15, 0, tc)), upd: function (t) { top.rotation.z = t * 4; top.material.emissiveIntensity = 0.5 + 0.5 * Math.abs(Math.sin(t * 7)); } },
        { part: 'head', obj: grp(bx(0.3, 0.12, 0.3, 0x2a3a4a, 0, 0.12, 0), cy(0.012, 0.3, 0x999999, 0, 0.3, 0), ball), upd: function (t) { ball.material.emissiveIntensity = Math.random() < 0.2 ? 1.5 : 0.4; } }];
    },
    faucheur: function (tc) {
      var bl = new T.Mesh(new T.BoxGeometry(0.03, 0.12, 0.6), mat(0xd8d0ff, 0xb04aff));
      bl.position.set(0, 0.86, 0.26); bl.rotation.x = 0.35;
      var scy = grp(cy(0.025, 1.6, 0x2a1a2a, 0, 0.1, 0), bl); scy.position.set(0, -0.22, 0.05);
      return [{ part: 'head', obj: grp(bx(0.34, 0.36, 0.33, 0x15121a, 0, 0.03, -0.02), bx(0.24, 0.2, 0.02, 0x000000, 0, 0, 0.15)) },
        { part: 'torso', obj: grp(bx(0.48, 0.44, 0.3, 0x15121a, 0, 0, 0), bx(0.5, 0.95, 0.04, 0x2a1030, 0, -0.38, -0.17), bx(0.08, 0.3, 0.31, tc, 0, 0.04, 0, tc)) },
        { part: 'lArmR', obj: scy, upd: function (t) { bl.material.emissiveIntensity = 0.4 + 0.5 * Math.abs(Math.sin(t * 3)); } }];
    },
    chaman: function (tc) {
      var orb = cy(0.1, 0.2, 0x8a3aff, 0, 0.72, 0, 0x8a3aff, 10);
      var st = grp(cy(0.03, 1.3, 0x5a3a1a, 0, 0.08, 0), bx(0.16, 0.16, 0.16, 0xf2ece0, 0, 0.6, 0), orb); st.position.set(0, -0.2, 0.06);
      var feathers = grp(); for (var i = -2; i <= 2; i++) { var f = bx(0.05, 0.3, 0.02, i % 2 ? tc : 0xffd23f, i * 0.07, 0.3, -0.05, i % 2 ? tc : 0); f.rotation.z = -i * 0.25; feathers.add(f); }
      return [{ part: 'head', obj: grp(bx(0.29, 0.3, 0.04, 0xf2ece0, 0, 0, 0.16), bx(0.07, 0.06, 0.02, 0x000000, -0.06, 0.04, 0.185), bx(0.07, 0.06, 0.02, 0x000000, 0.06, 0.04, 0.185), feathers) },
        { part: 'torso', obj: grp(bx(0.47, 0.4, 0.29, 0x5a3a1a, 0, 0, 0), bx(0.48, 0.06, 0.3, tc, 0, 0.08, 0, tc)) },
        { part: 'lArmR', obj: st, upd: function (t) { orb.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(t * 5); orb.position.y = 0.72 + 0.03 * Math.sin(t * 3); } }];
    },
    belier: function (tc) {
      var fist = bx(0.24, 0.2, 0.24, 0x3a3a3a, 0, -0.32, 0);
      var arm = grp(bx(0.2, 0.34, 0.2, 0xffd23f, 0, -0.08, 0), bx(0.21, 0.05, 0.21, 0x15171a, 0, -0.02, 0), bx(0.21, 0.05, 0.21, 0x15171a, 0, -0.14, 0), fist);
      return [{ part: 'lArmR', obj: arm, upd: function (t) { fist.position.y = -0.32 - 0.03 * Math.max(0, Math.sin(t * 9)); } },
        { part: 'uArmR', obj: bx(0.2, 0.2, 0.2, 0xffd23f, 0, 0.08, 0) },
        { part: 'torso', obj: grp(bx(0.46, 0.4, 0.28, 0x3a3a3a, 0, 0, 0), bx(0.3, 0.1, 0.29, 0xffd23f, 0, 0.1, 0), bx(0.47, 0.05, 0.29, tc, 0, -0.15, 0, tc)) },
        { part: 'head', obj: grp(bx(0.3, 0.32, 0.3, 0xffd23f, 0, 0.01, 0), bx(0.26, 0.08, 0.02, 0xff3a2a, 0, 0.03, 0.155, 0xff3a2a)) }];
    },
    tremplin: function (tc) {
      function spring() { var g = grp(); for (var i = 0; i < 4; i++) { var r = new T.Mesh(new T.TorusGeometry(0.07, 0.018, 5, 12), mat(0x7dff6a, 0x204010)); r.rotation.x = Math.PI / 2; r.position.y = -0.24 - i * 0.05; g.add(r); } return g; }
      var sl = spring(), sr = spring(), prop = grp(bx(0.6, 0.015, 0.06, tc, 0, 0, 0, tc), bx(0.06, 0.015, 0.6, 0xffd23f, 0, 0, 0));
      prop.position.y = 0.33;
      return [{ part: 'shinL', obj: sl }, { part: 'shinR', obj: sr, upd: function (t) { var s = 1 + 0.15 * Math.sin(t * 8); sl.scale.y = sr.scale.y = s; } },
        { part: 'head', obj: grp(bx(0.3, 0.1, 0.3, 0x7dff6a, 0, 0.14, 0), cy(0.015, 0.14, 0x15171a, 0, 0.25, 0), prop), upd: function (t) { prop.rotation.y = t * 18; } },
        { part: 'torso', obj: grp(bx(0.46, 0.4, 0.28, 0x2a5a2a, 0, 0, 0), bx(0.47, 0.05, 0.29, tc, 0, -0.15, 0, tc)) }];
    }
  };

  // ---------------- helpers ----------------
  function me() { return H.Net.id; }
  function botList() { return window.Bots ? Bots.list() : []; }
  function botOf(id) { var b = botList(); for (var i = 0; i < b.length; i++) if (b[i].id === id) return b[i]; return null; }
  function rigOf(id) { var R = Z.R; if (id === me()) return R.rig; var b = botOf(id); if (b) return b.rig; return R.remotes[id] || null; }
  function isLocal(id) { return id === me() || !!botOf(id); }
  // each team: [attacker set, support set] (same set normally; mixed in 🎲 random mode)
  function roleOf(id) { var ri = Z.role[id] || 0, cb = Z.combo && Z.combo[Z.team[id] || 0], si = cb ? cb[ri] : Z.order[Math.max(0, Z.round) % SETS.length]; return SETS[si].roles[ri]; }
  function setName() { if (!Z.combo) return SETS[Z.order[Math.max(0, Z.round) % SETS.length]].name; if (!Z.mix) return SETS[Z.combo[0][0]].name + ' vs ' + SETS[Z.combo[1][0]].name; var t = function (k) { var c = Z.combo[k]; return SETS[c[0]].roles[0].e + '+' + SETS[c[1]].roles[1].e; }; return '🎲 SETS RANDOM (' + t(0) + ' vs ' + t(1) + ')'; }
  function mates(id) { return Z.ids.filter(function (o) { return o !== id && Z.team[o] === Z.team[id]; }); }
  function foes(id) { return Z.ids.filter(function (o) { return Z.team[o] !== Z.team[id]; }); }
  function mate(a, b) { return Z && Z.team[a] != null && Z.team[a] === Z.team[b]; }
  function pos(id) { var r = rigOf(id); if (!r || (r.hasPose && !r.hasPose())) return null; return r.position(); }
  function d2(a, b) { var dx = a.x - b.x, dz = a.z - b.z; return Math.sqrt(dx * dx + dz * dz); }
  function hasSt(id, k) { var s = Z.st[id]; return !!(s && s[k] && s[k] > H.raceTime()); }
  function nearRole(id, list, key, r) { var p = pos(id); if (!p) return null; for (var i = 0; i < list.length; i++) { var o = list[i], rr = roleOf(o); if (!rr[key]) continue; var q = pos(o); if (q && d2(p, q) < r && Math.abs(p.y - q.y) < 2.5) return o; } return null; }
  function blessed(id) { if (hasSt(id, 'beni')) return true; var o = nearRole(id, mates(id), 'aura', 5); return !!(o && roleOf(o).aura === 'beni'); }
  function volted(id) { var o = nearRole(id, mates(id), 'aura', 5); return !!(o && roleOf(o).aura === 'volt'); }
  function speedMul(id) { var r = roleOf(id); return (r.speed || 1) * (hasSt(id, 'brule') ? 0.85 : 1) * (hasSt(id, 'maudit') ? 0.75 : 1) * (volted(id) ? 1.25 : 1); }
  function jumpMul(id) { var r = roleOf(id); return (r.jump || 1) * (hasSt(id, 'maudit') ? 0.75 : 1); }
  function kbMul(id) { return (blessed(id) ? 0.5 : 1) * (hasSt(id, 'maudit') ? 1.35 : 1); }
  function zonePos(i) {
    var c = CFGS[Z.cfg], z = c.z[i];
    if (c.move) { var tt = Math.max(0, H.raceTime() - Z.rs), a = tt * Math.PI * 2 / 30; return { x: Math.cos(a) * 9.5, y: z[1], z: Math.sin(a) * 9.5, r: z[3] }; }
    return { x: z[0], y: z[1], z: z[2], r: z[3] };
  }

  // ---------------- statuses ----------------
  function setStatus(id, k, dur, quiet) {
    if (!Z.st[id]) Z.st[id] = {};
    Z.st[id][k] = H.raceTime() + (dur || ST[k].d);
    if (!quiet) H.Net.send({ type: 'zst', id: id, k: k, dur: dur || ST[k].d });
    var r = rigOf(id), p = r && r.chestPosition ? r.chestPosition() : null;
    if (p) { H.spawnText({ x: p.x, y: p.y + 0.9, z: p.z }, ST[k].n, ST[k].c); H.spawnRing(p, parseInt(ST[k].c.slice(1), 16)); }
    if (k === 'elec' && isLocal(id) && r) { r.applyHit(new CANNON.Vec3(0, 2, 0), dur || ST[k].d); }
    if (k === 'elec') H.sfx('zap'); else if (k === 'brule') H.sfx('boom'); else if (k === 'maudit') H.sfx('wow'); else if (k === 'beni') H.sfx('kaching');
    if (id === me()) H.flashNote(ST[k].n + ' !');
  }
  // a hit on any player id: local targets (me, bots) are hit here, remote ones get a network message
  function hitAny(id, v, stun, st, from) {
    if (mate(id, from)) return;
    if (!isLocal(id)) { H.Net.sendTo(id, { type: 'hit', v: v, stun: stun, zs: st || null }); return; }
    var r = rigOf(id); if (!r || r.mods.shield) return;
    var k = kbMul(id);
    if (r.applyHit(new CANNON.Vec3(v.x * k, v.y * k, v.z * k), stun * Math.min(1.3, k))) {
      var p = r.chestPosition(); H.spawnPop(p, 0xffffff); H.sfx('hit');
      if (id === me()) { H.shake(0.35); H.flashNote((Z.R.names[from] || '?') + ' t\'a frappé !'); }
      if (st) setStatus(id, st);
      hitFx(from, p);
      if (Z.role[from] === 1) gain(Z.team[from], 5);
    }
  }
  function hitFx(from, p) { var r = roleOf(from); for (var i = 0; i < 14; i++) { var a = Math.random() * 6.28, s = 2 + Math.random() * 4; H.part(p, r.fx || 0xffffff, 0.35, 0.45, { x: Math.cos(a) * s, y: Math.random() * 4, z: Math.sin(a) * s }); } }

  // ---------------- begin / rounds ----------------
  function begin(R, m, hooks) {
    H = hooks; dispose();
    Z = { R: R, ids: m.roster.slice(), team: {}, role: {}, st: {}, sw: {}, gearSig: {}, gear: {}, fxm: {}, round: -1, wins: [0, 0], sc: [0, 0], owners: [], order: m.zorder || [0, 1, 2, 3, 4], mix: !!m.zmix, combo: null, gauge: [0, 0], cfg: 0, rs: 0, host: !!(H.Net.isHost || H.solo()), nextT: 0, evT: 12, relCd: 0, over: false, zm: [], lastCfg: -1, sendT: 0 };
    window.__zones = Z;
    // teams: alternate the roster; solo: you + 1 bot vs 2 bots
    Z.ids.forEach(function (id, i) { Z.team[id] = i % 2; });
    if (H.solo()) {
      var spec = H.spec(), bl = Bots.spawn(R, spec ? 4 : 3, { seed: R.seed || 1 });
      R.botsInit = true; R.spec = spec; R.specIdx = 0;
      if (spec) { var tu = document.getElementById('tuto'); if (tu) tu.classList.remove('on'); Z.ids = []; delete Z.team[me()]; R.rig.setVisible(false); var sh = document.getElementById('specHud'); if (sh) sh.style.top = '112px'; }
      bl.forEach(function (b, i) { b.name = b.name + ' ' + b.P.e; R.names[b.id] = b.name; Z.ids.push(b.id); Z.team[b.id] = spec ? i % 2 : (i === 0 ? 0 : 1); });
      if (spec) setTimeout(function () { if (Z) H.specLabel(); }, 0);
      window.__botHitMe = function () { };
    }
    // HUD
    var hud = document.createElement('div'); hud.id = 'zhud';
    hud.innerHTML = '<div class="zt"><span class="zn" style="color:' + TEAM[0].css + '">ROUGES <b id="zw0"></b><div class="zg"><i id="zg0"></i></div></span><div class="zbar"><i id="zb0" style="background:' + TEAM[0].css + '"></i><i id="zb1" style="background:' + TEAM[1].css + '"></i></div><span class="zn" style="color:' + TEAM[1].css + '"><b id="zw1"></b> BLEUS<div class="zg"><i id="zg1"></i></div></span></div><div id="zset"></div>';
    document.body.appendChild(hud);
    var card = document.createElement('div'); card.id = 'zrole'; document.body.appendChild(card);
    if (R.lvl && R.lvl.name) H.toast('Arène : ' + R.lvl.name);
    if (Z.host) newRound();
  }
  function newRound() {
    Z.round++; Z.sc = [0, 0]; Z.gauge = [0, 0];
    var c; do { c = (Math.random() * CFGS.length) | 0; } while (c === Z.lastCfg); Z.cfg = c; Z.lastCfg = c;
    [0, 1].forEach(function (t) { var ms = Z.ids.filter(function (id) { return Z.team[id] === t; }), f = Math.random() < 0.5 ? 0 : 1; ms.forEach(function (id, i) { Z.role[id] = (i + f) % 2; }); });
    var so = Z.order[Z.round % SETS.length], rnd = function () { return (Math.random() * SETS.length) | 0; };
    var so2 = Z.order[(Z.round + 2) % SETS.length]; // the two teams never get the same set
    if (Z.mix) { do { Z.combo = [[rnd(), rnd()], [rnd(), rnd()]]; } while (Z.combo[0][0] === Z.combo[1][0] || Z.combo[0][1] === Z.combo[1][1]); }
    else Z.combo = Math.random() < 0.5 ? [[so, so], [so2, so2]] : [[so2, so2], [so, so]];
    Z.rs = H.raceTime() + 3;
    applyRound(); broadcast(true);
  }
  function broadcast(force) { if (!Z.host || H.solo()) return; H.Net.send({ type: 'zstate', round: Z.round, sc: Z.sc, wins: Z.wins, cfg: Z.cfg, rs: Z.rs, gauge: Z.gauge, combo: Z.combo, mix: Z.mix, role: Z.role, team: Z.team, own: Z.owners, over: Z.over || null }); }
  function applyRound() {
    var R = Z.R;
    // zone meshes
    Z.zm.forEach(function (o) { R.ctx.scene.remove(o.g); }); Z.zm = [];
    CFGS[Z.cfg].z.forEach(function (z, i) {
      var g = new T.Group(), r = z[3];
      var ring = new T.Mesh(new T.RingGeometry(r - 0.25, r, 40), new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide })); ring.rotation.x = -Math.PI / 2;
      var disc = new T.Mesh(new T.CircleGeometry(r - 0.25, 40), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false })); disc.rotation.x = -Math.PI / 2;
      var beam = new T.Mesh(new T.CylinderGeometry(r, r, 14, 32, 1, true), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })); beam.position.y = 7;
      ring.userData.noCamBlock = disc.userData.noCamBlock = beam.userData.noCamBlock = true;
      g.add(ring, disc, beam); R.ctx.scene.add(g); Z.zm.push({ g: g, ring: ring, disc: disc, beam: beam });
    });
    // everyone local back to base
    Z.ids.forEach(function (id) { if (isLocal(id)) toBase(id); });
    var s = { name: Z.mix ? '🎲 SETS RANDOM' : setName() };
    H.center('MANCHE ' + (Z.round + 1) + ' — ' + s.name);
    H.adPop(s.name); H.sfx('airhorn'); H.sfx('riser');
    setTimeout(function () { if (Z && H.centerText() === 'MANCHE ' + (Z.round + 1) + ' — ' + s.name) H.center(CFGS[Z.cfg].n); }, 1600);
    setTimeout(function () { if (Z && H.centerText() === CFGS[Z.cfg].n) H.center(''); }, 3200);
    Z.st = {};
  }
  function toBase(id) {
    var t = Z.team[id], s = t === 0 ? -1 : 1, k = mates(id).concat([id]).sort().indexOf(id);
    var p = { x: s * BASE_X, y: 0.1, z: (k - 0.5) * 2.5 }, yaw = s < 0 ? Math.PI / 2 : -Math.PI / 2;
    if (id === me()) { if (Z.R.spec) return; Z.R.respawn = p; Z.R.respawnYaw = yaw; H.respawnMe(p, yaw); }
    else { var b = botOf(id); if (b) { b.rig.respawn(p, yaw); b.base = { p: p, yaw: yaw }; } }
  }

  // ---------------- per physics step: local mechanics (pull, bounce, pound, burn hops) + bots ----------------
  function step(dt, t) {
    if (!Z) return;
    Z.ids.forEach(function (id) {
      if (!isLocal(id)) return;
      var r = rigOf(id); if (!r) return;
      var p = r.position(), v = r.velocity();
      // chaman pull
      var ch = nearRole(id, foes(id), 'pull', 6.5);
      if (ch) { var q = pos(ch), dx = q.x - p.x, dz = q.z - p.z, dl = Math.sqrt(dx * dx + dz * dz) || 1; if (dl > 1.2) r.addVel(new CANNON.Vec3(dx / dl * 9 * dt, 0, dz / dl * 9 * dt)); }
      // tremplin bounce on a mate's head
      if ((r._bcd || 0) > t) { } else mates(id).forEach(function (o) {
        if (!roleOf(o).bounce) return; var mr = rigOf(o); if (!mr) return; var hp = mr.headPosition();
        if (p.y > hp.y && p.y - hp.y < 1.3 && d2(p, hp) < 0.75 && v.y < 1) {
          var f = r.forward(); r.addVel(new CANNON.Vec3(f.x * 5, 21 - v.y, f.z * 5)); r.airT = 0.3; r._bcd = t + 0.7;
          H.spawnRing(hp, 0x7dff6a); H.sfx('boing'); for (var i = 0; i < 10; i++) H.part(hp, 0x7dff6a, 0.3, 0.4, { x: (Math.random() - 0.5) * 6, y: 4 + Math.random() * 4, z: (Math.random() - 0.5) * 6 });
          if (id === me()) H.flashNote('CATAPULTÉ !');
          gain(Z.team[o], 12);
        }
      });
      // forgeron ground pound on landing
      if (r._pound && r.grounded) {
        r._pound = false; var c = r.position();
        H.spawnRing(c, 0xff4a00); H.spawnRing({ x: c.x, y: c.y + 0.3, z: c.z }, 0xffd23f); H.sfx('boom'); if (id === me()) H.shake(0.5);
        for (var j = 0; j < 30; j++) { var a = j / 30 * 6.28; H.part({ x: c.x, y: c.y - 0.6, z: c.z }, j % 2 ? 0xff4a00 : 0xffd23f, 0.45, 0.6, { x: Math.cos(a) * 9, y: 1 + Math.random() * 2, z: Math.sin(a) * 9 }); }
        foes(id).forEach(function (o) { var q = pos(o); if (!q) return; var dd = d2(c, q); if (dd < 4 && Math.abs(q.y - c.y) < 2) hitAny(o, { x: (q.x - c.x) / (dd || 1) * 10, y: 7, z: (q.z - c.z) / (dd || 1) * 10 }, 1.0, 'brule', id); });
      }
      // burning: little hops
      if (hasSt(id, 'brule') && r.grounded && (r._burnT || 0) < t) { r._burnT = t + 0.9; r.addVel(new CANNON.Vec3(0, 4, 0)); }
    });
  }
  // bots: go to a zone, defend it, punch foes; personalities still apply
  function botStep(R, list, dt, t) {
    list.forEach(function (b) {
      var rig = b.rig, P = b.P, id = b.id;
      rig.mods.speed = 0.92 * speedMul(id); rig.mods.jump = jumpMul(id);
      var inp = { moveX: 0, moveZ: 0, jump: false, jumpHeld: b.holdJump > 0, punch: false };
      if (b.holdJump > 0) b.holdJump -= dt;
      var p = rig.position();
      if (rig.knocked > 0 || t < Z.rs - 3 + 0.4) { rig.update(inp, dt, t); return; }
      // target zone: re-pick now and then (prefer zones we don't own)
      b.zT = (b.zT || 0) - dt;
      var nz = CFGS[Z.cfg].z.length;
      if (b.zT <= 0 || b.zi == null || b.zi >= nz) {
        b.zT = 5 + Math.random() * 5; var best = 0, bs = -1e9;
        for (var i = 0; i < nz; i++) { var zp = zonePos(i), s = -d2(p, zp) * 0.15 + (Z.owners[i] === Z.team[id] ? -2 : 3) + Math.random() * 2; if (s > bs) { bs = s; best = i; } }
        b.zi = best;
      }
      var zp2 = zonePos(b.zi), inZone = d2(p, zp2) < zp2.r - 0.4;
      var tx = zp2.x + (b.ox || 0), tz = zp2.z + (b.oz || 0);
      if (!b.ox || Math.random() < dt * 0.3) { b.ox = (Math.random() - 0.5) * zp2.r; b.oz = (Math.random() - 0.5) * zp2.r; }
      // nearest foe
      var foe = null, fd = 1e9; foes(id).forEach(function (o) { var q = pos(o); if (!q) return; var dd = d2(p, q); if (dd < fd && Math.abs(q.y - p.y) < 1.6) { fd = dd; foe = o; } });
      var huntR = P.hunt ? P.hunt + 2 : 3.2;
      if (foe && (fd < (inZone ? huntR + 1.5 : huntR))) { var fq = pos(foe); tx = fq.x; tz = fq.z; }
      var dx = tx - p.x, dz = tz - p.z, dl = Math.sqrt(dx * dx + dz * dz);
      if (dl > 0.4) { inp.moveX = dx / dl; inp.moveZ = dz / dl; }
      // don't walk off the arena
      var ax = p.x + inp.moveX * 1.4, az = p.z + inp.moveZ * 1.4;
      if (Math.abs(ax) > 20.3 || Math.abs(az) > 15.3) { inp.moveX = -p.x / 10; inp.moveZ = -p.z / 10; }
      // personalities
      if (P.chaos && Math.random() < dt * 0.8) { inp.jump = true; }
      if (P.hop) { b.hopT = (b.hopT || 0) - dt; if (rig.grounded && b.hopT <= 0) { b.hopT = P.hop * 1.5; inp.jump = true; inp.jumpHeld = true; b.holdJump = 0.15; } }
      if (P.idleEvery) { b.idleT += dt; if (b.idleT > P.idleEvery * 1.5) b.idleT = -P.idleDur * 0.7; if (b.idleT < 0) { inp.moveX = inp.moveZ = 0; } }
      // stuck / tower: jump
      var sp = Math.hypot(rig.velocity().x, rig.velocity().z);
      if (dl > 1.5 && sp < 1 && rig.grounded) { b.stuckT = (b.stuckT || 0) + dt; if (b.stuckT > 0.6) { b.stuckT = 0; inp.jump = true; inp.jumpHeld = true; b.holdJump = 0.25; } } else b.stuckT = 0;
      if (zp2.y > 0.5 && dl < 5 && p.y < 0.9 && rig.grounded && Math.random() < dt * 2) { inp.jump = true; inp.jumpHeld = true; b.holdJump = 0.25; }
      // forgeron: jump + pound when foes are around
      var role = roleOf(id);
      if (role.pound && foe && fd < 3.5 && rig.grounded && Math.random() < dt * 1.2) { inp.jump = true; inp.jumpHeld = true; b.holdJump = 0.2; b.poundAt = t + 0.35; }
      if (b.poundAt && t > b.poundAt && !rig.grounded) { b.poundAt = 0; inp.punch = true; rig._pound = true; }
      // punch
      b.punchCd -= dt;
      if (foe && fd < 1.35 && b.punchCd <= 0) { b.punchCd = (P.punchCd || 1.1) + Math.random() * 0.6; inp.punch = true; b.punchAt = t + 0.18; b.punchFoe = foe; swing(id); }
      if (b.punchAt && t >= b.punchAt) {
        b.punchAt = 0; var fo = b.punchFoe, fr = rigOf(fo);
        if (fr) { var c2 = fr.chestPosition(), fs = rig.fistPosition(), ex = c2.x - fs.x, ey = c2.y - fs.y, ez = c2.z - fs.z;
          if (ex * ex + ey * ey + ez * ez < 1.2) { var f2 = rig.forward(), pw = role.pow || 1; hitAny(fo, { x: f2.x * 9 * pw, y: 3.5 * Math.min(pw, 1.4), z: f2.z * 9 * pw }, 1.1, role.st || null, id); } }
      }
      if (Z.gauge[Z.team[id]] >= 100 && foe && fd < 5 && (Z.role[id] === 0 || Math.random() < dt * 0.5)) trySuper(id);
      // relais with the mate now and then
      if (Math.random() < dt * 0.05) relais(id);
      rig.update(inp, dt, t);
    });
  }
  function botPost(R, list, t) {
    list.forEach(function (b) { var p = b.rig.position(); if (p.y < -10 || !isFinite(p.y)) { toBase(b.id); H.sfx('knock'); } });
  }

  // ---------------- actions ----------------
  function onLocalPunch() { if (!Z) return; var r = Z.R.rig; if (roleOf(me()).pound && !r.grounded) r._pound = true; swing(me()); if (!H.solo() && !Z.host) H.Net.send({ type: 'zswing' }); }
  function relais(id) {
    id = id || me(); var t = H.raceTime(); if ((Z.relT && Z.relT[id] || 0) > t) return false;
    var m = mates(id)[0], p = pos(id), q = m && pos(m);
    if (!m || !p || !q || d2(p, q) > 3) { if (id === me()) H.flashNote(m ? 'Rapproche-toi de ton pote pour le relais' : 'Pas de coéquipier'); return false; }
    doSwap(id, m); H.Net.send({ type: 'zrole', a: id, b: m }); gain(Z.team[id], 10);
    return true;
  }
  function doSwap(a, b) {
    var t = H.raceTime(); Z.relT = Z.relT || {}; Z.relT[a] = Z.relT[b] = t + 4;
    var x = Z.role[a] || 0; Z.role[a] = Z.role[b] || 0; Z.role[b] = x;
    var p = pos(a), q = pos(b);
    if (p && q) { var mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 + 0.8, z: (p.z + q.z) / 2 }; H.spawnRing(mid, 0xffd23f); H.spawnPop(mid, 0xffd23f); H.spawnText(mid, 'RELAIS !', '#ffd23f'); }
    H.sfx('kaching'); H.sfx('scratch');
    [a, b].forEach(function (id) { if (isLocal(id)) setStatus(id, 'beni', 2.5); });
  }
  // clash-stun: two foes swing at the same moment, face to face -> sometimes (more often for the trailing team) the leader gets stunned
  function swing(id) {
    if (!Z || !Z.host) return;
    var t = H.raceTime(); Z.sw[id] = t;
    var p = pos(id); if (!p) return;
    foes(id).forEach(function (o) {
      if (!(t - (Z.sw[o] || -9) < 0.3)) return; var q = pos(o); if (!q || d2(p, q) > 2.8 || Math.abs(p.y - q.y) > 1.4) return;
      Z.sw[o] = -9; Z.sw[id] = -9;
      var ta = Z.team[id], diff = (Z.sc[ta] - Z.sc[1 - ta]) + (Z.wins[ta] - Z.wins[1 - ta]) * 15;
      var trailing = diff < -6 ? id : diff > 6 ? o : null, chance = trailing ? 0.55 : 0.12;
      if (Math.random() > chance) return;
      var victim = trailing ? (trailing === id ? o : id) : (Math.random() < 0.5 ? id : o);
      clashFx({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 + 0.3, z: (p.z + q.z) / 2 }); H.Net.send({ type: 'zfx', k: 'clash', p: [(p.x + q.x) / 2, (p.y + q.y) / 2 + 0.3, (p.z + q.z) / 2] });
      setStatus(victim, 'elec', 2.6);
      H.toast('⚡ CLASH ! ' + H.esc(Z.R.names[victim] || '?') + ' est sonné');
    });
  }
  function clashFx(c) { H.spawnRing(c, 0xffd23f); H.spawnRing(c, 0x7fe8ff); H.spawnPop(c, 0xffffff); H.sfx('bat'); H.sfx('boom'); H.shake(0.5); H.adPop('CLASH!!'); for (var i = 0; i < 30; i++) { var a = Math.random() * 6.28, v = 3 + Math.random() * 7; H.part(c, i % 2 ? 0x7fe8ff : 0xffd23f, 0.35, 0.5, { x: Math.cos(a) * v, y: (Math.random() - 0.2) * 6, z: Math.sin(a) * v }); } }
  function boltFx(p) { for (var y = 0; y < 18; y += 0.6) H.part({ x: p.x + (Math.random() - 0.5) * 0.6, y: p.y + y, z: p.z + (Math.random() - 0.5) * 0.6 }, 0xcff8ff, 0.6, 0.35, { x: 0, y: 0, z: 0 }); H.spawnRing(p, 0x7fe8ff); H.sfx('zap'); H.sfx('boom'); }

  // ---------------- SUPER: shared team gauge, charged by the support, unleashed with R ----------------
  var SUPERS = {
    chev: { n: 'JUGEMENT', c: 0xfff2a8 }, pyro: { n: 'MUR DE FLAMMES', c: 0xff5a00 }, tesla: { n: 'ORAGE', c: 0x7fe8ff },
    necro: { n: 'MOISSON', c: 0xb04aff }, mecha: { n: 'COUP DE CANON', c: 0xffd23f }
  };
  function gain(t, v) { if (t == null) return; if (Z.host) addG(t, v); else H.Net.send({ type: 'zg', t: t, v: v }); }
  function addG(t, v) {
    if (Z.over || Z.roundEnd != null) return;
    var was = Z.gauge[t]; Z.gauge[t] = Math.min(100, Z.gauge[t] + v);
    if (was < 100 && Z.gauge[t] >= 100) { readyFx(t); H.Net.send({ type: 'zfx', k: 'ready', t: t }); }
  }
  function readyFx(t) { if (Z.team[me()] === t) { H.center('⚡ SUPER PRÊT — appuie sur R !'); H.sfx('riser'); setTimeout(function () { if (Z && H.centerText() === '⚡ SUPER PRÊT — appuie sur R !') H.center(''); }, 1800); } else H.toast('⚠ Les ' + TEAM[t].n + ' ont leur SUPER !'); }
  function trySuper(id) {
    id = id || me(); var t = Z.team[id]; if (t == null || Z.gauge[t] < 100 || H.raceTime() < Z.rs) return false;
    var r = rigOf(id); if (!r || r.knocked > 0) return false;
    Z.gauge[t] = 0; if (!Z.host) H.Net.send({ type: 'zsup', t: t });
    var kind = SETS[Z.combo ? Z.combo[t][0] : Z.order[Math.max(0, Z.round) % SETS.length]].k, p = r.chestPosition(), f = r.forward();
    var byS = Z.role[id] === 1, R0 = byS ? 1.3 : 1; // the support can fire it too: a little bigger, a duo move
    superFx(kind, p, [f.x, f.z], Z.R.names[id]); H.Net.send({ type: 'zfx', k: 'super', s: kind, p: [p.x, p.y, p.z], f: [f.x, f.z], n: Z.R.names[id] });
    foes(id).forEach(function (o) {
      var q = pos(o); if (!q) return; var dx = q.x - p.x, dz = q.z - p.z, dd = Math.sqrt(dx * dx + dz * dz) || 1, ux = dx / dd, uz = dz / dd;
      if (kind === 'chev' && dd < 6.5 * R0) hitAny(o, { x: ux * 17, y: 11, z: uz * 17 }, 1.6, null, id);
      if (kind === 'pyro' && dd < 6.5 * R0) hitAny(o, { x: ux * 11, y: 8, z: uz * 11 }, 1.2, 'brule', id);
      if (kind === 'tesla' && dd < 8.5 * R0) { hitAny(o, { x: ux * 4, y: 4, z: uz * 4 }, 0.5, 'elec', id); }
      if (kind === 'necro' && dd < 8.5 * R0) hitAny(o, { x: -ux * 9, y: 5, z: -uz * 9 }, 1.2, 'maudit', id);
      if (kind === 'mecha' && dd < 10 * R0 && (ux * f.x + uz * f.z) > 0.3) hitAny(o, { x: f.x * 26, y: 12, z: f.z * 26 }, 2, null, id);
    });
    if (kind === 'chev') Z.ids.forEach(function (o) { if (mate(o, id) || o === id) { var q = pos(o); if (q && d2(p, q) < 7) setStatus(o, 'beni', 5); } });
    return true;
  }
  function superFx(kind, p, f, name) {
    var S = SUPERS[kind]; H.adPop(S.n + '!!'); H.center('💥 ' + S.n + ' !' + (name ? ' — ' + name : '')); H.shake(0.8); H.sfx('airhorn'); H.sfx('explosion');
    setTimeout(function () { if (Z && H.centerText().indexOf(S.n) >= 0) H.center(''); }, 1600);
    var c = { x: p.x, y: p.y, z: p.z }, i, a, v;
    H.spawnRing(c, S.c); H.spawnRing({ x: c.x, y: c.y + 0.5, z: c.z }, 0xffffff); H.spawnPop(c, S.c);
    if (kind === 'chev') { for (i = 0; i < 60; i++) H.part({ x: c.x + (Math.random() - 0.5) * 2, y: c.y - 1 + i * 0.35, z: c.z + (Math.random() - 0.5) * 2 }, i % 2 ? 0xfff2a8 : 0xffffff, 0.9, 0.9, { x: 0, y: 3, z: 0 }); for (i = 0; i < 40; i++) { a = i / 40 * 6.28; H.part(c, 0xffe066, 0.5, 0.7, { x: Math.cos(a) * 14, y: 1, z: Math.sin(a) * 14 }); } }
    if (kind === 'pyro') for (i = 0; i < 90; i++) { a = i / 90 * 6.28 * 2; v = 6 + Math.random() * 5; H.part({ x: c.x, y: c.y - 0.6, z: c.z }, [0xff2a00, 0xff7a1a, 0xffd23f][i % 3], 0.7, 0.9, { x: Math.cos(a) * v, y: 2 + Math.random() * 5, z: Math.sin(a) * v }); }
    if (kind === 'tesla') for (i = 0; i < 6; i++) { a = Math.random() * 6.28; v = 2 + Math.random() * 6; boltFx({ x: c.x + Math.cos(a) * v, y: c.y - 1, z: c.z + Math.sin(a) * v }); }
    if (kind === 'necro') for (i = 0; i < 80; i++) { a = Math.random() * 6.28; v = 8; H.part({ x: c.x + Math.cos(a) * v, y: c.y - 0.5 + Math.random(), z: c.z + Math.sin(a) * v }, i % 2 ? 0x6a1a9a : 0x15121a, 0.6, 0.9, { x: -Math.cos(a) * 9, y: 1, z: -Math.sin(a) * 9 }); }
    if (kind === 'mecha') { f = f || [0, 1]; for (i = 0; i < 70; i++) { var sp = (Math.random() - 0.5) * 0.6, fx = f[0] * Math.cos(sp) - f[1] * Math.sin(sp), fz = f[0] * Math.sin(sp) + f[1] * Math.cos(sp); v = 10 + Math.random() * 14; H.part(c, i % 2 ? 0xffd23f : 0xffffff, 0.6, 0.6, { x: fx * v, y: Math.random() * 3, z: fz * v }); } }
  }

  // ---------------- per frame: host scoring + events, visuals, HUD ----------------
  function frame(dt, t) {
    if (!Z) return;
    var R = Z.R, set = { name: setName() }, ts = performance.now() / 1000;
    // gear (rebuild on role change)
    Z.ids.forEach(function (id) {
      var r = rigOf(id); if (!r || !r.setGear) return;
      var sig = Z.round + ':' + roleOf(id).k + ':' + Z.team[id];
      if (Z.gearSig[id] !== sig) {
        Z.gearSig[id] = sig; var tc = TEAM[Z.team[id]].c;
        var items = GEAR[roleOf(id).k](tc);
        var mk = new T.Mesh(new T.OctahedronGeometry(0.1), new T.MeshBasicMaterial({ color: tc })); mk.position.y = 0.62; items.push({ part: 'head', obj: mk, upd: function (tt) { mk.rotation.y = tt * 3; mk.position.y = 0.62 + 0.04 * Math.sin(tt * 4); } });
        r.setGear(items); Z.gear[id] = items;
      }
      (Z.gear[id] || []).forEach(function (g) { if (g.upd) g.upd(ts); });
    });
    // status + aura visuals
    Z.ids.forEach(function (id) {
      var r = rigOf(id); if (!r || (r.hasPose && !r.hasPose())) return;
      var c = r.chestPosition(), h = r.headPosition(), f = Z.fxm[id];
      if (!f) { f = Z.fxm[id] = { halo: new T.Mesh(new T.TorusGeometry(0.22, 0.03, 6, 22), new T.MeshBasicMaterial({ color: 0xffe066 })), skull: emoji('☠', 0.55) }; f.halo.rotation.x = Math.PI / 2; R.ctx.scene.add(f.halo); R.ctx.scene.add(f.skull); }
      var bl = blessed(id), cu = hasSt(id, 'maudit');
      f.halo.visible = bl; if (bl) { f.halo.position.set(h.x, h.y + 0.42, h.z); f.halo.rotation.z = ts * 2; if (Math.random() < dt * 8) H.part({ x: c.x + (Math.random() - 0.5) * 0.6, y: c.y - 0.6, z: c.z + (Math.random() - 0.5) * 0.6 }, 0xffe066, 0.25, 0.8, { x: 0, y: 2.5, z: 0 }); }
      f.skull.visible = cu; if (cu) { f.skull.position.set(h.x, h.y + 0.75 + 0.08 * Math.sin(ts * 5), h.z); if (Math.random() < dt * 14) H.part({ x: c.x + (Math.random() - 0.5) * 0.5, y: c.y, z: c.z + (Math.random() - 0.5) * 0.5 }, Math.random() < 0.5 ? 0x6a1a9a : 0x15121a, 0.4, 0.9, { x: 0, y: 0.8, z: 0 }); }
      if (hasSt(id, 'brule') && Math.random() < dt * 30) H.part({ x: c.x + (Math.random() - 0.5) * 0.5, y: c.y - 0.4 + Math.random() * 0.8, z: c.z + (Math.random() - 0.5) * 0.5 }, Math.random() < 0.6 ? 0xff7a1a : 0xff2a00, 0.3, 0.5, { x: 0, y: 2.5, z: 0 });
      if (hasSt(id, 'elec') && Math.random() < dt * 40) { var a = Math.random() * 6.28; H.part({ x: c.x + Math.cos(a) * 0.4, y: c.y + (Math.random() - 0.5) * 1.2, z: c.z + Math.sin(a) * 0.4 }, Math.random() < 0.5 ? 0x7fe8ff : 0xffffff, 0.22, 0.12, { x: (Math.random() - 0.5) * 8, y: (Math.random() - 0.5) * 8, z: (Math.random() - 0.5) * 8 }); }
      if (volted(id) && Math.random() < dt * 10) H.part({ x: c.x, y: c.y - 0.8, z: c.z }, 0x3fd0ff, 0.2, 0.2, { x: (Math.random() - 0.5) * 5, y: 1, z: (Math.random() - 0.5) * 5 });
      var rl = roleOf(id);
      if (rl.pull && Math.random() < dt * 12) { var a2 = Math.random() * 6.28; H.part({ x: c.x + Math.cos(a2) * 5, y: c.y - 0.5, z: c.z + Math.sin(a2) * 5 }, 0x8a3aff, 0.3, 0.5, { x: -Math.cos(a2) * 9, y: 0.5, z: -Math.sin(a2) * 9 }); }
      if (rl.aura === 'beni' && Math.random() < dt * 4) { var a3 = Math.random() * 6.28; H.part({ x: c.x + Math.cos(a3) * 4.5, y: c.y - 0.8, z: c.z + Math.sin(a3) * 4.5 }, 0xffe066, 0.25, 0.7, { x: 0, y: 1.2, z: 0 }); }
    });
    // zones: position + colour
    var live = t >= Z.rs;
    Z.zm.forEach(function (o, i) {
      var zp = zonePos(i); o.g.position.set(zp.x, zp.y + 0.03, zp.z);
      var w = Z.owners[i], col = w === 0 || w === 1 ? TEAM[w].c : w === -2 ? (Math.floor(ts * 6) % 2 ? 0xffd23f : 0xffffff) : 0xffffff;
      o.ring.material.color.setHex(col); o.disc.material.color.setHex(col); o.beam.material.color.setHex(col);
      o.ring.rotation.z = ts * 0.5; o.beam.material.opacity = live ? 0.1 + 0.05 * Math.sin(ts * 4) : 0.03;
    });
    // host: scoring 4x/s
    if (Z.host && !Z.over) {
      Z.nextT -= dt;
      if (Z.nextT <= 0) {
        Z.nextT = 0.25;
        Z.owners = CFGS[Z.cfg].z.map(function (_, i) {
          var zp = zonePos(i), w = [0, 0];
          Z.ids.forEach(function (id) { var p = pos(id), r = rigOf(id); if (!p) return; if (r.knocked > 0) return; if (d2(p, zp) < zp.r && p.y - zp.y > -0.6 && p.y - zp.y < 3) w[Z.team[id]] += roleOf(id).weight || 1; });
          return w[0] > w[1] ? 0 : w[1] > w[0] ? 1 : (w[0] ? -2 : -1);
        });
        if (live && Z.roundEnd == null) {
          Z.ids.forEach(function (id) { // supports charge the team's SUPER by doing their job
            if (Z.role[id] !== 1) return; var p = pos(id); if (!p) return; var g = 0, rr = roleOf(id);
            CFGS[Z.cfg].z.forEach(function (_, i) { var zp = zonePos(i); if (d2(p, zp) < zp.r) g += 0.7; });
            var mt = mates(id)[0], q = mt && pos(mt); if (q && d2(p, q) < 5) g += 0.5;
            if (rr.pull && foes(id).some(function (o) { var fq = pos(o); return fq && d2(p, fq) < rr.pull; })) g += 0.5;
            if (g) addG(Z.team[id], g);
          });
          Z.owners.forEach(function (o) { if (o === 0 || o === 1) Z.sc[o] += 0.25 * (5 / Math.max(3, CFGS[Z.cfg].z.length + 2)) * 1.6; });
          var wt = Z.sc[0] >= ROUND_PTS ? 0 : Z.sc[1] >= ROUND_PTS ? 1 : -1;
          if (wt >= 0) roundWon(wt);
          // comeback lightning (not systematic)
          Z.evT -= 0.25;
          if (Z.evT <= 0) {
            Z.evT = 10 + Math.random() * 6;
            var lead = Z.sc[0] - Z.sc[1] > 12 ? 0 : Z.sc[1] - Z.sc[0] > 12 ? 1 : -1;
            if (lead >= 0 && Math.random() < 0.4) {
              var cand = Z.ids.filter(function (id) { return Z.team[id] === lead && pos(id); });
              var v = cand[(Math.random() * cand.length) | 0];
              if (v) { var vp = pos(v); boltFx(vp); H.Net.send({ type: 'zfx', k: 'bolt', p: [vp.x, vp.y, vp.z] }); setStatus(v, Math.random() < 0.5 ? 'elec' : 'maudit'); H.toast('🌩 COUP DE POUCE pour les ' + TEAM[1 - lead].n + ' : ' + H.esc(Z.R.names[v] || '?') + ' est foudroyé'); }
            }
          }
        }
        Z.sendT -= 0.25; if (Z.sendT <= 0) { Z.sendT = 0.25; broadcast(); }
      }
    }
    // HUD
    var w0 = Math.min(1, Z.sc[0] / ROUND_PTS), w1 = Math.min(1, Z.sc[1] / ROUND_PTS);
    var b0 = document.getElementById('zb0'), b1 = document.getElementById('zb1'); if (b0) { b0.style.width = (w0 * 50) + '%'; b1.style.width = (w1 * 50) + '%'; }
    var dots = function (n) { var s = ''; for (var i = 0; i < WIN_ROUNDS; i++) s += i < n ? '●' : '○'; return s; };
    var e0 = document.getElementById('zw0'); if (e0) { e0.textContent = dots(Z.wins[0]); document.getElementById('zw1').textContent = dots(Z.wins[1]); }
    var zs = document.getElementById('zset'); if (zs) zs.textContent = 'Manche ' + (Z.round + 1) + ' · ' + set.name + ' · ' + CFGS[Z.cfg].n + (live ? '' : ' · ' + Math.ceil(Z.rs - t));
    [0, 1].forEach(function (k) { var g = document.getElementById('zg' + k); if (g) { g.style.width = Z.gauge[k] + '%'; g.style.background = Z.gauge[k] >= 100 ? (Math.floor(ts * 6) % 2 ? '#fff' : '#ffd23f') : '#ffd23f'; } });
    var who = R.spec ? (botList()[R.specIdx || 0] || {}).id : me(), rl2 = roleOf(who), card = document.getElementById('zrole');
    if (card && Z.team[who] != null) {
      var mt = mates(who)[0], sig = who + Z.round + rl2.k + (mt ? roleOf(mt).k : '') + JSON.stringify(Z.combo);
      if (card.dataset.sig !== sig) { card.dataset.sig = sig; card.style.borderColor = TEAM[Z.team[who]].css;
        card.innerHTML = '<div class="zr1">' + rl2.e + ' ' + rl2.n + '</div><div class="zr2">' + rl2.d + '</div>' + (mt ? '<div class="zr3">Ton pote : ' + roleOf(mt).e + ' ' + roleOf(mt).n + ' · <b>[E] RELAIS</b> à côté de lui = échange des rôles</div>' : '') + '<div class="zr4">' + (rl2 === roleOf(who) && Z.role[who] === 1 ? 'Tu charges le SUPER de ton équipe : zone, rester près de ton pote, toucher, catapulter, relais.' : 'Ton soutien charge le SUPER.') + ' Jauge pleine = <b>[R] SUPER</b> : ' + SUPERS[SETS[Z.combo ? Z.combo[Z.team[who]][0] : 0].k].n + '</div>'; }
    }
  }
  function roundWon(wt) {
    Z.roundEnd = H.raceTime(); Z.wins[wt]++;
    var done = Z.wins[wt] >= WIN_ROUNDS;
    announce(wt, done); H.Net.send({ type: 'zfx', k: 'round', w: wt, done: done });
    broadcast(true);
    setTimeout(function () {
      if (!Z) return; Z.roundEnd = null;
      if (done) { Z.over = true; var win = Z.ids.filter(function (id) { return Z.team[id] === wt; }), lose = Z.ids.filter(function (id) { return Z.team[id] !== wt; }), times = {}; win.forEach(function (id) { times[id] = H.raceTime(); }); H.finish(win.concat(lose), times); }
      else newRound();
    }, 4000);
  }
  function announce(wt, done) { H.center((done ? 'VICTOIRE DES ' : 'MANCHE POUR LES ') + TEAM[wt].n + ' !'); H.sfx('finish'); H.sfx('airhorn'); H.adPop(done ? 'K.O.!' : 'BOOM'); }

  // ---------------- network ----------------
  function onMsg(from, m) {
    if (!Z) return;
    if (m.type === 'zstate') {
      var newR = m.round !== Z.round; Z.sc = m.sc; Z.wins = m.wins; Z.cfg = m.cfg; Z.rs = m.rs; Z.gauge = m.gauge || Z.gauge; Z.combo = m.combo; Z.mix = m.mix; Z.role = m.role; Z.team = m.team; Z.owners = m.own || []; Z.round = m.round;
      if (newR) applyRound();
    } else if (m.type === 'zst') { if (!Z.st[m.id]) Z.st[m.id] = {}; Z.st[m.id][m.k] = H.raceTime() + m.dur; setStatus(m.id, m.k, m.dur, true); }
    else if (m.type === 'zrole') doSwap(m.a, m.b);
    else if (m.type === 'zswing') swing(from);
    else if (m.type === 'zg') { if (Z.host) addG(m.t, m.v); }
    else if (m.type === 'zsup') { Z.gauge[m.t] = 0; }
    else if (m.type === 'zfx') { var p = m.p ? { x: m.p[0], y: m.p[1], z: m.p[2] } : null; if (m.k === 'clash') clashFx(p); else if (m.k === 'bolt') boltFx(p); else if (m.k === 'round') announce(m.w, m.done); else if (m.k === 'super') superFx(m.s, p, m.f, m.n); else if (m.k === 'ready') readyFx(m.t); }
  }
  function recvHit(from, m) { // a remote player hit me
    var R = Z.R; if (mate(from, me())) return;
    var k = kbMul(me()), v = m.v;
    if (R.rig.mods.shield) return;
    if (R.rig.applyHit(new CANNON.Vec3(v.x * k, v.y * k, v.z * k), (m.stun || 1) * Math.min(1.3, k))) { H.shake(0.35); H.sfx('hit'); H.flashNote((R.names[from] || '?') + ' t\'a frappé !'); if (m.zs) setStatus(me(), m.zs); }
  }
  function punchOf(id) { var r = roleOf(id); return { pow: r.pow || 1, st: r.st || null }; }
  function applyMods() { if (!Z) return; var r = Z.R.rig; r.mods.speed *= speedMul(me()); r.mods.jump *= jumpMul(me()); }
  function dispose() {
    ['zhud', 'zrole'].forEach(function (id) { var e = document.getElementById(id); if (e) e.remove(); });
    if (Z) { Z.ids.forEach(function (id) { var r = rigOf(id); if (r && r.setGear) try { r.setGear([]); } catch (e) { } }); }
    Z = null; window.__zones = null;
  }
  window.Zones = { build: build, begin: begin, step: step, frame: frame, botStep: botStep, botPost: botPost, onMsg: onMsg, recvHit: recvHit, hitAny: hitAny, punchOf: punchOf, mate: mate, applyMods: applyMods, onLocalPunch: onLocalPunch, relais: function () { if (Z) relais(); }, superGo: function () { if (Z && !Z.R.spec) trySuper(); }, dispose: dispose, active: function () { return !!Z; }, SETS: SETS };
})();
