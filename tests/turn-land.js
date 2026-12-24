/* The detailed ground and walls of the 3D camera (land3d/): the caves with each of their three floors.
   Checks that the right pictures are fetched (half size on a phone), that digging a tile rebuilds the rock, that nothing fails while drawing, and that the caves still show when the pictures cannot be fetched.
   node tests/turn-land.js   Needs CHROME_PATH */
const http = require('http'), fs = require('fs'), path = require('path'), D = require('./driver.js');
const R = path.join(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright')), TYPE = { html: 'text/html', js: 'text/javascript', webp: 'image/webp' };
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const s = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname); fs.readFile(path.join(R, u), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[u.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }); await new Promise(r => s.listen(0, '127.0.0.1', r));
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  await Promise.all(['desktop', 'phone', 'no pictures'].map(async nm => {
    const PH = nm == 'phone', NO = nm == 'no pictures', er = new Set(), got = new Set(), p = await (await b.newContext(PH ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1200, height: 760 } })).newPage();
    p.on('pageerror', e => er.add(e.message)); p.on('console', m => { if (/error|warn/.test(m.type()) && !/404|readback|Failed to load|GPU stall/.test(m.text())) er.add(m.text().slice(0, 300)); }); p.on('request', q => { const m = /land3d\/(.*)$/.exec(q.url()); if (m) got.add(m[1]); }); if (NO) await p.route('**/land3d/**', r => r.abort());
    await p.addInitScript(() => localStorage.setItem('impCam3', '1')); await D.open(p, 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1&tp=1'); await p.waitForFunction(() => window.TP && TP.want); await p.evaluate(() => { window.__sf = setFloor; });
    for (const [i, fl] of ['gravel', 'slab', 'ash'].entries()) {
      await p.evaluate(i => { setFloor = () => __sf(i); TP.bio = 'c'; TP.start(8, i == 1 ? 'tp' : 'top'); const q = G.ps[0]; clearInterval(window.__k); window.__k = setInterval(() => { q.hp = 100; q.alive = true; }, 30); }, i); await D.sleep(1600); const l = await p.evaluate(() => TP.land());
      if (!NO) ok(nm + ' ' + fl + ': its pictures are in use', l[fl] && l.dirt && l.stone, l);
      const r = await p.evaluate(async () => { const g3 = document.getElementById('tpc').getContext('webgl'), w = n => new Promise(r => setTimeout(r, n)), q = G.ps[0], c0 = TP.part.length; let at = null; for (let k = 1; k < 9 && !at; k++) for (let j = -k; j <= k && !at; j++) for (let i = -k; i <= k && !at; i++) { const x = q.x + i, y = q.y + j; if (G.grid[y] && G.grid[y][x] === 2 && G.vis[y][x]) at = [x, y]; } if (at) G.grid[at[1]][at[0]] = 0; await w(60); const dug = !at || TP.part.length > c0; await w(200); const n = await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { const c = g3.canvas, a = new Uint8Array(c.width * c.height * 4); g3.readPixels(0, 0, c.width, c.height, g3.RGBA, g3.UNSIGNED_BYTE, a); let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] + a[i + 1] + a[i + 2] > 60) n++; r(n / (a.length / 4)); }))); return { dug, lit: +n.toFixed(3), e: g3.getError(), w: Object.keys(TP.warned || {}) }; });
      ok(nm + ' ' + fl + ': draws, and digging works', r.dug && r.lit > .03 && !r.e && !r.w.length, r);
    }
    if (!NO) ok(nm + ': only the right size is fetched', [...got].length == 10 && [...got].every(f => /-s\.webp$/.test(f) === PH), [...got]); ok(nm + ': no page errors', !er.size, [...er]);
  }));
  console.log(bad ? bad + ' FAILED' : 'ALL PASS'); await b.close(); s.close(); process.exit(bad ? 1 : 0);
})();
