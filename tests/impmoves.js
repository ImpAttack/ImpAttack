/* The imps' one-off moves in a real match: walk, dig, kick, an ability, the red flash of a hit, the flex after a kill, falling down and leaving through the portal each play at the right time, and stop.
   node tests/impmoves.js [Name ...]   (PHONE=1 for a phone screen)   Needs CHROME_PATH. Exit code 0 when everything passes. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), D = require('./driver.js'), pw = require(path.join(ROOT, 'server/node_modules/playwright'));
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.txt': 'text/plain' }, PHONE = !!process.env.PHONE; let bad = 0;
const res = (n, ok, i) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok || i === undefined ? '' : '  ' + JSON.stringify(i))); };
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1', b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] });
  const errs = [], one = async names => {
    const p = await (await b.newContext(PHONE ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1000, height: 640 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await D.open(p, url);
    for (const n of names) {
      const v = await p.evaluate(async n => {
        S.fog = 0; S.lair = [{}, {}]; S.ch = CHARS.findIndex(c => c.n == n); CHR[0] = S.ch; assignChars(true); newGame(2, 1); document.getElementById('menu').classList.add('hide'); cv.style.display = ''; evInit(); follow(true);
        const P = G.ps[0], V = G.ps[1], CX = Math.floor(W / 2), CY = Math.floor(H / 2), put = (q, x, y) => { q.x = q.px = q.rx = x; q.y = q.py = q.ry = y; q.vx = q.vy = 0; q.dash = null; }, w = ms => new Promise(r => setTimeout(r, ms));
        for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { G.grid[y][x] = 0; G.water[y][x] = 0; G.hp[y][x] = 0; } if (G.lava) for (const r of G.lava) r.fill(0); Object.defineProperty(G, 'fogOn', { configurable: true, get: () => false, set() { } }); P.inv = V.inv = 0;
        put(P, CX, CY); put(V, CX + 3, CY + 1); update = () => { }; /* the match stands still: only the drawing goes on */
        const t0 = performance.now(); while (!(TP.on && TP.g === G && dgOfName(n).mt == 3) && performance.now() - t0 < 15000) await w(50); await w(300);
        let log = []; TP.ilog = (q, k, h) => { if (q === P || q === V) log.push([q === P ? 0 : 1, k, h > 0 ? 1 : 0]); }; const run = async (ms, each) => { log = []; const t = performance.now(); let i = 0; while (performance.now() - t < ms) { if (each) each(i++); await new Promise(r => requestAnimationFrame(r)); } const o = {}; for (const [q, k, h] of log) { o[q + k] = (o[q + k] || 0) + 1; if (h) o[q + 'hit'] = (o[q + 'hit'] || 0) + 1; } o.n = log.filter(l => !l[0]).length; return o; };
        const o = {}; o.stand = await run(200); o.walk = await run(400, () => { P.rx += .02; P.x = P.px = P.rx; }); put(P, CX, CY); await run(300); o.dig = await run(400, i => { if (i % 6 == 0) P.digN = (P.digN | 0) + 1; }); await run(500); o.dug = await run(150);
        P.kickN = (P.kickN | 0) + 1; o.kick = await run(300); await run(300); P.useN = (P.useN | 0) + 1; P.useC = 'main'; o.use = await run(300); await run(400); o.used = await run(150);
        P.hp = 100; await run(60); P.hp = 80; o.hurt = await run(120); await run(300);
        V.alive = true; V.hp = 1; V.sd = 0; kill(V, P); o.fl = P.flN; o.fall = await run(700); await run(800); await run(2300); /* the body lies there for 3.2 seconds */ o.after = await run(150); P.flN++; await run(400); o.flex = await run(150); put(P, CX, CY); o.cancel = await run(300, () => { P.rx += .02; P.x = P.px = P.rx; }); o.gone = await run(150);
        put(P, CX, CY); await run(300); P.exM = 1.7; P.exT = 1.7; o.leave = await run(300, () => { P.exT -= .016; }); P.exT = 0; await run(100); P.exd = 1; P.alive = false; o.left = await run(200); TP.ilog = null; return o;
      }, n);
      const all = (o, k) => o[k] >= o.n * .8 && o.n > 4;
      res(n + ': stands and walks', all(v.stand, '0stand') && all(v.walk, '0walk'), [v.stand, v.walk]); res(n + ': digs, then stands again', all(v.dig, '0dig') && all(v.dug, '0stand'), [v.dig, v.dug]); res(n + ': kicks', all(v.kick, '0kick'), v.kick); res(n + ': uses an ability, then stands again', all(v.use, '0main') && all(v.used, '0stand'), [v.use, v.used]);
      res(n + ': flashes on a hit', v.hurt['0hit'] > 2, v.hurt); res(n + ': the one knocked out falls down and is gone later, the winner flexes', v.fl == 1 && v.fall['1die'] > 10 && v.fall['0flex'] > 10 && !v.after['1die'] && all(v.after, '0stand'), [v.fl, v.fall, v.after]); res(n + ': walking off ends a flex', all(v.flex, '0flex') && v.cancel['0walk'] > 5 && !v.gone['0flex'], [v.flex, v.cancel, v.gone]);
      res(n + ': flexes when it leaves through the portal, and does not fall', all(v.leave, '0flex') && !v.left['0die'], [v.leave, v.left]);
    }
    await p.close();
  };
  const p0 = await b.newPage(); await D.open(p0, url); const all = await p0.evaluate(() => Object.keys(DGDEF).filter(n => DGDEF[n].x)); await p0.close(); const names = process.argv.slice(2).length ? process.argv.slice(2) : all, k = Math.min(3, names.length); await Promise.all([...Array(k).keys()].map(i => one(names.filter((_, j) => j % k == i))));
  res('no script errors', !errs.length, errs.slice(0, 3)); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); await b.close(); s.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message.split('\n')[0]); process.exit(1); });
