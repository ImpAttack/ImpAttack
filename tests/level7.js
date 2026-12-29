/* Level 7, Tight Squeeze: a bot runs from hole to hole between the carts, sends the last cart through the wall and leaves. node tests/level7.js [PHONE=1] */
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
    await E(() => { /* wait for the cart to go past, then run to the next hole */ window.HOP = (i, x, y, sec) => { const t0 = LB.t, p = G.ps[0]; let was = 0; while (LB.t - t0 < 14) { const q = G.zmc[i], d = q.st === 1 ? Math.abs(q.x - p.x) + Math.abs(q.y - p.y) : 99, ap = (p.x - q.x) * q.dx + (p.y - q.y) * q.dy; const past = q.st === 1 && ap < -1 && Math.abs(q.y - p.y) < 3; if (past || q.st === 2) break; KY(0, 0); LB.step(); if (G.over) return false; } return LB.go(x, y, sec || 8); }; });
    const a = await E(() => { LB.start(7); const r = []; LB.go(6, 5, 20); for (const [x, y] of [[12, 4], [17, 6], [22, 4], [27, 6], [32, 4], [39, 5]]) r.push(HOP(0, x, y)); return ME({ r }); }); ok(a.x === 39 && a.hp > 0 && !a.dead, 'the first tunnel, from hole to hole', a);
    const b1 = await E(() => { const r = [], p = G.ps[0]; p.hp = 100; LB.go(39, 12, 30); for (const [x, y] of [[35, 11], [30, 13], [22, 13], [18, 11], [14, 13], [7, 12]]) r.push(HOP(1, x, y)); return ME({ r }); }); ok(b1.x === 7 && !b1.dead, 'the second tunnel, back west', b1);
    const c = await E(() => { const r = [], p = G.ps[0]; p.hp = 100; LB.go(6, 19, 30); for (const [x, y] of [[13, 20], [19, 18], [25, 20], [31, 18], [36, 20]]) r.push(HOP(2, x, y)); HOP(2, 36, 19, 3); G.klev[0].t = -1e9; SL(36, 18); LB.go(36, 20, 3); for (let i = 0; i < 60 * 12 && !G.cp.w1; i++) { KY(0, 0); LB.step(); } const w = G.cp.w1, s = G.zjn[0].s; HOP(2, 41, 19, 8); LB.go(44, 19, 20); return ME({ r, w, s }); }); ok(c.w && c.over && !c.dead, 'the lever sends the cart through the wall, and out', c);
    const d = await E(() => { LB.start(7); const p = G.ps[0]; LB.go(12, 4, 20); LB.go(12, 5, 5); p.hp = 100; p.inv = 0; let m = 100; for (let i = 0; i < 60 * 9; i++) { KY(0, 0); LB.step(); m = Math.min(m, p.hp); } return ME({ m }); }); ok(d.m < 100 && d.m >= 40, 'standing on the rails hurts', d);
  } catch (e) { ok(false, 'the test itself', e.message.slice(0, 400)); }
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
