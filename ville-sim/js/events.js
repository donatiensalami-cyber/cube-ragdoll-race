// Ville Sim — imprévus : visiteurs, choix, incendies, fièvres, chutes d'étoiles, vagues à thème.
(function () {
  'use strict';
  var VS = window.VS, W = VS.W, S = VS.S, C = VS.city, T = THREE, rand = VS.rand, pick = VS.pick, clamp = VS.clamp, dist = VS.dist;
  var $ = function (id) { return document.getElementById(id); };

  // ---------- vagues à thème ----------
  var MODS = [
    { k: 'meute', n: 'La Meute', d: 'Loups et léopards, vite et nombreux', from: 2, pool: ['loup', 'loup', 'leopard'], cnt: 1.35, pace: 1.08 },
    { k: 'nuee', n: 'La Nuée', d: 'Le ciel se couvre d\'ailes rouges', from: 4, pool: ['chauvesouris'], cnt: 0.8 },
    { k: 'horde', n: 'La Horde', d: 'Des gobelins, partout', from: 2, pool: ['gobelin'], cnt: 1.8, hp: 0.75 },
    { k: 'colosses', n: 'Les Colosses', d: 'Peu nombreux, presque impossibles à arrêter', from: 5, pool: ['troll', 'mutant'], cnt: 0.6, hp: 1.15 },
    { k: 'enrage', n: 'Les Enragés', d: 'Ils courent plus vite que d\'habitude', from: 3, pace: 1.28, hp: 0.85 },
    { k: 'lune', n: 'Lune de sang', d: 'Ils frappent plus fort, le butin est doublé', from: 4, dmg: 1.2, loot: 45 },
    { k: 'brume', n: 'Sortis de la brume', d: 'On les entend avant de les voir', from: 3, fog: true }];
  function draw(n) { var l = MODS.filter(function (m) { return m.from <= n && m.k !== C.lastMod; }); return l.length && Math.random() < 0.62 ? pick(l) : null; }
  VS.pickWaveMod = function (n) { var m = C.nextMod !== undefined ? C.nextMod : draw(n); C.nextMod = undefined; C.lastMod = m ? m.k : null; if (m && m.fog) VS.setWeather('brouillard', 80); return m; };

  // ---------- visiteurs ----------
  C.guests = [];
  function guest(o) { var g = { x: o.x == null ? -64 : o.x, z: o.z == null ? 9 + rand(-2, 2) : o.z, yaw: 1.5, spd: 0, wait: o.wait || 14, tx: o.tx, tz: o.tz, rig: o.rig, speed: o.speed || 2.6, by: o.by, st: o.st || {}, ox: o.ox == null ? -66 : o.ox, oz: o.oz == null ? 9 : o.oz, body: function () { return o.rig; } }; if (o.name) { g.tag = VS.textSprite(o.name, null, 3.4); VS.scene.add(g.tag); } C.guests.push(g); return g; }
  function human(job, top, tier) { return new VS.Humanoid({ skin: pick([0xe8bd96, 0xc08862, 0x74503a]), hair: pick([0x1c1410, 0x55504c, 0x6a4526]), top: top, pants: 0x3a342c, boots: 0x2e2218, tier: tier, job: job, stubble: true }, VS.makeMorph({})); }
  function stepGuests(dt) {
    for (var i = C.guests.length - 1; i >= 0; i--) { var g = C.guests[i], go = g.leave || C.wave; g.spd = 0; var arr = VS.move(g, go ? g.ox : g.tx, go ? g.oz : g.tz, go && C.wave ? 5 : g.speed, dt, 0.6); W.pushOut(g, 0.35); if (arr && go) { g.rig.dispose(); if (g.tag) VS.scene.remove(g.tag); C.guests.splice(i, 1); continue; } if (arr) { if (g.by && !g.did) { g.did = true; g.by(g); } if (!g.hold) { g.wait -= dt; if (g.wait <= 0) g.leave = true; } }
      g.rig.root.position.set(g.x, 0, g.z); g.rig.root.rotation.y = g.yaw; g.rig.animate(dt, Object.assign({ speed: g.spd }, arr ? g.st : null)); if (g.tag) g.tag.position.set(g.x, 2.7, g.z); }
  }

  // ---------- décisions : c'est le chef qui tranche, selon son tempérament ; celui qui regarde n'a pas voix au chapitre ----------
  var ask = null, GOOD = { 'généreux': 0.3, 'doux': 0.25, 'sociable': 0.15, 'loyal': 0.1, 'cupide': -0.25, 'peureux': -0.2, 'colérique': -0.3, 'solitaire': -0.1 };
  function will(o) { var m = C.mayor, k = 0.55; if (m) m.traits.forEach(function (t) { k += GOOD[t] || 0; }); if (o.hard) k = 1 - k; return !(o.can && !o.can()) && Math.random() < VS.clamp(k, 0.12, 0.92); }
  function choice(o) { // {t, d, can, a:[texte, fn], b:[texte, fn], hard : le premier choix est le plus dur}
    if (VS.silent) { (will(o) ? o.a : o.b)[1](); return; }
    if (ask) decide(); ask = o; o.left = 4.5; VS.news(o.t.toLowerCase().replace(/ \?$/, '') + ' : ' + (C.mayor ? C.mayor.name + ' réfléchit' : 'la ville hésite'));
  }
  VS.choice = choice;
  function decide() { var o = ask, m = C.mayor; if (!o) return; ask = null; var yes = will(o), r = yes ? o.a : o.b; r[1](); if (VS.silent) return; if (m && !m.dead) { m.anim && (m.chat = 3); VS.say(m, pick(yes !== !!o.hard ? VS.CHEFS.oui : VS.CHEFS.non), 3); } VS.card(o.t, r[0], (m ? m.name + ' a tranché' : 'La ville a tranché') + '. ' + o.d, m, yes ? 'gold' : 'grey'); }
  VS.CHEFS = { oui: ['C\'est d\'accord. Laissez faire.', 'J\'ai décidé. On les aide.'], non: ['Non. Pas cette fois.', 'J\'ai décidé. C\'est non.'] };
  VS.stepChoice = function (dt) { if (ask && (ask.left -= dt) <= 0) decide(); };

  // ---------- incendie ----------
  var FLAME = new T.LatheGeometry([[0, -0.5], [0.34, -0.42], [0.5, -0.2], [0.42, 0.05], [0.2, 0.3], [0, 0.62]].map(function (q) { return new T.Vector2(q[0], q[1]); }), 7);
  VS.startFire = function (why) {
    if (C.fire || C.wave || C.houses.length < 2) return null; var h = pick(C.houses.filter(function (h) { return !h.busy && h.st && !h.st.ruin && !h.st.fixing; })); if (!h) return null;
    C.fire = { x: h.x, z: h.z, hp: 16, t: 0, h: h, m: [] }; if (!VS.silent) for (var i = 0; i < 16; i++) { var m = new T.Mesh(FLAME, VS.glowMat(i % 3 ? pick([0xf0641a, 0xff8a24]) : 0xffd070)); m.position.set(h.x + rand(-2.4, 2.4), (h.lvl ? 4 : 2.6) + rand(0, 1), h.z + rand(-1.8, 1.8)); VS.scene.add(m); C.fire.m.push(m); }
    VS.news((why || 'le feu prend dans ') + (h.lvl ? 'une maison' : 'une cabane'), 'bad'); if (!VS.silent) { VS.card('Incendie', h.lvl ? 'Une maison brûle' : 'Une cabane brûle', 'Les habitants courent éteindre les flammes', h, 'red'); VS.sfx('fire'); }
    var n = 0; C.alive().sort(function (a, b) { return dist(a, h) - dist(b, h); }).forEach(function (p) { if (n < 7 && !p.monster && !(p.task && ['raid', 'scene', 'defend'].indexOf(p.task.k) >= 0)) { var a = n++ * 0.9; if (p.carry) { VS.scene.remove(p.carry); p.carry = null; } p.rig.hold(null); VS.setTask(p, 'extinguish', 'éteint l\'incendie', { fire: C.fire, ox: Math.cos(a) * 4.8, oz: Math.sin(a) * 4.4 }); } }); return h;
  };
  function stepFire(dt) {
    var f = C.fire; if (!f) return; f.t += dt; if (VS.weather.F.rain > 0.4) f.hp -= dt * 0.25;
    f.m.forEach(function (m, i) { var k = clamp(f.hp / 12, 0.15, 1) * (0.9 + Math.sin(S.t * (8 + i) + i) * 0.3); var w = i % 3 ? 1 : 0.6; m.scale.set(0.85 * k * w, 2.5 * k * w, 0.85 * k * w); m.rotation.z = Math.sin(S.t * 5 + i * 2) * 0.16; m.rotation.y += dt * 2; }); if (Math.random() < dt * 14) VS.puff(f.x + rand(-2, 2), f.h.lvl ? 5 : 3.4, f.z + rand(-1.5, 1.5), pick([0x3a3634, 0xff8a2a, 0x56504c]), 1, 1.6, 0.24);
    if (f.hp <= 0 || f.t > 42) { var lost = f.hp > 0; f.out = true; f.m.forEach(function (m) { VS.scene.remove(m); }); C.fire = null; if (lost) { if (f.h.st) C.hurtStruct(f.h.st, f.h.st.max * 0.55, 'ravagée par le feu'); C.wood = Math.max(0, C.wood - 14); C.food = Math.max(0, C.food - 8); C.vibe(-7, 'incendie'); VS.news('le feu a tout emporté : bois et vivres perdus', 'bad'); } else { C.vibe(4, 'incendie maîtrisé'); VS.news('l\'incendie est maîtrisé', 'good'); } }
  }

  // ---------- imprévus ----------
  function add(o) { for (var k in o) C[k] = Math.max(0, C[k] + o[k]); }
  var EV = {
    marchand: function () {
      var d = pick([{ d: '5 minerais précieux contre 28 pièces', c: function () { return C.gold >= 28; }, f: { gold: -28, ore: 5 } }, { d: '45 pièces contre 22 vivres', c: function () { return C.food >= 22; }, f: { food: -22, gold: 45 } }, { d: '35 pierres et 20 bois contre 22 pièces', c: function () { return C.gold >= 22; }, f: { gold: -22, stone: 35, wood: 20 } }, { d: '30 vivres contre 16 pièces', c: function () { return C.gold >= 16; }, f: { gold: -16, food: 30 } }]);
      var g = guest({ rig: human('porteur', 0x7a4a6a, 3), name: 'Marchand', tx: 6, tz: 8, wait: 6, by: function (g) { g.hold = true; choice({ t: 'Un marchand à la porte', d: 'Il propose ' + d.d + '.', can: d.c, a: ['Accepter', function () { g.hold = false; if (d.c()) { add(d.f); VS.sfx('coin', g); VS.news('marché conclu avec le marchand', 'good'); W.showStock(C.wood, C.stone); } }], b: ['Refuser', function () { g.hold = false; VS.news('le marchand repart sans rien vendre'); }] }); } }); VS.news('un marchand ambulant approche');
    },
    refugies: function () { if (C.alive().length > 20) return false; var n = VS.irand(2, 3); choice({ t: 'Des réfugiés', d: n + ' personnes épuisées demandent un toit. Les nourrir coûtera 8 vivres.', a: ['Ouvrir les portes', function () { add({ food: -8 }); C.vibe(4, 'réfugiés accueillis'); for (var i = 0; i < n; i++) { var p = C.newcomer(true); p.hp = p.maxHp * 0.6; p.hunger = 0.6; p.loy = 0.9; } VS.news(n + ' réfugiés rejoignent la ville', 'good'); }], b: ['Refuser', function () { C.vibe(-6, 'portes fermées'); VS.news('les réfugiés s\'éloignent dans la plaine', 'bad'); }] }); },
    incendie: function () { return !!VS.startFire(); },
    fievre: function () { var l = C.alive().filter(function () { return Math.random() < 0.4; }); if (l.length < 2) return false; l.forEach(function (p) { p.slow = C.built.hopital === true ? 14 : 34; p.hp = Math.max(4, p.hp * 0.65); p.hurtT = S.t; }); C.vibe(-4, 'fièvre'); VS.news('une fièvre touche ' + l.length + ' habitants' + (C.built.hopital === true ? ', l\'hôpital limite les dégâts' : ''), 'bad'); VS.card('Fièvre', l.length + ' malades', 'Ils marchent au ralenti le temps de guérir', l[0], 'red'); },
    etoile: function () {
      var x = rand(-34, 34), z = pick([-28, 30]) + rand(-4, 4), k = VS.irand(3, 6); if (VS.silent) { C.ore += k; return; }
      var m = new T.Mesh(new T.IcosahedronGeometry(0.8, 1), VS.glowMat(0xffd9a0)), done = false; VS.effect(m, 2.6, function (f) { var u = clamp((1 - f.life / f.max) * 1.35, 0, 1), y = VS.lerp(70, 0.3, u); m.position.set(x + (1 - u) * 60, y, z - (1 - u) * 30); m.scale.setScalar(1.5); m.rotation.x += 0.2; if (!done) VS.puff(m.position.x, y, m.position.z, pick([0xff9a3a, 0xffe0a0]), 2, 1.5, 0.4); if (u >= 1 && !done) { done = true; VS.strikeAt(); VS.cine.shake = 1; VS.sfx('thunder'); VS.sfx('crumble'); VS.ring(x, z, 12, 0xffc070); VS.ring(x, z, 7, 0xb07ae8); VS.puff(x, 0.5, z, 0x9a7a5a, 40, 8, 0.4); VS.puff(x, 0.6, z, 0xb07ae8, 24, 6, 0.2); C.ore += k; S.mobs.forEach(function (o) { if (dist(o, { x: x, z: z }) < 7) VS.hurtMob(o, 14, x, z, 1.4, null); }); S.people.forEach(function (p) { if (!p.dead && dist(p, { x: x, z: z }) < 6) VS.knock(p, (p.x - x), 4, (p.z - z), 1.6); }); VS.news('une étoile s\'écrase près de la ville : ' + k + ' minerais', 'good'); } });
      VS.cine.play({ shots: [VS.orbit({ t: { x: x, z: z }, d: 4, a: 0.5, da: 0.3, r: 27, r2: 22, y: 11, y2: 13, ly: 6, fov: 52 })], kick: 'Le ciel se déchire', title: 'Une étoile tombe', sub: 'Du minerai précieux dans le cratère' }) || VS.card('Le ciel se déchire', 'Une étoile tombe', '', { x: x, z: z }, 'violet');
    },
    troupeau: function () { for (var i = 0; i < 5; i++) guest({ rig: (function () { var r = VS.makeCreature(pick(['biche', 'biche', 'cerf'])); r.setScale(1.05); return r; })(), x: -66 - i * 2.4, z: 48.5 + rand(-1, 1), tx: 66, tz: 48.5 + rand(-1, 1), wait: 0.1, ox: 76, oz: 42, speed: 5.4 }); C.food += 12; VS.news('un troupeau traverse la plaine : la chasse est bonne', 'good'); VS.card('Dans la plaine', 'Un troupeau passe', '12 vivres de plus', { x: 0, z: 40 }); },
    musicien: function () { var g = guest({ rig: human(null, 0x2f6a68, 2), name: 'Musicien', tx: 2, tz: 7, wait: 20, st: { cheer: true }, by: function () { C.vibe(8, 'musique'); VS.sfx('cheer'); VS.card('Ce soir', 'Un musicien s\'arrête au feu', 'On danse, un moment', W.FIRE); C.alive().forEach(function (p, i) { if (!p.monster && (!p.task || ['eat', 'stroll', 'talk'].indexOf(p.task.k) >= 0 || i % 2)) { if (p.carry || (p.task && ['scene', 'raid', 'extinguish'].indexOf(p.task.k) >= 0)) return; p.rig.hold(null); VS.setTask(p, 'party', 'danse', { x: W.FIRE.x + rand(-6, 6), z: W.FIRE.z + rand(3.5, 9), dur: 15 }); } }); } }); VS.news('un air de musique approche'); return !!g; },
    eclaireur: function () { var i = W.CAMPS.map(function (c, i) { return i; }).filter(function (i) { return !C.alive().some(function (p) { return p.knows[i]; }); })[0]; if (i == null) return false; choice({ t: 'Un éclaireur blessé', d: 'Il connaît la route de ' + W.CAMPS[i].name + '. Le soigner coûterait 6 vivres.', can: function () { return C.food >= 6; }, a: ['Le soigner', function () { add({ food: -6 }); var p = pick(C.alive()); p.knows[i] = true; C.vibe(2, 'entraide'); VS.news('l\'éclaireur révèle ' + W.CAMPS[i].name + ' à ' + p.name, 'good'); }], b: ['Le laisser passer', function () { VS.news('l\'éclaireur disparaît dans la nuit'); }] }); },
    tresor: function () { var p = pick(C.alive()), g = VS.irand(18, 40); C.gold += g; p.money += 6; p.cheerT = 3; VS.sfx('coin', p); VS.news(p.name + ' déterre un coffre : ' + g + ' pièces', 'good'); VS.card('Trouvaille', p.name, g + ' pièces dans un coffre enterré', p); },
    tournoi: function () { var l = C.alive().filter(function (p) { return !p.monster && !(p.down > 0); }).sort(function (a, b) { return VS.strength(b) - VS.strength(a); }).slice(0, 4); if (l.length < 4) return false; choice({ t: 'Un tournoi ?', d: l.map(function (p) { return p.name; }).join(', ') + ' veulent se mesurer. Il faut 10 pièces pour la récompense.', can: function () { return C.gold >= 10; }, a: ['Organiser', function () { add({ gold: -10 }); l.forEach(function (p, i) { var q = l[i ^ 1]; if (p.carry) { VS.scene.remove(p.carry); p.carry = null; } p.rig.hold(null); VS.setTask(p, 'brawl', 'combat au tournoi', { who: q, dur: 12 }); VS.xp(p, 4); }); C.vibe(6, 'tournoi'); VS.news('tournoi amical : ' + l[0].name + ' est à battre', 'good'); }], b: ['Pas maintenant', function () { C.vibe(-1, 'tournoi refusé'); }] }); },
    pourriture: function () { if (C.food < 20) return false; var n = Math.round(C.food * 0.28); C.food -= n; VS.news('la moisissure gâte ' + n + ' vivres', 'bad'); VS.card('Mauvaise surprise', n + ' vivres perdus', 'La moisissure a gagné les réserves', W.DEPOT, 'red'); },
    presage: function () { if (C.waveN < 1) return false; var n = C.waveN + 1, m = draw(n) || pick(MODS.filter(function (m) { return m.from <= n; })); if (!m) return false; C.nextMod = m; VS.news('présage pour la vague ' + n + ' : ' + m.n.toLowerCase(), 'bad'); VS.card('Présage', m.n, 'Prochaine vague : ' + m.d.charAt(0).toLowerCase() + m.d.slice(1), null, 'violet'); },
    voleur: function () { var cop = S.people.filter(function (p) { return p.job === 'policier' && !p.dead; })[0], v = Math.round(C.gold * 0.15 + 3); if (C.gold < 20) return false; guest({ rig: human(null, 0x2a2a30, 1), x: 12, z: 9, tx: -10, tz: 24, wait: 0.1, speed: 5, ox: -66, oz: 34 }); if (cop) { VS.news(cop.name + ' surprend un voleur, qui abandonne son sac', 'good'); VS.xp(cop, 3); } else { C.gold -= v; VS.news('un voleur s\'enfuit avec ' + v + ' pièces', 'bad'); VS.card('Au voleur', v + ' pièces envolées', 'Un policier l\'aurait arrêté', W.DEPOT, 'red'); } }
  };
  var NEEDPOP = { fievre: 5, tournoi: 6, voleur: 4, incendie: 3, pourriture: 4 }, t = 48, recent = [];
  VS.fireEvent = function (k) { return EV[k](); };
  VS.stepEvents = function (dt) {
    stepGuests(dt); stepFire(dt); t -= dt; if (t > 0 || C.wave || C.alert || C.hunt || C.raid || ask || VS.cine.on || C.waveT - S.t < 26) return; t = 5; var pop = C.alive().length; if (!pop) return;
    var l = Object.keys(EV).filter(function (k) { return recent.indexOf(k) < 0 && pop >= (NEEDPOP[k] || 1); }), k = pick(l); if (!k) return; if (EV[k]() === false) { recent.push(k); recent = recent.slice(-8); return; } recent.push(k); recent = recent.slice(-7); t = rand(38, 72);
  };
})();
