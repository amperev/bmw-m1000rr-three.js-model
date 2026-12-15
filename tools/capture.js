// Headless review captures. Serves the repo over HTTP (ES modules need it), maps the three.js CDN
// to tools/node_modules/three, renders straight from the WebGL canvas.
//   node capture.js ortho <outDir>           right/left/front/rear/top orthographic, 500 px per metre
//   node capture.js views <outDir> [names]   perspective presets (front34,side,rear34,front,top,cockpit)
//   node capture.js explode <outDir>         front34 at spread 0, 35, 65, 100 %
//   node capture.js photo <outDir>           right orthographic framed exactly like press photo P90572599
// Env: W, H (perspective size), CHROME (executable path), SETUP (JS evaluated before capture)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), THREE_DIR = path.join(__dirname, 'node_modules/three');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
const [mode = 'ortho', outDir = path.join(ROOT, 'review/current'), names] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });

// orthographic frames in world metres (bike root sits at x = -0.72): [left, right, top, bottom, camera pos, up]
const PX = 500;
const ORTHO = {
  right: { box: [-1.25, 1.25, 1.42, -0.06], pos: [0, 0.6, 6], up: [0, 1, 0] },
  left: { box: [-1.25, 1.25, 1.42, -0.06], pos: [0, 0.6, -6], up: [0, 1, 0], flip: true },
  front: { box: [-0.5, 0.5, 1.42, -0.06], pos: [6, 0.6, 0], up: [0, 1, 0] },
  rear: { box: [-0.5, 0.5, 1.42, -0.06], pos: [-6, 0.6, 0], up: [0, 1, 0] },
  top: { box: [-1.25, 1.25, 0.5, -0.5], pos: [0, 6, 0], up: [0, 0, -1], top: true }
};
const PHOTO = { box: [-1.222, 1.287, 1.470, -0.304], size: [1414, 1000] };   // P90572599 framing (see refs/MEASUREMENTS.md)

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
server.listen(0, async () => {
  const port = server.address().port, errors = [];
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  page.on('pageerror', e => { errors.push(e.message); console.log('PAGEERROR', e.message); });
  page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.log('console.error', m.text().slice(0, 300)); } });
  await page.addInitScript(() => { window.__capture = true; });
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', r => { const rel = r.request().url().split('three@0.160.0/')[1]; r.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(path.join(THREE_DIR, rel)) }); });
  await page.route('https://fonts.googleapis.com/**', r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://fonts.gstatic.com/**', r => r.abort());
  const t0 = Date.now();
  await page.goto(`http://localhost:${port}/index.html`);
  await page.waitForFunction(() => window.__bike || /could not/.test(document.getElementById('status')?.textContent || ''), null, { timeout: 240000 });
  if (!(await page.evaluate(() => !!window.__bike))) { console.log('BUILD FAILED', errors.join('\n')); await browser.close(); server.close(); process.exit(1); }
  console.log('built in', ((Date.now() - t0) / 1000).toFixed(1), 's');
  await page.evaluate(() => { const b = window.__bike; b.renderer.setAnimationLoop(null); b.controls.autoRotate = false; b.renderer.setPixelRatio(1); });
  if (process.env.SETUP) await page.evaluate(process.env.SETUP);
  const stats = await page.evaluate(() => { let tris = 0, meshes = 0; window.__bike.BIKE.traverse(o => { if (o.isMesh) { meshes++; const g = o.geometry, n = g.index ? g.index.count / 3 : g.attributes.position.count / 3; tris += n * (o.isInstancedMesh ? o.count : 1); } }); return { tris: Math.round(tris), meshes }; });
  console.log('stats', JSON.stringify(stats));
  const save = async (file, fn, arg) => { const url = await page.evaluate(fn, arg); fs.writeFileSync(path.join(outDir, file), Buffer.from(url.split(',')[1], 'base64')); console.log('wrote', file); };
  const orthoShot = (o) => {
    const b = window.__bike, T = b.THREE, [l, r, t, bt] = o.box, w = Math.round((r - l) * o.px), h = Math.round((t - bt) * o.px);
    const cam = new T.OrthographicCamera(l, r, t, bt, 0.1, 20);
    cam.up.set(...o.up); cam.position.set(...o.pos); cam.lookAt(o.top ? 0 : o.pos[0] === 0 ? 0 : 0, o.top ? 0 : o.pos[1], 0);
    if (!o.top) { cam.position.y = 0; cam.lookAt(0, 0, 0); }
    if (o.flip) { cam.left = -r; cam.right = -l; cam.updateProjectionMatrix(); }
    b.renderer.setSize(w, h, false); b.useCam(cam); b.renderer.render(b.scene, cam);
    return b.renderer.domElement.toDataURL('image/png');
  };
  if (mode === 'ortho') for (const [k, o] of Object.entries(ORTHO)) if (!names || names.split(',').includes(k)) await save(`ortho-${k}.png`, orthoShot, { ...o, px: PX });
  if (mode === 'photo' || mode === 'mask') await save(mode === 'mask' ? 'mask-right.png' : 'photo-right.png', (o) => {
    const b = window.__bike, T = b.THREE;
    if (o.mask) { b.scene.background = new T.Color('#ffffff'); b.scene.environment = null; b.scene.overrideMaterial = new T.MeshBasicMaterial({ color: 0x000000, side: T.DoubleSide }); b.scene.traverse(x => { if (x.name === 'floor' || x.name === 'blob') x.visible = false; }); }
    const cam = new T.OrthographicCamera(...o.box, 0.1, 20); cam.position.set(0, 0, 6); cam.lookAt(0, 0, 0);
    b.renderer.setSize(...o.size, false); b.useCam(cam); b.renderer.render(b.scene, cam); return b.renderer.domElement.toDataURL('image/png');
  }, { ...PHOTO, mask: mode === 'mask' });
  const W = +(process.env.W || 1280), H = +(process.env.H || 800);
  const persp = ([v, w, h]) => { const b = window.__bike; b.useCam(null); b.renderer.setSize(w, h, false); b.camera.aspect = w / h; b.camera.updateProjectionMatrix(); b.go(v, true); b.controls.update(); b.renderer.render(b.scene, b.camera); return b.renderer.domElement.toDataURL('image/png'); };
  if (mode === 'views') for (const v of (names || 'front34,side,rear34,front,top,cockpit').split(',')) await save(`view-${v}.png`, persp, [v, W, H]);
  if (mode === 'explode') for (const e of [0, 0.35, 0.65, 1]) { await page.evaluate((e) => window.__bike.setExplode(e), e); await save(`explode-${Math.round(e * 100)}.png`, persp, ['front34', W, H]); }
  fs.writeFileSync(path.join(outDir, 'capture-log.json'), JSON.stringify({ mode, stats, errors }, null, 1));
  await browser.close(); server.close();
  if (errors.length) process.exitCode = 1;
});
