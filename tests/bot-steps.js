/* Bots must be seen walking, never jumping: the drawn place follows the real one step by step, also on diagonals, when they are slowed, hasted, hurt or knocked away,
   and they do not fall into burrow tunnels by accident. Eight bots, about 12 minutes of play.   node tests/bot-steps.js   Exit code 0 when everything passes. */
const http = require('http'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), { chromium } = require('../server/node_modules/playwright');
(async () => {
  const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' }, sv = http.createServer((q, r) => fs.readFile(path.join(R, decodeURIComponent(q.url.split('?')[0])), (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); r.end(b); })); await new Promise(k => sv.listen(0, '127.0.0.1', k));
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] }), er = [];
  const L = await Promise.all([0, 1].map(async () => { const p = await b.newPage(); p.on('pageerror', e => er.push(e.message)); await p.goto('http://127.0.0.1:' + sv.address().port + '/index.html?nogate=1&nosticks=1'); await p.waitForFunction(() => document.body.classList.contains('mready'));
    return p.evaluate(() => { paused = true; const o = { s: 0, steps: 0, jump: [], tun: 0 }, real = performance.now.bind(performance), t0 = real(); let ck = t0; performance.now = () => ck;
      for (let m = 0; m < 3; m++) { newGame(8, 1); G.ps[0].human = false; G.ps[0].free = false; const l = G.ps[1], q0 = G.lairs[1]; const was = G.ps.map(() => null);
        for (let i = 0; i < 7200 && !G.over && real() - t0 < 45000; i++) { ck += 1000 / 60; for (const p of G.ps) if (p.alive && Math.random() < .002) p.hp = Math.min(p.hp, 20 + Math.random() * 30);
          if (i % 900 == 0) { /* a tunnel between two places next to bots */ const w = G.ps.filter(p => p.alive && G.grid[p.y][p.x + 1] === 0); if (w.length > 1) G.holes.push({ a: { x: w[0].x + 1, y: w[0].y, ox: 0, oy: 0 }, b: { x: w[1].x + 1, y: w[1].y, ox: 0, oy: 0 } }); }
          update(1 / 60); o.s += 1 / 60; for (const p of G.ps) { const q = was[p.i], n = [p.x, p.y, p.rx, p.ry, p.alive && !p.ug]; if (q && q[4] && n[4]) { const d = Math.hypot(n[2] - q[2], n[3] - q[3]); if (n[0] !== q[0] || n[1] !== q[1]) o.steps++; if (d > 1.2 && !(p.tp > 0) && Math.hypot(n[0] - q[0], n[1] - q[1]) < 5) o.jump.push(+d.toFixed(2)); if (p.tun && !p.tun.air) o.tun++; } was[p.i] = n; } } }
      return o; }); }));
  let bad = 0; const ok = (c, n, x) => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + ' ' + JSON.stringify(x)); }, s = L.reduce((a, o) => a + o.s, 0), st = L.reduce((a, o) => a + o.steps, 0), j = L.flatMap(o => o.jump);
  ok(s > 200 && st > 1500, 'the bots walked', [Math.round(s) + ' s', st + ' steps']); ok(!j.length, 'no bot was seen jumping', j.slice(0, 9)); ok(!L.some(o => o.tun), 'no bot went down a tunnel', L.map(o => o.tun)); ok(!er.length, 'no page errors', er.slice(0, 3));
  await b.close(); sv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.stack || e); process.exit(1); });
