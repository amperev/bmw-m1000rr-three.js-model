// Front end that turns with the bars: 45 mm upside-down fork (lathed tubes), cast clamps,
// clip-ons, levers, master cylinder, brake lines swept along splines, front fender.
import { THREE, V, V3, D2R, TAU, add, part } from './core.js';
import { FA, RAKE, OFS, CAL_T, FORK_Z, forkPt, forkFrame } from './dims.js';
import { lathe, orient, pBarrel, pRing, turn, bar, pipe, slab, rshape, circlePath, arcShell, puv, bolt, sweep } from './geom.js';

// a lathed tube along the fork axis (local y) at lateral z
const fy = (prof, m, p, z, seg = 40, x = 0) => { const g = lathe(prof, seg); g.translate(x, 0, z); return add(g, m, p); };

export function buildFront(ctx, steerIn) {
  const { M } = ctx;
  const FORK = part('fork', [0.3, 0.14, 0], 0.22, steerIn, ['Fully adjustable USD fork', forkPt(0.5).add(V(0, 0, 0.14)), V(0, 0, 1)]);
  const F = forkFrame(); FORK.add(F);
  for (const z of [-FORK_Z, FORK_Z]) {
    const sd = Math.sign(z);
    // axle foot: lathed boss + radial caliper lug (extruded Bezier outline)
    fy([[0, -0.04], [0.026, -0.04], [0.031, -0.032], [0.031, 0.085], [0.027, 0.105], [0.0235, 0.11], [0, 0.11]], M.fork, F, z, 40);
    const boss = lathe(pBarrel(0.033, -0.03, 0.028, 0.004), 32); boss.rotateX(Math.PI / 2); if (sd < 0) boss.rotateX(Math.PI); boss.translate(0, 0, z); add(boss, M.fork, F);
    for (const y of [-0.018, 0.018]) { const g = lathe(pBarrel(0.0055, 0, 0.012, 0.0015), 6); g.rotateZ(Math.PI / 2); g.translate(-0.03, y, z + sd * 0.012); add(g, M.alu, F); }
    add(slab([[0.02, -0.03], [0.022, 0.07], [-0.03, 0.165], [-0.066, 0.198], [-0.092, 0.19], [-0.168, 0.118], [-0.165, 0.086], [-0.09, 0.05], [-0.03, -0.035]], 0, 0.018, { r: 0.012, bev: 0.004, holes: [[[-0.035, 0.085], [-0.062, 0.145], [-0.115, 0.105], [-0.07, 0.068]]] }).translate(0, 0, sd > 0 ? 0.106 : -0.124), M.fork, F);
    const rf = add(slab([[-0.015, -0.025], [0.015, -0.025], [0.015, 0.025], [-0.015, 0.025]], -0.002, 0.004, { r: 0.006, bev: 0.0012 }), M.amberLens, F);   // amber reflector
    rf.rotation.y = Math.PI / 2 * 0; rf.position.set(0.012, 0.13, z + sd * 0.031);
    // DLC-coated 45 mm stanchion, dust seal, 56 mm outer tube with machined collar, top cap + preload/damping adjusters
    fy(pBarrel(0.0225, 0.09, 0.36, 0.002), M.dlc, F, z, 48);
    fy([[0.0226, 0.33], [0.0296, 0.332], [0.0304, 0.345], [0.0296, 0.36], [0.0226, 0.36]], M.rubber, F, z, 40);
    fy([[0.0226, 0.355], [0.0296, 0.357], [0.0298, 0.38], [0.0289, 0.384], [0.0289, 0.62], [0.0286, 0.70], [0.0215, 0.70]], M.fork, F, z, 48);
    fy(pRing(0.0289, 0.0297, 0.36, 0.38, 0.0008), M.alu, F, z, 48);
    fy(pBarrel(0.0215, 0.70, 0.714, 0.0015), M.alu, F, z, 6);
    fy(pBarrel(0.012, 0.714, 0.727, 0.002), sd < 0 ? M.gold : M.redAno, F, z, 20);
    fy(pRing(0.0289, 0.0335, 0.623, 0.648, 0.002), M.dark, F, z, 32);                                   // clip-on clamp
    for (const y of [0.629, 0.642]) { const g = lathe(pBarrel(0.004, 0, 0.02, 0.001), 8); g.rotateZ(Math.PI / 2); g.translate(-0.04, y, z); add(g, M.alu, F); }
  }
  // axle with nut and pinch-bolt collar
  { const ax = lathe(pBarrel(0.012, -0.135, 0.135, 0.002), 16); ax.rotateX(Math.PI / 2); add(ax, M.alu, F);
    const n1 = lathe(pBarrel(0.02, 0.135, 0.142, 0.0015), 6); n1.rotateX(Math.PI / 2); add(n1, M.alu, F); }
  // lower (forged) and upper (milled) triple clamps: extruded Bezier plates in the clamp plane
  const clampG = (y, t, m) => {
    const sh = rshape([[0.036, -0.142], [0.036, 0.142], [-OFS - 0.02, 0.122], [-OFS - 0.05, 0], [-OFS - 0.02, -0.122]], 0.03);
    sh.holes.push(circlePath(-OFS, 0, 0.012, 16)); for (const z of [-FORK_Z, FORK_Z]) sh.holes.push(circlePath(0, z, 0.0285, 24));
    const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 10 });
    g.rotateX(-Math.PI / 2); g.translate(0, y, 0); add(g, m, F);
  };
  clampG(0.455, 0.036, M.fork); clampG(0.668, 0.02, M.mag);
  for (const z of [-FORK_Z, FORK_Z]) { fy(pRing(0.0289, 0.034, 0.455, 0.495, 0.003), M.fork, F, z, 32); fy(pRing(0.0289, 0.034, 0.668, 0.692, 0.003), M.mag, F, z, 32); }
  fy(pBarrel(0.022, 0.688, 0.705, 0.002), M.alu, F, 0, 6, -OFS);
  fy(pBarrel(0.016, 0.42, 0.67, 0.002), M.dark, F, 0, 16, -OFS);
  bar(V(-OFS - 0.03, 0.64, -0.09), V(-OFS - 0.03, 0.64, 0.07), 0.011, M.gold, F, 16);                     // steering damper

  // clip-ons, switch gear, levers, master cylinder, reservoir
  for (const sd of [-1, 1]) {
    const a = forkPt(0.636).add(V(0, 0, sd * FORK_Z)), b = V(1.094, 0.848, sd * 0.352);
    const d = new V3().subVectors(b, a).normalize();
    bar(a, b, 0.011, M.dark, FORK, 16);
    bar(a.clone().lerp(b, 0.5), a.clone().lerp(b, 0.96), 0.0175, M.rubber, FORK, 22);                    // grip
    for (let i = 0; i < 6; i++) bar(a.clone().lerp(b, 0.52 + i * 0.07), a.clone().lerp(b, 0.535 + i * 0.07), 0.0182, M.rubber, FORK, 22);
    // switch cube as a loft so it has rounded edges
    const sw = sweep([a.clone().lerp(b, 0.33), a.clone().lerp(b, 0.5)], () => [0.024, 0.02, 3.2], { seg: 4, ring: 28, side: V(1, 0, 0) }); add(sw, M.satin, FORK);
    for (let i = 0; i < 3; i++) { const p = a.clone().lerp(b, 0.36 + i * 0.045).add(V(-0.022, 0.012, 0)); const bt = add(slab([[-0.004, -0.005], [0.004, -0.005], [0.004, 0.005], [-0.004, 0.005]], -0.006, 0.012, { r: 0.002, bev: 0.001 }), i === 1 && sd > 0 ? M.redAno : M.dark, FORK); bt.position.copy(p); }
    bar(b, b.clone().addScaledVector(d, 0.026), 0.016, M.alu, FORK, 20);                                // bar-end weight
    const pv = a.clone().lerp(b, 0.42).add(V(0.035, 0, 0));
    pipe([[pv.x, pv.y, pv.z], [pv.x + 0.02, pv.y - 0.01, sd * (Math.abs(pv.z) + 0.05)], [pv.x - 0.005, pv.y - 0.02, sd * (Math.abs(pv.z) + 0.11)], [pv.x - 0.045, pv.y - 0.03, sd * (Math.abs(pv.z) + 0.16)]], 0.0055, M.alu, FORK, 24);   // lever
    if (sd > 0) {
      bar(pv.clone().add(V(-0.005, 0.0, -0.01)), pv.clone().add(V(0.07, 0.02, -0.03)), 0.013, M.dark, FORK, 16);   // radial master cylinder
      fy(pBarrel(0.017, 1.0, 1.045, 0.002), M.fluid, FORK, 0.118, 24, 1.205); fy(pBarrel(0.019, 1.045, 1.058, 0.003), M.dark, FORK, 0.118, 24, 1.205);
      pipe([[1.205, 1.0, 0.118], [1.215, 0.96, 0.13], [pv.x + 0.06, pv.y + 0.02, pv.z - 0.03]], 0.004, M.rubber, FORK, 20);
    }
  }
  // braided lines: master cylinder -> splitter -> each caliper, swept along Catmull-Rom splines
  const top = V(1.24, 0.905, 0.12);
  for (const sd of [-1, 1]) {
    const p = FA.clone().add(V(Math.cos(CAL_T) * 0.18 + 0.03, Math.sin(CAL_T) * 0.18 + 0.12, sd * 0.098));
    pipe([top, V(1.29, 0.8, sd * 0.07), V(forkPt(0.42).x - 0.045, forkPt(0.42).y, sd * 0.08), V(forkPt(0.22).x - 0.05, forkPt(0.22).y, sd * 0.1), p], 0.0042, M.rubber, FORK, 70);
  }

  /* front fender: shell swept round the wheel axis, plus fork-mounted arms */
  const FEND = part('fender', [0.42, 0.42, 0], 0.15, steerIn);
  const g = arcShell(0.305, 0.03, 0.07, 40 * D2R, 122 * D2R, 0.3); g.translate(FA.x, FA.y, 0); add(puv(g), M.plasticDS, FEND);
  for (const sd of [-1, 1]) {
    add(slab([[1.405, 0.6], [1.49, 0.618], [1.505, 0.575], [1.47, 0.495], [1.425, 0.462], [1.402, 0.5]], sd > 0 ? 0.07 : -0.084, 0.014, { r: 0.014, bev: 0.004 }), M.plastic, FEND);
    bolt(FEND, V(1.44, 0.49, sd * 0.084), V(0, 0, sd));
    add(slab([[1.425, 0.53], [1.475, 0.56], [1.48, 0.53], [1.44, 0.505]], sd > 0 ? 0.082 : -0.085, 0.003, { r: 0.006, bev: 0.001 }), M.hole, FEND);
  }
  return { FORK, FEND };
}
