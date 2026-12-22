// Ville Sim — la régie : la caméra va d'elle-même là où il se passe quelque chose. On regarde, on ne touche à rien.
(function () {
  'use strict';
  var VS = window.VS, W = VS.W, S = VS.S, C = VS.city, H = C.horde, pick = VS.pick, clamp = VS.clamp, dist = VS.dist, TAU = Math.PI * 2;
  var G = VS.regie = { on: true, idle: 99, cur: null, t: 0, hold: 0, lastX: 0 }, view = null, next = 0, notes = [], seen = {}, drift = 0.05, slow = 0;
  G.touch = function () { G.idle = 0; G.cur = null; };
  G.active = function () { return G.on && G.idle > 12 && !VS.view.follow; };
  // une carte qui montre un lieu y attire la caméra quelques secondes
  VS.onCard = function (kick, at, tone) { if (!at) return; notes.push({ at: at, w: { red: 74, violet: 66, blue: 60, rose: 40, grey: 46 }[tone] || 44, t: S.t, n: kick }); if (notes.length > 6) notes.shift(); };
  function mid(l) { var x = 0, z = 0; l.forEach(function (e) { x += e.x; z += e.z; }); return { x: x / l.length, z: z / l.length }; }
  function spread(l, c) { return l.reduce(function (m, e) { return Math.max(m, dist(e, c)); }, 0); }
  // là où les corps sont le plus serrés
  function core(l, r) { var best = l[0], bn = -1; l.forEach(function (e) { var n = 0; l.forEach(function (o) { if (dist(e, o) < r) n++; }); if (n > bn) { bn = n; best = e; } }); return l.filter(function (o) { return dist(best, o) < r; }); }
  function L(k, w, get, d, pitch, cool) { return { k: k, w: w, get: get, d: d, pitch: pitch || 0.62, cool: cool || 0 }; }
  function group(k, w, l, d, p) { return L(k, w, function () { var a = l.filter(function (e) { return !e.dead && !e.gone && !e.away; }); return a.length ? mid(core(a, 13)) : null; }, d, p); }
  function one(k, w, e, d, p, cool) { return L(k, w, function () { return e.dead || e.gone || e.away ? null : e; }, d, p, cool); }
  function options() {
    var o = [], al = C.alive(), R = VS.realms, live = S.mobs.filter(function (m) { return !m.dead && !m.gone; });
    live.forEach(function (m) { if (m.boss || m.k === 'abomination') o.push(one('boss' + m.name + m.k, 95, m, 24, 0.55)); });
    R.wars.forEach(function (w, i) { if (w.ph === 'bataille') o.push(group('bat' + i + w.n, 90, w.party.concat(w.guard || []), 19, 0.55)); else if (w.ph === 'marche') o.push(group('mar' + i + w.n, 58, w.party, 17, 0.5)); });
    var hot = al.filter(function (p) { return p.task && p.task.k === 'defend' && p.anim && p.anim.combat; }), near = live.filter(function (m) { return m.mode === 'wave'; });
    if (C.wave && near.length) { var ct = near.filter(function (m) { return al.some(function (p) { return dist(p, m) < 9; }); }); o.push(group('vague', 80, ct.length ? ct : near, ct.length ? 21 : 27, 0.6)); } else if (hot.length) o.push(group('rixe' + hot[0].id, 64, hot, 15, 0.5));
    al.forEach(function (p) { var k = p.task && p.task.k; if (k === 'mutation') o.push(one('mut' + p.id, 85, p, 11, 0.42)); else if (k === 'fuite') o.push(one('fui' + p.id, 70, p, 15, 0.5)); else if (k === 'rampage') o.push(one('ram' + p.id, 78, p, 14, 0.5)); else if (k === 'raid' && !o.raid) { o.raid = 1; o.push(group('raid', 66, al.filter(function (q) { return q.task && q.task.k === 'raid'; }), 18, 0.52)); } else if (k === 'funeral' && !o.fun) { o.fun = 1; o.push(L('deuil', 58, function () { return p.task && p.task.k === 'funeral' ? { x: p.task.fx, z: p.task.fz + 1.5 } : null; }, 13, 0.5)); } else if (k === 'party' && !o.fete) { o.fete = 1; o.push(L('fete', 50, function () { return W.FIRE; }, 18, 0.55, 40)); } else if (k === 'scene') o.push(one('sc' + p.id, 48, p, 11, 0.42, 60)); else if (k === 'brawl') o.push(one('br' + p.id, 42, p, 11, 0.45, 40)); });
    R.clans.forEach(function (c) { if (!c.arrived) o.push(group('exode' + c.id, 72, c.units, 15, 0.45)); else { o.push(one('chef' + c.id, 22, c.chief, 13, 0.5, 70)); o.push(L('camp' + c.id, 21, function () { return c.fallen ? null : { x: c.x, z: c.z }; }, 25, 0.62, 80)); } });
    if (R.emb) o.push(one('emb' + R.emb.t0, R.emb.on ? 60 : 30, R.emb.who, R.emb.on ? 10 : 14, 0.44)); var pr = C.praying(); if (pr.length > 1) o.push(L('priere', 68, function () { return C.praying().length ? { x: VS.EYE.x, z: VS.EYE.z + 2.6 } : null; }, 17, 0.72, 60));
    var du = H.cits.filter(function (m) { return m.duel; })[0]; if (du) o.push(one('duel', 56, du, 15, 0.5)); S.allies.forEach(function (a) { if (a.mode === 'fuit' || a.mode === 'attend') o.push(one('asile' + a.name, 60, a, 13, 0.48)); });
    notes = notes.filter(function (n) { return S.t - n.t < 16 && !n.at.gone; }); notes.forEach(function (n) { o.push(L('n' + n.t + n.n, n.w, function () { return n.at.gone ? null : n.at; }, 17, 0.56)); });
    // rien de grave : la vie ordinaire
    C.sites.slice(0, 2).forEach(function (s) { o.push(L('ch' + s.name + s.x, 20, function () { return s; }, 15 + Math.max(s.w || 6, s.d || 6) * 0.7, 0.55, 90)); }); if (C.mayor) o.push(one('maire', 19, C.mayor, 12, 0.48, 80)); if (H.tyran) o.push(one('tyran', 21, H.tyran, 17, 0.5, 90)); if (!H.fallen && H.cits.length) o.push(one('cit' + (S.t / 60 | 0), 17, H.cits[(S.t / 60 | 0) % H.cits.length], 14, 0.46, 60));
    if (S.kids.length) o.push(one('kid' + (S.t / 50 | 0), 18, S.kids[(S.t / 50 | 0) % S.kids.length], 10, 0.45, 70)); var bu = al.filter(function (p) { return !p.away; }); if (bu.length) { var b = bu[(S.t / 11 | 0) % bu.length]; o.push(one('hab' + b.id, 15 + (b.task && ['talk', 'gather', 'hunt'].indexOf(b.task.k) >= 0 ? 4 : 0), b, 11 + b.id % 4, 0.46, 120)); } if (C.eyeDone() > 0.4) o.push(L('oeil', 14, function () { return VS.EYE; }, 24, 1.25, 260));
    return o.filter(function (q) { return !(q.cool && S.t < (seen[q.k] || 0)); });
  }
  function choose(o) { var b = null, bw = -1; o.forEach(function (q) { var p = q.get(); if (!p) return; var w = q.w - (G.cur && q.k !== G.cur.k ? Math.min(6, dist(p, VS.view) * 0.05) : 0); if (w > bw) { bw = w; b = q; } }); return b; }
  function go(q) {
    var p = q.get(), v = VS.view, far = G.cur ? dist(p, v) : 0; if (G.cur && G.cur.cool) seen[G.cur.k] = S.t + G.cur.cool; G.cur = q; G.t = 0; G.hold = q.w > 40 ? 8 : 10 + (q.k.length % 3) * 1.6; drift = (Math.random() < 0.5 ? -1 : 1) * (q.w > 60 ? 0.045 : 0.03); G.far = Math.min(1, far / 60);
    G.yaw = VS.clearAngle(p.x, p.z, q.d * 0.8, q.d * Math.sin(q.pitch), v.yaw + drift * 6);
  }
  // rend vrai quand la régie tient la caméra
  G.step = function (dt) {
    G.idle += dt; view = VS.view; if (!G.active()) { G.cur = null; return false; } G.t += dt; next -= dt; var p = G.cur && G.cur.get();
    if (next <= 0 || !p) { next = 0.7; var o = options(), b = choose(o); if (!b) return false; var same = G.cur && o.filter(function (q) { return q.k === G.cur.k; })[0]; if (same) { G.cur.w = same.w; G.cur.get = same.get; G.cur.d = same.d; } if (!p || !G.cur || b.k !== G.cur.k && (G.t > G.hold && (!same || b.w > same.w - 8) || b.w > G.cur.w + 15 && G.t > 2.5)) go(b); else if (G.t > G.hold * 2.4 && G.cur.w < 50) { seen[G.cur.k] = S.t + 45; b = choose(options().filter(function (q) { return q.k !== G.cur.k; })); if (b) go(b); } p = G.cur && G.cur.get(); if (!p) return false; }
    // voyage : on prend de la hauteur, on glisse, on redescend
    var d = dist(p, view), k = 1 - Math.exp(-dt * (d > 14 ? 1.25 : 2.1)), up = clamp((d - 10) / 55, 0, 1) * 26; view.x += (p.x - view.x) * k; view.z += (p.z - view.z) * k; view.dist += (G.cur.d * (innerWidth < innerHeight ? 1.25 : 1) + up - view.dist) * (1 - Math.exp(-dt * 1.1)); view.pitch += (G.cur.pitch + up * 0.012 - view.pitch) * (1 - Math.exp(-dt * 0.9));
    // jamais dans un toit : on passe au-dessus
    var h = Math.cos(view.pitch) * view.dist, cx = Math.sin(view.yaw), cz = Math.cos(view.yaw), need = 0; [0.55, 0.8, 1].forEach(function (u) { var r = W.roof(view.x + cx * h * u, view.z + cz * h * u, 1.6); if (r) need = Math.max(need, (r + 1.6) / u); }); if (need > Math.sin(view.pitch) * view.dist) { var tp = Math.asin(Math.min(0.99, need / view.dist)); view.pitch += (Math.min(1.35, tp) - view.pitch) * (1 - Math.exp(-dt * 7)); if (need > view.dist) view.dist += (need * 1.1 - view.dist) * (1 - Math.exp(-dt * 5)); }
    G.yaw += drift * dt; var da = Math.atan2(Math.sin(G.yaw - view.yaw), Math.cos(G.yaw - view.yaw)); view.yaw += da * (1 - Math.exp(-dt * 0.7)); return true;
  };
})();
