// Ville Sim — la guerre pensée : familles d'armes, points faibles, lignes de bataille, meutes, encerclements. Les deux camps raisonnent.
(function () {
  'use strict';
  var VS = window.VS, S = VS.S, W = VS.W, rand = VS.rand, pick = VS.pick, clamp = VS.clamp, dist = VS.dist, MOB = VS.MOBS, WE = VS.WEAPONS;

  // ---------- qui bat quoi ----------
  var FAM = { poings: 'mains', epee_courte: 'lames', epee_large: 'lames', epee_longue: 'lames', epee_2m: 'lames', couperet: 'lames', poignard: 'pointes', lance: 'pointes', hast: 'pointes', hallebarde: 'pointes', hachette: 'haches', hache_b: 'haches', masse: 'chocs', masse2: 'chocs', espadon: 'chocs', arc: 'traits', baton: 'magie', crosse: 'magie', grande_hache: 'haches', cathedrale: 'lames', torche: 'feu', cristal: 'cristal' };
  var DUEL = VS.DUEL = { // craint : dégâts augmentés ; encaisse : dégâts réduits ; atout : ce qu'il punit chez l'habitant
    loup: { craint: ['pointes', 'feu'], encaisse: ['chocs'], atout: 'dévore ceux qui s\'isolent' },
    gobelin: { craint: ['lames'], encaisse: ['pointes'], atout: 'harcèle les armes lentes' },
    leopard: { craint: ['pointes'], encaisse: ['chocs'], atout: 'bondit sur les archers' },
    mutant: { craint: ['haches'], encaisse: ['chocs'], atout: 'brise les boucliers' },
    chauvesouris: { craint: ['traits', 'feu'], encaisse: ['lames', 'haches'], atout: 'fond sur les isolés, fuit la lumière' },
    troll: { craint: ['feu', 'chocs'], encaisse: ['lames'], atout: 'balaie les rangs serrés' },
    demon: { craint: ['cristal', 'lames'], encaisse: ['feu'], atout: 'brûle qui n\'a pas de bouclier' },
    cyclope: { craint: ['traits', 'pointes'], encaisse: ['lames'], atout: 'écrase les armes courtes' },
    cosmique: { craint: ['cristal', 'magie'], encaisse: ['traits'], atout: 'traverse les armures' },
    abomination: { craint: ['feu', 'haches'], encaisse: ['traits'], atout: 'renverse les murs' }
  };
  VS.FAMILY = FAM;
  function family(p) { return p.form ? 'mains' : FAM[p.weapon] || 'mains'; }
  VS.famOf = family;
  VS.edge = function (p, m, fam) { var D = DUEL[m.k]; if (!D) return 1; fam = fam || family(p); return D.craint.indexOf(fam) >= 0 ? 1.5 : D.encaisse.indexOf(fam) >= 0 ? 0.72 : 1; };
  VS.duelText = function (k) { var D = DUEL[k], f = function (l) { return l.map(function (x) { return x === 'chocs' ? 'masses' : x === 'pointes' ? 'lances et dagues' : x; }).join(', '); }; return D ? { craint: f(D.craint), encaisse: f(D.encaisse), atout: D.atout } : null; };
  function alone(p) { return !S.people.some(function (q) { return q !== p && !q.dead && !q.away && dist(p, q) < 6; }) && !S.allies.some(function (q) { return dist(p, q) < 6; }); }
  // avantage du monstre sur sa cible
  VS.menace = function (m, p) {
    var k = m.k, w = WE[p.weapon]; if (p.isMob) return 1;
    return k === 'loup' && alone(p) ? 1.35 : k === 'gobelin' && w && w.cd > 1.15 ? 1.4 : k === 'leopard' && p.weapon === 'arc' ? 1.45 : k === 'chauvesouris' && alone(p) ? 1.3 : k === 'demon' ? (p.off === 'bouclier' ? 0.6 : 1.15) : k === 'cyclope' && (!w || w.reach < 1.8) ? 1.25 : k === 'cosmique' && p.armor ? 1.45 : 1;
  };
  // ---------- rôles dans la ligne ----------
  function role(p) { var w = WE[p.weapon]; if (p.isMob) return 'choc'; if (p.form) return 'choc'; if (w && w.ranged || p.power && !VS.POWERS[p.power].form && VS.POWERS[p.power].reach > 6 && !w) return 'tir'; if (p.off === 'bouclier' || p.off === 'buckler') return 'bouclier'; if (FAM[p.weapon] === 'pointes' && w.hands === 2) return 'pique'; if (w && w.hands === 2) return 'choc'; return 'flanc'; }
  VS.role = role;
  var DEPTH = { bouclier: 0, flanc: 0.6, pique: 1.9, choc: 1.2, tir: 6.5 }, PRI = { bouclier: 0, pique: 1, choc: 2, flanc: 3, tir: 4 };
  function cap(m) { return m.boss ? 7 : m.D.mass > 1.5 ? 4 : 2; }
  function live(m) { return !m.dead && !m.gone && !m.retreat; }

  // ---------- les habitants : tenir, puis frapper ensemble ----------
  function shout(l, txt) { var c = l.slice().sort(function (a, b) { return VS.rank(b) - VS.rank(a); })[0]; if (c && !c.isMob) { VS.say(c, txt, 3); return c; } }
  function assign(troop, foes) {
    var load = {}; foes.forEach(function (m) { m.eng = 0; }); troop.sort(function (a, b) { return PRI[a.rl] - PRI[b.rl]; });
    troop.forEach(function (p) {
      var best = null, bs = 1e9; foes.forEach(function (m) {
        if (m.flying && p.rl !== 'tir' && m.alt > 3.2 && foes.length > 1) return; var d = dist(p, m), s = d + m.eng / cap(m) * 9 - (p.foe === m ? 3.5 : 0) - (m.hp < m.maxHp * 0.35 ? 3 : 0);
        s -= (VS.guess(p.rl === 'tir' && p.power && !p.weapon ? 'magie' : family(p), m.k) - 1) * 15; if (p.rl === 'tir') s -= m.flying ? 8 : m.eng ? -1 : 2; if (p.rl === 'bouclier') s -= Math.min(5, m.D.mass * 1.4); if (p.rl === 'flanc' && m.eng) s -= 3;
        if (p.rl !== 'tir' && troop.some(function (q) { return q.rl === 'tir' && dist(q, m) < 4; })) s -= 6; if (p.grudge && m.nem && p.grudge[m.nem.id]) s -= 10; if (s < bs) { bs = s; best = m; } });
      p.foe = best; if (best) { var i = best.eng++; p.slot = p.rl === 'bouclier' ? 0 : p.rl === 'flanc' ? Math.PI * (i % 2 ? 0.8 : -0.8) : (i % 2 ? 1 : -1) * (0.55 + (i >> 1) * 0.55); }
    });
  }
  var CRY = { ligne: 'Boucliers devant ! Les piques derrière !', tenaille: 'Deux groupes ! On les laisse entrer, puis on referme !', cercle: 'Tous autour du feu ! Dos à dos !', embuscade: 'Cachez-vous. Laissez-les venir.' };
  function form(sd, troop, foes, first) {
    var C = VS.city, wv = C.wave, T = C.tac = C.tac || {}, G = T[sd] = T[sd] || {}; if (G.w !== first) { G.w = first; G.st = 'ligne'; G.t0 = S.t; G.say = false; G.z = null; } if (!wv.tac) { wv.ctx = VS.ctxOf(foes); wv.tac = VS.pickTac(wv.ctx, troop.length); wv.pop0 = C.alive().length; }
    // la ligne plie : on change de plan sans attendre la fin
    if (!wv.swap && wv.tac !== 'cercle' && S.t - wv.t0 > 12 && troop.filter(function (p) { return p.hp < p.maxHp * 0.4 || p.down > 0; }).length > troop.length * 0.45) { wv.swap = wv.tac; wv.tac = 'cercle'; G.st = 'ligne'; G.t0 = S.t; shout(troop, 'Repliez-vous ! En cercle, vite !'); VS.news('la ville change de tactique en plein combat', 'bad'); }
    var tac = wv.tac, cz = 0, near = 1e9, X = sd * { ligne: 42, tenaille: 34, cercle: 8, embuscade: 33 }[tac], lim = { ligne: 9, tenaille: 4, cercle: 7, embuscade: -2 }[tac]; foes.forEach(function (m) { cz += m.z; }); cz = clamp(cz / foes.length, -14, 17); G.x = X; G.z = G.z == null ? cz : VS.lerp(G.z, cz, 0.15);
    foes.forEach(function (m) { near = Math.min(near, sd * m.x - Math.abs(X)); troop.forEach(function (p) { if (dist(p, m) < 5.5) near = -9; }); });
    if (G.st === 'ligne' && !G.say && troop.length > 2) { G.say = true; shout(troop, tac === 'ligne' && !troop.some(function (p) { return p.rl === 'bouclier'; }) ? 'Restez groupés ! Attendez-les !' : CRY[tac]); }
    if (G.st === 'ligne' && (near < lim || S.t - G.t0 > 38)) { G.st = 'choc'; if (troop.length > 2) { shout(troop, pick(['Maintenant !', 'Tous ensemble !', 'On les prend de côté !', 'Pour la ville !'])); VS.sfx('cheer', troop[0]); } }
    if (G.st === 'choc') { assign(troop, foes); troop.forEach(function (p) { p.hold = null; }); return; }
    var by = {}; troop.forEach(function (p) { (by[p.rl] = by[p.rl] || []).push(p); }); var idx = 0;
    for (var r in by) by[r].forEach(function (p, i) {
      var n = by[r].length, off = (i - (n - 1) / 2) * (r === 'tir' ? 2.4 : 1.7), hx, hz; idx++;
      if (tac === 'cercle') { var a = (idx / troop.length) * Math.PI * 2, R = r === 'tir' ? 4.4 : 8; hx = W.FIRE.x + Math.sin(a) * R; hz = W.FIRE.z + Math.cos(a) * R; }
      else if (tac === 'tenaille') { var w = r === 'tir' ? 0 : i % 2 ? 1 : -1; hx = X - sd * (w ? DEPTH[r] : 9); hz = clamp(G.z * 0.4 + 3 + w * (12 + (i >> 1) * 1.8) + (w ? 0 : off), -13, 17); }
      else if (tac === 'embuscade') { hx = X - sd * (DEPTH[r] + 1); hz = [-10.5, 9, 16][i % 3] + (i / 3 | 0) * 1.4; }
      else { if (r === 'flanc' || r === 'choc') off = (i % 2 ? 1 : -1) * ((by.bouclier || []).length * 0.85 + 1.5 + (i >> 1) * 1.7); hx = X - sd * DEPTH[r]; hz = G.z + off; }
      p.hold = { x: hx, z: hz, fx: tac === 'cercle' ? hx * 3 - W.FIRE.x * 2 : X + sd * 20, fz: tac === 'cercle' ? hz * 3 - W.FIRE.z * 2 : hz }; p.foe = p.rl === 'tir' ? VS.nearestMob(p, 14) : null;
    });
  }
  var tk = 0, wt = 0;
  VS.stepTactics = function (dt) {
    tk -= dt; if (tk > 0) return; tk = 0.45; var C = VS.city;
    var all = C.alive().filter(function (p) { return p.task && (p.task.k === 'defend' || p.task.k === 'raid') && !p.monster; }); all.forEach(function (p) { p.rl = role(p); }); var foes = S.mobs.filter(function (m) { return live(m) && m.mode !== 'cite'; });
    var def = all.filter(function (p) { return p.task.k === 'defend'; }), raid = all.filter(function (p) { return p.task.k === 'raid'; });
    if (raid.length) { var rf = S.mobs.filter(function (m) { return live(m) && raid.some(function (p) { return dist(p, m) < 17; }); }); if (rf.length) assign(raid, rf); else raid.forEach(function (p) { p.foe = null; }); }
    if (!C.wave) { def.forEach(function (p) { p.hold = p.foe = null; }); mobPlan(foes); return; }
    var wf = foes.filter(function (m) { return m.mode === 'wave' || Math.abs(m.x) < 60 && m.z < 38; }), E = wf.filter(function (m) { return m.x >= 0; }), O = wf.filter(function (m) { return m.x < 0; });
    function pow(l) { return l.reduce(function (a, m) { return a + m.hp * (m.dmg || 1); }, 0); } var pe = pow(E), po = pow(O), ne = Math.round(def.length * pe / Math.max(1, pe + po)); if (E.length && O.length) ne = clamp(ne, 1, def.length - 1);
    if (def.length && wf.length) { // chacun rejoint le front le plus menacé, sans changer d'avis à chaque instant
      if (S.t > wt || !E.length || !O.length) { wt = S.t + 6; def.slice().sort(function (a, b) { return b.x + (b.sd > 0 ? 14 : -14) - a.x - (a.sd > 0 ? 14 : -14); }).forEach(function (p, i) { p.sd = i < ne ? 1 : -1; }); }
      var A = def.filter(function (p) { return p.sd !== -1; }), B = def.filter(function (p) { return p.sd === -1; }); if (E.length && A.length) form(1, A, E, C.wave.n); if (O.length && B.length) form(-1, B, O, C.wave.n);
    }
    mobPlan(foes);
  };
  // le défenseur suit l'ordre reçu ; renvoie vrai s'il reste en ligne
  VS.holdLine = function (p, dt, st) {
    if (!p.hold || p.foe && p.rl === 'tir') return false; var n = VS.nearestMob(p, 4.5); if (n) return false; if (VS.move(p, p.hold.x, p.hold.z, 4.1, dt, 0.5)) VS.face(p, p.hold.fx, p.hold.fz, dt); p.thought = { bouclier: 'tient la ligne', pique: 'baisse sa pique', tir: 'encoche', choc: 'attend l\'ouverture', flanc: 'couvre le flanc' }[p.rl] || 'tient la ligne'; return true;
  };
  // déplacement tournant : on garde l'adversaire de face en glissant de côté ou en reculant
  VS.strafe = function (a, t, side, back, sp, dt) { var dx = a.x - t.x, dz = a.z - t.z, d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; if (a.slow > 0) sp *= 0.45; a.x += (dx * back - dz * side) * sp * dt; a.z += (dz * back + dx * side) * sp * dt; a.spd = sp; VS.face(a, t.x, t.z, dt); };

  // ---------- la Horde : se rassembler, choisir la bonne proie, encercler ----------
  function mobPlan(foes) {
    var C = VS.city, pr = C.alive().filter(function (p) { return !(S.t < p.safeUntil) && !(p.task && p.task.k === 'shelter'); }).concat(S.allies.filter(function (a) { return !a.dead; })); if (!pr.length) return; pr.forEach(function (p) { p.rl = p.rl || role(p); p.mobs = 0; p.lone = !p.isMob && alone(p); });
    var wv = C.wave; if (wv) {
      if (!wv.plan) { wv.plan = VS.pickPlan(foes.length); foes.forEach(function (m) { VS.noteSeen(m.k); }); }
      var w = foes.filter(function (m) { return m.mode === 'wave'; }), pl = wv.plan;
      function post(m, i) { var sd = m.x > 0 ? 1 : -1, h = m.D.mass > 1.5, f = m.k === 'loup' || m.k === 'leopard'; m.post = { x: sd * (h ? 57 : f ? 59 : m.k === 'demon' || m.flying ? 64 : 61), z: pl === 'flancs' ? (i % 2 ? 24 + i % 4 : -24 - i % 4) : f ? (i % 2 ? 19 : -17) + (i % 5) : clamp(m.z * 0.4, -9, 12) + (i % 3) }; }
      if (!wv.charge) { // rassemblement avant la charge
        var ready = w.length > 0; w.forEach(function (m, i) { post(m, i); if (dist(m, m.post) > 4) ready = false; }); var hit = w.some(function (m) { return m.hp < m.maxHp || pr.some(function (p) { return dist(p, m) < 9; }); });
        if (ready || hit || S.t - wv.t0 > 16) { wv.charge = S.t; wv.n0 = w.length; w.sort(function (a, b) { return b.maxHp - a.maxHp; }).forEach(function (m, i) { m.go = S.t + (pl === 'echelons' ? (m.D.mass > 1.5 || m.boss ? 0 : 7) : pl === 'harcelement' ? (i / 2 | 0) * 6 : 0); }); if (w[0] && w.length > 2) { w[0].rig.attack('rugit', 1.4, 0.5); VS.sfx('roar', w[0]); VS.news('la Horde a formé ses rangs : ' + VS.PLANS[pl], 'bad'); } }
      } else if (!wv.regroup && wv.n0 > 5 && w.length <= wv.n0 * 0.5 && w.length > 2 && (wv.harm || 0) < 0.8 && !w.some(function (m) { return m.boss; })) { // saignée : elle recule, se reforme et revient d'un bloc
        wv.regroup = S.t; w.forEach(function (m, i) { post(m, i); m.go = S.t + 9; m.foe = null; }); VS.sfx('growl', w[0]); VS.news('la Horde recule et resserre ses rangs', 'bad'); }
      w.forEach(function (m) { if (wv.charge && (S.t >= (m.go || 0) || pr.some(function (p) { return dist(p, m) < 5; }))) m.post = null; });
    }
    foes.forEach(function (m) {
      if (m.mode === 'miasme' || m.boss && m.D.wreck) return; if (m.foe && (m.foe.dead || m.foe.gone || m.foe.away)) m.foe = null; var best = null, bs = m.mode === 'wave' ? 62 : 14, k = m.k;
      pr.forEach(function (p) { if (m.quarry && p !== m.quarry) return; var d = dist(m, p); if (d > bs + 14) return; var s = d + p.mobs * (m.D.mass > 1.5 ? 1.5 : 3) - (m.foe === p ? 3 : 0) - (p === m.focus ? 3 : 0) - VS.preyWorth(m, p) * 14; if (k === 'loup') s -= (p.lone ? 8 : 0) + (p.hp < p.maxHp * 0.5 ? 5 : 0); if (k === 'leopard') s -= p.rl === 'tir' ? 13 : 0; if (k === 'gobelin') s -= (p.rl === 'choc' ? 5 : 0) + (p.mobs ? 5 : 0); if (k === 'mutant') s -= p.rl === 'bouclier' ? 7 : 0; if (k === 'chauvesouris') s -= (p.rl === 'tir' ? 5 : 0) + (p.lone ? 9 : 0) - (p.anim && p.anim.light ? 12 : 0); if (k === 'demon') s += p.off === 'bouclier' ? 6 : 0; if (k === 'troll') s -= pr.filter(function (q) { return q !== p && dist(q, p) < 2.5; }).length * 2.5; if (s < bs) { bs = s; best = p; } });
      m.foe = best; if (best) { best.mobs++; m.side = m.side || (Math.random() < 0.5 ? 1 : -1); }
    });
    // meutes : on tourne autour de la proie jusqu'à être assez nombreux, puis on se jette ensemble
    foes.forEach(function (m) { if (m.k !== 'loup' || !m.foe || m.rush > S.t) return; var pack = foes.filter(function (o) { return o.k === 'loup' && o.foe && dist(o, m) < 15; }); m.pack = pack.length > 2; if (!m.pack) return; var close = pack.filter(function (o) { return dist(o, o.foe) < 9; }); if (close.length >= pack.length * 0.7 || pack.some(function (o) { return o.circ > 3.2; })) { pack.forEach(function (o) { o.rush = S.t + 5; o.circ = 0; }); VS.sfx('growl', m); } });
  }
  // gestes de combat propres à chaque espèce ; renvoie vrai si le monstre a utilisé son tour
  VS.mobMoves = function (m, t, d, dt) {
    if (m.pack && !(m.rush > S.t) && d < 8 && d > 2.4) { m.circ = (m.circ || 0) + dt; VS.strafe(m, t, m.side, d < 5.5 ? 0.5 : -0.35, 3.4, dt); return true; }
    if (m.k === 'gobelin' && m.cd > 0.35 && d < 3) { VS.strafe(m, t, m.side * 0.7, 0.8, 2.7, dt); return true; }
    if (m.k === 'demon' && m.cd2 < 2.2 && d < 6 && d > 2 && (t.mobs || 0) > 1) { VS.strafe(m, t, m.side * 0.4, 1, 2.4, dt); return true; }
    if (m.k === 'leopard' && m.cd > 0.6 && d < 4) { VS.strafe(m, t, m.side, 0.6, 3.2, dt); return true; }
    return false;
  };
  // une pique tenue ferme arrête un bond en plein vol
  VS.braced = function (m) { var p = S.people.filter(function (q) { return !q.dead && !q.away && !(q.down > 0) && FAM[q.weapon] === 'pointes' && WE[q.weapon].hands === 2 && dist(q, m) < 2.6 && q.anim && q.anim.combat && Math.cos(Math.atan2(m.x - q.x, m.z - q.z) - q.yaw) > 0.4; })[0]; if (!p) return false; p.rig.attack('thrust', 0.6, 0.12); VS.sfx('sword', p); VS.hurtMob(m, 5, p.x, p.z, 1.2, p); if (!m.dead) VS.knock(m, (m.x - p.x) * 2, 2, (m.z - p.z) * 2, 1.2); return true; };
})();
