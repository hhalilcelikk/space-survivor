import * as THREE from 'three';
import { NOISE } from './glsl.js';

const C = (c) => new THREE.Color(c);

const VERT = /* glsl */ `
attribute vec3 aMask;
varying vec3 vN; varying vec3 vW; varying vec3 vO; varying vec3 vM; varying vec3 vI;
void main(){
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
  m = modelMatrix * instanceMatrix;
  #endif
  vec4 w = m * vec4(position, 1.0);
  vW = w.xyz; vO = position; vM = aMask;
  vN = normalize(mat3(m) * normal);
  #ifdef USE_INSTANCING_COLOR
  vI = instanceColor;
  #else
  vI = vec3(0.0);
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
uniform vec3 uBase, uShade, uAccent, uThird, uEmis, uEmis2, uRim, uFill, uPatColor, uFlash, uAmb;
uniform vec3 uLightDir, uFillDir, uKey, uFogCol;
uniform vec2 uFogD; uniform float uFogAmt;
uniform float uRimPow, uRimStr, uSpec, uSpecPow, uToon, uThirdMode, uPattern, uPatScale, uPatStr, uPatHard;
uniform float uTime, uPulse, uEmisStr, uSeed;
varying vec3 vN; varying vec3 vW; varying vec3 vO; varying vec3 vM; varying vec3 vI;
${NOISE}
void main(){
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vW);
  vec3 L = normalize(uLightDir);
  float ndl = dot(N, L);
  float lam = clamp(ndl * 0.5 + 0.5, 0.0, 1.0);
  if (uToon > 0.5) lam = lam > 0.58 ? 1.0 : (lam > 0.34 ? 0.62 : 0.32);
  vec3 base = mix(uBase, uAccent, vM.g);
  vec3 shade = mix(uShade, uAccent * 0.55, vM.g);
  if (uThirdMode > 0.5) { base = mix(base, uThird, vM.b); shade = mix(shade, uThird * 0.62, vM.b); }
  vec3 col = mix(shade, base * uKey, lam) + uAmb;
  float fl = max(dot(N, normalize(uFillDir)), 0.0);
  if (uToon > 0.5) fl = step(0.55, fl) * 0.6;
  col += uFill * fl;
  vec3 H = normalize(L + V);
  float sp = pow(max(dot(N, H), 0.0), uSpecPow);
  if (uToon > 0.5) sp = step(0.72, sp);
  col += uSpec * sp * (1.0 - vM.r);
  float fr = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), uRimPow);
  col += uRim * fr * uRimStr;
  float pat = 0.0;
  if (uPattern > 0.5 && uPattern < 1.5) {
    float n = snoise(vO * uPatScale + vec3(uSeed, uTime * 0.12, 0.0));
    pat = uPatHard > 0.5 ? step(0.42, n) : smoothstep(0.38, 0.78, n) * (0.75 + 0.25 * sin(uTime * 2.3 + vO.x * 5.0 + uSeed));
  } else if (uPattern > 1.5 && uPattern < 2.5) {
    float n = abs(snoise(vO * uPatScale + uSeed));
    float n2 = abs(snoise(vO * uPatScale * 2.3 + 11.0 + uSeed));
    pat = (1.0 - smoothstep(0.0, 0.07, n)) + 0.6 * (1.0 - smoothstep(0.0, 0.05, n2));
    pat *= 0.72 + 0.28 * sin(uTime * 1.6 + vO.y * 6.0 + vO.x * 2.0);
  } else if (uPattern > 2.5 && uPattern < 3.5) {
    pat = smoothstep(0.55, 1.0, sin(vO.z * uPatScale - uTime * 3.0)) * (0.6 + 0.4 * fr);
  } else if (uPattern > 3.5) {
    vec3 g = abs(fract(vO * uPatScale + 0.5) - 0.5);
    float ln = 1.0 - smoothstep(0.035, 0.06, min(g.x, g.z));
    float rv = step(0.94, fract(sin(dot(floor(vO.xz * uPatScale + 0.5), vec2(12.9898, 78.233))) * 43758.5453));
    col *= 1.0 - ln * 0.55;
    col *= 1.0 + rv * 0.25 * (1.0 - ln);
  }
  if (uPatHard > 0.5 && uPattern > 0.5 && uPattern < 3.5) col = mix(col, uPatColor * (0.55 + 0.45 * lam), pat * uPatStr);
  else col += uPatColor * pat * uPatStr;
  float pulse = 1.0 + uPulse * sin(uTime * 4.0 + uSeed);
  col = mix(col, uEmis * uEmisStr * pulse, vM.r);
  if (uThirdMode < 0.5) col += uEmis2 * vM.b * uEmisStr * (0.85 + 0.15 * sin(uTime * 7.0 + uSeed));
  col += vI + uFlash;
  float fd = length(cameraPosition - vW);
  col = mix(col, uFogCol, smoothstep(uFogD.x, uFogD.y, fd) * uFogAmt);
  gl_FragColor = vec4(col, 1.0);
}`;

export function makeMat(time, o = {}) {
  const u = {
    uBase: { value: C(o.base ?? 0x888888) },
    uShade: { value: C(o.shade ?? 0x222222) },
    uAccent: { value: C(o.accent ?? o.base ?? 0x888888) },
    uThird: { value: C(o.third ?? 0xffffff) },
    uThirdMode: { value: o.third != null ? 1 : 0 },
    uEmis: { value: C(o.emis ?? 0x000000) },
    uEmis2: { value: C(o.emis2 ?? o.emis ?? 0x000000) },
    uEmisStr: { value: o.emisStr ?? 1 },
    uRim: { value: C(o.rim ?? 0x000000) },
    uRimPow: { value: o.rimPow ?? 3 },
    uRimStr: { value: o.rimStr ?? 0 },
    uSpec: { value: o.spec ?? 0 },
    uSpecPow: { value: o.specPow ?? 32 },
    uToon: { value: o.toon ? 1 : 0 },
    uLightDir: o.shared?.uLightDir ?? { value: new THREE.Vector3(...(o.lightDir ?? [0.35, 1, 0.45])).normalize() },
    uFill: o.shared?.uFill ?? { value: C(o.fill ?? 0x000000) },
    uFillDir: o.shared?.uFillDir ?? { value: new THREE.Vector3(...(o.fillDir ?? [-1, 0.25, 0.4])).normalize() },
    uKey: o.shared?.uKey ?? { value: new THREE.Color(1, 1, 1) },
    uFogCol: o.shared?.uFogCol ?? { value: new THREE.Color(0, 0, 0) },
    uFogD: o.shared?.uFogD ?? { value: new THREE.Vector2(1e5, 2e5) },
    uFogAmt: { value: o.fog ?? 0 },
    uAmb: { value: C(o.amb ?? 0x000000) },
    uPattern: { value: o.pattern ?? 0 },
    uPatScale: { value: o.patScale ?? 1 },
    uPatStr: { value: o.patStr ?? 0 },
    uPatHard: { value: o.patHard ? 1 : 0 },
    uPatColor: { value: C(o.patColor ?? 0x000000) },
    uPulse: { value: o.pulse ?? 0 },
    uSeed: { value: o.seed ?? 0 },
    uFlash: { value: C(0x000000) },
    uTime: time,
  };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: o.side ?? THREE.FrontSide });
  return m;
}

const OVERT = /* glsl */ `
uniform float uWidth;
void main(){
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
  m = modelMatrix * instanceMatrix;
  #endif
  vec4 w = m * vec4(position, 1.0);
  vec3 n = normalize(mat3(m) * normal);
  w.xyz += n * uWidth;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const OFRAG = /* glsl */ `uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.0); }`;

export function makeOutlineMat(color = 0x15181e, width = 0.06) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: C(color) }, uWidth: { value: width } },
    vertexShader: OVERT, fragmentShader: OFRAG, side: THREE.BackSide,
  });
}
