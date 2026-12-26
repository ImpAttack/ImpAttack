/* The Goblin King's bar on campaign level 20: he has no clock there, so the bar is his life: full, never wider than its frame, no time on it, and it empties when the lava takes him.
   In a public match the bar still counts down. Desktop and phone (upright and sideways), both cameras. Needs CHROME_PATH.  node tests/king-bar.js   (SHOT=folder: pictures) */
const path = require('path'), R = path.join(__dirname, '..'), { chromium } = require(path.join(R, 'server/node_modules/playwright')); let bad = 0;
const ok = (c, n, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--allow-file-access-from-files', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  for (const [n, w, h, cam, ph] of [['desktop, normal view', 1280, 720, '0'], ['desktop, 3D', 1280, 720, '1'], ['phone upright', 390, 844, '1', 1], ['phone sideways', 844, 390, '0', 1]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: !!ph, hasTouch: !!ph })).newPage(), er = []; p.on('pageerror', e => er.push(e.message)); await p.addInitScript(c => localStorage.setItem('impCam3', c), cam);
    await p.goto('file:///' + path.join(R, 'index.html').replace(/\\/g, '/') + '?nogate=1'); await p.waitForFunction(() => document.body.classList.contains('mready'));
    await p.evaluate(() => { startCampaign0(20); G.cp.h0 = 1; G.cp.k = 1; G.hold = null; G.bub = null; G.cp.q = null; const q = G.ps[0]; q.inv = 1e9; q.hp = q.max = 1e6; q.x = q.px = q.rx = 14; q.y = q.py = q.ry = 15; G.gk = { x: 14, y: 5, nx: 14, ny: 5, pr: 1, fx: 14, fy: 5, t: 1e9, intro: 0, st: 60, sm: 0, tgt: null, hoard: 0, kills: 0, state: 'run', dead: 0, face: 1, prev: null, ph: 0, stuck: 0 }; }); await p.waitForTimeout(700);
    const look = how => p.evaluate(how => { const k = G.gk = window.__k = G.gk || window.__k; if (how == 'dead') { k.state = 'dead'; k.dead = 1.1; } if (how == 'pub') { G.camp = 0; k.state = 'run'; k.dead = 0; k.t = GK.live / 2; } const T0 = [], R0 = [], f = g.fillText, r = g.fillRect; g.fillText = function (s) { T0.push(String(s)); return f.apply(this, arguments); }; g.fillRect = function (x, y, w, h) { R0.push([x, y, w, h]); return r.apply(this, arguments); }; try { gkHud(); } finally { delete g.fillText; delete g.fillRect; } return { t: T0, frame: R0[1] && R0[1][2], bar: R0[2] && R0[2][2], x: R0[0] && R0[0][0], right: R0[0] && R0[0][0] + R0[0][2], y: R0[0] && R0[0][1], vw: VW }; }, how);
    const a = await look(); ok(a.bar === a.frame && a.bar > 0 && a.x >= 0 && a.right <= a.vw && a.y > 80, n + ': a full bar inside its frame, below the stats panel', a); ok(a.t.join() == 'GOBLIN KING  TRAPPED!', n + ': his name, no time', a.t);
    if (process.env.SHOT) { await p.evaluate(() => { G.hold = null; G.bub = null; }); await p.waitForTimeout(150); await p.screenshot({ path: path.join(process.env.SHOT, 'king-' + n.replace(/\W+/g, '-') + '.png') }); }
    const d = await look('dead'); ok(d.bar > 0 && d.bar < d.frame * .6, n + ': the bar empties when the lava takes him', d);
    const m = await look('pub'); ok(Math.abs(m.bar / m.frame - .5) < .1 && /\d:\d\d/.test(m.t.join()), n + ': in a public match it still counts down', m); ok(!er.length, n + ': no page errors', er);
    await p.close();
  }
  await b.close(); console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
})();
