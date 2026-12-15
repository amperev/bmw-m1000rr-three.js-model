// Chassis: aluminium bridge frame (deep spars swept along splines), lathed steering head,
// underslung swingarm (upper beam + lower brace swept along splines), full-floater shock with a
// helical spring tube, tubular rear subframe, rearsets and a 525 chain with extruded link plates.
import { THREE, V, V3, TAU, D2R, lerp, sstep, add, part, BIKE } from './core.js';
import { RA, RR, PIV, steerPt, DIR } from './dims.js';
import { sweep, pipe, bar, turn, lathe, orient, pBarrel, pRing, slab, loft, rshape, circlePath, mirZ, bolt } from './geom.js';
import { gearGeo } from './wheels.js';

export const FRAME_SPAR = [[1.205, 0.815], [1.10, 0.775], [0.96, 0.732], [0.84, 0.697], [0.745, 0.664], [0.685, 0.61], [0.652, 0.52], [0.63, 0.42], [0.632, 0.355]];
export const frameW = (x) => 0.06 + 0.125 * sstep(1.22, 0.98, x) - 0.02 * sstep(0.80, 0.64, x);   // spar half-width (plan view)

export function buildChassis(ctx) {
  const { M } = ctx;
  /* ---------- frame ---------- */
  const FRAME = part('frame', [0.04, 0.26, 0], 0.3, BIKE, ['Aluminium bridge frame', V(0.8, 0.71, 0.19), V(0, 0.4, 1), true]);
  {
    const n = FRAME_SPAR.length - 1;
    for (const sd of [-1, 1]) {
      const pts = FRAME_SPAR.map(([x, y]) => V(x, y, sd * frameW(x)));
      // section: half-thickness 15 mm, depth tapering from 86 mm at the head to 52 mm at the pivot
      add(sweep(pts, (t) => [0.015, lerp(0.086, 0.05, sstep(0, 0.5, t)) + 0.045 * sstep(0.55, 0.9, t), 4.5], { seg: 90, ring: 36 }), M.frame, FRAME);
      // engine hanger from the spar to the cylinder head
      pipe([steerPt(0.46).add(V(0, 0, sd * 0.03)), V(1.17, 0.73, sd * 0.11), V(1.13, 0.70, sd * 0.155)], 0.018, M.frame, FRAME, 24, null, 16);
      bolt(FRAME, V(0.64, 0.6, sd * (frameW(0.64) + 0.016)), V(0, 0, sd), 0.008);
    }
    // steering head tube (lathe) on the steering axis
    const a = steerPt(0.42), b = steerPt(0.68), g = lathe([[0.012, 0], [0.033, 0], [0.037, 0.008], [0.035, 0.03], [0.034, b.distanceTo(a) - 0.03], [0.037, b.distanceTo(a) - 0.008], [0.033, b.distanceTo(a)], [0.012, b.distanceTo(a)]], 36);
    orient(g, a, DIR); add(g, M.frame, FRAME);
    // swingarm pivot: through-bolt, eccentric inserts, nuts
    turn(pBarrel(0.012, -0.21, 0.21, 0.002), M.alu, FRAME, PIV, 'z', 20);
    for (const sd of [-1, 1]) {
      turn(pRing(0.012, 0.028, sd > 0 ? 0.178 : -0.2, sd > 0 ? 0.2 : -0.178, 0.002), M.frame, FRAME, PIV, 'z', 32);
      turn(pBarrel(0.019, sd > 0 ? 0.2 : -0.208, sd > 0 ? 0.208 : -0.2, 0.0015), M.alu, FRAME, PIV, 'z', 6);
    }
  }

  /* ---------- swingarm ---------- */
  const SWING = part('swing', [-0.3, -0.15, 0], 0.22, BIKE, ['Swingarm', V(0.3, 0.4, 0.18), V(0, 0, 1), true]);
  {
    for (const sd of [-1, 1]) {
      const z = sd * 0.153;
      const upper = [V(0.635, 0.455, z * 0.96), V(0.48, 0.43, z), V(0.28, 0.395, z), V(0.09, 0.358, z), V(0.0, 0.343, z)];
      add(sweep(upper, (t) => [0.019, lerp(0.04, 0.026, t), 4], { seg: 60, ring: 32 }), M.frame, SWING);
      const lower = [V(0.61, 0.39, z * 0.96), V(0.46, 0.315, z), V(0.3, 0.278, z), V(0.16, 0.285, z), V(0.05, 0.315, z)];
      add(sweep(lower, (t) => [0.017, lerp(0.026, 0.018, t), 4], { seg: 50, ring: 28 }), M.frame, SWING);
      // axle block with chain adjuster
      add(slab([[-0.055, 0.29], [0.075, 0.30], [0.08, 0.372], [-0.04, 0.37]], z - 0.021, 0.042, { r: 0.016, bev: 0.006 }), M.frame, SWING);
      add(slab([[-0.06, 0.34], [0.07, 0.345], [0.07, 0.3], [-0.06, 0.296]], sd > 0 ? 0.175 : -0.181, 0.006, { r: 0.006, bev: 0.0015 }), M.alu, SWING);
      turn(pBarrel(0.026, sd > 0 ? 0.176 : -0.186, sd > 0 ? 0.186 : -0.176, 0.002), M.alu, SWING, RA, 'z', 6);
      bar(V(0.085, 0.322, sd * 0.176), V(0.14, 0.322, sd * 0.176), 0.006, M.alu, SWING, 8);
    }
    // pivot housing and cross member, swept across the bike
    turn(pRing(0.012, 0.03, -0.172, 0.172, 0.004), M.frame, SWING, PIV, 'z', 32);
    add(sweep([V(0.525, 0.415, -0.16), V(0.525, 0.42, 0), V(0.525, 0.415, 0.16)], () => [0.04, 0.028, 4], { seg: 12, ring: 28, side: V(1, 0, 0) }), M.frame, SWING);
    // shock linkage rocker
    add(slab([[0.56, 0.37], [0.50, 0.33], [0.52, 0.30], [0.58, 0.33]], -0.04, 0.08, { r: 0.01 }), M.dark, SWING);
  }

  /* ---------- rear shock ---------- */
  const SHOCK = part('shock', [-0.05, 0.12, 0.4], 0.28, BIKE, ['Rear shock', V(0.5, 0.56, 0.06), V(0, 0, 1), true]);
  {
    const A = V(0.53, 0.36), B = V(0.47, 0.66), d = new V3().subVectors(B, A), L = d.length();
    // damper body, shaft and adjuster collar as one lathe profile from the lower eye upward
    const g = lathe([[0, 0], [0.012, 0], [0.014, 0.02], [0.0085, 0.03], [0.0085, 0.13 * L], [0.02, 0.13 * L], [0.04, 0.10 * L + 0.012], [0.04, 0.14 * L], [0.02, 0.14 * L + 0.004], [0.02, 0.55 * L], [0.026, 0.58 * L], [0.026, L - 0.025], [0.02, L - 0.012], [0.014, L], [0, L]], 32);
    orient(g, A, d); add(g, M.dark, SHOCK);
    const gc = lathe(pRing(0.02, 0.04, 0.1 * L, 0.14 * L, 0.003), 32); orient(gc, A, d); add(gc, M.gold, SHOCK);
    const n = V(d.y, -d.x, 0).normalize(), bz = V(0, 0, 1), dn = d.clone().normalize(), pts = [];
    for (let i = 0; i <= 220; i++) { const t = i / 220, a = t * 7.5 * TAU; pts.push(A.clone().addScaledVector(dn, L * (0.145 + 0.42 * t)).addScaledVector(n, Math.cos(a) * 0.034).addScaledVector(bz, Math.sin(a) * 0.034)); }
    pipe(pts, 0.0048, ctx.M.spring || (ctx.M.spring = new THREE.MeshPhysicalMaterial({ color: '#2c2e33', metalness: 0.6, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 })), SHOCK, 440, null, 8);
    turn(pBarrel(0.022, 0.03, 0.09, 0.003), M.dark, SHOCK, V(0.42, 0.62, 0), 'z', 24);           // remote reservoir
    turn(pBarrel(0.016, 0.09, 0.1, 0.002), M.gold, SHOCK, V(0.42, 0.62, 0), 'z', 20);
    pipe([[0.465, 0.64, 0.02], [0.44, 0.645, 0.04], [0.42, 0.62, 0.04]], 0.006, M.rubber, SHOCK, 12);
  }

  /* ---------- rear subframe ---------- */
  const SUB = part('subframe', [-0.28, 0.26, 0], 0.24);
  for (const sd of [-1, 1]) {
    pipe([[0.64, 0.745, sd * 0.1], [0.42, 0.80, sd * 0.088], [0.2, 0.86, sd * 0.075], [-0.02, 0.92, sd * 0.065]], 0.012, M.frame, SUB, 40, null, 14);
    pipe([[0.60, 0.52, sd * 0.115], [0.45, 0.63, sd * 0.1], [0.3, 0.75, sd * 0.088], [0.17, 0.85, sd * 0.08]], 0.011, M.frame, SUB, 40, null, 14);
    pipe([[0.42, 0.79, sd * 0.088], [0.39, 0.73, sd * 0.094], [0.36, 0.67, sd * 0.1]], 0.009, M.frame, SUB, 12, null, 12);
  }
  pipe([[0.1, 0.9, -0.07], [0.1, 0.905, 0], [0.1, 0.9, 0.07]], 0.01, M.frame, SUB, 12, null, 12);
  // battery / electronics box and inner rear fender under the seat
  add(loft([[0.66, 0.60, 0.755, 0.075, 0.085, 3.4], [0.56, 0.60, 0.77, 0.085, 0.095, 3.6], [0.46, 0.62, 0.775, 0.08, 0.09, 3.4], [0.38, 0.66, 0.78, 0.06, 0.07, 2.8]], { seg: 20, ring: 36 }), M.satin, SUB);

  /* ---------- rearsets ---------- */
  for (const sd of [1, -1]) {
    const G = part(sd > 0 ? 'rsR' : 'rsL', [0.02, -0.06, sd * 0.36], 0.2, BIKE, null);
    const g = slab([[0.625, 0.515], [0.56, 0.49], [0.47, 0.432], [0.43, 0.405], [0.45, 0.375], [0.53, 0.39], [0.615, 0.40]], 0.174, 0.012, { r: 0.012, bev: 0.002, holes: [[[0.58, 0.47], [0.53, 0.445], [0.54, 0.42], [0.59, 0.43]]] });
    add(sd > 0 ? g : mirZ(g), M.alu, G);
    // footpeg: knurled lathe profile
    const kn = [[0, 0], [0.009, 0]]; for (let i = 0; i < 6; i++) kn.push([0.011, 0.006 + i * 0.012], [0.0095, 0.012 + i * 0.012]); kn.push([0.011, 0.075], [0.008, 0.078], [0, 0.078]);
    turn(kn, M.alu, G, V(0.445, 0.405, sd * 0.18), V(0, 0, sd), 20);
    const hg = slab([[0.51, 0.47], [0.44, 0.445], [0.425, 0.425], [0.50, 0.435]], 0.188, 0.004, { r: 0.008, bev: 0.001 }); add(sd > 0 ? hg : mirZ(hg), M.alu, G);
    bar(V(0.45, 0.398, sd * 0.19), V(0.585, 0.36, sd * 0.196), 0.0065, M.dark, G, 10);
    bar(V(0.585, 0.36, sd * 0.196), V(0.592, 0.36, sd * 0.235), 0.008, M.alu, G, 12);
    if (sd < 0) bar(V(0.60, 0.385, -0.2), V(0.69, 0.43, -0.175), 0.004, M.alu, G, 8);
  }

  /* ---------- 525 chain: extruded figure-eight link plates + lathed rollers, instanced ---------- */
  const CHAIN = part('chain', [-0.24, 0, -0.34], 0.18, BIKE, ['525 chain', V(0.36, 0.42, -0.13), V(0, 0, -1), true]);
  {
    const Fs = { x: 0.705, y: 0.405, r: 0.041 }, R = { x: 0, y: RR, r: 0.111 }, Z = -0.125;
    const dx = Fs.x - R.x, dy = Fs.y - R.y, dd = Math.hypot(dx, dy), ph = Math.atan2(dy, dx), al = Math.acos((R.r - Fs.r) / dd);
    const tu = ph + al, tl = ph - al, seg = [];
    const pt = (c, t) => [c.x + Math.cos(t) * c.r, c.y + Math.sin(t) * c.r];
    const Ls = Math.hypot(pt(Fs, tu)[0] - pt(R, tu)[0], pt(Fs, tu)[1] - pt(R, tu)[1]);
    seg.push({ L: Ls, f: (s, l) => { const a = pt(R, tu), b = pt(Fs, tu), k = s / l; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; } });
    seg.push({ L: Fs.r * (tu - tl), f: (s) => pt(Fs, tu - s / Fs.r) });
    seg.push({ L: Ls, f: (s, l) => { const a = pt(Fs, tl), b = pt(R, tl), k = s / l; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; } });
    seg.push({ L: R.r * (TAU - (tu - tl)), f: (s) => pt(R, tl - s / R.r) });
    const total = seg.reduce((a, s) => a + s.L, 0);
    const at = (s) => { s = ((s % total) + total) % total; for (const g of seg) { if (s <= g.L) return g.f(s, g.L); s -= g.L; } return seg[0].f(0, 1); };
    const n = Math.round(total / 0.015875), pitch = total / n;
    // figure-eight plate: two end lobes joined by a waisted Bezier side
    const lp = (() => {
      const h = pitch / 2, r = 0.0058, w = 0.0045, s = new THREE.Shape();
      s.moveTo(-h, -r); s.quadraticCurveTo(0, -w, h, -r); s.absarc(h, 0, r, -Math.PI / 2, Math.PI / 2, false);
      s.quadraticCurveTo(0, w, -h, r); s.absarc(-h, 0, r, Math.PI / 2, Math.PI * 1.5, false);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.0016, bevelEnabled: true, bevelThickness: 0.0004, bevelSize: 0.0004, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -0.0008); return g;
    })();
    const outer = new THREE.InstancedMesh(lp, M.chainOuter, n * 2), inner = new THREE.InstancedMesh(lp, M.chainInner, n * 2);
    const rg = lathe(pBarrel(0.0046, -0.0065, 0.0065, 0.0008), 10); rg.rotateX(Math.PI / 2);
    const roll = new THREE.InstancedMesh(rg, M.steel, n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const a = at(i * pitch), b = at((i + 1) * pitch), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      q.setFromAxisAngle(V(0, 0, 1), Math.atan2(b[1] - a[1], b[0] - a[0]));
      const mesh = i % 2 ? inner : outer, off = i % 2 ? 0.0045 : 0.0078;
      for (const s of [-1, 1]) { m.compose(V(c[0], c[1], Z + s * off), q, sc); mesh.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), m); }
      m.compose(V(a[0], a[1], Z), q, sc); roll.setMatrixAt(i, m);
    }
    [outer, inner, roll].forEach(o => { o.castShadow = true; CHAIN.add(o); });
    const fs = add(gearGeo(16, 0.045, 0.039, false), M.steel, CHAIN); fs.position.set(Fs.x, Fs.y, Z);
    add(slab([[0.6, 0.47], [0.3, 0.42], [0.3, 0.4], [0.6, 0.45]], -0.135, 0.015, { r: 0.006, bev: 0.002 }), M.rubber, CHAIN);   // chain slider
  }
  return { FRAME, SWING };
}
