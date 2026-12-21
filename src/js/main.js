// Cube Ragdoll Race — game glue: menus, lobby, race flow, punches, power-ups, camera, HUD.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var DT = 1 / 60;
  var MAX_PLAYERS = 4, MIN_ONLINE = 2;
  var COLORS = [0xe8743b, 0x3a7bd5, 0xd9b23a, 0x4f9d69, 0xc0504d, 0x7b5ea7, 0x2a9d8f, 0xe9e4d8];
  var RIVAL_N = 4;       // hits on one single player (and nobody else) that trigger a duel
  var DUEL_TIME = 75, HP_MAX = 100;
  var KEYS = [
    ['ZQSD / WASD / flèches', 'Se déplacer'],
    ['Souris', 'Caméra (clique sur le jeu pour la verrouiller)'],
    ['Espace', 'Sauter (maintiens pour sauter plus haut)'],
    ['E', 'Activer le power-up'],
    ['Power-up actif', 'Le coup devient morsure / charge / dash, attraper lance la liane, Espace bat des ailes'],
    ['R', 'Retour au dernier checkpoint'],
    ['G', 'POUVOIR DE DIEU (2 power-ups différents)'],
    ['Clic gauche / F', 'Coup de poing'],
    ['Clic droit / V (maintenir)', 'Attraper — relâche pour lancer'],
    ['V + avancer contre un mur', 'Escalader (rebords jusqu\'à 2,4 m, échelles)'],
    ['Échap', 'Libérer la souris']
  ];
  var POWERS = {
    turbo: { name: 'Turbo', icon: '»', dur: 4 },
    saut: { name: 'Super saut', icon: '↑', dur: 6 },
    muscle: { name: 'Hyper musclé', icon: '', dur: 12 },
    bouclier: { name: 'Armure', icon: '◆', dur: 6 },
    onde: { name: 'Onde de choc', icon: '', dur: 0 },
    meteore: { name: 'Météorite', icon: '', dur: 0 },
    orbes: { name: 'Boules d\'énergie', icon: 'o', dur: 0 },
    eclair: { name: 'Foudre', icon: '/', dur: 0 },
    pluie: { name: 'Pluie de météores', icon: '*', dur: 0 },
    loup: { name: 'Loup-garou', icon: 'W', dur: 10 },
    oiseau: { name: 'Oiseau', icon: 'v', dur: 8 },
    liane: { name: 'Liane', icon: '~', dur: 10 },
    mdma: { name: 'MDMA', icon: '+', dur: 0 },
    feu: { name: 'Flamèche sensuelle', icon: '@', dur: 0 },
    glace: { name: 'Cône de glace', icon: '^', dur: 0 }
  };
  var POWER_KEYS = Object.keys(POWERS);
  var PICK_RESPAWN = 8; // s

  // ---------------- persistence ----------------
  function load(k, d) { try { var v = localStorage.getItem('crr_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem('crr_' + k, JSON.stringify(v)); } catch (e) { } }

  // ---------------- renderer ----------------
  var canvas = $('gl');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  // auto quality: 2 high, 1 medium (1x pixels, smaller shadows, no CSS filter), 0 low (0.75x pixels, no shadows)
  var QUAL = +(localStorage.getItem('crr_q') || 2);
  function applyQuality() {
    renderer.setPixelRatio(QUAL >= 2 ? Math.min(window.devicePixelRatio || 1, 2) : QUAL === 1 ? 1 : 0.75);
    canvas.style.filter = QUAL >= 2 ? '' : 'none';
    var R = game && game.race; if (R && R.sun) { R.sun.castShadow = QUAL > 0; if (R.sun.shadow.map) { R.sun.shadow.map.dispose(); R.sun.shadow.map = null; } R.sun.shadow.mapSize.set(QUAL >= 2 ? 2048 : 1024, QUAL >= 2 ? 2048 : 1024); }
  }
  var fpsAcc = 0, fpsN = 0;
  function watchFps(dt) { // during races: if it runs slow for 2 s, step the quality down (remembered)
    fpsAcc += dt; fpsN++;
    if (fpsAcc < 2) return;
    var fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
    if (fps < 42 && QUAL > 0) { QUAL--; localStorage.setItem('crr_q', QUAL); applyQuality();  }
  }
  renderer.setPixelRatio(QUAL >= 2 ? Math.min(window.devicePixelRatio || 1, 2) : QUAL === 1 ? 1 : 0.75);
  if (QUAL < 2) canvas.style.filter = 'none';
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  document.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('button')) sfx('ui'); }, true);
  var camera = new THREE.PerspectiveCamera(65, 1, 0.1, 600);
  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();

  // ---------------- audio (tiny synth) ----------------
  var actx = null;
  function rev(kind, d) { try { var R = game.race; if (R && R.replay && window.Replay) Replay.event(kind, d); } catch (e) { } }
  function sfx(type) { try { if (window.Audio2) Audio2.sfx(type); } catch (e) { } }


  // ---------------- input ----------------
  var keys = {}, edges = {};
  var camYaw = Math.PI, camPitch = 0.32, camDist = 7;
  function pressEdge(k) { edges[k] = true; }
  var sideTap = null; // a quick tap left/right just before punching aims the punch to that side
  window.addEventListener('keydown', function (e) {
    if (e.target && e.target.tagName === 'INPUT') return;
    lastInputT = performance.now();
    if (!keys[e.code]) {
      if (e.code === 'Space') pressEdge('jump');
      if (e.code === 'KeyF') pressEdge('punch');
      if (e.code === 'KeyG') pressEdge('god');
      if (e.code === 'KeyH') pressEdge('heavy');
      if (e.code === 'KeyE') pressEdge('power');
      if (e.code === 'KeyC') pressEdge('god');
      if (e.code === 'KeyR') pressEdge('reset');
      if (e.code === 'KeyV') pressEdge('grabE');
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') sideTap = { s: 1, t: performance.now() };
      if (e.code === 'KeyD' || e.code === 'ArrowRight') sideTap = { s: -1, t: performance.now() };
    }
    keys[e.code] = true;
    if (game.state === 'race' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('blur', function () { keys = {}; });
  var mouseL = false, locked = false, dragging = false, lastMX = 0, lastMY = 0, mouseGrab = false;
  canvas.addEventListener('mousedown', function (e) {
    if (game.state !== 'race') return;
    if (e.button === 0) {
      if (!locked && canvas.requestPointerLock) { try { canvas.requestPointerLock(); } catch (er) { } }
      if (locked) { pressEdge('punch'); mouseL = true; }
    }
    if (e.button === 2) { if (locked) { mouseGrab = true; pressEdge('heavy'); pressEdge('grabE'); } else { dragging = true; lastMX = e.clientX; lastMY = e.clientY; } }
  });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  window.addEventListener('mouseup', function (e) { dragging = false; if (e.button === 2) mouseGrab = false; if (e.button === 0) mouseL = false; });
  document.addEventListener('pointerlockchange', function () { locked = document.pointerLockElement === canvas; $('cross').style.display = locked ? 'block' : 'none'; });
  window.addEventListener('mousemove', function (e) {
    var dx = 0, dy = 0;
    if (locked) { dx = e.movementX; dy = e.movementY; }
    else if (dragging) { dx = e.clientX - lastMX; dy = e.clientY - lastMY; lastMX = e.clientX; lastMY = e.clientY; }
    camYaw -= dx * 0.0032; camPitch += dy * 0.0028;
    camPitch = Math.max(-0.35, Math.min(1.25, camPitch));
  });
  window.addEventListener('wheel', function (e) { if (game.state === 'race') camDist = Math.max(4, Math.min(13, camDist + e.deltaY * 0.004)); }, { passive: true });

  // ---------------- game state ----------------
  var game = {
    state: 'title', // title | lobby | race | results
    solo: false,
    levelIdx: 0,
    totals: {}, // id -> points
    race: null
  };
  window.__game = game; // debug/testing hook
  window.__cam = function () { return camera; };

  var me = { name: load('name', ''), color: load('color', COLORS[(Math.random() * COLORS.length) | 0]) };
  me.look = Rig.normLook(load('look', null), me.color, 'me' + me.color);
  game.looks = {}; // id -> look of every player in the room
  game.lookRnd = {}; // id -> true if that player wants a random skin (new one each partie)
  game.partieSeed = null;
  me.lookRandom = load('lookRandom', true);
  function hashId(str) { var h = 2166136261; str = String(str); for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function randomLook(rnd, idx) {
    function r(a) { return a[(rnd() * a.length) | 0]; }
    var Lk = Rig.LOOK, L = {};
    ['top', 'bot', 'shoe', 'hair', 'hat', 'acc', 'beard', 'eyes', 'arms', 'legs', 'torso', 'chest'].forEach(function (k) { L[k] = r(Lk[k])[0]; });
    L.skin = (rnd() * Lk.skins.length) | 0;
    L.hairC = r(Lk.hairColors); L.botC = r(Lk.colors); L.shoeC = r(Lk.colors); L.hatC = r(Lk.colors);
    // everyone in the partie gets a different main colour (5 is coprime with 16)
    L.topC = Lk.colors[(((game.partieSeed || 0) % 16) + (idx || 0) * 5) % 16];
    if (L.hair === 'aucun' && rnd() < 0.6) L.hair = 'court';
    return L;
  }
  // the look actually worn in a race: random players get a fresh skin per partie, the same on every screen
  function resolveLook(id, idx) {
    var rndOn = id === Net.id ? me.lookRandom : game.lookRnd[id];
    if (!rndOn) return id === Net.id ? me.look : game.looks[id];
    return Rig.normLook(randomLook(mulberry32((hashId(id) ^ (game.partieSeed || 1)) >>> 0), idx), 0xcccccc, id);
  }

  function show(id) {
    var tp = $('testPanel'); if (tp) tp.style.display = game.test && id === 'hud' ? 'block' : 'none';
    var sh = $('specHud'); if (sh && !(game.spec && id === 'hud')) { sh.style.display = 'none'; sh.style.top = ''; }
    ['title', 'lobby', 'results', 'custom'].forEach(function (s) { $(s).classList.toggle('on', s === id); });
    $('hud').classList.toggle('on', id === 'hud');
    $('pauseBtn').style.display = id === 'hud' ? 'block' : 'none';
    if (id !== 'hud' && document.exitPointerLock && locked) document.exitPointerLock();
  }
  function hex(c) { return '#' + ('00000' + (c >>> 0).toString(16)).slice(-6); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(t) { if (t == null || !isFinite(t)) return '—'; t = Math.max(0, t); var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); }
  function ord(n) { return n === 1 ? '1er' : n + 'e'; }

  // ---------------- title screen ----------------
  $('name').value = me.name;
  $('tutoKeys').innerHTML = KEYS.slice(0, 5).map(function (k) { return '<kbd>' + esc(k[0]) + '</kbd><span>' + esc(k[1]) + '</span>'; }).join('');
  $('keysList').innerHTML = KEYS.map(function (k) { return '<kbd>' + esc(k[0]) + '</kbd><span>' + esc(k[1]) + '</span>'; }).join('');
  function drawColors() {
    $('colors').innerHTML = COLORS.map(function (c) {
      return '<button style="background:' + hex(c) + '" class="' + (c === me.color ? 'sel' : '') + '" data-c="' + c + '" aria-label="couleur"></button>';
    }).join('');
  }
  drawColors();
  $('colors').addEventListener('click', function (e) { var c = e.target.getAttribute('data-c'); if (c) { me.color = +c; save('color', me.color); me.look.topC = me.color; save('look', me.look); drawColors(); if (menuScene) menuScene.setMe(); } });

  // ---------------- character editor ----------------
  var C_ROWS = [
    ['skin', 'Peau', null, 'skins'], ['hair', 'Cheveux', 'hairC', 'hairColors'], ['beard', 'Barbe', null], ['eyes', 'Regard', null],
    ['hat', 'Sur la tête', 'hatC', 'colors'], ['top', 'Haut', 'topC', 'colors'], ['bot', 'Bas', 'botC', 'colors'], ['shoe', 'Chaussures', 'shoeC', 'colors'],
    ['acc', 'Accessoire', null], ['torso', 'Silhouette', null], ['chest', 'Poitrine', null], ['arms', 'Bras', null], ['legs', 'Jambes', null]
  ];
  function lookList(k) { return k === 'skin' ? Rig.LOOK.skins.map(function (c, i) { return [i, 'Teinte ' + (i + 1)]; }) : Rig.LOOK[k]; }
  function drawCustom() {
    var L = me.look;
    $('cOpts').innerHTML = '<button class="btn" data-pre="r" style="margin:0 0 8px;font-size:15px;padding:7px;background:linear-gradient(90deg,#ff2bd6,#3fe0ff)">Look au hasard</button>' + C_ROWS.map(function (r) {
      var list = lookList(r[0]), cur = list.filter(function (x) { return x[0] === L[r[0]]; })[0];
      var h = '<div class="copt"><b>' + r[1] + '</b><button class="ar" data-k="' + r[0] + '" data-d="-1" aria-label="précédent">◀</button><span class="v">' +
        esc(cur ? cur[1] : '') + '</span><button class="ar" data-k="' + r[0] + '" data-d="1" aria-label="suivant">▶</button></div>';
      if (r[0] === 'skin') h += '<div class="csw">' + Rig.LOOK.skins.map(function (c, i) { return '<button data-s="' + i + '" class="' + (i === L.skin ? 'sel' : '') + '" style="background:' + hex(c) + '" aria-label="peau"></button>'; }).join('') + '</div>';
      else if (r[2]) h += '<div class="csw">' + Rig.LOOK[r[3]].map(function (c) { return '<button data-ck="' + r[2] + '" data-c="' + c + '" class="' + (c === L[r[2]] ? 'sel' : '') + '" style="background:' + hex(c) + '" aria-label="couleur"></button>'; }).join('') + '</div>';
      return h;
    }).join('') + '<label class="crnd"><input type="checkbox" id="cRnd"' + (me.lookRandom ? ' checked' : '') + '> Skin aléatoire (nouveau tirage à chaque partie)</label>';
    $('cRnd').onchange = function () { me.lookRandom = this.checked; save('lookRandom', me.lookRandom); };
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-pre]'); if (!b) return;
    var h = (Math.random() * 4294967296) >>> 0, keep = { skin: me.look.skin, topC: me.look.topC, botC: me.look.botC, shoeC: me.look.shoeC, hairC: me.look.hairC, hatC: me.look.hatC };
    var L = Rig.defaultLook(me.color, 'p' + h); // everything mixed freely, no gender
    for (var k in keep) L[k] = keep[k];
    me.look = Rig.normLook(L, me.color, Net.id); lookChanged();
  });
  window.__me = me; window.__lookChanged = function () { lookChanged(); };
  function lookChanged() { me.lookRandom = false; save('lookRandom', false); save('look', me.look); drawCustom(); menuScene.setMe(); }
  $('cOpts').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var L = me.look, k = b.getAttribute('data-k');
    if (k) {
      var list = lookList(k), i = 0;
      list.forEach(function (x, j) { if (x[0] === L[k]) i = j; });
      L[k] = list[(i + +b.getAttribute('data-d') + list.length) % list.length][0];
    } else if (b.hasAttribute('data-s')) L.skin = +b.getAttribute('data-s');
    else if (b.hasAttribute('data-ck')) { var ck = b.getAttribute('data-ck'); L[ck] = +b.getAttribute('data-c'); if (ck === 'topC') { me.color = L.topC; save('color', me.color); drawColors(); } }
    lookChanged();
  });
  $('bCustom').onclick = function () { game.state = 'custom'; show('custom'); drawCustom(); menuScene.setMe(); };
  $('cDone').onclick = function () { game.state = 'title'; show('title'); };
  $('cRand').onclick = function () {
    var L = randomLook(Math.random, (Math.random() * 16) | 0);
    Object.keys(L).forEach(function (k) { me.look[k] = L[k]; });
    me.color = me.look.topC; save('color', me.color); drawColors();
    lookChanged();
  };
  var cDrag = null, cYaw = 0;
  renderer.domElement.addEventListener('pointerdown', function (e) { if (game.state === 'custom') cDrag = e.clientX; });
  window.addEventListener('pointerup', function () { cDrag = null; });
  window.addEventListener('pointermove', function (e) { if (cDrag != null) { cYaw -= (e.clientX - cDrag) * 0.01; cDrag = e.clientX; } });
  function sendLook() { if (!game.solo) Net.send({ type: 'look', look: me.look, rnd: me.lookRandom }); game.looks[Net.id] = me.look; game.lookRnd[Net.id] = me.lookRandom; }

  function readName() {
    var n = $('name').value.trim().slice(0, 14);
    if (!n) n = 'Cube' + ((Math.random() * 900 + 100) | 0);
    me.name = n; save('name', n); $('name').value = n;
    return { name: me.name, color: me.color };
  }
  function busy(b) { $('titleErr').style.color = ''; ['bSolo', 'bHost', 'bJoinShow', 'bJoin'].forEach(function (id) { $(id).disabled = b; }); }
  function lvOk(i, rh) { var L = window.Levels[i]; return !!L && (!!L.classic === !rh); }
  function lvFix(i, rh) { if (lvOk(i, rh)) return i; for (var j = 0; j < window.Levels.length; j++) if (lvOk(j, rh)) return j; return i || 0; }
  function lvNext(i, rh) { var n = window.Levels.length; for (var j = 1; j <= n; j++) if (lvOk((i + j) % n, rh)) return (i + j) % n; return i; }
  window.__lvFix = lvFix;
  var SP = { m: 0, lv: 0 };
  function drawSpec() {
    [].forEach.call($('spModes').children, function (b) { b.className = +b.dataset.m === SP.m ? 'on' : ''; });
    $('spLv').style.display = $('spLvT').style.display = SP.m === 2 ? 'none' : '';
    SP.lv = lvFix(SP.lv, SP.m === 1);
    $('spLv').innerHTML = window.Levels.map(function (L, i) { if (!lvOk(i, SP.m === 1)) return ''; return '<button data-i="' + i + '" class="' + (i === SP.lv ? 'on' : '') + '">' + esc(SP.m === 1 ? L.rname || L.name : L.name) + '</button>'; }).join('');
  }
  $('bSpec').onclick = function () { SP.lv = game.levelIdx || 0; drawSpec(); $('specPick').style.display = 'flex'; };
  $('spModes').onclick = function (e) { var b = e.target.closest('button'); if (b) { SP.m = +b.dataset.m; drawSpec(); } };
  $('spLv').onclick = function (e) { var b = e.target.closest('button'); if (b) { SP.lv = +b.dataset.i; drawSpec(); } };
  $('spNo').onclick = function () { $('specPick').style.display = 'none'; };
  $('spGo').onclick = function () { // spectator: bots play, you watch
    $('specPick').style.display = 'none';
    var info = readName();
    game.solo = true; game.test = false; game.spec = true; game.zonesMode = SP.m === 2; game.rhythmMode = false; if (game.zonesMode) game.zMix = Math.random() < 0.5; game.timeScale = 1; game.totals = {}; game.partieSeed = null; game.levelIdx = SP.lv;
    Net.offline(info); toLobby(); setTimeout(function () { hostStartRace(SP.lv); }, 50);
  };
  function specLabel() { var R = game.race, bl = window.Bots ? Bots.list() : [], b = bl[R.specIdx || 0]; if (!b) return; var h = $('specHud'); h.style.display = 'block';
    h.innerHTML = 'Tu regardes <b>' + esc(b.name) + '</b> — ' + b.P.e + ' ' + b.P.label + '<br><small>◀ ▶ ou 1-4 : changer de bot</small>'; }
  document.addEventListener('keydown', function (e) {
    var R = game.race; if (!game.spec || !R || !R.botsInit) return; var n = Bots.list().length; if (!n) return;
    var i = R.specIdx || 0;
    if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Space') i = (i + 1) % n;
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyQ') i = (i + n - 1) % n;
    else if (/^Digit[1-9]$/.test(e.code) && +e.code.slice(5) <= n) i = +e.code.slice(5) - 1; else return;
    R.specIdx = i; specLabel(); sfx('ui');
  });
  $('bTest').onclick = function () {
    var info = readName();
    game.solo = true; game.test = true; game.spec = false; game.totals = {}; game.partieSeed = null;
    Net.offline(info); toLobby(); setTimeout(function () { hostStartRace(game.levelIdx || 0); }, 50);
  };
  $('bSolo').onclick = function () {
    var info = readName(); game.test = false; game.spec = false; game.timeScale = 1;
    game.solo = true; game.totals = {}; game.partieSeed = null;
    Net.offline(info);
    toLobby();
  };
  $('bHost').onclick = function () {
    var info = readName(); game.test = false; game.spec = false; game.timeScale = 1; $('titleErr').textContent = 'Création de la salle…'; busy(true);
    game.solo = false; game.totals = {}; game.partieSeed = null;
    Net.host(info).then(function () { busy(false); $('titleErr').textContent = ''; toLobby(); })
      .catch(function (e) { busy(false); $('titleErr').textContent = (e && e.message) || String(e); });
  };
  $('bJoinShow').onclick = function () { $('joinBox').style.display = 'block'; $('code').focus(); };
  $('code').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('bJoin').click(); });
  $('bJoin').onclick = function () {
    var code = $('code').value.trim().toUpperCase();
    if (!code) { $('titleErr').textContent = 'Entre le code de la salle'; return; }
    var info = readName(); $('titleErr').textContent = 'Connexion…'; busy(true);
    game.solo = false; game.totals = {}; game.partieSeed = null;
    // up to 3 tries: the free relay server / P2P link sometimes needs a second go
    var tries = 0;
    (function attempt() {
      tries++;
      Net.join(code, info).then(function () { busy(false); $('titleErr').textContent = ''; toLobby(); })
        .catch(function (e) {
          var msg = (e && e.message) || String(e);
          var nf = e && (e.code === 'not-found' || e.code === 'closed' || e.code === 'conn-error');
          if (nf && tries < 5) { $('titleErr').textContent = 'Salle pas encore trouvée, on réessaie (' + (tries + 1) + '/5)… L\'hôte doit avoir la page du jeu ouverte.'; setTimeout(attempt, 3000); return; }
          var retryable = e && (e.code === 'timeout' || e.code === 'server-timeout' || e.code === 'network' || e.code === 'socket-error' || e.code === 'socket-closed' || e.code === 'server-error' || /délai|serveur/i.test(msg));
          if (retryable && tries < 3) { $('titleErr').textContent = 'Connexion difficile, nouvel essai (' + (tries + 1) + '/3)…'; setTimeout(attempt, 800); return; }
          busy(false);
          if (nf) { $('titleErr').textContent = msg + ' — vérifie le code. L\'hôte doit garder la page du jeu ouverte et au premier plan (sur téléphone, ne pas verrouiller l\'écran ni changer d\'appli), puis réessaie.'; return; }
          $('titleErr').textContent = msg + (retryable ? ' — vérifie que l\'hôte a toujours la page ouverte au premier plan, sinon essayez tous les deux en Wi-Fi (la 4G/5G et certains réseaux bloquent la connexion directe).' : '');
        });
    })();
  };

  // ---------------- lobby ----------------
  function toLobby(msg) {
    if (window.Finale && Finale.active()) Finale.stop();
    endRaceWorld();
    if (window.Audio2) Audio2.play('menu');
    game.state = 'lobby';
    show('lobby');
    sendLook();
    $('lobbyMsg').textContent = msg || '';
    renderLobby();
  }
  function playerOrder() {
    var arr = []; Net.players.forEach(function (p) { arr.push(p); });
    arr.sort(function (a, b) { return (b.isHost ? 1 : 0) - (a.isHost ? 1 : 0) || (a.id < b.id ? -1 : 1); });
    return arr;
  }
  function renderLobby() {
    if (game.state !== 'lobby') return;
    $('lobbyTitle').textContent = game.solo ? 'Mode solo' : (Net.isHost ? 'Ta salle' : 'Salle de ' + hostName());
    $('codeBox').style.display = game.solo ? 'none' : 'block';
    $('roomCode').textContent = Net.roomCode || '----';
    $('inviteTxt').value = inviteText();
    var web = transport === 'room' || /^https?:$/.test(location.protocol);
    $('bInvite').textContent = web ? "Copier le lien d'invitation" : "Copier l'invitation";
    $('inviteHint').textContent = transport !== 'room' && web ? "Envoie le lien à tes potes (3 max) : en l'ouvrant ils arrivent direct sur ta salle." : transport === 'room'
      ? "Envoie le lien à tes potes (3 max) : en l'ouvrant ils arrivent direct sur ta salle. Ils doivent être invités sur la page (bouton Partager)."
      : "Envoie le code à tes potes (3 max) : ils ouvrent le jeu, cliquent « Rejoindre » et le tapent.";
    if (web && Net.isHost && Net.roomCode && location.hash !== '#salle-' + Net.roomCode) { try { history.replaceState(null, '', '#salle-' + Net.roomCode); } catch (e) { } }
    var best = load('best', {});
    var pl = playerOrder();
    $('plist').innerHTML = game.solo ? '' : pl.map(function (p) {
      return '<li><span class="sw" style="background:' + hex(p.color) + '"></span>' + esc(p.name) +
        (p.id === Net.id ? ' <small>(toi)</small>' : '') + (p.isHost ? '<span class="tagh">hôte</span>' : '') + '</li>';
    }).join('') + (pl.length < MAX_PLAYERS ? '<li style="opacity:.5">' + (pl.length) + '/' + MAX_PLAYERS + ' joueurs…</li>' : '');
    var canPick = game.solo || Net.isHost;
    var lastSize = null;
    if (canPick) game.levelIdx = lvFix(game.levelIdx, !!game.rhythmMode);
    $('levelList').innerHTML = window.Levels.map(function (L, i) {
      if (!lvOk(i, !!game.rhythmMode)) return '';
      var b = best[L.id], head = '';
      var sz = L.size === 'petite' ? 'petite' : 'grande';
      if (sz !== lastSize) { lastSize = sz; head = '<div class="lvhead">' + (sz === 'petite' ? 'Courses courtes' : 'Grandes courses') + '</div>'; }
      return head + '<button data-i="' + i + '" class="' + (i === game.levelIdx ? 'sel' : '') + '"' + (canPick ? '' : ' disabled') + '>' +
        (i + 1) + '. ' + esc(game.rhythmMode && L.rname ? '' + L.rname : L.name) + '<small>' + esc(game.rhythmMode && L.rdesc ? L.rdesc : L.description || '') + (b ? ' — record ' + fmt(b) : '') + '</small></button>';
    }).join('');
    $('targetBox').style.display = game.solo ? 'none' : 'block';
    $('levelList').style.display = $('lvLbl').style.display = game.zonesMode ? 'none' : ''; // combat: the arena is random
    [].forEach.call($('modeList').children, function (b) { b.classList.toggle('sel', +b.dataset.m === (game.zonesMode ? 2 : game.rhythmMode ? 1 : 0)); });
    $('bMix').style.display = game.zonesMode ? 'block' : 'none'; $('bMix').classList.toggle('sel', !!game.zMix); $('bMix').textContent = game.zMix ? 'Persos au hasard : OUI' : 'Persos au hasard : NON';
    $('targetList').innerHTML = TARGETS.map(function (T) {
      return '<button data-t="' + T[0] + '" class="' + (T[0] === game.target ? 'sel' : '') + '"' + (canPick ? '' : ' disabled') + '>' + T[1] + '<small>' + T[0] + ' pts</small></button>';
    }).join('');
    $('bLeave').textContent = game.solo ? '← Retour' : 'Quitter la salle';
    var bs = $('bStart');
    if (canPick) {
      bs.style.display = 'block';
      var enough = game.solo || pl.length >= MIN_ONLINE;
      bs.disabled = !enough;
      bs.textContent = enough ? (game.zonesMode ? 'Lancer le combat' : '▶ Lancer la course') : 'En attente d\'un 2e joueur…';
    } else {
      bs.style.display = 'none';
      if (!$('lobbyMsg').textContent) $('lobbyMsg').textContent = 'L\'hôte choisit le parcours et lance la course.';
    }
  }
  function hostName() { var n = ''; Net.players.forEach(function (p) { if (p.isHost) n = p.name; }); return n; }
  $('bMix').onclick = function () { if (!(game.solo || Net.isHost)) return; game.zMix = !game.zMix; renderLobby(); };
  $('modeList').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || !(game.solo || Net.isHost)) return; game.rhythmMode = false; game.zonesMode = b.dataset.m === '2'; renderLobby(); });
  $('targetList').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    game.target = +b.getAttribute('data-t'); save('target', game.target);
    if (!game.solo) Net.send({ type: 'target', v: game.target });
    renderLobby();
  });
  $('levelList').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    game.levelIdx = +b.getAttribute('data-i');
    if (!game.solo) Net.send({ type: 'lvl', i: game.levelIdx });
    renderLobby();
  });
  // ---- invitations ----
  var ARTIFACT_URL = 'https://claude.ai/artifact/JNhyEN5wLhuikLLrLhwBuq';
  var transport = 'peer';
  if (Net.transport) Net.transport().then(function (t) { transport = t; renderLobby(); });
  function inviteText() {
    var code = Net.roomCode || '';
    if (transport === 'room') return ARTIFACT_URL + '#salle-' + code;
    if (/^https?:$/.test(location.protocol)) return location.origin + location.pathname + '#salle-' + code;
    return 'Viens jouer à Cube Ragdoll Race ! Ouvre le jeu, clique « Rejoindre » et tape le code ' + code;
  }
  function copy(txt, btn, label) {
    function ok() { btn.textContent = 'Copié !'; setTimeout(function () { btn.textContent = label; }, 1500); }
    function fallback() { var f = $('inviteTxt'); f.value = txt; f.focus(); f.select(); btn.textContent = 'Copie avec Ctrl+C'; setTimeout(function () { btn.textContent = label; }, 2500); }
    try { navigator.clipboard.writeText(txt).then(ok, fallback); } catch (e) { fallback(); }
  }
  $('bInvite').onclick = function () { copy(inviteText(), $('bInvite'), "Copier le lien d'invitation"); };
  $('bCopy').onclick = function () { copy(Net.roomCode || '', $('bCopy'), 'Copier juste le code'); };
  $('inviteTxt').addEventListener('focus', function () { this.select(); });
  // opened from an invitation link: #salle-CODE
  function readInvite() {
    var mm = /^#salle-([A-Za-z0-9]{4,6})$/.exec(location.hash || '');
    if (!mm || game.state !== 'title') return;
    $('joinBox').style.display = 'flex';
    $('code').value = mm[1].toUpperCase();
    $('titleErr').textContent = '';
    $('titleErr').style.color = '#1d1340';
    $('titleErr').textContent = 'Invitation pour la salle ' + mm[1].toUpperCase() + ' : choisis ton pseudo puis clique « Go ! »';
    $('bJoin').textContent = 'Go ! Rejoindre ' + mm[1].toUpperCase();
  }
  window.addEventListener('hashchange', readInvite);
  readInvite();
  $('bStart').onclick = function () { hostStartRace(game.levelIdx); };
  $('bLeave').onclick = function () { leaveAll(); };
  function leaveAll(msg) {
    if (window.Finale && Finale.active()) Finale.stop();
    if (window.Audio2) Audio2.play('menu');
    try { Net.leave(); } catch (e) { }
    endRaceWorld();
    game.state = 'title'; show('title');
    $('titleErr').textContent = msg || '';
  }

  // ---------------- networking events ----------------
  var lastCount = 0;
  Net.on('players', function () {
    if (window.Finale && Finale.active()) Finale.setPlayers(playerOrder());
    if (Net.players.size > lastCount && game.state !== 'title') sendLook();
    lastCount = Net.players.size;
    if (game.state === 'lobby') renderLobby();
    if (game.race) {
      // remove remotes of players who left
      Object.keys(game.race.remotes).forEach(function (id) {
        if (!Net.players.has(id)) { game.race.remotes[id].dispose(); delete game.race.remotes[id]; toast(esc(game.race.names[id] || 'Un joueur') + ' est parti'); }
      });
      if (game.solo === false && Net.isHost && game.race.running) {
        if (game.race.mode === 'ring') {
          var A = game.race.duel.a, B = game.race.duel.b;
          if (!Net.players.has(A) && !game.race.koDone) handleKo(A); else if (!Net.players.has(B) && !game.race.koDone) handleKo(B);
        } else hostCheckEnd();
      }
    }
    if (game.state === 'results') renderResultsButtons();
  });
  Net.on('disconnected', function (reason) {
    if (game.solo) return;
    leaveAll(reason || 'Connexion perdue avec l\'hôte');
  });
  setInterval(function () {
    if (game.state !== 'lobby' || game.solo || !Net.isHost || !Net.roomOnline) return;
    var off = !Net.roomOnline(), el = $('lobbyMsg');
    if (off) { el.textContent = 'Salle déconnectée du serveur, reconnexion… Garde cette page ouverte au premier plan.'; el.dataset.off = '1'; }
    else if (el.dataset.off) { el.textContent = 'Salle de nouveau en ligne, tes potes peuvent rejoindre.'; delete el.dataset.off; }
  }, 1000);
  Net.on('ping', function (ms) { $('ping').textContent = 'ping ' + Math.round(ms) + ' ms'; });
  Net.on('state', function (from, st) {
    var R = game.race; if (!R || from === Net.id) return;
    var rm = R.remotes[from];
    if (!rm && R.participants.indexOf(from) >= 0) rm = addRemote(from);
    if (rm) rm.pushState(st.t, st.p);
  });
  Net.on('msg', function (from, m) {
    if (!m || typeof m !== 'object') return;
    var R = game.race;
    switch (m.type) {
      case 'look': if (m.look) { game.looks[from] = Rig.normLook(m.look, 0xcccccc, from); game.lookRnd[from] = !!m.rnd; } break;
      case 'target': if (from !== Net.id && Net.players.get(from) && Net.players.get(from).isHost) { game.target = +m.v || 50; renderLobby(); } break;
      case 'finale':
        if (from === Net.id) break;
        if (m.totals) game.totals = m.totals;
        game.partieOver = m.w || game.partieOver;
        if (game.race && game.race.replay && window.Replay) { try { Replay.endRace(); } catch (e) { } game.race.replay = false; }
        startFinale(m.v);
        break;
      case 'ehit': if (R && from !== Net.id && R.lvl && R.lvl.hitEnemies) { try { R.lvl.hitEnemies(m.x, m.y, m.z, m.r, m.vx, m.vz, m.power); } catch (e) { } } break;
      case 'rvote': case 'rgo': if (window.Finale) Finale.onNet(from, m); break;
      case 'puz': if (from !== Net.id) applyPuz(m); break;
      case 'meteor': if (R && R.mode === 'race') spawnMeteor(from, m); break;
      case 'pill': if (R && R.mode === 'race') spawnPill(from, m); break;
      case 'elem': if (R && R.mode === 'race') { if (m.st === 'chg') elemCharge(from, m.k); else elemFire(from, m); } break;
      case 'mecha': if (R && R.mode === 'race') mechaNet(R, from, m); break;
      case 'train': if (R && R.lvl && R.lvl.netMsg) R.lvl.netMsg(R, m, LH); break;
      case 'god': if (R && R.mode === 'race') spawnGod(from, m); break;
      case 'newpartie': game.totals = {}; game.partieOver = null; break;
      case 'lvl': if (from !== Net.id) { game.levelIdx = m.i | 0; renderLobby(); } break;
      case 'start': startRace(m); break;
      case 'finish':
        if (R && R.finishTimes[from] == null) {
          R.finishTimes[from] = m.time; collapseStart();
          rev('finish', { id: from, rank: Object.keys(R.finishTimes).length, time: m.time });
          toast(esc(R.names[from] || '?') + ' a fini ! ' + fmt(m.time));
          if (Net.isHost) hostCheckEnd();
        }
        break;
      case 'engulf': if (R) { if (R.col) R.col.ids[from] = 1; R.engulfedIds = R.engulfedIds || {}; R.engulfedIds[from] = 1; toast(esc(R.names[from] || '?') + ' est englouti !'); if (Net.isHost) hostCheckEnd(); } break;
      case 'end': if (R) showResults(m.order, m.times, m.duel); break;
      case 'zstate': case 'zst': case 'zrole': case 'zswing': case 'zfx': case 'zatk': if (R && R.mode === 'zones' && window.Zones) Zones.onMsg(from, m); break;
      case 'hit':
        if (R && R.rig && R.mode === 'zones' && window.Zones) { Zones.recvHit(from, m); break; }
        if (R && R.rig) {
          if (R.mode === 'ring' && (!isFighter(Net.id) || !isFighter(from) || R.koDone || raceTime() < 0)) break;
          if (R.mode === 'ring') { receiveFightHit(from, m); break; }
          if (R.grabbedBy && !m.throw) clearGrabbed();
          var hv = m.v, hs = m.stun;
          if (R.rig.mods.shield && hv && !m.reflect) { Net.sendTo(from, { type: 'hit', v: { x: -hv.x * 1.2, y: Math.max(6, Math.abs(hv.y)), z: -hv.z * 1.2 }, stun: 1.3, reflect: 1 }); armorZap(R.rig); flashNote('RENVOYÉ !'); }
          if (R.rig.mods.muscle && hv) { hv = { x: hv.x * 0.35, y: hv.y * 0.35, z: hv.z * 0.35 }; hs = (hs || 0) * 0.3; }
          var ok = R.rig.applyHit(hv, hs);
          if (ok) rev('hit', { a: from, b: Net.id, kind: m.tase ? 'tase' : m.bat ? 'bat' : m.boom ? 'boom' : m.throw ? 'throw' : m.mega ? 'mega' : 'punch' });
          sfx(ok ? 'hit' : 'beep');
          if (ok) { R.shake = 0.35; flashNote(m.tase ? 'Bzzzzt ! Électrocuté' : m.bat ? 'Home run !' : m.boom ? 'Onde de choc !' : m.throw ? 'Valdingue !' : 'Bam !'); }
          if (R.mode === 'ring' && m.dmg) {
            R.hp[Net.id] = Math.max(0, R.hp[Net.id] - m.dmg);
            R.rig.hpFrac = R.hp[Net.id] / HP_MAX;
            Net.send({ type: 'hp', hp: R.hp[Net.id] });
            if (R.hp[Net.id] <= 0) sendKo();
          }
        }
        break;
      case 'grab':
        if (!R || !R.rig) break;
        if (m.on) {
          if (R.rig.mods.shield || (R.mode === 'ring' && !(isFighter(from) && isFighter(Net.id)))) { Net.sendTo(from, { type: 'grabfree' }); break; }
          R.grabbedBy = from; R.grabbedT = 0; R.escape = 0;
          R.rig.grabbedBy = function () { var r = R.remotes[from]; return r ? r.handsPosition() : null; };
          toast('Attrapé ! Martèle Espace pour te libérer'); sfx('knock');
        } else if (R.grabbedBy === from) clearGrabbed();
        break;
      case 'grabfree':
        if (R && R.grabId === from) { R.grabT = 0; releaseGrab(false); toast('Il s\'est libéré !'); }
        break;
      case 'hitlog': if (R) recordHit(from, m.to); break;
      case 'hp':
        if (R && R.mode === 'ring' && isFighter(from)) { if (m.rage != null) R.rage[from] = m.rage; R.hp[from] = m.hp; if (R.remotes[from]) R.remotes[from].hpFrac = m.hp / HP_MAX; }
        break;
      case 'ko': if (R && R.mode === 'ring' && isFighter(from)) handleKo(from); break;
      case 'wpick':
        if (R && R.wpicks && R.wpicks[m.i]) R.wpicks[m.i].availableAt = m.t + WPICK_RESPAWN;
        break;
      case 'rc':
        if (R && R.mode === 'race' && from !== Net.id) {
          var rc = R.rcs[from];
          if (!rc) { rc = R.rcs[from] = { m: buildRcMesh(), x: m.x, y: m.y, z: m.z, yaw: m.yaw }; R.ctx.scene.add(rc.m); rc.m.position.set(m.x, m.y, m.z); }
          rc.x = m.x; rc.y = m.y; rc.z = m.z; rc.yaw = m.yaw; rc.seen = performance.now();
        }
        break;
      case 'yank':
        if (R && R.rig && R.mode === 'race' && !R.rig.mods.shield) {
          if (R.grabbedBy) clearGrabbed();
          R.yank = { from: from, t: 0, dur: m.dur || 1, next: 0 };
          R.rig.knock(1.3); flashNote('Harponné !'); sfx('hook'); R.shake = 0.3;
        }
        break;
      case 'wtf': if (R && R.mode === 'race') startWtf(m.kind, m.at); break;
      case 'pick':
        if (R && R.pickups[m.i]) { R.pickups[m.i].availableAt = m.t + (R.lvl.pickRespawn || PICK_RESPAWN); }
        break;
      case 'swing': // someone threw a punch: if I did too, right at the same moment, face to face -> CLASH
        if (R && R.rig && R.mode === 'race' && !R.clash && !(R.launchHoldT > 0) && R.remotes[from] && performance.now() - (R.lastSwing || -1e9) < 260 && Net.id < from) {
          var c1 = R.rig.chestPosition(), c2 = R.remotes[from].chestPosition(), ddx = c2.x - c1.x, ddz = c2.z - c1.z, dd = Math.sqrt(ddx * ddx + ddz * ddz), ff = R.rig.forward();
          if (dd < 2.8 && Math.abs(c2.y - c1.y) < 1.4 && (ddx * ff.x + ddz * ff.z) / Math.max(dd, 0.01) > 0.2) { Net.sendTo(from, { type: 'clash' }); startClash(from, true); }
        }
        break;
      case 'clash': if (R && R.rig && !R.clash) startClash(from, false); break;
      case 'freeze': if (R && R.rig && !R.rig.mods.shield) { R.rig.freezeT = m.d || 0.5; flashNote('IMMOBILISÉ !'); spawnRing(R.rig.chestPosition(), 0x9ff4ff); sfx('hit'); } break;
      case 'clashN': if (R && R.clash && R.clash.with === from) R.clash.their = m.n; break;
      case 'clashEnd': if (R && R.clash) endClash(m.loser); break;
      case 'fx':
        if (R && R.remotes[from] && 'shield' in m) R.remotes[from].shield = !!m.shield;
        if (R && 'godready' in m) { R.godReady = R.godReady || {}; R.godReady[from] = m.godready ? 1e9 : 0; }
        if (R && R.remotes[from] && 'wpn' in m) holdMesh(R.remotes[from], m.wpn || null);
        if (R && m.zap) spawnZap({ x: m.zap[0], y: m.zap[1], z: m.zap[2] }, { x: m.zap[3], y: m.zap[4], z: m.zap[5] });
        if (R && m.blast) { if (R.rcs[from]) { R.ctx.scene.remove(R.rcs[from].m); delete R.rcs[from]; } explodeAt({ x: m.blast[0], y: m.blast[1], z: m.blast[2] }); }
        if (R && m.brk != null && R.lvl.breakIt) smashBreak(m.brk, { x: m.d ? m.d[0] : 0, z: m.d ? m.d[1] : 1 }, false);
        if (R && m.crater) { var cg = { x: m.crater[0], y: m.crater[1], z: m.crater[2] }; spawnRing(cg, 0x2bff88); sfx('boom'); for (var ci = 0; ci < 16; ci++) { var ca = Math.random() * 6.283; part({ x: cg.x, y: cg.y + 0.2, z: cg.z }, [0x8a6a4a, 0xc8a878][ci % 2], 0.35, 0.9, { x: Math.sin(ca) * 5, y: 5, z: Math.cos(ca) * 5 }); } }
        if (R && (m.rope || m.ropeTo) && R.remotes[from]) {
          var rfrom = R.remotes[from], rpt = m.rope ? { x: m.rope[0], y: m.rope[1], z: m.rope[2] } : null, rto = m.ropeTo;
          addRope(function () { return rfrom.handsPosition(); }, function () {
            if (rpt) return rpt;
            if (rto === Net.id) return R.rig.chestPosition();
            return R.remotes[rto] ? R.remotes[rto].chestPosition() : null;
          }, m.dur || 1);
          if (!m.ropeTo || m.ropeTo !== Net.id) sfx('hook');
        }
        if (R && m.boom && R.remotes[from]) spawnDome(R.remotes[from].chestPosition());
        if (R && m.wings && R.remotes[from]) R.auras[from] = { k: 'wings', until: raceTime() + m.wings };
        if (R && m.pow && R.remotes[from]) {
          if (m.pow === 'onde') R.auras[from] = { k: 'charge', until: raceTime() + 0.5 };
          else if (m.pow === 'impact' || m.pow === 'launch' || m.pow === 'clash') R.auras[from] = { k: m.pow, until: raceTime() + (m.dur || 1.8) };
          else if (POWERS[m.pow]) R.auras[from] = { k: m.pow, until: raceTime() + POWERS[m.pow].dur };
        }
        if (R && m.pow && R.remotes[from]) spawnPop(R.remotes[from].headPosition(), POWERS[m.pow] ? 0xffd23f : 0xffffff);
        break;
      case 'lobby': if (game.state === 'results' || game.state === 'race' || game.state === 'finale') toLobby(); break;
    }
  });

  // ---------------- race lifecycle ----------------
  function hostStartRace(levelIdx) {
    if (!game.test && !game.zonesMode) levelIdx = game.levelIdx = lvFix(levelIdx | 0, !!game.rhythmMode);
    if (!(game.solo || Net.isHost)) return;
    var pl = playerOrder();
    if (!game.solo && pl.length < MIN_ONLINE) { $('lobbyMsg').textContent = 'Il faut au moins 2 joueurs (ou joue en solo).'; return; }
    if (game.partieOver || game.partieSeed == null) game.partieSeed = (Math.random() * 1e9) | 0; // new partie: new random skins
    var msg = {
      type: 'start', partieSeed: game.partieSeed, lookRnd: game.lookRnd, level: levelIdx, seed: (Math.random() * 1e9) | 0,
      startAt: Net.now() + 4200,
      roster: pl.map(function (p) { return p.id; }), looks: game.looks, rhythm: !!game.rhythmMode, puzzle: choosePuzzle(pl.length), target: game.target, fresh: !!game.partieOver
    };
    if (game.zonesMode && !game.test) { msg.mode = 'zones'; msg.rhythm = false; msg.puzzle = null; msg.zorder = [0, 1, 2, 3, 4].sort(function () { return Math.random() - 0.5; }); msg.zmix = !!game.zMix; }
    if (game.test) { msg.sandbox = true; msg.puzzle = null; msg.rhythm = false; }
    if (!msg.mode && !game.test) msg.startAt += 4200; // room for the course intro (flyover / sérum)
    if (game.partieOver) { game.totals = {}; game.partieOver = null; }
    Net.send(msg);
    startRace(msg);
  }

  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function makeWorld(seed) {
    var scene = new THREE.Scene();
    var world = new CANNON.World();
    world.gravity.set(0, -20, 0);
    world.broadphase = new CANNON.SAPBroadphase(world);
    world.solver.iterations = 10;
    world.defaultContactMaterial.friction = 0.3;
    world.defaultContactMaterial.restitution = 0.05;
    var materials = { ground: new CANNON.Material('ground'), ice: new CANNON.Material('ice'), bouncy: new CANNON.Material('bouncy'), player: new CANNON.Material('player') };
    function cm(a, b, f, r) { world.addContactMaterial(new CANNON.ContactMaterial(a, b, { friction: f, restitution: r })); }
    cm(materials.player, materials.ground, 0.35, 0.02);
    cm(materials.player, materials.ice, 0.02, 0.02);
    cm(materials.player, materials.bouncy, 0.3, 0.9);
    cm(materials.player, materials.player, 0.2, 0.35);
    var dynamic = [];
    var boxGeoCache = {};
    function addBox(o) {
      var s = o.size, p = o.pos;
      var body = new CANNON.Body({ mass: o.mass || 0, material: o.material || materials.ground });
      body.addShape(new CANNON.Box(new CANNON.Vec3(s[0] / 2, s[1] / 2, s[2] / 2)));
      body.position.set(p[0], p[1], p[2]);
      if (o.rot) body.quaternion.setFromEuler(o.rot[0], o.rot[1], o.rot[2], 'XYZ');
      if (o.kinematic) { body.type = CANNON.Body.KINEMATIC; body.mass = 0; body.updateMassProperties(); }
      body.collisionFilterGroup = 1; body.collisionFilterMask = -1;
      world.addBody(body);
      var mesh = null;
      if (o.visible !== false) {
        var key = s.join(',');
        var geo = boxGeoCache[key] || (boxGeoCache[key] = new THREE.BoxGeometry(s[0], s[1], s[2]));
        mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: o.color == null ? 0xcccccc : o.color }));
        mesh.castShadow = o.castShadow !== false; mesh.receiveShadow = o.receiveShadow !== false;
        mesh.position.copy(body.position); mesh.quaternion.copy(body.quaternion);
        scene.add(mesh);
      }
      var rec = { body: body, mesh: mesh };
      if (mesh && (o.mass || o.kinematic)) dynamic.push(rec);
      return rec;
    }
    return { scene: scene, world: world, materials: materials, dynamic: dynamic, addBox: addBox, rng: mulberry32(seed) };
  }

  function addRemote(id) {
    var R = game.race, p = Net.players.get(id);
    if (!p || R.remotes[id]) return R.remotes[id];
    R.names[id] = p.name;
    var rm = Rig.createRemote(R.ctx, { id: id, color: p.color, name: p.name, look: resolveLook(id, Math.max(0, R.roster.indexOf(id))) });
    R.remotes[id] = rm;
    return rm;
  }

  (function () { var b = $('bSongs'), c = $('bSongsClr'), f = $('songFiles'); if (!b || !window.MySongs) return;
    function lab() { var n = MySongs.count(); b.textContent = n ? 'Mes musiques (' + n + ')' : 'Mes musiques'; c.style.display = n ? '' : 'none'; }
    MySongs.reload(lab); b.onclick = function () { f.click(); }; f.onchange = function () { if (f.files.length) MySongs.add(f.files, function () { lab(); toast(MySongs.count() + ' musique(s) : elles jouent pendant tes courses, sur ton ordi seulement'); }); f.value = ''; };
    c.onclick = function () { MySongs.clear(lab); }; })();
  function startRace(m) {
    if (document.getElementById('wtfFx')) wtfFx(null); if (game.timeScale !== 1 && !game.spec) game.timeScale = 1;
    if (game.race && game.race.startAt === m.startAt) return;
    var inRoster = m.roster.indexOf(Net.id) >= 0;
    if (m.target) game.target = m.target;
    if (m.partieSeed != null) game.partieSeed = m.partieSeed;
    if (m.lookRnd) Object.keys(m.lookRnd).forEach(function (id) { if (id !== Net.id) game.lookRnd[id] = !!m.lookRnd[id]; });
    if (m.fresh) { game.totals = {}; game.partieOver = null; }
    if (window.Finale && Finale.active()) Finale.stop();
    if (window.Replay && m.mode !== 'ring' && m.mode !== 'zones' && (m.fresh || !game.replayOn)) { Replay.begin(String(m.seed)); game.replayOn = true; }
    if (m.looks) Object.keys(m.looks).forEach(function (id) { if (id !== Net.id) game.looks[id] = Rig.normLook(m.looks[id], 0xcccccc, id); });
    if (!inRoster) { if (game.state === 'lobby') $('lobbyMsg').textContent = 'Course en cours… tu joueras la prochaine !'; return; }
    endRaceWorld(); disposeMR();
    var ring = m.mode === 'ring', zones = m.mode === 'zones', sand = !!m.sandbox && !!window.Sandbox;
    var L = sand ? { id: 'sandbox', name: 'Bac à sable', size: 'grande' } : ring ? { id: 'ring', name: (window.Arenas.ring.name || 'Le Ring') } : zones ? { id: 'ring', name: 'Duo Choc', size: 'petite' } : (window.Levels[m.level] || window.Levels[0]);
    if (!ring && !zones && !sand) game.levelIdx = m.level;
    var ctx = makeWorld(m.seed);
    ctx.THREE = THREE; ctx.CANNON = CANNON;
    var lvl = sand ? window.Sandbox.build(ctx) : ring ? window.Arenas.ring.build(ctx) : zones ? window.Zones.build(ctx) : L.build(ctx, { rhythm: !!m.rhythm });
    // cannon 0.6.2 defaults collisionFilterMask to 1: make every level body hit everything
    ctx.world.bodies.forEach(function (b) { b.collisionFilterGroup = 1; b.collisionFilterMask = -1; });
    if (!ctx.scene.background) ctx.scene.background = new THREE.Color(0x87d8ff);
    var hasLight = false; ctx.scene.traverse(function (o) { if (o.isLight) hasLight = true; });
    if (!hasLight) { ctx.scene.add(new THREE.HemisphereLight(0xffffff, 0x667788, 0.8)); var d = new THREE.DirectionalLight(0xffffff, 0.8); d.position.set(10, 30, -10); ctx.scene.add(d); }
    var sun = lvl.sun || null;
    if (!sun) ctx.scene.traverse(function (o) { if (o.isDirectionalLight && !sun) sun = o; });
    if (sun) {
      sun.castShadow = QUAL > 0; var smz = QUAL >= 2 ? 2048 : 1024; sun.shadow.mapSize.set(smz, smz);
      var sc = sun.shadow.camera; sc.left = -28; sc.right = 28; sc.top = 28; sc.bottom = -28; sc.near = 1; sc.far = 160; sc.updateProjectionMatrix();
      sun.shadow.bias = -0.0005;
      if (!sun.target.parent) ctx.scene.add(sun.target);
      sun.userData.offset = sun.position.clone().sub(sun.target.position).normalize().multiplyScalar(60);
    }

    // meshes that can block the camera (collected before players are added)
    var camBlockers = [];
    ctx.scene.traverse(function (o) {
      if (!o.isMesh || !o.visible || (o.userData && o.userData.noCamBlock)) return;
      var mt = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!mt || mt.side === THREE.BackSide || mt.transparent || o.geometry.type.indexOf('Sphere') >= 0 && o.scale.x > 50) return;
      camBlockers.push(o);
    });
    var slot = Math.max(0, m.roster.indexOf(Net.id));
    var n = m.roster.length;
    var spawnX = function (s) { return n <= 1 ? 0 : -3 + 6 * s / (n - 1); };
    var sp = lvl.spawn || { x: 0, y: 0, z: 0 };
    var myYaw = sp.yaw || 0;
    var mySpawn = { x: sp.x + spawnX(slot) * Math.cos(myYaw), y: sp.y, z: sp.z - spawnX(slot) * Math.sin(myYaw) };
    if (ring) {
      var specIdx = m.roster.filter(function (id) { return id !== m.a && id !== m.b; }).indexOf(Net.id);
      var spot = Net.id === m.a ? lvl.fighters[0] : Net.id === m.b ? lvl.fighters[1] : lvl.spectators[Math.max(0, specIdx) % lvl.spectators.length];
      mySpawn = { x: spot.x, y: spot.y, z: spot.z }; myYaw = spot.yaw || 0;
    }
    var rig = Rig.createLocal(ctx, { color: me.color, name: me.name, seedKey: Net.id + me.name, spawn: mySpawn, yaw: myYaw, look: resolveLook(Net.id, slot) });
    rig.onHit = hitFeel;

    rig.ladders = lvl.ladders || [];
    if (window.Audio2 && Audio2.setBass) Audio2.setBass(0);
    var R = game.race = {
      rhythm: !!m.rhythm && !ring && !zones,
      camBlockers: camBlockers, L: L, lvl: lvl, ctx: ctx, rig: rig, sun: sun, startAt: m.startAt, roster: m.roster,
      participants: m.roster.slice(), remotes: {}, names: {}, finishTimes: {}, running: true,
      cpIdx: -1, respawn: mySpawn, slotX: spawnX(slot) , finished: false, myTime: null,
      acc: 0, lastFrame: performance.now(), sendAcc: 0, shake: 0, countdownShown: null,
      power: null, active: {}, megaHits: 0, pickups: [], fx: [], coop: [], coopState: {}, coopPrev: {}, myOn: {}, leverHeld: {}, betrays: {}, wtf: null, nextWtf: 28 + Math.random() * 12, chickens: [], weapon: null, wcd: 0, wpicks: [], rcs: {}, ropes: [], rc: null, hook: null, yank: null, batT: 0, firstFinishAt: null, ended: false,
      punchHit: {}, lastShield: false, hits: {}, rivalToasted: {},
      mode: ring ? 'ring' : zones ? 'zones' : 'race', duel: ring ? { a: m.a, b: m.b } : null, hp: {}, rage: {}, fs: { atk: null, cd: 0, combo: 0, comboT: 0, rage: 0, stunT: 0, blocking: false }, race: m.race || null,
      grabId: null, grabT: 0, grabbedBy: null, koDone: false, koSent: false, spawnYaw: myYaw, puz: null, respawnYaw: myYaw, bpm: levelBpm(L), beatCombo: 0, beatBoostT: 0, lastBeatHit: -9, wingsT: 0, rings: [], dropPerfect: false, dropHits: 0, auras: {}, meteors: [], parts: [], trails: {}, ondeT: 0, ondeY: 0, beatPenT: 0, beatMiss: 0, dirtyBeat: -9, zoneWas: '', boostCd: 0, speedFlash: 0
    };
    if (m.puzzle && !ring && !(R.lvl && R.lvl.noPuzzle)) { try { buildPuzzle(R, m.puzzle); } catch (e) { console.error(e); R.puz = null; } }
    if (ring) {
      R.hp[m.a] = HP_MAX; R.hp[m.b] = HP_MAX;
      if (isFighter(Net.id)) { rig.fightMood = true; rig.hpFrac = 1; }
    }
    Net.players.forEach(function (p) { R.names[p.id] = p.name; });
    m.roster.forEach(function (id) {
      if (id === Net.id) return;
      var rm = addRemote(id);
      if (ring && rm && (id === m.a || id === m.b)) { rm.hpFrac = 1; rm.mood = 'fight'; }
    });

    // checkpoint markers (flags) + pickups
    var cpTex = makeCpTexture(), cpGeo = new THREE.PlaneGeometry(2.4, 1.3, 10, 1);
    (lvl.checkpoints || []).forEach(function (c) {
      if (lvl.hideCp) return;
      var pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.6, 0.16), new THREE.MeshLambertMaterial({ color: 0xffffff }));
      var cy = Math.cos(c.yaw || 0), sy = Math.sin(c.yaw || 0);
      [-1, 1].forEach(function (s) {
        var px = c.x + s * (c.w / 2) * cy, pz = c.z - s * (c.w / 2) * sy, base = c.y - c.h / 2;
        var pp = pole.clone(); pp.position.set(px, base + 2.3, pz); ctx.scene.add(pp);
        var top = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0x553300 })); top.position.set(px, base + 4.65, pz); ctx.scene.add(top);
        var fl = new THREE.Mesh(cpGeo.clone(), new THREE.MeshLambertMaterial({ map: cpTex, color: 0xffffff, side: THREE.DoubleSide, emissive: 0x222222 }));
        var g = new THREE.Group(); g.position.set(px, base + 3.85, pz); g.rotation.y = (c.yaw || 0); fl.position.x = -s * 1.25; if (s > 0) fl.scale.x = 1; g.add(fl); ctx.scene.add(g);
        fl.userData.wave = s; c._flags = (c._flags || []).concat([fl]);
      });
    });
    // power cell: brushed-metal cradle, glass dome, a glowing crystal core and an energy ring (no more "?" cubes)
    var PC = { metal: new THREE.MeshStandardMaterial({ color: 0xd0d6dc, metalness: 0.3, roughness: 0.35 }), dark: new THREE.MeshStandardMaterial({ color: 0x4a525c, metalness: 0.2, roughness: 0.5 }),
      glass: new THREE.MeshStandardMaterial({ color: 0xcfefff, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false }) };
    var PCOL = [0xffb020, 0x3fd0ff, 0xff3a6a, 0x7dff6a];
    function powerCell(i) {
      var g = new THREE.Group(), c = PCOL[i % PCOL.length];
      var base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.12, 20), PC.metal); base.position.y = -0.34; g.add(base);
      var dome = new THREE.Mesh(new THREE.SphereGeometry(0.29, 18, 14), PC.glass); g.add(dome);
      var core = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), new THREE.MeshBasicMaterial({ color: c, roughness: 0.2 })); core.scale.y = 1.5; g.add(core);
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.018, 6, 32), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })); ring.rotation.x = Math.PI / 2; g.add(ring);
      g.children.forEach(function (m) { m.castShadow = false; });
      g.userData.core = core; g.userData.ring = ring; return g;
    }
    var qTex = makeQTexture();
    (lvl.powerups || []).forEach(function (p, i) {
      var mesh = powerCell(i);
      mesh.position.set(p.x, p.y, p.z);
      ctx.scene.add(mesh);
      R.pickups.push({ x: p.x, y: p.y, z: p.z, mesh: mesh, availableAt: -999, i: i });
    });
    // co-op removed entirely (v6): no devices, no betrayal
    // weapons removed: power-ups only

    camYaw = myYaw + Math.PI; camPitch = ring && !isFighter(Net.id) ? 0.38 : 0.32;
    R.seed = m.seed;
    if (window.Audio2) Audio2.play(ring ? 'ring' : L.id, { goIn: (m.startAt - Net.now()) / 1000, skip: L.size === 'petite' ? 8 : 0 });
    if (window.MySongs && !ring) { MySongs.stop(); MySongs.start(L.id); }
    if (window.Replay && !ring && !zones) {
      try {
        Replay.startRace({ levelIdx: m.level, seed: m.seed, startAt: m.startAt, mode: 'race', players: m.roster.map(function (id) { var p = Net.players.get(id) || {}; return { id: id, name: p.name, color: p.color, look: resolveLook(id, m.roster.indexOf(id)) }; }) });
        R.replay = true;
      } catch (e) { console.error(e); }
    }
    game.state = 'race';
    show('hud');
    $('center').textContent = ''; $('toast').textContent = '';
    updatePowerHud();
    $('helpbar').textContent = ring ? (isFighter(Net.id) ? 'Clic/F direct (x3 = combo) · Clic droit/G uppercut · E super quand la jauge est pleine · recule pour te protéger · Espace sauter' : 'Tu regardes le règlement de comptes · souris pour tourner autour du ring')
      : 'Clic pour la souris · Espace sauter · Clic/F frapper · Clic droit/G attraper · E power-up · R checkpoint';
    // duel banner
    $('duel').classList.toggle('on', ring); $('hud').classList.toggle('duelmode', ring);
    if (ring) {
      $('duelA').textContent = R.names[m.a] || '?'; $('duelB').textContent = R.names[m.b] || '?';
      var pa = Net.players.get(m.a), pb = Net.players.get(m.b);
      $('duelA').style.color = hex(pa ? pa.color : 0xffffff); $('duelB').style.color = hex(pb ? pb.color : 0xffffff);
      $('duelSub').textContent = isFighter(Net.id) ? 'Il t\'a cherché, règle-lui son compte !' : 'Tout le monde regarde…';
      updateDuelHud();
    }
    if (!ring && !zones && !game.test && window.Intro && !lvl.ownIntro && m.startAt - Net.now() > 6000) Intro.start(R, m.rhythm ? 'serum' : 'drop', ZH);
    if (zones) { Zones.begin(R, m, ZH); $('helpbar').textContent = 'Reste dans les cercles · Clic/F attaquer · R super · E échanger avec ton pote · Espace sauter'; }
    // controls reminder during everyone's first race
    if (!ring && !zones && !game.spec && !game.tutoShown) { game.tutoShown = true; R.tutoUntil = performance.now() + 8000; $('tuto').classList.add('on'); }
    else $('tuto').classList.remove('on');
  }
  function isFighter(id) { var R = game.race; return !!(R && R.duel && (R.duel.a === id || R.duel.b === id)); }
  function opponentOf(id) { var R = game.race; return R.duel.a === id ? R.duel.b : R.duel.a; }
  function updateDuelHud() {
    var R = game.race; if (!R || R.mode !== 'ring') return;
    $('hpA').style.width = (100 * R.hp[R.duel.a] / HP_MAX) + '%';
    $('hpB').style.width = (100 * R.hp[R.duel.b] / HP_MAX) + '%';
    var ra = R.duel.a === Net.id ? R.fs.rage : (R.rage[R.duel.a] || 0), rb = R.duel.b === Net.id ? R.fs.rage : (R.rage[R.duel.b] || 0);
    $('rgA').style.width = ra + '%'; $('rgB').style.width = rb + '%';
    $('rgA').classList.toggle('full', ra >= 100); $('rgB').classList.toggle('full', rb >= 100);
  }

  function makeCpTexture() {
    var cv = document.createElement('canvas'); cv.width = 512; cv.height = 280; var g = cv.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 512, 280); gr.addColorStop(0, '#2a1a6a'); gr.addColorStop(1, '#0a3a6a'); g.fillStyle = gr; g.fillRect(0, 0, 512, 280);
    for (var i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#111111'; g.fillRect(i * 64, 0, 64, 18); g.fillStyle = i % 2 ? '#111111' : '#ffffff'; g.fillRect(i * 64, 262, 64, 18); }
    var cols = ['#ff3a5a', '#ff9a1a', '#ffe23a', '#5aff6a', '#3ae0ff', '#7a6aff', '#ff4ad8'], n = 0;
    function word(txt, y, size) { g.font = '900 ' + size + 'px Impact, Arial Black, sans-serif'; var w = g.measureText(txt).width, x = 256 - w / 2;
      for (var k = 0; k < txt.length; k++) { var ch = txt[k], cw = g.measureText(ch).width; g.lineWidth = 10; g.strokeStyle = '#000'; g.strokeText(ch, x, y); g.fillStyle = cols[n++ % cols.length]; g.fillText(ch, x, y); x += cw; } }
    g.textBaseline = 'middle'; word('COOL ASS', 92, 92); word('CHECKPOINT', 196, 82);
    var t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
  }
  function makeQTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var g = c.getContext('2d');
    g.fillStyle = '#ff6a13'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(0,0,0,.12)'; for (var i = -64; i < 64; i += 16) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 8, 64); g.lineTo(i + 72, 0); g.lineTo(i + 64, 0); g.fill(); }
    g.strokeStyle = '#15171a'; g.lineWidth = 6; g.strokeRect(3, 3, 58, 58);
    g.fillStyle = '#fff'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 32, 35);
    return new THREE.CanvasTexture(c);
  }

  function endRaceWorld() {
    var R = game.race; if (!R) return;
    if (window.Zones) Zones.dispose();
    if (window.Intro) Intro.stop();
    camera.fov = 65; camera.updateProjectionMatrix(); $('speedfx').style.opacity = 0; if (window.Audio2 && Audio2.setBass) Audio2.setBass(0);
    $('puzHud').style.display = 'none';
    try { if (window.Destruct) Destruct.reset(); } catch (e) { }
    try { if (R.lvl && R.lvl.dispose) R.lvl.dispose(); } catch (e) { }
    try { R.rig.dispose(); } catch (e) { }
    if (window.Bots) Bots.dispose();
    Object.keys(R.remotes).forEach(function (id) { try { R.remotes[id].dispose(); } catch (e) { } });
    R.ctx.scene.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (mm) { if (mm.map) mm.map.dispose(); mm.dispose(); }); }
    });
    game.race = null;
  }


  // ---------------- start puzzles (random): the whole crew solves it to open the gate ----------------
  var PADS = [{ n: 'Rouge', s: '●', c: 0xd8432f }, { n: 'Bleu', s: '▲', c: 0x2f6fd8 }, { n: 'Jaune', s: '■', c: 0xe0b52a }, { n: 'Vert', s: '', c: 0x3a9d55 }];
  function choosePuzzle(nPlayers) {
    if (game.spec) return null; // watching bots: no QTE
    if (window.__forcePuzzle !== undefined) return window.__forcePuzzle;
    return null; // start puzzles removed: the start is the sky-drop intro now
    var kind = 'qte';
    var seq = [], len = 6 + (nPlayers > 2 ? 1 : 0);
    for (var i = 0; i < len; i++) seq.push((Math.random() * 4) | 0);
    var perm = [0, 1, 2, 3].sort(function () { return Math.random() - 0.5; });
    return { kind: kind, seq: seq, perm: perm };
  }
  function buildPuzzle(R, P) {
    var ctx = R.ctx, lvl = R.lvl, sp = lvl.spawn || { x: 0, y: 0, z: 0 };
    var pa = lvl.puzzleArea || { x: sp.x, y: sp.y, z: sp.z + 3, w: 14, d: 4 };
    var g = lvl.startGate || { x: sp.x, y: sp.y, z: sp.z + 6.5, w: 40, h: 5 };
    var gh = Math.max(4.5, g.h || 5);
    // gate: a tall steel shutter with a scoreboard
    var gate = new CANNON.Body({ mass: 0 });
    gate.addShape(new CANNON.Box(new CANNON.Vec3(g.w / 2, gh / 2, 0.25)));
    gate.position.set(g.x, g.y + gh / 2, g.z); gate.collisionFilterGroup = 1; gate.collisionFilterMask = -1;
    ctx.world.addBody(gate);
    var gm = new THREE.Group();
    var shutter = new THREE.Mesh(new THREE.BoxGeometry(g.w, gh, 0.4), new THREE.MeshLambertMaterial({ color: 0x5d646b }));
    gm.add(shutter);
    var hz = document.createElement('canvas'); hz.width = 64; hz.height = 16; var hc = hz.getContext('2d');
    hc.fillStyle = '#f2c230'; hc.fillRect(0, 0, 64, 16); hc.fillStyle = '#16191d';
    for (var hs = -16; hs < 64; hs += 16) { hc.beginPath(); hc.moveTo(hs, 16); hc.lineTo(hs + 8, 16); hc.lineTo(hs + 16, 0); hc.lineTo(hs + 8, 0); hc.fill(); }
    var htex = new THREE.CanvasTexture(hz); htex.wrapS = THREE.RepeatWrapping; htex.repeat.set(g.w / 1.2, 1);
    [gh / 2 - 0.2, -gh / 2 + 0.2].forEach(function (yy) { var hb = new THREE.Mesh(new THREE.BoxGeometry(g.w, 0.4, 0.5), new THREE.MeshLambertMaterial({ map: htex })); hb.position.y = yy; gm.add(hb); });
    for (var k = 0; k < gh / 0.5; k++) { var sl = new THREE.Mesh(new THREE.BoxGeometry(g.w, 0.06, 0.45), new THREE.MeshLambertMaterial({ color: 0x3f454b })); sl.position.y = -gh / 2 + 0.25 + k * 0.5; gm.add(sl); }
    var cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
    var tex = new THREE.CanvasTexture(cv);
    var board = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.6), new THREE.MeshBasicMaterial({ map: tex }));
    board.rotation.y = Math.PI; board.position.set(pa.x - g.x, -gh / 2 + 1.75, -0.26); gm.add(board);
    gm.position.copy(gate.position); ctx.scene.add(gm);
    gm.traverse(function (o) { o.userData.noCamBlock = true; });
    // pads
    var pads = P.kind === 'qte' ? [] : PADS.map(function (pd, i) {
      var x = pa.x + (i - 1.5) * Math.min(3.4, (pa.w - 2) / 4), z = pa.z;
      var c2 = document.createElement('canvas'); c2.width = c2.height = 128;
      var cx = c2.getContext('2d'); cx.fillStyle = '#' + ('00000' + pd.c.toString(16)).slice(-6); cx.fillRect(0, 0, 128, 128);
      cx.fillStyle = 'rgba(255,255,255,.9)'; cx.font = 'bold 84px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(pd.s, 64, 70);
      var mat = new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(c2), emissive: pd.c, emissiveIntensity: 0 });
      var m = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 2.2), mat);
      m.position.set(x, pa.y + 0.04, z); m.rotation.y = Math.PI; m.receiveShadow = true; m.userData.noCamBlock = true; ctx.scene.add(m);
      return { x: x, y: pa.y, z: z, mesh: m, mat: mat };
    });
    var me = R.roster.indexOf(Net.id);
    var pz = { kind: P.kind, seq: P.seq, perm: P.perm, step: 0, solved: false, fail: 0, hold: 0, occ: [false, false, false, false], gate: gate, gm: gm, gy: 0, pads: pads, cv: cv, tex: tex, show: 0, myPad: P.kind === 'code' ? P.perm[me % 4] : -1, dirty: true, q: 0, qT: 0, qDone: false, done: {} };
    R.puz = pz;
    return pz;
  }
  function drawBoard(pz, t) {
    var c = pz.cv.getContext('2d');
    c.fillStyle = '#16191d'; c.fillRect(0, 0, 512, 256);
    c.strokeStyle = '#ff6a13'; c.lineWidth = 8; c.strokeRect(4, 4, 504, 248);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 30px sans-serif';
    if (pz.solved) { c.fillStyle = '#5fe08a'; c.font = 'bold 64px sans-serif'; c.fillText('OUVERT !', 256, 150); pz.tex.needsUpdate = true; return; }
    if (pz.kind === 'qte') {
      c.font = 'bold 46px sans-serif'; c.fillText('QTE !', 256, 70);
      c.font = '24px sans-serif'; c.fillStyle = '#c9c3b8'; c.fillText('Tapez les flèches à temps', 256, 112); c.fillText('La grille s\'ouvre quand TOUT LE MONDE a réussi', 256, 144);
      var nd = Object.keys(pz.done).length, nt = Math.max(1, pz.need || 1);
      c.fillStyle = '#5fe08a'; c.fillRect(56, 180, 400 * Math.min(1, nd / nt), 30); c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(56, 180, 400, 30);
      c.fillStyle = '#fff'; c.font = 'bold 22px sans-serif'; c.fillText(nd + ' / ' + nt, 256, 203);
    } else if (pz.kind === 'simon') {
      c.fillText(pz.fail > 0 ? 'RATÉ ! On recommence' : 'Marchez sur les cases dans l\'ordre', 256, 46);
      var n = pz.seq.length, w = 80, x0 = 256 - (n * w) / 2 + w / 2;
      var cyc = (t % (n * 0.8 + 1.2)) / 0.8; // flashes the sequence, then a pause
      for (var i = 0; i < n; i++) {
        var pd = PADS[pz.seq[i]], lit = i < pz.step || Math.floor(cyc) === i;
        c.fillStyle = lit ? '#' + ('00000' + pd.c.toString(16)).slice(-6) : '#3a3f45';
        c.fillRect(x0 + i * w - 32, 92, 64, 64);
        c.fillStyle = '#fff'; c.font = 'bold 40px sans-serif'; c.fillText(lit ? pd.s : '?', x0 + i * w, 138);
        if (i < pz.step) { c.fillStyle = '#5fe08a'; c.fillRect(x0 + i * w - 32, 164, 64, 8); }
      }
      c.fillStyle = '#c9c3b8'; c.font = '22px sans-serif'; c.fillText('n\'importe qui peut marcher dessus', 256, 222);
    } else {
      c.fillText('Chacun a SA case secrète', 256, 52);
      c.font = '24px sans-serif'; c.fillStyle = '#c9c3b8';
      c.fillText('Regarde en haut de ton écran, dis-la aux autres', 256, 96);
      c.fillText('Tout le monde dessus en même temps', 256, 130);
      c.fillStyle = '#5fe08a'; c.fillRect(56, 168, 400 * Math.min(1, pz.hold / 1.5), 26);
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(56, 168, 400, 26);
    }
    pz.tex.needsUpdate = true;
  }
  function padOf(pz, p) {
    for (var i = 0; i < pz.pads.length; i++) { var d = pz.pads[i]; if (Math.abs(p.x - d.x) < 1.15 && Math.abs(p.z - d.z) < 1.15 && p.y > d.y - 0.5 && p.y < d.y + 2.2) return i; }
    return -1;
  }
  function updatePuzzle(dt, t) {
    var R = game.race, pz = R && R.puz; if (!pz) return;
    // gate animation
    if (pz.solved && pz.gy < 7) { pz.gy += dt * 3; pz.gm.position.y = pz.gate.position.y - pz.gy; if (pz.gy >= 7) pz.gm.visible = false; }
    if (pz.solved) { if (pz.show > 0) { pz.show -= dt; if (pz.show <= 0) $('puzHud').style.display = 'none'; } return; }
    if (pz.kind === 'qte') { updateQte(R, pz, dt, t); return; }
    var hud = $('puzHud'); hud.style.display = 'block';
    hud.innerHTML = pz.kind === 'code' ? 'ÉNIGME — ta case secrète : <b style="color:' + hex(PADS[pz.myPad].c) + '">' + PADS[pz.myPad].s + ' ' + PADS[pz.myPad].n + '</b>' : 'ÉNIGME — reproduisez la séquence du panneau pour ouvrir la grille';
    pz.fail -= dt;
    pz.boardT = (pz.boardT || 0) - dt;
    if (pz.boardT <= 0) { pz.boardT = 0.1; drawBoard(pz, t); }
    // who stands where
    var occ = [0, 0, 0, 0], who = {};
    var mine = padOf(pz, R.rig.position()); if (mine >= 0) { occ[mine]++; who[Net.id] = mine; }
    Object.keys(R.remotes).forEach(function (id) { var rm = R.remotes[id]; if (!rm.hasPose || rm.hasPose()) { var k = padOf(pz, rm.position()); if (k >= 0) { occ[k]++; who[id] = k; } } });
    pz.pads.forEach(function (d, i) { d.mat.emissiveIntensity = occ[i] ? 0.55 : 0; d.mesh.position.y = d.y + (occ[i] ? 0.0 : 0.04); });
    if (!(game.solo || Net.isHost)) return; // host decides
    if (raceTime() > 100) { solvePuzzle(true); return; } // safety: nobody gets stuck forever
    if (pz.kind === 'simon') {
      for (var i = 0; i < 4; i++) {
        if (occ[i] && !pz.occ[i]) { // someone just stepped on pad i
          if (i === pz.seq[pz.step]) { pz.step++; Net.send({ type: 'puz', step: pz.step }); applyPuz({ step: pz.step }); if (pz.step >= pz.seq.length) solvePuzzle(); }
          else if (pz.step > 0 || i !== pz.seq[0]) { Net.send({ type: 'puz', step: 0, fail: 1 }); applyPuz({ step: 0, fail: 1 }); }
        }
      }
    } else {
      var racers = R.roster.filter(function (id) { return id === Net.id || Net.players.has(id); });
      var ok = racers.every(function (id) { return who[id] === pz.perm[R.roster.indexOf(id) % 4]; });
      if (ok) { if (pz.okSince == null) pz.okSince = raceTime(); pz.hold = raceTime() - pz.okSince; } else { pz.okSince = null; pz.hold = 0; }
      if (ok && ((pz.lastSent || 0) + 0.25 < t)) { pz.lastSent = t; Net.send({ type: 'puz', hold: pz.hold }); }
      if (pz.hold >= 1.5) solvePuzzle();
    }
    pz.occ = occ.map(function (n) { return n > 0; });
  }
  // ---- QTE: everyone types the same arrow series, each key inside a shrinking window; a miss restarts your series
  var QK = [{ s: '←', c: ['ArrowLeft', 'KeyA'] }, { s: '↑', c: ['ArrowUp', 'KeyW'] }, { s: '→', c: ['ArrowRight', 'KeyD'] }, { s: '↓', c: ['ArrowDown', 'KeyS'] }];
  var qteKey = null;
  window.addEventListener('keydown', function (e) { var R = game.race; if (R && R.puz && R.puz.kind === 'qte' && !e.repeat) for (var i = 0; i < 4; i++) if (QK[i].c.indexOf(e.code) >= 0) qteKey = i; });
  function qteWin(pz) { return Math.max(0.9, 1.6 - pz.q * 0.1); } // gets faster along the series
  function updateQte(R, pz, dt, t) {
    var el = $('qte'), hud = $('puzHud');
    var racers = R.roster.filter(function (id) { return id === Net.id || Net.players.has(id); });
    pz.need = R.spec ? 0 : racers.length;
    if (t < 0) { qteKey = null; el.style.display = 'none'; hud.style.display = 'block'; hud.innerHTML = 'QTE au GO : tape les flèches (ou ZQSD/WASD) avant la fin du cercle'; return; }
    hud.style.display = 'block';
    pz.boardT = (pz.boardT || 0) - dt; if (pz.boardT <= 0) { pz.boardT = 0.2; drawBoard(pz, t); }
    if (!R.spec && !pz.qDone) {
      pz.qT += dt; pz.fail -= dt;
      var k = qteKey; qteKey = null;
      if (pz.fail > 0) { pz.qT = 0; }
      else if (k != null) {
        if (k === pz.seq[pz.q]) { pz.q++; pz.qT = 0; sfx('pick'); if (pz.q >= pz.seq.length) { pz.qDone = true; sfx('cp'); var dm = { type: 'puz', done: Net.id }; Net.send(dm); applyPuz(dm); } }
        else { pz.q = 0; pz.fail = 0.9; sfx('beep'); R.shake = 0.25; }
      } else if (pz.qT > qteWin(pz)) { pz.q = 0; pz.fail = 0.9; sfx('beep'); }
      var u = Math.min(1, pz.qT / qteWin(pz)), html = '';
      pz.seq.forEach(function (s, i) { html += '<span class="' + (i < pz.q ? 'ok' : i === pz.q ? 'cur' : '') + '"' + (i === pz.q ? ' style="--u:' + (1 - u).toFixed(3) + '"' : '') + '>' + QK[s].s + '</span>'; });
      el.innerHTML = (pz.fail > 0 ? '<div class="qf">RATÉ ! On reprend…</div>' : '<div class="qh">QTE — tape les flèches !</div>') + '<div class="qr">' + html + '</div>';
      el.style.display = 'block';
      hud.innerHTML = 'QTE — réussis ta série pour ouvrir la grille';
    } else { el.style.display = 'none'; hud.innerHTML = R.spec ? 'QTE en cours…' : 'Réussi ! On attend les autres (' + Object.keys(pz.done).length + '/' + pz.need + ')'; }
    if (!(game.solo || Net.isHost)) return;
    if (raceTime() > 30) { solvePuzzle(true); return; }
    if (racers.every(function (id) { return pz.done[id]; })) solvePuzzle();
  }
  function applyPuz(m) {
    var pz = game.race && game.race.puz; if (!pz) return;
    if (m.done) { pz.done[m.done] = 1; if (m.done !== Net.id) toast(esc(game.race.names[m.done] || '?') + ' a réussi le QTE'); }
    if (m.step != null) { if (m.step > pz.step) sfx('cp'); pz.step = m.step; }
    if (m.fail) { pz.fail = 1.2; sfx('beep'); }
    if (m.hold != null) pz.hold = m.hold;
    if (m.solved && !pz.solved) {
      pz.solved = true; pz.show = 2;
      game.race.ctx.world.removeBody(pz.gate);
      drawBoard(pz, 0);
      $('puzHud').innerHTML = m.auto ? 'La grille cède toute seule… GO !' : (pz.kind === 'qte' ? 'QTE réussi ! GO GO GO !' : 'Énigme résolue ! GO GO GO !'); $('qte').style.display = 'none';
      sfx('go'); game.race.shake = 0.3;
    }
  }
  function solvePuzzle(auto) { var m = { type: 'puz', solved: 1, auto: auto ? 1 : 0 }; Net.send(m); applyPuz(m); }

  // ---------------- SELF-DESTRUCT: once someone finishes, the course crumbles from the start line toward the finish ----------------
  var COL_DUR = 24;
  function colTrail(R) { // route progress of the slowest racer still running
    var m = 1e9; if (!R.finished && !R.spec && !R.engulfed) m = routeProgress(R.rig.position());
    Object.keys(R.remotes).forEach(function (id) { var rm = R.remotes[id]; if (!rm || !rm.hasPose || !rm.hasPose() || R.finishTimes[id] != null || (R.engulfedIds && R.engulfedIds[id])) return; m = Math.min(m, routeProgress(rm.position())); });
    if (R.botsInit && window.Bots) Bots.list().forEach(function (b) { if (b.finished != null || b.engulfed) return; m = Math.min(m, routeProgress(b.rig.position())); });
    return m; }
  window.__collapse = function () { collapseStart(true); };
  function collapseStart(force) {
    var R = game.race; if (!R || R.col || R.mode !== 'race' || R.rhythm || !R.lvl || R.lvl.sandbox || R.lvl.noCollapse) return;
    // the map self-destructs once 2 racers have crossed the line (1 if nobody else is racing)
    var nf = Object.keys(R.finishTimes).length; if (nf && R.firstFinishT == null) R.firstFinishT = raceTime();
    if (!force && nf < Math.min(2, 1 + others(R).length + (R.spec ? 0 : 0))) return;
    var rt = R.lvl.route || R.lvl.checkpoints; if (!rt || rt.length < 2) return;
    var g = new THREE.Group(), wall = new THREE.Mesh(new THREE.PlaneGeometry(34, 40), new THREE.MeshBasicMaterial({ color: 0x3a0606, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
    wall.position.y = 6; g.add(wall); var glow = new THREE.Mesh(new THREE.PlaneGeometry(34, 3), new THREE.MeshBasicMaterial({ color: 0xff4a1a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); glow.position.y = -0.5; g.add(glow);
    var crack = new THREE.Mesh(new THREE.BoxGeometry(34, 0.12, 0.5), new THREE.MeshBasicMaterial({ color: 0xffb03a })); g.add(crack); R.ctx.scene.add(g);
    var n0 = rt.length - 1, tr0 = colTrail(R), f0 = tr0 < 1e8 ? Math.max(0, Math.min(n0 * 0.8, tr0 - n0 * 0.07)) : 0;
    R.col = { t0: raceTime(), n: n0, rt: rt, g: g, wall: wall, glow: glow, cubes: [], sndT: 0, f: f0, f0: f0, trT: 0, tr: tr0, ids: {} };
    if (window.Destruct) { try { Destruct.collapseInit(rt); Destruct.collapse(f0, 0, true); } catch (e) { console.error(e); } }
    $('center').textContent = 'AUTODESTRUCTION !'; setTimeout(function () { if (game.race === R && $('center').textContent === 'AUTODESTRUCTION !') $('center').textContent = ''; }, 2200);
    flashNote('La map s\'effondre depuis le départ : FONCE !'); sfx('airhorn'); sfx('boom'); R.shake = 0.6;
  }
  function colPt(R, f) { var rt = R.col.rt, i = Math.max(0, Math.min(rt.length - 2, Math.floor(f))), u = Math.max(0, Math.min(1, f - i)), a = rt[i], b = rt[i + 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
    return { x: a.x + dx * u, y: a.y + (b.y - a.y) * u, z: a.z + dz * u, dx: dx / L, dz: dz / L }; }
  function engulfRig(rg) { if (rg.bodies) rg.bodies.forEach(function (b) { b.collisionFilterMask = 0; }); if (rg.addVel) rg.addVel(new CANNON.Vec3(0, -4, 0)); if (rg.knock) rg.knock(99); }
  function updateCollapse(dt) {
    var R = game.race; if (R && !R.col && R.firstFinishT != null && raceTime() - R.firstFinishT > 60) collapseStart(true);
    var C = R && R.col; if (!C) return; var t = raceTime(), u = Math.min(1, (t - C.t0) / COL_DUR);
    // the front starts just behind the slowest runner, then speeds up; it rushes harder when far behind someone
    C.trT -= dt; if (C.trT <= 0) { C.trT = 0.4; C.tr = colTrail(R); }
    var base = (C.n - C.f0) / COL_DUR, gap = C.tr < 1e8 ? C.tr - C.f : 0, rush = 1 + Math.min(2.5, Math.max(0, gap / (C.n * 0.08) - 1) * 0.9);
    C.f = Math.min(C.n * 0.985, C.f + base * rush * (0.55 + 0.9 * u) * dt); var pt = colPt(R, C.f), yaw = Math.atan2(pt.dx, pt.dz);
    if (window.Destruct) Destruct.collapse(C.f, 12);
    C.g.position.set(pt.x, pt.y, pt.z); C.g.rotation.y = yaw; C.wall.material.opacity = 0.45 + 0.15 * Math.sin(t * 9); C.glow.material.opacity = 0.6 + 0.3 * Math.sin(t * 13);
    // the ground breaks up: chunks drop into the void just behind the front, embers fly up
    var side = { x: pt.dz, z: -pt.dx };
    for (var i = 0; i < 1; i++) { if (C.cubes.length > 30) break; var o = (Math.random() - 0.5) * 30, back = Math.random() * 3, s = 0.4 + Math.random() * 1.1, m = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.6, s), new THREE.MeshLambertMaterial({ color: [0xe8c888, 0x8a6a4a, 0x6a6a6a, 0xc8a060][(Math.random() * 4) | 0] }));
      m.position.set(pt.x + side.x * o - pt.dx * back, pt.y - 0.2, pt.z + side.z * o - pt.dz * back); R.ctx.scene.add(m); C.cubes.push({ m: m, vy: Math.random() * 2, rx: (Math.random() - 0.5) * 6, rz: (Math.random() - 0.5) * 6, life: 3.5 }); }
    if (Math.random() < dt * 25) part({ x: pt.x + side.x * (Math.random() - 0.5) * 30, y: pt.y + 0.3, z: pt.z + side.z * (Math.random() - 0.5) * 30 }, Math.random() < 0.5 ? 0xff6a1a : 0xffd23f, 0.35, 1.2, { x: 0, y: 3 + Math.random() * 4, z: 0 });
    C.cubes = C.cubes.filter(function (c) { c.vy -= 18 * dt; c.m.position.y += c.vy * dt; c.m.rotation.x += c.rx * dt; c.m.rotation.z += c.rz * dt; c.life -= dt; if (c.life <= 0) { R.ctx.scene.remove(c.m); c.m.geometry.dispose(); return false; } return true; });
    // rumble when the front is close to me
    var me = R.rig.position(), dMe = Math.hypot(me.x - pt.x, me.z - pt.z); C.sndT -= dt; if (dMe < 45 && C.sndT <= 0) { C.sndT = 0.8; sfx(dMe < 15 ? 'boom' : 'knock'); } if (dMe < 30) R.shake = Math.max(R.shake || 0, 0.25 * (1 - dMe / 30));
    // caught by the collapse: the floor vanishes under you
    if (!R.finished && !R.spec && !R.engulfed && C.f > 0.5 && routeProgress(me) < C.f - 0.03) { R.engulfed = true; R.engulfT = 0; engulfRig(R.rig); $('center').textContent = 'ENGLOUTI !'; sfx('buzzer'); R.shake = 0.8; Net.send({ type: 'engulf' }); rev('fall', { id: Net.id }); }
    if (R.engulfed) { R.engulfT += dt; if (R.engulfT > 2.5 && $('center').textContent === 'ENGLOUTI !') $('center').textContent = ''; }
    if ((game.solo || Net.isHost) && R.botsInit) Bots.list().forEach(function (b) { if (b.finished != null || b.engulfed) return; if (C.f > 0.5 && routeProgress(b.rig.position()) < C.f - 0.03) { b.engulfed = true; b.finished = 9e9; engulfRig(b.rig); toast(esc(b.name) + ' est englouti par l\'effondrement !'); } });
  }
  // who to watch once I've been swallowed: the best racer still running
  function colWatch() { var R = game.race, best = null, bp = -1e9;
    Object.keys(R.remotes).forEach(function (id) { var rm = R.remotes[id]; if (!rm || !rm.hasPose || !rm.hasPose() || R.finishTimes[id] != null || (R.col && R.col.ids[id])) return; var pr = routeProgress(rm.position()); if (pr > bp) { bp = pr; best = rm; } });
    if (R.botsInit) Bots.list().forEach(function (b) { if (b.finished != null) return; var pr = routeProgress(b.rig.position()); if (pr > bp) { bp = pr; best = b.rig; } });
    return best; }
  // ---------------- race end (host-authoritative) ----------------
  function hostCheckEnd() {
    var R = game.race; if (!R || R.ended || !(Net.isHost || game.solo)) return;
    if (R.mode === 'zones' || (R.lvl && R.lvl.sandbox)) return;
    if (game.solo && R.botsInit && R.mode === 'race') { // solo vs bots: ends when you finish (bots get up to 10 s more)
      if (R.engulfed && R.engulfT < 3) return;
      var tt = raceTime(), bl = Bots.list(), mine = R.finishTimes[Net.id];
      var botsDone = bl.every(function (b) { return b.finished != null; });
      if (R.spec || R.engulfed ? !(botsDone || tt > 240) : !((mine != null && ((botsDone && !R.firstMine) || (R.col && tt - R.col.t0 > COL_DUR + 3) || (R.lvlEndT0 != null && tt - R.lvlEndT0 > 14))) || tt > 240)) return;
      R.ended = true;
      var ids = (R.spec ? [] : [Net.id]).concat(bl.map(function (b) { return b.id; }));
      var pr = {}; bl.forEach(function (b) { pr[b.id] = Bots.progress(b, R.lvl); }); pr[Net.id] = -1e9;
      ids.sort(function (a, b) { var fa = R.finishTimes[a], fb = R.finishTimes[b]; if (fa != null && fb != null) return fa - fb; if (fa != null) return -1; if (fb != null) return 1; return pr[b] - pr[a]; });
      setTimeout(function () { showResults(ids, R.finishTimes); }, 0);
      return;
    }
    var alive = R.participants.filter(function (id) { return Net.players.has(id); });
    var allDone = alive.every(function (id) { return R.finishTimes[id] != null || (R.engulfedIds && R.engulfedIds[id]) || (id === Net.id && R.engulfed); });
    var t = raceTime();
    if (R.firstFinishAt == null && Object.keys(R.finishTimes).length) R.firstFinishAt = t;
    var timeout = R.col && t - R.col.t0 > COL_DUR + 4 || R.lvlEndT0 != null && t - R.lvlEndT0 > 15;
    if (allDone || timeout || t > 240) {
      var prog = {};
      alive.forEach(function (id) {
        if (id === Net.id) prog[id] = R.rig.position().z;
        else if (R.remotes[id]) prog[id] = R.remotes[id].position().z;
        else prog[id] = -1e9;
      });
      var order = alive.slice().sort(function (a, b) {
        var fa = R.finishTimes[a], fb = R.finishTimes[b];
        if (fa != null && fb != null) return fa - fb;
        if (fa != null) return -1; if (fb != null) return 1;
        return prog[b] - prog[a];
      });
      R.ended = true;
      var duel = game.solo ? null : pickDuel();
      if (duel && window.Arenas && window.Arenas.ring) {
        var rm = {
          type: 'start', mode: 'ring', a: duel[0], b: duel[1], seed: (Math.random() * 1e9) | 0,
          startAt: Net.now() + 5500, roster: alive,
          race: { order: order, times: R.finishTimes, level: game.levelIdx, betrays: R.betrays }
        };
        Net.send(rm);
        $('center').textContent = 'Règlement de comptes !';
        setTimeout(function () { startRace(rm); }, 0);
        return;
      }
      var msg = { type: 'end', order: order, times: R.finishTimes };
      if (!game.solo) Net.send(msg);
      setTimeout(function () { showResults(order, R.finishTimes); }, 0);
    }
  }
  // rivalry: a player who has only ever hit one single other player, at least RIVAL_N times
  function recordHit(a, b) {
    var R = game.race; if (!R || R.mode !== 'race' || !a || !b || a === b) return;
    var h = R.hits[a] = R.hits[a] || {}; h[b] = (h[b] || 0) + 1;
    var r = rivalOf(a);
    if (r && !R.rivalToasted[a]) { R.rivalToasted[a] = true; toast('Règlement de comptes en vue : ' + esc(R.names[a] || '?') + ' -> ' + esc(R.names[b] || '?')); }
  }
  function rivalOf(a) {
    var h = game.race.hits[a]; if (!h) return null;
    var ks = Object.keys(h).filter(function (k) { return h[k] > 0; });
    if (ks.length !== 1) return null;
    return h[ks[0]] >= RIVAL_N ? ks[0] : null;
  }
  function pickDuel() {
    var R = game.race, best = null, bestN = 0;
    Object.keys(R.hits).forEach(function (a) {
      var b = rivalOf(a);
      if (!b || !Net.players.has(a) || !Net.players.has(b)) return;
      if (R.hits[a][b] > bestN) { bestN = R.hits[a][b]; best = [a, b]; }
    });
    return best;
  }
  // ---------------- duel (ring) ----------------
  function sendKo() {
    var R = game.race; if (!R || R.koSent || R.koDone) return;
    R.koSent = true; Net.send({ type: 'ko' }); handleKo(Net.id);
  }
  function handleKo(loser) {
    var R = game.race; if (!R || R.mode !== 'ring' || R.koDone) return;
    R.koDone = true;
    var winner = opponentOf(loser);
    if (loser === Net.id) { R.rig.knock(4); R.rig.fightMood = false; }
    else if (R.remotes[loser]) R.remotes[loser].mood = 'ko';
    $('center').textContent = 'K.O. !';
    toast(esc(R.names[winner] || '?') + ' a réglé son compte à ' + esc(R.names[loser] || '?'));
    sfx('boom'); R.shake = 0.5;
    if (Net.isHost) setTimeout(function () { hostEndDuel(winner, loser); }, 3200);
  }
  function hostEndDuel(w, l) {
    var R = game.race; if (!R || R.mode !== 'ring' || R.duelEnded) return;
    R.duelEnded = true;
    var msg = { type: 'end', order: R.race.order, times: R.race.times, duel: { w: w, l: l } };
    Net.send(msg);
    showResults(msg.order, msg.times, msg.duel);
  }

  var POINTS = [10, 6, 4, 2];
  var TARGETS = [[30, 'Courte'], [50, 'Normale'], [80, 'Longue']];
  game.target = load('target', 50);
  function partieWinner() {
    if (game.solo) return null;
    var best = null;
    Object.keys(game.totals).forEach(function (id) { if (Net.players.has(id) && game.totals[id] >= game.target && (!best || game.totals[id] > game.totals[best])) best = id; });
    return best;
  }
  function showResults(order, times, duel) {
    var R = game.race; if (!R) return;
    if (game.state === 'results') return;
    if (R.replay && window.Replay) { try { Replay.endRace(); } catch (e) { } R.replay = false; }
    R.running = false; R.ended = true;
    $('duel').classList.remove('on'); $('tuto').classList.remove('on');
    order.forEach(function (id, i) { game.totals[id] = (game.totals[id] || 0) + (times[id] != null ? POINTS[i] || 1 : 0); });
    if (duel && duel.w) game.totals[duel.w] = (game.totals[duel.w] || 0) + 3;
    var bsrc = (R.race && R.race.betrays) || R.betrays;
    Object.keys(bsrc || {}).forEach(function (id) { game.totals[id] = (game.totals[id] || 0) + bsrc[id]; });
    if (R.race && R.race.level != null) game.levelIdx = R.race.level;
    // solo record
    if (game.solo && times[Net.id] != null) {
      var best = load('best', {}); var prev = best[R.L.id];
      if (prev == null || times[Net.id] < prev) { best[R.L.id] = times[Net.id]; save('best', best); $('resMsg').textContent = prev == null ? 'Premier record !' : 'Nouveau record ! (ancien ' + fmt(prev) + ')'; }
      else $('resMsg').textContent = 'Record : ' + fmt(prev);
    } else $('resMsg').textContent = '';
    var names = R.names;
    var LL = window.Levels[game.levelIdx] || R.L;
    $('resTitle').textContent = LL.name + ' — résultats';
    if (duel && duel.w) $('resMsg').textContent = 'Règlement de comptes : ' + (names[duel.w] || '?') + ' a mis K.O. ' + (names[duel.l] || '?') + ' (+3 pts)';
    else if (duel) $('resMsg').textContent = 'Règlement de comptes : match nul';
    var trait = Object.keys(bsrc || {}).filter(function (id) { return bsrc[id] > 0; });
    if (trait.length) $('resMsg').textContent += (($('resMsg').textContent ? ' · ' : '') + 'Traître' + (trait.length > 1 ? 's' : '') + ' : ' + trait.map(function (id) { return (names[id] || '?') + ' (+' + bsrc[id] + ')'; }).join(', '));
    var medals = ['1er', '2e', '3e', '4e'];
    $('resTable').innerHTML = order.map(function (id, i) {
      var p = Net.players.get(id);
      return '<tr><td class="medal">' + medals[i] + '</td><td><span class="sw" style="display:inline-block;width:14px;height:14px;border-radius:4px;background:' + hex(p ? p.color : 0x999999) + '"></span> ' + esc(names[id] || '?') + (id === Net.id ? ' (toi)' : '') + '</td><td class="r">' + (times[id] != null ? fmt(times[id]) : 'pas fini') + '</td></tr>';
    }).join('');
    var tot = Object.keys(game.totals).filter(function (id) { return Net.players.has(id); }).sort(function (a, b) { return game.totals[b] - game.totals[a]; });
    $('totalList').innerHTML = game.solo ? '<li style="opacity:.6">—</li>' : tot.map(function (id) {
      var p = Net.players.get(id);
      return '<li><span class="sw" style="background:' + hex(p.color) + '"></span>' + esc(p.name) + '<span class="pts">' + game.totals[id] + ' pts</span></li>';
    }).join('');
    game.state = 'results';
    show('results');
    sfx('finish');
    game.partieOver = partieWinner();
    if (!game.solo) $('totalLbl').textContent = 'Classement général — partie en ' + game.target + ' pts';
    if (game.partieOver) {
      $('resMsg').innerHTML = '<b style="color:var(--orange);font-size:20px">' + esc(names[game.partieOver] || (Net.players.get(game.partieOver) || {}).name || '?') + ' remporte la partie !</b>' + ($('resMsg').textContent ? '<br>' + esc($('resMsg').textContent) : '');
      // the host (or solo) decides; everyone else follows its 'finale' message, so all screens get there together
      if (window.Finale && Finale.start && (game.solo || Net.isHost)) setTimeout(function () {
        if (game.state !== 'results' || !game.partieOver) return;
        var V = Finale.VARIANTS, v = V[((R.seed || 1) >>> 0) % V.length];
        if (v === game.lastFinale) v = V[(V.indexOf(v) + 1) % V.length];
        if (!game.solo) Net.send({ type: 'finale', w: game.partieOver, totals: game.totals, v: v });
        startFinale(v);
      }, 3500);
    }
    else if (window.Skits && !duel) setTimeout(function () { // 90s TV-ad interlude between races
      if (game.state !== 'results' || game.partieOver || Skits.active()) return;
      var ids = order.filter(function (id) { return Net.players.has(id); });
      var mk = function (id, i) { var p = Net.players.get(id) || {}; return { id: id, name: (names[id] || p.name || '?'), color: p.color != null ? p.color : 0x999999, look: resolveLook(id, i) }; };
      var a = mk(ids[0], 0), b = ids.length > 1 ? mk(ids[ids.length - 1], ids.length - 1) : { id: 'npc', name: 'Le Voisin', color: 0x8a5cff, look: resolveLook('npc', 3) };
      var el = $('results'); el.style.visibility = 'hidden';
      Skits.play({ renderer: renderer, a: a, b: b, index: ((R.seed || 1) >>> 0) + (game.round || 0) + (game.levelIdx || 0) * 7, onEnd: function () { el.style.visibility = ''; } });
    }, 1300);
    renderResultsButtons();
  }
  function startFinale(v) {
    if (!window.Finale) return;
    if (Finale.active()) Finale.stop();
    game.state = 'finale'; show(null);
    $('duel').classList.remove('on'); $('tuto').classList.remove('on'); $('puzHud').style.display = 'none';
    var V = Finale.VARIANTS; if (V.indexOf(v) < 0) v = V[0];
    game.lastFinale = v;
    var winner = game.partieOver;
    endRaceWorld();
    Finale.start({
      renderer: renderer, variant: v,
      players: playerOrder().map(function (p, i) { return { id: p.id, name: p.name, color: p.color, look: resolveLook(p.id, i), isMe: p.id === Net.id }; }),
      winnerId: winner, totals: game.totals, isHost: Net.isHost || game.solo,
      send: function (m) { Net.send(m); },
      onRestart: function () { Finale.stop(); if (game.solo || Net.isHost) hostStartRace(game.levelIdx); },
      onMenu: function () { Finale.stop(); if (game.solo || Net.isHost) { if (!game.solo) Net.send({ type: 'lobby' }); toLobby(); } else leaveAll(); }
    });
  }
  function renderResultsButtons() {
    var canCtl = game.solo || Net.isHost;
    var enough = game.solo || Net.players.size >= MIN_ONLINE;
    ['bNext', 'bRetry'].forEach(function (id) { $(id).style.display = canCtl ? 'block' : 'none'; $(id).disabled = !enough; });
    $('bNext').textContent = game.partieOver ? 'Nouvelle partie' : 'Course suivante';
    $('bToLobby').textContent = game.solo ? 'Choisir un parcours' : (canCtl ? 'Retour au salon' : 'Quitter la salle');
    if (!canCtl) { if (!$('resMsg').textContent) $('resMsg').textContent = 'En attente de l\'hôte…'; }
    else if (!enough) $('resMsg').textContent = 'Il faut au moins 2 joueurs.';
  }
  $('bNext').onclick = function () { hostStartRace(lvNext(game.levelIdx, !!game.rhythmMode)); };
  $('bRetry').onclick = function () { hostStartRace(game.levelIdx); };
  $('bToLobby').onclick = function () {
    if (game.solo || Net.isHost) { if (!game.solo) Net.send({ type: 'lobby' }); toLobby(); }
    else leaveAll();
  };
  $('pauseBtn').onclick = function () {
    if (game.solo) { toLobby(); return; }
    if (Net.isHost) { Net.send({ type: 'lobby' }); toLobby(); return; }
    leaveAll('Tu as quitté la partie');
  };

  // ---------------- HUD helpers ----------------
  var toastTimer = 0, noteTimer = 0;
  function toast(html) { $('toast').innerHTML = html; toastTimer = 1.4; }
  var AD_SLOGANS = ['YOU LOOK COOL!', 'FOR SALE!', '100% FRESH', 'CALL NOW!', 'TOTALLY RAD!', 'NEW!', 'DEEP HOUSE!', 'SATISFAIT OU REMBOURSÉ', 'PRIX CHOC!', 'TROP FRAIS', 'APPELEZ LE 3615', 'EXTRA LARGE!'], adLast = 0;
  function adPop(txt) {
    var now = performance.now(); if (!txt || now - adLast < 6000) return; adLast = now;
    var e = document.createElement('div'); e.className = 'adpop'; e.textContent = txt || AD_SLOGANS[Math.floor(Math.random() * AD_SLOGANS.length)];
    e.style.left = (8 + Math.random() * 50) + 'vw'; e.style.top = (14 + Math.random() * 40) + 'vh'; e.style.setProperty('--r', (Math.random() * 16 - 8).toFixed(1) + 'deg');
    var hues = ['#ff2bd6', '#3fe0ff', '#ffd23f', '#7dff6a']; e.style.textShadow = '4px 4px 0 ' + hues[Math.floor(Math.random() * 4)] + ',8px 8px 0 #15171a';
    document.body.appendChild(e); setTimeout(function () { e.remove(); }, 1600);
  }
  window.adPop = adPop;
  function flashNote(txt) { $('active').textContent = txt; noteTimer = 0.9; }
  function keyHud(R, t, on) {
    var h = '', p = R.power, p2 = R.power2, g = godOf(p, p2), ab = abilityKind();
    if (p) h += '<div><span class="kc">E</span>' + esc(POWERS[p].name) + (p2 ? ' <small>puis ' + esc(POWERS[p2].name) + '</small>' : '') + '</div>';
    if (g) h += '<div class="kg"><span class="kc">G</span>POUVOIR DE DIEU : ' + GODS[g].name + '</div>';
    if (powOn('saut')) h += '<div class="ka"><span class="kc">ESPACE (maintenir)</span>SUPER SAUT CHARGÉ</div>';
    if (ab) h += '<div class="ka"><span class="kc">' + (ab === 'oiseau' ? 'ESPACE' : ab === 'liane' ? 'CLIC DROIT' : 'CLIC') + '</span>' + ABIL[ab] + ' <small>' + Math.ceil(R.active[ab] - t) + ' s</small></div>';
    if (h !== R._kh) { R._kh = h; $('keyHud').innerHTML = h; }
  }
  function updatePowerHud() {
    var R = game.race;
    var p = R && R.power, p2 = R && R.power2, g = R && godOf(p, p2);
    $('pslot').className = 'slot' + (p ? ' full' : '');
    $('pslot').textContent = p ? POWERS[p].icon : '';
    $('pslot2').className = 'slot' + (p2 ? ' full' : '') + (g ? ' god' : '');
    $('pslot2').textContent = p2 ? POWERS[p2].icon : '';
    $('pname').innerHTML = p ? esc(POWERS[p].name) + ' (E)' + (p2 ? ' · ' + esc(POWERS[p2].name) : '') + (g ? '<br><b class="godtxt">POUVOIR DE DIEU : ' + GODS[g].name + ' (G)</b>' : '') : '';
  }
  // ---------------- POUVOIRS DE DIEU: hold two different power-ups, press C, both are consumed ----------------
  var GODS = { lance: { name: 'LANCE DE FOUDRE', c: 0xfff27a }, roche: { name: 'LAMES DE ROCHE', c: 0xb08a5a }, vent: { name: 'BOURRASQUE DIVINE', c: 0x3aff7a }, poing: { name: 'GIGA POING', c: 0xff4f3a },
    meute: { name: 'MEUTE FANTÔME', c: 0x7ae8ff }, nuee: { name: 'NUÉE DE PERROQUETS', c: 0xff3a3a }, jungle: { name: 'JUNGLE DIVINE', c: 0x3ad84a }, comete: { name: 'COMÈTE HUMAINE', c: 0xff8a1a } };
  function godOf(a, b) { if (!a || !b || a === b) return null;
    if (a === 'loup' || b === 'loup') return 'meute'; if (a === 'oiseau' || b === 'oiseau') return 'nuee'; if (a === 'liane' || b === 'liane') return 'jungle';
    if ((a === 'muscle' && b === 'turbo') || (a === 'turbo' && b === 'muscle')) return 'comete'; var k = [a, b].sort().join('+'), h = 0; for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return ['lance', 'roche', 'vent', 'poing'][h % 4]; }
  function hitFeel(mag) { // getting hit: a short freeze, a camera jolt sized to the blow, a thud
    var R = game.race; if (!R || mag < 5) return; R.shake = Math.max(R.shake || 0, Math.min(1.2, mag / 22)); game.hitStop = Math.max(game.hitStop || 0, performance.now() + Math.min(110, 30 + mag * 3));
    if (mag > 16) { var c = renderer.domElement; c.style.filter = 'brightness(1.6) contrast(1.25)'; setTimeout(function () { c.style.filter = ''; }, 70); } }
  function impactFrame(strong) { // anime impact frame: inverted, crushed contrast, then a white flash
    var c = renderer.domElement; c.style.filter = 'brightness(1.5) saturate(0.6)'; game.hitStop = performance.now() + (strong ? 110 : 60);
    setTimeout(function () { c.style.filter = ''; }, strong ? 90 : 60);
  }
  window.__godAs = function (id, k) { var R = game.race, rg = rigOf(id), p = rg.position(); spawnGod(id, { type: 'god', k: k, x: p.x, y: p.y, z: p.z, yaw: 0, at: raceTime() + 0.35, pr: routeProgress(p) }); };
  window.__givePow = function (a) { var R = game.race; R.power = a; R.power2 = null; updatePowerHud(); };
  // ---------------- DEBUG MENU (F2): teleports, robot, power-ups ----------------
  (function () {
    var el = null;
    function btn(lbl, fn) { var b = document.createElement('button'); b.textContent = lbl; b.style.cssText = 'display:block;width:100%;margin:3px 0;padding:6px 8px;font:600 13px Inter,Arial,sans-serif;background:#2a2d33;color:#fff;border:1px solid #555;border-radius:4px;cursor:pointer;text-align:left'; b.onclick = function (e) { e.stopPropagation(); try { fn(); } catch (er) { console.error(er); } }; el.appendChild(b); }
    function title(t) { var d = document.createElement('div'); d.textContent = t; d.style.cssText = 'margin:8px 0 2px;font:700 11px Inter,Arial,sans-serif;color:#ffb36a;text-transform:uppercase'; el.appendChild(d); }
    function R0() { var R = game.race; if (!R || !R.rig) { toast('Lance une course d\'abord'); return null; } return R; }
    function build() {
      el = document.createElement('div'); el.id = 'dbgMenu';
      el.style.cssText = 'position:fixed;top:70px;right:12px;width:230px;max-height:80vh;overflow:auto;background:rgba(15,17,20,.92);border:2px solid #ff7a1a;border-radius:6px;padding:8px 10px;z-index:9999;color:#fff;display:none';
      var h = document.createElement('div'); h.textContent = 'DEBUG (F2)'; h.style.cssText = 'font:400 18px Anton,Impact,sans-serif;margin-bottom:4px'; el.appendChild(h);
      title('Téléport');
      btn('TP à l\'arrivée', function () { var R = R0(); if (!R) return; var f = R.lvl.finish; if (!f) return; R.rig.respawn({ x: f.x, y: f.y - (f.h || 4) / 2 + 1, z: f.z }, f.yaw || 0); });
      btn('TP checkpoint suivant', function () { var R = R0(); if (!R) return; var cps = R.lvl.checkpoints, i = Math.min(cps.length - 1, (R.cpIdx != null ? R.cpIdx : -1) + 1), c = cps[i]; R.rig.respawn({ x: c.x, y: c.y - (c.h || 4) / 2 + 1, z: c.z }, c.yaw || 0); });
      title('Robot');
      btn('Lancer le robot ici', function () { var R = R0(); if (R) { R.mecha = null; mechaStart(R); } });
      title('Power-ups');
      Object.keys(POWERS).forEach(function (k) { btn(POWERS[k].name, function () { var R = R0(); if (!R) return; R.power = k; R.power2 = null; updatePowerHud(); toast(POWERS[k].name + ' (E)'); }); });
      title('Autres');
      Object.keys(WTF).forEach(function (k) { btn('Événement : ' + WTF[k].name, function () { if (R0()) forceWtf(k); }); });
      btn('Pouvoir de dieu (2 power-ups)', function () { var R = R0(); if (!R) return; var ks = Object.keys(POWERS); R.power = ks[0]; R.power2 = ks[3]; updatePowerHud(); toast('Pouvoir de dieu prêt (G)'); });
      btn('Vision MDMA sur moi', function () { var R = R0(); if (R) R.highT = raceTime() + 5; });
      btn('Effondrement de la map', function () { var R = R0(); if (R && !R.col) collapseStart(true); });
      document.body.appendChild(el);
    }
    window.addEventListener('keydown', function (e) { if (e.code !== 'F2') return; e.preventDefault(); if (!el) build(); var on = el.style.display === 'none'; el.style.display = on ? 'block' : 'none'; if (on && document.exitPointerLock) document.exitPointerLock(); });
  })();
  window.__giveGod = function (a, b) { var R = game.race; R.power = a; R.power2 = b; updatePowerHud(); return godOf(a, b); };
  function useGod() {
    var R = game.race; if (!R || R.mode !== 'race' || R.rig.knocked > 0) return;
    var g = godOf(R.power, R.power2); if (!g) { if (R.power && R.power2) flashNote('Il faut 2 pouvoirs DIFFÉRENTS'); return; }
    R.power = null; R.power2 = null; updatePowerHud();
    var p = R.rig.position(), m = { type: 'god', k: g, x: p.x, y: p.y, z: p.z, yaw: camYaw + Math.PI, at: raceTime() + 0.35, pr: routeProgress(p) };
    Net.send(m); spawnGod(Net.id, m);
  }
  // ---------------- power-up abilities (R) : charge, dash, bite, vine, flap ----------------
  var ABIL = { muscle: 'COUP (clic) / 2 GROSSES CHARGES (clic maintenu)', turbo: 'DASH ÉTINCELANT', loup: 'MORSURE', liane: 'LANCER LA LIANE', oiseau: 'BATTRE DES AILES (Espace)' };
  function powOn(k) { var R = game.race; return !!(R && R.active[k] != null && R.active[k] > raceTime()); }
  function abilityKind() { var ks = ['loup', 'oiseau', 'liane', 'muscle', 'turbo']; for (var i = 0; i < ks.length; i++) if (powOn(ks[i])) return ks[i]; return null; }
  function others(R) {
    var L = []; Object.keys(R.remotes).forEach(function (id) { var r = R.remotes[id]; if (!r.hasPose || r.hasPose()) L.push({ id: id, rig: r, bot: false }); });
    if ((game.solo || Net.isHost) && R.botsInit && window.Bots) Bots.list().forEach(function (b) { L.push({ id: b.id, rig: b.rig, bot: true }); });
    return L;
  }
  function hitOther(o, v, stun) { if (o.bot) o.rig.applyHit(new CANNON.Vec3(v.x, v.y, v.z), stun); else Net.sendTo(o.id, { type: 'hit', v: v, stun: stun }); }
  function freezeOther(o, d) { if (o.bot) o.rig.freezeT = d; else Net.sendTo(o.id, { type: 'freeze', d: d }); }
  function useAbility() {
    var R = game.race, k = abilityKind(), t = raceTime(); if (!k) return false;
    if (R.rig.knocked > 0 || (R.abCd || 0) > t) return true;
    var f = R.rig.forward(), c = R.rig.chestPosition();
    if (k === 'muscle') { if (R.charge) return true; R.charge = { t: 0, wind: 0.55, dur: 2.6, dir: { x: f.x, z: f.z }, hit: {}, air: false }; R.abCd = t + 99; sfx('growl'); sfx('riser'); flashNote('ÇA CHARGE…'); }
    else if (k === 'turbo') { R.dash = { t: 0, hit: {} }; R.abCd = t + 1.0; sfx('dash'); flashNote('DASH !'); R.rig.addVel(new CANNON.Vec3(f.x * 12, 2.5, f.z * 12)); }
    else if (k === 'loup') {
      R.abCd = t + 1.6; R.rig.addVel(new CANNON.Vec3(f.x * 9, 4.5, f.z * 9)); sfx('growl'); R.biteAnim = t + 0.4;
      var best = null, bd = 3.2; others(R).forEach(function (o) { var q = o.rig.chestPosition(), dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz); if (d < bd && Math.abs(q.y - c.y) < 1.8 && (dx * f.x + dz * f.z) / Math.max(d, 0.01) > 0.2) { bd = d; best = o; } });
      if (best && !best.bot) { Net.sendTo(best.id, { type: 'clash' }); startClash(best.id, true); }
      else if (best) { R.bite = { o: best, t: 0, n: 0, need: 6 + ((Math.random() * 7) | 0) }; $('center').textContent = 'CROQUÉ ! SPAM F !'; sfx('bat'); R.shake = 0.5; impactFrame(false); }
      else flashNote('MORSURE… dans le vide');
    }
    else if (k === 'liane') { R.abCd = t + 0.9; fireVine(); }
    else if (k === 'oiseau') flap();
    return true;
  }
  var VINE_R = 16;
  function vineTarget() { // camera aim + a generous cone toward players, short reach
    var R = game.race, rig = R.rig, h = rig.fistPosition(), dir = aimDir(), origin = new THREE.Vector3(h.x, h.y + 0.2, h.z), best = null, bs = 1e9, pt = null;
    others(R).forEach(function (o) { var q = o.rig.chestPosition(), v = new THREE.Vector3(q.x - origin.x, q.y - origin.y, q.z - origin.z), tt = v.dot(dir); if (tt < 1 || tt > VINE_R) return; var off = v.clone().addScaledVector(dir, -tt).length(), sc = off / (0.8 + tt * 0.2); if (sc < 1 && sc + tt * 0.01 < bs) { bs = sc + tt * 0.01; best = o; } });
    if (!best) { hookRay.set(origin, dir); hookRay.far = VINE_R; var hits = hookRay.intersectObjects(R.camBlockers, false); for (var i = 0; i < hits.length; i++) if (hits[i].distance > 1.2) { pt = hits[i].point.clone(); break; } }
    return { origin: origin, dir: dir, best: best, pt: pt };
  }
  function vineReticle(R, on) {
    if (!R._vr) { var m = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 24), new THREE.MeshBasicMaterial({ color: 0x3aff6a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false, depthWrite: false })); m.renderOrder = 999; R.ctx.scene.add(m); R._vr = m; }
    var m = R._vr; if (!on) { m.visible = false; return; }
    if (((R._vrN = (R._vrN || 0) + 1) % 3) !== 0 && m.visible) { m.lookAt(camera.position); return; }
    var VT = vineTarget(), q = VT.best ? VT.best.rig.chestPosition() : VT.pt;
    if (!q) { m.visible = false; return; }
    m.visible = true; m.position.set(q.x, q.y, q.z); m.lookAt(camera.position); var z = VT.best ? 1.6 + 0.2 * Math.sin(performance.now() / 80) : 1; m.scale.set(z, z, z); m.material.color.setHex(VT.best ? 0xff3a6a : 0x3aff6a);
  }
  function fireVine() {
    var R = game.race, rig = R.rig, VT = vineTarget(), origin = VT.origin, dir = VT.dir, best = VT.best, get = null;
    if (best) get = function () { return best.rig.chestPosition(); };
    else if (VT.pt) { var pt = VT.pt; get = function () { return pt; }; }
    sfx('hook');
    if (!get) { flashNote('LIANE… trop loin'); var miss = origin.clone().addScaledVector(dir, VINE_R); addRope(function () { return rig.fistPosition(); }, function () { return miss; }, 0.3, null, 0x3aa83a); return; }
    var p0 = get(), dur = Math.min(1.8, 0.6 + origin.distanceTo(new THREE.Vector3(p0.x, p0.y, p0.z)) / 20);
    R.hook = { pt: p0, get: get, t: 0, next: 0, dur: dur, vine: true, dir0: best ? null : (function () { var h = Math.hypot(dir.x, dir.z) || 1; return { x: dir.x / h, z: dir.z / h }; })() };
    addRope(function () { return rig.fistPosition(); }, get, dur, function () { return !R.hook; }, 0x3aa83a);
    if (best) { flashNote('LIANE SUR ' + (R.names[best.id] || '?') + ' !'); Net.send({ type: 'fx', ropeTo: best.id, dur: dur }); } else Net.send({ type: 'fx', rope: [p0.x, p0.y, p0.z], dur: dur });
  }
  function flap() { var R = game.race, v = R.rig.velocity(); R.rig.addVel(new CANNON.Vec3(0, 8.5 - v.y, 0)); R.rig.airT = Math.max(R.rig.airT || 0, 0.2); R.flapT = raceTime() + 0.25; sfx('flap'); var c = R.rig.chestPosition(); for (var i = 0; i < 4; i++) part(c, [0xff3a3a, 0x3a8aff, 0xffd23f][i % 3], 0.3, 0.5, { x: (Math.random() - 0.5) * 3, y: -2, z: (Math.random() - 0.5) * 3 }); }
  function superLand(ch) { // super jump landing: a little crater, voxel debris, knock the ones too close
    var R = game.race, p = R.rig.position(), rad = 2.2 + 1.6 * ch, g = { x: p.x, y: p.y - 0.85, z: p.z };
    var cr = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.75, 20), new THREE.MeshBasicMaterial({ color: 0x3a2a1a, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); cr.rotation.x = -Math.PI / 2; cr.position.set(g.x, g.y + 0.03, g.z); R.ctx.scene.add(cr);
    var lip = new THREE.Mesh(new THREE.RingGeometry(rad * 0.7, rad * 0.9, 20), new THREE.MeshBasicMaterial({ color: 0x8a6a4a, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide })); lip.rotation.x = -Math.PI / 2; lip.position.set(g.x, g.y + 0.05, g.z); R.ctx.scene.add(lip);
    var t0 = performance.now(); (function fade() { var k = (performance.now() - t0) / 4000; if (k >= 1 || !game.race) { R.ctx.scene.remove(cr); R.ctx.scene.remove(lip); cr.geometry.dispose(); lip.geometry.dispose(); return; } if (k > 0.6) { cr.material.opacity = 0.55 * (1 - k) / 0.4; lip.material.opacity = 0.6 * (1 - k) / 0.4; } requestAnimationFrame(fade); })();
    for (var i = 0; i < 14 + ch * 12; i++) { var a = Math.random() * 6.283, sp = 3 + Math.random() * 4; part({ x: g.x + Math.sin(a) * 0.6, y: g.y + 0.2, z: g.z + Math.cos(a) * 0.6 }, [0x8a6a4a, 0xc8a878, 0x5a4a3a][i % 3], 0.35, 0.9, { x: Math.sin(a) * sp, y: 4 + Math.random() * 4, z: Math.cos(a) * sp }); }
    spawnRing(g, 0x2bff88); sfx('boom'); R.shake = 0.35 + 0.35 * ch;
    others(R).forEach(function (o) { var q = o.rig.position(), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < rad && Math.abs(q.y - p.y) < 1.6) { var k2 = (1 - d / rad) * 0.6 + 0.4, inv = 1 / Math.max(d, 0.3); hitOther(o, { x: dx * inv * 9 * k2, y: 7 * k2, z: dz * inv * 9 * k2 }, 1.1); } });
    Net.send({ type: 'fx', crater: [g.x, g.y, g.z, rad] });
  }
  function debris(p, dir, cols, n, big) { // flying voxel chunks (visual only)
    var R = game.race, g = new THREE.BoxGeometry(1, 1, 1), list = [];
    for (var i = 0; i < n; i++) { var s2 = (big ? 0.3 : 0.15) + Math.random() * (big ? 0.35 : 0.15), m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: cols[i % cols.length] })); m.scale.setScalar(s2); m.position.set(p.x + (Math.random() - 0.5) * 1.2, p.y + (Math.random() - 0.3) * 1.2, p.z + (Math.random() - 0.5) * 1.2); R.ctx.scene.add(m);
      list.push({ m: m, vx: dir.x * (6 + Math.random() * 8) + (Math.random() - 0.5) * 7, vy: 3 + Math.random() * 7, vz: dir.z * (6 + Math.random() * 8) + (Math.random() - 0.5) * 7, rx: Math.random() * 10, ry: Math.random() * 10 }); }
    var t0 = performance.now(), last = t0; (function step() { var now = performance.now(), d = Math.min(0.05, (now - last) / 1000); last = now; var k = (now - t0) / 2200;
      list.forEach(function (o) { o.vy -= 22 * d; o.m.position.x += o.vx * d; o.m.position.y += o.vy * d; o.m.position.z += o.vz * d; if (o.m.position.y < p.y - 1.4) { o.m.position.y = p.y - 1.4; o.vy *= -0.3; o.vx *= 0.7; o.vz *= 0.7; } o.m.rotation.x += o.rx * d; o.m.rotation.y += o.ry * d; if (k > 0.7) o.m.scale.multiplyScalar(0.94); });
      if (k >= 1 || !game.race) { list.forEach(function (o) { R.ctx.scene.remove(o.m); o.m.material.dispose(); }); g.dispose(); return; } requestAnimationFrame(step); })();
  }
  function smashBreak(id, dir, send) {
    var R = game.race; if (!R.lvl.breakIt) return; var gone = R.lvl.breakIt(id); if (!gone || !gone.length) return;
    gone.forEach(function (o) { var i = R.camBlockers.indexOf(o.m); if (i >= 0) R.camBlockers.splice(i, 1); debris(o, dir, [o.col, 0x8a5a2a, 0xf0d49a], 7, true); });
    sfx('boom'); sfx('bat'); R.shake = Math.max(R.shake || 0, 0.7); impactFrame(true); if (window.adPop) adPop('CRAAAC !');
    if (send) Net.send({ type: 'fx', brk: id, d: [dir.x, dir.z] });
  }
  function wallSmash(c, dir) { if (window.Destruct) Destruct.blast(c.x + dir.x * 1.3, c.y, c.z + dir.z * 1.3, 2.8, 15, { maxVol: 45 }); // charge into a solid wall: it cracks, chunks fly, you bounce off
    var p = { x: c.x + dir.x * 0.9, y: c.y, z: c.z + dir.z * 0.9 };
    debris(p, { x: -dir.x * 0.6, z: -dir.z * 0.6 }, [0x9a9a9a, 0x6a6a6a, 0xc8b89a], 16, false);
    var R = game.race, cr = new THREE.Mesh(new THREE.CircleGeometry(1.1, 7), new THREE.MeshBasicMaterial({ color: 0x2a2420, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); cr.position.set(c.x + dir.x * 0.45, c.y, c.z + dir.z * 0.45); cr.lookAt(c.x, c.y, c.z); R.ctx.scene.add(cr);
    setTimeout(function () { R.ctx.scene.remove(cr); cr.geometry.dispose(); }, 4000);
    sfx('boom'); sfx('knock'); R.shake = 0.9; impactFrame(true); flashNote('BOUM ! LE MUR EN PREND UN COUP');
    Net.send({ type: 'fx', crater: [p.x, p.y - 0.8, p.z, 1] });
  }
  function groundSmash(p, dir) { if (window.Destruct) Destruct.blast(p.x + dir.x, p.y - 0.4, p.z + dir.z, 2.4, 9, { maxVol: 6 }); var g = { x: p.x, y: p.y - 0.85, z: p.z }; debris(g, { x: dir.x * 0.4, z: dir.z * 0.4 }, [0x8a6a4a, 0xc8a878, 0x5a4a3a], 12, false); spawnRing(g, 0xff3a1a); sfx('boom'); game.race.shake = 0.5; }
  function abilityStep(dt) {
    var R = game.race; if (!R || R.mode !== 'race' || R.spec || raceTime() < 0) return; var rig = R.rig, t = raceTime();
    var v = rig.velocity(), f = rig.forward(), c = rig.chestPosition();
    vineReticle(R, powOn('liane'));
    if (R.sjAir && t - R.sjAir.t0 > 0.3 && rig.grounded) { var SJ = R.sjAir; R.sjAir = null; superLand(SJ.c); if (window.playSnd) playSnd('land', 1); }
    if (R.sjAir && rig.knocked > 0) R.sjAir = null;
    if (R.charge && R.charge.wind > 0) { var CW = R.charge; CW.wind -= dt; rig.freezeT = Math.max(rig.freezeT || 0, 0.05); if (R.auras[Net.id] && R.auras[Net.id].k === 'muscle') R.auras[Net.id].swell = t + 0.1; else R.auras[Net.id] = { k: 'charge', until: t + 0.1 };
      var fp = rig.position(); if (Math.random() < 0.8) { var aa = Math.random() * 6.283; part({ x: fp.x + Math.sin(aa) * 1.6, y: fp.y - 0.7, z: fp.z + Math.cos(aa) * 1.6 }, 0xff3a1a, 0.35, 0.3, { x: -Math.sin(aa) * 5, y: 1.5, z: -Math.cos(aa) * 5 }, true); }
      R.shake = Math.max(R.shake || 0, 0.15); if (CW.wind <= 0) { sfx('boom'); R.shake = 0.6; impactFrame(false); flashNote('CHARGE !!!'); spawnRing({ x: fp.x, y: fp.y - 0.85, z: fp.z }, 0xff3a1a); } }
    else if (R.charge) { var C = R.charge; C.t += dt; var sp = Math.min(28, 14 + C.t * 10);
      // one long, heavy charge: the direction only turns slowly toward where you steer
      var ca = Math.atan2(C.dir.x, C.dir.z), ta = Math.atan2(f.x, f.z), dA = Math.atan2(Math.sin(ta - ca), Math.cos(ta - ca)); ca += Math.max(-0.8 * dt, Math.min(0.8 * dt, dA)); C.dir.x = Math.sin(ca); C.dir.z = Math.cos(ca); var cf = C.dir;
      rig.addVel(new CANNON.Vec3((cf.x * sp - v.x) * 0.55, 0, (cf.z * sp - v.z) * 0.55)); rig.yaw = ca;
      if (Math.random() < 0.7) part({ x: c.x, y: c.y - 0.8, z: c.z }, 0x8a5a3a, 0.6, 0.5, { x: -cf.x * 4, y: 1, z: -cf.z * 4 });
      if (!rig.grounded) C.air = true; else if (C.air) { C.air = false; groundSmash(rig.position(), cf); }
      var BR = R.lvl.breakables; if (BR) for (var bi = 0; bi < BR.length; bi++) { var Bk = BR[bi]; if (Bk.broken) continue; var bx = c.x + cf.x * 0.9 - Bk.x, bz = c.z + cf.z * 0.9 - Bk.z; if (bx * bx + bz * bz < (Bk.r + 0.7) * (Bk.r + 0.7) && Math.abs(c.y - Bk.y) < Bk.h + 1.2) { smashBreak(Bk.id, cf, true); C.t = Math.max(0, C.t - 0.25); } }
      if (C.t > 0.3 && (v.x * cf.x + v.z * cf.z) < sp * 0.3) { wallSmash(c, cf); R.charge = null; R.chargesLeft = (R.chargesLeft == null ? 2 : R.chargesLeft) - 1; R.abCd = R.chargesLeft > 0 ? t + 1.5 : t + 999; rig.applyHit(new CANNON.Vec3(-cf.x * 7, 6, -cf.z * 7), 1.4); }
      others(R).forEach(function (o) { if (C.hit[o.id]) return; var q = o.rig.position(), d = Math.hypot(q.x - c.x, q.z - c.z); if (d < 1.9 && Math.abs(q.y - c.y) < 1.8) { C.hit[o.id] = 1; var sd = ((q.x - c.x) * -f.z + (q.z - c.z) * f.x) > 0 ? 1 : -1; hitOther(o, { x: f.x * 16 - f.z * sd * 9, y: 10, z: f.z * 16 + f.x * sd * 9 }, 2.2); sfx('boom'); R.shake = 0.6; impactFrame(false); } });
      if (R.charge && (C.t > C.dur || rig.knocked > 0)) { R.charge = null; R.chargesLeft = (R.chargesLeft == null ? 2 : R.chargesLeft) - 1; R.abCd = R.chargesLeft > 0 ? t + 1.5 : t + 999; } }
    if (R.dash) { var D = R.dash; D.t += dt; rig.addVel(new CANNON.Vec3((f.x * 24 - v.x) * 0.6, 0, (f.z * 24 - v.z) * 0.6));
      for (var i = 0; i < 3; i++) part({ x: c.x + (Math.random() - 0.5) * 0.6, y: c.y + (Math.random() - 0.5) * 0.8, z: c.z + (Math.random() - 0.5) * 0.6 }, [0xffffff, 0xffd23f, 0x3ae0ff][i], 0.35, 0.4, { x: (Math.random() - 0.5) * 3, y: (Math.random() - 0.5) * 3, z: (Math.random() - 0.5) * 3 });
      if ((D.g = (D.g || 0) + dt) > 0.04) { D.g = 0; ghost(rig, Math.random() < 0.5 ? 0xffd23f : 0x9ff4ff); }
      others(R).forEach(function (o) { if (D.hit[o.id]) return; var q = o.rig.chestPosition(), d = Math.hypot(q.x - c.x, q.z - c.z); if (d < 1.8 && Math.abs(q.y - c.y) < 1.6) { D.hit[o.id] = 1; freezeOther(o, 0.5); spawnRing(q, 0x9ff4ff); spawnPop(q, 0xffffff); sfx('hit'); flashNote('IMMOBILISÉ : ' + (R.names[o.id] || '?')); } });
      if (D.t > 0.3) R.dash = null; }
    if (R.bite) { var B = R.bite, bq = rig.headPosition(); B.t += dt; B.o.rig.respawn({ x: bq.x + f.x * 1.0, y: bq.y - 0.5, z: bq.z + f.z * 1.0 }, Math.atan2(-f.x, -f.z));
      if (B.t > 1.8) { R.bite = null; if (B.n >= B.need) { hitOther(B.o, { x: f.x * 14 + (Math.random() - 0.5) * 6, y: 15, z: f.z * 14 }, 3); $('center').textContent = 'CLASH GAGNÉ ! ' + B.n + ' / ' + B.need; sfx('finish'); impactFrame(true); R.shake = 0.8; } else { $('center').textContent = 'IL S\'ÉCHAPPE… ' + B.n + ' / ' + B.need; rig.applyHit(new CANNON.Vec3(-f.x * 8, 8, -f.z * 8), 1.6); sfx('buzzer'); }
        setTimeout(function () { if (/CLASH GAGNÉ|ÉCHAPPE/.test($('center').textContent)) $('center').textContent = ''; }, 1400); } }
    if (powOn('oiseau')) { var fw = { x: Math.sin(camYaw + Math.PI), z: Math.cos(camYaw + Math.PI) }; rig.addVel(new CANNON.Vec3((fw.x * 10 - v.x) * 0.15, v.y < -8 ? (-8 - v.y) : 0, (fw.z * 10 - v.z) * 0.15)); rig.faceYaw = Math.atan2(fw.x, fw.z); R._bird = true;
      if (v.y < -2.5 && !(R.peckT > t)) others(R).forEach(function (o) { if (R.peckT > t) return; var q = o.rig.headPosition(), p = rig.position(), dx = q.x - p.x, dz = q.z - p.z; if (Math.hypot(dx, dz) < 1.7 && p.y - q.y > -0.6 && p.y - q.y < 2.6) { R.peckT = t + 0.5; var a = Math.random() * 6.283; hitOther(o, { x: Math.cos(a) * 15, y: 13, z: Math.sin(a) * 15 }, 2.4); sfx('piaf'); spawnPop(q, 0xffd23f); spawnRing(q, 0xff3a3a); rig.addVel(new CANNON.Vec3(0, 9 - v.y, 0)); flashNote('PIAF !'); } }); }
    else if (R._bird) { R._bird = false; rig.faceYaw = null; }
  }
  // god power ready: multicolour fire aura + burning eyes
  function godFire(rg, on, t, tick) {
    var R = game.race;
    if (!on) { if (rg._eyes) { rg._eyes.forEach(function (e) { if (e.parent) e.parent.remove(e); }); rg._eyes = null; } return; }
    var h = rg.headPosition(), f = rg.forward ? rg.forward() : { x: 0, z: 1 }, hue = (t * 0.6) % 1, sx = -f.z, sz = f.x;
    if (!rg._eyes) rg._eyes = [0, 1].map(function () { var s = glowSprite(0xffffff, 0.4); s.material = s.material.clone(); R.ctx.scene.add(s); return s; });
    rg._eyes.forEach(function (e, i) { var sd = i ? 1 : -1; e.position.set(h.x + f.x * 0.22 + sx * 0.1 * sd, h.y + 0.05, h.z + f.z * 0.22 + sz * 0.1 * sd); e.material.color.setHSL((hue + i * 0.12) % 1, 1, 0.6); var sc = 0.32 + 0.1 * Math.sin(t * 30 + i); e.scale.set(sc, sc * 1.3, 1); });
    if (tick) { var p = rg.position(); for (var j = 0; j < 3; j++) part({ x: p.x + (Math.random() - 0.5) * 0.8, y: p.y - 0.7 + Math.random() * 1.9, z: p.z + (Math.random() - 0.5) * 0.8 }, new THREE.Color().setHSL((hue + j * 0.33) % 1, 1, 0.55).getHex(), 0.5, 0.5, { x: (Math.random() - 0.5) * 0.8, y: 2.5 + Math.random() * 2, z: (Math.random() - 0.5) * 0.8 });
      part({ x: h.x + f.x * 0.22, y: h.y + 0.1, z: h.z + f.z * 0.22 }, new THREE.Color().setHSL(hue, 1, 0.6).getHex(), 0.22, 0.35, { x: 0, y: 1.6, z: 0 }); }
  }
  // costumes for the transformations (wolf head + tail, giant parrot)
  function costume(rg, k) {
    var g = new THREE.Group(), L = function (c, e) { return new THREE.MeshLambertMaterial({ color: c, emissive: e || 0 }); };
    function bx(p, w, h, d, x, y, z, m) { var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); p.add(b); return b; }
    if (k === 'loup') { var fur = L(0x6a5e54), dark = L(0x3a322c), head = new THREE.Group(); g.add(head); g.userData.head = head;
      bx(head, 0.52, 0.46, 0.5, 0, 0.05, 0, fur); var snout = bx(head, 0.28, 0.2, 0.36, 0, -0.02, 0.4, fur); bx(head, 0.1, 0.08, 0.06, 0, 0.06, 0.6, L(0x111111));
      var jaw = new THREE.Group(); jaw.position.set(0, -0.12, 0.25); head.add(jaw); bx(jaw, 0.26, 0.08, 0.34, 0, 0, 0.14, dark); g.userData.jaw = jaw;
      for (var tt = 0; tt < 4; tt++) bx(jaw, 0.04, 0.06, 0.04, -0.09 + tt * 0.06, 0.06, 0.28, L(0xffffff));
      [-1, 1].forEach(function (s) { var e = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 4), fur); e.position.set(s * 0.17, 0.38, -0.05); head.add(e); bx(head, 0.07, 0.07, 0.02, s * 0.12, 0.13, 0.26, L(0xffe23a, 0xaa8800)); });
      var tail = new THREE.Group(); g.add(tail); g.userData.tail = tail; bx(tail, 0.18, 0.18, 0.7, 0, 0, -0.35, fur); bx(tail, 0.2, 0.2, 0.2, 0, 0.02, -0.75, L(0xe8e0d8)); }
    else { var red = L(0xff2a2a), blue = L(0x2a6aff), yel = L(0xffd23f), body = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 10), red); body.scale.set(0.9, 1, 1.25); g.add(body);
      var hd = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), red); hd.position.set(0, 0.55, 0.45); g.add(hd);
      var beak = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.4, 8), L(0xffe8a0)); beak.rotation.x = Math.PI / 2 + 0.5; beak.position.set(0, 0.45, 0.88); g.add(beak);
      [-1, 1].forEach(function (s) { bx(g, 0.02, 0.14, 0.14, s * 0.3, 0.65, 0.62, L(0xffffff)); bx(g, 0.03, 0.07, 0.07, s * 0.31, 0.66, 0.66, L(0x111111)); });
      var wings = [-1, 1].map(function (s) { var w = new THREE.Group(); w.position.set(s * 0.45, 0.2, 0); g.add(w); bx(w, 1.2, 0.08, 0.7, s * 0.6, 0, 0, blue); bx(w, 0.7, 0.09, 0.4, s * 0.95, -0.01, -0.12, yel); w.userData.s = s; return w; }); g.userData.wings = wings;
      bx(g, 0.3, 0.08, 1.0, 0, -0.1, -0.95, blue).rotation.x = -0.3; bx(g, 0.2, 0.1, 0.7, 0, -0.05, -0.9, yel).rotation.x = -0.4;
      g.scale.set(1.35, 1.35, 1.35); }
    game.race.ctx.scene.add(g); rg._costume = g; rg._costK = k; return g;
  }
  function wearCostume(rg, k, t) {
    if (rg._costume && rg._costK !== k) { if (rg._costume.parent) rg._costume.parent.remove(rg._costume); rg._costume = null; }
    var g = rg._costume || costume(rg, k), f = rg.forward ? rg.forward() : { x: 0, z: 1 }, yaw = Math.atan2(f.x, f.z), R = game.race;
    if (k === 'loup') { var h = rg.headPosition(), p = rg.position(); g.position.set(0, 0, 0); g.userData.head.position.set(h.x, h.y, h.z); g.userData.head.rotation.y = yaw; g.userData.tail.position.set(p.x - f.x * 0.25, p.y + 0.05, p.z - f.z * 0.25); g.userData.tail.rotation.set(-0.5 + Math.sin(t * 9) * 0.15, yaw + Math.sin(t * 7) * 0.4, 0, 'YXZ');
      var bite = rg === R.rig && (R.bite || R.biteAnim > raceTime()); g.userData.jaw.rotation.x = bite ? 0.5 + 0.4 * Math.sin(t * 30) : 0.1; }
    else { var c = rg.chestPosition(); g.position.set(c.x, c.y - 0.1, c.z); g.rotation.y = yaw; var fl = rg === R.rig && R.flapT > raceTime() ? 1 : 0.35; g.userData.wings.forEach(function (w) { w.rotation.z = w.userData.s * Math.sin(t * (fl > 0.5 ? 30 : 8)) * 0.7 * fl; }); rg.meshes.forEach(function (m) { m.visible = false; }); }
  }
  function dropCostume(rg) { if (rg._costume) { if (rg._costume.parent) rg._costume.parent.remove(rg._costume); rg._costume = null; } rg.meshes.forEach(function (m) { m.visible = true; }); }
  // god power: caster cinematic + the others get a small live window
  function godCamera(cam) {
    var R = game.race, G = R && R.godCam; if (!G) return false;
    var k = (performance.now() - G.t0) / 1900; if (k > 1) { R.godCam = null; return false; }
    var c = R.rig.chestPosition(), ang = camYaw + 0.6 + k * Math.PI * 1.3, r = 3.4 - k * 1.0, e = k * k * (3 - 2 * k);
    cam.position.set(c.x + Math.sin(ang) * r, c.y - 0.3 + e * 2.2, c.z + Math.cos(ang) * r); cam.lookAt(c.x, c.y + 0.4, c.z);
    return true;
  }
  var _gsz = new THREE.Vector2();
  function renderGodWin() {
    var R = game.race, W = R && R.godWin; if (!W) return;
    var k = (performance.now() - W.t0) / 3400; if (k > 1) { R.godWin = null; $('godWin').classList.remove('on'); return; }
    var rg = rigOf(W.from); if (!rg) return;
    var el = $('godWinView'), r = el.getBoundingClientRect(), cv = renderer.domElement.getBoundingClientRect(); if (r.width < 4) return;
    var c = rg.chestPosition(), ang = (W.yaw || 0) + k * 3.2, cam2 = W.cam || (W.cam = new THREE.PerspectiveCamera(42, r.width / r.height, 0.1, 400));
    cam2.position.set(c.x + Math.sin(ang) * (4.2 - k), c.y + 0.6 + k * 1.6, c.z + Math.cos(ang) * (4.2 - k)); cam2.lookAt(c.x, c.y + 0.3, c.z);
    var x = r.left - cv.left, y = cv.bottom - r.bottom;
    renderer.getSize(_gsz); renderer.setScissorTest(true); renderer.setScissor(x, y, r.width, r.height); renderer.setViewport(x, y, r.width, r.height);
    renderer.render(R.ctx.scene, cam2); renderer.setScissorTest(false); renderer.setViewport(0, 0, _gsz.x, _gsz.y);
  }
  function routePt(u) { var R = game.race, rt = R._rt || R.lvl.route || []; var i = Math.max(0, Math.min(rt.length - 2, Math.floor(u))), f = Math.max(0, Math.min(1, u - i)), a = rt[i], b = rt[i + 1] || a; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f - 2, z: a.z + (b.z - a.z) * f }; }
  function godHitAll(from, x, y, z, r, fn) { // fn(dx,dz,d) -> impulse; local rig + (host) bots
    var R = game.race, hit = false; if (window.Destruct) Destruct.blast(x, y, z, Math.max(4, r * 0.7), 17, { maxVol: 90, maxN: 18 });
    function tryRig(rg, isMe) { if (!rg) return; var q = rg.position(), dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz); if (d < r && Math.abs(q.y - y) < 5) { var v = fn(dx, dz, d); v = { x: v.x * 1.3, y: v.y * 1.2, z: v.z * 1.3 }; rg.applyHit(isMe ? v : new CANNON.Vec3(v.x, v.y, v.z), 2.2); hit = true; if (isMe) { impactFrame(true); R.shake = 1.1; flashNote(GODS[R._godK || 'lance'].name + ' !! (revanche dans 2 s)'); sfx('knock'); R.revengeT = raceTime() + 4.7; } } }
    if (from !== Net.id && !R.rig.mods.shield && !(R._godHitT > raceTime())) { var w0 = hit; tryRig(R.rig, true); if (hit) R._godHitT = raceTime() + 4; hit = hit || w0; }
    if ((game.solo || Net.isHost) && R.botsInit && window.Bots) Bots.list().forEach(function (b) { if (b.id !== from && !(b._godHit > raceTime())) { var was = hit; hit = false; tryRig(b.rig, false); if (hit) b._godHit = raceTime() + 1.2; hit = hit || was; } });
    if (window.Sandbox && Sandbox.mobs) Sandbox.mobs(true).forEach(function (mb) { var was = hit; hit = false; tryRig(mb.rig, false); if (hit) Sandbox.hurtMob(mb, { x: 0, z: 0 }, 8); hit = hit || was; });
    return hit;
  }
  function spawnGod(from, m) {
    var R = game.race; if (!R) return;
    var G = GODS[m.k]; if (!G) return;
    if (!m._c) { m._c = 1; m.at += castT(m.k) - 0.35; } startCast(from, m);
    R.gods = R.gods || []; R._godK = m.k;
     setTimeout(function () { if ($('center').textContent.indexOf('POUVOIR') === 0) $('center').textContent = ''; }, 1500);
    if (!m.quiet) { sfx('airhorn'); sfx('boom'); impactFrame(false);
      var gf = $('godFx'); gf.style.setProperty('--gc', '#' + ('00000' + G.c.toString(16)).slice(-6)); gf.className = 'other'; void gf.offsetWidth; gf.classList.add('on'); clearTimeout(gf._t); gf._t = setTimeout(function () { gf.classList.remove('on'); }, 2000);
      if (from === Net.id) { R.godFov = performance.now(); }
      // world shockwave: a huge ring rolling out over the ground
      var sw = new THREE.Mesh(new THREE.RingGeometry(0.8, 2, 48), new THREE.MeshBasicMaterial({ color: G.c, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); sw.rotation.x = -Math.PI / 2; sw.position.set(m.x, m.y - 0.6, m.z); R.ctx.scene.add(sw);
      var sw0 = performance.now(); (function swa() { var k = (performance.now() - sw0) / 1100; if (k >= 1 || !game.race) { R.ctx.scene.remove(sw); sw.geometry.dispose(); return; } sw.scale.setScalar(1 + k * 16); sw.material.opacity = 0.9 * (1 - k); requestAnimationFrame(swa); })(); }
    sfx('riser'); R.shake = Math.max(R.shake || 0, m.quiet ? 0.2 : from === Net.id ? 1.1 : 0.6);
    // activation: anime cut-in band + a light pillar and spinning rings around the caster
    if (!m.nowin) { var gw = $('godWin'); gw.querySelector('.gwName').textContent = R.names[from] || '?'; gw.querySelector('.gwPow').textContent = G.name; gw.style.setProperty('--gc', '#' + ('00000' + G.c.toString(16)).slice(-6)); gw.classList.remove('on'); void gw.offsetWidth; gw.classList.add('on'); R.godWin = { from: from, t0: performance.now(), yaw: m.yaw }; }
    var cut = $('godCut'); if (from !== Net.id || true) cut = { style: { setProperty: function () { } }, classList: { remove: function () { }, add: function () { } } }; cut.innerHTML = '<span>' + esc(R.names[from] || '') + '</span><b>' + G.name + '</b>'; cut.style.setProperty('--gc', '#' + ('00000' + G.c.toString(16)).slice(-6)); cut.classList.remove('on'); void cut.offsetWidth; cut.classList.add('on');
    var pil = new THREE.Mesh(new THREE.CylinderGeometry(m.quiet ? 1.2 : 2.2, m.quiet ? 1.6 : 3, m.quiet ? 40 : 90, 16, 1, true), new THREE.MeshBasicMaterial({ color: G.c, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    pil.position.set(m.x, m.y + (m.quiet ? 19 : 44), m.z); R.ctx.scene.add(pil);
    var rgs = [0, 1, 2].map(function (i) { var r = new THREE.Mesh(new THREE.TorusGeometry(1.4 + i * 0.5, 0.08, 6, 30), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffffff : G.c, transparent: true, opacity: 0.9, depthWrite: false })); r.rotation.x = Math.PI / 2; R.ctx.scene.add(r); return r; });
    var t0a = performance.now(); (function anim() { var k = (performance.now() - t0a) / 900; if (k >= 1 || !game.race) { R.ctx.scene.remove(pil); rgs.forEach(function (r) { R.ctx.scene.remove(r); r.geometry.dispose(); }); pil.geometry.dispose(); return; }
      pil.material.opacity = 0.5 * (1 - k); pil.scale.set(1 + k * 1.5, 1, 1 + k * 1.5);
      rgs.forEach(function (r, i) { r.position.set(m.x, m.y - 0.8 + k * (2.5 + i), m.z); r.rotation.z = k * 12 * (i % 2 ? -1 : 1); r.material.opacity = 0.9 * (1 - k); r.scale.setScalar(1 + k * (1 + i)); });
      if (Math.random() < 0.7) part({ x: m.x + (Math.random() - 0.5) * 2, y: m.y - 0.5, z: m.z + (Math.random() - 0.5) * 2 }, G.c, 0.5, 0.8, { x: 0, y: 8, z: 0 });
      requestAnimationFrame(anim); })();
    if (from === Net.id && R.rig.addVel) R.rig.addVel(new CANNON.Vec3(0, 7, 0));
    var o = { k: m.k, m: m, from: from, t0: raceTime(), meshes: [], hitIds: {} };
    function add(mesh) { R.ctx.scene.add(mesh); o.meshes.push(mesh); return mesh; }
    var mat = function (c, op) { return new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op == null ? 0.9 : op, depthWrite: false }); };
    if (m.k === 'lance') { o.spear = add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.05, 7, 8), mat(0xffffff, 1))); o.glow = add(glowSprite(0xfff27a, 9)); }
    if (m.k === 'vent') { o.rings = []; for (var i = 0; i < 6; i++) o.rings.push(add(new THREE.Mesh(new THREE.TorusGeometry(3 + i * 0.6, 0.25, 6, 28), mat(0x3aff7a, 0.55)))); }
    if (m.k === 'poing') { var fist = new THREE.Group(), fm = new THREE.MeshLambertMaterial({ color: 0xffd0a8, emissive: 0xff4f3a, emissiveIntensity: 0.35 });
      var palm = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.6, 3.4), fm); fist.add(palm); for (var f = 0; f < 4; f++) { var fg = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.1, 1.4), fm); fg.position.set(-1.5 + f * 1.0, 0.6, 2.2); fist.add(fg); }
      var th = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 2), fm); th.position.set(-2.4, -0.8, 1); fist.add(th); var cuff = new THREE.Mesh(new THREE.BoxGeometry(4.6, 4, 1), new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0xffa000, emissiveIntensity: 0.5 })); cuff.position.z = -2.2; fist.add(cuff);
      o.fist = add(fist); o.glow = add(glowSprite(0xff4f3a, 10)); }
    if (m.k === 'roche' || m.k === 'jungle') o.spikes = [];
    if (m.k === 'meute') { o.wolves = []; for (var w = 0; w < 6; w++) { var wg = new THREE.Group(), wm = mat(0x7ae8ff, 0.7); [[0.5, 0.5, 1.3, 0, 0.9, 0], [0.42, 0.4, 0.5, 0, 1.25, 0.75], [0.2, 0.18, 0.3, 0, 1.15, 1.1], [0.12, 0.5, 0.12, -0.18, 0.4, 0.45], [0.12, 0.5, 0.12, 0.18, 0.4, 0.45], [0.12, 0.5, 0.12, -0.18, 0.4, -0.45], [0.12, 0.5, 0.12, 0.18, 0.4, -0.45], [0.14, 0.14, 0.7, 0, 1.1, -0.9]].forEach(function (q) { var b = new THREE.Mesh(new THREE.BoxGeometry(q[0], q[1], q[2]), wm); b.position.set(q[3], q[4], q[5]); wg.add(b); }); wg.scale.setScalar(1.6); wg.userData.off = (w - 2.5) * 1.3; wg.userData.ph = w * 0.4; o.wolves.push(add(wg)); } sfx('howl'); }
    if (m.k === 'nuee') { o.birds = []; for (var nb = 0; nb < 22; nb++) { var bg = new THREE.Group(), bc = [0xff3a3a, 0x3a8aff, 0xffd23f, 0x3ad84a][nb % 4]; var bb = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 0.6), new THREE.MeshLambertMaterial({ color: bc })); bg.add(bb); [-1, 1].forEach(function (sd) { var wgg = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.3), new THREE.MeshLambertMaterial({ color: bc })); wgg.position.x = sd * 0.4; wgg.userData.s = sd; bg.add(wgg); }); bg.scale.setScalar(1.4); bg.userData.ph = Math.random() * 6.28; bg.userData.r = 3 + Math.random() * 5; o.birds.push(add(bg)); } sfx('piaf'); }
    if (m.k === 'comete') { o.glow = add(glowSprite(0xff8a1a, 6)); if (from === Net.id) { R.auras[Net.id] = { k: 'launch', until: raceTime() + 3.4 }; Net.send({ type: 'fx', pow: 'launch', dur: 3.4 }); } }
    R.gods.push(o);
  }
  // ---- god power wind-up: you SEE the character summon it before it fires ----
  function castT(k) { return k === 'comete' ? 1.9 : 1.5; }
  var CASTP = { lance: 'throw', meute: 'throw', roche: 'ground', nuee: 'wave', jungle: 'spread', vent: 'spin', comete: 'curl', poing: 'fist' };
  function bmat(c, op) { return new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op == null ? 1 : op, depthWrite: false, blending: THREE.AdditiveBlending }); }
  function parrot(c) { var g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: c }); var b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.5), m); g.add(b); var h = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), m); h.position.set(0, 0.15, 0.3); g.add(h); var bk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.12), new THREE.MeshLambertMaterial({ color: 0x222222 })); bk.position.set(0, 0.1, 0.45); g.add(bk);
    [-1, 1].forEach(function (sd) { var w = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.3), m); w.position.x = sd * 0.38; w.userData.s = sd; g.add(w); }); return g; }
  function ghostChicken() { var g = new THREE.Group(), m = bmat(0x9ff4ff, 0.75); [[0.4, 0.34, 0.5, 0, 0, 0], [0.24, 0.26, 0.24, 0, 0.26, 0.24], [0.08, 0.08, 0.12, 0, 0.24, 0.42], [0.06, 0.14, 0.14, 0, 0.44, 0.24], [0.08, 0.3, 0.3, -0.24, 0.02, 0], [0.08, 0.3, 0.3, 0.24, 0.02, 0], [0.05, 0.25, 0.05, -0.1, -0.28, 0], [0.05, 0.25, 0.05, 0.1, -0.28, 0]].forEach(function (q) { var b = new THREE.Mesh(new THREE.BoxGeometry(q[0], q[1], q[2]), m); b.position.set(q[3], q[4], q[5]); g.add(b); }); g.add(glowSprite(0x7ae8ff, 1.4)); return g; }
  function startCast(from, m) {
    var R = game.race, rg = rigOf(from); if (!rg || !R) return; R.casts = R.casts || [];
    var C = { from: from, k: m.k, rg: rg, t0: raceTime(), at: m.at, objs: [], m: m, yaw: m.yaw || 0 }; R.casts.push(C);
    rg.castPose = { p: CASTP[m.k] || 'fist', u: 0 };
    function add(o) { R.ctx.scene.add(o); C.objs.push(o); return o; }
    if (m.k === 'lance') { C.bolt = add(new THREE.Group()); var bm = bmat(0xfff27a); for (var i = 0; i < 4; i++) { var seg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, 0.09), bm); seg.position.y = i * 0.36; seg.rotation.z = i % 2 ? 0.5 : -0.5; C.bolt.add(seg); } C.bolt.add(glowSprite(0xfff27a, 2.2)); sfx('zap'); }
    if (m.k === 'meute') { C.chick = add(ghostChicken()); sfx('piaf'); }
    if (m.k === 'nuee') { C.birds = []; for (var b = 0; b < 16; b++) { var pb = add(parrot([0xff3a3a, 0x3a8aff, 0xffd23f, 0x3ad84a][b % 4])); pb.userData.a = Math.random() * 6.28; pb.userData.h = Math.random() * 5.5; pb.userData.r0 = 14 + Math.random() * 8; C.birds.push(pb); } sfx('piaf'); }
    if (m.k === 'jungle') { C.vines = []; var vm = new THREE.MeshLambertMaterial({ color: 0x2f9a2f, emissive: 0x0a3a0a }); for (var v = 0; v < 34; v++) { var vb = add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), vm)); vb.visible = false; C.vines.push(vb); } }
    if (m.k === 'comete') { C.cracks = []; var cm = bmat(0xffb03a); ['torso', 'torso', 'torso', 'uArmL', 'uArmR', 'thighL', 'thighR', 'head', 'lArmL', 'lArmR', 'shinL', 'shinR'].forEach(function (n, i) { var mm = rg.meshes[Rig.P[n]]; if (!mm) return; var cr = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.03), cm); cr.position.set((Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.25, 0.17); cr.rotation.z = (Math.random() - 0.5) * 2; cr.visible = false; mm.add(cr); C.cracks.push(cr); }); sfx('riser'); }
    if (m.k === 'poing') { C.glow = add(glowSprite(0xff4f3a, 0.5)); }
  }
  function updateCasts(dt) {
    var R = game.race; if (!R || !R.casts || !R.casts.length) return; var t = raceTime(), now = performance.now() / 1000;
    for (var i = R.casts.length - 1; i >= 0; i--) {
      var C = R.casts[i], rg = C.rg, u = Math.max(0, Math.min(1, (t - C.t0) / Math.max(0.1, C.at - C.t0))); if (rg.castPose) rg.castPose.u = u;
      if (rg === R.rig) { R.rig.freezeT = Math.max(R.rig.freezeT || 0, 0.08); }
      var fs = rg.fists ? rg.fists() : [rg.chestPosition(), rg.chestPosition()], hR = fs[1], hL = fs[0], c = rg.chestPosition(), p = rg.position(), f = rg.forward ? rg.forward() : { x: Math.sin(C.yaw), z: Math.cos(C.yaw) };
      if (C.k === 'lance' && C.bolt) { C.bolt.position.set(hR.x, hR.y, hR.z); C.bolt.scale.setScalar(0.3 + u * 1.2); C.bolt.rotation.set(Math.random() * 0.3, now * 6, Math.random() * 0.3); if (Math.random() < 0.6) part({ x: hR.x, y: hR.y + 0.5, z: hR.z }, 0xfff27a, 0.25, 0.25, { x: (Math.random() - 0.5) * 6, y: (Math.random() - 0.5) * 6, z: (Math.random() - 0.5) * 6 }, true); if (u > 0.85) C.bolt.visible = false; }
      if (C.k === 'meute' && C.chick) { if (u < 0.85) { C.chick.position.set(hR.x, hR.y + 0.25, hR.z); C.chick.rotation.y = Math.atan2(f.x, f.z); } else { var k2 = (u - 0.85) / 0.15; C.chick.position.set(hR.x + f.x * k2 * 3, hR.y + 0.4 + k2 * 0.6, hR.z + f.z * k2 * 3); } }
      if (C.k === 'roche') { if (Math.random() < 0.5 + u) { var a = Math.random() * 6.28, rr = 0.3 + u * 1.8; part({ x: p.x + f.x * 0.8 + Math.sin(a) * rr, y: p.y - 0.8, z: p.z + f.z * 0.8 + Math.cos(a) * rr }, Math.random() < 0.5 ? 0x8a6a4a : 0x6a5a4a, 0.3, 0.5, { x: Math.sin(a) * 2, y: 2 + u * 3, z: Math.cos(a) * 2 }); } if (rg === R.rig) R.shake = Math.max(R.shake || 0, 0.12 + u * 0.25); }
      if (C.k === 'nuee' && C.birds) C.birds.forEach(function (b, j) { var d = b.userData, rr2 = d.r0 * (1 - u) + (1.4 + d.h * 0.25) * u, an = d.a + now * (2 + u * 5); b.position.set(p.x + Math.sin(an) * rr2, p.y - 0.5 + d.h * u + (1 - u) * 6, p.z + Math.cos(an) * rr2); b.rotation.y = an + Math.PI / 2; b.children.forEach(function (w) { if (w.userData.s) w.rotation.z = w.userData.s * Math.sin(now * 30 + j) * 0.8; }); });
      if (C.k === 'jungle' && C.vines) { var nv = Math.floor(u * C.vines.length); C.vines.forEach(function (vb, j) { vb.visible = j < nv; var hy = -0.9 + j * 0.065, an2 = j * 0.75 + now * 1.5; vb.position.set(p.x + Math.sin(an2) * 0.42, p.y + hy, p.z + Math.cos(an2) * 0.42); }); }
      if (C.k === 'vent') { [hL, hR].forEach(function (h) { part({ x: h.x, y: h.y, z: h.z }, 0x3aff7a, 0.3 + u * 0.3, 0.45, { x: -f.x * 2, y: 0.3, z: -f.z * 2 }, true); }); if (u > 0.8 && Math.random() < 0.5) part({ x: c.x + f.x, y: c.y, z: c.z + f.z }, 0xbaffd0, 0.6, 0.4, { x: f.x * 14, y: 0, z: f.z * 14 }, true); }
      if (C.k === 'comete') { var pul = 0.5 + 0.5 * Math.sin(now * 20); tintRig(rg, pul > 0.5 ? 0xff6a00 : 0x9a3aff, 0.3 + u * 0.7); if (C.cracks) C.cracks.forEach(function (cr, j) { cr.visible = u > j / C.cracks.length * 0.9; cr.scale.y = 1 + u * 1.5; });
        for (var q = 0; q < 2; q++) { var a3 = Math.random() * 6.28; part({ x: c.x + Math.sin(a3) * 1.6, y: c.y + (Math.random() - 0.5) * 1.6, z: c.z + Math.cos(a3) * 1.6 }, Math.random() < 0.5 ? 0xff6a00 : 0x9a3aff, 0.35, 0.35, { x: -Math.sin(a3) * 4, y: 0, z: -Math.cos(a3) * 4 }, true); } if (rg === R.rig) R.shake = Math.max(R.shake || 0, u * 0.3); }
      if (C.k === 'poing' && C.glow) { C.glow.position.set(hR.x, hR.y, hR.z); C.glow.scale.setScalar(0.5 + u * 3); }
      if (u >= 1) { finishCast(C); R.casts.splice(i, 1); }
    }
  }
  function finishCast(C) {
    var R = game.race, rg = C.rg; rg.castPose = null; sfx('boom'); if (rg === R.rig) { impactFrame(true); R.shake = 0.8; }
    var p = rg.position(), f = rg.forward ? rg.forward() : { x: 0, z: 1 };
    if (C.k === 'jungle' && C.vines) { C.vines.forEach(function (vb) { var a = Math.random() * 6.28; part({ x: vb.position.x, y: vb.position.y, z: vb.position.z }, 0x3ad84a, 0.4, 0.9, { x: Math.sin(a) * 12, y: 3 + Math.random() * 5, z: Math.cos(a) * 12 }); }); }
    if (C.k === 'roche') spawnRing({ x: p.x + f.x, y: p.y - 0.85, z: p.z + f.z }, 0x8a6a4a);
    if (C.k === 'comete') { var cr0 = C.cracks; setTimeout(function () { (cr0 || []).forEach(function (cr) { if (cr.parent) cr.parent.remove(cr); }); tintRig(rg, 0, 0); }, 3400); }
    var keep = [];
    if (C.k === 'meute' && C.chick) { keep.push(C.chick); var ch = C.chick, t0 = performance.now(), sp = { x: f.x * 13, y: 4, z: f.z * 13 }; (function fly() { var k = (performance.now() - t0) / 1000; if (k > 1.6 || !game.race) { R.ctx.scene.remove(ch); return; } sp.y -= 12 * 0.016; ch.position.x += sp.x * 0.016; ch.position.y = Math.max(p.y - 0.6, ch.position.y + sp.y * 0.016); ch.position.z += sp.z * 0.016; ch.rotation.x += 0.2; requestAnimationFrame(fly); })(); }
    if (C.k === 'nuee' && C.birds) { C.birds.forEach(function (b) { keep.push(b); }); R.tornados = R.tornados || []; R.tornados.push({ x: p.x, y: p.y - 0.9, z: p.z, birds: C.birds, t0: raceTime(), used: {} }); }
    C.objs.forEach(function (o) { if (keep.indexOf(o) < 0) R.ctx.scene.remove(o); });
  }
  function updateTornados(dt) { // parrot tornado: walk in, ride it up, get flung forward
    var R = game.race; if (!R || !R.tornados || !R.tornados.length) return; var t = raceTime(), now = performance.now() / 1000;
    R.tornados = R.tornados.filter(function (T) { var age = t - T.t0, k = age > 5 ? 1 - (age - 5) : 1;
      T.birds.forEach(function (b, j) { var d = b.userData, an = d.a + now * 7, rr = 1.2 + d.h * 0.3; b.position.set(T.x + Math.sin(an) * rr, T.y + d.h * 1.1 + Math.sin(now * 3 + j) * 0.2, T.z + Math.cos(an) * rr); b.rotation.y = an + Math.PI / 2; b.scale.setScalar(Math.max(0.01, k)); b.children.forEach(function (w) { if (w.userData.s) w.rotation.z = w.userData.s * Math.sin(now * 30 + j) * 0.8; }); });
      if (Math.random() < 0.4) part({ x: T.x + (Math.random() - 0.5) * 2, y: T.y + Math.random() * 6, z: T.z + (Math.random() - 0.5) * 2 }, 0xffffff, 0.25, 0.4, { x: 0, y: 3, z: 0 }, true);
      var me = R.rig, q = me.position(), dh = Math.hypot(q.x - T.x, q.z - T.z);
      if (age < 5 && dh < 2.2 && !T.used.me && q.y < T.y + 8) { var v = me.velocity(); me.addVel(new CANNON.Vec3((T.x - q.x) * 0.5 - v.x * 0.2, 9 - v.y * 0.5, (T.z - q.z) * 0.5 - v.z * 0.2)); if (q.y > T.y + 5.5) { T.used.me = 1; var yaw = camYaw + Math.PI; me.addVel(new CANNON.Vec3(Math.sin(yaw) * 24, 6, Math.cos(yaw) * 24)); sfx('piaf'); sfx('boing'); flashNote('PROPULSÉ PAR LES PERROQUETS !'); } }
      if (k <= 0) { T.birds.forEach(function (b) { R.ctx.scene.remove(b); }); return false; } return true; });
  }
  function updateGods(dt, t) {
    var R = game.race; if (!R || !R.gods || !R.gods.length) return;
    for (var gi = R.gods.length - 1; gi >= 0; gi--) {
      var o = R.gods[gi], m = o.m, e = t - m.at, done = false; R._rt = m.route || null;
      if (e < 0) continue;
      if (o.k === 'lance') { // flies along the route ahead, across the whole map
        var u = m.pr + e * 3.2, p = routePt(u), p2 = routePt(u + 0.15), yy = p.y + 1.6;
        o.spear.position.set(p.x, yy, p.z); o.spear.lookAt(p2.x, yy, p2.z); o.spear.rotateX(Math.PI / 2); o.glow.position.copy(o.spear.position);
        for (var q = 0; q < 3; q++) part({ x: p.x, y: yy, z: p.z }, q ? 0xfff27a : 0xffffff, 0.9, 0.5, { x: (Math.random() - 0.5) * 6, y: (Math.random() - 0.5) * 6, z: (Math.random() - 0.5) * 6 });
        if (godHitAll(o.from, p.x, yy - 1, p.z, 2.6, function (dx, dz, d) { var i = 1 / Math.max(d, 0.4); return { x: dx * i * 10, y: 16, z: dz * i * 10 }; })) { sfx('boom'); }
        if (u >= (R._rt || R.lvl.route || []).length - 1.2 || e > 9) done = true;
      } else if (o.k === 'roche') { // blades of rock burst out of the ground, row by row, ahead of the caster
        var rows = Math.min(28, Math.floor(e * 14));
        while (o.spikes.length < rows) { var j = o.spikes.length, pr = routePt(m.pr + 0.3 + j * 0.12), pn = routePt(m.pr + 0.4 + j * 0.12), ax = pn.z - pr.z, az = -(pn.x - pr.x), al = Math.hypot(ax, az) || 1;
          for (var s2 = -1; s2 <= 1; s2++) { var sx = pr.x + ax / al * s2 * 2.8 + (Math.random() - 0.5), sz = pr.z + az / al * s2 * 2.8 + (Math.random() - 0.5), h = 3 + Math.random() * 2.5;
            var sp = new THREE.Mesh(new THREE.ConeGeometry(0.9, h, 5), new THREE.MeshLambertMaterial({ color: 0x8a6a4a, emissive: 0x402010, flatShading: true })); sp.position.set(sx, pr.y - h / 2, sz); sp.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * 3, (Math.random() - 0.5) * 0.5); sp.userData = { y1: pr.y + h / 2 - 0.3, t: t }; R.ctx.scene.add(sp); o.meshes.push(sp); }
          if (j % 3 === 0) { R.shake = Math.max(R.shake || 0, 0.25); sfx('knock'); if (j === 0) impactFrame(false); }
          godHitAll(o.from, pr.x, pr.y, pr.z, 4.4, function () { return { x: (Math.random() - 0.5) * 6, y: 19, z: (Math.random() - 0.5) * 6 }; });
          o.spikes.push(j); }
        o.meshes.forEach(function (sp) { if (sp.userData.y1 != null) { var k2 = Math.min(1, (t - sp.userData.t) / 0.12); sp.position.y += (sp.userData.y1 - sp.position.y) * k2; } });
        if (e > 4.5) done = true;
      } else if (o.k === 'vent') { // a huge green gust rolls along the route and throws everyone sideways
        var u3 = m.pr + e * 1.6, c3 = routePt(u3), n3 = routePt(u3 + 0.2);
        o.rings.forEach(function (rg, i) { var b3 = routePt(u3 - i * 0.06); rg.position.set(b3.x, b3.y + 2.5, b3.z); rg.lookAt(n3.x, b3.y + 2.5, n3.z); rg.rotation.z = t * (4 + i); rg.material.opacity = 0.55 * (1 - i / 7); });
        for (var q3 = 0; q3 < 4; q3++) part({ x: c3.x + (Math.random() - 0.5) * 8, y: c3.y + Math.random() * 5, z: c3.z + (Math.random() - 0.5) * 8 }, 0x3aff7a, 0.6, 0.6, { x: (Math.random() - 0.5) * 12, y: 2, z: (Math.random() - 0.5) * 12 });
        var sxv = n3.z - c3.z, szv = -(n3.x - c3.x), sl = Math.hypot(sxv, szv) || 1;
        godHitAll(o.from, c3.x, c3.y, c3.z, 5.5, function () { var sd = Math.random() < 0.5 ? -1 : 1; return { x: sxv / sl * sd * 15, y: 10, z: szv / sl * sd * 15 }; });
        if (e > 6) done = true;
      } else if (o.k === 'poing') { // a giant fist that advances in front of the caster
        var dist = Math.min(30, e * 22), dx4 = Math.sin(m.yaw), dz4 = Math.cos(m.yaw), fx = m.x + dx4 * (3 + dist), fz = m.z + dz4 * (3 + dist), fy = m.y + 1.2;
        o.fist.position.set(fx, fy, fz); o.fist.rotation.y = m.yaw; o.glow.position.set(fx, fy, fz);
        if (Math.random() < 0.9) part({ x: fx, y: fy, z: fz }, 0xff4f3a, 1.2, 0.5, { x: -dx4 * 10, y: 1, z: -dz4 * 10 });
        if (godHitAll(o.from, fx, fy - 1, fz, 4.2, function () { return { x: dx4 * 24, y: 11, z: dz4 * 24 }; })) sfx('boom');
        if (e > 1.6) { var f2 = Math.max(0, 1 - (e - 1.6) / 0.4); o.fist.scale.setScalar(f2 + 0.01); }
        if (e > 2) done = true;
      }
      if (o.k === 'meute') { // spectral wolf pack sprinting down the course
        var uw = m.pr + e * 2.6;
        o.wolves.forEach(function (wg) { var a = routePt(uw + Math.sin(e * 2 + wg.userData.ph) * 0.15), b = routePt(uw + 0.3), sx = b.z - a.z, sz = -(b.x - a.x), sl = Math.hypot(sx, sz) || 1, ox = sx / sl * wg.userData.off, oz = sz / sl * wg.userData.off;
          wg.position.set(a.x + ox, a.y + 2 + Math.abs(Math.sin(e * 12 + wg.userData.ph)) * 0.6, a.z + oz); wg.lookAt(b.x + ox, wg.position.y, b.z + oz);
          if (Math.random() < 0.4) part(wg.position, 0x7ae8ff, 0.6, 0.5, { x: 0, y: 1, z: 0 });
          if (godHitAll(o.from, wg.position.x, wg.position.y - 1, wg.position.z, 1.9, function (dx, dz, d) { var i = 1 / Math.max(d, 0.4); return { x: dx * i * 9 + (b.x - a.x) * 4, y: 14, z: dz * i * 9 + (b.z - a.z) * 4 }; })) sfx('growl'); });
        if (e > 6 || uw >= (R._rt || R.lvl.route || []).length - 1) done = true;
      } else if (o.k === 'nuee') { // a swarm of parrots dive-bombing the course ahead
        var cn = routePt(m.pr + 1.5 + e * 1.7);
        o.birds.forEach(function (bg, i) { var a = e * 3 + bg.userData.ph, dive = Math.max(0, Math.sin(e * 2.2 + i)) * 4; bg.position.set(cn.x + Math.cos(a) * bg.userData.r, cn.y + 6 - dive, cn.z + Math.sin(a) * bg.userData.r); bg.rotation.y = -a; bg.children.forEach(function (c) { if (c.userData.s) c.rotation.z = c.userData.s * Math.sin(t * 30 + i) * 0.8; }); });
        if (Math.random() < 0.3) sfx('piaf');
        godHitAll(o.from, cn.x, cn.y + 2, cn.z, 7, function () { var a = Math.random() * 6.283; return { x: Math.cos(a) * 14, y: 14, z: Math.sin(a) * 14 }; });
        if (e > 5) done = true;
      } else if (o.k === 'jungle') { // giant vines burst out of the ground and whip everyone up
        var rows2 = Math.min(26, Math.floor(e * 12));
        while (o.spikes.length < rows2) { var j2 = o.spikes.length, pj = routePt(m.pr + 0.3 + j2 * 0.13), pn2 = routePt(m.pr + 0.4 + j2 * 0.13), ax2 = pn2.z - pj.z, az2 = -(pn2.x - pj.x), al2 = Math.hypot(ax2, az2) || 1;
          for (var s3 = -1; s3 <= 1; s3 += 2) { var vx = pj.x + ax2 / al2 * s3 * 3, vz = pj.z + az2 / al2 * s3 * 3, vg = new THREE.Group(), vm = new THREE.MeshLambertMaterial({ color: 0x2a9a3a, emissive: 0x0a3a10 });
            for (var sg = 0; sg < 6; sg++) { var seg = new THREE.Mesh(new THREE.CylinderGeometry(0.35 - sg * 0.04, 0.4 - sg * 0.04, 1.2, 7), vm); seg.position.set(-s3 * sg * sg * 0.06, sg * 1.1 + 0.6, 0); seg.rotation.z = s3 * sg * 0.12; vg.add(seg); if (sg % 2) { var lf = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.4), new THREE.MeshLambertMaterial({ color: 0x5ad84a })); lf.position.set(-s3 * sg * sg * 0.06 + 0.4, sg * 1.1 + 0.6, 0); vg.add(lf); } }
            vg.position.set(vx, pj.y - 6, vz); vg.rotation.y = Math.atan2(ax2, az2) + Math.PI / 2; vg.userData = { y1: pj.y, t: t }; R.ctx.scene.add(vg); o.meshes.push(vg); }
          if (j2 % 3 === 0) { R.shake = Math.max(R.shake || 0, 0.25); sfx('knock'); }
          godHitAll(o.from, pj.x, pj.y, pj.z, 4.6, function () { return { x: (Math.random() - 0.5) * 10, y: 20, z: (Math.random() - 0.5) * 10 }; });
          o.spikes.push(j2); }
        o.meshes.forEach(function (vg) { if (vg.userData.y1 != null) { var k5 = Math.min(1, (t - vg.userData.t) / 0.15); vg.position.y += (vg.userData.y1 - 0.4 - vg.position.y) * k5; vg.rotation.x = Math.sin(t * 6 + vg.position.x) * 0.15; } });
        if (e > 4.5) done = true;
      } else if (o.k === 'comete') { // the caster turns into a comet flying down the course
        var cr = rigOf(o.from); if (cr) { var cp = cr.position(); o.glow.position.set(cp.x, cp.y, cp.z);
          for (var q6 = 0; q6 < 3; q6++) part({ x: cp.x, y: cp.y, z: cp.z }, [0xff3a00, 0xffd23f, 0xffffff][q6], 0.9, 0.5, { x: (Math.random() - 0.5) * 4, y: (Math.random() - 0.5) * 4, z: (Math.random() - 0.5) * 4 });
          if (o.from === Net.id && e < 3) { var tg = routePt(m.pr + 0.5 + e * 4), cv2 = cr.velocity(), dxc = tg.x - cp.x, dyc = tg.y + 4.5 - cp.y, dzc = tg.z - cp.z, dc = Math.hypot(dxc, dyc, dzc) || 1, spd = 30; cr.addVel(new CANNON.Vec3(dxc / dc * spd - cv2.x, dyc / dc * spd - cv2.y + 0.4, dzc / dc * spd - cv2.z)); cr.airT = 0.2; }
          if (godHitAll(o.from, cp.x, cp.y - 1, cp.z, 3.2, function (dx, dz, d) { var i = 1 / Math.max(d, 0.4); return { x: dx * i * 16, y: 16, z: dz * i * 16 }; })) sfx('boom'); }
        if (e > 3.2) done = true;
      }
      if (done) { o.meshes.forEach(function (x) { R.ctx.scene.remove(x); if (x.geometry) x.geometry.dispose(); }); R.gods.splice(gi, 1); }
    }
  }
  function raceTime() { var R = game.race; return R ? (Net.now() - R.startAt) / 1000 : 0; }

  // ---------------- visual fx ----------------
  function spawnRing(pos, color) {
    var R = game.race; if (!R) return;
    var m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.15, 6, 24), new THREE.MeshBasicMaterial({ color: color, transparent: true }));
    m.rotation.x = Math.PI / 2; m.position.set(pos.x, pos.y, pos.z);
    R.ctx.scene.add(m); R.fx.push({ m: m, t: 0, dur: 0.5, kind: 'ring' });
  }
  function spawnPop(pos, color) {
    var R = game.race; if (!R) return;
    for (var i = 0; i < 8; i++) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), new THREE.MeshBasicMaterial({ color: color, transparent: true }));
      m.position.set(pos.x, pos.y, pos.z);
      var a = i / 8 * Math.PI * 2;
      R.ctx.scene.add(m); R.fx.push({ m: m, t: 0, dur: 0.6, kind: 'pop', v: new THREE.Vector3(Math.cos(a) * 4, 3 + Math.random() * 3, Math.sin(a) * 4) });
    }
  }
  function spawnText(pos, txt, col) {
    var R = game.race; if (!R) return;
    var c = document.createElement('canvas'); c.width = 256; c.height = 80; var g = c.getContext('2d');
    g.font = '900 52px Anton, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = '#15171a'; g.strokeText(txt, 128, 42); g.fillStyle = col; g.fillText(txt, 128, 42);
    var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
    spr.scale.set(1.9, 0.6, 1); spr.renderOrder = 10;
    spr.position.set(pos.x + (Math.random() - 0.5) * 0.4, pos.y + 0.7, pos.z);
    spr.geometry = spr.geometry.clone();
    R.ctx.scene.add(spr); R.fx.push({ m: spr, t: 0, dur: 0.9, kind: 'text' });
  }
  function updateFx(dt) {
    var R = game.race;
    for (var i = R.fx.length - 1; i >= 0; i--) {
      var f = R.fx[i]; f.t += dt; var k = f.t / f.dur;
      if (f.kind === 'ring') { var s = 1 + k * 7; f.m.scale.set(s, s, s); }
      else if (f.kind === 'line') { }
      else if (f.kind === 'text') { f.m.position.y += dt * 1.6; var ts = 1 + 0.35 * Math.max(0, 1 - f.t * 8); f.m.scale.set(1.9 * ts, 0.6 * ts, 1); }
      else { f.v.y -= 15 * dt; f.m.position.addScaledVector(f.v, dt); f.m.rotation.x += dt * 8; }
      f.m.material.opacity = 1 - k;
      if (k >= 1) { R.ctx.scene.remove(f.m); f.m.geometry.dispose(); if (f.m.material.map) f.m.material.map.dispose(); f.m.material.dispose(); R.fx.splice(i, 1); }
    }
  }

  // ---------------- powers & punches ----------------
  // ---------------- CLASH: both punch at the same moment, face to face -> spam F duel ----------------
  var CLASH_T = 1.6;
  function startClash(other, auth) {
    var R = game.race; if (!R || !R.remotes[other]) return;
    R.clash = { with: other, auth: auth, t: 0, n: 0, their: null, sent: false };
    var a = R.rig.chestPosition(), b = R.remotes[other].chestPosition(), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 0.2, z: (a.z + b.z) / 2 };
    R.clash.mid = mid;
    spawnRing(mid, 0xffd23f); spawnRing(mid, 0xff2bd6); spawnPop(mid, 0xffffff); spawnDome(mid);
    for (var i = 0; i < 40; i++) { var an = Math.random() * 6.283, v = 4 + Math.random() * 7; part(mid, i % 3 ? 0xffd23f : 0xffffff, 0.35, 0.5, { x: Math.cos(an) * v, y: (Math.random() - 0.3) * 7, z: Math.sin(an) * v }, true); }
    sfx('bat'); sfx('boom'); R.shake = 0.6;
    if (window.adPop) adPop('CLASH!!');
    $('center').textContent = 'CLASH ! SPAM F !';
    R.auras[Net.id] = { k: 'clash', until: raceTime() + CLASH_T + 1.2 }; Net.send({ type: 'fx', pow: 'clash', dur: CLASH_T + 1.2 });
  }
  function updateClash(dt) {
    var R = game.race; if (!R || !R.clash) return; var C = R.clash; C.t += dt;
    if (C.mid && Math.random() < dt * 30) { var an = Math.random() * 6.283; part(C.mid, Math.random() < 0.5 ? 0xffd23f : 0x9ff4ff, 0.3, 0.25, { x: Math.cos(an) * 5, y: Math.random() * 4, z: Math.sin(an) * 5 }, true); }
    if (C.t >= CLASH_T && !C.sent) { C.sent = true; Net.sendTo(C.with, { type: 'clashN', n: C.n }); $('center').textContent = '…'; }
    if (C.auth && C.sent && (C.their != null || C.t > CLASH_T + 1.2)) {
      var th = C.their || 0, loser = C.n > th ? C.with : C.n < th ? Net.id : (Math.random() < 0.5 ? Net.id : C.with);
      Net.sendTo(C.with, { type: 'clashEnd', loser: loser }); endClash(loser);
    }
    if (C.t > CLASH_T + 3) { R.clash = null; $('center').textContent = ''; } // the other side vanished
  }
  function endClash(loser) {
    var R = game.race, C = R.clash; if (!C) return; R.clash = null;
    var other = C.with;
    if (loser === Net.id) { // IMPACT: frozen a few seconds, then blasted into the sky like a meteor
      var w = R.remotes[other], a = R.rig.position(), b = w ? w.position() : a, dx = a.x - b.x, dz = a.z - b.z, dl = Math.sqrt(dx * dx + dz * dz) || 1;
      R.launchDir = { x: dx / dl, z: dz / dl }; R.launchHoldT = 1.8;
      R.auras[Net.id] = { k: 'impact', until: raceTime() + 1.8 }; Net.send({ type: 'fx', pow: 'impact', dur: 1.8 });
      $('center').textContent = 'PERDU…'; sfx('ko'); sfx('buzzer'); R.shake = 0.5; R.rig.mood = 'ko';
    } else { $('center').textContent = 'CLASH GAGNÉ !'; sfx('finish'); if (window.adPop) adPop('K.O.!'); }
    setTimeout(function () { if ($('center').textContent === 'CLASH GAGNÉ !' || $('center').textContent === 'PERDU…') $('center').textContent = ''; }, 1500);
  }
  var ZH = { // hooks given to the Duo Choc module
    Net: Net, esc: esc, sfx: sfx, toast: toast, flashNote: flashNote, part: part, spawnPop: spawnPop, spawnRing: spawnRing, spawnText: spawnText, raceTime: raceTime,
    adPop: function (t) { if (window.adPop) adPop(t); }, solo: function () { return !!game.solo; }, spec: function () { return !!game.spec; }, specLabel: function () { specLabel(); }, shake: function (v) { if (game.race) game.race.shake = Math.max(game.race.shake, v); },
    center: function (t) { $('center').textContent = t; }, centerText: function () { return $('center').textContent; },
    respawnMe: function (p, yaw) { var R = game.race; R.respawnYaw = yaw; respawnAt(R, p); },
    finish: function (order, times) { Net.send({ type: 'end', order: order, times: times }); showResults(order, times); }
  };
  window.__clashLose = function () { var R = game.race; R.clash = { with: 'x', auth: false }; endClash(Net.id); };
  function doLaunch() {
    var R = game.race, c = R.rig.chestPosition(), d = R.launchDir || { x: 0, z: 1 };
    spawnDome(c); spawnRing(c, 0xff5a00); spawnRing(c, 0xffd23f); spawnPop(c, 0xff5a00);
    for (var i = 0; i < 60; i++) { var an = Math.random() * 6.283, v = 3 + Math.random() * 9; part(c, [0xff5a00, 0xffd23f, 0xffffff][i % 3], 0.5, 0.8, { x: Math.cos(an) * v, y: Math.random() * 9, z: Math.sin(an) * v }, true); }
    sfx('boom'); sfx('explosion'); R.shake = 0.9;
    var ra = Math.random() * Math.PI * 2, hz = 12 + Math.random() * 12; d = { x: Math.sin(ra), z: Math.cos(ra) }; // random direction, sky-high
    R.rig.applyHit({ x: d.x * hz, y: 36, z: d.z * hz }, 3.5);
    R.auras[Net.id] = { k: 'launch', until: raceTime() + 3 }; Net.send({ type: 'fx', pow: 'launch', dur: 3 });
    if (window.adPop) adPop('METEOR MODE');
  }
  function usePower() {
    var R = game.race; if (!R || !R.power || R.rig.knocked > 0 || R.mode === 'ring' || R.ondeT > 0) return;
    var p = R.power; R.power = R.power2 || null; R.power2 = null; updatePowerHud();
    var t = raceTime();
    sfx('power');
    Net.send({ type: 'fx', pow: p });
    spawnPop(R.rig.headPosition(), 0xffd23f);
    if (p === 'feu' || p === 'glace') { R.chg = { k: p, t0: performance.now() }; Net.send({ type: 'elem', st: 'chg', k: p }); elemCharge(Net.id, p); if (window.playSnd) playSnd('sharpen', 0.7); R.chgSnd = 0.8; flashNote('Maintiens E pour charger, relâche pour tirer'); return; }
    if (p === 'orbes' || p === 'eclair' || p === 'pluie') {
      var ahead = racersAhead();
      if (!ahead.length) { flashNote('Personne devant… ça part dans le vide'); return; }
      var evs = [];
      if (p === 'orbes') ahead.slice(0, 3).forEach(function (id, i) { evs.push({ type: 'meteor', to: id, at: t + 1.8 + i * 0.45, style: 'orb' }); });
      if (p === 'eclair') ahead.forEach(function (id, i) { evs.push({ type: 'meteor', to: id, at: t + 1.5 + i * 0.15, style: 'bolt' }); });
      if (p === 'pluie') for (var pi = 0; pi < 6; pi++) evs.push({ type: 'meteor', to: ahead[0], at: t + 2.2 + pi * 0.4, style: 'rock', off: [(Math.random() - 0.5) * 12, (Math.random() - 0.3) * 14] });
      evs.forEach(function (mm) { Net.send(mm); spawnMeteor(Net.id, mm); });
      flashNote(POWERS[p].name + ' !'); return;
    }
    if (p === 'mdma') {
      var me0 = R.rig.chestPosition(), cand = racersAhead(), pt = null, pd = 1e9;
      if (!cand.length) cand = others(R).map(function (o) { return o.id; });
      cand.forEach(function (id) { var rg = rigOf(id); if (!rg) return; var q = rg.position(), d = Math.hypot(q.x - me0.x, q.z - me0.z); if (d < pd) { pd = d; pt = id; } });
      if (!pt) { flashNote('Personne à défoncer…'); return; }
      R.rig.punch(0.05); R.shake = 0.12;
      var pm = { type: 'pill', to: pt, at: t + Math.min(1.4, 0.5 + pd / 40) };
      Net.send(pm); spawnPill(Net.id, pm);
      flashNote('MDMA sur ' + (R.names[pt] || '?') + ' !'); return;
    }
    if (p === 'meteore') {
      var tgt = leaderId(true);
      if (!tgt) { flashNote('Personne devant… la météorite se perd'); return; }
      var mm = { type: 'meteor', to: tgt, at: t + 2.6 };
      Net.send(mm); spawnMeteor(Net.id, mm);
      flashNote('Météorite sur ' + (R.names[tgt] || '?') + ' !');
    } else if (p === 'onde') {
      R.ondeT = 0.5; R.ondeY = R.rig.position().y; Net.send({ type: 'fx', pow: 'onde', charge: 1 });
      flashNote('Onde de choc…');
    } else {
      ['loup', 'oiseau', 'liane', 'muscle', 'turbo'].forEach(function (q) { if (q !== p) delete R.active[q]; });
      R.active[p] = t + POWERS[p].dur; R.abCd = 0; R.charge = null;
      if (p === 'muscle') { R.chargesLeft = 2; R.megaHits = 99; R.shake = 0.25; }
      flashNote(POWERS[p].name + ' !');
      R.auras[Net.id] = { k: p, until: t + POWERS[p].dur };
    }
  }
  function ondeBlast() {
    var R = game.race; if (!R) return;
    {
      var c = R.rig.chestPosition();
      spawnDome(c); R.shake = 0.5;
      spawnRing(c, 0xffd23f); sfx('boom');
      Net.send({ type: 'fx', boom: true });
      Object.keys(R.remotes).forEach(function (id) {
        var o = R.remotes[id].chestPosition();
        var dx = o.x - c.x, dz = o.z - c.z, dy = o.y - c.y, d = Math.sqrt(dx * dx + dz * dz + dy * dy);
        if (d < 8) {
          var f = (1 - d / 9) * 14 + 6, inv = 1 / Math.max(d, 0.3);
          Net.sendTo(id, { type: 'hit', v: { x: dx * inv * f, y: 7, z: dz * inv * f }, stun: 1.6, boom: true });
        }
      });
    }
  }
  function applyMods() {
    var R = game.race, t = raceTime(), a = R.active;
    var on = function (k) { return a[k] != null && a[k] > t; };
    var bb = R.beatBoostT > 0 ? 1 + 0.12 * R.beatCombo : 1;
    if (R.beatPenT > 0) bb *= 0.82;
    R.rig.mods.speed = (R.mode !== 'race' ? 1 : R.rhythm ? 1.22 : 0.85) * (on('turbo') ? 1.55 : 1) * (wtfOn('cafe') ? 1.5 : 1) * bb * (R.wingsT > 0 ? 2 : 1) * (R.rig._draftB > t ? 1.35 : 1) * (R.revengeT > t && R.revengeT - t < 2.5 ? 1.3 : 1);
    R.rig.mods.jump = on('saut') ? 1 : on('loup') ? 2.5 : 1;
    if (on('loup')) R.rig.mods.speed *= 1.12;
    if (on('muscle')) R.rig.mods.speed *= 1 + 0.08 * (R.muscleLvl || 0); else R.muscleLvl = 0;
    var gr = !!godOf(R.power, R.power2); R.godReady = R.godReady || {}; R.godReady[Net.id] = gr ? 1e9 : 0; if (gr !== !!R._gr) { R._gr = gr; Net.send({ type: 'fx', godready: gr }); }
    keyHud(R, t, on); if (R.rig && R.ctx) heldGear(R);
    R.rig.mods.shield = on('bouclier');
    if (!on('muscle')) R.megaHits = 0;
    R.rig.mods.muscle = on('muscle');
    if (R.rig.mods.shield !== R.lastShield) { R.lastShield = R.rig.mods.shield; Net.send({ type: 'fx', shield: R.lastShield }); }
    var txt = [];
    POWER_KEYS.forEach(function (k) { if (on(k)) txt.push(POWERS[k].name + ' ' + Math.ceil(a[k] - t) + 's'); });
    if (noteTimer <= 0) $('active').textContent = txt.join(' · ');
  }
  function checkPunchHits() {
    var R = game.race, rig = R.rig;
    if (R.mode === 'ring' || R.mode === 'zones') return; // ring and Duo Choc use their own attack systems
    var bat = R.batT > 0 && R.batT < Rig.SWING_T * 0.75;
    if (rig.punchT <= -0.06 && !bat) { R.punchHit = {}; return; }
    var f = bat ? rig.forward() : rig.punchDir();
    var fist = rig.fistPosition();
    if (bat) { var hp2 = rig.handsPosition(); fist = { x: hp2.x + f.x * 0.7, y: hp2.y - 0.1, z: hp2.z + f.z * 0.7 }; }
    var reach = bat ? 1.15 : 0.62;
    // physics props: punch them around (local sim)
    if (!R.punchHit._prop && R.lvl.kit && R.lvl.kit.props) {
      var np = 0; R.lvl.kit.props.forEach(function (pr) { var b = pr.body, dx = b.position.x - fist.x, dy = b.position.y - fist.y, dz = b.position.z - fist.z; if (dx * dx + dy * dy + dz * dz < (bat ? 2.6 : 1.4)) { var k = (bat ? 16 : 9) * Math.min(4, b.mass); b.applyImpulse(new CANNON.Vec3(f.x * k, k * 0.45, f.z * k), b.position); np++; } });
      if (np) { R.punchHit._prop = true; sfx('hit'); spawnPop(fist, 0xffd23f); }
    }
    if (!R.punchHit._deb && window.Destruct) { var mg0 = R.megaHits > 0; if (Destruct.blast(fist.x + f.x * 0.4, fist.y, fist.z + f.z * 0.4, mg0 ? 1.6 : 1.1, mg0 ? 14 : 7, { maxVol: mg0 ? 5 : 0.6, maxN: 2 })) { R.punchHit._deb = true; sfx('boom'); R.shake = Math.max(R.shake || 0, 0.3); } }
    // animals / guards: punchable (applied locally on every screen through 'ehit')
    if (!R.punchHit._enemy && R.lvl.hitEnemies) {
      var em = { type: 'ehit', x: fist.x, y: fist.y, z: fist.z, r: bat ? 1.6 : 1.2, vx: f.x * (bat ? 14 : 7), vz: f.z * (bat ? 14 : 7), power: bat || R.megaHits > 0 ? 2 : 1 };
      var nh = 0; try { nh = R.lvl.hitEnemies(em.x, em.y, em.z, em.r, em.vx, em.vz, em.power) || 0; } catch (e) { }
      if (nh) { R.punchHit._enemy = true; Net.send(em); sfx('hit'); spawnPop(fist, 0xffffff); spawnText(fist, 'PAF !', '#ffffff'); }
    }
    var zon = R.mode === 'zones' && window.Zones;
    if (R.botsInit) Bots.list().forEach(function (b) {
      if (R.punchHit[b.id] || (zon && Zones.mate(Net.id, b.id))) return;
      var pts = [b.rig.chestPosition(), b.rig.headPosition(), b.rig.position()];
      for (var i = 0; i < pts.length; i++) {
        var o = pts[i], dx = o.x - fist.x, dy = o.y - fist.y, dz = o.z - fist.z;
        if (dx * dx + dy * dy + dz * dz < reach * reach) {
          R.punchHit[b.id] = true;
          var mega = R.megaHits > 0, pow = mega ? 2.3 : bat ? 1.9 : 1;
          if (zon) { var zp = Zones.punchOf(Net.id); Zones.hitAny(b.id, { x: f.x * 9 * zp.pow, y: 3.5 * Math.min(zp.pow, 1.4), z: f.z * 9 * zp.pow }, 1.1, zp.st, Net.id); break; }
          b.rig.applyHit(new CANNON.Vec3(f.x * 9 * pow, (3.5 + (i === 1 ? 1.5 : 0)) * pow, f.z * 9 * pow), mega ? 2.0 : 1.1);
          sfx('hit'); spawnPop(o, mega ? 0xff4f8b : 0xffffff); R.shake = 0.12;
          break;
        }
      }
    });
    Object.keys(R.remotes).forEach(function (id) {
      if (R.punchHit[id] || (zon && Zones.mate(Net.id, id))) return;
      if (R.mode === 'ring' && (!isFighter(Net.id) || !isFighter(id) || R.koDone || raceTime() < 0)) return;
      var rm = R.remotes[id];
      var pts = [rm.chestPosition(), rm.headPosition(), rm.position()];
      for (var i = 0; i < pts.length; i++) {
        var o = pts[i], dx = o.x - fist.x, dy = o.y - fist.y, dz = o.z - fist.z;
        if (dx * dx + dy * dy + dz * dz < reach * reach) {
          R.punchHit[id] = true;
          var mega = R.megaHits > 0; if (mega) R.megaHits--;
          var pow = mega ? 2.3 : 1;
          var v = { x: f.x * 9 * pow, y: (3.5 + (i === 1 ? 1.5 : 0)) * pow, z: f.z * 9 * pow };
          if (zon) { var zp2 = Zones.punchOf(Net.id); Zones.hitAny(id, { x: f.x * 9 * zp2.pow, y: 3.5 * Math.min(zp2.pow, 1.4), z: f.z * 9 * zp2.pow }, 1.1, zp2.st, Net.id); }
          else if (R.mode === 'ring') {
            Net.sendTo(id, { type: 'hit', v: { x: v.x * 0.75, y: v.y * 0.8, z: v.z * 0.75 }, stun: 0.6, dmg: i === 1 ? 16 : 11 });
          } else if (bat) {
            Net.sendTo(id, { type: 'hit', v: { x: f.x * 17, y: 8, z: f.z * 17 }, stun: 2.0, bat: true });
            Net.send({ type: 'hitlog', to: id }); recordHit(Net.id, id);
          } else {
            Net.sendTo(id, { type: 'hit', v: v, stun: mega ? 2.0 : 1.1 });
            Net.send({ type: 'hitlog', to: id }); recordHit(Net.id, id);
          }
          rm.mood = 'ko'; setTimeout(function () { if (rm.mood === 'ko' && !(R.koDone)) rm.mood = R.mode === 'ring' ? 'fight' : 'normal'; }, 900);
          sfx('hit'); spawnPop(o, mega ? 0xff4f8b : 0xffffff); R.shake = 0.15;
          break;
        }
      }
    });
  }

  // ---------------- weapons: picked up on the course, used with the attack button ----------------
  var WEAPONS = {
    batte: { name: 'Batte de baseball', icon: 'BAT', uses: 5, cd: 0.9 },
    taser: { name: 'Taser', icon: 'ϟ', uses: 3, cd: 2.5 },
    bombe: { name: 'Bombe téléguidée', icon: 'RC', uses: 1, cd: 0 },
    grappin: { name: 'Grappin', icon: '', uses: 4, cd: 1.8 }
  };
  var WPICK_RESPAWN = 10;
  var hookRay = new THREE.Raycaster();
  function makeWeaponTexture() {
    var c = document.createElement('canvas'); c.width = 128; c.height = 80; var g = c.getContext('2d');
    g.fillStyle = '#2b2f33'; g.fillRect(0, 0, 128, 80);
    g.fillStyle = '#ff6a13'; for (var i = -2; i < 10; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 8, 0); g.lineTo(i * 16 - 8, 14); g.lineTo(i * 16 - 16, 14); g.fill(); g.beginPath(); g.moveTo(i * 16, 66); g.lineTo(i * 16 + 8, 66); g.lineTo(i * 16 - 8, 80); g.lineTo(i * 16 - 16, 80); g.fill(); }
    g.fillStyle = '#fff'; g.font = 'bold 30px Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ARME', 64, 41);
    var t = new THREE.CanvasTexture(c); return t;
  }
  function weaponMesh(kind) {
    var g = new THREE.Group();
    function M(c, e) { return new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, emissive: e || 0 }); }
    function bx(sz, ps, m) { var o = new THREE.Mesh(new THREE.BoxGeometry(sz[0], sz[1], sz[2]), m); o.position.set(ps[0], ps[1], ps[2]); o.castShadow = true; g.add(o); return o; }
    // oversized, held with both hands
    if (kind === 'batte') { bx([0.08, 0.3, 0.08], [0, -0.02, 0], M(0x2a1d14)); bx([0.15, 1.05, 0.15], [0, -0.68, 0], M(0xc89b62)); bx([0.11, 0.05, 0.11], [0, 0.15, 0], M(0x2a1d14)); }
    else if (kind === 'taser') { bx([0.2, 0.26, 0.55], [0, -0.05, 0.2], M(0x1e1e1e)); bx([0.22, 0.12, 0.12], [0, -0.02, 0.52], M(0xffe14d, 0x665500)); bx([0.05, 0.05, 0.12], [0.06, -0.02, 0.64], M(0x9aa3ab)); bx([0.05, 0.05, 0.12], [-0.06, -0.02, 0.64], M(0x9aa3ab)); }
    else if (kind === 'bombe') { bx([0.5, 0.18, 0.36], [0, -0.06, 0.15], M(0x333a40)); bx([0.04, 0.5, 0.04], [0.16, 0.2, 0.1], M(0x111111)); bx([0.1, 0.1, 0.1], [-0.1, 0.05, 0.25], M(0xff2a1a, 0xaa0000)); bx([0.12, 0.06, 0.06], [0.08, 0.05, 0.25], M(0x2fbf5a)); }
    else { bx([0.16, 0.42, 0.16], [0, -0.06, 0.08], M(0x2b2b2b)); bx([0.18, 0.18, 0.5], [0, 0.02, 0.32], M(0x4a4f55)); bx([0.5, 0.09, 0.09], [0, 0.02, 0.62], M(0x9aa3ab)); bx([0.09, 0.09, 0.3], [0.22, 0.02, 0.74], M(0x9aa3ab)); bx([0.09, 0.09, 0.3], [-0.22, 0.02, 0.74], M(0x9aa3ab)); }
    return g;
  }
  function holdMesh(rigLike, kind) {
    var arm = rigLike.meshes && rigLike.meshes[Rig.P.lArmR]; if (!arm) return;
    if (rigLike._wm) { arm.remove(rigLike._wm); rigLike._wm.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); rigLike._wm = null; }
    if (kind && WEAPONS[kind]) { rigLike._wm = weaponMesh(kind); rigLike._wm.position.set(0, -0.24, 0); arm.add(rigLike._wm); }
  }
  function updateWeaponHud() {
    var w = game.race && game.race.weapon;
    $('wslot').className = 'slot wpn' + (w ? ' full' : '');
    $('wslot').textContent = w ? WEAPONS[w.kind].icon : '';
    var cd = game.race && game.race.wcd > 0 ? game.race.wcd : 0;
    $('wslot').classList.toggle('cool', cd > 0);
    $('wname').textContent = w ? WEAPONS[w.kind].name + (w.kind === 'bombe' ? '' : ' ×' + w.uses) + (cd > 0 ? ' · recharge ' + cd.toFixed(1) + ' s' : ' (clic / F)') : '';
  }
  function setWeapon(kind) {
    var R = game.race;
    R.weapon = kind ? { kind: kind, uses: WEAPONS[kind].uses } : null;
    R.wcd = 0;
    holdMesh(R.rig, kind);
    R.rig.twoHand = kind === 'batte' ? 'bat' : kind ? 'carry' : null;
    Net.send({ type: 'fx', wpn: kind || '' });
    updateWeaponHud();
  }
  function aimDir() {
    var d = new THREE.Vector3(); camera.getWorldDirection(d);
    var yaw = Math.atan2(d.x, d.z), pitch = Math.asin(Math.max(-1, Math.min(1, d.y))) + 0.3;
    return new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  }
  function useWeapon() {
    var R = game.race, w = R.weapon, rig = R.rig;
    if (!w || rig.knocked > 0 || R.mode !== 'race') return;
    if (R.wcd > 0 && !(w.kind === 'bombe' && R.rc)) { sfx('beep'); return; }
    var ok = true;
    if (w.kind === 'batte') { ok = rig.swing(); if (ok) { R.batT = Rig.SWING_T; R.punchHit = {}; sfx('swing'); } }
    else if (w.kind === 'taser') ok = fireTaser();
    else if (w.kind === 'bombe') { if (R.rc) detonateRc(); else launchRc(); return; }
    else if (w.kind === 'grappin') ok = fireHook();
    if (!ok) return;
    if (--w.uses <= 0) setWeapon(null); else { R.wcd = WEAPONS[w.kind].cd; updateWeaponHud(); }
  }
  function spawnZap(a, b) {
    var R = game.race; if (!R) return;
    var pts = [], n = 9;
    for (var i = 0; i <= n; i++) {
      var k = i / n, j = (i === 0 || i === n) ? 0 : 0.22;
      pts.push(new THREE.Vector3(a.x + (b.x - a.x) * k + (Math.random() - 0.5) * j, a.y + (b.y - a.y) * k + (Math.random() - 0.5) * j, a.z + (b.z - a.z) * k + (Math.random() - 0.5) * j));
    }
    var m = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xaef3ff, transparent: true }));
    R.ctx.scene.add(m); R.fx.push({ m: m, t: 0, dur: 0.35, kind: 'line' });
    spawnPop(b, 0xaef3ff);
  }
  function fireTaser() {
    var R = game.race, rig = R.rig, c = rig.chestPosition(), f = rig.forward(), best = null, bd = 8;
    Object.keys(R.remotes).forEach(function (id) {
      var o = R.remotes[id].chestPosition(), dx = o.x - c.x, dy = o.y - c.y, dz = o.z - c.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < bd && (dx * f.x + dz * f.z) / Math.max(d, 0.01) > 0.5) { bd = d; best = id; }
    });
    var h = rig.fistPosition(), hand = { x: h.x, y: h.y, z: h.z };
    var e = best ? R.remotes[best].chestPosition() : { x: c.x + f.x * 6, y: c.y - 0.3, z: c.z + f.z * 6 }, end = { x: e.x, y: e.y, z: e.z };
    spawnZap(hand, end); sfx('zap');
    Net.send({ type: 'fx', zap: [hand.x, hand.y, hand.z, end.x, end.y, end.z] });
    if (best) {
      Net.sendTo(best, { type: 'hit', v: { x: f.x * 2, y: 2.5, z: f.z * 2 }, stun: 2.6, tase: true });
      Net.send({ type: 'hitlog', to: best }); recordHit(Net.id, best);
      var rm = R.remotes[best]; rm.mood = 'ko'; setTimeout(function () { if (rm.mood === 'ko') rm.mood = 'normal'; }, 2200);
    }
    return true;
  }
  // rope = thin stretched box between two moving points
  function addRope(fromFn, toFn, dur, doneFn, col) {
    var R = game.race; if (!R) return;
    var m = new THREE.Mesh(new THREE.BoxGeometry(col ? 0.12 : 0.045, col ? 0.12 : 0.045, 1), new THREE.MeshLambertMaterial({ color: col || 0x3b3b3b }));
    var hook = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), new THREE.MeshLambertMaterial({ color: 0x9aa3ab }));
    R.ctx.scene.add(m); R.ctx.scene.add(hook);
    R.ropes.push({ m: m, hook: hook, from: fromFn, to: toFn, t: 0, dur: dur, done: doneFn });
  }
  function updateRopes(dt) {
    var R = game.race;
    for (var i = R.ropes.length - 1; i >= 0; i--) {
      var r = R.ropes[i]; r.t += dt;
      var a = r.from(), b = r.to();
      var out = Math.min(1, r.t / 0.18); // rope flies out
      if (!a || !b || r.t > r.dur || (r.done && r.t > 0.15 && r.done())) {
        R.ctx.scene.remove(r.m); R.ctx.scene.remove(r.hook); r.m.geometry.dispose(); r.hook.geometry.dispose(); R.ropes.splice(i, 1); continue;
      }
      var ex = a.x + (b.x - a.x) * out, ey = a.y + (b.y - a.y) * out, ez = a.z + (b.z - a.z) * out;
      var len = Math.sqrt((ex - a.x) * (ex - a.x) + (ey - a.y) * (ey - a.y) + (ez - a.z) * (ez - a.z)) || 0.01;
      r.m.position.set((a.x + ex) / 2, (a.y + ey) / 2, (a.z + ez) / 2);
      r.m.lookAt(ex, ey, ez); r.m.scale.set(1, 1, len);
      r.hook.position.set(ex, ey, ez);
    }
  }
  function fireHook() {
    var R = game.race, rig = R.rig, h = rig.fistPosition();
    var dir = aimDir();
    var origin = new THREE.Vector3(h.x, h.y + 0.2, h.z);
    var best = null, bt = 22;
    Object.keys(R.remotes).forEach(function (id) {
      var o = R.remotes[id].chestPosition(), v = new THREE.Vector3(o.x - origin.x, o.y - origin.y, o.z - origin.z);
      var tt = v.dot(dir); if (tt < 0.8 || tt > bt) return;
      if (v.clone().addScaledVector(dir, -tt).length() < 1.1 + tt * 0.04) { bt = tt; best = id; }
    });
    var pt = null;
    if (!best) {
      hookRay.set(origin, dir); hookRay.far = 30;
      var hits = hookRay.intersectObjects(R.camBlockers, false);
      for (var i = 0; i < hits.length; i++) if (hits[i].distance > 1.2) { pt = hits[i].point.clone(); break; }
    }
    sfx('hook');
    var hand = function () { return rig.fistPosition(); };
    if (best) {
      var rm = R.remotes[best];
      var ydur = Math.min(2.6, 0.7 + bt / 22);
      Net.sendTo(best, { type: 'yank', dur: ydur });
      Net.send({ type: 'fx', ropeTo: best, dur: ydur });
      addRope(hand, function () { return rm.chestPosition(); }, ydur);
      Net.send({ type: 'hitlog', to: best }); recordHit(Net.id, best);
    } else if (pt) {
      var hdur = Math.min(3.2, 0.8 + origin.distanceTo(pt) / 20);
      R.hook = { pt: pt, t: 0, next: 0.1, dur: hdur };
      Net.send({ type: 'fx', rope: [pt.x, pt.y, pt.z], dur: hdur });
      addRope(hand, function () { return pt; }, hdur, function () { return !R.hook; });
    } else {
      var miss = origin.clone().addScaledVector(dir, 30);
      Net.send({ type: 'fx', rope: [miss.x, miss.y, miss.z], dur: 0.3 });
      addRope(hand, function () { return miss; }, 0.3);
    }
    return true;
  }
  // vine: smooth steering pull, no overshoot; releases before the anchor and keeps the momentum forward (no bounce back)
  function vinePull(rig, hk, tp, dt) {
    var p = rig.chestPosition(), tx = tp.x, ty = tp.y + 1.2, tz = tp.z;
    if (hk.dir0) { tx -= hk.dir0.x * 1.6; tz -= hk.dir0.z * 1.6; }
    var dx = tx - p.x, dy = ty - p.y, dz = tz - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    var v = rig.velocity();
    if (d < 2.6) { // arrived: drop the pull, cap speed, keep only forward motion
      var sp = Math.hypot(v.x, v.z), cap = 11, f = sp > cap ? cap / sp : 1;
      rig.addVel(new CANNON.Vec3(v.x * (f - 1), Math.max(0, 4 - v.y), v.z * (f - 1)));
      return false;
    }
    var inv = 1 / d, want = Math.min(22, 9 + d * 1.2), a = Math.min(1, dt * 11); rig.airT = Math.max(rig.airT || 0, 0.15);
    rig.addVel(new CANNON.Vec3((dx * inv * want - v.x) * a, (dy * inv * want + 2 - v.y) * a, (dz * inv * want - v.z) * a));
    return true;
  }
  // violent, uneven pull: random-strength jerks with sideways noise
  function jerk(rig, tx, ty, tz, minD, maxV) {
    var p = rig.chestPosition(), dx = tx - p.x, dy = ty - p.y, dz = tz - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < minD) return false;
    var inv = 1 / d, v = rig.velocity(), along = v.x * dx * inv + v.y * dy * inv + v.z * dz * inv;
    var k = Math.max(0, Math.min(3 + Math.random() * 11, maxV - along));
    rig.addVel(new CANNON.Vec3(dx * inv * k + (Math.random() - 0.5) * 4, dy * inv * k + 1.5 + Math.random() * 2, dz * inv * k + (Math.random() - 0.5) * 4));
    return true;
  }
  function buildRcMesh() {
    var g = new THREE.Group();
    function bx(sz, ps, c, e) { var o = new THREE.Mesh(new THREE.BoxGeometry(sz[0], sz[1], sz[2]), new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, emissive: e || 0 })); o.position.set(ps[0], ps[1], ps[2]); o.castShadow = true; g.add(o); return o; }
    bx([0.42, 0.14, 0.62], [0, 0.14, 0], 0xd23a1e);
    bx([0.3, 0.12, 0.3], [0, 0.27, -0.05], 0x2a2a2a);
    [[-0.22, 0.2], [0.22, 0.2], [-0.22, -0.2], [0.22, -0.2]].forEach(function (w) { bx([0.08, 0.16, 0.16], [w[0], 0.08, w[1]], 0x111111); });
    g.userData.light = bx([0.07, 0.07, 0.07], [0, 0.37, -0.05], 0xff2a1a, 0xff0000);
    bx([0.015, 0.3, 0.015], [0.12, 0.45, -0.15], 0x111111);
    return g;
  }
  var rcRayFrom = new CANNON.Vec3(), rcRayTo = new CANNON.Vec3(), rcRes = new CANNON.RaycastResult();
  function rcRay(R, x0, y0, z0, x1, y1, z1) {
    rcRayFrom.set(x0, y0, z0); rcRayTo.set(x1, y1, z1); rcRes.reset();
    R.ctx.world.raycastClosest(rcRayFrom, rcRayTo, { collisionFilterMask: 1, skipBackfaces: true }, rcRes);
    return rcRes.hasHit ? rcRes : null;
  }
  function launchRc() {
    var R = game.race, rig = R.rig, p = rig.position(), f = rig.forward();
    var gy = p.y - (rig.groundDist != null && rig.groundDist < 3 ? rig.groundDist : 0.9);
    R.rc = { m: buildRcMesh(), x: p.x + f.x * 1.1, y: gy + 0.02, z: p.z + f.z * 1.1, yaw: rig.yaw, vy: 0, t: 0, sendT: 0 };
    R.ctx.scene.add(R.rc.m);
    sfx('power'); toast('Bombe lancée ! Dirige-la à la souris — re-clique pour la faire péter');
  }
  function detonateRc() {
    var R = game.race, rc = R.rc; if (!rc) return;
    R.rc = null; R.ctx.scene.remove(rc.m);
    var c = { x: rc.x, y: rc.y + 0.3, z: rc.z };
    Net.send({ type: 'fx', blast: [c.x, c.y, c.z] });
    explodeAt(c);
    setWeapon(null);
  }
  function explodeAt(c) {
    var R = game.race; if (!R) return;
    spawnRing(c, 0xff7a1a); spawnRing({ x: c.x, y: c.y + 0.6, z: c.z }, 0xffd23f); spawnPop(c, 0xff7a1a); spawnPop(c, 0x333333);
    sfx('boom'); R.shake = Math.max(R.shake || 0, 0.4);
    if (R.lvl && R.lvl.hitEnemies) { try { R.lvl.hitEnemies(c.x, c.y, c.z, 5, 0, 0, 3); } catch (e) { } } // every screen runs explodeAt itself
    if (!R.rig || R.mode !== 'race') return;
    var o = R.rig.chestPosition(), dx = o.x - c.x, dy = o.y - c.y, dz = o.z - c.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 5.5) {
      var f = (1 - d / 6) * 16 + 5, inv = 1 / Math.max(d, 0.3);
      if (R.rig.applyHit({ x: dx * inv * f, y: 9 + (1 - d / 6) * 5, z: dz * inv * f }, 1.9)) flashNote('BOUM !');
    }
  }
  function updateWeapons(dt, t, preStart) {
    var R = game.race, rig = R.rig;
    R.batT -= dt;
    if (R.wcd > 0) { R.wcd -= dt; updateWeaponHud(); }
    // weapon crates
    R.wpicks.forEach(function (pk) {
      var avail = t >= pk.availableAt;
      pk.mesh.visible = avail;
      if (!avail) return;
      pk.mesh.rotation.y = t * 1.5;
      pk.mesh.position.y = pk.y + Math.sin(t * 2.5 + pk.i) * 0.1;
      if (!R.weapon && t > 0 && rig.knocked <= 0) {
        var p = rig.chestPosition(), dx = p.x - pk.x, dy = p.y - pk.y, dz = p.z - pk.z;
        if (dx * dx + dy * dy * 0.4 + dz * dz < 1.5 * 1.5) {
          pk.availableAt = t + WPICK_RESPAWN;
          Net.send({ type: 'wpick', i: pk.i, t: t });
          var pool = game.solo ? ['grappin', 'grappin', 'bombe', 'batte'] : ['batte', 'taser', 'bombe', 'grappin'];
          var kind = pool[(Math.random() * pool.length) | 0];
          setWeapon(kind); sfx('pick'); spawnPop(pk, 0xff6a13);
          toast(WEAPONS[kind].name + ' ! (clic / F)');
        }
      }
    });
    // my RC bomb
    if (R.rc) {
      var rc = R.rc; rc.t += dt;
      var tyaw = Math.atan2(-Math.sin(camYaw), -Math.cos(camYaw));
      var dy = tyaw - rc.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      rc.yaw += Math.max(-3.2 * dt, Math.min(3.2 * dt, dy));
      var sp = 10, nx = rc.x + Math.sin(rc.yaw) * sp * dt, nz = rc.z + Math.cos(rc.yaw) * sp * dt;
      var boom = rc.t > 8 || rc.y < (R.lvl.killY != null ? R.lvl.killY : -30);
      if (rcRay(R, rc.x, rc.y + 0.2, rc.z, nx + Math.sin(rc.yaw) * 0.3, rc.y + 0.2, nz + Math.cos(rc.yaw) * 0.3)) boom = true; // hit a wall
      rc.x = nx; rc.z = nz;
      var gh = rcRay(R, rc.x, rc.y + 0.6, rc.z, rc.x, rc.y - 2.5, rc.z);
      if (gh && gh.hitPointWorld.y > rc.y - 0.25 - Math.max(0, -rc.vy) * dt) { rc.y = gh.hitPointWorld.y; rc.vy = 0; }
      else { rc.vy -= 20 * dt; rc.y += rc.vy * dt; }
      Object.keys(R.remotes).forEach(function (id) { var o = R.remotes[id].position(); if (Math.abs(o.x - rc.x) < 1.2 && Math.abs(o.z - rc.z) < 1.2 && Math.abs(o.y - rc.y) < 2) boom = true; });
      rc.m.position.set(rc.x, rc.y, rc.z); rc.m.rotation.y = rc.yaw;
      rc.m.userData.light.visible = ((rc.t * (rc.t > 6 ? 10 : 4)) | 0) % 2 === 0;
      rc.sendT -= dt; if (rc.sendT <= 0) { rc.sendT = 0.1; Net.send({ type: 'rc', x: rc.x, y: rc.y, z: rc.z, yaw: rc.yaw }); }
      if (boom) detonateRc();
    }
    // other players' RC bombs
    Object.keys(R.rcs).forEach(function (id) {
      var o = R.rcs[id], m = o.m;
      if (performance.now() - o.seen > 1500) { R.ctx.scene.remove(m); delete R.rcs[id]; return; }
      var a = Math.min(1, dt * 12);
      m.position.set(m.position.x + (o.x - m.position.x) * a, m.position.y + (o.y - m.position.y) * a, m.position.z + (o.z - m.position.z) * a);
      m.rotation.y = o.yaw; m.userData.light.visible = ((performance.now() / 150) | 0) % 2 === 0;
    });
    // my grappling hook pulling me
    if (R.hook) {
      var hk = R.hook; hk.t += dt; hk.next -= dt;
      if (hk.t > hk.dur || rig.knocked > 0.6) R.hook = null;
      else if (hk.next <= 0) {
        hk.next = 0.07 + Math.random() * 0.16;
        var hp3 = hk.get ? hk.get() : hk.pt;
        if (hk.vine) { hk.next = 0; if (!hp3 || !vinePull(rig, hk, hp3, dt)) R.hook = null; }
        else if (!hp3 || !jerk(rig, hp3.x, hp3.y + 0.6, hp3.z, 1.4, 22)) R.hook = null; else R.shake = Math.max(R.shake || 0, 0.1);
      }
    }
    // someone hooked me
    if (R.yank) {
      var yk = R.yank, src = R.remotes[yk.from]; yk.t += dt; yk.next -= dt;
      if (!src || yk.t > yk.dur) R.yank = null;
      else if (yk.next <= 0) {
        yk.next = 0.08 + Math.random() * 0.15;
        var sp2 = src.chestPosition();
        if (!jerk(rig, sp2.x, sp2.y, sp2.z, 1.7, 20)) R.yank = null;
        if (rig.knocked < 0.4) rig.knock(0.5);
      }
    }
    updateRopes(dt);
    // crosshair follows the grappling-hook aim
    var cr = $('cross');
    if (R.weapon && R.weapon.kind === 'grappin' && !preStart) {
      var ad = aimDir(), ap = camera.position.clone().addScaledVector(ad, 25).project(camera);
      cr.style.display = 'block'; cr.style.left = ((ap.x + 1) / 2 * 100) + '%'; cr.style.top = ((1 - ap.y) / 2 * 100) + '%'; cr.classList.add('aim');
    } else if (cr.classList.contains('aim')) { cr.classList.remove('aim'); cr.style.left = '50%'; cr.style.top = '50%'; cr.style.display = locked ? 'block' : 'none'; }
  }

  // ---------------- street-fight system (règlement de comptes only) ----------------
  var MOVES = {
    jab: { startup: 0.12, active: 0.12, cd: 0.36, range: 1.6, dmg: 6, push: 3, up: 1.5, down: false },
    heavy: { startup: 0.2, active: 0.14, cd: 0.8, range: 1.8, dmg: 13, push: 7, up: 6, down: true },
    special: { startup: 0.1, active: 0.45, cd: 1.2, range: 2.6, dmg: 24, push: 13, up: 7, down: true }
  };
  function fighterOpp() {
    var R = game.race, o = R && R.duel ? opponentOf(Net.id) : null;
    return o && R.remotes[o] ? { id: o, rm: R.remotes[o] } : null;
  }
  var rageSentAt = 0;
  function sendRage(force) {
    var R = game.race, now = performance.now();
    if (!force && now - rageSentAt < 250) return;
    rageSentAt = now; Net.send({ type: 'hp', hp: R.hp[Net.id], rage: R.fs.rage });
  }
  function damageMe(dmg) {
    var R = game.race;
    R.hp[Net.id] = Math.max(0, R.hp[Net.id] - dmg);
    R.rig.hpFrac = R.hp[Net.id] / HP_MAX;
    sendRage(true);
    if (R.hp[Net.id] <= 0) sendKo();
  }
  function startAttack(kind) {
    var R = game.race, fs = R.fs, rig = R.rig;
    if (fs.cd > 0 || fs.stunT > 0 || fs.atk || rig.knocked > 0) return;
    if (kind === 'special' && fs.rage < 100) { flashNote('Jauge de rage pas encore pleine'); return; }
    if (kind === 'jab') { fs.combo = fs.comboT > 0 ? fs.combo + 1 : 1; fs.comboT = 0.75; }
    fs.atk = { kind: kind, t: 0, hit: false, fin: kind === 'jab' && fs.combo >= 3 };
    if (fs.atk.fin) fs.combo = 0;
    fs.cd = MOVES[kind].cd;
    var f = rig.forward();
    if (kind === 'jab') rig.punch(0.1);
    else if (kind === 'heavy') { rig.punchArm = rig.punchArm === 'L' ? 'R' : 'L'; rig.upperT = 0.5; } // dip, then rip it up
    else { fs.rage = 0; sendRage(true); rig.addVel(new CANNON.Vec3(f.x * 10, 2, f.z * 10)); rig.punch(0.05); flashNote('SUPER !'); sfx('power'); R.shake = 0.2; }
  }
  function stepFight(dt) {
    var R = game.race, fs = R.fs, rig = R.rig, o = fighterOpp();
    fs.cd -= dt; fs.comboT -= dt; fs.stunT -= dt;
    if (fs.comboT <= 0) fs.combo = 0;
    if (o && o.rm.hasPose() && rig.knocked <= 0) { var a = rig.chestPosition(), b = o.rm.chestPosition(); rig.faceYaw = Math.atan2(b.x - a.x, b.z - a.z); }
    else rig.faceYaw = null;
    var A = fs.atk; if (!A) return;
    var mv = MOVES[A.kind]; A.t += dt;
    if (rig.knocked > 0) { fs.atk = null; return; }
    if (A.kind === 'heavy' && !A.fired && A.t >= mv.startup - 0.05) {
      A.fired = true;
      var arm = rig.bodies[rig.punchArm === 'L' ? Rig.P.lArmL : Rig.P.lArmR]; arm.velocity.y += 12;
      rig.addVel(new CANNON.Vec3(0, 2.5, 0)); sfx('swing');
    }
    if (A.kind === 'special' && !A.p2 && A.t > 0.22) { A.p2 = true; rig.punchT = -1; rig.windT = 0; rig.punch(0); }
    if (!A.hit && o && A.t >= mv.startup && A.t <= mv.startup + mv.active) {
      var a2 = rig.chestPosition(), b2 = o.rm.chestPosition(), dx = b2.x - a2.x, dz = b2.z - a2.z, dy = b2.y - a2.y, d = Math.sqrt(dx * dx + dz * dz);
      var f = rig.forward();
      if (d < mv.range && Math.abs(dy) < 1.4 && (dx * f.x + dz * f.z) / Math.max(d, 0.01) > 0.3) {
        A.hit = true;
        var dmg = mv.dmg, down = mv.down, push = mv.push, up = mv.up;
        if (A.fin) { dmg = 11; down = true; push = 8; up = 4; }
        Net.sendTo(o.id, { type: 'hit', ring: true, dmg: dmg, down: down, v: { x: f.x * push, y: up, z: f.z * push }, stun: down ? 1.0 : 0.35, kind: A.kind, ax: a2.x, az: a2.z });
        if (A.kind !== 'special') { fs.rage = Math.min(100, fs.rage + 9); sendRage(); }
        sfx('hit'); spawnPop(b2, A.kind === 'special' ? 0xff6a13 : A.fin ? 0xffd23f : 0xffffff); R.shake = down ? 0.3 : 0.12;
        spawnText(b2, (A.kind === 'special' ? 'SUPER ' : A.fin ? 'COMBO ' : A.kind === 'heavy' ? 'UPPERCUT ' : '') + '-' + dmg, A.kind === 'special' ? '#ff6a13' : A.fin || A.kind === 'heavy' ? '#ffd23f' : '#ffffff');
        if (A.fin) flashNote('COMBO x3 !'); else if (A.kind === 'heavy') flashNote('UPPERCUT !');
        var rm = o.rm; rm.mood = 'ko'; setTimeout(function () { if (rm.mood === 'ko' && !R.koDone) rm.mood = 'fight'; }, down ? 900 : 300);
      }
    }
    if (A.t > mv.startup + mv.active + 0.05) fs.atk = null;
  }
  function receiveFightHit(from, m) {
    var R = game.race, fs = R.fs, rig = R.rig;
    var c = rig.chestPosition(), f = rig.forward(), dx = (m.ax != null ? m.ax : c.x) - c.x, dz = (m.az != null ? m.az : c.z) - c.z, dl = Math.sqrt(dx * dx + dz * dz) || 1;
    var front = (dx * f.x + dz * f.z) / dl > 0.2;
    var dmg = m.dmg || 0;
    // anti stun-lock: a hit only interrupts an attack still winding up; hits taken in a row get weaker
    // and the 4th in a row can't stun any more (you always get a chance to answer)
    var now = performance.now() / 1000;
    if (now - (fs.lastHitAt || 0) > 1.4) fs.chain = 0;
    fs.chain = (fs.chain || 0) + 1; fs.lastHitAt = now;
    var scale = fs.chain <= 2 ? 1 : fs.chain === 3 ? 0.7 : 0.45;
    dmg = Math.max(1, Math.round(dmg * scale));
    var noStun = fs.chain >= 4;
    if (noStun && fs.chain === 4) flashNote('Sors de là !');
    var keepAtk = fs.atk && fs.atk.t >= MOVES[fs.atk.kind].startup; // already launched: it still comes out (trade)
    if (rig.knocked > 0) { dmg = Math.max(1, Math.round(dmg * 0.4)); } // hitting someone on the floor barely counts
    if (fs.blocking && front && rig.knocked <= 0) {
      dmg = m.kind === 'special' ? Math.ceil(dmg * 0.35) : Math.ceil(dmg * 0.15);
      rig.addVel(new CANNON.Vec3(m.v.x * 0.35, 0, m.v.z * 0.35));
      flashNote('Gardé !'); sfx('beep'); spawnPop(rig.chestPosition(), 0x8fd3ff);
      spawnText(rig.chestPosition(), 'GARDÉ -' + dmg, '#8fd3ff');
      fs.rage = Math.min(100, fs.rage + 4);
    } else {
      if (m.down && !noStun && rig.knocked <= 0) { rig.applyHit(m.v, m.stun); fs.atk = null; }
      else {
        rig.addVel(new CANNON.Vec3(m.v.x * (noStun ? 0.5 : 1), m.v.y * (noStun ? 0.3 : 1), m.v.z * (noStun ? 0.5 : 1)));
        if (!noStun) fs.stunT = Math.min(m.stun || 0.3, 0.2);
        if (!keepAtk) fs.atk = null;
      }
      sfx('hit'); R.shake = m.down ? 0.4 : 0.15;
      rig.flinchT = 0.3; rig.upperT = 0;
      spawnPop(rig.chestPosition(), 0xff3b3b);
      spawnText(rig.chestPosition(), '-' + dmg, '#ff4d4d');
      fs.rage = Math.min(100, fs.rage + 6);
    }
    if (dmg) damageMe(dmg); else sendRage();
  }

  // ---------------- world label sprite ----------------
  function labelSprite(text) {
    var c = document.createElement('canvas'); c.width = 512; c.height = 96; var g = c.getContext('2d');
    var tex = new THREE.CanvasTexture(c);
    var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    spr.scale.set(3.2, 0.6, 1);
    spr.userData.draw = function (t, col) {
      g.clearRect(0, 0, 512, 96);
      g.fillStyle = 'rgba(15,17,20,.82)'; g.fillRect(0, 8, 512, 80);
      g.fillStyle = col || '#ff6a13'; g.fillRect(0, 8, 12, 80);
      g.fillStyle = '#fff'; g.font = 'bold 40px Inter, Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
      g.fillText(t, 262, 50); tex.needsUpdate = true;
    };
    return spr;
  }
  // ---------------- WTF events (host decides, everyone applies) ----------------
  var WTF = {
    lune: { name: 'GRAVITÉ LUNAIRE', dur: 8 },
    tetes: { name: 'GROSSES TÊTES', dur: 12 },
    cafe: { name: 'TOUT LE MONDE A BU 4 CAFÉS', dur: 7 },
    poulets: { name: 'PLUIE DE POULETS', dur: 8 },
    nuit: { name: 'NUIT NOIRE', dur: 10 },
    disco: { name: 'DISCO !', dur: 9 },
    ralenti: { name: 'RALENTI CINÉMA', dur: 4 }
  };
  function wtfFx(css) { var d = document.getElementById('wtfFx'); if (!d) { d = document.createElement('div'); d.id = 'wtfFx'; d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2;transition:opacity .6s'; document.body.appendChild(d);
      var st = document.createElement('style'); st.textContent = '@keyframes wtfHue{from{filter:hue-rotate(0deg)}to{filter:hue-rotate(360deg)}}'; document.head.appendChild(st); }
    if (!css) { d.style.opacity = 0; return; } d.style.background = css.bg; d.style.mixBlendMode = css.blend || 'normal'; d.style.animation = css.anim || 'none'; d.style.opacity = 1; }
  function wtfOn(k) { var R = game.race; return !!(R && R.wtf && R.wtf.kind === k && raceTime() < R.wtf.until && raceTime() >= R.wtf.at); }
  function startWtf(kind, at) {
    var R = game.race; if (!R || !WTF[kind]) return;
    endWtf();
    rev('wtf', { kind: kind });
    R.wtf = { kind: kind, at: at, until: at + WTF[kind].dur, started: false, dir: Math.random() * Math.PI * 2 };
  }
  function setHeads(s) {
    var R = game.race, list = [R.rig].concat(Object.keys(R.remotes).map(function (k) { return R.remotes[k]; }));
    list.forEach(function (r) { if (r.meshes) r.meshes[Rig.P.head].scale.setScalar(s); });
  }
  function endWtf() {
    var R = game.race; if (!R || !R.wtf) return;
    if (R.wtf.kind === 'lune') R.ctx.world.gravity.set(0, -20, 0);
    if (R.wtf.kind === 'tetes') setHeads(1);
    if (R.wtf.kind === 'nuit' || R.wtf.kind === 'disco') wtfFx(null);
    if (R.wtf.kind === 'ralenti') game.timeScale = 1;
    R.chickens.forEach(function (c) { R.ctx.world.remove(c.body); if (c.mesh) R.ctx.scene.remove(c.mesh); var i = R.ctx.dynamic.indexOf(c); if (i >= 0) R.ctx.dynamic.splice(i, 1); });
    R.chickens = [];
    R.wtf = null;
  }
  function updateWtf(t, dt) {
    var R = game.race;
    if ((Net.isHost || game.solo) && !R.finished && t > R.nextWtf && !R.wtf && !(R.lvl && R.lvl.noWtf)) {
      if (R.lvl && R.lvl.busyAt && R.lvl.busyAt(t)) { R.nextWtf = t + 6; return; } // one big disruption at a time
      var keysW = Object.keys(WTF), kind = keysW[(Math.random() * keysW.length) | 0];
      R.nextWtf = t + 50 + Math.random() * 25;
      var at = t + 2.5;
      if (!game.solo) Net.send({ type: 'wtf', kind: kind, at: at });
      startWtf(kind, at);
    }
    var w = R.wtf; if (!w) return;
    if (t >= w.until) { endWtf(); return; }
    if (t < w.at) { $('center').textContent = '' + WTF[w.kind].name; return; }
    if (!w.started) {
      w.started = true; sfx('power'); R.shake = 0.25;
      $('center').textContent = WTF[w.kind].name + ' !'; setTimeout(function () { if ($('center').textContent.indexOf('!') > 0) $('center').textContent = ''; }, 1600);
      if (w.kind === 'lune') R.ctx.world.gravity.set(0, -7, 0);
      if (w.kind === 'tetes') setHeads(2.1);
      if (w.kind === 'nuit') wtfFx({ bg: 'radial-gradient(circle at 50% 58%, rgba(0,0,0,0) 10%, rgba(0,0,10,.55) 22%, rgba(0,0,12,.96) 40%)' });
      if (w.kind === 'disco') wtfFx({ bg: 'linear-gradient(120deg, rgba(255,40,180,.55), rgba(40,200,255,.55), rgba(255,230,40,.55), rgba(120,255,90,.55))', blend: 'overlay', anim: 'wtfHue 1.2s linear infinite' });
      if (w.kind === 'ralenti') game.timeScale = 0.4;
      if (w.kind === 'disco' && window.playSnd) playSnd('skeleton', 0.8);
      if ((w.kind === 'ballons' || w.kind === 'caisses') && R.lvl && R.lvl.kit) {
        var pp = R.rig.position(), KK = R.lvl.kit, FC = [0xff4f9a, 0xffd23f, 0x2ad0ff, 0x8a5cff, 0x3aea7a];
        for (var bi = 0; bi < 12; bi++) { var rr = KK.prop(w.kind === 'ballons' ? 'beach' : 'crate', pp.x + (Math.random() - 0.5) * 10, pp.y + 8 + Math.random() * 10, pp.z + (Math.random() - 0.5) * 16, { s: w.kind === 'ballons' ? 2.2 : 1.3, color: FC[bi % 5] }); if (rr) rr.body.velocity.set(0, -4, 0); }
      }
      if (w.kind === 'poulets') {
        var p = R.rig.position();
        for (var i = 0; i < 22; i++) {
          var rec = R.ctx.addBox({ size: [0.38, 0.34, 0.5], pos: [p.x + (Math.random() - 0.5) * 9, p.y + 7 + Math.random() * 8, p.z + 2 + Math.random() * 14], mass: 0.6, color: 0xf4f1ea, material: R.ctx.materials.bouncy });
          if (rec.mesh) { var comb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.2), new THREE.MeshLambertMaterial({ color: 0xd8261c })); comb.position.set(0, 0.22, 0.12); rec.mesh.add(comb); var beak = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.1), new THREE.MeshLambertMaterial({ color: 0xf2a516 })); beak.position.set(0, 0.05, 0.3); rec.mesh.add(beak); }
          R.chickens.push(rec);
        }
      }
    }
    if (w.kind === 'tetes') setHeads(2.1); // also covers players who joined the view late
    if (w.kind === 'disco' && Math.random() < 0.5) { var dp = R.rig.position(); part({ x: dp.x + (Math.random() - 0.5) * 10, y: dp.y + 5 + Math.random() * 3, z: dp.z + (Math.random() - 0.5) * 10 }, [0xff3ab8, 0x3ad8ff, 0xffe23a, 0x7aff5a][(Math.random() * 4) | 0], 0.35, 1.4, { x: 0, y: -3, z: 0 }); }
  }

  // ---------------- grab ----------------
  var GRAB_PARTS = [1, 2, 0, 3, 5, 4, 6];
  function updateGrab(dt) {
    var R = game.race, rig = R.rig;
    if (R.mode === 'ring') { rig.grab = null; return; }
    if (rig.grabbing && !R.grabId && rig.knocked <= 0) {
      var hands = rig.handsPosition(), best = null, bestD = 0.62;
      Object.keys(R.remotes).forEach(function (id) {
        if (R.mode === 'ring' && !(isFighter(Net.id) && isFighter(id))) return;
        var rm = R.remotes[id];
        GRAB_PARTS.forEach(function (pi) {
          var q = rm.partPosition(pi), d = Math.sqrt((q.x - hands.x) * (q.x - hands.x) + (q.y - hands.y) * (q.y - hands.y) + (q.z - hands.z) * (q.z - hands.z));
          if (d < bestD) { bestD = d; best = { id: id, part: pi }; }
        });
      });
      if (best) {
        R.grabId = best.id; R.grabT = 0;
        rig.grab = { target: function () { var r = R.remotes[best.id]; return r ? r.partPosition(best.part) : null; } };
        Net.sendTo(best.id, { type: 'grab', on: true });
        sfx('punch');
      }
    }
    if (R.grabId) {
      R.grabT += dt;
      if (!rig.grab || !R.remotes[R.grabId] || R.grabT > 3) releaseGrab(true);
    }
    if (R.grabbedBy) {
      R.grabbedT += dt;
      if (R.grabbedT > 3.6 || !R.remotes[R.grabbedBy] || rig.knocked > 0.5) clearGrabbed();
    }
  }
  function releaseGrab(throwIt) {
    var R = game.race, id = R.grabId; if (!id) return;
    R.grabId = null; R.rig.grab = null;
    if (throwIt && R.grabT > 0.35 && R.remotes[id]) {
      var f = R.rig.forward(), v = R.rig.velocity();
      Net.sendTo(id, { type: 'hit', v: { x: f.x * 8 + v.x * 0.5, y: 5.5, z: f.z * 8 + v.z * 0.5 }, stun: 1.0, throw: true, dmg: R.mode === 'ring' ? 10 : 0 });
      sfx('dive');
    } else Net.sendTo(id, { type: 'grab', on: false });
  }
  function clearGrabbed() {
    var R = game.race; if (!R) return;
    R.grabbedBy = null; if (R.rig) R.rig.grabbedBy = null;
  }

  // ---------------- race tick ----------------
  function insideBox(p, b, pad) {
    pad = pad || 0;
    return Math.abs(p.x - b.x) <= b.w / 2 + pad && Math.abs(p.y - b.y) <= b.h / 2 + pad && Math.abs(p.z - b.z) <= b.d / 2 + pad;
  }
  var BPMS = { parc: 126, chantier: 128, docks: 124, toits: 130, rue: 132, laverie: 130, parking: 128, plage: 124, ring: 132 };
  function levelBpm(L) { return (L && L.bpm) || BPMS[L && L.id] || 128; }
  // The music (audio.js ARR) lands section A on GO; the beat game is only live during the drops.
  var RSEG = [['A', 8], ['build', 4], ['drop', 16], ['break', 8], ['build', 4], ['drop', 16], ['A', 8]];
  function rhythmZone(t) {
    var R = game.race, bars = Math.max(0, t) * R.bpm / 240, abs = bars + 4 + (R.L && R.L.size === 'petite' ? 8 : 0);
    if (abs >= 68) abs = 12 + (abs - 68) % 56;
    var b = 4;
    for (var i = 0; i < RSEG.length; i++) { if (abs < b + RSEG[i][1]) return { n: RSEG[i][0], left: b + RSEG[i][1] - abs }; b += RSEG[i][1]; }
    return { n: 'A', left: 1 };
  }
  // jump or punch right on the beat during a drop: speed boost up to x3.
  // Any off-beat press dirties the current beat (no boost on it); spamming (2+ misses quickly) slows you down.
  window.__rhythmZone = function (t) { return rhythmZone(t); };
  window.__botWings = function (b) { toast('' + esc(b.name) + ' a eu les ailes !'); sfx('wow'); spawnRing(b.rig.chestPosition(), 0xffffff); };
  function beatAction() {
    return; // rhythm mode: no beat mechanic any more (speed + boost pads + slipstream instead)
    var R = game.race, t = raceTime(); if (!R || R.mode !== 'race' || !R.rhythm || t < 0.3 || R.finished) return;
    if (rhythmZone(t).n !== 'drop') return;
    var b = t * R.bpm / 60, err = Math.abs(b - Math.round(b)) * 60 / R.bpm, beatN = Math.round(b);
    var el = $('beatTxt');
    if (err < 0.11 && beatN !== R.lastBeatHit && R.dirtyBeat !== beatN) {
      if (R.dropHits > 0 && R.lastBeatHit < beatN - 4) R.dropMiss = (R.dropMiss || 0) + 1; // long gap counts as a miss // of 3+ beats: not a perfect drop
      R.beatCombo = R.lastBeatHit >= beatN - 4 ? R.beatCombo + 1 : 1; // no cap: it gets out of hand on purpose
      R.dropHits = (R.dropHits || 0) + 1;
      if ((R.dropMiss || 0) <= 3 && R.dropHits >= 16 && !R.dropWinged && R.wingsT <= 0) { R.dropWinged = true; R.wingBonus = true; grantWings(10); }
      R.lastBeatHit = beatN; R.beatBoostT = 1.6; R.speedFlash = 0.35; R.beatMiss = Math.max(0, R.beatMiss - 1);
      el.style.color = '#ffd23f';
      el.textContent = (err < 0.045 ? 'PARFAIT !' : 'EN RYTHME') + (R.beatCombo > 1 ? ' x' + R.beatCombo : '');
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
      var f = R.rig.forward(), kick = 1.2 * Math.pow(R.beatCombo, 0.75); R.rig.addVel(new CANNON.Vec3(f.x * kick, 0, f.z * kick));
      return;
    }
    // miss (off-beat, or a second press on the same beat)
    R.dirtyBeat = err < 0.11 ? beatN : Math.ceil(b); // the next beat can't be scored by mashing through it
    R.beatCombo = 0; R.beatBoostT = 0; R.beatMiss += 1; R.dropPerfect = false; R.dropMiss = (R.dropMiss || 0) + 1;
    if (R.beatMiss >= 2) {
      R.beatPenT = 0.9; R.beatMiss = 1;
      el.style.color = '#ff4d4d'; el.textContent = 'HORS TEMPO';
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    }
  }
  // ---------------- power-up visuals + speed trails ----------------
  var glowTex = null;
  function getGlow() {
    if (glowTex) return glowTex;
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d');
    var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); return glowTex;
  }
  function glowSprite(col, size) {
    var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlow(), color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.set(size, size, 1); return s;
  }
  function part(pos, col, size, life, vel, shrink) {
    var R = game.race; if (!R || R.parts.length > 260) return;
    var s = glowSprite(col, size); s.position.set(pos.x, pos.y, pos.z); R.ctx.scene.add(s);
    R.parts.push({ s: s, t: 0, life: life, v: vel || { x: 0, y: 0, z: 0 }, size: size, shrink: shrink !== false });
  }
  function spawnDome(c) { if (window.Destruct) Destruct.blast(c.x, c.y, c.z, 6, 12, { maxVol: 14 });
    var R = game.race; if (!R) return;
    var m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.set(c.x, c.y, c.z); R.ctx.scene.add(m); R.parts.push({ dome: m, t: 0, life: 0.45 });
    spawnRing(c, 0xffd23f); spawnRing({ x: c.x, y: c.y - 0.8, z: c.z }, 0xffffff); sfx('boom');
    for (var i = 0; i < 24; i++) { var a = i / 24 * Math.PI * 2; part(c, i % 2 ? 0xffd23f : 0xffffff, 0.7, 0.5, { x: Math.cos(a) * 14, y: 1 + Math.random() * 3, z: Math.sin(a) * 14 }); }
  }
  function rigOf(id) { var R = game.race; if (id === Net.id) return R.rig; if (R.remotes[id]) return R.remotes[id]; if (R.botsInit) { var bb = Bots.list().filter(function (b) { return b.id === id; })[0]; return bb ? bb.rig : null; } return null; }
  var TRAIL_N = 16;
  // ---- slipstream (aspiration): stay right behind a rival, the gauge fills, then a turbo kick
  function draftStep(ids, dt, t) {
    var R = game.race; if (!R || R.mode !== 'race' || t < 0.5) return;
    var local = []; if (!R.spec && R.finishTimes[Net.id] == null) local.push(Net.id); if (R.botsInit) Bots.list().forEach(function (b) { if (b.finished == null) local.push(b.id); });
    local.forEach(function (id) {
      var rg = rigOf(id); if (!rg) return;
      var v = rg.velocity(), sp = Math.sqrt(v.x * v.x + v.z * v.z), p = rg.position(), hit = null;
      if (sp > 4) {
        var ux = v.x / sp, uz = v.z / sp;
        ids.forEach(function (o) { if (o === id || hit) return; var q = rigOf(o); if (!q || (q.hasPose && !q.hasPose())) return; var qp = q.position(), dx = qp.x - p.x, dz = qp.z - p.z, d = Math.sqrt(dx * dx + dz * dz);
          if (d > 1.0 && d < 7 && Math.abs(qp.y - p.y) < 1.5 && (dx * ux + dz * uz) / d > 0.9) hit = qp; });
      }
      if (hit) {
        rg._draftC = (rg._draftC || 0) + dt;
        if (Math.random() < dt * 30) { var a = Math.random() * 6.28; part({ x: p.x + Math.cos(a) * 0.7 + v.x * 0.12, y: p.y + 0.3 + Math.sin(a) * 0.6, z: p.z + Math.sin(a) * 0.7 + v.z * 0.12 }, 0xffffff, 0.12, 0.25, { x: -v.x * 1.4, y: 0, z: -v.z * 1.4 }); }
        if (rg._draftC >= 1.3) {
          rg._draftC = 0; rg._draftB = t + 1.8; spawnRing(p, 0x3fe0ff);
          if (id === Net.id) { sfx('whoosh'); sfx('power'); flashNote('ASPIRATION ! TURBO'); R.speedFlash = 0.4; }
          else { var bb = Bots.list().filter(function (b) { return b.id === id; })[0]; if (bb) bb.draftUntil = t + 1.8; }
        }
      } else rg._draftC = Math.max(0, (rg._draftC || 0) - dt * 1.5);
      if (rg._draftB > t && Math.random() < dt * 25) part({ x: p.x, y: p.y - 0.2, z: p.z }, 0x3fe0ff, 0.5, 0.3, { x: -v.x * 0.3, y: 0.5, z: -v.z * 0.3 });
    });
    var me = R.rig, el = $('draft');
    if (el) { var c = me._draftC || 0, on = me._draftB > t; el.style.display = (c > 0.05 || on) && !R.spec ? 'block' : 'none'; el.firstChild.textContent = on ? 'TURBO !' : 'ASPIRATION'; el.lastChild.firstChild.style.width = (on ? 100 : Math.min(100, c / 1.3 * 100)) + '%'; }
  }
  // rhythm mode: neon afterimages (light ghost copies of the body that fade) + tiny neon sparks
  var GH_N = 7;
  function neonGhosts(tr, rg, dt, t) {
    var R = game.race, ms = rg.meshes || null; if (!ms || !ms.length) return;
    if (!tr.gh) {
      tr.gh = []; tr.ghT = 0;
      for (var i = 0; i < GH_N; i++) {
        var mat = new THREE.MeshBasicMaterial({ color: tr.pal[i % 2 ? 2 : 0], transparent: true, opacity: 0, depthWrite: false });
        var g = new THREE.Group(); g.visible = false;
        ms.forEach(function (m) { var c = m.clone(true); c.traverse(function (o) { if (o.isMesh || o.isSprite) { if (o.isSprite) o.visible = false; else { o.material = mat; o.castShadow = false; o.receiveShadow = false; } } }); g.add(c); });
        R.ctx.scene.add(g); tr.gh.push({ g: g, mat: mat, age: 9 });
      }
    }
    tr.ghT -= dt;
    if (tr.k > 0.35 && tr.ghT <= 0) {
      tr.ghT = 0.055; var o = tr.gh[tr.ghI = ((tr.ghI || 0) + 1) % GH_N]; o.age = 0; o.g.visible = true;
      for (var j = 0; j < ms.length && j < o.g.children.length; j++) { var s = ms[j], d = o.g.children[j]; d.position.copy(s.position); d.quaternion.copy(s.quaternion); d.scale.copy(s.scale); d.visible = s.visible; }
      if (Math.random() < 0.25) { var p = rg.position(); part({ x: p.x + (Math.random() - 0.5) * 0.5, y: p.y - 0.6 + Math.random() * 1.4, z: p.z + (Math.random() - 0.5) * 0.5 }, tr.pal[Math.random() < 0.5 ? 0 : 2], 0.16, 0.35, { x: (Math.random() - 0.5) * 0.6, y: 0.4, z: (Math.random() - 0.5) * 0.6 }, true); }
    }
    tr.gh.forEach(function (o) { if (!o.g.visible) return; o.age += dt; var f = 1 - o.age / 0.4; if (f <= 0) { o.g.visible = false; return; } o.mat.opacity = 0.17 * f * f * Math.min(1, o.age / 0.08) * Math.min(1, tr.k * 1.4); });
  }
  function trailFor(id) {
    var R = game.race, tr = R.trails[id]; if (tr) return tr;
    var mk = function (col, op) {
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 3), 3));
      var idx = []; for (var i = 0; i < TRAIL_N - 1; i++) { var a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
      var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.frustumCulled = false; m.userData.op = op; R.ctx.scene.add(m); return m;
    };
    var pal = [0x3fe0ff, 0xffffff, 0x8a7dff];
    if (R.rhythm) { var TP = [[0xff2bd6, 0xffffff, 0xffd23f], [0x3fe0ff, 0xffffff, 0x7dff6a], [0xff6a13, 0xffd23f, 0xff2a2a], [0x8a3aff, 0xffffff, 0x3fe0ff], [0x7dff6a, 0xffffff, 0xffd23f], [0xffffff, 0xff2bd6, 0x3fe0ff]], hsh = 0; for (var hi = 0; hi < id.length; hi++) hsh = (hsh * 31 + id.charCodeAt(hi)) | 0; var ri = R.roster ? R.roster.indexOf(id) : -1; pal = TP[(ri >= 0 ? ri : Math.abs(hsh)) % TP.length]; }
    tr = R.trails[id] = { hist: [], last: null, spd: 0, a: mk(pal[0], 0.75), b: mk(pal[1], 0.9), b2: mk(pal[2], 0.6), k: 0, pal: pal };
    return tr;
  }
  // race progress along lvl.route (checkpoints + turn waypoints + finish), 3D so spirals work
  function routeProgress(pos) {
    var R = game.race, rt = (R.lvl && R.lvl.route) || (R.lvl && R.lvl.checkpoints) || [];
    if (rt.length < 2) return pos.z;
    var best = 1e9, prog = 0;
    for (var i = 0; i < rt.length - 1; i++) {
      var a = rt[i], b = rt[i + 1], abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, L2 = abx * abx + aby * aby + abz * abz || 1;
      var u = Math.max(0, Math.min(1, ((pos.x - a.x) * abx + (pos.y - a.y) * aby + (pos.z - a.z) * abz) / L2));
      var dx = a.x + abx * u - pos.x, dy = (a.y + aby * u - pos.y) * 2, dz = a.z + abz * u - pos.z, d = dx * dx + dy * dy + dz * dz;
      if (d < best) { best = d; prog = i + u; }
    }
    return prog;
  }
  // id of the racer in front (still racing). notMe: skip myself
  function leaderId(notMe) {
    var R = game.race; if (!R) return null;
    var best = null, bp = -1e9;
    [Net.id].concat(Object.keys(R.remotes)).forEach(function (id) {
      if (notMe && id === Net.id) return;
      if (R.finishTimes && R.finishTimes[id] != null) return;
      var rg = rigOf(id); if (!rg) return;
      var pr = routeProgress(rg.position()); if (pr > bp) { bp = pr; best = id; }
    });
    return best;
  }
  // racers still running ahead of me (players and bots), leader first
  function racersAhead() {
    var R = game.race; if (!R) return [];
    var ids = [Net.id].concat(Object.keys(R.remotes)); if (R.botsInit && window.Bots) Bots.list().forEach(function (b) { ids.push(b.id); });
    var mine = routeProgress(R.rig.position()), out = [];
    ids.forEach(function (id) { if (id === Net.id || (R.finishTimes && R.finishTimes[id] != null)) return; var rg = rigOf(id); if (!rg) return; var pr = routeProgress(rg.position()); if (pr > mine - 0.3) out.push({ id: id, p: pr }); });
    return out.sort(function (a, b) { return b.p - a.p; }).map(function (o) { return o.id; });
  }
  function spawnMeteor(from, m) {
    var R = game.race; if (!R) return;
    var st = m.style || 'rock', col = st === 'orb' ? 0x3ae8ff : st === 'bolt' ? 0xfff27a : 0xff4a10;
    var rock = new THREE.Mesh(st === 'orb' ? new THREE.SphereGeometry(0.9, 18, 12) : st === 'bolt' ? new THREE.CylinderGeometry(0.12, 0.35, 60, 6) : new THREE.IcosahedronGeometry(st === 'rock' && m.off ? 0.9 : 1.3, 0),
      st === 'rock' ? new THREE.MeshLambertMaterial({ color: 0x5a3a2a, emissive: 0xff4a10, emissiveIntensity: 0.7 }) : new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: st === 'bolt' ? 0 : 0.9 }));
    var glow = glowSprite(st === 'orb' ? 0x3ae8ff : st === 'bolt' ? 0xfff6b0 : 0xff7a20, st === 'orb' ? 5 : 6);
    var mark = new THREE.Mesh(new THREE.RingGeometry(2.5, 3.1, 32), new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
    mark.rotation.x = -Math.PI / 2;
    [rock, glow, mark].forEach(function (o) { R.ctx.scene.add(o); });
    R.meteors.push({ to: m.to, at: m.at, t0: raceTime(), rock: rock, glow: glow, mark: mark, lock: null, from: from, st: st, off: m.off || null });
    if (st !== 'rock' || !m.off) sfx('power');
    if (st !== 'rock' || m.off) { if (m.to === Net.id) { toast(esc(R.names[from] || '?') + (st === 'orb' ? ' t\'envoie une BOULE D\'ÉNERGIE ! Écarte-toi !' : st === 'bolt' ? ' appelle la FOUDRE ! Bouge !' : ' fait pleuvoir des MÉTÉORES !')); R.shake = 0.2; } return; }
    if (m.to === Net.id) { toast('' + esc(R.names[from] || '?') + ' t\'envoie une MÉTÉORITE ! Bouge !'); R.shake = 0.2; }
    else toast('Météorite sur ' + esc(R.names[m.to] || '?') + ' !');
  }
  window.__meteorSelf = function () { spawnMeteor(Net.id, { to: Net.id, at: raceTime() + 2.6 }); };
  var LH = { flash: function (t) { flashNote(t); }, center: function (t) { $('center').textContent = t; }, toast: function (h) { toast(h); }, sfx: function (k) { sfx(k); }, shake: function (v) { var R = game.race; if (R) R.shake = Math.max(R.shake || 0, v); }, part: function (p, c, s, l, v) { part(p, c, s, l, v); } };
  // ---- MDMA: a pill thrown in an arc from the thrower's hand to the target; whoever it hits gets a very warped view for 5 s ----
  function spawnPill(from, m) {
    var R = game.race; if (!R) return; var src = rigOf(from); if (!src) return;
    var g = new THREE.Group(), a = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff5ad8 })), b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: 0x8af0ff }));
    a.scale.set(1, 1, 1.6); b.scale.set(1, 1, 1.6); a.position.z = 0.12; b.position.z = -0.12; g.add(a); g.add(b); g.add(glowSprite(0xff7ae8, 1.6));
    var f = src.fistPosition ? src.fistPosition() : src.chestPosition(); g.position.set(f.x, f.y, f.z); R.ctx.scene.add(g);
    (R.pills || (R.pills = [])).push({ from: from, to: m.to, t0: raceTime(), at: m.at, g: g, p0: { x: f.x, y: f.y, z: f.z } });
    sfx('swing'); if (m.to === Net.id) toast(esc(R.names[from] || '?') + ' te lance une pilule de MDMA !');
  }
  // ---------------- MECHA: the first to finish pilots a giant walker on the sides of the course ----------------
  function mechaCoursePts(R) { return R.lvl.walkPts || (R.lvl.route || R.lvl.checkpoints || []).map(function (g) { return { x: g.x, z: g.z, y: g.y - 2, w: g.w || 10 }; }); }
  function mechaNearest(R, x, z) { var P = mechaCoursePts(R), best = null, bd = 1e9; for (var i = 0; i < P.length; i++) { var q = P[i]; if (q.zone) continue; var d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; best = q; } } return { p: best, d: bd }; }
  function mechaMake(R, id, color) { var v = Mecha.create(THREE, color); R.ctx.scene.add(v.root); return v; }
  function mechaStart(R) {
    if (R.mecha) return;
    // land next to the closest racer still on the course, off to the side
    var me = R.rig.position(), tgt = null, td = 1e9; others(R).forEach(function (o) { var q = o.rig.position(); var d = Math.hypot(q.x - me.x, q.z - me.z); if (!R.finishTimes[o.id] && d < td) { td = d; tgt = q; } });
    var base = tgt || me, n = mechaNearest(R, base.x, base.z), x = base.x, z = base.z;
    if (n.p) { var dx = x - n.p.x, dz = z - n.p.z, dl = Math.hypot(dx, dz); if (dl < 0.5) { dx = 1; dz = 0; dl = 1; } x = n.p.x + dx / dl * (n.p.w / 2 + 9); z = n.p.z + dz / dl * (n.p.w / 2 + 9); }
    var v = mechaMake(R, Net.id, me0Color());
    R.mecha = { mine: true, v: v, x: x, z: z, y: n.p ? n.p.y - 0.4 : 0, yaw: 0, drop: 1, fireCd: 0, slamCd: 0, pod: 0, missiles: [], sendT: 0, in: {} };
    v.root.position.set(x, R.mecha.y + 60, z);
    flashNote('MECHA ! Clic : missiles / Clic droit ou F : poing'); sfx('power'); R.shake = 0.5;
    Net.send({ type: 'mecha', st: [x, z, 0, 0], y: R.mecha.y });
  }
  function me0Color() { try { return (game.me && game.me.color) || 0xff7a1a; } catch (e) { return 0xff7a1a; } }
  function mechaBlast(R, p, r, force, up, owner) {
    spawnDome({ x: p.x, y: p.y + 1, z: p.z }); spawnRing(p, 0xff7a1a); sfx('boom');
    for (var j = 0; j < 26; j++) { var a = Math.random() * 6.283, sp = 5 + Math.random() * 9; part({ x: p.x, y: p.y + 0.5, z: p.z }, [0xff6a13, 0xffd23f, 0x553322][j % 3], 1.1, 0.9, { x: Math.cos(a) * sp, y: 4 + Math.random() * 8, z: Math.sin(a) * sp }); }
    var me = R.rig.position(), dme = Math.hypot(me.x - p.x, me.z - p.z); R.shake = Math.max(R.shake || 0, dme < 30 ? 0.6 : 0.2);
    if (!owner) return;
    if (window.Destruct) Destruct.blast(p.x, p.y, p.z, r * 0.8, force, { maxVol: 30, maxN: 8 });
    others(R).forEach(function (o) { var q = o.rig.position(), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < r && Math.abs(q.y - p.y) < 6) { var k = 1 - d / r * 0.6, iv = 1 / Math.max(d, 0.4); hitOther(o, { x: dx * iv * force * k, y: up * k, z: dz * iv * force * k }, 1.8); } });
  }
  function mechaAim(R, M) {
    var ray = new THREE.Raycaster(); ray.setFromCamera({ x: 0, y: 0 }, camera); ray.far = 160;
    var h = ray.intersectObjects(R.camBlockers, false).filter(function (q) { return q.distance > 20; })[0];
    if (h) return h.point;
    var o = ray.ray.origin, d = ray.ray.direction, gy = M.y; if (d.y < -0.02) { var tt = (gy - o.y) / d.y; if (tt > 0 && tt < 160) return o.clone().addScaledVector(d, tt); }
    return o.clone().addScaledVector(d, 70);
  }
  function mechaMissile(R, M, from, to, owner) {
    var g = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.4, 8), new THREE.MeshStandardMaterial({ color: 0xdedede, metalness: 0.5, roughness: 0.4 })); body.rotation.x = Math.PI / 2; g.add(body);
    var tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0xd23a1e })); tip.rotation.x = Math.PI / 2; tip.position.z = 0.95; g.add(tip); g.add(glowSprite(0xff8a2a, 1.8));
    g.position.set(from.x, from.y, from.z); R.ctx.scene.add(g);
    var dist = Math.hypot(to.x - from.x, to.z - from.z);
    M.missiles.push({ g: g, a: { x: from.x, y: from.y, z: from.z }, b: { x: to.x, y: to.y, z: to.z }, t: 0, dur: Math.max(0.5, dist / 45), arc: 4 + dist * 0.12, owner: owner });
    sfx('swing');
  }
  function mechaNet(R, from, m) {
    if (from === Net.id) return;
    var M = (R.mechas || (R.mechas = {}))[from];
    if (!M) { M = R.mechas[from] = { mine: false, v: mechaMake(R, from, 0x7a8aff), x: m.st ? m.st[0] : 0, z: m.st ? m.st[1] : 0, y: m.y || 0, yaw: 0, missiles: [], tx: 0, tz: 0, spd: 0 }; M.v.root.position.set(M.x, M.y, M.z); }
    if (m.st) { M.tx = m.st[0]; M.tz = m.st[1]; M.yaw = m.st[2]; M.spd = m.st[3]; if (m.y != null) M.y = m.y; }
    if (m.mis) mechaMissile(R, M, { x: m.mis[0], y: m.mis[1], z: m.mis[2] }, { x: m.mis[3], y: m.mis[4], z: m.mis[5] }, false);
    if (m.slam) M.v.punch();
  }
  function mechaStepMissiles(R, M, dt) {
    for (var i = M.missiles.length - 1; i >= 0; i--) {
      var ms = M.missiles[i]; ms.t += dt; var k = Math.min(1, ms.t / ms.dur), a = ms.a, b = ms.b;
      var x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, y = a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * ms.arc;
      ms.g.lookAt(x, y, z); ms.g.position.set(x, y, z);
      if (Math.random() < 0.9) part({ x: x, y: y, z: z }, Math.random() < 0.5 ? 0xbbbbbb : 0xff8a2a, 1.0, 0.6, { x: 0, y: 1, z: 0 });
      if (k >= 1) { R.ctx.scene.remove(ms.g); M.missiles.splice(i, 1); mechaBlast(R, b, 5.5, 16, 11, ms.owner); }
    }
  }
  function updateMecha(R, dt) {
    if (R.mechas) Object.keys(R.mechas).forEach(function (id) { var M = R.mechas[id], v = M.v; M.x += (M.tx - M.x) * Math.min(1, dt * 6); M.z += (M.tz - M.z) * Math.min(1, dt * 6);
      v.root.position.set(M.x, M.y, M.z); var dy = Math.atan2(Math.sin(M.yaw - v.root.rotation.y), Math.cos(M.yaw - v.root.rotation.y)); v.root.rotation.y += dy * Math.min(1, dt * 6);
      var wasP = v.punchT; v.update(dt, M.spd); if (wasP >= 0 && wasP < 0.52 && v.punchT >= 0.52) mechaBlast(R, mechaSlamPt(M), 8, 20, 14, false);
      mechaStepMissiles(R, M, dt); });
    var M = R.mecha; if (!M) return; var v = M.v;
    if (R.ended) return;
    if (M.drop > 0) { M.drop = Math.max(0, M.drop - dt * 1.1); v.root.position.set(M.x, M.y + 60 * M.drop * M.drop, M.z); v.update(dt, 0); if (M.drop === 0) mechaBlast(R, { x: M.x, y: M.y, z: M.z }, 9, 18, 14, true); return; }
    var I = M.in || {}, il = Math.hypot(I.x || 0, I.z || 0), spd = 0;
    if (il > 0.1) {
      var ux = I.x / il, uz = I.z / il; spd = 10;
      var nx = M.x + ux * spd * dt, nz = M.z + uz * spd * dt;
      // stay beside the course: never on it, never too far
      var n = mechaNearest(R, nx, nz);
      if (n.p) { var min = n.p.w / 2 + 6, max = n.p.w / 2 + 34, dx = nx - n.p.x, dz = nz - n.p.z, dl = Math.hypot(dx, dz) || 1; if (dl < min) { nx = n.p.x + dx / dl * min; nz = n.p.z + dz / dl * min; } else if (dl > max) { nx = n.p.x + dx / dl * max; nz = n.p.z + dz / dl * max; } M.y += ((n.p.y - 0.4) - M.y) * Math.min(1, dt * 2); }
      M.x = nx; M.z = nz;
      var ty = Math.atan2(ux, uz), dyw = Math.atan2(Math.sin(ty - M.yaw), Math.cos(ty - M.yaw)); M.yaw += dyw * Math.min(1, dt * 4);
    }
    v.root.position.set(M.x, M.y, M.z); v.root.rotation.y = M.yaw;
    var wasP = v.punchT; v.update(dt, spd);
    v.steps.forEach(function () { var me = R.rig.position(); if (Math.hypot(me.x - M.x, me.z - M.z) < 40) R.shake = Math.max(R.shake || 0, 0.15); sfx('knock');
      others(R).forEach(function (o) { var q = o.rig.position(), dx = q.x - M.x, dz = q.z - M.z, d = Math.hypot(dx, dz); if (d < 5) hitOther(o, { x: dx / Math.max(d, 0.5) * 12, y: 8, z: dz / Math.max(d, 0.5) * 12 }, 1.2); }); });
    M.fireCd -= dt; M.slamCd -= dt;
    if (I.fire && M.fireCd <= 0) { M.fireCd = 0.3; M.pod++; v.fire(); var a = v.podWorld(M.pod), b = mechaAim(R, M); mechaMissile(R, M, a, b, true); Net.send({ type: 'mecha', mis: [a.x, a.y, a.z, b.x, b.y, b.z] }); }
    if (I.slam && M.slamCd <= 0 && v.punch()) { M.slamCd = 1.5; Net.send({ type: 'mecha', slam: 1 }); sfx('swing'); }
    if (wasP >= 0 && wasP < 0.52 && v.punchT >= 0.52) mechaBlast(R, mechaSlamPt(M), 8, 20, 14, true);
    mechaStepMissiles(R, M, dt);
    M.sendT -= dt; if (M.sendT <= 0) { M.sendT = 0.1; Net.send({ type: 'mecha', st: [+M.x.toFixed(2), +M.z.toFixed(2), +M.yaw.toFixed(3), spd], y: M.y }); }
  }
  function mechaSlamPt(M) { var f = M.v.fistWorld(); return { x: f.x, y: M.y, z: f.z }; }
  window.__mecha = function () { var R = game.race; if (R) mechaStart(R); return !!R.mecha; };
  window.__high = function () { var R = game.race; if (R) R.highT = raceTime() + 5; };
  function updatePills(dt, t) {
    var R = game.race; if (!R.pills) return;
    for (var i = R.pills.length - 1; i >= 0; i--) {
      var P = R.pills[i], rg = rigOf(P.to), k = Math.min(1, (t - P.t0) / Math.max(0.1, P.at - P.t0));
      if (!rg) { R.ctx.scene.remove(P.g); R.pills.splice(i, 1); continue; }
      var q = rg.chestPosition(), x = P.p0.x + (q.x - P.p0.x) * k, z = P.p0.z + (q.z - P.p0.z) * k, y = P.p0.y + (q.y - P.p0.y) * k + Math.sin(k * Math.PI) * (2 + Math.hypot(q.x - P.p0.x, q.z - P.p0.z) * 0.12);
      P.g.position.set(x, y, z); P.g.rotation.x += dt * 14; P.g.rotation.y += dt * 9;
      if (Math.random() < 0.6) part({ x: x, y: y, z: z }, Math.random() < 0.5 ? 0xff5ad8 : 0x8af0ff, 0.8, 0.5, { x: 0, y: 1, z: 0 });
      if (k >= 1) {
        R.ctx.scene.remove(P.g); R.pills.splice(i, 1);
        for (var j = 0; j < 24; j++) { var an = Math.random() * 6.283, sp = 2 + Math.random() * 5; part(q, [0xff5ad8, 0x8af0ff, 0xfff27a, 0x7aff8a][j % 4], 0.9, 0.9, { x: Math.cos(an) * sp, y: 2 + Math.random() * 5, z: Math.sin(an) * sp }); }
        spawnRing(q, 0xff5ad8); sfx('pick');
        if (P.to === Net.id) { R.highT = t + 5; flashNote('T\'ES DÉFONCÉ !'); R.shake = 0.3; }
        else { var bb = Bots.list().filter(function (b) { return b.id === P.to; })[0]; if (bb && (Net.isHost || game.solo)) { bb.rig.applyHit(new CANNON.Vec3((Math.random() - 0.5) * 6, 5, (Math.random() - 0.5) * 6), 2.2); } }
      }
    }
  }

  // ---- FEU (sensual pink fireball: the target dances while burning) / GLACE (ice cone: the target is frozen in a block) ----
  // Both are charged: hold E (bigger, slower to charge), release to fire straight ahead. The projectiles have glowing white eyes.
  function elemEyes(g, r, z) { [-1, 1].forEach(function (s) { var e = new THREE.Mesh(new THREE.BoxGeometry(r * 0.28, r * 0.2, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff })); e.position.set(s * r * 0.3, r * 0.2, z); g.add(e); var gl = glowSprite(0xffffff, r * 0.9); gl.position.copy(e.position); g.add(gl); }); }
  var ADD = THREE.AdditiveBlending;
  function flameMat(c, o, add) { return new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: add ? ADD : THREE.NormalBlending, depthWrite: false }); }
  function elemMesh(k, r) {
    var g = new THREE.Group(), L = [];
    if (k === 'feu') { // flamèche: a little arrow of fire — sharp white-hot tip, slim pink shaft, flickering flame fletching
      var Lr = 1.1 + r * 0.9, th = 0.09 + r * 0.05, tails = [];
      function cone(rad, len, col, op, zOff, back) { var cg = new THREE.ConeGeometry(rad, len, 6); cg.translate(0, len / 2, 0); var m = new THREE.Mesh(cg, col === 'w' ? new THREE.MeshBasicMaterial({ color: 0xfff4f8 }) : flameMat(col, op)); m.rotation.x = back ? -Math.PI / 2 : Math.PI / 2; m.position.z = zOff; g.add(m); return m; }
      cone(th * 1.3, Lr * 0.35, 'w', 1, 0, false); // tip pointing forward (+z)
      cone(th * 2.0, Lr * 0.45, 0xff3aa8, 0.85, 0.02, false).scale.set(1, 1, 1);
      var shaft = new THREE.Mesh(new THREE.CylinderGeometry(th * 0.7, th * 0.45, Lr * 0.6, 6), flameMat(0xff7ac8, 0.9)); shaft.rotation.x = Math.PI / 2; shaft.position.z = -Lr * 0.3; g.add(shaft);
      [[1.3, 1.3, 0xff4ab8, 0.7], [0.95, 1.0, 0xff9a3a, 0.8], [0.6, 0.75, 0xffd0e8, 0.9]].forEach(function (d) { var f = cone(th * d[0], Lr * d[1], d[2], d[3], -Lr * 0.45, true); tails.push(f); });
      for (var w2 = 0; w2 < 3; w2++) { var a3 = w2 / 3 * Math.PI * 2, fl = cone(th * 0.45, Lr * 0.7, w2 % 2 ? 0xff6ad0 : 0xffb04a, 0.8, -Lr * 0.5, true); fl.position.x = Math.cos(a3) * th; fl.position.y = Math.sin(a3) * th; tails.push(fl); }
      elemEyes(g, th * 4, th * 1.2);
      g.userData.anim = function (t) { tails.forEach(function (tm, i) { tm.scale.set(1 + 0.2 * Math.sin(t * 23 + i), 0.7 + 0.5 * Math.abs(Math.sin(t * 17 + i * 1.7)), 1); tm.rotation.z = Math.sin(t * 12 + i) * 0.3; }); };
    } else { // ice: a cluster of jagged crystals
      var im = new THREE.MeshLambertMaterial({ color: 0xbaf0ff, emissive: 0x2a6a9a, transparent: true, opacity: 0.85 });
      for (var j = 0; j < 7; j++) { var cg2 = new THREE.ConeGeometry(r * (j ? 0.3 : 0.45), r * (j ? 1.6 : 2.6), 5); cg2.translate(0, r * (j ? 0.8 : 1.3), 0); var cm = new THREE.Mesh(cg2, im); cm.rotation.set((Math.random() - 0.5) * 1.6, Math.random() * 6, (Math.random() - 0.5) * 1.6); if (!j) cm.rotation.set(0, 0, 0); g.add(cm); }
      g.add(glowSprite(0x9ae8ff, r * 3)); elemEyes(g, r * 0.6, r * 0.3); g.children.forEach(function (o) { if (o.isMesh && o.material.color && o.material.color.getHex() === 0xffffff) o.position.y += r * 1.2; });
      g.userData.anim = function (t) { g.rotation.y = t * 1.5; };
    }
    return g;
  }
  // one ice spike erupting from the ground, bottom to top
  function iceSpike(R, x, y, z, h, w) { var cg = new THREE.ConeGeometry(w, h, 5); cg.translate(0, h / 2, 0); var m = new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ color: Math.random() < 0.5 ? 0xbaf0ff : 0xdaf8ff, emissive: 0x2a5a8a, transparent: true, opacity: 0.9 }));
    m.position.set(x, y - 0.1, z); m.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * 6, (Math.random() - 0.5) * 0.5); m.scale.y = 0.01; R.ctx.scene.add(m); (R.spikes || (R.spikes = [])).push({ m: m, t: 0 }); }
  function elemCharge(from, k) {
    var R = game.race; if (!R) return; R.elemChg = R.elemChg || {}; var old = R.elemChg[from]; if (old) R.ctx.scene.remove(old.g);
    var g = elemMesh(k, 1); R.ctx.scene.add(g); R.elemChg[from] = { k: k, g: g, t0: performance.now() }; sfx(k === 'feu' ? 'flame' : 'ice');
  }
  function elemFire(from, m) {
    var R = game.race; if (!R) return; if (R.elemChg && R.elemChg[from]) { R.ctx.scene.remove(R.elemChg[from].g); delete R.elemChg[from]; }
    var c = m.c, r = (m.k === 'feu' ? 0.35 : 0.3) + c * (m.k === 'feu' ? 1.1 : 0.9), g = elemMesh(m.k, r); g.position.set(m.p[0], m.k === 'glace' ? m.gy : m.p[1], m.p[2]); R.ctx.scene.add(g);
    var sp = m.k === 'feu' ? 30 : 27; g.lookAt(m.p[0] + m.d[0], m.p[1], m.p[2] + m.d[1]);
    (R.elems || (R.elems = [])).push({ k: m.k, from: from, c: c, r: r, g: g, v: { x: m.d[0] * sp, z: m.d[1] * sp }, life: m.k === 'glace' ? 1.3 + c * 0.6 : 2.4, hit: {}, gy: m.gy, sd: 0 }); sfx(m.k === 'feu' ? 'flame' : 'ice'); sfx('swing');
  }
  // charring: every material of the rig darkens toward black (originals kept to restore)
  function charRig(A, u) { var rg = A.rig; if (!rg.meshes) return; if (!A.orig) { A.orig = []; var seen = []; rg.meshes.forEach(function (m) { m.traverse(function (o) { var ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach(function (mt) { if (mt.color && seen.indexOf(mt) < 0 && !mt.transparent) { seen.push(mt); A.orig.push([mt, mt.color.clone(), mt.emissive ? mt.emissive.clone() : null]); } }); }); }); }
    A.orig.forEach(function (o) { o[0].color.copy(o[1]).lerp(CHAR_C, u); if (o[2]) o[0].emissive.copy(o[2]).lerp(EMB_C, u > 0.6 && u < 1 ? (u - 0.6) * 0.8 : 0); }); }
  var CHAR_C = new THREE.Color(0x0c0a0a), EMB_C = new THREE.Color(0x5a1400);
  function elemAfflict(R, id, rig, k, c, dir) {
    var dur = k === 'feu' ? 3.2 + 2 * c : 2.4 + 2.6 * c, t = raceTime(), mine = id === Net.id, auth = mine || ((Net.isHost || game.solo) && !R.remotes[id]);
    (R.afflict || []).forEach(function (o) { if (o.id === id && o.k === k) o.until = t; }); // no stacking
    var dl = dir ? Math.hypot(dir.x, dir.z) || 1 : 1;
    var A = { id: id, rig: rig, k: k, t0: t, dur: dur, until: t + dur + (k === 'feu' ? 3 : 0), auth: auth, hop: 0, dx: dir ? dir.x / dl : 0, dz: dir ? dir.z / dl : 1, tilt: 0, sv: 6 + 5 * c };
    if (auth && k === 'glace' && rig.knock) rig.knock(dur);
    if (k === 'glace') { A.m = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 1.5), new THREE.MeshLambertMaterial({ color: 0xbaf0ff, emissive: 0x2a5a7a, transparent: true, opacity: 0.55 })); R.ctx.scene.add(A.m); sfx('ice'); sfx('knock'); }
    else { sfx('flame'); sfx('hit'); }
    if (auth && rig.addVel) rig.freezeT = Math.max(rig.freezeT || 0, dur);
    if (mine) { flashNote(k === 'feu' ? 'TU BRÛLES !!!' : 'GELÉ !'); R.shake = 0.3; }
    (R.afflict || (R.afflict = [])).push(A);
  }
  function updateElems(dt, t) {
    var R = game.race; if (!R) return;
    if (R.chg) { var ck = Math.min(1, (performance.now() - R.chg.t0) / 1300); R.chgSnd -= dt; if (R.chgSnd <= 0 && ck < 1) { R.chgSnd = 0.8; if (window.playSnd) playSnd('sharpen', 0.5 + ck * 0.4); }
      if (!keys.KeyE || performance.now() - R.chg.t0 > 4000) { var f = { x: -Math.sin(camYaw), z: -Math.cos(camYaw) }, fl = Math.hypot(f.x, f.z) || 1, h = R.rig.chestPosition();
        var m = { type: 'elem', st: 'fire', k: R.chg.k, c: +ck.toFixed(2), p: [h.x + f.x / fl * 1.2, h.y + 0.4, h.z + f.z / fl * 1.2], d: [f.x / fl, f.z / fl], gy: R.rig.position().y - 0.95 }; R.chg = null;
        var hd = R.rig.fistPosition(); m.p = [hd.x + f.x / fl * 0.8, hd.y + 0.3, hd.z + f.z / fl * 0.8];
        Net.send(m); elemFire(Net.id, m); if (window.playSnd) playSnd('slash', 0.9); R.throwT = performance.now(); R.shake = 0.15 + ck * 0.3; } }
    if (R.throwT) { var tu = (performance.now() - R.throwT) / 380; if (tu >= 1) { R.throwT = 0; R.rig.castPose = null; } else R.rig.castPose = { p: 'throw', u: 0.82 + 0.18 * Math.min(1, tu * 2.5) }; }
    Object.keys(R.elemChg || {}).forEach(function (id) { var C = R.elemChg[id], rg = rigOf(id); if (!rg) return; var k2 = Math.min(1, (performance.now() - C.t0) / 1300), hp = rg.headPosition(), fw = id === Net.id ? { x: -Math.sin(camYaw), z: -Math.cos(camYaw) } : (rg.forward ? rg.forward() : { x: 0, z: 1 });
      var sc = 0.3 + k2 * (C.k === 'feu' ? 1.1 : 0.9), hand = id === Net.id ? (rg.punchArm = 'R', rg.fistPosition()) : (rg.fists ? rg.fists()[1] : hp); C.g.scale.setScalar(sc); C.g.position.set(hand.x, hand.y + sc * 0.6, hand.z);
      if (id === Net.id) rg.castPose = { p: 'throw', u: 0.3 + k2 * 0.45 }; C.g.lookAt(C.g.position.x + fw.x, C.g.position.y, C.g.position.z + fw.z); C.g.rotation.z += Math.sin(performance.now() / 60) * 0.05 * k2;
      if (C.g.userData.anim) C.g.userData.anim(t);
      if (Math.random() < 0.5) part(C.g.position, C.k === 'feu' ? 0xff5ad8 : 0xbaf0ff, 0.4 + k2 * 0.5, 0.4, { x: (Math.random() - 0.5) * 2, y: 1.5, z: (Math.random() - 0.5) * 2 }); });
    var cand = [{ id: Net.id, rig: R.rig }]; Object.keys(R.remotes || {}).forEach(function (id) { cand.push({ id: id, rig: R.remotes[id] }); }); if (R.botsInit) Bots.list().forEach(function (b) { cand.push({ id: b.id, rig: b.rig }); });
    for (var i = (R.elems || []).length - 1; i >= 0; i--) { var E = R.elems[i], p = E.g.position; p.x += E.v.x * dt; p.z += E.v.z * dt; E.life -= dt;
      if (E.k === 'feu') { E.g.children[0].scale.setScalar(1 + 0.08 * Math.sin(t * 30)); var sl = Math.hypot(E.v.x, E.v.z) || 1, wig = Math.cos(t * 11 + E.c * 7) * 3.2; p.x += -E.v.z / sl * wig * dt; p.z += E.v.x / sl * wig * dt; if (Math.random() < 0.7) part({ x: p.x + (Math.random() - 0.5) * 0.3, y: p.y + (Math.random() - 0.5) * 0.3, z: p.z + (Math.random() - 0.5) * 0.3 }, [0xff4ab8, 0xff9a2a, 0xffd0f0][(Math.random() * 3) | 0], 0.1 + E.r * 0.1, 0.35, { x: -E.v.x * 0.03, y: 1.5, z: -E.v.z * 0.03 }); }
      else { E.sd -= Math.hypot(E.v.x, E.v.z) * dt; while (E.sd <= 0) { E.sd += 0.55; var hh = 1.1 + E.c * 2.6, ww = 0.25 + E.c * 0.35; for (var n2 = 0; n2 < 3; n2++) iceSpike(R, p.x + (Math.random() - 0.5) * (0.8 + E.c), E.gy, p.z + (Math.random() - 0.5) * 0.5, hh * (0.5 + Math.random() * 0.6), ww); }
        if (Math.random() < 0.7) part({ x: p.x, y: E.gy + 0.3, z: p.z }, 0xeaffff, 0.6, 0.5, { x: (Math.random() - 0.5) * 3, y: 2.5, z: (Math.random() - 0.5) * 3 }); }
      if (E.g.userData.anim) E.g.userData.anim(t);
      var done = E.life <= 0;
      cand.forEach(function (o) { if (done || o.id === E.from || E.hit[o.id] || !o.rig || !o.rig.chestPosition) return; if (o.id === Net.id && R.finished) return; var q = o.rig.chestPosition(), py = E.k === 'glace' ? Math.max(E.gy + 0.5, Math.min(q.y, E.gy + 1 + E.c * 2.6)) : p.y; if (Math.hypot(q.x - p.x, q.y - py, q.z - p.z) < E.r + 0.75 + (E.k === 'glace' ? 0.4 : 0)) { E.hit[o.id] = 1; elemAfflict(R, o.id, o.rig, E.k, E.c, E.v); if (E.from === Net.id && window.playSnd) playSnd('niceshot', 0.8, 2); done = true; for (var j = 0; j < 22; j++) { var an = Math.random() * 6.283; part(q, E.k === 'feu' ? [0xff4ab8, 0xff9a2a][j % 2] : [0xbaf0ff, 0xffffff][j % 2], 0.8, 0.7, { x: Math.cos(an) * 5, y: 2 + Math.random() * 4, z: Math.sin(an) * 5 }); } spawnRing(q, E.k === 'feu' ? 0xff4ab8 : 0x9ae8ff); } });
      if (done) { R.ctx.scene.remove(E.g); R.elems.splice(i, 1); } }
    for (var si = (R.spikes || []).length - 1; si >= 0; si--) { var SP = R.spikes[si]; SP.t += dt; SP.m.scale.y = SP.t < 0.15 ? Math.max(0.01, SP.t / 0.15) : SP.t < 1.3 ? 1 : Math.max(0.01, 1 - (SP.t - 1.3) / 0.4);
      if (SP.t > 1.7) { R.ctx.scene.remove(SP.m); SP.m.geometry.dispose(); SP.m.material.dispose(); R.spikes.splice(si, 1); } }
    for (var a = (R.afflict || []).length - 1; a >= 0; a--) { var A = R.afflict[a], rg2 = A.rig, c2 = rg2.chestPosition();
      if (t > A.until || !c2) { if (A.orig) charRig(A, 0); if (A.m) { R.ctx.scene.remove(A.m); for (var j2 = 0; j2 < 14; j2++) part(c2, 0xeaffff, 0.6, 0.6, { x: (Math.random() - 0.5) * 6, y: 3, z: (Math.random() - 0.5) * 6 }); } R.afflict.splice(a, 1); continue; }
      if (A.k === 'glace') { A.m.position.set(c2.x, c2.y - 0.3, c2.z); var tb = rg2.bodies && rg2.bodies[Rig.P.torso]; if (tb) A.m.quaternion.set(tb.quaternion.x, tb.quaternion.y, tb.quaternion.z, tb.quaternion.w);
        if (A.auth && rg2.addVel) rg2.freezeT = Math.max(rg2.freezeT || 0, 0.1);
        // a solid statue: every body moves as one block, slides along the hit direction and tips over
        if (A.auth && rg2.bodies) { var B0 = rg2.bodies[Rig.P.torso], cx = B0.position.x, cy = B0.position.y, cz = B0.position.z, vy = B0.velocity.y;
          A.sv = Math.max(0, A.sv - dt * 2.2); var w = A.tilt < 1.45 ? 2.6 : 0; A.tilt += w * dt; var wx = A.dz * w, wz = -A.dx * w; // axis perpendicular to the slide
          if (rg2.knock) rg2.knocked = Math.max(rg2.knocked || 0, 0.2);
          rg2.bodies.forEach(function (bd) { var rx = bd.position.x - cx, ry = bd.position.y - cy, rz = bd.position.z - cz; bd.velocity.set(A.dx * A.sv + (0 * rz - wz * ry), vy + (wz * rx - wx * rz), A.dz * A.sv + (wx * ry - 0 * rx)); bd.angularVelocity.set(wx, 0, wz); }); }
        if (Math.random() < 0.15) part({ x: c2.x, y: c2.y - 0.9, z: c2.z }, 0xeaffff, 0.4, 0.4, { x: -A.dx * 2, y: 0.5, z: -A.dz * 2 }); }
      else { var bu = (t - A.t0) / A.dur; charRig(A, Math.min(1, bu * 1.05));
        if (bu >= 1) { if (Math.random() < 0.3) part({ x: c2.x + (Math.random() - 0.5) * 0.5, y: c2.y, z: c2.z + (Math.random() - 0.5) * 0.5 }, 0x2a2a2a, 0.7, 1.2, { x: 0, y: 1.4, z: 0 }, false);
          if (A.auth && !A.fell) { A.fell = true; if (rg2.knock) rg2.knock(2.4); if (A.id === Net.id) flashNote('CARBONISÉ'); } continue; }
        if (Math.random() < 0.8) part({ x: c2.x + (Math.random() - 0.5) * 0.6, y: c2.y - 0.6 + Math.random(), z: c2.z + (Math.random() - 0.5) * 0.6 }, [0xff4ab8, 0xff9a2a, 0xffe23a][(Math.random() * 3) | 0], 0.6, 0.6, { x: 0, y: 2.5, z: 0 });
        // agony: barely able to move, writhing and staggering, arms flailing
        if (A.auth) { rg2.yaw = (rg2.yaw || 0) + Math.sin(t * 5.3) * dt * 6; if (rg2.velocity && rg2.addVel) { var vv = rg2.velocity(); rg2.addVel(new CANNON.Vec3(-vv.x * 0.18, 0, -vv.z * 0.18)); }
          A.hop -= dt; if (A.hop <= 0 && rg2.addVel) { A.hop = 0.3 + Math.random() * 0.35; rg2.addVel(new CANNON.Vec3((Math.random() - 0.5) * 2.4, 1.6 + Math.random() * 1.4, (Math.random() - 0.5) * 2.4)); if (rg2.punch) rg2.punch(0.05); if (A.id === Net.id && Math.random() < 0.5) sfx('hit'); } } } }
  }
  function updateHigh(t) {
    var R = game.race, c = renderer.domElement, on = R && R.highT && t < R.highT;
    if (!on) { if (R && R._highOn) { R._highOn = false; c.style.filter = ''; c.style.transform = ''; camera.rotation.z = camera.rotation.z; } return; }
    R._highOn = true; var left = R.highT - t, e = Math.min(1, left / 0.8, (5 - left) / 0.4), ts = performance.now() / 1000;
    c.style.filter = 'hue-rotate(' + ((ts * 260) % 360).toFixed(0) + 'deg) saturate(' + (1 + 2.5 * e).toFixed(2) + ') blur(' + (1.6 * e * (0.5 + 0.5 * Math.sin(ts * 3))).toFixed(2) + 'px) contrast(' + (1 + 0.3 * e).toFixed(2) + ')';
    c.style.transform = 'scale(' + (1.08 + 0.06 * Math.sin(ts * 2.3) * e).toFixed(3) + ',' + (1.08 + 0.06 * Math.cos(ts * 1.7) * e).toFixed(3) + ') skew(' + (9 * e * Math.sin(ts * 1.9)).toFixed(2) + 'deg,' + (5 * e * Math.cos(ts * 1.3)).toFixed(2) + 'deg) rotate(' + (6 * e * Math.sin(ts * 0.9)).toFixed(2) + 'deg)';
    camera.fov += 18 * e * Math.sin(ts * 2.7); camera.updateProjectionMatrix();
  }
  function updateMeteors(dt, t) {
    var R = game.race;
    for (var i = R.meteors.length - 1; i >= 0; i--) {
      var M = R.meteors[i], rg = rigOf(M.to), left = M.at - t;
      // homes in AHEAD of the target (predicts 0.65 s of its motion), then locks 0.65 s before impact:
      // running straight or stopping gets you hit, only a hard sideways cut at the right moment dodges it.
      if (rg && left > 0.65) {
        var q = rg.position();
        if (M.prev) { var vx = (q.x - M.prev.x) / Math.max(dt, 1e-3), vz = (q.z - M.prev.z) / Math.max(dt, 1e-3); M.vx = (M.vx || 0) * 0.8 + vx * 0.2; M.vz = (M.vz || 0) * 0.8 + vz * 0.2; }
        M.prev = { x: q.x, z: q.z };
        M.lock = { x: q.x + (M.vx || 0) * 0.65 + (M.off ? M.off[0] : 0), y: q.y - 0.9, z: q.z + (M.vz || 0) * 0.65 + (M.off ? M.off[1] : 0) };
      } else if (!M.locked && M.lock) { M.locked = true; M.mark.material.color.setHex(0xffffff); if (M.to === Net.id) flashNote('ÉCARTE-TOI SUR LE CÔTÉ !'); }
      var L = M.lock; if (!L) { left = -1; L = { x: 0, y: 0, z: 0 }; }
      var k = Math.max(0, Math.min(1, 1 - left / Math.max(0.1, M.at - M.t0)));
      var h = 70 * (1 - k * k), sx = 30 * (1 - k);
      if (M.st === 'orb') M.rock.position.set(L.x + sx * 0.6 + Math.sin(t * 9) * 0.8 * (1 - k), L.y + 1.3 + h * 0.4, L.z - sx * 0.3 + Math.cos(t * 9) * 0.8 * (1 - k));
      else if (M.st === 'bolt') { M.rock.position.set(L.x, L.y + 30, L.z); M.rock.material.opacity = left < 0.12 ? 1 : 0; }
      else { M.rock.position.set(L.x + sx, L.y + 1.3 + h, L.z - sx * 0.5); M.rock.rotation.x += dt * 4; M.rock.rotation.y += dt * 3; }
      M.glow.position.copy(M.rock.position);
      M.mark.position.set(L.x, L.y + 0.08, L.z); var ms = 0.6 + 0.4 * k; M.mark.scale.set(ms, ms, ms); M.mark.material.opacity = 0.4 + 0.4 * Math.abs(Math.sin(t * (6 + 14 * k)));
      if (Math.random() < 0.8) part({ x: M.rock.position.x, y: M.rock.position.y, z: M.rock.position.z }, Math.random() < 0.5 ? 0xff6a13 : 0xffd23f, 2.2, 0.6, { x: 0, y: 2, z: 0 });
      if (left <= 0) {
        [M.rock, M.glow, M.mark].forEach(function (o) { R.ctx.scene.remove(o); if (!(o instanceof THREE.Sprite)) o.geometry.dispose(); o.material.dispose(); });
        R.meteors.splice(i, 1);
        if (left < -0.5) continue;
        spawnDome({ x: L.x, y: L.y + 1, z: L.z });
        for (var j = 0; j < 30; j++) { var a = Math.random() * Math.PI * 2, sp = 6 + Math.random() * 10; part({ x: L.x, y: L.y + 0.5, z: L.z }, j % 3 ? 0xff6a13 : 0x553322, 1.2, 0.9, { x: Math.cos(a) * sp, y: 4 + Math.random() * 8, z: Math.sin(a) * sp }); }
        var me = R.rig.position(), dx = me.x - L.x, dz = me.z - L.z, d = Math.sqrt(dx * dx + dz * dz);
        R.shake = Math.max(R.shake || 0, d < 25 ? 0.7 : 0.2);
        var RAD = M.st === 'orb' ? 2.7 : M.st === 'bolt' ? 2.2 : M.off ? 2.6 : 3.1, PW = M.st === 'bolt' ? 0.45 : M.st === 'orb' || M.off ? 0.75 : 1;
        if (M.st === 'bolt') { var bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.4, 60, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); bolt.position.set(L.x, L.y + 30, L.z); R.ctx.scene.add(bolt); setTimeout(function () { R.ctx.scene.remove(bolt); bolt.geometry.dispose(); }, 140); sfx('boom'); }
        if ((game.solo || Net.isHost) && R.botsInit && window.Bots) Bots.list().forEach(function (b) { var bp = b.rig.position(), bx = bp.x - L.x, bz = bp.z - L.z, bd = Math.hypot(bx, bz); if (bd < RAD && Math.abs(bp.y - L.y) < 4) { var bi = 1 / Math.max(bd, 0.4); b.rig.applyHit(new CANNON.Vec3(bx * bi * 9 * PW, 13 * PW, bz * bi * 9 * PW), 2.6 * PW); } });
        if (d < RAD && Math.abs(me.y - L.y) < 4 && !R.rig.mods.shield) {
          var inv = 1 / Math.max(d, 0.4);
          R.rig.applyHit({ x: dx * inv * 9 * PW, y: 13 * PW, z: dz * inv * 9 * PW }, 2.6 * PW);
          flashNote(M.st === 'orb' ? 'BOULE D\'ÉNERGIE EN PLEINE FACE !' : M.st === 'bolt' ? 'FOUDROYÉ !' : 'ÉCRASÉ PAR UNE MÉTÉORITE !'); sfx('knock');
          rev('hit', { a: M.from, b: Net.id, kind: 'boom' });
        }
      }
    }
  }
  // ---------------- perfect drop -> WINGS + race rings ----------------
  window.__wings = function () { grantWings(12); };
  function grantWings(dur) {
    var R = game.race; if (!R || R.finished) return;
    R.wingsT = dur; R.auras[Net.id] = { k: 'wings', until: raceTime() + dur }; sfx('airhorn'); sfx('wow');
    Net.send({ type: 'fx', wings: dur });
    var el = $('beatTxt'); el.style.color = '#ffffff'; el.textContent = 'DROP PARFAIT — DES AILES !';
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    sfx('power'); R.speedFlash = 1; R.shake = 0.3;
    var f = R.rig.forward(); R.rig.addVel(new CANNON.Vec3(f.x * 10, 7, f.z * 10));
    spawnRings();
  }
  function endWings() {
    var R = game.race; R.wingsT = 0;
    R.rings.forEach(function (g) { R.ctx.scene.remove(g.m); g.m.geometry.dispose(); g.m.material.dispose(); });
    R.rings = [];
  }
  function spawnRings() {
    var R = game.race, rt = (R.lvl && R.lvl.route) || [];
    if (rt.length < 2) return;
    var pr = routeProgress(R.rig.position()), i0 = Math.floor(pr);
    for (var i = i0; i < rt.length - 1 && R.rings.length < 14; i++) {
      var a = rt[i], b = rt[i + 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.sqrt(dx * dx + dz * dz) || 1;
      for (var u = (i === i0 ? pr - i0 + 0.15 : 0.1); u < 1; u += Math.max(0.25, 14 / L)) {
        var m = new THREE.Mesh(new THREE.TorusGeometry(2, 0.22, 8, 28), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        var p = { x: a.x + dx * u, y: a.y + (b.y - a.y) * u + 3.8, z: a.z + dz * u };
        m.position.set(p.x, p.y, p.z); m.rotation.y = Math.atan2(dx, dz);
        R.ctx.scene.add(m); R.rings.push({ m: m, p: p });
        if (R.rings.length >= 14) break;
      }
    }
  }
  function updateWingsFx(dt, t) {
    var R = game.race; if (!R.rings.length) return;
    var c = R.rig.chestPosition();
    for (var i = R.rings.length - 1; i >= 0; i--) {
      var g = R.rings[i], dx = c.x - g.p.x, dy = c.y - g.p.y, dz = c.z - g.p.z;
      g.m.material.opacity = 0.6 + 0.35 * Math.sin(t * 8 + i);
      if (dx * dx + dy * dy + dz * dz < 2.4 * 2.4) {
        var f = R.rig.forward(); R.rig.addVel(new CANNON.Vec3(f.x * 7, 2, f.z * 7));
        sfx('pick'); spawnRing(g.p, 0xffffff); R.speedFlash = 0.6;
        R.ringCount = (R.ringCount || 0) + 1; flashNote('ANNEAU x' + R.ringCount + ' !');
        R.ctx.scene.remove(g.m); g.m.geometry.dispose(); g.m.material.dispose(); R.rings.splice(i, 1);
      }
    }
  }
  // ---- physical transformations while a power is active (every rig, local and remote) ----
  var XF = { loup: 0x7a6a5a, oiseau: 0xff3a3a, liane: 0x3aa83a, clash: 0xffd23f, impact: 0xffffff, launch: 0xff3a00, turbo: 0xff5a00, saut: 0x2bff88, muscle: 0xff1a1a, bouclier: 0x66c8ff, wings: 0xfff0a0, charge: 0xffe14a };
  var _xc = new THREE.Color(), ghostMats = {};
  function rgMats(rg) {
    if (rg._mats) return rg._mats; var a = [];
    rg.meshes.forEach(function (m) { m.traverse(function (o) { if (!o.material) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (mt) { if (mt.emissive && a.indexOf(mt) < 0) a.push(mt); }); }); });
    return (rg._mats = a);
  }
  function tintRig(rg, col, k) { rgMats(rg).forEach(function (mt) { if (!mt.userData.e0) mt.userData.e0 = mt.emissive.clone(); mt.emissive.copy(mt.userData.e0).lerp(_xc.set(col), k); }); }
  var ARM_MAT = null, ARM_EDGE = null;
  function wearArmor(rg, K, t) {
    if (!ARM_MAT) { ARM_MAT = new THREE.MeshPhongMaterial({ color: 0x1a4a9a, emissive: 0x0a2a6a, specular: 0x9fe8ff, shininess: 90 }); ARM_EDGE = new THREE.LineBasicMaterial({ color: 0x6af0ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }); }
    if (!rg._armor) {
      rg._armor = [];
      ['torso', 'pelvis', 'head', 'uArmL', 'uArmR', 'lArmL', 'lArmR', 'thighL', 'thighR', 'shinL', 'shinR'].forEach(function (n) { var src = rg.meshes[Rig.P[n]]; if (!src || !src.geometry) return;
        var m = new THREE.Mesh(src.geometry, ARM_MAT); m.scale.setScalar(n === 'head' ? 1.14 : 1.12); var e = new THREE.LineSegments(new THREE.EdgesGeometry(src.geometry), ARM_EDGE); m.add(e);
        if (n === 'head') { var vis = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.05), new THREE.MeshBasicMaterial({ color: 0x6af0ff })); vis.position.set(0, 0.03, 0.2); m.add(vis); }
        if (n === 'torso') { var core = new THREE.Mesh(new THREE.CircleGeometry(0.08, 6), new THREE.MeshBasicMaterial({ color: 0xaaf8ff, side: THREE.DoubleSide })); core.position.set(0, 0.05, 0.17); m.add(core); m.userData.core = core; }
        game.race.ctx.scene.add(m); rg._armor.push({ m: m, src: src, n: n }); });
    }
    var hit = rg._armZap && performance.now() < rg._armZap, nowA = performance.now();
    if (!rg._armT0) { rg._armT0 = nowA; sfx('riser'); } var hand = rg.fists ? rg.fists()[1] : rg.chestPosition();
    ARM_EDGE.opacity = 0.6 + 0.4 * Math.sin(t * 6); ARM_MAT.emissive.setHex(hit ? 0x3a9aff : 0x0a2a6a);
    rg._armor.forEach(function (a, ai) { var u = Math.min(1, Math.max(0, (nowA - rg._armT0 - ai * 45) / 320)), e = 1 - Math.pow(1 - u, 3); if (u >= 1 && !a.done) { a.done = 1; if (rg === game.race.rig && ai === rg._armor.length - 1) { sfx('hit'); spawnRing(rg.chestPosition(), 0x6af0ff); } }
      a.m.visible = K > 0.05 && u > 0; a.m.position.set(hand.x + (a.src.position.x - hand.x) * e, hand.y + (a.src.position.y - hand.y) * e, hand.z + (a.src.position.z - hand.z) * e); var Ka = Math.min(K, 0.3 + 0.7 * e); a.m.quaternion.copy(a.src.quaternion); var sc = (a.n === 'head' ? 1.14 : 1.12) * (0.6 + 0.4 * Ka) * (0.3 + 0.7 * e); a.m.scale.set(sc * a.src.scale.x, sc * a.src.scale.y, sc * a.src.scale.z); if (a.m.userData.core) a.m.userData.core.scale.setScalar(1 + 0.3 * Math.sin(t * 10)); });
  }
  function heldGear(R) {
    var rg = R.rig, has = function (k) { return R.power === k || R.power2 === k; };
    var vine = has('liane') || powOn('liane'), orb = has('bouclier') && !powOn('bouclier');
    if (vine && !rg._coil) { var arm = rg.meshes[Rig.P.lArmR], g = new THREE.Group(), lm = new THREE.MeshLambertMaterial({ color: 0x3aa83a }), lf = new THREE.MeshLambertMaterial({ color: 0x5ad84a });
      for (var i = 0; i < 16; i++) { var a = i * 0.9, b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), lm); b.position.set(Math.cos(a) * 0.1, -0.16 + i * 0.022, Math.sin(a) * 0.1); g.add(b); if (i % 4 === 2) { var lf2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.07), lf); lf2.position.set(Math.cos(a) * 0.16, b.position.y, Math.sin(a) * 0.16); lf2.rotation.y = -a; g.add(lf2); } }
      var tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.35, 0.05), lm); tail.position.set(0.1, -0.35, 0); tail.rotation.z = 0.4; g.add(tail); g.userData.tail = tail;
      arm.add(g); rg._coil = g; g.scale.setScalar(0.01); g.userData.t0 = performance.now(); }
    if (rg._coil) { if (!vine) { rg._coil.parent && rg._coil.parent.remove(rg._coil); rg._coil = null; } else { var u = Math.min(1, (performance.now() - rg._coil.userData.t0) / 400); rg._coil.scale.setScalar(u < 1 ? u * (1 + 0.4 * Math.sin(u * 9)) : 1); rg._coil.userData.tail.rotation.z = 0.4 + 0.3 * Math.sin(performance.now() / 200); } }
    if (orb && !rg._orb) { var o = new THREE.Group(); o.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), new THREE.MeshBasicMaterial({ color: 0x6af0ff }))); o.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.19, 0), new THREE.MeshBasicMaterial({ color: 0x2a6aff, wireframe: true }))); o.add(glowSprite(0x6af0ff, 0.7)); R.ctx.scene.add(o); rg._orb = o; }
    if (rg._orb) { if (!orb) { R.ctx.scene.remove(rg._orb); rg._orb = null; } else { var hp = rg.handsPosition ? rg.handsPosition() : rg.chestPosition(), fs = rg.fists ? rg.fists() : null, q = fs ? fs[1] : hp, tt = performance.now() / 1000; rg._orb.position.set(q.x, q.y + 0.12 + 0.04 * Math.sin(tt * 5), q.z); rg._orb.children[1].rotation.set(tt * 2, tt * 3, 0); } }
  }
  function dropArmor(rg) { rg._armT0 = 0; if (rg._armor) { rg._armor.forEach(function (a) { if (a.m.parent) a.m.parent.remove(a.m); a.m.children.forEach(function (c) { if (c.isLineSegments) c.geometry.dispose(); }); }); rg._armor = null; } }
  function armorZap(rg) { rg._armZap = performance.now() + 250; var c = rg.chestPosition(); spawnRing(c, 0x6af0ff); sfx('hit'); for (var i = 0; i < 10; i++) part({ x: c.x, y: c.y, z: c.z }, 0x9ff4ff, 0.2, 0.3, { x: (Math.random() - 0.5) * 10, y: (Math.random() - 0.5) * 10, z: (Math.random() - 0.5) * 10 }, true); }
  function scaleParts(rg, list, sx, sy, sz) { list.forEach(function (n) { var m = rg.meshes[Rig.P[n]]; if (m) m.scale.set(sx, sy, sz); }); }
  function resetXf(rg) { if (rg._xf === 'loup' && rg.setBulk) rg.setBulk(0); dropCostume(rg); dropArmor(rg); tintRig(rg, 0, 0); rg.meshes.forEach(function (m) { m.scale.set(1, 1, 1); }); if (rg._halo) { rg._halo.parent && rg._halo.parent.remove(rg._halo); rg._halo = null; } rg._xf = null; }
  function ghost(rg, col) { // afterimage of the whole body
    var R = game.race, mat = ghostMats[col] || (ghostMats[col] = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    var g = new THREE.Group(); rg.meshes.forEach(function (m) { var c = new THREE.Mesh(m.geometry, mat.clone()); c.position.copy(m.position); c.quaternion.copy(m.quaternion); c.scale.copy(m.scale); g.add(c); });
    R.ctx.scene.add(g); (R.ghosts = R.ghosts || []).push({ g: g, t: 0 });
  }
  function updateGhosts(dt) {
    var R = game.race; if (!R || !R.ghosts) return;
    for (var i = R.ghosts.length - 1; i >= 0; i--) { var q = R.ghosts[i]; q.t += dt; var k = q.t / 0.32; q.g.children.forEach(function (c) { c.material.opacity = 0.45 * (1 - k); });
      if (k >= 1) { R.ctx.scene.remove(q.g); q.g.children.forEach(function (c) { c.material.dispose(); }); R.ghosts.splice(i, 1); } }
  }
  function xform(rg, au, t, pp, ch, tick, dt) {
    var R = game.race, k = au.k, col = XF[k]; if (!col) return;
    var t0 = au.xt0 = au.xt0 || t, ramp = Math.min(1, (t - t0) / 0.3), fade = Math.min(1, (au.until - t) / 0.4), K = ramp * fade;
    if (rg._xf !== k) { if (rg._xf) resetXf(rg); rg._xf = k; // transformation burst
      spawnRing({ x: pp.x, y: pp.y - 0.6, z: pp.z }, col); spawnRing({ x: ch.x, y: ch.y, z: ch.z }, 0xffffff);
      for (var i = 0; i < 26; i++) { var a = Math.random() * 6.283, v = 3 + Math.random() * 4; part({ x: ch.x, y: ch.y, z: ch.z }, i % 2 ? col : 0xffffff, 0.45, 0.6, { x: Math.cos(a) * v, y: Math.random() * 5, z: Math.sin(a) * v }, true); }
      if (rg === R.rig) { sfx('boing'); sfx(k === 'loup' ? 'howl' : k === 'oiseau' ? 'piaf' : 'wow'); if (window.adPop) adPop(({ turbo: 'TURBO!!', saut: 'SUPER JUMP!', muscle: 'HYPER MUSCLÉ!', bouclier: 'ARMURE ACTIVÉE!', loup: 'LOUP-GAROU!!', oiseau: 'PIAF MODE', liane: 'TARZAN!', wings: 'IT\'S A BIRD!', charge: 'CHARGING…' })[k]); }
    }
    var pulse = 0.5 + 0.5 * Math.sin(t * (k === 'muscle' ? 14 : 8));
    tintRig(rg, col, K * (0.45 + 0.3 * pulse));
    if (k === 'impact') { // hit-stop: flashing white, trembling, cracks of light
      tintRig(rg, Math.sin(t * 60) > 0 ? 0xffffff : 0xff2020, 0.9);
      var jj = 1 + 0.06 * Math.sin(t * 70); rg.meshes.forEach(function (m) { m.scale.set(jj, 2 - jj, jj); });
      if (tick) part({ x: ch.x + (Math.random() - 0.5), y: ch.y + (Math.random() - 0.5) * 1.4, z: ch.z + (Math.random() - 0.5) }, 0xffffff, 0.3, 0.2, { x: (Math.random() - 0.5) * 8, y: (Math.random() - 0.5) * 8, z: (Math.random() - 0.5) * 8 }, true);
    } else if (k === 'launch') { // atmospheric re-entry: fire, smoke, afterimages
      au.gT = (au.gT || 0) + dt; if (au.gT > 0.035) { au.gT = 0; ghost(rg, Math.random() < 0.5 ? 0xff3a00 : 0xffd23f); }
      for (var fi = 0; fi < 3; fi++) part({ x: ch.x + (Math.random() - 0.5) * 0.6, y: ch.y + (Math.random() - 0.5) * 0.8, z: ch.z + (Math.random() - 0.5) * 0.6 }, [0xff3a00, 0xffd23f, 0x555555][fi], fi === 2 ? 0.9 : 0.6, fi === 2 ? 0.9 : 0.4, { x: 0, y: fi === 2 ? 0.5 : -1, z: 0 }, true);
    } else if (k === 'loup' || k === 'oiseau') {
      if (k === 'loup' && rg.setBulk) rg.setBulk(K * 0.7);
      wearCostume(rg, k, t);
    } else if (k === 'clash') {
      var cj = 1 + 0.05 * Math.sin(t * 50); scaleParts(rg, ['uArmL', 'uArmR', 'lArmL', 'lArmR'], cj, cj, cj);
    } else if (k === 'turbo') { // stretched aerodynamic body + afterimages + exhaust
      scaleParts(rg, ['torso'], 1 - 0.12 * K, 1 + 0.08 * K, 1 + 0.35 * K); scaleParts(rg, ['head'], 1 + 0.1 * K, 1 - 0.05 * K, 1 + 0.25 * K);
      au.gT = (au.gT || 0) + dt; if (au.gT > 0.07) { au.gT = 0; ghost(rg, Math.random() < 0.5 ? 0xff5a00 : 0xffd23f); }
    } else if (k === 'saut') { // spring legs, bouncy
      var sq = 1 + 0.12 * Math.sin(t * 16) * K;
      scaleParts(rg, ['shinL', 'shinR'], 1 - 0.25 * K, (1 + 0.45 * K) * sq, 1 - 0.25 * K); scaleParts(rg, ['thighL', 'thighR'], 1 - 0.1 * K, 1 + 0.2 * K, 1 - 0.1 * K);
      if (tick && Math.random() < 0.5) part({ x: pp.x, y: pp.y - 0.85, z: pp.z }, 0x2bff88, 0.3, 0.4, { x: (Math.random() - 0.5) * 3, y: 0.5, z: (Math.random() - 0.5) * 3 }, true);
    } else if (k === 'muscle') { // even bigger, veins pulsing, ground dust each step
      if (rg.setBulk) rg.setBulk(K * (1.55 + 0.1 * pulse));
      scaleParts(rg, ['head'], 1 - 0.15 * K, 1 - 0.15 * K, 1 - 0.15 * K);
      au.dT = (au.dT || 0) + dt; if (au.dT > 0.55) { au.dT = 0; spawnRing({ x: pp.x, y: pp.y - 0.85, z: pp.z }, 0x8a5a3a); }
    } else if (k === 'bouclier') { // blue tech armour: plates on every limb + glowing cyan seams
      wearArmor(rg, K, t);
      if (tick && Math.random() < 0.15) part({ x: ch.x + (Math.random() - 0.5) * 0.9, y: ch.y + (Math.random() - 0.5) * 1.2, z: ch.z + (Math.random() - 0.5) * 0.9 }, 0x6ae8ff, 0.18, 0.3, { x: 0, y: 1, z: 0 }, true);
    } else if (k === 'wings' || k === 'charge') { // halo / swelling with energy
      if (k === 'charge') { var sw = 1 + 0.25 * K + 0.08 * Math.sin(t * 40); rg.meshes.forEach(function (m) { m.scale.set(sw, sw, sw); }); }
      else {
        if (!rg._halo) { rg._halo = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 8, 24), new THREE.MeshBasicMaterial({ color: 0xffe066, blending: THREE.AdditiveBlending, transparent: true })); rg._halo.rotation.x = Math.PI / 2; R.ctx.scene.add(rg._halo); }
        var hp = rg.headPosition ? rg.headPosition() : ch; rg._halo.position.set(hp.x, hp.y + 0.42 + 0.05 * Math.sin(t * 4), hp.z);
        au.gT = (au.gT || 0) + dt; if (au.gT > 0.12) { au.gT = 0; ghost(rg, 0xfff0a0); }
      }
    }
  }
  function updatePowerFx(dt, t) {
    updateGhosts(dt);
    var R = game.race; if (!R || dt <= 0) return;
    // particles
    for (var i = R.parts.length - 1; i >= 0; i--) {
      var q = R.parts[i]; q.t += dt; var k = q.t / q.life;
      if (q.dome) { var sc = 0.5 + 8.5 * Math.sqrt(Math.min(1, k)); q.dome.scale.set(sc, sc * 0.75, sc); q.dome.material.opacity = 0.5 * (1 - k); }
      else {
        q.s.position.x += q.v.x * dt; q.s.position.y += q.v.y * dt; q.s.position.z += q.v.z * dt;
        q.s.material.opacity = 1 - k; if (q.shrink) { var z = q.size * (1 - 0.6 * k); q.s.scale.set(z, z, 1); }
      }
      if (k >= 1) { var o = q.dome || q.s; R.ctx.scene.remove(o); if (q.dome) q.dome.geometry.dispose(); o.material.dispose(); R.parts.splice(i, 1); }
    }
    // shockwave charge (local)
    if (R.ondeT > 0) R.auras[Net.id] = { k: 'charge', until: t + R.ondeT };
    R.emit = (R.emit || 0) + dt; var tick = R.emit > 0.033; if (tick) R.emit = 0;
    var ids = [Net.id].concat(Object.keys(R.remotes)); if (R.botsInit) Bots.list().forEach(function (b) { ids.push(b.id); });
    draftStep(ids, dt, t);
    ids.forEach(function (id) {
      var rg = rigOf(id); if (!rg) return;
      var au = R.auras[id]; if (au && au.until < t) { if (au.k === 'muscle' && rg.setBulk) rg.setBulk(0); if (au.objs) au.objs.forEach(function (o) { R.ctx.scene.remove(o); o.traverse(function (c) { if (c.geometry) c.geometry.dispose(); }); o.material.dispose(); }); delete R.auras[id]; au = null; }
      var pp = rg.position(), ch = rg.chestPosition();
      // electric speed trail (everyone): from the pelvis history
      var tr = trailFor(id);
      if (tr.last) { var dx = pp.x - tr.last.x, dz = pp.z - tr.last.z, inst = Math.sqrt(dx * dx + dz * dz) / dt; if (inst < 60) tr.spd += (inst - tr.spd) * Math.min(1, dt * 6); }
      tr.last = { x: pp.x, y: pp.y, z: pp.z };
      tr.hist.unshift({ x: pp.x, y: pp.y + 0.15, z: pp.z }); if (tr.hist.length > TRAIL_N) tr.hist.length = TRAIL_N;
      var boosted = au && au.k === 'turbo';
      var vmax = 8.5 * (rg.mods && rg.mods.speed ? rg.mods.speed : (R.rhythm ? 1.22 : 0.85)), target = Math.max(0, Math.min(1, (tr.spd - vmax * 0.93) / (vmax * 0.07 + 0.3))); if (boosted || rg._draftB > t) target = Math.max(target, 0.8);
      tr.k += (target - tr.k) * Math.min(1, dt * 8);
      neonGhosts(tr, rg, dt, t);
      [tr.a, tr.b, tr.b2].forEach(function (m, mi) {
        m.material.opacity = tr.k * m.userData.op * (R.rhythm ? 1 : 0.75 + 0.25 * Math.random());
        m.visible = false; return;
        var arr = m.geometry.attributes.position.array, n = tr.hist.length, w = (mi === 1 ? (R.rhythm ? 0.045 : 0.07) : 0.32) * (0.6 + tr.k);
        for (var j = 0; j < TRAIL_N; j++) {
          var h = tr.hist[Math.min(j, n - 1)], f = 1 - j / TRAIL_N, jit = j === 0 || R.rhythm ? 0 : (Math.random() - 0.5) * 0.35 * tr.k;
          var yo = (mi === 2 ? 0.55 : 0) + jit, ww = w * f;
          arr[j * 6] = h.x + jit; arr[j * 6 + 1] = h.y + yo - ww; arr[j * 6 + 2] = h.z - jit;
          arr[j * 6 + 3] = h.x + jit; arr[j * 6 + 4] = h.y + yo + ww; arr[j * 6 + 5] = h.z - jit;
        }
        m.geometry.attributes.position.needsUpdate = true;
      });
      if (false) part({ x: pp.x + (Math.random() - 0.5) * 0.6, y: pp.y + Math.random() * 0.9, z: pp.z + (Math.random() - 0.5) * 0.6 }, tr.pal[Math.random() < 0.5 ? 0 : 2], 0.35, 0.18);
      godFire(rg, R.godReady && R.godReady[id] > t, t, tick);
      if (!au) { if (rg._xf) resetXf(rg); return; }
      xform(rg, au, t, pp, ch, tick, dt);
      // power auras
      if (au.k === 'turbo' && tick) {
        part({ x: pp.x, y: pp.y - 0.2, z: pp.z }, Math.random() < 0.5 ? 0xff6a13 : 0xffd23f, 0.9, 0.35, { x: 0, y: 1.2, z: 0 });
      } else if (au.k === 'saut') {
        if (tick && Math.random() < 0.5) part({ x: pp.x + (Math.random() - 0.5) * 0.5, y: pp.y - 0.7, z: pp.z + (Math.random() - 0.5) * 0.5 }, 0x3fe0ff, 0.5, 0.6, { x: 0, y: 2.5, z: 0 });
        if (!au.ringT || t > au.ringT) { au.ringT = t + 0.45; spawnRing({ x: pp.x, y: pp.y - 0.8, z: pp.z }, 0x3fe0ff); }
      } else if (au.k === 'muscle') {
        var left = au.until - t, kb = Math.min(1, (t - (au.t0 = au.t0 || t)) / 0.35) * Math.min(1, left / 0.4);
        if (rg.setBulk) rg.setBulk(kb * (1.55 + 0.1 * Math.sin(t * 14) + (au.swell > t || (rg === R.rig && R.charge) ? 0.3 : 0)));
        if (!au.objs) { au.objs = [glowSprite(0xff3b30, 0.9), glowSprite(0xff3b30, 0.9)]; au.objs.forEach(function (o) { R.ctx.scene.add(o); }); }
        var fs = rg.fists ? rg.fists() : [ch, ch];
        au.objs.forEach(function (o, n) { o.position.set(fs[n].x, fs[n].y, fs[n].z); var z = 0.8 + 0.2 * Math.sin(t * 12 + n); o.scale.set(z, z, 1); });
        if (tick && Math.random() < 0.35) part({ x: ch.x + (Math.random() - 0.5) * 0.7, y: ch.y + 0.3, z: ch.z + (Math.random() - 0.5) * 0.7 }, 0xffffff, 0.35, 0.5, { x: 0, y: 1.2, z: 0 }); // steam
        if (left < 0.05 && rg.setBulk) rg.setBulk(0);
      } else if (au.k === 'bouclier') {
        // the tech armour (wearArmor) is the visual now
      } else if (au.k === 'wings') {
        if (!au.objs) {
          au.objs = [0, 1].map(function () {
            var g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
            for (var f = 0; f < 4; f++) { var fe = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.5 - f * 0.25), mat); fe.position.set(0.25 + f * 0.36, -0.25 - f * 0.1, 0); fe.rotation.z = -0.35 - f * 0.12; g.add(fe); }
            g.material = mat; R.ctx.scene.add(g); return g;
          });
          au.objs.push(glowSprite(0x9ff4ff, 2.2)); R.ctx.scene.add(au.objs[2]);
        }
        var h0 = tr.hist[0], h3 = tr.hist[Math.min(3, tr.hist.length - 1)], yaw = (h0 && h3 && (Math.abs(h0.x - h3.x) + Math.abs(h0.z - h3.z) > 0.05)) ? Math.atan2(h0.x - h3.x, h0.z - h3.z) : (au.yaw || 0);
        au.yaw = yaw; var flap = Math.sin(t * 9) * 0.55, left2 = au.until - t;
        au.objs.forEach(function (o, n) {
          if (n === 2) { o.position.set(ch.x, ch.y + 0.1, ch.z); o.material.opacity = 0.35 + 0.15 * Math.sin(t * 9); return; }
          var sd = n ? -1 : 1;
          o.position.set(ch.x - Math.sin(yaw) * 0.18, ch.y + 0.15, ch.z - Math.cos(yaw) * 0.18);
          o.rotation.set(0, yaw + (sd > 0 ? -Math.PI / 2 : Math.PI / 2) + Math.PI / 2, 0);
          o.scale.set(sd, 1, 1); o.rotateZ(sd * flap); o.rotateY(-0.3);
          o.material.opacity = left2 < 2 ? 0.5 + 0.4 * Math.sin(t * 25) : 0.92;
        });
        if (tick && Math.random() < 0.6) part({ x: ch.x, y: ch.y, z: ch.z }, 0xffffff, 0.5, 0.6, { x: (Math.random() - 0.5) * 2, y: -0.5, z: (Math.random() - 0.5) * 2 });
      } else if (au.k === 'charge') {
        if (!au.objs) { au.objs = [glowSprite(0xffd23f, 0.4)]; R.ctx.scene.add(au.objs[0]); au.t0 = t; }
        var kk = Math.min(1, (t - au.t0) / 0.5), orb = au.objs[0];
        orb.position.set(ch.x, ch.y, ch.z); var os = 0.5 + 2.4 * kk + 0.3 * Math.sin(t * 40); orb.scale.set(os, os, 1);
        for (var m2 = 0; m2 < 3; m2++) { var a2 = Math.random() * Math.PI * 2, r2 = 2.2; part({ x: ch.x + Math.cos(a2) * r2, y: ch.y + (Math.random() - 0.5) * 2, z: ch.z + Math.sin(a2) * r2 }, 0xffe066, 0.35, 0.22, { x: -Math.cos(a2) * r2 / 0.22, y: 0, z: -Math.sin(a2) * r2 / 0.22 }, false); }
      }
    });
    // HUD speed gauge (local)
    var ltr = R.trails[Net.id], kmh = ltr ? ltr.spd * 3.6 : 0, sg = $('spd');
    if (sg) {
      sg.style.display = 'none';
      sg.firstChild.textContent = Math.round(kmh);
      var fill = Math.min(1, kmh / 50); sg.lastChild.firstChild.style.width = (fill * 100) + '%';
      sg.lastChild.firstChild.style.background = kmh > 34 ? 'linear-gradient(90deg,#3fe0ff,#fff)' : kmh > 26 ? '#3fe0ff' : '#ff6a13';
      sg.classList.toggle('hot', kmh > 34);
    }
  }
  // beat indicator (two ticks slide into the centre on every beat) + speed lines / FOV kick
  var sfxC = null, sfxG = null, lines = [];
  function updateRhythmFx(dt, t) {
    var R = game.race; if (!R) return;
    R.beatBoostT -= dt; R.boostCd -= dt; R.speedFlash = Math.max(0, R.speedFlash - dt);
    R.beatPenT -= dt; R.beatMiss = Math.max(0, R.beatMiss - dt * 0.8);
    var race = R.mode === 'race' && R.rhythm, z = race ? rhythmZone(t) : null, on = race && z.n === 'drop';
    if (race) { // rhythm mode: bass boost + the world dances on the drop
      if (on !== R.wasOn) { R.wasOn = on; if (window.Audio2 && Audio2.setBass) Audio2.setBass(on ? 4 : 0); }
      var bb0 = Math.max(0, t) * R.bpm / 60, kick = Math.pow(1 - (bb0 - Math.floor(bb0)), 3), amt = on ? 1 : z.n === 'build' ? 0.3 : 0.08;
      R.danceK = (R.danceK || 0) + ((on ? 1 : 0) - (R.danceK || 0)) * Math.min(1, dt * 3);
      (R.lvl.beatDeco || []).forEach(function (d) {
        var e = kick * amt, w = Math.sin(bb0 * Math.PI + d.ph * 6.283);
        if (d.kind === 'eq') d.m.scale.y = 0.6 + amt * (2.6 * Math.abs(Math.sin(bb0 * Math.PI * 0.5 + d.ph * 6.283)) + 2.4 * e);
        else if (d.kind === 'float') { d.m.position.y = d.y0 + amt * (0.9 * w + 1.2 * e); d.m.rotation.y += dt * (1 + 3 * amt); d.m.rotation.x += dt * 2 * amt; var sc = 1 + 0.5 * e; d.m.scale.set(sc, sc, sc); }
        else if (d.kind === 'speaker') { var sp = 1 + 0.12 * e; d.m.scale.set(sp, sp, sp); }
        if (d.m.material.emissiveIntensity != null) d.m.material.emissiveIntensity = 0.25 + 1.2 * e;
      });
      R.dropFov = R.danceK * (14 + 6 * kick);
    } else R.dropFov = 0;
    if (race && z.n !== R.lastZoneN) { if (z.n === 'drop') { sfx('airhorn'); sfx('dropstab'); if (window.adPop) adPop('DROP!'); } else if (z.n === 'build') sfx('riser'); R.lastZoneN = z.n; }
    if (race && z.n !== R.zoneWas && t > 0) {
      var zt = z.n === 'drop' ? 'DROP !' : '';
      if (zt) { var ze = $('beatTxt'); ze.style.color = z.n === 'drop' ? '#3fe0ff' : '#fff'; ze.textContent = zt; ze.classList.remove('pop'); void ze.offsetWidth; ze.classList.add('pop'); }
      if (z.n === 'drop') { R.dropPerfect = true; R.dropHits = 0; R.dropMiss = 0; R.dropWinged = false; }
      R.zoneWas = z.n;
    }
    var bt = $('beat'); bt.style.display = 'none';
    bt.style.opacity = on ? 1 : 0.35;
    if (race) {
      var b = Math.max(0, t) * R.bpm / 60, ph = b - Math.floor(b), ticks = bt.children;
      var off = (1 - ph) * 52; ticks[0].style.left = (60 - off - 3) + 'px'; ticks[1].style.left = (60 + off - 3) + 'px';
      var pulse = Math.max(0, 1 - ph * 5);
      ticks[2].style.transform = 'scale(' + (1 + pulse * 0.7) + ')';
      ticks[2].style.background = R.beatBoostT > 0 ? '#ffd23f' : '#ff6a13';
    }
    // speed lines
    var v = R.rig.velocity(), hs = Math.sqrt(v.x * v.x + v.z * v.z);
    var rh = R.rhythm && R.mode === 'race', acc = (hs - (R._hs0 || 0)) / Math.max(dt, 0.001); R._hs0 = hs; R._acc = (R._acc || 0) + (Math.max(0, acc) - (R._acc || 0)) * Math.min(1, dt * 5);
    var vtop = 8.5 * (R.rig.mods.speed || 1), kTop = Math.max(0, Math.min(1, (hs - vtop * 0.93) / (vtop * 0.12)));
    // speed feel ramps in smoothly from 60 % of top speed (no flicker), then streams outward
    var kRun = Math.max(0, Math.min(1, (hs - vtop * 0.6) / (vtop * 0.45))); kRun = kRun * kRun * (3 - 2 * kRun);
    var kT = Math.min(1, kRun * 0.75 + kTop * 0.35 + R.speedFlash * 1.2 + (R.beatBoostT > 0 ? 0.25 : 0));
    R._sfk = (R._sfk || 0) + (kT - (R._sfk || 0)) * Math.min(1, dt * (kT > (R._sfk || 0) ? 5 : 2.5)); var k = R._sfk;
    var cv = $('speedfx');
    if (!sfxC) { sfxC = cv; sfxG = cv.getContext('2d'); }
    if (k > 0.03) {
      if (cv.width !== innerWidth >> 1) { cv.width = innerWidth >> 1; cv.height = innerHeight >> 1; }
      var W = cv.width, H = cv.height, cx = W / 2, cy = H * 0.46, M = Math.hypot(W, H) * 0.5;
      sfxG.clearRect(0, 0, W, H);
      var vg = sfxG.createRadialGradient(cx, cy, M * 0.45, cx, cy, M * 1.05); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(8,12,20,' + (0.42 * k).toFixed(3) + ')'); sfxG.fillStyle = vg; sfxG.fillRect(0, 0, W, H);
      var NP = rh ? 70 : 52; if (!R._sfp) R._sfp = [];
      sfxG.lineCap = 'round';
      for (var i = 0; i < NP; i++) {
        var q = R._sfp[i]; if (!q) { q = R._sfp[i] = { a: Math.random() * 6.283, r: 0.3 + Math.random() * 0.8, s: 0.6 + Math.random() * 0.8, l: 0.06 + Math.random() * 0.12, w: 0.6 + Math.random() * 1.4 }; }
        q.r += dt * q.s * (0.5 + 2.2 * k); if (q.r > 1.15) { q.a = Math.random() * 6.283; q.r = 0.32 + Math.random() * 0.15; q.s = 0.6 + Math.random() * 0.8; }
        var al = k * Math.min(1, (q.r - 0.32) * 3) * Math.min(1, (1.15 - q.r) * 4) * (rh ? 0.8 : 0.6); if (al <= 0.01) continue;
        var ca = Math.cos(q.a), sa = Math.sin(q.a) * 0.8, r0 = q.r * M, r1 = r0 + q.l * M * (0.4 + 1.4 * k);
        sfxG.strokeStyle = rh ? 'rgba(220,250,255,' + al.toFixed(3) + ')' : 'rgba(255,255,255,' + al.toFixed(3) + ')'; sfxG.lineWidth = q.w * (rh ? 1.4 : 1);
        sfxG.beginPath(); sfxG.moveTo(cx + ca * r0, cy + sa * r0); sfxG.lineTo(cx + ca * r1, cy + sa * r1); sfxG.stroke();
      }
      cv.style.opacity = 1;
    } else cv.style.opacity = 0;
    var fov = 65 + (rh ? 20 : 12) * kTop * 0.6 + (rh ? 8 : 9) * kRun + 6 * R.speedFlash + (R.dropFov || 0);
    R.spdShake = rh ? kTop * 0.05 : 0;
    if (R && R.godFov) { var gk = (performance.now() - R.godFov) / 1900; if (gk < 1) fov += Math.sin(gk * Math.PI) * 22; else R.godFov = 0; }
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix();
  }
  function respawnAt(R, pos) {
    var yaw = R.respawnYaw || 0;
    R.rig.respawn({ x: pos.x, y: pos.y + 0.1, z: pos.z }, yaw);
    camYaw = yaw + Math.PI;
  }
  // did we pass through gate box b (centre + size) going along its yaw since the last frame?
  function crossedGate(R, pos, b, slack) {
    if (!R.prevPos) return false;
    var yaw = b.yaw || 0, fx = Math.sin(yaw), fz = Math.cos(yaw);
    var s0 = (R.prevPos.x - b.x) * fx + (R.prevPos.z - b.z) * fz, s1 = (pos.x - b.x) * fx + (pos.z - b.z) * fz;
    if (!(s0 < 0 && s1 >= 0)) return false;
    var lat = Math.abs((pos.x - b.x) * fz - (pos.z - b.z) * fx);
    return lat < Math.max(b.w, b.d) / 2 + slack && pos.y > b.y - b.h / 2 - 2 && pos.y < b.y + b.h / 2 + 6;
  }

  // ---------------- TEST mode: sandbox panel + "Claude", a chaotic AI that abuses everything ----------------
  var CLAUDE_LINES = {
    turbo: ['je teste la vitesse max du moteur', 'pas de limitation de vitesse ici ?', 'TURBO. Pour la science.'],
    muscle: ['je me suis mis à la muscu', 'hyper musclé, hyper confiant', 'regarde ces bras'],
    saut: ['et si je sautais TRÈS haut ?', 'test de collision avec le ciel'],
    meteor: ['je teste la gravité', 'METEOR MODE, pour voir', 'est-ce que je peux sortir de la map ?'],
    onde: ['onde de choc, désolé pas désolé', 'tout le monde recule'],
    rain: ['météorite sur toi, juste pour tester', 'regarde en l\'air '],
    wings: ['je survole le secteur', 'je reste en l\'air un moment']
  };
  function claudeSay(k) { var a = CLAUDE_LINES[k]; toast('<b style="color:#d97757">Claude </b> : « ' + a[(Math.random() * a.length) | 0] + ' »'); }
  function testChaos(dt) {
    var R = game.race, t = raceTime(), b = Bots.list()[0]; if (!b || t < 3) return;
    if (b.modsUntil && t > b.modsUntil) { b.rig.mods.speed = b.baseSpeed || 1; b.rig.mods.jump = 1; b.modsUntil = 0; }
    if (b.flyUntil && t < b.flyUntil) { var fv = b.rig.velocity(); if (fv.y < 1) b.rig.addVel(new CANNON.Vec3(0, 18 * dt, 0)); }
    R.chaosT = (R.chaosT || 4) - dt; if (R.chaosT > 0) return;
    R.chaosT = R.lvl.sandbox ? 15 + Math.random() * 15 : 4 + Math.random() * 3;
    var acts = ['turbo', 'muscle', 'saut', 'meteor', 'onde', 'rain', 'wings'], k = acts[(Math.random() * acts.length) | 0];
    var c = b.rig.chestPosition(), me = R.rig.chestPosition(), d = Math.hypot(me.x - c.x, me.z - c.z);
    if (k === 'onde' && d > 9) k = 'turbo';
    claudeSay(k);
    if (k === 'turbo') { b.rig.mods.speed = 1.9 * (b.baseSpeed || 1); b.modsUntil = t + 5; R.auras[b.id] = { k: 'turbo', until: t + 5 }; }
    else if (k === 'muscle') { R.auras[b.id] = { k: 'muscle', until: t + 7 }; b.punchCd = 0; }
    else if (k === 'saut') { b.rig.mods.jump = 2.2; b.modsUntil = t + 5; R.auras[b.id] = { k: 'saut', until: t + 5 }; b.rig.addVel(new CANNON.Vec3(0, 14, 0)); }
    else if (k === 'meteor') { var ra = Math.random() * 6.283; b.rig.applyHit(new CANNON.Vec3(Math.sin(ra) * 14, 32, Math.cos(ra) * 14), 3); R.auras[b.id] = { k: 'launch', until: t + 3 }; spawnDome(c); sfx('boom'); }
    else if (k === 'onde') { R.auras[b.id] = { k: 'charge', until: t + 0.5 }; setTimeout(function () { if (game.race !== R) return; var c2 = b.rig.chestPosition(); spawnDome(c2); spawnRing(c2, 0xffd23f); sfx('boom'); R.shake = 0.5; var m2 = R.rig.chestPosition(), dx = m2.x - c2.x, dz = m2.z - c2.z, dd = Math.hypot(dx, dz) || 1; if (dd < 8 && !R.rig.mods.shield) R.rig.applyHit(new CANNON.Vec3(dx / dd * 14, 7, dz / dd * 14), 1.6); }, 500); }
    else if (k === 'rain') { spawnMeteor(b.id, { to: Net.id, at: t + 2.6 }); }
    else if (k === 'wings') { R.auras[b.id] = { k: 'wings', until: t + 6 }; b.rig.mods.speed = 2; b.modsUntil = t + 6; b.flyUntil = t + 6; }
  }
  var TEST_ACTIONS = {
    turbo: function () { giveSelf('turbo'); }, saut: function () { giveSelf('saut'); }, muscle: function () { giveSelf('muscle'); }, bouclier: function () { giveSelf('bouclier'); },
    onde: function () { var R = game.race; R.power = 'onde'; usePower(); }, guerre: function () { if (window.Sandbox) Sandbox.war(); }, ville: function () { if (window.Sandbox) Sandbox.city(); }, monstres: function () { if (window.Sandbox) { Sandbox.city(); setTimeout(function () { Sandbox.wave(); }, 600); } }, loup: function () { giveSelf('loup'); }, oiseau: function () { giveSelf('oiseau'); }, liane: function () { giveSelf('liane'); }, ailes: function () { grantWings(12); },
    meteorite: function () { window.__meteorSelf(); }, meteormode: function () { window.__clashLose(); },
    lune: function () { forceWtf('lune'); }, tetes: function () { forceWtf('tetes'); }, poulets: function () { forceWtf('poulets'); }, vent: function () { forceWtf('vent'); }, cafe: function () { forceWtf('cafe'); },
    ralenti: function () { game.timeScale = game.timeScale === 0.35 ? 1 : 0.35; flashNote(game.timeScale < 1 ? 'Ralenti ON' : 'Ralenti OFF'); },
    claude: function () { var R = game.race; R.chaosT = 0; },
    respawn: function () { var R = game.race; respawnAt(R, R.respawn); },
    caisse: function () { sbDrop('crate'); }, ballon: function () { sbDrop('beach'); }, tonneau: function () { sbDrop('barrel'); }, boule: function () { sbDrop('ball'); },
    resetobj: function () { if (window.Sandbox) Sandbox.resetProps(); flashNote('Objets remis en place'); }
  };
  function sbDrop(kind) { var R = game.race; if (!window.Sandbox || !Sandbox.active()) { flashNote('Seulement dans le bac à sable'); return; } var p = R.rig.chestPosition(); Sandbox.spawnProp(kind, { x: p.x, y: p.y, z: p.z, f: R.rig.forward() }); }
  var lastInputT = 0;
  window.__sbFx = { godAs: function (id, k, pts, o) { var R = game.race, rg = rigOf(id); if (!R || !rg) return; var p = rg.position(), a = pts[0], b = pts[pts.length - 1];
      spawnGod(id, { type: 'god', k: k, x: p.x, y: p.y, z: p.z, yaw: Math.atan2(b.x - a.x, b.z - a.z), at: raceTime() + 0.35, pr: 0, route: pts, quiet: true, nowin: o && o.nowin }); },
    aura: function (id, k, d) { var R = game.race; if (R) R.auras[id] = { k: k, until: raceTime() + d }; },
    center: function (t) { $('center').textContent = t; setTimeout(function () { if ($('center').textContent === t) $('center').textContent = ''; }, 2500); },
    cam: function (fn) { var R = game.race; if (R) R.sbCam = fn; },
    givePow: function (p) { var R = game.race; if (!R) return; if (!R.power) R.power = p; else R.power2 = p; updatePowerHud(); sfx('pick'); },
    tint: function (id, col, k) { var rg = rigOf(id); if (rg) tintRig(rg, col, k); }, bulk: function (id, k) { var rg = rigOf(id); if (rg && rg.setBulk) rg.setBulk(k); },
    note: function (t) { flashNote(t); }, pop: function (p, c) { spawnPop(p, c); }, sfx: function (k) { sfx(k); } };
  function giveSelf(p) { var R = game.race; R.power = p; usePower(); }
  function forceWtf(kind) { var R = game.race; if (R.wtf) endWtf(); startWtf(kind, raceTime() + 0.5); }
  Object.keys(GODS).forEach(function (k) { TEST_ACTIONS['god_' + k] = function () { var R = game.race, p = R.rig.position(), m = { type: 'god', k: k, x: p.x, y: p.y, z: p.z, yaw: camYaw + Math.PI, at: raceTime() + 0.35, pr: routeProgress(p) };
    if (!(R.lvl.route && R.lvl.route.length > 2) || game.sandbox || R.lvl.sandbox) { var fx = Math.sin(camYaw + Math.PI), fz = Math.cos(camYaw + Math.PI), pts = []; for (var i = 0; i < 12; i++) pts.push({ x: p.x + fx * (i * 5 - 5), y: p.y + 2, z: p.z + fz * (i * 5 - 5) }); m.route = pts; m.pr = 0; }
    Net.send(m); spawnGod(Net.id, m); }; });
  TEST_ACTIONS.god_bot = function () { if (!window.Bots || !Bots.list().length) return; var b = Bots.list()[(Math.random() * Bots.list().length) | 0], ks = Object.keys(GODS), bp = b.rig.position(), f = b.rig.forward(), pts = []; for (var i = 0; i < 12; i++) pts.push({ x: bp.x + f.x * (i * 5 - 5), y: bp.y + 2, z: bp.z + f.z * (i * 5 - 5) }); window.__sbFx.godAs(b.id, ks[(Math.random() * ks.length) | 0], pts); };
  document.addEventListener('click', function (e) { var bt = e.target.closest && e.target.closest('[data-test]'); if (!bt || !game.race) return; e.stopPropagation(); TEST_ACTIONS[bt.dataset.test](); bt.blur(); });
  function stepRace(frameDt) {
    var R = game.race;
    if (R && game.test && R.botsInit) testChaos(frameDt);
    if (R && game.solo && R.mode === 'race' && !R.botsInit && window.Bots && R.lvl && (R.lvl.route || R.lvl.checkpoints)) { // solo: 3 bot rivals
      R.botsInit = true; R.spec = !!game.spec; R.specIdx = 0;
      (function (list) { list.forEach(function (b) { b.baseSpeed = (R.rhythm ? 1.22 : 0.85) * (b.P.spd || 1); b.rig.mods.speed = b.baseSpeed; }); })(Bots.spawn(R, R.lvl.botN || (R.spec ? 4 : 3), game.test ? { seed: R.seed || 1, names: ['Claude '], colors: [0xd97757] } : { seed: R.seed || 1 })); Bots.list().forEach(function (b) { b.name = b.name + ' ' + b.P.e; R.names[b.id] = b.name; });
      toast(Bots.list().map(function (b) { return b.P.e + ' ' + esc(b.name.replace(/ \S+$/, '')) + ' : ' + b.P.label; }).join(' · '));
      if (R.spec) { R.rig.setVisible(false); specLabel(); }
      window.__botHitBot = function (a, r2) { sfx('hit'); spawnPop(r2.chestPosition(), 0xffffff); };
      R.onBotFinish = function (b, t) { R.finishTimes[b.id] = t; collapseStart(); toast(esc(b.name) + ' a fini ! ' + fmt(t)); };
      window.__botHitMe = function (b, v) {
        if (!R.rig || R.finished) return;
        if (R.rig.mods.shield) { b.rig.applyHit(new CANNON.Vec3(-v.x * 1.3, Math.max(6, Math.abs(v.y)), -v.z * 1.3), 1.3); armorZap(R.rig); flashNote('RENVOYÉ À ' + b.name + ' !'); return; }
        var k = R.rig.mods.muscle ? 0.35 : 1;
        if (R.rig.applyHit(new CANNON.Vec3(v.x * k, v.y * k, v.z * k), 0.9 * k)) { R.shake = 0.3; sfx('hit'); flashNote(b.name + ' t\'a frappé !'); spawnPop(R.rig.chestPosition(), 0xffffff); }
      };
    }
    var t = raceTime();
    var preStart = t < 0;
    // countdown
    if (preStart) {
      var c = Math.ceil(-t);
      if (c !== R.countdownShown && c <= 3) { R.countdownShown = c; $('center').textContent = c; sfx('beep'); }
      if (c > 3 && !(window.Intro && Intro.active())) $('center').textContent = 'Prêts ?';
    } else if (R.countdownShown !== 0) { R.countdownShown = 0; $('center').textContent = 'GO !'; sfx('go'); sfx('scratch'); setTimeout(function () { if ($('center').textContent === 'GO !') $('center').textContent = ''; }, 900); }

    // input (camera-relative)
    var fx = 0, fz = 0;
    if (keys.KeyW || keys.ArrowUp) fz += 1;
    if (keys.KeyS || keys.ArrowDown) fz -= 1;
    if (keys.KeyA || keys.ArrowLeft) fx += 1;
    if (keys.KeyD || keys.ArrowRight) fx -= 1;
    // camera looks from camYaw toward player; forward = -camera offset dir
    var fwdX = -Math.sin(camYaw), fwdZ = -Math.cos(camYaw);
    var rightX = -fwdZ, rightZ = fwdX; // left-hand side vector for +fx (A = left)
    var mx = fwdX * fz - rightX * fx, mz = fwdZ * fz - rightZ * fx;
    if (R.bite && edges.punch) { R.bite.n++; sfx('punch'); R.shake = 0.1; $('center').textContent = 'SPAM F ! ' + R.bite.n; edges.punch = false; }
    if (edges.jump && powOn('oiseau') && !preStart) { flap(); edges.jump = false; }
    if (R.clash || R.launchHoldT > 0) { // locked in a clash / impact: F = spam counter, nothing else
      if (edges.punch && R.clash && R.clash.t < CLASH_T) { R.clash.n++; sfx('punch'); R.shake = 0.1; $('center').textContent = 'SPAM F ! ' + R.clash.n; var cm = R.rig.fistPosition(); part(cm, 0xffd23f, 0.4, 0.3, { x: (Math.random() - 0.5) * 6, y: 3, z: (Math.random() - 0.5) * 6 }, true); }
      edges.punch = false; edges.jump = false; mx = 0; mz = 0;
    }
    if (R.mode === 'race' && !preStart && !R.finished && !R.spec && !R.grabbedBy) { // power-ups upgrade the moves you already know
      var abk = abilityKind();
      if (edges.punch && !R.weapon && (abk === 'loup' || abk === 'turbo')) { useAbility(); edges.punch = false; }
      // hyper musclé: a TAP on left click is a (huge) punch, HOLDING it launches the charge
      if (abk === 'muscle' && !R.weapon) { if (mouseL || keys.KeyF) { R.lHold = (R.lHold || 0) + frameDt; if (R.lHold > 0.32 && !R.lHoldUsed) { R.lHoldUsed = true; useAbility(); } } else { R.lHold = 0; R.lHoldUsed = false; } }
      if (edges.grabE && abk === 'liane') useAbility();
    }
    if (edges.punch && R.mode === 'race' && !preStart && !R.grabbedBy) { R.lastSwing = performance.now(); Net.send({ type: 'swing' }); }
    if (edges.punch && R.weapon && !preStart && R.mode === 'race' && !R.grabbedBy) { useWeapon(); edges.punch = false; }
    var fightMe = R.mode === 'ring' && isFighter(Net.id) && !preStart && !R.koDone;
    if (fightMe) {
      if (edges.punch) startAttack('jab');
      else if (edges.heavy) startAttack('heavy');
      else if (edges.power) startAttack('special');
      edges.punch = false; edges.power = false;
    }
    if (edges.punch && sideTap && performance.now() - sideTap.t < 350) { R.rig.punchSide = sideTap.s; sideTap = null; }
    if (powOn('saut') && R.mode === 'race' && !preStart && !R.spec && !R.grabbedBy) { // chargeable super jump: hold Space, release to launch
      var nowS = performance.now();
      if (edges.jump && R.rig.grounded && !R.sjStart) { R.sjStart = nowS; edges.jump = false; }
      if (R.sjStart) {
        var chg = Math.min(1, (nowS - R.sjStart) / 850);
        if (keys.Space && R.rig.grounded) { mx *= 0.35; mz *= 0.35; if (Math.random() < 0.4) { var fp = R.rig.position(); part({ x: fp.x + (Math.random() - 0.5) * 0.8, y: fp.y - 0.8, z: fp.z + (Math.random() - 0.5) * 0.8 }, 0x2bff88, 0.25 + chg * 0.3, 0.4, { x: 0, y: 1 + chg * 3, z: 0 }, true); } flashNote('SUPER SAUT ' + '|'.repeat(1 + Math.round(chg * 9))); }
        else { R.sjStart = 0; var vv = R.rig.velocity(), ff = R.rig.forward(), up = 8 + 6.5 * chg; R.rig.addVel(new CANNON.Vec3(ff.x * (4 + 9 * chg), up - vv.y, ff.z * (4 + 9 * chg))); R.rig.airT = Math.max(R.rig.airT || 0, 0.25); R.sjAir = { c: chg, t0: raceTime() }; sfx('boing'); if (window.playSnd) playSnd('spin', 0.8); spawnRing(R.rig.position(), 0x2bff88); edges.jump = false; }
      }
    } else R.sjStart = 0;
    var inp = { moveX: mx, moveZ: mz, jump: !!edges.jump, jumpHeld: !!keys.Space, punch: !!edges.punch, grab: !!(keys.KeyV || mouseGrab) };
    if (game.race) game.race.inpJumpHeld = inp.jumpHeld;
    if (R.mecha && R.mecha.mine) { R.mecha.in = { x: mx, z: mz, fire: !!(mouseL || edges.punch), slam: !!(mouseGrab || keys.KeyV || keys.KeyF) }; inp = {}; edges.punch = false; }
    if (R.rig) R.rig.aimYaw = null; // the whole body turns toward where the player is going
    if (R.mode === 'ring') inp.grab = false;
    if (fightMe) {
      // hold away from the opponent = guard (slower); stunned = no control
      var opp = fighterOpp(), ml = Math.sqrt(mx * mx + mz * mz);
      R.fs.blocking = false; R.rig.blockPose = false;
      if (opp && ml > 0.3 && !R.fs.atk) {
        var mc = R.rig.chestPosition(), oc = opp.rm.chestPosition(), ddx = oc.x - mc.x, ddz = oc.z - mc.z, dl = Math.sqrt(ddx * ddx + ddz * ddz) || 1;
        if ((mx * ddx + mz * ddz) / (dl * ml) < -0.35) { R.fs.blocking = true; R.rig.blockPose = !R.fs.atk; inp.moveX *= 0.4; inp.moveZ *= 0.4; }
      }
      if (R.fs.stunT > 0) { inp.moveX = inp.moveZ = 0; inp.jump = false; }
    }
    var spectator = R.mode === 'ring' && !isFighter(Net.id);
    if (R.lvl.takeInput && !preStart && R.lvl.takeInput(R, { f: fz }, frameDt, LH)) inp = {};
    if (preStart && !spectator) inp = {};
    if (R.engulfed) inp = {};
    if (R.mode === 'ring' && R.koDone && isFighter(Net.id)) inp = {};
    if (R.grabbedBy && (edges.jump || edges.punch)) {
      if (++R.escape >= 5) { var gfrom = R.grabbedBy; clearGrabbed(); Net.sendTo(gfrom, { type: 'grabfree' }); toast('Libéré !'); }
      inp.jump = false;
    }
    var sbx = R.lvl && R.lvl.sandbox && window.Sandbox && Sandbox.active();
    if (sbx && edges.power && !preStart && Sandbox.toggleDrive(R.rig, me.color)) edges.power = false;
    if (sbx && Sandbox.driving()) { Sandbox.drive({ f: (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s: (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0), b: !!keys.Space }); inp = { moveX: 0, moveZ: 0 }; edges.punch = false; }
    else if (sbx && R.rig && ((raceTime() * 2) | 0) !== R._carHint) { R._carHint = (raceTime() * 2) | 0; if (Sandbox.carNear(R.rig.position())) flashNote('E : conduire la voiture'); }
    if (edges.power && !preStart) { if (R.mode === 'zones') Zones.relais(); else usePower(); }
    if (edges.god) { edges.god = false; if (!preStart) useGod(); }
    if (edges.punch && R.mode === 'zones' && !preStart && !R.grabbedBy) Zones.onLocalPunch();
    if (edges.reset && !preStart && !R.finished && R.mode === 'race' && !R.spec) respawnAt(R, R.respawn);
    if (edges.reset && !preStart && R.mode === 'zones') Zones.superGo();
    if (R.mode === 'race') { updateWtf(t, frameDt); updatePuzzle(frameDt, t); }
    updateRhythmFx(frameDt, t); updatePowerFx(frameDt, t); updateMeteors(frameDt, t); updatePills(frameDt, raceTime()); updateElems(frameDt, raceTime()); updateMecha(R, frameDt); updateHigh(raceTime()); updateCasts(frameDt); updateTornados(frameDt); updateCollapse(frameDt); if (window.Destruct) Destruct.step(frameDt); updateGods(frameDt, raceTime()); updateWingsFx(frameDt, t); if (R.lvl.onFrame) { try { R.lvl.onFrame(R, frameDt, raceTime(), camera, LH); } catch (e) { console.error(e); R.lvl.onFrame = null; } }
    if (R.mode === 'race' && !preStart && (inp.jump || inp.punch)) beatAction();
    var pendJump = inp.jump, pendPunch = inp.punch;
    edges = {};

    // fixed-step physics
    R.acc += Math.min(frameDt, 0.1);
    var steps = 0;
    while (R.acc >= DT && steps < 5) {
      var st = raceTime();
      abilityStep(DT);
      if (R.spec) { var sp0 = R.lvl.spawn; R.rig.respawn({ x: sp0.x, y: sp0.y + 400, z: sp0.z }, 0); R.rig.update({}, DT, st); } else R.rig.update(inp, DT, st);
      if (R.botsInit) Bots.step(R, DT, st);
      if (R.mode === 'zones') Zones.step(DT, st);
      inp.jump = inp.dive = inp.punch = false;
      if (R.lvl.update) {
        if (!R.env) R.env = { players: [], bpm: R.bpm, beat: 0, hitLocal: function (vx, vy, vz, stun) {
          if (R.rig.mods.shield) return;
          if (R.rig.applyHit(new CANNON.Vec3(vx, vy, vz), stun || 0.6)) { R.shake = 0.25; sfx('hit'); flashNote('Aïe !'); }
        }, boostLocal: function (vx, vy, vz) {
          if (R.boostCd > 0) return; R.boostCd = 0.35;
          R.rig.addVel(new CANNON.Vec3(vx, vy, vz)); R.rig.airT = Math.max(R.rig.airT, vy > 2 ? 0.25 : 0);
          R.speedFlash = 0.6; sfx('power');
        } };
        R.env.beat = st * R.bpm / 60;
        if (R.wingsT > 0) { // wings: glide (falls slowly), hold jump to climb
          R.wingsT -= DT;
          var wv = R.rig.velocity(), up = (R.inpJumpHeld ? 26 : wv.y < 0 ? 17 : 0) * DT;
          if (up) R.rig.addVel(new CANNON.Vec3(0, Math.min(up, 9 - wv.y), 0));
          if (R.wingsT <= 0 && R.wingBonus) {
            R.wingBonus = false;
            if ((R.dropMiss || 0) <= 3 && R.lastBeatHit >= st * R.bpm / 60 - 3) { R.wingsT = 5; if (R.auras[Net.id]) R.auras[Net.id].until = raceTime() + 5; Net.send({ type: 'fx', wings: 5 }); flashNote('RYTHME TENU : +5 s DE VOL !'); sfx('power'); }
          }
          if (R.wingsT <= 0) endWings();
        }
        if (R.clash || R.launchHoldT > 0) { // frozen: clash lock / impact hit-stop
          var hv0 = R.rig.velocity(); R.rig.addVel(new CANNON.Vec3(-hv0.x, -hv0.y + 0.16, -hv0.z));
          if (R.launchHoldT > 0) { R.launchHoldT -= DT; if (R.launchHoldT <= 0) doLaunch(); }
        }
        if (R.ondeT > 0) { // levitate: frozen in place, rising ~0.7 m
          var ov = R.rig.velocity(), lift = R.rig.position().y < R.ondeY + 0.7 ? 1.9 : 0.15;
          R.rig.addVel(new CANNON.Vec3(-ov.x, lift - ov.y, -ov.z));
          R.ondeT -= DT; if (R.ondeT <= 0) ondeBlast();
        }
        var ep = R.env.players; ep.length = 0;
        var mp = R.rig.position(); ep.push({ id: Net.id, x: mp.x, y: mp.y, z: mp.z, local: true });
        Object.keys(R.remotes).forEach(function (id) { var rm = R.remotes[id]; if (rm.hasPose()) { var q = rm.position(); ep.push({ id: id, x: q.x, y: q.y, z: q.z, local: false }); } });
        R.lvl.update(st, DT, null, R.env);
      }
      R.ctx.world.step(DT);
      if (R.botsInit) Bots.post(R, st);
      R.acc -= DT; steps++;
    }
    if (steps === 5) R.acc = 0;
    // high refresh-rate screens: no physics step ran this frame -> keep the press for the next one
    if (steps === 0) { if (pendJump) edges.jump = true; if (pendPunch) edges.punch = true; }
    applyMods();
    if (R.mode === 'zones') Zones.applyMods();
    checkPunchHits();
    updateClash(frameDt);
    updateGrab(frameDt);
    updateWeapons(frameDt, t, preStart);
    if (R.mode === 'ring' && isFighter(Net.id)) stepFight(frameDt);
    // rig events -> sfx
    R.rig.events.forEach(function (e) { if (e === 'walljump') { sfx('whoosh'); sfx('jump'); var wp = R.rig.chestPosition(); for (var wi = 0; wi < 6; wi++) part({ x: wp.x, y: wp.y, z: wp.z }, 0xe8e2d4, 0.25, 0.4, { x: (Math.random() - 0.5) * 3, y: Math.random() * 2, z: (Math.random() - 0.5) * 3 }); } else if (e === 'roll') { sfx('whoosh'); var rp = R.rig.position(); for (var ri = 0; ri < 10; ri++) part({ x: rp.x, y: rp.y - 0.8, z: rp.z }, 0xd8d0c0, 0.35, 0.5, { x: (Math.random() - 0.5) * 4, y: 1 + Math.random() * 2, z: (Math.random() - 0.5) * 4 }); } else sfx(e); }); R.rig.events.length = 0;

    // sync meshes
    var ts = performance.now() / 1000;
    R.rig.sync(ts, camera);
    if (R.botsInit) Bots.sync(ts, camera);
    var SL = R.lvl && R.lvl.kit && R.lvl.kit.slows;
    if (SL && SL.length) [R.rig].concat(window.Bots ? Bots.list().map(function (b) { return b.rig; }) : []).forEach(function (rg) {
      if (!rg) return; var q = rg.position();
      for (var si = 0; si < SL.length; si++) { var z0 = SL[si]; if (q.x > z0.x0 && q.x < z0.x1 && q.z > z0.z0 && q.z < z0.z1 && q.y > z0.y0 && q.y < z0.y1) { if (rg === R.rig && !(R.rig.slowT > 0)) flashNote('Englué !'); rg.slowT = 0.45; break; } }
    });
    R.ctx.dynamic.forEach(function (d) { if (d.mesh) { d.mesh.position.copy(d.body.position); d.mesh.quaternion.copy(d.body.quaternion); } });
    var rt = Net.now() - (Net.interpDelay || 110);
    Object.keys(R.remotes).forEach(function (id) { R.remotes[id].update(rt, frameDt, ts, camera); });
    updateFx(frameDt);
    if (R.mode === 'zones' && window.Zones) Zones.frame(frameDt, t);
    if (R.tutoUntil) {
      var left = R.tutoUntil - performance.now();
      $('tutoBar').style.width = Math.max(0, left / 80) + '%';
      if (left <= 0) { R.tutoUntil = 0; $('tuto').classList.remove('on'); }
    }

    // send state 20 Hz
    R.sendAcc += frameDt;
    if (R.sendAcc >= 0.05 && !game.solo) { R.sendAcc = 0; Net.sendState({ t: Net.now(), p: R.rig.getState() }); }
    if (R.replay) {
      try {
        var rst = {}; rst[Net.id] = R.rig.getState();
        Object.keys(R.remotes).forEach(function (id) { if (R.remotes[id].hasPose()) rst[id] = Replay.fromMeshes(R.remotes[id].meshes); });
        Replay.frame(raceTime(), rst);
      } catch (e) { R.replay = false; console.error(e); }
    }

    if (R.mode === 'ring') { stepRing(t, frameDt); return; }
    // checkpoints / finish / fall
    var pos = R.rig.position();
    var cps = R.lvl.checkpoints || [];
    for (var i = R.cpIdx + 1; i < cps.length; i++) {
      var cpi = cps[i];
      var crossed = crossedGate(R, pos, cpi, 1);
      if (insideBox(pos, cpi, 0.3) || crossed) {
        R.cpIdx = i;
        var cy = cps[i].yaw || 0; R.respawnYaw = cy;
        R.respawn = { x: cps[i].x + R.slotX * 0.5 * Math.cos(cy), y: cps[i].y - cps[i].h / 2, z: cps[i].z - R.slotX * 0.5 * Math.sin(cy) };
        toast('Checkpoint !'); sfx('cp'); sfx('kaching');
        (cps[i]._flags || []).forEach(function (f) { f.material.color.setHex(0xffd23f); });
      }
    }
    var fb = R.lvl.finish;
    var crossedF = fb && crossedGate(R, pos, fb, 0.5);
    R.prevPos = { x: pos.x, z: pos.z }; R.prevZ = pos.z;
    if (!R.finished && fb && (insideBox(pos, fb, 0.3) || crossedF) && t > 0) {
      R.finished = true; R.myTime = t;
      R.finishTimes[Net.id] = t; collapseStart();
      if (Object.keys(R.finishTimes).length === 1 && R.mode === 'race' && !R.spec && window.Mecha) R.firstMine = true;
      if (R.firstMine && !R.lvl.noMecha) setTimeout(function () { if (game.race === R && !R.ended) mechaStart(R); }, 1200);
      rev('finish', { id: Net.id, rank: Object.keys(R.finishTimes).length, time: t });
      Net.send({ type: 'finish', time: t });
      var place = Object.keys(R.finishTimes).length;
      $('center').textContent = game.solo ? 'Arrivée !' : ord(place) + ' !';
      sfx('finish');
      setTimeout(function () { if (game.race === R && R.running) $('center').textContent = ''; }, 2500);
      if (Net.isHost || game.solo) hostCheckEnd();
    }
    if (!R.engulfed && !R._fallSnd && !(R.lvl.ownIntro && raceTime() < -2.8) && (pos.y < (R.lvl.killAt ? R.lvl.killAt(pos.x, pos.z) : R.lvl.killY != null ? R.lvl.killY : -20)) && Math.random() < 0.45 && window.playSnd) { playSnd('wilhelm', 0.8, 6); }
    if (!R.engulfed && !(R.lvl.ownIntro && raceTime() < -2.8) && (pos.y < (R.lvl.killAt ? R.lvl.killAt(pos.x, pos.z) : R.lvl.killY != null ? R.lvl.killY : -20) || !isFinite(pos.y))) {
      rev('fall', { id: Net.id });
      respawnAt(R, R.respawn); toast('Plouf !'); sfx('knock');
    }
    if ((Net.isHost || game.solo) && R.running && !R.ended) {
      if (((t * 4) | 0) !== R._lastChk) { R._lastChk = (t * 4) | 0; hostCheckEnd(); }
    }

    // pickups
    R.pickups.forEach(function (pk) {
      var avail = t >= pk.availableAt;
      var mp0 = R.rig.position(); pk.mesh.visible = avail && Math.abs(pk.x - mp0.x) + Math.abs(pk.z - mp0.z) < 90; // far crates are not drawn
      if (!avail) return;
      pk.mesh.rotation.y = ts * 0.8; var ud = pk.mesh.userData; if (ud.core) { ud.core.rotation.y = ts * 3; ud.core.position.y = Math.sin(ts * 2.4 + pk.i) * 0.05; ud.ring.position.y = Math.sin(ts * 1.7 + pk.i) * 0.25; ud.ring.scale.setScalar(1 + 0.08 * Math.sin(ts * 6)); }
      pk.mesh.position.y = pk.y + Math.sin(ts * 3 + pk.i) * 0.15;
      if ((!R.power || !R.power2) && t > 0) {
        var c = R.rig.chestPosition(), dx = c.x - pk.x, dy = c.y - pk.y, dz = c.z - pk.z;
        var pp = R.rig.position(), ex = pp.x - pk.x, ey = pp.y - pk.y, ez = pp.z - pk.z;
        if (dx * dx + dy * dy + dz * dz < 1.3 * 1.3 || ex * ex + ey * ey + ez * ez < 1.3 * 1.3) {
          pk.availableAt = t + (R.lvl.pickRespawn || PICK_RESPAWN);
          Net.send({ type: 'pick', i: pk.i, t: t });
          if (R.power && !R.lvl.noEmpty && Math.random() > 0.3) { pk.mesh.visible = false; spawnPop(pk, 0x888888); toast('Caisse vide... (pouvoir de dieu : 30 % de chance)'); return; }
          // weighted: fewer shockwaves in solo (nobody to hit)
          var pool = game.solo ? ['turbo', 'turbo', 'saut', 'bouclier', 'muscle', 'muscle', 'orbes', 'eclair', 'pluie', 'loup', 'loup', 'oiseau', 'oiseau', 'liane', 'liane', 'mdma', 'mdma', 'feu', 'glace'] : ['turbo', 'turbo', 'saut', 'muscle', 'muscle', 'bouclier', 'onde', 'orbes', 'eclair', 'pluie', 'loup', 'loup', 'oiseau', 'oiseau', 'liane', 'liane', 'mdma', 'mdma', 'feu', 'glace'];
          if (R.lvl.powerPool) pool = R.lvl.powerPool;
          var got = pool[(Math.random() * pool.length) | 0];
          if (!game.solo && Math.random() < 0.12 && leaderId(false) !== Net.id) got = 'meteore';
          if (R.power && got === R.power) got = pool[(pool.indexOf(got) + 1 + ((Math.random() * (pool.length - 1)) | 0)) % pool.length]; // a 2nd one is always different
          if (!R.power) R.power = got; else R.power2 = got;
          updatePowerHud(); sfx('pick'); spawnPop(pk, 0xffd23f); if (window.playSnd) playSnd('bag', 0.8);
          if (R.power2) flashNote('POUVOIR DE DIEU prêt (G)');
        }
      }
    });
    // checkpoint flags wave
    (R.lvl.checkpoints || []).forEach(function (c) { (c._flags || []).forEach(function (f, j) { var pa = f.geometry.attributes.position; for (var vi = 0; vi < pa.count; vi++) { var x0 = pa.getX(vi), u = Math.abs(x0 - f.userData.wave * 1.2) / 2.4; pa.setZ(vi, Math.sin(ts * 5 + x0 * 2.2 + j) * 0.18 * u); } pa.needsUpdate = true; }); });
    // level hook
    if (R.sun) {
      var hp = R.rig.position();
      R.sun.target.position.set(hp.x, hp.y, hp.z + 8);
      R.sun.position.copy(R.sun.target.position).add(R.sun.userData.offset);
      R.sun.target.updateMatrixWorld();
    }

    // HUD
    $('timer').textContent = fmt(R.finished ? R.myTime : Math.max(0, t));
    $('cpinfo').textContent = cps.length ? 'Checkpoint ' + (R.cpIdx + 1) + '/' + cps.length : '';
    var standings = R.participants.filter(function (id) { return Net.players.has(id) || id === Net.id; }).map(function (id) {
      var z = id === Net.id ? pos.z : (R.remotes[id] ? R.remotes[id].position().z : -1e9);
      return { id: id, z: z, ft: R.finishTimes[id] };
    }).sort(function (a, b) {
      if (a.ft != null && b.ft != null) return a.ft - b.ft; if (a.ft != null) return -1; if (b.ft != null) return 1; return b.z - a.z;
    });
    if (!game.solo) {
      var myRank = 1; standings.forEach(function (s, i) { if (s.id === Net.id) myRank = i + 1; });
      $('rank').innerHTML = myRank + '<small>' + (myRank === 1 ? 'er' : 'e') + '/' + standings.length + '</small>';
      $('board').innerHTML = standings.map(function (s, i) {
        var p = Net.players.get(s.id);
        return '<div style="color:' + hex(p ? p.color : 0xffffff) + ';text-shadow:0 2px 0 rgba(0,0,0,.6)">' + (i + 1) + '. ' + esc(R.names[s.id] || '?') + (s.ft != null ? ' ' : '') + '</div>';
      }).join('');
    } else {
      var best = load('best', {})[R.L.id];
      $('rank').innerHTML = ''; $('board').innerHTML = best ? '<div>Record ' + fmt(best) + '</div>' : '';
    }
    if (toastTimer > 0) { toastTimer -= frameDt; if (toastTimer <= 0) $('toast').textContent = ''; }
    if (noteTimer > 0) noteTimer -= frameDt;
  }

  function stepRing(t, frameDt) {
    var R = game.race, pos = R.rig.position(), L = R.lvl;
    var fighter = isFighter(Net.id);
    // thrown out of the ring: back to your corner, with a penalty (no instant KO)
    if (fighter && !R.koDone && t > 0 && L.center && L.ringHalf) {
      var ox = Math.abs(pos.x - L.center.x), oz = Math.abs(pos.z - L.center.z);
      if ((ox > L.ringHalf + 0.6 || oz > L.ringHalf + 0.6) && R.rig.knocked <= 0.2) {
        var corner = L.fighters[Net.id === R.duel.a ? 0 : 1];
        R.rig.respawn({ x: corner.x, y: corner.y, z: corner.z }, 0);
        damageMe(10); flashNote('Hors du ring ! -10');
      }
    }
    if (pos.y < (L.killAt ? L.killAt(pos.x, pos.z) : L.killY != null ? L.killY : -20) || !isFinite(pos.y)) {
      if (fighter) R.rig.respawn({ x: L.center.x, y: L.center.y + 0.1, z: L.center.z }, 0);
      else respawnAt(R, R.respawn);
    }
    if (R.sun) {
      R.sun.target.position.set(L.center.x, L.center.y, L.center.z);
      R.sun.position.copy(R.sun.target.position).add(R.sun.userData.offset);
      R.sun.target.updateMatrixWorld();
    }
    var left = Math.max(0, DUEL_TIME - Math.max(0, t));
    $('timer').textContent = t < 0 ? '' : Math.ceil(left) + ' s';
    $('rank').innerHTML = ''; $('cpinfo').textContent = ''; $('board').innerHTML = '';
    updateDuelHud();
    if (Net.isHost && !R.koDone && !R.duelEnded && t > DUEL_TIME) {
      var a = R.duel.a, b = R.duel.b;
      if (R.hp[a] === R.hp[b]) hostEndDuel(null, null);
      else handleKo(R.hp[a] < R.hp[b] ? a : b);
    }
    if (toastTimer > 0) { toastTimer -= frameDt; if (toastTimer <= 0) $('toast').textContent = ''; }
    if (noteTimer > 0) noteTimer -= frameDt;
  }

  // ---------------- camera ----------------
  var camPos = new THREE.Vector3(0, 5, -8), camLook = new THREE.Vector3(), camRay = new THREE.Raycaster();
  function updateCamera(dt) {
    var R = game.race; if (!R) return;
    var p = R.rig.chestPosition();
    var cv = R.lvl && R.lvl.sandbox && window.Sandbox && Sandbox.carView && Sandbox.carView();
    if (cv) { p = cv; var dyc = Math.atan2(Math.sin(cv.yaw + Math.PI - camYaw), Math.cos(cv.yaw + Math.PI - camYaw)); if (Math.abs(cv.speed) > 1) camYaw += dyc * Math.min(1, dt * 2.5); }
    if (R.spec && R.botsInit) { var sb = Bots.list()[R.specIdx || 0]; if (sb) p = sb.rig.chestPosition(); }
    if (R.engulfed && R.engulfT > 1.8) { var cw0 = colWatch(); if (cw0) p = cw0.chestPosition(); }
    var target = new THREE.Vector3(p.x, p.y + 0.6, p.z);
    var dist0 = camDist;
    var MC = R.mecha && R.mecha.mine ? R.mecha : null;
    if (MC) { var mr = MC.v.root.position; target.set(mr.x, mr.y + 13, mr.z); dist0 = 22; }
    if (R.mode === 'ring' && !isFighter(Net.id)) {
      // spectators: camera on the fight, orbit with the mouse
      var fa = R.remotes[R.duel.a], fb = R.remotes[R.duel.b];
      var c = R.lvl.center;
      if (fa && fb && fa.hasPose() && fb.hasPose()) { var ca = fa.chestPosition(), cb = fb.chestPosition(); target.set((ca.x + cb.x) / 2, (ca.y + cb.y) / 2 + 0.3, (ca.z + cb.z) / 2); }
      else target.set(c.x, c.y + 1.2, c.z);
      dist0 = 9;
    } else if (R.mode === 'ring') {
      // fighters: side-on camera, like a fighting game
      var op = fighterOpp();
      if (op && op.rm.hasPose()) {
        var oc2 = op.rm.chestPosition(), ddx2 = oc2.x - p.x, ddz2 = oc2.z - p.z, sep = Math.sqrt(ddx2 * ddx2 + ddz2 * ddz2) || 1;
        target.set((p.x + oc2.x) / 2, (p.y + oc2.y) / 2 + 0.2, (p.z + oc2.z) / 2);
        var y1 = Math.atan2(ddz2, -ddx2), y2 = y1 + Math.PI;
        var d1 = Math.abs(Math.atan2(Math.sin(y1 - camYaw), Math.cos(y1 - camYaw))), d2 = Math.abs(Math.atan2(Math.sin(y2 - camYaw), Math.cos(y2 - camYaw)));
        var ty = d1 < d2 ? y1 : y2, dyw = Math.atan2(Math.sin(ty - camYaw), Math.cos(ty - camYaw));
        camYaw += dyw * Math.min(1, dt * 3); camPitch += (0.2 - camPitch) * Math.min(1, dt * 3);
        dist0 = 4.2 + sep * 0.75;
      }
    }
    var cp = Math.cos(camPitch);
    var desired = new THREE.Vector3(
      target.x + Math.sin(camYaw) * cp * dist0,
      target.y + Math.sin(camPitch) * dist0 + 0.8,
      target.z + Math.cos(camYaw) * cp * dist0);
    // pull the camera in front of walls between it and the player
    var dir = desired.clone().sub(target), dist = dir.length(); dir.normalize();
    camRay.set(target, dir); camRay.far = dist;
    var hits = MC ? [] : camRay.intersectObjects(R.camBlockers, false);
    var near = hits.length ? hits[0].distance : Infinity;
    // also cast camera -> player (single-sided planes only face one way)
    camRay.set(desired, dir.clone().negate()); camRay.far = dist;
    var back = MC ? [] : camRay.intersectObjects(R.camBlockers, false);
    if (back.length) near = Math.min(near, dist - back[back.length - 1].distance);
    if (near < dist) { var d2 = Math.max(1.2, near - 0.3); desired.copy(target).addScaledVector(dir, d2); camPos.lerp(desired, 0.6); }
    var k = 1 - Math.exp(-dt * 10);
    camPos.lerp(desired, k);
    camLook.lerp(target, 1 - Math.exp(-dt * 18));
    camera.position.copy(camPos);
    if (R.spdShake) { camera.position.x += (Math.random() - 0.5) * R.spdShake; camera.position.y += (Math.random() - 0.5) * R.spdShake; }
    if (R.shake > 0) { R.shake -= dt; var s = R.shake * 0.38; camera.position.x += (Math.random() - 0.5) * s; camera.position.y += (Math.random() - 0.5) * s; }
    camera.lookAt(camLook);
  }

  // ---------------- main loop ----------------
  var menuScene = buildMenuScene();
  if (window.Audio2) { try { Audio2.mountUI(document.body); Audio2.play('menu'); } catch (e) { console.error(e); } }
  var last = performance.now(), fcAcc = 1000, fcPrev = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    fcAcc += now - (fcPrev || now); fcPrev = now; if (fcAcc < 1000 / 60 - 1.5) return; fcAcc = Math.min(fcAcc - 1000 / 60, 1000 / 60); // locked to 60 FPS on 120/144 Hz screens
    var dt = Math.min((now - last) / 1000, 0.1); last = now;
    if (game.state === 'finale' && window.Finale && Finale.active()) { Finale.update(dt); return; }
    if (window.Skits && Skits.active()) { if (game.state === 'results') { Skits.update(dt); return; } Skits.stop(); $('results').style.visibility = ''; }
    var R = game.race;
    if (R && game.state === 'race' && raceTime() > 2) watchFps(dt);
    if (R && (game.state === 'race' || game.state === 'results')) {
      if (game.state !== 'race' && R.wtf) endWtf();
      if (game.state !== 'race' && window.MySongs && MySongs.playing()) MySongs.stop();
      if (game.state === 'race') stepRace(dt * (game.timeScale || 1) * (performance.now() < (game.hitStop || 0) ? 0.04 : 1));
      else { // keep remotes animating behind results
        Object.keys(R.remotes).forEach(function (id) { R.remotes[id].update(Net.now() - (Net.interpDelay || 110), dt, now / 1000, camera); });
      }
      if (!(window.Intro && Intro.camera(camera, dt)) && !godCamera(camera) && !(R.sbCam && performance.now() - lastInputT > 2500 && R.sbCam(camera)) && !(R.lvl && R.lvl.camHook && R.lvl.camHook(R, camera, dt))) updateCamera(dt);
      if (window.__camHook) window.__camHook(camera); // tests: frame a close-up
      renderer.render(R.ctx.scene, camera); renderGodWin();
    } else if (game.state !== 'custom' && menuRace()) {
      var mr = menuRace(); mr.update(now / 1000); renderer.render(mr.scene, mr.camera);
    } else {
      menuScene.update(now / 1000);
      renderer.render(menuScene.scene, menuScene.camera);
    }
  }
  requestAnimationFrame(frame);

  // ---------------- menu backdrop: bots racing a course, filmed by a cinematic camera (cuts between shots) ----------------
  var MR = null, mrFail = 0;
  function menuRace() {
    if (mrFail > 2 || !window.Bots || !window.Levels) return null;
    var bl = Bots.list();
    if (MR && (MR.dead || !bl.length || bl[0] !== MR.bots[0] || MR.age > 75)) { disposeMR(); }
    if (!MR) { try { MR = buildMR(); } catch (e) { console.error(e); mrFail++; disposeMR(); return null; } }
    return MR;
  }
  function disposeMR() {
    if (!MR) return; var m = MR; MR = null;
    try { if (Bots.list()[0] === m.bots[0]) Bots.dispose(); } catch (e) { }
    try { m.lvl.dispose(); } catch (e) { }
    m.scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (mm) { mm.dispose(); }); });
  }
  function buildMR() {
    var li = (Math.random() * window.Levels.length) | 0, L = window.Levels[li], ctx = makeWorld((Math.random() * 1e9) | 0);
    ctx.THREE = THREE; ctx.CANNON = CANNON;
    var lvl = L.build(ctx, { rhythm: false });
    ctx.world.bodies.forEach(function (b) { b.collisionFilterGroup = 1; b.collisionFilterMask = -1; });
    var sun = lvl.sun || null; if (!sun) ctx.scene.traverse(function (o) { if (o.isDirectionalLight && !sun) sun = o; });
    if (sun) { sun.castShadow = QUAL > 0; var sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 160; sc.updateProjectionMatrix(); if (!sun.target.parent) ctx.scene.add(sun.target); sun.userData.offset = sun.position.clone().sub(sun.target.position).normalize().multiplyScalar(60); }
    var R0 = { ctx: ctx, lvl: lvl, mode: 'race', rig: null, spec: true, rhythm: false, onBotFinish: function () { } };
    var bots = Bots.spawn(R0, 4, { seed: (Math.random() * 1e6) | 0 });
    bots.forEach(function (b) { b.baseSpeed = 0.9 * (b.P.spd || 1); b.rig.mods.speed = b.baseSpeed; b.delay = 0.2 + Math.random() * 0.5; });
    var cam = new THREE.PerspectiveCamera(55, 1, 0.1, 900);
    var m = { scene: ctx.scene, camera: cam, bots: bots, lvl: lvl, age: 0, t0: null, acc: 0, last: null, shot: null, shotT: 0, sun: sun };
    m.update = function (t) {
      if (m.t0 == null) { m.t0 = t; m.last = t; }
      var dt = Math.min(0.1, t - m.last); m.last = t; m.age += dt; m.acc += dt;
      var rt = t - m.t0, hb = window.__botHitBot, hm = window.__botHitMe; window.__botHitBot = null; window.__botHitMe = null;
      var n = 0;
      while (m.acc >= DT && n < 4) { Bots.step(R0, DT, rt); if (lvl.update) lvl.update(rt, DT, null, { players: [] }); ctx.world.step(DT); Bots.post(R0, rt); m.acc -= DT; n++; }
      if (m.acc > DT * 4) m.acc = 0;
      window.__botHitBot = hb; window.__botHitMe = hm;
      Bots.sync(rt, cam);
      ctx.dynamic.forEach(function (d) { if (d.mesh) { d.mesh.position.copy(d.body.position); d.mesh.quaternion.copy(d.body.quaternion); } });
      if (bots.every(function (b) { return b.finished != null; })) m.dead = true;
      cinema(m, dt);
      cam.aspect = camera.aspect; cam.updateProjectionMatrix();
    };
    return m;
  }
  // GTA-style cinematic: hard cuts between low tracking, roadside, chase, aerial and front dolly shots
  function cinema(m, dt) {
    var cam = m.camera, best = null, bp = -1e9;
    m.bots.forEach(function (b) { if (b.finished != null) return; var pr = Bots.progress(b, m.lvl); if (pr > bp) { bp = pr; best = b; } });
    if (!best) best = m.bots[0];
    m.shotT -= dt;
    if (!m.shot || m.shotT <= 0) {
      var kinds = ['track', 'roadside', 'chase', 'aerial', 'front', 'low'], k = kinds[(Math.random() * kinds.length) | 0];
      if (m.shot && k === m.shot.k) k = kinds[(kinds.indexOf(k) + 1) % kinds.length];
      var who = Math.random() < 0.7 ? best : m.bots[(Math.random() * m.bots.length) | 0];
      var p = who.rig.position(), v = who.rig.velocity(), sp = Math.hypot(v.x, v.z), fx = sp > 0.5 ? v.x / sp : 0, fz = sp > 0.5 ? v.z / sp : 1, side = Math.random() < 0.5 ? -1 : 1;
      m.shot = { k: k, who: who, side: side, a: Math.random() * 6.28, fx: fx, fz: fz, fixed: { x: p.x + fx * 14 + fz * side * 4, y: p.y + 1.2, z: p.z + fz * 14 - fx * side * 4 } };
      m.shotT = 3.5 + Math.random() * 3; m.shot.cut = true;
    }
    var S = m.shot, w = S.who.rig.chestPosition(), v2 = S.who.rig.velocity(), s2 = Math.hypot(v2.x, v2.z);
    if (s2 > 1) { S.fx += (v2.x / s2 - S.fx) * Math.min(1, dt * 2); S.fz += (v2.z / s2 - S.fz) * Math.min(1, dt * 2); }
    var fx2 = S.fx, fz2 = S.fz, rx = fz2 * S.side, rz = -fx2 * S.side, cp, lp = new THREE.Vector3(w.x, w.y + 0.3, w.z);
    if (S.k === 'track') cp = new THREE.Vector3(w.x + rx * 4.2 - fx2 * 1.5, w.y + 0.6, w.z + rz * 4.2 - fz2 * 1.5);
    else if (S.k === 'low') cp = new THREE.Vector3(w.x + rx * 2.2 + fx2 * 3, w.y - 0.5, w.z + rz * 2.2 + fz2 * 3);
    else if (S.k === 'roadside') cp = new THREE.Vector3(S.fixed.x, S.fixed.y, S.fixed.z);
    else if (S.k === 'chase') cp = new THREE.Vector3(w.x - fx2 * 6 + rx * 1.2, w.y + 2.4, w.z - fz2 * 6 + rz * 1.2);
    else if (S.k === 'aerial') { S.a += dt * 0.12; cp = new THREE.Vector3(w.x + Math.sin(S.a) * 18, w.y + 14, w.z + Math.cos(S.a) * 18); }
    else { cp = new THREE.Vector3(w.x + fx2 * 5 + rx * 0.8, w.y + 0.9, w.z + fz2 * 5 + rz * 0.8); }
    if (S.cut) { cam.position.copy(cp); S.cut = false; S.look = lp.clone(); }
    else { cam.position.lerp(cp, Math.min(1, dt * (S.k === 'roadside' ? 1 : 3))); S.look.lerp(lp, Math.min(1, dt * 5)); }
    cam.lookAt(S.look);
    if (m.sun && m.sun.userData.offset) { m.sun.target.position.set(w.x, w.y, w.z); m.sun.position.copy(m.sun.target.position).add(m.sun.userData.offset); }
  }
  // ---------------- menu backdrop: street corner / ring, rigs warming up ----------------
  function buildMenuScene() {
    var ctx = makeWorld(1);
    ctx.THREE = THREE; ctx.CANNON = CANNON;
    var arena = null;
    try { if (window.Arenas && Arenas.ring) arena = Arenas.ring.build(ctx); } catch (e) { arena = null; }
    if (!arena) {
      ctx.scene.background = new THREE.Color(0x9fb3c2);
      ctx.scene.fog = new THREE.Fog(0x9fb3c2, 12, 40);
      ctx.scene.add(new THREE.HemisphereLight(0xdfe8ef, 0x5a554c, 0.85));
      var d = new THREE.DirectionalLight(0xfff1dc, 0.75); d.position.set(5, 10, 6); ctx.scene.add(d);
      ctx.addBox({ size: [40, 1, 40], pos: [0, -0.5, 0], color: 0x55595e });
      for (var k = -3; k <= 3; k++) ctx.addBox({ size: [0.15, 0.02, 2.2], pos: [k * 1.6, 0.01, 2.5], color: 0xe9e4d8, noCollide: true });
      ctx.addBox({ size: [40, 6, 1], pos: [0, 3, -6], color: 0x8a6a55 });
      ctx.addBox({ size: [3, 1.1, 1], pos: [-4.5, 0.55, -4.6], color: 0x2a6b5e });
    }
    var rigs = [], spots = [];
    var cols = [COLORS[0], COLORS[1], COLORS[5]];
    cols.forEach(function (c, i) {
      var sp = arena && arena.fighters && i < 2 ? arena.fighters[i] : { x: (i - 1) * 1.8, y: 0, z: 0, yaw: 0 };
      spots.push(sp);
      var r = Rig.createLocal(ctx, { color: c, name: ['Inès', 'Malik', 'Jo'][i], spawn: sp });
      if (i < 2 && arena) r.fightMood = true;
      rigs.push(r);
    });
    var cam = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    var acc = 0, lastT = 0, nextHop = 1;
    var ctr = arena && arena.center ? arena.center : { x: 0, y: 0, z: 0 };
    // the player's own character, shown in the editor
    var meSpot = { x: ctr.x + 2.6, y: ctr.y, z: ctr.z + 2.2, yaw: 0 }, meRig = null;
    function setMe() {
      if (meRig) { meRig.dispose(); meRig = null; }
      if (game.state !== 'custom') return;
      meRig = Rig.createLocal(ctx, { color: me.color, name: me.name, seedKey: 'me', spawn: meSpot, yaw: 0, look: me.look });
    }
    var camT = 0;
    return {
      scene: ctx.scene, camera: cam, setMe: setMe,
      update: function (t) {
        var dt = Math.min(t - lastT, 0.1); lastT = t; acc += dt;
        cam.aspect = camera.aspect; cam.updateProjectionMatrix();
        if (game.state !== 'custom' && meRig) setMe();
        camT += ((game.state === 'custom' ? 1 : 0) - camT) * Math.min(1, dt * 4);
        var ang = 0.6 + Math.sin(t * 0.12) * 0.5;
        cam.position.set(ctr.x + Math.sin(ang) * 7, ctr.y + 2.6, ctr.z + Math.cos(ang) * 7);
        var look = new THREE.Vector3(ctr.x - 1.2, ctr.y + 1.1, ctr.z);
        if (camT > 0.001) {
          var mp = meRig ? meRig.position() : meSpot, a2 = cYaw;
          var wide = camera.aspect > 1.2 ? 0.75 : 0; // character sits right of the panel
          var cp = new THREE.Vector3(mp.x + Math.sin(a2) * 3.4, ctr.y + 1.45, mp.z + Math.cos(a2) * 3.4);
          var lp = new THREE.Vector3(mp.x - Math.cos(a2) * wide, ctr.y + 1.0, mp.z + Math.sin(a2) * wide);
          cam.position.lerp(cp, camT); look.lerp(lp, camT);
        }
        cam.lookAt(look);
        nextHop -= dt;
        var hop = nextHop <= 0; if (hop) nextHop = 0.6 + Math.random() * 1.1;
        var who = (Math.random() * 3) | 0;
        while (acc >= DT) {
          rigs.forEach(function (r, i) {
            var inp = {};
            if (arena && i < 2) {
              var o = rigs[1 - i].position(), p = r.position();
              var dx = o.x - p.x, dz = o.z - p.z, dl = Math.hypot(dx, dz) || 1;
              if (dl > 1.6) { inp.moveX = dx / dl * 0.4; inp.moveZ = dz / dl * 0.4; }
              if (hop && i === who) inp.punch = true;
            } else if (hop && i === who) { if (Math.random() < 0.5) inp.jump = true; else inp.punch = true; }
            r.update(inp, DT, t);
          });
          if (meRig) meRig.update({}, DT, t);
          hop = false;
          if (arena && arena.update) arena.update(t, DT);
          ctx.world.step(DT); acc -= DT;
        }
        if (meRig) { meRig.sync(t, cam); var q = meRig.position(); if (q.y < ctr.y - 5 || Math.hypot(q.x - meSpot.x, q.z - meSpot.z) > 3) meRig.respawn(meSpot, 0); }
        rigs.forEach(function (r, i) {
          r.sync(t, cam);
          var p = r.position();
          if (p.y < ctr.y - 5 || Math.hypot(p.x - ctr.x, p.z - ctr.z) > 12) r.respawn(spots[i], 0);
        });
      }
    };
  }
})();
