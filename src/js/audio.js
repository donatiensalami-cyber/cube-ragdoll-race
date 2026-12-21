// Cube Ragdoll Race — Audio2: procedural deep/dynamic house music + synthesized SFX (WebAudio, no samples).
//
// API (global window.Audio2):
//   Audio2.unlock()                      call on the first user gesture (click/keydown); safe to call often
//   Audio2.play(trackId, opts?)          crossfade to a track. ids: 'menu','parc','chantier','docks','toits','rue',
//                                        'ring','finale','replay' (also accepts a level index 0..4 or 'depot' -> 'rue')
//                                        opts: { fade: 1.5 (s), goIn: seconds until the race GO -> the groove drops on GO }
//   Audio2.stop(fade?)                   fade out the music
//   Audio2.setIntensity(0..1)            0 = normal; up = more layers (shaker, open hats, arps, lead), brighter filter
//   Audio2.volume(music?, sfx?)          0..1 each (omit/null to keep), persisted in localStorage; returns {music,sfx,mute}
//   Audio2.mute(bool?)                   toggle/set mute (persisted)
//   Audio2.sfx(name, opts?)              opts: { vol: 0..1.5, pan: -1..1, rate: pitch multiplier }
//   Audio2.loop(name, opts) -> {set({vol,rate,pan}), stop()}   looping sfx ('rc' motor, 'crowd')
//   Audio2.bpm()                          bpm of the current track
//   Audio2.mountUI(parent?)              injects the volume widget (button + sliders), returns the root element
//   Audio2.ctx()                          the AudioContext (null before unlock)
//   Audio2.musicOut()                     gain node for external music (user songs) = after the music volume
//   Audio2.duck(on)                       pause/fade the procedural music (used while a song plays)
//   Audio2.TRACKS                         track defs (bpm etc.)
//   Audio2._offline(trackId, seconds, startBar?) -> Promise<AudioBuffer>     (tests)
//   Audio2._offlineSfx(names[]) -> Promise<AudioBuffer>                       (tests)
(function () {
  'use strict';
  var LS = 'crr_audio';
  var settings = { music: 0.55, sfx: 0.8, mute: false };
  try { var sv = JSON.parse(localStorage.getItem(LS) || 'null'); if (sv) { if (sv.music != null) settings.music = +sv.music; if (sv.sfx != null) settings.sfx = +sv.sfx; settings.mute = !!sv.mute; } } catch (e) { }
  function persist() { try { localStorage.setItem(LS, JSON.stringify(settings)); } catch (e) { } }

  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ------------------------------------------------------------------ harmony helpers
  var QUAL = { m9: [3, 7, 10, 14], maj9: [4, 7, 11, 14], d9: [4, 10, 14, 7], m7: [3, 7, 10], '69': [4, 9, 14, 7], m11: [3, 10, 14, 17], sus: [5, 7, 10, 14], maj7: [4, 7, 11] };
  // rootless voicing folded into [lo, lo+19], sorted
  function voice(pc, q, lo) {
    lo = lo || 55;
    return QUAL[q].map(function (iv) { var n = pc + iv; while (n < lo) n += 12; while (n >= lo + 19) n -= 12; return n; }).sort(function (a, b) { return a - b; });
  }
  function bassNote(pc) { var n = 36 + pc; if (n > 44) n -= 12; return n; }
  var PENT = { minor: [0, 3, 5, 7, 10], major: [0, 2, 4, 7, 9] };

  // ------------------------------------------------------------------ tracks
  // BPM reasoning (see report): runner gait = 1.25 + 0.3*v Hz, 2 steps/cycle. 7 m/s -> 3.35 Hz -> 402 steps/min.
  // A step every 8th-note triplet = 3 steps per beat -> bpm = steps/3: 7 m/s <-> 134, 6.5 m/s <-> 128, 6.2 <-> 124.
  // Races are mostly 6–7 m/s, so 124–134 bpm puts the feet on the triplet grid, and swung 16th hats (~58%)
  // lean towards that grid: the footsteps groove with the hats instead of flamming against them.
  var TRACKS = {
    menu: { name: 'Salon', bpm: 118, swing: 0.16, key: 5, mode: 'minor', seed: 11,
      prog: [[5, 'm9', 2], [1, 'maj9', 2], [3, '69', 2], [0, 'm7', 2]],
      kick: { f0: 120, f1: 46, pd: 0.09, dec: 0.42, v: 0.8, click: 0.12 }, chord: 'rhodes', chordRx: 'deep', bass: 'sub', bassRx: 'deep', lead: 'bell',
      perc: 'menu', chill: true, gain: 0.95 },
    // FUNKY deep house: slap-ish octave bass, clavinet chops, cowbell + congas, lots of swing
    parc: { name: 'Le Parc — funky', bpm: 126, swing: 0.21, key: 2, mode: 'major', seed: 21,
      prog: [[7, 'd9', 2], [0, 'd9', 2], [7, 'd9', 2], [5, 'maj9', 1], [4, 'm9', 1]],
      kick: { f0: 140, f1: 48, pd: 0.075, dec: 0.38, v: 0.9, click: 0.18 }, chord: 'organ', chordRx: 'funk', bass: 'deep', bassRx: 'funk', lead: 'clav',
      perc: 'funk', funk: true },
    chantier: { name: 'Le Chantier — tech', bpm: 128, swing: 0.12, key: 7, mode: 'minor', seed: 31, ind: 0.6,
      prog: [[7, 'm9', 2], [3, 'maj9', 1], [5, '69', 1]],
      kick: { f0: 160, f1: 50, pd: 0.065, dec: 0.36, v: 0.95, click: 0.25, drive: 1 }, chord: 'organ', chordRx: 'organ', bass: 'deep', bassRx: 'rolling', lead: 'pluck',
      perc: 'chantier' },
    docks: { name: 'Les Docks', bpm: 124, swing: 0.18, key: 3, mode: 'minor', seed: 41,
      prog: [[3, 'm9', 2], [11, 'maj9', 2], [6, 'maj9', 2], [1, '69', 2]],
      kick: { f0: 130, f1: 45, pd: 0.085, dec: 0.45, v: 0.9, click: 0.12 }, chord: 'pad', chordRx: 'deep', bass: 'sub', bassRx: 'deep', lead: 'bell',
      perc: 'rim', dreamy: true },
    toits: { name: 'Les Toits', bpm: 130, swing: 0.22, key: 0, mode: 'minor', seed: 51,
      prog: [[0, 'm11', 1], [8, 'maj9', 1], [10, '69', 1], [7, 'm9', 1]],
      kick: { f0: 150, f1: 50, pd: 0.07, dec: 0.34, v: 0.92, click: 0.2 }, chord: 'stab', chordRx: 'garage', bass: 'deep', bassRx: 'garage', lead: 'pluck',
      perc: 'rim' },
    // INDUSTRIAL deep house: distorted kick, metal clanks, rolling dark bass, cold stabs
    rue: { name: 'La Rue — indus', bpm: 132, swing: 0.06, key: 9, mode: 'minor', seed: 61,
      prog: [[9, 'm7', 2], [9, 'm7', 1], [5, 'maj7', 1]],
      kick: { f0: 170, f1: 46, pd: 0.065, dec: 0.4, v: 1.0, click: 0.3, drive: 2 }, chord: 'stab', chordRx: 'hard', bass: 'acid', bassRx: 'rolling', lead: 'saw',
      perc: 'metal', ind: 1 },
    // TROPICAL deep house: marimba, steel drums, congas, warm major chords
    plage: { name: 'La Plage — tropical', bpm: 124, swing: 0.19, key: 5, mode: 'major', seed: 101,
      prog: [[5, 'maj9', 2], [2, 'm9', 2], [10, 'maj9', 2], [0, 'd9', 2]],
      kick: { f0: 130, f1: 46, pd: 0.085, dec: 0.42, v: 0.88, click: 0.12 }, chord: 'pad', chordRx: 'deep', bass: 'sub', bassRx: 'deep', lead: 'marimba',
      perc: 'tropic', dreamy: true },
    // BUBBLY deep house: bells + bubble blips, soft and wet
    laverie: { name: 'La Laverie — bulles', bpm: 130, swing: 0.15, key: 11, mode: 'minor', seed: 111,
      prog: [[11, 'm9', 2], [7, 'maj9', 2], [4, '69', 2], [6, 'sus', 2]],
      kick: { f0: 145, f1: 50, pd: 0.07, dec: 0.36, v: 0.92, click: 0.18 }, chord: 'stab', chordRx: 'garage', bass: 'deep', bassRx: 'garage', lead: 'bell',
      perc: 'bubble' },
    // MINIMAL tech deep house: echoing rims, acid-tinged bass, sparse stabs (concrete parking)
    parking: { name: 'Le Parking — minimal', bpm: 128, swing: 0.1, key: 4, mode: 'minor', seed: 121,
      prog: [[4, 'm7', 4], [0, 'maj7', 2], [2, 'sus', 2]],
      kick: { f0: 160, f1: 48, pd: 0.07, dec: 0.38, v: 0.95, click: 0.25, drive: 1 }, chord: 'stab', chordRx: 'hard', bass: 'acid', bassRx: 'acid', lead: 'pluck',
      perc: 'metal', ind: 0.5 },
    ring: { name: 'Le Ring', bpm: 132, swing: 0.08, key: 2, mode: 'minor', seed: 71,
      prog: [[2, 'm7', 4], [10, 'maj7', 2], [0, 'sus', 2]],
      kick: { f0: 180, f1: 47, pd: 0.06, dec: 0.4, v: 1.0, click: 0.32, drive: 2 }, chord: 'stab', chordRx: 'hard', bass: 'acid', bassRx: 'acid', lead: 'saw',
      perc: 'rim', hard: true },
    finale: { name: 'La Fête', bpm: 122, swing: 0.2, key: 4, mode: 'major', seed: 81,
      prog: [[9, 'maj9', 1], [8, 'm7', 1], [6, 'm9', 1], [11, 'd9', 1]],
      kick: { f0: 135, f1: 48, pd: 0.08, dec: 0.4, v: 0.9, click: 0.15 }, chord: 'organ', chordRx: 'disco', bass: 'deep', bassRx: 'disco', lead: 'marimba',
      perc: 'conga' },
    replay: { name: 'Replay', bpm: 126, swing: 0.15, key: 1, mode: 'minor', seed: 91,
      prog: [[1, 'm9', 1], [9, 'maj9', 1], [4, '69', 1], [8, 'm7', 1]],
      kick: { f0: 150, f1: 49, pd: 0.07, dec: 0.38, v: 0.95, click: 0.2 }, chord: 'piano', chordRx: 'piano', bass: 'deep', bassRx: 'offbeat', lead: 'pluck',
      perc: 'conga' }
    ,
    // LE TRAIN: steampunk deep house — chuffing steam on the 8ths, brass-like saw riffs, clanking metal, funky organ chops
    train: { name: 'Le Train — steampunk', bpm: 124, swing: 0.2, key: 2, mode: 'minor', seed: 131, ind: 0.25, steam: true, funk: true,
      prog: [[2, 'm9', 2], [10, 'maj9', 1], [0, 'd9', 1], [7, 'm9', 2], [9, 'd9', 2]],
      kick: { f0: 135, f1: 52, pd: 0.07, dec: 0.32, v: 0.85, click: 0.2 }, chord: 'organ', chordRx: 'funk', bass: 'deep', bassRx: 'funk', lead: 'saw',
      perc: 'steam' },
    // LA PLAGE: Italian piano house — bright piano stabs, octave disco bass, congas, sunny I-vi-IV-V
    italo: { name: 'La Plage — italo house', bpm: 122, swing: 0.2, key: 5, mode: 'major', seed: 151, funk: true, dreamy: true,
      prog: [[5, 'maj9', 1], [2, 'm9', 1], [10, 'maj9', 1], [0, 'd9', 1]],
      kick: { f0: 130, f1: 52, pd: 0.075, dec: 0.32, v: 0.82, click: 0.14 }, chord: 'piano', chordRx: 'piano', bass: 'deep', bassRx: 'disco', lead: 'marimba',
      perc: 'conga' },
    // LE LABO: playful lab bleeps, bubbly perc, bells
    labo: { name: 'Le Labo', bpm: 124, swing: 0.17, key: 1, mode: 'minor', seed: 141,
      prog: [[1, 'm9', 2], [9, 'maj9', 2], [6, '69', 2], [8, 'sus', 2]],
      kick: { f0: 140, f1: 48, pd: 0.075, dec: 0.36, v: 0.85, click: 0.15 }, chord: 'rhodes', chordRx: 'deep', bass: 'deep', bassRx: 'garage', lead: 'bell',
      perc: 'bubble' }
  };
  var ALIAS = { sandbox: 'plage', tropique: 'italo', depot: 'rue', street: 'rue', 0: 'parc', 1: 'chantier', 2: 'docks', 3: 'toits', 4: 'rue', lobby: 'menu' };

  // rhythm templates: [step16, len16, octave(+12 per 1), opt]
  var BASS_RX = {
    offbeat: [[2, 2, 0], [6, 2, 0], [10, 2, 0], [14, 1, 0], [15, 1, 1]],
    deep: [[0, 2, 0], [3, 1, 0], [6, 2, 0], [10, 1, 1], [11, 2, 0], [14, 2, 0]],
    rolling: [[2, 1, 0], [3, 1, 0], [5, 1, 1], [6, 1, 0], [7, 1, 0], [10, 1, 0], [11, 1, 1], [13, 1, 0], [14, 1, 0], [15, 1, 1]],
    garage: [[0, 3, 0], [7, 1, 0], [10, 2, 0], [13, 1, 1], [14, 2, 0]],
    acid: [[0, 1, 0], [2, 1, 0], [3, 1, 1], [5, 1, 0], [6, 1, 0], [8, 1, 0], [10, 1, 1], [11, 1, 0], [13, 1, 0], [14, 1, 1], [15, 1, 0]],
    disco: [[0, 1, 0], [2, 1, 1], [4, 1, 0], [6, 1, 1], [8, 1, 0], [10, 1, 1], [12, 1, 0], [14, 1, 1]],
    funk: [[0, 1, 0], [3, 1, 1], [4, 1, 0], [6, 1, 0], [7, 1, 1], [10, 1, 0], [11, 1, 1], [13, 1, 0], [14, 1, 1]]
  };
  var CHORD_RX = {
    deep: [[0, 3], [3, 2], [7, 2], [10, 3], [14, 1]],
    organ: [[2, 1], [6, 1], [9, 1], [12, 2]],
    garage: [[0, 2], [3, 1], [6, 2], [11, 1], [12, 3]],
    piano: [[0, 3], [3, 3], [6, 2], [10, 2], [12, 3]],
    hard: [[0, 1], [3, 1], [6, 1], [10, 1]],
    disco: [[2, 1], [6, 1], [10, 1], [14, 1], [7, 1]],
    funk: [[2, 1], [5, 1], [10, 1], [13, 1]]
  };
  var PERC = { // [step, kind, pitch]
    menu: [[7, 'rim', 1], [13, 'conga', 1.3], [15, 'conga', 1]],
    conga: [[3, 'conga', 1.5], [7, 'conga', 1.0], [10, 'conga', 1.33], [14, 'conga', 1.0], [15, 'conga', 1.5]],
    cowbell: [[3, 'cow', 1], [7, 'rim', 1], [11, 'cow', 1.0], [14, 'rim', 1]],
    rim: [[3, 'rim', 1], [7, 'rim', 1.05], [10, 'rim', 1], [13, 'rim', 1.1]],
    funk: [[3, 'cow', 1], [6, 'conga', 1.5], [7, 'conga', 1], [10, 'cow', 1.33], [11, 'conga', 1.33], [14, 'conga', 1], [15, 'cow', 1]],
    metal: [[2, 'metal', 1], [7, 'metal', 1.5], [10, 'metal', 0.8], [11, 'rim', 1], [15, 'metal', 1.2]],
    chantier: [[3, 'metal', 1], [7, 'cow', 1], [11, 'metal', 1.3], [14, 'rim', 1]],
    tropic: [[3, 'steel', 1.5], [6, 'steel', 1], [7, 'conga', 1.33], [10, 'steel', 1.33], [12, 'conga', 1], [14, 'steel', 2]],
    steam: [[2, 'metal', 1], [6, 'cow', 0.8], [7, 'metal', 1.5], [10, 'metal', 0.8], [13, 'cow', 1], [15, 'metal', 1.2]],
    bubble: [[1, 'bubble', 1], [6, 'bubble', 1.5], [9, 'bubble', 1.2], [13, 'bubble', 2], [15, 'rim', 1]]
  };
  // arrangement: L = layers. k kick, c clap, h hats, o open hats, s shaker, p perc, b bass, ch chords, pd pad,
  // ld lead, arp arp, roll snare roll, rise riser, x crash on entry, ko kick out on last bar. f = chord filter from->to
  var ARR = [
    { n: 'intro', bars: 4, L: 'k h p ch', f: [500, 1800] },
    { n: 'A', bars: 8, L: 'k c h p b ch x', f: [2600, 3200] },
    { n: 'build', bars: 4, L: 'k c h s b ch roll rise ko', f: [1200, 7000] },
    { n: 'drop', bars: 16, L: 'k c h o s p b ch ld x', f: [7000, 7000] },
    { n: 'break', bars: 8, L: 'pd ch ld h', f: [800, 2600] },
    { n: 'build2', bars: 4, L: 'c h s b roll rise ko pd', f: [1400, 8000] },
    { n: 'drop2', bars: 16, L: 'k c h o s p b ch ld arp x', f: [8000, 8000] },
    { n: 'A2', bars: 8, L: 'k c h p b ch pd', f: [3200, 3200] }
  ];
  var LOOP_FROM = 2;
  var ARR_CHILL = [ // menu: no claps in the intro, gentler
    { n: 'intro', bars: 8, L: 'h ch pd', f: [500, 2000] },
    { n: 'A', bars: 8, L: 'k h p b ch', f: [2200, 2600] },
    { n: 'B', bars: 16, L: 'k c h p b ch ld x', f: [3000, 3000] },
    { n: 'break', bars: 8, L: 'pd ch ld', f: [900, 2400] },
    { n: 'C', bars: 16, L: 'k c h o p b ch arp x', f: [3400, 3400] }
  ];
  function parseArr(arr) { return arr.map(function (s) { var o = { n: s.n, bars: s.bars, f: s.f, L: {} }; s.L.split(' ').forEach(function (k) { if (k) o.L[k] = true; }); return o; }); }
  var PARR = parseArr(ARR), PARR_CHILL = parseArr(ARR_CHILL);

  // melody motif (2 bars of 16ths) from the pentatonic, seeded
  function makeMotif(rand, density) {
    var pos = [0, 3, 6, 8, 10, 12, 14, 16, 19, 22, 24, 26, 28, 30];
    var notes = [], deg = 2 + ((rand() * 3) | 0);
    pos.forEach(function (p) {
      if (rand() > density && p !== 0 && p !== 16) return;
      deg += [-2, -1, -1, 1, 1, 2, 0][(rand() * 7) | 0];
      deg = Math.max(0, Math.min(9, deg));
      notes.push({ s: p, d: deg, len: rand() < 0.3 ? 3 : 2 });
    });
    // answer phrase: second bar ends higher/lower
    if (notes.length) notes[notes.length - 1].len = 4;
    return notes;
  }

  // ------------------------------------------------------------------ core graph (works on Audio/OfflineAudioContext)
  function makeIR(ac, sec, decay) {
    var len = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(2, len, ac.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c), lp = 0;
      for (var i = 0; i < len; i++) {
        var x = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
        lp += (x - lp) * (0.35 + 0.5 * (1 - i / len)); // darker tail
        d[i] = i < ac.sampleRate * 0.008 ? 0 : lp;
      }
    }
    return b;
  }
  function makeCore(ac) {
    var C = { ac: ac };
    var nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0);
    for (var i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    C.noise = nb;
    // master: glue comp -> limiter -> soft clip
    var comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 3; comp.attack.value = 0.012; comp.release.value = 0.22;
    var lim = ac.createDynamicsCompressor();
    lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
    var post = ac.createGain(); post.gain.value = 1.0;
    var clip = ac.createWaveShaper(), n = 2048, curve = new Float32Array(n);
    for (i = 0; i < n; i++) { var x = i / (n - 1) * 2 - 1, ax = Math.abs(x); var y = ax < 0.6 ? ax : 0.6 + 0.38 * Math.tanh((ax - 0.6) / 0.38); curve[i] = x < 0 ? -y : y; }
    clip.curve = curve;
    C.master = ac.createGain(); C.master.gain.value = 1;
    C.master.connect(comp); comp.connect(lim); lim.connect(post); post.connect(clip); clip.connect(ac.destination);
    C.musicGain = ac.createGain(); C.musicGain.gain.value = settings.mute ? 0 : settings.music;
    C.musicGain.connect(C.master);
    C.musicExt = ac.createGain(); C.musicExt.gain.value = 1; C.musicExt.connect(C.musicGain); // user songs
    // intensity tone: lowpass + highshelf before the volume
    C.tone = ac.createBiquadFilter(); C.tone.type = 'lowpass'; C.tone.frequency.value = 12000; C.tone.Q.value = 0.5;
    C.shelf = ac.createBiquadFilter(); C.shelf.type = 'highshelf'; C.shelf.frequency.value = 6000; C.shelf.gain.value = -1.5;
    C.bass = ac.createBiquadFilter(); C.bass.type = 'lowshelf'; C.bass.frequency.value = 110; C.bass.gain.value = -5;
    C.tone.connect(C.shelf); C.shelf.connect(C.bass); C.bass.connect(C.musicGain);
    C.duck = ac.createGain(); C.duck.gain.value = 1; C.duck.connect(C.tone);
    C.musicIn = C.duck;
    C.rev = ac.createConvolver(); C.rev.buffer = makeIR(ac, 2.6, 2.6);
    C.revRet = ac.createGain(); C.revRet.gain.value = 0.32; C.rev.connect(C.revRet); C.revRet.connect(C.musicIn);
    C.sfxGain = ac.createGain(); C.sfxGain.gain.value = settings.mute ? 0 : settings.sfx; C.sfxGain.connect(C.master);
    C.sfxRev = ac.createConvolver(); C.sfxRev.buffer = makeIR(ac, 1.1, 3);
    var sr = ac.createGain(); sr.gain.value = 0.25; C.sfxRev.connect(sr); sr.connect(C.sfxGain);
    var dc = ac.createWaveShaper(), dcurve = new Float32Array(1024);
    for (i = 0; i < 1024; i++) { x = i / 1023 * 2 - 1; dcurve[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); }
    C.driveCurve = dcurve;
    return C;
  }

  // ------------------------------------------------------------------ track instance
  function Track(C, id, def) {
    var ac = C.ac;
    this.C = C; this.ac = ac; this.id = id; this.def = def;
    this.spb = 60 / def.bpm; this.s16 = this.spb / 4;
    this.arr = def.chill ? PARR_CHILL : PARR;
    this.loopFrom = def.chill ? 1 : LOOP_FROM;
    this.out = ac.createGain(); this.out.gain.value = 0.0001; this.out.connect(C.musicIn);
    this.lvl = ac.createGain(); this.lvl.gain.value = (def.gain || 1) * 0.42; this.lvl.connect(this.out);
    this.drums = ac.createGain(); this.drums.gain.value = 1; this.drums.connect(this.lvl);
    if (def.kick.drive) {
      this.kdrive = ac.createWaveShaper(); this.kdrive.curve = C.driveCurve;
      var kg = ac.createGain(); kg.gain.value = 0.85; this.kdrive.connect(kg); kg.connect(this.drums);
    }
    this.pump = ac.createGain(); this.pump.gain.value = 1; this.pump.connect(this.lvl);
    this.musF = ac.createBiquadFilter(); this.musF.type = 'lowpass'; this.musF.frequency.value = 2000; this.musF.Q.value = 0.9;
    this.musF.connect(this.pump);
    this.bassBus = ac.createGain(); this.bassBus.gain.value = 1; this.bassBus.connect(this.pump);
    // tempo delay (dotted 8th) for chords/lead
    this.dly = ac.createDelay(2); this.dly.delayTime.value = this.spb * 0.75;
    var fb = ac.createGain(); fb.gain.value = 0.38; var dlp = ac.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2600;
    var dhp = ac.createBiquadFilter(); dhp.type = 'highpass'; dhp.frequency.value = 350;
    this.dly.connect(dlp); dlp.connect(dhp); dhp.connect(fb); fb.connect(this.dly);
    this.dlyOut = ac.createGain(); this.dlyOut.gain.value = 0.55; dhp.connect(this.dlyOut); this.dlyOut.connect(this.musF);
    this.dlySend = ac.createGain(); this.dlySend.gain.value = 1; this.dlySend.connect(this.dly);
    this.revSend = ac.createGain(); this.revSend.gain.value = 1; this.revSend.connect(C.rev);
    var rand = mulberry32(def.seed * 7919);
    this.motifA = makeMotif(rand, 0.55); this.motifB = makeMotif(rand, 0.7); this.motifC = makeMotif(rand, 0.4);
    this.scale = PENT[def.mode];
    this.step = 0; this.nextTime = 0; this.intensity = 0; this.stopped = false;
    this.barTotal = 0;
    var tot = 0; this.arr.forEach(function (s) { tot += s.bars; }); this.arrBars = tot;
    var lt = 0; for (var i = 0; i < this.loopFrom; i++) lt += this.arr[i].bars; this.loopBars = lt;
  }
  Track.prototype.sectionAt = function (bar) {
    if (bar >= this.arrBars) { var span = this.arrBars - this.loopBars; bar = this.loopBars + (bar - this.loopBars) % span; }
    var b = 0;
    for (var i = 0; i < this.arr.length; i++) { var s = this.arr[i]; if (bar < b + s.bars) return { s: s, i: i, bar: bar - b }; b += s.bars; }
    return { s: this.arr[0], i: 0, bar: 0 };
  };
  Track.prototype.chordAt = function (bar) {
    var prog = this.def.prog, total = 0; prog.forEach(function (c) { total += c[2]; });
    var b = bar % total, acc = 0;
    for (var i = 0; i < prog.length; i++) { if (b < acc + prog[i][2]) return { c: prog[i], bar: b - acc, next: prog[(i + 1) % prog.length] }; acc += prog[i][2]; }
    return { c: prog[0], bar: 0, next: prog[0] };
  };
  Track.prototype.noteDeg = function (d, base) { var sc = this.scale, o = Math.floor(d / sc.length), k = ((d % sc.length) + sc.length) % sc.length; return base + this.def.key + sc[k] + 12 * o; };
  Track.prototype.start = function (t0, startBar, fade) {
    this.step = (startBar || 0) * 16; this.nextTime = t0;
    var g = this.out.gain; g.cancelScheduledValues(t0); g.setValueAtTime(0.0001, Math.max(0, t0 - 0.01));
    g.exponentialRampToValueAtTime(1, t0 + Math.max(0.05, fade || 0.05));
  };
  Track.prototype.fadeOut = function (t, dur) {
    var g = this.out.gain; g.cancelScheduledValues(t); g.setValueAtTime(Math.max(0.0001, g.value), t);
    g.exponentialRampToValueAtTime(0.0001, t + dur);
    this.stopAt = t + dur + 0.1;
  };
  Track.prototype.dispose = function () { try { this.out.disconnect(); } catch (e) { } };
  Track.prototype.schedule = function (until) {
    while (this.nextTime < until) { this.doStep(this.step, this.nextTime); this.step++; this.nextTime += this.s16; }
  };
  Track.prototype.doStep = function (step, t) {
    var bar = Math.floor(step / 16), s = step % 16, sec = this.sectionAt(bar), L = sec.s.L, d = this.def;
    var lastBar = sec.bar === sec.s.bars - 1;
    var I = this.intensity;
    var sw = (s % 2 === 1) ? d.swing * this.s16 : 0, ts = t + sw;
    var nk = L.ko && lastBar;
    // section start: filter automation, riser, crash
    if (s === 0 && sec.bar === 0) {
      var secDur = sec.s.bars * 16 * this.s16;
      var f = this.musF.frequency; f.cancelScheduledValues(t); f.setValueAtTime(sec.s.f[0], t);
      if (sec.s.f[1] !== sec.s.f[0]) f.exponentialRampToValueAtTime(sec.s.f[1], t + secDur * 0.95);
      if (L.rise) this.riser(t, secDur);
      if (L.x) this.crash(t, 0.9);
    }
    if (s === 0 && I > 0.85 && bar % 4 === 0 && !(sec.bar === 0 && L.x)) this.crash(t, 0.5);
    // drums
    if (L.k && !nk && s % 4 === 0) this.kick(t, s === 0 ? 1 : 0.94);
    if (L.k && d.hard && s === 14 && bar % 2 === 1 && !nk) this.kick(t, 0.6);
    if (L.c && (s === 4 || s === 12)) this.clap(t, 1);
    if (L.c && d.chordRx === 'garage' && s === 15 && bar % 2 === 1) this.clap(ts, 0.45);
    if (L.h) {
      if (s % 4 === 2) this.hat(ts, 0.9, false);
      else if (s % 2 === 1 && (sec.s.n !== 'intro' || bar % 2)) this.hat(ts, 0.35 + 0.15 * (s === 7 || s === 15), false);
    }
    if ((L.o || I > 0.6) && s % 4 === 2) this.hat(ts, 0.55, true);
    if (d.ind && L.k && !nk) { if (s % 2 === 0 && s % 4 !== 0) this.hat(t, 0.25 * d.ind, false); if (d.ind >= 1 && (s === 7 || s === 11) && bar % 2 === 0) this.kick(t, 0.45); }
    if (d.funk && L.k && (s === 2 || s === 6 || s === 9 || s === 14)) { var fc = this.chordAt(bar).c[0]; this.lead(ts, bassNote(fc) + 36 + (s === 9 ? 7 : 0), this.s16 * 0.7, 0.55, 'clav'); }
    if (d.steam && L.k && !nk && s % 2 === 0) this.chuff(ts, s % 4 === 2 ? 1 : 0.55);
    if ((L.s || I > 0.35) && (L.k || L.c)) this.shaker(ts, s % 2 ? 0.45 : 0.75);
    if (L.p || I > 0.5) {
      var pr = PERC[d.perc] || PERC.rim;
      for (var i = 0; i < pr.length; i++) if (pr[i][0] === s) this.perc(ts, pr[i][1], pr[i][2]);
    }
    if (L.roll) {
      var prog = sec.bar / sec.s.bars, every = prog < 0.5 ? 4 : prog < 0.75 ? 2 : 1;
      if (lastBar && s >= 8) every = 1;
      if (s % every === 0) this.snare(t, 0.25 + 0.6 * ((sec.bar * 16 + s) / (sec.s.bars * 16)));
    }
    // harmony
    var ch = this.chordAt(bar), root = ch.c[0], qual = ch.c[1];
    if (L.b && !(nk && s >= 8)) {
      var brx = BASS_RX[d.bassRx];
      for (i = 0; i < brx.length; i++) if (brx[i][0] === s) {
        var bn = bassNote(root) + 12 * brx[i][2];
        if (d.bassRx === 'acid' && (step * 7 + bar) % 5 === 0) bn += 7;
        if (ch.bar === ch.c[2] - 1 && s >= 14 && d.bassRx !== 'acid') bn = bassNote(ch.next[0]) + 12 * brx[i][2];
        this.bass(ts, bn, brx[i][1] * this.s16, (s % 4 === 3) || brx[i][2] ? 0.75 : 1, step);
      }
    }
    var notes = voice(root, qual, d.hard ? 57 : 55);
    if (L.ch) {
      var crx = CHORD_RX[d.chordRx];
      if (d.chord === 'pad') { if (s === 0 && ch.bar === 0) this.chord(t, notes, ch.c[2] * 16 * this.s16 * 0.98, 0.8, 'pad'); if (s % 4 === 2) this.chord(ts, notes, this.s16 * 2, 0.5, 'rhodes'); }
      else for (i = 0; i < crx.length; i++) if (crx[i][0] === s) this.chord(ts, notes, crx[i][1] * this.s16, i === 0 ? 1 : 0.82, d.chord);
    }
    if (L.pd && s === 0 && ch.bar === 0) this.chord(t, voice(root, qual, 60), ch.c[2] * 16 * this.s16 * 0.98, 0.55, 'pad');
    if (L.ld || I > 0.85) {
      var motif = sec.s.n === 'drop2' ? this.motifB : sec.s.n === 'break' ? this.motifC : this.motifA, ms = (bar % 2) * 16 + s;
      for (i = 0; i < motif.length; i++) if (motif[i].s === ms) {
        var m = motif[i], deg = m.d + ((bar % 8) >= 6 && m === motif[motif.length - 1] ? 1 : 0);
        this.lead(ts, this.noteDeg(deg, d.dreamy ? 72 : 67), m.len * this.s16, 0.8);
      }
    }
    if ((L.arp || I > 0.6) && s % 2 === 0) {
      var an = voice(root, qual, 67), k = (s / 2) % (an.length + 1); k = k === an.length ? 1 : k;
      this.lead(ts, an[k] + (s >= 8 ? 12 : 0), this.s16 * 1.2, 0.35, 'pluck');
    }
  };

  // ---------------- instruments
  Track.prototype.noiseSrc = function (t, dur) {
    var src = this.ac.createBufferSource(); src.buffer = this.C.noise; src.loop = true;
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05); return src;
  };
  Track.prototype.kick = function (t, v) {
    var ac = this.ac, p = this.def.kick, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(p.f0 * 2.2, t); o.frequency.exponentialRampToValueAtTime(p.f0, t + 0.012); o.frequency.exponentialRampToValueAtTime(p.f1, t + p.pd + 0.012);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(p.v * v, t + 0.003);
    g.gain.setValueAtTime(p.v * v, t + 0.04); g.gain.setTargetAtTime(0.0001, t + 0.04, p.dec / 3.2);
    o.connect(g); g.connect(this.kdrive || this.drums); o.start(t); o.stop(t + p.dec + 0.3);
    // click
    var n = this.noiseSrc(t, 0.02), hp = ac.createBiquadFilter(), ng = ac.createGain();
    hp.type = 'bandpass'; hp.frequency.value = 3500; hp.Q.value = 0.8;
    ng.gain.setValueAtTime(p.click * v, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
    n.connect(hp); hp.connect(ng); ng.connect(this.drums);
    // sidechain pump
    var pg = this.pump.gain; pg.setValueAtTime(this.def.chill ? 0.55 : 0.32, t + 0.004); pg.setTargetAtTime(1, t + 0.03, this.spb * 0.2);
  };
  Track.prototype.clap = function (t, v) {
    var ac = this.ac, n = this.noiseSrc(t, 0.4), bp = ac.createBiquadFilter(), g = ac.createGain(), hp = ac.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = this.def.hard ? 1500 : 1150; bp.Q.value = 1.1; hp.type = 'highpass'; hp.frequency.value = 500;
    var a = 0.42 * v;
    g.gain.setValueAtTime(0.0001, t);
    [0, 0.011, 0.022].forEach(function (o) { g.gain.setValueAtTime(a, t + o); g.gain.exponentialRampToValueAtTime(a * 0.15, t + o + 0.009); });
    g.gain.setValueAtTime(a * 0.9, t + 0.033); g.gain.setTargetAtTime(0.0001, t + 0.033, 0.045);
    n.connect(bp); bp.connect(hp); hp.connect(g); g.connect(this.drums);
    var rs = ac.createGain(); rs.gain.value = 0.35; g.connect(rs); rs.connect(this.revSend);
    // body
    var o = ac.createOscillator(), og = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(160, t + 0.05);
    og.gain.setValueAtTime(0.12 * v, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.08); o.connect(og); og.connect(this.drums); o.start(t); o.stop(t + 0.1);
  };
  Track.prototype.snare = function (t, v) {
    var ac = this.ac, n = this.noiseSrc(t, 0.15), bp = ac.createBiquadFilter(), g = ac.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 0.7;
    g.gain.setValueAtTime(0.28 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    n.connect(bp); bp.connect(g); g.connect(this.drums);
    var rs = ac.createGain(); rs.gain.value = 0.3; g.connect(rs); rs.connect(this.revSend);
  };
  Track.prototype.hat = function (t, v, open) {
    var ac = this.ac, dur = open ? 0.26 : 0.045, n = this.noiseSrc(t, dur + 0.05), hp = ac.createBiquadFilter(), g = ac.createGain(), bp = ac.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = open ? 7000 : 8000; bp.type = 'peaking'; bp.frequency.value = 10000; bp.gain.value = 6;
    var a = (open ? 0.12 : 0.13) * v;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + 0.002); g.gain.setTargetAtTime(0.0001, t + 0.004, dur / 3.5);
    n.connect(hp); hp.connect(bp); bp.connect(g);
    var pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
    if (pan) { pan.pan.value = open ? -0.15 : 0.18; g.connect(pan); pan.connect(this.drums); } else g.connect(this.drums);
  };
  // steam-engine chuff: a short filtered noise puff that sweeps down
  Track.prototype.chuff = function (t, v) {
    var ac = this.ac, n = this.noiseSrc(t, 0.2), bp = ac.createBiquadFilter(), g = ac.createGain();
    bp.type = 'bandpass'; bp.Q.value = 1.4; bp.frequency.setValueAtTime(2400, t); bp.frequency.exponentialRampToValueAtTime(700, t + 0.14);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.11 * v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    n.connect(bp); bp.connect(g);
    var pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
    if (pan) { pan.pan.value = 0.3; g.connect(pan); pan.connect(this.drums); } else g.connect(this.drums);
  };
  Track.prototype.shaker = function (t, v) {
    var ac = this.ac, n = this.noiseSrc(t, 0.08), hp = ac.createBiquadFilter(), g = ac.createGain();
    hp.type = 'bandpass'; hp.frequency.value = 6500; hp.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05 * v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    n.connect(hp); hp.connect(g);
    var pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
    if (pan) { pan.pan.value = -0.35; g.connect(pan); pan.connect(this.drums); } else g.connect(this.drums);
  };
  Track.prototype.perc = function (t, kind, pitch) {
    var ac = this.ac, g = ac.createGain(), o = ac.createOscillator(), out = this.drums;
    var pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
    if (pan) { pan.pan.value = kind === 'conga' ? 0.3 * (pitch > 1.2 ? 1 : -1) : 0.25; pan.connect(out); out = pan; }
    if (kind === 'conga') {
      o.type = 'sine'; o.frequency.setValueAtTime(330 * pitch, t); o.frequency.exponentialRampToValueAtTime(240 * pitch, t + 0.08);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.25);
    } else if (kind === 'cow') {
      var o2 = ac.createOscillator(), bp = ac.createBiquadFilter(); o.type = o2.type = 'square';
      o.frequency.value = 545 * pitch; o2.frequency.value = 815 * pitch; bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 2;
      g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(bp); o2.connect(bp); bp.connect(g); g.connect(out); o.start(t); o2.start(t); o.stop(t + 0.2); o2.stop(t + 0.2);
    } else if (kind === 'metal') { // industrial clank: inharmonic squares through a resonant bandpass
      var m2 = ac.createOscillator(), m3 = ac.createOscillator(), mb = ac.createBiquadFilter(); o.type = m2.type = m3.type = 'square';
      o.frequency.value = 420 * pitch; m2.frequency.value = 420 * pitch * 2.76; m3.frequency.value = 420 * pitch * 5.4; mb.type = 'bandpass'; mb.frequency.value = 2400 * pitch; mb.Q.value = 6;
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(mb); m2.connect(mb); m3.connect(mb); mb.connect(g); g.connect(out); [o, m2, m3].forEach(function (x) { x.start(t); x.stop(t + 0.14); });
      var mr = ac.createGain(); mr.gain.value = 0.5; g.connect(mr); mr.connect(this.revSend);
    } else if (kind === 'steel') { // steel drum
      var s2 = ac.createOscillator(), sg = ac.createGain(); o.type = 'sine'; s2.type = 'sine'; o.frequency.value = 520 * pitch; s2.frequency.value = 520 * pitch * 2.01;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      sg.gain.value = 0.35; s2.connect(sg); sg.connect(g); o.connect(g); g.connect(out); o.start(t); s2.start(t); o.stop(t + 0.4); s2.stop(t + 0.4);
      var sd = ac.createGain(); sd.gain.value = 0.4; g.connect(sd); sd.connect(this.dlySend);
    } else if (kind === 'bubble') { // water blip: fast upward sine sweep
      o.type = 'sine'; o.frequency.setValueAtTime(380 * pitch, t); o.frequency.exponentialRampToValueAtTime(1400 * pitch, t + 0.07);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.1);
      var bd = ac.createGain(); bd.gain.value = 0.6; g.connect(bd); bd.connect(this.dlySend);
    } else { // rim
      o.type = 'triangle'; o.frequency.value = 1750 * pitch;
      g.gain.setValueAtTime(0.13, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.05);
      var rs = ac.createGain(); rs.gain.value = 0.4; g.connect(rs); rs.connect(this.dlySend);
    }
  };
  Track.prototype.bass = function (t, midi, len, v, step) {
    var ac = this.ac, f = mtof(midi), type = this.def.bass, g = ac.createGain(), lp = ac.createBiquadFilter();
    var sub = ac.createOscillator(), sg = ac.createGain();
    sub.type = 'sine'; sub.frequency.value = f; sg.gain.value = type === 'acid' ? 0.3 : 0.42;
    sub.connect(sg); sg.connect(g);
    var o = ac.createOscillator();
    o.type = type === 'sub' ? 'triangle' : 'sawtooth'; o.frequency.value = f;
    lp.type = 'lowpass';
    if (type === 'acid') {
      var acc = (step % 3 === 0) ? 1 : 0.4;
      lp.Q.value = 11; lp.frequency.setValueAtTime(260 + 2600 * acc * (0.6 + 0.4 * this.intensity), t); lp.frequency.exponentialRampToValueAtTime(220, t + 0.16);
    } else {
      lp.Q.value = 2; lp.frequency.setValueAtTime(type === 'sub' ? 400 : 900, t); lp.frequency.exponentialRampToValueAtTime(type === 'sub' ? 250 : 320, t + 0.12);
    }
    var og = ac.createGain(); og.gain.value = type === 'sub' ? 0.25 : type === 'acid' ? 0.42 : 0.38;
    o.connect(lp); lp.connect(og); og.connect(g);
    var end = Math.max(0.08, len * 0.9), a = 0.48 * v;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + 0.006);
    g.gain.setTargetAtTime(a * 0.75, t + 0.01, 0.06); g.gain.setValueAtTime(a * 0.75, t + end); g.gain.setTargetAtTime(0.0001, t + end, 0.018);
    g.connect(this.bassBus);
    sub.start(t); o.start(t); sub.stop(t + end + 0.12); o.stop(t + end + 0.12);
  };
  Track.prototype.chord = function (t, notes, len, v, kind) {
    var ac = this.ac, g = ac.createGain(), lp = ac.createBiquadFilter(), self = this;
    lp.type = 'lowpass'; lp.Q.value = 1.2;
    var n = notes.length, a = 0.16 * v / Math.sqrt(n), stop;
    if (kind === 'pad') {
      lp.frequency.setValueAtTime(700, t); lp.frequency.linearRampToValueAtTime(1600, t + len * 0.5); lp.frequency.linearRampToValueAtTime(900, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a * 0.9, t + Math.min(0.6, len * 0.3));
      g.gain.setValueAtTime(a * 0.9, t + len * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.6); stop = t + len + 0.7;
    } else if (kind === 'piano' || kind === 'rhodes') {
      lp.frequency.setValueAtTime(kind === 'piano' ? 4200 : 2600, t); lp.frequency.exponentialRampToValueAtTime(1200, t + 0.6);
      var d = kind === 'piano' ? Math.max(0.35, len * 1.4) : Math.max(0.5, len * 2);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a * 1.3, t + 0.004); g.gain.setTargetAtTime(a * 0.5, t + 0.01, 0.12);
      g.gain.setValueAtTime(a * 0.5, t + len); g.gain.setTargetAtTime(0.0001, t + len, d / 5); stop = t + len + d;
    } else if (kind === 'organ') {
      lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(1400, t + 0.15);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a * 1.15, t + 0.004); g.gain.setTargetAtTime(0.0001, t + 0.01, Math.max(0.05, len * 0.6)); stop = t + len * 3 + 0.1;
    } else { // stab
      var pk = this.def.hard ? 2600 : 3800;
      lp.frequency.setValueAtTime(pk, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.22);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a * 1.1, t + 0.003); g.gain.setTargetAtTime(0.0001, t + 0.01, Math.max(0.06, len * 0.55)); stop = t + len * 3 + 0.15;
    }
    notes.forEach(function (m, i) {
      var f = mtof(m);
      if (kind === 'rhodes' || kind === 'piano') {
        var c = ac.createOscillator(), md = ac.createOscillator(), mg = ac.createGain();
        c.type = kind === 'piano' ? 'triangle' : 'sine'; c.frequency.value = f;
        md.type = 'sine'; md.frequency.value = f * (kind === 'piano' ? 2 : 1);
        mg.gain.setValueAtTime(f * (kind === 'piano' ? 1.4 : 2.2), t); mg.gain.exponentialRampToValueAtTime(f * 0.08, t + 0.5);
        md.connect(mg); mg.connect(c.frequency); c.connect(lp);
        c.start(t); md.start(t); c.stop(stop); md.stop(stop);
      } else {
        [-1, 1].forEach(function (s) {
          var o = ac.createOscillator();
          o.type = kind === 'organ' ? (s < 0 ? 'square' : 'sine') : 'sawtooth';
          o.frequency.value = kind === 'organ' && s > 0 ? f * 2 : f;
          o.detune.value = kind === 'organ' ? 0 : s * (kind === 'pad' ? 11 : 7) + (i - n / 2) * 1.5;
          o.connect(lp); o.start(t); o.stop(stop);
        });
      }
    });
    lp.connect(g); g.connect(this.musF);
    var ds = ac.createGain(); ds.gain.value = kind === 'pad' ? 0.15 : 0.32; g.connect(ds); ds.connect(this.dlySend);
    var rs = ac.createGain(); rs.gain.value = kind === 'pad' ? 0.6 : 0.28; g.connect(rs); rs.connect(this.revSend);
  };
  Track.prototype.lead = function (t, midi, len, v, kindOverride) {
    var ac = this.ac, kind = kindOverride || this.def.lead, f = mtof(midi), g = ac.createGain(), o = ac.createOscillator(), stop, lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    var a = 0.075 * v;
    if (kind === 'bell') {
      var md = ac.createOscillator(), mg = ac.createGain(); md.frequency.value = f * 3.5; mg.gain.setValueAtTime(f * 1.6, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.7);
      md.connect(mg); mg.connect(o.frequency); o.type = 'sine'; o.frequency.value = f; lp.frequency.value = 6000;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a * 1.2, t + 0.004); g.gain.setTargetAtTime(0.0001, t + 0.01, 0.28); stop = t + 1.4; md.start(t); md.stop(stop);
    } else if (kind === 'marimba') {
      var o2 = ac.createOscillator(), g2 = ac.createGain(); o2.type = 'sine'; o2.frequency.value = f * 4; g2.gain.setValueAtTime(a * 0.5, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      o2.connect(g2); g2.connect(g); o2.start(t); o2.stop(t + 0.1);
      o.type = 'sine'; o.frequency.value = f; lp.frequency.value = 5000;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a * 1.5, t + 0.003); g.gain.setTargetAtTime(0.0001, t + 0.01, 0.09); stop = t + 0.6;
    } else if (kind === 'saw') {
      o.type = 'sawtooth'; o.frequency.value = f; lp.Q.value = 6; lp.frequency.setValueAtTime(3000, t); lp.frequency.exponentialRampToValueAtTime(600, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a * 0.8, t + 0.005); g.gain.setValueAtTime(a * 0.6, t + len); g.gain.setTargetAtTime(0.0001, t + len, 0.03); stop = t + len + 0.2;
    } else if (kind === 'clav') { // funky clavinet with an envelope "wah"
      o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'bandpass'; lp.Q.value = 5; lp.frequency.setValueAtTime(500, t); lp.frequency.exponentialRampToValueAtTime(2600, t + 0.05); lp.frequency.exponentialRampToValueAtTime(700, t + 0.2);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a * 1.6, t + 0.003); g.gain.setTargetAtTime(0.0001, t + Math.min(len, 0.12), 0.04); stop = t + 0.4;
    } else { // pluck
      o.type = 'square'; o.frequency.value = f; lp.Q.value = 3; lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.18);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a * 0.9, t + 0.003); g.gain.setTargetAtTime(0.0001, t + 0.01, 0.07); stop = t + 0.45;
    }
    o.connect(lp); lp.connect(g); g.connect(this.musF); o.start(t); o.stop(stop);
    var ds = ac.createGain(); ds.gain.value = 0.5; g.connect(ds); ds.connect(this.dlySend);
    var rs = ac.createGain(); rs.gain.value = 0.4; g.connect(rs); rs.connect(this.revSend);
  };
  Track.prototype.riser = function (t, dur) {
    var ac = this.ac, n = this.noiseSrc(t, dur), bp = ac.createBiquadFilter(), g = ac.createGain();
    bp.type = 'bandpass'; bp.Q.value = 2.5; bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(9000, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1, t + dur * 0.97); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(g); g.connect(this.lvl);
    var rs = ac.createGain(); rs.gain.value = 0.5; g.connect(rs); rs.connect(this.revSend);
  };
  Track.prototype.crash = function (t, v) {
    var ac = this.ac, n = this.noiseSrc(t, 1.6), hp = ac.createBiquadFilter(), g = ac.createGain();
    hp.type = 'highpass'; hp.frequency.value = 5500;
    g.gain.setValueAtTime(0.11 * v, t); g.gain.setTargetAtTime(0.0001, t + 0.01, 0.4);
    n.connect(hp); hp.connect(g); g.connect(this.drums);
    var rs = ac.createGain(); rs.gain.value = 0.5; g.connect(rs); rs.connect(this.revSend);
  };

  // ------------------------------------------------------------------ SFX (procedural)
  function sfxPlay(C, name, o) {
    var ac = C.ac, t = ac.currentTime + 0.005 + (o.delay || 0), vol = o.vol == null ? 1 : o.vol, rate = o.rate || 1;
    var out = ac.createGain(); out.gain.value = vol;
    var dest = out;
    if (o.pan && ac.createStereoPanner) { var p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); out.connect(p); p.connect(C.sfxGain); } else out.connect(C.sfxGain);
    function rev(node, amt) { var g = ac.createGain(); g.gain.value = amt; node.connect(g); g.connect(C.sfxRev); }
    function osc(type, f0, f1, dur, peak, at, att) {
      at = at || 0; var s = t + at, oo = ac.createOscillator(), g = ac.createGain();
      oo.type = type; oo.frequency.setValueAtTime(f0 * rate, s); if (f1 !== f0) oo.frequency.exponentialRampToValueAtTime(Math.max(1, f1 * rate), s + dur);
      g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(peak, s + (att || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
      oo.connect(g); g.connect(dest); oo.start(s); oo.stop(s + dur + 0.05); return { o: oo, g: g };
    }
    function noise(ftype, f0, f1, q, dur, peak, at, att) {
      at = at || 0; var s = t + at, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = C.noise; src.loop = true; f.type = ftype; f.Q.value = q || 1;
      f.frequency.setValueAtTime(f0 * rate, s); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1 * rate, s + dur);
      g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(peak, s + (att || 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
      src.connect(f); f.connect(g); g.connect(dest); src.start(s, Math.random() * 1.5); src.stop(s + dur + 0.05); return { g: g, f: f };
    }
    function thump(f0, f1, dur, peak, at) { return osc('sine', f0, f1, dur, peak, at, 0.002); }
    // a struck metal bell: inharmonic partials with long, uneven decays
    function bell(f, dur, peak, at) { [[1, 1], [2.76, 0.5], [5.4, 0.28], [8.93, 0.14], [0.5, 0.3]].forEach(function (pp, i) { osc('sine', f * pp[0], f * pp[0] * 0.998, dur / (1 + i * 0.6), peak * pp[1], at || 0, 0.002); }); }
    // a real whistle: a pure tone wobbling fast (the pea), with breath
    function whistle(f, dur, peak, at) { var s = t + (at || 0), o = ac.createOscillator(), lf = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f * rate; lf.frequency.value = 26; lg.gain.value = f * 0.06; lf.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(peak, s + 0.02); g.gain.setValueAtTime(peak, s + dur - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
      o.connect(g); g.connect(dest); o.start(s); lf.start(s); o.stop(s + dur + 0.05); lf.stop(s + dur + 0.05); noise('bandpass', 2600, 2600, 1, dur, peak * 0.4, at || 0, 0.02); }
    // crackle: n tiny random clicks spread over dur (fire, ice, sparks, debris)
    function crackle(n, dur, peak, f, at) { for (var ci = 0; ci < n; ci++) noise('bandpass', f * (0.6 + Math.random() * 0.9), f * 0.5, 2.5, 0.012 + Math.random() * 0.025, peak * (0.4 + Math.random() * 0.6), (at || 0) + Math.random() * dur); }
    function voice(at) { // cartoon "ooh~ / ahh~": sawtooth glottis through two vowel formants, with vibrato
      var V = [[[420, 820], [760, 1200]], [[300, 870], [420, 820]], [[760, 1200], [500, 1000]], [[350, 1900], [700, 1100]]][Math.random() * 4 | 0];
      var s = t + at, dur = 0.45 + Math.random() * 0.35, f0 = 210 + Math.random() * 120, up = Math.random() < 0.5;
      var o = ac.createOscillator(), lf = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * (up ? 0.85 : 1.25), s); o.frequency.linearRampToValueAtTime(f0 * (up ? 1.3 : 1.05), s + dur * 0.35); o.frequency.exponentialRampToValueAtTime(f0 * (up ? 0.9 : 0.7), s + dur);
      lf.frequency.value = 5.5 + Math.random() * 2; lg.gain.value = f0 * 0.035; lf.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(0.16, s + 0.06); g.gain.setValueAtTime(0.16, s + dur * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
      V.forEach(function (fv, k) { [0, 1].forEach(function (fi) { var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 7;
        bp.frequency.setValueAtTime(V[0][fi], s); bp.frequency.linearRampToValueAtTime(V[1][fi], s + dur); var gg = ac.createGain(); gg.gain.value = fi ? 0.5 : 1; if (k) return; o.connect(bp); bp.connect(gg); gg.connect(g); }); });
      var br = noise('bandpass', 1400, 900, 1.5, dur * 0.8, 0.03, at + 0.05, 0.15);
      g.connect(dest); rev(g, 0.35); o.start(s); lf.start(s); o.stop(s + dur + 0.05); lf.stop(s + dur + 0.05);
    }
    switch (name) {
      case 'step': noise('bandpass', 1100 + Math.random() * 700, 350, 1.4, 0.07, 0.22); thump(95 + Math.random() * 30, 50, 0.06, 0.32); noise('highpass', 3000, 2000, 1, 0.03, 0.05); break;
      case 'jump': noise('bandpass', 700, 1300, 1.2, 0.13, 0.35); noise('lowpass', 500, 200, 0.8, 0.08, 0.35); break; // push-off scuff + cloth
      case 'land': thump(90, 40, 0.14, 0.45); noise('lowpass', 1200, 250, 0.8, 0.12, 0.25); noise('bandpass', 2500, 1500, 1, 0.09, 0.07, 0.01); break;
      case 'punch': case 'windup': // wind-up whoosh (the punch leaves after a short delay)
        noise('bandpass', 300, 1500, 2.5, 0.2, 0.2, 0, 0.12); break;
      case 'whoosh': case 'dive': noise('bandpass', 1600, 350, 1.8, 0.28, 0.22, 0, 0.05); break;
      case 'hit': // fist on body: low thump + crack + cloth
        thump(150, 55, 0.18, 0.75); noise('bandpass', 2500, 900, 1.2, 0.07, 0.5); noise('lowpass', 900, 300, 1, 0.12, 0.35, 0.005);
        rev(out, 0.4); break;
      case 'grab': noise('bandpass', 1400, 700, 2, 0.08, 0.25); thump(200, 140, 0.06, 0.15); break;
      case 'throw': noise('bandpass', 500, 1800, 1.8, 0.32, 0.26, 0, 0.12); break;
      case 'knock': thump(80, 35, 0.28, 0.65); noise('lowpass', 700, 150, 1, 0.25, 0.4); noise('bandpass', 1800, 800, 1.2, 0.1, 0.1, 0.06); thump(70, 35, 0.15, 0.3, 0.11); break; // body hits the ground, then rolls
      case 'ko': thump(80, 30, 0.6, 0.8); noise('lowpass', 2000, 100, 1, 0.5, 0.4);
        thump(60, 30, 0.3, 0.4, 0.16); rev(out, 0.3); break;
      case 'beep': whistle(2900, 0.16, 0.13); break; // referee whistle tick
      case 'go': noise('highpass', 1500, 800, 0.7, 0.08, 0.9); thump(160, 50, 0.12, 0.6); noise('lowpass', 2000, 300, 0.7, 0.5, 0.25, 0.02); rev(out, 0.9); break; // starting pistol
      case 'cp': bell(1320, 1.1, 0.12); bell(1320, 0.9, 0.08, 0.14); rev(out, 0.4); break; // a bicycle bell ring
      case 'finish': [0, 0.22, 0.44, 0.66].forEach(function (d) { bell(880, 1.4, 0.1, d); }); // the finish-line bell, rung by hand
        sfxPlay(C, 'cheer', { vol: vol * 0.8, delay: 0.25 }); rev(out, 0.6); break;
      case 'bounce': thump(110, 55, 0.22, 0.6); osc('triangle', 70, 95, 0.3, 0.06, 0.02); noise('lowpass', 900, 300, 1, 0.2, 0.15); break; // taut membrane thump
      case 'boom': case 'explosion':
        thump(90, 28, 0.9, 1.0); noise('lowpass', 3500, 120, 0.7, 1.3, 0.8); noise('bandpass', 1800, 300, 1, 0.25, 0.5); crackle(14, 1.1, 0.12, 2500, 0.15); rev(out, 0.8); break;
      case 'power': noise('bandpass', 300, 1400, 1.2, 0.45, 0.2, 0, 0.25); noise('lowpass', 400, 150, 1, 0.3, 0.2, 0.25); rev(out, 0.3); break; // a gust of air
      case 'pick': [0, 0.07].forEach(function (d) { thump(240 + Math.random() * 60, 150, 0.06, 0.25, d); noise('bandpass', 1500, 900, 2, 0.05, 0.12, d); }); noise('bandpass', 3000, 2000, 1, 0.15, 0.04, 0.1); break; // wooden crate knocks + rattle
      case 'zap': case 'taser': noise('highpass', 2500, 2500, 1, 0.5, 0.1); crackle(40, 0.5, 0.25, 3500); thump(120, 60, 0.1, 0.25); break; // electric arcs
      case 'hook': case 'grapple': noise('bandpass', 1200, 3500, 3, 0.25, 0.15); noise('highpass', 4000, 4000, 4, 0.04, 0.15, 0.24); osc('triangle', 2400, 2300, 0.08, 0.04, 0.24); break; // rope zip + metal clink
      case 'swing': case 'batswing': noise('bandpass', 400, 2600, 2.2, 0.22, 0.35, 0, 0.12); break;
      case 'bat': case 'homerun': // wooden crack + heavy thump
        noise('bandpass', 3200, 1800, 3, 0.09, 0.6); thump(140, 50, 0.22, 0.75); crackle(5, 0.08, 0.15, 3000); rev(out, 0.4); break;
      case 'seagull': case 'mouette':
        [0, 0.22, 0.4].forEach(function (d, i) {
          var s = t + d, oo = ac.createOscillator(), g = ac.createGain(), f = (1300 + Math.random() * 300) * rate, vib = ac.createOscillator(), vg = ac.createGain();
          oo.type = 'sawtooth'; vib.frequency.value = 28; vg.gain.value = 60; vib.connect(vg); vg.connect(oo.frequency);
          oo.frequency.setValueAtTime(f * 0.8, s); oo.frequency.linearRampToValueAtTime(f * 1.15, s + 0.05); oo.frequency.exponentialRampToValueAtTime(f * 0.6, s + 0.18);
          var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 2;
          g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(i === 2 ? 0.12 : 0.18, s + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.2);
          oo.connect(bp); bp.connect(g); g.connect(dest); oo.start(s); vib.start(s); oo.stop(s + 0.25); vib.stop(s + 0.25);
        }); rev(out, 0.5); break;
      case 'dog': case 'chien':
        [0, 0.28].forEach(function (d) {
          var s = t + d, oo = ac.createOscillator(), g = ac.createGain(), bp = ac.createBiquadFilter(), f = (420 + Math.random() * 60) * rate;
          oo.type = 'sawtooth'; oo.frequency.setValueAtTime(f, s); oo.frequency.linearRampToValueAtTime(f * 1.35, s + 0.03); oo.frequency.exponentialRampToValueAtTime(f * 0.7, s + 0.13);
          bp.type = 'bandpass'; bp.frequency.setValueAtTime(900, s); bp.frequency.linearRampToValueAtTime(1500, s + 0.04); bp.Q.value = 3;
          g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(0.32, s + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.15);
          oo.connect(bp); bp.connect(g); g.connect(dest); oo.start(s); oo.stop(s + 0.18);
          noise('bandpass', 1200, 800, 2, 0.08, 0.08, d);
        }); rev(out, 0.4); break;
      case 'cheer': case 'crowd': // crowd: many band-passed noises with vowel-ish formants + random "yeah" pitches
        for (var i = 0; i < 6; i++) {
          var d = Math.random() * 0.25, s2 = t + d, n2 = noise('bandpass', 500 + i * 220, 700 + i * 260, 4, 1.4 + Math.random() * 0.5, 0.06, d, 0.25);
          n2.g.gain.cancelScheduledValues(s2); n2.g.gain.setValueAtTime(0.0001, s2); n2.g.gain.linearRampToValueAtTime(0.07, s2 + 0.25); n2.g.gain.setTargetAtTime(0.0001, s2 + 0.8, 0.25);
        }
        for (i = 0; i < 5; i++) { var f = 220 + Math.random() * 260; osc('sawtooth', f, f * (1.1 + Math.random() * 0.3), 0.5, 0.015, Math.random() * 0.4, 0.08); }
        rev(out, 0.7); break;
      case 'splash': case 'plouf': noise('lowpass', 4000, 500, 0.8, 0.45, 0.45); thump(120, 50, 0.12, 0.3); for (var bi = 0; bi < 7; bi++) osc('sine', 500 + Math.random() * 900, 900 + Math.random() * 900, 0.04, 0.04, 0.12 + Math.random() * 0.5); noise('highpass', 3000, 2000, 1, 0.7, 0.08, 0.15, 0.2); break; // water + bubbles + droplets
      case 'rcbeep': osc('sine', 1500, 1500, 0.06, 0.05); osc('sine', 1500, 1500, 0.06, 0.05, 0.1); break;
      case 'buzzer': whistle(2700, 0.25, 0.14); whistle(2700, 0.5, 0.14, 0.32); break; // referee: foul
      case 'click': noise('bandpass', 3500, 2500, 2, 0.015, 0.2); thump(900, 600, 0.012, 0.08, 0.008); break; // mechanical switch
      case 'ui': noise('bandpass', 3000, 2200, 2, 0.012, 0.16); noise('bandpass', 2000, 1600, 2, 0.01, 0.1, 0.035); break; // button press + release
      case 'airhorn': (function () { var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; lp.connect(dest); var d0 = dest; dest = lp; osc('sawtooth', 311, 308, 1.1, 0.1); osc('sawtooth', 392, 389, 1.1, 0.08); noise('bandpass', 700, 700, 1, 1.1, 0.06); dest = d0; })(); rev(out, 0.5); break; // a real truck/train horn
      case 'scratch': noise('bandpass', 600, 2800, 3, 0.12, 0.3); noise('bandpass', 2600, 500, 3, 0.12, 0.3, 0.12); break;
      case 'kaching': bell(2100, 0.6, 0.08); crackle(10, 0.25, 0.12, 4000, 0.05); thump(180, 90, 0.1, 0.25, 0.12); break; // till bell + coins + drawer
      case 'wow': sfxPlay(C, 'cheer', { vol: vol * 0.5 }); break;
      case 'piaf': [0, 0.09, 0.2, 0.27].forEach(function (d, i) { var f = 3000 + Math.random() * 1200; osc('sine', f, f * (i % 2 ? 0.7 : 1.3), 0.05 + Math.random() * 0.03, 0.07, d, 0.005); }); break; // a real bird chirp
      case 'flap': noise('bandpass', 900, 380, 1.4, 0.13, 0.3); noise('bandpass', 700, 300, 1.4, 0.1, 0.2, 0.06); break;
      case 'howl': osc('sawtooth', 260, 560, 0.45, 0.09); osc('sawtooth', 560, 600, 0.5, 0.09, 0.42); osc('sawtooth', 600, 380, 0.6, 0.08, 0.9); osc('sine', 520, 600, 1.2, 0.1, 0.4); break;
      case 'growl': noise('lowpass', 300, 180, 2, 0.4, 0.4); osc('sawtooth', 90, 70, 0.4, 0.12); break;
      case 'dash': noise('bandpass', 600, 2400, 1.4, 0.3, 0.32, 0, 0.05); noise('lowpass', 600, 200, 1, 0.2, 0.15, 0.1); break;
      case 'boing': thump(100, 45, 0.18, 0.5); noise('bandpass', 400, 2000, 1.4, 0.35, 0.25, 0.02, 0.08); break; // heavy push-off + rush of air
      case 'riser': noise('bandpass', 300, 2500, 1, 1.4, 0.13, 0, 1.2); break; // wind building up
      case 'flame': noise('lowpass', 600, 300, 0.7, 0.6, 0.2, 0, 0.08); crackle(16, 0.6, 0.12, 2200); break; // fire whoosh + crackles
      case 'ice': noise('highpass', 3500, 2500, 1, 0.25, 0.12); crackle(18, 0.35, 0.18, 4500); thump(200, 120, 0.08, 0.2); break; // freezing crackle + crack
      case 'dropstab': osc('sawtooth', 220, 220, 0.25, 0.1); osc('sawtooth', 277, 277, 0.25, 0.08); osc('sawtooth', 330, 330, 0.25, 0.08); osc('sine', 55, 40, 0.4, 0.4); rev(out, 0.6); break;
      default: return false;
    }
    return true;
  }
  // looping sfx: rc motor, crowd bed
  function loopSfx(C, name, o) {
    var ac = C.ac, out = ac.createGain(), nodes = [], set;
    out.gain.value = 0.0001; out.connect(C.sfxGain);
    var tgt = o.vol == null ? 1 : o.vol;
    out.gain.setTargetAtTime(tgt, ac.currentTime, 0.05);
    if (name === 'rc' || name === 'motor') {
      var oo = ac.createOscillator(), lp = ac.createBiquadFilter(), am = ac.createOscillator(), amg = ac.createGain(), g = ac.createGain();
      oo.type = 'sawtooth'; oo.frequency.value = 95; am.type = 'square'; am.frequency.value = 38; amg.gain.value = 0.06; g.gain.value = 0.1;
      lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 4;
      am.connect(amg); amg.connect(g.gain); oo.connect(lp); lp.connect(g); g.connect(out); oo.start(); am.start(); nodes.push(oo, am);
      set = function (p) { if (p.rate != null) { oo.frequency.setTargetAtTime(95 * p.rate, ac.currentTime, 0.05); am.frequency.setTargetAtTime(38 * p.rate, ac.currentTime, 0.05); lp.frequency.setTargetAtTime(900 + 900 * p.rate, ac.currentTime, 0.05); } };
    } else { // crowd bed
      for (var i = 0; i < 4; i++) {
        var src = ac.createBufferSource(), f = ac.createBiquadFilter(), gg = ac.createGain();
        src.buffer = C.noise; src.loop = true; f.type = 'bandpass'; f.frequency.value = 450 + i * 380; f.Q.value = 3; gg.gain.value = 0.05;
        src.connect(f); f.connect(gg); gg.connect(out); src.start(0, Math.random()); nodes.push(src);
      }
      set = function () { };
    }
    return {
      set: function (p) { if (p.vol != null) out.gain.setTargetAtTime(p.vol, ac.currentTime, 0.05); set(p); },
      stop: function () { out.gain.setTargetAtTime(0.0001, ac.currentTime, 0.06); setTimeout(function () { nodes.forEach(function (n) { try { n.stop(); } catch (e) { } }); try { out.disconnect(); } catch (e) { } }, 400); }
    };
  }

  // ------------------------------------------------------------------ live engine
  var C = null, cur = null, olds = [], timer = null, intensity = 0, pending = null;
  function ensure() {
    if (C) return C;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { C = makeCore(new AC({ latencyHint: 'interactive' })); } catch (e) { try { C = makeCore(new AC()); } catch (e2) { return null; } }
    timer = setInterval(tick, 25);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
    return C;
  }
  function tick() {
    if (!C || C.ac.state !== 'running') return;
    var now = C.ac.currentTime, ahead = now + 0.15;
    if (cur) { cur.intensity += (intensity - cur.intensity) * 0.08; if (cur.nextTime < now - 0.5) cur.nextTime = now + 0.05; cur.schedule(ahead); }
    olds = olds.filter(function (o) { if (now > o.stopAt) { o.dispose(); return false; } o.schedule(Math.min(ahead, o.stopAt)); return true; });
    // intensity tone
    var tf = 11000 + 9000 * intensity;
    C.tone.frequency.setTargetAtTime(tf, now, 0.3); C.shelf.gain.setTargetAtTime(-1.5 + 4 * intensity, now, 0.3);
  }
  function resolve(id) { if (id == null) return 'menu'; if (TRACKS[id]) return id; if (ALIAS[id] != null) return ALIAS[id]; return 'replay'; }

  var A = window.Audio2 = {
    TRACKS: TRACKS,
    ctx: function () { return C ? C.ac : null; },
    unlock: function () {
      var c = ensure(); if (!c) return;
      if (c.ac.state !== 'running') { try { c.ac.resume().then(function () { if (pending) { var p = pending; pending = null; A.play(p.id, p.opts); } }); } catch (e) { } }
      else if (pending) { var p = pending; pending = null; A.play(p.id, p.opts); }
    },
    play: function (trackId, opts) {
      opts = opts || {};
      var id = resolve(trackId);
      var c = ensure(); if (!c) return;
      if (c.ac.state !== 'running') { pending = { id: id, opts: opts }; try { c.ac.resume(); } catch (e) { } return; }
      if (cur && cur.id === id && !opts.restart && !cur.stopAt) return;
      var now = c.ac.currentTime, fade = opts.fade == null ? 1.5 : opts.fade;
      if (cur) { cur.fadeOut(now, fade); olds.push(cur); }
      var def = TRACKS[id], T = new Track(c, id, def);
      var t0 = now + 0.06, startBar = 0, bar = T.s16 * 16;
      if (opts.goIn != null && opts.goIn > 0) {
        // the groove (section A) lands exactly on GO
        var intro = T.arr[0].bars, nb = Math.min(intro, Math.floor(opts.goIn / bar));
        startBar = intro - nb; t0 = now + (opts.goIn - nb * bar);
        startBar += opts.skip || 0; // short courses: start later in the arrangement so the drop comes sooner
      }
      T.intensity = intensity;
      T.start(t0, startBar, Math.min(fade, 0.8));
      cur = T; tick();
    },
    stop: function (fade) {
      if (!C || !cur) { pending = null; return; }
      cur.fadeOut(C.ac.currentTime, fade == null ? 1.2 : fade); olds.push(cur); cur = null;
    },
    current: function () { return cur ? cur.id : null; },
    bpm: function () { return cur ? cur.def.bpm : 120; },
    setIntensity: function (x) { intensity = Math.max(0, Math.min(1, +x || 0)); },
    volume: function (music, sfx) {
      if (music != null) settings.music = Math.max(0, Math.min(1, +music));
      if (sfx != null) settings.sfx = Math.max(0, Math.min(1, +sfx));
      if (music != null || sfx != null) persist();
      applyVol();
      return { music: settings.music, sfx: settings.sfx, mute: settings.mute };
    },
    mute: function (on) { settings.mute = on == null ? !settings.mute : !!on; persist(); applyVol(); syncUI(); return settings.mute; },
    duck: function (on, fade) {
      if (!C) return; var g = C.duck.gain, now = C.ac.currentTime;
      g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(on ? 0 : 1, now + (fade == null ? 0.8 : fade));
    },
    musicOut: function () { var c = ensure(); return c ? c.musicExt : null; },
    setBass: function () { },
    sfx: function (name, opts) {
      var c = ensure(); if (!c || c.ac.state !== 'running') { if (c) try { c.ac.resume(); } catch (e) { } return false; }
      try { return sfxPlay(c, name, opts || {}); } catch (e) { return false; }
    },
    loop: function (name, opts) {
      var c = ensure(); if (!c) return { set: function () { }, stop: function () { } };
      return loopSfx(c, name, opts || {});
    },
    mountUI: mountUI,
    _offline: function (trackId, seconds, startBar, intens, musicVol) {
      var sr = 44100, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      var ac = new OAC(2, Math.ceil(sr * seconds), sr), c = makeCore(ac), T = new Track(c, resolve(trackId), TRACKS[resolve(trackId)]);
      T.intensity = intens || 0;
      if (musicVol != null) c.musicGain.gain.value = musicVol;
      T.start(0.01, startBar || 0, 0.05); T.schedule(seconds);
      return ac.startRendering();
    },
    _offlineSfx: function (names) {
      var sr = 44100, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, per = 1.4;
      var ac = new OAC(2, Math.ceil(sr * per * names.length + sr), sr), c = makeCore(ac);
      // offline currentTime stays 0: use per-sound delays
      names.forEach(function (n, i) { sfxPlay(c, n, { delay: i * per }); });
      return ac.startRendering();
    }
  };
  function applyVol() {
    if (!C) return; var now = C.ac.currentTime;
    C.musicGain.gain.setTargetAtTime(settings.mute ? 0 : settings.music, now, 0.05);
    C.sfxGain.gain.setTargetAtTime(settings.mute ? 0 : settings.sfx, now, 0.05);
  }

  // ------------------------------------------------------------------ volume widget
  var ui = null;
  function syncUI() {
    if (!ui) return;
    ui.querySelector('.a2-btn').textContent = settings.mute || settings.music + settings.sfx === 0 ? 'MUET' : 'SON';
    ui.querySelector('.a2-btn').setAttribute('aria-pressed', settings.mute ? 'true' : 'false');
    ui.querySelector('#a2Music').value = Math.round(settings.music * 100);
    ui.querySelector('#a2Sfx').value = Math.round(settings.sfx * 100);
  }
  function mountUI(parent) {
    if (ui) return ui;
    var css = '#a2ui{position:fixed;right:10px;bottom:28px;z-index:30;font-family:Inter,Arial,sans-serif;user-select:none}' +
      '#a2ui .a2-btn{width:40px;height:40px;border-radius:50%;border:0;background:rgba(15,17,20,.75);color:#fff;font-size:19px;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.4)}' +
      '#a2ui .a2-btn:focus-visible{outline:3px solid #ff6a13}' +
      '#a2ui .a2-pop{display:none;position:absolute;right:0;bottom:48px;background:#f3efe6;color:#15171a;border-radius:6px;border-top:5px solid #ff6a13;padding:10px 14px 12px;width:210px;box-shadow:5px 5px 0 rgba(0,0,0,.45)}' +
      '#a2ui.open .a2-pop{display:block}' +
      '#a2ui label{display:block;font-weight:700;font-size:12px;margin:6px 0 2px;color:#4a4f55}' +
      '#a2ui input[type=range]{width:100%;accent-color:#ff6a13}' +
      '#a2ui .a2-mute{margin-top:8px;font:700 13px Inter,Arial,sans-serif;background:#15171a;color:#fff;border:0;border-radius:4px;padding:6px 10px;cursor:pointer;width:100%}';
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    ui = document.createElement('div'); ui.id = 'a2ui';
    ui.innerHTML = '<div class="a2-pop" role="dialog" aria-label="Volume"><label for="a2Music">Musique</label><input type="range" id="a2Music" min="0" max="100">' +
      '<label for="a2Sfx">Effets sonores</label><input type="range" id="a2Sfx" min="0" max="100"><button class="a2-mute" type="button">Couper le son</button></div>' +
      '<button class="a2-btn" type="button" title="Volume" aria-label="Volume"></button>';
    (parent || document.body).appendChild(ui);
    var btn = ui.querySelector('.a2-btn');
    btn.addEventListener('click', function (e) { e.stopPropagation(); A.unlock(); ui.classList.toggle('open'); });
    ui.querySelector('.a2-mute').addEventListener('click', function () { A.unlock(); A.mute(); this.textContent = settings.mute ? 'Remettre le son' : 'Couper le son'; });
    ui.querySelector('#a2Music').addEventListener('input', function () { A.unlock(); settings.mute = false; A.volume(this.value / 100, null); syncUI(); });
    ui.querySelector('#a2Sfx').addEventListener('input', function () { A.unlock(); settings.mute = false; A.volume(null, this.value / 100); syncUI(); });
    ui.querySelector('#a2Sfx').addEventListener('change', function () { A.sfx('punch'); setTimeout(function () { A.sfx('hit'); }, 160); });
    document.addEventListener('pointerdown', function (e) { if (ui && !ui.contains(e.target)) ui.classList.remove('open'); });
    ui.querySelector('.a2-mute').textContent = settings.mute ? 'Remettre le son' : 'Couper le son';
    syncUI();
    return ui;
  }
  // auto-unlock on the first gesture
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { window.addEventListener(ev, function () { A.unlock(); }, { capture: true, passive: true }); });
})();
