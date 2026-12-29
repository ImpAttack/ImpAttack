/* Level 6, the Night Shift: a bot rides both carts (ducking, with and without the levers), crosses the traps and leaves. node tests/level6.js [PHONE=1] */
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
    const a = await E(() => { LB.start(6); LB.go(8, 15, 20); const r = RIDE([0], 40); return ME({ r }); }); ok(a.x === 37 && !a.r.lost, 'the lever sends the cart straight to the station; ducking costs nothing', a);
    const b1 = await E(() => { LB.start(6); LB.go(8, 15, 20); const g = G.tr.length, r = RIDE([], 9); return ME({ r, gold: g - G.tr.length }); }); ok(b1.r.on && b1.gold > 0, 'without the lever it goes round, past the gold', b1);
    const b2 = await E(() => { LB.start(6); LB.go(8, 15, 20); G.mons = []; const r = RIDE([0], 40, 0); return ME({ r }); }); ok(b2.r.lost >= 12, 'a beam hurts when you do not duck', b2);
    const c = await E(() => { LB.start(6); LB.go(8, 15, 20); RIDE([0], 40); const v = LB.go(31, 3, 90), r = RIDE([1], 40), w = LB.go(0, 6, 30); return ME({ v, r, w, bfw: G.over }); }); ok(c.over && !c.dead, 'both rides, the traps and out', c);
  } catch (e) { ok(false, 'the test itself', e.message.slice(0, 400)); }
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
