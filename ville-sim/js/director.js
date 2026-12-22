// Ville Sim — mise en scène : cinématiques, cartes d'étape animées, histoires entre habitants.
(function () {
  'use strict';
  var VS = window.VS, W = VS.W, S = VS.S, C = VS.city, T = THREE, TAU = Math.PI * 2, rand = VS.rand, pick = VS.pick, clamp = VS.clamp, lerp = VS.lerp, dist = VS.dist;
  var $ = function (id) { return document.getElementById(id); }, esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };

  // ---------- cinématiques ----------
  var cine = VS.cine = { on: false, slow: 1, enabled: true, cool: 0 }, now = null, hidden = [], eye = new T.Vector3(), look = new T.Vector3();
  function ease(u) { return u * u * (3 - 2 * u); }
  // choisit l'angle le plus dégagé autour d'un point
  function clearAngle(x, z, r, y, pref) {
    var best = pref, bs = 1e9; for (var i = 0; i < 12; i++) { var a = pref + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * TAU / 12, s = i * 0.35; for (var k = 0.3; k <= 1.05; k += 0.12) { var px = x + Math.sin(a) * r * k, pz = z + Math.cos(a) * r * k, py = 1 + (y - 1) * k; W.obstacles.forEach(function (o) { if (px > o.x0 - 0.6 && px < o.x1 + 0.6 && pz > o.z0 - 0.6 && pz < o.z1 + 0.6 && py < 6.5) s += 3; }); } if (s < bs) { bs = s; best = a; } } return best;
  }
  // plan orbital : {t: cible, r, y, a, da, r2, y2, ly, d, fov}
  function orbit(o) { return { d: o.d, slow: o.slow, on: o.on, f: function (u) { var t = o.t, e = o.lin ? u : ease(u), a = o.a + (o.da || 0) * e, r = lerp(o.r, o.r2 == null ? o.r : o.r2, e), y = lerp(o.y, o.y2 == null ? o.y : o.y2, e); eye.set(t.x + Math.sin(a) * r, y, t.z + Math.cos(a) * r); look.set(t.x, (o.ly == null ? 1.2 : o.ly) + (t.flying ? t.alt || 0 : 0), t.z); return o.fov || 38; } }; }
  VS.orbit = orbit; VS.clearAngle = clearAngle;
  cine.play = function (o) {
    if (VS.silent || !cine.enabled || cine.on || !VS.speed || (VS.speed > 3 && !o.force) || (cine.cool > 0 && !o.force)) return false;
    now = o; o.i = 0; o.t = 0; cine.on = true; cine.slow = o.shots[0].slow || o.slow || 1; if (o.shots[0].on) o.shots[0].on();
    document.body.classList.add('cine'); hidden = VS.scene.children.filter(function (o) { return o.isSprite && o.visible; }); hidden.forEach(function (o) { o.visible = false; }); $('ctitle').innerHTML = o.title ? '<span>' + esc(o.kick || '') + '</span><b>' + esc(o.title) + '</b><i></i><small>' + esc(o.sub || '') + '</small>' : ''; $('ctitle').className = o.title ? 'on' : ''; if (o.sfx) VS.sfx(o.sfx); return true;
  };
  cine.stop = function () { if (!now) return; var o = now; now = null; cine.on = false; hidden.forEach(function (q) { q.visible = true; }); hidden = []; cine.slow = 1; cine.cool = 14; document.body.classList.remove('cine'); $('ctitle').className = ''; $('csub').textContent = ''; VS.camera.fov = 42; VS.camera.updateProjectionMatrix(); if (o.end) o.end(); };
  cine.talking = function () { return !!(now && now.talk); };
  cine.step = function (real) {
    cine.cool -= real; if (!now) return false; var s = now.shots[now.i]; now.t += real;
    if (now.t >= s.d) { now.i++; now.t = 0; s = now.shots[now.i]; if (!s) { cine.stop(); return false; } cine.slow = s.slow || now.slow || 1; if (s.on) s.on(); }
    var fov = s.f(clamp(now.t / s.d, 0, 1)), cam = VS.camera, q = { x: eye.x, z: eye.z }; if (eye.y < 5) { W.pushOut(q, 0.7); eye.x = q.x; eye.z = q.z; }
    var sh = cine.shake || 0; cine.shake = Math.max(0, sh - real * 0.8); cam.position.set(eye.x + rand(-sh, sh) * 0.25, Math.max(0.35, eye.y + rand(-sh, sh) * 0.25), eye.z); if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.lookAt(look); cine.look = look; return true;
  };

  // ---------- cartes d'étape ----------
  var queue = [], shown = 0;
  function card(kick, title, sub, at, tone) { if (VS.silent) return; if (VS.onCard) VS.onCard(kick, at, tone); if (queue.length > 3) queue.splice(1, 1); queue.push({ k: kick, t: title, s: sub || '', at: at, c: tone || 'gold' }); }
  VS.card = card;
  VS.stepCards = function (real) {
    if (cine.on) return; shown -= real; if (shown > 0) return; var el = $('stage'); if (el.className) { el.className = ''; shown = 0.35; return; } var q = queue.shift(); if (!q) return;
    el.innerHTML = '<span>' + esc(q.k) + '</span><b>' + esc(q.t) + '</b><i></i>' + (q.s ? '<small>' + esc(q.s) + '</small>' : '') + (q.at && !(VS.regie && VS.regie.active()) ? '<button>Voir</button>' : ''); el.className = 'on ' + q.c; shown = 4.4; VS.sfx('page');
    if (el.querySelector('button')) el.querySelector('button').onclick = function () { if (q.at.traits && !q.at.dead && !q.at.gone) VS.select(q.at); else { VS.select(null); VS.view.x = q.at.x; VS.view.z = q.at.z; VS.view.dist = Math.min(VS.view.dist, 26); } };
  };
  function cheer(at, r, t) { S.people.forEach(function (p) { if (!p.dead && !p.away && dist(p, at) < r) p.cheerT = t + rand(-0.4, 0.4); }); }
  function rise(text, x, y, z) { if (VS.silent) return; var s = VS.textSprite(text, 'rgba(24,20,18,0.85)', 5.5); s.position.set(x, y, z); VS.effect(s, 3.6, function (f, dt) { var u = 1 - f.life / f.max; s.position.y = y + ease(Math.min(1, u * 1.6)) * 2.2; s.material.opacity = Math.min(1, u * 8, (1 - u) * 4); }); }

  var KIND = {
    loup: 'Il chasse en meute et vise les blessés', gobelin: 'Petit, rapide, toujours une lame à la main', leopard: 'Il bondit avant qu\'on ne l\'entende', mutant: 'Un bras capable de renverser trois personnes', chauvesouris: 'Elle fond du ciel, les serres en avant', troll: 'Rien ne l\'arrête, sauf le nombre', demon: 'Il apporte le feu avec lui', cyclope: 'Un seul œil, une seule envie : écraser la ville', cosmique: 'Il vient d\'au-delà du ciel et ne marche pas'
  }, met = {}, bossSeen = 0;
  var RANKS = [[0, 'Campement'], [11, 'Hameau'], [20, 'Village'], [33, 'Bourg'], [48, 'Ville'], [66, 'Cité'], [88, 'Métropole'], [112, 'Capitale'], [140, 'Cité éternelle']], PERK = ['', '', 'grenier et scierie autorisés', 'remparts, place pavée, maisons bourgeoises', 'tours de pierre, théâtre, banque', 'observatoire, bassin, quartiers rebâtis', 'quatre chantiers à la fois', 'la Grande Flèche peut s\'élever', 'plus rien ne l\'effacera']; 
  C.rankName = function () { return RANKS[C.rank][1]; };
  function score() { var b = 0; for (var k in C.built) if (C.built[k] === true) b += 2; return C.alive().length + C.houses.filter(function (h) { return h.lvl; }).length + b + C.district.filter(function (d) { return d.done; }).length * 1.5 + C.towers.filter(function (t) { return t.done; }).length + (C.monument === true ? 3 : 0) + C.houses.filter(function (h) { return h.lvl === 2; }).length * 1.5 + C.towers.filter(function (t) { return t.done && t.lvl === 2; }).length + C.walls.filter(function (w) { return w.done; }).length + C.district.filter(function (d) { return d.done && d.st.cost > 100; }).length + (C.built.merveille === true ? 20 : 0); }
  C.score = score; C.nextRank = function () { return RANKS[C.rank + 1]; };
  function face(m) { return m.yaw; }

  // entrée en scène d'un monstre : pieds, gueule, puis la ville au loin
  function entrance(m, kick, title, sub, big) {
    var h = m.flying ? 2 : m.height, a = face(m), s = Math.max(1, h * 0.55); m.yaw = a;
    if (big) S.mobs.forEach(function (o) { if (o !== m && !o.dead && dist(o, m) < 11) { o.x += (m.x > 0 ? 1 : -1) * rand(8, 13); o.z += o.z > m.z ? 4 : -4; } });
    var shots = big ? [orbit({ t: m, d: 1.5, a: a + 0.5, da: -0.2, r: s * 3.9, r2: s * 3.4, y: 0.5, y2: 1, ly: h * 0.42, fov: 42 }), orbit({ t: m, d: 2.4, a: a + 0.15, da: -0.3, r: s * 3.4, r2: s * 2.7, y: h * 0.55, y2: h * 0.75, ly: h * 0.72, fov: 38, on: function () { cine.shake = 0.7; VS.puff(m.x, 0.3, m.z, 0x8a7458, 22, 5, 0.3); } }), orbit({ t: { x: m.x - 9, z: m.z }, d: 1.9, a: a + Math.PI - 0.25, da: 0.15, r: 9 + s * 4, r2: 11 + s * 5, y: h * 0.9, y2: h * 1.7, ly: 2, fov: 46 })]
      : [orbit({ t: m, d: 2.9, a: a + 0.55, da: -0.6, r: s * 4, r2: s * 3.1, y: h * 0.5, y2: h * 0.8, ly: h * 0.55 , fov: 38 })];
    var ok = cine.play({ shots: shots, kick: kick, title: title, sub: sub, force: big && VS.speed <= 3, sfx: 'drum' }); if (ok || big) { m.roar = big ? 3.6 : 2.2; m.roared = false; } return ok;
  }

  VS.stage = function (k, a, b) {
    if (VS.silent) return; var t;
    if (k === 'bati') {
      var y = 5; VS.ring(a.x, a.z, Math.max(a.w, a.d), 0xffd98a); VS.ring(a.x, a.z, Math.max(a.w, a.d) * 1.5, 0xfff0c8); VS.puff(a.x, 0.6, a.z, 0xc8b490, 26, 5, 0.24); rise(cap(a.name) + ' : terminé', a.x, y, a.z); cheer(a, 11, 3.2); VS.sfx('bell', a);
      var first = !C.firstShown || ['le monument', 'mairie', 'théâtre', 'observatoire', 'temple du regard', 'la grande flèche'].indexOf(a.name) >= 0; C.firstShown = C.firstShown || C.firstBuilding; card('Chantier terminé', cap(a.name), C.sites.length + ' chantier(s) en cours', a);
      if (first && C.firstBuilding) { var tall = a.plan.reduce(function (m, b) { return Math.max(m, b.p[1]); }, 4), rr = 9 + tall; t = clearAngle(a.x, a.z, rr, 7, 0.4); cine.play({ shots: [orbit({ t: a, d: 4.8, a: t - 0.35, da: 0.8, r: rr, r2: rr * 1.35, y: 3, y2: 4 + tall * 0.7, ly: tall * 0.42, fov: 44 })], kick: 'Une étape de franchie', title: cap(a.name), sub: 'Bâti par les habitants, pierre après pierre' }); }
    } else if (k === 'rang') { VS.ring(a.x, a.z, 2.2, 0xffd98a); a.cheerT = 2.2; if (VS.rank(a) >= 2) card('Montée en grade', a.name, VS.rankName(a), a); else rise(VS.rankName(a), a.x, 2.6, a.z); }
    else if (k === 'pouvoir') {
      t = clearAngle(a.x, a.z, 5, 3, a.yaw); if (!cine.play({ shots: [orbit({ t: a, d: 3.8, a: t - 0.7, da: 1.5, r: 3.6, r2: 5, y: 0.9, y2: 2.6, ly: 1.3, slow: 0.7, on: function () { a.rig.attack('cast', 1.6, 0.8); VS.ring(a.x, a.z, 5, VS.POWERS[a.power].color || 0xb07ae8); VS.puff(a.x, 1.4, a.z, VS.POWERS[a.power].color || 0xb07ae8, 40, 5, 0.2); } })], kick: 'La forge a parlé', title: a.name, sub: 'Pouvoir : ' + VS.POWERS[a.power].n })) card('Pouvoir unique', a.name, VS.POWERS[a.power].n, a, 'violet');
    } else if (k === 'forme') { if (!a.formShown) { a.formShown = true; cine.play({ shots: [orbit({ t: a, d: 2.2, a: clearAngle(a.x, a.z, 5, 3, a.yaw + 0.3), da: 0.5, r: 5, r2: 4, y: 0.8, y2: 1.8, ly: 1.3, slow: 0.45 })], kick: 'Métamorphose', title: a.name, sub: VS.POWERS[a.power].n }); } }
    else if (k === 'sombre') { t = clearAngle(a.x, a.z, 6, 3, a.yaw + 0.3); cine.play({ force: VS.speed <= 3, shots: [orbit({ t: a, d: 3.2, a: t, da: 0.5, r: 6, r2: 4, y: 0.8, y2: 2.2, ly: 1.6, slow: 0.5, on: function () { cine.shake = 0.6; } })], kick: 'Le chagrin l\'emporte', title: a.name, sub: 'devient un monstre' }) || card('Le chagrin l\'emporte', a.name, 'devient un monstre', a, 'red'); }
    else if (k === 'maire') { card('Élection', a.name, 'prend la tête de la ville', a); cheer(a, 30, 4); t = clearAngle(a.x, a.z, 5, 2.4, a.yaw); cine.play({ shots: [orbit({ t: a, d: 3.4, a: t - 0.3, da: 0.6, r: 5.5, r2: 4, y: 1.6, y2: 2, ly: 1.5 })], kick: 'Les habitants ont voté', title: a.name, sub: 'Maire de la ville' }); }
    else if (k === 'couple') { VS.puff(a.x, 2, a.z, 0xe89aa8, 10, 1.6, 0.12); card('Un couple se forme', a.name + ' et ' + b.name, 'Deux solitudes de moins', a, 'rose'); }
    else if (k === 'fete') { card('Fête de la ville', 'Tout le monde au feu', 'Le moral remonte', W.FIRE); cine.play({ shots: [orbit({ t: W.FIRE, d: 5, a: 0.2, da: 0.9, r: 15, r2: 11, y: 7, y2: 3.6, ly: 1.4, fov: 44 })], kick: 'Un soir sans peur', title: 'Fête de la ville', sub: '' }); }
    else if (k === 'deuil') { t = { x: b.x, z: b.z }; cine.play({ force: VS.speed <= 3, shots: [orbit({ t: t, d: 5.5, a: 0.5, da: -0.45, r: 9, r2: 6, y: 4.5, y2: 2.2, ly: 1 })], kick: 'Ils ne seront pas oubliés', title: a.map(function (p) { return p.name; }).join(', '), sub: 'Jour ' + C.day() }) || card('Funérailles', a.map(function (p) { return p.name; }).join(', '), '', t, 'grey'); }
    else if (k === 'raid') { card('Expédition', cap(a.name), b.map(function (p) { return p.name; }).join(', '), b[0], 'red'); t = b[0]; cine.play({ shots: [orbit({ t: t, d: 3.4, a: clearAngle(t.x, t.z, 6, 2, t.yaw + 0.4), da: 0.4, r: 6.5, r2: 5, y: 1.1, y2: 1.9, ly: 1.3 })], kick: 'Ils partent', title: cap(a.name), sub: 'Niveau ' + a.lvl }); }
    else if (k === 'camp') { cheer(a, 30, 4); cine.play({ force: VS.speed <= 3, shots: [orbit({ t: a, d: 4.4, a: 0.3, da: 0.8, r: 14, r2: 20, y: 4, y2: 9, ly: 1.4, fov: 42 })], kick: 'Victoire', title: cap(a.name), sub: 'est réduit en cendres', sfx: 'cheer' }) || card('Victoire', cap(a.name), 'est rasé', a); }
    else if (k === 'victoire') { cheer(W.FIRE, 70, 4); card('La ville tient bon', 'Vague ' + a + ' repoussée', C.wave && C.wave.deaths ? 'mais des vies ont été perdues' : 'Butin ramené à l\'entrepôt'); }
    else if (k === 'vague') {
      var fresh = b.mobs.filter(function (m) { return !met[m.k]; }), nem = b.mobs.filter(function (m) { return m.nem; })[0], boss = b.mobs.filter(function (m) { return m.boss; })[0]; b.mobs.forEach(function (m) { met[m.k] = true; });
      card('Vague ' + a, b.mod ? b.mod.n : pick(['Ils arrivent', 'Aux armes', 'La plaine tremble', 'Tenez la ligne']), b.mod ? b.mod.d : b.mobs.length + ' monstres en approche', null, 'red');
      if (boss) { bossSeen++; entrance(boss, 'Boss de la vague ' + a, boss.k === 'cyclope' ? pick(['Le Cyclope', 'Brise-Rempart', 'L\'Œil de fer']) : pick(['L\'Être cosmique', 'Celui d\'au-delà', 'Le Dévoreur d\'étoiles']), KIND[boss.k], true); }
      else if (nem) entrance(nem, 'Il est revenu', nem.nem.name, 'Némésis de niveau ' + nem.nem.lvl, true);
      else if (fresh.length) entrance(fresh[0], 'Première rencontre', fresh[0].D.n, KIND[fresh[0].k], false);
    } else if (k === 'mort') {
      var last = !S.mobs.some(function (m) { return m !== a && !m.dead && m.mode === a.mode; }), big = a.boss || a.nem;
      if (big) { cine.shake = 0.8; t = clearAngle(a.x, a.z, 10, 3, Math.atan2(VS.camera.position.x - a.x, VS.camera.position.z - a.z)); cine.play({ force: VS.speed <= 3, shots: [orbit({ t: a, d: 2.6, a: t, da: 0.4, r: 12, r2: 9.5, y: 2.6, y2: 3.2, ly: 1.9, slow: 0.32 }), orbit(b && !b.dead ? { t: b, d: 2.2, a: clearAngle(b.x, b.z, 4, 2, b.yaw + 0.5), da: 0.5, r: 4.4, r2: 3.6, y: 0.9, y2: 1.6, ly: 1.4, slow: 0.5, on: function () { b.cheerT = 3; } } : { t: a, d: 1.6, a: t + 0.35, da: 0.3, r: 7, r2: 12, y: 1.8, y2: 5, ly: 0.8, slow: 0.5 })], kick: a.nem && b && b.grudge && b.grudge[a.nem.id] ? 'Vengeance' : 'Coup de grâce', title: a.nem ? a.nem.name : a.born ? a.born + ' repose enfin' : (a.k === 'cosmique' ? 'L\'Être cosmique' : 'Le Cyclope') + ' est tombé', sub: b ? 'abattu par ' + b.name : '' }); }
      else if (a.mode === 'wave' && b && b.traits && (last || Math.random() < 0.06)) { t = clearAngle(a.x, a.z, 6, 2, b.yaw + 1.3); var mid = { get x() { return (a.x + b.x) / 2; }, get z() { return (a.z + b.z) / 2; } }; cine.play({ shots: [orbit({ t: mid, d: last ? 2.2 : 1.5, a: t, da: 0.4, r: 6.5, r2: 5.2, y: 1, y2: 1.6, ly: 1.1, slow: 0.2, lin: true })], kick: last ? 'Dernier debout' : '', title: last ? b.name : '', sub: last ? 'met fin à la vague' : '' }); }
    }
  };
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  C.day = function () { return 1 + ((S.t / 300 + 0.12) | 0); };

  // ---------- histoires ----------
  // chaque chapitre : titre, répliques [qui, texte], geste, effet ; les fins varient selon le lien et le hasard
  function like(d) { return function (a, b) { VS.aff(a, b, d); }; }
  var ARCS = [
    { k: 'dette', n: 'La dette', ok: function (a, b) { return a.money > 12; }, ch: [
      { t: 'Un prêt', l: [[1, 'Il me manque de quoi passer l\'hiver.'], [0, 'Prends ça. Tu me rendras quand tu pourras.']], g: 'give', fx: function (a, b) { var m = Math.min(12, a.money * 0.4); a.money -= m; b.money += m; b.debt = m; VS.aff(a, b, 0.15); } },
      { t: 'Le silence', l: [[0, 'Tu m\'évites, depuis la dernière vague.'], [1, 'Je n\'ai rien oublié. Laisse-moi du temps.']], fx: like(-0.1) },
      { t: 'Les comptes', end: function (a, b) { return VS.has(b, 'cupide') || (b.money < (b.debt || 6) && Math.random() < 0.6) ? { l: [[0, 'Alors ?'], [1, 'Je n\'ai plus rien. Voilà la vérité.'], [0, 'Garde tes excuses.']], g: 'slap', r: 'La dette ne sera jamais payée', fx: like(-0.45), bad: true } : { l: [[1, 'Tout y est. Et un peu plus.'], [0, 'Je n\'attendais plus rien. Merci.']], g: 'hug', r: 'La dette est réglée, l\'amitié reste', fx: function () { var m = Math.min(b.money, (b.debt || 6) * 1.2); b.money -= m; a.money += m; VS.aff(a, b, 0.4); } }; } }] },
    { k: 'maitre', n: 'Maître et élève', ok: function (a, b) { return VS.rank(a) >= 1 && a.xp > b.xp + 5; }, ch: [
      { t: 'La leçon', l: [[1, 'Apprends-moi à tenir une lame.'], [0, 'Commence par tenir debout.']], g: 'spar', fx: function (a, b) { VS.xp(b, 3); VS.aff(a, b, 0.12); } },
      { t: 'Encore', l: [[0, 'Tes pieds. Regarde tes pieds.'], [1, 'Ils sont fatigués, mes pieds.'], [0, 'Les monstres aussi. Recommence.']], g: 'spar', fx: function (a, b) { VS.xp(b, 4); VS.aff(a, b, 0.12); } },
      { t: 'Le dernier exercice', l: [[1, 'Cette fois je ne tomberai pas.'], [0, 'Alors montre-moi.']], g: 'fell', r: 'L\'élève a dépassé le maître', fx: function (a, b) { VS.xp(b, 8); VS.xp(a, 3); VS.aff(a, b, 0.35); } }] },
    { k: 'coeur', n: 'Ce qu\'on n\'ose pas dire', ok: function (a, b) { return !a.spouse && !b.spouse && VS.aff(a, b) > 0.1; }, ch: [
      { t: 'Près du feu', l: [[0, 'Tu viens souvent ici, le soir.'], [1, 'C\'est le seul endroit où je n\'ai pas peur.']], g: 'sit', fx: like(0.18) },
      { t: 'Une promenade', l: [[1, 'De loin, la ville a l\'air solide.'], [0, 'Elle l\'est. Regarde qui la tient.']], g: 'walk', fx: like(0.2) },
      { t: 'L\'aveu', end: function (a, b) { return VS.aff(a, b) > 0.3 && !a.spouse && !b.spouse ? { l: [[0, 'Si demain tout s\'effondre, je veux que tu saches.'], [1, 'Je sais. Depuis longtemps.']], g: 'hug', r: 'Ils ne se quittent plus', fx: function () { VS.aff(a, b, 0.4); a.spouse = b; b.spouse = a; C.vibe(4, 'nouveau couple'); }, rose: true } : { l: [[0, 'Je voulais te dire...'], [1, 'Ne dis rien. Restons comme ça.']], r: 'Les mots sont venus trop tard', fx: like(-0.1), bad: true }; } }] },
    { k: 'rival', n: 'Rivalité', ok: function (a, b) { return VS.aff(a, b) < 0.2; }, ch: [
      { t: 'Le mot de trop', l: [[0, 'Toujours derrière quand ça tape, hein.'], [1, 'Répète un peu.']], g: 'shove', fx: like(-0.2) },
      { t: 'Les regards', l: [[1, 'La ville est trop petite pour nous deux.'], [0, 'Alors règle ça. Quand tu veux.']], fx: like(-0.12) },
      { t: 'Le duel', big: true, end: function (a, b) { var w = VS.strength(a) + rand(-3, 3) > VS.strength(b) + rand(-3, 3) ? a : b, l = w === a ? b : a, peace = Math.random() < 0.55; return { l: [[0, 'Pas d\'arme. Juste nous.'], [1, 'Ça me va.']], g: 'duel', w: w, after: peace ? [[w === a ? 0 : 1, 'Debout. C\'est fini.'], [w === a ? 1 : 0, 'Tu frappes fort. Merci.']] : [[w === a ? 0 : 1, 'Reste par terre.']], r: peace ? w.name + ' gagne, et tend la main' : w.name + ' gagne, la haine reste', fx: function () { VS.xp(w, 5); VS.aff(a, b, peace ? 0.7 : -0.3); C.vibe(peace ? 3 : -2, 'duel'); }, bad: !peace }; } }] },
    { k: 'peur', n: 'Apprendre à avoir peur', ok: function (a, b) { return VS.has(b, 'peureux') || VS.has(a, 'courageux'); }, ch: [
      { t: 'Les mains qui tremblent', l: [[1, 'Quand la sirène sonne, je ne sens plus mes jambes.'], [0, 'Moi non plus. J\'avance quand même.']], fx: like(0.15) },
      { t: 'La promesse', l: [[0, 'À la prochaine vague, reste à côté de moi.'], [1, 'Et si je recule ?'], [0, 'Alors je reculerai avec toi.']], g: 'hug', r: 'Le courage se partage', fx: function (a, b) { VS.aff(a, b, 0.4); b.maxHp += 3; var i = b.traits.indexOf('peureux'); if (i >= 0) b.traits[i] = 'courageux'; } }] },
    { k: 'tombe', n: 'Les absents', ok: function () { return C.graves.length > 0; }, at: function () { var i = C.graves.length - 1, G = W.GRAVES; return { x: G.x + (i % 5) * 2, z: G.z - (i / 5 | 0) * 2.6 + 2 }; }, ch: [
      { t: 'Devant la tombe', l: [[0, 'On ne lui a même pas dit au revoir.'], [1, 'On le lui dit maintenant.']], g: 'mourn', fx: like(0.2) },
      { t: 'Ce qui reste', l: [[1, 'Tu souris. C\'est la première fois.'], [0, 'Je me suis rappelé sa voix.']], g: 'hug', r: 'Le chagrin s\'allège', fx: function (a, b) { a.grief = b.grief = 0; a.anger = b.anger = 0; VS.aff(a, b, 0.3); C.vibe(4, 'deuil apaisé'); } }] },
    { k: 'mur', n: 'Un secret sous les pierres', ok: function () { return C.firstBuilding; }, ch: [
      { t: 'La trouvaille', l: [[0, 'J\'ai trouvé une trappe en creusant.'], [1, 'Parle moins fort.']], fx: like(0.1) },
      { t: 'Le partage', end: function (a, b) { return Math.random() < 0.5 ? { l: [[1, 'On pourrait tout garder.'], [0, 'La ville en a plus besoin que nous.']], g: 'give', r: 'Le trésor revient à la ville', fx: function () { C.gold += 35; C.vibe(5, 'trésor partagé'); VS.aff(a, b, 0.2); a.loy = b.loy = 1; } } : { l: [[0, 'Le coffre est vide. Où est l\'argent ?'], [1, 'Quel argent ?']], g: 'slap', r: 'Le coffre était déjà vide', fx: function () { b.money += 25; VS.aff(a, b, -0.5); }, bad: true }; } }] },
    { k: 'etoile', n: 'Ce qu\'il y avait avant', ok: function () { return true; }, ch: [
      { t: 'Les souvenirs', l: [[1, 'Tu venais d\'où, avant ?'], [0, 'D\'une ville qui faisait du bruit la nuit.']], g: 'sit', fx: like(0.15) },
      { t: 'La liste', l: [[0, 'J\'écris les noms de ceux que j\'ai connus.'], [1, 'Mets le mien. En dernier.']], g: 'sit', r: 'Un pacte est scellé', fx: function (a, b) { VS.aff(a, b, 0.35); if (!a.bff && !b.bff) { a.bff = b; b.bff = a; } } }] }
  ];
  C.stories = []; C.tales = []; var talT = 34, scene = null;
  function free(p) { return p && !p.dead && !p.away && !p.gone && !p.monster && !(p.down > 0) && (!p.task || ['defend', 'raid', 'funeral', 'rampage', 'flee', 'extinguish', 'scene', 'traque', 'fuite', 'mutation', 'indice', 'interroge'].indexOf(p.task.k) < 0); }
  VS.stepStories = function (dt) {
    if (scene) stepShow(dt);
    talT -= dt; if (talT > 0 || C.wave || C.alert || C.hunt || C.raid || scene || C.waveT - S.t < 24) return; talT = 6;
    C.stories = C.stories.filter(function (s) { return !s.a.gone && !s.b.gone && !s.a.dead && !s.b.dead; });
    var due = C.stories.filter(function (s) { return S.t >= s.next && free(s.a) && free(s.b); })[0];
    if (!due && C.stories.length < 3) {
      var al = C.alive().filter(free); if (al.length < 2) return; var busy = {}; C.stories.forEach(function (s) { busy[s.a.id] = busy[s.b.id] = 1; busy[s.arc.k] = 1; });
      for (var i = 0; i < 14 && !due; i++) { var a = pick(al), b = pick(al), A = pick(ARCS); if (a === b || busy[a.id] || busy[b.id] || busy[A.k] || (C.lastArcs || []).indexOf(A.k) >= 0 || !A.ok(a, b)) continue; due = { a: a, b: b, arc: A, i: 0, next: 0 }; C.stories.push(due); C.lastArcs = [A.k].concat(C.lastArcs || []).slice(0, 4); }
    }
    if (due) open(due);
  };
  function open(s) {
    var c = s.arc.ch[s.i], v = c.end ? c.end(s.a, s.b) : c, at = s.arc.at ? s.arc.at() : c.g === 'sit' || v.g === 'sit' ? { x: W.FIRE.x + rand(-2, 2), z: W.FIRE.z + 5.6 } : { x: (s.a.x + s.b.x) / 2, z: (s.a.z + s.b.z) / 2 };
    if (!s.arc.at && v.g !== 'sit') { at.x = clamp(at.x, -22, 22); at.z = clamp(at.z, 5.5, 9.5); W.pushOut(at, 1.6); }
    scene = { s: s, c: c, v: v, l: v.l.slice(), i: -1, t: 0, tm: 0, at: at, here: {}, g: v.g || 'talk', last: s.i === s.arc.ch.length - 1 };
    [s.a, s.b].forEach(function (p, i) { if (p.carry) { VS.scene.remove(p.carry); p.carry = null; } p.rig.hold(null); VS.setTask(p, 'scene', s.arc.n.toLowerCase(), { sc: scene, i: i, x: at.x + (i ? 0.75 : -0.75), z: at.z }); });
  }
  VS.stepScene = function (p, Tk, dt, st, spd) { // déplacement et jeu de chaque participant
    var sc = Tk.sc; if (sc !== scene) { p.task = null; return; }
    if (!sc.here[Tk.i]) { if (VS.move(p, Tk.x, Tk.z, spd, dt, 0.35)) sc.here[Tk.i] = true; return; }
    var o = Tk.i ? sc.s.a : sc.s.b; if (sc.g === 'walk' && sc.i >= 0) { VS.move(p, Tk.x + sc.t2 * 0.9, Tk.z, 1.1, dt, 0.1); return; }
    if (sc.g === 'sit' || sc.g === 'mourn') { VS.face(p, sc.g === 'sit' ? W.FIRE.x : p.x, sc.g === 'sit' ? W.FIRE.z : p.z - 3, dt); if (sc.g === 'sit') st.sit = true; else st.sad = true; } else VS.face(p, o.x, o.z, dt);
    if (sc.who === Tk.i) st.chat = true; if (sc.g === 'spar' || sc.g === 'duel' || sc.g === 'fell') st.combat = sc.fight > 0;
  };
  function gesture(sc) { // le geste qui conclut les répliques ; renvoie sa durée
    var a = sc.s.a, b = sc.s.b, g = sc.g, w = sc.v.w, l = w === a ? b : a;
    if (g === 'give') { a.rig.attack('cast', 0.9, 0.4); VS.sfx('coin', a); return 1.2; }
    if (g === 'hug') { a.rig.attack('hug', 1.9, 0.6); b.rig.attack('hug', 1.9, 0.6); VS.puff(sc.at.x, 2.1, sc.at.z, 0xe8b0a0, 6, 1.2, 0.1); return 2; }
    if (g === 'slap' || g === 'shove') { a.rig.attack('cross', 0.8, 0.3); sc.pend = { t: 0.3, f: function () { VS.sfx('hit', b); b.rig.react(b.x - a.x, b.z - a.z, 1.4); if (g === 'shove') VS.knock(b, (b.x - a.x) * 3, 2, (b.z - a.z) * 3, 0.9); } }; return 1.6; }
    if (g === 'spar') { sc.fight = 3.6; return 3.6; } if (g === 'fell') { sc.fight = 3; sc.loser = a; return 4; } if (g === 'duel') { sc.fight = 5; sc.loser = l; return 6.2; } return 0.4;
  }
  function stepShow(dt) {
    var sc = scene, s = sc.s, a = s.a, b = s.b; sc.tm += dt;
    if (!a.task || a.task.sc !== sc || !b.task || b.task.sc !== sc || sc.tm > 60) { s.next = S.t + 20; end(); return; } // interrompu : le chapitre se rejouera
    if (!sc.here[0] || !sc.here[1]) return;
    if (sc.i < 0) { sc.i = 0; sc.t2 = 0; sc.t = 0; line(sc); intro(sc); }
    sc.t += dt; sc.t2 += dt; if (sc.pend && (sc.pend.t -= dt) <= 0) { var f = sc.pend.f; sc.pend = null; f(); }
    if (sc.fight > 0) { sc.fight -= dt; sc.sw = (sc.sw || 0) - dt; if (sc.sw <= 0 && !(a.down > 0) && !(b.down > 0)) { sc.sw = 0.75; sc.tn = !sc.tn; var p = sc.tn ? a : b, q = sc.tn ? b : a, fin = sc.fight < 0.9 && sc.loser; if (fin) { q = sc.loser; p = q === a ? b : a; sc.fight = 0; } p.rig.attack(fin ? 'kick' : pick(['jab', 'cross', 'kick']), 0.7, 0.3); sc.pend = { t: 0.3, f: function () { VS.sfx('hit', q); q.rig.react(q.x - p.x, q.z - p.z, 1.1); VS.puff(q.x, 1.3, q.z, 0xc8b490, 3, 1.6, 0.08); if (fin) VS.knock(q, (q.x - p.x) * 3.4, 3, (q.z - p.z) * 3.4, 1.4); } }; } }
    if (sc.t < sc.d) return; sc.t = 0; sc.i++;
    if (sc.i < sc.l.length) line(sc);
    else if (!sc.done) { sc.done = true; sc.who = -1; sc.say = ''; sc.d = gesture(sc); if (sc.v.after) sc.l = sc.l.concat([null], sc.v.after); }
    else finish(sc);
  }
  function line(sc) { var q = sc.l[sc.i]; if (!q) { sc.d = 0.1; sc.who = -1; sc.say = ''; return; } sc.who = q[0]; sc.say = q[1]; sc.d = Math.max(1.5 + q[1].length * 0.042, (VS.voice(q[0] ? sc.s.b : sc.s.a, q[1], cine.on) + 0.5) * (VS.speed || 1)); }
  function intro(sc) {
    var s = sc.s, mid = { x: sc.at.x, z: sc.at.z }, tot = sc.l.reduce(function (n, q) { return n + 1.5 + q[1].length * 0.042; }, 0);
    card(s.arc.n, 'Chapitre ' + (s.i + 1) + ' : ' + sc.c.t, s.a.name + ' et ' + s.b.name, s.a, sc.v.bad ? 'red' : 'blue');
    if (sc.last || sc.c.big) { var an = clearAngle(mid.x, mid.z, 5, 2, sc.g === 'sit' ? Math.PI : 0.2), end = sc.g === 'duel' || sc.g === 'fell' ? 5.4 : 2.2; cine.play({ kick: s.arc.n, title: sc.c.t, sub: s.a.name + ' et ' + s.b.name, talk: true, shots: [orbit({ t: mid, d: 2.4, a: an - 0.35, da: 0.25, r: 7, r2: 5, y: 2.6, y2: 1.9, ly: 1.2 }), orbit({ t: mid, d: Math.max(1, tot - 2.4), a: an + 0.4, da: -0.5, r: 3.7, r2: 3.3, y: 1.7, ly: 1.4, fov: 34 }), orbit({ t: mid, d: end, a: an, da: 0.6, r: 4.4, r2: 6.5, y: 1.3, y2: 2.4, ly: 1.1 })] }); }
  }
  function finish(sc) {
    var s = sc.s; sc.v.fx(s.a, s.b); s.i++; s.next = S.t + rand(40, 75);
    if (sc.last) { C.stories.splice(C.stories.indexOf(s), 1); C.tales.unshift(s.arc.n + ', ' + s.a.name + ' et ' + s.b.name + ' : ' + sc.v.r); VS.news(s.a.name + ' et ' + s.b.name + ' : ' + sc.v.r.charAt(0).toLowerCase() + sc.v.r.slice(1), sc.v.bad ? 'bad' : 'good'); card(s.arc.n, 'Fin', sc.v.r, s.a, sc.v.bad ? 'red' : sc.v.rose ? 'rose' : 'gold'); }
    else VS.news('histoire, ' + s.arc.n.toLowerCase() + ' : ' + s.a.name + ' et ' + s.b.name);
    [s.a, s.b].forEach(function (p) { p.social = 0; }); end(); talT = 14;
  }
  function end() { if (scene) [scene.s.a, scene.s.b].forEach(function (p) { if (p.task && p.task.sc === scene) p.task = null; }); scene = null; }

  // ---------- paroles au-dessus des têtes ----------
  var CHAT = { bien: ['Le pain est encore chaud.', 'On a bien travaillé.', 'Tu dors mieux, toi ?', 'Ce toit tiendra l\'hiver.', 'On dirait presque une vraie ville.'], mal: ['On ne tiendra pas longtemps.', 'J\'ai entendu quelque chose, cette nuit.', 'Il faudrait partir.', 'Compte les absents.'], faim: ['Il ne reste presque rien.', 'Garde ta part, va.'], pluie: ['Au moins, les champs boivent.', 'Mes bottes prennent l\'eau.'], neige: ['Le puits est gelé.', 'Rentre du bois.'], orage: ['Éloigne-toi des arbres.'], canicule: ['Pas un souffle d\'air.'], brouillard: ['Je ne vois pas la tour.'] };
  var talk = null; VS.say = function (p, txt, t) { if (VS.silent) return 0; var d = VS.voice(p, txt, cine.on); talk = { p: p, txt: txt, t: Math.max(t || 3.5, (d + 0.4) * (VS.speed || 1)) }; return d; };
  VS.speech = function (dt) { // renvoie {p, txt} à afficher
    if (scene && scene.say && scene.who >= 0) return { p: scene.who ? scene.s.b : scene.s.a, txt: scene.say };
    if (talk) { talk.t -= dt; if (talk.t > 0 && !talk.p.dead && !talk.p.gone) return talk; talk = null; }
    if (Math.random() < dt * 0.25) { var sp = S.people.filter(function (p) { return p.task && p.task.k === 'talk' && !p.spd && !p.dead; }); if (sp.length) { var pool = (CHAT[VS.weather.key] || []).concat(C.food < 6 ? CHAT.faim : [], C.mood > 48 ? CHAT.bien : CHAT.mal); VS.say(pick(sp), pick(pool), 3); return talk; } } return null;
  };
  var hug = { k: [{ o: [0, 0, 0.05], chest: [0.05, 0, 0], armUL: [-0.9, 0, 0.6], armUR: [-0.9, 0, -0.6], armLL: [-0.4, 0, 0], armLR: [-0.4, 0, 0] }, { o: [0, 0, 0.3], hips: [0.05, 0, 0], chest: [0.15, 0, 0], head: [0.1, 0.3, 0.25], armUL: [-1.35, 0, -0.35], armUR: [-1.15, 0, 0.35], armLL: [-1, 0, 0], armLR: [-1, 0, 0] }, { o: [0, 0, 0.32], hips: [0.05, 0, 0], chest: [0.18, 0, 0.05], head: [0.15, 0.35, 0.3], armUL: [-1.35, 0, -0.4], armUR: [-1.15, 0, 0.4], armLL: [-1.1, 0, 0], armLR: [-1.1, 0, 0] }] }; VS.MOVES.hug = hug;

  // ---------- progression de la ville ----------
  var rk = 0; VS.stepRank = function (dt) {
    if ((rk -= dt) > 0) return; rk = 2; var n = RANKS[C.rank + 1]; if (!n || C.wave || scene || cine.on || score() < n[0]) return; C.rank++; C.gold += 10 * C.rank; C.vibe(6, 'la ville grandit'); VS.news('la ville devient : ' + n[1].toLowerCase(), 'good');
    var c = { x: 0, z: 2 }; cine.play({ force: VS.speed <= 3, shots: [orbit({ t: W.FIRE, d: 2.4, a: 0.3, da: 0.3, r: 13, r2: 22, y: 4, y2: 9, ly: 1.5, fov: 44 }), orbit({ t: c, d: 4.6, a: 0.6, da: 0.8, r: 40, r2: 56, y: 15, y2: 30, ly: 1, fov: 44 })], kick: 'La ville grandit', title: n[1], sub: PERK[C.rank] || C.alive().length + ' habitants, jour ' + C.day(), sfx: 'bell' }) || card('La ville grandit', n[1], PERK[C.rank] || C.alive().length + ' habitants', W.FIRE);
  };
})();
