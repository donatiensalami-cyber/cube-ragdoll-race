// Cube Ragdoll Race — solo opponents. Real physics rigs driven by a route-following AI (port of the test bot):
// aim at the next route gate, jump over gaps/steps, use boost & kicker pads, sidestep when stuck, respawn on falls,
// punch the player when close. API: Bots.spawn(R, n) ; Bots.step(R, dt, t) ; Bots.sync(t, cam) ; Bots.list() ; Bots.dispose()
(function () {
  'use strict';
  var list = [], ray = null;
  var NAMES = ['Kévin', 'Yasmine', 'Le Voisin', 'Bryan', 'Chloé', 'Moussa', 'Tata Josie', 'DJ Funky'];
  var COLORS = [0xff2bd6, 0x3fe0ff, 0x7dff6a, 0xffd23f, 0x8a5cff, 0xff6a13];
  function toL(g, x, z) { var y = g.yaw || 0, c = Math.cos(y), s = Math.sin(y), dx = x - g.x, dz = z - g.z; return [dx * c - dz * s, dx * s + dz * c]; }
  function across(g) { return Math.abs(Math.sin(g.yaw || 0)) > 0.5 ? g.d : g.w; }
  function rnd(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function spawn(R, n, opts) {
    dispose(); opts = opts || {};
    ray = new CANNON.RaycastResult();
    var lvl = R.lvl, sp = lvl.spawn || { x: 0, y: 0, z: 0 }, yaw = sp.yaw || 0, offs = [-3, 3, -1.6, 1.6];
    var pick = rnd((opts.seed || 1) >>> 0), names = NAMES.slice().sort(function () { return pick() - 0.5; });
    if (opts.names) names = opts.names.concat(names);
    for (var i = 0; i < n; i++) {
      var ox = offs[i % offs.length], oz = i >= 2 ? -1.8 : 0;
      var s = { x: sp.x + ox * Math.cos(yaw) - oz * Math.sin(yaw), y: sp.y, z: sp.z - ox * Math.sin(yaw) - oz * Math.cos(yaw) };
      var look = window.Rig.normLook ? null : null;
      var rig = Rig.createLocal(R.ctx, { color: opts.colors && opts.colors[i] != null ? opts.colors[i] : COLORS[i % COLORS.length], name: names[i], seedKey: 'bot' + i + names[i], spawn: s, yaw: yaw });
      rig.ladders = lvl.ladders || [];
      list.push({ id: 'bot' + i, name: names[i], color: COLORS[i % COLORS.length], rig: rig, rng: rnd(((opts.seed || 1) * 31 + i * 977) >>> 0),
        skill: 0.86 + 0.14 * ((i * 0.37 + (opts.seed || 1) * 0.13) % 1), cpIdx: -1, lastCp: -1, respawn: { x: s.x, y: s.y, z: s.z, yaw: yaw },
        prev: null, holdJump: 0, waitT: 0, stuckT: 0, sideT: 0, sideDir: 1, downT: 0, gateT: 0, gateSeen: -9, startP: null, padCd: {}, boostCd: 0, punchCd: 2 + i, finished: null, delay: 0.15 + i * 0.25 });
    }
    return list;
  }
  function groundAt(world, x, y, z) {
    ray.reset();
    world.raycastClosest(new CANNON.Vec3(x, y + 0.5, z), new CANNON.Vec3(x, y - 4, z), { collisionFilterMask: 1, skipBackfaces: true }, ray);
    return ray.hasHit ? ray.hitPointWorld.y : null;
  }
  function step(R, dt, t) {
    if (!list.length) return;
    var lvl = R.lvl, cps = lvl.route || lvl.checkpoints, world = R.ctx.world, pads = (lvl.kit && lvl.kit.pads) || [];
    list.forEach(function (b) {
      var rig = b.rig, p = rig.position();
      if (b.finished != null) { rig.update({ moveX: 0, moveZ: 0, jump: false, jumpHeld: false }, dt, t); return; }
      var target = b.cpIdx + 1 < cps.length ? cps[b.cpIdx + 1] : lvl.finish;
      var ty = target.yaw || 0, c = Math.cos(ty), s = Math.sin(ty), Fx = s, Fz = c, Rx = c, Rz = -s;
      var L = toL(target, p.x, p.z), startP = b.startP; b.startP = { tgt: target, z: L[1], px: p.x, pz: p.z };
      var tx = -L[0], tz = target.wp ? Math.max(1.0, 0.8 - L[1]) : Math.max(2.5, 3 - L[1]);
      if (Math.abs(tx) > 1.2 && tz > 2.5) tz = Math.max(2.5, Math.min(tz, Math.abs(tx) * 1.2));
      var len = Math.hypot(tx, tz), ux = tx / len, uz = tz / len, mvx = ux * Rx + uz * Fx, mvz = ux * Rz + uz * Fz;
      var inp = { moveX: mvx * b.skill, moveZ: mvz * b.skill, jump: false, jumpHeld: b.holdJump > 0, punch: false };
      if (b.sideT > 0) { b.sideT -= dt; inp.moveX = b.sideDir * 0.9 * Rx + 0.3 * Fx; inp.moveZ = b.sideDir * 0.9 * Rz + 0.3 * Fz; }
      if (t < b.delay) { inp.moveX = 0; inp.moveZ = 0; }
      if (b.holdJump > 0) b.holdJump -= dt;
      if (b.boostCd > 0) b.boostCd -= dt;
      if (rig.knocked > 0) { inp.moveX = 0; inp.moveZ = 0; inp.jumpHeld = false; b.holdJump = 0; }
      else if (rig.grounded && t >= b.delay) {
        var gy = p.y - 0.95, landD = null;
        var ahead = groundAt(world, p.x + mvx * 1.6, p.y, p.z + mvz * 1.6);
        var need = ahead == null || ahead < gy - 0.6 || ahead > gy + 0.6;
        if (need && ahead != null && ahead < gy - 0.6 && ahead > gy - 3.2) need = false;
        if (need && (ahead == null || ahead < gy - 0.6)) {
          var land = false;
          for (var dd = 2.0; dd <= 7.6; dd += 0.4) { var g2 = groundAt(world, p.x + mvx * dd, p.y + 1, p.z + mvz * dd); if (g2 != null && g2 > gy - 1.2 && g2 < gy + 1.4) { land = true; landD = dd; break; } }
          if (!land && b.waitT < 4) { inp.moveX = 0; inp.moveZ = 0; need = false; b.waitT += dt; }
        } else b.waitT = 0;
        if (need) { var big = landD == null || landD > 3.7 || (ahead != null && ahead > gy + 0.6); inp.jump = true; inp.jumpHeld = big; b.holdJump = big ? 0.25 : 0; b.waitT = 0; }
        var adv = startP && startP.tgt === target ? Math.max(L[1] - startP.z, Math.hypot(p.x - startP.px, p.z - startP.pz) * 0.5) : 1;
        if (b.waitT === 0 && adv < 0.5 * dt) { b.stuckT += dt; if (b.stuckT > 1.2) { inp.jump = true; inp.jumpHeld = true; b.holdJump = 0.25; b.stuckT = 0; b.sideT = 0.8; b.sideDir = b.rng() < 0.5 ? -1 : 1; } } else b.stuckT = 0;
      }
      // punch the player when right next to them (not too often)
      b.punchCd -= dt;
      if (R.rig && b.punchCd <= 0 && rig.knocked <= 0 && t > 3) {
        var me = R.rig.chestPosition(), cb = rig.chestPosition(), dx = me.x - cb.x, dz = me.z - cb.z, d = Math.hypot(dx, dz);
        if (d < 1.3 && Math.abs(me.y - cb.y) < 1) {
          b.punchCd = 1.6 + b.rng() * 2.5; inp.punch = true; b.punchAt = t + 0.18; b.punchDir = { x: dx / d, z: dz / d };
        }
      }
      if (b.punchAt && t >= b.punchAt) {
        b.punchAt = null;
        var me2 = R.rig.chestPosition(), f = rig.fistPosition ? rig.fistPosition() : rig.chestPosition(), ex = me2.x - f.x, ey = me2.y - f.y, ez = me2.z - f.z;
        if (ex * ex + ey * ey + ez * ez < 1.0 && window.__botHitMe) window.__botHitMe(b, { x: b.punchDir.x * 8, y: 3.5, z: b.punchDir.z * 8 });
      }
      rig.update(inp, dt, t);
      // pads (own cooldown per bot)
      p = rig.position();
      for (var j = 0; j < pads.length; j++) {
        var pd = pads[j];
        if (p.x < pd.x0 || p.x > pd.x1 || p.z < pd.z0 || p.z > pd.z1 || p.y < pd.y0 || p.y > pd.y1) continue;
        if ((b.padCd[j] || -1) > t || b.boostCd > 0) continue;
        b.padCd[j] = t + 0.7; b.boostCd = 0.35;
        rig.addVel(new CANNON.Vec3(pd.vx, pd.vy, pd.vz)); rig.airT = Math.max(rig.airT || 0, pd.vy > 2 ? 0.25 : 0);
      }
    });
  }
  // after world.step: gates, finish, falls
  function post(R, t) {
    var lvl = R.lvl, cps = lvl.route || lvl.checkpoints;
    list.forEach(function (b) {
      if (b.finished != null) return;
      var rig = b.rig, p = rig.position();
      function crossed(g, pad) {
        var l = toL(g, p.x, p.z), inX = Math.abs(l[0]) < across(g) / 2 + pad + (g.wp ? across(g) / 2 : 0), inY = Math.abs(p.y - g.y) < g.h / 2 + 2;
        var was = b.prev && b.prev[g === lvl.finish ? 'f' : cps.indexOf(g)];
        var inside = !g.wp && Math.abs(p.x - g.x) < g.w / 2 && Math.abs(p.z - g.z) < g.d / 2 && inY;
        return (inX && inY && was != null && was < 0 && l[1] >= 0) || inside;
      }
      var i = b.cpIdx + 1;
      if (i < cps.length && cps[i] !== lvl.finish && crossed(cps[i], 1)) { b.cpIdx = i; if (!cps[i].wp) { b.lastCp = i; b.respawn = { x: cps[i].x, y: cps[i].y - cps[i].h / 2, z: cps[i].z, yaw: cps[i].yaw || 0 }; } }
      if (b.cpIdx >= cps.length - 2 && crossed(lvl.finish, 0.5)) { b.finished = t; if (R.onBotFinish) R.onBotFinish(b, t); return; }
      if (!rig.grounded) b.downT += 1 / 60; else b.downT = 0;
      if (b.cpIdx !== b.gateSeen) { b.gateSeen = b.cpIdx; b.gateT = t; }
      var manual = t - b.gateT > 25; if (manual) b.gateT = t;
      if (manual || p.y < (lvl.killY != null ? lvl.killY : -20) || !isFinite(p.y) || b.downT > 6) {
        b.downT = 0; rig.respawn({ x: b.respawn.x, y: b.respawn.y + 0.1, z: b.respawn.z }, b.respawn.yaw); b.cpIdx = b.lastCp; b.prev = null; return;
      }
      var gates = {}; for (var gi = b.cpIdx + 1; gi < cps.length && gi <= b.cpIdx + 2; gi++) gates[gi] = toL(cps[gi], p.x, p.z)[1];
      gates.f = toL(lvl.finish, p.x, p.z)[1]; b.prev = gates;
    });
  }
  function progress(b, lvl) { // for ranking unfinished bots: gates passed, then distance to next
    var cps = lvl.route || lvl.checkpoints, nx = cps[b.cpIdx + 1] || lvl.finish, p = b.rig.position();
    return (b.cpIdx + 1) * 1000 - Math.hypot(p.x - nx.x, p.z - nx.z);
  }
  function sync(t, cam) { list.forEach(function (b) { b.rig.sync(t, cam); }); }
  function dispose() { list.forEach(function (b) { try { b.rig.dispose(); } catch (e) { } }); list = []; }
  window.Bots = { spawn: spawn, step: step, post: post, sync: sync, dispose: dispose, list: function () { return list; }, progress: progress };
})();
