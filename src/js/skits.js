// Cube Ragdoll Race — Skits: 90s "bowling video" interludes between races. The players' own characters act
// out short absurd sketches (FK poses from finale.js) on a loud 90s TV-ad set, with multicolour Impact titles,
// an infomercial subtitle bar and a VHS overlay. Deterministic: every client plays the same skit with the same cast.
// API: Skits.play({renderer, a:{id,name,color,look}, b:{...}, index, onEnd}) ; Skits.update(dt) ; Skits.active() ; Skits.stop()
(function () {
  'use strict';
  var FP = null, S = null; // FinalePose, state
  var N_SKITS = 5;
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function canvasTex(w, h, draw) { var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); var t = new THREE.CanvasTexture(c); return t; }
  function sfx(n, o) { if (window.Audio2) try { Audio2.sfx(n, o); } catch (e) { } }

  function buildSet(scene, hue) {
    var bg = canvasTex(16, 256, function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, 0, h);
      var pals = [['#2b0b5a', '#ff2bd6', '#ffd23f'], ['#06204a', '#3fe0ff', '#ff6ad5'], ['#3a0a2a', '#ff6a13', '#ffe66a']][hue % 3];
      gr.addColorStop(0, pals[0]); gr.addColorStop(0.6, pals[1]); gr.addColorStop(1, pals[2]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    scene.background = bg;
    var check = canvasTex(256, 256, function (g, w, h) { for (var i = 0; i < 8; i++) for (var j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#15171a' : '#f2f2ea'; g.fillRect(i * 32, j * 32, 32, 32); } });
    check.wrapS = check.wrapT = THREE.RepeatWrapping; check.repeat.set(6, 6);
    var floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshLambertMaterial({ map: check }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    // spinning starburst behind the cast
    var burst = canvasTex(512, 512, function (g, w, h) {
      g.translate(256, 256); var cols = ['#ffd23f', '#ff2bd6', '#3fe0ff', '#7dff6a'];
      for (var i = 0; i < 24; i++) { g.fillStyle = cols[i % 4]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 256, i / 24 * Math.PI * 2, (i + 0.5) / 24 * Math.PI * 2); g.fill(); }
    });
    var bm = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ map: burst, transparent: true, opacity: 0.55 }));
    bm.position.set(0, 3.5, -6); scene.add(bm);
    // memphis props: floating shapes
    var shapes = [];
    var mats = [0xff2bd6, 0x3fe0ff, 0xffd23f, 0x7dff6a].map(function (c) { return new THREE.MeshLambertMaterial({ color: c }); });
    for (var i = 0; i < 10; i++) {
      var geo = [new THREE.TorusGeometry(0.4, 0.12, 8, 16), new THREE.ConeGeometry(0.4, 0.8, 3), new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.SphereGeometry(0.35, 10, 8)][i % 4];
      var m = new THREE.Mesh(geo, mats[i % 4]); var a = i / 10 * Math.PI * 2;
      m.position.set(Math.cos(a) * 7, 1.5 + (i % 3) * 1.6, -3 + Math.sin(a) * 3 - 2); scene.add(m); shapes.push(m);
    }
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6a3a8a, 0.9));
    var sun = new THREE.DirectionalLight(0xffffff, 0.8); sun.position.set(3, 8, 6); sun.castShadow = true; scene.add(sun);
    return { burst: bm, shapes: shapes };
  }
  // simple props
  function drumstick() {
    var g = new THREE.Group(), meat = new THREE.MeshLambertMaterial({ color: 0xb8692a }), bone = new THREE.MeshLambertMaterial({ color: 0xf2ece0 });
    var m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), meat); m.scale.set(1, 1.4, 1); g.add(m);
    var b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 6), bone); b.position.y = -0.2; g.add(b);
    return g;
  }
  function bills(scene) {
    var list = [], mat = new THREE.MeshBasicMaterial({ color: 0x7dcf6a, side: THREE.DoubleSide });
    for (var i = 0; i < 40; i++) { var m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), mat); m.position.set((Math.random() - 0.5) * 6, 6 + Math.random() * 6, (Math.random() - 0.5) * 3); m.userData.s = Math.random() * 3; scene.add(m); m.visible = false; list.push(m); }
    return list;
  }
  function pins(scene) {
    var list = [], mat = new THREE.MeshLambertMaterial({ color: 0xffffff }), red = new THREE.MeshLambertMaterial({ color: 0xc8231e });
    var rows = [[0], [-0.35, 0.35], [-0.7, 0, 0.7], [-1.05, -0.35, 0.35, 1.05]];
    rows.forEach(function (r, ri) { r.forEach(function (x) {
      var g = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.8, 10), mat); body.position.y = 0.4; g.add(body);
      var band = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.06, 10), red); band.position.y = 0.62; g.add(band);
      g.position.set(x, 0, 2.6 + ri * 0.6); g.userData.home = g.position.clone(); g.userData.v = new THREE.Vector3((Math.random() - 0.5) * 6, 4 + Math.random() * 4, 2 + Math.random() * 4); g.userData.w = (Math.random() - 0.5) * 12;
      scene.add(g); list.push(g);
    }); });
    return list;
  }

  // ---------------- the skits: (S, t) -> poses + captions ----------------
  // each returns {dur, run(t)} ; captions via cap(title, sub)
  function P(x, z, yaw) { return FP.standPose(x, z, yaw); }
  var SKITS = [
    { name: 'chicken', dur: 7.2, setup: function () { S.stick = drumstick(); S.scene.add(S.stick); },
      run: function (t) {
        var a = P(-0.9, 0, Math.PI / 2), b = P(0.9, 0, -Math.PI / 2), A = S.cast[0], B = S.cast[1];
        if (t < 2.6) { // A bites the chicken, disgusted
          var bite = Math.max(0, Math.sin(t * 5));
          a.j.uArmR = [-1.0 - 0.6 * bite, 0, -0.2]; a.j.lArmR = [-1.5, 0, 0]; a.j.head = [0.15 * bite, 0, 0];
          b.j.uArmL[0] = 0.1 * Math.sin(t * 3);
          cap(t < 1.2 ? '' : 'MMMH…', A.name + ' : « Mmmh… attends. »');
        } else if (t < 4.1) {
          a.j.uArmR = [-0.9, 0, -0.3]; a.j.lArmR = [-1.2, 0, 0]; a.j.head = [-0.2, 0.3, 0]; a.pitch = -0.08;
          cap('', A.name + ' : « Bitch, this chicken is cold. »');
        } else if (t < 4.6) { // POW
          var k = FP.ease((t - 4.1) / 0.18); a.j.uArmL = [-1.55 * k, 0, 0.1]; a.j.lArmL = [0, 0, 0]; a.pitch = 0.15 * k; a.j.uArmR = [-0.9, 0, -0.3]; a.j.lArmR = [-1.2, 0, 0];
          if (!S.hit && t > 4.25) { S.hit = true; sfx('hit', { vol: 1.2 }); sfx('knock'); S.shake = 0.4; }
          cap('POW !', '');
        }
        if (t >= 4.25) { // B flies away
          var u = t - 4.25, bx = 0.9 + u * 3.2, by = Math.max(0, 2.2 * u - 2.6 * u * u * 0.9);
          b = P(Math.min(bx, 4.6), 0, -Math.PI / 2); b.y += by; b.pitch = -Math.min(1.5, u * 3); b.roll = Math.sin(u * 9) * 0.4;
          b.j.uArmL = [-2.6, 0, 0.6]; b.j.uArmR = [-2.6, 0, -0.6]; b.j.thighL = [-0.8, 0, 0]; b.j.thighR = [0.4, 0, 0];
          if (u > 1.2) { b.y = 0.25; b.pitch = -1.5; b.roll = 0; }
          if (t > 4.6) cap('CHICKEN : 0 — ' + B.name.toUpperCase() + ' : 0', 'Service client ouvert 24h/24. Appelle maintenant.');
        }
        if (t < 4.6) { a.j.uArmL = a.j.uArmL || [0, 0, 0.12]; }
        // drumstick in A's right hand
        S.solveTo(0, a); S.solveTo(1, b);
        var hm = A.r.meshes[Rig.P.lArmR]; S.stick.position.set(0, -0.26, 0).applyQuaternion(hm.quaternion).add(hm.position); S.stick.quaternion.copy(hm.quaternion);
        S.camTo(0, 1.4, 5.2, 0, 1.1, 0);
      } },
    { name: 'wallah', dur: 6.8,
      run: function (t) {
        var A = S.cast[0], B = S.cast[1], a, b = P(0.6, 0, Math.PI);
        if (t < 1.6) { a = FP.walkPose(-3 + t * 2.2, 0.3, Math.PI / 2, t * 1.8); b.j.lArmR = [-1.3, 0, 0]; b.j.uArmR = [-0.5, 0, -0.2]; cap('', '« Tranquille… »'); }
        else if (t < 2.2) { a = P(0.5, 0.3, Math.PI / 2); a.pitch = 0.3; b = P(0.75, 0, Math.PI); b.roll = 0.3; if (!S.hit) { S.hit = true; sfx('knock'); S.shake = 0.25; } cap('BAM.', ''); }
        else if (t < 3.8) { a = P(0.1, 0.4, Math.PI / 2); b = P(1.0, 0, -Math.PI / 2 - 0.2); b.j.uArmL = [-2.2, 0, 0.4]; b.j.uArmR = [-2.2, 0, -0.4]; b.j.lArmL = [-1.2, 0, 0]; b.j.lArmR = [-1.2, 0, 0]; b.pitch = 0.15; cap('😡', B.name + ' : « Wesh ?! »'); }
        else { a = P(0.1, 0.4, Math.PI / 2); var bow = 0.5 + 0.15 * Math.sin(t * 6); a.pitch = bow; a.j.uArmL = [-1.2, 0.5, 0.6]; a.j.uArmR = [-1.2, -0.5, -0.6]; a.j.lArmL = [-1.0, 0, 0]; a.j.lArmR = [-1.0, 0, 0];
          b = P(1.0, 0, -Math.PI / 2 - 0.2); b.j.uArmL[2] = 0.5; b.j.uArmR[2] = -0.5; cap('NON WALLAH PARDON 🙏', A.name + ' : « Non wallah pardon, pardon… »'); }
        S.solveTo(0, a); S.solveTo(1, b); S.camTo(-0.5, 1.5, 5, 0.3, 1.1, 0);
      } },
    { name: 'bills', dur: 7.6, setup: function () { S.bills = bills(S.scene); },
      run: function (t) {
        var A = S.cast[0], a = P(0, 0.6, 0), b = P(2.6, -1.5, -0.4);
        FP.bend(a, 0.25); a.j.uArmR = [-1.9, 0.3, -0.3]; a.j.lArmR = [-2.0, 0, 0]; a.j.head = [0.25, 0, 0]; // hand on chin, thinking
        if (t < 3.2) { cap('', A.name + ' : « I be thinking about my bills… »'); S.camTo(0, 1.6, 3.6 - t * 0.15, 0, 1.4, 0.6); }
        else {
          a.j.head = [-0.35, 0.25 * Math.sin(t * 2), 0];
          S.bills.forEach(function (m) { m.visible = true; m.position.y -= 0.03 + m.userData.s * 0.01; m.rotation.x += 0.05; m.rotation.z += 0.03 * m.userData.s; if (m.position.y < 0) m.position.y = 7; });
          if (!S.beeped && t > 5.0) { S.beeped = true; sfx('beep', { vol: 1.3, rate: 1.6 }); }
          cap('MES BILLS 💸', A.name + ' : « …and I be thinking about these <span class="bleep">███████</span> bills »');
          S.camTo(0, 2.2, 5.6, 0, 1.6, 0.4);
        }
        S.solveTo(0, a); S.solveTo(1, b);
      } },
    { name: 'strike', dur: 7.0, setup: function () { S.pins = pins(S.scene); },
      run: function (t) {
        var A = S.cast[0], B = S.cast[1], a, b = P(-2.4, -1.2, 0.5);
        b.j.uArmL = [-2.8, 0, 0.3 + 0.3 * Math.sin(t * 8)]; b.j.uArmR = [-2.8, 0, -0.3 - 0.3 * Math.sin(t * 8)]; // cheering
        if (t < 1.4) { a = FP.walkPose(0, -4 + t * 2.6, 0, t * 3); cap('', '« Regarde bien. »'); }
        else if (t < 2.2) { var u = (t - 1.4) / 0.8; a = P(0, -0.4 + u * 2.6, 0); a.y = 0.35; a.pitch = 1.5; a.j.uArmL = [-3.0, 0, 0.2]; a.j.uArmR = [-3.0, 0, -0.2]; cap('', ''); }
        else { a = P(0, 2.3, 0); a.y = 0.35; a.pitch = 1.5; a.j.uArmL = [-3.0, 0, 0.2]; a.j.uArmR = [-3.0, 0, -0.2];
          if (!S.hit) { S.hit = true; sfx('boom'); sfx('pick'); S.shake = 0.35; }
          cap('STRIKE !!!', 'Bowling ' + A.name + ' — ouvert jusqu\'à 2h du mat\'.'); }
        if (S.hit) S.pins.forEach(function (p) { var v = p.userData.v; p.position.addScaledVector(v, 1 / 60); v.y -= 20 / 60; if (p.position.y < 0) { p.position.y = 0; v.multiplyScalar(0.4); v.y = Math.abs(v.y) * 0.5; } p.rotation.z += p.userData.w / 60; p.rotation.x += p.userData.w / 90; });
        S.solveTo(0, a); S.solveTo(1, b); S.camTo(3.4, 1.8, 3.8, 0, 0.8, 1.6);
      } },
    { name: 'cool', dur: 6.4, setup: function () { var g = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.04), new THREE.MeshBasicMaterial({ color: 0x0a0a0a })); S.glasses = g; S.scene.add(g); },
      run: function (t) {
        var A = S.cast[0], B = S.cast[1], a = P(0, 0, 0), b = P(-2.2, -1.4, 0.4);
        var hip = Math.sin(t * 4.2); a.roll = 0.08 * hip; a.j.uArmR = [0.2, 0, -1.2]; a.j.lArmR = [-1.8, 0, 0]; a.j.uArmL = [-0.2, 0, 0.5]; a.j.head = [0, 0.3, 0.1];
        if (t > 3) { a.j.uArmL = [-1.6, 0.6, 0.3]; a.j.lArmL = [0, 0, 0]; } // finger guns
        b.j.uArmL = [-1.0, 0, 0.4]; b.j.lArmL = [-1.4, 0, 0]; // B takes a picture
        cap(t < 3 ? 'YOU LOOK COOL' : 'FOR SALE — 19,99 F', t < 3 ? '« ' + A.name + ', t\'es frais. »' : 'Look ' + A.name + ' : satisfait ou remboursé*. <small>*non</small>');
        S.solveTo(0, a); S.solveTo(1, b);
        var hm = A.r.meshes[Rig.P.head]; S.glasses.position.set(0, 0.03, 0.15).applyQuaternion(hm.quaternion).add(hm.position); S.glasses.quaternion.copy(hm.quaternion);
        var z = 4.6 - Math.min(2.2, t * 0.7); S.camTo(0.3, 1.5, z, 0, 1.45, 0);
      } },
    { name: 'seum', dur: 6.2,
      run: function (t) { // "il a le seum": on his knees, punching the floor
        var A = S.cast[0], B = S.cast[1], a = P(0, 0, 0.2), b = P(2, -0.6, -0.6), h = Math.abs(Math.sin(t * 7));
        if (t > 1.2) { a.y -= 0.45; a.pitch = 0.6; a.j.thighL = [-1.5, 0, 0]; a.j.shinL = [1.9, 0, 0]; a.j.thighR = [-1.5, 0, 0]; a.j.shinR = [1.9, 0, 0];
          a.j.uArmL = [-0.8 + 0.7 * h, 0, 0.1]; a.j.uArmR = [-0.8 + 0.7 * (1 - h), 0, -0.1]; a.j.head = [0.4, 0, 0]; }
        if (t > 1.2 && Math.floor(t * 7 / Math.PI) !== S.k) { S.k = Math.floor(t * 7 / Math.PI); sfx('land', { vol: 0.6 }); }
        b.j.uArmR = [-1.9, 0.3, -0.3]; b.j.lArmR = [-2.0, 0, 0]; b.roll = 0.1 * Math.sin(t * 6); // B laughs behind his hand
        cap(t < 1.2 ? '' : 'IL A LE SEUM 😤', t < 1.2 ? '« 2e à 0,3 seconde… »' : B.name + ' : « Mskn il a trop le seum 😭 »');
        S.solveTo(0, a); S.solveTo(1, b); S.camTo(0.8, 1.3, 3.8, 0.5, 0.8, 0);
      } },
    { name: 'pls', dur: 6.0,
      run: function (t) { // "t'es en PLS": a tiny push, B ends up in recovery position
        var A = S.cast[0], B = S.cast[1], a = P(-0.8, 0, Math.PI / 2), b;
        if (t < 1.4) { b = P(0.6, 0, -Math.PI / 2); a.j.uArmR = [-1.4 * FP.ease(Math.min(1, t / 1.2)), 0, -0.1]; cap('', '*pichenette*'); }
        else { b = P(1.3, 0, 0); b.y = 0.22; b.roll = Math.PI / 2; b.j.thighL = [-1.4, 0, 0]; b.j.shinL = [1.6, 0, 0]; b.j.uArmL = [-1.6, 0, 0]; b.j.lArmL = [-1.8, 0, 0]; b.j.head = [0, 0, 0.3];
          if (!S.hit) { S.hit = true; sfx('knock'); S.shake = 0.3; } cap('EN PLS 💀', A.name + ' : « Frérot t\'es en PLS pour une pichenette ? »'); }
        S.solveTo(0, a); S.solveTo(1, b); S.camTo(0.3, 1.6, 4.4, 0.4, 0.7, 0);
      } },
    { name: 'askip', dur: 6.4,
      run: function (t) { // "askip": gossip, whispering behind a hand, B shocked
        var A = S.cast[0], B = S.cast[1], a = P(-0.35, 0, Math.PI / 2 - 0.2), b = P(0.35, 0, -Math.PI / 2);
        a.pitch = 0.2; a.j.uArmR = [-1.5, 0.6, -0.2]; a.j.lArmR = [-1.6, 0, 0]; a.j.head = [0.1, -0.2, 0];
        if (t > 3) { b.j.uArmL = [-2.3, 0, 0.3]; b.j.uArmR = [-2.3, 0, -0.3]; b.j.lArmL = [-1.8, 0, 0]; b.j.lArmR = [-1.8, 0, 0]; b.pitch = -0.2; b.j.head = [-0.3, 0, 0]; }
        cap(t < 3 ? 'ASKIP… 🤫' : 'NAN T\'ES SÉRIEUX ?!', t < 3 ? A.name + ' : « Askip le 1er il a pris le raccourci… »' : B.name + ' : « Askip ?? C\'est validé par qui ?? »');
        S.solveTo(0, a); S.solveTo(1, b); S.camTo(0, 1.5, 2.8, 0, 1.4, 0);
      } },
    { name: 'ratio', dur: 6.0,
      run: function (t) { // "ratio": pointing and posing
        var A = S.cast[0], B = S.cast[1], a = P(-0.8, 0, Math.PI / 2 - 0.3), b = P(1.0, 0, -Math.PI / 2);
        a.j.uArmR = [-1.55, 0, -0.1]; a.j.lArmR = [0, 0, 0]; a.j.uArmL = [0.2, 0, 0.6]; a.j.lArmL = [-1.8, 0, 0]; a.pitch = -0.1;
        b.pitch = 0.3 * Math.min(1, t / 3); b.j.head = [0.5, 0, 0];
        if (t > 1.5 && !S.hit) { S.hit = true; sfx('pick'); }
        cap(t < 1.5 ? '' : (t < 3.5 ? 'RATIO' : 'RATIO + T\'ES DERNIER + FLOP'), t < 1.5 ? B.name + ' : « La prochaine je te mets 10 secondes »' : A.name + ' : « Ratio. »');
        S.solveTo(0, a); S.solveTo(1, b); S.camTo(0.6, 1.5, 4.2, 0.1, 1.2, 0);
      } },
    { name: 'carre', dur: 6.0,
      run: function (t) { // "c'est carré": stiff robot dance + thumbs up, B joins
        var A = S.cast[0], B = S.cast[1], st = Math.floor(t * 2.5) % 4, sq = [[-1.57, 0], [0, -1.57], [-1.57, -1.57], [0, 0]][st];
        var a = P(-0.7, 0, 0), b = P(0.7, 0, 0);
        [a, b].forEach(function (p, i) { if (i === 1 && t < 2.5) return; p.j.uArmL = [sq[0], 0, 0.15]; p.j.lArmL = [sq[1], 0, 0]; p.j.uArmR = [sq[1], 0, -0.15]; p.j.lArmR = [sq[0], 0, 0]; p.yaw = (st % 2 ? 0.3 : -0.3); });
        if (st !== S.k) { S.k = st; sfx('click'); }
        cap(t < 2.5 ? 'C\'EST CARRÉ 🟩' : 'CARRÉ DANS L\'AXE', t < 2.5 ? A.name + ' : « Le run ? C\'est carré. »' : B.name + ' : « Carré carré. »');
        S.solveTo(0, a); S.solveTo(1, b); S.camTo(0, 1.5, 4.4, 0, 1.2, 0);
      } }
  ];
  N_SKITS = SKITS.length;

  var capT = '', capS = '';
  function cap(title, sub) {
    if (title !== capT) { capT = title; var e = S.ui.title; e.innerHTML = esc(title); e.classList.remove('pop'); void e.offsetWidth; if (title) e.classList.add('pop'); }
    if (sub !== capS) { capS = sub; S.ui.sub.innerHTML = sub ? esc(sub).replace(/&lt;span class=&quot;bleep&quot;&gt;(.*?)&lt;\/span&gt;/, '<span class="bleep">$1</span>').replace(/&lt;small&gt;(.*?)&lt;\/small&gt;/, '<small>$1</small>') : ''; S.ui.sub.style.display = sub ? 'block' : 'none'; }
  }

  function play(o) {
    if (S) stop();
    FP = window.FinalePose;
    var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 200);
    var idx = ((o.index % N_SKITS) + N_SKITS) % N_SKITS, sk = SKITS[idx];
    S = { o: o, scene: scene, cam: cam, t: -1.1, sk: sk, cast: [], shake: 0, vt: 0, set: buildSet(scene, idx) };
    var ctx = { THREE: THREE, CANNON: CANNON, scene: scene, world: new CANNON.World(), materials: {}, dynamic: [], rng: Math.random };
    [o.a, o.b].forEach(function (p) { S.cast.push({ name: p.name || '?', r: Rig.createRemote(ctx, { id: p.id, color: p.color, name: '', look: p.look }), arr: new Array(Rig.PARTS.length * 7) }); });
    S.solveTo = function (i, pose) { var c = S.cast[i], tt = S.t * 6 + i * 1.7; // cartoon life: bounce, sway, wobbly limbs, never a frozen pose
      if (pose.y > 0.5) pose.y += 0.04 * Math.abs(Math.sin(tt * 0.9));
      pose.roll = (pose.roll || 0) + 0.05 * Math.sin(tt * 0.45); pose.pitch = (pose.pitch || 0) + 0.03 * Math.sin(tt * 0.9);
      var w = function (k, ax, amp, ph) { var v = pose.j[k] || (pose.j[k] = [0, 0, 0]); v[ax] += amp * Math.sin(tt + ph); };
      w('head', 1, 0.18, 0.3); w('head', 0, 0.08, 1.1); w('torso', 1, 0.1, 0.7); w('uArmL', 0, 0.15, 0); w('uArmR', 0, 0.15, 2); w('lArmL', 0, 0.12, 1); w('lArmR', 0, 0.12, 3); FP.solve(pose, c.arr); c.r.pushState(S.vt, c.arr); c.r.update(S.vt, 1 / 60, S.t, cam); };
    S.camTo = function (x, y, z, lx, ly, lz) { var sh = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0; cam.position.set(x + sh, y + sh, z); cam.lookAt(lx, ly, lz); };
    if (sk.setup) sk.setup();
    // UI
    var ui = el('div', 'skit'); ui.innerHTML = '<div class="vhs"></div><div class="rec">▶ PLAY <span>SP</span></div><div class="intro"><b>ENTRACTE</b><i>un message de nos sponsors</i></div><div class="stitle"></div><div class="ssub"></div><div class="tc"></div>';
    document.body.appendChild(ui);
    S.ui = { root: ui, title: ui.querySelector('.stitle'), sub: ui.querySelector('.ssub'), intro: ui.querySelector('.intro'), tc: ui.querySelector('.tc') };
    capT = null; capS = null; cap('', '');
    sfx('power');
    return true;
  }
  function update(dt) {
    if (!S) return;
    S.t += dt; S.vt += 1; S.shake = Math.max(0, S.shake - dt);
    var t = S.t;
    S.ui.intro.style.display = t < 0 ? 'flex' : 'none';
    S.ui.tc.textContent = 'SP  0:0' + Math.floor(Math.max(0, t)) + ':' + ('0' + Math.floor((Math.max(0, t) % 1) * 30)).slice(-2);
    S.set.burst.rotation.z += dt * 0.4; S.set.shapes.forEach(function (m, i) { m.rotation.x += dt * (0.5 + i * 0.1); m.rotation.y += dt * 0.7; m.position.y += Math.sin(t * 2 + i) * 0.004; });
    try { S.sk.run(Math.max(0, t)); } catch (e) { console.error(e); }
    S.cam.aspect = innerWidth / innerHeight; S.cam.updateProjectionMatrix();
    S.o.renderer.render(S.scene, S.cam);
    if (t > S.sk.dur) { var cb = S.o.onEnd; stop(); if (cb) cb(); }
  }
  function stop() {
    if (!S) return;
    S.cast.forEach(function (c) { try { c.r.dispose(); } catch (e) { } });
    S.scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    if (S.scene.background && S.scene.background.dispose) S.scene.background.dispose();
    if (S.ui.root.parentNode) S.ui.root.parentNode.removeChild(S.ui.root);
    S = null;
  }
  window.Skits = { play: play, update: update, stop: stop, active: function () { return !!S; }, count: N_SKITS };
})();
