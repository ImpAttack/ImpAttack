/* The light of the 3D camera: real shadows, glow, and the steps down for slow devices.
   Checks that shadows show on the floor, that a creature or imp you cannot see casts none, and that every step still draws without errors.
   node tests/turn-light.js   Needs CHROME_PATH */
const http = require('http'), fs = require('fs'), path = require('path'), D = require('./driver.js');
const R = path.join(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright')), TYPE = { html: 'text/html', js: 'text/javascript' };
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const s = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname); fs.readFile(path.join(R, u), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[u.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }); await new Promise(r => s.listen(0, '127.0.0.1', r));
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  await Promise.all([0, 1].map(async PH => {
    const nm = PH ? 'phone: ' : 'desktop: ', er = new Set(), p = await (await b.newContext(PH ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1200, height: 760 } })).newPage();
    p.on('pageerror', e => er.add(e.message)); p.on('console', m => { if (/error|warn/.test(m.type()) && !/404|readback|Failed to load|GPU stall/.test(m.text()) || /no 3D/.test(m.text())) er.add(m.text().slice(0, 300)); });
    await D.open(p, 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1&tp=1'); await p.waitForFunction(() => window.TP && TP.start);
    await p.evaluate(() => { TP.bio = 'd'; DSLAND = 'des'; TP.start(8, 'top'); G.evPlan = []; G.subPlan = []; const q = G.ps[0]; window.__k = setInterval(() => { q.hp = 100; q.alive = true; q.stn = 0; q.inv = 0; }, 30); }); await D.sleep(2500);
    const l = await p.evaluate(() => TP.light()); ok(nm + 'shadows are on', l.shadows, l); ok(nm + (PH ? 'no glow on a phone' : 'glow is on'), l.glow === !PH, l); ok(nm + 'your imp casts one', l.casts.length > 0, l);
    const hid = await p.evaluate(() => TP.light().casts.filter(c => { const x = Math.round(c[0]), y = Math.round(c[1]); return !(G.vis[y] && G.vis[y][x]); })); ok(nm + 'nothing hidden by the fog casts one', !hid.length, hid);
    /* a rival out of sight, then in sight */
    const far = await p.evaluate(async () => { const q = G.ps[1], n = () => TP.light().casts.some(c => Math.hypot(c[0] - q.x, c[1] - q.y) < .6), w = () => new Promise(r => setTimeout(r, 120)); paused = true; const v = G.vis, me = G.ps[0]; q.alive = true; q.inv = 0; q.ug = 0; let at = null; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (!at && G.grid[y][x] === 0 && !v[y][x]) at = [x, y]; q.x = q.px = q.rx = at[0]; q.y = q.py = q.ry = at[1]; await w(); const a = n(); let near = null; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) if (!near && G.grid[me.y + j] && G.grid[me.y + j][me.x + i] === 0 && v[me.y + j][me.x + i]) near = [me.x + i, me.y + j]; q.x = q.px = q.rx = near[0]; q.y = q.py = q.ry = near[1]; await w(); const c = n(); paused = false; return [a, c]; });
    ok(nm + 'a rival in the fog casts none, one in sight does', !far[0] && far[1], far);
    /* the picture itself: with shadows a part of it is darker, and nothing is lost to black */
    const pic = await p.evaluate(async () => { PFOLD = 1; /* the test reads the picture after every tick, so every tick must draw one */ paused = true; const cv3 = document.getElementById('tpc'), g3 = cv3.getContext('webgl'), grab = q => new Promise(r => requestAnimationFrame(() => { TP.q = q; requestAnimationFrame(() => requestAnimationFrame(() => { const a = new Uint8Array(cv3.width * cv3.height * 4); g3.readPixels(0, 0, cv3.width, cv3.height, g3.RGBA, g3.UNSIGNED_BYTE, a); let n = 0, t = 0; for (let i = 0; i < a.length; i += 4) { const l = a[i] + a[i + 1] + a[i + 2]; if (l > 60) { n++; t += l; } } r({ n, l: t / Math.max(1, n), e: g3.getError(), on: TP.light().shadows }); })); })), o = {}; for (const q of [2, 1, 0]) o[q] = await grab(q); paused = false; return o; });
    ok(nm + 'every step draws without errors', !pic[2].e && !pic[1].e && !pic[0].e, pic); ok(nm + 'shadows show, and go at the last step', pic[1].on && !pic[0].on && pic[1].l < pic[0].l * .995, pic); ok(nm + 'shade is not black', pic[1].n > pic[0].n * .9, pic); ok(nm + 'no page errors', !er.size, [...er]);
  }));
  console.log(bad ? bad + ' FAILED' : 'ALL PASS'); await b.close(); s.close(); process.exit(bad ? 1 : 0);
})();
