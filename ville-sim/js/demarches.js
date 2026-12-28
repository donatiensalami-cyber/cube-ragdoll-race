// Ville Sim — les démarches : le caractère se lit dans le corps. Chaque trait a son pas, son port de tête, ses mains et ses attitudes au repos.
// Le premier trait domine, le second le nuance ; en plein combat il n'en reste qu'une trace.
(function () {
  'use strict';
  var VS = window.VS, T = THREE, clamp = VS.clamp, lerp = VS.lerp, TAU = Math.PI * 2;
  function sm(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function pulse(t, every, dur, off) { var u = ((t + (off || 0)) % every) / dur; return u < 1 ? sm(Math.min(u, 1 - u) * 5) : 0; } // 0..1, un geste de temps en temps

  // ---------- où poser les mains : [os, x, y, z] côté gauche (miroir à droite), puis direction du coude ----------
  var H = {
    hanches: ['hips', 0.215, 0.1, 0.02, [1, -0.1, -0.7]], poches: ['hips', 0.185, -0.02, 0.05, [0.7, -0.2, -1]], jointes: ['hips', 0.045, 0.03, 0.2, [0.9, -0.5, -0.4]], dos: ['hips', 0.05, 0.12, -0.18, [1, -0.2, -0.6]],
    poitrine: ['chest', 0.04, 0.02, 0.2, [0.5, -1, -0.1]], coeur: ['chest', -0.03, 0.08, 0.17, [0.8, -0.8, 0]], frotte: ['chest', 0.045, -0.06, 0.25, [0.8, -0.8, 0]], croiseG: ['chest', -0.05, 0.02, 0.16, [0.9, -0.8, 0.2]], croiseD: ['chest', -0.035, -0.04, 0.2, [0.9, -0.8, 0.2]],
    nuque: ['head', 0.07, 0.1, -0.13, [1, 0.5, 0.1]], menton: ['head', 0.02, -0.02, 0.15, [0.4, -1, 0.1]], front: ['head', 0.05, 0.2, 0.14, [0.9, 0, 0.3]], salut: ['chest', 0.3, 0.42, 0.14, [1, -0.6, 0]], tend: ['chest', 0.1, 0.12, 0.5, [0.4, -1, 0]], ouvre: ['chest', 0.36, -0.02, 0.26, [0.6, -1, -0.2]]
  };

  // p : réglages de la foulée (multiplicateurs), body(r, m, run, ph, t) : le corps en mouvement et à l'arrêt, hands(t, m, run) : mains posées
  var D = {
    // le héros : poitrine ouverte, menton haut, grandes foulées qui rebondissent, poings qui poussent l'air
    courageux: { p: { hunch: 0.3, runAt: 4.6, stride: 1.16, bounce: 1.55, arms: 1.35, elbow: 0.75, out: 0.05, lift: 1.25, sway: 0.75 }, chat: 1.3,
      body: function (r, m, run, ph, t) { r.add('hips', -0.03, 0, 0); r.add('spine', -0.09 + 0.07 * m); r.add('chest', -0.15 + 0.04 * m, -Math.cos(ph) * 0.1 * m, 0); r.add('head', 0.1 - 0.05 * m, 0, 0); r.o[1] += 0.012 + Math.max(0, -Math.cos(ph * 2)) * 0.03 * m; r.o[2] += 0.03 * m; },
      hands: function (t, m) { if (m < 0.3) return { L: H.hanches, R: H.hanches }; } },
    // le peureux : tassé, petits pas pressés, mains ramenées contre soi, coups d'œil derrière lui
    peureux: { p: { runAt: 5.2, stride: 0.66, bounce: 0.6, arms: 0.5, elbow: 0.6, out: -0.02, lift: 0.75, sway: 0.5, narrow: 1.5 }, chat: 0.5,
      body: function (r, m, run, ph, t) { var g = pulse(t, 4.3, 1.3, r.k0), sd = Math.sin(Math.floor((t + r.k0) / 4.3) * 5) > 0 ? 1 : -1, tr = Math.sin(t * 31) * 0.012 * (1 - m); r.o[1] -= 0.045; r.add('spine', 0.16, g * sd * 0.2, tr); r.add('chest', 0.14, g * sd * 0.35, tr); r.add('head', -0.14 + g * 0.05, g * sd * 0.75, sd * 0.06 + tr); },
      hands: function (t, m, run) { if (run < 0.75) return { L: [H.poitrine, 0, Math.sin(t * 9) * 0.008, 0], R: [H.poitrine, 0.01, -0.05 - Math.sin(t * 9) * 0.008, 0.02] }; } },
    // le travailleur : penché en avant, cadence serrée, bras courts et utiles
    travailleur: { p: { runAt: 4.8, stride: 0.94, bounce: 0.7, arms: 0.95, elbow: 0.95, out: 0, lift: 0.95, sway: 0.5 }, chat: 0.9,
      body: function (r, m, run, ph, t) { r.add('hips', 0.05 * m); r.add('spine', 0.1 * m); r.add('chest', 0.07 * m, Math.cos(ph) * 0.06 * m); r.add('head', -0.12 * m); r.o[2] += 0.05 * m; if (m < 0.3) { var g = pulse(t, 7, 1.9, r.k0); r.add('head', g * 0.12); r.add('spine', 0.04); } },
      hands: function (t, m, run, k) { if (m > 0.3) return; var g = pulse(t, 7, 1.9, k); return { L: H.hanches, R: g > 0.05 ? [H.front, Math.sin(t * 5) * 0.04, 0, 0] : null }; } },
    // le flemmard : dos rond, bras qui pendent, pieds traînés ; puis il se voit en retard et trottine, main tendue, pour rattraper
    paresseux: { p: { runAt: 7, stride: 0.8, bounce: 0.7, arms: 0.55, elbow: 0.08, out: 0.02, lift: 0.4, sway: 1.7, roll: 0.5 }, chat: 0.6,
      body: function (r, m, run, ph, t) {
        var u = r.hurry || 0, l = 1 - u, y = pulse(t, 11, 2.6, r.k0) * (1 - m); r.o[1] -= 0.035 * l; r.add('hips', -0.05 * l * m, 0, (1 - m) * 0.1); r.add('spine', 0.17 * l + 0.2 * u, 0, -(1 - m) * 0.06); r.add('chest', 0.2 * l + 0.16 * u, 0, -(1 - m) * 0.07 + Math.sin(ph) * 0.05 * m); r.add('head', -0.16 * l - 0.36 * u + Math.sin(ph) * 0.05 * m * l, 0, 0.12 * l);
        r.add('armUL', -0.2 * l, 0, 0); r.add('armUR', -0.2 * l, 0, 0); r.add('armLL', 0.1 * l - 0.5 * u); r.add('armLR', 0.1 * l - 0.5 * u); if (u) { r.o[2] += 0.1 * u; r.o[1] += Math.abs(Math.sin(ph)) * 0.05 * u; r.o[0] += Math.sin(ph) * 0.05 * u; } if (y) { r.add('chest', -0.4 * y); r.add('head', -0.32 * y); r.add('spine', -0.2 * y); }
      },
      hands: function (t, m, run, k, u) { if (u > 0.3) return { R: [H.tend, 0, Math.sin(t * 9) * 0.05, Math.sin(t * 7) * 0.03] }; if (m < 0.3) { if (pulse(t, 11, 2.6, k) > 0.05) return { L: H.nuque, R: H.nuque }; return { R: H.poches }; } } },
    // le sociable : pas dansant, regarde tout le monde, salue de la main
    sociable: { p: { runAt: 5.6, stride: 1, bounce: 1.6, arms: 1.15, elbow: 0.35, out: 0.08, lift: 1.1, sway: 1.6 }, chat: 1.35,
      body: function (r, m, run, ph, t) { var g = Math.sin(t * 0.9 + r.k0); r.add('hips', 0, 0, Math.sin(ph) * 0.07 * m + (1 - m) * Math.sin(t * 1.3) * 0.04); r.add('chest', -0.05, g * 0.12, -Math.sin(ph) * 0.06 * m); r.add('head', -0.04, g * 0.4, Math.sin(ph) * 0.09 * m + Math.sin(t * 1.3) * 0.05); },
      hands: function (t, m, run, k) { if (pulse(t, 8, 1.8, k) > 0.05) return { R: [H.salut, Math.sin(t * 11) * 0.09, 0, 0] }; if (m < 0.3) return { L: H.ouvre, R: H.ouvre }; } },
    // le solitaire : tête basse, mains dans les poches, pas égal
    solitaire: { p: { runAt: 7.5, stride: 1.02, bounce: 0.5, arms: 0.3, elbow: 0.15, out: -0.02, lift: 0.8, sway: 0.7 }, chat: 0.35, keep: true,
      body: function (r, m, run, ph, t) { r.add('spine', 0.06); r.add('chest', 0.12); r.add('head', 0.2 - pulse(t, 9, 2, r.k0) * 0.22, (1 - m) * 0.3, 0); r.add('hips', 0, 0, (1 - m) * 0.07); },
      hands: function (t, m, run) { if (run > 0.8) return; return m > 0.3 ? { L: H.poches, R: H.poches } : { L: H.croiseG, R: H.croiseD }; } },
    // le colérique : il écrase le sol, épaules hautes, bras raides écartés
    colérique: { p: { runAt: 6, stride: 1.05, bounce: 1.15, arms: 1.05, elbow: 0.55, out: 0.24, lift: 1.45, sway: 1.35, narrow: 0.4 }, chat: 1.6,
      body: function (r, m, run, ph, t) { var st = Math.pow(Math.max(0, Math.cos(ph * 2)), 6) * m; r.o[1] -= st * 0.045; r.add('spine', 0.08); r.add('chest', 0.1, -Math.cos(ph) * 0.16 * m, Math.sin(ph) * 0.09 * m); r.add('head', 0.04 + st * 0.12, Math.cos(ph) * 0.14 * m + (1 - m) * Math.sin(t * 5) * pulse(t, 6, 1.4, r.k0) * 0.3, 0); r.add('handL', -0.35); r.add('handR', r.held ? 0 : -0.35); if (m < 0.3) r.legs[0].off[1] += Math.max(0, Math.sin(t * 13)) * 0.05 * pulse(t, 5, 2.6, r.k0 + 2); },
      hands: function (t, m) { if (m < 0.3) return { L: H.croiseG, R: H.croiseD }; } },
    // le doux : petits pas feutrés, mains jointes, tête penchée
    doux: { p: { runAt: 7.5, stride: 0.8, bounce: 0.45, arms: 0.45, elbow: 0.3, out: 0, lift: 0.7, sway: 0.6, narrow: 1.4 }, chat: 0.7,
      body: function (r, m, run, ph, t) { r.add('spine', 0.02, 0, Math.sin(t * 0.8) * 0.025); r.add('chest', 0.04); r.add('head', 0.07, Math.sin(t * 0.5) * 0.12, 0.13 + Math.sin(t * 0.8) * 0.05); },
      hands: function (t, m, run) { if (run < 0.6) return { L: H.jointes, R: [H.jointes, 0.02, -0.02, 0.03] }; } },
    // le généreux : ample et ouvert, paumes offertes
    généreux: { p: { hunch: 0.5, runAt: 6.4, stride: 1.04, bounce: 1, arms: 1.1, elbow: 0.2, out: 0.2, lift: 1, sway: 1.45 }, chat: 1.25,
      body: function (r, m, run, ph, t) { r.add('spine', -0.05); r.add('chest', -0.1, 0, Math.sin(ph) * 0.04 * m); r.add('head', 0.03, Math.sin(t * 0.6 + r.k0) * 0.2, 0.05); r.add('armUL', 0, 0.35 * m, 0); r.add('armUR', 0, -0.35 * m, 0); },
      hands: function (t, m, run, k) { if (m < 0.3) return pulse(t, 8, 3.4, k) > 0.05 ? { R: H.coeur } : { L: H.ouvre, R: H.ouvre }; } },
    // le cupide : courbé, pas de chat, se frotte les mains, regards en coin
    cupide: { p: { runAt: 6.5, stride: 0.78, bounce: 0.4, arms: 0.5, elbow: 0.8, out: 0, lift: 1.2, sway: 0.9, narrow: 1.6 }, chat: 0.8, keep: true,
      body: function (r, m, run, ph, t) { var q = Math.sin(t * 0.7 + r.k0), lk = q > 0.35 ? 1 : q < -0.35 ? -1 : 0; r.o[1] -= 0.05; r.add('spine', 0.15); r.add('chest', 0.2, lk * 0.1); r.add('head', -0.24, lk * 0.5, lk * 0.06); },
      hands: function (t, m, run) { if (run < 0.7) { var g = Math.sin(t * 7) * 0.035; return { L: [H.frotte, 0, g, 0], R: [H.frotte, 0, -g, 0.01] }; } } },
    // le loyal : droit comme un piquet, il marche au pas
    loyal: { p: { hunch: 0.15, runAt: 7.5, stride: 1.04, bounce: 0.75, arms: 1.25, elbow: 0.04, out: -0.02, lift: 1.3, sway: 0.25 }, chat: 0.6,
      body: function (r, m, run, ph, t) { r.add('hips', -0.03); r.add('spine', -0.07); r.add('chest', -0.08); r.add('head', 0.1, -r.b.head.t[1] * 0.75, 0); r.o[1] += 0.01; },
      hands: function (t, m) { if (m < 0.3) return { L: H.dos, R: [H.dos, 0.03, -0.03, -0.02] }; } },
    // le rêveur : il flotte, nez en l'air, et le corps suit avec du retard
    rêveur: { p: { runAt: 7, stride: 1.08, bounce: 1.3, arms: 0.8, elbow: 0.12, out: 0.1, lift: 0.85, sway: 1.8 }, chat: 0.8,
      body: function (r, m, run, ph, t) { var w = Math.sin(t * 0.8 + r.k0), up = 0.5 + 0.5 * Math.sin(t * 0.35 + r.k0); r.add('spine', -0.05, 0, w * 0.09); r.add('chest', -0.08, w * 0.15, w * 0.07); r.add('head', -0.14 - up * 0.22, w * 0.35, w * 0.14); r.add('armUL', 0, 0, 0.08 + Math.sin(t * 1.1) * 0.07); r.add('armUR', 0, 0, -0.08 - Math.sin(t * 1.1 + 1) * 0.07); r.o[0] += w * 0.05; },
      hands: function (t, m, run, k) { if (m < 0.3) return pulse(t, 13, 8, k) > 0.05 ? { R: H.menton, L: H.croiseG } : null; } },
    // les enfants sautillent, bras en balancier
    enfant: { p: { stride: 0.95, bounce: 2, arms: 1.4, elbow: 0.3, out: 0.3, lift: 1.5, sway: 1.7 }, chat: 1,
      body: function (r, m, run, ph, t) { r.o[1] += Math.abs(Math.sin(ph)) * 0.07 * m; r.add('head', -0.08, Math.sin(t * 1.4 + r.k0) * 0.3, Math.sin(ph) * 0.1 * m); } }
  };
  VS.DEMARCHES = D;

  // ---------- main posée : deux os vers un point du corps, fondu avec le geste en cours ----------
  var tg = new T.Vector3(), se = new T.Vector3(), di = new T.Vector3(), hi = new T.Vector3(), a = new T.Vector3(), el = new T.Vector3(), qa = new T.Quaternion(), qi = new T.Quaternion(), ID = new T.Quaternion();
  function aim(b, child, dir, w) { qa.setFromUnitVectors(a.copy(child.off).applyQuaternion(b.par.mq).normalize(), dir); b.mq.multiplyQuaternions(qa, b.par.mq); qi.copy(b.par.mq).invert().multiply(b.mq); b.g.quaternion.slerp(qi, w); set(b); }
  function set(b) { b.mq.multiplyQuaternions(b.par.mq, b.g.quaternion); b.mp.copy(b.off).applyQuaternion(b.par.mq).add(b.par.mp); }
  function reach(r, k, h) {
    var sd = k === 'L' ? 1 : -1, U = r.b['armU' + k], L = r.b['armL' + k], W = r.b['hand' + k], B = r.b[h.b], w = sm(h.w), l1 = L.off.length(), l2 = W.off.length();
    set(U); tg.set(h.x * sd, h.y, h.z).applyQuaternion(B.mq).add(B.mp); se.copy(tg).sub(U.mp); var d = clamp(se.length(), 0.06, (l1 + l2) * 0.99); se.normalize();
    hi.set(h.e[0] * sd, h.e[1], h.e[2]).applyQuaternion(r.b.chest.mq); hi.addScaledVector(se, -hi.dot(se)).normalize(); var ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    el.copy(se).multiplyScalar(ca * l1).addScaledVector(hi, Math.sqrt(1 - ca * ca) * l1); di.copy(el).normalize(); aim(U, L, di, w); set(L); di.copy(tg).sub(L.mp).normalize(); aim(L, W, di, w); W.g.quaternion.slerp(ID, w * 0.7); set(W);
  }
  function late(r, st, dt) {
    var h = r.want || {}; ['L', 'R'].forEach(function (k) {
      var q = r.ik[k], n = h[k], c = q.src, base = n && (n[0] instanceof Array ? n[0] : n), dx = n && base !== n ? n : null;
      if (base && (!c || c === base || q.w < 0.04)) { if (c !== base) { q.src = base; q.b = base[0]; q.x = base[1]; q.y = base[2]; q.z = base[3]; q.e = base[4]; } var f = Math.min(1, dt * 14), z = base[3] + (base[0] === 'hips' && base[3] > 0 ? r.fat : base[0] === 'chest' ? r.fat * 0.5 : 0); q.x += (base[1] + (dx ? dx[1] : 0) - q.x) * f; q.y += (base[2] + (dx ? dx[2] : 0) - q.y) * f; q.z += (z + (dx ? dx[3] : 0) - q.z) * f; q.w = Math.min(1, q.w + dt * 3.2); } else q.w = Math.max(0, q.w - dt * 4.5);
      if (q.w > 0.01 && q.src) reach(r, k, q);
    });
  }

  // ---------- on habille le squelette d'un caractère ----------
  var KEY = ['stride', 'bounce', 'sway'];
  function mix(k, d, w) { return 1 + ((d.p[k] == null ? 1 : d.p[k]) - 1) * w; }
  VS.temper = function (r, l) { // l = traits, du dominant au mineur
    var id = l.join('+'); if (r._tid === id && r._tdef === r.def) return; var P = r.def.p; if (!P || r.def.bones.length < 12) return; r._tid = id; r._tdef = r.def; var A = D[l[0]], b = l[1] && D[l[1]], g = r.morph.gait; if (!A) return; r.k0 = r.k0 || Math.random() * 20;
    r.fat = r.morph.fat * 0.09; r.ik = { L: { w: 0 }, R: { w: 0 } }; if (!P._o) P._o = { stride: P.stride, bounce: P.bounce, sway: P.sway, armOut: P.armOut, hunch: P.hunch };
    KEY.forEach(function (k) { P[k] = lerp(P._o[k], 1, 0.45) * mix(k, A, 1) * (b ? mix(k, b, 0.3) : 1); }); P.armK = A.p.arms * (b ? mix('arms', b, 0.3) : 1); P.elbow = A.p.elbow + (b ? (b.p.elbow - A.p.elbow) * 0.2 : 0); P.armOut = P._o.armOut + A.p.out; P.lift = A.p.lift; P.narrow = A.p.narrow; P.roll = A.p.roll; P.runAt = A.p.runAt; P.hunch = P._o.hunch * (A.p.hunch == null ? 1 : A.p.hunch); P.chatK = A.chat;
    P.more = function (r, st, m, c, s, t) {
      var ph = r.ph * TAU, busy = st.work || st.pray || st.carry || st.cheer || r.up > 0, w = busy ? 0.15 : st.combat ? 0.35 : st.sit ? 0.4 : 1; r.tw = r.tw == null ? w : r.tw + (w - r.tw) * 0.08; r.hurry = (r.hurry || 0) + ((st.hurry ? 1 : 0) - (r.hurry || 0)) * 0.08;
      layer(r, A, r.tw, m, ph, t); if (b) layer(r, b, r.tw * 0.28, m, ph, t);
      var h = null; if (!busy && !st.combat && !st.sit && !st.guard && !r.two && !r.atk && !(r.stun > 0) && !(st.chat && !A.keep) && A.hands) h = A.hands(t, m, r.run, r.k0, r.hurry); if (h && (r.held || st.light)) h = { L: st.light ? null : h.L, R: r.held ? null : h.R }; r.want = h;
    };
    r.def.late = late;
  };
  // une couche de caractère, dosée : on mesure ce que le trait ajoute et on n'en garde que la part voulue
  function layer(r, d, w, m, ph, t) {
    if (w < 0.02) return; var i, n, B = r.bones, L = r.legs, o0 = r.o[0], o1 = r.o[1], o2 = r.o[2]; for (i = 0; i < B.length; i++) { n = B[i]; n.q0 = n.t[0]; n.q1 = n.t[1]; n.q2 = n.t[2]; } var f = L[0] ? L[0].off[1] : 0;
    d.body(r, m, r.run, ph, t); if (w > 0.98) return; for (i = 0; i < B.length; i++) { n = B[i]; n.t[0] = lerp(n.q0, n.t[0], w); n.t[1] = lerp(n.q1, n.t[1], w); n.t[2] = lerp(n.q2, n.t[2], w); } r.o[0] = lerp(o0, r.o[0], w); r.o[1] = lerp(o1, r.o[1], w); r.o[2] = lerp(o2, r.o[2], w); if (L[0]) L[0].off[1] = lerp(f, L[0].off[1], w);
  }

  // ---------- le rythme : même vitesse en moyenne, mais chacun la sienne ----------
  VS.allure = function (p) {
    var t = VS.S.t + p.id * 3.7, k = p.traits[0]; p.hurry = false;
    if (k === 'paresseux') { var u = t % 7.5; if (u > 5) { p.hurry = true; return 1.75; } return 0.76; }
    if (k === 'peureux') return t % 4.3 < 1.2 ? 0.7 : 1.14; if (k === 'rêveur') return 0.95 + 0.2 * Math.sin(t * 0.7); if (k === 'courageux') return 1.07; if (k === 'colérique') return 1.06; if (k === 'doux') return 0.93; return 1;
  };
})();
