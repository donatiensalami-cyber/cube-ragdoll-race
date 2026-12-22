// Ville Sim — interface, caméra, boucle de jeu.
(function () {
  'use strict';
  var VS = window.VS, W = VS.W, S = VS.S, C = VS.city, T = THREE, TAU = Math.PI * 2;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };

  // ---------- journal et bandeau ----------
  var journal = [];
  VS.news = function (text, type) {
    if (journal[0] && journal[0].t === text) return;
    journal.unshift({ t: text.charAt(0).toUpperCase() + text.slice(1), type: type || '', at: S.t }); if (journal.length > 60) journal.pop();
    VS.journalDirty = true;
  };
  var bannerT = 0;
  VS.banner = function (text) { if (VS.silent) return; var b = $('banner'); b.textContent = text; b.classList.add('on'); bannerT = 3.2; };

  // ---------- caméra : vue du dessus, libre ou suivant un habitant ----------
  var view = VS.view = { x: 1, z: 6, dist: 46, yaw: 0, pitch: 0.92, follow: null };
  var keys = {};
  addEventListener('keydown', function (e) {
    keys[e.code] = true; if (['Space', 'Escape'].indexOf(e.code) < 0) VS.regie.touch();
    if (VS.cine.on && (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); VS.cine.stop(); return; }
    if (e.code === 'Escape') select(null);
    if (e.code === 'Space') { e.preventDefault(); setSpeed(speed ? 0 : 1); }
    if (e.code === 'Tab') { e.preventDefault(); var l = C.alive(); if (l.length) select(l[(l.indexOf(view.follow) + 1) % l.length]); }
  });
  addEventListener('keyup', function (e) { keys[e.code] = false; });
  // gestes : un doigt déplace, deux doigts zooment, tournent et déplacent ; le point du sol saisi reste sous le doigt
  var cv = VS.renderer.domElement, drag = null, pts = [], ref = null, vel = { x: 0, z: 0, t: 0 };
  VS.stopGlide = function () { vel.x = vel.z = 0; };
  function grab(px, py) { // décalage au sol, depuis le centre de la vue, d'un point de l'écran
    var k = 2 * Math.tan(VS.camera.fov * Math.PI / 360) * view.dist / innerHeight, a = (px - innerWidth / 2) * k, b = (py - innerHeight / 2) * k / Math.sin(view.pitch), c = Math.cos(view.yaw), s = Math.sin(view.yaw);
    return { x: a * c + b * s, z: -a * s + b * c };
  }
  function hold() { // position de référence du geste, reprise à chaque doigt posé ou levé : jamais de saut
    var a = pts[0], b = pts[1]; if (!a) return null; if (!b) return { x: a.x, y: a.y, n: 1 };
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(30, Math.hypot(a.x - b.x, a.y - b.y)), a: Math.atan2(b.y - a.y, b.x - a.x), n: 2 };
  }
  function letGo() { pts = []; drag = ref = null; VS.stopGlide(); }
  function find(id) { return pts.filter(function (p) { return p.id === id; })[0]; }
  ['contextmenu', 'gesturestart', 'touchmove'].forEach(function (n) { cv.addEventListener(n, function (e) { e.preventDefault(); }, { passive: false }); });
  cv.addEventListener('pointerdown', function (e) {
    VS.audioStart(); VS.regie.touch(); if (e.isPrimary) letGo(); if (find(e.pointerId)) return; VS.stopGlide();
    pts.push({ id: e.pointerId, x: e.clientX, y: e.clientY }); if (pts.length === 1) drag = { sx: e.clientX, sy: e.clientY, t: performance.now(), slack: e.pointerType === 'touch' ? 12 : 6, rot: e.button === 2, moved: false, turn: 0 }; else if (drag) { drag.moved = true; drag.turn = 0; }
    ref = hold(); try { cv.setPointerCapture(e.pointerId); } catch (err) { }
  });
  cv.addEventListener('pointermove', function (e) {
    var p = find(e.pointerId); if (!p || !drag) return; p.x = e.clientX; p.y = e.clientY; if (VS.cine.on) { ref = hold(); return; }
    if (!drag.moved) { if (Math.hypot(p.x - drag.sx, p.y - drag.sy) <= drag.slack) return; drag.moved = true; ref = hold(); return; }
    var q = hold(), r = ref; ref = q; if (!r || r.n !== q.n) return;
    if (drag.rot) { view.yaw -= (q.x - r.x) * 0.006; view.pitch = VS.clamp(view.pitch + (q.y - r.y) * 0.004, 0.45, 1.45); return; }
    var g = grab(r.x, r.y);
    if (q.n === 2) { view.dist = VS.clamp(view.dist * r.d / q.d, 9, 120); var da = Math.atan2(Math.sin(q.a - r.a), Math.cos(q.a - r.a)); drag.turn += da; if (Math.abs(drag.turn) > 0.14) view.yaw += da; if (view.follow) return; } // en suivant quelqu'un, deux doigts règlent la vue sans le quitter
    else if (view.follow) select(null);
    var h = grab(q.x, q.y), dx = g.x - h.x, dz = g.z - h.z, now = performance.now(), dt = Math.max(0.008, (now - vel.t) / 1000); view.x += dx; view.z += dz;
    if (q.n === 1) { var w = dt > 0.1 ? 1 : 0.35; vel.x += (dx / dt - vel.x) * w; vel.z += (dz / dt - vel.z) * w; } vel.t = now;
  });
  function up(e) {
    if (!find(e.pointerId)) return; pts = pts.filter(function (p) { return p.id !== e.pointerId; }); ref = hold();
    if (pts.length) { VS.stopGlide(); return; }
    var d = drag; drag = null; if (!d) return; if (!d.moved || e.type !== 'pointerup' || e.pointerType !== 'touch' || performance.now() - vel.t > 70) VS.stopGlide();
    if (!d.moved && e.type === 'pointerup' && !d.rot && !VS.cine.on) click(e.clientX, e.clientY);
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
  addEventListener('blur', function () { letGo(); keys = {}; }); document.addEventListener('visibilitychange', function () { if (document.hidden) letGo(); });
  cv.addEventListener('wheel', function (e) { e.preventDefault(); VS.regie.touch(); view.dist = VS.clamp(view.dist * Math.exp(e.deltaY * 0.001), 9, 120); }, { passive: false });
  var v3 = new T.Vector3();
  function screenPos(x, y, z) { v3.set(x, y, z).project(VS.camera); return { x: (v3.x + 1) / 2 * innerWidth, y: (1 - v3.y) / 2 * innerHeight, front: v3.z < 1 }; }
  function click(mx, my) {
    var best = null, bd = 46;
    C.alive().concat(S.allies, S.units, S.mobs).forEach(function (p) { if (p.dead) return; var a = screenPos(p.x, 1.1, p.z); if (!a.front) return; var d = Math.hypot(a.x - mx, a.y - my); if (d < bd) { bd = d; best = p; } });
    if (!best) { var h = VS.houseAt(mx, my); if (h) { view.follow = null; VS.stopGlide(); view.x = h.x; view.z = h.z; view.dist = Math.min(view.dist, 15); view.pitch = Math.max(view.pitch, 0.85); VS.openHouse(h); drawCard(); return; } }
    select(best);
  }
  function select(p) {
    view.follow = p;
    if (p) view.dist = Math.min(view.dist, 20);
    drawCard();
  }
  VS.select = select;
  // point du sol sous le curseur, puis bâtiment à cet endroit
  var ray = new T.Raycaster(), nd = new T.Vector2(), tip = document.createElement('div'); tip.id = 'tip'; document.body.appendChild(tip);
  function under(mx, my) { nd.set(mx / innerWidth * 2 - 1, 1 - my / innerHeight * 2); ray.setFromCamera(nd, VS.camera); var o = ray.ray.origin, d = ray.ray.direction, best = null; C.structs.forEach(function (s) { if (s.ruin) return; var hw = (s.ow || s.w) / 2, hd = (s.od || s.d) / 2, h = s.top || 5; for (var y = Math.min(h, 7); y >= 0; y -= 0.8) { var t = (y - o.y) / d.y, x = o.x + d.x * t, z = o.z + d.z * t; if (t > 0 && Math.abs(x - s.x) < hw && Math.abs(z - s.z) < hd) { if (!best || t < best.t) best = { t: t, s: s }; break; } } }); return best && best.s; }
  VS.houseAt = function (mx, my) { var s = under(mx, my); return s && C.houses.filter(function (h) { return h.st === s; })[0]; };
  // le nom d'un bâtiment n'apparaît que sous le curseur, sans rien planter dans le décor
  var tipT = 0; cv.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch' || drag || performance.now() - tipT < 60) { if (drag) tip.style.opacity = 0; return; } tipT = performance.now(); var s = !VS.cine.on && view.dist < 90 && under(e.clientX, e.clientY); tip.style.opacity = s ? 1 : 0; if (s) { var n = s.name.replace(/^(une?|le|la|les) /, ''); tip.textContent = n.charAt(0).toUpperCase() + n.slice(1); tip.style.transform = 'translate(' + (e.clientX + 14) + 'px,' + (e.clientY + 16) + 'px)'; } });
  function stepCamera(dt) {
    var f = view.follow;
    if (f && (f.dead || f.gone || f.away)) { view.follow = f = null; }
    var mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    if (mx || mz) { view.follow = f = null; var c = Math.cos(view.yaw), s = Math.sin(view.yaw), k = view.dist * 0.8 * dt; view.x += (mx * c + mz * s) * k; view.z += (-mx * s + mz * c) * k; }
    if (keys.KeyQ) view.yaw += dt * 1.5; if (keys.KeyE) view.yaw -= dt * 1.5;
    if (f) { var u = Math.min(1, dt * 6); view.x += (f.x - view.x) * u; view.z += (f.z - view.z) * u; }
    if (!drag && (vel.x || vel.z)) { if (f) VS.stopGlide(); var v = Math.hypot(vel.x, vel.z), top = view.dist * 2.2, kv = v > top ? top / v : 1; vel.x *= kv; vel.z *= kv; view.x += vel.x * dt; view.z += vel.z * dt; var fr = Math.exp(-5.5 * dt); vel.x *= fr; vel.z *= fr; if (v < view.dist * 0.01) VS.stopGlide(); }
    if (drag || mx || mz || keys.KeyQ || keys.KeyE) VS.regie.touch(); VS.regie.step(dt);
    view.x = VS.clamp(view.x, -75, 135); view.z = VS.clamp(view.z, -86, 84);
    var h = Math.cos(view.pitch) * view.dist, cam = VS.camera;
    cam.position.set(view.x + Math.sin(view.yaw) * h, Math.sin(view.pitch) * view.dist, view.z + Math.cos(view.yaw) * h);
    cam.position.y = Math.max(cam.position.y, W.h(cam.position.x, cam.position.z) + 2.2); cam.lookAt(view.x, 0.8, view.z);
    VS.sun.target.position.set(view.x, 0, view.z); VS.sun.position.set(view.x + sunDir.x * 80, sunDir.y * 80, view.z + sunDir.z * 80);
    VS.scene.fog.near = view.dist + 60; VS.scene.fog.far = view.dist + 240;
  }

  // ---------- jour et nuit ----------
  var sunDir = new T.Vector3(-0.5, 0.75, 0.35).normalize();
  var DAY = new T.Color(0x9db2bd), DUSK = new T.Color(0xb98a68), NIGHT = new T.Color(0x222b45);
  function sky() {
    var a = (S.t / 300 + 0.12) % 1, e = Math.sin(a * TAU), day = VS.clamp(e * 2.2 + 0.55, 0, 1), dusk = VS.clamp(1 - Math.abs(e + 0.1) * 3, 0, 1);
    VS.nightK = 1 - day; var col = VS.scene.background; col.copy(NIGHT).lerp(DAY, day).lerp(DUSK, dusk * 0.6); VS.scene.fog.color.copy(col);
    VS.sun.intensity = 0.3 + day * 0.5; VS.sun.color.setHex(day > 0.6 ? 0xffe9c8 : dusk > 0.3 ? 0xffb070 : 0x9fb4e8);
    VS.hemi.intensity = 0.56 + day * 0.1;
    W.water.offset.x = -S.t * 0.09 % 1;
    sunDir.set(Math.cos(a * TAU) * 0.6, 0.45 + Math.abs(e) * 0.5, 0.35).normalize();
    W.fireLight.intensity = (1.6 - day) * (0.9 + Math.sin(S.t * 13) * 0.12);
    W.flames.forEach(function (m, i) { m.scale.y = (0.7 - i * 0.1) * (0.85 + Math.sin(S.t * (9 + i * 4) + i) * 0.22); m.rotation.y = S.t * (1 + i); });
  }

  // ---------- simulation (indépendante du rendu) ----------
  var speed = 1;
  function setSpeed(v) { speed = VS.speed = v; Array.prototype.forEach.call(document.querySelectorAll('[data-speed]'), function (b) { b.classList.toggle('on', +b.dataset.speed === v); }); }
  VS.sim = function (dt) {
    S.t += dt;
    C.step(dt); VS.stepWeather(dt); VS.stepEvents(dt); VS.stepStories(dt); VS.stepRank(dt); VS.stepWaves(dt); VS.stepRoam(dt); VS.stepRaid(dt); VS.stepTactics(dt); VS.stepMind(dt); VS.stepHorde(dt); VS.stepAllies(dt); VS.stepLegends(dt); VS.stepFaith(dt); VS.stepRealms(dt);
    for (var i = S.people.length - 1; i >= 0; i--) { var p = S.people[i]; if (!p) continue; if (p.dead) { if (p.rig.doll) p.rig.animate(dt, {}); } else VS.stepPerson(p, dt); }
    for (var k = S.kids.length - 1; k >= 0; k--) VS.stepKid(S.kids[k], dt);
    for (var j = S.mobs.length - 1; j >= 0; j--) if (S.mobs[j]) VS.stepMob(S.mobs[j], dt);
    VS.stepUnits(dt); VS.separate(); VS.stepShots(dt);
    VS.world.step(1 / 60, dt, 3);
    W.stepNodes(dt);
    W.animals.forEach(function (a) {
      if (a.dead) { if (S.t > a.back) { a.dead = false; a.hp = 2; a.rig.root.visible = true; a.home = null; } else return; }
      if (!a.home) { a.home = W.pasture(); a.x = VS.rand(a.home.x0 + 2, a.home.x1 - 2); a.z = VS.rand(a.home.z0 + 2, a.home.z1 - 2); }
      var sp = 0, Z = a.home, hunter = S.people.filter(function (p) { return p.task && p.task.k === 'hunt' && VS.dist(p, a) < 6; })[0];
      if (hunter) { var dx = a.x - hunter.x, dz = a.z - hunter.z, d = Math.hypot(dx, dz) || 1; a.tx = a.x + dx / d * 4; a.tz = a.z + dz / d * 4; sp = 2.6; }
      else if ((a.wait -= dt) < 0) { a.wait = VS.rand(4, 9); a.tx = VS.rand(Z.x0 + 2, Z.x1 - 2); a.tz = VS.rand(Z.z0 + 2, Z.z1 - 2); }
      var ex = a.tx - a.x, ez = a.tz - a.z, l = Math.hypot(ex, ez), mv = 0;
      if (l > 0.5) { mv = sp || 1.1; a.x = VS.clamp(a.x + ex / l * mv * dt, Z.x0 + 1, Z.x1 - 1); a.z = VS.clamp(a.z + ez / l * mv * dt, Z.z0 + 1, Z.z1 - 1); a.yaw = VS.angLerp(a.yaw, Math.atan2(ex, ez), dt * 8); }
      W.pushOut(a, 0.5); a.rig.root.position.set(a.x, 0, a.z); a.rig.root.rotation.y = a.yaw; a.rig.animate(dt, { speed: mv });
    });
  };

  // ---------- étiquettes, barres de vie ----------
  var tags = {};
  function overlay(dt) {
    var seen = {};
    S.people.concat(S.units.filter(function (u) { return !u.isMob; })).forEach(function (p) {
      var fighting = p.clan ? p.anim && p.anim.combat : p.task && (p.task.k === 'defend' || p.task.k === 'raid' || p.task.k === 'brawl');
      var top = p.form ? 2.6 : p.down > 0 ? 1.2 : p.monster ? 2.8 : 2.2;
      p.bar.set(p.x, top + (p.carry ? 0.7 : 0), p.z, p.hp / p.maxHp, !p.dead && !p.away && (p.hp < p.maxHp - 0.5 || fighting || p === view.follow) && !VS.cine.on, dt);
      if (p.dead || p.away) return;
      var el = tags[p.id]; if (!el) { el = tags[p.id] = document.createElement('div'); el.className = 'tag'; $('tags').appendChild(el); }
      seen[p.id] = true;
      var a = screenPos(p.x, top + 0.35, p.z), show = a.front && view.dist < 62;
      el.style.display = show ? '' : 'none';
      if (!show) return;
      el.style.transform = 'translate(-50%,-100%) translate(' + a.x.toFixed(1) + 'px,' + a.y.toFixed(1) + 'px)';
      var txt = esc(p.name) + (view.dist < 24 || p === view.follow ? '<small>' + esc(p.thought) + '</small>' : '');
      if (el._h !== txt) { el._h = txt; el.innerHTML = txt; }
      el.classList.toggle('sel', p === view.follow); var cc = p.clan ? '#' + new T.Color(p.clan.col).lerp(new T.Color(0xffffff), 0.45).getHexString() : ''; if (el._c !== cc) { el._c = cc; el.style.color = cc; }
    });
    for (var id in tags) if (!seen[id]) { tags[id].remove(); delete tags[id]; }
    S.mobs.concat(S.allies, S.units.filter(function (u) { return u.isMob; })).forEach(function (m) {
      var y = VS.headHeight(m) + 0.45;
      m.bar.set(m.x, y, m.z, m.hp / m.maxHp, !m.dead && !VS.cine.on && (m.mode !== 'cite' && m.mode !== 'ville' && m.mode !== 'clan' || m.hp < m.maxHp * 0.98 || m === view.follow), dt);
      if (m.tag) { m.tag.position.set(m.x, y + 0.7, m.z); m.tag.visible = !m.dead && !VS.cine.on; }
    });
  }

  // ---------- paroles ----------
  function speech(dt) {
    var q = VS.speech(dt), b = $('bubble'), c = $('csub'), a = q && screenPos(q.p.x, 2.5, q.p.z), cin = VS.cine.on; if (cin && !VS.cine.talking()) q = null; if (a && (a.x < 90 || a.x > innerWidth - 90)) a.front = false;
    c.innerHTML = q && cin ? '<b>' + esc(q.p.name) + '</b> ' + esc(q.txt) : '';
    b.style.display = q && !cin && a.front && view.dist < 60 ? 'block' : 'none'; if (!q || cin) return;
    if (b._t !== q.txt) { b._t = q.txt; b.textContent = q.txt; } b.style.transform = 'translate(-50%,-100%) translate(' + a.x.toFixed(1) + 'px,' + (a.y - 26).toFixed(1) + 'px)';
  }
  VS.cine.enabled = true; $('cinebtn').onclick = function () { VS.cine.enabled = !VS.cine.enabled; $('cinebtn').classList.toggle('on', VS.cine.enabled); };
  $('autobtn').onclick = function () { VS.regie.on = !VS.regie.on; VS.regie.idle = 99; if (VS.regie.on) select(null); };
  $('bars').addEventListener('pointerdown', function () { VS.audioStart(); VS.cine.stop(); });

  // ---------- tableau de bord ----------
  function row(k, v, cls) { return '<div class="row ' + (cls || '') + '"><span>' + k + '</span><b>' + v + '</b></div>'; }
  function drawHud() {
    var al = C.alive(), couples = al.filter(function (p) { return p.spouse; }).length / 2 | 0, pacts = al.filter(function (p) { return p.bff; }).length / 2 | 0;
    var armed = al.filter(function (p) { return p.weapon || p.power; }).length, loy = al.reduce(function (a, p) { return a + p.loy; }, 0) / Math.max(1, al.length);
    var roam = S.mobs.filter(function (m) { return m.mode === 'roam' && !m.dead; }).length, waveLeft = S.mobs.filter(function (m) { return m.mode === 'wave' && !m.dead; }).length;
    var bricks = C.houses.filter(function (h) { return h.lvl; }).length, pubs = Object.keys(C.built).filter(function (k) { return C.built[k] === true; }).length;
    var s = C.sites[0], ru = C.structs.filter(function (q) { return q.ruin; }).length, nr = C.nextRank();
    var h = '<div class="wave ' + (C.wave ? 'now' : C.waveT - S.t < 12 ? 'soon' : '') + '">' + (C.wave ? 'Vague ' + C.wave.n + ' : ' + waveLeft + ' monstres' : 'Vague ' + (C.waveN + 1) + ' dans ' + Math.max(0, Math.round(C.waveT - S.t)) + ' s') + '</div>';
    var wd = VS.weather.def; h += '<div class="sky"><b>' + C.rankName() + '</b>, jour ' + C.day() + '<br>' + wd.n + (wd.info ? ' <small>' + wd.info + '</small>' : '') + (nr ? '<u><i style="width:' + Math.min(100, C.score() / nr[0] * 100) + '%"></i></u><small>Prochain rang : ' + nr[1] + '</small>' : '') + '</div>';
    h += '<div class="mood"><div class="row"><span>Moral : ' + C.moodName() + '</span><b>' + Math.round(C.mood) + '</b></div><i style="width:' + C.mood + '%;background:' + (C.mood >= 75 ? '#8fcf6a' : C.mood >= 50 ? '#d9c58a' : C.mood >= 25 ? '#d8903c' : '#c8462e') + '"></i><small>' + (C.whyT > S.t ? esc(C.why) : '&nbsp;') + '</small></div>';
    h += row('Caisse', Math.floor(C.gold) + ' pièces', 'gold') + row('Nourriture', Math.floor(C.food)) + row('Bois', Math.floor(C.wood)) + row('Pierre', Math.floor(C.stone)) + row('Minerai précieux', Math.floor(C.ore), 'ore');
    h += '<hr>' + row('Habitants', al.length + ' / ' + C.capacity()) + row('Armés', armed + ' / ' + al.length) + row('Bâtiments', pubs + ' / ' + C.pubTotal) + row('Maisons', bricks + C.district.filter(function (d) { return d.done; }).length + ' / ' + (C.houses.length + 18)) + (ru ? row('En ruine', ru, 'bad') : '') + row(C.elected ? 'Maire' : 'Chef', C.mayor ? esc(C.mayor.name) : 'aucun') + row('Foi en toi', C.foiT ? C.foiName() : 'aucune');
    if (VS.realms.clans.length) h += '<hr>' + VS.realms.clans.map(function (c) { var s = VS.realms.stance(c, VS.realms.ville); return row(esc(c.n.replace(/^(la |le |les |l')/, '')), c.units.length + ', ' + s, s === 'guerre' || s === 'tension' ? 'bad' : s === 'alliance' ? 'good' : ''); }).join('');
    h += '<hr>' + row('Couples, amitiés', couples + ', ' + pacts) + row('Enfants', S.kids.length) + row('Loyauté', Math.round(loy * 100) + ' %');
    h += '<hr>' + row('Corruption', C.corrName(), C.corrLevel() > 1 ? 'bad' : '') + (C.inqName() === 'aucune' ? '' : row('Enquête', esc(C.inqName())));
    var hi = C.horde.info(), kn = C.alive().some(function (p) { return Object.keys(p.knows).length; }); h += '<hr>' + (C.horde.fallen ? row('La Horde', 'tombée', 'good') : row(esc(hi.n), hi.r, 'bad') + row('Terreur', Math.round(hi.t) + ' %') + (kn ? row('Tyran', esc(hi.ty || 'aucun')) + row('Leurs forces', hi.pop + ', ' + hi.b + ' ouvrages') : '')) + (S.allies.length ? row('Ralliés', S.allies.length) : '') + (C.wave && C.wave.tac ? row('Notre plan', VS.TACS[C.wave.tac].replace(/^(la |le |l')/, '')) : '') + (C.wave && C.wave.charge ? row('Le leur', VS.PLANS[C.wave.plan]) : '');
    if (s) h += '<div class="site">Chantier : ' + esc(s.name) + ' <b>' + Math.round(s.n / s.plan.length * 100) + ' %</b></div>';
    $('stats').innerHTML = h;
    $('people').innerHTML = al.map(function (p) { return '<button data-id="' + p.id + '" class="' + (p === view.follow ? 'on' : '') + '">' + esc(p.name) + '<i style="width:' + Math.round(100 * p.hp / p.maxHp) + '%"></i></button>'; }).join('');
  }
  function bar(label, v, color) { return '<div class="need"><span>' + label + '</span><u><i style="width:' + Math.round(VS.clamp(v, 0, 1) * 100) + '%;background:' + color + '"></i></u></div>'; }
  function drawCard() {
    var p = view.follow, c = $('card');
    document.body.classList.toggle('carded', !!p); if (!p) { c.style.display = 'none'; return; }
    c.style.display = 'block'; if (p.clan) return unitCard(p, c); if (p.isMob) return mobCard(p, c);
    var rel = C.alive().filter(function (q) { return q !== p; }).sort(function (a, b) { return Math.abs(VS.aff(p, b)) - Math.abs(VS.aff(p, a)); }).slice(0, 3).map(function (q) { var f = VS.aff(p, q); return esc(q.name) + ' : ' + (p.spouse === q ? 'en couple' : p.bff === q ? 'meilleur ami (pacte)' : f > 0.45 ? 'proche' : f > 0.15 ? 'ami' : f < -0.25 ? 'ennemi' : 'connaissance'); });
    var knows = Object.keys(p.knows).map(function (i) { return W.CAMPS[i].name; });
    var tale = C.stories.filter(function (s) { return s.a === p || s.b === p; }).map(function (s) { return s.arc.n + ' (avec ' + (s.a === p ? s.b : s.a).name + ', chapitre ' + (s.i + 1) + ')'; })[0];
    var foes = C.nemeses.filter(function (n) { return !n.dead && p.grudge[n.id]; }).map(function (n) { return n.name; });
    c.innerHTML = '<button id="close" aria-label="Fermer">x</button><h2>' + esc(p.name) + '</h2><p class="sub">' + esc(VS.rankName(p)) + (C.mayor === p ? C.elected ? ', maire' : ', chef du groupe' : p.priest ? ', voix du Regard' : '') + (p.job ? ', ' + p.job : '') + '<br>' + p.traits.join(' et ') + '</p><p class="act">' + esc(p.down > 0 ? 'à terre' : p.thought) + '</p>' +
      bar('Vie ' + Math.ceil(Math.max(0, p.hp)) + '/' + p.maxHp, p.hp / p.maxHp, '#74c255') + bar('Faim', p.hunger, '#d8903c') + bar('Besoin social', p.social, '#6f9fd0') + bar('Colère', p.anger, '#c8462e') + bar('Loyauté', p.loy, '#d9c58a') + (p.known ? bar('Corruption', p.corr / 100, '#9a62c8') : '') + (C.corrHint(p) ? '<p class="act">' + C.corrHint(p) + '</p>' : '') +
      '<p>Arme : ' + (p.weapon ? VS.WEAPONS[p.weapon].n + (p.off ? ' et ' + VS.OFF[p.off].n : '') + '<br><small>' + VS.WEAPONS[p.weapon].info + '</small>' : 'poings nus') + (p.armor ? ', armure' + (p.armor === 2 ? ' de cristal' : '') : '') + '<br>Pouvoir : ' + (p.power ? VS.POWERS[p.power].n : 'aucun') + '<br>Bourse : ' + Math.floor(p.money) + ' pièces · ' + p.kills + ' monstre(s) abattu(s)</p>' +
      (rel.length ? '<p>' + rel.join('<br>') + '</p>' : '') + (tale ? '<p class="act">Histoire en cours : ' + esc(tale) + '</p>' : '') + '<p>Camps connus : ' + (knows.length ? knows.join(', ') : 'aucun') + (foes.length ? '<br><em>Veut se venger de ' + foes.map(esc).join(', ') + '</em>' : '') + '</p>';
    $('close').onclick = function () { select(null); };
  }
  function unitCard(u, c) {
    var k = u.clan, R = VS.realms, N = { ville: 'La ville', horde: 'La Horde' };
    c.innerHTML = '<button id="close" aria-label="Fermer">x</button><h2>' + esc(u.name) + '</h2><p class="sub">' + (k.chief === u ? 'Chef ' : 'Membre ') + esc(k.d) + '<br>' + (u.traits ? u.traits.join(' et ') : u.D.n) + '</p><p class="act">' + esc(u.down > 0 ? 'à terre' : u.thought) + '</p>' + bar('Vie ' + Math.ceil(Math.max(0, u.hp)) + '/' + Math.round(u.maxHp), u.hp / u.maxHp, u.isMob ? '#d8862c' : '#74c255') + bar('Réserves du royaume', k.stock / 160, '#d9c58a') +
      '<p>' + esc(k.why) + '.</p><p>' + R.all().filter(function (r) { return r !== k; }).map(function (r) { return esc(N[r.id] || r.n.charAt(0).toUpperCase() + r.n.slice(1)) + ' : ' + R.stance(k, r); }).join('<br>') + '</p><p>Chef ' + R.temper(k).n + (u.weapon ? '<br>Arme : ' + VS.WEAPONS[u.weapon].n : '') + '</p>';
    $('close').onclick = function () { select(null); };
  }
  function mobCard(m, c) {
    var K = VS.known(m.k), h = C.horde, at = VS.duelText(m.k), al = S.allies.indexOf(m) >= 0;
    c.innerHTML = '<button id="close" aria-label="Fermer">x</button><h2>' + esc(m.name || (m.nem && m.nem.name) || m.born || m.D.n) + '</h2><p class="sub">' + m.D.n + (al ? (m.guard ? ', gardien de la ville' : ', rallié à la ville') : m.job ? ', ' + m.job + ' de ' + esc(h.name) : m.mode === 'wave' ? ', en guerre' : '') + '</p>' + (m.thought && m.mode !== 'wave' ? '<p class="act">' + esc(m.thought) + '</p>' : '') +
      bar('Vie ' + Math.ceil(Math.max(0, m.hp)) + '/' + Math.round(m.maxHp), m.hp / m.maxHp, '#d8862c') + (!al && m.foi > 25 ? bar('Foi en l\'humain', m.foi / 100, '#c3a0f0') : '') +
      '<p>Son atout : ' + (at ? at.atout : 'inconnu') + '</p><p>' + (K.good.length ? 'La ville a appris qu\'il craint ' + K.good.join(' et ') + '.' : 'La ville ne sait pas encore ce qu\'il craint.') + (K.bad.length ? ' ' + K.bad.join(' et ').replace(/^l/, 'L') + ' l\'entament mal.' : '') + '</p>' + (al && m.sign ? '<p class="act">Il ' + esc(m.sign) + '</p>' : '') + (al && m.friend && !m.friend.gone ? '<p>Premier ami : ' + esc(m.friend.name) + '</p>' : '');
    $('close').onclick = function () { select(null); };
  }
  function drawJournal() {
    VS.journalDirty = false;
    $('journal').innerHTML = '<h3>Journal de la ville</h3>' + journal.slice(0, 8).map(function (j) { return '<p class="' + j.type + '">' + esc(j.t) + '</p>'; }).join('') + (C.tales.length ? '<small>Dernière histoire : ' + esc(C.tales[0]) + '</small>' : '') + (C.legends.length ? '<small>Légendes : ' + C.legends.length + (C.legends.some(function (l) { return l.v; }) ? ', la plus vieille a traversé ' + (1 + Math.max.apply(null, C.legends.map(function (l) { return l.v; }))) + ' villes' : '') + '</small>' : '') + (C.laws.length ? '<small>Lois : ' + C.laws.map(function (l) { return l.t; }).join(', ') + '</small>' : '');
  }
  $('people').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var p = S.people.filter(function (q) { return q.id === +b.dataset.id; })[0]; if (p) select(p); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-speed]'), function (b) { b.onclick = function () { VS.audioStart(); setSpeed(+b.dataset.speed); }; });
  $('sound').onclick = function () { VS.audioStart(); VS.muted = !VS.muted; $('sound').classList.toggle('on', !VS.muted); };
  $('toggle').onclick = function () { document.body.classList.toggle('compact'); };
  if (innerWidth < 760) document.body.classList.add('compact');

  // ---------- boucle ----------
  C.start(); C.horde.found(true); setSpeed(1);
  var prev = performance.now(), hudT = 0;
  // si l'appareil peine, l'image perd un peu de finesse plutôt que de saccader
  var slowT = 0, slowN = 0, res = VS.renderer.getPixelRatio();
  function fluid(ms) { if (ms > 250) return; slowT += ms; if (++slowN < 90) return; if (slowT / slowN > 30 && res > 0.8) { res = Math.max(0.8, res * 0.8); VS.renderer.setPixelRatio(res); } slowT = slowN = 0; }
  function frame(now) {
    requestAnimationFrame(frame);
    fluid(now - prev); var real = Math.min(0.05, (now - prev) / 1000); prev = now;
    var total = real * (VS.cine.on ? VS.cine.slow : speed), n = Math.ceil(total / 0.034);
    for (var i = 0; i < n; i++) VS.sim(total / n);
    if (!VS.cine.step(real)) stepCamera(real); else { var lk = VS.cine.look; VS.sun.target.position.set(lk.x, 0, lk.z); VS.sun.position.set(lk.x + sunDir.x * 80, sunDir.y * 80, lk.z + sunDir.z * 80); }
    sky(); VS.weatherSky(real, VS.scene.background); VS.stepCards(real); if (!VS.cine.on) VS.stepChoice(real * (speed ? 1 : 0)); speech(total); VS.stepLamps();
    VS.stepFx(total); VS.stepFlash(total); VS.stepHomes(total); VS.stepVoices(total); VS.flushBlocks(total);
    overlay(total);
    hudT -= real; if (hudT <= 0) { hudT = 0.3; $('autobtn').classList.toggle('on', VS.regie.on && !view.follow); document.body.classList.toggle('regie', VS.regie.active()); drawHud(); if (view.follow) drawCard(); if (VS.journalDirty) drawJournal(); }
    if (bannerT > 0) { bannerT -= real; if (bannerT <= 0) $('banner').classList.remove('on'); }
    VS.renderer.render(VS.scene, VS.camera);
  }
  requestAnimationFrame(frame);
})();
