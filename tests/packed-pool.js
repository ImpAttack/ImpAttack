/* Packed drawing, part three: outlined text and the interface's frames are stamped from small pictures, the pieces of the map share a few buffers in the 3D camera.
   Each looks as it did when drawn live, and the shared buffers stay in order through a lot of digging and several levels.
   node tests/packed-pool.js   Needs CHROME_PATH and a graphics card */
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
/* every range in use lies in its buffer, none overlaps another or a free one, and together with the free ones they fill it */
const pagesOk = () => { const q = TP.pages(), out = []; q.pages.forEach(([st, c, f], i) => { const r = f.map(v => [v[0], v[1], 0]).concat(q.used.filter(u => u[0] === i).map(u => [u[1], u[2], 1])).sort((a, b) => a[0] - b[0]); let e = 0; for (const [o, n] of r) { if (o !== e) out.push([i, e, o]); e = o + n; } if (e !== c) out.push([i, e, c, 'end']); }); return { multi: q.multi, n: q.pages.length, used: q.used.length, out: out.slice(0, 4) }; };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const one = async (nm, o, d3) => {
    const p = await (await b.newContext(o)).newPage(), errs = [], N = nm + (d3 ? ' 3D' : ' normal'); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/warn|error/.test(m.type()) && /GL|tp ground/i.test(m.text())) errs.push(m.text().slice(0, 160)); });
    await p.addInitScript(v => { 0; localStorage.setItem('ia_story', '["intro"]'); }, d3 ? '1' : '0'); await D.open(p, 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1');
    const go = async lv => { await p.evaluate(lv => { window.save = () => { }; for (const k in MON) (S.kseen = S.kseen || {})[k] = 1; startCampaign0(lv); if (G.hold) clrHold(); G.bub = null; }, lv); await p.waitForTimeout(1800); };
    await go(66);
    const v = await p.evaluate(() => {
      const w = 220, h = 40, one = on => { TXC_ON = on; const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g0 = g; g = c.getContext('2d', { willReadFrequently: true }); let d; try { for (let i = 0; i < (on ? 3 : 1); i++) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#557'; g.fillRect(0, 0, w * 2, h * 2); g.setTransform(1.5, 0, 0, 1.5, 0, 0); hudTx('PURSE $125', 4, 14, 'bold 12px "Trebuchet MS",sans-serif', '#ffe08a'); hudTx('60:00', 110, 14, 'bold 12px "Trebuchet MS",sans-serif', '#fff', 'center'); hudTx('SPD 100%', 216 / 1.5 * 2 - 8, 14, 'bold 12px "Trebuchet MS",sans-serif', '#7df9a0', 'right'); } d = g.getImageData(0, 0, w * 2, h * 2).data; } finally { g = g0; TXC_ON = true; } return d; };
      const a = one(false), e = one(true); let s = 0, ink = 0; for (let i = 0; i < a.length; i += 4) { const k = Math.abs(a[i] - 85) + Math.abs(a[i + 1] - 85) + Math.abs(a[i + 2] - 119); if (k > 30) ink++; s += Math.abs(a[i] - e[i]) + Math.abs(a[i + 1] - e[i + 1]) + Math.abs(a[i + 2] - e[i + 2]); }
      /* a label whose colour changes every frame is not kept */ const n0 = TXC.size; for (let i = 0; i < 1500; i++) hudTx('0:0' + i, 0, 0, 'bold 12px sans-serif', '#fff'); const big = [...TXC.values()].filter(q => q !== 1).length; return { diff: +(s / ink / 3).toFixed(1), ink, size: TXC.size, kept: big };
    }); ok(N + ': stamped text looks like live text, in the same place', v.ink > 800 && v.diff < 22, v); ok(N + ': the store of labels stays small', v.size <= 401 && v.kept < 120);
    if (d3) {
      const pic = await p.evaluate(async () => { const gl = document.getElementById('tpc'), c = document.createElement('canvas'); c.width = 320; c.height = 180; const x = c.getContext('2d', { willReadFrequently: true }); paused = true; const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; const P = performance.now.bind(performance), t = P(); performance.now = () => t; const shot = on => { TP.pool = on; for (let i = 0; i < 4; i++) draw(); x.drawImage(gl, 0, 0, 320, 180); return x.getImageData(0, 0, 320, 180).data; }; const a = shot(false), b = shot(true); let s = 0, lit = 0; for (let i = 0; i < a.length; i += 4) { s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); lit += a[i] + a[i + 1] + a[i + 2]; } performance.now = P; window.requestAnimationFrame = raf; paused = false; TP.pool = true; raf(loop); return { diff: +(s / 172800).toFixed(2), lit: Math.round(lit / 172800) }; });
      ok(N + ': many pieces in one call give the same picture as one at a time', pic.diff < 1.5 && pic.lit > 12, pic);
      let q = await p.evaluate(pagesOk); ok(N + ': the shared buffers are in order', q.used > 4 && !q.out.length, q);
      /* dig a lot, light and unlight tiles */ await p.evaluate(async () => { for (let i = 0; i < 40; i++) { for (let k = 0; k < 6; k++) { const x = 1 + (i * 7 + k * 11) % (W - 2), y = 1 + (i * 5 + k * 3) % (H - 2); if (G.grid[y][x] == 2) G.grid[y][x] = 0; G.vis[y][x] = 1; } G.fogOn = i % 8 > 2; await new Promise(r => setTimeout(r, 40)); } }); q = await p.evaluate(pagesOk); ok(N + ': also after a lot of digging', !q.out.length, q);
      for (const lv of [95, 7]) { await go(lv); q = await p.evaluate(pagesOk); ok(N + ': and in level ' + lv, q.used > 2 && !q.out.length, q); }
    }
    ok(N + ': no errors', !errs.length, errs.slice(0, 3)); await p.close();
  };
  try { const ds = { viewport: { width: 1366, height: 768 } }, ph = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }; await Promise.all([one('desktop', ds, 1), one('phone', ph, 1)]); } catch (e) { bad++; console.log('FAIL', String(e.stack || e).slice(0, 500)); }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
