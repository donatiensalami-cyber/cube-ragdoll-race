// Cube Ragdoll Race — Finale: end-of-PARTIE cinematics. Everyone is reunited and dances to house music
// (winner in the middle with a crown). "Regarder les actions" vote -> everybody walks to the seats in front of a
// big screen and the Replay compilation plays on it.
//
// API (global window.Finale):
//   Finale.VARIANTS                        ['toit','rue','entrepot','quai','parc']
//   Finale.pickVariant()                   host: random variant, never the same as last time (localStorage)
//   Finale.start({renderer, players:[{id,name,color,look,isMe}], winnerId, totals:{id:pts}, send(msg), isHost,
//                 variant?, onRestart?(), onMenu?(), onReplayEnd?()})
//   Finale.update(dt)                      steps + renders to the screen (render target null) — call each frame
//   Finale.stop()                          remove everything (scene, DOM); audio is left to the caller
//   Finale.onNet(from, msg)                route Net messages of type 'rvote' | 'rgo' here
//   Finale.setPlayers(players)             roster changed (someone left): vote quota is recomputed
//   Finale.active() / Finale.phase()       running? / 'dance'|'walk'|'sit'|'play'|'stand'
// Network: {type:'rvote'} (I want to watch) ; {type:'rgo', plan} (host: everybody voted, here is the highlight plan)
(function () {
  'use strict';
  var VARIANTS = ['toit', 'rue', 'entrepot', 'quai', 'parc'];
  var BPM = 122; // Audio2 'finale' track

  // ------------------------------------------------------------------ pose driver (FK on Rig.PARTS)
  var SK = null;
  var PARENT = { torso: 'pelvis', head: 'torso', uArmL: 'torso', lArmL: 'uArmL', uArmR: 'torso', lArmR: 'uArmR', thighL: 'pelvis', shinL: 'thighL', thighR: 'pelvis', shinR: 'thighR' };
  var ORDER = ['pelvis', 'torso', 'head', 'uArmL', 'lArmL', 'uArmR', 'lArmR', 'thighL', 'shinL', 'thighR', 'shinR'];
  function skeleton() {
    if (SK) return SK;
    var PARTS = Rig.PARTS, P = Rig.P, ok = ORDER.every(function (n) { return P[n] != null; });
    var c = {}, half = {}, piv = {};
    PARTS.forEach(function (p) { c[p[0]] = new THREE.Vector3(p[2][0], p[2][1], p[2][2]); half[p[0]] = new THREE.Vector3(p[1][0], p[1][1], p[1][2]); });
    if (ok) ORDER.forEach(function (n) {
      var pa = PARENT[n]; if (!pa) return;
      var y = c[n].y > c[pa].y ? c[n].y - half[n].y : c[n].y + half[n].y;
      piv[n] = new THREE.Vector3(c[n].x, y, c[n].z);
    });
    var hipY = ok ? piv.thighL.y : 0.78, kneeY = ok ? piv.shinL.y : 0.4;
    SK = { ok: ok, c: c, half: half, piv: piv, N: PARTS.length, P: P, names: PARTS.map(function (p) { return p[0]; }),
      hipY: hipY, kneeY: kneeY, thighLen: hipY - kneeY, pelvisAboveHip: ok ? c.pelvis.y - hipY : 0.12 };
    return SK;
  }
  var _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3();
  // pose = {x,y,z (pelvis centre world), yaw, pitch, roll, j:{name:[rx,ry,rz]}}
  // conventions (body faces +Z, L = +X): arm out sideways = +Z rot (L) / -Z rot (R); arm/thigh forward = -X rot;
  // knee/elbow bend = +X (shin) / -X (forearm); torso/head lean forward = +X.
  function solve(pose, out) {
    var S = skeleton(), W = {}, Q = {};
    out = out || new Array(S.N * 7);
    var rootQ = new THREE.Quaternion().setFromEuler(_e.set(pose.pitch || 0, pose.yaw || 0, pose.roll || 0, 'YXZ'));
    var rootP = new THREE.Vector3(pose.x, pose.y, pose.z);
    if (!S.ok) { // unknown rig layout: rigid rest pose
      S.names.forEach(function (n, i) { var p = S.c[n].clone().sub(S.c[S.names[0]]).applyQuaternion(rootQ).add(rootP); write(out, i, p, rootQ); });
      return out;
    }
    Q.pelvis = rootQ; W.pelvis = rootP;
    for (var k = 1; k < ORDER.length; k++) {
      var n = ORDER[k], pa = PARENT[n], j = pose.j[n] || [0, 0, 0];
      var lq = _q.setFromEuler(_e.set(j[0], j[1], j[2], 'XYZ'));
      Q[n] = Q[pa].clone().multiply(lq);
      var pivW = _v.copy(S.piv[n]).sub(S.c[pa]).applyQuaternion(Q[pa]).add(W[pa]);
      W[n] = S.c[n].clone().sub(S.piv[n]).applyQuaternion(Q[n]).add(pivW);
    }
    ORDER.forEach(function (n) { write(out, S.P[n], W[n], Q[n]); });
    return out;
  }
  function write(out, i, p, q) { var o = i * 7; out[o] = p.x; out[o + 1] = p.y; out[o + 2] = p.z; out[o + 3] = q.x; out[o + 4] = q.y; out[o + 5] = q.z; out[o + 6] = q.w; }
  function blank() { return { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, j: { torso: [0, 0, 0], head: [0, 0, 0], uArmL: [0, 0, 0], lArmL: [0, 0, 0], uArmR: [0, 0, 0], lArmR: [0, 0, 0], thighL: [0, 0, 0], shinL: [0, 0, 0], thighR: [0, 0, 0], shinR: [0, 0, 0] } }; }
  function lerpPose(a, b, k) {
    var o = blank(); o.x = a.x + (b.x - a.x) * k; o.y = a.y + (b.y - a.y) * k; o.z = a.z + (b.z - a.z) * k;
    var dy = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)); o.yaw = a.yaw + dy * k;
    o.pitch = a.pitch + (b.pitch - a.pitch) * k; o.roll = a.roll + (b.roll - a.roll) * k;
    Object.keys(o.j).forEach(function (n) { var A = a.j[n], B = b.j[n]; o.j[n] = [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k]; });
    return o;
  }
  function ease(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }
  // knee bend that keeps the feet on the floor
  function bend(p, a) {
    var S = skeleton();
    p.j.thighL[0] = -a; p.j.shinL[0] = 2 * a; p.j.thighR[0] = -a; p.j.shinR[0] = 2 * a;
    p.y -= S.thighLen * (1 - Math.cos(a)) * 2;
  }

  function pulse(ph) { return Math.pow(Math.max(0, Math.cos(ph * Math.PI * 2)), 2); } // 1 on the beat
  var DANCES = {
    bounce: function (p, b, ph) {
      bend(p, 0.12 + 0.16 * (1 - pulse(ph)));
      var s = Math.sin(b * Math.PI);
      p.j.uArmL = [-0.6 - 0.5 * s, 0, 0.35]; p.j.lArmL = [-1.2, 0, 0]; p.j.uArmR = [-0.6 + 0.5 * s, 0, -0.35]; p.j.lArmR = [-1.2, 0, 0];
      p.j.head = [0.18 * pulse(ph), 0, 0]; p.j.torso = [0.06, 0.15 * s, 0];
    },
    wave: function (p, b, ph) {
      var s = Math.sin(b * Math.PI / 2);
      bend(p, 0.1 + 0.08 * (1 - pulse(ph)));
      p.j.uArmL = [0, 0, 2.6 + 0.3 * s]; p.j.lArmL = [0, 0, 0.2 * s]; p.j.uArmR = [0, 0, -2.6 + 0.3 * s]; p.j.lArmR = [0, 0, 0.2 * s];
      p.roll += 0.1 * s; p.x += 0.12 * s; p.j.torso = [0, 0, -0.1 * s]; p.j.head = [0.1 * pulse(ph), 0, 0.15 * s];
    },
    twostep: function (p, b, ph) {
      var side = Math.sin(b * Math.PI), lift = Math.max(0, Math.sin(b * Math.PI * 2));
      p.x += 0.22 * side; bend(p, 0.15 + 0.1 * (1 - pulse(ph)));
      if (side > 0) { p.j.thighR[0] -= 0.5 * lift; p.j.shinR[0] += 0.8 * lift; } else { p.j.thighL[0] -= 0.5 * lift; p.j.shinL[0] += 0.8 * lift; }
      p.j.uArmL = [-0.4 + 0.5 * side, 0, 0.3]; p.j.lArmL = [-1.4, 0, 0]; p.j.uArmR = [-0.4 - 0.5 * side, 0, -0.3]; p.j.lArmR = [-1.4, 0, 0];
      p.j.torso = [0.05, -0.25 * side, 0]; p.j.head = [0.12 * pulse(ph), 0.2 * side, 0];
    },
    roof: function (p, b, ph) { // raise the roof
      var up = pulse(ph);
      bend(p, 0.18 + 0.12 * (1 - up));
      p.j.uArmL = [0, 0, 2.2 + 0.5 * up]; p.j.lArmL = [0, 0, 1.2 - 0.8 * up]; p.j.uArmR = [0, 0, -2.2 - 0.5 * up]; p.j.lArmR = [0, 0, -1.2 + 0.8 * up];
      p.j.head = [-0.2 * up, 0, 0]; p.yaw += 0.15 * Math.sin(b * Math.PI / 2);
    },
    shuffle: function (p, b) { // running man-ish
      var s = Math.sin(b * Math.PI), c = Math.cos(b * Math.PI);
      bend(p, 0.18);
      p.j.thighL[0] = -0.2 - 0.7 * Math.max(0, s); p.j.shinL[0] = 0.4 + 1.0 * Math.max(0, s);
      p.j.thighR[0] = -0.2 - 0.7 * Math.max(0, -s); p.j.shinR[0] = 0.4 + 1.0 * Math.max(0, -s);
      p.y += 0.05 * Math.abs(c);
      p.j.uArmL = [-0.9 * s, 0, 0.2]; p.j.lArmL = [-1.3, 0, 0]; p.j.uArmR = [0.9 * s, 0, -0.2]; p.j.lArmR = [-1.3, 0, 0];
      p.j.torso = [0.12, 0, 0];
    },
    robot: function (p, b, ph) {
      var k = Math.floor(b) % 4, sn = 1 - Math.exp(-ph * 18);
      var poses = [[[-1.57, 0, 0.1], [0, 0, 0], [0, 0, -0.1], [-1.57, 0, 0]], [[0, 0, 1.4], [0, 0, 1.4], [0, 0, -1.4], [0, 0, -1.4]], [[-1.57, 0, 0], [-1.57, 0, 0], [0, 0, -0.2], [0, 0, 0]], [[0, 0, 1.57], [0, 0, -1.57], [0, 0, -1.57], [0, 0, 1.57]]];
      var A = poses[k], Bp = poses[(k + 3) % 4];
      function mix(a, b2) { return [b2[0] + (a[0] - b2[0]) * sn, b2[1] + (a[1] - b2[1]) * sn, b2[2] + (a[2] - b2[2]) * sn]; }
      p.j.uArmL = mix(A[0], Bp[0]); p.j.lArmL = mix(A[1], Bp[1]); p.j.uArmR = mix(A[2], Bp[2]); p.j.lArmR = mix(A[3], Bp[3]);
      p.j.head = [0, [0.4, 0, -0.4, 0][k] * sn, 0]; p.yaw += [0, 0.3, 0, -0.3][k] * sn;
      bend(p, 0.08);
    },
    spin: function (p, b, ph) { // arms out, a full spin over 2 beats every 8
      var cyc = b % 8, k = cyc < 2 ? ease(cyc / 2) : 0;
      p.yaw += k * Math.PI * 2;
      bend(p, 0.12 + 0.1 * (1 - pulse(ph)));
      p.j.uArmL = [0, 0, 1.45 + 0.2 * Math.sin(b * Math.PI)]; p.j.lArmL = [0, 0, 0.2]; p.j.uArmR = [0, 0, -1.45 - 0.2 * Math.sin(b * Math.PI)]; p.j.lArmR = [0, 0, -0.2];
      p.j.head = [-0.15, 0, 0];
    },
    champion: function (p, b, ph) { // winner: fist pumps, jump on the bar
      var bar = b % 4, jump = bar < 1 ? Math.sin(bar * Math.PI) : 0, up = pulse(ph);
      p.y += 0.35 * jump;
      if (jump > 0) { p.j.thighL = [-0.5 * jump, 0, 0]; p.j.shinL = [1.0 * jump, 0, 0]; p.j.thighR = [-0.5 * jump, 0, 0]; p.j.shinR = [1.0 * jump, 0, 0]; }
      else bend(p, 0.12 + 0.14 * (1 - up));
      var alt = Math.floor(b) % 2;
      p.j.uArmL = alt ? [0, 0, 2.9] : [-0.5, 0, 0.5]; p.j.lArmL = alt ? [0, 0, 0.1 * up] : [-1.9, 0, 0];
      p.j.uArmR = alt ? [-0.5, 0, -0.5] : [0, 0, -2.9]; p.j.lArmR = alt ? [-1.9, 0, 0] : [0, 0, -0.1 * up];
      p.j.head = [-0.25, 0, 0];
    }
  };
  var DANCE_LIST = ['bounce', 'wave', 'twostep', 'roof', 'shuffle', 'robot', 'spin'];
  function standPose(x, z, yaw) { var S = skeleton(), p = blank(); p.x = x; p.y = S.ok ? S.c.pelvis.y : 0.9; p.z = z; p.yaw = yaw; p.j.uArmL[2] = 0.12; p.j.uArmR[2] = -0.12; return p; }
  function walkPose(x, z, yaw, ph) {
    var p = standPose(x, z, yaw), s = Math.sin(ph * Math.PI * 2);
    p.j.thighL[0] = -0.55 * s; p.j.thighR[0] = 0.55 * s; p.j.shinL[0] = 0.6 * Math.max(0, -s) + 0.15; p.j.shinR[0] = 0.6 * Math.max(0, s) + 0.15;
    p.j.uArmL[0] = 0.5 * s; p.j.uArmR[0] = -0.5 * s; p.j.lArmL[0] = -0.4; p.j.lArmR[0] = -0.4;
    p.y += 0.04 * Math.abs(Math.cos(ph * Math.PI * 2)) - 0.03; p.pitch = 0.06;
    return p;
  }
  function sitPose(seat, look, b, ph) {
    var S = skeleton(), p = blank();
    p.x = seat.x; p.z = seat.z; p.yaw = seat.yaw;
    p.y = seat.h + (S.half.thighL ? S.half.thighL.z : 0.1) + S.pelvisAboveHip;
    p.pitch = -0.08;
    p.j.thighL = [-1.5, 0, 0.06]; p.j.thighR = [-1.5, 0, -0.06]; p.j.shinL = [1.5, 0, 0]; p.j.shinR = [1.5, 0, 0];
    p.j.uArmL = [-0.55, 0, 0.12]; p.j.lArmL = [-0.75, 0, 0]; p.j.uArmR = [-0.55, 0, -0.12]; p.j.lArmR = [-0.75, 0, 0];
    p.j.head = [0.07 * pulse(ph) - 0.12, 0, 0]; p.j.torso = [0.02, 0, 0];
    if (look === 'cheer') { p.j.uArmL = [0, 0, 2.6]; p.j.lArmL = [0, 0, 0.2]; p.j.uArmR = [0, 0, -2.6]; p.j.lArmR = [0, 0, -0.2]; p.j.torso = [-0.1, 0, 0]; }
    return p;
  }

  // ------------------------------------------------------------------ scene helpers
  function M(c, o) { o = o || {}; var m = new THREE.MeshLambertMaterial({ color: c }); if (o.em != null) m.emissive = new THREE.Color(o.em); if (o.emMap) { m.emissiveMap = o.emMap; m.emissive = new THREE.Color(o.emc || 0xffffff); } if (o.map) m.map = o.map; return m; }
  function B(c) { return new THREE.MeshBasicMaterial({ color: c }); }
  function box(g, s, p, mat, o) {
    o = o || {};
    var m = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), typeof mat === 'number' ? M(mat) : mat);
    m.position.set(p[0], p[1], p[2]); if (o.ry) m.rotation.y = o.ry; if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz;
    m.castShadow = o.cast !== false; m.receiveShadow = true; g.add(m); return m;
  }
  function cyl(g, r1, r2, h, p, mat, seg, o) {
    o = o || {};
    var m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg || 12, 1, !!o.open), typeof mat === 'number' ? M(mat) : mat);
    m.position.set(p[0], p[1], p[2]); m.castShadow = o.cast !== false; m.receiveShadow = true; if (o.rz) m.rotation.z = o.rz; if (o.rx) m.rotation.x = o.rx; g.add(m); return m;
  }
  function gradTex(stops) {
    var c = document.createElement('canvas'); c.width = 4; c.height = 256; var g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); }); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    var t = new THREE.CanvasTexture(c); t.magFilter = THREE.LinearFilter; return t;
  }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function windowsTex(cols, rows, lit, seed, wall) {
    var c = document.createElement('canvas'); c.width = cols * 16; c.height = rows * 20; var g = c.getContext('2d');
    var r = mulberry32(seed || 1);
    g.fillStyle = wall || '#000'; g.fillRect(0, 0, c.width, c.height);
    for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
      var on = r() < lit; g.fillStyle = on ? ['#ffd79a', '#ffe9c2', '#ffc27a', '#cfe6ff'][(r() * 4) | 0] : (wall ? 'rgba(0,0,0,.35)' : '#05060a');
      g.fillRect(x * 16 + 4, y * 20 + 5, 8, 11);
    }
    var t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t;
  }
  function textTex(lines, w, h, bg, fg) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach(function (l, i) { g.font = l[1]; g.fillText(l[0], w / 2, h / 2 + (i - (lines.length - 1) / 2) * (h / (lines.length + 0.6))); });
    return new THREE.CanvasTexture(c);
  }
  // string of bulbs along a sagging line a->b
  function bulbs(g, a, b, n, sag, colors, list) {
    var geo = new THREE.SphereGeometry(0.05, 8, 6), wire = [];
    for (var i = 0; i <= n; i++) {
      var k = i / n, x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k - sag * 4 * k * (1 - k), z = a[2] + (b[2] - a[2]) * k;
      wire.push(new THREE.Vector3(x, y, z));
      if (i > 0 && i < n) { var m = new THREE.Mesh(geo, B(colors[i % colors.length])); m.position.set(x, y - 0.08, z); g.add(m); list.push({ m: m, base: new THREE.Color(colors[i % colors.length]), i: i }); }
    }
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: 0x222222 })));
  }
  function chair(g, x, z, yaw, col, kind) {
    var c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = yaw; g.add(c);
    if (kind === 'log') { cyl(c, 0.22, 0.24, 1.0, [0, 0.22, 0], 0x6b4a2f, 10, { rz: Math.PI / 2 }); return 0.44; }
    if (kind === 'crate') { box(c, [0.6, 0.42, 0.55], [0, 0.21, 0], 0xa57c4a); box(c, [0.62, 0.05, 0.57], [0, 0.42, 0], 0x8e6538); return 0.45; }
    if (kind === 'deck') {
      box(c, [0.6, 0.06, 0.6], [0, 0.4, 0], col); box(c, [0.6, 0.7, 0.06], [0, 0.72, -0.34], col, { rx: -0.25 });
      [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]].forEach(function (l) { box(c, [0.04, 0.4, 0.04], [l[0], 0.2, l[1]], 0xdddddd); });
      return 0.43;
    }
    box(c, [0.52, 0.05, 0.5], [0, 0.42, 0], col); box(c, [0.52, 0.5, 0.05], [0, 0.69, -0.25], col);
    [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]].forEach(function (l) { box(c, [0.04, 0.42, 0.04], [l[0], 0.21, l[1]], 0x555555); });
    return 0.45;
  }
  function speaker(g, x, y, z, s, yaw) {
    var sp = new THREE.Group(); sp.position.set(x, y, z); sp.rotation.y = yaw || 0; g.add(sp);
    box(sp, [0.8 * s, 1.2 * s, 0.6 * s], [0, 0.6 * s, 0], 0x1b1c1f);
    var cones = [];
    [[0, 0.82, 0.18], [0, 0.36, 0.28]].forEach(function (c) { cones.push(cyl(sp, c[2] * s, c[2] * s, 0.05, [0, c[1] * s, 0.31 * s], M(0x3a3c40), 16, { rx: Math.PI / 2, cast: false })); });
    return { g: sp, cones: cones };
  }

  // ------------------------------------------------------------------ variants
  // common layout: dance floor at origin, dancers face +Z; screen at z = -9 facing +Z; seats at z = -3.6 facing -Z.
  var SCREEN = { z: -9, y0: 1.1, w: 6.4, h: 3.6 };
  function screenRig(g, style) {
    var sg = new THREE.Group(); sg.position.set(0, 0, SCREEN.z); g.add(sg);
    var frameCol = style === 'inflatable' ? 0x2f6fd6 : style === 'led' ? 0x111214 : 0x2a2b2e;
    var fw = SCREEN.w + 0.5, fh = SCREEN.h + 0.5, cy = SCREEN.y0 + SCREEN.h / 2;
    if (style === 'inflatable') {
      cyl(sg, 0.32, 0.32, fh + 0.3, [-fw / 2, cy, 0], frameCol, 12); cyl(sg, 0.32, 0.32, fh + 0.3, [fw / 2, cy, 0], frameCol, 12);
      cyl(sg, 0.32, 0.32, fw + 0.6, [0, cy + fh / 2, 0], frameCol, 12, { rz: Math.PI / 2 }); cyl(sg, 0.32, 0.32, fw + 0.6, [0, SCREEN.y0 - 0.2, 0], frameCol, 12, { rz: Math.PI / 2 });
      box(sg, [fw + 1.2, 0.2, 1.6], [0, 0.1, 0.2], 0x2f6fd6);
    } else if (style === 'wall') {
      box(sg, [fw, fh, 0.06], [0, cy, -0.05], 0x111111, { cast: false });
    } else {
      box(sg, [fw, fh, 0.12], [0, cy, -0.08], frameCol);
      if (style !== 'led') { box(sg, [0.12, cy + fh / 2, 0.12], [-fw / 2 - 0.1, (cy + fh / 2) / 2, -0.1], 0x333333); box(sg, [0.12, cy + fh / 2, 0.12], [fw / 2 + 0.1, (cy + fh / 2) / 2, -0.1], 0x333333); }
    }
    var idle = textTex([['CUBE RAGDOLL RACE', '400 64px Anton, Impact, sans-serif'], ['la fête continue…', '600 30px Inter, Arial, sans-serif']], 512, 288, '#15171a', '#f3efe6');
    var mat = new THREE.MeshBasicMaterial({ map: idle, toneMapped: false });
    var plane = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), mat);
    plane.position.set(0, cy, 0.0); sg.add(plane);
    var glow = new THREE.PointLight(0x9fb8ff, 0, 9); glow.position.set(0, cy, 1.5); sg.add(glow);
    return { group: sg, plane: plane, mat: mat, idle: idle, glow: glow };
  }
  function seatsRow(g, n, kind, col) {
    var seats = [], sp = n <= 2 ? 1.3 : 1.15;
    for (var i = 0; i < n; i++) {
      var x = (i - (n - 1) / 2) * sp, z = -3.6 + (i % 2) * 0.12;
      var h = chair(g, x, z, Math.PI, Array.isArray(col) ? col[i % col.length] : col, kind);
      seats.push({ x: x, z: z, yaw: Math.PI, h: h });
    }
    return seats;
  }

  var BUILD = {};
  // 1) rooftop at sunset
  BUILD.toit = function (S, n) {
    var g = S.scene, i;
    g.background = gradTex([[0, '#2b2a5c'], [0.42, '#c2577a'], [0.7, '#ff9a4d'], [0.86, '#ffd38a'], [1, '#ffd38a']]);
    g.fog = new THREE.Fog(0xe98a6a, 30, 110);
    g.add(new THREE.HemisphereLight(0xffc8a0, 0x4a3a5a, 0.75));
    var sun = new THREE.DirectionalLight(0xffb070, 1.0); sun.position.set(-18, 9, -30); S.sun = sun; g.add(sun); g.add(sun.target);
    box(g, [26, 0.4, 24], [0, -0.2, -2], 0x8f8478);
    for (i = -2; i <= 2; i++) box(g, [4.6, 0.02, 22], [i * 5, 0.01, -2], i % 2 ? 0x837a6f : 0x8a8075, { cast: false });
    [[0, -14, 26, 0.3], [0, 10, 26, 0.3], [-13, -2, 0.3, 24], [13, -2, 0.3, 24]].forEach(function (w) { box(g, [w[2], 0.9, w[3]], [w[0], 0.45, w[1]], 0xb3a593); box(g, [w[2] + 0.1, 0.08, w[3] + 0.1], [w[0], 0.94, w[1]], 0xd2c6b4); });
    var r = mulberry32(7), win = windowsTex(8, 30, 0.35, 3);
    for (i = 0; i < 46; i++) {
      var a = (i / 46) * Math.PI * 2 + r() * 0.08, d = 34 + r() * 40, hh = 10 + r() * 40, w = 5 + r() * 8;
      var b = box(g, [w, hh, w], [Math.sin(a) * d, -28 + hh / 2, Math.cos(a) * d - 2], M([0x3a2f4f, 0x463653, 0x2f2a45, 0x53405a][i % 4], { emMap: win, emc: 0xffc890 }), { cast: false });
      b.rotation.y = r() * 0.4;
    }
    var sd = new THREE.Mesh(new THREE.CircleGeometry(5, 32), new THREE.MeshBasicMaterial({ color: 0xffe0a0, fog: false })); sd.position.set(-30, 7, -70); sd.lookAt(0, 2, 0); g.add(sd);
    var wt = new THREE.Group(); wt.position.set(9.5, 0, -11); g.add(wt);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (l) { box(wt, [0.15, 3.2, 0.15], [l[0] * 0.9, 1.6, l[1] * 0.9], 0x5a4535); });
    cyl(wt, 1.4, 1.4, 2.4, [0, 4.4, 0], 0x7a5a42, 16); var roof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1, 16), M(0x4f3a2c)); roof.position.set(0, 6.1, 0); roof.castShadow = true; wt.add(roof);
    box(g, [1.6, 1.0, 1.2], [-10, 0.5, -6], 0xc9c9c3); box(g, [1.6, 1.0, 1.2], [-10, 0.5, -4.4], 0xc9c9c3);
    cyl(g, 0.5, 0.5, 0.15, [-10, 1.05, -6], 0x666666, 16); cyl(g, 0.5, 0.5, 0.15, [-10, 1.05, -4.4], 0x666666, 16);
    cyl(g, 0.25, 0.25, 1.4, [8, 0.7, 4], 0x9a9a9a, 10);
    box(g, [3.4, 2.8, 3], [-9.5, 1.4, 5], 0xa79784); box(g, [1, 2.1, 0.06], [-9.5, 1.05, 3.48], 0x2c4a5a);
    box(g, [2.4, 1.0, 0.9], [5.2, 0.5, -1.6], 0x22252a); box(g, [0.7, 0.06, 0.5], [4.8, 1.03, -1.6], 0x111111); box(g, [0.7, 0.06, 0.5], [5.6, 1.03, -1.6], 0x111111);
    S.speakers.push(speaker(g, 3.4, 0, -2.2, 1, 0.35), speaker(g, 7.0, 0, -2.2, 1, -0.35));
    var poles = [[-6, -6], [6, -6], [6, 5], [-6, 5]];
    poles.forEach(function (p) { box(g, [0.12, 3.6, 0.12], [p[0], 1.8, p[1]], 0x3a3a3a); });
    var cols = [0xffd27a, 0xffb35c, 0xfff0c0];
    for (i = 0; i < 4; i++) { var A2 = poles[i], B2 = poles[(i + 1) % 4]; bulbs(g, [A2[0], 3.5, A2[1]], [B2[0], 3.5, B2[1]], 14, 0.6, cols, S.bulbs); }
    var pl = new THREE.PointLight(0xffb060, 0.6, 14); pl.position.set(0, 3, 0); g.add(pl); S.pulseLights.push({ l: pl, base: 0.6 });
    [[-11.5, 8], [11.5, 8], [-11.5, -12]].forEach(function (p) { box(g, [0.9, 0.6, 0.9], [p[0], 0.3, p[1]], 0x8a5a3a); var bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), M(0x4f7d3a)); bush.position.set(p[0], 1.05, p[1]); bush.castShadow = true; g.add(bush); });
    S.screen = screenRig(g, 'poles');
    S.seats = seatsRow(g, n, 'deck', [0xe8743b, 0x2a9d8f, 0xd9b23a, 0x3a7bd5]);
    S.cam0 = { r: 7, h: 2.3 };
  };
  // 2) street block party (evening)
  BUILD.rue = function (S, n) {
    var g = S.scene, i;
    g.background = gradTex([[0, '#1d2a4f'], [0.55, '#4a5a8a'], [0.85, '#d88a6a'], [1, '#e8a070']]);
    g.fog = new THREE.Fog(0x6a6a8a, 25, 80);
    g.add(new THREE.HemisphereLight(0xb8c4ff, 0x3a3030, 0.7));
    var sun = new THREE.DirectionalLight(0xffc89a, 0.65); sun.position.set(14, 18, 10); S.sun = sun; g.add(sun); g.add(sun.target);
    box(g, [12, 0.2, 60], [0, -0.1, -8], 0x3c3e42);
    for (var z = -36; z < 22; z += 4) box(g, [0.18, 0.01, 2], [0, 0.005, z], 0xe9e4d8, { cast: false });
    [-1, 1].forEach(function (s) {
      box(g, [3.5, 0.32, 60], [s * 7.75, 0.0, -8], 0x9d968b); box(g, [0.2, 0.34, 60], [s * 6.05, 0.0, -8], 0xbab3a6);
      for (var i2 = 0; i2 < 6; i2++) {
        var z0 = -34 + i2 * 9.5, hh = 11 + ((i2 * 7 + (s > 0 ? 3 : 0)) % 5) * 2.2, col = [0xb9876a, 0xc9b49a, 0x9a6b58, 0xd5c2a5, 0x8a7d70][(i2 + (s > 0 ? 2 : 0)) % 5];
        var wt = windowsTex(5, Math.round(hh / 2.6), 0.55, 10 + i2 + (s > 0 ? 30 : 0), '#' + ('00000' + col.toString(16)).slice(-6));
        box(g, [4, hh, 9.4], [s * 11.5, hh / 2, z0], M(0xffffff, { map: wt, emMap: wt, emc: 0x6a5030 }));
        box(g, [4.3, 0.4, 9.6], [s * 11.5, hh + 0.2, z0], 0x5a4a40);
        box(g, [0.1, 2.4, 6], [s * 9.45, 1.4, z0], M(0x2a3238, { em: 0x2a2416 }));
        var aw = box(g, [1.6, 0.1, 6.4], [s * 8.8, 2.9, z0], [0xc2361a, 0x2a9d8f, 0xd9b23a, 0x3a7bd5][i2 % 4]); aw.rotation.z = s * 0.25;
      }
      for (var k = 0; k < 4; k++) {
        var lz = -26 + k * 12; box(g, [0.14, 4.6, 0.14], [s * 6.4, 2.3, lz], 0x2b2b2b); box(g, [0.9, 0.1, 0.14], [s * 6.0, 4.6, lz], 0x2b2b2b);
        box(g, [0.5, 0.18, 0.3], [s * 5.6, 4.5, lz], B(0xffe2a8), { cast: false });
      }
    });
    var l1 = new THREE.PointLight(0xffd090, 0.7, 16); l1.position.set(0, 4, 0); g.add(l1); S.pulseLights.push({ l: l1, base: 0.7 });
    var wt2 = windowsTex(10, 6, 0.6, 77, '#8f7a68');
    box(g, [16, 14, 3], [0, 7, SCREEN.z - 1.8], M(0xffffff, { map: wt2 }));
    box(g, [8, 5.2, 0.1], [0, 3.0, SCREEN.z - 0.25], 0xe8e2d6, { cast: false });
    var flagCols = [0xc2361a, 0xffd23f, 0x2a9d8f, 0x3a7bd5, 0xe8743b, 0xffffff];
    var fgeo = new THREE.BufferGeometry(); fgeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.22, 0, 0, 0.22, 0, 0, 0, -0.42, 0], 3)); fgeo.computeVertexNormals();
    for (var r = 0; r < 4; r++) {
      var zz = -7 + r * 3.6, a = [-6.1, 4.2, zz - 1.2], b2 = [6.1, 4.2, zz + 1.2], nn = 16, pts = [];
      for (i = 0; i <= nn; i++) {
        var k2 = i / nn, x = a[0] + (b2[0] - a[0]) * k2, y = a[1] - 0.9 * 4 * k2 * (1 - k2), zf = a[2] + (b2[2] - a[2]) * k2; pts.push(new THREE.Vector3(x, y, zf));
        if (i && i < nn) { var f = new THREE.Mesh(fgeo, new THREE.MeshLambertMaterial({ color: flagCols[(i + r) % flagCols.length], side: THREE.DoubleSide })); f.position.set(x, y, zf); f.rotation.y = -Math.atan2(b2[2] - a[2], b2[0] - a[0]); g.add(f); S.flags.push(f); }
      }
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x222222 })));
    }
    var ft = new THREE.Group(); ft.position.set(-4.3, 0, 6); ft.rotation.y = Math.PI / 2; g.add(ft);
    box(ft, [5, 2.6, 2.2], [0, 1.6, 0], 0xf3efe6); box(ft, [5.02, 0.5, 2.22], [0, 2.4, 0], 0xff6a13); box(ft, [3, 1, 0.05], [0, 1.9, 1.12], M(0x2a2e33, { em: 0x3a2a10 }));
    [[-1.7, 1.1], [1.7, 1.1], [-1.7, -1.1], [1.7, -1.1]].forEach(function (w) { cyl(ft, 0.4, 0.4, 0.3, [w[0], 0.4, w[1]], 0x1a1a1a, 12, { rx: Math.PI / 2 }); });
    var fts = textTex([['FRITES', '400 54px Anton, Impact, sans-serif']], 256, 64, '#ff6a13', '#fff'); box(ft, [2.2, 0.5, 0.05], [0, 2.4, 1.13], new THREE.MeshBasicMaterial({ map: fts }), { cast: false });
    S.speakers.push(speaker(g, 4.4, 0, -1.2, 1.2, -0.5), speaker(g, 4.4, 1.44, -1.2, 0.9, -0.5), speaker(g, -4.6, 0, -1.6, 1.2, 0.5));
    box(g, [1.8, 0.95, 0.8], [3.0, 0.48, -2.3], 0x26292e);
    [-3.5, 3.5].forEach(function (x2) { box(g, [2, 0.9, 0.08], [x2, 0.6, 12], 0xd9d4ca); box(g, [2, 0.15, 0.1], [x2, 0.85, 12], 0xc2361a); });
    S.screen = screenRig(g, 'wall');
    S.seats = seatsRow(g, n, 'chair', [0xffffff, 0x2a9d8f, 0xc2361a, 0xd9b23a]);
    S.cam0 = { r: 7.5, h: 2.4 };
  };
  // 3) warehouse rave
  BUILD.entrepot = function (S, n) {
    var g = S.scene, i;
    g.background = new THREE.Color(0x07060c);
    g.fog = new THREE.Fog(0x120a1e, 10, 42);
    g.add(new THREE.HemisphereLight(0x5a4a8a, 0x100c14, 0.55));
    var sun = new THREE.DirectionalLight(0x8a7aff, 0.35); sun.position.set(6, 14, 8); S.sun = sun; g.add(sun); g.add(sun.target);
    box(g, [30, 0.2, 32], [0, -0.1, -4], 0x34333a);
    var bc = document.createElement('canvas'); bc.width = 128; bc.height = 64; var bg = bc.getContext('2d'); bg.fillStyle = '#3a2420'; bg.fillRect(0, 0, 128, 64);
    for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) { bg.fillStyle = ['#5a3328', '#4e2c24', '#633a2d'][(x + y * 3) % 3]; bg.fillRect(x * 16 + (y % 2) * 8 + 1, y * 8 + 1, 14, 6); }
    var btex = new THREE.CanvasTexture(bc); btex.wrapS = btex.wrapT = THREE.RepeatWrapping; btex.repeat.set(8, 3);
    box(g, [30, 11, 0.5], [0, 5.5, -16], M(0xffffff, { map: btex })); box(g, [0.5, 11, 32], [-15, 5.5, -4], M(0xffffff, { map: btex })); box(g, [0.5, 11, 32], [15, 5.5, -4], M(0xffffff, { map: btex }));
    for (var cx = -9; cx <= 9; cx += 6) for (var cz = -12; cz <= 6; cz += 9) box(g, [0.45, 9, 0.45], [cx, 4.5, cz], 0x50545a);
    for (cz = -12; cz <= 6; cz += 3) box(g, [28, 0.3, 0.3], [0, 8.6, cz], 0x2a2c30);
    box(g, [8, 0.8, 3], [0, 0.4, -11.5], 0x1a1a1f); box(g, [2.6, 1.1, 0.8], [0, 1.35, -11], 0x0e0e12);
    S.speakers.push(speaker(g, -4.6, 0, -9.6, 1.4, 0.25), speaker(g, 4.6, 0, -9.6, 1.4, -0.25), speaker(g, -4.6, 1.68, -9.6, 1.1, 0.25), speaker(g, 4.6, 1.68, -9.6, 1.1, -0.25));
    var beamCols = [0xff2a6d, 0x2ad1ff, 0xb84dff, 0xffd23f];
    for (i = 0; i < 6; i++) {
      var cone = new THREE.Mesh(new THREE.ConeGeometry(1.4, 8, 20, 1, true), new THREE.MeshBasicMaterial({ color: beamCols[i % 4], transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      var piv = new THREE.Group(); piv.position.set(-7.5 + i * 3, 8.4, -2 - (i % 2) * 4); cone.position.y = -4; piv.add(cone); g.add(piv);
      S.beams.push({ p: piv, m: cone, i: i });
    }
    for (i = 0; i < 10; i++) {
      var ls = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 26), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x4dff9a : 0xff3b6b, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      var lp = new THREE.Group(); lp.position.set(0, 2.4, -11); ls.position.z = 13; lp.add(ls); g.add(lp); S.lasers.push({ p: lp, i: i });
    }
    for (i = 0; i < 4; i++) S.neons.push(box(g, [26, 0.08, 0.08], [0, 8.35, -10 + i * 4.5], B(beamCols[i]), { cast: false }));
    ['#ff2a6d', '#2ad1ff'].forEach(function (c, k) { var pl = new THREE.PointLight(new THREE.Color(c), 1.1, 16); pl.position.set(k ? 5 : -5, 4, -2); g.add(pl); S.pulseLights.push({ l: pl, base: 1.1 }); });
    var neon = textTex([['RAVE', '400 120px Anton, Impact, sans-serif']], 512, 160, 'rgba(0,0,0,0)', '#ff2a6d');
    var nm = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.25), new THREE.MeshBasicMaterial({ map: neon, transparent: true, fog: false })); nm.position.set(-14.7, 5, -4); nm.rotation.y = Math.PI / 2; g.add(nm);
    [[-11, 4], [-11.6, 5.2], [11, -6], [11.5, 2]].forEach(function (p, k) { box(g, [1.1, 1.1, 1.1], [p[0], 0.55 + (k === 1 ? 1.1 : 0), p[1] - (k === 1 ? 1.2 : 0)], 0x8e6538); });
    S.screen = screenRig(g, 'led');
    S.screen.group.position.y = 1.2;
    S.seats = seatsRow(g, n, 'crate');
    S.cam0 = { r: 7, h: 2.1 };
    S.strobe = true;
  };
  // 4) quay / beach party at dusk
  BUILD.quai = function (S, n) {
    var g = S.scene, i;
    g.background = gradTex([[0, '#0f1940'], [0.45, '#3a3f7a'], [0.75, '#c46a8a'], [0.9, '#ffb07a'], [1, '#ffb07a']]);
    g.fog = new THREE.Fog(0x8a6a8a, 30, 120);
    g.add(new THREE.HemisphereLight(0x9ab0ff, 0x5a4030, 0.7));
    var sun = new THREE.DirectionalLight(0xffb08a, 0.7); sun.position.set(20, 10, -30); S.sun = sun; g.add(sun); g.add(sun.target);
    box(g, [40, 0.4, 18], [0, -0.25, 4], 0xd9c08a);
    for (i = -14; i < 14; i++) box(g, [1.0, 0.14, 12], [i * 1.05 + 0.5, 0.0, -6], i % 3 ? 0x9a7550 : 0x8c6a48);
    var sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), new THREE.MeshLambertMaterial({ color: 0x1d4466, emissive: 0x0a1a2a }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -112); g.add(sea);
    var glint = new THREE.Mesh(new THREE.PlaneGeometry(6, 90), new THREE.MeshBasicMaterial({ color: 0xffb080, transparent: true, opacity: 0.35, fog: false }));
    glint.rotation.x = -Math.PI / 2; glint.position.set(14, -0.55, -60); glint.rotation.z = -0.2; g.add(glint);
    var sd = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ color: 0xffc890, fog: false })); sd.position.set(30, 4, -110); sd.lookAt(0, 3, 0); g.add(sd);
    box(g, [30, 1.2, 0.8], [0, -0.5, -12.4], 0x8b8681);
    for (i = -3; i <= 3; i++) cyl(g, 0.22, 0.28, 0.7, [i * 4, 0.35, -11.6], 0x2b2b2b, 10);
    var boat = new THREE.Group(); boat.position.set(-12, -0.4, -26); g.add(boat);
    box(boat, [9, 1.4, 3], [0, 0.4, 0], 0xf3efe6); box(boat, [3, 1.6, 2.2], [-1, 1.9, 0], 0xd8d2c4); box(boat, [0.12, 7, 0.12], [1.8, 4, 0], 0x6a5a4a);
    [[-11, 6], [12, 7], [-13.5, -2], [10.5, -3]].forEach(function (p, k) {
      var tr = new THREE.Group(); tr.position.set(p[0], 0, p[1]); g.add(tr);
      for (var s2 = 0; s2 < 7; s2++) { var seg = box(tr, [0.36 - s2 * 0.02, 0.8, 0.36 - s2 * 0.02], [s2 * 0.08 * (k % 2 ? 1 : -1), 0.4 + s2 * 0.78, 0], 0x7a5a3a); seg.rotation.z = (k % 2 ? -1 : 1) * 0.05; }
      for (var lf = 0; lf < 6; lf++) {
        var leaf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 0.5), M(0x3f7a3a)), a = lf / 6 * Math.PI * 2;
        leaf.position.set(0.5 * (k % 2 ? 1 : -1) + Math.cos(a) * 1.1, 5.6, Math.sin(a) * 1.1); leaf.rotation.y = -a; leaf.rotation.z = -0.35; leaf.castShadow = true; tr.add(leaf);
      }
    });
    var fire = new THREE.Group(); fire.position.set(-5.5, 0, 3.5); g.add(fire);
    for (i = 0; i < 5; i++) { var lg = box(fire, [1.2, 0.16, 0.16], [0, 0.1, 0], 0x5a3a22); lg.rotation.y = i * 0.63; }
    var flames = [];
    [0xffb020, 0xff6a13, 0xffe070].forEach(function (c, k) { var fl = new THREE.Mesh(new THREE.ConeGeometry(0.35 - k * 0.08, 1.1 - k * 0.2, 8), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85 })); fl.position.y = 0.55; fire.add(fl); flames.push(fl); });
    var fll = new THREE.PointLight(0xff8a3a, 1.4, 12); fll.position.set(0, 1.2, 0); fire.add(fll); S.fire = { flames: flames, light: fll };
    [[-8, 5], [-3.2, 6]].forEach(function (p) { chair(g, p[0], p[1], Math.atan2(-5.5 - p[0], 3.5 - p[1]), 0, 'log'); });
    var cols = [0xff6a6a, 0xffd23f, 0x6ad7ff, 0x9aff8a];
    bulbs(g, [-9, 3.2, -10], [9, 3.2, -10], 20, 0.5, cols, S.bulbs); bulbs(g, [-9, 3.2, -10], [-9, 3.2, 8], 18, 0.6, cols, S.bulbs); bulbs(g, [9, 3.2, -10], [9, 3.2, 8], 18, 0.6, cols, S.bulbs);
    [[-9, -10], [9, -10], [-9, 8], [9, 8]].forEach(function (p) { box(g, [0.14, 3.3, 0.14], [p[0], 1.65, p[1]], 0x6b4a2f); });
    S.speakers.push(speaker(g, 5.5, 0, -2, 1.1, -0.4), speaker(g, -5.5, 0, -2.4, 1.1, 0.4));
    for (i = 0; i < 5; i++) { var bird = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.16), B(0xf3efe6)); g.add(bird); S.birds.push({ m: bird, r: 9 + i * 2.5, h: 9 + i * 1.2, sp: 0.25 + i * 0.05, ph: i * 1.3 }); }
    S.screen = screenRig(g, 'inflatable');
    S.seats = seatsRow(g, n, 'deck', [0x3a7bd5, 0xffd23f, 0xc2361a, 0x2a9d8f]);
    S.cam0 = { r: 7.5, h: 2.2 };
    S.gulls = true;
  };
  // 5) park at night: garden party under trees with fairy lights and a projector
  BUILD.parc = function (S, n) {
    var g = S.scene, i;
    g.background = gradTex([[0, '#0a1430'], [0.6, '#1f3460'], [0.9, '#3d5a7a'], [1, '#4a6a7a']]);
    g.fog = new THREE.Fog(0x1f3048, 18, 70);
    g.add(new THREE.HemisphereLight(0x8aa0d0, 0x1a2a1a, 0.6));
    var sun = new THREE.DirectionalLight(0xbfd0ff, 0.45); sun.position.set(-10, 20, 6); S.sun = sun; g.add(sun); g.add(sun.target);
    box(g, [60, 0.2, 50], [0, -0.1, -4], 0x3d6a35);
    var r0 = mulberry32(5);
    for (i = 0; i < 30; i++) box(g, [r0() * 3 + 1, 0.02, r0() * 3 + 1], [(r0() - 0.5) * 40, 0.005, (r0() - 0.5) * 36 - 4], 0x46783c, { cast: false });
    box(g, [8, 0.06, 8], [0, 0.03, 0], 0xb8ad97);
    for (i = -3; i <= 3; i++) box(g, [7.8, 0.01, 0.05], [0, 0.065, i], 0x9a907c, { cast: false });
    var r2 = mulberry32(99);
    for (i = 0; i < 16; i++) {
      var a = i / 16 * Math.PI * 2, d = 13 + r2() * 6, x = Math.sin(a) * d, z = Math.cos(a) * d - 3;
      cyl(g, 0.25, 0.35, 3, [x, 1.5, z], 0x5a4030, 8);
      var c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8 + r2() * 0.8, 0), M([0x2f5a2a, 0x356a30, 0x2a4f28][i % 3])); c.position.set(x, 4 + r2(), z); c.castShadow = true; g.add(c);
    }
    var cols = [0xfff0b0, 0xffd27a, 0xffffff];
    bulbs(g, [-8, 4, -7], [8, 4, -7], 20, 0.8, cols, S.bulbs); bulbs(g, [-8, 4, 6], [8, 4, 6], 20, 0.8, cols, S.bulbs);
    bulbs(g, [-8, 4, -7], [-8, 4, 6], 16, 0.6, cols, S.bulbs); bulbs(g, [8, 4, -7], [8, 4, 6], 16, 0.6, cols, S.bulbs);
    [[-8, -7], [8, -7], [-8, 6], [8, 6]].forEach(function (p) { box(g, [0.14, 4.1, 0.14], [p[0], 2.05, p[1]], 0x3a3a3a); });
    var pl = new THREE.PointLight(0xffd090, 0.9, 16); pl.position.set(0, 3.5, 0); g.add(pl); S.pulseLights.push({ l: pl, base: 0.9 });
    var gz = new THREE.Group(); gz.position.set(6.8, 0, -2); g.add(gz);
    box(gz, [3, 0.4, 3], [0, 0.2, 0], 0xe8e2d6);
    [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].forEach(function (p) { box(gz, [0.12, 2.6, 0.12], [p[0], 1.7, p[1]], 0xf3efe6); });
    var rf = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.2, 4), M(0x2a6b5e)); rf.position.y = 3.6; rf.rotation.y = Math.PI / 4; rf.castShadow = true; gz.add(rf);
    box(gz, [1.6, 0.9, 0.6], [0, 0.85, 0], 0x22252a);
    S.speakers.push(speaker(g, 4.8, 0, -0.4, 0.9, -0.6), speaker(g, 4.8, 0, -3.6, 0.9, -0.3));
    box(g, [0.7, 0.75, 0.6], [-2.6, 0.38, -2.4], 0x6b4a2f); box(g, [0.36, 0.22, 0.42], [-2.6, 0.86, -2.4], 0x2b2b2b); // projector table
    S.screen = screenRig(g, 'poles');
    S.seats = seatsRow(g, n, 'chair', [0xffffff, 0xe9e4d8]);
    S.cam0 = { r: 7, h: 2.3 };
    S.dogs = true;
  };

  // ------------------------------------------------------------------ runtime
  var F = null, ui = null;
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function hex(c) { return '#' + ('00000' + ((c >>> 0) & 0xffffff).toString(16)).slice(-6); }

  function buildUI(o) {
    var css = '#finUI{position:fixed;inset:0;pointer-events:none;z-index:20;font-family:Inter,Arial,sans-serif;color:#fff}' +
      '#finUI .fin-top{position:absolute;top:14px;left:50%;transform:translateX(-50%);text-align:center;width:min(92vw,760px)}' +
      '#finUI .fin-win{font-family:Anton,Impact,sans-serif;font-size:clamp(26px,4.6vw,50px);line-height:1.05;text-shadow:0 3px 10px rgba(0,0,0,.6);letter-spacing:.5px}' +
      '#finUI .fin-win span{color:#ffd23f}' +
      '#finUI .fin-watch{pointer-events:auto;margin-top:10px;font-family:Anton,Impact,sans-serif;font-size:clamp(18px,2.6vw,26px);letter-spacing:.6px;border:0;border-radius:4px;padding:10px 22px;background:#ff6a13;color:#fff;cursor:pointer;box-shadow:4px 4px 0 #15171a;transition:transform .05s}' +
      '#finUI .fin-watch:active{transform:translate(3px,3px);box-shadow:1px 1px 0 #15171a}' +
      '#finUI .fin-watch.voted{background:#2a9d8f}' +
      '#finUI .fin-watch:focus-visible{outline:3px solid #fff;outline-offset:2px}' +
      '#finUI .fin-watch[hidden]{display:none}' +
      '#finUI .fin-hint{font-size:14px;font-weight:700;margin-top:8px;text-shadow:0 2px 4px rgba(0,0,0,.8);min-height:1.2em}' +
      '#finUI .fin-scores{position:absolute;left:14px;bottom:16px;background:rgba(15,17,20,.72);border-left:5px solid #ff6a13;border-radius:4px;padding:8px 12px;font-weight:700;font-size:14px;min-width:170px}' +
      '#finUI .fin-scores div{display:flex;gap:8px;align-items:center;margin:3px 0}#finUI .fin-scores i{width:12px;height:12px;border-radius:2px;display:inline-block}#finUI .fin-scores b{margin-left:auto;padding-left:10px}' +
      '#finUI .fin-btns{position:absolute;right:62px;bottom:16px;display:flex;gap:10px;pointer-events:auto}' +
      '#finUI .fin-btns button{font-family:Anton,Impact,sans-serif;font-size:19px;letter-spacing:.5px;border:0;border-radius:4px;padding:9px 18px;color:#fff;cursor:pointer;box-shadow:4px 4px 0 #15171a;background:#2a9d8f}' +
      '#finUI .fin-btns button.gray{background:#5b646d}#finUI .fin-btns button:disabled{opacity:.5;cursor:default}' +
      '#finUI.viewing .fin-win{font-size:clamp(18px,2.4vw,26px);opacity:.85}#finUI.viewing .fin-scores{display:none}';
    var st = el('style'); st.textContent = css; document.head.appendChild(st);
    var root = el('div'); root.id = 'finUI'; root._style = st;
    var top = el('div', 'fin-top'), w = o.players.filter(function (p) { return p.id === o.winnerId; })[0];
    top.appendChild(el('div', 'fin-win', w ? '<span>' + esc(w.name) + '</span> remporte la partie !' : 'Fin de la partie !'));
    var btn = el('button', 'fin-watch', 'Regarder les actions'); btn.type = 'button'; top.appendChild(btn);
    var hint = el('div', 'fin-hint', ''); top.appendChild(hint);
    root.appendChild(top);
    var sc = el('div', 'fin-scores'), tot = o.totals || {};
    sc.innerHTML = '<div style="font-family:Anton,Impact,sans-serif;font-weight:400;font-size:17px;margin-bottom:4px">Classement final</div>' + o.players.slice().sort(function (a, b) { return (tot[b.id] || 0) - (tot[a.id] || 0); }).map(function (p, i) {
      return '<div><span>' + (i + 1) + '.</span><i style="background:' + hex(p.color) + '"></i>' + esc(p.name) + (p.id === o.winnerId ? ' 👑' : '') + '<b>' + (tot[p.id] || 0) + ' pts</b></div>';
    }).join('');
    root.appendChild(sc);
    var bt = el('div', 'fin-btns');
    var bR = el('button', '', o.isHost || o.solo ? 'Rejouer' : 'Rejouer (hôte)'); bR.type = 'button'; if (!o.isHost && !o.solo) bR.disabled = true;
    var bM = el('button', 'gray', 'Menu'); bM.type = 'button';
    bt.appendChild(bR); bt.appendChild(bM); root.appendChild(bt);
    document.body.appendChild(root);
    return { root: root, btn: btn, hint: hint, bR: bR, bM: bM };
  }

  function quota() { return Math.max(1, F.players.length); }
  function voteCount() { var n = 0; F.players.forEach(function (p) { if (F.votes[p.id]) n++; }); return n; }
  function refreshVoteUI() {
    if (!ui) return;
    var n = voteCount(), q = quota(), label = F.watched ? 'Revoir les actions' : 'Regarder les actions';
    ui.btn.hidden = F.phase !== 'dance';
    ui.btn.textContent = q > 1 ? label + ' ' + n + '/' + q : label;
    ui.btn.classList.toggle('voted', !!F.votes[F.me]);
    ui.btn.setAttribute('aria-pressed', F.votes[F.me] ? 'true' : 'false');
    ui.hint.textContent = F.msg ? F.msg : F.phase !== 'dance' ? '' : F.votes[F.me] && n < q ? 'En attente des autres… tout le monde doit cliquer' : q > 1 ? 'Tout le monde doit cliquer pour lancer la vidéo' : '';
  }
  function vote() {
    if (!F || F.phase !== 'dance' || F.votes[F.me]) return;
    F.msg = '';
    F.votes[F.me] = true;
    if (window.Audio2) Audio2.sfx('click');
    try { if (F.send) F.send({ type: 'rvote' }); } catch (e) { }
    refreshVoteUI(); checkVotes();
  }
  function checkVotes() {
    if (!F || F.phase !== 'dance' || voteCount() < quota()) return;
    if (F.isHost || quota() === 1) {
      var plan = window.Replay ? Replay.plan() : null;
      try { if (quota() > 1 && F.send) F.send({ type: 'rgo', plan: plan }); } catch (e) { }
      startViewing(plan);
    } else if (!F.goTimer) {
      // the host should send 'rgo'; if it never comes, go with our own highlights
      F.goTimer = setTimeout(function () { if (!F) return; F.goTimer = null; if (F.phase === 'dance' && voteCount() >= quota()) startViewing(null); }, 2500);
    }
  }
  function startViewing(plan) {
    if (!F || F.phase !== 'dance') return;
    if (F.goTimer) { clearTimeout(F.goTimer); F.goTimer = null; }
    var comp = null;
    try { comp = window.Replay ? Replay.buildCompilation(plan) : null; } catch (e) { console.warn('replay', e); }
    F.votes = {};
    if (!comp) { F.msg = 'Pas assez d\'actions enregistrées pour un résumé…'; refreshVoteUI(); return; }
    F.comp = comp; F.phase = 'walk'; F.phaseT = 0; F.msg = '';
    ui.root.classList.add('viewing');
    refreshVoteUI();
    F.dancers.forEach(function (d, i) { d.from = { x: d.cur.x, z: d.cur.z }; d.seat = F.S.seats[i % F.S.seats.length]; });
    try { comp.prepare(); } catch (e) { console.warn(e); }
    if (window.Audio2) Audio2.setIntensity(0);
  }
  function endViewing() {
    if (F.comp) { try { F.comp.stop(); } catch (e) { } F.comp = null; }
    F.phase = 'stand'; F.phaseT = 0; F.watched = true;
    ui.root.classList.remove('viewing');
    F.screenMat.map = F.S.screen.idle; F.screenMat.needsUpdate = true;
    if (window.Audio2) Audio2.play('finale', { fade: 1.0, restart: true });
    if (F.onReplayEnd) try { F.onReplayEnd(); } catch (e) { }
    refreshVoteUI();
  }

  function start(o) {
    if (F) stop();
    o = o || {};
    var variant = o.variant && BUILD[o.variant] ? o.variant : pickVariant();
    var players = (o.players || []).slice(0, 8);
    if (!players.length) players = [{ id: 'me', name: 'Toi', color: 0xe8743b, isMe: true }];
    var me = (players.filter(function (p) { return p.isMe; })[0] || players[0]).id;
    var scene = new THREE.Scene();
    var S = { scene: scene, bulbs: [], speakers: [], pulseLights: [], beams: [], lasers: [], neons: [], flags: [], birds: [] };
    BUILD[variant](S, players.length);
    if (S.sun) {
      S.sun.castShadow = true; S.sun.shadow.mapSize.set(1024, 1024);
      var sc = S.sun.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 120; sc.updateProjectionMatrix();
      S.sun.shadow.bias = -0.0006;
      S.sun.position.copy(S.sun.position.clone().normalize().multiplyScalar(40)); S.sun.target.position.set(0, 0, -2);
    }
    var ctx = { THREE: THREE, CANNON: CANNON, scene: scene, world: new CANNON.World(), materials: {}, dynamic: [], rng: Math.random };
    var others = players.filter(function (p) { return p.id !== o.winnerId; }), win = players.filter(function (p) { return p.id === o.winnerId; })[0];
    var order = win ? [win].concat(others) : players.slice();
    var SPOTS = [[0, 0.7], [-1.9, -0.3], [1.9, -0.3], [0.95, -1.7], [-3.2, -1.2], [3.2, -1.2], [-1.6, -2.6], [1.6, -2.6]];
    var dancers = order.map(function (p, i) {
      var po = { id: p.id, color: p.color, name: p.name, look: p.look }; if (p.seedKey) po.seedKey = p.seedKey;
      var r = Rig.createRemote(ctx, po), sp = SPOTS[i % SPOTS.length], yaw = Math.atan2(-sp[0] * 0.25, 1);
      var rnd = mulberry32(String(p.id).split('').reduce(function (a, c) { return a * 31 + c.charCodeAt(0) | 0; }, 7));
      return { p: p, r: r, spot: { x: sp[0], z: sp[1], yaw: yaw }, cur: { x: sp[0], z: sp[1], yaw: yaw }, winner: p.id === o.winnerId, rnd: rnd,
        dance: DANCE_LIST[(rnd() * DANCE_LIST.length) | 0], arr: new Array(Rig.PARTS.length * 7), off: rnd() * 0.08 };
    });
    var crown = null;
    if (win) {
      crown = new THREE.Group();
      var gold = new THREE.MeshStandardMaterial({ color: 0xffc928, metalness: 0.6, roughness: 0.3, emissive: 0x5a3a00, side: THREE.DoubleSide });
      crown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.12, 12, 1, true), gold));
      for (var k = 0; k < 6; k++) {
        var a = k / 6 * Math.PI * 2, sp2 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 6), gold); sp2.position.set(Math.sin(a) * 0.22, 0.12, Math.cos(a) * 0.22); crown.add(sp2);
        var gem = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), new THREE.MeshBasicMaterial({ color: [0xff3b6b, 0x3ad1ff][k % 2] })); gem.position.set(Math.sin(a) * 0.235, 0.0, Math.cos(a) * 0.235); crown.add(gem);
      }
      crown.traverse(function (m) { m.castShadow = true; });
      scene.add(crown);
    }
    var cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 500);
    var rt = new THREE.WebGLRenderTarget(1024, 576, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    F = { o: o, variant: variant, S: S, scene: scene, ctx: ctx, dancers: dancers, crown: crown, cam: cam, rt: rt, renderer: o.renderer, players: players, me: me,
      isHost: !!o.isHost, send: o.send, votes: {}, phase: 'dance', phaseT: 0, t: 0, comp: null, screenMat: S.screen.mat, msg: '', vt: 0,
      onReplayEnd: o.onReplayEnd, shot: 0, gullT: 4, dogT: 6, camPos: null, camLook: null, winnerId: o.winnerId };
    ui = buildUI({ players: players, winnerId: o.winnerId, totals: o.totals, isHost: !!o.isHost, solo: players.length === 1 });
    ui.btn.addEventListener('click', vote);
    ui.bR.addEventListener('click', function () { if (o.onRestart) o.onRestart(); });
    ui.bM.addEventListener('click', function () { if (o.onMenu) o.onMenu(); });
    refreshVoteUI();
    if (window.Audio2) { Audio2.setIntensity(0); Audio2.play('finale', { fade: 1.2 }); setTimeout(function () { if (window.Audio2 && F) Audio2.sfx('cheer', { vol: 0.9 }); }, 300); }
    if (window.Replay && Replay.prepare) Replay.prepare();
    try { localStorage.setItem('crr_finale_last', variant); } catch (e) { }
    return F;
  }
  function pickVariant() {
    var last = null; try { last = localStorage.getItem('crr_finale_last'); } catch (e) { }
    var pool = VARIANTS.filter(function (v) { return v !== last; });
    return pool[(Math.random() * pool.length) | 0];
  }

  // camera shots while dancing (cut every 4 bars, on the beat)
  function danceCamera(dt, beat) {
    var c0 = F.S.cam0 || { r: 7, h: 2.2 }, shot = Math.floor(beat / 16) % 4, t = F.t;
    var want = new THREE.Vector3(), look = new THREE.Vector3(0, 1.1, -0.3), cut = shot !== F.shot;
    F.shot = shot;
    var w = F.dancers[0].r.chestPosition();
    if (shot === 0) { var a = 0.9 * Math.sin(t * 0.13); want.set(Math.sin(a) * c0.r, c0.h, Math.cos(a) * c0.r); }
    else if (shot === 1) { want.set(w.x + 1.2, w.y + 0.3, w.z + 2.6); look.set(w.x, w.y + 0.35, w.z); }
    else if (shot === 2) { var b = -0.6 + 0.25 * Math.sin(t * 0.3); want.set(Math.sin(b) * 4.5, 0.45, Math.cos(b) * 4.5 + 0.5); look.set(0, 1.5, -0.5); }
    else { var c = t * 0.2; want.set(Math.sin(c) * 5, 6.5, Math.cos(c) * 5 + 1); look.set(0, 0.6, -0.5); }
    if (!F.camPos || cut) { F.camPos = want.clone(); F.camLook = look.clone(); }
    F.camPos.lerp(want, 1 - Math.exp(-dt * 2.5)); F.camLook.lerp(look, 1 - Math.exp(-dt * 4));
  }
  function viewCamera(dt, k) {
    var want = new THREE.Vector3(1.6, 2.35, 1.9), look = new THREE.Vector3(0, SCREEN.y0 + SCREEN.h / 2 - 0.35 + (F.S.screen.group.position.y || 0), SCREEN.z);
    if (!F.camPos) { F.camPos = want.clone(); F.camLook = look.clone(); }
    var kk = 1 - Math.exp(-dt * (1.2 + 3 * k));
    F.camPos.lerp(want, kk); F.camLook.lerp(look, kk);
  }

  function update(dt) {
    if (!F) return;
    dt = Math.min(dt || 0.016, 0.1);
    F.t += dt; F.phaseT += dt;
    var ac = window.Audio2 && Audio2.ctx && Audio2.ctx();
    var beat = ac && Audio2.current && Audio2.current() === 'finale' && ac.state === 'running' ? (ac.currentTime * BPM / 60) : F.t * BPM / 60;
    if (F.lastBeat != null && Math.abs(beat + (F.beatOff || 0) - F.lastBeat) > 2) F.beatOff = F.lastBeat + dt * BPM / 60 - beat;
    beat += F.beatOff || 0; F.lastBeat = beat;
    var ph = beat - Math.floor(beat), pul = pulse(ph), S = F.S;
    // --- phases
    if (F.phase === 'walk' && F.phaseT > 2.2) { F.phase = 'sit'; F.phaseT = 0; }
    if (F.phase === 'sit' && F.phaseT > 0.7) {
      F.phase = 'play'; F.phaseT = 0;
      if (window.Audio2) Audio2.stop(0.6);
      F.comp.start(F.renderer, F.rt);
      F.screenMat.map = F.rt.texture; F.screenMat.needsUpdate = true;
    }
    if (F.phase === 'play' && F.comp) { F.comp.update(dt); if (F.comp.done) endViewing(); }
    if (F.phase === 'stand' && F.phaseT > 1.6) { F.phase = 'dance'; F.phaseT = 0; F.camPos = null; refreshVoteUI(); }
    // --- dancers
    F.dancers.forEach(function (d, i) {
      var pose, b = beat + d.off, bp = b - Math.floor(b);
      if (Math.floor(b / 16) !== d.bar16) { d.bar16 = Math.floor(b / 16); if (!d.winner) d.dance = DANCE_LIST[(d.rnd() * DANCE_LIST.length) | 0]; }
      if (F.phase === 'dance') {
        pose = standPose(d.spot.x, d.spot.z, d.spot.yaw);
        (d.winner && Math.floor(b / 8) % 2 === 0 ? DANCES.champion : DANCES[d.dance])(pose, b, bp);
        d.cur = { x: pose.x, z: pose.z, yaw: pose.yaw };
      } else if (F.phase === 'walk') {
        var k = ease(Math.min(1, F.phaseT / 2.0)), seat = d.seat, tx = seat.x, tz = seat.z + 0.75;
        var x = d.from.x + (tx - d.from.x) * k, z = d.from.z + (tz - d.from.z) * k;
        var mv = Math.hypot(tx - d.from.x, tz - d.from.z), yaw = k < 0.85 && mv > 0.2 ? Math.atan2(tx - d.from.x, tz - d.from.z) : seat.yaw;
        var cy = d.cur.yaw + Math.atan2(Math.sin(yaw - d.cur.yaw), Math.cos(yaw - d.cur.yaw)) * Math.min(1, dt * 8);
        d.cur = { x: x, z: z, yaw: cy };
        pose = walkPose(x, z, cy, F.phaseT * 1.9 + i * 0.25);
      } else if (F.phase === 'sit' || F.phase === 'play') {
        if (F.phase === 'sit') pose = lerpPose(standPose(d.seat.x, d.seat.z + 0.75, d.seat.yaw), sitPose(d.seat, null, b, bp), ease(F.phaseT / 0.6));
        else {
          var cheer = F.comp && F.comp.duration - F.comp.time < 1.4;
          pose = sitPose(d.seat, cheer ? 'cheer' : null, b, bp);
        }
        d.cur = { x: d.seat.x, z: d.seat.z + 0.75, yaw: d.seat.yaw };
      } else { // stand up + back to the spot
        var k2 = ease((F.phaseT - 0.5) / 0.95), mid = standPose(d.seat.x, d.seat.z + 0.75, d.seat.yaw);
        if (F.phaseT < 0.5) pose = lerpPose(sitPose(d.seat, null, b, 0), mid, ease(F.phaseT / 0.5));
        else if (F.phaseT < 1.45) pose = walkPose(mid.x + (d.spot.x - mid.x) * k2, mid.z + (d.spot.z - mid.z) * k2, Math.atan2(d.spot.x - mid.x, d.spot.z - mid.z), F.phaseT * 1.9);
        else pose = standPose(d.spot.x, d.spot.z, d.spot.yaw);
        d.cur = { x: pose.x, z: pose.z, yaw: pose.yaw };
      }
      solve(pose, d.arr);
      F.vt += 1;
      d.r.pushState(F.vt, d.arr);
      d.r.update(F.vt, dt, F.t, F.cam);
    });
    if (F.crown) {
      var hm = F.dancers[0].r.meshes[Rig.P.head], sk = skeleton(), hh = sk.half.head ? sk.half.head.y : 0.25;
      F.crown.position.set(0, hh + 0.1, 0).applyQuaternion(hm.quaternion).add(hm.position);
      F.crown.quaternion.copy(hm.quaternion);
    }
    // --- scene animation to the beat
    var energy = F.phase === 'play' ? 0.25 : 1;
    S.bulbs.forEach(function (b2) { var k3 = ((b2.i + Math.floor(beat)) % 3 === 0) ? pul : 0.3; b2.m.material.color.copy(b2.base).multiplyScalar(0.55 + 0.5 * k3 * energy); });
    S.pulseLights.forEach(function (l) { l.l.intensity = l.base * (0.6 + 0.6 * pul * energy); });
    S.speakers.forEach(function (s) { s.cones.forEach(function (c) { var z = 1 + 0.12 * pul * energy; c.scale.set(z, 1, z); }); });
    S.flags.forEach(function (f, i) { f.rotation.x = 0.25 * Math.sin(F.t * 3 + i * 0.7); });
    S.beams.forEach(function (bm) {
      bm.p.rotation.z = Math.sin(F.t * 0.9 + bm.i) * 0.55; bm.p.rotation.x = Math.cos(F.t * 0.7 + bm.i * 1.3) * 0.4;
      bm.m.material.opacity = (0.08 + 0.14 * pul) * energy; bm.m.material.color.setHex([0xff2a6d, 0x2ad1ff, 0xb84dff, 0xffd23f][(bm.i + Math.floor(beat / 4)) % 4]);
    });
    S.lasers.forEach(function (l) { l.p.rotation.y = (l.i - 4.5) * 0.12 + Math.sin(F.t * 1.3) * 0.25; l.p.rotation.x = -0.06 - 0.05 * Math.sin(F.t * 2 + l.i); l.p.visible = F.phase === 'dance' && (Math.floor(beat * 2) + l.i) % 3 !== 0; });
    S.neons.forEach(function (n, i) { n.visible = F.phase !== 'play' ? ((Math.floor(beat) + i) % 2 === 0 || pul > 0.6) : true; });
    if (S.strobe && F.phase === 'dance' && Math.floor(beat / 4) % 8 === 7) S.pulseLights.forEach(function (l) { l.l.intensity = (Math.floor(beat * 4) % 2) ? 3 : 0.1; });
    if (S.fire) { S.fire.flames.forEach(function (f, i) { f.scale.set(1 + 0.15 * Math.sin(F.t * 13 + i), 0.85 + 0.3 * Math.abs(Math.sin(F.t * 9 + i * 2)), 1); }); S.fire.light.intensity = 1.2 + 0.4 * Math.sin(F.t * 17) * Math.sin(F.t * 7); }
    S.birds.forEach(function (bd) { var a = F.t * bd.sp + bd.ph; bd.m.position.set(Math.sin(a) * bd.r, bd.h + Math.sin(F.t * 2 + bd.ph), Math.cos(a) * bd.r - 12); bd.m.rotation.y = a + Math.PI / 2; bd.m.rotation.z = 0.3 * Math.sin(F.t * 8 + bd.ph); });
    if (S.gulls && window.Audio2 && F.phase === 'dance') { F.gullT -= dt; if (F.gullT < 0) { F.gullT = 7 + Math.random() * 9; Audio2.sfx('seagull', { vol: 0.35, pan: Math.random() * 1.6 - 0.8 }); } }
    if (S.dogs && window.Audio2 && F.phase === 'dance') { F.dogT -= dt; if (F.dogT < 0) { F.dogT = 14 + Math.random() * 12; Audio2.sfx('dog', { vol: 0.25, pan: -0.7 }); } }
    // screen: rolled up while dancing, unrolls on 'walk' (LED wall / building wall stay)
    var skk = F.phase === 'dance' ? 0.03 : F.phase === 'walk' ? ease(F.phaseT / 1.4) : F.phase === 'stand' ? 1 - ease(F.phaseT / 1.2) : 1;
    if (F.variant === 'entrepot' || F.variant === 'rue') skk = 1;
    S.screen.plane.scale.y = Math.max(0.001, skk); S.screen.plane.position.y = SCREEN.y0 + SCREEN.h * (1 - skk / 2);
    S.screen.glow.intensity = F.phase === 'play' ? 0.9 : 0;
    // --- camera + render
    if (F.phase === 'dance') danceCamera(dt, beat); else viewCamera(dt, F.phase === 'play' ? 1 : Math.min(1, F.phaseT));
    var R = F.renderer, size = R.getSize(new THREE.Vector2());
    F.cam.aspect = size.x / Math.max(1, size.y); F.cam.fov = size.x / size.y < 1.2 ? 64 : 50; F.cam.updateProjectionMatrix();
    F.cam.position.copy(F.camPos); F.cam.lookAt(F.camLook);
    R.setRenderTarget(null);
    R.render(F.scene, F.cam);
  }

  function stop() {
    if (!F) return;
    if (F.goTimer) clearTimeout(F.goTimer);
    if (F.comp) { try { F.comp.stop(); } catch (e) { } }
    F.dancers.forEach(function (d) { try { d.r.dispose(); } catch (e) { } });
    var rtTex = F.rt.texture;
    F.scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m.map && m.map !== rtTex) m.map.dispose(); if (m.emissiveMap) m.emissiveMap.dispose(); m.dispose(); }); });
    if (F.scene.background && F.scene.background.isTexture) F.scene.background.dispose();
    if (F.S.screen.idle) F.S.screen.idle.dispose();
    F.rt.dispose();
    if (ui) { ui.root.remove(); if (ui.root._style) ui.root._style.remove(); ui = null; }
    F = null;
  }

  window.FinalePose = { solve: solve, blank: blank, lerpPose: lerpPose, ease: ease, bend: bend, standPose: standPose, walkPose: walkPose, sitPose: sitPose };
  window.Finale = {
    VARIANTS: VARIANTS,
    pickVariant: pickVariant,
    start: start,
    update: update,
    render: function () { },
    stop: stop,
    active: function () { return !!F; },
    phase: function () { return F ? F.phase : null; },
    onNet: function (from, msg) {
      if (!F || !msg) return;
      if (msg.type === 'rvote') { F.votes[from] = true; refreshVoteUI(); checkVotes(); }
      else if (msg.type === 'rgo') startViewing(msg.plan || null);
    },
    setPlayers: function (players) { if (!F) return; F.players = players.slice(); refreshVoteUI(); checkVotes(); },
    vote: vote,
    _pose: { solve: solve, standPose: standPose, sitPose: sitPose, DANCES: DANCES, skeleton: skeleton }
  };
})();
