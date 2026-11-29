// Item art: small 3D models rendered once at startup (with bloom) into image data URLs for the UI.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { makeMat, makeOutlineMat } from './engine/materials.js';
import { part, merge, slab } from './engine/geo.js';

const PI = Math.PI, TAU = PI * 2;
const cyl = (a, b, h, s = 18) => new THREE.CylinderGeometry(a, b, h, s);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const sph = (r, w = 18, h = 14) => new THREE.SphereGeometry(r, w, h);
const tor = (R, r, rs = 8, ts = 28, arc = TAU) => new THREE.TorusGeometry(R, r, rs, ts, arc);
const cone = (r, h, s = 16) => new THREE.ConeGeometry(r, h, s);
const oct = (r) => new THREE.OctahedronGeometry(r, 0);
const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
const caps = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
const tube = (pts, r = 0.03) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.1), 40, r, 6, false);
const helix = (R, len, turns, r) => {
  const pts = [];
  for (let i = 0; i <= turns * 16; i++) { const a = (i / 16) * TAU; pts.push([(-len / 2) + (len * i) / (turns * 16), Math.cos(a) * R, Math.sin(a) * R]); }
  return tube(pts, r);
};
// part helpers: plain, glow (emis), accent, second glow (emis2)
const G = (g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => part(g, { p, r, s });
const GL = (g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => part(g, { p, r, s, mask: [1, 0, 0] });
const AC = (g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => part(g, { p, r, s, mask: [0, 1, 0] });
const G2 = (g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => part(g, { p, r, s, mask: [0, 0, 1] });

const CY = 0x5be3ff, OR = 0xff7a1a, AM = 0xffb020, VI = 0xb46bff;
const missile = (x, y, z, rz, ry = 0) => {
  const out = [];
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, rz));
  const at = (g, mask, dx, dy, dz, rot = [0, 0, 0], s = [1, 1, 1]) => {
    const v = new THREE.Vector3(dx, dy, dz).applyMatrix4(m);
    const e = new THREE.Euler().setFromRotationMatrix(m.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))));
    out.push(part(g, { p: [x + v.x, y + v.y, z + v.z], r: [e.x, e.y, e.z], s, mask }));
  };
  at(cyl(0.075, 0.075, 0.5, 10), [0, 0, 0], 0, 0, 0);
  at(cone(0.075, 0.2, 10), [0, 1, 0], 0, 0.35, 0);
  at(box(0.22, 0.12, 0.02), [0, 0, 0], 0, -0.2, 0);
  at(box(0.02, 0.12, 0.22), [0, 0, 0], 0, -0.2, 0);
  at(sph(0.1, 10, 8), [0, 0, 1], 0, -0.34, 0);
  at(cone(0.07, 0.35, 8), [0, 0, 1], 0, -0.52, 0, [PI, 0, 0]);
  return out;
};
const bolt = [[0.08, 0.5], [-0.2, 0.02], [0.0, 0.02], [-0.1, -0.5], [0.22, 0.06], [0.02, 0.06]];
const coil = (x) => AC(tor(0.21, 0.045, 8, 18), [x, 0, 0], [0, PI / 2, 0]);

// each model: parts + material look; hulls: kind palette, emis/emis2 glow colors
const M = {
  pulse: () => ({ parts: [G(cyl(0.55, 0.62, 0.2, 20), [-0.4, -0.5, 0]), G(box(0.9, 0.42, 0.75), [-0.4, -0.16, 0]), AC(box(0.5, 0.08, 0.48), [-0.45, 0.09, 0]), G(cyl(0.075, 0.075, 1.15, 12), [0.15, -0.12, 0.18], [0, 0, PI / 2]), G(cyl(0.075, 0.075, 1.15, 12), [0.15, -0.12, -0.18], [0, 0, PI / 2]), GL(tor(0.09, 0.028, 6, 16), [0.72, -0.12, 0.18], [0, PI / 2, 0]), GL(tor(0.09, 0.028, 6, 16), [0.72, -0.12, -0.18], [0, PI / 2, 0]), GL(caps(0.06, 0.36), [1.12, -0.12, 0.18], [0, 0, PI / 2]), GL(caps(0.06, 0.36), [1.5, -0.12, -0.18], [0, 0, PI / 2])], emis: CY }),
  scatter: () => ({ parts: [G(box(0.8, 0.45, 0.7), [-0.55, -0.1, 0]), AC(box(0.32, 0.28, 0.5), [-1.05, -0.12, 0]), G(cyl(0.4, 0.2, 0.55, 18), [0.1, -0.1, 0], [0, 0, -PI / 2]), AC(tor(0.4, 0.045, 6, 22), [0.38, -0.1, 0], [0, PI / 2, 0]), ...[-2, -1, 0, 1, 2].map((i) => GL(sph(0.075, 10, 8), [0.85 + Math.abs(i) * 0.1, -0.1 + i * 0.2, i * 0.05]))], emis: 0xbff4ff }),
  seeker: () => ({ zoom: 1.25, parts: [G(box(0.85, 0.75, 0.85), [-0.45, -0.3, 0]), AC(box(0.87, 0.12, 0.87), [-0.45, 0.02, 0]), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, c]) => G2(cyl(0.12, 0.12, 0.05, 12), [-0.02, -0.3 + a * 0.18, c * 0.18], [0, 0, PI / 2])), ...missile(0.35, 0.25, 0.22, -0.85), ...missile(0.75, 0.62, -0.2, -0.95)], emis: CY, emis2: OR }),
  arc: () => ({ parts: [G(cyl(0.45, 0.58, 0.2, 18), [-0.3, -0.75, 0]), G(cyl(0.07, 0.07, 1.1, 10), [-0.3, -0.15, 0]), AC(tor(0.34, 0.05, 8, 20), [-0.3, -0.45, 0], [PI / 2, 0, 0]), AC(tor(0.28, 0.05, 8, 20), [-0.3, -0.2, 0], [PI / 2, 0, 0]), AC(tor(0.22, 0.05, 8, 20), [-0.3, 0.05, 0], [PI / 2, 0, 0]), GL(sph(0.18), [-0.3, 0.45, 0]), GL(tube([[-0.2, 0.5, 0], [0.1, 0.75, 0.05], [0.25, 0.52, 0], [0.55, 0.85, 0.08], [0.72, 0.58, 0], [1.0, 0.8, 0.05]], 0.035))], emis: 0x8fdcff }),
  rail: () => ({ zoom: 1.4, parts: [G(box(1.9, 0.16, 0.2), [0, 0.15, 0]), G(box(1.9, 0.16, 0.2), [0, -0.15, 0]), coil(-0.55), coil(-0.2), coil(0.15), G(box(0.5, 0.42, 0.38), [-1.0, 0, 0]), GL(cyl(0.075, 0.075, 1.3, 10), [1.6, 0, 0], [0, 0, PI / 2]), GL(sph(0.15), [0.95, 0, 0])], emis: CY, rot: -0.55 }),
  nova: () => ({ parts: [G(cyl(0.32, 0.32, 0.5, 18), [-0.6, 0, 0], [0, 0, PI / 2]), ...Array.from({ length: 6 }, (_, i) => G(cyl(0.06, 0.06, 1.0, 10), [0, Math.cos((i / 6) * TAU) * 0.19, Math.sin((i / 6) * TAU) * 0.19], [0, 0, PI / 2])), AC(tor(0.26, 0.05, 8, 20), [0.25, 0, 0], [0, PI / 2, 0]), GL(sph(0.24), [0.8, 0, 0]), GL(box(0.05, 1.0, 0.05), [0.8, 0, 0]), GL(box(0.05, 0.05, 1.0), [0.8, 0, 0]), GL(box(0.7, 0.05, 0.05), [0.8, 0, 0])], emis: CY, rot: -0.4 }),
  hail: () => ({ parts: [...[-0.32, 0, 0.32].map((y) => G(cyl(0.22, 0.12, 0.5, 14), [-0.3, y, 0], [0, 0, -PI / 2])), G(box(0.55, 0.95, 0.5), [-0.75, 0, 0]), AC(box(0.57, 0.1, 0.52), [-0.75, 0.5, 0]), ...Array.from({ length: 12 }, (_, i) => GL(sph(0.065, 10, 8), [0.3 + (i % 4) * 0.22, -0.55 + Math.floor(i / 4) * 0.5 + (i % 4) * 0.06, ((i * 7) % 5 - 2) * 0.08]))], emis: 0xbff4ff }),
  hunter: () => ({ zoom: 1.3, parts: [...missile(-0.5, -0.4, 0, -0.85), ...missile(-0.05, -0.05, 0.35, -0.85), ...missile(-0.05, -0.05, -0.35, -0.85), ...missile(0.4, 0.3, 0.6, -0.85), ...missile(0.4, 0.3, -0.6, -0.85)], emis: CY, emis2: OR }),
  storm: () => ({ parts: [G(cyl(0.4, 0.5, 0.18, 18), [0, -0.85, 0]), G(cyl(0.07, 0.07, 0.8, 10), [0, -0.45, 0]), AC(tor(0.25, 0.05, 8, 20), [0, -0.55, 0], [PI / 2, 0, 0]), AC(tor(0.2, 0.05, 8, 20), [0, -0.33, 0], [PI / 2, 0, 0]), GL(sph(0.16), [0, -0.02, 0]), G(ico(0.5, 1), [0, 0.65, 0], [0, 0, 0], [1.6, 0.45, 1.1]), G(ico(0.38, 1), [0.55, 0.6, 0.1], [0, 0, 0], [1.2, 0.45, 0.9]), G(ico(0.35, 1), [-0.55, 0.62, -0.1], [0, 0, 0], [1.2, 0.4, 0.9]), GL(tube([[0, 0.45, 0], [0.12, 0.2, 0.05], [-0.05, 0.05, 0]], 0.035)), GL(tube([[0.55, 0.45, 0.1], [0.7, 0.05, 0.1], [0.5, -0.2, 0.1], [0.75, -0.55, 0.1]], 0.03)), GL(tube([[-0.55, 0.45, -0.1], [-0.72, 0.1, -0.1], [-0.5, -0.15, -0.1], [-0.78, -0.5, -0.1]], 0.03))], emis: 0x9fe4ff, base: 0x6a6f7a }),
  tachyon: () => ({ zoom: 1.35, parts: [G(box(1.3, 0.16, 0.2), [0, 0.15, 0]), G(box(1.3, 0.16, 0.2), [0, -0.15, 0]), G(box(0.4, 0.45, 0.42), [0, 0, 0]), AC(box(0.42, 0.1, 0.44), [0, 0.25, 0]), coil(-0.4), coil(0.4), GL(cyl(0.06, 0.06, 0.9, 10), [1.1, 0, 0], [0, 0, PI / 2]), G2(cyl(0.06, 0.06, 0.9, 10), [-1.1, 0, 0], [0, 0, PI / 2]), GL(sph(0.12), [0.68, 0, 0]), G2(sph(0.12), [-0.68, 0, 0])], emis: CY, emis2: OR, rot: -0.5 }),
  halo: () => ({ parts: [G(sph(0.34, 24, 18)), AC(tor(0.5, 0.045, 8, 32), [0, 0, 0], [PI / 2, 0, 0]), GL(sph(0.16), [0, 0.34, 0])], emis: CY, shell: 0.95 }),
  aegis: () => ({ parts: [G(sph(0.3, 24, 18), [0, -0.05, 0]), GL(slab([[0, 0.55], [0.42, 0.38], [0.38, -0.1], [0, -0.6], [-0.38, -0.1], [-0.42, 0.38]], 0.06), [0, 0, 0.7], [-PI / 2, 0, 0], [1.05, 1, 1.05]), AC(slab([[0, 0.45], [0.34, 0.3], [0.3, -0.08], [0, -0.48], [-0.3, -0.08], [-0.34, 0.3]], 0.1), [0, 0, 0.74], [-PI / 2, 0, 0])], emis: CY, shell: 1.0, accent: 0x9fe8ff }),
  gravity: () => ({ parts: [G(sph(0.42, 24, 18)), AC(tor(0.78, 0.03, 6, 40), [0, 0, 0], [PI / 2 - 0.35, 0, 0.2]), ...[0, 2.1, 4.2].map((a, i) => G2(ico(0.13 + i * 0.02, 0), [Math.cos(a) * 0.82, Math.sin(a) * 0.25, Math.sin(a) * 0.78])), ...[0.4, 2.5, 4.6].map((a) => GL(sph(0.04, 8, 6), [Math.cos(a) * 0.8, Math.sin(a) * 0.24, Math.sin(a) * 0.77]))], emis: VI, emis2: OR, base: 0x2a2630, pattern: 2, patColor: VI }),
  horizon: () => ({ parts: [G(sph(0.36, 24, 18)), G2(new THREE.RingGeometry(0.5, 1.15, 56, 2), [0, 0, 0], [-PI / 2 + 0.35, 0, 0.15]), GL(tor(0.44, 0.03, 6, 40), [0, 0, 0], [-PI / 2 + 0.35, 0, 0.15])], emis: 0xffd9a0, emis2: 0x5a2208, base: 0x000000, shade: 0x000000, spec: 0, rimStr: 0.0 }),
  over: () => ({ parts: [G(cyl(0.38, 0.38, 0.95, 22)), AC(cyl(0.41, 0.41, 0.13, 22), [0, 0.5, 0]), AC(cyl(0.41, 0.41, 0.13, 22), [0, -0.5, 0]), G(cyl(0.13, 0.13, 0.16, 12), [0, 0.64, 0]), GL(slab(bolt, 0.06), [0, 0, 0.36], [-PI / 2, 0, 0], [1.1, 1, 1.1])], emis: CY, accent: AM }),
  splitter: () => ({ zoom: 1.3, parts: [G(cyl(0.48, 0.48, 0.8, 3), [0, 0, 0], [PI / 2, 0, PI / 2]), GL(cyl(0.04, 0.04, 0.9, 8), [-0.85, 0, 0], [0, 0, PI / 2]), ...[-0.45, 0, 0.45].map((a) => GL(cyl(0.035, 0.035, 0.9, 8), [0.75, Math.sin(a) * 0.45, 0], [0, 0, PI / 2 + a]))], emis: CY, base: 0x6fc4cf, shade: 0x0d2c33, spec: 1.2, specPow: 90, rimStr: 0.7 }),
  uplink: () => ({ parts: [G(cyl(0.06, 0.09, 0.9, 10), [0, -0.45, 0]), G(cyl(0.35, 0.45, 0.12, 16), [0, -0.9, 0]), G(new THREE.SphereGeometry(0.62, 24, 10, 0, TAU, 0, 1.0), [0, 0.0, 0], [-0.9, 0, 0.5], [1, 0.55, 1]), AC(cone(0.06, 0.4, 10), [0.12, 0.22, 0.14], [-0.9, 0, 0.5]), GL(tor(0.2, 0.022, 6, 24), [0.55, 0.55, 0.5], [0, 0.6, 0]), GL(box(0.02, 0.46, 0.02), [0.55, 0.55, 0.5]), GL(box(0.46, 0.02, 0.02), [0.55, 0.55, 0.5], [0, 0.6, 0])], emis: OR, accent: AM }),
  chrono: () => ({ parts: [AC(cyl(0.46, 0.46, 0.09, 18), [0, 0.58, 0]), AC(cyl(0.46, 0.46, 0.09, 18), [0, -0.58, 0]), ...[0, 1, 2, 3].map((i) => G(cyl(0.035, 0.035, 1.1, 8), [Math.cos((i / 4) * TAU + 0.78) * 0.38, 0, Math.sin((i / 4) * TAU + 0.78) * 0.38])), G(cone(0.33, 0.5, 18), [0, 0.27, 0], [PI, 0, 0]), G(cone(0.33, 0.5, 18), [0, -0.27, 0]), GL(cone(0.22, 0.25, 18), [0, -0.4, 0]), GL(cyl(0.02, 0.02, 0.4, 6), [0, -0.05, 0])], emis: AM, base: 0x8e8a86, accent: AM, rimStr: 0.6 }),
  velocity: () => ({ zoom: 1.35, parts: [G(cyl(0.1, 0.1, 1.7, 12), [0, 0, 0], [0, 0, PI / 2]), AC(helix(0.24, 1.2, 6, 0.04)), G(box(0.3, 0.42, 0.42), [-0.95, 0, 0]), GL(slab([[0, 0.3], [0.3, 0], [0, -0.3], [-0.12, -0.3], [0.18, 0], [-0.12, 0.3]], 0.05), [1.05, 0, 0], [PI / 2, 0, 0]), GL(slab([[0, 0.3], [0.3, 0], [0, -0.3], [-0.12, -0.3], [0.18, 0], [-0.12, 0.3]], 0.05), [1.4, 0, 0], [PI / 2, 0, 0])], emis: CY, accent: 0xd9782b, rot: -0.45 }),
  field: () => ({ parts: [G(cyl(0.5, 0.62, 0.18, 22), [0, -0.7, 0]), AC(new THREE.SphereGeometry(0.24, 16, 8, 0, TAU, 0, PI / 2), [0, -0.61, 0]), GL(tor(0.36, 0.018, 6, 40), [0, -0.3, 0], [PI / 2, 0, 0]), GL(tor(0.62, 0.018, 6, 48), [0, 0.02, 0], [PI / 2, 0, 0]), GL(tor(0.88, 0.018, 6, 56), [0, 0.34, 0], [PI / 2, 0, 0])], emis: 0xd88a1a, accent: AM }),
  tractor: () => ({ parts: [G(tor(0.42, 0.17, 12, 28, PI), [0, 0.2, 0], [0, 0, 0]), G(box(0.34, 0.5, 0.34), [0.42, -0.25, 0]), G(box(0.34, 0.5, 0.34), [-0.42, -0.25, 0]), AC(box(0.36, 0.18, 0.36), [0.42, -0.58, 0]), AC(box(0.36, 0.18, 0.36), [-0.42, -0.58, 0]), ...[[-0.15, -0.9], [0.18, -1.05], [0, -0.78]].map(([x, y]) => GL(oct(0.07), [x, y, 0.1]))], emis: CY, base: 0xa03a2a, accent: 0xd8d4cf, rot: 0.3 }),
  thrusters: () => ({ parts: [G(cyl(0.32, 0.32, 0.6, 18), [-0.45, 0, 0], [0, 0, PI / 2]), AC(tor(0.32, 0.05, 8, 22), [-0.15, 0, 0], [0, PI / 2, 0]), G(cyl(0.45, 0.28, 0.42, 22), [0.05, 0, 0], [0, 0, -PI / 2]), GL(cone(0.33, 0.95, 18), [0.72, 0, 0], [0, 0, -PI / 2]), G2(cone(0.18, 0.6, 12), [0.55, 0, 0], [0, 0, -PI / 2])], emis: 0x4aa8ff, emis2: 0xe8fbff, rot: -0.6 }),
  cool: () => ({ parts: [G(caps(0.3, 0.6), [0, 0, 0]), AC(tor(0.32, 0.05, 8, 18, PI), [0.32, 0.05, 0], [0, 0, -PI / 2]), AC(cyl(0.32, 0.32, 0.08, 18), [0, 0.25, 0]), AC(cyl(0.32, 0.32, 0.08, 18), [0, -0.25, 0]), ...[[-0.45, 0.45, 0.1, 0.14], [0.55, -0.4, 0.2, 0.11], [-0.35, -0.55, 0.25, 0.1], [0.45, 0.55, -0.1, 0.09]].map(([x, y, z, r]) => GL(oct(r), [x, y, z], [0.3, 0.5, 0], [0.7, 1.5, 0.7]))], emis: 0x9ff2ff, accent: 0x4a9fd0, base: 0xa9b2bd }),
  nanite: () => ({ parts: [G(cyl(0.3, 0.3, 0.85, 20)), AC(cyl(0.33, 0.33, 0.1, 20), [0, 0.45, 0]), AC(cyl(0.33, 0.33, 0.1, 20), [0, -0.45, 0]), GL(box(0.14, 0.5, 0.03), [0, 0, 0.3]), ...Array.from({ length: 16 }, (_, i) => { const a = i * 0.9, r = 0.55 + (i % 3) * 0.12; return GL(sph(0.035 + (i % 2) * 0.015, 8, 6), [Math.cos(a) * r, -0.5 + i * 0.07, Math.sin(a) * r]); })], emis: 0x7dffc6, accent: AM }),
  hull: () => ({ parts: [G(cyl(0.78, 0.78, 0.26, 6), [0, 0, 0], [0.5, 0, 0]), AC(cyl(0.52, 0.52, 0.08, 6), [0, 0.15, 0.08], [0.5, 0, 0]), ...Array.from({ length: 6 }, (_, i) => G(sph(0.045, 8, 6), [Math.cos((i / 6) * TAU) * 0.66, 0.16 + Math.sin((i / 6) * TAU) * 0.66 * Math.sin(0.5), Math.sin((i / 6) * TAU) * 0.66 * Math.cos(0.5)])), GL(tor(0.22, 0.025, 6, 24), [0, 0.22, 0.1], [0.5 + PI / 2, 0, 0])], emis: CY, accent: AM, pattern: 4, patScale: 3 }),
  ablative: () => ({ parts: [G(box(1.25, 0.13, 0.82), [0, -0.38, 0], [0.12, 0, 0.05]), G(box(1.15, 0.13, 0.76), [0.06, -0.08, 0.05], [0.18, 0, -0.06]), G(box(1.05, 0.13, 0.7), [-0.04, 0.22, 0.1], [0.24, 0, 0.04]), AC(box(1.27, 0.05, 0.05), [0, -0.36, 0.42], [0.12, 0, 0.05]), AC(box(1.17, 0.05, 0.05), [0.06, -0.04, 0.44], [0.18, 0, -0.06]), AC(box(1.07, 0.05, 0.05), [-0.04, 0.28, 0.45], [0.24, 0, 0.04])], emis: AM, accent: AM, pattern: 4, patScale: 2.6 }),
  // ---- build 3 arsenal
  flak: () => ({ parts: [G(cyl(0.5, 0.62, 0.22, 18), [-0.25, -0.62, 0]), G(box(0.75, 0.36, 0.62), [-0.25, -0.36, 0]), AC(box(0.77, 0.08, 0.64), [-0.25, -0.15, 0]), G(cyl(0.2, 0.25, 0.95, 16), [0.05, 0.08, 0], [0, 0, -0.75]), AC(cyl(0.28, 0.28, 0.14, 16), [0.36, 0.4, 0], [0, 0, -0.75]),
    GL(sph(0.15), [0.72, 0.82, 0]), ...[[1.0, 1.02, 0.1], [0.58, 1.12, -0.1], [0.98, 0.66, -0.12], [0.86, 1.16, 0.18]].map(([x, y, z]) => GL(oct(0.06), [x, y, z]))], emis: CY, accent: OR }),
  mines: () => ({ parts: [G(sph(0.42, 22, 16)), ...[[0, 0, 0], [PI, 0, 0], [0, 0, PI / 2], [0, 0, -PI / 2], [PI / 2, 0, 0], [-PI / 2, 0, 0]].map((r) => { const v = new THREE.Vector3(0, 0.5, 0).applyEuler(new THREE.Euler(...r)); return AC(cone(0.08, 0.26, 8), [v.x, v.y, v.z], r); }),
    GL(tor(0.43, 0.03, 6, 32), [0, 0, 0], [PI / 2, 0, 0]), GL(sph(0.1), [0, 0, 0.4]), G(sph(0.22, 14, 10), [-0.75, -0.45, -0.35]), GL(tor(0.23, 0.02, 6, 24), [-0.75, -0.45, -0.35], [PI / 2, 0, 0])], emis: CY, accent: OR, zoom: 1.15 }),
  disc: () => ({ parts: [G(cyl(0.62, 0.62, 0.08, 36), [0, 0, 0], [0.5, 0, 0.3]), GL(tor(0.62, 0.035, 6, 48), [0, 0, 0], [0.5 + PI / 2, 0, 0.3]), AC(cyl(0.2, 0.2, 0.14, 18), [0, 0, 0], [0.5, 0, 0.3]), GL(cyl(0.08, 0.08, 0.16, 12), [0, 0, 0], [0.5, 0, 0.3]),
    ...[0, 2.1, 4.2].map((a) => AC(box(0.18, 0.1, 0.06), [Math.cos(a) * 0.45, Math.sin(a) * 0.45 * Math.cos(0.5) * 0.4, Math.sin(a) * 0.4], [0.5, a, 0.3]))], emis: CY, accent: OR }),
  orbital: () => ({ parts: [G(box(0.36, 0.3, 0.36), [0, 0.75, 0]), AC(box(0.62, 0.03, 0.32), [0.52, 0.78, 0]), AC(box(0.62, 0.03, 0.32), [-0.52, 0.78, 0]), G(cone(0.16, 0.18, 14), [0, 0.52, 0], [PI, 0, 0]),
    GL(cyl(0.045, 0.06, 1.15, 10), [0, -0.03, 0]), GL(tor(0.38, 0.03, 6, 32), [0, -0.66, 0], [PI / 2, 0, 0]), GL(tor(0.2, 0.025, 6, 24), [0, -0.66, 0], [PI / 2, 0, 0]), GL(sph(0.11), [0, -0.64, 0])], emis: CY, accent: AM }),
  plasma: () => ({ parts: [G(sph(0.42, 20, 14), [-0.45, -0.25, 0], [0, 0, 0], [1.25, 0.85, 1]), AC(cyl(0.44, 0.44, 0.1, 18), [-0.45, -0.25, 0], [PI / 2, 0, 0]), G(cyl(0.12, 0.15, 0.6, 12), [0.1, 0.05, 0], [0, 0, -1.0]),
    G2(sph(0.2, 16, 12), [0.6, 0.55, 0]), G2(sph(0.08, 10, 8), [0.45, 0.42, 0.05]), AC(cyl(0.48, 0.48, 0.03, 28), [0.55, -0.72, 0.1]), GL(tor(0.48, 0.025, 6, 32), [0.55, -0.7, 0.1], [PI / 2, 0, 0])], emis: 0x9ff2ff, emis2: 0x7dffd0, accent: 0x2a7a70, es: 0.55 }),
  drones: () => ({ zoom: 1.45, parts: [...[[0.42, 0.2, 0, 1.1], [-0.3, 0, 0.5, 0.85], [-0.3, 0, -0.5, 0.85]].flatMap(([x, y, z, k]) => [G(cone(0.13 * k, 0.48 * k, 4), [x, y, z], [0, 0, -PI / 2]), AC(box(0.12 * k, 0.03 * k, 0.5 * k), [x - 0.08 * k, y, z]), GL(sph(0.06 * k, 8, 6), [x - 0.26 * k, y, z])])], emis: CY, accent: OR }),
  sweeper: () => ({ parts: [G(cyl(0.38, 0.48, 0.24, 18), [-0.35, -0.5, 0]), G(sph(0.26, 18, 12), [-0.35, -0.22, 0]), AC(box(0.3, 0.1, 0.12), [-0.1, -0.2, 0]), GL(box(1.35, 0.06, 0.06), [0.72, -0.2, 0]), GL(sph(0.07, 8, 6), [1.4, -0.2, 0]),
    GL(tor(1.05, 0.016, 6, 40, PI * 0.5), [-0.35, -0.2, 0], [PI / 2, 0, 0.2])], emis: CY, accent: OR }),
  starburst: () => ({ es: 0.7, parts: [G(cyl(0.45, 0.55, 0.2, 18), [-0.55, -0.75, 0]), G(box(0.6, 0.3, 0.5), [-0.55, -0.52, 0]), G(cyl(0.18, 0.22, 0.7, 16), [-0.32, -0.2, 0], [0, 0, -0.7]), GL(sph(0.2), [0.35, 0.45, 0]),
    ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU; return GL(oct(0.09), [0.35 + Math.cos(a) * 0.52, 0.45 + Math.sin(a) * 0.52, 0]); }), ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU + 0.5; return G2(box(0.02, 0.3, 0.02), [0.35 + Math.cos(a) * 0.32, 0.45 + Math.sin(a) * 0.32, 0], [0, 0, a - PI / 2]); })], emis: CY, emis2: 0xffd27a, accent: OR }),
  vortex: () => ({ parts: [G(sph(0.38, 22, 16)), ...[[0, 0, 0], [PI, 0, 0], [0, 0, PI / 2], [0, 0, -PI / 2]].map((r) => { const v = new THREE.Vector3(0, 0.46, 0).applyEuler(new THREE.Euler(...r)); return AC(cone(0.07, 0.22, 8), [v.x, v.y, v.z], r); }),
    G2(tor(0.62, 0.03, 6, 40), [0, 0, 0], [PI / 2 - 0.3, 0.2, 0]), G2(tor(0.82, 0.022, 6, 44), [0, 0, 0], [PI / 2 + 0.25, -0.3, 0]), GL(sph(0.12), [0, 0, 0.36])], emis: CY, emis2: VI, accent: OR }),
  comet: () => ({ es: 0.7, parts: [G(cyl(0.48, 0.48, 0.08, 32), [0.35, 0.2, 0], [0.5, 0, 0.3]), GL(tor(0.48, 0.04, 6, 40), [0.35, 0.2, 0], [0.5 + PI / 2, 0, 0.3]), AC(cyl(0.16, 0.16, 0.12, 16), [0.35, 0.2, 0], [0.5, 0, 0.3]),
    G2(cone(0.4, 1.5, 20), [-0.6, -0.25, 0], [0, 0, PI / 2 + 0.45], [1, 1, 0.25])], emis: CY, emis2: 0xffb070, accent: OR }),
  skylance: () => ({ parts: [G(box(0.3, 0.26, 0.3), [0, 0.82, 0]), AC(box(0.5, 0.03, 0.26), [0.42, 0.84, 0]), AC(box(0.5, 0.03, 0.26), [-0.42, 0.84, 0]),
    ...[[-0.45, -0.1], [0, 0.2], [0.45, -0.05]].flatMap(([x, z]) => [GL(cyl(0.035, 0.05, 1.3, 8), [x * 0.7, 0.0, z], [z * 0.3, 0, -x * 0.35]), GL(tor(0.2, 0.025, 6, 24), [x * 1.15, -0.66, z], [PI / 2, 0, 0])])], emis: CY, accent: AM }),
  solar: () => ({ parts: [GL(sph(0.26, 20, 14), [0, 0.22, 0]), G(sph(0.3, 20, 14), [0, 0.22, 0.02], [0, 0, 0], [1, 1, 0.6]), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return G2(cone(0.07, 0.3, 6), [Math.cos(a) * 0.45, 0.22 + Math.sin(a) * 0.45, 0], [0, 0, a - PI / 2]); }),
    AC(cyl(0.7, 0.7, 0.03, 32), [0, -0.62, 0]), G2(tor(0.7, 0.03, 6, 40), [0, -0.6, 0], [PI / 2, 0, 0]), G2(tor(0.42, 0.02, 6, 32), [0, -0.6, 0], [PI / 2, 0, 0])], emis: 0xffb050, emis2: 0xff7a1a, accent: 0x8a3a10, base: 0x3a2a20, es: 0.5 }),
  carrier: () => ({ zoom: 1.3, parts: [G(box(1.3, 0.24, 0.48), [0, -0.3, 0]), AC(box(1.32, 0.04, 0.3), [0, -0.16, 0]), G(box(0.3, 0.3, 0.2), [-0.3, -0.02, 0.12]), GL(sph(0.07, 8, 6), [-0.68, -0.3, 0.15]), GL(sph(0.07, 8, 6), [-0.68, -0.3, -0.15]),
    ...[[0.5, 0.35, 0.45], [0.05, 0.45, -0.5], [-0.45, 0.4, 0.4], [0.75, 0.15, -0.35]].flatMap(([x, y, z]) => [G(cone(0.07, 0.26, 4), [x, y, z], [0, 0, -PI / 2]), GL(sph(0.035, 6, 5), [x - 0.14, y, z])])], emis: CY, accent: OR }),
  prism: () => ({ parts: [G(cyl(0.38, 0.38, 0.75, 3), [0, 0, 0], [0, 0.3, 0]), AC(cyl(0.41, 0.41, 0.06, 3), [0, 0.4, 0], [0, 0.3, 0]), GL(box(1.0, 0.05, 0.05), [0.75, 0.05, 0.1], [0, -0.3, 0.15]), G2(box(0.9, 0.05, 0.05), [-0.55, 0.15, 0.45], [0, 0.9, -0.2]), GL(box(0.8, 0.05, 0.05), [-0.2, -0.1, -0.7], [0, -1.6, 0.1])],
    emis: CY, emis2: 0xff9a3a, base: 0x9fdce6, shade: 0x0d2c33, spec: 1.4, specPow: 90 }),
  wake: () => ({ parts: [G(cyl(0.3, 0.38, 0.5, 18), [-0.7, 0.35, 0], [0, 0, PI / 2 + 0.4]), AC(tor(0.33, 0.05, 8, 22), [-0.47, 0.25, 0], [0, PI / 2, -0.4]), GL(tube([[-0.4, 0.22, 0], [0.0, 0.05, 0.25], [0.45, -0.25, -0.1], [0.8, -0.5, 0.25], [1.1, -0.85, 0]], 0.09)),
    G2(tube([[-0.4, 0.22, 0], [0.05, 0.0, 0.32], [0.5, -0.3, -0.05], [0.9, -0.6, 0.3]], 0.03))], emis: CY, emis2: 0xe8fbff, accent: CY, zoom: 1.25 }),
  echo: () => ({ zoom: 1.25, parts: [G(slab([[0, 0.55], [0.38, -0.4], [0, -0.22], [-0.38, -0.4]], 0.12), [0.45, 0.25, 0], [-PI / 2, 0, -0.9]), AC(slab([[0, 0.3], [0.12, -0.05], [-0.12, -0.05]], 0.14), [0.45, 0.26, 0], [-PI / 2, 0, -0.9]),
    GL(slab([[0, 0.55], [0.38, -0.4], [0, -0.22], [-0.38, -0.4]], 0.04), [-0.15, -0.05, 0.1], [-PI / 2, 0, -0.9], [0.9, 1, 0.9]), G2(slab([[0, 0.55], [0.38, -0.4], [0, -0.22], [-0.38, -0.4]], 0.03), [-0.7, -0.32, 0.2], [-PI / 2, 0, -0.9], [0.8, 1, 0.8])], emis: CY, emis2: 0x2f7d99, accent: AM }),
  cryo: () => ({ parts: [...[[0, 0.1, 0, 0.3, 1.9], [0.32, -0.12, 0.12, 0.2, 1.4], [-0.3, -0.15, -0.05, 0.22, 1.5], [0.12, -0.3, -0.3, 0.16, 1.2]].map(([x, y, z, r, k], i) => G(oct(r), [x, y, z], [0.15 * i, 0.4 * i, 0.12 * (i - 1)], [0.75, k, 0.75])), GL(oct(0.11), [0, 0.1, 0], [0, 0, 0], [0.75, 1.9, 0.75]),
    GL(tor(0.62, 0.02, 6, 40), [0, -0.45, 0], [PI / 2, 0, 0])], emis: 0xbff4ff, base: 0x9fd8ee, shade: 0x143044, spec: 1.5, specPow: 80, rimStr: 0.9, es: 0.7 }),
  lasso: () => ({ zoom: 1.25, parts: [GL(tube([[-0.9, -0.5, 0], [-0.3, -0.2, 0.2], [0.4, -0.45, 0.4], [0.75, 0.05, 0.1], [0.4, 0.55, -0.2], [-0.2, 0.45, -0.3], [-0.45, -0.05, 0.1], [0.1, -0.15, 0.35], [0.5, -0.42, 0.42]], 0.06)), G2(sph(0.22, 16, 12), [0.1, 0.12, 0]), G(cyl(0.2, 0.26, 0.36, 14), [-1.0, -0.55, 0], [0, 0, PI / 2 + 0.4])], emis: CY, emis2: VI, es: 0.6 }),
  paradox: () => ({ zoom: 1.2, parts: [GL(sph(0.14, 16, 12)), G2(tor(0.26, 0.02, 6, 30), [0, 0, 0], [PI / 2, 0, 0]), ...[0, 1, 2, 3].map((i) => { const a = (i / 4) * TAU + 0.4; return (i ? G2 : G)(slab([[0, 0.5], [0.34, -0.36], [0, -0.2], [-0.34, -0.36]], i ? 0.04 : 0.12), [Math.cos(a) * 0.78, 0, Math.sin(a) * 0.78], [0, -a, 0]); }),
    AC(slab([[0, 0.26], [0.1, -0.04], [-0.1, -0.04]], 0.14), [Math.cos(0.4) * 0.78, 0.01, Math.sin(0.4) * 0.78], [0, -0.4, 0])], emis: 0xe8fbff, emis2: 0x3a9cc0, accent: AM, es: 0.6 }),
  zero: () => ({ parts: [G(oct(0.38), [0, 0.15, 0], [0, 0.3, 0], [0.8, 2.0, 0.8]), GL(oct(0.16), [0, 0.15, 0], [0, 0.3, 0], [0.8, 2.0, 0.8]), ...[[0.55, -0.25, 0.15], [-0.55, -0.2, -0.1], [0.2, -0.45, -0.45], [-0.15, 0.75, 0.35]].map(([x, y, z], i) => G(oct(0.12 + (i % 2) * 0.04), [x, y, z], [i, i * 0.7, 0], [0.7, 1.3, 0.7])),
    ...[0, PI / 3, -PI / 3].map((a) => G2(box(1.6, 0.025, 0.025), [0, 0.1, 0.3], [0, 0, a]))], emis: 0xdffaff, emis2: 0x7fd8ff, base: 0xbfe6f5, shade: 0x1a3a50, spec: 1.6, specPow: 90, rimStr: 1.0, es: 0.55 }),
};

const KIND = { gun: [1.0, 0.45, 0.12], core: [0.2, 0.75, 1.0], base: [1.0, 0.68, 0.15], evo: [0.3, 0.85, 1.0] };
const BACK_F = /* glsl */ `
uniform vec3 uC; varying vec2 vUv;
void main(){
  vec2 p = vUv - 0.5; float r = length(p * vec2(1.0, 1.1));
  vec3 c = mix(vec3(0.03, 0.026, 0.024), vec3(0.004, 0.0035, 0.004), smoothstep(0.0, 0.62, r));
  c += uC * 0.075 * exp(-r * r * 7.0);
  gl_FragColor = vec4(c, 1.0);
}`;
// Ink Nova: flat navy card with a halftone dot field and a solid disc in the kind colour
const INK_BACK_F = /* glsl */ `
uniform vec3 uC; varying vec2 vUv;
void main(){
  vec2 p = vUv - 0.5; float r = length(p * vec2(1.0, 1.1));
  vec3 c = vec3(0.10, 0.14, 0.27);
  vec2 g = fract(vUv * 26.0) - 0.5; float dotR = 0.18 + 0.22 * smoothstep(0.62, 0.1, r);
  c = mix(c, vec3(0.16, 0.21, 0.40), step(length(g), dotR) * 0.8);
  c = mix(c, uC * 0.55, step(r, 0.3));
  c = mix(c, vec3(0.05, 0.04, 0.08), step(abs(r - 0.3), 0.012));
  gl_FragColor = vec4(c, 1.0);
}`;
const SHADOW_F = /* glsl */ `
varying vec2 vUv;
void main(){ float r = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(0.0, 0.0, 0.0, 0.62 * (1.0 - smoothstep(0.15, 1.0, r))); }`;
const RIM_F = /* glsl */ `
uniform vec3 uC; varying vec2 vUv;
void main(){ float r = length(vUv - 0.5) * 2.0; float a = exp(-pow((r - 0.86) * 9.0, 2.0)); gl_FragColor = vec4(uC * a * 0.22, a * 0.25); }`;
const VQ = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

export function renderIcons(ITEMS, size = 128, ships = null, ink = false) {
  const out = {};
  let renderer;
  try {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(1); renderer.setSize(size, size, false);
    renderer.toneMapping = ink ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
    cam.position.set(2.5, 2.1, 3.3); cam.lookAt(0, 0, 0);
    const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, samples: 4 });
    const comp = new EffectComposer(renderer, rt);
    comp.setPixelRatio(1); comp.setSize(size, size);
    comp.addPass(new RenderPass(scene, cam));
    if (!ink) {
      const bloom = new UnrealBloomPass(new THREE.Vector2(size, size), 0.75, 0, 0.95);
      bloom.compositeMaterial.uniforms.bloomFactors.value = [1.0, 0.3, 0.05, 0.0, 0.0]; // keep the glow local at icon size
      comp.addPass(bloom);
    }
    comp.addPass(new OutputPass());
    const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Vector3() } }, vertexShader: VQ, fragmentShader: ink ? INK_BACK_F : BACK_F, depthWrite: false }));
    back.position.set(-3.2, -2.7, -4.2); back.lookAt(cam.position); back.renderOrder = -10;
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.ShaderMaterial({ vertexShader: VQ, fragmentShader: SHADOW_F, transparent: true, depthWrite: false }));
    shadow.renderOrder = -5;
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.ShaderMaterial({ uniforms: { uC: back.material.uniforms.uC }, vertexShader: VQ, fragmentShader: RIM_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    rim.renderOrder = -4;
    scene.add(back, shadow, rim);
    const T = { value: 1.3 };
    const shared = {
      uLightDir: { value: new THREE.Vector3(-0.35, 0.9, 0.55).normalize() }, uFill: { value: new THREE.Color(0x18304c) }, uFillDir: { value: new THREE.Vector3(0.8, 0.2, -0.5).normalize() },
      uKey: { value: new THREE.Color(1, 0.97, 0.92) }, uFogCol: { value: new THREE.Color(0, 0, 0) }, uFogD: { value: new THREE.Vector2(1e5, 2e5) },
    };
    const jobs = [];
    for (const [id, it] of Object.entries(ITEMS)) if (M[id]) jobs.push({ key: id, it, def: M[id]() });
    if (ships) for (const [id, geo] of Object.entries(ships)) jobs.push({ key: 'ship-' + id, it: { kind: 'ship' }, def: { geo, ship: true, rot: 2.45, zoom: 1.25 } });
    const INKC = { gun: 0xff8a2a, core: 0x3ad0ff, base: 0xffc23a, evo: 0x9ff2ff, ship: 0xff5a3c };
    for (const { key: id, it, def } of jobs) {
      const kind = it.evolved ? 'evo' : it.kind;
      back.material.uniforms.uC.value.set(...(KIND[kind] || [0.8, 0.5, 0.3]));
      if (ink) { const c = new THREE.Color(INKC[kind] || 0xff8a2a); back.material.uniforms.uC.value.set(c.r, c.g, c.b); }
      const pal = def.ship ? { base: ink ? 0xf4ead6 : 0x9aa3ae, accent: ink ? 0xe0402a : OR } : it.kind === 'gun' ? { base: 0x5c626c, accent: OR } : it.kind === 'core' ? { base: 0x58606e, accent: CY } : { base: 0x6a6358, accent: AM };
      const rimC = new THREE.Color(...(KIND[kind] || [1.0, 0.6, 0.3])).multiplyScalar(0.9);
      const inkBase = ink && !def.ship ? new THREE.Color(def.base ?? pal.base).lerp(new THREE.Color(0xf4ead6), 0.45).getHex() : null;
      const mat = makeMat(T, { base: inkBase ?? def.base ?? pal.base, shade: ink ? 0x2a2a44 : def.shade ?? 0x07080b, accent: def.accent ?? pal.accent, spec: ink ? 0.5 : def.spec ?? 1.1, specPow: def.specPow ?? 60, rim: rimC.getHex(), rimStr: ink ? 0 : def.rimStr ?? 0.75, rimPow: 2.2,
        emis: ink ? 0xffd23a : def.emis ?? CY, emis2: ink ? 0xff8a2a : def.emis2 ?? def.emis ?? CY, emisStr: ink ? 1.0 : (it.evolved ? 3.0 : 2.4) * (def.es ?? 1), pattern: ink ? 0 : def.pattern ?? 0, patScale: def.patScale ?? 1, patStr: def.pattern === 2 ? 1.4 : 0, patColor: def.patColor ?? 0, toon: ink, shared });
      const geo = def.geo || merge(def.parts);
      geo.computeBoundingSphere();
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.sub(geo.boundingSphere.center);
      g.add(mesh);
      let line = null;
      if (ink) { line = new THREE.Mesh(geo, makeOutlineMat(0x0d0b14, 0.045 * Math.max(0.8, geo.boundingSphere.radius))); line.position.copy(mesh.position); g.add(line); }
      let shell = null;
      if (def.shell) {
        shell = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(def.shell, 1)), new THREE.LineBasicMaterial({ color: new THREE.Color(0.25, 0.95, 1.5), transparent: true, opacity: 0.75 }));
        const fillS = new THREE.Mesh(new THREE.SphereGeometry(def.shell * 0.98, 24, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.03, 0.13, 0.22), transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
        g.add(shell, fillS);
      }
      const k = (def.zoom ?? 1.2) / Math.max(0.8, def.shell || geo.boundingSphere.radius);
      g.scale.setScalar(k);
      g.rotation.y = def.rot ?? -0.35;
      scene.add(g);
      g.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(g);
      const fw = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
      shadow.position.set((bb.min.x + bb.max.x) / 2, bb.min.y - 0.04, (bb.min.z + bb.max.z) / 2);
      shadow.scale.set(fw * 1.15, 1, fw * 0.9);
      rim.position.copy(shadow.position); rim.position.y -= 0.01; rim.scale.set(fw * 1.35, 1, fw * 1.1);
      comp.render();
      out[id] = canvas.toDataURL('image/png');
      scene.remove(g);
      if (!def.geo) geo.dispose();
      mat.dispose(); if (line) line.material.dispose();
      if (shell) { g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
    }
    comp.dispose?.(); rt.dispose();
  } catch (err) {
    console.warn('icon render failed', err);
  } finally {
    if (renderer) { renderer.dispose(); renderer.forceContextLoss(); }
  }
  return out;
}
