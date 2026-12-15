// Bodywork: nose fairing, screen, M Winglets, mirrors, dash, side panels, tank cover, belly pan,
// seat, tail, number-plate hanger, hugger. Panels are Bezier-filleted outlines bent onto the
// lofted fairing surface (pskin) or superellipse lofts; the winglets are aerofoils swept along splines.
import { THREE, V, V3, D2R, TAU, lerp, clamp, sstep, add, part, BIKE } from './core.js';
import { FA, RR } from './dims.js';
import { loft, slab, skin, sweepFoil, arcShell, puv, flipW, mirZ, bar, pipe, turn, lathe, orient, pBarrel, pRing, rshape, circlePts, bandPts, subdiv, bolt, sweep, outlineShape } from './geom.js';
import { xn, toS, F, FN, XY, mirS, pskin, onF, onFN } from './surface.js';

export function buildBody(ctx) {
  const { M } = ctx;
  /* ---------- nose and upper fairing ---------- */
  const NOSE = part('nose', [0.46, 0.34, 0], 0, BIKE, ['New 2025 front fairing', V(1.52, 0.9, 0.09), V(1, 0.3, 0.3)]);
  const upperXY = [[1.445, 0.975], [1.40, 1.006], [1.34, 1.04], [1.27, 1.07], [1.20, 1.09], [1.15, 1.10, 0.012], [1.148, 1.072, 0.01],
    [1.22, 1.05], [1.30, 1.02], [1.345, 0.986], [1.366, 0.93, 0.05], [1.352, 0.872, 0.04], [1.30, 0.84], [1.20, 0.826], [1.08, 0.812], [1.0, 0.802, 0.012],
    [0.986, 0.776, 0.01], [1.06, 0.754], [1.20, 0.738], [1.33, 0.721], [1.41, 0.712], [1.47, 0.703], [1.52, 0.696], [1.556, 0.69], [xn(0.69) - 0.0005, 0.69]];
  const upHalf = XY(upperXY, 1, false);
  upHalf[0][0] = 0; upHalf[upHalf.length - 1][0] = 0; upHalf[0][2] = 0.02; upHalf[upHalf.length - 1][2] = 0.01;
  add(pskin([...upHalf, ...mirS(upHalf.slice(1, -1)).reverse()], { r: 0.012 }), M.paint, NOSE);
  {
    const spine = [[0.0, 0.692, 0.01], [0.04, 0.694], [0.062, 0.722], [0.07, 0.775], [0.068, 0.85], [0.052, 0.905], [0.034, 0.952], [0.014, 0.968, 0.006], [0, 0.97, 0.006]];
    add(pskin([...spine, ...mirS(spine.slice(1, -1)).reverse()], { off: 0.0012, depth: 0.0012, bev: 0.0016, r: 0.012 }), M.gloss, NOSE);
    const mouth = [[0, 0.726, 0.006], [0.028, 0.733], [0.042, 0.78], [0.048, 0.845], [0.03, 0.884], [0, 0.89, 0.006]];   // ~100 mm wide at the top, 60 mm at the bottom
    add(pskin([...mouth, ...mirS(mouth.slice(1, -1)).reverse()], { off: 0.003, depth: 0.001, bev: 0.0012, r: 0.01 }), M.hole, NOSE);
    const grill = [[0, 0.742], [0.022, 0.748], [0.034, 0.79], [0.038, 0.842], [0.022, 0.872], [0, 0.876]];
    add(pskin([...grill, ...mirS(grill.slice(1, -1)).reverse()], { off: 0.0032, depth: 0.0008, bev: 0.0008, r: 0.008 }), M.mesh, NOSE);
    for (const sd of [1, -1]) {
      const hl = [[0.064, 0.738, 0.006], [0.077, 0.709, 0.008], [0.158, 0.704, 0.01], [0.192, 0.736, 0.012], [0.188, 0.786, 0.012], [0.15, 0.794, 0.01], [0.08, 0.772, 0.008]];
      const grow = hl.map(([s, y]) => [s + (s - 0.13) * 0.1, y + (y - 0.75) * 0.22, 0.012]);
      const S = (pts) => sd > 0 ? pts : mirS(pts);
      add(pskin(S(grow), { off: 0.001, depth: 0.001, bev: 0.0015 }), M.gloss, NOSE);
      add(pskin(S(hl), { off: 0.0035, depth: 0.0015, bev: 0.002 }), M.lens, NOSE);
      for (const [cs, cy, cr_] of [[0.112, 0.742, 0.015], [0.155, 0.75, 0.016]]) { add(pskin(S(circlePts(cs, cy, cr_ + 0.003, 28)), { off: 0.0052, depth: 0.001, bev: 0.001, r: 0 }), M.dark, NOSE); add(pskin(S(circlePts(cs, cy, cr_, 28)), { off: 0.0068, depth: 0.001, bev: 0.0015, r: 0 }), M.proj, NOSE); }
      add(pskin(S(bandPts([[0.086, 0.775], [0.125, 0.785], [0.16, 0.789], [0.18, 0.785]], 0.0055)), { off: 0.0062, depth: 0.0008, bev: 0.0012, r: 0.002 }), M.led, NOSE);
      add(pskin(S(bandPts([[0.075, 0.733], [0.085, 0.714], [0.12, 0.711]], 0.004)), { off: 0.0062, depth: 0.0008, bev: 0.0012, r: 0.002 }), M.led, NOSE);
      bolt(NOSE, onF(1.39, 0.735, sd), onFN(1.39, 0.735, sd), 0.005);
    }
    // inner cowl, so the cockpit opening shows dark trim rather than daylight
    add(loft([[1.43, 0.75, 0.95, 0.07, 0.05, 2.6], [1.40, 0.72, 0.985, 0.15, 0.11, 3], [1.34, 0.72, 0.99, 0.16, 0.12, 3.2], [1.30, 0.75, 0.975, 0.14, 0.1, 3], [1.285, 0.78, 0.95, 0.09, 0.06, 2.6]], { seg: 24, ring: 36 }), M.satin, NOSE);
  }

  /* ---------- windscreen: bilinear-blended surface from the fairing lip to the tip ---------- */
  const SCREEN = part('screen', [0.34, 0.62, 0], 0.04);
  {
    const base = subdiv([[1.445, 0.975], [1.40, 1.006], [1.34, 1.04], [1.27, 1.07], [1.20, 1.09], [1.18, 1.094]], 0.005, false);
    const cum = [0]; for (let i = 1; i < base.length; i++) cum.push(cum[i - 1] + Math.hypot(base[i][0] - base[i - 1][0], base[i][1] - base[i - 1][1]));
    const Bq = (u) => {
      const t = Math.abs(u) * cum[cum.length - 1]; let i = 1; while (i < cum.length - 1 && cum[i] < t) i++;
      const f = (t - cum[i - 1]) / (cum[i] - cum[i - 1]), x = lerp(base[i - 1][0], base[i][0], f), y = lerp(base[i - 1][1], base[i][1], f);
      const s = Math.sign(u) * toS(x, y), q = F(s, y, new V3()); return q.addScaledVector(FN(s, y, new V3()), 0.004);
    };
    const C1 = Bq(1), TIP = V(1.252, 1.205, 0), NU = 72, NV = 30, pos = [], col = [], idx = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const u = -1 + 2 * i / NU, v = j / NV, B = Bq(u), th = u * Math.PI / 2;
      const T = V(C1.x + (TIP.x - C1.x) * Math.cos(th) ** 0.9, C1.y + (TIP.y - C1.y) * Math.cos(th) ** 0.7, C1.z * Math.sin(th));
      const q = B.clone().lerp(T, v), bul = Math.sin(Math.PI * v) * Math.sqrt(Math.max(0, 1 - u * u));
      q.x += bul * 0.02; q.y += bul * 0.012; q.z += Math.sin(Math.PI * v) * u * 0.012;
      pos.push(q.x, q.y, q.z); const c = v < 0.1 ? 0.06 : 1; col.push(c, c, c);
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = add(g, M.glass, SCREEN); m.castShadow = false;
  }

  /* ---------- M Winglets: carbon box wings, aerofoil swept along a spline ---------- */
  ctx.wingParams = ctx.wingParams || {};
  for (const sd of [1, -1]) {
    const G = part(sd > 0 ? 'wingR' : 'wingL', [0.34, 0.06, sd * 0.42], 0.02, BIKE, sd > 0 ? ['M Winglets 3.0, carbon', V(1.48, 0.6, 0.3), V(0.3, 0, 1)] : null);
    buildWinglet(ctx, G, sd);
  }

  /* ---------- mirrors ---------- */
  for (const sd of [1, -1]) {
    const G = part(sd > 0 ? 'mirR' : 'mirL', [0.22, 0.42, sd * 0.36], 0.06);
    const base = onF(1.33, 0.99, sd);
    pipe([base, V(1.29, 1.03, sd * 0.25), V(1.245, 1.06, sd * 0.31)], 0.008, M.gloss, G, 20, null, 12);
    const sh = rshape([[-0.07, -0.012], [-0.022, -0.04], [0.068, -0.024], [0.08, 0.02], [0.022, 0.043], [-0.066, 0.018]], 0.016);
    const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.008, bevelSegments: 4, curveSegments: 8 });
    hg.rotateY(Math.PI / 2); const hm = add(sd > 0 ? hg : mirZ(hg), M.shell, G); hm.position.set(1.21, 1.072, sd * 0.38); hm.rotation.z = -0.12;
    const gl = new THREE.ShapeGeometry(rshape([[-0.062, -0.01], [-0.02, -0.033], [0.06, -0.019], [0.07, 0.017], [0.02, 0.036], [-0.058, 0.015]], 0.012), 8);
    gl.rotateY(-Math.PI / 2); const gm = add(sd > 0 ? gl : mirZ(gl), M.mirror, G); gm.position.set(1.1995, 1.073, sd * 0.38); gm.rotation.z = -0.12;
  }

  /* ---------- TFT dash: lofted housing with a rounded screen ---------- */
  const DASH = part('dash', [0.1, 0.5, 0], 0.16, BIKE, ['6.5-inch TFT dash', V(1.25, 1.08, 0), V(-1, 1, 0)]);
  {
    const d = new THREE.Group(); d.position.set(1.272, 1.04, 0); d.rotation.z = -42 * D2R; DASH.add(d);
    add(loft([[0.016, -0.054, 0.054, 0.09, 0.09, 6], [0.012, -0.056, 0.056, 0.092, 0.092, 6], [-0.012, -0.056, 0.056, 0.092, 0.092, 6], [-0.016, -0.052, 0.052, 0.088, 0.088, 6]], { seg: 6, ring: 48 }), M.gloss, d);
    const sg = new THREE.ShapeGeometry(rshape([[-0.0445, -0.076], [0.0445, -0.076], [0.0445, 0.076], [-0.0445, 0.076]], 0.006), 6);
    const uv = sg.attributes.uv, p = sg.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, 1 - (p.getY(i) + 0.076) / 0.152, (p.getX(i) + 0.0445) / 0.089);
    sg.rotateY(-Math.PI / 2); const sc = add(sg, M.dash, d); sc.position.x = -0.0166;
    bar(V(1.30, 1.0, 0), V(1.30, 0.9, 0), 0.01, M.dark, DASH, 10);
  }

  /* ---------- side panels with gills ---------- */
  const sideXY = (() => {
    const pts = [[1.425, 0.701, 0.008], [1.33, 0.711], [1.20, 0.727], [1.06, 0.742], [0.975, 0.748, 0.01], [0.88, 0.714], [0.76, 0.686], [0.665, 0.664, 0.006],
      [0.69, 0.646], [0.79, 0.622], [0.862, 0.594, 0.02], [0.92, 0.52], [0.975, 0.44], [1.025, 0.376], [1.055, 0.337, 0.01], [1.10, 0.334], [1.142, 0.333, 0.006]];
    for (let i = 1; i <= 10; i++) { const t = i / 10, th = lerp(174, 112, t) * D2R, r = lerp(0.318, 0.352, t); pts.push([FA.x + r * Math.cos(th), FA.y + r * Math.sin(th), 0]); }
    pts.push([1.372, 0.655], [1.405, 0.68]);
    return pts;
  })();
  const gillXY = [0, 1, 2].map(k => {
    const a = [1.197 - 0.052 * k, 0.607 - 0.004 * k], b = [1.103 - 0.045 * k, 0.49 + 0.022 * k], w = 0.015 - 0.0015 * k;
    const nx = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nx, ny), ox = nx / l * w, oy = ny / l * w, m = [(a[0] + b[0]) / 2 + 0.012, (a[1] + b[1]) / 2 - 0.006];
    return [[a[0] + ox, a[1] + oy, 0.004], [m[0] + ox, m[1] + oy, 0], [b[0] + ox, b[1] + oy, 0.006], [b[0] - ox, b[1] - oy, 0.006], [m[0] - ox, m[1] - oy, 0], [a[0] - ox, a[1] - oy, 0.004]];
  });
  for (const sd of [1, -1]) {
    const G = part(sd > 0 ? 'sideR' : 'sideL', [0.04, -0.02, sd * 0.54], 0.08, BIKE, null);
    const S = (p) => XY(p, sd);
    add(pskin(S(sideXY), { holes: gillXY.map(S), r: 0.012, hr: 0.004 }), M.paint, G);
    add(pskin(S([[1.22, 0.62], [1.12, 0.62], [1.0, 0.52], [1.02, 0.46], [1.08, 0.47], [1.21, 0.58]]), { off: -0.018, depth: 0.002, bev: 0.002, r: 0.02 }), M.satin, G);
    for (const [x, y] of [[1.03, 0.48], [0.80, 0.63], [1.33, 0.68]]) bolt(G, onF(x, y, sd), onFN(x, y, sd), 0.006);
  }
  /* lower fairing (race-number panel): covers the front of the engine down to the belly pan.
     Bezier outline bent onto its own surface: 176 mm half-width, tucked under at the bottom,
     stepped out behind x 0.8 to clear the clutch and sprocket covers. */
  const Wlow = (x, y) => 0.176 + 0.022 * sstep(0.85, 0.75, x) - 0.032 * sstep(0.71, 0.645, x) - 0.05 * sstep(0.22, 0.12, y) - 0.02 * sstep(1.06, 1.15, x);   // rear edge curls in toward the crankcase
  const lowerXY = [[0.84, 0.585], [0.905, 0.515], [0.96, 0.44], [1.01, 0.375], [1.05, 0.33], [1.10, 0.325], [1.14, 0.322, 0.01], [1.15, 0.24], [1.125, 0.17], [1.075, 0.132, 0.02], [1.0, 0.124], [0.88, 0.12], [0.77, 0.128, 0.02], [0.705, 0.17], [0.668, 0.25], [0.65, 0.33], [0.655, 0.42, 0.02], [0.70, 0.468], [0.77, 0.52]];
  for (const sd of [1, -1]) {
    const G = part(sd > 0 ? 'lowR' : 'lowL', [0.12, -0.16, sd * 0.46], 0.06, BIKE, null);
    const g = skin(lowerXY, Wlow, { depth: 0.0025, bev: 0.003, r: 0.03, crease: 0.7 });
    add(sd > 0 ? g : mirZ(g), M.gloss, G);
    for (const [x, y] of [[0.70, 0.30], [0.99, 0.16], [0.92, 0.5]]) bolt(G, V(x, y, sd * (Wlow(x, y) + 0.001)), V(0, 0, sd), 0.006);
  }
  for (const sd of [1, -1]) {
    const G = part(sd > 0 ? 'tcovR' : 'tcovL', [-0.02, 0.18, sd * 0.38], 0.12);
    add(pskin(XY([[0.556, 0.797, 0.008], [0.585, 0.75], [0.66, 0.712], [0.78, 0.706], [0.90, 0.733], [0.986, 0.758], [1.0, 0.786, 0.01], [0.93, 0.80], [0.75, 0.80]], sd), { r: 0.012 }), M.paint, G);
  }

  /* ---------- belly pan ---------- */
  const BELLY = part('belly', [0.06, -0.3, 0], 0.1, BIKE);
  add(loft([[1.165, 0.22, 0.34, 0.07, 0.09, 2.4], [1.145, 0.15, 0.36, 0.125, 0.14, 3], [1.08, 0.13, 0.39, 0.148, 0.158, 3.4], [0.98, 0.125, 0.43, 0.152, 0.165, 3.6], [0.90, 0.135, 0.47, 0.148, 0.165, 3.4], [0.86, 0.165, 0.48, 0.13, 0.15, 2.8], [0.848, 0.2, 0.47, 0.08, 0.1, 2.2]], { seg: 40, ring: 44 }), M.plastic, BELLY);
  for (const sd of [-1, 1]) bolt(BELLY, V(1.06, 0.33, sd * 0.157), V(0, 0, sd), 0.006);

  /* ---------- fuel tank cover ---------- */
  const TANK = part('tank', [0, 0.52, 0], 0.12, BIKE, ['Tank cover', V(0.8, 1.01, 0.08), V(0, 1, 0.3)]);
  add(loft([[1.105, 0.80, 0.93, 0.16, 0.10, 2.6], [1.08, 0.78, 0.962, 0.195, 0.13, 3.2], [1.0, 0.765, 0.985, 0.205, 0.14, 3.6], [0.90, 0.755, 0.998, 0.2, 0.135, 3.6], [0.80, 0.745, 1.008, 0.185, 0.12, 3.4], [0.70, 0.745, 1.0, 0.165, 0.1, 3.2], [0.62, 0.755, 0.95, 0.14, 0.085, 3.0], [0.575, 0.77, 0.88, 0.12, 0.07, 2.6], [0.555, 0.79, 0.84, 0.09, 0.05, 2.2]], { seg: 72, ring: 64 }), M.body, TANK);
  turn(pRing(0.0, 0.036, 0.96, 0.972, 0.003), M.dark, TANK, V(0.985, 0, 0), 'y', 36);
  turn(pBarrel(0.028, 0.972, 0.976, 0.0015), M.mag, TANK, V(0.985, 0, 0), 'y', 36);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; bolt(TANK, V(0.985 + Math.cos(a) * 0.032, 0.972, Math.sin(a) * 0.032), V(0, 1, 0), 0.0035); }

  /* ---------- seat, seat-unit covers, tail ---------- */
  const SEAT = part('seat', [-0.06, 0.4, 0], 0.14);
  add(loft([[0.585, 0.79, 0.835, 0.07, 0.05, 2.4], [0.54, 0.775, 0.848, 0.10, 0.085, 3.4], [0.45, 0.77, 0.843, 0.125, 0.115, 3.6], [0.35, 0.775, 0.85, 0.135, 0.125, 3.6], [0.26, 0.79, 0.868, 0.125, 0.11, 3.2], [0.222, 0.81, 0.875, 0.09, 0.07, 2.6]], { seg: 44, ring: 44 }), M.seat, SEAT);
  for (const sd of [1, -1]) {
    const G = part(sd > 0 ? 'scovR' : 'scovL', [-0.04, 0.1, sd * 0.36], 0.16);
    // lower edge on the photo's line y = 0.875 - 0.567 x, from the tail to the frame
    add(loft([[0.64, 0.60, 0.80, 0.11, 0.12, 3], [0.52, 0.585, 0.81, 0.125, 0.13, 3.4], [0.42, 0.632, 0.822, 0.128, 0.13, 3.4], [0.32, 0.69, 0.84, 0.125, 0.128, 3.2], [0.22, 0.748, 0.862, 0.115, 0.118, 3], [0.10, 0.818, 0.9, 0.1, 0.1, 2.8], [0.0, 0.872, 0.925, 0.08, 0.08, 2.6]], { seg: 48, ring: 40, a0: sd > 0 ? -Math.PI / 2 : Math.PI / 2, a1: sd > 0 ? Math.PI / 2 : Math.PI * 1.5, caps: false }), M.plasticDS, G);
    bolt(G, V(0.48, 0.74, sd * 0.13), V(0, 0, sd));
  }
  const TAIL = part('tail', [-0.34, 0.5, 0], 0.1, BIKE, ['Tail unit', V(0.05, 1.01, 0.06), V(0, 1, 0.4)]);
  add(loft([[-0.13, 0.998, 1.012, 0.012, 0.01, 2], [-0.11, 0.975, 1.02, 0.042, 0.036, 2.6], [-0.06, 0.948, 1.024, 0.068, 0.058, 3], [0.0, 0.922, 1.022, 0.088, 0.074, 3.2], [0.08, 0.898, 1.012, 0.106, 0.088, 3.3], [0.15, 0.882, 0.994, 0.118, 0.096, 3.3], [0.20, 0.866, 0.948, 0.122, 0.1, 3.1], [0.235, 0.835, 0.89, 0.12, 0.095, 2.8], [0.255, 0.83, 0.86, 0.1, 0.08, 2.4]], { seg: 64, ring: 56 }), M.body, TAIL);

  /* ---------- number-plate hanger with indicators ---------- */
  const PLATE = part('plate', [-0.62, 0.06, 0], 0.12);
  add(slab([[-0.06, 0.955], [-0.115, 0.958], [-0.235, 0.725], [-0.245, 0.698, 0.006], [-0.222, 0.695], [-0.207, 0.73], [-0.09, 0.93]], -0.018, 0.036, { r: 0.012, bev: 0.004 }), M.satin, PLATE);
  add(slab([[-0.09, 0.952], [-0.205, 0.962], [-0.212, 0.975], [-0.10, 0.968]], -0.03, 0.06, { r: 0.006, bev: 0.002 }), M.satin, PLATE);   // light/indicator arm
  { const pb = add(loft([[0.006, -0.065, 0.065, 0.08, 0.08, 8], [-0.006, -0.065, 0.065, 0.08, 0.08, 8]], { seg: 2, ring: 40 }), M.satin, PLATE); pb.position.set(-0.2, 0.82, 0); pb.rotation.z = -0.42; }
  { const rf = add(slab([[-0.003, -0.013], [0.003, -0.013], [0.003, 0.013], [-0.003, 0.013]], -0.025, 0.05, { r: 0.002, bev: 0.001 }), M.red, PLATE); rf.position.set(-0.243, 0.712, 0); }
  for (const sd of [-1, 1]) {
    bar(V(-0.2, 0.968, sd * 0.03), V(-0.2, 0.968, sd * 0.06), 0.004, M.satin, PLATE, 8);
    const l = add(loft([[0.015, -0.006, 0.006, 0.012, 0.012, 3], [-0.015, -0.005, 0.005, 0.01, 0.01, 3]], { seg: 4, ring: 28 }), M.red, PLATE); l.position.set(-0.208, 0.968, sd * 0.07);
  }
  const HUG = part('hugger', [-0.26, 0.3, 0], 0.1);
  { const g = arcShell(0.334, 0.022, 0.1, 32 * D2R, 84 * D2R, 0.3); g.translate(0, RR, 0); add(puv(g), M.carbonDS, HUG); }
  return { NOSE, TANK, TAIL };
}

/* M Winglets 3.0: an upper blade leaving the nose below the headlight brow, an endplate that
   drops and sweeps back, and a lower blade that returns into the side panel. */
export function buildWinglet(ctx, G, sd) {
  const { M } = ctx;
  // quarter-chord line: root -> outboard -> endplate raked back ~33 deg -> lower blade back into the side panel
  const path = [[1.515, 0.702, 0.07], [1.512, 0.701, 0.16], [1.505, 0.696, 0.235], [1.495, 0.683, 0.278], [1.482, 0.655, 0.298], [1.465, 0.618, 0.302], [1.447, 0.585, 0.294], [1.43, 0.567, 0.276], [1.414, 0.566, 0.256], [1.398, 0.578, 0.236], [1.385, 0.592, 0.222]];
  const n = path.length - 1;
  const chord = (t) => { const k = t * n; return k < 3 ? 0.13 : k < 6 ? lerp(0.13, 0.095, (k - 3) / 3) : lerp(0.095, 0.07, sstep(6, 9, k)); };
  const cdir = (t, out) => {
    const k = t * n, pa = k < 3 ? 0.3 : lerp(0.3, 0.1, clamp((k - 3) / 3, 0, 1)), f = sstep(6.5, 9, k);
    return out.set(lerp(-Math.cos(pa), -0.6, f), lerp(Math.sin(pa), 0.25, f), lerp(0, sd * 0.75, f));
  };
  const g = sweepFoil(path.map(([x, y, z]) => [x, y, sd * z]), chord, cdir, (t) => 0.012 + 0.005 * Math.sin(Math.PI * t));
  add(sd > 0 ? g : flipW(g), M.carbon, G);
  // root fillet where the upper blade meets the nose
  add(loft([[1.58, 0.692, 0.698, 0.004, 0.004, 2, sd * 0.07], [1.54, 0.684, 0.706, 0.022, 0.022, 2.2, sd * 0.07], [1.48, 0.686, 0.704, 0.026, 0.026, 2.2, sd * 0.07], [1.45, 0.692, 0.698, 0.006, 0.006, 2, sd * 0.07]], { seg: 16, ring: 24 }), M.carbon, G);
}
