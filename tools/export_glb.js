// Stage 1 of the .glb pipeline: build the traced procedural bike in headless Chromium and export it
// as a raw glTF binary that Blender then imports, cleans, animates and re-exports.
//   node tools/export_glb.js build/raw
// Writes raw.glb (BIKE hierarchy, one node per exploded part, material names = keys of M),
// parts.json (explode offset, delay, parent, label anchor/normal) and the Blackstorm livery textures.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), THREE_DIR = path.join(__dirname, 'node_modules/three');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const outDir = path.resolve(process.argv[2] || path.join(ROOT, 'build/raw'));
fs.mkdirSync(outDir, { recursive: true });

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
server.listen(0, async () => {
  const port = server.address().port, errors = [];
  const browser = await chromium.launch({ executablePath: process.env.CHROME || (require('fs').existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { window.__capture = true; });
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', r => { const rel = r.request().url().split('three@0.160.0/')[1]; r.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(path.join(THREE_DIR, rel)) }); });
  await page.route('https://fonts.googleapis.com/**', r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://fonts.gstatic.com/**', r => r.abort());
  await page.goto(`http://localhost:${port}/index.html`);
  await page.waitForFunction(() => window.__bike, null, { timeout: 240000 });
  await page.evaluate(() => { const b = window.__bike; b.renderer.setAnimationLoop(null); b.setExplode(0); b.setSteer(0); });

  // Blackstorm textures: switch livery, grab the canvases, switch back
  const tex = await page.evaluate(() => {
    const b = window.__bike, grab = () => ({ fair: b.M.paint.map.image.toDataURL('image/png'), body: b.M.body.map.image.toDataURL('image/png') });
    document.querySelector('[data-liv=black]').click(); const black = grab();
    document.querySelector('[data-liv=white]').click(); const white = grab();
    return { black, white };
  });
  for (const liv of ['white', 'black']) for (const k of ['fair', 'body']) fs.writeFileSync(path.join(outDir, `${k}_${liv}.png`), Buffer.from(tex[liv][k].split(',')[1], 'base64'));

  const res = await page.evaluate(async () => {
    const b = window.__bike, T = b.THREE;
    const { LBLDEF } = await import('./src/core.js');
    const { GLTFExporter } = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/exporters/GLTFExporter.js');
    const { mergeGeometries } = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/utils/BufferGeometryUtils.js');
    // material names = keys of M (first key wins for aliases)
    const names = new Map();
    for (const [k, m] of Object.entries(b.M)) if (!names.has(m)) names.set(m, k);
    b.BIKE.name = 'BIKE';
    // steer groups
    const steer = b.BIKE.children.find(o => o.isGroup && !o.name && o.children.length === 1 && !o.children[0].name);
    if (steer) { steer.name = 'steer'; steer.children[0].name = 'steerIn'; }
    // bake instanced meshes into plain meshes (chain links, rollers)
    const inst = []; b.BIKE.traverse(o => { if (o.isInstancedMesh) inst.push(o); });
    for (const o of inst) {
      const gs = [], m4 = new T.Matrix4();
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); const g = o.geometry.clone(); g.applyMatrix4(m4); gs.push(g); }
      const mesh = new T.Mesh(mergeGeometries(gs), o.material); mesh.position.copy(o.position); mesh.quaternion.copy(o.quaternion); mesh.scale.copy(o.scale);
      o.parent.add(mesh); o.parent.remove(o);
    }
    let tapeN = 0, unnamed = 0;
    b.BIKE.traverse(o => {
      if (!o.isMesh) return;
      const m = o.material;
      if (m.attenuationDistance === Infinity) m.attenuationDistance = 1000;   // JSON has no Infinity; Blender importer needs a number
      if (!m.name) m.name = names.get(m) || (m.polygonOffset ? `tape${tapeN++}` : `mat${unnamed++}`);
      for (const k of ['lb', 'db', 'rd']) if (m.color && m.polygonOffset && '#' + m.color.getHexString() === { lb: '#1d8ed8', db: '#262f6b', rd: '#d8232d' }[k]) m.name = `tape_${k}`;
    });
    // part metadata (extras): explode offset/delay, label
    const parts = {};
    for (const p of b.PARTS) {
      const label = LBLDEF.find(l => l[1] === p.g);
      const meta = { offset: p.off.toArray(), delay: p.d, parent: p.g.parent.name, origin: p.g.getWorldPosition(new T.Vector3()).sub(b.BIKE.position).toArray().map(v => +v.toFixed(4)) };
      if (label) Object.assign(meta, { label: label[0], anchor: label[2].toArray(), normal: label[3].toArray(), explodedOnly: label[4] });
      p.g.userData = { ...meta }; parts[p.g.name] = meta;
    }
    b.BIKE.updateMatrixWorld(true);
    const glb = await new GLTFExporter().parseAsync(b.BIKE, { binary: true, onlyVisible: true, maxTextureSize: 2048 });
    let bin = ''; const u8 = new Uint8Array(glb); for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return { glb: btoa(bin), parts, mats: [...new Set([...names.values()])] };
  });
  fs.writeFileSync(path.join(outDir, 'raw.glb'), Buffer.from(res.glb, 'base64'));
  fs.writeFileSync(path.join(outDir, 'parts.json'), JSON.stringify(res.parts, null, 1));
  console.log('raw.glb', (fs.statSync(path.join(outDir, 'raw.glb')).size / 1e6).toFixed(1), 'MB;', Object.keys(res.parts).length, 'parts; errors:', errors.length ? errors : 'none');
  await browser.close(); server.close();
  if (errors.length) process.exitCode = 1;
});
