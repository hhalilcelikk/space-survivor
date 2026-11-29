// Theme B, Red Giant Foundry: meshes, materials, background and every effect piece.
import * as THREE from 'three';
import { makeMat, makeOutlineMat } from '../engine/materials.js';
import { part, merge, mirrorX, slab, rock } from '../engine/geo.js';
import { SH } from '../engine/particles.js';
import { jagged } from '../engine/ribbons.js';
import { TAU } from '../engine/rng.js';
import { col, ring, burst, flatFx } from '../engine/fxutil.js';
import { SHARED } from './env.js';
import { CYAN, ICE, ELEC, HOT, MOLTEN, EMBER, AMBER, RED, SHIELD, HEAL, GEMS, E, VARIANT } from './palette.js';
import { buildExtra, vfx3 } from './fx3.js';


const PAL = {
  slag: { emis: 0xff6a1a, emis2: 0xff7a24, rim: 0xff5a1a, rockPat: 0xff4a12, rockBase: 0x3a3330, hull: 0x6a2e1e, hot: HOT, molten: MOLTEN, ember: EMBER, amber: AMBER, cRock: [2.6, 0.7, 0.1], cWreck: [3.0, 1.0, 0.18] },
  storm: { emis: 0xa45cff, emis2: 0xc58cff, rim: 0x8a5cff, rockPat: 0x7a7dff, rockBase: 0x2c2f3e, hull: 0x3a2c5e, hot: [2.5, 2.3, 3.0], molten: [1.5, 0.45, 3.0], ember: [0.9, 0.25, 2.4], amber: [1.9, 1.3, 3.0], cRock: [1.2, 0.5, 2.6], cWreck: [1.4, 0.7, 3.0] },
  shard: { emis: 0x8cff3a, emis2: 0xc0ff6a, rim: 0x6aff2a, rockPat: 0x6aff4a, rockBase: 0x24302b, hull: 0x2e4a24, hot: [2.6, 3.0, 2.0], molten: [0.8, 2.9, 0.3], ember: [0.4, 2.0, 0.12], amber: [1.9, 2.8, 0.4], cRock: [0.6, 2.4, 0.2], cWreck: [0.9, 2.8, 0.3] },
  maw: { emis: 0xff3d8f, emis2: 0xff7ab8, rim: 0xff2a7a, rockPat: 0xff3a8a, rockBase: 0x33262e, hull: 0x5a1e3a, hot: [3.0, 2.2, 2.7], molten: [3.0, 0.3, 1.3], ember: [2.2, 0.12, 0.8], amber: [3.0, 1.0, 1.9], cRock: [2.6, 0.2, 1.0], cWreck: [3.0, 0.4, 1.3] },
};
const PAL_ORDER = ['slag', 'storm', 'shard', 'maw'];

const AURA = /* glsl */ `
uniform float uPow; uniform float uEvo; uniform float uHit;
float hexDist(vec2 p){ p = abs(p); return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x); }
vec4 hexCoords(vec2 uv){ vec2 r = vec2(1.0, 1.7320508); vec2 h = r * 0.5; vec2 a = mod(uv, r) - h; vec2 b = mod(uv - h, r) - h; vec2 gv = dot(a, a) < dot(b, b) ? a : b; return vec4(gv, uv - gv); }
void main(){
  vec2 p = (vUv - 0.5) * 2.0 * 1.12;
  float r = length(p);
  vec4 hc = hexCoords(p * 6.5);
  float e = 0.5 - hexDist(hc.xy);
  float lines = smoothstep(0.07, 0.0, e);
  float cr = hash21(hc.zw);
  float flick = step(0.84, fract(cr * 7.0 + uTime * 0.6));
  float mask = smoothstep(1.0, 0.5, r) * (0.35 + 0.65 * smoothstep(0.2, 1.0, r));
  float edge = exp(-pow((r - 1.0) * 22.0, 2.0)) * 0.5;
  float sweep = pow(0.5 + 0.5 * sin(atan(p.y, p.x) - uTime * 2.5), 12.0) * smoothstep(0.3, 1.0, r) * 0.45;
  float a = (lines * 0.14 + flick * lines * 0.35 + flick * 0.03) * mask + edge * 0.6 + sweep * (lines + 0.15) * 0.7 + uEvo * exp(-pow((r - 1.06) * 30.0, 2.0)) * 0.45;
  a += uHit * lines * mask * 0.5;
  a *= 1.0 - smoothstep(1.06, 1.12, r);
  vec3 c = mix(vec3(0.18, 0.9, 1.5), vec3(1.0, 1.8, 2.4), flick * 0.6 + sweep);
  gl_FragColor = vec4(c * a * uPow, 0.0);
}`;

const HORIZON = /* glsl */ `
void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float ang = atan(p.y, p.x);
  float rot = ang - uTime * 1.3 - 1.1 / (r + 0.2);
  float streak = fbm3l(vec3(cos(rot) * 2.2, sin(rot) * 2.2, r * 10.0)) * 0.5 + 0.5;
  float disk = smoothstep(1.0, 0.5, r) * smoothstep(0.19, 0.3, r);
  float heat = smoothstep(0.95, 0.24, r);
  vec3 c = mix(vec3(1.3, 0.18, 0.02), vec3(2.4, 1.5, 0.8), heat * heat) * disk * (0.2 + 0.9 * streak * streak) * 0.7;
  c += vec3(2.6, 2.3, 2.0) * exp(-pow((r - 0.232) * 44.0, 2.0)) * 0.9;
  c *= 1.0 - smoothstep(0.86, 1.0, r);
  float core = 1.0 - smoothstep(0.17, 0.205, r);
  gl_FragColor = vec4(c * (1.0 - core), core);
}`;

const PORTAL = /* glsl */ `
uniform float uOpen;
void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float ang = atan(p.y, p.x);
  float sw = ang + uTime * 2.2 + 2.6 / (r + 0.25);
  float n = fbm3l(vec3(cos(sw) * 1.8, sin(sw) * 1.8, r * 6.0 - uTime * 1.5)) * 0.5 + 0.5;
  float disc = smoothstep(0.92, 0.55, r);
  float rim = exp(-pow((r - 0.9) * 14.0, 2.0));
  vec3 c = mix(vec3(0.04, 0.22, 0.55), vec3(0.5, 1.0, 1.4), n * n) * disc * (0.25 + 0.7 * n) + vec3(0.9, 1.7, 2.4) * rim;
  c += vec3(1.6, 2.0, 2.4) * exp(-r * r * 30.0) * 0.5;
  c *= 0.5 + 0.5 * smoothstep(0.0, 0.5, r);
  c *= uOpen * (1.0 - smoothstep(0.96, 1.0, r));
  gl_FragColor = vec4(c, 0.0);
}`;

const LIGHT = { shared: SHARED };

const smoke = (s, x, z, k, life = 1.2, a = 0.7) => s.fx.spawn({ x: x + s.vr.range(-0.4, 0.4) * k, y: 0.9, z: z + s.vr.range(-0.4, 0.4) * k, vx: s.vr.range(-1, 1), vy: 0.5, vz: s.vr.range(-1, 1), s0: 0.8 * k, s1: 2.6 * k, life: s.vr.range(life * 0.75, life * 1.3), c0: [0.07, 0.055, 0.05, a], c1: [0.02, 0.018, 0.016, 0], shape: SH.PUFF, add: 0, soft: 0.5, rot: s.vr.range(0, TAU), spin: 0.8, drag: 1.5 });

// Ink Nova (theme C) is a variant of the same pieces: cel shading, ink outlines, flat colour, no bloom
const INK = VARIANT === 'ink';
const INK_LINE = 0x0d0b14;
// enemy hulls in Ink: teal and violet with mustard lights, per galaxy
const INK_PAL = {
  slag: { a: 0x2f9e9a, b: 0x6a4ab0, emis: 0xffc23a, rock: 0x8a7462, crack: 0xff8a2a },
  storm: { a: 0x3a7ad0, b: 0x8a4ac0, emis: 0xffd84a, rock: 0x6a7090, crack: 0xb07aff },
  shard: { a: 0x2aa88a, b: 0x3a6ab0, emis: 0xd8ff4a, rock: 0x5a8a80, crack: 0x8cff3a },
  maw: { a: 0xb04a8a, b: 0x6a3ab0, emis: 0xffb03a, rock: 0x8a6278, crack: 0xff4a8a },
};
function inkify(m, o = {}) {
  const u = m.uniforms;
  u.uToon.value = 1; u.uRimStr.value = 0; u.uSpec.value = Math.min(u.uSpec.value, 0.3); u.uSpecPow.value = 24;
  u.uEmisStr.value = o.es ?? 1.0; u.uPulse.value *= 0.4; u.uFogAmt.value = Math.min(u.uFogAmt.value, 0.6);
  if (u.uPattern.value > 3.5) u.uPatScale.value *= 0.8;
  if (u.uPattern.value > 1.5 && u.uPattern.value < 2.5) u.uPatStr.value = Math.min(u.uPatStr.value, 0.9);
  for (const k of ['base', 'shade', 'accent', 'emis', 'emis2', 'patColor']) if (o[k] != null) u['u' + k[0].toUpperCase() + k.slice(1)].value.setHex(o[k]);
}

const theme = {
  name: INK ? 'ink' : 'foundry',
  ink: INK,
  toneMapping: INK ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping,
  exposure: 1.0,
  clear: INK ? 0x121a36 : 0x050302,
  bloom: INK ? null : { strength: 0.42, radius: 0.22, threshold: 0.95 },
  flash: [2.2, 1.4, 0.7],
  eliteTint: [0.16, 0.07, 0.0],

  build(app) {
    const T = app.time;
    // ---------- player ship: Vanguard
    const hullPts = [[0, 1.38], [0.22, 0.86], [0.32, 0.26], [0.9, -0.22], [1.14, -0.72], [0.44, -0.62], [0.36, -0.98], [-0.36, -0.98], [-0.44, -0.62], [-1.14, -0.72], [-0.9, -0.22], [-0.32, 0.26], [-0.22, 0.86]];
    const hull = part(slab(hullPts, 0.22, 0.05));
    const spine = part(new THREE.BoxGeometry(0.36, 0.2, 1.35), { p: [0, 0.16, -0.08] });
    const canopy = part(new THREE.BoxGeometry(0.14, 0.07, 0.42), { p: [0, 0.29, 0.42], mask: [1, 0, 0] });
    const nacR = part(new THREE.CylinderGeometry(0.13, 0.16, 0.92, 8), { r: [Math.PI / 2, 0, 0], p: [0.52, 0.06, -0.52] });
    const capR = part(new THREE.CylinderGeometry(0.115, 0.115, 0.06, 8), { r: [Math.PI / 2, 0, 0], p: [0.52, 0.06, -1.0], mask: [1, 0, 0] });
    const gunR = part(new THREE.BoxGeometry(0.07, 0.07, 0.85), { p: [0.98, 0.0, -0.18] });
    const hazR = part(new THREE.BoxGeometry(0.26, 0.24, 0.1), { p: [0.84, 0.0, -0.48], mask: [0, 1, 0] });
    const shipGeo = merge([hull, spine, canopy, nacR, mirrorX(nacR), capR, mirrorX(capR), gunR, mirrorX(gunR), hazR, mirrorX(hazR)]);
    const shipMat = makeMat(T, { base: 0x666e7b, shade: 0x0b0c11, accent: 0xffb020, spec: 0.6, specPow: 70, rim: 0x5be3ff, rimStr: 0.32, rimPow: 2.6, emis: 0x5be3ff, emisStr: 2.2, pattern: 4, patScale: 3.2, ...LIGHT });
    const ship = new THREE.Mesh(shipGeo, shipMat);

    // ---------- Mite
    const sParts = [part(new THREE.OctahedronGeometry(0.5, 0), { s: [1, 0.55, 1], flat: true })];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      sParts.push(part(new THREE.ConeGeometry(0.08, 0.5, 4), { r: [0, a, -Math.PI / 2], p: [Math.cos(a) * 0.55, 0, -Math.sin(a) * 0.55] }));
    }
    sParts.push(part(new THREE.SphereGeometry(0.16, 10, 8), { p: [0, 0.2, 0], mask: [1, 0, 0] }));
    sParts.push(part(new THREE.TorusGeometry(0.36, 0.035, 5, 18), { r: [Math.PI / 2, 0, 0], p: [0, 0.02, 0], mask: [1, 0, 0] }));
    const miteMat = makeMat(T, { base: 0x3a2f2b, shade: 0x0a0605, spec: 0.45, specPow: 40, rim: 0xff5a1a, rimStr: 0.22, emis: 0xff6a1a, emisStr: 2.0, pulse: 0.15, ...LIGHT });

    // ---------- Raider (and elites)
    const fPts = [[0, 0.95], [0.56, 0.32], [0.72, -0.6], [0.3, -0.86], [-0.3, -0.86], [-0.72, -0.6], [-0.56, 0.32]];
    const raiderGeo = merge([
      part(slab(fPts, 0.36, 0.05)),
      part(new THREE.BoxGeometry(0.62, 0.14, 0.95), { p: [0, 0.25, -0.12] }),
      part(new THREE.BoxGeometry(0.5, 0.15, 0.07), { p: [0, 0.08, 0.74], mask: [1, 0, 0] }),
      part(new THREE.BoxGeometry(0.42, 0.04, 0.3), { p: [0, 0.2, 0.52], mask: [1, 0, 0] }),
      part(new THREE.BoxGeometry(0.4, 0.05, 0.06), { p: [0, 0.33, -0.05], mask: [1, 0, 0] }),
      part(new THREE.BoxGeometry(0.4, 0.05, 0.06), { p: [0, 0.33, -0.25], mask: [1, 0, 0] }),
      part(new THREE.BoxGeometry(0.4, 0.05, 0.06), { p: [0, 0.33, -0.45], mask: [1, 0, 0] }),
      part(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 8), { r: [Math.PI / 2, 0, 0], p: [0.36, 0.12, -0.92], mask: [1, 0, 0] }),
      part(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 8), { r: [Math.PI / 2, 0, 0], p: [-0.36, 0.12, -0.92], mask: [1, 0, 0] }),
      part(new THREE.BoxGeometry(0.66, 0.16, 0.12), { p: [0, 0.25, 0.3], mask: [0, 1, 0] }),
      part(new THREE.ConeGeometry(0.1, 0.5, 4), { r: [Math.PI / 2, 0, 0], p: [0.5, 0.05, 0.75] }),
      part(new THREE.ConeGeometry(0.1, 0.5, 4), { r: [Math.PI / 2, 0, 0], p: [-0.5, 0.05, 0.75] }),
    ]);
    const raiderMat = makeMat(T, { base: 0x6a2e1e, shade: 0x100504, accent: 0xffb020, spec: 0.45, specPow: 50, rim: 0xff5a1a, rimStr: 0.3, emis: 0xff7a24, emisStr: 2.0, pulse: 0.15, pattern: 4, patScale: 2.6, ...LIGHT });

    // ---------- Wreck: a broken hull drifting
    const wPts = [[-1.1, 0.7], [-0.2, 1.05], [0.35, 0.62], [0.95, 0.88], [1.2, 0.1], [0.7, -0.35], [0.95, -0.9], [0.1, -0.7], [-0.45, -1.05], [-0.8, -0.4], [-1.25, -0.2]];
    const wreckGeo = merge([
      part(slab(wPts, 0.28, 0.04), { flat: true }),
      part(new THREE.BoxGeometry(1.9, 0.2, 0.22), { p: [0.05, 0.22, 0.05], r: [0, 0.35, 0] }),
      part(new THREE.BoxGeometry(0.22, 0.18, 1.5), { p: [-0.35, 0.2, -0.05], r: [0, 0.2, 0] }),
      part(new THREE.BoxGeometry(0.55, 0.32, 0.45), { p: [0.55, 0.26, -0.45], r: [0, -0.4, 0.1] }),
      part(new THREE.BoxGeometry(0.12, 0.06, 0.12), { p: [0.55, 0.44, -0.45], mask: [1, 0, 0] }),
      part(new THREE.BoxGeometry(0.45, 0.06, 0.1), { p: [-0.7, 0.2, 0.55], r: [0, 0.6, 0], mask: [0, 1, 0] }),
      part(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 6), { p: [-0.25, 0.32, 0.35], mask: [1, 0, 0] }),
    ]);
    const steelMat = makeMat(T, { base: 0x5c5650, shade: 0x0d0b0a, accent: 0xffb020, spec: 0.5, specPow: 40, emis: 0xff6a1a, emisStr: 1.6, pulse: 0.5, pattern: 4, patScale: 2.2, ...LIGHT });

    // ---------- rocks & chunks
    const rockMat = makeMat(T, { base: 0x3a3330, shade: 0x070505, spec: 0.18, specPow: 22, pattern: 2, patScale: 1.25, patStr: 1.6, patColor: 0xff4a12, seed: 2, ...LIGHT });
    const rocks = [rock(1, 2, 0.46, 2.2, 1.5, 0.75), rock(1, 2, 0.52, 5.3, 1.9, 0.7), rock(1, 2, 0.4, 8.1, 1.3, 0.8)].map((g) => part(g, { flat: true }));
    const chunkRock = part(new THREE.IcosahedronGeometry(1, 0), { flat: true });
    const girder = merge([part(new THREE.BoxGeometry(1.4, 0.22, 0.22)), part(new THREE.BoxGeometry(0.22, 0.22, 0.6), { p: [0.5, 0, 0] })]);

    const PI = Math.PI;
    const glow = (g, o = {}) => part(g, { ...o, mask: [1, 0, 0] });
    const acc = (g, o = {}) => part(g, { ...o, mask: [0, 1, 0] });
    const cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
    const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
    const alongDir = (d) => { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); const e = new THREE.Euler().setFromQuaternion(q); return [e.x, e.y, e.z]; };

    // ---------- Darter: long needle
    const dPts = [[0, 1.55], [0.16, 0.5], [0.46, -0.35], [0.5, -0.72], [0.2, -0.62], [0, -0.86], [-0.2, -0.62], [-0.5, -0.72], [-0.46, -0.35], [-0.16, 0.5]];
    const darterGeo = merge([
      part(slab(dPts, 0.2, 0.04)),
      part(box(0.18, 0.14, 1.3), { p: [0, 0.16, 0.0] }),
      glow(box(0.08, 0.05, 1.0), { p: [0, 0.25, 0.2] }),
      glow(cyl(0.13, 0.1, 0.22, 8), { r: [PI / 2, 0, 0], p: [0, 0.1, -0.84] }),
      acc(box(0.06, 0.34, 0.42), { p: [0.33, 0.2, -0.45] }),
      acc(box(0.06, 0.34, 0.42), { p: [-0.33, 0.2, -0.45] }),
    ]);
    // ---------- Gunship: wide hammerhead with a dorsal cannon
    const gPts = [[-1.25, 0.95], [1.25, 0.95], [1.38, 0.55], [0.45, 0.38], [0.5, -0.75], [0.25, -1.0], [-0.25, -1.0], [-0.5, -0.75], [-0.45, 0.38], [-1.38, 0.55]];
    const gunGeo = merge([
      part(slab(gPts, 0.34, 0.05)),
      part(box(0.72, 0.26, 1.05), { p: [0, 0.27, -0.3] }),
      part(cyl(0.22, 0.26, 0.3, 10), { p: [0, 0.44, 0.25] }),
      part(cyl(0.09, 0.09, 1.0, 8), { r: [PI / 2, 0, 0], p: [0, 0.52, 0.75] }),
      glow(cyl(0.12, 0.12, 0.08, 8), { r: [PI / 2, 0, 0], p: [0, 0.52, 1.27] }),
      glow(box(2.3, 0.06, 0.1), { p: [0, 0.2, 0.93] }),
      acc(box(0.5, 0.1, 0.14), { p: [1.0, 0.24, 0.72] }), acc(box(0.5, 0.1, 0.14), { p: [-1.0, 0.24, 0.72] }),
      glow(cyl(0.15, 0.15, 0.28, 8), { r: [PI / 2, 0, 0], p: [0.3, 0.13, -1.02] }), glow(cyl(0.15, 0.15, 0.28, 8), { r: [PI / 2, 0, 0], p: [-0.3, 0.13, -1.02] }),
    ]);
    // ---------- Sapper: spiked pod
    const sapParts = [part(new THREE.IcosahedronGeometry(0.55, 1), { flat: true }), glow(new THREE.TorusGeometry(0.6, 0.05, 6, 24), { r: [PI / 2, 0, 0] }), glow(new THREE.SphereGeometry(0.15, 10, 8), { p: [0, 0.55, 0] })];
    { const ico = new THREE.IcosahedronGeometry(1, 0), P = ico.attributes.position, seen = new Set();
      for (let i = 0; i < P.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(P, i).normalize(); const k = v.toArray().map((x) => x.toFixed(2)).join(); if (seen.has(k)) continue; seen.add(k); if (v.y > 0.9) continue; sapParts.push(acc(new THREE.ConeGeometry(0.09, 0.45, 5), { r: alongDir(v), p: v.clone().multiplyScalar(0.68).toArray() })); } }
    const sapperGeo = merge(sapParts);
    // ---------- Hauler: brick freighter
    const haulParts = [part(box(1.5, 0.72, 2.9), { p: [0, 0.1, 0] }), part(box(1.1, 0.42, 0.7), { p: [0, 0.62, 0.95] }), glow(box(0.9, 0.07, 0.1), { p: [0, 0.7, 1.31] })];
    for (const sx of [1, -1]) for (let i = -1; i <= 1; i++) haulParts.push(acc(box(0.48, 0.5, 0.76), { p: [sx * 1.0, 0.08, i * 0.86] }));
    for (const x of [-0.45, 0, 0.45]) { haulParts.push(part(cyl(0.2, 0.24, 0.3, 8), { r: [PI / 2, 0, 0], p: [x, 0.05, -1.55] })); haulParts.push(glow(cyl(0.16, 0.16, 0.05, 8), { r: [PI / 2, 0, 0], p: [x, 0.05, -1.72] })); }
    const haulerGeo = merge(haulParts);
    // ---------- Nest: flat deck with launch bays
    const nestParts = [part(cyl(1.8, 1.95, 0.4, 6), { flat: true }), part(cyl(1.2, 1.5, 0.26, 6), { p: [0, 0.32, 0], flat: true }), part(cyl(0.34, 0.5, 0.72, 8), { p: [0, 0.62, 0] }), glow(new THREE.SphereGeometry(0.22, 10, 8), { p: [0, 1.04, 0] })];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + PI / 6; nestParts.push(glow(box(0.6, 0.12, 0.34), { p: [Math.cos(a) * 1.5, 0.21, Math.sin(a) * 1.5], r: [0, -a, 0] })); nestParts.push(acc(box(0.14, 0.3, 0.14), { p: [Math.cos(a + 0.52) * 1.25, 0.5, Math.sin(a + 0.52) * 1.25] })); }
    const nestGeo = merge(nestParts);
    // ---------- Warden: ring with a dish
    const wardParts = [part(new THREE.TorusGeometry(0.9, 0.17, 8, 28), { r: [PI / 2, 0, 0], p: [0, 0.1, 0] }), glow(new THREE.TorusGeometry(0.9, 0.05, 6, 28), { r: [PI / 2, 0, 0], p: [0, 0.28, 0] }), part(cyl(0.12, 0.2, 0.5, 8), { p: [0, 0.25, 0] }),
      acc(new THREE.SphereGeometry(0.62, 16, 6, 0, TAU, PI - 1.05, 1.05), { p: [0, 0.95, 0], s: [1, 0.55, 1] }), glow(new THREE.SphereGeometry(0.13, 8, 6), { p: [0, 0.72, 0] })];
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; wardParts.push(part(box(0.75, 0.08, 0.1), { p: [Math.cos(a) * 0.45, 0.12, Math.sin(a) * 0.45], r: [0, -a, 0] })); }
    const wardenGeo = merge(wardParts);
    // ---------- Breaker: mining drill ship (boss)
    const bPts = [[0, 1.6], [1.1, 1.15], [1.6, 0.1], [1.5, -1.5], [0.7, -2.0], [-0.7, -2.0], [-1.5, -1.5], [-1.6, 0.1], [-1.1, 1.15]];
    const brkParts = [part(slab(bPts, 0.62, 0.08), { flat: true }), part(box(1.45, 0.52, 2.2), { p: [0, 0.55, -0.4] }), glow(box(1.0, 0.1, 0.12), { p: [0, 0.84, 0.62] }),
      acc(box(0.38, 0.42, 1.45), { p: [1.3, 0.18, 1.35], r: [0, 0.35, 0] }), acc(box(0.38, 0.42, 1.45), { p: [-1.3, 0.18, 1.35], r: [0, -0.35, 0] }),
      part(cyl(0.6, 0.75, 0.5, 12), { r: [PI / 2, 0, 0], p: [0, 0.22, 1.55] })];
    for (const x of [-1.05, -0.35, 0.35, 1.05]) { brkParts.push(part(cyl(0.24, 0.3, 0.4, 8), { r: [PI / 2, 0, 0], p: [x, 0.15, -2.05] })); brkParts.push(glow(cyl(0.2, 0.2, 0.05, 8), { r: [PI / 2, 0, 0], p: [x, 0.15, -2.27] })); }
    for (let i = 0; i < 3; i++) brkParts.push(glow(box(0.9, 0.05, 0.12), { p: [0, 0.83, -0.2 - i * 0.45] }));
    const breakerGeo = merge(brkParts);
    const drillGeo = merge([part(new THREE.ConeGeometry(0.78, 2.1, 12), { r: [PI / 2, 0, 0] }), acc(new THREE.TorusGeometry(0.6, 0.07, 6, 16), { p: [0, 0, -0.45] }), acc(new THREE.TorusGeometry(0.36, 0.06, 6, 16), { p: [0, 0, 0.25] }), glow(new THREE.TorusGeometry(0.18, 0.05, 6, 12), { p: [0, 0, 0.7] })]);
    // ---------- Mother Hive: mothership (boss)
    const hiveParts = [part(cyl(3.3, 3.0, 0.6, 24)), part(cyl(2.4, 3.1, 0.36, 24), { p: [0, 0.48, 0] }), part(new THREE.SphereGeometry(1.35, 20, 10, 0, TAU, 0, PI / 2), { p: [0, 0.62, 0], s: [1, 0.62, 1], mask: [0, 0, 1] }),
      glow(new THREE.TorusGeometry(3.32, 0.06, 6, 48), { r: [PI / 2, 0, 0], p: [0, 0.05, 0] })];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; hiveParts.push(glow(box(0.72, 0.22, 0.3), { p: [Math.cos(a) * 3.15, 0.08, Math.sin(a) * 3.15], r: [0, -a, 0] })); hiveParts.push(acc(box(1.3, 0.12, 0.16), { p: [Math.cos(a + 0.39) * 2.05, 0.72, Math.sin(a + 0.39) * 2.05], r: [0, -(a + 0.39), 0] })); }
    const hiveGeo = merge(hiveParts);
    // ---------- Gatekeeper: gate station (galaxy boss)
    const gateParts = [part(new THREE.TorusGeometry(3.2, 0.44, 10, 48), { r: [PI / 2, 0, 0] }), glow(new THREE.TorusGeometry(2.72, 0.07, 6, 48), { r: [PI / 2, 0, 0], p: [0, 0.22, 0] }), acc(new THREE.TorusGeometry(3.68, 0.07, 6, 48), { r: [PI / 2, 0, 0], p: [0, 0.16, 0] }),
      glow(new THREE.IcosahedronGeometry(0.95, 1), { p: [0, 0.7, 0], flat: true }), part(cyl(1.1, 1.3, 0.4, 8), { p: [0, 0.05, 0] })];
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + PI / 4; gateParts.push(part(box(0.8, 1.0, 1.15), { p: [Math.cos(a) * 3.25, 0.3, Math.sin(a) * 3.25], r: [0, -a, 0] })); gateParts.push(glow(box(0.5, 0.08, 0.7), { p: [Math.cos(a) * 3.25, 0.84, Math.sin(a) * 3.25], r: [0, -a, 0] })); gateParts.push(part(box(2.4, 0.16, 0.22), { p: [Math.cos(a) * 1.95, 0.25, Math.sin(a) * 1.95], r: [0, -a, 0] })); }
    const gateGeo = merge(gateParts);
    const shipMats = {
      darter: makeMat(T, { base: 0x6a2e1e, shade: 0x100504, accent: 0xffb020, spec: 0.5, specPow: 60, rim: 0xff5a1a, rimStr: 0.32, emis: 0xff7a24, emisStr: 2.2, pulse: 0.2, pattern: 4, patScale: 3, ...LIGHT }),
      sapper: makeMat(T, { base: 0x3a302c, shade: 0x080505, accent: 0xff5a1a, spec: 0.4, specPow: 30, rim: 0xff5a1a, rimStr: 0.3, emis: 0xff5a1a, emisStr: 2.4, pulse: 0.6, ...LIGHT }),
      heavy: makeMat(T, { base: 0x55504a, shade: 0x0c0a09, accent: 0x8a3a1e, spec: 0.5, specPow: 40, rim: 0xff6a1a, rimStr: 0.22, emis: 0xff7a24, emisStr: 2.0, pulse: 0.25, pattern: 4, patScale: 2.4, ...LIGHT }),
      warden: makeMat(T, { base: 0x4c4a52, shade: 0x0a090c, accent: 0x8f8a96, spec: 0.7, specPow: 50, rim: 0xb07aff, rimStr: 0.4, emis: 0xc58cff, emisStr: 2.4, pulse: 0.4, side: THREE.DoubleSide, ...LIGHT }),
      boss: makeMat(T, { base: 0x4a3f3a, shade: 0x080605, accent: 0xb0541e, third: 0x2a1410, spec: 0.6, specPow: 50, rim: 0xff5a1a, rimStr: 0.35, emis: 0xff7a24, emisStr: 2.6, pulse: 0.3, pattern: 4, patScale: 1.6, ...LIGHT }),
    };

    // ---------- chest: a sealed salvage crate with molten seams
    const chestGeo = merge([
      part(new THREE.BoxGeometry(1.1, 0.55, 0.78)),
      part(new THREE.BoxGeometry(1.16, 0.18, 0.84), { p: [0, 0.36, 0] }),
      part(new THREE.BoxGeometry(1.18, 0.05, 0.86), { p: [0, 0.26, 0], mask: [1, 0, 0] }),
      part(new THREE.BoxGeometry(0.18, 0.62, 0.86), { p: [0.34, 0.03, 0], mask: [0, 1, 0] }),
      part(new THREE.BoxGeometry(0.18, 0.62, 0.86), { p: [-0.34, 0.03, 0], mask: [0, 1, 0] }),
      part(new THREE.BoxGeometry(0.22, 0.14, 0.05), { p: [0, 0.1, 0.42], mask: [1, 0, 0] }),
    ]);
    const chestMat = makeMat(T, { base: 0x55504a, shade: 0x0c0a09, accent: 0xffb020, spec: 0.6, specPow: 60, rim: 0xffb020, rimStr: 0.35, emis: 0x5be3ff, emisStr: 2.6, pulse: 0.35, pattern: 4, patScale: 3, ...LIGHT });

    // ---------- cores
    const auraMesh = flatFx(T, AURA, 1, { uPow: { value: 1 }, uEvo: { value: 0 }, uHit: { value: 0 } }, { renderOrder: 1 });
    auraMesh.position.y = 0.02; auraMesh.visible = false;
    app.scene.add(auraMesh);
    const aura = {
      update(x, z, r, evo, hit) {
        auraMesh.visible = r > 0;
        if (!auraMesh.visible) return;
        auraMesh.position.set(x, 0.02, z);
        const k = r * 2 * 1.12; auraMesh.scale.set(k, 1, k);
        const u = auraMesh.material.uniforms;
        u.uEvo.value = evo ? 1 : 0; u.uPow.value = evo ? 0.15 : 0.1; u.uHit.value = hit * 0.45;
      },
    };
    const hm = flatFx(T, HORIZON, 8.0, {}, { renderOrder: 2 });
    hm.position.y = 0.35; hm.visible = false; app.scene.add(hm);
    const horizon = {
      update(s, h) {
        hm.visible = !!h;
        if (!h) return;
        hm.position.x = h.x; hm.position.z = h.z;
        const sc = h.r / 4; hm.scale.set(8 * sc, 1, 8 * sc);
        const t = s.time.value;
        for (let i = 0; i < 40; i++) {
          const seed = i * 0.6180339, life = (seed * 5.1 + t * (0.5 + (i % 4) * 0.08)) % 1;
          const rr = 3.9 * sc * (1 - life) + 0.6, a = seed * TAU * 3 + life * 6.5;
          s.fx.draw({ x: h.x + Math.cos(a) * rr, y: 0.6, z: h.z + Math.sin(a) * rr, s: 0.12, len: 0.5 + life * 0.6, dx: -Math.sin(a), dz: Math.cos(a), c: col(life > 0.6 ? HOT : MOLTEN, 0.6, Math.min(1, life * 4)), shape: SH.STREAK, soft: 0.5 });
        }
      },
    };

    // warp gate: swirling portal disc with a pulsing frame
    const portalMesh = flatFx(T, PORTAL, 7, { uOpen: { value: 0 } }, { renderOrder: 2 });
    portalMesh.position.y = 0.3; portalMesh.visible = false; app.scene.add(portalMesh);
    const portal = {
      update(s, g, warp) {
        portalMesh.visible = !!g;
        if (!g) return;
        const open = Math.min(1, g.t / 0.8);
        portalMesh.position.set(g.x, 0.3, g.z);
        const k = 7 * (0.3 + 0.7 * open) * (warp ? 1 + Math.min(1, warp.t / 1.2) * 1.4 : 1);
        portalMesh.scale.set(k, 1, k);
        portalMesh.material.uniforms.uOpen.value = open;
        const t = s.time.value;
        for (let i = 0; i < 18; i++) {
          const a = i / 18 * TAU + t * 1.8, rr = 3.3 * (0.3 + 0.7 * open);
          s.fx.draw({ x: g.x + Math.cos(a) * rr, y: 0.5, z: g.z + Math.sin(a) * rr, s: 0.18, len: 0.9, dx: -Math.sin(a), dz: Math.cos(a), c: col(ICE, 0.7), shape: SH.STREAK, soft: 0.5 });
        }
        s.fx.draw({ x: g.x, y: 0.4, z: g.z, s: 9 * open, c: col(CYAN, 0.12), shape: SH.GLOW, soft: 0.95, flat: true });
      },
    };
    // The Maw: a drifting black hole (reuses the Event Horizon look, bigger and hungrier)
    const mawMesh = flatFx(T, HORIZON, 10, {}, { renderOrder: 2 });
    mawMesh.position.y = 0.2; mawMesh.visible = false; app.scene.add(mawMesh);
    const maw = {
      update(s, m) {
        mawMesh.visible = !!m;
        if (!m) return;
        mawMesh.position.set(m.x, 0.2, m.z);
        const k = m.r * 5.2; mawMesh.scale.set(k, 1, k);
        const t = s.time.value;
        for (let i = 0; i < 26; i++) {
          const seed = i * 0.6180339, life = (seed * 3.7 + t * 0.35) % 1, rr = m.R * 0.85 * (1 - life) + m.r, a = seed * TAU * 5 + life * 5;
          s.fx.draw({ x: m.x + Math.cos(a) * rr, y: 0.4, z: m.z + Math.sin(a) * rr, s: 0.14, len: 0.6 + life, dx: -Math.sin(a + 0.6), dz: Math.cos(a + 0.6), c: col(E.AMBER, 0.45, Math.min(1, life * 3)), shape: SH.STREAK, soft: 0.5 });
        }
      },
    };
    // recolour enemies, rocks and enemy effects for a galaxy
    const enemyMats = [miteMat, raiderMat, shipMats.darter, shipMats.sapper, shipMats.heavy, shipMats.boss];
    const kindsRef = {};
    const setGalaxy = (gi) => {
      const P = PAL[PAL_ORDER[(gi - 1) % 4]];
      for (const m of enemyMats) { m.uniforms.uEmis.value.setHex(P.emis); m.uniforms.uEmis2.value.setHex(P.emis2); m.uniforms.uRim.value.setHex(P.rim); }
      raiderMat.uniforms.uBase.value.setHex(P.hull); shipMats.darter.uniforms.uBase.value.setHex(P.hull);
      rockMat.uniforms.uPatColor.value.setHex(P.rockPat); rockMat.uniforms.uBase.value.setHex(P.rockBase);
      steelMat.uniforms.uEmis.value.setHex(P.emis);
      E.HOT = [...P.hot]; E.MOLTEN = [...P.molten]; E.EMBER = [...P.ember]; E.AMBER = [...P.amber];
      if (kindsRef.cRock) { kindsRef.cRock.hot.splice(0, 3, ...P.cRock); kindsRef.cWreck.hot.splice(0, 3, ...P.cWreck); }
    };

    const A = {
      ship, shipMat, portal, maw, setGalaxy,
      kinds: {
        mite: { geo: merge(sParts), mat: miteMat, cap: 520, scale: 1.1, spin: true },
        raider: { geo: raiderGeo, mat: raiderMat, cap: 180, scale: 1.05 },
        wreck: { geo: wreckGeo, mat: steelMat, cap: 40, scale: 1.05, tumble: true },
        rock0: { geo: rocks[0], mat: rockMat, cap: 60, rock: true },
        rock1: { geo: rocks[1], mat: rockMat, cap: 60, rock: true },
        rock2: { geo: rocks[2], mat: rockMat, cap: 60, rock: true },
        chest: { geo: chestGeo, mat: chestMat, cap: 12 },
        cRock: { geo: chunkRock, mat: rockMat, cap: 420, chunk: true, hot: [2.6, 0.7, 0.1] },
        cWreck: { geo: girder, mat: steelMat, cap: 420, chunk: true, hot: [3.0, 1.0, 0.18] },
        darter: { geo: darterGeo, mat: shipMats.darter, cap: 90, scale: 1 },
        gunship: { geo: gunGeo, mat: raiderMat, cap: 50, scale: 1 },
        sapper: { geo: sapperGeo, mat: shipMats.sapper, cap: 70, scale: 1 },
        hauler: { geo: haulerGeo, mat: shipMats.heavy, cap: 20, scale: 1 },
        nest: { geo: nestGeo, mat: shipMats.heavy, cap: 8, scale: 1 },
        warden: { geo: wardenGeo, mat: shipMats.warden, cap: 16, scale: 1 },
        breaker: { geo: breakerGeo, mat: shipMats.boss, cap: 2, scale: 1 },
        drill: { geo: drillGeo, mat: shipMats.boss, cap: 2, scale: 1 },
        hive: { geo: hiveGeo, mat: shipMats.boss, cap: 2, scale: 1 },
        gate: { geo: gateGeo, mat: shipMats.boss, cap: 2, scale: 1 },
      },
      aura, horizon,
    };
    kindsRef.cRock = A.kinds.cRock; kindsRef.cWreck = A.kinds.cWreck;
    const X = buildExtra(app, T, LIGHT, { ship, shipMat, raiderMat, shipMats, enemyMats });
    Object.assign(A.kinds, X.kinds);
    A.ghosts = X.ghosts; A.setShip = X.setShip; A.shipGeos = X.shipGeos;
    if (INK) {
      // cream ship with red trim and yellow lights; every pool gets a toon material and an ink outline
      inkify(shipMat, { base: 0xf4ead6, shade: 0x4a4466, accent: 0xe0402a, emis: 0xffd23a });
      const line = new THREE.Mesh(ship.geometry, makeOutlineMat(INK_LINE, 0.075));
      ship.add(line);
      const set0 = A.setShip;
      A.setShip = (id) => { set0(id); line.geometry = ship.geometry; };
      const lines = { chunk: makeOutlineMat(INK_LINE, 0.045), rock: makeOutlineMat(INK_LINE, 0.1), other: makeOutlineMat(INK_LINE, 0.08) };
      const done = new Set();
      const enemySet = new Set(enemyMats);
      for (const def of Object.values(A.kinds)) {
        def.outline = def.chunk ? lines.chunk : def.rock ? lines.rock : lines.other;
        if (done.has(def.mat)) continue;
        done.add(def.mat);
        if (def.mat === rockMat) inkify(def.mat, { shade: 0x241e36 });
        else if (enemySet.has(def.mat)) inkify(def.mat, { shade: 0x1a1630, accent: 0xe8b23a });
        else if (def.mat === steelMat) inkify(def.mat, { base: 0x8a8f9a, shade: 0x2a2840, emis: 0xffc23a });
        else inkify(def.mat, { shade: 0x2a2844 });
      }
      inkify(chestMat, { base: 0x8a8f9a, shade: 0x2a2840, accent: 0xffc23a, emis: 0xff5a3c });
      const setG0 = A.setGalaxy;
      A.setGalaxy = (gi) => {
        setG0(gi);
        const P = INK_PAL[PAL_ORDER[(gi - 1) % 4]];
        enemyMats.forEach((m, i) => { m.uniforms.uBase.value.setHex(i % 2 ? P.b : P.a); m.uniforms.uEmis.value.setHex(P.emis); m.uniforms.uEmis2.value.setHex(P.emis); });
        rockMat.uniforms.uBase.value.setHex(P.rock); rockMat.uniforms.uPatColor.value.setHex(P.crack);
        steelMat.uniforms.uEmis.value.setHex(P.emis);
      };
    }
    A.setGalaxy(1);
    return A;
  },

  vfx: {
    muzzle(s, x, z, dx, dz, kind) {
      s.fx.spawn({ x, y: 0.6, z, s0: kind === 'nova' ? 1.2 : kind === 'hail' || kind === 'pellet' ? 1.0 : 0.8, s1: 0.3, life: 0.06, c0: col(ICE, 0.4), shape: SH.STAR4, soft: 0.6, rot: Math.atan2(dx, dz) });
    },
    bolt(s, p) {
      const fx = s.fx, l = Math.hypot(p.vx, p.vz) || 1, dx = p.vx / l, dz = p.vz / l, k = p.size || 1;
      if (p.kind === 'pulse') {
        fx.draw({ x: p.x - dx * 0.5, y: 0.65, z: p.z - dz * 0.5, s: 0.4 * k, len: 2.1 * k, dx, dz, c: col(CYAN, 0.8), shape: SH.STREAK, soft: 0.6 });
        fx.draw({ x: p.x, y: 0.66, z: p.z, s: 0.32 * k, c: col(ICE, 1.0), shape: SH.GLOW, soft: 0.35 });
      } else if (p.kind === 'nova') {
        fx.draw({ x: p.x, y: 0.64, z: p.z, s: 1.1 * k, c: col(CYAN, 0.16), shape: SH.GLOW, soft: 0.95 });
        fx.draw({ x: p.x - dx * 0.9, y: 0.65, z: p.z - dz * 0.9, s: 0.55 * k, len: 2.8 * k, dx, dz, c: col(ICE, 0.62), shape: SH.STREAK, soft: 0.55 });
        fx.draw({ x: p.x, y: 0.66, z: p.z, s: 0.42 * k, c: col(HOT, 0.5), shape: SH.GLOW, soft: 0.35 });
      } else {
        fx.draw({ x: p.x - dx * 0.3, y: 0.62, z: p.z - dz * 0.3, s: 0.22 * k, len: (p.kind === 'hail' ? 1.4 : 1.1) * k, dx, dz, c: col(ICE, 0.8), shape: SH.STREAK, soft: 0.4 });
      }
    },
    hit(s, x, z, kind, vx = 0, vz = 0) {
      const fx = s.fx, r = s.vr, l = Math.hypot(vx, vz) || 1;
      const small = kind === 'hail' || kind === 'pellet';
      burst(fx, r, x, z, small ? 2 : 4, { min: 5, max: 12, bx: -vx / l * 2, bz: -vz / l * 2, lmin: 0.18, lmax: 0.4, smin: 0.1, smax: 0.16, c0: (i) => col(i % 2 ? MOLTEN : HOT, 0.55), c1: col(EMBER, 0.4, 0), drag: 5, streak: 4, shape: SH.STREAK, soft: 0.4 });
      fx.spawn({ x, y: 0.7, z, s0: small ? 0.55 : 0.8, s1: 0.3, life: 0.06, c0: col(HOT, 0.25), shape: SH.GLOW, soft: 0.7 });
      if (!small && r.next() < 0.35) fx.spawn({ x, y: 0.75, z, vx: r.range(-0.5, 0.5), vy: 0.6, vz: r.range(-0.5, 0.5), s0: 0.4, s1: 1.3, life: 0.8, c0: [0.06, 0.05, 0.045, 0.55], c1: [0.02, 0.02, 0.02, 0], shape: SH.PUFF, add: 0, soft: 0.5, rot: r.range(0, TAU), spin: 1 });
    },
    death(s, e) {
      const fx = s.fx, r = s.vr, k = e.r * (e.elite ? 0.8 : 1);
      const big = e.elite || e.kind === 'wreck';
      fx.spawn({ x: e.x, y: 0.8, z: e.z, s0: 2.2 * k, s1: 0.5, life: 0.08, c0: col(E.HOT, 0.42), shape: SH.GLOW, soft: 0.7 });
      fx.spawn({ x: e.x, y: 0.7, z: e.z, s0: 1.4 * k, s1: 3.2 * k, life: big ? 0.6 : 0.42, c0: col(E.MOLTEN, 0.38), c1: [0.4, 0.04, 0.0, 0], shape: SH.GLOW, soft: 0.85, ease: 0.5 });
      ring(fx, e.x, e.z, 0.4 * k, (big ? 6 : 4.6) * k, 0.3, col(E.HOT, 0.55), col(E.MOLTEN, 0.4, 0), { soft: 0.25 });
      const puffs = e.kind === 'mite' ? 1 : big ? 7 : 3;
      for (let i = 0; i < puffs; i++) smoke(s, e.x, e.z, k);
      const n = e.kind === 'mite' ? 6 : big ? 26 : 14;
      burst(fx, r, e.x, e.z, n, { min: 3, max: big ? 14 : 11, lmin: 0.35, lmax: 0.9, smin: 0.1, smax: 0.2, c0: (i) => col(i % 3 ? E.MOLTEN : E.HOT, 0.75), c1: col(E.EMBER, 0.5, 0), drag: 2.6, streak: 4, shape: SH.STREAK, soft: 0.4, y: 0.95 });
      s.spawnChunks(e.x, e.z, e.kind === 'mite' ? 1 : big ? 12 : 5, 'cWreck', { hot: 1, min: 2, max: 7, smin: 0.14, smax: 0.32 });
      if (e.elite) {
        ring(fx, e.x, e.z, 1, 11, 0.5, col(E.AMBER, 0.7), col(E.MOLTEN, 0.3, 0), { soft: 0.3 });
        fx.spawn({ x: e.x, y: 1, z: e.z, s0: 7, s1: 1, life: 0.2, c0: col(E.HOT, 0.5), shape: SH.STAR4, soft: 0.6, rot: r.range(0, TAU) });
      }
    },
    rockHit(s, x, z) {
      burst(s.fx, s.vr, x, z, 3, { min: 4, max: 9, lmin: 0.2, lmax: 0.4, smin: 0.08, smax: 0.14, c0: col(E.MOLTEN, 0.7), drag: 4, streak: 3, shape: SH.STREAK, soft: 0.4 });
    },
    rockBreak(s, e) {
      const fx = s.fx, k = e.r;
      fx.spawn({ x: e.x, y: 0.6, z: e.z, s0: k * 2, s1: k * 4, life: 0.5, c0: col(E.MOLTEN, 0.4), c1: [0.3, 0.03, 0, 0], shape: SH.GLOW, soft: 0.9 });
      for (let i = 0; i < 2 + Math.round(k * 2); i++) smoke(s, e.x, e.z, k, 1.6, 0.6);
      burst(fx, s.vr, e.x, e.z, 8 + Math.round(k * 6), { min: 3, max: 10, lmin: 0.4, lmax: 0.9, smin: 0.1, smax: 0.18, c0: col(E.MOLTEN, 0.8), drag: 2.5, streak: 4, shape: SH.STREAK, soft: 0.4 });
      s.spawnChunks(e.x, e.z, 3 + Math.round(k * 3), 'cRock', { hot: 1, min: 1.5, max: 4, smin: 0.12 * k + 0.05, smax: 0.3 * k + 0.08, lmin: 1.5, lmax: 3 });
    },
    haloHit(s, x, z) { s.fx.spawn({ x, y: 0.7, z, s0: 0.55, s1: 0.1, life: 0.12, c0: col(ICE, 0.4), shape: SH.STAR4, soft: 0.5, rot: s.vr.range(0, 1) }); },
    arcNode(s, x, z, evo) {
      const fx = s.fx, r = s.vr;
      fx.spawn({ x, y: 0.8, z, s0: evo ? 1.4 : 1.0, s1: 0.2, life: 0.12, c0: col(ICE, 0.6), shape: SH.STAR4, soft: 0.5, rot: r.range(0, 1) });
      burst(fx, r, x, z, evo ? 4 : 3, { min: 4, max: 10, lmin: 0.15, lmax: 0.35, smin: 0.08, smax: 0.14, c0: col(ICE, 0.8), drag: 5, streak: 3, shape: SH.STREAK, soft: 0.4, y: 0.9 });
    },
    arc(s, a) {
      const rb = s.rb, k = 1 - a.life / a.max;
      const tq = Math.floor(s.time.value * 30);
      if (a.jt !== tq) {
        a.jt = tq;
        let seed = (a.seed * 1000 + tq * 7919) | 0;
        const rnd = () => { seed = (seed * 1664525 + 1013904223) | 0; return ((seed >>> 0) % 10000) / 10000; };
        a.jit = [];
        for (let i = 1; i < a.pts.length; i++) {
          const A = a.pts[i - 1], B = a.pts[i], len = Math.hypot(B[0] - A[0], B[1] - A[1]);
          const main = jagged(A, B, 4, len * 0.2, rnd);
          a.jit.push({ pts: main, main: true });
          if (rnd() < 0.6) {
            const j = Math.floor(main.length * (0.3 + rnd() * 0.4)), P = main[j];
            const ang = Math.atan2(B[1] - A[1], B[0] - A[0]) + (rnd() < 0.5 ? 1 : -1) * (0.5 + rnd() * 0.5);
            const bl = len * (0.25 + rnd() * 0.2);
            a.jit.push({ pts: jagged(P, [P[0] + Math.cos(ang) * bl, P[1] + Math.sin(ang) * bl], 3, bl * 0.25, rnd), main: false });
          }
        }
      }
      const W = a.evo ? 1.0 : 0.75;
      for (const seg of a.jit) {
        const w = seg.main ? W : W * 0.45;
        rb.stroke(seg.pts, (u) => w * 1.6 * (seg.main ? 1 : 1 - u), col(ELEC, 0.32, k), { y: 1.0, core: 0 });
        rb.stroke(seg.pts, (u) => w * 0.42 * (seg.main ? 1 : 1 - u * 0.8), col(ICE, 0.75, k), { y: 1.02, core: 0.5 });
      }
    },
    field(s, f) {
      const k = Math.min(1, (f.max - f.life) / 0.3), t = s.time.value;
      s.fx.draw({ x: f.x, y: 0.5, z: f.z, s: f.r * 2.1, c: col(ELEC, 0.09 * k), shape: SH.GLOW, soft: 0.95, flat: true });
      s.fx.draw({ x: f.x, y: 0.52, z: f.z, s: f.r * 2, c: col(ICE, 0.3 * k), shape: SH.RING, soft: 0.25, flat: true, rot: t * 2 });
      if (s.vr.next() < 0.25) {
        const a = s.vr.range(0, TAU), b = a + s.vr.range(1, 2.5);
        let seed = (s.vr.next() * 1e6) | 0; const rnd = () => { seed = (seed * 1664525 + 1013904223) | 0; return ((seed >>> 0) % 10000) / 10000; };
        const pts = jagged([f.x + Math.cos(a) * f.r * 0.9, f.z + Math.sin(a) * f.r * 0.9], [f.x + Math.cos(b) * f.r * 0.9, f.z + Math.sin(b) * f.r * 0.9], 3, f.r * 0.3, rnd);
        s.rb.stroke(pts, 0.22, col(ICE, 0.7, k), { y: 0.9, core: 0.5 });
      }
    },
    railFire(s, x, z, dx, dz) {
      ring(s.fx, x, z, 0.4, 3.0, 0.25, col(ICE, 0.5), null, { soft: 0.25 });
      s.fx.spawn({ x, y: 0.7, z, s0: 2.0, s1: 0.4, life: 0.15, c0: col(ICE, 0.42), shape: SH.STAR4, soft: 0.6, rot: Math.atan2(dx, dz) });
    },
    beam(s, b) {
      const k = 1 - b.life / b.max, rb = s.rb, fx = s.fx;
      const w = b.w * (0.3 + 0.7 * k);
      rb.stroke([[b.ax, b.az], [b.bx, b.bz]], w * 2.0, col(b.evo ? HOT : CYAN, 0.16, k), { y: 0.95, core: 0, flick: 1 });
      rb.stroke([[b.ax, b.az], [b.bx, b.bz]], w * 0.75, col(ICE, 0.48, k), { y: 0.97, core: 0.3 });
      const L = Math.hypot(b.bx - b.ax, b.bz - b.az);
      for (let d = 1.5; d < L; d += 2.6) {
        const u = d / L;
        fx.draw({ x: b.ax + (b.bx - b.ax) * u, y: 0.98, z: b.az + (b.bz - b.az) * u, s: (0.8 + b.life * 6) * (0.6 + 0.4 * Math.sin(d)) * (b.w / 1.15), c: col(ICE, 0.35, k), shape: SH.RING, soft: 0.3, flat: true });
      }
    },
    scar(s, c) {
      const k = 1 - c.life / c.max, t = s.time.value;
      const pts = [];
      for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push([c.ax + (c.bx - c.ax) * u, c.az + (c.bz - c.az) * u]); }
      s.rb.stroke(pts, (u) => c.w * 0.42 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.04)), 0.35) * (0.9 + 0.1 * Math.sin(t * 20 + u * 9)), col(MOLTEN, 0.5, k), { y: 0.3, core: 0.3, flick: 1 });
      if (s.vr.next() < 0.5) {
        const u = s.vr.next();
        s.fx.spawn({ x: c.ax + (c.bx - c.ax) * u, y: 0.4, z: c.az + (c.bz - c.az) * u, vy: 1.2, s0: 0.12, s1: 0.02, life: 0.5, c0: col(EMBER, 0.8), shape: SH.GLOW, soft: 0.5 });
      }
    },
    seeker(s, m) {
      const fx = s.fx, l = Math.hypot(m.vx, m.vz) || 1, dx = m.vx / l, dz = m.vz / l, k = m.mini ? 0.65 : 1;
      fx.draw({ x: m.x - dx * 0.5 * k, y: 0.9, z: m.z - dz * 0.5 * k, s: 0.22 * k, len: 1.1 * k, dx, dz, c: col(HOT, 0.7), shape: SH.STREAK, soft: 0.5 });
      fx.draw({ x: m.x, y: 0.92, z: m.z, s: 0.5 * k, c: col(CYAN, 0.35), shape: SH.GLOW, soft: 0.8 });
      fx.draw({ x: m.x, y: 0.93, z: m.z, s: 0.18 * k, c: col(ICE, 1.0), shape: SH.DISC, soft: 0.3 });
    },
    seekerTick(s, m) {
      if (s.vr.next() < (m.mini ? 0.3 : 0.6)) s.fx.spawn({ x: m.x, y: 0.85, z: m.z, vx: s.vr.range(-0.3, 0.3), vz: s.vr.range(-0.3, 0.3), s0: 0.22, s1: 0.75, life: 0.7, c0: [0.09, 0.08, 0.075, 0.5], c1: [0.03, 0.03, 0.03, 0], shape: SH.PUFF, add: 0, soft: 0.5, rot: s.vr.range(0, TAU), spin: 1.5 });
    },
    seekerHit(s, x, z, r) {
      const fx = s.fx;
      fx.spawn({ x, y: 0.8, z, s0: r * 0.7, s1: r * 1.5, life: 0.3, c0: col(MOLTEN, 0.5), c1: [0.3, 0.03, 0, 0], shape: SH.GLOW, soft: 0.85 });
      ring(fx, x, z, 0.4, r * 1.4, 0.22, col(HOT, 0.5), null, { soft: 0.25 });
      burst(fx, s.vr, x, z, 5, { min: 4, max: 9, lmin: 0.25, lmax: 0.5, smin: 0.08, smax: 0.14, c0: col(MOLTEN, 0.8), drag: 4, streak: 4, shape: SH.STREAK, soft: 0.4 });
    },
    novaPop(s, x, z, r) {
      s.fx.spawn({ x, y: 0.75, z, s0: r * 0.8, s1: r * 1.8, life: 0.22, c0: col(CYAN, 0.45), c1: [0.05, 0.3, 0.6, 0], shape: SH.GLOW, soft: 0.85 });
      ring(s.fx, x, z, 0.3, r * 1.6, 0.2, col(ICE, 0.6), null, { soft: 0.25 });
    },
    gem(s, g) {
      const tier = g.v >= 30 ? 3 : g.v >= 10 ? 2 : g.v >= 3 ? 1 : 0, C = GEMS[tier], k = [0.95, 1.2, 1.5, 1.9][tier], t = s.t * 1.6 + g.ph;
      if (tier >= 2) s.fx.draw({ x: g.x, y: 0.48, z: g.z, s: 1.1 * k, c: col(C, 0.16), shape: SH.GLOW, soft: 0.9 });
      s.fx.draw({ x: g.x, y: 0.5, z: g.z, s: 0.42 * k, c: [C[0] * 0.55, C[1] * 0.55, C[2] * 0.55, 1], shape: SH.DIAMOND, soft: 0.12, rot: t });
      s.fx.draw({ x: g.x, y: 0.52, z: g.z, s: 0.2 * k, c: [Math.min(1.6, C[0] * 0.5 + 0.7), Math.min(1.6, C[1] * 0.5 + 0.7), Math.min(1.6, C[2] * 0.5 + 0.7), 0.9], shape: SH.DIAMOND, soft: 0.25, rot: t });
    },
    collect(s, x, z) { ring(s.fx, x, z, 0.2, 1.1, 0.18, col(CYAN, 0.45), null, { soft: 0.3 }); },
    chest(s, c) {
      const t = s.time.value;
      if (t - (c.ping ?? -9) > 0.72) { c.ping = t; ring(s.fx, c.x, c.z, 0.6, 4.2, 0.7, col(CYAN, 0.55), null, { soft: 0.3 }); }
      s.fx.draw({ x: c.x, y: 0.4, z: c.z, s: 2.4 + 0.3 * Math.sin(t * 4), c: col(CYAN, 0.12), shape: SH.GLOW, soft: 0.95, flat: true });
      s.fx.draw({ x: c.x, y: 0.42, z: c.z, s: 2.0, c: col(AMBER, 0.35), shape: SH.RING, soft: 0.25, flat: true, rot: t });
    },
    chestOpen(s, x, z) {
      ring(s.fx, x, z, 0.5, 6, 0.4, col(CYAN, 0.7), null, { soft: 0.3 });
      burst(s.fx, s.vr, x, z, 24, { min: 3, max: 10, lmin: 0.4, lmax: 0.9, smin: 0.1, smax: 0.2, c0: (i) => col(i % 2 ? ICE : AMBER, 0.8), drag: 2, streak: 4, shape: SH.STREAK, soft: 0.4, vy: [1, 4] });
    },
    magnetIdle(s, m) {
      const t = s.time.value, b = 0.5 + 0.08 * Math.sin(t * 5);
      s.fx.draw({ x: m.x, y: b, z: m.z, s: 1.6, c: col(CYAN, 0.18), shape: SH.GLOW, soft: 0.95 });
      s.fx.draw({ x: m.x, y: b + 0.02, z: m.z, s: 0.62, c: [0.55, 1.6, 2.2, 1], shape: SH.DIAMOND, soft: 0.15, rot: t * 2 });
      s.fx.draw({ x: m.x, y: b - 0.1, z: m.z, s: 1.5, c: col(ICE, 0.35), shape: SH.RING, soft: 0.25, flat: true, rot: -t * 3 });
    },
    magnet(s, x, z) {
      ring(s.fx, x, z, 0.5, 14, 0.6, col(CYAN, 0.7), col(ICE, 0.2, 0), { soft: 0.3 });
      ring(s.fx, x, z, 0.3, 7, 0.4, col(ICE, 0.6), null, { soft: 0.3 });
    },
    eliteMark(s, e) {
      const t = s.time.value;
      s.fx.draw({ x: e.x, y: 0.12, z: e.z, s: e.r * 3.2, c: col(E.MOLTEN, 0.14 + 0.06 * Math.sin(t * 6)), shape: SH.GLOW, soft: 0.95, flat: true });
      s.fx.draw({ x: e.x, y: 0.14, z: e.z, s: e.r * 2.6, c: col(E.AMBER, 0.45), shape: SH.RING, soft: 0.2, flat: true, rot: -t * 1.5 });
    },
    warpIn(s, x, z, k = 1) {
      ring(s.fx, x, z, 0.3, 3.5 * k, 0.35, col(E.AMBER, 0.6), null, { soft: 0.3 });
      s.fx.spawn({ x, y: 0.9, z, s0: 3 * k, s1: 0.4, life: 0.25, c0: col(E.HOT, 0.5), shape: SH.STAR4, soft: 0.6, rot: 0.4 });
    },
    orbitHit(s, x, z) {
      burst(s.fx, s.vr, x, z, 3, { min: 3, max: 8, lmin: 0.15, lmax: 0.35, smin: 0.08, smax: 0.14, c0: col(MOLTEN, 0.7), drag: 4, streak: 3, shape: SH.STREAK, soft: 0.4 });
    },
    orbitBreak(s, x, z) {
      s.fx.spawn({ x, y: 0.7, z, s0: 1, s1: 2, life: 0.25, c0: col(MOLTEN, 0.4), c1: [0.3, 0.03, 0, 0], shape: SH.GLOW, soft: 0.85 });
      burst(s.fx, s.vr, x, z, 6, { min: 3, max: 8, lmin: 0.3, lmax: 0.6, smin: 0.08, smax: 0.16, c0: col(MOLTEN, 0.8), drag: 3, streak: 4, shape: SH.STREAK, soft: 0.4 });
    },
    pullIn(s, x, z, tx, tz) {
      const dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz) || 1;
      s.fx.spawn({ x, y: 0.6, z, vx: dx / l * 9, vz: dz / l * 9, s0: 0.14, s1: 0.04, life: l / 9, c0: col(AMBER, 0.6), shape: SH.STREAK, streak: 3, soft: 0.5 });
    },
    aegisPulse(s, x, z, r) {
      ring(s.fx, x, z, r * 0.3, r * 2.4, 0.45, col(ICE, 0.6), col(CYAN, 0.3, 0), { soft: 0.3 });
    },
    playerHit(s) {
      const p = s.p;
      ring(s.fx, p.x, p.z, 0.4, 2.6, 0.2, col(RED, 0.6), null, { soft: 0.3 });
      burst(s.fx, s.vr, p.x, p.z, 6, { min: 4, max: 9, lmin: 0.2, lmax: 0.4, smin: 0.08, smax: 0.14, c0: col(HOT, 0.8), drag: 4, streak: 3, shape: SH.STREAK, soft: 0.4 });
    },
    levelUp(s) {
      const p = s.p;
      ring(s.fx, p.x, p.z, 0.5, 5.5, 0.45, col(CYAN, 0.8), col(ICE, 0.3, 0), { soft: 0.3 });
      ring(s.fx, p.x, p.z, 0.3, 3.2, 0.35, col(AMBER, 0.6), null, { soft: 0.3 });
      burst(s.fx, s.vr, p.x, p.z, 18, { min: 3, max: 8, lmin: 0.5, lmax: 1, smin: 0.08, smax: 0.16, c0: col(ICE, 0.8), drag: 2, streak: 3, shape: SH.STREAK, soft: 0.4, vy: [2, 5] });
    },
    evolve(s) {
      const p = s.p;
      ring(s.fx, p.x, p.z, 1, 16, 0.7, col(ICE, 0.9), col(CYAN, 0.3, 0), { soft: 0.3 });
      ring(s.fx, p.x, p.z, 0.5, 9, 0.5, col(AMBER, 0.8), null, { soft: 0.3 });
      s.fx.spawn({ x: p.x, y: 1.2, z: p.z, s0: 12, s1: 1, life: 0.35, c0: col(ICE, 0.55), shape: SH.STAR4, soft: 0.6, rot: 0.3 });
      burst(s.fx, s.vr, p.x, p.z, 40, { min: 4, max: 16, lmin: 0.5, lmax: 1.2, smin: 0.1, smax: 0.2, c0: (i) => col(i % 2 ? ICE : AMBER, 0.8), drag: 2, streak: 4, shape: SH.STREAK, soft: 0.4 });
    },
    engine(s) {
      const p = s.p, fx = s.fx, sx = Math.sin(p.ang), sz = Math.cos(p.ang), fl = 0.85 + 0.15 * Math.sin(s.time.value * 47), th = 0.55 + 0.45 * p.thrust;
      for (const side of [1, -1]) {
        const ox = Math.cos(p.ang) * 0.56 * side, oz = -Math.sin(p.ang) * 0.56 * side;
        const x = p.x + ox - sx * 1.15, z = p.z + oz - sz * 1.15;
        fx.draw({ x, y: 0.35, z, s: 0.7 * fl * th, c: col(CYAN, 0.28), shape: SH.GLOW, soft: 0.9 });
        fx.draw({ x: x - sx * 0.4, y: 0.36, z: z - sz * 0.4, s: 0.24, len: 1.25 * fl * th + 0.2, dx: -sx, dz: -sz, c: col(ICE, 0.75), shape: SH.STREAK, soft: 0.5 });
      }
    },
    // ---------------------------------------------------------------- enemy shots, telegraphs, shields, bosses, galaxies
    bullet(s, b) {
      const fx = s.fx, l = Math.hypot(b.vx, b.vz) || 1, k = b.r / 0.42, t = s.time.value;
      fx.draw({ x: b.x, y: 0.55, z: b.z, s: 2.2 * b.r * (1 + 0.12 * Math.sin(t * 20 + b.ph)), c: col(E.MOLTEN, 0.2), shape: SH.GLOW, soft: 0.9 });
      fx.draw({ x: b.x - b.vx / l * 0.3 * k, y: 0.55, z: b.z - b.vz / l * 0.3 * k, s: b.r * 1.0, len: 0.8 * k + l * 0.05, dx: -b.vx / l, dz: -b.vz / l, c: col(E.MOLTEN, 0.5), shape: SH.STREAK, soft: 0.5 });
      fx.draw({ x: b.x, y: 0.57, z: b.z, s: b.r * 1.7, c: col(E.MOLTEN, 0.85), shape: SH.DISC, soft: 0.35 });
      fx.draw({ x: b.x, y: 0.58, z: b.z, s: b.r * 0.8, c: col(E.HOT, 0.7), shape: SH.DISC, soft: 0.4 });
    },
    bulletPop(s, x, z) {
      s.fx.spawn({ x, y: 0.6, z, s0: 0.9, s1: 0.1, life: 0.14, c0: col(E.HOT, 0.6), shape: SH.STAR4, soft: 0.5, rot: s.vr.range(0, 1) });
    },
    enemyMuzzle(s, x, z, k = 1) {
      s.fx.spawn({ x, y: 0.7, z, s0: 1.3 * k, s1: 0.2, life: 0.12, c0: col(E.HOT, 0.6), shape: SH.STAR4, soft: 0.5, rot: s.vr.range(0, 1) });
      s.fx.spawn({ x, y: 0.6, z, s0: 1.6 * k, s1: 0.4, life: 0.18, c0: col(E.MOLTEN, 0.35), shape: SH.GLOW, soft: 0.85 });
    },
    charge(s, x, z, k) { s.fx.draw({ x, y: 0.7, z, s: 0.4 + 1.1 * k, c: col(E.HOT, 0.25 + 0.6 * k), shape: SH.GLOW, soft: 0.7 }); },
    tele(s, t) {
      const fx = s.fx, rb = s.rb, f = Math.min(1, t.t / t.max), blink = 0.75 + 0.25 * Math.sin(s.time.value * 30);
      const C = t.col === 'storm' ? [1.2, 1.5, 3.0] : E.MOLTEN;
      if (t.kind === 'lane') {
        const bx = t.x + t.dx * t.len, bz = t.z + t.dz * t.len;
        rb.stroke([[t.x, t.z], [bx, bz]], t.w, col(C, 0.16 * blink), { y: 0.06, add: 1, core: 0.0 });
        rb.stroke([[t.x, t.z], [t.x + t.dx * t.len * f, t.z + t.dz * t.len * f]], t.w * 0.55, col(C, 0.42), { y: 0.07, add: 1, core: 0.2 });
        rb.stroke([[t.x - t.dz * t.w * 0.5, t.z + t.dx * t.w * 0.5], [bx - t.dz * t.w * 0.5, bz + t.dx * t.w * 0.5]], 0.07, col(C, 0.7 * blink), { y: 0.08 });
        rb.stroke([[t.x + t.dz * t.w * 0.5, t.z - t.dx * t.w * 0.5], [bx + t.dz * t.w * 0.5, bz - t.dx * t.w * 0.5]], 0.07, col(C, 0.7 * blink), { y: 0.08 });
      } else if (t.kind === 'ring') {
        fx.draw({ x: t.x, y: 0.08, z: t.z, s: t.r * 2, c: col(C, 0.55 * blink), shape: SH.RING, soft: 0.12, flat: true });
        fx.draw({ x: t.x, y: 0.07, z: t.z, s: t.r * 2 * f, c: col(C, 0.22), shape: SH.DISC, soft: 0.4, flat: true });
      } else if (t.kind === 'arc') {
        const n = 10;
        for (let i = 0; i <= n; i++) {
          const a = t.a0 + (t.a1 - t.a0) * (i / n), ca = Math.cos(a), sa = Math.sin(a);
          rb.stroke([[t.x + ca * 3, t.z + sa * 3], [t.x + ca * t.r, t.z + sa * t.r]], 0.09, col(C, (i / n <= f ? 0.55 : 0.18) * blink), { y: 0.07 });
        }
        const arc = [];
        for (let i = 0; i <= 24; i++) { const a = t.a0 + (t.a1 - t.a0) * (i / 24); arc.push([t.x + Math.cos(a) * t.r, t.z + Math.sin(a) * t.r]); }
        rb.stroke(arc, 0.12, col(C, 0.7 * blink), { y: 0.08 });
      }
    },
    shield(s, e) {
      const k = e.shMax > 0 ? Math.max(0.35, e.sh / e.shMax) : 1, t = s.time.value, R = e.r * 2.6;
      s.fx.draw({ x: e.x, y: 0.7, z: e.z, s: R, c: col(SHIELD, 0.1 + 0.12 * (e.shHit || 0)), shape: SH.GLOW, soft: 0.85 });
      s.fx.draw({ x: e.x, y: 0.7, z: e.z, s: R * 0.95, c: col(SHIELD, (0.32 + 0.4 * (e.shHit || 0)) * k), shape: SH.RING, soft: 0.25, rot: t * 0.8 });
    },
    shieldPop(s, x, z, r) {
      ring(s.fx, x, z, r * 1.2, r * 3.2, 0.3, col(SHIELD, 0.7), null, { soft: 0.3, flat: false, y: 0.7 });
      burst(s.fx, s.vr, x, z, 10, { min: 3, max: 8, lmin: 0.2, lmax: 0.45, smin: 0.08, smax: 0.14, c0: col(SHIELD, 0.8), drag: 3, streak: 3, shape: SH.STREAK, soft: 0.4, y: 0.7 });
    },
    wardenAura(s, e, R) {
      const t = s.time.value;
      s.fx.draw({ x: e.x, y: 0.06, z: e.z, s: R * 2, c: col(SHIELD, 0.18), shape: SH.RING, soft: 0.2, flat: true, rot: -t });
      s.fx.draw({ x: e.x, y: 0.05, z: e.z, s: R * 2, c: col(SHIELD, 0.04), shape: SH.DISC, soft: 0.6, flat: true });
    },
    tether(s, a, b) {
      s.rb.stroke([[a.x, a.z], [b.x, b.z]], 0.08, col(SHIELD, 0.4), { y: 0.6, flick: 0.4 });
    },
    explode(s, x, z, r, big = false) {
      const fx = s.fx;
      fx.spawn({ x, y: 0.8, z, s0: r * 1.6, s1: 0.5, life: 0.1, c0: col(E.HOT, 0.6), shape: SH.GLOW, soft: 0.7 });
      fx.spawn({ x, y: 0.7, z, s0: r, s1: r * 2.4, life: 0.5, c0: col(E.MOLTEN, 0.45), c1: [0.3, 0.03, 0, 0], shape: SH.GLOW, soft: 0.85, ease: 0.5 });
      ring(fx, x, z, 0.4, r * 2.3, 0.35, col(E.HOT, 0.65), col(E.MOLTEN, 0.4, 0), { soft: 0.25 });
      for (let i = 0; i < (big ? 6 : 3); i++) smoke(s, x, z, r * 0.6);
      burst(fx, s.vr, x, z, big ? 30 : 16, { min: 4, max: big ? 16 : 11, lmin: 0.3, lmax: 0.8, smin: 0.1, smax: 0.2, c0: (i) => col(i % 3 ? E.MOLTEN : E.HOT, 0.8), drag: 2.5, streak: 4, shape: SH.STREAK, soft: 0.4, y: 0.9 });
      fx.spawn({ x, y: 0.05, z, s0: r * 1.8, s1: r * 2.1, life: 1.4, c0: [0.0, 0.0, 0.0, 0.55], c1: [0, 0, 0, 0], shape: SH.GLOW, add: 0, soft: 0.8, flat: true });
    },
    strike(s, x, z, r) {
      const fx = s.fx, B = [1.6, 1.9, 3.0];
      fx.spawn({ x, y: 0.6, z, s0: r * 2.6, s1: 0.6, life: 0.18, c0: col(B, 0.7), shape: SH.GLOW, soft: 0.7 });
      ring(fx, x, z, 0.4, r * 2.6, 0.32, col(B, 0.8), null, { soft: 0.25 });
      burst(fx, s.vr, x, z, 14, { min: 4, max: 12, lmin: 0.15, lmax: 0.4, smin: 0.08, smax: 0.15, c0: col(B, 0.9), drag: 4, streak: 3, shape: SH.STREAK, soft: 0.4, y: 0.5 });
      fx.spawn({ x, y: 0.05, z, s0: r * 1.4, s1: r * 1.6, life: 1.2, c0: [0, 0, 0, 0.5], c1: [0, 0, 0, 0], shape: SH.GLOW, add: 0, soft: 0.8, flat: true });
    },
    strikeBolt(s, b) {
      const fx = s.fx, f = 1 - b.t / b.max, B = [1.6, 1.9, 3.0];
      let px = b.x, py = 0, pz = b.z;
      for (let i = 0; i < 7; i++) {
        const nx = b.x + Math.sin(b.seed * 13 + i * 2.7 + s.time.value * 40) * 0.45, ny = py + 1.9, nz = pz - 0.25;
        const dx = nx - px, dy = ny - py, dz = nz - pz, l = Math.hypot(dx, dy, dz);
        fx.draw({ x: (px + nx) / 2, y: (py + ny) / 2, z: (pz + nz) / 2, s: 0.34 * f + 0.08, len: l, dx: dx / l, dy: dy / l, dz: dz / l, c: col(B, 1.1 * f), shape: SH.STREAK, soft: 0.3 });
        px = nx; py = ny; pz = nz;
      }
    },
    puddle(s, h) {
      const f = Math.min(1, h.t / 0.2) * Math.min(1, (h.max - h.t) / 0.6), t = s.time.value;
      s.fx.draw({ x: h.x, y: 0.05, z: h.z, s: h.r * 2.3, c: col(E.MOLTEN, 0.22 * f), shape: SH.GLOW, soft: 0.85, flat: true });
      s.fx.draw({ x: h.x, y: 0.06, z: h.z, s: h.r * 1.5, c: col(E.HOT, 0.14 * f * (0.8 + 0.2 * Math.sin(t * 9 + h.x))), shape: SH.DISC, soft: 0.6, flat: true });
    },
    sweep(s, w) {
      const a = w.a, ca = Math.cos(a), sa = Math.sin(a), bx = w.x + ca * w.R, bz = w.z + sa * w.R, t = s.time.value;
      s.rb.stroke([[w.x + ca * 2.2, w.z + sa * 2.2], [bx, bz]], w.w * 2.4, col(E.MOLTEN, 0.35), { y: 0.65, core: 0.0 });
      s.rb.stroke([[w.x + ca * 2.2, w.z + sa * 2.2], [bx, bz]], w.w, col(E.HOT, 0.95), { y: 0.66, core: 0.5, flick: 0.3 });
      s.fx.draw({ x: bx, y: 0.6, z: bz, s: 1.6 + 0.3 * Math.sin(t * 40), c: col(E.HOT, 0.6), shape: SH.STAR4, soft: 0.5, rot: t * 4 });
      if (s.vr.next() < 0.5) s.fx.spawn({ x: bx, y: 0.5, z: bz, vx: s.vr.range(-4, 4), vz: s.vr.range(-4, 4), s0: 0.12, s1: 0, life: 0.3, c0: col(E.MOLTEN, 0.8), shape: SH.STREAK, streak: 3, soft: 0.4 });
    },
    vortex(s, x, z, R) {
      const t = s.time.value;
      for (let i = 0; i < 16; i++) {
        const seed = i * 0.6180339, life = (seed * 4.3 + t * 0.6) % 1, rr = R * (1 - life) + 3.5, a = seed * TAU * 3 - life * 4;
        s.fx.draw({ x: x + Math.cos(a) * rr, y: 0.3, z: z + Math.sin(a) * rr, s: 0.16, len: 0.8, dx: Math.sin(a), dz: -Math.cos(a), c: col(E.AMBER, 0.35, Math.min(1, life * 3)), shape: SH.STREAK, soft: 0.5 });
      }
      s.fx.draw({ x, y: 0.04, z, s: R * 2, c: col(E.MOLTEN, 0.05), shape: SH.GLOW, soft: 0.9, flat: true });
    },
    bossIn(s, e) {
      ring(s.fx, e.x, e.z, 1, e.r * 5, 0.7, col(E.AMBER, 0.8), col(E.MOLTEN, 0.3, 0), { soft: 0.3 });
      s.fx.spawn({ x: e.x, y: 1.2, z: e.z, s0: e.r * 5, s1: 0.5, life: 0.4, c0: col(E.HOT, 0.6), shape: SH.STAR4, soft: 0.6, rot: 0.4 });
    },
    bossDeath(s, e) {
      const fx = s.fx, r = s.vr, k = e.r;
      fx.spawn({ x: e.x, y: 1, z: e.z, s0: k * 7, s1: 1, life: 0.3, c0: col(E.HOT, 0.75), shape: SH.STAR4, soft: 0.6, rot: 0.3 });
      for (let i = 0; i < 3; i++) ring(fx, e.x, e.z, 1 + i, k * (6 + i * 3), 0.6 + i * 0.25, col(i ? E.MOLTEN : E.HOT, 0.8 - i * 0.15), col(E.MOLTEN, 0.2, 0), { soft: 0.3 });
      for (let i = 0; i < 8; i++) { const a = r.range(0, TAU), d = r.range(0, k); this.explode(s, e.x + Math.cos(a) * d, e.z + Math.sin(a) * d, r.range(1.2, 2.4), true); }
      s.spawnChunks(e.x, e.z, 30, 'cWreck', { hot: 1, min: 3, max: 14, smin: 0.2, smax: 0.55, lmin: 2, lmax: 4 });
    },
    phase(s, e) {
      ring(s.fx, e.x, e.z, 1, e.r * 6, 0.55, col(E.HOT, 0.8), col(E.MOLTEN, 0.3, 0), { soft: 0.28 });
    },
    warpStreaks(s, k, cx, cz) {
      const fx = s.fx, r = s.vr;
      for (let i = 0; i < Math.round(26 * k); i++) {
        const a = r.range(0, TAU), d = r.range(4, 22), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
        fx.spawn({ x, y: r.range(0.3, 3), z, vx: Math.cos(a) * 40 * k, vz: Math.sin(a) * 40 * k, s0: 0.12, s1: 0.04, life: 0.25, c0: col(ICE, 0.9), shape: SH.STREAK, streak: 6, soft: 0.4 });
      }
    },
    dashTrail(s, e) {
      const l = Math.hypot(e.vx, e.vz) || 1, k = e.r / 0.7;
      s.fx.spawn({ x: e.x - e.vx / l * e.r, y: 0.45, z: e.z - e.vz / l * e.r, vx: -e.vx * 0.1, vz: -e.vz * 0.1, s0: 0.5 * k, s1: 0.05, life: 0.28, c0: col(E.MOLTEN, 0.55), shape: SH.GLOW, soft: 0.8 });
      if (s.vr.next() < 0.5) s.fx.spawn({ x: e.x + s.vr.range(-0.3, 0.3) * k, y: 0.5, z: e.z + s.vr.range(-0.3, 0.3) * k, vx: -e.vx * 0.3 + s.vr.range(-2, 2), vz: -e.vz * 0.3 + s.vr.range(-2, 2), s0: 0.1, s1: 0.0, life: 0.3, c0: col(E.HOT, 0.8), shape: SH.STREAK, streak: 3, soft: 0.4, drag: 2 });
    },
    summon(s, x, z, r) {
      ring(s.fx, x, z, r, r * 3.2, 0.45, col(E.AMBER, 0.65), col(E.MOLTEN, 0.3, 0), { soft: 0.3 });
      s.fx.spawn({ x, y: 0.8, z, s0: r * 3, s1: 0.4, life: 0.2, c0: col(E.HOT, 0.45), shape: SH.STAR4, soft: 0.6, rot: 0.3 });
    },
    consume(s, x, z) {
      s.fx.spawn({ x, y: 0.4, z, s0: 0.9, s1: 0.1, life: 0.25, c0: col(E.AMBER, 0.6), shape: SH.GLOW, soft: 0.7 });
    },
    ambient(s, dt, cx, cz) {
      const fx = s.fx, r = s.vr;
      if (r.next() < dt * 14) fx.spawn({ x: cx + r.range(-16, 16), y: r.range(-1, 2), z: cz + r.range(-26, 22), vx: r.range(0.2, 0.9), vy: 0, vz: r.range(-0.9, -0.2), s0: r.range(0.06, 0.16), s1: 0.01, life: r.range(2.5, 5), c0: col(E.EMBER, r.range(0.25, 0.6)), shape: SH.GLOW, soft: 0.5 });
      if (r.next() < dt * 6) fx.spawn({ x: cx + r.range(-16, 16), y: r.range(0, 2), z: cz + r.range(-26, 22), vx: r.range(0.1, 0.5), vz: r.range(-0.5, -0.1), s0: r.range(0.08, 0.18), s1: 0.05, life: r.range(3, 5), c0: [0.05, 0.045, 0.04, 0.8], c1: [0.03, 0.03, 0.03, 0], shape: SH.SQUARE, add: 0, soft: 0.5, rot: r.range(0, TAU), spin: 2 });
    },
  },
};
Object.assign(theme.vfx, vfx3);
export default theme;
