// Ville Sim — socle : utilitaires, rendu, caméra, blocs instanciés, particules, sons.
(function () {
  'use strict';
  var VS = window.VS = window.VS || {};
  var T = THREE, C = CANNON;

  // ---------- utilitaires ----------
  var TAU = Math.PI * 2;
  VS.TAU = TAU;
  VS.rand = function (a, b) { return a + Math.random() * (b - a); };
  VS.irand = function (a, b) { return Math.floor(VS.rand(a, b + 1)); };
  VS.pick = function (a) { return a[(Math.random() * a.length) | 0]; };
  VS.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  VS.lerp = function (a, b, t) { return a + (b - a) * t; };
  VS.dist = function (a, b) { return Math.hypot(a.x - b.x, a.z - b.z); };
  VS.angLerp = function (a, b, t) { var d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return a + d * t; };
  VS.shade = function (c, f) {
    var r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    return (Math.min(255, r * f) << 16) | (Math.min(255, g * f) << 8) | Math.min(255, b * f);
  };

  // ---------- rendu ----------
  var renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement); renderer.domElement.id = 'gl';
  var scene = new T.Scene();
  scene.background = new T.Color(0x9db2bd); scene.fog = new T.Fog(0x9db2bd, 110, 300);
  var camera = new T.PerspectiveCamera(42, 1, 0.5, 600);
  var hemi = new T.HemisphereLight(0xdfe8f0, 0x5d5240, 0.72); scene.add(hemi);
  var sun = new T.DirectionalLight(0xffe6c2, 0.9); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  var sc = sun.shadow.camera; sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 1; sc.far = 220;
  sun.shadow.bias = -0.0006; scene.add(sun); scene.add(sun.target);
  function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  VS.renderer = renderer; VS.scene = scene; VS.camera = camera; VS.sun = sun; VS.hemi = hemi;

  // ---------- physique (ragdolls uniquement) ----------
  var world = new C.World();
  world.gravity.set(0, -18, 0); world.broadphase = new C.SAPBroadphase(world); world.solver.iterations = 8; world.allowSleep = true;
  var ground = new C.Body({ mass: 0 }); ground.addShape(new C.Plane()); ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  ground.collisionFilterGroup = 1; ground.collisionFilterMask = 2; world.addBody(ground);
  VS.world = world;

  // ---------- textures grain (niveaux de gris, teintées par instance) ----------
  function canvasTex(draw) {
    var cv = document.createElement('canvas'); cv.width = cv.height = 64; var g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); draw(g);
    var t = new T.CanvasTexture(cv); t.magFilter = T.NearestFilter; return t;
  }
  function speckle(g, n, a) { for (var i = 0; i < n; i++) { g.fillStyle = 'rgba(0,0,0,' + (Math.random() * a) + ')'; g.fillRect((Math.random() * 16 | 0) * 4, (Math.random() * 16 | 0) * 4, 4, 4); } }
  var TEX = {
    plain: canvasTex(function (g) { speckle(g, 60, 0.12); }),
    brick: canvasTex(function (g) { speckle(g, 70, 0.14); g.fillStyle = 'rgba(0,0,0,0.3)'; for (var y = 0; y < 64; y += 16) { g.fillRect(0, y, 64, 2); for (var x = (y / 16) % 2 ? 0 : 16; x < 64; x += 32) g.fillRect(x, y, 2, 16); } }),
    plank: canvasTex(function (g) { speckle(g, 50, 0.18); g.fillStyle = 'rgba(0,0,0,0.35)'; for (var x = 0; x < 64; x += 16) g.fillRect(x, 0, 2, 64); g.fillRect(6, 8, 2, 2); g.fillRect(38, 50, 2, 2); }),
    metal: canvasTex(function (g) { for (var x = 0; x < 64; x += 8) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x, 0, 3, 64); } speckle(g, 30, 0.2); })
  };

  // ---------- blocs instanciés : toute la ville tient en quelques appels de dessin ----------
  var unit = new T.BoxGeometry(1, 1, 1);
  VS.unit = unit;
  var batches = {};
  var dummy = new T.Object3D(), col = new T.Color();
  function batch(name) {
    if (batches[name]) return batches[name];
    var mat = name === 'glow' ? new T.MeshBasicMaterial({ color: 0xffffff }) : new T.MeshLambertMaterial({ map: TEX[name] || TEX.plain });
    var max = name === 'glow' ? 1500 : name === 'plain' || name === 'brick' ? 12000 : 6000;
    var m = new T.InstancedMesh(unit, mat, max); m.count = 0; m.frustumCulled = false;
    m.castShadow = name !== 'glow'; m.receiveShadow = name !== 'glow';
    m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    scene.add(m);
    return (batches[name] = { mesh: m, free: [], max: max, dirty: true });
  }
  function write(b, i, o) {
    dummy.position.set(o.p[0], o.p[1], o.p[2]); dummy.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); dummy.scale.set(o.s[0], o.s[1], o.s[2]); dummy.updateMatrix();
    b.mesh.setMatrixAt(i, dummy.matrix); b.dirty = true;
  }
  // o = {s:[w,h,d], p:[x,y,z], c:color, t:'brick'|'plank'|'metal'|'glow', rx, ry, rz}
  VS.block = function (o, grow) {
    var name = o.t || 'plain', b = batch(name), i = b.free.length ? b.free.pop() : (b.mesh.count < b.max ? b.mesh.count++ : -1);
    if (i < 0) return null;
    var h = { b: b, i: i, o: o };
    write(b, i, o); col.setHex(o.c).multiplyScalar(0.94 + Math.random() * 0.12); b.mesh.setColorAt(i, col); b.mesh.instanceColor.needsUpdate = true;
    if (grow) VS.growing.push({ h: h, t: 0 });
    return h;
  };
  VS.unblock = function (h) {
    if (!h || h.dead) return; h.dead = true;
    write(h.b, h.i, { s: [0, 0, 0], p: [0, -9, 0] }); h.b.free.push(h.i);
  };
  VS.moveBlock = function (h) { if (h && !h.dead) write(h.b, h.i, h.o); };
  VS.growing = [];
  VS.flushBlocks = function (dt) {
    VS.growing = VS.growing.filter(function (g) {
      g.t += dt; var u = Math.min(1, g.t / 0.35), e = 1 - Math.pow(1 - u, 3), o = g.h.o;
      if (g.h.dead) return false;
      write(g.h.b, g.h.i, { s: [o.s[0], Math.max(0.01, o.s[1] * e), o.s[2]], p: [o.p[0], o.p[1] + (1 - e) * 1.2, o.p[2]], rx: o.rx, ry: o.ry, rz: o.rz });
      return u < 1;
    });
    for (var k in batches) if (batches[k].dirty) { batches[k].mesh.instanceMatrix.needsUpdate = true; batches[k].dirty = false; }
  };

  // ---------- maillages dynamiques ----------
  var matCache = {};
  VS.mat = function (c, e) { var k = c + ':' + (e || 0); return matCache[k] || (matCache[k] = new T.MeshLambertMaterial({ color: c, emissive: e || 0 })); };
  VS.glowMat = function (c) { var k = 'g' + c; return matCache[k] || (matCache[k] = new T.MeshBasicMaterial({ color: c })); };
  VS.box = function (parent, w, h, d, c, x, y, z, e) {
    var m = new T.Mesh(unit, typeof c === 'number' ? VS.mat(c, e) : c); m.scale.set(w, h, d); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  };
  VS.textSprite = function (text, bg, w) {
    var cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; var g = cv.getContext('2d');
    g.fillStyle = bg || 'rgba(20,18,16,0.82)'; g.fillRect(0, 0, 512, 96);
    g.fillStyle = '#efe8da'; var fs = 46; do { g.font = '600 ' + fs + 'px Georgia, serif'; fs -= 2; } while (g.measureText(text).width > 480 && fs > 20);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50);
    var sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), transparent: true }));
    w = w || 7; sp.scale.set(w, w * 96 / 512, 1); return sp;
  };
  VS.sign = function (x, z, text, y, w) {
    var s = VS.textSprite(text, null, w || 9); s.position.set(x, y || 4.2, z); scene.add(s);
    VS.block({ s: [0.2, (y || 4.2) - 0.6, 0.2], p: [x, ((y || 4.2) - 0.6) / 2, z], c: 0x4a3826, t: 'plank' });
    return s;
  };

  // ---------- particules et effets ----------
  var fx = [];
  VS.puff = function (x, y, z, color, n, spd, size) {
    if (VS.silent) return;
    n = n || 6;
    for (var i = 0; i < n && fx.length < 350; i++) {
      var m = new T.Mesh(unit, VS.glowMat(color)); var s = (size || 0.14) * VS.rand(0.6, 1.3); m.scale.set(s, s, s); m.position.set(x, y, z); scene.add(m);
      var v = spd || 3; fx.push({ m: m, vx: VS.rand(-v, v), vy: VS.rand(0.3, v * 1.3), vz: VS.rand(-v, v), life: VS.rand(0.35, 0.8), g: 9 });
    }
  };
  VS.effect = function (mesh, life, update) { if (VS.silent) return; scene.add(mesh); fx.push({ m: mesh, life: life, max: life, up: update, own: true }); };
  // fumée douce : volutes en dégradé, pour les miasmes
  var soft = (function () { var cv = document.createElement('canvas'); cv.width = cv.height = 64; var g = cv.getContext('2d'); [[32, 32, 30, 0.5], [22, 36, 18, 0.35], [42, 26, 17, 0.35], [38, 42, 15, 0.3]].forEach(function (q) { var r = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], q[2]); r.addColorStop(0, 'rgba(255,255,255,' + q[3] + ')'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }); return new T.CanvasTexture(cv); })();
  VS.smokeSprite = function (color, op) { var s = new T.Sprite(new T.SpriteMaterial({ map: soft, color: color, transparent: true, opacity: op, depthWrite: false, rotation: Math.random() * 6 })); s.userData.op = op; return s; };
  VS.smoke = function (x, y, z, color, n, size, spread) { if (VS.silent) return; for (var i = 0; i < n; i++) (function () { var s = VS.smokeSprite(color, 0.7), a = Math.random() * 6.3, v = VS.rand(0.3, 1) * (spread || 1), k = size * VS.rand(0.7, 1.4), up = VS.rand(0.3, 1.1); s.position.set(x, y, z); VS.effect(s, VS.rand(1.1, 2.2), function (f, dt) { var u = 1 - f.life / f.max; s.position.x += Math.cos(a) * v * dt * (1 - u); s.position.z += Math.sin(a) * v * dt * (1 - u); s.position.y += up * dt; s.scale.setScalar(k * (0.5 + u * 1.3)); s.material.opacity = 0.75 * Math.min(1, u * 8) * (1 - u); s.material.rotation += dt * 0.3; }); })(); };
  VS.bolt = function (a, b, color) {
    var pts = [], n = 7;
    for (var i = 0; i <= n; i++) { var u = i / n, j = (i === 0 || i === n) ? 0 : 0.5; pts.push(new T.Vector3(VS.lerp(a.x, b.x, u) + VS.rand(-j, j), VS.lerp(a.y, b.y, u) + VS.rand(-j, j), VS.lerp(a.z, b.z, u) + VS.rand(-j, j))); }
    var l = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: color || 0xcfe8ff })); VS.effect(l, 0.22);
  };
  VS.ring = function (x, z, radius, color) {
    var m = new T.Mesh(new T.RingGeometry(0.85, 1, 32), new T.MeshBasicMaterial({ color: color, transparent: true, side: T.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.1, z);
    VS.effect(m, 0.5, function (f) { var u = 1 - f.life / f.max; m.scale.setScalar(0.3 + radius * u); m.material.opacity = 1 - u; });
  };
  VS.stepFx = function (dt) {
    for (var i = fx.length - 1; i >= 0; i--) {
      var f = fx[i]; f.life -= dt;
      if (f.life <= 0) { scene.remove(f.m); if (f.own) { if (f.m.geometry !== unit) f.m.geometry.dispose(); } fx.splice(i, 1); continue; }
      if (f.up) f.up(f, dt);
      else if (!f.own) { f.vy -= f.g * dt; f.m.position.x += f.vx * dt; f.m.position.y = Math.max(0.05, f.m.position.y + f.vy * dt); f.m.position.z += f.vz * dt; }
    }
  };

  // ---------- sons synthétisés, sobres et réalistes ----------
  var ac = null, master = null, noiseBuf = null, last = {};
  VS.muted = false;
  VS.audioStart = function () {
    if (ac) return;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  };
  function env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function noise(freq, type, q, peak, dur, a, sweep) {
    var t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    env(g, t, a || 0.005, peak, dur); s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.05);
  }
  function tone(freq, type, peak, dur, a, sweep, delay) {
    var t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (sweep) o.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    env(g, t, a || 0.01, peak, dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  var SND = {
    hit: function () { noise(700, 'lowpass', 1, 0.35, 0.14); tone(110, 'sine', 0.25, 0.12, 0.004, 55); },
    chop: function () { noise(1500, 'bandpass', 3, 0.16, 0.09); tone(190, 'triangle', 0.08, 0.08, 0.003, 90); },
    stone: function () { noise(3200, 'bandpass', 6, 0.14, 0.07); noise(400, 'lowpass', 1, 0.1, 0.1); },
    build: function () { noise(900, 'bandpass', 4, 0.12, 0.07); },
    crumble: function () { noise(500, 'lowpass', 0.7, 0.3, 0.7, 0.02, 120); },
    growl: function () { tone(95, 'sawtooth', 0.09, 0.55, 0.08, 60); noise(320, 'bandpass', 2, 0.18, 0.55, 0.08, 180); },
    roar: function () { tone(70, 'sawtooth', 0.16, 1.5, 0.15, 42); tone(104, 'sawtooth', 0.07, 1.3, 0.2, 58); noise(260, 'bandpass', 1.2, 0.4, 1.5, 0.15, 130); },
    drum: function () { tone(72, 'sine', 0.4, 0.5, 0.004, 40); noise(200, 'lowpass', 1, 0.2, 0.2); },
    page: function () { noise(2600, 'bandpass', 0.8, 0.05, 0.25, 0.08, 1400); },
    screech: function () { tone(2100, 'sawtooth', 0.04, 0.5, 0.05, 900); noise(3500, 'bandpass', 5, 0.12, 0.5, 0.04, 1600); },
    siren: function () { for (var i = 0; i < 4; i++) { tone(360, 'sawtooth', 0.07, 2.3, 0.7, 640, i * 2.3); tone(362, 'triangle', 0.09, 2.3, 0.7, 645, i * 2.3); } },
    fire: function () { noise(600, 'bandpass', 0.8, 0.22, 0.6, 0.06, 1800); },
    thunder: function () { noise(2500, 'highpass', 0.5, 0.2, 0.08); noise(300, 'lowpass', 0.7, 0.45, 1.1, 0.04, 60); },
    ice: function () { noise(5200, 'highpass', 1, 0.14, 0.45, 0.02); },
    bow: function () { tone(240, 'triangle', 0.1, 0.12, 0.003, 90); noise(2600, 'bandpass', 2, 0.06, 0.18, 0.01, 1200); },
    sword: function () { noise(4200, 'bandpass', 2.5, 0.1, 0.16, 0.02, 1500); },
    bell: function () { tone(392, 'sine', 0.12, 2.2, 0.005); tone(940, 'sine', 0.04, 1.4, 0.005); },
    coin: function () { tone(2400, 'sine', 0.03, 0.12); tone(3100, 'sine', 0.025, 0.16, 0.004, 0, 0.04); },
    cheer: function () { noise(900, 'bandpass', 0.6, 0.14, 1.2, 0.3); }
  };
  // nappe continue de pluie ou de vent, volume piloté par la météo
  var amb = null;
  VS.ambience = function (rain, wind) {
    if (!ac) return;
    if (!amb) { amb = [[1800, 'highpass'], [380, 'bandpass']].map(function (q) { var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = q[1]; f.frequency.value = q[0]; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(master); s.start(); return { f: f, g: g }; }); }
    var k = VS.muted ? 0 : 1, t = ac.currentTime; amb[0].g.gain.setTargetAtTime(rain * 0.075 * k, t, 0.5); amb[1].g.gain.setTargetAtTime(wind * 0.16 * k * (0.7 + 0.3 * Math.sin(t * 0.7)), t, 0.6); amb[1].f.frequency.setTargetAtTime(330 + 160 * Math.sin(t * 0.43), t, 0.5);
  };
  // at = position du son ; on atténue selon la distance à ce que regarde la caméra
  VS.sfx = function (name, at) {
    if (!ac || VS.muted || VS.silent) return;
    var now = ac.currentTime; if (now - (last[name] || 0) < 0.09) return;
    if (at && VS.view && Math.hypot(at.x - VS.view.x, at.z - VS.view.z) > 45) return;
    last[name] = now; SND[name] && SND[name]();
  };
})();
