/* Packed drawing, part two: the 3D camera's sprite sheet, map buffers and shadows. The picture must stay the same and the number of draw calls low.   node tests/packed-ground.js   Needs CHROME_PATH */
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, JSON.stringify(v)); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const U = 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1', b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--ignore-gpu-blocklist'] });
  try {
    for (const [nm, o] of [['desktop', { viewport: { width: 1366, height: 768 } }], ['phone', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
      {
        const p = await (await b.newContext(o)).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await D.open(p, U + '&tp=1'); await p.waitForFunction(() => window.TP && TP.start);
        const v = await p.evaluate(async () => {
          const w = ms => new Promise(r => setTimeout(r, ms)), P = WebGLRenderingContext.prototype, N = { d: 0, f: 0 }, da = P.drawArrays; TP.bio = 'c'; TP.start(8, 'top'); await w(4500); const q = G.ps[0]; q.hp = 100;
          P.drawArrays = function () { N.d++; return da.apply(this, arguments); }; const go = async ms => { N.d = 0; let f = 0, on = 1; const t = () => { f++; if (on) requestAnimationFrame(t); }; requestAnimationFrame(t); await w(ms); on = 0; return +(N.d / f).toFixed(1); };
          const quiet = await go(900); for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) if (G.grid[q.y + j] && G.grid[q.y + j][q.x + i] === 0) G.fl.push({ x: q.x + i, y: q.y + j, t: .5, o: q, d: 0 }); const loud = await go(500); P.drawArrays = da;
          return { quiet, loud, sheet: TP.packed(), err: document.getElementById('tpc').getContext('webgl').getError(), solid: TP.solid().list.length };
        });
        ok(nm + ' 3D: the small pictures are on one sheet', v.sheet.sheet >= 5 && v.sheet.full < .9, v.sheet); ok(nm + ' 3D: few draw calls, in a blast too', v.quiet > 3 && v.quiet < 45 && v.loud < 60, [v.quiet, v.loud]); ok(nm + ' 3D: no errors', !errs.length && !v.err, [errs.slice(0, 2), v.err]); await p.close();
      }
    }
  } catch (e) { bad++; console.log('FAIL', String(e.message).slice(0, 400)); }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
