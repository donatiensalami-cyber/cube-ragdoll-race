// Cube Ragdoll Race — DUO CHOC: 2 teams fight over capture zones. Every round a new duo set (5 sets, each with an
// attacker and a support: own armour, weapon, idle animation, hit effect and mechanic). Teammates swap roles with a
// high five (E). Status effects: brûlure, électrifié, béni, maudit. Comeback events now and then for the trailing team.
// Host-authoritative scoring; bots (solo) are simulated by the host only.
(function () {
  'use strict';
  var T = THREE, Z = null, H = null;
  var TEAM = [{ n: 'ROUGES', c: 0xff3a3a, css: '#ff3a3a' }, { n: 'BLEUS', c: 0x3a8dff, css: '#3a8dff' }];
  var TUTO = 15;
  var ROUND_PTS = 45, WIN_ROUNDS = 3, BASE_X = 16;
  // ---------------- the 5 duo sets ----------------
  // atk.t: melee (reach, arc = min cos to the target), cone (short flame cone), shot (projectile k, speed, range)
  // kb = knockback taken (weakness), speed/jump multipliers, sc = model size, sty = run style (cad, amp, carry)
  var SETS = [
    { k: 'chev', name: '⚔️ CHEVALIERS', duo: 'Le Prêtre bénit le Paladin (recul ÷2) : au contact il devient inarrêtable.', roles: [
      { k: 'paladin', n: 'Paladin', e: '🗡', d: 'ATTAQUE · MÊLÉE — espadon à 2 mains, grosse portée, frappes ×1.8', w: 'Faille : lourd, lent, saute bas', atk: { t: 'melee', reach: 2.1, arc: 0.45, pow: 1.8, cd: 0.9 }, speed: 0.86, jump: 0.8, kb: 0.8, sc: 1.2, sty: { cad: 0.8, carry: 1 }, fx: 0xfff2a8 },
      { k: 'pretre', n: 'Prêtre', e: '✝', d: 'SOUTIEN · DISTANCE — orbes de lumière : maudissent les ennemis, bénissent les alliés touchés · aura de bénédiction', w: 'Faille : fragile (recul ×1.4)', atk: { t: 'shot', k: 'orb', sp: 16, range: 14, pow: 0.7, st: 'maudit', ally: 'beni', cd: 1.1 }, aura: 'beni', kb: 1.4, sc: 1, sty: { cad: 0.95, carry: 1, carryH: 0.15 }, fx: 0xffe066 }] },
    { k: 'pyro', name: '🔥 PYROS', duo: 'Le Forgeron tient la zone et fait trembler le sol, le Lance-flammes nettoie tout au contact.', roles: [
      { k: 'flamme', n: 'Lance-flammes', e: '🔥', d: 'ATTAQUE · COURTE PORTÉE — cône de flammes (4 m) qui brûle, cadence rapide', w: 'Faille : inutile de loin', atk: { t: 'cone', range: 4.6, arc: 0.7, pow: 0.55, st: 'brule', cd: 0.45 }, sc: 1, sty: { cad: 1, carry: 1 }, fx: 0xff7a1a },
      { k: 'forgeron', n: 'Forgeron', e: '🔨', d: 'SOUTIEN · MÊLÉE — marteau géant ×1.5 · frappe en l\'air = onde de feu au sol', w: 'Faille : très lent', atk: { t: 'melee', reach: 1.9, arc: 0.4, pow: 1.5, cd: 1.1 }, pound: 'brule', speed: 0.8, jump: 1.25, kb: 0.7, sc: 1.3, sty: { cad: 0.72, carry: 1, carryH: 0.3 }, fx: 0xff4a00 }] },
    { k: 'tesla', name: '⚡ TESLA', duo: 'L\'Électro sonne les ennemis de loin, le Dynamo compte double dans la zone et survolte son pote.', roles: [
      { k: 'electro', n: 'Électro', e: '⚡', d: 'ATTAQUE · DISTANCE — éclair instantané (11 m) qui électrocute (stun)', w: 'Faille : petit et léger (recul ×1.35)', atk: { t: 'shot', k: 'bolt', sp: 55, range: 11, pow: 0.35, st: 'elec', cd: 1.5 }, speed: 1.08, kb: 1.35, sc: 0.9, sty: { cad: 1.25, amp: 1.3 }, fx: 0x7fe8ff },
      { k: 'dynamo', n: 'Dynamo', e: '🔋', d: 'SOUTIEN · ZONE — compte double · alliés proches survoltés (+25 % vitesse)', w: 'Faille : coups ridicules', atk: { t: 'melee', reach: 1.1, arc: 0.5, pow: 0.5, cd: 1 }, weight: 2, aura: 'volt', speed: 0.92, kb: 0.75, sc: 1.15, sty: { cad: 0.85 }, fx: 0x3fd0ff }] },
    { k: 'necro', name: '☠ NÉCROS', duo: 'Le Chaman aspire les ennemis… droit dans la faux du Faucheur.', roles: [
      { k: 'faucheur', n: 'Faucheur', e: '💀', d: 'ATTAQUE · MÊLÉE — faux à 2 mains : balayage à 360° qui maudit', w: 'Faille : flotte, lent à relancer', atk: { t: 'melee', reach: 2.2, arc: -1, pow: 1.3, st: 'maudit', cd: 1.3 }, kb: 1.15, sc: 1.15, sty: { cad: 0.7, carry: 1, carryH: 0.2 }, fx: 0xb04aff },
      { k: 'chaman', n: 'Chaman', e: '🪬', d: 'SOUTIEN · DISTANCE — lance des crânes maudits · aspire les ennemis proches · compte double', w: 'Faille : lent', atk: { t: 'shot', k: 'skull', sp: 13, range: 12, pow: 0.6, st: 'maudit', cd: 1.6 }, pull: 6.5, weight: 2, speed: 0.9, sc: 1, sty: { cad: 1.05, carry: 1 }, fx: 0x8a3aff }] },
    { k: 'mecha', name: '🦾 MÉCHAS', duo: 'Le Tremplin catapulte le Bélier en hauteur : de là-haut, le canon fait le ménage.', roles: [
      { k: 'belier', n: 'Bélier', e: '🦾', d: 'ATTAQUE · DISTANCE — bras-canon : boulet ×2.4 (18 m)', w: 'Faille : rechargement long (2.6 s)', atk: { t: 'shot', k: 'boulet', sp: 30, range: 18, pow: 2.4, cd: 2.6 }, speed: 0.9, kb: 0.7, sc: 1.25, sty: { cad: 0.8, amp: 0.7 }, fx: 0xffd23f },
      { k: 'tremplin', n: 'Tremplin', e: '🌀', d: 'SOUTIEN · MOBILITÉ — saute très haut · ses alliés qui lui sautent sur la tête sont catapultés', w: 'Faille : poids plume (recul ×1.5)', atk: { t: 'melee', reach: 1.2, arc: 0.5, pow: 0.7, cd: 0.8 }, jump: 1.55, bounce: true, speed: 1.1, kb: 1.5, sc: 0.85, sty: { cad: 1.4, amp: 1.2 }, fx: 0x7dff6a }] }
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
  function sph(r, c, x, y, z, em) { var m = new T.Mesh(new T.SphereGeometry(r, 12, 8), c.isMaterial ? c : mat(c, em)); m.position.set(x || 0, y || 0, z || 0); return m; }
  function cone(r, h, c, x, y, z, em, seg) { var m = new T.Mesh(new T.ConeGeometry(r, h, seg || 8), c.isMaterial ? c : mat(c, em)); m.position.set(x || 0, y || 0, z || 0); return m; }
  function tor(r, t, c, x, y, z, em) { var m = new T.Mesh(new T.TorusGeometry(r, t, 6, 16), c.isMaterial ? c : mat(c, em)); m.position.set(x || 0, y || 0, z || 0); m.rotation.x = Math.PI / 2; return m; }
  var GLOWTX = null; function glowTx() { if (GLOWTX) return GLOWTX; var cv = document.createElement('canvas'); cv.width = cv.height = 64; var x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); GLOWTX = new T.CanvasTexture(cv); return GLOWTX; }
  function glow(c, s) { var g = new T.Sprite(new T.SpriteMaterial({ map: glowTx(), color: c, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); g.scale.set(s, s, 1); return g; }
  function rot(o, x, y, z) { o.rotation.set(x || 0, y || 0, z || 0); return o; }
  // full body over the ragdoll parts (part-local frames: +y up the limb, +z forward)
  function body(c) {
    var B = {};
    B.pelvis = grp(bx(0.36, 0.24, 0.24, c.pelvis));
    B.torso = grp(bx(0.46, 0.52, 0.28, c.torso));
    B.head = grp(bx(0.29, 0.32, 0.3, c.head));
    ['L', 'R'].forEach(function (s) {
      B['uArm' + s] = grp(bx(0.15, 0.34, 0.15, c.ua));
      B['lArm' + s] = grp(bx(0.135, 0.3, 0.135, c.la, 0, 0.02, 0), bx(0.145, 0.1, 0.145, c.hand, 0, -0.17, 0));
      B['thigh' + s] = grp(bx(0.2, 0.4, 0.2, c.th));
      B['shin' + s] = grp(bx(0.18, 0.32, 0.18, c.sh, 0, 0.04, 0), bx(0.2, 0.1, 0.28, c.boot, 0, -0.16, 0.035));
    });
    return B;
  }
  function eyes(h, c, em, y, w) { h.add(bx(0.06, 0.05, 0.02, c, -(w || 0.065), y || 0.03, 0.155, em)); h.add(bx(0.06, 0.05, 0.02, c, (w || 0.065), y || 0.03, 0.155, em)); }
  function out(B, upd) { var L = Object.keys(B).map(function (k) { return { part: k, obj: B[k] }; }); L[0].upd = upd; return L; }
  // weapon swing offset from the time since the last attack (raise, strike, recover)
  function swingA(a) { if (a < 0) return 0; if (a < 0.12) return -0.8 * a / 0.12; if (a < 0.32) return -0.8 + 2.3 * (a - 0.12) / 0.2; if (a < 0.62) return 1.5 * (1 - (a - 0.32) / 0.3); return 0; }
  function carry(B, w, base) { var g = grp(w); g.position.set(0, -0.02, 0.34); g.rotation.x = base; B.torso.add(g); return g; }
  var CHARS = {
    paladin: function (tc) {
      var st = mat(0xc8ced6, 0x202428, { ei: 0.3 }), gd = mat(0xffd23f, 0x403000, { ei: 0.4 }), dk = 0x3a3e46;
      var B = body({ pelvis: st, torso: st, head: st, ua: st, la: st, hand: dk, th: st, sh: st, boot: dk });
      B.head.add(bx(0.31, 0.34, 0.32, st), bx(0.24, 0.035, 0.02, 0x15171a, 0, 0.04, 0.165), bx(0.035, 0.18, 0.02, gd, 0, -0.04, 0.166));
      for (var i = 0; i < 3; i++) B.head.add(bx(0.06, 0.12, 0.16 - i * 0.04, tc, 0, 0.22 + i * 0.08, -0.04 - i * 0.04, tc));
      B.torso.add(bx(0.3, 0.46, 0.02, tc, 0, -0.04, 0.15, tc), bx(0.05, 0.3, 0.025, gd, 0, 0, 0.16), bx(0.2, 0.05, 0.025, gd, 0, 0.06, 0.16), bx(0.44, 0.9, 0.03, tc, 0, -0.32, -0.16));
      B.uArmL.add(bx(0.24, 0.13, 0.24, st, 0, 0.14, 0)); B.uArmR.add(bx(0.24, 0.13, 0.24, st, 0, 0.14, 0));
      B.pelvis.add(bx(0.4, 0.1, 0.27, gd, 0, 0.08, 0));
      var blade = mat(0xffffff, 0xfff2a8, { ei: 0.9 });
      var sw = grp(bx(0.07, 0.3, 0.07, 0x6a4a2a, 0, -0.08, 0), bx(0.4, 0.06, 0.08, gd, 0, 0.08, 0), bx(0.1, 1.35, 0.03, blade, 0, 0.78, 0), cone(0.05, 0.12, blade, 0, 1.51, 0), sph(0.06, gd, 0, -0.25, 0));
      var w = carry(B, sw, 0.35);
      return out(B, function (ts, a) { w.rotation.x = 0.35 + swingA(a); blade.emissiveIntensity = 0.6 + 0.4 * Math.sin(ts * 6); });
    },
    pretre: function (tc) {
      var wh = mat(0xf6f2ea), gd = mat(0xffd23f, 0x403000, { ei: 0.5 }), sk = 0xf0c8a0;
      var B = body({ pelvis: wh, torso: wh, head: sk, ua: wh, la: wh, hand: sk, th: wh, sh: wh, boot: 0x8a6a3a });
      eyes(B.head, 0x15171a); B.head.add(bx(0.27, 0.14, 0.06, 0xffffff, 0, -0.12, 0.15), bx(0.22, 0.34, 0.22, wh, 0, 0.3, 0), bx(0.05, 0.34, 0.225, gd, 0, 0.3, 0), cone(0.11, 0.14, wh, 0, 0.52, 0, 0, 4));
      B.torso.add(bx(0.07, 0.5, 0.02, tc, -0.09, 0, 0.15, tc), bx(0.07, 0.5, 0.02, tc, 0.09, 0, 0.15, tc), bx(0.47, 0.06, 0.29, gd, 0, -0.24, 0));
      B.pelvis.add(bx(0.44, 0.6, 0.32, wh, 0, -0.25, 0), bx(0.45, 0.05, 0.33, gd, 0, -0.53, 0));
      var orb = sph(0.11, 0xffffff, 0, 0.95, 0, 0xffe066), halo = tor(0.2, 0.025, gd, 0, 0.95, 0, 0xffe066), gl = glow(0xffe066, 0.8); gl.position.y = 0.95;
      var stf = grp(cy(0.03, 1.6, 0xc89a3a, 0, 0.15, 0), orb, halo, gl); stf.children[2].rotation.x = 0;
      var w = carry(B, stf, 0.05);
      return out(B, function (ts, a) { halo.rotation.z = ts * 2; orb.material.emissiveIntensity = 0.6 + 0.5 * Math.sin(ts * 4); w.rotation.x = 0.05 + swingA(a) * 0.4; var s = 0.7 + 0.2 * Math.sin(ts * 5); gl.scale.set(s, s, 1); });
    },
    flamme: function (tc) {
      var or = mat(0xff8a1a), bk = 0x1a1a1e;
      var B = body({ pelvis: or, torso: or, head: or, ua: or, la: or, hand: bk, th: or, sh: or, boot: bk });
      B.head.add(bx(0.22, 0.2, 0.04, bk, 0, 0, 0.15), cy(0.05, 0.03, 0x9ff4ff, -0.055, 0.03, 0.175, 0x3fa0c0), cy(0.05, 0.03, 0x9ff4ff, 0.055, 0.03, 0.175, 0x3fa0c0), rot(cy(0.06, 0.12, 0x444444, 0, -0.07, 0.2), Math.PI / 2));
      B.head.children[2].rotation.x = Math.PI / 2; B.head.children[3].rotation.x = Math.PI / 2;
      [-0.11, 0.11].forEach(function (x) { B.torso.add(cy(0.1, 0.55, 0xd02a1a, x, 0.02, -0.25, 0x300000), cy(0.104, 0.06, 0xffd23f, x, 0.15, -0.25), cy(0.104, 0.06, 0x15171a, x, 0.08, -0.25)); });
      B.torso.add(bx(0.47, 0.06, 0.29, tc, 0, -0.18, 0, tc));
      var fl = glow(0xff7a1a, 0.3); fl.position.set(0, 0, 0.78);
      var gun = grp(rot(cy(0.07, 0.6, 0x3a3a3a, 0, 0, 0.3), Math.PI / 2), rot(cy(0.09, 0.12, 0xff3a00, 0, 0, 0.66, 0xff3a00), Math.PI / 2), bx(0.06, 0.16, 0.08, 0x3a3a3a, 0, -0.1, 0.1), fl);
      var w = carry(B, gun, 0); w.position.z = 0.3;
      return out(B, function (ts, a) { var s = 0.25 + 0.12 * Math.random() + (a < 0.4 ? 0.5 : 0); fl.scale.set(s, s, 1); w.rotation.x = a < 0.4 ? -0.05 : 0; });
    },
    forgeron: function (tc) {
      var sk = 0xc68a5a, lt = mat(0x6a3a1a), dk = 0x3a3030;
      var B = body({ pelvis: dk, torso: sk, head: sk, ua: sk, la: sk, hand: 0x4a2a1a, th: dk, sh: dk, boot: 0x2a1a10 });
      eyes(B.head, 0x15171a); B.head.add(bx(0.3, 0.2, 0.1, 0xc0401a, 0, -0.14, 0.12), bx(0.32, 0.1, 0.32, 0x3a3a3a, 0, 0.17, -0.02), bx(0.24, 0.08, 0.02, 0x3aff6a, 0, 0.2, 0.14, 0x103010));
      B.torso.add(bx(0.4, 0.5, 0.04, lt, 0, -0.03, 0.15), bx(0.08, 0.08, 0.05, tc, 0, 0.12, 0.17, tc), bx(0.48, 0.07, 0.3, lt, 0, -0.22, 0));
      B.pelvis.add(bx(0.38, 0.35, 0.04, lt, 0, -0.14, 0.13));
      var tf = glow(0x3fa0ff, 0.25); tf.position.set(0.24, -0.02, 0.16);
      B.pelvis.add(cy(0.05, 0.2, 0xd02a1a, 0.24, 0, 0), rot(cy(0.02, 0.16, 0x888888, 0.24, -0.02, 0.08), Math.PI / 2), tf);
      var hd = bx(0.5, 0.3, 0.3, 0x4a4a52, 0, 1.05, 0, 0xff4a00);
      var ham = grp(cy(0.04, 1.2, 0x6a4a2a, 0, 0.45, 0), hd, bx(0.52, 0.05, 0.32, 0x2a2a2a, 0, 1.05, 0));
      var w = carry(B, ham, -0.3);
      return out(B, function (ts, a) { w.rotation.x = -0.3 + swingA(a) * 1.2; hd.material.emissiveIntensity = a < 0.6 ? 1 : 0.2 + 0.15 * Math.sin(ts * 4); var s = 0.2 + 0.1 * Math.random(); tf.scale.set(s, s, 1); });
    },
    electro: function (tc) {
      var bl = mat(0x2a4aa8), yl = 0xffd23f, cu = mat(0xc87a3a, 0x7fe8ff, { ei: 0.4 });
      var B = body({ pelvis: bl, torso: bl, head: 0xf0c8a0, ua: bl, la: cu, hand: 0x15171a, th: bl, sh: bl, boot: 0x15171a });
      B.head.add(bx(0.29, 0.07, 0.04, 0x15171a, 0, 0.04, 0.15), cy(0.05, 0.03, 0x7fe8ff, -0.065, 0.04, 0.17, 0x7fe8ff), cy(0.05, 0.03, 0x7fe8ff, 0.065, 0.04, 0.17, 0x7fe8ff));
      B.head.children[2].rotation.x = Math.PI / 2; B.head.children[3].rotation.x = Math.PI / 2;
      for (var i = 0; i < 7; i++) { var c = cone(0.05, 0.22, 0xffffff, -0.12 + i * 0.04, 0.24, (i % 2 ? -0.05 : 0.05)); c.rotation.z = (i - 3) * 0.25; B.head.add(c); }
      B.torso.add(bx(0.06, 0.4, 0.02, yl, -0.1, 0, 0.145), bx(0.06, 0.4, 0.02, yl, 0.1, 0, 0.145), bx(0.47, 0.06, 0.29, tc, 0, -0.2, 0, tc));
      var rings = []; for (var j = 0; j < 3; j++) { var r = tor(0.12, 0.025, cu, 0, 0.05 + j * 0.12, -0.22, 0x7fe8ff); rings.push(r); B.torso.add(r); }
      B.torso.add(cy(0.05, 0.45, 0xc87a3a, 0, 0.15, -0.22));
      [B.lArmL, B.lArmR].forEach(function (g) { for (var k = 0; k < 2; k++) g.add(tor(0.09, 0.02, cu, 0, -0.04 - k * 0.08, 0, 0x7fe8ff)); });
      return out(B, function (ts, a) { cu.emissiveIntensity = Math.random() < 0.25 || a < 0.3 ? 1.4 : 0.35; rings.forEach(function (r, i) { r.rotation.z = ts * (3 + i); }); });
    },
    dynamo: function (tc) {
      var bk = 0x22252a, cb = mat(0x15171a);
      var B = body({ pelvis: bk, torso: bk, head: bk, ua: cb, la: cb, hand: 0xffd23f, th: cb, sh: cb, boot: 0xffd23f });
      B.torso.children[0].visible = false; B.head.children[0].visible = false;
      B.torso.add(cy(0.29, 0.62, 0x2a2a30, 0, 0, 0, 0, 16), cy(0.295, 0.16, tc, 0, 0.1, 0, tc, 16), cy(0.1, 0.08, 0xc0c0c0, 0, 0.35, 0), bx(0.08, 0.02, 0.02, 0xffffff, -0.12, -0.1, 0.29), bx(0.08, 0.02, 0.02, 0xffffff, 0.12, -0.1, 0.29), bx(0.02, 0.08, 0.02, 0xffffff, 0.12, -0.1, 0.29));
      var bulb = sph(0.17, mat(0xfff8d0, 0xfff2a8, { ei: 0.8, op: 0.85 }), 0, 0.06, 0), fil = bx(0.08, 0.06, 0.02, 0xffa000, 0, 0.05, 0, 0xffa000);
      B.head.add(bulb, fil, cy(0.1, 0.12, 0x9a9aa0, 0, -0.14, 0));
      return out(B, function (ts, a) { bulb.material.emissiveIntensity = 0.5 + 0.6 * Math.abs(Math.sin(ts * 7)) + (Math.random() < 0.05 ? 1 : 0); });
    },
    faucheur: function (tc) {
      var rb = mat(0x15121a), bn = 0xe8e4dc;
      var B = body({ pelvis: rb, torso: rb, head: rb, ua: rb, la: rb, hand: bn, th: rb, sh: rb, boot: rb });
      var eyeM = mat(0xb04aff, 0xb04aff, { ei: 1.2 });
      B.head.add(bx(0.36, 0.38, 0.36, rb, 0, 0.02, -0.02), bx(0.22, 0.24, 0.04, bn, 0, -0.02, 0.15), bx(0.06, 0.05, 0.02, eyeM, -0.05, 0.02, 0.172), bx(0.06, 0.05, 0.02, eyeM, 0.05, 0.02, 0.172), bx(0.12, 0.03, 0.02, 0x15171a, 0, -0.08, 0.172));
      B.pelvis.add(bx(0.46, 0.9, 0.34, rb, 0, -0.4, 0)); for (var i = 0; i < 6; i++) B.pelvis.add(bx(0.07, 0.18, 0.02, rb, -0.2 + i * 0.08, -0.92, 0.16 - (i % 2) * 0.32));
      B.torso.add(bx(0.48, 0.06, 0.3, tc, 0, -0.18, 0, tc), bx(0.5, 1.0, 0.04, 0x2a1030, 0, -0.35, -0.17));
      var edge = mat(0xd8d0ff, 0xb04aff, { ei: 0.6 });
      var bl = grp(rot(bx(0.03, 0.12, 0.45, edge, 0, 0, 0.22), 0.25), rot(bx(0.03, 0.1, 0.3, edge, 0, -0.08, 0.6), 0.6));
      bl.position.set(0, 1.15, 0.02);
      var sc = grp(cy(0.03, 1.9, 0x2a1a2a, 0, 0.25, 0), bl);
      var w = carry(B, sc, 0.45); w.rotation.z = 0.5;
      return out(B, function (ts, a) { w.rotation.x = 0.45 + swingA(a); w.rotation.y = a < 0.6 ? -swingA(a) * 1.2 : 0; edge.emissiveIntensity = 0.4 + 0.5 * Math.abs(Math.sin(ts * 3)); });
    },
    chaman: function (tc) {
      var sk = 0x8a5a3a, fur = mat(0x6a4a2a), bn = 0xf2ece0;
      var B = body({ pelvis: 0x5a3a1a, torso: sk, head: sk, ua: sk, la: sk, hand: sk, th: sk, sh: sk, boot: 0x5a3a1a });
      B.head.add(bx(0.26, 0.28, 0.04, bn, 0, -0.01, 0.16), bx(0.07, 0.07, 0.02, 0x15171a, -0.06, 0.04, 0.185), bx(0.07, 0.07, 0.02, 0x15171a, 0.06, 0.04, 0.185), bx(0.04, 0.08, 0.02, 0x15171a, 0, -0.06, 0.185));
      for (var i = -3; i <= 3; i++) { var f = bx(0.05, 0.34, 0.025, [tc, 0xffd23f, 0xff2bd6][(i + 3) % 3], i * 0.055, 0.28, -0.06, i % 2 ? tc : 0); f.rotation.z = -i * 0.22; B.head.add(f); }
      B.torso.add(bx(0.5, 0.3, 0.32, fur, 0, 0.12, 0)); for (var j = 0; j < 5; j++) B.torso.add(cone(0.025, 0.07, bn, -0.12 + j * 0.06, -0.04, 0.15));
      B.pelvis.add(bx(0.38, 0.22, 0.26, fur, 0, -0.08, 0)); B.shinL.add(bx(0.19, 0.04, 0.19, tc, 0, 0.12, 0, tc)); B.shinR.add(bx(0.19, 0.04, 0.19, tc, 0, 0.12, 0, tc));
      var orb = sph(0.1, 0x8a3aff, 0, 1.0, 0, 0x8a3aff);
      var stf = grp(cy(0.03, 1.4, 0x5a3a1a, 0, 0.3, 0), bx(0.16, 0.16, 0.16, bn, 0, 0.85, 0), orb);
      var w = carry(B, stf, 0.15); w.rotation.z = -0.3;
      return out(B, function (ts, a) { orb.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(ts * 5); orb.position.y = 1.0 + 0.04 * Math.sin(ts * 3); w.rotation.x = 0.15 + swingA(a) * 0.5; });
    },
    belier: function (tc) {
      var yl = mat(0xffd23f), bk = 0x22252a;
      var B = body({ pelvis: bk, torso: yl, head: yl, ua: yl, la: yl, hand: bk, th: yl, sh: yl, boot: bk });
      B.head.add(bx(0.33, 0.3, 0.34, yl), bx(0.27, 0.1, 0.02, 0xff3a2a, 0, 0.03, 0.172, 0xff3a2a), bx(0.04, 0.16, 0.04, bk, 0.12, 0.22, 0));
      B.torso.add(bx(0.52, 0.5, 0.32, yl), bx(0.53, 0.05, 0.33, bk, 0, 0.1, 0), bx(0.53, 0.05, 0.33, bk, 0, -0.1, 0), bx(0.2, 0.15, 0.04, tc, 0, 0.12, 0.17, tc), cy(0.05, 0.4, 0x555555, -0.14, 0.3, -0.18), cy(0.05, 0.4, 0x555555, 0.14, 0.3, -0.18));
      B.uArmL.add(bx(0.24, 0.2, 0.24, yl, 0, 0.1, 0)); B.uArmR.add(bx(0.26, 0.22, 0.26, yl, 0, 0.1, 0));
      B.lArmR.children[1].visible = false;
      var muz = cy(0.13, 0.08, 0x15171a, 0, -0.52, 0);
      B.lArmR.add(cy(0.12, 0.5, 0x3a3a3a, 0, -0.25, 0), cy(0.14, 0.08, 0xffd23f, 0, -0.1, 0), muz);
      B.lArmL.add(bx(0.2, 0.12, 0.08, bk, 0, -0.22, 0.05), bx(0.2, 0.12, 0.08, bk, 0, -0.22, -0.05));
      B.thighL.add(bx(0.24, 0.2, 0.24, yl)); B.thighR.add(bx(0.24, 0.2, 0.24, yl));
      return out(B, function (ts, a) { muz.material.emissive = new T.Color(a < 0.25 ? 0xff7a00 : 0x000000); });
    },
    tremplin: function (tc) {
      var gr = mat(0x7dff6a), dk = 0x1a3a1a;
      var B = body({ pelvis: gr, torso: gr, head: 0xf0c8a0, ua: gr, la: gr, hand: 0xffffff, th: gr, sh: gr, boot: 0xff2bd6 });
      B.shinL.children[0].visible = false; B.shinR.children[0].visible = false;
      var springs = [];
      [B.shinL, B.shinR].forEach(function (g) { var s = grp(); for (var i = 0; i < 5; i++) s.add(tor(0.08, 0.02, 0xc0c0c0, 0, 0.14 - i * 0.06, 0)); g.add(s); springs.push(s); });
      var prop = grp(bx(0.7, 0.015, 0.07, tc, 0, 0, 0, tc), bx(0.07, 0.015, 0.7, 0xffd23f, 0, 0, 0)); prop.position.y = 0.36;
      B.head.add(sph(0.19, gr, 0, 0.08, 0), bx(0.26, 0.07, 0.04, 0x15171a, 0, 0.04, 0.17), cy(0.012, 0.16, dk, 0, 0.28, 0), prop, bx(0.12, 0.03, 0.02, 0xff2bd6, 0, -0.08, 0.155));
      B.torso.add(bx(0.4, 0.06, 0.32, 0xffd23f, 0, 0.15, -0.16), bx(0.47, 0.06, 0.29, tc, 0, -0.18, 0, tc));
      return out(B, function (ts, a) { prop.rotation.y = ts * 20; var s = 0.85 + 0.2 * Math.abs(Math.sin(ts * 9)); springs.forEach(function (g) { g.scale.y = s; }); });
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
  function kbMul(id) { return (roleOf(id).kb || 1) * (blessed(id) ? 0.5 : 1) * (hasSt(id, 'maudit') ? 1.35 : 1); }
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
    Z = { R: R, ids: m.roster.slice(), team: {}, role: {}, st: {}, sw: {}, gearSig: {}, gear: {}, fxm: {}, cd: {}, atkT: {}, proj: [], pend: [], round: -1, wins: [0, 0], sc: [0, 0], owners: [], order: m.zorder || [0, 1, 2, 3, 4], mix: !!m.zmix, combo: null, gauge: [0, 0], cfg: 0, rs: 0, host: !!(H.Net.isHost || H.solo()), nextT: 0, evT: 12, relCd: 0, over: false, zm: [], lastCfg: -1, sendT: 0 };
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
    var tu0 = document.getElementById('tuto'); if (tu0) tu0.classList.remove('on'); // the race key list does not apply here: the 15 s explainer replaces it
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
    Z.rs = H.raceTime() + (Z.round === 0 && !Z.R.spec ? TUTO : 3);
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
      var huntR = P.hunt ? P.hunt + 2 : 3.2, A0 = roleOf(id).atk, ranged = A0.t === 'shot';
      if (ranged) huntR = A0.range * 0.9;
      if (foe && (fd < (inZone ? huntR + 1.5 : huntR))) { var fq = pos(foe);
        if (!ranged) { tx = fq.x; tz = fq.z; }
        else if (fd < A0.range * 0.45 && !inZone) { tx = p.x - (fq.x - p.x); tz = p.z - (fq.z - p.z); } // kite: keep the distance
      }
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
      var want = A0.t === 'shot' ? A0.range * 0.95 : A0.t === 'cone' ? A0.range * 0.8 : A0.reach * 0.9;
      if (foe && fd < want && b.punchCd <= 0 && (Z.cd[id] || 0) <= H.raceTime()) {
        b.punchCd = (P.punchCd || 1.1) * 0.5 + Math.random() * 0.7 * (1.2 - (P.skill || 0.7));
        var fq2 = pos(foe), ddx = fq2.x - p.x, ddz = fq2.z - p.z, dn = Math.sqrt(ddx * ddx + ddz * ddz) || 1;
        // aim error from personality
        var er = (1 - (P.skill || 0.7)) * 0.5 * (Math.random() - 0.5), cx = Math.cos(er), sx = Math.sin(er);
        attack(id, [(ddx * cx - ddz * sx) / dn, (ddx * sx + ddz * cx) / dn]);
        if (A0.t !== 'shot') inp.punch = true;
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
  function onLocalPunch() { if (!Z || Z.R.spec) return; var r = Z.R.rig; if (roleOf(me()).pound && !r.grounded) r._pound = true; var f = r.forward(); attack(me(), [f.x, f.z]); }
  // ---------------- role attacks: melee (reach + arc), flame cone, projectiles (auto-aim). The attacker's machine decides the hits.
  function attack(id, dir) {
    var t = H.raceTime(); if ((Z.cd[id] || 0) > t || t < Z.rs) return false;
    var rl = roleOf(id), A = rl.atk, r = rigOf(id); if (!r || r.knocked > 0) return false;
    Z.cd[id] = t + A.cd; Z.atkT[id] = t;
    var p = r.chestPosition(), dl = Math.hypot(dir[0], dir[1]) || 1, d = [dir[0] / dl, dir[1] / dl];
    if (A.t === 'shot') { // auto-aim: nearest foe in a 45° cone
      var best = null, bs = 1e9; foes(id).forEach(function (o) { var q = pos(o); if (!q) return; var dx = q.x - p.x, dz = q.z - p.z, dd = Math.hypot(dx, dz) || 1; if (dd < A.range && (dx * d[0] + dz * d[1]) / dd > 0.7 && dd < bs) { bs = dd; best = [dx / dd, dz / dd]; } });
      if (best) d = best;
    }
    swing(id); if (!Z.host && id === me()) H.Net.send({ type: 'zswing' });
    H.Net.send({ type: 'zatk', id: id, d: d, p: [p.x, p.y, p.z] });
    atkFx(id, rl, p, d, true);
    return true;
  }
  // visuals for everyone; hits only where `own` (the attacker's machine)
  function atkFx(id, rl, p, d, own) {
    var A = rl.atk; Z.atkT[id] = H.raceTime();
    if (A.t === 'melee') {
      H.sfx(A.pow > 1.2 ? 'bat' : 'whoosh');
      Z.pend.push({ t: H.raceTime() + 0.2, f: function () {
        var r = rigOf(id); if (!r) return; var c = r.chestPosition(), i;
        if (A.arc < -0.5) for (i = 0; i < 26; i++) { var a = i / 26 * 6.28; H.part({ x: c.x + Math.cos(a) * A.reach * 0.8, y: c.y - 0.2, z: c.z + Math.sin(a) * A.reach * 0.8 }, rl.fx, 0.35, 0.35, { x: -Math.sin(a) * 6, y: 0.5, z: Math.cos(a) * 6 }); }
        else for (i = 0; i < 12; i++) { var s = (i / 11 - 0.5) * 1.6, cx = Math.cos(s), sx = Math.sin(s), ux = d[0] * cx - d[1] * sx, uz = d[0] * sx + d[1] * cx; H.part({ x: c.x + ux * A.reach * 0.75, y: c.y + 0.3 - i * 0.05, z: c.z + uz * A.reach * 0.75 }, rl.fx, 0.32, 0.3, { x: ux * 2, y: -1, z: uz * 2 }); }
        if (!own) return;
        foes(id).forEach(function (o) { var q = pos(o); if (!q) return; var dx = q.x - c.x, dz = q.z - c.z, dd = Math.hypot(dx, dz) || 1;
          if (dd > A.reach + 0.3 || Math.abs(q.y - c.y) > 1.7) return; if (A.arc > -0.5 && (dx * d[0] + dz * d[1]) / dd < A.arc) return;
          var ux = A.arc < -0.5 ? dx / dd : d[0], uz = A.arc < -0.5 ? dz / dd : d[1];
          hitAny(o, { x: ux * 9 * A.pow, y: 3.5 * Math.min(A.pow, 1.4), z: uz * 9 * A.pow }, 1.1, A.st || null, id); });
      } });
    } else if (A.t === 'cone') {
      H.sfx('boom');
      for (var i = 0; i < 34; i++) { var s = (Math.random() - 0.5) * 1.2, v = 7 + Math.random() * 5, ux = d[0] * Math.cos(s) - d[1] * Math.sin(s), uz = d[0] * Math.sin(s) + d[1] * Math.cos(s); H.part({ x: p.x + d[0] * 0.7, y: p.y - 0.05, z: p.z + d[1] * 0.7 }, [0xff2a00, 0xff7a1a, 0xffd23f][i % 3], 0.3 + Math.random() * 0.3, 0.5, { x: ux * v, y: 0.5 + Math.random() * 1.5, z: uz * v }); }
      if (own) foes(id).forEach(function (o) { var q = pos(o); if (!q) return; var dx = q.x - p.x, dz = q.z - p.z, dd = Math.hypot(dx, dz) || 1; if (dd < A.range && Math.abs(q.y - p.y) < 1.8 && (dx * d[0] + dz * d[1]) / dd > A.arc) hitAny(o, { x: d[0] * 9 * A.pow, y: 3, z: d[1] * 9 * A.pow }, 0.6, A.st, id); });
    } else {
      H.sfx(A.k === 'bolt' ? 'zap' : A.k === 'boulet' ? 'explosion' : 'whoosh');
      var m;
      if (A.k === 'orb') m = grp(new T.Mesh(new T.SphereGeometry(0.22, 12, 8), new T.MeshBasicMaterial({ color: 0xfff2a8 })), glow(0xffe066, 1.1));
      else if (A.k === 'skull') { m = grp(new T.Mesh(new T.BoxGeometry(0.34, 0.34, 0.34), new T.MeshBasicMaterial({ color: 0xe8e4dc })), glow(0x8a3aff, 1.2)); var e1 = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 0.02), new T.MeshBasicMaterial({ color: 0x8a3aff })); e1.position.set(-0.08, 0.04, 0.17); var e2 = e1.clone(); e2.position.x = 0.08; m.add(e1, e2); }
      else if (A.k === 'boulet') m = grp(new T.Mesh(new T.SphereGeometry(0.3, 12, 8), new T.MeshLambertMaterial({ color: 0x22252a })), glow(0xff7a00, 0.7));
      else m = grp(new T.Mesh(new T.BoxGeometry(0.08, 0.08, 1.4), new T.MeshBasicMaterial({ color: 0xcff8ff })), glow(0x7fe8ff, 0.9));
      m.position.set(p.x + d[0] * 0.8, p.y + 0.15, p.z + d[1] * 0.8); m.rotation.y = Math.atan2(d[0], d[1]); Z.R.ctx.scene.add(m);
      if (A.k === 'boulet') H.spawnPop(m.position, 0xff7a00);
      Z.proj.push({ id: id, rl: rl, m: m, d: d, life: A.range / A.sp, own: own, hit: {} });
    }
  }
  function updAtk(dt) {
    var t = H.raceTime(), i;
    for (i = Z.pend.length - 1; i >= 0; i--) if (t >= Z.pend[i].t) { var f = Z.pend[i].f; Z.pend.splice(i, 1); f(); }
    for (i = Z.proj.length - 1; i >= 0; i--) {
      var P = Z.proj[i], A = P.rl.atk, m = P.m, done = false;
      m.position.x += P.d[0] * A.sp * dt; m.position.z += P.d[1] * A.sp * dt; P.life -= dt;
      if (A.k === 'boulet') m.position.y -= 1.2 * dt;
      m.rotation.x += dt * 8;
      if (Math.random() < 0.7) H.part({ x: m.position.x, y: m.position.y, z: m.position.z }, P.rl.fx, A.k === 'boulet' ? 0.4 : 0.25, 0.3, { x: 0, y: A.k === 'boulet' ? 1.2 : 0.3, z: 0 });
      var c = m.position, rad = A.k === 'boulet' ? 1.1 : 0.85;
      Z.ids.forEach(function (o) {
        if (done || o === P.id || P.hit[o]) return; var q = pos(o); if (!q) return;
        var dx = q.x - c.x, dz = q.z - c.z, dy = q.y + 0.3 - c.y;
        if (dx * dx + dz * dz > rad * rad || Math.abs(dy) > 1.3) return;
        var ally = mate(o, P.id);
        if (ally && !A.ally) return;
        P.hit[o] = 1; done = true;
        H.spawnPop(c, P.rl.fx); H.spawnRing(c, P.rl.fx);
        if (A.k === 'boulet') { H.sfx('boom'); for (var j = 0; j < 24; j++) { var a = Math.random() * 6.28, v = 3 + Math.random() * 6; H.part(c, j % 2 ? 0xffd23f : 0x555555, 0.45, 0.6, { x: Math.cos(a) * v, y: Math.random() * 5, z: Math.sin(a) * v }); } }
        if (!P.own) return;
        if (ally) { if (isLocal(o)) setStatus(o, A.ally); else H.Net.send({ type: 'zst', id: o, k: A.ally, dur: ST[A.ally].d }); if (Z.role[P.id] === 1) gain(Z.team[P.id], 4); return; }
        hitAny(o, { x: P.d[0] * 9 * A.pow, y: 3 + 2 * Math.min(A.pow, 1.5), z: P.d[1] * 9 * A.pow }, A.k === 'bolt' ? 0.5 : 1.0, A.st || null, P.id);
      });
      if (done || P.life <= 0) { Z.R.ctx.scene.remove(m); Z.proj.splice(i, 1); }
    }
  }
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
        var rl = roleOf(id), items = CHARS[rl.k](tc);
        var mk = new T.Mesh(new T.OctahedronGeometry(0.08), new T.MeshBasicMaterial({ color: tc })); mk.position.y = 0.75; items.push({ part: 'head', obj: mk, upd: function (tt) { mk.rotation.y = tt * 3; mk.position.y = 0.75 + 0.04 * Math.sin(tt * 4); } });
        r.setGear(items); if (r.setCostume) r.setCostume(true, rl.sc || 1); r.style = rl.sty || null; Z.gear[id] = items;
      }
      var aT = H.raceTime() - (Z.atkT[id] == null ? -99 : Z.atkT[id]);
      (Z.gear[id] || []).forEach(function (g) { if (g.upd) g.upd(ts, aT); });
    });
    updAtk(dt);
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
    tuto(t);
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
        card.innerHTML = '<div class="zr1">' + rl2.e + ' ' + rl2.n + ' <small>' + (Z.role[who] === 1 ? 'SOUTIEN' : 'ATTAQUE') + '</small></div><div class="zr2"><b>Clic/F</b> ' + (rl2.atk.t === 'shot' ? 'tirer' : rl2.atk.t === 'cone' ? 'flammes' : 'frapper') + ' · <b>R</b> super · <b>E</b> échanger avec ' + (mt ? roleOf(mt).e : 'ton pote') + '</div><div class="zr2" style="color:#ff8a8a">' + (rl2.w || '') + '</div>'; }
    }
  }
  // 15-second explainer before round 1: 4 slides, skippable (Entrée / clic)
  function tuto(t) {
    var el = document.getElementById('ztuto'), left = Z.rs - t;
    if (Z.round !== 0 || Z.R.spec || left <= 0.5 || Z.tutoSkip) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'ztuto'; document.body.appendChild(el);
      var skip = function () { Z.tutoSkip = true; if (H.solo() && Z.rs - H.raceTime() > 3) Z.rs = H.raceTime() + 3; document.removeEventListener('keydown', kd); };
      var kd = function (e) { if (e.key === 'Enter') skip(); };
      el.onclick = skip; document.addEventListener('keydown', kd);
    }
    var rl = roleOf(me()), mt = mates(me())[0], mr = mt ? roleOf(mt) : null, sup = SUPERS[SETS[Z.combo ? Z.combo[Z.team[me()]][0] : 0].k].n;
    var tc = TEAM[Z.team[me()] || 0];
    var S = [
      ['🎯 LE BUT', 'Tu es chez les <b style="color:' + tc.css + '">' + tc.n + '</b>, en duo.<br>Reste <b>dans les cercles lumineux</b> : ta barre monte.<br>Barre pleine = manche gagnée. <b>3 manches = victoire.</b>'],
      ['⚔️ TON PERSO : ' + rl.e + ' ' + rl.n, (Z.role[me()] === 1 ? 'Tu es le <b>SOUTIEN</b>.' : 'Tu es l\'<b>ATTAQUANT</b>.') + '<br><b>Clic ou F = attaquer</b>' + (rl.atk.t === 'shot' ? ' (tir automatique sur l\'ennemi devant toi)' : rl.atk.t === 'cone' ? ' (flammes de près)' : ' (corps à corps)') + '.<br><span style="color:#ff8a8a">' + (rl.w || '') + '</span>'],
      ['🤝 TON POTE' + (mr ? ' : ' + mr.e + ' ' + mr.n : ''), 'Restez <b>proches</b> et dans les cercles :<br>ça remplit la <b>jauge SUPER</b> (sous le score).<br>Jauge pleine → <b>R</b> = ' + sup + ' 💥'],
      ['⌨️ LES TOUCHES', '<b>ZQSD</b> bouger · <b>Espace</b> sauter<br><b>Clic / F</b> attaquer · <b>R</b> super<br><b>E</b> à côté du pote = vous échangez vos persos']
    ];
    var i = Math.min(S.length - 1, Math.floor((TUTO - left) / (TUTO - 2) * S.length)), sig = i + rl.k;
    if (el.dataset.sig !== sig) { el.dataset.sig = sig; el.innerHTML = '<div class="zt1">' + S[i][0] + '</div><div class="zt2">' + S[i][1] + '</div><div class="zt3">' + S.map(function (_, k) { return k === i ? '●' : '○'; }).join(' ') + ' · début dans ' + Math.ceil(left) + ' s · <u>Entrée</u> pour passer</div>'; el.style.borderColor = tc.css; }
    else { var z3 = el.querySelector('.zt3'); if (z3) z3.innerHTML = S.map(function (_, k) { return k === i ? '●' : '○'; }).join(' ') + ' · début dans ' + Math.ceil(left) + ' s · <u>Entrée</u> pour passer'; }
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
    } else if (m.type === 'zst') { if (!Z.st[m.id]) Z.st[m.id] = {}; Z.st[m.id][m.k] = H.raceTime() + m.dur; setStatus(m.id, m.k, m.dur, !(isLocal(m.id) && from !== me())); }
    else if (m.type === 'zrole') doSwap(m.a, m.b);
    else if (m.type === 'zswing') swing(from);
    else if (m.type === 'zatk') { if (!isLocal(m.id)) atkFx(m.id, roleOf(m.id), { x: m.p[0], y: m.p[1], z: m.p[2] }, m.d, false); }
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
    ['zhud', 'zrole', 'ztuto'].forEach(function (id) { var e = document.getElementById(id); if (e) e.remove(); });
    if (Z) { Z.ids.forEach(function (id) { var r = rigOf(id); if (r && r.setGear) try { r.setGear([]); if (r.setCostume) r.setCostume(false); r.style = null; } catch (e) { } }); Z.proj.forEach(function (P) { Z.R.ctx.scene.remove(P.m); }); }
    Z = null; window.__zones = null;
  }
  window.Zones = { build: build, begin: begin, step: step, frame: frame, botStep: botStep, botPost: botPost, onMsg: onMsg, recvHit: recvHit, hitAny: hitAny, punchOf: punchOf, mate: mate, applyMods: applyMods, onLocalPunch: onLocalPunch, relais: function () { if (Z) relais(); }, attack: function () { if (Z) onLocalPunch(); }, superGo: function () { if (Z && !Z.R.spec) trySuper(); }, dispose: dispose, active: function () { return !!Z; }, SETS: SETS };
})();
