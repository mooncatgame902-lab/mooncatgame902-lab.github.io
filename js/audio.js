/* 音效與配樂：全部以 WebAudio 即時合成，沒有任何音檔。 */
window.SND = (function () {
  'use strict';
  let ac, master, mus, sfx, rev, vol = { m: .5, s: .7 }, track = null, timer = null, step = 0, nextT = 0;
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { ac = new A(); } catch (e) { return; }
    master = ac.createDynamicsCompressor(); master.connect(ac.destination);
    mus = ac.createGain(); sfx = ac.createGain(); mus.connect(master); sfx.connect(master);
    const len = ac.sampleRate * 2.2, b = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    rev = ac.createConvolver(); rev.buffer = b; const rg = ac.createGain(); rg.gain.value = .5; rev.connect(rg); rg.connect(mus);
    apply(); if (track) loop();
  }
  function apply() { if (!ac) return; mus.gain.setTargetAtTime(vol.m * .55, ac.currentTime, .1); sfx.gain.setTargetAtTime(vol.s, ac.currentTime, .02); }
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  function tone(f, t, d, type, g, out, o = {}) { const os = ac.createOscillator(), ga = ac.createGain(); os.type = type; os.frequency.setValueAtTime(f, t); if (o.to) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + d); ga.gain.setValueAtTime(0.0001, t); ga.gain.linearRampToValueAtTime(g, t + (o.a || .005)); ga.gain.exponentialRampToValueAtTime(.0001, t + d); let n = os; if (o.lp) { const f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; os.connect(f2); n = f2; } n.connect(ga); ga.connect(out); if (o.rev) ga.connect(rev); os.start(t); os.stop(t + d + .05); }
  let nb; function noise(t, d, g, f, q, out, o = {}) { if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const x = nb.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = o.t || 'bandpass'; fl.frequency.setValueAtTime(f, t); if (o.to) fl.frequency.exponentialRampToValueAtTime(o.to, t + d); fl.Q.value = q; const ga = ac.createGain(); ga.gain.setValueAtTime(.0001, t); ga.gain.linearRampToValueAtTime(g, t + (o.a || .004)); ga.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(fl); fl.connect(ga); ga.connect(out); if (o.rev) ga.connect(rev); s.start(t, Math.random()); s.stop(t + d + .05); }
  const FX = {
    click: t => { noise(t, .04, .25, 2600, 2, sfx); tone(520, t, .05, 'triangle', .12, sfx); },
    hover: t => noise(t, .025, .05, 4200, 3, sfx),
    draw: t => noise(t, .09, .16, 1800, 1.2, sfx, { to: 4600 }),
    play: t => { noise(t, .13, .25, 900, .8, sfx, { to: 3000 }); tone(220, t, .1, 'triangle', .1, sfx, { to: 330 }); },
    slash: t => { noise(t, .16, .55, 5200, .9, sfx, { to: 900 }); noise(t + .04, .1, .4, 240, .8, sfx); tone(150, t + .03, .13, 'sine', .45, sfx, { to: 55 }); },
    heavy: t => { noise(t, .22, .6, 3600, .7, sfx, { to: 300 }); tone(120, t + .03, .32, 'sine', .8, sfx, { to: 36 }); noise(t + .03, .2, .5, 160, .7, sfx); },
    block: t => { [1, 1.51, 2.34, 3.1].forEach((m, i) => tone(620 * m, t, .22 - i * .03, 'triangle', .13 / (i + 1), sfx)); noise(t, .06, .3, 3200, 1.5, sfx); },
    armor: t => { tone(300, t, .16, 'triangle', .2, sfx, { to: 420 }); tone(740, t + .04, .2, 'sine', .08, sfx); },
    heal: t => [72, 76, 79, 84].forEach((n, i) => tone(hz(n), t + i * .055, .35, 'sine', .12, sfx, { rev: 1 })),
    buff: t => [62, 69, 74].forEach((n, i) => tone(hz(n), t + i * .05, .28, 'triangle', .13, sfx)),
    debuff: t => [58, 55, 51].forEach((n, i) => tone(hz(n), t + i * .06, .26, 'sawtooth', .07, sfx, { lp: 900 })),
    magic: t => { tone(880, t, .35, 'sine', .16, sfx, { to: 220, rev: 1 }); tone(1320, t, .25, 'triangle', .07, sfx, { to: 500 }); noise(t, .25, .2, 2600, 3, sfx, { to: 600 }); },
    thunder: t => { noise(t, .5, .8, 1800, .4, sfx, { to: 90, t: 'lowpass' }); noise(t, .07, .7, 6000, .6, sfx); tone(70, t, .5, 'sawtooth', .3, sfx, { to: 30, lp: 300 }); },
    boom: t => { noise(t, .8, 1, 900, .3, sfx, { to: 50, t: 'lowpass' }); tone(90, t, .7, 'sine', .9, sfx, { to: 24 }); },
    die: t => { noise(t, .5, .35, 700, .6, sfx, { to: 120 }); tone(196, t, .5, 'sawtooth', .1, sfx, { to: 60, lp: 700 }); },
    coin: t => { tone(1318, t, .09, 'square', .05, sfx); tone(1760, t + .07, .24, 'square', .05, sfx); },
    relic: t => [67, 74, 79, 83, 86].forEach((n, i) => tone(hz(n), t + i * .07, .7, 'sine', .12, sfx, { rev: 1 })),
    step: t => { noise(t, .07, .35, 260, 1, sfx); noise(t + .16, .07, .28, 220, 1, sfx); },
    forge: t => { for (let k = 0; k < 3; k++) [1, 2.76, 5.4].forEach((m, i) => tone(820 * m, t + k * .2, .4, 'sine', .15 / (i + 1), sfx, { rev: 1 })); },
    fire: t => noise(t, .7, .35, 600, .5, sfx, { to: 1400, a: .1 }),
    turn: t => { tone(hz(62), t, .5, 'triangle', .14, sfx, { rev: 1 }); tone(hz(69), t + .07, .5, 'triangle', .11, sfx, { rev: 1 }); },
    win: t => [62, 66, 69, 74, 78, 81].forEach((n, i) => tone(hz(n), t + i * .1, 1, 'triangle', .13, sfx, { rev: 1 })),
    lose: t => [62, 58, 55, 50, 43].forEach((n, i) => tone(hz(n), t + i * .22, 1.3, 'triangle', .14, sfx, { rev: 1 })),
    boss: t => { tone(55, t, 1.8, 'sawtooth', .3, sfx, { lp: 260, a: .3, rev: 1 }); tone(58.3, t, 1.8, 'sawtooth', .25, sfx, { lp: 260, a: .3 }); FX.boom(t + .1); },
  };
  /* 配樂：以和弦進行＋撥弦琶音＋鼓點組成，依畫面切換 */
  const TR = {
    title: { bpm: 66, ch: [[50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64], [45, 52, 57, 61]], arp: [0, 2, 1, 3, 2, 1, 3, 2], mel: [74, 0, 0, 77, 0, 76, 0, 0, 74, 0, 0, 0, 70, 0, 72, 0, 72, 0, 0, 76, 0, 74, 0, 0, 73, 0, 0, 0, 69, 0, 0, 0], drum: 0, g: .8 },
    map: { bpm: 78, ch: [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59], [40, 47, 52, 56]], arp: [0, 1, 2, 3, 1, 2, 3, 2], mel: [0, 0, 69, 0, 72, 0, 71, 0, 69, 0, 0, 0, 65, 0, 0, 0, 0, 0, 67, 0, 71, 0, 74, 0, 72, 0, 71, 0, 68, 0, 0, 0], drum: 1, g: .75 },
    battle: { bpm: 122, ch: [[38, 45, 50, 53], [38, 45, 50, 53], [34, 41, 46, 50], [36, 43, 48, 52]], arp: [0, 0, 2, 0, 3, 0, 2, 1], mel: [0, 0, 0, 0, 74, 0, 72, 0, 69, 0, 0, 0, 0, 0, 65, 67, 70, 0, 0, 0, 69, 0, 67, 0, 64, 0, 67, 0, 0, 0, 0, 0], drum: 2, g: .8 },
    boss: { bpm: 138, ch: [[36, 43, 48, 51], [32, 39, 44, 48], [34, 41, 46, 49], [31, 38, 43, 47]], arp: [0, 0, 3, 0, 2, 0, 3, 1], mel: [72, 0, 0, 75, 0, 0, 74, 0, 72, 0, 0, 68, 0, 0, 0, 0, 70, 0, 0, 73, 0, 0, 72, 0, 71, 0, 0, 67, 0, 74, 0, 0], drum: 3, g: .9 },
    camp: { bpm: 60, ch: [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]], arp: [0, 1, 2, 1, 3, 2, 1, 2], mel: [76, 0, 0, 0, 74, 0, 72, 0, 0, 0, 69, 0, 0, 0, 0, 0, 72, 0, 0, 0, 69, 0, 67, 0, 0, 0, 67, 0, 71, 0, 0, 0], drum: 0, g: .8 },
  };
  function pluck(n, t, g) { tone(hz(n), t, 1.1, 'triangle', g, mus, { lp: 2200, rev: 1 }); tone(hz(n) * 2, t, .5, 'sine', g * .3, mus); }
  function loop() {
    clearInterval(timer); if (!ac || !track) return; step = 0; nextT = ac.currentTime + .1;
    timer = setInterval(() => {
      if (!track || document.hidden) { nextT = ac.currentTime + .1; return; } const T = TR[track], sp = 60 / T.bpm / 2;
      while (nextT < ac.currentTime + .3) {
        const bar = Math.floor(step / 8) % T.ch.length, i = step % 8, C = T.ch[bar], t = nextT + Math.random() * .008, g = T.g;
        pluck(C[T.arp[i]] + 12, t, .1 * g * (i ? .8 : 1.1));
        if (i === 0) { tone(hz(C[0] - (T.drum > 1 ? 0 : 12)), t, sp * 8, 'triangle', .16 * g, mus, { a: .05 }); C.slice(1).forEach(n => tone(hz(n), t, sp * 9, 'sawtooth', .016 * g, mus, { lp: 700, a: .5, rev: 1 })); }
        const m = T.mel[step % 32], ph = Math.floor(step / 32) % 4; if (m && (ph !== 1 || T.drum > 1)) { tone(hz(m + (ph === 3 ? 12 : 0)), t, sp * 3.2, 'sine', .085 * g, mus, { a: .03, rev: 1 }); tone(hz(m + (ph === 3 ? 12 : 0)) * 2.001, t, sp * 2, 'triangle', .014 * g, mus, { rev: 1 }); }
        if (T.drum === 1 && i % 4 === 0) noise(t, .12, .05 * g, 180, 1, mus);
        if (T.drum > 1) { if (i === 0 || i === 3 || (T.drum === 3 && i === 6)) tone(105, t, .2, 'sine', .34 * g, mus, { to: 42 }); if (i === 4) noise(t, .15, .14 * g, 1700, .7, mus, { rev: 1 }); if (i % 2 || T.drum === 3) noise(t, .035, .035 * g, 7500, 1.5, mus); }
        step++; nextT += sp;
      }
    }, 60);
  }
  return {
    init, play(n) { if (!ac || ac.state !== 'running' || !FX[n]) return; try { FX[n](ac.currentTime); } catch (e) { } },
    music(n) { if (track === n) return; track = n; if (ac) loop(); }, set(m, s) { vol.m = m; vol.s = s; apply(); },
  };
})();
