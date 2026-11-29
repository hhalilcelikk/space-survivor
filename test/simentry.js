import * as THREE from 'three';
import { Particles } from '../src/engine/particles.js';
import { Ribbons } from '../src/engine/ribbons.js';
import theme from '../src/theme/foundry.js';
import { Game } from '../src/game.js';
import { runMods } from '../src/data.js';
import { ITEMS } from '../src/data.js';

export function run(minutes, seed, mode) {
  const scene = new THREE.Scene(), time = { value: 0 };
  const fx = new Particles(5000, {}), rb = new Ribbons(20000, {});
  const caps = { enemies: 250, shots: 300, gems: 300, nums: 30, chunks: 360 };
  const g = new Game({ scene, time, fx, rb, theme, caps, opts: { seed, items: process.env.SHIP ? undefined : [['pulse', 1]], galaxy: +(process.env.G || 1), mods: process.env.PILOT ? runMods({ ship: process.env.SHIP || 'vanguard', pilot: JSON.parse(process.env.PILOT), ships: {} }) : undefined } });
  g.view = { hw: 10.8, hz0: 25, hz1: 21 };
  if (process.env.HURT) {
    const h0 = g.hurtPlayer.bind(g);
    g.hurtPlayer = (v, shot) => {
      const near = g.enemies.filter((e) => e.alive && Math.hypot(e.x - g.p.x, e.z - g.p.z) < e.r + 2.5).map((e) => e.kind + (e.elite ? '*' : '')).join(',');
      console.log(`   hurt ${(g.t / 60).toFixed(2)}m v=${v.toFixed(1)} shot=${!!shot} hp=${g.p.hp.toFixed(0)} near=[${near}] bullets=${g.bullets.length} tele=${g.tele.length}`);
      return h0(v, shot);
    };
  }
  const score = (c) => {
    if (c.type === 'evolve') return 100;
    if (!c.id) return 1;
    const it = ITEMS[c.id];
    if (it.kind === 'gun') return c.type === 'new' ? 40 : 50;
    if (it.kind === 'core') return c.type === 'new' ? (g.inv.gun.length < 2 ? 36 : 45) : 48;
    const pairs = g.inv.gun.some((x) => ITEMS[x.id].base === c.id) || g.inv.core.some((x) => (ITEMS[x.id].bases || []).includes(c.id));
    return pairs ? 44 : 20;
  };
  const t0 = Date.now();
  let nextLog = 30, evos = [], firstLv = {};
  const steps = minutes * 3600;
  for (let i = 0; i < steps; i++) {
    const p = g.p;
    if (i % 6 === 0) {
      let tx = 0, tz = 0;
      for (const e of g.enemies) { if (!e.alive) continue; const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz) || 1; const R = e.boss ? 12 : e.elite ? 9 : 6.5; if (d < R) { const w = (R - d) / R * (e.boss ? 4 : e.elite ? 3 : 1) * (e.hazard ? 1.6 : 1); tx += dx / d * w; tz += dz / d * w; } }
      for (const b of g.bullets) { const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || 1; if (d < 3.5) { const w = (3.5 - d) / 3.5 * 2.5; tx += dx / d * w; tz += dz / d * w; } }
      for (const t of g.tele) { if (t.kind === 'ring') { const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz) || 1; if (d < t.r + 1.5) { tx += dx / d * 3; tz += dz / d * 3; } } else if (t.kind === 'lane') { const px = p.x - t.x, pz = p.z - t.z, u = px * t.dx + pz * t.dz; if (u > -1 && u < t.len + 1) { const s = px * -t.dz + pz * t.dx; if (Math.abs(s) < t.w + 1.2) { const sg = s >= 0 ? 1 : -1; tx += -t.dz * sg * 3; tz += t.dx * sg * 3; } } } }
      if (g.twist && g.twist.maw) { const M0 = g.twist.maw, dx = p.x - M0.x, dz = p.z - M0.z, d = Math.hypot(dx, dz) || 1; if (d < M0.R + 2) { const w = (M0.R + 2 - d) / M0.R * 5; tx += dx / d * w; tz += dz / d * w; } }
      let best = null, bd = 1e9;
      if (g.gate) { best = g.gate; bd = 0; }
      for (const c of g.chests) { const d = Math.hypot(c.x - p.x, c.z - p.z) * 0.5; if (d < bd) { bd = d; best = c; } }
      for (const m of g.gems) { const d = Math.hypot(m.x - p.x, m.z - p.z); if (d < bd) { bd = d; best = m; } }
      let gx = 0, gz = 0;
      if (best && bd < 20) { const d = Math.hypot(best.x - p.x, best.z - p.z) || 1; gx = (best.x - p.x) / d; gz = (best.z - p.z) / d; }
      let ix = tx * 1.4 + gx * (g.gate ? 3 : 0.9), iz = tz * 1.4 + gz * (g.gate ? 3 : 0.9);
      if (!best && Math.hypot(tx, tz) < 0.1) { ix = Math.sin(g.t * 0.3); iz = Math.cos(g.t * 0.23); }
      const l = Math.hypot(ix, iz) || 1; g.input = { x: ix / l, z: iz / l };
    }
    g.step(1 / 60);
    for (const ev of g.events) {
      if (ev.type === 'chest') for (let k = 0; k < (ev.n || 1); k++) { const r = g.chestReward(); if (r.type === 'evolve') evos.push(r.id + '@' + (g.t / 60).toFixed(1)); }
      else if (ev.type === 'cleared') { console.log(`>>> CLEARED galaxy ${ev.g} at ${(g.t / 60).toFixed(2)} min, lv${g.level}`); g.done2 = true; }
      else if (ev.type === 'toast' && (ev.kind === 'boss')) console.log(`   [${(g.gt / 60).toFixed(2)}] ${ev.text}`);
    }
    g.events.length = 0;
    while (g.pending > 0) {
      const cs = g.offers(3);
      let bi = 0; cs.forEach((c, k) => { if (score(c) > score(cs[bi])) bi = k; });
      const c = cs[bi]; g.apply(c); g.pending--;
      if (c.type === 'evolve') evos.push(c.id + '@' + (g.t / 60).toFixed(1));
    }
    if (p.dead) { console.log('DIED at', (g.t / 60).toFixed(2), 'min', 'lv' + g.level); break; }
    if (g.done2) break;
    if (g.t >= nextLog) {
      nextLog += 30;
      const dps = Object.entries(g.dmgBy).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => k + ':' + Math.round(v / g.t)).join(' ');
      const hist = {}; for (const e of g.enemies) hist[e.kind] = (hist[e.kind] || 0) + 1;
      if (process.env.HIST) console.log("   kinds", JSON.stringify(hist));
      console.log(`${(g.t / 60).toFixed(1)}m G${g.galaxy} lv${g.level} hp${Math.round(p.hp)}/${p.maxHp} kills${g.kills} en${g.enemies.length} gems${g.gems.length} | ${[...g.inv.gun, ...g.inv.core].map((e) => e.id + e.lv).join(' ')} | ${g.inv.base.map((e) => e.id + e.lv).join(' ')} | dps ${dps}`);
    }
  }
  console.log('evolutions:', evos.join(', ') || 'none', '| real', ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
