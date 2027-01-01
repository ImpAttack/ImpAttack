/* The twenty-second list (2026-12-31): the Ring of Mending makes berries and mushrooms heal 25% more. (Teams: tdm.js; the loading picture and the wheel's daily token: imp-camp.js cover; emotes: emotes.js)
   node tests/notes-22.js */
const http = require('http'), fs = require('fs'), path = require('path'), R = path.resolve(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright')), MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json' };
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(v))); };
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(R, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }); await new Promise(r => s.listen(0, '127.0.0.1', r));
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] }), p = await (await b.newContext({ viewport: { width: 1000, height: 650 } })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(`http://127.0.0.1:${s.address().port}/index.html?nogate=1`); await p.waitForFunction(() => window.TP);
  const v = await p.evaluate(() => { const go = lv => { S.inv[0].ring_mending = lv; newGame(8, 1); if (!G.npcOn) npcInit(); const q = G.ps[0]; q.hp = 40; return q; }, o = {};
    for (const lv of [0, 1]) { const q = go(lv); kBerry(q.x, q.y, q, 8); o['heal' + lv] = q.hp - 40; q.hp = 97; kBerry(q.x, q.y, q, 8); o['cap' + lv] = q.hp; }
    { const q = go(1); q.human = false; kBerry(q.x, q.y, q, 8); o.bot = q.hp - 40; } S.inv[0].ring_mending = 0; o.text = UPG.find(u => u.k == 'ring_mending').d; return o; });
  ok('without the ring: as always', v.heal0 == 8 && v.cap0 == 100, v); ok('with it: 25% more, never over 100', v.heal1 == 10 && v.cap1 == 100, v); ok('a bot has no ring', v.bot == 8, v); ok('the shop says so', /25% more/.test(v.text), v.text); ok('no errors', !errs.length, errs);
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
