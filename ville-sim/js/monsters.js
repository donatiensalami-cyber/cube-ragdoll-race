// Ville Sim — monstres : bestiaire, vagues, rôdeurs, camps, raids des habitants, némésis.
(function () {
  'use strict';
  var VS = window.VS, W = VS.W, S = VS.S;
  var rand = VS.rand, pick = VS.pick, dist = VS.dist, clamp = VS.clamp;

  var MOB = VS.MOBS = {
    loup: { n: 'Loup', from: 1, hp: 9, dmg: 1.6, spd: 4.3, cd: 1.3, reach: 1.3, mass: 1, beast: true, sc: 1 },
    gobelin: { n: 'Gobelin', from: 1, hp: 8, dmg: 1.4, spd: 3.5, cd: 1.1, reach: 1.2, mass: 0.8, c: 0x6a8a38, eye: 0xff4a1a, sc: 0.78, held: 'dague', arms: ['dague', 'dague', 'couperet', 'hachette', 'masse'], style: 'slash' },
    leopard: { n: 'Léopard', from: 2, hp: 13, dmg: 2.2, spd: 4.8, cd: 1.4, reach: 1.4, mass: 1.1, leap: true, beast: true, sc: 1.05 },
    mutant: { n: 'Mutant', from: 3, hp: 26, dmg: 2.8, spd: 2.7, cd: 1.6, reach: 1.7, mass: 2, c: 0x86975a, eye: 0xd8ff4a, sc: 1.18, style: 'slam' },
    chauvesouris: { n: 'Chauve-souris géante', from: 3, hp: 18, dmg: 2.6, spd: 5.4, cd: 2.4, reach: 1.6, mass: 1.6, fly: true, beast: true, sc: 1.6 },
    troll: { n: 'Troll', from: 4, hp: 46, dmg: 4, spd: 2.2, cd: 2, reach: 2.2, mass: 3.2, c: 0x5f7466, eye: 0xffa03a, sc: 1.55, held: 'massue', arms: ['massue', 'massue', 'masse2'], style: 'slam', aoe: 1.8 },
    demon: { n: 'Démon', from: 4, hp: 32, dmg: 3.4, spd: 3.3, cd: 1.5, reach: 1.7, mass: 1.8, c: 0x8c201a, eye: 0xffd23f, sc: 1.25, style: 'slash', fire: true },
    cyclope: { n: 'Cyclope', from: 3, boss: true, hp: 110, dmg: 5.5, spd: 2.1, cd: 2.3, reach: 2.8, mass: 6, c: 0x9a8270, eye: 0xffffff, sc: 2.15, held: 'gourdin', style: 'slam', aoe: 2.8 },
    cosmique: { n: 'Être cosmique', from: 6, boss: true, hp: 120, dmg: 4.5, spd: 2.8, cd: 1.8, reach: 2.2, mass: 4, c: 0x1c1038, eye: 0xff8aff, sc: 1.75, style: 'slash', blink: true },
    abomination: { n: 'Abomination', from: 99, boss: true, wreck: true, hp: 150, dmg: 4.4, spd: 2.6, cd: 1.9, reach: 2.6, mass: 5, sc: 1.95, aoe: 2.2 }
  };
  VS.un = function (D) { return (/^(Chauve|Abom)/.test(D.n) ? 'une ' : 'un ') + D.n.toLowerCase(); };
  VS.des = function (n, k) { k = k.toLowerCase(); return n + ' ' + (n < 2 ? k : k === 'chauve-souris géante' ? 'chauves-souris géantes' : k === 'être cosmique' ? 'êtres cosmiques' : k + 's'); };
  var NEMA = ['Grok', 'Vorhak', 'Ysra', 'Morgul', 'Skarn', 'Drevna', 'Ulgar', 'Nyx', 'Karsh', 'Zerith'], NEMB = ['le Balafré', 'le Borgne', 'Mange-Os', 'la Faucheuse', 'le Patient', 'Croc-Noir', 'la Revenante', 'le Cruel'];

  VS.spawnMob = function (k, x, z, mul, o) {
    var D = MOB[k]; o = o || {};
    var lv = o.nem ? o.nem.lvl : 0, sc = D.sc * (lv ? 1 + lv * 0.07 : 1) * rand(0.95, 1.05);
    var rig = VS.makeCreature(k); if (D.held) rig.hold(D.arms ? pick(D.arms) : D.held); rig.setScale(sc);
    var hp = D.hp * mul * (1 + lv * 0.35) * (o.hpK || 1);
    var m = { isMob: true, k: k, D: D, x: x, z: z, yaw: Math.atan2(-x, -z), spd: 0, rig: rig, hp: hp, maxHp: hp, dmg: D.dmg * (1 + (mul - 1) * 0.5) * (1 + lv * 0.15), cd: rand(0.5, 1.5), cd2: rand(2, 4), mass: D.mass, boss: D.boss, flying: D.fly, alt: D.fly ? 4.5 : 0, radius: D.fly ? 0.7 : 0.34 * sc, height: (D.beast ? 1.3 : k === 'gobelin' ? 1.55 : 1.9) * sc, mode: o.mode || 'wave', nem: o.nem, dead: false };
    m.side = Math.random() < 0.5 ? 1 : -1; m.body = function () { return rig; };
    m.bar = new VS.HealthBar(D.boss ? 3 : clamp(1.1 * sc, 0.9, 1.8), D.boss ? 0xd8452c : 0xd8862c);
    if (o.nem) { m.tag = VS.textSprite(o.nem.name + ' (niv. ' + o.nem.lvl + ')', 'rgba(90,20,20,0.85)', 4.6); VS.scene.add(m.tag); }
    rig.root.position.set(x, 0, z); S.mobs.push(m); return m;
  };
  VS.removeMob = function (m) { m.gone = true; m.rig.dispose(); m.bar.dispose(); if (m.tag) VS.scene.remove(m.tag); var i = S.mobs.indexOf(m); if (i >= 0) S.mobs.splice(i, 1); };

  VS.hurtMob = function (m, dmg, fx, fz, force, by) {
    if (m.clan) return VS.hurtUnit(m, dmg, fx, fz, force, by); if (!m.D) return; // rentré en ville entre-temps
    if (m.dead || m.gone) return;
    if (m.born && m.D.wreck && !m.smash) { dmg *= 0.3; force *= 0.3; } // carapace de miasme : ne cède qu'après le premier bâtiment abattu
    VS.strike(m, dmg, fx, fz, force);
    if (by) { m.lastBy = by; if (!m.flying) m.focus = by; }
    if (m.hp <= 0) {
      m.dead = true; m.deadT = S.t; var d = Math.hypot(m.x - fx, m.z - fz) || 1;
      var fell = m.rig.ragdoll((m.x - fx) / d * 4, m.flying ? 1 : 3.5, (m.z - fz) / d * 4); m.down = 99;
      if (!fell) m.deadT -= 3;
      if (by && !by.isMob) { by.kills++; VS.xp(by, m.boss ? 14 : 3); } if (by) { if (m.lastFam) VS.noteKill(m.lastFam); } VS.hordeLoss(m, by);
      var C = VS.city;
      if (VS.stage) VS.stage('mort', m, by); if (!m.flying) { C.corpse = { x: m.x, z: m.z, t: S.t }; }
      if (m.boss) { C.vibe(8, 'boss vaincu'); VS.news((m.born ? 'ce qui restait de ' + m.born : 'le boss ' + m.D.n.toLowerCase()) + ' est vaincu' + (by ? ' par ' + by.name : ''), 'good'); }
      if (m.nem) { C.killNemesis(m.nem, by); }
      if (m.mode === 'roam') { C.food += 1; C.vibe(1, 'rôdeur abattu'); }
    } else if (!m.retreat && !m.boss && m.mode !== 'camp' && m.mode !== 'cite' && !m.quarry && m.hurtSomeone && m.hp < m.maxHp * 0.3 && Math.random() < 0.25) flee(m);
  };
  function C0() { return VS.city; }
  function flee(m) {
    var camp = nearestCamp(m); if (!camp) return;
    m.retreat = camp; m.focus = null;
  }
  function nearestCamp(a) { if (C0().horde.fallen) return { x: 138, z: -24 }; var best = null, bd = 1e9; W.CAMPS.forEach(function (c) { if (c.dead) return; var d = dist(a, c); if (d < bd) { bd = d; best = c; } }); return best; }
  // un monstre qui s'échappe après avoir fait du mal devient un némésis
  function escaped(m) {
    var C = VS.city;
    if (m.hurtSomeone) {
      var n = m.nem;
      if (!n && C.nemeses.filter(function (x) { return !x.dead; }).length >= 3) { VS.removeMob(m); return; }
      if (!n) { n = { id: 'n' + S.nextId++, name: m.born ? m.born + ' l\'Éveillé' : pick(NEMA) + ' ' + pick(NEMB), k: m.k, lvl: 1, camp: Math.max(0, W.CAMPS.indexOf(m.retreat)) }; C.nemeses.push(n); }
      else { n.lvl = Math.min(4, n.lvl + 1); n.camp = Math.max(0, W.CAMPS.indexOf(m.retreat)); }
      n.out = false;
      var witnesses = S.people.filter(function (p) { return !p.dead && (p.lastBy === m || (m.seen && m.seen.indexOf(p) >= 0)); });
      witnesses.forEach(function (p) { p.grudge[n.id] = true; p.knows[n.camp] = true; });
      VS.news(n.name + ' (' + MOB[n.k].n.toLowerCase() + ', niveau ' + n.lvl + ') s\'est enfui' + (witnesses.length ? ' ; ' + witnesses.map(function (p) { return p.name; }).slice(0, 3).join(', ') + ' savent où le trouver' : ''), 'bad');
    }
    VS.removeMob(m);
  }

  // ---------- comportement ----------
  function targets(m) { return S.people.filter(function (p) { return !p.dead && !p.away; }).concat(S.allies.filter(function (a) { return !a.dead; }), S.units.filter(function (u) { return !u.dead && !u.lost && !u.ko && VS.hostile(m, u); })); }
  function attack(m, t) {
    var D = m.D; m.cd = D.cd * rand(0.9, 1.3);
    var hit = D.boss ? 0.62 : D.fly ? 0.45 : D.mass > 1.5 ? 0.48 : 0.34; m.rig.attack(null, hit * 2, hit); if (Math.random() < 0.45) VS.effort(m, 'coup');
    m.pending = { t: hit, f: function () {
      if (m.dead || m.gone) return;
      if (t.kid) return;
      if (dist(m, t) > D.reach + m.radius + 0.9) return;
      if (m.boss || D.aoe) { VS.ring(t.x, t.z, (D.aoe || 2) + 0.5, 0xd8b894); VS.sfx('crumble', m); VS.puff(t.x, 0.2, t.z, 0x9a8468, 12, 4, 0.22); S.people.forEach(function (p) { if (p !== t && !p.dead && dist(p, t) < (D.aoe || 2)) VS.hurtPerson(p, m.dmg * 0.55, m.x, m.z, 0.8, m); }); }
      VS.hurtPerson(t, m.dmg, m.x, m.z, clamp(m.dmg * 0.27, 0.45, 1.5), m);
    } };
  }
  VS.stepMob = function (m, dt) {
    var D = m.D, rig = m.rig; m.spd = 0; m.cd -= dt; m.cd2 -= dt;
    if (m.pending) { m.pending.t -= dt; if (m.pending.t <= 0) { var f = m.pending.f; m.pending = null; if (!(m.down > 0)) f(); } }
    if (m.dead) { if (rig.doll) rig.animate(dt, {}); if (S.t - m.deadT > 4) { VS.puff(m.x, 0.6, m.z, 0x3a2030, 18, 2.5, 0.26); VS.removeMob(m); } return; }
    if (VS.stepDown(m, dt)) return;
    if (m.roar > 0) { m.roar -= dt; if (!m.roared && m.roar < 1.7) { m.roared = true; rig.attack('rugit', 1.5, 0.55); VS.sfx('roar', m); VS.effort(m, 'mal'); } if (m.flying) { m.alt = 3; rig.root.position.y = 3; } rig.root.position.x = m.x; rig.root.position.z = m.z; rig.root.rotation.y = m.yaw; rig.animate(dt, { speed: 0, combat: true }); return; }
    VS.stepBurn(m, dt); if (m.dead) return;
    var t = null;
    if (m.retreat) {
      // rentré chez lui, ou bloqué depuis trop longtemps contre un ouvrage de la Horde : dans les deux cas, il est hors d'atteinte
      m.fuitT = (m.fuitT || 0) + dt; if (VS.move(m, m.retreat.x, m.retreat.z, D.spd * 0.85, dt, 6) || m.fuitT > 24 && m.x > 86 || m.fuitT > 80) { escaped(m); return; }
    } else {
      var list = targets(m), best = m.mode === 'wave' ? 55 : m.mode === 'camp' ? 17 : 12;
      list.forEach(function (p) { if (S.t < p.safeUntil) return; var d = dist(m, p) - (p === m.focus ? 5 : 0); if (p.task && p.task.k === 'shelter') d += 18; if (d < best) { best = d; t = p; } });
      if (m.foe && !m.foe.dead && !m.foe.gone && !m.foe.away && !(S.t < m.foe.safeUntil) && dist(m, m.foe) < 66) t = m.foe;
      if ((m.mode === 'camp' || m.mode === 'cite') && t && dist(t, m.home) > 24) t = null;
      if (m.post && t && dist(m, t) > 6) t = null;
      if (t) {
        var d = dist(m, t);
        if (m.nem || m.hurtSomeone) { m.seen = m.seen || []; if (d < 12 && m.seen.indexOf(t) < 0) m.seen.push(t); }
        if (D.leap && d > 3.5 && d < 8 && m.cd2 <= 0) { m.cd2 = 5; m.leap = 0.5; m.lx = (t.x - m.x) / d; m.lz = (t.z - m.z) / d; VS.sfx('growl', m); }
        if (D.blink && m.cd2 <= 0 && d > 6) { m.cd2 = 7; VS.puff(m.x, 1.5, m.z, 0xff8aff, 24, 4); m.x = t.x + rand(-2, 2); m.z = t.z + rand(-2, 2); VS.puff(m.x, 1.5, m.z, 0x8af0ff, 24, 4); VS.ring(m.x, m.z, 3, 0xff8aff); d = dist(m, t); }
        if (D.fire && m.cd2 <= 0 && d > 3 && d < 11) { m.cd2 = 5; m.rig.attack('cast', 0.8, 0.2); VS.sfx('fire', m); VS.shoot(m, 2, t, 0xff5a1a, 0.34, 14, function (p) { if (dist(p, t) < 1) { VS.ring(p.x, p.z, 2, 0xff6a1a); VS.hurtPerson(p, m.dmg, m.x, m.z, 0.7, m); } }); }
        if (m.leap > 0 && VS.braced(m)) { m.leap = 0; return; }
        if (m.leap > 0) { m.leap -= dt; m.x += m.lx * 11 * dt; m.z += m.lz * 11 * dt; m.spd = 11; rig.root.position.y = Math.sin((0.5 - m.leap) / 0.5 * Math.PI) * 1.4; }
        else if (D.wreck && (!m.smash || d > 3.4) && VS.stepWreck(m, dt)) {}
        else if (VS.mobMoves(m, t, d, dt)) {}
        else if (d > D.reach + m.radius) VS.move(m, t.x, t.z, D.spd, dt);
        else { VS.face(m, t.x, t.z, dt); if (m.cd <= 0) attack(m, t); }
      } else if (D.wreck && VS.stepWreck(m, dt)) {}
      else if (m.post) { if (VS.move(m, m.post.x, m.post.z, D.spd * 0.9, dt, 1.5)) VS.face(m, 0, m.z, dt); }
      else if (m.mode === 'guerre') VS.stepWarMob(m, dt);
      else if (m.mode === 'cite') VS.stepCite(m, dt);
      else if (m.mode === 'wave') VS.move(m, W.FIRE.x, W.FIRE.z, D.spd * 0.8, dt, 3);
      else {
        if (!m.wt || dist(m, m.wt) < 1.5 || (m.wtT -= dt) < 0) { m.wt = m.mode === 'camp' ? { x: m.home.x + rand(-5, 5), z: m.home.z + rand(-4, 6) } : { x: rand(-55, 64), z: rand(51, 77) }; m.wtT = 14; }
        VS.move(m, m.wt.x, m.wt.z, D.spd * 0.35, dt, 1);
      }
    }
    if (!m.flying) W.pushOut(m, m.radius);
    if (!(m.leap > 0)) rig.root.position.y = 0;
    rig.root.position.x = m.x; rig.root.position.z = m.z; rig.root.rotation.y = m.yaw;
    if (m.flying) {
      var near = t && dist(m, t) < 4; var top = Math.max(W.roof(m.x, m.z, 1.3), W.roof(m.x + Math.sin(m.yaw) * 3, m.z + Math.cos(m.yaw) * 3, 1.3)), want = near && m.cd < 0.8 ? 1.7 : 4.6; if (top) want = Math.max(want, top + 1.4); m.alt = VS.lerp(m.alt, want, Math.min(1, dt * (want > m.alt && top ? 6 : 2.2))); rig.root.position.y = m.alt;
      if (Math.random() < dt * 0.12) VS.sfx('screech', m);
    } else if (Math.random() < dt * 0.04) VS.sfx('growl', m);
    if (D.fire && Math.random() < dt * 5) VS.puff(m.x, m.height, m.z, Math.random() < 0.5 ? 0xff6a00 : 0xffc43a, 1, 0.8);
    rig.animate(dt, { speed: m.leap > 0 ? 6 : m.spd, combat: !!t, hurt: 1 - m.hp / m.maxHp });
  };

  // ---------- vagues ----------
  VS.startWave = function () {
    var C = VS.city; C.waveN++; var n = C.waveN, pop = S.people.filter(function (p) { return !p.dead && !p.away; }).length;
    // la Horde envoie ce qu'il faut pour ce qu'elle a en face : une ville saignée affronte des vagues à sa mesure, le temps de se relever
    var e = Math.min(n, 2 + pop * 0.8), mul = 1 + (e - 1) * 0.1 + (e - 1) * (e - 1) * 0.006, popK = clamp(pop / 9, 0.3, 1.8), cnt = clamp(Math.round((1.6 + e * 0.8) * popK * VS.hordeK()), 1, 18);
    var pool = Object.keys(MOB).filter(function (k) { return !MOB[k].boss && MOB[k].from <= n; });
    var mod = VS.pickWaveMod(n); if (mod) { cnt = Math.max(1, Math.round(cnt * (mod.cnt || 1))); if (mod.pool) pool = mod.pool.filter(function (k) { return MOB[k].from <= n; }); if (!pool.length) pool = ['loup']; mul *= mod.hp || 1; }
    var kinds = []; for (var i = 0; i < cnt; i++) { var rk = Math.random(); kinds.push(!mod && rk < 0.45 ? VS.hordeKind(pool) : rk < 0.7 ? pick(pool.slice(-3)) : pick(pool)); }
    if (n >= 3 && !(mod && mod.pool) && kinds.indexOf('chauvesouris') < 0) kinds[kinds.length - 1] = 'chauvesouris';
    var boss = n % 3 === 0 ? (n % 6 === 0 ? 'cosmique' : 'cyclope') : null;
    var sides = n >= 4 ? [1, -1] : [1], mobs = [];
    function place(sd) { return { x: sd > 0 ? rand(66, 76) : rand(-80, -70), z: rand(-28, 22) }; }
    kinds.forEach(function (k, i) { var q = place(sides[i % sides.length]); mobs.push(VS.spawnMob(k, q.x, q.z, mul)); });
    if (boss) { var q = place(1); mobs.push(VS.spawnMob(boss, q.x, q.z, mul, { hpK: clamp(pop / 12, 0.3, 1.2) })); }
    mobs = mobs.concat(VS.hordeJoin(n));
    C.nemeses.filter(function (x) { return !x.out && !x.dead; }).slice(0, 1).forEach(function (x) { if (n >= 2 && Math.random() < 0.6) { x.out = true; var q = place(1); mobs.push(VS.spawnMob(x.k, q.x, q.z, mul, { nem: x })); VS.news(x.name + ' revient à la tête de la vague', 'bad'); } });
    VS.mobPace = mod && mod.pace || 1; if (mod && mod.dmg) mobs.forEach(function (m) { m.dmg *= mod.dmg; });
    C.wave = { n: n, mod: mod, t0: S.t, deaths: 0, maxDeaths: Math.min(5, 1 + (n / 4 | 0), Math.max(pop > 3 ? 1 : 0, pop / 6 | 0)) };
    var count = {}; mobs.forEach(function (m) { count[m.D.n] = (count[m.D.n] || 0) + 1; });
    var desc = Object.keys(count).map(function (k) { return VS.des(count[k], k); }).join(', ');
    VS.stage('vague', n, { mobs: mobs, boss: boss, mod: mod }); VS.news('vague ' + n + (mod ? ' (' + mod.n.toLowerCase() + ')' : '') + ' : ' + desc + (sides.length > 1 ? ' (des deux côtés)' : ''), 'bad'); VS.sfx(boss ? 'growl' : 'screech');
    C.cancelRaid('la vague arrive');
  };
  VS.stepWaves = function (dt) {
    var C = VS.city;
    if (!C.wave) {
      if (!C.warned && S.t > C.waveT - 10) { C.warned = true; VS.sfx('siren'); VS.banner('La sirène sonne : vague dans 10 s'); VS.news('la sirène retentit', 'bad'); C.cancelRaid('la sirène sonne'); }
      if (S.t >= C.waveT) VS.startWave();
      return;
    }
    var left = S.mobs.filter(function (m) { return m.mode === 'wave' && !m.dead && !(m.retreat && m.x > 74); }); // qui a repassé la lisière ne compte plus
    if (S.t - C.wave.t0 > 90) left.forEach(function (m) { if (!m.retreat) flee(m); }); // à l'aube ils se retirent
    if (S.t - C.wave.t0 > 240) { left.forEach(function (m) { VS.removeMob(m); }); left = []; } // dernier recours : une vague finit toujours
    if (!left.length) {
      VS.judge(C.wave); var n = C.wave.n, loot = C.wave.mod && C.wave.mod.loot; if (loot) { C.gold += loot; C.ore += 1; } VS.mobPace = 1; C.wave = null; C.warned = false; C.waveT = S.t + Math.max(95, 170 - n * 7);
      C.gold += 14 + n * 6; C.stone += 3 + n; C.wood += 4 + n; C.ore += 1 + (n / 2 | 0); C.food += 3 + n;
      C.vibe(10, 'victoire'); VS.sfx('cheer'); VS.stage('victoire', n); VS.news('la ville tient bon : butin de ' + (14 + n * 6) + ' pièces et ' + (1 + (n / 2 | 0)) + ' minerai', 'good');
      S.people.forEach(function (p) { if (p.task && (p.task.k === 'defend' || p.task.k === 'shelter')) p.task = null; });
      C.afterWave();
    }
  };

  // ---------- rôdeurs hors des raids ----------
  VS.stepRoam = function (dt) {
    var C = VS.city; C.roamT -= dt;
    var cur = S.mobs.filter(function (m) { return m.mode === 'roam' && !m.dead; }).length, cap = Math.min(Math.max(1, S.people.length / 4 | 0), 4, 1 + (C.waveN / 2 | 0));
    if (C.wave || C.roamT > 0 || cur >= cap || S.t < 80) return;
    C.roamT = rand(40, 70);
    var pool = Object.keys(MOB).filter(function (k) { return !MOB[k].boss && !MOB[k].fly && MOB[k].from <= Math.max(1, C.waveN); });
    var k = pick(pool), m = VS.spawnMob(k, rand(70, 76), rand(52, 70), (1 + C.waveN * 0.08) * (S.people.length < 3 ? 0.6 : 1), { mode: 'roam' });
    VS.news(VS.un(m.D) + ' rôde dans la vallée', 'bad');
  };

  // ---------- camps : découverte et expéditions ----------
  var NEED = [8, 24, 62];
  VS.startRaid = function (ci, party) {
    var C = VS.city, camp = W.CAMPS[ci];
    C.raid = { camp: camp, ci: ci, party: party, t0: S.t, spawned: false };
    party.forEach(function (p) { VS.setTask(p, 'raid', 'marche sur ' + camp.name); });
    VS.stage('raid', camp, party); VS.news(party.map(function (p) { return p.name; }).join(', ') + (party.length > 1 ? ' partent attaquer ' : ' part attaquer ') + camp.name + ' (niveau ' + camp.lvl + ')');
  };
  VS.cancelRaidMobs = function () { S.mobs.filter(function (m) { return m.mode === 'camp'; }).forEach(function (m) { if (m.nem) m.nem.out = false; VS.removeMob(m); }); };
  VS.stepRaid = function (dt) {
    var C = VS.city; C.raidT -= dt;
    W.CAMPS.forEach(function (c) { if (c.dead && S.t > c.back) { c.dead = false; W.buildCamp(c); VS.news(c.name + ' s\'est reformé', 'bad'); } });
    var R = C.raid;
    if (!R) {
      if (C.raidT > 0 || C.wave || C.waveT - S.t < 55 || S.t < 200) return;
      C.raidT = 12;
      for (var i = 0; i < W.CAMPS.length; i++) {
        if (W.CAMPS[i].dead) continue;
        var knowers = S.people.filter(function (p) { return !p.dead && !p.away && !p.monster && p.knows[i] && p.hp > p.maxHp * 0.7; });
        if (!knowers.length) continue;
        var leader = knowers.filter(function (p) { return Object.keys(p.grudge).length; })[0] || knowers.filter(function (p) { return VS.has(p, 'courageux') || p.weapon || p.power; })[0];
        if (!leader) continue;
        var party = [leader].concat(S.people.filter(function (p) { return p !== leader && !p.dead && !p.away && !p.monster && !VS.has(p, 'peureux') && p.hp > p.maxHp * 0.7 && (p.knows[i] || p === leader.spouse || p === leader.bff || VS.aff(leader, p) > 0.45); })).slice(0, 7);
        var force = party.reduce(function (a, p) { return a + VS.strength(p); }, 0);
        if (force >= NEED[i] && party.length >= Math.min(2 + i, 4)) { VS.startRaid(i, party); return; }
      }
      return;
    }
    R.party = R.party.filter(function (p) { return !p.dead && !p.gone && p.task && (p.task.k === 'raid' || p.task.k === 'defend'); });
    var camp = R.camp, arrived = R.party.some(function (p) { return dist(p, camp) < 17; });
    if (!R.spawned && arrived) {
      R.spawned = true; var L = camp.lvl;
      var pool = L === 1 ? ['loup', 'gobelin'] : L === 2 ? ['gobelin', 'leopard', 'mutant'] : ['mutant', 'demon', 'leopard'];
      for (var j = 0; j < 1 + L; j++) { var m = VS.spawnMob(pick(pool), camp.x + rand(-4, 4), camp.z + rand(-3, 4), 1 + (L - 1) * 0.2, { mode: 'camp' }); m.home = camp; }
      if (L === 3 && C.horde.tyran) { C.horde.tyran.duel = null; C.horde.tyran.x = camp.x; C.horde.tyran.z = camp.z + 6; } if (L >= 2) { var boss = VS.spawnMob(L === 2 ? 'troll' : 'demon', camp.x, camp.z - 3, 1.2, { mode: 'camp' }); boss.home = camp; }
      C.nemeses.filter(function (n) { return n.camp === R.ci && !n.dead && !n.out; }).forEach(function (n) { n.out = true; var m = VS.spawnMob(n.k, camp.x + 2, camp.z - 2, 1.1, { mode: 'camp', nem: n }); m.home = camp; });
      R.party.forEach(function (p) { p.knows[R.ci] = true; });
    }
    if (R.spawned && !S.mobs.some(function (m) { return (m.mode === 'camp' || m.mode === 'cite' && dist(m, camp) < 15) && !m.dead; })) {
      camp.dead = true; camp.back = S.t + 420; W.razeCamp(camp); VS.cancelRaidMobs();
      var L2 = camp.lvl; C.gold += 40 * L2; C.ore += 3 * L2; C.wood += 15 * L2; C.stone += 10 * L2;
      C.vibe(12, 'camp détruit'); VS.sfx('cheer'); VS.stage('camp', camp, R.party); VS.news('victoire : ' + camp.name + ' est rasé, ' + 3 * L2 + ' minerai rapporté', 'good');
      R.party.forEach(function (p) { VS.xp(p, 6 * L2); VS.setTask(p, 'return', 'rentre victorieux', { x: rand(-6, 6), z: rand(-4, 8) }); });
      C.raid = null; C.raidT = 90; return;
    }
    var hp = R.party.reduce(function (a, p) { return a + p.hp / p.maxHp; }, 0) / Math.max(1, R.party.length);
    if (!R.party.length || hp < 0.35 || S.t - R.t0 > 130) C.cancelRaid('l\'expédition bat en retraite');
  };
})();
