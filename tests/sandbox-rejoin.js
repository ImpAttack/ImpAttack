/* Leaving a private sandbox and coming back: the player gets a whole world and a working imp again, and nobody else's world stops, also while blasts, traps
   and other imps still point at the imp that left (once those lists could not be sent any more, and the one who came back saw a frozen or black match).
   Runs the real server with its own match engine on 127.0.0.1 and throwaway accounts.
   Needs CHROME_PATH, and server/econ.json made with: cd server && node mkecon.js
   node tests/sandbox-rejoin.js   (PHONE=1: the one who leaves is on a phone screen) */
require('./gpu.js');
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..'), PW = path.join(R, 'server/node_modules/playwright'), pw = require(PW), sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
/* the bomb is on the right mouse button: here it gets a key as well (as its second one) */
const BK = async p => { await p.evaluate(() => { KEYS[0].b2 = 'KeyB'; }); await p.keyboard.press('KeyB'); };
(async () => {
  const port = 8600 + Math.floor(Math.random() * 800), dbg = port + 1000, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'imprj-')), log = fs.openSync(path.join(tmp, 'server.log'), 'w'), hook = path.join(tmp, 'hook.js'), errs = [];
  fs.writeFileSync(hook, `const c=require(${JSON.stringify(PW)}).chromium,l=c.launch;let b;c.launch=async function(o){return b=await l.call(c,o);};
require('http').createServer((q,r)=>{let t='';q.on('data',d=>t+=d);q.on('end',async()=>{let v;try{const pg=b.contexts().flatMap(x=>x.pages()).find(x=>/dedicated=/.test(x.url()));v={v:await pg.evaluate('('+t+')()')};}catch(e){v={e:String(e)};}r.end(JSON.stringify(v));});}).listen(${dbg},'127.0.0.1');`);
  const E = async f => { const v = await (await fetch('http://127.0.0.1:' + dbg, { method: 'POST', body: String(f) })).json(); if (v.e) throw new Error('engine: ' + v.e); return v.v; };
  const srv = cp.spawn(process.execPath, ['--require', hook, 'server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, process.env, { NO_STICKS: 1, PORT: port, DATA_DIR: tmp, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] }); let b;
  try {
    await sleep(2500); b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] });
    const page = async (n, ph) => { const p = await (await b.newContext(ph ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } : { viewport: { width: 900, height: 650 } })).newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); p.on('console', m => { if (/^online|TypeError/.test(m.text())) errs.push(n + ': ' + m.text().slice(0, 200)); });
      await p.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(900); await p.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await p.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
      await p.evaluate(([n, q]) => srvSend({ ctl: 'register', name: n, pass: q }), ['rj' + crypto.randomBytes(4).toString('hex'), crypto.randomBytes(9).toString('hex')]); await p.waitForFunction(() => SRV.acct && SRV.prof); return p; };
    const [A, C] = await Promise.all([page('friend'), page('leaver', !!process.env.PHONE)]);
    await A.evaluate(() => { S.gm = 'sbx'; srvSend({ ctl: 'create' }); document.getElementById('onl').classList.add('on'); }); await A.waitForFunction(() => SRV.room && SRV.lob); const code = await A.evaluate(() => SRV.room);
    const win = () => C.evaluate(() => { document.getElementById('onl').classList.add('on'); onlRender(); }), join = async () => { await win(); await C.fill('#onroom', code.toLowerCase()); await C.click('[data-o=srvjoin]'); };
    await join(); await A.waitForFunction(() => SRV.lob.players.length == 2); await A.click('#onl [data-o=srvstart]');
    const live = p => p.waitForFunction(() => ONM.active && G && G.ps && G.ps[ONM.me] && G.ps[ONM.me].alive && G.fl && G.bombs && G.grid, null, { timeout: 15000 }).then(() => 1, () => 0); await live(A); await live(C); await sleep(2000);
    const at = p => p.evaluate(() => { const q = G && G.ps && G.ps[ONM.me]; return q ? [q.x, q.y] : null; }), eng = () => E(() => { const q = ONL.peers.find(q => q.st == 'open' && q.slot == 1), p = G && G.ps[1]; return q && p && p.human ? [p.x, p.y, G.bombs.some(b => b.o === p) ? 'bomb' : ''] : null; });
    for (const how of ['Leave game, then Join the sandbox', 'Leave room, then the code', 'Leave game, Leave room, then the code']) {
      /* what the leaver's imp leaves behind: a blast, a mine and other imps that still point at it, and it at them */
      await E(() => { const p = G.ps[1], o = G.ps[0]; p.tby = o; o.tby = p; p.tq = { q: p }; G.fl.push({ x: 24, y: 24, t: 30, o: p, d: 0 }); G.mines.push({ x: 26, y: 24, o: p, t: 60, k: 'test', r: 0 }); return 1; });
      if (how[6] == 'g') { await C.evaluate(() => pauseOpen()); await C.click('#pzl'); await C.click('#pzl'); await sleep(500); } if (!/Join/.test(how)) await C.evaluate(() => onlAct('leave')); await sleep(900);
      ok(how + ': the friend sees them go', await A.waitForFunction(() => !G.ps[1].human, null, { timeout: 4000 }).then(() => 1, () => 0), await at(A)); errs.length = 0;
      if (/Join/.test(how)) { await win(); await C.click('[data-o=sbjoin]'); } else await join();
      ok(how + ': the whole world is back', await live(C), await C.evaluate(() => ({ act: ONM.active, G: !!G, no: G ? ['fl', 'mines', 'bombs', 'ps'].filter(k => !G[k]) : 0 }))); await sleep(700);
      const p0 = await eng(), q0 = await C.evaluate(() => ONM.maxQ); await C.keyboard.down('KeyD'); await sleep(600); await C.keyboard.up('KeyD'); await BK(C); await sleep(700); const p1 = await eng(), c1 = await at(C), a1 = await A.evaluate(() => [G.ps[1].x, G.ps[1].y, G.ps[1].human]);
      ok(how + ': walking and dropping a bomb with its key work', p0 && p1 && p1[0] > p0[0] && p1[2] == 'bomb' && c1 && c1[0] == p1[0], [p0, p1, c1]); ok(how + ': the friend sees them walk, and updates go on', p1 && a1[0] == p1[0] && a1[2] && await C.evaluate(() => ONM.maxQ) > q0 + 20, [a1, p1]);
      const rf = await E(() => { const lost = onmPackKeys().map(q => q[0]); return [G.fl.every(f => !f.o || G.ps.includes(f.o)), G.mines.every(f => !f.o || G.ps.includes(f.o)), lost.includes('ps') && lost.includes('fl') && lost.includes('mines')]; }); ok(how + ': all that was left behind belongs to an imp in the match', rf.every(Boolean), rf);
      await E(() => { G.fl = []; G.mines = []; return 1; }); ok(how + ': no errors', !errs.length, errs.slice(0, 3));
    }
    /* an imp that is not in the match any more is sent as a mark, never whole */
    const gone = await E(() => { const o = Object.assign({}, G.ps[1]); o.me = o; G.fl.push({ x: 1, y: 1, t: 1, o, d: 0 }); const s = (onmPackKeys().find(q => q[0] == 'fl') || [])[1]; G.fl = []; return s; }); ok('an imp that is gone does not stop a list from being sent', /"o":\{"\$p":1\}/.test(gone || ''), gone);
  } catch (e) { ok('ran to the end', false, String(e.message || e).slice(0, 500)); } finally { if (b) await b.close(); srv.kill(); }
  console.log(bad ? bad + ' FAILED' : 'all good'); process.exit(bad ? 1 : 0);
})();
