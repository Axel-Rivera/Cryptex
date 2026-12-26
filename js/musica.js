/* Música y efectos originales, sintetizados con Web Audio (sin archivos).
   Pieza lenta en re menor: bordón, coro, cuerdas en ostinato, campanas y violín. */
(function () {
  'use strict';
  const BEAT = 60 / 66, EIGHTH = BEAT / 2;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  // Cada compás: bajo, acorde del coro (MIDI) y arpegio de cuerdas
  const BARS = [
    { b: 38, c: [57, 62, 65, 69] }, { b: 36, c: [57, 62, 65, 69] }, { b: 34, c: [58, 62, 65, 70] }, { b: 33, c: [57, 61, 64, 69] },
    { b: 31, c: [58, 62, 67, 70] }, { b: 41, c: [57, 62, 65, 69] }, { b: 40, c: [55, 58, 64, 70] }, { b: 33, c: [57, 62, 64, 69] },
    { b: 41, c: [57, 60, 65, 72] }, { b: 40, c: [55, 60, 64, 72] }, { b: 38, c: [57, 62, 65, 74] }, { b: 34, c: [58, 62, 65, 74] },
    { b: 31, c: [58, 62, 67, 74] }, { b: 34, c: [58, 65, 70, 74] }, { b: 33, c: [57, 62, 64, 73] }, { b: 33, c: [57, 61, 64, 73] }
  ];
  // [compás, tiempo, nota, duración en tiempos]
  const BELLS = [[0, 0, 86, 4], [1, 2, 81, 3], [2, 1, 82, 3], [3, 2.5, 85, 3], [4, 0, 79, 3], [5, 2, 81, 3], [6, 1, 88, 3], [7, 3, 81, 2]];
  const VIOLIN = [
    [8, 0, 69, 3], [8, 3, 72, 1], [9, 0, 76, 2], [9, 2, 72, 2], [10, 0, 74, 3], [10, 3, 77, 1], [11, 0, 74, 4],
    [12, 0, 70, 2], [12, 2, 74, 2], [13, 0, 77, 3], [13, 3, 74, 1], [14, 0, 76, 3], [14, 3, 74, 1], [15, 0, 73, 4]
  ];

  let ctx, master, music, wet, sfx, noise, timer = null, step = 0, nextT = 0, drone = null;
  let muted = window.Sello.store.get('mute', false), playing = false;

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // reverberación de cripta
    const len = ctx.sampleRate * 3.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len; lp += ((Math.random() * 2 - 1) - lp) * (0.55 - 0.45 * t);
        d[i] = lp * Math.pow(1 - t, 2.6);
      }
    }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    wet = ctx.createGain(); wet.gain.value = 0.9; wet.connect(conv).connect(master);
    music = ctx.createGain(); music.gain.value = 0; music.connect(master); music.connect(wet);
    sfx = ctx.createGain(); sfx.gain.value = 0.8; sfx.connect(master);
    const sw = ctx.createGain(); sw.gain.value = 0.25; sfx.connect(sw).connect(wet);
    return true;
  }
  const wake = () => { if (init() && ctx.state === 'suspended' && !document.hidden) ctx.resume(); };

  function env(t, a, d, r, peak) {
    const g = ctx.createGain(), e = Math.max(t + a, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, e);
    g.gain.exponentialRampToValueAtTime(0.0001, e + r);
    return [g, e + r + 0.05];
  }
  function osc(type, f, t, end, detune, dest) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune;
    o.connect(dest); o.start(t); o.stop(end); return o;
  }
  function choir(note, t, dur, vol) {
    const [g, end] = env(t, 1.1, dur, 1.8, vol);
    for (const [f, q, a] of [[560, 5, 1], [1050, 8, 0.45], [2500, 10, 0.12]]) {
      const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
      const k = ctx.createGain(); k.gain.value = a; b.connect(k).connect(g);
      for (const d of [-9, 8]) osc('sawtooth', hz(note), t, end, d, b);
    }
    g.connect(music);
  }
  function string(note, t, dur, vol, cut) {
    const [g, end] = env(t, 0.03, dur * 0.5, dur * 0.7, vol);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t);
    f.frequency.exponentialRampToValueAtTime(cut * 0.4, end);
    osc('sawtooth', hz(note), t, end, -5, f); osc('sawtooth', hz(note), t, end, 6, f);
    f.connect(g).connect(music);
  }
  function violin(note, t, dur, vol) {
    const [g, end] = env(t, 0.35, dur, 0.7, vol);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1900;
    const o = osc('sawtooth', hz(note), t, end, 0, f);
    const v = ctx.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(11, t + 0.9);
    osc('sine', 5.2, t, end, 0, v); v.connect(o.detune);
    f.connect(g).connect(music);
  }
  function bell(note, t, dur, vol, dest) {
    const [g, end] = env(t, 0.004, 0, dur * BEAT + 1.4, vol);
    const c = osc('sine', hz(note), t, end, 0, g);
    const m = ctx.createGain(); m.gain.setValueAtTime(hz(note) * 1.6, t); m.gain.exponentialRampToValueAtTime(1, t + 1.1);
    osc('sine', hz(note) * 3.51, t, end, 0, m); m.connect(c.frequency);
    g.connect(dest || music);
  }

  function schedule() {
    while (nextT < ctx.currentTime + 0.9) {
      const loop = Math.floor(step / 128), s = step % 128, bar = s >> 3, e = s % 8, B = BARS[bar], t = nextT;
      if (e === 0) {
        B.c.forEach((n, i) => choir(n, t, BEAT * 3.4, i === 3 ? 0.075 : 0.06));
        string(B.b, t, BEAT * 4, 0.12, 420);
      }
      if (loop > 0 || bar >= 4) { // el ostinato entra en el quinto compás
        const pat = [0, 2, 1, 2, 3, 2, 1, 2][e];
        string(B.c[pat] - 12, t, EIGHTH * 1.1, (e % 4 === 0 ? 0.06 : 0.036) * (bar >= 8 ? 1.25 : 1), bar >= 8 ? 1500 : 1000);
      }
      for (const [b, q, n, d] of BELLS) if (b === bar && q * 2 === e) bell(n, t, d, 0.045);
      for (const [b, q, n, d] of VIOLIN) if (b === bar && q * 2 === e) violin(n, t, d * BEAT * 0.9, 0.05);
      if (e === 0 && bar % 4 === 0) boom(t, 0.22, music);
      nextT += EIGHTH; step++;
    }
  }
  function boom(t, vol, dest) {
    const [g, end] = env(t, 0.01, 0, 1.6, vol), o = osc('sine', 62, t, end, 0, g);
    o.frequency.exponentialRampToValueAtTime(34, t + 0.7); g.connect(dest);
  }
  function hiss(t, dur, f, q, vol, type = 'bandpass', sweep) {
    const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true;
    const b = ctx.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q;
    if (sweep) b.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    const [g, end] = env(t, Math.min(0.02, dur / 4), dur * 0.4, dur * 0.6, vol);
    s.connect(b).connect(g).connect(sfx); s.start(t, Math.random()); s.stop(end);
  }
  function ping(t, f, dur, vol, type = 'triangle') {
    const [g, end] = env(t, 0.002, 0, dur, vol); osc(type, f, t, end, 0, g); g.connect(sfx);
  }

  let lastTick = 0;
  const fx = {
    tick() {
      const t = ctx.currentTime; if (t - lastTick < 0.03) return; lastTick = t;
      hiss(t, 0.03, 2600 + Math.random() * 900, 3, 0.32); ping(t, 1150 + Math.random() * 250, 0.05, 0.05);
    },
    strain() { const t = ctx.currentTime; hiss(t, 0.7, 260, 4, 0.3, 'bandpass', 520); },
    clank() {
      const t = ctx.currentTime;
      hiss(t, 0.12, 700, 1.2, 0.7);
      for (const f of [317, 523, 811, 1240]) ping(t, f, 0.32, 0.09, 'square');
      ping(t, 88, 0.3, 0.5, 'sine');
    },
    open() {
      const t = ctx.currentTime;
      hiss(t, 0.06, 1800, 2, 0.6); ping(t, 190, 0.2, 0.4, 'sine');
      hiss(t + 0.12, 1.7, 420, 3, 0.36, 'bandpass', 900);
      [62, 69, 74, 78, 81, 86].forEach((n, i) => bell(n, t + 0.5 + i * 0.13, 4, 0.1, wet));
      boom(t + 0.3, 0.5, sfx);
    },
    close() { const t = ctx.currentTime; hiss(t, 1.0, 800, 3, 0.3, 'bandpass', 380); hiss(t + 1.05, 0.08, 900, 1.5, 0.6); ping(t + 1.05, 130, 0.25, 0.5, 'sine'); },
    glass() {
      const t = ctx.currentTime;
      hiss(t, 0.25, 5200, 0.8, 0.7, 'highpass');
      for (let i = 0; i < 14; i++) ping(t + Math.random() * 0.4, 2200 + Math.random() * 4200, 0.12 + Math.random() * 0.3, 0.06, 'sine');
      hiss(t + 0.3, 3, 3800, 0.5, 0.12, 'highpass');
      boom(t + 0.1, 0.6, sfx);
    },
    paper() { const t = ctx.currentTime; for (let i = 0; i < 12; i++) hiss(t + i * 0.09 + Math.random() * 0.05, 0.1, 2400 + Math.random() * 2500, 0.8, 0.09 + Math.random() * 0.09); }
  };

  function start() {
    wake(); if (!ctx || playing) return;
    playing = true; step = 0; nextT = ctx.currentTime + 0.15;
    const t = ctx.currentTime;
    music.gain.cancelScheduledValues(t); music.gain.setValueAtTime(0.0001, t); music.gain.linearRampToValueAtTime(0.85, t + 3);
    drone = ctx.createGain(); drone.gain.value = 0.09; drone.connect(music);
    drone.oscs = [[26, 0], [38, 4], [45, -3]].map(([n, d]) => { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(n); o.detune.value = d; o.connect(drone); o.start(); return o; });
    schedule(); timer = setInterval(schedule, 200);
  }
  function stop(fade = 2) {
    if (!playing) return;
    playing = false; clearInterval(timer);
    const t = ctx.currentTime;
    music.gain.cancelScheduledValues(t); music.gain.setValueAtTime(music.gain.value, t); music.gain.linearRampToValueAtTime(0, t + fade);
    drone.oscs.forEach(o => o.stop(t + fade));
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return; document.hidden ? ctx.suspend() : ctx.resume();
  });

  window.Musica = {
    start, stop, wake,
    play(name) { if (!ctx) return; if (ctx.state === 'running') fx[name](); },
    get muted() { return muted; },
    toggle() {
      wake(); muted = !muted; window.Sello.store.set('mute', muted);
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.05);
      return muted;
    }
  };
})();
