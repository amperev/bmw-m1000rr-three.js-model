// Titanium exhaust: four heat-tinted headers swept along splines, collector, pre-silencer/catalyst
// box under the engine (faceted loft), link pipe and the hexagonal silencer with a carbon end cap
// and a lathed titanium outlet.
import { THREE, V, V3, TAU, add, part, BIKE } from './core.js';
import { pipe, loft, lathe, orient, turn, bar, slab, polyShape, outlineShape, pBarrel, pRing, bolt } from './geom.js';

export const heat = (t, c) => {
  const stops = [[0, '#c7c9cc'], [0.1, '#d6b46a'], [0.24, '#b0773e'], [0.38, '#7d4f86'], [0.52, '#4a68b0'], [0.7, '#8fa0b8'], [1, '#b9bcc0']];
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) { const k = (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]); c.set(stops[i - 1][1]).lerp(new THREE.Color(stops[i][1]), k); return; }
  c.set(stops[stops.length - 1][1]);
};

export function buildExhaust(ctx) {
  const { M } = ctx;
  const HDR = part('headers', [0.1, -0.2, 0], 0.24, BIKE, ['Titanium headers', V(1.08, 0.3, 0.1), V(1, -0.2, 0.6), true]);
  for (const z of [-0.1, -0.034, 0.034, 0.1]) {
    pipe([[1.118, 0.515, z], [1.122, 0.44, z * 0.98], [1.1, 0.36, z * 0.95], [1.075, 0.28, z * 0.85], [1.03, 0.205, z * 0.7], [0.96, 0.17, z * 0.45], [0.89, 0.158, z * 0.15]], 0.018, M.ti, HDR, 70, heat);
    const fl = lathe(pRing(0.019, 0.026, -0.004, 0.004, 0.0015), 24); orient(fl, V(1.12, 0.51, z), V(0.03, 1, 0)); add(fl, M.steel, HDR);   // port flange
  }
  pipe([[0.90, 0.158, 0], [0.86, 0.17, 0.012], [0.81, 0.186, 0.025]], 0.03, M.ti, HDR, 24, (t, c) => heat(0.6 + t * 0.15, c));
  add(loft([[0.93, 0.135, 0.185, 0.04, 0.04, 2], [0.88, 0.125, 0.19, 0.075, 0.075, 2.4], [0.84, 0.13, 0.19, 0.04, 0.04, 2]], { seg: 16, ring: 28 }), M.tiShell, HDR);

  const PRESIL = part('presil', [-0.02, -0.3, 0.02], 0.2);
  {
    // catalyst tube: lathe with weld bands, x 0.80 -> 0.60 at y 0.19
    const ct = lathe([[0, 0], [0.026, 0], [0.03, 0.006], [0.031, 0.012], [0.03, 0.018], [0.03, 0.09], [0.0315, 0.095], [0.0315, 0.105], [0.03, 0.11], [0.03, 0.19], [0.034, 0.2], [0, 0.2]], 32);
    orient(ct, V(0.85, 0.186, 0.025), V(-1, 0.004, -0.04)); add(ct, M.tiDark, PRESIL);
    // pre-silencer: pressed box with chamfered (octagonal) section, tapered nose, flat floor
    const oct = outlineShape([[1, -0.62], [1, 0.6], [0.62, 1], [-0.62, 1], [-1, 0.6], [-1, -0.62], [-0.78, -1], [0.78, -1]], 0.09);   // chamfered pressing
    add(loft([[0.37, 0.14, 0.195, 0.08, 0.07, 0, 0.015], [0.382, 0.128, 0.212, 0.103, 0.095, 0, 0.015], [0.42, 0.125, 0.218, 0.11, 0.1, 0, 0.015], [0.58, 0.125, 0.222, 0.11, 0.1, 0, 0.015], [0.635, 0.127, 0.222, 0.107, 0.096, 0, 0.015], [0.652, 0.14, 0.214, 0.08, 0.07, 0, 0.015], [0.66, 0.155, 0.21, 0.04, 0.036, 0, 0.02]], { seg: 48, ring: 72, shape: oct }), M.tiDark, PRESIL);
    // upper chamber on the front half of the box
    add(loft([[0.49, 0.2, 0.222, 0.05, 0.04, 0, 0.02], [0.51, 0.2, 0.258, 0.075, 0.06, 0, 0.02], [0.62, 0.2, 0.262, 0.08, 0.065, 0, 0.02], [0.645, 0.2, 0.24, 0.06, 0.05, 0, 0.02]], { seg: 24, ring: 48, shape: oct }), M.tiDark, PRESIL);
    // stamped side rib and mounting bosses
    for (const sd of [-1, 1]) add(loft([[0.41, 0.168, 0.182, 0.004, 0.004, 2, 0.015 + sd * 0.111], [0.6, 0.168, 0.182, 0.004, 0.004, 2, 0.015 + sd * 0.111]], { seg: 4, ring: 16 }), M.tiDark, PRESIL);
    for (const [x, y] of [[0.40, 0.205], [0.6, 0.21]]) bolt(PRESIL, V(x, y, 0.118), V(0, 0.3, 1), 0.006);
  }

  const CAN = part('can', [-0.36, 0.04, 0.42], 0.14, BIKE, ['Titanium silencer', V(0.12, 0.55, 0.27), V(0, 0.3, 1)]);
  {
    pipe([[0.5, 0.235, 0.05], [0.47, 0.268, 0.09], [0.42, 0.295, 0.15], [0.375, 0.322, 0.215], [0.348, 0.343, 0.243]], 0.027, M.ti, CAN, 36, (t, c) => heat(0.85 + t * 0.15, c));
    const A = V(0.35, 0.343, 0.244), B = V(-0.035, 0.575, 0.256), L = A.distanceTo(B);
    const mg = new THREE.Group(); mg.position.copy(A); mg.quaternion.setFromUnitVectors(V(-1, 0, 0), new V3().subVectors(B, A).normalize()); CAN.add(mg);
    const hex = polyShape(6, Math.PI / 6, 0.22);
    add(loft([[0, -0.031, 0.031, 0.031, 0.031], [-0.03, -0.052, 0.052, 0.048, 0.048], [-0.09, -0.083, 0.083, 0.07, 0.07], [-L * 0.84, -0.085, 0.085, 0.071, 0.071], [-L * 0.86, -0.084, 0.084, 0.07, 0.07]], { seg: 36, ring: 60, shape: hex }), M.tiShell, mg);
    add(loft([[-L * 0.855, -0.0855, 0.0855, 0.0715, 0.0715], [-L * 0.95, -0.084, 0.084, 0.07, 0.07], [-L, -0.076, 0.076, 0.063, 0.063]], { seg: 14, ring: 60, shape: hex }), M.carbon, mg);
    // lathed outlet: rolled lip, bore and perforated-baffle face
    const og = lathe([[0.0, -0.03], [0.022, -0.03], [0.022, 0.012], [0.026, 0.016], [0.029, 0.012], [0.027, -0.02], [0.027, -0.03]].reverse(), 36);
    og.rotateZ(Math.PI / 2); og.translate(-L - 0.012, -0.012, 0); add(og, M.tiShell, mg);
    // carbon heat shield
    add(loft([[-0.07, -0.07, 0.07, 0.08, 0.08], [-0.21, -0.07, 0.07, 0.08, 0.08]], { seg: 8, ring: 40, a0: -0.25 * Math.PI, a1: 0.45 * Math.PI, caps: false }), M.carbonDS, mg);
    bar(V(0.13, 0.54, 0.2), V(0.24, 0.66, 0.13), 0.008, M.dark, CAN, 10);
    add(slab([[0.1, 0.525], [0.17, 0.505], [0.18, 0.54], [0.12, 0.555]], 0.19, 0.012, { r: 0.008, bev: 0.002 }), M.alu, CAN);
  }
  return { HDR, PRESIL, CAN };
}
