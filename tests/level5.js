/* Level 5, the Brood Mother: a bot fights her through the game's own code. Her shell stops blows, a charge into a wall opens it, a kicked egg opens it, eggs hatch, and she can be outrun when she blows up.
   node tests/level5.js [PHONE=1] */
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
      window.MM = () => G.mons.find(m => m.brood); window.SL = (tx, ty) => { const p = G.ps[0], o = window.TP && TP.on; if (o) TP.on = false; p.fx = Math.sign(Math.round(tx - p.x)) || 0; p.fy = Math.sign(Math.round(ty - p.y)) || 0; if (!p.fx && !p.fy) p.fy = -1; p.base = 'slap'; try { AIM = null; baseUse(p); } finally { if (o) TP.on = o; } }; });
    const a = await E(() => { LB.start(5); WT(30); const g = [G.lvlGold, G.tr.length, storyLv(5), bossLv()]; LB.go(15, 14, 30); WT(200); const m = MM(); return { g, awake: m.sleep === 0, says: Object.keys(LB.seen) }; });
    ok(a.awake && a.g[1] === 0 && a.g[2] && a.g[3], 'she wakes; a boss level without treasure', a);
    const b1 = await E(() => { const m = MM(), h = m.hp; m.q = 0; m.qt = 9; m.opn = 0; monHurt(m, 50, G.ps[0]); const shut = m.hp === h; m.opn = 3; monHurt(m, 10, G.ps[0]); const op = m.hp === h - 10; m.hp = h; m.opn = 0; return { shut, op }; });
    ok(b1.shut && b1.op, 'her shell turns blows until it is cracked', b1);
    const e1 = await E(() => { const m = MM(), p = G.ps[0]; m.q = 3; m.qt = 99; m.opn = 0; G.bombs = []; p.inv = 99; const h = m.hp; m.px = 15; m.py = 7; LB.go(15, 13, 20); G.bombs.push({ x: 15, y: 12, t: 5, r: 1, d: 0, pi: 0, o: null, free: 1, egg: 1, pt: performance.now() }); WT(5); p.fx = 0; p.fy = -1; const o = window.TP && TP.on; if (o) TP.on = false; try { kick(p); } finally { if (o) TP.on = o; } WT(90); return { opn: m.opn, lost: h - m.hp, eggs: G.bombs.filter(b => b.egg).length, b: G.bombs.map(b => [b.x, b.y]) }; });
    ok(e1.opn > 0 && e1.lost > 0 && !e1.eggs, 'a kicked egg cracks her shell', e1);
    const e2 = await E(() => { const n = G.mons.length, m = MM(); m.q = 3; m.qt = 99; G.bombs.push({ x: 9, y: 10, t: .5, r: 1, d: 0, pi: 0, o: null, free: 1, egg: 1, pt: performance.now() }); WT(60); const r = { more: G.mons.length - n, hp: G.ps[0].hp }; for (const q of G.mons) if (q !== m) monKill(q, null); return r; });
    ok(e2.more === 1, 'an egg left alone hatches', e2);
    const FG = () => E(() => { window.cineOffer = () => { }; /* no scene between the fights */ const hits = {}, _k = window.kHit0 || (window.kHit0 = kHit); kHit = function (p, d, l) { const h = p.hp, r = _k.apply(this, arguments); if (p.hp < h) hits[l] = (hits[l] || 0) + d; return r; }; LB.start(5); WT(30); LB.go(15, 14, 30); const t0 = LB.t; let sl = 0, op = 0, was = 0; while (LB.t - t0 < 120 && !G.over) { const p = G.ps[0], m = MM(); if (!m || G.cp.fin !== undefined) { KY(0, 0); LB.step(); continue; }
        const px = p.px === undefined ? p.x : p.px, py = p.py === undefined ? p.y : p.py, dx = px - m.px, dy = py - m.py, l = Math.hypot(dx, dy) || 1; sl -= 1 / 60;
        if (m.glow > 0) { LB.go(15, 20, .5); LB.step(); continue; } if (m.opn > 0 && !was) op++; was = m.opn > 0;
        const small = G.mons.find(q => q !== m && q.alive && Math.hypot(q.x - px, q.y - py) < 1.6);
        if (m.q === 3) { if (l > 1.5) KY(-dx / l, -dy / l); else { KY(0, 0); if (sl <= 0) { SL(m.px, m.py); sl = .42; } } }
        else if (m.q === 2 || m.q === 1 && m.qt < .35) { const s = (dx * -m.uy + dy * m.ux) >= 0 ? 1 : -1; KY(-m.uy * s, m.ux * s); }
        else if (small && sl <= 0) { KY(0, 0); SL(small.x, small.y); sl = .42; }
        else { const X = 15 + Math.sign(dx || 1) * 9, Y = 11, u = X - px, v = Y - py, w = Math.hypot(u, v); if (w > 1) KY(u / w, v / w); else KY(0, 0); } LB.step(); }
      KY(0, 0); const p = G.ps[0]; return { over: G.over, won: !!G.bfw, hp: Math.round(p.hp), t: +(LB.t - t0).toFixed(0), dead: LB.dead, hits, op, mum: MM() && MM().hp, stars: document.querySelectorAll('#cw .star').length, fin: G.cp.fin }; });
    let won = 0; for (let i = 0; i < 3; i++) { const f = await FG(); console.log('  ' + JSON.stringify(f)); if (f.over && f.won) won++; } ok(won >= 2, 'the bot beats her and gets out, in at least two of three fights', { won });
  } catch (e) { ok(false, 'the test itself', e.message.slice(0, 400)); }
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
