// Synthesized sound effects and music (Web Audio, no files). Every sound is rate-limited so swarms never get loud.
// Two sound sets: Foundry (metallic, low, synth) and Ink Nova (bouncy, bright, cartoon pops).
const GAP = {
  pulse: 0.06, pellet: 0.1, seeker: 0.14, arc: 0.1, rail: 0.25, hit: 0.035, boom: 0.045, big: 0.2, gem: 0.03, level: 0.3, evolve: 0.5, hurt: 0.12, alarm: 0.8,
  chest: 0.4, ui: 0.05, rock: 0.08, flak: 0.12, mine: 0.12, disc: 0.09, orbital: 0.12, plasma: 0.14, cryo: 0.3, shatter: 0.06, heal: 0.2, lance: 0.2, mortar: 0.25,
  buy: 0.1, deny: 0.2,
};

export class Sfx {
  constructor(on = true, style = 'foundry') { this.ctx = null; this.on = on; this.style = style; this.last = {}; this.gemN = 0; this.musicOn = false; this.mus = null; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const c = this.ctx = new AC();
      this.out = c.createGain(); this.out.gain.value = 1;
      this.master = c.createGain(); this.master.gain.value = this.on ? 0.55 : 0;
      this.mbus = c.createGain(); this.mbus.gain.value = 0;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
      this.master.connect(comp); this.mbus.connect(comp); comp.connect(c.destination);
      const len = c.sampleRate * 1.0, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      if (this.musicOn) this.startMusic();
    } catch (_) { this.ctx = null; }
  }
  setOn(on) { this.on = on; if (this.master) this.master.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.02); }
  env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  tone(type, f0, f1, dur, vol, t, filt, dest) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    this.env(g, t, Math.min(0.01, dur * 0.2), vol, dur);
    let n = o;
    if (filt) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filt; o.connect(f); n = f; }
    n.connect(g); g.connect(dest || this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur, vol, t, type, f0, f1, q = 0.8, dest) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    this.env(g, t, 0.004, vol, dur);
    s.connect(f); f.connect(g); g.connect(dest || this.master);
    const off = Math.random() * 0.5; s.start(t, off); s.stop(t + dur + 0.05);
  }
  play(name, k = 1) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    if (t - (this.last[name] ?? -9) < (GAP[name] ?? 0.05)) return;
    this.last[name] = t;
    if (this.style === 'ink') this.ink(name, k, t); else this.foundry(name, k, t);
  }

  // ---------------------------------------------------------------- Foundry: metal, sub bass, hiss
  foundry(name, k, t) {
    const r = () => 0.94 + Math.random() * 0.12;
    switch (name) {
      case 'pulse': this.tone('square', 900 * r(), 420, 0.07, 0.035, t, 2600); break;
      case 'pellet': this.noise(0.07, 0.07, t, 'highpass', 1800, 900); this.tone('square', 300, 120, 0.05, 0.03, t, 1500); break;
      case 'seeker': this.noise(0.22, 0.035, t, 'bandpass', 600, 2400, 1.5); break;
      case 'arc': this.noise(0.14, 0.06, t, 'bandpass', 3200 * r(), 1800, 2); this.tone('sawtooth', 1400, 2200, 0.08, 0.015, t, 4000); break;
      case 'rail': this.tone('sine', 140, 48, 0.4, 0.16, t); this.noise(0.3, 0.07, t, 'highpass', 4000, 1200); break;
      case 'flak': this.tone('sine', 220 * r(), 90, 0.12, 0.08, t); this.noise(0.08, 0.04, t, 'bandpass', 900, 400, 1.2); break;
      case 'mine': this.tone('triangle', 520, 520, 0.05, 0.03, t); this.tone('triangle', 780, 780, 0.05, 0.025, t + 0.06); break;
      case 'disc': this.tone('sawtooth', 600 * r(), 1500, 0.09, 0.025, t, 3000); this.noise(0.06, 0.03, t, 'highpass', 3000, 2000); break;
      case 'orbital': this.tone('sine', 1800, 300, 0.35, 0.03, t); this.noise(0.4, 0.06, t + 0.25, 'lowpass', 2000, 120); this.tone('sine', 90, 35, 0.4, 0.14, t + 0.28); break;
      case 'plasma': this.tone('sine', 160 * r(), 480, 0.16, 0.06, t, 1200); this.noise(0.12, 0.03, t, 'bandpass', 500, 1500, 2); break;
      case 'cryo': this.noise(0.5, 0.05, t, 'highpass', 6000, 2500, 0.7); this.tone('sine', 2400, 1800, 0.3, 0.015, t); break;
      case 'shatter': this.noise(0.18, 0.07, t, 'highpass', 5000 * r(), 2500, 1); [2600, 3300, 4100].forEach((f, i) => this.tone('sine', f * r(), f * 0.8, 0.1, 0.012, t + i * 0.02)); break;
      case 'heal': [660, 880, 1320].forEach((f, i) => this.tone('sine', f, f * 1.02, 0.18, 0.04, t + i * 0.06)); break;
      case 'lance': this.tone('sawtooth', 1800, 600, 0.18, 0.03, t, 5000); this.noise(0.1, 0.05, t, 'highpass', 5000, 3000); break;
      case 'mortar': this.tone('sine', 300, 140, 0.3, 0.06, t); this.noise(0.15, 0.03, t, 'bandpass', 700, 300, 1.4); break;
      case 'hit': this.noise(0.035, 0.022 * k, t, 'bandpass', 1700 * r(), 900, 1.2); break;
      case 'rock': this.noise(0.12, 0.05, t, 'lowpass', 900, 200); break;
      case 'boom': this.noise(0.26, 0.07 * k, t, 'lowpass', 1400 * r(), 160); this.tone('sine', 110 * r(), 42, 0.22, 0.07 * k, t); break;
      case 'big': this.noise(0.9, 0.16, t, 'lowpass', 1800, 90); this.tone('sine', 80, 30, 0.7, 0.2, t); break;
      case 'gem': { this.gemN = (this.gemN + 1) % 8; this.tone('sine', 1250 + this.gemN * 45, 1700 + this.gemN * 45, 0.05, 0.02, t); break; }
      case 'level': [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f * 1.01, 0.16, 0.06, t + i * 0.055)); break;
      case 'evolve': [262, 392, 523, 784].forEach((f) => this.tone('triangle', f, f * 1.5, 0.9, 0.05, t)); this.noise(0.8, 0.05, t, 'bandpass', 300, 5000, 0.7); break;
      case 'hurt': this.tone('sine', 170, 55, 0.2, 0.2, t); this.noise(0.09, 0.08, t, 'lowpass', 900, 200); break;
      case 'alarm': [0, 0.16].forEach((d) => { this.tone('square', 660, 660, 0.11, 0.035, t + d, 1800); this.tone('square', 440, 440, 0.11, 0.035, t + d + 0.08, 1800); }); break;
      case 'chest': [1568, 2093, 2637, 3136].forEach((f, i) => this.tone('sine', f, f, 0.12, 0.03, t + i * 0.05)); break;
      case 'buy': [784, 1175].forEach((f, i) => this.tone('triangle', f, f, 0.1, 0.05, t + i * 0.07)); this.noise(0.05, 0.03, t, 'highpass', 4000, 3000); break;
      case 'deny': this.tone('square', 180, 150, 0.16, 0.04, t, 900); break;
      case 'ui': this.tone('sine', 880, 990, 0.04, 0.035, t); break;
    }
  }

  // ---------------------------------------------------------------- Ink Nova: boings, pops, plucks
  ink(name, k, t) {
    const r = () => 0.92 + Math.random() * 0.16;
    switch (name) {
      case 'pulse': this.tone('triangle', 1300 * r(), 650, 0.06, 0.04, t); break;
      case 'pellet': this.tone('square', 520 * r(), 260, 0.06, 0.03, t, 2200); this.noise(0.04, 0.04, t, 'bandpass', 2500, 1800, 1.5); break;
      case 'seeker': this.tone('sine', 400, 1400, 0.18, 0.03, t); break;
      case 'arc': this.tone('square', 1800 * r(), 900, 0.07, 0.02, t, 4000); this.tone('square', 2400 * r(), 1200, 0.05, 0.015, t + 0.03, 4000); break;
      case 'rail': this.tone('sawtooth', 300, 1600, 0.12, 0.05, t, 3000); this.tone('sine', 120, 60, 0.25, 0.1, t); break;
      case 'flak': this.tone('sine', 300 * r(), 160, 0.1, 0.07, t); break;
      case 'mine': this.tone('sine', 900, 1300, 0.06, 0.03, t); break;
      case 'disc': this.tone('triangle', 800 * r(), 1600, 0.08, 0.035, t); break;
      case 'orbital': this.tone('sine', 2200, 400, 0.3, 0.035, t); this.tone('sine', 140, 50, 0.3, 0.12, t + 0.28); this.noise(0.15, 0.05, t + 0.28, 'bandpass', 900, 300, 1); break;
      case 'plasma': this.tone('sine', 200 * r(), 700, 0.12, 0.06, t); break;
      case 'cryo': [2093, 2637, 3136].forEach((f, i) => this.tone('sine', f, f, 0.12, 0.015, t + i * 0.04)); break;
      case 'shatter': [3136, 2637, 2093].forEach((f, i) => this.tone('triangle', f * r(), f * 0.9, 0.07, 0.02, t + i * 0.03)); break;
      case 'heal': [784, 988, 1175, 1568].forEach((f, i) => this.tone('triangle', f, f, 0.12, 0.04, t + i * 0.05)); break;
      case 'lance': this.tone('square', 1400, 2800, 0.12, 0.025, t, 5000); break;
      case 'mortar': this.tone('sine', 700, 200, 0.35, 0.05, t); break;
      case 'hit': this.tone('square', 1100 * r(), 700, 0.025, 0.015 * k, t, 3000); break;
      case 'rock': this.tone('sine', 260 * r(), 120, 0.1, 0.06, t); this.noise(0.06, 0.03, t, 'lowpass', 1200, 400); break;
      case 'boom': this.tone('sine', 240 * r(), 70, 0.16, 0.08 * k, t); this.noise(0.12, 0.05 * k, t, 'lowpass', 2400, 400); break;
      case 'big': this.tone('sine', 180, 40, 0.5, 0.2, t); this.noise(0.4, 0.12, t, 'lowpass', 3000, 200); [523, 784].forEach((f, i) => this.tone('square', f, f, 0.08, 0.03, t + 0.05 + i * 0.07, 3000)); break;
      case 'gem': { this.gemN = (this.gemN + 1) % 8; const f = [1047, 1175, 1319, 1568, 1760, 2093, 2349, 2637][this.gemN]; this.tone('triangle', f, f, 0.05, 0.022, t); break; }
      case 'level': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone('square', f, f, 0.1, 0.03, t + i * 0.05, 4000)); break;
      case 'evolve': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f * 1.01, 0.3, 0.05, t + i * 0.07)); break;
      case 'hurt': this.tone('sawtooth', 300, 90, 0.18, 0.09, t, 1500); break;
      case 'alarm': [0, 0.14, 0.28].forEach((d) => this.tone('square', 880, 660, 0.1, 0.03, t + d, 2500)); break;
      case 'chest': [1319, 1568, 2093, 2637].forEach((f, i) => this.tone('triangle', f, f, 0.1, 0.035, t + i * 0.05)); break;
      case 'buy': [1047, 1568].forEach((f, i) => this.tone('square', f, f, 0.08, 0.03, t + i * 0.06, 4000)); break;
      case 'deny': this.tone('square', 220, 160, 0.14, 0.035, t, 1200); break;
      case 'ui': this.tone('triangle', 1175, 1319, 0.04, 0.03, t); break;
    }
  }

  // ---------------------------------------------------------------- music: a slow generative loop per theme
  music(on) {
    this.musicOn = on;
    if (!this.ctx) return;
    if (on) this.startMusic(); else this.stopMusic();
  }
  startMusic() {
    const c = this.ctx;
    if (!c) return;
    this.mbus.gain.setTargetAtTime(this.style === 'ink' ? 0.16 : 0.2, c.currentTime, 0.6);
    if (this.mus) return;
    const ink = this.style === 'ink';
    const bpm = ink ? 112 : 84, step = 60 / bpm / 2; // eighth notes
    // Foundry: A minor drone with a metallic pulse; Ink: C major pentatonic bounce
    const root = ink ? 130.81 : 110, scale = ink ? [0, 2, 4, 7, 9, 12, 14, 16] : [0, 3, 5, 7, 10, 12, 15, 17];
    const prog = ink ? [0, 5, 3, 4] : [0, 0, 3, 5]; // chord roots in scale steps, one per bar
    const hz = (deg, oct = 0) => root * Math.pow(2, (scale[((deg % scale.length) + scale.length) % scale.length] + 12 * (oct + Math.floor(deg / scale.length))) / 12);
    let next = c.currentTime + 0.1, n = 0;
    // a soft pad under everything
    const pad = c.createGain(); pad.gain.value = 0; pad.connect(this.mbus);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = ink ? 1400 : 700; lp.Q.value = 0.5; lp.connect(pad);
    const oscs = [0, 7, 12].map((semi, i) => { const o = c.createOscillator(); o.type = ink ? 'triangle' : 'sawtooth'; o.frequency.value = root * Math.pow(2, semi / 12) / (ink ? 1 : 2); o.detune.value = (i - 1) * 7; o.connect(lp); o.start(); return o; });
    pad.gain.setTargetAtTime(ink ? 0.05 : 0.08, c.currentTime, 2);
    const tick = () => {
      if (!this.mus) return;
      while (next < c.currentTime + 0.25) {
        const bar = Math.floor(n / 8) % prog.length, beat = n % 8, ch = prog[bar];
        if (beat === 0) oscs.forEach((o, i) => o.frequency.setTargetAtTime(hz(ch + [0, 2, 4][i], ink ? 0 : -1), next, 0.4));
        if (ink) {
          if (beat % 2 === 0) this.tone('triangle', hz(ch, -1) * (beat === 4 ? 1.5 : 1), hz(ch, -1), 0.18, 0.05, next, 900, this.mbus);
          if (beat === 2 || beat === 6) this.noise(0.04, 0.03, next, 'highpass', 7000, 6000, 0.7, this.mbus);
          if ((n * 7) % 5 < 2) this.tone('square', hz(ch + [2, 4, 5, 7][(n * 3) % 4], 1), hz(ch + [2, 4, 5, 7][(n * 3) % 4], 1), 0.09, 0.012, next, 2600, this.mbus);
        } else {
          if (beat === 0 || beat === 5) { this.tone('sine', 62, 38, 0.3, 0.09, next, null, this.mbus); this.noise(0.05, 0.015, next, 'bandpass', 1800, 900, 3, this.mbus); }
          if (beat === 3 || beat === 7) this.noise(0.12, 0.012, next, 'bandpass', 5200, 3800, 6, this.mbus);
          if ((n * 5) % 7 < 2) this.tone('triangle', hz(ch + [0, 2, 4, 7][(n * 3) % 4], 1), hz(ch + [0, 2, 4, 7][(n * 3) % 4], 1) * 0.997, 0.45, 0.01, next, 1800, this.mbus);
        }
        next += step; n++;
      }
    };
    this.mus = { oscs, pad, timer: setInterval(tick, 60) };
    tick();
  }
  stopMusic() {
    if (!this.ctx || !this.mus) return;
    const m = this.mus, t = this.ctx.currentTime;
    this.mbus.gain.setTargetAtTime(0, t, 0.3);
    clearInterval(m.timer);
    setTimeout(() => { for (const o of m.oscs) try { o.stop(); } catch (_) {} m.pad.disconnect(); }, 1500);
    this.mus = null;
  }
}
