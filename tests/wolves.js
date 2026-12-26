/* Level 38: the wolves wait in the top left, a bear trap holds a wolf for 15 seconds, then it is loose and the trap sets itself again;
   the secret (free all three) still works. node tests/wolves.js */
require('./flat.js');
const D = require('./driver.js'), path = require('path'), { chromium } = require('../server/node_modules/playwright'); let bad = 0; const ok = (c, m, x) => { console.log((c ? 'ok   ' : 'FAIL ') + m + (c || x === undefined ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] }), p = await (await b.newContext({ viewport: { width: 1000, height: 650 } })).newPage(), er = []; p.on('pageerror', e => er.push(e.message));
  await D.open(p, 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/') + '?nogate=1');
  const r = await p.evaluate(() => {
    S.kseen = {}; for (const k in MON) S.kseen[k] = 1; const o = {}, go = () => { startCampaign0(38); G.cp.h0 = G.cp.topen = G.cp.hs = 1; G.hold = null; }, step = () => { G.hold = null; G.ps[0].hp = 100; G._sdt = performance.now() - 1000 / 60; update(1 / 60); };
    go(); const q = G.ps[0]; let W3 = G.s38.w; o.at = W3.map(m => [m.x, m.y]); const seen = new Set([q.x + ',' + q.y]), Q = [[q.x, q.y]]; while (Q.length) { const [x, y] = Q.pop(); for (const [a, c] of DIRS) { const X = x + a, Y = y + c, k = X + ',' + Y; if (!seen.has(k) && G.grid[Y] && G.grid[Y][X] === 0) { seen.add(k); Q.push([X, Y]); } } } o.reach = W3.every(m => seen.has(m.x + ',' + m.y)); o.traps = G.ktrap.filter(t => t.x <= 7 && t.y <= 6 && seen.has(t.x + ',' + t.y)).length;
    /* a wolf walks into a trap by itself while it hunts the player */
    q.x = q.rx = 7; q.y = q.ry = 5; for (const m of W3) { m.sleep = 0; m.alert = 1; } let n = 0; while (!W3.some(m => m.caught) && n++ < 1200) { q.inv = 9; step(); } o.walk = n / 60;
    /* lured: the player leads them from their clearing to the middle of the camp, waiting whenever they fall behind */
    go(); { const q = G.ps[0], X = [21, 16], pv = { [X]: null }, Q = [X]; while (Q.length) { const [x, y] = Q.shift(); for (const [a, c] of DIRS) { const k = [x + a, y + c]; if (!(k in pv) && G.grid[k[1]] && G.grid[k[1]][k[0]] === 0 && !G.ktrap.some(t => t.x == k[0] && t.y == k[1])) { pv[k] = [x, y]; Q.push(k); } } } G.mons = G.s38.w.slice(); q.x = q.rx = 3; q.y = q.ry = 6; let cur = [3, 6], i = 0, far = 0; const trapped = new Set(); for (; i < 60 * 90 && trapped.size < 1; i++) { q.inv = 9; step(); G.s38.w.forEach((w, j) => { if (w.caught && w.cx > 8) trapped.add(j); }); const near = Math.min(...G.s38.w.map(w => Math.hypot(w.px - q.x, w.py - q.y))); if (i % 9 == 0 && near < 4 && pv[cur]) { cur = pv[cur]; q.x = q.rx = cur[0]; q.y = q.ry = cur[1]; } far = Math.max(far, ...G.s38.w.map(w => w.px)); } o.lure = { sec: i / 60, trapped: trapped.size, far, at: cur }; }
    /* held, loose, trap set again */
    go(); q.x; const p = G.ps[0], m = G.s38.w[0], t = G.ktrap.find(t => t.x == 6 && t.y == 4); m.x = m.px = m.rx = 6; m.y = m.py = m.ry = 4; m.sleep = 0; p.x = p.rx = 3; p.y = p.ry = 6; step(); o.caught = [m.caught, t.armed]; n = 0; while (m.caught && n++ < 3000) step(); o.held = n / 60; o.loose = [m.alive, m.sleep, m.calm]; for (let i = 0; i < 60; i++) step(); o.moved = Math.hypot(m.px - 6, m.py - 4) > .5; m.px = m.x = 3; m.py = m.y = 3; m.sleep = 1; n = 0; while (!t.armed && n++ < 1200) step(); o.rearm = n / 60;
    /* the secret */
    go(); const z = G.ps[0]; for (const w of G.s38.w) { const t = G.ktrap.filter(t => t.armed)[3]; w.x = w.px = t.x; w.y = w.py = t.y; step(); z.x = z.rx = t.x - 1; z.y = z.ry = t.y; z.fx = 1; z.fy = 0; slapHit(z); } o.fr = G.s38.fr; step(); o.st = G.s38.st; return o;
  });
  ok(r.at.every(([x, y]) => x <= 7 && y <= 6) && r.reach, 'the wolves are in the top left and can be reached', r); ok(r.traps == 1, 'one trap is in their clearing', r.traps); ok(r.walk < 20, 'a hunting wolf runs into a trap', r.walk);
  ok(r.lure.far > 14, 'they follow the player all the way to the camp', r.lure);
  ok(r.caught[0] == 1 && r.caught[1] == 0 && Math.abs(r.held - 15) < .3, 'a trap holds a wolf for 15 seconds', r); ok(r.loose[0] && !r.loose[1] && !r.loose[2] && r.moved, 'then it is loose and hunts again', r); ok(r.rearm < 6, 'and the trap sets itself again', r.rearm); ok(r.fr == 3 && r.st == 1, 'freeing all three still opens the den', r);
  await p.evaluate(() => { startCampaign0(38); G.cp.h0 = G.cp.topen = 1; const q = G.ps[0], m = G.s38.w[0]; q.x = q.rx = 3; q.y = q.ry = 6; m.x = m.px = m.rx = 6; m.y = m.py = m.ry = 4; m.sleep = 0; }); await p.waitForTimeout(4000); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  ok(!er.length, 'no page errors', er.slice(0, 3)); await b.close(); console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
})();
