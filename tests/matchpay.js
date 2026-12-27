/* Every public match in a room must pay and count, also after an earlier one in which the player was out for good and paid early.
   Runs the real server with its own match engine on 127.0.0.1 and a throwaway account.
   Needs CHROME_PATH, and server/econ.json made with: cd server && node mkecon.js
   node tests/matchpay.js */
require('./gpu.js');
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright')), sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const port = 8600 + Math.floor(Math.random() * 800), dbg = port + 1000, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'impmp-')), lf = path.join(tmp, 'server.log'), log = fs.openSync(lf, 'w');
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
    const A = await b.newPage(); const errs = []; A.on('console', m => { if (/^online/.test(m.text())) errs.push(m.text().slice(0, 160)); }); A.on('pageerror', e => errs.push(e.message));
    await A.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(1000);
    await A.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await A.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
    await A.evaluate(([n, p]) => srvSend({ ctl: 'register', name: n, pass: p }), ['mp' + Date.now().toString(36).slice(-6), crypto.randomBytes(9).toString('hex')]);
    await A.waitForFunction(() => SRV.acct && SRV.prof);
    await A.evaluate(() => srvSend({ ctl: 'create', pub: true })); await A.waitForFunction(() => SRV.room && ONL.peers[0] && ONL.peers[0].st == 'open');
    await E.waitForFunction(() => !ONM.active && ONL.peers.some(p => p.st == 'open' && p.prof), null, { timeout: 15000 });
    const start = async () => { await E.waitForFunction(() => !ONM.active, null, { timeout: 20000 }); await sleep(400); await A.evaluate(() => oSend(ONL.peers[0], { t: 'sstart', n: 4, o: srvOpts() }, true)); await E.waitForFunction(() => !!(ONM.active && G && G.ps && G.ps[0].human), null, { timeout: 20000 }); await sleep(500); };
    const st = () => A.evaluate(() => ({ p: SRV.prof.bst.p, s: SRV.prof.bst.s, e: SRV.prof.bst.e, w: SRV.prof.w, xp: SRV.prof.xp }));
    const paid = async (was, ms) => { await A.waitForFunction(n => SRV.prof.bst.p > n, was.p, { timeout: ms || 9000 }).catch(() => 0); await sleep(300); return st(); };
    const escape = () => E.evaluate(() => { const p = G.ps[0]; G.time = 12; p.alive = true; p.ug = null; p.cash = 2500; exStart(p); });
    const s0 = await st();
    /* match 1: out for good (paid at once), the others play on, then time runs out. */
    await start(); await sleep(1200);
    /* the same as a late update on the player's page: linked imps, and a field older than the one it has */
    const late = await A.evaluate(() => { const o = G.ps.map(p => Object.assign({}, p)); try { ONM.kq.zzL = 1e9; G.zzL = [{ o: G.ps[1] }]; G.ps[1].zzT = G.ps[2]; G.ps[2].zzT = G.ps[1]; onmApply({ q: ONM.maxQ, d: { zzL: [{ o: { $p: 1 } }], zzN: [{ o: { $p: 2 }, l: [{ $p: 1 }] }] } }); return G.zzL[0].o === G.ps[1] && G.zzN[0].o === G.ps[2] && G.zzN[0].l[0] === G.ps[1] ? '' : 'wrong links'; } catch (e) { return String(e); } finally { delete G.zzL; delete G.zzN; } });
    ok('a late update with imps that point at each other is taken', !late, late);
    await E.evaluate(() => { const p = G.ps[0]; p.cash = 1000; p.alive = false; p.rt = 0; p.rl = 0; });
    const s1 = await paid(s0); ok('out for good: counts as played, not as survived', s1.p == s0.p + 1 && s1.s == s0.s, [s0, s1]); ok('out for good: half the gold is paid', s1.w == s0.w + 500, [s0, s1]);
    await E.evaluate(() => { if (G) G.time = .2; }); await sleep(2500); const s1b = await st(); ok('the same match is not counted twice', s1b.p == s1.p && s1b.w == s1.w, [s1, s1b]);
    /* match 2, same room: escape */
    await start(); await escape(); const s2 = await paid(s1b);
    ok('next match in the room, escaped: Survivor goes up', s2.s == s1b.s + 1 && s2.p == s1b.p + 1, [s1b, s2]); ok('Clean Getaway goes up', s2.e == s1b.e + 1, [s1b, s2]); ok('its gold and XP are paid', s2.w >= s1b.w + 2500 && s2.xp > s1b.xp, [s1b, s2]);
    /* match 3: alive when the time runs out */
    await start(); await E.evaluate(() => { G.ps[0].cash = 700; G.ps[0].alive = true; G.ps[0].inv = 9; G.time = .3; }); const s3 = await paid(s2); ok('alive at the end: Survivor goes up', s3.s == s2.s + 1, [s2, s3]);
    /* match 4: escape and leave the room straight away */
    await start(); await escape(); await sleep(2100); await A.evaluate(() => srvSend({ ctl: 'leave' })); await sleep(2500);
    const s4 = await A.evaluate(() => new Promise(r => { SRV.rx = 0; srvSend({ ctl: 'look', ch: SRV.prof.ch, colr: SRV.prof.colr }); setTimeout(() => r({ p: SRV.prof.bst.p, s: SRV.prof.bst.s, w: SRV.prof.w }), 1500); }));
    ok('escaped and left before the results: still counted', s4.s == s3.s + 1 && s4.p == s3.p + 1, [s3, s4]);
    ok('no errors in the player\'s page', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', String(e).slice(0, 500)); }
  const L = fs.readFileSync(lf, 'utf8').split('\n').filter(l => /ERROR|error/.test(l)); if (L.length) { bad++; console.log('server log:', L.slice(0, 5).join('\n')); }
  try { if (b) await b.close(); } catch (e) {} srv.kill(); console.log(bad ? bad + ' FAILED' : 'all good'); process.exit(bad ? 1 : 0);
})();
