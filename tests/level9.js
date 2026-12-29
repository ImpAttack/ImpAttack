/* Level 9, the Powder Caves: a bot lights the kegs with bombs, runs, outruns the lava in the cart and leaves. node tests/level9.js [PHONE=1] */
const http = require('http'), fs = require('fs'), path = require('path'); const ROOT = path.resolve(__dirname, '..');
const pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + m + (x === undefined ? '' : '  ' + JSON.stringify(x))); };
const BOT = require('./lvbot.js');
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }); await new Promise(r => s.listen(0, '127.0.0.1', r));
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), PH = !!process.env.PHONE;
  const p = await (await b.newContext(PH ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 700 } })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() == 'error' && !/404|Failed to load/.test(m.text())) errs.push(m.text()); });
  try {
    await D.open(p, 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1&nosticks=1'); await p.evaluate(BOT); const E = (f, a) => p.evaluate(f, a);
    await E(() => { window.WT = n => { for (let i = 0; i < n; i++) LB.step(); }; const K = KEYS[0]; window.KY = (x, y) => { down[K.l] = x < -.3; down[K.r] = x > .3; down[K.u] = y < -.3; down[K.d] = y > .3; };
      /* slap at a tile */ window.SL = (x, y) => { const p = G.ps[0], o = window.TP && TP.on; if (o) TP.on = false; p.fx = Math.sign(x - p.x); p.fy = Math.sign(y - p.y); try { AIM = null; slapHit(p); } finally { if (o) TP.on = o; } };
      /* ride until the cart stops: duck before every beam, slap the levers named in L when they come into reach */
      window.RIDE = (L, sec, duck) => { const p = G.ps[0], t0 = LB.t, done = new Set(); let hp = p.hp, n = 0; while (LB.t - t0 < (sec || 60)) { if (G.over || !p.alive) break; const q = p.crt && G.zmc[p.crt.i]; if (!q) { if (n > 0) break; LB.step(); if (LB.t - t0 > 3) break; continue; } n++; p.inv = 0;
          let near = 0; if (duck !== 0) for (const b of G.crb || []) { const d = (b[0] - p.rx) * q.dx + (b[1] - p.ry) * q.dy, e = Math.abs((b[0] - p.rx) * q.dy) + Math.abs((b[1] - p.ry) * q.dx); if (e < .3 && d > 0 && d < 1.6) near = 1; } KY(near ? 1 : 0, 0);
          for (const k of L || []) { const l = G.klev[k]; if (!done.has(k) && Math.hypot(l.x - p.rx, l.y - p.ry) < 2.3 && !(p.crt.dk > 0)) { done.add(k); l.t = -1e9; slapHit(p); } } LB.step(); }
        KY(0, 0); return { on: !!p.crt, x: p.x, y: p.y, lost: Math.round(hp - p.hp), n }; }; window.ME = o => Object.assign(o || {}, { x: G.ps[0].x, y: G.ps[0].y, hp: Math.round(G.ps[0].hp), dead: LB.dead, over: G.over, step: G.cp.step, t: +LB.t.toFixed(0) }); window.cineOffer = () => { }; });
    await E(() => { window.BM = () => { const p = G.ps[0], o = window.TP && TP.on; if (o) TP.on = false; p.base = 'bomb'; for (const b of G.bombs) b.pt = -1e9; const n = G.bombs.length; try { AIM = null; baseUse(p); } finally { if (o) TP.on = o; } return G.bombs.length > n; }; window.WT = n => { KY(0, 0); for (let i = 0; i < n; i++) LB.step(); }; });
    const a = await E(() => { LB.start(9); const n = G.krg.length; LB.go(8, 33, 30); const b = BM(); LB.go(3, 30, 6); WT(150); return ME({ b, w1: G.cp.w1, left: n - G.krg.length }); }); ok(a.w1 && a.left === 1 && !a.dead, 'a bomb beside the keg opens the first wall', a);
    const b1 = await E(() => { const n = G.krg.length; LB.go(13, 31, 30); const b = BM(); LB.go(13, 35, 6); WT(330); return ME({ b, w2: G.cp.w2, left: n - G.krg.length }); }); ok(b1.w2 && b1.left >= 4 && !b1.dead, 'one spark lights the whole row', b1);
    const c = await E(() => { const n = G.krg.length, p = G.ps[0]; p.hp = 100; LB.go(18, 19, 40); const s = G.mons.filter(m => m.k === 'bee' && m.alive).length; if (!G.cp.w3) { p.hp = 100; LB.go(17, 14, 20); BM(); LB.go(12, 18, 8); WT(260); } return ME({ s, w3: G.cp.w3, left: n - G.krg.length }); }); ok(c.w3 && !c.dead, 'the kegs in the great cave open the north wall', c);
    const d = await E(() => { const p = G.ps[0]; p.hp = 100; WT(60); const v = LB.go(27, 4, 40), lava = G.cp.lava, n = G.lv.length, r = RIDE([], 40); LB.go(41, 33, 20); return ME({ v, lava, n, r }); }); ok(d.over && d.lava && !d.dead, 'the lava comes, the cart is faster, and out', d);
  } catch (e) { ok(false, 'the test itself', e.message.slice(0, 400)); }
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
