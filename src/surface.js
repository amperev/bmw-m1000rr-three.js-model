// The fairing surface. At each height y the plan-view outline is z = Wf(x, y), closing to the
// centreline at the nose profile xn(y) traced from the studio side photo. s is arc length from the
// centreline, so panels are drawn flat in (s, y), extruded with Bezier-filleted outlines, and then
// bent onto the lofted surface without stretching.
import { THREE, V3, lerp, clamp, sstep, smoothFn } from './core.js';
import { rshape, subdiv, flipW, creased } from './geom.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';

export const xn = smoothFn([[0.06, 1.28], [0.30, 1.42], [0.50, 1.50], [0.62, 1.54], [0.69, 1.565], [0.72, 1.578], [0.755, 1.585], [0.79, 1.573], [0.83, 1.546], [0.866, 1.517], [0.90, 1.493], [0.938, 1.468], [0.975, 1.445], [1.03, 1.408], [1.10, 1.36], [1.28, 1.24]]);
export const Wside = (x, y) => {
  let w = 0.214 - 0.058 * sstep(0.5, 0.18, y) - 0.02 * sstep(0.84, 1.12, y);
  w -= 0.042 * sstep(1.04, 0.70, x);
  const d = (x - 1.25) * 0.6 - (y - 0.60) * 0.8;                     // character crease
  w += 0.007 * Math.exp(-((d / 0.022) ** 2)) * sstep(0.98, 1.12, x) * sstep(1.42, 1.32, x);
  return w;
};
export const Wf = (x, y) => { const u = (xn(y) - x) / 0.3; return u <= 0 ? 0 : Wside(x, y) * (u >= 1 ? 1 : Math.sin(u * Math.PI / 2) ** 0.6); };

const SY0 = 0.06, SY1 = 1.28, SNY = 123, SK = 280, SLX = 1.55, ST = [];
for (let j = 0; j < SNY; j++) {
  const y = SY0 + (SY1 - SY0) * j / (SNY - 1), x0 = xn(y), xs = new Float64Array(SK + 1), ss = new Float64Array(SK + 1);
  let px = x0, pz = 0, s = 0;
  for (let k = 0; k <= SK; k++) { const x = x0 - SLX * (k / SK) ** 2, z = Wf(x, y); if (k) s += Math.hypot(x - px, z - pz); xs[k] = x; ss[k] = s; px = x; pz = z; }
  ST.push({ xs, ss });
}
function rowS(r, x) {
  const xs = r.xs, n = xs.length - 1; if (x >= xs[0]) return 0; if (x <= xs[n]) return r.ss[n] + (xs[n] - x);
  let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] > x) lo = m; else hi = m; }
  return lerp(r.ss[lo], r.ss[hi], (xs[lo] - x) / (xs[lo] - xs[hi]));
}
function rowX(r, s) {
  const ss = r.ss, n = ss.length - 1; if (s <= 0) return r.xs[0]; if (s >= ss[n]) return r.xs[n] - (s - ss[n]);
  let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ss[m] < s) lo = m; else hi = m; }
  return lerp(r.xs[lo], r.xs[hi], (s - ss[lo]) / (ss[hi] - ss[lo]));
}
function rows(y) { const f = clamp((y - SY0) / (SY1 - SY0) * (SNY - 1), 0, SNY - 1.0001), j = Math.floor(f); return [ST[j], ST[j + 1], f - j]; }
export const toS = (x, y) => { const [a, b, t] = rows(y); return lerp(rowS(a, x), rowS(b, x), t); };
export function F(s, y, out = new V3()) { const [a, b, t] = rows(y), as = Math.abs(s), x = lerp(rowX(a, as), rowX(b, as), t); return out.set(x, y, Math.sign(s) * Wf(x, y)); }
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3();
export function FN(s, y, out = new V3(), e = 0.0015) {           // outward unit normal
  F(s, y + e, _a); F(s, y - e, _b); _a.sub(_b); F(s + e, y, _c); F(s - e, y, _d); _c.sub(_d);
  return out.crossVectors(_a, _c).normalize();
}
export const FS = 1.25, FY0 = 0.25, FY1 = 1.15;       // fairing texture space (s, y)
export const XY = (pts, sg = 1, closed = true) => subdiv(pts, 0.02, closed).map(p => [sg * toS(p[0], p[1]), p[1], p[2]]);
export const mirS = (pts) => pts.map(([s, y, r]) => [-s, y, r]);
// point and normal on the surface at a side-view (x, y), side sd
export const onF = (x, y, sd = 1) => F(sd * toS(x, y), y, new V3());
export const onFN = (x, y, sd = 1) => FN(sd * toS(x, y), y, new V3());

// panel drawn in (s, y): extruded Bezier-filleted outline, tessellated, bent onto the surface
const TESSF = new TessellateModifier(0.011, 26);
export function pskin(outline, o = {}) {
  const sh = rshape(outline, o.r ?? 0.012); (o.holes || []).forEach(h => sh.holes.push(rshape(h, o.hr ?? 0.006, new THREE.Path())));
  const depth = o.depth ?? 0.0025, bev = o.bev ?? 0.0028, top = depth + bev, off = o.off ?? 0;
  let g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 2, curveSegments: 5 });
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); g.clearGroups(); g = (o.tess || TESSF).modify(g);
  const p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2), col = new Float32Array(n * 3), Q = new V3(), N = new V3();
  for (let i = 0; i < n; i++) {
    const s = p.getX(i), y = p.getY(i), h = p.getZ(i);
    F(s, y, Q); FN(s, y, N); Q.addScaledVector(N, h - top + off);
    p.setXYZ(i, Q.x, Q.y, Q.z);
    uv[i * 2] = Math.abs(s) / FS; uv[i * 2 + 1] = (y - FY0) / (FY1 - FY0);
    const c = lerp(0.13, 1, sstep(top * 0.25, top * 0.8, h)); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  flipW(g); return creased(g, o.crease ?? 0.6);
}
