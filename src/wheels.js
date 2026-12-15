// Forged carbon wheels (lathed rims and tyres, extruded split spokes), 320 mm front discs with
// radial M calipers, 220 mm rear disc and caliper, rear sprocket.
import { THREE, V, TAU, D2R, lerp, add, part, mergeGeometries } from './core.js';
import { FA, RA, RF, RR, CAL_T, DISC_F, DISC_R, RIM_F, RIM_R } from './dims.js';
import { lathe, pBarrel, pRing, bar, pipe, rshape, circlePath, slab, puv, mirZ, flipW } from './geom.js';

/* ---------- profiles (r, h) for the lathe ---------- */
// tyre carcass: bead -> sidewall -> crown, h across the tyre
function tireProfile(R, sw, bw) {
  const rb = 0.2159, rc = R - sw * 0.9, Pp = [[rb - 0.003, -bw]];
  for (let i = 0; i <= 8; i++) { const t = i / 8; Pp.push([lerp(rb, rc, t), -lerp(bw, sw, Math.sin(t * Math.PI / 2)) - (i === 2 ? 0.0025 : 0)]); }
  for (let i = 1; i < 48; i++) { const f = -Math.PI / 2 + Math.PI * i / 48; Pp.push([rc + (R - rc) * Math.cos(f), sw * Math.sin(f)]); }
  for (let i = 8; i >= 0; i--) { const t = i / 8; Pp.push([lerp(rb, rc, t), lerp(bw, sw, Math.sin(t * Math.PI / 2)) + (i === 2 ? 0.0025 : 0)]); }
  Pp.push([rb - 0.003, bw], [rb - 0.003, -bw]);
  return Pp.map(([r, h]) => [r, h]);
}
// 17 in rim: flanges, bead seats, drop centre, inner barrel
function rimProfile(hw) {
  return [[0.200, -hw - 0.006], [0.2235, -hw - 0.006], [0.2248, -hw - 0.002], [0.218, -hw + 0.002], [0.2155, -hw + 0.012], [0.199, -hw + 0.026], [0.197, 0], [0.199, hw - 0.026], [0.2155, hw - 0.012], [0.218, hw - 0.002], [0.2248, hw + 0.002], [0.2235, hw + 0.006], [0.200, hw + 0.006], [0.188, hw - 0.01], [0.186, 0], [0.188, -hw + 0.01], [0.200, -hw - 0.006]];
}
// hub: bearing bosses, spoke flange, centre barrel
function hubProfile(hr, z0, z1) {
  return [[0.019, z0], [0.03, z0], [0.032, z0 + 0.004], [0.034, z0 + 0.012], [hr * 0.8, z0 + 0.02], [hr, z0 + 0.03], [hr, z1 - 0.03], [hr * 0.8, z1 - 0.02], [0.034, z1 - 0.012], [0.032, z1 - 0.004], [0.03, z1], [0.019, z1]];
}
// split 5-spoke, Y at the rim
const spokeGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(0.046, -0.019); s.quadraticCurveTo(0.095, -0.012, 0.128, -0.017); s.quadraticCurveTo(0.168, -0.034, 0.2, -0.058);
  s.lineTo(0.203, -0.03); s.quadraticCurveTo(0.17, -0.016, 0.152, 0); s.quadraticCurveTo(0.17, 0.016, 0.203, 0.03);
  s.lineTo(0.2, 0.058); s.quadraticCurveTo(0.168, 0.034, 0.128, 0.017); s.quadraticCurveTo(0.095, 0.012, 0.046, 0.019); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.006, bevelSegments: 4, curveSegments: 14 });
  g.translate(0, 0, -0.008); return g;
})();
// drilled disc on a floating carrier
function discGeo(R, rin, n) {
  const s = new THREE.Shape(); s.absarc(0, 0, R, 0, TAU, false); s.holes.push(circlePath(0, 0, rin, 72));
  const w = R - rin;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU;
    for (const [f, da] of [[0.22, 0], [0.5, 0.5], [0.78, 0.25]]) { const b = a + da * TAU / n, rr = rin + w * f; s.holes.push(circlePath(Math.cos(b) * rr, Math.sin(b) * rr, 0.0031, 8)); }
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.0055, bevelEnabled: true, bevelThickness: 0.0004, bevelSize: 0.0004, bevelSegments: 1, curveSegments: 64 }); g.translate(0, 0, -0.00275); return g;
}
function carrierGeo(R, n = 6) {
  const s = new THREE.Shape(); s.absarc(0, 0, R, 0, TAU, false); s.holes.push(circlePath(0, 0, 0.026, 24));
  for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.26; s.holes.push(circlePath(Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62, R * 0.2, 20)); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 40 }); g.translate(0, 0, -0.0025); return g;
}
export function gearGeo(n, ro, rr, holes = true) {
  const s = new THREE.Shape(), st = TAU / n;
  for (let i = 0; i < n; i++) {
    const a = i * st, q = [[rr, a], [ro, a + st * 0.28], [ro, a + st * 0.52], [rr, a + st * 0.8]];
    q.forEach(([r, t], k) => (i || k) ? s.lineTo(Math.cos(t) * r, Math.sin(t) * r) : s.moveTo(Math.cos(t) * r, Math.sin(t) * r));
  }
  s.closePath(); s.holes.push(circlePath(0, 0, holes ? 0.04 : 0.014, 24));
  if (holes && ro > 0.08) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; s.holes.push(rshape([[Math.cos(a - 0.3) * 0.055, Math.sin(a - 0.3) * 0.055], [Math.cos(a - 0.36) * 0.088, Math.sin(a - 0.36) * 0.088], [Math.cos(a + 0.36) * 0.088, Math.sin(a + 0.36) * 0.088], [Math.cos(a + 0.3) * 0.055, Math.sin(a + 0.3) * 0.055]], 0.008, new THREE.Path())); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1 }); g.translate(0, 0, -0.003); return g;
}
// geometries are built about the wheel axis = +z
const latheZ = (prof, seg) => { const g = lathe(prof, seg); g.rotateX(Math.PI / 2); return g; };

function wheel(ctx, o, parent) {
  const { M, tape } = ctx, w = new THREE.Group(); parent.add(w);
  add(latheZ(tireProfile(o.R, o.sw, o.hw + 0.004), 160), M.tire, w);
  add(puv(latheZ(rimProfile(o.hw), 160)), M.carbon, w);
  const sp = []; for (let k = 0; k < 5; k++) { const g = spokeGeo.clone(); g.rotateZ(k * TAU / 5 + 0.31); sp.push(g); }
  add(puv(mergeGeometries(sp)), M.carbon, w);
  add(latheZ(hubProfile(o.hubR, o.hub[0], o.hub[1]), 48), M.dark, w);
  add(latheZ(pBarrel(0.019, o.hub[0] - 0.03, o.hub[1] + 0.03, 0.003), 20), M.alu, w);                   // axle
  for (const z of [o.hub[0] - 0.03, o.hub[1] + 0.03]) add(latheZ(pBarrel(0.025, z - 0.006, z + 0.006, 0.002), 6), M.dark, w);   // axle nuts (hex)
  const vg = lathe(pBarrel(0.004, 0, 0.03, 0.001), 10); vg.translate(0, 0.198, 0); vg.rotateX(-0.5); vg.rotateZ(0.9); add(vg, M.alu, w);   // valve
  // M-colour rim pinstripes (decals on the rim flange)
  const segs = [[0.3, 0.62, 'rd'], [0.64, 0.82, 'db'], [0.84, 1.02, 'lb'], [2.6, 2.92, 'rd'], [2.94, 3.12, 'db'], [3.14, 3.32, 'lb'], [4.85, 5.17, 'rd'], [5.19, 5.37, 'db'], [5.39, 5.57, 'lb']];
  for (const sd of [-1, 1]) for (const [a0, a1, c] of segs) {
    const g = new THREE.RingGeometry(0.2072, 0.2128, 20, 1, a0, a1 - a0); if (sd < 0) g.rotateY(Math.PI);
    g.translate(0, 0, sd * (o.hw + 0.0064)); w.add(new THREE.Mesh(g, tape[c]));
  }
  return w;
}
// radial monobloc caliper body: two Bezier-filleted halves joined by a lathed bridge over the disc
function caliperGeo(r0, r1, a, t) {
  const pts = [], n = 10;
  for (let i = 0; i <= n; i++) { const th = -a + 2 * a * i / n; pts.push([Math.cos(th) * r1, Math.sin(th) * r1, 0]); }
  for (let i = n; i >= 0; i--) { const th = -a * 0.86 + 1.72 * a * i / n; pts.push([Math.cos(th) * r0, Math.sin(th) * r0, 0]); }
  pts[0][2] = pts[n][2] = 0.012; pts[n + 1][2] = pts[2 * n + 1][2] = 0.012;
  return new THREE.ExtrudeGeometry(rshape(pts, 0.012), { depth: t, bevelEnabled: true, bevelThickness: 0.0045, bevelSize: 0.004, bevelSegments: 3, curveSegments: 6 });
}
function bridge(ri, ro, w, a, zd) {   // lathed arc section over the disc rim
  const g = lathe([[ri, -w / 2], [ro - 0.003, -w / 2], [ro, -w / 2 + 0.004], [ro, w / 2 - 0.004], [ro - 0.003, w / 2], [ri, w / 2], [ri, -w / 2]], 24, Math.PI / 2 - a, 2 * a);
  g.rotateX(Math.PI / 2); g.translate(0, 0, zd); return g;
}

export function buildWheels(ctx, steerIn) {
  const { M } = ctx;
  /* front wheel + discs */
  const FWH = part('fwheel', [0.62, -0.02, 0], 0.1, steerIn, ['Forged carbon wheels', V(0, 0.16, 0.06), V(0, 0, 1)]);
  const w = wheel(ctx, { R: RF, sw: 0.062, hw: RIM_F, hub: [-0.065, 0.065], hubR: 0.042 }, FWH); w.position.copy(FA);
  const dG = discGeo(DISC_F, 0.112, 20), cG = carrierGeo(0.114);
  const bG = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; const g = latheZ(pRing(0.0022, 0.0058, -0.0055, 0.0055, 0.0012), 12); g.translate(Math.cos(a) * 0.113, Math.sin(a) * 0.113, 0); bG.push(g); }
  const bobbins = mergeGeometries(bG);
  for (const z of [-0.076, 0.076]) {
    const d = add(dG, M.steel, FWH); d.position.set(FA.x, FA.y, z);
    const c = add(cG, M.dark, FWH); c.position.set(FA.x, FA.y, z * 0.96);
    const b = add(bobbins, M.alu, FWH); b.position.set(FA.x, FA.y, z);
  }
  /* radial calipers */
  for (const sd of [1, -1]) {
    const G = part(sd > 0 ? 'fcalR' : 'fcalL', [0.2, 0.06, sd * 0.24], 0.05, steerIn, sd > 0 ? ['M brake calipers', V(FA.x + Math.cos(CAL_T) * 0.145, FA.y + Math.sin(CAL_T) * 0.145, 0.11), V(0, 0, 1)] : null);
    const c = new THREE.Group(); c.position.copy(FA); c.rotation.z = CAL_T; G.add(c);
    const zd = sd * 0.076, a = 0.36;
    const outer = caliperGeo(0.116, 0.178, a, 0.018); outer.translate(0, 0, 0.009); add(sd > 0 ? outer.clone().translate(0, 0, zd) : mirZ(outer).translate(0, 0, zd), M.blue, c);
    const inner = caliperGeo(0.118, 0.176, a * 0.92, 0.016); inner.translate(0, 0, -0.025); add(sd > 0 ? inner.clone().translate(0, 0, zd) : mirZ(inner).translate(0, 0, zd), M.blue, c);
    add(bridge(0.168, 0.182, 0.03, a * 0.8, zd), M.blue, c);
    // piston-bore bulges (lathe), pad pin, bleed nipple, radial mount bolts
    for (const s of [-0.45, 0.45]) { let g = latheZ(pBarrel(0.016, 0, 0.005, 0.002, 0.014), 24); if (sd < 0) { g.scale(1, 1, -1); flipW(g); } g.translate(Math.cos(s * a) * 0.143, Math.sin(s * a) * 0.143, zd + sd * 0.027); add(g, M.blue, c); }
    bar(V(0.16, -0.02, zd - 0.03), V(0.16, -0.02, zd + 0.03), 0.0022, M.steel, c, 8);
    bar(V(Math.cos(a * 0.7) * 0.176, Math.sin(a * 0.7) * 0.176, zd + sd * 0.01), V(Math.cos(a * 0.7) * 0.19, Math.sin(a * 0.7) * 0.19, zd + sd * 0.012), 0.003, M.alu, c, 8);
    for (const s of [-1, 1]) bar(V(Math.cos(s * a * 0.88) * 0.172, Math.sin(s * a * 0.88) * 0.172, zd + sd * 0.006), V(Math.cos(s * a * 0.88) * 0.21, Math.sin(s * a * 0.88) * 0.21, zd + sd * 0.006), 0.0055, M.alu, c, 6);
    pipe([[Math.cos(a * 0.5) * 0.18, Math.sin(a * 0.5) * 0.18, zd + sd * 0.012], [0.21, 0.07, zd + sd * 0.02], [0.27, 0.16, zd + sd * 0.03]], 0.0042, M.rubber, c, 24);
  }

  /* rear wheel, disc, sprocket */
  const RWH = part('rwheel', [-0.6, -0.02, 0], 0.12);
  const rw = wheel(ctx, { R: RR, sw: 0.102, hw: RIM_R, hub: [-0.12, 0.1], hubR: 0.058 }, RWH); rw.position.copy(RA);
  const d = add(discGeo(DISC_R, 0.074, 12), M.steel, RWH); d.position.set(0, RR, 0.102);
  const c = add(carrierGeo(0.076), M.dark, RWH); c.position.set(0, RR, 0.098);
  const sp = add(gearGeo(44, 0.115, 0.108), M.alu, RWH); sp.position.set(0, RR, -0.125);
  const cr = add(latheZ(pRing(0.03, 0.062, -0.126, -0.112, 0.002), 40), M.dark, RWH); cr.position.set(0, RR, 0);   // sprocket carrier
  const RCAL = part('rcal', [-0.38, -0.14, 0.2], 0.08);
  {
    const th = -78 * D2R, c = new THREE.Group(); c.position.copy(RA); c.rotation.z = th; RCAL.add(c);
    const g = caliperGeo(0.07, 0.118, 0.42, 0.014); g.translate(0, 0, 0.11); add(g, M.blue, c);
    const g2 = caliperGeo(0.072, 0.116, 0.4, 0.012); g2.translate(0, 0, 0.082); add(g2, M.blue, c);
    add(bridge(0.112, 0.124, 0.03, 0.34, 0.102), M.blue, c);
    add(slab([[0.03, -0.035], [0.11, -0.02], [0.115, 0.03], [0.04, 0.03]], 0.13, 0.008, { r: 0.01 }), M.dark, c);
    // hose from the caliper forward under the swingarm to the rear master cylinder (was routed along the floor)
    pipe([[0.035, 0.225, 0.125], [0.2, 0.285, 0.15], [0.42, 0.33, 0.16]], 0.004, M.rubber, RCAL, 24);
  }
  return { FWH, RWH };
}
