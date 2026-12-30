/* Effects must not pile up: smoke fades by the clock and never stays on the match server or on a player's page, and the treasure pictures of the menus are there.   node tests/effects.js   (needs CHROME_PATH and server/econ.json: cd server && node mkecon.js) */
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright')), D = require('./driver.js'), sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, JSON.stringify(v)); };
(async () => {
  const port = 8600 + Math.floor(Math.random() * 800), dbg = port + 1000, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'impfx-')), log = fs.openSync(path.join(tmp, 'server.log'), 'w'), hook = path.join(tmp, 'hook.js');
  fs.writeFileSync(hook, `const c=require(${JSON.stringify(path.join(R, 'server/node_modules/playwright'))}).chromium,l=c.launch;let b;c.launch=async function(o){return b=await l.call(c,o);};
require('http').createServer((q,r)=>{let t='';q.on('data',d=>t+=d);q.on('end',async()=>{let v;try{const pg=b.contexts().flatMap(x=>x.pages()).find(x=>/dedicated=/.test(x.url()));v={v:await pg.evaluate('('+t+')()')};}catch(e){v={e:String(e)};}r.end(JSON.stringify(v));});}).listen(${dbg},'127.0.0.1');`);
  const E = async f => { const v = await (await fetch('http://127.0.0.1:' + dbg, { method: 'POST', body: String(f) })).json(); if (v.e) throw new Error('engine: ' + v.e); return v.v; };
  const srv = cp.spawn(process.execPath, ['--require', hook, 'server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, process.env, { NO_STICKS: 1, PORT: port, DATA_DIR: tmp, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] });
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
      ...[['desktop', { viewport: { width: 1100, height: 760 } }], ['phone', { viewport: { width: 812, height: 375 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]].map(async ([nm, o]) => {
        const p = await (await b.newContext(o)).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await D.open(p, base + '?nogate=1');
        const v = await p.evaluate(async () => { window.DSLAND = 'des'; S.bio = 'd'; S.fog = 0; S.kseen = {}; for (const k in MON) S.kseen[k] = 1; paused = false; newGame(8, 1); document.getElementById('menu').classList.add('hide'); cv.style.display = ''; resizeView(); G.evPlan = []; G.subPlan = []; paused = true;
          const P = G.ps[0], w = ms => new Promise(r => setTimeout(r, ms)), o = {};
          /* 8 frames a second, as on a struggling phone: the smoke is gone in the same time */
          for (let i = 0; i < 200 && !(window.TP && TP.on && TP.g === G); i++) { draw(); await new Promise(r => setTimeout(r, 50)); } G.smk = []; follow(true); draw(); smokePuff(P.x, P.y, 1.5); const _u = update; update = () => {}; paused = false; await new Promise(r => { const t0 = performance.now(), _d = draw; draw = () => {}; (async () => { while (performance.now() - t0 < 2400) { _d(); await w(125); } o.slow = G.smk.length; draw = _d; update = _u; paused = true; r(); })(); });
          o.icons = (await Promise.all([TRI[25], TRI[50], TRI[75], TRI[100], miniIcon('chest')].map(u => fetch(u).then(r => r.ok)))).every(Boolean); return o; });
        ok(nm + ': smoke is gone in 2.4 s even at 8 frames a second', v.slow == 0, v.slow);
        ok(nm + ': no page errors', !errs.length, errs.slice(0, 2));
      })]);
  } catch (e) { bad++; console.log('FAIL', e.message.slice(0, 300)); }
  if (b) await b.close(); srv.kill(); await sleep(300); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
