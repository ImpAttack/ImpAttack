/* Public lobby: a vote for any biome shortens the timer once everyone voted, and leaving goes back to the main menu.
   Runs the real server with its own match engine on 127.0.0.1 and a throwaway account.
   Needs CHROME_PATH, and server/econ.json made with: cd server && node mkecon.js
   node tests/lobby.js   (PHONE=1 for a phone screen, SHOT=<folder> for pictures) */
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
    const A = await b.newPage(process.env.PHONE ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : {}); const errs = []; A.on('console', m => { if (/^online/.test(m.text())) errs.push(m.text().slice(0, 160)); }); A.on('pageerror', e => errs.push(e.message));
    await A.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(1000);
    await A.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await A.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
    await A.evaluate(([n, p]) => srvSend({ ctl: 'register', name: n, pass: p }), ['mp' + Date.now().toString(36).slice(-6), crypto.randomBytes(9).toString('hex')]);
    await A.waitForFunction(() => SRV.acct && SRV.prof);
    const left = () => E.evaluate(() => DLB.until ? DLB.until - Date.now() : 0), click = s => A.evaluate(q => { const b = document.querySelector('#onl ' + q); if (!b) throw new Error('no button ' + q); b.click(); }, s);
    const enter = async pub => { await A.evaluate(p => { srvSend({ ctl: 'create', pub: p }); document.getElementById('onl').classList.add('on'); }, pub); await A.waitForFunction(() => SRV.room && ONL.peers[0] && ONL.peers[0].st == 'open' && SRV.lob);
      await E.waitForFunction(() => !ONM.active && ONL.peers.some(p => p.st == 'open' && p.prof), null, { timeout: 15000 }); };
    const open = () => A.evaluate(() => document.getElementById('onl').classList.contains('on'));
    for (const [k, nm] of [['c', 'Caves'], ['k', 'Kingdom'], ['d', 'Desert']]) {
      await enter(true); await sleep(500); const t0 = await left(); await click('[data-o=vote_' + k + ']'); await sleep(900); const t1 = await left(), said = await A.evaluate(() => !!SRV.lob.allv);
      ok('a vote for the ' + nm + ' shortens the timer', t0 > 10000 && t1 > 0 && t1 <= 5000 && said, [t0, t1, said]);
      if (k == 'd' && said) { await E.waitForFunction(() => ONM.active, null, { timeout: 15000 }); ok('the match starts in the Desert', await E.evaluate(() => S.bio) == 'd'); await A.waitForFunction(() => ONM.active); await A.evaluate(() => onlAct('leave')); }
      else await click('.pl-ft [data-o=leave]');
      await sleep(1200); const v = await A.evaluate(() => ({ on: document.getElementById('onl').classList.contains('on'), room: SRV.room, menu: !document.getElementById('menu').classList.contains('hide') }));
      ok('leaving the public ' + (k == 'd' ? 'match' : 'lobby') + ' goes to the main menu, no Multiplayer window', !v.on && !v.room && v.menu, v);
      if (process.env.SHOT) await A.screenshot({ path: path.join(process.env.SHOT, 'left-' + k + (process.env.PHONE ? '-phone' : '') + '.png') });
    }
    await enter(true); await sleep(400); await click('#onleave'); await sleep(800); ok('the Leave button at the top does the same', !(await open()), 1);
    /* two players: the timer waits for both, and a mixed vote counts */
    await enter(true); await E.evaluate(() => { const p = ONL.peers.find(q => q.prof); ONL.peers.push({ n: 77, st: 'open', prof: JSON.parse(JSON.stringify(p.prof)), vote: '', u: null, r: null }); dedLob(); });
    await click('[data-o=vote_d]'); await sleep(700); const w1 = await left(); await E.evaluate(() => { ONL.peers.find(q => q.n == 77).vote = 'k'; dedLob(); }); const w2 = await left();
    ok('the timer waits until everyone voted, then shortens', w1 > 6000 && w2 > 0 && w2 <= 5000, [w1, w2]); await E.evaluate(() => { ONL.peers.splice(ONL.peers.findIndex(q => q.n == 77), 1); }); await click('.pl-ft [data-o=leave]'); await sleep(800);
    /* nobody votes: when the timer is up the match starts by itself, in a land picked at random */
    await enter(true); await sleep(500); const nv = await E.evaluate(() => { const v = ONL.peers.filter(q => q.prof).map(q => q.vote || ''); if (Date.now() + 1500 < DLB.until) { DLB.base = Date.now() + 1500; dedLob(); } return v; });
    await E.waitForFunction(() => ONM.active && G, null, { timeout: 20000 }); const nb = await E.evaluate(() => ({ bio: S.bio, n: G.ps.length, bots: G.ps.filter(p => !p.human).map(p => ({ m: G.dist.filter(d => d.o === p && MERCD[d.k]).length, a: G.dist.filter(d => d.o === p && d.k == 'armoury').length, lo: p.blo ? p.blo.length : 0 })) }));
    ok('nobody voted: the match starts anyway, in a random land', nv.every(v => !v) && 'ckdl'.includes(nb.bio), [nv, nb.bio]);
    ok('every bot has one mercenary, an Armoury and two loadouts', nb.bots.length > 0 && nb.bots.every(q => q.m == 1 && q.a == 1 && q.lo == 2), nb.bots);
    await A.waitForFunction(() => ONM.active && G); ok('a public match shows no room code', await A.evaluate(() => { pauseOpen(); const r = !document.querySelector('.pzcode'); pauseClose(); return r; })); await A.evaluate(() => onlAct('leave')); await sleep(1500);
    /* a private match: the pause menu shows its code */
    await enter(false); await sleep(400); const code = await A.evaluate(() => SRV.room); await A.evaluate(() => { const b = document.querySelector('#onl [data-o=sstart]') || [...document.querySelectorAll('#onl button')].find(q => /start/i.test(q.textContent)); b.click(); }); await A.waitForFunction(() => ONM.active && G, null, { timeout: 20000 });
    const pc = await A.evaluate(() => { pauseOpen(); const e = document.querySelector('.pzcode b'); return e && e.textContent; }); if (process.env.SHOT) { await sleep(300); await A.screenshot({ path: path.join(process.env.SHOT, 'code' + (process.env.PHONE ? '-phone' : '') + '.png') }); }
    ok('the pause menu of a private match shows the room code', pc && pc == code, [pc, code]); await A.evaluate(() => { pauseClose(); onlAct('leave'); }); await sleep(1500);
    /* a private room keeps its window, so another room can be picked */
    await enter(false); await sleep(400); await click('#onleave'); await sleep(800); ok('leaving a private room still shows the Multiplayer window', await open(), 0);
    ok('no errors in the player\'s page', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', String(e).slice(0, 500)); }
  const L = fs.readFileSync(lf, 'utf8').split('\n').filter(l => /ERROR|error/.test(l)); if (L.length) { bad++; console.log('server log:', L.slice(0, 5).join('\n')); }
  try { if (b) await b.close(); } catch (e) {} srv.kill(); console.log(bad ? bad + ' FAILED' : 'all good'); process.exit(bad ? 1 : 0);
})();
