// Hell bat transformation model: big head, long articulated arms (shoulder, elbow, wrist, clawed thumb,
// four two-segment fingers), membranes stretched between the bones and rebuilt every frame, small clawed hind legs.
// BatModel.create(THREE) -> { root, update(dt, t, flapK) }
(function () {
  function create(T) {
    var fur = new T.MeshStandardMaterial({ color: 0x2a1e1e, roughness: 1, metalness: 0 });
    var fur2 = new T.MeshStandardMaterial({ color: 0x3a2826, roughness: 1, metalness: 0 });
    var bone = new T.MeshStandardMaterial({ color: 0x1c1416, roughness: 0.8 });
    var jointM = new T.MeshStandardMaterial({ color: 0x241a1a, roughness: 0.9 });
    var claw = new T.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.4 });
    var memM = new T.MeshStandardMaterial({ color: 0x8a1a12, emissive: 0x2a0402, roughness: 0.75, side: T.DoubleSide, transparent: true, opacity: 0.93 });
    var eyeM = new T.MeshBasicMaterial({ color: 0xff2a10 });
    var mouthM = new T.MeshStandardMaterial({ color: 0x4a0a0a, roughness: 1 });
    var root = new T.Group(), body = new T.Group(); root.add(body);
    function box(p, s, pos, m, rot) { var o = new T.Mesh(new T.BoxGeometry(s[0], s[1], s[2]), m); o.position.set(pos[0], pos[1], pos[2]); if (rot) o.rotation.set(rot[0], rot[1], rot[2]); o.castShadow = true; p.add(o); return o; }
    function sph(p, r, pos, m) { var o = new T.Mesh(new T.SphereGeometry(r, 10, 8), m); o.position.set(pos[0], pos[1], pos[2]); o.castShadow = true; p.add(o); return o; }
    function cone(p, r, h, pos, rot, m) { var o = new T.Mesh(new T.ConeGeometry(r, h, 6), m); o.position.set(pos[0], pos[1], pos[2]); o.rotation.set(rot[0], rot[1], rot[2]); p.add(o); return o; }
    function piv(p, pos) { var g = new T.Group(); g.position.set(pos[0], pos[1], pos[2]); p.add(g); return g; }
    // a bone along local +x (s = side) from the pivot, with a joint ball at the start
    function seg(p, s, len, r0, r1) { var c = new T.Mesh(new T.CylinderGeometry(r1, r0, len, 6), bone); c.rotation.z = -s * Math.PI / 2; c.position.x = s * len / 2; c.castShadow = true; p.add(c); sph(p, r0 * 1.35, [0, 0, 0], jointM); var end = piv(p, [s * len, 0, 0]); return end; }

    // ---- torso: chest, belly, fur tufts ----
    box(body, [0.62, 0.62, 0.5], [0, 0.18, 0], fur);
    box(body, [0.5, 0.42, 0.42], [0, -0.28, -0.02], fur);
    box(body, [0.66, 0.2, 0.54], [0, 0.42, 0.0], fur2);
    for (var i = 0; i < 5; i++) box(body, [0.12, 0.14, 0.1], [-0.2 + i * 0.1, 0.0 + (i % 2) * 0.08, 0.27], fur2, [0.3, 0, (i - 2) * 0.2]);
    // ---- big head ----
    var neck = piv(body, [0, 0.55, 0.05]), head = piv(neck, [0, 0.32, 0.04]);
    box(head, [0.66, 0.56, 0.58], [0, 0, 0], fur);
    box(head, [0.7, 0.16, 0.6], [0, 0.26, -0.02], fur2);
    box(head, [0.38, 0.26, 0.3], [0, -0.1, 0.38], fur2);
    box(head, [0.14, 0.12, 0.06], [0, 0.02, 0.55], mouthM);
    cone(head, 0.07, 0.16, [0, 0.11, 0.55], [0, 0, 0], fur);
    var jaw = piv(head, [0, -0.2, 0.3]); box(jaw, [0.32, 0.08, 0.26], [0, -0.04, 0.08], fur2); box(jaw, [0.24, 0.04, 0.2], [0, 0.0, 0.09], mouthM);
    [-1, 1].forEach(function (s) {
      cone(head, 0.04, 0.16, [s * 0.1, -0.24, 0.48], [Math.PI, 0, 0], claw);
      cone(jaw, 0.025, 0.1, [s * 0.08, 0.06, 0.18], [0, 0, 0], claw);
      sph(head, 0.075, [s * 0.16, 0.08, 0.3], eyeM);
      var ear = piv(head, [s * 0.22, 0.28, -0.04]); ear.rotation.z = -s * 0.28;
      cone(ear, 0.16, 0.62, [0, 0.3, 0], [0, 0, 0], fur); cone(ear, 0.1, 0.48, [0, 0.27, 0.06], [0.08, 0, 0], mouthM);
    });
    // ---- wings ----
    var wings = [-1, 1].map(function (s) {
      var sh = piv(body, [s * 0.32, 0.3, 0.02]);
      var el = seg(sh, s, 0.95, 0.07, 0.055);
      var wr = seg(el, s, 1.35, 0.06, 0.045);
      sph(wr, 0.085, [0, 0, 0], jointM);
      var th = piv(wr, [0, 0.03, 0.05]); th.rotation.set(0, -s * 0.5, s * 0.6); var thE = seg(th, s, 0.22, 0.035, 0.025); cone(thE, 0.04, 0.16, [s * 0.05, 0.02, 0], [0, 0, -s * 1.9], claw);
      var fingers = [[1.55, 0.95], [1.45, 1.15], [1.25, 0.95], [1.05, 0.75]].map(function (L, f) {
        var a = piv(wr, [0, 0, 0]), m = seg(a, s, L[0], 0.04, 0.03), b = piv(m, [0, 0, 0]), tip = seg(b, s, L[1], 0.03, 0.015);
        return { a: a, b: b, mid: m, tip: tip };
      });
      return { s: s, sh: sh, el: el, wr: wr, fingers: fingers, mem: null };
    });
    // ---- small hind legs, clawed feet, tail membrane ----
    var legs = [-1, 1].map(function (s) {
      var hp = piv(body, [s * 0.2, -0.46, -0.08]); sph(hp, 0.08, [0, 0, 0], jointM);
      box(hp, [0.1, 0.3, 0.1], [0, -0.15, 0], fur); var kn = piv(hp, [0, -0.3, 0]); sph(kn, 0.06, [0, 0, 0], jointM);
      box(kn, [0.07, 0.26, 0.07], [0, -0.13, 0], bone); var ft = piv(kn, [0, -0.27, 0]); box(ft, [0.14, 0.05, 0.16], [0, 0, 0.04], bone);
      for (var c = 0; c < 4; c++) cone(ft, 0.02, 0.12, [-0.05 + c * 0.033, -0.03, 0.14], [Math.PI / 2 + 0.6, 0, 0], claw);
      return { hp: hp, kn: kn, ft: ft };
    });
    // membranes (one buffer per wing + tail), filled every frame from the joints
    function memMesh(n) { var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 9), 3)); var m = new T.Mesh(g, memM); m.frustumCulled = false; root.add(m); return m; }
    wings.forEach(function (w) { w.mem = memMesh(16); });
    var tailMem = memMesh(2);

    var V = [], tmp = new T.Vector3(); for (var q = 0; q < 16; q++) V.push(new T.Vector3());
    function lp(o, out) { o.getWorldPosition(out); return root.worldToLocal(out); }
    function tri(arr, k, a, b, c) { arr[k] = a.x; arr[k + 1] = a.y; arr[k + 2] = a.z; arr[k + 3] = b.x; arr[k + 4] = b.y; arr[k + 5] = b.z; arr[k + 6] = c.x; arr[k + 7] = c.y; arr[k + 8] = c.z; return k + 9; }
    function scallop(a, b, w, out) { return out.copy(a).add(b).multiplyScalar(0.5).lerp(w, 0.22); }

    var me = { root: root, head: head, jaw: jaw };
    me.update = function (dt, t, flap) {
      flap = flap == null ? 1 : flap;
      var ph = t * (6 + 4 * flap), down = Math.sin(ph), open = 0.55 + 0.45 * Math.max(0, Math.sin(ph + 0.6)); // fold on the upstroke, spread on the downstroke
      wings.forEach(function (w) {
        var s = w.s;
        w.sh.rotation.set(0, s * (0.15 + 0.25 * (1 - open)), s * (0.25 + 0.75 * down));
        w.el.rotation.set(0, s * (0.35 + 1.1 * (1 - open)), -s * 0.15 * down);
        w.wr.rotation.set(0, -s * (0.25 + 1.0 * (1 - open)), -s * 0.1 * down);
        w.fingers.forEach(function (F, f) { var spread = [-0.08, 0.32, 0.72, 1.12][f]; F.a.rotation.set(0, s * spread * (0.35 + 0.65 * open), -s * 0.06 * f); F.b.rotation.set(0, s * 0.1 * f * open, -s * (0.1 + 0.25 * (1 - open))); });
        // membrane outline: shoulder, elbow, wrist, finger tips, scallops, flank
        root.updateMatrixWorld(true);
        var SH = lp(w.sh, V[0]), EL = lp(w.el, V[1]), WR = lp(w.wr, V[2]), T2 = lp(w.fingers[0].tip, V[3]), T3 = lp(w.fingers[1].tip, V[4]), T4 = lp(w.fingers[2].tip, V[5]), T5 = lp(w.fingers[3].tip, V[6]);
        var K2 = lp(w.fingers[0].mid, V[7]), FL = V[8].set(s * 0.22, -0.5, -0.1), FL2 = V[9].set(s * 0.3, 0.05, -0.05);
        var a = w.mem.geometry.attributes.position.array, k = 0;
        var s23 = scallop(T2, T3, WR, V[10]), s34 = scallop(T3, T4, WR, V[11]), s45 = scallop(T4, T5, WR, V[12]), s5F = scallop(T5, FL, EL, V[13]);
        k = tri(a, k, WR, K2, T2); k = tri(a, k, WR, T2, s23); k = tri(a, k, WR, s23, T3); k = tri(a, k, WR, T3, s34); k = tri(a, k, WR, s34, T4);
        k = tri(a, k, WR, T4, s45); k = tri(a, k, WR, s45, T5); k = tri(a, k, WR, T5, s5F); k = tri(a, k, WR, s5F, EL); k = tri(a, k, EL, s5F, FL); k = tri(a, k, EL, FL, FL2); k = tri(a, k, EL, FL2, SH);
        k = tri(a, k, SH, EL, V[14].copy(SH).lerp(WR, 0.5).add(tmp.set(0, 0.06, 0.12))); k = tri(a, k, V[14], EL, WR);
        while (k < a.length) a[k++] = 0;
        w.mem.geometry.attributes.position.needsUpdate = true; w.mem.geometry.computeVertexNormals();
      });
      // body bob against the flap, head looks ahead, jaw snaps, little legs dangle
      body.position.y = -0.12 * down; body.rotation.x = 0.1 * down;
      head.rotation.x = -0.1 * down; jaw.rotation.x = 0.15 + 0.12 * Math.max(0, Math.sin(t * 3)) + (me.bite > 0 ? 0.5 : 0); if (me.bite > 0) me.bite -= dt;
      legs.forEach(function (L, i) { L.hp.rotation.set(0.9 + 0.15 * Math.sin(ph + i), 0, (i ? -1 : 1) * 0.15); L.kn.rotation.x = -1.3; L.ft.rotation.x = 0.6; });
      var ta = tailMem.geometry.attributes.position.array, f0 = lp(legs[0].ft, V[0]), f1 = lp(legs[1].ft, V[1]), b0 = V[2].set(0, -0.45, -0.15), c0 = V[3].set(0, -0.75, -0.35);
      var kk = tri(ta, 0, f0, b0, c0); tri(ta, kk, b0, f1, c0); tailMem.geometry.attributes.position.needsUpdate = true; tailMem.geometry.computeVertexNormals();
    };
    me.spit = function () { me.bite = 0.25; };
    return me;
  }
  window.BatModel = { create: create };
})();
