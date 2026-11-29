// The world around the play plane: sky, parallax star layers, nebulae, a hero body per galaxy,
// drifting deep props and shared lighting. Everything below the plane is real 3D, so moving reads as depth.
import * as THREE from 'three';
import { NOISE, STARS } from '../engine/glsl.js';
import { makeMat } from '../engine/materials.js';
import { part, merge, rock } from '../engine/geo.js';
import { RNG, TAU } from '../engine/rng.js';

export const SHARED = {
  uLightDir: { value: new THREE.Vector3(-0.62, 0.5, 0.6).normalize() },
  uFill: { value: new THREE.Color(0x0b1d30) },
  uFillDir: { value: new THREE.Vector3(0.6, 0.55, -0.55).normalize() },
  uKey: { value: new THREE.Color(1, 1, 1) },
  uFogCol: { value: new THREE.Color(0, 0, 0) },
  uFogD: { value: new THREE.Vector2(70, 175) },
};

// ---------------------------------------------------------------- galaxies
export const GALAXIES = [
  { id: 'slag', name: 'Slag Belt', note: 'The forge where every run begins',
    sky: { top: [0.012, 0.005, 0.005], bot: [0.003, 0.0015, 0.002], a: [0.06, 0.014, 0.004], b: [0.025, 0.006, 0.016], neb: 1 },
    stars: [[1.0, 0.72, 0.52], [0.62, 0.66, 0.85]], dust: [1.0, 0.42, 0.14], nebCol: [[0.55, 0.12, 0.03], [0.3, 0.06, 0.12]],
    hero: { kind: 0, ndc: [-0.98, -0.62], size: 0.95, dim: 0.5, c1: [1.7, 0.42, 0.07], c2: [0.45, 0.04, 0.01], glow: [1.0, 0.24, 0.04], ring: false, disk: false },
    props: 'rock', light: { dir: [-0.55, 0.5, -0.45], fill: 0x0b1d30, key: [1.0, 0.92, 0.85], fog: [0.022, 0.008, 0.006] } },
  { id: 'storm', name: 'Storm Reach', note: 'Lightning strikes after a warning · Raiders and Gunships carry shields', twist: 'storm',
    sky: { top: [0.004, 0.007, 0.022], bot: [0.0015, 0.002, 0.007], a: [0.02, 0.06, 0.2], b: [0.08, 0.025, 0.16], neb: 1.15 },
    stars: [[0.62, 0.78, 1.0], [0.92, 0.8, 1.0]], dust: [0.35, 0.62, 1.3], nebCol: [[0.08, 0.2, 0.7], [0.32, 0.08, 0.55]],
    hero: { kind: 1, ndc: [0.95, -0.55], size: 0.9, dim: 1, c1: [0.32, 0.55, 1.25], c2: [0.05, 0.05, 0.22], glow: [0.2, 0.45, 1.3], ring: true, disk: false },
    props: 'ice', light: { dir: [0.6, 0.55, -0.5], fill: 0x1a2a6a, key: [0.82, 0.9, 1.08], fog: [0.006, 0.012, 0.035] } },
  { id: 'shard', name: 'Shard Field', note: 'Twice the asteroids · Mites often split in two when they die', twist: 'shard',
    sky: { top: [0.003, 0.013, 0.013], bot: [0.0015, 0.004, 0.006], a: [0.012, 0.085, 0.075], b: [0.04, 0.03, 0.09], neb: 1 },
    stars: [[0.6, 1.0, 0.95], [0.9, 0.9, 1.0]], dust: [0.4, 1.15, 1.05], nebCol: [[0.04, 0.4, 0.36], [0.15, 0.12, 0.45]],
    hero: { kind: 2, ndc: [-0.95, 0.42], size: 0.85, dim: 1, c1: [0.55, 1.15, 1.15], c2: [0.04, 0.14, 0.2], glow: [0.25, 0.9, 1.0], ring: false, disk: false },
    props: 'crystal', light: { dir: [-0.5, 0.6, -0.5], fill: 0x0c3a3a, key: [0.85, 1.0, 1.0], fog: [0.004, 0.018, 0.02] } },
  { id: 'maw', name: 'The Maw', note: 'A drifting black hole pulls everything · Darters dash twice', twist: 'maw',
    sky: { top: [0.009, 0.002, 0.013], bot: [0.002, 0.001, 0.004], a: [0.09, 0.02, 0.1], b: [0.13, 0.045, 0.012], neb: 1.1 },
    stars: [[1.0, 0.72, 0.92], [0.82, 0.72, 1.0]], dust: [1.15, 0.45, 0.95], nebCol: [[0.5, 0.08, 0.45], [0.6, 0.2, 0.04]],
    hero: { kind: 3, ndc: [0.35, 0.5], size: 0.34, dim: 1, c1: [2.4, 1.05, 0.32], c2: [0.7, 0.1, 0.45], glow: [1.0, 0.35, 0.65], ring: false, disk: true },
    props: 'wreck', light: { dir: [0.25, 0.6, -0.65], fill: 0x2a0d33, key: [1.0, 0.85, 1.0], fog: [0.014, 0.004, 0.018] } },
];
export const galaxyOf = (g) => GALAXIES[(g - 1) % GALAXIES.length];
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
// galaxies loop after the fourth, harder each lap: Slag Belt II, Storm Reach II…
export const galaxyTitle = (g) => { const G = galaxyOf(g), lap = Math.floor((g - 1) / GALAXIES.length); return G.name + (lap ? ' ' + (ROMAN[lap + 1] || lap + 1) : ''); };

// Ink Nova colours per galaxy (flat, no tone mapping): sky bands, a little nebula tint, planet and ring
const INK_SKY = {
  slag: { top: [0.13, 0.16, 0.36], bot: [0.05, 0.06, 0.16], neb: [0.08, 0.03, 0.06], p1: [0.96, 0.66, 0.2], p2: [0.55, 0.26, 0.16], r1: [0.98, 0.9, 0.72], r2: [0.85, 0.42, 0.2] },
  storm: { top: [0.12, 0.15, 0.42], bot: [0.04, 0.05, 0.2], neb: [0.05, 0.04, 0.12], p1: [0.6, 0.68, 0.98], p2: [0.26, 0.26, 0.6], r1: [0.95, 0.92, 0.82], r2: [0.6, 0.5, 0.9] },
  shard: { top: [0.06, 0.24, 0.32], bot: [0.02, 0.08, 0.14], neb: [0.02, 0.08, 0.07], p1: [0.4, 0.88, 0.78], p2: [0.12, 0.42, 0.45], r1: [0.9, 0.98, 0.85], r2: [0.4, 0.7, 0.9] },
  maw: { top: [0.26, 0.1, 0.34], bot: [0.08, 0.03, 0.15], neb: [0.1, 0.02, 0.08], p1: [0.98, 0.5, 0.68], p2: [0.5, 0.18, 0.4], r1: [0.98, 0.86, 0.6], r2: [0.95, 0.45, 0.3] },
};

// ---------------------------------------------------------------- shaders
const SKY = /* glsl */ `
uniform float uTime, uWarp, uInk; uniform vec2 uRes, uCam; uniform vec3 uTop, uBot, uNA, uNB; uniform float uNeb;
${NOISE}
${STARS}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(asp, 1.0);
  vec2 cam = vec2(uCam.x, -uCam.y) * 0.0022;
  if (uInk > 0.5) {
    // Ink Nova: posterised bands, a halftone dot field that drifts with you, and cream star crosses
    float y = smoothstep(-0.75, 0.85, p.y + 0.04 * sin(p.x * 3.0 + uCam.x * 0.01));
    float b = floor(y * 5.0) / 4.0;
    vec3 c = mix(uBot, uTop, b);
    vec2 hp = (gl_FragCoord.xy + vec2(uCam.x, -uCam.y) * 0.9 * uRes.y / 900.0) / (13.0 * uRes.y / 900.0);
    vec2 g = fract(hp) - 0.5;
    float dr = 0.1 + 0.22 * smoothstep(0.7, 0.0, y);
    c = mix(c, uTop * 1.5 + 0.015, step(length(g), dr) * 0.55);
    float n1 = fbm3l(vec3(p * 1.4 + cam, uTime * 0.01));
    c = mix(c, uNA * 3.0 + c * 0.6, step(0.42, n1) * 0.55 * uNeb);
    float h;
    float s1 = starLayer(p * 28.0 + cam * 4.0, 0.16, 1.4 * uRes.y / 1688.0 * 2.0, uRes.y / 28.0, uTime, h);
    c = mix(c, vec3(0.98, 0.92, 0.8), step(0.45, s1));
    c += vec3(0.9, 0.8, 0.3) * uWarp * 0.25 * step(0.6, fract(p.y * 30.0 + uTime * 8.0));
    gl_FragColor = vec4(c, 1.0);
    return;
  }
  vec3 col = mix(uBot, uTop, smoothstep(-0.7, 0.8, p.y));
  vec2 q = p * 1.25 + cam;
  float n1 = fbm3l(vec3(q * 1.2, uTime * 0.008));
  float n2 = fbm3l(vec3(q * 2.6 + 7.0, uTime * 0.011));
  col += uNA * smoothstep(-0.15, 0.85, n1) * uNeb;
  col += uNB * smoothstep(0.05, 0.9, n2) * uNeb * 0.85;
  float px = uRes.y; float h;
  float s1 = starLayer(p * 34.0 + cam * 4.0, 0.2, 1.1 * uRes.y / 1688.0 * 2.0, px / 34.0, uTime, h);
  col += mix(vec3(0.8, 0.66, 0.55), vec3(0.55, 0.65, 0.95), h) * s1 * 0.22;
  float v = length(p * vec2(1.0, 0.8));
  col *= 1.0 - 0.45 * smoothstep(0.35, 1.0, v);
  col += vec3(0.25, 0.5, 1.0) * uWarp * 0.16 * smoothstep(0.9, 0.0, v);
  gl_FragColor = vec4(col, 1.0);
}`;

const PT_V = /* glsl */ `
uniform vec3 uCenter, uCA, uCB; uniform float uSpan, uSize, uPix, uTime, uAlpha;
attribute float aSeed; attribute float aMix;
varying vec3 vCol;
void main(){
  vec3 p = position;
  p.x = mod(p.x - uCenter.x + 0.5 * uSpan, uSpan) - 0.5 * uSpan + uCenter.x;
  p.z = mod(p.z - uCenter.z + 0.5 * uSpan, uSpan) - 0.5 * uSpan + uCenter.z;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float tw = 0.65 + 0.35 * sin(uTime * (0.7 + aSeed * 2.4) + aSeed * 61.0);
  gl_PointSize = clamp(uSize * (0.45 + aSeed) * uPix / -mv.z, 1.0, 64.0);
  vCol = mix(uCA, uCB, aMix) * tw * uAlpha * (0.4 + 0.6 * aSeed);
}`;
const PT_F = /* glsl */ `
uniform float uInk;
varying vec3 vCol;
void main(){
  vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0;
  if (d > 1.0) discard;
  if (uInk > 0.5) { if (d > 0.55) discard; gl_FragColor = vec4(vCol * 0.9, 1.0); return; }
  float a = exp(-d * d * 5.0) * 0.7 + exp(-d * d * 34.0);
  gl_FragColor = vec4(vCol * a, a);
}`;

const NEB_V = /* glsl */ `
uniform vec3 uCenter; uniform float uSpan;
varying vec2 vUv; varying float vSeed;
void main(){
  vUv = uv;
  vec3 c = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
  vSeed = fract(c.x * 0.0137 + c.z * 0.0071);
  vec3 w = c;
  w.x = mod(c.x - uCenter.x + 0.5 * uSpan, uSpan) - 0.5 * uSpan + uCenter.x;
  w.z = mod(c.z - uCenter.z + 0.5 * uSpan, uSpan) - 0.5 * uSpan + uCenter.z;
  mat3 R = mat3(instanceMatrix);
  vec3 pos = w + R * position;
  gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
}`;
const NEB_F = /* glsl */ `
uniform float uTime, uAmt; uniform vec3 uNA, uNB;
varying vec2 vUv; varying float vSeed;
${NOISE}
void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float n = fbm3l(vec3(p * 1.6 + vSeed * 20.0, uTime * 0.015 + vSeed));
  float n2 = fbm3l(vec3(p * 3.4 - vSeed * 9.0, uTime * 0.02));
  float a = smoothstep(1.0, 0.25, r) * smoothstep(-0.2, 0.8, n) * (0.6 + 0.4 * n2);
  vec3 c = mix(uNA, uNB, smoothstep(-0.3, 0.6, n2 + vSeed - 0.5));
  gl_FragColor = vec4(c * a * uAmt, 0.0);
}`;

const HERO_V = /* glsl */ `
varying vec3 vN; varying vec3 vP; varying vec3 vW;
void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const HERO_F = /* glsl */ `
uniform float uTime, uKind, uDim, uInk; uniform vec3 uC1, uC2, uGlow, uL;
varying vec3 vN; varying vec3 vP; varying vec3 vW;
${NOISE}
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float mu = clamp(dot(N, V), 0.0, 1.0);
  float rim = pow(1.0 - mu, 3.0);
  vec3 col;
  if (uInk > 0.5) {
    // a flat two-tone planet with a terminator, a few bands and an ink rim
    float lam = dot(N, normalize(uL));
    float bands = step(0.5, fract(vP.y * 3.0 + 0.15 * snoise(vP * 2.0)));
    col = lam > 0.05 ? mix(uC1, uC1 * 0.86, bands * 0.6) : uC2;
    if (lam > 0.62) col = mix(col, vec3(1.0, 0.97, 0.9), 0.35);
    if (mu < 0.2) col = vec3(0.05, 0.04, 0.08);
    gl_FragColor = vec4(col, 1.0);
    return;
  }
  if (uKind < 0.5) {
    float gran = fbm3(vP * 7.0 + vec3(0.0, uTime * 0.03, 0.0)) * 0.5 + 0.5;
    float cells = fbm3l(vP * 18.0 + uTime * 0.05) * 0.5 + 0.5;
    float spots = smoothstep(0.66, 0.84, fbm3l(vP * 2.6 + 4.0 + uTime * 0.01) * 0.5 + 0.5);
    col = mix(uC2, uC1, gran * 0.85 + cells * 0.25) * (0.22 + 0.78 * pow(mu, 0.6)) * (1.0 - spots * 0.7);
    col += uGlow * rim * 1.2;
  } else {
    float lam = clamp(dot(N, normalize(uL)) * 0.6 + 0.4, 0.0, 1.0);
    lam = smoothstep(0.0, 1.0, lam);
    if (uKind < 1.5) {
      float w = fbm3l(vP * vec3(1.2, 7.0, 1.2) + vec3(uTime * 0.02, 0.0, 0.0));
      float bands = 0.5 + 0.5 * sin(vP.y * 16.0 + w * 4.0);
      col = mix(uC2, uC1, bands * 0.75 + 0.25 * w) * lam;
      float storm = smoothstep(0.82, 0.98, fbm3l(vP * 5.0 + uTime * 0.05) * 0.5 + 0.5);
      col += vec3(0.9, 1.2, 1.6) * storm * step(0.97, fract(uTime * 0.7 + vP.x * 3.0)) * 0.6;
    } else if (uKind < 2.5) {
      float c1 = abs(snoise(vP * 3.5));
      float c2 = abs(snoise(vP * 9.0 + 3.0));
      float cracks = (1.0 - smoothstep(0.0, 0.06, c1)) + 0.5 * (1.0 - smoothstep(0.0, 0.05, c2));
      col = mix(uC2, uC1 * 0.55, 0.5 + 0.5 * snoise(vP * 1.7)) * lam + uC1 * cracks * (0.35 + 0.65 * lam);
    } else {
      col = vec3(0.0);
    }
    col += uGlow * rim * (uKind > 2.5 ? 2.2 : 0.9);
  }
  gl_FragColor = vec4(col * uDim, 1.0);
}`;

const DISK_F = /* glsl */ `
uniform float uTime; uniform vec3 uC1, uC2;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p), a = atan(p.y, p.x);
  float t = (r - 0.38) / 0.62;
  if (t < 0.0 || t > 1.0) discard;
  float sw = fbm3l(vec3(cos(a - uTime * 0.4 - 2.0 / (r + 0.1)) * 2.0, sin(a - uTime * 0.4 - 2.0 / (r + 0.1)) * 2.0, r * 8.0)) * 0.5 + 0.5;
  vec3 c = mix(uC1, uC2, smoothstep(0.0, 0.9, t)) * (0.25 + 0.95 * sw * sw);
  c *= smoothstep(1.0, 0.75, t) * smoothstep(0.0, 0.06, t);
  c += vec3(2.6, 2.2, 1.8) * exp(-t * 26.0) * 0.8;
  gl_FragColor = vec4(c, 0.0);
}`;
const DISK_V = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`;
const RING_F = /* glsl */ `
uniform vec3 uC1, uC2; uniform float uInk; varying vec2 vUv;
void main(){
  vec2 p = (vUv - 0.5) * 2.0; float r = length(p);
  float t = (r - 0.55) / 0.45; if (t < 0.0 || t > 1.0) discard;
  if (uInk > 0.5) {
    if (t > 0.42 && t < 0.5) discard;
    vec3 c = t < 0.06 || t > 0.94 || abs(t - 0.4) < 0.025 || abs(t - 0.52) < 0.025 ? vec3(0.05, 0.04, 0.08) : mix(uC1, uC2, step(0.5, t));
    gl_FragColor = vec4(c, 1.0); return;
  }
  float b = 0.5 + 0.5 * sin(t * 60.0) * sin(t * 23.0 + 1.0);
  vec3 c = mix(uC1, uC2, t) * (0.25 + 0.6 * b) * smoothstep(0.0, 0.1, t) * smoothstep(1.0, 0.85, t);
  gl_FragColor = vec4(c * 0.55, 0.0);
}`;

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.35)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const v3 = (a) => new THREE.Vector3(...a);
const c3 = (a) => new THREE.Color(...a);

export class Env {
  constructor(scene, time, o = {}) {
    this.scene = scene; this.time = time;
    this.lite = !!o.lite; this.ink = !!o.ink;
    const INKU = { value: this.ink ? 1 : 0 };
    this.center = { value: new THREE.Vector3() };
    this.pix = { value: 800 };
    this.warp = { value: 0 };
    this.lag = new THREE.Vector3();
    const r = new RNG(77);

    // sky (screen-space, far behind everything)
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { uTime: time, uWarp: this.warp, uInk: INKU, uRes: { value: new THREE.Vector2(1, 1) }, uCam: { value: new THREE.Vector2() }, uTop: { value: v3([0, 0, 0]) }, uBot: { value: v3([0, 0, 0]) }, uNA: { value: v3([0, 0, 0]) }, uNB: { value: v3([0, 0, 0]) }, uNeb: { value: 1 } },
      vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: SKY, depthTest: false, depthWrite: false,
    });
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const sky = new THREE.Mesh(tri, this.skyMat); sky.frustumCulled = false; sky.renderOrder = -100; scene.add(sky);

    // parallax point layers: deep stars, mid stars, dust just under the plane, motes above it
    const k = this.lite ? 0.6 : 1;
    this.layers = [
      this.points(Math.round(760 * k), 560, -260, -150, 1.9, r),
      this.points(Math.round(560 * k), 240, -80, -40, 0.62, r),
      this.points(Math.round(300 * k), 110, -16, -5, 0.2, r),
      this.points(Math.round(46 * k), 80, 7, 16, 0.16, r),
    ];
    this.layers[3].material.uniforms.uAlpha.value = 0.35;
    for (const L of this.layers) { L.material.uniforms.uInk = INKU; L.material.needsUpdate = true; }
    if (this.ink) this.layers[0].visible = false;

    // nebula clouds at depth
    const ng = new THREE.PlaneGeometry(1, 1); ng.rotateX(-Math.PI / 2);
    this.nebMat = new THREE.ShaderMaterial({ uniforms: { uTime: time, uCenter: this.center, uSpan: { value: 520 }, uAmt: { value: 0.22 }, uNA: { value: v3([1, 0, 0]) }, uNB: { value: v3([0, 0, 1]) } }, vertexShader: NEB_V, fragmentShader: NEB_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.neb = new THREE.InstancedMesh(ng, this.nebMat, 7);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 7; i++) { const s = r.range(130, 240); m.compose(v3([r.range(-260, 260), r.range(-190, -120), r.range(-260, 260)]), new THREE.Quaternion().setFromAxisAngle(v3([0, 1, 0]), r.range(0, TAU)), v3([s, 1, s])); this.neb.setMatrixAt(i, m); }
    this.neb.frustumCulled = false; this.neb.renderOrder = -60; scene.add(this.neb);
    if (this.ink) this.neb.visible = false;

    // hero body
    this.hero = new THREE.Group(); scene.add(this.hero);
    this.heroMat = new THREE.ShaderMaterial({ uniforms: { uTime: time, uKind: { value: 0 }, uDim: { value: 1 }, uInk: INKU, uC1: { value: v3([1, 1, 1]) }, uC2: { value: v3([0, 0, 0]) }, uGlow: { value: v3([1, 1, 1]) }, uL: { value: v3([-0.4, 0.7, 0.6]) } }, vertexShader: HERO_V, fragmentShader: HERO_F });
    this.sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 54), this.heroMat); this.sphere.renderOrder = -40;
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.halo.renderOrder = -45;
    const dg = new THREE.PlaneGeometry(1, 1);
    this.diskMat = new THREE.ShaderMaterial({ uniforms: { uTime: time, uC1: { value: v3([2.4, 1.0, 0.3]) }, uC2: { value: v3([0.6, 0.1, 0.4]) } }, vertexShader: DISK_V, fragmentShader: DISK_F, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    this.disk = new THREE.Mesh(dg, this.diskMat); this.disk.rotation.x = -1.2; this.disk.renderOrder = -39;
    this.ringMat = new THREE.ShaderMaterial({ uniforms: { uC1: { value: v3([0.5, 0.7, 1.2]) }, uC2: { value: v3([0.2, 0.2, 0.5]) }, uInk: INKU }, vertexShader: DISK_V, fragmentShader: RING_F, transparent: !this.ink, depthWrite: false, side: THREE.DoubleSide, blending: this.ink ? THREE.NormalBlending : THREE.AdditiveBlending });
    this.ring = new THREE.Mesh(dg, this.ringMat); this.ring.rotation.set(-1.15, 0.25, 0.2); this.ring.renderOrder = -38;
    this.hero.add(this.halo, this.sphere, this.disk, this.ring);
    if (this.ink) { this.halo.visible = false; this.ring.rotation.set(-2.42, 0.0, 0.42); }

    // deep props: big slow objects between the stars and the plane
    const propMats = {
      rock: makeMat(time, { base: 0x2a2220, shade: 0x050303, spec: 0.08, specPow: 18, pattern: 2, patScale: 1.1, patStr: 0.35, patColor: 0xff4a12, seed: 5, fog: 0.94, shared: SHARED }),
      ice: makeMat(time, { base: 0x3a4a63, shade: 0x05070c, spec: 0.5, specPow: 30, rim: 0x6fa8ff, rimStr: 0.4, pattern: 2, patScale: 1.2, patStr: 0.6, patColor: 0x7fc8ff, seed: 9, fog: 0.88, shared: SHARED }),
      crystal: makeMat(time, { base: 0x2c6a6a, shade: 0x041414, spec: 0.9, specPow: 60, rim: 0x8ff5ff, rimStr: 0.7, rimPow: 2, emis: 0x5ef2e6, emisStr: 1.4, pulse: 0.3, fog: 0.85, shared: SHARED }),
      wreck: makeMat(time, { base: 0x4a3f48, shade: 0x070507, accent: 0xff6ad5, spec: 0.4, specPow: 40, emis: 0xff7a3a, emisStr: 1.4, pulse: 0.5, pattern: 4, patScale: 1.6, fog: 0.88, shared: SHARED }),
    };
    if (this.ink) for (const m of Object.values(propMats)) { const u = m.uniforms; u.uToon.value = 1; u.uRimStr.value = 0; u.uSpec.value = 0.15; u.uEmisStr.value = 1; u.uFogAmt.value *= 0.75; }
    const geos = {
      rock: [rock(1, 2, 0.5, 3.1, 1.6, 0.7), rock(1, 2, 0.45, 6.4, 1.8, 0.75)].map((g) => part(g, { flat: true })),
      ice: [rock(1, 1, 0.35, 2.7, 1.3, 0.8), rock(1, 2, 0.4, 7.7, 1.5, 0.75)].map((g) => part(g, { flat: true })),
      crystal: [merge([part(new THREE.OctahedronGeometry(1, 0), { s: [0.45, 2.2, 0.45], flat: true }), part(new THREE.OctahedronGeometry(1, 0), { s: [0.3, 1.4, 0.3], r: [0, 0, 0.5], p: [0.4, -0.3, 0], flat: true, mask: [1, 0, 0] }), part(new THREE.OctahedronGeometry(1, 0), { s: [0.25, 1.1, 0.25], r: [0.4, 0, -0.6], p: [-0.35, -0.4, 0.1], flat: true })])],
      wreck: [merge([part(new THREE.BoxGeometry(3.2, 0.35, 0.5)), part(new THREE.BoxGeometry(0.4, 0.35, 2.4), { p: [0.9, 0, 0.4] }), part(new THREE.BoxGeometry(0.9, 0.6, 0.9), { p: [-1.2, 0.2, -0.3], r: [0.3, 0.5, 0] }), part(new THREE.BoxGeometry(0.2, 0.1, 0.2), { p: [-1.2, 0.55, -0.3], mask: [1, 0, 0] })])],
    };
    this.props = {};
    for (const kind of Object.keys(geos)) {
      const list = [];
      for (const g of geos[kind]) {
        const im = new THREE.InstancedMesh(g, propMats[kind], 10); im.frustumCulled = false; im.visible = false; scene.add(im);
        const items = [];
        for (let i = 0; i < 9; i++) items.push({ x: r.range(-80, 80), y: r.range(-70, -28), z: r.range(-80, 80), s: r.range(1.6, 4.8) * (kind === 'crystal' ? 1.3 : 1), rx: r.range(0, TAU), ry: r.range(0, TAU), rz: r.range(0, TAU), wx: r.range(-0.08, 0.08), wy: r.range(-0.1, 0.1), wz: r.range(-0.08, 0.08) });
        list.push({ im, items });
      }
      this.props[kind] = list;
    }
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._ray = new THREE.Vector3();
    this.apply(1);
  }

  points(n, span, y0, y1, size, r) {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), seed = new Float32Array(n), mix = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = r.range(-span / 2, span / 2); pos[i * 3 + 1] = r.range(y0, y1); pos[i * 3 + 2] = r.range(-span / 2, span / 2); seed[i] = r.next(); mix[i] = r.next(); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aMix', new THREE.BufferAttribute(mix, 1));
    const mat = new THREE.ShaderMaterial({ uniforms: { uCenter: this.center, uSpan: { value: span }, uSize: { value: size }, uPix: this.pix, uTime: this.time, uAlpha: { value: 1 }, uCA: { value: v3([1, 1, 1]) }, uCB: { value: v3([1, 1, 1]) } }, vertexShader: PT_V, fragmentShader: PT_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const p = new THREE.Points(g, mat); p.frustumCulled = false; p.renderOrder = y1 > 0 ? 50 : -50;
    this.scene.add(p);
    return p;
  }

  apply(gi) {
    const G = galaxyOf(gi);
    this.g = G;
    const u = this.skyMat.uniforms, I = this.ink ? INK_SKY[G.id] : null;
    u.uTop.value.set(...(I ? I.top : G.sky.top)); u.uBot.value.set(...(I ? I.bot : G.sky.bot)); u.uNA.value.set(...(I ? I.neb : G.sky.a)); u.uNB.value.set(...G.sky.b); u.uNeb.value = G.sky.neb;
    const [L0, L1, L2, L3] = this.layers;
    L0.material.uniforms.uCA.value.set(...G.stars[0]); L0.material.uniforms.uCB.value.set(...G.stars[1]);
    L1.material.uniforms.uCA.value.set(...G.stars[0]).multiplyScalar(0.9); L1.material.uniforms.uCB.value.set(...G.stars[1]);
    L2.material.uniforms.uCA.value.set(...G.dust).multiplyScalar(0.55); L2.material.uniforms.uCB.value.set(...G.stars[1]).multiplyScalar(0.35);
    L3.material.uniforms.uCA.value.set(...G.dust).multiplyScalar(0.5); L3.material.uniforms.uCB.value.set(...G.dust).multiplyScalar(0.3);
    this.nebMat.uniforms.uNA.value.set(...G.nebCol[0]); this.nebMat.uniforms.uNB.value.set(...G.nebCol[1]);
    const H = G.hero, hu = this.heroMat.uniforms;
    hu.uKind.value = H.kind; hu.uDim.value = H.dim; hu.uC1.value.set(...(I ? I.p1 : H.c1)); hu.uC2.value.set(...(I ? I.p2 : H.c2)); hu.uGlow.value.set(...H.glow);
    hu.uL.value.set(...G.light.dir).normalize();
    this.halo.material.color.setRGB(...H.glow).multiplyScalar(H.kind === 0 ? 0.3 : H.kind === 3 ? 0.35 : 0.22);
    this.disk.visible = H.disk && !this.ink;
    this.diskMat.uniforms.uC1.value.set(...H.c1); this.diskMat.uniforms.uC2.value.set(...H.c2);
    this.ring.visible = H.ring || this.ink;
    this.ringMat.uniforms.uC1.value.set(...H.c1).multiplyScalar(0.8); this.ringMat.uniforms.uC2.value.set(...H.c2).multiplyScalar(2);
    if (I) { this.ringMat.uniforms.uC1.value.set(...I.r1); this.ringMat.uniforms.uC2.value.set(...I.r2); }
    for (const [kind, list] of Object.entries(this.props)) for (const p of list) p.im.visible = kind === G.props;
    SHARED.uLightDir.value.set(...G.light.dir).normalize();
    SHARED.uFill.value.setHex(G.light.fill);
    SHARED.uKey.value.setRGB(...G.light.key);
    SHARED.uFogCol.value.setRGB(...(I ? I.bot : G.light.fog));
    if (I) { SHARED.uFill.value.setHex(0x3a3a70); SHARED.uKey.value.setRGB(1, 0.97, 0.9); }
  }

  update(dt, tx, tz, vx, vz, cam, W, H, dpr, fov) {
    this.center.value.set(tx, 0, tz);
    this.pix.value = (H * dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
    const u = this.skyMat.uniforms;
    u.uRes.value.set(W * dpr, H * dpr); u.uCam.value.set(tx, tz);
    // the hero body lags behind movement, then drifts back
    const k = Math.min(1, dt * 0.6);
    this.lag.x += (-vx * 3.2 - this.lag.x) * k; this.lag.z += (-vz * 3.2 - this.lag.z) * k;
    // anchor the hero to a screen corner at depth, so every aspect ratio frames it the same way
    const Hh = this.g.hero, depth = -260, tanH = Math.tan(THREE.MathUtils.degToRad(fov) / 2), asp = W / H;
    const ray = this._ray.set(Hh.ndc[0], Hh.ndc[1], 0.5).unproject(cam).sub(cam.position).normalize();
    const t = (depth - cam.position.y) / ray.y;
    const rad = Hh.size * t * tanH * Math.min(asp, 1) * 0.62;
    this.hero.position.set(cam.position.x + ray.x * t + this.lag.x, depth, cam.position.z + ray.z * t + this.lag.z);
    this.sphere.scale.setScalar(rad);
    this.halo.scale.setScalar(rad * (Hh.kind === 0 ? 3.0 : Hh.kind === 3 ? 5.5 : 2.6));
    this.disk.scale.setScalar(rad * 6.5); this.ring.scale.setScalar(rad * (this.ink ? 3.4 : 4.4));
    if (this.ink) this.sphere.scale.setScalar(rad * 0.8);
    this.sphere.rotation.y += dt * 0.01;
    // deep props wrap around the player
    const S = 160, m = this._m, q = this._q, e = this._e, sc = new THREE.Vector3(), pv = new THREE.Vector3();
    for (const p of this.props[this.g.props]) {
      let n = 0;
      for (const it of p.items) {
        it.rx += it.wx * dt; it.ry += it.wy * dt; it.rz += it.wz * dt;
        const x = ((((it.x - tx + S / 2) % S) + S) % S) - S / 2 + tx;
        const z = ((((it.z - tz + S / 2) % S) + S) % S) - S / 2 + tz;
        e.set(it.rx, it.ry, it.rz); q.setFromEuler(e);
        m.compose(pv.set(x, it.y, z), q, sc.setScalar(it.s));
        p.im.setMatrixAt(n++, m);
      }
      p.im.count = n; p.im.instanceMatrix.needsUpdate = true;
    }
  }
}
