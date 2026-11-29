import * as THREE from 'three';

// Shapes
export const SH = { GLOW: 0, DISC: 1, STAR4: 2, STREAK: 3, RING: 4, PUFF: 5, BURST: 6, HEX: 7, DIAMOND: 8, BUBBLE: 9, SPARK: 10, PETAL: 11, SQUARE: 12 };

const VERT = /* glsl */ `
attribute vec3 aPos; attribute vec3 aDir; attribute vec4 aCol; attribute vec4 aSz; attribute vec4 aPar;
varying vec2 vUv; varying vec4 vCol; varying vec4 vPar;
void main(){
  vUv = position.xy * 2.0;
  vCol = aCol; vPar = aPar;
  vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 ax; vec3 ay;
  if (aSz.y > 0.0) {
    vec3 d = aDir; float l = length(d);
    d = l > 1e-5 ? d / l : camRight;
    vec3 toCam = normalize(cameraPosition - aPos);
    vec3 side = normalize(cross(toCam, d));
    ax = d * aSz.y * 0.5; ay = side * aSz.x * 0.5;
  } else {
    float c = cos(aSz.z), s = sin(aSz.z);
    vec3 r = aSz.w > 0.5 ? vec3(1.0, 0.0, 0.0) : camRight;
    vec3 u = aSz.w > 0.5 ? vec3(0.0, 0.0, -1.0) : camUp;
    ax = (r * c + u * s) * aSz.x * 0.5;
    ay = (-r * s + u * c) * aSz.x * 0.5;
  }
  vec3 wp = aPos + ax * vUv.x + ay * vUv.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;

const FRAG = /* glsl */ `
uniform float uInk; uniform vec3 uInkColor; uniform float uInkW;
varying vec2 vUv; varying vec4 vCol; varying vec4 vPar;
float sdHex(vec2 p, float r){ const vec3 k = vec3(-0.866025404, 0.5, 0.577350269); p = abs(p); p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy; p -= vec2(clamp(p.x, -k.z * r, k.z * r), r); return length(p) * sign(p.y); }
float shapeD(int s, vec2 p, float seed){
  float r = length(p);
  if (s == 0) return r - 0.18;
  if (s == 1) return r - 0.78;
  if (s == 2) { vec2 q = abs(p); return (sqrt(q.x) + sqrt(q.y) - 0.98) * 0.55; }
  if (s == 3) { float rr = mix(0.12, 0.62, smoothstep(-1.0, 0.7, p.x)); vec2 q = vec2(max(abs(p.x) - 0.55, 0.0) * 1.6, p.y); return length(q) - rr; }
  if (s == 4) return abs(r - 0.8) - 0.1;
  if (s == 5) { float a = atan(p.y, p.x); return r - (0.66 + 0.1 * sin(a * 5.0 + seed * 6.28) + 0.05 * sin(a * 9.0 - seed * 4.0)); }
  if (s == 6) { float a = atan(p.y, p.x) / 6.2831853; float f = fract(a * 8.0 + seed); float t = abs(f - 0.5) * 2.0; return r - mix(0.98, 0.5, t); }
  if (s == 7) return sdHex(p, 0.7);
  if (s == 8) return (abs(p.x) * 1.3 + abs(p.y)) * 0.7 - 0.62;
  if (s == 9) return abs(r - 0.74) - 0.08;
  if (s == 10) { vec2 q = abs(p); return min(q.x * 7.0 + q.y, q.y * 7.0 + q.x) * 0.25 - 0.24; }
  if (s == 11) { vec2 q = vec2(p.x, p.y * 2.2); return length(q - vec2(0.3, 0.0)) - 0.62; }
  if (s == 12) { vec2 q = abs(p); return max(q.x, q.y) - 0.7; }
  return r - 0.8;
}
void main(){
  int s = int(vPar.x + 0.5);
  vec2 p = vUv;
  float d = shapeD(s, p, vPar.w);
  float a; vec3 c = vCol.rgb;
  if (uInk > 0.5) {
    if (d > 0.0) discard;
    float ow = uInkW * vPar.z;
    if (ow > 0.0 && d > -ow) c = uInkColor;
    a = vCol.a;
    if (s == 9 && length(p - vec2(-0.32, 0.32)) < 0.16) c = vec3(1.0);
  } else {
    float soft = vPar.z;
    float core = 1.0 - smoothstep(-0.03, 0.03, d);
    float halo = exp(-max(d, 0.0) * mix(30.0, 3.2, soft));
    a = clamp(core * (1.0 - soft * 0.35) + halo * soft, 0.0, 1.0);
    if (s == 0) { float rr = length(p); a = exp(-rr * rr * mix(14.0, 3.0, soft)) * (1.0 - smoothstep(0.85, 1.0, rr)); }
    a *= 1.0 - smoothstep(0.92, 1.0, max(abs(p.x), abs(p.y)));
    a *= vCol.a;
  }
  gl_FragColor = vec4(c * a, a * (1.0 - vPar.y));
}`;

const F = 20; // floats per persistent particle

export class Particles {
  constructor(max = 7000, { ink = false, inkColor = 0x15181e, inkW = 0.16 } = {}) {
    this.max = max; this.ink = ink;
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.attributes.position);
    const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.aPos = mk(3); this.aDir = mk(3); this.aCol = mk(4); this.aSz = mk(4); this.aPar = mk(4);
    g.setAttribute('aPos', this.aPos); g.setAttribute('aDir', this.aDir); g.setAttribute('aCol', this.aCol);
    g.setAttribute('aSz', this.aSz); g.setAttribute('aPar', this.aPar);
    g.instanceCount = 0;
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uInk: { value: ink ? 1 : 0 }, uInkColor: { value: new THREE.Color(inkColor) }, uInkW: { value: inkW } },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    // persistent store
    this.d = new Float32Array(max * F);
    this.n = 0;
    this.k = 0; // instances written this frame
  }
  // o: {x,y,z,vx,vy,vz,life,s0,s1,c0:[r,g,b,a],c1:[r,g,b,a],shape,add,soft,rot,spin,drag,grav,streak,flat,seed}
  spawn(o) {
    if (this.n >= this.max - 600) return;
    const i = this.n++ * F, d = this.d;
    d[i] = o.x; d[i + 1] = o.y ?? 0.6; d[i + 2] = o.z;
    d[i + 3] = o.vx ?? 0; d[i + 4] = o.vy ?? 0; d[i + 5] = o.vz ?? 0;
    d[i + 6] = 0; d[i + 7] = o.life ?? 0.5;
    d[i + 8] = o.s0 ?? 0.5; d[i + 9] = o.s1 ?? o.s0 ?? 0.5;
    const c0 = o.c0 || [1, 1, 1, 1], c1 = o.c1 || [c0[0], c0[1], c0[2], 0];
    d[i + 10] = c0[0]; d[i + 11] = c0[1]; d[i + 12] = c0[2]; d[i + 13] = c0[3];
    d[i + 14] = c1[0]; d[i + 15] = c1[1]; d[i + 16] = c1[2]; d[i + 17] = c1[3];
    // packed: shape*1 + flags
    d[i + 18] = (o.shape ?? 0) + (o.flat ? 100 : 0) + (o.streak ? 1000 * Math.min(o.streak, 50) : 0);
    // add, soft, rot, spin, drag, grav, seed packed into a side array
    const j = (this.n - 1) * 8;
    if (!this.e || this.e.length < this.max * 8) this.e = new Float32Array(this.max * 8);
    const e = this.e;
    e[j] = o.add ?? 1; e[j + 1] = o.soft ?? 0.5; e[j + 2] = o.rot ?? 0; e[j + 3] = o.spin ?? 0;
    e[j + 4] = o.drag ?? 0; e[j + 5] = o.grav ?? 0; e[j + 6] = o.seed ?? Math.random(); e[j + 7] = o.ow ?? 1;
    d[i + 19] = o.ease ?? 1; // size ease exponent
  }
  update(dt) {
    const d = this.d, e = this.e;
    if (!e) return;
    let w = 0;
    for (let r = 0; r < this.n; r++) {
      const i = r * F, j = r * 8;
      d[i + 6] += dt;
      if (d[i + 6] >= d[i + 7]) continue;
      const drag = e[j + 4];
      if (drag > 0) { const k = Math.exp(-drag * dt); d[i + 3] *= k; d[i + 4] *= k; d[i + 5] *= k; }
      d[i + 4] += e[j + 5] * dt;
      d[i] += d[i + 3] * dt; d[i + 1] += d[i + 4] * dt; d[i + 2] += d[i + 5] * dt;
      e[j + 2] += e[j + 3] * dt;
      if (w !== r) { d.copyWithin(w * F, i, i + F); e.copyWithin(w * 8, j, j + 8); }
      w++;
    }
    this.n = w;
  }
  begin() { this.k = 0; }
  // write one instance into the GPU buffers
  put(x, y, z, size, len, rot, flat, r, g, b, a, shape, add, soft, seed, dx = 0, dy = 0, dz = 0) {
    if (this.k >= this.max) return;
    if (this.ink) {
      // comic look: everything is a flat inked shape; big soft glows have no place in it
      if (shape === 0 && (size > 1.6 || a < 0.25)) return;
      add = 0; if (a > 0.35) a = Math.min(1, a * 1.6);
    } else {
      // soft knee on hot colours: cores stay bright, the bloom halo around them stays calm
      if (r > 0.8) r = 0.8 + (r - 0.8) * 0.55;
      if (g > 0.8) g = 0.8 + (g - 0.8) * 0.55;
      if (b > 0.8) b = 0.8 + (b - 0.8) * 0.55;
    }
    const k = this.k++;
    const P = this.aPos.array, D = this.aDir.array, Cc = this.aCol.array, S = this.aSz.array, Pa = this.aPar.array;
    P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z;
    D[k * 3] = dx; D[k * 3 + 1] = dy; D[k * 3 + 2] = dz;
    Cc[k * 4] = r; Cc[k * 4 + 1] = g; Cc[k * 4 + 2] = b; Cc[k * 4 + 3] = a;
    S[k * 4] = size; S[k * 4 + 1] = len; S[k * 4 + 2] = rot; S[k * 4 + 3] = flat ? 1 : 0;
    Pa[k * 4] = shape; Pa[k * 4 + 1] = add; Pa[k * 4 + 2] = soft; Pa[k * 4 + 3] = seed;
  }
  // Instant (one-frame) particle: o like spawn but static
  draw(o) {
    const c = o.c || [1, 1, 1, 1];
    const len = o.len ?? 0;
    this.put(o.x, o.y ?? 0.6, o.z, o.s ?? 0.5, len, o.rot ?? 0, o.flat, c[0], c[1], c[2], c[3], o.shape ?? 0, o.add ?? 1, o.soft ?? 0.5, o.seed ?? 0, o.dx ?? 0, o.dy ?? 0, o.dz ?? 0);
  }
  // Flush persistent particles after instant ones were drawn? Persistent go first (underneath).
  writePersistent() {
    const d = this.d, e = this.e;
    if (!e) return;
    for (let r = 0; r < this.n; r++) {
      const i = r * F, j = r * 8;
      const t = d[i + 6] / d[i + 7];
      const te = Math.pow(t, d[i + 19]);
      const size = d[i + 8] + (d[i + 9] - d[i + 8]) * te;
      const cr = d[i + 10] + (d[i + 14] - d[i + 10]) * t;
      const cg = d[i + 11] + (d[i + 15] - d[i + 11]) * t;
      const cb = d[i + 12] + (d[i + 16] - d[i + 12]) * t;
      const ca = d[i + 13] + (d[i + 17] - d[i + 13]) * t;
      const packed = d[i + 18];
      const streak = Math.floor(packed / 1000);
      const rest = packed - streak * 1000;
      const flat = rest >= 100;
      const shape = flat ? rest - 100 : rest;
      let len = 0, dx = 0, dy = 0, dz = 0;
      if (streak > 0) {
        dx = d[i + 3]; dy = d[i + 4]; dz = d[i + 5];
        const sp = Math.hypot(dx, dy, dz);
        len = Math.max(size, sp * streak * 0.02);
      }
      this.put(d[i], d[i + 1], d[i + 2], size, len, e[j + 2], flat, cr, cg, cb, ca, shape, e[j], e[j + 1] * (e[j + 7] || 1), e[j + 6], dx, dy, dz);
    }
  }
  end() {
    this.geo.instanceCount = this.k;
    for (const a of [this.aPos, this.aDir, this.aCol, this.aSz, this.aPar]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.k * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
