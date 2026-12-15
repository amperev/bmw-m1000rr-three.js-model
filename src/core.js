// Shared helpers, the bike root group and the exploded-view registry.
import * as THREE from 'three';
import { toCreasedNormals, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE, toCreasedNormals, mergeGeometries };

export const V3 = THREE.Vector3, TAU = Math.PI * 2, D2R = Math.PI / 180;
export const V = (x, y, z = 0) => new V3(x, y, z);
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

// side-view texture space (metres), shared by planar UVs
export const X0 = -0.45, X1 = 1.70, Y0 = 0, Y1 = 1.25;

// Catmull-Rom resampling of section tables
function cr(a, b, c, d, t) { const t2 = t * t, t3 = t2 * t; return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); }
export function resample(S, n) {
  const out = [], m = S.length - 1;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1) * m, k = Math.min(Math.floor(u), m - 1), t = u - k;
    const a = S[Math.max(k - 1, 0)], b = S[k], c = S[k + 1], d = S[Math.min(k + 2, m)];
    out.push(b.map((_, j) => cr(a[j] ?? b[j], b[j], c[j] ?? b[j], d[j] ?? c[j], t)));
  }
  return out;
}
// smooth monotone 1-D function through [x, y] knots (linear, then box-filtered)
export function smoothFn(K, n = 480, passes = 5, rad = 7) {
  const a = K[0][0], b = K[K.length - 1][0], ys = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const x = a + (b - a) * i / (n - 1); let k = 0; while (k < K.length - 2 && K[k + 1][0] < x) k++;
    ys[i] = lerp(K[k][1], K[k + 1][1], clamp((x - K[k][0]) / (K[k + 1][0] - K[k][0]), 0, 1));
  }
  for (let p = 0; p < passes; p++) { const c = ys.slice(); for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let j = -rad; j <= rad; j++) { const q = clamp(i + j, 0, n - 1); s += c[q]; w++; } ys[i] = s / w; } }
  return (x) => { const f = clamp((x - a) / (b - a), 0, 1) * (n - 1), i = Math.min(Math.floor(f), n - 2); return lerp(ys[i], ys[i + 1], f - i); };
}

/* ---------- the bike ----------
   metres; x forward from the rear axle, y up from the ground, +z is the rider's right (exhaust side) */
export const BIKE = new THREE.Group(); BIKE.position.x = -0.72;
export function add(g, m, p = BIKE) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; }

/* ---------- exploded-view registry ----------
   Every assembly is a group; its offset is the direction it travels when the bike comes apart,
   d is its start delay (0..0.3) so the parts peel off in sequence. */
export const PARTS = [], LBLDEF = [];
export function part(name, off, d = 0, parent = BIKE, label) {
  const g = new THREE.Group(); g.name = name; parent.add(g);
  PARTS.push({ g, off: V(...off), d });
  if (label) LBLDEF.push([label[0], g, label[1], label[2] || V(0, 0, 1), !!label[3]]);
  return g;
}
