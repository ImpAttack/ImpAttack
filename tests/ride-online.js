/* Levels 5, 6 and 9 for a signed-in player: the cart ride runs on a real local server and the page only draws it. Is it smooth, does a key duck, are the eggs and the kegs there?
   node tests/ride-online.js [PHONE=1]   SHOT=<folder> saves pictures. Needs server/econ.json: cd server && node mkecon.js */
require('./gpu.js');
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const PH = !!process.env.PHONE, SHOT = process.env.SHOT;
const R = path.join(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright')), sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const port = 8600 + Math.floor(Math.random() * 800), dbg = port + 1000, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'imptc-')), log = fs.openSync(path.join(tmp, 'server.log'), 'w'), hook = path.join(tmp, 'hook.js');
  /* open the engine's browser to this test and every level to its throwaway account, without touching the server's code */
  fs.writeFileSync(hook, `const c=require(${JSON.stringify(path.join(R, 'server/node_modules/playwright'))}).chromium,l=c.launch;let b;c.launch=async function(o){return b=await l.call(c,o);};
const A=require(${JSON.stringify(path.join(R, 'server/accounts.js'))});A.campOk=()=>true;
require('http').createServer((q,r)=>{let t='';q.on('data',d=>t+=d);q.on('end',async()=>{let v;try{const L=b.contexts().flatMap(x=>x.pages()).filter(x=>/dedicated=/.test(x.url()));v={v:await L[L.length-1].evaluate('('+t+')()')};}catch(e){v={e:String(e)};}r.end(JSON.stringify(v));});}).listen(${dbg},'127.0.0.1');`);
  const E = async f => { const v = await (await fetch('http://127.0.0.1:' + dbg, { method: 'POST', body: String(f) })).json(); if (v.e) throw new Error('engine: ' + v.e); return v.v; };
  const srv = cp.spawn(process.execPath, ['--require', hook, 'server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, process.env, { NO_STICKS: 1, PORT: port, DATA_DIR: tmp, START_CASH: 5000, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] }); let b; let errs = [];
  try {
    await sleep(2500); b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] });
    const p = await (await b.newContext(PH ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1200, height: 760 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/^online|^tp ground/.test(m.text())) errs.push(m.text().slice(0, 250)); });
    await p.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(900); await p.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await p.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
    await p.evaluate(([n, q]) => srvSend({ ctl: 'register', name: n, pass: q }), ['tc' + Date.now().toString(36).slice(-7), crypto.randomBytes(9).toString('hex')]); await p.waitForFunction(() => SRV.acct && SRV.prof); await p.waitForFunction(() => window.TP && TP.start);
    const go = async lv => { await p.evaluate(lv => srvSend({ ctl: 'camp', lv }), lv); await p.waitForFunction(lv => ONM.guest && G && G.camp === lv && G.ps && G.ps[0], lv, { timeout: 30000 }); await sleep(1200); await E(() => { clearInterval(window.__k); window.__k = setInterval(() => { if (!G || G.over) return; if (G.hold) clrHold(); if (G.cp && G.cp.tq) G.cp.tq.length = 0; }, 40); return 1; }); await sleep(900); };
    const leave = async () => { await E(() => { clearInterval(window.__k); return 1; }); await p.evaluate(() => { srvSend({ ctl: 'leave' }); srvToLobby(); G = null; showMenu(''); }); await sleep(1500); };
    await go(6); await E(() => { const q = G.ps[0]; q.x = q.px = q.rx = 8; q.y = q.py = q.ry = 15; G.mons = []; return 1; });
    await p.evaluate(() => { window.RS = []; const f = () => { if (G && G.ps && G.ps[0]) { const q = G.ps[0], c = G.zmc && G.zmc[0]; RS.push([performance.now(), q.rx, q.ry, q.crt ? 1 : 0, q.crt ? q.crt.dk : 0, c ? c.x + c.dx * c.u * (c.st === 1 ? 1 : 0) : 0]); } if (RS.length < 900) requestAnimationFrame(f); }; f(); });
    await sleep(1500); if (SHOT) await p.screenshot({ path: SHOT + '/ride.png' });
    if (PH) await p.evaluate(() => { down[KEYS[0].d] = true; }); else await p.keyboard.down('KeyS'); await sleep(350); const dk = await E(() => G.ps[0].crt && G.ps[0].crt.dk); if (PH) await p.evaluate(() => { down[KEYS[0].d] = false; }); else await p.keyboard.up('KeyS'); await sleep(1500);
    const r = await p.evaluate(() => { const a = RS.filter(q => q[3]); let mx = 0, back = 0, gap = 0; for (let i = 1; i < a.length; i++) { const d = a[i][1] - a[i - 1][1]; mx = Math.max(mx, d); if (d < -.05) back++; gap = Math.max(gap, Math.abs(a[i][1] - a[i][5])); } return { n: a.length, from: a[0] && a[0][1], to: a.length && a[a.length - 1][1], mx, back, gap }; });
    ok('the page sees the ride: it moves along, never back, and stays in the cart', r.n > 60 && r.to - r.from > 5 && r.mx < 1.2 && !r.back && r.gap < .9, r); ok('a direction key ducks, on the server', dk > 0, dk); console.log('  ', JSON.stringify(r)); ok('nothing fails', !errs.length, [...new Set(errs)]); await leave();
    errs = []; await go(5); await E(() => { const m = c5Mum(), q = G.ps[0]; q.x = q.px = q.rx = 15; q.y = q.py = q.ry = 13; q.inv = 99; m.sleep = 0; G.cp.awake = 1; m.q = 3; m.qt = 99; for (let i = 0; i < 3; i++) c5Egg(m); return 1; }); await sleep(900); const g = await p.evaluate(() => [G.bombs.filter(b => b.egg).length, !!G.mons.find(m => m.brood), TP.warned && TP.warned.gfx]); if (SHOT) await p.screenshot({ path: SHOT + '/brood.png' }); ok('the Brood Mother and her eggs are there', g[0] === 3 && g[1] && !g[2], g); ok('nothing fails', !errs.length, [...new Set(errs)]); await leave();
    errs = []; await go(9); const k = await p.evaluate(() => [G.krg && G.krg.length, G.zmc && G.zmc.length]); ok('the kegs are there', k[0] === 14 && k[1] === 1, k); ok('nothing fails', !errs.length, [...new Set(errs)]);
  } catch (e) { ok('the test ran to the end', false, String(e.message || e).slice(0, 400)); }
  if (b) await b.close(); srv.kill(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
