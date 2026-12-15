// Viewer logic for <model-viewer>: liveries (KHR_materials_variants), the baked "Explode" animation,
// camera presets, auto-rotate and hotspots that travel with their exploded assemblies.
const mv = document.getElementById('mv');
const $ = (id) => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const statusEl = $('status');

// Same timing as the Blender bake (blender/dimensions.py) and the original three.js viewer
const STAGGER = 0.3, LIFT = 0.3, ROOT_X = -0.72, FULL = 2.6;
const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const zoomOf = (e) => 1 + 0.62 * ease(e), aimOf = (e) => 0.5 * ease(e);

// camera presets: world position and target in metres (glTF Y-up, +z = rider's right)
const VIEWS = {
  front34: [[2.6, 1.15, 2.9], [0.03, 0.55, 0]],
  side: [[0.03, 0.66, 4.8], [0.03, 0.56, 0]],
  rear34: [[-2.9, 1.3, -2.7], [0, 0.55, 0]],
  front: [[3.8, 0.85, 0.01], [0, 0.6, 0]],
  top: [[0.02, 4.9, 0.06], [0.02, 0.45, 0]],
  cockpit: [[-0.40, 1.42, 0], [0.80, 0.95, 0]]
};
let E = 0, Etarget = 0, Ecam = 0, view = 'front34', parts = {}, raf = 0;

function orbitFor(name, e) {
  const [p, t0] = VIEWS[name], t = [...t0];
  const d = p.map((v, i) => v - t[i]);
  let r = Math.hypot(...d);
  const theta = Math.atan2(d[0], d[2]), phi = Math.acos(d[1] / r);
  if (name !== 'cockpit') {
    const a = mv.clientWidth / Math.max(1, mv.clientHeight);
    r *= (a < 1.3 ? Math.min(1.9, (1.3 / a) ** 0.55) : 1) * zoomOf(e);
    t[1] += aimOf(e);
  }
  return { orbit: `${theta}rad ${phi}rad ${r}m`, target: `${t[0]}m ${t[1]}m ${t[2]}m` };
}
function go(name, instant) {
  view = name; Ecam = E;
  const o = orbitFor(name, E), yaw = mv.turntableRotation || 0;
  const set = () => { mv.cameraOrbit = o.orbit; mv.cameraTarget = o.target; if (instant || reduce) mv.jumpCameraToGoal(); };
  if (Math.abs(yaw) > 1e-4) {
    // auto-rotate spins the model (turntable), not the camera: fold that yaw into the camera so the
    // preset is reached from where the user is looking, with no jump
    const c = mv.getCameraOrbit();
    mv.resetTurntableRotation(0);
    mv.cameraOrbit = `${c.theta - yaw}rad ${c.phi}rad ${c.radius}m`; mv.jumpCameraToGoal();
    requestAnimationFrame(() => requestAnimationFrame(set));
  } else set();
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === name)));
}
// keep the current framing but zoom out / aim up as the bike comes apart
function reframe(e) {
  if (Math.abs(e - Ecam) < 1e-3) return;
  const o = mv.getCameraOrbit(), t = mv.getCameraTarget();
  if (view === 'cockpit') { Ecam = e; return; }
  const r = o.radius * zoomOf(e) / zoomOf(Ecam), y = t.y + aimOf(e) - aimOf(Ecam);
  mv.cameraOrbit = `${o.theta}rad ${o.phi}rad ${r}m`; mv.cameraTarget = `${t.x}m ${y}m ${t.z}m`;
  if (reduce) mv.jumpCameraToGoal();
  Ecam = e;
}

/* ---------- explode: scrub the baked animation ---------- */
function applyExplode() {
  if (mv.duration) mv.currentTime = E * (mv.duration - 1e-3);   // exactly duration wraps to 0 on a looping clip
  const lift = LIFT * ease(E);
  for (const h of hotspots) {
    const m = parts[h.dataset.part]; if (!m) continue;
    const t = ease(clamp(E * (1 + STAGGER) - m.delay, 0, 1));
    const a = h._anchor, o = m.origin || [0, 0, 0];
    const x = ROOT_X + o[0] + a[0] + m.offset[0] * t, y = o[1] + a[1] + m.offset[1] * t + lift, z = o[2] + a[2] + m.offset[2] * t;
    mv.updateHotspot({ name: h.slot, position: `${x}m ${y}m ${z}m` });
    h._pos = [x, y, z];
    h.classList.toggle('off', h.classList.contains('ex') && E < 0.6);
  }
  facing();
  const pct = Math.round(E * 100);
  $('spread').value = pct; $('spreadOut').textContent = pct + '%';
  const on = E > 0.5 || Etarget === 1 && E > 0;
  $('explode').setAttribute('aria-pressed', String(on)); $('explode').textContent = on ? 'Assemble' : 'Explode';
}
function tick(prev) {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame((now) => {
    const dt = Math.min(0.1, (now - prev) / 1000);
    E = Etarget > E ? Math.min(Etarget, E + dt / FULL) : Math.max(Etarget, E - dt / FULL);
    applyExplode();
    if (E !== Etarget) tick(now);
  });
}
function setExplode(target, instant) {
  Etarget = target;
  reframe(target);
  if (instant || reduce) { E = target; applyExplode(); } else tick(performance.now());
}
$('explode').addEventListener('click', () => setExplode(Etarget > 0.5 || E > 0.5 ? 0 : 1));
$('spread').addEventListener('input', (ev) => { cancelAnimationFrame(raf); E = Etarget = +ev.target.value / 100; applyExplode(); });
$('spread').addEventListener('change', () => reframe(E));

/* ---------- liveries, views, toggles ---------- */
document.querySelectorAll('[data-variant]').forEach(b => b.addEventListener('click', () => {
  mv.variantName = b.dataset.variant;
  document.querySelectorAll('[data-variant]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
}));
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => go(b.dataset.view)));
const setSpin = (on) => { mv.autoRotate = on; $('spin').setAttribute('aria-pressed', String(on)); };
$('spin').addEventListener('click', () => setSpin(!mv.autoRotate));
mv.addEventListener('pointerdown', (e) => { if (!e.target.closest('.hotspot')) setSpin(false); });
$('hot').addEventListener('click', () => {
  const on = $('hot').getAttribute('aria-pressed') !== 'true';
  $('hot').setAttribute('aria-pressed', String(on)); mv.classList.toggle('no-hot', !on);
});

/* ---------- hotspots ---------- */
const hotspots = [...mv.querySelectorAll('.hotspot')];
// show a tag only when the camera is on its side of the bike (like the three.js viewer's labels)
function facing() {
  if (!mv.loaded) return;
  const o = mv.getCameraOrbit(), t = mv.getCameraTarget(), th = o.theta - (mv.turntableRotation || 0);
  const s = Math.sin(o.phi), cam = [t.x + o.radius * s * Math.sin(th), t.y + o.radius * Math.cos(o.phi), t.z + o.radius * s * Math.cos(th)];
  const lim = E > 0.5 ? -0.15 : 0.3;
  for (const h of hotspots) {
    if (!h._pos || !h._n) continue;
    const d = cam.map((v, i) => v - h._pos[i]), l = Math.hypot(...d) || 1;
    h.classList.toggle('away', (d[0] * h._n[0] + d[1] * h._n[1] + d[2] * h._n[2]) / l < lim);
  }
  requestAnimationFrame(declutter);
}
// overlap avoidance: earlier hotspots in the markup win; a tag that collides with a shown one is hidden
function declutter() {
  // measure everything first, then change classes only where the result changed: toggling a class off and
  // on within one frame would restart the fade and keep a clashing tag visible
  const shown = [], rects = hotspots.map(h => h.getBoundingClientRect());
  hotspots.forEach((h, i) => {
    let clash = false;
    if (!h.classList.contains('away') && !h.classList.contains('off')) {
      const r = rects[i];
      clash = shown.some(q => r.left < q.right + 4 && r.right > q.left - 4 && r.top < q.bottom + 2 && r.bottom > q.top - 2);
      if (!clash) shown.push(r);
    }
    if (h.classList.contains('clash') !== clash) h.classList.toggle('clash', clash);
  });
}
mv.addEventListener('camera-change', facing);
hotspots.forEach(h => h.addEventListener('click', () => h.classList.toggle('open')));

/* ---------- load ---------- */
mv.addEventListener('progress', (e) => { statusEl.textContent = `Loading the model… ${Math.round(e.detail.totalProgress * 100)}%`; });
// opened straight from disk: browsers block the model, part data and decoder over file://, so say how to open it
const fromDisk = location.protocol === 'file:';
const diskHelp = () => {
  statusEl.textContent = 'This page was opened as a file, so the browser blocks the 3D model. In the project folder run  python3 serve.py  (Windows: py serve.py) and use the link it opens.';
  statusEl.classList.add('err');
};
if (fromDisk) diskHelp();
mv.addEventListener('error', () => {
  if (fromDisk) return diskHelp();
  statusEl.textContent = 'The 3D model could not load. Reload the page; if you serve it yourself, check that m1000rr.glb is in the same folder.';
  statusEl.classList.add('err');
});
mv.addEventListener('load', async () => {
  try { parts = await (await fetch('parts.json')).json(); } catch { parts = {}; }
  for (const h of hotspots) {
    const m = parts[h.dataset.part] || {};
    h._anchor = (h.dataset.anchor ? h.dataset.anchor.split(' ').map(Number) : m.anchor) || [0, 0, 0];
    const n = (h.dataset.anchor ? h.dataset.normal.split(' ').map(Number) : m.normal) || [0, 0, 1], nl = Math.hypot(...n);
    h._n = n.map(v => v / nl);
  }
  mv.pause(); applyExplode();
  if (reduce) setSpin(false);
  statusEl.remove();
  mv.classList.add('ready');
});
// if the viewer library never registers (blocked script, very old browser), say so instead of a blank stage
setTimeout(() => {
  if (!fromDisk && !customElements.get('model-viewer') && document.getElementById('status')) {
    statusEl.textContent = 'The 3D viewer could not start in this browser. Try an up-to-date Chrome, Edge, Firefox or Safari.';
    statusEl.classList.add('err');
  }
}, 12000);
customElements.whenDefined('model-viewer').then(() => go('front34', true));
if (reduce) setSpin(false);
// test / debug hook
window.__mv = { mv, go, setExplode, get E() { return E; } };
