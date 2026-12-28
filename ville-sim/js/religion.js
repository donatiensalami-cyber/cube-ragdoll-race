// Ville Sim — le Regard. Quelqu'un observe tout d'en haut et n'intervient jamais : la ville l'a compris, et lui a voué un culte.
// Celui qui regarde n'a aucune main sur le monde. Il ne reçoit que des prières.
(function () {
  'use strict';
  var VS = window.VS, W = VS.W, S = VS.S, C = VS.city, T = THREE, rand = VS.rand, pick = VS.pick, clamp = VS.clamp, dist = VS.dist, has = VS.has, TAU = Math.PI * 2;
  var E = VS.EYE = { x: -14, z: 32, r: 7.4 };
  C.foi = 0; C.prayers = 0;

  // ---------- ce qu'on lui dit ----------
  var PR = VS.PRIERES = {
    paix: ['Regarde-nous encore demain.', 'Tu ne peux rien. Tu vois tout. Ça nous suffit.', 'On ne te demande rien. Reste.', 'Merci d\'avoir vu cette journée.'],
    peur: ['Si tu nous vois, ne détourne pas les yeux.', 'Ils arrivent. Sois au moins témoin.', 'Regarde bien. On va tenir.'],
    deuil: ['Tu l\'as vu tomber. Souviens-toi de lui.', 'Tu regardais. Et tu n\'as rien fait.', 'Garde son visage, puisque nous l\'oublierons.'],
    doute: ['Y a-t-il seulement quelqu\'un là-haut ?', 'Je parle au ciel. Le ciel me regarde.']
  };
  function mood() { return C.graves.length > (C.gr0 || 0) || C.alive().some(function (p) { return p.grief > 0.5; }) ? 'deuil' : C.waveT - S.t < 60 ? 'peur' : C.foi < 30 && Math.random() < 0.5 ? 'doute' : 'paix'; }

  // ---------- l'œil de pierres blanches, dessiné pour n'être lisible que d'en haut ----------
  var plan = null, put = 0;
  function draw() {
    plan = []; var i, a, n = 30, w = E.r, h = E.r * 0.5, WH = [0xf0ebdd, 0xe4dfd0, 0xd9d3c3];
    function st(x, z, s, c, ry) { plan.push({ s: [s, 0.16 + Math.random() * 0.1, s * 0.72], p: [E.x + x, 0.1, E.z + z], c: c || pick(WH), t: 'plain', ry: ry || rand(0, 3) }); }
    for (i = 0; i < 13; i++) { a = i / 13 * TAU; st(Math.sin(a) * 2.2, Math.cos(a) * 2.2, 0.72); } // l'iris d'abord : ils ont commencé par le regard
    for (i = 0; i < 9; i++) { a = i * 2.4; st(Math.sin(a) * 0.32 * Math.sqrt(i), Math.cos(a) * 0.32 * Math.sqrt(i), 0.62, pick([0x2c2a30, 0x3a3640])); }
    for (i = 0; i <= n; i++) { var u = i / n * 2 - 1, y = h * (1 - u * u); st(u * w, -y, 0.62, null, -u * 0.9); st(u * w, y, 0.62, null, u * 0.9); } for (i = -3; i <= 3; i++) for (var k = 0; k < 3; k++) { a = i * 0.27; st(Math.sin(a) * (4.7 + k * 0.62 + Math.abs(i) * 0.12), -Math.cos(a) * (4.35 + k * 0.62) + Math.abs(i) * 0.22, 0.42); }
  }
  function lay(n) { if (!plan) draw(); for (; n > 0 && put < plan.length; n--) { var o = plan[put++]; VS.block(o, true); if (put === plan.length) { VS.news('l\'Œil est achevé : un grand regard de pierre, tourné vers le ciel', 'good'); C.vibe(4, 'l\'Œil achevé'); if (!VS.silent && !VS.cine.play({ shots: [VS.orbit({ t: E, d: 6, a: 0.1, da: 0.25, r: 7, r2: 9, y: 9, y2: 30, ly: 0, fov: 42 })], kick: 'Ils l\'ont dessiné pour toi', title: 'L\'Œil', sub: 'On ne le voit bien que d\'en haut' })) VS.card('Ils l\'ont dessiné pour toi', 'L\'Œil', 'On ne le voit bien que d\'en haut', E, 'blue'); } } }
  C.eyeDone = function () { return plan ? put / plan.length : 0; };

  // ---------- la prière ----------
  function free(p) { return !p.dead && !p.away && !p.monster && !p.form && !(p.down > 0) && !(p.task && ['defend', 'raid', 'shelter', 'scene', 'funeral', 'mutation', 'traque', 'fuite', 'guerre', 'ambassade', 'recoit', 'conte', 'extinguish', 'party'].indexOf(p.task.k) >= 0); }
  function gather() {
    var l = C.alive().filter(function (p) { return free(p) && p.corr < 40; }), k = l.filter(function (p) { return p === C.priest || Math.random() < 0.18 + C.foi / 130 + (p.grief > 0.3 ? 0.3 : 0) - (has(p, 'solitaire') ? 0.12 : 0); }); if (!C.priest || k.length < 2) return 0; C.eyeN = 0; var pz = E.z + 5.4;
    k.slice(0, 14).forEach(function (p) { if (p.carry) { VS.scene.remove(p.carry); p.carry = null; } p.rig.hold(null); var i = p === C.priest ? -1 : C.eyeN++, a = (i - Math.min(11, k.length - 2) / 2) * 0.33; VS.setTask(p, 'prie', i < 0 ? 'parle au Regard' : 'prie le Regard', i < 0 ? { x: E.x, z: pz - 1.1, lead: true, dur: 17 } : { x: E.x + Math.sin(a) * 6 * (1 + (i % 2) * 0.12), z: pz - 2.6 + Math.cos(a) * 6 * (1 + (i % 2) * 0.12) - 1, dur: 15 }); });
    C.prayT = S.t; return k.length;
  }
  VS.stepPrayer = function (p, T, dt, st, spd) {
    if (!VS.move(p, T.x, T.z, spd * 1.15, dt, 0.5)) { if (T.tm > 50) p.task = null; return; }
    VS.face(p, E.x, E.z - 3, dt); T.on = (T.on || 0) + dt; if (T.lead && T.on < 6.5) { st.pray = 0.4; if (!T.said && T.on > 1.2) { T.said = true; if (!VS.silent) VS.say(p, pick(PR[mood()]), 4.5); } } else st.pray = 1;
    if (T.on >= T.dur) { p.task = null; p.grief = Math.max(0, p.grief - 0.12); p.social = Math.max(0, p.social - 0.15); C.foi = clamp(C.foi + 0.5, 0, 100); C.prayers++; lay(3); if (T.lead) { C.vibe(1.5, 'la prière'); C.gr0 = C.graves.length; } }
  };

  // ---------- la première fois ----------
  function found() {
    var l = C.alive().filter(free); if (l.length < 4) return; var f = l.sort(function (a, b) { function k(p) { return (has(p, 'généreux') ? 2 : 0) + (has(p, 'doux') ? 1.5 : 0) + (has(p, 'solitaire') ? 1 : 0) + p.grief * 2 - (has(p, 'cupide') ? 2 : 0) - (p === C.mayor ? 3 : 0) + Math.random(); } return k(b) - k(a); })[0];
    anoint(f); C.foi = 24; C.prayT = -999; gather(); VS.news(f.name + ' lève la tête, longtemps, et dit : quelqu\'un nous regarde', 'good'); C.tales.unshift(f.name + ' a senti un regard au-dessus de la ville'); C.foiT = S.t;
    if (!VS.silent) { var a = VS.clearAngle(f.x, f.z, 5, 3, f.yaw); VS.cine.play({ shots: [VS.orbit({ t: f, d: 5.5, a: a, da: 0.35, r: 3.2, r2: 6, y: 2.2, y2: 13, ly: 1.5, fov: 40 })], kick: 'Quelqu\'un a levé les yeux vers toi', title: 'Le Regard', sub: 'Il ne peut rien, mais il voit tout' }) || VS.card('Quelqu\'un a levé les yeux vers toi', 'Le Regard', 'Il ne peut rien, mais il voit tout', f, 'blue'); }
  }
  function anoint(p) { C.priest = p; p.priest = true; p.color0 = p.color0 || p.color; p.color = 0xe6dfcc; p.rag = 0xd8d0ba; p.sig = ''; VS.redress(p); p.thought = 'sert le Regard'; }

  // ---------- la foi monte et retombe avec ce qu'on a vécu ----------
  var last = -1, tk = 0, w0 = 0, g0 = 0;
  VS.stepFaith = function (dt) {
    if ((tk += dt) < 0.7) return; var d = tk; tk = 0; if (!C.priest && !C.foiT) { if (S.t > 130 && !C.wave && !C.alert && C.alive().length >= 5) found(); return; }
    if (C.priest && (C.priest.dead || C.priest.gone || C.priest.clan)) { C.priest = null; var l = C.alive().filter(function (p) { return !p.monster && p !== C.mayor && p.corr < 30; }); if (l.length > 2) { var n = l.sort(function (a, b) { return b.grief + (has(b, 'généreux') ? 0.5 : 0) - a.grief - (has(a, 'généreux') ? 0.5 : 0); })[0]; anoint(n); VS.news(n.name + ' veille désormais sur le culte du Regard'); } }
    if (C.graves.length > g0) { C.foi = clamp(C.foi - 4 * (C.graves.length - g0), 0, 100); g0 = C.graves.length; } if (C.waveN > w0 && !C.wave) { w0 = C.waveN; C.foi = clamp(C.foi + 5, 0, 100); }
    C.foi = clamp(C.foi + (42 + (C.mood - 50) * 0.5 + (C.built.chapelle === true ? 14 : 0) + C.eyeDone() * 12 - C.foi) * d * 0.003, 0, 100);
    var a = (S.t / 300 + 0.12) % 1, day = Math.floor(S.t / 300 + 0.12); if ((a > 0.985 || a < 0.3) && last !== (a > 0.9 ? day + 1 : day) && !C.wave && !C.alert && !C.raid && C.waveT - S.t > 22) { var n2 = gather(); if (n2) last = a > 0.9 ? day + 1 : day; if (n2 >= 4) VS.news(n2 + ' habitants prient le Regard' + (a > 0.9 || a < 0.06 ? ' à l\'aube' : '')); }
  };
  C.foiName = function () { return C.foi < 18 ? 'vacillante' : C.foi < 38 ? 'discrète' : C.foi < 60 ? 'vivante' : C.foi < 82 ? 'fervente' : 'absolue'; };
  C.praying = function () { return C.alive().filter(function (p) { return p.task && p.task.k === 'prie' && p.task.on; }); };
})();
