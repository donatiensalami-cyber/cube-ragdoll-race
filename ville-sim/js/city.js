// Ville Sim — la ville : caisse, ressources, chantiers, moral, société, forge, deuils, lois.
(function () {
  'use strict';
  var VS = window.VS, W = VS.W, S = VS.S;
  var rand = VS.rand, pick = VS.pick, dist = VS.dist, clamp = VS.clamp, has = VS.has;

  var C = VS.city = {
    gold: 12, food: 14, wood: 8, stone: 4, ore: 0, mood: 60, why: '', whyT: 0, built: {}, sites: [], houses: [], towers: [], district: [], nemeses: [], graves: [], laws: [], lawK: {},
    mayor: null, wave: null, waveN: 0, waveT: 150, warned: false, roamT: 20, raid: null, raidT: 30, firstBuilding: false, monument: false, deadQueue: [], funeral: null,
    socT: 0, planT: 0, forgeT: 10, lawT: 120, newT: 25, birthT: 40, festT: 260, theftT: 40, payT: 0
  };
  C.mat = function () { return C.wood + C.stone; };
  function spend(mat, gold, ore) {
    if (C.mat() < mat || C.gold < gold || C.ore < (ore || 0)) return false;
    var k = mat ? mat / C.mat() : 0; C.wood -= C.wood * k; C.stone -= C.stone * k; C.gold -= gold; C.ore -= ore || 0; return true;
  }
  C.spend = spend;
  C.vibe = function (d, why) {
    var h0 = C.mood; C.mood = clamp(C.mood + d, 0, 100);
    if (Math.abs(d) >= 0.9) { C.why = (d > 0 ? '+' : '') + Math.round(d) + ' ' + why; C.whyT = S.t + 8; }
    var tier = function (h) { return h >= 75 ? 3 : h >= 50 ? 2 : h >= 25 ? 1 : 0; };
    if (tier(h0) !== tier(C.mood)) VS.news(['la ville est en crise : grèves, vols et départs', 'les habitants sont mécontents', 'le calme revient', 'la ville est en euphorie'][tier(C.mood)], tier(C.mood) > tier(h0) ? 'good' : 'bad');
  };
  C.moodName = function () { return C.mood >= 75 ? 'euphorie' : C.mood >= 50 ? 'content' : C.mood >= 25 ? 'mécontent' : 'crise'; };
  C.yieldK = function () { return (C.mood >= 75 ? 1.5 : C.mood >= 50 ? 1 : C.mood >= 25 ? 0.75 : 0.5) * (C.built.ecole === true ? 1.2 : 1) * (C.lawK.yield || 1) * (VS.weatherYield || 1); };
  C.capacity = function () { return C.houses.reduce(function (a, h) { return a + (h.st && h.st.ruin ? 0 : h.lvl === 2 ? 5 : h.lvl ? 3 : 2); }, 0) + C.district.reduce(function (a, d) { return a + (d.done ? d.st.h : 0); }, 0); };
  C.alive = function () { return S.people.filter(function (p) { return !p.dead && !p.away; }); };

  C.need = function () {
    var pop = C.alive().length;
    var r = { farm: C.food / (pop * 3 + 6), wood: C.wood / 30, stone: C.stone / 26, ore: C.firstBuilding ? (C.ore + 1) / 6 : 9 };
    var best = 'wood', bv = 1e9; for (var k in r) { var v = r[k] + rand(0, 0.45); if (v < bv) { bv = v; best = k; } }
    return best === 'farm' && Math.random() < 0.45 ? 'hunt' : best;
  };

  // ---------- économie ----------
  function tax(p, amount) { var t = amount * 0.3 * (C.built.marche === true ? 1.4 : 1) * (C.lawK.tax || 1); p.money += amount - t; C.gold += t; }
  C.deliver = function (p, res) {
    var k = C.yieldK() * (p.richK || 1), n;
    if (res === 'farm' || res === 'hunt') { n = Math.max(1, Math.round((res === 'hunt' ? 6 : 5 * (VS.weatherFarm || 1)) * k)); C.food += n; }
    else if (res === 'wood') { n = Math.round(9 * k * (C.built.scierie === true ? 1.35 : 1)); C.wood += n; }
    else if (res === 'stone') { n = Math.round(8 * k * (C.built.scierie === true ? 1.35 : 1)); C.stone += n; }
    else { n = Math.max(1, Math.round(k)) * (C.built.fonderie === true ? 2 : 1); C.ore += n; }
    var mx = C.stock(); C.food = Math.min(C.food, mx); C.wood = Math.min(C.wood, mx); C.stone = Math.min(C.stone, mx); C.ore = Math.min(C.ore, 60);
    tax(p, res === 'ore' ? 9 : 5); C.gold += 1.2; VS.sfx('coin', p); W.showStock(C.wood, C.stone);
  };
  C.sale = function (p) { tax(p, 4); C.gold += 1; VS.sfx('coin', p); };

  // ---------- chantiers ----------
  function site(o) {
    o.n = 0; o.prog = 0; o.blocks = []; o.done = false; C.sites.push(o); if (!o.repair) W.clear(o.x, o.z, o.w, o.d);
    var end = o.onDone; o.onDone = function (s) { if (s.wall) { W.removeObstacle(s.wall); s.wall = null; } end(s); }; return o;
  }
  // dès que les murs montent, on ne traverse plus le chantier
  function rise(s) { if (!s.wall && s.n > s.plan.length * 0.12 && !W.obstacles.some(function (q) { return s.x > q.x0 && s.x < q.x1 && s.z > q.z0 && s.z < q.z1; })) s.wall = W.addObstacle(s.x, s.z, s.w, s.d, 4); }
  C.site = site;
  C.buildHit = function (p, s, power) {
    if (s.done) return;
    s.prog += power * C.yieldK() * (C.lawK.work || 1) * (p.job === 'constructeur' ? 1.5 : 1);
    while (s.prog >= 1 && s.n < s.plan.length) { s.prog -= 1; var b = s.plan[s.n++]; s.blocks.push(VS.block(b, true)); if (s.n % 8 === 0) rise(s); if (s.n % 5 === 0) VS.puff(b.p[0], b.p[1], b.p[2], b.c, 2, 2); }
    tax(p, 0.25); VS.xp(p, 0.08);
    if (s.n >= s.plan.length) { s.done = true; C.sites.splice(C.sites.indexOf(s), 1); W.showStock(C.wood, C.stone); s.onDone(s); if (!s.repair && !s.quiet) VS.stage('bati', s); }
  };
  function firstDone() { if (C.firstBuilding) return; C.firstBuilding = true; W.paveStreets(); VS.news('premiers trottoirs et lampadaires', 'good'); }
  C.addShack = function (instant) {
    var i = C.houses.length; if (i >= W.PLOTS.length) return false;
    var x = W.PLOTS[i][0], z = W.PLOTS[i][1], door = z < 0 ? 's' : 'n';
    var h = { i: i, x: x, z: z, w: 6, d: 5, door: door, lvl: 0, blocks: [], busy: false };
    C.houses.push(h);
    function ready() { h.st = C.addStruct({ name: 'une cabane', x: x, z: z, w: 5, d: 4.2, blocks: h.blocks, hp: 40, obs: W.addObstacle(x, z, 5, 4.2, 2.3), set: function () {} }); }
    var plan = W.shack(x, z, door, i);
    if (instant) { h.blocks = plan.map(function (b) { return VS.block(b); }); ready(); }
    else { h.busy = true; site({ name: 'une cabane', x: x, z: z, w: 5, d: 4.2, plan: plan, onDone: function (s) { h.blocks = s.blocks; h.busy = false; ready(); VS.news('une nouvelle cabane est montée'); } }); }
    return true;
  };
  function raze(st) { C.dropStruct(st); st.blocks.forEach(function (b) { VS.puff(b.o.p[0], b.o.p[1], b.o.p[2], b.o.c, 1, 3, 0.3); VS.unblock(b); }); if (st.obs) W.removeObstacle(st.obs); VS.sfx('crumble', st); }
  function renovate(h) {
    h.busy = h.redo = true; raze(h.st); h.st = null; VS.news('une cabane est démolie : une maison en briques va la remplacer');
    site({ name: 'une maison en briques', x: h.x, z: h.z, w: 6, d: 5, plan: W.house(h.x, h.z, h.door, h.i), onDone: function (s) { h.lvl = 1; h.busy = false; h.st = C.addStruct({ name: 'une maison en briques', x: h.x, z: h.z, w: 6, d: 5, blocks: s.blocks, hp: 75, obs: W.addObstacle(h.x, h.z, 6, 5, 4), set: function () {} }); firstDone(); C.vibe(5, 'maison en briques'); VS.news('une maison en briques est terminée', 'good'); } });
  }
  C.upgradeHouse = function (h) {
    h.busy = true; raze(h.st); h.st = null; VS.news('une maison en briques cède la place à une maison bourgeoise');
    site({ name: 'une maison bourgeoise', x: h.x, z: h.z, w: 6.4, d: 5.4, plan: W.house2(h.x, h.z, h.door, h.i), onDone: function (s) { h.lvl = 2; h.busy = false; h.st = C.addStruct({ name: 'une maison bourgeoise', x: h.x, z: h.z, w: 6.4, d: 5.4, blocks: s.blocks, hp: 110, obs: W.addObstacle(h.x, h.z, 6.4, 5.4, 7), set: function () {} }); C.vibe(5, 'maison bourgeoise'); VS.news('une maison bourgeoise est terminée', 'good'); } });
  };
  function publicSite(key) {
    var B = W.PUBLIC[key]; C.built[key] = 'site';
    VS.news('début du chantier : ' + B.n.toLowerCase());
    site({ name: B.n.toLowerCase(), x: B.x, z: B.z, w: B.w, d: B.d, plan: W.publicPlan(key), onDone: function (s) { C.built[key] = true; C.addStruct({ name: B.n.toLowerCase(), x: B.x, z: B.z, w: B.w, d: B.d, blocks: s.blocks, hp: B.own ? 150 : 120, obs: W.addObstacle(B.x, B.z, B.w, B.d, 5), set: function (v) { C.built[key] = v ? true : 'ruine'; } }); if (key === 'merveille') { C.vibe(25, 'la Grande Flèche'); C.festT = S.t * 0 + 3; } firstDone(); C.vibe(8, 'nouveau bâtiment'); VS.news(B.n + ' : ' + B.bonus, 'good'); } });
  }
  C.publicSite = publicSite;
  function towerSite() {
    var q = W.TOWERS[C.towers.length], t = { x: q[0], z: q[1], cd: 0, done: false }; C.towers.push(t);
    site({ name: 'une tour de guet', x: t.x, z: t.z, w: 3.2, d: 3.2, plan: W.towerPlan(t.x, t.z), onDone: function (s) { t.done = true; t.st = C.addStruct({ name: 'une tour de guet', x: t.x, z: t.z, w: 2.4, d: 2.4, blocks: s.blocks, hp: 55, obs: W.addObstacle(t.x, t.z, 2.4, 2.4, 6), set: function (v) { t.done = v; } }); C.vibe(4, 'tour de guet'); VS.news('une tour de guet veille sur la ville', 'good'); } });
  }
  C.upgradeTower = function (t) {
    raze(t.st); t.st = null; t.done = false;
    site({ name: 'une tour de pierre', x: t.x, z: t.z, w: 3.2, d: 3.2, plan: W.towerPlan2(t.x, t.z), onDone: function (s) { t.done = true; t.lvl = 2; t.st = C.addStruct({ name: 'une tour de pierre', x: t.x, z: t.z, w: 3, d: 3, blocks: s.blocks, hp: 120, obs: W.addObstacle(t.x, t.z, 3, 3, 9), set: function (v) { t.done = v; } }); C.vibe(3, 'tour de pierre'); VS.news('une baliste veille en haut d\'une tour de pierre', 'good'); } });
  };
  C.upgradeDistrict = function (d, st) { raze(d.sr); d.sr = null; d.done = false; districtSite(st, d); };
  function districtSite(st, d) {
    if (!d) { var q0 = W.DISTRICT[C.district.length]; d = { x: q0.x, z: q0.z }; C.district.push(d); } var q = d; d.st = st; d.done = false; d.busy = true;
    VS.news('quartier neuf : chantier ' + st.n);
    site({ name: st.n, x: q.x, z: q.z, w: 8.4, d: 8.4, plan: W.stylePlan(st.k, q.x, q.z), onDone: function (s) { d.done = true; d.busy = false; d.sr = C.addStruct({ name: st.n, x: q.x, z: q.z, w: 8, d: 8, blocks: s.blocks, hp: 70 + st.cost * 0.3, obs: W.addObstacle(q.x, q.z, 8, 8, 6), set: function (v) { d.done = v; } }); firstDone(); C.vibe(st.cost > 60 ? 6 : 3, st.n); VS.news(st.n + ' terminé dans le quartier neuf', 'good'); } });
  }
  // plan d'urbanisme : la ville bâtit selon ses moyens
  var ORDER = ['house', 'boulangerie', 'house', 'tower', 'armurerie', 'house', 'mairie', 'tower', 'cafe', 'house', 'marche', 'tower', 'house', 'ecole', 'house', 'tower', 'hopital', 'monument', 'house', 'tower', 'house', 'tower', 'house'];
  function plan() {
    var max = C.maxSites();
    var homeless = C.alive().length >= C.capacity() && C.houses.length < W.PLOTS.length;
    if (homeless && C.sites.length < 2 && spend(10, 0)) { C.addShack(false); return; }
    if (C.growPlan()) return;
    if (C.sites.length >= max) return;
    var looked = 0, hc = 0, tc = 0;
    for (var i = 0; i < ORDER.length && looked < 3; i++) {
      var k = ORDER[i];
      if (k === 'house') { hc++; if (C.houses.filter(function (h) { return h.lvl || h.redo; }).length >= hc) continue; var h = C.houses.filter(function (h) { return !h.lvl && !h.busy && !(h.st && (h.st.ruin || h.st.fixing)); })[0]; if (!h) continue; looked++; if (spend(24, 6)) { renovate(h); return; } }
      else if (k === 'tower') { tc++; if (C.towers.length >= tc || C.waveN < 1) continue; looked++; if (spend(20, 10)) { towerSite(); return; } }
      else if (k === 'monument') { if (C.monument) continue; looked++; if (spend(80, 70)) { C.monument = 'site'; VS.news('début du monument de la ville'); site({ name: 'le monument', x: W.MONUMENT.x, z: W.MONUMENT.z, w: 7, d: 7, plan: W.monumentPlan(), onDone: function (s) { C.monument = true; C.addStruct({ name: 'le monument', x: W.MONUMENT.x, z: W.MONUMENT.z, w: 7, d: 7, blocks: s.blocks, hp: 160, obs: W.addObstacle(W.MONUMENT.x, W.MONUMENT.z, 7, 7, 4), set: function (v) { C.monument = v ? true : 'ruine'; } }); C.vibe(20, 'monument'); C.festT = S.t + 2; } }); return; } }
      else { if (C.built[k]) continue; looked++; var B = W.PUBLIC[k]; if (spend(B.mat, B.cost)) { publicSite(k); return; } }
    }
    var pubs = Object.keys(C.built).length;
    if (pubs >= 3 && C.district.length < W.DISTRICT.length && C.sites.length < max) {
      var best = C.styleFor(C.district.length, 0);
      if (best && spend(best.mat, best.cost, best.ore)) districtSite(best);
    }
  }

  // ---------- tours ----------
  function stepTowers(dt) {
    C.towers.forEach(function (t) {
      if (!t.done) return; t.cd -= dt; if (t.cd > 0) return;
      var big = t.lvl === 2, m = VS.nearestMob(t, (big ? 36 : 30) + (C.built.observatoire === true ? 6 : 0)); if (!m) return;
      t.cd = 1.3; VS.sfx('bow', t); VS.shoot(t, big ? 9.8 : 7, m, C.ore > 2 ? 0xc79bff : 0xffe2a0, big ? 0.14 : 0.08, 30, function (mm) { VS.hurtMob(mm, (C.ore > 2 ? 4.5 : 3.4) * (big ? 1.9 : 1), t.x, t.z, 0.35, null); });
    });
  }

  // ---------- forge : armes, armures, pouvoirs uniques ----------
  function forge() {
    var k = (C.built.armurerie === true ? 0.65 : 1) * (C.built.fonderie === true ? 0.75 : 1), list = C.alive().filter(function (p) { return !p.monster; }).sort(function (a, b) { return b.xp + b.kills - a.xp - a.kills; });
    if (!list.length || C.wave) return;
    if (C.gold > 900 && C.ore < 24 && !C.sites.some(function (s) { return !s.repair; })) { C.gold -= 90; C.ore += 4; }
    var taken = {}; S.people.forEach(function (p) { if (p.power) taken[p.power] = true; });
    var free = Object.keys(VS.POWERS).filter(function (x) { return !taken[x]; });
    var cand = list.filter(function (p) { return !p.power; })[0];
    if (cand && free.length && C.ore >= Math.round(8 * k) && C.firstBuilding) { C.ore -= Math.round(8 * k); cand.power = pick(free); VS.stage('pouvoir', cand); VS.news('la forge confie un pouvoir unique à ' + cand.name + ' : ' + VS.POWERS[cand.power].n.toLowerCase(), 'good'); VS.sfx('bell'); VS.puff(cand.x, 1.4, cand.z, 0xb07ae8, 26, 4); return; }
    var un = list.filter(function (p) { return !p.weapon; })[0];
    function arm(p) { var w = VS.weaponFor(p), D = w && VS.WEAPONS[w]; if (!D || C.mat() < D.mat * k + (C.sites.length ? 6 : 16) || !spend(D.mat * k, D.t > 2 ? 12 : 0, D.ore)) return false; p.weapon = w; if (p.off && VS.OFF[p.off].block && D.hands === 2) p.off = null; VS.news(p.name + ' reçoit : ' + D.n); if (D.t >= 3) VS.card('Sortie de la forge', D.n.charAt(0).toUpperCase() + D.n.slice(1), 'Pour ' + p.name + ' : ' + D.info, p); VS.sfx('stone', p); return true; }
    if (un) { arm(un); return; }
    var no = list.filter(function (p) { return !p.off && p.weapon; })[0], of = no && VS.offFor(no); if (of && Math.random() < 0.6 && spend(VS.OFF[of].mat * k, 0)) { no.off = of; VS.news(no.name + ' s\'équipe : ' + VS.OFF[of].n); return; }
    if (Math.random() < 0.5) { var bt = list.filter(function (p) { return p.weapon !== 'cristal'; }).slice(0, 8); if (bt.length && arm(pick(bt))) return; }
    var up = list.filter(function (p) { return p.weapon !== 'cristal' && VS.WEAPONS[p.weapon].t < 3 && VS.rank(p) >= 2; })[0];
    if (up && Math.random() < 0.3 && C.ore >= 5 && spend(6 * k, 0, 3)) { up.weapon = 'cristal'; VS.news(up.name + ' manie désormais une épée de cristal', 'good'); return; }
    var bare = list.filter(function (p) { return !p.armor; })[0];
    if (bare) { if (C.mat() > 30 && C.ore >= 1 && spend(10 * k, 0, 1)) { bare.armor = 1; VS.redress(bare); VS.news(bare.name + ' enfile une armure'); } return; }
    var a2 = list.filter(function (p) { return p.armor === 1 && VS.rank(p) >= 2; })[0];
    if (a2 && spend(12 * k, 0, 4)) { a2.armor = 2; VS.redress(a2); VS.news(a2.name + ' porte une armure de cristal', 'good'); }
  }

  // ---------- savoirs, morts, vengeance ----------
  C.share = function (a, b) {
    [[a, b], [b, a]].forEach(function (q) { for (var i in q[0].knows) if (!q[1].knows[i] && Math.random() < 0.45) { q[1].knows[i] = true; VS.news(q[0].name + ' révèle à ' + q[1].name + ' où se cache un quartier de la Horde'); } });
  };
  C.killNemesis = function (n, by) {
    n.dead = true;
    var av = by && by.grudge[n.id];
    S.people.forEach(function (p) { if (p.grudge[n.id]) { delete p.grudge[n.id]; p.anger = 0; p.grief = 0; } });
    VS.news(n.name + ' est mort' + (av ? ' : ' + by.name + ' a eu sa vengeance' : ''), 'good'); C.vibe(6, 'vengeance'); if (av) VS.xp(by, 8);
  };
  C.fallen = function (p, by) {
    var w = C.wave, lone = C.alive().length <= 1;
    var deadly = !lone && Math.random() < (C.built.hopital === true ? 0.15 : 0.35) && !(w && w.deaths >= w.maxDeaths);
    if (deadly && by && by.clan) { C.warDead = (C.warDead || []).filter(function (t) { return S.t - t < 240; }); if (C.warDead.length >= 2) deadly = false; else C.warDead.push(S.t); } // entre humains, on finit par reculer
    if (!deadly) { p.hp = 3; p.down = Math.max(p.down || 0, 3.5); p.hurtT = S.t; p.safeUntil = S.t + 12; VS.news(p.name + ' a de graves blessures', 'bad'); VS.knock(p, rand(-2, 2), 3, rand(-2, 2), 3.5); return; }
    if (w) w.deaths++;
    p.dead = true; p.hp = 0; VS.endForm(p); VS.knock(p, rand(-3, 3), 4, rand(-3, 3), 99); p.deadT = S.t; if (p.carry) { VS.scene.remove(p.carry); p.carry = null; }
    C.vibe(-8, 'mort de ' + p.name); VS.sfx('bell'); VS.news(p.name + ' a succombé' + (by ? ' sous les coups ' + (by.clan ? 'de ' + by.name + ', ' + by.clan.d : by.nem ? 'de ' + by.nem.name : by.D ? 'd\'' + VS.un(by.D) : 'de ' + by.name) : ''), 'bad');
    S.people.forEach(function (q) {
      if (q === p || q.dead) return;
      var close = q.spouse === p || q.bff === p || VS.aff(q, p) > 0.45;
      if (close) { q.grief += q.spouse === p ? 1 : 0.6; q.anger = 1; if (by) q.avenge = by; }
      if (dist(q, p) < 18 && by) q.seenKill = true;
    });
    // le meurtrier repart avec sa victoire : il devient un némésis connu des témoins
    if (by && !by.dead && !by.clan && by.isMob && !by.boss && by.mode !== 'camp' && Math.random() < 0.75) {
      var camp = W.CAMPS.filter(function (c) { return !c.dead; })[0];
      if (camp) { by.retreat = camp; by.hurtSomeone = true; by.seen = S.people.filter(function (q) { return !q.dead && (dist(q, p) < 18 || q.avenge === by); }); }
    }
    if (C.mayor === p) C.mayor = null;
    VS.noteDanger(p.x, p.z, 2.5); if (!by || !by.clan) VS.hordeFeast(p);
    C.deadQueue.push(p);
  };
  C.afterWave = function () { if (C.deadQueue.length) startFuneral(); };
  // le cimetière se reconnaît à sa clôture basse, son portail et son if
  function fence(G) {
    var x0 = G.x - 2.4, x1 = G.x + 10.4, z0 = G.z - 11, z1 = G.z + 3.4, x, z, I = 0x34332f; W.clear(G.x + 4, G.z - 4, 15, 16);
    function post(x, z) { VS.block({ s: [0.12, 0.95, 0.12], p: [x, 0.48, z], c: I, t: 'metal' }, true); }
    for (x = x0; x <= x1 + 0.1; x += 1.6) { post(x, z0); if (Math.abs(x - G.x - 4) > 1.5) post(x, z1); } for (z = z0 + 1.6; z < z1; z += 1.6) { post(x0, z); post(x1, z); }
    [[4, z0, 12.8], [-0.1, z1, 4.6], [8.1, z1, 4.6]].forEach(function (q) { VS.block({ s: [q[2], 0.08, 0.06], p: [G.x + q[0], 0.72, q[1]], c: I, t: 'metal' }, true); }); [x0, x1].forEach(function (q) { VS.block({ s: [0.06, 0.08, z1 - z0], p: [q, 0.72, (z0 + z1) / 2], c: I, t: 'metal' }, true); });
    [-1.3, 1.3].forEach(function (u) { VS.block({ s: [0.5, 2.3, 0.5], p: [G.x + 4 + u, 1.15, z1], c: 0x8a857a, t: 'brick' }, true); VS.block({ s: [0.66, 0.16, 0.66], p: [G.x + 4 + u, 2.38, z1], c: 0xa39d90 }, true); });
    VS.block({ s: [0.35, 1.2, 0.35], p: [x1 - 1.2, 0.6, z0 + 1.4], c: 0x4a3626, t: 'plank' }, true); [1.5, 1.25, 0.9, 0.5].forEach(function (w, i) { VS.block({ s: [w, 1.05, w], p: [x1 - 1.2, 1.5 + i * 0.95, z0 + 1.4], c: i % 2 ? 0x2c4430 : 0x263c2b, ry: i * 0.5 }, true); });
  }
  function startFuneral() {
    var dead = C.deadQueue.splice(0), G = W.GRAVES;
    if (!dead.length) return;
    var gx = 0, gz = 0;
    dead.forEach(function (p) {
      var i = C.graves.length; gx = G.x + (i % 5) * 2; gz = G.z - (i / 5 | 0) * 2.6; C.graves.push(p.name);
      VS.block({ s: [0.9, 1.2, 0.25], p: [gx, 0.6, gz - 1], c: 0x9a968e }, true); VS.block({ s: [1, 0.16, 1.8], p: [gx, 0.08, gz + 0.2], c: 0x5a4232 }, true);
      VS.removePerson(p);
    });
    if (!C.cemetery) { C.cemetery = true; fence(G); }
    C.alive().forEach(function (p, i) { if (p.monster) return; var a = i * 0.55 - 1.5; VS.setTask(p, 'funeral', 'assiste aux funérailles', { x: gx + Math.sin(a) * 3.4, z: gz + 2 + Math.cos(a) * 2, fx: gx, fz: gz - 1, dur: 22 }); });
    VS.stage('deuil', dead, { x: gx, z: gz }); VS.news('adieu à ' + dead.map(function (p) { return p.name; }).join(', ')); VS.sfx('bell'); C.newT = 25;
  }

  // ---------- société ----------
  function jobs(alive) {
    var n = alive.length, want = [];
    if (n >= 3) want = ['constructeur', 'bûcheron', 'cueilleur', 'mineur', 'chasseur', 'constructeur', 'porteur', 'bûcheron', 'policier', 'commerçant', 'cueilleur', 'mineur', 'constructeur', 'porteur', 'chasseur', 'bûcheron', 'policier', 'mineur', 'cueilleur', 'commerçant', 'constructeur', 'porteur', 'bûcheron', 'mineur', 'constructeur', 'policier', 'chasseur', 'bûcheron', 'cueilleur', 'constructeur', 'mineur', 'porteur'].slice(0, n);
    if (n >= 6 && (C.clueSeen || C.built.enquete === true)) for (var iq = C.built.enquete === true ? Math.min(3, 1 + (n / 8 | 0)) : 1; iq > 0; iq--) want.splice(5, 0, 'enquêteur'); want = want.slice(0, n);
    var pool = want.slice(), free = [];
    alive.forEach(function (p) { var i = pool.indexOf(p.job); if (i >= 0) pool.splice(i, 1); else free.push(p); });
    free.forEach(function (p) { p.job = pool.length ? pool.shift() : null; });
  }
  function society() {
    var alive = C.alive();
    jobs(alive);
    alive.forEach(function (p) {
      p.loy = clamp(p.loy + (C.mood - 50) / 50 * 0.006 - (p.hunger > 0.85 ? 0.006 : 0), 0, 1);
      VS.redress(p);
      if (p.loy > 0.82 && p.money > 25 && Math.random() < (has(p, 'généreux') ? 0.03 : 0.006) && !has(p, 'cupide')) { var d = Math.round(p.money * 0.3); p.money -= d; C.gold += d; VS.news(p.name + ' donne ' + d + ' pièces à la ville', 'good'); C.vibe(1, 'don'); }
      if (p.loy < 0.3 && has(p, 'cupide') && C.gold > 25 && !C.built.police && Math.random() < 0.01 && !alive.some(function (q) { return q.job === 'policier'; })) { var v = Math.round(C.gold * 0.2); C.gold -= v; p.money += v; VS.news(p.name + ' détourne ' + v + ' pièces', 'bad'); C.vibe(-5, 'détournement'); alive.forEach(function (q) { if (q !== p) VS.aff(p, q, -0.2); }); }
      if (p.loy < 0.12 && C.mood < 30 && alive.length > 7 && S.t - (C.desT || -999) > 75 && Math.random() < 0.02 && C.mayor !== p) { C.desT = S.t; // un départ à la fois, jamais une hémorragie
        VS.news(p.name + ' déserte la ville', 'bad'); C.vibe(-4, 'désertion'); VS.removePerson(p); return; }
      // deuil : un chagrin trop lourd peut transformer
      if (p.grief >= 1 && !C.wave && !p.monster && (has(p, 'colérique') || has(p, 'solitaire')) && Math.random() < 0.012 && alive.length > 3) { p.monster = true; p.grief = 0; p.rig.setScale(1.35); p.rig.dress({ skin: 0x5a4a6a, fur: true }); p.sig = 'monstre'; VS.setTask(p, 'rampage', 'fou de chagrin', { dur: 30 }); VS.stage('sombre', p); VS.news(p.name + ', fou de chagrin, devient un monstre', 'bad'); C.vibe(-9, 'un des nôtres a sombré'); VS.sfx('growl'); }
      else if (p.grief > 0) p.grief = Math.max(0, p.grief - (C.built.chapelle === true ? 0.012 : 0.004));
      // découverte : loin de la ville, certains sentent la présence des camps
      if (p.task && (p.task.res === 'ore' || p.task.res === 'stone' || p.task.k === 'hunt') && Math.random() < 0.004) { var i = W.CAMPS.map(function (c, i) { return i; }).filter(function (i) { return !p.knows[i]; })[0]; if (i != null && (i === 0 || VS.rank(p) >= i)) { p.knows[i] = true; VS.news(p.name + ' a flairé ' + W.CAMPS[i].name); } }
    });
    alive = C.alive();
    // amour, ruptures, amitiés
    if (Math.random() < 0.12) { var single = alive.filter(function (p) { return !p.spouse; }); outer: for (var i = 0; i < single.length; i++) for (var j = i + 1; j < single.length; j++) { var a = single[i], b = single[j]; if (VS.aff(a, b) > 0.45 && a.bff !== b && !(S.t < (a.exT || 0)) && !(S.t < (b.exT || 0)) && Math.random() < 0.25) { a.spouse = b; b.spouse = a; VS.stage('couple', a, b); VS.news(a.name + ' et ' + b.name + ' forment un couple', 'good'); C.vibe(3, 'nouveau couple'); break outer; } } }
    alive.forEach(function (p) {
      var s = p.spouse; if (s && (VS.aff(p, s) < 0.05 || Math.random() < 0.0004)) { p.spouse = null; s.spouse = null; p.exT = s.exT = S.t + 240; VS.aff(p, s, -0.4); p.anger = 0.7; VS.news(p.name + ' et ' + s.name + ' se séparent', 'bad'); C.vibe(-3, 'rupture'); }
      if (!p.bff) { var best = null, bv = 0.7; alive.forEach(function (q) { if (q !== p && q !== p.spouse && !q.bff && VS.aff(p, q) > bv) { bv = VS.aff(p, q); best = q; } }); if (best) { p.bff = best; best.bff = p; VS.news(p.name + ' et ' + best.name + ' scellent un pacte d\'amitié', 'good'); C.vibe(2, 'pacte d\'amitié'); } }
    });
    // maire
    // d'abord un chef que l'on suit sans l'avoir choisi, puis, la mairie bâtie, un maire que l'on élit
    if (!C.mayor && alive.length >= 2 && C.built.mairie !== true) { C.elected = false; C.mayor = alive.filter(function (p) { return !p.monster; }).sort(function (a, b) { function k(p) { return p.xp + (has(p, 'courageux') ? 3 : 0) + (has(p, 'sociable') ? 2 : 0) + (has(p, 'généreux') ? 1.5 : 0) - (has(p, 'peureux') ? 3 : 0) - (has(p, 'solitaire') ? 2 : 0) - (p.priest ? 5 : 0); } return k(b) - k(a); })[0] || null; if (C.mayor) { VS.news(C.mayor.name + ' prend les choses en main : le groupe a un chef', 'good'); if (!VS.silent) VS.card('Le groupe a un chef', C.mayor.name, 'On l\'écoute, sans avoir voté', C.mayor); } }
    if ((!C.mayor || !C.elected) && alive.length >= 3 && C.built.mairie === true) { C.elected = true; C.mayor = alive.slice().sort(function (a, b) { return b.xp + b.money * 0.1 - a.xp - a.money * 0.1; })[0]; VS.redress(C.mayor); VS.stage('maire', C.mayor); VS.news(C.mayor.name + ' remporte l\'élection à la mairie', 'good'); C.vibe(5, 'élection'); }
  }

  var LAWS = [{ t: 'Travaux d\'intérêt commun', e: { work: 1.3 } }, { t: 'Corvée des récoltes', e: { yield: 1.15 } }, { t: 'Aide aux familles', e: { birth: 1.8 } }, { t: 'Impôt de guerre', e: { tax: 1.3 }, mood: -4 }, { t: 'Repas partagés', e: {}, mood: 6 }, { t: 'Accueil des voyageurs', e: { newcomers: 1.6 } }];
  function vote() {
    var alive = C.alive(), left = LAWS.filter(function (l) { return C.laws.indexOf(l) < 0; });
    if (alive.length < 4 || !left.length) return;
    var law = pick(left), who = C.mayor || pick(alive), yes = 0;
    alive.forEach(function (p) { if (Math.random() < 0.45 + C.mood / 400 + VS.aff(who, p) * 0.35) yes++; });
    if (yes * 2 > alive.length) { C.laws.push(law); for (var k in law.e) C.lawK[k] = (C.lawK[k] || 1) * law.e[k]; C.vibe(law.mood || 3, 'loi votée'); VS.news(who.name + ' fait voter « ' + law.t + ' » (' + yes + ' pour, ' + (alive.length - yes) + ' contre)', 'good'); }
    else { C.vibe(-2, 'loi rejetée'); VS.news('loi rejetée : « ' + law.t + ' »'); }
  }

  C.newcomer = newcomer;
  function newcomer(first) {
    var p = VS.makePerson(-62 + rand(-2, 2), 2 + rand(-3, 3)); VS.setTask(p, 'return', 'arrive en ville', { x: rand(-5, 5), z: rand(7, 11) });
    if (!first) VS.news(p.name + ' arrive en ville (' + p.traits.join(', ') + ')');
    return p;
  }

  C.step = function (dt) {
    C.planT -= dt; if (C.planT <= 0) { C.planT = 2; plan(); }
    C.socT += dt; if (C.socT >= 1) { C.socT = 0; society();
      C.mood += (55 - C.mood) * (C.mood < 55 ? 0.018 : 0.007); if (C.mood < 55 && C.built.mairie === true) C.mood += 0.08;
      if (C.food < 1) { C.vibe(-0.35, 'famine'); if (!C.famine) { C.famine = true; VS.news('les greniers sont vides', 'bad'); } } else C.famine = false; }
    C.gold += dt * 0.012 * C.alive().length;
    if (C.built.boulangerie === true) C.food += dt * 0.06;
    C.forgeT -= dt; if (C.forgeT <= 0) { C.forgeT = 9; forge(); }
    C.lawT -= dt; if (C.lawT <= 0) { C.lawT = 110; vote(); }
    stepTowers(dt); C.stepGrowth(dt); VS.stepCorruption(dt);
    // nouveaux arrivants
    C.newT -= dt * (C.lawK.newcomers || 1);
    var pop = C.alive().length;
    if (C.newT <= 0) { C.newT = pop < 6 ? 20 : pop < 12 ? 32 : 55; if (!C.wave && pop < Math.min(C.popCap(), Math.max(6, C.capacity())) && (C.food > pop || pop < 3) && (C.mood > 30 || pop < 10)) newcomer(); }
    // naissances
    C.birthT -= dt * (C.lawK.birth || 1);
    if (C.birthT <= 0) { C.birthT = 50; var couples = C.alive().filter(function (p) { return p.spouse && p.id < p.spouse.id; }); if (couples.length && S.kids.length < 4 && pop + S.kids.length < C.popCap() + 2 && C.food > pop * 1.5 && C.mood > 45 && !C.wave) { var c = pick(couples); VS.makeKid(c, c.spouse); } }
    // funérailles hors vague
    if (!C.wave && C.deadQueue.length && S.t - C.deadQueue[0].deadT > 7) startFuneral();
    // fêtes et cadeaux
    C.festT -= dt; if (C.festT <= S.t * 0 && !C.wave && !C.raid && C.waveT - S.t > 35 && pop >= 4) { C.festT = 280; C.vibe(12, 'fête'); VS.stage('fete'); VS.sfx('cheer'); C.alive().forEach(function (p) { if (!p.monster) VS.setTask(p, 'party', 'fait la fête', { x: W.FIRE.x + rand(-6, 6), z: W.FIRE.z + rand(3, 9), dur: 18 }); }); }
    if (C.mood >= 75) { C.payT -= dt; if (C.payT <= 0) { C.payT = 45; C.gold += 10; C.food += 4; VS.news('euphorie : des cadeaux affluent à l\'entrepôt', 'good'); } }
    if (C.mood < 25) { C.theftT -= dt; if (C.theftT <= 0) { C.theftT = 40; if (S.people.some(function (p) { return p.job === 'policier'; })) VS.news('la police arrête un voleur', 'good'); else { var l = Math.round(C.gold * 0.2 + 2); C.gold = Math.max(0, C.gold - l); C.food = Math.max(0, C.food - 4); VS.news('pillage : ' + l + ' pièces volées', 'bad'); } } }
  };
  C.cancelRaid = function (why) {
    if (!C.raid) return;
    var R = C.raid; C.raid = null; C.raidT = 70; VS.cancelRaidMobs();
    R.party.forEach(function (p) { if (!p.dead && p.task && p.task.k === 'raid') VS.setTask(p, 'return', 'rentre en ville', { x: rand(-6, 6), z: rand(-4, 8) }); });
    VS.news('expédition interrompue : ' + why);
  };

  C.start = function () {
    for (var i = 0; i < 4; i++) C.addShack(true);
    var n = Math.random() < 0.5 ? 1 : 2;
    for (var j = 0; j < n; j++) { var p = VS.makePerson(rand(-4, 4), rand(6, 10)); p.weapon = null; }
    W.showStock(C.wood, C.stone);
    VS.news(n === 1 ? S.people[0].name + ' arrive sur ces terres, sans personne' : S.people[0].name + ' et ' + S.people[1].name + ' arrivent sur ces terres');
  };
})();
