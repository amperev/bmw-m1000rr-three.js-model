// Geometry kit. No raw boxes or cylinders: every part is a loft, a sweep along a
// CatmullRomCurve3, a lathe of a measured profile, or an extruded Bezier-cornered outline.
import { THREE, V, V3, TAU, lerp, sstep, resample, X0, X1, Y0, Y1, add, BIKE, toCreasedNormals, mergeGeometries } from './core.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';

/* ---------- small utilities ---------- */
export function puv(g) {   // planar side-view UVs
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - X0) / (X1 - X0); uv[i * 2 + 1] = (p.getY(i) - Y0) / (Y1 - Y0); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
export function creased(g, ang) { g.scale(1000, 1000, 1000); g = toCreasedNormals(g, ang); g.scale(0.001, 0.001, 0.001); return g; }
export function flipW(g) {
  if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } return g; }
  for (const k in g.attributes) {
    const at = g.attributes[k], s = at.itemSize, A = at.array;
    for (let i = 0; i < at.count; i += 3) for (let j = 0; j < s; j++) { const t = A[(i + 1) * s + j]; A[(i + 1) * s + j] = A[(i + 2) * s + j]; A[(i + 2) * s + j] = t; }
  }
  return g;
}
export function mirZ(g) { const m = g.clone(); m.scale(1, 1, -1); return flipW(m); }
export const geo = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };

/* ---------- 2-D outlines with quadratic-Bezier fillets ---------- */
// polygon with rounded corners; a point may carry its own radius as [x,y,r]
export function rshape(pts, r = 0.015, path = new THREE.Shape()) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], rr = p1[2] ?? r;
    const ax = p0[0] - p1[0], ay = p0[1] - p1[1], l1 = Math.hypot(ax, ay) || 1e-9;
    const bx = p2[0] - p1[0], by = p2[1] - p1[1], l2 = Math.hypot(bx, by) || 1e-9;
    const k1 = Math.min(rr, l1 * 0.45), k2 = Math.min(rr, l2 * 0.45);
    const a = [p1[0] + ax / l1 * k1, p1[1] + ay / l1 * k1], b = [p1[0] + bx / l2 * k2, p1[1] + by / l2 * k2];
    if (i === 0) path.moveTo(a[0], a[1]); else path.lineTo(a[0], a[1]);
    if (rr > 0) path.quadraticCurveTo(p1[0], p1[1], b[0], b[1]);
  }
  path.closePath(); return path;
}
export const circlePath = (x, y, r, n = 12) => { const p = new THREE.Path(); for (let i = 0; i <= n; i++) { const a = -i / n * TAU; i ? p.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : p.moveTo(x + r, y); } return p; };
export const circlePts = (x, y, r, n = 20) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r, 0]);
export function subdiv(pts, maxL = 0.02, closed = true) {
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i]; out.push(a); if (!closed && i === n - 1) break;
    const b = pts[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.floor(L / maxL);
    for (let j = 1; j < k; j++) out.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k), 0]);
  }
  return out;
}
// a band of width w along a polyline
export function bandPts(path, w) {
  const L = [], R = [];
  path.forEach((p, i) => {
    const a = path[Math.max(i - 1, 0)], b = path[Math.min(i + 1, path.length - 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny); nx /= l; ny /= l;
    L.push([p[0] + nx * w / 2, p[1] + ny * w / 2, 0]); R.push([p[0] - nx * w / 2, p[1] - ny * w / 2, 0]);
  });
  return [...L, ...R.reverse()];
}

/* ---------- extrusions ---------- */
// side-view outline extruded across the bike, from z0 to z0+depth, bevelled edges
export function slab(pts, z0, depth, o = {}) {
  const sh = rshape(pts, o.r ?? 0.012); (o.holes || []).forEach(h => sh.holes.push(rshape(h, (o.r ?? 0.012) * 0.6, new THREE.Path())));
  const bev = o.bev ?? 0.004;
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.0005, depth - 2 * bev), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: o.bs ?? 2, curveSegments: o.cs ?? 6 });
  g.translate(0, 0, z0 + bev); return puv(g);
}
// outline extruded and then bent onto a surface z = W(x, y)
const TESS = new TessellateModifier(0.03, 16);
export function skin(pts, W, o = {}) {
  const sh = rshape(pts, o.r ?? 0.02); (o.holes || []).forEach(h => sh.holes.push(rshape(h, o.hr ?? 0.012, new THREE.Path())));
  const depth = o.depth ?? 0.003, bev = o.bev ?? 0.0035;
  let g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 2, curveSegments: 6 });
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); g.clearGroups();
  g = TESS.modify(g);
  const p = g.attributes.position, top = depth + bev;
  for (let i = 0; i < p.count; i++) p.setZ(i, W(p.getX(i), p.getY(i)) + (p.getZ(i) - top));
  puv(g); return creased(g, o.crease ?? 0.62);
}

/* ---------- lofts ---------- */
// loft along x: section = [x, yBottom, yTop, halfWidthBottom, halfWidthTop, superellipse n, zCentre]
// o.shape(t) may return a unit cross-section point [u, v] instead of the superellipse
export function loft(S, o = {}) {
  const R = resample(S, o.seg ?? 56), ring = o.ring ?? 44, a0 = o.a0 ?? 0, a1 = o.a1 ?? TAU;
  const full = Math.abs(a1 - a0 - TAU) < 1e-6, cols = full ? ring : ring + 1, pos = [], idx = [];
  for (const s of R) {
    const [x, yb, yt, wb, wt, n = 2.5, zc = 0] = s, ym = (yb + yt) / 2, hh = (yt - yb) / 2, e = 2 / n;
    for (let j = 0; j < cols; j++) {
      let u, v;
      if (o.shape) [u, v] = o.shape(j / ring);
      else { const a = a0 + (a1 - a0) * j / ring, c = Math.cos(a), sn = Math.sin(a); u = Math.sign(c) * Math.abs(c) ** e; v = Math.sign(sn) * Math.abs(sn) ** e; }
      pos.push(x, ym + v * hh, zc + u * lerp(wb, wt, (v + 1) / 2));
    }
  }
  const flip = R[R.length - 1][0] < R[0][0];
  const tri = (a, b, c) => flip ? idx.push(a, c, b) : idx.push(a, b, c);
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < ring; j++) {
    const j2 = full ? (j + 1) % ring : j + 1, a = i * cols + j, b = (i + 1) * cols + j, c = (i + 1) * cols + j2, d = i * cols + j2;
    tri(a, b, d); tri(b, c, d);
  }
  if (o.caps !== false && full) for (const i of [0, R.length - 1]) {
    const s = R[i], base = pos.length / 3; pos.push(s[0], (s[1] + s[2]) / 2, s[6] || 0);
    for (let j = 0; j < cols; j++) pos.push(pos[(i * cols + j) * 3], pos[(i * cols + j) * 3 + 1], pos[(i * cols + j) * 3 + 2]);
    const ba = (i === 0) ? flip : !flip;
    for (let j = 0; j < ring; j++) { const a = base + 1 + j, b = base + 1 + (j + 1) % ring; ba ? idx.push(base, b, a) : idx.push(base, a, b); }
  }
  return puv(geo(pos, idx));
}
// unit rounded polygon, resampled by arc length, for loft(o.shape)
export function polyShape(nSides, rot, round = 0.25, dense = 240) {
  const pts = [];
  for (let i = 0; i < nSides; i++) { const a = rot + i / nSides * TAU; pts.push([Math.cos(a), Math.sin(a), round]); }
  const sp = rshape(pts, round).getSpacedPoints(dense);
  return (t) => { const p = sp[Math.min(Math.round(t * dense), dense - 1)]; return [p.x, p.y]; };
}
// unit outline from arbitrary [u,v,r] points (any polygon), for loft(o.shape)
export function outlineShape(pts, round = 0.2, dense = 240) {
  const sp = rshape(pts, round).getSpacedPoints(dense);
  return (t) => { const p = sp[Math.min(Math.round(t * dense), dense - 1)]; return [p.x, p.y]; };
}

/* ---------- sweeps along CatmullRomCurve3 ---------- */
// round tube along a Catmull-Rom spline, optional per-vertex colour tint(t, color), lathe end caps
export function pipe(pts, r, m, p = BIKE, seg = 64, tint, rs = 16, caps = true) {
  const curve = pts.isCurve ? pts : new THREE.CatmullRomCurve3(pts.map(q => q.isVector3 ? q : V(...q)), false, 'centripetal');
  const g = new THREE.TubeGeometry(curve, seg, r, rs, false);
  if (tint) {
    const n = g.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const t = Math.floor(i / (rs + 1)) / seg; tint(t, c); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const o = add(g, m, p);
  if (caps) for (const t of [0, 1]) {
    const q = curve.getPointAt(t), d = curve.getTangentAt(t); if (!t) d.negate();
    const cg = lathe([[r, -r * 0.25], [r * 0.7, 0.0001], [0, 0.0001]], rs);
    orient(cg, q, d); const cm = add(cg, m, p);
    if (tint) { const n = cg.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(); tint(t, c); for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3); cg.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  }
  return o;
}
// generalised tube: a superellipse section [halfWidth, halfHeight, n] swept along a spline.
// side is the reference "width" direction (default +z) so planar curves do not twist.
export function sweep(pts, sec, o = {}) {
  const curve = pts.isCurve ? pts : new THREE.CatmullRomCurve3(pts.map(q => q.isVector3 ? q : V(...q)), false, 'centripetal');
  const N = o.seg ?? 80, K = o.ring ?? 32, side = o.side ?? V(0, 0, 1), pos = [], idx = [];
  const T = new V3(), S = new V3(), U = new V3(), Q = new V3();
  for (let i = 0; i <= N; i++) {
    const t = i / N; curve.getPointAt(t, Q); curve.getTangentAt(t, T);
    S.copy(typeof side === 'function' ? side(t) : side).addScaledVector(T, -T.dot(typeof side === 'function' ? side(t) : side)).normalize();
    U.crossVectors(S, T).normalize();
    const [hw, hh, n = 2, dz = 0, dy = 0] = sec(t), e = 2 / n;
    for (let k = 0; k < K; k++) {
      const a = k / K * TAU, c = Math.cos(a), s = Math.sin(a), u = Math.sign(c) * Math.abs(c) ** e, v = Math.sign(s) * Math.abs(s) ** e;
      pos.push(Q.x + S.x * (u * hw + dz) + U.x * (v * hh + dy), Q.y + S.y * (u * hw + dz) + U.y * (v * hh + dy), Q.z + S.z * (u * hw + dz) + U.z * (v * hh + dy));
    }
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K, c = a + K, d = b + K; idx.push(a, c, b, b, c, d); }
  if (o.caps !== false) for (const [i, fl] of [[0, 1], [N, 0]]) {
    const base = pos.length / 3; let cx = 0, cy = 0, cz = 0;
    for (let k = 0; k < K; k++) { cx += pos[(i * K + k) * 3]; cy += pos[(i * K + k) * 3 + 1]; cz += pos[(i * K + k) * 3 + 2]; }
    pos.push(cx / K, cy / K, cz / K);
    for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K; fl ? idx.push(base, a, b) : idx.push(base, b, a); }
  }
  let g = geo(pos, idx); if (o.flip) flipW(g), g.computeVertexNormals();
  if (o.crease) g = creased(g.toNonIndexed(), o.crease);
  return puv(g);
}
// aerofoil section swept along a 3D spline (winglets): chord direction cdir(t), chord(t), thickness th(t)
export function sweepFoil(path, chord, cdir, th, o = {}) {
  const curve = new THREE.CatmullRomCurve3(path.map(p => V(...p)), false, 'centripetal');
  const N = o.seg ?? 90, K = 32, pos = [], idx = [], T = new V3(), C = new V3(), Nn = new V3(), Q = new V3();
  // NACA-like section: rounded leading edge at u=-0.5, sharp trailing edge at u=+0.5, cambered
  const foil = []; for (let k = 0; k < K; k++) {
    const a = k / K * TAU, x = -0.5 * Math.cos(a), xl = x + 0.5;                   // xl: 0 at the leading edge (u = -0.5), 1 at the trailing edge
    const t = 0.6 * (0.2969 * Math.sqrt(Math.max(xl, 0)) - 0.126 * xl - 0.3516 * xl ** 2 + 0.2843 * xl ** 3 - 0.1015 * xl ** 4);
    const camber = (o.camber ?? 0.04) * Math.sin(Math.PI * xl);
    foil.push([x, -Math.sign(Math.sin(a)) * t + camber]);   // counter-clockwise in (u, v) so normals face out
  }
  for (let i = 0; i <= N; i++) {
    const t = i / N; curve.getPointAt(t, Q); curve.getTangentAt(t, T);
    cdir(t, C); C.addScaledVector(T, -C.dot(T)).normalize();
    Nn.crossVectors(T, C).normalize();
    const c = chord(t), h = th(t) / 0.12;
    for (const [u, v] of foil) pos.push(Q.x + C.x * u * c + Nn.x * v * h, Q.y + C.y * u * c + Nn.y * v * h, Q.z + C.z * u * c + Nn.z * v * h);
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K, c = a + K, d = b + K; idx.push(a, c, b, b, c, d); }
  for (const [i, fl] of [[0, 1], [N, 0]]) { const base = pos.length / 3, q = curve.getPointAt(i / N); pos.push(q.x, q.y, q.z); for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K; fl ? idx.push(base, b, a) : idx.push(base, a, b); } }
  return puv(geo(pos, idx));
}
// shell swept around a wheel axis (fenders, hugger): arc from t0 to t1 at radius R0..R0+h
export function arcShell(R0, h, hw, t0, t1, taper = 0.4) {
  const seg = 56, cols = 20, pos = [], idx = [];
  for (let i = 0; i < seg; i++) {
    const f = i / (seg - 1), th = lerp(t0, t1, f), k = Math.sin(Math.PI * f) ** taper, w = hw * (0.8 + 0.2 * k), hh = h * (0.5 + 0.5 * k);
    for (let j = 0; j < cols; j++) { const ph = lerp(-Math.PI / 2, Math.PI / 2, j / (cols - 1)), r = R0 + hh * Math.cos(ph); pos.push(Math.cos(th) * r, Math.sin(th) * r, w * Math.sin(ph)); }
  }
  for (let i = 0; i < seg - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j, b = a + cols; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return geo(pos, idx);
}

/* ---------- lathes ---------- */
// profile [[r, h], ...] turned about local +y. Order the profile from the bottom up so normals face out.
export function lathe(prof, seg = 32, phi0 = 0, phiL = TAU) {
  return new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(Math.max(r, 0), h)), seg, phi0, phiL);
}
const _q = new THREE.Quaternion(), _up = V(0, 1, 0);
export function orient(g, at, dir) { _q.setFromUnitVectors(_up, dir.clone().normalize()); g.applyQuaternion(_q); g.translate(at.x, at.y, at.z); return g; }
// solid of revolution with chamfered ends, h0..h1 along the axis; r2 tapers the top
export function pBarrel(r, h0, h1, ch, r2 = r) {
  const c = Math.min(ch ?? Math.min(r, r2) * 0.2, (h1 - h0) * 0.3, Math.min(r, r2) * 0.9);
  return [[0, h0], [r - c, h0], [r, h0 + c], [r2, h1 - c], [r2 - c, h1], [0, h1]];
}
// hollow collar / washer
export function pRing(ri, ro, h0, h1, ch = 0.001) {
  return [[ri, h0], [ro - ch, h0], [ro, h0 + ch], [ro, h1 - ch], [ro - ch, h1], [ri, h1], [ri, h0]];
}
// turned part along an axis: axis 'x' | 'y' | 'z' | Vector3 from point at
export function turn(prof, m, p, at = V(0, 0, 0), axis = 'z', seg = 32, phi0, phiL) {
  const g = lathe(prof, seg, phi0, phiL);
  const d = axis === 'x' ? V(1, 0, 0) : axis === 'y' ? V(0, 1, 0) : axis === 'z' ? V(0, 0, 1) : axis;
  orient(g, at, d); return add(g, m, p);
}
// turned bar between two points (round members), chamfered ends, r2 = radius at b
export function bar(a, b, r, m, p = BIKE, seg = 16, r2 = r) {
  const d = new V3().subVectors(b, a), L = d.length();
  const g = lathe(pBarrel(r, 0, L, Math.min(r, r2) * 0.25, r2), seg); orient(g, a, d); return add(g, m, p);
}

/* ---------- fasteners, merged per part ---------- */
export const BOLTS = new Map();
// socket-head cap screw: a lathe with a hex socket recess
export function bolt(parent, p, n, r = 0.0055) {
  const g = lathe([[0, r * 0.35], [r * 0.5, r * 0.35], [r * 0.52, r * 0.75], [r * 0.92, r * 0.78], [r, r * 0.6], [r * 1.02, 0], [0, 0]].reverse(), 12);
  orient(g, p, n);
  if (!BOLTS.has(parent)) BOLTS.set(parent, []); BOLTS.get(parent).push(g.index ? g.toNonIndexed() : g);
}
export function flushBolts(m) {
  for (const [parent, list] of BOLTS) { list.forEach(g => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); }); const o = add(mergeGeometries(list), m, parent); o.castShadow = false; }
  BOLTS.clear();
}
