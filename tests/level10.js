/* Level 10, the Rock Golem and the powder carts: bombs only scratch him, a cart cracks him open, and he can be beaten that way. node tests/level10.js [PHONE=1] */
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
    const a = await E(() => { LB.start(10); for (let i = 0; i < 60; i++) LB.step(); const m = G.cGol, h = m.hp; m.sleep = 0; monHurt(m, 40, G.ps[0]); const sc = h - m.hp; m.opn = 5; const h2 = m.hp; monHurt(m, 40, G.ps[0]); const fu = h2 - m.hp; m.opn = 0; return ME({ sc, fu }); }); ok(a.sc === 10 && a.fu === 40, 'too hard, until he is cracked', a);
    const b1 = await E(() => { LB.start(10); const p = G.ps[0], m = G.cGol, t0 = LB.t; let rams = 0, was = 0, sl = 0; p.inv = 1e4; while (LB.t - t0 < 200 && !G.over && m.alive) { p.hp = 100; if (m.opn > 0 && !was) rams++; was = m.opn > 0; sl -= 1 / 60;
        if (m.opn > 1 && m.x > 1) { const d = Math.max(Math.abs(m.x - p.x), Math.abs(m.y - p.y)); if (d > 1) LB.go(m.x, m.y, .2); else if (sl <= 0) { SL(m.x, m.y); sl = .45; } LB.step(); continue; }
        if (p.x !== 2 || p.y !== 12) { /* only the ramming is tried here, not the running */ p.x = p.px = p.rx = 2; p.y = p.py = p.ry = 12; } KY(0, 0); const q = G.zmc[0]; if (q.st === 0 && Math.abs(m.y - 11) <= 1 && m.x > 2) { G.klev[0].t = -1e9; SL(1, 12); } LB.step(); }
      for (let i = 0; i < 400 && !G.over; i++) LB.step(); return ME({ rams, hpG: m.hp, alive: m.alive, won: !!G.bfw }); }); ok(b1.over && b1.won && b1.rams >= 1, 'lured onto the rails, rammed and beaten', b1);
  } catch (e) { ok(false, 'the test itself', e.message.slice(0, 400)); }
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
