// Ville Sim — corps en blocs : animation articulée quand on est debout, ragdoll physique quand on tombe.
(function () {
  'use strict';
  var VS = window.VS, T = THREE, C = CANNON, TAU = Math.PI * 2;
  var activeDolls = 0, MAX_DOLLS = 16;

  function pivot(parent, x, y, z) { var g = new T.Group(); g.position.set(x, y, z); parent.add(g); g.userData.rest = g.position.clone(); g.userData.parent = parent; return g; }
  function part(rig, g, name, half, centre, mass) {
    var p = { name: name, g: g, half: half, c: new T.Vector3(centre[0], centre[1], centre[2]), mass: mass };
    rig.parts.push(p); rig.j[name] = g; return p;
  }

  // ---------- humanoïde ----------
  function Humanoid(look) {
    this.root = new T.Group(); this.parts = []; this.j = {}; this.phase = Math.random() * 6; this.atk = null; this.doll = null; this.blend = 0; this.scale = 1;
    VS.scene.add(this.root);
    var hips = pivot(this.root, 0, 0.92, 0); part(this, hips, 'hips', [0.2, 0.1, 0.13], [0, 0.02, 0], 5);
    var torso = pivot(hips, 0, 0.1, 0); part(this, torso, 'torso', [0.24, 0.27, 0.15], [0, 0.28, 0], 8);
    var head = pivot(torso, 0, 0.56, 0); part(this, head, 'head', [0.17, 0.17, 0.17], [0, 0.19, 0], 3);
    var self = this;
    [['L', 1], ['R', -1]].forEach(function (s) {
      var u = pivot(torso, s[1] * 0.33, 0.5, 0); part(self, u, 'armU' + s[0], [0.08, 0.17, 0.08], [0, -0.15, 0], 1.4);
      var l = pivot(u, 0, -0.32, 0); part(self, l, 'armL' + s[0], [0.072, 0.17, 0.072], [0, -0.15, 0], 1.1);
      var lu = pivot(hips, s[1] * 0.12, -0.06, 0); part(self, lu, 'legU' + s[0], [0.095, 0.21, 0.095], [0, -0.2, 0], 3);
      var ll = pivot(lu, 0, -0.42, 0); part(self, ll, 'legL' + s[0], [0.085, 0.22, 0.085], [0, -0.21, 0], 2.5);
    });
    this.hand = pivot(this.j.armLR, 0, -0.33, 0.02);
    this.handL = pivot(this.j.armLL, 0, -0.33, 0.02);
    this.meshes = [];
    this.dress(look || {});
  }
  Humanoid.prototype.add = function (joint, w, h, d, c, x, y, z, e) { var m = VS.box(this.j[joint], w, h, d, c, x, y, z, e); this.meshes.push(m); return m; };
  // look : skin, top, pants, boots, hair, tier (0 loqueteux .. 4 notable), stubble, hairStyle, job, armor, fur, eye
  Humanoid.prototype.dress = function (L) {
    this.meshes.forEach(function (m) { if (m.parent) m.parent.remove(m); }); this.meshes = [];
    var self = this, a = function () { return self.add.apply(self, arguments); };
    var skin = L.skin != null ? L.skin : 0xd9a27a, top = L.top != null ? L.top : 0x6d6355, pants = L.pants != null ? L.pants : 0x4a4236, boots = L.boots != null ? L.boots : 0x3a2c20, hair = L.hair != null ? L.hair : 0x2e2016;
    var tier = L.tier || 0, sleeve = L.fur ? skin : top;
    a('hips', 0.38, 0.2, 0.25, pants, 0, 0.02, 0);
    a('torso', 0.46, 0.54, 0.29, L.fur ? skin : top, 0, 0.28, 0);
    a('head', 0.34, 0.34, 0.33, skin, 0, 0.19, 0);
    ['L', 'R'].forEach(function (s) {
      a('armU' + s, 0.15, 0.34, 0.16, sleeve, 0, -0.14, 0);
      a('armL' + s, 0.135, 0.22, 0.14, tier >= 1 && !L.fur ? sleeve : skin, 0, -0.09, 0);
      a('armL' + s, 0.13, 0.13, 0.13, skin, 0, -0.26, 0);
      a('legU' + s, 0.19, 0.42, 0.2, L.fur ? skin : pants, 0, -0.2, 0);
      a('legL' + s, 0.17, 0.3, 0.18, L.fur ? skin : pants, 0, -0.13, 0);
      a('legL' + s, 0.2, 0.18, 0.27, L.fur ? VS.shade(skin, 0.7) : boots, 0, -0.33, 0.035);
    });
    if (L.fur) return; // les monstres ajoutent leurs propres accessoires
    // visage : yeux, paupières lourdes, barbe de trois jours
    [-0.08, 0.08].forEach(function (x) { a('head', 0.055, 0.045, 0.02, 0x1b120c, x, 0.2, 0.17); if (tier < 2) a('head', 0.075, 0.022, 0.022, VS.shade(skin, 0.72), x, 0.232, 0.171); });
    a('head', 0.05, 0.07, 0.04, VS.shade(skin, 0.9), 0, 0.14, 0.18);
    if (L.stubble) a('head', 0.345, tier >= 3 ? 0.04 : 0.11, 0.335, VS.shade(skin, 0.68), 0, tier >= 3 ? 0.05 : 0.075, 0.001);
    a('head', 0.1, 0.018, 0.02, 0x6a3a30, 0, 0.085, 0.172);
    // cheveux
    a('head', 0.37, 0.09, 0.36, hair, 0, 0.385, -0.005);
    a('head', 0.37, L.hairStyle === 1 ? 0.34 : 0.2, 0.07, hair, 0, L.hairStyle === 1 ? 0.19 : 0.27, -0.165);
    if (L.hairStyle === 2) a('head', 0.14, 0.13, 0.14, hair, 0, 0.45, -0.1);
    if (tier === 0) { // vêtements usés et rapiécés
      a('torso', 0.13, 0.12, 0.01, 0x7d6a4c, -0.1, 0.38, 0.15); a('torso', 0.1, 0.15, 0.01, 0x4e5548, 0.12, 0.17, 0.15);
      a('legUL', 0.1, 0.1, 0.01, 0x6b5a3e, 0, -0.3, 0.105); a('legUR', 0.09, 0.08, 0.01, 0x55483a, 0.02, -0.14, 0.105);
      a('armUL', 0.16, 0.08, 0.17, 0x54493a, 0, -0.2, 0);
    }
    if (tier >= 1) a('hips', 0.4, 0.07, 0.27, 0x2e2216, 0, 0.11, 0);
    if (tier >= 2) { a('torso', 0.12, 0.3, 0.01, 0xd8ccb4, 0, 0.38, 0.15); }
    if (tier >= 3) { var coat = VS.shade(top, 0.62); a('torso', 0.49, 0.56, 0.31, coat, 0, 0.27, -0.015); a('torso', 0.1, 0.44, 0.015, 0xe4dccb, 0, 0.34, 0.151); a('hips', 0.42, 0.32, 0.06, coat, 0, -0.14, -0.13); }
    if (tier >= 4) { a('head', 0.46, 0.035, 0.45, 0x241c18, 0, 0.42, 0); a('head', 0.3, 0.14, 0.3, 0x241c18, 0, 0.49, 0); a('torso', 0.07, 0.07, 0.02, 0xd8b04a, 0.14, 0.4, 0.17, 0x332200); }
    // tenue de métier
    if (L.job === 'constructeur') { a('head', 0.4, 0.09, 0.39, 0xd8a225, 0, 0.42, 0); a('torso', 0.47, 0.3, 0.3, 0xb9701f, 0, 0.3, 0); }
    else if (L.job === 'policier') { a('head', 0.39, 0.1, 0.38, 0x1f2b45, 0, 0.43, 0); a('torso', 0.475, 0.5, 0.3, 0x26344f, 0, 0.28, 0); a('torso', 0.07, 0.08, 0.02, 0xd8c060, -0.12, 0.4, 0.16); }
    else if (L.job === 'mineur') { a('head', 0.39, 0.09, 0.38, 0x5a5148, 0, 0.42, 0); a('head', 0.09, 0.07, 0.04, 0xffe9a0, 0, 0.43, 0.2, 0xaa8830); }
    else if (L.job === 'chasseur') { a('torso', 0.48, 0.22, 0.31, 0x5a4a30, 0, 0.44, 0); a('torso', 0.12, 0.45, 0.12, 0x4a3320, 0.14, 0.34, -0.2); }
    else if (L.job === 'porteur') { a('torso', 0.34, 0.36, 0.18, 0x6a5636, 0, 0.3, -0.23); }
    else if (L.job === 'commerçant') { a('torso', 0.34, 0.42, 0.02, 0x9a3f34, 0, 0.18, 0.16); }
    else if (L.job === 'bûcheron') { a('torso', 0.475, 0.34, 0.3, 0x8c3227, 0, 0.36, 0); a('head', 0.38, 0.12, 0.37, 0x5c6b3a, 0, 0.41, 0); }
    else if (L.job === 'cueilleur') { a('head', 0.5, 0.03, 0.5, 0xc7a95c, 0, 0.4, 0); a('head', 0.3, 0.1, 0.3, 0xc7a95c, 0, 0.46, 0); }
    if (L.armor) {
      var metal = L.armor === 2 ? 0x8f7fd0 : 0x8d949c, em = L.armor === 2 ? 0x1c1048 : 0;
      a('torso', 0.5, 0.4, 0.33, metal, 0, 0.33, 0, em); a('armUL', 0.2, 0.14, 0.2, metal, 0, -0.02, 0, em); a('armUR', 0.2, 0.14, 0.2, metal, 0, -0.02, 0, em);
      a('head', 0.39, 0.14, 0.38, metal, 0, 0.37, 0, em); a('head', 0.06, 0.16, 0.03, metal, 0, 0.27, 0.19, em);
      a('legLL', 0.2, 0.16, 0.2, metal, 0, -0.14, 0, em); a('legLR', 0.2, 0.16, 0.2, metal, 0, -0.14, 0, em);
    }
  };

  // armes et outils tenus en main droite (l'axe -y suit l'avant-bras)
  Humanoid.prototype.hold = function (kind) {
    if (this.held === kind) return; this.held = kind;
    var h = this.hand; while (h.children.length) h.remove(h.children[0]); while (this.handL.children.length) this.handL.remove(this.handL.children[0]);
    if (!kind) return;
    var g = new T.Group(); h.add(g); g.rotation.x = Math.PI / 2; // manche perpendiculaire à l'avant-bras, pointe vers l'avant
    var b = function (w, hh, d, c, x, y, z, e) { return VS.box(g, w, hh, d, c, x, y, z, e); };
    var wood = 0x6b4a2c, iron = 0xaab0b8;
    if (kind === 'epee' || kind === 'cristal') { var bl = kind === 'cristal' ? 0xc79bff : 0xd5dbe2, e = kind === 'cristal' ? 0x5a20a0 : 0; b(0.05, 0.16, 0.05, wood, 0, 0, 0); b(0.22, 0.04, 0.07, iron, 0, 0.1, 0); b(0.07, 0.72, 0.025, bl, 0, 0.48, 0, e); }
    else if (kind === 'lance') { b(0.045, 1.9, 0.045, wood, 0, 0.4, 0); b(0.1, 0.28, 0.04, iron, 0, 1.46, 0); }
    else if (kind === 'marteau') { b(0.055, 0.95, 0.055, wood, 0, 0.35, 0); b(0.36, 0.24, 0.24, 0x6d727a, 0, 0.82, 0); }
    else if (kind === 'massue') { b(0.11, 0.9, 0.11, wood, 0, 0.35, 0); b(0.28, 0.42, 0.28, 0x4d361f, 0, 0.88, 0); }
    else if (kind === 'dague') { b(0.05, 0.12, 0.05, wood, 0, 0, 0); b(0.05, 0.36, 0.02, iron, 0, 0.24, 0); }
    else if (kind === 'arc') { var arc = new T.Mesh(new T.TorusGeometry(0.5, 0.028, 5, 14, Math.PI), VS.mat(0x7a4f28)); arc.rotation.z = -Math.PI / 2; var hg = new T.Group(); hg.rotation.x = Math.PI / 2; hg.add(arc); VS.box(hg, 0.008, 1.0, 0.008, 0xe8e0d0, 0, 0, 0); this.handL.add(hg); }
    else if (kind === 'hache') { b(0.05, 0.72, 0.05, wood, 0, 0.25, 0); b(0.06, 0.2, 0.24, iron, 0, 0.56, 0.1); }
    else if (kind === 'pioche') { b(0.05, 0.72, 0.05, wood, 0, 0.25, 0); b(0.05, 0.07, 0.56, iron, 0, 0.6, 0); }
    else if (kind === 'faux') { b(0.04, 0.9, 0.04, wood, 0, 0.3, 0); b(0.035, 0.06, 0.45, iron, 0, 0.74, 0.2); }
    else if (kind === 'marteau_c') { b(0.04, 0.4, 0.04, wood, 0, 0.12, 0); b(0.2, 0.1, 0.1, 0x6d727a, 0, 0.34, 0); }
  };

  Humanoid.prototype.attack = function (style, dur) { this.atk = { style: style, t: 0, dur: dur || 0.55 }; };

  function rx(g, x, y, z, k) { g.rotation.x += (x - g.rotation.x) * k; g.rotation.y += ((y || 0) - g.rotation.y) * k; g.rotation.z += ((z || 0) - g.rotation.z) * k; }

  // st : {speed, sit, combat, carry, sad, cheer}
  Humanoid.prototype.animate = function (dt, st) {
    if (this.doll) { this.syncDoll(); return; }
    var j = this.j, sp = st.speed || 0, run = Math.min(1, sp / 4.5);
    var getting = this.blend > 0;
    if (getting) this.parts.forEach(function (p) { p.g.position.copy(p.g.userData.rest); });
    this.phase += dt * (sp > 0.15 ? 3.2 + sp * 1.7 : 1.6);
    var s = Math.sin(this.phase), c = Math.cos(this.phase), moving = sp > 0.15, k = getting ? 1 : Math.min(1, dt * 14);
    var hipsY = 0.92, tx = 0.02 + run * 0.16 + (st.sad ? 0.18 : 0), ty = 0, hx = st.sad ? 0.3 : 0;
    var aul = [0.02 + Math.sin(this.phase * 0.7) * 0.02, 0, 0.08], aur = [0.02, 0, -0.08], all = [-0.12, 0, 0], alr = [-0.12, 0, 0];
    var lul = [0, 0, 0], lur = [0, 0, 0], lll = [0, 0, 0], llr = [0, 0, 0];
    if (moving) {
      var amp = 0.45 + run * 0.4;
      lul = [-s * amp, 0, 0]; lur = [s * amp, 0, 0]; lll = [Math.max(0, c) * amp * 1.5, 0, 0]; llr = [Math.max(0, -c) * amp * 1.5, 0, 0];
      aul = [s * amp * 0.8, 0, 0.1]; aur = [-s * amp * 0.8, 0, -0.1]; all = [-0.25 - run * 0.8, 0, 0]; alr = [-0.25 - run * 0.8, 0, 0];
      hipsY += Math.abs(c) * 0.05 * (0.5 + run);
    } else hipsY += Math.sin(this.phase) * 0.008;
    if (st.sit) { hipsY = 0.56; lul = [-1.45, 0.1, 0]; lur = [-1.45, -0.1, 0]; lll = [1.45, 0, 0]; llr = [1.45, 0, 0]; aul = [-0.6, 0, 0.1]; aur = [-0.6 - Math.max(0, Math.sin(this.phase * 2.2)) * 0.8, 0, -0.1]; alr = [-0.8 - Math.max(0, Math.sin(this.phase * 2.2)) * 0.8, 0, 0]; all = [-0.7, 0, 0]; }
    if (st.combat && !moving) { // garde : appuis fléchis, buste tenu
      lul = [-0.35, 0, 0.06]; lll = [0.45, 0, 0]; lur = [0.25, 0, -0.06]; llr = [0.3, 0, 0]; hipsY = 0.87;
    }
    if (st.combat) {
      var H = this.held;
      if (H === 'arc') { aul = [-1.45, 0, 0.05]; all = [-0.05, 0, 0]; aur = [-1.2, 0, -0.35]; alr = [-1.6, 0, 0]; ty = -0.35; }
      else if (H === 'lance') { aur = [-0.5, 0, -0.15]; alr = [-1.0, 0, 0]; aul = [-0.9, 0.3, 0.1]; all = [-0.8, 0, 0]; ty = 0.3; }
      else if (H === 'marteau' || H === 'massue') { aur = [-0.9, -0.3, 0]; alr = [-1.1, 0, 0]; aul = [-0.9, 0.45, 0]; all = [-1.1, 0, 0]; }
      else if (H === 'epee' || H === 'cristal' || H === 'dague') { aur = [-0.55, 0, -0.2]; alr = [-1.2, 0, 0]; aul = [-0.5, 0, 0.3]; all = [-1.3, 0, 0]; ty = 0.15; }
      else { aul = [-0.95, 0, 0.18]; aur = [-0.95, 0, -0.18]; all = [-1.75, 0, 0]; alr = [-1.75, 0, 0]; }
    }
    if (st.carry) { aul = [-2.5, 0, 0.25]; aur = [-2.5, 0, -0.25]; all = [-0.6, 0, 0]; alr = [-0.6, 0, 0]; }
    if (st.cheer) { aul = [-2.8, 0, 0.4 + s * 0.2]; aur = [-2.8, 0, -0.4 - s * 0.2]; }
    var snap = k;
    if (this.atk) {
      var A = this.atk; A.t += dt; var u = Math.min(1, A.t / A.dur), wind = Math.min(1, u / 0.45), hit = VS.clamp((u - 0.45) / 0.2, 0, 1);
      var L = function (a, b) { return u < 0.45 ? VS.lerp(a, b, wind) : b; };
      snap = getting ? 1 : Math.min(1, dt * 30);
      var st2 = A.style;
      if (st2 === 'slash') { aur = [u < 0.45 ? -2.7 * wind : VS.lerp(-2.7, -0.35, hit), 0, u < 0.45 ? -0.5 * wind : VS.lerp(-0.5, 0.5, hit)]; alr = [-0.4, 0, 0]; ty = u < 0.45 ? -0.55 * wind : VS.lerp(-0.55, 0.6, hit); lul = [-0.5 * hit, 0, 0]; lll = [0.4 * hit, 0, 0]; }
      else if (st2 === 'thrust') { aur = [u < 0.45 ? L(-0.4, 0.4) : VS.lerp(0.4, -1.5, hit), 0, -0.1]; alr = [u < 0.45 ? -1.5 : VS.lerp(-1.5, 0, hit), 0, 0]; aul = [-1.2, 0.35, 0]; ty = u < 0.45 ? 0.55 * wind : VS.lerp(0.55, -0.2, hit); tx = 0.25 * hit; lul = [-0.8 * hit, 0, 0]; lll = [0.7 * hit, 0, 0]; }
      else if (st2 === 'slam') { var a1 = u < 0.45 ? -3.0 * wind : VS.lerp(-3.0, -0.5, hit); aur = [a1, -0.25, 0]; aul = [a1, 0.25, 0]; alr = [-0.3, 0, 0]; all = [-0.3, 0, 0]; tx = u < 0.45 ? -0.3 * wind : VS.lerp(-0.3, 0.65, hit); hipsY = 0.92 - 0.2 * hit; lul = [-0.6 * hit, 0, 0.1]; lll = [0.9 * hit, 0, 0]; lur = [-0.6 * hit, 0, -0.1]; llr = [0.9 * hit, 0, 0]; }
      else if (st2 === 'jab' || st2 === 'cross' || st2 === 'claw') {
        var right = st2 !== 'jab', arm = [u < 0.45 ? L(-0.9, -0.5) : VS.lerp(-0.5, -1.6, hit), 0, st2 === 'claw' ? (u < 0.45 ? -1.1 * wind : VS.lerp(-1.1, 0.7, hit)) : 0], fore = [u < 0.45 ? -1.9 : VS.lerp(-1.9, -0.05, hit), 0, 0];
        if (right) { aur = arm; alr = fore; ty = u < 0.45 ? -0.4 * wind : VS.lerp(-0.4, 0.55, hit); } else { aul = arm; all = fore; ty = u < 0.45 ? 0.3 * wind : VS.lerp(0.3, -0.45, hit); }
        tx = 0.12;
      }
      else if (st2 === 'shoot') { aul = [-1.55, 0, 0]; all = [0, 0, 0]; aur = [-1.45, 0, u < 0.6 ? -0.2 - wind * 0.3 : -0.9]; alr = [u < 0.6 ? -1.3 - wind * 0.9 : -0.6, 0, 0]; ty = -0.5; }
      else if (st2 === 'cast') { var c1 = u < 0.45 ? -2.6 * wind : VS.lerp(-2.6, -1.4, hit); aur = [c1, 0, -0.1]; alr = [-0.2, 0, 0]; aul = [-1.0, 0, 0.3]; all = [-0.8, 0, 0]; ty = u < 0.45 ? -0.35 * wind : 0.35 * hit; }
      else if (st2 === 'work') { var w1 = u < 0.45 ? -2.4 * wind : VS.lerp(-2.4, -0.5, hit); aur = [w1, -0.15, 0]; aul = [w1 * 0.85, 0.35, 0]; alr = [-0.5, 0, 0]; all = [-0.7, 0, 0]; tx = u < 0.45 ? -0.1 : 0.4 * hit; }
      if (u >= 1) this.atk = null;
    }
    j.hips.position.y += (hipsY - j.hips.position.y) * k;
    rx(j.hips, 0, 0, 0, k); rx(j.torso, tx, ty, 0, snap); rx(j.head, hx, -ty * 0.7, 0, k);
    rx(j.armUL, aul[0], aul[1], aul[2], snap); rx(j.armUR, aur[0], aur[1], aur[2], snap); rx(j.armLL, all[0], all[1], all[2], snap); rx(j.armLR, alr[0], alr[1], alr[2], snap);
    rx(j.legUL, lul[0], lul[1], lul[2], k); rx(j.legUR, lur[0], lur[1], lur[2], k); rx(j.legLL, lll[0], 0, 0, k); rx(j.legLR, llr[0], 0, 0, k);
    if (this.blend > 0) { // se relève : on revient des positions du ragdoll vers la pose animée
      this.blend = Math.max(0, this.blend - dt * 1.6);
      var w = this.blend * this.blend * (3 - 2 * this.blend);
      this.parts.forEach(function (p) { if (!p.from) return; p.g.position.lerp(p.from.pos, w); p.g.quaternion.slerp(p.from.q, w); });
    }
  };

  // ---------- chute : ragdoll ----------
  var tv = new T.Vector3(), tq = new T.Quaternion(), ts = new T.Vector3();
  var JOINTS = [['hips', 'torso'], ['torso', 'head'], ['torso', 'armUL'], ['armUL', 'armLL'], ['torso', 'armUR'], ['armUR', 'armLR'], ['hips', 'legUL'], ['legUL', 'legLL'], ['hips', 'legUR'], ['legUR', 'legLR']];
  Humanoid.prototype.ragdoll = function (vx, vy, vz) {
    if (this.doll) { this.shove(vx, vy, vz); return true; }
    if (activeDolls >= MAX_DOLLS || VS.silent) return false;
    activeDolls++;
    var sc = this.scale, map = {}, bodies = [], cons = [], self = this;
    this.root.updateMatrixWorld(true);
    this.parts.forEach(function (p) { VS.scene.attach(p.g); });
    this.parts.forEach(function (p) {
      var b = new C.Body({ mass: p.mass, linearDamping: 0.12, angularDamping: 0.65 });
      b.addShape(new C.Box(new C.Vec3(p.half[0] * sc, p.half[1] * sc, p.half[2] * sc)));
      tv.copy(p.c).multiplyScalar(sc).applyQuaternion(p.g.quaternion).add(p.g.position);
      b.position.set(tv.x, Math.max(tv.y, p.half[2] * sc), tv.z); b.quaternion.set(p.g.quaternion.x, p.g.quaternion.y, p.g.quaternion.z, p.g.quaternion.w);
      b.collisionFilterGroup = 2; b.collisionFilterMask = 1;
      var k = p.name === 'torso' || p.name === 'head' ? 1.15 : 0.8;
      b.velocity.set(vx * k + VS.rand(-0.6, 0.6), vy * k, vz * k + VS.rand(-0.6, 0.6));
      b.angularVelocity.set(VS.rand(-3, 3), VS.rand(-2, 2), VS.rand(-3, 3));
      VS.world.addBody(b); bodies.push(b); map[p.name] = { b: b, p: p };
    });
    JOINTS.forEach(function (j) {
      var A = map[j[0]], B = map[j[1]];
      var pw = new C.Vec3(B.p.g.position.x, B.p.g.position.y, B.p.g.position.z), pa = new C.Vec3(), pb = new C.Vec3();
      A.b.pointToLocalFrame(pw, pa); B.b.pointToLocalFrame(pw, pb);
      var con = new C.PointToPointConstraint(A.b, pa, B.b, pb, 1e5); con.collideConnected = false; VS.world.addConstraint(con); cons.push(con);
    });
    this.doll = { bodies: bodies, cons: cons, t: 0 }; this.atk = null;
    this.syncDoll();
    return true;
  };
  Humanoid.prototype.shove = function (vx, vy, vz) { if (!this.doll) return; this.doll.bodies.forEach(function (b) { b.wakeUp(); b.velocity.x += vx * 0.5; b.velocity.y += vy * 0.4; b.velocity.z += vz * 0.5; }); };
  Humanoid.prototype.syncDoll = function () {
    var d = this.doll, sc = this.scale;
    this.parts.forEach(function (p, i) {
      var b = d.bodies[i];
      p.g.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      tv.copy(p.c).multiplyScalar(sc).applyQuaternion(p.g.quaternion);
      p.g.position.set(b.position.x - tv.x, b.position.y - tv.y, b.position.z - tv.z);
    });
  };
  Humanoid.prototype.dollPos = function () { var b = this.doll.bodies[0]; return b.position; };
  Humanoid.prototype.dollSpeed = function () { var v = this.doll.bodies[1].velocity; return Math.hypot(v.x, v.y, v.z); };
  Humanoid.prototype.removeDoll = function () {
    if (!this.doll) return; this.doll.cons.forEach(function (c) { VS.world.removeConstraint(c); }); this.doll.bodies.forEach(function (b) { VS.world.removeBody(b); }); this.doll = null; activeDolls--;
  };
  // relève le personnage à l'endroit où il est tombé ; renvoie la position au sol
  Humanoid.prototype.standUp = function (yaw) {
    if (!this.doll) return null;
    var pos = this.dollPos(), x = pos.x, z = pos.z, root = this.root;
    this.removeDoll();
    root.position.set(x, 0, z); root.rotation.set(0, yaw, 0); root.updateMatrixWorld(true);
    this.parts.forEach(function (p) {
      var parent = p.g.userData.parent; parent.updateMatrixWorld(true); parent.attach(p.g);
      p.from = { pos: p.g.position.clone(), q: p.g.quaternion.clone() };
    });
    this.parts.forEach(function (p) { p.g.position.copy(p.g.userData.rest); p.g.quaternion.identity(); p.g.scale.set(1, 1, 1); });
    this.blend = 1;
    return { x: x, z: z };
  };
  Humanoid.prototype.setScale = function (s) { this.scale = s; this.root.scale.setScalar(s); };
  Humanoid.prototype.dispose = function () {
    var self = this;
    if (this.doll) { this.parts.forEach(function (p) { VS.scene.remove(p.g); }); this.removeDoll(); }
    VS.scene.remove(this.root);
  };

  // ---------- quadrupèdes (loup, léopard, ours, gibier) ----------
  function Beast(o) {
    this.root = new T.Group(); this.body = new T.Group(); this.root.add(this.body); VS.scene.add(this.root); this.phase = Math.random() * 6; this.legs = []; this.atk = null; this.fall = null; this.scale = 1;
    var c = o.c, dk = VS.shade(c, 0.65), b = this.body;
    VS.box(b, 0.5, 0.48, 0.95, c, 0, 0.7, 0); VS.box(b, 0.54, 0.54, 0.4, c, 0, 0.74, 0.32);
    var head = this.head = new T.Group(); head.position.set(0, 0.92, 0.62); b.add(head);
    VS.box(head, 0.38, 0.34, 0.34, c, 0, 0, 0.04); VS.box(head, 0.2, 0.16, 0.26, dk, 0, -0.07, 0.3); VS.box(head, 0.09, 0.07, 0.05, 0x14100e, 0, -0.02, 0.44);
    [-0.13, 0.13].forEach(function (x) { VS.box(head, 0.1, o.ears || 0.18, 0.06, dk, x, 0.24, -0.02); if (o.eye) VS.box(head, 0.06, 0.045, 0.02, VS.glowMat(o.eye), x * 0.75, 0.04, 0.22); });
    if (o.tusk) [-0.09, 0.09].forEach(function (x) { VS.box(head, 0.04, 0.12, 0.04, 0xe9e2cf, x, -0.13, 0.4); });
    var tail = this.tail = new T.Group(); tail.position.set(0, 0.85, -0.48); b.add(tail); VS.box(tail, 0.11, 0.11, o.tail || 0.6, dk, 0, 0, -(o.tail || 0.6) / 2);
    var self = this;
    [[-0.19, 0.34], [0.19, 0.34], [-0.19, -0.36], [0.19, -0.36]].forEach(function (q) { var l = new T.Group(); l.position.set(q[0], 0.55, q[1]); b.add(l); VS.box(l, 0.14, 0.55, 0.16, c, 0, -0.27, 0); VS.box(l, 0.16, 0.08, 0.22, dk, 0, -0.52, 0.04); self.legs.push(l); });
    if (o.spots) for (var i = 0; i < 16; i++) VS.box(b, 0.07, 0.07, 0.07, 0x3a2a18, (i % 2 ? 1 : -1) * 0.25, VS.rand(0.58, 0.9), VS.rand(-0.42, 0.42));
    if (o.mane) VS.box(b, 0.3, 0.14, 0.8, dk, 0, 0.99, 0.05);
  }
  Beast.prototype.attack = function () { this.atk = { t: 0, dur: 0.5 }; };
  Beast.prototype.animate = function (dt, st) {
    if (this.fall) { var bd = this.fall.b; this.root.quaternion.set(bd.quaternion.x, bd.quaternion.y, bd.quaternion.z, bd.quaternion.w); tv.set(0, 0.65 * this.scale, 0).applyQuaternion(this.root.quaternion); this.root.position.set(bd.position.x - tv.x, bd.position.y - tv.y, bd.position.z - tv.z); return; }
    var sp = st.speed || 0; this.phase += dt * (sp > 0.1 ? 4 + sp * 1.6 : 1.5);
    var s = Math.sin(this.phase), moving = sp > 0.1, amp = moving ? 0.35 + Math.min(0.55, sp / 9) : 0;
    this.legs[0].rotation.x = s * amp; this.legs[1].rotation.x = Math.sin(this.phase + 0.8) * amp; this.legs[2].rotation.x = -Math.sin(this.phase + 0.4) * amp; this.legs[3].rotation.x = -Math.sin(this.phase + 1.2) * amp;
    this.body.position.y = moving ? Math.abs(Math.cos(this.phase)) * 0.09 : 0; this.body.rotation.x = moving ? Math.sin(this.phase * 2) * 0.05 : 0;
    this.tail.rotation.x = 0.35 + s * 0.15; this.tail.rotation.y = Math.sin(this.phase * 0.7) * 0.3; this.head.rotation.x = 0; this.body.position.z = 0;
    if (this.atk) { this.atk.t += dt; var u = this.atk.t / this.atk.dur; this.head.rotation.x = u < 0.45 ? -0.5 * u / 0.45 : 0.5; this.body.position.z = u > 0.45 ? Math.sin((u - 0.45) / 0.55 * Math.PI) * 0.45 : 0; if (u >= 1) this.atk = null; }
  };
  Beast.prototype.ragdoll = function (vx, vy, vz) {
    if (this.fall) { this.fall.b.wakeUp(); this.fall.b.velocity.x += vx * 0.5; this.fall.b.velocity.z += vz * 0.5; return true; }
    if (activeDolls >= MAX_DOLLS || VS.silent) return false; activeDolls++;
    var s = this.scale, b = new C.Body({ mass: 10, linearDamping: 0.15, angularDamping: 0.4 });
    b.addShape(new C.Box(new C.Vec3(0.3 * s, 0.35 * s, 0.65 * s))); b.position.set(this.root.position.x, this.root.position.y + 0.65 * s, this.root.position.z);
    b.quaternion.setFromEuler(0, this.root.rotation.y, 0); b.velocity.set(vx, vy, vz); b.angularVelocity.set(VS.rand(-5, 5), VS.rand(-3, 3), VS.rand(-6, 6)); b.collisionFilterGroup = 2; b.collisionFilterMask = 1;
    VS.world.addBody(b); this.fall = { b: b }; return true;
  };
  Beast.prototype.dollPos = function () { return this.fall.b.position; };
  Beast.prototype.dollSpeed = function () { return this.fall.b.velocity.length(); };
  Beast.prototype.removeDoll = function () { if (this.fall) { VS.world.removeBody(this.fall.b); this.fall = null; activeDolls--; } };
  Beast.prototype.standUp = function (yaw) { if (!this.fall) return null; var p = this.fall.b.position, x = p.x, z = p.z; this.removeDoll(); this.root.position.set(x, 0, z); this.root.rotation.set(0, yaw, 0); this.root.quaternion.setFromEuler(this.root.rotation); return { x: x, z: z }; };
  Beast.prototype.setScale = Humanoid.prototype.setScale;
  Beast.prototype.dispose = function () { this.removeDoll(); VS.scene.remove(this.root); };
  Beast.prototype.hold = function () {};

  // ---------- chauve-souris géante : grandes ailes membraneuses rouges, corps noir, yeux ambrés ----------
  function Bat() {
    this.root = new T.Group(); this.body = new T.Group(); this.root.add(this.body); VS.scene.add(this.root); this.phase = Math.random() * 6; this.atk = null; this.fall = null; this.scale = 1;
    var fur = 0x1d1512, b = this.body;
    VS.box(b, 0.55, 0.85, 0.45, fur, 0, 0, 0); VS.box(b, 0.62, 0.35, 0.5, 0x2a1d17, 0, 0.27, 0.02);
    var head = new T.Group(); head.position.set(0, 0.66, 0.1); b.add(head);
    VS.box(head, 0.4, 0.36, 0.36, fur, 0, 0, 0); VS.box(head, 0.2, 0.15, 0.16, 0x3a241c, 0, -0.08, 0.23);
    [-1, 1].forEach(function (s) {
      var ear = new T.Mesh(new T.ConeGeometry(0.13, 0.48, 4), VS.mat(fur)); ear.position.set(s * 0.17, 0.34, -0.02); ear.rotation.z = -s * 0.28; head.add(ear);
      VS.box(head, 0.08, 0.05, 0.03, VS.glowMat(0xffb92e), s * 0.1, 0.05, 0.19);
      VS.box(head, 0.035, 0.1, 0.035, 0xe9e2cf, s * 0.06, -0.19, 0.29);
      VS.box(b, 0.1, 0.45, 0.1, fur, s * 0.16, -0.6, 0); VS.box(b, 0.16, 0.06, 0.2, 0x0e0a08, s * 0.16, -0.85, 0.06);
    });
    this.wings = [-1, 1].map(function (s) {
      var w = new T.Group(); w.position.set(s * 0.25, 0.3, -0.05); b.add(w);
      var tip = new T.Group(); tip.position.set(s * 1.25, 0.35, 0);
      function membrane(parent, pts, color) {
        var v = []; for (var i = 1; i < pts.length - 1; i++) [pts[0], pts[i], pts[i + 1]].forEach(function (p) { v.push(p[0] * s, p[1], 0); });
        var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
        var m = new T.Mesh(g, new T.MeshLambertMaterial({ color: color, emissive: 0x2a0804, side: T.DoubleSide, transparent: true, opacity: 0.94 })); m.castShadow = true; parent.add(m);
      }
      function bone(parent, x1, y1, x2, y2, th) { var dx = (x2 - x1) * s, dy = y2 - y1; var m = VS.box(parent, Math.hypot(dx, dy), th, th, 0x140c0a, (x1 + x2) / 2 * s, (y1 + y2) / 2, 0.02); m.rotation.z = Math.atan2(dy, dx); }
      membrane(w, [[0, 0], [1.25, 0.35], [1.2, -0.55], [0.85, -0.35], [0.55, -0.85], [0.3, -0.55], [0, -0.7]], 0x8d2a18);
      w.add(tip);
      membrane(tip, [[0, 0], [1.5, 0.1], [1.05, -0.3], [1.0, -0.95], [0.6, -0.6], [0.2, -1.15], [-0.05, -0.9]], 0x7c2314);
      bone(w, 0, 0, 1.25, 0.35, 0.11); bone(tip, 0, 0, 1.5, 0.1, 0.07); bone(tip, 0, 0, 1.0, -0.95, 0.045); bone(tip, 0, 0, 0.2, -1.15, 0.045);
      VS.box(tip, 0.07, 0.2, 0.07, 0x0e0a08, 0, 0.12, 0.02);
      return { w: w, tip: tip, s: s };
    });
  }
  Bat.prototype.attack = function () { this.atk = { t: 0, dur: 0.7 }; };
  Bat.prototype.animate = function (dt, st) {
    if (this.fall) { var bd = this.fall.b; this.root.position.set(bd.position.x, bd.position.y, bd.position.z); this.root.quaternion.set(bd.quaternion.x, bd.quaternion.y, bd.quaternion.z, bd.quaternion.w); this.wings.forEach(function (w) { w.w.rotation.z = w.s * -0.3; w.tip.rotation.z = w.s * -0.9; }); return; }
    this.phase += dt * (this.atk ? 11 : 6.5);
    var f = Math.sin(this.phase), f2 = Math.sin(this.phase - 0.9);
    this.wings.forEach(function (w) { w.w.rotation.z = w.s * f * 0.6; w.tip.rotation.z = w.s * f2 * 0.55; w.w.rotation.y = w.s * -0.15; });
    this.body.position.y = -f * 0.16; this.body.rotation.x = 0.35 + Math.min(0.5, (st.speed || 0) * 0.06) + (this.atk ? 0.4 * Math.sin(this.atk.t / this.atk.dur * Math.PI) : 0);
    if (this.atk) { this.atk.t += dt; if (this.atk.t >= this.atk.dur) this.atk = null; }
  };
  Bat.prototype.ragdoll = function (vx, vy, vz) {
    if (this.fall) return true; if (VS.silent) return false; activeDolls++;
    var b = new C.Body({ mass: 8, linearDamping: 0.3, angularDamping: 0.5 }); b.addShape(new C.Box(new C.Vec3(0.4 * this.scale, 0.3 * this.scale, 0.6 * this.scale)));
    b.position.set(this.root.position.x, this.root.position.y, this.root.position.z); b.quaternion.setFromEuler(0, this.root.rotation.y, 0); b.velocity.set(vx * 0.6, vy, vz * 0.6); b.angularVelocity.set(VS.rand(-4, 4), VS.rand(-2, 2), VS.rand(-4, 4)); b.collisionFilterGroup = 2; b.collisionFilterMask = 1;
    VS.world.addBody(b); this.fall = { b: b }; return true;
  };
  Bat.prototype.dollPos = Beast.prototype.dollPos; Bat.prototype.dollSpeed = Beast.prototype.dollSpeed; Bat.prototype.removeDoll = Beast.prototype.removeDoll;
  Bat.prototype.standUp = Beast.prototype.standUp; Bat.prototype.setScale = Humanoid.prototype.setScale; Bat.prototype.dispose = Beast.prototype.dispose; Bat.prototype.hold = function () {};

  VS.Humanoid = Humanoid; VS.Beast = Beast; VS.Bat = Bat;
})();

// ---------- barres de vie et réactions aux coups ----------
(function () {
  'use strict';
  var VS = window.VS, T = THREE;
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

  var white = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0xb04a32 });
  var flashing = [];
  function flash(rig) {
    var list = rig.parts ? rig.parts.map(function (p) { return p.g; }) : [rig.root];
    list.forEach(function (g) { g.traverse(function (o) { if (o.isMesh && !o.userData.mat && !o.material.isMeshBasicMaterial) { o.userData.mat = o.material; o.material = white; flashing.push({ o: o, t: 0.11 }); } }); });
  }
  VS.stepFlash = function (dt) {
    for (var i = flashing.length - 1; i >= 0; i--) { var f = flashing[i]; f.t -= dt; if (f.t <= 0) { if (f.o.userData.mat) { f.o.material = f.o.userData.mat; delete f.o.userData.mat; } flashing.splice(i, 1); } }
  };

  // dx,dz = direction du coup dans le monde ; power de 0.3 (piqûre) à 1.5 (massue)
  function react(dx, dz, power) {
    if (VS.silent) return;
    flash(this);
    var yaw = this.root.rotation.y, fwd = dx * Math.sin(yaw) + dz * Math.cos(yaw), side = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    this.recoil = { t: 0.28, x: fwd * 0.3 * power, z: -side * 0.3 * power };
    if (this.j) {
      this.j.torso.rotation.x += fwd * 0.55 * power; this.j.torso.rotation.z -= side * 0.45 * power;
      this.j.head.rotation.x += fwd * 0.8 * power; this.j.head.rotation.z -= side * 0.6 * power;
      this.j.armUL.rotation.z += 0.7 * power; this.j.armUR.rotation.z -= 0.7 * power;
    }
    if (this.atk && power > 0.8) this.atk = null; // un gros coup interrompt l'attaque
  }
  [VS.Humanoid, VS.Beast, VS.Bat].forEach(function (K) {
    K.prototype.react = react;
    var animate = K.prototype.animate;
    K.prototype.animate = function (dt, st) {
      animate.call(this, dt, st);
      if (this.doll || this.fall) return;
      var r = this.recoil, u = 0;
      if (r) { r.t -= dt; if (r.t <= 0) this.recoil = null; else u = Math.sin(r.t / 0.28 * Math.PI); }
      this.root.rotation.order = 'YXZ'; this.root.rotation.x = r ? r.x * u : 0; this.root.rotation.z = r ? r.z * u : 0;
    };
  });
})();
