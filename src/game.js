// The run: player, enemies, spawning, weapons, cores, XP, chests. Fixed 60 Hz steps.
import * as THREE from 'three';
import { RNG, TAU, clamp } from './engine/rng.js';
import { ITEMS, xpNeed, ENEMIES, hpScale, eliteHp, P, BOSSES, AFFIXES, AFFIX_NAME, galaxyMul, GALAXY_MIN, GEM_TIERS, eliteName, runMods } from './data.js';
import { resetArsenal, fireArsenal, coreArsenal, updateArsenal, renderArsenal, isArsenalGun, isArsenalCore, echoShots } from './arsenal.js';
import { galaxyOf } from './theme/env.js';

const CELL = 3;
const BASE_SPEED = 6.2, BASE_PICKUP = 4.5;
const D2 = (ax, az, bx, bz) => { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; };

// group size and spawn-budget cost per enemy type
const WAVE = {
  mite: { cost: 1 }, raider: { cost: 2, n: [3, 5] }, darter: { cost: 3, n: [2, 3] }, gunship: { cost: 4, n: [1, 2] },
  sapper: { cost: 3, n: [2, 3] }, hauler: { cost: 14, n: [1, 1] }, nest: { cost: 18, n: [1, 1] }, warden: { cost: 9, n: [1, 1] },
  lancer: { cost: 4, n: [1, 2] }, bombard: { cost: 7, n: [1, 1] }, spinner: { cost: 10, n: [1, 1] },
};
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);

class Pool {
  constructor(scene, def) {
    this.def = def;
    this.im = new THREE.InstancedMesh(def.geo, def.mat, def.cap);
    this.im.setColorAt(0, new THREE.Color(0, 0, 0));
    this.im.frustumCulled = false; this.im.count = 0;
    scene.add(this.im);
    if (def.outline) {
      this.ol = new THREE.InstancedMesh(def.geo, def.outline, def.cap);
      this.ol.instanceMatrix = this.im.instanceMatrix;
      this.ol.frustumCulled = false; this.ol.count = 0;
      scene.add(this.ol);
    }
    this.k = 0;
  }
  begin() { this.k = 0; }
  put(m, r = 0, g = 0, b = 0) {
    if (this.k >= this.def.cap) return;
    this.im.setMatrixAt(this.k, m);
    Pool.c.setRGB(r, g, b);
    this.im.setColorAt(this.k, Pool.c);
    this.k++;
  }
  end() {
    this.im.count = this.k;
    if (this.ol) this.ol.count = this.k;
    this.im.instanceMatrix.needsUpdate = true;
    if (this.im.instanceColor) this.im.instanceColor.needsUpdate = true;
  }
}
Pool.c = new THREE.Color();

export class Game {
  constructor(app) {
    this.app = app;
    this.theme = app.theme;
    this.fx = app.fx; this.rb = app.rb; this.time = app.time;
    this.A = this.theme.build(app);
    app.scene.add(this.A.ship);
    this.pools = {};
    for (const [k, def] of Object.entries(this.A.kinds)) this.pools[k] = new Pool(app.scene, def);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    this._v = new THREE.Vector3(); this._s = new THREE.Vector3(); this._q2 = new THREE.Quaternion(); this._q3 = new THREE.Quaternion(); this._z = new THREE.Vector3(0, 0, 1);
    this.grid = new Map();
    this.view = { hw: 12, hz0: 20, hz1: 20 };
    this.caps = app.caps;
    this.input = { x: 0, z: 0 };
    this.snd = app.sfx ? (n, k) => app.sfx.play(n, k) : () => {};
    this.reset(app.opts || {});
  }

  // ---------------------------------------------------------------- setup
  reset(o = {}) {
    this.seed = o.seed ?? ((Math.random() * 1e9) | 0);
    this.rng = new RNG(this.seed); this.vr = new RNG(this.seed * 7 + 3);
    this.t = 0; this.hitstop = 0; this.slow = 0; this.shake = 0;
    this.mods = o.mods || runMods(null); this.slots = this.mods.slots;
    this.p = { x: 0, z: 0, vx: 0, vz: 0, ang: Math.PI, bank: 0, thrust: 0, r: 0.8 * this.mods.size, hp: 100, maxHp: 100, regenAcc: 0, hurt: 0, dead: false, deadT: 0, healT: 0, healed: 0, invT: 0, dodgeT: 0, shotInv: 0 };
    this.enemies = []; this.projs = []; this.seekers = []; this.arcs = []; this.beams = []; this.scars = [];
    this.fields = []; this.gems = []; this.chests = []; this.magnets = []; this.chunks = []; this.orbs = []; this.nums = []; this.queue = [];
    this.inv = { gun: [], base: [], core: [] };
    this.level = 1; this.xp = 0; this.pending = 0;
    this.kills = 0; this.scrap = 0; this.dmgBy = {};
    this.rerolls = 2 + this.mods.rerolls; this.banishes = 1; this.banished = new Set(); this.revives = this.mods.revive;
    this.events = [];
    this.spawnT = { rock: 2, wreck: 5, budget: 3, next: null };
    this.eliteMin = 0; this.done = new Set();
    this.halo = { tick: 0, hit: 0, pulse: 5, healWin: 0, healN: 0 };
    this.grav = { regrow: 0, hits: new Map() };
    this.hz = null; this.haloR = 0;
    this.god = !!o.god;
    this.galaxy = Math.max(1, (o.galaxy | 0) || 1); this.gt = 0; this.M = galaxyMul(this.galaxy); this.G = galaxyOf(this.galaxy);
    this.bullets = []; this.tele = []; this.puddles = []; this.sweeps = []; this.bolts = [];
    this.boss = null; this.gate = null; this.warp = null;
    this.twist = { t: 4, maw: null };
    if (this.G.twist === 'maw') this.spawnMaw();
    this.A.setGalaxy(this.galaxy);
    if (this.A.setShip) this.A.setShip(this.mods.ship);
    resetArsenal(this);
    this.heals = []; this.mortars = []; this.cleared = false; this.readySeen = new Set();
    this.recalc();
    this.fx.n = 0;
    for (const [id, lv] of o.items || [[this.mods.start, 1]]) this.grant(id, lv);
    if (o.t) { this.t = o.t * 60; this.gt = this.t; this.eliteMin = Math.floor(o.t); for (const m of [2.5, 7.5, 12.5]) if (o.t > m) this.done.add('ev' + m); for (const b of Object.keys(BOSSES)) if (o.t > +b + 0.25) this.done.add('boss' + b); }
    this.p.hp = this.p.maxHp;
  }

  grant(id, lv = 1) {
    const it = ITEMS[id];
    if (!it) return;
    if (it.evolved) {
      const e = this.inv[it.kind].find((x) => x.id === it.from) || (this.inv[it.kind].push({ id: it.from, lv: ITEMS[it.from].max }), this.inv[it.kind].at(-1));
      e.id = id; e.evo = true;
    } else {
      let e = this.inv[it.kind].find((x) => x.id === id);
      if (!e) { e = { id, lv: 0, cd: 0.4 }; this.inv[it.kind].push(e); }
      e.lv = Math.min(it.max, lv);
    }
    this.recalc();
  }

  // ---------------------------------------------------------------- stats
  lv(id) { for (const k of ['gun', 'base', 'core']) { const e = this.inv[k].find((x) => x.id === id); if (e) return e.lv; } return 0; }
  owns(id) { return this.lv(id) > 0 || this.inv.gun.some((x) => x.id === id) || this.inv.core.some((x) => x.id === id); }
  recalc() {
    const L = (id) => { const e = this.inv.base.find((x) => x.id === id); return e ? e.lv : 0; };
    const sp = L('splitter');
    const M = this.mods || runMods(null);
    const S = this.S = {
      dmg: 1 + 0.08 * L('over') + M.dmg,
      amount: [0, 1, 1, 2, 2, 3][sp],
      size: (1 + (sp >= 2 ? 0.05 : 0) + (sp >= 4 ? 0.05 : 0)) * (1 + M.big),
      critC: 0.05 + 0.04 * L('uplink'), critM: 1.5 + 0.1 * L('uplink'),
      dur: 1 + 0.1 * L('chrono') + M.dur,
      pspeed: 1 + 0.1 * L('velocity'), range: 1 + 0.05 * L('velocity'),
      area: 1 + 0.08 * L('field') + M.area,
      pickup: BASE_PICKUP * (1 + 0.25 * L('tractor') + M.pickup),
      move: BASE_SPEED * (1 + 0.06 * L('thrusters') + M.move),
      cd: Math.max(0.4, 1 - 0.06 * L('cool') + M.cd),
      regen: 0.2 * L('nanite') + M.regen,
      maxHp: Math.round(M.hp + 20 * L('hull')),
      armor: L('ablative') + M.armor,
      xpMul: 1 + M.xp,
    };
    const p = this.p;
    if (p) { const gain = S.maxHp - p.maxHp; p.maxHp = S.maxHp; if (gain > 0) p.hp = Math.min(p.maxHp, p.hp + gain); }
  }

  // ---------------------------------------------------------------- spatial
  key(ix, iz) { return (ix + 50000) * 100003 + (iz + 50000); }
  buildGrid() {
    this.grid.clear();
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const k = this.key(Math.floor(e.x / CELL), Math.floor(e.z / CELL));
      let a = this.grid.get(k);
      if (!a) { a = []; this.grid.set(k, a); }
      a.push(e);
    }
  }
  near(x, z, r, fn) {
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const a = this.grid.get(this.key(ix, iz));
      if (a) for (const e of a) if (e.alive) fn(e);
    }
  }
  nearest(x, z, maxD, skip, hazards = true) {
    let best = null, bd = maxD * maxD;
    for (const e of this.enemies) {
      if (!e.alive || (!hazards && e.hazard) || (skip && skip.has(e))) continue;
      const d = D2(e.x, e.z, x, z) * (e.hazard ? 1.4 : 1);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  onScreen(e, pad = 0) {
    const p = this.p, v = this.view;
    return Math.abs(e.x - p.x) < v.hw + pad && e.z - p.z > -v.hz0 - pad && e.z - p.z < v.hz1 + pad;
  }
  spawnChunks(x, z, n, kind = 'cWreck', o = {}) {
    if (this.chunks.length > this.caps.chunks) return;
    const r = this.vr;
    for (let i = 0; i < n; i++) {
      const a = r.range(0, TAU), sp = r.range(o.min ?? 2, o.max ?? 7);
      this.chunks.push({ kind, x: x + Math.sin(a) * 0.2, y: 0.2, z: z + Math.cos(a) * 0.2, vx: Math.sin(a) * sp, vy: r.range(-0.5, 1.5), vz: Math.cos(a) * sp, rx: r.range(0, TAU), ry: r.range(0, TAU), rz: r.range(0, TAU), wx: r.range(-8, 8), wy: r.range(-8, 8), wz: r.range(-8, 8), s: r.range(o.smin ?? 0.12, o.smax ?? 0.32), life: 0, max: r.range(o.lmin ?? 1.2, o.lmax ?? 2.4), hot: o.hot ?? 0 });
    }
  }

  // ---------------------------------------------------------------- spawning
  spawnPoint(ahead = 0.6, margin = 2.5) {
    const p = this.p, v = this.view, r = this.rng;
    const W = v.hw + margin, Z0 = v.hz0 + margin, Z1 = v.hz1 + margin;
    let side;
    const sp = Math.hypot(p.vx, p.vz);
    if (sp > 1 && r.next() < ahead) {
      const fx = p.vx / sp, fz = p.vz / sp;
      if (Math.abs(fx) * (Z0 + Z1) * 0.5 > Math.abs(fz) * W) side = fx > 0 ? 1 : 3; else side = fz > 0 ? 2 : 0;
    } else side = r.int(0, 3);
    if (side === 0) return [p.x + r.range(-W, W), p.z - Z0];
    if (side === 2) return [p.x + r.range(-W, W), p.z + Z1];
    if (side === 1) return [p.x + W, p.z + r.range(-Z0, Z1)];
    return [p.x - W, p.z + r.range(-Z0, Z1)];
  }

  addEnemy(kind, x, z, o = {}) {
    if (this.enemies.length >= this.caps.enemies && !o.force) return null;
    const d = ENEMIES[kind], gm = this.gt / 60, M = this.M;
    const base = o.hp ?? d.hp * (d.boss ? 1 : d.hazard && kind !== 'wreck' ? 1 + 0.05 * gm : hpScale(gm));
    // later galaxies ease in: half their extra toughness at the start, all of it by minute 2 (you start from zero)
    const ramp = d.boss ? 1 : Math.min(1, 0.5 + gm / 4);
    const hp = o.raw ? base : base * (1 + (M.hp - 1) * ramp);
    const e = { kind, x, z, vx: o.vx ?? 0, vz: o.vz ?? 0, kx: 0, kz: 0, r: o.r ?? d.r, hp, maxHp: hp, dmg: (o.dmg ?? d.dmg) * (1 + (M.dmg - 1) * ramp), xp: o.xp ?? Math.round(d.xp * (M.xp || 1) * 10) / 10, speed: (o.speed ?? d.speed ?? 0) * this.rng.range(0.92, 1.08), mass: o.mass ?? d.mass, hazard: !!d.hazard, elite: !!o.elite, boss: d.boss ? kind : null,
      flash: 0, born: this.t, phase: this.rng.range(0, TAU), hitCd: 0, alive: true, side: this.rng.sign(),
      rx: this.rng.range(0, TAU), ry: this.rng.range(0, TAU), rz: this.rng.range(0, TAU), wx: this.rng.range(-0.6, 0.6), wy: this.rng.range(-0.8, 0.8), wz: this.rng.range(-0.6, 0.6), g: this.rng.int(0, 2), scale: o.scale ?? d.scale ?? 1,
      st: 0, stT: 0, cd: this.rng.range(0.6, 2.4), cd2: 0, sh: 0, shMax: 0, shCd: 0, shHit: 0, lastHit: -9, aff: o.aff || null, face: 0, child: !!o.child, dx: 0, dz: 1 };
    // Storm Reach: Raiders and Gunships carry a one-time shield
    if (this.G.twist === 'storm' && (kind === 'raider' || kind === 'gunship') && !o.elite) { e.sh = e.shMax = hp * 0.4; e.shSrc = 'storm'; }
    this.enemies.push(e);
    return e;
  }

  addRock(size, x, z, vx, vz) {
    return this.addEnemy('rock' + size, x, z, { vx, vz });
  }

  spawnRockCrossing(fast = 1) {
    const p = this.p, r = this.rng;
    const [x, z] = this.spawnPoint(0.3, 3.5);
    const tx = p.x + r.range(-6, 6), tz = p.z + r.range(-6, 6);
    const dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz) || 1, sp = r.range(1.6, 3.0) * fast;
    const roll = r.next();
    this.addRock(roll < 0.25 ? 'L' : roll < 0.65 ? 'M' : 'S', x, z, dx / l * sp, dz / l * sp);
  }

  pickKind(m) {
    const ok = (k) => m >= ENEMIES[k].from * this.M.roster;
    const cnt = {};
    for (const e of this.enemies) if (e.alive) cnt[e.kind] = (cnt[e.kind] || 0) + 1;
    const nNest = cnt.nest || 0, nWard = cnt.warden || 0;
    const W = [['mite', 1]];
    if (ok('raider')) W.push(['raider', 0.25 + 0.02 * m]);
    if (ok('darter')) W.push(['darter', 0.16]);
    if (ok('gunship') && (cnt.gunship || 0) < 2 + 1.5 * m) W.push(['gunship', 0.14]);
    if (ok('lancer') && (cnt.lancer || 0) < 6) W.push(['lancer', 0.12]);
    if (ok('bombard') && (cnt.bombard || 0) < 4) W.push(['bombard', 0.08]);
    if (ok('spinner') && (cnt.spinner || 0) < 2) W.push(['spinner', 0.05]);
    if (ok('sapper')) W.push(['sapper', 0.1]);
    if (ok('hauler')) W.push(['hauler', 0.05]);
    if (ok('nest') && nNest < 2) W.push(['nest', 0.03]);
    if (ok('warden') && nWard < 3) W.push(['warden', 0.04]);
    let sum = 0; for (const w of W) sum += w[1];
    let k = this.rng.next() * sum;
    for (const w of W) { k -= w[1]; if (k <= 0) return w[0]; }
    return 'mite';
  }

  spawner(dt) {
    const m = this.gt / 60, r = this.rng, p = this.p, T = this.spawnT, M = this.M;
    if (this.gate) return; // a calm moment while the warp gate is open
    let alive = 0;
    for (const e of this.enemies) if (e.alive && !e.hazard && !e.boss) alive++;
    const want = Math.min(this.caps.enemies * 0.85, (16 + 12 * m) * M.spawn);
    const bossK = this.boss && this.boss.alive ? (this.boss.boss === 'gate' ? 0.55 : 0.75) : 1;
    const rate = (1.55 + 0.57 * m) * M.spawn * (alive < want ? 1.4 : 1) * bossK;
    T.budget += rate * dt;
    if (alive < this.caps.enemies) {
      if (!T.next) T.next = this.pickKind(m);
      const kind = T.next, w = WAVE[kind];
      const n = kind === 'mite' ? Math.min(20, Math.round(4 + 1.1 * m + r.range(0, 2))) : r.int(w.n[0], w.n[1]) + (kind === 'raider' && m > 8 ? 1 : 0);
      if (T.budget >= n * w.cost) {
        T.budget -= n * w.cost; T.next = null;
        const [x, z] = this.spawnPoint(kind === 'mite' ? 0.6 : 0.5);
        const sp = kind === 'mite' ? 2.5 : 2;
        for (let i = 0; i < n; i++) this.addEnemy(kind, x + r.range(-sp, sp), z + r.range(-sp, sp));
      }
    }
    // asteroids drift across (twice as many in the Shard Field) and wrecks float by
    T.rock -= dt * (this.G.twist === 'shard' ? 2 : 1);
    if (T.rock <= 0) { T.rock = r.range(4.4, 7.2) / (1 + m * 0.03); this.spawnRockCrossing(); }
    T.wreck -= dt;
    if (T.wreck <= 0) { T.wreck = r.range(13, 20); const [x, z] = this.spawnPoint(0.4, 3); const a = r.range(0, TAU); this.addEnemy('wreck', x, z, { vx: Math.sin(a) * 0.7, vz: Math.cos(a) * 0.7 }); }
    // swarm events
    if (m >= 2.5 && !this.done.has('ev2.5')) {
      this.done.add('ev2.5'); this.toast('Swarm closing in', 'warn'); this.snd('alarm');
      const n = Math.min(40, Math.round(28 * M.spawn)), R0 = Math.max(this.view.hw, this.view.hz1) + 3;
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU; this.addEnemy('mite', p.x + Math.sin(a) * R0, p.z + Math.cos(a) * R0, { force: true }); }
    }
    if (m >= 7.5 && !this.done.has('ev7.5')) { this.done.add('ev7.5'); this.toast('Asteroid storm', 'warn'); this.snd('alarm'); for (let i = 0; i < 14; i++) this.spawnRockCrossing(2.2); }
    if (m >= 12.5 && !this.done.has('ev12.5')) {
      this.done.add('ev12.5'); this.toast('A wall of Darters', 'warn'); this.snd('alarm');
      const side = r.sign(), n = 16;
      for (let i = 0; i < n; i++) { const e = this.addEnemy('darter', p.x + side * (this.view.hw + 4), p.z + (i - n / 2) * 2.2, { force: true }); if (e) e.cd = r.range(0.2, 1.4); }
    }
    // elites every minute, never on boss minutes, and paused while the galaxy boss is out
    const whole = Math.floor(m);
    if (whole >= 1 && whole > this.eliteMin) { this.eliteMin = whole; if (whole % 5 !== 0 && whole < GALAXY_MIN) this.spawnElite(whole); }
    for (const [min, kind] of Object.entries(BOSSES)) if (m >= +min && !this.done.has('boss' + min)) { this.done.add('boss' + min); this.spawnBoss(kind); }
  }

  spawnElite(min, near) {
    const r = this.rng;
    const kinds = ['raider', 'darter', 'gunship', 'hauler'].filter((k) => min >= ENEMIES[k].from * this.M.roster);
    const kind = kinds[r.int(0, kinds.length - 1)], d = ENEMIES[kind];
    // galaxy 1 eases in: the nastier affixes join later in the run
    const bag = this.galaxy > 1 ? AFFIXES.slice() : AFFIXES.filter((a) => a === 'volatile' || a === 'shielded' || a === 'splitting' || (a === 'swift' && min >= 6) || (a === 'summoner' && min >= 9)), aff = [];
    for (let i = 0; i < (this.galaxy > 1 ? 2 : 1); i++) aff.push(bag.splice(r.int(0, bag.length - 1), 1)[0]);
    const [x, z] = near ? [near.x + r.range(-4, 4), near.z + r.range(-4, 4)] : this.spawnPoint(0.7, 1.5);
    const swift = aff.includes('swift');
    const e = this.addEnemy(kind, x, z, { elite: true, hp: eliteHp(min), r: d.r * 2, dmg: d.dmg * 2, xp: 50, speed: Math.min((kind === 'hauler' ? d.speed : d.speed * 0.85) * (swift ? 1.6 : 1), this.S.move * 0.9), mass: Math.max(7, d.mass), scale: 2.1, force: true, aff });
    if (!e) return;
    e.sumT = 3; e.name = eliteName(r, aff);
    if (aff.includes('shielded')) { e.sh = e.shMax = e.maxHp * 0.3; e.shSrc = 'affix'; }
    this.theme.vfx.warpIn(this, x, z, 1.4);
    this.toast('Elite: ' + e.name, 'elite'); this.snd('alarm');
  }

  spawnBoss(kind) {
    for (const b of this.enemies) if (b.boss && b.alive && !b.enraged) { b.enraged = true; this.toast(b.name + ' enrages', 'boss'); }
    const [x, z] = this.spawnPoint(0.8, 5);
    const e = this.addEnemy(kind, x, z, { force: true });
    e.name = ENEMIES[kind].name; e.cd = 2.5; e.cd2 = 4; e.atk = 0; e.ph = 1; e.ringN = 0; e.bornT = this.gt;
    e.face = Math.atan2(this.p.x - x, this.p.z - z);
    if (kind === 'gate') this.gt = GALAXY_MIN * 60;
    this.boss = e;
    this.theme.vfx.bossIn(this, e); this.shake = Math.max(this.shake, 0.6);
    this.toast(e.name + ' inbound', 'boss'); this.snd('alarm');
  }

  toast(text, kind = 'info') { this.events.push({ type: 'toast', text, kind }); }

  // ---------------------------------------------------------------- damage
  damage(e, base, src, hx, hz, o = {}) {
    if (!e.alive) return 0;
    const S = this.S;
    let v = o.raw ? base : base * S.dmg * this.rng.range(0.9, 1.1);
    const crit = !o.raw && (this.rng.next() < S.critC || (o.critElite && (e.elite || e.boss)));
    if (crit) v *= S.critM;
    v = Math.max(1, Math.round(v));
    e.lastHit = this.t;
    // Absolute Zero: a frozen enemy shatters when hit, crits its neighbours and spreads the freeze
    if (e.frz > 0 && this.zeroOn && !o.shatter && !e.boss) {
      e.frz = 0; v = Math.round(v * 2);
      this.theme.vfx.shatter(this, e.x, e.z); this.snd('shatter');
      const cm = this.S.critM;
      this.near(e.x, e.z, 3.2, (n) => { if (n === e || !n.alive || D2(n.x, n.z, e.x, e.z) > 2.6 * 2.6) return; this.damage(n, 30 * cm, src, n.x, n.z, { shatter: true }); if (n.alive && !n.boss && !n.hazard) n.frz = Math.max(n.frz || 0, 1); });
    }
    // the Mother Hive cannot be hurt while its Wardens live
    if (e.guards && e.guards.some((w) => w.alive)) { e.shHit = 1; return 0; }
    if (e.sh > 0) {
      const a = Math.min(e.sh, v);
      e.sh -= a; v -= a; e.shHit = 1;
      if (e.sh <= 0) { e.sh = 0; if (e.shSrc === 'warden') e.shCd = 5; this.theme.vfx.shieldPop(this, e.x, e.z, e.r); this.snd('rock'); }
      if (v <= 0) { this.snd('hit', 0.4); return 0; }
    }
    e.hp -= v; e.flash = 1;
    this.snd('hit', e.hazard ? 0.6 : 1);
    this.dmgBy[src] = (this.dmgBy[src] || 0) + Math.min(v, e.hp + v);
    if (o.kb) { const k = o.kb / Math.max(0.6, e.mass); e.kx += o.kbx * k; e.kz += o.kbz * k; }
    if ((crit || this.vr.next() < 0.35 || e.elite || e.boss) && this.nums.length < this.caps.nums) this.nums.push({ x: hx ?? e.x, z: hz ?? e.z, v, crit, t: 0, dx: this.vr.range(-0.6, 0.6) });
    if (e.hp <= 0) this.kill(e, src);
    return v;
  }

  // XP drops as tiered gems: 30 violet, 10 gold, 3 red, 1 blue (at most 4 per kill)
  addGem(x, z, v) {
    let n = 0;
    for (const T of GEM_TIERS) while (v >= T && n < 4) { this.pushGem(x, z, T); v -= T; n++; }
    // a fraction of a point rides on the last gem instead of dropping a gem of its own
    if (v > 0.001) { if (n === 0 || (n < 4 && v >= 0.75)) this.pushGem(x, z, v); else this.gems[this.gems.length - 1].v += v; }
  }
  pushGem(x, z, v) {
    const a = this.vr.range(0, TAU), s = this.vr.range(0.5, 2.5);
    this.gems.push({ x, z, v, vx: Math.sin(a) * s, vz: Math.cos(a) * s, ph: this.vr.range(0, TAU), t: 0 });
    if (this.gems.length > this.caps.gems) {
      // too many on the field: the oldest merges into another, so gems grow a tier instead of piling up
      const g = this.gems.shift();
      const o = this.gems[this.rng.int(0, Math.min(40, this.gems.length - 1))];
      o.v += g.v;
    }
  }

  kill(e, src) {
    if (!e.alive) return;
    e.alive = false;
    const V = this.theme.vfx;
    if (e.kind.startsWith('rock')) {
      V.rockBreak(this, e);
      const sp = Math.hypot(e.vx, e.vz);
      if (e.kind === 'rockL' || e.kind === 'rockM') {
        const n = e.kind === 'rockL' ? 2 : 3, next = e.kind === 'rockL' ? 'M' : 'S';
        for (let i = 0; i < n; i++) {
          const a = this.rng.range(0, TAU), s = sp * 0.6 + this.rng.range(1, 2.5);
          this.addRock(next, e.x + Math.sin(a) * e.r * 0.5, e.z + Math.cos(a) * e.r * 0.5, e.vx * 0.5 + Math.sin(a) * s, e.vz * 0.5 + Math.cos(a) * s);
        }
      } else this.addGem(e.x, e.z, 1);
      this.shake = Math.max(this.shake, e.r * 0.12);
      this.snd('rock');
      return;
    }
    if (e.boss) { this.killBoss(e); return; }
    this.kills++;
    V.death(this, e);
    if (e.elite) this.snd('big'); else this.snd('boom', e.kind === 'mite' ? 0.6 : 1);
    // Shard Field: Mites split in two when they die
    if (e.kind === 'mite' && this.G.twist === 'shard' && !e.child && this.rng.next() < 0.6) {
      for (let i = 0; i < 2; i++) { const a = this.rng.range(0, TAU); this.addEnemy('mite', e.x + Math.sin(a) * 0.5, e.z + Math.cos(a) * 0.5, { child: true, hp: e.maxHp * 0.4, raw: true, r: 0.42, scale: 0.72, xp: 0.5, vx: Math.sin(a) * 5, vz: Math.cos(a) * 5, force: true }); }
    }
    if (e.aff) {
      if (e.aff.includes('volatile')) this.tele.push({ kind: 'ring', x: e.x, z: e.z, r: 3, t: 0, max: 1, blast: e.dmg });
      if (e.aff.includes('splitting')) for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; this.addEnemy(e.kind, e.x + Math.sin(a) * 1.8, e.z + Math.cos(a) * 1.8, { force: true }); }
    }
    if (e.xp && (e.kind !== 'mite' || this.rng.next() < 0.8)) this.addGem(e.x, e.z, e.xp);
    // repair kits: rare from the swarm, likely from big ships, always from elites
    let hc = e.elite ? 1 : e.kind === 'hauler' || e.kind === 'nest' ? 0.25 : e.kind === 'wreck' ? 0.22 : e.kind === 'mite' ? 0.006 : 0.014;
    if (this.p.hp < this.p.maxHp * 0.4) hc *= 2;
    if (this.heals.length < 6 && this.rng.next() < hc) this.heals.push({ x: e.x + 0.5, z: e.z, t: 0, ph: this.vr.range(0, TAU) });
    if ((e.kind === 'wreck' && this.rng.next() < 0.25) || e.elite) this.magnets.push({ x: e.x + 0.6, z: e.z, t: 0 });
    if (e.kind === 'wreck') { const s = this.rng.int(1, 3); this.scrap += s; this.nums.push({ x: e.x, z: e.z, v: '+' + s, scrap: true, t: 0, dx: 0 }); this.shake = Math.max(this.shake, 0.25); }
    if (e.elite) {
      this.chests.push({ x: e.x, z: e.z, t: 0, ry: 0 });
      this.scrap += 10;
      this.hitstop = 0.09; this.shake = Math.max(this.shake, 0.7);
    }
    if (src === 'nova') {
      const R = 1.7 * this.S.area;
      V.novaPop(this, e.x, e.z, R);
      this.near(e.x, e.z, R + 1, (o) => { if (o !== e && !o.hazard && D2(o.x, o.z, e.x, e.z) < R * R) this.damage(o, 14, 'nova', o.x, o.z); });
    }
    // Aegis Bloom: kills inside the aura heal
    const halo = this.inv.core.find((c) => c.id === 'aegis');
    if (halo && D2(e.x, e.z, this.p.x, this.p.z) < this.haloR * this.haloR && this.halo.healN < 3) {
      this.halo.healN++; this.p.hp = Math.min(this.p.maxHp, this.p.hp + 1); this.p.healed += 1;
    }
  }

  killBoss(e) {
    const V = this.theme.vfx;
    this.kills++;
    V.bossDeath(this, e);
    this.slow = 1.1; this.hitstop = 0.12; this.shake = Math.max(this.shake, 1.3);
    this.chests.push({ x: e.x, z: e.z, t: 0, ry: 0, boss: true });
    this.scrap += 50; this.nums.push({ x: e.x, z: e.z, v: '+50', scrap: true, t: 0, dx: 0 });
    for (let i = 0; i < 10; i++) this.addGem(e.x + this.vr.range(-1.5, 1.5), e.z + this.vr.range(-1.5, 1.5), Math.round(8 * Math.sqrt(this.galaxy)));
    this.snd('big');
    if (e.guards) for (const w of e.guards) w.guard = null;
    this.sweeps = this.sweeps.filter((w) => w.owner !== e);
    this.tele = this.tele.filter((t) => t.owner !== e);
    if (e.boss === 'gate') {
      this.scrap += 100 * this.galaxy;
      this.nums.push({ x: e.x, z: e.z + 1, v: '+' + 100 * this.galaxy, scrap: true, t: 0, dx: 0.5 });
      this.gate = { x: e.x, z: e.z, t: 0 };
      for (const b of this.bullets) V.bulletPop(this, b.x, b.z);
      this.bullets = [];
      this.toast('Warp gate open · fly in', 'boss');
    } else this.toast(e.name + ' destroyed', 'boss');
    this.boss = this.enemies.find((o) => o.boss && o.alive && o !== e) || null;
  }

  hurtPlayer(dmg, shot = false) {
    const p = this.p;
    if (p.dead || this.god || this.warp) return;
    if (this.t < p.invT) return;
    if (shot) { if (this.t < (p.shotInv || 0)) return; p.shotInv = this.t + 0.3; }
    // Phantom: dodges one hit every 8 s
    if (this.mods.dodge && p.dodgeT <= 0) { p.dodgeT = this.mods.dodge; this.theme.vfx.dodge(this, p.x, p.z); this.snd('ui'); return; }
    const v = Math.max(1, dmg - this.S.armor);
    p.hp -= v; p.hurt = 1;
    this.shake = Math.max(this.shake, 0.35);
    this.theme.vfx.playerHit(this);
    this.snd('hurt');
    this.events.push({ type: 'hurt' });
    if (p.hp <= 0 && this.revives > 0) {
      // Revive: back once with half HP; the blast clears the space around you
      this.revives--; p.hp = p.maxHp * 0.5; p.invT = this.t + 2.2;
      this.theme.vfx.revive(this, p.x, p.z); this.snd('evolve'); this.shake = Math.max(this.shake, 0.9);
      this.bullets = []; this.mortars = [];
      this.near(p.x, p.z, 10, (o) => { if (!o.alive || o.boss) return; const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1; this.damage(o, 60, 'revive', o.x, o.z, { raw: true, kb: 14, kbx: dx / d, kbz: dz / d }); });
      this.toast('Revived', 'evo');
      return;
    }
    if (p.hp <= 0) { p.hp = 0; p.dead = true; p.deadT = 0; this.events.push({ type: 'dead' }); this.snd('big'); this.theme.vfx.death(this, { x: p.x, z: p.z, r: 1.6, kind: 'wreck', elite: true }); }
  }

  // ---------------------------------------------------------------- targeting helpers
  facing() { return [Math.sin(this.p.ang), Math.cos(this.p.ang)]; }
  randomTarget(maxD, skip) {
    const p = this.p, list = [];
    for (const e of this.enemies) if (e.alive && (!skip || !skip.has(e)) && D2(e.x, e.z, p.x, p.z) < maxD * maxD) list.push(e);
    return list.length ? list[this.rng.int(0, list.length - 1)] : null;
  }

  // ---------------------------------------------------------------- guns
  fireBolt(kind, ox, oz, dx, dz, o) {
    const S = this.S, sp = o.speed * S.pspeed;
    this.projs.push({ kind, x: ox, z: oz, vx: dx * sp, vz: dz * sp, life: o.life * S.range, dmg: o.dmg, pierce: o.pierce ?? 0, r: (o.r ?? 0.3) * S.size, size: S.size, hit: null, kb: o.kb ?? 0, rico: o.rico ?? 0, src: o.src });
  }

  gun(e, dt) {
    const S = this.S, p = this.p, L = e.lv;
    e.cd -= dt;
    // queued shots from a burst
    if (e.q && e.q.length) {
      e.qt -= dt;
      while (e.q.length && e.qt <= 0) { e.q.shift()(); e.qt += e.qi; }
    }
    if (e.cd > 0) return;
    const V = this.theme.vfx;
    switch (e.id) {
      case 'pulse': case 'nova': {
        const nova = e.id === 'nova';
        const P0 = P[e.id](L);
        e.cd = P0.cd * S.cd;
        const n = P0.n + S.amount, dmg = P0.dmg, pierce = P0.pierce;
        const used = new Set();
        e.q = []; e.qi = nova ? 0.05 : 0.07; e.qt = 0;
        for (let i = 0; i < n; i++) e.q.push(() => {
          let t = this.nearest(p.x, p.z, 22, used) || this.nearest(p.x, p.z, 22);
          let dx, dz;
          if (t) { used.add(t); dx = t.x - p.x; dz = t.z - p.z; } else [dx, dz] = this.facing();
          const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          const ox = p.x + dx * 1.1, oz = p.z + dz * 1.1;
          this.fireBolt(nova ? 'nova' : 'pulse', ox, oz, dx, dz, { speed: nova ? 34 : 26, life: 0.85, dmg, pierce, r: nova ? 0.45 : 0.3, src: e.id });
          this.snd('pulse');
          V.muzzle(this, ox, oz, dx, dz, nova ? 'nova' : 'pulse');
        });
        echoShots(this, (ex, ez, k) => { const t = this.nearest(ex, ez, 20); if (!t) return; const l = Math.hypot(t.x - ex, t.z - ez) || 1; this.fireBolt(nova ? 'nova' : 'pulse', ex, ez, (t.x - ex) / l, (t.z - ez) / l, { speed: nova ? 34 : 26, life: 0.85, dmg: dmg * k, pierce, r: nova ? 0.45 : 0.3, src: e.id }); });
        break;
      }
      case 'scatter': case 'hail': {
        const hail = e.id === 'hail';
        const P0 = P[e.id](L);
        e.cd = P0.cd * S.cd;
        const n = P0.n + S.amount, spread = P0.fan * Math.PI / 180, dmg = P0.dmg;
        const shot = () => {
          const [fx, fz] = this.facing(), base = Math.atan2(fx, fz);
          for (let i = 0; i < n; i++) {
            const a = base + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread) + this.rng.range(-0.04, 0.04);
            const dx = Math.sin(a), dz = Math.cos(a);
            this.fireBolt(hail ? 'hail' : 'pellet', p.x + dx * 1.2, p.z + dz * 1.2, dx, dz, { speed: 24 * this.rng.range(0.92, 1.08), life: hail ? 0.5 : 0.42, dmg, r: 0.3, kb: 5, rico: hail ? 1 : 0, src: e.id });
          }
          V.muzzle(this, p.x + fx * 1.2, p.z + fz * 1.2, fx, fz, hail ? 'hail' : 'pellet');
          this.snd('pellet');
          echoShots(this, (ex, ez, k) => { for (let i = 0; i < 3; i++) { const a = base + (i - 1) * spread * 0.4; this.fireBolt(hail ? 'hail' : 'pellet', ex, ez, Math.sin(a), Math.cos(a), { speed: 24, life: 0.42, dmg: dmg * k, r: 0.3, kb: 3, src: e.id }); } });
        };
        if (hail) { e.q = [shot, shot, shot]; e.qi = 0.12; e.qt = 0; } else shot();
        break;
      }
      case 'seeker': case 'hunter': {
        const hunter = e.id === 'hunter';
        const P0 = P[e.id](L);
        e.cd = P0.cd * S.cd;
        const n = P0.n + S.amount, dmg = P0.dmg, blast = P0.blast * S.area;
        const [fx, fz] = this.facing();
        for (let i = 0; i < n; i++) {
          const side = i % 2 === 0 ? 1 : -1;
          const a = Math.atan2(fx, fz) + side * (1.1 + this.rng.range(0, 0.7)) + (this.rng.next() < 0.2 ? Math.PI : 0);
          const sp = this.rng.range(7, 10);
          this.seekers.push({ x: p.x, z: p.z, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, life: 3 * S.dur, dmg, blast, target: this.randomTarget(20), age: 0, mini: false, split: hunter, src: e.id });
        }
        echoShots(this, (ex, ez, k) => { const a = this.rng.range(0, TAU); this.seekers.push({ x: ex, z: ez, vx: Math.sin(a) * 8, vz: Math.cos(a) * 8, life: 3 * S.dur, dmg: dmg * k, blast, target: this.randomTarget(20), age: 0, mini: false, split: false, src: e.id }); });
        this.snd('seeker');
        break;
      }
      case 'arc': case 'storm': {
        const storm = e.id === 'storm';
        const P0 = P[e.id](L);
        e.cd = P0.cd * S.cd;
        const chains = P0.chains, jumps = P0.jumps + S.amount, dmg = P0.dmg;
        const hit = new Set();
        let any = false;
        for (let c = 0; c < chains; c++) {
          let cur = { x: p.x, z: p.z };
          const pts = [[p.x, p.z]];
          for (let j = 0; j < jumps; j++) {
            const t = this.nearest(cur.x, cur.z, (j === 0 ? 14 : 7.5) * S.area, hit);
            if (!t) break;
            hit.add(t); pts.push([t.x, t.z]); any = true;
            this.damage(t, dmg, e.id, t.x, t.z);
            V.arcNode(this, t.x, t.z, storm);
            if (storm && this.fields.length < 40) this.fields.push({ x: t.x, z: t.z, r: 1.4 * S.area, life: 0, max: 1.5 * S.dur, tick: 0 });
            cur = t;
          }
          if (pts.length > 1) this.arcs.push({ pts, life: 0, max: storm ? 0.3 : 0.22, evo: storm, seed: this.vr.next() * 100, jit: null, jt: -1 });
        }
        if (!any) e.cd = 0.25; else this.snd('arc');
        break;
      }
      case 'rail': case 'tachyon': {
        const tach = e.id === 'tachyon';
        const P0 = P[e.id](L);
        e.cd = P0.cd * S.cd;
        const dmg = P0.dmg, w = P0.w * S.size * Math.sqrt(S.area);
        const len = 36 * S.range;
        // densest line
        let best = null, bestN = 0;
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * TAU, dx = Math.sin(a), dz = Math.cos(a);
          let n = 0;
          this.near(p.x + dx * len * 0.35, p.z + dz * len * 0.35, len * 0.45, (o) => {
            const u = (o.x - p.x) * dx + (o.z - p.z) * dz;
            if (u < 0 || u > len * 0.8) return;
            const qx = p.x + dx * u, qz = p.z + dz * u;
            if (D2(o.x, o.z, qx, qz) < (w * 0.5 + o.r) ** 2) n += o.hazard ? 0.5 : o.elite ? 4 : 1;
          });
          if (n > bestN) { bestN = n; best = [dx, dz]; }
        }
        if (!best) { const t = this.nearest(p.x, p.z, 30); if (!t) { e.cd = 0.4; break; } const l = Math.hypot(t.x - p.x, t.z - p.z) || 1; best = [(t.x - p.x) / l, (t.z - p.z) / l]; }
        const dirs = [best];
        if (P0.beams > 1) dirs.push([-best[0], -best[1]]);
        for (const [dx, dz] of dirs) {
          const ax = p.x + dx * 1.2, az = p.z + dz * 1.2, bx = ax + dx * len, bz = az + dz * len;
          this.near(ax + dx * len * 0.5, az + dz * len * 0.5, len * 0.55, (o) => {
            const u = clamp((o.x - ax) * dx + (o.z - az) * dz, 0, len);
            if (D2(o.x, o.z, ax + dx * u, az + dz * u) < (w * 0.5 + o.r) ** 2) this.damage(o, dmg, e.id, o.x, o.z);
          });
          this.beams.push({ ax, az, bx, bz, w, life: 0, max: 0.42, evo: tach });
          if (tach) this.scars.push({ ax, az, bx, bz, dx, dz, len, w: w * 0.8, life: 0, max: 2 * S.dur, tick: 0 });
          V.railFire(this, ax, az, dx, dz);
        }
        this.shake = Math.max(this.shake, 0.15);
        this.snd('rail');
        break;
      }
      default:
        if (isArsenalGun(e.id)) fireArsenal(this, e);
    }
  }

  // ---------------------------------------------------------------- cores
  cores(dt) {
    const S = this.S, p = this.p, V = this.theme.vfx;
    this.haloR = 0;
    this.halo.hit = Math.max(0, this.halo.hit - dt * 4);
    this.halo.healWin -= dt;
    if (this.halo.healWin <= 0) { this.halo.healWin = 1; this.halo.healN = 0; }
    let hasGravity = false;
    this.hz = null;
    for (const c of this.inv.core) {
      const L = c.lv;
      if (isArsenalCore(c.id)) { coreArsenal(this, c, dt); continue; }
      if (c.id === 'halo' || c.id === 'aegis') {
        const aegis = c.id === 'aegis';
        const H0 = P[c.id](L);
        const R = H0.r * S.area;
        this.haloR = R;
        this.halo.tick -= dt;
        if (this.halo.tick <= 0) {
          this.halo.tick = H0.tick;
          const dmg = H0.dmg;
          let n = 0;
          this.near(p.x, p.z, R + 2, (e) => {
            if (e.hazard && !e.kind.startsWith('rock')) return;
            const d = Math.hypot(e.x - p.x, e.z - p.z);
            if (d < R + e.r * 0.5) {
              this.damage(e, dmg, c.id, e.x, e.z, { kb: 1.6, kbx: (e.x - p.x) / (d || 1), kbz: (e.z - p.z) / (d || 1) });
              if (n++ < 6) V.haloHit(this, e.x, e.z);
            }
          });
          if (n) this.halo.hit = 1;
        }
        if (aegis) {
          this.halo.pulse -= dt;
          if (this.halo.pulse <= 0) { this.halo.pulse = 5; V.aegisPulse(this, p.x, p.z, R); const R2 = (R * 2.4) ** 2; this.bullets = this.bullets.filter((b) => { if (D2(b.x, b.z, p.x, p.z) > R2) return true; V.bulletPop(this, b.x, b.z); return false; }); }
        }
      } else if (c.id === 'gravity') {
        hasGravity = true;
        const G0 = P.gravity(L);
        const max = G0.n + S.amount, R = G0.R * S.area, w = G0.w, dmg = G0.dmg;
        const live = this.orbs.filter((o) => !o.horizon);
        this.grav.regrow -= dt;
        if (live.length < max && this.grav.regrow <= 0) {
          this.grav.regrow = 0.6 / (L >= 6 ? 1.5 : 1);
          const a = this.vr.range(0, TAU), sx = p.x + Math.sin(a) * 7, sz = p.z + Math.cos(a) * 7;
          V.pullIn(this, sx, sz, p.x, p.z);
          this.orbs.push({ a: this.vr.range(0, TAU), r: R * this.vr.range(0.88, 1.12), hits: 0, in: 0, kind: this.vr.next() < 0.5 ? 'cWreck' : 'cRock', s: this.vr.range(0.22, 0.34), rx: 0, ry: 0, rz: 0, wx: this.vr.range(-4, 4), wy: this.vr.range(-4, 4), wz: this.vr.range(-4, 4), sx, sz });
        }
        for (const o of live) {
          o.in = Math.min(1, o.in + dt * 2.5);
          o.a += w * dt; o.r += (R - o.r) * dt;
          const tx = p.x + Math.cos(o.a) * o.r, tz = p.z + Math.sin(o.a) * o.r;
          o.x = o.sx + (tx - o.sx) * o.in; o.z = o.sz + (tz - o.sz) * o.in;
          if (o.in < 1) continue;
          this.near(o.x, o.z, 2, (e) => {
            if (o.hits >= 5) return;
            if (D2(e.x, e.z, o.x, o.z) > (e.r + 0.45) ** 2) return;
            const key = e; const last = this.grav.hits.get(key) || -9;
            if (this.t - last < 0.35) return;
            this.grav.hits.set(key, this.t);
            this.damage(e, dmg, 'gravity', o.x, o.z, { kb: 2, kbx: Math.cos(o.a + 1.57), kbz: Math.sin(o.a + 1.57) });
            V.orbitHit(this, o.x, o.z); o.hits++;
          });
        }
        for (const o of live) if (o.hits >= 5) { V.orbitBreak(this, o.x, o.z); o.dead = true; }
        this.orbs = this.orbs.filter((o) => !o.dead);
      } else if (c.id === 'horizon') {
        const a = this.t * 0.85, R = 6.6 * S.area;
        const hx = p.x + Math.sin(a) * R, hz = p.z + Math.cos(a) * R;
        this.hz = { x: hx, z: hz, r: 4 * Math.sqrt(S.area) };
        const pull = 5 * S.area;
        this.near(hx, hz, pull, (e) => {
          const dx = hx - e.x, dz = hz - e.z, d = Math.hypot(dx, dz) || 1;
          if (d < pull) { const k = (1 - d / pull) * 14 * dt / Math.max(0.6, e.mass * 0.5); e.x += (dx / d) * k + (-dz / d) * k * 0.8; e.z += (dz / d) * k + (dx / d) * k * 0.8; }
        });
        this.halo.hzT = (this.halo.hzT ?? 0) - dt;
        if (this.halo.hzT <= 0) {
          this.halo.hzT = 0.22;
          const R2 = 2.4 * Math.sqrt(S.area);
          this.near(hx, hz, R2 + 1, (e) => { if (D2(e.x, e.z, hx, hz) < R2 * R2) this.damage(e, 40, 'horizon', e.x, e.z); });
        }
        // captured wrecks circle it
        let n = 0;
        for (const o of this.orbs) if (o.horizon) n++;
        for (let i = n; i < 26; i++) this.orbs.push({ horizon: true, a: this.vr.range(0, TAU), r: this.vr.range(1.6, 3.8), w: this.vr.range(1.2, 2.6), tilt: this.vr.range(-0.25, 0.25), kind: this.vr.next() < 0.6 ? 'cWreck' : 'cRock', s: this.vr.range(0.1, 0.28), rx: 0, ry: 0, rz: 0, wx: this.vr.range(-3, 3), wy: this.vr.range(-3, 3), wz: this.vr.range(-3, 3) });
        for (const o of this.orbs) if (o.horizon) {
          o.a += o.w * dt * (2.6 / (o.r + 0.6));
          o.x = hx + Math.cos(o.a) * o.r; o.z = hz + Math.sin(o.a) * o.r * 0.92; o.y = 0.25 + Math.sin(o.a) * o.tilt * o.r;
        }
      }
    }
    if (!hasGravity) this.orbs = this.orbs.filter((o) => o.horizon && this.hz);
    if (this.grav.hits.size > 600) this.grav.hits.clear();
  }

  // ---------------------------------------------------------------- step
  step(dt) {
    const p = this.p;
    if (this.hitstop > 0) { this.hitstop -= dt; return; }
    if (p.dead) { p.deadT += dt; dt *= 0.3; }
    this.t += dt;
    const gateUp = this.boss && this.boss.alive && this.boss.boss === 'gate';
    if (!this.warp && !this.gate && !gateUp) this.gt += dt;
    if (p.dodgeT > 0) p.dodgeT -= dt;
    this.time.value += dt;
    this.buildGrid();
    if (this.warp) this.updateWarp(dt);
    else if (!p.dead) this.movePlayer(dt);
    if (!p.dead && !this.warp) this.spawner(dt);
    this.updateEnemies(dt);
    if (!p.dead && !this.warp) {
      for (const g of this.inv.gun) this.gun(g, dt);
      this.cores(dt);
      updateArsenal(this, dt);
    }
    this.updatePickups(dt);
    this.updateProjectiles(dt);
    this.updateSeekers(dt);
    this.updateBullets(dt);
    this.updateTele(dt);
    this.updateHazards(dt);
    this.updateTwist(dt);
    this.updateGate(dt);
    this.updateFx(dt);
    this.updateGems(dt);
    this.updateChunks(dt);
    this.theme.vfx.ambient(this, dt, p.x, p.z);
    this.fx.update(dt);
    this.enemies = this.enemies.filter((e) => e.alive);
    for (const n of this.nums) n.t += dt;
    this.nums = this.nums.filter((n) => n.t < 0.8);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    if (!p.dead && p.hp < p.maxHp && this.S.regen > 0) p.hp = Math.min(p.maxHp, p.hp + this.S.regen * dt);
    p.hurt = Math.max(0, p.hurt - dt * 3);
  }

  movePlayer(dt) {
    const p = this.p, S = this.S;
    let ix = this.input.x, iz = this.input.z;
    const il = Math.hypot(ix, iz);
    if (il > 1) { ix /= il; iz /= il; }
    const tvx = ix * S.move, tvz = iz * S.move;
    const k = Math.min(1, dt * (il > 0.05 ? 9 : 6));
    p.vx += (tvx - p.vx) * k; p.vz += (tvz - p.vz) * k;
    p.x += p.vx * dt; p.z += p.vz * dt;
    p.thrust += ((il > 0.05 ? 1 : 0) - p.thrust) * Math.min(1, dt * 5);
    let dA = 0;
    if (il > 0.1) {
      const face = Math.atan2(ix, iz);
      dA = Math.atan2(Math.sin(face - p.ang), Math.cos(face - p.ang));
      p.ang += dA * Math.min(1, dt * 10);
    }
    p.bank += (clamp(-dA * 1.6, -0.6, 0.6) - p.bank) * Math.min(1, dt * 6);
  }

  updateEnemies(dt) {
    const p = this.p, V = this.theme.vfx;
    const R = Math.hypot(this.view.hw, Math.max(this.view.hz0, this.view.hz1));
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.flash = Math.max(0, e.flash - dt * 7);
      e.hitCd -= dt; e.shCd -= dt; e.shHit = Math.max(0, e.shHit - dt * 4); e.age = (e.age || 0) + dt;
      if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slow = 0; }
      if (e.frz > 0) {
        e.frz -= dt; e.vx *= 0.85; e.vz *= 0.85; e.x += e.kx * dt; e.z += e.kz * dt;
        const kd0 = Math.exp(-dt * 7); e.kx *= kd0; e.kz *= kd0;
        continue;
      }
      e.rx += e.wx * dt; e.ry += e.wy * dt; e.rz += e.wz * dt;
      if (e.hazard) {
        e.x += e.vx * dt + e.kx * dt; e.z += e.vz * dt + e.kz * dt;
      } else {
        let dx = p.x - e.x, dz = p.z - e.z;
        const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
        const sp = e.speed * (e.enraged ? 1.5 : 1) * (p.dead || this.warp ? -0.3 : 1) * (e.slowT > 0 ? 1 - e.slow : 1);
        e.tx = dx * sp; e.tz = dz * sp; e.hard = false;
        if (!p.dead && !this.warp) this.ai(e, d, dx, dz, sp, dt);
        if (e.alive && !e.hard) {
          let tx = e.tx, tz = e.tz;
          if (!e.boss) { tx += Math.sin(this.t * 1.7 + e.phase) * 0.5; tz += Math.cos(this.t * 1.3 + e.phase * 1.3) * 0.5; }
          let sx = 0, sz = 0;
          this.near(e.x, e.z, e.r * 2.2, (o) => {
            if (o === e || o.hazard) return;
            const ox = e.x - o.x, oz = e.z - o.z, od = Math.hypot(ox, oz), min = (e.r + o.r) * 1.05;
            if (od < min && od > 1e-4) { const k = (min - od) / min * (o.mass / (e.mass + o.mass)) * 2; sx += (ox / od) * k; sz += (oz / od) * k; }
          });
          tx += sx * 7; tz += sz * 7;
          e.vx += (tx - e.vx) * Math.min(1, dt * 3); e.vz += (tz - e.vz) * Math.min(1, dt * 3);
        }
        e.x += (e.vx + e.kx) * dt; e.z += (e.vz + e.kz) * dt;
      }
      if (!e.alive) continue;
      const kd = Math.exp(-dt * 7); e.kx *= kd; e.kz *= kd;
      // contact with the player
      const pd = Math.hypot(e.x - p.x, e.z - p.z), touch = p.r + e.r * 0.85;
      if (pd < touch && !p.dead && !this.warp) {
        if (e.hitCd <= 0) { e.hitCd = e.hazard ? 1.0 : 0.8; this.hurtPlayer(e.dmg * (e.enraged ? 1.5 : 1) * (e.ram ? 1.25 : 1)); }
        // Bulwark: ramming deals 20% of max HP, once per enemy every 0.5 s
        if (this.mods.ram && (e.ramT || 0) <= this.t) { e.ramT = this.t + 0.5; this.damage(e, p.maxHp * 0.2, 'ram', e.x, e.z, { raw: true }); this.shake = Math.max(this.shake, 0.2); }
        if (!e.alive) continue;
        const nx = (p.x - e.x) / (pd || 1), nz = (p.z - e.z) / (pd || 1);
        if (e.boss || ((e.hazard || e.mass > 50) && !this.mods.ram)) { p.x = e.x + nx * touch; p.z = e.z + nz * touch; }
        else { e.x = p.x - nx * touch; e.z = p.z - nz * touch; }
      }
      // recycle far-away enemies ahead of the player
      if (pd > R + (e.boss ? 24 : 14)) {
        if (e.hazard) { e.alive = false; continue; }
        const [x, z] = this.spawnPoint(0.8, e.boss ? 5 : 2.5);
        e.x = x; e.z = z; e.vx = 0; e.vz = 0;
        if (e.st === 1 || e.st === 2) { e.st = 0; e.ram = false; }
      }
      if (e.elite) {
        V.eliteMark(this, e);
        if (e.aff) {
          if (e.aff.includes('swift')) { e.trailT = (e.trailT || 0) - dt; if (e.trailT <= 0) { e.trailT = 0.22; this.addPuddle(e.x, e.z, 0.9, 2.4, 5 * this.M.dmg); } }
          if (e.aff.includes('summoner')) { e.sumT -= dt; if (e.sumT <= 0) { e.sumT = 5; e.kids = (e.kids || []).filter((k) => k.alive); const n = Math.min(8, 16 - e.kids.length); if (n > 0 && this.onScreen(e, 4)) { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; const k = this.addEnemy('mite', e.x + Math.sin(a) * (e.r + 0.6), e.z + Math.cos(a) * (e.r + 0.6), { vx: Math.sin(a) * 5, vz: Math.cos(a) * 5 }); if (k) e.kids.push(k); } V.summon(this, e.x, e.z, e.r); } } }
          if (e.shSrc === 'affix' && e.sh < e.shMax && this.t - e.lastHit > 4) { e.sh = e.shMax; }
        }
      }
    }
  }

  // per-type behaviour: sets e.tx/e.tz (desired velocity), or e.hard for scripted moves
  ai(e, d, dx, dz, sp, dt) {
    const p = this.p, V = this.theme.vfx, rage = e.enraged ? 1.5 : 1;
    switch (e.kind) {
      case 'raider':
        if (!e.elite && d > 4) { e.tx += -dz * sp * 0.35 * e.side; e.tz += dx * sp * 0.35 * e.side; }
        break;
      case 'darter':
        if (e.st === 0) {
          e.cd -= dt;
          if (d < 6.5 && e.cd <= 0 && this.onScreen(e, -0.5)) this.aimDash(e, dx, dz, 0.7);
        } else if (e.st === 1) {
          e.tx = 0; e.tz = 0; e.stT -= dt;
          if (e.stT <= 0) { e.st = 2; e.stT = 12 / 26; e.ram = true; }
        } else if (e.st === 2) {
          e.vx = e.dx * 26; e.vz = e.dz * 26; e.hard = true; e.stT -= dt;
          V.dashTrail(this, e);
          if (e.stT <= 0) {
            e.ram = false;
            if (this.G.twist === 'maw' && !e.twice) { e.twice = true; const l = Math.hypot(p.x - e.x, p.z - e.z) || 1; this.aimDash(e, (p.x - e.x) / l, (p.z - e.z) / l, 0.4); }
            else { e.twice = false; e.st = 3; e.stT = 0.9; e.vx *= 0.2; e.vz *= 0.2; }
          }
        } else {
          e.tx *= 0.3; e.tz *= 0.3; e.stT -= dt;
          if (e.stT <= 0) { e.st = 0; e.cd = this.rng.range(1.2, 2.6); }
        }
        break;
      case 'gunship': {
        const want = 7;
        if (d < want - 1.2) { e.tx = -dx * sp * 0.8; e.tz = -dz * sp * 0.8; }
        else if (d < want + 1) { e.tx = -dz * sp * 0.6 * e.side; e.tz = dx * sp * 0.6 * e.side; }
        e.cd -= dt * rage;
        const mx = e.x + dx * e.r * 1.1, mz = e.z + dz * e.r * 1.1;
        if (e.cd < 0.45 && e.cd > 0 && d < 16) V.charge(this, mx, mz, 1 - e.cd / 0.45);
        if (e.cd <= 0) {
          e.cd = 2.5;
          if (this.bullets.length < 60 && d < 16) { this.fireEnemy(mx, mz, dx, dz, 6.5, e.elite ? 0.6 : 0.42, e.dmg); V.enemyMuzzle(this, mx, mz, e.elite ? 1.5 : 1); }
        }
        break;
      }
      case 'sapper':
        if (e.st === 0) {
          if (d < 2.5 + p.r) { e.st = 1; e.stT = 0.8; this.tele.push({ kind: 'ring', x: e.x, z: e.z, r: 2.5, t: 0, max: 0.8, owner: e, follow: true }); }
        } else {
          e.tx = 0; e.tz = 0; e.stT -= dt;
          e.flash = Math.max(e.flash, 0.5 + 0.5 * Math.sin(this.t * 40));
          if (e.stT <= 0) this.blast(e.x, e.z, 2.5, e.dmg, e);
        }
        break;
      case 'nest': {
        const want = 10;
        if (d < want - 1) { e.tx = -dx * sp; e.tz = -dz * sp; }
        else if (d < want + 2) { e.tx = -dz * sp * 0.4 * e.side; e.tz = dx * sp * 0.4 * e.side; }
        e.cd -= dt * rage;
        if (e.cd <= 0) {
          e.cd = 3;
          if (this.onScreen(e, 3)) {
            for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + this.t; this.addEnemy('mite', e.x + Math.sin(a) * e.r, e.z + Math.cos(a) * e.r, { vx: Math.sin(a) * 6, vz: Math.cos(a) * 6 }); }
            V.enemyMuzzle(this, e.x, e.z, 1.6);
          }
        }
        break;
      }
      case 'warden': {
        if (e.guard && e.guard.alive) {
          e.ga = (e.ga || 0) + dt * 0.5;
          const gx = e.guard.x + Math.cos(e.ga) * 4.6, gz = e.guard.z + Math.sin(e.ga) * 4.6, l = Math.hypot(gx - e.x, gz - e.z) || 1;
          e.tx = (gx - e.x) / l * Math.min(sp * 1.5, l * 3); e.tz = (gz - e.z) / l * Math.min(sp * 1.5, l * 3);
        } else {
          const want = 9;
          if (d < want - 1) { e.tx = -dx * sp; e.tz = -dz * sp; }
          else if (d < want + 1.5) { e.tx = -dz * sp * 0.5 * e.side; e.tz = dx * sp * 0.5 * e.side; }
        }
        e.cd -= dt;
        if (e.cd <= 0) {
          e.cd = 0.5;
          this.near(e.x, e.z, 5, (o) => {
            if (o === e || o.hazard || o.boss || o.kind === 'warden' || !o.alive) return;
            if (D2(o.x, o.z, e.x, e.z) < 16 && o.sh <= 0 && o.shCd <= 0) { o.sh = o.shMax = 50 * this.M.hp; o.shSrc = 'warden'; }
          });
        }
        break;
      }
      case 'lancer': {
        // sniper: keeps its distance, tracks you with a laser, then locks and fires a fast needle
        const want = 14;
        if (d < want - 2) { e.tx = -dx * sp; e.tz = -dz * sp; } else if (d < want + 2) { e.tx = -dz * sp * 0.5 * e.side; e.tz = dx * sp * 0.5 * e.side; }
        if (e.st === 0) { e.cd -= dt * rage; if (e.cd <= 0 && d < 22 && this.onScreen(e, 1)) { e.st = 1; e.stT = 1.0; e.dx = dx; e.dz = dz; } }
        else {
          e.tx *= 0.15; e.tz *= 0.15;
          if (e.stT > 0.42) { e.dx = dx; e.dz = dz; }
          e.stT -= dt;
          if (e.stT <= 0) { e.st = 0; e.cd = 4.2; this.fireEnemy(e.x + e.dx * e.r, e.z + e.dz * e.r, e.dx, e.dz, 24, 0.32, e.dmg, { kind: 'needle', life: 1.4 }); V.enemyBolt(this, e.x + e.dx * e.r, e.z + e.dz * e.r); this.snd('lance'); }
        }
        break;
      }
      case 'bombard': {
        // mortar: lobs three shells at where you are going; each lands on a warning ring
        const want = 12;
        if (d < want - 1.5) { e.tx = -dx * sp; e.tz = -dz * sp; } else if (d < want + 1.5) { e.tx = -dz * sp * 0.4 * e.side; e.tz = dx * sp * 0.4 * e.side; }
        e.cd -= dt * rage;
        if (e.cd <= 0 && d < 20 && this.onScreen(e, 2)) {
          e.cd = 4.4;
          for (let i = 0; i < 3; i++) {
            const tx = p.x + p.vx * 1.1 + (i ? this.rng.range(-3, 3) : 0), tz = p.z + p.vz * 1.1 + (i ? this.rng.range(-3, 3) : 0);
            this.mortars.push({ x0: e.x, z0: e.z, x1: tx, z1: tz, t: -i * 0.18, max: 1.25, r: 1.8, dmg: e.dmg });
            this.tele.push({ kind: 'ring', x: tx, z: tz, r: 1.8, t: -i * 0.18, max: 1.25 });
          }
          V.enemyMuzzle(this, e.x, e.z, 1.6); this.snd('mortar');
        }
        break;
      }
      case 'spinner': {
        // turret pod: parks nearby and spins out a spiral of slow shots
        const want = 9;
        if (d < want - 1) { e.tx = -dx * sp; e.tz = -dz * sp; } else if (d < want + 2) { e.tx = -dz * sp * 0.3 * e.side; e.tz = dx * sp * 0.3 * e.side; }
        e.face += dt * (e.st === 1 ? 2.6 : 0.7);
        if (e.st === 0) { e.cd -= dt * rage; if (e.cd <= 0 && d < 16 && this.onScreen(e, 0)) { e.st = 1; e.stT = 2.4; e.cd2 = 0; } }
        else {
          e.tx *= 0.3; e.tz *= 0.3; e.stT -= dt; e.cd2 -= dt;
          if (e.cd2 <= 0) { e.cd2 = 0.24; for (let k = 0; k < 3; k++) { const a = e.face + (k * TAU) / 3; this.fireEnemy(e.x + Math.sin(a) * e.r, e.z + Math.cos(a) * e.r, Math.sin(a), Math.cos(a), 4.2, 0.36, 7 * this.M.dmg * rage, { life: 5 }); } }
          if (e.stT <= 0) { e.st = 0; e.cd = 3.4; }
        }
        break;
      }
      case 'breaker': this.aiBreaker(e, d, dx, dz, sp, dt, rage); break;
      case 'hive': this.aiHive(e, d, dx, dz, sp, dt, rage); break;
      case 'gate': this.aiGate(e, d, dx, dz, sp, dt, rage); break;
    }
  }

  aimDash(e, dx, dz, t) {
    e.st = 1; e.stT = t; e.dx = dx; e.dz = dz;
    this.tele.push({ kind: 'lane', x: e.x, z: e.z, dx, dz, len: 12 + e.r, w: 1.3 * (e.elite ? 2 : 1), t: 0, max: t, owner: e });
  }

  aiBreaker(e, d, dx, dz, sp, dt, rage) {
    const p = this.p, V = this.theme.vfx;
    if (e.st === 0) {
      e.face = turnTo(e.face, Math.atan2(dx, dz), dt * 2.5);
      e.cd -= dt * rage;
      if (e.cd <= 0) {
        e.atk = (e.atk + 1) % 2;
        if (e.atk === 1) this.breakerCharge(e, 0.8);
        else {
          e.cd = 3.2;
          const a0 = Math.atan2(dx, dz);
          for (let i = -1; i <= 1; i++) {
            const a = a0 + i * 0.26, ox = e.x + Math.sin(a) * (e.r + 1.3), oz = e.z + Math.cos(a) * (e.r + 1.3);
            const r = this.addEnemy('rockM', ox, oz, { vx: Math.sin(a) * 7.5, vz: Math.cos(a) * 7.5, force: true });
            if (r) r.dmg *= 1.0;
          }
          V.enemyMuzzle(this, e.x + Math.sin(a0) * e.r, e.z + Math.cos(a0) * e.r, 2.2);
          this.snd('boom', 0.7);
        }
      }
    } else if (e.st === 1) {
      e.tx = 0; e.tz = 0; e.stT -= dt;
      if (e.stT <= 0) { e.st = 2; e.stT = 22 / 24; e.ram = true; this.snd('rail'); }
    } else if (e.st === 2) {
      const v = 24 * (e.enraged ? 1.2 : 1);
      e.vx = e.dx * v; e.vz = e.dz * v; e.hard = true; e.stT -= dt;
      V.dashTrail(this, e); V.dashTrail(this, e);
      if (this.galaxy > 1) { e.trailT = (e.trailT || 0) - dt; if (e.trailT <= 0) { e.trailT = 0.1; this.addPuddle(e.x, e.z, 1.3, 3, 6 * this.M.dmg); } }
      if (e.stT <= 0) {
        e.ram = false;
        if (e.hp < e.maxHp * 0.5 && !e.twice) { e.twice = true; this.breakerCharge(e, 0.55); }
        else { e.twice = false; e.st = 3; e.stT = 1.1; e.vx *= 0.15; e.vz *= 0.15; }
      }
    } else {
      e.tx *= 0.2; e.tz *= 0.2; e.stT -= dt;
      if (e.stT <= 0) { e.st = 0; e.cd = 2.6; }
    }
  }

  breakerCharge(e, t) {
    const p = this.p;
    let dx = p.x - e.x, dz = p.z - e.z;
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    e.st = 1; e.stT = t; e.dx = dx; e.dz = dz; e.face = Math.atan2(dx, dz);
    this.tele.push({ kind: 'lane', x: e.x, z: e.z, dx, dz, len: 22 + e.r, w: e.r * 1.8, t: 0, max: t, owner: e });
    this.snd('alarm');
  }

  aiHive(e, d, dx, dz, sp, dt, rage) {
    const V = this.theme.vfx, r = this.rng;
    const want = 9;
    if (d < want - 1) { e.tx = -dx * sp; e.tz = -dz * sp; }
    else if (d < want + 2) { e.tx = -dz * sp * 0.5 * e.side; e.tz = dx * sp * 0.5 * e.side; }
    if (e.st === 1) { e.tx *= 0.15; e.tz *= 0.15; }
    e.face += dt * 0.22;
    // launches: two packs from the side bays
    e.cd -= dt * rage;
    if (e.cd <= 0) {
      e.cd = 6;
      for (const sd of [-1, 1]) {
        const a = Math.atan2(dx, dz) + sd * 1.25, bx = e.x + Math.sin(a) * e.r, bz = e.z + Math.cos(a) * e.r;
        if (this.galaxy > 1) for (let i = 0; i < 4; i++) { const m = this.addEnemy('darter', bx + r.range(-1, 1), bz + r.range(-1, 1), { vx: Math.sin(a) * 6, vz: Math.cos(a) * 6, force: i < 2 }); if (m) m.cd = r.range(0.4, 1.5); }
        else for (let i = 0; i < 12; i++) this.addEnemy('mite', bx + r.range(-1.2, 1.2), bz + r.range(-1.2, 1.2), { vx: Math.sin(a) * 5, vz: Math.cos(a) * 5, force: i < 6 });
        V.enemyMuzzle(this, bx, bz, 2.2);
      }
    }
    // sweep: a warning arc, then a beam turns 180 degrees
    e.cd2 -= dt * rage;
    if (e.cd2 <= 0 && e.st === 0) {
      e.cd2 = 10; e.st = 1;
      const ac = Math.atan2(-dz, -dx) + Math.PI, dir = r.sign();
      const a0 = ac - dir * Math.PI / 2, a1 = ac + dir * Math.PI / 2;
      this.tele.push({ kind: 'arc', x: e.x, z: e.z, a0, a1, r: 16, t: 0, max: 1, owner: e, follow: true, sweep: { a0, a1 } });
      this.snd('alarm');
    }
    // below half HP, four Wardens shield it until they die
    if (!e.guards && e.hp < e.maxHp * 0.5) {
      e.guards = [];
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; const w = this.addEnemy('warden', e.x + Math.cos(a) * 4.6, e.z + Math.sin(a) * 4.6, { force: true }); if (w) { w.guard = e; w.ga = a; e.guards.push(w); } }
      this.toast('Wardens shield the Hive', 'boss');
    }
  }

  aiGate(e, d, dx, dz, sp, dt, rage) {
    const p = this.p, V = this.theme.vfx, M = this.M;
    if (!e.enraged && e.age > 180) { e.enraged = true; this.toast('Gatekeeper enrages', 'boss'); }
    const want = 8;
    if (d < want - 1.5) { e.tx = -dx * sp; e.tz = -dz * sp; }
    else if (d < want + 1) { e.tx = -dz * sp * 0.4 * e.side; e.tz = dx * sp * 0.4 * e.side; }
    e.face += dt * 0.3;
    const f = e.hp / e.maxHp, ph = f > 2 / 3 ? 1 : f > 1 / 3 ? 2 : 3;
    if (ph !== e.ph) {
      e.ph = ph; V.phase(this, e); this.hitstop = 0.08; this.shake = Math.max(this.shake, 0.7); this.snd('big');
      this.toast(ph === 2 ? 'Gravity well online' : 'The Gatekeeper overloads', 'boss');
    }
    // rings of 12 slow shots with gaps; from galaxy 2 they spin and change direction
    e.cd -= dt * rage;
    if (e.cd <= 0) {
      e.cd = ph === 1 ? 2 : 2.6;
      const off = e.ringN * 0.2618; e.ringN++;
      const spin = this.galaxy > 1 ? (e.ringN % 2 ? 0.38 : -0.38) : 0;
      for (let i = 0; i < 12; i++) { const a = off + (i / 12) * TAU; this.fireEnemy(e.x + Math.sin(a) * e.r, e.z + Math.cos(a) * e.r, Math.sin(a), Math.cos(a), 4.6, 0.5, 7 * M.dmg * rage, { boss: true, spin, life: 7 }); }
      V.enemyMuzzle(this, e.x, e.z, 3);
      this.snd('boom', 0.5);
    }
    if (ph >= 3) {
      // overload: two spiral streams on top of everything else
      e.cd3 = (e.cd3 || 0) - dt * rage;
      if (e.cd3 <= 0) { e.cd3 = 0.2; for (let k = 0; k < 2; k++) { const a = e.age * 1.7 + k * Math.PI; this.fireEnemy(e.x + Math.sin(a) * e.r, e.z + Math.cos(a) * e.r, Math.sin(a), Math.cos(a), 4.0, 0.42, 6 * M.dmg * rage, { boss: true, life: 6 }); } }
    }
    if (ph >= 2) {
      // gravity well pulls you in while it fires aimed bursts
      if (d < 22 && !p.dead) { const k = 1.7 * rage * (1 - d / 22) + 0.35; p.x -= dx * k * dt; p.z -= dz * k * dt; }
      V.vortex(this, e.x, e.z, 14);
      e.cd2 -= dt * rage;
      if (e.cd2 <= 0) {
        e.cd2 = 1.8;
        const a0 = Math.atan2(dx, dz);
        for (let i = -1; i <= 1; i++) { const a = a0 + i * 0.16; this.fireEnemy(e.x + Math.sin(a) * e.r, e.z + Math.cos(a) * e.r, Math.sin(a), Math.cos(a), 7.5, 0.38, 7 * M.dmg * rage, { boss: true }); }
        V.enemyMuzzle(this, e.x + Math.sin(a0) * e.r, e.z + Math.cos(a0) * e.r, 1.6);
      }
    }
  }

  // ---------------------------------------------------------------- enemy shots, telegraphs, ground hazards
  fireEnemy(x, z, dx, dz, sp, r, dmg, o = {}) {
    if (this.bullets.length >= (o.boss ? 160 : 60)) return;
    this.bullets.push({ x, z, vx: dx * sp, vz: dz * sp, r, dmg, life: o.life ?? 6, spin: o.spin ?? 0, ph: this.vr.range(0, TAU), kind: o.kind || 'slug' });
  }

  updateBullets(dt) {
    if (!this.bullets.length) return;
    const p = this.p, V = this.theme.vfx, out = [];
    for (const b of this.bullets) {
      if (b.spin) { const c = Math.cos(b.spin * dt), sn = Math.sin(b.spin * dt), vx = b.vx * c - b.vz * sn; b.vz = b.vx * sn + b.vz * c; b.vx = vx; }
      b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt;
      if (b.life <= 0) continue;
      if (!p.dead && !this.warp && D2(b.x, b.z, p.x, p.z) < (b.r + p.r * 0.65) ** 2) { this.hurtPlayer(b.dmg, true); V.bulletPop(this, b.x, b.z); continue; }
      out.push(b);
    }
    this.bullets = out;
  }

  updateTele(dt) {
    if (!this.tele.length) return;
    const out = [];
    for (const t of this.tele) {
      t.t += dt;
      if (t.owner && !t.owner.alive) continue;
      if (t.follow && t.owner) { t.x = t.owner.x; t.z = t.owner.z; }
      if (t.t >= t.max) {
        if (t.strike) this.strike(t.x, t.z, t.r);
        else if (t.blast) this.blast(t.x, t.z, t.r, t.blast, null);
        else if (t.sweep) this.sweeps.push({ owner: t.owner, x: t.x, z: t.z, a0: t.sweep.a0, a1: t.sweep.a1, a: t.sweep.a0, t: 0, max: 3, R: t.r, w: 1.4, tick: 0 });
        continue;
      }
      out.push(t);
    }
    this.tele = out;
  }

  // an enemy explosion: hurts the player and other enemies around it
  blast(x, z, R, dmg, src) {
    const p = this.p;
    if (src) { src.alive = false; }
    if (!p.dead && !this.warp && D2(x, z, p.x, p.z) < (R + p.r * 0.6) ** 2) this.hurtPlayer(dmg);
    this.near(x, z, R + 2, (o) => { if (o === src || o.boss || !o.alive) return; if (D2(o.x, o.z, x, z) < (R + o.r * 0.5) ** 2) this.damage(o, 40 * this.M.hp, 'blast', o.x, o.z, { raw: true }); });
    this.theme.vfx.explode(this, x, z, R * 0.6);
    this.snd('boom'); this.shake = Math.max(this.shake, 0.45);
  }

  strike(x, z, r) {
    const p = this.p;
    if (!p.dead && !this.warp && D2(x, z, p.x, p.z) < (r + p.r * 0.5) ** 2) this.hurtPlayer(14 * this.M.dmg, true);
    this.near(x, z, r + 2, (o) => { if (!o.alive || o.boss) return; if (D2(o.x, o.z, x, z) < (r + o.r * 0.5) ** 2) this.damage(o, 25 * this.M.hp, 'strike', o.x, o.z, { raw: true }); });
    this.theme.vfx.strike(this, x, z, r);
    this.bolts.push({ x, z, t: 0, max: 0.22, seed: this.vr.next() });
    this.snd('arc'); this.shake = Math.max(this.shake, 0.3);
  }

  addPuddle(x, z, r, life, dmg) {
    this.puddles.push({ x, z, r, t: 0, max: life, dmg, tick: 0 });
    if (this.puddles.length > 140) this.puddles.shift();
  }

  updateHazards(dt) {
    const p = this.p, ok = !p.dead && !this.warp;
    if (this.puddles.length) {
      for (const h of this.puddles) {
        h.t += dt; h.tick -= dt;
        if (ok && h.tick <= 0 && D2(h.x, h.z, p.x, p.z) < (h.r + p.r * 0.4) ** 2) { h.tick = 0.5; this.hurtPlayer(h.dmg, true); }
      }
      this.puddles = this.puddles.filter((h) => h.t < h.max);
    }
    if (this.sweeps.length) {
      for (const w of this.sweeps) {
        w.t += dt;
        const f = Math.min(1, w.t / w.max);
        w.a = w.a0 + (w.a1 - w.a0) * f;
        if (w.owner && w.owner.alive) { w.x = w.owner.x; w.z = w.owner.z; }
        w.tick -= dt;
        const ca = Math.cos(w.a), sa = Math.sin(w.a), px = p.x - w.x, pz = p.z - w.z, u = clamp(px * ca + pz * sa, 2.2, w.R), qx = px - ca * u, qz = pz - sa * u;
        if (ok && w.tick <= 0 && qx * qx + qz * qz < (w.w * 0.5 + p.r * 0.6) ** 2) { w.tick = 0.4; this.hurtPlayer(10 * this.M.dmg * (w.owner && w.owner.enraged ? 1.5 : 1), true); }
      }
      this.sweeps = this.sweeps.filter((w) => { const done = w.t >= w.max || (w.owner && !w.owner.alive); if (done && w.owner) w.owner.st = 0; return !done; });
    }
    if (this.bolts.length) { for (const b of this.bolts) b.t += dt; this.bolts = this.bolts.filter((b) => b.t < b.max); }
  }

  // ---------------------------------------------------------------- galaxy twists
  spawnMaw() {
    const p = this.p;
    this.twist.maw = { x: p.x + 15, z: p.z - 12, vx: 0, vz: 0, tx: p.x, tz: p.z, wt: 3, r: 1.9, R: 13, tick: 0 };
  }

  updateTwist(dt) {
    const tw = this.G.twist, p = this.p, r = this.rng;
    if (tw === 'storm' && !this.gate && !this.warp && !p.dead) {
      this.twist.t -= dt;
      if (this.twist.t <= 0) {
        const m = this.gt / 60;
        this.twist.t = r.range(3.4, 5.4) * Math.max(0.55, 1 - 0.03 * m);
        const n = 1 + Math.floor(m / 5);
        for (let i = 0; i < n; i++) {
          let x, z;
          if (i === 0) { x = p.x + p.vx * 0.8 + r.range(-1.5, 1.5); z = p.z + p.vz * 0.8 + r.range(-1.5, 1.5); }
          else { x = p.x + r.range(-this.view.hw, this.view.hw) * 0.9; z = p.z + r.range(-this.view.hz0, this.view.hz1) * 0.8; }
          this.tele.push({ kind: 'ring', col: 'storm', x, z, r: 2.2, t: -i * 0.18, max: 1.1, strike: true });
        }
      }
    } else if (tw === 'maw' && this.twist.maw) {
      const M0 = this.twist.maw;
      M0.wt -= dt;
      if (M0.wt <= 0) { M0.wt = r.range(6, 10); const a = r.range(0, TAU), d = r.range(4, 12); M0.tx = p.x + Math.sin(a) * d; M0.tz = p.z + Math.cos(a) * d; }
      const dx = M0.tx - M0.x, dz = M0.tz - M0.z, dl = Math.hypot(dx, dz) || 1, k = Math.min(1, dt * 0.5);
      M0.vx += (dx / dl * 1.7 - M0.vx) * k; M0.vz += (dz / dl * 1.7 - M0.vz) * k;
      M0.x += M0.vx * dt; M0.z += M0.vz * dt;
      if (Math.hypot(M0.x - p.x, M0.z - p.z) > 42) { const [x, z] = this.spawnPoint(0.9, 8); M0.x = x; M0.z = z; }
      if (this.warp) return;
      const R = M0.R, pd = Math.hypot(p.x - M0.x, p.z - M0.z) || 1;
      if (pd < R && !p.dead) { const k2 = 3.2 * (1 - pd / R) + 0.4; p.x -= (p.x - M0.x) / pd * k2 * dt; p.z -= (p.z - M0.z) / pd * k2 * dt; }
      M0.tick -= dt;
      if (pd < M0.r + 0.3 && M0.tick <= 0 && !p.dead) { M0.tick = 0.5; this.hurtPlayer(10 * this.M.dmg); }
      this.near(M0.x, M0.z, R, (e) => {
        if (!e.alive || e.boss) return;
        const ex = M0.x - e.x, ez = M0.z - e.z, d = Math.hypot(ex, ez) || 1;
        if (d < M0.r * 0.8) { e.alive = false; this.theme.vfx.consume(this, e.x, e.z); return; }
        if (d < R) { const k3 = (1 - d / R) * 6 * dt / Math.max(0.6, Math.min(e.mass, 6) * 0.5); e.x += ex / d * k3; e.z += ez / d * k3; }
      });
    }
  }

  // ---------------------------------------------------------------- warp gate
  updateGate(dt) {
    const g = this.gate, p = this.p;
    if (!g || this.warp) return;
    g.t += dt;
    if (!p.dead && g.t > 0.8 && D2(g.x, g.z, p.x, p.z) < 2.5 * 2.5) this.startWarp();
  }

  startWarp() {
    this.warp = { t: 0, swapped: false };
    for (const gm of this.gems) gm.vac = true;
    for (const c of this.chests) this.events.push({ type: 'chest', n: c.boss ? 3 : 1 });
    this.chests = [];
    this.events.push({ type: 'warp' });
    this.snd('evolve');
  }

  updateWarp(dt) {
    const w = this.warp, p = this.p, g = this.gate;
    w.t += dt;
    if (g && !w.swapped) { const k = Math.min(1, dt * 4); p.x += (g.x - p.x) * k; p.z += (g.z - p.z) * k; p.ang += dt * 6 * Math.min(1, w.t); }
    p.vx *= 0.9; p.vz *= 0.9;
    const k = w.t < 1.25 ? w.t / 1.25 : Math.max(0, 1 - (w.t - 1.25) / 1.4);
    this.theme.vfx.warpStreaks(this, k, p.x, p.z);
    if (!w.swapped && w.t >= 1.25) {
      w.swapped = true; this.cleared = true;
      let xp = 0; for (const gm of this.gems) xp += gm.v; this.gems = [];
      if (xp) this.gainXp(xp);
      this.events.push({ type: 'cleared', g: this.galaxy });
    }
    if (w.t >= 2.7) this.warp = null;
  }

  updateProjectiles(dt) {
    const out = [], V = this.theme.vfx;
    for (const pr of this.projs) {
      pr.x += pr.vx * dt; pr.z += pr.vz * dt; pr.life -= dt;
      let dead = pr.life <= 0;
      if (!dead) {
        let hitE = null;
        this.near(pr.x, pr.z, pr.r + 2, (e) => {
          if (hitE || (pr.hit && pr.hit.has(e))) return;
          if (D2(e.x, e.z, pr.x, pr.z) < (e.r + pr.r) ** 2) hitE = e;
        });
        if (hitE) {
          const l = Math.hypot(pr.vx, pr.vz) || 1;
          if (hitE.kind.startsWith('rock') || hitE.kind === 'wreck') V.rockHit(this, pr.x, pr.z);
          else V.hit(this, pr.x, pr.z, pr.kind, pr.vx, pr.vz);
          this.damage(hitE, pr.dmg, pr.src, pr.x, pr.z, pr.kb ? { kb: pr.kb, kbx: pr.vx / l, kbz: pr.vz / l } : undefined);
          (pr.hit ||= new Set()).add(hitE);
          if (pr.rico > 0) {
            pr.rico--;
            const t = this.nearest(pr.x, pr.z, 7, pr.hit);
            if (t) { const dx = t.x - pr.x, dz = t.z - pr.z, d = Math.hypot(dx, dz) || 1; pr.vx = dx / d * l; pr.vz = dz / d * l; pr.life = Math.max(pr.life, 0.3); }
            else dead = true;
          } else if (pr.pierce > 0) pr.pierce--;
          else dead = true;
        }
      }
      if (!dead) out.push(pr);
    }
    this.projs = out.length > this.caps.shots ? out.slice(out.length - this.caps.shots) : out;
  }

  updateSeekers(dt) {
    const out = [], V = this.theme.vfx;
    for (const s of this.seekers) {
      s.age += dt; s.life -= dt;
      if (!s.target || !s.target.alive) s.target = s.age > 0.15 ? this.nearest(s.x, s.z, 22) : s.target;
      let tx = s.vx, tz = s.vz;
      if (s.target && s.age > 0.18) {
        const dx = s.target.x - s.x, dz = s.target.z - s.z, d = Math.hypot(dx, dz) || 1;
        const sp = (s.mini ? 19 : 17) * this.S.pspeed;
        tx = (dx / d) * sp; tz = (dz / d) * sp;
        if (d < s.target.r + 0.35) {
          const t = s.target;
          this.damage(t, s.dmg, s.src, s.x, s.z, { critElite: s.split || s.mini });
          this.near(s.x, s.z, s.blast + 1, (e) => { if (e !== t && D2(e.x, e.z, s.x, s.z) < s.blast * s.blast) this.damage(e, s.dmg * 0.5, s.src, e.x, e.z); });
          V.seekerHit(this, s.x, s.z, s.blast);
          if (s.split) for (let i = 0; i < 3; i++) {
            const a = this.vr.range(0, TAU);
            this.seekers.push({ x: s.x, z: s.z, vx: Math.sin(a) * 9, vz: Math.cos(a) * 9, life: 1.6, dmg: 8, blast: 1.1 * this.S.area, target: null, age: 0, mini: true, split: false, src: s.src });
          }
          continue;
        }
      }
      const k = Math.min(1, dt * (s.age > 0.18 ? 5 : 1));
      s.vx += (tx - s.vx) * k; s.vz += (tz - s.vz) * k;
      s.x += s.vx * dt; s.z += s.vz * dt;
      V.seekerTick(this, s);
      if (s.life > 0) out.push(s);
    }
    this.seekers = out.length > this.caps.shots ? out.slice(out.length - this.caps.shots) : out;
  }

  updateFx(dt) {
    for (const a of this.arcs) a.life += dt;
    this.arcs = this.arcs.filter((a) => a.life < a.max);
    for (const b of this.beams) b.life += dt;
    this.beams = this.beams.filter((b) => b.life < b.max);
    for (const f of this.fields) {
      f.life += dt; f.tick -= dt;
      if (f.tick <= 0) { f.tick = 0.3; this.near(f.x, f.z, f.r + 1, (e) => { if (!e.hazard && D2(e.x, e.z, f.x, f.z) < f.r * f.r) this.damage(e, 6, 'storm', e.x, e.z); }); }
    }
    this.fields = this.fields.filter((f) => f.life < f.max);
    for (const c of this.scars) {
      c.life += dt; c.tick -= dt;
      if (c.tick <= 0) {
        c.tick = 0.25;
        this.near(c.ax + c.dx * c.len * 0.5, c.az + c.dz * c.len * 0.5, c.len * 0.55, (e) => {
          const u = clamp((e.x - c.ax) * c.dx + (e.z - c.az) * c.dz, 0, c.len);
          if (D2(e.x, e.z, c.ax + c.dx * u, c.az + c.dz * u) < (c.w * 0.5 + e.r) ** 2) this.damage(e, 12, 'tachyon', e.x, e.z);
        });
      }
    }
    this.scars = this.scars.filter((c) => c.life < c.max);
  }

  updateGems(dt) {
    const p = this.p, R = this.S.pickup, out = [];
    for (const g of this.gems) {
      g.t += dt;
      const dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz) || 1;
      if ((d < R || g.vac) && g.t > 0.3 && !p.dead) {
        const s = 14 + (R - Math.min(d, R)) * 6;
        g.vx += (dx / d) * s * dt * 5; g.vz += (dz / d) * s * dt * 5;
        const sp = Math.hypot(g.vx, g.vz), mx = 22;
        if (sp > mx) { g.vx *= mx / sp; g.vz *= mx / sp; }
      } else { g.vx *= Math.exp(-dt * 3); g.vz *= Math.exp(-dt * 3); }
      g.x += g.vx * dt; g.z += g.vz * dt;
      if (d < 0.9 && g.t > 0.3 && !p.dead) { this.gainXp(g.v); this.theme.vfx.collect(this, g.x, g.z); this.snd('gem'); continue; }
      out.push(g);
    }
    this.gems = out;
    for (const c of this.chests) {
      c.t += dt;
      if (!p.dead && D2(c.x, c.z, p.x, p.z) < 1.6 * 1.6) { c.taken = true; this.theme.vfx.chestOpen(this, c.x, c.z); this.snd('chest'); this.events.push({ type: 'chest', n: c.boss ? 3 : 1 }); }
    }
    this.chests = this.chests.filter((c) => !c.taken);
    for (const m of this.magnets) {
      m.t += dt;
      if (!p.dead && D2(m.x, m.z, p.x, p.z) < 1.5 * 1.5) { m.taken = true; for (const g of this.gems) g.vac = true; this.theme.vfx.magnet(this, m.x, m.z); this.snd('chest'); this.toast('Tractor surge', 'info'); }
    }
    this.magnets = this.magnets.filter((m) => !m.taken && m.t < 40);
  }

  updatePickups(dt) {
    const p = this.p, V = this.theme.vfx;
    if (this.heals.length) {
      for (const h of this.heals) {
        h.t += dt;
        if (!p.dead && D2(h.x, h.z, p.x, p.z) < 1.7 * 1.7) {
          h.taken = true;
          const v = Math.round(p.maxHp * 0.25);
          p.hp = Math.min(p.maxHp, p.hp + v); p.healed += v;
          V.healPick(this, h.x, h.z); this.snd('heal');
          this.nums.push({ x: p.x, z: p.z - 1, v: '+' + v + ' HP', heal: true, t: 0, dx: 0 });
        }
        if (h.t > 40) h.taken = true;
      }
      this.heals = this.heals.filter((h) => !h.taken);
    }
    if (this.mortars.length) {
      const out = [];
      for (const m of this.mortars) { m.t += dt; if (m.t < m.max) { out.push(m); continue; } this.blast(m.x1, m.z1, m.r, m.dmg, null); }
      this.mortars = out;
    }
  }

  gainXp(v) {
    this.xp += v * (this.S.xpMul || 1);
    while (this.xp >= xpNeed(this.level)) {
      this.xp -= xpNeed(this.level);
      this.level++; this.pending++;
      this.theme.vfx.levelUp(this);
      this.snd('level');
    }
  }

  updateChunks(dt) {
    const out = [];
    for (const c of this.chunks) {
      c.life += dt;
      c.rx += c.wx * dt; c.ry += c.wy * dt; c.rz += c.wz * dt;
      const k = Math.exp(-dt * 1.6);
      c.vx *= k; c.vz *= k; c.vy *= k;
      c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
      c.hot = Math.max(0, c.hot - dt * 0.6);
      if (c.life < c.max) out.push(c);
    }
    this.chunks = out;
    for (const o of this.orbs) { o.rx += o.wx * dt; o.ry += o.wy * dt; o.rz += o.wz * dt; }
  }

  // ---------------------------------------------------------------- level-up offers
  slotsFull(kind) { return this.inv[kind].length >= this.slots[kind]; }
  readyEvolutions() {
    const out = [];
    for (const g of this.inv.gun) {
      const it = ITEMS[g.id];
      if (g.evo || g.lv < it.max || !ITEMS[it.evo] || !this.inv.base.some((b) => b.id === it.base)) continue;
      out.push({ type: 'evolve', id: it.evo, from: g.id });
    }
    for (const c of this.inv.core) {
      const it = ITEMS[c.id];
      if (c.evo || c.lv < it.max || !ITEMS[it.evo] || !it.bases.every((b) => this.inv.base.some((x) => x.id === b))) continue;
      out.push({ type: 'evolve', id: it.evo, from: c.id });
    }
    return out;
  }
  offers(n = 3) {
    const r = this.rng, cards = [];
    const evo = this.readyEvolutions();
    if (evo.length) cards.push(evo[r.int(0, evo.length - 1)]);
    const pool = [];
    for (const kind of ['gun', 'base', 'core']) for (const e of this.inv[kind]) {
      if (e.evo || e.lv >= ITEMS[e.id].max) continue;
      pool.push({ c: { type: 'up', id: e.id, lv: e.lv + 1 }, w: 3 });
    }
    for (const [id, it] of Object.entries(ITEMS)) {
      if (!it.ready || it.evolved || this.banished.has(id) || this.owns(id) || this.slotsFull(it.kind)) continue;
      if (it.kind === 'gun' && this.inv.gun.some((g) => ITEMS[g.id].from === id)) continue;
      if (it.kind === 'core' && this.inv.core.some((g) => ITEMS[g.id].from === id)) continue;
      pool.push({ c: { type: 'new', id, lv: 1 }, w: it.kind === 'gun' ? 2.2 : it.kind === 'core' ? 1.6 : 0.55 });
    }
    while (cards.length < n && pool.length) {
      let sum = 0; for (const x of pool) sum += x.w;
      let k = r.next() * sum, i = 0;
      for (; i < pool.length - 1; i++) { k -= pool[i].w; if (k <= 0) break; }
      cards.push(pool.splice(i, 1)[0].c);
    }
    // early runs: make sure a new gun is on the table while the ship has fewer than 3
    if (n > 1 && this.inv.gun.length < 3 && !cards.some((c) => c.type === 'new' && ITEMS[c.id].kind === 'gun')) {
      const guns = pool.filter((x) => x.c.type === 'new' && ITEMS[x.c.id].kind === 'gun');
      if (guns.length) cards[Math.min(cards.length, n) - 1 + (cards.length < n ? 1 : 0)] = guns[r.int(0, guns.length - 1)].c;
    }
    if (!cards.length) { cards.push({ type: 'repair' }, { type: 'scrap' }); }
    return cards;
  }
  apply(card) {
    const V = this.theme.vfx;
    if (card.type === 'repair') { this.p.hp = Math.min(this.p.maxHp, this.p.hp + this.p.maxHp * 0.3); return; }
    if (card.type === 'scrap') { this.scrap += 20; return; }
    const it = ITEMS[card.id];
    if (card.type === 'evolve') {
      const list = this.inv[it.kind], e = list.find((x) => x.id === card.from);
      if (!e) return;
      this.dmgBy[card.id] = (this.dmgBy[card.id] || 0) + (this.dmgBy[card.from] || 0);
      delete this.dmgBy[card.from];
      e.id = card.id; e.evo = true; e.cd = 0.2;
      if (card.from === 'gravity') this.orbs = [];
      V.evolve(this);
      this.snd('evolve');
      this.slow = 0.5;
      this.shake = Math.max(this.shake, 0.5);
    } else if (card.type === 'new') {
      this.inv[it.kind].push({ id: card.id, lv: 1, cd: 0.3 });
    } else {
      const e = this.inv[it.kind].find((x) => x.id === card.id);
      if (e) e.lv = Math.min(it.max, e.lv + 1);
    }
    this.recalc();
    // a finished formula: say so once; the ultimate comes from the next elite crate or level-up
    for (const r of this.readyEvolutions()) if (!this.readySeen.has(r.id)) { this.readySeen.add(r.id); this.toast('Formula ready: ' + ITEMS[r.id].name, 'evo'); this.snd('chest'); }
  }
  chestReward() {
    const evo = this.readyEvolutions();
    if (evo.length) { const c = evo[0]; this.apply(c); return c; }
    const c = this.offers(1)[0];
    this.apply(c);
    return c;
  }

  // ---------------------------------------------------------------- render
  render() {
    const fx = this.fx, rb = this.rb, A = this.A, p = this.p, V = this.theme.vfx;
    fx.begin(); rb.begin();
    fx.writePersistent();
    // ship
    A.ship.visible = !p.dead;
    A.ship.position.set(p.x, 0.25 + 0.06 * Math.sin(this.time.value * 2.3), p.z);
    A.ship.rotation.set(0, p.ang, p.bank, 'YXZ');
    A.ship.scale.setScalar(this.mods.size);
    if (this.mods.dodge && p.dodgeT <= 0 && !p.dead) V.dodgeReady(this, p.x, p.z);
    A.ship.visible = !p.dead && !(this.t < p.invT && Math.sin(this.t * 30) > 0.3);
    A.shipMat.uniforms.uFlash.value.setRGB(p.hurt * 1.6, p.hurt * 0.25, p.hurt * 0.15);
    if (!p.dead) V.engine(this);
    for (const k in this.pools) this.pools[k].begin();
    const m = this._m, q = this._q, e3 = this._e, v = this._v, s = this._s, fl = this.theme.flash, et = this.theme.eliteTint;
    for (const e of this.enemies) {
      if (!e.alive || !this.onScreen(e, 4)) continue;
      const born = clamp((this.t - e.born) / 0.35, 0, 1);
      let pool, sc = e.scale, y = 0;
      if (e.kind.startsWith('rock')) { pool = this.pools['rock' + e.g]; e3.set(e.rx, e.ry, e.rz, 'XYZ'); y = -0.4 * sc; }
      else if (e.kind === 'wreck') { pool = this.pools.wreck; e3.set(Math.sin(e.rx) * 0.25, e.ry * 0.3, Math.sin(e.rz) * 0.2, 'YXZ'); sc *= pool.def.scale; }
      else if (e.kind === 'mite') { pool = this.pools.mite; e3.set(0, this.t * 2 + e.phase, 0.15 * Math.sin(this.t * 4 + e.phase), 'YXZ'); sc *= pool.def.scale * (0.25 + 0.75 * born); }
      else {
        pool = this.pools[e.kind] || this.pools.raider;
        let yaw, bank = -clamp(e.vx * 0.05, -0.4, 0.4);
        switch (e.kind) {
          case 'darter': yaw = e.st === 1 || e.st === 2 ? Math.atan2(e.dx, e.dz) : Math.atan2(e.vx, e.vz); break;
          case 'gunship': case 'bombard': yaw = Math.atan2(p.x - e.x, p.z - e.z); break;
          case 'lancer': yaw = e.st === 1 ? Math.atan2(e.dx, e.dz) : Math.atan2(p.x - e.x, p.z - e.z); break;
          case 'spinner': yaw = e.face; bank = 0; break;
          case 'sapper': yaw = this.t * 0.9 + e.phase; bank = 0; break;
          case 'nest': yaw = this.t * 0.25 + e.phase; bank = 0; break;
          case 'warden': yaw = -this.t * 0.7 + e.phase; bank = 0; break;
          case 'breaker': case 'hive': case 'gate': yaw = e.face; bank = 0; break;
          default: yaw = Math.atan2(e.vx, e.vz);
        }
        e3.set(0, yaw, bank, 'YXZ');
        sc *= pool.def.scale * (e.boss ? 0.4 + 0.6 * born : 0.25 + 0.75 * born);
        if (e.kind === 'breaker') {
          // the drill spins at the nose
          q.setFromEuler(e3); this._q2.setFromAxisAngle(this._z, this.t * 9); const qd = this._q3.copy(q).multiply(this._q2);
          m.compose(v.set(e.x + Math.sin(yaw) * 2.55 * sc, 0.22, e.z + Math.cos(yaw) * 2.55 * sc), qd, s.set(sc, sc, sc));
          this.pools.drill.put(m, fl[0] * e.flash * 0.2, fl[1] * e.flash * 0.2, fl[2] * e.flash * 0.2);
        }
      }
      q.setFromEuler(e3);
      m.compose(v.set(e.x, y, e.z), q, s.set(sc, sc, sc));
      const f = e.flash * (e.boss ? 0.2 : 1), el = e.elite ? 1 : 0, rg = e.enraged ? 0.35 + 0.25 * Math.sin(this.t * 10) : 0, fz = e.frz > 0 ? 1 : e.slowT > 0 ? 0.35 : 0;
      pool.put(m, fl[0] * f + et[0] * el + rg + 0.25 * fz, fl[1] * f + et[1] * el + 0.6 * fz, fl[2] * f + et[2] * el + 1.0 * fz);
      if (e.frz > 0) V.frozen(this, e);
      if (e.kind === 'lancer' && e.st === 1) V.aimLine(this, e, 1 - e.stT);
      if (e.sh > 0 || (e.guards && e.guards.some((w) => w.alive))) V.shield(this, e);
      if (e.kind === 'warden') { V.wardenAura(this, e, 4); if (e.guard && e.guard.alive) V.tether(this, e, e.guard); }
    }
    for (const m of this.magnets) V.magnetIdle(this, m);
    for (const c of this.chests) {
      c.ry += 0.02;
      e3.set(0.15, c.ry, 0, 'YXZ'); q.setFromEuler(e3);
      m.compose(v.set(c.x, 0.35 + 0.12 * Math.sin(this.time.value * 3), c.z), q, s.set(1, 1, 1));
      this.pools.chest.put(m);
      V.chest(this, c);
    }
    for (const c of this.chunks) {
      const pool = this.pools[c.kind], fade = clamp((c.max - c.life) / 0.5, 0, 1), sc = c.s * fade, hc = pool.def.hot;
      e3.set(c.rx, c.ry, c.rz, 'XYZ'); q.setFromEuler(e3);
      m.compose(v.set(c.x, c.y, c.z), q, s.set(sc, sc, sc));
      pool.put(m, hc[0] * c.hot, hc[1] * c.hot, hc[2] * c.hot);
    }
    for (const o of this.orbs) {
      if (o.x == null) continue;
      const pool = this.pools[o.kind], hc = pool.def.hot, sc = o.s * (o.horizon ? 1 : 0.4 + 0.6 * (o.in ?? 1)), hot = o.horizon ? 0.9 : 0.35 + 0.15 * o.hits;
      e3.set(o.rx, o.ry, o.rz, 'XYZ'); q.setFromEuler(e3);
      m.compose(v.set(o.x, o.y ?? 0.5, o.z), q, s.set(sc, sc, sc));
      pool.put(m, hc[0] * hot, hc[1] * hot, hc[2] * hot);
    }
    // player-side props and pickups
    const PM = this.pools.mine, PD = this.pools.discm, PR = this.pools.drone, PH = this.pools.heal;
    if (PM) for (const mi of this.mines) { e3.set(0, this.t * 0.8 + mi.ph, 0, 'YXZ'); q.setFromEuler(e3); m.compose(v.set(mi.x, 0.3, mi.z), q, s.set(1, 1, 1)); PM.put(m); }
    if (PD) for (const d of this.discs) { const k = (d.rr || d.r) / 0.55; e3.set(0.25, d.spin, 0, 'YXZ'); q.setFromEuler(e3); m.compose(v.set(d.x, 0.45, d.z), q, s.set(k, k, k)); PD.put(m); }
    if (PR) for (const d of this.drones) { const a = Math.atan2(d.x - (d.px ?? d.x), d.z - (d.pz ?? d.z)) || p.ang; d.px = d.x; d.pz = d.z; e3.set(0, d.st === 1 ? a : p.ang, 0, 'YXZ'); q.setFromEuler(e3); m.compose(v.set(d.x, 0.45, d.z), q, s.set(1, 1, 1)); PR.put(m); }
    if (PH) for (const h of this.heals) { e3.set(0.3, this.t * 1.5 + h.ph, 0, 'YXZ'); q.setFromEuler(e3); m.compose(v.set(h.x, 0.5 + 0.12 * Math.sin(this.t * 3 + h.ph), h.z), q, s.set(1, 1, 1)); PH.put(m); }
    for (const k in this.pools) this.pools[k].end();
    for (const h of this.heals) V.healIdle(this, h);
    for (const mo of this.mortars) if (mo.t > 0) V.mortarShell(this, mo);
    renderArsenal(this);
    for (const pr of this.projs) V.bolt(this, pr);
    for (const sk of this.seekers) V.seeker(this, sk);
    for (const g of this.gems) if (this.onScreen(g, 2)) V.gem(this, g);
    for (const a of this.arcs) V.arc(this, a);
    for (const b of this.beams) V.beam(this, b);
    for (const c of this.scars) V.scar(this, c);
    for (const f of this.fields) V.field(this, f);
    for (const h of this.puddles) if (this.onScreen(h, 2)) V.puddle(this, h);
    for (const t of this.tele) V.tele(this, t);
    for (const w of this.sweeps) V.sweep(this, w);
    for (const b of this.bolts) V.strikeBolt(this, b);
    for (const b of this.bullets) if (this.onScreen(b, 1)) { if (b.kind === 'needle') V.needle(this, b); else V.bullet(this, b); }
    A.portal.update(this, this.gate, this.warp);
    A.maw.update(this, this.twist.maw);
    A.aura.update(p.x, p.z, p.dead ? 0 : this.haloR || 0, this.inv.core.some((c) => c.id === 'aegis'), this.halo.hit);
    A.horizon.update(this, p.dead ? null : this.hz);
    fx.end();
    rb.end(this.time.value);
  }
}
