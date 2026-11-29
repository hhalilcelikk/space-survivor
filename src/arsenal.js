// Build 3 arsenal: Flak, Mines, Disc, Orbital, Plasma, Drones, Sweeper (+ ultimates) and the Ion Wake, Echo Shade
// and Cryo Shell cores. Each works on the Game instance `g`; game.js calls in from gun(), cores(), step() and render().
import { P } from './data.js';

const TAU = Math.PI * 2;
const D2 = (ax, az, bx, bz) => (ax - bx) ** 2 + (az - bz) ** 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const GUNS = new Set(['flak', 'starburst', 'mines', 'vortex', 'disc', 'comet', 'orbital', 'skylance', 'plasma', 'solar', 'drones', 'carrier', 'sweeper', 'prism']);
const CORES = new Set(['wake', 'lasso', 'echo', 'paradox', 'cryo', 'zero']);
export const isArsenalGun = (id) => GUNS.has(id);
export const isArsenalCore = (id) => CORES.has(id);

export function resetArsenal(g) {
  g.shells = []; g.mines = []; g.discs = []; g.strikes = []; g.blobs = []; g.ppools = []; g.drones = []; g.trail = []; g.path = []; g.echoes = [];
  g.lance = null; g.droneCfg = null; g.sweepCfg = null; g.sweepA = [0, 0, 0]; g.wakeCfg = null; g.wakeT = 0; g.trailT = 0; g.loopCd = 0; g.echoCfg = null; g.zeroOn = false; g.diveT = 4;
}

// the enemy with the most neighbours within r (prefers real enemies over rocks)
function cluster(g, r, maxD, used) {
  const p = g.p, list = g.enemies, n0 = list.length;
  if (!n0) return null;
  let best = null, bn = 0, k = 0;
  const start = g.rng.int(0, n0 - 1);
  for (let j = 0; j < n0 && k < 36; j++) {
    const e = list[(start + j) % n0];
    if (!e.alive || (used && used.has(e)) || D2(e.x, e.z, p.x, p.z) > maxD * maxD) continue;
    k++;
    let n = 0;
    g.near(e.x, e.z, r, (o) => { if (D2(o.x, o.z, e.x, e.z) < r * r) n += o.hazard ? 0.4 : o.elite || o.boss ? 3 : 1; });
    if (n > bn) { bn = n; best = e; }
  }
  return best;
}

// Echo Shade: fire a copy from each echo (fn gets the echo position and a damage multiplier)
export function echoShots(g, fn) {
  const E = g.echoCfg;
  if (!E || !g.echoes.length) return;
  for (const ec of g.echoes) if (ec.ready && g.vr.next() < E.rate) fn(ec.x, ec.z, E.dmg);
}

// ---------------------------------------------------------------- guns
export function fireArsenal(g, e) {
  const S = g.S, p = g.p, V = g.theme.vfx, id = e.id, P0 = P[id](e.lv);
  e.cd = P0.cd * S.cd;
  switch (id) {
    case 'flak': case 'starburst': {
      const used = new Set(), R = P0.r * S.area;
      let shot = 0;
      for (let i = 0; i < P0.n; i++) {
        const t = cluster(g, R, 17, used) || g.nearest(p.x, p.z, 17, used);
        if (!t) break;
        used.add(t);
        const x1 = t.x + t.vx * 0.45, z1 = t.z + t.vz * 0.45;
        const o = { dmg: P0.dmg, r: R, shrap: P0.shrap, sdmg: P0.sdmg, bomb: P0.bomb || 0, bdmg: P0.bdmg || 0, src: id };
        g.shells.push({ x0: p.x, z0: p.z, x1, z1, t: 0, max: 0.55, ...o });
        echoShots(g, (ex, ez, k) => g.shells.push({ x0: ex, z0: ez, x1: x1 + g.vr.range(-1, 1), z1: z1 + g.vr.range(-1, 1), t: 0, max: 0.55, ...o, dmg: o.dmg * k, sdmg: o.sdmg * k, bdmg: o.bdmg * k, echo: true }));
        shot++;
      }
      if (!shot) e.cd = 0.3; else { g.snd('flak'); V.flakLaunch(g, p.x, p.z); }
      break;
    }
    case 'mines': case 'vortex': {
      let n = 0;
      for (const m of g.mines) if (m.src === id) n++;
      if (n >= P0.max) { e.cd = 0.25; break; }
      const [fx, fz] = g.facing();
      g.mines.push({ x: p.x - fx * 1.3, z: p.z - fz * 1.3, t: 0, dmg: P0.dmg, r: P0.r * S.area, chain: P0.chain, vortex: id === 'vortex', pull: (P0.pull || 0) * S.area, trig: -1, src: id, ph: g.vr.range(0, TAU) });
      g.snd('mine');
      break;
    }
    case 'disc': case 'comet': {
      const comet = id === 'comet', t = g.nearest(p.x, p.z, 16);
      const a0 = t ? Math.atan2(t.x - p.x, t.z - p.z) : Math.atan2(...g.facing());
      const sp = 16 * S.pspeed;
      const make = (x, z, a, k) => g.discs.push({ x, z, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, r: 0.55 * P0.size * S.size, dmg: P0.dmg * k, b: P0.bounces, life: comet ? P0.life * S.dur : 7, last: null, lastT: 0, comet, src: id, spin: 0, trail: [], trT: 0, cutT: 0 });
      for (let i = 0; i < P0.n; i++) make(p.x, p.z, a0 + (i - (P0.n - 1) / 2) * 0.55, 1);
      echoShots(g, (ex, ez, k) => make(ex, ez, a0 + g.vr.range(-0.6, 0.6), k));
      g.snd('disc');
      break;
    }
    case 'orbital': {
      const cand = [];
      for (const o of g.enemies) if (o.alive && g.onScreen(o, -1)) cand.push(o);
      if (!cand.length) { e.cd = 0.3; break; }
      for (let i = 0; i < P0.n && cand.length; i++) {
        const o = cand.splice(g.rng.int(0, cand.length - 1), 1)[0];
        g.strikes.push({ x: o.x + o.vx * 0.45, z: o.z + o.vz * 0.45, t: 0, max: 0.45, dmg: P0.dmg, r: P0.r * S.area, src: id });
      }
      g.snd('orbital');
      break;
    }
    case 'skylance': {
      if (!g.lance || D2(g.lance.x, g.lance.z, p.x, p.z) > 18 * 18) g.lance = { x: p.x, z: p.z };
      const c = cluster(g, 3, 17);
      if (c) { const dx = c.x - g.lance.x, dz = c.z - g.lance.z, l = Math.hypot(dx, dz) || 1, st = Math.min(l, 1.4); g.lance.x += dx / l * st; g.lance.z += dz / l * st; }
      else { const a = g.t * 2.2; g.lance.x += (p.x + Math.sin(a) * 5 - g.lance.x) * 0.3; g.lance.z += (p.z + Math.cos(a) * 5 - g.lance.z) * 0.3; }
      g.strikes.push({ x: g.lance.x + g.vr.range(-0.7, 0.7), z: g.lance.z + g.vr.range(-0.7, 0.7), t: 0, max: 0.22, dmg: P0.dmg, r: P0.r * S.area, burn: P0.burn * S.dur, src: id });
      if (g.vr.next() < 0.35) g.snd('orbital', 0.5);
      break;
    }
    case 'plasma': {
      const used = new Set();
      let shot = 0;
      for (let i = 0; i < P0.n; i++) {
        const t = (i === 0 ? cluster(g, P0.r * S.area, 15, used) : null) || g.randomTarget(15, used);
        if (!t) break;
        used.add(t);
        const o = { x0: p.x, z0: p.z, x1: t.x + t.vx * 0.6, z1: t.z + t.vz * 0.6, t: 0, max: 0.6, r: P0.r * S.area, dur: P0.dur * S.dur, dmg: P0.dmg, src: id };
        g.blobs.push(o);
        echoShots(g, (ex, ez, k) => g.blobs.push({ ...o, x0: ex, z0: ez, x1: o.x1 + g.vr.range(-1.5, 1.5), z1: o.z1 + g.vr.range(-1.5, 1.5), dmg: o.dmg * k }));
        shot++;
      }
      if (!shot) e.cd = 0.3; else g.snd('plasma');
      break;
    }
    case 'solar': {
      // pools merge into one field along your path
      if (g.ppools.filter((q) => q.src === 'solar' && D2(q.x, q.z, p.x, p.z) < 1.2).length === 0) g.ppools.push({ x: p.x, z: p.z, r: P0.r * S.area, t: 0, max: P0.dur * S.dur, dmg: P0.dmg, tick: 0, src: id, heal: P0.heal });
      break;
    }
    case 'drones': case 'carrier': {
      g.droneCfg = { n: P0.n, dmg: P0.dmg, cd: P0.cd, pierce: P0.pierce, carrier: id === 'carrier', ddmg: P0.ddmg || 0, dive: P0.dive || 0, src: id };
      e.cd = 0.5;
      break;
    }
    case 'sweeper': case 'prism': {
      g.sweepCfg = id === 'prism'
        ? { beams: [{ len: 9, turn: 1.6, dmg: 18 }, { len: 6.5, turn: -1.1, dmg: 16 }, { len: 4.5, turn: 0.8, dmg: 14 }], erase: true, src: id }
        : { beams: Array.from({ length: P0.n }, (_, i) => ({ len: P0.len, turn: P0.turn, dmg: P0.dmg, off: (i / P0.n) * TAU })), erase: false, src: id };
      e.cd = 0.5;
      break;
    }
  }
}

// ---------------------------------------------------------------- cores
export function coreArsenal(g, c, dt) {
  const S = g.S, p = g.p, V = g.theme.vfx, id = c.id, P0 = P[id](c.lv);
  switch (id) {
    case 'wake': case 'lasso':
      g.wakeCfg = { len: P0.len * S.dur, w: P0.w * S.area, dmg: P0.dmg, tick: P0.tick, slow: P0.slow, lasso: id === 'lasso', loop: P0.loop || 0, src: id };
      break;
    case 'echo': case 'paradox':
      g.echoCfg = { delays: P0.delays || [P0.delay], dmg: P0.dmg, rate: P0.rate, burst: P0.burst || 0, src: id };
      break;
    case 'cryo': case 'zero': {
      const zero = id === 'zero';
      g.zeroOn = zero;
      c.cd = (c.cd ?? 1) - dt;
      if (c.cd > 0) break;
      c.cd = P0.cd * S.cd;
      const R = P0.r * S.area;
      g.near(p.x, p.z, R + 1.5, (o) => {
        if (!o.alive || D2(o.x, o.z, p.x, p.z) > (R + o.r * 0.5) ** 2) return;
        g.damage(o, P0.dmg, id, o.x, o.z);
        if (!o.alive) return;
        o.slow = Math.max(o.slow || 0, P0.slow * (o.boss ? 0.5 : 1)); o.slowT = 2 * S.dur;
        if (!o.boss && !o.hazard && (P0.freeze >= 1 || g.rng.next() < P0.freeze)) o.frz = (zero ? 1.8 : 1.5) * S.dur;
      });
      V.cryoPulse(g, p.x, p.z, R, zero);
      g.snd('cryo');
      break;
    }
  }
}

// ---------------------------------------------------------------- per-step update
export function updateArsenal(g, dt) {
  const p = g.p, S = g.S, V = g.theme.vfx, now = g.t;
  // flak shells
  if (g.shells.length) {
    const out = [];
    for (const sh of g.shells) {
      sh.t += dt;
      if (sh.t < sh.max) { out.push(sh); continue; }
      blastAt(g, sh.x1, sh.z1, sh.r, sh.dmg, sh.src);
      V.flakBurst(g, sh.x1, sh.z1, sh.r, !!sh.mini);
      for (let i = 0; i < sh.shrap; i++) { const a = (i / sh.shrap) * TAU + g.vr.range(-0.2, 0.2); g.fireBolt('shrap', sh.x1, sh.z1, Math.sin(a), Math.cos(a), { speed: 17, life: 0.32, dmg: sh.sdmg, r: 0.22, src: sh.src, noEcho: true }); }
      for (let i = 0; i < sh.bomb; i++) { const a = g.vr.range(0, TAU), d = g.vr.range(1.6, 3.6); out.push({ x0: sh.x1, z0: sh.z1, x1: sh.x1 + Math.sin(a) * d, z1: sh.z1 + Math.cos(a) * d, t: 0, max: 0.3, dmg: sh.bdmg, r: 1.5 * S.area, shrap: 0, sdmg: 0, bomb: 0, bdmg: 0, src: sh.src, mini: true }); }
      g.snd('boom', sh.mini ? 0.4 : 0.7);
    }
    g.shells = out;
  }
  // mines
  if (g.mines.length) {
    for (const m of g.mines) {
      m.t += dt;
      if (m.trig < 0 && m.t > 0.35) {
        let hit = false;
        g.near(m.x, m.z, 3, (o) => { if (!hit && o.alive && !o.hazard && D2(o.x, o.z, m.x, m.z) < (0.9 + o.r) ** 2) hit = true; });
        if (hit) { m.trig = m.vortex ? 0.8 : 0; if (m.vortex) g.snd('mine'); }
      }
      if (m.trig >= 0) {
        m.trig -= dt;
        if (m.vortex && m.trig > 0) {
          g.near(m.x, m.z, m.pull + 1, (o) => {
            if (!o.alive || o.boss || o.hazard) return;
            const dx = m.x - o.x, dz = m.z - o.z, d = Math.hypot(dx, dz) || 1;
            if (d < m.pull) { const k = Math.min(d, 9 * dt / Math.max(0.6, Math.min(o.mass, 5) * 0.5)); o.x += dx / d * k; o.z += dz / d * k; }
          });
        }
        if (m.trig <= 0) {
          m.dead = true;
          blastAt(g, m.x, m.z, m.r, m.dmg, m.src);
          V.mineBlast(g, m.x, m.z, m.r, m.vortex);
          g.snd('boom', 0.8);
          if (m.chain) for (const o of g.mines) if (!o.dead && o.trig < 0 && D2(o.x, o.z, m.x, m.z) < (m.r + 1.5) ** 2) o.trig = 0.12;
        }
      }
      if (m.t > 40) m.dead = true;
    }
    g.mines = g.mines.filter((m) => !m.dead);
  }
  // discs
  if (g.discs.length) {
    const v = g.view, sp = Math.hypot(p.vx, p.vz) / Math.max(1, S.move);
    for (const d of g.discs) {
      d.life -= dt; d.spin += dt * 18; d.lastT -= dt;
      const k = d.comet ? 1 + 0.9 * clamp(sp, 0, 1.4) : 1, rr = d.r * (d.comet ? 1 + 0.5 * clamp(sp, 0, 1.4) : 1);
      d.rr = rr;
      d.x += d.vx * dt; d.z += d.vz * dt;
      // screen edges bounce the disc back in
      const x0 = p.x - v.hw + 0.6, x1 = p.x + v.hw - 0.6, z0 = p.z - v.hz0 + 0.6, z1 = p.z + v.hz1 - 0.6;
      if ((d.x < x0 && d.vx < 0) || (d.x > x1 && d.vx > 0)) { d.vx = -d.vx; if (!d.comet) d.b--; }
      if ((d.z < z0 && d.vz < 0) || (d.z > z1 && d.vz > 0)) { d.vz = -d.vz; if (!d.comet) d.b--; }
      let hitO = null;
      g.near(d.x, d.z, rr + 2, (o) => { if (!hitO && o.alive && (o !== d.last || d.lastT <= 0) && D2(o.x, o.z, d.x, d.z) < (rr + o.r) ** 2) hitO = o; });
      if (hitO) {
        g.damage(hitO, d.dmg * k, d.src, hitO.x, hitO.z);
        V.discHit(g, d.x, d.z);
        d.last = hitO; d.lastT = 0.25;
        const nx = g.nearest(d.x, d.z, 12, new Set([hitO]));
        const s = Math.hypot(d.vx, d.vz);
        if (nx) { const dx = nx.x - d.x, dz = nx.z - d.z, l = Math.hypot(dx, dz) || 1; d.vx = dx / l * s; d.vz = dz / l * s; }
        else { const a = g.vr.range(0, TAU); d.vx = Math.sin(a) * s; d.vz = Math.cos(a) * s; }
        if (!d.comet) d.b--;
      }
      if (d.comet) {
        d.trT -= dt;
        if (d.trT <= 0) { d.trT = 0.05; d.trail.push({ x: d.x, z: d.z, t: now }); }
        while (d.trail.length && now - d.trail[0].t > 0.5) d.trail.shift();
        d.cutT -= dt;
        if (d.cutT <= 0 && d.trail.length > 2) {
          d.cutT = 0.2;
          const hit = new Set();
          for (let i = 0; i < d.trail.length; i += 2) { const q = d.trail[i]; g.near(q.x, q.z, 1.6, (o) => { if (o.alive && !hit.has(o) && D2(o.x, o.z, q.x, q.z) < (0.6 + o.r) ** 2) { hit.add(o); g.damage(o, d.dmg * 0.35 * k, d.src, o.x, o.z); } }); }
        }
      }
      if (d.b < 0 || d.life <= 0) d.dead = true;
    }
    g.discs = g.discs.filter((d) => !d.dead);
  }
  // orbital strikes
  if (g.strikes.length) {
    const out = [];
    for (const st of g.strikes) {
      st.t += dt;
      if (st.t < st.max) { out.push(st); continue; }
      blastAt(g, st.x, st.z, st.r, st.dmg, st.src);
      V.orbitalHit(g, st.x, st.z, st.r, st.src === 'skylance');
      if (st.burn) g.ppools.push({ x: st.x, z: st.z, r: st.r * 0.8, t: 0, max: st.burn, dmg: 8, tick: 0.1, src: st.src, burn: true });
    }
    g.strikes = out;
  }
  // plasma blobs and pools
  if (g.blobs.length) {
    const out = [];
    for (const b of g.blobs) {
      b.t += dt;
      if (b.t < b.max) { out.push(b); continue; }
      g.ppools.push({ x: b.x1, z: b.z1, r: b.r, t: 0, max: b.dur, dmg: b.dmg, tick: 0, src: b.src });
      V.blobSplash(g, b.x1, b.z1, b.r);
    }
    g.blobs = out;
  }
  if (g.ppools.length) {
    let healing = false;
    for (const q of g.ppools) {
      q.t += dt; q.tick -= dt;
      if (q.tick <= 0) {
        q.tick = q.burn ? 0.25 : 0.5;
        g.near(q.x, q.z, q.r + 1.5, (o) => { if (o.alive && D2(o.x, o.z, q.x, q.z) < (q.r + o.r * 0.5) ** 2) g.damage(o, q.dmg, q.src, o.x, o.z); });
      }
      if (q.heal && !healing && D2(q.x, q.z, p.x, p.z) < q.r * q.r) healing = true;
    }
    if (healing && !p.dead && p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + 1 * dt); p.healed += dt; }
    g.ppools = g.ppools.filter((q) => q.t < q.max);
    if (g.ppools.length > 70) g.ppools.splice(0, g.ppools.length - 70);
  }
  // drones
  const DC = g.droneCfg;
  if (DC) {
    while (g.drones.length < DC.n) g.drones.push({ x: p.x, z: p.z, cd: g.vr.range(0, 0.5), st: 0, t: 0 });
    if (g.drones.length > DC.n) g.drones.length = DC.n;
    const n = g.drones.length, R = 2.0 + n * 0.12;
    if (DC.carrier) {
      g.diveT -= dt;
      if (g.diveT <= 0) {
        g.diveT = DC.dive;
        let tgt = null;
        for (const o of g.enemies) if (o.alive && !o.hazard && g.onScreen(o, -1) && (!tgt || o.hp > tgt.hp)) tgt = o;
        if (tgt) for (const d of g.drones) { d.st = 1; d.t = 0; d.tg = tgt; d.sx = d.x; d.sz = d.z; }
      }
    }
    g.drones.forEach((d, i) => {
      const a = (i / n) * TAU + now * 0.8, hx = p.x + Math.sin(a) * R, hz = p.z + Math.cos(a) * R * 0.85;
      if (d.st === 1) {
        d.t += dt;
        const tg = d.tg, f = Math.min(1, d.t / 0.35);
        if (tg) { d.x = d.sx + (tg.x - d.sx) * f * f; d.z = d.sz + (tg.z - d.sz) * f * f; }
        if (f >= 1) { if (tg && tg.alive) { g.damage(tg, DC.ddmg, DC.src, tg.x, tg.z); V.droneDive(g, d.x, d.z); } d.st = 2; d.t = 0; }
        return;
      }
      if (d.st === 2) { d.t += dt; if (d.t > 0.6) d.st = 0; }
      const k = Math.min(1, dt * (d.st === 2 ? 3 : 8));
      d.x += (hx - d.x) * k; d.z += (hz - d.z) * k;
      d.cd -= dt;
      if (d.cd <= 0 && d.st === 0) {
        const t = g.nearest(d.x, d.z, 12);
        if (t) {
          d.cd = DC.cd * S.cd;
          const dx = t.x - d.x, dz = t.z - d.z, l = Math.hypot(dx, dz) || 1;
          g.fireBolt('drone', d.x, d.z, dx / l, dz / l, { speed: 28, life: 0.5, dmg: DC.dmg, pierce: DC.pierce, r: 0.22, src: DC.src });
          if (g.vr.next() < 0.3) g.snd('pulse', 0.4);
        } else d.cd = 0.15;
      }
    });
  }
  // laser sweeper
  const SC = g.sweepCfg;
  if (SC) {
    SC.beams.forEach((bm, i) => {
      g.sweepA[i] = (g.sweepA[i] || bm.off || 0) + (TAU / bm.turn) * dt;
      const a = g.sweepA[i], dx = Math.sin(a), dz = Math.cos(a), len = bm.len * S.area * (1 + (S.size - 1)), w = 0.55 * S.size;
      const ax = p.x + dx * 0.9, az = p.z + dz * 0.9;
      bm.ax = ax; bm.az = az; bm.bx = ax + dx * len; bm.bz = az + dz * len; bm.w = w;
      g.near(ax + dx * len * 0.5, az + dz * len * 0.5, len * 0.5 + 2, (o) => {
        if (!o.alive) return;
        const u = clamp((o.x - ax) * dx + (o.z - az) * dz, 0, len);
        if (D2(o.x, o.z, ax + dx * u, az + dz * u) > (w + o.r) ** 2) return;
        const key = 'sw' + i;
        if ((o[key] || 0) > now) return;
        o[key] = now + 0.32;
        g.damage(o, bm.dmg, SC.src, o.x, o.z);
      });
      if (SC.erase && g.bullets.length) g.bullets = g.bullets.filter((b) => { const u = clamp((b.x - ax) * dx + (b.z - az) * dz, 0, len); if (D2(b.x, b.z, ax + dx * u, az + dz * u) > (w + b.r) ** 2) return true; V.bulletPop(g, b.x, b.z); return false; });
    });
  }
  // Ion Wake: the engine trail burns
  const WC = g.wakeCfg;
  if (WC) {
    g.trailT -= dt;
    const moving = Math.hypot(p.vx, p.vz) > 1;
    if (g.trailT <= 0 && moving && !p.dead) { g.trailT = 0.05; const [fx, fz] = g.facing(); g.trail.push({ x: p.x - fx * 0.9, z: p.z - fz * 0.9, t: now }); }
    while (g.trail.length && now - g.trail[0].t > WC.len) g.trail.shift();
    g.wakeT -= dt;
    if (g.wakeT <= 0 && g.trail.length > 1) {
      g.wakeT = WC.tick;
      const hit = new Set();
      for (let i = 0; i < g.trail.length; i += 2) {
        const q = g.trail[i];
        g.near(q.x, q.z, WC.w + 1.5, (o) => {
          if (!o.alive || hit.has(o) || D2(o.x, o.z, q.x, q.z) > (WC.w * 0.5 + o.r) ** 2) return;
          hit.add(o);
          g.damage(o, WC.dmg, WC.src, o.x, o.z);
          if (WC.slow && o.alive) { o.slow = Math.max(o.slow || 0, WC.slow); o.slowT = Math.max(o.slowT || 0, 0.6); }
        });
      }
    }
    // Plasma Lasso: closing a loop implodes everything inside
    if (WC.lasso) {
      g.loopCd -= dt;
      if (g.loopCd <= 0 && g.trail.length > 12) {
        const T = g.trail;
        for (let i = 0; i < T.length - 10; i++) {
          if (now - T[i].t < 0.6) break;
          if (D2(T[i].x, T[i].z, p.x, p.z) < 1.1 * 1.1) {
            const poly = T.slice(i);
            let area = 0, cx = 0, cz = 0;
            for (let j = 0; j < poly.length; j++) { const a = poly[j], b = poly[(j + 1) % poly.length]; area += a.x * b.z - b.x * a.z; cx += a.x; cz += a.z; }
            area = Math.abs(area) / 2; cx /= poly.length; cz /= poly.length;
            if (area > 5) {
              let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
              for (const q of poly) { minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x); minZ = Math.min(minZ, q.z); maxZ = Math.max(maxZ, q.z); }
              const rad = Math.max(maxX - minX, maxZ - minZ);
              g.near(cx, cz, rad, (o) => { if (o.alive && o.x > minX && o.x < maxX && o.z > minZ && o.z < maxZ && inPoly(poly, o.x, o.z)) { g.damage(o, WC.loop, WC.src, o.x, o.z); if (o.alive && !o.boss) { o.x += (cx - o.x) * 0.5; o.z += (cz - o.z) * 0.5; } } });
              V.lassoImplode(g, cx, cz, Math.sqrt(area / Math.PI));
              g.snd('big'); g.shake = Math.max(g.shake, 0.5);
              g.trail = []; g.loopCd = 0.6;
            }
            break;
          }
        }
      }
    }
  }
  // Echo Shade: follow your path a few seconds behind
  const EC = g.echoCfg;
  if (EC) {
    g.path.push({ x: p.x, z: p.z, a: p.ang, t: now });
    while (g.path.length > 2 && now - g.path[0].t > 5) g.path.shift();
    g.echoes.length = EC.delays.length;
    EC.delays.forEach((dl, i) => {
      const ec = g.echoes[i] || (g.echoes[i] = { x: p.x, z: p.z, a: p.ang, bcd: 0, ready: false });
      const tt = now - dl;
      let q = g.path[0];
      for (let j = g.path.length - 1; j >= 0; j--) if (g.path[j].t <= tt) { q = g.path[j]; break; }
      ec.x = q.x; ec.z = q.z; ec.a = q.a; ec.ready = now > dl + 0.3; ec.bcd -= dt;
      // Paradox Squadron: crossing an echo's path sets off a time burst
      if (EC.burst && ec.ready && ec.bcd <= 0 && D2(ec.x, ec.z, p.x, p.z) < 1.5 * 1.5 && Math.hypot(p.vx, p.vz) > 1.5) {
        ec.bcd = 1.5;
        g.near(ec.x, ec.z, 5, (o) => { if (o.alive && D2(o.x, o.z, ec.x, ec.z) < 16) { g.damage(o, EC.burst, EC.src, o.x, o.z); if (o.alive) { o.slow = Math.max(o.slow || 0, 0.5); o.slowT = 1.5; } } });
        V.timeBurst(g, ec.x, ec.z, 4);
        g.snd('evolve', 0.5);
      }
    });
  }
}

function inPoly(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

function blastAt(g, x, z, r, dmg, src) {
  g.near(x, z, r + 2, (o) => { if (o.alive && D2(o.x, o.z, x, z) < (r + o.r * 0.5) ** 2) g.damage(o, dmg, src, o.x, o.z, { kb: 3, kbx: (o.x - x) / (Math.hypot(o.x - x, o.z - z) || 1), kbz: (o.z - z) / (Math.hypot(o.x - x, o.z - z) || 1) }); });
}

// ---------------------------------------------------------------- drawing
export function renderArsenal(g) {
  const V = g.theme.vfx, A = g.A;
  for (const sh of g.shells) V.shell(g, sh);
  for (const b of g.blobs) V.blob(g, b);
  for (const q of g.ppools) if (g.onScreen(q, 3)) V.ppool(g, q);
  for (const st of g.strikes) V.strikeMark(g, st);
  for (const m of g.mines) V.mine(g, m);
  for (const d of g.discs) V.disc(g, d);
  for (const d of g.drones) V.drone(g, d);
  if (g.sweepCfg) for (const bm of g.sweepCfg.beams) if (bm.ax != null) V.sweepBeam(g, bm, g.sweepCfg.erase);
  if (g.wakeCfg && g.trail.length > 1) V.wakeTrail(g, g.trail, g.wakeCfg);
  if (A.ghosts) A.ghosts.update(g, g.echoCfg ? g.echoes : []);
}
