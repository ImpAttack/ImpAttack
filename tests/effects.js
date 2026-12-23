/* Effects must not pile up: smoke fades by the clock and never stays on the match server or on a player's page, the Sand Worm throws only a few chips,
   creatures do not flicker between two views, and the treasures are drawn from their 3D pictures.   node tests/effects.js   (needs CHROME_PATH and server/econ.json: cd server && node mkecon.js) */
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright')), D = require('./driver.js'), sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, JSON.stringify(v)); };
(async () => {
  const port = 8600 + Math.floor(Math.random() * 800), dbg = port + 1000, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'impfx-')), log = fs.openSync(path.join(tmp, 'server.log'), 'w'), hook = path.join(tmp, 'hook.js');
  fs.writeFileSync(hook, `const c=require(${JSON.stringify(path.join(R, 'server/node_modules/playwright'))}).chromium,l=c.launch;let b;c.launch=async function(o){return b=await l.call(c,o);};
require('http').createServer((q,r)=>{let t='';q.on('data',d=>t+=d);q.on('end',async()=>{let v;try{const pg=b.contexts().flatMap(x=>x.pages()).find(x=>/dedicated=/.test(x.url()));v={v:await pg.evaluate('('+t+')()')};}catch(e){v={e:String(e)};}r.end(JSON.stringify(v));});}).listen(${dbg},'127.0.0.1');`);
  const E = async f => { const v = await (await fetch('http://127.0.0.1:' + dbg, { method: 'POST', body: String(f) })).json(); if (v.e) throw new Error('engine: ' + v.e); return v.v; };
  const srv = cp.spawn(process.execPath, ['--require', hook, 'server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, process.env, { PORT: port, DATA_DIR: tmp, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] });
  let b;
  try {
    await sleep(2500); b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] });
    const base = `http://127.0.0.1:${port}/index.html`;
    await Promise.all([
      (async () => { /* online: 30 puffs in 6 seconds, then nothing */
        const A = await (await b.newContext()).newPage(); await A.goto(base + `?server=ws://127.0.0.1:${port}/ws`); await sleep(1000);
        await A.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await A.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
        await A.evaluate(([n, p]) => srvSend({ ctl: 'register', name: n, pass: p }), ['fx' + Date.now().toString(36).slice(-6), crypto.randomBytes(9).toString('hex')]);
        await A.waitForFunction(() => SRV.acct && SRV.prof); await A.evaluate(() => srvSend({ ctl: 'solo' })); await A.waitForFunction(() => SRV.room && ONL.peers[0] && ONL.peers[0].st == 'open');
        await sleep(1500); await A.evaluate(() => oSend(ONL.peers[0], { t: 'sstart', n: 4, o: srvOpts() }, true)); await A.waitForFunction(() => ONM.guest && G && G.ps && G.ps[ONM.me], null, { timeout: 20000 }); await sleep(1000);
        await E(() => { let n = 0; const i = setInterval(() => { const p = G.ps.find(q => q.human); p.hp = 100; smokePuff(p.x, p.y, 1); if (++n >= 30) clearInterval(i); }, 200); });
        let mx = 0; for (let i = 0; i < 60; i++) { mx = Math.max(mx, await A.evaluate(() => (G.smk || []).length)); await sleep(100); }
        const eng = await E(() => (G.smk || []).length); await sleep(2600); const left = [];
        /* anything new on the server used to bring all the old smoke back */
        await E(() => { smokePuff(1, 1, .1); }); for (let i = 0; i < 8; i++) { left.push(await A.evaluate(() => (G.smk || []).length)); await sleep(60); }
        ok('online: smoke shows, then goes, and the server keeps none', mx > 5 && mx <= 120 && eng <= 7 && Math.max(...left) <= 10, { most: mx, onServer: eng, after: Math.max(...left) });
      })(),
      ...[['desktop', { viewport: { width: 1100, height: 760 } }], ['phone', { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]].map(async ([nm, o]) => {
        const p = await (await b.newContext(o)).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await D.open(p, base + '?nogate=1');
        const v = await p.evaluate(async () => { window.DSLAND = 'des'; S.bio = 'd'; S.fog = 0; S.kseen = {}; for (const k in MON) S.kseen[k] = 1; paused = false; newGame(8, 1); document.getElementById('menu').classList.add('hide'); cv.style.display = ''; resizeView(); G.evPlan = []; G.subPlan = []; paused = true;
          const P = G.ps[0], w = ms => new Promise(r => setTimeout(r, ms)), o = {};
          /* 8 frames a second, as on a struggling phone: the smoke is gone in the same time */
          G.smk = []; follow(true); draw(); smokePuff(P.x, P.y, 1.5); await new Promise(r => { const t0 = performance.now(), _d = draw; draw = () => {}; (async () => { while (performance.now() - t0 < 2400) { _d(); await w(125); } o.slow = G.smk.length; draw = _d; r(); })(); });
          /* the worm across solid ground, on screen */
          for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (G.grid[y][x] === 0 && !G.lairs.some(l => Math.max(Math.abs(x - l.x), Math.abs(y - l.y)) <= 4)) { G.grid[y][x] = 2; G.hp[y][x] = 40; }
          G.mons = []; DBR.ps = []; let made = 0, tiles = 0, most = 0; const _s = dbrSpawn; dbrSpawn = function (x, y, c, n) { made += n; tiles++; return _s.apply(this, arguments); }; DUST.length = 0; wormStart(); G.worm.t = .01; let dm = 0;
          for (let i = 0; i < 900 && G.worm; i++) { for (const q of G.ps) { q.hp = 100; q.inv = 1; } const e = G.worm.e, l = e[e.length - 1]; if (l) { const [x, y] = wormTile(G.worm, l[0], l[1]); P.x = P.rx = P.px = Math.max(1, Math.min(W - 2, x)); P.y = P.ry = P.py = Math.max(1, Math.min(H - 2, y)); P.alive = true; follow(true); } wormUpdate(1 / 60); draw(); most = Math.max(most, DBR.ps.length); dm = Math.max(dm, DUST.length); if (i % 60 == 0) await w(0); }
          dbrSpawn = _s; o.tiles = tiles; o.perTile = +(made / Math.max(1, tiles)).toFixed(1); o.most = most; o.dust = dm; G.worm = null; DBR.ps = [];
          /* a wall broken by anything else still bursts */
          draw(); let n0 = 0; const _s2 = dbrSpawn; dbrSpawn = function (x, y, c, n) { n0 += n; return _s2.apply(this, arguments); }; const q = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(d => [P.x + d[0], P.y + d[1]]).find(([x, y]) => x > 0 && y > 0 && x < W - 1 && y < H - 1); G.grid[q[1]][q[0]] = 2; G.hp[q[1]][q[0]] = 40; P.alive = true; follow(true); draw(); G.grid[q[1]][q[0]] = 0; draw(); dbrSpawn = _s2; o.wall = n0;
          /* an enemy sliding along a wall: half its steps to the side */
          const im = H3D.jag; grdLoad(im); for (let i = 0; i < 80 && !im.walk.ok; i++) await w(50); const m = { k: 'jag', x: P.x, y: P.y, rx: P.x, ry: P.y, alive: true, hp: 60, max: 60, dead: 0, wu: 0, sw2: 0, t: 0 }; G.mons = [m]; const rows = [], _b = shBlit; shBlit = function (a, c, f, r) { if (c === im.walk) rows.push(r); return _b.apply(this, arguments); };
          for (let i = 0; i < 90; i++) { m.rx += .03; m.ry += i % 2 ? .02 : 0; g.save(); grdSpr(m); g.restore(); } shBlit = _b; let fl = 0; for (let i = 6; i < rows.length; i++) if (rows[i] != rows[i - 1]) fl++; o.drawn = rows.length; o.flips = fl;
          /* treasures: the 3D ones are drawn at once, claimed ones in silver, and a Mimic in hiding looks just like the real thing */
          o.ready = !!prI('loot'); const see = t => { const c = [], _d = g.drawImage; g.drawImage = function (i, ...a) { c.push((i.src || 'silver').split('/').pop() + a.slice(1, 4)); return _d.apply(this, [i, ...a]); }; const _n = performance.now; performance.now = () => 5000; g.fillStyle = '#000'; const r = lootSpr(t.v, 99, 99, 47, t.c); performance.now = _n; delete g.drawImage; return r + ':' + c; };
          o.loot = [25, 50, 75, 100].map(v => see({ v })); o.silver = see({ v: 50, c: 1 }); const srcs = []; const _l = lootSpr; lootSpr = function (k) { srcs.push(k); return true; }; const tr0 = G.tr; G.tr = [{ x: P.x, y: P.y, v: 75 }, { x: P.x, y: P.y, v: 75, m: 1 }]; draw(); o.mimic = srcs.filter(k => k == 75).length; lootSpr = _l; G.tr = tr0;
          G.mimics = [{ x: P.x, y: P.y, rx: P.x, ry: P.y, hp: 9, max: 20, alive: true, t: 0, bite: .3, mv: 9, inv: 0, fl: .1, dead: 0 }]; o.rev = mimic3(G.mimics[0], .5); draw(); G.mimics = [];
          o.icons = (await Promise.all([TRI[25], TRI[50], TRI[75], TRI[100], miniIcon('chest')].map(u => fetch(u).then(r => r.ok)))).every(Boolean); return o; });
        ok(nm + ': smoke is gone in 2.4 s even at 8 frames a second', v.slow == 0, v.slow);
        ok(nm + ': the Sand Worm throws only a few chips', v.tiles > 20 && v.perTile <= 4 && v.most <= 260 /* the test runs the worm faster than real time */ && v.dust <= 70, [v.tiles, v.perTile, v.most, v.dust]);
        ok(nm + ': a wall broken by anything else still bursts', v.wall >= 16, v.wall);
        ok(nm + ': a creature sliding along a wall does not flicker', v.drawn > 80 && v.flips <= 2, [v.drawn, v.flips]); ok(nm + ': the 3D treasures show, silver once claimed, and a hidden Mimic looks real', v.ready && new Set(v.loot).size == 4 && v.loot.every(x => /^true:loot\.webp/.test(x)) && /^true:silver/.test(v.silver) && v.mimic == 2 && v.rev && v.icons, [v.loot, v.silver, v.mimic, v.rev, v.icons]);
        ok(nm + ': no page errors', !errs.length, errs.slice(0, 2));
      })]);
  } catch (e) { bad++; console.log('FAIL', e.message.slice(0, 300)); }
  if (b) await b.close(); srv.kill(); await sleep(300); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
