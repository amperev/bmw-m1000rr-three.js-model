// Entry point: renderer, RoomEnvironment reflections, the assemblies, presentation, exploded view, UI.
import { THREE, V, V3, D2R, clamp, ease, BIKE, PARTS, LBLDEF } from './core.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DIR, S0 } from './dims.js';
import { flushBolts } from './geom.js';
import { buildMaterials } from './materials.js';
import { buildWheels } from './wheels.js';
import { buildFront } from './frontend.js';
import { buildBody } from './bodywork.js';
import { buildChassis } from './chassis.js';
import { buildEngine } from './engine.js';
import { buildExhaust } from './exhaust.js';

export function start({ stage, canvas, tagsEl, statusEl }) {
  /* ---------- renderer, scene, camera ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!window.__capture });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#272a31'); gr.addColorStop(0.55, '#17191d'); gr.addColorStop(1, '#0b0c0e');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
  }
  // image-based lighting: three.js RoomEnvironment, prefiltered by PMREMGenerator
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.environment = envTex;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 0.8; controls.maxDistance = 12;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.autoRotateSpeed = 0.55;
  controls.target.set(0, 0.55, 0);

  const key = new THREE.DirectionalLight('#ffffff', 1.6);
  key.position.set(1.4, 6, 2.6); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -2.3, right: 2.3, top: 2.3, bottom: -2.3, near: 1, far: 13 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  const rimL = new THREE.DirectionalLight('#d6e4ff', 1.1); rimL.position.set(-4, 2.5, -3.5); scene.add(rimL);
  const rimR = new THREE.DirectionalLight('#fff4e8', 0.6); rimR.position.set(-3, 2, 4); scene.add(rimR);

  /* floor with a soft pool of light, plus a contact shadow */
  let blob;
  {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    const gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, '#b0b0b0'); gr.addColorStop(0.75, '#303030'); gr.addColorStop(1, '#000');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    const t = new THREE.CanvasTexture(c);
    const f = new THREE.Mesh(new THREE.CircleGeometry(8, 96), new THREE.MeshStandardMaterial({ color: '#2b2e34', alphaMap: t, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0, envMapIntensity: 0.3 }));
    f.rotation.x = -Math.PI / 2; f.receiveShadow = true; f.name = 'floor'; scene.add(f);
    const b = document.createElement('canvas'); b.width = 256; b.height = 128; const h = b.getContext('2d');
    const br = h.createRadialGradient(128, 64, 0, 128, 64, 128);
    br.addColorStop(0, 'rgba(0,0,0,.75)'); br.addColorStop(1, 'rgba(0,0,0,0)');
    h.setTransform(1, 0, 0, 0.5, 0, 32); h.fillStyle = br; h.fillRect(0, 0, 256, 256);
    blob = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.75), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(b), transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.set(0.02, 0.002, 0); blob.name = 'blob'; scene.add(blob);
  }

  /* ---------- build the bike ---------- */
  const { M, LIV, tape } = buildMaterials(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const ctx = { M, LIV, tape };
  scene.add(BIKE);
  const steer = new THREE.Group(), steerIn = new THREE.Group(); steer.add(steerIn); BIKE.add(steer);
  steer.position.copy(S0); steerIn.position.copy(S0).negate();
  buildWheels(ctx, steerIn);
  buildFront(ctx, steerIn);
  buildBody(ctx);
  buildChassis(ctx);
  buildEngine(ctx);
  buildExhaust(ctx);
  flushBolts(M.alu);
  BIKE.traverse(o => { if (o.isMesh && (o.material === M.glass || o.material.polygonOffset)) o.castShadow = false; });

  /* ---------- presentation ---------- */
  const LBL = LBLDEF.map(([t, g, p, n, exOnly]) => {
    const e = document.createElement('div'); e.className = 'tag'; const i = document.createElement('i'); const s = document.createElement('span'); s.textContent = t; e.append(i, s);
    tagsEl.append(e); return { e, g, p, n: n.clone().normalize(), exOnly };
  });
  const VIEWS = {
    front34: [V(2.6, 1.15, 2.9), V(0.03, 0.55, 0)],
    side: [V(0.03, 0.66, 4.8), V(0.03, 0.56, 0)],
    rear34: [V(-2.9, 1.3, -2.7), V(0, 0.55, 0)],
    front: [V(3.8, 0.85, 0.01), V(0, 0.6, 0)],
    top: [V(0.02, 4.9, 0.06), V(0.02, 0.45, 0)],
    cockpit: [V(-0.40, 1.42, 0), V(0.80, 0.95, 0)]
  };
  let E = 0, Etarget = 0, Elast = 0, tween = null, view = 'front34';
  const LIFT = 0.3, zoomOf = (e) => 1 + 0.62 * ease(e), liftOf = (e) => LIFT * ease(e), aimOf = (e) => 0.5 * ease(e);
  function fit(pos, tgt) { const a = camera.aspect, k = a < 1.3 ? Math.min(1.9, Math.pow(1.3 / a, 0.55)) : 1; return tgt.clone().add(pos.clone().sub(tgt).multiplyScalar(k)); }
  function go(name, instant) {
    view = name;
    const [p, t0] = VIEWS[name], t = t0.clone(), to = name === 'cockpit' ? p.clone() : fit(p, t);
    if (name !== 'cockpit') { to.sub(t).multiplyScalar(zoomOf(E)).add(t); to.y += aimOf(E); t.y += aimOf(E); }
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === name));
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (instant || reduce) { camera.position.copy(to); controls.target.copy(t); tween = null; return; }
    tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: to, t1: t, s: performance.now(), d: 1100 };
  }
  function resize() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(stage); resize();
  go('front34', true);

  let showLabels = false;
  const tmp = new V3(), camLocal = new V3(), lp = new V3();
  function labels() {
    const w = stage.clientWidth, h = stage.clientHeight, ex = E > 0.6, placed = [];
    camLocal.copy(camera.position); BIKE.worldToLocal(camLocal);
    for (const L of LBL) {
      lp.copy(L.p).add(L.g.position);
      let vis = showLabels && (!L.exOnly || ex) && tmp.copy(camLocal).sub(lp).normalize().dot(L.n) > (ex ? -0.15 : 0.3);
      if (vis) {
        tmp.copy(L.p); L.g.localToWorld(tmp); tmp.project(camera);
        vis = tmp.z < 1 && Math.abs(tmp.x) < 0.95 && Math.abs(tmp.y) < 0.95;
        if (vis) {
          if (!L.w) L.w = L.e.offsetWidth || 150;
          const x = (tmp.x + 1) / 2 * w - 5, y0 = (1 - tmp.y) / 2 * h - 11;
          let y = y0, ok = false;
          for (const dy of [0, 26, -26, 52, -52]) {
            y = y0 + dy;
            if (!placed.some(r => x < r.x + r.w + 6 && r.x < x + L.w + 6 && Math.abs(r.y - y) < 25)) { ok = true; break; }
          }
          vis = ok;
          if (ok) { placed.push({ x, y, w: L.w }); L.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
        }
      }
      L.e.style.opacity = vis ? 1 : 0;
    }
  }
  const beam = new THREE.SpotLight('#f4f7ff', 0, 9, 0.42, 0.7, 1.2); beam.position.set(1.5 - 0.72, 0.76, 0); beam.target.position.set(4.5 - 0.72, 0, 0); scene.add(beam, beam.target);

  /* ---------- exploded view ---------- */
  const DMAX = 0.3;
  function applyExplode() {
    for (const p of PARTS) { const t = ease(clamp(E * (1 + DMAX) - p.d, 0, 1)); p.g.position.copy(p.off).multiplyScalar(t); }
    BIKE.position.y = liftOf(E); beam.position.y = 0.76 + liftOf(E);
    blob.material.opacity = 1 - 0.75 * ease(E);
    const k = zoomOf(E) / zoomOf(Elast), dl = aimOf(E) - aimOf(Elast);
    if (k !== 1 || dl) {
      const adj = (p, t) => { p.sub(t).multiplyScalar(k).add(t); p.y += dl; t.y += dl; };
      if (view !== 'cockpit') adj(camera.position, controls.target); else { camera.position.y += dl; controls.target.y += dl; }
      if (tween) { tween.p1.sub(tween.t1).multiplyScalar(k).add(tween.t1); tween.p1.y += dl; tween.t1.y += dl; }
    }
    Elast = E;
  }

  /* ---------- UI ---------- */
  const $ = (id) => document.getElementById(id);
  const spinBtn = $('spin'), lblBtn = $('lbl'), litBtn = $('lights'), steerEl = $('steer'), exBtn = $('explode'), spreadEl = $('spread');
  const AX = DIR.clone().normalize();
  const setSteer = (d) => steer.quaternion.setFromAxisAngle(AX, d * D2R);
  const setSpin = (on) => { controls.autoRotate = on; spinBtn.setAttribute('aria-pressed', on); };
  const setLabels = (on) => { showLabels = on; lblBtn.setAttribute('aria-pressed', on); };
  setSpin(!matchMedia('(prefers-reduced-motion: reduce)').matches && !window.__capture);
  spinBtn.addEventListener('click', () => setSpin(!controls.autoRotate));
  lblBtn.addEventListener('click', () => setLabels(!showLabels));
  litBtn.addEventListener('click', () => {
    const on = litBtn.getAttribute('aria-pressed') !== 'true'; litBtn.setAttribute('aria-pressed', on);
    M.led.color.setRGB(...(on ? [7, 7.4, 8] : [0.35, 0.37, 0.4])); M.red.color.setRGB(...(on ? [6, 0.25, 0.2] : [0.3, 0.02, 0.02])); M.amber.color.setRGB(...(on ? [0.6, 0.28, 0.04] : [0.35, 0.16, 0.02]));
    beam.intensity = on ? 30 : 0; M.proj.emissive.setRGB(...(on ? [3, 3.1, 3.3] : [0, 0, 0]));
  });
  steerEl.addEventListener('input', () => setSteer(+steerEl.value));
  let labelsAuto = false;
  function setExplodeTarget(on) {
    Etarget = on ? 1 : 0; exBtn.setAttribute('aria-pressed', on); exBtn.textContent = on ? 'Assemble' : 'Explode';
    if (on && !showLabels) { setLabels(true); labelsAuto = true; }
    if (!on && labelsAuto) { setLabels(false); labelsAuto = false; }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { E = Etarget; applyExplode(); spreadEl.value = Math.round(E * 100); }
  }
  exBtn.addEventListener('click', () => setExplodeTarget(Etarget < 0.5));
  spreadEl.addEventListener('input', () => {
    E = Etarget = +spreadEl.value / 100; applyExplode();
    exBtn.setAttribute('aria-pressed', E > 0.5); exBtn.textContent = E > 0.5 ? 'Assemble' : 'Explode';
  });
  document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => go(b.dataset.view)));
  document.querySelectorAll('[data-liv]').forEach(b => b.addEventListener('click', () => {
    const L = LIV[b.dataset.liv];
    for (const m of [M.paint, M.body]) { m.metalness = L.metalness; m.roughness = L.roughness; }
    M.paint.map = L.fair; M.body.map = L.body; M.paint.needsUpdate = M.body.needsUpdate = true;
    M.shell.color.set(b.dataset.liv === 'white' ? '#eceef0' : '#1b1d22'); M.shell.metalness = L.metalness;
    document.querySelectorAll('[data-liv]').forEach(x => x.setAttribute('aria-pressed', x === b));
  }));
  controls.addEventListener('start', () => { tween = null; });
  canvas.addEventListener('pointerdown', () => setSpin(false));

  let renderCam = camera, lastT = performance.now();
  renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    if (E !== Etarget) {
      E = Etarget > E ? Math.min(Etarget, E + dt / 2.6) : Math.max(Etarget, E - dt / 2.6);
      applyExplode(); spreadEl.value = Math.round(E * 100);
    }
    if (tween) {
      const k = Math.min(1, (now - tween.s) / tween.d), e = ease(k);
      camera.position.lerpVectors(tween.p0, tween.p1, e); controls.target.lerpVectors(tween.t0, tween.t1, e);
      if (k === 1) tween = null;
    }
    controls.update(); renderer.render(scene, renderCam); labels();
  });
  statusEl.remove();
  // debug / capture hook used by tools/
  window.__bike = { go, setSteer, camera, controls, scene, renderer, THREE, BIKE, PARTS, M,
    setExplode(e) { E = Etarget = e; applyExplode(); }, useCam(c) { renderCam = c || camera; },
    frame() { controls.update(); renderer.render(scene, renderCam); labels(); } };
}
