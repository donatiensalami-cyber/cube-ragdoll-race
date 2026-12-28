// Ville Sim — les royaumes. La ville et la Horde ont chacune un chef, et rien n'oblige les leurs à lui rester fidèles :
// un groupe peut partir, planter sa bannière ailleurs, bâtir, envoyer des émissaires, s'allier, trahir, faire la guerre.
(function () {
  'use strict';
  var VS = window.VS, W = VS.W, S = VS.S, C = VS.city, H = C.horde, T = THREE, WE = VS.WEAPONS, rand = VS.rand, pick = VS.pick, clamp = VS.clamp, dist = VS.dist, has = VS.has, TAU = Math.PI * 2;
  var O = { x: 116, z: -24 };

  // ---------- les puissances ----------
  var V = { id: 'ville', core: true, kind: 'h', col: 0xd9b45a, n: 'la ville', d: 'de la ville', a: 'à la ville', seat: { x: W.FIRE.x, z: W.FIRE.z }, meet: { x: 2, z: 9.5 }, next: 0 };
  var M = { id: 'horde', core: true, kind: 'm', col: 0xb03a2c, get n() { return H.name; }, get d() { return 'de ' + H.name; }, get a() { return 'à ' + H.name; }, seat: { x: O.x - 6, z: O.z + 14 }, meet: { x: O.x - 14, z: O.z + 25 }, next: 0 };
  var R = VS.realms = { ville: V, horde: M, clans: [], wars: [], emb: null, rel: {}, ally: {}, hot: false, count: { h: 0, m: 0 }, diss: { h: 0, m: 0 } }, uid = 0;
  var HUM = [['la Libre-Rive', 'de la Libre-Rive', 'à la Libre-Rive', 0x3f7f86], ['la Couronne d\'Osier', 'de la Couronne d\'Osier', 'à la Couronne d\'Osier', 0x7f8f3a], ['le Royaume du Gué', 'du Royaume du Gué', 'au Royaume du Gué', 0x3c5a94], ['la Maison Franche', 'de la Maison Franche', 'à la Maison Franche', 0x9a5a2a], ['le Serment du Sud', 'du Serment du Sud', 'au Serment du Sud', 0x74407c]];
  var BLIND = ['les Aveugles', 'des Aveugles', 'aux Aveugles', 0x3a3a40, true], MON = [['les Crocs Libres', 'des Crocs Libres', 'aux Crocs Libres', 0x5a8a3a, true], ['le Clan du Marais', 'du Clan du Marais', 'au Clan du Marais', 0x2f7a74, false], ['les Sans-Tyran', 'des Sans-Tyran', 'aux Sans-Tyran', 0x7a5ab0, true], ['la Meute Grise', 'de la Meute Grise', 'à la Meute Grise', 0x7c8490, false]];
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function all() { return [V].concat(H.fallen ? [] : [M], R.clans); }
  function chief(r) { return r === V ? C.mayor : r === M ? H.tyran : r.chief; }
  function key(a, b) { return a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id; }
  function rel(a, b, d) { var k = key(a, b); if (R.rel[k] == null) R.rel[k] = a.core && b.core ? -100 : rand(-10, 25); if (d) R.rel[k] = clamp(R.rel[k] + d, -100, 100); return R.rel[k]; }
  function warOf(a, b) { return R.wars.filter(function (w) { return w.a === a && w.b === b || w.a === b && w.b === a; })[0]; }
  function atWar(a, b) { return a !== b && (a.core && b.core || !!warOf(a, b)); }
  function allied(a, b) { return !!R.ally[key(a, b)]; }
  R.stance = function (a, b) { return atWar(a, b) ? 'guerre' : allied(a, b) ? 'alliance' : rel(a, b) < -35 ? 'tension' : rel(a, b) > 25 ? 'entente' : 'paix'; };
  R.chief = chief; R.all = all; R.relOf = rel;
  function side(e) { return e.clan || (e.isMob && !e.ally ? M : V); }
  VS.sideOf = side;
  // ennemis déclarés, ou venus prêter main-forte à un ennemi
  function hostile(e, f) { var A = side(e), B = side(f); if (A === B) return false; return atWar(A, B) || !!(e.aid && e.aid !== B && atWar(e.aid, B)) || !!(f.aid && f.aid !== A && atWar(A, f.aid)); }
  VS.hostile = hostile;

  // le tempérament du chef pèse sur toutes les décisions de son camp
  function temper(r) {
    var c = chief(r); if (!c) return { war: 0.3, n: 'sans chef' }; if (!c.traits) { var o = c.orgueil == null ? 0.5 : c.orgueil; return o > 0.6 ? { war: 0.85, n: 'conquérant' } : o > 0.3 ? { war: 0.5, n: 'méfiant' } : { war: 0.2, n: 'patient' }; }
    var w = 0.4 + (has(c, 'colérique') ? 0.3 : 0) + (has(c, 'courageux') ? 0.12 : 0) + (has(c, 'cupide') ? 0.12 : 0) - (has(c, 'doux') ? 0.25 : 0) - (has(c, 'généreux') ? 0.15 : 0) - (has(c, 'peureux') ? 0.12 : 0) - (has(c, 'sociable') ? 0.1 : 0);
    return { war: clamp(w, 0.05, 0.9), n: w > 0.6 ? 'conquérant' : has(c, 'cupide') ? 'avide' : w < 0.25 ? 'pacifique' : 'prudent' };
  }
  R.temper = temper;

  // ---------- les insignes : on reconnaît un chef de loin ----------
  function insignia(e, col) {
    if (VS.silent || e.mark || e.monster || e.form) return; var j = e.rig.j, l = [], g;
    if (e.isMob) { g = new T.Group(); var sp = e.k === 'loup' || e.k === 'leopard'; VS.box(g, 0.05, 1.5, 0.05, 0xd8cdb4, 0, 0.6, 0); VS.box(g, 0.62, 0.05, 0.05, 0xd8cdb4, 0.24, 1.32, 0); [0, 1, 2].forEach(function (i) { VS.box(g, 0.17, 0.5 + (i % 2) * 0.16, 0.03, col, 0.08 + i * 0.18, 1.04 - (i % 2) * 0.08, 0); }); VS.box(g, 0.2, 0.18, 0.2, 0xe8dec4, 0, 1.42, 0); g.position.set(0, sp ? 0 : 0.05, sp ? 0 : -0.18); g.rotation.x = sp ? -0.1 : -0.16; (j.chest || j.spine).add(g); l.push(g); }
    else {
      g = new T.Group(); var y = 0.225 * (e.morph ? e.morph.head || 1 : 1); for (var i = 0; i < 10; i++) { var a = i / 10 * TAU, b = VS.box(g, 0.062, i % 2 ? 0.05 : 0.085, 0.014, 0xd9b45a, Math.sin(a) * 0.1, y, Math.cos(a) * 0.115 - 0.01); b.rotation.y = a; } (j.head).add(g); l.push(g);
      var cl = new T.Group(), P = new T.PlaneGeometry(0.5, 0.95, 4, 6), at = P.attributes.position; for (i = 0; i < at.count; i++) { var u = 0.5 - at.getY(i) / 0.95; at.setX(i, at.getX(i) * (0.72 + u * 0.55)); at.setZ(i, -Math.abs(at.getX(i)) * -0.35 - u * 0.1 + Math.sin(at.getX(i) * 16) * 0.02 * u); at.setY(i, at.getY(i) - 0.475); } P.computeVertexNormals();
      var mat = new T.MeshLambertMaterial({ color: col, side: T.DoubleSide }), m = new T.Mesh(P, mat); m.castShadow = true; cl.add(m); cl.position.set(0, 0.22, -0.17); (j.chest || j.spine).add(cl); l.push(cl); e.cape = m;
    }
    e.mark = l;
  }
  function strip(e) { if (!e || !e.mark) return; e.mark.forEach(function (g) { if (g.parent) g.parent.remove(g); }); e.mark = null; e.cape = null; }
  // la cape suit la marche
  R.stepMarks = function (dt) { if (VS.silent) return; all().forEach(function (r) { var c = chief(r); if (r.marked && r.marked !== c) { strip(r.marked); r.marked = null; } if (c && !c.dead && !c.gone && (!c.mark || c.markDef !== c.rig.def)) { strip(c); insignia(c, r.col); c.markDef = c.rig.def; } r.marked = c; if (c && c.cape) { var k = 0.08 + Math.min(0.32, (c.spd || 0) * 0.07) + Math.sin(S.t * 3 + c.id) * 0.05; c.cape.rotation.x += (k - c.cape.rotation.x) * Math.min(1, dt * 5); } }); };

  // ---------- architecture : la même main qu'en ville, l'autre couleur ; ou la même faim, sans tyran ----------
  function banner(P, x, z, col, bone) { P.b(0.2, 5.6, 0.2, x, 2.8, z, bone ? 0xd8cdb4 : 0x5a4028, bone ? 'plain' : 'plank'); P.b(1.7, 0.14, 0.14, x + 0.7, 5.3, z, bone ? 0xd8cdb4 : 0x5a4028, bone ? 'plain' : 'plank'); for (var i = 0; i < 3; i++) P.b(0.5, 2.3 - (i % 2) * 0.35, 0.06, x + 0.3 + i * 0.5, 4.05 + (i % 2) * 0.17, z, VS.shade(col, 0.9 + i * 0.08)); if (bone) { P.b(0.7, 0.6, 0.6, x, 5.8, z, 0xe8dec4); [-0.17, 0.17].forEach(function (u) { P.b(0.16, 0.15, 0.06, x + u, 5.84, z + 0.31, 0x1a1210); }); } else P.b(0.34, 0.34, 0.34, x, 5.75, z, 0xd9b45a, 'metal'); }
  function hearth(P, x, z, bone) { for (var i = 0; i < 8; i++) { var a = i / 8 * TAU; P.b(0.6, 0.4, 0.4, x + Math.sin(a) * 1.1, 0.2, z + Math.cos(a) * 1.1, bone ? 0xcfc4a8 : 0x8a857a, 'plain', { ry: a }); } P.b(0.9, 0.3, 0.9, x, 0.25, z, 0x3a2a20, 'plank', { ry: 0.4 }); P.b(0.55, 0.75, 0.55, x, 0.7, z, bone ? 0x7ad06a : 0xff9a3a, 'glow', { ry: 0.8 }); }
  function hall(P, x, z, col) { P.b(9, 0.3, 6, x, 0.15, z, 0x877f72, 'brick'); P.walls(x, z, 8, 5, 0.3, 3, 0.95, 0xa58a62, 'plank', 's', { every: 3, row: 1, c: 0xffdc9a, glow: true }); P.gable(x, z, 8, 5, 3.3, VS.shade(col, 0.8), 'plank'); [-3, 0, 3].forEach(function (u) { P.b(0.26, 3.3, 0.26, x + u, 1.8, z + 2.7, 0x5a4028, 'plank'); }); [-1.5, 1.5].forEach(function (u) { P.b(0.9, 1.7, 0.05, x + u, 2.2, z + 2.78, col); }); [-4.4, 4.4].forEach(function (u) { P.b(0.2, 1.4, 0.2, x + u, 4.7, z, 0x5a4028, 'plank', { rz: u > 0 ? -0.5 : 0.5 }); }); }
  function lair(P, x, z, col) { for (var i = 0; i < 9; i++) { var a = i / 9 * TAU; if (i === 0) continue; P.b(1.9, 3.4, 0.24, x + Math.sin(a) * 2.2, 1.6, z + Math.cos(a) * 2.2, i % 2 ? 0x7a5a4a : 0x684a3e, 'plain', { ry: a, rx: -0.4 }); P.b(0.18, 5, 0.18, x + Math.sin(a + 0.35) * 1.7, 2.4, z + Math.cos(a + 0.35) * 1.7, 0xd8cdb4, 'plain', { ry: a + 0.35, rx: -0.42 }); } P.b(1.5, 0.3, 1.5, x, 4.4, z, col, 'plain', { ry: 0.4 }); P.b(1, 0.8, 0.9, x, 3.1, z + 2.3, 0xe8dec4); [-0.25, 0.25].forEach(function (u) { P.b(0.22, 0.2, 0.08, x + u, 3.15, z + 2.78, 0x7ad06a, 'glow'); }); }
  function idol(P, x, z, col) { P.b(2.6, 0.6, 2.6, x, 0.3, z, 0x5a4a5c, 'brick'); P.b(1.2, 3.4, 1.2, x, 2.2, z, 0x6e5a68, 'brick'); P.b(1.5, 1.3, 1.4, x, 4.4, z, 0xe0d6bc); [-0.38, 0.38].forEach(function (u) { P.b(0.34, 0.3, 0.1, x + u, 4.5, z + 0.72, 0x7ad06a, 'glow'); P.b(0.3, 1.6, 0.3, x + u * 2.2, 5.6, z, 0xd8cdb4, 'plain', { rz: u > 0 ? -0.5 : 0.5 }); }); P.b(1.3, 1.6, 0.06, x, 2.3, z + 0.65, col); }
  function fence(P, x, z, w, bone) { var n = Math.round(w / 0.8); for (var i = 0; i < n; i++) { var u = -w / 2 + (i + 0.5) * w / n, h = rand(1.9, 2.5); P.b(0.62, h, bone ? 0.3 : 0.5, x + u, h / 2, z, bone ? pick([0xd8cdb4, 0xc4b698]) : pick([0x6b4d30, 0x7a5a38, 0x5f452b]), bone ? 'plain' : 'plank', { rz: bone ? rand(-0.12, 0.12) : 0 }); } if (!bone) P.b(w, 0.14, 0.14, x, 1.3, z + 0.3, 0x5a4028, 'plank'); }
  function works(c) { // [nom, dx, dz, emprise, plan]
    var x = c.x, z = c.z, bone = c.kind === 'm', L = [['le foyer et la bannière', 0, 0, null, function (P) { hearth(P, x, z, bone); banner(P, x + 2.6, z - 1.8, c.col, bone); }]];
    function shack(dx, dz, d, i) { return ['une cabane', dx, dz, [5, 4.2, 2.4], function (P) { P.p = W.shack(x + dx, z + dz, d, i); }]; } function den(dx, dz) { return ['un antre', dx, dz, [4.6, 4.6, 4], function (P) { lair(P, x + dx, z + dz, c.col); }]; }
    if (bone) L.push(den(-7.5, -2), den(7.5, 1), ['l\'idole sans tyran', 0, -7, [2.6, 2.6, 5], function (P) { idol(P, x, z - 7, c.col); }], ['la haie d\'os', -8, 7.6, [11, 0.6, 2.4], function (P) { fence(P, x - 8, z + 7.6, 11, true); }], den(-4.5, -9.5));
    else L.push(shack(-8, -1, 'e', 1), ['la grande salle', 0, -7.2, [8.4, 5.6, 4.6], function (P) { hall(P, x, z - 7.2, c.col); }], shack(8.5, -1, 'w', 2), ['la tour de guet', 9.5, -8, [2.4, 2.4, 6], function (P) { P.p = W.towerPlan(x + 9.5, z - 8); }], ['la palissade', -7.5, 8, [11, 0.7, 2.4], function (P) { fence(P, x - 7.5, z + 8, 11, false); }], ['l\'autre palissade', 7.5, 8, [11, 0.7, 2.4], function (P) { fence(P, x + 7.5, z + 8, 11, false); }]);
    return L.map(function (q) { return { n: q[0], x: x + q[1], z: z + q[2], box: q[3], f: q[4], i: 0, h: [], plan: null, done: false }; });
  }
  function open(c) { var s = c.works.filter(function (q) { return !q.done; })[0]; if (!s) return null; if (!s.plan) { var P = new W.Plan(); s.f(P); s.plan = P.sorted(); if (s.box) W.clear(s.x, s.z, s.box[0] + 2, s.box[1] + 2); } return s; }
  function lay(c, s) { var o = s.plan[s.i++]; if (!o) return; s.h.push(VS.block(o, true)); if (s.i % 6 === 0) VS.puff(o.p[0], o.p[1], o.p[2], o.c, 2, 2); if (s.i >= s.plan.length) { s.done = true; if (s.box) { s.obs = W.addObstacle(s.x, s.z, s.box[0], s.box[1], s.box[2]); c.units.concat(S.people).forEach(function (u) { W.pushOut(u, 0.4); }); } c.built++; if (c.built === 3) VS.news(cap(c.n) + (c.p ? ' ont' : ' a') + ' désormais ' + s.n, ''); } }
  function crumble(c) { c.works.forEach(function (s) { s.h.forEach(function (h, i) { if (!h) return; if (i % 3 === 0) VS.puff(h.o.p[0], h.o.p[1], h.o.p[2], h.o.c, 2, 4, 0.32); VS.unblock(h); }); s.h = []; if (s.obs) W.removeObstacle(s.obs); s.obs = null; }); VS.sfx('crumble', c); }

  // ---------- la sécession ----------
  function seat(kind) { return W.SEATS[kind].filter(function (q) { return !R.clans.some(function (c) { return c.x === q[0]; }) && !(q.t > S.t); })[0]; }
  function enlist(e, c) { // quitte son camp sans quitter la partie
    var i; e.old = side(e) === M ? 'horde' : 'ville'; if (e.isMob) { i = S.mobs.indexOf(e); if (i >= 0) S.mobs.splice(i, 1); i = H.cits.indexOf(e); if (i >= 0) H.cits.splice(i, 1); if (e.sack) { e.rig.root.remove(e.sack); e.sack = null; } if (e.tag) { VS.scene.remove(e.tag); e.tag = null; } e.mode = 'clan'; if (!e.hard) { e.hard = true; e.maxHp *= 1.35; e.hp = e.maxHp; } e.ct = e.foe = e.retreat = e.focus = e.duel = null; e.name = e.name || cap(e.D.n); }
    else { VS.endForm(e); if (e.carry) { VS.scene.remove(e.carry); e.carry = null; } e.rig.hold(null); i = S.people.indexOf(e); if (i >= 0) S.people.splice(i, 1); S.people.forEach(function (q) { if (q.spouse === e) q.spouse = null; if (q.bff === e) q.bff = null; if (q.task && q.task.who === e) q.task = null; }); S.kids.forEach(function (k) { k.parents = k.parents.filter(function (q) { return q !== e; }); }); if (C.mayor === e) C.mayor = null; e.col0 = e.col0 || [e.color, e.rag, e.ragP]; e.color = c.col; e.rag = VS.shade(c.col, 0.8); e.ragP = 0x3a342c; e.job = null; e.sig = ''; e.task = null; if (!e.weapon) { e.weapon = pick(['hachette', 'lance', 'epee_courte']); e.off = null; } VS.redress(e); }
    e.clan = c; e.order = null; e.job2 = null; e.bk = 0; e.down = e.down || 0; c.units.push(e); S.units.push(e);
  }
  function release(e, stay) { var i = S.units.indexOf(e); if (i >= 0) S.units.splice(i, 1); if (e.clan) { i = e.clan.units.indexOf(e); if (i >= 0) e.clan.units.splice(i, 1); } strip(e); e.order = null; e.aid = null; if (stay) e.clan = null; }
  // un nouveau royaume choisit ses mots selon ce qui l'a fait partir
  function secede(kind, lead, crowd) {
    var used = R.clans.map(function (c) { return c.n; }).concat(R.past || []), q = seat(kind), D, why, from = kind === 'h' ? V : M; if (!q) return null;
    if (kind === 'h') { var blind = (C.foi || 0) < 45 && (has(lead, 'solitaire') || has(lead, 'colérique') || Math.random() < 0.35) && used.indexOf(BLIND[0]) < 0; D = blind ? BLIND : pick(HUM.filter(function (l) { return used.indexOf(l[0]) < 0; }).concat(used.length > 4 ? HUM : [])); var my = C.mayor; why = blind ? 'Personne ne regarde. Ils le disent tout haut' : my && VS.aff(lead, my) < -0.05 ? lead.name + ' ne supporte plus ' + my.name : has(lead, 'cupide') ? lead.name + ' veut sa part, et davantage' : C.mood < 45 ? 'La ville allait trop mal' : 'Ils veulent décider eux-mêmes'; }
    else { D = pick(MON.filter(function (l) { return used.indexOf(l[0]) < 0; }).concat(used.length > 3 ? MON : [])); why = lead.name + ' n\'a plus peur ' + (H.tyran ? 'de ' + H.tyran.name : 'du trône vide'); }
    var c = { id: 'c' + (++uid), kind: kind, n: D[0], d: D[1], a: D[2], col: D[3], p: !!D[4], blind: D === BLIND, x: q[0], z: q[1], from: from, chief: lead, units: [], stock: 46, built: 0, t0: S.t, next: S.t + 45, grow: S.t + rand(150, 220), why: why, arrived: false, foi: 30 }; c.seat = c; c.meet = { x: c.x + 1, z: c.z + 5 }; (R.past = R.past || []).push(c.n);
    crowd.forEach(function (e) { enlist(e, c); }); c.n0 = crowd.length; W.clear(c.x, c.z, 24, 22); c.works = works(c); R.clans.push(c); R.count[kind]++; R.rel[key(c, from)] = rand(-48, -12); W.paint.blob(c.x, c.z, 11, 'rgba(142,124,88,0.7)'); W.paint.done();
    VS.news(lead.name + ' quitte ' + (from === V ? 'la ville' : from.n) + ' avec ' + (crowd.length - 1) + ' autres et fonde ' + c.n, 'bad'); C.tales.unshift(lead.name + ' est parti fonder ' + c.n); if (from === V) { C.vibe(-7, 'sécession'); C.alive().forEach(function (p) { p.loy = clamp(p.loy + 0.12, 0, 1); }); }
    if (!VS.silent) { VS.sfx('drum'); var a = VS.clearAngle(lead.x, lead.z, 7, 2.4, lead.yaw + 0.5); VS.cine.play({ shots: [VS.orbit({ t: lead, d: 4.4, a: a - 0.3, da: 0.6, r: 7, r2: 5, y: 1.3, y2: 2.4, ly: 1.4, fov: 40 })], kick: kind === 'h' ? 'Ils font bande à part' : 'Une meute sans maître', title: cap(c.n), sub: why }) || VS.card(kind === 'h' ? 'Ils font bande à part' : 'Une meute sans maître', cap(c.n), why, lead, 'violet'); }
    return c;
  }
  R.secede = function (kind) { // appelée quand la coupe déborde
    if (R.clans.length >= 3 || R.count[kind] >= 3 || !seat(kind)) return null; var l, a, n;
    if (kind === 'h') { a = C.alive().filter(function (p) { return !p.monster && !p.touched && p.corr < 45 && p !== C.mayor && !(p.down > 0) && !p.priest && !(p.task && ['raid', 'defend', 'scene', 'mutation', 'guerre', 'ambassade'].indexOf(p.task.k) >= 0); }); if (a.length < 7) return null; var my = C.mayor;
      l = a.slice().sort(function (p, q) { function k(e) { return -e.loy * 2 - (my ? VS.aff(e, my) * 1.5 : 0) + (has(e, 'colérique') ? 0.5 : 0) + (has(e, 'courageux') ? 0.5 : 0) + (has(e, 'solitaire') ? 0.4 : 0) + (has(e, 'cupide') ? 0.3 : 0) - (has(e, 'peureux') ? 0.8 : 0) + VS.rank(e) * 0.25; } return k(q) - k(p); })[0];
      n = clamp(Math.round(C.alive().length * 0.24), 4, 6); a = a.filter(function (p) { return p !== l; }).sort(function (p, q) { function k(e) { return (e.spouse === l || e.bff === l ? 5 : 0) + VS.aff(e, l) * 2 - e.loy; } return k(q) - k(p); }).slice(0, n - 1); }
    else { a = H.cits.filter(function (m) { return m !== H.tyran && !m.duel && !m.dead && m.mode === 'cite' && !m.flying && m.foi < 60; }); if (a.length < 3 || H.cits.length < 5) return null; l = a.sort(function (p, q) { return q.orgueil + q.maxHp / 90 - p.orgueil - p.maxHp / 90; })[0]; a = a.filter(function (m) { return m !== l; }).slice(-Math.min(3, H.cits.length - 3)); }
    return secede(kind, l, [l].concat(a));
  };

  // ---------- diplomatie ----------
  function free(p) { return !p.dead && !p.away && !p.monster && !(p.down > 0) && !p.form && !(p.task && ['defend', 'raid', 'scene', 'mutation', 'traque', 'fuite', 'funeral', 'extinguish', 'guerre', 'ambassade', 'conte', 'prie'].indexOf(p.task.k) >= 0); }
  function ready(u) { return !u.dead && !u.gone && !(u.down > 0) && !u.order && !u.ko; }
  function dropLoad(p) { if (p.carry) { VS.scene.remove(p.carry); p.carry = null; } p.rig.hold(null); }
  function embassy(a, b) {
    var who; if (a === V) { who = C.alive().filter(free).sort(function (p, q) { function k(e) { return (e === C.mayor ? -3 : 0) + (has(e, 'sociable') ? 1 : 0) + (has(e, 'doux') ? 1 : 0) + (has(e, 'généreux') ? 0.5 : 0) - (has(e, 'colérique') ? 1.5 : 0) + rand(0, 0.8); } return k(q) - k(p); })[0]; if (!who) return; dropLoad(who); }
    else { who = a.units.filter(ready).sort(function (p, q) { return (p === a.chief ? 1 : 0) - (q === a.chief ? 1 : 0); })[0]; if (!who) return; }
    var E = R.emb = { a: a, b: b, who: who, t0: S.t, on: false, d: 8 }; if (a === V) VS.setTask(who, 'ambassade', 'porte un message ' + b.a, { E: E }); else { who.order = { k: 'ambassade', E: E }; who.thought = 'porte un message ' + b.a; }
    VS.news(who.name + ' part en émissaire de ' + a.n.replace(/^les /, 'chez les ') + ' vers ' + b.n);
  }
  function talk(E) {
    var a = E.a, b = E.b, who = E.who, foes = all().filter(function (r) { return r !== a && r !== b && atWar(a, r) && atWar(b, r); }).length, s = rel(a, b) * 0.6 + foes * 26 + (a.kind === b.kind ? 8 : 0) + (0.5 - temper(b).war) * 50 + rand(-34, 38), cb = chief(b), nm = cb ? cb.name : b.n;
    if (s > 26 && !allied(a, b)) { ally(a, b); }
    else if (s > -8) { rel(a, b, 20); if (a === V || b === V) { C.gold += 14; (a === V ? b : a).stock += 14; } VS.news(cap(a.n) + ' et ' + b.n + ' échangent des vivres et des nouvelles', 'good'); VS.card('Émissaire reçu', who.name + ' et ' + nm, 'Un marché, et la route reste ouverte', who); }
    else { rel(a, b, -24); VS.news(nm + ' renvoie ' + who.name + ' sans l\'écouter', 'bad'); VS.card('Émissaire humilié', who.name + ' repart seul', nm + ' n\'a pas voulu entendre', who, 'red'); if (!who.isMob) who.anger = 1; }
  }
  function ally(a, b) {
    [[a, b], [b, a]].forEach(function (q) { var o = q[0] === V ? M : q[0] === M ? V : null; if (o && allied(q[1], o)) { unally(q[1], o); rel(q[1], o, -40); VS.news(cap(q[1].n) + (q[1].p ? ' changent' : ' change') + ' de camp', q[0] === M ? 'bad' : 'good'); } }); // on ne sert pas les deux camps à la fois
    R.ally[key(a, b)] = S.t; rel(a, b, 60 - rel(a, b)); var x = chief(a), y = chief(b), t = E0() || y || x; VS.news('alliance entre ' + a.n + ' et ' + b.n, a === M || b === M ? 'bad' : 'good'); C.tales.unshift(cap(a.n) + ' et ' + b.n + ' ont juré de se défendre'); if (a === V || b === V) C.vibe(5, 'une alliance');
    if (!VS.silent && t) { VS.sfx('bell'); var g = VS.clearAngle(t.x, t.z, 6, 2, 0.6); VS.cine.play({ shots: [VS.orbit({ t: { x: t.x, z: t.z }, d: 4, a: g, da: 0.6, r: 6.5, r2: 5.2, y: 1.6, y2: 2.6, ly: 1.3 })], kick: a.kind !== b.kind ? 'Humains et monstres, côte à côte' : 'Une alliance', title: cap(a.n) + ' et ' + b.n, sub: 'Qui touche à l\'un aura l\'autre' }) || VS.card(a.kind !== b.kind ? 'Humains et monstres, côte à côte' : 'Une alliance', cap(a.n) + ' et ' + b.n, 'Qui touche à l\'un aura l\'autre', t, 'blue'); }
    function E0() { return R.emb && R.emb.who; }
  }
  function unally(a, b) { delete R.ally[key(a, b)]; }
  // l'émissaire marche, parle, revient ; il peut être un habitant ou l'un des leurs
  function stepEnvoy(e, E, dt, st, sp) {
    if (R.emb !== E || atWar(E.a, E.b) && !(E.b.core && E.a.core)) return true; var q = E.b.meet, c = chief(E.b);
    if (!E.on) { if (VS.move(e, q.x, q.z, sp, dt, 1.4)) { E.on = true; if (!VS.silent && !e.isMob) VS.say(e, pick(VS.PAROLES.envoi), 4); if (c && c.clan && ready(c)) c.order = { k: 'recoit', E: E }; else if (c && c === C.mayor && free(c)) { dropLoad(c); VS.setTask(c, 'recoit', 'reçoit ' + e.name, { E: E }); } } return S.t - E.t0 > 170; }
    st.chat = true; if (c && dist(c, e) < 9) VS.face(e, c.x, c.z, dt); else VS.face(e, E.b.seat.x, E.b.seat.z, dt); if ((E.d -= dt) <= 0) { talk(E); R.emb = null; return true; } return false;
  }
  function stepHost(e, E, dt, st, sp) { if (R.emb !== E) return true; if (VS.move(e, E.who.x, E.who.z, sp, dt, 1.7)) { VS.face(e, E.who.x, E.who.z, dt); st.chat = E.d < 4.5; } return false; }

  // ---------- la guerre ----------
  function declare(a, b, why) { if ((a === V || b === V) && C.alive().length < 9) return; // on n'attaque pas une ville à genoux
   
    if (warOf(a, b) || a.core && b.core) return null; if (allied(a, b)) unally(a, b); rel(a, b, -100 - rel(a, b)); var w = { a: a, b: b, t0: S.t, n: 0, ph: 'repos', next: S.t + 14, win: { a: 0, b: 0 }, why: why }; R.wars.push(w); R.hot = true; var ca = chief(a);
    all().forEach(function (r) { if (r !== a && r !== b && allied(r, b)) { rel(r, a, -40); VS.news(cap(r.n) + (r.p ? ' tiendront' : ' tiendra') + ' parole aux côtés ' + b.d); } });
    VS.news(cap(a.n) + (a.p ? ' déclarent' : ' déclare') + ' la guerre ' + b.a + (why ? ' : ' + why : ''), 'bad'); C.tales.unshift('La guerre a éclaté entre ' + a.n + ' et ' + b.n); if (!VS.silent) { VS.sfx('drum'); if (!(ca && VS.cine.play({ shots: [VS.orbit({ t: ca, d: 3.8, a: VS.clearAngle(ca.x, ca.z, 5, 2, ca.yaw + 0.3), da: 0.5, r: 6, r2: 4.2, y: 1.2, y2: 1.9, ly: 1.5, fov: 38, on: function () { ca.rig.attack(ca.isMob ? 'rugit' : 'slash', 1.3, 0.5); } })], kick: 'La guerre est déclarée', title: cap(a.n) + ' contre ' + b.n, sub: why || '' }))) VS.card('La guerre est déclarée', cap(a.n) + ' contre ' + b.n, why || '', ca, 'red'); } return w;
  }
  R.declare = declare; R.allyNow = ally;
  function peace(w, txt) { var i = R.wars.indexOf(w); if (i >= 0) R.wars.splice(i, 1); R.hot = R.wars.length > 0; recall(w); R.rel[key(w.a, w.b)] = -8; w.a.next = Math.max(w.a.next, S.t + 220); w.b.next = Math.max(w.b.next, S.t + 220); if (txt) { VS.news(txt, 'good'); VS.card('La paix', cap(w.a.n) + ' et ' + w.b.n, 'Les armes se taisent, pour l\'instant', w.b.seat, 'blue'); } }
  function recall(w) { (w.party || []).concat(w.guard || []).forEach(function (e) { if (e.gone || e.dead) return; if (e.clan) { if (e.order && e.order.w === w) e.order = null; e.aid = null; } else if (e.isMob) { if (e.mode === 'guerre') { e.mode = 'cite'; e.ct = null; e.foe = null; } } else if (e.task && e.task.w === w) { e.task = null; e.rig.hold(null); } }); w.party = []; w.guard = []; }
  function levy(r, home) { // ceux qui peuvent se battre
    if (r === V) return C.alive().filter(function (p) { return free(p) && (p.weapon || p.power) && p.hp > p.maxHp * 0.55 && (home || p !== C.mayor) && p.corr < 60; }).sort(function (p, q) { return VS.strength(q) - VS.strength(p); }).slice(0, home ? 8 : clamp(Math.round(C.alive().length * 0.28), 3, 7));
    if (r === M) return H.cits.filter(function (m) { return !m.dead && !m.duel && m.mode === 'cite' && m.foi < 50 && m !== H.tyran && !(m.down > 0); }).slice(0, 5);
    var l = r.units.filter(ready); return home ? l : l.sort(function (p, q) { return (q === r.chief ? 1 : 0) - (p === r.chief ? 1 : 0) || q.maxHp - p.maxHp; }).slice(0, Math.max(2, r.units.length - 1));
  }
  function send(e, w, atk) { if (e.clan) { e.order = { k: 'guerre', w: w, atk: atk }; e.job2 = null; e.thought = atk ? 'marche à la guerre' : 'défend les siens'; } else if (e.isMob) { e.mode = 'guerre'; e.war = w; e.ct = null; if (e.sack) { e.rig.root.remove(e.sack); e.sack = null; } } else { dropLoad(e); VS.setTask(e, 'guerre', atk ? 'marche à la guerre' : 'défend la ville', { w: w, atk: atk }); } }
  function battle(w) {
    var at = w.n % 2 && Math.random() < 0.6 ? w.b : w.a, df = at === w.a ? w.b : w.a; if (at === V && C.waveT - S.t < 75 || df === V && C.waveT - S.t < 55 || C.wave || C.alert || C.raid && (at === V || df === V)) { w.next = S.t + 12; return; }
    var p = levy(at); if (p.length < 2) { w.next = S.t + 30; if (++w.lull > 3) peace(w, cap(w.a.n) + ' et ' + w.b.n + ' n\'ont plus la force de se battre'); w.lull = w.lull || 1; return; }
    w.n++; w.at = at; w.df = df; w.party = p; w.guard = []; w.n1 = p.length; w.ph = 'marche'; w.bt = S.t; w.loot = 0; w.tar = df.seat; p.forEach(function (e, i) { e.wi = i; send(e, w, true); }); w.lead = p[0];
    // les alliés du défenseur tiennent parole
    R.clans.forEach(function (r) { if (r === at || r === df || !allied(r, df)) return; r.units.filter(ready).filter(function (u) { return u !== r.chief; }).slice(0, 2).forEach(function (u) { u.aid = df; u.order = { k: 'guerre', w: w, atk: false }; u.thought = 'vient aider ' + df.n; w.guard.push(u); }); });
    VS.news('une troupe ' + at.d + ' marche sur ' + df.n + ' : ' + p.length + ' combattants', 'bad'); VS.card('En marche', p.length + ' combattants ' + at.d, 'Vers ' + df.n, p[0], 'red');
  }
  function up(e) { return !e.dead && !e.gone && !e.away && !e.ko; }
  function stepWar(w) {
    var a = w.a, b = w.b; if (a === M && H.fallen || b === M && H.fallen) return peace(w, 'plus personne à combattre dans l\'est'); if (w.ph === 'repos') { if (S.t > w.next) battle(w); return; }
    var P = w.party.filter(function (e) { return up(e) && (e.clan ? e.order && e.order.w === w : e.isMob ? e.mode === 'guerre' : e.task && e.task.w === w); }), tar = w.tar, near = P.filter(function (e) { return dist(e, tar) < 34; });
    if ((a === V || b === V) && (C.wave || C.alert)) return end(w, 'rompu'); if (w.ph === 'marche' && near.length) { w.ph = 'bataille'; w.ft = S.t; w.x = P[0].x; w.z = P[0].z; if (w.df === V) { C.alive().forEach(function (p) { if (p.hp < p.maxHp * 0.4 && free(p)) VS.setTask(p, 'shelter', 'se met à l\'abri', { x: W.FIRE.x + rand(-4, 4), z: W.FIRE.z + rand(-6, 0) }); }); } var g = levy(w.df, true); g.forEach(function (e) { if (w.guard.indexOf(e) < 0) { send(e, w, false); w.guard.push(e); } }); w.n2 = Math.max(1, w.guard.length); VS.news('la bataille s\'engage ' + (w.df === V ? 'aux portes de la ville' : 'devant ' + w.df.n), 'bad'); if (!VS.silent) { VS.sfx('drum'); var t = { get x() { return (P[0].x + tar.x) / 2; }, get z() { return (P[0].z + tar.z) / 2; } }; VS.cine.play({ shots: [VS.orbit({ t: P[0], d: 3.6, a: VS.clearAngle(P[0].x, P[0].z, 8, 3, P[0].yaw + 2.6), da: 0.4, r: 9, r2: 7, y: 2.2, y2: 3.4, ly: 1.5, fov: 46 })], kick: 'La bataille', title: cap(w.at.n), sub: 'contre ' + w.df.n }) || VS.card('La bataille', cap(w.at.n) + ' contre ' + w.df.n, '', t, 'red'); } }
    if (w.ph === 'bataille') { // pillage : personne ne défend plus la place
      var D = w.guard.filter(up).filter(function (e) { return dist(e, tar) < 46 && (e.clan ? e.order : e.isMob ? true : e.task && e.task.k === 'guerre'); }); w.nd = D.length; var c = P.concat(D); if (c.length) { w.x = c.reduce(function (s, e) { return s + e.x; }, 0) / c.length; w.z = c.reduce(function (s, e) { return s + e.z; }, 0) / c.length; }
      if (P.some(function (e) { return dist(e, tar) < 11 && !D.some(function (f) { return dist(e, f) < 9; }); })) w.loot += 0.5; if (P.length <= w.n1 * 0.34) return end(w, 'repousse'); if (D.length <= w.n2 * 0.25 && S.t - w.ft > 5 || w.loot > 11) return end(w, 'pris'); if (S.t - w.ft > 95) return end(w, 'indécis');
    } else if (!P.length || S.t - w.bt > 130) return end(w, P.length ? 'rompu' : 'repousse');
  }
  function end(w, how) {
    var at = w.at, df = w.df, ca = chief(at), cd = chief(df), g; recall(w); w.ph = 'repos'; w.next = S.t + rand(60, 95); w.lull = 0; R.lastBattle = { x: w.x, z: w.z, t: S.t };
    if (how === 'rompu') { VS.news('la troupe ' + at.d + ' rebrousse chemin'); return; }
    if (how === 'indécis') { VS.news('ni ' + at.n + ' ni ' + df.n + ' n\'ont cédé'); if (Math.random() < 0.6) peace(w, cap(at.n) + ' et ' + df.n + ' signent une trêve'); return; }
    var wn = how === 'pris' ? at : df, ls = wn === at ? df : at; w.win[wn === w.a ? 'a' : 'b']++; wn.wins = (wn.wins || 0) + 1; ls.lost = (ls.lost || 0) + 1; S.units.concat(S.people).forEach(function (e) { if (!e.dead && side(e) === wn && dist(e, w) < 30) e.cheerT = 3; });
    if (how === 'repousse') { VS.news(cap(df.n) + (df.p ? ' ont' : ' a') + ' repoussé l\'attaque ' + at.d, df === V ? 'good' : ''); VS.card('La place a tenu', cap(df.n), 'L\'assaut ' + at.d + ' est brisé', w, df === V ? 'gold' : 'grey'); if (df === V) C.vibe(6, 'assaut repoussé'); if (at === V) C.vibe(-5, 'défaite'); }
    else {
      if (df === V) { g = Math.round(Math.min(60, C.gold * 0.25)); var fd = Math.round(Math.min(40, C.food * 0.3)); C.gold -= g; C.food -= fd; if (at.stock != null) at.stock += 40; C.vibe(-10, 'la ville pillée'); VS.news(cap(at.n) + (at.p ? ' pillent' : ' pille') + ' la ville : ' + g + ' pièces et ' + fd + ' vivres', 'bad'); var hs = C.structs.filter(function (s) { return !s.ruin && !s.fixing && dist(s, W.FIRE) < 40; }); if (hs.length) C.hurtStruct(pick(hs), 30, 'au passage des pillards'); }
      else if (df === M) { H.os = Math.max(0, H.os - 40); H.terreur = clamp(H.terreur - 12, 0, 100); VS.news(cap(at.n) + (at.p ? ' ont' : ' a') + ' humilié ' + H.name + ' chez elle', 'good'); if (at.stock != null) at.stock += 40; }
      else { df.stock = 0; if (at === V) { C.gold += 40; C.food += 14; C.vibe(6, 'victoire'); } VS.news(cap(at.n) + (at.p ? ' ont' : ' a') + ' pris le camp ' + df.d, at === V ? 'good' : 'bad'); }
      VS.card('Victoire ' + at.d, cap(df.n) + (df.p ? ' plient' : ' plie'), ca && cd ? ca.name + ' a vaincu ' + cd.name : '', w, at === V ? 'gold' : 'red');
    }
    if (!ls.core && (ls.units.filter(up).length <= 2 || ls.lost >= 2 && how === 'pris')) return submit(ls, wn, w);
    if (Math.random() < 0.35 + (1 - temper(wn).war) * 0.3 || w.n >= 3) { if (!ls.core && wn !== ls && !wn.core) { wn.stock += 20; } peace(w, cap(ls.n) + (ls.p ? ' acceptent' : ' accepte') + ' les conditions ' + wn.d); }
  }
  // un royaume tombe : ses gens rentrent, se rallient, ou se dispersent
  function submit(c, by, w) {
    if (c.fallen) return; c.fallen = true; var l = c.units.slice().filter(function (u) { return !u.dead; }), ch = c.chief, txt;
    R.wars.slice().forEach(function (q) { if (q.a === c || q.b === c) { recall(q); R.wars.splice(R.wars.indexOf(q), 1); } }); R.hot = R.wars.length > 0; for (var k in R.ally) if (k.split('|').indexOf(c.id) >= 0) delete R.ally[k]; if (R.emb && (R.emb.a === c || R.emb.b === c)) R.emb = null;
    if (c.kind === 'h') { var join = by && by !== V && by !== M && by.kind === 'h'; l.forEach(function (u) { if (join && by.units.length < 8) { move(u, by); } else home(u); }); txt = join ? 'Les siens passent sous la bannière ' + by.d : 'Les siens reprennent le chemin de la ville'; }
    else { join = by && by !== V && by !== M && by.kind === 'm'; l.forEach(function (u) { if (join && by.units.length < 8) move(u, by); else if (!H.fallen && by !== V) back(u); else leave(u); }); txt = join ? 'Les siens rejoignent ' + by.n : by === V || H.fallen ? 'Les derniers se dispersent vers l\'ouest' : 'Le tyran reprend ce qui était à lui'; }
    crumble(c); var i = R.clans.indexOf(c); if (i >= 0) R.clans.splice(i, 1); W.SEATS[c.kind].forEach(function (q) { if (q[0] === c.x) q.t = S.t + 260; });
    VS.news(cap(c.n) + (c.p ? ' ne sont plus' : ' n\'est plus') + '. ' + txt, by === V ? 'good' : ''); C.tales.unshift(cap(c.n) + (c.p ? ' ont' : ' a') + ' duré ' + Math.max(1, Math.round((S.t - c.t0) / 300)) + ' jour(s)'); if (by === V && c.kind === 'h') C.vibe(8, 'la ville réunie');
    if (!VS.silent) VS.cine.play({ shots: [VS.orbit({ t: { x: c.x, z: c.z }, d: 5, a: 0.5, da: 0.7, r: 17, r2: 24, y: 4, y2: 10, ly: 1.5, fov: 44 })], kick: 'La bannière est tombée', title: cap(c.n), sub: txt }) || VS.card('La bannière est tombée', cap(c.n), txt, { x: c.x, z: c.z }, 'grey');
  }
  function move(u, c) { release(u, true); if (u.isMob) { u.clan = c; c.units.push(u); S.units.push(u); u.order = null; } else enlist(u, c); }
  function home(u) { release(u, true); u.ko = false; var c = u.col0; if (c) { u.color = c[0]; u.rag = c[1]; u.ragP = c[2]; } u.sig = ''; u.loy = 0.55; u.job = null; u.task = null; u.away = false; u.thinkT = 0; u.safeUntil = S.t + 5; S.people.push(u); VS.redress(u); VS.setTask(u, 'return', 'rentre en ville', { x: rand(-5, 5), z: rand(7, 11) }); }
  function back(u) { release(u, true); u.ko = false; u.mode = 'cite'; u.home = O; u.ct = u.foe = null; u.foi = u.foi || 0; u.orgueil = Math.min(u.orgueil || 0.3, 0.3); S.mobs.push(u); H.cits.push(u); }
  function leave(u) { u.order = { k: 'exil' }; u.lost = true; u.thought = 'n\'a plus de clan'; }
  R.fall = submit;

  // ---------- les gestes de chacun ----------
  function nearFoe(e, r) {
    var best = null, bd = r; function look(o) { if (o === e || o.dead || o.gone || o.away || o.ko || o.lost || o.down > 0 && o.mass < 9 && Math.random() < 0.6 || o.mode === 'fuit' || S.t < (o.safeUntil || 0)) return; var dx = o.x - e.x, dz = o.z - e.z; if (Math.abs(dx) > bd || Math.abs(dz) > bd) return; var d = Math.hypot(dx, dz); if (d < bd && hostile(e, o)) { bd = d; best = o; } }
    S.units.forEach(look); S.mobs.forEach(look); if (side(e) !== V && e.aid !== V) { S.people.forEach(function (p) { var k = p.task && p.task.k; if (k === 'defend' || k === 'guerre' || k === 'raid' || p === e.foe || e.order && e.order.k === 'guerre' && dist(p, W.FIRE) < 45) look(p); }); // on ne chasse pas qui récolte
      S.allies.forEach(look); } return best;
  }
  VS.wound = function (t, dmg, x, z, force, by) { if (t.dead || t.gone) return; if (t.clan) return VS.hurtUnit(t, dmg, x, z, force, by); if (t.isMob && !t.ally) { VS.hurtMob(t, dmg, x, z, force, null); if (!t.dead) t.foe = by; } else VS.hurtPerson(t, dmg, x, z, force, by); };
  VS.hurtUnit = function (u, dmg, fx, fz, force, by) {
    if (u.dead || u.gone || u.lost || S.t < (u.safeUntil || 0)) return; VS.strike(u, dmg * (u.armor ? 0.7 : 1) * (u.ko ? 0.2 : 1), fx, fz, force); u.foe = by && !by.dead ? by : u.foe; if (u.hp > 0) return;
    if (Math.random() < (u.isMob ? 0.35 : 0.55) || u === u.clan.chief && Math.random() < 0.6) { u.hp = u.maxHp * 0.2; u.ko = true; u.koT = S.t + 55; u.down = Math.max(u.down || 0, 3); u.thought = 'blessé, hors de combat'; u.order = null; return; }
    u.dead = true; u.deadT = S.t; u.hp = 0; u.body().ragdoll((u.x - fx) * 1.5, 3, (u.z - fz) * 1.5); u.down = 99; VS.sfx('bell', u); if (by && by.traits) { by.kills++; if (!by.clan) VS.xp(by, 4); } var c = u.clan, ch = u === c.chief; if (u.isMob && !H.fallen) H.os += 2; VS.news(u.name + (ch ? ', chef ' + c.d + ',' : ' ' + '(' + c.n + ')') + ' est tombé' + (by && by.name ? ' face à ' + by.name : ''), ch ? 'bad' : '');
    S.people.forEach(function (p) { if (!p.dead && VS.aff(p, u) > 0.45) p.grief += 0.5; }); if (ch) VS.card('Mort d\'un chef', u.name, cap(c.n) + (c.p ? ' sont' : ' est') + ' sans maître', { x: u.x, z: u.z }, 'grey');
  };
  // frapper, avec l'arme ou les griffes
  VS.duel = fight;
  function fight(u, t, dt, st) {
    st.combat = true; var d = dist(u, t), ex = t.radius || 0.4, w = u.isMob ? null : WE[u.weapon || 'poings'], reach = (w ? w.reach : u.D.reach) + ex, sp = w ? 3.9 * (w.slow || 1) : u.D.spd * 1.05; if (w) u.rig.hold(u.weapon);
    if (w && w.ranged && d < 4) { VS.move(u, u.x * 2 - t.x, u.z * 2 - t.z, 2.6, dt); return; } if (d > reach * 0.94) { VS.move(u, t.x, t.z, sp, dt); return; } VS.face(u, t.x, t.z, dt); if (u.cd > 0) { if (u.cd > 0.4 && d < 3) VS.strafe(u, t, u.side || (u.id % 2 ? 1 : -1), 0.1, 1.5, dt); return; }
    u.cd = (w ? w.cd : u.D.cd) * rand(0.95, 1.3); var style = w ? w.style : null, ht = w ? VS.HITT[style] || 0.32 : 0.4; if (style === 'jab') style = pick(['jab', 'cross']); u.rig.attack(style, ht + (style === 'lourd' ? 0.6 : 0.4), ht); if (Math.random() < 0.3) VS.effort(u, 'coup');
    u.pending = { t: ht, f: function () { if (t.dead || t.gone) return; var dm = w ? w.dmg * 1.05 * (1 + VS.rank(u) * 0.12) : u.dmg * 1.15, fo = w ? w.force : 0.65; if (w && w.ranged) { VS.sfx('bow', u); VS.shoot(u, 1.4, t, w.magic || 0xe8dcb0, w.magic ? 0.2 : 0.06, 26, function (o) { VS.wound(o, dm, u.x, u.z, fo, u); }); return; } if (dist(u, t) > reach + 0.7) return; VS.sfx(w ? 'sword' : 'hit', u); VS.wound(t, dm, u.x, u.z, fo, u); } };
  }
  // l'ordre de marche : on se rassemble, on avance groupés, on frappe ce qui se dresse
  function march(e, w, atk, dt, st, sp) {
    var i = e.wi || 0, tar = w.tar; if (!tar || w.ph === 'repos') return true;
    if (!atk) { VS.move(e, tar.x + Math.sin(e.id || i) * 5, tar.z + 5 + Math.cos((e.id || i) * 2) * 4, sp, dt, 1.5); return false; }
    var L = w.party.filter(up)[0]; if (w.ph === 'marche' && S.t - w.bt < 11) { var s = w.at === V ? { x: -3, z: 17 } : w.at === M ? w.at.meet : { x: w.at.x, z: w.at.z + 4 }; if (VS.move(e, s.x + (i % 3 - 1) * 1.7, s.z + (i / 3 | 0) * 1.7, sp, dt, 0.6)) { VS.face(e, tar.x, tar.z, dt); st.combat = i > 0; } return false; }
    if (L && L !== e && w.ph === 'marche') { var bx = -Math.sin(L.yaw), bz = -Math.cos(L.yaw), sd = i % 2 ? 1 : -1, rk = (i + 1) >> 1; if (VS.move(e, L.x + bx * rk * 1.8 + bz * sd * 1.1, L.z + bz * rk * 1.8 - bx * sd * 1.1, sp * 1.18, dt, 0.7)) VS.face(e, tar.x, tar.z, dt); return false; }
    VS.move(e, tar.x + (i % 3 - 1) * 2.4, tar.z + 3 + (i % 2) * 2, sp * (w.ph === 'marche' ? 0.86 : 1), dt, 1.4); return false;
  }
  // un habitant en service commandé
  VS.stepOrder = function (p, k, dt, st, spd) {
    if (k.k === 'guerre') { var w = k.w; if (R.wars.indexOf(w) < 0 || p.hp < p.maxHp * (has(p, 'courageux') ? 0.12 : 0.25)) { p.task = null; p.rig.hold(null); return; } p.rig.hold(p.weapon); var f = nearFoe(p, k.atk ? 15 : 30); if (f) { st.combat = true; VS.fight(p, f, dt); return; } if (march(p, w, k.atk, dt, st, 3.6)) { p.task = null; p.rig.hold(null); } }
    else if (k.k === 'ambassade') { if (stepEnvoy(p, k.E, dt, st, spd)) VS.setTask(p, 'return', 'rentre en ville', { x: rand(-5, 5), z: rand(7, 11) }); }
    else if (k.k === 'recoit') { if (stepHost(p, k.E, dt, st, spd)) p.task = null; }
  };
  VS.stepWarMob = function (m, dt) { var w = m.war; if (!w || R.wars.indexOf(w) < 0 || w.ph === 'repos' || H.fallen) { m.mode = 'cite'; m.ct = null; m.foe = null; return; } var f = nearFoe(m, 15); if (f) { m.foe = f; return; } march(m, w, w.at === M, dt, {}, m.D.spd * 0.8); };
  R.hot2 = function () { return R.hot || S.units.some(function (u) { return u.aid; }); };

  // ---------- la vie d'un royaume ----------
  function chore(u) {
    var c = u.clan, s = open(c), r = Math.random(), h = !u.isMob; u.bk = 0; if (c.kind === 'h' && u.hungry) r = 0.8;
    if (s && c.stock > 1 && r < 0.62) { var a = rand(0, TAU), k = s.box ? Math.max(s.box[0], s.box[1]) / 2 + 1.3 : 2.4, q = { x: s.x + Math.sin(a) * k, z: s.z + Math.cos(a) * k }; W.pushOut(q, 0.7); return { k: 'bati', s: s, x: q.x, z: q.z, d: rand(12, 20), th: (h ? 'bâtit ' : 'dresse ') + s.n }; }
    if (r < 0.62 || c.stock < 14) { var n = null, bd = 60; W.nodes.forEach(function (o) { if (o.hp <= 0) return; var d = dist(o, c) + rand(0, 14); if (d < bd) { bd = d; n = o; } }); if (n) return { k: 'recolte', n: n, x: n.x, z: n.z, d: 6, th: 'récolte pour ' + c.n }; }
    if (r < 0.76) { var g = rand(0, TAU); return { k: 'garde', x: c.x + Math.sin(g) * 13, z: clamp(c.z + Math.cos(g) * 11, c.kind === 'h' ? 51 : 53, 78), d: rand(5, 9), th: 'monte la garde' }; }
    if (r < 0.86) { var o = c.units.filter(function (x) { return x !== u && !x.order && !x.dead; }); if (o.length) return { k: 'parle', o: pick(o), d: 6, th: 'discute' }; }
    var b = rand(0, TAU); return { k: 'feu', x: c.x + Math.sin(b) * 2.6, z: c.z + Math.cos(b) * 2.6, d: rand(8, 14), th: h ? 'mange près du feu' : 'veille au feu vert' };
  }
  function routine(u, dt, st) {
    var c = u.clan, sp = u.isMob ? u.D.spd * 0.55 : 3 * VS.allure(u), j = u.job2; if (!c.arrived && dist(u, c) > 9) { u.thought = 'suit ' + (u === c.chief ? 'son idée' : c.chief.name); VS.move(u, c.x + rand(-1, 1) + (u.id || 0) % 4 - 1.5, c.z + 4, u.isMob ? u.D.spd * 0.6 : 3.1, dt, 2); return; }
    if (!j || (j.t += dt) > 45) { j = u.job2 = chore(u); j.t = 0; u.thought = j.th; if (!u.isMob) u.rig.hold(null); }
    if (j.k === 'parle') { if (j.o.dead || j.o.gone || j.o.clan !== c) { u.job2 = null; return; } if (VS.move(u, j.o.x, j.o.z, sp, dt, 1.6)) { VS.face(u, j.o.x, j.o.z, dt); st.chat = true; if ((j.d -= dt) <= 0) u.job2 = null; } return; }
    if (j.k === 'recolte' && j.ph) { st.carry = true; if (VS.move(u, c.x - 1.5, c.z + 2.4, sp * 0.95, dt, 1.4)) { c.stock = Math.min(160, c.stock + 9); u.job2 = null; } return; }
    if (!VS.move(u, j.x, j.z, sp, dt, j.k === 'recolte' ? 1.5 : 0.7)) return;
    if (j.k === 'bati') { VS.face(u, j.s.x, j.s.z, dt); st.work = true; if (!u.isMob) u.rig.hold('marteau_c'); if (u.cd <= 0) { u.cd = 0.75; u.rig.attack(u.isMob ? null : 'work', 0.65, 0.32); VS.sfx('build', u); for (var i = 0; i < 2 && c.stock > 0.3 && !j.s.done; i++) { c.stock -= 0.3; lay(c, j.s); } } if (j.s.done || c.stock < 0.4) u.job2 = null; }
    else if (j.k === 'recolte') { var n = j.n; if (n.hp <= 0) { u.job2 = null; return; } VS.face(u, n.x, n.z, dt); st.work = true; if (!u.isMob) u.rig.hold(n.kind === 'wood' ? 'hache_b' : n.kind === 'farm' ? 'faux' : 'pioche'); if (u.cd <= 0) { u.cd = 1; u.rig.attack(u.isMob ? null : 'work', 0.72, 0.36); VS.sfx(n.kind === 'wood' || n.kind === 'farm' ? 'chop' : 'stone', u); n.shake = 0.25; if (++u.bk >= 5) { n.hp--; if (n.hp <= 0) { n.m.visible = false; n.regrow = S.t + 45; } j.ph = 1; j.t = 0; if (!u.isMob) u.rig.hold(null); } } return; }
    else if (j.k === 'garde') { VS.face(u, u.x * 2 - c.x, u.z * 2 - c.z, dt); if (!u.isMob) u.rig.hold(u.weapon); } else if (j.k === 'feu') { VS.face(u, c.x, c.z, dt); st.sit = !u.isMob || u.k !== 'loup' && u.k !== 'leopard'; }
    if ((j.d -= dt) <= 0) u.job2 = null;
  }
  VS.stepUnits = function (dt) {
    for (var i = S.units.length - 1; i >= 0; i--) { var u = S.units[i]; if (u) step(u, dt); }
  };
  function gone(u) { release(u); u.gone = true; u.rig.dispose(); u.bar.dispose(); if (u.tag) VS.scene.remove(u.tag); }
  function step(u, dt) {
    var r = u.rig, st = u.anim = {}, c = u.clan; u.spd = 0; u.cd -= dt; if (u.chat > 0) u.chat -= dt; if (u.pending && !u.dead) { u.pending.t -= dt; if (u.pending.t <= 0) { var f = u.pending.f; u.pending = null; if (!(u.down > 0)) f(); } }
    if (u.dead) { if (r.doll) r.animate(dt, {}); if (S.t - u.deadT > 9) gone(u); return; } if (VS.stepDown(u, dt)) return; if (S.t - (u.hurtT || 0) > 7) u.hp = Math.min(u.maxHp, u.hp + dt * 0.3); if (u.ko && S.t > u.koT) u.ko = false;
    var o = u.order, foe = null;
    if (u.lost) { st.sad = true; if (VS.move(u, -84, 20, (u.D ? u.D.spd : 3) * 0.5, dt, 3)) return gone(u); }
    else if (u.ko) { st.sad = true; st.hurt = 1; u.job2 = null; if (VS.move(u, c.x + (u.id || 1) % 3, c.z - 2.5, 1.7, dt, 1.2)) st.sit = !u.isMob; }
    else {
      u.ft = (u.ft || 0) - dt; if (u.ft <= 0) { u.ft = 0.35; u.tgt = R.hot2() ? nearFoe(u, o && o.k === 'guerre' ? (o.atk ? 15 : 28) : o && o.k === 'renfort' ? 34 : 13) : null; } foe = u.tgt; if (foe && (foe.dead || foe.gone || foe.ko || foe.away)) foe = u.tgt = null;
      if (foe && !(o && o.k === 'ambassade')) { u.job2 = null; if (!o) u.thought = 'défend les siens'; fight(u, foe, dt, st); }
      else if (o && o.k === 'guerre') { if (march(u, o.w, o.atk, dt, st, u.isMob ? u.D.spd * 0.8 : 3.5) || R.wars.indexOf(o.w) < 0) { u.order = null; u.aid = null; } else if (!u.isMob) u.rig.hold(u.weapon); }
      else if (o && o.k === 'renfort') { if (!C.wave) { u.order = null; u.aid = null; } else { if (!u.isMob) u.rig.hold(u.weapon); VS.move(u, o.x, o.z, u.isMob ? u.D.spd * 0.9 : 3.8, dt, 2); } }
      else if (o && o.k === 'ambassade') { if (stepEnvoy(u, o.E, dt, st, u.isMob ? u.D.spd * 0.6 : 3.2)) { u.order = null; if (R.emb === o.E) R.emb = null; } }
      else if (o && o.k === 'recoit') { if (stepHost(u, o.E, dt, st, u.isMob ? u.D.spd * 0.6 : 3)) u.order = null; }
      else routine(u, dt, st);
    }
    W.pushOut(u, u.radius || 0.4); r.root.position.set(u.x, 0, u.z); r.root.rotation.y = u.yaw; if (u.cheerT > 0) { u.cheerT -= dt; if (!u.spd) st.cheer = !u.isMob; } if (!u.isMob && !VS.silent) { VS.temper(r, u.traits); st.hurry = u.hurry && u.spd > 3; } st.speed = u.spd; st.hurt = 1 - u.hp / u.maxHp; if (!u.isMob) VS.stepGear(u, st, dt); r.animate(dt, st);
  }

  // ---------- la politique : lente, têtue, jamais la même ----------
  var tk = 0, dt0 = 0;
  function newborn(c) { var u; if (c.kind === 'h') { u = VS.makePerson(-70, 62 + rand(-3, 3)); u.traits = u.traits; enlist(u, c); VS.news(u.name + ' rejoint ' + c.n); } else { u = VS.spawnMob(pick(['gobelin', 'loup', 'mutant']), c.x + rand(-2, 2), c.z + 3, 0.9 + C.waveN * 0.03, { mode: 'clan' }); u.orgueil = rand(0, 1); u.name = pick(['Hesk', 'Mirg', 'Tola', 'Vrun', 'Ozd', 'Kesh', 'Lurk', 'Yav']); enlist(u, c); VS.puff(u.x, 0.6, u.z, 0x7ad06a, 14, 3, 0.2); } }
  function politics(dt) {
    var L = all(), i;
    // le mécontentement monte, puis déborde
    if (S.t > 260 && !C.wave && !C.alert && !C.raid) {
      var al = C.alive(), loy = al.reduce(function (a, p) { return a + p.loy; }, 0) / Math.max(1, al.length), nh = R.clans.filter(function (c) { return c.kind === 'h'; }).length, nm = R.clans.length - nh;
      if (al.length >= 12 && nh < 2) R.diss.h += dt * Math.max(0.13, 0.26 + (0.75 - loy) * 0.4 + (55 - C.mood) * 0.004) * (nh ? 0.35 : 1) * (al.length > 18 ? 1.4 : 1); if (!H.fallen && H.cits.length >= 5 && nm < 2) R.diss.m += dt * (0.13 + (60 - H.terreur) * 0.003 + (H.tyran ? 0 : 0.3)) * (nm ? 0.35 : 1); R.diss.h = Math.max(0, R.diss.h); R.diss.m = Math.max(0, R.diss.m);
      if (R.diss.h > 65 && !R.murmur) { R.murmur = true; VS.news('des habitants se réunissent sans prévenir ' + (C.mayor ? C.mayor.name : 'personne')); }
      if (R.diss.h > 100 && C.waveT - S.t > 25) { if (R.secede('h')) { R.diss.h = 0; R.murmur = false; } else R.diss.h = 85; } if (R.diss.m > 100) { if (R.secede('m')) R.diss.m = 0; else R.diss.m = 80; }
    }
    R.clans.slice().forEach(function (c) {
      var u = c.units.filter(function (x) { return !x.dead; }); if (!c.arrived && (u.filter(function (x) { return dist(x, c) < 12; }).length >= u.length * 0.6 || S.t - c.t0 > 110)) { c.arrived = true; VS.card(c.kind === 'h' ? 'Un royaume est né' : 'Un clan est né', cap(c.n), c.chief.name + ' plante sa bannière', { x: c.x, z: c.z }, 'violet'); VS.sfx('bell', c); }
      if (!u.length) return submit(c, null); if (c.chief.dead || c.chief.gone || c.chief.clan !== c) { c.chief = u.sort(function (a, b) { return (b.xp || b.maxHp) - (a.xp || a.maxHp); })[0]; VS.news(c.chief.name + ' prend la tête ' + c.d); VS.card('Un nouveau chef', c.chief.name, 'À la tête ' + c.d, c.chief, 'violet'); }
      if (u.length === 1 && c.arrived) return submit(c, null); if (S.t > c.grow && c.arrived && u.length < 7 && c.stock > 18 && !R.wars.some(function (w) { return (w.a === c || w.b === c) && w.ph !== 'repos'; })) { c.grow = S.t + rand(110, 170); c.stock -= 12; newborn(c); }
    });
    R.wars.slice().forEach(stepWar);
    // un allié n'attend pas qu'on l'appelle
    if (C.wave && !C.wave.aid) { C.wave.aid = true; R.clans.forEach(function (c) { var fv = allied(c, V), fm = allied(c, M); if (!fv && !fm) return; var l = c.units.filter(ready).filter(function (u) { return u !== c.chief; }).slice(0, 3); if (!l.length) return; l.forEach(function (u, i) { u.aid = fv ? V : M; u.job2 = null; u.order = { k: 'renfort', x: fv ? 30 + i * 2 : 44, z: fv ? 6 + i * 3 : 8 + i * 3 }; u.thought = fv ? 'accourt pour la ville' : 'marche avec la Horde'; }); VS.news(cap(c.n) + (c.p ? ' envoient' : ' envoie') + ' ' + l.length + ' combattants ' + (fv ? 'défendre la ville' : 'grossir la vague'), fv ? 'good' : 'bad'); VS.card(fv ? 'Ils ont tenu parole' : 'Ils ont choisi l\'autre camp', cap(c.n), l.length + ' combattants ' + (fv ? 'pour la ville' : 'avec la Horde'), l[0], fv ? 'blue' : 'red'); }); }
    // chacun joue son coup quand vient son tour
    if (R.emb && (S.t - R.emb.t0 > 200 || R.emb.who.dead || R.emb.who.gone)) R.emb = null; if (!R.clans.length || C.wave || C.alert) return;
    for (i = 0; i < L.length; i++) {
      var a = L[i]; if (S.t < a.next || !a.core && !a.arrived) continue; a.next = S.t + rand(38, 60); var tp = temper(a), T0 = L.filter(function (b) { return b !== a && !(a.core && b.core) && (b.core || b.arrived); }); if (!T0.length) continue;
      T0.forEach(function (b) { if (atWar(a, b)) return; rel(a, b, (0.45 - tp.war) * 14 + rand(-7, 6) + (allied(a, b) ? 3 : 0) - (b.from === a || a.from === b ? 3 : 0)); if (allied(a, b) && rel(a, b) < 5) { unally(a, b); VS.news(cap(a.n) + (a.p ? ' rompent' : ' rompt') + ' l\'alliance avec ' + b.n, 'bad'); VS.card('Alliance rompue', cap(a.n) + ' et ' + b.n, 'La parole n\'a pas tenu', chief(a), 'red'); } });
      if (R.wars.some(function (w) { return w.a === a || w.b === a; })) continue; var foe = T0.filter(function (b) { return !allied(a, b); }).sort(function (x, y) { return rel(a, x) - rel(a, y); })[0];
      if (foe && R.wars.length < 2 && rel(a, foe) < -32 && Math.random() < 0.12 + tp.war * 0.55 && levy(a).length >= 2) { declare(a, foe, a.from === foe ? 'ils veulent leur indépendance pour de bon' : foe.from === a ? 'le tribut n\'a jamais été payé' : a === M ? 'personne ne quitte la Horde' : pick(['une frontière, une récolte, un mot de trop', 'les gisements du sud', 'un émissaire n\'est jamais revenu'])); break; }
      if (!R.emb && a !== M && Math.random() < 0.8) { var b = T0.filter(function (x) { return !atWar(a, x) && !allied(a, x); }).sort(function (x, y) { return rel(a, y) - rel(a, x) + rand(-40, 40); })[0]; if (b) { embassy(a, b); break; } }
    }
  }
  VS.PAROLES = { envoi: ['Nous ne voulons pas la guerre. Écoutez-nous.', 'Je viens sans arme. Parlons.', 'Mon chef propose une alliance.'] };
  VS.stepRealms = function (dt) { if (!VS.silent) R.stepMarks(dt); tk += dt; if (tk < 0.5) return; dt0 = tk; tk = 0; politics(dt0); };
})();
