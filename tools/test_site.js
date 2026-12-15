// Playwright check of the static site in public/: desktop + mobile, zero console/page errors.
//   node tools/test_site.js review/site
// Serves public/ as a static root, exactly what Vercel serves (vercel.json outputDirectory).
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const PUB = path.resolve(__dirname, '../public'), out = path.resolve(process.argv[2] || path.join(__dirname, '../review/site'));
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.json': 'application/json', '.wasm': 'application/wasm' };
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]), f = path.join(PUB, u === '/' ? 'index.html' : u);
  if (!f.startsWith(PUB) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
server.listen(0, async () => {
  const port = server.address().port, url = `http://localhost:${port}/`;
  const browser = await chromium.launch({ executablePath: fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let fail = 0;
  for (const [name, opts] of [['desktop', { viewport: { width: 1440, height: 900 } }], ['mobile', { ...devices['iPhone 13'] }]]) {
    const ctx = await browser.newContext(opts), page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    // everything but the web font must come from the deploy itself (as on Vercel)
    page.on('request', r => { const u = new URL(r.url()); if (u.hostname !== 'localhost' && !/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname) && !u.protocol.startsWith('data') && !u.protocol.startsWith('blob')) errors.push('external request: ' + r.url()); });
    page.on('requestfailed', r => { if (new URL(r.url()).hostname === 'localhost') errors.push('failed: ' + r.url()); });
    page.on('response', r => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
    await page.route('https://fonts.googleapis.com/**', r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    await page.route('https://fonts.gstatic.com/**', r => r.abort());
    const t0 = Date.now();
    await page.goto(url);
    await page.waitForFunction(() => document.querySelector('#mv')?.loaded && !document.getElementById('status'), null, { timeout: 180000 });
    const info = await page.evaluate(() => { const mv = document.querySelector('#mv'); return { variants: mv.availableVariants, anims: mv.availableAnimations, duration: mv.duration }; });
    console.log(name, 'loaded in', ((Date.now() - t0) / 1000).toFixed(1), 's', JSON.stringify(info));
    await page.click('#spin');                                  // stop auto-rotate for stable shots
    const shot = async (f) => { await page.waitForTimeout(1500); await page.screenshot({ path: path.join(out, `${name}-${f}.png`) }); };
    await page.click('[data-view=front34]'); await page.waitForTimeout(1200); await shot('front34');   // re-frame: the turntable stops wherever it was
    await page.click('[data-variant=Blackstorm]'); await shot('blackstorm');
    await page.click('[data-variant="Light white"]');
    await page.click('[data-view=side]'); await shot('side');
    await page.click('[data-view=front34]');
    await page.click('#explode'); await page.waitForTimeout(3200); await shot('exploded');
    const st = await page.evaluate(() => ({ E: window.__mv.E, t: document.querySelector('#mv').currentTime, txt: document.querySelector('#explode').textContent, pressed: document.querySelector('#explode').getAttribute('aria-pressed') }));
    console.log(name, 'explode state', JSON.stringify(st));
    await page.fill('#spread', '35'); await page.dispatchEvent('#spread', 'input'); await shot('spread35');
    await page.fill('#spread', '0'); await page.dispatchEvent('#spread', 'input'); await page.dispatchEvent('#spread', 'change');
    for (const v of ['rear34', 'front', 'top', 'cockpit']) { await page.click(`[data-view=${v}]`); await shot(v); }
    await page.click('#hot');
    console.log(name, errors.length ? 'ERRORS:\n' + errors.join('\n') : 'zero console/page errors');
    if (errors.length) fail = 1;
    await ctx.close();
  }
  await browser.close(); server.close(); process.exitCode = fail;
});
