// Ville Sim — les habitants : corps, déplacements, dégâts, personnalités, métiers, combats, enfants.
(function () {
  'use strict';
  var VS = window.VS, W = VS.W, TAU = Math.PI * 2;
  var rand = VS.rand, pick = VS.pick, clamp = VS.clamp, dist = VS.dist;
  var S = VS.S = { t: 0, people: [], kids: [], mobs: [], allies: [], units: [], shots: [], aff: {}, nextId: 1 };

  // ---------- acteurs (habitants et monstres) ----------
  VS.move = function (a, tx, tz, speed, dt, stopAt) {
    if (!isFinite(tx) || !isFinite(tz)) return true; // une destination vide ne doit jamais contaminer les positions
    var d = Math.hypot(tx - a.x, tz - a.z);
    if (d <= (stopAt || 0.3)) return true;
    var gx = tx, gz = tz;
    if (!a.flying) { if (a.wpT > 0 && a.wp) { a.wpT -= dt; gx = a.wp.x; gz = a.wp.z; if (Math.hypot(gx - a.x, gz - a.z) < 0.6) a.wpT = 0; } else { var w = W.waypoint(a.x, a.z, tx, tz, a.radius || 0.4); if (w) { a.wp = w; a.wpT = 0.8; gx = w.x; gz = w.z; } } }
    var dx = gx - a.x, dz = gz - a.z, l = Math.hypot(dx, dz) || 1, sp = speed * (a.slow > 0 ? 0.45 : 1) * (a.isMob ? VS.mobPace || 1 : VS.pace || 1) * Math.min(1, 0.35 + d);
    a.x += dx / l * sp * dt; a.z += dz / l * sp * dt; a.spd = sp;
    // coincé contre un mur : il essaie de côté
    if (!a.flying && (a.stk = (a.stk || 0) + dt) > 1.1) { if (a.sx != null && Math.hypot(a.x - a.sx, a.z - a.sz) < sp * 0.25) { var sd = Math.random() < 0.5 ? 1 : -1, q = rand(1.6, 4); a.wp = { x: a.x + dz / l * sd * q - dx / l * 0.8, z: a.z - dx / l * sd * q - dz / l * 0.8 }; a.wpT = 1.1; } a.sx = a.x; a.sz = a.z; a.stk = 0; } a.yaw = VS.angLerp(a.yaw, Math.atan2(dx, dz), Math.min(1, dt * 12));
    return false;
  };
  VS.face = function (a, x, z, dt) { a.yaw = VS.angLerp(a.yaw, Math.atan2(x - a.x, z - a.z), Math.min(1, dt * 14)); };
  VS.headHeight = function (a) { return a.flying ? a.alt + 1.3 : (a.height || 1.85); };
  // dégâts : réaction visible, recul, et chute en ragdoll si le coup est lourd
  VS.strike = function (a, dmg, fx, fz, force) {
    var dx = a.x - fx, dz = a.z - fz, d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    a.hp -= dmg; a.hurtT = S.t; var mass = a.mass || 1, push = force / mass;
    a.kx = (a.kx || 0) + dx * push * 4; a.kz = (a.kz || 0) + dz * push * 4;
    a.body().react(dx, dz, clamp(push, 0.3, 1.5));
    VS.damageNumber(a.x, VS.headHeight(a) + 0.3, a.z, dmg, a.isMob ? '#ffe3a0' : '#ff6a5a');
    VS.puff(a.x, a.flying ? a.alt : 1.2, a.z, a.isMob ? 0x4a1a3a : 0x8a1f16, 4, 2.4, 0.1);
    VS.sfx('hit', a);
    var heavy = push > 0.95 || (push > 0.55 && Math.random() < 0.3) || a.hp <= 0;
    if (heavy && !a.boss) VS.knock(a, dx * (3 + push * 4), 2.5 + push * 3, dz * (3 + push * 4), 0.9 + push * 0.8);
  };
  VS.knock = function (a, vx, vy, vz, time) {
    var doll = a.body().ragdoll(vx, vy, vz);
    a.down = Math.max(a.down || 0, doll ? time : time * 0.5);
  };
  // renvoie true si l'acteur est au sol (le reste de l'IA est suspendu)
  VS.stepDown = function (a, dt) {
    var r = a.body();
    a.hurtT = a.hurtT == null ? -99 : a.hurtT; if (a.slow > 0) a.slow -= dt;
    if (a.down > 0) {
      a.down -= dt;
      if (r.doll || r.fall) {
        var p = r.dollPos(); a.x = p.x; a.z = p.z;
        if (a.down <= 0 && !a.dead) { if (r.dollSpeed() > 1.6 && a.down > -2) a.down = 0.001; else { var at = r.standUp(a.yaw); if (at) { a.x = at.x; a.z = at.z; W.pushOut(a, 0.4); } } }
        r.animate(dt, {});
      }
      return true;
    }
    if ((r.doll || r.fall) && !a.dead) { var q = r.standUp(a.yaw); if (q) { a.x = q.x; a.z = q.z; W.pushOut(a, 0.4); } }
    if (a.kx || a.kz) { a.x += a.kx * dt; a.z += a.kz * dt; var f = Math.max(0, 1 - dt * 7); a.kx *= f; a.kz *= f; if (Math.abs(a.kx) + Math.abs(a.kz) < 0.05) a.kx = a.kz = 0; }
    return false;
  };
  VS.shoot = function (from, fromY, target, color, size, speed, onHit) {
    var m = new THREE.Mesh(VS.unit, VS.glowMat(color)); m.scale.set(size, size, size > 0.15 ? size : 0.8); m.position.set(from.x, fromY, from.z); VS.scene.add(m);
    S.shots.push({ m: m, t: target, u: 0, x: from.x, y: fromY, z: from.z, dur: Math.max(0.18, dist(from, target) / speed), hit: onHit, trail: size > 0.15 ? color : 0 });
  };
  VS.stepShots = function (dt) {
    for (var i = S.shots.length - 1; i >= 0; i--) {
      var s = S.shots[i]; s.u += dt / s.dur; var t = s.t, ty = t.flying ? t.alt : 1.2, u = Math.min(1, s.u);
      s.m.position.set(VS.lerp(s.x, t.x, u), VS.lerp(s.y, ty, u) + Math.sin(u * Math.PI) * 1.2, VS.lerp(s.z, t.z, u)); s.m.lookAt(t.x, ty, t.z);
      if (s.trail && Math.random() < dt * 30) VS.puff(s.m.position.x, s.m.position.y, s.m.position.z, s.trail, 1, 0.6);
      if (s.u >= 1) { VS.scene.remove(s.m); S.shots.splice(i, 1); if (!t.gone && !t.dead) s.hit(t, s); }
    }
  };

  // ---------- identité ----------
  var NAMES = ['Aubin', 'Maud', 'Basile', 'Inès', 'Gaspard', 'Lison', 'Marius', 'Nour', 'Oriane', 'Rémi', 'Salomé', 'Tancrède', 'Yaël', 'Zélie', 'Ambroise', 'Clémence', 'Eloi', 'Faustine', 'Hector', 'Iris', 'Joachim', 'Léonie', 'Malo', 'Noémie', 'Octave', 'Perrine', 'Quentin', 'Rosalie', 'Sixtine', 'Titouan', 'Ulysse', 'Victoire', 'Wassim', 'Apolline'];
  var FEM = ['Maud', 'Inès', 'Lison', 'Oriane', 'Salomé', 'Zélie', 'Clémence', 'Faustine', 'Iris', 'Léonie', 'Noémie', 'Perrine', 'Rosalie', 'Sixtine', 'Victoire', 'Apolline'], NEU = ['Nour', 'Yaël'];
  var TRAITS = { courageux: 'peureux', peureux: 'courageux', travailleur: 'paresseux', paresseux: 'travailleur', sociable: 'solitaire', solitaire: 'sociable', colérique: 'doux', doux: 'colérique', généreux: 'cupide', cupide: 'généreux', loyal: 'rêveur', rêveur: 'loyal' };
  VS.has = function (p, t) { return p.traits.indexOf(t) >= 0; };
  var has = VS.has;
  var RANKS = { civ: ['Habitant', 'Apprenti', 'Compagnon', 'Maître', 'Notable'], mil: ['Recrue', 'Soldat', 'Sergent', 'Capitaine', 'Commandant'] }, RANK_XP = [0, 8, 25, 60, 120];
  VS.rank = function (p) { var r = 0; for (var i = 0; i < 5; i++) if (p.xp >= RANK_XP[i]) r = i; return r; };
  VS.rankName = function (p) { return RANKS[p.kills >= 3 ? 'mil' : 'civ'][VS.rank(p)]; };
  VS.xp = function (p, n) { var r = VS.rank(p); p.xp += n * (VS.city.built.bibliotheque === true ? 1.5 : 1); if (VS.rank(p) > r) { p.maxHp += 2; p.hp += 2; p.loy = Math.min(1, p.loy + 0.08); VS.news(p.name + ' passe au rang : ' + VS.rankName(p).toLowerCase(), 'good'); if (VS.stage) VS.stage('rang', p); } };
  VS.aff = function (a, b, d) { var k = a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id; if (S.aff[k] == null) S.aff[k] = rand(-0.1, 0.3); if (d) S.aff[k] = clamp(S.aff[k] + d, -1, 1); return S.aff[k]; };

  var WEAP = VS.WEAPONS = {
    poings: { n: 'poings', reach: 1.35, dmg: 1.3, cd: 0.85, force: 0.5, style: 'jab' },
    epee: { n: 'épée', reach: 1.85, dmg: 3, cd: 0.9, force: 0.7, style: 'slash', mat: 8, ore: 0 },
    lance: { n: 'lance', reach: 2.7, dmg: 2.6, cd: 1.0, force: 0.65, style: 'thrust', mat: 7, ore: 0 },
    marteau: { n: 'marteau', reach: 2.0, dmg: 4.2, cd: 1.7, force: 1.2, style: 'slam', aoe: 1.8, mat: 11, ore: 0 },
    arc: { n: 'arc', reach: 13, dmg: 2.2, cd: 1.5, force: 0.4, style: 'shoot', ranged: true, mat: 6, ore: 0 },
    cristal: { n: 'épée de cristal', reach: 2.0, dmg: 5, cd: 0.8, force: 0.9, style: 'slash', mat: 6, ore: 3 }
  };
  var POW = VS.POWERS = {
    loupgarou: { n: 'Loup-garou', form: true, reach: 1.9, dmg: 4.2, cd: 0.75, force: 0.85 },
    ours: { n: 'Ours de guerre', form: true, reach: 2.2, dmg: 5.5, cd: 1.15, force: 1.2 },
    feu: { n: 'Feu', reach: 11, dmg: 4.5, cd: 3.4, color: 0xff7a1c },
    foudre: { n: 'Foudre', reach: 12, dmg: 6, cd: 3.8, color: 0xbfe0ff },
    glace: { n: 'Glace', reach: 9, dmg: 2.6, cd: 4, color: 0x9fe8ff },
    terre: { n: 'Terre', reach: 3.4, dmg: 3.6, cd: 3.6, color: 0x9a7a4a }
  };

  function looks(p) {
    var cs = p.corrSt || 0; return { skin: cs > 1 ? VS.mix(p.skin, 0x6e6a80, cs === 2 ? 0.35 : 0.7) : p.skin, hair: p.hair, hairStyle: p.hairStyle, stubble: p.stubble, tier: p.tier, job: p.job, armor: p.armor,
      top: p.job === 'enquêteur' ? 0x4a3d30 : p.tier === 0 ? p.rag : p.tier === 1 ? VS.shade(p.color, 0.6) : p.color, pants: p.tier < 2 ? p.ragP : 0x3a3e4a, boots: p.tier < 2 ? 0x3a2c20 : 0x241a14 };
  }
  VS.redress = function (p) {
    var t = p.tier, r = VS.rank(p);
    if (p.money >= 25 || p.xp >= 8) t = Math.max(t, 1);
    if ((p.money >= 70 || r >= 2) && VS.city.firstBuilding) t = Math.max(t, 2);
    if (p.money >= 170 || r >= 3) t = Math.max(t, 3);
    if (r >= 4 || VS.city.mayor === p && VS.city.elected) t = 4;
    p.tier = t;
    var sig = [t, p.job, p.armor, p.corrSt > 1 ? p.corrSt : 0].join();
    if (sig !== p.sig) { p.sig = sig; p.rig.dress(looks(p)); }
  };

  VS.makePerson = function (x, z, morph) {
    var used = S.people.map(function (q) { return q.name; }), free = NAMES.filter(function (n) { return used.indexOf(n) < 0; });
    var name = pick(free.length ? free : NAMES); if (!morph) morph = VS.makeMorph({ f: FEM.indexOf(name) >= 0 ? true : NEU.indexOf(name) >= 0 ? null : false });
    var keys = Object.keys(TRAITS), t1 = pick(keys), t2 = pick(keys.filter(function (k) { return k !== t1 && k !== TRAITS[t1]; }));
    var p = {
      id: S.nextId++, name: name, traits: [t1, t2], x: x, z: z, yaw: rand(0, TAU), spd: 0, mass: 1, height: 1.85,
      skin: pick([0xe8bd96, 0xd9a27a, 0xc08862, 0x9a6a48, 0x74503a, 0xf0cba8]), hair: pick([0x1c1410, 0x3a2617, 0x6a4526, 0xa57a44, 0x8a3a24, 0x55504c]), hairStyle: VS.irand(0, 2), stubble: Math.random() < 0.7,
      rag: pick([0x6d6355, 0x5e594c, 0x74604a, 0x575c50, 0x665058]), ragP: pick([0x4a4236, 0x3f3b33, 0x55483a]), color: pick([0x9a3f34, 0x3c5c80, 0x4f7048, 0x8a6a2c, 0x6a4a78, 0x2f6a68, 0xa8603a, 0x7a3050]),
      tier: 0, hp: 16, maxHp: 16, hunger: rand(0.1, 0.4), social: rand(0.1, 0.5), anger: 0, loy: rand(0.5, 0.7), money: rand(2, 8), xp: 0, kills: 0,
      job: null, weapon: null, off: null, armor: 0, power: null, spouse: null, bff: null, knows: {}, grudge: {}, grief: 0, corr: 0, corrBy: null, cd: 0, powCd: 0, task: null, thought: '', thinkT: 0, away: false, dead: false
    };
    if (has(p, 'loyal')) p.loy += 0.2;
    p.morph = morph || VS.makeMorph(); p.rig = new VS.Humanoid(null, p.morph); p.body = function () { return p.form || p.rig; };
    p.bar = new VS.HealthBar(1.1, 0x74c255);
    S.people.push(p); VS.redress(p); p.rig.root.position.set(x, 0, z);
    return p;
  };
  VS.removePerson = function (p) {
    p.gone = true; VS.endForm(p); p.rig.dispose(); p.bar.dispose(); if (p.carry) { VS.scene.remove(p.carry); p.carry = null; }
    var i = S.people.indexOf(p); if (i >= 0) S.people.splice(i, 1);
    S.people.forEach(function (q) { if (q.spouse === p) q.spouse = null; if (q.bff === p) q.bff = null; if (q.task && q.task.who === p) q.task = null; });
    S.kids.forEach(function (k) { k.parents = k.parents.filter(function (q) { return q !== p; }); });
  };
  VS.startForm = function (p) {
    if (p.form) return;
    var wolf = p.power === 'loupgarou';
    p.form = VS.makeCreature(p.power, 0);
    p.form.setScale(wolf ? 1.22 : 1.5); p.form.root.rotation.y = p.yaw; p.form.root.position.set(p.x, 0, p.z); p.rig.removeDoll(); p.rig.root.visible = false;
    p.form.attack('rugit', 1.1, 0.5); if (VS.stage) VS.stage('forme', p); VS.puff(p.x, 1, p.z, 0x2a2030, 22, 3, 0.3); VS.sfx('growl', p); VS.news(p.name + ' prend la forme : ' + POW[p.power].n.toLowerCase());
  };
  VS.endForm = function (p) { if (!p.form) return; p.form.dispose(); p.form = null; p.rig.root.visible = true; };

  VS.hurtPerson = function (p, dmg, fx, fz, force, by) {
    if (p.clan) return VS.hurtUnit(p, dmg, fx, fz, force, by); if (p.isMob) return VS.hurtAlly(p, dmg, fx, fz, force, by);
    if (p.dead || p.away || S.t < p.safeUntil) return; if (by && by.isMob) dmg *= VS.menace(by, p);
    if (by && by.isMob && VS.dodges(p, by)) return;
    var red = (p.armor === 2 ? 0.55 : p.armor === 1 ? 0.7 : 1) * (p.form ? 0.6 : 1) * (1 - VS.rank(p) * 0.04) * VS.city.wallK() * (by && by.isMob ? VS.guarded(p, by, fx, fz) : 1);
    VS.strike(p, dmg * red, fx, fz, force);
    if (by && by.isMob) { by.hurtSomeone = true; p.lastBy = by; VS.notePrey(by, p, dmg * red); VS.noteDanger(p.x, p.z, 0.4); }
    VS.city.vibe(-0.12, 'habitant blessé');
    if (p.carry) { VS.scene.remove(p.carry); p.carry = null; p.task = null; }
    if (p.hp <= 0) VS.city.fallen(p, by);
  };

  // ---------- combat ----------
  function power(p) { return p.power && POW[p.power]; }
  VS.strength = function (p) { return 1.5 + (p.weapon ? 2.2 + (WEAP[p.weapon].t || 0) * 0.7 : 0) + (p.off ? 0.6 : 0) + p.armor * 1.5 + (p.power ? 5 : 0) + VS.rank(p); };
  function dmgK(p, m) { return (1 + VS.rank(p) * 0.15) * (p.loy > 0.8 ? 1.15 : 1) * (m.nem && p.grudge[m.nem.id] ? 1.5 : 1) * (p.bff && !p.bff.dead && dist(p, p.bff) < 6 ? 1.25 : 1) * (has(p, 'courageux') ? 1.1 : 1) * (VS.city.built.caserne === true ? 1.2 : 1); }
  VS.dmgK = dmgK;
  function land(p, m, dmg, force) { if (m.dead || m.gone) return; var fam, e = VS.edge(p, m, fam = p.form ? 'mains' : p.weaponNow && p.weaponNow !== WEAP[p.weapon || 'poings'] ? 'magie' : null); fam = fam || VS.famOf(p); m.lastFam = fam; VS.noteHit(fam, m, e); dmg *= VS.hardened(fam); if (e > 1) { dmg *= e; VS.puff(m.x, 1.4, m.z, 0xffd060, 7, 4, 0.08); } else if (e < 1) { dmg *= e; VS.puff(m.x, 1.4, m.z, 0x9aa0a6, 3, 2, 0.07); } VS.hurtMob(m, dmg * dmgK(p, m), p.x, p.z, force, p); }
  function fight(p, m, dt) {
    var P = power(p), d = dist(p, m), extra = m.radius || 0.4;
    if (P && P.form) VS.startForm(p);
    if (P && !P.form && p.powCd <= 0 && d < P.reach + extra) {
      p.powCd = P.cd; p.cd = 0.8; p.weaponNow = P; VS.face(p, m.x, m.z, 1); p.rig.attack(p.power === 'terre' ? 'slam' : 'cast', 0.85, 0.4); p.rig.hold(null);
      p.pending = { t: 0.4, f: function () { cast(p, m, P); } };
      return;
    }
    if (p.form) p.weaponNow = P; else p.weaponNow = WEAP[p.weapon || 'poings'];
    var w = p.weaponNow;
    if (!p.form) p.rig.hold(p.weapon);
    if (w.ranged && d < 4) { VS.move(p, p.x * 2 - m.x, p.z * 2 - m.z, 2.6, dt); return; }
    if (p.rl === 'pique' && d < 1.5 && p.cd > 0.2) { VS.strafe(p, m, 0.2, 1, 2.6, dt); return; }
    if (p.cd > 0.35 && d < w.reach + extra && (p.rl === 'flanc' || p.rl === 'choc')) { VS.strafe(p, m, p.id % 2 ? 1 : -1, p.rl === 'choc' ? 0.45 : 0.1, 1.7, dt); return; }
    if (p.foe === m && p.slot && !m.flying && !w.ranged && d > w.reach + extra * 0.8 && d < 9) { var sa = Math.atan2(p.x - m.x, p.z - m.z), wa = m.yaw + p.slot, da = Math.atan2(Math.sin(wa - sa), Math.cos(wa - sa)), sr = Math.min(d, w.reach + extra + 1.2); if (Math.abs(da) > 0.5) { sa += clamp(da, -0.9, 0.9); VS.move(p, m.x + Math.sin(sa) * sr, m.z + Math.cos(sa) * sr, (p.form ? 5.6 : 4.1) * (w.slow || 1), dt); return; } }
    if (d > w.reach + extra * 0.8 || (m.flying && !w.ranged && d > w.reach + 0.8)) { VS.move(p, m.x, m.z, p.form ? 5.6 : 3.9 * (w.slow || 1), dt); return; }
    VS.face(p, m.x, m.z, dt);
    if (p.cd > 0) return;
    p.cd = w.cd * rand(0.9, 1.25);
    var style = w.style || 'claw'; if (style === 'jab') { p.combo = !p.combo; style = p.combo ? 'jab' : 'cross'; }
    var hitT = VS.HITT[style] || 0.32; if (style === 'slash' && (p.swing = !p.swing)) style = 'revers'; else if (style === 'cross' && Math.random() < 0.35) style = 'kick';
    if (Math.random() < 0.4) VS.effort(p, 'coup'); if (p.form) p.form.attack(null, 0.7, hitT); else p.rig.attack(style, hitT + (style === 'lourd' ? 0.6 : 0.4), hitT);
    p.pending = { t: hitT, f: function () {
      if (m.dead || m.gone || p.down > 0) return;
      if (w.ranged) { VS.sfx('bow', p); VS.shoot(p, 1.4, m, w.magic || 0xe8dcb0, w.magic ? 0.2 : 0.06, w.magic ? 18 : 28, function (t) { land(p, t, w.dmg, w.force); }); return; }
      if (dist(p, m) > w.reach + extra + 0.6) return;
      VS.sfx('sword', p);
      if (w.aoe) { VS.ring(m.x, m.z, w.aoe + 0.6, 0xc8b490); S.mobs.forEach(function (o) { if (o !== m && dist(o, m) < w.aoe) land(p, o, w.dmg * 0.6, w.force); }); }
      land(p, m, w.dmg * (p.form ? 1 : VS.weaponHit(p, m, w)), w.force);
    } };
  }
  // contre un membre d'un autre royaume, on se bat sans ce que l'on sait des bêtes
  VS.fight = function (p, m, dt) { if (m.clan || !m.D) VS.duel(p, m, dt, p.anim); else fight(p, m, dt); };
  function cast(p, m, P) {
    if (p.down > 0 || p.dead || m.dead || m.gone) return;
    var k = p.power;
    if (k === 'feu') { VS.sfx('fire', p); VS.shoot(p, 1.6, m, P.color, 0.42, 17, function (t) { VS.ring(t.x, t.z, 2.8, 0xff7a1c); VS.puff(t.x, 1, t.z, 0xffb43a, 16, 4, 0.24); S.mobs.forEach(function (o) { if (dist(o, t) < 2.4) land(p, o, P.dmg * (o === t ? 1 : 0.6), 0.9); }); }); }
    else if (k === 'foudre') { VS.sfx('thunder', p); var a = { x: m.x, y: 16, z: m.z }, b = { x: m.x, y: m.flying ? m.alt : 1, z: m.z }; VS.bolt(a, b); VS.bolt(a, b, 0x7fb8ff); VS.bolt({ x: p.x, y: 2.2, z: p.z }, b); VS.ring(m.x, m.z, 2, 0xbfe0ff); land(p, m, P.dmg, 1); }
    else if (k === 'glace') { VS.sfx('ice', p); VS.ring(m.x, m.z, 3.2, 0x9fe8ff); VS.puff(m.x, 1, m.z, 0xd8f6ff, 20, 3, 0.18); S.mobs.forEach(function (o) { if (dist(o, m) < 3) { o.slow = 4; land(p, o, P.dmg, 0.3); } }); }
    else if (k === 'terre') { VS.sfx('crumble', p); VS.ring(p.x, p.z, P.reach + 1, 0x9a7a4a); VS.puff(p.x, 0.3, p.z, 0x8a6a42, 22, 4, 0.3); S.mobs.forEach(function (o) { if (!o.flying && dist(o, p) < P.reach + 0.6) land(p, o, P.dmg, 1.3); }); }
    VS.xp(p, 0.3);
  }
  VS.nearestMob = function (a, range, filter) { var best = null, bd = range; S.mobs.forEach(function (m) { if (m.dead || m.gone || (filter && !filter(m))) return; var d = dist(a, m); if (m.mode === 'cite' && d > 13) return; if (d < bd) { bd = d; best = m; } }); if (!filter && VS.realms && VS.realms.hot2()) S.units.forEach(function (u) { if (u.dead || u.ko || u.lost) return; var d = dist(a, u); if (d < bd && d < (u.order && u.order.k === 'guerre' ? 40 : u.foe === a ? 10 : 4) && VS.hostile(a, u)) { bd = d; best = u; } }); return best; };

  // ---------- tâches ----------
  function door(o, side, off) { var w = o.w / 2 + off, d = o.d / 2 + off; return side === 'w' ? { x: o.x - w, z: o.z } : side === 'e' ? { x: o.x + w, z: o.z } : side === 'n' ? { x: o.x, z: o.z - d } : { x: o.x, z: o.z + d }; }
  VS.door = door;
  VS.think = function (p) {
    var C = VS.city;
    p.task = null; p.rig.hold(null);
    if (C.mood < 25 && Math.random() < 0.25) return set(p, 'strike', 'fait grève', { dur: 8, x: rand(-6, 6), z: rand(6, 11) });
    if (p.hunger > 0.62 && C.food >= 1) { var s = pick(W.seats); return set(p, 'eat', 'va manger au feu', { x: s.x, z: s.z, yaw: s.yaw, dur: 7 }); }
    if (p.social > (has(p, 'sociable') ? 0.5 : has(p, 'solitaire') ? 0.9 : 0.7)) {
      var fr = S.people.filter(function (q) { return q !== p && !q.dead && !q.away && q.task && ['eat', 'gather', 'trade', 'stroll', 'police'].indexOf(q.task.k) >= 0 && dist(p, q) < 30; }).sort(function (a, b) { return VS.aff(p, b) - VS.aff(p, a) + rand(-0.4, 0.4); })[0];
      if (fr) return set(p, 'talk', 'discute avec ' + fr.name, { who: fr, dur: 5 });
    }
    if (has(p, 'paresseux') && Math.random() < 0.18) return set(p, 'stroll', 'flâne', { x: rand(-14, 14), z: rand(-8, 14), dur: 6 });
    if (VS.thinkDoubt(p)) return;
    var site = C.sites.length ? C.sites[0] : null, j = p.job;
    if (j === 'enquêteur') return VS.thinkInquiry(p);
    var need = C.need();
    if (p.weapon && (j === 'policier' || p.kills > 1) && Math.random() < 0.55) { var esc = S.people.filter(function (q) { return q !== p && !q.dead && !q.away && q.task && q.task.k === 'gather' && q.task.phase === 0 && q.task.node && !q.weaponed && (VS.dangerAt(q.task.node.x, q.task.node.z) > 0.6 || q.task.node.x > 74) && !S.people.some(function (r) { return r.task && r.task.k === 'escorte' && r.task.who === q; }); })[0]; if (esc) return set(p, 'escorte', 'escorte ' + esc.name, { who: esc }); }
    if (j === 'constructeur' && site) return set(p, 'build', 'construit : ' + site.name, { site: pick(C.sites), dur: 25 });
    if (j === 'porteur' && site) return set(p, 'haul', 'porte des matériaux', { site: pick(C.sites), phase: 0 });
    if (j === 'policier') return set(p, 'police', 'patrouille', { i: VS.irand(0, 3), dur: 40 });
    if (j === 'commerçant' && (C.built.marche === true || C.built.boulangerie === true)) { var b = W.PUBLIC[C.built.marche === true ? 'marche' : 'boulangerie'], dp = door(b, b.door, 2.2); return set(p, 'trade', 'tient son étal', { x: dp.x, z: dp.z + rand(-2, 2), dur: 20 }); }
    var res = { cueilleur: 'farm', chasseur: 'hunt', 'bûcheron': 'wood', mineur: 'ore' }[j];
    if (j === 'constructeur') res = need === 'farm' || need === 'hunt' ? 'wood' : need;
    var plenty = C.food > S.people.length * 5 + 10;
    if ((plenty && (res === 'farm' || res === 'hunt')) || (C.ore > 14 && res === 'ore')) res = Math.random() < 0.5 ? 'wood' : 'stone';
    if (C.sites.length === 0 && C.mat() < 30 && Math.random() < 0.3) res = C.wood < C.stone ? 'wood' : 'stone';
    if (need === 'farm' && C.food < 5) res = pick(['farm', 'hunt']);
    if (!res) { // sans métier fixe : selon ce qui manque à la ville
      if (site && Math.random() < 0.45) return set(p, 'build', 'construit : ' + site.name, { site: pick(C.sites), dur: 20 });
      res = need;
    }
    if (res === 'hunt') return set(p, 'hunt', 'part chasser', { phase: 0 });
    var label = { farm: 'part cueillir', wood: 'va couper du bois', stone: 'va tailler la pierre', ore: 'cherche du minerai', mine: 'cherche du minerai' };
    return set(p, 'gather', label[res], { res: res, phase: 0, hits: 0 });
  };
  function set(p, k, thought, o) { o = o || {}; o.k = k; o.tm = 0; p.task = o; p.thought = thought; return o; }
  VS.setTask = set;

  var TOOL = { farm: 'faux', wood: 'hache_b', stone: 'pioche', ore: 'pioche' };
  function carryMesh(p, res) {
    var g = new THREE.Group();
    if (res === 'wood') { VS.box(g, 1.2, 0.2, 0.2, 0x7d5a34, 0, 0, 0); VS.box(g, 1.2, 0.2, 0.2, 0x6b4a2a, 0, 0, 0.22); VS.box(g, 1.2, 0.2, 0.2, 0x8a6a40, 0, 0.2, 0.11); }
    else if (res === 'stone') VS.box(g, 0.6, 0.45, 0.55, 0x8d877a, 0, 0.08, 0);
    else if (res === 'ore') { VS.box(g, 0.42, 0.34, 0.42, 0x4a4248, 0, 0, 0); VS.box(g, 0.16, 0.36, 0.16, VS.mat(0xb07ae8, 0x3a1466), 0, 0.25, 0); }
    else if (res === 'meat') { VS.box(g, 0.75, 0.3, 0.45, 0x9a4a3a, 0, 0.05, 0); VS.box(g, 0.2, 0.12, 0.12, 0xe6ddc8, 0.45, 0.05, 0); }
    else if (res === 'crate') VS.box(g, 0.6, 0.45, 0.6, 0x8a6a40, 0, 0.08, 0);
    else { VS.box(g, 0.65, 0.3, 0.45, 0x9a7a44, 0, 0, 0); VS.box(g, 0.55, 0.22, 0.36, 0xd7b450, 0, 0.2, 0); }
    VS.scene.add(g); p.carry = g;
  }
  function deliver(p, res) {
    if (p.carry) { VS.scene.remove(p.carry); p.carry = null; }
    VS.city.deliver(p, res); VS.xp(p, 0.8); p.task = null;
  }

  function doTask(p, dt) {
    var T = p.task, C = VS.city, spd = (has(p, 'travailleur') ? 3.7 : has(p, 'paresseux') ? 2.7 : 3.2) * (C.mood >= 75 ? 1.1 : 1) * VS.allure(p);
    T.tm += dt;
    var st = p.anim;
    switch (T.k) {
      case 'eat':
        if (VS.move(p, T.x, T.z, spd, dt, 0.25) || T.there) { T.there = true; st.sit = true; p.yaw = VS.angLerp(p.yaw, T.yaw, dt * 8); T.dur -= dt; p.hunger = Math.max(0, p.hunger - dt * 0.14); p.hp = Math.min(p.maxHp, p.hp + dt * 0.8); if (T.dur <= 0) { C.food = Math.max(0, C.food - 1); p.hunger = 0.05; p.task = null; C.vibe(0.3, 'repas partagé'); } }
        else if (T.tm > 40) p.task = null;
        break;
      case 'talk': {
        var q = T.who; if (!q || q.dead || q.away || T.tm > 25) { p.task = null; break; }
        if (VS.move(p, q.x, q.z, spd, dt, 1.5)) {
          VS.face(p, q.x, q.z, dt); if (q.down <= 0) VS.face(q, p.x, p.z, dt); q.chat = 0.2; T.dur -= dt;
          if (T.dur <= 0) { var good = Math.random() < (has(p, 'colérique') ? 0.65 : 0.85); VS.aff(p, q, good ? (has(p, 'sociable') ? 0.14 : 0.1) : -0.16); p.social = 0; q.social = Math.max(0, q.social - 0.5); C.share(p, q);
            if (!good && VS.aff(p, q) < -0.1 && (has(p, 'colérique') || has(q, 'colérique'))) { set(p, 'brawl', 'se bagarre avec ' + q.name, { who: q, dur: 6 }); set(q, 'brawl', 'se bagarre avec ' + p.name, { who: p, dur: 6 }); C.vibe(-2, 'bagarre'); VS.news('bagarre entre ' + p.name + ' et ' + q.name, 'bad'); } else p.task = null; }
        }
        break;
      }
      case 'brawl': {
        var f = T.who; if (!f || f.dead || f.away || T.tm > T.dur) { p.task = null; p.anger = 0.2; break; }
        st.combat = true; if (VS.move(p, f.x, f.z, spd, dt, 1.25)) { VS.face(p, f.x, f.z, dt); if (p.cd <= 0) { p.cd = rand(0.8, 1.5); p.combo = !p.combo; p.rig.attack(p.combo ? 'jab' : 'cross', 0.65, 0.28); p.pending = { t: 0.28, f: function () { if (!f.dead && dist(p, f) < 1.8 && f.down <= 0) VS.strike(f, Math.min(0.8, Math.max(0, f.hp - 4)), p.x, p.z, 0.55); } }; } }
        break;
      }
      case 'gather': {
        if (T.phase === 0) {
          if (!T.node || T.node.hp <= 0) { var best = null, bd = 1e9; best = VS.pickNode(p, T.res); T.node = best; T.rich = best && best.rich; if (!best) { p.task = null; break; } }
          var n = T.node;
          if (VS.move(p, n.x, n.z - 0.2, spd, dt, 1.5)) {
            VS.face(p, n.x, n.z, dt); p.rig.hold(TOOL[T.res]); st.work = true;
            if (p.cd <= 0) { p.cd = has(p, 'travailleur') ? 0.75 : 0.95; p.rig.attack('work', 0.72, 0.36); p.pending = { t: 0.36, f: function () { n.shake = 0.25; VS.sfx(T.res === 'stone' || T.res === 'ore' ? 'stone' : 'chop', p); VS.puff(n.x, 1, n.z, { farm: 0xd7b450, wood: 0x8a6a40, stone: 0xa8a296, ore: 0xb07ae8 }[T.res], 4, 2);
              if (++T.hits >= 4) { n.hp--; if (n.hp <= 0) { n.m.visible = false; n.regrow = S.t + 40; } T.phase = 1; p.rig.hold(null); carryMesh(p, T.res); } } }; }
          }
          if (T.tm > 95) p.task = null;
        } else { st.carry = true; if (VS.move(p, W.DEPOT.x - 1 + (p.id % 3), W.DEPOT.z, spd * 0.92, dt, 1.2) || T.tm > 190) { p.richK = T.rich; deliver(p, T.res); p.richK = 1; } }
        break;
      }
      case 'hunt': {
        if (T.phase === 0) {
          var an = null, ad = 1e9; W.animals.forEach(function (a) { if (a.dead) return; var d = dist(p, a) + VS.dangerAt(a.x, a.z) * 14; if (d < ad) { ad = d; an = a; } });
          if (!an) { p.task = null; break; }
          p.rig.hold('arc');
          if (ad > 7) VS.move(p, an.x, an.z, spd, dt); else { VS.face(p, an.x, an.z, dt); st.combat = true; if (p.cd <= 0) { p.cd = 1.5; p.rig.attack('shoot', 0.85, 0.42); p.pending = { t: 0.42, f: function () { VS.sfx('bow', p); VS.shoot(p, 1.4, an, 0xe8dcb0, 0.06, 24, function () { an.hp--; an.rig.react(an.x - p.x, an.z - p.z, 0.9); if (an.hp <= 0) { an.dead = true; an.back = S.t + 25; an.rig.root.visible = false; VS.puff(an.x, 0.7, an.z, 0x9a4a3a, 8, 2); if (p.task === T) { T.phase = 1; T.ax = an.x; T.az = an.z; } } }); } }; } }
          if (T.tm > 60) p.task = null;
        } else if (T.phase === 1) { p.rig.hold(null); if (VS.move(p, T.ax, T.az, spd, dt, 0.9)) { T.phase = 2; carryMesh(p, 'meat'); } }
        else { st.carry = true; if (VS.move(p, W.DEPOT.x, W.DEPOT.z, spd * 0.9, dt, 1.3) || T.tm > 140) deliver(p, 'hunt'); }
        break;
      }
      case 'conte': { // la veillée
        if (T.who && (!T.who.task || T.who.task.k !== 'conte') || T.tm > 80) { p.task = null; break; } p.rig.hold(null);
        if (VS.move(p, T.x, T.z, spd * 1.1, dt, 0.5)) { st.sit = true; VS.face(p, T.who ? T.who.x : W.FIRE.x, T.who ? T.who.z : W.FIRE.z - 9, dt); } break;
      }
      case 'escorte': { // un bras armé accompagne ceux qui récoltent loin
        var q3 = T.who; if (!q3 || q3.dead || q3.away || !q3.task || (q3.task.k !== 'gather' && q3.task.k !== 'hunt') || T.tm > 150) { p.task = null; break; }
        p.rig.hold(p.weapon); if (VS.move(p, q3.x + Math.sin(q3.yaw + 2) * 2.2, q3.z + Math.cos(q3.yaw + 2) * 2.2, spd * 1.05, dt, 1.4)) VS.face(p, q3.x + Math.sin(S.t * 0.5 + p.id) * 20, q3.z + Math.cos(S.t * 0.5 + p.id) * 20, dt); break;
      }
      case 'build': {
        var si = T.site; if (!si || si.done || T.tm > T.dur) { p.task = null; break; }
        if (!T.spot) T.spot = VS.door(si, pick(['n', 's', 'e', 'w']), 1.1);
        if (VS.move(p, T.spot.x, T.spot.z, spd, dt, 0.6) || T.there) { T.there = true; VS.face(p, si.x, si.z, dt); p.rig.hold('marteau_c'); st.work = true;
          if (p.cd <= 0) { p.cd = 0.62; p.rig.attack('work', 0.56, 0.3); p.pending = { t: 0.3, f: function () { VS.sfx('build', p); C.buildHit(p, si, 1.3); } }; } }
        else if (T.tm > 20) { T.spot = VS.door(si, pick(['n', 's', 'e', 'w']), 1.1); T.tm = 0; }
        break;
      }
      case 'haul': {
        var sj = T.site; if (!sj || sj.done || T.tm > 60) { if (p.carry) { VS.scene.remove(p.carry); p.carry = null; } p.task = null; break; }
        if (T.phase === 0) { if (VS.move(p, W.DEPOT.x, W.DEPOT.z, spd, dt, 1.4)) { T.phase = 1; carryMesh(p, 'crate'); } }
        else { st.carry = true; var dd = VS.door(sj, 's', 1.1); if (VS.move(p, dd.x, dd.z, spd, dt, 1.5)) { C.buildHit(p, sj, 7); VS.scene.remove(p.carry); p.carry = null; p.task = null; VS.xp(p, 0.6); } }
        break;
      }
      case 'police': {
        var trouble = S.people.filter(function (q) { return q !== p && q.task && q.task.k === 'brawl'; })[0];
        if (trouble) { if (VS.move(p, trouble.x, trouble.z, 4.2, dt, 1.6)) { var o = trouble.task.who; trouble.task = null; if (o) o.task = null; VS.news(p.name + ' sépare une bagarre'); C.vibe(1, 'police'); VS.xp(p, 1); } break; }
        var R = [[-27, -6], [27, -6], [27, 12], [-27, 12]][T.i % 4];
        if (VS.move(p, R[0], R[1], 2.6, dt, 1)) T.i++;
        if (T.tm > T.dur) p.task = null;
        break;
      }
      case 'trade': if (VS.move(p, T.x, T.z, spd, dt, 0.8)) { p.yaw = VS.angLerp(p.yaw, W.PUBLIC.marche.x < 0 ? Math.PI / 2 : -Math.PI / 2, dt * 6); T.dur -= dt; T.pay = (T.pay || 0) + dt; if (T.pay > 5) { T.pay = 0; C.sale(p); } if (T.dur <= 0) p.task = null; } if (T.tm > 60) p.task = null; break;
      case 'stroll': case 'strike': if (VS.move(p, T.x, T.z, 1.8, dt, 0.6)) { T.dur -= dt; if (T.k === 'strike') { st.cheer = Math.sin(S.t * 3 + p.id) > 0.4; } if (T.dur <= 0) p.task = null; } if (T.tm > 30) p.task = null; break;
      case 'party': if (VS.move(p, T.x, T.z, spd, dt, 0.8)) { st.cheer = Math.sin(S.t * 2.5 + p.id * 2) > -0.2; p.yaw += dt * 1.2; } if (T.tm > T.dur) p.task = null; break;
      case 'funeral': if (VS.move(p, T.x, T.z, 2.4, dt, 0.5)) { st.sad = true; VS.face(p, T.fx, T.fz, dt); } if (T.tm > T.dur) p.task = null; break;
      case 'shelter': if (VS.move(p, T.x, T.z, 3.8, dt, 1)) { st.sad = true; } if (!C.wave && !C.alert && !VS.nearestMob(p, 14)) p.task = null; break;
      case 'flee': {
        var th = VS.nearestMob(p, 18); if (!th || T.tm > 8) { p.task = null; break; }
        var dx = p.x - th.x, dz = p.z - th.z, l = Math.hypot(dx, dz) || 1; VS.move(p, p.x + dx / l * 6 - p.x * 0.15, p.z + dz / l * 6 - p.z * 0.15, 4.2, dt);
        break;
      }
      case 'defend': {
        var m = p.foe && !p.foe.dead && !p.foe.gone && dist(p, p.foe) < 70 ? p.foe : VS.nearestMob(p, C.wave || C.alert ? 90 : 18);
        st.combat = true; p.rig.hold(p.weapon);
        if (!m) { p.task = null; break; }
        if (p.hp < p.maxHp * (has(p, 'courageux') ? 0.15 : 0.3) && dist(p, m) < 6 && S.people.length > 2) { set(p, 'shelter', 'se replie, blessé', { x: W.FIRE.x + rand(-4, 4), z: W.FIRE.z + rand(-3, 5) }); break; }
        if (C.wave && VS.holdLine(p, dt, st)) break;
        if (C.wave && p.thought !== 'défend la ville') p.thought = 'défend la ville';
        if (C.wave && dist(m, W.FIRE) > 52 && dist(p, m) > 16) { VS.move(p, clamp(m.x, -32, 32) + (p.id % 5 - 2), clamp(m.z, -20, 20) + (p.id % 3 - 1) * 2, 3.4, dt, 1.5); break; }
        VS.fight(p, m, dt);
        break;
      }
      case 'raid': {
        var R2 = C.raid; if (!R2) { p.task = null; break; }
        var mm = p.foe && !p.foe.dead && !p.foe.gone && dist(p, p.foe) < 18 ? p.foe : VS.nearestMob(p, 16);
        st.combat = !!mm; p.rig.hold(p.weapon);
        if (mm) VS.fight(p, mm, dt); else VS.move(p, R2.camp.x - 3 + (p.id % 4) * 1.6, R2.camp.z + (p.id % 3) * 1.5, R2.home ? 3 : 3.5, dt, 1.5);
        break;
      }
      case 'doute': case 'preche': case 'sabotage': case 'indice': case 'interroge': case 'traque': case 'fuite': case 'mutation': VS.stepCorrTask(p, T, dt, st, spd); break;
      case 'guerre': case 'ambassade': case 'recoit': VS.stepOrder(p, T, dt, st, spd); break;
      case 'prie': VS.stepPrayer(p, T, dt, st, spd); break;
      case 'scene': VS.stepScene(p, T, dt, st, spd); break;
      case 'extinguish': { var fr0 = T.fire; if (!fr0 || fr0.out) { p.task = null; break; } if (VS.move(p, fr0.x + T.ox, fr0.z + T.oz, 4.2, dt, 0.8)) { VS.face(p, fr0.x, fr0.z, dt); st.work = true; if (p.cd <= 0) { p.cd = 1; p.rig.attack('cast', 0.8, 0.35); p.pending = { t: 0.35, f: function () { fr0.hp -= 1; VS.puff((p.x + fr0.x) / 2, 1.6, (p.z + fr0.z) / 2, 0x9fd0e8, 7, 2, 0.12); VS.sfx('ice', p); } }; } } break; }
      case 'return': if (VS.move(p, T.x, T.z, 3.4, dt, 2) || T.tm > 60) p.task = null; break;
      case 'rampage': {
        var v = null, vd = 1e9; S.people.forEach(function (q) { if (q !== p && !q.dead && !q.away) { var d = dist(p, q); if (d < vd) { vd = d; v = q; } } });
        st.combat = true; if (v) { if (vd > 1.4) VS.move(p, v.x, v.z, 4, dt); else if (p.cd <= 0) { p.cd = 1.2; p.rig.attack('claw', 0.7, 0.3); p.pending = { t: 0.3, f: function () { if (dist(p, v) < 2) VS.strike(v, Math.min(2.5, Math.max(0, v.hp - 3)), p.x, p.z, 1); } }; } }
        if (T.tm > T.dur) { p.monster = false; p.rig.setScale(1); p.sig = ''; VS.redress(p); p.grief = 0; p.task = null; VS.news(p.name + ' revient à la raison', 'good'); C.vibe(4, 'retour au calme'); }
        break;
      }
    }
    if (p.task && p.task.tm > 160 && ['defend', 'raid', 'rampage', 'shelter', 'guerre', 'ambassade'].indexOf(p.task.k) < 0) p.task = null;
  }

  VS.stepPerson = function (p, dt) {
    if (p.away || p.dead) return;
    var C = VS.city;
    p.cd -= dt; p.powCd -= dt; if (p.chat > 0) p.chat -= dt;
    p.hunger = Math.min(1, p.hunger + dt / 110); p.social = Math.min(1, p.social + dt / (has(p, 'sociable') ? 45 : 90)); p.anger = Math.max(0, p.anger - dt * (C.built.cafe === true ? 0.02 : 0.008));
    if (p.hunger > 0.9) p.anger = Math.min(1, p.anger + dt * 0.02);
    if (S.t - p.hurtT > 8 || p.hurtT == null) p.hp = Math.min(p.maxHp, p.hp + dt * (C.built.hopital === true ? 0.55 : 0.25));
    p.spd = 0; p.anim = { speed: 0 };
    if (p.pending) { p.pending.t -= dt; if (p.pending.t <= 0) { var f = p.pending.f; p.pending = null; if (!(p.down > 0)) f(); } }
    var down = VS.stepDown(p, dt);
    if (!down) {
      p.thinkT -= dt;
      if (p.thinkT <= 0 && !p.monster) {
        p.thinkT = 0.4;
        var k = p.task && p.task.k, m = VS.nearestMob(p, 10);
        var brave = p.weapon || p.power || has(p, 'courageux') || S.people.length <= 2 || !has(p, 'peureux') && p.hp > p.maxHp * 0.6;
        if (C.wave || C.alert) { if (k !== 'defend' && k !== 'shelter' && k !== 'mutation' && !(C.alert && k === 'raid')) { if (brave) VS.setTask(p, 'defend', 'défend la ville'); else VS.setTask(p, 'shelter', 'se met à l\'abri', { x: W.FIRE.x + rand(-5, 5), z: W.FIRE.z + rand(-2, 7) }); } }
        else if (m && k !== 'defend' && k !== 'raid' && k !== 'flee' && k !== 'shelter' && k !== 'mutation' && k !== 'guerre' && !(k === 'scene' && VS.cine && VS.cine.on)) { if (p.carry) { VS.scene.remove(p.carry); p.carry = null; } if (brave) VS.setTask(p, 'defend', 'repousse un monstre'); else VS.setTask(p, 'flee', 'fuit un monstre'); }
      }
      if (!p.task) VS.think(p);
      if (p.task) doTask(p, dt);
      if (!p.task || (p.task.k !== 'defend' && p.task.k !== 'raid' && p.task.k !== 'guerre')) { if (p.form && !VS.nearestMob(p, 14)) VS.endForm(p); }
      W.pushOut(p, 0.4);
      var body = p.body(); body.root.position.set(p.x, 0, p.z); body.root.rotation.y = p.yaw;
      if (p.cheerT > 0) { p.cheerT -= dt; if (!p.spd && !(p.task && p.task.k === 'defend')) p.anim.cheer = true; }
      if (!VS.silent && !p.monster) VS.temper(p.rig, p.traits); p.anim.hurry = p.hurry && p.spd > 3;
      p.anim.speed = p.spd; p.anim.hurt = 1 - p.hp / p.maxHp; p.anim.sad = p.anim.sad || p.grief > 0.5; if (p.chat > 0 || (p.task && p.task.k === 'talk' && !p.spd)) p.anim.chat = true;
      if (!p.form) VS.stepGear(p, p.anim, dt);
      body.animate(dt, p.anim);
    }
    if (p.carry) { p.carry.position.set(p.x, 2.25, p.z); p.carry.rotation.y = p.yaw; p.carry.visible = !down; }
  };

  // ---------- enfants ----------
  var KID = ['enfant'], KNAMES = ['Lou', 'Noé', 'Mia', 'Tom', 'Zoé', 'Léo', 'Lina', 'Sacha', 'Nina', 'Eden', 'Ana', 'Milo'];
  var KPOW = VS.KIDPOWERS = { foudre: 'mini-foudre', bourrasque: 'bourrasque', bouclier: 'bouclier', soin: 'soin' };
  VS.makeKid = function (a, b) {
    var x = a.x + 0.8, z = a.z, k = { name: pick(KNAMES), parents: [a, b], x: x, z: z, yaw: 0, spd: 0, age: 0, ch: 0, power: pick(Object.keys(KPOW)), shield: 0 };
    k.look = { skin: VS.mix(a.skin, b.skin, 0.5), hair: Math.random() < 0.5 ? a.hair : b.hair, top: a.color, pants: VS.shade(b.color, 0.6), boots: 0x3a2c20, tier: 1 }; k.rig = new VS.Humanoid(k.look, VS.makeMorph({ kid: true })); k.rig.setScale(0.6); k.body = function () { return k.rig; };
    S.kids.push(k); VS.news('naissance de ' + k.name + ', enfant de ' + a.name + ' et ' + b.name + ' (don : ' + KPOW[k.power] + ')', 'good'); VS.city.vibe(5, 'naissance'); return k;
  };
  function kidPower(k, why) {
    var col = { foudre: 0x8fc8ff, bourrasque: 0xbfe8b0, bouclier: 0x6a9cff, soin: 0xff9ccf }[k.power];
    k.ch = 0; k.rig.attack('cast', 0.8, 0.3); VS.ring(k.x, k.z, k.power === 'foudre' ? 2 : 6, col); VS.puff(k.x, 1.2, k.z, col, 14, 3);
    if (k.power === 'foudre') { var m = VS.nearestMob(k, 16); if (m) { VS.sfx('thunder', k); VS.bolt({ x: m.x, y: 14, z: m.z }, { x: m.x, y: 1, z: m.z }); VS.hurtMob(m, 6, k.x, k.z, 0.9, null); } }
    else if (k.power === 'bourrasque') { VS.sfx('ice', k); S.mobs.forEach(function (m) { if (!m.dead && dist(m, k) < 8) VS.hurtMob(m, 1.5, k.x, k.z, 1.5, null); }); }
    else if (k.power === 'bouclier') { k.shield = 6; VS.sfx('bell', k); }
    else S.people.forEach(function (p) { if (!p.dead && dist(p, k) < 9) { p.hp = Math.min(p.maxHp, p.hp + 8); p.anger = 0; VS.puff(p.x, 1.6, p.z, col, 5, 1.5); } });
    VS.news(k.name + ' déclenche son don : ' + KPOW[k.power] + (why || ''));
  }
  VS.stepKid = function (k, dt) {
    k.age += dt; k.spd = 0; k.ch = Math.min(1, k.ch + dt / 45); if (k.shield > 0) { k.shield -= dt; S.mobs.forEach(function (m) { if (!m.dead && dist(m, k) < 3.5) { m.kx = (m.x - k.x) * 3; m.kz = (m.z - k.z) * 3; } }); }
    var par = k.parents.filter(function (p) { return !p.dead && !p.away; }), wave = VS.city.wave;
    var tx, tz, sit = false;
    if (k.conte && !wave) { tx = k.conte.x; tz = k.conte.z; sit = dist(k, k.conte) < 0.9; }
    else if (wave || !par.length) { tx = -2 + (S.kids.indexOf(k) % 4) * 1.3; tz = -1.5; }
    else { var p = par[(k.age / 25 | 0) % par.length]; tx = p.x - Math.sin(p.yaw) * 1.2; tz = p.z - Math.cos(p.yaw) * 1.2; if (p.task && ['gather', 'hunt', 'defend', 'raid'].indexOf(p.task.k) >= 0) { tx = 4 * Math.sin(S.t * 0.15 + k.age); tz = 9 + 3 * Math.cos(S.t * 0.11 + k.age); } }
    VS.move(k, tx, tz, wave ? 3.6 : 2.6, dt, 0.8); W.pushOut(k, 0.4); k.rig.root.position.set(k.x, 0, k.z); if (sit) VS.face(k, k.conte.p.x, k.conte.p.z, dt); k.rig.root.rotation.y = k.yaw; if (!VS.silent) VS.temper(k.rig, KID); k.rig.animate(dt, { speed: k.spd, sit: sit });
    if (k.ch >= 1) {
      if (VS.nearestMob(k, 12)) kidPower(k, ' contre les monstres');
      else if (k.power === 'soin' && par.some(function (p) { return p.hp < p.maxHp * 0.5; })) kidPower(k, ' pour soigner ses parents');
      else if (Math.random() < dt * 0.008) kidPower(k, ' pour s\'amuser');
    }
    if (k.age > 420) { // devient adulte
      var np = VS.makePerson(k.x, k.z, VS.makeMorph({ f: k.rig.morph.f, seed: k.rig.morph.seed })); np.name = k.name; np.skin = k.look.skin; np.hair = k.look.hair; np.sig = ''; np.years = 17; np.legend = k.legend; VS.redress(np); np.xp = 6;
      k.parents.forEach(function (q) { VS.aff(np, q, 0.7); });
      k.rig.dispose(); S.kids.splice(S.kids.indexOf(k), 1); VS.news(np.name + ' a grandi et rejoint les adultes', 'good');
    }
  };

  // les corps se bousculent
  VS.separate = function () { shove(); S.people.concat(S.mobs, S.kids, S.allies, S.units).forEach(function (a) { if (a.bump) { a.bump = false; if (!a.flying && !a.away) W.pushOut(a, a.radius || 0.4); } }); };
  function shove() {
    var all = S.people.filter(function (p) { return !p.dead && !p.away && !(p.down > 0); }).concat(S.mobs.filter(function (m) { return !m.dead && !(m.down > 0) && !m.flying; }), S.kids, S.allies, S.units.filter(function (u) { return !u.dead && !(u.down > 0); }));
    for (var i = 0; i < all.length; i++) for (var j = i + 1; j < all.length; j++) {
      var a = all[i], b = all[j], dx = b.x - a.x, dz = b.z - a.z, r = (a.radius || 0.34) + (b.radius || 0.34);
      if (Math.abs(dx) > r || Math.abs(dz) > r) continue;
      var d = Math.hypot(dx, dz); if (d >= r || d < 1e-4) continue;
      var push = (r - d) / d, ma = a.mass || 1, mb = b.mass || 1, ka = mb / (ma + mb), kb = ma / (ma + mb);
      a.x -= dx * push * ka; a.z -= dz * push * ka; b.x += dx * push * kb; b.z += dz * push * kb; a.bump = b.bump = true;
      // un monstre lourd lancé renverse ce qu'il percute
      var heavy = ma > 2.5 ? a : mb > 2.5 ? b : null, light = heavy === a ? b : a;
      if (heavy && heavy.spd > 2 && light.hurtT != null && S.t - light.hurtT > 3 && Math.random() < 0.02) { light.hurtT = S.t; VS.knock(light, (light.x - heavy.x) * 4, 3, (light.z - heavy.z) * 4, 0.9); }
    }
  }
})();
