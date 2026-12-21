// Cube Ragdoll Race — levels + arena (agent: MAPS)
// Defines window.Levels = [levelDef, ...] and window.Arenas = { ring: {...} }.
// Classic script, globals only. Every moving obstacle is a pure function of the
// shared race clock t (position AND velocity set consistently each update).
// Art direction: grounded urban / natural places (park, construction site, docks,
// rooftops, train yard), procedural canvas textures and painted panoramic backgrounds.
(function () {
  'use strict';

  var TAU = Math.PI * 2;
  function pmod(a, b) { return ((a % b) + b) % b; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function cr(c) { return (c >> 16) & 255; }
  function cg(c) { return (c >> 8) & 255; }
  function cb(c) { return c & 255; }
  function mixHex(a, b, t) {
    return (Math.round(cr(a) + (cr(b) - cr(a)) * t) << 16) | (Math.round(cg(a) + (cg(b) - cg(a)) * t) << 8) | Math.round(cb(a) + (cb(b) - cb(a)) * t);
  }
  function css(c, a) { return a == null ? '#' + ('000000' + c.toString(16)).slice(-6) : 'rgba(' + cr(c) + ',' + cg(c) + ',' + cb(c) + ',' + a + ')'; }

  // Smoothstep keyframed cycle: keys = [[u, value], ...], u ascending in [0,1].
  // Returns [value, dvalue/dt].
  function keyed(keys, period, t) {
    var u = pmod(t, period) / period;
    for (var i = 0; i < keys.length - 1; i++) {
      var a = keys[i], b = keys[i + 1];
      if (u <= b[0]) {
        var d = b[0] - a[0];
        if (d <= 1e-6) return [b[1], 0];
        var s = (u - a[0]) / d;
        var sm = s * s * (3 - 2 * s), dsm = 6 * s * (1 - s);
        return [a[1] + (b[1] - a[1]) * sm, (b[1] - a[1]) * dsm / (d * period)];
      }
    }
    return [keys[keys.length - 1][1], 0];
  }

  // ==================================================================
  // Procedural textures (canvas). scale = metres per texture repeat.
  // Most are near-neutral so vertex colours can tint them.
  // ==================================================================
  function speckle(g, S, r, n, dark, light, size) {
    for (var i = 0; i < n; i++) {
      var s = (size || 2) * (0.5 + r());
      g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,' + (dark * r()) + ')' : 'rgba(255,255,255,' + (light * r()) + ')';
      g.fillRect(r() * S, r() * S, s, s);
    }
  }
  function blotches(g, S, r, n, color, alpha, rmin, rmax) {
    for (var i = 0; i < n; i++) {
      var x = r() * S, y = r() * S, rad = rmin + r() * (rmax - rmin);
      for (var dx = -S; dx <= S; dx += S) for (var dy = -S; dy <= S; dy += S) {
        if (x + dx + rad < 0 || x + dx - rad > S || y + dy + rad < 0 || y + dy - rad > S) continue;
        var gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad);
        gr.addColorStop(0, css(color, alpha * r())); gr.addColorStop(1, css(color, 0));
        g.fillStyle = gr; g.fillRect(x + dx - rad, y + dy - rad, rad * 2, rad * 2);
      }
    }
  }
  var TEX = {
    sand: { size: 128, scale: 3, draw: function (g, S, r) { g.fillStyle = '#f6e2b0'; g.fillRect(0, 0, S, S); for (var i = 0; i < 900; i++) { var c = r(); g.fillStyle = c < 0.5 ? 'rgba(200,160,100,0.35)' : 'rgba(255,250,235,0.5)'; g.fillRect(r() * S, r() * S, 1 + (r() * 2 | 0), 1 + (r() * 2 | 0)); } g.strokeStyle = 'rgba(210,175,120,0.35)'; g.lineWidth = 2; for (var j = 0; j < 5; j++) { g.beginPath(); var y = r() * S; g.moveTo(0, y); g.bezierCurveTo(S * 0.3, y - 6, S * 0.6, y + 6, S, y); g.stroke(); } } },
    mcGrass: { size: 64, scale: 0, face: true, draw: function (g, S, r) { var P = 8; for (var y = 0; y < S; y += P) for (var x = 0; x < S; x += P) { var top = y < 16 || (y < 24 && r() < 0.5); var v = r(); g.fillStyle = top ? ['#5dbb3a', '#4fa830', '#6ccf48'][v * 3 | 0] : ['#8a5a32', '#7a4c28', '#9a6a3e'][v * 3 | 0]; g.fillRect(x, y, P, P); } } },
    mcSand: { size: 64, scale: 0, face: true, draw: function (g, S, r) { var P = 8; for (var y = 0; y < S; y += P) for (var x = 0; x < S; x += P) { g.fillStyle = ['#f2dca0', '#e8d08e', '#fae8b4'][r() * 3 | 0]; g.fillRect(x, y, P, P); } } },
    mcSlime: { size: 64, scale: 0, face: true, draw: function (g, S, r) { var P = 8; for (var y = 0; y < S; y += P) for (var x = 0; x < S; x += P) { var edge = x < P || y < P || x >= S - P || y >= S - P; g.fillStyle = edge ? ['#5ad84a', '#4ac83a'][r() * 2 | 0] : ['#8af07a', '#9aff8a', '#7ae06a'][r() * 3 | 0]; g.fillRect(x, y, P, P); } g.fillStyle = '#3a9a2a'; g.fillRect(16, 16, 8, 8); g.fillRect(40, 16, 8, 8); g.fillRect(24, 40, 16, 8); } },
    mcTnt: { size: 64, scale: 0, face: true, draw: function (g, S, r) { var P = 8; for (var y = 0; y < S; y += P) for (var x = 0; x < S; x += P) { g.fillStyle = ['#d8322a', '#c82a22', '#e83a30'][r() * 3 | 0]; g.fillRect(x, y, P, P); } g.fillStyle = '#f2f2f2'; g.fillRect(0, 22, S, 20); g.fillStyle = '#111'; g.font = 'bold 17px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TNT', S / 2, 33); } },
    mcIce: { size: 64, scale: 0, face: true, draw: function (g, S, r) { var P = 8; for (var y = 0; y < S; y += P) for (var x = 0; x < S; x += P) { g.fillStyle = ['#a8d8ff', '#b8e4ff', '#98ccf8'][r() * 3 | 0]; g.fillRect(x, y, P, P); } g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(8, 8, 8, 24); g.fillRect(16, 8, 8, 8); } },
    mcWood: { size: 64, scale: 0, face: true, draw: function (g, S, r) { var P = 8; for (var y = 0; y < S; y += P) for (var x = 0; x < S; x += P) { g.fillStyle = (y / P) % 2 ? ['#b8844a', '#a8763e'][r() * 2 | 0] : ['#c8945a', '#d0a066'][r() * 2 | 0]; g.fillRect(x, y, P, P); } g.fillStyle = '#6a4424'; for (var k = 0; k < S; k += 16) g.fillRect(0, k + 15, S, 1); } },
    // party textures (classic mode): white bases tinted per piece
    fgTile: { size: 128, scale: 2.5, draw: function (g, S) { g.fillStyle = '#e4e8f0'; g.fillRect(0, 0, S, S); g.fillStyle = '#ffffff'; var r = 14, m = 5; g.beginPath(); g.moveTo(m + r, m); g.arcTo(S - m, m, S - m, S - m, r); g.arcTo(S - m, S - m, m, S - m, r); g.arcTo(m, S - m, m, m, r); g.arcTo(m, m, S - m, m, r); g.fill(); g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(m + 10, m + 8, S * 0.35, 6); } },
    fgPad: { size: 128, scale: 1.6, draw: function (g, S) { var gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#f0f0f0'); gr.addColorStop(1, '#cfcfd6'); g.fillStyle = gr; g.fillRect(0, 0, S, S); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, S - 4, S, 4); g.fillRect(S - 3, 0, 3, S); } },
    fgDots: { size: 128, scale: 2, draw: function (g, S) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S); g.fillStyle = '#e2e2ea'; for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { g.beginPath(); g.arc(16 + i * 32 + (j % 2) * 16, 16 + j * 32, 7, 0, 6.283); g.fill(); } } },
    candy: { size: 128, scale: 1.2, draw: function (g, S) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S); g.fillStyle = '#ff4f9a'; for (var i = -2; i < 4; i++) { g.beginPath(); g.moveTo(i * S / 2, 0); g.lineTo(i * S / 2 + S / 4, 0); g.lineTo(i * S / 2 + S / 4 + S, S); g.lineTo(i * S / 2 + S, S); g.fill(); } } },
    qblock: { size: 128, scale: 0, face: true, draw: function (g, S) { g.fillStyle = '#ffc21a'; g.fillRect(0, 0, S, S); g.strokeStyle = '#c87a00'; g.lineWidth = 10; g.strokeRect(5, 5, S - 10, S - 10); g.fillStyle = '#ffffff'; g.font = 'bold 84px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', S / 2, S / 2 + 4); g.fillStyle = '#c87a00'; [[16, 16], [S - 16, 16], [16, S - 16], [S - 16, S - 16]].forEach(function (q) { g.beginPath(); g.arc(q[0], q[1], 5, 0, 6.283); g.fill(); }); } },
    // dream textures (rhythm mode)
    checkRed: { size: 256, scale: 2, draw: function (g, S) { checker(g, S, '#f4eee6', '#c8202a', 4); } },
    checkBW: { size: 256, scale: 2, draw: function (g, S) { checker(g, S, '#f2efe8', '#1a1a1e', 4); } },
    checkPink: { size: 256, scale: 2, draw: function (g, S) { checker(g, S, '#fde4f0', '#ff5aa8', 4); } },
    marble: { size: 512, scale: 3, draw: function (g, S, r) {
      checker(g, S, '#d8c8c0', '#8a6a6a', 4);
      for (var i = 0; i < 60; i++) { g.strokeStyle = 'rgba(255,255,255,' + (0.08 + r() * 0.15) + ')'; g.lineWidth = 1 + r() * 2; g.beginPath(); var x = r() * S, y = r() * S; g.moveTo(x, y); for (var k = 0; k < 6; k++) { x += (r() - 0.5) * 80; y += (r() - 0.3) * 60; g.lineTo(x, y); } g.stroke(); } } },
    porcelain: { size: 512, scale: 3, draw: function (g, S, r) {
      g.fillStyle = '#f6f4ef'; g.fillRect(0, 0, S, S);
      for (var i = 0; i < 9; i++) { var x = r() * S, y = r() * S, R0 = 30 + r() * 50; g.fillStyle = 'rgba(40,70,160,0.85)';
        for (var k = 0; k < 10; k++) { var a = k / 10 * 6.283; g.beginPath(); g.ellipse(x + Math.cos(a) * R0 * 0.55, y + Math.sin(a) * R0 * 0.55, R0 * 0.45, R0 * 0.2, a, 0, 6.283); g.fill(); }
        g.fillStyle = '#1e3a8a'; g.beginPath(); g.arc(x, y, R0 * 0.22, 0, 6.283); g.fill();
        g.strokeStyle = 'rgba(40,70,160,0.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 200, y + (r() - 0.5) * 200, x + (r() - 0.5) * 260, y + (r() - 0.5) * 260); g.stroke(); } } },
    cloudFloor: { size: 512, scale: 4, draw: function (g, S, r) {
      var gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, '#cfe6ff'); gr.addColorStop(1, '#eaf4ff'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
      for (var i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.5) + ')'; g.beginPath(); g.ellipse(r() * S, r() * S, 20 + r() * 70, 6 + r() * 16, 0, 0, 6.283); g.fill(); }
      g.fillStyle = 'rgba(90,130,200,0.35)'; for (var y = 0; y < S; y += 64) g.fillRect(0, y, S, 2); } },
    concrete: { size: 512, scale: 4, draw: function (g, S, r) {
      g.fillStyle = '#a8a7a2'; g.fillRect(0, 0, S, S);
      blotches(g, S, r, 26, 0x6e6c66, 0.22, 20, 110);
      blotches(g, S, r, 10, 0xd8d6cf, 0.18, 30, 90);
      speckle(g, S, r, 9000, 0.25, 0.2, 2);
      g.fillStyle = 'rgba(60,60,55,0.55)'; g.fillRect(0, 0, S, 3); g.fillRect(0, 0, 3, S);
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, 3, S, 2); g.fillRect(3, 0, 2, S);
      g.fillStyle = 'rgba(40,40,40,0.5)';
      [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].forEach(function (p) { g.beginPath(); g.arc(p[0] * S, p[1] * S, 5, 0, TAU); g.fill(); });
    } },
    asphalt: { size: 512, scale: 5, draw: function (g, S, r) {
      g.fillStyle = '#4a4a4c'; g.fillRect(0, 0, S, S);
      blotches(g, S, r, 18, 0x2c2c2e, 0.3, 30, 120);
      speckle(g, S, r, 22000, 0.45, 0.25, 2);
      g.strokeStyle = 'rgba(20,20,20,0.5)'; g.lineWidth = 1.5;
      for (var i = 0; i < 4; i++) { var x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); for (var k = 0; k < 8; k++) { x += (r() - 0.5) * 50; y += (r() - 0.3) * 40; g.lineTo(x, y); } g.stroke(); }
    } },
    brick: { size: 512, scale: 2.4, draw: function (g, S, r) {
      g.fillStyle = '#b4ada0'; g.fillRect(0, 0, S, S);
      var rows = 16, cols = 4, bh = S / rows, bw = S / cols;
      for (var y = 0; y < rows; y++) for (var x = -1; x < cols; x++) {
        var ox = (y % 2) * bw / 2;
        var c = mixHex(0x8e4a34, 0x6e3a2c, r()); c = mixHex(c, 0xa86a4a, r() * 0.4);
        g.fillStyle = css(c); g.fillRect(x * bw + ox + 3, y * bh + 3, bw - 6, bh - 6);
      }
      speckle(g, S, r, 9000, 0.3, 0.15, 2);
      blotches(g, S, r, 8, 0x303030, 0.15, 40, 140);
    } },
    planks: { size: 512, scale: 2.4, draw: function (g, S, r) {
      var n = 6, pw = S / n;
      for (var i = 0; i < n; i++) {
        var c = mixHex(0x9a7b58, 0x7a5c3e, r());
        g.fillStyle = css(c); g.fillRect(i * pw, 0, pw, S);
        for (var k = 0; k < 14; k++) {
          g.strokeStyle = 'rgba(50,30,15,' + (0.08 + r() * 0.14) + ')'; g.lineWidth = 1 + r() * 2;
          var x = i * pw + r() * pw; g.beginPath(); g.moveTo(x, 0);
          for (var y = 0; y <= S; y += 32) g.lineTo(x + Math.sin(y * 0.02 + k) * 3, y);
          g.stroke();
        }
        g.fillStyle = 'rgba(20,12,5,0.7)'; g.fillRect(i * pw, 0, 4, S);
        var jy = r() * S; g.fillRect(i * pw, jy, pw, 3);
        g.fillStyle = 'rgba(30,30,30,0.7)'; g.fillRect(i * pw + 10, jy + 8, 4, 4); g.fillRect(i * pw + pw - 14, jy + 8, 4, 4);
      }
      speckle(g, S, r, 5000, 0.2, 0.1, 2);
    } },
    metal: { size: 256, scale: 1.2, draw: function (g, S, r) {
      g.fillStyle = '#9fa3a6'; g.fillRect(0, 0, S, S);
      for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) {
        var px = x * 32 + (y % 2) * 16, py = y * 32;
        g.save(); g.translate(px + 8, py + 16); g.rotate(y % 2 ? 0.7 : -0.7);
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-9, -2, 18, 3);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(-9, 1, 18, 2); g.restore();
      }
      blotches(g, S, r, 8, 0x7a4a2a, 0.35, 10, 60);
      speckle(g, S, r, 3000, 0.25, 0.2, 2);
    } },
    grass: { size: 512, scale: 3, draw: function (g, S, r) {
      g.fillStyle = '#5e7a3c'; g.fillRect(0, 0, S, S);
      blotches(g, S, r, 20, 0x45602a, 0.4, 30, 120);
      blotches(g, S, r, 12, 0x8a9a4a, 0.3, 30, 100);
      for (var i = 0; i < 14000; i++) {
        var x = r() * S, y = r() * S;
        g.strokeStyle = css(mixHex(0x3e5a26, 0x9ab05a, r()), 0.6); g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y - 3 - r() * 5); g.stroke();
      }
    } },
    corrugated: { size: 256, scale: 2.4, draw: function (g, S, r) {
      for (var x = 0; x < S; x++) {
        var v = 175 + 50 * Math.sin(x / S * TAU * 10);
        g.fillStyle = 'rgb(' + (v | 0) + ',' + (v | 0) + ',' + (v | 0) + ')'; g.fillRect(x, 0, 1, S);
      }
      for (var i = 0; i < 30; i++) {
        var sx = r() * S, sy = r() * S, len = 30 + r() * 120;
        var gr = g.createLinearGradient(0, sy, 0, sy + len);
        gr.addColorStop(0, 'rgba(110,60,30,0.35)'); gr.addColorStop(1, 'rgba(110,60,30,0)');
        g.fillStyle = gr; g.fillRect(sx, sy, 2 + r() * 5, len);
      }
      blotches(g, S, r, 6, 0x303030, 0.15, 20, 70);
      speckle(g, S, r, 2000, 0.2, 0.15, 2);
    } },
    stripes: { size: 128, scale: 1.2, draw: function (g, S) {
      g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, S, S);
      g.fillStyle = '#1e1e1e';
      for (var i = -2; i < 4; i++) { g.beginPath(); g.moveTo(i * S / 2, 0); g.lineTo(i * S / 2 + S / 4, 0); g.lineTo(i * S / 2 + S / 4 + S, S); g.lineTo(i * S / 2 + S, S); g.fill(); }
    } },
    barrier: { size: 128, scale: 1.6, draw: function (g, S) {
      for (var i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#f4f4f0' : '#c8231e'; g.fillRect(i * S / 4, 0, S / 4, S); }
    } },
    crate: { size: 256, scale: 1, face: true, draw: function (g, S, r) {
      for (var i = 0; i < 5; i++) { g.fillStyle = css(mixHex(0xb08a5a, 0x8a6840, r())); g.fillRect(0, i * S / 5, S, S / 5); g.fillStyle = 'rgba(40,25,10,0.6)'; g.fillRect(0, i * S / 5, S, 2); }
      g.strokeStyle = '#6a4a2a'; g.lineWidth = 22; g.strokeRect(11, 11, S - 22, S - 22);
      g.beginPath(); g.moveTo(14, 14); g.lineTo(S - 14, S - 14); g.stroke();
      g.strokeStyle = 'rgba(20,10,0,0.6)'; g.lineWidth = 2; g.strokeRect(22, 22, S - 44, S - 44);
      speckle(g, S, r, 2500, 0.25, 0.1, 2);
      g.fillStyle = 'rgba(30,30,30,0.55)'; g.font = 'bold 26px Arial'; g.fillText('FRAGILE', S * 0.3, S * 0.42);
    } },
    truss: { size: 256, scale: 1, alpha: true, draw: function (g, S) {
      g.clearRect(0, 0, S, S);
      g.strokeStyle = '#ffffff'; g.lineCap = 'square';
      g.lineWidth = 22; g.beginPath(); g.moveTo(0, 11); g.lineTo(S, 11); g.moveTo(0, S - 11); g.lineTo(S, S - 11); g.stroke();
      g.lineWidth = 14; g.beginPath(); g.moveTo(7, 0); g.lineTo(7, S); g.moveTo(S - 7, 0); g.lineTo(S - 7, S);
      g.moveTo(10, 14); g.lineTo(S - 10, S - 14); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 22); g.lineTo(S, 22); g.stroke();
    } },
    gravel: { size: 256, scale: 1.6, draw: function (g, S, r) {
      g.fillStyle = '#8a857c'; g.fillRect(0, 0, S, S);
      for (var i = 0; i < 2600; i++) {
        var v = 90 + r() * 110 | 0; g.fillStyle = 'rgb(' + v + ',' + (v - 4) + ',' + (v - 10) + ')';
        g.beginPath(); g.ellipse(r() * S, r() * S, 1.5 + r() * 3, 1 + r() * 2.5, r() * 3, 0, TAU); g.fill();
      }
      speckle(g, S, r, 2500, 0.4, 0.1, 2);
    } },
    water: { size: 256, scale: 8, draw: function (g, S, r) {
      g.fillStyle = '#6a8a90'; g.fillRect(0, 0, S, S);
      blotches(g, S, r, 10, 0x50707a, 0.25, 30, 90);
      for (var i = 0; i < 700; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.03 + r() * 0.1) + ')'; g.fillRect(r() * S, r() * S, 4 + r() * 16, 1); }
      for (var j = 0; j < 400; j++) { g.fillStyle = 'rgba(0,20,30,' + (0.03 + r() * 0.08) + ')'; g.fillRect(r() * S, r() * S, 6 + r() * 18, 1.5); }
    } },
    facadeDay: { size: 512, scale: 12, draw: function (g, S, r) { drawFacade(g, S, r, false); } },
    facadeNight: { size: 512, scale: 12, draw: function (g, S, r) { drawFacade(g, S, r, true); } },
    graffiti: { size: 512, scale: 1, face: true, alpha: true, draw: function (g, S, r) {
      g.clearRect(0, 0, S, S);
      var words = ['KRAZ', 'ZOOM', 'BLOK', 'RUN', 'TAKO', 'ONE', 'NOVA', 'SKRT'];
      var cols = ['#e8452c', '#2c9fe8', '#f2c230', '#5fd068', '#d85ac8', '#f08a24'];
      for (var i = 0; i < 1; i++) {
        g.save(); g.translate(S * 0.5, S * 0.45); g.scale(0.5, 1); g.rotate(-0.08);
        var w = words[(r() * words.length) | 0];
        g.font = 'italic bold 190px Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        var mw = g.measureText(w).width; if (mw > S * 1.7) { var f = S * 1.7 / mw; g.scale(f, f); }
        g.lineJoin = 'round'; g.lineWidth = 18; g.strokeStyle = '#111'; g.strokeText(w, 0, 0);
        g.lineWidth = 7; g.strokeStyle = '#fff'; g.strokeText(w, 0, 0);
        g.fillStyle = cols[(r() * cols.length) | 0]; g.fillText(w, 0, 0);
        g.restore();
      }
      for (var d = 0; d < 10; d++) { g.fillStyle = 'rgba(20,20,20,0.6)'; g.fillRect(r() * S, S * 0.55 + r() * 60, 3, 20 + r() * 60); }
    } }
  };
  function drawFacade(g, S, r, night) {
    g.fillStyle = night ? '#3a3a40' : '#a9a294'; g.fillRect(0, 0, S, S);
    speckle(g, S, r, 6000, 0.25, 0.12, 2);
    blotches(g, S, r, 6, 0x303030, 0.2, 40, 160);
    var n = 4, cw = S / n;
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var px = x * cw + cw * 0.22, py = y * cw + cw * 0.2, w = cw * 0.56, h = cw * 0.58;
      g.fillStyle = night ? '#1a1a1e' : '#6d6a64'; g.fillRect(px - 5, py - 5, w + 10, h + 12);
      var lit = night && r() < 0.42;
      if (lit) { var gr = g.createLinearGradient(0, py, 0, py + h); gr.addColorStop(0, '#ffd890'); gr.addColorStop(1, '#e8a050'); g.fillStyle = gr; }
      else { var g2 = g.createLinearGradient(px, py, px + w, py + h); g2.addColorStop(0, night ? '#1c2230' : '#5f7a8e'); g2.addColorStop(1, night ? '#0e1018' : '#2e3a46'); g.fillStyle = g2; }
      g.fillRect(px, py, w, h);
      g.fillStyle = night ? 'rgba(0,0,0,0.6)' : 'rgba(30,30,30,0.6)'; g.fillRect(px + w / 2 - 2, py, 4, h);
      if (!lit && r() < 0.4) { g.fillStyle = night ? 'rgba(80,60,40,0.5)' : 'rgba(220,210,190,0.7)'; g.fillRect(px, py, w, h * (0.2 + r() * 0.5)); }
      g.fillStyle = night ? '#55555a' : '#cfc8b8'; g.fillRect(px - 8, py + h + 6, w + 16, 6);
    }
  }

  // ==================================================================
  // Painted panorama (big canvas on a camera-following cylinder)
  // ==================================================================
  var PW = 4096, PH = 1024, HY = 717; // horizon row (cylinder: y -60..140, horizon at y=0)
  function checker(g, S, c1, c2, n) { var q = S / n; for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? c2 : c1; g.fillRect(i * q, j * q, q, q); } }
  function paintPanorama(spec, seed) {
    var r = mulberry32(seed);
    var cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
    var g = cv.getContext('2d');
    var fog = spec.fog;
    // sky
    var sg = g.createLinearGradient(0, 0, 0, HY);
    sg.addColorStop(0, css(spec.skyTop)); sg.addColorStop(0.55, css(spec.skyMid || mixHex(spec.skyTop, spec.horizon, 0.5)));
    sg.addColorStop(1, css(spec.horizon));
    g.fillStyle = sg; g.fillRect(0, 0, PW, HY + 2);
    function wrap(x, w, fn) { w = w * 1.6 + 60; fn(x); if (x - w < 0) fn(x + PW); if (x + w > PW) fn(x - PW); }
    // stars
    if (spec.stars) for (var s = 0; s < spec.stars; s++) { g.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.7) + ')'; var ss = r() < 0.1 ? 2.5 : 1.5; g.fillRect(r() * PW, r() * HY * 0.7, ss, ss); }
    // sun / moon glow
    if (spec.sun) {
      var sx = spec.sun.u * PW, sy = spec.sun.y;
      (function (sd) { wrap(sx, 900, function (x) { var r = mulberry32(sd);
        var gl = g.createRadialGradient(x, sy, 0, x, sy, spec.sun.glow || 700);
        gl.addColorStop(0, css(spec.sun.color, 0.75)); gl.addColorStop(0.25, css(spec.sun.color, 0.28)); gl.addColorStop(1, css(spec.sun.color, 0));
        g.fillStyle = gl; g.fillRect(x - 900, sy - 900, 1800, 1800);
        if (spec.sun.r) { g.fillStyle = css(spec.sun.disk || 0xfff6e0); g.beginPath(); g.arc(x, sy, spec.sun.r, 0, TAU); g.fill(); }
      }) })(r() * 1e9 | 0);
    }
    // clouds
    for (var c = 0; c < (spec.clouds || 0); c++) {
      var cx = r() * PW, cy = 120 + r() * (HY - 260), cw = 180 + r() * 420;
      var light = spec.cloudLight || 0xffffff, dark = spec.cloudDark || 0xc8ccd4;
      (function (sd) { wrap(cx, cw, function (x) { var r = mulberry32(sd);
        for (var k = 0; k < 14; k++) {
          var ex = x + (r() - 0.5) * cw, ey = cy + (r() - 0.5) * 22, ew = 40 + r() * cw * 0.35, eh = 10 + r() * 22;
          g.fillStyle = css(mixHex(light, dark, r() * 0.6), 0.10 + r() * 0.16);
          g.beginPath(); g.ellipse(ex, ey, ew, eh, 0, 0, TAU); g.fill();
        }
      }) })(r() * 1e9 | 0);
    }
    // silhouette layers, back to front
    (spec.layers || []).forEach(function (L) {
      var col = mixHex(L.color, fog, L.haze || 0);
      var base = HY + (L.base || 0);
      g.fillStyle = css(col);
      var phases = [r() * TAU, r() * TAU, r() * TAU, r() * TAU];
      function ridge(x, k1, k2) { return 0.5 + 0.28 * Math.sin(TAU * k1 * x / PW + phases[0]) + 0.14 * Math.sin(TAU * k2 * x / PW + phases[1]) + 0.08 * Math.sin(TAU * (k2 * 3 + 1) * x / PW + phases[2]); }
      if (L.type === 'mountains' || L.type === 'hills') {
        var k1 = L.type === 'mountains' ? 5 : 3, k2 = L.type === 'mountains' ? 17 : 8;
        g.beginPath(); g.moveTo(0, PH);
        for (var x = 0; x <= PW; x += 8) g.lineTo(x, base - L.h * ridge(x, k1, k2));
        g.lineTo(PW, PH); g.closePath(); g.fill();
      } else if (L.type === 'trees') {
        g.fillRect(0, base, PW, PH - base);
        for (var tx = 0; tx < PW; tx += 6 + r() * (L.gap || 14)) {
          var th = L.h * (0.55 + 0.45 * r()), tw = th * (L.pine ? 0.28 : 0.45);
          var by = base + 4 * Math.sin(tx * 0.01 + phases[0]);
          g.fillStyle = css(mixHex(col, 0x000000, r() * 0.15));
          (function (tx, th, tw, by) {
            (function (sd) { wrap(tx, tw, function (x) { var r = mulberry32(sd);
              if (L.pine) { g.beginPath(); g.moveTo(x, by - th); g.lineTo(x - tw, by); g.lineTo(x + tw, by); g.fill(); }
              else { for (var b = 0; b < 4; b++) { g.beginPath(); g.ellipse(x + (r() - 0.5) * tw, by - th * (0.45 + r() * 0.35), tw * (0.5 + r() * 0.4), th * (0.25 + r() * 0.2), 0, 0, TAU); g.fill(); } g.fillRect(x - 2, by - th * 0.3, 4, th * 0.3); }
            }) })(r() * 1e9 | 0);
          })(tx, th, tw, by);
        }
      } else if (L.type === 'city' || L.type === 'industry') {
        g.fillRect(0, base, PW, PH - base);
        var bx = 0;
        while (bx < PW) {
          var bw = (L.wmin || 26) + r() * (L.wmax || 90);
          var bh = L.h * (0.25 + 0.75 * Math.pow(r(), L.tall || 1.6));
          if (L.type === 'industry' && r() < 0.5) bh *= 0.4;
          (function (bx, bw, bh) {
            var bcol = mixHex(col, 0x000000, r() * 0.18);
            var win = L.windows, lit = L.lit || 0;
            var feat = r();
            (function (sd) { wrap(bx, bw, function (x) { var r = mulberry32(sd);
              g.fillStyle = css(bcol); g.fillRect(x, base - bh, bw + 1, bh);
              if (feat < 0.15) { g.fillRect(x + bw * 0.3, base - bh - bh * 0.15, bw * 0.4, bh * 0.15); }
              else if (feat < 0.25) { g.fillRect(x + bw * 0.5, base - bh - 30, 2, 30); }
              else if (feat < 0.32 && L.type !== 'industry') { g.fillRect(x + bw * 0.6, base - bh - 14, 12, 10); g.fillRect(x + bw * 0.6 + 2, base - bh - 4, 2, 4); g.fillRect(x + bw * 0.6 + 8, base - bh - 4, 2, 4); }
              if (L.type === 'industry' && feat > 0.75) {
                g.fillRect(x + bw * 0.4, base - bh - 90, 9, 90);
                for (var sm = 0; sm < 8; sm++) { g.fillStyle = css(L.smoke || 0xb0b0b0, 0.06); g.beginPath(); g.ellipse(x + bw * 0.4 + 4 + sm * 10, base - bh - 100 - sm * 12, 14 + sm * 6, 10 + sm * 3, 0, 0, TAU); g.fill(); }
                g.fillStyle = css(bcol);
              }
              if (win) {
                for (var wy = base - bh + 6; wy < base - 6; wy += 9) for (var wx = x + 4; wx < x + bw - 4; wx += 7) {
                  if (r() < lit) { g.fillStyle = css(win, 0.5 + r() * 0.5); g.fillRect(wx, wy, 3, 4); }
                }
              }
            }) })(r() * 1e9 | 0);
          })(bx, bw, bh);
          bx += bw + (r() < 0.3 ? r() * 12 : 0);
        }
      } else if (L.type === 'cranes') {
        for (var i = 0; i < (L.n || 4); i++) {
          (function (cx, ch, jl, dir) {
            (function (sd) { wrap(cx, jl + 40, function (x) { var r = mulberry32(sd);
              g.fillStyle = css(col); g.strokeStyle = css(col); g.lineWidth = 2;
              g.fillRect(x - 3, base - ch, 6, ch);
              g.fillRect(x - jl * 0.25 * dir - (dir < 0 ? 0 : 0), base - ch - 4, jl * 1.25 * dir, 5);
              g.fillRect(x - jl * 0.25 * dir, base - ch, 14 * dir, 10);
              g.beginPath(); g.moveTo(x, base - ch - 22); g.lineTo(x + jl * dir, base - ch - 2); g.moveTo(x, base - ch - 22); g.lineTo(x - jl * 0.25 * dir, base - ch - 2); g.stroke();
              g.fillRect(x - 1, base - ch - 22, 3, 22);
              g.lineWidth = 1; g.beginPath(); g.moveTo(x + jl * 0.7 * dir, base - ch); g.lineTo(x + jl * 0.7 * dir, base - ch * 0.55); g.stroke();
              if (L.lamps) { g.fillStyle = css(0xff3020); g.fillRect(x - 2, base - ch - 26, 4, 4); g.fillRect(x + jl * dir - 2, base - ch - 6, 4, 4); }
            }) })(r() * 1e9 | 0);
          })(r() * PW, L.h * (0.6 + 0.4 * r()), 80 + r() * 90, r() < 0.5 ? -1 : 1);
        }
      } else if (L.type === 'harbour') {
        g.fillRect(0, base - 4, PW, PH - base + 4);
        var hx = 0;
        while (hx < PW) {
          var stackW = 40 + r() * 140;
          (function (hx, stackW) {
            var layers = 1 + (r() * 4 | 0);
            var cols = [0x8a3a2a, 0x2a4a6a, 0x3a5a3a, 0x9a6a2a, 0x6a6a6a, 0x4a3a5a];
            (function (sd) { wrap(hx, stackW, function (x) { var r = mulberry32(sd);
              for (var l = 0; l < layers; l++) for (var cx2 = x; cx2 < x + stackW - 10; cx2 += 26) {
                g.fillStyle = css(mixHex(cols[(r() * cols.length) | 0], fog, (L.haze || 0) + 0.15));
                g.fillRect(cx2, base - 10 - l * 10, 25, 9);
              }
            }) })(r() * 1e9 | 0);
          })(hx, stackW);
          if (r() < 0.25) {
            (function (cx) {
              var h = L.h * (0.7 + r() * 0.3);
              (function (sd) { wrap(cx, 120, function (x) { var r = mulberry32(sd);
                g.fillStyle = css(col); g.strokeStyle = css(col); g.lineWidth = 5;
                g.beginPath(); g.moveTo(x - 25, base); g.lineTo(x - 18, base - h); g.moveTo(x + 25, base); g.lineTo(x + 18, base - h);
                g.moveTo(x - 18, base - h * 0.5); g.lineTo(x + 18, base - h * 0.5); g.stroke();
                g.fillRect(x - 70, base - h - 6, 190, 8);
                g.lineWidth = 2; g.beginPath(); g.moveTo(x, base - h - 40); g.lineTo(x + 115, base - h - 2); g.moveTo(x, base - h - 40); g.lineTo(x - 68, base - h - 2); g.stroke();
                g.fillRect(x - 3, base - h - 40, 6, 40);
              }) })(r() * 1e9 | 0);
            })(hx + stackW / 2);
          }
          hx += stackW + 20 + r() * 80;
        }
      }
      // haze band at the foot of each layer (atmospheric perspective)
      if (L.foot !== false) {
        var hz = g.createLinearGradient(0, base - (L.footH || 40), 0, base + 6);
        hz.addColorStop(0, css(fog, 0)); hz.addColorStop(1, css(fog, L.footA != null ? L.footA : 0.55));
        g.fillStyle = hz; g.fillRect(0, base - (L.footH || 40), PW, (L.footH || 40) + 6);
      }
    });
    // ground below horizon fades to fog colour (3D ground covers the rest)
    var gg = g.createLinearGradient(0, HY, 0, PH);
    gg.addColorStop(0, css(fog)); gg.addColorStop(1, css(mixHex(fog, spec.ground || fog, 0.5)));
    g.fillStyle = gg; g.fillRect(0, HY + 6, PW, PH - HY - 6);
    if (spec.waterGlint && spec.sun) {
      for (var w = 0; w < 260; w++) {
        var gx = spec.sun.u * PW + (r() - 0.5) * 260 * (1 + r()), gy = HY + 8 + r() * 120;
        g.fillStyle = css(spec.sun.color, 0.15 + r() * 0.35); g.fillRect(pmod(gx, PW), gy, 10 + r() * 40, 2);
      }
    }
    return cv;
  }

  // ==================================================================
  // Kit: level construction helpers
  // ==================================================================
  function Kit(ctx, opts) {
    this.ctx = ctx;
    this.T = ctx.THREE;
    this.C = ctx.CANNON;
    this.rng = ctx.rng || Math.random;
    this.root = new this.T.Group();
    this.root.name = 'level-root';
    ctx.scene.add(this.root);
    this.root0 = this.root; // v6: segments (turns) are child groups of root0
    this.xf = { ox: 0, oz: 0, yaw: 0, c: 1, s: 0 };
    this.xfMat = new this.T.Matrix4();
    this.pads = []; this.footprint = []; this.route = [];
    this.bpm = opts.bpm || 128;
    this.bodies = [];
    this.movers = [];
    this.updaters = [];
    this.textures = [];
    this.texCache = {};
    this.matCache = {};
    this.geoCache = {};
    this.batches = {};
    this.checkpoints = [];
    this.powerups = [];
    this.coop = [];
    this.forks = [];
    this.ladders = [];
    this.enemies = [];
    this.signs = 0;
    this.length = opts.length || 100;
    this.unitBox = new this.T.BoxGeometry(1, 1, 1).toNonIndexed();
  }

  Kit.prototype.mat = function (name) {
    var m = this.ctx.materials || {};
    return m[name || 'ground'] || m.ground || undefined;
  };
  // ---- v6 segment transform: local course frame (+Z forward) -> world. yaw: 0 = +Z, +PI/2 = +X
  Kit.prototype.setXf = function (ox, oz, yaw) {
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); if (Math.abs(yaw + Math.PI) < 1e-9) yaw = Math.PI;
    var c = Math.round(Math.cos(yaw) * 1e9) / 1e9, s = Math.round(Math.sin(yaw) * 1e9) / 1e9;
    this.xf = { ox: ox, oz: oz, yaw: yaw, c: c, s: s };
    this.xfMat.makeRotationY(yaw).setPosition(ox, 0, oz);
    var g = new this.T.Group(); g.position.set(ox, 0, oz); g.rotation.y = yaw; g.name = 'seg';
    this.root0.add(g); this.root = g;
  };
  Kit.prototype.tp = function (x, z) { var f = this.xf; return [f.ox + x * f.c + z * f.s, f.oz - x * f.s + z * f.c]; };
  Kit.prototype.tv = function (x, z) { var f = this.xf; return [x * f.c + z * f.s, -x * f.s + z * f.c]; };
  Kit.prototype.swapWD = function () { return Math.abs(this.xf.s) > 0.5; };
  // local axis-aligned box {x,y,z,w,h,d} -> world axis-aligned box (90 deg turns only)
  Kit.prototype.tBox = function (b) {
    var p = this.tp(b.x, b.z), o = {}; for (var k in b) o[k] = b[k];
    o.x = p[0]; o.z = p[1]; if (this.swapWD()) { o.w = b.d; o.d = b.w; }
    return o;
  };
  function xfBody(C, b, f) {
    if (!f || (!f.yaw && !f.ox && !f.oz)) return;
    var p = b.position, x = p.x, z = p.z;
    p.x = f.ox + x * f.c + z * f.s; p.z = f.oz - x * f.s + z * f.c;
    var v = b.velocity, vx = v.x, vz = v.z; v.x = vx * f.c + vz * f.s; v.z = -vx * f.s + vz * f.c;
    var w = b.angularVelocity, wx = w.x, wz = w.z; w.x = wx * f.c + wz * f.s; w.z = -wx * f.s + wz * f.c;
    if (f.yaw) { if (!f.q) { f.q = new C.Quaternion(); f.q.setFromAxisAngle(new C.Vec3(0, 1, 0), f.yaw); f.qt = new C.Quaternion(); } f.q.mult(b.quaternion, f.qt); b.quaternion.copy(f.qt); }
  }
  Kit.prototype._body = function (b) {
    if (b.type !== this.C.Body.KINEMATIC && !b._xf) { b._xf = true; xfBody(this.C, b, this.xf); }
    b.collisionFilterGroup = 1;
    b.collisionFilterMask = -1;
    this.ctx.world.addBody(b);
    this.bodies.push(b);
    return b;
  };

  Kit.prototype.tex = function (name) {
    if (this.texCache[name]) return this.texCache[name];
    var d = TEX[name], T = this.T;
    var cv = document.createElement('canvas'); cv.width = cv.height = d.size;
    var g = cv.getContext('2d');
    d.draw(g, d.size, mulberry32(name.length * 7919 + d.size));
    var t = new T.CanvasTexture(cv);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    this.texCache[name] = t; this.textures.push(t);
    return t;
  };

  // ---------- batched static geometry ----------
  // key = kind|tex   kind: solid (cast+receive), flat (receive), far (no shadows), lit (unlit), decal
  var _m4, _q, _e, _v3, _nm, _vec, _nv, _col, _sc;
  Kit.prototype.addGeo = function (key, geo, pos, rot, scale, color, o) {
    var T = this.T;
    if (!_m4) { _m4 = new T.Matrix4(); _q = new T.Quaternion(); _e = new T.Euler(); _v3 = new T.Vector3(); _nm = new T.Matrix3(); _vec = new T.Vector3(); _nv = new T.Vector3(); _col = new T.Color(); _sc = new T.Vector3(); }
    var kind = key.split('|')[0], texName = key.split('|')[1];
    if (kind !== 'far' && kind !== 'flat') { var wz = this.tp(pos[0], pos[2]); key += '#' + Math.floor(wz[0] / 60) + '_' + Math.floor(wz[1] / 60); }
    _e.set(rot ? rot[0] : 0, rot ? rot[1] : 0, rot ? rot[2] : 0, 'XYZ');
    _q.setFromEuler(_e);
    _m4.compose(_v3.set(pos[0], pos[1], pos[2]), _q, _sc.set(scale[0], scale[1], scale[2]));
    if (this.xf.yaw || this.xf.ox || this.xf.oz) _m4.premultiply(this.xfMat);
    _nm.getNormalMatrix(_m4);
    var g = geo.index ? geo.toNonIndexed() : geo;
    var p = g.attributes.position, n = g.attributes.normal, uvA = g.attributes.uv;
    var b = this.batches[key] || (this.batches[key] = { pos: [], nor: [], col: [], uv: [] });
    if (this._rec) this._rec.ranges.push({ b: b, start: b.pos.length / 3, count: p.count });
    var ts = texName && TEX[texName] ? TEX[texName].scale : 2;
    var ownUV = (o && o.ownUV) || (texName && TEX[texName] && TEX[texName].face);
    _col.setHex(color == null ? 0xffffff : color);
    for (var i = 0; i < p.count; i++) {
      _vec.fromBufferAttribute(p, i).applyMatrix4(_m4);
      _nv.fromBufferAttribute(n, i).applyMatrix3(_nm).normalize();
      b.pos.push(_vec.x, _vec.y, _vec.z);
      b.nor.push(_nv.x, _nv.y, _nv.z);
      b.col.push(_col.r, _col.g, _col.b);
      if (ownUV && uvA) b.uv.push(uvA.getX(i), uvA.getY(i));
      else {
        var ax = Math.abs(_nv.x), ay = Math.abs(_nv.y), az = Math.abs(_nv.z);
        if (ay >= ax && ay >= az) b.uv.push(_vec.x / ts, _vec.z / ts);
        else if (ax >= az) b.uv.push(_vec.z / ts, _vec.y / ts);
        else b.uv.push(_vec.x / ts, _vec.y / ts);
      }
    }
    if (g !== geo) g.dispose();
  };
  Kit.prototype.deco = function (size, pos, color, o) {
    o = o || {};
    this.addGeo((o.kind || 'solid') + '|' + (o.tex || ''), this.unitBox, pos, o.rot, size, color, o);
  };
  Kit.prototype.geo = function (name, make) {
    if (!this.geoCache[name]) this.geoCache[name] = make();
    return this.geoCache[name];
  };
  Kit.prototype.finishBatches = function () {
    var T = this.T;
    for (var key in this.batches) {
      var b = this.batches[key];
      if (!b.pos.length) continue;
      var kind = key.split('|')[0], texName = key.split('|')[1].split('#')[0];
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(b.col, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
      g.computeBoundingSphere();
      var mo = { vertexColors: true };
      if (texName) mo.map = this.tex(texName);
      if (texName && TEX[texName].alpha) { mo.alphaTest = 0.5; mo.side = T.DoubleSide; }
      var mat;
      if (kind === 'lit') mat = new T.MeshBasicMaterial(mo);
      else if (kind === 'litnofog') { mo.fog = false; mat = new T.MeshBasicMaterial(mo); }
      else if (kind === 'decal') { mo.transparent = true; mo.depthWrite = false; mo.polygonOffset = true; mo.polygonOffsetFactor = -2; mo.alphaTest = 0.05; mat = new T.MeshLambertMaterial(mo); }
      else mat = new T.MeshLambertMaterial(mo);
      var mesh = new T.Mesh(g, mat);
      mesh.castShadow = kind === 'solid';
      mesh.receiveShadow = kind === 'solid' || kind === 'flat' || kind === 'decal';
      mesh.name = 'batch-' + key; b.mesh = mesh; mesh.userData.kind = kind;
      if (kind === 'far' || kind === 'flat' || kind === 'lit' || kind === 'litnofog' || kind === 'decal') mesh.userData.noCamBlock = true;
      this.root0.add(mesh);
    }
    this.batches = {};
  };

  // ---------- static solids ----------
  Kit.prototype.solid = function (size, pos, color, o) {
    o = o || {};
    var C = this.C;
    var b = new C.Body({ mass: 0, material: this.mat(o.mat) });
    b.addShape(new C.Box(new C.Vec3(size[0] / 2, size[1] / 2, size[2] / 2)));
    b.position.set(pos[0], pos[1], pos[2]);
    if (o.rot) b.quaternion.setFromEuler(o.rot[0], o.rot[1], o.rot[2], 'XYZ');
    if (o.invisible) b._inv = true;
    this._body(b);
    // remembered for the destruction system: every static block can later become real falling chunks
    var rec = { body: b, size: size.slice(), color: color, tex: o.tex || null, inv: !!o.invisible, ranges: [] }; (this.solids || (this.solids = [])).push(rec);
    this._rec = rec;
    if (!o.invisible) this.deco(size, pos, color, { rot: o.rot, tex: o.tex, kind: o.kind });
    this._rec = null;
    return b;
  };
  // inclined slab from (z0,y0) to (z1,y1); top surface follows the line
  Kit.prototype.ramp = function (x, z0, y0, z1, y1, w, color, o) {
    o = o || {};
    var th = o.th || 0.6;
    var dz = z1 - z0, dy = y1 - y0;
    var L = Math.sqrt(dz * dz + dy * dy);
    var a = Math.atan2(dy, dz);
    var ny = Math.cos(a), nz = -Math.sin(a);
    return this.solid([w, th, L + 0.04], [x, (y0 + y1) / 2 - ny * th / 2, (z0 + z1) / 2 - nz * th / 2], color, { rot: [-a, 0, 0], mat: o.mat, tex: o.tex });
  };

  // ---------- kinematic obstacles ----------
  Kit.prototype.kmat = function (color, tex, emissive) {
    var key = (tex || '') + '/' + color + '/' + (emissive || 0);
    if (!this.matCache[key]) {
      var o = { color: color };
      if (tex) { o.map = this.tex(tex); if (TEX[tex].alpha) { o.alphaTest = 0.5; o.side = this.T.DoubleSide; } }
      if (emissive) { o.emissive = color; o.emissiveIntensity = emissive; }
      this.matCache[key] = new this.T.MeshLambertMaterial(o);
    }
    return this.matCache[key];
  };
  // ---------- physics props (dynamic, pushable): crate | barrel | ball | pin | plank | cone | beach | tire ----------
  // x, y, z in world space (y = floor under it). Bodies join this.bodies + ctx.dynamic (mesh synced by main).
  Kit.prototype.prop = function (kind, x, y, z, o) {
    o = o || {};
    var T = this.T, C = this.C, s = o.s || 1, body, mesh, mat = this.mat(o.mat), col = o.color;
    function box(w, h, d) { return new C.Box(new C.Vec3(w / 2, h / 2, d / 2)); }
    if (kind === 'crate') { body = new C.Body({ mass: 3 * s * s * s, material: mat }); body.addShape(box(0.9 * s, 0.9 * s, 0.9 * s)); mesh = new T.Mesh(this.unitBox, this.kmat(col || 0xc8a070, 'crate')); mesh.scale.set(0.9 * s, 0.9 * s, 0.9 * s); y += 0.45 * s; }
    else if (kind === 'plank') { body = new C.Body({ mass: 2, material: mat }); body.addShape(box(0.25, 1.6 * s, 0.7)); mesh = new T.Mesh(this.unitBox, this.kmat(col || 0xe8d0a0, 'planks')); mesh.scale.set(0.25, 1.6 * s, 0.7); y += 0.8 * s; }
    else if (kind === 'ball' || kind === 'beach') {
      var r = (kind === 'beach' ? 0.55 : 0.4) * s; body = new C.Body({ mass: kind === 'beach' ? 0.4 : 1.5, material: this.mat(kind === 'beach' ? 'bouncy' : o.mat), linearDamping: 0.15, angularDamping: 0.2 }); body.addShape(new C.Sphere(r));
      mesh = new T.Mesh(this.geo('sph' + r, function () { return new T.SphereGeometry(r, 16, 12); }), this.kmat(col || (kind === 'beach' ? 0xff4a6a : 0xff8a1a), kind === 'beach' ? 'stripes' : null)); y += r;
    } else if (kind === 'barrel' || kind === 'pin' || kind === 'cone' || kind === 'tire') {
      var rr = kind === 'barrel' ? 0.42 : kind === 'pin' ? 0.17 : kind === 'tire' ? 0.5 : 0.25, hh = kind === 'barrel' ? 1.1 : kind === 'pin' ? 0.9 : kind === 'tire' ? 0.3 : 0.7; rr *= s; hh *= s;
      body = new C.Body({ mass: kind === 'barrel' ? 4 : kind === 'pin' ? 0.6 : kind === 'tire' ? 2 : 0.4, material: mat, angularDamping: 0.1 });
      var cyl = new C.Cylinder(kind === 'cone' ? rr * 0.25 : rr, rr, hh, 10), q = new C.Quaternion(); q.setFromAxisAngle(new C.Vec3(1, 0, 0), -Math.PI / 2); // cannon cylinders lie on Z
      body.addShape(cyl, new C.Vec3(), q);
      var gk = kind + rr + hh;
      mesh = new T.Mesh(this.geo(gk, function () { return new T.CylinderGeometry(kind === 'cone' ? rr * 0.25 : rr, rr, hh, kind === 'tire' ? 14 : 12); }), this.kmat(col || (kind === 'barrel' ? 0x2a7ac8 : kind === 'pin' ? 0xf4f0e8 : kind === 'tire' ? 0x222226 : 0xff6a13), kind === 'barrel' ? 'corrugated' : kind === 'cone' ? 'stripes' : null));
      y += hh / 2;
    } else return null;
    body.position.set(x, y + (o.dy || 0), z);
    if (o.yaw) body.quaternion.setFromEuler(0, o.yaw, 0, 'XYZ');
    body.collisionFilterGroup = 1; body.collisionFilterMask = -1;
    body.linearDamping = Math.max(body.linearDamping, 0.05);
    this.ctx.world.addBody(body); this.bodies.push(body);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.noCamBlock = true;
    mesh.position.copy(body.position); mesh.quaternion.copy(body.quaternion);
    this.root0.add(mesh);
    var rec = { body: body, mesh: mesh, kind: kind, home: { x: x, y: y + (o.dy || 0), z: z, yaw: o.yaw || 0 } };
    if (this.ctx.dynamic) this.ctx.dynamic.push(rec);
    (this.props || (this.props = [])).push(rec);
    return rec;
  };
  // a little arrangement of props around a world point (yaw = facing of the track there)
  Kit.prototype.propSet = function (kind, x, y, z, yaw, o) {
    var c = Math.cos(yaw || 0), s = Math.sin(yaw || 0), k = this;
    function at(lx, lz, kd, oo) { return k.prop(kd, x + lx * c + lz * s, y, z - lx * s + lz * c, oo); }
    if (kind === 'stack') { at(-0.5, 0, 'crate'); at(0.5, 0, 'crate'); at(0, 0, 'crate', { dy: 0.92 }); }
    else if (kind === 'wall') { for (var i = 0; i < 4; i++) for (var j = 0; j < 2; j++) at((i - 1.5) * 0.92 + (j ? 0.46 : 0), 0, 'crate', { dy: j * 0.92 }); }
    else if (kind === 'pins') { [[0, 0], [-0.3, 0.45], [0.3, 0.45], [-0.6, 0.9], [0, 0.9], [0.6, 0.9]].forEach(function (p) { at(p[0], p[1], 'pin'); }); }
    else if (kind === 'barrels') { at(-0.6, 0, 'barrel'); at(0.6, 0, 'barrel', { color: 0xc8231e }); at(0, 0.8, 'barrel', { color: 0xffd23f }); }
    else if (kind === 'cones') { for (var n = 0; n < 5; n++) at((n - 2) * 0.8, 0, 'cone'); }
    else if (kind === 'balls') { at(-0.8, 0, 'beach'); at(0.8, 0.3, 'ball'); at(0, -0.6, 'beach', { color: 0x3fe0ff }); }
    else if (kind === 'dominos') { for (var d = 0; d < 7; d++) at(0, d * 0.7 - 2, 'plank', { color: d % 2 ? 0xff2bd6 : 0xffd23f }); }
    else if (kind === 'tires') { for (var t2 = 0; t2 < 3; t2++) at(0, 0, 'tire', { dy: t2 * 0.31 }); }
  };
  function scaledBoxGeo(T, size, scale) {
    var g = new T.BoxGeometry(size[0], size[1], size[2]);
    if (scale) {
      var uv = g.attributes.uv;
      var dims = [[size[2], size[1]], [size[2], size[1]], [size[0], size[2]], [size[0], size[2]], [size[0], size[1]], [size[0], size[1]]];
      for (var f = 0; f < 6; f++) for (var i = 0; i < 4; i++) {
        var idx = f * 4 + i;
        uv.setXY(idx, uv.getX(idx) * dims[f][0] / scale, uv.getY(idx) * dims[f][1] / scale);
      }
    }
    return g;
  }
  // parts: {size, off, rot, color, tex, emissive, nobody, cast} | {cyl, r, len, seg} | {sph, r} | {geo (visual only)}
  Kit.prototype.kin = function (parts, pos, o) {
    o = o || {};
    var T = this.T, C = this.C, self = this;
    var body = new C.Body({ mass: 0, type: C.Body.KINEMATIC, material: this.mat(o.mat) });
    body.allowSleep = false;
    var group = new T.Group();
    parts.forEach(function (p) {
      var off = p.off || [0, 0, 0];
      var q = new C.Quaternion();
      if (p.rot) q.setFromEuler(p.rot[0], p.rot[1], p.rot[2], 'XYZ');
      var shape = null, geo;
      if (p.cyl) {
        var seg = p.seg || 16;
        shape = new C.Cylinder(p.r, p.r, p.len, seg); // axis Z in cannon 0.6.2
        geo = self.geo('cyl' + p.r + '_' + p.len + '_' + seg, function () { var g = new T.CylinderGeometry(p.r, p.r, p.len, seg); g.rotateX(Math.PI / 2); return g; });
      } else if (p.sph) {
        shape = new C.Sphere(p.r);
        geo = self.geo('sph' + p.r, function () { return new T.SphereGeometry(p.r, 18, 12); });
      } else if (p.geo) {
        geo = p.geo;
      } else {
        shape = new C.Box(new C.Vec3(p.size[0] / 2, p.size[1] / 2, p.size[2] / 2));
        var sc = p.tex ? (TEX[p.tex].face ? 0 : (p.uvScale || TEX[p.tex].scale)) : 0;
        geo = self.geo('box' + p.size.join('_') + '_' + sc, function () { return scaledBoxGeo(T, p.size, sc); });
      }
      if (shape && !p.nobody) body.addShape(shape, new C.Vec3(off[0], off[1], off[2]), q);
      if (p.invisible) return;
      var mesh = new T.Mesh(geo, p.material || self.kmat(p.color == null ? 0xffffff : p.color, p.tex, p.emissive));
      mesh.position.set(off[0], off[1], off[2]);
      mesh.quaternion.set(q.x, q.y, q.z, q.w);
      if (p.scale) mesh.scale.set(p.scale[0], p.scale[1], p.scale[2]);
      mesh.castShadow = p.cast !== false; mesh.receiveShadow = true;
      group.add(mesh);
    });
    body.position.set(pos[0], pos[1], pos[2]);
    this._body(body);
    var lq = body.quaternion.clone(), xf = this.xf; xfBody(C, body, xf);
    group.position.set(body.position.x, body.position.y, body.position.z);
    group.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
    this.root0.add(group);
    var m = { body: body, mesh: group, fn: o.fn || null, xf: (xf.yaw || xf.ox || xf.oz) ? xf : null };
    if (m.xf) m.lq = new C.Quaternion().copy(lq);
    this.movers.push(m);
    if (this.ctx.dynamic && this.ctx.dynamic.push) this.ctx.dynamic.push({ body: body, mesh: group });
    return m;
  };

  // ---------- motion functions (pure functions of t) ----------
  function fSlide(base, dir, amp, period, ph) {
    var w = TAU / period;
    return function (t, b) {
      var s = amp * Math.sin(w * t + ph), ds = amp * w * Math.cos(w * t + ph);
      b.position.set(base[0] + dir[0] * s, base[1] + dir[1] * s, base[2] + dir[2] * s);
      b.velocity.set(dir[0] * ds, dir[1] * ds, dir[2] * ds);
      b.angularVelocity.set(0, 0, 0);
    };
  }
  function fKeyed(base, dir, keys, period, ph) {
    return function (t, b) {
      var r = keyed(keys, period, t + ph);
      b.position.set(base[0] + dir[0] * r[0], base[1] + dir[1] * r[0], base[2] + dir[2] * r[0]);
      var vx = dir[0] * r[1], vy = dir[1] * r[1], vz = dir[2] * r[1], vm = Math.sqrt(vx * vx + vy * vy + vz * vz), cap = VCAP / Math.max(vm, VCAP);
      b.velocity.set(vx * cap, vy * cap, vz * cap); // contact push capped: fast snaps no longer fling players into walls
      b.angularVelocity.set(0, 0, 0);
    };
  }
  var VCAP = 6.5;
  function fSpin(C, base, axis, omega, ph) {
    var ax = new C.Vec3(axis[0], axis[1], axis[2]);
    return function (t, b) {
      b.position.set(base[0], base[1], base[2]);
      b.velocity.set(0, 0, 0);
      b.quaternion.setFromAxisAngle(ax, pmod(omega * t + ph, TAU));
      b.angularVelocity.set(ax.x * omega, ax.y * omega, ax.z * omega);
    };
  }
  function fSwing(C, base, axis, amp, period, ph) {
    var ax = new C.Vec3(axis[0], axis[1], axis[2]);
    var w = TAU / period;
    return function (t, b) {
      var a = amp * Math.sin(w * t + ph), da = amp * w * Math.cos(w * t + ph);
      b.position.set(base[0], base[1], base[2]);
      b.velocity.set(0, 0, 0);
      b.quaternion.setFromAxisAngle(ax, a);
      b.angularVelocity.set(ax.x * da, ax.y * da, ax.z * da);
    };
  }
  // conveyor: fixed position + constant velocity (the rig adds kinematic ground velocity)
  function fConveyor(base, vel) {
    return function (t, b) {
      b.position.set(base[0], base[1], base[2]);
      b.velocity.set(vel[0], vel[1], vel[2]);
      b.angularVelocity.set(0, 0, 0);
    };
  }

  // v6: no co-op at all — the 3rd argument (formerly coopState) is ignored (main.js passes null)
  Kit.prototype.update = function (t, dt, _unused, env) {
    if (typeof t !== 'number' || !isFinite(t)) t = 0;
    if (typeof dt !== 'number' || !isFinite(dt) || dt <= 0) dt = 1 / 60;
    if (dt > 0.1) dt = 0.1;
    for (var i = 0; i < this.movers.length; i++) {
      var m = this.movers[i];
      if (!m.fn) continue;
      if (m.xf) m.body.quaternion.copy(m.lq);
      m.fn(t, m.body, dt);
      if (m.xf) { m.lq.copy(m.body.quaternion); xfBody(this.C, m.body, m.xf); }
      m.body.aabbNeedsUpdate = true;
      m.mesh.position.set(m.body.position.x, m.body.position.y, m.body.position.z);
      m.mesh.quaternion.set(m.body.quaternion.x, m.body.quaternion.y, m.body.quaternion.z, m.body.quaternion.w);
    }
    for (var j = 0; j < this.updaters.length; j++) this.updaters[j](t, dt, null, env);
    if (this.pads.length && env) this.updatePads(t, dt, env);
    if (this.enemies.length) this.updateEnemies(t, dt, env);
  };

  // ---------- environment: lights, fog, painted panorama ----------
  Kit.prototype.env = function (e) {
    var T = this.T, scene = this.ctx.scene;
    scene.background = new T.Color(e.pano.horizon);
    scene.fog = new T.Fog(e.pano.fog, e.fogNear, e.fogFar);
    this.root.add(new T.HemisphereLight(e.hemiSky, e.hemiGround, e.hemiI));
    if (e.ambient) this.root.add(new T.AmbientLight(e.ambient, e.ambientI || 0.2));
    var sun = new T.DirectionalLight(e.sun, e.sunI);
    var off = new T.Vector3(e.sunDir[0], e.sunDir[1], e.sunDir[2]).normalize().multiplyScalar(60);
    var mid = this.length / 2;
    sun.position.set(off.x, off.y, mid + off.z);
    sun.target.position.set(0, 0, mid);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    var R = mid + 25, cam = sun.shadow.camera;
    cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R; cam.near = 1; cam.far = 220;
    cam.updateProjectionMatrix();
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    this.root.add(sun); this.root.add(sun.target);
    this.sun = sun; this.sunOffset = off;

    // sun position on the panorama follows the light direction (azimuth)
    var pano = e.pano;
    if (pano.sun && pano.sun.u == null) pano.sun.u = pmod(Math.atan2(e.sunDir[0], e.sunDir[2]) / TAU, 1);
    var cv = paintPanorama(pano, e.seed || 1);
    var ptex = new T.CanvasTexture(cv);
    ptex.wrapS = T.RepeatWrapping;
    this.textures.push(ptex);
    var cylGeo = new T.CylinderGeometry(260, 260, 200, 72, 1, true);
    var cyl = new T.Mesh(cylGeo, new T.MeshBasicMaterial({ map: ptex, side: T.BackSide, fog: false, depthWrite: false }));
    cyl.position.set(0, 40, mid);
    cyl.renderOrder = -9; cyl.frustumCulled = false; cyl.name = 'panorama'; cyl.userData.noCamBlock = true;
    // dome above the cylinder, colour = top of the painted sky
    var sg = new T.SphereGeometry(275, 24, 12);
    var pos = sg.attributes.position, cols = [], top = new T.Color(pano.zenith || pano.skyTop), sk = new T.Color(pano.skyTop), hz = new T.Color(pano.fog), c = new T.Color();
    for (var i = 0; i < pos.count; i++) {
      var y = pos.getY(i) / 275;
      if (y > 0.45) c.copy(sk).lerp(top, (y - 0.45) / 0.55); else if (y > 0) c.copy(sk); else c.copy(hz);
      cols.push(c.r, c.g, c.b);
    }
    sg.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    var dome = new T.Mesh(sg, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }));
    dome.position.set(0, 0, mid);
    dome.renderOrder = -10; dome.frustumCulled = false; dome.name = 'sky'; dome.userData.noCamBlock = true;
    // keep both centred on the rendering camera (no parallax on "infinitely far" scenery)
    var follow = function (renderer, sc, camera) {
      this.position.x = camera.position.x; this.position.z = camera.position.z;
      this.updateMatrixWorld();
    };
    cyl.onBeforeRender = follow; dome.onBeforeRender = follow;
    this.root.add(dome); this.root.add(cyl);
    this.sky = dome; this.pano = cyl;
  };

  // big ground plane far below / around the course
  Kit.prototype.groundPlane = function (y, tex, color, size) {
    this._ground = { y: y, tex: tex, color: color, size: size || 640 }; // laid in instance() around the whole course
  };
  Kit.prototype.water = function (y, color) {
    var T = this.T;
    var tex = this.tex('water');
    var mat = new T.MeshLambertMaterial({ map: tex, color: color || 0xffffff });
    this.matCache.water = mat;
    var pg = new T.PlaneGeometry(640, 640, 1, 1);
    var uv = pg.attributes.uv;
    for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 80, uv.getY(i) * 80);
    this.geoCache.water = pg;
    var m = new T.Mesh(pg, mat);
    m.rotation.x = -Math.PI / 2; m.position.set(0, y, this.length / 2);
    m.receiveShadow = true; m.userData.noCamBlock = true;
    this.root0.add(m); this._waters = (this._waters || []).concat([m]);
    this.updaters.push(function (t) { tex.offset.set(pmod(t * 0.004, 1), pmod(t * 0.011, 1)); });
    return m;
  };

  // ---------- markers ----------
  Kit.prototype.bannerTexture = function () {
    if (this._banner) return this._banner;
    var T = this.T;
    var cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
    var g = cv.getContext('2d');
    ['DÉPART', 'ARRIVÉE'].forEach(function (txt, i) {
      var y0 = i * 256;
      g.fillStyle = '#1c2230'; g.fillRect(0, y0, 1024, 256);
      var cs = 32;
      for (var x = 0; x < 1024 / cs; x++) for (var j = 0; j < 2; j++) { g.fillStyle = (x + j) % 2 ? '#111' : '#f2f2f2'; g.fillRect(x * cs, y0 + 256 - 2 * cs + j * cs, cs, cs); }
      g.fillStyle = i ? '#f2c230' : '#f2f2f2';
      g.font = 'bold 120px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(txt, 512, y0 + 92);
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, y0, 1024, 6);
    });
    var t = new T.CanvasTexture(cv); t.anisotropy = 4;
    this.textures.push(t);
    this._banner = t;
    return t;
  };
  // race gantry: truss posts + beam + banner
  Kit.prototype.gantry = function (x, z, top, w, finish, trussTint) {
    var T = this.T;
    var H = 5.4, px = w / 2 + 0.6, tc = trussTint || 0xb8bcc0;
    this.solid([0.7, H, 0.7], [x - px, top + H / 2, z], tc, { tex: 'truss' });
    this.solid([0.7, H, 0.7], [x + px, top + H / 2, z], tc, { tex: 'truss' });
    this.deco([1.4, 0.3, 1.4], [x - px, top + 0.15, z], 0x8a8a8a, { tex: 'concrete' });
    this.deco([1.4, 0.3, 1.4], [x + px, top + 0.15, z], 0x8a8a8a, { tex: 'concrete' });
    this.deco([2 * px + 0.7, 0.7, 0.7], [x, top + H + 0.35, z], tc, { tex: 'truss' });
    var tex = this.bannerTexture();
    var key = 'banner' + (finish ? 1 : 0);
    if (!this.matCache[key]) this.matCache[key] = new T.MeshLambertMaterial({ map: tex, side: T.DoubleSide });
    var bw = Math.min(2 * px - 0.8, 11), bh = bw / 4;
    var pg = new T.PlaneGeometry(bw, bh);
    var uv = pg.attributes.uv;
    for (var i = 0; i < uv.count; i++) uv.setY(i, (finish ? 0 : 0.5) + uv.getY(i) * 0.5);
    this.geoCache[key + z] = pg;
    [-1, 1].forEach(function (s) {
      var m = new T.Mesh(pg, this.matCache[key]);
      m.position.set(x, top + H - bh / 2 - 0.1, z + s * 0.38);
      if (s < 0) m.rotation.y = Math.PI;
      m.userData.noCamBlock = true;
      this.root.add(m);
    }, this);
  };
  Kit.prototype.checkpoint = function (x, z, top, w) {
    var cb = this.tBox({ x: x, y: top + 2, z: z, w: w, h: 4, d: 2.4 }); cb.yaw = this.xf.yaw;
    this.checkpoints.push(cb); this.route.push(cb);
    // painted line on the floor
    this.deco([w - 0.6, 0.03, 0.35], [x, top + 0.015, z], 0xf2f2ea);
    this.deco([w - 0.6, 0.03, 0.12], [x, top + 0.015, z + 0.45], 0xf2c230);
  };
  // graffiti decal plane (2:1), rotY: plane normal = (sin rotY, 0, cos rotY)
  Kit.prototype.decal = function (x, y, z, w, rotY) {
    var T = this.T;
    var pg = this.geo('decalPlane', function () { return new T.PlaneGeometry(1, 1); });
    this.addGeo('decal|graffiti', pg, [x, y, z], [0, rotY, 0], [w, w / 2, 1], 0xffffff, { ownUV: true });
  };
  Kit.prototype.powerup = function (x, top, z) { var p = this.tp(x, z); this.powerups.push({ x: p[0], y: top + 1.0, z: p[1] }); };

  // Wind zone: pushes local player parts (group 2) along X; accel(t) pure function of t.
  Kit.prototype.wind = function (box, accel) {
    var world = this.ctx.world, T = this.T, C = this.C;
    var streaks = [];
    var sm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false });
    this.matCache['streak' + this.updaters.length] = sm;
    var sg = this.geo('streak', function () { return new T.BoxGeometry(3.2, 0.03, 0.03); });
    for (var i = 0; i < 12; i++) {
      var s = new T.Mesh(sg, sm);
      s.userData = { y: box.y0 + 1 + this.rng() * (box.y1 - box.y0 - 1), z: box.z0 + this.rng() * (box.z1 - box.z0), ph: this.rng() * 30, noCamBlock: true };
      this.root.add(s); streaks.push(s);
    }
    var x0 = box.x0, x1 = box.x1, span = x1 - x0 + 10;
    var wb = this.tBox({ x: (x0 + x1) / 2, z: (box.z0 + box.z1) / 2, w: x1 - x0, d: box.z1 - box.z0 }), dw = this.tv(1, 0);
    var wx0 = wb.x - wb.w / 2, wx1 = wb.x + wb.w / 2, wz0 = wb.z - wb.d / 2, wz1 = wb.z + wb.d / 2;
    this.updaters.push(function (t, dt) {
      var a = accel(t);
      var bodies = world.bodies;
      for (var i = 0; i < bodies.length; i++) {
        var b = bodies[i];
        if (!(b.collisionFilterGroup & 2) || b.type !== C.Body.DYNAMIC) continue;
        var p = b.position;
        if (p.x < wx0 || p.x > wx1 || p.z < wz0 || p.z > wz1 || p.y < box.y0 || p.y > box.y1) continue;
        b.velocity.x += a * dt * dw[0]; b.velocity.z += a * dt * dw[1];
      }
      var dir = a >= 0 ? 1 : -1, strength = Math.min(1, Math.abs(a) / 10);
      for (var k = 0; k < streaks.length; k++) {
        var st = streaks[k], u = st.userData;
        var px = pmod(t * 22 + u.ph * 7, span);
        st.position.set(dir > 0 ? x0 - 5 + px : x1 + 5 - px, u.y, u.z);
        st.scale.x = 0.3 + strength;
        st.visible = strength > 0.2;
      }
    });
  };

  // ---------- scenery props (all merged into batches) ----------
  Kit.prototype.tree = function (x, y, z, s, kind, batch) {
    var T = this.T, k = this;
    batch = batch || 'far';
    var trunk = this.geo('trunk', function () { return new T.CylinderGeometry(0.12, 0.2, 1, 6); });
    var blob = this.geo('blob', function () { return new T.IcosahedronGeometry(1, 1); });
    var cone = this.geo('pine', function () { return new T.ConeGeometry(1, 1, 7); });
    this.addGeo(batch + '|', trunk, [x, y + 1.6 * s, z], null, [s * 1.4, 3.2 * s, s * 1.4], 0x5a4632);
    if (kind === 'pine') {
      for (var i = 0; i < 3; i++) this.addGeo(batch + '|', cone, [x, y + (2.6 + i * 1.5) * s, z], [0, k.rng() * 3, 0], [(2 - i * 0.5) * s, 2.6 * s, (2 - i * 0.5) * s], mixHex(0x2f4a2c, 0x3d5a34, k.rng()));
    } else {
      var gc = mixHex(0x4a6a32, 0x6a8a3a, k.rng());
      for (var j = 0; j < 4; j++) this.addGeo(batch + '|', blob, [x + (k.rng() - 0.5) * 1.6 * s, y + (3.6 + k.rng() * 1.4) * s, z + (k.rng() - 0.5) * 1.6 * s], [k.rng() * 3, k.rng() * 3, 0], [(1.2 + k.rng() * 0.8) * s, (1.0 + k.rng() * 0.6) * s, (1.2 + k.rng() * 0.8) * s], mixHex(gc, 0x2a3a20, k.rng() * 0.4));
    }
  };
  Kit.prototype.lampPost = function (x, y, z, side, lit) {
    var T = this.T;
    var pole = this.geo('pole', function () { return new T.CylinderGeometry(0.07, 0.1, 1, 6); });
    this.addGeo('solid|', pole, [x, y + 2.5, z], null, [1, 5, 1], 0x3a3e42);
    this.deco([1.2, 0.08, 0.08], [x - side * 0.55, y + 5, z], 0x3a3e42);
    this.deco([0.5, 0.15, 0.25], [x - side * 1.1, y + 4.95, z], lit ? 0xffd890 : 0xd8d8d0, { kind: lit ? 'lit' : 'solid' });
  };
  Kit.prototype.cone = function (x, y, z) {
    var T = this.T;
    var c = this.geo('tcone', function () { return new T.ConeGeometry(0.2, 0.7, 10); });
    this.addGeo('solid|', c, [x, y + 0.35, z], null, [1, 1, 1], 0xe8631c);
    this.deco([0.45, 0.04, 0.45], [x, y + 0.02, z], 0xe8631c);
    this.addGeo('solid|', c, [x, y + 0.42, z], null, [0.72, 0.12, 0.72], 0xf2f2f2);
  };
  Kit.prototype.building = function (x, z, w, d, y0, y1, night, tint) {
    this.deco([w, y1 - y0, d], [x, (y0 + y1) / 2, z], tint || 0xffffff, { kind: night ? 'lit' : 'far', tex: night ? 'facadeNight' : 'facadeDay' });
    this.deco([w + 0.4, 0.5, d + 0.4], [x, y1 + 0.25, z], night ? 0x2a2a2e : 0x8a8478, { kind: 'far', tex: 'concrete' });
  };

  // build the level instance returned to main.js
  // fork hint in the local frame of the segment it was laid in (xf: world = o + R(yaw) * local)
  Kit.prototype.addFork = function (f) { f.xf = { ox: this.xf.ox, oz: this.xf.oz, yaw: this.xf.yaw }; this.forks.push(f); };
  function T0(k) { return { T: k.T, tex: function (n) { return k.tex(n); }, root: k.root0 }; }
  Kit.prototype.instance = function (spawn, finish, killY, extra) {
    var self = this;
    // course extents (world) -> ground plane / water centred on the course
    var f = this.footprint, x0 = 0, x1 = 0, z0 = 0, z1 = this.length;
    if (f.length) { x0 = z0 = 1e9; x1 = z1 = -1e9; f.forEach(function (b) { x0 = Math.min(x0, b.x - b.w / 2); x1 = Math.max(x1, b.x + b.w / 2); z0 = Math.min(z0, b.z - b.d / 2); z1 = Math.max(z1, b.z + b.d / 2); }); }
    var cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ext = Math.max(x1 - x0, z1 - z0);
    this.setXf(0, 0, 0);
    if (this._ground) { var G = this._ground, sz = Math.max(G.size, ext + 360); this.deco([sz, 1, sz], [cx, G.y - 0.5, cz], G.color, { kind: 'flat', tex: G.tex }); }
    (this._waters || []).forEach(function (m) { m.position.x = cx; m.position.z = cz; var sc = Math.max(1, (ext + 360) / 640); m.scale.set(sc, sc, 1); });
    this.extent = { x0: x0, x1: x1, z0: z0, z1: z1 };
    if (finish && this.route.indexOf(finish) < 0) this.route.push(finish);
    this.finishBatches();
    var inst = {
      spawn: spawn, checkpoints: this.checkpoints, finish: finish, killY: killY,
      solids: this.solids || [], kitT: T0(this), powerups: this.powerups, coop: this.coop, forks: this.forks, route: this.route, ladders: this.ladders, enemies: this.enemyInfo || [], length: this.length, sun: this.sun, root: this.root0, bodies: this.bodies,
      update: function (t, dt, _unused, env) { self.update(t, dt, null, env); },
      hitEnemies: function (x, y, z, r, vx, vz, power) { return self.hitEnemies(x, y, z, r, vx, vz, power); },
      dispose: function () { self.dispose(); }
    };
    if (extra) for (var k in extra) inst[k] = extra[k];
    return inst;
  };
  Kit.prototype.dispose = function () {
    var world = this.ctx.world, scene = this.ctx.scene;
    for (var i = 0; i < this.bodies.length; i++) if (world.bodies.indexOf(this.bodies[i]) !== -1) world.remove(this.bodies[i]);
    if (this.ctx.dynamic && this.ctx.dynamic.length) {
      for (var d = this.ctx.dynamic.length - 1; d >= 0; d--) if (this.bodies.indexOf(this.ctx.dynamic[d].body) !== -1) this.ctx.dynamic.splice(d, 1);
    }
    scene.remove(this.root0);
    this.root0.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
      if (o.shadow && o.shadow.map) o.shadow.map.dispose();
    });
    for (var k in this.geoCache) this.geoCache[k].dispose();
    for (var m in this.matCache) this.matCache[m].dispose();
    for (var x = 0; x < this.textures.length; x++) this.textures[x].dispose();
    this.unitBox.dispose();
    this.bodies = []; this.movers = []; this.updaters = [];
  };

  // ==================================================================
  // Obstacle skins: real objects repurposed. Each returns kinematic parts.
  // ==================================================================
  function wheel(T, k) { return k.geo('wheel', function () { var g = new T.CylinderGeometry(0.32, 0.32, 0.22, 12); g.rotateZ(Math.PI / 2); return g; }); }
  var SKIN = {
    // sliding blockers (collision box ~ [w,h,d], origin at box centre)
    cart: function (k) { // park utility cart
      var T = k.T, wh = wheel(T, k);
      return { size: [2.4, 1.5, 1.4], parts: [
        { size: [2.4, 0.9, 1.4], off: [0, -0.05, 0], color: 0x3f6a3c, tex: 'metal' },
        { size: [2.4, 1.5, 1.4], off: [0, 0, 0], invisible: true },
        { size: [0.9, 0.7, 1.3], off: [-0.65, 0.75, 0], color: 0x2e4f2c, tex: 'metal', nobody: true },
        { size: [1.3, 0.25, 1.3], off: [0.5, 0.55, 0], color: 0xb08a5a, tex: 'crate', nobody: true },
        { geo: wh, off: [-0.8, -0.55, 0.62], color: 0x222222 }, { geo: wh, off: [0.8, -0.55, 0.62], color: 0x222222 },
        { geo: wh, off: [-0.8, -0.55, -0.62], color: 0x222222 }, { geo: wh, off: [0.8, -0.55, -0.62], color: 0x222222 }] };
    },
    pallet: function (k) { // forklift pallet of cement bags
      return { size: [1.8, 1.5, 1.4], parts: [
        { size: [1.8, 0.18, 1.4], off: [0, -0.66, 0], color: 0xc8a070, tex: 'planks' },
        { size: [1.7, 1.3, 1.3], off: [0, 0.09, 0], color: 0xd8d0c0, tex: 'concrete' },
        { size: [1.74, 0.06, 1.34], off: [0, 0.2, 0], color: 0x3a6ab0, nobody: true },
        { size: [1.74, 0.06, 1.34], off: [0, -0.2, 0], color: 0x3a6ab0, nobody: true }] };
    },
    container: function (k, col) {
      return { size: [6, 2.6, 2.4], parts: [
        { size: [6, 2.6, 2.4], off: [0, 0, 0], color: col || 0x8a3a2a, tex: 'corrugated' },
        { size: [6.06, 0.12, 2.46], off: [0, 1.25, 0], color: mixHex(col || 0x8a3a2a, 0x000000, 0.3), nobody: true },
        { size: [0.1, 2.5, 2.3], off: [3.0, 0, 0], color: mixHex(col || 0x8a3a2a, 0x000000, 0.2), tex: 'metal', nobody: true }] };
    },
    wagon: function (k, col) {
      var T = k.T, wh = wheel(T, k);
      return { size: [9, 2.6, 2.8], parts: [
        { size: [9, 2.6, 2.8], off: [0, 0.2, 0], color: col || 0x6a3a28, tex: 'corrugated' },
        { size: [9.4, 0.35, 2.4], off: [0, -1.2, 0], color: 0x222426, tex: 'metal', nobody: true },
        { geo: wh, off: [-3.4, -1.5, 1.0], color: 0x1a1a1a, scale: [1.3, 1.3, 1.3] }, { geo: wh, off: [3.4, -1.5, 1.0], color: 0x1a1a1a, scale: [1.3, 1.3, 1.3] },
        { geo: wh, off: [-3.4, -1.5, -1.0], color: 0x1a1a1a, scale: [1.3, 1.3, 1.3] }, { geo: wh, off: [3.4, -1.5, -1.0], color: 0x1a1a1a, scale: [1.3, 1.3, 1.3] }] };
    },
    ac: function (k) { // rooftop HVAC unit on rails
      var T = k.T;
      var fan = k.geo('fan', function () { return new T.CylinderGeometry(0.5, 0.5, 0.1, 16); });
      return { size: [2.2, 1.6, 1.6], parts: [
        { size: [2.2, 1.6, 1.6], off: [0, 0, 0], color: 0xc8ccd0, tex: 'corrugated' },
        { geo: fan, off: [-0.5, 0.82, 0], color: 0x2a2a2a }, { geo: fan, off: [0.55, 0.82, 0], color: 0x2a2a2a }] };
    }
  };

  // ==================================================================
  // Course: sections laid out along +Z with a cursor (z, top)
  // ==================================================================
  function Course(k, st) {
    this.k = k; this.st = st; this.z = -6; this.top = 0; this.x = 0;
  }
  // walkable slab (collision 0.6 thick) + its visual base
  Course.prototype.slab = function (x, z0, z1, w, top, o) {
    o = o || {};
    var k = this.k, st = this.st;
    var tex = o.tex || st.floor.tex, tint = o.tint != null ? o.tint : st.floor.tint;
    k.solid([w, 0.6, z1 - z0], [x, top - 0.3, (z0 + z1) / 2], tint, { tex: tex, mat: o.mat });
    k.footprint.push(k.tBox({ x: x, z: (z0 + z1) / 2, w: w, d: z1 - z0 }));
    var b = o.base === false ? null : (o.base || st.base);
    if (b) {
      if (b.mode === 'pillars') {
        var h = top - 0.6 - b.bottom;
        for (var z = z0 + 0.8; z < z1; z += 6) {
          [-1, 1].forEach(function (s) { k.deco([0.7, h, 0.7], [x + s * (w / 2 - 0.7), b.bottom + h / 2, Math.min(z, z1 - 0.8)], b.tint, { tex: b.tex }); });
        }
        k.deco([w - 0.4, 0.6, z1 - z0 - 0.2], [x, top - 0.9, (z0 + z1) / 2], b.tint, { tex: b.tex });
      } else {
        var hh = top - 0.6 - b.bottom;
        if (hh > 0.05) k.deco([w - (b.inset || 0), hh, z1 - z0 - (b.inset || 0)], [x, b.bottom + hh / 2, (z0 + z1) / 2], b.tint, { tex: b.tex, kind: b.kind });
      }
    }
    if (st.edge && o.edge !== false) {
      var e = st.edge;
      k.deco([e.w || 0.25, 0.02, z1 - z0], [x - w / 2 + (e.w || 0.25) / 2 + 0.05, top + 0.01, (z0 + z1) / 2], e.tint, { tex: e.tex });
      k.deco([e.w || 0.25, 0.02, z1 - z0], [x + w / 2 - (e.w || 0.25) / 2 - 0.05, top + 0.01, (z0 + z1) / 2], e.tint, { tex: e.tex });
    }
  };
  // fences/rails (collision 1.2 tall) in the level style
  Course.prototype.fence = function (x, z0, z1, top, style) {
    var k = this.k;
    style = style || this.st.fence;
    var h = 1.2, len = z1 - z0, zc = (z0 + z1) / 2;
    if (style === 'jersey') { k.solid([0.55, h, len], [x, top + h / 2, zc], 0xb8b6ae, { tex: 'concrete' }); return; }
    if (style === 'parapet') { k.solid([0.45, h, len], [x, top + h / 2, zc], 0xffffff, { tex: 'brick' }); k.deco([0.6, 0.12, len], [x, top + h + 0.06, zc], 0xa8a6a0, { tex: 'concrete' }); return; }
    if (style === 'container') { k.solid([0.5, h, len], [x, top + h / 2, zc], 0x5a6a7a, { tex: 'corrugated' }); return; }
    k.solid([0.3, h, len], [x, top + h / 2, zc], 0, { invisible: true });
    var wood = style === 'wood';
    var pc = wood ? 0x8a6a48 : 0x6a7076, tex = wood ? 'planks' : 'metal';
    for (var z = z0 + 0.1; z <= z1 + 0.01; z += 2) k.deco([wood ? 0.14 : 0.08, h, wood ? 0.14 : 0.08], [x, top + h / 2, Math.min(z, z1 - 0.05)], pc, { tex: tex });
    k.deco([0.07, 0.12, len], [x, top + h - 0.06, zc], wood ? 0x9a7a52 : 0xd8b020, { tex: wood ? 'planks' : '' });
    k.deco([0.05, 0.08, len], [x, top + h * 0.55, zc], pc, { tex: tex });
  };
  Course.prototype.fences = function (z0, z1, w, top, style, dash) {
    var x = this.x;
    if (style === 'none') return;
    if (dash) {
      for (var z = z0; z < z1 - 0.5; z += dash[0] + dash[1]) {
        var e = Math.min(z + dash[0], z1);
        this.fence(x - w / 2 + 0.2, z, e, top, style); this.fence(x + w / 2 - 0.2, z, e, top, style);
      }
      return;
    }
    this.fence(x - w / 2 + 0.2, z0, z1, top, style); this.fence(x + w / 2 - 0.2, z0, z1, top, style);
  };
  // solid side walls for slopes/stairs (from the low floor to 1.2 m above the high end)
  Course.prototype.sideWalls = function (z0, z1, w, lo, hi, style) {
    style = style || this.st.fence;
    if (style === 'none') return;
    var tex = style === 'wood' ? 'planks' : style === 'parapet' ? 'brick' : style === 'container' ? 'corrugated' : style === 'metal' ? 'metal' : 'concrete';
    var tint = style === 'wood' ? 0x8a6a48 : style === 'container' ? 0x5a6a7a : style === 'metal' ? 0x7a8086 : 0xb8b6ae;
    var h = hi + 1.2 - lo + 0.6;
    for (var s = -1; s <= 1; s += 2) this.k.solid([0.35, h, z1 - z0], [this.x + s * (w / 2 - 0.18), lo - 0.6 + h / 2, (z0 + z1) / 2], tint, { tex: tex });
  };
  Course.prototype.pad = function (len, o) {
    o = o || {};
    var w = o.w || 10;
    this.slab(this.x, this.z, this.z + len, w, this.top, o);
    if (o.fence !== 'none' && o.fence !== false) this.fences(this.z, this.z + len, w, this.top, o.fence, o.dash);
    this.z += len;
  };
  Course.prototype.cp = function (o) {
    o = o || {};
    var len = o.len || 5;
    this.pad(len, o);
    this.k.checkpoint(this.x, this.z - len / 2, this.top, o.w || 10);
    if (o.pu) this.k.powerup(this.x + (o.pu === true ? 0 : o.pu), this.top, this.z - 1);
  };
  Course.prototype.pu = function (dx, dz) { this.k.powerup(this.x + (dx || 0), this.top, this.z + (dz || 0)); };
  Course.prototype.start = function (o) {
    o = o || {};
    var w = o.w || 12, k = this.k;
    this.z = -6;
    this.slab(this.x, -6, 6, w, this.top, o);
    this.fences(-6, 6, w, this.top, o.fence);
    k.solid([w, 1.2, 0.4], [this.x, this.top + 0.6, -6.2], 0xb8b6ae, { tex: 'concrete' });
    k.gantry(this.x, 4.5, this.top, w - 2, false, this.st.truss);
    this.z = 6;
    this.spawn = { x: this.x, y: this.top + 0.05, z: -1 };
  };
  Course.prototype.finish = function (o) {
    o = o || {};
    var w = o.w || 12, len = o.len || 14, k = this.k;
    var z0 = this.z;
    this.slab(this.x, z0, z0 + len, w, this.top, o);
    this.fences(z0, z0 + len, w, this.top, o.fence);
    k.solid([w, 1.2, 0.4], [this.x, this.top + 0.6, z0 + len + 0.2], 0xb8b6ae, { tex: 'concrete' });
    var fz = z0 + len - 5;
    k.gantry(this.x, fz, this.top, w - 2, true, this.st.truss);
    this.z = z0 + len;
    this.finishBox = this.k.tBox({ x: this.x, y: this.top + 2.5, z: fz + 0.6, w: w, h: 5, d: 2 }); this.finishBox.yaw = this.k.xf.yaw;
  };

  // sliding blockers crossing a fenced lane
  Course.prototype.bumpers = function (o) {
    var k = this.k, len = o.len || 26, w = o.w || 10, z0 = this.z, top = this.top;
    this.slab(this.x, z0, z0 + len, w, top, o);
    this.fences(z0, z0 + len, w, top, o.fence, o.dash);
    var n = o.n || 3;
    for (var i = 0; i < n; i++) {
      var sk = SKIN[o.skin || 'cart'](k, o.colors ? o.colors[i % o.colors.length] : null);
      var z = z0 + (i + 0.5) * len / n + (o.jitter ? (k.rng() - 0.5) * 2 : 0);
      var y = top + sk.size[1] / 2 + 0.06 + (o.lift || 0);
      var amp = o.amp || (w / 2 - 0.5 - sk.size[0] / 2);
      var m = k.kin(sk.parts, [this.x, y, z]);
      m.fn = fSlide([this.x, y, z], [1, 0, 0], amp, (o.period || 3.4) + i * 0.37, i * 2.1 + k.rng());
    }
    this.z += len;
  };
  // stepping platforms over the void; rises are relative to the current top
  Course.prototype.gaps = function (o) {
    var n = o.n || 3, len = o.len || 4, gap = o.gap || 1.5, w = o.w || 7, rises = o.rises || [];
    for (var i = 0; i < n; i++) {
      this.z += gap;
      this.top += rises[i] || 0;
      this.slab(this.x + (o.xs ? o.xs[i] : 0), this.z, this.z + len, w, this.top, o);
      this.z += len;
    }
    this.z += gap;
  };
  // swinging heavy objects across the lane (axis Z)
  Course.prototype.hammers = function (o) {
    var k = this.k, n = o.n || 2, sp = o.spacing || 5.5, w = o.w || 7, z0 = this.z, top = this.top;
    var len = n * sp + 2;
    this.slab(this.x, z0, z0 + len, w, top, o);
    this.fences(z0, z0 + len, w, top, o.fence, o.dash);
    for (var i = 0; i < n; i++) this.hammer(this.x, z0 + 1 + sp * (i + 0.5), top, o.kind || 'wreck', o.period || 3.1, i * 2.2 + (o.ph || 0), o.gantryW || w + 2.5);
    this.z += len;
  };
  Course.prototype.hammer = function (x, z, top, kind, period, ph, gw) {
    var k = this.k, L = 6.5, headLow = top + 0.35;
    var parts = [], py;
    if (kind === 'wreck') {
      var r = 0.85;
      py = headLow + 2 * r + L - r;
      for (var c = 0; c < 10; c++) parts.push({ size: [0.1, L / 10 - 0.05, 0.22], off: [0, -(c + 0.5) * (L - r) / 10, 0], rot: [0, c % 2 ? Math.PI / 2 : 0, 0], color: 0x3a3a3a, tex: 'metal', nobody: true });
      parts.push({ sph: true, r: r, off: [0, -(L), 0], color: 0x2c2e30, tex: 'metal' });
      parts.push({ size: [0.35, 0.35, 0.35], off: [0, -(L - r) - 0.1, 0], color: 0x2c2e30, nobody: true });
    } else if (kind === 'tire') {
      py = headLow + 1.3 + L - 0.65;
      var T = k.T;
      var torus = k.geo('tire', function () { return new T.TorusGeometry(0.55, 0.22, 10, 18); });
      parts.push({ size: [0.04, L - 0.4, 0.04], off: [-0.35, -(L - 0.4) / 2, 0], rot: [0, 0, -0.06], color: 0xc8b890, nobody: true });
      parts.push({ size: [0.04, L - 0.4, 0.04], off: [0.35, -(L - 0.4) / 2, 0], rot: [0, 0, 0.06], color: 0xc8b890, nobody: true });
      parts.push({ geo: torus, off: [0, -L, 0], color: 0x1e1e1e });
      parts.push({ size: [1.5, 1.4, 0.5], off: [0, -L, 0], invisible: true });
    } else { // hook carrying a concrete block / crate
      py = headLow + 1.4 + L - 0.7 + 0.9;
      parts.push({ size: [0.06, L - 0.9, 0.06], off: [-0.15, -(L - 0.9) / 2, 0], color: 0x222222, nobody: true });
      parts.push({ size: [0.06, L - 0.9, 0.06], off: [0.15, -(L - 0.9) / 2, 0], color: 0x222222, nobody: true });
      parts.push({ size: [0.6, 0.5, 0.4], off: [0, -(L - 0.9), 0], color: 0xe0a820, tex: 'metal', nobody: true });
      parts.push({ size: [1.9, 1.4, 1.4], off: [0, -L - 0.2, 0], color: kind === 'crate' ? 0xffffff : 0xb0aea6, tex: kind === 'crate' ? 'crate' : 'concrete' });
      parts.push({ size: [0.04, 0.9, 0.04], off: [-0.6, -(L - 0.45), 0], rot: [0, 0, 0.6], color: 0x222222, nobody: true });
      parts.push({ size: [0.04, 0.9, 0.04], off: [0.6, -(L - 0.45), 0], rot: [0, 0, -0.6], color: 0x222222, nobody: true });
    }
    var m = k.kin(parts, [x, py, z]);
    m.fn = fSwing(k.C, [x, py, z], [0, 0, 1], 1.0, period, ph);
    // support frame (decor)
    var wood = kind === 'tire';
    var col = wood ? 0x7a5a3c : (this.st.truss || 0xd0a020), tex = wood ? 'planks' : 'truss', th = wood ? 0.3 : 0.6;
    var bottom = this.st.frameBottom != null ? this.st.frameBottom : top - 6;
    k.deco([th, py + 0.5 - bottom, th], [x - gw / 2, (py + 0.5 + bottom) / 2, z], col, { tex: tex });
    k.deco([th, py + 0.5 - bottom, th], [x + gw / 2, (py + 0.5 + bottom) / 2, z], col, { tex: tex });
    k.deco([gw + th, th, th], [x, py + 0.5, z], col, { tex: tex });
  };
  // rotating arm(s) on a plaza; low arm at pelvis height (jump it), optional high arm
  Course.prototype.plaza = function (o) {
    var k = this.k, len = o.len || 15, w = o.w || 13, z0 = this.z, top = this.top;
    this.slab(this.x, z0, z0 + len, w, top, o);
    this.fences(z0, z0 + len, w, top, o.fence);
    var zc = z0 + len / 2, R = o.R || Math.min(w / 2 - 0.8, len / 2 - 1);
    this.sweeper(this.x, zc, top, R, 1.0, o.omega || 1.3, 0, o.kind || 'barrier', o.arms || 1);
    if (o.high) this.sweeper(this.x, zc, top, R * 0.7, 2.2, -(o.omega || 1.3) * 0.65, 1.0, o.highKind || o.kind || 'barrier', 1, true);
    this.z += len;
    return zc;
  };
  Course.prototype.sweeper = function (x, z, top, R, h, omega, ph, kind, arms, noHub) {
    var k = this.k, parts = [];
    for (var i = 0; i < arms; i++) {
      var a = i * Math.PI / arms;
      if (kind === 'jib') {
        parts.push({ size: [2 * R, 0.6, 0.6], off: [0, 0, 0], rot: [0, a, 0], color: 0xe0b020, tex: 'truss', uvScale: 0.6, nobody: true });
        parts.push({ size: [2 * R, 0.45, 0.45], off: [0, 0, 0], rot: [0, a, 0], invisible: true });
      } else if (kind === 'pipe') {
        parts.push({ size: [2 * R, 0.4, 0.4], off: [0, 0, 0], rot: [0, a, 0], color: 0x8a8e92, tex: 'metal' });
      } else {
        parts.push({ size: [2 * R, 0.32, 0.32], off: [0, 0, 0], rot: [0, a, 0], color: 0xffffff, tex: 'barrier' });
      }
    }
    if (!noHub) {
      parts.push({ size: [0.9, h + 0.4, 0.9], off: [0, -(h + 0.4) / 2 + 0.2, 0], color: kind === 'barrier' ? 0xd8d8d0 : 0x5a5e62, tex: 'metal' });
      parts.push({ size: [1.1, 0.4, 1.1], off: [0, 0.35, 0], color: kind === 'jib' ? 0xe0b020 : 0xc8231e, tex: 'metal', nobody: true });
    } else {
      parts.push({ size: [0.5, 0.5, 0.5], off: [0, 0, 0], color: 0x5a5e62, tex: 'metal', nobody: true });
      k.deco([0.25, h + 2.2, 0.25], [x, top + h + 1.2, z], 0x5a5e62, { tex: 'metal' });
    }
    var y = top + h;
    var m = k.kin(parts, [x, y, z]);
    m.fn = fSpin(k.C, [x, y, z], [0, 1, 0], omega, ph);
    return m;
  };
  // moving platforms over the void (sliding along X), then continue at same top
  Course.prototype.moving = function (o) {
    var k = this.k, n = o.n || 4, pw = o.pw || 4.5, pd = o.pd || 4, gap = 0.5, top = this.top;
    for (var i = 0; i < n; i++) {
      var z = this.z + gap + pd / 2 + i * (pd + gap);
      var parts = this.platformSkin(o.skin || 'barge', pw, pd);
      var m = k.kin(parts, [this.x, top - 0.3, z]);
      m.fn = fSlide([this.x, top - 0.3, z], [1, 0, 0], o.amp || 3, o.period || 5, i * (o.dph || 0.7));
    }
    this.z += gap + n * (pd + gap);
  };
  Course.prototype.platformSkin = function (skin, pw, pd) {
    if (skin === 'duck') return this.duckSkin(pw, pd);
    if (skin === 'barge') return [
      { size: [pw, 0.6, pd], off: [0, 0, 0], color: 0xa08a6a, tex: 'planks' },
      { size: [pw + 0.3, 1.2, pd + 0.3], off: [0, -0.85, 0], color: 0x2e3a44, tex: 'metal', nobody: true },
      { size: [pw + 0.36, 0.14, pd + 0.36], off: [0, -0.3, 0], color: 0xc8402a, nobody: true }];
    if (skin === 'flatcar') return [
      { size: [pw, 0.6, pd], off: [0, 0, 0], color: 0x6a6e72, tex: 'metal' },
      { size: [pw - 0.6, 0.6, pd - 0.6], off: [0, -0.6, 0], color: 0x222426, tex: 'metal', nobody: true },
      { size: [0.12, 0.2, pd], off: [-pw / 2 + 0.1, 0.38, 0], color: 0xd8b020, nobody: true },
      { size: [0.12, 0.2, pd], off: [pw / 2 - 0.1, 0.38, 0], color: 0xd8b020, nobody: true }];
    return [ // pallet / scaffold deck
      { size: [pw, 0.6, pd], off: [0, 0, 0], color: 0xc0a070, tex: 'planks' },
      { size: [pw - 0.2, 0.5, pd - 0.2], off: [0, -0.5, 0], color: 0x8a6a48, tex: 'planks', nobody: true }];
  };
  // collapsing tiles (pure function of t, always a path in every row)
  Course.prototype.tiles = function (o) {
    var k = this.k, T = k.T, cols = o.cols || 3, rows = o.rows || 5, size = o.size || 3.4, gap = 0.2, period = o.period || 5;
    var pitch = size + gap, top = this.top;
    var keys = [[0, 0], [0.5, 0], [0.56, -0.15], [0.62, -0.15], [0.7, -9], [0.86, -9], [1, 0]];
    var warn = new T.Color(0xd03a1a);
    var tex = o.skin === 'grate' ? 'metal' : o.skin === 'crate' ? 'crate' : 'planks';
    var tint = o.skin === 'grate' ? 0x9a9ea2 : o.skin === 'crate' ? 0xffffff : 0xc0a078;
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var cx = this.x + (c - (cols - 1) / 2) * pitch, cz = this.z + gap + size / 2 + r * pitch, cy = top - 0.4;
      var mat = new T.MeshLambertMaterial({ map: k.tex(tex), color: tint });
      k.matCache['tile' + r + '_' + c] = mat;
      var ph = (pmod(c / cols + r * 0.37, 1) + (k.rng() - 0.5) * 0.04) * period;
      var parts = [{ size: [size, 0.8, size], off: [0, 0, 0], material: mat, tex: tex }];
      if (o.skin === 'crate') parts.push({ size: [size * 0.9, 1.6, size * 0.9], off: [0, -1.2, 0], material: mat, tex: tex, nobody: true });
      var m = k.kin(parts, [cx, cy, cz]);
      m.fn = fKeyed([cx, cy, cz], [0, 1, 0], keys, period, ph);
      (function (mat, tint, ph) {
        var base = new T.Color(tint);
        k.updaters.push(function (t) {
          var u = pmod(t + ph, period) / period, f = 0;
          if (u > 0.38 && u < 0.7) f = Math.sin(t * 22) > 0 ? 1 : 0.35;
          mat.color.copy(base).lerp(warn, f * 0.75);
        });
      })(mat, tint, ph);
    }
    this.z += gap + rows * pitch + gap;
  };
  // tilting slabs (rotate about Z)
  Course.prototype.tilts = function (o) {
    var k = this.k, n = o.n || 3, w = o.w || 8, d = o.d || 4.8, gap = 0.4, top = this.top;
    for (var i = 0; i < n; i++) {
      var z = this.z + gap + d / 2 + i * (d + gap);
      var parts = [{ size: [w, 0.6, d], off: [0, 0, 0], color: o.tint || 0xb09070, tex: o.tex || 'planks' },
        { size: [0.8, 3, 0.8], off: [0, -1.8, 0], color: 0x6a5a4a, tex: 'metal', nobody: true }];
      var m = k.kin(parts, [this.x, top - 0.3, z]);
      m.fn = fSwing(k.C, [this.x, top - 0.3, z], [0, 0, 1], o.amp || 0.2, o.period || 4, i * 2.0);
    }
    this.z += gap + n * (d + gap);
  };
  // side pistons pushing heavy objects across the lane (open edges)
  Course.prototype.pistons = function (o) {
    var k = this.k, n = o.n || 3, sp = o.spacing || 5, w = o.w || 8, z0 = this.z, top = this.top;
    var len = n * sp + 2;
    this.slab(this.x, z0, z0 + len, w, top, { tex: o.tex, tint: o.tint, mat: o.mat });
    for (var i = 0; i < n; i++) {
      var side = i % 2 ? 1 : -1;
      this.piston(this.x, z0 + 1 + sp * (i + 0.5), top, w / 2, o.reach || 3.4, o.period || 3.0, i * (o.dph || 1.0), side, o.skin || 'block');
    }
    this.z += len;
  };
  Course.prototype.piston = function (x, z, top, laneHalf, reach, period, ph, side, skin) {
    var k = this.k;
    var w = 2.8, h = 1.8, d = 2.2;
    var xRet = x + side * (laneHalf + w / 2 + 0.05);
    var keys = [[0, 0], [0.45, 0], [0.55, reach], [0.72, reach], [1, 0]];
    var parts;
    if (skin === 'container') parts = [{ size: [w, h, d], off: [0, 0, 0], color: 0x2a5a7a, tex: 'corrugated' }];
    else if (skin === 'buffer') parts = [{ size: [w, h, d], off: [0, 0, 0], color: 0x3a3e42, tex: 'metal' },
      { size: [0.3, h * 0.7, d * 0.8], off: [-side * (w / 2 + 0.1), 0, 0], color: 0xffffff, tex: 'barrier', nobody: true }];
    else parts = [{ size: [w, h, d], off: [0, 0, 0], color: 0xb4b2aa, tex: 'concrete' },
      { size: [0.12, h + 0.04, d + 0.04], off: [-side * (w / 2 - 0.3), 0, 0], color: 0xffffff, tex: 'stripes', nobody: true }];
    parts.push({ size: [w * 2, 0.4, 0.4], off: [side * w, 0, 0], color: 0x9aa0a6, tex: 'metal', nobody: true });
    var y = top + 0.15 + h / 2;
    var m = k.kin(parts, [xRet, y, z]);
    m.fn = fKeyed([xRet, y, z], [-side, 0, 0], keys, period, ph);
    var hx = x + side * (laneHalf + w + 0.9);
    k.solid([1.6, h + 1.4, d + 1.2], [hx, top + (h + 1.4) / 2 - 0.2, z], 0x5a5e62, { tex: 'metal' });
    k.solid([w + 1.2, 0.6, d + 1.2], [x + side * (laneHalf + w / 2 + 0.6), top - 0.35, z], 0x8a8a86, { tex: 'concrete' });
  };
  // conveyor belts (fixed position + velocity)
  Course.prototype.conveyors = function (o) {
    var k = this.k, T = k.T, len = o.len || 18, speeds = o.speeds || [3, -4, -1.5], lw = 3.6, top = this.top, z0 = this.z;
    var w = speeds.length * (lw + 0.2) + 0.8;
    this.slab(this.x, z0, z0 + len, w, top - 1.0, { base: this.st.base, edge: false, tint: 0x3a3a3c, tex: 'metal' });
    var self = this;
    speeds.forEach(function (vz, i) {
      var x = self.x + (i - (speeds.length - 1) / 2) * (lw + 0.2);
      var cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
      var g = cv.getContext('2d');
      g.fillStyle = '#2b2b2d'; g.fillRect(0, 0, 64, 64);
      g.fillStyle = 'rgba(255,255,255,0.06)'; for (var y = 0; y < 64; y += 8) g.fillRect(0, y, 64, 3);
      g.strokeStyle = vz > 0 ? '#e8e8e0' : '#e0a020'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath();
      if (vz > 0) { g.moveTo(18, 22); g.lineTo(32, 40); g.lineTo(46, 22); } else { g.moveTo(18, 42); g.lineTo(32, 24); g.lineTo(46, 42); }
      g.stroke();
      var tex = new T.CanvasTexture(cv); tex.wrapS = tex.wrapT = T.RepeatWrapping;
      var rep = Math.round(len / 2.4); tex.repeat.set(1, rep);
      k.textures.push(tex);
      var mat = new T.MeshLambertMaterial({ map: tex });
      k.matCache['belt' + z0 + '_' + i] = mat;
      var cy = top - 0.4;
      var m = k.kin([{ size: [lw, 0.8, len], off: [0, 0, 0], material: mat },
        { geo: k.geo('roller', function () { var gg = new T.CylinderGeometry(0.42, 0.42, lw + 0.1, 12); gg.rotateZ(Math.PI / 2); return gg; }), off: [0, 0, len / 2], color: 0x5a5e62 },
        { geo: k.geo('roller', function () { return null; }), off: [0, 0, -len / 2], color: 0x5a5e62 }], [x, cy, z0 + len / 2]);
      m.fn = fConveyor([x, cy, z0 + len / 2], [0, 0, vz]);
      k.updaters.push(function (t) { tex.offset.y = pmod(vz * t * rep / len, 1); });
      if (i > 0) k.solid([0.2, 0.3, len], [x - lw / 2 - 0.1, top + 0.05, z0 + len / 2], 0xd8b020, { tex: 'stripes' });
    });
    this.fences(z0, z0 + len, w, top, o.fence);
    this.z += len;
  };
  // walls with roller shutters (always at least one open)
  Course.prototype.doors = function (o) {
    var k = this.k, walls = o.walls || 2, top = this.top, z0 = this.z, w = 12;
    var len = walls * 7 + 3;
    this.slab(this.x, z0, z0 + len, w, top, o);
    this.fences(z0, z0 + len, w, top, o.fence);
    var self = this;
    var wallTex = o.wallTex || 'brick', wallTint = o.wallTint || 0xffffff;
    for (var wi = 0; wi < walls; wi++) {
      var z = z0 + 4 + wi * 7;
      var x = this.x;
      [[-6, -4.9], [-2.3, -1.3], [1.3, 2.3], [4.9, 6]].forEach(function (p) { k.solid([p[1] - p[0], 4.4, 1], [x + (p[0] + p[1]) / 2, top + 2.2, z], wallTint, { tex: wallTex }); });
      k.solid([12, 2.4, 1], [x, top + 4.6, z], wallTint, { tex: wallTex });
      k.deco([12.1, 0.12, 1.1], [x, top + 3.4, z], 0x5a5e62, { tex: 'metal' });
      if (o.graffiti) k.decal(x - 3.6 + (wi % 2) * 7.2, top + 4.6, z - 0.52, 3.2, Math.PI);
      var phs = wi % 2 ? [0.5, 0.17, 0.83] : [0, 0.33, 0.67];
      // roller shutters: closed bottom edge stays 1 m above the floor (never pins a player
      // against the ground; a dive can slip underneath), open = rolled up behind the lintel
      [-3.6, 0, 3.6].forEach(function (dx, i) {
        var period = 4.5;
        var keys = [[0, 0], [0.12, 2.3], [0.55, 2.3], [0.66, 0], [1, 0]];
        var m = k.kin([{ size: [2.5, 2.4, 0.3], off: [0, 0, 0], color: o.doorTint || 0x8a9aa6, tex: 'corrugated', uvScale: 1.2 },
          { size: [2.55, 0.2, 0.35], off: [0, -1.1, 0], color: 0xd8b020, tex: 'stripes', nobody: true }], [x + dx, top + 2.2, z - 0.7]);
        m.fn = fKeyed([x + dx, top + 2.2, z - 0.7], [0, 1, 0], keys, period, phs[i] * period);
      });
    }
    this.z += len;
  };
  Course.prototype.stairs = function (o) {
    var k = this.k, n = o.n || 5, rise = o.rise || 0.5, d = o.d || 1, w = o.w || 10;
    var bottom = this.st.base ? this.st.base.bottom : this.top - 2;
    for (var i = 0; i < n; i++) {
      var top = this.top + rise * (i + 1);
      k.solid([w, top - bottom, d], [this.x, (top + bottom) / 2, this.z + d * (i + 0.5)], o.tint || this.st.floor.tint, { tex: o.tex || this.st.floor.tex });
    }
    this.sideWalls(this.z, this.z + n * d, w, this.top, this.top + rise * n, o.fence);
    this.z += n * d; this.top += rise * n;
  };
  Course.prototype.ramp = function (o) {
    var len = o.len || 10, dy = o.dy, w = o.w || 9;
    this.k.ramp(this.x, this.z, this.top, this.z + len, this.top + dy, w, o.tint || this.st.floor.tint, { mat: o.mat, tex: o.tex || this.st.floor.tex });
    var lo = Math.min(this.top, this.top + dy);
    if (o.fence !== 'none') this.sideWalls(this.z, this.z + len, w, lo, lo + Math.abs(dy), o.fence);
    if (this.st.base) { var b = this.st.base; var h = lo - 0.6 - b.bottom; if (h > 0.1) this.k.deco([w - 0.5, h, len], [this.x, b.bottom + h / 2, this.z + len / 2], b.tint, { tex: b.tex }); }
    this.z += len; this.top += dy;
  };
  // twin lifts (opposite phases) up to a higher level
  Course.prototype.elevators = function (o) {
    // lifts rest 0.45 above the floor (a step up); each deck sits on a solid column that
    // sinks into the floor, so a raised lift never leaves a space to be crushed in.
    var k = this.k, rise = o.rise || 3.5, top = this.top, z = this.z + 2.425;
    this.slab(this.x, this.z, this.z + 4.6, 12, top, { edge: false });
    this.fences(this.z, this.z + 4.6, 12, top, o.fence);
    [-2.95, 2.95].forEach(function (dx, i) {
      var keys = [[0, 0], [0.12, 0], [0.5, rise - 0.45], [0.62, rise - 0.45], [1, 0]];
      var parts = [{ size: [5.7, 0.4, 4.25], off: [0, 0, 0], color: 0x8a8e92, tex: 'metal' },
        { size: [0.08, 1.1, 4.25], off: [dx > 0 ? 2.8 : -2.8, 0.75, 0], color: 0xd8b020, nobody: true },
        { size: [5.7, 0.08, 0.08], off: [0, 0.21, -2.08], color: 0xd8b020, nobody: true },
        { size: [5.7, 0.08, 0.08], off: [0, 0.21, 2.08], color: 0xd8b020, nobody: true },
        // solid scissor column under the deck: nothing can get under a raised lift
        { size: [5.5, rise + 0.6, 4.05], off: [0, -0.2 - (rise + 0.6) / 2, 0], color: 0x4a4e52, tex: 'truss', uvScale: 1.0 }];
      var m = k.kin(parts, [this.x + dx, top + 0.25, z]);
      m.fn = fKeyed([this.x + dx, top + 0.25, z], [0, 1, 0], keys, o.period || 6.0, i * (o.period || 6.0) / 2);
      k.deco([0.5, rise + 8, 0.5], [this.x + dx * 2.1, top + rise / 2 - 1, z], 0xd8b020, { tex: 'truss' });
    }, this);
    // wall in front of the upper level (no walking underneath it)
    k.solid([12, rise + 0.6, 0.5], [this.x, top + (rise - 0.6) / 2, this.z + 4.6 + 0.25], 0x9a968c, { tex: 'concrete' });
    this.z += 4.6;
    this.top += rise;
  };
  Course.prototype.turntable = function (o) {
    var k = this.k, R = o.R || 6, top = this.top, zc = this.z + 0.2 + R;
    var tt = k.kin([
      { cyl: true, r: R, len: 0.8, seg: 28, off: [0, 0, 0], rot: [Math.PI / 2, 0, 0], color: o.tint || 0x7a7e82, tex: 'metal' },
      { size: [1, 1.6, 4], off: [R * 0.5, 1.2, 0], color: 0xc8231e, tex: 'metal' },
      { size: [1, 1.6, 4], off: [-R * 0.5, 1.2, 0], color: 0xc8231e, tex: 'metal' },
      { size: [0.3, 0.04, 2 * R - 0.4], off: [0, 0.42, -0.9], color: 0x6a5a48, nobody: true },
      { size: [0.3, 0.04, 2 * R - 0.4], off: [0, 0.42, 0.9], color: 0x6a5a48, nobody: true }], [this.x, top - 0.4, zc]);
    tt.fn = fSpin(k.C, [this.x, top - 0.4, zc], [0, 1, 0], o.omega || 0.6, 0);
    var b = this.st.base;
    if (b) k.deco([R * 2 + 0.6, top - 0.8 - b.bottom, R * 2 + 0.6], [this.x, (top - 0.8 + b.bottom) / 2, zc], b.tint, { tex: b.tex });
    this.z = zc + R + 0.2;
  };
  Course.prototype.trampoline = function (x, z, top) {
    var k = this.k;
    k.solid([2.6, 0.25, 2.6], [x, top + 0.12, z], 0x3a6ab0, { mat: 'bouncy', tex: 'stripes' });
    k.deco([2.9, 0.1, 2.9], [x, top + 0.05, z], 0x2a2a2a);
  };
  Course.prototype.pistonStairs = function (o) {
    var k = this.k, n = o.n || 6, top = this.top;
    for (var i = 0; i < n; i++) {
      var base = top + 0.5 * (i + 1), cz = this.z + 0.05 + i * 2.05 + 1;
      var m = k.kin([{ size: [8, 4, 2], off: [0, 0, 0], color: o.tint || 0x7a7e82, tex: 'metal' },
        { size: [8.05, 0.1, 0.3], off: [0, 1.96, -0.85], color: 0xffffff, tex: 'stripes', nobody: true }], [this.x, base - 2, cz]);
      m.fn = fSlide([this.x, base - 2, cz], [0, 1, 0], 0.35, 2.5, i * 0.9);
    }
    this.z += n * 2.05 + 0.15;
    this.top += 0.5 * n + 0.5;
  };

  // ==================================================================
  // v3 additions: generic paths, co-op devices, forks, WTF set pieces
  // ==================================================================
  // Generic pose path: f(t) -> [x, y, z, rx, ry, rz] (Euler XYZ). Velocity and angular
  // velocity are central differences of the same pure function (clamped at teleports).
  function fPath(C, f) {
    var qa = new C.Quaternion(), qb = new C.Quaternion(), qi = new C.Quaternion(), qd = new C.Quaternion(), h = 1 / 240;
    return function (t, b) {
      var a = f(t - h), p = f(t), c = f(t + h);
      b.position.set(p[0], p[1], p[2]);
      var vx = (c[0] - a[0]) / (2 * h), vy = (c[1] - a[1]) / (2 * h), vz = (c[2] - a[2]) / (2 * h);
      if (vx * vx + vy * vy + vz * vz > 1600) vx = vy = vz = 0;
      b.velocity.set(vx, vy, vz);
      b.quaternion.setFromEuler(p[3] || 0, p[4] || 0, p[5] || 0, 'XYZ');
      qa.setFromEuler(a[3] || 0, a[4] || 0, a[5] || 0, 'XYZ');
      qb.setFromEuler(c[3] || 0, c[4] || 0, c[5] || 0, 'XYZ');
      qa.conjugate(qi); qb.mult(qi, qd);
      var sg = qd.w < 0 ? -1 : 1;
      var wx = sg * qd.x / h, wy = sg * qd.y / h, wz = sg * qd.z / h;
      if (wx * wx + wy * wy + wz * wz > 400) wx = wy = wz = 0;
      b.angularVelocity.set(wx, wy, wz);
    };
  }

  // ---------- signs (one shared canvas atlas, 8 rows) ----------
  Kit.prototype.sign = function (x, y, z, text, o) {
    o = o || {};
    var T = this.T;
    if (!this._signCv) {
      var cv = document.createElement('canvas'); cv.width = 512; cv.height = 1024;
      this._signCv = cv;
      this._signTex = new T.CanvasTexture(cv); this._signTex.anisotropy = 4;
      this.textures.push(this._signTex);
      this.matCache.signs = new T.MeshLambertMaterial({ map: this._signTex, side: T.DoubleSide });
    }
    var row = this.signs++ % 16, g = this._signCv.getContext('2d'), y0 = row * 64;
    g.fillStyle = o.bg || '#1f4f8a'; g.fillRect(0, y0, 512, 64);
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(4, y0 + 4, 504, 3); g.fillRect(4, y0 + 57, 504, 3);
    g.fillStyle = o.fg || '#ffffff'; g.font = 'bold 34px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    var fs = 34; while (g.measureText(text).width > 490 && fs > 16) { fs -= 2; g.font = 'bold ' + fs + 'px Arial, sans-serif'; }
    g.fillText(text, 256, y0 + 33);
    this._signTex.needsUpdate = true;
    var w = o.w || 2.8;
    var pg = new T.PlaneGeometry(w, w / 8), uv = pg.attributes.uv;
    for (var i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / 16);
    this.geoCache['sign' + this.signs + '_' + z] = pg;
    var m = new T.Mesh(pg, this.matCache.signs);
    m.position.set(x, y, z); m.rotation.y = o.rotY != null ? o.rotY : Math.PI;
    m.userData.noCamBlock = true;
    this.root.add(m);
    if (o.post !== false) { var fl = o.floor || 0; this.deco([0.1, y - fl, 0.1], [x, (y + fl) / 2, z + 0.06], 0x4a4e52, { tex: 'metal' }); }
    return m;
  };


  // ---------- forks: parallel sub-courses that merge on a full-width checkpoint ----------
  // o: { w, split, fence, top (merge top), pu, branches: [{ x (rel), w, name, bot (false = co-op), build(sub) }] }
  Course.prototype.fork = function (o) {
    var k = this.k, self = this, W = o.w || 18, split = o.split || 5;
    var zs = this.z;
    this.pad(split, { w: W, fence: o.fence });
    var z0 = this.z, top0 = this.top, mt = o.top != null ? o.top : top0;
    var subs = o.branches.map(function (b) {
      var s = new Course(k, self.st);
      s.x = self.x + b.x; s.z = z0; s.top = top0; s.w = b.w || 5;
      b.build(s);
      var dy = mt - s.top;
      if (dy < -0.01) s.ramp({ len: Math.max(3, -dy * 2.4), dy: dy, w: s.w, fence: b.fence || 'none' });
      else if (dy > 0.01) { var n = Math.ceil(dy / 0.45); s.stairs({ n: n, rise: dy / n, d: 1, w: s.w, fence: b.fence || 'none' }); }
      return s;
    });
    var z1 = Math.max.apply(null, subs.map(function (s) { return s.z; }));
    subs.forEach(function (s, i) { if (z1 - s.z > 0.05) s.pad(z1 - s.z, { w: s.w, fence: o.branches[i].fence || 'none' }); });
    this.z = z1; this.top = mt;
    k.addFork({ z0: zs, z1: z1 + 1, branches: o.branches.map(function (b, i) { return { x: subs[i].x, w: subs[i].w, name: b.name || ('b' + i), bot: b.bot !== false, coop: false }; }) });
    this.cp({ w: W, pu: o.pu != null ? o.pu : (k.forks.length % 2 ? 3 : -3), fence: o.fence, len: o.mergeLen || 5 });
    return subs;
  };

  // narrow girder / plank with no rails
  Course.prototype.beam = function (o) {
    var k = this.k, len = o.len || 10, w = o.w || 1.4, top = this.top, z0 = this.z;
    this.slab(this.x + (o.dx || 0), z0, z0 + len, w, top, { tex: o.tex || 'metal', tint: o.tint || 0x8a8e92, base: false, edge: false });
    k.deco([0.25, 0.7, len], [this.x + (o.dx || 0), top - 0.95, z0 + len / 2], o.under || 0x5a5e62, { tex: 'metal' });
    k.deco([w * 0.8, 0.12, len], [this.x + (o.dx || 0), top - 1.36, z0 + len / 2], o.under || 0x5a5e62, { tex: 'metal' });
    if (o.sweep) this.sweeper(this.x, z0 + len / 2, top, o.sweep.R || 3, 1.0, o.sweep.omega || 1.4, 0, o.sweep.kind || 'pipe', 1, true);
    this.z += len;
  };
  // platform shuttling along +z across a void (must be ridden)
  Course.prototype.ferry = function (o) {
    var k = this.k, len = o.len || 12, pw = o.pw || 4, pd = o.pd || 3.6, top = this.top, z0 = this.z;
    var travel = len - pd - 0.2, base = [this.x, top - 0.3, z0 + 0.1 + pd / 2];
    var parts = o.skin === 'hung' ? [
      { size: [pw, 0.6, pd], off: [0, 0, 0], color: o.tint || 0x2a5a7a, tex: 'corrugated' },
      { size: [0.08, 9, 0.08], off: [-pw / 2 + 0.3, 4.8, 0], color: 0x222222, nobody: true },
      { size: [0.08, 9, 0.08], off: [pw / 2 - 0.3, 4.8, 0], color: 0x222222, nobody: true },
      { size: [pw * 0.5, 0.5, 0.6], off: [0, 9.3, 0], color: 0xe0a820, tex: 'metal', nobody: true }] : this.platformSkin(o.skin || 'pallet', pw, pd);
    var m = k.kin(parts, base);
    var keys = [[0, 0], [0.18, 0], [0.5, travel], [0.68, travel], [1, 0]];
    m.fn = fKeyed(base, [0, 0, 1], keys, o.period || 7, o.ph || 0);
    this.z += len;
  };
  // jump gap -> square platform with a low sweeper -> jump gap
  Course.prototype.gapSweep = function (o) {
    var gap = o.gap || 2, mid = o.mid || 7, top = this.top;
    this.z += gap;
    this.slab(this.x, this.z, this.z + mid, mid, top, { tex: o.tex, tint: o.tint, base: o.base });
    this.sweeper(this.x, this.z + mid / 2, top, mid / 2 + gap * 0.6, 1.0, o.omega || 1.5, o.ph || 0, o.kind || 'barrier', o.arms || 1);
    this.z += mid + gap;
  };

  // ---------- co-op bonus spur (single-route levels): a side platform with power-ups,
  // reached over a sinking bridge held by lever A (main lane) or lever B (bonus platform).
  // side bonus alcove reached by a bridge that pops up on the beat (solo)
  Course.prototype.bonusSpur = function (o) {
    var k = this.k, w = o.w || 10, top = this.top, id = o.id, side = o.side || 1, G = o.gap || 8, len = 12;
    var z0 = this.z, zc = z0 + 6, x = this.x;
    this.slab(x, z0, z0 + len, w, top, { tex: o.padTex, tint: o.padTint });
    this.fence(x - side * (w / 2 - 0.2), z0, z0 + len, top);
    this.fence(x + side * (w / 2 - 0.2), z0, zc - 2.2, top);
    this.fence(x + side * (w / 2 - 0.2), zc + 2.2, z0 + len, top);
    var drop = Math.max(7, top - (this.st.killY != null ? this.st.killY : -5) + 3);
    var bx = x + side * (w / 2 + G / 2), px = x + side * (w / 2 + G + 3.5);
    var base = [bx, top - 0.3 - drop, zc];
    var m = k.kin([{ size: [G + 0.3, 0.6, 3.6], off: [0, 0, 0], color: o.tint || 0x8a8e92, tex: o.tex || 'metal' },
      { size: [G + 0.3, 0.5, 0.2], off: [0, -0.5, 1.7], color: 0xd8b020, tex: 'metal', nobody: true },
      { size: [G + 0.3, 0.5, 0.2], off: [0, -0.5, -1.7], color: 0xd8b020, tex: 'metal', nobody: true },
      { size: [0.5, drop, 0.5], off: [-G / 4, -drop / 2 - 0.3, 0], color: 0x9aa0a6, tex: 'metal', nobody: true },
      { size: [0.5, drop, 0.5], off: [G / 4, -drop / 2 - 0.3, 0], color: 0x9aa0a6, tex: 'metal', nobody: true }], base);
    // v6 solo: the bridge rises ON THE BEAT (up 4 beats of every 8), no levers
    m.fn = k.fBeat(base, [0, 1, 0], [[0, 0], [1, drop], [5, drop], [6, 0], [8, 0]], 8, 0);
    k.beatLights('spur', [{ s: [G, 0.2, 0.2], p: [bx, top + 0.15, zc - 2.0] }], 0x3aff6a, 8, 0);
    this.slab(px, zc - 3.5, zc + 3.5, 7, top, { tex: o.padTex, tint: o.padTint });
    var sub = new Course(k, this.st); sub.x = px; sub.top = top;
    sub.fence(px + side * 3.3, zc - 3.5, zc + 3.5, top);
    sub.fence(px, zc - 3.5, zc - 3.3, top);
    k.powerup(px - side * 0.5, top, zc - 1.6); k.powerup(px - side * 0.5, top, zc + 1.6); k.powerup(px + side * 1.6, top, zc);
    if (o.sign) k.sign(px, top + 3.2, zc - 3.6, o.sign, { w: 3.2, floor: top, bg: '#2a2e34', fg: '#f2c230' });
    this.z += len;
  };

  // ---------- WTF set pieces ----------
  // giant inflatable advertising mascot: wobbling sweeping arms on a plaza
  Course.prototype.mascot = function (o) {
    var k = this.k, T = k.T, len = o.len || 16, w = o.w || 13, z0 = this.z, top = this.top, x = this.x;
    this.slab(x, z0, z0 + len, w, top, o);
    this.fences(z0, z0 + len, w, top, o.fence, o.dash);
    var zc = z0 + len / 2, R = Math.min(w / 2 - 0.4, len / 2 - 0.5);
    var col = o.color || 0xd8402a, col2 = o.color2 || 0xf2c230;
    var tube = k.geo('mtube', function () { return new T.CylinderGeometry(0.75, 0.9, 1, 14); });
    // the body: stacked wobbling tube segments (visual) over a solid core
    k.solid([1.4, 4, 1.4], [x, top + 2, zc], col, { invisible: true });
    var segs = [];
    for (var i = 0; i < 5; i++) {
      var sm = new T.Mesh(tube, k.kmat(i % 2 ? col2 : col)); sm.scale.set(1, 1.3, 1); sm.castShadow = true; sm.userData.noCamBlock = false;
      k.root.add(sm); segs.push(sm);
    }
    var head = new T.Mesh(k.geo('sph0.9', function () { return new T.SphereGeometry(0.9, 18, 12); }), k.kmat(col2));
    k.root.add(head);
    var eyeL = new T.Mesh(k.unitBox, k.kmat(0x111111)); eyeL.scale.set(0.18, 0.3, 0.05); head.add(eyeL); eyeL.position.set(-0.3, 0.15, -0.86);
    var eyeR = new T.Mesh(k.unitBox, k.kmat(0x111111)); eyeR.scale.set(0.18, 0.3, 0.05); head.add(eyeR); eyeR.position.set(0.3, 0.15, -0.86);
    var mouth = new T.Mesh(k.unitBox, k.kmat(0x111111)); mouth.scale.set(0.6, 0.1, 0.05); head.add(mouth); mouth.position.set(0, -0.3, -0.86);
    var om = o.omega || 1.2;
    var yawF = function (t) { return 1.3 * Math.sin(om * t) + 0.5 * Math.sin(2.7 * om * t + 1); };
    k.updaters.push(function (t) {
      var bx = 0, bz = 0;
      for (var i = 0; i < segs.length; i++) {
        var lean = 0.12 * Math.sin(t * 2.3 + i * 0.9) * (i + 1) * 0.5, lz = 0.1 * Math.cos(t * 1.7 + i) * (i + 1) * 0.5;
        segs[i].position.set(x + bx, top + 0.65 + i * 1.3, zc + bz);
        segs[i].rotation.set(lz, 0, lean);
        bx += Math.sin(lean) * 1.3; bz -= Math.sin(lz) * 1.3;
      }
      head.position.set(x + bx, top + 0.65 + 5 * 1.3 + 0.2, zc + bz);
      head.rotation.set(0.2 * Math.sin(t * 3), yawF(t) * 0.5, 0.3 * Math.sin(t * 2.2));
    });
    // flailing arms: long soft tubes at torso height
    var parts = [{ size: [2 * R, 0.6, 0.6], off: [0, 0, 0], color: col2, tex: 'stripes', uvScale: 3 },
      { size: [0.7, 0.9, 0.7], off: [R - 0.35, 0.3, 0], color: col, nobody: true }, { size: [0.7, 0.9, 0.7], off: [-R + 0.35, 0.3, 0], color: col, nobody: true }];
    var y = top + 1.15;
    var m = k.kin(parts, [x, y, zc]);
    m.fn = fPath(k.C, function (t) { return [x, y + 0.25 * Math.sin(t * 2.1), zc, 0, yawF(t) + om * 0.8 * t, 0.06 * Math.sin(t * 3.3)]; });
    if (o.high) {
      var m2 = k.kin([{ size: [2 * R * 0.75, 0.5, 0.5], off: [0, 0, 0], color: col, tex: 'stripes', uvScale: 3 }], [x, top + 2.4, zc]);
      m2.fn = fPath(k.C, function (t) { return [x, top + 2.4 + 0.3 * Math.sin(t * 1.6), zc, 0, -yawF(t + 2) - om * 0.6 * t, 0]; });
    }
    if (o.sign) k.sign(x + w / 2 - 1.5, top + 3.4, z0 + 1, o.sign, { w: 3.2, floor: top, bg: '#c8231e' });
    this.z += len;
  };
  // dancing giant traffic cones in formation
  Course.prototype.cones = function (o) {
    var k = this.k, T = k.T, len = o.len || 18, w = o.w || 14, z0 = this.z, top = this.top, x = this.x, n = o.n || 6;
    this.slab(x, z0, z0 + len, w, top, o);
    this.fences(z0, z0 + len, w, top, o.fence, o.dash);
    var zc = z0 + len / 2, Rm = Math.min(w, len) / 2 - 1.8;
    var cg = k.geo('bigcone', function () { return new T.ConeGeometry(0.85, 2.4, 14); });
    var bg = k.geo('bigconeBand', function () { return new T.CylinderGeometry(0.42, 0.56, 0.42, 14); });
    for (var i = 0; i < n; i++) {
      var parts = [{ size: [1.3, 2.0, 1.3], off: [0, 0, 0], invisible: true },
        { geo: cg, off: [0, 0.2, 0], color: 0xe8631c }, { geo: bg, off: [0, 0.45, 0], color: 0xf2f2f2 },
        { size: [1.8, 0.2, 1.8], off: [0, -1.0, 0], color: 0xe8631c, nobody: true }];
      var y0 = top + 1.1;
      var m = k.kin(parts, [x, y0, zc]);
      (function (i) {
        var a0 = i / n * TAU, om = o.omega || 0.7;
        m.fn = fPath(k.C, function (t) {
          var r = Rm * (0.55 + 0.45 * Math.sin(0.8 * t + (i % 2) * Math.PI));
          var a = a0 + om * t + 0.4 * Math.sin(1.6 * t);
          var hop = Math.abs(Math.sin(3.2 * t + i * 0.8)) * 0.35;
          return [x + Math.cos(a) * r, y0 + hop, zc + Math.sin(a) * r * (len / w), 0.12 * Math.sin(3.2 * t + i), 0, 0.15 * Math.sin(1.6 * t + i)];
        });
      })(i);
    }
    this.z += len;
  };
  // portable toilet / fountain launcher (bouncy floor), with a spray
  Course.prototype.launcher = function (x, z, top, skin) {
    var k = this.k, T = k.T;
    k.solid([1.8, 0.25, 1.8], [x, top + 0.12, z], 0x3a6ab0, { mat: 'bouncy', tex: 'stripes' });
    if (skin === 'toilet') {
      var c = 0x2a7a4a;
      k.solid([0.15, 2.6, 2.1], [x - 1.0, top + 1.3, z], c, { tex: 'corrugated' });
      k.solid([0.15, 2.6, 2.1], [x + 1.0, top + 1.3, z], c, { tex: 'corrugated' });
      k.solid([2.15, 1.1, 0.15], [x, top + 0.55, z + 1.05], c, { tex: 'corrugated' });
      k.deco([0.15, 2.6, 2.1], [x - 1.6, top + 1.3, z - 1.6], c, { tex: 'corrugated', rot: [0, -1.2, 0] }); // door blown open
      k.deco([0.7, 0.5, 0.7], [x, top + 0.45, z + 0.5], 0xf2f2ea);
      k.deco([1.0, 0.1, 0.8], [x, top + 0.72, z + 0.5], 0xe8e8e0);
    } else { // fountain basin
      k.deco([3.2, 0.3, 0.3], [x, top + 0.15, z + 1.25], 0xb8b4aa, { tex: 'concrete' });
      k.deco([0.3, 0.3, 2.8], [x - 1.45, top + 0.15, z], 0xb8b4aa, { tex: 'concrete' });
      k.deco([0.3, 0.3, 2.8], [x + 1.45, top + 0.15, z], 0xb8b4aa, { tex: 'concrete' });
    }
    var sm = new T.MeshBasicMaterial({ color: 0xd8ecff, transparent: true, opacity: 0.55, depthWrite: false });
    k.matCache['spray' + z] = sm;
    var sg = k.geo('spray', function () { return new T.CylinderGeometry(0.25, 0.5, 1, 10, 1, true); });
    var sp = new T.Mesh(sg, sm); sp.userData.noCamBlock = true; k.root.add(sp);
    k.updaters.push(function (t) { var h = 3 + 2.5 * Math.abs(Math.sin(t * 2.2)); sp.scale.set(1, h, 1); sp.position.set(x, top + h / 2 + 0.2, z); });
  };
  // pigeons / seagulls that burst away when a player runs close (cosmetic, local)
  Kit.prototype.birds = function (x0, x1, y, z, n, color) {
    var T = this.T, world = this.ctx.world, C = this.C, birds = [];
    var bm = this.kmat(color || 0x8a8e9a), wm = this.kmat(mixHex(color || 0x8a8e9a, 0x000000, 0.25));
    var bodyG = this.geo('birdBody', function () { var g = new T.SphereGeometry(0.22, 8, 6); g.scale(1, 0.9, 1.6); return g; });
    for (var i = 0; i < n; i++) {
      var g = new T.Group(), b = new T.Mesh(bodyG, bm); g.add(b);
      var wg = new T.Mesh(this.unitBox, wm); wg.scale.set(0.9, 0.04, 0.3); wg.position.y = 0.08; g.add(wg);
      var bw = this.tp(x0 + (x1 - x0) * (i + 0.5) / n, z), bx = bw[0];
      g.position.set(bx, y + 0.2, bw[1]); g.rotation.y = this.rng() * TAU; g.userData.noCamBlock = true;
      this.root0.add(g);
      birds.push({ g: g, w: wg, x: bx, z: bw[1], dir: this.rng() * TAU, fly: -1 });
    }
    this.updaters.push(function (t, dt) {
      var near = false;
      for (var i = 0; i < world.bodies.length; i++) {
        var b = world.bodies[i];
        if (!(b.collisionFilterGroup & 2) || b.type !== C.Body.DYNAMIC) continue;
        if (Math.abs(b.position.x - birds[0].x) + Math.abs(b.position.z - birds[0].z) < (x1 - x0) + 8 && Math.abs(b.position.y - y) < 4) { near = true; break; }
      }
      for (var j = 0; j < birds.length; j++) {
        var bd = birds[j];
        if (bd.fly < 0 && near) bd.fly = 0;
        if (bd.fly >= 0) {
          bd.fly += dt;
          var f = bd.fly;
          bd.g.position.set(bd.x + Math.cos(bd.dir) * f * 6, y + 0.2 + f * f * 2.2 + f * 2, bd.z + Math.sin(bd.dir) * f * 6);
          bd.g.rotation.set(0, -bd.dir + Math.PI / 2, 0);
          bd.w.scale.x = 0.9 + 0.8 * Math.abs(Math.sin(f * 30));
          bd.w.rotation.z = 0.5 * Math.sin(f * 30);
          if (f > 9 && !near) { bd.fly = -1; bd.g.position.set(bd.x, y + 0.2, bd.z); bd.w.scale.x = 0.9; bd.w.rotation.z = 0; }
        } else bd.g.position.y = y + 0.2 + (Math.sin(t * 9 + j) > 0.8 ? 0.05 : 0);
      }
    });
  };
  // a bus (or tram) crossing the course along X on a road, with warning lights
  Course.prototype.crossing = function (o) {
    var k = this.k, T = k.T, len = o.len || 9, w = o.w || 14, z0 = this.z, top = this.top, x = this.x, zc = z0 + len / 2;
    this.slab(x, z0, z0 + len, w, top, { tex: 'asphalt', tint: 0x9a9a9a, base: o.base, edge: false });
    k.deco([140, 0.04, 4.2], [x, top + 0.02, zc], 0x5a5a5e, { tex: 'asphalt', kind: 'flat' });
    for (var dz = -1; dz <= 1; dz += 2) k.deco([140, 0.05, 0.15], [x, top + 0.03, zc + dz * 2.25], 0xf2f2ea, { kind: 'flat' });
    var tram = o.skin === 'tram', L = tram ? 20 : 11, H = tram ? 3.0 : 2.9, D = 2.5;
    var bodyC = o.color || (tram ? 0xe8e4dc : 0x2a8a5a);
    var wh = wheel(T, k);
    var parts = [{ size: [L, H, D], off: [0, 0, 0], color: bodyC, tex: 'metal', uvScale: 3 },
      { size: [L - 1.2, 0.9, D + 0.04], off: [0.2, 0.55, 0], color: 0x1a2028, nobody: true },
      { size: [0.1, 0.9, 2.0], off: [L / 2 + 0.02, 0.55, 0], color: 0x1a2028, nobody: true },
      { size: [L + 0.05, 0.25, D + 0.06], off: [0, -0.5, 0], color: tram ? 0xc8231e : 0xf2c230, nobody: true },
      { size: [0.06, 0.3, 1.6], off: [L / 2 + 0.03, 1.15, 0], color: 0xffa020, emissive: 0.8, nobody: true }];
    if (!tram) [-3.4, 3.4].forEach(function (wx) { parts.push({ geo: wh, off: [wx, -H / 2, D / 2 - 0.15], color: 0x111111, scale: [1.5, 1.5, 1.5] }); parts.push({ geo: wh, off: [wx, -H / 2, -D / 2 + 0.15], color: 0x111111, scale: [1.5, 1.5, 1.5] }); });
    else parts.push({ size: [2, 1.2, 0.1], off: [0, H / 2 + 0.6, 0], color: 0x3a3a3a, nobody: true });
    var y = top + H / 2 + 0.35, P = o.period || 8, v = o.speed || 15, span = 130, run = span / v;
    var m = k.kin(parts, [x - span / 2, y, zc]);
    var ph = o.ph || 0, dirS = o.dir || 1;
    var posX = function (t) { var u = pmod(t + ph, P); return u < run ? -span / 2 + v * u : span / 2; };
    m.fn = fPath(k.C, function (t) { return [x + dirS * posX(t), y, zc, 0, dirS > 0 ? 0 : Math.PI, 0]; });
    // warning lights on both sides
    var lm = new T.MeshBasicMaterial({ color: 0x401010 }); k.matCache['xing' + zc] = lm;
    [-1, 1].forEach(function (s) {
      var px = x + s * (w / 2 + 0.6);
      k.deco([0.14, 3.2, 0.14], [px, top + 1.6, z0 - 0.3], 0x3a3e42, { tex: 'metal' });
      k.deco([1.4, 0.2, 0.06], [px, top + 2.9, z0 - 0.3], 0xffffff, { tex: 'stripes', rot: [0, 0, 0.6] });
      var lamp = new T.Mesh(k.unitBox, lm); lamp.scale.set(0.35, 0.35, 0.2); lamp.position.set(px, top + 2.4, z0 - 0.45); k.root.add(lamp);
    });
    k.updaters.push(function (t) {
      var u = pmod(t + ph, P), xx = posX(t);
      var warn = u > P - 2.5 || (u < run && Math.abs(xx) < w / 2 + 25);
      lm.color.setHex(warn && Math.sin(t * 14) > 0 ? 0xff2a1a : 0x401010);
    });
    if (o.sign) k.sign(x - w / 2 + 1.6, top + 2.4, z0 - 0.4, o.sign, { w: 2.6, floor: top, bg: '#c8231e' });
    this.z += len;
  };
  // washing-machine / cement-mixer drum to run through (rotates about Z, lifter paddles)
  Course.prototype.drum = function (o) {
    var k = this.k, T = k.T, len = o.len || 10, R = o.R || 3.2, top = this.top, x = this.x, z0 = this.z, n = 16;
    var cy = top + R, zc = z0 + len / 2, parts = [];
    var sw = TAU * (R + 0.3) / n + 0.05;
    var col = o.color || 0xc8ccd0, tex = o.tex || 'metal';
    for (var i = 0; i < n; i++) {
      var a = i / n * TAU;
      parts.push({ size: [sw, 0.3, len], off: [Math.sin(a) * (R + 0.15), -Math.cos(a) * (R + 0.15), 0], rot: [0, 0, a], color: i % 4 ? col : mixHex(col, 0x000000, 0.25), tex: tex, uvScale: 1.5 });
    }
    for (var j = 0; j < 3; j++) {
      var b = j / 3 * TAU + 0.5;
      parts.push({ size: [0.35, 1.35, len - 0.4], off: [Math.sin(b) * (R - 0.65), -Math.cos(b) * (R - 0.65), 0], rot: [0, 0, b], color: o.paddle || 0x3a6ab0, tex: 'stripes' });
    }
    var m = k.kin(parts, [x, cy, zc]);
    var om = o.omega || 0.9, dir = o.dir || 1;
    m.fn = fPath(k.C, function (t) { return [x, cy, zc, 0, 0, dir * (om * t + 0.6 * Math.sin(0.4 * t))]; });
    // front & back panels (square frame + door seal), feet
    var P = R + 0.7, pc = o.panel || 0xe8e8e2;
    [z0 - 0.25, z0 + len + 0.25].forEach(function (zz, e) {
      k.deco([2 * P + 1.4, 0.7, 0.4], [x, cy + P + 0.35, zz], pc, {});
      k.deco([0.7, 2 * P + 1.4, 0.4], [x - P - 0.35, cy, zz], pc, {});
      k.deco([0.7, 2 * P + 1.4, 0.4], [x + P + 0.35, cy, zz], pc, {});
      if (e === 0) k.addGeo('solid|metal', k.geo('seal' + R, function () { return new T.TorusGeometry(R + 0.35, 0.25, 8, 28); }), [x, cy, zz - 0.15], null, [1, 1, 1], 0x9aa0a6);
    });
    if (o.sign) k.sign(x, cy + P + 1.1, z0 - 0.5, o.sign, { w: 3.4, post: false, bg: '#1f4f8a' });
    // walk-in: short ledges at both ends
    this.z += len;
  };
  // things rolling toward the player along -z (shopping trolleys, cable drums, barrels)
  // they appear in a doorway at the far end and drop into a trench at the near end
  Course.prototype.rollers = function (o) {
    var k = this.k, T = k.T, len = o.len || 24, w = o.w || 9, top = this.top, x = this.x;
    var trench = o.trench || 2.2;
    var z0 = this.z + trench, z1 = z0 + len;
    this.slab(x, z0, z1, w, top, o);
    this.fences(z0, z1, w, top, o.fence, o.dash);
    // portal at the far end (wall with an opening over the lane)
    var pc = o.portalTint || 0xffffff, pt = o.portalTex || 'brick';
    k.solid([w, 1.6, 0.8], [x, top + 4.2, z1 - 0.4], pc, { tex: pt });
    k.solid([1.0, 5, 0.8], [x - w / 2 - 0.5, top + 2.5, z1 - 0.4], pc, { tex: pt });
    k.solid([1.0, 5, 0.8], [x + w / 2 + 0.5, top + 2.5, z1 - 0.4], pc, { tex: pt });
    if (o.sign) k.sign(x, top + 4.4, z1 - 0.85, o.sign, { w: 3.6, post: false, bg: o.signBg || '#c8231e' });
    var n = o.n || 6, v = o.speed || 6, skin = o.skin || 'trolley';
    var wh = wheel(T, k);
    for (var i = 0; i < n; i++) {
      var parts, yOff, rad = 0;
      if (skin === 'trolley') {
        parts = [{ size: [0.95, 1.2, 1.4], off: [0, 0, 0], invisible: true },
          { size: [0.9, 0.06, 1.3], off: [0, -0.15, 0], color: 0xa8b0b8, tex: 'metal', nobody: true },
          { size: [0.06, 0.65, 1.3], off: [-0.44, 0.18, 0], color: 0xc8ccd0, tex: 'truss', nobody: true },
          { size: [0.06, 0.65, 1.3], off: [0.44, 0.18, 0], color: 0xc8ccd0, tex: 'truss', nobody: true },
          { size: [0.9, 0.65, 0.06], off: [0, 0.18, 0.64], color: 0xc8ccd0, tex: 'truss', nobody: true },
          { size: [0.9, 0.65, 0.06], off: [0, 0.18, -0.64], color: 0xc8ccd0, tex: 'truss', nobody: true },
          { size: [1.0, 0.08, 0.08], off: [0, 0.6, -0.75], color: 0xc8231e, nobody: true },
          { geo: wh, off: [-0.35, -0.5, 0.5], color: 0x222222, scale: [0.5, 0.5, 0.5] }, { geo: wh, off: [0.35, -0.5, 0.5], color: 0x222222, scale: [0.5, 0.5, 0.5] },
          { geo: wh, off: [-0.35, -0.5, -0.5], color: 0x222222, scale: [0.5, 0.5, 0.5] }, { geo: wh, off: [0.35, -0.5, -0.5], color: 0x222222, scale: [0.5, 0.5, 0.5] }];
        yOff = 0.62;
      } else { // cable drum / oil barrel rolling (cylinder axis X)
        rad = skin === 'spool' ? 1.0 : 0.6;
        var cl = skin === 'spool' ? 1.2 : 1.0;
        parts = [{ cyl: true, r: rad, len: cl, seg: 14, off: [0, 0, 0], rot: [0, Math.PI / 2, 0], color: skin === 'spool' ? 0xb08a5a : (i % 2 ? 0x2a5a8a : 0xc8402a), tex: skin === 'spool' ? 'planks' : 'corrugated' }];
        if (skin === 'spool') { parts.push({ cyl: true, r: 1.25, len: 0.12, seg: 16, off: [0.62, 0, 0], rot: [0, Math.PI / 2, 0], color: 0x8a6a48, tex: 'planks', nobody: true }); parts.push({ cyl: true, r: 1.25, len: 0.12, seg: 16, off: [-0.62, 0, 0], rot: [0, Math.PI / 2, 0], color: 0x8a6a48, tex: 'planks', nobody: true }); }
        yOff = rad + 0.02;
      }
      var lx = x + (((i * 0.618 + 0.13) % 1) - 0.5) * (w - 1.8);
      var y0 = top + yOff, P = (len + trench) / v + 1.6 + (i % 3) * 0.5, ph = i / n * P * 1.7;
      var m = k.kin(parts, [lx, y0, z1]);
      (function (lx, y0, P, ph, rad, i) {
        m.fn = fPath(k.C, function (t) {
          var u = pmod(t + ph, P), d = v * u, z = z1 - 0.6 - d, y = y0, run = z1 - 0.6 - z0;
          if (d > run) { var tf = (d - run) / v; y = Math.max(y0 - 25, y0 - 10 * tf * tf); z = z0 - tf * v * 0.5; }
          var wob = rad ? 0 : 0.25 * Math.sin(t * 3 + i);
          return [lx + (rad ? 0 : 0.6 * Math.sin(t * 1.3 + i)), y, z, rad ? -d / rad : 0, wob, 0];
        });
      })(lx, y0, P, ph, rad, i);
    }
    this.z = z1;
  };
  // giant boot stomping on a slab floor
  Course.prototype.stomps = function (o) {
    var k = this.k, T = k.T, n = o.n || 3, sp = o.spacing || 5.5, w = o.w || 7, z0 = this.z, top = this.top, x = this.x;
    var len = n * sp + 2;
    this.slab(x, z0, z0 + len, w, top, o);
    this.fences(z0, z0 + len, w, top, o.fence, o.dash);
    var leg = k.geo('leg', function () { return new T.CylinderGeometry(0.9, 1.0, 9, 12); });
    for (var i = 0; i < n; i++) {
      var z = z0 + 1 + sp * (i + 0.5), bx = x + (i % 2 ? 0.8 : -0.8);
      var parts = [{ size: [2.6, 0.5, 3.6], off: [0, -1.05, 0.3], color: 0x2a2420 },
        { size: [2.3, 1.6, 2.6], off: [0, 0, -0.2], color: 0x8a5a2a, tex: 'planks', uvScale: 3 },
        { size: [2.1, 1.0, 1.4], off: [0, -0.3, 1.4], color: 0x7a4a22, nobody: true },
        { size: [0.9, 0.1, 1.2], off: [0, 0.55, 1.0], color: 0xe8e0c8, nobody: true },
        { geo: leg, off: [0, 5.3, -0.3], color: 0x2e4a7a }];
      var yb = top + 1.3; // sole bottom at top+0.0 when down
      var m = k.kin(parts, [bx, yb, z]);
      var keys = [[0, 4.6], [0.5, 4.6], [0.58, 0], [0.7, 0], [1, 4.6]];
      m.fn = fKeyed([bx, yb, z], [0, 1, 0], keys, o.period || 3.2, i * (o.dph || 1.1));
      k.deco([2.9, 0.03, 3.9], [bx, top + 0.015, z + 0.3], 0x3a3630, { kind: 'flat' });
    }
    this.z += len;
  };
  // fake finish: real-looking ARRIVÉE gantry, the floor under it drops away
  Course.prototype.fakeFinish = function (o) {
    var k = this.k, w = o.w || 12, len = o.len || 9, top = this.top, x = this.x, z0 = this.z;
    k.gantry(x, z0 + len / 2, top, w - 2, true, this.st.truss);
    k.solid([0.9, 0.6, len], [x - w / 2 + 0.45, top - 0.3, z0 + len / 2], 0x8a8a86, { tex: 'concrete' });
    k.solid([0.9, 0.6, len], [x + w / 2 - 0.45, top - 0.3, z0 + len / 2], 0x8a8a86, { tex: 'concrete' });
    var base = [x, top - 0.3, z0 + len / 2];
    var m = k.kin([{ size: [w - 1.8, 0.6, len], off: [0, 0, 0], color: 0xffffff, tex: 'asphalt' },
      { size: [w - 1.9, 0.04, 0.5], off: [0, 0.31, 0], color: 0xf2f2f2, nobody: true },
      { size: [w - 1.9, 0.04, 0.5], off: [0, 0.31, 0.7], color: 0x111111, nobody: true }], base);
    var P = o.period || 6;
    m.fn = fKeyed(base, [0, 1, 0], [[0, 0], [0.55, 0], [0.6, -0.15], [0.64, -0.15], [0.72, -14], [0.82, -14], [1, 0]], P, o.ph || 0);
    if (o.sign) k.sign(x, top + 6.4, z0 + len / 2 + 0.6, o.sign, { w: 4, post: false, bg: '#2a2e34', fg: '#f2c230' });
    this.z += len;
  };
  // pizza scooters circling a plaza
  Course.prototype.scooters = function (o) {
    var k = this.k, len = o.len || 18, w = o.w || 15, z0 = this.z, top = this.top, x = this.x, n = o.n || 3;
    this.slab(x, z0, z0 + len, w, top, o);
    this.fences(z0, z0 + len, w, top, o.fence, o.dash);
    var zc = z0 + len / 2, T = k.T, wh = wheel(T, k);
    k.deco([2.2, 0.03, 2.2], [x, top + 0.015, zc], 0xf2f2ea, { kind: 'flat' });
    for (var i = 0; i < n; i++) {
      var parts = [{ size: [0.8, 1.5, 1.9], off: [0, 0, 0], invisible: true },
        { size: [0.5, 0.45, 1.6], off: [0, -0.35, 0], color: i % 2 ? 0xc8231e : 0xe8e4dc, tex: 'metal', nobody: true },
        { geo: wh, off: [0, -0.62, 0.65], color: 0x111111, scale: [0.4, 0.8, 0.8] }, { geo: wh, off: [0, -0.62, -0.65], color: 0x111111, scale: [0.4, 0.8, 0.8] },
        { size: [0.5, 0.7, 0.4], off: [0, 0.2, -0.1], color: 0x2a2a2a, nobody: true },
        { sph: true, r: 0.24, off: [0, 0.75, -0.1], color: 0xc8231e, nobody: true },
        { size: [0.7, 0.55, 0.7], off: [0, 0.25, -0.75], color: 0xe8d8b0, tex: 'crate', nobody: true },
        { size: [0.9, 0.06, 0.06], off: [0, 0.35, 0.6], color: 0x2a2a2a, nobody: true }];
      var y0 = top + 0.8;
      var m = k.kin(parts, [x, y0, zc]);
      (function (i) {
        var r = (i % 2 ? 0.45 : 0.85) * (Math.min(w, len) / 2 - 1.2), om = (i % 2 ? -1 : 1) * (o.speed || 7) / Math.max(r, 1), a0 = i * 2.1;
        m.fn = fPath(k.C, function (t) {
          var a = a0 + om * t;
          return [x + Math.cos(a) * r, y0, zc + Math.sin(a) * r * 0.95, 0, -a + (om > 0 ? 0 : Math.PI), (om > 0 ? 1 : -1) * 0.25];
        });
      })(i);
    }
    if (o.sign) k.sign(x + w / 2 - 1.6, top + 2.6, z0 + 0.6, o.sign, { w: 2.8, floor: top, bg: '#c8231e' });
    this.z += len;
  };
  // electromagnet over a long gap: inside the field, gravity is mostly cancelled
  Course.prototype.magnet = function (o) {
    var k = this.k, T = k.T, gap = o.gap || 7, top = this.top, x = this.x, z0 = this.z, w = o.w || 6;
    var world = k.ctx.world, C = k.C, lift = o.lift || 13;
    var box = { x0: x - w / 2 - 1, x1: x + w / 2 + 1, z0: z0 - 1.5, z1: z0 + gap + 1.5, y0: top - 4, y1: top + 6 };
    k.deco([4.4, 0.8, 4.4], [x, top + 7.8, z0 + gap / 2], 0x3a3e42, { tex: 'metal' });
    k.deco([3.6, 0.3, 3.6], [x, top + 7.25, z0 + gap / 2], 0xc8402a, { tex: 'metal' });
    k.deco([0.2, 8, 0.2], [x, top + 12, z0 + gap / 2], 0x222222);
    var fm = new T.MeshBasicMaterial({ color: 0x8ad0ff, transparent: true, opacity: 0.12, depthWrite: false, side: T.DoubleSide });
    k.matCache['field' + z0] = fm;
    var fg = k.geo('field', function () { return new T.CylinderGeometry(1, 1, 1, 16, 1, true); });
    var rings = [];
    for (var i = 0; i < 3; i++) { var r = new T.Mesh(fg, fm); r.userData.noCamBlock = true; k.root.add(r); rings.push(r); }
    k.updaters.push(function (t, dt) {
      for (var i = 0; i < world.bodies.length; i++) {
        var b = world.bodies[i];
        if (!(b.collisionFilterGroup & 2) || b.type !== C.Body.DYNAMIC) continue;
        var p = b.position;
        if (p.x < box.x0 || p.x > box.x1 || p.z < box.z0 || p.z > box.z1 || p.y < box.y0 || p.y > box.y1) continue;
        b.velocity.y += lift * dt;
      }
      for (var j = 0; j < rings.length; j++) {
        var u = pmod(t * 0.5 + j / 3, 1);
        rings[j].scale.set(2.4 + u * 0.6, 0.05, 2.4 + u * 0.6);
        rings[j].position.set(x, top + 7 - u * 8, z0 + gap / 2);
      }
    });
    if (o.sign) k.sign(x - w / 2 - 0.2, top + 2.4, z0 - 1, o.sign, { w: 2.6, floor: top, bg: '#1f4f8a' });
    this.z += gap;
  };
  // giant rubber duck skin for moving platforms (deck = its back)
  Course.prototype.duckSkin = function (pw, pd) {
    var k = this.k, T = k.T;
    var sph = k.geo('sph1', function () { return new T.SphereGeometry(1, 18, 12); });
    return [
      { size: [pw, 0.6, pd], off: [0, 0, 0], invisible: true },
      { geo: sph, off: [0, -1.3, 0], scale: [pw / 2 + 0.35, 1.6, pd / 2 + 0.15], color: 0xf2c81e },
      { geo: sph, off: [pw / 2 - 0.1, 1.2, 0], scale: [0.95, 0.95, 0.95], color: 0xf2c81e },
      { size: [0.9, 0.3, 0.9], off: [pw / 2 + 0.85, 1.0, 0], color: 0xe8631c, nobody: true },
      { size: [0.12, 0.22, 0.12], off: [pw / 2 + 0.55, 1.5, 0.45], color: 0x111111, nobody: true },
      { size: [0.12, 0.22, 0.12], off: [pw / 2 + 0.55, 1.5, -0.45], color: 0x111111, nobody: true },
      { geo: sph, off: [-pw / 2 - 0.2, 0.0, 0], scale: [0.7, 0.6, 1.1], color: 0xf2c81e }];
  };

  // ==================================================================
  // v4: real places — props, houses, ladders, start pen, enemies
  // ==================================================================
  function rotXZ(dx, dz, yaw) { var c = Math.cos(yaw), s = Math.sin(yaw); return [dx * c + dz * s, -dx * s + dz * c]; }

  // ladder: climber faces `yaw` (towards the wall); y0 = bottom, y1 = top ledge height
  Kit.prototype.ladder = function (x, z, y0, y1, yaw, w) {
    w = w || 0.8;
    var lw = this.tp(x, z); this.ladders.push({ x: lw[0], z: lw[1], y0: y0, y1: y1, yaw: yaw + this.xf.yaw, w: w });
    var r = rotXZ(1, 0, yaw), h = y1 - y0 + 1.0;
    x += Math.sin(yaw) * 0.36; z += Math.cos(yaw) * 0.36;
    for (var s = -1; s <= 1; s += 2) this.deco([0.07, h, 0.07], [x + r[0] * s * w / 2, y0 + h / 2, z + r[1] * s * w / 2], 0x8a9096, { tex: 'metal', rot: [0, yaw, 0] });
    for (var y = y0 + 0.3; y < y1 + 0.05; y += 0.3) this.deco([w, 0.05, 0.05], [x, y, z], 0x8a9096, { rot: [0, yaw, 0] });
  };
  // sabotage plank along z (top surface at y): the lever (behind it) drops it to the floor below
  // in 0.45 s; it creeps back up over 3.5 s, 4 s after release
  Kit.prototype.plankBridge = function (x, y, z0, z1, o) {
    o = o || {};
    var len = z1 - z0, zc = (z0 + z1) / 2, base = [x, y - 0.15, zc], drop = o.drop || Math.max(1, y - (o.floor != null ? o.floor : y - 6) - 0.3), w = o.w || 1.4;
    var pm = this.kin([{ size: [w, 0.3, len], off: [0, 0, 0], color: 0xa08a6a, tex: 'planks' },
      { size: [0.1, 0.1, len], off: [-w / 2 + 0.05, 0.2, 0], color: 0x6a5a48, nobody: true }, { size: [0.1, 0.1, len], off: [w / 2 - 0.05, 0.2, 0], color: 0x6a5a48, nobody: true }], base);
    // v6 solo: the plank wobbles down a little ON THE BEAT (never drops away); no lever
    pm.fn = this.fBeat(base, [0, -1, 0], [[0, 0], [0.15, 0.25], [0.6, 0], [2, 0]], 2, 0);
    return pm;
  };



  // ==================================================================
  // v6: TURNS, BEAT, BOOSTS, CRAZY VEHICLES
  // ==================================================================
  // 90-degree corner: a W x W square, walls on the outer sides, chevrons flashing on the beat; the course
  // frame then turns (dir +1 = towards local +X, -1 = towards local -X). c.z keeps counting.
  Course.prototype.turn = function (dir, o) {
    o = o || {};
    var k = this.k, W = o.W || this.W || 20, top = this.top, x = this.x, z0 = this.z, z1 = z0 + W;
    if (o.slab !== false) this.slab(x, z0, z1, W, top, { tex: o.tex, tint: o.tint, edge: false, base: o.base, mat: o.mat });
    var wh = o.wallH == null ? 1.2 : o.wallH, wt = o.wallTex || 'concrete', wc = o.wallTint == null ? 0xb8b6ae : o.wallTint;
    if (wh > 0) {
      k.solid([W + 0.6, wh, 0.5], [x, top + wh / 2, z1 + 0.25], wc, { tex: wt });
      k.solid([0.5, wh, W + 0.6], [x - dir * (W / 2 + 0.25), top + wh / 2, z0 + W / 2], wc, { tex: wt });
    }
    if (!o.open) {
      var ih = o.invH || 14; // keep it below the next floor on stacked (spiral) tracks
      k.solid([W + 0.6, ih, 0.3], [x, top + ih / 2, z1 + 0.6], 0, { invisible: true });
      k.solid([0.3, ih, W + 0.6], [x - dir * (W / 2 + 0.6), top + ih / 2, z0 + W / 2], 0, { invisible: true });
    }
    // chevrons on the front wall pointing to the exit (flash on the beat)
    var cb = [], hi = wh > 2.2, cy = hi ? top + 2.4 : top + Math.max(wh, 0) + 0.9, bz = hi ? z1 - 0.1 : z1 + 0.25, cz = hi ? z1 - 0.25 : z1 + 0.05;
    for (var i = -2; i <= 2; i++) {
      var cx = x + i * W / 6;
      cb.push({ s: [0.9, 0.22, 0.1], p: [cx - dir * 0.2, cy + 0.25, cz], r: [0, 0, -dir * 0.7] });
      cb.push({ s: [0.9, 0.22, 0.1], p: [cx - dir * 0.2, cy - 0.25, cz], r: [0, 0, dir * 0.7] });
    }
    k.deco([W, 1.4, 0.2], [x, cy, bz], 0x1a1a1e, { kind: 'far' });
    k.beatLights('chev', cb, o.chevColor || 0xffd23f, 1, 0);
    k._turnN = (k._turnN || 0) + 1;
    if (o.sweep || (o.sweep !== false && o.pad !== false && k._turnN % 2 === 0)) {
      k.beatSweeper(x, z0 + W / 2, top, W / 2 - 0.7, dir, 0, o.sweepColor);
      k.boostPad(x + dir * (W / 2 - 1.6), z0 + W / 2, top, 3, 2.4, 8, { dirX: dir, dirZ: 0, color: 0xffd23f }); // reward for getting through
      k.powerup(x + dir * (W / 2 - 1.6), top, z0 + W / 2 + (W > 12 ? 3 : 2));
    }
    else if (o.pad !== false) k.boostPad(x, z0 + W / 2, top, Math.min(6, W * 0.4), 3, o.padSpeed || 6, { dirX: dir, dirZ: 0 });
    // bot waypoint (not a checkpoint): the centre of the corner, along the incoming direction
    var wp = k.tBox({ x: x, y: top + 2, z: z0 + W / 2, w: W, h: 4, d: W }); wp.yaw = k.xf.yaw; wp.wp = true; k.route.push(wp);
    // new frame: exit centre of the square maps to local (x, z1) of the new segment
    var P = k.tp(x, z0 + W / 2), y2 = k.xf.yaw + dir * Math.PI / 2, c2 = Math.cos(y2), s2 = Math.sin(y2);
    var E = [P[0] + s2 * W / 2, P[1] + c2 * W / 2];
    k.setXf(E[0] - (x * c2 + z1 * s2), E[1] - (-x * s2 + z1 * c2), y2);
    this.z = z1;
    return this;
  };
  // low bar sweeping the whole lane, snapping a quarter turn ON every beat (jump it or get swept)
  Kit.prototype.beatSweeper = function (x, z, top, R, dir, ph, color) {
    var y = top + 0.55, bpm = this.bpm, d = dir >= 0 ? 1 : -1, C = this.C;
    var m = this.kin([{ size: [2 * R, 0.35, 0.35], off: [0, 0, 0], color: color || 0xe8c020, tex: 'stripes' },
      { size: [0.7, 1.1, 0.7], off: [0, 0.1, 0], color: 0x2a2a2a, tex: 'metal' },
      { size: [0.5, 2.6, 0.4], off: [R - 0.25, 0.95, 0], color: color || 0xe8c020, tex: 'stripes' }, { size: [0.5, 2.6, 0.4], off: [-R + 0.25, 0.95, 0], color: color || 0xe8c020, tex: 'stripes' }], [x, y, z]);
    m.fn = (function (g) { return function (t, bd) { g(t, bd); bd.angularVelocity.scale(0.4, bd.angularVelocity); }; })(fPath(C, function (t) { var b = Math.max(0, t) * bpm / 60 + (ph || 0), n = Math.floor(b), f = Math.min(1, (b - n) / 0.45); f = f * f * (3 - 2 * f); return [x, y, z, 0, d * (n + f) * Math.PI / 4, 0]; }));
    this.beatLights('sweep', [{ s: [0.5, 0.2, 0.5], p: [x, top + 0.75, z] }], 0xff3a2a, 1, 0);
    return m;
  };
  // choke section: lane of length len with n beat sweepers in a row (fences unless o.fence === 'none')
  Course.prototype.sweep = function (len, o) {
    o = o || {};
    var k = this.k, W = o.W || this.W || 16, z0 = this.z, R = W / 2 - 0.5; len = Math.max(len, (o.n || 1) * (2 * R + 0.6));
    this.slab(this.x, z0, z0 + len, W, this.top, { tex: o.tex, tint: o.tint });
    if (o.fence !== 'none') this.fences(z0, z0 + len, W, this.top, o.fence);
    for (var i = 0; i < (o.n || 1); i++) {
      var zc = z0 + (i + 0.5) * len / (o.n || 1);
      k.beatSweeper(this.x - (o.n > 1 ? (i % 2 ? -1 : 1) * (W / 2 - R - 0.3) : 0), zc, this.top, R, i % 2 ? -1 : 1, i * 0.5, o.color);
    }
    this.z += len;
    return z0;
  };
  // straight with a boost strip in the middle (and fences)
  Course.prototype.boost = function (len, o) {
    o = o || {};
    var w = o.w || this.W || 12, z0 = this.z;
    this.slab(this.x, z0, z0 + len, w, this.top, o);
    if (o.fence !== 'none') this.fences(z0, z0 + len, w, this.top, o.fence);
    this.k.boostPad(this.x + (o.dx || 0), z0 + len / 2, this.top, o.pw || 4, Math.min(len - 1, 4), o.speed || 7);
    this.z += len;
  };
  // ---- beat clock: everything that moves "on the beat" uses beat = t * bpm / 60 (beat 0 = GO)
  Kit.prototype.bt = function (beats) { return beats * 60 / this.bpm; };
  // snappy keyed motion: keys in beats [[b, v], ...] over a cycle of `beats`, phase in beats
  Kit.prototype.fBeat = function (base, dir, keys, beats, ph) {
    return fKeyed(base, dir, keys.map(function (q) { return [q[0] / beats, q[1]]; }), this.bt(beats), this.bt(ph || 0));
  };
  // lights flashing on the beat: boxes [{s,p,r}] merged into one mesh (local frame), every n beats (phase ph)
  Kit.prototype.beatLights = function (name, boxes, color, every, ph) {
    var T = this.T, mat = new T.MeshBasicMaterial({ color: color }), dim = new T.Color(color).multiplyScalar(0.22), hi = new T.Color(color), bpm = this.bpm;
    var key = 'beat_' + name + '_' + this.updaters.length;
    this.matCache[key] = mat;
    this.animMesh(key, boxes, mat);
    every = every || 1; ph = ph || 0;
    this.updaters.push(function (t) {
      var b = Math.max(0, t) * bpm / 60 - ph, n = Math.floor(b), f = b - n;
      var on = ((n % every) + every) % every === 0 ? Math.exp(-f * 5) : 0;
      mat.color.copy(dim).lerp(hi, on);
    });
    return mat;
  };
  // ground boost pad (lit chevron strip): local rect centred (x, z), w across, len along; pushes the local
  // player along (dirX, dirZ) (local) with env.boostLocal. o: { dirX, dirZ, vy, label, color, onFire }
  Kit.prototype.boostPad = function (x, z, top, w, len, speed, o) {
    o = o || {};
    var dx = o.dirX || 0, dz = o.dirZ == null ? 1 : o.dirZ, dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    var yaw = Math.atan2(dx, dz), boxes = [];
    this.deco([dx ? len : w, 0.04, dx ? w : len], [x, top + 0.02, z], 0x1a1a1e, { kind: 'flat' });
    for (var i = 0; i < 3; i++) {
      var off = (i - 1) * len / 3.2, px = x + dx * off, pz = z + dz * off;
      [-1, 1].forEach(function (sd) { boxes.push({ s: [w * 0.5, 0.05, 0.28], p: [px + Math.cos(yaw) * sd * w * 0.22 - dx * 0, top + 0.05, pz - Math.sin(yaw) * sd * w * 0.22], r: [0, yaw + sd * 0.6, 0] }); });
    }
    this.beatLights('pad', boxes, o.color || 0x3af0ff, 1, 0);
    var wb = this.tBox({ x: x, z: z, w: dx ? len : w, d: dx ? w : len }), dv = this.tv(dx, dz);
    var pad = { x0: wb.x - wb.w / 2, x1: wb.x + wb.w / 2, z0: wb.z - wb.d / 2, z1: wb.z + wb.d / 2, y0: top - 0.6, y1: top + 2.4, vx: dv[0] * speed, vz: dv[1] * speed, vy: o.vy || 0, cd: -1, onFire: o.onFire || null };
    this.pads.push(pad);
    return pad;
  };
  // sticky goo: anyone walking through it is slowed down hard (checked by main for players and bots)
  Kit.prototype.slowZone = function (x, z, top, w, len) {
    var T = this.T, wb = this.tBox({ x: x, z: z, w: w, d: len }), k = this;
    this.deco([w, 0.06, len], [x, top + 0.03, z], 0x7a2ad8, { kind: 'flat' });
    this.deco([w * 0.8, 0.08, len * 0.75], [x, top + 0.05, z], 0xb05aff, { kind: 'flat' });
    var g = this.geo('gooBub', function () { return new T.SphereGeometry(0.16, 8, 6); }), mat = this.kmat(0xd08aff, null, 0.6), bubs = [];
    for (var i = 0; i < 6; i++) { var p = this.tp(x + (this.rng() - 0.5) * w * 0.8, z + (this.rng() - 0.5) * len * 0.8), m = new T.Mesh(g, mat); m.position.set(p[0], top + 0.05, p[1]); m.userData.noCamBlock = true; this.root0.add(m); bubs.push({ m: m, ph: this.rng() * 6, y: top }); }
    this.updaters.push(function (t) { for (var j = 0; j < bubs.length; j++) { var b = bubs[j], u = (t * 0.7 + b.ph) % 1; b.m.position.y = b.y + 0.05 + u * 0.25; b.m.scale.setScalar(0.4 + u); } });
    (this.slows || (this.slows = [])).push({ x0: wb.x - wb.w / 2, x1: wb.x + wb.w / 2, z0: wb.z - wb.d / 2, z1: wb.z + wb.d / 2, y0: top - 0.5, y1: top + 1.6 });
  };
  Kit.prototype.updatePads = function (t, dt, env) {
    var me = null, ps = env.players || [];
    for (var i = 0; i < ps.length; i++) if (ps[i].local) me = ps[i];
    if (!me || !env.boostLocal) return;
    for (var j = 0; j < this.pads.length; j++) {
      var p = this.pads[j];
      if (me.x < p.x0 || me.x > p.x1 || me.z < p.z0 || me.z > p.z1 || me.y < p.y0 || me.y > p.y1) continue;
      if (t < p.cd) continue;
      p.cd = t + 0.7;
      env.boostLocal(p.vx, p.vy, p.vz);
      if (p.onFire) p.onFire(t);
    }
  };
  // catapult / player cannon: a launch pad throwing you along (dirX, dirZ) with up speed vy
  Kit.prototype.launcher = function (x, z, top, speed, vy, o) {
    o = o || {};
    var T = this.T, dx = o.dirX || 0, dz = o.dirZ == null ? 1 : o.dirZ, yaw = Math.atan2(dx, dz), k = this;
    var fired = -9, arm = new T.Group(); arm.position.set(x - dx * 1.2, top + 0.35, z - dz * 1.2); arm.rotation.y = yaw; this.root.add(arm);
    if (o.skin === 'cannon') {
      var barrel = new T.Mesh(this.geo('cannonBarrel', function () { var g = new T.CylinderGeometry(1.1, 1.3, 3.4, 16, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, 1.0); return g; }), this.matCache.cannonMat || (this.matCache.cannonMat = new T.MeshLambertMaterial({ color: o.color || 0x2a2a3a, side: T.DoubleSide })));
      barrel.rotation.x = -0.55; barrel.position.y = 1.2; arm.add(barrel);
      this.solid([2.8, 0.7, 3.0], [x, top + 0.35, z], 0x3a3e42, { tex: 'metal' });
      this.deco([0.5, 1.6, 2.2], [x - Math.cos(yaw) * 1.6, top + 0.8, z + Math.sin(yaw) * 1.6], 0xc8231e, { rot: [0, yaw, 0] });
      this.deco([0.5, 1.6, 2.2], [x + Math.cos(yaw) * 1.6, top + 0.8, z - Math.sin(yaw) * 1.6], 0xc8231e, { rot: [0, yaw, 0] });
    } else {
      var plank = new T.Mesh(this.unitBox, this.kmat(0x9a7a52, 'planks')); plank.scale.set(2.0, 0.2, 3.6); plank.position.set(0, 0, 1.4); arm.add(plank);
      this.deco([2.6, 0.3, 3.6], [x, top + 0.15, z], 0x6a5a48, { tex: 'planks' });
    }
    var self = this;
    this.updaters.push(function (t) { var a = t - fired; arm.rotation.x = a >= 0 && a < 0.6 ? -Math.sin(Math.min(1, a / 0.12) * Math.PI / 2) * (o.skin === 'cannon' ? 0.15 : 0.9) * (1 - Math.max(0, a - 0.2) / 0.4) : 0; });
    var pad = this.boostPad(x, z, top + (o.skin === 'cannon' ? 0.7 : 0.3), 2.2, 2.6, speed, { dirX: dx, dirZ: dz, vy: vy, color: 0xff3a6a, onFire: function (t) { fired = t; } });
    if (o.label) this.sign(x + Math.cos(yaw) * 2.2, top + 2.6, z - Math.sin(yaw) * 2.2, o.label, { w: 2.8, floor: top, bg: '#c8231e', rotY: yaw + Math.PI });
    return pad;
  };
  // ride on a rail/cable: points [[x,y,z],...] (local, y = floor top of the deck); ping-pong with dwell at
  // both stations, or loop. Pure f(t). skin: rocket | mine | train | cabin | hook | boat
  Kit.prototype.ride = function (pts, o) {
    o = o || {};
    var k = this, n = pts.length, L = [0], i;
    for (i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    var tot = L[n - 1], sp = o.speed || 6, run = tot / sp, dw = o.dwell == null ? 2.5 : o.dwell, P = o.loop ? run : 2 * (run + dw), ph = o.ph || 0;
    function at(d) {
      d = clamp(d, 0, tot);
      for (var j = 1; j < n; j++) if (d <= L[j] || j === n - 1) {
        var u = (d - L[j - 1]) / ((L[j] - L[j - 1]) || 1), a = pts[j - 1], b = pts[j];
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, Math.atan2(b[0] - a[0], b[2] - a[2])];
      }
    }
    function dist(t) {
      var u = pmod(t + ph, P);
      if (o.loop) return u / run * tot;
      var e;
      if (u < dw) return 0;
      if (u < dw + run) { e = (u - dw) / run; return tot * e * e * (3 - 2 * e); }
      if (u < 2 * dw + run) return tot;
      e = (u - 2 * dw - run) / run; return tot * (1 - e * e * (3 - 2 * e));
    }
    var skin = o.skin || 'rocket', col = o.color || 0xc8231e, parts, hang = 0;
    if (skin === 'rocket') parts = [{ size: [1.8, 0.35, 2.4], off: [0, -0.175, 0], color: 0x9aa0a6, tex: 'metal' },
      { size: [1.8, 0.9, 0.08], off: [0, 0.45, 1.2], color: 0xc8ccd0, tex: 'truss', nobody: true }, { size: [0.08, 0.9, 2.4], off: [-0.9, 0.45, 0], color: 0xc8ccd0, tex: 'truss', nobody: true }, { size: [0.08, 0.9, 2.4], off: [0.9, 0.45, 0], color: 0xc8ccd0, tex: 'truss', nobody: true },
      { cylV: true, size: [0.5, 0.5, 1.4], off: [0, 0.1, -1.7], color: col, nobody: true }, { size: [0.7, 0.7, 0.5], off: [0, 0.1, -2.5], color: 0xffb030, emissive: 1.0, nobody: true }];
    else if (skin === 'mine') parts = [{ size: [2.0, 0.35, 2.6], off: [0, -0.175, 0], color: 0x6a4a2e, tex: 'planks' },
      { size: [2.1, 0.7, 0.12], off: [0, 0.2, 1.3], color: 0x4a4e52, tex: 'metal', nobody: true }, { size: [2.1, 0.7, 0.12], off: [0, 0.2, -1.3], color: 0x4a4e52, tex: 'metal', nobody: true },
      { size: [1.8, 0.5, 2.2], off: [0, -0.6, 0], color: 0x3a3e42, tex: 'metal', nobody: true }];
    else if (skin === 'train') parts = [{ size: [3.0, 0.4, 4.2], off: [0, -0.2, 0], color: col, tex: 'metal' }, { size: [2.6, 1.6, 1.4], off: [0, 0.8, 1.6], color: 0x2a6a3a, tex: 'metal' },
      { size: [0.5, 0.9, 0.5], off: [0, 2.0, 1.9], color: 0x2a2a2a, nobody: true }, { size: [2.8, 0.5, 3.8], off: [0, -0.6, 0], color: 0x2a2a2a, nobody: true }];
    else if (skin === 'cabin') { hang = 3.4; parts = [{ size: [2.6, 0.3, 2.6], off: [0, -0.15, 0], color: col, tex: 'metal' }, { size: [2.6, 0.2, 2.6], off: [0, 2.4, 0], color: col, nobody: true },
      { size: [0.12, 2.4, 0.12], off: [-1.25, 1.2, -1.25], color: 0xe8e4dc, nobody: true }, { size: [0.12, 2.4, 0.12], off: [1.25, 1.2, 1.25], color: 0xe8e4dc, nobody: true }, { size: [0.12, 2.4, 0.12], off: [1.25, 1.2, -1.25], color: 0xe8e4dc, nobody: true }, { size: [0.12, 2.4, 0.12], off: [-1.25, 1.2, 1.25], color: 0xe8e4dc, nobody: true },
      { size: [0.15, 1.0, 0.15], off: [0, 3.0, 0], color: 0x2a2a2a, nobody: true }, { size: [0.8, 0.3, 0.5], off: [0, 3.5, 0], color: 0x2a2a2a, nobody: true }]; }
    else if (skin === 'hook') { hang = 2.6; parts = [{ size: [1.4, 0.25, 1.4], off: [0, -0.12, 0], color: 0xe8c020, tex: 'stripes' }, { size: [0.08, 2.4, 0.08], off: [0, 1.3, 0], color: 0x2a2a2a, nobody: true }, { size: [0.5, 0.25, 0.7], off: [0, 2.6, 0], color: 0xc8231e, nobody: true }]; }
    else if (skin === 'cradle') { hang = 4; parts = [{ size: [3.2, 0.25, 2.2], off: [0, -0.12, 0], color: 0xd8d8d0, tex: 'metal' },
      { size: [3.2, 1.0, 0.08], off: [0, 0.5, -1.1], color: col, tex: 'truss', nobody: true }, { size: [3.2, 1.0, 0.08], off: [0, 0.5, 1.1], color: col, tex: 'truss', nobody: true },
      { size: [0.1, 4, 0.1], off: [-1.5, 2, 0], color: 0x2a2a2a, nobody: true }, { size: [0.1, 4, 0.1], off: [1.5, 2, 0], color: 0x2a2a2a, nobody: true }, { size: [3.4, 0.25, 0.4], off: [0, 4, 0], color: col, nobody: true }]; }
    else if (skin === 'tram') parts = [{ size: [2.6, 0.3, 8], off: [0, -0.15, 0], color: 0xd8d8d0, tex: 'metal' }, { size: [2.6, 2.8, 8], off: [0, -1.7, 0], color: col, tex: 'metal' },
      { size: [2.64, 1.0, 7.4], off: [0, -1.2, 0], color: 0x2a3a4a, nobody: true }, { size: [0.1, 1.2, 0.1], off: [0, 0.6, 1.5], color: 0x2a2a2a, nobody: true }, { size: [1.6, 0.08, 0.6], off: [0, 1.2, 1.5], color: 0x2a2a2a, nobody: true }];
    else if (skin === 'basket') parts = [{ size: [2.4, 0.25, 2.4], off: [0, -0.12, 0], color: 0xc8231e, tex: 'metal' },
      { size: [2.4, 1.0, 0.08], off: [0, 0.5, -1.2], color: 0xe8e4dc, tex: 'truss', nobody: true }, { size: [0.08, 1.0, 2.4], off: [-1.2, 0.5, 0], color: 0xe8e4dc, tex: 'truss', nobody: true }, { size: [0.08, 1.0, 2.4], off: [1.2, 0.5, 0], color: 0xe8e4dc, tex: 'truss', nobody: true },
      { size: [0.3, 0.3, 9], off: [0, -1.2, -5.4], rot: [-0.5, 0, 0], color: 0xc8231e, tex: 'stripes', nobody: true }];
    else if (skin === 'container') parts = [{ size: [2.44, 2.2, 6], off: [0, -1.1, 0], color: col, tex: 'corrugated' },
      { size: [0.5, 9, 0.5], off: [-4, 2.4, -2.5], color: 0xd8a020, tex: 'metal', nobody: true }, { size: [0.5, 9, 0.5], off: [4, 2.4, -2.5], color: 0xd8a020, tex: 'metal', nobody: true },
      { size: [0.5, 9, 0.5], off: [-4, 2.4, 2.5], color: 0xd8a020, tex: 'metal', nobody: true }, { size: [0.5, 9, 0.5], off: [4, 2.4, 2.5], color: 0xd8a020, tex: 'metal', nobody: true },
      { size: [8.6, 0.8, 6], off: [0, 7, 0], color: 0xd8a020, tex: 'metal', nobody: true }, { size: [0.06, 6.5, 0.06], off: [0, 3.7, 0], color: 0x222222, nobody: true }];
    else if (skin === 'boat') parts = [{ size: [2.4, 0.4, 3.6], off: [0, -0.2, 0], color: 0xf2f2ea, tex: 'planks' }, { size: [2.6, 0.7, 3.8], off: [0, -0.7, 0], color: col, tex: 'metal', nobody: true }];
    parts.forEach(function (p) { if (p.cylV) { delete p.cylV; } });
    var p0 = at(0), base = [p0[0], p0[1], p0[2]];
    var m = this.kin(parts, base);
    m.body._ride = true;
    var face = o.face == null ? true : o.face;
    m.fn = fPath(this.C, function (t) { var p = at(dist(t)); return [p[0], p[1], p[2], 0, face ? p[3] : 0, 0]; });
    // rails / cable (deco along the path)
    for (i = 1; i < n; i++) {
      var a = pts[i - 1], b = pts[i], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, mz = (a[2] + b[2]) / 2, len = L[i] - L[i - 1], hl = Math.hypot(b[0] - a[0], b[2] - a[2]);
      var ry = Math.atan2(b[0] - a[0], b[2] - a[2]), rx = -Math.atan2(b[1] - a[1], hl);
      if (hang) this.deco([0.08, 0.08, len], [mx, my + hang + 0.9, mz], 0x2a2a2a, { rot: [rx, ry, 0], kind: 'far' });
      else if (o.rails !== false) [-0.7, 0.7].forEach(function (sd) { k.deco([0.12, 0.12, len], [mx + Math.cos(ry) * sd, my - 0.45, mz - Math.sin(ry) * sd], 0x8a8e92, { tex: 'metal', rot: [rx, ry, 0] }); });
    }
    if (o.label) this.sign(pts[0][0] + 2.2, pts[0][1] + 2.4, pts[0][2], o.label, { w: 2.8, floor: pts[0][1], bg: '#c8231e' });
    return m;
  };
  // bumper cars: n cars swirling (pure f(t)) inside a box, beat-pulsing lights on their poles
  Kit.prototype.bumperCars = function (xc, zc, top, hw, hd, n) {
    var cols = [0xc8231e, 0x2a8ae8, 0xe8c020, 0x2aa84a, 0xe8631c, 0xb83ae8];
    for (var i = 0; i < n; i++) {
      var b = [xc, top + 0.45, zc], ax = hw - 1.4, az = hd - 1.4, w1 = 0.6 + i * 0.13, w2 = 0.47 + i * 0.09, p1 = i * 1.7, p2 = i * 0.9;
      var m = this.kin([{ cyl: true, r: 1.05, len: 0.7, seg: 14, off: [0, 0, 0], rot: [Math.PI / 2, 0, 0], color: cols[i % cols.length], tex: 'metal' },
        { cyl: true, r: 1.2, len: 0.2, seg: 14, off: [0, -0.2, 0], rot: [Math.PI / 2, 0, 0], color: 0x2a2a2a, nobody: true },
        { size: [0.08, 2.2, 0.08], off: [0, 1.4, -0.6], color: 0xc8ccd0, nobody: true }], b);
      (function (ax, az, w1, w2, p1, p2) { m.fn = fPath(this.C, function (t) { var x = xc + ax * Math.sin(w1 * t + p1), z = zc + az * Math.sin(w2 * t + p2); return [x, b[1], z, 0, Math.atan2(ax * w1 * Math.cos(w1 * t + p1), az * w2 * Math.cos(w2 * t + p2)), 0]; }); }).call(this, ax, az, w1, w2, p1, p2);
    }
    this.deco([2 * hw, 0.04, 2 * hd], [xc, top + 0.02, zc], 0x3a3a4a, { kind: 'flat', tex: 'metal' });
    this.deco([2 * hw, 0.2, 2 * hd], [xc, top + 7, zc], 0x2a2a3a, { kind: 'far', tex: 'metal' });
    var lb = []; for (var j = 0; j < 8; j++) lb.push({ s: [0.4, 0.2, 0.4], p: [xc - hw + 1 + (j % 4) * (2 * hw - 2) / 3, top + 6.8, zc - hd / 2 + (j > 3 ? hd : 0)] });
    this.beatLights('bump', lb, 0xff3ae0, 1, 0);
  };
  // stomps that slam down ON the beat (every `every` beats, staggered), lane of width w
  Course.prototype.beatStomps = function (o) {
    var k = this.k, n = o.n || 4, sp = o.spacing || 5, w = o.w || this.W || 12, top = this.top, z0 = this.z, len = n * sp + 2;
    this.slab(this.x, z0, z0 + len, w, top, { tex: o.tex, tint: o.tint });
    for (var i = 0; i < n; i++) {
      var z = z0 + 1 + sp * (i + 0.5), x = this.x + (o.xs ? o.xs[i] : 0), bw = o.bw || 3.2, H = 2.6, base = [x, top + 0.05 + H / 2 + 2.6, z];
      var m = k.kin([{ size: [bw, H, 2.4], off: [0, 0, 0], color: o.color || 0x5a5e62, tex: o.skin || 'metal' }, { size: [bw + 0.05, 0.3, 2.45], off: [0, -H / 2 + 0.15, 0], color: 0xffd23f, tex: 'stripes', nobody: true }], base);
      m.fn = k.fBeat(base, [0, -1, 0], [[0, 0], [0.25, 2.55], [0.6, 2.55], [1.4, 0], [2, 0]], o.every || 2, (o.ph || 0) + i * (o.stagger == null ? 1 : o.stagger));
      k.deco([0.4, 7, 0.4], [x - bw / 2 - 0.4, top + 3.5, z], 0x3a3e42, { tex: 'metal' }); k.deco([0.4, 7, 0.4], [x + bw / 2 + 0.4, top + 3.5, z], 0x3a3e42, { tex: 'metal' });
      k.deco([bw + 1.2, 0.5, 0.5], [x, top + 7, z], 0x3a3e42, { tex: 'metal' });
      k.deco([bw, 0.03, 2.4], [x, top + 0.02, z], 0xffd23f, { kind: 'flat', tex: 'stripes' });
    }
    if (o.fence !== false) this.fences(z0, z0 + len, w, top, o.fence);
    this.z += len;
  };
  // beat bridge over a void: tiles of group A stand on beats 0,2,4.. and B on 1,3,5.. (+1/4 beat overlap)
  Course.prototype.beatBridge = function (o) {
    var k = this.k, T = k.T, n = o.n || 6, tw = o.tw || 3.2, td = o.td || 2.2, gap = o.gap || 0.4, top = this.top, z0 = this.z, bpm = k.bpm;
    var mats = [new T.MeshLambertMaterial({ color: o.colA || 0x3af0ff, emissive: o.colA || 0x3af0ff, emissiveIntensity: 0.4 }), new T.MeshLambertMaterial({ color: o.colB || 0xff3ae0, emissive: o.colB || 0xff3ae0, emissiveIntensity: 0.4 })];
    k.matCache['bbA' + z0] = mats[0]; k.matCache['bbB' + z0] = mats[1];
    for (var i = 0; i < n; i++) {
      var z = z0 + gap + td / 2 + i * (td + gap), g = i % 2, base = [this.x + (o.xs ? o.xs[i] : 0), top - 0.3, z];
      var m = k.kin([{ size: [tw, 0.6, td], off: [0, 0, 0], material: mats[g] }], base);
      (function (g, base) {
        m.fn = fPath(k.C, function (t) { var b = Math.max(0, t) * bpm / 60 + (g ? 1 : 0), u = pmod(b, 2); var on = o.solidA ? (!g || pmod(b, 2) < 1.5) : u < 1.25; return [base[0], on ? base[1] : base[1] - 40, base[2], 0, 0, 0]; });
      })(g, base);
    }
    if (o.solidA) k.updaters.push(function (t) { var b = Math.max(0, t) * bpm / 60, f = pmod(b, 1); mats[0].emissiveIntensity = 0.15 + 0.7 * Math.exp(-f * 5); var v = pmod(b + 1, 2); mats[1].emissiveIntensity = v < 1.5 ? (v > 1.2 ? (Math.sin(t * 40) > 0 ? 0.9 : 0.1) : 0.6) : 0.05; });
    else k.updaters.push(function (t) { var b = Math.max(0, t) * bpm / 60, u = pmod(b, 2); mats[0].emissiveIntensity = u < 1.25 ? (u > 0.9 ? (Math.sin(t * 40) > 0 ? 0.9 : 0.1) : 0.5) : 0.05; var v = pmod(b + 1, 2); mats[1].emissiveIntensity = v < 1.25 ? (v > 0.9 ? (Math.sin(t * 40) > 0 ? 0.9 : 0.1) : 0.5) : 0.05; });
    if (o.sign) k.sign(this.x, top + 3.0, z0 - 0.3, o.sign, { w: 3.6, floor: top, bg: '#2a1a4a', fg: '#3af0ff' });
    this.z += gap + n * (td + gap);
  };
  // buildings around the whole course without touching it (uses the slab footprint, world frame)
  Kit.prototype.city = function (n, o) {
    o = o || {};
    var f = this.footprint, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, i;
    for (i = 0; i < f.length; i++) { x0 = Math.min(x0, f[i].x - f[i].w / 2); x1 = Math.max(x1, f[i].x + f[i].w / 2); z0 = Math.min(z0, f[i].z - f[i].d / 2); z1 = Math.max(z1, f[i].z + f[i].d / 2); }
    this.setXf(0, 0, 0);
    var placed = 0, tries = 0, m = o.margin || 14;
    while (placed < n && tries < n * 30) {
      tries++;
      var w = (o.wmin || 14) + this.rng() * 10, d = (o.wmin || 14) + this.rng() * 10, x = x0 - 40 + this.rng() * (x1 - x0 + 80), z = z0 - 40 + this.rng() * (z1 - z0 + 80), ok = true;
      for (i = 0; i < f.length && ok; i++) if (Math.abs(x - f[i].x) < f[i].w / 2 + w / 2 + m && Math.abs(z - f[i].z) < f[i].d / 2 + d / 2 + m) ok = false;
      if (!ok) continue;
      this.building(x, z, w, d, o.y0 == null ? -2 : o.y0, (o.y0 == null ? -2 : o.y0) + (o.hmin || 8) + this.rng() * (o.hvar || 20), !!o.night, o.tint);
      placed++;
    }
  };
  // ==================================================================
  // v5: SIGNATURE mechanics (one per map, recurring) + landmarks seen from afar
  // ==================================================================
  function waterMat(k, key, op, col) {
    if (!k.matCache[key]) k.matCache[key] = new k.T.MeshLambertMaterial({ color: col || 0x9fd8f0, transparent: true, opacity: op || 0.55, depthWrite: false });
    return k.matCache[key];
  }
  // merge boxes [{s, p, r}] into one geometry (animated landmarks = a couple of meshes, not hundreds)
  function mergeBoxes(T, boxes) {
    var pos = [], nor = [], base = new T.BoxGeometry(1, 1, 1).toNonIndexed(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sc = new T.Vector3(), nm = new T.Matrix3();
    var bp = base.attributes.position, bn = base.attributes.normal;
    boxes.forEach(function (b) {
      e.set(b.r ? b.r[0] : 0, b.r ? b.r[1] : 0, b.r ? b.r[2] : 0); q.setFromEuler(e);
      m.compose(new T.Vector3(b.p[0], b.p[1], b.p[2]), q, sc.set(b.s[0], b.s[1], b.s[2]));
      nm.getNormalMatrix(m);
      for (var i = 0; i < bp.count; i++) {
        v.fromBufferAttribute(bp, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(bn, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      }
    });
    base.dispose();
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.computeBoundingSphere();
    return g;
  }
  Kit.prototype.animMesh = function (name, boxes, mat, parent) {
    var T = this.T, g = mergeBoxes(T, boxes);
    this.geoCache['anim_' + name] = g;
    var me = new T.Mesh(g, mat); me.userData.noCamBlock = true; me.castShadow = false;
    (parent || this.root).add(me);
    return me;
  };

  // ---- LE PARC: « les Grandes Eaux » — water jets that throw you up, sprinklers sweeping the lawns
  // geyser: a stone disc flush with the ground that shoots up h metres on a water column, holds, drops back
  Kit.prototype.geyser = function (x, z, top, h, period, ph, o) {
    o = o || {};
    var r = o.r || 1.3, wm = waterMat(this, 'geyserWater', 0.5), fm = waterMat(this, 'geyserFoam', 0.4, 0xf2fbff);
    var base = [x, top + 0.02, z];
    var m = this.kin([{ cyl: true, r: r, len: 0.3, seg: 18, off: [0, -0.15, 0], rot: [Math.PI / 2, 0, 0], color: 0xd8d4c8, tex: 'concrete' },
      { size: [r * 1.4, h + 0.7, r * 1.4], off: [0, -(h + 0.7) / 2 - 0.3, 0], material: wm, nobody: true, cast: false },
      { size: [r * 2.2, 0.5, r * 2.2], off: [0, 0.2, 0], material: fm, nobody: true, cast: false }], base);
    var keys = [[0, 0], [o.wait || 0.34, 0], [(o.wait || 0.34) + 0.18, h], [0.78, h], [0.94, 0], [1, 0]];
    if (o.beat) { // period / ph in beats: fires ON beat 2, rises in 1.5 beats, holds, drops 2 beats before the loop
      var P = period; o.wait = 2 / P; keys = [[0, 0], [2 / P, 0], [3.5 / P, h], [(P - 2) / P, h], [(P - 1) / P, 0], [1, 0]];
      period = this.bt(P); ph = this.bt(ph);
    }
    m.fn = fKeyed(base, [0, 1, 0], keys, period, ph);
    this.deco([2 * r + 0.9, 0.05, 2 * r + 0.9], [x, top + 0.025, z], 0x6a9ab8, { kind: 'flat', tex: 'water' });
    this.deco([2 * r + 1.3, 0.04, 2 * r + 1.3], [x, top + 0.015, z], 0xc8c0b0, { kind: 'flat', tex: 'concrete' });
    // bubbling warning just before it fires
    var foam = m.mesh.children[2], w0 = o.wait || 0.34;
    this.updaters.push(function (t) { var u = pmod(t + ph, period) / period; foam.scale.y = u > w0 - 0.1 && u < w0 ? 1 + Math.abs(Math.sin(t * 30)) * 1.5 : u > w0 && u < 0.8 ? 2.5 : 0.4; });
    return m;
  };
  // sprinkler: a low water pipe sweeping a circle (jump it), spray curtain above it
  Kit.prototype.sprinkler = function (x, z, top, R, omega, ph, beat) {
    var wm = waterMat(this, 'spray', 0.35, 0xdff4ff);
    var y = top + 0.42, m = this.kin([{ size: [2 * R, 0.22, 0.22], off: [0, 0, 0], color: 0x3a5a3a, tex: 'metal' },
      { size: [2 * R, 1.1, 0.04], off: [0, 0.65, 0], material: wm, nobody: true, cast: false },
      { size: [0.5, 0.62, 0.5], off: [0, -0.2, 0], color: 0x2a2a2a, tex: 'metal' }], [x, y, z]);
    if (beat) { // snaps a quarter turn ON every beat (omega sign = direction)
      var bpm = this.bpm, dir = omega >= 0 ? 1 : -1;
      m.fn = fPath(this.C, function (t) { var b = Math.max(0, t) * bpm / 60 + ph, n = Math.floor(b), f = Math.min(1, (b - n) / 0.3); f = f * f * (3 - 2 * f); return [x, y, z, 0, dir * (n + f) * Math.PI / 4, 0]; });
    } else m.fn = fSpin(this.C, [x, y, z], [0, 1, 0], omega, ph);
    this.deco([2 * R + 0.4, 0.03, 2 * R + 0.4], [x, top + 0.015, z], 0x4a7a3a, { kind: 'flat', tex: 'grass' });
    return m;
  };
  // the big wheel at the end of the park
  Kit.prototype.ferrisWheel = function (x, y, z, R, rotY) {
    var T = this.T, g = new T.Group(); g.position.set(x, y + R + 3, z); g.rotation.y = rotY || 0; this.root.add(g);
    var rim = [], cab = [], n = 24, i;
    for (i = 0; i < n; i++) {
      var a = i / n * TAU, sg = TAU * R / n + 0.25;
      [-1, 1].forEach(function (s) { rim.push({ s: [sg, 0.5, 0.4], p: [Math.cos(a) * R, Math.sin(a) * R, s * 1.2], r: [0, 0, a + Math.PI / 2] }); });
      rim.push({ s: [R, 0.16, 0.16], p: [Math.cos(a) * R / 2, Math.sin(a) * R / 2, (i % 2 ? 1 : -1) * 1.2], r: [0, 0, a] });
      if (i % 2 === 0) rim.push({ s: [0.2, 0.2, 2.6], p: [Math.cos(a) * R, Math.sin(a) * R, 0] });
    }
    rim.push({ s: [1.6, 1.6, 3.2], p: [0, 0, 0] });
    var wheel = this.animMesh('ferris', rim, this.kmat(0xf2f0ea, 'metal'), g);
    for (i = 0; i < n; i += 2) { var b = i / n * TAU; cab.push(b); }
    var cabG = new T.Group(); g.add(cabG);
    var cabMesh = this.animMesh('ferrisCab', [{ s: [1.8, 1.6, 1.8], p: [0, -1.1, 0] }, { s: [2.0, 0.2, 2.0], p: [0, -0.2, 0] }], this.kmat(0xc8231e, 'metal'), cabG);
    cabG.remove(cabMesh);
    var cabs = cab.map(function (b) { var c = cabMesh.clone(); cabG.add(c); return c; });
    var bulbs = this.animMesh('ferrisBulbs', cab.map(function (b) { return { s: [0.5, 0.5, 0.5], p: [Math.cos(b + 0.13) * (R + 0.4), Math.sin(b + 0.13) * (R + 0.4), 1.3] }; }), new T.MeshBasicMaterial({ color: 0xffe0a0 }), g);
    this.matCache.ferrisBulbs = bulbs.material;
    [-1, 1].forEach(function (s) {
      [-1, 1].forEach(function (f) { this.deco([0.7, R + 4.5, 0.7], [x + Math.cos(rotY || 0) * f * R * 0.28 + Math.sin(rotY || 0) * s * 2, y + (R + 3) / 2, z - Math.sin(rotY || 0) * f * R * 0.28 + Math.cos(rotY || 0) * s * 2], 0xe8e4dc, { tex: 'truss', kind: 'far', rot: [0, rotY || 0, f * 0.27] }); }, this);
    }, this);
    this.updaters.push(function (t) {
      var a = t * 0.08; wheel.rotation.z = a; bulbs.rotation.z = a;
      for (var j = 0; j < cabs.length; j++) { var bb = cab[j] + a; cabs[j].position.set(Math.cos(bb) * R, Math.sin(bb) * R, 0); }
    });
  };

  // ---- LE CHANTIER: « la valse des grues » — loads hanging from cranes swing across the way
  Course.prototype.craneLoads = function (o) {
    var k = this.k, W = o.W || this.W, top = this.top, z0 = this.z, len = o.len || 30, n = o.n || 3, L = o.L || 9, lane = o.lane || 14, self = this;
    this.slab(this.x, z0, z0 + len, W, top, { tex: o.tex, tint: o.tint });
    this.fences(z0, z0 + len, lane, top, 'jersey', [len / n - 2.5, 2.5]);
    for (var i = 0; i < n; i++) {
      var z = z0 + (i + 0.5) * len / n, px = self.x + (o.xs ? o.xs[i] : 0), piv = [px, top + 1.4 + L, z];
      var m = k.kin([{ size: [2.8, 1.3, 1.7], off: [0, -L, 0], color: 0xffffff, tex: i % 2 ? 'crate' : 'concrete' },
        { size: [3.0, 0.2, 1.9], off: [0, -L - 0.75, 0], color: 0xd8a820, tex: 'stripes', nobody: true },
        { size: [0.06, L, 0.06], off: [-0.9, -L / 2, 0], color: 0x222222, nobody: true }, { size: [0.06, L, 0.06], off: [0.9, -L / 2, 0], color: 0x222222, nobody: true },
        { size: [0.6, 0.6, 0.6], off: [0, 0, 0], color: 0x2a2a2a, nobody: true }], piv);
      m.fn = o.beat ? fSwing(k.C, piv, [0, 0, 1], o.amp || 0.55, k.bt(o.period), k.bt(i * (o.period / n) + (o.ph || 0)) + k.bt(o.period) / 4) : fSwing(k.C, piv, [0, 0, 1], o.amp || 0.55, o.period || 6, i * 2.1 + (o.ph || 0));
      k.deco([lane + 6, 0.7, 0.7], [px, piv[1] + 0.4, z], 0xd8a820, { tex: 'truss' });
      [-1, 1].forEach(function (s) { k.deco([0.7, L + 1.8, 0.7], [px + s * (lane / 2 + 2.6), top + (L + 1.8) / 2, z], 0xd8a820, { tex: 'truss' }); });
      k.deco([lane - 1, 0.03, 1.2], [self.x, top + 0.02, z], 0xffffff, { kind: 'flat', tex: 'stripes' });
    }
    if (o.sign !== false) k.sign(this.x + lane / 2 + 1.2, top + 2.6, z0 + 0.5, o.sign || 'ZONE DE LEVAGE — CHARGES SUSPENDUES', { w: 3.2, floor: top, bg: '#e0a820', fg: '#1a1a1a' });
    this.z += len;
  };
  // builders' hoist cycling up to a landing (replaces the thrown boost)
  Course.prototype.hoist = function (o) {
    var k = this.k, top = this.top, z = this.z, x = this.x + (o.xOff || 0), H = o.H || 3.6, side = o.liftSide || 1;
    k.solid([4, H, 4], [x, top + H / 2, z + 2], 0xb8b4aa, { tex: o.tex || 'concrete' });
    var lx = x + side * 3.4, base = [lx, top + 0.2, z + 2], P = o.period || 9;
    var m = k.kin([{ size: [2.6, 0.4, 3.6], off: [0, 0, 0], color: 0xd8a820, tex: 'stripes' },
      { size: [2.4, H - 0.2, 3.4], off: [0, -0.2 - (H - 0.2) / 2, 0], color: 0x4a4e52, tex: 'truss', uvScale: 1.0 }], base);
    m.fn = fKeyed(base, [0, 1, 0], [[0, 0], [0.3, 0], [0.5, H - 0.2], [0.75, H - 0.2], [0.92, 0], [1, 0]], P, o.ph || 0);
    [-1, 1].forEach(function (s) { k.deco([0.3, H + 4, 0.3], [lx + s * 1.45, top + (H + 4) / 2, z + 0.1], 0xd8a820, { tex: 'truss' }); });
    k.sign(lx, top + H + 3.2, z + 0.1, 'MONTE-CHARGE', { w: 2.4, post: false, bg: '#e0a820', fg: '#1a1a1a' });
    return { x: x, top: top + H, z0: z, z1: z + 4 };
  };
  // tower crane landmark: mast + slewing jib with a counter-jib (rotates slowly), red lamp on top
  Kit.prototype.towerCrane = function (x, y, z, H, J, ph) {
    var T = this.T;
    this.deco([2, H, 2], [x, y + H / 2, z], 0xd8a820, { tex: 'truss', kind: 'far' });
    var g = new T.Group(); g.position.set(x, y + H, z); this.root.add(g);
    var jib = this.animMesh('crane' + x + '_' + z, [{ s: [J, 1.4, 1.4], p: [J / 2 - 2, 0.7, 0] }, { s: [J * 0.35, 1.2, 1.4], p: [-J * 0.175 - 2, 0.6, 0] },
      { s: [2.8, 2.4, 2.6], p: [-J * 0.3, -0.5, 0] }, { s: [3, 2.6, 2.4], p: [0.8, -1.4, 0] }, { s: [0.8, 6, 0.8], p: [0, 3.6, 0] },
      { s: [0.08, 18, 0.08], p: [J * 0.6, -9, 0] }, { s: [1.6, 0.6, 1.6], p: [J * 0.6, -18, 0] }], this.kmat(0xd8a820, 'truss'), g);
    var lamp = this.animMesh('craneLamp' + x + '_' + z, [{ s: [0.6, 0.6, 0.6], p: [0, 6.9, 0] }, { s: [0.5, 0.5, 0.5], p: [J - 2, 1.6, 0] }], new T.MeshBasicMaterial({ color: 0xff3020 }), g);
    this.matCache['craneLamp' + x + '_' + z] = lamp.material;
    this.updaters.push(function (t) { g.rotation.y = Math.sin(t * 0.05 + (ph || 0)) * 1.6; lamp.visible = Math.sin(t * 4) > -0.3; });
  };

  // ---- LES DOCKS: « la marée » — the sea goes up and down every 20 s; pontoons ride it
  var TIDE_P = 20;
  function tideAt(t) { return Math.sin(TAU * t / TIDE_P); }
  Kit.prototype.tideWater = function (mesh, y0, amp) { if (mesh) this.updaters.push(function (t) { mesh.position.y = y0 + amp * tideAt(t); }); };
  // floating pontoon: top = yMid + amp * tide(t)
  Kit.prototype.pontoon = function (x, z, w, d, yMid, amp) {
    var base = [x, yMid - 0.3, z];
    var m = this.kin([{ size: [w, 0.6, d], off: [0, 0, 0], color: 0xa08a6a, tex: 'planks' },
      { size: [w - 0.2, 0.9, d - 0.2], off: [0, -0.7, 0], color: 0x2a3a4a, tex: 'metal', nobody: true },
      { size: [w + 0.1, 0.12, 0.12], off: [0, 0.3, -d / 2], color: 0xe8c020, nobody: true }, { size: [w + 0.1, 0.12, 0.12], off: [0, 0.3, d / 2], color: 0xe8c020, nobody: true }], base);
    m.fn = fSlide(base, [0, 1, 0], amp, TIDE_P, 0);
    return m;
  };
  // tidal basin across the course: floating pontoons, quay ladders, a tide gauge with a lamp
  Course.prototype.tideBasin = function (o) {
    var k = this.k, W = o.W || this.W, top = this.top, z0 = this.z, len = o.len || 14, yMid = o.yMid != null ? o.yMid : top - 1.4, amp = o.amp || 0.8, x = this.x;
    var lanes = o.lanes || [-8, 0, 8], pw = o.pw || 6, nz = o.nz || 3, pd = (len - 0.4 - (nz - 1) * 0.9) / nz;
    lanes.forEach(function (lx) {
      for (var i = 0; i < nz; i++) k.pontoon(x + lx, z0 + 0.2 + pd / 2 + i * (pd + 0.9), pw, pd, yMid, amp);
      k.ladder(x + lx + pw / 2 - 1, z0 + len - 0.55, yMid - amp, top, 0, 0.7);
      k.ladder(x + lx - pw / 2 + 1, z0 + 0.55, yMid - amp, top, Math.PI, 0.7);
    });
    k.solid([0.8, 4, len], [x + W / 2 + 0.4, top - 1.8, z0 + len / 2], 0x6a6660, { tex: 'concrete' });
    k.deco([0.5, 3.4, 0.5], [x - W / 2 + 0.6, top - 1.7, z0 + len / 2], 0x3a3e42, { tex: 'metal' });
    // tide gauge on the near quay wall + lamp (green = pontoons at quay level)
    k.deco([0.6, 3.2, 0.08], [x + W / 2 - 2, top - 1.6, z0 + 0.05], 0xffffff, { tex: 'stripes' });
    var lm = k.lamp(x + W / 2 - 2, top + 2.2, z0 - 0.4, 0.6);
    k.updaters.push(function (t) { var u = tideAt(t); lm.color.setHex(u > 0.55 ? 0x46e05a : u < -0.55 ? 0xff3020 : 0xe8a020); });
    k.sign(x + W / 2 - 2, top + 2.9, z0 - 0.4, o.sign || 'BASSIN À MARÉE — PONTONS FLOTTANTS', { w: 3.4, post: false, bg: '#2a4a6a' });
    k.deco([0.12, 2.9, 0.12], [x + W / 2 - 2, top + 1.45, z0 - 0.4], 0x3a3e42);
    this.bounds(z0, z0 + len, W / 2 + 0.2, { h: 14, y0: yMid - amp - 2 });
    this.z += len;
  };
  // lighthouse landmark with a rotating beam
  Kit.prototype.lighthouse = function (x, y, z, H) {
    var T = this.T;
    for (var i = 0; i < 6; i++) this.deco([4.4 - i * 0.3, H / 6, 4.4 - i * 0.3], [x, y + H / 12 + i * H / 6, z], i % 2 ? 0xc8231e : 0xf2f0ea, { kind: 'far' });
    this.deco([3.6, 2.4, 3.6], [x, y + H + 1.2, z], 0xfff0b0, { kind: 'lit' });
    this.deco([4.4, 0.6, 4.4], [x, y + H + 2.7, z], 0x2a2a2a, { kind: 'far' });
    var bm = new T.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide });
    this.matCache.lhBeam = bm;
    var g = new T.Group(); g.position.set(x, y + H + 1.2, z); this.root.add(g);
    var beam = this.animMesh('lhBeam', [{ s: [80, 2.4, 0.05], p: [40, 0, 0] }, { s: [80, 0.05, 2.4], p: [40, 0, 0] }, { s: [80, 2.4, 0.05], p: [-40, 0, 0] }], bm, g);
    this.updaters.push(function (t) { g.rotation.y = t * 0.6; });
  };

  // ---- LES TOITS: « les rafales » — gusts sweep the roofs left/right; a windsock shows them coming
  Course.prototype.gusts = function (z0, z1, o) {
    o = o || {};
    var k = this.k, T = k.T, A = o.A || 7, P = o.P || 8, ph = o.ph || 0, top = o.top != null ? o.top : this.top, x = this.x, W = o.W || this.W;
    var acc = function (t) { var u = Math.sin(TAU * t / P + ph); return A * u * Math.abs(u); };
    if (o.beat) { // gust snaps in ON the beat: blows for 2 beats every P beats, alternating side each time
      var bpm = k.bpm; acc = function (t) { var b = t * bpm / 60 + ph, u = pmod(b, P), sd = pmod(Math.floor(b / P), 2) ? -1 : 1; return u < 2 ? sd * A * Math.min(1, u / 0.2) * Math.min(1, (2 - u) / 0.4) : 0; };
    }
    k.wind({ x0: x - W / 2 - 8, x1: x + W / 2 + 8, z0: z0, z1: z1, y0: top - 4, y1: top + 7 }, acc);
    var sx = x + (o.sockX != null ? o.sockX : W / 2 - 1.2), sz = z0 + 0.6;
    k.deco([0.12, 3.4, 0.12], [sx, top + 1.7, sz], 0xd8d8d0, { tex: 'metal' });
    var sock = new T.Mesh(k.geo('sock', function () { var g = new T.CylinderGeometry(0.22, 0.38, 1.8, 10, 1, true); g.rotateZ(Math.PI / 2); g.translate(-0.9, 0, 0); return g; }), k.matCache.sockMat || (k.matCache.sockMat = new T.MeshLambertMaterial({ map: k.tex('stripes'), color: 0xff7a30, side: T.DoubleSide })));
    sock.position.set(sx, top + 3.3, sz); sock.userData.noCamBlock = true; k.root.add(sock);
    k.updaters.push(function (t) { var a = acc(t), f = Math.min(1, Math.abs(a) / A); sock.rotation.y = a >= 0 ? Math.PI : 0; sock.rotation.z = (a >= 0 ? 1 : -1) * (1 - f) * 1.2; });
    if (o.sign) k.sign(sx - 1.8, top + 2.4, sz, o.sign, { w: 2.8, floor: top, bg: '#2a2e4a', fg: '#f2c230' });
    return acc;
  };
  // clock tower landmark (hands turn with the race clock)
  Kit.prototype.clockTower = function (x, y, z, H) {
    var T = this.T;
    this.deco([8, H, 8], [x, y + H / 2, z], 0xffffff, { tex: 'brick', kind: 'far' });
    this.deco([9, 1, 9], [x, y + H + 0.5, z], 0xa8a090, { tex: 'concrete', kind: 'far' });
    this.deco([5, 8, 5], [x, y + H + 5, z], 0x5a6a7a, { tex: 'metal', kind: 'far' });
    this.deco([0.6, 6, 0.6], [x, y + H + 12, z], 0x3a3e42, { kind: 'far' });
    var faces = [[0, -4.05, 0], [0, 4.05, Math.PI], [-4.05, 0, -Math.PI / 2], [4.05, 0, Math.PI / 2]], hands = [];
    var hm = new T.MeshBasicMaterial({ color: 0x1a1a1a }); this.matCache.clockHands = hm;
    faces.forEach(function (f, i) {
      this.deco([5.6, 5.6, 0.1], [x + f[0], y + H - 4, z + f[1]], 0xfff0c0, { kind: 'litnofog', rot: [0, f[2], 0] });
      var g = new T.Group(); g.position.set(x + f[0] * 1.03, y + H - 4, z + f[1] * 1.03); g.rotation.y = f[2]; this.root.add(g);
      var hh = this.animMesh('clockH' + i, [{ s: [0.3, 1.5, 0.05], p: [0, 0.75, 0] }], hm, g), mm = this.animMesh('clockM' + i, [{ s: [0.2, 2.3, 0.05], p: [0, 1.15, 0] }], hm, g);
      hands.push([hh, mm]);
    }, this);
    this.updaters.push(function (t) { for (var i = 0; i < hands.length; i++) { hands[i][1].rotation.z = -t * 0.35; hands[i][0].rotation.z = -t * 0.35 / 12 - 1.2; } });
  };

  // ---- LA RUE: « l'heure de pointe » — the traffic (crossStreet) is the rule; landmark: a neon theatre
  Kit.prototype.theatre = function (x, y, z, w, h, name) {
    this.deco([w, h, 14], [x, y + h / 2, z], 0xe8dcc8, { tex: 'facadeNight', kind: 'lit' });
    this.deco([w * 0.6, 6, 10], [x, y + h + 3, z], 0x6a8a7a, { tex: 'metal', kind: 'far' });
    this.deco([w * 0.3, 4, 6], [x, y + h + 8, z], 0xd8b040, { kind: 'far' });
    this.deco([w * 0.9, 2.6, 0.4], [x, y + 6, z - 7.4], 0xff3a6a, { kind: 'lit' });
    this.deco([w * 0.92, 0.3, 0.5], [x, y + 7.4, z - 7.4], 0xffe0a0, { kind: 'lit' });
    this.deco([w * 0.92, 0.3, 0.5], [x, y + 4.6, z - 7.4], 0xffe0a0, { kind: 'lit' });
    this.sign(x, y + 6, z - 7.7, name, { w: w * 0.85, post: false, bg: '#ff3a6a', fg: '#fff4c0' });
  };

  // ---- LA LAVERIE: « l'essorage » — giant drums turn, soapy floors slide
  Course.prototype.soap = function (len, o) { // soapy floor (ice material) with foam patches
    o = o || {};
    var k = this.k, W = o.W || this.W, z0 = this.z;
    this.slab(this.x, z0, z0 + len, W, this.top, { tex: 'concrete', tint: 0xd8e8f0, mat: 'ice', edge: false });
    for (var i = 0; i < len / 3; i++) k.deco([1 + k.rng() * 2, 0.06, 1 + k.rng() * 2], [this.x + (k.rng() - 0.5) * (W - 3), this.top + 0.03, z0 + 1 + k.rng() * (len - 2)], 0xffffff, { kind: 'flat' });
    k.sign(this.x - W / 2 + 1.6, this.top + 2.2, z0 + 0.3, 'SOL GLISSANT', { w: 2.0, floor: this.top, bg: '#e8c020', fg: '#1a1a1a' });
    this.z += len;
  };

  // ---- LE PARKING: « les barrières » — boom barriers swing up and down, cars back out of bays
  // beat = true: period / ph are in BEATS, the boom snaps up on the beat and slams down 2 beats later
  Kit.prototype.boom = function (x, z, top, len, period, ph, dir, beat) {
    dir = dir || 1;
    if (beat) { period = this.bt(period); ph = this.bt(ph); }
    var piv = [x, top + 1.0, z];
    this.solid([0.7, 1.2, 0.7], [x - dir * 0.5, top + 0.6, z], 0xd8d8d0, { tex: 'metal' });
    var m = this.kin([{ size: [len, 0.22, 0.22], off: [dir * len / 2, 0, 0], color: 0xffffff, tex: 'barrier' }], piv);
    var up = beat ? function (t) { var u = pmod(t + ph, period) / period; return u < 0.25 ? 0 : u < 0.31 ? (u - 0.25) / 0.06 : u < 0.75 ? 1 : u < 0.81 ? 1 - (u - 0.75) / 0.06 : 0; } : function (t) { var u = pmod(t + ph, period) / period; return u < 0.35 ? 0 : u < 0.45 ? (u - 0.35) / 0.1 : u < 0.8 ? 1 : u < 0.9 ? 1 - (u - 0.8) / 0.1 : 0; };
    m.fn = fPath(this.C, function (t) { var e = up(t); e = e * e * (3 - 2 * e); return [piv[0], piv[1], piv[2], 0, 0, dir * e * 1.45]; });
    return m;
  };
  Kit.prototype.reversingCar = function (x, z0, z1, top, period, ph, color, yaw, beat) { // a car backing out of a bay and back in
    var b = [x, top + 0.75, z0];
    if (beat) { period = this.bt(period); ph = this.bt(ph); }
    var m = this.kin([{ size: [1.9, 1.0, 4.2], off: [0, 0, 0], color: color || 0x3a5a8a, tex: 'metal' }, { size: [1.6, 0.6, 2.2], off: [0, 0.75, -0.3], color: 0x1a2028, nobody: true },
      { size: [0.3, 0.2, 0.05], off: [-0.7, 0.1, 2.12], color: 0xff3020, nobody: true, emissive: 0.8 }, { size: [0.3, 0.2, 0.05], off: [0.7, 0.1, 2.12], color: 0xff3020, nobody: true, emissive: 0.8 }], b);
    m.fn = fPath(this.C, function (t) { var u = pmod(t + ph, period) / period, e = u < 0.2 ? 0 : u < 0.45 ? (u - 0.2) / 0.25 : u < 0.65 ? 1 : u < 0.9 ? 1 - (u - 0.65) / 0.25 : 0; e = e * e * (3 - 2 * e); return [x + (z1 - z0) * e * Math.sin(yaw || 0), b[1], z0 + (z1 - z0) * e * Math.cos(yaw || 0), 0, yaw || 0, 0]; });
    return m;
  };

  // ---- LA PLAGE: « les vagues » — waves run up the beach and pull back (jump them or get rolled)
  Kit.prototype.wave = function (xSea, xLand, z, d, top, period, ph) {
    // runs sea -> land on the sand (0.7 high: jump it), sinks, goes back UNDER the sand, rises at sea
    var wm = waterMat(this, 'waveWater', 0.75, 0x5a9ab8), fm = waterMat(this, 'waveFoam', 0.85, 0xf6fbff);
    var hi = top + 0.3, lo = top - 1.0, dir = xLand >= xSea ? 1 : -1;
    var m = this.kin([{ size: [2.4, 0.7, d], off: [0, 0, 0], material: wm, cast: false }, { size: [0.9, 0.85, d + 0.1], off: [dir * 1.0, 0.1, 0], material: fm, nobody: true, cast: false }], [xSea, lo, z]);
    m.fn = fPath(this.C, function (t) {
      var u = pmod(t + ph, period) / period, x, y, e;
      if (u < 0.45) { e = u / 0.45; e = e * (2 - e); x = xSea + (xLand - xSea) * e; y = hi; }
      else if (u < 0.55) { e = (u - 0.45) / 0.1; x = xLand; y = hi + (lo - hi) * e * e * (3 - 2 * e); }
      else if (u < 0.92) { e = (u - 0.55) / 0.37; x = xLand + (xSea - xLand) * e * e * (3 - 2 * e); y = lo; }
      else { e = (u - 0.92) / 0.08; x = xSea; y = lo + (hi - lo) * e * e * (3 - 2 * e); }
      return [x, y, z, 0, 0, 0];
    });
    return m;
  };
  Kit.prototype.lamp = function (x, y, z, size) {
    var m = new this.T.MeshBasicMaterial({ color: 0x401010 }); this.matCache['lamp' + this.updaters.length + '_' + x + '_' + z + '_' + y] = m;
    var me = new this.T.Mesh(this.unitBox, m); me.scale.set(size || 0.45, size || 0.45, 0.2); me.position.set(x, y, z); me.userData.noCamBlock = true; this.root.add(me);
    return m;
  };
  // ---------- street furniture (static, climbable where it makes sense) ----------
  Kit.prototype.car = function (x, top, z, yaw, col) {
    col = col == null ? [0x8a2a2a, 0x2a3a5a, 0xb8b8b0, 0x2a2a2a, 0x3a5a3a, 0xc8a040][(this.rng() * 6) | 0] : col;
    this.solid([1.8, 1.0, 4.2], [x, top + 0.85, z], col, { tex: 'metal', rot: [0, yaw, 0] });
    var o = rotXZ(0, -0.3, yaw);
    this.solid([1.6, 0.7, 2.2], [x + o[0], top + 1.7, z + o[1]], 0x1a2028, { rot: [0, yaw, 0] });
    this.deco([1.64, 0.08, 2.24], [x + o[0], top + 2.08, z + o[1]], col, { rot: [0, yaw, 0] });
    for (var i = -1; i <= 1; i += 2) { var w = rotXZ(0, i * 1.35, yaw); this.deco([1.9, 0.62, 0.62], [x + w[0], top + 0.31, z + w[1]], 0x151515, { rot: [0, yaw, 0] }); }
  };
  Kit.prototype.van = function (x, top, z, yaw, col) {
    col = col || 0xe8e6e0;
    this.solid([2.0, 2.0, 4.0], [x + rotXZ(0, -0.5, yaw)[0], top + 1.35, z + rotXZ(0, -0.5, yaw)[1]], col, { tex: 'corrugated', rot: [0, yaw, 0] });
    var f = rotXZ(0, 2.0, yaw);
    this.solid([2.0, 1.5, 1.2], [x + f[0], top + 1.1, z + f[1]], col, { rot: [0, yaw, 0] });
    this.deco([1.9, 0.5, 0.06], [x + f[0] * 1.31, top + 1.55, z + f[1] * 1.31], 0x1a2028, { rot: [0, yaw, 0] });
    for (var i = -1; i <= 1; i += 2) { var w = rotXZ(0, i * 1.7, yaw); this.deco([2.1, 0.66, 0.66], [x + w[0], top + 0.33, z + w[1]], 0x151515, { rot: [0, yaw, 0] }); }
  };
  // market stall along z: table + walkable striped awning at 2.3 m
  Kit.prototype.stall = function (x, top, z, len, col) {
    col = col || [0xc8231e, 0x2a6a3a, 0x2a4a8a, 0xd8a020][(this.rng() * 4) | 0];
    this.solid([1.2, 0.9, len], [x, top + 0.45, z], 0x8a6a48, { tex: 'planks' });
    this.solid([2.6, 0.14, len + 0.4], [x, top + 2.33, z], col, { tex: 'barrier' });
    for (var s = -1; s <= 1; s += 2) for (var e = -1; e <= 1; e += 2) this.deco([0.08, 2.3, 0.08], [x + s * 1.1, top + 1.15, z + e * len / 2], 0x5a5e62, { tex: 'metal' });
    var goods = [0xd84a2a, 0xe8c040, 0x6aa83a, 0xe88a2a, 0x9a3a6a];
    for (var g = 0; g < len - 0.4; g += 0.6) this.deco([0.5, 0.25, 0.5], [x + (this.rng() - 0.5) * 0.4, top + 1.02, z - len / 2 + 0.4 + g], goods[(this.rng() * goods.length) | 0], { tex: 'crate' });
  };
  Kit.prototype.bin = function (x, top, z) {
    this.solid([0.7, 1.1, 0.7], [x, top + 0.55, z], 0x2a5a3a, { tex: 'metal' });
    this.deco([0.76, 0.08, 0.76], [x, top + 1.14, z], 0x1a3a2a);
  };
  Kit.prototype.dumpster = function (x, top, z, yaw) {
    this.solid([1.3, 1.4, 2.2], [x, top + 0.7, z], 0x2e5a3e, { tex: 'metal', rot: [0, yaw || 0, 0] });
    this.deco([1.36, 0.1, 2.26], [x, top + 1.45, z], 0x1e3a2a, { rot: [0, yaw || 0, 0] });
  };
  Kit.prototype.bench = function (x, top, z, yaw) {
    this.solid([0.55, 0.48, 1.8], [x, top + 0.24, z], 0x7a5a3a, { tex: 'planks', rot: [0, yaw || 0, 0] });
    var b = rotXZ(-0.25, 0, yaw || 0);
    this.deco([0.08, 0.5, 1.8], [x + b[0], top + 0.7, z + b[1]], 0x7a5a3a, { tex: 'planks', rot: [0, yaw || 0, 0] });
  };
  Kit.prototype.treeSolid = function (x, top, z, s, kind) {
    this.solid([0.45, 2.6 * (s || 1), 0.45], [x, top + 1.3 * (s || 1), z], 0x5a4632, { invisible: true });
    this.tree(x, top, z, s || 1, kind, 'far');
  };
  // construction fence panel line (2.0 m: climbable), see-through mesh
  Kit.prototype.heras = function (x0, z0, x1, z1, top) {
    var dx = x1 - x0, dz = z1 - z0, L = Math.sqrt(dx * dx + dz * dz), yaw = Math.atan2(dx, dz);
    this.solid([0.12, 2.0, L], [(x0 + x1) / 2, top + 1.0, (z0 + z1) / 2], 0xc8ccd0, { tex: 'truss', rot: [0, yaw, 0] });
    for (var u = 0; u <= L + 0.01; u += 3.5) { var f = u / L; this.deco([0.5, 0.18, 0.7], [x0 + dx * f, top + 0.09, z0 + dz * f], 0x9a968c, { tex: 'concrete', rot: [0, yaw, 0] }); }
  };
  // a house block: solid facade box with a gravel roof you can walk on
  Kit.prototype.house = function (x, z0, z1, D, h, top, o) {
    o = o || {};
    var tex = o.night ? 'facadeNight' : (o.tex || 'facadeDay');
    this.solid([D, h, z1 - z0], [x, top + h / 2, (z0 + z1) / 2], o.tint || 0xffffff, { tex: tex, kind: o.night ? 'lit' : undefined });
    this.deco([D, 0.06, z1 - z0], [x, top + h + 0.03, (z0 + z1) / 2], o.roofTint || 0xa09a90, { tex: 'gravel', kind: 'flat' });
    if (o.edge !== false) this.deco([0.25, 0.3, z1 - z0], [x - (o.side || 1) * (D / 2 - 0.12), top + h + 0.15, (z0 + z1) / 2], 0x8a8478, { tex: 'concrete' });
  };

  // ---------- start pen (contract: inst.puzzleArea flat >= 14x5, inst.startGate = the only opening,
  // main.js plugs it with its own temporary wall). Walls 4.6 m: not climbable, not jumpable.
  Course.prototype.startPen = function (o) {
    o = o || {};
    var k = this.k, W = o.penW || 18, top = this.top, x = this.x, z0 = -15, z1 = -2, H = 4.6, gw = 6;
    var wt = o.wallTex || 'brick', wc = o.wallTint || 0xffffff;
    if (o.open) { this.slab(x, z0, z1 + 0.4, W, top, { tex: o.tex, tint: o.tint }); k.gantry(x, z1 + 2.5, top, 8, false, this.st.truss); var sp0 = k.tp(x, z0 + 6); this.spawn = { x: sp0[0], y: top + 0.05, z: sp0[1], yaw: k.xf.yaw }; this.z = z1 + 0.4; return; }
    this.slab(x, z0, z1 + 0.4, W, top, { tex: o.tex, tint: o.tint });
    k.solid([W + 0.8, H, 0.4], [x, top + H / 2, z0 - 0.2], wc, { tex: wt });
    k.solid([0.4, H, z1 - z0 + 0.4], [x - W / 2 - 0.2, top + H / 2, (z0 + z1) / 2], wc, { tex: wt });
    k.solid([0.4, H, z1 - z0 + 0.4], [x + W / 2 + 0.2, top + H / 2, (z0 + z1) / 2], wc, { tex: wt });
    var side = (W - gw) / 2 + 0.4;
    k.solid([side, H, 0.4], [x - gw / 2 - side / 2, top + H / 2, z1 + 0.2], wc, { tex: wt });
    k.solid([side, H, 0.4], [x + gw / 2 + side / 2, top + H / 2, z1 + 0.2], wc, { tex: wt });
    [-1, 1].forEach(function (s) {
      k.deco([0.6, H + 0.6, 0.7], [x + s * (gw / 2 + 0.3), top + (H + 0.6) / 2, z1 + 0.2], 0x6a6e72, { tex: 'metal' });
      k.deco([W + 0.8, 0.25, 0.6], [x, top + H + 0.12, z0 - 0.2], 0x8a8478, { tex: 'concrete' });
    });
    // puzzle floor: painted court 16 x 6
    var pz = z0 + 5.5;
    k.deco([16.4, 0.03, 6.4], [x, top + 0.012, pz], 0xf2f2ea, { kind: 'flat' });
    k.deco([16, 0.035, 6], [x, top + 0.018, pz], o.puzzleTint || 0x3a5a7a, { kind: 'flat', tex: 'concrete' });
    k.gantry(x, z1 + 2.5, top, 8, false, this.st.truss);
    this.startGate = { x: x, y: top, z: z1 + 0.2, w: gw, h: H };
    this.puzzleArea = { x: x, y: top, z: pz, w: 16, d: 6 };
    var sp = k.tp(x, z0 + 1.4);
    this.spawn = { x: sp[0], y: top + 0.05, z: sp[1], yaw: k.xf.yaw };
    this.z = z1 + 0.4;
  };

  // ---------- enemies: guard dogs, security guards, seagulls / pigeons ----------
  // Visual only (no bodies): they chase the nearest player in range (ties by id) inside a leash
  // circle, knock the LOCAL player via env.hitLocal on contact (>= 1.8 s between hits), then lose
  // interest for a while and walk back to their post.
  // v5: slower, gentler (push ~60 %), 3 s between attacks, give up quicker; all punchable (hitEnemies)
  var ENEMY = {
    dog: { speed: 4.8, aggro: 7, leash: 9, chase: 3.5, reach: 0.9, push: 4.2, up: 1.8, stun: 0.7 },
    guard: { speed: 3.8, aggro: 6.5, leash: 8, chase: 3, reach: 1.0, push: 3.6, up: 1.5, stun: 0.9 },
    gull: { speed: 6.4, aggro: 7, leash: 12, chase: 2.5, reach: 0.9, push: 3.9, up: 1.2, stun: 0.5, fly: 5 },
    goose: { speed: 4.2, aggro: 6, leash: 7, chase: 3, reach: 0.85, push: 3, up: 1.2, stun: 0.5 },
    cat: { speed: 5.4, aggro: 6, leash: 7, chase: 2.5, reach: 0.8, push: 2.7, up: 1.2, stun: 0.4 },
    pigeon: { speed: 5.6, aggro: 4.5, leash: 8, chase: 2, reach: 0.7, push: 2.1, up: 0.9, stun: 0.3, fly: 3 }
  };
  Kit.prototype.enemy = function (type, x, y, z, o) {
    o = o || {};
    this._eCount = this._eCount || {};
    var ec = this._eCount[type] = (this._eCount[type] || 0) + 1;
    if (ec % 2 === 0 && !o.keep) return null; // v5: about half as many
    var wp0 = this.tp(x, z); x = wp0[0]; z = wp0[1];
    var T = this.T, cfg = {}, d = ENEMY[type], g = new T.Group(), legs = [], wings = [], tail = null;
    for (var key in d) cfg[key] = d[key];
    for (var key2 in o) cfg[key2] = o[key2];
    var M = function (c, t) { return this.kmat(c, t); }.bind(this);
    var box = function (sx, sy, sz, px, py, pz, mat, parent) { var m = new T.Mesh(this.unitBox, mat); m.scale.set(sx, sy, sz); m.position.set(px, py, pz); m.castShadow = true; (parent || g).add(m); return m; }.bind(this);
    var leg = function (px, py, pz, sx, len, mat) { var p = new T.Group(); p.position.set(px, py, pz); g.add(p); box(sx, len, sx, 0, -len / 2, 0, mat, p); legs.push(p); return p; };
    if (type === 'dog' || type === 'cat') {
      var fur = M(o.color || (type === 'cat' ? 0x2a2622 : 0x3a2a1e)), dark = M(0x1a1410);
      box(0.4, 0.38, 0.95, 0, 0.62, 0, fur); box(0.32, 0.3, 0.38, 0, 0.86, 0.6, fur); box(0.18, 0.14, 0.22, 0, 0.8, 0.86, dark);
      box(0.08, 0.16, 0.06, -0.11, 1.06, 0.56, dark); box(0.08, 0.16, 0.06, 0.11, 1.06, 0.56, dark);
      box(0.42, 0.06, 0.08, 0, 0.74, 0.42, M(0xc8231e));
      leg(-0.14, 0.45, 0.36, 0.1, 0.45, fur); leg(0.14, 0.45, 0.36, 0.1, 0.45, fur); leg(-0.14, 0.45, -0.36, 0.1, 0.45, fur); leg(0.14, 0.45, -0.36, 0.1, 0.45, fur);
      tail = new T.Group(); tail.position.set(0, 0.72, -0.48); g.add(tail); box(0.06, 0.06, 0.34, 0, 0.06, -0.16, fur, tail); tail.rotation.x = -0.6;
    } else if (type === 'guard') {
      var vest = M(0xe8d020), pants = M(0x22262e), skin = M(0xc89a78), black = M(0x14161a);
      box(0.5, 0.62, 0.3, 0, 1.28, 0, vest); box(0.52, 0.08, 0.32, 0, 1.2, 0, M(0xd8d8d0));
      box(0.26, 0.28, 0.26, 0, 1.76, 0, skin); box(0.3, 0.08, 0.34, 0, 1.92, 0.03, black);
      box(0.12, 0.55, 0.12, -0.33, 1.3, 0, vest); box(0.12, 0.55, 0.12, 0.33, 1.3, 0, vest);
      leg(-0.13, 0.96, 0, 0.16, 0.92, pants); leg(0.13, 0.96, 0, 0.16, 0.92, pants);
      box(0.06, 0.06, 0.5, 0.36, 1.05, 0.2, black); // torch
    } else { // gull / pigeon
      var goose = type === 'goose', gull = type === 'gull' || goose, body = M(goose ? 0xf4f2ea : gull ? 0xf2f2ee : 0x7a7e8a), wing = M(goose ? 0xd8d6ce : gull ? 0xb8bcc4 : 0x5a5e6a);
      var sc = goose ? 1.7 : gull ? 1.4 : 0.9;
      if (goose) { box(0.1 * sc, 0.45 * sc, 0.1 * sc, 0, 0.3 * sc, 0.32 * sc, body); box(0.12 * sc, 0.12 * sc, 0.2 * sc, 0, 0.55 * sc, 0.4 * sc, body); leg(-0.06 * sc, -0.12 * sc, 0, 0.05, 0.3, M(0xe8902a)); leg(0.06 * sc, -0.12 * sc, 0, 0.05, 0.3, M(0xe8902a)); }
      box(0.3 * sc, 0.28 * sc, 0.62 * sc, 0, 0, 0, body); box(0.2 * sc, 0.2 * sc, 0.22 * sc, 0, 0.12 * sc, 0.36 * sc, body);
      box(0.06 * sc, 0.06 * sc, 0.16 * sc, 0, 0.1 * sc, 0.52 * sc, M(gull ? 0xe8b020 : 0x3a3a3a));
      for (var s = -1; s <= 1; s += 2) { var wp = new T.Group(); wp.position.set(s * 0.14 * sc, 0.06 * sc, 0); g.add(wp); box(0.7 * sc, 0.04 * sc, 0.34 * sc, s * 0.35 * sc, 0, 0, wing, wp); wings.push(wp); }
    }
    if (type === 'cat') { g.children.forEach(function (m) { m.scale.multiplyScalar(0.55); m.position.multiplyScalar(0.55); }); }
    g.position.set(x, y, z);
    this.root0.add(g);
    if (type === 'goose') g.children.forEach(function (m) { m.position.y += 0.42; });
    var e = { type: type, cfg: cfg, g: g, legs: legs, wings: wings, tail: tail, home: [x, y, z], pos: [x, y + (cfg.fly || 0), z], yaw: 0, cd: 0, chaseT: 0, rest: 0, phase: this.enemies.length * 1.7, speed: 0, kv: null, stunT: 0, hits: 0, fleeT: 0 };
    this.enemies.push(e);
    (this.enemyInfo || (this.enemyInfo = [])).push({ type: type, x: x, y: y, z: z, leash: cfg.leash });
    return e;
  };
  // punch / bat / blast / throw on enemies: every client applies the same hit locally.
  // Hit enemies are thrown (vx, vz + a bit of y), stunned 3 s; 2 hits (or power >= 2) -> they run away.
  Kit.prototype.hitEnemies = function (x, y, z, r, vx, vz, power) {
    if (!isFinite(x + y + z)) return 0;
    r = r > 0 ? r : 1.2; vx = +vx || 0; vz = +vz || 0; power = +power || 1;
    var n = 0;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.fleeT > 0) continue;
      var cy = e.pos[1] + (e.cfg.fly ? 0 : 0.5), dx = e.pos[0] - x, dy = cy - y, dz = e.pos[2] - z;
      if (dx * dx + dy * dy + dz * dz > (r + 0.4) * (r + 0.4)) continue;
      n++;
      var sp = Math.sqrt(vx * vx + vz * vz), kx = vx, kz = vz;
      if (sp < 0.5) { var dl = Math.sqrt(dx * dx + dz * dz) || 1; kx = dx / dl * 4; kz = dz / dl * 4; sp = 4; }
      if (sp > 12) { kx *= 12 / sp; kz *= 12 / sp; }
      e.kv = [kx, 3 + Math.min(4, power * 1.5), kz];
      e.stunT = 3; e.chaseT = 0; e.cd = Math.max(e.cd, 3);
      e.hits += power >= 2 ? 2 : 1;
      if (e.hits >= 2) { e.fleeT = 7; e.fleeDir = Math.atan2(kx, kz); e.hits = 0; }
    }
    return n;
  };
  Kit.prototype.updateEnemies = function (t, dt, env) {
    var players = env && env.players ? env.players : [];
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i], c = e.cfg, h = e.home, fly = c.fly || 0;
      e.cd -= dt; e.rest -= dt;
      // knocked back: ballistic flight, then lies stunned
      if (e.kv) {
        e.pos[0] += e.kv[0] * dt; e.pos[1] += e.kv[1] * dt; e.pos[2] += e.kv[2] * dt;
        e.kv[1] -= 20 * dt; e.kv[0] *= 1 - dt * 1.5; e.kv[2] *= 1 - dt * 1.5;
        var floorY = fly ? h[1] + 0.3 : h[1];
        if (e.pos[1] <= floorY && e.kv[1] < 0) { e.pos[1] = floorY; e.kv = null; }
      }
      if (e.stunT > 0 || e.kv) {
        e.stunT -= dt;
        e.g.position.set(e.pos[0], e.pos[1], e.pos[2]);
        e.g.rotation.set(0, e.yaw, e.kv ? Math.sin(t * 20) * 0.8 : 1.4);
        if (e.stunT <= 0 && !e.kv) { e.g.rotation.z = 0; e.rest = Math.max(e.rest, 1.5); }
        continue;
      }
      var tgt = null, best = 1e9, gx, gy, gz, sp;
      if (e.fleeT > 0) { // running away, then back home (no attacks)
        e.fleeT -= dt;
        var fr = e.fleeT > 3 ? 1 : 0;
        gx = fr ? e.pos[0] + Math.sin(e.fleeDir) * 5 : h[0]; gz = fr ? e.pos[2] + Math.cos(e.fleeDir) * 5 : h[2];
        gy = h[1] + (fly ? fly + (fr ? 4 : 0) : 0); sp = fr ? c.speed * 1.2 : 2.5;
        if (e.fleeT <= 0) e.rest = 6;
      } else {
        // target: nearest player in aggro range and inside the leash (ties broken by id)
        if (e.rest <= 0) for (var p = 0; p < players.length; p++) {
          var pl = players[p];
          if (!pl || !isFinite(pl.x + pl.y + pl.z)) continue;
          var lx = pl.x - h[0], lz = pl.z - h[2];
          if (lx * lx + lz * lz > (c.leash + 1) * (c.leash + 1) || Math.abs(pl.y - h[1] - 0.9) > (fly ? 6 : 2.5)) continue;
          var dx = pl.x - e.pos[0], dz = pl.z - e.pos[2], dd = dx * dx + dz * dz;
          if (dd > c.aggro * c.aggro) continue;
          if (dd < best - 1e-6 || (Math.abs(dd - best) <= 1e-6 && tgt && String(pl.id) < String(tgt.id))) { best = dd; tgt = pl; }
        }
        if (tgt) {
          e.chaseT += dt;
          if (e.chaseT > c.chase) { e.rest = 4; e.chaseT = 0; }
          gx = tgt.x; gz = tgt.z; gy = fly ? tgt.y + 0.2 : h[1]; sp = c.speed;
        } else {
          e.chaseT = Math.max(0, e.chaseT - dt);
          var a = t * (fly ? 0.6 : 0.25) + e.phase, r = fly ? 4 : 1.5;
          gx = h[0] + Math.cos(a) * r; gz = h[2] + Math.sin(a) * r; gy = h[1] + fly + (fly ? Math.sin(t * 0.8 + e.phase) * 0.6 : 0);
          sp = fly ? 3.5 : (e.rest > 0 ? 2.6 : 1.4);
        }
      }
      var vx = gx - e.pos[0], vy = gy - e.pos[1], vz = gz - e.pos[2], L = Math.sqrt(vx * vx + vy * vy + vz * vz);
      var step = Math.min(L, sp * dt);
      if (L > 1e-4) { e.pos[0] += vx / L * step; e.pos[1] += vy / L * step; e.pos[2] += vz / L * step; }
      if (!fly) e.pos[1] = h[1];
      var lim = e.fleeT > 0 ? c.leash + 6 : c.leash;
      var ox = e.pos[0] - h[0], oz = e.pos[2] - h[2], ol = Math.sqrt(ox * ox + oz * oz);
      if (ol > lim) { e.pos[0] = h[0] + ox / ol * lim; e.pos[2] = h[2] + oz / ol * lim; }
      e.speed = step / dt;
      if (L > 0.05 && (vx * vx + vz * vz) > 1e-4) {
        var ty = Math.atan2(vx, vz), dy = ty - e.yaw;
        while (dy > Math.PI) dy -= TAU; while (dy < -Math.PI) dy += TAU;
        e.yaw += clamp(dy, -dt * 8, dt * 8);
      }
      // contact (at most one attack every 3 s)
      if (tgt && e.cd <= 0) {
        var cx = tgt.x - e.pos[0], cz = tgt.z - e.pos[2], cy = tgt.y - (e.pos[1] + (fly ? 0 : 0.6));
        if (cx * cx + cz * cz < c.reach * c.reach && Math.abs(cy) < (fly ? 1.0 : 1.3)) {
          var nn = Math.sqrt(cx * cx + cz * cz) || 1;
          if (tgt.local && env && typeof env.hitLocal === 'function') env.hitLocal(cx / nn * c.push, c.up, cz / nn * c.push, c.stun);
          e.cd = 3; e.rest = fly ? 3 : 3.5; e.chaseT = 0;
        }
      }
      // animate
      e.g.position.set(e.pos[0], e.pos[1], e.pos[2]);
      e.g.rotation.set(0, e.yaw, 0);
      var sw = Math.min(1, e.speed / 4);
      if (e.legs.length) for (var l = 0; l < e.legs.length; l++) e.legs[l].rotation.x = Math.sin(t * (6 + e.speed * 1.6) + (l % 2 ? Math.PI : 0) + (l > 1 ? Math.PI : 0)) * 0.7 * sw;
      if (e.tail) e.tail.rotation.y = Math.sin(t * 14) * 0.6;
      if (e.wings.length) {
        var act = tgt || e.fleeT > 0;
        var fl = Math.sin(t * (act ? 16 : 7) + e.phase) * (act ? 0.9 : 0.5);
        e.wings[0].rotation.z = fl; e.wings[1].rotation.z = -fl;
        e.g.rotation.x = act && c.fly ? 0.35 : 0;
      }
    }
  };

  // ---------- street building blocks (cursor-based, wide) ----------
  // row of houses along one side; hs = heights (each house same length), D = depth
  Course.prototype.houses = function (side, z0, z1, W, hs, o) {
    o = o || {};
    var k = this.k, D = o.D || 6, n = hs.length, L = (z1 - z0) / n, x = this.x + side * (W / 2 + D / 2), top = this.top, maxH = 0;
    var tints = o.tints || [0xffffff, 0xf2e2d0, 0xe0e8ee, 0xf0d8c8, 0xe8e0c0];
    for (var i = 0; i < n; i++) {
      if (!hs[i]) continue;
      k.house(x, z0 + i * L, z0 + (i + 1) * L, D, hs[i], top, { night: o.night, side: side, tint: tints[(i + (side > 0 ? 2 : 0)) % tints.length], tex: o.tex });
      maxH = Math.max(maxH, hs[i]);
    }
    // backdrop wall behind the row (keeps roof runners in)
    k.solid([0.6, maxH + 8, z1 - z0], [this.x + side * (W / 2 + D + 0.3), top + (maxH + 8) / 2, (z0 + z1) / 2], 0xd8d0c4, { tex: o.night ? 'facadeNight' : 'facadeDay', kind: o.night ? 'lit' : 'far' });
    return { x: x, L: L };
  };
  // wide street segment: sidewalks, parked cars, houses both sides
  // o: { len, W, left: {hs, ladder: [i...], dump: [i...]}, right: {...}, cars, props(c, z0, z1), night }
  Course.prototype.street = function (o) {
    var k = this.k, W = o.W || this.W || 22, len = o.len || 40, z0 = this.z, z1 = z0 + len, top = this.top, x = this.x, D = o.D || 6;
    this.slab(x, z0, z1, W, top, { tex: o.tex || 'asphalt', tint: o.tint || 0x9a9a9a, edge: false });
    if (o.sidewalk !== false) for (var s = -1; s <= 1; s += 2) {
      k.solid([3, 0.15, len], [x + s * (W / 2 - 1.5), top + 0.075, (z0 + z1) / 2], 0xb8b2a8, { tex: 'concrete' });
      k.deco([0.2, 0.16, len], [x + s * (W / 2 - 3.05), top + 0.08, (z0 + z1) / 2], 0x8a8680, { tex: 'concrete' });
      if (o.lamps !== false) for (var lz = z0 + 4; lz < z1; lz += 14) k.lampPost(x + s * (W / 2 - 0.6), top + 0.15, lz, s, !!o.night);
    }
    var self = this;
    [-1, 1].forEach(function (s) {
      var spec = s < 0 ? o.left : o.right;
      if (!spec) return;
      var r = self.houses(s, z0, z1, W, spec.hs, { night: o.night, D: D, tex: spec.tex });
      (spec.ladder || []).forEach(function (i) {
        var lzz = z0 + (i + 0.5) * r.L, h = spec.hs[i];
        k.ladder(x + s * (W / 2 - 0.45), lzz, top, top + h, s * Math.PI / 2);
      });
      (spec.fe || []).forEach(function (i) { k.fireEscape(x + s * W / 2, s, z0 + i * r.L + 0.4, top, spec.hs[i]); });
      (spec.dump || []).forEach(function (i) { var h = spec.hs[i]; k.dumpster(x + s * (W / 2 - 0.7), top, z0 + (i + 0.5) * r.L + 1.5); });
      (spec.awning || []).forEach(function (i) { // shop awning (mid layer) at 2.4 m
        k.solid([2.2, 0.12, r.L - 1], [x + s * (W / 2 - 1.1), top + 2.4, z0 + (i + 0.5) * r.L], [0xc8231e, 0x2a6a3a, 0x2a4a8a][i % 3], { tex: 'barrier' });
      });
    });
    if (o.cars !== false) {
      for (var cz = z0 + 3; cz < z1 - 3; cz += 7 + ((k.rng() * 4) | 0)) {
        var side = o.cars === 1 || o.cars === -1 ? o.cars : (k.rng() < 0.5 ? -1 : 1);
        if (k.rng() < 0.3) continue;
        k.car(x + side * (W / 2 - 4.3), top, cz + 2, 0);
      }
    }
    if (o.props) o.props(this, z0, z1);
    this.z = z1;
  };
  // checkpoint line at the current z, wide enough for roof runners
  Course.prototype.mark = function (w, pu) {
    this.k.checkpoint(this.x, this.z - 1, this.top, w);
    if (pu != null) this.k.powerup(this.x + pu, this.top, this.z - 2);
  };
  // cross street with traffic (cars/bus/bikes along x), optional sabotage plank between roofs
  // o: { len, W, vehicles: [{skin, period, speed, ph, dir, color}], plank: {side, y}, D }
  Course.prototype.crossStreet = function (o) {
    var k = this.k, T = k.T, len = o.len || 10, W = o.W || this.W || 22, z0 = this.z, top = this.top, x = this.x, zc = z0 + len / 2;
    this.slab(x, z0, z0 + len, W + 2 * (o.D || 6) + 2, top, { tex: 'asphalt', tint: 0x8a8a8a, edge: false, base: o.base });
    k.deco([200, 0.04, len - 2], [x, top + 0.02, zc], 0x5a5a5e, { tex: 'asphalt', kind: 'flat' });
    for (var zz = z0 + 1.2; zz < z0 + len - 1; zz += 1.2) k.deco([3, 0.05, 0.6], [x, top + 0.04, zz], 0xf2f2ea, { kind: 'flat' }); // zebra
    var wh = wheel(T, k), self = this;
    (o.vehicles || [{}]).forEach(function (v, vi) {
      var skin = v.skin || 'car', parts, H, L, D;
      if (skin === 'bus' || skin === 'tram') {
        L = skin === 'tram' ? 20 : 11; H = 2.9; D = 2.5;
        var bc = v.color || (skin === 'tram' ? 0xe8e4dc : 0x2a8a5a);
        parts = [{ size: [L, H, D], off: [0, 0, 0], color: bc, tex: 'metal', uvScale: 3 },
          { size: [L - 1.2, 0.9, D + 0.04], off: [0.2, 0.55, 0], color: 0x1a2028, nobody: true },
          { size: [L + 0.05, 0.25, D + 0.06], off: [0, -0.5, 0], color: skin === 'tram' ? 0xc8231e : 0xf2c230, nobody: true }];
        [-L / 3, L / 3].forEach(function (wx) { parts.push({ geo: wh, off: [wx, -H / 2, D / 2 - 0.15], color: 0x111111, scale: [1.5, 1.5, 1.5] }); });
      } else if (skin === 'bike' || skin === 'scooter') {
        L = 1.8; H = 1.7; D = 0.7;
        parts = [{ size: [L, H, D], off: [0, 0, 0], invisible: true },
          { size: [1.4, 0.08, 0.08], off: [0, -0.3, 0], color: v.color || 0x2a6ac8, nobody: true },
          { geo: wh, off: [0.65, -0.55, 0], color: 0x111111, scale: [1, 0.9, 0.9] }, { geo: wh, off: [-0.65, -0.55, 0], color: 0x111111, scale: [1, 0.9, 0.9] },
          { size: [0.35, 0.6, 0.4], off: [-0.05, 0.25, 0], color: skin === 'bike' ? 0xe8631c : 0xc8231e, nobody: true },
          { sph: true, r: 0.2, off: [0.05, 0.72, 0], color: 0x2a2a2a, nobody: true }];
        if (skin === 'scooter') parts.push({ size: [0.55, 0.45, 0.55], off: [-0.6, 0.0, 0], color: 0xe8d8b0, tex: 'crate', nobody: true });
      } else if (skin === 'truck') {
        L = 7.5; H = 3.0; D = 2.4;
        var tc = v.color || 0xe86a20;
        parts = [{ size: [L - 2.2, 1.0, D], off: [-1.1, -0.6, 0], color: 0x3a3e42, tex: 'metal' },
          { size: [2.0, 2.4, D], off: [L / 2 - 1.0, -0.1, 0], color: tc, tex: 'metal' },
          { size: [0.06, 0.9, D - 0.4], off: [L / 2 + 0.02, 0.4, 0], color: 0x1a2028, nobody: true },
          { cyl: true, r: 1.0, len: 3.8, off: [-1.2, 0.55, 0], rot: [0, Math.PI / 2, 0], color: 0xe8e4dc, nobody: true }];
        [-2.6, -0.8, L / 2 - 1.0].forEach(function (wx) { parts.push({ geo: wh, off: [wx, -H / 2 + 0.2, D / 2 - 0.1], color: 0x111111, scale: [1.6, 1.6, 1.6] }); parts.push({ geo: wh, off: [wx, -H / 2 + 0.2, -D / 2 + 0.1], color: 0x111111, scale: [1.6, 1.6, 1.6] }); });
      } else if (skin === 'forklift') {
        L = 3.0; H = 2.2; D = 1.4;
        parts = [{ size: [L, 1.2, D], off: [0, -0.5, 0], color: 0xe0a820, tex: 'metal' },
          { size: [1.4, 1.0, D], off: [-0.5, 0.6, 0], color: 0x222222, nobody: true },
          { size: [0.12, 2.2, 0.9], off: [1.55, 0, 0], color: 0x3a3a3a, nobody: true },
          { size: [1.2, 0.1, 0.9], off: [2.2, -0.9, 0], color: 0x3a3a3a },
          { size: [1.1, 1.1, 1.1], off: [2.2, -0.3, 0], color: 0xffffff, tex: 'crate' }];
      } else { // car
        L = 4.2; H = 1.5; D = 1.8;
        var cc = v.color || [0x8a2a2a, 0x2a3a5a, 0xb8b8b0, 0x2a2a2a][vi % 4];
        parts = [{ size: [L, 0.9, D], off: [0, -0.2, 0], color: cc, tex: 'metal' },
          { size: [2.2, 0.65, 1.6], off: [-0.3, 0.55, 0], color: 0x1a2028 },
          { size: [0.06, 0.2, 1.3], off: [L / 2 + 0.02, -0.1, 0], color: 0xfff2c0, emissive: 0.8, nobody: true }];
        [-1.35, 1.35].forEach(function (wx) { parts.push({ geo: wh, off: [wx, -0.55, D / 2 - 0.1], color: 0x111111, scale: [1.6, 1.6, 1.6] }); parts.push({ geo: wh, off: [wx, -0.55, -D / 2 + 0.1], color: 0x111111, scale: [1.6, 1.6, 1.6] }); });
      }
      var lane = (o.vehicles.length > 1 ? (vi % 2 ? 1 : -1) * Math.min(2.2, (len - 3) / 4) : 0);
      var y = top + H / 2 + 0.3, sp = v.speed || 12, span = o.span || (W + 2 * (o.D || 6) + 36), run = span / sp, P = Math.max(v.period || 0, run + 1.5), ph = v.ph || 0, dirS = v.dir || (vi % 2 ? -1 : 1);
      var m = k.kin(parts, [x - span / 2, y, zc + lane]);
      var posX = function (t) { var u = pmod(t + ph, P); return u < run ? -span / 2 + sp * u : span / 2; };
      m.fn = fPath(k.C, function (t) { return [x + dirS * posX(t), y, zc + lane, 0, dirS > 0 ? 0 : Math.PI, 0]; });
    });
    if (o.plank) {
      var pk = o.plank, px = x + pk.side * (W / 2 + (pk.D || 6) / 2);
      k.plankBridge(px, top + pk.y, z0 - 0.6, z0 + len + 0.6, { floor: top });
    }
    this.bounds(z0, z0 + len, W / 2 + (o.D || 6));
    if (o.lights !== false) [-1, 1].forEach(function (s) {
      k.deco([0.14, 3.2, 0.14], [x + s * (W / 2 - 0.4), top + 1.6, z0 - 0.3], 0x3a3e42, { tex: 'metal' });
      k.deco([0.3, 0.7, 0.3], [x + s * (W / 2 - 0.4), top + 3.0, z0 - 0.3], 0x222222);
      k.deco([0.18, 0.18, 0.05], [x + s * (W / 2 - 0.4), top + 3.15, z0 - 0.47], 0xd83a1a, { kind: 'lit' });
    });
    this.z += len;
  };
  // simple walkers (pedestrians / joggers / dock workers) pacing a line, kinematic (they shove)
  Kit.prototype.walker = function (x0, z0, x1, z1, top, period, ph, o) {
    o = o || {};
    var T = this.T, k = this;
    var shirt = o.shirt || [0x3a5a8a, 0xc8402a, 0x2a2a2a, 0xe8e4dc, 0x6a8a3a][(this.rng() * 5) | 0];
    var parts = [{ size: [0.55, 1.7, 0.4], off: [0, 0, 0], invisible: true },
      { size: [0.5, 0.65, 0.3], off: [0, 0.25, 0], color: shirt, nobody: true },
      { sph: true, r: 0.15, off: [0, 0.72, 0], color: o.skin || 0xc89a78, nobody: true },
      { size: [0.16, 0.75, 0.16], off: [-0.12, -0.45, 0], color: o.pants || 0x2a2e3a, nobody: true },
      { size: [0.16, 0.75, 0.16], off: [0.12, -0.45, 0], color: o.pants || 0x2a2e3a, nobody: true }];
    if (o.hat) parts.push({ size: [0.34, 0.12, 0.36], off: [0, 0.88, 0], color: o.hat, nobody: true });
    var y = top + 0.88, m = this.kin(parts, [x0, y, z0]);
    var legL = m.mesh.children[2], legR = m.mesh.children[3];
    var pos = function (t) { var u = pmod(t + ph, period) / period, s = u < 0.5 ? u * 2 : 2 - u * 2; s = s * s * (3 - 2 * s); return s; };
    m.fn = fPath(this.C, function (t) {
      var s = pos(t), dirF = pmod(t + ph, period) / period < 0.5 ? 1 : -1;
      return [x0 + (x1 - x0) * s, y, z0 + (z1 - z0) * s, 0, Math.atan2((x1 - x0) * dirF, (z1 - z0) * dirF), 0];
    });
    this.updaters.push(function (t) { var a = Math.sin(t * 9 + ph) * 0.5; legL.rotation.x = a; legR.rotation.x = -a; legL.position.y = -0.45; legR.position.y = -0.45; });
    return m;
  };
  // invisible containment behind a visible hedge / railing / facade
  Course.prototype.bounds = function (z0, z1, half, o) {
    o = o || {};
    var k = this.k, h = o.h || 16, y0 = o.y0 != null ? o.y0 : this.top - 2, x = this.x;
    [-1, 1].forEach(function (s) {
      if (o.only && o.only !== s) return;
      k.solid([0.6, h, z1 - z0], [x + s * (half + 0.3), y0 + h / 2, (z0 + z1) / 2], 0, { invisible: true });
    });
  };
  Kit.prototype.hedge = function (x, z0, z1, top, h, w) {
    h = h || 1.6; w = w || 1.0;
    this.solid([w, h, z1 - z0], [x, top + h / 2, (z0 + z1) / 2], 0x8aa070, { tex: 'grass' });
  };
  // iron park railing (1.2 m, climbable) with spear posts
  Kit.prototype.railing = function (x, z0, z1, top, col) {
    col = col || 0x2a3a30;
    this.solid([0.12, 1.25, z1 - z0], [x, top + 0.62, (z0 + z1) / 2], 0, { invisible: true });
    for (var z = z0 + 0.15; z < z1; z += 0.3) this.deco([0.04, 1.25, 0.04], [x, top + 0.62, z], col);
    this.deco([0.08, 0.08, z1 - z0], [x, top + 1.15, (z0 + z1) / 2], col);
    this.deco([0.08, 0.08, z1 - z0], [x, top + 0.2, (z0 + z1) / 2], col);
  };
  // fire escape: zig-zag metal stairs (two lanes) against a facade at xf (street side s), then a
  // ladder up to the roof. Starts at z0, footprint 2.2 m x 7.6 m.
  Kit.prototype.fireEscape = function (xf, s, z0, top, h) {
    var rise = 2.5, run = 5, n = Math.max(1, Math.floor((h - 0.5) / rise)), xi = xf - s * 0.6, xo = xf - s * 1.6, zA = z0 + 1.2, zB = zA + run, col = 0x3a3e42, lz = zA;
    for (var i = 0; i < n; i++) {
      var y0 = top + i * rise, y1 = y0 + rise, even = i % 2 === 0, lane = even ? xi : xo;
      if (even) this.ramp(lane, zA, y0, zB, y1, 0.95, col, { th: 0.2, tex: 'metal' });
      else this.ramp(lane, zA, y1, zB, y0, 0.95, col, { th: 0.2, tex: 'metal' });
      lz = even ? zB + 0.6 : zA - 0.6;
      this.solid([2.2, 0.2, 1.2], [xf - s * 1.1, y1 - 0.1, lz], col, { tex: 'metal' });
      this.deco([0.05, 1.0, run + 2.4], [xf - s * 2.17, y1 + 0.5, (zA + zB) / 2], 0x2a2e32);
      this.deco([0.05, 0.05, run + 2.4], [xf - s * 2.17, y1 + 1.0, (zA + zB) / 2], 0x2a2e32);
    }
    var yl = top + n * rise;
    if (top + h - yl > 0.3) this.ladder(xf - s * 0.45, lz, yl, top + h, s * Math.PI / 2, 0.7);
  };
  // generic paved / grassy open area (no houses), cursor-based
  Course.prototype.area = function (len, o) {
    o = o || {};
    var W = o.W || this.W || 22, z0 = this.z;
    this.slab(this.x, z0, z0 + len, W, this.top, { tex: o.tex, tint: o.tint, edge: o.edge, base: o.base });
    if (o.props) o.props(this, z0, z0 + len);
    this.z += len;
    return z0;
  };
  // ---------- metro: stairs down under the street, a lit corridor, stairs back up ----------
  // builds the street surface around the openings; returns { x, w } of the underground lane
  Course.prototype.metro = function (o) {
    var k = this.k, W = o.W || this.W || 22, len = o.len || 40, z0 = this.z, top = this.top, x = this.x;
    var mx = x + (o.dx || -6), mw = 5, depth = 3.4, inA = 7, inB = len - 8, bot = top - depth;
    var xl = x - W / 2, xr = x + W / 2, ml = mx - mw / 2, mr = mx + mw / 2;
    var st = { tex: o.tex || 'asphalt', tint: o.tint || 0x9a9a9a };
    var slab = function (x0, x1, za, zb, base) {
      k.solid([x1 - x0, 0.6, zb - za], [(x0 + x1) / 2, top - 0.3, (za + zb) / 2], st.tint, { tex: st.tex });
    };
    slab(xl, ml, z0, z0 + len); slab(mr, xr, z0, z0 + len);
    slab(ml, mr, z0 + inA, z0 + inB);         // ceiling of the corridor = street
    k.deco([mw, 0.3, inB - inA], [mx, top - 0.75, z0 + (inA + inB) / 2], 0xd8d4c8, { tex: 'concrete' });
    // underground floor, walls, lights
    k.solid([mw + 1.2, 0.6, len], [mx, bot - 0.3, z0 + len / 2], 0xc8c2b4, { tex: 'concrete' });
    [-1, 1].forEach(function (s) {
      k.solid([0.6, depth + 0.6, len], [mx + s * (mw / 2 + 0.3), bot + (depth + 0.6) / 2 - 0.6, z0 + len / 2], 0xe8e4da, { tex: 'brick' });
    });
    for (var lz2 = z0 + inA + 2; lz2 < z0 + inB; lz2 += 5) k.deco([0.8, 0.08, 0.3], [mx, top - 0.95, lz2], 0xfff4d8, { kind: 'lit' });
    k.ramp(mx, z0, top, z0 + inA, bot, mw, 0xb8b2a8, { tex: 'concrete', th: 0.4 });
    var n = 8, rise = depth / n, d = (len - inB) / n;
    for (var i = 0; i < n; i++) { var ty = bot + rise * (i + 1); k.solid([mw, ty - bot + 0.6, d], [mx, (ty + bot - 0.6) / 2, z0 + inB + d * (i + 0.5)], 0xb8b2a8, { tex: 'concrete' }); }
    // entrance railings + M signs
    [[z0, z0 + inA], [z0 + inB, z0 + len]].forEach(function (r) {
      [-1, 1].forEach(function (s) { k.railing(mx + s * (mw / 2 + 0.1), r[0], r[1], top, 0x2a5a3a); });
    });
    k.sign(mx, top + 2.8, z0 + 0.4, 'MÉTRO  ·  CORRESPONDANCES', { w: 3.6, floor: top, bg: '#1f5a3a', fg: '#f2d060' });
    k.sign(mx, top + 2.8, z0 + len - 0.4, 'SORTIE', { w: 2.4, floor: top, bg: '#1f5a3a', fg: '#f2d060' });
    // turnstiles: posts with 1.1 m gaps
    for (var tx = mx - 2.25; tx <= mx + 2.26; tx += 1.5) k.solid([0.35, 1.0, 1.2], [tx, bot + 0.5, z0 + inA + 4], 0x8a9096, { tex: 'metal' });
    if (o.walkers) for (var w = 0; w < o.walkers; w++) k.walker(mx + (w % 2 ? 1.4 : -1.4), z0 + inA + 7, mx + (w % 2 ? 1.4 : -1.4), z0 + inB - 2, bot, 9 + w, w * 3.1);
    this.z = z0 + len;
    return { x: mx, w: mw, bot: bot };
  };
  // boost catwalk: after a boostLift, a high catwalk along z (H) with power-ups, drop off the end
  Course.prototype.catwalk = function (x, z0, z1, H, o) {
    o = o || {};
    var k = this.k, top = this.top;
    k.solid([1.6, 0.2, z1 - z0], [x, top + H - 0.1, (z0 + z1) / 2], 0x6a7076, { tex: 'metal' });
    for (var z = z0 + 1; z < z1; z += 5) k.deco([0.2, H - 0.2, 0.2], [x, top + (H - 0.2) / 2, z], 0x4a4e52, { tex: 'metal' });
    k.deco([0.05, 1.0, z1 - z0], [x + 0.78, top + H + 0.5, (z0 + z1) / 2], 0xd8b020);
    if (o.pu !== false) for (var p = 0; p < 2; p++) k.powerup(x, top + H, z0 + (z1 - z0) * (0.3 + p * 0.4));
  };
  // ---------- containers (docks / site): 2.6 m boxes, climbable ----------
  Kit.prototype.container = function (x, y, z, yaw, col, len) {
    len = len || 6.1;
    col = col || [0x8a3a2a, 0x2a5a7a, 0x3a6a3a, 0xc8a030, 0x6a6a72, 0xa85a2a][(this.rng() * 6) | 0];
    this.solid([2.44, 2.6, len], [x, y + 1.3, z], col, { tex: 'corrugated', rot: [0, yaw || 0, 0] });
  };
  // ---------- scaffolding along a building under construction ----------
  // decks every 2.2 m up to n levels, outside face at x (side s = building side), ladders zig-zag
  Kit.prototype.scaffold = function (xb, s, z0, z1, top, n, o) {
    o = o || {};
    var dw = 1.6, xd = xb - s * dw / 2, lift = 2.2;
    for (var i = 1; i <= n; i++) {
      var y = top + i * lift, odd = i % 2 === 1, za = odd ? z0 + 1.8 : z0, zb = odd ? z1 : z1 - 1.8;
      if (i === n && o.full) { za = z0; zb = z1; }
      this.solid([dw, 0.12, zb - za], [xd, y - 0.06, (za + zb) / 2], 0xc8a878, { tex: 'planks' });
      this.deco([0.05, 1.0, zb - za], [xb - s * dw, y + 0.5, (za + zb) / 2], 0xd86a20);
      // ladder through the hatch at the open end of this deck, from the deck below
      if (odd) this.ladder(xd, z0 + 1.15, y - lift, y, 0, 0.6);
      else this.ladder(xd, z1 - 1.15, y - lift, y, Math.PI, 0.6);
    }
    for (var z = z0; z <= z1 + 0.01; z += 2.5) for (var e = 0; e < 2; e++) this.deco([0.08, n * lift + 1, 0.08], [xb - s * e * dw, top + (n * lift + 1) / 2, Math.min(z, z1)], 0x9aa0a6, { tex: 'metal' });
    this.deco([0.05, n * lift, z1 - z0], [xb - s * dw, top + n * lift / 2, (z0 + z1) / 2], 0xffffff, { tex: 'truss', kind: 'far' });
  };
  // ---------- canal across the course (water below killY), quay walls ----------
  Course.prototype.canal = function (len, o) {
    o = o || {};
    var k = this.k, W = o.W || this.W || 26, z0 = this.z, top = this.top, x = this.x;
    var wy = o.waterY != null ? o.waterY : top - 3;
    [z0, z0 + len].forEach(function (zz, i) {
      k.deco([W + 60, top - wy + 1.5, 0.6], [x, (top + wy - 1.5) / 2, zz + (i ? 0.3 : -0.3)], 0x9a9284, { tex: 'brick', kind: 'far' });
      k.deco([W + 60, 0.25, 0.8], [x, top + 0.02, zz + (i ? 0.4 : -0.4)], 0xb8b2a4, { tex: 'concrete', kind: 'flat' });
    });
    this.z += len;
    return { z0: z0, z1: z0 + len, wy: wy };
  };
  // humpback footbridge along z (ramps up/down), parapets
  Course.prototype.humpBridge = function (x, z0, z1, top, w, rise, o) {
    o = o || {};
    var k = this.k, zm = (z0 + z1) / 2, col = o.tint || 0xc8b89a, tex = o.tex || 'brick';
    k.ramp(x, z0 - 0.5, top, zm - 1, top + rise, w, col, { tex: tex, th: 0.5 });
    k.solid([w, 0.5, 2], [x, top + rise - 0.25, zm], col, { tex: tex });
    k.ramp(x, zm + 1, top + rise, z1 + 0.5, top, w, col, { tex: tex, th: 0.5 });
    [-1, 1].forEach(function (s) { k.deco([0.3, 0.9, z1 - z0 - 2], [x + s * (w / 2 - 0.15), top + rise * 0.6 + 0.45, zm], col, { tex: tex }); });
    k.deco([w - 0.6, rise + 2.4, 1.4], [x, top + rise / 2 - 2.2, zm], col, { tex: tex, kind: 'far' });
  };
  // octagonal bandstand: platform 1.0 m (steps), roof at 4.2 m with a maintenance ladder
  Kit.prototype.bandstand = function (x, z, top, R) {
    var T = this.T, oct = this.geo('oct', function () { return new T.CylinderGeometry(1, 1, 1, 8); });
    this.solid([R * 1.5, 1.0, R * 1.5], [x, top + 0.5, z], 0, { invisible: true });
    this.addGeo('solid|concrete', oct, [x, top + 0.5, z], [0, Math.PI / 8, 0], [R, 1.0, R], 0xd8d0c0);
    this.solid([R * 1.5, 0.3, R * 1.5], [x, top + 4.35, z], 0, { invisible: true });
    var cone = this.geo('octRoof', function () { return new T.ConeGeometry(1, 1, 8); });
    this.addGeo('solid|', cone, [x, top + 4.8, z], [0, Math.PI / 8, 0], [R * 1.15, 0.6, R * 1.15], 0x3a6a5a);
    this.addGeo('solid|', oct, [x, top + 4.3, z], [0, Math.PI / 8, 0], [R * 1.1, 0.3, R * 1.1], 0xe8e0d0);
    for (var i = 0; i < 8; i++) { var a = i / 8 * TAU; this.deco([0.16, 3.2, 0.16], [x + Math.cos(a) * R * 0.9, top + 2.6, z + Math.sin(a) * R * 0.9], 0x2a4a3a); }
    // steps on the -z side, ladder on the +x side
    this.solid([2.4, 0.5, 1.0], [x, top + 0.25, z - R * 0.75 - 0.5], 0xd8d0c0, { tex: 'concrete' });
    this.ladder(x + R * 0.75 + 0.45, z, top, top + 4.5, -Math.PI / 2, 0.6);
  };

  // street works: trenches across the road (jump them, or use the plank / the steel-plated
  // sidewalks), a mini excavator whose boom swings across the lane at waist height, workers
  Course.prototype.roadworks = function (o) {
    var k = this.k, W = o.W || this.W || 22, len = o.len || 44, z0 = this.z, top = this.top, x = this.x, self = this;
    var cuts = o.cuts || [0.28, 0.74], tw = o.tw || 2.2, z = z0, rw = W - 6;
    cuts.forEach(function (f) {
      var tz = z0 + len * f;
      self.slab(x, z, tz, rw, top, { tex: 'asphalt', tint: 0x8a8a8a, edge: false });
      k.solid([rw, 0.6, tw], [x, top - 1.9, tz + tw / 2], 0x7a6a58, { tex: 'gravel' });
      k.solid([1.0, 0.12, tw + 0.8], [x + rw / 2 - 1.2, top + 0.06, tz + tw / 2], 0xa08a6a, { tex: 'planks' });
      for (var cx = x - rw / 2 + 0.8; cx < x + rw / 2; cx += 2.4) { k.cone(cx, top, tz - 0.4); k.cone(cx + 1.2, top, tz + tw + 0.4); }
      k.deco([rw, 0.5, 0.5], [x, top - 1.35, tz + tw / 2], 0x2a4a8a, { tex: 'metal' });
      z = tz + tw;
    });
    this.slab(x, z, z0 + len, rw, top, { tex: 'asphalt', tint: 0x8a8a8a, edge: false });
    [-1, 1].forEach(function (s) {
      k.solid([3, 0.75, len], [x + s * (W / 2 - 1.5), top - 0.225, z0 + len / 2], 0xb8b2a8, { tex: 'concrete' });
      k.lampPost(x + s * (W / 2 - 0.6), top + 0.15, z0 + len / 2, s, false);
    });
    // excavator on the right lane, boom swinging over the road
    var ex = x + rw / 2 - 2.2, ez = z0 + len * 0.52, R = o.boom || 8.5;
    k.solid([2.4, 2.4, 3.0], [ex, top + 1.5, ez], 0xe0a820, { tex: 'metal' });
    k.deco([3.0, 0.7, 3.6], [ex, top + 0.35, ez], 0x2a2a2a, { tex: 'metal' });
    k.deco([1.2, 1.0, 1.4], [ex + 0.5, top + 3.1, ez - 0.5], 0x1a2028);
    var piv = [ex - 1.2, top + 1.05, ez];
    var m = k.kin([{ size: [R, 0.5, 0.5], off: [-R / 2, 0, 0], color: 0xe0a820, tex: 'metal' },
      { size: [1.0, 0.9, 1.0], off: [-R, -0.15, 0], color: 0x3a3a3a, tex: 'metal' },
      { size: [0.8, 0.8, 0.8], off: [0, 0, 0], color: 0x2a2a2a, nobody: true }], piv);
    m.fn = fSwing(k.C, piv, [0, 1, 0], o.amp || 0.8, o.period || 5.2, 0);
    k.sign(ex, top + 4.4, ez - 1.6, 'ATTENTION — ENGIN EN MANOEUVRE', { w: 3.2, post: false, bg: '#e0a820', fg: '#1a1a1a' });
    for (var w = 0; w < 2; w++) k.walker(x - rw / 2 + 1.5 + w * 3, z0 + 4 + w * 20, x - rw / 2 + 1.5 + w * 3, z0 + 14 + w * 20, top, 7 + w, w * 2, { shirt: 0xe8d020, hat: 0xf2f2f2 });
    if (o.houses) { this.houses(-1, z0, z0 + len, W, o.houses[0]); this.houses(1, z0, z0 + len, W, o.houses[1]); }
    this.z = z0 + len;
  };

  // ==================================================================
  // LEVEL 1 — Le Parc (city park in the morning: alleys, bandstand, canal, treetop course, pond)
  // ==================================================================
  function buildPark(ctx) {
    var k = new Kit(ctx, { length: 420, bpm: 126 });
    var st = { floor: { tex: 'grass', tint: 0xffffff }, base: { tex: 'concrete', tint: 0x7a7060, bottom: -4 }, fence: 'wood', truss: 0x2a4a3a, killY: -2.4 };
    k.env({ seed: 11, fogNear: 70, fogFar: 260,
      pano: { skyTop: 0x5f8fc8, skyMid: 0x9cbcdc, horizon: 0xd4dee4, fog: 0xc9d6dc, zenith: 0x3f6fb0, ground: 0x6a7a50,
        sun: { color: 0xfff0d0, y: 330, r: 22, glow: 520 }, clouds: 26, cloudDark: 0xb8c4d0,
        layers: [
          { type: 'city', color: 0x8a96a4, haze: 0.62, base: -2, h: 150, windows: 0xdde4ea, lit: 0.15, footA: 0.5 },
          { type: 'hills', color: 0x6a8060, haze: 0.5, base: 2, h: 70 },
          { type: 'trees', color: 0x4a6440, haze: 0.32, base: 6, h: 70 },
          { type: 'trees', color: 0x34482e, haze: 0.12, base: 18, h: 120, gap: 10, footA: 0.2 }] },
      hemiSky: 0xdfe8f2, hemiGround: 0x5a6a40, hemiI: 0.8, sun: 0xfff1dc, sunI: 0.95, sunDir: [-0.45, 0.75, -0.55] });
    k.water(-3.0, 0x9ab0a8);
    var W = 22, H2 = W / 2, top = 0, c = new Course(k, st);
    c.W = W;
    var sand = 0xd8ccb0;
    function path(z0, z1, w, x) { k.deco([w || 7, 0.04, z1 - z0], [x || 0, top + 0.02, (z0 + z1) / 2], sand, { kind: 'flat', tex: 'gravel' }); }
    function sides(z0, z1, o) {
      o = o || {};
      [-1, 1].forEach(function (s) {
        if (o.rail !== false) k.railing(s * (H2 - 0.1), z0, z1, top);
        k.deco([70, 0.4, z1 - z0], [s * (H2 + 35), top - 0.22, (z0 + z1) / 2], 0xffffff, { kind: 'flat', tex: 'grass' });
        for (var z = z0 + 2; z < z1 - 1; z += 8) k.tree(s * (H2 + 3 + k.rng() * 14), top, z + k.rng() * 4, 1.3 + k.rng() * 0.9, k.rng() < 0.3 ? 'pine' : 'round');
      });
      c.bounds(z0, z1, H2, { h: 12 });
    }
    // entrance: walled pen (park gatehouse yard), puzzle court
    c.startPen({ wallTex: 'brick', tex: 'gravel', tint: sand, puzzleTint: 0x3a6a4a });
    [-1, 1].forEach(function (s) { k.building(s * 17, -8, 16, 14, 0, 9, false, 0xf0e4d0); });
    k.sign(0, 4.0, -1.4, 'JARDIN DES TILLEULS — OUVERT', { w: 3.4, post: false, bg: '#2a4a3a', fg: '#f2e8c8' });
    function garland(z0, z1, every) { // fairy lights over the alley, flashing on the beat
      var bx = []; for (var z = z0 + 3; z < z1 - 2; z += 6) [-1, 1].forEach(function (s) { bx.push({ s: [0.3, 0.3, 0.3], p: [s * 4.6, top + 3.6, z + 5] }); });
      if (bx.length) k.beatLights('garland', bx, 0xffd23f, every || 1, 0);
    }
    var zs;
    var TURN = { W: W, tex: 'gravel', tint: sand, wallTex: 'brick', wallTint: 0xd8c8b0, wallH: 1.0 };
    // A — main alley: lime trees, benches, dogs, playground; sprinklers snap a quarter turn ON THE BEAT
    var z0 = c.area(40, { W: W });
    path(z0, c.z, 8); sides(z0, c.z); garland(z0, c.z, 1);
    for (var z = z0 + 4; z < c.z - 2; z += 10) [-1, 1].forEach(function (s) { k.treeSolid(s * 6.4, top, z, 1.4, 'round'); k.lampPost(s * 4.6, top, z + 5, s, false); if (z % 20 < 10) k.bench(s * 5.2, top, z + 2.5, 0); });
    (function () { // playground (left)
      var px = -8, pz = z0 + 14;
      k.deco([6, 0.05, 14], [px, top + 0.03, pz + 5], 0xc8604a, { kind: 'flat', tex: 'concrete' });
      k.solid([2.4, 0.2, 2.4], [px, top + 2.1, pz], 0xc8a040, { tex: 'planks' });
      k.solid([2.4, 0.2, 2.4], [px, top + 2.1, pz + 8], 0xc8a040, { tex: 'planks' });
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { k.deco([0.14, 3.2, 0.14], [px + q[0], top + 1.6, pz + q[1]], 0x3a6ac8); k.deco([0.14, 3.2, 0.14], [px + q[0], top + 1.6, pz + 8 + q[1]], 0x3a6ac8); });
      k.deco([2.8, 0.15, 2.8], [px, top + 3.3, pz], 0xd83a2a); k.deco([2.8, 0.15, 2.8], [px, top + 3.3, pz + 8], 0xd83a2a);
      k.solid([0.8, 0.1, 5.6], [px, top + 2.15, pz + 4], 0x8a6a48, { tex: 'planks' });
      k.ladder(px, pz - 1.75, top, top + 2.2, 0, 0.6);
      k.ramp(px, pz + 9.2, top + 2.2, pz + 14.5, top + 0.1, 1.0, 0xd8a020, { th: 0.15 });
      k.powerup(px, top + 2.2, pz + 4);
    })();
    k.walker(2.2, z0 + 4, 2.2, c.z - 4, top, 12, 0, { shirt: 0x2a6ac8 });
    k.sprinkler(0, z0 + 9, top, 3.4, 1, 0, true); k.sprinkler(0, z0 + 27, top, 3.4, -1, 0.5, true); k.sprinkler(5.5, z0 + 35, top, 3.0, 1, 0, true);
    k.geyser(-6.5, z0 + 20, top, 2.4, 8, 0, { beat: true });
    k.enemy('dog', 4, top, z0 + 20, { leash: 8, color: 0xc89a5a });
    k.enemy('pigeon', 3, top, z0 + 12);
    k.powerup(3, top, z0 + 16);
    c.mark(W, -3);
    c.turn(1, TURN);
    // B — bandstand square: bandstand (roof reachable by ladder), café kiosk, the park keeper
    z0 = c.area(30, { W: W, tex: 'concrete', tint: 0xe0d8c8 });
    sides(z0, c.z);
    k.bandstand(-6.5, z0 + 14, top, 4.2);
    k.powerup(-6.5, top + 4.5, z0 + 14); k.powerup(-6.5, top + 1.0, z0 + 12);
    k.solid([3.4, 2.8, 3.4], [8.5, top + 1.4, z0 + 9], 0x3a6a5a, { tex: 'planks' });
    k.deco([4.4, 0.2, 4.4], [8.5, top + 2.9, z0 + 9], 0xe8e0d0);
    k.sign(8.5, top + 2.3, z0 + 7.25, 'BUVETTE — CRÊPES', { w: 2.6, post: false, bg: '#c8231e' });
    for (var t = 0; t < 6; t++) { var tx = 5.5 + (t % 3) * 2.6, tz = z0 + 16 + ((t / 3) | 0) * 5; k.solid([0.8, 0.75, 0.8], [tx, top + 0.375, tz], 0xe8e4dc, { tex: 'metal' }); k.deco([2.2, 0.08, 2.2], [tx, top + 2.3, tz], [0xf2f2ea, 0x2a6a3a][t % 2]); k.deco([0.06, 2.3, 0.06], [tx, top + 1.15, tz], 0x3a3a3a); }
    k.enemy('guard', 0, top, z0 + 18, { leash: 10, aggro: 7 });
    for (var p = 0; p < 3; p++) k.enemy('pigeon', -2 + p * 2, top, z0 + 24 + (p % 2) * 3);
    k.beatLights('bandstand', [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { var a = i / 8 * TAU; return { s: [0.35, 0.35, 0.35], p: [-6.5 + Math.sin(a) * 4.4, top + 4.4, z0 + 14 + Math.cos(a) * 4.4] }; }), 0xff3a6a, 1, 0);
    c.boost(6, { w: W, fence: 'none', tex: 'concrete', tint: 0xe0d8c8, speed: 7 }); sides(c.z - 6, c.z);
    c.turn(-1, TURN);
    // C — the canal: zip line (hooks shuttle over the water) or the lily slabs (the green ones only on the beat)
    zs = c.z;
    c.slab(0, zs, zs + 7, W, top, { tex: 'concrete', tint: 0xc8c0b0 }); c.z += 7; sides(zs, zs + 7);
    var cz0 = c.z; c.canal(14, { W: W, waterY: -3 });
    c.bounds(cz0, cz0 + 14, H2, { h: 12, y0: -4 });
    k.ride([[-6, top, cz0 - 1.2], [-6, top + 0.8, cz0 + 7], [-6, top, cz0 + 15.2]], { skin: 'hook', speed: 7, dwell: 1.2, face: false });
    [cz0 - 1.4, cz0 + 15.4].forEach(function (zz) { k.deco([0.4, 5.2, 0.4], [-7.2, top + 2.6, zz], 0x6a4a2e, { tex: 'planks' }); k.deco([2.8, 0.3, 0.3], [-6, top + 5.1, zz], 0x6a4a2e, { tex: 'planks' }); });
    k.sign(-6, top + 3.4, cz0 - 2.6, 'TYROLIENNE', { w: 2.4, floor: top, bg: '#2a4a3a', fg: '#f2e8c8' });
    var lily = new Course(k, st); lily.x = 5; lily.z = cz0; lily.top = top;
    lily.beatBridge({ n: 5, tw: 3.2, td: 2.4, gap: 0.4, solidA: true, colA: 0x5ab84a, colB: 0x3af0ff, sign: 'NÉNUPHARS — SUR LE TEMPO' });
    k.deco([2.2, 0.7, 4.6], [10, -2.8, cz0 + 7], 0x8a6a48, { tex: 'planks' }); k.deco([2.4, 0.15, 4.8], [10, -2.42, cz0 + 7], 0xe8e4dc);
    k.addFork({ z0: cz0 - 6, z1: cz0 + 14, branches: [{ x: -6, w: 1.4, name: 'tyrolienne', bot: false, coop: false }, { x: 5, w: 3, name: 'nénuphars', bot: true, coop: false }] });
    c.slab(0, cz0 + 14, cz0 + 20, W, top, { tex: 'concrete', tint: 0xc8c0b0 }); c.z = cz0 + 20; sides(cz0 + 14, c.z);
    c.mark(W, 4);
    c.turn(1, Object.assign({ sweep: true }, TURN));
    // D — treetop course (the jet throws you up, the monkey bridge can be cut: betrayal) vs. the lawn
    zs = c.z; z0 = c.area(46, { W: W });
    path(z0, c.z, 6, 4); sides(z0, c.z);
    var ax = -8, ay = top + 4.4, plats = [z0 + 8, z0 + 18, z0 + 28, z0 + 38];
    k.geyser(ax, z0 + 3.2, top, 4.45, 8, 0, { beat: true });
    k.solid([1.2, 0.2, 1.9], [ax, ay - 0.1, z0 + 5.75], 0x9a7a52, { tex: 'planks' });
    k.sign(ax + 2.2, top + 2.3, z0 + 1.2, 'JET D\u2019EAU \u2191 ACCROBRANCHE', { w: 2.6, floor: top, bg: '#2a4a3a', fg: '#f2e8c8' });
    plats.forEach(function (pz, i) {
      k.treeSolid(ax + (i % 2 ? 0.6 : -0.6), top, pz, 1.6, 'round');
      k.solid([2.6, 0.25, 2.6], [ax, ay - 0.125, pz], 0x9a7a52, { tex: 'planks' });
      if (i < plats.length - 1) {
        var za = pz + 1.3, zb = plats[i + 1] - 1.3;
        if (i === 1) k.plankBridge(ax, ay, za, zb, { floor: top, w: 0.9 });
        else { k.solid([0.9, 0.12, zb - za], [ax, ay - 0.06, (za + zb) / 2], 0xa08a6a, { tex: 'planks' }); }
        [-1, 1].forEach(function (s) { k.deco([0.04, 0.04, zb - za], [ax + s * 0.55, ay + 1.0, (za + zb) / 2], 0xc8b890); });
      }
    });
    k.ramp(ax, plats[3] + 1.3, ay, plats[3] + 7.5, top + 0.1, 1.2, 0xd8a020, { th: 0.15 });
    k.powerup(ax, ay, plats[1]); k.powerup(ax, ay, plats[2]);
    var mz = z0 + 20, mb = [4, top + 0.7, mz];
    var mw = k.kin([{ size: [1.4, 1.0, 2.2], off: [0, 0, 0], color: 0xc8231e, tex: 'metal' }, { size: [0.7, 0.6, 0.6], off: [0, 0.75, -0.3], color: 0x2a2a2a, nobody: true }, { size: [1.6, 0.25, 0.9], off: [0, -0.4, 0.9], color: 0x3a3a3a, nobody: true }], mb);
    mw.fn = fPath(k.C, function (t) { var a = Math.sin(t * TAU / 10); return [4 + 7 * a, mb[1], mz, 0, Math.cos(t * TAU / 10) >= 0 ? Math.PI / 2 : -Math.PI / 2, 0]; });
    k.enemy('goose', 6, top, z0 + 30, { leash: 7 }); k.enemy('goose', 2, top, z0 + 34, { leash: 7 });
    for (var f = 0; f < 3; f++) k.solid([3, 0.4, 2], [8.5, top + 0.2, z0 + 8 + f * 13], 0x8a5a3a, { tex: 'planks' });
    k.sprinkler(3, z0 + 40, top, 4.2, -1, 0, true);
    k.addFork({ z0: zs, z1: c.z, branches: [{ x: ax, w: 3, name: 'accrobranche', bot: false, coop: false }, { x: 4, w: 12, name: 'pelouse', bot: true, coop: false }] });
    c.mark(W, 3);
    c.turn(-1, TURN);
    // E — the pond: stepping stones across, the lawn path around, or THE LITTLE TRAIN on the far bank (faster)
    z0 = c.z;
    var pl = 40;
    k.solid([5, 0.6, pl], [-8.5, top - 0.3, z0 + pl / 2], 0xffffff, { tex: 'grass' }); k.beatSweeper(-8.5, z0 + pl / 2, top, 2.2, 1, 0, 0x5ab84a);
    k.solid([5, 0.6, pl], [8.5, top - 0.3, z0 + pl / 2], 0xffffff, { tex: 'grass' });
    k.footprint.push(k.tBox({ x: 0, z: z0 + pl / 2, w: W, d: pl }));
    k.solid([13, 0.6, 3], [-0.5, top - 0.3, z0 + 1.5], 0xd8d0c0, { tex: 'concrete' });
    k.solid([13, 0.6, 3], [-0.5, top - 0.3, z0 + pl - 1.5], 0xd8d0c0, { tex: 'concrete' });
    k.deco([11, 0.05, pl - 6], [-0.5, top - 0.55, z0 + pl / 2], 0x7aa0a0, { kind: 'flat', tex: 'water' });
    for (var sz = z0 + 4.0, si = 0; sz < z0 + pl - 5; sz += 3.6, si++) k.solid([2.6, 0.8, 2.6], [-0.5 + (si % 2 ? 0.35 : -0.35), top - 0.4, sz + 1.3], 0x9a968c, { tex: 'concrete' });
    k.ride([[8.5, top + 0.4, z0 + 3.5], [8.5, top + 0.4, z0 + pl - 3.5]], { skin: 'train', speed: 10, dwell: 1.5, color: 0xc8231e, rails: true });
    [z0 + 1, z0 + pl - 1].forEach(function (zz) { k.solid([4, 0.4, 2.2], [8.5, top + 0.2, zz], 0xd8d0c0, { tex: 'concrete' }); });
    k.sign(8.5, top + 2.8, z0 + 0.2, 'LE PETIT TRAIN', { w: 2.6, floor: top, bg: '#c8231e' });
    k.enemy('goose', 8, top, z0 + 18, { leash: 6 });
    for (var wt = 0; wt < 2; wt++) k.tree(-10 + wt * 0.5, top, z0 + 12 + wt * 14, 1.5, 'round', 'solid');
    k.addFork({ z0: z0 - 4, z1: z0 + pl, branches: [{ x: -0.5, w: 3, name: 'pas japonais', bot: false, coop: false }, { x: -8.5, w: 4, name: 'rive', bot: true, coop: false }, { x: 8.5, w: 3, name: 'petit train', bot: false, coop: false }] });
    c.z = z0 + pl; sides(z0, c.z);
    c.mark(W, -3);
    c.turn(1, Object.assign({ sweep: true }, TURN));
    // F — rose garden: hedges (2.2 m, walk on top), pergola, gardener, guard dog
    z0 = c.area(40, { W: W, tex: 'gravel', tint: sand });
    sides(z0, c.z); garland(z0, c.z, 2);
    for (var r = 0; r < 3; r++) {
      var hz = z0 + 7 + r * 11, gapX = r % 2 ? 7 : -7;
      [[-H2 + 0.2, -1.5], [1.5, H2 - 0.2]].forEach(function (seg) {
        var a0 = seg[0], a1 = seg[1];
        if (gapX > a0 && gapX < a1) { k.hedge((a0 + gapX - 1.4) / 2, hz, hz + 1, top, 2.2, gapX - 1.4 - a0); k.hedge((gapX + 1.4 + a1) / 2, hz, hz + 1, top, 2.2, a1 - gapX - 1.4); }
        else k.hedge((a0 + a1) / 2, hz, hz + 1, top, 2.2, a1 - a0);
      });
      k.deco([3, 0.25, 1.1], [0, top + 2.9, hz + 0.5], 0x6a8a4a); [-1.5, 1.5].forEach(function (ox) { k.deco([0.12, 2.9, 0.12], [ox, top + 1.45, hz + 0.5], 0x4a6a3a); });
    }
    k.solid([3, 0.15, 30], [-9.2, top + 2.6, z0 + 20], 0x8a6a48, { tex: 'planks' });
    for (var pz2 = z0 + 6; pz2 < z0 + 35; pz2 += 4) [-10.4, -8].forEach(function (ox) { k.deco([0.18, 2.6, 0.18], [ox, top + 1.3, pz2], 0x7a5a3a); });
    k.powerup(-9.2, top + 2.6, z0 + 22);
    k.walker(-4, z0 + 3, 4, z0 + 3, top, 8, 0, { shirt: 0x3a6a3a, hat: 0xc8a040 });
    k.enemy('dog', 6, top, z0 + 24, { leash: 9, color: 0x1a1a1a });
    c.mark(W, 2);
    c.turn(-1, TURN);
    // G — FINALE: the Grandes Eaux basin. Three jets fire ON THE BEAT straight onto the esplanade (fast,
    // risky), or take the long ramps on both sides. The big wheel turns above it all.
    zs = c.z;
    var EH = 4.6, bz = zs + 30;
    k.solid([W, 0.6, 30], [0, top - 0.3, zs + 15], 0xffffff, { tex: 'concrete', tint: 0xd8d0c0 });
    k.footprint.push(k.tBox({ x: 0, z: zs + 15, w: W, d: 30 }));
    k.deco([16, 0.05, 22], [0, top + 0.025, zs + 16], 0x6a9ab8, { kind: 'flat', tex: 'water' });
    k.deco([16.6, 0.35, 0.3], [0, top + 0.17, zs + 4.85], 0xc8c0b0, { tex: 'concrete' });
    k.solid([16, EH, 1.0], [0, top + EH / 2, bz - 0.5], 0xd8d0c0, { tex: 'concrete' });
    k.beatLights('cascade', [0, 1, 2, 3, 4].map(function (cas) { return { s: [2.2, EH - 0.4, 0.06], p: [-6 + cas * 3, top + EH / 2, bz - 1.04] }; }), 0x9fd8f0, 1, 0);
    [-1, 1].forEach(function (s) {
      k.ramp(s * 9.6, zs + 4, top, bz, top + EH, 2.4, 0xc8c0b0, { tex: 'concrete', th: 0.5 });
      k.solid([0.4, EH + 1.2, bz - zs - 16], [s * 7.8, top + (EH + 1.2) / 2 - 0.6, zs + 16 + (bz - zs - 16) / 2], 0xc8c0b0, { tex: 'concrete' });
    });
    [-4, 0, 4].forEach(function (gx, i) { k.geyser(gx, bz - 2.32, top, EH + 0.05, 8, i * 2, { beat: true }); });
    k.geyser(-4, zs + 12, top, 2.2, 8, 1, { beat: true }); k.geyser(4, zs + 16, top, 2.2, 8, 5, { beat: true }); k.sprinkler(0, zs + 20, top, 3.4, 1, 0, true);
    k.sign(0, top + EH + 1.4, bz - 1.1, 'LES GRANDES EAUX \u2014 MONTEZ SUR LES JETS', { w: 4.2, post: false, bg: '#2a4a3a', fg: '#f2e8c8' });
    k.addFork({ z0: zs - 12, z1: bz + 1, branches: [{ x: 0, w: 12, name: 'jets', bot: false, coop: false }, { x: 9.6, w: 2.4, name: 'rampe', bot: true, coop: false }, { x: -9.6, w: 2.4, name: 'rampe', bot: true, coop: false }] });
    c.z = bz; c.top = top + EH; sides(zs, bz, { rail: true });
    c.mark(W, 5);
    // H — the esplanade of the big wheel: ice-cream cart, pigeons; finish under the wheel
    var et = c.top;
    z0 = c.area(20, { W: W, tex: 'concrete', tint: 0xe0d8c8 });
    [-1, 1].forEach(function (s) { k.railing(s * (H2 - 0.1), z0, c.z + 14, et); });
    c.bounds(z0, c.z + 14, H2, { h: 12 });
    k.solid([1.2, 1.1, 2.0], [7, et + 0.55, z0 + 8], 0xf2e8d8, { tex: 'metal' }); k.deco([1.8, 0.08, 1.8], [7, et + 2.3, z0 + 8], 0xe86a9a);
    for (var p2 = 0; p2 < 3; p2++) k.enemy('pigeon', -2 + p2 * 3, et, z0 + 12);
    k.boostPad(0, z0 + 15, et, 5, 4, 7);
    c.finish({ w: W, len: 14, fence: 'none', tex: 'concrete', tint: 0xe0d8c8 });
    k.ferrisWheel(-H2 - 22, -4, c.z - 16, 22, Math.PI / 2 - 0.25);
    k.birds(-4, 4, et + 1.2, c.z - 9, 6, 0x8a8e9a);
    return k.instance(c.spawn, c.finishBox, st.killY, { startGate: c.startGate, puzzleArea: c.puzzleArea });
  }

  // ==================================================================
  // LEVEL 2 — Le Chantier (construction site: site huts, concrete frame, scaffolding, pit, crane)
  // ==================================================================
  function buildSite(ctx) {
    var k = new Kit(ctx, { bpm: 128, length: 505 });
    var st = { floor: { tex: 'gravel', tint: 0xc8b8a0 }, base: { tex: 'concrete', tint: 0x8a867c, bottom: -6 }, fence: 'jersey', truss: 0xd8a820, killY: -5 };
    k.env({ seed: 22, fogNear: 60, fogFar: 250,
      pano: { skyTop: 0x7a9cbc, skyMid: 0xb0c0cc, horizon: 0xe2dccc, fog: 0xd8d2c4, zenith: 0x5a80a8, ground: 0x8a7d6a,
        sun: { color: 0xfff0d0, y: 260, r: 18, glow: 600 }, clouds: 14,
        layers: [
          { type: 'city', color: 0x98a0a8, haze: 0.6, base: -4, h: 190, windows: 0xd8dde0, lit: 0.12, tall: 2 },
          { type: 'cranes', color: 0x707478, haze: 0.45, base: -4, h: 270, n: 5, foot: false },
          { type: 'city', color: 0x7a7e82, haze: 0.35, base: 4, h: 120, windows: 0xc0c8d0, lit: 0.1 },
          { type: 'industry', color: 0x5e6062, haze: 0.18, base: 14, h: 70, smoke: 0xd0d0d0, footA: 0.3 }] },
      hemiSky: 0xe8e4dc, hemiGround: 0x6a5a48, hemiI: 0.75, sun: 0xfff0d8, sunI: 0.95, sunDir: [0.5, 0.85, -0.35] });
    k.groundPlane(-6, 'gravel', 0x9a8a74);
    var W = 21, H2 = W / 2, top = 0, c = new Course(k, st);
    c.W = W;
    function sides(z0, z1, o) {
      o = o || {};
      [-1, 1].forEach(function (s) {
        if (o.only && o.only !== s) return;
        k.heras(s * (H2 - 0.1), z0, s * (H2 - 0.1), z1, top);
        k.deco([60, 0.4, z1 - z0], [s * (H2 + 30), top - 0.25, (z0 + z1) / 2], 0x8a8a8a, { kind: 'flat', tex: 'asphalt' });
      });
      c.bounds(z0, z1, H2, { h: 14, y0: top - 7 });
    }
    function pallet(x, z, n) { for (var i = 0; i < (n || 1); i++) k.solid([1.2, 1.0, 1.2], [x, top + 0.5 + i * 1.0, z], 0xffffff, { tex: 'crate' }); }
    function hut(x, y, z, col) { k.container(x, y, z, 0, col || 0xe8e4dc, 6.1); k.deco([0.04, 0.9, 1.4], [x + 1.24, y + 1.5, z - 1], 0x1a2028); k.deco([0.04, 2.0, 0.9], [x + 1.24, y + 1.05, z + 1.6], 0x5a6a7a); }
    c.startPen({ wallTex: 'planks', wallTint: 0xb08a5a, tex: 'concrete', tint: 0xc8c4ba, puzzleTint: 0xd8a020 });
    [-1, 1].forEach(function (s) { k.building(s * 18, -8, 18, 14, 0, 6, false, 0xd8d0c0); });
    k.sign(0, 4.0, -1.4, 'CHANTIER INTERDIT AU PUBLIC — PORT DU CASQUE OBLIGATOIRE', { w: 4.2, post: false, bg: '#e0a820', fg: '#1a1a1a' });
    // A — site yard: huts stacked two high (stairs + ladder), pallets, toilets, guard and dog
    var TURN = { W: W, tex: 'gravel', tint: 0xc8b8a0, wallTex: 'planks', wallTint: 0xb08a5a, wallH: 2.2 };
    function warn(z0, z1) { // orange site beacons flashing on the beat
      var bx = []; for (var z = z0 + 2; z < z1; z += 8) [-1, 1].forEach(function (s) { bx.push({ s: [0.35, 0.35, 0.35], p: [s * (H2 - 0.1), top + 2.3, z] }); });
      if (bx.length) k.beatLights('beacon', bx, 0xff8a20, 1, 0);
    }
    var z0 = c.area(44, { W: W });
    sides(z0, c.z);
    hut(-8.5, top, z0 + 8); hut(-8.5, top, z0 + 14.2); hut(-8.5, top + 2.6, z0 + 11.1, 0xd8dce0);
    k.ramp(-6.4, z0 + 18.2, top + 2.6, z0 + 24.2, top, 1.1, 0x5a5e62, { tex: 'metal', th: 0.2 });
    k.solid([1.8, 0.2, 1.6], [-6.7, top + 2.5, z0 + 17.4], 0x5a5e62, { tex: 'metal' });
    k.ladder(-8.5, z0 + 7.4, top + 2.6, top + 5.2, 0, 0.6);
    k.powerup(-8.5, top + 5.2, z0 + 11);
    for (var t = 0; t < 3; t++) { k.solid([1.2, 2.3, 1.2], [-9.4, top + 1.15, z0 + 32 + t * 1.4], [0x2a5aa8, 0x2a5aa8, 0x3a8a4a][t], { tex: 'metal' }); }
    pallet(6, z0 + 12, 2); pallet(7.3, z0 + 12, 1); pallet(6, z0 + 13.3, 1); pallet(7.5, z0 + 30, 2); pallet(-4, z0 + 38, 1);
    for (var r = 0; r < 4; r++) k.deco([0.08, 0.08, 6], [8 + r * 0.15, top + 0.1 + (r % 2) * 0.1, z0 + 36], 0x7a3a2a);
    k.walker(3, z0 + 6, 3, z0 + 40, top, 14, 0, { shirt: 0xe8d020, hat: 0xf2f2f2 });
    warn(z0, c.z);
    k.enemy('guard', -4, top, z0 + 30, { leash: 10 }); k.enemy('dog', 4, top, z0 + 22, { leash: 9 });
    k.sign(-6, 2.6, z0 + 2, 'BASE VIE', { w: 2.0, bg: '#2a4a6a' });
    c.mark(W, 3);
    c.turn(1, TURN);
    // B — signature: la valse des grues — loads swing across the lifting area, in time with the music
    var zq = c.z; c.craneLoads({ len: 27, n: 3, lane: 14, xs: [-2, 2, -1], L: 9, amp: 0.5, period: 8, beat: true, tex: 'gravel', tint: 0xc8b8a0 }); sides(zq, c.z);
    // B1 — the pile driver: rams slam down ON THE BEAT
    zq = c.z; c.beatStomps({ n: 4, spacing: 5, w: W, xs: [-5, 4, -3, 5], bw: 5, every: 2, stagger: 0.5, fence: 'none', tex: 'gravel', tint: 0xc8b8a0, color: 0xe0a820, skin: 'metal' }); sides(zq, c.z);
    k.sign(-H2 + 2, top + 2.6, zq + 0.3, 'BATTAGE DE PIEUX — SUR LE TEMPO', { w: 3.0, floor: top, bg: '#e0a820', fg: '#1a1a1a' });
    c.mark(W, -3);
    c.turn(-1, TURN);
    // B2 — access road being dug up: trenches, swinging boom, workers
    var zr = c.z; c.roadworks({ W: W, len: 34, cuts: [0.25, 0.7] }); c.bounds(zr, c.z, H2, { h: 14, y0: top - 7 });
    [-1, 1].forEach(function (s) { k.heras(s * (H2 - 0.1), zr, s * (H2 - 0.1), c.z, top); });
    warn(zr, c.z);
    // C — the building under construction: ground floor / scaffold + upper floors / the pit
    var zs = c.z; c.slab(0, zs, zs + 4, W, top); c.z += 4; sides(zs, zs + 4);
    var bz0 = c.z, bz1 = bz0 + 72;
    k.towerCrane(-30, top, bz0 + 36, 48, 44, 0);
    var bx0 = -H2, bx1 = 1, bxc = (bx0 + bx1) / 2, bw = bx1 - bx0;
    c.slab(bxc, bz0, bz1, bw, top, { tex: 'concrete', tint: 0xc8c4ba, edge: false });
    [4.4, 8.8].forEach(function (fy, i) {
      k.solid([bw, 0.35, bz1 - bz0 - (i ? 0 : 3)], [bxc, top + fy - 0.175, (bz0 + bz1) / 2 + (i ? 0 : 1.5)], 0xb8b4aa, { tex: 'concrete' });
      k.deco([0.15, 1.0, bz1 - bz0], [bx0 + 0.3, top + fy + 0.5, (bz0 + bz1) / 2], 0xe8631c);
    });
    for (var cz = bz0 + 1; cz < bz1; cz += 7) [bx0 + 1.5, bxc, bx1 - 0.6].forEach(function (cx) { k.solid([0.5, 8.6, 0.5], [cx, top + 4.4, cz], 0xb8b4aa, { tex: 'concrete' }); });
    for (var rb = 0; rb < 8; rb++) k.deco([0.05, 1.4, 0.05], [bx0 + 2 + rb * 1.6, top + 8.8 + 0.7, bz1 - 2], 0x7a3a2a);
    // interior stairs (ground -> 4.4 -> 8.8) along the left wall
    k.ramp(bx0 + 1.0, bz0 + 3, top, bz0 + 11, top + 4.4, 1.2, 0xa8a49a, { tex: 'concrete', th: 0.3 });
    k.solid([1.4, 0.35, 3], [bx0 + 1.0, top + 4.4 - 0.175, bz0 + 1.5], 0xb8b4aa, { tex: 'concrete' });
    k.ramp(bx0 + 1.0, bz1 - 12, top + 4.4, bz1 - 4, top + 8.8, 1.2, 0xa8a49a, { tex: 'concrete', th: 0.3 });
    // ground floor clutter
    pallet(-6, bz0 + 14, 1); pallet(-4.5, bz0 + 22, 2); pallet(-8, bz0 + 30, 1); pallet(-5, bz0 + 44, 1); pallet(-7.5, bz0 + 56, 2);
    k.solid([1.6, 1.4, 1.6], [-3.2, top + 0.7, bz0 + 36], 0xe0a820, { tex: 'metal' });
    k.walker(-6, bz0 + 4, -6, bz1 - 4, top, 16, 4, { shirt: 0xe8d020, hat: 0xf2f2f2 });
    k.enemy('dog', -6, top, bz0 + 40, { leash: 9, color: 0x2a2018 });
    k.powerup(-9, top + 4.4, bz0 + 30); k.powerup(-3, top + 8.8, bz0 + 50);
    // scaffold on the outer face (x = 1) up to the roof
    k.scaffold(bx1, -1, bz0 + 2, bz0 + 22, top, 4);
    // the pit (x 2..13): ramps down/up, puddles, a plank straight across, excavator
    var px0 = bx1 + 0.4, px1 = H2, pxc = (px0 + px1) / 2, pw = px1 - px0, pd = 3;
    c.slab(pxc, bz0, bz0 + 3, pw, top);
    k.ramp(pxc + 1.5, bz0 + 3, top, bz0 + 13, top - pd, pw - 3, 0xb8a890, { tex: 'gravel', th: 0.5 });
    k.solid([pw, 0.6, bz1 - bz0 - 26], [pxc, top - pd - 0.3, (bz0 + bz1) / 2], 0x9a8a74, { tex: 'gravel' });
    k.ramp(pxc + 1.5, bz1 - 13, top - pd, bz1 - 3, top, pw - 3, 0xb8a890, { tex: 'gravel', th: 0.5 });
    c.slab(pxc, bz1 - 3, bz1, pw, top);
    k.solid([1.5, 3.0, 20], [px0 + 0.75, top - 1.5, bz0 + 8], 0xb8a890, { tex: 'gravel' });
    k.solid([1.5, 3.0, 20], [px0 + 0.75, top - 1.5, bz1 - 8], 0xb8a890, { tex: 'gravel' });
    k.deco([pw - 2, 0.05, 8], [pxc, top - pd + 0.03, bz0 + 30], 0x6a7a7a, { kind: 'flat', tex: 'water' });
    k.solid([0.8, 0.15, bz1 - bz0 - 6], [px1 - 1.0, top - 0.075, (bz0 + bz1) / 2], 0xa08a6a, { tex: 'planks' });
    var ex = pxc, ez = bz0 + 40, piv = [ex, top - pd + 1.05, ez];
    k.solid([2.4, 2.4, 3.0], [ex + 2.6, top - pd + 1.5, ez], 0xe0a820, { tex: 'metal' });
    var boom = k.kin([{ size: [6.5, 0.5, 0.5], off: [-3.25, 0, 0], color: 0xe0a820, tex: 'metal' }, { size: [1.0, 0.9, 1.0], off: [-6.5, -0.15, 0], color: 0x3a3a3a, tex: 'metal' }], [ex + 1.4, piv[1], ez]);
    boom.fn = fSwing(k.C, [ex + 1.4, piv[1], ez], [0, 1, 0], 1.2, 6, 1);
    k.walker(pxc, bz0 + 22, pxc, bz0 + 52, top - pd, 12, 1, { shirt: 0xe86a20, hat: 0xf2f2f2 });
    // rubble chute from the roof down to a skip
    k.ramp(-2.2, bz1, top + 8.8, bz1 + 17, top + 0.6, 1.4, 0xe8631c, { th: 0.15 });
    k.solid([2.6, 1.2, 3.2], [-2.2, top + 0.6, bz1 + 18.4], 0x2e5a3e, { tex: 'metal' });
    for (var ch = 0; ch < 5; ch++) k.deco([1.7, 1.2, 0.2], [-2.2, top + 8.8 - (ch + 0.5) * 1.65 + 0.4, bz1 + (ch + 0.5) * 3.4], 0xe8631c);
    sides(bz0, bz1, { only: 1 }); c.bounds(bz0, bz1, H2, { h: 14, y0: top + 8.8 + 1.4 });
    k.addFork({ z0: zs, z1: bz1 + 1, branches: [{ x: -6, w: 8, name: 'rez-de-chaussée', bot: true, coop: false }, { x: pxc, w: pw, name: 'fouille', bot: true, coop: false }, { x: bx1 + 0.8, w: 1.6, name: 'échafaudage', bot: false, coop: false }] });
    c.z = bz1;
    c.area(4, { W: W }); sides(bz1, c.z);
    c.mark(W, -4);
    c.turn(1, TURN);
    // D — site offices: a corridor of three locks (A, B, C), a hoist the thrown player runs, the crane load
    var zd = c.z;
    c.area(46, { W: W, props: function (s, a0, a1) {
      pallet(4, a0 + 30, 1); pallet(-2, a0 + 42, 1);
      k.walker(2, a0 + 4, 2, a1 - 4, top, 14, 3.3, { shirt: 0xe8d020, hat: 0xf2f2f2 });
      k.enemy('guard', 2, top, a0 + 36, { leash: 9 });
    } });
    sides(zd, c.z);
    [zd + 4, zd + 10.2, zd + 16.4, zd + 22.6].forEach(function (hz, i) { hut(-10.5, top, hz + 3, i % 2 ? 0xd8dce0 : 0xe8e4dc); });
    var zz = c.z; c.z = zd + 6;
    var bl = c.hoist({ xOff: 8, liftSide: -1, tex: 'crate', period: 9 });
    c.catwalk(8, bl.z1, zd + 40, 3.6);
    c.z = zz;
    k.deco([1.6, 34, 1.6], [16, top + 17, zd + 30], 0xd8a820, { tex: 'truss', kind: 'far' });
    k.deco([44, 1.4, 1.4], [6, top + 34, zd + 30], 0xd8a820, { tex: 'truss', kind: 'far' });
    k.deco([2.8, 2.6, 2.4], [14.6, top + 32.4, zd + 30], 0xd8a820, { tex: 'metal', kind: 'far' });
    var load = k.kin([{ size: [2.4, 1.2, 1.4], off: [-13, 0, 0], color: 0xffffff, tex: 'crate' }, { size: [0.06, 30, 0.06], off: [-13, 15.6, 0], color: 0x222222, nobody: true }, { size: [0.3, 0.3, 0.3], off: [0, 0, 0], color: 0x222222, nobody: true }], [16, top + 1.6, zd + 30]);
    load.fn = fSpin(k.C, [16, top + 1.6, zd + 30], [0, 1, 0], 0.42, 0.5);
    c.mark(W, 3);
    // D2 — container storage: two stacks (5.2 m) joined by a plank someone can knock down; forklift
    z0 = c.area(40, { W: W, tex: 'concrete', tint: 0xb8b4aa });
    sides(z0, c.z);
    [[z0 + 7, 0x2a5a7a], [z0 + 31, 0x8a3a2a]].forEach(function (q) { k.container(-9, top, q[0], 0, q[1]); k.container(-9, top + 2.6, q[0], 0, q[1]); k.container(-5.6, top, q[0], 0); });
    k.ladder(-9, z0 + 3.5, top, top + 5.2, 0, 0.7);
    k.plankBridge(-9, top + 5.2, z0 + 10.05, z0 + 27.95, { floor: top, w: 1.2 });
    k.powerup(-9, top + 5.2, z0 + 33);
    var fb = [5, top + 1.2, z0 + 20];
    var fl = k.kin([{ size: [1.4, 1.4, 3.0], off: [0, 0, 0], color: 0xe0a820, tex: 'metal' }, { size: [1.1, 1.1, 1.1], off: [0, 0.2, 2.0], color: 0xffffff, tex: 'crate' }, { size: [1.2, 1.0, 1.0], off: [0, 1.2, -0.5], color: 0x222222, nobody: true }], fb);
    fl.fn = fPath(k.C, function (t) { var u = Math.sin(t * TAU / 8); return [fb[0], fb[1], z0 + 20 + 12 * u, 0, Math.cos(t * TAU / 8) >= 0 ? 0 : Math.PI, 0]; });
    k.enemy('pigeon', 2, top, z0 + 12); k.enemy('pigeon', -2, top, z0 + 26);
    c.mark(W, 4);
    c.turn(-1, TURN);
    // E — the plywood hoarding of the second plot (3.6 m): the CATAPULT throws you over, or run round by the gap
    var ze = c.z; c.area(10, { W: W, tex: 'gravel', tint: 0xc8b8a0 }); sides(ze, c.z);
    k.solid([W, 3.6, 0.4], [0, top + 1.8, c.z + 0.2], 0xb08a5a, { tex: 'planks' });
    k.deco([W, 0.3, 0.5], [0, top + 3.75, c.z + 0.2], 0xe0a820, { tex: 'stripes' });
    k.beatLights('hoard', [-8, -4, 0, 4, 8].map(function (x) { return { s: [0.4, 0.4, 0.2], p: [x, top + 3.4, c.z - 0.05] }; }), 0xff8a20, 1, 0);
    k.launcher(-5, ze + 6, top, 7, 13, { label: 'CATAPULTE \u2191' });
    k.launcher(0, ze + 6, top, 7, 13, {});
    k.launcher(5, ze + 6, top, 7, 13, {});
    // G — second plot: trench with pipes / crane ride over the deep foundations / pallet stacks
    zs = c.z; c.slab(0, zs, zs + 12, W, top); c.z += 12; sides(zs, zs + 12);
    var gz0 = c.z, glen = 40;
    k.solid([W, 0.6, glen], [0, top - 8.3, gz0 + glen / 2], 0x7a6a58, { tex: 'gravel' });
    k.deco([W, 8, 0.5], [0, top - 4, gz0], 0x9a968c, { tex: 'concrete' });
    for (var rbz = gz0 + 3; rbz < gz0 + glen; rbz += 4) for (var rbx = -10; rbx <= 10; rbx += 4) k.deco([0.06, 2.0, 0.06], [rbx, top - 7, rbz], 0x7a3a2a);
    var g1 = new Course(k, st); g1.x = -8; g1.z = gz0; g1.top = top;
    g1.gaps({ n: 7, len: 3.0, gap: 2.3, w: 2.2, xs: [0, 0.5, -0.4, 0.3, 0, -0.3, 0.2], tex: 'metal', tint: 0x8a8e92, base: { mode: 'pillars', tex: 'concrete', tint: 0x9a968c, bottom: -8 } });
    var g2 = new Course(k, st); g2.x = 2; g2.z = gz0 - 0.2; g2.top = top;
    g2.ferry({ len: glen + 0.4, pw: 4.2, pd: 3.6, skin: 'hung', period: 11, tint: 0x2a5a7a });
    // the mine cart (wagonnet) dives into the foundation pit and climbs back out
    k.ride([[9, top, gz0 + 1.6], [9, top - 4.5, gz0 + 14], [9, top - 4.5, gz0 + 26], [9, top, gz0 + glen - 1.6]], { skin: 'mine', speed: 9, dwell: 1.4 });
    k.ride([[6.2, top, gz0 + 1.6], [6.2, top - 4.5, gz0 + 14], [6.2, top - 4.5, gz0 + 26], [6.2, top, gz0 + glen - 1.6]], { skin: 'mine', speed: 9, dwell: 1.4, ph: 3.5 });
    k.sign(8, top + 2.6, gz0 - 1.0, 'WAGONNETS — EN VOITURE !', { w: 3.0, floor: top, bg: '#6a4a2e' });
    c.bounds(gz0, gz0 + glen, H2, { h: 16, y0: top - 8 });
    k.addFork({ z0: zs, z1: gz0 + glen + 1, branches: [{ x: -8, w: 3.2, name: 'poutrelles', bot: true, coop: false }, { x: 2, w: 4.2, name: 'grue', bot: false, coop: false }, { x: 9, w: 2.6, name: 'wagonnet', bot: false, coop: false }] });
    c.z = gz0 + glen;
    c.area(6, { W: W }); sides(gz0 + glen, c.z);
    c.mark(W, -3);
    c.turn(1, TURN);
    // H0 — last delivery: four loads swing faster over the gate of the materials yard
    zq = c.z; c.craneLoads({ len: 30, n: 4, lane: 16, xs: [0, -3, 3, 0], L: 10, amp: 0.6, period: 6, beat: true, ph: 1, sign: 'DERNIÈRE LIVRAISON — ÇA BALANCE !' }); sides(zq, c.z);
    // H — materials yard: sand heaps (climb over or go round), bulldozer, rebar, a last guard dog
    z0 = c.area(48, { W: W, props: function (s, a0, a1) {
      [[-7, a0 + 12, 2.2], [6, a0 + 26, 2.6], [-5, a0 + 40, 1.8]].forEach(function (h) {
        k.ramp(h[0], h[1] - 5, top, h[1], top + h[2], 7, 0xd8c08a, { tex: 'gravel', th: 0.6 });
        k.ramp(h[0], h[1], top + h[2], h[1] + 5, top, 7, 0xd8c08a, { tex: 'gravel', th: 0.6 });
      });
      var dz = a0 + 33, db = [0, top + 1.2, dz];
      var doz = k.kin([{ size: [2.6, 1.6, 3.2], off: [0, 0, 0], color: 0xe0a820, tex: 'metal' }, { size: [3.6, 1.2, 0.3], off: [0, -0.3, 1.9], color: 0x5a5e62, tex: 'metal' }, { size: [1.6, 1.0, 1.4], off: [0, 1.3, -0.4], color: 0x1a2028, nobody: true }], db);
      doz.fn = fPath(k.C, function (t) { var u = Math.sin(t * TAU / 11); return [-1 + 5 * u, db[1], dz, 0, Math.cos(t * TAU / 11) >= 0 ? Math.PI / 2 : -Math.PI / 2, 0]; });
      k.enemy('dog', 3, top, a0 + 44, { leash: 9, color: 0xb08a5a });
      pallet(10, a0 + 8, 3); pallet(10, a0 + 9.2, 2); pallet(10, a0 + 10.4, 1);
      k.powerup(8, top + 3, a0 + 8);
    } });
    sides(z0, c.z + 14);
    c.finish({ w: W, len: 14, fence: 'none', tex: 'concrete', tint: 0xc8c4ba });
    // landmark: the big red-and-yellow tower cranes
    k.towerCrane(26, top, c.z - 30, 40, 36, 2);
    k.city(12, { y0: -6, hmin: 10, hvar: 30, tint: 0xd8d0c4, margin: 18 });
    return k.instance(c.spawn, c.finishBox, st.killY, { startGate: c.startGate, puzzleArea: c.puzzleArea });
  }

  // ==================================================================
  // LEVEL 3 — Les Docks (wide harbour quay at sunset, seagulls everywhere)
  // ==================================================================
  function buildDocks(ctx) {
    var k = new Kit(ctx, { bpm: 124, length: 450 });
    var st = { floor: { tex: 'concrete', tint: 0xb4aea4 }, base: { tex: 'concrete', tint: 0x6a6660, bottom: -5 }, fence: 'metal', truss: 0x3a6a9a,
      edge: { tex: 'stripes', tint: 0xe8c020, w: 0.35 }, killY: -3.0 };
    k.env({ seed: 33, fogNear: 70, fogFar: 270,
      pano: { skyTop: 0x34507e, skyMid: 0x8a7a96, horizon: 0xf0a46a, fog: 0xc98a6a, zenith: 0x203a66, ground: 0x30404a,
        sun: { color: 0xffb070, y: 640, r: 34, glow: 900, disk: 0xfff0c8 }, clouds: 18, cloudLight: 0xffc890, cloudDark: 0x8a6a7a, waterGlint: true,
        layers: [
          { type: 'hills', color: 0x6a5a6e, haze: 0.55, base: -2, h: 80 },
          { type: 'city', color: 0x5a4a5c, haze: 0.4, base: 0, h: 140, windows: 0xffc070, lit: 0.08 },
          { type: 'harbour', color: 0x3a2e3c, haze: 0.2, base: 4, h: 210, footA: 0.35 }] },
      hemiSky: 0xffc9a0, hemiGround: 0x40384a, hemiI: 0.62, sun: 0xffb070, sunI: 1.05, sunDir: [0.3, 0.38, 1] });
    // signature: la marée — the whole harbour breathes (20 s), pontoons ride it
    k.tideWater(k.water(-2.4, 0x7a8a9a), -2.4, 0.8);
    var W = 24, H2 = W / 2, top = 0, c = new Course(k, st);
    c.W = W;
    // quay edge on the left (open water: throw people in), warehouses on the right
    function quay(z0, z1, o) {
      o = o || {};
      for (var z = z0 + 2; z < z1 - 1; z += 9) k.solid([0.5, 0.6, 0.5], [-H2 + 0.6, top + 0.3, z], 0x2a2a2e, { tex: 'metal' });
      k.deco([0.4, 2.4, z1 - z0], [-H2 - 0.2, top - 1.2, (z0 + z1) / 2], 0x5a5048, { tex: 'planks' });
      if (o.right !== false) {
        var hs = o.hs || [7, 9, 7], n = hs.length, L = (z1 - z0) / n;
        for (var i = 0; i < n; i++) k.house(H2 + 6, z0 + i * L, z0 + (i + 1) * L, 12, hs[i], top, { tex: 'corrugated', tint: [0x8a9aa6, 0xa86a4a, 0x6a7a6a, 0xb8b0a0][i % 4], side: 1, edge: false });
        c.bounds(z0, z1, H2 + 12, { only: 1, h: 30 });
      }
      if (o.left !== false) c.bounds(z0, z1, H2 + 8, { only: -1, h: 30, y0: -2 });
    }
    function stack(x, z, n, yaw) { for (var i = 0; i < n; i++) k.container(x, top + i * 2.6, z, yaw || 0); }
    c.startPen({ wallTex: 'corrugated', wallTint: 0x8a9aa6, tex: 'concrete', tint: 0xb4aea4, puzzleTint: 0x2a5a7a });
    [-1, 1].forEach(function (s) { k.building(s * 17, -8, 16, 14, 0, 8, false, 0xb8c0c8); });
    k.sign(0, 4.0, -1.4, 'PORT DE COMMERCE — QUAI 7', { w: 3.4, post: false, bg: '#2a4a6a' });
    // A — the quay: bollards, moored trawler (jump down on its deck), container stacks, gulls
    var TURN = { W: W, tex: 'concrete', tint: 0xb4aea4, wallTex: 'corrugated', wallTint: 0x8a9aa6, wallH: 1.2 };
    function harbourLights(z0, z1) { // red/green harbour lights blinking on the beat along the quay edge
      var bx = []; for (var z = z0 + 3; z < z1 - 1; z += 9) bx.push({ s: [0.3, 0.3, 0.3], p: [-H2 + 0.6, top + 0.8, z + 1] });
      if (bx.length) k.beatLights('harbour', bx, 0x3aff6a, 2, 0);
    }
    var z0 = c.area(44, { W: W });
    quay(z0, c.z, { hs: [7, 9.5, 7] }); harbourLights(z0, c.z);
    k.solid([6, 2.0, 18], [-H2 - 4.2, top - 1.6, z0 + 24], 0x2a4a6a, { tex: 'metal' });
    k.solid([3, 2.4, 4], [-H2 - 4.2, top + 0.6, z0 + 28], 0xe8e4dc, { tex: 'planks' });
    k.deco([0.15, 5, 0.15], [-H2 - 4.2, top + 3.5, z0 + 20], 0xe8e4dc);
    k.powerup(-H2 - 4.2, top - 0.6, z0 + 18);
    stack(9, z0 + 10, 2); stack(9, z0 + 16.2, 3); stack(9, z0 + 36, 2);
    k.ladder(9, z0 + 6.5, top, top + 5.2, 0, 0.7);
    k.powerup(9, top + 7.8, z0 + 16.2);
    for (var cr = 0; cr < 5; cr++) k.solid([1.0, 0.8, 1.0], [-6 + (cr % 3) * 1.1, top + 0.4 + (cr > 2 ? 0.8 : 0), z0 + 38 + (cr % 2) * 1.1], 0xffffff, { tex: 'crate' });
    k.walker(-9, z0 + 4, -9, z0 + 40, top, 14, 0, { shirt: 0xe86a20, hat: 0x2a5aa8 });
    k.enemy('gull', -8, top, z0 + 20); k.enemy('gull', 3, top, z0 + 34);
    c.mark(W, -4);
    c.turn(1, TURN);
    // A2 — the customs fence (3.6 m): the HARBOUR CANNON shoots you over it, or walk round by the customs gate
    var zq = c.z; c.area(12, { W: W }); quay(zq, c.z, { hs: [7] });
    k.solid([W, 3.6, 0.4], [0, top + 1.8, c.z + 0.2], 0x8a9aa6, { tex: 'corrugated' });
    k.deco([W, 0.4, 0.6], [0, top + 3.8, c.z + 0.2], 0xc8231e, { tex: 'stripes' });
    k.launcher(-6, zq + 7, top, 7, 13, { skin: 'cannon', label: 'CANON À MOUSSES' });
    k.launcher(0, zq + 7, top, 7, 13, { skin: 'cannon' });
    k.launcher(6, zq + 7, top, 7, 13, { skin: 'cannon' });
    k.beatLights('douane', [-10, -5, 0, 5, 10].map(function (x) { return { s: [0.5, 0.3, 0.2], p: [x, top + 3.4, c.z - 0.05] }; }), 0xff3a2a, 1, 0);
    c.area(6, { W: W }); quay(c.z - 6, c.z, { hs: [7] });
    // B — the tidal basin: pontoons flush with the quay at high tide, 2 m down at low tide (ladders)
    zq = c.z; c.tideBasin({ len: 14, lanes: [-9, 0, 9], pw: 6, nz: 3, yMid: top - 1.4, amp: 0.8 }); quay(zq, c.z, { left: false });
    c.mark(W, 0);
    c.turn(-1, TURN);
    // C — fish market hall: stalls, fish crates, swooping gulls; the hall roof (5 m) by ladder
    z0 = c.area(46, { W: W });
    quay(z0, c.z, { hs: [7, 7] });
    for (var z = z0 + 6; z < c.z - 6; z += 4.4) { k.stall(-5, top, z, 3.6, 0x2a4a8a); k.stall(5, top, z, 3.6, 0xe8e4dc); }
    k.solid([20, 0.3, 50], [0, top + 5.15, z0 + 30], 0x8a9aa6, { tex: 'corrugated' });
    for (var hz = z0 + 6; hz <= z0 + 54; hz += 12) [-10, 10].forEach(function (hx) { k.solid([0.4, 5.0, 0.4], [hx, top + 2.5, hz], 0x4a5a6a, { tex: 'metal' }); });
    k.beatLights('criee', [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return { s: [0.3, 0.15, 3], p: [(i % 2 ? 4 : -4), top + 4.9, z0 + 8 + i * 5] }; }), 0x3af0ff, 1, 0);
    k.ladder(-10, z0 + 4.6, top, top + 5.3, 0, 0.7);
    k.deco([20.4, 1.2, 0.3], [0, top + 4.4, z0 + 5], 0xe8e4dc);
    k.sign(0, top + 4.4, z0 + 4.8, 'CRIÉE MUNICIPALE', { w: 3.4, post: false, bg: '#2a4a6a' });
    k.powerup(-6, top + 5.3, z0 + 30); k.powerup(6, top + 5.3, z0 + 42);
    k.ladder(-9.4, z0 + 55.45, top, top + 5.3, Math.PI, 0.7);
    k.solid([20, 0.3, 4], [0, top + 5.15, z0 + 48], 0x8a9aa6, { tex: 'corrugated' });
    for (var w2 = 0; w2 < 3; w2++) k.walker(w2 % 2 ? 1.3 : -1.3, z0 + 8 + w2 * 4, w2 % 2 ? 1.3 : -1.3, z0 + 40 - w2 * 3, top, 10 + w2 * 2, w2 * 2.4, { shirt: [0xe8e4dc, 0x3a5a8a, 0xe8d020][w2] });
    k.enemy('gull', 0, top, z0 + 18, { aggro: 11 }); k.enemy('gull', -2, top, z0 + 32);  k.enemy('gull', -6, top + 5.3, z0 + 26);
    k.enemy('guard', 0, top, z0 + 38, { leash: 12 });
    c.mark(W, 3);
    c.turn(1, TURN);
    // D — the swing bridge over the basin: shut for 9 s, swings open, back. Lock-gate walkway on the right.
    var b0 = c.z; c.slab(0, b0, b0 + 4, W, top); c.z += 4; quay(b0, b0 + 4, { right: false });
    var bz = c.z, BL = 14, bw = 7, piv = [-0.5, top - 0.3, bz - 1];
    k.deco([W + 60, 3.0, 0.6], [0, top - 1.5, bz - 0.3], 0x6a6660, { tex: 'concrete', kind: 'far' });
    k.deco([W + 60, 3.0, 0.6], [0, top - 1.5, bz + BL + 0.3], 0x6a6660, { tex: 'concrete', kind: 'far' });
    var sw = k.kin([{ size: [bw, 0.6, BL + 2], off: [0, 0, (BL + 2) / 2], color: 0x5a6a7a, tex: 'metal' },
      { size: [0.2, 1.1, BL + 2], off: [-bw / 2 + 0.1, 0.85, (BL + 2) / 2], color: 0xd8b020, tex: 'metal', nobody: true },
      { size: [0.2, 1.1, BL + 2], off: [bw / 2 - 0.1, 0.85, (BL + 2) / 2], color: 0xd8b020, tex: 'metal', nobody: true },
      { size: [1.6, 1.0, 1.6], off: [0, -0.8, 0], color: 0x3a3e42, nobody: true }], piv);
    var SB = k.bt(1), SP = 36 * SB; // 36 beats: shut 20, swings open in 4, stays 6, back in 6
    var swingA = function (t) { var u = pmod(t, SP); if (u < 20 * SB) return 0; if (u < 24 * SB) { var e = (u - 20 * SB) / (4 * SB); return -1.45 * e * e * (3 - 2 * e); } if (u < 30 * SB) return -1.45; var e2 = (u - 30 * SB) / (6 * SB); return -1.45 * (1 - e2 * e2 * (3 - 2 * e2)); };
    sw.fn = fPath(k.C, function (t) { return [piv[0], piv[1], piv[2], 0, swingA(t), 0]; });
    var lamp = new k.T.MeshBasicMaterial({ color: 0x401010 }); k.matCache.swingLamp = lamp;
    [-1, 1].forEach(function (s) { var lm = new k.T.Mesh(k.unitBox, lamp); lm.scale.set(0.4, 0.4, 0.2); lm.position.set(s * 5, top + 2.6, bz - 1.4); k.root.add(lm); k.deco([0.14, 2.6, 0.14], [s * 5, top + 1.3, bz - 1.4], 0x3a3e42); });
    k.updaters.push(function (t) { var u = pmod(t, SP), bt = pmod(t / SB, 1); lamp.color.setHex(u > 16 * SB && u < 35 * SB && bt < 0.5 ? 0xff2a1a : 0x401010); });
    k.sign(-6.5, top + 2.4, bz - 1.6, 'PONT TOURNANT — ATTENDEZ LE FEU', { w: 3.2, floor: top, bg: '#c8231e' });
    k.solid([0.7, 0.2, BL + 1], [10.6, top - 0.1, bz + BL / 2], 0x6a5a48, { tex: 'planks' });
    
    c.bounds(bz, bz + BL, H2 + 8, { h: 30, y0: -2 });
    c.z = bz + BL;
    var b1 = c.z; c.slab(0, b1, b1 + 5, W, top); c.z += 5; quay(b1, c.z, { right: false });
    c.mark(W, -4);
    // E — container yard: stacks and alleys, the plank between two stacks, a thrown-up boost onto a stack
    z0 = c.area(60, { W: W });
    quay(z0, c.z, { hs: [9.5, 7, 9.5] }); harbourLights(z0, c.z);
    stack(-9, z0 + 6, 2); stack(-9, z0 + 12.2, 2); stack(-6.4, z0 + 6, 1);
    stack(-9, z0 + 30, 2); stack(-9, z0 + 36.2, 3); stack(-6.4, z0 + 36.2, 1);
    k.ladder(-9, z0 + 2.5, top, top + 5.2, 0, 0.7);
    k.solid([1.2, 0.15, 11.6], [-9, top + 5.125, z0 + 21.1], 0xa08a6a, { tex: 'planks' });
    k.powerup(-9, top + 7.8, z0 + 36.2);
    stack(9, z0 + 8, 3); stack(9, z0 + 50, 2);
    var zz = c.z; c.z = z0 + 18;
    k.solid([4, 3.6, 4], [6, top + 1.8, z0 + 20], 0x2a5a7a, { tex: 'corrugated' }); k.ladder(6, z0 + 17.45, top, top + 3.6, 0, 0.7);
    c.catwalk(6, z0 + 22, z0 + 46, 3.6);
    c.z = zz;
    var sc = k.kin([{ size: [0.6, 6, 0.6], off: [-3.2, 0, -2.5], color: 0xd8a020, tex: 'metal' }, { size: [0.6, 6, 0.6], off: [3.2, 0, -2.5], color: 0xd8a020, tex: 'metal' },
      { size: [0.6, 6, 0.6], off: [-3.2, 0, 2.5], color: 0xd8a020, tex: 'metal' }, { size: [0.6, 6, 0.6], off: [3.2, 0, 2.5], color: 0xd8a020, tex: 'metal' },
      { size: [7.2, 0.8, 6], off: [0, 3.2, 0], color: 0xd8a020, tex: 'metal', nobody: true }, { size: [2.44, 2.6, 6], off: [0, 1.4, 0], color: 0x8a3a2a, tex: 'corrugated' }], [0, top + 3, z0 + 56]);
    sc.fn = fPath(k.C, function (t) { var u = Math.sin(t * TAU / 12); return [2 * u * 4, top + 3, z0 + 56, 0, 0, 0]; });
    k.enemy('dog', 0, top, z0 + 40, { leash: 10 }); k.enemy('gull', 4, top, z0 + 24);
    c.mark(W, 2);
    c.turn(-1, TURN);
    // F — co-op bonus pontoon over the water
    c.bonusSpur({ id: 'docks-bonus', side: -1, w: W, gap: 8, sign: 'PONTON — BONUS' });
    quay(c.z - 12, c.z, { left: false, hs: [7] });
    // G — warehouse: three roller shutters that slam up and down ON THE BEAT (one is always open), racks, forklifts
    zq = c.z; c.area(4, { W: W, tex: 'concrete', tint: 0xb4aea4 }); quay(zq, c.z, { hs: [9.5] });
    var sx = [-9, 0, 9];
    [[-6, -3], [3, 6]].forEach(function (q) { k.solid([q[1] - q[0], 8, 0.5], [(q[0] + q[1]) / 2, top + 4, c.z - 0.25], 0x8a9aa6, { tex: 'corrugated' }); });
    k.deco([W, 4, 0.5], [0, top + 6, c.z - 0.25], 0x8a9aa6, { tex: 'corrugated' });
    sx.forEach(function (x, i) {
      var b = [x, top + 2, c.z - 0.25];
      var m = k.kin([{ size: [6, 4, 0.3], off: [0, 0, 0], color: 0xc8a020, tex: 'corrugated' }], b);
      m.fn = k.fBeat(b, [0, 1, 0], [[0, 0], [0.25, 3.9], [2, 3.9], [2.25, 0], [3, 0]], 3, i);
      k.beatLights('shutter' + i, [{ s: [0.5, 0.3, 0.2], p: [x, top + 4.3, c.z - 0.6] }], 0xff8a20, 3, (3 - i) % 3);
    });
    k.sign(0, top + 4.6, c.z - 0.6, "ENTREPÔT 12 — RIDEAUX AU TEMPO", { w: 3.4, post: false, bg: '#2a4a6a' });
    z0 = c.area(48, { W: W, tex: 'concrete', tint: 0xa8a49a });
    k.boostPad(0, z0 + 3, top, 5, 3, 8, { color: 0xffd23f }); k.powerup(-4, top, z0 + 4); k.powerup(4, top, z0 + 4);
    quay(z0, c.z, { hs: [9.5, 9.5] });
    k.deco([W, 0.3, 48], [0, top + 8.2, z0 + 24], 0x6a7a86, { tex: 'corrugated', kind: 'far' });
    k.deco([0.4, 8.2, 48], [-H2 + 0.2, top + 4.1, z0 + 24], 0x8a9aa6, { tex: 'corrugated', kind: 'far' });
    for (var rk = 0; rk < 2; rk++) {
      var rx = rk ? 9 : -9;
      k.solid([2.2, 0.15, 36], [rx, top + 2.4, z0 + 23.5], 0x3a5aa8, { tex: 'metal' }); k.solid([2.2, 0.15, 37], [rx, top + 4.8, z0 + 23], 0x3a5aa8, { tex: 'metal' });
      for (var rz = z0 + 4; rz <= z0 + 41; rz += 4.4) { k.deco([0.12, 5.0, 0.12], [rx - 1.05, top + 2.5, rz], 0xe86a20); k.deco([0.12, 5.0, 0.12], [rx + 1.05, top + 2.5, rz], 0xe86a20); }
      for (var bxz = z0 + 6; bxz < z0 + 40; bxz += 3) if (k.rng() < 0.6) k.deco([1.0, 0.9, 1.0], [rx, top + 0.45, bxz], 0xffffff, { tex: 'crate' });
      k.ladder(rx, z0 + 3.4, top, top + 4.8, 0, 0.7);
    }
    k.solid([1.2, 1.2, 1.2], [-9, top + 0.6, z0 + 44], 0xffffff, { tex: 'crate' });
    var fk = [0, top + 1.3, z0 + 20];
    var fork = k.kin([{ size: [1.4, 1.6, 3.0], off: [0, 0, 0], color: 0xe0a820, tex: 'metal' }, { size: [1.1, 1.1, 1.1], off: [0, 0, 2.1], color: 0xffffff, tex: 'crate' }, { size: [1.2, 1.0, 1.0], off: [0, 1.3, -0.5], color: 0x222222, nobody: true }], fk);
    fork.fn = fPath(k.C, function (t) { var u = Math.sin(t * TAU / 9); return [5.5 * u, fk[1], z0 + 20, 0, Math.cos(t * TAU / 9) >= 0 ? Math.PI / 2 : -Math.PI / 2, 0]; });
    var fk2 = [0, top + 1.3, z0 + 40];
    var fork2 = k.kin([{ size: [1.4, 1.6, 3.0], off: [0, 0, 0], color: 0xe0a820, tex: 'metal' }, { size: [1.1, 1.1, 1.1], off: [0, 0, 2.1], color: 0xffffff, tex: 'crate' }], fk2);
    fork2.fn = fPath(k.C, function (t) { var u = Math.sin(t * TAU / 7 + 2); return [-5.5 * u, fk2[1], z0 + 40, 0, Math.cos(t * TAU / 7 + 2) >= 0 ? -Math.PI / 2 : Math.PI / 2, 0]; });
    k.enemy('guard', 0, top, z0 + 30, { leash: 12 });
    k.powerup(9, top + 4.8, z0 + 30); k.powerup(-9, top + 2.4, z0 + 16);
    c.mark(W, -3);
    c.turn(1, TURN);
    // H — outer quay: gulls galore, ferry terminal; finish under the harbour light
    // H0 — the ferry slipway: a bigger tidal basin, four pontoons deep (crescendo)
    zq = c.z; c.tideBasin({ len: 19, lanes: [-9, -1, 7], pw: 5.4, nz: 4, yMid: top - 1.4, amp: 0.8, sign: 'CALE DES FERRIES — ATTENDS LA MARÉE HAUTE' }); quay(zq, c.z, { left: false });
    // the gantry crane carries a container over the slipway (ride on its roof)
    k.ride([[10.6, top, zq - 0.6 + 3.1], [10.6, top, zq + 19 + 0.6 - 3.1]], { skin: 'container', speed: 6, dwell: 1.6, color: 0x2a5a7a, rails: false });
    k.sign(10.6, top + 2.6, zq - 2.2, 'PORTIQUE — MONTEZ SUR LE CONTENEUR', { w: 3.2, floor: top, bg: '#d8a020', fg: '#1a1a1a' });
    c.mark(W, 2);
    z0 = c.area(40, { W: W });
    quay(z0, c.z + 14, { hs: [7, 7, 9.5] });
    k.solid([4, 3.2, 6], [10, top + 1.6, z0 + 14], 0xe8e4dc, { tex: 'planks' });
    k.ladder(7.55, z0 + 14, top, top + 3.2, Math.PI / 2, 0.6);
    for (var g = 0; g < 3; g++) k.enemy('gull', -8 + g * 5, top, z0 + 16 + (g % 2) * 12, { leash: 12 });
    k.walker(-10, z0 + 6, -10, z0 + 34, top, 12, 2, { shirt: 0xe8e4dc, hat: 0x1a2a4a });
    k.boostPad(0, z0 + 30, top, 6, 4, 7);
    c.finish({ w: W, len: 14, fence: 'none' });
    k.lighthouse(-H2 - 14, top - 2, c.z - 10, 30);
    k.deco([10, 2, 40], [-H2 - 12, top - 2.6, c.z - 20], 0x6a6660, { tex: 'concrete', kind: 'far' });
    k.birds(-6, 6, top + 1.2, c.z - 9, 8, 0xe8e8e4);
    k.city(10, { y0: -2, hmin: 8, hvar: 16, tint: 0xb8b0a8, wmin: 18, margin: 22 });
    return k.instance(c.spawn, c.finishBox, st.killY, { startGate: c.startGate, puzzleArea: c.puzzleArea });
  }

  // ==================================================================
  // LEVEL 4 — Les Toits (Paris-style rooftops at night: zinc slopes, chimneys, terraces)
  // ==================================================================
  function buildRoofs(ctx) {
    var k = new Kit(ctx, { length: 420, bpm: 130 });
    var st = { floor: { tex: 'gravel', tint: 0xb0aaa0 }, base: { tex: 'facadeNight', tint: 0xffffff, bottom: -40, kind: 'lit', inset: 0.3 }, fence: 'parapet', truss: 0x8a8e92, killY: -12 };
    k.env({ seed: 44, fogNear: 70, fogFar: 270,
      pano: { skyTop: 0x2a3866, skyMid: 0x7a6a9a, horizon: 0xe89870, fog: 0x8a6a7a, zenith: 0x161f40, ground: 0x2a2630,
        sun: { color: 0xff9a60, y: 700, r: 0, glow: 800 }, clouds: 16, cloudLight: 0xffa880, cloudDark: 0x5a4a6e, stars: 120,
        layers: [
          { type: 'city', color: 0x4a4460, haze: 0.5, base: -2, h: 240, windows: 0xffd890, lit: 0.25, tall: 1.2 },
          { type: 'city', color: 0x2e2a3c, haze: 0.28, base: 6, h: 190, windows: 0xffc880, lit: 0.35, wmin: 40, wmax: 110 },
          { type: 'city', color: 0x1c1a26, haze: 0.08, base: 30, h: 130, windows: 0xffd090, lit: 0.4, wmin: 60, wmax: 160, footA: 0.2 }] },
      hemiSky: 0x9a90c0, hemiGround: 0x30283a, hemiI: 0.6, sun: 0xffa070, sunI: 0.75, sunDir: [-0.7, 0.45, 0.55], ambient: 0x4a4466, ambientI: 0.25 });
    k.groundPlane(-40, 'asphalt', 0x4a4a50);
    var W = 19, H2 = W / 2, c = new Course(k, st);
    c.W = W;
    function chimney(x, z, top) { k.solid([1.0, 1.7, 1.4], [x, top + 0.85, z], 0xffffff, { tex: 'brick' }); for (var p = 0; p < 3; p++) k.deco([0.22, 0.4, 0.22], [x - 0.3 + p * 0.3, top + 1.9, z], 0xc86a4a); }
    function ac(x, z, top) { k.solid([1.4, 1.1, 1.0], [x, top + 0.55, z], 0xb8bcc0, { tex: 'metal' }); k.deco([0.9, 0.05, 0.9], [x, top + 1.13, z], 0x3a3e42); }
    function skylight(x, z, top) { k.solid([1.6, 0.5, 2.2], [x, top + 0.25, z], 0x6a7a86, { tex: 'metal' }); k.deco([1.4, 0.05, 2.0], [x, top + 0.52, z], 0xffd890, { kind: 'lit' }); }
    function tank(x, z, top) { // water tank on stilts (4.8 m) with a ladder
      k.deco([2.6, 0.2, 2.6], [x, top + 2.6, z], 0x5a5e62, { tex: 'metal' });
      for (var q = 0; q < 4; q++) k.deco([0.15, 2.6, 0.15], [x + (q % 2 ? 1.1 : -1.1), top + 1.3, z + (q > 1 ? 1.1 : -1.1)], 0x3a3e42);
      k.solid([2.4, 2.0, 2.4], [x, top + 3.7, z], 0x8a6a48, { tex: 'planks' });
      k.ladder(x, z - 1.75, top, top + 4.7, 0, 0.6);
    }
    function stairwell(x, z, top) { k.solid([3, 2.6, 3], [x, top + 1.3, z], 0xffffff, { tex: 'brick' }); k.deco([1.0, 2.0, 0.05], [x, top + 1.0, z - 1.53], 0x3a2a1e); k.deco([3.3, 0.15, 3.3], [x, top + 2.65, z], 0x6a6e72); }
    // a roof block: gravel slab on a lit facade, parapets with gaps (you can be thrown off), props
    function roof(len, o) {
      o = o || {};
      var z0 = c.area(len, { W: W, tex: o.tex, tint: o.tint });
      c.fences(z0, c.z, W, c.top, 'parapet', o.dash || [7, 3]);
      if (o.props) o.props(z0, c.z, c.top);
      return z0;
    }
    function gap(len) { var z0 = c.z; c.z += len; k.deco([W + 40, 0.3, len], [0, -39.8, z0 + len / 2], 0x3a3a40, { kind: 'flat', tex: 'asphalt' }); return z0; }
    var TURN = { W: W, tex: 'gravel', tint: 0xb0aaa0, wallTex: 'brick', wallTint: 0xc8a890, wallH: 1.1 };
    function antennas(z0, z1, t) { // red aircraft lights blinking on the beat on the parapets
      var bx = []; for (var z = z0 + 4; z < z1 - 1; z += 10) { bx.push({ s: [0.3, 0.3, 0.3], p: [-H2 + 0.4, t + 2.2, z] }); k.deco([0.1, 2, 0.1], [-H2 + 0.4, t + 1.1, z], 0x3a3e42); }
      if (bx.length) k.beatLights('antenna', bx, 0xff2a2a, 2, 0);
    }
    function cradles(gz, len, xs, sign) { // window-cleaner cradles shuttling across a street gap
      xs.forEach(function (x, i) { k.ride([[x, c.top, gz - 1.6], [x, c.top, gz + len + 1.6]], { skin: 'cradle', speed: 5, dwell: 1.4, ph: i * 3.2, color: [0x2a8ae8, 0xe8c020][i % 2] }); });
      if (sign) k.sign(xs[0] - 2.6, c.top + 2.4, gz - 1.6, sign, { w: 3.0, floor: c.top, bg: '#2a8ae8' });
    }
    c.startPen({ wallTex: 'brick', tex: 'gravel', tint: 0xb0aaa0, puzzleTint: 0x4a4a6a });
    k.sign(0, 4.0, -1.4, 'TERRASSE — ACCÈS AUX TOITS', { w: 3.2, post: false, bg: '#2a2e4a' });
    // A — first roof: chimneys, AC units, skylights, water tank on stilts, pigeons
    roof(40, { props: function (z0, z1, t) {
      chimney(-7, z0 + 8, t); chimney(8, z0 + 14, t); ac(-3, z0 + 20, t); skylight(7, z0 + 26, t); tank(-8, z0 + 30, t); stairwell(8, z0 + 36, t);
      k.powerup(-8, t + 4.7, z0 + 30); k.powerup(8, t + 2.6, z0 + 36);
      for (var p = 0; p < 3; p++) k.enemy('pigeon', -4 + p * 4, t, z0 + 12 + p * 8);
      for (var l = 0; l < 3; l++) { k.deco([0.02, 0.02, 8], [2 + l * 0.6, t + 1.9, z0 + 32], 0xd8d8d0); }
      antennas(z0, z1, t);
    } });
    c.mark(W, 3);
    c.turn(1, TURN);
    // B — alley gap (jump) down to the rooftop bar: disco garlands flashing on the beat, bouncer, dog
    gap(2.6); c.top = -1.0;
    roof(44, { tex: 'planks', tint: 0x9a7a5a, dash: [10, 2], props: function (z0, z1, t) {
      for (var i = 0; i < 8; i++) { var tx = -7 + (i % 4) * 4.6, tz = z0 + 10 + ((i / 4) | 0) * 14; if (Math.abs(tx) < 2) continue; k.solid([0.9, 0.75, 0.9], [tx, t + 0.375, tz], 0x3a3a3a, { tex: 'metal' }); k.deco([2.4, 0.08, 2.4], [tx, t + 2.3, tz], [0xc8231e, 0xe8e4dc][i % 2]); k.deco([0.06, 2.3, 0.06], [tx, t + 1.15, tz], 0x3a3a3a); }
      k.solid([2, 1.1, 8], [7.8, t + 0.55, z0 + 30], 0x5a3a2a, { tex: 'planks' });
      ['#ff3a6a', '#3af0ff', '#ffd23f'].forEach(function (cl, j) {
        var bx = []; for (var b = 0; b < 9; b++) bx.push({ s: [0.25, 0.25, 0.25], p: [-9 + b * 2.25, t + 3.2 - (b % 2) * 0.3, z0 + 6 + j * 14] });
        k.beatLights('bar' + j, bx, parseInt(cl.slice(1), 16), 3, j);
      });
      k.sign(0, t + 3.6, z0 + 1, 'LE BAR DES TOITS — DANSE SUR LE TEMPO', { w: 3.6, post: false, bg: '#3a1a3a', fg: '#ff9ad8' });
      k.enemy('guard', 0, t, z0 + 26, { leash: 10 }); k.enemy('dog', -5, t, z0 + 38, { leash: 8, color: 0xe8e4dc });
      k.powerup(7.8, t + 1.1, z0 + 30);
    } });
    c.mark(W, -3);
    c.turn(-1, TURN);
    // C — the boulevard (10 m): NACELLES (window-cleaner cradles) shuttle across (miss one and you fall)
    var gz = gap(10);
    cradles(gz, 10, [-5.5, 5.5], 'NACELLES \u2192');
    c.gusts(gz - 4, gz + 12, { A: 6, P: 8, beat: true, sign: 'RAFALES SUR LE TEMPO' });
    k.addFork({ z0: gz - 4, z1: gz + 12, branches: [{ x: -5.5, w: 3.2, name: 'nacelle', bot: true, coop: false }, { x: 5.5, w: 3.2, name: 'nacelle2', bot: false, coop: false }] });
    for (var cars = 0; cars < 4; cars++) k.deco([1.8, 1.4, 4.2], [-6 + cars * 4, -39.3, gz + 5], [0xc8231e, 0x2a3a5a, 0xe8e4dc, 0xd8a020][cars], { tex: 'metal' });
    // D — zinc mansard roof: up to the ridge and down, dormers, cats, beat gusts
    var zd = c.z;
    roof(40, { tex: 'gravel', tint: 0x8a8e96, dash: [40, 1], props: function (z0, z1, t) {
      var rz = z0 + 8;
      k.ramp(0, rz, t, rz + 6, t + 2.4, W - 0.4, 0x7a8088, { tex: 'metal', th: 0.4 });
      k.solid([W - 0.4, 0.4, 6], [0, t + 2.2, rz + 9], 0x7a8088, { tex: 'metal' });
      k.ramp(0, rz + 12, t + 2.4, rz + 18, t, W - 0.4, 0x7a8088, { tex: 'metal', th: 0.4 });
      [-6, 6].forEach(function (dx) { k.solid([2, 1.6, 1.6], [dx, t + 1.5, rz + 4.6], 0xe8e4dc, { tex: 'planks' }); k.deco([1.2, 0.9, 0.05], [dx, t + 1.5, rz + 3.78], 0xffd890, { kind: 'lit' }); });
      chimney(-4, rz + 9, t + 2.4);
      k.enemy('cat', -6, t + 2.4, rz + 9, { leash: 6 });
      k.powerup(5, t + 2.4, rz + 9);
      antennas(z0, z1, t);
    } });
    c.gusts(zd, c.z, { A: 5, P: 6, ph: 3, beat: true, sign: 'RAFALES SUR LE ZINC' });
    c.mark(W, 3);
    c.turn(1, TURN);
    // E — roof under renovation, ending on the TRAMPOLINES that fling you over the 7 m alley
    roof(36, { props: function (z0, z1, t) {
      k.heras(-H2 + 0.6, z0 + 6, -H2 + 0.6, z0 + 24, t);
      k.scaffold(-4, -1, z0 + 8, z0 + 22, t, 2);
      chimney(7, z0 + 6, t); ac(6, z0 + 14, t); ac(8, z0 + 15.2, t); skylight(4, z0 + 26, t);
      k.enemy('pigeon', -3, t, z0 + 28); k.enemy('pigeon', 3, t, z0 + 30);
      k.enemy('guard', 2, t, z0 + 18, { leash: 8 });
      k.powerup(-3.2, t + 4.4, z0 + 16);
    } });
    var ze = c.z, tops = [];
    [-7, 0, 7].forEach(function (x) {
      k.deco([3.4, 0.5, 3.0], [x, c.top + 0.2, ze - 1.8], 0x2a2a2a, { tex: 'metal' });
      k.deco([3.0, 0.06, 2.6], [x, c.top + 0.48, ze - 1.8], 0x3a6ab0, { tex: 'stripes' });
      k.boostPad(x, ze - 1.8, c.top + 0.45, 3.0, 2.6, 8, { vy: 10, color: 0xff3ae0 });
    });
    [[-H2, -8.8], [-5.2, -1.8], [1.8, 5.2], [8.8, H2]].forEach(function (q) { k.solid([q[1] - q[0], 1.1, 0.4], [(q[0] + q[1]) / 2, c.top + 0.55, ze - 0.2], 0xc8a890, { tex: 'brick' }); });
    k.sign(-8, c.top + 2.6, ze - 3.6, 'TRAMPOLINES \u2014 SAUTE LA RUELLE', { w: 3.2, floor: c.top, bg: '#3a6ab0' });
    gap(6);
    // F — after the trampolines, a narrow roof then the avenue (10 m): girder, droppable plank, hung cradle ferry
    roof(16, { props: function (z0, z1, t) { tank(8, z0 + 6, t); chimney(-6, z0 + 10, t); k.powerup(8, t + 4.7, z0 + 6); } });
    c.mark(W, -3);
    c.turn(-1, TURN);
    gz = gap(10);
    k.solid([1.3, 0.2, 11], [0, c.top - 0.1, gz + 5], 0x8a8e92, { tex: 'metal' });
    c.gusts(gz - 3, gz + 13, { A: 4, P: 8, ph: 1, beat: true, sign: 'RAFALES VIOLENTES — ATTENDS LE CONTRETEMPS' });
    k.plankBridge(7, c.top, gz - 0.5, gz + 10.5, { drop: 6, w: 1.4 });
    var cr2 = new Course(k, st); cr2.x = -7.5; cr2.z = gz - 0.2; cr2.top = c.top; cr2.ferry({ len: 10.4, pw: 3.2, pd: 2.4, skin: 'hung', period: 7, ph: 2, tint: 0x8a8e92 });
    // G — last roofs: stairwell, gap, then the finish under the neon
    roof(36, { props: function (z0, z1, t) { chimney(-6, z0 + 10, t); ac(6, z0 + 16, t); stairwell(-8, z0 + 26, t); k.enemy('pigeon', 2, t, z0 + 20); k.enemy('guard', -2, t, z0 + 30, { leash: 8 }); antennas(z0, z1, t); } });
    c.mark(W, 3);
    c.turn(1, TURN);
    gap(2.4);
    roof(30, { props: function (z0, z1, t) { chimney(7, z0 + 8, t); skylight(-6, z0 + 14, t); k.enemy('cat', 0, t, z0 + 20, { leash: 7, color: 0xe8a050 }); } });
    c.finish({ w: W, len: 14, fence: 'parapet' });
    var neon = []; for (var ni = 0; ni < 5; ni++) neon.push({ s: [1.8, 2.4, 0.3], p: [-4 + ni * 2, c.top + 6, c.z + 0.5] });
    k.beatLights('neon', neon, 0xff3a6a, 1, 0);
    k.clockTower(-H2 - 16, -40, c.z - 24, 76);
    k.birds(-4, 4, c.top + 1.2, c.z - 9, 8, 0x7a7e8a);
    k.city(18, { y0: -40, hmin: 34, hvar: 20, night: true, margin: 18 });
    return k.instance(c.spawn, c.finishBox, st.killY, { startGate: c.startGate, puzzleArea: c.puzzleArea });
  }

  // ==================================================================
  // LEVEL 5 — La Rue (city street at dusk: traffic, market, metro, roofs)
  // ==================================================================
  function buildRue(ctx) {
    var k = new Kit(ctx, { length: 480, bpm: 132 });
    var st = { floor: { tex: 'asphalt', tint: 0x9a9a9a }, base: { tex: 'concrete', tint: 0x5a5650, bottom: -6 }, fence: 'metal', truss: 0x6a7076, killY: -8 };
    k.env({ seed: 55, fogNear: 70, fogFar: 260,
      pano: { skyTop: 0x2a3a6a, skyMid: 0x8a6a8a, horizon: 0xf0a070, fog: 0xb08a80, zenith: 0x1a2650, ground: 0x2a2830,
        sun: { color: 0xffa060, y: 690, r: 30, glow: 700, disk: 0xffe0b0 }, clouds: 16, cloudLight: 0xffb890, cloudDark: 0x6a5a7a,
        layers: [
          { type: 'city', color: 0x6a5a72, haze: 0.55, base: -2, h: 220, windows: 0xffd890, lit: 0.2, tall: 1.3 },
          { type: 'city', color: 0x3e3448, haze: 0.3, base: 6, h: 170, windows: 0xffc880, lit: 0.3, wmin: 40, wmax: 110 },
          { type: 'city', color: 0x231e2a, haze: 0.1, base: 26, h: 120, windows: 0xffd090, lit: 0.35, wmin: 60, wmax: 150, footA: 0.2 }] },
      hemiSky: 0xffd0b0, hemiGround: 0x3a3440, hemiI: 0.72, sun: 0xffb27a, sunI: 0.95, sunDir: [-0.55, 0.5, 0.65], ambient: 0x4a4460, ambientI: 0.2 });
    k.groundPlane(-6, 'asphalt', 0x3a3a40);
    var W = 18, c = new Course(k, st), top = 0;
    c.W = W;
    c.startPen({ wallTex: 'brick', puzzleTint: 0x6a3a3a });
    c.houses(-1, -15.4, -1.6, 18, [7.5, 7.5], {}); c.houses(1, -15.4, -1.6, 18, [9.6, 7.5], {});
    k.sign(0, 4.0, -1.4, 'RUE DES ÉCHAUDÉS', { w: 3.2, post: false, bg: '#1f3f7a' });
    var cps = function (pu) { c.mark(W + 12, pu); };
    var TURN = { W: W, tex: 'asphalt', tint: 0x9a9a9a, wallTex: 'brick', wallTint: 0xc8a890, wallH: 9.6, padSpeed: 6 };
    function feux(z) { // traffic lights at a crossing: amber blinking on the beat
      [-1, 1].forEach(function (sd) { k.deco([0.15, 3.2, 0.15], [sd * (W / 2 - 0.4), top + 1.6, z], 0x2a2a2a); k.deco([0.4, 1.0, 0.3], [sd * (W / 2 - 0.4), top + 3.4, z], 0x1a1a1a); });
      k.beatLights('feux', [-1, 1].map(function (sd) { return { s: [0.3, 0.3, 0.32], p: [sd * (W / 2 - 0.4), top + 3.4, z] }; }), 0xffa020, 1, 0);
    }
    // A — residential street, low garage roofs, fire escape, ladder
    c.street({ len: 40, W: W, left: { hs: [4.2, 7.5, 9.8], ladder: [1], dump: [0] }, right: { hs: [3.4, 7.5, 7.5], awning: [1], dump: [0], fe: [2] },
      props: function (s, z0, z1) {
        k.walker(-W / 2 + 1.6, z0 + 4, -W / 2 + 1.6, z1 - 4, top, 10, 0);
        k.walker(W / 2 - 1.9, z1 - 6, W / 2 - 1.9, z0 + 12, top, 8, 2.5, { shirt: 0xc8402a });
        k.bin(-W / 2 + 3.3, top, z0 + 22); k.bin(W / 2 - 3.3, top, z0 + 30);
        k.enemy('pigeon', -4, top, z0 + 18); k.enemy('pigeon', 3, top, z0 + 30);
        k.powerup(-14, top + 9.8, z0 + 34);
      } });
    cps(3);
    // B — cross street: car, bus, delivery scooter; plank between the right-hand roofs (the one optional sabotage)
    feux(c.z + 0.5);
    c.crossStreet({ len: 11, W: W, vehicles: [{ skin: 'car' }, { skin: 'bus', ph: 3.5 }, { skin: 'scooter', ph: 6, speed: 9 }], plank: { side: 1, y: 7.5 } });
    c.turn(1, TURN);
    // C — market street: two rows of stalls, walkable awnings, garlands on the beat, a market guard
    c.street({ len: 44, W: W, cars: false, left: { hs: [7.5, 7.5, 4.4], ladder: [2] }, right: { hs: [7.5, 9.6, 7.5], dump: [2] },
      props: function (s, z0, z1) {
        for (var z = z0 + 4; z < z1 - 4; z += 4.4) { k.stall(-4.2, top, z, 3.6); k.stall(4.2, top, z, 3.6); }
        [-1, 1].forEach(function (sd) { k.solid([1.2, 1.2, 1.2], [sd * 4.2, top + 0.6, z0 + 1.4], 0xffffff, { tex: 'crate' }); k.solid([1.2, 1.2, 1.2], [sd * 4.2, top + 0.6, z1 - 1.2], 0xffffff, { tex: 'crate' }); });
        for (var w = 0; w < 3; w++) k.walker(w % 2 ? 1.3 : -1.3, z0 + 6 + w * 3, w % 2 ? 1.3 : -1.3, z1 - 8 - w * 2, top, 11 + w * 2, w * 2.7, { shirt: [0x6a8a3a, 0xe8e4dc, 0x3a5a8a][w] });
        k.enemy('guard', 0, top, z0 + 24, { leash: 12 });
        k.sign(0, 3.4, z0 + 0.3, 'MARCHÉ DU SOIR', { w: 3.0, post: false, bg: '#c8231e' });
        [0xff3a6a, 0x3af0ff].forEach(function (cl, j) { var bx = []; for (var g = 0; g < 10; g++) bx.push({ s: [0.22, 0.22, 0.22], p: [-9 + g * 2, top + 4.4 - (g % 2) * 0.25, z0 + 10 + j * 18] }); k.beatLights('market' + j, bx, cl, 2, j); });
        k.powerup(-4.2, top + 2.4, z0 + 20); k.powerup(4.2, top + 2.4, z0 + 32);
      } });
    cps(-3);
    c.turn(-1, TURN);
    // E — fork: metro under the street / boulevard / roofs
    var zs = c.z, mt = c.metro({ W: W, len: 40, dx: -6, walkers: 2 });
    c.houses(-1, zs, c.z, W, [9.6, 9.6, 7.5, 7.5]); c.houses(1, zs, c.z, W, [7.5, 7.5, 7.5, 4.6]);
    k.walker(5, zs + 6, 5, zs + 34, top, 10, 1.2); k.walker(8, zs + 30, 8, zs + 4, top, 12, 4.4, { shirt: 0x2a2a2a });
    k.enemy('dog', 6, top, zs + 20, { leash: 8 }); k.enemy('guard', mt.x, mt.bot, zs + 22, { leash: 7, aggro: 6 });
    k.bench(7, top, zs + 14, 0);
    k.addFork({ z0: zs, z1: c.z + 1, branches: [{ x: mt.x, w: mt.w, name: 'métro', bot: true, coop: false }, { x: 5, w: 10, name: 'boulevard', bot: true, coop: false }, { x: -(W / 2 + 3), w: 6, name: 'toits', bot: false, coop: false }] });
    c.slab(0, c.z, c.z + 4, W, top); c.houses(-1, c.z, c.z + 4, W, [9.6]); c.houses(1, c.z, c.z + 4, W, [9.6]); c.z += 4;
    cps(3);
    c.turn(1, TURN);
    // F — the TRAM street: climb the tram stop and ride ON THE ROOF of the tram down the avenue (or run past it)
    var zf = c.z;
    c.street({ len: 46, W: W, cars: false, left: { hs: [9.6, 7.5, 7.5], dump: [] }, right: { hs: [4.6, 7.5, 7.5], awning: [0], fe: [2] },
      props: function (s, z0, z1) {
        k.walker(-4, z0 + 18, -2, z1 - 3, top, 9, 0.7, { shirt: 0xe8b020 });
        k.enemy('pigeon', -3, top, z0 + 30);
      } });
    var TX = 6.4;
    [-0.7, 0.7].forEach(function (sd) { k.deco([0.12, 0.05, 46], [TX + sd, top + 0.03, zf + 23], 0x8a8e92, { kind: 'flat', tex: 'metal' }); });
    k.deco([0.06, 0.06, 46], [TX, top + 5.0, zf + 23], 0x2a2a2a, { kind: 'far' });
    k.ramp(TX, zf + 0.5, top, zf + 6.5, top + 3.2, 3, 0xb8b2a8, { tex: 'concrete' });
    k.solid([3, 3.2, 2.2], [TX, top + 1.6, zf + 7.6], 0xb8b2a8, { tex: 'concrete' });
    k.deco([3.2, 0.15, 2.6], [TX, top + 5.6, zf + 7.6], 0x2a8a5a, { tex: 'metal' });
    k.ride([[TX, top + 3.2, zf + 12.8], [TX, top + 3.2, zf + 40]], { skin: 'tram', speed: 7, dwell: 2.2, color: 0x2a8a5a, rails: false, label: 'TRAM — MONTEZ SUR LE TOIT' });
    k.beatLights('tramstop', [{ s: [3, 0.2, 0.2], p: [TX, top + 5.4, zf + 6.4] }], 0x3aff6a, 1, 0);
    cps(-2);
    // G — tram crossing
    feux(c.z + 0.5);
    c.crossStreet({ len: 12, W: W, vehicles: [{ skin: 'tram', speed: 13 }, { skin: 'car', ph: 4 }, { skin: 'bike', ph: 2, speed: 8 }] });
    c.turn(-1, TURN);
    // G2 — road works: trenches, swinging excavator boom
    c.roadworks({ W: W, len: 40, houses: [[7.5, 7.5, 9.6, 9.6], [7.5, 7.5, 7.5, 9.6]] });
    cps(2);
    // H — the courtyard wall (9.6 m): LA GRANDE ÉCHELLE (fire-engine basket) lifts you over it,
    //     or wait for the porte cochère that opens ON THE BEAT
    var zh = c.z; c.area(10, { W: W, tex: 'asphalt', tint: 0x9a9a9a }); c.houses(-1, zh, c.z, W, [9.6]); c.houses(1, zh, c.z, W, [9.6]);
    var zw = c.z, DX = -W / 2 + 3;
    [[-W / 2, DX - 1.6], [DX + 1.6, W / 2]].forEach(function (q) { k.solid([q[1] - q[0], 9.6, 1.2], [(q[0] + q[1]) / 2, top + 4.8, zw + 0.6], 0xffffff, { tex: 'brick' }); });
    k.solid([3.2, 6.6, 1.2], [DX, top + 6.3, zw + 0.6], 0xffffff, { tex: 'brick' });
    var door = k.kin([{ size: [3.1, 3.0, 0.3], off: [0, 0, 0], color: 0x3a2a1e, tex: 'planks' }], [DX, top + 1.5, zw + 0.6]);
    door.fn = k.fBeat([DX, top + 1.5, zw + 0.6], [0, 1, 0], [[0, 0], [0.15, 2.9], [1.1, 2.9], [1.3, 0], [4, 0]], 4, 0);
    k.beatLights('porte', [{ s: [3.2, 0.3, 0.2], p: [DX, top + 3.3, zw - 0.05] }], 0x3aff6a, 4, 0);
    k.sign(DX, top + 4.2, zw - 0.1, 'PORTE COCHÈRE — 1 TEMPS SUR 4', { w: 3.0, post: false, bg: '#1f3f7a' });
    k.solid([3.4, 0.6, 2.8], [4, top + 0.3, zw - 3.4], 0xc8231e, { tex: 'metal' });
    k.ride([[4, top + 0.6, zw - 3.4], [4, top + 11.2, zw + 0.6], [4, top, zw + 5]], { skin: 'basket', speed: 6, dwell: 1.8, rails: false, face: false });
    k.sign(7.2, top + 2.6, zw - 3.4, 'LA GRANDE ÉCHELLE \u2191', { w: 2.8, floor: top, bg: '#c8231e' });
    k.addFork({ z0: zh, z1: zw + 3, branches: [{ x: DX, w: 3, name: 'porte', bot: true, coop: false }, { x: 4, w: 3, name: 'échelle', bot: false, coop: false }] });
    zh = c.z; c.area(8, { W: W, tex: 'asphalt', tint: 0x9a9a9a });
    k.boostPad(0, zh + 4, top, 5, 3, 8, { color: 0xffd23f }); k.powerup(DX, top, zh + 3); c.houses(-1, zh, c.z, W, [9.6]); c.houses(1, zh, c.z, W, [9.6]);
    feux(c.z + 0.5);
    c.crossStreet({ len: 11, W: W, vehicles: [{ skin: 'car', ph: 2 }, { skin: 'scooter', ph: 4.5, speed: 10 }, { skin: 'car', ph: 6, color: 0x3a5a3a }] });
    cps(3);
    c.turn(1, TURN);
    // I — narrow back alley: tall walls, fire escapes both sides, bins, guard dogs, a cat on the roofs
    c.street({ len: 40, W: 9, D: 8, cars: false, left: { hs: [9.6, 9.6, 9.6], fe: [0], dump: [2] }, right: { hs: [9.6, 9.6, 9.6], fe: [1], dump: [0] },
      props: function (s, z0, z1) {
        k.bin(-2.6, top, z0 + 16); k.bin(2.8, top, z0 + 27); k.bin(-2.8, top, z0 + 30);
        for (var z = z0 + 6; z < z1; z += 9) { k.deco([9, 0.03, 0.03], [0, top + 6.2, z], 0xd8d8d0); for (var j = 0; j < 4; j++) k.deco([0.6, 0.8, 0.02], [-3 + j * 2 + k.rng(), top + 5.8, z], [0xe8e4dc, 0x6a8ac8, 0xc8402a, 0xe8c040][j], { kind: 'far' }); }
        k.enemy('dog', 0, top, z0 + 12, { leash: 9 }); k.enemy('dog', 0, top, z0 + 28, { leash: 9, color: 0x1a1a1a });
        k.enemy('cat', 8, top + 9.6, z0 + 20, { leash: 6 });
        k.powerup(0, top, z0 + 20);
        k.boostPad(0, z1 - 6, top, 3, 3, 7);
      } });
    cps(0);
    // K — FINALE: the grand boulevard at rush hour (tram + bus + cars), the theatre in sight
    feux(c.z + 0.5);
    c.crossStreet({ len: 16, W: W, vehicles: [{ skin: 'tram', speed: 12 }, { skin: 'bus', ph: 1 }, { skin: 'car', ph: 5 }, { skin: 'car', ph: 2.5, color: 0xc8a040 }, { skin: 'scooter', ph: 3.6, speed: 11 }] });
    cps(-3);
    // L — square with a fountain, café terrace, pigeons; finish
    var W2 = 22, zl = c.z;
    c.area(30, { W: W2, tex: 'concrete', tint: 0xc8c0b2, props: function (s, z0, z1) {
      k.solid([5, 0.7, 5], [-8, top + 0.35, z0 + 14], 0xb8b0a0, { tex: 'concrete' });
      k.deco([0.5, 2.2, 0.5], [-8, top + 1.8, z0 + 14], 0xb8b0a0, { tex: 'concrete' });
      k.deco([4.2, 0.05, 4.2], [-8, top + 0.66, z0 + 14], 0x5a8aa8, { kind: 'flat', tex: 'water' });
      for (var t = 0; t < 6; t++) { var tx = 6 + (t % 3) * 2.4, tz = z0 + 8 + ((t / 3) | 0) * 5; k.solid([0.8, 0.75, 0.8], [tx, top + 0.375, tz], 0xe8e4dc, { tex: 'metal' }); k.deco([2.4, 0.08, 2.4], [tx, top + 2.3, tz], 0xc8231e); k.deco([0.06, 2.3, 0.06], [tx, top + 1.15, tz], 0x3a3a3a); }
      for (var p = 0; p < 4; p++) k.enemy('pigeon', -6 + p * 2.6, top, z0 + 20 + (p % 2) * 4);
    } });
    c.houses(-1, zl, c.z + 14, W2, [9.6, 7.5, 7.5]); c.houses(1, zl, c.z + 14, W2, [7.5, 9.6, 9.6]);
    c.finish({ w: W2, len: 14, fence: 'none', tex: 'concrete', tint: 0xc8c0b2 });
    // landmark: the neon theatre closing the perspective, its marquee chasing on the beat
    k.theatre(0, top, c.z + 9, 34, 18, 'LE PALACE — CE SOIR');
    var mq = []; for (var mi = 0; mi < 12; mi++) mq.push({ s: [0.35, 0.35, 0.2], p: [-11 + mi * 2, top + 7.2, c.z + 1.6] });
    k.beatLights('palace', mq, 0xffe070, 1, 0);
    k.city(14, { y0: -6, hmin: 12, hvar: 26, tint: 0xe8d8c8, margin: 16 });
    return k.instance(c.spawn, c.finishBox, st.killY, { startGate: c.startGate, puzzleArea: c.puzzleArea });
  }


  // ==================================================================
  // SMALL MAPS (v5) — 120–180 m, one strong idea each
  // ==================================================================
  // LA LAVERIE — « l'essorage »: a launderette at night; you run THROUGH the turning drums, the floor is soapy,
  // sheets flap in the yard, finale through the giant tumble dryer under the neon sign.
  function buildLaverie(ctx) {
    var k = new Kit(ctx, { length: 175, bpm: 130 });
    var st = { floor: { tex: 'concrete', tint: 0xd8dce0 }, base: { tex: 'concrete', tint: 0x6a6660, bottom: -3 }, fence: 'metal', truss: 0x3a6ab0, killY: -2.5 };
    k.env({ seed: 61, fogNear: 50, fogFar: 200,
      pano: { skyTop: 0x1a2650, skyMid: 0x4a4a7a, horizon: 0x8a6a8a, fog: 0x4a4460, zenith: 0x0e1430, ground: 0x2a2630,
        sun: { color: 0xc8d0ff, y: 700, r: 0, glow: 300 }, clouds: 10, cloudLight: 0x8a8ab0, cloudDark: 0x3a3a5a, stars: 140,
        layers: [
          { type: 'city', color: 0x3a3450, haze: 0.45, base: -2, h: 160, windows: 0xffd890, lit: 0.3, tall: 1.1 },
          { type: 'city', color: 0x1e1a28, haze: 0.1, base: 20, h: 110, windows: 0xffc880, lit: 0.4, wmin: 40, wmax: 110, footA: 0.2 }] },
      hemiSky: 0xb0b8e0, hemiGround: 0x3a3440, hemiI: 0.75, sun: 0xd0d8ff, sunI: 0.55, sunDir: [-0.4, 0.8, -0.3], ambient: 0x6a6a8a, ambientI: 0.35 });
    k.groundPlane(-3, 'asphalt', 0x2a2a30);
    var W = 15, H2 = W / 2, top = 0, CEIL = 5, c = new Course(k, st);
    c.W = W;
    function hall(z0, z1) {
      [-1, 1].forEach(function (s) { k.solid([0.5, CEIL, z1 - z0], [s * (H2 + 0.25), top + CEIL / 2, (z0 + z1) / 2], 0xe8e4dc, { tex: 'brick' }); });
      k.deco([W + 1, 0.3, z1 - z0], [0, top + CEIL + 0.15, (z0 + z1) / 2], 0xd8d8d0, { kind: 'far' });
      for (var z = z0 + 2; z < z1 - 1; z += 5) [-4, 4].forEach(function (x) { k.deco([0.25, 0.08, 2.6], [x, top + CEIL - 0.1, z], 0xf0f8ff, { kind: 'lit' }); });
    }
    function washers(side, z0, z1, stacked) {
      k.solid([1.0, 1.1, z1 - z0], [side * (H2 - 0.5), top + 0.55, (z0 + z1) / 2], 0xf2f2f0, { tex: 'metal' });
      if (stacked) k.solid([1.0, 1.0, z1 - z0], [side * (H2 - 0.5), top + 1.6, (z0 + z1) / 2], 0xe8eaec, { tex: 'metal' });
      for (var z = z0 + 0.5; z < z1 - 0.3; z += 1.0) {
        k.deco([0.04, 0.55, 0.55], [side * (H2 - 1.02), top + 0.6, z], 0x2a3a4a, { kind: 'flat' });
        if (stacked) k.deco([0.04, 0.5, 0.5], [side * (H2 - 1.02), top + 1.6, z], 0x2a3a4a, { kind: 'flat' });
      }
    }
    // a wall across with round-drum holes: [[x, R], ...]
    function drumWall(z, holes, H) {
      var xs = [-H2 - 0.5];
      holes.forEach(function (h) { xs.push(h[0] - h[1] - 0.3, h[0] + h[1] + 0.3); });
      xs.push(H2 + 0.5);
      for (var i = 0; i < xs.length; i += 2) if (xs[i + 1] - xs[i] > 0.05) k.solid([xs[i + 1] - xs[i], H, 0.4], [(xs[i] + xs[i + 1]) / 2, top + H / 2, z], 0xe8e4dc, { tex: 'brick' });
      holes.forEach(function (h) { var ht = 2 * h[1] + 0.3; if (H - ht > 0.05) k.solid([2 * h[1] + 0.6, H - ht, 0.4], [h[0], top + ht + (H - ht) / 2, z], 0xe8e4dc, { tex: 'brick' }); });
    }
    function cart(z, x0, x1, period, ph) {
      var b = [x0, top + 0.6, z];
      var m = k.kin([{ size: [1.1, 1.0, 0.8], off: [0, 0, 0], color: 0x9aa0a6, tex: 'metal' }, { size: [1.0, 0.45, 0.7], off: [0, 0.65, 0], color: 0xe8e4dc, nobody: true }, { size: [0.08, 0.6, 0.8], off: [-0.6, 0.5, 0], color: 0x3a3e42, nobody: true }], b);
      m.fn = fPath(k.C, function (t) { var u = Math.sin(TAU * (t + ph) / period); return [x0 + (x1 - x0) * (u + 1) / 2, b[1], z, 0, 0, 0]; });
    }
    // carts sliding across ON THE BEAT (snap every 2 beats, hold, snap back)
    function cart(z, x0, x1, ph) {
      var b = [x0, top + 0.6, z];
      var m = k.kin([{ size: [1.1, 1.0, 0.8], off: [0, 0, 0], color: 0x9aa0a6, tex: 'metal' }, { size: [1.0, 0.45, 0.7], off: [0, 0.65, 0], color: 0xe8e4dc, nobody: true }, { size: [0.08, 0.6, 0.8], off: [-0.6, 0.5, 0], color: 0x3a3e42, nobody: true }], b);
      m.fn = k.fBeat(b, [x1 > x0 ? 1 : -1, 0, 0], [[0, 0], [0.5, Math.abs(x1 - x0)], [2, Math.abs(x1 - x0)], [2.5, 0], [4, 0]], 4, ph);
    }
    // neon tubes on the ceiling flashing on the beat
    function neons(z0, z1, col, every) {
      var bx = []; for (var z = z0 + 2; z < z1 - 1; z += 4) [-4, 4].forEach(function (x) { bx.push({ s: [0.25, 0.1, 2.6], p: [x, top + CEIL - 0.12, z] }); });
      if (bx.length) k.beatLights('neon', bx, col, every || 1, 0);
    }
    var TURN = { W: W, wallH: CEIL, wallTex: 'brick', wallTint: 0xe8e4dc, tex: 'concrete', tint: 0xd8dce0 };
    c.startPen({ wallTex: 'brick', wallTint: 0xe8e4dc, tex: 'concrete', tint: 0xd8dce0, puzzleTint: 0x3a6ab0 });
    k.sign(0, 4.0, -1.4, 'LAVERIE DU CANAL — LIBRE-SERVICE', { w: 3.4, post: false, bg: '#3a6ab0' });
    // A — the hall: washers, a soapy stretch, laundry carts snapping across on the beat
    var z0 = c.area(8, { W: W });
    c.soap(12); c.area(8, { W: W });
    hall(z0, c.z); washers(-1, z0 + 1, c.z - 1, true); washers(1, z0 + 1, c.z - 1, false); neons(z0, c.z, 0x40c8ff, 1);
    k.solid([1.4, 0.9, 3.2], [-2.5, top + 0.45, z0 + 4], 0xc8b8a0, { tex: 'planks' });
    cart(z0 + 11, -6, 6, 0); cart(z0 + 16, 6, -6, 2); cart(z0 + 22, -6, 6, 1);
    k.enemy('cat', 4, top + 1.1, z0 + 6, { leash: 6, color: 0x2a2a2a });
    k.ladder(-H2 + 1.55, z0 + 3, top, top + 2.1, -Math.PI / 2, 0.6);
    k.powerup(-H2 + 0.5, top + 2.1, z0 + 20);
    c.turn(1, TURN);
    // B — the big washer: through the turning drum, then the bonus closet (optional co-op / betrayal)
    z0 = c.z; c.area(5, { W: W }); hall(z0, c.z);
    z0 = c.z; drumWall(z0 - 0.45, [[0, 2.3]], CEIL);
    c.drum({ len: 9, R: 2.3, omega: 0.8, color: 0xd8dce0, paddle: 0x3a6ab0, sign: 'ESSOREUSE N\u00B0 1 — TRAVERSEZ' });
    drumWall(c.z + 0.45, [[0, 2.3]], CEIL);
    hall(z0 - 0.6, c.z + 0.6);
    c.cp({ w: W, len: 4, fence: 'none' });
    c.bonusSpur({ id: 'laverie-placard', w: W, side: -1, sign: 'PLACARD À BONUS', tex: 'metal', padTex: 'concrete', padTint: 0xd8dce0 });
    c.turn(-1, { W: W, wallTex: 'brick', wallTint: 0xe8e4dc, tex: 'concrete', tint: 0xd8dce0 });
    // C — the express belts (fast, forward) and the ironing presses slamming on the beat
    var z1 = c.z; c.conveyors({ len: 15, speeds: [6.5, -2.5, 6.5], fence: 'none' });
    [-1, 1].forEach(function (s) { k.solid([H2 - 6.1, 2.0, 15], [s * (6.1 + (H2 - 6.1) / 2), top + 1.0 - 1.0, z1 + 7.5], 0xf2f2f0, { tex: 'metal' }); });
    k.sign(0, top + CEIL - 0.6, z1 + 0.2, 'TAPIS EXPRESS — ACCROCHEZ-VOUS', { w: 3.4, post: false, bg: '#3a6ab0' });
    hall(z1, c.z); neons(z1, c.z, 0xff3a6a, 2);
    z1 = c.z; c.beatStomps({ n: 4, spacing: 4.5, w: W, xs: [-4, 3, -3, 4], bw: 4.2, every: 2, stagger: 0.5, fence: 'none', tex: 'concrete', tint: 0xd8dce0, color: 0xe8e4dc, skin: 'metal' });
    k.sign(0, top + CEIL - 0.6, z1 + 0.2, 'PRESSES À REPASSER — SUR LE TEMPO', { w: 3.4, post: false, bg: '#c8231e' });
    hall(z1, c.z);
    c.turn(1, TURN);
    // D — twin dryers turning opposite ways: pick one
    z0 = c.z; c.area(5, { W: W }); hall(z0, c.z);
    z0 = c.z; drumWall(z0 - 0.45, [[-4.4, 2.1], [4.4, 2.1]], CEIL);
    var d1 = new Course(k, st); d1.x = -4.4; d1.z = z0; d1.drum({ len: 9, R: 2.1, omega: 1.0, dir: 1, color: 0xe8e4dc, paddle: 0xc8231e });
    var d2 = new Course(k, st); d2.x = 4.4; d2.z = z0; d2.drum({ len: 9, R: 2.1, omega: 1.3, dir: -1, color: 0xe8e4dc, paddle: 0x2a8a5a });
    c.z = z0 + 9; drumWall(c.z + 0.45, [[-4.4, 2.1], [4.4, 2.1]], CEIL);
    k.solid([4.0, CEIL, 9.9], [0, top + CEIL / 2, z0 + 4.5], 0xe8e4dc, { tex: 'brick' });
    hall(z0 - 0.6, c.z + 0.6);
    k.sign(0, top + CEIL - 0.7, z0 - 0.7, 'SÉCHOIRS — GAUCHE OU DROITE ?', { w: 3.4, post: false, bg: '#c8231e' });
    k.addFork({ z0: z0 - 6, z1: c.z + 1, branches: [{ x: -4.4, w: 3, name: 'séchoir rouge', bot: true, coop: false }, { x: 4.4, w: 3, name: 'séchoir vert', bot: true, coop: false }] });
    c.cp({ w: W, len: 4, fence: 'none' });
    // E — the laundry chute: up the stairs, then slide down the waxed chute into the yard
    z1 = c.z; c.stairs({ n: 6, rise: 0.5, d: 1.0, w: 8, fence: 'metal' });
    [-1, 1].forEach(function (s) { k.solid([H2 - 4, CEIL, c.z - z1], [s * (4 + (H2 - 4) / 2), top + CEIL / 2, (z1 + c.z) / 2], 0xe8e4dc, { tex: 'brick' }); });
    c.pad(2, { w: 8, fence: 'metal' });
    k.sign(0, c.top + 2.4, c.z - 0.2, 'TOBOGGAN À LINGE ↓', { w: 3.0, post: false, bg: '#3a6ab0' });
    z1 = c.z; c.ramp({ len: 14, dy: -3, w: 6, mat: 'ice', tex: 'metal', tint: 0x9ac8e8, fence: 'metal' });
    for (var ch = 0; ch < 4; ch++) k.deco([6.6, 0.12, 0.3], [0, top + 3 - ch * 0.8 + 2.2, z1 + 2 + ch * 3.4], 0x3a6ab0, { tex: 'metal' });
    [-1, 1].forEach(function (s) { k.solid([H2 - 3, 2, 14], [s * (3 + (H2 - 3) / 2), top + 1, z1 + 7], 0xd8c8b0, { tex: 'brick' }); });
    c.boost(5, { w: W, fence: 'none', tex: 'concrete', tint: 0xb8b4aa, speed: 7 });
    c.turn(-1, { W: W, wallH: 3.6, wallTex: 'brick', wallTint: 0xd8c8b0, tex: 'concrete', tint: 0xb8b4aa });
    // F — the yard: drying lines, sheets flapping across the way, a trampoline basket up to the wall
    z0 = c.area(24, { W: W, tex: 'concrete', tint: 0xb8b4aa });
    [-1, 1].forEach(function (s) { k.solid([0.9, 3.6, 24], [s * (H2 + 0.45), top + 1.8, z0 + 12], 0xd8c8b0, { tex: 'brick' }); });
    k.ladder(-H2 + 0.55, z0 + 1.2, top, top + 3.6, -Math.PI / 2, 0.6);
    k.powerup(-H2 - 0.45, top + 3.6, z0 + 18);
    c.trampoline(H2 - 2.2, z0 + 4, top);
    c.bounds(z0, c.z, H2 + 0.9, { h: 10 });
    [z0 + 6, z0 + 12, z0 + 18].forEach(function (lz, r) {
      k.deco([W, 0.03, 0.03], [0, top + 3.4, lz], 0xd8d8d0);
      [-5.5, 0, 5.5].forEach(function (sx, i) {
        var piv = [sx + (r % 2 ? 1.2 : -1.2), top + 3.4, lz];
        var m = k.kin([{ size: [2.8, 2.3, 0.06], off: [0, -1.2, 0], color: [0xf2f2ea, 0x8ab0e0, 0xe8a0b0][(i + r) % 3] }], piv);
        m.fn = fSwing(k.C, piv, [1, 0, 0], 0.75, k.bt(4) + i * 0.3, r * 1.3 + i);
      });
    });
    for (var pd = 0; pd < 4; pd++) k.deco([2 + k.rng() * 2, 0.04, 2], [-5 + pd * 3.6, top + 0.02, z0 + 3 + pd * 5], 0xffffff, { kind: 'flat' });
    k.enemy('cat', -6, top + 3.6, z0 + 10, { leash: 5, color: 0xe8a050 });
    k.powerup(6, top, z0 + 14);
    c.turn(1, { W: W, wallH: 3.6, wallTex: 'brick', wallTint: 0xd8c8b0, tex: 'asphalt', tint: 0x8a8a8a });
    // G — FINALE: the giant tumble dryer at the alley gate, then the neon sign
    z0 = c.z; c.area(5, { W: W, tex: 'asphalt', tint: 0x8a8a8a }); drumWall(c.z - 0.45, [[0, 3.4]], 9);
    c.drum({ len: 12, R: 3.4, omega: 1.15, color: 0xc8ccd0, paddle: 0xe8631c, sign: 'LE SÉCHOIR GÉANT' });
    drumWall(c.z + 0.45, [[0, 3.4]], 9);
    c.area(3, { W: W, tex: 'asphalt', tint: 0x8a8a8a });
    c.finish({ w: W, len: 14, fence: 'none', tex: 'asphalt', tint: 0x8a8a8a });
    [-1, 1].forEach(function (s) { k.solid([0.4, 3.6, 17], [s * (H2 + 0.2), top + 1.8, c.z - 8.5], 0xd8c8b0, { tex: 'brick' }); });
    c.bounds(c.z - 17, c.z, H2, { h: 10 });
    // landmark: the neon LAVERIE sign on the roof (letters + frame flash on the beat)
    k.building(0, c.z + 14, 30, 12, top, 14, true);
    k.deco([16, 4, 0.5], [0, top + 18, c.z + 8], 0x40c8ff, { kind: 'lit' });
    k.sign(0, top + 18, c.z + 7.7, 'LAVERIE', { w: 15, post: false, bg: '#40c8ff', fg: '#ffffff' });
    k.beatLights('laverieFrame', [{ s: [16.6, 0.3, 0.6], p: [0, top + 20.2, c.z + 8] }, { s: [16.6, 0.3, 0.6], p: [0, top + 15.8, c.z + 8] }], 0xff3a6a, 1, 0);
    k.city(12, { night: true, y0: -3, hmin: 6, hvar: 14 });
    return k.instance(c.spawn, c.finishBox, st.killY, { startGate: c.startGate, puzzleArea: c.puzzleArea });
  }

  // LE PARKING — « les barrières »: a multi-storey car park; booms swing up and down, cars back out of
  // their bays, ramps up three levels, the toll needs two tickets, finish on the roof under the big P.
  function buildParking(ctx) {
    var k = new Kit(ctx, { length: 170, bpm: 128 });
    var st = { floor: { tex: 'concrete', tint: 0xa8a8a4 }, base: null, fence: 'jersey', truss: 0x2a5aa8, killY: -3 };
    k.env({ seed: 72, fogNear: 60, fogFar: 230,
      pano: { skyTop: 0x5a7aa8, skyMid: 0x9aaac0, horizon: 0xd8d4cc, fog: 0xc0c4c8, zenith: 0x3a5a88, ground: 0x5a5a5a,
        sun: { color: 0xfff0d0, y: 300, r: 18, glow: 500 }, clouds: 30, cloudDark: 0xa0a8b4,
        layers: [
          { type: 'city', color: 0x8a92a0, haze: 0.6, base: -2, h: 200, windows: 0xdde4ea, lit: 0.1, tall: 1.6 },
          { type: 'city', color: 0x6a707a, haze: 0.3, base: 4, h: 130, windows: 0xc8d0d8, lit: 0.08, footA: 0.3 }] },
      hemiSky: 0xe0e6ee, hemiGround: 0x5a5a5a, hemiI: 0.8, sun: 0xfff0dc, sunI: 0.85, sunDir: [0.5, 0.8, -0.4] });
    k.groundPlane(-2, 'asphalt', 0x6a6a6a);
    // « la spirale »: every side climbs half a floor, four right-hand turns per lap, 1.5 laps round the
    // atrium where the big P stands. Lap 2 runs right above lap 1.
    var W = 14, H2 = W / 2, HS = 1.7, c = new Course(k, st);
    c.W = W;
    function level(z0, z1, pillars) {
      var t = c.top;
      [-1, 1].forEach(function (s) {
        k.solid([0.5, 1.2, z1 - z0], [s * (H2 + 0.25), t + 0.6, (z0 + z1) / 2], 0xb8b6ae, { tex: 'concrete' });
        for (var z = z0 + 1; z < z1 - 1; z += 2.6) k.deco([3.0, 0.02, 0.1], [s * (H2 - 1.5), t + 0.01, z], 0xf2f2ea, { kind: 'flat' });
        if (pillars) for (var zp = z0 + 2; zp < z1; zp += 7) k.deco([0.6, t - 0.6 + 2, 0.6], [s * (H2 + 0.25), (t - 0.6 - 2) / 2, zp], 0xc8c6c0, { tex: 'concrete' });
      });
      c.bounds(z0, z1, H2 + 0.6, { h: 10 });
    }
    function bay(side, z, col) { k.car(side * (H2 - 2.4), c.top, z, side > 0 ? -Math.PI / 2 : Math.PI / 2, col); }
    function climb(pillars) { var zr = c.z; c.ramp({ len: 8, dy: HS, w: W - 1, fence: 'jersey' }); level(zr, c.z, pillars); }
    var TURN = { invH: 5, W: W, wallTex: 'concrete', wallTint: 0xc8c6c0, tex: 'concrete', tint: 0xa8a8a4, padSpeed: 6 };
    c.startPen({ wallTex: 'concrete', wallTint: 0xc8c6c0, tex: 'asphalt', tint: 0x8a8a8a, puzzleTint: 0x2a5aa8 });
    k.sign(0, 4.0, -1.4, 'PARKING SAINT-ÉLOI — ENTRÉE', { w: 3.4, post: false, bg: '#2a5aa8' });
    // A — ground floor: entry booms snapping up ON THE BEAT, a car backing out
    var z0 = c.area(14, { W: W });
    level(z0, c.z);
    k.solid([1.2, 1.0, 5], [0, c.top + 0.5, z0 + 4], 0xd8b020, { tex: 'stripes' });
    k.boom(-H2 + 0.6, z0 + 4, c.top, 6.6, 4, 0, 1, true); k.boom(H2 - 0.6, z0 + 4, c.top, 6.6, 4, 2, -1, true);
    k.sign(0, c.top + 2.5, z0 + 3.2, 'BARRIÈRES — ELLES LÈVENT SUR LE TEMPO', { w: 3.2, post: false, bg: '#2a5aa8' });
    k.reversingCar(-H2 + 2.4, z0 + 9, z0 + 12.5, c.top, 4, 1, 0xc8231e, Math.PI / 2, true);
    bay(1, z0 + 10, 0x3a6a3a);
    k.enemy('guard', 3, c.top, z0 + 12, { leash: 6 });
    c.mark(W, 0);
    climb();
    c.turn(1, { invH: 5, W: W, wallTex: 'concrete', wallTint: 0xc8c6c0, tex: 'concrete', tint: 0xa8a8a4, pad: false });
    // B — the rocket trolleys: two shopping trolleys with a booster on a rail over the void, up half a floor
    z0 = c.area(3, { W: W }); level(z0, c.z);
    var zs = c.z, G = 12;
    [-3.2, 3.2].forEach(function (x, i) {
      k.ride([[x, c.top, zs + 1.3], [x, c.top + HS, zs + G - 1.3]], { skin: 'rocket', speed: 9, dwell: 1.6, ph: i * 2.9, color: i ? 0x2a5aa8 : 0xc8231e });
      k.deco([2.6, 0.04, 0.6], [x, c.top + 0.02, zs - 0.4], 0xffd23f, { kind: 'flat', tex: 'stripes' });
    });
    [-1, 1].forEach(function (s) { k.solid([0.5, 1.2 + HS, G], [s * (H2 + 0.25), c.top + (1.2 + HS) / 2, zs + G / 2], 0xb8b6ae, { tex: 'concrete' }); });
    k.solid([1.0, 0.3, G], [0, c.top - 0.6 + HS / 2, zs + G / 2], 0x6a6e72, { tex: 'metal', rot: [-Math.atan2(HS, G), 0, 0] });
    k.sign(0, c.top + 2.8, zs - 0.6, 'CADDIES-FUSÉES — MONTEZ !', { w: 3.4, floor: c.top, bg: '#c8231e' });
    k.addFork({ z0: zs - 6, z1: zs + G + 1, branches: [{ x: -3.2, w: 1.8, name: 'caddie rouge', bot: true, coop: false }, { x: 3.2, w: 1.8, name: 'caddie bleu', bot: true, coop: false }] });
    c.bounds(zs, zs + G, H2 + 0.6, { h: 12 });
    c.z = zs + G; c.top += HS;
    z0 = c.area(7, { W: W }); level(z0, c.z, true);
    c.mark(W, 3);
    c.turn(1, TURN);
    // C — bumper cars on level 1: they swirl across the deck, lights on the beat
    z0 = c.area(14, { W: W }); level(z0, c.z, true);
    k.bumperCars(0, z0 + 7, c.top, H2 - 0.4, 6.4, 5);
    k.sign(0, c.top + 3.0, z0 + 0.3, 'AUTO-TAMPONNEUSES', { w: 3.2, floor: c.top, bg: '#b83ae8' });
    k.powerup(0, c.top, z0 + 12);
    climb(true);
    c.turn(1, TURN);
    // D — the light slabs: the yellow ones always hold, the pink ones only on the beat
    z0 = c.area(3, { W: W }); level(z0, c.z, true);
    zs = c.z;
    c.beatBridge({ n: 7, tw: 5, td: 2.0, gap: 0.5, solidA: true, sign: 'DALLES LUMINEUSES', colA: 0xffd23f, colB: 0xff3ae0 });
    [-1, 1].forEach(function (s) { k.solid([0.5, 1.2, c.z - zs], [s * (H2 + 0.25), c.top + 0.6, (zs + c.z) / 2], 0xb8b6ae, { tex: 'concrete' }); });
    c.bounds(zs, c.z, H2 + 0.6, { h: 12 });
    z0 = c.area(3, { W: W }); level(z0, c.z, true);
    c.mark(W, -3);
    climb(true);
    c.turn(1, TURN);
    // A' — level 2, right above the entry: the bonus shelf (optional co-op / betrayal), more booms
    z0 = c.z;
    c.bonusSpur({ id: 'parking-bonus', w: W, side: -1, sign: 'PLACES RÉSERVÉES — BONUS', tex: 'metal', padTex: 'concrete', padTint: 0xa8a8a4 });
    level(z0, c.z, true);
    z0 = c.area(4, { W: W }); level(z0, c.z, true);
    k.boom(-H2 + 0.6, z0 + 2, c.top, 7.6, 4, 1, 1, true); k.boom(H2 - 0.6, z0 + 2, c.top, 7.6, 4, 3, -1, true);
    k.solid([0.8, 1.0, 0.8], [0, c.top + 0.5, z0 + 2], 0xd8b020, { tex: 'stripes' });
    climb(true);
    c.turn(1, TURN);
    // E — FINALE on the roof: cars dashing across on the beat, then the finish under the big P
    z0 = c.area(12, { W: W }); level(z0, c.z, true);
    [[z0 + 3, 0, 0xc8231e], [z0 + 7.5, 2, 0x2a5aa8], [z0 + 11, 1, 0xe8e4dc]].forEach(function (q, i) {
      var b = [0, c.top + 0.75, q[0]], P = k.bt(4), ph = k.bt(q[1]), L = W + 8;
      var m = k.kin([{ size: [4.2, 1.0, 1.9], off: [0, 0, 0], color: q[2], tex: 'metal' }, { size: [2.2, 0.6, 1.6], off: [-0.3, 0.75, 0], color: 0x1a2028, nobody: true }], b);
      m.fn = fPath(k.C, function (t) { var u = pmod(t + ph, P) / P, e = u < 0.5 ? 0 : u < 0.75 ? (u - 0.5) / 0.25 : 1; e = e * e * (3 - 2 * e); return [(i % 2 ? 1 : -1) * (-H2 - 4 + L * e), b[1], q[0], 0, 0, 0]; });
    });
    k.enemy('pigeon', -4, c.top, z0 + 6);
    c.finish({ w: W, len: 14, fence: 'jersey', tex: 'concrete', tint: 0xa8a8a4 });
    level(c.z - 14, c.z, true);
    // landmark: the big lit P on its mast in the middle of the spiral (frame flashing on the beat)
    var wps = k.route.filter(function (g) { return g.wp; }).slice(0, 4), px = 0, pz = 0;
    wps.forEach(function (g) { px += g.x / 4; pz += g.z / 4; });
    k.setXf(0, 0, 0);
    k.deco([1.6, 34, 1.6], [px, 15, pz], 0x3a3e42, { tex: 'metal', kind: 'far' });
    [0, Math.PI / 2].forEach(function (ry) {
      k.deco([7, 7, 0.6], [px, 33, pz], 0x2a6ae0, { kind: 'lit', rot: [0, ry, 0] });
    });
    k.sign(px, 33, pz - 0.35, 'P', { w: 6.6, post: false, bg: '#2a6ae0', rotY: Math.PI });
    k.sign(px, 33, pz + 0.35, 'P', { w: 6.6, post: false, bg: '#2a6ae0', rotY: 0 });
    k.beatLights('pFrame', [{ s: [7.4, 0.3, 0.8], p: [px, 36.7, pz] }, { s: [7.4, 0.3, 0.8], p: [px, 29.3, pz] }], 0xffffff, 1, 0);
    k.city(10, { y0: -2, hmin: 10, hvar: 26, tint: 0xd0ccc4 });
    return k.instance(c.spawn, c.finishBox, st.killY, { startGate: c.startGate, puzzleArea: c.puzzleArea });
  }

  // LA PLAGE — « les vagues »: a summer beach; waves run up the sand and pull back (jump them),
  // beach huts, the channel bridge (co-op), the jetty in the spray, finale down the water slide.
  function buildPlage(ctx) {
    var k = new Kit(ctx, { length: 175, bpm: 124 });
    var st = { floor: { tex: 'gravel', tint: 0xf0dca8 }, base: { tex: 'concrete', tint: 0xb8ac90, bottom: -3 }, fence: 'wood', truss: 0x2a8ab8, killY: -2.3 };
    k.env({ seed: 83, fogNear: 80, fogFar: 300,
      pano: { skyTop: 0x3a7ac8, skyMid: 0x8ab8e0, horizon: 0xe0ecf0, fog: 0xd0e0ea, zenith: 0x2a5aa8, ground: 0x5a8aa8,
        sun: { color: 0xfff4d8, y: 380, r: 26, glow: 600 }, clouds: 14, cloudDark: 0xc0ccd8, waterGlint: true,
        layers: [
          { type: 'hills', color: 0x8aa0a8, haze: 0.6, base: -2, h: 60 },
          { type: 'city', color: 0xc8c0b0, haze: 0.45, base: 0, h: 70, windows: 0xe0e8f0, lit: 0.05, footA: 0.3 }] },
      hemiSky: 0xe8f2fa, hemiGround: 0xc8b890, hemiI: 0.85, sun: 0xfff4e0, sunI: 1.0, sunDir: [-0.3, 0.8, -0.5] });
    k.water(-2.6, 0x6aa8c8);
    var W = 16, H2 = W / 2, top = 0, BT = -1.4, c = new Course(k, st);
    c.W = W;
    function hut(x, z, col) { k.solid([2.2, 2.4, 2.0], [x, c.top + 1.2, z], col, { tex: 'planks' }); k.deco([2.5, 0.25, 2.3], [x, c.top + 2.5, z], 0xf2f2ea); }
    function parasol(x, z, col) { k.deco([0.08, 2.2, 0.08], [x, c.top + 1.1, z], 0xe8e4dc); k.deco([2.4, 0.15, 2.4], [x, c.top + 2.2, z], col, { tex: 'stripes' }); }
    function wave(xs, xl, z, d, beats, ph) { return k.wave(xs, xl, z, d, c.top, k.bt(beats), k.bt(ph)); }
    var SAND = { W: W, tex: 'gravel', tint: 0xf0dca8, wallTex: 'concrete', wallTint: 0xe8e0d0, wallH: 0.8 };
    c.startPen({ wallTex: 'concrete', wallTint: 0xf2ece0, tex: 'concrete', tint: 0xe8e0d0, puzzleTint: 0x2a8ab8 });
    k.sign(0, 4.0, -1.4, 'PLAGE DES MOUETTES — BAIGNADE SURVEILLÉE', { w: 3.6, post: false, bg: '#2a8ab8' });
    // A — the promenade on the seawall: beach huts, ice-cream bike, then the steps down to the sand
    var z0 = c.area(12, { W: W, tex: 'concrete', tint: 0xe8e0d0 });
    k.railing(-H2 + 0.1, z0, c.z, top, 0x2a8ab8);
    [[5.2, 0x2a8ab8], [5.2, 0xe8631c]].forEach(function (q, i) { hut(q[0], z0 + 3 + i * 5, q[1]); });
    k.walker(-4, z0 + 2, -4, z0 + 11, top, 7, 0, { shirt: 0xf2f2ea, hat: 0xe8c020 });
    c.bounds(z0, c.z, H2, { h: 10 });
    c.ramp({ len: 6, dy: BT - top, w: W, tex: 'concrete', tint: 0xe8e0d0, fence: 'wood' });
    // B — the beach: waves run in from the sea ON THE BEAT (every 2 bars), the dry sand is crowded
    z0 = c.area(20, { W: W });
    for (var wv = 0; wv < 3; wv++) wave(-H2 - 3, 1.5, z0 + 3.5 + wv * 6.5, 5.6, 8, wv * 2);
    parasol(5.5, z0 + 6, 0xe8631c); parasol(6.5, z0 + 15, 0x2a8ab8);
    k.solid([1.6, 0.3, 0.8], [5.6, c.top + 0.15, z0 + 8], 0xe8e4dc, { tex: 'planks' });
    k.enemy('gull', 4, c.top, z0 + 12);
    k.sign(-2, c.top + 2.4, z0 + 1, 'ATTENTION AUX VAGUES — SAUTEZ SUR LE TEMPO !', { w: 3.0, floor: c.top, bg: '#c8231e' });
    k.powerup(-6, c.top, z0 + 14);
    c.turn(1, SAND);
    // B2 — the beach goes on along the bay: more waves, then the rocks and the lifeguard chair
    z0 = c.area(16, { W: W });
    for (wv = 0; wv < 2; wv++) wave(-H2 - 3, 2, z0 + 4 + wv * 7, 6, 8, 1 + wv * 3);
    k.walker(5, z0 + 2, 7, z0 + 14, c.top, 9, 2, { shirt: 0xe8631c });
    k.boostPad(4, z0 + 8, c.top, 3.4, 4, 7);
    c.mark(W, 3);
    z0 = c.area(20, { W: W });
    [[-6, 3, 1.0], [-1.5, 6, 0.8], [3, 4, 1.2], [-4, 11, 1.1], [1.5, 13, 0.9], [6, 9, 0.7], [-1, 17, 1.0], [5, 16, 1.2]].forEach(function (r) { k.solid([2.6, r[2], 2.4], [r[0], c.top + r[2] / 2, z0 + r[1]], 0x7a7468, { tex: 'concrete' }); });
    for (var wr = 0; wr < 3; wr++) wave(-H2 - 3, 4, z0 + 4 + wr * 6.5, 5.5, 8, wr * 2 + 1);
    k.solid([1.6, 3.0, 1.6], [6, c.top + 1.5, z0 + 19], 0xe8e4dc, { tex: 'planks' }); k.deco([2, 0.2, 2], [6, c.top + 4.4, z0 + 19], 0xc8231e);
    k.ladder(6, z0 + 17.65, c.top, c.top + 3.0, 0, 0.6);
    k.powerup(6, c.top + 3.0, z0 + 19);
    k.enemy('gull', 6, c.top, z0 + 10);
    c.turn(-1, { W: W, tex: 'gravel', tint: 0xf0dca8, wallTex: 'concrete', wallTint: 0xe8e0d0, wallH: 0.8, pad: false });
    // C — the channel: the little cable car (two cabins shuttling over the water)
    z0 = c.area(4, { W: W });
    var zs = c.z, G = 18;
    [-3.2, 3.2].forEach(function (x, i) {
      k.ride([[x, c.top, zs + 1.5], [x, c.top + 2.4, zs + G / 2], [x, c.top, zs + G - 1.5]], { skin: 'cabin', speed: 7, dwell: 1.8, ph: i * 3.4, color: i ? 0xe8631c : 0x2a8ab8, face: false });
      [zs - 0.6, zs + G + 0.6].forEach(function (zz) { k.deco([0.5, 7.5, 0.5], [x, c.top + 3.75, zz], 0xe8e4dc, { tex: 'metal' }); });
    });
    k.sign(0, c.top + 3.2, zs - 1.2, 'TÉLÉCABINE DU CHENAL — MONTEZ À BORD', { w: 3.6, floor: c.top, bg: '#2a8ab8' });
    k.addFork({ z0: zs - 6, z1: zs + G + 1, branches: [{ x: -3.2, w: 2.4, name: 'cabine bleue', bot: true, coop: false }, { x: 3.2, w: 2.4, name: 'cabine orange', bot: true, coop: false }] });
    k.deco([3.0, 1.2, 6], [9, -2.4, zs + 6], 0xe8e4dc, { tex: 'planks' });
    c.z = zs + G;
    // D — the jetty: spray waves wash over the left half, fishermen and bollards, the bonus pier (co-op)
    var JW = 8;
    z0 = c.area(4, { W: JW, tex: 'planks', tint: 0xb89a74, base: { tex: 'planks', tint: 0x6a5a48, bottom: -3 } });
    c.mark(JW, -2);
    c.bonusSpur({ id: 'plage-ponton', w: JW, side: 1, sign: 'PONTON BONUS', tex: 'planks', padTex: 'planks', padTint: 0xb89a74 });
    z0 = c.area(20, { W: JW, tex: 'planks', tint: 0xb89a74, base: { tex: 'planks', tint: 0x6a5a48, bottom: -3 } });
    for (var jw = 0; jw < 3; jw++) wave(-JW / 2 - 4, -0.2, z0 + 4 + jw * 6, 5, 4, jw);
    [[3.2, z0 + 6], [3.4, z0 + 14]].forEach(function (q) { k.solid([0.6, 0.7, 0.6], [q[0], c.top + 0.35, q[1]], 0x2a2a2e, { tex: 'metal' }); });
    k.walker(2.6, z0 + 3, 2.6, z0 + 18, c.top, 10, 1, { shirt: 0x3a6a3a, hat: 0xe8c020 });
    k.beatSweeper(0, z0 + 11, c.top, JW / 2 - 0.5, -1, 0.5, 0xe8631c); // no railing any more: the sweeper and the spray can push you into the sea
    k.enemy('gull', 1, c.top, z0 + 10);
    c.turn(1, { W: JW, tex: 'planks', tint: 0xb89a74, wallTex: 'planks', wallTint: 0xe8e4dc, wallH: 1.0 });
    // E — FINALE: up the lifeguard steps, down the water slide (slippery), splash into the finish
    c.area(3, { W: JW, tex: 'planks', tint: 0xb89a74, base: { tex: 'planks', tint: 0x6a5a48, bottom: -3 } });
    [-1, 1].forEach(function (s) { k.solid([0.3, 1.2, 3], [s * (JW / 2 - 0.15), c.top + 0.6, c.z - 1.5], 0xe8e4dc, { tex: 'planks' }); });
    k.solid([JW / 2 - 3, 1.2, 0.3], [-(JW / 4 + 1.5), c.top + 0.6, c.z - 0.15], 0xe8e4dc, { tex: 'planks' });
    k.solid([JW / 2 - 3, 1.2, 0.3], [JW / 4 + 1.5, c.top + 0.6, c.z - 0.15], 0xe8e4dc, { tex: 'planks' });
    zs = c.z; var SH = 5;
    c.ramp({ len: 10, dy: SH, w: 6, tex: 'planks', tint: 0xe8e4dc, fence: 'wood' });
    c.slab(-4.9, zs, c.z + 0.6, 3.6, c.top - SH, { tex: 'planks', tint: 0xb89a74, base: { tex: 'planks', tint: 0x6a5a48, bottom: -3 } });
    k.solid([2.4, SH, 2.0], [-4.4, c.top - SH / 2, c.z + 1.5], 0xe8e4dc, { tex: 'planks' }); k.ladder(-4.4, c.z - 0.05, c.top - SH, c.top, 0, 0.6);
    k.solid([2.4, 0.2, 2.6], [-4.4, c.top - 0.1, c.z + 1.5], 0xe8e4dc, { tex: 'planks' });
    c.slab(0, c.z, c.z + 3, 6, c.top, { tex: 'planks', tint: 0xe8e4dc }); c.fences(c.z, c.z + 3, 6, c.top, 'wood'); c.z += 3;
    k.ramp(0, c.z, c.top, c.z + 16, c.top - SH, 4, 0x2aa8e8, { mat: 'ice', th: 0.4 });
    [-1, 1].forEach(function (s) { k.solid([0.3, 2.6, 16.4], [s * 2.15, c.top - SH / 2 + 1.2, c.z + 8], 0xe8631c, { rot: [Math.atan2(SH, 16), 0, 0] }); });
    k.deco([4, 3, 16], [0, c.top - SH / 2 - 1.8, c.z + 8], 0xe8e4dc, { tex: 'planks', kind: 'far' });
    k.beatLights('slide', [0, 1, 2, 3].map(function (i) { return { s: [4.6, 0.15, 0.3], p: [0, c.top - SH * (i + 0.5) / 4 + 2.8, c.z + 2 + i * 4], r: [Math.atan2(SH, 16), 0, 0] }; }), 0x3af0ff, 1, 0);
    c.z += 16; c.top -= SH;
    k.sign(0, c.top + SH + 2.6, zs + 13.5, 'LE GRAND TOBOGGAN', { w: 3.4, post: false, bg: '#2aa8e8' });
    c.boost(4, { w: 16, fence: 'none', tex: 'gravel', tint: 0xf0dca8, speed: 6 });
    c.finish({ w: 16, len: 14, fence: 'none', tex: 'gravel', tint: 0xf0dca8, base: { tex: 'planks', tint: 0x6a5a48, bottom: -3 } });
    // landmark: the lifeguard tower and the jetty pavilion with its flags
    var lx = -16, lz = zs + 4;
    k.deco([3, 9, 3], [lx, top + 3, lz], 0xe8e4dc, { tex: 'planks', kind: 'far' }); k.deco([4, 2.6, 4], [lx, top + 8.8, lz], 0xc8231e, { kind: 'far' }); k.deco([0.12, 5, 0.12], [lx, top + 12.6, lz], 0xe8e4dc);
    k.deco([1.8, 1.0, 0.05], [lx + 0.95, top + 14.5, lz], 0xe8c020, { kind: 'far' });
    var pvz = c.z + 10;
    k.deco([22, 7, 12], [0, top + 2, pvz], 0xf2ece0, { tex: 'facadeDay', kind: 'far' });
    k.deco([10, 5, 8], [0, top + 8, pvz], 0x2a8ab8, { kind: 'far' });
    for (var f = 0; f < 5; f++) { k.deco([0.1, 6, 0.1], [-8 + f * 4, top + 9, pvz - 6], 0xe8e4dc); k.deco([1.4, 0.9, 0.05], [-7.3 + f * 4, top + 11.4, pvz - 6], [0xc8231e, 0x2a8ab8, 0xe8c020, 0x2a8a5a, 0xe8631c][f]); }
    k.beatLights('pavilion', [{ s: [22.4, 0.3, 0.3], p: [0, top + 5.6, pvz - 6.1] }], 0xffd23f, 1, 0);
    k.city(7, { y0: -2, hmin: 6, hvar: 14, tint: 0xf2ece0, margin: 20 });
    return k.instance(c.spawn, c.finishBox, st.killY, { startGate: c.startGate, puzzleArea: c.puzzleArea });
  }

  window.Levels = [
    { id: 'parc', bpm: 126, name: 'Le Parc', description: "Le jardin des Grandes Eaux en lacets : jets d'eau et arroseurs sur le tempo, tyrolienne et nénuphars sur le canal, petit train, accrobranche, grande roue au bout.", build: buildPark, size: 'grande' },
    { id: 'chantier', bpm: 128, name: 'Le Chantier', description: "La valse des grues en lacets : charges qui balancent en rythme, battage de pieux sur le tempo, catapulte par-dessus la palissade, wagonnets dans la fouille, grues géantes.", build: buildSite, size: 'grande' },
    { id: 'docks', bpm: 124, name: 'Les Docks', description: "La marée en zigzag le long des quais : canon à mousses par-dessus la douane, pont tournant et rideaux d'entrepôt sur le tempo, portique à conteneur, phare au bout.", build: buildDocks, size: 'grande' },
    { id: 'toits', bpm: 130, name: 'Les Toits', description: "Les rafales en zigzag sur les toits : coups de vent sur le tempo, nacelles de laveur de vitres au-dessus du boulevard, trampolines par-dessus la ruelle, bar disco, tour de l'horloge.", build: buildRoofs, size: 'grande' },
    { id: 'rue', bpm: 132, name: 'La Rue', description: "L'heure de pointe en zigzag : feux et guirlandes sur le tempo, trams, bus et scooters aux carrefours, voyage sur le toit du tram, grande échelle des pompiers, métro, le théâtre au bout.", build: buildRue, size: 'grande' },
    { id: 'laverie', bpm: 130, name: 'La Laverie', size: 'petite', description: 'La laverie de nuit, au tempo : chariots et presses à repasser sur le beat, tambours qui tournent, tapis express, toboggan à linge, séchoir géant.', build: buildLaverie },
    { id: 'parking', bpm: 128, name: 'Le Parking', size: 'petite', description: 'La spirale : on monte le parking en tournant autour du grand P — barrières sur le tempo, caddies-fusées, auto-tamponneuses, dalles lumineuses, toit.', build: buildParking },
    { id: 'plage', bpm: 124, name: 'La Plage', size: 'petite', description: 'Plage en été : les vagues arrivent sur le tempo, la baie en zigzag, télécabine au-dessus du chenal, jetée sous les embruns, grand toboggan final.', build: buildPlage }
  ];

  // ==================================================================
  // ARENA — Le Ring (parking lot boxing ring at night)
  // ==================================================================
  function buildRing(ctx) {
    var k = new Kit(ctx, { length: 0 });
    var T = k.T;
    k.env({ seed: 66, fogNear: 30, fogFar: 160,
      pano: { skyTop: 0x0e1428, skyMid: 0x1e2440, horizon: 0x5a4650, fog: 0x2e2a36, zenith: 0x060a16, ground: 0x18181c,
        sun: { color: 0xd0d8ff, y: 180, r: 12, glow: 220, disk: 0xeef0ff }, stars: 300, clouds: 6, cloudLight: 0x6a5a6a, cloudDark: 0x2a2a36,
        layers: [
          { type: 'city', color: 0x22263a, haze: 0.35, base: -2, h: 260, windows: 0xffd080, lit: 0.3, tall: 1.2 },
          { type: 'city', color: 0x14161e, haze: 0.12, base: 14, h: 170, windows: 0xffc070, lit: 0.4, wmin: 50, wmax: 140, footA: 0.25 }] },
      hemiSky: 0x5a6a90, hemiGround: 0x202028, hemiI: 0.5, sun: 0xc8d4ff, sunI: 0.45, sunDir: [0.4, 1, -0.3], ambient: 0x3a3a50, ambientI: 0.3 });
    var RH = 4.5, RT = 1.0; // ring half size, ring floor top
    // parking lot
    k.solid([40, 1, 40], [0, -0.5, 0], 0xffffff, { tex: 'asphalt' });
    for (var p = -16; p <= 16; p += 3) { k.deco([0.12, 0.02, 5], [p, 0.01, 15.5], 0xe8e8e0); k.deco([0.12, 0.02, 5], [p, 0.01, -15.5], 0xe8e8e0); }
    // ring: platform, apron skirt, canvas
    k.solid([2 * RH + 0.6, RT, 2 * RH + 0.6], [0, RT / 2, 0], 0x1c2a4a, { tex: 'corrugated' });
    var cv = document.createElement('canvas'); cv.width = cv.height = 512;
    var g = cv.getContext('2d');
    g.fillStyle = '#2a4a7a'; g.fillRect(0, 0, 512, 512);
    var rr = mulberry32(5);
    speckle(g, 512, rr, 6000, 0.2, 0.08, 2);
    blotches(g, 512, rr, 10, 0x102040, 0.3, 30, 120);
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 10; g.beginPath(); g.arc(256, 256, 110, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = 'bold 64px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LE RING', 256, 256);
    g.fillStyle = '#c8231e'; g.fillRect(0, 0, 36, 36); g.fillRect(476, 476, 36, 36);
    var ctex = new T.CanvasTexture(cv); k.textures.push(ctex);
    var cmat = new T.MeshLambertMaterial({ map: ctex }); k.matCache.canvas = cmat;
    var cg = new T.PlaneGeometry(2 * RH, 2 * RH); k.geoCache.canvas = cg;
    var cm = new T.Mesh(cg, cmat); cm.rotation.x = -Math.PI / 2; cm.position.set(0, RT + 0.012, 0); // text reads from the side-view camera at z=+8 cm.receiveShadow = true; cm.userData.noCamBlock = true;
    k.root.add(cm);
    // corner posts + ropes (collision: low walls ~0.9 m above the canvas)
    var postCols = [0xc8231e, 0xe8e8e0, 0x2a5aa8, 0xe8e8e0];
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (s, i) {
      // front side (+z, towards the side-view fight camera at z=+8) is tagged noCamBlock ('flat')
      var fk = s[1] > 0 ? 'flat' : undefined;
      k.solid([0.3, 1.6, 0.3], [s[0] * RH, RT + 0.8, s[1] * RH], postCols[i], { tex: 'metal', kind: fk });
      k.deco([0.38, 1.0, 0.38], [s[0] * RH, RT + 0.9, s[1] * RH], postCols[i], { kind: fk });
    });
    var ropeH = 0.9;
    [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(function (s) {
      var horiz = s[0] === 0;
      var size = horiz ? [2 * RH, ropeH, 0.2] : [0.2, ropeH, 2 * RH];
      k.solid(size, [s[0] * RH, RT + ropeH / 2, s[1] * RH], 0, { invisible: true });
      [0.35, 0.65, 0.95].forEach(function (h, j) {
        var rs = horiz ? [2 * RH, 0.06, 0.06] : [0.06, 0.06, 2 * RH];
        k.deco(rs, [s[0] * RH, RT + h, s[1] * RH], j === 1 ? 0xe8e8e0 : 0xc8231e, { kind: s[1] > 0 ? 'flat' : undefined });
      });
    });
    // spectator fence (square, half 8) and outer walls (half 14)
    var FH = 8, OH = 14;
    [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(function (s) {
      var horiz = s[0] === 0;
      var x = s[0] * FH, z = s[1] * FH;
      k.solid(horiz ? [2 * FH + 0.3, 1.3, 0.3] : [0.3, 1.3, 2 * FH + 0.3], [x, 0.65, z], 0, { invisible: true });
      var fk = s[1] > 0 ? 'flat' : undefined;
      for (var t = -FH; t <= FH; t += 2) k.deco([0.1, 1.3, 0.1], [horiz ? t : x, 0.65, horiz ? z : t], 0x8a9096, { tex: 'metal', kind: fk });
      k.deco(horiz ? [2 * FH, 0.08, 0.08] : [0.08, 0.08, 2 * FH], [x, 1.28, z], 0xd8b020, { kind: fk });
      k.deco(horiz ? [2 * FH, 0.06, 0.06] : [0.06, 0.06, 2 * FH], [x, 0.7, z], 0x8a9096, { tex: 'metal', kind: fk });
      // outer walls with graffiti
      var ox = s[0] * OH, oz = s[1] * OH;
      k.solid(horiz ? [2 * OH + 0.6, 4, 0.6] : [0.6, 4, 2 * OH + 0.6], [ox, 2, oz], 0xffffff, { tex: horiz ? 'brick' : 'concrete', kind: fk });
      var ry = horiz ? (s[1] < 0 ? 0 : Math.PI) : -s[0] * Math.PI / 2;
      for (var gi = -1; gi <= 1; gi += 2) {
        var off = gi * 6;
        k.decal(horiz ? off : ox - s[0] * 0.32, 2.2, horiz ? oz - s[1] * 0.32 : off, 5, ry);
      }
    });
    // floodlight towers at the corners + spot lights
    [[-1, -1], [1, 1], [1, -1], [-1, 1]].forEach(function (s, i) {
      var x = s[0] * 12.5, z = s[1] * 12.5;
      k.deco([0.4, 9, 0.4], [x, 4.5, z], 0x4a4e52, { tex: 'metal' });
      k.deco([1.6, 0.9, 0.5], [x - s[0] * 0.2, 9.1, z - s[1] * 0.2], 0x2a2a2e, { rot: [0, Math.atan2(s[0], s[1]), 0] });
      k.deco([1.3, 0.6, 0.1], [x - s[0] * 0.45, 9.1, z - s[1] * 0.45], 0xfff4d8, { kind: 'lit', rot: [0, Math.atan2(s[0], s[1]), 0] });
      if (i < 2) {
        var sp = new T.SpotLight(0xfff0d8, 1.1, 40, 0.55, 0.5, 1.2);
        sp.position.set(x, 9, z); sp.target.position.set(0, RT, 0);
        k.root.add(sp); k.root.add(sp.target);
      }
    });
    // benches/crates for the crowd, parked cars outside
    for (var b = 0; b < 8; b++) { var a = b / 8 * TAU + 0.3; k.deco([1.2, 1.0, 1.2], [Math.cos(a) * 12, 0.5, Math.sin(a) * 12], 0xffffff, { tex: 'crate', kind: Math.sin(a) > 0 ? 'flat' : undefined }); }
    for (var cz = -1; cz <= 1; cz += 2) for (var ci = 0; ci < 4; ci++) {
      var cxp = -9 + ci * 6;
      k.deco([1.9, 0.8, 4.2], [cxp, 0.6, cz * 22], [0x6a2a2a, 0x2a3a5a, 0x8a8a8a, 0x2a2a2a][ci], { kind: 'far', tex: 'metal' });
      k.deco([1.7, 0.6, 2.2], [cxp, 1.3, cz * 22 + 0.2], 0x1a2028, { kind: 'far' });
    }
    for (var i2 = 0; i2 < 10; i2++) { var sd = i2 % 2 ? 1 : -1; k.building(sd * (40 + k.rng() * 20), -40 + i2 * 9, 14, 14, 0, 18 + k.rng() * 30, true); }
    k.groundPlane(-0.05, 'asphalt', 0x5a5a60, 400);
    var spect = [], yawTo = function (x, z) { return Math.atan2(-x, -z); };
    [[0, -10.5], [10.5, 0], [0, 10.5], [-10.5, 0]].forEach(function (p) { spect.push({ x: p[0], y: 0, z: p[1], yaw: yawTo(p[0], p[1]) }); });
    var inst = k.instance({ x: 0, y: RT, z: 0 }, null, -5, {
      fighters: [{ x: -1.5, y: RT, z: 0, yaw: Math.PI / 2 }, { x: 1.5, y: RT, z: 0, yaw: -Math.PI / 2 }],
      spectators: spect,
      center: { x: 0, y: RT, z: 0 },
      ringHalf: RH,
      ringTop: RT,
      outY: RT + 0.5
    });
    delete inst.finish; inst.checkpoints = []; inst.powerups = [];
    return inst;
  }
  window.Arenas = { ring: { id: 'ring', name: 'Le Ring', description: 'Parking de nuit, un ring, deux poings.', build: buildRing } };

  // exposed for tests / tooling
  window.LevelKit = { keyed: keyed, pmod: pmod, paintPanorama: paintPanorama, Kit: Kit, Course: Course, fSwing: fSwing, fPath: fPath, fKeyed: fKeyed, fSpin: fSpin, mixHex: mixHex, TAU: TAU };
})();
