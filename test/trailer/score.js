// Space Survivor trailer score: a dark synth-thriller cue in D minor at 150 bpm.
// Bars start at 1.2 s (bar = 1.6 s), so the picture cuts land on downbeats: 6.0, 9.2, 12.4, 17.2, 23.6, 25.2, 28.4.
// Rendered offline in the browser (Web Audio), then loudness-normalised when it is muxed onto the picture.

const SR = 48000, DUR = 30.0;
const BAR = 1.6, BEAT = 0.4, S16 = 0.1;
const B = (bar, beat = 0) => 1.2 + (bar - 1) * BAR + beat * BEAT; // beat counts from 0
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

window.renderScore = async () => {
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * DUR), SR);

  // ---------------------------------------------------------------- mix: buses, glue, limiter, reverb, delay
  const master = ctx.createGain(); master.gain.value = 0.85;
  // a true breath of silence before the title hit, then the long fade at the end
  master.gain.setValueAtTime(0.85, 25.03); master.gain.linearRampToValueAtTime(0.004, 25.07); master.gain.setValueAtTime(0.004, 25.195); master.gain.setValueAtTime(0.85, 25.2);
  master.gain.setValueAtTime(0.85, 29.25); master.gain.linearRampToValueAtTime(0.0001, 29.98);
  const glue = ctx.createDynamicsCompressor(); glue.threshold.value = -20; glue.ratio.value = 2.2; glue.knee.value = 8; glue.attack.value = 0.012; glue.release.value = 0.22;
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -5; lim.ratio.value = 20; lim.knee.value = 0; lim.attack.value = 0.001; lim.release.value = 0.09;
  master.connect(glue); glue.connect(lim); lim.connect(ctx.destination);

  const shaper = (drive) => { const w = ctx.createWaveShaper(), n = 2048, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * drive) / Math.tanh(drive); } w.curve = c; w.oversample = '2x'; return w; };
  function bus(gain, hp = 0, lp = 0) {
    const g = ctx.createGain(); g.gain.value = gain; let tail = g;
    if (hp) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; f.Q.value = 0.6; tail.connect(f); tail = f; }
    if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; tail.connect(f); tail = f; }
    tail.connect(master); return g;
  }
  const drumB = bus(0.95);
  const drumSat = shaper(1.6); drumSat.connect(drumB);
  const bassB = bus(0.75), synB = bus(0.55, 140), leadB = bus(0.5, 180), padB = bus(0.5, 130), brassB = bus(0.62, 45), fxB = bus(0.55, 50);

  // reverb: stereo noise tail that darkens as it decays, with a short pre-delay
  function hallIR(sec) {
    const n = Math.ceil(SR * sec), b = ctx.createBuffer(2, n, SR);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let s = 9001 + c * 7919, lp = 0;
      for (let i = 0; i < n; i++) {
        s = (s * 1103515245 + 12345) & 0x7fffffff; const x = (s / 0x3fffffff) - 1, u = i / n;
        const k = 0.55 - 0.5 * u; lp += k * (x - lp); // darker later
        d[i] = (i < SR * 0.018 ? 0 : 1) * lp * Math.pow(1 - u, 2.2) * 1.6;
      }
    }
    return b;
  }
  const rev = ctx.createConvolver(); rev.buffer = hallIR(3.4);
  const revRet = ctx.createGain(); revRet.gain.value = 0.42; rev.connect(revRet);
  const revHP = ctx.createBiquadFilter(); revHP.type = 'highpass'; revHP.frequency.value = 180; revRet.connect(revHP); revHP.connect(master);
  // ping-pong delay, dotted eighth
  const dIn = ctx.createGain(); dIn.gain.value = 1;
  const dL = ctx.createDelay(1.5), dR = ctx.createDelay(1.5); dL.delayTime.value = 0.3; dR.delayTime.value = 0.3;
  const fb = ctx.createGain(); fb.gain.value = 0.38; const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2600;
  const pL = ctx.createStereoPanner(); pL.pan.value = -0.7; const pR = ctx.createStereoPanner(); pR.pan.value = 0.7;
  const dOut = ctx.createGain(); dOut.gain.value = 0.32;
  dIn.connect(dL); dL.connect(pL); pL.connect(dOut); dL.connect(dR); dR.connect(pR); pR.connect(dOut); dR.connect(dlp); dlp.connect(fb); fb.connect(dL); dOut.connect(master);

  // sidechain: pads and bass duck under every kick
  const ducked = [bassB, padB, synB];
  const base = new Map(ducked.map((b) => [b, b.gain.value]));
  function duck(t, depth = 0.45) { for (const b of ducked) { const v = base.get(b); b.gain.setTargetAtTime(v * depth, t, 0.004); b.gain.setTargetAtTime(v, t + 0.05, 0.07); } }

  // ---------------------------------------------------------------- helpers
  const noiseBuf = (() => { const n = SR * 2, b = ctx.createBuffer(1, n, SR), d = b.getChannelData(0); let s = 4242; for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff) - 1; } return b; })();
  function osc(type, f, t, stop, detune = 0) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (detune) o.detune.value = detune; o.start(t); o.stop(stop); return o; }
  function noise(t, stop, rate = 1) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate; s.start(t, (t * 0.731) % 1.9); s.stop(stop); return s; }
  function filt(type, f, q = 0.7) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  function amp(t, a, peak, d, sustain = 0, hold = 0, rel = 0.05) {
    const g = ctx.createGain(), p = g.gain;
    p.setValueAtTime(0.0001, t); p.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    if (sustain > 0) { p.exponentialRampToValueAtTime(Math.max(peak * sustain, 0.0002), t + a + d); p.setValueAtTime(Math.max(peak * sustain, 0.0002), t + a + d + hold); p.exponentialRampToValueAtTime(0.0001, t + a + d + hold + rel); }
    else p.exponentialRampToValueAtTime(0.0001, t + a + d);
    return g;
  }
  function route(node, dest, o = {}) {
    let n = node;
    if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; n.connect(p); n = p; }
    n.connect(dest);
    if (o.rev) { const g = ctx.createGain(); g.gain.value = o.rev; n.connect(g); g.connect(rev); }
    if (o.dly) { const g = ctx.createGain(); g.gain.value = o.dly; n.connect(g); g.connect(dIn); }
    return n;
  }

  // ---------------------------------------------------------------- drums
  function kick(t, v = 1, big = false) {
    const o = osc('sine', 165, t, t + 0.7); o.frequency.exponentialRampToValueAtTime(big ? 40 : 46, t + (big ? 0.14 : 0.1));
    const g = amp(t, 0.002, 0.95 * v, big ? 0.6 : 0.42); o.connect(g); route(g, drumSat, { rev: big ? 0.12 : 0.03 });
    const c = noise(t, t + 0.02, 1.5), cf = filt('highpass', 3500), cg = amp(t, 0.001, 0.22 * v, 0.012); c.connect(cf); cf.connect(cg); route(cg, drumSat);
    duck(t, big ? 0.3 : 0.5);
  }
  function snare(t, v = 1, room = 0.35, pan = 0) {
    const n = noise(t, t + 0.35, 1.05), f = filt('bandpass', 1900, 0.7), g = amp(t, 0.002, 0.5 * v, 0.2); n.connect(f); f.connect(g); route(g, drumSat, { rev: room, pan });
    const b = osc('triangle', 210, t, t + 0.15); b.frequency.exponentialRampToValueAtTime(165, t + 0.08); const bg = amp(t, 0.002, 0.3 * v, 0.09); b.connect(bg); route(bg, drumSat, { rev: room * 0.5, pan });
  }
  function clap(t, v = 1, pan = 0) {
    for (let i = 0; i < 3; i++) { const n = noise(t + i * 0.011, t + i * 0.011 + 0.03, 1.1), f = filt('bandpass', 1300, 1.3), g = amp(t + i * 0.011, 0.001, 0.38 * v, 0.02); n.connect(f); f.connect(g); route(g, drumSat, { pan }); }
    const n = noise(t + 0.03, t + 0.3, 1.1), f = filt('bandpass', 1200, 1.0), g = amp(t + 0.03, 0.002, 0.25 * v, 0.17); n.connect(f); f.connect(g); route(g, drumSat, { rev: 0.3, pan });
  }
  function hat(t, v = 1, open = false, pan = 0.25) { const n = noise(t, t + (open ? 0.35 : 0.08), 1.4), f = filt('highpass', 7500), g = amp(t, 0.001, 0.16 * v, open ? 0.26 : 0.035); n.connect(f); f.connect(g); route(g, drumB, { pan, rev: 0.04 }); }
  function shaker(t, v = 1) { const n = noise(t, t + 0.08, 1.2), f = filt('bandpass', 6500, 1.5), g = amp(t, 0.012, 0.12 * v, 0.05); n.connect(f); f.connect(g); route(g, drumB, { pan: -0.3 }); }
  function tom(t, m, v = 1, pan = 0) {
    const o = osc('sine', hz(m) * 1.7, t, t + 0.6); o.frequency.exponentialRampToValueAtTime(hz(m), t + 0.06);
    const g = amp(t, 0.002, 0.55 * v, 0.42); o.connect(g); route(g, drumSat, { rev: 0.3, pan });
    const n = noise(t, t + 0.1, 0.6), f = filt('bandpass', 420, 1), ng = amp(t, 0.001, 0.15 * v, 0.06); n.connect(f); f.connect(ng); route(ng, drumSat, { pan });
  }
  function taiko(t, v = 1, pan = 0) {
    const o = osc('sine', 118, t, t + 0.9); o.frequency.exponentialRampToValueAtTime(52, t + 0.16);
    const g = amp(t, 0.003, 0.7 * v, 0.62); o.connect(g); route(g, drumSat, { rev: 0.38, pan });
    const n = noise(t, t + 0.2, 0.45), f = filt('bandpass', 260, 0.9), ng = amp(t, 0.002, 0.32 * v, 0.14); n.connect(f); f.connect(ng); route(ng, drumSat, { rev: 0.3, pan });
  }
  function crash(t, v = 1, len = 2.4) {
    const n = noise(t, t + len + 0.1, 1.2), f = filt('highpass', 4200), g = amp(t, 0.002, 0.24 * v, len); n.connect(f); f.connect(g); route(g, fxB, { rev: 0.25 });
    for (const fr of [204, 298, 366, 522, 540, 800]) { const o = osc('square', fr * 1.71, t, t + 1.6), bp = filt('bandpass', 8000, 0.9), og = amp(t, 0.002, 0.012 * v, 1.4); o.connect(bp); bp.connect(og); route(og, fxB); }
  }
  function revCymbal(t0, t1, v = 1) { const n = noise(t0, t1 + 0.02, 1.2), f = filt('highpass', 3500), g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.3 * v, t1); g.gain.linearRampToValueAtTime(0.0001, t1 + 0.015); n.connect(f); f.connect(g); route(g, fxB, { rev: 0.2 }); }
  function roll(t0, t1, v0 = 0.25, v1 = 1, step = S16) { const n = Math.round((t1 - t0) / step); for (let i = 0; i < n; i++) snare(t0 + i * step, v0 + (v1 - v0) * (i / n), 0.25, (i % 2 ? 0.15 : -0.15)); }

  // ---------------------------------------------------------------- trailer sound design
  function boom(t, v = 1) {
    const o = osc('sine', 82, t, t + 2.6); o.frequency.exponentialRampToValueAtTime(27, t + 1.4);
    const g = amp(t, 0.004, 0.95 * v, 2.1); o.connect(g); route(g, fxB, { rev: 0.2 });
    const n = noise(t, t + 1.4, 0.7), f = filt('lowpass', 2600); f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(70, t + 1.0);
    const ng = amp(t, 0.002, 0.5 * v, 1.2); n.connect(f); f.connect(ng); route(ng, fxB, { rev: 0.55 });
  }
  function braam(t, notes, len = 2.2, v = 1) {
    const f = filt('lowpass', 200, 1.4); f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.09); f.frequency.exponentialRampToValueAtTime(420, t + len);
    const sat = shaper(2.4); f.connect(sat);
    const g = amp(t, 0.03, 0.2 * v, 0.25, 0.75, len - 0.6, 0.9); sat.connect(g); route(g, brassB, { rev: 0.45 });
    for (const m of notes) for (const d of [-11, 0, 11]) osc('sawtooth', hz(m), t, t + len + 0.6, d).connect(f);
    osc('square', hz(notes[0] - 12), t, t + len + 0.6).connect(f);
  }
  function riser(t0, t1, v = 1) {
    // a Shepard-style rise: octave-spaced sines climbing, with a noise sweep on top
    for (let k = 0; k < 4; k++) {
      const o = osc('sine', 110 * Math.pow(2, k), t0, t1 + 0.02); o.frequency.exponentialRampToValueAtTime(220 * Math.pow(2, k), t1);
      const g = ctx.createGain(), w = [0.25, 0.6, 0.6, 0.25][k] * 0.06 * v;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(w, t1 - 0.03); g.gain.linearRampToValueAtTime(0.0001, t1 + 0.01);
      o.connect(g); route(g, fxB, { rev: 0.25 });
    }
    const n = noise(t0, t1 + 0.02, 1), f = filt('bandpass', 400, 2.4); f.frequency.setValueAtTime(350, t0); f.frequency.exponentialRampToValueAtTime(9000, t1);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.34 * v, t1 - 0.02); g.gain.linearRampToValueAtTime(0.0001, t1 + 0.01);
    n.connect(f); f.connect(g); route(g, fxB, { rev: 0.3 });
  }
  function whoosh(t, v = 1, pan = 0) {
    const n = noise(t - 0.3, t + 0.35, 1), f = filt('bandpass', 500, 1.5); f.frequency.setValueAtTime(380, t - 0.3); f.frequency.exponentialRampToValueAtTime(4200, t); f.frequency.exponentialRampToValueAtTime(700, t + 0.32);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t - 0.3); g.gain.exponentialRampToValueAtTime(0.3 * v, t - 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.33);
    const p = ctx.createStereoPanner(); p.pan.setValueAtTime(-pan, t - 0.3); p.pan.linearRampToValueAtTime(pan, t + 0.3);
    n.connect(f); f.connect(g); g.connect(p); route(p, fxB, { rev: 0.25 });
  }
  function tick(t, v = 1, hi = true) {
    const o = osc('sine', hi ? 2100 : 1550, t, t + 0.06), g = amp(t, 0.001, 0.12 * v, 0.035); o.connect(g); route(g, fxB, { pan: hi ? 0.3 : -0.3, rev: 0.08 });
    const n = noise(t, t + 0.03, 1.3), f = filt('bandpass', hi ? 3200 : 2400, 3), ng = amp(t, 0.001, 0.12 * v, 0.018); n.connect(f); f.connect(ng); route(ng, fxB, { pan: hi ? 0.3 : -0.3 });
  }
  function heart(t, v = 1) { for (const [d, k] of [[0, 1], [0.2, 0.7]]) { const o = osc('sine', 62, t + d, t + d + 0.3); o.frequency.exponentialRampToValueAtTime(38, t + d + 0.12); const g = amp(t + d, 0.004, 0.5 * v * k, 0.2); o.connect(g); route(g, fxB); } }
  function slide(t0, t1, up = true, v = 1) {
    const o = osc('sine', up ? 500 : 1600, t0, t1 + 0.02); o.frequency.exponentialRampToValueAtTime(up ? 1700 : 450, t1);
    const lfo = osc('sine', 7, t0, t1), lg = ctx.createGain(); lg.gain.value = 14; lfo.connect(lg); lg.connect(o.frequency);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.09 * v, t0 + 0.05); g.gain.setValueAtTime(0.09 * v, t1 - 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t1);
    o.connect(g); route(g, leadB, { rev: 0.2 });
  }
  function boing(t, v = 1) {
    const o = osc('sine', 180, t, t + 0.7); o.frequency.exponentialRampToValueAtTime(700, t + 0.09); o.frequency.exponentialRampToValueAtTime(260, t + 0.55);
    const l = osc('sine', 16, t, t + 0.7), lg = ctx.createGain(); lg.gain.value = 45; l.connect(lg); lg.connect(o.frequency);
    const g = amp(t, 0.004, 0.32 * v, 0.6); o.connect(g); route(g, leadB, { rev: 0.15 });
  }

  // ---------------------------------------------------------------- synths and orchestra
  function drone(t0, t1, notes, v = 1, f0 = 120, f1 = 520) {
    const f = filt('lowpass', f0, 0.8); f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t1);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.12 * v, t0 + 1.2); g.gain.setValueAtTime(0.12 * v, t1 - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t1);
    f.connect(g); route(g, padB, { rev: 0.3 });
    for (const m of notes) for (const d of [-8, 8]) osc('sawtooth', hz(m), t0, t1 + 0.1, d).connect(f);
  }
  function pad(t, notes, len, v = 1, bright = 1400) {
    const f = filt('lowpass', bright * 0.6, 0.6); f.frequency.setValueAtTime(bright * 0.55, t); f.frequency.linearRampToValueAtTime(bright, t + len * 0.6);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06 * v, t + Math.min(0.5, len * 0.3)); g.gain.setValueAtTime(0.06 * v, t + len - 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.5);
    f.connect(g); route(g, padB, { rev: 0.45 });
    notes.forEach((m, i) => { for (const d of [-9, 0, 9]) { const o = osc('sawtooth', hz(m), t, t + len + 0.6, d + (i % 2 ? 3 : -3)); const p = ctx.createStereoPanner(); p.pan.value = d / 14; o.connect(p); p.connect(f); } });
  }
  // the pulsing 16th bass that drives the cue
  function pulse(t, m, v = 1, open = 1) {
    const f = filt('lowpass', 2000, 5); f.frequency.setValueAtTime(Math.max(300, 2600 * open * v), t); f.frequency.exponentialRampToValueAtTime(170, t + 0.09);
    const g = amp(t, 0.003, 0.2 * v, 0.03, 0.55, 0.035, 0.03); f.connect(g); route(g, bassB);
    osc('sawtooth', hz(m), t, t + 0.12, -5).connect(f); osc('sawtooth', hz(m), t, t + 0.12, 5).connect(f);
    const s = osc('sine', hz(m - 12), t, t + 0.12), sg = amp(t, 0.003, 0.22 * v, 0.08); s.connect(sg); route(sg, bassB);
  }
  function arp(t, m, v = 1, len = 0.19, pan = 0, cut = 3600) {
    const f = filt('lowpass', cut, 2.5); f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(cut * 0.22, t + 0.18);
    const g = amp(t, 0.004, 0.11 * v, len * 0.6, 0.5, len * 0.2, 0.12); f.connect(g); route(g, synB, { pan, dly: 0.42, rev: 0.18 });
    osc('sawtooth', hz(m), t, t + len + 0.3, -7).connect(f); osc('square', hz(m), t, t + len + 0.3, 7).connect(f);
  }
  function strings(t, m, v = 1, pan = 0) { // short staccato string hit
    const f = filt('lowpass', 2400, 0.9), g = amp(t, 0.006, 0.075 * v, 0.11); f.connect(g); route(g, synB, { pan, rev: 0.35 });
    for (const d of [-10, 0, 10]) osc('sawtooth', hz(m), t, t + 0.2, d).connect(f);
  }
  function tremolo(t0, t1, notes, v = 1) {
    const f = filt('lowpass', 900, 0.8); f.frequency.setValueAtTime(900, t0); f.frequency.exponentialRampToValueAtTime(3400, t1);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.07 * v, t1 - 0.05); g.gain.linearRampToValueAtTime(0.0001, t1 + 0.02);
    const tr = ctx.createGain(); tr.gain.value = 0.6; const l = osc('square', 13, t0, t1), lg = ctx.createGain(); lg.gain.value = 0.4; l.connect(lg); lg.connect(tr.gain);
    f.connect(tr); tr.connect(g); route(g, padB, { rev: 0.4 });
    notes.forEach((m) => { for (const d of [-12, 0, 12]) osc('sawtooth', hz(m), t0, t1 + 0.05, d).connect(f); });
  }
  function choir(t, notes, len, v = 1) {
    const sum = ctx.createGain(); sum.gain.value = 1;
    const formants = [[760, 7, 1], [1150, 9, 0.55], [2850, 11, 0.25], [3500, 12, 0.12]];
    const out = ctx.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.45); out.gain.setValueAtTime(0.5 * v, t + len - 0.2); out.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.8);
    for (const [fr, q, gn] of formants) { const b = filt('bandpass', fr, q), bg = ctx.createGain(); bg.gain.value = gn; sum.connect(b); b.connect(bg); bg.connect(out); }
    route(out, padB, { rev: 0.6 });
    notes.forEach((m, i) => { for (const d of [-14, 0, 14]) { const o = osc('sawtooth', hz(m), t, t + len + 0.9, d); const vib = osc('sine', 5.2 + i * 0.3 + d * 0.01, t, t + len + 0.9), vg = ctx.createGain(); vg.gain.value = 7; vib.connect(vg); vg.connect(o.detune); const p = ctx.createStereoPanner(); p.pan.value = d / 22; const og = ctx.createGain(); og.gain.value = 0.12; o.connect(og); og.connect(p); p.connect(sum); } });
  }
  function piano(t, m, v = 1, pan = 0) { // FM electric-grand-ish
    const c = osc('sine', hz(m), t, t + 3.2), mo = osc('sine', hz(m), t, t + 3.2), mg = ctx.createGain();
    mg.gain.setValueAtTime(hz(m) * 2.2, t); mg.gain.exponentialRampToValueAtTime(hz(m) * 0.15, t + 0.7); mo.connect(mg); mg.connect(c.frequency);
    const g = amp(t, 0.002, 0.16 * v, 2.8); c.connect(g); route(g, leadB, { pan, rev: 0.5, dly: 0.25 });
    const h = osc('sine', hz(m) * 2, t, t + 1.2), hg = amp(t, 0.002, 0.04 * v, 0.9); h.connect(hg); route(hg, leadB, { pan, rev: 0.4 });
  }
  function bell(t, m, v = 1, pan = 0) {
    const c = osc('sine', hz(m), t, t + 3.5), mo = osc('sine', hz(m) * 3.5, t, t + 3.5), mg = ctx.createGain();
    mg.gain.setValueAtTime(hz(m) * 2.5, t); mg.gain.exponentialRampToValueAtTime(hz(m) * 0.1, t + 1.6); mo.connect(mg); mg.connect(c.frequency);
    const g = amp(t, 0.002, 0.08 * v, 3.0); c.connect(g); route(g, leadB, { pan, rev: 0.55, dly: 0.2 });
  }
  function marimba(t, m, v = 1, pan = 0) {
    const a = osc('sine', hz(m), t, t + 0.6), ag = amp(t, 0.002, 0.2 * v, 0.42); a.connect(ag); route(ag, synB, { pan, rev: 0.18, dly: 0.15 });
    const b = osc('sine', hz(m) * 3.93, t, t + 0.2), bg = amp(t, 0.001, 0.06 * v, 0.07); b.connect(bg); route(bg, synB, { pan });
    const c = osc('sine', hz(m) * 10.2, t, t + 0.06), cg = amp(t, 0.001, 0.02 * v, 0.02); c.connect(cg); route(cg, synB, { pan });
  }
  function pizz(t, m, v = 1, pan = 0) {
    const f = filt('lowpass', 2200, 1.2); f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(350, t + 0.16);
    const g = amp(t, 0.002, 0.24 * v, 0.22); f.connect(g); route(g, bassB, { pan, rev: 0.25 });
    osc('triangle', hz(m), t, t + 0.3).connect(f); osc('sawtooth', hz(m), t, t + 0.3, 4).connect(f);
  }
  function glock(t, m, v = 1, pan = 0) { const a = osc('sine', hz(m), t, t + 1.4), ag = amp(t, 0.001, 0.07 * v, 1.2); a.connect(ag); route(ag, leadB, { pan, rev: 0.35 }); const b = osc('sine', hz(m) * 2.76, t, t + 0.5), bg = amp(t, 0.001, 0.03 * v, 0.35); b.connect(bg); route(bg, leadB, { pan }); }

  // ---------------------------------------------------------------- harmony
  // D minor: i  bVI  iv  V  (Dm  Bb  Gm  A)
  const CH = {
    Dm: { root: 38, pad: [50, 53, 57, 62], choir: [62, 65, 69], arp: [74, 69, 77, 76, 74, 69, 76, 77], brass: [38, 50, 57, 62] },
    Bb: { root: 34, pad: [46, 50, 53, 58], choir: [58, 62, 65], arp: [74, 70, 77, 76, 74, 70, 79, 77], brass: [34, 46, 53, 58] },
    Gm: { root: 31, pad: [43, 50, 55, 58], choir: [55, 58, 62], arp: [74, 70, 79, 77, 74, 70, 77, 76], brass: [31, 43, 50, 55] },
    A: { root: 33, pad: [45, 49, 52, 57], choir: [57, 61, 64], arp: [73, 69, 76, 74, 73, 69, 77, 76], brass: [33, 45, 52, 57] },
  };
  const pulseBar = (bar, ch, v = 1, from = 0, to = 16, open = 1) => { for (let i = from; i < to; i++) { const t = B(bar) + i * S16, acc = i % 4 === 0 ? 1 : i % 2 ? 0.7 : 0.82; pulse(t, ch.root + 12 + (i % 8 === 6 ? 12 : 0), v * acc, open); } };
  const arpBar = (bar, ch, v = 1, from = 0, to = 8, cut = 3600) => { for (let i = from; i < to; i++) arp(B(bar) + i * 0.2, ch.arp[i], v * (i % 2 ? 0.8 : 1), 0.19, i % 2 ? 0.28 : -0.28, cut); };
  const strBar = (bar, ch, v = 1, from = 0, to = 16) => { const r = ch.root + 24, pat = [0, 7, 12, 7, 3, 7, 12, 7]; const third = ch === CH.A ? 4 : 3; for (let i = from; i < to; i++) strings(B(bar) + i * S16, r + (pat[i % 8] === 3 ? third : pat[i % 8]), v * (i % 4 === 0 ? 1 : 0.7), i % 2 ? 0.35 : -0.35); };
  // trailer drums: half-time kick and a big snare on 3, toms walking into the next bar
  const drumsHalf = (bar, v = 1, fill = false) => {
    kick(B(bar, 0), v, true); kick(B(bar, 1.5), 0.8 * v); snare(B(bar, 2), v, 0.5);
    for (let i = 0; i < 16; i++) hat(B(bar) + i * S16, i % 2 ? 0.45 : 0.75, false, i % 4 === 2 ? -0.25 : 0.25);
    if (fill) { tom(B(bar, 3), 45, 0.9, -0.3); tom(B(bar, 3.25), 43, 0.9, 0); tom(B(bar, 3.5), 40, 1, 0.3); tom(B(bar, 3.75), 38, 1, 0.1); }
    else { taiko(B(bar, 3), 0.6, -0.2); taiko(B(bar, 3.5), 0.7, 0.2); }
  };
  const drumsDrive = (bar, v = 1) => { // four on the floor, claps on 2 and 4
    for (let b = 0; b < 4; b++) kick(B(bar, b), v * (b === 0 ? 1 : 0.85), b === 0);
    clap(B(bar, 1), 0.9 * v, -0.1); clap(B(bar, 3), 0.95 * v, 0.1);
    for (let i = 0; i < 16; i++) hat(B(bar) + i * S16, i % 4 === 2 ? 0.9 : 0.4, i % 4 === 2, 0.2);
  };
  const drumsDouble = (bar, v = 1) => {
    for (let b = 0; b < 4; b++) { kick(B(bar, b), v, b === 0); snare(B(bar, b + 0.5), b % 2 ? 0.95 * v : 0.55 * v, 0.4); }
    for (let i = 0; i < 8; i++) taiko(B(bar) + i * 0.2, 0.45 + (i % 2 ? 0 : 0.2), i % 2 ? 0.35 : -0.35);
    for (let i = 0; i < 16; i++) hat(B(bar) + i * S16, i % 2 ? 0.5 : 0.8, false, 0.3);
  };

  // ================================================================ THE CUE
  // 0 — intro: a heartbeat in the dark, then the clock (0.0–6.0)
  drone(0.0, 6.05, [26, 38, 45], 1, 110, 420);
  { const o = osc('sine', hz(81), 1.2, 6.0), o2 = osc('sine', hz(82), 1.2, 6.0), g = ctx.createGain(); g.gain.setValueAtTime(0.0001, 1.2); g.gain.exponentialRampToValueAtTime(0.012, 5.6); g.gain.linearRampToValueAtTime(0.0001, 6.0); o.connect(g); o2.connect(g); route(g, padB, { rev: 0.6 }); }
  revCymbal(0.0, 0.4, 0.5); boom(0.4, 0.6); piano(0.4, 62, 0.9); piano(0.4, 50, 0.6);
  heart(0.95, 0.7); heart(1.75, 0.75);
  boom(2.0, 0.65); piano(2.0, 69, 0.8); piano(2.0, 57, 0.5);
  for (let t = 2.0; t < 3.39; t += 0.2) tick(t, 0.8, Math.round(t / 0.2) % 2 === 0);
  // 3.4 — the swarm: hit, and the pulse begins
  boom(3.4, 1.0); braam(3.4, CH.Dm.brass, 2.0, 0.9); crash(3.4, 0.6); kick(3.4, 1, true);
  for (let t = 3.4; t < 5.99; t += S16) tick(t, 0.55 + 0.25 * ((t - 3.4) / 2.6), Math.round(t / S16) % 2 === 0);
  for (let i = 0; i < 26; i++) { const t = 3.4 + i * S16, ch = t < B(3) ? CH.Dm : t < B(3, 2) ? CH.Gm : CH.A; pulse(t, ch.root + 12 + (i % 8 === 6 ? 12 : 0), 0.45 + 0.5 * (i / 26), 0.35 + 0.6 * (i / 26)); }
  for (let i = 0; i < 13; i++) { const t = 3.4 + i * 0.2, ch = t < B(3) ? CH.Dm : t < B(3, 2) ? CH.Gm : CH.A; piano(t, ch.arp[(i + 3) % 8], 0.55 + 0.3 * (i / 13), i % 2 ? 0.3 : -0.3); }
  pad(B(3), CH.Gm.pad, 0.8, 0.7); pad(B(3, 2), CH.A.pad, 0.8, 0.8);
  riser(4.4, 6.0, 0.9); revCymbal(5.0, 6.0, 0.8); roll(5.2, 6.0, 0.2, 0.9);
  taiko(B(3, 2), 0.6); taiko(B(3, 3), 0.7); taiko(B(3, 3.5), 0.8);

  // 6.0 — FORGE YOUR ARSENAL: the cue kicks in (bars 4–5: Dm, Bb)
  boom(6.0, 1.05); crash(6.0, 1.0); braam(6.0, CH.Dm.brass, 1.3, 0.8);
  drumsHalf(4, 1); drumsHalf(5, 1, true);
  pulseBar(4, CH.Dm, 1); pulseBar(5, CH.Bb, 1);
  arpBar(4, CH.Dm, 1); arpBar(5, CH.Bb, 1);
  strBar(4, CH.Dm, 0.8); strBar(5, CH.Bb, 0.9);
  pad(B(4), CH.Dm.pad, 1.6, 0.9); pad(B(5), CH.Bb.pad, 1.6, 0.9);
  whoosh(6.8, 0.6, 0.6); whoosh(7.6, 0.6, -0.6); whoosh(8.4, 0.6, 0.6);
  riser(8.4, 9.18, 0.9); revCymbal(8.6, 9.18, 0.9);

  // 9.2 — the card: everything drops out but the clock and a music box (bar 6: Gm)
  for (let t = 9.2; t < 10.15; t += S16) tick(t, 0.7, Math.round(t / S16) % 2 === 0);
  drone(9.2, 10.4, [31, 43], 0.8, 200, 300);
  [79, 82, 86, 91].forEach((m, i) => glock(9.3 + i * 0.1, m, 0.9, i % 2 ? 0.3 : -0.3));
  bell(9.7, 86, 0.6, 0.2);
  revCymbal(9.75, 10.2, 1.0); riser(9.8, 10.2, 0.5);
  // 10.2 — FUSE ULTIMATES: the evolution hits on the "and" of 3, the choir rises (bar 7: A)
  boom(10.2, 1.15); crash(10.2, 1.0); braam(10.2, CH.A.brass, 2.0, 1.0); kick(10.2, 1, true);
  choir(10.2, CH.A.choir, 2.0, 1.0); pad(10.2, CH.A.pad, 2.0, 0.8, 1800);
  for (let i = 0; i < 4; i++) piano(B(7) + i * 0.4, [73, 69, 76, 74][i], 0.8, i % 2 ? 0.25 : -0.25);
  taiko(B(7, 0), 0.9); taiko(B(7, 2), 0.8); taiko(B(7, 3), 0.7); taiko(B(7, 3.5), 0.8);
  tremolo(B(7), 12.38, CH.A.pad.slice(1), 0.9);
  riser(11.6, 12.38, 0.8); roll(11.8, 12.4, 0.2, 0.9);

  // 12.4 — FORGED IN FIRE: the Foundry groove (bar 8: Dm, bar 9: Bb until the wipe)
  crash(12.4, 0.9); boom(12.4, 0.7);
  drumsDrive(8, 1);
  pulseBar(8, CH.Dm, 1); arpBar(8, CH.Dm, 1.05); pad(B(8), CH.Dm.pad, 1.6, 0.9);
  kick(B(9, 0), 1, true); clap(B(9, 0.5), 0.6); hat(B(9, 0.5), 0.8, true);
  pulseBar(9, CH.Bb, 0.9, 0, 4); arpBar(9, CH.Bb, 1, 0, 2); pad(B(9), CH.Bb.pad, 0.4, 0.8);
  // 14.4 — the ink wipe: a cartoon turn, same tune, new band (rest of bar 9: Bb, bar 10: Gm → A)
  whoosh(14.38, 0.9, -0.7); boing(14.4, 1); crash(14.4, 0.5, 1.2); clap(14.4, 1);
  const walk = { Bb: [34, 41, 46, 50], Gm: [31, 38, 43, 46], A: [33, 40, 45, 49] };
  for (let i = 2; i < 8; i++) { const t = B(9) + i * 0.2; pizz(t, walk.Bb[i % 4] + 12, 0.9, i % 2 ? 0.2 : -0.2); marimba(t, CH.Bb.arp[i], 0.95, i % 2 ? 0.3 : -0.3); }
  for (let i = 0; i < 8; i++) { const t = B(10) + i * 0.2, ch = i < 4 ? 'Gm' : 'A'; pizz(t, walk[ch][i % 4] + 12, 0.95, i % 2 ? 0.2 : -0.2); marimba(t, CH[ch].arp[i], 1, i % 2 ? 0.3 : -0.3); }
  for (const b of [1, 3]) { clap(B(9, b), 0.85); clap(B(10, b), 0.9); }
  for (const b of [2]) kick(B(9, b), 0.7);
  kick(B(10, 0), 0.8); kick(B(10, 2), 0.8);
  for (let i = 4; i < 32; i++) shaker(B(9) + i * S16, i % 2 ? 0.6 : 1);
  glock(B(9, 2), 86, 0.8); glock(B(10, 0), 82, 0.9); glock(B(10, 2), 85, 0.9);
  pad(14.4, CH.Bb.pad, 1.2, 0.5, 2200); pad(B(10), CH.Gm.pad, 0.8, 0.55, 2200); pad(B(10, 2), CH.A.pad, 0.8, 0.6, 2200);
  slide(16.45, 17.15, true, 1); roll(16.8, 17.2, 0.3, 0.9); revCymbal(16.6, 17.18, 0.8);

  // 17.2 — FOUR GALAXIES: full cue, brass melody on top (bar 11: Dm, bar 12: Bb, pushing into the boss)
  boom(17.2, 1.0); crash(17.2, 1.0); braam(17.2, CH.Dm.brass, 1.4, 0.75);
  drumsHalf(11, 1.05);
  kick(B(12, 0), 1, true); kick(B(12, 1.5), 0.8); snare(B(12, 2), 1, 0.5);
  for (let i = 0; i < 16; i++) hat(B(12) + i * S16, i % 2 ? 0.45 : 0.75);
  pulseBar(11, CH.Dm, 1.05); pulseBar(12, CH.Bb, 1.05, 0, 15);
  arpBar(11, CH.Dm, 1); arpBar(12, CH.Bb, 1, 0, 7);
  strBar(11, CH.Dm, 0.9); strBar(12, CH.Bb, 1.0, 0, 15);
  pad(B(11), CH.Dm.pad, 1.6, 0.9); pad(B(12), CH.Bb.pad, 1.4, 0.9);
  // brass line: D – E F | F – E D
  const brassNote = (t, m, len, v = 1) => braam(t, [m, m + 12], len, 0.55 * v);
  brassNote(B(11, 0), 50, 0.8); brassNote(B(11, 2), 52, 0.4); brassNote(B(11, 3), 53, 0.4);
  brassNote(B(12, 0), 53, 0.8); brassNote(B(12, 2), 52, 0.4);
  whoosh(18.2, 0.8, 0.7); whoosh(19.2, 0.8, -0.7);
  roll(19.6, 20.2, 0.3, 1.0); riser(19.4, 20.18, 0.9); revCymbal(19.7, 20.18, 0.9);

  // 20.2 — BEAT THE GATEKEEPER: the climax lands an eighth early (bar 13: Gm, bar 14: A)
  boom(20.2, 1.2); crash(20.2, 1.1); kick(20.2, 1, true);
  braam(20.2, CH.Gm.brass, 1.8, 1.0); choir(20.2, CH.Gm.choir, 1.8, 1.0);
  pulse(20.2, CH.Gm.root + 12, 1); pulse(20.3, CH.Gm.root + 12, 0.8);
  drumsDouble(13, 1); drumsDouble(14, 1.05);
  pulseBar(13, CH.Gm, 1.1); pulseBar(14, CH.A, 1.15);
  arpBar(13, CH.Gm, 1.05); arpBar(14, CH.A, 1.1);
  strBar(13, CH.Gm, 1.0); strBar(14, CH.A, 1.1);
  brassNote(B(13, 0), 50, 0.8, 1.1); brassNote(B(13, 2), 48, 0.4, 1.1); brassNote(B(13, 3), 46, 0.4, 1.1);
  braam(B(14), CH.A.brass, 1.6, 1.0); choir(B(14), CH.A.choir, 1.6, 1.1);
  tremolo(B(14), 23.58, [57, 61, 64, 69], 1.0);
  riser(22.4, 23.58, 1.0); roll(23.2, 23.6, 0.4, 1.0, 0.05);

  // 23.6 — the warp: drums gone, everything climbs, then silence (bar 15)
  boom(23.6, 0.8); crash(23.6, 0.7);
  for (let i = 0; i < 14; i++) pulse(23.6 + i * S16, 45 + (i % 2 ? 12 : 0), 0.9, 0.4 + i * 0.05);
  riser(23.6, 25.04, 1.25); revCymbal(24.0, 25.04, 1.1);
  { const o = osc('sawtooth', hz(45), 23.6, 25.05), f = filt('lowpass', 300, 4); o.frequency.exponentialRampToValueAtTime(hz(69), 25.03); f.frequency.setValueAtTime(300, 23.6); f.frequency.exponentialRampToValueAtTime(5000, 25.03);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, 23.6); g.gain.exponentialRampToValueAtTime(0.09, 25.0); g.gain.linearRampToValueAtTime(0.0001, 25.05); o.connect(f); f.connect(g); route(g, synB, { rev: 0.3 }); }
  for (const t of [23.6, 24.0, 24.4, 24.7, 24.9]) heart(t, 0.55);

  // 25.2 — SPACE SURVIVOR: the biggest hit, then the motif alone on piano (bars 16–18)
  boom(25.2, 1.35); kick(25.2, 1.1, true); crash(25.2, 1.2, 3.0); taiko(25.2, 1);
  braam(25.2, [26, ...CH.Dm.brass], 3.2, 1.15); choir(25.2, [57, 62, 65, 69], 3.0, 1.1);
  pad(25.4, CH.Dm.pad, 1.4, 0.9, 1600); pad(B(17), CH.Bb.pad, 1.6, 0.85, 1500); pad(B(18), [50, 53, 57, 64], 1.5, 0.8, 1300);
  [[0, 74], [1, 69], [2, 77], [3, 76]].forEach(([b, m]) => piano(B(16, b), m, 0.85, b % 2 ? 0.25 : -0.25));
  [[0, 74], [1, 70], [2, 77], [3, 79]].forEach(([b, m]) => piano(B(17, b), m, 0.8, b % 2 ? 0.25 : -0.25));
  piano(B(18), 76, 0.7); piano(B(18), 69, 0.5); piano(B(18), 62, 0.5);
  // the button: one last low hit on the last downbeat
  boom(28.4, 0.75); taiko(28.4, 0.9); braam(28.4, [38, 50, 57], 0.9, 0.65); bell(28.4, 86, 0.5, 0.2);

  const buf = await ctx.startRendering();
  const n = buf.length, L = buf.getChannelData(0), R = buf.getChannelData(1);
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const k = peak > 0.97 ? 0.97 / peak : 1;
  const bytes = new ArrayBuffer(44 + n * 4), v = new DataView(bytes);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, SR, true); v.setUint32(28, SR * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 4, true);
  for (let i = 0, o = 44; i < n; i++, o += 4) { v.setInt16(o, Math.max(-1, Math.min(1, L[i] * k)) * 32767, true); v.setInt16(o + 2, Math.max(-1, Math.min(1, R[i] * k)) * 32767, true); }
  let s = ''; const u8 = new Uint8Array(bytes);
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return { b64: btoa(s), peak };
};
