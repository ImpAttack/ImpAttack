/* Writes econ.json (item prices, caps, lair wall prices) by reading them out of the game page.
   Run:  node mkecon.js   (from this folder; needs `npm install` first). Re-run whenever prices or caps change in the game. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const root = path.resolve(process.env.GAME_DIR || path.join(__dirname, '..'));
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(d); } }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); /* wait for the game's data, not for every image and sound to load (that passed 30 s on the server and the run failed) */
  await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => typeof ITEMS !== 'undefined' && typeof capOf === 'function' && typeof LWK !== 'undefined' && typeof DISTRICTS !== 'undefined' && typeof CHAL !== 'undefined', null, { timeout: 120000 }); await p.waitForTimeout(1500);
  const econ = await p.evaluate(() => ({
    items: ITEMS.map(t => ({ k: t.k, n: t.n, c: t.c, cap: capOf(t.k), t: t.t || 'up' })),
    lw: LWK.map(w => ({ k: w.k, n: w.n, c: w.c })),
    lair: TRAPS.map(t => ({ k: t.k, n: t.n, c: t.c, kind: 'trap' })).concat(DISTRICTS.map(t => ({ k: t.k, n: t.n, c: t.c, kind: 'dist', ward: !!WK[t.k] }))),
    chal: CHAL.map(c => ({ id: c.id, n: c.n, s: c.s, g: c.g, r1: c.r1, r3: c.r3, r4: c.r4 })), chr: CHR_R, startk: STARTK, wheel: WHEEL, wsktk: WSKTK, wpool: WPOOL, wimp: WIMP.map(n => ({ n, b: CHARS.find(c => c.n == n).buff })), /* challenges, their rewards and the Fortune Wheel */
    chars: CHARS.length, colors: PAL.length, skins: LOOKS.map(s => ({ k: s.k, i: s.i, n: s.n, c: s.c })) /* cosmetics */ }));
  fs.writeFileSync(path.join(__dirname, 'econ.json'), JSON.stringify(econ, null, 1));
  console.log('econ.json:', econ.items.length, 'items,', econ.lw.length, 'lair walls');
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
