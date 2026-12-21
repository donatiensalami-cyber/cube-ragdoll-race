// PLUGG RACE — LABO DES POUVOIRS: a short test map. Crates every few metres that only give the
// newest power-ups (sensual fireball, ice cone), cover pillars to aim around, bots as targets.
(function () {
  'use strict';
  var LK = window.LevelKit;
  function build(ctx) {
    var k = new LK.Kit(ctx, { bpm: 120, length: 150 });
    k.env({ seed: 99, fogNear: 120, fogFar: 420,
      pano: { skyTop: 0x2a1a5a, skyMid: 0x6a4aa8, horizon: 0xffa8d8, fog: 0xd8b8e8, zenith: 0x1a0a3a, ground: 0x4a3a6a, sun: { color: 0xffe0f0, y: 140, r: 26, glow: 420 }, clouds: 10, cloudDark: 0xb898c8,
        layers: [{ type: 'hills', color: 0x5a4a7a, haze: 0.5, base: -4, h: 80 }] },
      hemiSky: 0xffe8f8, hemiGround: 0x6a5a8a, hemiI: 0.6, sun: 0xfff0f8, sunI: 0.85, sunDir: [-0.5, 0.7, -0.3] });
    var L = 150, W = 26;
    k.solid([W, 1, L + 10], [0, -0.5, L / 2], 0xd8d8e0, { tex: 'concrete' });
    [-1, 1].forEach(function (s) { k.solid([1, 2.4, L + 10], [s * (W / 2 + 0.5), 1.2, L / 2], 0x8a6ad8, { tex: 'metal' }); });
    k.solid([W + 2, 2.4, 1], [0, 1.2, -5.5], 0x8a6ad8, { tex: 'metal' });
    var rng = k.rng;
    for (var z = 18; z < L - 10; z += 14) for (var j = 0; j < 3; j++) { var x = -8 + j * 8 + (rng() - 0.5) * 4; k.solid([2, 3.5, 2], [x, 1.75, z + (rng() - 0.5) * 4], [0xff5ab8, 0x5ad8ff, 0xffd84a][(j + z) % 3], { tex: 'stripes' }); }
    for (var pz = 8; pz < L - 6; pz += 9) [-7, 0, 7].forEach(function (px) { k.powerups.push({ x: px, y: 1, z: pz }); });
    [50, 100].forEach(function (cz) { k.checkpoint(0, cz, 0, W - 2); });
    var fin = k.tBox({ x: 0, y: 2, z: L, w: W - 2, h: 4, d: 2 }); fin.yaw = 0;
    var inst = k.instance({ x: 0, y: 1.5, z: 3, yaw: 0 }, fin, -20, {});
    inst.kit = k; inst.powerPool = ['turbo', 'saut', 'muscle', 'bouclier', 'onde', 'meteore', 'orbes', 'eclair', 'pluie', 'loup', 'oiseau', 'liane', 'mdma', 'feu', 'glace']; inst.noEmpty = true; inst.noCollapse = true; inst.noMecha = true; inst.pickRespawn = 3; inst.funName = 'Labo';
    return inst;
  }
  window.Levels = window.Levels || [];
  window.Levels.push({ id: 'labo', bpm: 120, name: 'Labo des pouvoirs', rname: 'Labo des pouvoirs', size: 'petite', classic: true,
    description: 'Map test : des caisses partout avec tous les pouvoirs du jeu, pour les tester. Flamèche et glace : maintiens E pour charger, relâche pour tirer.',
    build: build });
})();
