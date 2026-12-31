/* The Desert (public match biome): two players on a real local server vote for it and play it.
   Checks the vote buttons, all lands and their events, creatures moving smoothly on both pages, lost updates, and that challenges and the weekly board count.
   Needs CHROME_PATH, and server/econ.json made with: cd server && node mkecon.js
   node tests/desert.js [land ...]   lands: des oas jun mtn (default all; run them in parallel to save time). SHOT=<folder> saves pictures */
require('./gpu.js');
const SHOT = process.env.SHOT || '', EVL = { des: ['ss', 'worm'], oas: ['wsp', 'qsd'], jun: ['gas', 'ss'], mtn: ['ava', 'ss'] }, LANDS = (process.argv.length > 2 ? process.argv.slice(2) : Object.keys(EVL)).map(z => [z, EVL[z]]);
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright')), sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const port = 8600 + Math.floor(Math.random() * 800), dbg = port + 1000, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'impds-')), lf = path.join(tmp, 'server.log'), log = fs.openSync(lf, 'w');
  /* open the engine's browser to this test, without touching the server's code */
  const hook = path.join(tmp, 'hook.js');
  fs.writeFileSync(hook, `const c=require(${JSON.stringify(path.join(R, 'server/node_modules/playwright'))}).chromium,l=c.launch;let b;c.launch=async function(o){return b=await l.call(c,o);};
require('http').createServer((q,r)=>{let t='';q.on('data',d=>t+=d);q.on('end',async()=>{let v;try{const pg=b.contexts().flatMap(x=>x.pages()).find(x=>/dedicated=/.test(x.url()));v={v:await pg.evaluate('('+t+')()')};}catch(e){v={e:String(e)};}r.end(JSON.stringify(v));});}).listen(${dbg},'127.0.0.1');`);
  const E = { evaluate: async f => { const v = await (await fetch('http://127.0.0.1:' + dbg, { method: 'POST', body: String(f) })).json(); if (v.e) throw new Error('engine: ' + v.e); return v.v; },
    waitForFunction: async (f, a, o) => { const t = Date.now(); for (;;) { let v = 0; try { v = await E.evaluate(f); } catch (e) {} if (v) return; if (Date.now() - t > o.timeout) throw new Error('engine: waited too long for ' + f); await sleep(100); } } };
  const srv = cp.spawn(process.execPath, ['--require', hook, 'server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, process.env, { NO_STICKS: 1, PORT: port, DATA_DIR: tmp, START_CASH: 5000, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] });
  let b;
  try {
    await sleep(2500); b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] });
    const A = await (await b.newContext()).newPage(); const errs = []; A.on('console', m => { if (/^online/.test(m.text())) errs.push(m.text().slice(0, 160)); }); A.on('pageerror', e => errs.push(e.message));
    await A.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(1000);
    await A.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await A.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
    await A.evaluate(([n, p]) => srvSend({ ctl: 'register', name: n, pass: p }), ['mp' + Date.now().toString(36).slice(-6), crypto.randomBytes(9).toString('hex')]);
    await A.waitForFunction(() => SRV.acct && SRV.prof);
    await A.evaluate(() => srvSend({ ctl: 'create', pub: true })); await A.waitForFunction(() => SRV.room && ONL.peers[0] && ONL.peers[0].st == 'open');
    await E.waitForFunction(() => !ONM.active && ONL.peers.some(p => p.st == 'open' && p.prof), null, { timeout: 15000 });
    const start = async () => { await E.waitForFunction(() => !ONM.active, null, { timeout: 20000 }); await sleep(400); await A.evaluate(() => oSend(ONL.peers[0], { t: 'sstart', n: 8, o: srvOpts() }, true)); await E.waitForFunction(() => !!(ONM.active && G && G.ps && G.ps[0].human), null, { timeout: 20000 }); await sleep(500); };
    const st = () => A.evaluate(() => ({ p: SRV.prof.bst.p, s: SRV.prof.bst.s, e: SRV.prof.bst.e, w: SRV.prof.w, xp: SRV.prof.xp }));
    const paid = async (was, ms) => { await A.waitForFunction(n => SRV.prof.bst.p > n, was.p, { timeout: ms || 9000 }).catch(() => 0); await sleep(300); return st(); };
    const escape = () => E.evaluate(() => { const p = G.ps[0]; G.time = 12; p.alive = true; p.ug = null; p.cash = 2500; exStart(p); });
    /* a second player, on a phone */
    const C = await (await b.newContext({ viewport: { width: 812, height: 375 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })).newPage(); C.on('pageerror', e => errs.push('phone: ' + e.message)); C.on('console', m => { if (/^online/.test(m.text())) errs.push('phone ' + m.text().slice(0, 160)); });
    await C.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(1000);
    await C.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await C.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
    await C.evaluate(([n, p]) => srvSend({ ctl: 'register', name: n, pass: p }), ['dp' + Date.now().toString(36).slice(-6), crypto.randomBytes(9).toString('hex')]);
    await C.waitForFunction(() => SRV.acct && SRV.prof); const code = await A.evaluate(() => SRV.room); await C.evaluate(c => srvSend({ ctl: 'join', code: c, room: c }), code);
    await C.waitForFunction(() => SRV.room && ONL.peers[0] && ONL.peers[0].st == 'open' && SRV.lob && SRV.lob.players.length == 2, null, { timeout: 20000 });
    /* the vote: buttons in the lobby, both players press The Desert */
    for (const [q, n] of [[A, 'desk'], [C, 'phone']]) { const v = await q.evaluate(async () => { document.getElementById('onl').classList.add('on'); onlRender(); await new Promise(r => setTimeout(r, 1500)); const e = [...document.querySelectorAll('[data-o^=vote_]')], r = e.map(x => x.getBoundingClientRect()); return { n: e.map(x => x.dataset.o).join(), pics: e.every(x => x.querySelector('img') && x.querySelector('img').naturalWidth > 100), fit: r.every(b => b.width > 60 && b.right <= innerWidth + 1), wide: document.documentElement.scrollWidth <= innerWidth + 1 }; }); ok(n + ': four biome buttons with pictures, and they fit', v.n == 'vote_c,vote_k,vote_d,vote_l' && v.pics && v.fit && v.wide, v); if (SHOT) await q.screenshot({ path: SHOT + '/lob_' + n + '.png' }); await q.evaluate(() => document.querySelector('[data-o=vote_d]').click()); }
    await E.waitForFunction(() => ONL.peers.filter(p => p.vote == 'd').length == 2, null, { timeout: 5000 }); ok('both votes for The Desert arrive', true);
    const rows = [];
    for (const [z, evs] of LANDS) {
      const s0 = await st(); await E.waitForFunction(() => !ONM.active, null, { timeout: 25000 });
      await E.evaluate(new Function("DSLAND='" + z + "';")); for (const q of [A, C]) await q.evaluate(() => { const p = ONL.peers[0]; oSend(p, { t: 'vote', b: 'd' }, true); }); await sleep(300);
      await start(); await A.waitForFunction(z => G && G.kds && G.kzt == z && G.mons && G.mons.length > 20, z, { timeout: 15000 }).catch(() => {}); await C.waitForFunction(() => G && G.kds && G.mons, null, { timeout: 15000 }).catch(() => {});
      const g = await A.evaluate(() => ({ kds: G.kds, z: G.kzt, n: G.ps.length, m: (G.mons || []).length, me: ONM.me })); ok(z + ': an 8-imp Desert match starts for both players', g.kds == 1 && g.z == z && g.n == 8 && g.m > 20 && await C.evaluate(z => !!(G && G.kds && G.kzt == z), z), g);
      await E.evaluate(() => { clearInterval(window.__k); window.__k = setInterval(() => { if (!G || G.over) return; for (const p of G.ps) if (p.human) { p.hp = 100; p.inv = 1; } }, 50); /* bring creatures to the players */ for (const q of G.ps.filter(p => p.human)) for (const m of G.mons.filter(m => m.k != 'crc' && m.k != 'vin' && m.k != 'stg').sort(() => Math.random() - .5).slice(0, 5)) { const o = dsOpen(4).sort((a, b) => Math.hypot(a[0] - q.x, a[1] - q.y) - Math.hypot(b[0] - q.x, b[1] - q.y))[Math.floor(Math.random() * 12)]; if (o) { m.x = m.rx = m.px = o[0]; m.y = m.ry = m.py = o[1]; } } const q = G.ps[0], w = zNearOpen(q.x + 4, q.y); });
      await sleep(1200);
      const probe = q => q.evaluate(async () => { const ft = [], jump = {}, seen = new Map(); let l = 0, go = 1, bad0 = ONM.zbad || 0, mv = {}; const f = t => { if (l) ft.push(t - l); l = t; for (const m of G.mons || []) { if (!m.alive || !m.home) continue; const k = m.k + m.home.join(), o = seen.get(k), x = m.rx, y = m.ry; if (o) { const d = Math.hypot(x - o[0], y - o[1]); mv[m.k] = (mv[m.k] || 0) + d; if (d > 1.2 && !m.jp && !m.cg) jump[m.k] = (jump[m.k] || 0) + 1; } seen.set(k, [x, y]); } if (go) requestAnimationFrame(f); }; requestAnimationFrame(f);
        const K = KEYS[0], w = ms => new Promise(r => setTimeout(r, ms)); for (let i = 0; i < 16; i++) { const d = ['r', 'd', 'l', 'u'][i % 4]; down[K[d]] = true; await w(750); down[K[d]] = false; await w(100); } go = 0; ft.sort((a, b) => a - b); for (const k in mv) mv[k] = Math.round(mv[k]); return { fps: Math.round(ft.length / ft.reduce((a, b) => a + b, 0) * 1000), p95: Math.round(ft[Math.floor(ft.length * .95)]), max: Math.round(ft[ft.length - 1]), miss: (ONM.zbad || 0) - bad0, jump, mv, stall: ONM.stall | 0, err: SRV.err || '' }; });
      const run = [probe(A), probe(C)]; await sleep(1500); const got = [];
      for (const k of evs) { await E.evaluate(new Function("evStart('" + k + "');")); await sleep(5200); got.push(await A.evaluate(k => k == 'ss' ? !!G.zwd : k == 'qsd' ? G.qs.flat().filter(Boolean).length > 60 : k == 'ava' ? !!(G.zrock && G.zrock.f) : k == 'worm' ? !!G.worm : k == 'gas' ? G.gas.flat().some(Boolean) : k == 'wsp' ? G.wsp.flat().some(Boolean) : false, k)); if (SHOT) { await A.screenshot({ path: SHOT + '/on_' + z + '_' + k + '.png' }); await C.screenshot({ path: SHOT + '/op_' + z + '_' + k + '.png' }); } }
      const [pa, pc] = await Promise.all(run); ok(z + ': events reach the players (' + evs.join() + ')', got.every(Boolean), got);
      for (const [n, r] of [['desk', pa], ['phone', pc]]) { console.log('   ', n, JSON.stringify(r)); ok(z + ' ' + n + ': smooth, nothing lost, no creature jumps', r.p95 < 40 && r.miss == 0 && !r.stall && Object.values(r.jump).reduce((a, b) => a + b, 0) <= 2, r); }
      /* kills, bombs and escaping count for the challenges, as in the other biomes */
      const c0 = await A.evaluate(() => Object.assign({}, SRV.prof.bst)); await E.evaluate(() => { const v = G.ps.find(q => !q.human && q.alive); v.hp = 1; v.inv = 0; kill(v, G.ps[0]); }); await escape(); await sleep(2500); await E.evaluate(() => { clearInterval(window.__k); if (G) G.time = .2; });
      await A.waitForFunction(n => SRV.prof.bst.p > n, c0.p, { timeout: 15000 }).catch(() => 0); await sleep(600); const c1 = await A.evaluate(() => Object.assign({}, SRV.prof.bst));
      ok(z + ': played, survived, escaped and kills count for the challenges', c1.p == c0.p + 1 && c1.s == c0.s + 1 && c1.e == c0.e + 1 && c1.k >= c0.k + 1, [c0, c1]);
    }
    const lb = JSON.parse(fs.readFileSync(path.join(tmp, 'weekly.json'), 'utf8')); ok('the weekly board shows The Desert', lb.gold.length && lb.gold[0].b == 'd', lb.gold[0]);
    ok('no errors in the player\'s page', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', String(e).slice(0, 500)); }
  const L = fs.readFileSync(lf, 'utf8').split('\n').filter(l => /ERROR|error/.test(l)); if (L.length) { bad++; console.log('server log:', L.slice(0, 5).join('\n')); }
  try { if (b) await b.close(); } catch (e) {} srv.kill(); console.log(bad ? bad + ' FAILED' : 'all good'); process.exit(bad ? 1 : 0);
})();
