// Space Survivor: item, enemy and run data. Numbers follow the design doc (galaxy 1, first-pass tuning).

// ---------------------------------------------------------------- items
// kind: gun | base | core. `ready: false` items are designed but not built yet (kept out of the pool).
export const ITEMS = {
  // ---- guns
  pulse: { kind: 'gun', name: 'Pulse Blaster', short: 'Pulse', sum: 'Auto-fires bolts at the nearest enemy', base: 'over', evo: 'nova', max: 6, ready: true,
    lv: ['Fires at the nearest enemy', '+1 bolt', '+20% damage', '+1 bolt', 'Bolts pierce 1 enemy', '+1 bolt'] },
  scatter: { kind: 'gun', name: 'Scatter Cannon', short: 'Scatter', sum: 'Shotgun blast in your flight direction', base: 'splitter', evo: 'hail', max: 6, ready: true,
    lv: ['Short-range fan with knockback', '+1 pellet', '+20% damage', '+1 pellet', 'Wider fan', '+2 pellets'] },
  seeker: { kind: 'gun', name: 'Seeker Swarm', short: 'Seeker', sum: 'Homing missiles that burst on impact', base: 'uplink', evo: 'hunter', max: 6, ready: true,
    lv: ['Homing missiles with a small blast', '+1 missile', '+25% blast area', '+1 missile', '+20% damage', '+2 missiles'] },
  arc: { kind: 'gun', name: 'Arc Lance', short: 'Arc Lance', sum: 'Lightning that chains between enemies', base: 'chrono', evo: 'storm', max: 6, ready: true,
    lv: ['Chains through nearby enemies', '+1 jump', '+20% damage', '+1 jump', 'Fires 15% faster', '+1 chain'] },
  rail: { kind: 'gun', name: 'Rail Driver', short: 'Rail', sum: 'Piercing beam down the most crowded line', base: 'velocity', evo: 'tachyon', max: 6, ready: true,
    lv: ['Pierces everything in a line', '+20% damage', '+50% width', 'Fires 15% faster', 'Second beam backward', '+30% damage'] },
  flak: { kind: 'gun', name: 'Flak Burster', short: 'Flak', sum: 'Lobs shells into the biggest cluster', base: 'field', evo: 'starburst', max: 6, ready: true,
    lv: ['Shell bursts into shrapnel', '+1 shell', '+20% blast area', '+20% damage', '+1 shell', 'Double shrapnel'] },
  mines: { kind: 'gun', name: 'Ion Mines', short: 'Mines', sum: 'Drops mines behind you', base: 'tractor', evo: 'vortex', max: 6, ready: true,
    lv: ['Mines blow when touched', '+2 max mines', '+25% damage', '+20% blast radius', 'Drops 20% faster', 'Mines set each other off'] },
  disc: { kind: 'gun', name: 'Ricochet Disc', short: 'Disc', sum: 'Discs bounce between enemies', base: 'thrusters', evo: 'comet', max: 6, ready: true,
    lv: ['A disc bounces 3 times', '+1 disc', '+2 bounces', '+20% damage', '+1 disc', '+30% disc size'] },
  orbital: { kind: 'gun', name: 'Orbital Strike', short: 'Orbital', sum: 'Strikes from orbit on enemies on screen', base: 'cool', evo: 'skylance', max: 6, ready: true,
    lv: ['A strike from orbit', '+1 strike', '+20% area', '+1 strike', '+25% damage', '+2 strikes'] },
  plasma: { kind: 'gun', name: 'Plasma Lobber', short: 'Plasma', sum: 'Lobs blobs that leave burning pools', base: 'nanite', evo: 'solar', max: 6, ready: true,
    lv: ['Blob leaves a burning pool', '+1 blob', '+20% pool area', '+1 s pool time', '+1 blob', '+30% damage'] },
  drones: { kind: 'gun', name: 'Drone Wing', short: 'Drones', sum: 'Drones fly with you and shoot', base: 'hull', evo: 'carrier', max: 6, ready: true,
    lv: ['2 drones fire at nearby enemies', '+1 drone', '+25% fire rate', '+1 drone', 'Drone shots pierce', '+2 drones'] },
  sweeper: { kind: 'gun', name: 'Laser Sweeper', short: 'Sweeper', sum: 'A beam sweeps around your ship', base: 'ablative', evo: 'prism', max: 6, ready: true,
    lv: ['A beam turns around you', '+20% length', '+1 beam', '+20% damage', '+25% turn speed', '+1 beam'] },

  // ---- gun ultimates
  nova: { kind: 'gun', name: 'Nova Repeater', short: 'Nova', sum: 'Rapid 3-bolt bursts; kills explode', from: 'pulse', evolved: true, desc: '3-bolt bursts every 0.35 s, 30 damage, pierce 2; kills pop a small blast' },
  hail: { kind: 'gun', name: 'Hailstorm', short: 'Hailstorm', sum: '3 volleys of ricocheting pellets', from: 'scatter', evolved: true, desc: '3 volleys per shot, 9 pellets each; pellets ricochet once' },
  hunter: { kind: 'gun', name: 'Hunter Cloud', short: 'Hunter', sum: '8 missiles that split in three; elites always crit', from: 'seeker', evolved: true, desc: '8 missiles; each splits into 3 mini seekers on hit; always crits elites and bosses' },
  storm: { kind: 'gun', name: 'Storm Lance', short: 'Storm', sum: '3 long chains that leave static fields', from: 'arc', evolved: true, desc: '3 chains × 7 jumps every 0.6 s; each hit leaves a static field for 1.5 s' },
  tachyon: { kind: 'gun', name: 'Tachyon Rail', short: 'Tachyon', sum: 'Twin beams that leave burning scars', from: 'rail', evolved: true, desc: 'Beams fire both ways every 1.5 s and leave a burning scar for 2 s' },
  starburst: { kind: 'gun', name: 'Starburst Flak', short: 'Starburst', sum: 'Shells split into cluster bomblets', from: 'flak', evolved: true, desc: 'Each shell splits into 4 cluster bomblets; +60% blast area' },
  vortex: { kind: 'gun', name: 'Vortex Mines', short: 'Vortex', sum: 'Mines pull enemies in, then blow double', from: 'mines', evolved: true, desc: 'Mines pull enemies within 4 units for 0.8 s, then blow for double damage' },
  comet: { kind: 'gun', name: 'Comet Discs', short: 'Comet', sum: 'Discs grow with speed and cut a trail', from: 'disc', evolved: true, desc: 'Discs grow and hit harder the faster you fly, leave a cutting trail and bounce freely for 4 s' },
  skylance: { kind: 'gun', name: 'Sky Lance Barrage', short: 'Sky Lance', sum: '6 strikes a second march into crowds', from: 'orbital', evolved: true, desc: '6 strikes a second marching into the densest crowd, each leaving a short burn' },
  solar: { kind: 'gun', name: 'Solar Fountain', short: 'Solar', sum: 'A burning field along your path heals you', from: 'plasma', evolved: true, desc: 'Pools merge into one field along your path; standing in it heals 1 HP a second' },
  carrier: { kind: 'gun', name: 'Carrier Wing', short: 'Carrier', sum: '8 drones; the wing dives the toughest foe', from: 'drones', evolved: true, desc: '8 drones in formation; every 4 s the wing dives the toughest enemy for 120 damage each, then rebuilds' },
  prism: { kind: 'gun', name: 'Prism Cascade', short: 'Prism', sum: '3 beams that erase enemy shots', from: 'sweeper', evolved: true, desc: '3 beams of different lengths and speeds; beams erase enemy bullets they touch' },

  // ---- base upgrades (Lv 1–5)
  over: { kind: 'base', short: 'Overcharger', name: 'Overcharger', max: 5, ready: true, per: '+8% damage', gun: 'pulse', core: 'echo' },
  splitter: { kind: 'base', short: 'Splitter', name: 'Splitter Array', max: 5, ready: true, gun: 'scatter', core: 'echo',
    lv: ['+1 projectile', '+5% projectile size', '+1 projectile', '+5% projectile size', '+1 projectile'] },
  uplink: { kind: 'base', short: 'Uplink', name: 'Target Uplink', max: 5, ready: true, per: '+4% crit chance, +10% crit damage', gun: 'seeker', core: 'cryo' },
  chrono: { kind: 'base', short: 'Chrono', name: 'Chrono Capacitor', max: 5, ready: true, per: '+10% effect duration', gun: 'arc', core: 'wake' },
  velocity: { kind: 'base', short: 'Velocity', name: 'Velocity Coils', max: 5, ready: true, per: '+10% shot speed, +5% range', gun: 'rail', core: null },
  field: { kind: 'base', short: 'Field', name: 'Field Expander', max: 5, ready: true, per: '+8% area', gun: 'flak', core: 'gravity' },
  tractor: { kind: 'base', short: 'Tractor', name: 'Tractor Beam', max: 5, ready: true, per: '+25% pickup radius', gun: 'mines', core: 'gravity' },
  thrusters: { kind: 'base', short: 'Thrusters', name: 'Ion Thrusters', max: 5, ready: true, per: '+6% move speed', gun: 'disc', core: 'wake' },
  cool: { kind: 'base', short: 'Coolant', name: 'Coolant Loop', max: 5, ready: true, per: '−6% cooldown', gun: 'orbital', core: 'cryo' },
  nanite: { kind: 'base', short: 'Nanite', name: 'Nanite Repair', max: 5, ready: true, per: '+0.2 HP per second', gun: 'plasma', core: 'halo' },
  hull: { kind: 'base', short: 'Hull Matrix', name: 'Hull Matrix', max: 5, ready: true, per: '+20 max HP', gun: 'drones', core: null },
  ablative: { kind: 'base', short: 'Ablative', name: 'Ablative Plating', max: 5, ready: true, per: '−1 damage taken per hit', gun: 'sweeper', core: 'halo' },

  // ---- cores
  halo: { kind: 'core', name: 'Shield Halo', short: 'Halo', sum: 'Damaging shield aura around your ship', bases: ['ablative', 'nanite'], evo: 'aegis', max: 6, ready: true,
    lv: ['Burns and pushes back nearby enemies', '+15% radius', '+3 damage', '+15% radius', 'Ticks faster', '+20% radius'] },
  gravity: { kind: 'core', name: 'Gravity Core', short: 'Gravity', sum: 'Debris orbits you and smashes enemies', bases: ['field', 'tractor'], evo: 'horizon', max: 6, ready: true,
    lv: ['Pulls debris into a smashing orbit', '+2 chunks', '+20% orbit speed', '+2 chunks', '+30% damage', '+4 chunks, wider orbit'] },
  wake: { kind: 'core', name: 'Ion Wake', short: 'Ion Wake', sum: 'Your engine trail burns enemies', bases: ['thrusters', 'chrono'], evo: 'lasso', max: 6, ready: true,
    lv: ['Trail burns what it touches', '+0.4 s trail', '+30% width', '+25% damage', '+0.4 s trail', 'Trail slows enemies 30%'] },
  echo: { kind: 'core', name: 'Echo Shade', short: 'Echo', sum: 'A time echo repeats your shots', bases: ['over', 'splitter'], evo: 'paradox', max: 6, ready: true,
    lv: ['Echo repeats shots at 25% damage', '+10% echo damage', '+20% echo fire rate', '+10% echo damage', 'Echo follows 1.5 s behind', '+15% echo damage'] },
  cryo: { kind: 'core', name: 'Cryo Shell', short: 'Cryo', sum: 'Frost pulses slow enemies', bases: ['cool', 'uplink'], evo: 'zero', max: 6, ready: true,
    lv: ['Frost pulse slows 40%', '+15% radius', '50% slow', 'Pulse every 2.5 s', '+15% radius', '10% chance to freeze solid'] },
  aegis: { kind: 'core', name: 'Aegis Bloom', short: 'Aegis', sum: 'Huge aura; kills inside heal you', from: 'halo', evolved: true, desc: 'Radius ×1.5; kills inside heal 1 HP, up to 3 a second; every 5 s a pulse erases enemy bullets' },
  lasso: { kind: 'core', name: 'Plasma Lasso', short: 'Lasso', sum: 'Loop your trail to implode enemies', from: 'wake', evolved: true, desc: 'The trail lasts 3 s, and closing a loop with it implodes everything inside' },
  paradox: { kind: 'core', name: 'Paradox Squadron', short: 'Paradox', sum: '3 echoes; crossing one sets off a burst', from: 'echo', evolved: true, desc: '3 echoes at 1.5, 3 and 4.5 s behind with 60% damage; crossing an echo sets off a time burst' },
  zero: { kind: 'core', name: 'Absolute Zero', short: 'Zero', sum: 'Pulses freeze; frozen foes shatter', from: 'cryo', evolved: true, desc: 'Pulses freeze enemies solid; a frozen enemy shatters when hit, crits its neighbours and spreads the freeze' },
  horizon: { kind: 'core', name: 'Event Horizon', short: 'Horizon', sum: 'An orbiting singularity shreds enemies', from: 'gravity', evolved: true, desc: 'A singularity orbits you, pulls enemies within 5 units and shreds them; captured wrecks circle it' },
};


export function levelText(id, lv) {
  const it = ITEMS[id];
  if (it.lv) return it.lv[lv - 1];
  return it.per;
}

// XP needed to go from level n to n + 1
export const xpNeed = (n) => Math.round(5 + 4 * (n - 1) + 0.15 * (n - 1) * (n - 1));

// ---------------------------------------------------------------- enemies (galaxy 1, at 0:00)
// from: minute the type joins the waves in galaxy 1 (later galaxies field every type from the start)
export const ENEMIES = {
  mite: { name: 'Mite', r: 0.55, hp: 6, dmg: 3, xp: 1, speed: 4.1, mass: 0.6, from: 0 },
  raider: { name: 'Raider', r: 0.95, hp: 30, dmg: 6, xp: 2, speed: 4.9, mass: 1, from: 1 },
  darter: { name: 'Darter', r: 0.7, hp: 40, dmg: 10, xp: 3, speed: 5.4, mass: 0.9, from: 2 },
  gunship: { name: 'Gunship', r: 1.15, hp: 60, dmg: 8, xp: 4, speed: 3.8, mass: 1.6, from: 1.5 },
  lancer: { name: 'Lancer', r: 0.85, hp: 45, dmg: 14, xp: 4, speed: 3.7, mass: 1, from: 2.5 },
  bombard: { name: 'Bombard', r: 1.25, hp: 90, dmg: 16, xp: 6, speed: 2.8, mass: 3, from: 4.5 },
  spinner: { name: 'Spinner', r: 1.15, hp: 120, dmg: 6, xp: 7, speed: 2.1, mass: 4, from: 6.5 },
  sapper: { name: 'Sapper', r: 0.8, hp: 35, dmg: 20, xp: 3, speed: 2.7, mass: 1, from: 4 },
  hauler: { name: 'Hauler', r: 1.7, hp: 400, dmg: 12, xp: 15, speed: 2.2, mass: 999, from: 6 },
  nest: { name: 'Nest', r: 1.8, hp: 600, dmg: 8, xp: 20, speed: 2.1, mass: 12, from: 7 },
  warden: { name: 'Warden', r: 1.05, hp: 150, dmg: 5, xp: 8, speed: 3.1, mass: 2, from: 8 },
  rockS: { name: 'Asteroid', r: 0.62, hp: 15, dmg: 4, xp: 1, scale: 0.62, mass: 2, hazard: true },
  rockM: { name: 'Asteroid', r: 1.0, hp: 50, dmg: 8, xp: 0, scale: 1.0, mass: 4, hazard: true },
  rockL: { name: 'Asteroid', r: 1.55, hp: 120, dmg: 12, xp: 0, scale: 1.55, mass: 8, hazard: true },
  wreck: { name: 'Wreck', r: 1.25, hp: 80, dmg: 6, xp: 5, mass: 5, hazard: true },
  breaker: { name: 'Breaker', r: 2.5, hp: 2500, dmg: 18, xp: 0, speed: 3.3, mass: 999, boss: true },
  hive: { name: 'Mother Hive', r: 3.3, hp: 8000, dmg: 12, xp: 0, speed: 2.3, mass: 999, boss: true },
  gate: { name: 'Gatekeeper', r: 3.9, hp: 30000, dmg: 20, xp: 0, speed: 1.9, mass: 999, boss: true },
};
// boss of each minute mark; the 15:00 boss guards the warp gate
export const BOSSES = { 5: 'breaker', 10: 'hive', 15: 'gate' };
export const AFFIXES = ['volatile', 'shielded', 'swift', 'splitting', 'summoner'];
export const AFFIX_NAME = { volatile: 'VOLATILE', shielded: 'SHIELDED', swift: 'SWIFT', splitting: 'SPLITTING', summoner: 'SUMMONER' };

// HP multiplier for regular enemies: +18% of base per minute (×3.7 at 15:00), tuned with test/sim.mjs
export const hpScale = (min) => 1 + 0.18 * min;
export const eliteHp = (min) => 200 + 150 * Math.max(1, Math.floor(min));
// each galaxy is a fresh run (level 1, starting item), so it scales gently and the Hangar makes up the rest
// Each galaxy starts from zero, so it gets harder in steps the Hangar can keep up with: tougher, harder-hitting enemies,
// a quicker roster (types arrive earlier) and more XP per kill so levelling keeps pace.
export const galaxyMul = (g) => { const k = g - 1; return { hp: 1 + 0.3 * k + 0.06 * k * k, dmg: 1 + 0.1 * k, spawn: 1 + 0.06 * k, xp: 1 + 0.15 * k, roster: 1 / (1 + 0.18 * k) }; };
export const GALAXY_MIN = 15;

// ---------------------------------------------------------------- per-level parameters (used by game.js and the cards)
const b = (x) => (x ? 1 : 0);
export const P = {
  pulse: (L) => ({ n: 1 + b(L >= 2) + b(L >= 4) + b(L >= 6), dmg: 15 * (L >= 3 ? 1.2 : 1), cd: 0.8, pierce: L >= 5 ? 1 : 0 }),
  nova: () => ({ n: 3, dmg: 30, cd: 0.35, pierce: 2 }),
  scatter: (L) => ({ n: 4 + b(L >= 2) + b(L >= 4) + 2 * b(L >= 6), dmg: 8 * (L >= 3 ? 1.2 : 1), cd: 1.2, fan: L >= 5 ? 60 : 40 }),
  hail: () => ({ n: 9, dmg: 10, cd: 1.2, fan: 70, volleys: 3 }),
  seeker: (L) => ({ n: 2 + b(L >= 2) + b(L >= 4) + 2 * b(L >= 6), dmg: 12 * (L >= 5 ? 1.2 : 1), cd: 2, blast: 1.8 * (L >= 3 ? 1.25 : 1) }),
  hunter: () => ({ n: 8, dmg: 16, cd: 2, blast: 2.25 }),
  arc: (L) => ({ jumps: 3 + b(L >= 2) + b(L >= 4), chains: 1 + b(L >= 6), dmg: 18 * (L >= 3 ? 1.2 : 1), cd: 1.4 * (L >= 5 ? 0.85 : 1) }),
  storm: () => ({ jumps: 7, chains: 3, dmg: 24, cd: 0.6 }),
  rail: (L) => ({ dmg: 60 * (L >= 2 ? 1.2 : 1) * (L >= 6 ? 1.3 : 1), cd: 3 * (L >= 4 ? 0.85 : 1), w: 1.15 * (L >= 3 ? 1.5 : 1), beams: L >= 5 ? 2 : 1 }),
  tachyon: () => ({ dmg: 93.6, cd: 1.5, w: 1.725, beams: 2 }),
  halo: (L) => ({ r: 2.6 * (1 + 0.15 * b(L >= 2) + 0.15 * b(L >= 4) + 0.2 * b(L >= 6)), dmg: 9 + 3 * b(L >= 3), tick: L >= 5 ? 0.4 : 0.5 }),
  aegis: () => ({ r: 5.85, dmg: 16, tick: 0.35 }),
  gravity: (L) => ({ n: 6 + 2 * b(L >= 2) + 2 * b(L >= 4) + 4 * b(L >= 6), dmg: 15 * (L >= 5 ? 1.3 : 1), w: 2.2 * (L >= 3 ? 1.2 : 1), R: L >= 6 ? 3.6 : 3 }),
  horizon: () => ({ dmg: 40, pull: 5 }),
  flak: (L) => ({ n: 1 + b(L >= 2) + b(L >= 5), dmg: 30 * (L >= 4 ? 1.2 : 1), cd: 2.2, r: 2.2 * (L >= 3 ? 1.2 : 1), shrap: L >= 6 ? 12 : 6, sdmg: 8 }),
  starburst: () => ({ n: 3, dmg: 38, cd: 2.0, r: 4.2, shrap: 12, sdmg: 10, bomb: 4, bdmg: 24 }),
  mines: (L) => ({ max: 6 + 2 * b(L >= 2), dmg: 40 * (L >= 3 ? 1.25 : 1), r: 2.1 * (L >= 4 ? 1.2 : 1), cd: 1.5 * (L >= 5 ? 0.8 : 1), chain: L >= 6 }),
  vortex: () => ({ max: 10, dmg: 110, r: 2.8, cd: 0.9, chain: true, pull: 4 }),
  disc: (L) => ({ n: 1 + b(L >= 2) + b(L >= 5), bounces: 3 + 2 * b(L >= 3), dmg: 14 * (L >= 4 ? 1.2 : 1), size: L >= 6 ? 1.3 : 1, cd: 2.2 }),
  comet: () => ({ n: 3, bounces: 99, dmg: 26, size: 1.4, cd: 2.0, life: 4 }),
  orbital: (L) => ({ n: 1 + b(L >= 2) + b(L >= 4) + 2 * b(L >= 6), dmg: 35 * (L >= 5 ? 1.25 : 1), r: 1.7 * (L >= 3 ? 1.2 : 1), cd: 1.6 }),
  skylance: () => ({ n: 1, dmg: 42, r: 2.0, cd: 1 / 6, burn: 1.2 }),
  plasma: (L) => ({ n: 1 + b(L >= 2) + b(L >= 5), r: 1.8 * (L >= 3 ? 1.2 : 1), dur: 3 + b(L >= 4), dmg: 10 * (L >= 6 ? 1.3 : 1), cd: 2.4 }),
  solar: () => ({ n: 1, r: 2.5, dur: 4, dmg: 16, cd: 0.45, heal: 1 }),
  drones: (L) => ({ n: 2 + b(L >= 2) + b(L >= 4) + 2 * b(L >= 6), dmg: 8, cd: 0.5 / (L >= 3 ? 1.25 : 1), pierce: L >= 5 ? 1 : 0 }),
  carrier: () => ({ n: 8, dmg: 12, cd: 0.4, pierce: 1, dive: 4, ddmg: 120 }),
  sweeper: (L) => ({ n: 1 + b(L >= 3) + b(L >= 6), len: 6 * (L >= 2 ? 1.2 : 1), dmg: 12 * (L >= 4 ? 1.2 : 1), turn: 2 / (L >= 5 ? 1.25 : 1) }),
  prism: () => ({ n: 3, len: 9, dmg: 18, turn: 1.6 }),
  wake: (L) => ({ len: 1.2 + 0.4 * b(L >= 2) + 0.4 * b(L >= 5), w: 1.0 * (L >= 3 ? 1.3 : 1), dmg: 8 * (L >= 4 ? 1.25 : 1), tick: 0.25, slow: L >= 6 ? 0.3 : 0 }),
  lasso: () => ({ len: 3, w: 1.4, dmg: 12, tick: 0.25, slow: 0.3, loop: 160 }),
  echo: (L) => ({ delay: L >= 5 ? 1.5 : 2, dmg: 0.25 + 0.1 * b(L >= 2) + 0.1 * b(L >= 4) + 0.15 * b(L >= 6), rate: L >= 3 ? 0.84 : 0.7 }),
  paradox: () => ({ delays: [1.5, 3, 4.5], dmg: 0.6, rate: 1, burst: 80 }),
  cryo: (L) => ({ cd: L >= 4 ? 2.5 : 3, r: 3.5 * (1 + 0.15 * b(L >= 2) + 0.15 * b(L >= 5)), slow: L >= 3 ? 0.5 : 0.4, dmg: 6, freeze: L >= 6 ? 0.1 : 0 }),
  zero: () => ({ cd: 2.2, r: 5.5, slow: 0.6, dmg: 10, freeze: 1 }),
};
const f1 = (x) => (Math.round(x * 10) / 10).toString();
const sec = (x) => f1(x) + 's';
// compact stat chips for a card: [label, value]
export function chips(id, L) {
  const p = P[id] && P[id](L);
  switch (id) {
    case 'pulse': case 'nova': return [['DMG', Math.round(p.dmg)], ['EVERY', sec(p.cd)], ['BOLTS', p.n], ['PIERCE', p.pierce]];
    case 'scatter': case 'hail': return [['DMG', f1(p.dmg)], ['EVERY', sec(p.cd)], ['PELLETS', p.volleys ? p.volleys + '×' + p.n : p.n], ['FAN', p.fan + '°']];
    case 'seeker': case 'hunter': return [['DMG', f1(p.dmg)], ['EVERY', sec(p.cd)], ['MISSILES', p.n], ['BLAST', f1(p.blast)]];
    case 'arc': case 'storm': return [['DMG', f1(p.dmg)], ['EVERY', sec(p.cd)], ['JUMPS', p.jumps], ['CHAINS', p.chains]];
    case 'rail': case 'tachyon': return [['DMG', Math.round(p.dmg)], ['EVERY', sec(p.cd)], ['WIDTH', f1(p.w)], ['BEAMS', p.beams]];
    case 'halo': case 'aegis': return [['DMG', p.dmg], ['TICK', sec(p.tick)], ['RADIUS', f1(p.r)]];
    case 'gravity': return [['DMG', f1(p.dmg)], ['CHUNKS', p.n], ['ORBIT', f1(p.R)]];
    case 'horizon': return [['DMG', p.dmg], ['PULL', p.pull]];
    case 'flak': case 'starburst': return [['DMG', Math.round(p.dmg)], ['SHELLS', p.n], ['AREA', f1(p.r)], ['SHRAPNEL', p.shrap]];
    case 'mines': case 'vortex': return [['DMG', Math.round(p.dmg)], ['MINES', p.max], ['RADIUS', f1(p.r)], ['EVERY', sec(p.cd)]];
    case 'disc': case 'comet': return [['DMG', f1(p.dmg)], ['DISCS', p.n], ['BOUNCES', p.bounces > 50 ? '∞' : p.bounces], ['SIZE', '×' + p.size]];
    case 'orbital': case 'skylance': return [['DMG', Math.round(p.dmg)], ['STRIKES', p.cd < 0.5 ? '6/s' : p.n], ['AREA', f1(p.r)]];
    case 'plasma': case 'solar': return [['DMG', f1(p.dmg) + '/0.5s'], ['BLOBS', p.n], ['POOL', sec(p.dur)], ['AREA', f1(p.r)]];
    case 'drones': case 'carrier': return [['DMG', p.dmg], ['DRONES', p.n], ['EVERY', sec(p.cd)], ['PIERCE', p.pierce]];
    case 'sweeper': case 'prism': return [['DMG', f1(p.dmg)], ['BEAMS', p.n], ['LENGTH', f1(p.len)], ['TURN', sec(p.turn)]];
    case 'wake': case 'lasso': return [['DMG', f1(p.dmg)], ['TRAIL', sec(p.len)], ['WIDTH', f1(p.w)], ['SLOW', Math.round(p.slow * 100) + '%']];
    case 'echo': return [['ECHO DMG', Math.round(p.dmg * 100) + '%'], ['DELAY', sec(p.delay)], ['REPEATS', Math.round(p.rate * 100) + '%']];
    case 'paradox': return [['ECHOES', 3], ['ECHO DMG', '60%'], ['BURST', p.burst]];
    case 'cryo': case 'zero': return [['SLOW', Math.round(p.slow * 100) + '%'], ['EVERY', sec(p.cd)], ['RADIUS', f1(p.r)], ['FREEZE', p.freeze >= 1 ? 'ALL' : Math.round(p.freeze * 100) + '%']];
  }
  const T = { over: ['DAMAGE', (n) => '+' + 8 * n + '%'], splitter: ['SHOTS', (n) => '+' + [0, 1, 1, 2, 2, 3][n]], uplink: ['CRIT', (n) => 5 + 4 * n + '%'], chrono: ['DURATION', (n) => '+' + 10 * n + '%'],
    velocity: ['SHOT SPEED', (n) => '+' + 10 * n + '%'], field: ['AREA', (n) => '+' + 8 * n + '%'], tractor: ['PICKUP', (n) => '+' + 25 * n + '%'], thrusters: ['SPEED', (n) => '+' + 6 * n + '%'],
    cool: ['COOLDOWN', (n) => '−' + 6 * n + '%'], nanite: ['REGEN', (n) => f1(0.2 * n) + '/s'], hull: ['MAX HP', (n) => 100 + 20 * n], ablative: ['ARMOR', (n) => n] }[id];
  return T ? [[T[0], T[1](L)]] : [];
}

// ---------------------------------------------------------------- XP gems: value tiers, each with its own colour
export const GEM_TIERS = [30, 10, 3, 1];
export const gemTier = (v) => (v >= 30 ? 3 : v >= 10 ? 2 : v >= 3 ? 1 : 0);

// ---------------------------------------------------------------- elite names
const FIRST = ['Korvath', 'Ysra', 'Malrek', 'Thane', 'Vexa', 'Orrin', 'Dask', 'Sable', 'Kiro', 'Brann', 'Halvek', 'Rook', 'Ashka', 'Torva', 'Nyx', 'Varek', 'Ilsa', 'Garrow', 'Skerr', 'Mordo',
  'Zael', 'Quill', 'Hesk', 'Ondra', 'Pyre', 'Calder', 'Juno', 'Riven', 'Tamsin', 'Ulric', 'Wex', 'Xanth', 'Yorr', 'Zora', 'Brakk', 'Drav', 'Fenn', 'Grisk', 'Lazul', 'Morrow'];
const EPITHET = {
  volatile: ['the Unstable', 'Powderkeg', 'the Fuse', 'Blackfuse', 'the Kindling', 'Short-Fuse'],
  shielded: ['the Bulwark', 'Ironwall', 'the Warded', 'Aegis-Born', 'the Unbroken', 'Shellback'],
  swift: ['the Quick', 'Afterburn', 'the Comet', 'Quickfang', 'the Streak', 'Redline'],
  splitting: ['the Many', 'Hydra', 'the Splinter', 'Fractal', 'the Legion', 'Fourfold'],
  summoner: ['Hivecaller', 'the Broodmother', 'Swarmlord', 'the Shepherd', 'Nestwarden', 'the Hollow Choir'],
};
export function eliteName(rng, aff) {
  const a = FIRST[rng.int(0, FIRST.length - 1)], list = EPITHET[aff[0]] || EPITHET.volatile;
  const e = list[rng.int(0, list.length - 1)];
  return a + ' ' + e;
}

// ---------------------------------------------------------------- ships, refits and pilot upgrades (the Hangar)
export const SHIPS = {
  vanguard: { name: 'Vanguard', desc: 'Arrowhead interceptor', cost: 0, hp: 100, size: 1, slots: [5, 5, 2], start: 'pulse', trait: 'The balanced baseline' },
  harvester: { name: 'Harvester', desc: 'Round hull with collector arms', cost: 400, hp: 100, dmg: -0.1, size: 1.1, slots: [5, 5, 2], start: 'drones', xp: 0.2, scrap: 0.3, pickup: 0.4, trait: '+20% XP, +30% scrap, +40% pickup radius' },
  striker: { name: 'Striker', desc: 'Slim twin-boom dart', cost: 600, hp: 70, cd: -0.15, speed: 0.1, size: 0.8, slots: [6, 4, 2], start: 'scatter', trait: 'The smallest hitbox in the fleet' },
  bulwark: { name: 'Bulwark', desc: 'Wide armored hull', cost: 800, hp: 170, dmg: -0.1, speed: -0.15, size: 1.35, slots: [4, 6, 2], start: 'halo', ram: true, trait: 'Ignores knockback; ramming deals 20% of max HP' },
  phantom: { name: 'Phantom', desc: 'Swept crescent', cost: 1500, hp: 80, cd: -0.05, speed: 0.2, size: 0.9, slots: [5, 5, 2], start: 'disc', dodge: 8, trait: 'Dodges one hit every 8 s' },
  dreadnought: { name: 'Dreadnought', desc: 'Long cruiser with a spine cannon', cost: 2500, hp: 130, dmg: 0.25, cd: 0.1, speed: -0.1, size: 1.25, slots: [5, 5, 2], start: 'rail', big: 0.2, trait: 'Shots are 20% bigger' },
};
export const SHIP_ORDER = ['vanguard', 'harvester', 'striker', 'bulwark', 'phantom', 'dreadnought'];
export const REFITS = [
  { cost: 150, hp: 0.1, text: '+10% HP' },
  { cost: 300, dmg: 0.05, text: '+5% damage' },
  { cost: 600, base: 1, text: '+1 base slot' },
  { cost: 900, hp: 0.1, dmg: 0.05, text: '+10% HP, +5% damage' },
  { cost: 1500, gun: 1, text: '+1 gun slot' },
];
export const PILOT = [
  { id: 'damage', name: 'Damage', per: '+5% damage', ranks: 5, cost: 100 },
  { id: 'armor', name: 'Armor', per: '−1 damage per hit', ranks: 3, cost: 150 },
  { id: 'hp', name: 'Max HP', per: '+10% max HP', ranks: 5, cost: 80 },
  { id: 'regen', name: 'Regen', per: '+0.1 HP a second', ranks: 5, cost: 80 },
  { id: 'rate', name: 'Fire rate', per: '−3% cooldown', ranks: 4, cost: 120 },
  { id: 'area', name: 'Area', per: '+5% area', ranks: 2, cost: 150 },
  { id: 'dur', name: 'Duration', per: '+10% effect time', ranks: 2, cost: 120 },
  { id: 'move', name: 'Move speed', per: '+5% move speed', ranks: 2, cost: 100 },
  { id: 'magnet', name: 'Magnet', per: '+20% pickup radius', ranks: 2, cost: 60 },
  { id: 'xp', name: 'XP gain', per: '+4% XP', ranks: 5, cost: 100 },
  { id: 'scrap', name: 'Scrap gain', per: '+10% scrap', ranks: 5, cost: 80 },
  { id: 'reroll', name: 'Reroll', per: '+1 reroll per run', ranks: 3, cost: 200 },
  { id: 'revive', name: 'Revive', per: 'Come back once with 50% HP', ranks: 1, cost: 800, flat: true },
];
export const pilotCost = (u, rank) => (u.flat ? u.cost : u.cost * rank);

// run modifiers from the chosen ship, its refits and pilot upgrades (percentages add together)
export function runMods(prof) {
  const id = prof && SHIPS[prof.ship] ? prof.ship : 'vanguard', sh = SHIPS[id];
  const pr = (k) => (prof && prof.pilot && prof.pilot[k]) || 0;
  const refit = (prof && prof.ships && prof.ships[id] && prof.ships[id].refit) || 0;
  let hp = pr('hp') * 0.1, dmg = (sh.dmg || 0) + pr('damage') * 0.05, guns = sh.slots[0], bases = sh.slots[1];
  for (let i = 0; i < refit; i++) {
    const R = REFITS[i];
    hp += R.hp || 0; dmg += R.dmg || 0;
    if (R.base) { if (bases < 6) bases++; else hp += 0.1; }
    if (R.gun) { if (guns < 6) guns++; else dmg += 0.1; }
  }
  return {
    ship: id, hp: sh.hp * (1 + hp), dmg, cd: (sh.cd || 0) - pr('rate') * 0.03, move: (sh.speed || 0) + pr('move') * 0.05, size: sh.size,
    armor: pr('armor'), regen: pr('regen') * 0.1, area: pr('area') * 0.05, dur: pr('dur') * 0.1, pickup: (sh.pickup || 0) + pr('magnet') * 0.2,
    xp: (sh.xp || 0) + pr('xp') * 0.04, scrap: (sh.scrap || 0) + pr('scrap') * 0.1, rerolls: pr('reroll'), revive: pr('revive'),
    slots: { gun: guns, base: bases, core: 2 }, start: sh.start, ram: !!sh.ram, dodge: sh.dodge || 0, big: sh.big || 0,
  };
}
