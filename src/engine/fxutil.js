import * as THREE from 'three';
import { SH } from './particles.js';
import { TAU } from './rng.js';
import { NOISE } from './glsl.js';

export const col = (c, k = 1, a = 1) => [c[0] * k, c[1] * k, c[2] * k, a];
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function ring(fx, x, z, s0, s1, life, c0, c1, o = {}) {
  fx.spawn({ x, y: o.y ?? 0.5, z, s0, s1, life, c0, c1: c1 ?? [c0[0], c0[1], c0[2], 0], shape: o.shape ?? SH.RING, flat: o.flat ?? true, add: o.add ?? 1, soft: o.soft ?? 0.35, ease: o.ease ?? 0.55, rot: o.rot ?? 0, spin: o.spin ?? 0 });
}

export function burst(fx, rng, x, z, n, o) {
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, TAU), sp = rng.range(o.min ?? 1, o.max ?? 4);
    const c0 = typeof o.c0 === 'function' ? o.c0(i) : o.c0;
    const c1 = typeof o.c1 === 'function' ? o.c1(i) : (o.c1 ?? [c0[0], c0[1], c0[2], 0]);
    fx.spawn({
      x: x + Math.sin(a) * (o.r0 ?? 0), y: (o.y ?? 0.6) + (o.yj ? rng.range(-o.yj, o.yj) : 0), z: z + Math.cos(a) * (o.r0 ?? 0),
      vx: Math.sin(a) * sp + (o.bx ?? 0), vy: o.vy ? rng.range(o.vy[0], o.vy[1]) : 0, vz: Math.cos(a) * sp + (o.bz ?? 0),
      life: rng.range(o.lmin ?? 0.4, o.lmax ?? 0.8), s0: rng.range(o.smin ?? 0.2, o.smax ?? 0.4), s1: o.s1 ?? 0, ease: o.ease ?? 1,
      c0, c1, shape: o.shape ?? SH.GLOW, add: o.add ?? 1, soft: o.soft ?? 0.6, drag: o.drag ?? 2, grav: o.grav ?? 0,
      streak: o.streak ?? 0, flat: o.flat ?? false, rot: o.rot ?? rng.range(0, TAU), spin: o.spin ? rng.range(-o.spin, o.spin) : 0,
      seed: rng.next(),
    });
  }
}

// Flat disc mesh in the XZ plane with a custom fragment shader (vUv 0..1). Premultiplied blending.
export function flatFx(time, frag, size, uniforms = {}, o = {}) {
  const g = new THREE.PlaneGeometry(1, 1);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: time, ...uniforms },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; varying vec2 vUv;\n${NOISE}\n${frag}`,
    transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.scale.set(size, 1, size);
  mesh.frustumCulled = false;
  mesh.renderOrder = o.renderOrder ?? 1;
  return mesh;
}

// shared rounded-rect for canvas overlays
export function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export const numAlpha = (n) => 1 - Math.max(0, (n.t - 0.5) / 0.3);
export const numPop = (n) => 1 + 0.45 * Math.max(0, 0.12 - n.t) / 0.12;
