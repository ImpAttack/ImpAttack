/* Packed drawing, part six: the look for dug tiles skips what did not change, props put together every frame are only worked out again when they move. Both must give exactly what the long way gives.
   node tests/packed-still.js   Needs CHROME_PATH and a graphics card */
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const one = async (sc, ph) => {
    const p = await (await b.newContext(ph ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 650 } })).newPage(), errs = [], N = (ph ? 'phone ' : 'desktop ') + sc; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => localStorage.setItem('ia_story', '["intro"]')); await D.open(p, 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1');
    await p.evaluate(sc => { window.save = () => { }; S.kseen = {}; for (const k in MON) S.kseen[k] = 1; const [k, l] = sc.split(':'); if (+k) startCampaign0(+k); else { if (l == 'c' || l == 'k') S.bio = l; else { S.bio = 'd'; window.DSLAND = l; } newGame(8, 1); evInit(); } document.getElementById('menu').classList.add('hide'); cv.style.display = ''; paused = false;
      window.R = { looks: 0, miss: 0, built: 0, lists: 0, wrong: 0 }; TP.vsc = (n, d) => { R.looks++; if (n) R.miss++; if (d) R.built++; }; TP.vf6 = (a, b) => { R.lists++; if (a.length !== b.byteLength) { R.wrong++; return; } const c = new Uint8Array(b); for (let i = 0; i < c.length; i++) if (a[i] !== c[i]) { R.wrong++; return; } };
      let z = 0; setInterval(() => { if (G.hold) clrHold(); G.bub = null; if (G.cp) { G.cp.q = []; G.cp.tq = []; } G.over = false; const q = G.ps[0]; q.hp = 100; if (++z % 6 == 0) { /* digs, a bomb, water that comes and goes, a tile that changes hands */ const a = Math.round(q.x + Math.cos(z) * 3), c = Math.round(q.y + Math.sin(z * 1.7) * 3); if (a > 1 && c > 1 && a < W - 2 && c < H - 2) { const g = G.grid[c][a]; if (z % 48 == 24 && G.qs) G.qs[c][a] = G.qs[c][a] ? 0 : 1; else if (z % 24 == 0) G.water[c][a] = G.water[c][a] ? 0 : 1; else if (z % 36 == 6) G.own[c][a] = G.own[c][a] === 1 ? -1 : 1; else if (g > 1 && g != 4) { if (z % 12) G.hp[c][a] -= 40; else G.grid[c][a] = 0; } else if (g === 0 && z % 30 == 18) { G.grid[c][a] = 3; G.hp[c][a] = 240; } } } }, 40); }, sc);
    await p.waitForTimeout(12000); const v = await p.evaluate(() => R);
    ok(N + ': the quick look misses no dig', v.looks > 100 && v.built > 5 && !v.miss, v); if (v.lists) ok(N + ': kept props are byte for byte the same', !v.wrong); ok(N + ': no errors', !errs.length, errs.slice(0, 2)); await p.close(); return v.lists;
  };
  const n = (await Promise.all([one('ffa:dunes'), one('ffa:c'), one('1098'), one('1043')])).concat(await Promise.all([one('ffa:jungle', 1), one('1078', 1), one('8', 1), one('920', 1)])); ok('props were looked at', n.reduce((a, b) => a + b, 0) > 500, n);
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL GOOD'); process.exit(bad ? 1 : 0);
})();
