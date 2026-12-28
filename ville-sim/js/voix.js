// Ville Sim — les voix : chaque habitant garde la sienne (homme, femme, ancien, enfant), les monstres grondent et parfois parlent.
// Les répliques sont enregistrées dans voix_data.js ; une phrase composée (légende) est recousue morceau par morceau.
(function () {
  'use strict';
  var VS = window.VS, S = VS.S, C = VS.city, DATA = VS.VOIX || {}, pick = VS.pick, buf = {}, live = [], lastE = 0, busy = 0, wave = null, MAXK = 0;
  for (var g in DATA) for (var k0 in DATA[g]) MAXK = Math.max(MAXK, k0.split(' ').length);
  var BARK = {
    alerte: ['Aux armes !', 'Les voilà !', 'Tout le monde à son poste !', 'Ils arrivent !'], blesse: ['À l\'aide !', 'Ça va, ça va...', 'Couvrez-moi !', 'Il est trop fort !'],
    gagne: ['On a tenu !', 'C\'est fini. On respire.', 'Ils s\'enfuient !', 'Encore une nuit de gagnée.'], perte: ['Non... Non !', 'Pas toi. Pas aujourd\'hui.', 'On ne t\'oubliera pas.'],
    travail: ['Encore une pierre.', 'Ça tient. Suivant.', 'Passe-moi le marteau.', 'Doucement avec la poutre.'], recolte: ['Belle veine, par ici.', 'Avec ça, on tiendra la semaine.', 'Celui-là est mûr.', 'Attention à la tête !'],
    salut: ['Salut, toi.', 'Bien dormi ?', 'Tiens, te voilà.', 'Belle journée, non ?'], monstre: ['Mort... aux murs...', 'Chair...', 'La ville... brûlera.', 'À genoux.'], enfant: ['Attrape-moi !', 'Même pas mal !', 'Raconte encore !', 'Regarde ce que j\'ai trouvé !', 'Hi hi hi !']
  };
  var EFF = { coup: 3, mal: 3, mort: 1, rire: 1 };
  function norm(t) { return t.toLowerCase().replace(/[^a-zà-ÿœ0-9]+/g, ' ').trim(); }
  // une voix par personne : timbre et hauteur ne changent plus, sauf avec l'âge
  function cast(p) {
    if (p.isMob) return { g: ['m'], r: VS.clamp(1.12 - ((p.D && p.D.mass || 1) - 1) * 0.07, 0.72, 1.2) };
    if (p.parents && p.years == null && S.kids.indexOf(p) >= 0) return { g: ['k', 'f'], r: p._vr = p._vr || VS.rand(0.95, 1.1), lift: 1.24 };
    var f = p.morph && p.morph.f, old = VS.yearsOf && p.morph && VS.yearsOf(p) >= 58; p._vr = p._vr || VS.rand(f ? 0.95 : 0.89, 1.07); p._vf = p._vf || pick(['f', 'f2']);
    return { g: f ? (old ? ['ef', p._vf] : [p._vf, 'ef']) : (old ? ['eh', 'h'] : ['h', 'eh']), r: p._vr * (p.monster ? 0.7 : 1) };
  }
  // la phrase entière si elle existe, sinon les plus longs morceaux connus, dans l'ordre
  function pieces(v, txt) {
    var t = norm(txt), i, j; for (i = 0; i < v.g.length; i++) if (DATA[v.g[i]] && DATA[v.g[i]][t]) return [[v.g[i], t]];
    var w = t.split(' '), bank = DATA[v.g[0]] || {}, out = [], n = 0; if (w.length < 3) return out;
    for (i = 0; i < w.length;) { for (j = Math.min(w.length, i + MAXK); j > i; j--) { var k = w.slice(i, j).join(' '); if (bank[k]) { out.push([v.g[0], k]); n += j - i; break; } } i = j > i ? j : i + 1; } return n > w.length * 0.6 ? out : [];
  }
  function load(g, k) { var id = g + k; if (buf[id]) return buf[id]; var s = atob(DATA[g][k][1]), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return (buf[id] = new Promise(function (ok, no) { VS.audio().ac.decodeAudioData(a.buffer, ok, no); })); }
  // place le son dans l'espace : plus loin, plus sourd ; à gauche ou à droite selon la caméra
  function place(p, near) { var v = VS.view, dx = p.x - v.x, dz = p.z - v.z, d = Math.hypot(dx, dz), side = dx * Math.cos(v.yaw) - dz * Math.sin(v.yaw), e = near ? 0 : d + Math.max(0, v.dist - 22) * 0.7; return { g: near ? 1 : Math.pow(Math.max(0, 1 - e / 52), 1.6), pan: VS.clamp(side / (v.dist * 0.7 + 8), -0.8, 0.8), lp: 9000 - Math.min(7600, e * 190) }; }
  function on() { var a = VS.audio(); return a && !VS.muted && !VS.silent && (VS.speed || 1) <= 2 && VS.speed !== 0 && !document.hidden ? a : null; }
  function play(p, list, v, gain, near) {
    var a = on(); if (!a || !list.length) return 0; var q = place(p, near); if (q.g < 0.03) return 0;
    var G = a.ac.createGain(), L = a.ac.createBiquadFilter(), P = a.ac.createStereoPanner ? a.ac.createStereoPanner() : null, me = { p: p, src: [], out: G }; G.gain.value = gain * q.g; L.type = 'lowpass'; L.frequency.value = q.lp; L.connect(G); if (P) { P.pan.value = q.pan; G.connect(P); P.connect(a.master); } else G.connect(a.master);
    var tot = 0, rate = v.r; list.forEach(function (l) { tot += DATA[l[0]][l[1]][0] / (rate * (l[0] === 'f' && v.lift || 1)) + 0.12; });
    live.push(me); Promise.all(list.map(function (l) { return load(l[0], l[1]); })).then(function (bs) { var t = a.ac.currentTime + 0.02; if (me.cut) return; bs.forEach(function (b, i) { var s = a.ac.createBufferSource(), r = rate * (list[i][0] === 'f' && v.lift || 1); s.buffer = b; s.playbackRate.value = r; s.connect(L); s.start(t); t += b.duration / r + 0.08; me.src.push(s); }); }).catch(function () { /* un son illisible reste muet */ });
    setTimeout(function () { var i = live.indexOf(me); if (i >= 0) live.splice(i, 1); G.disconnect(); if (P) P.disconnect(); }, tot * 1000 + 900); me.end = performance.now() + tot * 1000; return tot;
  }
  function hush(p) { live.forEach(function (l) { if (!p || l.p === p) { l.cut = true; l.src.forEach(function (s) { try { s.stop(); } catch (e) { /* pas encore lancé */ } }); } }); }
  VS.hush = hush; VS.voiceParts = function (g, t) { return pieces({ g: g }, t); };
  // dit une réplique ; renvoie sa durée en secondes (0 si muet)
  VS.voice = function (p, txt, near) { if (!on()) return 0; var v = cast(p), l = pieces(v, txt); if (!l.length) return 0; hush(); var d = play(p, l, v, p.isMob ? 1.9 : 2, near); if (d) { busy = performance.now() + d * 1000; if (!p.isMob && p.chat != null) p.chat = Math.max(p.chat, d); } return d; };
  // cris d'effort, de douleur, rires : courts, jamais tous à la fois
  VS.effort = function (p, kind) {
    var now = performance.now(); if (!on() || now - lastE < 170 || now - (p._ve || 0) < 900 || S.kids.indexOf(p) >= 0) return; var v = cast(p), k = p.isMob ? '#cri' + (Math.random() * 6 | 0) : '#' + kind + (Math.random() * EFF[kind] | 0), g = v.g.filter(function (q) { return DATA[q] && DATA[q][k]; })[0]; if (!g) return;
    lastE = now; p._ve = now; play(p, [[g, k]], { r: v.r * VS.rand(0.93, 1.08) * (p.isMob && kind === 'mort' ? 0.8 : 1) }, p.isMob ? (kind === 'coup' ? 1.3 : 1.9) : kind === 'coup' ? 0.9 : 1.2);
  };
  // apostrophes spontanées : une à la fois, espacées, et sous-titrées comme le reste
  VS.bark = function (p, kind, chance) { if (!p || !on() || Math.random() > (chance || 1) || performance.now() < busy + 2600 || VS.cine.on || Math.hypot(p.x - VS.view.x, p.z - VS.view.z) > 34 || VS.view.dist > 55) return; VS.say(p, pick(BARK[kind]), 2.4); };

  // ---------- branchements ----------
  var strike = VS.strike; VS.strike = function (a, dmg, x, z, f) { strike(a, dmg, x, z, f); if (VS.silent) return; if (a.hp <= 0) VS.effort(a, 'mort'); else if (dmg > a.maxHp * 0.06 && Math.random() < 0.6) { VS.effort(a, 'mal'); if (!a.isMob && a.hp < a.maxHp * 0.35) VS.bark(a, 'blesse', 0.35); } };
  VS.stepVoices = function (dt) {
    if (VS.silent || !VS.audio()) return; var w = C.wave; if (VS.muted || VS.speed === 0) hush();
    if (!w !== !wave) VS.bark(near(C.alive().filter(function (p) { return !p.away; })), w ? 'alerte' : wave.deaths ? 'perte' : 'gagne'); wave = w;
    if (w) { if (Math.random() < dt * 0.05) VS.bark(near(S.mobs.filter(function (m) { return !m.dead && (m.boss || m.D.mass > 1.5 || m.k === 'gobelin'); })), 'monstre'); return; }
    if (Math.random() < dt * 0.09) { var p = near(S.people.filter(function (q) { return !q.dead && !q.away && q.task && /^(build|gather|talk)$/.test(q.task.k) && !q.spd; })); if (p) VS.bark(p, p.task.k === 'build' ? 'travail' : p.task.k === 'gather' ? 'recolte' : 'salut'); }
    if (Math.random() < dt * 0.05 && S.kids.length) VS.bark(near(S.kids), 'enfant');
  };
  function near(l) { var v = VS.view, c = l.filter(function (p) { return Math.hypot(p.x - v.x, p.z - v.z) < 32; }); return c.length ? pick(c) : null; }
})();
