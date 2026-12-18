// Making-of: a short timelapse of the game's development, from real screenshots taken while building it
(function () {
  var DATES = ["16/12 10h40", "16/12 11h30", "16/12 11h33", "16/12 11h34", "16/12 11h34", "16/12 18h53", "16/12 18h54", "16/12 18h56", "16/12 19h38", "16/12 19h39", "17/12 11h55", "17/12 12h09", "17/12 14h13", "17/12 14h44", "17/12 14h46", "17/12 14h50", "18/12 12h25", "18/12 12h37", "18/12 12h56", "18/12 13h58", "18/12 13h58", "18/12 14h01", "18/12 14h23", "18/12 14h24", "18/12 14h24", "18/12 14h34", "18/12 14h46", "18/12 15h30", "18/12 16h11", "18/12 16h12", "18/12 16h13", "18/12 16h46"];
  function open() {
    var o = document.createElement('div'); o.id = 'tlapse';
    o.innerHTML = '<div class="tl-box"><div class="tl-h">🎞 MAKING-OF <small>du premier prototype à aujourd\'hui</small></div><img id="tlImg"><div class="tl-cap" id="tlCap"></div><div class="tl-bar"><i id="tlBar"></i></div><button class="btn" id="tlX">Fermer</button></div>';
    document.body.appendChild(o);
    var imgs = DATES.map(function (_, i) { var im = new Image(); im.src = 'timelapse/' + (i < 10 ? '0' : '') + i + '.jpg'; return im; });
    var i = 0, loops = 0, el = document.getElementById('tlImg');
    function show() { el.src = imgs[i].src; document.getElementById('tlCap').textContent = 'Jour ' + (DATES[i].slice(0, 2) - DATES[0].slice(0, 2) + 1) + ' · ' + DATES[i] + ' · image ' + (i + 1) + '/' + DATES.length; document.getElementById('tlBar').style.width = ((i + 1) / DATES.length * 100) + '%'; }
    show();
    var iv = setInterval(function () { i++; if (i >= DATES.length) { i = 0; if (++loops >= 3) { close(); return; } } show(); }, 450);
    function close() { clearInterval(iv); o.remove(); }
    document.getElementById('tlX').onclick = close; o.onclick = function (e) { if (e.target === o) close(); };
    if (window.Audio2 && Audio2.sfx) try { Audio2.sfx('scratch'); } catch (e) { }
  }
  document.addEventListener('DOMContentLoaded', function () { var b = document.getElementById('bTimelapse'); if (b) b.onclick = open; });
  window.openTimelapse = open;
})();
