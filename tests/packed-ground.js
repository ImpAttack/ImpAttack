/* Packed drawing, part two: the ground as one picture per layer, treasure, districts, bomb areas and chasms drawn together, nothing drawn off the screen, and the turning camera's
   sprite sheet, map buffers and shadows. The picture must stay the same and the number of draw calls low.   node tests/packed-ground.js [2d|3d]   Needs CHROME_PATH */
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..'), only = process.argv[2];
const pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, JSON.stringify(v)); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const U = 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1', b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--ignore-gpu-blocklist'] });
  try {
    for (const [nm, o] of [['desktop', { viewport: { width: 1366, height: 768 } }], ['phone', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
      if (only != '3d') for (const land of ['c', 'jun']) {
        const p = await (await b.newContext(o)).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await D.open(p, U);
        const v = await p.evaluate(async land => {
          const w = ms => new Promise(r => setTimeout(r, ms)); S.fog = 1; if (land == 'c') S.bio = 'c'; else { S.bio = 'd'; window.DSLAND = land; } newGame(8, 1); evInit(); document.getElementById('menu').classList.add('hide'); cv.style.display = ''; resizeView(); follow(true); await w(3000);
          paused = true; const T0 = performance.now(); performance.now = () => T0; window.requestAnimationFrame = () => 0; const q = G.ps[0], out = {}; q.hp = 100;
          /* the ground pixels of the middle of the screen, with the chunks as one picture or one by one */
          const shot = on => { GLY_ON = on; draw(); return g.getImageData(0, 0, cv.width, cv.height).data; }, far = (a, c) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2]) > 36) n++; return +(n / a.length * 400).toFixed(3); };
          draw(); out.same = far(shot(false), shot(true));
          /* digging a wall away next to the imp shows in the very next frame */
          let wall = null; for (let r = 1; r < 7 && !wall; r++) for (let y = q.y - r; y <= q.y + r; y++) for (let x = q.x - r; x <= q.x + r; x++) if (!wall && G.grid[y] && G.grid[y][x] >= 2 && G.grid[y][x] != 5) { wall = [x, y]; G.vis[y][x] = 1; }
          const a = shot(true); if (wall) G.grid[wall[1]][wall[0]] = 0; const c = shot(true); out.dug = wall ? far(a, c) : -1; out.dugSame = far(shot(false), c); GLY_ON = true;
          const n0 = GLY.n; draw(); draw(); out.redone = GLY.n - n0;
          const pr = CanvasRenderingContext2D.prototype, N = {}, sv = {}; for (const k of ['drawImage', 'fill', 'stroke', 'fillRect']) { sv[k] = pr[k]; pr[k] = function () { N[k] = (N[k] | 0) + 1; return sv[k].apply(this, arguments); }; } const count = f => { for (const k in sv) N[k] = 0; f(); return { ...N }; };
          out.calls = count(draw); G.fogOn = false; draw(); for (let i = 0; i < 3; i++) G.bombs.push({ x: q.x + i, y: q.y, t: 2, r: 3, pi: 0, o: q }); draw(); out.noFog = count(draw); out.area = count(bombArea);
          /* creatures: one just inside the screen is drawn, one far away is not */
          const m = G.mons.find(m => m.alive), all = G.mons; if (m) { G.mons = [m]; const at = (x, y) => { m.x = m.px = m.rx = x; m.y = m.py = m.ry = y; return count(() => { const x0 = Math.floor(G.cam.x / T), y0 = Math.floor(G.cam.y / T); VWB = [x0, x0 + Math.ceil(VW / Z / T), y0, y0 + Math.ceil(VH / Z / TYS / T)]; drawMons(); VWB = null; }).drawImage; }; out.near = at(q.x, q.y); out.edge = at(Math.floor(G.cam.x / T) - 1, q.y); out.off = at(q.x + 60, q.y); G.mons = all; }
          for (const k in sv) pr[k] = sv[k]; return out;
        }, land);
        const T_ = nm + ' ' + land + ': '; ok(T_ + 'the ground as one picture looks like the pieces', v.same < .1 && v.dugSame < .1, [v.same, v.dugSame]); ok(T_ + 'a wall dug away shows in the next frame', v.dug > .01, v.dug); ok(T_ + 'the ground is not put together again when nothing changed', v.redone === 0, v.redone);
        ok(T_ + 'few pictures a frame', v.calls.drawImage < 75, v.calls); ok(T_ + 'few draw calls without fog too', v.noFog.drawImage < 330 && v.noFog.fillRect < 120 && v.area.fill <= 8 && v.area.stroke <= 8, [v.noFog, v.area]); ok(T_ + 'creatures off the screen are skipped, those at its edge are not', v.near === undefined || v.near > 0 && v.edge > 0 && !v.off, [v.near, v.edge, v.off]); ok(T_ + 'no page errors', !errs.length, errs.slice(0, 2)); await p.close();
      }
      if (only != '2d') {
        const p = await (await b.newContext(o)).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(() => localStorage.setItem('impCam3', '1')); await D.open(p, U + '&tp=1'); await p.waitForFunction(() => window.TP && TP.want);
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
