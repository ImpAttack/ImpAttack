/* A signed-in player's campaign: the level runs on a real local server and this page only shows it.
   Checks that the boss track starts with the fight (not when a normal track happens to end), and that the campaign map opens at the level last played, also after a secret level, after a reload and on a new device.
   Needs CHROME_PATH, and server/econ.json made with: cd server && node mkecon.js
   node tests/campaign-page.js [level ...]     PHONE=1 for a phone */
require('./flat.js');
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const LV = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [30, 60, 1033], PH = !!process.env.PHONE;
const R = path.join(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright')), sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const port = 8600 + Math.floor(Math.random() * 800), dbg = port + 1000, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'imptc-')), log = fs.openSync(path.join(tmp, 'server.log'), 'w'), hook = path.join(tmp, 'hook.js');
  /* open the engine's browser to this test and every level to its throwaway account, without touching the server's code */
  fs.writeFileSync(hook, `const c=require(${JSON.stringify(path.join(R, 'server/node_modules/playwright'))}).chromium,l=c.launch;let b;c.launch=async function(o){return b=await l.call(c,o);};
const A=require(${JSON.stringify(path.join(R, 'server/accounts.js'))});A.campOk=()=>true;
require('http').createServer((q,r)=>{let t='';q.on('data',d=>t+=d);q.on('end',async()=>{let v;try{const L=b.contexts().flatMap(x=>x.pages()).filter(x=>/dedicated=/.test(x.url()));v={v:await L[L.length-1].evaluate('('+t+')()')};}catch(e){v={e:String(e)};}r.end(JSON.stringify(v));});}).listen(${dbg},'127.0.0.1');`);
  const E = async f => { const v = await (await fetch('http://127.0.0.1:' + dbg, { method: 'POST', body: String(f) })).json(); if (v.e) throw new Error('engine: ' + v.e); return v.v; };
  const srv = cp.spawn(process.execPath, ['--require', hook, 'server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, process.env, { PORT: port, DATA_DIR: tmp, START_CASH: 5000, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] }); let b; let errs = [];
  try {
    await sleep(2500); b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] });
    const p = await (await b.newContext(PH ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1200, height: 760 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/^online|^tp ground/.test(m.text())) errs.push(m.text().slice(0, 250)); });
    await p.addInitScript(() => localStorage.setItem('impCam3', '0')); await p.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(900); await p.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await p.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
    await p.evaluate(([n, q]) => srvSend({ ctl: 'register', name: n, pass: q }), ['tc' + Date.now().toString(36).slice(-7), crypto.randomBytes(9).toString('hex')]); await p.waitForFunction(() => SRV.acct && SRV.prof);
    let far = Math.max(74, ...LV.filter(l => l < 900).map(l => l - 1)); /* how far this account has come, as the page believes it (a fresh profile from the server can replace it at any time) */
    const prog = () => p.evaluate(n => { const o = SRV.prof; o.camp = { done: {}, sf: { 33: 1 } }; for (let i = 1; i <= n; i++) o.camp.done[i] = 1; campMirror(); }, far), map = async () => { await prog(); await p.evaluate(() => document.getElementById('campb').click()); await sleep(500); const v = await p.evaluate(() => { const sc = document.getElementById('campscroll'), b = sc.getBoundingClientRect(), m = b.top + sc.clientHeight / 2; let n = 0, d = 1e9; for (const e of sc.querySelectorAll('.nd')) { const a = e.getBoundingClientRect(), k = Math.abs(a.top + a.height / 2 - m); if (k < d) { d = k; n = +e.dataset.l; } } return { on: document.getElementById('camp').className, mid: n, off: Math.round(d) }; }); await p.evaluate(() => document.getElementById('campx').click()); return v; };
    for (const lv of LV) {
      /* the account may play anything here: the map's own locks are opened, then the page's own start is used, as a tap on the map does */
      await prog(); await p.evaluate(lv => startCampaign(lv), lv);
      await p.waitForFunction(lv => ONM.guest && G && G.camp === lv && G.ps && G.ps[0], lv, { timeout: 40000 });
      if (lv < 1000) {
        const t = await p.evaluate(() => ({ src: MUS && MUS.src.split('/').pop(), on: !!MUS && !MUS.paused })); ok(lv + ': a normal track before the fight', t.on && !/boss/.test(t.src), t);
        await E(() => { clearInterval(window.__k); window.__log = { t: 0 }; window.__k = setInterval(() => { if (!G || G.over) return; const q = G.ps[0]; q.hp = 100; q.alive = true; if (G.hold) { if (!(G.hold.wait > 0)) clrHold(); window.__log.last = performance.now(); } else if (G.camp == 30 && !G.cp.kf && G.cp.t0 && !(G.cp.q && G.cp.q.length)) { q.x = q.rx = q.px = 16; q.y = q.ry = q.py = 21; } else if (G.camp >= 80 && G.camp <= 100 && !G.cp.kf && G.cp.t0 && !(G.cp.q && G.cp.q.length)) { q.y = q.ry = q.py = G.camp >= 95 ? 33 : 30; } if (G.bfm && !window.__log.f) window.__log.f = performance.now(); }, 40); return 1; });
        let early = 0, t0 = Date.now(), v; while (Date.now() - t0 < 50000) { v = await p.evaluate(() => ({ boss: !!MUS && /boss/.test(MUS.src), f: !!(G && G.bfm), hold: !!(G && G.hold), bub: !!(G && G.bub) })); if (v.boss) { if (!v.f) early = 1; break; } await sleep(60); }
        await sleep(1200); const w = await p.evaluate(() => ({ boss: /boss/.test(MUS.src), on: !MUS.paused, at: +MUS.currentTime.toFixed(1) })), e = await E(() => window.__log); ok(lv + ': the boss track starts when the fight begins', v.boss && !early && w.boss && w.on && w.at > .3 && e.f - e.last < 1000, [v, w, e]); await E(() => { clearInterval(window.__k); return 1; });
      } else await sleep(800);
      await p.evaluate(() => { srvSend({ ctl: 'leave' }); srvToLobby(); G = null; cv.style.display = 'none'; showMenu(''); }); await sleep(1500);
      const want = lv > 1000 ? lv - 1000 : lv, m = await map(); ok(lv + ': the map opens at ' + want, m.on === 'on' && m.mid === want && m.off < 60, m);
    }
    await p.reload(); await sleep(2500); await p.waitForFunction(() => SRV.acct && SRV.prof, null, { timeout: 20000 }); const last = LV[LV.length - 1];
    let m = await map(); ok('after a reload: the same place', m.mid === (last > 1000 ? last - 1000 : last), m);
    await p.evaluate(() => localStorage.removeItem('ia_clast')); far = 22; m = await map(); ok('a new device: the next level to beat', m.mid === 23, m);
    await p.evaluate(() => localStorage.setItem('ia_clast', 40)); m = await map(); ok('another account that has not got that far: its own next level', m.mid === 23, m);
    ok('no page errors', !errs.length, [...new Set(errs)].slice(0, 4));
  } catch (e) { ok('the test ran to the end', false, String(e.message || e).slice(0, 400)); }
  if (b) await b.close(); srv.kill(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
