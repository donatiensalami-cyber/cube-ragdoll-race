// Ville Sim — l'esprit des deux camps : ils mesurent, essaient, retiennent, et s'en souviennent d'une partie à l'autre.
(function () {
  'use strict';
  var VS = window.VS, S = VS.S, W = VS.W, rand = VS.rand, pick = VS.pick, clamp = VS.clamp, KEY = 'villesim.esprit.1', M;
  try { M = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { M = null; }
  if (!M || !M.arme) M = { gen: 0, arme: {}, tac: {}, proie: {}, plan: {}, usure: {} }; M.gen++; VS.mind = M; M.danger = {}; M.trafic = {};
  // les vieux souvenirs pèsent moins que l'expérience du jour
  [M.arme, M.tac, M.proie, M.plan].forEach(function (t) { for (var k in t) for (var j in t[k]) { var q = t[k][j]; q[0] *= 0.55; q[1] *= 0.55; } }); for (var u in M.usure) M.usure[u] *= 0.4;
  M.save = function () { try { localStorage.setItem(KEY, JSON.stringify({ gen: M.gen, arme: M.arme, tac: M.tac, proie: M.proie, plan: M.plan, usure: M.usure })); } catch (e) { /* stockage indisponible : la mémoire vit le temps de la partie */ } };
  function put(t, a, b, v) { var q = (t[a] = t[a] || {}); q = q[b] = q[b] || [0, 0]; q[0] += v; q[1]++; if (q[1] > 60) { q[0] *= 0.5; q[1] *= 0.5; } return q; }
  function est(t, a, b, prior, w) { var q = t[a] && t[a][b]; return q ? (q[0] + prior * w) / (q[1] + w) : prior; }
  function cnt(t, a, b) { var q = t[a] && t[a][b]; return q ? q[1] : 0; }

  // ---------- la ville retient quelle arme entame quel monstre ----------
  var FN = { lames: 'les épées', pointes: 'les lances et les dagues', haches: 'les haches', chocs: 'les masses', traits: 'les arcs', feu: 'le feu', cristal: 'le cristal', magie: 'la magie', mains: 'les poings' }, told = {}; VS.FAMNAME = FN;
  VS.noteHit = function (fam, m, ratio) {
    put(M.arme, m.k, fam, ratio * rand(0.85, 1.15)); var e = est(M.arme, m.k, fam, 1, 3), n = cnt(M.arme, m.k, fam), id = m.k + fam; if (told[id] || n < 6 || (e < 1.24 && e > 0.8)) return; told[id] = true;
    var good = e > 1; VS.news('la ville a appris que ' + FN[fam] + (good ? (/^les/.test(FN[fam]) ? ' entament bien ' : ' entame bien ') : (/^les/.test(FN[fam]) ? ' glissent sur ' : ' glisse sur ')) + (/^(Chauve|Abom)/.test(m.D.n) && !/^A/.test(m.D.n) ? 'la ' : /^[aeiouyéh]/i.test(m.D.n) ? 'l\'' : 'le ') + m.D.n.toLowerCase(), good ? 'good' : ''); if (good && !VS.silent) VS.card('Leçon du combat', m.D.n, 'Craint ' + FN[fam] + '. La forge en tiendra compte', null, 'blue');
  };
  VS.guess = function (fam, k) { return est(M.arme, k, fam, 1, 3); };
  VS.known = function (k) { var g = [], b = []; for (var f in FN) if (cnt(M.arme, k, f) >= 5) { var e = VS.guess(f, k); if (e > 1.2) g.push(FN[f]); else if (e < 0.82) b.push(FN[f]); } return { good: g, bad: b }; };
  // ce que la ville a récemment croisé : la forge arme contre l'ennemi réel
  var seen = {}; VS.noteSeen = function (k) { for (var j in seen) seen[j] *= 0.9; seen[k] = (seen[k] || 0) + 1; };
  VS.famWorth = function (fam) { var s = 0, n = 0; for (var k in seen) { s += seen[k] * VS.guess(fam, k); n += seen[k]; } return n ? s / n : 1; };

  // ---------- la Horde retient quelles proies cèdent, et s'endurcit contre l'arme qui la tue trop souvent ----------
  VS.notePrey = function (m, p, dmg) { put(M.proie, m.k, p.rl || 'flanc', clamp(dmg / Math.max(0.5, m.dmg), 0, 2)); if (C().wave) C().wave.harm = (C().wave.harm || 0) + dmg / Math.max(6, p.maxHp); };
  VS.preyWorth = function (m, p) { return est(M.proie, m.k, p.rl || 'flanc', 0.8, 4) - 0.8; };
  VS.noteKill = function (fam) { var U = M.usure; for (var f in U) U[f] = Math.max(0, U[f] - 0.12); U[fam] = Math.min(12, (U[fam] || 0) + 1); if (U[fam] > 8 && !told['u' + fam]) { told['u' + fam] = true; VS.news('la Horde apprend à encaisser ' + FN[fam] + ' : il faut varier les armes', 'bad'); } if (U[fam] < 4) told['u' + fam] = false; };
  VS.hardened = function (fam) { return 1 - clamp(((M.usure[fam] || 0) - 4) / 8, 0, 1) * 0.22; };
  // l'habitant lit les gestes de ce qu'il a déjà affronté
  VS.dodges = function (p, m) { var e = (p.exp = p.exp || {})[m.k] = (p.exp[m.k] || 0) + 0.34; if (p.down > 0 || p.isMob || Math.random() > Math.min(0.26, e * 0.02 + VS.rank(p) * 0.015)) return false; var a = Math.atan2(p.x - m.x, p.z - m.z) + (Math.random() < 0.5 ? 1.2 : -1.2); p.x += Math.sin(a) * 0.9; p.z += Math.cos(a) * 0.9; W.pushOut(p, 0.35); VS.puff(p.x, 0.1, p.z, 0xc8b490, 4, 2, 0.1); if (!p.form) p.rig.o[1] -= 0.2; return true; };

  // ---------- tactiques : on essaie, on note, on garde ce qui marche (sans cesser d'explorer) ----------
  function C() { return VS.city; }
  function choose(t, ctx, list) { var N = 1, best = null, bs = -1e9; list.forEach(function (k) { N += cnt(t, ctx, k); }); list.forEach(function (k) { var n = cnt(t, ctx, k), s = est(t, ctx, k, 0.6, 1) + 0.3 * Math.sqrt(Math.log(N + 1) / (n + 1)) + rand(0, 0.05); if (s > bs) { bs = s; best = k; } }); return best; }
  VS.TACS = { ligne: 'la ligne de boucliers', tenaille: 'la tenaille', cercle: 'le cercle autour du feu', embuscade: 'l\'embuscade' };
  VS.PLANS = { masse: 'charge en masse', flancs: 'attaque par les flancs', echelons: 'assaut par échelons', harcelement: 'harcèlement' };
  VS.ctxOf = function (l) { var f = 0, h = 0, a = 0; l.forEach(function (m) { if (m.flying) a++; else if (m.D.mass > 1.5) h++; else f++; }); return a > l.length / 2 ? 'ailes' : h > f ? 'colosses' : 'rapides'; };
  VS.pickTac = function (ctx, n) { var l = ['ligne', 'cercle']; if (n >= 4) l.push('tenaille'); if (n >= 5) l.push('embuscade'); return choose(M.tac, ctx, l); };
  VS.pickPlan = function (n) { return n < 3 ? 'masse' : choose(M.plan, 'ville', ['masse', 'flancs', 'echelons', 'harcelement']); };
  VS.judge = function (w) { // fin de vague : chaque camp tire sa leçon
    var pop = Math.max(1, w.pop0 || 4), harm = clamp((w.harm || 0) / pop, 0, 2), score = clamp(1 - harm * 0.6 - w.deaths * 0.3 - clamp((S.t - w.t0) / 200, 0, 0.3), 0, 1);
    if (w.swap) put(M.tac, w.ctx, w.swap, 0.2); if (w.tac) { var q0 = est(M.tac, w.ctx, w.tac, 0.6, 1); put(M.tac, w.ctx, w.tac, score); if (score > 0.75 && cnt(M.tac, w.ctx, w.tac) >= 2 && !told['t' + w.ctx + w.tac]) { told['t' + w.ctx + w.tac] = true; VS.news('la ville retient ' + VS.TACS[w.tac] + ' contre les ' + w.ctx, 'good'); } else if (score < q0 - 0.25) VS.news('leçon amère : ' + VS.TACS[w.tac] + ' n\'a pas tenu, la ville cherchera autre chose', 'bad'); }
    if (w.plan) { put(M.plan, 'ville', w.plan, clamp(harm * 0.7 + w.deaths * 0.35, 0, 1)); } M.save();
  };

  // ---------- carte mentale : où l'on meurt, où l'on passe ----------
  function cell(x, z) { return Math.round(x / 14) + '|' + Math.round(z / 14); }
  VS.noteDanger = function (x, z, v) { var c = cell(x, z); M.danger[c] = Math.min(6, (M.danger[c] || 0) + v); };
  VS.dangerAt = function (x, z) { return M.danger[cell(x, z)] || 0; };
  VS.noteTraffic = function (x, z) { var c = cell(x, z); M.trafic[c] = (M.trafic[c] || 0) + 1; };
  VS.ambushSpot = function () { var best = null, bv = 1; for (var c in M.trafic) { var q = c.split('|'), x = q[0] * 14, z = q[1] * 14, v = M.trafic[c] * rand(0.5, 1) - Math.hypot(x - 76, z - 20) * 0.02 - (Math.abs(x) < 46 && z < 38 ? 99 : 0); if (v > bv) { bv = v; best = { x: x + rand(-4, 4), z: z + rand(-4, 4) }; } } return best; };
  var tk = 0; VS.stepMind = function (dt) { tk -= dt; if (tk > 0) return; tk = 5; for (var c in M.danger) { M.danger[c] *= 0.985; if (M.danger[c] < 0.05) delete M.danger[c]; } for (c in M.trafic) { M.trafic[c] *= 0.96; if (M.trafic[c] < 0.1) delete M.trafic[c]; } S.people.forEach(function (p) { if (!p.dead && !p.away && p.task && (p.task.k === 'gather' || p.task.k === 'hunt') && (Math.abs(p.x) > 44 || p.z > 38 || p.z < -44)) VS.noteTraffic(p.x, p.z); }); };
  // choix du gisement : proche, riche, et là où l'on ne s'est pas fait tuer
  VS.pickNode = function (p, res) { var best = null, bs = 1e9, bold = VS.has(p, 'courageux') ? 0.5 : VS.has(p, 'peureux') ? 2.2 : 1, arm = p.weapon || p.power ? 0.7 : 1; W.nodes.forEach(function (n) { if (n.kind !== res || n.hp <= 0) return; var s = VS.dist(p, n) + VS.dist(n, W.DEPOT) * 0.4 + rand(0, 16) - (n.rich - 1) * 38 + VS.dangerAt(n.x, n.z) * 15 * bold * arm + (n.x > 78 ? 26 * bold * arm : 0) + (n.by && n.by !== p ? 12 : 0); if (s < bs) { bs = s; best = n; } }); if (best) best.by = p; return best; };
})();
