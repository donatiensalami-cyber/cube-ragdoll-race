// Ville Sim — les humains : une morphologie par personne (carrure, âge, visage, coiffure, démarche), vêtements cousus sur le corps, armes, gestes.
(function () {
  'use strict';
  var VS = window.VS, M = VS.M, sh = VS.shade, TAU = Math.PI * 2;

  // ---------- morphologie ----------
  VS.makeMorph = function (o) {
    o = o || {}; var seed = o.seed || (Math.random() * 1e9) | 0, r = VS.rng(seed), f = r() < 0.5, type = r.pick(['sec', 'sec', 'athlete', 'athlete', 'trapu', 'rond', 'grand']);
    if (o.f != null) f = o.f; var m = { seed: seed, f: f, type: type, h: r(0.94, 1.05) * (f ? 0.96 : 1), mu: r(0.92, 1.06), fat: r(0.05, 0.25), sh: r(0.178, 0.2), hip: r(0.088, 0.098), leg: r(0.97, 1.03), age: r() < 0.22 ? r(0.6, 1) : r(0, 0.45) };
    if (type === 'sec') { m.mu *= 0.86; m.fat = 0; m.sh -= 0.012; } if (type === 'athlete') { m.mu *= 1.12; m.sh += 0.016; m.fat = 0.02; }
    if (type === 'trapu') { m.h *= 0.92; m.mu *= 1.26; m.sh += 0.024; m.fat = r(0.2, 0.4); m.leg *= 0.95; } if (type === 'rond') { m.fat = r(0.65, 1); m.mu *= 1.08; m.h *= 0.97; m.hip += 0.014; } if (type === 'grand') { m.h *= 1.08; m.mu *= 0.95; m.leg *= 1.05; }
    if (f) { m.sh -= 0.016; m.hip += 0.007; m.mu *= 0.92; }
    m.head = r(1.13, 1.2); m.face = { jaw: r(0.82, 1.14) * (f ? 0.9 : 1.05), long: r(0.95, 1.08), nose: r(0.75, 1.45), noseW: r(0.8, 1.35), hook: r(-0.3, 1), brow: r(0.4, 1.2) * (f ? 0.6 : 1), cheek: r(0.9, 1.12), ear: r(0.85, 1.4), eye: r(0.92, 1.12), iris: r.pick([0x3a2413, 0x4a3018, 0x2c4a5c, 0x3e5a38, 0x5a6a70, 0x23160e]), lip: r(0.8, 1.3) };
    m.hair = m.age > 0.75 && !f ? r.pick([4, 0, 4, 6]) : f ? r.pick([1, 2, 3, 7, 5, 6]) : r.pick([0, 0, 6, 6, 5, 3, 8, 4]);
    m.beard = f ? 0 : r.pick([0, 1, 2, 2, 3, 4, 5]); m.skirt = f && r() < 0.45; m.scar = r() < 0.25; m.grey = m.age > 0.6;
    m.gait = { sway: r(0.7, 1.7), stride: r(0.88, 1.08), arms: r(0.7, 1.35), bounce: r(0.6, 1.5), hunch: 0.05 + m.age * 0.22 + (type === 'grand' ? 0.08 : 0) + r(0, 0.08), loose: r(0.8, 1.25) };
    if (type === 'rond') m.gait.sway *= 1.35;
    if (o.kid) { m.kid = true; m.head = 1.62; m.mu = 0.95; m.fat = 0.15; m.sh = 0.15; m.leg = 0.88; m.beard = 0; m.age = 0; m.grey = false; m.h = 1; m.gait.bounce = 1.8; m.gait.hunch = 0; if (m.hair === 4) m.hair = 6; }
    return m;
  };

  function humanDef(m, fur) {
    var g = m.gait, lg = m.leg, hy = 0.93 * lg, k = 1.25 - g.loose * 0.25, dy = hy - 0.93, s = m.sh, ax = s - 0.006, B = [];
    function b(n, p, x, y, z, o) { B.push([n, p, x, y, z, o]); }
    b('hips', null, 0, hy, 0, { w: 11, z: 0.42, g: -0.7 });
    b('spine', 'hips', 0, 1.07 + dy, -0.01, { w: 10.5 * k, z: 0.36, g: -0.55 }); b('chest', 'spine', 0, 1.22 + dy, -0.01, { w: 10.5 * k, z: 0.34, g: -0.5 });
    b('head', 'chest', 0, 1.5 + dy, 0, { w: 9.5 * k, z: 0.3, g: -0.9, lag: 0.5 });
    if (m.fat > 0.3) b('belly', 'spine', 0, 1.1 + dy, 0.05, { w: 15, z: 0.16, lag: 0.9, g: -0.5 });
    [['L', 1], ['R', -1]].forEach(function (q) {
      var S = q[0], x = q[1];
      b('armU' + S, 'chest', x * ax, 1.425 + dy, -0.01, { w: 8 * k, z: 0.24, g: 1.5, lag: 0.55 }); b('armL' + S, 'armU' + S, x * (ax + 0.018), 1.16 + dy, -0.015, { w: 8.5 * k, z: 0.22, g: 1.7, lag: 0.6, lim: [-2.55, 0.05] }); b('hand' + S, 'armL' + S, x * (ax + 0.02), 0.915 + dy, 0.005, { w: 10, z: 0.2, g: 1.2, lag: 0.6 });
      b('legU' + S, 'hips', x * m.hip, hy - 0.03, 0); b('legL' + S, 'legU' + S, x * (m.hip + 0.004), 0.49 * lg, 0.012, { lim: [-0.02, 2.5] }); b('foot' + S, 'legL' + S, x * (m.hip + 0.006), 0.085, -0.02, { w: 14, z: 0.4 });
    });
    if (!fur) { b('hair', 'head', 0, 1.62 + dy, -0.1, { w: 7, z: 0.18, g: 2.4, lag: 1.1 }); b('coat', 'hips', 0, hy + 0.04, -0.1, { w: 6.5, z: 0.2, g: 2.4, lag: 0.9, lim: [-0.15, 1.3] }); }
    var u = m.mu;
    return {
      bones: B, dy: dy, pose: VS.poseBiped, attacks: ['jab', 'cross', 'kick'], atk: fur ? BEASTLY : MOVES, geo: null,
      legs: [{ s: 'L', u: 'legUL', l: 'legLL', f: 'footL', ph: 0, x: m.hip + 0.025 }, { s: 'R', u: 'legUR', l: 'legLR', f: 'footR', ph: 0.5, x: -m.hip - 0.025 }],
      p: { sway: g.sway, stride: g.stride, arms: g.arms, bounce: g.bounce, hunch: g.hunch + (fur ? 0.3 : 0), armOut: 0.07 + m.fat * 0.14 + (m.mu > 1.15 ? 0.07 : 0), soft: 1, beast: fur },
      doll: [['hips', [0.15, 0.09, 0.1], [0, 0.02, 0], 6], ['chest', [0.17, 0.15, 0.1], [0, 0.1, 0], 8, 'hips'], ['head', [0.1, 0.13, 0.11], [0, 0.15, 0.01], 3, 'chest'],
        ['armUL', [0.05 * u, 0.13, 0.05 * u], [0, -0.13, 0], 1.3, 'chest'], ['armLL', [0.042, 0.15, 0.042], [0, -0.15, 0], 1.1, 'armUL'], ['armUR', [0.05 * u, 0.13, 0.05 * u], [0, -0.13, 0], 1.3, 'chest'], ['armLR', [0.042, 0.15, 0.042], [0, -0.15, 0], 1.1, 'armUR'],
        ['legUL', [0.075, 0.2, 0.075], [0, -0.2, 0], 3, 'hips'], ['legLL', [0.06, 0.22, 0.07], [0, -0.21, 0.01], 2.4, 'legUL'], ['legUR', [0.075, 0.2, 0.075], [0, -0.2, 0], 3, 'hips'], ['legLR', [0.06, 0.22, 0.07], [0, -0.21, 0.01], 2.4, 'legUR']]
    };
  }

  // ---------- gestes de combat : chaque frappe part des appuis et du bassin ----------
  // trois temps : armé, impact, accompagnement ; o = bassin, fL/fR = pas
  var MOVES = VS.MOVES = {
    slash: { alt: false, k: [
      { o: [-0.04, -0.09, -0.16], hips: [-0.05, -0.5, -0.05], spine: [-0.08, -0.3, 0.06], chest: [-0.18, -0.55, 0.12], head: [0.05, 0.85, 0], armUR: [-2.45, 0, -0.75], armLR: [-1.35, 0, 0], handR: [-0.35, 0, 0], armUL: [-0.8, 0, 0.45], armLL: [-1.1, 0, 0], fR: [-0.06, 0, -0.24], fL: [0.03, 0, 0.1] },
      { o: [0.05, -0.17, 0.34], hips: [0.14, 0.4, 0.06], spine: [0.22, 0.25, -0.05], chest: [0.3, 0.5, -0.12], head: [-0.25, -0.65, 0], armUR: [-1.35, 0, 0.2], armLR: [-0.12, 0, 0], handR: [0.5, 0, 0], armUL: [0.6, 0, 0.7], armLL: [-0.8, 0, 0], fL: [0.05, 0, 0.44], fR: [-0.04, 0, -0.26] },
      { o: [0.08, -0.21, 0.36], hips: [0.18, 0.62, 0.08], spine: [0.26, 0.35, -0.08], chest: [0.42, 0.75, -0.2], head: [-0.3, -0.9, 0], armUR: [-0.55, 0, 0.75], armLR: [-0.35, 0, 0], handR: [0.6, 0, 0], armUL: [0.75, 0, 0.6], armLL: [-0.5, 0, 0], fL: [0.05, 0, 0.44], fR: [-0.04, 0.03, -0.2] }] },
    revers: { k: [
      { o: [0.08, -0.12, -0.1], hips: [0.02, 0.6, 0.05], spine: [0.1, 0.35, 0], chest: [0.12, 0.65, -0.1], head: [0, -0.9, 0], armUR: [-0.9, 0, 0.95], armLR: [-1.3, 0, 0], handR: [0.2, 0, 0], armUL: [-0.5, 0, 0.5], armLL: [-1.3, 0, 0], fL: [0, 0, 0.1], fR: [0, 0, 0.05] },
      { o: [-0.06, -0.13, 0.3], hips: [0.08, -0.35, -0.05], spine: [0.1, -0.25, 0], chest: [0.1, -0.5, 0.1], head: [-0.1, 0.6, 0], armUR: [-1.45, 0, -0.75], armLR: [-0.1, 0, 0], handR: [0.3, 0, 0], armUL: [0.3, 0, 0.8], armLL: [-0.7, 0, 0], fR: [-0.04, 0, 0.5], fL: [0, 0, -0.15] },
      { o: [-0.1, -0.1, 0.3], hips: [0.04, -0.6, -0.08], spine: [0.02, -0.4, 0.05], chest: [-0.05, -0.75, 0.2], head: [-0.05, 1, 0], armUR: [-1.6, 0, -1.5], armLR: [-0.25, 0, 0], armUL: [0.4, 0, 0.7], armLL: [-0.5, 0, 0], fR: [-0.04, 0, 0.5], fL: [0, 0, -0.15] }] },
    thrust: { k: [
      { o: [-0.03, -0.14, -0.24], hips: [0, -0.55, 0], spine: [0.05, -0.25, 0], chest: [0.05, -0.45, 0.05], head: [0, 1, 0], armUR: [0.75, 0, -0.35], armLR: [-1.75, 0, 0], handR: [0.15, 0, 0], fR: [-0.05, 0, -0.28], fL: [0, 0, 0.08] },
      { o: [0, -0.24, 0.5], hips: [0.12, 0.1, 0], spine: [0.22, 0.12, 0], chest: [0.25, 0.3, 0], head: [-0.4, -0.35, 0], armUR: [-1.35, 0, 0.05], armLR: [-0.05, 0, 0], handR: [-0.35, 0, 0], fL: [0.02, 0, 0.6], fR: [-0.05, 0, -0.32] },
      { o: [0, -0.26, 0.56], hips: [0.16, 0.16, 0], spine: [0.26, 0.15, 0], chest: [0.32, 0.36, 0], head: [-0.5, -0.4, 0], armUR: [-1.42, 0, 0.1], armLR: [-0.02, 0, 0], handR: [-0.4, 0, 0], fL: [0.02, 0, 0.6], fR: [-0.05, 0.03, -0.3] }] },
    slam: { pow: 1.6, k: [
      { o: [0, 0.06, -0.14], hips: [-0.22, -0.2, 0], spine: [-0.28, -0.1, 0], chest: [-0.35, -0.2, 0], head: [0.25, 0.3, 0], armUR: [-2.95, 0.1, 0.1], armLR: [-0.95, 0, 0], handR: [-0.6, 0, 0], armUL: [-2.9, 0, 0], armLL: [-0.9, 0, 0], fR: [-0.05, 0, -0.18], fL: [0.03, 0, 0.14] },
      { o: [0, -0.34, 0.3], hips: [0.4, 0.05, 0], spine: [0.45, 0, 0], chest: [0.5, 0.1, 0], head: [-0.7, 0, 0], armUR: [-1.1, 0.1, 0.12], armLR: [-0.08, 0, 0], handR: [0.55, 0, 0], armUL: [-1.1, 0, 0], armLL: [-0.1, 0, 0], fL: [0.05, 0, 0.42], fR: [-0.06, 0, -0.12] },
      { o: [0, -0.42, 0.32], hips: [0.5, 0.08, 0], spine: [0.55, 0, 0], chest: [0.58, 0.12, 0], head: [-0.8, 0, 0], armUR: [-0.8, 0.1, 0.15], armLR: [-0.2, 0, 0], handR: [0.4, 0, 0], armUL: [-0.8, 0, 0], armLL: [-0.2, 0, 0], fL: [0.05, 0, 0.42], fR: [-0.06, 0.02, -0.06] }] },
    jab: { alt: true, k: [
      { o: [0.03, -0.08, -0.08], hips: [0, 0.3, 0], spine: [0.05, 0.15, 0], chest: [0, 0.3, 0], head: [0, -0.5, 0], armUL: [0.15, 0, 0.25], armLL: [-2.2, 0, 0], armUR: [-0.7, 0, -0.1], armLR: [-2.2, 0, 0], fL: [0, 0, 0.05] },
      { o: [0, -0.12, 0.3], hips: [0.08, -0.35, 0], spine: [0.12, -0.2, 0], chest: [0.14, -0.45, 0.05], head: [-0.15, 0.7, 0], armUL: [-1.55, 0, -0.05], armLL: [-0.03, 0, 0], armUR: [-0.5, 0, -0.3], armLR: [-2.35, 0, 0], fL: [0, 0, 0.36], fR: [0, 0, -0.1] },
      { o: [0, -0.12, 0.3], hips: [0.08, -0.4, 0], spine: [0.12, -0.2, 0], chest: [0.18, -0.5, 0.08], head: [-0.15, 0.75, 0], armUL: [-1.45, 0, -0.15], armLL: [-0.25, 0, 0], armUR: [-0.5, 0, -0.3], armLR: [-2.3, 0, 0], fL: [0, 0, 0.36], fR: [0, 0, -0.1] }] },
    cross: { k: [
      { o: [-0.05, -0.14, -0.16], hips: [0.05, -0.5, -0.04], spine: [0.1, -0.25, 0], chest: [0.05, -0.55, 0.1], head: [0, 0.9, 0], armUR: [0.55, 0, -0.5], armLR: [-2.3, 0, 0], armUL: [-1.2, 0, 0.05], armLL: [-1.5, 0, 0], fR: [-0.04, 0, -0.2] },
      { o: [0.06, -0.15, 0.4], hips: [0.14, 0.55, 0.04], spine: [0.18, 0.3, 0], chest: [0.24, 0.6, -0.12], head: [-0.2, -1, 0], armUR: [-1.6, 0, 0.12], armLR: [-0.02, 0, 0], armUL: [0.3, 0, 0.5], armLL: [-2, 0, 0], fL: [0.03, 0, 0.42], fR: [0, 0.02, -0.18] },
      { o: [0.1, -0.18, 0.44], hips: [0.18, 0.75, 0.06], spine: [0.22, 0.4, 0], chest: [0.32, 0.8, -0.2], head: [-0.2, -1.2, 0], armUR: [-1.35, 0, 0.5], armLR: [-0.3, 0, 0], armUL: [0.5, 0, 0.55], armLL: [-1.7, 0, 0], fL: [0.03, 0, 0.42], fR: [0, 0.04, -0.12] }] },
    kick: { k: [
      { o: [0.07, -0.05, -0.1], hips: [-0.1, -0.35, 0.05], spine: [0.1, 0.1, 0], chest: [0.15, 0.2, 0], head: [0, 0.1, 0], armUL: [-0.9, 0, 0.5], armLL: [-1.6, 0, 0], armUR: [-0.3, 0, -0.6], armLR: [-1.6, 0, 0], legUR: [-0.9, 0, -0.1], legLR: [1.9, 0, 0], footR: [-0.3, 0, 0], fL: [0, 0, 0.05] },
      { o: [0.06, 0, 0.22], hips: [-0.42, 0.35, 0.05], spine: [-0.15, 0, 0], chest: [-0.1, -0.2, 0], head: [0.3, -0.1, 0], armUL: [-0.4, 0, 0.9], armLL: [-0.8, 0, 0], armUR: [0.6, 0, -0.8], armLR: [-0.7, 0, 0], legUR: [-1.25, 0, 0], legLR: [0.1, 0, 0], footR: [-0.5, 0, 0], fL: [0, 0, 0.1] },
      { o: [0.05, -0.05, 0.3], hips: [-0.1, 0.4, 0], spine: [0.1, 0, 0], chest: [0.2, -0.1, 0], head: [0, -0.1, 0], armUL: [-0.5, 0, 0.7], armLL: [-1, 0, 0], armUR: [0.2, 0, -0.7], armLR: [-1, 0, 0], legUR: [-0.8, 0, 0], legLR: [0.8, 0, 0], footR: [0, 0, 0], fL: [0, 0, 0.1] }] },
    claw: { alt: true, k: [
      { o: [-0.05, -0.12, -0.18], hips: [0, -0.5, -0.08], spine: [-0.05, -0.3, 0], chest: [-0.2, -0.6, 0.2], head: [0.1, 0.9, 0], armUR: [-2.2, 0, -1.1], armLR: [-1.2, 0, 0], handR: [-0.5, 0, 0], armUL: [-0.6, 0, 0.6], armLL: [-1.2, 0, 0], fR: [0, 0, -0.2] },
      { o: [0.05, -0.2, 0.42], hips: [0.2, 0.45, 0.05], spine: [0.25, 0.3, 0], chest: [0.35, 0.6, -0.2], head: [-0.4, -0.8, 0], armUR: [-1.35, 0, 0.3], armLR: [-0.25, 0, 0], handR: [0.4, 0, 0], armUL: [0.5, 0, 0.8], armLL: [-0.9, 0, 0], fL: [0.04, 0, 0.48], fR: [0, 0, -0.2] },
      { o: [0.1, -0.26, 0.46], hips: [0.25, 0.7, 0.08], spine: [0.3, 0.4, 0], chest: [0.45, 0.85, -0.25], head: [-0.45, -1.1, 0], armUR: [-0.6, 0, 0.85], armLR: [-0.5, 0, 0], armUL: [0.6, 0, 0.8], armLL: [-0.7, 0, 0], fL: [0.04, 0, 0.48], fR: [0, 0.03, -0.15] }] },
    shoot: { k: [
      { o: [0, -0.06, -0.05], hips: [0, -0.55, 0], spine: [0, -0.35, 0], chest: [-0.05, -0.55, 0], head: [0, 1.35, 0], armUL: [-1.5, 0, 0.95], armLL: [-0.02, 0, 0], armUR: [-1.45, 0, -0.75], armLR: [-2.25, 0, 0], fL: [0, 0, 0.12], fR: [-0.03, 0, -0.12] },
      { o: [0, -0.07, -0.08], hips: [0, -0.55, 0], spine: [-0.03, -0.35, 0], chest: [-0.1, -0.6, 0], head: [0, 1.4, 0], armUL: [-1.52, 0, 1], armLL: [0, 0, 0], armUR: [-1.35, 0, -1], armLR: [-2.45, 0, 0], fL: [0, 0, 0.12], fR: [-0.03, 0, -0.12] },
      { o: [0, -0.04, -0.12], hips: [0, -0.55, 0], spine: [-0.05, -0.35, 0], chest: [-0.12, -0.65, 0], head: [0, 1.4, 0], armUL: [-1.35, 0, 1.05], armLL: [-0.1, 0, 0], armUR: [-1.1, 0, -1.7], armLR: [-1.2, 0, 0], fL: [0, 0, 0.12], fR: [-0.03, 0, -0.12] }] },
    cast: { k: [
      { o: [0, -0.18, -0.16], hips: [0.1, -0.35, 0], spine: [0.15, -0.2, 0], chest: [0.1, -0.4, 0], head: [0, 0.7, 0], armUR: [0.2, 0, -0.55], armLR: [-2.1, 0, 0], armUL: [0.1, 0, 0.5], armLL: [-2, 0, 0], fR: [0, 0, -0.18] },
      { o: [0, 0.02, 0.28], hips: [-0.05, 0.15, 0], spine: [-0.1, 0.1, 0], chest: [-0.15, 0.15, 0], head: [0, -0.3, 0], armUR: [-1.75, 0, 0.05], armLR: [-0.05, 0, 0], handR: [-0.9, 0, 0], armUL: [-1.65, 0, -0.05], armLL: [-0.1, 0, 0], handL: [-0.9, 0, 0], fL: [0, 0, 0.36] },
      { o: [0, -0.02, 0.14], hips: [-0.12, 0.1, 0], spine: [-0.15, 0, 0], chest: [-0.2, 0.1, 0], head: [0.1, -0.2, 0], armUR: [-1.95, 0, -0.5], armLR: [-0.25, 0, 0], armUL: [-1.9, 0, 0.5], armLL: [-0.3, 0, 0], fL: [0, 0, 0.36] }] },
    work: { k: [
      { o: [0, 0, -0.06], hips: [-0.08, -0.25, 0], spine: [-0.12, -0.15, 0], chest: [-0.15, -0.3, 0], head: [0.2, 0.4, 0], armUR: [-2.4, 0, -0.15], armLR: [-1.25, 0, 0], handR: [-0.3, 0, 0], armUL: [-2, 0, 0], armLL: [-1, 0, 0] },
      { o: [0, -0.16, 0.12], hips: [0.28, 0.12, 0], spine: [0.3, 0.08, 0], chest: [0.34, 0.15, 0], head: [-0.35, 0, 0], armUR: [-1.15, 0, 0.1], armLR: [-0.25, 0, 0], handR: [0.4, 0, 0], armUL: [-1, 0, 0], armLL: [-0.4, 0, 0], fL: [0, 0, 0.12] },
      { o: [0, -0.18, 0.12], hips: [0.3, 0.12, 0], spine: [0.32, 0.08, 0], chest: [0.36, 0.15, 0], head: [-0.35, 0, 0], armUR: [-0.95, 0, 0.1], armLR: [-0.45, 0, 0], handR: [0.2, 0, 0], armUL: [-0.9, 0, 0], armLL: [-0.5, 0, 0], fL: [0, 0, 0.12] }] }
  };
  var BEASTLY = Object.assign({}, MOVES, { jab: MOVES.claw, cross: MOVES.claw, kick: MOVES.claw });

  // ---------- anatomie partagée ----------
  // crâne : [hauteur depuis l'os de la tête, z, demi-largeur, avant, arrière]
  var SKULL = [[0.035, 0.05, 0.03, 0.042, 0.03], [0.05, 0.04, 0.05, 0.056, 0.05], [0.078, 0.028, 0.064, 0.066, 0.07], [0.105, 0.018, 0.071, 0.074, 0.082], [0.135, 0.01, 0.0755, 0.076, 0.094], [0.16, 0.006, 0.0745, 0.071, 0.1], [0.185, 0.002, 0.0765, 0.083, 0.1], [0.215, -0.002, 0.075, 0.081, 0.097], [0.245, -0.006, 0.064, 0.064, 0.082], [0.266, -0.01, 0.042, 0.04, 0.054], [0.276, -0.012, 0.018, 0.018, 0.024]];
  function head(S, m, y0, skin, hair, o) {
    var F = m.face, jw = F.jaw, dark = sh(skin, 0.72), red = VS.mix(skin, 0xa03a2a, 0.2), r = VS.rng(m.seed + 5), H = 'head';
    var grow = o.stubble && !m.f && m.beard === 0;
    S.loft([[0, y0 - 0.1, -0.008, 0.052 + m.fat * 0.012, 0.048, 0.052, { b: 'chest' }], [0, y0 - 0.02, 0, 0.049 * m.mu + m.fat * 0.012, 0.045, 0.05, { b: ['chest', H, 0.5] }], [0, y0 + 0.07, 0.002, 0.048, 0.045, 0.056, { b: H }]], { c: sh(skin, 0.93), b: H, t: M.skin, n: 12 });
    S.scaled(0, y0 + 0.03, 0, [m.head, m.head * F.long, m.head], function () {
      S.loft(SKULL.map(function (q, i) { var k = i < 4 ? jw : i < 6 ? F.cheek : 1; return [0, y0 + q[0], q[1], q[2] * k + (i < 5 ? m.fat * 0.009 : 0), q[3], q[4], { c: grow && i < 4 ? VS.mix(skin, hair, 0.3) : i < 4 && m.beard >= 2 ? VS.mix(skin, hair, 0.35) : skin }]; }), { b: H, t: M.skin, n: 18, e: 2.35 });
      // arcade, nez, pommettes, oreilles
      S.loft([[-0.058, y0 + 0.176, 0.058, 0.008, 0.01], [-0.03, y0 + 0.182, 0.078, 0.011 + F.brow * 0.004, 0.012], [0, y0 + 0.176, 0.083, 0.009, 0.01], [0.03, y0 + 0.182, 0.078, 0.011 + F.brow * 0.004, 0.012], [0.058, y0 + 0.176, 0.058, 0.008, 0.01]], { c: sh(skin, 0.96), b: H, t: M.skin, n: 7, tube: true });
      var nz = 0.018 * F.nose; S.loft([[0, y0 + 0.17, 0.074, 0.01, 0.01], [0, y0 + 0.148, 0.084 + nz * 0.5 + F.hook * 0.005, 0.0105, 0.012], [0, y0 + 0.126, 0.088 + nz, 0.0145 * F.noseW, 0.015], [0, y0 + 0.116, 0.082 + nz * 0.6, 0.012 * F.noseW, 0.01]], { c: function (a, i) { return i > 1 ? red : skin; }, b: H, t: M.skin, n: 8 });
      [-1, 1].forEach(function (s) {
        S.ball(s * 0.011 * F.noseW, y0 + 0.121, 0.083 + nz * 0.6, 0.0085 * F.noseW, 0.008, 0.011, { c: red, b: H, n: 6, m: 5 });
        S.ball(s * 0.044 * F.cheek, y0 + 0.13, 0.05, 0.022, 0.018, 0.02, { c: red, b: H, n: 7, m: 5 });
        S.loft([[s * 0.073, y0 + 0.12, -0.004, 0.006, 0.01], [s * 0.081 * F.cheek, y0 + 0.14, -0.012, 0.009, 0.018 * F.ear], [s * 0.086, y0 + 0.163, -0.014, 0.009, 0.019 * F.ear], [s * 0.081, y0 + 0.178, -0.012, 0.006, 0.01]], { c: red, b: H, n: 7 });
        // œil : globe, iris, pupille, paupières
        var ex = s * 0.031, ey = y0 + 0.157, ez = 0.066; S.ball(ex, ey, ez, 0.0155 * F.eye, 0.0115 * F.eye, 0.0125, { c: 0xe9e2d6, b: H, t: M.leather, n: 9, m: 6 });
        S.ball(ex, ey - 0.0005, ez + 0.0085, 0.0074, 0.008, 0.005, { c: o.eye || F.iris, b: H, n: 8, m: 5, g: o.eye ? 1 : 0 }); if (!o.eye) S.ball(ex, ey, ez + 0.0115, 0.0036, 0.004, 0.003, { c: 0x0a0806, b: H, n: 6, m: 4 });
        S.ball(ex, ey + (o.tired ? 0.0068 : 0.0098), ez - 0.0005, 0.0185 * F.eye, 0.0085, 0.0155, { c: dark, b: H, n: 8, m: 5 }); S.ball(ex, ey - 0.0105, ez - 0.001, 0.017 * F.eye, 0.0055, 0.0135, { c: o.tired ? sh(skin, 0.62) : sh(skin, 0.88), b: H, n: 8, m: 5 });
        S.loft([[s * 0.013, y0 + 0.18, 0.09, 0.004, 0.004], [s * 0.032, y0 + 0.187, 0.086, 0.0065 * (0.8 + F.brow * 0.4), 0.005], [s * 0.053, y0 + 0.182, 0.069, 0.003, 0.003]], { c: sh(hair, 0.85), b: H, t: M.fur, n: 5, tube: true });
      });
      // bouche
      S.loft([[-0.026, y0 + 0.088, 0.077, 0.0025, 0.003], [-0.009, y0 + 0.0925, 0.089, 0.0045 * F.lip, 0.005], [0.009, y0 + 0.0925, 0.089, 0.0045 * F.lip, 0.005], [0.026, y0 + 0.088, 0.077, 0.0025, 0.003]], { c: VS.mix(skin, 0x7a2a22, 0.42), b: H, n: 6, tube: true });
      S.loft([[-0.022, y0 + 0.085, 0.077, 0.002, 0.003], [0, y0 + 0.081, 0.089, 0.0055 * F.lip, 0.005], [0.022, y0 + 0.085, 0.077, 0.002, 0.003]], { c: VS.mix(skin, 0x8a3a2c, 0.36), b: H, n: 6, tube: true });
      if (m.scar) S.loft([[0.05, y0 + 0.19, 0.07, 0.002], [0.047, y0 + 0.15, 0.071, 0.0035], [0.052, y0 + 0.1, 0.063, 0.002]], { c: sh(red, 0.8), b: H, n: 5, tube: true });
      if (m.age > 0.6) [-1, 1].forEach(function (s) { S.loft([[s * 0.022, y0 + 0.118, 0.085, 0.002], [s * 0.034, y0 + 0.1, 0.079, 0.003], [s * 0.036, y0 + 0.08, 0.07, 0.002]], { c: dark, b: H, n: 5, tube: true }); });
      beard(S, m, y0, hair, r); if (!o.hood) hairdo(S, m, y0, hair, r, o.hat);
    });
  }
  function beard(S, m, y0, c, r) {
    var k = m.beard, H = 'head', o = { c: c, b: H, t: M.fur, n: 7 };
    if (k === 1 || k === 2 || k === 3) [-1, 1].forEach(function (s) { S.loft([[s * 0.002, y0 + 0.103, 0.092, 0.006, 0.006], [s * 0.018, y0 + 0.1, 0.09, 0.0085, 0.007], [s * 0.035, y0 + (k === 1 ? 0.092 : 0.083), 0.076, 0.003, 0.003]], Object.assign({ tube: true }, o)); });
    if (k === 2 || k === 3) { var d = k === 3 ? 0.055 : 0; S.loft([[0, y0 + 0.012 - d, 0.056 + d * 0.3, 0.014, 0.018, 0.012], [0, y0 + 0.028 - d * 0.5, 0.05, 0.036, 0.05, 0.02], [0, y0 + 0.05, 0.04, 0.056, 0.062, 0.03], [0, y0 + 0.076, 0.028, 0.069 * m.face.jaw, 0.0665, 0.03], [0, y0 + 0.1, 0.012, 0.0755 * m.face.jaw, 0.045, 0.02], [0, y0 + 0.15, 0, 0.0785 * m.face.cheek, 0.012, 0.012]], { c: function () { return sh(c, r(0.8, 1.15)); }, b: H, t: M.fur, n: 16 }); if (k === 3) for (var i = 0; i < 9; i++) S.spike(r(-0.03, 0.03), y0 + 0.02, r(0.055, 0.09), r(-0.012, 0.012), -r(0.05, 0.11), r(-0.01, 0.01), 0.012, { c: sh(c, r(0.75, 1.15)), b: H, t: M.fur }); }
    if (k === 4) S.loft([[0, y0 + 0.004, 0.078, 0.006, 0.008], [0, y0 + 0.03, 0.082, 0.018, 0.016], [0, y0 + 0.062, 0.082, 0.02, 0.012]], o);
    if (k === 5) [-1, 1].forEach(function (s) { S.loft([[s * 0.06, y0 + 0.075, 0.034, 0.012, 0.02], [s * 0.073, y0 + 0.11, 0.018, 0.009, 0.02], [s * 0.075, y0 + 0.17, 0.006, 0.006, 0.014]], o); });
  }
  function hairdo(S, m, y0, c0, r, hat) {
    var k = m.hair, c = m.grey ? VS.mix(c0, 0x9a948c, 0.7) : c0, H = 'head', col = function () { return sh(c, r(0.78, 1.2)); };
    if (k === 4) { S.loft([[0, y0 + 0.1, -0.03, 0.074, 0.02, 0.072], [0, y0 + 0.14, -0.026, 0.081, 0.02, 0.08], [0, y0 + 0.18, -0.02, 0.079, 0.012, 0.088], [0, y0 + 0.205, -0.03, 0.06, 0.004, 0.07]], { c: col, b: H, t: M.fur, n: 16 }); return; }
    var fat = { 0: 0.006, 1: 0.016, 2: 0.011, 3: 0.011, 5: 0.02, 6: 0.016, 7: 0.012, 8: 0.004 }[k] || 0.01, low = k === 1 || k === 6 || k === 5 ? 2 : 3;
    // calotte qui suit le crâne et laisse le visage dégagé
    S.loft(SKULL.slice(low).map(function (q, i) { var lv = i + low; return [0, y0 + q[0] + (lv > 7 ? fat * 0.9 : 0), q[1] - 0.004, q[2] + fat, q[3] + fat * 0.8, q[4] + fat, null]; }), { c: col, b: H, t: M.fur, n: 20, f: function (th, i) { var lv = i + low, s = Math.sin(th), line = lv < 7 ? (lv < 5 ? -0.3 : 0.02) : 2; return (s > line ? 0.86 : 1) * (1 + Math.sin(th * 9 + i) * 0.025); } });
    if (hat) { if (k !== 1 && k !== 3 && k !== 7) return; }
    else {
      if (k === 6 || k === 1) for (var i = 0; i < 9; i++) { var a = (i / 8 - 0.5) * 2; S.loft([[a * 0.03 + 0.012, y0 + 0.278, 0.005, 0.016], [a * 0.058 + 0.016, y0 + 0.262, 0.06, 0.017], [a * 0.074 + 0.012, y0 + 0.222 - Math.abs(a) * 0.012, 0.083 - Math.abs(a) * 0.04, 0.009], [a * 0.082 + 0.014, y0 + 0.195 - Math.abs(a) * 0.02, 0.08 - Math.abs(a) * 0.045, 0.002]], { c: col, b: H, t: M.fur, n: 6, tube: true }); }
      if (k === 5) for (i = 0; i < 46; i++) { var t = r(0, TAU), h = r(0.1, 1), q = Math.sqrt(1 - h * h * 0.92); if (Math.sin(t) > 0.35 && h < 0.62) continue; S.ball(Math.cos(t) * q * 0.092, y0 + 0.13 + h * 0.15, Math.sin(t) * q * 0.1 - 0.01, 0.026, 0.024, 0.026, { c: col, b: H, t: M.fur, n: 6, m: 5 }); }
      if (k === 0 || k === 8) S.tufts(r, k === 8 ? 40 : 90, 0, y0 + 0.2, -0.008, k === 8 ? 0.028 : 0.07, 0.075, 0.09, k === 8 ? 0.07 : 0.03, 0.009, [0, k === 8 ? 1.2 : -0.2, k === 8 ? -0.25 : 0.6], { c: c, b: H, t: M.fur, keep: function (x, y, z) { return y > (z > 0 ? 0.35 : 0); } });
      if (k === 2) { S.ball(0, y0 + 0.285, -0.055, 0.047, 0.04, 0.047, { c: c, b: H, t: M.fur, n: 10 }); S.loft([[0, y0 + 0.262, -0.045, 0.036], [0, y0 + 0.27, -0.05, 0.036]], { c: 0x6a2f28, b: H, t: M.cloth }); }
    }
    if (k === 1) for (i = 0; i < 13; i++) { a = Math.PI + (i / 12) * Math.PI; var X = Math.cos(a) * 0.084, Z = Math.sin(a) * 0.1 - 0.008, L = 0.2 + r(0, 0.06); S.loft([[X, y0 + 0.16, Z, 0.022], [X * 1.1, y0 + 0.09, Z * 1.08, 0.023, null, null, { b: [H, 'hair', 0.4] }], [X * 1.12, y0 + 0.03 - L * 0.2, Z * 1.05, 0.019, null, null, { b: 'hair' }], [X * 1.0, y0 + 0.13 - L, Z * 1.15, 0.004, null, null, { b: 'hair' }]], { c: col, b: H, t: M.fur, n: 6, tube: true }); }
    if (k === 3) { S.loft([[0, y0 + 0.215, -0.1, 0.018], [0, y0 + 0.215, -0.118, 0.018]], { c: 0x5a2a24, b: H, t: M.cloth, n: 8, tube: true }); S.loft([[0, y0 + 0.215, -0.11, 0.019], [0, y0 + 0.2, -0.15, 0.03, null, null, { b: ['head', 'hair', 0.5] }], [0, y0 + 0.11, -0.165, 0.033, null, null, { b: 'hair' }], [0, y0 + 0.01, -0.155, 0.022, null, null, { b: 'hair' }], [0, y0 - 0.06, -0.145, 0.004, null, null, { b: 'hair' }]], { c: col, b: H, t: M.fur, n: 9, tube: true }); }
    if (k === 7) [-1, 1].forEach(function (s) { var R = []; for (var i = 0; i < 9; i++) R.push([s * (0.078 + i * 0.002), y0 + 0.13 - i * 0.026, -0.02 + i * 0.006, i % 2 ? 0.018 : 0.0125, null, null, { b: i < 2 ? H : 'hair' }]); R.push([s * 0.096, y0 - 0.115, 0.03, 0.003, null, null, { b: 'hair' }]); S.loft(R, { c: col, b: H, t: M.fur, n: 7, tube: true }); });
  }
  VS.mix = function (a, b, k) { function ch(s) { return Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s; } return ch(16) | ch(8) | ch(0); };

  // main : paume, quatre doigts repliés, pouce
  VS.hand = function (S, s, x, y, z, k, c, claw, glove) {
    var B = 'hand' + (s > 0 ? 'L' : 'R'), o = { c: c, b: B, t: glove ? M.leather : M.skin };
    S.loft([[x, y + 0.012 * k, z, 0.021 * k, 0.025 * k], [x, y - 0.03 * k, z, 0.02 * k, 0.034 * k], [x - s * 0.002, y - 0.075 * k, z, 0.018 * k, 0.041 * k], [x - s * 0.004, y - 0.098 * k, z, 0.012 * k, 0.037 * k]], Object.assign({ n: 10, e: 2.8 }, o));
    for (var i = 0; i < 4; i++) { var fz = z + (0.0285 - i * 0.019) * k, l = (i === 0 || i === 3 ? 0.88 : 1) * k; S.loft([[x, y - 0.088 * k, fz, 0.0098 * k], [x - s * 0.003 * k, y - (0.088 + 0.033 * l / k) * k, fz, 0.0098 * k], [x - s * 0.02 * k, y - (0.088 + 0.052 * l / k) * k, fz, 0.0092 * k], [x - s * 0.041 * k, y - (0.088 + 0.045 * l / k) * k, fz, 0.0078 * k]], Object.assign({ n: 6, tube: true, cap: 0.7 }, o)); if (claw) S.spike(x - s * 0.041 * k, y - 0.132 * k, fz, -s * 0.018 * k * claw, -0.035 * k * claw, 0.012 * k * claw, 0.0085 * k, { c: 0x191210, b: B, t: M.leather }); }
    S.loft([[x - s * 0.004, y - 0.022 * k, z + 0.024 * k, 0.012 * k], [x - s * 0.012 * k, y - 0.05 * k, z + 0.05 * k, 0.0115 * k], [x - s * 0.03 * k, y - 0.082 * k, z + 0.052 * k, 0.0088 * k]], Object.assign({ n: 6, tube: true, cap: 0.7 }, o));
  };

  // ---------- corps habillé ----------
  function body(S, m, L, dy) {
    var r = VS.rng(m.seed + 11), t = L.tier || 0, J = L.job, u = m.mu, fat = m.fat, skin = m.age > 0.6 ? VS.mix(L.skin, 0xb9a08c, 0.15) : L.skin, hair = L.hair, top = L.top, pan = L.pants, boot = L.boots, s0 = m.sh, hx = m.hip, hy = 0.93 * m.leg, ky = 0.49 * m.leg, ax = s0 - 0.006, f = m.f, B = fat > 0.3 ? 'belly' : 'spine';
    var rag = t === 0, worn = VS.mix(top, 0x57503f, 0.25);
    function Y(y) { return y + dy; }
    function patch(th, i) { return r() < 0.1 ? sh(top, 0.7) : top; }
    // bassin et jambes : tissu plissé au genou
    var baggy = rag ? 1.12 : t >= 3 ? 1 : 1.06;
    S.loft([[0, hy - 0.075, 0, hx + 0.035, 0.08, 0.09], [0, hy - 0.02, -0.004, hx + 0.068 + fat * 0.02, 0.098 + fat * 0.03, 0.118 + fat * 0.02], [0, hy + 0.05, -0.004, hx + 0.05 + fat * 0.035, 0.09 + fat * 0.06, 0.098 + fat * 0.02], [0, hy + 0.12, -0.004, hx + 0.005 + fat * 0.045, 0.07 + fat * 0.09, 0.07 + fat * 0.02, { b: ['hips', 'spine', 0.6] }]], { c: pan, b: 'hips', t: M.cloth, n: 18, e: 2.3 });
    [['L', 1], ['R', -1]].forEach(function (q) {
      var U = 'legU' + q[0], K = 'legL' + q[0], F = 'foot' + q[0], x = q[1] * hx, x2 = q[1] * (hx + 0.005), k = (1.02 + (u - 1) * 0.6 + fat * 0.12) * baggy;
      S.loft([[x * 0.92, hy + 0.03, -0.004, 0.066 * k, 0.082 * k, 0.09 * k, { b: ['hips', U, 0.35] }], [x, hy - 0.05, -0.004, 0.08 * k, 0.088 * k, 0.092 * k, { b: ['hips', U, 0.8] }], [x, hy - 0.16, 0, 0.076 * k, 0.085 * k, 0.082 * k], [x, hy - 0.29, 0.006, 0.066 * k, 0.074 * k, 0.068 * k], [x, ky + 0.06, 0.012, 0.058 * k, 0.064 * k, 0.056 * k, { b: [U, K, 0.2] }], [x2, ky + 0.015, 0.014, 0.0565 * k, 0.066 * k, 0.052 * k, { b: [U, K, 0.5] }], [x2, ky - 0.035, 0.01, 0.056 * k, 0.058 * k, 0.055 * k, { b: [U, K, 0.85] }], [x2, ky - 0.11, -0.004, 0.056 * k, 0.05 * k, 0.066 * k, { b: K }], [x2, ky - 0.2, -0.01, 0.05 * k, 0.046 * k, 0.056 * k, { b: K }], [x2, 0.18, -0.014, 0.043 * k, 0.044 * k, 0.046 * k, { b: K }]], { c: function (a, i) { return i > 7 ? sh(pan, 0.78) : rag && r() < 0.08 ? 0x6b5a3e : pan; }, b: U, t: M.cloth, n: 14, f: function (a, i) { return 1 + Math.sin(a * 3 + i * 2.1) * 0.022 + (i > 3 && i < 8 ? Math.sin(a * 5 + i * 4) * 0.016 : 0); } });
      if (rag && q[1] > 0) S.slab(x, ky + 0.02, 0.066, 0.034, 0.045, 0.012, { c: 0x7d6a4c, b: [U, K, 0.5], t: M.cloth });
      // bottes : tige, revers, pied cambré, semelle, talon, lacets ou bandes
      var hi = t >= 3 ? 0.34 : t >= 1 ? 0.28 : 0.22, bc = boot;
      S.loft([[x2, hi, -0.014, 0.054, 0.056, 0.06, { b: K }], [x2, hi - 0.03, -0.014, 0.053, 0.054, 0.06, { b: K }], [x2, 0.17, -0.018, 0.045, 0.046, 0.05, { b: K }], [x2, 0.11, -0.018, 0.044, 0.05, 0.05, { b: [K, F, 0.55] }], [x2, 0.07, -0.012, 0.043, 0.055, 0.052, { b: F }]], { c: bc, b: K, t: M.leather, n: 13 });
      S.loft([[x2, 0.052, -0.066, 0.033, 0.032], [x2, 0.058, -0.03, 0.041, 0.044], [x2, 0.056, 0.03, 0.042, 0.042], [x2 * 1.03, 0.044, 0.09, 0.047, 0.032], [x2 * 1.03, 0.036, 0.138, 0.042, 0.024], [x2 * 1.02, 0.032, 0.164, 0.026, 0.016]], { c: bc, b: F, t: M.leather, n: 12, e: 2.6 });
      S.loft([[x2, 0.012, -0.072, 0.034, 0.014], [x2, 0.012, 0, 0.039, 0.013], [x2 * 1.03, 0.012, 0.09, 0.05, 0.012], [x2 * 1.03, 0.012, 0.15, 0.04, 0.012], [x2 * 1.02, 0.013, 0.172, 0.022, 0.009]], { c: 0x17110d, b: F, t: M.leather, n: 10, e: 4 });
      if (rag) for (var i = 0; i < 3; i++) S.loft([[x2, 0.125 + i * 0.034, -0.017, 0.049, 0.051, 0.054], [x2, 0.14 + i * 0.034, -0.017, 0.05, 0.052, 0.055]], { c: sh(0x8a7a5c, 0.8 + i * 0.1), b: K, t: M.cloth, n: 12 });
      else { S.loft([[x2, hi + 0.012, -0.014, 0.058, 0.06, 0.064], [x2, hi - 0.03, -0.014, 0.058, 0.06, 0.064]], { c: sh(bc, 1.35), b: K, t: M.leather, n: 13 }); S.slab(x2, 0.13, 0.036, 0.018, 0.012, 0.008, { c: 0xa08a50, b: K, t: M.metal }); }
    });
    // torse : chemise ou tunique, poitrine et épaules modelées
    var bl = fat * 0.075, W = [[0, hy + 0.04, 0, hx + 0.066 + fat * 0.045, 0.104 + bl, 0.112 + fat * 0.02, { b: 'hips' }], [0, Y(1.05), 0, 0.128 + (f ? -0.008 : 0) + fat * 0.055, 0.094 + bl * 1.35, 0.092 + fat * 0.02, { b: ['hips', B, 0.7] }], [0, Y(1.12), 0, 0.126 + (f ? -0.012 : 0) + fat * 0.052, 0.094 + bl * 1.25, 0.09 + fat * 0.02, { b: [B, 'chest', 0.2] }], [0, Y(1.21), -0.002, s0 * 0.8 + fat * 0.03, 0.106 * u + bl * 0.7, 0.1 * u, { b: ['spine', 'chest', 0.6] }], [0, Y(1.29), -0.004, s0 * 0.89 + fat * 0.018, (f ? 0.128 : 0.114 * u) + bl * 0.3, 0.108 * u, { b: 'chest' }], [0, Y(1.36), -0.008, s0 * 0.93, (f ? 0.112 : 0.108 * u), 0.108 * u, { b: 'chest' }], [0, Y(1.425), -0.012, s0 * 0.9, 0.088 * u, 0.098 * u, { b: 'chest' }], [0, Y(1.462), -0.012, s0 * 0.66, 0.066, 0.08, { b: 'chest' }], [0, Y(1.485), -0.01, 0.068, 0.055, 0.062, { b: 'chest' }]];
    var plaid = J === 'bûcheron';
    S.loft(W, { c: rag ? patch : top, b: 'chest', t: plaid ? M.plaid : M.cloth, n: 20, e: 2.5, f: function (a, i) { return 1 + Math.sin(a * 4 + i * 1.7) * 0.012 * (i < 5 ? 1.5 : 0.6); } });
    S.loft([[0, Y(1.462), -0.008, 0.074, 0.066, 0.07], [0, Y(1.5), -0.012, 0.066, 0.06, 0.066]], { c: sh(top, 0.8), b: 'chest', t: M.cloth, n: 14 }); // col
    // bas de tunique, jupe ou manteau : le bas suit les cuisses, le dos ballotte
    var hem = m.skirt && t < 4 ? 0.36 : rag ? 0.17 : t >= 3 ? 0 : 0.09, hc = m.skirt ? (rag ? sh(L.pants, 1.15) : sh(top, 0.72)) : top;
    if (hem) S.loft([[0, hy + 0.07, 0, hx + 0.064 + fat * 0.045, 0.108 + bl, 0.112], [0, hy - 0.03, 0, hx + 0.092 + fat * 0.03, 0.124 + bl * 0.5, 0.132], [0, hy - hem * 0.55, 0, hx + 0.1 + hem * 0.12, 0.12 + hem * 0.13, 0.13 + hem * 0.13], [0, hy - hem, 0, hx + 0.1 + hem * 0.22, 0.12 + hem * 0.22, 0.135 + hem * 0.22]], { c: function (a, i) { return i === 3 ? sh(hc, 0.72) : hc; }, b: function (x, y, z) { return ['hips', x > 0 ? 'legUL' : 'legUR', VS.clamp((hy + 0.02 - y) * 4.2, 0, 0.75) * VS.clamp(Math.abs(x) * 9, 0.25, 1)]; }, t: M.cloth, n: 26, open: true, f: function (a, i) { return 1 + (i > 1 ? Math.sin(a * 7) * 0.05 + (rag && i === 3 ? r(-0.12, 0.05) : 0) : 0); } });
    if (rag) { S.slab(-0.05, Y(1.3), 0.112 * u, 0.04, 0.045, 0.01, { c: 0x7d6a4c, b: 'chest', t: M.cloth }); S.slab(0.06, Y(1.13), 0.098 + bl * 1.2, 0.035, 0.03, 0.01, { c: 0x4e5548, b: B, t: M.cloth }); }
    // ceinture
    if (J !== 'policier') S.loft([[0, hy + 0.035, 0, hx + 0.083 + fat * 0.045, 0.124 + bl, 0.13 + fat * 0.02], [0, hy + 0.072, 0, hx + 0.08 + fat * 0.046, 0.123 + bl * 1.05, 0.127 + fat * 0.02]], { c: rag ? 0x8a7650 : 0x35241a, b: 'hips', t: M.leather, n: 18 });
    if (!rag) { S.slab(0, hy + 0.054, 0.128 + bl, 0.024, 0.021, 0.008, { c: 0xb09448, b: 'hips', t: M.metal }); S.slab(-hx - 0.066 - fat * 0.03, hy + 0.01, 0.03, 0.022, 0.045, 0.036, { c: 0x4a3322, b: 'hips', t: M.leather }); }
    else S.loft([[0.05, hy + 0.05, 0.115 + bl, 0.008], [0.06, hy - 0.02, 0.13 + bl, 0.007], [0.05, hy - 0.09, 0.14 + bl, 0.004]], { c: 0x8a7650, b: 'hips', t: M.leather, n: 5, tube: true });
    // bras : épaule ronde, coude plissé, manche selon la tenue, avant-bras musclé
    var roll = rag || J === 'commerçant' || J === 'constructeur' || J === 'mineur';
    [['L', 1], ['R', -1]].forEach(function (q) {
      var s = q[1], U = 'armU' + q[0], K = 'armL' + q[0], x = s * ax, k = (0.78 + (u - 0.92) * 0.95 + fat * 0.16), ye = Y(1.16), yw = Y(0.915), sc = rag ? patch : top;
      var fo = function (a, i) { return 1 + Math.sin(a * 3 + i * 2.4) * 0.03; };
      S.loft([[x - s * 0.028, Y(1.476), -0.012, 0.024 * k, 0.03 * k, 0.032 * k, { b: ['chest', U, 0.35] }], [x - s * 0.012, Y(1.464), -0.012, 0.05 * k, 0.054 * k, 0.056 * k, { b: ['chest', U, 0.5] }], [x + s * 0.002, Y(1.44), -0.012, 0.063 * k, 0.066 * k, 0.067 * k, { b: ['chest', U, 0.7] }], [x + s * 0.008, Y(1.4), -0.012, 0.064 * k, 0.069 * k, 0.068 * k, { b: ['chest', U, 0.88] }], [x + s * 0.008, Y(1.35), -0.012, 0.056 * k, 0.062 * k, 0.06 * k], [x + s * 0.01, Y(1.27), -0.01, 0.05 * k, 0.056 * k, 0.05 * k], [x + s * 0.015, ye + 0.04, -0.013, 0.045 * k, 0.047 * k, 0.047 * k, { b: [U, K, 0.2] }]].concat(roll ? [[x + s * 0.016, ye + 0.012, -0.014, 0.049 * k, 0.051 * k, 0.051 * k, { b: [U, K, 0.45], c: sh(top, 0.82) }]] : [[x + s * 0.018, ye, -0.015, 0.045 * k, 0.046 * k, 0.05 * k, { b: [U, K, 0.5] }], [x + s * 0.018, ye - 0.05, -0.01, 0.046 * k, 0.048 * k, 0.046 * k, { b: K }], [x + s * 0.019, ye - 0.13, -0.004, 0.043 * k, 0.045 * k, 0.043 * k, { b: K }], [x + s * 0.02, yw + 0.045, 0.002, 0.04 * k, 0.042 * k, 0.04 * k, { b: K }], [x + s * 0.02, yw + 0.018, 0.003, 0.043 * k, 0.045 * k, 0.043 * k, { b: K, c: sh(top, 0.75) }]]), { c: sc, b: U, t: plaid ? M.plaid : M.cloth, n: 14, flat: true, f: fo });
      var a = (0.8 + (u - 0.92) * 0.9 + fat * 0.08) * (roll ? 1 : 0.86);
      S.loft([[x + s * 0.015, ye + 0.05, -0.012, 0.037 * a, 0.039 * a, 0.039 * a, { b: U }], [x + s * 0.018, ye, -0.015, 0.037 * a, 0.037 * a, 0.041 * a, { b: [U, K, 0.5] }], [x + s * 0.02, ye - 0.055, -0.008, 0.041 * a, 0.043 * a, 0.038 * a], [x + s * 0.02, ye - 0.13, -0.002, 0.033 * a, 0.036 * a, 0.032 * a], [x + s * 0.02, yw + 0.03, 0.004, 0.023 * a, 0.028 * a, 0.026 * a], [x + s * 0.02, yw - 0.005, 0.005, 0.021 * a, 0.027 * a, 0.026 * a, { b: 'hand' + q[0] }]], { c: skin, b: K, t: M.skin, n: 12 });
      if (rag && s > 0) for (var i = 0; i < 3; i++) S.loft([[x + s * 0.02, yw + 0.03 + i * 0.03, 0.003, 0.03 * a + i * 0.002, 0.034 * a, 0.032 * a], [x + s * 0.02, yw + 0.052 + i * 0.03, 0.002, 0.032 * a + i * 0.002, 0.036 * a, 0.034 * a]], { c: sh(0x9a8c70, 0.8 + i * 0.12), b: K, t: M.cloth, n: 10 });
      var glove = J === 'mineur' || J === 'constructeur' || J === 'policier'; VS.hand(S, s, x + s * 0.02, yw - 0.004, 0.006, (0.98 + (u - 1) * 0.5) * (f ? 1.0 : 1.14), glove ? 0x5a4028 : skin, 0, glove);
    });
    var capC = null, back = 0.112 * u;
    // tenues par rang
    function shell(k, rows, o) { S.loft(W.slice(rows[0], rows[1]).map(function (w) { return [w[0], w[1], w[2], w[3] * k + 0.004, w[4] * k + 0.003, w[5] * k + 0.003, w[6]]; }), Object.assign({ b: 'chest', t: M.cloth, n: 20, e: 2.5, open: true }, o)); }
    if (t === 2 && !J) shell(1.05, [0, 8], { c: sh(top, 0.55), t: M.leather });
    if (t >= 2 && t < 4) { S.loft([[0, Y(1.45), 0.004, 0.086, 0.084, 0.082], [0, Y(1.475), 0, 0.09, 0.088, 0.084], [0, Y(1.505), 0, 0.077, 0.074, 0.076]], { c: VS.mix(top, 0xd8b070, 0.55), b: 'chest', t: M.cloth, n: 16, f: function (a, i) { return 1 + Math.sin(a * 6 + i) * 0.05; } }); S.loft([[0.03, Y(1.46), 0.088, 0.02], [0.045, Y(1.38), 0.12 * u, 0.026], [0.05, Y(1.29), 0.125 * u + bl * 0.4, 0.021], [0.052, Y(1.25), 0.122 * u + bl * 0.6, 0.02]], { c: VS.mix(top, 0xd8b070, 0.5), b: 'chest', t: M.cloth, n: 7, tube: true }); }
    if (t >= 3) {
      var coat = sh(top, 0.5); shell(1.07, [0, 8], { c: function (a, i) { var s = Math.sin(a); return s > 0.86 ? 0xd9ceb8 : s > 0.72 ? sh(coat, 1.5) : coat; } });
      S.loft([[0, hy + 0.1, -0.012, hx + 0.07 + fat * 0.05, 0.02, 0.12], [0, hy - 0.06, -0.015, hx + 0.1 + fat * 0.03, 0.03, 0.142, { b: ['hips', 'coat', 0.5] }], [0, hy - 0.24, -0.025, hx + 0.112, 0.03, 0.16, { b: 'coat' }], [0, hy - 0.42, -0.035, hx + 0.122, 0.03, 0.178, { b: 'coat' }]], { c: function (a, i) { return i === 3 ? sh(coat, 0.8) : coat; }, b: 'hips', t: M.cloth, n: 20, e: 2.6, f: function (a, i) { return 1 + (i > 1 ? Math.sin(a * 8) * 0.035 : 0); } });
      [0, 1, 2].forEach(function (i) { S.ball(0.0, Y(1.33 - i * 0.075), 0.122 * u + bl * (0.4 + i * 0.4), 0.0085, 0.0085, 0.006, { c: 0xd0a848, b: i ? 'spine' : 'chest', t: M.metal, n: 7, m: 4 }); });
    }
    if (t >= 4) { S.loft([[-0.09, Y(1.44), 0.07, 0.007], [-0.06, Y(1.36), 0.122 * u, 0.008], [0, Y(1.325), 0.135 * u, 0.009], [0.06, Y(1.36), 0.122 * u, 0.008], [0.09, Y(1.44), 0.07, 0.007]], { c: 0xe0b850, b: 'chest', t: M.metal, n: 6, tube: true }); S.ball(0, Y(1.295), 0.137 * u, 0.026, 0.026, 0.01, { c: 0xe0b850, b: 'chest', t: M.metal, n: 12 }); }
    // tenues de métier
    var hat = J === 'enquêteur' || J === 'constructeur' || J === 'policier' || J === 'mineur' || J === 'bûcheron' || J === 'cueilleur' || J === 'commerçant' || t >= 4 || L.armor;
    if (J === 'constructeur' || J === 'commerçant') { var ac = J === 'constructeur' ? 0x7a5030 : 0xb8ab90; S.loft([[0, Y(1.36), 0.09, 0.075, 0.03, 0.02, { b: 'chest' }], [0, Y(1.24), 0.085 + bl * 0.5, 0.11, 0.04, 0.03, { b: ['chest', 'spine', 0.5] }], [0, hy + 0.1, 0.07 + bl, 0.13 + fat * 0.03, 0.05, 0.03, { b: ['spine', 'hips', 0.7] }], [0, hy - 0.06, 0.08 + bl * 0.6, 0.15, 0.06, 0.03, { b: 'hips' }], [0, hy - 0.2, 0.1 + bl * 0.4, 0.155, 0.055, 0.03, { b: function (x) { return ['hips', x > 0 ? 'legUL' : 'legUR', 0.55 * VS.clamp(Math.abs(x) * 12, 0, 1)]; } }]], { c: ac, b: 'hips', t: J === 'constructeur' ? M.leather : M.cloth, n: 16, e: 3 }); [-1, 1].forEach(function (s) { S.loft([[s * 0.065, Y(1.35), 0.11 * u, 0.011], [s * 0.07, Y(1.46), 0.035, 0.012], [s * 0.05, Y(1.4), -back, 0.011], [-s * 0.05, Y(1.15), -0.1, 0.011]], { c: sh(ac, 0.8), b: 'chest', t: M.leather, n: 6, tube: true }); }); }
    if (J === 'constructeur') { S.loft([[hx + 0.085, hy + 0.05, 0.04, 0.012], [hx + 0.1, hy - 0.12, 0.05, 0.012]], { c: 0x7a5a34, b: 'hips', t: M.leather, n: 6, tube: true }); S.slab(hx + 0.098, hy + 0.055, 0.045, 0.016, 0.016, 0.045, { c: 0x70757c, b: 'hips', t: M.metal }); }
    if (J === 'enquêteur') { var ct = 0x5c4a36; S.loft([[0, hy + 0.12, 0, hx + 0.09 + fat * 0.045, 0.135 + bl, 0.14], [0, hy, 0, hx + 0.105 + fat * 0.04, 0.145 + bl, 0.15], [0, hy - 0.16, -0.005, hx + 0.128, 0.172, 0.165], [0, hy - 0.34, -0.015, hx + 0.15, 0.19, 0.185]], { c: function (a, i) { return sh(ct, i > 2 ? 0.85 : 1); }, b: function (x, y) { return ['hips', x > 0 ? 'legUL' : 'legUR', VS.clamp((hy - y) * 4, 0, 0.92) * VS.clamp(Math.abs(x) * 9, 0.2, 1)]; }, t: M.cloth, n: 24, open: true, f: function (a, i) { return i > 1 ? 1 + Math.sin(a * 7) * 0.03 : 1; } }); S.loft([[0, hy + 0.055, 0, hx + 0.097 + fat * 0.045, 0.142 + bl, 0.146], [0, hy + 0.09, 0, hx + 0.095 + fat * 0.045, 0.14 + bl, 0.144]], { c: 0x2a1e14, b: 'hips', t: M.leather, n: 20 }); }
    if (J === 'policier') { var bl2 = 0x24324f; shell(1.055, [0, 8], { c: bl2 }); S.loft([[0, hy + 0.05, 0, hx + 0.082 + fat * 0.045, 0.12 + bl, 0.128], [0, hy + 0.095, 0, hx + 0.074 + fat * 0.05, 0.118 + bl * 1.1, 0.12]], { c: 0x14100e, b: 'hips', t: M.leather, n: 18 }); [-1, 1].forEach(function (s) { [0, 1, 2].forEach(function (i) { S.ball(s * 0.035, Y(1.36 - i * 0.075), 0.122 * u + bl * 0.4 * i, 0.009, 0.009, 0.006, { c: 0xd8c060, b: i ? 'spine' : 'chest', t: M.metal, n: 7, m: 4 }); }); S.slab(s * (ax - 0.005), Y(1.468), -0.01, 0.045, 0.01, 0.03, { c: 0xc8a84c, b: ['chest', s > 0 ? 'armUL' : 'armUR', 0.3], t: M.metal }); }); S.ball(-0.08, Y(1.36), 0.112 * u, 0.02, 0.024, 0.008, { c: 0xe0c860, b: 'chest', t: M.metal, n: 6 }); }
    if (J === 'chasseur') {
      S.tufts(r, 90, 0, Y(1.45), -0.012, s0 * 0.95, 0.05, 0.1, 0.07, 0.018, [0, -0.7, 0], { c: 0x6b543a, b: 'chest', t: M.fur }); S.loft([[0, Y(1.36), -0.01, s0 * 1.02, 0.115 * u, 0.115 * u], [0, Y(1.44), -0.012, s0 * 0.98, 0.09 * u, 0.1 * u], [0, Y(1.49), -0.01, 0.085, 0.07, 0.08]], { c: 0x57452f, b: 'chest', t: M.fur, n: 16 });
      S.loft([[-0.12, Y(1.16), -back - 0.03, 0.035], [0.02, Y(1.36), -back - 0.045, 0.04], [0.09, Y(1.47), -back - 0.05, 0.044]], { c: 0x5a3a22, b: 'chest', t: M.leather, n: 10, tube: true }); for (var i = 0; i < 6; i++) { var qx = 0.09 + r(-0.022, 0.022), qz = -back - 0.05 + r(-0.022, 0.022); S.loft([[qx, Y(1.46), qz, 0.004], [qx + 0.075, Y(1.57), qz - 0.004, 0.004]], { c: 0x9a7a4a, b: 'chest', t: M.leather, n: 5, tube: true }); S.slab(qx + 0.072, Y(1.565), qz, 0.012, 0.022, 0.003, { c: r.pick([0xd8d0bc, 0x9a3a2c]), b: 'chest', t: M.fur }); }
      S.loft([[0.13, Y(1.43), 0.075, 0.012], [0, Y(1.25), 0.125 * u + bl * 0.6, 0.012], [-0.13, Y(1.1), 0.07 + bl, 0.012]], { c: 0x4a3020, b: ['chest', 'spine', 0.3], t: M.leather, n: 6, tube: true });
    }
    if (J === 'porteur') { S.slab(0, Y(1.27), -back - 0.075, 0.135, 0.18, 0.07, { c: 0x7a6440, b: 'chest', t: M.cloth, n: 16, e: 4 }); S.loft([[-0.17, Y(1.48), -back - 0.07, 0.05], [0.17, Y(1.48), -back - 0.07, 0.05]], { c: 0x8c4a34, b: 'chest', t: M.cloth, n: 12, tube: true }); [-1, 1].forEach(function (s) { S.loft([[s * 0.09, Y(1.12), -back + 0.01, 0.014], [s * 0.115, Y(1.3), 0.105 * u, 0.017], [s * 0.1, Y(1.45), 0.055, 0.018], [s * 0.09, Y(1.45), -0.08, 0.016]], { c: 0x4a3220, b: 'chest', t: M.leather, n: 7, tube: true }); S.slab(s * 0.08, Y(1.27), -back - 0.15, 0.012, 0.18, 0.006, { c: 0x4a3220, b: 'chest', t: M.leather }); }); }
    if (J === 'mineur') { S.loft([[0, Y(1.44), 0.006, 0.09, 0.09, 0.084], [0, Y(1.475), 0, 0.084, 0.08, 0.08], [0, Y(1.505), 0, 0.07, 0.066, 0.07]], { c: 0x8c2f24, b: 'chest', t: M.cloth, n: 14 }); S.slab(s0 * 0.4, Y(1.42), 0.0, 0.02, 0.055, 0.12 * u, { c: 0x4a3424, b: 'chest', t: M.leather }); }
    if (J === 'bûcheron') [-1, 1].forEach(function (s) { S.loft([[s * 0.075, hy + 0.09, 0.105 + bl, 0.011, null, null, { b: 'hips' }], [s * 0.08, Y(1.28), 0.12 * u + bl * 0.5, 0.012], [s * 0.075, Y(1.455), 0.03, 0.012], [s * 0.05, Y(1.35), -back - 0.004, 0.012], [s * 0.03, hy + 0.1, -0.105, 0.011, null, null, { b: 'hips' }]], { c: 0x3a2a1c, b: 'chest', t: M.leather, n: 6, tube: true }); });
    if (J === 'cueilleur') S.loft([[-0.12, hy + 0.06, -0.09, 0.05], [-0.13, hy - 0.05, -0.12, 0.075], [-0.13, hy - 0.13, -0.12, 0.06]], { c: 0xa8854a, b: 'hips', t: M.leather, n: 12, tube: true });
    head(S, m, Y(1.5), skin, hair, { stubble: L.stubble, tired: t < 2, hat: hat });
    hats(S, m, L, Y(1.5), r); if (L.armor) armor(S, m, L.armor, W, shell, Y, ax, hy, ky, hx);
  }
  function hats(S, m, L, y0, r) {
    var J = L.job, H = 'head'; if (L.armor) return;
    S.scaled(0, y0 + 0.03, 0, m.head, function () {
      var y = y0 + 0.02; function dome(c, t, k, h, lo) { S.loft([[0, y + (lo || 0.18), -0.008, 0.093 * k, 0.097 * k, 0.111 * k], [0, y + 0.21, -0.008, 0.094 * k, 0.098 * k, 0.112 * k], [0, y + 0.24 + h * 0.4, -0.01, 0.083 * k, 0.086 * k, 0.098 * k], [0, y + 0.262 + h * 0.8, -0.012, 0.055 * k, 0.056 * k, 0.064 * k], [0, y + 0.27 + h, -0.012, 0.018, 0.018, 0.02]], { c: c, b: H, t: t, n: 18 }); }
      function brim(c, t, a, b, z, th) { S.loft([[0, y + 0.176, z || 0, a, b, b * 0.98], [0, y + 0.176 + (th || 0.008), z || 0, a, b, b * 0.98]], { c: c, b: H, t: t, n: 22, cap: 0, f: function (q, i) { return 1 + Math.sin(q * 3 + 1) * 0.02; } }); }
      if (J === 'constructeur') { dome(0xc89420, M.metal, 1.04, 0.012); brim(0xb98518, M.metal, 0.108, 0.13, 0.008); S.loft([[0, y + 0.2, 0.093, 0.012], [0, y + 0.275, 0.045, 0.013], [0, y + 0.292, -0.012, 0.013], [0, y + 0.27, -0.075, 0.013], [0, y + 0.2, -0.118, 0.012]], { c: 0xd8a63a, b: H, t: M.metal, n: 7, tube: true }); }
      else if (J === 'mineur') { dome(0x5e5348, M.metal, 1.04, 0.01); brim(0x4c433a, M.metal, 0.106, 0.122); S.loft([[0, y + 0.222, 0.085, 0.03], [0, y + 0.222, 0.115, 0.034]], { c: 0x9a7a40, b: H, t: M.metal, n: 12, tube: true }); S.ball(0, y + 0.222, 0.117, 0.026, 0.026, 0.01, { c: 0xffe2a0, b: H, g: 1.2, n: 10 }); }
      else if (J === 'policier') { S.loft([[0, y + 0.17, -0.006, 0.09, 0.094, 0.106], [0, y + 0.205, -0.006, 0.092, 0.096, 0.108], [0, y + 0.235, 0, 0.122, 0.126, 0.13], [0, y + 0.255, -0.004, 0.118, 0.118, 0.126], [0, y + 0.262, -0.006, 0.06, 0.06, 0.06]], { c: function (a, i) { return i < 2 ? 0x121a2c : 0x25365a; }, b: H, t: M.cloth, n: 20 }); S.loft([[-0.075, y + 0.175, 0.075, 0.01, 0.005], [-0.04, y + 0.168, 0.12, 0.02, 0.005], [0.04, y + 0.168, 0.12, 0.02, 0.005], [0.075, y + 0.175, 0.075, 0.01, 0.005]], { c: 0x0e0d10, b: H, t: M.metal, n: 8 }); S.ball(0, y + 0.222, 0.112, 0.016, 0.018, 0.008, { c: 0xe0c860, b: H, t: M.metal, n: 7 }); }
      else if (J === 'enquêteur') { S.loft([[0, y + 0.17, 0.004, 0.158, 0.17, 0.165], [0, y + 0.182, 0.004, 0.155, 0.168, 0.162], [0, y + 0.188, -0.006, 0.097, 0.1, 0.113], [0, y + 0.245, -0.01, 0.092, 0.094, 0.106], [0, y + 0.29, -0.014, 0.078, 0.07, 0.092], [0, y + 0.284, -0.014, 0.04, 0.03, 0.06]], { c: 0x3a3028, b: H, t: M.cloth, n: 24, cap: 0, f: function (a, i) { return i < 2 ? 1 + Math.sin(a * 2 + 1.6) * 0.03 : 1; } }); S.loft([[0, y + 0.192, -0.006, 0.1, 0.103, 0.116], [0, y + 0.216, -0.007, 0.0975, 0.1, 0.113]], { c: 0x14110f, b: H, t: M.cloth, n: 20 }); }
      else if (J === 'bûcheron') { S.loft([[0, y + 0.15, -0.008, 0.092, 0.094, 0.11], [0, y + 0.19, -0.008, 0.099, 0.1, 0.116], [0, y + 0.2, -0.01, 0.093, 0.095, 0.11], [0, y + 0.255, -0.016, 0.082, 0.082, 0.1], [0, y + 0.295, -0.03, 0.045, 0.045, 0.055], [0, y + 0.3, -0.035, 0.015, 0.015, 0.015]], { c: function (a, i) { return i < 2 ? 0x3e4a2a : (i % 2 ? 0x5c6b3a : 0x536234); }, b: H, t: M.cloth, n: 20, f: function (a) { return 1 + Math.sin(a * 18) * 0.012; } }); }
      else if (J === 'cueilleur') { S.loft([[0, y + 0.165, 0.0, 0.215, 0.215, 0.215], [0, y + 0.185, 0, 0.16, 0.16, 0.165], [0, y + 0.195, -0.005, 0.097, 0.1, 0.112], [0, y + 0.25, -0.008, 0.088, 0.09, 0.1], [0, y + 0.285, -0.01, 0.06, 0.06, 0.065]], { c: function (a, i) { return sh(0xcaa85a, 0.85 + (Math.round(a * 8) % 2) * 0.14); }, b: H, t: M.leather, n: 26, f: function (a, i) { return i === 0 ? 1 + Math.sin(a * 5) * 0.035 : 1; } }); S.loft([[0, y + 0.196, -0.006, 0.1, 0.103, 0.115], [0, y + 0.216, -0.006, 0.097, 0.1, 0.112]], { c: 0x8c3a2c, b: H, t: M.cloth, n: 18 }); }
      else if (J === 'commerçant') S.loft([[0, y + 0.185, -0.008, 0.088, 0.092, 0.106], [0, y + 0.215, -0.012, 0.115, 0.108, 0.135], [0.012, y + 0.245, -0.02, 0.112, 0.1, 0.13], [0.02, y + 0.262, -0.025, 0.05, 0.05, 0.06]], { c: 0x5a2430, b: H, t: M.cloth, n: 18 });
      else if ((L.tier || 0) >= 4) { S.loft([[0, y + 0.18, 0, 0.145, 0.158, 0.158], [0, y + 0.192, 0, 0.14, 0.15, 0.15], [0, y + 0.196, -0.005, 0.093, 0.098, 0.108], [0, y + 0.31, -0.008, 0.09, 0.095, 0.102], [0, y + 0.38, -0.01, 0.1, 0.104, 0.112]], { c: function (a, i) { return 0x1c1718; }, b: H, t: M.cloth, n: 22, cap: 0.05 }); S.loft([[0, y + 0.2, -0.005, 0.097, 0.102, 0.112], [0, y + 0.232, -0.006, 0.096, 0.101, 0.11]], { c: 0x7a2430, b: H, t: M.cloth, n: 20 }); }
    });
  }
  function armor(S, m, lv, W, shell, Y, ax, hy, ky, hx) {
    var c = lv === 2 ? 0x8a78d8 : 0x9299a2, c2 = lv === 2 ? 0x5a48a8 : 0x5e646c, g = lv === 2 ? 0.28 : 0, u = m.mu, bl = m.fat * 0.075, gold = lv === 2 ? 0xc8f0ff : 0x9a7a40;
    // plastron nervuré, tassettes, épaulières à lames, genouillères, heaume
    shell(1.12, [3, 8], { c: c, t: M.metal, g: g, e: 2.7 }); S.loft([[0, Y(1.17), 0.115 * u + bl, 0.008, 0.012], [0, Y(1.29), 0.137 * u + bl * 0.4, 0.013, 0.016], [0, Y(1.41), 0.1 * u, 0.008, 0.01]], { c: gold, b: 'chest', t: M.metal, g: g, n: 7 });
    for (var i = 0; i < 3; i++) S.loft([[0, Y(1.17) - i * 0.045, 0, 0.15 + i * 0.008 + m.fat * 0.05, 0.12 + bl * 1.3, 0.112], [0, Y(1.12) - i * 0.045, 0, 0.156 + i * 0.008 + m.fat * 0.05, 0.126 + bl * 1.3, 0.12]], { c: i % 2 ? c2 : c, b: i ? ['spine', 'hips', i * 0.45] : 'spine', t: M.metal, g: g, n: 18 });
    [['L', 1], ['R', -1]].forEach(function (q) {
      var s = q[1], U = 'armU' + q[0], K = 'armL' + q[0], x = s * ax, l = s * (hx + 0.005);
      for (var i = 0; i < 3; i++) S.loft([[x + s * (0.01 + i * 0.004), Y(1.485 - i * 0.045), -0.012, 0.045 * u + i * 0.008, 0.066 * u, 0.068 * u], [x + s * (0.016 + i * 0.004), Y(1.43 - i * 0.045), -0.012, 0.066 * u + i * 0.002, 0.08 * u, 0.08 * u]], { c: i % 2 ? c2 : c, b: ['chest', U, 0.5 + i * 0.2], t: M.metal, g: g, n: 12 });
      S.loft([[x + s * 0.02, Y(1.11), -0.006, 0.044 * u, 0.047 * u], [x + s * 0.02, Y(1.02), 0, 0.04 * u, 0.044 * u], [x + s * 0.02, Y(0.94), 0.004, 0.036 * u, 0.04 * u]], { c: c, b: K, t: M.metal, g: g, n: 11 });
      S.ball(l, ky + 0.01, 0.05, 0.05, 0.055, 0.04, { c: c, b: ['legU' + q[0], 'legL' + q[0], 0.5], t: M.metal, g: g, n: 10 }); S.loft([[l, ky - 0.05, 0.012, 0.056, 0.062, 0.05], [l, 0.2, -0.004, 0.05, 0.054, 0.05]], { c: c, b: 'legL' + q[0], t: M.metal, g: g, n: 12 });
      S.slab(s * (hx + 0.04), hy - 0.06, 0.08 + bl * 0.6, 0.055, 0.075, 0.016, { c: c2, b: ['hips', 'legU' + q[0], 0.6], t: M.metal, g: g });
    });
    var y0 = Y(1.5); S.scaled(0, y0 + 0.03, 0, m.head, function () {
      S.loft([[0, y0 + 0.1, -0.014, 0.086, 0.05, 0.108], [0, y0 + 0.17, -0.01, 0.091, 0.094, 0.114], [0, y0 + 0.215, -0.01, 0.09, 0.096, 0.112], [0, y0 + 0.262, -0.012, 0.07, 0.074, 0.088], [0, y0 + 0.295, -0.014, 0.03, 0.032, 0.036]], { c: c, b: 'head', t: M.metal, g: g, n: 18, f: function (a, i) { return i === 0 && Math.sin(a) > 0.1 ? 0.75 : 1; } });
      S.loft([[0, y0 + 0.125, 0.105, 0.007, 0.006], [0, y0 + 0.17, 0.097, 0.011, 0.007], [0, y0 + 0.2, 0.09, 0.013, 0.008]], { c: gold, b: 'head', t: M.metal, g: g, n: 7 }); S.loft([[0, y0 + 0.176, -0.01, 0.096, 0.1, 0.119], [0, y0 + 0.195, -0.01, 0.096, 0.101, 0.119]], { c: gold, b: 'head', t: M.metal, g: g, n: 18 });
      [-1, 1].forEach(function (s) { S.loft([[s * 0.083, y0 + 0.17, 0.02, 0.008, 0.032], [s * 0.081, y0 + 0.09, 0.028, 0.008, 0.026], [s * 0.066, y0 + 0.05, 0.036, 0.005, 0.012]], { c: c2, b: 'head', t: M.metal, g: g, n: 8 }); });
      if (lv === 2) for (var i = 0; i < 5; i++) S.spike(0, y0 + 0.28 - Math.abs(i - 1) * 0.02, 0.05 - i * 0.04, 0, 0.08 - i * 0.006, -0.03, 0.014, { c: 0xc8f0ff, b: 'head', t: M.metal, g: 0.9 });
      else S.loft([[0, y0 + 0.285, 0.05, 0.008, 0.016], [0, y0 + 0.325, -0.01, 0.01, 0.022], [0, y0 + 0.28, -0.09, 0.012, 0.022], [0, y0 + 0.19, -0.15, 0.008, 0.012]], { c: 0x8c2a24, b: 'head', t: M.fur, n: 7, tube: true });
    });
  }
  // le deuil devenu monstre : même personne, chair grise, épines, griffes, yeux allumés
  function grieving(S, m, L, dy) {
    var mm = Object.assign({}, m, { mu: m.mu * 1.3, beard: 0, hair: 1, fat: 0, skirt: false, face: Object.assign({}, m.face, { brow: 1.8, jaw: 1.15 }) }), r = VS.rng(m.seed);
    body(S, mm, { skin: L.skin, hair: 0x15101a, tier: 0, top: 0x3a3230, pants: 0x2c2826, boots: 0x1c1614, stubble: false }, dy);
    for (var i = 0; i < 9; i++) S.spike((i % 2 ? 1 : -1) * r(0, 0.05), 1.05 + dy + i * 0.048, -0.1, r(-0.03, 0.03), 0.07, -r(0.1, 0.2), 0.022, { c: 0x2a2030, b: i < 3 ? 'spine' : 'chest', t: M.leather });
    [-1, 1].forEach(function (s) { S.spike(s * (m.sh + 0.01), 1.46 + dy, -0.02, s * 0.1, 0.14, -0.03, 0.028, { c: 0x2a2030, b: s > 0 ? 'armUL' : 'armUR', t: M.leather }); for (var i = 0; i < 4; i++) S.spike(s * (m.sh - 0.01), 0.79 + dy, 0.03 - i * 0.02, -s * 0.03, -0.11, 0.03, 0.01, { c: 0x120c14, b: s > 0 ? 'handL' : 'handR', t: M.leather }); S.ball(s * 0.036, 1.5 + 0.157 * m.head + dy, 0.09, 0.012, 0.009, 0.008, { c: 0xc89aff, b: 'head', g: 2, n: 7, m: 5 }); });
  }

  // ---------- personnage ----------
  VS.Humanoid = function (look, morph) {
    morph = morph || VS.makeMorph(); var d = humanDef(morph), R = new VS.Rig(d); R.morph = morph; R.base = morph.h; R.setScale(1); R.look = look || {}; R.monster = false; geo(R);
    R.dress = function (L) { this.look = L; if (!!L.fur !== this.monster) { this.monster = !!L.fur; var h = this.held; this.hold(null); this.removeDoll(); this.init(humanDef(morph, this.monster)); geo(this); if (h) this.hold(h); } this.dirty = true; };
    R.hold = hold; return R;
  };
  function geo(R) { R.def.geo = function () { var S = new VS.Sculpt(VS.Rig.index(R.def)), L = Object.assign({ skin: 0xd9a27a, top: 0x6d6355, pants: 0x4a4236, boots: 0x3a2c20, hair: 0x2e2016, tier: 0 }, R.look); (L.fur ? grieving : body)(S, R.morph, L, R.def.dy); return S.finish(); }; }

  // ---------- armes et outils : manche selon +z, poing à l'origine ----------
  var WOOD = 0x6b4a2c, IRON = 0xaab0b8;
  function shaft(S, a, b, r, c) { var R = []; for (var i = 0; i < 7; i++) R.push([Math.sin(i * 1.3) * r * 0.2, 0, a + (b - a) * i / 6, r * (1 + Math.sin(i * 2.1) * 0.08)]); S.loft(R, { c: c || WOOD, b: 'o', t: M.leather, n: 8, tube: true }); }
  function wrap(S, a, b, r) { for (var z = a; z < b; z += 0.022) S.loft([[0, 0, z, r], [0, 0, z + 0.018, r]], { c: 0x3a2618, b: 'o', t: M.leather, n: 8, tube: true, cap: 0.05 }); }
  function blade(S, a, b, w, th, c, g, curve) { var R = []; for (var i = 0; i < 7; i++) { var u = i / 6; R.push([0, (curve || 0) * u * u, a + (b - a) * u, th * (u < 0.85 ? 1 : 0.5), u < 0.8 ? w * (1 - u * 0.22) : u < 0.95 ? w * 0.55 : w * 0.06]); } S.loft(R, { c: c, b: 'o', t: M.metal, n: 8, e: 1.25, g: g, cap: 0.02 }); }
  var GEAR = {
    epee: { tip: 0.95, f: function (S) { shaft(S, -0.09, 0.1, 0.014); wrap(S, -0.07, 0.07, 0.0175); S.ball(0, 0, -0.105, 0.024, 0.024, 0.022, { c: 0xb09448, b: 'o', t: M.metal }); S.loft([[0, -0.115, 0.115, 0.012, 0.015], [0, -0.05, 0.1, 0.014, 0.017], [0, 0.05, 0.1, 0.014, 0.017], [0, 0.115, 0.115, 0.012, 0.015]], { c: 0xb09448, b: 'o', t: M.metal, n: 8 }); blade(S, 0.11, 0.95, 0.034, 0.008, 0xd2d8de); S.slab(0, 0, 0.42, 0.0092, 0.007, 0.28, { c: 0x8a9098, b: 'o', t: M.metal }); } },
    cristal: { tip: 1.0, f: function (S) { shaft(S, -0.09, 0.1, 0.015, 0x2a2038); wrap(S, -0.07, 0.07, 0.018); [-1, 1].forEach(function (s) { S.spike(0, s * 0.02, 0.1, 0, s * 0.13, 0.07, 0.024, { c: 0xb890ff, b: 'o', t: M.metal, g: 0.5 }); }); var r = VS.rng(4); blade(S, 0.1, 1.0, 0.05, 0.018, 0xc79bff, 0.75); for (var i = 0; i < 6; i++) S.spike(0, r(-0.02, 0.02), 0.2 + i * 0.11, r(-0.03, 0.03), (i % 2 ? 1 : -1) * 0.06, 0.08, 0.018, { c: 0xe0c8ff, b: 'o', t: M.metal, g: 0.9 }); S.ball(0, 0, 0.1, 0.03, 0.03, 0.03, { c: 0x8af0ff, b: 'o', g: 1.2 }); } },
    lance: { tip: 1.45, two: 0.38, f: function (S) { shaft(S, -0.75, 1.15, 0.017); wrap(S, -0.08, 0.08, 0.02); wrap(S, 1.04, 1.14, 0.022); blade(S, 1.12, 1.48, 0.045, 0.012, 0xc6ccd2); [-1, 1].forEach(function (s) { S.spike(0, s * 0.01, 1.12, 0, s * 0.07, -0.03, 0.014, { c: IRON, b: 'o', t: M.metal }); }); S.loft([[0, -0.02, 1.02, 0.012], [0.02, -0.12, 0.98, 0.014], [0.0, -0.2, 0.95, 0.003]], { c: 0x9a2a24, b: 'o', t: M.cloth, n: 6, tube: true }); } },
    marteau: { tip: 0.95, two: 0.32, f: function (S) { shaft(S, -0.2, 0.86, 0.021); wrap(S, -0.1, 0.36, 0.024); S.loft([[0, -0.19, 0.82, 0.066, 0.066], [0, -0.17, 0.82, 0.082, 0.082], [0, -0.1, 0.82, 0.082, 0.082], [0, -0.07, 0.82, 0.062, 0.062], [0, 0.07, 0.82, 0.062, 0.062], [0, 0.1, 0.82, 0.082, 0.082], [0, 0.17, 0.82, 0.082, 0.082], [0, 0.19, 0.82, 0.066, 0.066]], { c: 0x747a82, b: 'o', t: M.metal, n: 12, e: 5 }); S.loft([[0, 0, 0.74, 0.03], [0, 0, 0.92, 0.034], [0, 0, 0.97, 0.01]], { c: 0x4a4e55, b: 'o', t: M.metal, tube: true }); } },
    massue: { tip: 1.05, f: function (S) { club(S, 1, VS.rng(8), false); } },
    gourdin: { tip: 1.1, two: 0.3, f: function (S) { club(S, 1.15, VS.rng(3), true); } },
    dague: { tip: 0.42, f: function (S) { shaft(S, -0.05, 0.05, 0.014); wrap(S, -0.045, 0.045, 0.017); S.slab(0, 0, 0.058, 0.012, 0.045, 0.009, { c: 0x6a5a40, b: 'o', t: M.metal }); blade(S, 0.06, 0.44, 0.032, 0.008, 0x9a9a8c, 0, -0.06); S.spike(0, 0.02, 0.2, 0, 0.045, 0.03, 0.014, { c: 0x9a9a8c, b: 'o', t: M.metal }); } },
    hache: { tip: 0.7, two: 0.24, f: function (S) { shaft(S, -0.14, 0.62, 0.017); wrap(S, -0.12, -0.03, 0.02); S.loft([[0, 0.02, 0.54, 0.02, 0.045], [0, -0.06, 0.54, 0.014, 0.05], [0, -0.13, 0.545, 0.006, 0.085], [0, -0.15, 0.545, 0.001, 0.09]], { c: IRON, b: 'o', t: M.metal, n: 10, e: 3 }); S.slab(0, 0.03, 0.54, 0.02, 0.022, 0.034, { c: 0x7a8088, b: 'o', t: M.metal }); } },
    pioche: { tip: 0.72, two: 0.24, f: function (S) { shaft(S, -0.14, 0.66, 0.018); S.loft([[0, -0.32, 0.5, 0.006], [0, -0.2, 0.585, 0.017], [0, 0, 0.62, 0.026], [0, 0.18, 0.59, 0.017], [0, 0.29, 0.52, 0.01, 0.024]], { c: 0x8a9098, b: 'o', t: M.metal, n: 8, tube: true }); } },
    faux: { tip: 0.85, two: 0.3, f: function (S) { shaft(S, -0.25, 0.85, 0.016); S.loft([[0, 0, 0.62, 0.011], [0, 0.1, 0.62, 0.013]], { c: WOOD, b: 'o', t: M.leather, n: 6, tube: true }); var R = []; for (var i = 0; i < 8; i++) { var u = i / 7; R.push([0, -0.5 * Math.sin(u * 1.5), 0.86 - 0.24 * u * u, 0.005, 0.032 * (1 - u * u) + 0.002]); } S.loft(R, { c: IRON, b: 'o', t: M.metal, n: 7, ref: 'x' }); } },
    marteau_c: { tip: 0.4, f: function (S) { shaft(S, -0.08, 0.32, 0.014); S.loft([[0, -0.08, 0.31, 0.022, 0.022], [0, -0.045, 0.31, 0.024, 0.024], [0, -0.035, 0.31, 0.016, 0.016], [0, 0.03, 0.31, 0.017, 0.02], [0, 0.1, 0.295, 0.003, 0.018]], { c: 0x747a82, b: 'o', t: M.metal, n: 9 }); } }
  };
  function club(S, k, r, spikes) { var R = []; for (var i = 0; i < 10; i++) { var u = i / 9; R.push([Math.sin(u * 5) * 0.02, Math.cos(u * 4) * 0.015, -0.18 + u * 1.25 * k, (0.03 + u * u * 0.105) * (1 + Math.sin(i * 2.3) * 0.09) * (i === 9 ? 0.75 : 1)]); } S.loft(R, { c: 0x5a3f26, b: 'o', t: M.leather, n: 11, tube: true, f: function (a, i) { return 1 + Math.sin(a * 3 + i) * 0.07; } }); wrap(S, -0.12, 0.12, 0.042); for (i = 0; i < 7; i++) { var a = r(0, 6.28), z = r(0.5, 0.95) * k; if (spikes) S.spike(Math.cos(a) * 0.09, Math.sin(a) * 0.09, z, Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.01, 0.022, { c: i % 3 ? 0x8a8d90 : 0xd8ceb0, b: 'o', t: M.metal }); else S.ball(Math.cos(a) * 0.09, Math.sin(a) * 0.09, z, 0.035, 0.035, 0.045, { c: 0x4a3420, b: 'o', t: M.leather, n: 7, m: 5 }); } S.loft([[0, 0, 0.55 * k, 0.083], [0, 0, 0.62 * k, 0.092]], { c: 0x5e636a, b: 'o', t: M.metal, n: 12, tube: true }); }
  function hold(kind) {
    if (this.held === kind) return; this.held = kind; this.two = 0; this.tip = 0;
    if (this.gear) { this.gear.forEach(function (m) { m.parent && m.parent.remove(m); }); } this.gear = [];
    if (!kind) return;
    var y = -0.1;
    if (kind === 'arc') { var bow = VS.prop('arc', function (S) { var R = []; for (var i = 0; i < 13; i++) { var a = (i / 12 - 0.5) * 2; R.push([0, a * 0.62, -0.16 * Math.abs(a) * Math.abs(a) - (Math.abs(a) > 0.9 ? -0.05 : 0), 0.017 * (1.15 - Math.abs(a) * 0.65)]); } S.loft(R, { c: 0x7a4f28, b: 'o', t: M.leather, n: 7, tube: true }); S.loft([[0, -0.05, 0, 0.022], [0, 0.05, 0, 0.022]], { c: 0x3a2618, b: 'o', t: M.leather, n: 8 }); S.loft([[0, -0.6, -0.13, 0.0028], [0, 0, -0.14, 0.0028], [0, 0.6, -0.13, 0.0028]], { c: 0xe8e0d0, b: 'o', t: M.cloth, n: 4, tube: true }); }); bow.rotation.x = Math.PI / 2; bow.position.set(-0.02, y, 0); this.j.handL.add(bow); this.gear.push(bow); return; }
    var G = GEAR[kind], m = VS.prop(kind, G.f); m.position.set(0.022, y, 0.004); this.j.handR.add(m); this.gear.push(m); this.tip = G.tip; this.two = G.two || 0;
  }
  VS.holdGear = hold; VS.GEAR = GEAR; VS.gearKit = { shaft: shaft, wrap: wrap, blade: blade };
  VS.humanHead = head;
})();
