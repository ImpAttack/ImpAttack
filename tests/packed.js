/* Packed drawing: the scenery sheet looks like the live drawings and keeps the number of draw calls down, props under solid fog are skipped, and gold tiles show gold on their wall face.
   node tests/packed.js   Needs CHROME_PATH */
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, JSON.stringify(v)); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] });
  try {
    for (const [nm, o] of [['desktop', { viewport: { width: 1366, height: 768 } }], ['phone', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
      const p = await (await b.newContext(o)).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await D.open(p, 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1');
      await D.startLevel(p, 66); await p.waitForTimeout(1500);
      const v = await p.evaluate(() => {
        paused = true; window.requestAnimationFrame = () => 0; draw(); const out = {};
        /* each prop: stamped against live, on the real canvas at the real zoom */
        const shot = (on, fn) => { PSH_ON = on; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#888'; g.fillRect(0, 0, 400, 400); g.setTransform(KS * Z, 0, 0, KS * Z * TYS, 0, 0); fn(); g.setTransform(1, 0, 0, 1, 0, 0); PSH_ON = true; return g.getImageData(0, 0, 200, 200).data; };
        const F = { cactus: () => kProp('des', 60, 60, .9, 1), boulder: () => kProp('des', 60, 60, .9, 2), pine: () => kProp('mtn', 60, 60, .9, 1), rock: () => kProp('mtn', 60, 60, .9, 2), palm: () => kProp('oas', 60, 60, .9, 5), jungle: () => kProp('jun', 60, 60, .9, 3), tree: () => kTree(60, 60, .9, 1), berries: () => kTree(60, 60, .9, 4), plate: () => kSpikePlate({ x: 1, y: 1 }) };
        /* compared with the drawn pictures (what a page without land2d/props.webp shows); the new pictures have tests/lands-art.js */
        const pic = L2D.pr; L2D.pr = null; PSH = null;
        for (const k in F) { const a = shot(false, F[k]), c = shot(true, F[k]); let s = 0, n = 0; for (let i = 0; i < a.length; i += 4) { if (Math.abs(a[i] - 136) + Math.abs(a[i + 1] - 136) + Math.abs(a[i + 2] - 136) < 6) continue; n++; s += (Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2])) / 3; } out[k] = +(s / n).toFixed(1); if (n < 100) out[k] = 999; }
        L2D.pr = pic; PSH = null; draw();
        let n = 0; const pr = CanvasRenderingContext2D.prototype, sv = {}; for (const k of ['drawImage', 'fill', 'stroke', 'fillRect', 'strokeRect']) { sv[k] = pr[k]; pr[k] = function () { n++; return sv[k].apply(this, arguments); }; } draw(); const calls = n; n = 0; PSH_ON = false; draw(); const live = n; PSH_ON = true; for (const k in sv) pr[k] = sv[k];
        /* solid fog hides props; one seen tile next to them shows them */
        const V = G.vis, fo = G.fogOn; G.fogOn = 1; G.vis = V.map(r => r.map(() => 0)); const h0 = propHid(10, 10); G.vis[11][11] = 1; const h1 = propHid(10, 10); G.vis = V; G.fogOn = fo;
        /* gold on the wall face: yellow pixels, for every variant; none on plain stone */
        const yel = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, FACEH).data; let q = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 120 && d[i] - d[i + 2] > 70) q++; return q; };
        return { out, calls, live, h0, h1, gold: [0, 1, 2, 3].map(q => yel(faceSprite('s', 0, 0, q, 'gold'))), stone: yel(faceSprite('s', 0, 0, 1, '')) };
      });
      ok(nm + ': stamped props look like the live ones', Object.values(v.out).every(x => x < 14), v.out); ok(nm + ': fewer draw calls', v.calls < 450 && v.calls < v.live, [v.live, v.calls]);
      ok(nm + ': props under solid fog are skipped', v.h0 && !v.h1, [v.h0, v.h1]); ok(nm + ': gold on the wall face', v.gold.every(x => x > 40) && v.stone < 5, [v.gold, v.stone]); ok(nm + ': no page errors', !errs.length, errs.slice(0, 2));
    }
  } catch (e) { bad++; console.log('FAIL', String(e.message).slice(0, 400)); }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
