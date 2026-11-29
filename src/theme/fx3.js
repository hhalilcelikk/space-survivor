// Build 3 and 5 theme pieces: the five extra ships, Lancer/Bombard/Spinner, mines, discs, drones, repair kits,
// echo ghosts, and the effects for the rest of the arsenal. Colours come from the shared palette.
import * as THREE from 'three';
import { makeMat } from '../engine/materials.js';
import { part, merge, mirrorX, slab } from '../engine/geo.js';
import { SH } from '../engine/particles.js';
import { col, ring, burst } from '../engine/fxutil.js';
import { CYAN, ICE, ELEC, HOT, AMBER, HEAL, SHIELD, E } from './palette.js';

const TAU = Math.PI * 2, PI = Math.PI;
const glow = (g, o = {}) => part(g, { ...o, mask: [1, 0, 0] });
const acc = (g, o = {}) => part(g, { ...o, mask: [0, 1, 0] });
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const SUN = [2.2, 1.5, 0.45];

export function buildExtra(app, T, LIGHT, refs) {
  // ---------------- ships (nose toward +Z; the game scales them by the ship's size)
  const shipGeos = { vanguard: refs.ship.geometry };
  // Harvester: round hull with collector arms
  {
    const P = [part(cyl(0.72, 0.8, 0.26, 18)), part(new THREE.SphereGeometry(0.36, 16, 8, 0, TAU, 0, PI / 2), { p: [0, 0.12, -0.05], s: [1, 0.7, 1] }),
      glow(new THREE.TorusGeometry(0.62, 0.035, 6, 32), { r: [PI / 2, 0, 0], p: [0, 0.14, 0] })];
    for (const sx of [1, -1]) {
      P.push(part(box(0.14, 0.12, 0.85), { p: [sx * 0.45, 0.02, 0.72], r: [0, sx * 0.25, 0] }));
      P.push(acc(box(0.3, 0.1, 0.16), { p: [sx * 0.62, 0.02, 1.12], r: [0, sx * 0.25, 0] }));
      P.push(glow(cyl(0.11, 0.11, 0.05, 8), { r: [PI / 2, 0, 0], p: [sx * 0.32, 0.05, -0.82] }));
      P.push(part(cyl(0.12, 0.15, 0.35, 8), { r: [PI / 2, 0, 0], p: [sx * 0.32, 0.05, -0.62] }));
    }
    shipGeos.harvester = merge(P);
  }
  // Striker: slim twin-boom dart
  {
    const body = [[0, 1.5], [0.12, 0.7], [0.16, -0.5], [0.1, -0.9], [-0.1, -0.9], [-0.16, -0.5], [-0.12, 0.7]];
    const P = [part(slab(body, 0.18, 0.04)), glow(box(0.08, 0.05, 0.4), { p: [0, 0.15, 0.55] })];
    for (const sx of [1, -1]) {
      P.push(part(cyl(0.09, 0.09, 1.5, 8), { r: [PI / 2, 0, 0], p: [sx * 0.55, 0.02, -0.05] }));
      P.push(part(box(0.5, 0.05, 0.35), { p: [sx * 0.3, 0.0, -0.15] }));
      P.push(acc(box(0.06, 0.2, 0.3), { p: [sx * 0.55, 0.14, -0.65] }));
      P.push(glow(cyl(0.08, 0.08, 0.04, 8), { r: [PI / 2, 0, 0], p: [sx * 0.55, 0.02, -0.8] }));
      P.push(part(box(0.04, 0.04, 0.5), { p: [sx * 0.55, 0.02, 0.85] }));
    }
    shipGeos.striker = merge(P);
  }
  // Bulwark: wide armored hull
  {
    const hullPts = [[-0.55, 0.95], [0.55, 0.95], [1.15, 0.35], [1.2, -0.7], [0.8, -1.0], [-0.8, -1.0], [-1.2, -0.7], [-1.15, 0.35]];
    const P = [part(slab(hullPts, 0.36, 0.06)), part(box(1.1, 0.22, 1.2), { p: [0, 0.27, -0.1] }), glow(box(0.6, 0.06, 0.1), { p: [0, 0.4, 0.45] }),
      acc(box(2.1, 0.12, 0.18), { p: [0, 0.22, 0.75] }), acc(box(0.2, 0.14, 1.4), { p: [0.95, 0.22, -0.15] }), acc(box(0.2, 0.14, 1.4), { p: [-0.95, 0.22, -0.15] })];
    for (const x of [-0.6, 0, 0.6]) { P.push(part(cyl(0.16, 0.2, 0.3, 8), { r: [PI / 2, 0, 0], p: [x, 0.05, -1.08] })); P.push(glow(cyl(0.14, 0.14, 0.05, 8), { r: [PI / 2, 0, 0], p: [x, 0.05, -1.24] })); }
    shipGeos.bulwark = merge(P);
  }
  // Phantom: swept crescent
  {
    const pts = [];
    for (let i = 0; i <= 10; i++) { const a = -1.2 + (i / 10) * 2.4; pts.push([Math.sin(a) * 1.15, Math.cos(a) * 0.9 - 0.35]); }
    for (let i = 10; i >= 0; i--) { const a = -1.0 + (i / 10) * 2.0; pts.push([Math.sin(a) * 0.55, Math.cos(a) * 0.55 - 0.2 + 0.05]); }
    const P = [part(slab(pts, 0.14, 0.03)), part(box(0.24, 0.16, 0.8), { p: [0, 0.12, 0.1] }), glow(box(0.1, 0.04, 0.35), { p: [0, 0.21, 0.3] })];
    for (const sx of [1, -1]) { P.push(glow(box(0.5, 0.03, 0.05), { p: [sx * 0.75, 0.09, -0.08], r: [0, sx * 0.9, 0] })); P.push(glow(cyl(0.07, 0.07, 0.04, 8), { r: [PI / 2, 0, 0], p: [sx * 0.2, 0.08, -0.32] })); }
    shipGeos.phantom = merge(P);
  }
  // Dreadnought: long cruiser with a spine cannon
  {
    const hullPts = [[0, 1.5], [0.3, 1.0], [0.42, 0.0], [0.62, -0.7], [0.5, -1.3], [-0.5, -1.3], [-0.62, -0.7], [-0.42, 0.0], [-0.3, 1.0]];
    const P = [part(slab(hullPts, 0.3, 0.05)), part(box(0.5, 0.3, 1.2), { p: [0, 0.28, -0.45] }), part(box(0.3, 0.22, 0.28), { p: [0, 0.5, -0.75] }), glow(box(0.24, 0.05, 0.06), { p: [0, 0.58, -0.6] }),
      part(cyl(0.09, 0.11, 2.2, 10), { r: [PI / 2, 0, 0], p: [0, 0.48, 0.55] }), glow(cyl(0.1, 0.1, 0.06, 10), { r: [PI / 2, 0, 0], p: [0, 0.48, 1.67] }), acc(box(0.32, 0.06, 0.32), { p: [0, 0.48, 0.2] })];
    for (const x of [-0.42, -0.14, 0.14, 0.42]) { P.push(part(cyl(0.11, 0.13, 0.3, 8), { r: [PI / 2, 0, 0], p: [x, 0.05, -1.38] })); P.push(glow(cyl(0.1, 0.1, 0.05, 8), { r: [PI / 2, 0, 0], p: [x, 0.05, -1.54] })); }
    shipGeos.dreadnought = merge(P);
  }
  let curShip = 'vanguard';
  const setShip = (id) => { curShip = shipGeos[id] ? id : 'vanguard'; refs.ship.geometry = shipGeos[curShip]; for (const gh of ghosts.meshes) gh.geometry = refs.ship.geometry; };

  // ---------------- new enemies
  const enemyMat = makeMat(T, { base: 0x5a2a20, shade: 0x0e0504, accent: 0xffb020, spec: 0.5, specPow: 50, rim: 0xff5a1a, rimStr: 0.3, emis: 0xff7a24, emisStr: 2.1, pulse: 0.25, pattern: 4, patScale: 2.6, ...LIGHT });
  refs.enemyMats.push(enemyMat);
  const lancerGeo = merge([part(slab([[0, 0.7], [0.32, 0.2], [0.42, -0.6], [0.15, -0.85], [-0.15, -0.85], [-0.42, -0.6], [-0.32, 0.2]], 0.26, 0.04)),
    part(cyl(0.06, 0.08, 1.7, 8), { r: [PI / 2, 0, 0], p: [0, 0.2, 1.05] }), glow(cyl(0.08, 0.08, 0.06, 8), { r: [PI / 2, 0, 0], p: [0, 0.2, 1.9] }),
    glow(new THREE.SphereGeometry(0.11, 10, 8), { p: [0, 0.32, 0.15] }), acc(box(0.6, 0.06, 0.12), { p: [0, 0.18, -0.35] })]);
  const bomParts = [part(cyl(0.95, 1.1, 0.42, 6), { flat: true }), part(cyl(0.38, 0.45, 0.9, 10), { r: [0.65, 0, 0], p: [0, 0.6, 0.15] }), glow(new THREE.TorusGeometry(0.38, 0.06, 6, 16), { r: [0.65 + PI / 2, 0, 0], p: [0, 0.95, 0.45] })];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + PI / 6; bomParts.push(acc(box(0.3, 0.16, 0.3), { p: [Math.cos(a) * 1.0, 0.1, Math.sin(a) * 1.0], r: [0, -a, 0] })); }
  const bombardGeo = merge(bomParts);
  const spinParts = [part(cyl(1.05, 1.15, 0.3, 20)), part(cyl(0.45, 0.6, 0.35, 12), { p: [0, 0.3, 0] }), glow(new THREE.SphereGeometry(0.26, 12, 8), { p: [0, 0.48, 0] })];
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; spinParts.push(glow(box(0.22, 0.12, 0.5), { p: [Math.sin(a) * 0.85, 0.12, Math.cos(a) * 0.85], r: [0, a, 0] })); spinParts.push(acc(box(0.14, 0.2, 0.3), { p: [Math.sin(a + 0.78) * 0.9, 0.2, Math.cos(a + 0.78) * 0.9], r: [0, a + 0.78, 0] })); }
  const spinnerGeo = merge(spinParts);

  // ---------------- player-side props
  const propMat = makeMat(T, { base: 0x4a515c, shade: 0x0a0b0e, accent: 0x9aa3ae, spec: 0.8, specPow: 60, rim: 0x5be3ff, rimStr: 0.3, emis: 0x5be3ff, emisStr: 1.6, ...LIGHT });
  const mineParts = [part(new THREE.IcosahedronGeometry(0.3, 0), { flat: true }), glow(new THREE.SphereGeometry(0.13, 10, 8), { p: [0, 0.2, 0] })];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; mineParts.push(acc(new THREE.ConeGeometry(0.05, 0.25, 5), { r: [0, 0, -PI / 2], p: [0.3, 0, 0] })); mineParts[mineParts.length - 1] = acc(new THREE.ConeGeometry(0.05, 0.25, 5), { r: [PI / 2, 0, a], p: [Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32] }); }
  const mineGeo = merge(mineParts);
  const discGeo = merge([part(cyl(0.55, 0.55, 0.08, 20)), glow(new THREE.TorusGeometry(0.55, 0.05, 6, 24), { r: [PI / 2, 0, 0] }), acc(cyl(0.18, 0.18, 0.14, 10))]);
  const droneGeo = merge([part(slab([[0, 0.38], [0.26, -0.22], [0, -0.1], [-0.26, -0.22]], 0.1, 0.02)), glow(cyl(0.05, 0.05, 0.04, 6), { r: [PI / 2, 0, 0], p: [0, 0.02, -0.18] })]);
  const healMat = makeMat(T, { base: 0xd9dde2, shade: 0x2a2f36, accent: 0x2fe07a, spec: 0.9, specPow: 60, rim: 0x7dffb0, rimStr: 0.5, emis: 0x2fe07a, emisStr: 2.2, pulse: 0.5, ...LIGHT });
  const healGeo = merge([part(cyl(0.3, 0.3, 0.5, 14)), acc(cyl(0.32, 0.32, 0.08, 14), { p: [0, 0.27, 0] }), acc(cyl(0.32, 0.32, 0.08, 14), { p: [0, -0.27, 0] }),
    glow(box(0.36, 0.1, 0.12), { p: [0, 0.02, 0.29] }), glow(box(0.12, 0.36, 0.1), { p: [0, 0.02, 0.29] }), glow(box(0.36, 0.1, 0.12), { p: [0, 0.02, -0.29] }), glow(box(0.12, 0.36, 0.1), { p: [0, 0.02, -0.29] })]);

  // ---------------- echo ghosts: translucent copies of your ship
  const ghostMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.55, 0.9), transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false });
  const ghosts = {
    meshes: [0, 1, 2].map(() => { const m = new THREE.Mesh(refs.ship.geometry, ghostMat); m.visible = false; m.renderOrder = 3; app.scene.add(m); return m; }),
    update(s, list) {
      this.meshes.forEach((m, i) => {
        const ec = list[i];
        m.visible = !!(ec && ec.ready);
        if (!m.visible) return;
        m.position.set(ec.x, 0.25, ec.z); m.rotation.set(0, ec.a, 0); m.scale.setScalar(refs.ship.scale.x);
        ghostMat.opacity = 0.26 + 0.06 * Math.sin(s.time.value * 9 + i);
        if (s.vr.next() < 0.3) s.fx.spawn({ x: ec.x + s.vr.range(-0.4, 0.4), y: 0.5, z: ec.z + s.vr.range(-0.4, 0.4), s0: 0.22, s1: 0, life: 0.4, c0: col(CYAN, 0.35), shape: SH.GLOW, soft: 0.7 });
      });
    },
  };

  return {
    shipGeos, setShip, ghosts,
    kinds: {
      lancer: { geo: lancerGeo, mat: enemyMat, cap: 40, scale: 1 },
      bombard: { geo: bombardGeo, mat: enemyMat, cap: 24, scale: 1 },
      spinner: { geo: spinnerGeo, mat: enemyMat, cap: 16, scale: 1 },
      mine: { geo: mineGeo, mat: propMat, cap: 40, scale: 1 },
      discm: { geo: discGeo, mat: propMat, cap: 40, scale: 1 },
      drone: { geo: droneGeo, mat: propMat, cap: 16, scale: 1 },
      heal: { geo: healGeo, mat: healMat, cap: 24, scale: 1 },
    },
  };
}

// ---------------------------------------------------------------- effects
export const vfx3 = {
  flakLaunch(s, x, z) { s.fx.spawn({ x, y: 0.8, z, s0: 0.9, s1: 0.2, life: 0.12, c0: col(ICE, 0.5), shape: SH.STAR4, soft: 0.5, rot: s.vr.range(0, 1) }); },
  shell(s, sh) {
    const f = sh.t / sh.max, x = sh.x0 + (sh.x1 - sh.x0) * f, z = sh.z0 + (sh.z1 - sh.z0) * f, y = 0.6 + Math.sin(f * PI) * (sh.mini ? 1.4 : 3.4), k = sh.mini ? 0.6 : 1;
    s.fx.draw({ x, y, z, s: 0.9 * k, c: col(CYAN, 0.28), shape: SH.GLOW, soft: 0.85 });
    s.fx.draw({ x, y, z, s: 0.34 * k, c: col(ICE, 0.95), shape: SH.DISC, soft: 0.3 });
    if (!sh.mini) s.fx.draw({ x: sh.x1, y: 0.06, z: sh.z1, s: sh.r * 2 * (0.4 + 0.6 * f), c: col(CYAN, 0.25 * f), shape: SH.RING, soft: 0.2, flat: true });
  },
  flakBurst(s, x, z, r, mini) {
    const fx = s.fx;
    fx.spawn({ x, y: 0.8, z, s0: r * 1.3, s1: 0.3, life: 0.1, c0: col(ICE, 0.5), shape: SH.GLOW, soft: 0.7 });
    ring(fx, x, z, 0.3, r * 2.1, 0.28, col(CYAN, 0.55), col(CYAN, 0.2, 0), { soft: 0.25 });
    if (!mini) burst(fx, s.vr, x, z, 10, { min: 4, max: 10, lmin: 0.2, lmax: 0.45, smin: 0.08, smax: 0.14, c0: col(ICE, 0.7), drag: 3, streak: 3, shape: SH.STREAK, soft: 0.4, y: 0.7 });
    fx.spawn({ x, y: 0.05, z, s0: r * 1.3, s1: r * 1.5, life: 0.9, c0: [0, 0, 0, 0.35], c1: [0, 0, 0, 0], shape: SH.GLOW, add: 0, soft: 0.8, flat: true });
  },
  mine(s, m) {
    const t = s.time.value, armed = m.t > 0.35, blink = armed ? (Math.sin(t * 8 + m.ph) > 0.6 ? 1 : 0.25) : 0.15;
    s.fx.draw({ x: m.x, y: 0.42, z: m.z, s: 0.5, c: col(m.vortex ? ELEC : CYAN, 0.6 * blink), shape: SH.GLOW, soft: 0.6 });
    if (m.trig >= 0 && m.vortex) {
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - t * 6, rr = m.pull * ((t * 1.5 + i * 0.1) % 1); s.fx.draw({ x: m.x + Math.cos(a) * rr, y: 0.3, z: m.z + Math.sin(a) * rr, s: 0.14, len: 0.6, dx: Math.sin(a), dz: -Math.cos(a), c: col(ELEC, 0.5), shape: SH.STREAK, soft: 0.5 }); }
      s.fx.draw({ x: m.x, y: 0.05, z: m.z, s: m.pull * 2, c: col(ELEC, 0.14), shape: SH.RING, soft: 0.25, flat: true, rot: t * 2 });
    }
  },
  mineBlast(s, x, z, r, vortex) {
    const fx = s.fx, C = vortex ? ELEC : CYAN;
    fx.spawn({ x, y: 0.8, z, s0: r * 1.5, s1: 0.4, life: 0.12, c0: col(ICE, 0.55), shape: SH.GLOW, soft: 0.7 });
    ring(fx, x, z, 0.4, r * 2.2, 0.3, col(C, 0.6), col(C, 0.25, 0), { soft: 0.25 });
    burst(fx, s.vr, x, z, 12, { min: 4, max: 11, lmin: 0.2, lmax: 0.5, smin: 0.08, smax: 0.15, c0: col(ICE, 0.75), drag: 3, streak: 3, shape: SH.STREAK, soft: 0.4, y: 0.7 });
  },
  disc(s, d) {
    const r = d.rr || d.r;
    s.fx.draw({ x: d.x, y: 0.45, z: d.z, s: r * 2.6, c: col(CYAN, d.comet ? 0.3 : 0.18), shape: SH.GLOW, soft: 0.85 });
    s.fx.draw({ x: d.x, y: 0.47, z: d.z, s: r * 2.1, c: col(ICE, 0.55), shape: SH.RING, soft: 0.2, flat: true, rot: d.spin });
    if (d.comet && d.trail.length > 1) s.rb.stroke(d.trail.map((q) => [q.x, q.z]).concat([[d.x, d.z]]), 0.5 * (r / 0.55), col(CYAN, 0.5), { y: 0.42, core: 0.4, taper: 1 });
  },
  discHit(s, x, z) { burst(s.fx, s.vr, x, z, 5, { min: 4, max: 10, lmin: 0.12, lmax: 0.3, smin: 0.06, smax: 0.12, c0: col(ICE, 0.7), drag: 4, streak: 3, shape: SH.STREAK, soft: 0.4, y: 0.6 }); },
  strikeMark(s, st) {
    const f = st.t / st.max, t = s.time.value;
    s.fx.draw({ x: st.x, y: 0.07, z: st.z, s: st.r * 2 * (1.4 - 0.4 * f), c: col(CYAN, 0.45), shape: SH.RING, soft: 0.15, flat: true, rot: t * 3 });
    s.fx.draw({ x: st.x, y: 0.06, z: st.z, s: st.r * 2 * f, c: col(CYAN, 0.12), shape: SH.DISC, soft: 0.5, flat: true });
    if (f > 0.5) s.fx.draw({ x: st.x, y: 6, z: st.z - 2, s: 0.12 + 0.2 * f, len: 12, dx: 0, dy: 1, dz: 0.33, c: col(ICE, 0.25 * f), shape: SH.STREAK, soft: 0.4 });
  },
  orbitalHit(s, x, z, r, lance) {
    const fx = s.fx;
    fx.spawn({ x, y: 5, z: z - 1.6, s0: 0.9, s1: 0.1, len: 10, dx: 0, dy: 1, dz: 0.33, life: 0.18, c0: col(ICE, 0.9), shape: SH.STREAK, soft: 0.35 });
    fx.spawn({ x, y: 0.7, z, s0: r * 1.8, s1: 0.4, life: 0.14, c0: col(ICE, 0.55), shape: SH.GLOW, soft: 0.7 });
    ring(fx, x, z, 0.3, r * 2.3, 0.3, col(CYAN, 0.6), col(CYAN, 0.2, 0), { soft: 0.25 });
    if (!lance) burst(fx, s.vr, x, z, 8, { min: 3, max: 9, lmin: 0.2, lmax: 0.45, smin: 0.08, smax: 0.14, c0: col(ICE, 0.7), drag: 3, streak: 3, shape: SH.STREAK, soft: 0.4, y: 0.6 });
    fx.spawn({ x, y: 0.05, z, s0: r * 1.2, s1: r * 1.4, life: 1.0, c0: [0, 0, 0, 0.4], c1: [0, 0, 0, 0], shape: SH.GLOW, add: 0, soft: 0.8, flat: true });
  },
  blob(s, b) {
    const f = b.t / b.max, x = b.x0 + (b.x1 - b.x0) * f, z = b.z0 + (b.z1 - b.z0) * f, y = 0.6 + Math.sin(f * PI) * 2.6;
    s.fx.draw({ x, y, z, s: 0.9, c: col(ELEC, 0.3), shape: SH.GLOW, soft: 0.85 });
    s.fx.draw({ x, y, z, s: 0.42, c: col(ICE, 0.9), shape: SH.DISC, soft: 0.35 });
  },
  blobSplash(s, x, z, r) {
    ring(s.fx, x, z, 0.3, r * 1.8, 0.3, col(ELEC, 0.5), null, { soft: 0.3 });
    burst(s.fx, s.vr, x, z, 8, { min: 2, max: 6, lmin: 0.2, lmax: 0.5, smin: 0.1, smax: 0.18, c0: col(ELEC, 0.7), drag: 3, shape: SH.GLOW, soft: 0.6, y: 0.4 });
  },
  ppool(s, q) {
    const f = Math.min(1, q.t / 0.2) * Math.min(1, (q.max - q.t) / 0.5), t = s.time.value, C = q.heal ? SUN : q.burn ? ICE : ELEC;
    s.fx.draw({ x: q.x, y: 0.05, z: q.z, s: q.r * 2.2, c: col(C, 0.16 * f), shape: SH.GLOW, soft: 0.85, flat: true });
    s.fx.draw({ x: q.x, y: 0.06, z: q.z, s: q.r * 1.9, c: col(C, 0.22 * f * (0.8 + 0.2 * Math.sin(t * 7 + q.x))), shape: SH.RING, soft: 0.35, flat: true, rot: t * 0.5 });
    if (s.vr.next() < 0.12) s.fx.spawn({ x: q.x + s.vr.range(-q.r, q.r) * 0.7, y: 0.2, z: q.z + s.vr.range(-q.r, q.r) * 0.7, vy: 1.2, s0: 0.16, s1: 0, life: 0.6, c0: col(C, 0.5), shape: SH.GLOW, soft: 0.6 });
  },
  drone(s, d) { s.fx.draw({ x: d.x, y: 0.5, z: d.z, s: 0.45, c: col(CYAN, 0.35), shape: SH.GLOW, soft: 0.7 }); },
  droneDive(s, x, z) { s.fx.spawn({ x, y: 0.7, z, s0: 1.4, s1: 0.2, life: 0.14, c0: col(ICE, 0.6), shape: SH.STAR4, soft: 0.5, rot: s.vr.range(0, 1) }); ring(s.fx, x, z, 0.2, 2.4, 0.22, col(CYAN, 0.5), null, { soft: 0.3 }); },
  sweepBeam(s, bm, prism) {
    const C = prism ? [1.6, 0.7, 2.2] : CYAN;
    s.rb.stroke([[bm.ax, bm.az], [bm.bx, bm.bz]], bm.w * 2.6, col(C, 0.22), { y: 0.55, core: 0.0 });
    s.rb.stroke([[bm.ax, bm.az], [bm.bx, bm.bz]], bm.w * 0.9, col(ICE, 0.75), { y: 0.56, core: 0.5 });
    s.fx.draw({ x: bm.bx, y: 0.55, z: bm.bz, s: 0.7, c: col(ICE, 0.5), shape: SH.STAR4, soft: 0.5, rot: s.time.value * 6 });
  },
  wakeTrail(s, pts, cfg) {
    const C = cfg.lasso ? [1.1, 0.6, 2.4] : ELEC, now = s.t;
    const line = pts.map((q) => [q.x, q.z]);
    s.rb.stroke(line, cfg.w * 1.8, col(C, 0.16), { y: 0.3, core: 0.0, taper: 1 });
    s.rb.stroke(line, cfg.w * 0.6, col(ICE, 0.45), { y: 0.31, core: 0.4, taper: 1 });
    if (s.vr.next() < 0.4 && pts.length) { const q = pts[s.vr.int(0, pts.length - 1)]; s.fx.spawn({ x: q.x, y: 0.4, z: q.z, vy: 0.8, s0: 0.18, s1: 0, life: 0.4 + 0.2 * (now - q.t), c0: col(C, 0.5), shape: SH.GLOW, soft: 0.6 }); }
  },
  lassoImplode(s, x, z, r) {
    const fx = s.fx;
    fx.spawn({ x, y: 0.9, z, s0: r * 3, s1: 0.5, life: 0.25, c0: col([1.3, 0.8, 2.6], 0.6), shape: SH.GLOW, soft: 0.7 });
    ring(fx, x, z, r * 2.4, 0.4, 0.35, col([1.1, 0.6, 2.4], 0.7), col(ICE, 0.4, 0), { soft: 0.25 });
    ring(fx, x, z, 0.4, r * 2.8, 0.45, col(ICE, 0.5), null, { soft: 0.3 });
  },
  timeBurst(s, x, z, r) {
    ring(s.fx, x, z, 0.3, r * 2.2, 0.4, col([0.9, 0.7, 2.4], 0.6), col(CYAN, 0.2, 0), { soft: 0.25 });
    s.fx.spawn({ x, y: 0.8, z, s0: r * 1.4, s1: 0.3, life: 0.2, c0: col(ICE, 0.45), shape: SH.STAR4, soft: 0.5, rot: 0.4 });
  },
  cryoPulse(s, x, z, r, zero) {
    const fx = s.fx, C = [0.7, 1.6, 2.4];
    ring(fx, x, z, 0.5, r * 2, zero ? 0.5 : 0.4, col(C, zero ? 0.5 : 0.35), col(C, 0.1, 0), { soft: 0.3 });
    for (let i = 0; i < (zero ? 18 : 10); i++) { const a = s.vr.range(0, TAU), d = s.vr.range(0.4, 1) * r; fx.spawn({ x: x + Math.sin(a) * d, y: 0.4, z: z + Math.cos(a) * d, vy: 0.6, s0: 0.22, s1: 0, life: 0.6, c0: col(C, 0.6), shape: SH.DIAMOND, soft: 0.2, rot: s.vr.range(0, TAU) }); }
  },
  shatter(s, x, z) {
    burst(s.fx, s.vr, x, z, 10, { min: 4, max: 11, lmin: 0.25, lmax: 0.5, smin: 0.12, smax: 0.22, c0: col([0.9, 1.8, 2.5], 0.8), drag: 3, shape: SH.DIAMOND, soft: 0.2, y: 0.6 });
    s.fx.spawn({ x, y: 0.7, z, s0: 1.6, s1: 0.2, life: 0.12, c0: col(ICE, 0.5), shape: SH.STAR4, soft: 0.5, rot: s.vr.range(0, 1) });
  },
  healIdle(s, h) {
    const t = s.time.value;
    s.fx.draw({ x: h.x, y: 0.2, z: h.z, s: 1.6 + 0.2 * Math.sin(t * 5 + h.ph), c: col(HEAL, 0.14), shape: SH.GLOW, soft: 0.9, flat: true });
    if (t - (h.ping ?? -9) > 1.1) { h.ping = t; ring(s.fx, h.x, h.z, 0.4, 2.2, 0.5, col(HEAL, 0.45), null, { soft: 0.3 }); }
  },
  healPick(s, x, z) {
    ring(s.fx, x, z, 0.4, 3.2, 0.35, col(HEAL, 0.6), null, { soft: 0.3 });
    for (let i = 0; i < 10; i++) s.fx.spawn({ x: x + s.vr.range(-0.8, 0.8), y: 0.4, z: z + s.vr.range(-0.8, 0.8), vy: 2.2, s0: 0.2, s1: 0, life: 0.6, c0: col(HEAL, 0.7), shape: SH.GLOW, soft: 0.5 });
  },
  revive(s, x, z) {
    s.fx.spawn({ x, y: 1, z, s0: 9, s1: 1, life: 0.35, c0: col(ICE, 0.6), shape: SH.STAR4, soft: 0.6, rot: 0.3 });
    ring(s.fx, x, z, 0.5, 16, 0.7, col(CYAN, 0.7), col(CYAN, 0.2, 0), { soft: 0.3 });
  },
  dodge(s, x, z) { ring(s.fx, x, z, 0.6, 3.2, 0.3, col([0.9, 0.7, 2.4], 0.6), null, { soft: 0.3 }); s.fx.spawn({ x, y: 0.6, z, s0: 1.8, s1: 0.2, life: 0.18, c0: col(ICE, 0.4), shape: SH.GLOW, soft: 0.7 }); },
  dodgeReady(s, x, z) { s.fx.draw({ x, y: 0.4, z, s: 2.4 + 0.15 * Math.sin(s.time.value * 7), c: col([0.9, 0.7, 2.4], 0.12), shape: SH.RING, soft: 0.25, flat: true, rot: s.time.value }); },
  // enemy pieces
  needle(s, b) {
    const l = Math.hypot(b.vx, b.vz) || 1, dx = b.vx / l, dz = b.vz / l;
    s.fx.draw({ x: b.x - dx * 0.6, y: 0.6, z: b.z - dz * 0.6, s: 0.3, len: 2.2, dx, dz, c: col(E.MOLTEN, 0.85), shape: SH.STREAK, soft: 0.4 });
    s.fx.draw({ x: b.x, y: 0.62, z: b.z, s: 0.36, c: col(E.HOT, 0.9), shape: SH.DISC, soft: 0.35 });
  },
  aimLine(s, e, f) {
    const blink = f > 0.65 ? (Math.sin(s.time.value * 40) > 0 ? 1 : 0.4) : 1;
    s.rb.stroke([[e.x, e.z], [e.x + e.dx * 26, e.z + e.dz * 26]], 0.05 + 0.08 * f, col(E.MOLTEN, (0.15 + 0.5 * f) * blink), { y: 0.55 });
  },
  mortarShell(s, m) {
    const f = m.t / m.max, x = m.x0 + (m.x1 - m.x0) * f, z = m.z0 + (m.z1 - m.z0) * f, y = 0.8 + Math.sin(f * PI) * 5;
    s.fx.draw({ x, y, z, s: 0.8, c: col(E.MOLTEN, 0.35), shape: SH.GLOW, soft: 0.8 });
    s.fx.draw({ x, y, z, s: 0.36, c: col(E.HOT, 0.9), shape: SH.DISC, soft: 0.35 });
  },
  enemyBolt(s, x, z) { s.fx.spawn({ x, y: 0.7, z, s0: 1.1, s1: 0.2, life: 0.1, c0: col(E.HOT, 0.5), shape: SH.STAR4, soft: 0.5, rot: s.vr.range(0, 1) }); },
  frozen(s, e) { if (s.vr.next() < 0.15) s.fx.spawn({ x: e.x + s.vr.range(-e.r, e.r), y: 0.6, z: e.z + s.vr.range(-e.r, e.r), vy: 0.4, s0: 0.16, s1: 0, life: 0.5, c0: col([0.9, 1.8, 2.5], 0.5), shape: SH.DIAMOND, soft: 0.2, rot: 0.6 }); },
};
