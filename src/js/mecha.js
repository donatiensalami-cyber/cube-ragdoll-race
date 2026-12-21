// Mecha: giant articulated walker given to the first racer to finish. Visual + animation only
// (no physics body); main.js drives it (movement on the sides of the course, missiles, ground punch).
(function () {
  var T = null;
  function M(c, o) { o = o || {}; return new T.MeshStandardMaterial({ color: c, metalness: o.m != null ? o.m : 0.45, roughness: o.r != null ? o.r : 0.5, emissive: o.e || 0, emissiveIntensity: o.ei || 1 }); }
  function box(p, s, pos, mat) { var m = new T.Mesh(new T.BoxGeometry(s[0], s[1], s[2]), mat); m.position.set(pos[0], pos[1], pos[2]); m.castShadow = true; p.add(m); return m; }
  function cyl(p, r0, r1, h, pos, mat, rot) { var m = new T.Mesh(new T.CylinderGeometry(r0, r1, h, 12), mat); m.position.set(pos[0], pos[1], pos[2]); if (rot) m.rotation.set(rot[0], rot[1], rot[2]); m.castShadow = true; p.add(m); return m; }
  function sph(p, r, pos, mat) { var m = new T.Mesh(new T.SphereGeometry(r, 14, 10), mat); m.position.set(pos[0], pos[1], pos[2]); m.castShadow = true; p.add(m); return m; }
  function piv(p, pos) { var g = new T.Group(); g.position.set(pos[0], pos[1], pos[2]); p.add(g); return g; }

  function create(THREE, color) {
    T = THREE;
    var steel = M(0x8a9098), dark = M(0x2e3238, { m: 0.6, r: 0.4 }), acc = M(color || 0xff7a1a, { m: 0.3, r: 0.45 }), glow = M(0x3ae8ff, { e: 0x3ae8ff, ei: 1.4 }), glass = M(0x1a2a3a, { m: 0.9, r: 0.1, e: 0x0a3a5a, ei: 0.6 });
    var root = new T.Group(), S = {};
    var hips = piv(root, [0, 7.2, 0]); S.hips = hips;
    box(hips, [3.6, 1.2, 2.2], [0, 0, 0], dark); box(hips, [2.4, 0.8, 1.6], [0, -0.7, 0], steel);
    // legs: hip -> thigh -> knee -> shin -> ankle -> foot, with pistons
    S.legs = [-1, 1].map(function (s) {
      var hp = piv(hips, [s * 1.6, -0.3, 0]); sph(hp, 0.75, [0, 0, 0], dark);
      box(hp, [1.1, 3.0, 1.2], [0, -1.6, 0], steel); box(hp, [1.25, 1.2, 1.35], [0, -1.0, 0], acc);
      var pist = cyl(hp, 0.16, 0.16, 2.4, [0, -1.5, 0.75], M(0xd0d4d8, { m: 0.9, r: 0.2 }));
      var kn = piv(hp, [0, -3.3, 0]); sph(kn, 0.6, [0, 0, 0], dark); box(kn, [0.7, 0.7, 0.5], [0, 0.1, 0.55], acc);
      box(kn, [0.95, 3.1, 1.0], [0, -1.65, 0], steel); cyl(kn, 0.15, 0.15, 2.2, [0, -1.5, -0.6], M(0xd0d4d8, { m: 0.9, r: 0.2 }));
      var an = piv(kn, [0, -3.35, 0]); sph(an, 0.45, [0, 0, 0], dark);
      var ft = box(an, [1.5, 0.55, 2.8], [0, -0.35, 0.35], dark); box(an, [1.2, 0.3, 0.8], [0, -0.1, 1.5], acc);
      return { hip: hp, knee: kn, ankle: an, pist: pist };
    });
    // torso
    var tor = piv(hips, [0, 0.6, 0]); S.torso = tor;
    cyl(tor, 0.9, 1.1, 1.2, [0, 0.5, 0], dark);
    box(tor, [5.2, 3.2, 3.0], [0, 2.6, 0], steel); box(tor, [5.4, 0.5, 3.2], [0, 1.1, 0], acc); box(tor, [3.0, 1.4, 0.4], [0, 2.6, 1.55], dark);
    for (var i = 0; i < 3; i++) box(tor, [0.5, 0.18, 0.1], [-0.9 + i * 0.9, 2.6, 1.78], glow);
    // cockpit head
    var head = piv(tor, [0, 4.3, 0.2]); S.head = head;
    box(head, [2.2, 1.4, 2.0], [0, 0.6, 0], steel); box(head, [1.8, 0.7, 0.2], [0, 0.7, 1.02], glass); box(head, [2.3, 0.25, 2.1], [0, 1.35, 0], acc);
    cyl(head, 0.05, 0.05, 1.6, [0.8, 2.0, -0.6], dark);
    // missile pods on the shoulders
    S.pods = [-1, 1].map(function (s) {
      var pd = piv(tor, [s * 2.2, 4.6, -0.4]); box(pd, [1.6, 1.2, 2.0], [0, 0, 0], acc);
      for (var a = 0; a < 2; a++) for (var b = 0; b < 3; b++) cyl(pd, 0.18, 0.18, 0.3, [-0.4 + a * 0.8, -0.3 + b * 0.3, 1.0], dark, [Math.PI / 2, 0, 0]);
      return pd;
    });
    // arms: shoulder -> upper -> elbow -> fore -> wrist -> fist
    S.arms = [-1, 1].map(function (s) {
      var sh = piv(tor, [s * 3.2, 3.4, 0]); sph(sh, 0.95, [0, 0, 0], dark); box(sh, [1.5, 1.2, 1.7], [s * 0.3, 0.35, 0], acc);
      box(sh, [1.0, 2.6, 1.0], [0, -1.6, 0], steel); cyl(sh, 0.14, 0.14, 2.0, [s * 0.55, -1.5, 0], M(0xd0d4d8, { m: 0.9, r: 0.2 }));
      var el = piv(sh, [0, -3.0, 0]); sph(el, 0.55, [0, 0, 0], dark);
      box(el, [1.1, 2.6, 1.1], [0, -1.4, 0], steel); box(el, [1.2, 0.5, 1.2], [0, -0.5, 0], acc);
      var wr = piv(el, [0, -2.8, 0]); var fist = box(wr, [1.6, 1.5, 1.6], [0, -0.7, 0], dark);
      for (var f = 0; f < 4; f++) box(wr, [0.32, 0.4, 0.5], [-0.54 + f * 0.36, -1.5, 0.45], steel);
      return { sh: sh, el: el, wr: wr, fist: fist };
    });
    var me = { root: root, S: S, ph: 0, spd: 0, punchT: -1, punchSide: 1, recoil: 0, steps: [] };
    me.update = function (dt, spd) { anim(me, dt, spd); };
    me.punch = function () { if (me.punchT >= 0) return false; me.punchT = 0; me.punchSide = -me.punchSide; return true; };
    me.fire = function () { me.recoil = 1; };
    me.fistWorld = function () { var a = S.arms[me.punchSide > 0 ? 1 : 0].wr, v = new T.Vector3(0, -1, 0); a.updateMatrixWorld(true); return a.localToWorld(v); };
    me.podWorld = function (i) { var v = new T.Vector3(0, 0, 1.2); S.pods[i & 1].updateMatrixWorld(true); return S.pods[i & 1].localToWorld(v); };
    return me;
  }
  // walk cycle + punch animation; returns foot-plant events in me.steps
  function anim(me, dt, spd) {
    var S = me.S; me.spd += (spd - me.spd) * Math.min(1, dt * 5);
    var k = Math.min(1, me.spd / 8), prev = me.ph; me.ph += dt * (0.6 + me.spd * 0.42);
    var p = me.ph;
    S.legs.forEach(function (L, i) {
      var q = p + i * Math.PI, sw = Math.sin(q), lift = Math.max(0, Math.cos(q));
      L.hip.rotation.x = -sw * 0.55 * k; L.knee.rotation.x = lift * 1.0 * k + 0.08; L.ankle.rotation.x = -L.hip.rotation.x - L.knee.rotation.x * 0.6;
      L.hip.rotation.z = (i ? -1 : 1) * 0.04;
      L.pist.scale.y = 1 - 0.25 * lift * k;
    });
    S.hips.position.y = 7.2 - 0.35 * k * Math.abs(Math.cos(p)) + 0.1 * k;
    S.hips.rotation.z = 0.05 * k * Math.sin(p);
    S.torso.rotation.y = 0.12 * k * Math.sin(p); S.torso.rotation.x = 0.06 * k;
    S.head.rotation.y = -0.6 * S.torso.rotation.y;
    // step events (each foot plant)
    me.steps.length = 0;
    if (k > 0.2) { var a0 = Math.floor(prev / Math.PI), a1 = Math.floor(p / Math.PI); if (a1 !== a0) me.steps.push(a1 & 1); }
    // arms: swing while walking, punch overrides one arm
    S.arms.forEach(function (A, i) {
      var s = i ? 1 : -1, sw = Math.sin(p + (i ? 0 : Math.PI));
      var rx = sw * 0.4 * k - 0.15, ez = 0, el = -0.35 - 0.2 * k;
      if (me.punchT >= 0 && (me.punchSide > 0) === (i === 1)) {
        var u = me.punchT;
        if (u < 0.45) { var e = u / 0.45; rx = -2.9 * e; el = -0.9 * e; } // wind up high
        else if (u < 0.6) { var e2 = (u - 0.45) / 0.15; rx = -2.9 + 3.6 * e2; el = -0.9 + 0.8 * e2; } // slam down in front
        else { var e3 = Math.min(1, (u - 0.6) / 0.6); rx = 0.7 * (1 - e3) - 0.15 * e3; el = -0.1 * (1 - e3) - 0.35 * e3; }
        ez = 0;
      }
      A.sh.rotation.x = rx; A.sh.rotation.z = s * 0.12 + ez; A.el.rotation.x = el;
    });
    if (me.punchT >= 0) { me.punchT += dt; if (me.punchT > 1.25) me.punchT = -1; S.torso.rotation.x += me.punchT > 0.45 && me.punchT < 0.9 ? 0.25 : 0; }
    me.recoil = Math.max(0, me.recoil - dt * 4);
    S.pods.forEach(function (pd) { pd.rotation.x = -0.25 - 0.2 * me.recoil; pd.position.z = -0.4 - 0.3 * me.recoil; });
  }
  window.Mecha = { create: create };
})();
