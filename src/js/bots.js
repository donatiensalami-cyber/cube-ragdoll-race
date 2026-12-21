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

  // personalities, re-rolled every round (Math.random): each one changes how the bot reads the course
  // traits (re-rolled every round): each one is a clear racing style, all of them race to win
  var PERSOS = [
    { k: 'sprint', e: '', label: 'Sprinteur', mk: function (r) { return { skill: 1, spd: 1.07 + r() * 0.02 }; } },
    { k: 'acro', e: '', label: 'Acrobate', mk: function (r) { return { skill: 1, spd: 1.03, acro: true }; } },
    { k: 'teigneux', e: '', label: 'Teigneux', mk: function (r) { return { skill: 1, spd: 1.04, hunt: 3.5, huntMax: 1.2, punchCd: 0.8 + r() * 0.4 }; } },
    { k: 'malin', e: '', label: 'Malin', mk: function (r) { return { skill: 1, spd: 1.03, pads: true }; } },
    { k: 'regulier', e: '', label: 'Régulier', mk: function (r) { return { skill: 1, spd: 1.05 }; } },
    { k: 'cassecou', e: '', label: 'Casse-cou', mk: function (r) { return { skill: 1, spd: 1.09, risky: true, sloppy: 0.12 }; } }
  ];
  function spawn(R, n, opts) {
    dispose(); opts = opts || {};
    ray = new CANNON.RaycastResult();
    var lvl = R.lvl, sp = lvl.spawn || { x: 0, y: 0, z: 0 }, yaw = sp.yaw || 0, offs = [-3, 3, -1.6, 1.6];
    var pick = rnd((opts.seed || 1) >>> 0), names = NAMES.slice().sort(function () { return pick() - 0.5; });
    if (opts.names) names = opts.names.concat(names);
    var persos = PERSOS.slice().sort(function () { return Math.random() - 0.5; });
    for (var i = 0; i < n; i++) {
      var ox = offs[i % offs.length], oz = i >= 2 ? -1.8 : 0;
      var s = { x: sp.x + ox * Math.cos(yaw) - oz * Math.sin(yaw), y: sp.y, z: sp.z - ox * Math.sin(yaw) - oz * Math.cos(yaw) };
      var look = lvl.poorLook ? lvl.poorLook(i) : undefined;
      var rig = Rig.createLocal(R.ctx, { color: opts.colors && opts.colors[i] != null ? opts.colors[i] : COLORS[i % COLORS.length], name: names[i], seedKey: 'bot' + i + names[i], spawn: s, yaw: yaw, look: look });
      rig.ladders = lvl.ladders || [];
      var pz = persos[i % persos.length], P = pz.mk(Math.random); P.k = pz.k; P.e = pz.e; P.label = pz.label;
      list.push({ P: P, idleT: -2 - Math.random() * 4, hopT: 0, swT: 1 + Math.random() * 2, swDir: 0, swLeft: 0, hesT: 0, id: 'bot' + i, name: names[i], color: COLORS[i % COLORS.length], rig: rig, rng: rnd(((opts.seed || 1) * 31 + i * 977) >>> 0),
        skill: P.skill, cpIdx: -1, lastCp: -1, respawn: { x: s.x, y: s.y, z: s.z, yaw: yaw },
        prev: null, holdJump: 0, waitT: 0, stuckT: 0, sideT: 0, sideDir: 1, downT: 0, gateT: 0, gateSeen: -9, startP: null, padCd: {}, boostCd: 0, punchCd: 2 + i, finished: null, delay: 0.15 + i * 0.25 });
    }
    return list;
  }
  var vRay = null;
  function wallDist(world, x, y, z, dx, dz, L) {
    if (!vRay) vRay = new CANNON.RaycastResult(); vRay.reset();
    world.raycastClosest(new CANNON.Vec3(x, y, z), new CANNON.Vec3(x + dx * L, y, z + dz * L), { collisionFilterMask: 1, skipBackfaces: true }, vRay);
    wallDist.body = vRay.hasHit ? vRay.body : null;
    return vRay.hasHit ? vRay.distance : L;
  }
  function moving(body, t) { // kinematic movers are often posed directly: measure how they change
    if (body.mass > 5) return Math.hypot(body.velocity.x, body.velocity.z) > 1.5;
    if (body.type !== CANNON.Body.KINEMATIC) return false;
    var m = body._mv || (body._mv = { t: -9, x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, v: 0 });
    if (t - m.t > 0.08) { var q = body.quaternion, p = body.position, dt = t - m.t;
      m.v = dt < 1 ? (Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z) + (Math.abs(q.x - m.qx) + Math.abs(q.y - m.qy) + Math.abs(q.z - m.qz)) * 4) / dt : 0;
      m.vx = dt < 1 ? (p.x - m.x) / dt : 0; m.vz = dt < 1 ? (p.z - m.z) / dt : 0;
      m.t = t; m.x = p.x; m.y = p.y; m.z = p.z; m.qx = q.x; m.qy = q.y; m.qz = q.z; }
    return m.v > 0.6;
  }
  function inBox(L, x, y, z) { if (!L) return false; for (var i = 0; i < L.length; i++) { var a = L[i]; if (x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1 && y > a.y0 - 1 && y < a.y1 + 1) return true; } return false; }
  // simulated sight: a fan of rays (chest + knee height) and ground probes; picks the clearest heading near the route
  var FAN = [0, 0.28, -0.28, 0.55, -0.55, 0.9, -0.9];
  function vision(b, rig, world, lvl, mx, mz, t) {
    if (b.visT > t) return b.visA || 0;
    b.visT = t + 0.1;
    var p = rig.position(), gy = p.y - 0.95, P = b.P, best = 0, bs = -1e9, kit = lvl.kit || {};
    var voidAhead = groundAt(world, p.x + mx * 2.5, p.y, p.z + mz * 2.5) == null;
    for (var i = 0; i < FAN.length; i++) {
      var a = FAN[i], ca = Math.cos(a), sa = Math.sin(a), dx = mx * ca + mz * sa, dz = -mx * sa + mz * ca;
      var sc = ca - Math.abs(a - (b.visA || 0)) * 0.12;
      var dc = wallDist(world, p.x, p.y + 0.35, p.z, dx, dz, 3.2), hb = wallDist.body, dk = wallDist(world, p.x, p.y - 0.55, p.z, dx, dz, 2.4);
      if (i === 0) b.danger = !!(hb && dc < 3 && moving(hb, t));
      if (dc < 3.2) sc -= (3.2 - dc) / 3.2 * 2.6; else if (dk < 2.4) sc -= 0.25;
      if (!voidAhead) { var g1 = groundAt(world, p.x + dx * 2, p.y, p.z + dz * 2), g2 = groundAt(world, p.x + dx * 3.6, p.y, p.z + dz * 3.6); if (g1 == null || g1 < gy - 2.5) sc -= 1.4; if (g2 == null || g2 < gy - 2.5) sc -= 0.7; }
      var qx = p.x + dx * 2.6, qz = p.z + dz * 2.6;
      if (!P.risky && inBox(kit.slows, qx, gy, qz)) sc -= 0.9;
      if (P.pads && inBox(kit.pads, qx, gy, qz)) sc += 0.6;
      if (sc > bs) { bs = sc; best = a; }
    }
    // incoming threats (rolling balls, sliders): sidestep out of their path instead of waiting
    var kin = lvl._kin || (lvl._kin = world.bodies.filter(function (o) { return o.type === CANNON.Body.KINEMATIC; }));
    b.dodge = 0;
    for (var j = 0; j < kin.length; j++) { var o = kin[j], ox = o.position.x - p.x, oz = o.position.z - p.z, oy = o.position.y - p.y;
      if (Math.abs(oy) > 3 || ox * ox + oz * oz > 196 || ox * mx + oz * mz < -0.5) continue;
      moving(o, t); var mv = o._mv; if (!mv) continue;
      var appr = -(mv.vx * ox + mv.vz * oz) / (Math.hypot(ox, oz) + 0.01); if (appr < 1.2) continue;
      var lat = ox * mz - oz * mx; // obstacle offset along the bot's right axis
      if (Math.abs(lat) < 2.2) { b.dodge = lat > 0 ? -1 : 1; break; } }
    b.visA = (b.visA || 0) + (best - (b.visA || 0)) * 0.6;
    return b.visA;
  }
  // the local player's progress on the same scale as progress() (for the rubber band)
  function meProgress(lvl, p) {
    var cps = lvl.route || lvl.checkpoints; if (!cps || !cps.length) return null;
    var bi = 0, bd = 1e18; for (var i = 0; i < cps.length; i++) { var g = cps[i], d = (g.x - p.x) * (g.x - p.x) + (g.y - p.y) * (g.y - p.y) * 4 + (g.z - p.z) * (g.z - p.z); if (d < bd) { bd = d; bi = i; } }
    var idx = toL(cps[bi], p.x, p.z)[1] >= 0 ? bi : bi - 1, nx = cps[idx + 1] || lvl.finish;
    return (idx + 1) * 1000 - Math.hypot(p.x - nx.x, p.z - nx.z);
  }
  function groundAt(world, x, y, z) {
    ray.reset();
    world.raycastClosest(new CANNON.Vec3(x, y + 0.5, z), new CANNON.Vec3(x, y - 4, z), { collisionFilterMask: 1, skipBackfaces: true }, ray);
    return ray.hasHit ? ray.hitPointWorld.y : null;
  }
  var b0Rb;
  function step(R, dt, t) {
    if (!list.length) return;
    if (R.mode === 'zones' && window.Zones) { Zones.botStep(R, list, dt, t); return; }
    if (R.lvl && R.lvl.botStep) { R.lvl.botStep(R, list, dt, t); return; }
    var lvl = R.lvl, cps = lvl.route || lvl.checkpoints, world = R.ctx.world, pads = (lvl.kit && lvl.kit.pads) || [];
    var meRig = R.rig && !R.spec ? R.rig : null;
    if (!(b0Rb = step.rbT) || t - b0Rb > 0.5) { step.rbT = t;
      var prs = list.filter(function (o) { return o.finished == null; }).map(function (o) { return progress(o, lvl); }), top = Math.max.apply(null, prs.concat([-1e9]));
      var mp = meRig && !R.finished ? meProgress(lvl, meRig.position()) : null;
      list.forEach(function (o) { if (o.finished != null) return; var pr = progress(o, lvl);
        if (mp != null) { var d = pr - mp; o.rb = d > 2500 ? 0.88 : d > 900 ? 0.95 : d > -400 ? 1.02 : Math.min(1.2, 1.04 - d / 9000); }
        else { var gap = top - pr; o.rb = gap < 3 ? 0.97 : Math.min(1.12, 1 + gap / 6000); } });
    }
    // rhythm mode: bots play the beat too (with mistakes): on-beat hops give a speed combo, a clean drop gives wings
    var RZ = window.__rhythmZone;
    if (false && R.rhythm && RZ && t > 0.3) { // beat mechanic removed (rhythm mode = speed + pads + slipstream)
      var zn = RZ(t).n, bn = Math.floor(t * R.bpm / 60 + 0.12);
      list.forEach(function (o) {
        if (o.finished != null) return;
        if (o.acc == null) o.acc = 0.55 + Math.random() * 0.35;
        if (zn !== 'drop') { o.dropHits = 0; o.dropMiss = 0; o.winged = false; o.combo = 0; o.lastBn = bn; return; }
        if (o.lastBn == null) o.lastBn = bn;
        if (bn > o.lastBn) {
          o.lastBn = bn;
          if (Math.random() < 0.8) { // tries this beat
            if (Math.random() < o.acc) {
              o.combo = (o.combo || 0) + 1; o.dropHits = (o.dropHits || 0) + 1; o.beatT = t + 1.6; o.beatJump = true;
              var f = o.rig.forward(), kick = 1.2 * Math.pow(Math.min(o.combo, 8), 0.75); o.rig.addVel(new CANNON.Vec3(f.x * kick, 0, f.z * kick));
              if (o.dropHits >= 16 && (o.dropMiss || 0) <= 3 && !o.winged) {
                o.winged = true; o.wingsT = 10; R.auras[o.id] = { k: 'wings', until: t + 10 }; o.rig.addVel(new CANNON.Vec3(f.x * 10, 7, f.z * 10));
                if (window.__botWings) window.__botWings(o);
              }
            } else { o.combo = 0; o.dropMiss = (o.dropMiss || 0) + 1; o.penT = t + 0.9; o.beatT = 0; }
          }
        }
      });
    }
    list.forEach(function (o) {
      var rh = (o.wingsT > 0 ? 2 : 1) * (o.draftUntil > t ? 1.35 : 1);
      if (!o.modsUntil && o.baseSpeed) o.rig.mods.speed = o.baseSpeed * (o.rb || 1) * rh;
      if (o.wingsT > 0) { o.wingsT -= dt; var wv = o.rig.velocity(); if (wv.y < 0) o.rig.addVel(new CANNON.Vec3(0, Math.min(17 * dt, -wv.y), 0)); }
    });
    list.forEach(function (b) {
      var rig = b.rig, p = rig.position(), P = b.P;
      if (b.finished != null) { rig.update({ moveX: 0, moveZ: 0, jump: false, jumpHeld: false }, dt, t); return; }
      var target = b.cpIdx + 1 < cps.length ? cps[b.cpIdx + 1] : lvl.finish;
      var ty = target.yaw || 0, c = Math.cos(ty), s = Math.sin(ty), Fx = s, Fz = c, Rx = c, Rz = -s;
      var L = toL(target, p.x, p.z), startP = b.startP; b.startP = { tgt: target, z: L[1], px: p.x, pz: p.z };
      var tx = -L[0], tz = target.wp ? Math.max(1.0, 0.8 - L[1]) : Math.max(2.5, 3 - L[1]);
      if (Math.abs(tx) > 1.2 && tz > 2.5) tz = Math.max(2.5, Math.min(tz, Math.abs(tx) * 1.2));
      var len = Math.hypot(tx, tz), ux = tx / len, uz = tz / len, mvx = ux * Rx + uz * Fx, mvz = ux * Rz + uz * Fz;
      if (rig.grounded && t >= b.delay) { var va = vision(b, rig, world, lvl, mvx, mvz, t); if (va) { var ca = Math.cos(va), sa = Math.sin(va), nx = mvx * ca + mvz * sa, nz = -mvx * sa + mvz * ca; mvx = nx; mvz = nz; } }
      var inp = { moveX: mvx * b.skill, moveZ: mvz * b.skill, jump: false, jumpHeld: b.holdJump > 0, punch: false };
      if (b.sideT > 0) { b.sideT -= dt; inp.moveX = b.sideDir * 0.9 * Rx + 0.3 * Fx; inp.moveZ = b.sideDir * 0.9 * Rz + 0.3 * Fz; }
      // nearest rival (player or other bot) for the brawler / punches
      var foe = null, fd = 1e9, cb0 = rig.chestPosition();
      [meRig].concat(list.filter(function (o) { return o !== b && o.finished == null; }).map(function (o) { return o.rig; })).forEach(function (r2) {
        if (!r2) return; var q = r2.chestPosition(), d0 = Math.hypot(q.x - cb0.x, q.z - cb0.z);
        if (d0 < fd && Math.abs(q.y - cb0.y) < 1.5) { fd = d0; foe = r2; }
      });
      if (rig.knocked <= 0 && t >= b.delay) {
        b.huntT = (b.huntT || 0) + dt; if (b.huntT > P.huntMax + 4) b.huntT = 0;
        if (P.hunt && foe && fd < P.hunt && fd > 0.9 && b.huntT < P.huntMax) { var fq = foe.chestPosition(), hx = (fq.x - cb0.x) / fd, hz = (fq.z - cb0.z) / fd; inp.moveX = hx * 0.95; inp.moveZ = hz * 0.95; }
        if (P.chaos) {
          b.swT -= dt; if (b.swT <= 0) { b.swT = 0.8 + Math.random() * 2.2 / P.chaos; b.swLeft = 0.35 + Math.random() * 0.5; b.swDir = Math.random() < 0.5 ? -1 : 1; if (Math.random() < 0.15) b.swDir *= 3; }
          if (b.swLeft > 0) { b.swLeft -= dt; var sw = Math.abs(b.swDir) > 1 ? -1 : 0.25; inp.moveX = (b.swDir > 0 ? 1 : -1) * 0.9 * Rx + sw * Fx; inp.moveZ = (b.swDir > 0 ? 1 : -1) * 0.9 * Rz + sw * Fz; }
          if (rig.grounded && Math.random() < dt * 0.6 * P.chaos) { inp.jump = true; inp.jumpHeld = Math.random() < 0.5; }
        }
        if (P.hop) { b.hopT -= dt; if (rig.grounded && b.hopT <= 0) { b.hopT = P.hop; inp.jump = true; inp.jumpHeld = true; b.holdJump = 0.15; } }
        if (P.idleEvery) { b.idleT += dt; if (b.idleT > P.idleEvery) b.idleT = -P.idleDur; if (b.idleT < 0 && b.idleT > -P.idleDur && rig.grounded) { inp.moveX = 0; inp.moveZ = 0; inp.jump = false; } }
      }
      if (b.dodge) { var Rx2 = mvz, Rz2 = -mvx; inp.moveX = inp.moveX * 0.35 + b.dodge * Rx2 * 0.95; inp.moveZ = inp.moveZ * 0.35 + b.dodge * Rz2 * 0.95; b.danger = false; }
      if (b.danger && rig.grounded && !P.risky) { b.dangerT = (b.dangerT || 0) + dt; if (b.dangerT < 1.4) { inp.moveX *= 0.05; inp.moveZ *= 0.05; } } else b.dangerT = Math.max(0, (b.dangerT || 0) - dt * 2);
      if (t < b.delay) { inp.moveX = 0; inp.moveZ = 0; }
      if (b.beatJump) { b.beatJump = false; if (rig.grounded && !inp.jump) inp.jump = true; }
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
          if (!land && b.waitT < (P.waitMax || 4)) { inp.moveX = 0; inp.moveZ = 0; need = false; b.waitT += dt; }
        } else b.waitT = 0;
        if (need && P.hes && b.hesT < P.hes) { b.hesT += dt; inp.moveX = 0; inp.moveZ = 0; need = false; } else if (need) b.hesT = 0;
        if (need) { var big = landD == null || landD > 3.7 || (ahead != null && ahead > gy + 0.6); if (big && P.sloppy && Math.random() < P.sloppy) big = false; inp.jump = true; inp.jumpHeld = big; b.holdJump = big ? 0.25 : 0; b.waitT = 0; }
        var adv = startP && startP.tgt === target ? Math.max(L[1] - startP.z, Math.hypot(p.x - startP.px, p.z - startP.pz) * 0.5) : 1;
        if (b.waitT === 0 && adv < 0.5 * dt) { b.stuckT += dt; if (b.stuckT > 1.2) { inp.jump = true; inp.jumpHeld = true; b.holdJump = 0.25; b.stuckT = 0; b.sideT = 0.8; b.sideDir = b.rng() < 0.5 ? -1 : 1; } } else b.stuckT = 0;
      }
      // punch the player when right next to them (not too often)
      b.punchCd -= dt;
      if (foe && b.punchCd <= 0 && rig.knocked <= 0 && t > 3 && fd < 1.3) {
        var me = foe.chestPosition(), cb = rig.chestPosition(), dx = me.x - cb.x, dz = me.z - cb.z, d = Math.hypot(dx, dz) || 1;
        b.punchCd = P.punchCd ? P.punchCd + b.rng() * 0.6 : 1.6 + b.rng() * 2.5; inp.punch = true; b.punchAt = t + 0.18; b.punchDir = { x: dx / d, z: dz / d }; b.punchFoe = foe;
      }
      if (b.punchAt && t >= b.punchAt) {
        b.punchAt = null;
        var fo = b.punchFoe, me2 = fo.chestPosition(), f = rig.fistPosition ? rig.fistPosition() : rig.chestPosition(), ex = me2.x - f.x, ey = me2.y - f.y, ez = me2.z - f.z;
        var pv = { x: b.punchDir.x * 8, y: 3.5, z: b.punchDir.z * 8 };
        if (ex * ex + ey * ey + ez * ez < 1.0) {
          if (fo === R.rig) { if (window.__botHitMe) window.__botHitMe(b, pv); }
          else if (fo.applyHit && !fo.mods.shield) { var mk = fo.mods.muscle ? 0.35 : 1; if (fo.applyHit(new CANNON.Vec3(pv.x * mk, pv.y * mk, pv.z * mk), 0.9 * mk) && window.__botHitBot) window.__botHitBot(b, fo); }
        }
      }
      rig.update(inp, dt, t);
      // wall-jump chasms: bots 'wall jump' through (velocity help while airborne inside the corridor)
      var AS = lvl.botAssist; if (AS) { var ap = rig.position(); for (var ai = 0; ai < AS.length; ai++) { var a = AS[ai]; if (ap.x < a.x0 || ap.x > a.x1 || ap.z < a.z0 || ap.z > a.z1 || ap.y < a.y0 || ap.y > a.y1 || rig.grounded) continue;
        var av = rig.velocity(), fwd = av.x * a.dx + av.z * a.dz; if (av.y < (b.P.acro ? 0 : -1) && (b.wjT || 0) < t) { b.wjT = t + (b.P.acro ? 0.25 : 0.3); rig.addVel(new CANNON.Vec3(0, 7.5 - av.y, 0)); } if (fwd < 8) rig.addVel(new CANNON.Vec3(a.dx * (8 - fwd), 0, a.dz * (8 - fwd))); break; } }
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
    if (R.mode === 'zones' && window.Zones) { Zones.botPost(R, list, t); return; }
    if (R.lvl && R.lvl.botPost) { R.lvl.botPost(R, list, t); return; }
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
      if (i < cps.length && cps[i] !== lvl.finish && crossed(cps[i], 1)) { b.cpIdx = i; if (cps[i].wp && !cps[i].jump) b.wpRes = { i: i, x: cps[i].x, y: cps[i].y - cps[i].h / 2, z: cps[i].z, yaw: cps[i].yaw || 0 }; if (!cps[i].wp) { b.lastCp = i; b.respawn = { x: cps[i].x, y: cps[i].y - cps[i].h / 2, z: cps[i].z, yaw: cps[i].yaw || 0 }; } }
      if (b.cpIdx >= cps.length - 2 && crossed(lvl.finish, 0.5)) { b.finished = t; if (R.onBotFinish) R.onBotFinish(b, t); return; }
      if (!rig.grounded) b.downT += 1 / 60; else b.downT = 0;
      if (b.cpIdx !== b.gateSeen) { b.gateSeen = b.cpIdx; b.gateT = t; b.bestD = 1e9; }
      var ng = cps[b.cpIdx + 1] || lvl.finish, nd = Math.hypot(p.x - ng.x, p.z - ng.z); if (nd < (b.bestD || 1e9) - 2) { b.bestD = nd; b.gateT = t; } // still getting closer: not stuck
      var manual = t - b.gateT > 12; if (manual) b.gateT = t;
      if (manual || p.y < (lvl.killAt ? lvl.killAt(p.x, p.z) : lvl.killY != null ? lvl.killY : -20) || !isFinite(p.y) || b.downT > 6) {
        b.downT = 0;
        if (b.fallCp !== b.lastCp) { b.fallCp = b.lastCp; b.fallN = 0; }
        if (++b.fallN > 3 && false) { for (var nc = b.lastCp + 1; nc < cps.length; nc++) if (!cps[nc].wp && cps[nc] !== lvl.finish) { b.lastCp = nc; b.respawn = { x: cps[nc].x, y: cps[nc].y - cps[nc].h / 2, z: cps[nc].z, yaw: cps[nc].yaw || 0 }; break; } b.fallN = 0; }
        var wr = b.wpRes && b.wpRes.i > b.lastCp && b.fallN <= 3 ? b.wpRes : null; if (wr) { rig.respawn({ x: wr.x, y: wr.y + 0.1, z: wr.z }, wr.yaw); b.cpIdx = wr.i; b.prev = null; return; }
        rig.respawn({ x: b.respawn.x, y: b.respawn.y + 0.1, z: b.respawn.z }, b.respawn.yaw); b.cpIdx = b.lastCp; b.prev = null; return;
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
