// Ville Sim — la corruption : curiosité, obsession, fanatisme, enquête, traque, et renaissance en abomination.
(function () {
  'use strict';
  var VS = window.VS, W = VS.W, S = VS.S, C = VS.city, T = THREE, rand = VS.rand, pick = VS.pick, clamp = VS.clamp, dist = VS.dist, has = VS.has, set = VS.setTask;
  C.clues = []; C.miasma = []; C.inq = null; C.hunt = null; C.alert = null; C.solved = 0; C.risen = 0; C.corpse = null; C.seedT = 330;
  var DOUTE = ['Et s\'ils essayaient de nous parler ?', 'Pourquoi reviennent-ils toujours ici ?', 'Il y avait une main humaine, sous la peau.', 'Personne ne demande d\'où ils viennent.', 'Celui-là m\'a regardé avant de mourir.'];
  var PRECHE = ['Ils ne nous attaquent pas. Ils nous appellent.', 'Pose l\'arme. Écoute, juste une fois.', 'Ce que tu nommes monstre a porté un nom.', 'La ville ment. La brume, elle, répond.', 'Bientôt nous n\'aurons plus peur de rien.'];
  var ENQ = ['Où étiez-vous la nuit dernière ?', 'Qui vous a parlé de ces choses ?', 'Ce signe, vous l\'avez déjà vu ?', 'Prenez votre temps. Je note.'], REP = ['On m\'a dit de ne pas en parler.', 'Il parle seul, le soir, près des bois.', 'J\'ai vu quelqu\'un tracer ce signe.'];
  function stage(p) { return p.corr >= 60 ? 3 : p.corr >= 30 ? 2 : p.corr >= 14 ? 1 : 0; }
  function sane() { return C.alive().filter(function (p) { return !p.monster; }); }
  C.corrLevel = function () { var a = C.alive(), m = a.reduce(function (n, p) { return n + p.corr; }, 0) / Math.max(1, a.length), f = a.filter(function (p) { return p.corr >= 60; }).length; return C.alert ? 4 : m > 26 || f > 2 ? 3 : m > 13 || f ? 2 : m > 5 ? 1 : 0; };
  C.corrName = function () { return ['calme', 'des rumeurs', 'inquiétante', 'grave', 'abomination'][C.corrLevel()]; };
  C.inqName = function () { return C.hunt ? 'traque de ' + C.hunt.t.name : C.inq ? 'indices ' + C.inq.ev + ' / ' + C.inq.need : C.clues.length ? 'signes relevés' : C.solved ? C.solved + ' résolue(s)' : 'aucune'; };
  C.corrHint = function (p) { if (p.job === 'enquêteur' && C.inq) return 'Sur une affaire'; var s = stage(p); return s === 3 ? (p.known ? 'Fanatique identifié' : 'Étrangement calme, évite les regards') : s === 2 ? 'Pose trop de questions sur les monstres' : s === 1 ? 'S\'interroge sur les monstres' : ''; };
  function gain(p, n) { p.corr = clamp(p.corr + n * (C.built.merveille === true && n > 0 ? 0.4 : 1) * (C.built.chapelle === true && n > 0 ? 0.65 : 1), 0, p.touched ? 100 : 72); var s = stage(p); if (s !== (p.corrSt || 0)) { var up = s > (p.corrSt || 0); p.corrSt = s; VS.redress(p); if (up && s === 2) C.clueSeen = true; if (up && s === 2) VS.news(p.name + ' pose beaucoup de questions sur les monstres'); if (up && s === 3) VS.news('des chuchotements courent dans la ville', 'bad'); } }
  function free(p) { return !p.dead && !p.away && !p.gone && !p.monster && !(p.down > 0) && !(p.task && ['defend', 'raid', 'scene', 'mutation', 'extinguish', 'funeral', 'flee', 'rampage'].indexOf(p.task.k) >= 0); }
  function clue(p) { if (C.clues.length > 5) return; var c = { x: p.x + rand(-1, 1), z: p.z + rand(-1, 1), by: p }; W.pushOut(c, 0.8); if (!VS.silent) { var g = new T.Group(), m = new T.MeshBasicMaterial({ color: 0x4a1030, transparent: true, opacity: 0.85, depthWrite: false }); var r = new T.Mesh(new T.RingGeometry(0.62, 0.72, 20), m); g.add(r); [0, 1.05, 2.1].forEach(function (a) { var q = new T.Mesh(new T.PlaneGeometry(0.08, 1.7), m); q.rotation.z = a; g.add(q); }); var e = new T.Mesh(new T.CircleGeometry(0.16, 10), new T.MeshBasicMaterial({ color: 0x9adf6a })); e.position.z = 0.01; g.add(e); g.rotation.x = -Math.PI / 2; g.position.set(c.x, 0.06, c.z); VS.scene.add(g); c.m = g; } C.clues.push(c); }
  function wipe(c) { if (c.m) VS.scene.remove(c.m); var i = C.clues.indexOf(c); if (i >= 0) C.clues.splice(i, 1); }

  // ---------- ce que fait un esprit qui vacille ----------
  VS.thinkDoubt = function (p) {
    if (S.t < 240 || C.wave || C.alert || C.alive().length < 6 || p.job === 'enquêteur' && p.corr < 60) return false; var s = stage(p), r = Math.random(), cur = has(p, 'rêveur') ? 0.05 : has(p, 'solitaire') ? 0.035 : p.grief > 0.4 ? 0.05 : 0.006;
    if (s === 3 && r < 0.13) { var l = C.structs.filter(function (q) { return !q.ruin && !q.fixing && Math.abs(q.x) < 60; }), b = l.length && pick(l); if (b) { set(p, 'sabotage', 'rôde autour d\'un bâtiment', { st: b, dur: 4 }); return true; } }
    if (s >= 2 && r < (p.touched ? 0.5 : 0.2)) { var v = sane().filter(function (q) { return q !== p && free(q) && q.corr < 55 && dist(p, q) < 45; }); if (v.length) { set(p, 'preche', 'parle à voix basse', { who: pick(v), dur: 6 }); return true; } }
    if (Math.random() < cur + (s ? 0.05 + p.corr * 0.0012 : 0)) { var o = C.corpse && S.t - C.corpse.t < 200 && Math.abs(C.corpse.x) < 70 ? C.corpse : Math.random() < 0.5 ? { x: rand(66, 70), z: rand(-3, 11) } : { x: W.GRAVES.x + rand(0, 8), z: W.GRAVES.z + 4 }; set(p, 'doute', 's\'interroge sur les monstres', { x: o.x, z: o.z, dur: 6 }); return true; }
    return false;
  };
  VS.thinkInquiry = function (p) {
    var q = C.inq; if (C.hunt) { set(p, 'traque', 'traque ' + C.hunt.t.name, {}); return; }
    var c = C.clues.filter(function (c) { return !c.taken || c.taken === p || c.taken.dead || c.taken.gone; }).sort(function (a, b) { return dist(p, a) - dist(p, b); })[0];
    if (c) { c.taken = p; set(p, 'indice', 'examine un signe', { c: c, x: c.x, z: c.z, dur: 5 }); return; }
    if (q) { var w = sane().filter(function (o) { return o !== p && free(o); }); if (w.length) { set(p, 'interroge', 'interroge un témoin', { who: pick(w), dur: 6 }); return; } }
    var a = pick(C.structs) || W.FIRE; set(p, 'stroll', 'cherche des traces', { x: a.x + rand(-6, 6), z: a.z + 5, dur: 4 });
  };
  VS.stepCorrTask = function (p, Tk, dt, st, spd) {
    if (Tk.tm > 70 && Tk.k !== 'traque' && Tk.k !== 'fuite') { p.task = null; return; } var o, n;
    switch (Tk.k) {
      case 'doute': if (VS.move(p, Tk.x, Tk.z, 2.4, dt, 1.4)) { if (!Tk.on) { Tk.on = true; VS.say(p, pick(DOUTE), 4); } VS.face(p, Tk.x + 3, Tk.z, dt); st.sad = true; if ((Tk.dur -= dt) <= 0) { gain(p, rand(5, 9)); p.task = null; } } break;
      case 'preche': o = Tk.who; if (!o || o.dead || o.gone || o.away) { p.task = null; break; } if (VS.move(p, o.x, o.z, spd, dt, 1.5)) { if (!Tk.on) { Tk.on = true; VS.say(p, pick(PRECHE), 5); } VS.face(p, o.x, o.z, dt); VS.face(o, p.x, p.z, dt); st.chat = true; o.chat = 0.2; if ((Tk.dur -= dt) <= 0) { var k = has(o, 'loyal') || has(o, 'courageux') ? 0.4 : has(o, 'peureux') || has(o, 'rêveur') ? 1.4 : 1; if (S.people.filter(function (q) { return q.corr >= 30; }).length > 2 + S.people.length / 9) k *= 0.25; gain(o, 9 * k); if (!o.corrBy && o !== p.corrBy) o.corrBy = p; if (p.touched || Math.random() < 0.4) clue(p); p.social = 0; p.task = null; } } break;
      case 'sabotage': o = Tk.st; n = VS.structDist(p, o); if (n > 1.1) { VS.move(p, o.x, o.z, 2.6, dt); break; } VS.face(p, o.x, o.z, dt); st.work = true; if (p.cd <= 0) { p.cd = 0.9; p.rig.attack('work', 0.7, 0.35); VS.sfx('chop', p); } if ((Tk.dur -= dt) <= 0) { C.hurtStruct(o, o.max * 0.16, 'sabotage'); C.food = Math.max(0, C.food - 6); C.vibe(-2, 'sabotage'); VS.news('sabotage : ' + o.name + ' a été abîmé pendant la nuit', 'bad'); clue(p); p.task = null; } break;
      case 'indice': if (C.clues.indexOf(Tk.c) < 0) { p.task = null; break; } if (VS.move(p, Tk.x, Tk.z, spd, dt, 1)) { VS.face(p, Tk.x, Tk.z, dt); st.sad = true; if ((Tk.dur -= dt) <= 0) { var by = Tk.c.by; wipe(Tk.c); gain(p, 1.5); if (!by.dead && !by.gone) evidence(p, by, 'un signe tracé au sol'); p.task = null; } } break;
      case 'interroge': o = Tk.who; if (!o || o.dead || o.gone || o.away) { p.task = null; break; } if (VS.move(p, o.x, o.z, spd, dt, 1.5)) { if (!Tk.on) { Tk.on = true; VS.say(p, pick(ENQ), 3); } VS.face(p, o.x, o.z, dt); VS.face(o, p.x, p.z, dt); st.chat = Tk.dur > 3; o.chat = Tk.dur > 3 ? 0 : 0.2; if (Tk.dur > 3 && Tk.dur - dt <= 3) VS.say(o, pick(REP), 3); if ((Tk.dur -= dt) <= 0) { if (C.inq) evidence(p, C.inq.who, o === C.inq.who ? o.name + ' se contredit' : 'le témoignage de ' + o.name); p.task = null; } } break;
      case 'traque': stepHunter(p, dt, st); break;
      case 'fuite': st.hurt = 0.3; if (!C.hunt || C.hunt.t !== p) { p.task = null; break; } if (VS.move(p, Tk.x, Tk.z, 3.3, dt, 2)) { Tk.x = rand(-30, 72); Tk.z = rand(-34, 34); } break;
      case 'mutation': st.sad = true; p.rig.react(rand(-1, 1), rand(-1, 1), 0.25); break;
    }
  };

  // ---------- enquête ----------
  function evidence(p, who, what) {
    if (!C.inq || C.inq.who.dead || C.inq.who.gone) { C.inq = { who: who, ev: 0, need: C.built.enquete === true ? 2 : 3, by: p }; if (!VS.silent) VS.card('Enquête ouverte', p.name + ' suit une piste', 'Quelqu\'un murmure le nom des monstres', p, 'violet'); }
    var q = C.inq; q.ev++; q.by = p; VS.xp(p, 1.5); VS.news('enquête : ' + p.name + ' relève ' + what); if (q.ev < q.need) return;
    var o = q.who, seen = {}; while (o.corrBy && !o.corrBy.dead && !o.corrBy.gone && o.corrBy.corr > 20 && !seen[o.id]) { seen[o.id] = 1; o = o.corrBy; } // on remonte de proche en proche jusqu'à la source
    C.inq = null; C.solved++; o.known = true; VS.xp(p, 5); verdict(p, o);
  }
  function calm(o, by) { o.corr = Math.max(0, o.corr - 48); o.known = false; o.touched = false; C.seedT = S.t + rand(150, 260); gain(o, 0); o.corrBy = null; VS.aff(o, by, 0.3); VS.news(by.name + ' ramène ' + o.name + ' à la raison', 'good'); C.vibe(3, 'un esprit sauvé'); if (!VS.silent) { VS.card('Origine trouvée', o.name, 'Ramené à la raison par ' + by.name, o, 'blue'); VS.say(o, 'J\'ai cru entendre des voix. Merci.', 4); } }
  function verdict(p, o) {
    VS.news('l\'enquête de ' + p.name + ' remonte jusqu\'à ' + o.name, 'bad'); o.corr = Math.min(o.corr, 82); if (o.corr < 60) { calm(o, p); return; }
    if (!VS.silent) { var a = VS.clearAngle(o.x, o.z, 5, 2, o.yaw + 0.4); VS.cine.play({ force: VS.speed <= 3, shots: [VS.orbit({ t: o, d: 3.6, a: a - 0.3, da: 0.6, r: 6, r2: 3.2, y: 2.4, y2: 1.6, ly: 1.45, fov: 36 })], kick: 'L\'origine est trouvée', title: o.name, sub: 'Fanatique, démasqué par ' + p.name, sfx: 'drum' }); }
    VS.choice({ hard: true, t: o.name + ' est l\'origine', d: 'Le mal est avancé. ' + p.name + ' attend une décision. S\'il se corrompt jusqu\'au bout, il renaîtra en monstre.', a: ['L\'abattre', function () { if (!o.dead && !o.gone && !o.monster) hunt(o, p); }], b: ['Le raisonner', function () { if (o.dead || o.gone || o.monster) return; var love = o.spouse || o.bff, k = 0.32 + (love ? 0.2 : 0) + (C.built.chapelle === true ? 0.2 : 0) - (o.corr - 60) * 0.006; if (Math.random() < k) calm(o, love || p); else { gain(o, 14); VS.news(o.name + ' refuse d\'écouter et prend la fuite', 'bad'); VS.say(o, 'Trop tard. Je les entends déjà.', 4); hunt(o, p); } }] });
  }
  function hunt(o, by) { C.hunt = { t: o, by: by, t0: S.t }; o.corr = Math.min(o.corr, 84); if (o.carry) { VS.scene.remove(o.carry); o.carry = null; } VS.news('la traque de ' + o.name + ' commence', 'bad'); if (!VS.silent) VS.card('Traque', o.name, 'Avant qu\'il ne soit trop tard', o, 'red'); muster(); }
  function muster() { var h = C.hunt; if (!h || C.wave || C.alert) return; var o = h.t; if (free(o) && !(o.task && o.task.k === 'fuite')) { o.rig.hold(null); set(o, 'fuite', 'fuit la ville', { x: 72, z: rand(-2, 10) }); }
    var l = C.alive().filter(function (p) { return p !== o && !p.monster && p.corr < 60; }).sort(function (a, b) { function k(p) { return (p === h.by ? 50 : 0) + (p.job === 'enquêteur' ? 20 : p.job === 'policier' ? 15 : 0) + VS.strength(p) - dist(p, o) * 0.1 - (p === o.spouse || p === o.bff ? 99 : 0); } return k(b) - k(a); }).slice(0, C.built.enquete === true ? 4 : 3); l.forEach(function (p) { if (free(p) && !(p.task && p.task.k === 'traque')) { if (p.carry) { VS.scene.remove(p.carry); p.carry = null; } set(p, 'traque', 'traque ' + o.name, {}); } }); }
  function stepHunter(p, dt, st) {
    var h = C.hunt; if (!h || h.t.dead || h.t.gone || h.t.monster) { p.rig.hold(null); p.task = null; return; } var o = h.t, d = dist(p, o); st.combat = true; p.rig.hold('arc'); if (d > 9) { VS.move(p, o.x, o.z, 4.3, dt); return; } VS.face(p, o.x, o.z, dt); if (d < 3) VS.move(p, p.x * 2 - o.x, p.z * 2 - o.z, 2, dt);
    if (p.cd > 0) return; p.cd = 1.7; p.rig.attack('shoot', 0.85, 0.42); p.pending = { t: 0.42, f: function () { if (!C.hunt || o.dead || o.gone || o.monster) return; VS.sfx('bow', p); VS.shoot(p, 1.4, o, 0xe8dcb0, 0.07, 26, function () { if (o.monster) return; if (Math.random() < 0.3) return; VS.strike(o, 1.7 + VS.rank(p) * 0.4, p.x, p.z, 0.45); if (o.hp <= 0) execute(o, p); }); } };
  }
  function execute(o, by) {
    C.hunt = null; C.seedT = S.t + rand(170, 280); o.dead = true; o.hp = 0; VS.endForm(o); VS.knock(o, (o.x - by.x) * 0.5, 3, (o.z - by.z) * 0.5, 99); o.deadT = S.t; C.deadQueue.push(o); if (C.mayor === o) C.mayor = null; if (o.carry) { VS.scene.remove(o.carry); o.carry = null; }
    S.people.forEach(function (q) { if (q === o || q.dead) return; if (q.corrBy === o) { gain(q, -28); q.corrBy = null; } if (q.spouse === o || q.bff === o || VS.aff(q, o) > 0.45) { q.grief += 0.8; q.anger = 1; VS.aff(q, by, -0.5); } }); VS.xp(by, 6); C.vibe(-4, 'exécution de ' + o.name); VS.sfx('bell'); VS.news(by.name + ' abat ' + o.name + ', source de la corruption', 'bad');
    if (!VS.silent) { var a = VS.clearAngle(o.x, o.z, 8, 2.5, by.yaw + 1.4); VS.cine.play({ force: VS.speed <= 3, shots: [VS.orbit({ t: o, d: 2.4, a: a, da: 0.35, r: 10, r2: 8, y: 1.6, y2: 2.4, ly: 1.1, slow: 0.25 }), VS.orbit({ t: by, d: 2.2, a: by.yaw + 0.5, da: -0.3, r: 4, r2: 3.2, y: 1.7, ly: 1.5, slow: 0.6, fov: 34 })], kick: 'Affaire classée', title: o.name, sub: 'abattu par ' + by.name }) || VS.card('Affaire classée', o.name, 'abattu par ' + by.name, by, 'grey'); }
  }

  // ---------- l'explosion ----------
  VS.cloud = function (x, z, r, t) { var q = { x: x, z: z, r: r, t: t, t0: t, m: [] }; if (!VS.silent) for (var i = 0; i < 30; i++) { var m = VS.smokeSprite([0x4a2a62, 0x5f8038, 0x2c1c38][i % 3], 0.4), a = rand(0, 6.28), d = r * rand(0.45, 1); m.userData = { x: Math.cos(a) * d, z: Math.sin(a) * d, y: rand(0.3, 1.6), s: rand(2.4, 4.4) * r / 6, p: rand(0, 6) }; VS.scene.add(m); q.m.push(m); } C.miasma.push(q); return q; };
  function burst(p) {
    if (p.monster || p.dead) return; if (C.hunt && C.hunt.t === p) C.hunt = null; if (C.inq && C.inq.who === p) C.inq = null; p.monster = true; p.mut = 2.3; p.down = 0; if (p.carry) { VS.scene.remove(p.carry); p.carry = null; } VS.endForm(p); p.rig.hold(null); set(p, 'mutation', 'n\'est plus tout à fait humain', {}); C.waveT = Math.max(C.waveT, S.t + 70); if (C.raid) C.cancelRaid('la ville appelle à l\'aide');
    VS.news(p.name + ' se tord de douleur au milieu de la ville', 'bad'); if (VS.silent) return; var at = { x: p.x, z: p.z }, a = VS.clearAngle(p.x, p.z, 12, 4, p.yaw + 0.3); VS.say(p, 'Je les entends. Ils sont en moi.', 2.4);
    VS.cine.play({ force: VS.speed <= 3, sfx: 'drum', talk: true, shots: [VS.orbit({ t: at, d: 2.4, a: a - 0.5, da: 0.5, r: 5.5, r2: 2.8, y: 1, y2: 1.5, ly: 1.3, fov: 36 }), VS.orbit({ t: at, d: 1.6, a: a, da: 0.2, r: 9, r2: 12, y: 1.4, y2: 2.6, ly: 2, slow: 0.35, fov: 46 }), VS.orbit({ t: at, d: 3.2, a: a + 0.2, da: 0.5, r: 10, r2: 8.5, y: 1, y2: 3.4, ly: 2.5, fov: 44 })], kick: 'Corrompu jusqu\'au bout', title: p.name, sub: 'renaît en abomination' });
  }
  function rise(p) {
    var x = p.x, z = p.z, name = p.name, n = Math.max(1, C.waveN); VS.smoke(x, 1.2, z, 0x6f9a40, 14, 2.6, 14); VS.smoke(x, 1.2, z, 0x3c2050, 16, 3, 12); VS.puff(x, 1.4, z, 0x7ab04a, 40, 8, 0.12); VS.puff(x, 1.2, z, 0x7a1f1a, 40, 6, 0.12); VS.ring(x, z, 11, 0x9adf6a); VS.ring(x, z, 7, 0x6a3a8a); VS.sfx('thunder'); VS.sfx('crumble'); VS.sfx('roar'); VS.cine.shake = 1; VS.cloud(x, z, 7, 34);
    S.people.forEach(function (q) { if (q === p || q.dead) return; var d = dist(q, p); if (q.corrBy === p) q.corrBy = null; if (d < 8) { VS.knock(q, (q.x - x) * 1.1, 4.5, (q.z - z) * 1.1, 1.6); gain(q, 8); } if (q.spouse === p || q.bff === p || VS.aff(q, p) > 0.45) q.grief += 0.9; }); C.structs.slice().forEach(function (s) { if (VS.structDist(p, s) < 6) C.hurtStruct(s, 42, 'soufflée par le miasme'); });
    if (C.mayor === p) C.mayor = null; VS.removePerson(p); C.risen++; C.seedT = S.t + rand(260, 380); C.vibe(-9, name + ' perdu'); var pop = C.alive().length, m = VS.spawnMob('abomination', x, z, 1 + (n - 1) * 0.09, { mode: 'miasme', hpK: clamp(pop / 13, 0.45, 1.5) }); m.born = name; m.t0 = S.t; m.roar = 2.6; m.tag = VS.textSprite(name + ', renaissance', 'rgba(50,20,60,0.85)', 3.2); VS.scene.add(m.tag); C.alert = m; VS.news(name + ' explose en miasme et renaît en abomination', 'bad');
  }
  // l'abomination s'en prend aux murs quand personne ne la retient ; renvoie true si elle s'en occupe
  VS.stepWreck = function (m, dt) {
    if (m.aim && (m.aim.ruin || m.aim.fixing || C.structs.indexOf(m.aim) < 0)) m.aim = null;
    if (!m.aim) { var bd = 70; C.structs.forEach(function (s) { if (s.ruin || s.fixing) return; var d = VS.structDist(m, s) + (s.max < 60 ? 5 : 0); if (d < bd) { bd = d; m.aim = s; } }); } var s = m.aim; if (!s) return false;
    if (VS.structDist(m, s) > m.radius + 1) { VS.move(m, s.x, s.z, m.D.spd, dt); return true; } VS.face(m, s.x, s.z, dt);
    if (m.cd <= 0) { m.cd = 2.1; m.rig.attack(null, 1.3, 0.62); m.pending = { t: 0.62, f: function () { if (m.dead) return; VS.ring((m.x + s.x) / 2, (m.z + s.z) / 2, 4, 0xb8a080); C.hurtStruct(s, 24, 'broyée par l\'abomination'); if (s.ruin) m.smash = (m.smash || 0) + 1; S.people.forEach(function (q) { if (!q.dead && !q.away && !(q.down > 0) && dist(q, m) < 3.4) VS.hurtPerson(q, m.dmg * 0.5, m.x, m.z, 0.8, m); }); } }; } return true;
  };

  // ---------- pas de simulation ----------
  var tick = 0;
  VS.stepCorruption = function (dt) {
    S.people.slice().forEach(function (p) { if (p.mut > 0) { p.mut -= dt; if (Math.random() < dt * 20) VS.smoke(p.x + rand(-0.3, 0.3), rand(0.5, 1.7), p.z + rand(-0.3, 0.3), pick([0x6f9a40, 0x4a2a5a, 0x2a1a34]), 1, 1, 0.8); if (Math.random() < dt * 9) VS.puff(p.x, 1.2, p.z, 0x9adf6a, 2, 2, 0.05); if (p.mut <= 0) { if (p.dead) return; rise(p); } } else if (p.corrSt === 3 && Math.random() < dt * 0.8) VS.smoke(p.x, 1.5, p.z, 0x4a5a2a, 1, 0.5, 0.2); });
    for (var i = C.miasma.length - 1; i >= 0; i--) { var q = C.miasma[i]; q.t -= dt; var k = Math.min(1, (q.t0 - q.t) * 1.6, q.t / 6); q.m.forEach(function (m) { var u = m.userData; m.position.set(q.x + u.x + Math.sin(S.t * 0.4 + u.p) * 0.8, u.y + Math.sin(S.t * 0.6 + u.p) * 0.4, q.z + u.z + Math.cos(S.t * 0.35 + u.p) * 0.8); m.scale.setScalar(Math.max(0.01, u.s * k * (1 + Math.sin(S.t * 0.8 + u.p) * 0.12))); m.material.opacity = 0.4 * k; }); S.people.forEach(function (p) { if (!p.dead && dist(p, q) < q.r) { gain(p, dt * 0.45); if (p.hp > 4) p.hp -= dt * 0.12; } }); if (q.t <= 0) { q.m.forEach(function (m) { VS.scene.remove(m); }); C.miasma.splice(i, 1); } }
    var A = C.alert; if (A) { if (A.gone || A.dead || A.retreat) { C.alert = null; if (A.dead) { VS.cloud(A.x, A.z, 4, 14); C.ore += 5; C.gold += 40; } S.people.forEach(function (p) { if (p.task && (p.task.k === 'defend' || p.task.k === 'shelter') && !C.wave) p.task = null; }); } else { if (Math.random() < dt * 5) VS.smoke(A.x + rand(-1, 1), rand(0.8, 3), A.z + rand(-1, 1), pick([0x5a7a34, 0x3a2050]), 1, 1.5, 0.5); if (S.t - A.t0 > 105) { A.hurtSomeone = true; A.retreat = W.CAMPS.filter(function (c) { return !c.dead; })[0] || W.CAMPS[0]; VS.news(A.born + ' s\'éloigne vers les terres mortes', 'bad'); } } }
    if (C.hunt) { var o = C.hunt.t; if (o.dead || o.gone || o.monster) C.hunt = null; else if (!C.wave) gain(o, dt * 0.3); }
    if ((tick -= dt) > 0) return; tick = 1; if (S.t < 240) return; if (C.hunt) muster(); if (C.inq && (C.inq.who.dead || C.inq.who.gone || C.inq.who.monster)) C.inq = null; C.clues.slice().forEach(function (c) { if (c.by.dead || c.by.gone) wipe(c); }); if (C.clues.length) C.clueSeen = true;
    var pop = C.alive().length, night = Math.sin((S.t / 300 + 0.12) * Math.PI * 2) < 0;
    S.people.slice().forEach(function (p) {
      if (p.dead || p.monster) return; var g; // une source à la fois : les adeptes la suivent, elle seule peut renaître
      if (p.touched) g = 0.135 * (night ? 1.4 : 1) * (VS.weather.blood > 0.5 ? 2 : 1) + (p.grief > 0.5 ? 0.05 : 0) + (C.mood < 40 ? 0.05 : 0); else g = p.corr > 30 && p.corrBy && !p.corrBy.dead && !p.corrBy.gone ? 0.02 : has(p, 'rêveur') && p.corr < 25 ? 0.01 : -0.07;
      gain(p, g); if (p.corr >= 100) { if (pop > 5 && !C.wave && !C.alert && !(p.down > 0) && !(p.task && p.task.k === 'scene')) burst(p); else p.corr = 99; }
    });
    if (S.t > C.seedT && pop >= 7 && !C.wave && !C.alert && !S.people.some(function (p) { return p.touched && !p.dead; })) {
      var l = sane().filter(free).sort(function (a, b) { function k(p) { return p.corr * 0.05 + (has(p, 'rêveur') ? 1 : 0) + (has(p, 'solitaire') ? 0.8 : 0) + p.grief + (p.job === 'enquêteur' ? -1 : 0) + (p.id * 7.3 + C.solved * 3.1 + C.risen * 5.7) % 1.5; } return k(b) - k(a); }), t = l[0]; if (t) { t.touched = true; t.corrBy = null; gain(t, Math.max(0, 24 - t.corr) + 4); var o = C.corpse || { x: 67, z: 4 }; set(t, 'doute', 's\'interroge sur les monstres', { x: clamp(o.x, -70, 70), z: o.z, dur: 6 }); }
    }
  };
  VS.corruptNow = burst;
})();
