import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();

// Transform a geometry in place: p = position, r = euler (rad), s = scale.
export function xf(geo, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
  _e.set(r[0], r[1], r[2]);
  _q.setFromEuler(_e);
  _m.compose(_v.set(p[0], p[1], p[2]), _q, _s.set(s[0], s[1], s[2]));
  geo.applyMatrix4(_m);
  return geo;
}

// Prepare a part for merging: non-indexed, normals, aMask (r = emissive, g = accent, b = third/emissive2).
export function part(geo, opts = {}) {
  xf(geo, opts);
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (opts.flat) { g.deleteAttribute('normal'); g.computeVertexNormals(); }
  if (!g.attributes.normal) g.computeVertexNormals();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const n = g.attributes.position.count;
  const m = new Float32Array(n * 3);
  const mk = opts.mask || [0, 0, 0];
  for (let i = 0; i < n; i++) { m[i * 3] = mk[0]; m[i * 3 + 1] = mk[1]; m[i * 3 + 2] = mk[2]; }
  g.setAttribute('aMask', new THREE.BufferAttribute(m, 3));
  return g;
}

// Mirror a prepared (non-indexed) part across X, keeping triangles front-facing.
export function mirrorX(g) {
  const out = g.clone();
  const P = out.attributes.position.array, N = out.attributes.normal.array, M = out.attributes.aMask.array;
  for (let i = 0; i < P.length; i += 3) { P[i] = -P[i]; N[i] = -N[i]; }
  for (let t = 0; t < P.length; t += 9) {
    for (const A of [P, N, M]) { for (let c = 0; c < 3; c++) { const a = A[t + 3 + c]; A[t + 3 + c] = A[t + 6 + c]; A[t + 6 + c] = a; } }
  }
  return out;
}

export function merge(parts) {
  const g = mergeGeometries(parts, false);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

// Smooth-normal copy for inverted-hull outlines.
export function outlineGeo(geo) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.attributes.position.clone());
  const m = mergeVertices(g, 1e-3);
  m.computeVertexNormals();
  return m;
}

// Extrude a 2D outline (x right, y forward) into a flat hull lying in XZ, forward = +Z, centred on y = 0.
export function slab(points, depth, bevel = 0.04, opts = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  return slabShape(shape, depth, bevel, opts);
}

export function slabShape(shape, depth, bevel = 0.04, opts = {}) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: opts.bevelSegments ?? 2,
    curveSegments: opts.curveSegments ?? 10,
  });
  g.rotateX(Math.PI / 2);          // shape +Y -> +Z, extrusion -> -Y
  g.translate(0, depth / 2, 0);
  return g;
}

// Lathe around the Z axis (profile: [radius, z]) -> fuselage pointing +Z.
export function latheZ(profile, segments = 16) {
  const pts = profile.map(([r, z]) => new THREE.Vector2(Math.max(r, 0.0001), z));
  const g = new THREE.LatheGeometry(pts, segments);
  g.rotateX(Math.PI / 2);
  return g;
}

// Lathe around Y (dome / bell shapes facing the camera).
export function latheY(profile, segments = 20) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y));
  return new THREE.LatheGeometry(pts, segments);
}

// Hash-based 3D value noise for CPU displacement.
function hash3(x, y, z) {
  let h = x * 374761393 + y * 668265263 + z * 2147483647;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const s = (t) => t * t * (3 - 2 * t);
  const u = s(xf), v = s(yf), w = s(zf);
  let r = 0;
  for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
    const wgt = (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
    r += wgt * hash3(xi + dx, yi + dy, zi + dz);
  }
  return r * 2 - 1;
}
export function fbm(x, y, z, oct = 3) {
  let a = 0.5, s = 0, f = 1;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f, z * f); f *= 2.1; a *= 0.5; }
  return s;
}

// Lumpy rock: displaced icosphere. Indexed so the displacement stays watertight.
export function rock(radius = 1, detail = 2, amp = 0.32, seed = 1, freq = 1.3, squash = 0.8) {
  const g = new THREE.IcosahedronGeometry(radius, detail);
  const m = mergeVertices(g, 1e-4);
  const pos = m.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = v.clone().normalize();
    const d = fbm(n.x * freq + seed * 3.1, n.y * freq + seed * 1.7, n.z * freq + seed * 5.3, 4);
    const k = 1 + d * amp + 0.12 * Math.sin(n.x * 4 + seed);
    v.copy(n).multiplyScalar(radius * k);
    v.y *= squash;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  m.computeVertexNormals();
  return m;
}
