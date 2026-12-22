// Ville Sim — sculpture : volumes organiques (sections empilées) fondus en une seule peau déformée par le squelette.
(function () {
  'use strict';
  var VS = window.VS, T = THREE, TAU = Math.PI * 2;
  // matières (lues par le shader) : grain, relief et brillance propres à chacune
  var M = VS.M = { skin: 0, cloth: 1, fur: 2, metal: 3, leather: 4, hide: 5, leopard: 6, cosmic: 7, plaid: 8, wing: 9 };

  // hasard reproductible : une même créature garde la même anatomie quand elle change de tenue
  VS.rng = function (seed) { var s = (seed * 2654435761) >>> 0 || 1; var f = function (a, b) { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; var u = s / 4294967296; return a == null ? u : a + u * (b - a); }; f(); f(); f(); f.pick = function (l) { return l[(f() * l.length) | 0]; }; return f; };

  function Sculpt(index) { this.ix = index; this.P = []; this.C = []; this.K = []; this.SI = []; this.SW = []; this.I = []; this.sc = null; }
  var P = Sculpt.prototype, col = new T.Color();
  // agrandit ce qui est sculpté dans fn autour d'un point (têtes, mains)
  P.scaled = function (x, y, z, s, fn) { var old = this.sc; this.sc = { x: x, y: y, z: z, s: typeof s === 'number' ? [s, s, s] : s }; fn(); this.sc = old; };
  P.vert = function (x, y, z, c, b, t, g) {
    if (typeof b === 'function') b = b(x, y, z);
    if (this.sc) { var q = this.sc; x = q.x + (x - q.x) * q.s[0]; y = q.y + (y - q.y) * q.s[1]; z = q.z + (z - q.z) * q.s[2]; }
    this.P.push(x, y, z); col.setHex(c); this.C.push(col.r, col.g, col.b); this.K.push(t || 0, g || 0);
    if (typeof b === 'string') { this.SI.push(this.id(b), 0, 0, 0); this.SW.push(1, 0, 0, 0); }
    else { var w = VS.clamp(b[2], 0, 1); this.SI.push(this.id(b[0]), this.id(b[1]), 0, 0); this.SW.push(1 - w, w, 0, 0); }
    return this.P.length / 3 - 1;
  };
  P.id = function (n) { var i = this.ix[n]; if (i == null) throw new Error('os inconnu : ' + n); return i; };
  var t = new T.Vector3(), u = new T.Vector3(), v = new T.Vector3(), w = new T.Vector3(), X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1);
  // section : [x, y, z, demi-largeur, demi-épaisseur avant, arrière, {c, b, e, g}]
  // o : {c couleur, b os, t matière, n côtés, e carrure (2 rond, 4 carré), g lueur, cap, open, ref:'z', f:(angle, i) => facteur}
  P.loft = function (R, o) {
    var n = o.n || 12, m = R.length, rows = [], prev = null, pv = null, self = this, sgn = 1;
    for (var i = 0; i < m; i++) {
      var r = R[i], a = R[Math.max(0, i - 1)], b = R[Math.min(m - 1, i + 1)], ro = r[6] || {};
      if (o.flat) t.set(0, b[1] < a[1] ? -1 : 1, 0); else t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      if (o.tube && prev) u.copy(prev); else { u.copy(o.ref === 'z' ? Z : X); if (Math.abs(u.dot(t)) > 0.92) u.copy(o.ref === 'z' ? X : Z); }
      u.addScaledVector(t, -u.dot(t)).normalize(); v.crossVectors(u, t).normalize(); if (!o.tube && (pv ? pv.dot(v) < 0 : v.y * 0.6 + v.z < 0)) v.negate(); pv = (pv || new T.Vector3()).copy(v);
      prev = (prev || new T.Vector3()).copy(u); w.crossVectors(v, t); sgn = w.dot(u) > 0 ? 1 : -1;
      var row = [], e = 2 / (ro.e || o.e || 2.2), rf = r[4] == null ? r[3] : r[4], rb = r[5] == null ? rf : r[5];
      for (var k = 0; k < n; k++) {
        var th = k / n * TAU, c = Math.cos(th), s = Math.sin(th), f = o.f ? o.f(th, i) : 1;
        var cx = (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), e) * r[3] * f, cy = (s < 0 ? -1 : 1) * Math.pow(Math.abs(s), e) * (s > 0 ? rf : rb) * f;
        row.push(this.vert(r[0] + u.x * cx + v.x * cy, r[1] + u.y * cx + v.y * cy, r[2] + u.z * cx + v.z * cy, ro.c != null ? ro.c : typeof o.c === 'function' ? o.c(th, i) : o.c, ro.b || o.b, ro.t != null ? ro.t : o.t, ro.g != null ? ro.g : o.g));
      }
      row.s = sgn; row.t = t.clone(); rows.push(row);
    }
    function tri(a, b, c, s) { if (s > 0) self.I.push(a, b, c); else self.I.push(a, c, b); }
    for (i = 0; i < m - 1; i++) for (k = 0; k < n; k++) { var k2 = (k + 1) % n, A = rows[i], B = rows[i + 1]; tri(A[k], A[k2], B[k], A.s); tri(A[k2], B[k2], B[k], A.s); }
    if (!o.open) [0, m - 1].forEach(function (q) {
      var r = R[q], ro = r[6] || {}, d = (q ? 1 : -1) * (o.cap == null ? 0.35 : o.cap) * Math.min(r[3], r[4] == null ? r[3] : r[4]), tt = rows[q].t;
      var c = self.vert(r[0] + tt.x * d, r[1] + tt.y * d, r[2] + tt.z * d, ro.c != null ? ro.c : typeof o.c === 'function' ? o.c(0, q) : o.c, ro.b || o.b, ro.t != null ? ro.t : o.t, ro.g != null ? ro.g : o.g);
      for (var k = 0; k < n; k++) tri(rows[q][k], rows[q][(k + 1) % n], c, q ? rows[q].s : -rows[q].s);
    });
    return this;
  };
  // tube effilé (cornes, doigts, queues) : points [x, y, z, rayon]
  P.tube = function (pts, o) { o = Object.assign({ n: 6, tube: true }, o); return this.loft(pts.map(function (p) { return [p[0], p[1], p[2], p[3], p[3], p[3], p[4]]; }), o); };
  P.ball = function (x, y, z, rx, ry, rz, o) {
    var R = [], m = o.m || 6; for (var i = 1; i < m; i++) { var a = i / m * Math.PI, s = Math.sin(a); R.push([x, y - Math.cos(a) * ry, z, rx * s, rz * s]); }
    return this.loft(R, Object.assign({ n: 9, e: 2, cap: ry * (1 - Math.cos(Math.PI / m)) / (Math.min(rx, rz) * Math.sin(Math.PI / m)) }, o));
  };
  // boîte aux arêtes adoucies
  P.slab = function (x, y, z, hx, hy, hz, o) { var k = o.soft == null ? 0.8 : o.soft; return this.loft([[x, y - hy, z, hx * k, hz * k], [x, y - hy * 0.8, z, hx, hz], [x, y + hy * 0.8, z, hx, hz], [x, y + hy, z, hx * k, hz * k]], Object.assign({ n: 12, e: 6, cap: 0.02 }, o)); };
  P.spike = function (x, y, z, dx, dy, dz, r, o) { return this.loft([[x, y, z, r], [x + dx * 0.5, y + dy * 0.5, z + dz * 0.5, r * 0.62], [x + dx, y + dy, z + dz, r * 0.06]], Object.assign({ n: 5, tube: true, cap: 0.1 }, o)); };
  // voile double face : grille de points [[x,y,z],...] par rangées
  P.sheet = function (rows, o) {
    var self = this; [1, -1].forEach(function (s) {
      var id = rows.map(function (r, i) { return r.map(function (p, j) { return self.vert(p[0], p[1], p[2] + s * 0.004, typeof o.c === 'function' ? o.c(i, j) : o.c, typeof o.b === 'function' ? o.b(p[0], p[1], p[2], i, j) : o.b, o.t, o.g); }); });
      for (var i = 0; i < id.length - 1; i++) for (var j = 0; j < id[i].length - 1; j++) { var a = id[i][j], b = id[i][j + 1], c = id[i + 1][j], d = id[i + 1][j + 1]; if (s > 0) self.I.push(a, b, c, b, d, c); else self.I.push(a, c, b, b, c, d); }
    }); return this;
  };
  // touffes de poils plantées sur un ellipsoïde
  P.tufts = function (rnd, n, cx, cy, cz, rx, ry, rz, len, r, dir, o) {
    for (var i = 0; i < n * 1.9; i++) {
      var a = rnd(0, TAU), h = rnd(-1, 1), q = Math.sqrt(1 - h * h), nx = Math.cos(a) * q, ny = h, nz = Math.sin(a) * q, l = len * rnd(0.6, 1.25), k = r * rnd(0.6, 1.05);
      if (o.keep && !o.keep(nx, ny, nz)) continue;
      var dn = dir[0] * nx + dir[1] * ny + dir[2] * nz, dx = dir[0] - nx * dn * 0.9 + nx * 0.2 + rnd(-0.12, 0.12), dy = dir[1] - ny * dn * 0.9 + ny * 0.2 + rnd(-0.12, 0.12), dz = dir[2] - nz * dn * 0.9 + nz * 0.2, d = Math.hypot(dx, dy, dz) || 1; dx *= l / d; dy *= l / d; dz *= l / d;
      var x = cx + nx * rx * 0.97, y = cy + ny * ry * 0.97, z = cz + nz * rz * 0.97; // la mèche part de la peau, s'en écarte puis retombe
      this.loft([[x, y, z, k * 0.9], [x + dx * 0.45 + nx * l * 0.1, y + dy * 0.45 + ny * l * 0.1, z + dz * 0.45 + nz * l * 0.1, k * 0.8], [x + dx, y + dy, z + dz, k * 0.05]], Object.assign({}, o, { n: 4, tube: true, cap: 0.1, c: VS.shade(o.c, rnd(0.82, 1.14)) }));
    }
    return this;
  };
  P.finish = function () {
    var g = new T.BufferGeometry(), n = this.P.length / 3;
    g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setIndex(n > 65535 ? new T.Uint32BufferAttribute(this.I, 1) : new T.Uint16BufferAttribute(this.I, 1)); g.computeVertexNormals();
    var N = g.attributes.normal; // ombre douce peinte : dessous plus sombres, dessus éclairés
    for (var i = 0; i < n; i++) { var f = 0.88 + 0.15 * N.getY(i); if (this.K[i * 2 + 1] > 0) f = 1; this.C[i * 3] *= f; this.C[i * 3 + 1] *= f; this.C[i * 3 + 2] *= f; }
    g.setAttribute('color', new T.Float32BufferAttribute(this.C, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(this.K, 2));
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.SI, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(this.SW, 4));
    return g;
  };
  VS.Sculpt = Sculpt;

  // ---------- matière unique : grain de peau, tissage, poils, métal, écailles, pelage tacheté ----------
  var HEAD = 'varying vec2 vK; varying vec3 vR;\n' +
    'float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\n' +
    'float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }\n' +
    'float cell(vec3 x){ vec3 i = floor(x), f = fract(x); float d = 9.0; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) for (int c = -1; c < 2; c++) { vec3 g = vec3(float(a), float(b), float(c)); vec3 o = vec3(h31(i + g), h31(i + g + 7.3), h31(i + g + 13.7)); vec3 r = g + 0.15 + o * 0.7 - f; d = min(d, dot(r, r)); } return sqrt(d); }\n';
  function patch(sh) {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aK; varying vec2 vK; varying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK; vR = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat kind = floor(vK.x + 0.5), hgt = 0.0, rgh = 0.86, amp = 0.0; float px = length(fwidth(vR));\n' +
        'if (kind < 0.5) { float a = vn(vR * 26.0), b = vn(vR * 90.0); diffuseColor.rgb *= 0.92 + a * 0.16; diffuseColor.r *= 1.0 + (a - 0.5) * 0.1; hgt = a * 0.35 + b * 0.65; amp = 0.0011; rgh = 0.6; }\n' +
        'else if (kind < 1.5 || kind > 7.5 && kind < 8.5) { float a = vn(vR * vec3(30.0, 11.0, 30.0)), f = clamp(1.0 - px * 160.0, 0.0, 1.0); float wv = sin(vR.x * 520.0 + vR.z * 520.0) * sin(vR.y * 520.0); diffuseColor.rgb *= 0.84 + a * 0.28 + wv * 0.07 * f; hgt = a; amp = 0.012; rgh = 0.95;\n' +
        '  if (kind > 7.5) { float q = step(0.5, fract(vR.y * 9.0)) + step(0.5, fract((vR.x + vR.z) * 9.0)); diffuseColor.rgb *= 1.12 - q * 0.33; } }\n' +
        'else if (kind < 2.5 || kind > 5.5 && kind < 6.5) { float a = vn(vR * vec3(70.0, 16.0, 38.0)), b = vn(vR * vec3(150.0, 30.0, 70.0)); diffuseColor.rgb *= 0.68 + a * 0.42 + b * 0.22; hgt = a * 0.6 + b * 0.4; amp = 0.01; rgh = 0.9;\n' +
        '  if (kind > 5.5) { float c = cell(vR * 11.0 + vn(vR * 9.0) * 0.5); float ring = smoothstep(0.5, 0.42, c) * smoothstep(0.17, 0.27, c); diffuseColor.rgb *= mix(1.0, 0.24, ring) * mix(1.0, 0.72, smoothstep(0.24, 0.12, c)); } }\n' +
        'else if (kind < 3.5) { float a = vn(vR * vec3(60.0, 60.0, 60.0)), b = vn(vR * vec3(9.0, 200.0, 9.0)); diffuseColor.rgb *= 0.78 + a * 0.24 + b * 0.16; hgt = a; amp = 0.003; rgh = 0.26 + a * 0.25; }\n' +
        'else if (kind < 4.5) { float a = vn(vR * vec3(44.0, 14.0, 44.0)), b = vn(vR * 120.0); diffuseColor.rgb *= 0.74 + a * 0.36 + b * 0.12; hgt = a; amp = 0.008; rgh = 0.6; }\n' +
        'else if (kind < 5.5) { float c = cell(vR * 17.0), a = vn(vR * 34.0); diffuseColor.rgb *= 0.66 + smoothstep(0.75, 0.1, c) * 0.36 + a * 0.2; hgt = -c * 0.9 + a * 0.3; amp = 0.014; rgh = 0.72; }\n' +
        'else if (kind < 7.5) { float a = vn(vR * 5.0), b = vn(vR * 13.0 + 4.0); vec3 neb = mix(vec3(0.07, 0.03, 0.2), vec3(0.5, 0.12, 0.62), smoothstep(0.35, 0.8, a)); neb = mix(neb, vec3(0.1, 0.55, 0.75), smoothstep(0.55, 0.9, b) * 0.7); diffuseColor.rgb = mix(diffuseColor.rgb, neb, 0.8); rgh = 0.35; }\n' +
        'else { float a = vn(vR * vec3(14.0, 14.0, 4.0)), b = vn(vR * vec3(60.0, 22.0, 20.0)); diffuseColor.rgb *= 0.68 + a * 0.4 + b * 0.2; hgt = b; amp = 0.01; rgh = 0.7; }\n')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rgh;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float k = amp * clamp(1.0 - px * 28.0, 0.0, 1.0); vec2 dH = vec2(dFdx(hgt), dFdy(hgt)) * k; vec3 sp = -vViewPosition, sx = dFdx(sp), sy = dFdy(sp); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float dt = dot(sx, R1); if (abs(dt) > 1e-12) normal = normalize(abs(dt) * normal - sign(dt) * (dH.x * R1 + dH.y * R2)); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vK.y * 1.25;\n{ float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); totalEmissiveRadiance += (diffuseColor.rgb * 0.45 + vec3(0.05, 0.06, 0.08)) * rim * 0.55; if (kind > 6.5 && kind < 7.5) { float s = smoothstep(0.2, 0.05, cell(vR * 15.0)); totalEmissiveRadiance += vec3(0.75, 0.85, 1.0) * s + diffuseColor.rgb * 0.35 + vec3(0.9, 0.35, 1.0) * rim * 0.8; } }');
  }
  function mk(skin, hurt) { var m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, skinning: skin, emissive: hurt ? 0x6a1c10 : 0 }); m.onBeforeCompile = patch; return m; }
  VS.bodyMat = mk(true); VS.bodyHurt = mk(true, true); VS.propMat = mk(false); VS.propHurt = mk(false, true);
  // objet rigide sculpté (armes, outils), mis en cache
  var props = {};
  VS.prop = function (key, build) { if (!props[key]) { var s = new Sculpt({ o: 0 }); build(s); props[key] = s.finish(); } var m = new T.Mesh(props[key], VS.propMat); m.castShadow = true; m.receiveShadow = true; return m; };
})();
