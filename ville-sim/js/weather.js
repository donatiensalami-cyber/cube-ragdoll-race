// Ville Sim — météo aléatoire : elle change la lumière, le son, les récoltes, l'allure et le moral.
(function () {
  'use strict';
  var VS = window.VS, W = VS.W, S = VS.S, C = VS.city, T = THREE, rand = VS.rand, clamp = VS.clamp, lerp = VS.lerp;
  var K = {
    clair: { n: 'Ciel dégagé', w: 5, info: '' },
    nuages: { n: 'Nuageux', w: 3, dark: 0.22, info: '' },
    pluie: { n: 'Pluie', w: 4, dark: 0.4, rain: 0.7, wind: 0.2, farm: 1.3, pace: 0.95, mood: -0.05, info: 'cultures +30 %', say: 'la pluie s\'installe, les champs en profitent' },
    orage: { n: 'Orage', w: 2.4, dark: 0.68, rain: 1, wind: 0.6, farm: 1.1, yield: 0.85, pace: 0.9, mood: -0.12, storm: true, info: 'foudre, travail -15 %', say: 'l\'orage gronde au-dessus des toits' },
    brouillard: { n: 'Brouillard', w: 2, dark: 0.25, fog: 1, pace: 0.92, mood: -0.05, info: 'visibilité réduite', say: 'un brouillard épais avale la plaine' },
    vent: { n: 'Grand vent', w: 2, dark: 0.12, wind: 1, dust: 1, pace: 0.93, info: 'marche ralentie', say: 'le vent se lève et soulève la poussière' },
    neige: { n: 'Neige', w: 2, dark: 0.18, snow: 1, wind: 0.25, farm: 0.4, yield: 0.95, pace: 0.86, info: 'cultures -60 %', say: 'les premiers flocons tombent, les champs gèlent' },
    canicule: { n: 'Canicule', w: 2, heat: 1, farm: 0.6, yield: 0.85, mood: -0.06, info: 'cultures -40 %, risque d\'incendie', say: 'une chaleur écrasante s\'abat sur la ville' }
  };
  var cur = K.clair, key = 'clair', left = 55, strike = 6, flash = 0, F = { dark: 0, rain: 0, snow: 0, wind: 0, fog: 0, dust: 0, heat: 0, white: 0 };
  VS.weather = { get key() { return key; }, get def() { return cur; }, F: F, blood: 0 };
  VS.setWeather = function (k, dur) {
    if (!K[k]) return; key = k; cur = K[k]; left = dur || rand(50, 105); strike = rand(3, 8);
    VS.weatherFarm = cur.farm || 1; VS.weatherYield = cur.yield || 1; VS.pace = cur.pace || 1; if (cur.say) VS.news(cur.say);
  };
  VS.stepWeather = function (dt) {
    left -= dt;
    if (left <= 0) { var ks = Object.keys(K).filter(function (k) { return k !== key; }), tot = ks.reduce(function (a, k) { return a + K[k].w; }, 0), r = Math.random() * tot; for (var i = 0; i < ks.length; i++) { r -= K[ks[i]].w; if (r <= 0) break; } VS.setWeather(ks[Math.min(i, ks.length - 1)]); }
    if (cur.mood) C.mood = clamp(C.mood + cur.mood * dt, 5, 100);
    if (cur.storm && (strike -= dt) < 0) { strike = rand(5, 13); bolt(); }
    if (cur.heat && !C.fire && Math.random() < dt * 0.004) VS.startFire();
  };
  function bolt() {
    var foes = S.mobs.filter(function (m) { return !m.dead; }), hit = foes.length && Math.random() < 0.45 ? VS.pick(foes) : null, x = hit ? hit.x : rand(-60, 70), z = hit ? hit.z : rand(-50, 50);
    if (!hit && !C.fire && Math.random() < 0.16 && C.houses.length > 2) { var h = VS.startFire('la foudre met le feu à '); if (h) { x = h.x; z = h.z; } }
    flash = 1; VS.bolt({ x: x + rand(-4, 4), y: 40, z: z }, { x: x, y: 0.2, z: z }, 0xe8f2ff); VS.bolt({ x: x + rand(-4, 4), y: 40, z: z }, { x: x, y: 0.2, z: z }, 0x9fc4ff); VS.ring(x, z, 3, 0xdcecff); VS.puff(x, 0.4, z, 0xffe9b0, 14, 5, 0.16); VS.sfx('thunder');
    if (hit) { VS.hurtMob(hit, 9, x + 1, z, 1, null); VS.news('la foudre frappe un ' + hit.D.n.toLowerCase()); }
  }
  VS.strikeAt = function () { flash = 1; };

  // ---------- rendu ----------
  var N = 1000, pos = new Float32Array(N * 6), drops = [], i;
  for (i = 0; i < N; i++) drops.push([rand(-45, 45), rand(0, 34), rand(-45, 45), rand(0.8, 1.2)]);
  var rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(pos, 3)); var rain = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0xc4d6e4, transparent: true, opacity: 0.4, fog: false })); rain.frustumCulled = false; rain.visible = false; VS.scene.add(rain);
  var sp = new Float32Array(N * 3), sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3)); var snow = new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: 0.2, transparent: true, opacity: 0.9, fog: false })); snow.frustumCulled = false; snow.visible = false; VS.scene.add(snow);
  var GREY = new T.Color(0x6a7480), MIST = new T.Color(0xb4bcc0), WARM = new T.Color(0xdcc49a), BLOOD = new T.Color(0x5a1614), WHITE = new T.Color(1, 1, 1), g0 = W.groundMat.color.clone(), s0 = W.skirtMat.color.clone();
  // appelé après le calcul jour/nuit
  VS.weatherSky = function (dt, col) {
    var u = Math.min(1, dt * 0.5); ['dark', 'rain', 'snow', 'wind', 'fog', 'dust', 'heat'].forEach(function (k) { F[k] = lerp(F[k], cur[k] || 0, u); }); F.white = clamp(F.white + dt * (cur.snow ? 0.045 : -0.03), 0, 1); flash = Math.max(0, flash - dt * 3.2);
    var W0 = VS.weather, lum = (col.r + col.g + col.b) / 3; W0.blood = lerp(W0.blood, C.wave && C.wave.mod && C.wave.mod.k === 'lune' ? 1 : 0, u);
    var gr = GREY.clone().multiplyScalar(0.45 + lum); col.lerp(gr, F.dark); col.lerp(MIST.clone().multiplyScalar(0.35 + lum), F.fog * 0.7); col.lerp(WARM.clone().multiplyScalar(0.4 + lum), F.heat * 0.45 + F.dust * 0.3); col.lerp(BLOOD, W0.blood * 0.75);
    VS.scene.fog.color.copy(col); VS.sun.intensity *= 1 - F.dark * 0.75; if (F.heat > 0.05) VS.sun.intensity *= 1 + F.heat * 0.18; if (W0.blood > 0.02) VS.sun.color.lerp(new T.Color(0xff5a40), W0.blood * 0.8);
    VS.hemi.intensity *= 1 - F.dark * 0.22; if (flash > 0) { VS.hemi.intensity += flash * flash * 1.1; }
    var fog = VS.scene.fog, d = VS.view.dist; if (F.fog > 0.01) { fog.near = lerp(fog.near, d * 0.35, F.fog); fog.far = lerp(fog.far, d + 20, F.fog); } if (F.rain > 0.01) fog.far = lerp(fog.far, d + 120, F.rain);
    var sm = clamp(F.white * 1.3, 0, 1) * 0.86; W.groundMat.color.copy(g0).multiplyScalar(1 - F.rain * 0.22 - sm * 0.35); W.groundMat.emissive.setRGB(0.42, 0.45, 0.5).multiplyScalar(sm * (0.35 + lum * 0.75)); W.skirtMat.color.copy(s0).lerp(WHITE, sm * 0.85);
    var cx = VS.camera.position.x * 0.35 + VS.view.x * 0.65, cz = VS.camera.position.z * 0.35 + VS.view.z * 0.65, wx = F.wind * 9 + 1, n, q, j;
    rain.visible = F.rain > 0.03; if (rain.visible) { n = (N * F.rain) | 0; for (j = 0; j < n; j++) { q = drops[j]; q[1] -= 34 * q[3] * dt; q[0] += wx * dt; if (q[1] < 0) { q[1] += 34; q[0] = rand(-45, 45); q[2] = rand(-45, 45); } var a = j * 6; pos[a] = cx + q[0]; pos[a + 1] = q[1]; pos[a + 2] = cz + q[2]; pos[a + 3] = cx + q[0] - wx * 0.028; pos[a + 4] = q[1] + 1.05; pos[a + 5] = cz + q[2]; } rg.setDrawRange(0, n * 2); rg.attributes.position.needsUpdate = true; }
    var sn = Math.max(F.snow, F.dust * 0.5); snow.visible = sn > 0.03; if (snow.visible) { var dust = F.dust > F.snow; snow.material.color.setHex(dust ? 0xd8c090 : 0xffffff); snow.material.opacity = dust ? 0.5 : 0.92; n = (N * sn) | 0; for (j = 0; j < n; j++) { q = drops[j]; q[1] -= (dust ? 0.6 : 3.2) * q[3] * dt; q[0] += (dust ? 15 : wx * 0.5 + Math.sin(S.t + j) * 0.8) * dt; if (q[1] < 0) q[1] += dust ? 9 : 34; if (dust && q[1] > 9) q[1] = rand(0, 9); if (q[0] > 45) q[0] -= 90; sp[j * 3] = cx + q[0]; sp[j * 3 + 1] = q[1]; sp[j * 3 + 2] = cz + q[2]; } sg.setDrawRange(0, n); sg.attributes.position.needsUpdate = true; }
    VS.ambience(F.rain, Math.max(F.wind, F.snow * 0.5));
  };
})();
