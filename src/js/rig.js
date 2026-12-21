// Cube ragdoll rigs: local (active ragdoll physics) + remote (interpolated kinematic puppet).
// Look: chibi-but-human cube people in street clothes (hoodie, joggers, sneakers, cap), animated face.
(function () {
  'use strict';
  var G = 20;

  // name, half extents, rest centre (body faces +Z), mass, material role
  var PARTS = [
    // young adult, ~1.80 m with hair
    ['pelvis', [0.17, 0.11, 0.11], [0, 0.90, 0], 5, 'pants'],
    ['torso', [0.22, 0.25, 0.13], [0, 1.25, 0], 8, 'top'],
    ['head', [0.135, 0.15, 0.14], [0, 1.66, 0], 3.5, 'head'],
    ['uArmL', [0.062, 0.16, 0.062], [0.29, 1.33, 0], 1.4, 'uarm'],
    ['lArmL', [0.056, 0.155, 0.056], [0.29, 1.02, 0], 1.1, 'larm'],
    ['uArmR', [0.062, 0.16, 0.062], [-0.29, 1.33, 0], 1.4, 'uarm'],
    ['lArmR', [0.056, 0.155, 0.056], [-0.29, 1.02, 0], 1.1, 'larm'],
    ['thighL', [0.09, 0.19, 0.09], [0.11, 0.59, 0], 3, 'pants'],
    ['shinL', [0.08, 0.19, 0.08], [0.11, 0.21, 0], 2.5, 'shin'],
    ['thighR', [0.09, 0.19, 0.09], [-0.11, 0.59, 0], 3, 'pants'],
    ['shinR', [0.08, 0.19, 0.08], [-0.11, 0.21, 0], 2.5, 'shin']
  ];
  var P = {}; PARTS.forEach(function (p, i) { P[p[0]] = i; });
  var JOINTS = [
    ['pelvis', 'torso', [0, 1.0, 0], 0.4, 0.4],
    ['torso', 'head', [0, 1.51, 0], 0.5, 0.6],
    ['torso', 'uArmL', [0.29, 1.49, 0], 2.7, 0.6],
    ['uArmL', 'lArmL', [0.29, 1.175, 0], 1.7, 0.2],
    ['torso', 'uArmR', [-0.29, 1.49, 0], 2.7, 0.6],
    ['uArmR', 'lArmR', [-0.29, 1.175, 0], 1.7, 0.2],
    ['pelvis', 'thighL', [0.12, 0.78, 0], 1.5, 0.3],
    ['thighL', 'shinL', [0.12, 0.40, 0], 1.5, 0.1],
    ['pelvis', 'thighR', [-0.12, 0.78, 0], 1.5, 0.3],
    ['thighR', 'shinR', [-0.12, 0.40, 0], 1.5, 0.1]
  ];
  var LEGS = [P.thighL, P.shinL, P.thighR, P.shinR];
  var ARMS = [P.uArmL, P.lArmL, P.uArmR, P.lArmR];
  var HOVER_H = 0.90;      // pelvis height above ground when standing straight
  var SWING_T = 0.3;       // two-handed bat swing duration
  var LEG_L = 0.78;        // hip -> sole
  var SKINS = [0xf6d7bd, 0xf2c9a0, 0xe0a982, 0xd09a6e, 0xc58b62, 0x9c6b4a, 0x7a4f35, 0x5a3825];

  function shade(c, f) {
    var r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    if (f < 1) { r *= f; g *= f; b *= f; } else { var k = f - 1; r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
    return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
  }
  function hashStr(s) { var h = 2166136261; s = String(s || ''); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // ---------- customisable look ----------
  var LOOK = {
    skins: SKINS,
    top: [['hoodie', 'Sweat à capuche'], ['tshirt', 'T-shirt'], ['veste', 'Veste zippée'], ['debardeur', 'Débardeur'], ['chemise', 'Chemise ouverte'], ['crop', 'Crop top'], ['robe', 'Robe'], ['militaire', 'Veste militaire'], ['acab', 'T-shirt ACAB'], ['designer', 'Tenue designer'], ['survet', 'Veste de survêt']],
    bot: [['jogging', 'Jogging'], ['jean', 'Jean'], ['cargo', 'Cargo'], ['short', 'Short'], ['jupe', 'Jupe'], ['legging', 'Legging'], ['baggy', 'Pantalon baggy'], ['slim', 'Jean slim'], ['survet', 'Bas de survêt']],
    shoe: [['baskets', 'Baskets'], ['montantes', 'Montantes'], ['bottes', 'Bottes']],
    hair: [['court', 'Court'], ['rase', 'Rasé'], ['boucles', 'Bouclés'], ['afro', 'Afro'], ['long', 'Longs'], ['chignon', 'Chignon'], ['tresses', 'Tresses'], ['meche', 'Mèche'], ['queue', 'Queue de cheval'], ['couettes', 'Couettes'], ['carre', 'Carré'], ['dreads', 'Dreadlocks'], ['aucun', 'Chauve']],
    hat: [['aucun', 'Rien'], ['casquette', 'Casquette'], ['casquette_arriere', 'Casquette à l\'envers'], ['bonnet', 'Bonnet'], ['bob', 'Bob'], ['capuche', 'Capuche sur la tête'], ['couronne', 'Couronne'], ['oreilles_chat', 'Oreilles de chat'], ['tiare', 'Tiare'], ['cornes', 'Cornes de diable'], ['fleur', 'Fleur'], ['chapeau_paille', 'Chapeau de paille'], ['cagoule', 'Cagoule'], ['durag', 'Durag']],
    acc: [['aucun', 'Rien'], ['lunettes', 'Lunettes'], ['lunettes_soleil', 'Lunettes de soleil'], ['chaine', 'Chaîne'], ['sac', 'Sac à dos'], ['casque_audio', 'Casque audio'], ['sacoche', 'Sacoche'], ['boucles_oreilles', 'Boucles d\'oreilles'], ['noeud', 'Nœud'], ['rouge', 'Rouge à lèvres'], ['lunettes_coeur', 'Lunettes cœur'], ['lunettes_etoile', 'Lunettes étoile'], ['boa', 'Boa à plumes'], ['perles', 'Collier de perles'], ['sac_main', 'Sac à main'], ['ailes_fee', 'Ailes de fée'], ['double_cup', 'Double cup (lean)'], ['chaine_glace', 'Chaîne glacée'], ['grillz', 'Grillz'], ['shutter', 'Lunettes shutter'], ['liasse', 'Liasse de billets'], ['tattoos', 'Tatouages visage'], ['drip', 'Drip complet']],
    beard: [['aucune', 'Aucune'], ['legere', 'Barbe de 3 jours'], ['barbe', 'Barbe'], ['moustache', 'Moustache'], ['bouc', 'Bouc']],
    eyes: [['normal', 'Normaux'], ['determine', 'Déterminés'], ['fatigue', 'Fatigués'], ['grands', 'Grands'], ['cils', 'Avec cils']],
    arms: [['fin', 'Fins'], ['normal', 'Normaux'], ['costaud', 'Costauds']],
    legs: [['fin', 'Fines'], ['normal', 'Normales'], ['costaud', 'Costaudes']],
    chest: [['aucune', 'Plate'], ['legere', 'Légère'], ['moyenne', 'Moyenne'], ['forte', 'Généreuse']],
    torso: [['fin', 'Mince'], ['normal', 'Normal'], ['costaud', 'Carré'], ['rond', 'Bedaine'], ['taille', 'Taille fine']],
    hairColors: [0x1b1612, 0x3b2619, 0x6b4426, 0xa5703d, 0xd9b26b, 0xb8452b, 0x8a8d91, 0xe9e6df, 0x2c4bd1, 0xd94f8a],
    colors: [0xe8743b, 0x3a7bd5, 0xd9b23a, 0x4f9d69, 0xc0504d, 0x7b5ea7, 0x2a9d8f, 0xe9e4d8, 0x2b2b2b, 0x6b7a8f, 0x8c5a3c, 0xf2f2f2, 0x1f3a5f, 0x556b2f, 0xff8fab, 0x111111]
  };
  function pick(arr, h, sh) { return arr[(h >>> sh) % arr.length]; }
  function defaultLook(color, key) {
    var h = hashStr(key || color);
    var top = pick(['hoodie', 'tshirt', 'veste', 'debardeur', 'chemise', 'crop', 'robe', 'militaire', 'acab', 'designer', 'survet'], h, 3);
    var L = {
      skin: h % SKINS.length, top: top, topC: color,
      bot: pick(['jogging', 'jean', 'cargo', 'short', 'jupe', 'legging', 'baggy', 'baggy', 'slim', 'survet'], h, 6), botC: pick([0x2f3640, 0x3b4a5e, 0x4a4036, 0x2b2b2b, 0x556b2f], h, 8),
      shoe: pick(['baskets', 'baskets', 'montantes', 'bottes'], h, 11), shoeC: pick([0xf2f2f2, 0x222222, 0xe8e2d0, 0x8c5a3c], h, 13),
      hair: pick(['court', 'boucles', 'rase', 'long', 'tresses', 'meche', 'afro', 'chignon', 'queue', 'couettes', 'carre', 'dreads'], h, 15), hairC: pick([0x1b1612, 0x3b2619, 0x6b4426, 0xa5703d, 0xd9b26b], h, 18),
      hat: pick(['aucun', 'aucun', 'casquette', 'bonnet', 'casquette_arriere', 'durag', 'cagoule'], h, 20), hatC: shade(color, 0.6),
      acc: pick(['aucun', 'chaine', 'lunettes', 'sac', 'casque_audio', 'boucles_oreilles', 'lunettes_coeur', 'perles', 'boa', 'noeud', 'rouge', 'double_cup', 'chaine_glace', 'grillz', 'shutter', 'liasse', 'tattoos', 'drip'], h, 23),
      beard: pick(['aucune', 'aucune', 'aucune', 'legere', 'barbe', 'moustache'], h, 26), eyes: pick(['normal', 'normal', 'cils', 'grands', 'determine'], h, 28),
      arms: 'normal', legs: 'normal', torso: pick(['normal', 'fin', 'taille', 'costaud'], h, 21), chest: pick(['aucune', 'aucune', 'legere', 'moyenne'], h, 24)
    };
    return L; // no fixed gender: every piece is free for everyone
  }
  function feminize(L, h) {
    L.top = pick(['crop', 'robe', 'tshirt', 'debardeur', 'hoodie', 'veste'], h, 2); L.bot = pick(['jupe', 'legging', 'jean', 'short', 'jogging'], h, 5);
    L.hair = pick(['long', 'queue', 'couettes', 'carre', 'chignon', 'tresses', 'boucles', 'afro'], h, 9);
    L.acc = pick(['boucles_oreilles', 'rouge', 'noeud', 'aucun', 'lunettes_soleil', 'casque_audio'], h, 12);
    L.beard = 'aucune'; L.eyes = 'cils'; L.chest = pick(['legere', 'moyenne', 'moyenne', 'forte'], h, 24); L.torso = pick(['taille', 'fin', 'normal'], h, 17); L.arms = 'fin';
    if (L.hat === 'bonnet' && (h >>> 21) & 1) L.hat = 'aucun';
    return L;
  }
  function normLook(look, color, key) {
    var d = defaultLook(color, key);
    if (!look || typeof look !== 'object') return d;
    var o = {};
    function opt(k, list) { var v = look[k]; o[k] = list.some(function (x) { return x[0] === v; }) ? v : d[k]; }
    function col(k) { var v = Number(look[k]); o[k] = isFinite(v) && v >= 0 && v <= 0xffffff ? v >>> 0 : d[k]; }
    o.skin = (look.skin >>> 0) % SKINS.length;
    opt('top', LOOK.top); opt('bot', LOOK.bot); opt('shoe', LOOK.shoe); opt('hair', LOOK.hair); opt('hat', LOOK.hat); opt('acc', LOOK.acc);
    opt('beard', LOOK.beard); opt('eyes', LOOK.eyes); opt('arms', LOOK.arms); opt('legs', LOOK.legs); opt('torso', LOOK.torso); opt('chest', LOOK.chest);
    col('topC'); col('botC'); col('shoeC'); col('hairC'); col('hatC');
    return o;
  }

  // ---------- face textures (canvas) ----------
  var faceCache = {};
  function hex6(c) { return '#' + ('00000' + (c >>> 0).toString(16)).slice(-6); }
  function faceTexture(THREE, skin, mood, look) {
    var key = skin + ':' + mood + ':' + look.beard + ':' + look.eyes + ':' + look.hairC;
    if (faceCache[key]) return faceCache[key];
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d');
    g.fillStyle = hex6(skin); g.fillRect(0, 0, 128, 128);
    var gr = g.createLinearGradient(0, 60, 0, 128); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(60,25,10,0.16)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    var ink = '#241915', hc = hex6(look.hairC);
    // beard / stubble first (under the mouth)
    if (look.beard === 'legere') { g.fillStyle = 'rgba(40,28,20,0.28)'; g.fillRect(14, 82, 100, 46); }
    else if (look.beard === 'barbe') { g.fillStyle = hc; g.fillRect(10, 84, 108, 44); g.fillRect(10, 64, 14, 30); g.fillRect(104, 64, 14, 30); }
    else if (look.beard === 'bouc') { g.fillStyle = hc; g.fillRect(48, 100, 32, 28); }
    g.strokeStyle = ink; g.fillStyle = ink; g.lineCap = 'round';
    // nose: soft shadow
    g.fillStyle = 'rgba(90,40,20,0.22)'; g.fillRect(58, 62, 12, 20); g.fillStyle = ink;
    var ey = 52, ex = [38, 90];
    if (mood === 'ko') {
      g.lineWidth = 5;
      ex.forEach(function (x) { g.beginPath(); g.moveTo(x - 8, ey - 8); g.lineTo(x + 8, ey + 8); g.moveTo(x + 8, ey - 8); g.lineTo(x - 8, ey + 8); g.stroke(); });
      g.beginPath(); g.ellipse(64, 98, 8, 9, 0, 0, Math.PI * 2); g.fill();
    } else {
      var big = look.eyes === 'grands' ? 1.25 : 1;
      ex.forEach(function (x) {
        g.fillStyle = '#f4f1ea'; g.beginPath(); g.ellipse(x, ey, 10 * big, 6.5 * big, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = ink; g.beginPath(); g.arc(x + (mood === 'fight' ? 0 : 1), ey, 4.6 * big, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 2.5, ey - 2, 1.4, 0, Math.PI * 2); g.fill();
        if (look.eyes === 'cils') { g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); for (var li = -1; li <= 1; li++) { g.moveTo(x + li * 6 + (x < 64 ? -3 : 3), ey - 6); g.lineTo(x + li * 8 + (x < 64 ? -6 : 6), ey - 12); } g.stroke(); }
        if (look.eyes === 'fatigue') { g.fillStyle = hex6(shade(skin, 0.85)); g.fillRect(x - 11, ey - 8, 22, 6); }
      });
      // brows
      g.strokeStyle = look.hair === 'aucun' ? ink : hc; g.lineWidth = 5;
      var angry = mood === 'fight' || look.eyes === 'determine';
      g.beginPath();
      g.moveTo(26, angry ? 36 : 38); g.lineTo(50, angry ? 42 : 37);
      g.moveTo(102, angry ? 36 : 38); g.lineTo(78, angry ? 42 : 37); g.stroke();
      g.strokeStyle = ink;
      // mouth
      g.lineWidth = 4;
      if (mood === 'fight') { g.beginPath(); g.moveTo(50, 98); g.lineTo(78, 96); g.stroke(); }
      if (look.acc === 'rouge') { g.fillStyle = '#c8233a'; g.beginPath(); g.ellipse(64, 97, 13, 5.5, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(58, 94, 8, 2); }
      else if (look.acc === 'grillz' || look.acc === 'drip') { g.fillStyle = '#1a1010'; g.beginPath(); g.ellipse(64, 97, 15, 6.5, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = look.acc === 'drip' ? '#e8f6ff' : '#f2c93a'; for (var gz = 0; gz < 6; gz++) g.fillRect(52 + gz * 4.2, 92, 3.4, 5); g.fillStyle = '#fff'; g.fillRect(54, 92, 1.5, 2); g.fillRect(66, 92, 1.5, 2); }
      else { g.beginPath(); g.moveTo(50, 95); g.quadraticCurveTo(64, 102, 80, 94); g.stroke(); }
      if (look.acc === 'tattoos' || look.acc === 'drip') { g.fillStyle = '#1a1a2a'; g.beginPath(); g.moveTo(90, 66); g.quadraticCurveTo(94, 74, 90, 78); g.quadraticCurveTo(86, 74, 90, 66); g.fill(); g.font = 'bold 9px Arial'; g.fillText('$', 28, 70); g.fillRect(56, 22, 2, 7); g.fillRect(61, 20, 2, 9); g.fillRect(66, 22, 2, 7); }
    }
    if (look.beard === 'moustache' || look.beard === 'barbe') { g.fillStyle = hc; g.fillRect(44, 84, 40, 8); }
    var t = new THREE.CanvasTexture(c);
    faceCache[key] = t;
    return t;
  }

  // ---------- visuals shared by local + remote ----------
  function buildMeshes(THREE, scene, color, name, seedKey, lookIn) {
    var look = normLook(lookIn, color, seedKey || name);
    var skin = SKINS[look.skin];
    function M(c, rough) { return new THREE.MeshStandardMaterial({ color: c, roughness: rough == null ? 0.85 : rough, metalness: 0 }); }
    var mats = {
      top: M(look.topC, 0.9), topD: M(shade(look.topC, 0.8), 0.9), topL: M(shade(look.topC, 1.25), 0.9),
      pants: M(look.botC, 0.95), pantsD: M(shade(look.botC, 0.75), 0.95),
      skin: M(skin, 0.7), shoe: M(look.shoeC, 0.6), sole: M(look.shoe === 'bottes' ? 0x2a1f18 : 0xe9e9e6, 0.8),
      hair: M(look.hairC, 0.95), hat: M(look.hatC, 0.85), dark: M(0x1d1d1d, 0.6), gold: M(0xd8b44a, 0.35), sock: M(0xf1f1ee, 0.9),
      shirt: M(0xe9e4d8, 0.9)
    };
    var faceMats = {
      normal: new THREE.MeshStandardMaterial({ map: faceTexture(THREE, skin, 'normal', look), roughness: 0.7 }),
      fight: new THREE.MeshStandardMaterial({ map: faceTexture(THREE, skin, 'fight', look), roughness: 0.7 }),
      ko: new THREE.MeshStandardMaterial({ map: faceTexture(THREE, skin, 'ko', look), roughness: 0.7 })
    };
    var headMats = [mats.skin, mats.skin, mats.skin, mats.skin, faceMats.normal, mats.skin]; // +Z face = index 4
    if (look.top === 'militaire') { var camo = function (base) { var cv = document.createElement('canvas'); cv.width = cv.height = 64; var g2 = cv.getContext('2d'); g2.fillStyle = base; g2.fillRect(0, 0, 64, 64); var cs = ['#3a4a2a', '#6a6a3a', '#2a2a1a', '#8a7a4a'];
        for (var q = 0; q < 26; q++) { g2.fillStyle = cs[q % 4]; g2.beginPath(); g2.ellipse(Math.random() * 64, Math.random() * 64, 4 + Math.random() * 9, 3 + Math.random() * 6, Math.random() * 3, 0, 6.3); g2.fill(); } var tx = new THREE.CanvasTexture(cv); tx.magFilter = THREE.NearestFilter; return new THREE.MeshStandardMaterial({ map: tx, roughness: 0.95 }); };
      mats.top = camo('#5a6a3a'); mats.topD = camo('#4a5a2a'); mats.topL = camo('#6a7a4a'); }
    if (look.top === 'designer') { var dcv = document.createElement('canvas'); dcv.width = dcv.height = 64; var dg = dcv.getContext('2d'); dg.fillStyle = '#5a3a22'; dg.fillRect(0, 0, 64, 64); dg.fillStyle = '#d8b45a'; dg.font = 'bold 13px Georgia, serif';
      for (var yy = 0; yy < 4; yy++) for (var xx = 0; xx < 4; xx++) { var cx = xx * 16 + (yy % 2) * 8 + 2, cy = yy * 16 + 12; if ((xx + yy) % 2) dg.fillText('PR', cx, cy); else { dg.beginPath(); dg.moveTo(cx + 6, cy - 9); dg.lineTo(cx + 11, cy - 4); dg.lineTo(cx + 6, cy + 1); dg.lineTo(cx + 1, cy - 4); dg.fill(); } }
      var dtx = new THREE.CanvasTexture(dcv); mats.top = new THREE.MeshStandardMaterial({ map: dtx, roughness: 0.7 }); mats.topD = M(0x3a2414, 0.7); mats.topL = mats.gold; }
    if (look.top === 'acab') { mats.top = M(0x161616, 0.9); mats.topD = M(0x0a0a0a, 0.9); }
    var sleeveLong = look.top === 'hoodie' || look.top === 'veste' || look.top === 'chemise' || look.top === 'militaire' || look.top === 'designer' || look.top === 'survet';
    var role = {
      pants: mats.pants, top: look.top === 'chemise' ? mats.shirt : mats.top,
      uarm: look.top === 'debardeur' || look.top === 'robe' ? mats.skin : mats.top,
      larm: sleeveLong ? mats.top : mats.skin,
      shin: look.bot === 'short' || look.bot === 'jupe' || look.top === 'robe' ? mats.skin : mats.pants
    };
    var meshes = PARTS.map(function (p) {
      var e = p[1];
      var geo = new THREE.BoxGeometry(e[0] * 2, e[1] * 2, e[2] * 2);
      var m = p[4] === 'head' ? new THREE.Mesh(geo, headMats) : new THREE.Mesh(geo, role[p[4]]);
      m.castShadow = true; m.receiveShadow = true;
      scene.add(m);
      return m;
    });
    function add(parent, size, pos, mat) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat);
      m.position.set(pos[0], pos[1], pos[2]); m.castShadow = true; parent.add(m); return m;
    }
    // body build (visual only)
    var limb = { fin: 0.82, normal: 1, costaud: 1.28 };
    [P.uArmL, P.lArmL, P.uArmR, P.lArmR].forEach(function (i) { var k = limb[look.arms]; meshes[i].scale.set(k, 1, k); });
    [P.thighL, P.shinL, P.thighR, P.shinR].forEach(function (i) { var k = limb[look.legs]; meshes[i].scale.set(k, 1, k); });
    var tk = { fin: [0.9, 0.92], normal: [1, 1], costaud: [1.14, 1.06], rond: [1.08, 1.32], taille: [0.88, 0.95] }[look.torso] || [1, 1];
    meshes[P.torso].scale.set(tk[0], 1, tk[1]); meshes[P.pelvis].scale.set(tk[0] * 0.98, 1, Math.max(1, tk[1] * 0.95));

    var head = meshes[P.head], torso = meshes[P.torso], pelvis = meshes[P.pelvis];
    // neck + ears
    add(torso, [0.1, 0.08, 0.1], [0, 0.27, 0], mats.skin);
    add(head, [0.03, 0.07, 0.06], [0.145, 0, 0], mats.skin);
    add(head, [0.03, 0.07, 0.06], [-0.145, 0, 0], mats.skin);
    // ---- hair ----
    if (look.hair === 'dreads') { var DH = mats.hair; add(head, [0.29, 0.06, 0.3], [0, 0.165, 0], DH);
      for (var di = 0; di < 16; di++) { var da = (di / 15) * Math.PI * 1.25 - Math.PI * 0.125, dx = Math.cos(da) * 0.175, dz = -Math.sin(da) * 0.17 + 0.02, dl = 0.42 + (di % 3) * 0.08; var lk = add(head, [0.045, dl, 0.045], [dx, 0.12 - dl / 2, dz], DH); lk.rotation.z = -dx * 0.6; lk.rotation.x = 0.12; } }
    var hatOn = look.hat !== 'aucun';
    var hs = look.hair;
    if (hs !== 'aucun' && hs !== 'dreads') {
      var H = mats.hair;
      if (hs === 'rase') { add(head, [0.282, 0.02, 0.29], [0, 0.155, 0], H); add(head, [0.282, 0.12, 0.02], [0, 0.07, -0.143], H); }
      else {
        if (!hatOn) {
          if (hs === 'boucles') { for (var bx = -1; bx <= 1; bx++) for (var bz = -1; bz <= 1; bz++) add(head, [0.11, 0.08, 0.11], [bx * 0.095, 0.175 + ((bx + bz) & 1) * 0.02, bz * 0.095 - 0.01], H); }
          else if (hs === 'afro') add(head, [0.42, 0.26, 0.36], [0, 0.17, -0.04], H);
          else if (hs === 'meche') { add(head, [0.29, 0.07, 0.3], [0, 0.17, 0], H); add(head, [0.2, 0.05, 0.1], [0.04, 0.15, 0.14], H); }
          else add(head, [0.29, 0.07, 0.3], [0, 0.17, 0], H);
        }
        add(head, [0.29, 0.2, 0.05], [0, 0.05, -0.145], H);                // back
        add(head, [0.025, 0.12, 0.2], [0.145, 0.08, -0.03], H);           // sides
        add(head, [0.025, 0.12, 0.2], [-0.145, 0.08, -0.03], H);
        if (hs === 'long') { add(head, [0.3, 0.36, 0.06], [0, -0.12, -0.15], H); add(head, [0.04, 0.3, 0.1], [0.155, -0.06, -0.06], H); add(head, [0.04, 0.3, 0.1], [-0.155, -0.06, -0.06], H); }
        if (hs === 'queue') { add(head, [0.08, 0.08, 0.08], [0, 0.1, -0.19], H); add(head, [0.07, 0.3, 0.07], [0, -0.07, -0.22], H); }
        if (hs === 'couettes') { [-1, 1].forEach(function (sd) { add(head, [0.07, 0.07, 0.07], [sd * 0.17, 0.08, -0.06], mats.hat); add(head, [0.08, 0.26, 0.08], [sd * 0.19, -0.06, -0.06], H); }); }
        if (hs === 'carre') { add(head, [0.31, 0.2, 0.06], [0, -0.02, -0.15], H); add(head, [0.04, 0.2, 0.18], [0.155, -0.02, 0], H); add(head, [0.04, 0.2, 0.18], [-0.155, -0.02, 0], H); add(head, [0.29, 0.05, 0.04], [0, 0.135, 0.13], H); }
        if (hs === 'chignon') add(head, [0.13, 0.12, 0.12], [0, hatOn ? 0.05 : 0.23, -0.17], H);
        if (hs === 'tresses') for (var tr = -2; tr <= 2; tr++) add(head, [0.04, 0.34, 0.04], [tr * 0.06, -0.12, -0.16], H);
        if (hs === 'afro' && hatOn) add(head, [0.36, 0.16, 0.3], [0, 0.02, -0.08], H);
      }
    }
    // ---- headwear ----
    var HT = mats.hat;
    if (look.hat === 'casquette' || look.hat === 'casquette_arriere') {
      add(head, [0.3, 0.09, 0.31], [0, 0.185, 0], HT);
      add(head, [0.26, 0.022, 0.15], [0, 0.145, look.hat === 'casquette' ? 0.215 : -0.215], HT);
    } else if (look.hat === 'bonnet') {
      add(head, [0.3, 0.14, 0.31], [0, 0.17, 0], HT); add(head, [0.31, 0.045, 0.32], [0, 0.11, 0], mats.topD);
    } else if (look.hat === 'bob') {
      add(head, [0.29, 0.1, 0.3], [0, 0.185, 0], HT); add(head, [0.42, 0.022, 0.44], [0, 0.13, 0], HT);
    } else if (look.hat === 'capuche') {
      add(head, [0.33, 0.06, 0.33], [0, 0.18, -0.01], mats.top); add(head, [0.03, 0.3, 0.3], [0.165, 0.02, -0.02], mats.top);
      add(head, [0.03, 0.3, 0.3], [-0.165, 0.02, -0.02], mats.top); add(head, [0.33, 0.3, 0.04], [0, 0.02, -0.16], mats.top);
    }
    // ---- accessories ----
    if (look.acc === 'lunettes' || look.acc === 'lunettes_soleil') {
      var lm = look.acc === 'lunettes_soleil' ? mats.dark : M(0x2a2a2a, 0.4);
      add(head, [0.09, look.acc === 'lunettes' ? 0.012 : 0.055, 0.012], [0.055, 0.045, 0.146], lm);
      add(head, [0.09, look.acc === 'lunettes' ? 0.012 : 0.055, 0.012], [-0.055, 0.045, 0.146], lm);
      if (look.acc === 'lunettes') { add(head, [0.012, 0.05, 0.012], [0.1, 0.03, 0.146], lm); add(head, [0.012, 0.05, 0.012], [-0.1, 0.03, 0.146], lm); add(head, [0.012, 0.05, 0.012], [0.01, 0.03, 0.146], lm); add(head, [0.012, 0.05, 0.012], [-0.01, 0.03, 0.146], lm); add(head, [0.09, 0.012, 0.012], [0.055, 0.005, 0.146], lm); add(head, [0.09, 0.012, 0.012], [-0.055, 0.005, 0.146], lm); }
    } else if (look.acc === 'chaine') {
      add(torso, [0.2, 0.02, 0.02], [0, 0.2, 0.135], mats.gold); add(torso, [0.02, 0.12, 0.02], [0.09, 0.14, 0.135], mats.gold);
      add(torso, [0.02, 0.12, 0.02], [-0.09, 0.14, 0.135], mats.gold); add(torso, [0.05, 0.05, 0.02], [0, 0.07, 0.14], mats.gold);
    } else if (look.acc === 'sac') {
      add(torso, [0.32, 0.36, 0.13], [0, 0.0, -0.2], M(shade(look.topC, 0.45), 0.9));
      add(torso, [0.04, 0.4, 0.02], [0.12, 0.02, 0.137], mats.dark); add(torso, [0.04, 0.4, 0.02], [-0.12, 0.02, 0.137], mats.dark);
    } else if (look.acc === 'sacoche') {
      add(torso, [0.04, 0.5, 0.02], [0, 0.02, 0.137], mats.dark).rotation.z = 0.75;
      add(torso, [0.2, 0.14, 0.07], [-0.12, -0.17, 0.16], mats.dark);
    } else if (look.acc === 'boucles_oreilles') {
      [-1, 1].forEach(function (sd) { add(head, [0.02, 0.05, 0.02], [sd * 0.16, -0.055, 0], mats.gold); add(head, [0.045, 0.045, 0.02], [sd * 0.16, -0.095, 0], mats.gold); });
    } else if (look.acc === 'noeud') {
      add(head, [0.07, 0.06, 0.05], [0.07, 0.2, 0.06], mats.hat); add(head, [0.07, 0.06, 0.05], [0.15, 0.2, 0.06], mats.hat); add(head, [0.04, 0.04, 0.06], [0.11, 0.2, 0.06], mats.topD);
    } else if (look.acc === 'casque_audio') {
      add(head, [0.31, 0.03, 0.05], [0, 0.2, 0], mats.dark);
      add(head, [0.04, 0.11, 0.11], [0.16, 0.02, 0], mats.dark); add(head, [0.04, 0.11, 0.11], [-0.16, 0.02, 0], mats.dark);
    }
    // ---- chest (stylised, follows the top's colour) ----
    var CH = { legere: [0.1, 0.035], moyenne: [0.11, 0.06], forte: [0.12, 0.085] }[look.chest];
    if (CH) { var cm = look.top === 'chemise' ? mats.shirt : look.top === 'robe' || look.top === 'crop' || look.top === 'debardeur' || look.top === 'tshirt' || look.top === 'hoodie' || look.top === 'veste' ? mats.top : mats.top;
      [-1, 1].forEach(function (sd) { add(torso, [CH[0], CH[0] * 0.9, CH[1]], [sd * 0.07, 0.09, 0.135 + CH[1] / 2], cm); }); }
    // ---- fun fashion: headwear ----
    if (look.hat === 'couronne') { add(head, [0.26, 0.06, 0.26], [0, 0.2, 0], mats.gold); [-1, 0, 1].forEach(function (k) { add(head, [0.05, 0.08, 0.05], [k * 0.1, 0.26, 0.1], mats.gold); add(head, [0.05, 0.08, 0.05], [k * 0.1, 0.26, -0.1], mats.gold); }); add(head, [0.04, 0.04, 0.02], [0, 0.2, 0.135], M(0xe0245e, 0.3)); }
    else if (look.hat === 'oreilles_chat') { add(head, [0.3, 0.025, 0.04], [0, 0.19, 0.02], HT); [-1, 1].forEach(function (sd) { var e1 = add(head, [0.08, 0.1, 0.03], [sd * 0.1, 0.24, 0.02], HT); e1.rotation.z = sd * -0.3; add(head, [0.04, 0.05, 0.02], [sd * 0.1, 0.235, 0.035], M(0xff8fab, 0.8)); }); }
    else if (look.hat === 'tiare') { add(head, [0.24, 0.025, 0.03], [0, 0.19, 0.08], mats.gold); add(head, [0.05, 0.06, 0.02], [0, 0.225, 0.095], M(0x9ff4ff, 0.2)); add(head, [0.03, 0.04, 0.02], [0.06, 0.215, 0.095], M(0xff8fab, 0.3)); add(head, [0.03, 0.04, 0.02], [-0.06, 0.215, 0.095], M(0xff8fab, 0.3)); }
    else if (look.hat === 'cornes') { var rd = M(0xd11a2a, 0.5); [-1, 1].forEach(function (sd) { var c1 = add(head, [0.05, 0.1, 0.05], [sd * 0.1, 0.22, 0.03], rd); c1.rotation.z = sd * -0.35; }); }
    else if (look.hat === 'fleur') { var fl = M(0xff5fa2, 0.7); add(head, [0.09, 0.09, 0.03], [0.13, 0.14, 0.08], fl); add(head, [0.035, 0.035, 0.035], [0.13, 0.14, 0.1], M(0xffd23f, 0.5)); }
    else if (look.hat === 'chapeau_paille') { var st = M(0xe8cf8a, 0.95); add(head, [0.3, 0.1, 0.31], [0, 0.2, 0], st); add(head, [0.5, 0.02, 0.5], [0, 0.155, 0], st); add(head, [0.31, 0.035, 0.32], [0, 0.175, 0], M(0xe0245e, 0.7)); }
    // ---- fun fashion: accessories ----
    if (look.acc === 'lunettes_coeur' || look.acc === 'lunettes_etoile') { var gm = M(look.acc === 'lunettes_coeur' ? 0xff2b6a : 0xffd23f, 0.3); [-1, 1].forEach(function (sd) { var a1 = add(head, [0.07, 0.07, 0.015], [sd * 0.058, 0.045, 0.148], gm); a1.rotation.z = Math.PI / 4; if (look.acc === 'lunettes_etoile') add(head, [0.08, 0.08, 0.012], [sd * 0.058, 0.045, 0.147], gm); }); add(head, [0.04, 0.012, 0.012], [0, 0.05, 0.149], gm); }
    else if (look.acc === 'boa') { var bm = M(0xff5fd2, 1); for (var bi = 0; bi < 7; bi++) { var an = bi / 6 * Math.PI; add(torso, [0.09, 0.09, 0.09], [Math.cos(an) * 0.17, 0.22 - Math.sin(an) * 0.05, 0.06 + Math.sin(an) * 0.07], bm); } add(torso, [0.08, 0.3, 0.08], [0.15, 0.05, 0.14], bm); }
    else if (look.acc === 'perles') { var pm = M(0xf7f3ea, 0.2); for (var pi = 0; pi < 9; pi++) { var a2 = (pi / 8 - 0.5) * 2.2; add(torso, [0.035, 0.035, 0.035], [Math.sin(a2) * 0.12, 0.2 - Math.cos(a2) * 0.08 + 0.06, 0.14], pm); } }
    else if (look.acc === 'sac_main') { var hb = M(0xe0245e, 0.5); add(meshes[P.lArmR], [0.16, 0.13, 0.07], [0, -0.3, 0], hb); add(meshes[P.lArmR], [0.02, 0.1, 0.02], [0.05, -0.2, 0], mats.gold); add(meshes[P.lArmR], [0.02, 0.1, 0.02], [-0.05, -0.2, 0], mats.gold); }
    else if (look.acc === 'ailes_fee') { var wm = new THREE.MeshLambertMaterial({ color: 0xbff4ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide }); [-1, 1].forEach(function (sd) { var w1 = add(torso, [0.3, 0.36, 0.01], [sd * 0.2, 0.1, -0.17], wm); w1.rotation.y = sd * 0.5; w1.rotation.z = sd * 0.3; var w2 = add(torso, [0.2, 0.22, 0.01], [sd * 0.16, -0.14, -0.17], wm); w2.rotation.y = sd * 0.5; w2.rotation.z = sd * -0.4; w1.castShadow = w2.castShadow = false; }); }
    // ---- plugg / new wave fits ----
    if (look.hat === 'cagoule') { var sk = M(0x141416, 0.95); add(head, [0.33, 0.34, 0.34], [0, 0.01, -0.01], sk); add(head, [0.2, 0.06, 0.012], [0, 0.045, 0.151], M(skin, 0.7)); add(head, [0.07, 0.04, 0.012], [0, -0.07, 0.151], M(skin, 0.7)); }
    if (look.hat === 'durag') { var dr = M(look.hatC, 0.3); add(head, [0.29, 0.1, 0.3], [0, 0.15, -0.005], dr); add(head, [0.29, 0.02, 0.04], [0, 0.11, 0.13], dr); add(head, [0.1, 0.24, 0.02], [0, -0.03, -0.16], dr); add(head, [0.06, 0.2, 0.02], [0.04, -0.1, -0.165], dr); }
    var drip = look.acc === 'drip';
    if (look.acc === 'shutter' || drip) { var sh = M(0x0a0a0a, 0.2); add(head, [0.3, 0.05, 0.02], [0, 0.045, 0.15], sh); add(head, [0.29, 0.005, 0.022], [0, 0.03, 0.151], M(0xff2bd6, 0.3)); }
    if (look.acc === 'chaine_glace' || drip) { var ice = new THREE.MeshStandardMaterial({ color: 0xeaf6ff, roughness: 0.1, metalness: 0.6, emissive: 0x3a5a7a, emissiveIntensity: 0.5 });
      for (var ci = 0; ci < 9; ci++) { var ca = (ci / 8 - 0.5) * 2.4; add(torso, [0.04, 0.04, 0.03], [Math.sin(ca) * 0.13, 0.22 - Math.cos(ca) * 0.12 + 0.04, 0.14], ice); }
      add(torso, [0.11, 0.11, 0.03], [0, 0.03, 0.15], ice); add(torso, [0.07, 0.03, 0.035], [0, 0.03, 0.17], M(0xff2bd6, 0.2)); }
    if (look.acc === 'double_cup' || drip) { var cupW = M(0xf6f6f2, 0.6), arm = meshes[P.lArmR]; add(arm, [0.11, 0.17, 0.11], [0, -0.3, 0.05], cupW); add(arm, [0.12, 0.05, 0.12], [0, -0.23, 0.05], cupW); add(arm, [0.09, 0.012, 0.09], [0, -0.21, 0.05], M(0x8a2ad8, 0.2)); }
    if (look.acc === 'liasse' || drip) { var cash = M(0x4aa84a, 0.8), armL = meshes[P.lArmL]; add(armL, [0.08, 0.06, 0.16], [0, -0.3, 0.06], cash); add(armL, [0.085, 0.02, 0.05], [0, -0.3, 0.06], M(0xd8c060, 0.6)); }
    // ---- tops ----
    if (look.top === 'hoodie') {
      if (look.hat !== 'capuche') add(torso, [0.36, 0.16, 0.08], [0, 0.19, -0.15], mats.topD);
      add(torso, [0.3, 0.13, 0.02], [0, -0.12, 0.135], mats.topD);
      add(torso, [0.02, 0.12, 0.015], [0.06, 0.13, 0.136], mats.sole); add(torso, [0.02, 0.12, 0.015], [-0.06, 0.13, 0.136], mats.sole);
    } else if (look.top === 'militaire') {
      add(torso, [0.38, 0.08, 0.26], [0, 0.23, -0.01], mats.topD); add(torso, [0.02, 0.48, 0.014], [0, -0.01, 0.136], M(0x2a2a1a, 0.6));
      [-1, 1].forEach(function (sd) { add(torso, [0.11, 0.09, 0.02], [sd * 0.1, 0.1, 0.137], mats.topD); add(torso, [0.11, 0.025, 0.025], [sd * 0.1, 0.15, 0.139], mats.topL); add(torso, [0.12, 0.1, 0.02], [sd * 0.1, -0.15, 0.137], mats.topD); });
      add(torso, [0.46, 0.04, 0.28], [0, -0.23, 0], M(0x2a2a1a, 0.7));
    } else if (look.top === 'designer') {
      add(torso, [0.38, 0.07, 0.26], [0, 0.23, -0.01], mats.topD); add(torso, [0.02, 0.48, 0.014], [0, -0.01, 0.136], mats.gold);
      [0.12, 0.0, -0.12].forEach(function (by) { add(torso, [0.035, 0.035, 0.02], [0.035, by, 0.14], mats.gold); });
    } else if (look.top === 'survet') {
      add(torso, [0.36, 0.06, 0.24], [0, 0.23, 0], mats.topD); add(torso, [0.02, 0.48, 0.014], [0, -0.01, 0.136], M(0xf2f2f2, 0.6));
      var stw = M(0xf6f6f2, 0.7); [P.uArmL, P.lArmL, P.uArmR, P.lArmR].forEach(function (i) { var gp = meshes[i].geometry.parameters, sd = (i === P.uArmL || i === P.lArmL) ? 1 : -1; add(meshes[i], [0.02, gp.height * 0.95, 0.04], [sd * (gp.width / 2 + 0.008), 0, -0.025], stw); add(meshes[i], [0.02, gp.height * 0.95, 0.04], [sd * (gp.width / 2 + 0.008), 0, 0.025], stw); });
    } else if (look.top === 'acab') {
      add(torso, [0.14, 0.03, 0.012], [0, 0.23, 0.133], mats.topD);
      var acv = document.createElement('canvas'); acv.width = 128; acv.height = 48; var ag = acv.getContext('2d'); ag.fillStyle = '#ffffff'; ag.font = '900 40px Impact, Arial Black, sans-serif'; ag.textAlign = 'center'; ag.textBaseline = 'middle'; ag.fillText('ACAB', 64, 26);
      var apl = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.11), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(acv), transparent: true })); apl.position.set(0, -0.08, 0.137); torso.add(apl);
    } else if (look.top === 'veste') {
      add(torso, [0.02, 0.48, 0.012], [0, -0.01, 0.135], mats.topL);
      add(torso, [0.34, 0.06, 0.2], [0, 0.23, 0.0], mats.topD);
    } else if (look.top === 'tshirt' || look.top === 'debardeur') {
      add(torso, [0.14, 0.03, 0.012], [0, 0.23, 0.133], mats.topD);
    } else if (look.top === 'crop') {
      add(torso, [0.44, 0.12, 0.27], [0, -0.19, 0], mats.skin); add(torso, [0.14, 0.03, 0.012], [0, 0.23, 0.133], mats.topD);
    } else if (look.top === 'robe') {
      add(torso, [0.12, 0.03, 0.012], [0, 0.23, 0.133], mats.topD);
      add(pelvis, [0.46, 0.2, 0.32], [0, -0.06, 0], mats.top); add(pelvis, [0.54, 0.16, 0.38], [0, -0.22, 0], mats.top); add(pelvis, [0.55, 0.03, 0.39], [0, -0.3, 0], mats.topD);
    } else if (look.top === 'chemise') {
      // open shirt over a white tee
      add(torso, [0.14, 0.5, 0.014], [0.145, 0, 0.133], mats.top); add(torso, [0.14, 0.5, 0.014], [-0.145, 0, 0.133], mats.top);
      add(torso, [0.45, 0.5, 0.014], [0, 0, -0.133], mats.top); add(torso, [0.014, 0.5, 0.27], [0.222, 0, 0], mats.top); add(torso, [0.014, 0.5, 0.27], [-0.222, 0, 0], mats.top);
      add(torso, [0.16, 0.05, 0.06], [0.1, 0.235, 0.11], mats.top); add(torso, [0.16, 0.05, 0.06], [-0.1, 0.235, 0.11], mats.top);
    }
    // waistband / belt
    add(pelvis, [0.36, 0.045, 0.24], [0, 0.09, 0], look.bot === 'jean' || look.bot === 'slim' ? M(0x4a3426, 0.6) : mats.pantsD);
    if (look.bot === 'jupe' && look.top !== 'robe') { add(pelvis, [0.44, 0.16, 0.3], [0, -0.04, 0], mats.pants); add(pelvis, [0.5, 0.14, 0.35], [0, -0.17, 0], mats.pants); add(pelvis, [0.51, 0.025, 0.36], [0, -0.24, 0], mats.pantsD); }
    if (look.bot === 'jupe' || look.top === 'robe') [P.thighL, P.thighR].forEach(function (i) { meshes[i].material = mats.skin; });
    if (look.bot === 'baggy') { [P.thighL, P.shinL, P.thighR, P.shinR].forEach(function (i) { meshes[i].scale.x *= 1.4; meshes[i].scale.z *= 1.4; });
      [P.shinL, P.shinR].forEach(function (i) { add(meshes[i], [0.2, 0.08, 0.22], [0, -0.17, 0.01], mats.pants); });
      add(pelvis, [0.38, 0.05, 0.25], [0, 0.135, 0], M(0xf2f2f2, 0.9)); add(pelvis, [0.385, 0.015, 0.255], [0, 0.15, 0], M(0xd8261c, 0.8)); }
    if (look.bot === 'slim') { [P.thighL, P.shinL, P.thighR, P.shinR].forEach(function (i) { meshes[i].scale.x *= 0.84; meshes[i].scale.z *= 0.84; }); }
    if (look.bot === 'survet') { var stw2 = M(0xf6f6f2, 0.7); [P.thighL, P.shinL, P.thighR, P.shinR].forEach(function (i) { var gp2 = meshes[i].geometry.parameters, sd2 = (i === P.thighL || i === P.shinL) ? 1 : -1; add(meshes[i], [0.02, gp2.height * 0.95, 0.035], [sd2 * (gp2.width / 2 + 0.008), 0, -0.022], stw2); add(meshes[i], [0.02, gp2.height * 0.95, 0.035], [sd2 * (gp2.width / 2 + 0.008), 0, 0.022], stw2); }); }
    if (look.bot === 'legging') [P.thighL, P.shinL, P.thighR, P.shinR].forEach(function (i) { meshes[i].scale.x *= 0.92; meshes[i].scale.z *= 0.92; });
    // hands
    [P.lArmL, P.lArmR].forEach(function (i, k) { var sd = k ? -1 : 1, hm = meshes[i];
      add(hm, [0.1, 0.025, 0.1], [0, -0.16, 0], sleeveLong ? mats.topD : mats.skin); // wrist / cuff
      add(hm, [0.085, 0.1, 0.052], [0, -0.215, 0.004], mats.skin); // palm
      var fg = add(hm, [0.083, 0.07, 0.042], [0, -0.285, 0.022], mats.skin); fg.rotation.x = 0.35; // curled fingers
      var th = add(hm, [0.026, 0.06, 0.03], [-sd * 0.05, -0.21, 0.03], mats.skin); th.rotation.z = sd * 0.35; // thumb
    });
    // rounded joints so the limbs read as one body (shoulders, elbows, hips, knees, neck)
    var SPH = new THREE.SphereGeometry(1, 10, 8);
    function ball(parent, r, y, mat) { var b = new THREE.Mesh(SPH, mat); b.scale.set(r, r, r); b.position.set(0, y, 0); b.castShadow = false; parent.add(b); return b; }
    [P.uArmL, P.uArmR].forEach(function (i) { ball(meshes[i], 0.068, 0.145, role.uarm); });
    [P.lArmL, P.lArmR].forEach(function (i) { ball(meshes[i], 0.06, 0.15, role.larm); });
    [P.thighL, P.thighR].forEach(function (i) { ball(meshes[i], 0.092, 0.175, meshes[i].material); });
    [P.shinL, P.shinR].forEach(function (i) { ball(meshes[i], 0.083, 0.185, look.bot === 'short' || look.bot === 'jupe' || look.top === 'robe' ? mats.skin : role.shin); });
    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 10), mats.skin); neck.position.set(0, -0.17, 0); neck.castShadow = false; meshes[P.head].add(neck);
    // legs
    [P.thighL, P.thighR].forEach(function (i, k) {
      if (look.bot === 'cargo') add(meshes[i], [0.02, 0.13, 0.12], [(k ? -1 : 1) * 0.095, -0.03, 0], mats.pantsD);
      if (look.bot === 'jogging') add(meshes[i], [0.012, 0.36, 0.04], [(k ? -1 : 1) * 0.092, 0, 0], mats.sock);
    });
    [P.shinL, P.shinR].forEach(function (i, k) {
      if (look.bot === 'short') add(meshes[i], [0.17, 0.08, 0.17], [0, -0.12, 0], mats.sock);
      if (look.bot === 'jean') add(meshes[i], [0.175, 0.045, 0.175], [0, -0.14, 0], M(shade(look.botC, 1.3), 0.9));
      if (look.bot === 'jogging') add(meshes[i], [0.17, 0.05, 0.17], [0, -0.14, 0], mats.pantsD);
      // shoes
      var tall = look.shoe === 'montantes' ? 0.15 : look.shoe === 'bottes' ? 0.2 : 0.09;
      add(meshes[i], [0.17, tall, 0.27], [0, -0.215 + tall / 2 + 0.02, 0.045], mats.shoe);
      add(meshes[i], [0.18, 0.035, 0.29], [0, -0.215, 0.045], mats.sole);
    });
    // name tag
    var tag = null;
    if (name) {
      var cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
      var c2 = cv.getContext('2d');
      c2.font = '700 32px Inter, Arial, sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle';
      var w = Math.min(240, c2.measureText(name).width + 28);
      c2.fillStyle = 'rgba(20,20,22,0.72)';
      c2.beginPath(); if (c2.roundRect) c2.roundRect(128 - w / 2, 10, w, 44, 22); else c2.rect(128 - w / 2, 10, w, 44); c2.fill();
      c2.fillStyle = hex6(color); c2.fillRect(128 - w / 2 + 14, 28, 8, 8);
      c2.fillStyle = '#fff'; c2.fillText(name, 128 + 6, 33);
      var tex = new THREE.CanvasTexture(cv);
      tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
      tag.scale.set(1.6, 0.4, 1); tag.renderOrder = 999;
      scene.add(tag);
    }
    // shield bubble (power-up)
    var shield = new THREE.Mesh(new THREE.SphereGeometry(1.15, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x7fd6ff, transparent: true, opacity: 0.18, depthWrite: false }));
    shield.visible = false; scene.add(shield);
    // health bar (ring duels)
    var hpBar = new THREE.Group();
    var hpBg = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.16), new THREE.MeshBasicMaterial({ color: 0x111111, depthTest: false, transparent: true, opacity: 0.8 }));
    var hpFg = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.1), new THREE.MeshBasicMaterial({ color: 0x4cd964, depthTest: false }));
    hpFg.position.z = 0.001; hpBg.renderOrder = 998; hpFg.renderOrder = 999;
    hpBar.add(hpBg); hpBar.add(hpFg); hpBar.visible = false; scene.add(hpBar);
    var mood = 'normal';
    function setMood(m) { if (m === mood) return; mood = m; headMats[4] = faceMats[m] || faceMats.normal; meshes[P.head].material = headMats.slice(); }
    function setHp(frac) {
      if (frac == null) { hpBar.visible = false; return; }
      hpBar.visible = true; frac = Math.max(0, Math.min(1, frac));
      hpFg.scale.x = Math.max(0.001, frac); hpFg.position.x = -0.57 * (1 - frac);
      hpFg.material.color.setHex(frac > 0.5 ? 0x4cd964 : frac > 0.25 ? 0xffcc00 : 0xff3b30);
    }
    function dispose() {
      meshes.forEach(function (m) { scene.remove(m); m.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); });
      if (tag) { scene.remove(tag); tag.material.map.dispose(); tag.material.dispose(); }
      scene.remove(shield); scene.remove(hpBar);
      Object.keys(mats).forEach(function (k) { mats[k].dispose(); });
      Object.keys(faceMats).forEach(function (k) { faceMats[k].dispose(); });
    }
    function syncDecor(t, cam) {
      var hp = meshes[P.head].position, pp = meshes[P.pelvis].position;
      if (tag) tag.position.set(hp.x, hp.y + 0.55, hp.z);
      if (hpBar.visible) { hpBar.position.set(hp.x, hp.y + (tag ? 0.85 : 0.6), hp.z); if (cam) hpBar.quaternion.copy(cam.quaternion); }
      if (shield.visible) {
        shield.position.set((hp.x + pp.x) / 2, (hp.y + pp.y) / 2, (hp.z + pp.z) / 2);
        shield.material.opacity = 0.14 + 0.06 * Math.sin(t * 8);
      }
    }
    // "hyper musclé" power-up: k 0..1 bulks the torso, arms and thighs
    var BULK = [[P.torso, 0.32, 0.06, 0.3], [P.uArmL, 1.0, 0.06, 1.0], [P.uArmR, 1.0, 0.06, 1.0], [P.lArmL, 0.7, 0, 0.7], [P.lArmR, 0.7, 0, 0.7], [P.thighL, 0.3, 0, 0.3], [P.thighR, 0.3, 0, 0.3], [P.head, -0.08, -0.08, -0.08]];
    function setBulk(k) { BULK.forEach(function (b) { meshes[b[0]].scale.set(1 + b[1] * k, 1 + b[2] * k, 1 + b[3] * k); }); }
    return { meshes: meshes, tag: tag, shield: shield, dispose: dispose, syncDecor: syncDecor, setMood: setMood, setHp: setHp, look: look, setBulk: setBulk };
  }

  var _YAX = new THREE.Vector3(0, 1, 0), _lq = new THREE.Quaternion(), _lq2 = new THREE.Quaternion();
  var _sv1 = new THREE.Vector3(), _sv2 = new THREE.Vector3(), _sq1 = new THREE.Quaternion(), _sq2 = new THREE.Quaternion(), UPPER = [P.head, P.uArmL, P.lArmL, P.uArmR, P.lArmR];
  function qYaw(CANNON, yaw) { var q = new CANNON.Quaternion(); q.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), yaw); return q; }
  function qX(CANNON, a) { var q = new CANNON.Quaternion(); q.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), a); return q; }
  function qZ(CANNON, a) { var q = new CANNON.Quaternion(); q.setFromAxisAngle(new CANNON.Vec3(0, 0, 1), a); return q; }
  function qY(CANNON, a) { return qYaw(CANNON, a); }

  // ---------- LOCAL RIG ----------
  function createLocal(ctx, opts) {
    var THREE = ctx.THREE, CANNON = ctx.CANNON, world = ctx.world, scene = ctx.scene;
    var mats = ctx.materials || {};
    opts = opts || {};
    var vis = buildMeshes(THREE, scene, opts.color || 0xff5533, opts.showTag ? opts.name : null, opts.seedKey || opts.name, opts.look);
    var MASK_FULL = 1 | 4, MASK_LEGS_UP = 4;

    var bodies = PARTS.map(function (p) {
      var b = new CANNON.Body({ mass: p[3], material: mats.player });
      b.addShape(new CANNON.Box(new CANNON.Vec3(p[1][0], p[1][1], p[1][2])));
      b.collisionFilterGroup = 2; b.collisionFilterMask = MASK_FULL;
      b.linearDamping = 0.05; b.angularDamping = 0.3;
      b.allowSleep = false;
      world.addBody(b);
      return b;
    });
    var inertia = bodies.map(function (b) { return (b.inertia.x + b.inertia.y + b.inertia.z) / 3; });
    var totalMass = bodies.reduce(function (s, b) { return s + b.mass; }, 0);
    var constraints = JOINTS.map(function (j) {
      var a = bodies[P[j[0]]], b = bodies[P[j[1]]];
      var pa = PARTS[P[j[0]]][2], pb = PARTS[P[j[1]]][2], w = j[2];
      var c = new CANNON.ConeTwistConstraint(a, b, {
        pivotA: new CANNON.Vec3(w[0] - pa[0], w[1] - pa[1], w[2] - pa[2]),
        pivotB: new CANNON.Vec3(w[0] - pb[0], w[1] - pb[1], w[2] - pb[2]),
        axisA: new CANNON.Vec3(0, 1, 0), axisB: new CANNON.Vec3(0, 1, 0),
        angle: j[3], twistAngle: j[4], maxForce: 1e5
      });
      world.addConstraint(c);
      return c;
    });

    var rig = {
      bodies: bodies, meshes: vis.meshes, totalMass: totalMass,
      yaw: 0, grounded: false, knocked: 0, onIce: false,
      mods: { speed: 1, jump: 1, shield: false, power: 1 },
      ROLL_T: 0.5, rollT: 0, punchT: 0, punchArm: 'R', cyc: 0, airT: 0, coyote: 0, jumpBuf: 0, jumpHoldT: 0, groundBody: null, groundDist: 9,
      landT: 0, events: [], swingT: -1, twoHand: null, faceYaw: null,
      grab: null,       // { target: fn -> {x,y,z} } while I hold someone
      grabbedBy: null,  // fn -> {x,y,z} while someone holds me
      grabbing: false,  // grab button held (arms reach)
      hpFrac: null, fightMood: false
    };

    function onCollide(e) {
      if (rig.knocked > 0.4) return;
      var other = e.body, imp = 0;
      try { imp = Math.abs(e.contact.getImpactVelocityAlongNormal()); } catch (_) { imp = 0; }
      var isPlayer = other.collisionFilterGroup === 4;
      var isMover = other.type === CANNON.Body.KINEMATIC && !isPlayer;
      if (isPlayer) {
        if (imp > 3 && !rig.mods.shield && !rig.grab && !rig.grabbedBy) {
          var n = e.contact.ni.clone(); if (e.contact.bi === e.target) n = n.scale(-1);
          n.y = Math.max(n.y, 0.25);
          rig.addVel(n.scale(Math.min(imp * 1.1, 8)));
          if (imp > 6) rig.knock(0.9);
        }
      } else if (isMover) {
        if (imp > 4.5 && !rig.mods.shield && !(rig._kickT > performance.now())) { rig._kickT = performance.now() + 350; // moving obstacles really send you flying
          var nm = e.contact.ni.clone(); if (e.contact.bi === e.target) nm = nm.scale(-1); nm.y = Math.max(nm.y, 0.3);
          var kick = Math.min(imp * 1.6, 20); rig.addVel(new CANNON.Vec3(nm.x * kick, nm.y * kick * 0.6 + 3, nm.z * kick)); if (rig.onHit) rig.onHit(kick);
          rig.knock(0.9 + Math.min(imp, 12) * 0.05); }
      } else if (imp > 16) {
        rig.knock(0.7);
      }
    }
    [P.torso, P.head, P.pelvis, P.uArmL, P.uArmR].forEach(function (i) { bodies[i].addEventListener('collide', onCollide); });

    rig.addVel = function (v) { for (var i = 0; i < bodies.length; i++) bodies[i].velocity.vadd(v, bodies[i].velocity); };
    rig.knock = function (sec) { if (sec > rig.knocked) rig.knocked = sec; rig.climb = null; rig.events.push('knock'); };
    rig.applyHit = function (v, stun) {
      if (rig.mods.shield) { rig.addVel(new CANNON.Vec3(v.x * 0.15, Math.max(v.y * 0.15, 0), v.z * 0.15)); return false; }
      // the blow lands on the upper body: chest and head take a bit more, the legs trail behind (folds like a real body)
      for (var hi = 0; hi < bodies.length; hi++) { var kH = hi === P.head || hi === P.torso ? 1.12 : hi === P.pelvis ? 1 : LEGS.indexOf(hi) >= 0 ? 0.86 : 0.95; bodies[hi].velocity.x += v.x * kH; bodies[hi].velocity.y += v.y * (kH > 1 ? 1 : kH); bodies[hi].velocity.z += v.z * kH; }
      bodies[P.torso].angularVelocity.vadd(new CANNON.Vec3(v.z * 0.45, (Math.random() - 0.5) * 1.5, -v.x * 0.45), bodies[P.torso].angularVelocity);
      if (rig.onHit) rig.onHit(Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z));
      rig.knock(stun == null ? 1.2 : stun);
      rig.grab = null;
      return true;
    };
    // two-handed swing (bat)
    rig.swing = function () {
      if (rig.swingT > -0.25 || rig.knocked > 0) return false;
      rig.swingT = SWING_T;
      var f = rig.forward();
      [P.uArmL, P.uArmR, P.lArmL, P.lArmR].forEach(function (i) { bodies[i].velocity.vadd(new CANNON.Vec3(f.x * 6 - f.z * 4, 1, f.z * 6 + f.x * 4), bodies[i].velocity); });
      bodies[P.torso].angularVelocity.y += 9;
      rig.events.push('punch');
      return true;
    };
    // punches are telegraphed: a short wind-up (arm cocked back, shoulders turn away), then the strike
    rig.windT = 0;
    rig.punch = function (wind) {
      if (rig.punchT > -0.08 || rig.windT > 0 || rig.knocked > 0) return false;
      rig.punchArm = rig.punchSide > 0 ? 'L' : rig.punchSide < 0 ? 'R' : (rig.punchArm === 'L' ? 'R' : 'L'); // side punch: the arm on that side
      rig.punchOff = (rig.punchSide || 0) * 1.05; rig.punchSide = 0;
      rig.windT = wind == null ? 0.17 : wind;
      rig.events.push('windup');
      if (rig.windT <= 0) strike();
      return true;
    };
    function strike() {
      rig.windT = 0;
      rig.punchT = 0.22;
      var f = rig.punchDir();
      var lunge = rig.grounded ? (rig.punchOff ? 0.6 : 1.6) : 0.8; // a side shove barely moves you off your line
      rig.addVel(new CANNON.Vec3(f.x * lunge, 0, f.z * lunge));
      var la = bodies[rig.punchArm === 'L' ? P.lArmL : P.lArmR], ua = bodies[rig.punchArm === 'L' ? P.uArmL : P.uArmR];
      la.velocity.vadd(new CANNON.Vec3(f.x * 14, 5, f.z * 14), la.velocity);
      ua.velocity.vadd(new CANNON.Vec3(f.x * 7, 2.5, f.z * 7), ua.velocity);
      // torso twist into the punch
      bodies[P.torso].angularVelocity.y += rig.punchArm === 'L' ? -7 : 7;
      rig.events.push('punch');
    }

    function tip(i) { var b = bodies[i]; return b.quaternion.vmult(new CANNON.Vec3(0, -0.24, 0)).vadd(b.position); }
    rig.fistPosition = function () { return tip(rig.punchArm === 'L' ? P.lArmL : P.lArmR); };
    rig.handsPosition = function () { var a = tip(P.lArmL), b = tip(P.lArmR); return new CANNON.Vec3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
    rig.fists = function () { return [tip(P.lArmL), tip(P.lArmR)]; };
    rig.position = function () { return bodies[P.pelvis].position; };
    rig.headPosition = function () { return bodies[P.head].position; };
    rig.chestPosition = function () { return bodies[P.torso].position; };
    rig.velocity = function () { return bodies[P.torso].velocity; };
    rig.forward = function () { return { x: Math.sin(rig.yaw), y: 0, z: Math.cos(rig.yaw) }; };
    rig.punchDir = function () { var a = rig.yaw + (rig.punchT > -0.3 ? rig.punchOff || 0 : 0); return { x: Math.sin(a), y: 0, z: Math.cos(a) }; };
    rig.partPosition = function (i) { return bodies[i].position; };

    rig.respawn = function (pos, yaw) {
      rig.yaw = yaw || 0;
      var q = qYaw(CANNON, rig.yaw);
      for (var i = 0; i < bodies.length; i++) {
        var o = PARTS[i][2];
        var off = q.vmult(new CANNON.Vec3(o[0], o[1] - HOVER_H, o[2]));
        bodies[i].position.set(pos.x + off.x, pos.y + HOVER_H + off.y, pos.z + off.z);
        bodies[i].quaternion.copy(q);
        bodies[i].velocity.set(0, 0, 0); bodies[i].angularVelocity.set(0, 0, 0);
        if (bodies[i].previousPosition) bodies[i].previousPosition.copy(bodies[i].position);
        if (bodies[i].interpolatedPosition) bodies[i].interpolatedPosition.copy(bodies[i].position);
        if (bodies[i].interpolatedQuaternion) bodies[i].interpolatedQuaternion.copy(q);
      }
      rig.knocked = 0; rig.punchT = 0; rig.airT = 0; rig.grab = null; rig.grabbedBy = null; rig.climb = null;
    };

    var tmpQ = new CANNON.Quaternion();
    function drive(i, target, kp, kd) {
      var b = bodies[i], c = b.quaternion;
      tmpQ.set(-c.x, -c.y, -c.z, c.w);
      var qe = target.mult(tmpQ);
      if (qe.w < 0) { qe.x = -qe.x; qe.y = -qe.y; qe.z = -qe.z; qe.w = -qe.w; }
      var I = inertia[i], w = b.angularVelocity;
      b.torque.x += I * (kp * 2 * qe.x - kd * w.x);
      b.torque.y += I * (kp * 2 * qe.y - kd * w.y);
      b.torque.z += I * (kp * 2 * qe.z - kd * w.z);
    }
    // velocity drive: steer a light limb straight to its target (stable tracking of fast cyclic poses)
    function driveVel(i, target, rate, mix) {
      var b = bodies[i], c = b.quaternion;
      tmpQ.set(-c.x, -c.y, -c.z, c.w);
      var qe = target.mult(tmpQ);
      if (qe.w < 0) { qe.x = -qe.x; qe.y = -qe.y; qe.z = -qe.z; qe.w = -qe.w; }
      var w = b.angularVelocity, k = 2 * rate;
      w.x += (qe.x * k - w.x) * mix; w.y += (qe.y * k - w.y) * mix; w.z += (qe.z * k - w.z) * mix;
    }
    // pull a set of parts toward a world point (springy rope), mass-weighted
    function pullTo(target, from, k, maxA, parts) {
      var dx = target.x - from.x, dy = target.y - from.y, dz = target.z - from.z;
      var d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < 0.05) return d;
      var a = Math.min(maxA, k * Math.max(0, d - 0.15));
      for (var j = 0; j < parts.length; j++) {
        var b = bodies[parts[j]];
        b.force.x += b.mass * a * dx / d; b.force.y += b.mass * a * dy / d; b.force.z += b.mass * a * dz / d;
      }
      return d;
    }
    var ALL = bodies.map(function (_, i) { return i; });

    var rayFrom = new CANNON.Vec3(), rayTo = new CANNON.Vec3(), rayRes = new CANNON.RaycastResult();
    function groundCheck() {
      var p = bodies[P.pelvis].position, f = rig.forward();
      var best = 99, bestBody = null, bn = null;
      var offs = [[0, 0], [f.x * 0.2, f.z * 0.2], [-f.x * 0.2, -f.z * 0.2]];
      for (var k = 0; k < offs.length; k++) {
        rayFrom.set(p.x + offs[k][0], p.y, p.z + offs[k][1]);
        rayTo.set(rayFrom.x, p.y - 2.0, rayFrom.z);
        rayRes.reset();
        world.raycastClosest(rayFrom, rayTo, { collisionFilterMask: 1, skipBackfaces: true }, rayRes);
        if (rayRes.hasHit && rayRes.distance < best) { best = rayRes.distance; bestBody = rayRes.body; bn = rayRes.hitNormalWorld.clone(); }
      }
      rig.groundDist = best; rig.groundBody = bestBody;
      // slope along the motion: > 0 downhill, < 0 uphill (sine of the slope angle)
      var vv = bodies[P.pelvis].velocity, hv = Math.sqrt(vv.x * vv.x + vv.z * vv.z);
      rig.slope = bn && bn.y > 0.5 && hv > 0.5 ? (bn.x * vv.x + bn.z * vv.z) / hv : 0;
    }

    rig.climb = null; rig.climbCd = 0; rig.ladders = []; rig.upperT = 0; rig.flinchT = 0; rig.blockPose = false;
    var cRes = new CANNON.RaycastResult(), cFrom = new CANNON.Vec3(), cTo = new CANNON.Vec3();
    rig._cast = function (a, b, c, d, e, f) { return cast(a, b, c, d, e, f); };
    function cast(x0, y0, z0, x1, y1, z1) {
      cFrom.set(x0, y0, z0); cTo.set(x1, y1, z1); cRes.reset();
      world.raycastClosest(cFrom, cTo, { collisionFilterMask: 1, skipBackfaces: true }, cRes);
      return cRes.hasHit ? cRes : null;
    }
    function findClimb(mlen) {
      var p = bodies[P.pelvis].position, feet = p.y - (rig.grounded ? rig.groundDist : HOVER_H);
      // ladders from the level: {x,z,y0,y1,yaw,w}
      for (var li2 = 0; li2 < rig.ladders.length; li2++) {
        var L = rig.ladders[li2];
        var ddx = p.x - L.x, ddz = p.z - L.z;
        if (ddx * ddx + ddz * ddz < 0.9 * 0.9 && feet > L.y0 - 0.5 && feet < L.y1 - 0.3) {
          rig.climb = { ladder: true, top: L.y1, y0: L.y0, yaw: L.yaw, wx: L.x + Math.sin(L.yaw) * 0.42, wz: L.z + Math.cos(L.yaw) * 0.42, t: 0, phase: 0, speed: 2.6 };
          rig.events.push('climb'); return;
        }
      }
      if (mlen < 0.3) return;
      var f = rig.forward();
      var hit = cast(p.x, feet + 1.2, p.z, p.x + f.x * 0.95, feet + 1.2, p.z + f.z * 0.95) || cast(p.x, feet + 0.6, p.z, p.x + f.x * 0.95, feet + 0.6, p.z + f.z * 0.95);
      if (!hit || Math.abs(hit.hitNormalWorld.y) > 0.5) return;
      var wx = hit.hitPointWorld.x, wz = hit.hitPointWorld.z;
      var tx = wx + f.x * 0.3, tz = wz + f.z * 0.3;
      var down = cast(tx, feet + 2.75, tz, tx, feet + 0.4, tz);
      if (!down || down.hitNormalWorld.y < 0.7) return;
      var top = down.hitPointWorld.y, h = top - feet;
      if (h < 0.55 || h > 2.45) return;
      if (cast(tx, top + 0.05, tz, tx, top + 1.7, tz)) return; // no head room on the ledge
      rig.climb = { ladder: false, top: top, yaw: Math.atan2(f.x, f.z), wx: wx, wz: wz, t: 0, phase: 0, speed: 3.6 + 0.8 * (2.45 - h) };
      rig.events.push('climb');
    }

    // input: { moveX, moveZ (world, |v|<=1), jump (edge), jumpHeld, dive (edge), punch (edge), grab (held) }
    rig.update = function (input, dt, t) {
      input = input || {};
      groundCheck();
      var pel = bodies[P.pelvis], v = pel.velocity;
      var wasGrounded = rig.grounded;
      var gvy = rig.groundBody && rig.groundBody.type === CANNON.Body.KINEMATIC ? rig.groundBody.velocity.y : 0;
      rig.grounded = rig.groundDist < HOVER_H + 0.32 && rig.airT <= 0 && v.y - gvy < 2.0;
      if (rig.grounded) rig.coyote = 0.1; else rig.coyote -= dt;
      if (!rig.grounded) rig.minVy = Math.min(rig.minVy || 0, v.y);
      if (!wasGrounded && rig.grounded) {
        rig.events.push('land'); rig.landT = 0.14;
        var hsl = Math.sqrt(v.x * v.x + v.z * v.z);
        if (!(rig.knocked > 0) && ((rig.minVy || 0) < -8.5 || ((rig.minVy || 0) < -5.5 && hsl > 5))) { rig.rollT = rig.ROLL_T; rig.events.push('roll'); var fr = rig.forward(); rig.addVel(new CANNON.Vec3(fr.x * 1.5, 0, fr.z * 1.5)); }
        rig.minVy = 0; rig.wjN = 0;
      }
      rig.rollT = Math.max(0, (rig.rollT || 0) - dt); rig.wjCd = (rig.wjCd || 0) - dt;
      rig.airT -= dt; rig.punchT -= dt; rig.landT -= dt; rig.upperT -= dt; rig.flinchT -= dt;
      if (rig.windT > 0) { if (rig.knocked > 0) rig.windT = 0; else { rig.windT -= dt; if (rig.windT <= 0) strike(); } }
      // press buffered 0.2 s; holding Space also re-jumps the instant you land (bunny hop)
      if (input.jump || (input.jumpHeld && rig.grounded && !wasGrounded)) rig.jumpBuf = 0.2; else rig.jumpBuf -= dt;
      var gb = rig.groundBody, gmat = gb && gb.material;
      rig.onIce = !!(rig.grounded && mats.ice && gmat === mats.ice);
      rig.grabbing = !!input.grab && rig.knocked <= 0;
      if (!rig.grabbing) rig.grab = null;

      var ragdoll = rig.knocked > 0;
      for (var li = 0; li < LEGS.length; li++) bodies[LEGS[li]].collisionFilterMask = ragdoll ? MASK_FULL : MASK_LEGS_UP;
      vis.setMood(ragdoll ? 'ko' : (rig.punchT > -0.3 || rig.grabbing || rig.fightMood) ? 'fight' : 'normal');

      // being held by someone: dragged toward their hands
      if (rig.grabbedBy) {
        var gp = rig.grabbedBy();
        if (gp) pullTo(gp, bodies[P.torso].position, 60, 45, ALL);
      }

      if (ragdoll) {
        rig.knocked -= dt;
        // muscle tone while down: limbs stay loosely held to the trunk, spins bleed off (natural fall, no rubber flailing)
        var tqK = bodies[P.torso].quaternion, dmp = 1 - Math.min(0.5, dt * 2.2);
        drive(P.head, tqK, 26, 4); drive(P.pelvis, tqK, 22, 4);
        [P.uArmL, P.uArmR, P.thighL, P.thighR].forEach(function (bi) { drive(bi, tqK, 9, 2.5); });
        [[P.lArmL, P.uArmL], [P.lArmR, P.uArmR], [P.shinL, P.thighL], [P.shinR, P.thighR]].forEach(function (pr) { drive(pr[0], bodies[pr[1]].quaternion, 6, 2); });
        for (var di = 0; di < bodies.length; di++) bodies[di].angularVelocity.scale(dmp, bodies[di].angularVelocity);
        if (rig.knocked < 0.25) { var q0 = qYaw(CANNON, rig.yaw); drive(P.torso, q0, 40, 6); drive(P.pelvis, q0, 40, 6); }
        rig.punchT = Math.min(rig.punchT, 0);
        return;
      }

      // ----- facing -----
      var mx = input.moveX || 0, mz = input.moveZ || 0;
      if (rig.freezeT > 0) { rig.freezeT -= dt; mx = 0; mz = 0; input.jump = false; v.x *= 0.5; v.z *= 0.5; if (rig.grounded) v.y = Math.min(v.y, 0); }
      var mlen = Math.sqrt(mx * mx + mz * mz);
      if (mlen > 1) { mx /= mlen; mz /= mlen; mlen = 1; }
      if (mlen > 0.1 && !rig.grab) {
        var dy = (rig.aimYaw != null ? rig.aimYaw : Math.atan2(mx, mz)) - rig.yaw;
        while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
        rig.yaw += dy * Math.min(1, dt * 14);
      } else if (rig.grab && mlen > 0.1) {
        // while holding someone, face them, move slower
        var tp = rig.grab.target();
        if (tp) { var cpos = bodies[P.torso].position; rig.yaw = Math.atan2(tp.x - cpos.x, tp.z - cpos.z); }
      }

      // fight lock-on: always face the opponent
      if (rig.faceYaw != null) {
        var dfy = rig.faceYaw - rig.yaw;
        while (dfy > Math.PI) dfy -= 2 * Math.PI; while (dfy < -Math.PI) dfy += 2 * Math.PI;
        rig.yaw += dfy * Math.min(1, dt * 16);
      }
      rig.swingT -= dt;

      // ----- climbing: hold grab against a ledge (up to ~2.4 m above the feet) to haul yourself up; ladders too -----
      rig.climbCd -= dt;
      if (rig.climb && (rig.grab || rig.twoHand)) rig.climb = null;
      if (!rig.climb && rig.grabbing && !rig.grab && !rig.twoHand && rig.climbCd <= 0) findClimb(mlen);
      var cl = rig.climb;
      if (cl) {
        cl.t += dt;
        var cp = pel.position, top = cl.top + HOVER_H + 0.05;
        if ((!rig.grabbing && (cl.ladder || cl.phase === 0)) || cl.t > (cl.ladder ? 8 : 2.2)) { rig.climb = null; rig.climbCd = 0.35; cl = null; }
        else {
          rig.yaw = cl.yaw;
          var dvx, dvz, dvy;
          if (cl.phase === 0) {
            // hang in front of the wall and pull up
            var axp = cl.wx - Math.sin(cl.yaw) * 0.42, azp = cl.wz - Math.cos(cl.yaw) * 0.42;
            dvx = Math.max(-2, Math.min(2, (axp - cp.x) * 5)); dvz = Math.max(-2, Math.min(2, (azp - cp.z) * 5));
            if (cl.ladder) dvy = (input.moveX || input.moveZ ? cl.speed : 0) * (mlen > 0.1 ? 1 : 0) + (cp.y < cl.y0 + HOVER_H ? 1 : 0);
            else dvy = cl.t < 0.18 ? 0 : Math.max(1.2, Math.min(cl.speed, (top - cp.y) * 7 + 1.5));
            if (cp.y >= top - 0.12) { cl.phase = 1; cl.pt = 0; rig.events.push('climbtop'); }
          } else {
            // over the lip: shove onto the ledge
            cl.pt += dt;
            dvx = Math.sin(cl.yaw) * 3.4; dvz = Math.cos(cl.yaw) * 3.4; dvy = cp.y < top ? 2.5 : 0.5;
            if (cl.pt > 0.32) { rig.climb = null; rig.climbCd = 0.4; rig.airT = 0; }
          }
          for (var ci = 0; ci < bodies.length; ci++) {
            var cb = bodies[ci], cm = cb.mass;
            cb.force.x += cm * Math.max(-40, Math.min(40, (dvx - cb.velocity.x) * 12));
            cb.force.z += cm * Math.max(-40, Math.min(40, (dvz - cb.velocity.z) * 12));
            cb.force.y += cm * (G + Math.max(-30, Math.min(40, (dvy - cb.velocity.y) * 12)));
          }
          rig.airT = Math.max(rig.airT, 0.05); rig.grounded = false; rig.coyote = 0;
        }
      }

      // ----- locomotion -----
      // gradual acceleration: you start at a jog and build up to full speed over ~1.6 s of running
      var hs0 = Math.sqrt(v.x * v.x + v.z * v.z);
      if (mlen > 0.1 && rig.grounded) rig.ramp = Math.min(1, (rig.ramp || 0) + dt / 1.6);
      else if (mlen <= 0.1) rig.ramp = Math.max(0, (rig.ramp || 0) - dt * 2.5);
      if (hs0 < 1.5 && rig.grounded) rig.ramp = Math.min(rig.ramp || 0, 0.25 + hs0 * 0.2);
      if (rig.slowT > 0) { rig.slowT -= dt; rig.ramp = Math.min(rig.ramp || 0, 0.3); }
      var slp = rig.grounded ? (rig.slope || 0) : 0;
      rig.sliding = rig.grounded && slp > 0.14 && hs0 > 3 && !rig.climb && !(rig.knocked > 0) ? Math.min(1, (rig.sliding || 0) + dt * 6) : rig.grounded && slp > 0.08 && rig.sliding ? rig.sliding : 0; if (rig.forceSlide) rig.sliding = 1;
      var slopeK = slp < -0.08 ? Math.max(0.55, 1 + (slp + 0.08) * 1.4) : rig.sliding ? 1.25 : 1;
      var speed = slopeK * 8.5 * rig.mods.speed * (rig.slowT > 0 ? 0.42 : 1) * (0.7 + 0.3 * (rig.ramp || 0)) * (rig.grabbedBy ? 0.45 : rig.grab ? 0.6 : 1);
      var gv = gb && gb.type === CANNON.Body.KINEMATIC ? gb.velocity : null;
      var tvx = mx * speed + (gv && rig.grounded ? gv.x : 0);
      var tvz = mz * speed + (gv && rig.grounded ? gv.z : 0);
      var k = rig.grounded ? (rig.onIce ? 0.9 : 11) : 2.4;
      var maxA = rig.grounded ? (rig.onIce ? 6 : 45) : 15;
      var ax = (tvx - v.x) * k, az = (tvz - v.z) * k;
      if (!rig.grounded && mlen < 0.1) { ax *= 0.15; az *= 0.15; }
      var al = Math.sqrt(ax * ax + az * az);
      if (al > maxA) { ax *= maxA / al; az *= maxA / al; }

      // ----- gait: phase advances with distance so planted feet don't slide -----
      var hs = Math.sqrt((v.x - (gv ? gv.x : 0)) * (v.x - (gv ? gv.x : 0)) + (v.z - (gv ? gv.z : 0)) * (v.z - (gv ? gv.z : 0)));
      // gait cycle (in cycles): cadence rises with speed, stance share (duty) drops toward a run
      var sprint = Math.min(1, hs / 6.5);
      var freq = hs > 0.35 ? (1.25 + 0.3 * hs) * (rig.style && rig.style.cad || 1) : 0;
      rig.cyc += freq * dt;
      var stepN = Math.floor(rig.cyc * 2); if (stepN !== rig.stepN) { if (rig.grounded && hs > 0.8 && !rig.climb) rig.events.push('step'); rig.stepN = stepN; }
      gait.hs = hs; gait.freq = freq; gait.duty = 0.62 - 0.035 * Math.min(hs, 7); gait.sprint = sprint;
      gait.vx = v.x; gait.vz = v.z; gait.gvx = gv ? gv.x : 0; gait.gvz = gv ? gv.z : 0;
      var ph = rig.cyc * Math.PI * 2;
      var sinp = Math.sin(ph), cosp = Math.cos(ph);
      var A = freq ? 1 : 0;

      // ----- hover spring with gait bob -----
      var ay = 0;
      if (rig.grounded) {
        // runs a bit crouched, bounces twice per cycle (once per step), dips on landing
        var target = HOVER_H - 0.035 * sprint + 0.022 * sprint * Math.cos(ph * 2) - (rig.landT > 0 ? 0.14 * rig.landT / 0.14 : 0) - (rig.rollT > 0 ? 0.28 : 0);
        if (!freq) target -= 0.012 * (1 + Math.sin(t * 2.4)); // breathing
        var rel = v.y - (gv ? gv.y : 0);
        ay = G + 600 * (target - rig.groundDist) - 45 * rel;
        if (ay > 80) ay = 80; if (ay < -12) ay = -12;
        if (mats.bouncy && gmat === mats.bouncy && rig.airT <= 0) {
          rig.addVel(new CANNON.Vec3(0, 15 - v.y, 0)); rig.airT = 0.35; rig.events.push('bounce'); ay = 0;
        }
      }
      if (!rig.climb) for (var i = 0; i < bodies.length; i++) {
        var m = bodies[i].mass;
        bodies[i].force.x += m * ax; bodies[i].force.z += m * az; bodies[i].force.y += m * ay;
      }

      // ----- jump: allowed again the moment you land (buffered), height depends on hold -----
      if (rig.climb && rig.jumpBuf > 0 && rig.climb.ladder) { // hop off a ladder backwards
        var fb = rig.forward(); rig.climb = null; rig.climbCd = 0.5; rig.jumpBuf = 0;
        rig.addVel(new CANNON.Vec3(-fb.x * 3.5, 5 - v.y, -fb.z * 3.5)); rig.events.push('jump');
      }
      if (rig.jumpBuf > 0 && rig.coyote > 0 && rig.airT <= 0.05 && !rig.climb) {
        var jv = 6.3 * Math.sqrt(rig.mods.jump);
        rig.addVel(new CANNON.Vec3(0, jv - v.y, 0));
        rig.airT = 0.15; rig.coyote = 0; rig.jumpBuf = 0; rig.grounded = false; rig.jumpHoldT = 0.2;
        bodies[P.torso].angularVelocity.x -= 1.5; // little forward tuck
        rig.events.push('jump');
      }
      // wall jump: in the air next to a wall, jump = kick off it (up and away), up to 3 in a row before touching the ground
      if (rig.jumpBuf > 0 && !rig.grounded && rig.coyote <= 0 && !rig.climb && rig.wjCd <= 0 && (rig.wjN || 0) < 3 && !(rig.knocked > 0)) {
        var pw = bodies[P.pelvis].position, fw = rig.forward(), dirs = [[fw.x, fw.z], [fw.z, -fw.x], [-fw.z, fw.x], [-fw.x, -fw.z]], wh = null;
        for (var wi = 0; wi < 4 && !wh; wi++) { var hh = cast(pw.x, pw.y + 0.3, pw.z, pw.x + dirs[wi][0] * 0.8, pw.y + 0.3, pw.z + dirs[wi][1] * 0.8); if (hh && Math.abs(hh.hitNormalWorld.y) < 0.4) wh = hh; }
        if (wh) {
          var nx = wh.hitNormalWorld.x, nz = wh.hitNormalWorld.z, nl = Math.sqrt(nx * nx + nz * nz) || 1; nx /= nl; nz /= nl;
          var vn = v.x * nx + v.z * nz, tx = (v.x - vn * nx) * 0.85, tz = (v.z - vn * nz) * 0.85;
          var outV = 5.5, upV = 8 * Math.sqrt(rig.mods.jump);
          rig.addVel(new CANNON.Vec3(tx + nx * outV - v.x, upV - v.y, tz + nz * outV - v.z));
          rig.yaw = Math.atan2(tx + nx * outV, tz + nz * outV); rig.faceLock = 0.35;
          rig.wjCd = 0.28; rig.wjN = (rig.wjN || 0) + 1; rig.jumpBuf = 0; rig.jumpHoldT = 0.15; rig.minVy = 0;
          bodies[P.torso].angularVelocity.y += (wi === 1 ? 8 : -8);
          rig.events.push('walljump');
        }
      }
      // holding jump extends it (variable height): extra lift during the first 0.22 s
      if (!rig.grounded && rig.jumpHoldT > 0) {
        rig.jumpHoldT -= dt;
        if (input.jumpHeld && v.y > 0) for (var jj = 0; jj < bodies.length; jj++) bodies[jj].force.y += bodies[jj].mass * 14 * rig.mods.jump;
        else rig.jumpHoldT = 0;
      }
      if (input.dive && (!rig.grounded || mlen > 0.3)) {
        var f = rig.forward();
        rig.addVel(new CANNON.Vec3(f.x * 6, rig.grounded ? 4 : 1.5, f.z * 6));
        bodies[P.torso].angularVelocity.vadd(new CANNON.Vec3(f.z * 6, 0, -f.x * 6), bodies[P.torso].angularVelocity);
        rig.knock(0.85); rig.airT = 0.2; rig.events.push('dive');
        return;
      }
      if (input.punch && !rig.grab) rig.punch();

      // holding someone: my hands are tied to their body
      if (rig.grab) {
        var gt = rig.grab.target();
        if (gt) {
          var d = pullTo(gt, rig.handsPosition(), 70, 50, [P.lArmL, P.lArmR, P.torso]);
          if (d > 2.6) rig.grab = null; // slipped away
        } else rig.grab = null;
      }

      // ----- pose -----
      // muscles hold the arms up: cancel most of their weight so the pose drives can actually track
      var qy = qYaw(CANNON, rig.yaw);
      // serious athlete form, slightly unhinged: strong lean, counter-rotating shoulders, head bobble
      var lean = rig.grounded ? 0.08 + 0.24 * sprint : 0.05;
      var twist = rig.grounded ? 0.32 * sinp * sprint : 0;
      var latV = rig.grounded && rig.aimYaw != null ? v.x * -Math.cos(rig.yaw) + v.z * Math.sin(rig.yaw) : 0, rollT = Math.max(-0.34, Math.min(0.34, latV * 0.055));
      rig._roll = (rig._roll || 0) + (rollT - (rig._roll || 0)) * Math.min(1, dt * 7); // side lean: strafing left tilts the body left
      var tq = qy.mult(qY(CANNON, twist * 0.5)).mult(qZ(CANNON, rig._roll)).mult(qX(CANNON, lean)); rig._torsoQ = tq; drive(P.torso, tq, 200, 18);
      drive(P.pelvis, qy, 320, 26); // floppy on purpose: the run stays ragdoll

      var bob = rig.grounded ? 0.12 * Math.sin(ph * 2) * sprint : 0;
      drive(P.head, qy.mult(qX(CANNON, -lean * 0.6 + bob)).mult(qZ(CANNON, 0.12 * Math.sin(ph) * sprint)), 40, 3.6);

      if (rig.climb) {
        // arms up over the lip / rungs, alternating while hauling
        var cy = qYaw(CANNON, rig.climb.yaw), ca = Math.sin(t * (rig.climb.ladder ? 9 : 14)) * 0.35;
        drive(P.torso, cy.mult(qX(CANNON, 0.15)), 260, 18);
        drive(P.uArmL, cy.mult(qX(CANNON, -2.7 + ca)).mult(qZ(CANNON, 0.2)), 900, 30); drive(P.uArmR, cy.mult(qX(CANNON, -2.7 - ca)).mult(qZ(CANNON, -0.2)), 900, 30);
        drive(P.lArmL, cy.mult(qX(CANNON, -2.4 + ca)), 700, 26); drive(P.lArmR, cy.mult(qX(CANNON, -2.4 - ca)), 700, 26);
      } else if (rig.twoHand === 'carry' && !rig.grabbing) {
        // big object carried out front with both hands, a bit of bounce while running
        var qc = qy.mult(qX(CANNON, -1.05 + 0.08 * Math.sin(ph * 2) * sprint));
        drive(P.uArmL, qc.mult(qZ(CANNON, -0.32)), 600, 26); drive(P.uArmR, qc.mult(qZ(CANNON, 0.32)), 600, 26);
        drive(P.lArmL, qy.mult(qX(CANNON, -1.6)).mult(qY(CANNON, 0.5)), 480, 22); drive(P.lArmR, qy.mult(qX(CANNON, -1.6)).mult(qY(CANNON, -0.5)), 480, 22);
      } else if (rig.twoHand && !rig.grabbing) {
        // two-handed bat: wound up over the right shoulder, swings flat across to the left
        if (rig.swingT > 0) {
          var sk = 1 - rig.swingT / SWING_T, sa = -1.5 + 2.9 * sk * sk * (3 - 2 * sk);
          var qs = qy.mult(qY(CANNON, sa)).mult(qX(CANNON, -1.5));
          drive(P.uArmL, qs.mult(qZ(CANNON, -0.25)), 1400, 34); drive(P.uArmR, qs.mult(qZ(CANNON, 0.25)), 1400, 34);
          drive(P.lArmL, qs.mult(qY(CANNON, -0.3)), 1200, 30); drive(P.lArmR, qs.mult(qY(CANNON, 0.3)), 1200, 30);
        } else {
          var qr = qy.mult(qY(CANNON, -0.75));
          drive(P.uArmL, qr.mult(qX(CANNON, -1.0)).mult(qZ(CANNON, -0.45)), 520, 24); drive(P.uArmR, qr.mult(qX(CANNON, -0.7)).mult(qZ(CANNON, 0.2)), 520, 24);
          drive(P.lArmL, qr.mult(qX(CANNON, -2.3)), 420, 20); drive(P.lArmR, qr.mult(qX(CANNON, -2.2)), 420, 20);
        }
      } else if (rig.grabbing) {
        // both arms reach forward, slightly apart
        var qa = qy.mult(qX(CANNON, -1.45));
        drive(P.uArmL, qa.mult(qZ(CANNON, 0.15)), 700, 28); drive(P.uArmR, qa.mult(qZ(CANNON, -0.15)), 700, 28);
        drive(P.lArmL, qa, 600, 26); drive(P.lArmR, qa, 600, 26);
      } else if (rig.upperT > 0) {
        // uppercut: dip and load low (clear tell), then rip the fist straight up past the chin
        var ul = rig.punchArm === 'L', ut = 0.5 - rig.upperT; // 0 .. 0.5
        var qu = qy.mult(qY(CANNON, ul ? 0.35 : -0.35));
        if (ut < 0.2) {
          drive(P.torso, qu.mult(qX(CANNON, 0.45)), 320, 20);
          drive(ul ? P.uArmL : P.uArmR, qu.mult(qX(CANNON, 0.6)).mult(qZ(CANNON, ul ? 0.25 : -0.25)), 900, 30);
          drive(ul ? P.lArmL : P.lArmR, qu.mult(qX(CANNON, -0.9)), 800, 28);
        } else {
          drive(P.torso, qy.mult(qX(CANNON, -0.3)), 420, 22);
          drive(ul ? P.uArmL : P.uArmR, qy.mult(qX(CANNON, -2.6)), 1600, 36);
          drive(ul ? P.lArmL : P.lArmR, qy.mult(qX(CANNON, -2.9)), 1400, 34);
        }
        drive(ul ? P.uArmR : P.uArmL, qy.mult(qX(CANNON, -1.0)), 300, 20); drive(ul ? P.lArmR : P.lArmL, qy.mult(qX(CANNON, -2.5)), 260, 18);
      } else if (rig.castPose) { // god power wind-up poses (driven from main.js)
        var cpz = rig.castPose, cu = cpz.u, ct = (t || 0);
        if (cpz.p === 'throw') { var fwd = cu > 0.82 ? Math.min(1, (cu - 0.82) / 0.12) : 0; drive(P.torso, qy.mult(qX(CANNON, -0.25 + fwd * 0.6)).mult(qY(CANNON, 0.4 - fwd * 0.8)), 400, 24);
          drive(P.uArmR, qy.mult(qX(CANNON, -2.9 + fwd * 3.6)).mult(qZ(CANNON, -0.2)), 1500, 36); drive(P.lArmR, qy.mult(qX(CANNON, -2.7 + fwd * 2.6)), 1200, 32); drive(P.uArmL, qy.mult(qX(CANNON, -1.3)).mult(qZ(CANNON, -0.3)), 700, 26); drive(P.lArmL, qy.mult(qX(CANNON, -1.4)), 600, 24); }
        else if (cpz.p === 'ground') { var dn = Math.min(1, cu / 0.3); drive(P.torso, qy.mult(qX(CANNON, 1.15 * dn)), 600, 28); drive(P.head, qy.mult(qX(CANNON, -0.4)), 80, 6);
          drive(P.uArmL, qy.mult(qX(CANNON, -0.35 * dn)).mult(qZ(CANNON, -0.2)), 900, 30); drive(P.uArmR, qy.mult(qX(CANNON, -0.35 * dn)).mult(qZ(CANNON, 0.2)), 900, 30); drive(P.lArmL, qy.mult(qX(CANNON, -0.2)), 700, 26); drive(P.lArmR, qy.mult(qX(CANNON, -0.2)), 700, 26); }
        else if (cpz.p === 'wave') { var wv2 = Math.sin(ct * 14) * 0.45; drive(P.uArmR, qy.mult(qZ(CANNON, -2.7 + wv2)), 1300, 34); drive(P.lArmR, qy.mult(qZ(CANNON, -2.9 + wv2 * 1.5)), 1000, 30); drive(P.uArmL, qy.mult(qZ(CANNON, 0.3)), 500, 22); drive(P.lArmL, qy.mult(qZ(CANNON, 0.2)), 400, 20); drive(P.head, qy.mult(qX(CANNON, -0.3)), 60, 5); }
        else if (cpz.p === 'spin') { var sa = ct * (10 + cu * 14); drive(P.torso, qy.mult(qX(CANNON, 0.2)), 400, 24); drive(P.uArmL, qy.mult(qX(CANNON, sa)).mult(qZ(CANNON, -0.25)), 1600, 30); drive(P.uArmR, qy.mult(qX(CANNON, sa + Math.PI)).mult(qZ(CANNON, 0.25)), 1600, 30); drive(P.lArmL, qy.mult(qX(CANNON, sa)), 1200, 28); drive(P.lArmR, qy.mult(qX(CANNON, sa + Math.PI)), 1200, 28); }
        else if (cpz.p === 'spread') { var op = cu > 0.8 ? 1 : 0.35 + cu * 0.5; drive(P.torso, qy.mult(qX(CANNON, -0.25 * op)), 400, 24); drive(P.uArmL, qy.mult(qZ(CANNON, 1.6 * op)), 1100, 30); drive(P.uArmR, qy.mult(qZ(CANNON, -1.6 * op)), 1100, 30); drive(P.lArmL, qy.mult(qZ(CANNON, 1.5 * op)), 900, 28); drive(P.lArmR, qy.mult(qZ(CANNON, -1.5 * op)), 900, 28); drive(P.head, qy.mult(qX(CANNON, -0.5 * op)), 60, 5); }
        else if (cpz.p === 'curl') { var sh = Math.sin(ct * 60) * 0.06 * cu; drive(P.torso, qy.mult(qX(CANNON, 0.75 + sh)), 700, 30); drive(P.head, qy.mult(qX(CANNON, 0.5)), 80, 6); drive(P.uArmL, qy.mult(qX(CANNON, -1.5)).mult(qZ(CANNON, -0.9 + sh)), 1100, 30); drive(P.uArmR, qy.mult(qX(CANNON, -1.5)).mult(qZ(CANNON, 0.9 - sh)), 1100, 30); drive(P.lArmL, qy.mult(qX(CANNON, -2.4)), 900, 28); drive(P.lArmR, qy.mult(qX(CANNON, -2.4)), 900, 28); }
        else { var pf = cu > 0.85 ? 1 : 0; drive(P.torso, qy.mult(qY(CANNON, 0.5 - pf)), 400, 24); drive(P.uArmR, qy.mult(qX(CANNON, pf ? -1.6 : 0.7)), 1400, 34); drive(P.lArmR, qy.mult(qX(CANNON, pf ? -1.5 : -2.4)), 1100, 30); drive(P.uArmL, qy.mult(qX(CANNON, -1.2)), 600, 24); drive(P.lArmL, qy.mult(qX(CANNON, -1.8)), 500, 22); }
      } else if (rig.blockPose) {
        // guard: both forearms up in front of the face, chin tucked, leaning back
        drive(P.torso, qy.mult(qX(CANNON, -0.12)), 260, 18);
        drive(P.uArmL, qy.mult(qX(CANNON, -1.25)).mult(qZ(CANNON, -0.35)), 900, 30); drive(P.uArmR, qy.mult(qX(CANNON, -1.25)).mult(qZ(CANNON, 0.35)), 900, 30);
        drive(P.lArmL, qy.mult(qX(CANNON, -2.95)).mult(qY(CANNON, -0.6)), 800, 28); drive(P.lArmR, qy.mult(qX(CANNON, -2.95)).mult(qY(CANNON, 0.6)), 800, 28);
        drive(P.head, qy.mult(qX(CANNON, 0.3)), 60, 5);
      } else if (rig.windT > 0) {
        // cocked: punching arm pulled back, fist by the cheek, shoulders turned away
        var wl = rig.punchArm === 'L', tw = wl ? 0.5 : -0.5;
        var qw = qy.mult(qY(CANNON, tw));
        drive(P.torso, qw.mult(qX(CANNON, 0.12)), 260, 18);
        drive(wl ? P.uArmL : P.uArmR, qw.mult(qX(CANNON, 0.9)).mult(qZ(CANNON, wl ? 0.35 : -0.35)), 900, 30);
        drive(wl ? P.lArmL : P.lArmR, qw.mult(qX(CANNON, -1.2)), 800, 28);
        drive(wl ? P.uArmR : P.uArmL, qy.mult(qX(CANNON, -0.9)), 300, 20); drive(wl ? P.lArmR : P.lArmL, qy.mult(qX(CANNON, -2.3)), 250, 18);
      } else if (rig.punchT > 0) {
        var qp = (rig.punchOff ? qYaw(CANNON, rig.yaw + rig.punchOff) : qy).mult(qX(CANNON, -Math.PI / 2));
        var qg = qy.mult(qX(CANNON, -1.1)), qgl = qy.mult(qX(CANNON, -2.4));
        var jabL = rig.punchArm === 'L';
        drive(jabL ? P.uArmL : P.uArmR, qp, 1100, 32); drive(jabL ? P.lArmL : P.lArmR, qp, 1100, 32);
        drive(jabL ? P.uArmR : P.uArmL, qg, 300, 20); drive(jabL ? P.lArmR : P.lArmL, qgl, 250, 18);
      } else if (rig.fightMood && rig.grounded && hs < 2) {
        // boxing guard
        var bounceG = Math.sin(t * 9) * 0.08;
        drive(P.uArmL, qy.mult(qX(CANNON, -0.9 + bounceG)).mult(qZ(CANNON, 0.25)), 300, 20);
        drive(P.uArmR, qy.mult(qX(CANNON, -0.9 - bounceG)).mult(qZ(CANNON, -0.25)), 300, 20);
        drive(P.lArmL, qy.mult(qX(CANNON, -2.5)), 260, 18); drive(P.lArmR, qy.mult(qX(CANNON, -2.5)), 260, 18);
      } else if (rig.sliding) {
        // downhill: surf slide, leaning back, arms out for balance
        var wob = Math.sin(t * 7) * 0.12;
        drive(P.torso, qy.mult(qX(CANNON, 0.05)).mult(qY(CANNON, 0.25)).mult(qZ(CANNON, 0.18 + wob * 0.3)), 420, 24);
        drive(P.head, qy.mult(qX(CANNON, 0.2)), 60, 5);
        // left arm reaches back and down (elbow planted once the body is tilted), right arm forward for balance
        drive(P.uArmL, qy.mult(qX(CANNON, 1.25)).mult(qZ(CANNON, 0.35)), 500, 22); drive(P.lArmL, qy.mult(qX(CANNON, 0.2)).mult(qZ(CANNON, 0.3)), 300, 16);
        drive(P.uArmR, qy.mult(qX(CANNON, -1.35 + wob)).mult(qZ(CANNON, -0.25)), 500, 22); drive(P.lArmR, qy.mult(qX(CANNON, -1.9)), 200, 12);
      } else if (!rig.grounded) {
        // windmill flail on the way up, arms out on the way down
        var fl = t * 16;
        if (v.y > 0) {
          drive(P.uArmL, qy.mult(qX(CANNON, Math.sin(fl) * 2.2)).mult(qZ(CANNON, 0.4)), 140, 7);
          drive(P.uArmR, qy.mult(qX(CANNON, Math.sin(fl + Math.PI) * 2.2)).mult(qZ(CANNON, -0.4)), 140, 7);
        } else {
          drive(P.uArmL, qy.mult(qZ(CANNON, 1.9 + Math.sin(fl) * 0.3)), 200, 12);
          drive(P.uArmR, qy.mult(qZ(CANNON, -1.9 - Math.sin(fl) * 0.3)), 200, 12);
        }
        drive(P.lArmL, qy.mult(qZ(CANNON, 2.2)), 40, 3);
        drive(P.lArmR, qy.mult(qZ(CANNON, -2.2)), 40, 3);
      } else {
        // sprinter arm pump: elbows at ~90°, opposite to legs, hands come up high in front
        // amplitude grows with speed; elbows lock near 90° when sprinting; hands cross slightly toward the midline
        var pump = sinp * (0.35 + 0.75 * sprint);
        var elbow = 0.35 + 1.2 * sprint;
        var cross = 0.18 * sprint;
        // upper arms swing from the shoulder, forearms keep ~90° at the elbow (hand rises in front, drives back past the hip)
        // targets lead the gait a little so the arms land in phase with the opposite leg
        var lead = Math.sin(ph + 0.35) * (0.35 + 0.75 * sprint);
        driveVel(P.uArmL, qy.mult(qY(CANNON, -cross * sinp)).mult(qX(CANNON, -lead)).mult(qZ(CANNON, 0.12)), 16, 0.5);
        driveVel(P.uArmR, qy.mult(qY(CANNON, -cross * sinp)).mult(qX(CANNON, lead)).mult(qZ(CANNON, -0.12)), 16, 0.5);
        driveVel(P.lArmL, qy.mult(qX(CANNON, -lead - elbow - Math.max(0, -sinp) * 0.35 * sprint)), 16, 0.5);
        driveVel(P.lArmR, qy.mult(qX(CANNON, lead - elbow - Math.max(0, sinp) * 0.35 * sprint)), 16, 0.5);
      }
      if (rig.flinchT > 0) { // took a hit: head snaps back, chest caves
        var fk = rig.flinchT / 0.3;
        drive(P.head, qy.mult(qX(CANNON, -0.8 * fk)).mult(qZ(CANNON, 0.25 * fk)), 260, 10);
        drive(P.torso, qy.mult(qX(CANNON, -0.4 * fk)), 420, 20);
      }
    };

    // ---------- procedural legs (planted feet + 2-bone IK), applied after each physics step ----------
    var gait = { hs: 0, freq: 0, duty: 0.6, sprint: 0, vx: 0, vz: 0, gvx: 0, gvz: 0 };
    var T3 = THREE, L1 = 0.38, L2 = 0.44, SHIN_C = 0.19;
    var legs = [
      { side: 1, th: P.thighL, sh: P.shinL, off: 0, foot: null, plant: null, lift: null, stance: false },
      { side: -1, th: P.thighR, sh: P.shinR, off: 0.5, foot: null, plant: null, lift: null, stance: false }
    ];
    var vA = new T3.Vector3(), vB = new T3.Vector3(), vC = new T3.Vector3(), mtx = new T3.Matrix4(), qT = new T3.Quaternion();
    function setBone(idx, from, dir, fwd, len) {
      var b = bodies[idx];
      var y = vA.copy(dir).negate();
      var x = vB.crossVectors(y, fwd); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize();
      var z = vC.crossVectors(x, y).normalize();
      mtx.makeBasis(x, y, z); qT.setFromRotationMatrix(mtx);
      var cx = from.x + dir.x * len, cy = from.y + dir.y * len, cz = from.z + dir.z * len;
      // cosmetic legs: carry the pelvis velocity so the joints never drag the body back
      var pv = bodies[P.pelvis].velocity;
      b.position.set(cx, cy, cz); b.velocity.set(pv.x, pv.y, pv.z);
      b.quaternion.set(qT.x, qT.y, qT.z, qT.w); b.angularVelocity.set(0, 0, 0);
    }
    function frac(x) { return x - Math.floor(x); }
    var fRes = new CANNON.RaycastResult(), fA = new CANNON.Vec3(), fB = new CANNON.Vec3();
    function footY(x, z, gy) { // actual floor under the foot (slopes, steps), never deeper than the body's own ground
      fA.set(x, gy + 0.6, z); fB.set(x, gy - 0.6, z); fRes.reset();
      world.raycastClosest(fA, fB, { collisionFilterMask: 1, skipBackfaces: true }, fRes);
      return fRes.hasHit ? fRes.hitPointWorld.y + 0.035 : gy + 0.035;
    }
    function legsPostStep() {
      if (rig.knocked > 0) { legs.forEach(function (l) { l.foot = null; l.stance = false; }); return; }
      var pb = bodies[P.pelvis];
      var fwd = new T3.Vector3(Math.sin(rig.yaw), 0, Math.cos(rig.yaw));
      var right = new T3.Vector3(-fwd.z, 0, fwd.x); // points to -X when facing +Z (character's right)
      var gy = pb.position.y - rig.groundDist;
      var dt = 1 / 60;
      legs.forEach(function (l) {
        var hipC = pb.quaternion.vmult(new CANNON.Vec3(l.side * 0.11, -0.12, 0)).vadd(pb.position);
        var H = new T3.Vector3(hipC.x, hipC.y, hipC.z);
        var F;
        var groundOK = rig.grounded && rig.groundDist < 2;
        if (!groundOK) {
          // airborne: tuck pose by angles (knee up on the way up, legs reaching down on the way down)
          var up = pb.velocity.y > 0;
          var th = l.side > 0 ? (up ? -1.0 : -0.4) : (up ? -0.25 : 0.2), kn = l.side > 0 ? (up ? 1.6 : 0.6) : (up ? 0.8 : 0.35);
          var qy = new T3.Quaternion().setFromAxisAngle(new T3.Vector3(0, 1, 0), rig.yaw);
          var d1 = new T3.Vector3(0, -1, 0).applyAxisAngle(new T3.Vector3(1, 0, 0), th).applyQuaternion(qy);
          var knee = H.clone().addScaledVector(d1, L1);
          var d2 = new T3.Vector3(0, -1, 0).applyAxisAngle(new T3.Vector3(1, 0, 0), th + kn).applyQuaternion(qy);
          F = knee.clone().addScaledVector(d2, L2);
          l.foot = F; l.plant = null; l.stance = false;
        } else {
          var hipG = new T3.Vector3(H.x, gy + 0.02, H.z).addScaledVector(right, -l.side * 0.03);
          if (!l.foot) l.foot = hipG.clone();
          if (rig.sliding) { // surf stance: one foot forward, one back, both gliding on the slope
            F = hipG.clone().addScaledVector(fwd, l.side > 0 ? 0.4 : 0.12).addScaledVector(right, -l.side * 0.08); F.y = footY(F.x, F.z, gy) + 0.02;
            l.plant = F.clone(); l.stance = true; l.foot = F;
          } else if (gait.freq > 0) {
            var u = frac(rig.cyc + l.off), D = gait.duty;
            var T = 1 / gait.freq;
            if (u < D) { // stance: foot stays where it landed (moves only with a moving floor)
              if (!l.stance) { l.plant = l.foot.clone(); l.plant.y = footY(l.plant.x, l.plant.z, gy) + 0.02; l.stance = true; }
              l.plant.x += gait.gvx * dt; l.plant.z += gait.gvz * dt; l.plant.y = footY(l.plant.x, l.plant.z, gy) + 0.02;
              F = l.plant.clone();
            } else { // swing toward where the hip will be at mid next stance
              var sw = (u - D) / (1 - D);
              if (l.stance || !l.lift) { l.lift = l.foot.clone(); l.stance = false; }
              var ahead = (1 - sw) * (1 - D) * T + D * T * 0.5;
              var tgt = hipG.clone(); tgt.x += gait.vx * ahead; tgt.z += gait.vz * ahead;
              var e = sw * sw * (3 - 2 * sw);
              F = l.lift.clone().lerp(tgt, e);
              F.y = footY(F.x, F.z, gy) + 0.02 + Math.sin(Math.PI * sw) * (0.1 + 0.28 * gait.sprint);
            }
          } else {
            // standing: keep feet planted, re-step only if the body drifted away
            if (!l.plant || l.plant.distanceTo(hipG) > 0.28) l.plant = hipG.clone();
            l.plant.y = footY(l.plant.x, l.plant.z, gy) + 0.02;
            F = l.plant.clone(); l.stance = true;
          }
          if (!rig.sliding) l.foot = F;
        }
        // 2-bone IK, knee bends forward
        var d = F.clone().sub(H), dist = d.length();
        dist = Math.max(0.15, Math.min(L1 + L2 - 0.002, dist)); d.normalize();
        var a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist))));
        var k = new T3.Vector3().crossVectors(d, fwd);
        if (k.lengthSq() < 1e-6) k.copy(right).negate();
        k.normalize();
        var thighDir = d.clone().multiplyScalar(Math.cos(a)).add(new T3.Vector3().crossVectors(k, d).multiplyScalar(Math.sin(a))).normalize();
        var kneeP = H.clone().addScaledVector(thighDir, L1);
        var shinDir = F.clone().sub(kneeP).normalize();
        setBone(l.th, H, thighDir, fwd, SHIN_C);
        setBone(l.sh, kneeP, shinDir, fwd, SHIN_C);
      });
      // ---- arms while running on the ground: procedural sprint pump (readable, in phase with the legs) ----
      var tb = bodies[P.torso];
      var stl = rig.style;
      if (stl && stl.carry && !rig.castPose && rig.punchT <= -0.08 && !(rig.windT > 0) && !rig.grab && !rig.grabbedBy && !rig.climb && !(rig.upperT > 0) && !(rig.flinchT > 0) && !rig.holdArm && !(rig.knocked > 0)) {
        // two-handed carry (scythe, hammer, greatsword, flamethrower…): both hands meet in front of the chest
        var qy2 = new T3.Quaternion().setFromAxisAngle(new T3.Vector3(0, 1, 0), rig.yaw), bob2 = Math.sin(rig.cyc * Math.PI * 2) * 0.1 * Math.min(1, gait.hs / 4);
        [[P.uArmL, P.lArmL, 1], [P.uArmR, P.lArmR, -1]].forEach(function (a) {
          var sh = tb.quaternion.vmult(new CANNON.Vec3(a[2] * 0.29, 0.22, 0)).vadd(tb.position), S = new T3.Vector3(sh.x, sh.y, sh.z);
          var up = new T3.Vector3(a[2] * -0.12, -1, 0.5 + bob2).normalize().applyQuaternion(qy2);
          var lo = new T3.Vector3(-a[2] * 0.8, 0.2 + (stl.carryH || 0), 1).normalize().applyQuaternion(qy2);
          var E = S.clone().addScaledVector(up, 0.32);
          setBone(a[0], S, up, fwd, 0.16); setBone(a[1], E, lo, fwd, 0.155);
        });
      } else if (rig.grounded && !rig.sliding && gait.hs > 1.2 && rig.punchT <= -0.08 && !(rig.windT > 0) && !rig.grab && !rig.grabbedBy && !rig.climb && !rig.blockPose && !rig.castPose && !(rig.upperT > 0) && !(rig.flinchT > 0) && !rig.holdArm) {
        var ph2 = rig.cyc * Math.PI * 2, spr = gait.sprint, amp = (0.5 + 0.7 * spr) * (stl && stl.amp || 1), lead2 = Math.sin(ph2 + 0.35) * amp;
        var elb = 1.05 + 0.55 * spr, qyaw = new T3.Quaternion().setFromAxisAngle(new T3.Vector3(0, 1, 0), rig.yaw), ax = new T3.Vector3(1, 0, 0);
        [[P.uArmL, P.lArmL, 1, -lead2], [P.uArmR, P.lArmR, -1, lead2]].forEach(function (a) {
          var sh = tb.quaternion.vmult(new CANNON.Vec3(a[2] * 0.29, 0.22, 0)).vadd(tb.position), S = new T3.Vector3(sh.x, sh.y, sh.z);
          var up = new T3.Vector3(0, -1, 0).applyAxisAngle(ax, a[3]).applyAxisAngle(new T3.Vector3(0, 0, 1), a[2] * 0.12).applyQuaternion(qyaw).normalize();
          // forearm folds forward; a bit more on the forward swing so the hand comes up to chest height
          var fold = elb + Math.max(0, -a[3]) * 0.15;
          var lo = new T3.Vector3(0, -1, 0).applyAxisAngle(ax, a[3] - fold).applyAxisAngle(new T3.Vector3(0, 0, 1), -a[2] * 0.1).applyQuaternion(qyaw).normalize();
          var E = S.clone().addScaledVector(up, 0.32);
          setBone(a[0], S, up, fwd, 0.16);
          setBone(a[1], E, lo, fwd, 0.155);
        });
      }
    }
    world.addEventListener('postStep', legsPostStep);

    rig.sync = function (t, cam) {
      for (var i = 0; i < bodies.length; i++) {
        vis.meshes[i].position.copy(bodies[i].position);
        vis.meshes[i].quaternion.copy(bodies[i].quaternion);
      }
      if (rig.rollT > 0) { // forward roll: spin the whole body once around the pelvis (physics keeps the run going)
        var u = 1 - rig.rollT / rig.ROLL_T, ang = (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2) * Math.PI * 2;
        var fr = rig.forward(), ax = new THREE.Vector3(fr.z, 0, -fr.x), rq = new THREE.Quaternion().setFromAxisAngle(ax, ang);
        var pv = bodies[P.pelvis].position, piv = new THREE.Vector3(pv.x, pv.y + 0.15, pv.z), tmp = new THREE.Vector3();
        for (var j = 0; j < vis.meshes.length; j++) { var mm = vis.meshes[j]; tmp.copy(mm.position).sub(piv).multiplyScalar(0.8).applyQuaternion(rq).add(piv); mm.position.copy(tmp); mm.quaternion.premultiply(rq); }
      }

      // parkour slide: lying back, feet first, trailing elbow on the ground (visual tilt of the whole body around the hips)
      var slw = rig.sliding && !(rig.knocked > 0) ? rig.sliding : 0; rig._slV = (rig._slV || 0) + (slw - (rig._slV || 0)) * 0.25;
      if (rig._slV > 0.02) { var fs = rig.forward(), pvs = bodies[P.pelvis].position; _sv1.set(fs.z, 0, -fs.x); _sq1.setFromAxisAngle(_sv1, -1.2 * rig._slV); _sv2.set(pvs.x, pvs.y, pvs.z);
        for (var js2 = 0; js2 < vis.meshes.length; js2++) { var ms = vis.meshes[js2]; ms.position.sub(_sv2).applyQuaternion(_sq1).add(_sv2); ms.position.y -= 0.5 * rig._slV; ms.quaternion.premultiply(_sq1); } }
      vis.shield.visible = false;
      vis.setHp(rig.hpFrac);
      vis.syncDecor(t || 0, cam);
    };
    rig.setVisible = function (v) { vis.meshes.forEach(function (m) { m.visible = v; }); if (vis.tag) vis.tag.visible = v; };
    var gearNow = [];
    function setGear(items) { (gearNow || []).forEach(function (g) { if (g.parent) g.parent.remove(g); }); gearNow = []; (items || []).forEach(function (it) { var m = vis.meshes[P[it.part]]; if (m) { m.add(it.obj); gearNow.push(it.obj); } }); }
    rig.setGear = setGear;
    var INVIS = new THREE.MeshBasicMaterial({ visible: false });
    function setCostume(on, sc) { // hide the custom look (body + accessories) so a full character model can be worn
      vis.meshes.forEach(function (m) {
        if (on) { if (!m.userData.mat0) m.userData.mat0 = m.material; m.material = INVIS; m.children.forEach(function (c) { if (gearNow.indexOf(c) < 0 && c.userData.v0 == null) { c.userData.v0 = c.visible; c.visible = false; } }); }
        else if (m.userData.mat0) { m.material = m.userData.mat0; m.userData.mat0 = null; m.children.forEach(function (c) { if (c.userData.v0 != null) { c.visible = c.userData.v0; c.userData.v0 = null; } }); }
        var k = on && sc ? sc : 1; m.scale.set(k, k, k);
      });
    }
    rig.setCostume = setCostume;

    rig.getState = function () {
      var out = new Array(bodies.length * 7);
      for (var i = 0; i < bodies.length; i++) {
        var b = bodies[i], o = i * 7;
        out[o] = b.position.x; out[o + 1] = b.position.y; out[o + 2] = b.position.z;
        out[o + 3] = b.quaternion.x; out[o + 4] = b.quaternion.y; out[o + 5] = b.quaternion.z; out[o + 6] = b.quaternion.w;
      }
      return out;
    };
    rig.isOwnBody = function (b) { return bodies.indexOf(b) >= 0; };
    rig.look = vis.look; rig.setBulk = vis.setBulk;
    rig.dispose = function () {
      world.removeEventListener('postStep', legsPostStep);
      constraints.forEach(function (c) { world.removeConstraint(c); });
      bodies.forEach(function (b) { world.removeBody(b); });
      vis.dispose();
    };

    rig.respawn(opts.spawn || { x: 0, y: 0, z: 0 }, opts.yaw || 0);
    rig.sync(0);
    return rig;
  }

  // ---------- REMOTE PUPPET ----------
  function createRemote(ctx, opts) {
    var THREE = ctx.THREE, CANNON = ctx.CANNON, world = ctx.world, scene = ctx.scene;
    opts = opts || {};
    var vis = buildMeshes(THREE, scene, opts.color || 0x3399ff, opts.name || '', opts.seedKey || opts.name, opts.look);
    var N = PARTS.length;
    var proxies = PARTS.map(function (p) {
      var b = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, material: ctx.materials && ctx.materials.player });
      b.addShape(new CANNON.Box(new CANNON.Vec3(p[1][0], p[1][1], p[1][2])));
      b.collisionFilterGroup = 4; b.collisionFilterMask = 2;
      b.position.set(0, -1000, 0);
      world.addBody(b);
      return b;
    });
    var snaps = [];
    var r = { id: opts.id, meshes: vis.meshes, proxies: proxies, shield: false, mood: 'normal', hpFrac: null };
    var hasPose = false;
    r.pushState = function (t, arr) {
      if (!arr || arr.length < N * 7) return;
      if (snaps.length && t <= snaps[snaps.length - 1].t) return;
      snaps.push({ t: t, p: arr });
      if (snaps.length > 30) snaps.shift();
    };
    var qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
    var prevPos = []; for (var i = 0; i < N; i++) prevPos.push(new THREE.Vector3());
    r.update = function (renderT, dt, tSec, cam) {
      if (!snaps.length) return;
      var a = snaps[0], b = snaps[0];
      if (renderT >= snaps[snaps.length - 1].t) { a = b = snaps[snaps.length - 1]; }
      else {
        for (var k = 0; k < snaps.length - 1; k++) {
          if (snaps[k].t <= renderT && snaps[k + 1].t >= renderT) { a = snaps[k]; b = snaps[k + 1]; break; }
        }
      }
      while (snaps.length > 2 && snaps[1].t < renderT - 50) snaps.shift();
      var f = b.t > a.t ? (renderT - a.t) / (b.t - a.t) : 0;
      if (a === b && snaps.length >= 2) {
        var s0 = snaps[snaps.length - 2], s1 = snaps[snaps.length - 1];
        var ex = Math.min(renderT - s1.t, 120);
        if (ex > 0 && s1.t > s0.t) { a = s0; b = s1; f = 1 + ex / (s1.t - s0.t); }
      }
      for (var i = 0; i < N; i++) {
        var o = i * 7, A = a.p, B = b.p, m = vis.meshes[i];
        m.position.set(A[o] + (B[o] - A[o]) * f, A[o + 1] + (B[o + 1] - A[o + 1]) * f, A[o + 2] + (B[o + 2] - A[o + 2]) * f);
        qa.set(A[o + 3], A[o + 4], A[o + 5], A[o + 6]); qb.set(B[o + 3], B[o + 4], B[o + 5], B[o + 6]);
        qa.slerp(qb, Math.min(f, 1)); qa.normalize();
        m.quaternion.copy(qa);
        var pb = proxies[i];
        if (hasPose && dt > 0) {
          var vx = (m.position.x - prevPos[i].x) / dt, vy = (m.position.y - prevPos[i].y) / dt, vz = (m.position.z - prevPos[i].z) / dt;
          var lim = 25;
          if (Math.abs(vx) > lim || Math.abs(vy) > lim || Math.abs(vz) > lim) { vx = vy = vz = 0; }
          pb.velocity.set(vx, vy, vz);
        }
        pb.position.set(m.position.x, m.position.y, m.position.z);
        pb.quaternion.set(qa.x, qa.y, qa.z, qa.w);
        prevPos[i].copy(m.position);
      }
      hasPose = true;
      vis.shield.visible = false;
      vis.setMood(r.mood);
      vis.setHp(r.hpFrac);
      vis.syncDecor(tSec || 0, cam);
    };
    function tip(i) { var m = vis.meshes[i]; return new THREE.Vector3(0, -0.24, 0).applyQuaternion(m.quaternion).add(m.position); }
    r.position = function () { return vis.meshes[P.pelvis].position; };
    r.chestPosition = function () { return vis.meshes[P.torso].position; };
    r.headPosition = function () { return vis.meshes[P.head].position; };
    r.partPosition = function (i) { return vis.meshes[i].position; };
    r.handsPosition = function () { var a = tip(P.lArmL), b = tip(P.lArmR); return a.add(b).multiplyScalar(0.5); };
    r.fists = function () { return [tip(P.lArmL), tip(P.lArmR)]; };
    r.hasPose = function () { return hasPose; };
    r.setVisible = function (v) { vis.meshes.forEach(function (m) { m.visible = v; }); if (vis.tag) vis.tag.visible = v; };
    var gearNow = [];
    function setGear(items) { (gearNow || []).forEach(function (g) { if (g.parent) g.parent.remove(g); }); gearNow = []; (items || []).forEach(function (it) { var m = vis.meshes[P[it.part]]; if (m) { m.add(it.obj); gearNow.push(it.obj); } }); }
    r.setGear = setGear;
    var INVIS = new THREE.MeshBasicMaterial({ visible: false });
    function setCostume(on, sc) { // hide the custom look (body + accessories) so a full character model can be worn
      vis.meshes.forEach(function (m) {
        if (on) { if (!m.userData.mat0) m.userData.mat0 = m.material; m.material = INVIS; m.children.forEach(function (c) { if (gearNow.indexOf(c) < 0 && c.userData.v0 == null) { c.userData.v0 = c.visible; c.visible = false; } }); }
        else if (m.userData.mat0) { m.material = m.userData.mat0; m.userData.mat0 = null; m.children.forEach(function (c) { if (c.userData.v0 != null) { c.visible = c.userData.v0; c.userData.v0 = null; } }); }
        var k = on && sc ? sc : 1; m.scale.set(k, k, k);
      });
    }
    r.setCostume = setCostume;
    r.look = vis.look; r.setBulk = vis.setBulk;
    r.dispose = function () { proxies.forEach(function (b) { world.removeBody(b); }); vis.dispose(); };
    return r;
  }

  window.Rig = { buildVis: function (THREE, scene, color, key, look) { return buildMeshes(THREE, scene, color, null, key, look); }, LOOK: LOOK, defaultLook: defaultLook, feminize: feminize, normLook: normLook, SWING_T: SWING_T, createLocal: createLocal, createRemote: createRemote, PARTS: PARTS, P: P, HOVER_H: HOVER_H, shade: shade };
})();
