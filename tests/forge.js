/* The Lava Forge (levels 76-100): lava, belts, presses, steam, crust, and what every boss is weak to.
   node tests/forge.js [part ...]   CAM3=1: with the turning camera   PHONE=1: on a phone-sized touch screen */
const path = require('path'), D = require('./driver.js');
const pw = require(path.join(__dirname, '..', 'server', 'node_modules', 'playwright'));
const { sleep } = D, PH = !!process.env.PHONE, C3 = !!process.env.CAM3;
const HELP = () => {
  clearInterval(window.__j); window.__j = setInterval(() => { const c = G && G.cp; if (G && (G.hold || c && (c.q && c.q.length || c.say))) for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code: 'KeyJ', key: 'j', bubbles: true })); }, 60);
  window.zz = ms => new Promise(r => setTimeout(r, ms));
  window.until = async (f, ms) => { const t = performance.now(); while (performance.now() - t < ms) { if (f()) return true; await zz(30); } return false; };
  window.put = (o, x, y) => { o.x = o.rx = o.fx0 = x; o.y = o.ry = y; if (o.px !== undefined) { o.px = x; o.py = y; } o.vx = o.vy = 0; };
  window.god = () => { clearInterval(window.__g); window.__g = setInterval(() => { const p = G && G.ps[0]; if (p && p.alive) p.hp = 1e5; }, 50); };
  window.fight = async () => { const p = G.ps[0], b = G.kboss; god(); p.hp = 1e5; put(p, p.x, p.y - 7); await until(() => G.cp.kf && !G.hold && !(G.cp.q && G.cp.q.length), 9000); return b; };
  window.alone = b => { for (const m of G.mons) if (m !== b) { m.alive = false; m.dead = 0; } };
  window.hit = (b, d) => { const h = b.hp; monHurt(b, d, G.ps[0], 0); return h - b.hp; };
};
const T = {
  sgk: [80, async () => { const b = await fight(), r = []; alone(b); b.opn = 0; r.push(['hot armour stops a hit', hit(b, 100) <= 12]); const v = G.zvn.find(v => v.s && !v.off);
    r.push(['steam cools it', await until(() => { b.jp = 0; b.wu = 0; b.at = 2; put(b, v.x, v.y); return b.opn > 0; }, 12000)]); r.push(['then it can be hurt', hit(b, 100) >= 90]); return r; }],
  smr: [85, async () => { const b = await fight(), r = []; alone(b); r.push(['iron stops a hit', hit(b, 100) <= 10]); const h = b.hp, p = G.ps[0], q = G.zcv.find(q => q.g == 'S' && q.in) || G.zcv[0];
    b.rv = 60; for (const c of G.zcv) if (c.g == 'S' && !c.in) { c.dx = -c.dx || 0; c.dy = -c.dy || 0; c.in = 1; } put(p, 23, 26); await zz(200); G.bombs.push({ x: 23, y: 26, rx: 23, ry: 26, t: 60, r: 3, o: p, free: 1, dmg: 40 }); put(p, 12, 30); r.push(['a bomb was put down', G.bombs.length > 0]);
    r.push(['the belt carries the bomb into its mouth', await until(() => (b.fed || 0) > 0, 14000)]); r.push(['and it hurts', h - b.hp >= 90 && b.opn > 0]); return r; }],
  pzb: [90, async () => { const b = await fight(), r = []; alone(b); b.opn = 0; b.stn = 0; r.push(['the shell stops a hit', hit(b, 100) <= 16]); const o = G.zpr[0];
    r.push(['a press cracks it', await until(() => { b.cg = ''; b.wu = 0; b.at = 2; put(b, o.x, o.y); return b.opn > 0; }, 9000)]); r.push(['then he can be hurt', hit(b, 100) >= 100]);
    b.opn = 5; hit(b, 9999); r.push(['beating him wins the level', await until(() => window.__won || G.over, 25000)]); return r; }],
  wyr: [95, async () => { const b = await fight(), r = []; alone(b); await until(() => !b.und, 5000); r.push(['molten scales stop a hit', b.und || hit(b, 100) <= 16]);
    r.push(['a drained pool strands it', await until(() => { if (!b.und) lfFlow(G.zwy[b.pi || 0].id, 0); return b.opn > 0; }, 9000)]); r.push(['then it can be hurt', hit(b, 100) >= 120]); await zz(1500); r.push(['it stays out while it is stranded', !b.und]); return r; }],
  gru: [100, async () => { const b = await fight(), r = [], calm = () => until(() => !G.hold && !(G.cp.q && G.cp.q.length), 9000); alone(b); b.opn = b.stn = 0; r.push(['his hammer blocks', hit(b, 100) <= 31]); await calm(); alone(b); G.zaoe = []; put(b, 26, 20); put(G.ps[0], 26, 22); b.at = 9; b.wu = 0; b.jp = 0; lfHammer(b, G.ps[0], .9, 1); await zz(200); put(G.ps[0], 34, 30);
    r.push(['a swing that misses gets stuck', await until(() => b.opn > 0, 8000)]); r.push(['stuck, he can be hurt', hit(b, 100) >= 120]); hit(b, 99999); r.push(['one huge blow cannot skip a part', b.alive && b.hp >= b.max * .67]);
    r.push(['part two begins', await until(() => b.ph3 == 2, 4000)]); await calm(); alone(b); b.opn = 0; r.push(['red-hot armour stops a hit', hit(b, 100) <= 12]); await calm(); const v = G.zvn.find(v => v.s && !v.off);
    r.push(['steam cools him', await until(() => { b.jp = 0; b.wu = 0; b.at = 2; put(b, v.x, v.y); return b.opn > 0; }, 12000)]); hit(b, 99999); r.push(['part three begins', b.alive && await until(() => b.ph3 == 3, 4000)]); await calm(); alone(b);
    b.opn = 0; b.stn = 0; const o = G.zp.find(q => q.k == 'psl'), P = G.zpr[o.p]; b.at = 9; b.wu = 0; b.jp = 0; b.nx = ''; put(b, P.x, P.y); const h = b.hp; o.ut = 0; zUse(o, G.ps[0]);
    r.push(['a slapped button drops the press on him', await until(() => { if (b.opn > 0 || b.stn > 0) return true; b.jp = 0; b.wu = 0; put(b, P.x, P.y); return false; }, 4000)]); b.opn = 5; hit(b, 99999); hit(b, 99999); r.push(['beaten, the way north opens', !b.alive && await until(() => G.exit && G.exit.y == 0 && G.grid[1][26] === 0, 9000)]);
    window.__over = 0; r.push(['only his fall ends the boss music', typeof bfOver != 'function' || !!bfOver()]); return r; }],
  lava: [76, async () => { const r = [], p = G.ps[0]; await zz(600); alone(); const t = G.zlr.a.t, m = t[t.length >> 1]; p.hp = 100; p.inv = 0; const at = [p.x, p.y]; put(p, m[0], m[1]); r.push(['lava burns and throws the imp back', await until(() => p.hp < 90, 8000) && await until(() => !lfWet(p.x, p.y), 1500)]);
    p.hp = 1e5; lfFlow('a', 0); await zz(1300); p.hp = 100; put(p, m[0], m[1]); await zz(700); r.push(['a drained channel is safe', p.hp > 95]); return r; }],
  crust: [91, async () => { const r = [], p = G.ps[0]; god(); await zz(500); alone(); let c; for (let y = 6; y < 34 && !c; y++) for (let x = 13; x < 57 && !c; x++) if (lfCrust(x, y) && lfCrust(x + 1, y)) c = [x, y]; put(p, c[0], c[1]); await zz(150); r.push(['the crust holds at first', !lfWet(c[0], c[1])]);
    r.push(['it melts behind the imp', await until(() => { if (p.x != c[0]) return !lfCrust(c[0], c[1]) || lfWet(c[0], c[1]); return lfWet(c[0], c[1]); }, 4000)]); put(p, 5, 20); r.push(['and hardens again', await until(() => !lfWet(c[0], c[1]), 12000)]); return r; }],
  press: [82, async () => { const r = [], p = G.ps[0]; await zz(500); alone(); clearInterval(window.__g); const o = G.zpr[0]; p.hp = 100; p.inv = 0; put(p, o.x, o.y); r.push(['a press hurts whoever stands under it', await until(() => p.hp < 90 || !p.alive, 6000)]); return r; }],
  hunt: [93, async () => { const r = [], p = G.ps[0]; await until(() => G.mons.some(m => m.hunt), 4000); await until(() => !G.hold, 4000); const m = G.mons.find(m => m.hunt), h = m.hp; god(); hit(m, 500); r.push(['Grudge cannot be hurt while he hunts', m.hp == h]); const y = m.py; put(p, 16, 96); r.push(['he comes after you', await until(() => m.py < y - 3, 6000)]); return r; }],
  hold: [92, async () => { const r = [], p = G.ps[0]; god(); await zz(300); const t = G.time; r.push(['the first wave comes', await until(() => G.mons.some(m => m.alive && m.k != 'gru'), 15000)]); r.push(['the clock is not over', G.time > 0 && t > 0]); return r; }],
  duel: [98, async () => { const r = [], s = G.ps[1]; god(); await zz(800); r.push(['Grudge is the rival', s && !s.ally && NAMES[1] == 'Grudge' && CHARS[CHR[1]].n == 'Grudge']); r.push(['he gets up again', s.rl >= 2]); return r; }],
  team: [83, async () => { const r = []; await zz(600); r.push(['two against two', G.ps.length == 4]); return r; }]
};
(async () => {
  const want = process.argv.slice(2), ks = Object.keys(T).filter(k => !want.length || want.includes(k)); let bad = 0, n = 0;
  /* served, not opened from disk: from disk the browser refuses the 3D view its pictures */
  const TY = { html: 'text/html', js: 'text/javascript', avif: 'image/avif', webp: 'image/webp', png: 'image/png', json: 'application/json' }, RT = path.join(__dirname, '..');
  const srv = require('http').createServer((q, r) => require('fs').readFile(path.join(RT, decodeURIComponent(new URL(q.url, 'http://x').pathname)), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TY[q.url.split('?')[0].split('.').pop()] || 'application/octet-stream' }); r.end(d); })); await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', ...(C3 ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : [])] });
  await Promise.all([0, 1, 2].map(async w => { for (let i = w; i < ks.length; i += 3) { const k = ks[i], [lv, fn] = T[k], ctx = await b.newContext(PH ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } : { viewport: { width: 1000, height: 640 } }), p = await ctx.newPage(), er = []; p.on('pageerror', e => er.push(e.message));
    try { await p.addInitScript(v => localStorage.setItem('impCam3', v), C3 ? '1' : '0'); await D.open(p, 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1' + (C3 ? '&tp=1' : '')); await p.evaluate(HELP); await p.evaluate(lv => { S.kseen = S.kseen || {}; for (const k in MON) S.kseen[k] = 1; startCampaign0(lv); }, lv); if (C3) await p.waitForFunction(() => window.TP && TP.on, null, { timeout: 30000 }); await p.evaluate(() => until(() => !G.hold && !(G.cp && (G.cp.q && G.cp.q.length || G.cp.say)), 12000));
      for (const [t, ok] of await p.evaluate(fn)) { n++; if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + lv + ' ' + k + ': ' + t); } const on = await p.evaluate(() => !!(window.TP && TP.on)); n++; if (on != C3) { bad++; console.log('FAIL ' + lv + ' ' + k + ': wrong view, 3D is ' + on); } n++; if (er.length) { bad++; console.log('FAIL ' + lv + ' ' + k + ': page errors: ' + [...new Set(er)].slice(0, 2).join(' | ').slice(0, 300)); } }
    catch (e) { n++; bad++; console.log('FAIL ' + lv + ' ' + k + ': ' + String(e.message).slice(0, 300)); } await ctx.close(); } }));
  await b.close(); console.log((bad ? 'FAILED ' : 'passed ') + (n - bad) + '/' + n); process.exit(bad ? 1 : 0);
})();
