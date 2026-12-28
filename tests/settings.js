/* Settings: the copy on the account (only known names and values in range get in), the same keys on a second device, a phone's own zoom, two accounts on one device,
   and the tips switch: in the settings, in the pause menu, and in a campaign level that runs on the server.
   First: cd server && node mkecon.js     Then: node tests/settings.js   (SHOT=<folder>)   Needs CHROME_PATH */
require('./gpu.js');
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..'), sleep = ms => new Promise(r => setTimeout(r, ms)), pass = () => crypto.randomBytes(9).toString('hex');
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
async function rules() {
  process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ia-set-')); const A = require('../server/accounts.js'), id = (await A.register('st_' + Date.now() % 1e5, pass())).id, P = () => A.profile(id).set;
  ok('a new account has no copy yet', P() === undefined, P());
  A.setSettings(id, { vol: { m: .5, mu: 9, fx: 'x' }, view: { tips: 0, junk: 5 }, keys: [{ u: 'KeyI', b: '<b>', '__proto__': 'KeyA', z: 'N3u' }], pad: { on: 1, dz: .3, map: { b: 3, s: 999 } }, p: { zoom: .9, mode: 'evil' }, d: { zoom: .5, mode: 'fill' }, more: 'x'.repeat(9999) });
  const s = P(); ok('only known names and good values are kept', JSON.stringify(s) == '{"vol":{"m":0.5,"mu":2},"view":{"tips":0},"pad":{"on":1,"dz":0.3,"map":{"b":3}},"keys":[{"u":"KeyI"}],"p":{"zoom":0.9},"d":{"zoom":0.5,"mode":"fill"}}', s);
  for (const x of [null, 5, 'x', [], undefined]) A.setSettings(id, x); ok('rubbish changes nothing', JSON.stringify(P()) == JSON.stringify(s));
}
(async () => {
  await rules();
  const pw = require(path.join(R, 'server/node_modules/playwright')), port = 8600 + Math.floor(Math.random() * 800), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'setmp-')), lf = path.join(tmp, 'server.log'), log = fs.openSync(lf, 'w');
  const dbg = port + 1000, hook = path.join(tmp, 'hook.js'); /* looks into the pages the server plays its rooms on */
  fs.writeFileSync(hook, `const c=require(${JSON.stringify(path.join(R, 'server/node_modules/playwright'))}).chromium,l=c.launch;let b;c.launch=async function(o){return b=await l.call(c,o);};
require('http').createServer((q,r)=>{let t='';q.on('data',d=>t+=d);q.on('end',async()=>{let v=[];try{for(const x of b.contexts().flatMap(x=>x.pages()).filter(x=>/dedicated=/.test(x.url())))try{v.push(await x.evaluate('(()=>{if(typeof G=="undefined"||!G||!G.camp)return[null,null];return('+t+')();})()'));}catch(e){}}catch(e){}r.end(JSON.stringify(v));});}).listen(${dbg},'127.0.0.1');`);
  const E = async f => (await fetch('http://127.0.0.1:' + dbg, { method: 'POST', body: String(f) })).json();
  const srv = cp.spawn(process.execPath, ['--require', hook, 'server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, process.env, { NO_STICKS: 1, PORT: port, DATA_DIR: tmp, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] }); let b;
  try {
    await sleep(2500); b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] }); const errs = [], pwd = pass();
    const open = async ph => { const c = await b.newContext(ph ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 800 } }), p = await c.newPage(); p.on('pageerror', e => errs.push(String(e.message)));
      await p.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(900); await p.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await p.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1); return p; };
    const sign = async (p, how, n, w) => { await p.evaluate(() => { if (!SRV.ws || SRV.ws.readyState != 1) srvConnect(null); }); /* one place at a time: signing in elsewhere hangs up */ await p.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1); await p.evaluate(([h, n, w]) => srvSend({ ctl: h, name: n, pass: w }), [how, n, w]); await p.waitForFunction(() => SRV.acct && SRV.prof && SETA == SRV.acct, null, { timeout: 9000 }).catch(async e => { throw new Error(how + " failed: " + await p.evaluate(() => JSON.stringify([SRV.err, SRV.acct, !!SRV.prof, SRV.ws && SRV.ws.readyState]))); }); await sleep(200); };
    const out = async p => { await p.evaluate(() => { if (SRV.ws) srvSend({ ctl: 'logout', token: srvTok() }); localStorage.removeItem('impTok'); SRV.acct = null; SRV.prof = null; }); await sleep(300); };
    const look = p => p.evaluate(() => ({ b: KEYS[0].b, pad: S.pad.map.b, mu: S.vol.mu, tips: tipsOn(), zoom: S.view.zoom, lh: S.view.lh }));
    const n1 = 'sa' + Date.now().toString(36).slice(-6), n2 = 'sb' + Date.now().toString(36).slice(-6);
    const A = await open(0); await sign(A, 'register', n1, pwd);
    await A.evaluate(() => { document.getElementById('optb').click(); }); ok('the settings have a tips switch, on at first', await A.evaluate(() => { const e = optEl.querySelector('[data-o="tips"]'); return e && e.checked && tipsOn(); }));
    if (process.env.SHOT) { await A.evaluate(() => optEl.querySelector('[data-o="tips"]').scrollIntoView({ block: 'center' })); await A.screenshot({ path: path.join(process.env.SHOT, 'set-options.png') }); }
    await A.evaluate(() => { optEl.querySelector('[data-o="tips"]').click(); KEYS[0].b = 'KeyB'; keysSave(); S.pad.map.b = 8; S.vol.mu = .4; S.view.zoom = .8; save(); }); await sleep(1300);
    const B = await open(1), z0 = await B.evaluate(() => S.view.zoom); await sign(B, 'login', n1, pwd); let v = await look(B);
    ok('a second device gets the keys, the controller, the volume and the tips switch', v.b == 'KeyB' && v.pad == 8 && v.mu == .4 && v.tips === false, v); ok('a phone keeps its own zoom', v.zoom == z0, [v.zoom, z0]);
    await B.evaluate(() => { S.view.lh = 1; S.vol.mu = .7; save(); }); await sleep(1300);
    /* another account on the first device */
    await out(A); await sign(A, 'register', n2, pwd); await A.evaluate(() => { KEYS[0].b = 'KeyG'; keysSave(); S.view.tips = 1; save(); }); await sleep(1300); await out(A); await sign(A, 'login', n1, pwd); v = await look(A);
    ok('back on the first account: its own keys, and the newest volume', v.b == 'KeyB' && v.mu == .7 && v.tips === false && v.zoom == .8 && !v.lh, v);
    await out(A); await sign(A, 'login', n2, pwd); v = await look(A); ok('the second account has its own', v.b == 'KeyG' && v.tips === true, v);
    await A.reload(); await A.waitForFunction(() => window.SRV && SRV.acct && SETA, null, { timeout: 15000 }).catch(() => 0); v = await look(A); ok('and keeps them after a reload', v.b == 'KeyG' && v.tips === true, v);
    /* level 1 on the server: the water tip shows with tips on, never with tips off */
    await sign(B, 'login', n1, pwd);
    for (const [p, on] of [[A, 1], [B, 0]]) {
      await p.evaluate(() => srvSend({ ctl: 'camp', lv: 1 })); await p.waitForFunction(() => ONM.guest && G && G.camp == 1 && G.ps && G.ps[ONM.me], null, { timeout: 25000 });
      await sleep(900); const r = (await E(() => { const x = tipsOn(); clrHold(); setTimedHold('', 'TESTTIP', 'x'); return [x, !!G.hold]; })).filter(v => v[1] !== null), seen = await p.waitForFunction(() => /TESTTIP/.test(document.getElementById('chold').textContent), null, { timeout: 2500 }).then(() => 1, () => 0);
      ok('a level on the server ' + (on ? 'shows' : 'leaves out') + ' the boxes, as the player chose', on ? r.some(v => v[0] && v[1]) && seen : r.some(v => !v[0] && !v[1]) && !seen, [r, seen]);
      if (!on) { await p.evaluate(() => { try { pauseOpen && pauseOpen(); } catch (e) {} }); await sleep(500); const q = await p.evaluate(() => { const e = document.getElementById('pzt'); return e && e.textContent; }); ok('the pause menu has the switch and shows it is off', q == 'Tips: Off', q); if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, 'set-pause.png') });
        await p.evaluate(() => document.getElementById('pzt') && document.getElementById('pzt').click()); ok('pressing it turns tips on', await p.evaluate(() => tipsOn() && document.getElementById('pzt').textContent == 'Tips: On')); }
    }
    ok('no page errors', !errs.length, errs.slice(0, 3)); const L = fs.readFileSync(lf, 'utf8'); ok('no server errors', !/PAGE ERROR|TypeError|ReferenceError/.test(L), (L.match(/.*(PAGE ERROR|TypeError|ReferenceError).*/g) || []).slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', e.message); } finally { try { await b.close(); } catch (e) {} srv.kill(); }
  console.log(bad ? 'FAILED ' + bad : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
