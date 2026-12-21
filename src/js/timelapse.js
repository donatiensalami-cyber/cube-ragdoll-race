// "Le film du développement": an animated montage (images, titles, the player's key requests, honest notes from the dev)
(function () {
  var SL = [
    { i: '00', tag: 'GÉNÉRIQUE', t: 'FUCKING COOL GAME', q: 'L\'histoire d\'un jeu de course de ragdolls, construit à deux en quelques jours.', a: 'Ce film retrace tes demandes les plus importantes, et ce que j\'en ai vraiment pensé. Sans filtre.' },
    { i: '01', tag: 'JOUR 1', t: 'Un cube qui court', q: 'Le départ : des ragdolls qui font la course, en multijoueur dans le navigateur.', a: 'Bonne intuition : la physique ragdoll fait déjà 80 % du fun. Tomber, se relever, se faire bousculer, c\'est le cœur du jeu.' },
    { i: '05', tag: 'JOUR 1', t: 'Jusqu\'à 4 joueurs en ligne', q: 'Jouer entre potes, en pair-à-pair, sans serveur.', a: 'Honnêtement, c\'est la partie la plus fragile du projet. Le réseau a été beaucoup moins testé à 4 que le solo. C\'est le prochain vrai chantier.' },
    { i: '03', tag: 'JOUR 1-2', t: 'Le ring et DUO CHOC', q: 'Un mode combat... puis : « garde-le pour un autre jeu ».', a: 'Très bonne décision. Le combat tirait le jeu dans une autre direction. Le sortir a rendu la course plus claire.' },
    { i: '10', tag: 'JOUR 2', t: 'Énigmes, QTE et pièges', q: 'Des panneaux à déchiffrer, des réflexes, des pièges qui ralentissent.', a: 'Ça ajoute de la variété, mais certaines énigmes cassent le rythme de la course. À doser plutôt qu\'à multiplier.' },
    { i: '23', tag: 'JOUR 2', t: 'Le mode rythme', q: 'Des maps qui bougent au tempo de la musique.', a: 'Le mode le plus original du jeu à mes yeux. Tu as eu raison de faire baisser le bass boost : c\'était trop.' },
    { i: '27', tag: 'JOUR 2', t: 'Ton perso', q: 'Coiffures, tenues, accessoires, pour que chacun se reconnaisse.', a: 'Petit effort, gros effet : on s\'attache tout de suite à un ragdoll qu\'on a habillé soi-même.' },
    { i: '28', tag: 'JOUR 3', t: 'Un nom, une identité', q: '« Appelle le jeu FUCKING COOL GAME » et « retire les émojis partout ».', a: 'Le jeu a gagné une personnalité nette. Sans les émojis, l\'interface fait plus pro et plus assumée.' },
    { i: '13', tag: 'JOUR 3', t: 'Le moment de vérité', q: '« J\'ai l\'impression que tu as vraiment du mal à faire des parcours. »', a: 'Tu avais raison, et c\'était la critique la plus utile du projet. Les parcours générés manquaient de vrais moments. Faire les maps à la main était la bonne décision.' },
    { i: 'v05', tag: 'JOUR 4', t: 'L\'Île Tropicale', q: 'Une grande map pensée à la main : dunes, crabes, geysers, tsunami.', a: 'Le premier niveau qui a vraiment une progression et des temps forts. C\'est la direction à suivre pour les autres maps.' },
    { i: 'v04', tag: 'JOUR 4', t: 'Des touches plus simples', q: '« Qu\'aurait fait un dev ? »', a: 'Ta question a mené à la meilleure solution : pas de nouvelles touches, les pouvoirs passent par les gestes existants (clic, espace, clic droit).' },
    { i: 'v03', tag: 'JOUR 4', t: 'Les pouvoirs de Dieu', q: 'Des pouvoirs énormes, avec une animation où on voit le perso les lancer.', a: 'Spectaculaire. Le risque, c\'était de frustrer ceux qui les subissent. Le compromis (immunité puis revanche) garde le côté « ça nique bien les autres » sans tuer la partie.' },
    { i: 'v07', tag: 'JOUR 5', t: 'Du bac à sable à la ville', q: 'Des PNJ qui construisent, votent des lois, font la fête, prennent le bus.', a: 'Honnêtement : c\'est devenu un deuxième jeu dans le jeu. C\'est fascinant à regarder, mais chaque heure passée ici n\'est pas passée sur la course.' },
    { i: 'v00', tag: 'JOUR 5', t: 'Survivre aux vagues', q: 'Loups, gobelins, cyclopes, démons, êtres cosmiques, en vrais ragdolls.', a: 'Passer les monstres en rigs physiques a tout changé : ils trébuchent, se font éjecter, et les combats deviennent drôles.' },
    { i: 'v08', tag: 'JOUR 5', t: 'Une vraie société', q: 'Grades, loyauté, couples, pactes d\'amitié, enfants à pouvoirs, styles d\'architecture.', a: 'C\'est la simulation la plus riche du projet. Mon conseil : la rendre plus visible à l\'écran, sinon une bonne partie passe inaperçue.' },
    { i: '18', tag: 'JOUR 5', t: 'L\'histoire du bassin', q: 'Plusieurs allers-retours sur le bassin qui bugue... puis : « reviens au ragdoll, c\'est mieux flasque ».', a: 'Mon mea culpa : j\'ai corrigé avant de bien comprendre ce que tu voyais. Ta conclusion est la bonne : le côté flasque fait partie du charme.' },
    { i: 'v10', tag: 'JOUR 5', t: 'L\'autodestruction', q: 'Quand le premier franchit la ligne, la map s\'effondre depuis le départ.', a: 'Ma préférée parmi tes idées de game design : simple, lisible, et elle met la pression aux derniers.' },
    { i: '31', tag: 'LA SUITE', t: 'Ce que j\'en retiens', q: 'Tu itères vite, et tu sais ce que tu veux ressentir en jouant.', a: 'Pour la suite : finir les 5 maps faites main, tester vraiment à 4 en ligne, et garder la course au centre de tout.' }
  ];
  var DUR = 7500;
  function css() { if (document.getElementById('filmCss')) return; var s = document.createElement('style'); s.id = 'filmCss';
    s.textContent = '#film{position:fixed;inset:0;z-index:9999;background:#07080b;color:#fff;font-family:Inter,Arial,sans-serif;overflow:hidden}' +
      '#film .fimg{position:absolute;inset:-6%;background-size:cover;background-position:center;filter:saturate(1.15) brightness(.62);transition:opacity .9s}' +
      '#film .fimg.on{animation:fkb 8.5s linear forwards}@keyframes fkb{from{transform:scale(1.02) translate(0,0)}to{transform:scale(1.16) translate(-2%,-1.5%)}}' +
      '#film .fshade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(7,8,11,.92) 0%,rgba(7,8,11,.55) 48%,rgba(7,8,11,.1) 100%)}' +
      '#film .ftxt{position:absolute;left:6%;top:50%;transform:translateY(-50%);width:min(560px,80%)}' +
      '#film .ftag{display:inline-block;font:800 13px Inter,Arial;letter-spacing:3px;color:#ffd23f;border:2px solid #ffd23f;padding:4px 10px;margin-bottom:14px}' +
      '#film h1{font:900 54px Anton,Impact,sans-serif;letter-spacing:1px;margin:0 0 18px;line-height:1.02;text-transform:uppercase}' +
      '#film .fq{font-size:18px;line-height:1.45;border-left:4px solid #ff2bd6;padding:4px 0 4px 14px;margin-bottom:16px}' +
      '#film .fq b,#film .fa b{display:block;font-size:11px;letter-spacing:2px;color:#ff2bd6;margin-bottom:4px}' +
      '#film .fa{font-size:17px;line-height:1.5;border-left:4px solid #3fe0ff;padding:4px 0 4px 14px;color:#dfe8ee}#film .fa b{color:#3fe0ff}' +
      '#film .fin{animation:fin .7s ease-out both}#film .fin2{animation:fin .7s .35s ease-out both}#film .fin3{animation:fin .7s .7s ease-out both}@keyframes fin{from{opacity:0;transform:translateX(-30px)}to{opacity:1;transform:none}}' +
      '#film .fbar{position:absolute;left:6%;right:6%;bottom:30px;display:flex;gap:5px}#film .fbar i{flex:1;height:4px;background:rgba(255,255,255,.18);position:relative;overflow:hidden}#film .fbar i u{position:absolute;inset:0;background:#ffd23f;transform-origin:left;transform:scaleX(0)}' +
      '#film .fctl{position:absolute;right:24px;top:20px;display:flex;gap:8px}#film .fctl button{background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.25);font:700 13px Inter,Arial;padding:8px 14px;cursor:pointer}' +
      '#film .fnum{position:absolute;left:6%;top:24px;font:800 13px Inter,Arial;letter-spacing:3px;opacity:.6}'; document.head.appendChild(s); }
  function src(i) { return 'timelapse/' + i + '.jpg'; }
  function open() {
    css(); var o = document.createElement('div'); o.id = 'film';
    o.innerHTML = '<div class="fimg" id="fA"></div><div class="fimg" id="fB" style="opacity:0"></div><div class="fshade"></div><div class="fnum" id="fNum"></div><div class="ftxt" id="fTxt"></div>' +
      '<div class="fbar" id="fBar">' + SL.map(function () { return '<i><u></u></i>'; }).join('') + '</div><div class="fctl"><button id="fPrev">Précédent</button><button id="fPause">Pause</button><button id="fNext">Suivant</button><button id="fX">Fermer</button></div>';
    document.body.appendChild(o); SL.forEach(function (s) { var im = new Image(); im.src = src(s.i); });
    var k = -1, flip = false, paused = false, t0 = 0, raf = 0, el = function (id) { return document.getElementById(id); };
    function show(n) { k = (n + SL.length) % SL.length; var s = SL[k], A = el(flip ? 'fB' : 'fA'), B = el(flip ? 'fA' : 'fB'); flip = !flip;
      A.style.backgroundImage = 'url(' + src(s.i) + ')'; A.classList.remove('on'); void A.offsetWidth; A.classList.add('on'); A.style.opacity = 1; B.style.opacity = 0;
      el('fTxt').innerHTML = '<div class="ftag fin">' + s.tag + '</div><h1 class="fin">' + s.t + '</h1><div class="fq fin2"><b>' + (k === 0 ? 'LE PROJET' : 'TA DEMANDE') + '</b>' + s.q + '</div><div class="fa fin3"><b>' + (k === 0 ? 'CE FILM' : 'MON AVIS HONNÊTE') + '</b>' + s.a + '</div>';
      el('fNum').textContent = (k + 1) + ' / ' + SL.length; t0 = performance.now();
      [].forEach.call(el('fBar').children, function (b, j) { b.firstChild.style.transform = 'scaleX(' + (j < k ? 1 : 0) + ')'; });
      if (window.Audio2 && Audio2.sfx) try { Audio2.sfx('whoosh'); } catch (e) { } }
    function tick(now) { if (!document.getElementById('film')) return; if (!paused) { var u = (now - t0) / DUR; var bar = el('fBar').children[k]; if (bar) bar.firstChild.style.transform = 'scaleX(' + Math.min(1, u) + ')'; if (u >= 1) { if (k === SL.length - 1) { close(); return; } show(k + 1); } } else t0 += now - (tick.last || now); tick.last = now; raf = requestAnimationFrame(tick); }
    function close() { cancelAnimationFrame(raf); document.removeEventListener('keydown', key); o.remove(); }
    function key(e) { if (e.code === 'Escape') close(); else if (e.code === 'ArrowRight') show(k + 1); else if (e.code === 'ArrowLeft') show(k - 1); else if (e.code === 'Space') { paused = !paused; el('fPause').textContent = paused ? 'Lecture' : 'Pause'; } e.stopPropagation(); }
    el('fX').onclick = close; el('fNext').onclick = function () { show(k + 1); }; el('fPrev').onclick = function () { show(k - 1); }; el('fPause').onclick = function () { paused = !paused; this.textContent = paused ? 'Lecture' : 'Pause'; };
    document.addEventListener('keydown', key); show(0); raf = requestAnimationFrame(tick);
  }
  document.addEventListener('DOMContentLoaded', function () { var b = document.getElementById('bTimelapse'); if (b) { b.onclick = open; b.textContent = 'Le film du dev'; } });
  window.openTimelapse = open;
})();
