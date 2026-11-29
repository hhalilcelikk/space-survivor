import * as THREE from 'three';

const VERT = /* glsl */ `
attribute vec2 aUv; attribute vec4 aCol; attribute vec4 aPar;
varying vec2 vUv; varying vec4 vCol; varying vec4 vPar;
void main(){ vUv = aUv; vCol = aCol; vPar = aPar; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;

const FRAG = /* glsl */ `
uniform float uInk; uniform vec3 uInkColor; uniform float uTime;
varying vec2 vUv; varying vec4 vCol; varying vec4 vPar;
void main(){
  float v = abs(vUv.y);
  vec3 c; float a;
  if (uInk > 0.5) {
    float ow = vPar.w;
    if (v > 1.0) discard;
    c = v > 1.0 - ow ? uInkColor : vCol.rgb;
    if (v < vPar.z) c = mix(c, vec3(1.0), 0.95);
    a = vCol.a;
  } else {
    float core = 1.0 - smoothstep(vPar.z * 0.55, vPar.z, v);
    float glow = exp(-v * v * 5.5) * (1.0 - smoothstep(0.75, 1.0, v));
    float flick = 1.0;
    if (vPar.w > 0.0) flick = 0.75 + 0.25 * sin(vUv.x * 40.0 - uTime * 30.0 + vPar.w * 13.0);
    // a soft white core: bright enough to read, not so hot that bloom washes the field out
    c = vCol.rgb * glow * flick * 0.85 + vec3(1.0) * core * vCol.a * 0.95;
    a = clamp(glow + core, 0.0, 1.0) * vCol.a;
    c *= vCol.a;
  }
  gl_FragColor = vec4(c * (uInk > 0.5 ? a : 1.0), a * (1.0 - vPar.y));
}`;

// Flat ribbons in the XZ plane: lightning, beams, trails.
export class Ribbons {
  constructor(maxVerts = 24000, { ink = false, inkColor = 0x15181e } = {}) {
    this.max = maxVerts; this.ink = ink;
    const g = new THREE.BufferGeometry();
    const mk = (n) => { const a = new THREE.BufferAttribute(new Float32Array(maxVerts * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.pos = mk(3); this.uv = mk(2); this.col = mk(4); this.par = mk(4);
    g.setAttribute('position', this.pos); g.setAttribute('aUv', this.uv); g.setAttribute('aCol', this.col); g.setAttribute('aPar', this.par);
    this.idx = new THREE.BufferAttribute(new Uint32Array(maxVerts * 3), 1); this.idx.setUsage(THREE.DynamicDrawUsage);
    g.setIndex(this.idx);
    g.setDrawRange(0, 0);
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uInk: { value: ink ? 1 : 0 }, uInkColor: { value: new THREE.Color(inkColor) }, uTime: { value: 0 } },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.v = 0; this.i = 0;
  }
  begin() { this.v = 0; this.i = 0; }
  // pts: array of [x, z] (or {x,z}); w: width or fn(t); col: [r,g,b,a] or fn(t) -> array; opts: {y, add, core, flick, ow}
  stroke(pts, w, col, o = {}) {
    const n = pts.length;
    if (n < 2 || this.v + n * 2 >= this.max) return;
    const y = o.y ?? 1.0, add = this.ink ? 0 : o.add ?? 1, core = o.core ?? 0.25, ow = this.ink ? o.ow ?? 0.3 : o.ow ?? 0, flick = o.flick ?? 0;
    const P = this.pos.array, U = this.uv.array, Cc = this.col.array, Pa = this.par.array, I = this.idx.array;
    const v0 = this.v;
    let total = 0; const acc = [0];
    for (let k = 1; k < n; k++) { total += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); acc.push(total); }
    for (let k = 0; k < n; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1];
      const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const t = total > 0 ? acc[k] / total : k / (n - 1);
      const ww = (typeof w === 'function' ? w(t, k) : w) * 0.5;
      const c = typeof col === 'function' ? col(t, k) : col;
      const nx = -tz * ww, nz = tx * ww;
      const px = pts[k][0], pz = pts[k][1];
      for (let s = 0; s < 2; s++) {
        const vi = this.v++;
        const sg = s === 0 ? -1 : 1;
        P[vi * 3] = px + nx * sg; P[vi * 3 + 1] = y; P[vi * 3 + 2] = pz + nz * sg;
        U[vi * 2] = acc[k]; U[vi * 2 + 1] = sg;
        Cc[vi * 4] = c[0]; Cc[vi * 4 + 1] = c[1]; Cc[vi * 4 + 2] = c[2]; Cc[vi * 4 + 3] = c[3];
        Pa[vi * 4] = 0; Pa[vi * 4 + 1] = add; Pa[vi * 4 + 2] = core; Pa[vi * 4 + 3] = ow > 0 ? ow : flick;
      }
      if (k > 0) {
        const a0 = v0 + (k - 1) * 2, b0 = v0 + k * 2;
        I[this.i++] = a0; I[this.i++] = a0 + 1; I[this.i++] = b0;
        I[this.i++] = a0 + 1; I[this.i++] = b0 + 1; I[this.i++] = b0;
      }
    }
  }
  end(time) {
    this.mat.uniforms.uTime.value = time;
    for (const a of [this.pos, this.uv, this.col, this.par]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.v * a.itemSize); a.needsUpdate = true; }
    this.idx.clearUpdateRanges(); this.idx.addUpdateRange(0, this.i); this.idx.needsUpdate = true;
    this.geo.setDrawRange(0, this.i);
  }
}

// Path helpers --------------------------------------------------------------
// Jagged lightning from a to b (arrays [x,z]); rnd = () => 0..1
export function jagged(a, b, depth, amp, rnd) {
  let pts = [a, b];
  let disp = amp;
  for (let d = 0; d < depth; d++) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i];
      const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
      const dx = q[0] - p[0], dz = q[1] - p[1];
      const l = Math.hypot(dx, dz) || 1;
      const o = (rnd() * 2 - 1) * disp;
      out.push([mx - (dz / l) * o, mz + (dx / l) * o], q);
    }
    pts = out; disp *= 0.55;
  }
  return pts;
}

// Smooth organic tendril: cubic bezier with perpendicular sway
export function tendril(a, b, n, sway, phase, t) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l = Math.hypot(dx, dz) || 1;
  const nx = -dz / l, nz = dx / l;
  const out = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const env = Math.sin(u * Math.PI);
    const s = env * (Math.sin(u * 5.0 + phase + t * 7.0) * sway + Math.sin(u * 11.0 - phase * 2.0 + t * 13.0) * sway * 0.35);
    out.push([a[0] + dx * u + nx * s, a[1] + dz * u + nz * s]);
  }
  return out;
}
