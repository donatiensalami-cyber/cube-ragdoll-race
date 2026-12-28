// Ville Sim — moteur de corps : squelette propre à chaque espèce, muscles à ressort (inertie, ballant), pieds posés par IK,
// attaques qui partent du bassin, et ragdoll physique articulé dès que le corps tombe.
(function () {
  'use strict';
  var VS = window.VS, T = THREE, C = CANNON, TAU = Math.PI * 2, clamp = VS.clamp, lerp = VS.lerp;
  var activeDolls = 0, MAX_DOLLS = 16;
  var q1 = new T.Quaternion(), q2 = new T.Quaternion(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), e1 = new T.Euler();
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }

  // def : { bones: [[nom, parent, x, y, z, {w, z, lag, g, lim}]], legs, doll, pose, atk, attacks, p, geo(), eyes }
  function Rig(def) {
    this.root = new T.Group(); VS.scene.add(this.root); this.scale = 1; this.t = Math.random() * 50; this.ph = Math.random(); this.sp = 0; this.mv = 0; this.tone = 1; this.stun = 0; this.up = 0; this.atk = null; this.doll = null; this.held = null;
    this.op = [0, 0, 0]; this.ov = [0, 0, 0]; this.o = [0, 0, 0]; this.last = null; this.vx = this.vz = this.ax = this.az = this.yr = 0;
    this.init(def);
  }
  Rig.prototype.init = function (def) {
    var self = this; this.def = def; this.bones = []; this.b = {}; this.j = {};
    if (this.mesh) { this.root.remove(this.mesh); this.root.remove(this.bone0); this.mesh.skeleton.dispose(); if (!this.shared) this.mesh.geometry.dispose(); this.mesh = null; }
    def.bones.forEach(function (d) {
      var g = new T.Bone(), par = d[1] ? self.b[d[1]] : null, o = d[5] || {};
      var b = { n: d[0], g: g, par: par, rest: [d[2], d[3], d[4]], off: new T.Vector3(d[2], d[3], d[4]), r: [0, 0, 0], v: [0, 0, 0], t: [0, 0, 0], aw: [0, 0, 0], w: o.w || 12, z: o.z || 0.4, lag: o.lag == null ? 0.35 : o.lag, gi: o.g || 0, lim: o.lim, st: 0, mq: new T.Quaternion(), mp: new T.Vector3(), from: new T.Quaternion(), leg: false };
      // les bras : des muscles fermes qui suivent l'intention, avec juste un reste de ballant
      if (/^(armU|armL|hand)/.test(d[0])) { b.arm = true; b.w = clamp(b.w * 2.4, 17, 26); b.z = 0.82; b.gi *= 0.16; b.lag *= 0.3; }
      if (par) { b.off.sub(v1.set(par.rest[0], par.rest[1], par.rest[2])); par.g.add(g); } else self.bone0 = g;
      g.position.copy(b.off); self.bones.push(b); self.b[d[0]] = b; self.j[d[0]] = g;
    });
    this.root.add(this.bone0); this.hip = this.bones[0];
    this.legs = (def.legs || []).map(function (l) {
      var U = self.b[l.u], L = self.b[l.l], F = self.b[l.f]; U.leg = L.leg = F.leg = true;
      var dy1 = L.rest[1] - U.rest[1], dz1 = L.rest[2] - U.rest[2], dy2 = F.rest[1] - L.rest[1], dz2 = F.rest[2] - L.rest[2];
      return { s: l.s, U: U, L: L, F: F, sign: l.sign || 1, ph: l.ph || 0, gal: l.gal == null ? l.ph || 0 : l.gal, x: l.x == null ? F.rest[0] : l.x, z: l.z == null ? F.rest[2] : l.z, ank: F.rest[1], l1: Math.hypot(dy1, dz1), l2: Math.hypot(dy2, dz2), a1: Math.atan2(-dz1, -dy1), a2: Math.atan2(-dz2, -dy2), off: [0, 0, 0], free: 0, foot: [0, 0, 0], pitch: 0 };
    });
    this.legLen = this.legs.length ? this.legs[0].l1 + this.legs[0].l2 : 1;
    this.dirty = true;
  };
  // la peau n'est construite que si on la regarde (les simulations muettes s'en passent)
  Rig.prototype.build = function () {
    this.dirty = false;
    var bones = this.bones.map(function (b) { return b.g; }), inv = this.bones.map(function (b) { return new T.Matrix4().makeTranslation(-b.rest[0], -b.rest[1], -b.rest[2]); });
    var geo = this.def.geo(this), old = this.mesh; this.shared = !!geo.shared;
    if (old) { this.root.remove(old); if (!old.geometry.shared) old.geometry.dispose(); old.skeleton.dispose(); }
    var m = this.mesh = new T.SkinnedMesh(geo, VS.bodyMat); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    this.root.add(m); m.bind(new T.Skeleton(bones, inv), new T.Matrix4());
  };
  // squelette → liste d'index pour la sculpture
  Rig.index = function (def) { var ix = {}; def.bones.forEach(function (b, i) { ix[b[0]] = i; }); return ix; };

  Rig.prototype.setScale = function (s) { this.scale = s; this.root.scale.setScalar(s * (this.base || 1)); };
  Rig.prototype.set = function (n, x, y, z) { var b = this.b[n]; if (b) { b.t[0] = x; b.t[1] = y || 0; b.t[2] = z || 0; } };
  Rig.prototype.add = function (n, x, y, z) { var b = this.b[n]; if (b) { b.t[0] += x; b.t[1] += y || 0; b.t[2] += z || 0; } };

  // ---------- attaques : armer, frapper, accompagner, revenir ----------
  var LEAD = { o: -0.05, hips: -0.055, spine: -0.035, chest: -0.015, neck: 0, head: 0.01, handR: 0.035, handL: 0.035 };
  function mirror(P) {
    var R = {}; Object.keys(P).forEach(function (k) { var a = P[k], n = /^(o|jaw)$/.test(k) ? k : k.replace(/([LR])$/, function (c) { return c === 'L' ? 'R' : 'L'; }); R[n] = k === 'o' || /^f[A-Z]/.test(k) ? [-a[0], a[1], a[2]] : [a[0], -(a[1] || 0), -(a[2] || 0)]; }); return R;
  }
  Rig.prototype.attack = function (style, dur, hit) {
    if (VS.silent) return;
    var list = this.def.attacks, A = this.def.atk[style]; if (!A) { style = list[(this.nAtk = (this.nAtk || 0) + 1) % list.length]; A = this.def.atk[style]; }
    dur = dur || 0.6; hit = hit || dur * 0.5;
    var K = A.k, mir = A.alt && (this.flip = !this.flip); if (mir) K = A.m || (A.m = A.k.map(mirror));
    var names = {}; K.forEach(function (P) { for (var n in P) names[n] = 1; });
    this.atk = { style: style, t: 0, hit: hit, dur: Math.max(dur, hit + 0.42), k: K, names: Object.keys(names), pow: A.pow || 1 }; this.trail = null;
  };
  var ZERO = [0, 0, 0], out = [0, 0, 0];
  function track(A, n) { // renvoie le poids ; valeur dans out
    var t = A.t - (LEAD[n] || (/^f/.test(n) ? -0.05 : 0)), tw = A.hit * 0.66, th = A.hit - 0.025, tf = A.hit + 0.13, a, b, u;
    if (t <= 0) return 0;
    if (t < tw) { a = null; b = A.k[0][n]; u = Math.sin(t / tw * Math.PI / 2); }
    else if (t < th) { a = A.k[0][n]; b = A.k[1][n]; u = Math.pow((t - tw) / (th - tw), 1.7); }
    else if (t < tf) { a = A.k[1][n]; b = A.k[2][n] || a; u = 1 - Math.pow(1 - (t - th) / (tf - th), 2); }
    else { a = A.k[2][n] || A.k[1][n]; b = null; u = smooth((t - tf) / Math.max(0.12, A.dur - tf)); }
    var wa = a ? 1 - u : 0, wb = b ? u : 0, W = wa + wb; if (W < 1e-4) return 0;
    a = a || ZERO; b = b || ZERO;
    for (var i = 0; i < 3; i++) out[i] = ((a[i] || 0) * wa + (b[i] || 0) * wb) / W;
    return W;
  }
  Rig.prototype.applyAttack = function (dt) {
    var A = this.atk; if (!A) return; A.t += dt; var self = this;
    A.names.forEach(function (n) {
      var W = track(A, n); if (!W) return; var i;
      if (n === 'o') { for (i = 0; i < 3; i++) self.o[i] = lerp(self.o[i], out[i], W); return; }
      if (n.charAt(0) === 'f' && n.charAt(1) < 'a') { self.legs.forEach(function (l) { if (l.s === n.slice(1)) for (var i = 0; i < 3; i++) l.off[i] = out[i] * W; }); return; }
      var b = self.b[n]; if (!b) return;
      for (i = 0; i < 3; i++) b.t[i] = lerp(b.t[i], out[i], W); b.st = W;
      if (b.leg) self.legs.forEach(function (l) { if (l.U === b) l.free = W; });
    });
    if (A.t >= A.dur + 0.06) this.atk = null;
  };

  // ---------- ressorts ----------
  Rig.prototype.spring = function (b, dt) {
    var k = b.st, w = b.w * (b.leg ? 1 : this.tone), z = b.z; if (k) { w = lerp(w, Math.max(w, 25), k); z = lerp(z, 0.62, k); }
    if (b.arm && this.stun > 0) { w = b.w * 0.5; z = 0.42; }
    if (b.leg) { w = 33; z = 0.8; if (this.stun > 0) { w = 19; z = 0.5; } }
    var pa = b.par ? b.par.aw : ZERO, r = b.r, v = b.v, g = b.gi, i;
    for (i = 0; i < 3; i++) {
      var a = w * w * (b.t[i] - r[i]) - 2 * z * w * v[i];
      if (!b.leg) a -= b.lag * pa[i];
      if (g) { if (i === 0) a += this.az * g; else if (i === 2) a -= this.ax * g; else a -= this.ya * 0.35; }
      a = clamp(a, -900, 900); v[i] = clamp(v[i] + a * dt, -34, 34); r[i] += v[i] * dt; b.aw[i] = clamp(a + pa[i] * 0.5, -160, 160);
    }
    if (b.lim) { if (r[0] < b.lim[0]) { r[0] = b.lim[0]; if (v[0] < 0) v[0] *= -0.25; } else if (r[0] > b.lim[1]) { r[0] = b.lim[1]; if (v[0] > 0) v[0] *= -0.25; } }
  };
  function fk(b) {
    b.g.quaternion.setFromEuler(e1.set(b.r[0], b.r[1], b.r[2], 'XYZ'));
    if (b.par) { b.mq.multiplyQuaternions(b.par.mq, b.g.quaternion); b.mp.copy(b.off).applyQuaternion(b.par.mq).add(b.par.mp); } else { b.mq.copy(b.g.quaternion); b.mp.copy(b.g.position); }
  }
  // deux os vers une cible (repère du corps) : renvoie [angle haut, roulis, angle bas] pour des os au repos selon a1/a2
  var ik = [0, 0, 0];
  function solve(U, l1, l2, a1, a2, sign, tx, ty, tz) {
    v1.set(tx, ty, tz).sub(U.mp).applyQuaternion(q1.copy(U.par.mq).invert());
    var D = Math.max(0.02, v1.length()), d = Math.min(D, (l1 + l2) * 0.998); d = Math.max(d, Math.abs(l1 - l2) * 1.02 + 0.01);
    var zr = Math.asin(clamp(v1.x / D, -0.95, 0.95)), xd = Math.atan2(-v1.z, -v1.y);
    var al = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), kn = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
    var up = xd - sign * al, lo = up + sign * kn;
    ik[0] = up - a1; ik[1] = zr; ik[2] = lo - a2 - ik[0]; return ik;
  }

  // ---------- démarche ----------
  Rig.prototype.gait = function (dt) {
    var p = this.def.p, sp = this.sp, run = clamp(sp / (p.runAt || 4), 0, 1), len = this.legLen, L = (p.stride || 1) * len * (1.05 + 0.42 * sp / Math.max(0.6, Math.sqrt(len)));
    var duty = lerp(0.63, 0.4, run), half = Math.min(L * duty / 2, len * 0.62); if (sp > 0.1) L = Math.min(L, half * 2 / duty);
    var turning = Math.min(1.5, Math.abs(this.yr) * 0.35); // pivoter sur place demande de piétiner
    var fr = sp > 0.12 ? sp / L : turning > 0.3 ? 1.5 : 0; this.fr = Math.min(fr, p.maxHz || 3.4); this.ph = (this.ph + dt * this.fr) % 1; this.run = run;
    var mv = sp > 0.12 ? 1 : turning > 0.3 ? 0.5 : 0; this.mv += (mv - this.mv) * Math.min(1, dt * 9);
    var gw = p.gallop ? smooth((sp - p.gallop) / 1.6) : 0, self = this;
    this.legs.forEach(function (l) {
      var f = (self.ph + lerp(l.ph, l.gal, gw)) % 1, z, y = 0, pit = 0, H = sp > 0.12 ? half : 0;
      if (f < duty) { var u = f / duty; z = H * (1 - 2 * u); pit = u > 0.7 ? (u - 0.7) / 0.3 * 0.55 : u < 0.12 ? -0.3 * (1 - u / 0.12) : 0; }
      else { var s = (f - duty) / (1 - duty); z = H * (-1 + 2 * smooth(s)); y = Math.sin(s * Math.PI) * len * (0.13 + 0.2 * run) * (p.lift || 1); pit = lerp(0.75, -0.35, s) * (0.4 + run * 0.6); }
      var m = self.mv; l.foot[0] = l.x * (1 - 0.35 * m * (p.narrow == null ? 1 : p.narrow)); l.foot[1] = l.ank + y * m + Math.max(0, Math.sin(pit)) * 0.06 * m; l.foot[2] = l.z + z * m; l.pitch = pit * m * (p.roll == null ? 1 : p.roll);
    });
  };
  Rig.prototype.stepLegs = function (dt) {
    var self = this;
    this.legs.forEach(function (l) {
      var U = l.U, L = l.L, F = l.F, w = 1 - l.free;
      v3.set(0, 0, 1).applyQuaternion(U.par.mq); var pp = Math.atan2(-v3.y, Math.hypot(v3.x, v3.z)); if (l.free) pp *= w;
      solve(U, l.l1, l.l2, l.a1, l.a2, l.sign, l.foot[0] + l.off[0], Math.max(l.ank * 0.9, l.foot[1] + l.off[1]), l.foot[2] + l.off[2]);
      var s = l.stance || ZERO, x = ik[0], z = ik[1], k = ik[2], fp = l.pitch - (pp + x + k);
      U.t[0] = lerp(U.t[0], x, w); U.t[1] = lerp(U.t[1], s[1], w); U.t[2] = lerp(U.t[2], z, w);
      L.t[0] = lerp(L.t[0], k, w); L.t[1] = L.t[2] = 0; F.t[0] = lerp(F.t[0], clamp(fp, -1.5, 1.5), w); F.t[1] = l.toe || 0; F.t[2] = lerp(F.t[2], -z, w);
      self.spring(U, dt); fk(U); self.spring(L, dt); fk(L); self.spring(F, dt); fk(F);
    });
  };

  // st : {speed, sit, combat, carry, sad, cheer, work, chat, hurt}
  Rig.prototype.animate = function (dt, st) {
    if (VS.silent) return;
    if (this.dirty) this.build();
    if (dt <= 0) return;
    var self = this, R = this.root, sc = R.scale.x, i, b; this.t += dt; if (this.stun > 0) this.stun -= dt;
    // accélérations du corps, dans son propre repère : elles font balancer tout ce qui est mou
    var L = this.last || (this.last = { x: R.position.x, z: R.position.z, yaw: R.rotation.y }), dx = R.position.x - L.x, dz = R.position.z - L.z, dy = Math.atan2(Math.sin(R.rotation.y - L.yaw), Math.cos(R.rotation.y - L.yaw));
    L.x = R.position.x; L.z = R.position.z; L.yaw = R.rotation.y;
    if (Math.hypot(dx, dz) > 2.5) dx = dz = 0;
    var f = Math.min(1, dt * 16), nvx = this.vx + (dx / dt - this.vx) * f, nvz = this.vz + (dz / dt - this.vz) * f, wax = clamp((nvx - this.vx) / dt, -26, 26), waz = clamp((nvz - this.vz) / dt, -26, 26);
    this.vx = nvx; this.vz = nvz; var cy = Math.cos(R.rotation.y), sy = Math.sin(R.rotation.y);
    this.ax = wax * cy - waz * sy; this.az = wax * sy + waz * cy;
    var nyr = this.yr + (dy / dt - this.yr) * f; this.ya = clamp((nyr - this.yr) / dt, -40, 40); this.yr = nyr;
    if (this.doll) { this.syncDoll(dt); return; }

    this.sp += ((st.speed || 0) / sc - this.sp) * Math.min(1, dt * 10);
    var hurt = st.hurt || 0, tone = this.stun > 0 ? 0.42 : st.combat || st.work ? 1.35 : 1 - (st.sad ? 0.25 : 0) - hurt * 0.25; this.tone += (tone - this.tone) * Math.min(1, dt * (tone < this.tone ? 30 : 7));
    for (i = 0; i < this.bones.length; i++) { b = this.bones[i]; b.t[0] = b.t[1] = b.t[2] = 0; b.st = 0; }
    this.o[0] = this.o[1] = this.o[2] = 0; this.legs.forEach(function (l) { l.off[0] = l.off[1] = l.off[2] = 0; l.free = 0; l.toe = 0; });
    if (this.legs.length) this.gait(dt); else { this.run = clamp(this.sp / 4, 0, 1); this.mv += ((this.sp > 0.12 ? 1 : 0) - this.mv) * Math.min(1, dt * 6); this.ph = (this.ph + dt * (this.def.p.hz || 1)) % 1; }
    this.def.pose(this, st, dt);
    if (hurt > 0.45) { this.add('spine', (hurt - 0.45) * 0.4); this.add('head', (hurt - 0.45) * 0.5); this.o[1] -= (hurt - 0.45) * 0.08; }
    if (this.up > 0) { var g = Math.sin(this.up * Math.PI); this.o[1] -= g * 0.42 * this.legLen; this.add('chest', g * 0.6); this.add('head', g * 0.3); this.add('armUL', -g * 0.7); this.add('armUR', -g * 0.7); }
    this.applyAttack(dt);

    var n = dt > 0.02 ? 2 : 1, h = dt / n, H = this.hip;
    while (n--) {
      var hw = this.atk ? 21 : 12, hz = this.atk ? 0.6 : 0.42;
      for (i = 0; i < 3; i++) { this.ov[i] = clamp(this.ov[i] + (hw * hw * (this.o[i] - this.op[i]) - 2 * hz * hw * this.ov[i]) * h, -9, 9); this.op[i] += this.ov[i] * h; }
      this.op[1] = Math.max(this.op[1], -this.legLen * 0.72);
      H.g.position.set(H.off.x + this.op[0], H.off.y + this.op[1], H.off.z + this.op[2]);
      for (i = 0; i < this.bones.length; i++) { b = this.bones[i]; if (!b.leg) { this.spring(b, h); fk(b); } }
      this.stepLegs(h);
    }
    if (!this.def.p.beast && (LOW[this.held] || this.lowW > 0)) this.gripLow(dt, st);
    if (this.two && !st.carry && !st.sit && !st.cheer) this.gripLeft();
    if (this.def.late) this.def.late(this, st, dt);
    if (this.up > 0) { // se relève : du corps effondré vers la pose vivante
      this.up = Math.max(0, this.up - dt * 1.25); var w = smooth(this.up);
      for (i = 0; i < this.bones.length; i++) { b = this.bones[i]; b.g.quaternion.slerp(b.from, w); }
      H.g.position.lerp(this.fromP, w);
    }
    if (this.atk && this.held && this.mesh) this.swoosh();
  };
  // la main gauche vient saisir le manche
  // prise exacte : le poing gauche se referme sur l'axe du manche, dans le sens du manche ; trop court, il glisse vers la main droite
  var gA = new T.Vector3(), gP = new T.Vector3(), gN = new T.Vector3(), gW = new T.Vector3(), gX = new T.Vector3(), gD = new T.Vector3(), gE = new T.Vector3(), gO = new T.Vector3(), gM = new T.Matrix4(), gQ = new T.Quaternion(), gI = new T.Quaternion();
  function aimBone(b, child, to) { gQ.setFromUnitVectors(gX.copy(child.off).applyQuaternion(b.par.mq).normalize(), gD.copy(to).normalize()); b.mq.multiplyQuaternions(gQ, b.par.mq); b.g.quaternion.multiplyQuaternions(gI.copy(b.par.mq).invert(), b.mq); b.mp.copy(b.off).applyQuaternion(b.par.mq).add(b.par.mp); store(b); }
  function store(b) { e1.setFromQuaternion(b.g.quaternion, 'XYZ'); b.r[0] = e1.x; b.r[1] = e1.y; b.r[2] = e1.z; b.v[0] = b.v[1] = b.v[2] = 0; }
  Rig.prototype.gripLeft = function () {
    var h = this.b.handR, U = this.b.armUL, L = this.b.armLL, W = this.b.handL; if (!h || !W) return; var l1 = L.off.length(), l2 = W.off.length(), S = U.mp, s = this.two, i, k = 0.1;
    gA.set(0, 0, 1).applyQuaternion(h.mq); gO.set(0.022, -k, 0.004).applyQuaternion(h.mq).add(h.mp);
    for (i = 0; i < 9; i++) { gP.copy(gA).multiplyScalar(s).add(gO); gN.copy(S).sub(gP); gN.y -= 0.12; gN.x += 0.12; gN.addScaledVector(gA, -gN.dot(gA)); if (gN.lengthSq() < 1e-4) gN.set(1, 0, 0); gN.normalize(); gX.crossVectors(gN, gA); gW.copy(gP).addScaledVector(gN, k).addScaledVector(gX, 0.022); if (gW.distanceTo(S) < (l1 + l2) * 0.985) break; s += ((this.two < 0 ? -0.115 : 0.115) - s) * 0.28; }
    // coude : vers l'extérieur et le bas
    gD.copy(gW).sub(S); var D = clamp(gD.length(), Math.abs(l1 - l2) + 0.03, (l1 + l2) * 0.995); gD.normalize(); var ca = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), sa = Math.sqrt(1 - ca * ca);
    gE.set(0.75, -0.75, -0.25).applyQuaternion(U.par.mq); gE.addScaledVector(gD, -gE.dot(gD)).normalize(); gE.multiplyScalar(sa * l1).addScaledVector(gD, ca * l1); var end = gW.clone(), elb = gE.clone(); aimBone(U, L, elb); L.mp.copy(L.off).applyQuaternion(U.mq).add(U.mp); aimBone(L, W, end.sub(L.mp));
    gX.crossVectors(gN, gA).normalize(); W.mq.setFromRotationMatrix(gM.makeBasis(gX, gN, gA)); W.g.quaternion.multiplyQuaternions(gI.copy(L.mq).invert(), W.mq); W.mp.copy(W.off).applyQuaternion(L.mq).add(L.mp); store(W); this.gripS = s;
  };
  // armes uniques et légendaires : trop lourdes pour être brandies. Le manche en travers des hanches, les deux bras tendus vers le bas,
  // la lame part derrière (celle des épées vers le ciel, celle des haches vers le sol), et sa pointe traîne au sol. [ce qui dépasse sous l'axe, à la pointe]
  // [ce qui dépasse sous l'axe à la pointe, glissement du manche dans les mains, écart de la main gauche, 1 : tranchant vers le sol]
  var LOW = { espadon: [0.272, 0, -0.36], epee_2m: [0.05, 0, -0.2], cathedrale: [0.05, 0, -0.27], grande_hache: [0.4, 0, -0.34, 1], masse2: [0.12, 0, -0.36] };
  function mixBone(b, from, w) { b.g.quaternion.slerpQuaternions ? b.g.quaternion.slerpQuaternions(from, b.g.quaternion.clone(), w) : b.g.quaternion.copy(from.clone().slerp(b.g.quaternion, w)); b.mq.multiplyQuaternions(b.par.mq, b.g.quaternion); b.mp.copy(b.off).applyQuaternion(b.par.mq).add(b.par.mp); store(b); }
  Rig.prototype.gripLow = function (dt, st) {
    var U = this.b.armUR, L = this.b.armLR, W = this.b.handR; if (!U || !W) return; var K = LOW[this.held], on = K && !this.atk && !st.carry && !st.sit && !st.cheer && !st.pray && !st.work && !(this.stun > 0); this.lowW = clamp((this.lowW || 0) + (on ? dt * 3.2 : -dt * 9), 0, 1); var g = this.gear && this.gear[0], w = smooth(this.lowW); if (g && K) { if (this.lowK !== this.held) { this.lowK = this.held; this.two0 = this.two; this.gz = g.position.z; } g.rotation.z = K[3] ? 0 : Math.PI * w; g.position.z = this.gz + K[1] * w; this.two = w > 0.3 ? K[2] : this.two0; } else if (!K) { this.lowW = 0; this.lowK = null; return; } if (w <= 0) return;
    var l1 = L.off.length(), l2 = W.off.length(), S = U.mp, k = 0.1, dr = K[0], m = this.mv, q0 = U.g.quaternion.clone(), q1a = L.g.quaternion.clone(), q2a = W.g.quaternion.clone(), pull = Math.sin(this.ph * TAU) * 0.03 * m;
    gP.set(S.x * 0.92 + 0.02, S.y - (l1 + l2) * 0.86 - k, S.z + 0.2 - 0.05 * m + pull); var len = (this.tip || 1.4) + K[1], back = 0.42 + 0.5 * m, sn = clamp((gP.y - dr - 0.03) / len + (st.combat ? -0.1 : 0), -0.2, 0.75), cs = Math.sqrt(1 - sn * sn);
    gA.set(-Math.cos(back) * cs, -sn, -Math.sin(back) * cs); gN.set(0, 1, 0.12).addScaledVector(gA, -gN.dot(gA)); gN.addScaledVector(gA, -gN.dot(gA)).normalize(); gX.crossVectors(gN, gA).normalize(); gO.copy(gX).multiplyScalar(0.022).addScaledVector(gN, -k).addScaledVector(gA, 0.004); gW.copy(gP).sub(gO);
    gD.copy(gW).sub(S); var D = clamp(gD.length(), Math.abs(l1 - l2) + 0.03, (l1 + l2) * 0.99); gD.normalize(); var ca = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), sa = Math.sqrt(1 - ca * ca), ax = gA.clone(), nn = gN.clone(); gE.set(-0.7, -0.1, -0.7); gE.addScaledVector(gD, -gE.dot(gD)).normalize(); gE.multiplyScalar(sa * l1).addScaledVector(gD, ca * l1);
    var end = gD.clone().multiplyScalar(D).add(S), elb = gE.clone(); aimBone(U, L, elb); L.mp.copy(L.off).applyQuaternion(U.mq).add(U.mp); aimBone(L, W, end.sub(L.mp)); gX.crossVectors(nn, ax).normalize(); W.mq.setFromRotationMatrix(gM.makeBasis(gX, nn, ax)); W.g.quaternion.multiplyQuaternions(gI.copy(L.mq).invert(), W.mq);
    if (w < 1) { mixBone(U, q0, w); mixBone(L, q1a, w); mixBone(W, q2a, w); } else { W.mp.copy(W.off).applyQuaternion(L.mq).add(L.mp); store(W); }
    if (w > 0.9 && this.sp > 1.2 && Math.random() < dt * 7) { var R = this.root, sc = R.scale.x; gW.copy(ax).multiplyScalar(len).add(W.mp).applyQuaternion(R.quaternion).multiplyScalar(sc).add(R.position); if (gW.y < 0.3) VS.puff(gW.x, 0.08, gW.z, 0xb09a72, 1, 0.6, 0.09); }
  };
  // sillage de l'arme pendant la frappe
  var trailMat = new T.MeshBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0.2, side: T.DoubleSide, depthWrite: false });
  Rig.prototype.swoosh = function () {
    var A = this.atk, tip = this.tip; if (!tip || A.style === 'shoot' || A.style === 'cast') return;
    if (A.t < A.hit * 0.8 || A.t > A.hit + 0.12) return;
    this.j.handR.updateWorldMatrix(true, false);
    var a = new T.Vector3(0, -0.08, tip * 0.72).applyMatrix4(this.j.handR.matrixWorld), b = new T.Vector3(0, -0.08, tip).applyMatrix4(this.j.handR.matrixWorld);
    var tr = this.trail; if (!tr) { tr = this.trail = { p: [], m: null }; }
    tr.p.push([a, b]); if (tr.p.length < 2) return;
    if (!tr.m) { var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(40 * 18), 3)); g.setDrawRange(0, 0); tr.m = new T.Mesh(g, trailMat.clone()); tr.m.frustumCulled = false; VS.effect(tr.m, 0.42, function (f) { f.m.material.opacity = 0.2 * clamp(f.life / 0.2, 0, 1); }); }
    var n = tr.p.length - 1; if (n > 39) return; var P = tr.m.geometry.attributes.position, c = tr.p[n - 1], d = tr.p[n], k = (n - 1) * 6; [c[0], c[1], d[0], c[1], d[1], d[0]].forEach(function (q, i) { P.setXYZ(k + i, q.x, q.y, q.z); }); P.needsUpdate = true; tr.m.geometry.setDrawRange(0, n * 6);
  };

  // ---------- coup reçu : le corps encaisse, les muscles lâchent un instant ----------
  Rig.prototype.react = function (dx, dz, power) {
    if (VS.silent || !this.mesh) return;
    this.mesh.material = VS.bodyHurt; this.flashT = 0.13; flashing.push(this);
    var yaw = this.root.rotation.y, fw = dx * Math.sin(yaw) + dz * Math.cos(yaw), sd = dx * Math.cos(yaw) - dz * Math.sin(yaw), b = this.b, p = power * (this.def.p.soft || 1);
    function hit(n, k, s) { if (b[n]) { b[n].v[0] += fw * k * p; b[n].v[2] -= sd * k * p; b[n].v[1] += (s || 0) * p; } }
    var tw = VS.rand(-7, 7); hit('hips', 3); hit('spine', 7, tw * 0.4); hit('chest', 11, tw); hit('neck', 9); hit('head', 17, -tw * 1.3);
    if (b.jaw) b.jaw.v[0] += 14 * p;
    ['L', 'R'].forEach(function (s, i) { var m = i ? -1 : 1; if (b['armU' + s]) { b['armU' + s].v[0] += -fw * 15 * p * VS.rand(0.5, 1.2); b['armU' + s].v[2] += m * 11 * p; b['armL' + s].v[0] -= 10 * p; } if (b['wingA' + s]) b['wingA' + s].v[2] += m * 10 * p; });
    this.ov[0] += sd * 2.2 * p; this.ov[2] += fw * 2.2 * p; this.ov[1] -= 1.6 * p; this.stun = Math.max(this.stun, 0.16 + 0.22 * p);
    if (this.atk && power > 0.8) this.atk = null;
  };
  var flashing = [];
  VS.stepFlash = function (dt) { for (var i = flashing.length - 1; i >= 0; i--) { var r = flashing[i]; r.flashT -= dt; if (r.flashT <= 0) { if (r.mesh) r.mesh.material = VS.bodyMat; flashing.splice(i, 1); } } };

  // ---------- chute : chaque segment devient un corps physique ----------
  var tv = new T.Vector3(), tq = new T.Quaternion();
  Rig.prototype.ragdoll = function (vx, vy, vz) {
    if (this.doll) { this.shove(vx, vy, vz); return true; }
    if (activeDolls >= MAX_DOLLS || VS.silent) return false;
    if (this.dirty) this.build();
    activeDolls++; this.root.updateMatrixWorld(true);
    var sc = this.root.scale.x, map = {}, bodies = [], cons = [], self = this, spin = VS.rand(-2.5, 2.5);
    this.def.doll.forEach(function (d) { // [os, [demi-tailles], [centre depuis l'os], masse, os physique parent]
      var bone = self.b[d[0]], h = d[1], b = new C.Body({ mass: d[3], linearDamping: 0.1, angularDamping: 0.55 });
      b.addShape(new C.Box(new C.Vec3(h[0] * sc, h[1] * sc, h[2] * sc)));
      bone.g.getWorldPosition(tv); bone.g.getWorldQuaternion(tq); var jp = tv.clone(); v1.set(d[2][0], d[2][1], d[2][2]).multiplyScalar(sc).applyQuaternion(tq); tv.add(v1);
      b.position.set(tv.x, Math.max(tv.y, Math.min(h[0], h[1], h[2]) * sc), tv.z); b.quaternion.set(tq.x, tq.y, tq.z, tq.w);
      b.collisionFilterGroup = 2; b.collisionFilterMask = 1;
      var top = d[0] === 'chest' || d[0] === 'head' ? 1.2 : d[0].indexOf('leg') === 0 ? 0.6 : 0.9;
      b.velocity.set(vx * top + VS.rand(-0.5, 0.5), vy * top, vz * top + VS.rand(-0.5, 0.5));
      b.angularVelocity.set(vz * 0.5 + bone.v[0] * 0.15 + VS.rand(-1.5, 1.5), spin, -vx * 0.5 + VS.rand(-1.5, 1.5));
      VS.world.addBody(b); bodies.push(b); map[d[0]] = b;
      if (d[4]) { var A = map[d[4]], pw = new C.Vec3(jp.x, jp.y, jp.z), pa = new C.Vec3(), pb = new C.Vec3(); A.pointToLocalFrame(pw, pa); b.pointToLocalFrame(pw, pb); var con = new C.PointToPointConstraint(A, pa, b, pb, 1e5); con.collideConnected = false; VS.world.addConstraint(con); cons.push(con); }
    });
    this.doll = { bodies: bodies, cons: cons, map: map }; this.atk = null; this.up = 0;
    return true;
  };
  Rig.prototype.shove = function (vx, vy, vz) { if (this.doll) this.doll.bodies.forEach(function (b) { b.wakeUp(); b.velocity.x += vx * 0.5; b.velocity.y += vy * 0.4; b.velocity.z += vz * 0.5; }); };
  Rig.prototype.syncDoll = function (dt) {
    var D = this.doll, R = this.root, sc = R.scale.x, H = this.hip, hb = D.bodies[0], hd = this.def.doll[0], self = this, i;
    tq.set(hb.quaternion.x, hb.quaternion.y, hb.quaternion.z, hb.quaternion.w); tv.set(hd[2][0], hd[2][1], hd[2][2]).multiplyScalar(sc).applyQuaternion(tq);
    var hx = hb.position.x - tv.x, hy = hb.position.y - tv.y, hz = hb.position.z - tv.z;
    R.position.set(hx, 0, hz); H.g.position.set(0, hy / sc, 0); q2.copy(R.quaternion).invert(); // le repère suit le bassin
    this.tone = 0.55;
    this.bones.forEach(function (b) {
      var bd = D.map[b.n]; b.st = 0; b.t[0] = b.t[1] = b.t[2] = 0;
      if (bd) b.mq.set(bd.quaternion.x, bd.quaternion.y, bd.quaternion.z, bd.quaternion.w).premultiply(q2);
      else if (b.n === 'spine' && D.map.chest) { var c = D.map.chest; tq.set(c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w).premultiply(q2); b.mq.copy(b.par.mq).slerp(tq, 0.5); }
      else { var lg = b.leg; b.leg = false; self.spring(b, Math.min(dt, 0.034)); b.leg = lg; b.g.quaternion.setFromEuler(e1.set(b.r[0], b.r[1], b.r[2], 'XYZ')); b.mq.multiplyQuaternions(b.par.mq, b.g.quaternion); return; }
      if (!b.par) { b.g.quaternion.copy(b.mq); return; }
      q1.copy(b.par.mq).invert().multiply(b.mq);
      if (b.lim) { e1.setFromQuaternion(q1, 'XYZ'); var ex = e1.x - clamp(e1.x, b.lim[0], b.lim[1]); if (Math.abs(ex) > 0.05 && bd) { v1.set(1, 0, 0).applyQuaternion(b.par.mq).applyQuaternion(R.quaternion).multiplyScalar(clamp(ex, -1, 1) * 5); bd.angularVelocity.x -= v1.x; bd.angularVelocity.y -= v1.y; bd.angularVelocity.z -= v1.z; } e1.x = clamp(e1.x, b.lim[0], b.lim[1]); e1.y = clamp(e1.y, -0.35, 0.35); e1.z = clamp(e1.z, -0.3, 0.3); q1.setFromEuler(e1); } // genoux et coudes ne plient que dans le bon sens
      b.g.quaternion.copy(q1); b.mq.multiplyQuaternions(b.par.mq, q1);
    });
  };
  Rig.prototype.dollPos = function () { return this.doll.bodies[0].position; };
  Rig.prototype.dollSpeed = function () { var v = this.doll.bodies[Math.min(1, this.doll.bodies.length - 1)].velocity; return Math.hypot(v.x, v.y, v.z); };
  Rig.prototype.removeDoll = function () { if (!this.doll) return; this.doll.cons.forEach(function (c) { VS.world.removeConstraint(c); }); this.doll.bodies.forEach(function (b) { VS.world.removeBody(b); }); this.doll = null; activeDolls--; };
  Rig.prototype.standUp = function (yaw) {
    if (!this.doll) return null;
    var p = this.dollPos(), x = p.x, z = p.z, R = this.root, q = R.quaternion.clone(); this.syncDoll(0.016); this.removeDoll();
    R.position.set(x, 0, z); R.rotation.set(0, yaw, 0); q2.copy(R.quaternion).invert().multiply(q);
    this.bones.forEach(function (b) { b.from.copy(b.g.quaternion); if (!b.par) b.from.premultiply(q2); b.r[0] = b.r[1] = b.r[2] = b.v[0] = b.v[1] = b.v[2] = 0; });
    this.fromP = this.hip.g.position.clone(); this.op = [0, 0, 0]; this.ov = [0, 0, 0]; this.last = null; this.up = 1;
    return { x: x, z: z };
  };
  Rig.prototype.dispose = function () {
    this.removeDoll(); VS.scene.remove(this.root); if (this.mesh) { if (!this.mesh.geometry.shared) this.mesh.geometry.dispose(); this.mesh.skeleton.dispose(); this.mesh = null; }
  };
  Rig.prototype.hold = function () {};
  VS.Rig = Rig;

  // ---------- attitudes communes ----------
  // bipèdes : humains, gobelins, trolls, démons... les réglages p font la personnalité de la démarche
  VS.poseBiped = function (r, st, dt) {
    var p = r.def.p, ph = r.ph * TAU, c = Math.cos(ph), s = Math.sin(ph), m = r.mv, run = r.run, t = r.t, hu = p.hunch || 0, sw = p.sway || 1, br = Math.sin(t * 1.7), H = r.held;
    r.o[1] = -0.012 - (p.crouch || 0) - m * (0.03 + run * 0.05) - Math.cos(ph * 2) * (0.022 + run * 0.035) * m * (p.bounce || 1); r.o[0] = s * 0.045 * m * sw + Math.sin(t * 0.55) * 0.018 * (1 - m); r.o[2] = -hu * 0.08;
    r.set('hips', 0.03 + run * 0.1 * m, -c * 0.17 * m, s * 0.075 * m * sw + Math.sin(t * 0.55) * 0.02 * (1 - m));
    r.set('spine', hu * 0.5 + run * 0.09 * m + br * 0.012, c * 0.12 * m, -s * 0.07 * m * sw);
    r.set('chest', hu * 0.5 + run * 0.08 * m + br * 0.02, c * 0.2 * m, -s * 0.06 * m * sw - Math.sin(t * 0.55) * 0.02);
    r.set('neck', -hu * 0.35, 0, 0); r.set('head', -hu * (r.b.neck ? 0.45 : 0.8) - run * 0.12 * m + (st.sad ? 0.42 : 0) + Math.cos(ph * 2) * 0.05 * m, -c * 0.13 * m + Math.sin(t * 0.37 + Math.sin(t * 0.21) * 2) * 0.35 * (1 - m) * (st.combat ? 0.1 : 1), s * 0.05 * m * sw);
    // balancier : chaque bras répond à la jambe opposée ; l'avance compense le retard des muscles
    var amp = (0.3 + run * 0.42) * clamp(p.arms || 1, 0.75, 1.15) * (p.armK || 1), ao = p.armOut || 0.1, el = (p.elbow || 0.26) + run * 0.95 * m, wA = r.b.armUL ? r.b.armUL.w : 20, ca = Math.cos(ph + Math.min(0.9, (r.fr || 0) * TAU * 1.64 / wA)), bL = ca, bR = -ca, wl = H ? 0.55 : 1;
    function swing(S, q, sd, k) { var f = Math.max(0, -q), a = Math.max(0, q); r.set('armU' + S, (a * 0.8 - f) * amp * m * k + 0.03 + run * 0.1 * m - hu * 0.55, -sd * f * 0.28 * m, sd * (ao + br * 0.012 - f * (0.1 + run * 0.12) * m)); r.set('armL' + S, -el - f * (0.26 + run * 0.3) * m + a * run * 0.25 * m, 0, 0); r.set('hand' + S, -0.08 - f * 0.12 * m, 0, 0); }
    swing('L', bL, 1, 1); swing('R', bR, -1, wl);
    if (H && !r.two && !p.beast && !st.combat && !/^(lance|hast|hallebarde|baton|crosse|arc)$/.test(H)) r.set('handR', 0.8 + run * 0.3 * m, 0, 0); // hors combat, la pointe vers le sol
    if (st.sad) { r.add('spine', 0.14); r.add('chest', 0.16); }
    if (r.b.jaw) r.set('jaw', 0.06 + Math.max(0, br) * 0.08 + (st.combat ? 0.16 : 0));
    if (st.sit) {
      r.o[1] = -(r.hip.off.y - 0.33); r.o[2] = -0.1; r.legs.forEach(function (l) { l.off[2] = 0.36; }); var bite = Math.max(0, Math.sin(t * 2.2));
      r.set('spine', 0.18); r.set('chest', 0.14 + bite * 0.08); r.set('armUL', -0.75, 0, 0.12); r.set('armLL', -0.9); r.set('armUR', -0.7 - bite * 0.55, 0, -0.1); r.set('armLR', -1 - bite * 1.15); r.add('head', bite * 0.18);
    }
    if (st.pray) { // à genoux, mains jointes, le visage levé vers celui qui regarde ; debout et bras ouverts pour qui parle au nom des autres
      if (st.pray > 0.5) { r.o[1] = -(r.hip.off.y - 0.46); r.o[2] = 0.04; r.legs.forEach(function (l) { l.off[2] = -0.4; }); r.set('spine', 0.1 + br * 0.01); r.set('chest', 0.04); r.set('armUL', -0.95, 0, -0.16); r.set('armUR', -0.95, 0, 0.16); r.set('armLL', -1.55, 0, -0.3); r.set('armLR', -1.55, 0, 0.3); r.set('neck', -0.24); r.set('head', -0.42 + Math.sin(t * 0.4) * 0.05); }
      else { r.set('armUL', -1.5 + br * 0.05, 0, 0.75); r.set('armUR', -1.5 + br * 0.05, 0, -0.75); r.set('armLL', -0.5); r.set('armLR', -0.5); r.set('neck', -0.25); r.set('head', -0.4); r.set('chest', -0.12); }
    }
    if (st.combat) {
      var pul = Math.sin(t * 5.2) * 0.03; r.o[1] -= 0.07 + pul * 0.5; if (!st.sit) r.legs.forEach(function (l) { l.off[2] = (l.s === 'L' ? 0.17 : -0.17) * (1 - m); l.off[0] = (l.s === 'L' ? 0.05 : -0.05); });
      r.add('spine', 0.08 + pul); r.add('chest', 0.06, H === 'arc' ? -0.5 : -0.16);
      if (H === 'arc') { r.set('armUL', -1.4, 0, 0.3); r.set('armLL', -0.15); r.set('armUR', -1.0, 0, -0.5); r.set('armLR', -1.7); r.add('head', 0, 0.5); }
      else if (H === 'espadon' || H === 'grande_hache' || H === 'cathedrale') { r.set('armUR', -0.62, 0.1, 0.22); r.set('armLR', -1.3); r.set('handR', 0.15); r.add('chest', 0.02, -0.3); }
      else if (H === 'lance' || H === 'hast' || H === 'hallebarde' || H === 'baton' || H === 'crosse') { r.set('armUR', 0.15, 0, -0.35); r.set('armLR', -1.35); }
      else if (r.two) { r.set('armUR', -0.62, 0.1, 0.24); r.set('armLR', -1.2); r.add('chest', 0, -0.22); }
      else if (H) { r.set('armUR', -0.6 + pul, 0, -0.3); r.set('armLR', -1.35); r.set('armUL', -0.55, 0, 0.3); r.set('armLL', -1.4); }
      else if (p.beast) { r.set('armUL', -0.45 + pul * 3, 0, 0.5); r.set('armUR', -0.45 - pul * 3, 0, -0.5); r.set('armLL', -1.0); r.set('armLR', -1.0); }
      else { r.set('armUL', -0.95 + pul, 0, 0.12); r.set('armUR', -0.75 - pul, 0, -0.12); r.set('armLL', -1.9); r.set('armLR', -2.05); }
    }
    if (st.work && !r.atk) { r.set('armUR', -0.6, 0.1, -0.1); r.set('armLR', -1.1); r.set('armUL', -0.6, 0, 0.1); r.set('armLL', -1.1); r.add('spine', 0.15); }
    if (st.chat && !st.combat && !st.sit) { var g1 = smooth(Math.sin(t * 0.9) * 1.6), g2 = smooth(Math.sin(t * 0.9 + 2.6) * 1.6), be = Math.sin(t * 3.4); // une main puis l'autre appuie la phrase, sinon elles se posent
      [['R', g1, -1], ['L', g2, 1]].forEach(function (q) { q[1] *= p.chatK || 1; r.add('armU' + q[0], -0.3 * q[1] - be * 0.05 * q[1], q[2] * 0.3 * q[1], q[2] * 0.08 * q[1]); r.add('armL' + q[0], (-1.15 - be * 0.16) * q[1]); r.add('hand' + q[0], (0.2 + be * 0.12) * q[1]); }); r.add('head', Math.sin(t * 2.3) * 0.05); }
    if (st.carry) { r.set('armUL', -2.85, 0, 0.22); r.set('armUR', -2.85, 0, -0.22); r.set('armLL', -0.3); r.set('armLR', -0.3); r.add('chest', -0.1); r.o[1] -= 0.04; }
    if (st.cheer) { var hop = Math.abs(Math.sin(t * 6)); r.o[1] += hop * 0.1; r.set('armUL', -2.75 + hop * 0.3, 0, 0.45); r.set('armUR', -2.75 - hop * 0.3, 0, -0.45); r.set('armLL', -0.4 - hop * 0.6); r.set('armLR', -0.4 - (1 - hop) * 0.6); r.add('head', -0.25); }
    if (st.light) { r.set('armUL', -1.15 + br * 0.04, 0, 0.32); r.set('armLL', -0.85); }
    if (st.guard) { r.set('armUL', st.block ? -1.25 : -0.95, 0, -0.12); r.set('armLL', st.block ? -0.9 : -1.25); if (st.block) r.o[1] -= 0.06; }
    if (p.more) p.more(r, st, m, c, s, t);
  };
  // quadrupèdes : échine souple, trot puis galop
  VS.poseQuad = function (r, st, dt) {
    var p = r.def.p, ph = r.ph * TAU, s = Math.sin(ph), c = Math.cos(ph), m = r.mv, run = r.run, t = r.t, g = p.gallop ? smooth((r.sp - p.gallop) / 1.6) : 0, br = Math.sin(t * 1.9);
    r.o[1] = -0.01 - (p.crouch || 0) - m * 0.02 + Math.sin(ph * (g > 0.5 ? 1 : 2)) * (0.015 + 0.045 * g) * m - (st.combat ? 0.05 : 0); r.o[0] = Math.sin(ph) * 0.02 * m;
    r.set('hips', s * 0.16 * g * m, s * 0.07 * m * (1 - g), c * 0.05 * m * (1 - g)); r.set('spine', -s * 0.2 * g * m + br * 0.01, -s * 0.09 * m * (1 - g), 0); r.set('chest', -s * 0.16 * g * m, -s * 0.06 * m * (1 - g), -c * 0.05 * m);
    r.set('neck', (st.combat ? 0.22 : 0) + run * 0.2 * m + c * 0.08 * m, 0, 0); r.set('head', (st.combat ? -0.18 : 0.05) - run * 0.15 * m - c * 0.06 * m + (p.graze && !m && Math.sin(t * 0.3) > 0 ? 0.5 : 0), Math.sin(t * 0.43 + Math.sin(t * 0.27) * 2) * 0.35 * (1 - m) * (st.combat ? 0.15 : 1), 0);
    if (p.graze && !m && Math.sin(t * 0.3) > 0) r.add('neck', 0.95);
    r.set('jaw', st.combat ? 0.22 + br * 0.06 : 0.03 + run * 0.12 * m);
    for (var i = 1; i < 5; i++) r.set('tail' + i, (i === 1 ? (p.tailUp || 0) - run * 0.35 * m : 0.04) + c * 0.05 * m, Math.sin(t * (st.combat ? 5 : 1.8) - i * 0.7) * 0.2, 0);
    ['L', 'R'].forEach(function (k, i) { r.set('ear' + k, st.combat ? -0.5 : Math.max(0, Math.sin(t * 1.1 + i * 2) - 0.8) * 2, 0, 0); });
  };

  // ---------- barres de vie, chiffres ----------
  function sprite(color, order) { var s = new T.Sprite(new T.SpriteMaterial({ color: color, depthTest: false, depthWrite: false, transparent: true, fog: false })); s.renderOrder = order; return s; }
  function HealthBar(width, color) {
    this.w = width; this.bg = sprite(0x110d0c, 20); this.lag = sprite(0xf0d8a0, 21); this.fg = sprite(color, 22); this.shown = 1;
    this.bg.scale.set(width + 0.08, 0.2, 1); VS.scene.add(this.bg, this.lag, this.fg);
  }
  HealthBar.prototype.set = function (x, y, z, ratio, visible, dt) {
    ratio = VS.clamp(ratio, 0, 1);
    this.shown = Math.max(ratio, this.shown - (dt || 0) * 0.6);
    var self = this, k = VS.view ? VS.clamp(VS.view.dist / 28, 0.42, 1) : 1;
    [[this.bg, 1], [this.lag, this.shown], [this.fg, ratio]].forEach(function (e) {
      var s = e[0]; s.visible = visible; if (!visible) return; s.position.set(x, y, z);
      if (s !== self.bg) { var r = Math.max(0.001, e[1]); s.scale.set(self.w * r * k, 0.12 * k, 1); s.center.set(0.5 / r, 0.5); }
      else s.scale.set((self.w + 0.08) * k, 0.2 * k, 1);
    });
  };
  HealthBar.prototype.dispose = function () { VS.scene.remove(this.bg, this.lag, this.fg); [this.bg, this.lag, this.fg].forEach(function (s) { s.material.dispose(); }); };
  VS.HealthBar = HealthBar;

  var texes = {};
  VS.damageNumber = function (x, y, z, value, color) {
    if (VS.silent) return;
    var txt = value < 1 ? '1' : String(Math.round(value)), key = txt + color;
    if (!texes[key]) {
      var cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; var g = cv.getContext('2d');
      g.font = '700 46px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#140e0c'; g.strokeText(txt, 64, 34); g.fillStyle = color; g.fillText(txt, 64, 34);
      texes[key] = new T.CanvasTexture(cv);
    }
    var s = new T.Sprite(new T.SpriteMaterial({ map: texes[key], depthTest: false, transparent: true, fog: false })); s.renderOrder = 25;
    s.position.set(x + VS.rand(-0.3, 0.3), y, z); s.scale.set(1.3, 0.65, 1);
    VS.effect(s, 0.8, function (f, dt) { f.m.position.y += dt * 1.6; f.m.material.opacity = Math.min(1, f.life * 3); });
  };
})();
