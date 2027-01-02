/* Speech bubbles never go under the HUD: the speaker stands at 40 places on the screen (edges and corners too), paused and live, in levels with every kind of bar.
   node tests/bubble-hud.js   (PHONE=1 sideways, PHONE=2 a small one, SHOT=<folder>)   Needs CHROME_PATH */
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..'), pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' }, PH = process.env.PHONE;
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); }); await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] }), errs = [];
  const p = await (await b.newContext(PH ? { viewport: PH == 2 ? { width: 740, height: 360 } : { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } })).newPage(); p.on('pageerror', e => errs.push(e.message));
  try {
    await D.open(p, 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1&nosticks=1');
    for (const lv of [6, 50, 65, 83, 100]) {
      await D.startLevel(p, lv); await p.waitForTimeout(900);
      const r = await p.evaluate(async lv => {
        const wait = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), o = { bars: 0, n: 0, under: [], cross: 0, off: 0 }, cs = cSpeakerAt; G.cp.q = []; CSPK.ally = CSPK.ally || ['SWOOP', '#3d7a1c']; try { clrHold(); } catch (e) { } G.lbub = [];
        /* the real panels, measured here again and not taken from the game's own list */
        const dom = () => { const c = cv.getBoundingClientRect(), z = c.width / VW; return [...document.querySelectorAll('#cmsg,#phpz,#touch .tb')].map(e => e.getBoundingClientRect()).filter(r => r.width > 4).map(r => [(r.left - c.left) / z, (r.top - c.top) / z, r.width / z, r.height / z]); };
        const hit = (a, b) => a[0] < b[0] + b[2] - 1 && a[0] + a[2] > b[0] + 1 && a[1] < b[1] + b[3] - 1 && a[1] + a[3] > b[1] + 1;
        const P = bubPaint, seen = {}; let at = [.5, .5]; bubPaint = function (b, a) { const S0 = cSpeakerAt; cSpeakerAt = w => { const cx = Math.round(G.cam.x), cy = Math.round(G.cam.y), k = w == 'ally' ? .04 : 0; return { x: ((at[0] + k) * VW / Z + cx - 20) / T, y: (at[1] * VH / (Z * TYS) + cy - 20) / T }; }; try { P(b, a); } finally { cSpeakerAt = S0; } seen[b.who] = b._r; };
        const long = 'That gold is MINE, the forge is MINE, and I will have your ears for bookmarks!';
        for (const mode of ['live', 'paused']) for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) {
          at = [.03 + i * .235, .08 + j * .28]; for (const k in seen) delete seen[k]; G.bub = null; G.lbub = []; G.hold = null;
          if (mode == 'live') { cLive('you', long, 9); cLive('ally', 'Mind the cracks! They blow steam!', 9); } else cSay('you', long);
          await wait(); await wait(); const R = hudRects().filter(Boolean).concat(dom()); if (G.hudBar) { o.bars = 1; R.push(G.hudBar); }
          for (const k in seen) { o.n++; const q = seen[k]; if (!q) { o.wait = (o.wait || 0) + 1; if (mode == 'paused' || k == 'you' && !seen.ally) o.off++; continue; } /* a live one without room waits its turn */ if (q[0] < 0 || q[1] < 0 || q[0] + q[2] > VW || q[1] + q[3] > VH) o.off++; const w = R.filter(r => hit(q, r)); if (w.length) o.under.push([mode, k, ...at.map(v => +v.toFixed(2)), q.map(Math.round), w[0].map(Math.round)]); } if (seen.you && seen.ally && hit(seen.you, seen.ally)) o.cross++;
        } bubPaint = P; cSpeakerAt = cs; G.bub = null; G.lbub = []; G.hold = null; return o;
      }, lv);
      ok('level ' + lv + ': ' + r.n + ' bubbles, none under the HUD, off the screen or over each other', r.n >= 50 /* the level's own talk may open in between: live ones wait then */ && !r.under.length && !r.off && !r.cross, { n: r.n, wait: r.wait, off: r.off, cross: r.cross, u: r.under.length, first: r.under.slice(0, 3) }); if (lv > 6 ) ok('level ' + lv + ' has a bar under the clock, and it was seen', r.bars || lv == 100, r.bars);
      if (process.env.SHOT) { await p.evaluate(() => { cLive('you', 'Mind the panels. They bite.', 9); cLive('ally', 'Guards! GUARDS! ...I ate the guards.', 9); }); await p.waitForTimeout(400); await p.screenshot({ path: path.join(process.env.SHOT, 'bh' + (PH || 0) + '-' + lv + '.png') }); }
    }
    /* a scene: clear of the Skip button and the black bars */
    ok('no page errors', !errs.length, errs);
  } catch (e) { ok('the test ran', 0, String(e)); } finally { await b.close(); srv.close(); }
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
