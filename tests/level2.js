/* Level 2, the gold mine: a simple bot plays it from the first vein to the exit through the game's own code: veins, two bombs, the cracked wall, the nests, the long kick, the loose roof,
   the big vein and the run. Then dying, and what happens if you stand still in the collapse. node tests/level2.js [PHONE=1] */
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
    await E(() => { window.WT = n => { for (let i = 0; i < n; i++) LB.step(); }; window.INF = o => Object.assign(o, { st: G.cp.step, cash: G.ps[0].cash, t: +LB.t.toFixed(), dead: LB.dead, log: LB.log });
      /* drop a bomb here, walk to b, and kick (facing d) if asked */
      /* the quick kick right after a drop goes by the real clock, and the bot is faster than that: its bombs are old at once */ const old = () => { for (const b of G.bombs) b.pt = -1e9; };
      window.botKick = (x, y, dx) => { old(); LB.kl = [G.ps[0].x, G.ps[0].y, G.hold && G.hold.cat, G.bombs.map(b => [b.x, b.y, +b.t.toFixed(1), b.sl ? 1 : 0])]; const p = G.ps[0], o = window.TP && TP.on; p.fx = dx; p.fy = 0; if (o) TP.on = false; try { AIM = null; baseUse(p); } finally { if (o) TP.on = o; } };
      window.BM = () => { const p = G.ps[0], o = window.TP && TP.on; if (o) TP.on = false; p.base = 'bomb'; old(); const n = G.bombs.length; try { AIM = null; baseUse(p); } finally { if (o) TP.on = o; } return G.bombs.length > n; }; });
    let r = await E(() => { LB.start(2); const o = { gold: G.lvlGold, t1: LB.go(5, 8, 20) && LB.go(7, 4, 20), a: LB.go(17, 6, 60) }; WT(80); o.say = Object.keys(G.cp.say); o.tip = Object.keys(LB.seen); return INF(o); });
    ok(r.a && r.say.includes('gold') && r.say.includes('stars') && r.cash >= 120 && r.tip.includes('YOU struck GOLD!') && r.tip.includes('PICKAXE ON GOLD'), 'gold veins pay, and the stars are explained', r);
    r = await E(() => { const o = {}; LB.go(18, 8, 20); LB.go(22, 4, 20); LB.go(25, 6, 40); WT(60); LB.go(25, 6, 10); const c0 = [26, 27, 28, 29].filter(x => G.grid[6][x] === 3).length; o.b1 = BM(); LB.go(21, 6, 4); o.b2 = BM(); LB.go(20, 6, 3); botKick(0, 0, 1); WT(20); o.at = G.bombs.map(b => b.x); LB.go(16, 6, 6); WT(150); o.chain = G.cp.chn; o.broke = c0 - [26, 27, 28, 29].filter(x => G.grid[6][x] === 3).length; o.a = LB.go(32, 6, 60); WT(60); o.say = Object.keys(G.cp.say); return INF(o); });
    ok(r.b1 && r.b2 && r.chain && r.broke > 0 && r.a, 'two bombs: the first lights the second', r);
    r = await E(() => { const o = { a: LB.go(32, 4, 20) && LB.go(36, 8, 20) && LB.go(42, 6, 40) }; WT(60); o.chest = G.tch.length; o.gone = G.tw.cracks.every(q => q.gone); return INF(o); }); ok(r.a && r.gone && r.cash >= 500, 'the cracked wall has a chest behind it', r);
    r = await E(() => { const o = { a: LB.go(34, 15, 60) }; WT(30); o.g0 = G.grid[23][33]; o.n1 = LB.go(27, 15, 40) && (LB.go(26, 15, 20), G.tw.nests[0].dead); o.n2 = (LB.go(40, 15, 40), G.tw.nests[1].dead); WT(20); o.say = Object.keys(G.cp.say); return INF(o); });
    ok(r.a && r.g0 === 1 && r.n1 && r.n2 && r.say.includes('blast') && r.say.includes('nests') && r.st == 4, 'two nests are dug out', r);
    r = await E(() => { const o = {}; LB.go(38, 20, 20); LB.go(29, 21, 20); LB.go(27, 18, 40); WT(90); for (let k = 0; k < 3 && !G.tw.nests[2].dead; k++) { LB.go(25, 18, 20); BM(); const b = G.bombs[G.bombs.length - 1]; LB.go(26, 18, 3); o.b = b && [b.x, b.y]; botKick(0, 0, -1); o.k = (o.k || 0) + 1; LB.go(30, 18, 5); WT(150); o.end = b && b.x; (o.kl = o.kl || []).push(LB.kl); } o.dead3 = G.tw.nests[2].dead; WT(20); o.gate = G.grid[23][33]; o.hp = G.ps[0].hp; return INF(o); });
    ok(r.dead3 && r.k <= 3 && r.gate === 0, 'a bomb kicked over the spikes kills the last nest and the gate opens (a rat in the shaft can stop one)', r);
    r = await E(() => { const o = {}; LB.go(33, 25, 40); WT(40); const seen = new Set(), t0 = LB.t; const go = [[28, 27], [21, 28], [14, 27], [11, 27]].every(([x, y]) => LB.go(x, y, 60, () => { for (const d of G.drops) seen.add(d.x + ',' + d.y); })); o.a = go; o.sec = +(LB.t - t0).toFixed(1); o.rocks = seen.size; WT(60); o.say = Object.keys(G.cp.say); o.hp = G.ps[0].hp; return INF(o); });
    ok(r.a && r.rocks >= 3 && r.say.includes('roof') && r.say.includes('lode'), 'the loose roof drops rocks near you', r);
    r = await E(() => { const o = {}; LB.go(4, 24, 20); for (const [x, y] of [[8, 25], [8, 26], [8, 27], [7, 27], [7, 26], [7, 25], [6, 25]]) { if (G.cp.run) break; LB.go(x, y, 20, () => G.cp.run); } o.run = G.cp.run; WT(70); o.st0 = G.ps[0].cash; o.c = G.grid[20][7]; const t0 = LB.t; o.a = LB.go(0, 12, 60); o.sec = +(LB.t - t0).toFixed(1); o.over = G.over; o.front = ((G.cp.rt - C2RUN.lead) * C2RUN.sp).toFixed(); o.len = Math.max(...G.cp.ord.map(q => q[2])); o.stars = S.camp.st[2]; o.win = cwEl.textContent.slice(0, 160); o.hp = G.ps[0].hp; return INF(o); });
    ok(r.run && r.c === 0 && r.over && r.stars == 3 && r.front < r.len, 'the big vein brings the roof down, and you get out ahead of it with 3 stars', r);
    ok((await E(() => Object.keys(LB.seen).filter(q => /MINE NOTICE/.test(q)).length)) == 9, 'all nine notices were read');
    /* standing still in the collapse, and trying again */
    r = await E(() => { cwEl.classList.remove('on'); G = null; LB.start(2); WT(60); const c = G.cp, p = G.ps[0], o = {}; for (const k in C2.notes) c.say[k] = 1; c.h2 = c.h3 = c.h4 = c.h5 = 1; c.nst = 3; G.tw.nests.forEach(q => { q.dead = 1; }); const at = (x, y) => { p.x = p.px = p.rx = x; p.y = p.py = p.ry = y; };
      at(33, 24); WT(5); for (let y = 25; y <= 27; y++) for (let x = 6; x <= 7; x++) G.grid[y][x] = 0; at(7, 23); WT(120); o.run = c.run; o.ck = c.ck; let n = 0; while (p.alive && n++ < 1500) LB.step(); o.fell = !p.alive; o.t = n; WT(170); o.up = [p.alive, p.x, p.y, G.over]; o.free = G.grid[21][7]; const t0 = LB.t; o.a = LB.go(0, 12, 60); o.sec = +(LB.t - t0).toFixed(1); o.over = G.over; return Object.assign(o, { log: LB.log }); });
    ok(r.run && r.fell && r.up[0] && r.up[1] == 7 && r.up[2] == 21 && !r.up[3] && r.free === 0 && r.over, 'buried: you wake by the gate, the way is clear again, and you can still get out', r);
    ok(!errs.length, 'no errors', errs.slice(0, 4));
  } catch (e) { ok(false, 'the test itself', e.message.slice(0, 400)); }
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
