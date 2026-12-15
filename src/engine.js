// 999 cc ShiftCam inline-four: crankcase, cylinder block, head and cam cover as bevelled extrusions
// of the traced side profile; lathed clutch, alternator and ignition covers; throttle bodies;
// radiator and oil cooler as lofts; airbox.
import { THREE, V, V3, TAU, D2R, add, part, BIKE } from './core.js';
import { slab, loft, lathe, orient, turn, bar, pipe, pBarrel, pRing, bolt, sweep } from './geom.js';

// domed engine cover: lathe profile (r, h) turned about +z, optionally squashed to an oval
function cover(M, m, p, x, y, z0, r, depth, sd = 1, sx = 1, sy = 1) {
  const g = lathe([[0, depth], [r * 0.55, depth], [r * 0.85, depth * 0.85], [r * 0.98, depth * 0.55], [r * 1.02, 0.004], [r * 1.05, 0], [0, 0]].reverse(), 56);
  g.rotateX(Math.PI / 2); g.scale(sx, sy, sd); if (sd < 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } g.computeVertexNormals(); }
  g.translate(x, y, z0); return add(g, m, p);
}

export function buildEngine(ctx) {
  const { M } = ctx;
  const ENG = part('engine', [0, 0, 0], 0, BIKE, ['999 cc ShiftCam inline-four', V(0.72, 0.46, 0.19), V(0, 0, 1), true]);
  add(slab([[0.64, 0.40], [0.625, 0.33], [0.66, 0.29], [0.75, 0.285], [1.0, 0.28], [1.035, 0.29], [1.04, 0.31], [1.0, 0.36], [0.93, 0.47], [0.88, 0.60], [0.80, 0.625], [0.72, 0.60], [0.66, 0.54]], -0.14, 0.28, { r: 0.035, bev: 0.012 }), M.engine, ENG);
  add(slab([[0.861, 0.43], [1.005, 0.34], [1.09, 0.475], [0.946, 0.565]], -0.13, 0.26, { r: 0.012, bev: 0.008 }), M.engine, ENG);
  add(slab([[0.942, 0.568], [1.094, 0.472], [1.147, 0.557], [0.995, 0.653]], -0.135, 0.27, { r: 0.012, bev: 0.008 }), M.mag, ENG);
  add(slab([[1.012, 0.642], [1.13, 0.568], [1.154, 0.606], [1.036, 0.68]], -0.12, 0.24, { r: 0.016, bev: 0.008 }), M.engine, ENG);
  // cooling fins on the block face
  for (let i = 0; i < 5; i++) { const zz = -0.1 + i * 0.05, f = add(slab([[-0.002, -0.006], [0.002, -0.006], [0.002, 0.006], [-0.002, 0.006]], -0.015, 0.03, { r: 0.0015, bev: 0.0008 }), M.mag, ENG); f.position.set(1.09, 0.67, zz); f.rotation.z = -0.56; }
  // finned oil sump
  add(slab([[0.655, 0.31], [0.97, 0.30], [0.98, 0.215], [0.70, 0.205]], -0.125, 0.25, { r: 0.02, bev: 0.008 }), M.sump, ENG);
  turn(pBarrel(0.011, 0.125, 0.133, 0.002), M.fluid, ENG, V(0.80, 0.28, 0), 'z', 20);
  for (let i = 0; i < 4; i++) { const f = add(slab([[-0.11, -0.002], [0.11, -0.002], [0.11, 0.002], [-0.11, 0.002]], 0.124, 0.006, { r: 0.0015, bev: 0.0008 }), M.sump, ENG); f.position.set(0.81, 0.225 + i * 0.016, 0); }
  // clutch cover (right), ignition cover, alternator cover (left)
  cover(M, M.engine, ENG, 0.675, 0.53, 0.138, 0.07, 0.03, 1, 0.85, 1.06);
  cover(M, M.mag, ENG, 0.68, 0.535, 0.164, 0.042, 0.01, 1);
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; bolt(ENG, V(0.675 + Math.cos(a) * 0.063 * 0.85, 0.53 + Math.sin(a) * 0.063 * 1.06, 0.166), V(0, 0, 1), 0.0045); }
  cover(M, M.engine, ENG, 0.88, 0.32, 0.138, 0.05, 0.022, 1);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; bolt(ENG, V(0.88 + Math.cos(a) * 0.044, 0.32 + Math.sin(a) * 0.044, 0.16), V(0, 0, 1), 0.004); }
  cover(M, M.engine, ENG, 0.88, 0.32, -0.138, 0.075, 0.026, -1);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; bolt(ENG, V(0.88 + Math.cos(a) * 0.066, 0.32 + Math.sin(a) * 0.066, -0.162), V(0, 0, -1), 0.0045); }
  add(slab([[0.79, 0.47], [0.66, 0.465], [0.64, 0.37], [0.70, 0.33], [0.79, 0.36]], -0.168, 0.02, { r: 0.02 }), M.satin, ENG);
  // starter motor, oil filler, throttle bodies with injector rail, water pump, shift shaft
  turn(pBarrel(0.03, -0.03, 0.1, 0.006), M.mag, ENG, V(0.80, 0.545, 0), 'z', 24);
  turn(pBarrel(0.016, 0.14, 0.17, 0.003), M.alu, ENG, V(0.83, 0.43, 0), 'z', 16);
  for (const z of [-0.1, -0.034, 0.034, 0.1]) {
    const a = V(0.975, 0.6, z), b = V(0.945, 0.705, z), d = new V3().subVectors(b, a), L = d.length();
    const g = lathe([[0, 0], [0.024, 0], [0.024, L * 0.35], [0.027, L * 0.38], [0.027, L * 0.62], [0.024, L * 0.65], [0.026, L - 0.006], [0.024, L], [0, L]], 24); orient(g, a, d); add(g, M.alu, ENG);
  }
  bar(V(0.96, 0.64, -0.13), V(0.96, 0.64, 0.13), 0.008, M.dark, ENG, 10);
  turn(pBarrel(0.04, -0.17, -0.14, 0.006), M.mag, ENG, V(1.0, 0.27, 0), 'z', 30);
  turn(pBarrel(0.007, -0.17, -0.14, 0.001), M.alu, ENG, V(0.69, 0.43, 0), 'z', 10);
  // sprocket cover (left)
  add(slab([[0.79, 0.47], [0.69, 0.48], [0.645, 0.43], [0.66, 0.36], [0.75, 0.34], [0.80, 0.38]], -0.19, 0.02, { r: 0.025, bev: 0.005 }), M.engine, ENG);

  /* ---------- radiator + oil cooler ---------- */
  const RAD = part('rad', [0.3, 0.05, 0], 0.2, BIKE, ['Radiator and oil cooler', V(1.24, 0.66, 0.12), V(1, 0, 0.4), true]);
  {
    const r = new THREE.Group(); r.position.set(1.2, 0.585, 0); r.rotation.z = -19.6 * D2R; RAD.add(r);
    add(loft([[0.015, -0.15, 0.15, 0.17, 0.17, 10], [-0.015, -0.15, 0.15, 0.17, 0.17, 10]], { seg: 2, ring: 64 }), M.radiator, r);
    for (const sd of [-1, 1]) add(loft([[0.018, -0.155, 0.155, 0.011, 0.011, 3, sd * 0.18], [-0.018, -0.155, 0.155, 0.011, 0.011, 3, sd * 0.18]], { seg: 2, ring: 32 }), M.satin, r);
    add(loft([[0.018, 0.149, 0.171, 0.19, 0.19, 4], [-0.018, 0.149, 0.171, 0.19, 0.19, 4]], { seg: 2, ring: 40 }), M.satin, r);
    const o = new THREE.Group(); o.position.set(1.135, 0.378, 0); o.rotation.z = -18 * D2R; RAD.add(o);
    add(loft([[0.011, -0.0425, 0.0425, 0.11, 0.11, 8], [-0.011, -0.0425, 0.0425, 0.11, 0.11, 8]], { seg: 2, ring: 48 }), M.radiator, o);
    pipe([[1.17, 0.75, -0.12], [1.12, 0.74, -0.13], [1.06, 0.66, -0.1]], 0.014, M.rubber, RAD, 24);
    pipe([[1.15, 0.44, -0.15], [1.08, 0.36, -0.15], [1.02, 0.3, -0.14]], 0.014, M.rubber, RAD, 24);
  }
  /* ---------- airbox under the tank cover ---------- */
  const AIRBOX = part('airbox', [0.06, 0.34, 0], 0.22, BIKE, ['Airbox', V(0.97, 0.86, 0.12), V(0, 1, 0.5), true]);
  add(loft([[1.12, 0.72, 0.84, 0.07, 0.06, 2.6], [1.09, 0.70, 0.87, 0.12, 0.1, 3.4], [0.96, 0.69, 0.88, 0.135, 0.11, 3.6], [0.84, 0.70, 0.86, 0.13, 0.1, 3.4], [0.80, 0.72, 0.83, 0.08, 0.06, 2.6]], { seg: 30, ring: 40 }), M.satin, AIRBOX);
  add(sweep([V(1.12, 0.78, 0), V(1.2, 0.765, 0), V(1.27, 0.74, 0)], () => [0.034, 0.026, 2.6], { seg: 16, ring: 28 }), M.satin, AIRBOX);   // ram-air duct
  return { ENG };
}
