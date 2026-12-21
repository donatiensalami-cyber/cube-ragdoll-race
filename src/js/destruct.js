// Destructible map: every static block of a level (Kit.solid) can turn into real physics chunks.
// - collapse(f): the self-destruct front; everything behind route progress f breaks and falls, decor behind it vanishes
// - blast(x,y,z,r,force,o): power-ups / charges break the blocks they hit and throw the loose debris around
// API: Destruct.attach(R) once per race, Destruct.step(dt), Destruct.collapse(f), Destruct.blast(...), Destruct.reset()
(function () {
  var D = null, MAX_DEBRIS = 70;

  function attach(R) {
    if (D && D.R === R) return D;
    reset();
    var L = R && R.lvl; if (!L || !L.solids || !L.kitT) return null;
    var T = L.kitT.T;
    D = { R: R, L: L, T: T, world: R.ctx.world, scene: R.ctx.scene, debris: [], mats: {}, geo: new T.BoxGeometry(1, 1, 1), grid: null, tris: null, solidsPr: null };
    // remember each solid's world centre + orientation (the bodies already hold them) and its volume
    // blocks you walk on (the course floor, steps, platforms) are protected from blasts: only the self-destruct takes them
    var WP = (L.walkPts || []).map(function (q) { return { x: q.x, y: q.y, z: q.z }; }).concat((L.route || []).map(function (q) { return { x: q.x, y: (q.y || 0) - 2, z: q.z }; })), C = window.CANNON, inv = new C.Quaternion(), lv = new C.Vec3();
    L.solids.forEach(function (s) { s.vol = s.size[0] * s.size[1] * s.size[2]; s.broken = false; s.walk = false;
      var b = s.body, hx = s.size[0] / 2, hy = s.size[1] / 2, hz = s.size[2] / 2, R0 = Math.max(hx, hz) + 1; b.quaternion.conjugate(inv);
      for (var i = 0; i < WP.length && !s.walk; i++) { var q = WP[i]; if (Math.abs(q.x - b.position.x) > R0 || Math.abs(q.z - b.position.z) > R0) continue;
        inv.vmult(new C.Vec3(q.x - b.position.x, q.y - b.position.y, q.z - b.position.z), lv);
        if (Math.abs(lv.x) <= hx + 0.4 && Math.abs(lv.z) <= hz + 0.4 && lv.y > hy - 1.2 && lv.y < hy + 1.4) s.walk = true; } });
    return D;
  }
  function reset() {
    if (!D) return;
    D.debris.forEach(function (d) { killChunk(d); });
    for (var k in D.mats) D.mats[k].dispose();
    D.geo.dispose(); D = null;
  }
  function mat(color, tex) {
    var key = color + '|' + (tex || ''); if (D.mats[key]) return D.mats[key];
    var o = { color: color == null ? 0xffffff : color }; if (tex) { try { o.map = D.L.kitT.tex(tex); } catch (e) { } }
    return (D.mats[key] = new D.T.MeshLambertMaterial(o));
  }
  function killChunk(d) {
    if (d.dead) return; d.dead = true;
    try { D.world.removeBody(d.body); } catch (e) { }
    if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
  }
  // hide the batched triangles of one block (its visual lives inside a merged mesh)
  function hideRanges(s) {
    s.ranges.forEach(function (r) {
      var m = r.b.mesh; if (!m) return; var a = m.geometry.attributes.position, arr = a.array;
      for (var i = r.start; i < r.start + r.count; i++) { arr[i * 3] = 0; arr[i * 3 + 1] = -1e4; arr[i * 3 + 2] = 0; }
      a.needsUpdate = true;
    });
  }
  // break one block into chunks (at most maxN), each a dynamic box that keeps the block's colour and texture
  function breakSolid(s, push, maxN) {
    if (s.broken) return; s.broken = true;
    var b = s.body; try { D.world.removeBody(b); } catch (e) { }
    if (s.inv) return;
    hideRanges(s);
    var C = window.CANNON, T = D.T, sz = s.size;
    var nx = Math.max(1, Math.min(4, Math.round(sz[0] / 2.4))), ny = Math.max(1, Math.min(2, Math.round(sz[1] / 1.4))), nz = Math.max(1, Math.min(4, Math.round(sz[2] / 2.4)));
    maxN = maxN || 10; while (nx * ny * nz > maxN) { if (nx >= nz && nx > 1) nx--; else if (nz > 1) nz--; else if (ny > 1) ny--; else break; }
    var cx = sz[0] / nx, cy = sz[1] / ny, cz = sz[2] / nz, q = b.quaternion, p = b.position;
    var room = MAX_DEBRIS - D.debris.length; if (room < nx * ny * nz) { D.debris.splice(0, nx * ny * nz - room).forEach(killChunk); }
    for (var ix = 0; ix < nx; ix++) for (var iy = 0; iy < ny; iy++) for (var iz = 0; iz < nz; iz++) {
      var lx = -sz[0] / 2 + cx * (ix + 0.5), ly = -sz[1] / 2 + cy * (iy + 0.5), lz = -sz[2] / 2 + cz * (iz + 0.5);
      var wv = q.vmult(new C.Vec3(lx, ly, lz)), w = cx * 0.97, h = cy * 0.97, d = cz * 0.97;
      var body = new C.Body({ mass: Math.max(2, Math.min(60, w * h * d * 6)) });
      body.addShape(new C.Box(new C.Vec3(w / 2, h / 2, d / 2)));
      body.position.set(p.x + wv.x, p.y + wv.y, p.z + wv.z); body.quaternion.copy(q);
      body.linearDamping = 0.04; body.angularDamping = 0.12; body.collisionFilterGroup = 1; body.collisionFilterMask = -1;
      var r = Math.random;
      body.velocity.set((push ? push.x : 0) + (r() - 0.5) * 2.5, (push ? push.y : 0) + r() * 1.5, (push ? push.z : 0) + (r() - 0.5) * 2.5);
      body.angularVelocity.set((r() - 0.5) * 3, (r() - 0.5) * 3, (r() - 0.5) * 3);
      D.world.addBody(body);
      var mesh = new T.Mesh(D.geo, mat(s.color, s.tex)); mesh.scale.set(w, h, d); mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.noCamBlock = true;
      D.scene.add(mesh);
      D.debris.push({ body: body, mesh: mesh, age: 0 });
    }
  }
  function step(dt) {
    if (!D) return;
    for (var i = D.debris.length - 1; i >= 0; i--) {
      var d = D.debris[i], b = d.body; d.age += dt;
      if (b.position.y < -70 || d.age > 14) { killChunk(d); D.debris.splice(i, 1); continue; }
      if (d.frozen) continue;
      var v = b.velocity; if (d.age > 2.5 && (d.age > 7 || v.x * v.x + v.y * v.y + v.z * v.z < 1.5)) { d.frozen = true; try { D.world.removeBody(b); } catch (e) { } } // settled: physics off, stays as decor
      d.mesh.position.set(b.position.x, b.position.y, b.position.z); d.mesh.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    }
  }
  // blast: break blocks in range (up to maxVol in volume: god powers break a lot, a punch only crates), throw debris
  function blast(x, y, z, r, force, o) {
    var R = window.__game && window.__game.race; if (!attach(R)) return 0; o = o || {}; var n = 0, maxVol = o.maxVol == null ? 20 : o.maxVol;
    D.L.solids.forEach(function (s) {
      if (s.broken || s.walk || s.vol > maxVol || n >= (o.maxN || 14)) return; var p = s.body.position, half = Math.max(s.size[0], s.size[1], s.size[2]) * 0.5;
      var dx = p.x - x, dy = p.y - y, dz = p.z - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d - half * 0.6 > r) return; var k = force * Math.max(0.3, 1 - d / (r + half)), iv = 1 / (d || 1);
      breakSolid(s, { x: dx * iv * k, y: Math.abs(dy * iv * k) * 0.5 + k * 0.45, z: dz * iv * k }, o.chunks || 8); n++;
    });
    D.debris.forEach(function (d) { if (d.frozen) return; var b = d.body, dx = b.position.x - x, dy = b.position.y - y, dz = b.position.z - z, dd = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dd > r * 1.3) return; var k = force * (1 - dd / (r * 1.3)), iv = 1 / (dd || 1); b.velocity.x += dx * iv * k; b.velocity.y += k * 0.6; b.velocity.z += dz * iv * k; b.angularVelocity.x += (Math.random() - 0.5) * k; b.angularVelocity.z += (Math.random() - 0.5) * k; if (b.wakeUp) b.wakeUp(); });
    return n;
  }

  // ---------- route progress lookup (grid of route segments) ----------
  function buildGrid(rt) {
    var G = { cell: 14, m: {} }, pad = 20;
    for (var i = 0; i < rt.length - 1; i++) {
      var a = rt[i], b = rt[i + 1], x0 = Math.floor((Math.min(a.x, b.x) - pad) / G.cell), x1 = Math.floor((Math.max(a.x, b.x) + pad) / G.cell), z0 = Math.floor((Math.min(a.z, b.z) - pad) / G.cell), z1 = Math.floor((Math.max(a.z, b.z) + pad) / G.cell);
      for (var gx = x0; gx <= x1; gx++) for (var gz = z0; gz <= z1; gz++) { var k = gx + ',' + gz; (G.m[k] || (G.m[k] = [])).push(i); }
    }
    G.rt = rt; return G;
  }
  function prog(G, x, y, z) {
    var l = G.m[Math.floor(x / G.cell) + ',' + Math.floor(z / G.cell)]; if (!l) return Infinity;
    var rt = G.rt, best = 1e9, pr = Infinity;
    for (var j = 0; j < l.length; j++) { var i = l[j], a = rt[i], b = rt[i + 1], abx = b.x - a.x, aby = (b.y || 0) - (a.y || 0), abz = b.z - a.z, L2 = abx * abx + aby * aby + abz * abz || 1;
      var u = Math.max(0, Math.min(1, ((x - a.x) * abx + (y - (a.y || 0)) * aby + (z - a.z) * abz) / L2)), px = a.x + abx * u - x, py = (a.y || 0) + aby * u - y, pz = a.z + abz * u - z, d = px * px + py * py * 0.3 + pz * pz;
      if (d < best) { best = d; pr = i + u; } }
    return best < 26 * 26 ? pr : Infinity;
  }
  // set up the collapse: progress of every block and of every batched triangle (sorted, so the front just walks a pointer)
  function collapseInit(rt) {
    var R = window.__game && window.__game.race; if (!attach(R) || D.grid) return; D.grid = buildGrid(rt);
    D.L.solids.forEach(function (s) { var p = s.body.position; s.pr = prog(D.grid, p.x, p.y, p.z); });
    D.solidsOrd = D.L.solids.filter(function (s) { return isFinite(s.pr); }).sort(function (a, b) { return a.pr - b.pr; }); D.sPtr = 0;
    D.tris = [];
    D.L.root.traverse(function (m) {
      if (!m.isMesh || !m.name || m.name.indexOf('batch-') !== 0 || m.userData.kind === 'far') return;
      var a = m.geometry.attributes.position, arr = a.array, nt = a.count / 3, pr = new Float32Array(nt), ord = [];
      for (var t = 0; t < nt; t++) { var o = t * 9, cx = (arr[o] + arr[o + 3] + arr[o + 6]) / 3, cy = (arr[o + 1] + arr[o + 4] + arr[o + 7]) / 3, cz = (arr[o + 2] + arr[o + 5] + arr[o + 8]) / 3; pr[t] = prog(D.grid, cx, cy, cz); if (isFinite(pr[t])) ord.push(t); }
      ord.sort(function (x, y) { return pr[x] - pr[y]; });
      D.tris.push({ m: m, pr: pr, ord: ord, ptr: 0 });
    });
  }
  // the front reached route progress f: blocks behind it break and fall, everything else behind it is swallowed
  function collapse(f, budget, silent) {
    if (!D || !D.grid) return; budget = budget || 10; var did = 0;
    while (D.sPtr < D.solidsOrd.length && D.solidsOrd[D.sPtr].pr < f + 0.25 && (silent || did < budget)) { var s = D.solidsOrd[D.sPtr++]; if (s.broken) continue;
      if (silent) { s.broken = true; try { D.world.removeBody(s.body); } catch (e) { } hideRanges(s); } else { breakSolid(s, { x: 0, y: -1 - Math.random() * 2, z: 0 }, 6); did++; } }
    D.tris.forEach(function (T) {
      var a = T.m.geometry.attributes.position, arr = a.array, ch = false;
      while (T.ptr < T.ord.length && T.pr[T.ord[T.ptr]] < f - 0.6) { var o = T.ord[T.ptr++] * 9; for (var k = 0; k < 9; k += 3) { arr[o + k] = 0; arr[o + k + 1] = -1e4; arr[o + k + 2] = 0; } ch = true; }
      if (ch) a.needsUpdate = true;
    });
  }
  window.Destruct = { attach: attach, reset: reset, step: step, blast: blast, collapseInit: collapseInit, collapse: collapse, count: function () { return D ? D.debris.length : 0; } };
})();
