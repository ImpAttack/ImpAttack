/* Cosmetics on accounts: the rules in the account code, then a real server with two signed-in players who see each other's looks.
   First: cd server && node mkecon.js     Then: node tests/looks-server.js [rules|match]   (PHONE=1, SHOT=<folder>)   Needs CHROME_PATH for the match */
require('./gpu.js');
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), only = process.argv[2];
const R = path.join(__dirname, '..'), sleep = ms => new Promise(r => setTimeout(r, ms)), pass = () => crypto.randomBytes(9).toString('hex');
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
async function rules() {
  process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ia-looks-')); const A = require('../server/accounts.js'), E = require('../server/econ.json');
  const id = (await A.register('lk_' + Date.now() % 1e5, pass())).id, P = () => A.profile(id), wear = (i, n) => A.setLook(id, { skw: { i, n } });
  ok('the price list has 39 looks, $10,000, $25,000 and $50,000 for each imp', E.skins.length == 39 && E.skins.every((s, i) => s.c == [10000, 25000, 50000][i % 3] && s.i == E.skins[i - i % 3].i));
  let p = P(); p.w = 32000; p.newc = 0; A.saveProfile(id, p); let r;
  ok('a look you do not own cannot be worn', !!wear('Diggler', 1).err && !P().skw.Diggler);
  r = A.buySkin(id, 'Diggler1'); ok('buying takes the price and puts it on', !r.err && P().w == 7000 && P().skn.Diggler1 == 1 && P().skw.Diggler == 1, [r.err, P().w, P().skn, P().skw]);
  ok('it cannot be bought twice', !!A.buySkin(id, 'Diggler1').err && P().w == 7000); ok('nor without the gold', !!A.buySkin(id, 'Diggler2').err && P().w == 7000 && !P().skn.Diggler2);
  ok('nor for an imp that is locked', !!A.buySkin(id, 'Pinch1').err && P().w == 7000, P().w); ok('made-up looks are refused', ['Diggler4', 'Diggler0', '__proto__', 'constructor', '', 'x'].every(k => A.buySkin(id, k).err) && !!wear('__proto__', 1).err && !!wear('Nobody', 1).err && P().w == 7000);
  ok('taking it off and putting it on is free', !wear('Diggler', 0).err && !P().skw.Diggler && !wear('Diggler', 1).err && P().skw.Diggler == 1 && P().w == 7000);
  p = P(); p.skn = { Diggler1: 1, Bogus9: 1 }; p.skw = { Diggler: 2, Glutt: 1, Bogus: 1 }; A.saveProfile(id, p); p = P(); ok('a save with looks it does not own is cleaned', JSON.stringify([p.skn, p.skw]) == '[{"Diggler1":1},{}]', [p.skn, p.skw]);
  A.applyResult && ok('changing the imp or colour keeps the looks', !A.setLook(id, { ch: 0, colr: 3 }).err && P().skn.Diggler1 == 1);
  p = P(); p.all = 1; A.saveProfile(id, p); ok('a tester account wears any look without buying', !wear('Morbid', 3).err && P().skw.Morbid == 3 && P().w == 7000, P().skw);
}
async function match() {
  const pw = require(path.join(R, 'server/node_modules/playwright')), PH = !!process.env.PHONE, port = 8600 + Math.floor(Math.random() * 800), dbg = port + 1000, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lookmp-')), lf = path.join(tmp, 'server.log'), log = fs.openSync(lf, 'w'), hook = path.join(tmp, 'hook.js');
  fs.writeFileSync(hook, `const c=require(${JSON.stringify(path.join(R, 'server/node_modules/playwright'))}).chromium,l=c.launch;let b;c.launch=async function(o){return b=await l.call(c,o);};
require('http').createServer((q,r)=>{let t='';q.on('data',d=>t+=d);q.on('end',async()=>{let v;try{const pg=b.contexts().flatMap(x=>x.pages()).find(x=>/dedicated=/.test(x.url()));v={v:await pg.evaluate('('+t+')()')};}catch(e){v={e:String(e)};}r.end(JSON.stringify(v));});}).listen(${dbg},'127.0.0.1');`);
  const E = async f => { const v = await (await fetch('http://127.0.0.1:' + dbg, { method: 'POST', body: String(f) })).json(); if (v.e) throw new Error('engine: ' + v.e); return v.v; };
  const srv = cp.spawn(process.execPath, ['--require', hook, 'server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, process.env, { NO_STICKS: 1, PORT: port, DATA_DIR: tmp, START_CASH: 70000, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] }); let b;
  try {
    await sleep(2500); b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] }); const errs = [];
    const join = async (nm) => { const c = await b.newContext(PH ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } }), p = await c.newPage(); p.on('pageerror', e => errs.push(nm + ' ' + e.message)); 
      await p.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(1000); await p.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await p.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1); await p.evaluate(([n, w]) => srvSend({ ctl: 'register', name: n, pass: w }), [nm + Date.now().toString(36).slice(-6), pass()]); await p.waitForFunction(() => SRV.acct && SRV.prof); await sleep(400); return p; };
    const [A, B] = await Promise.all([join('la'), join('lb')]);
    const click = (p, s) => p.evaluate(s => { const e = document.querySelector('#scrI ' + s); if (!e || e.disabled) return false; e.click(); return true; }, s), who = p => p.evaluate(() => CHARS[S.ch].n);
    /* A buys Diggler's second look on the page; B only tries one on */
    const nA = await who(A); ok('a new account starts on an imp with looks', await A.evaluate(() => document.querySelectorAll('.skr button').length) == 4, nA); const w0 = await A.evaluate(() => SRV.prof.w);
    await click(A, `[data-sk="${nA}2"]`); await sleep(300); ok('trying it on sends nothing and costs nothing', await A.evaluate(() => !Object.keys(SRV.prof.skw).length) && await A.evaluate(() => SRV.prof.w) == w0); await click(A, `[data-skb="${nA}2"]`);
    ok('Buy on the page: the server takes $50,000 and it is worn', await A.waitForFunction(([n, w]) => SRV.prof.skn[n + 2] && SRV.prof.skw[n] == 2 && SRV.prof.w == w - 50000 && VAR[0].sk == n + 2 && S.w[0] == w - 50000, [nA, w0], { timeout: 6000 }).then(() => 1, () => 0), await A.evaluate(() => [SRV.prof.skn, SRV.prof.skw, SRV.prof.w, VAR[0].sk]));
    await click(A, `[data-sk="${nA}0"]`); const off = await A.waitForFunction(() => !Object.keys(SRV.prof.skw).length && !VAR[0].sk, null, { timeout: 5000 }).then(() => 1, () => 0); await click(A, `[data-sk="${nA}2"]`); ok('off and on again', off && await A.waitForFunction(n => SRV.prof.skw[n] == 2 && VAR[0].sk == n + 2, nA, { timeout: 5000 }).then(() => 1, () => 0));
    await A.reload(); await A.waitForFunction(() => window.SRV && SRV.prof && SRV.acct, null, { timeout: 15000 }).catch(() => 0); ok('still worn after a reload', await A.waitForFunction(n => VAR[0].sk == n + 2, nA, { timeout: 8000 }).then(() => 1, () => 0), await A.evaluate(() => [!!SRV.acct, VAR[0].sk]));
    await click(B, `[data-sk="${nA}3"]`);
    /* one room, a real match */
    await A.evaluate(() => { srvSend({ ctl: 'create', pub: false }); document.getElementById('onl').classList.add('on'); }); await A.waitForFunction(() => SRV.room && ONL.peers[0] && ONL.peers[0].st == 'open' && SRV.lob, null, { timeout: 20000 }); const code = await A.evaluate(() => SRV.room);
    await B.evaluate(c => { srvSend({ ctl: 'join', room: c }); document.getElementById('onl').classList.add('on'); }, code); await B.waitForFunction(() => SRV.room && ONL.peers[0] && ONL.peers[0].st == 'open' && SRV.lob, null, { timeout: 20000 }); await sleep(1500);
    await A.evaluate(() => onlAct('srvstart')); for (const p of [A, B]) await p.waitForFunction(() => ONM.active && G && G.ps && G.ps[ONM.me], null, { timeout: 25000 }); await sleep(800);
    const look = () => ({ v: VAR.map(v => v.sk || 0), me: ONM.me | 0 }); const a = await A.evaluate(look), c = await B.evaluate(look), e = await E(look), want = nA + 2;
    ok('both players and the server have the look on the same imp', a.v[a.me] == want && c.v[a.me] == want && e.v.filter(x => x == want).length == 1 && e.v[a.me] == want, [a, c, e]); ok('nobody else wears one, and the look only tried on is not worn', [a, c, e].every(q => q.v.filter(Boolean).length == 1) && c.me != a.me, [a, c, e]);
    ok('its pictures arrive on both screens', (await Promise.all([A, B].map(p => p.waitForFunction(([i, k]) => { const d = dgOf(i); return d.key == k && d.ok; }, [a.me, want], { timeout: 15000 }).then(() => 1, () => 0)))).every(Boolean));
    ok('and its model in the other player\'s 3D camera', await B.waitForFunction(([i, k]) => { const d = dgOf(i); return window.TP && TP.on && d.key == k && d.mt == 3; }, [a.me, want], { timeout: 15000 }).then(() => 1, () => 0), await B.evaluate(i => [!!window.TP && TP.on, dgOf(i).key, dgOf(i).mt], a.me));
    await E(`() => { const p = G.ps[${a.me}], q = G.ps[${c.me}]; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 4; x++) { const X = p.x + x, Y = p.y + y; if (X > 0 && Y > 0 && X < W - 1 && Y < H - 1) G.grid[Y][X] = 0; } q.x = q.px = q.rx = p.x + 1 < W - 1 ? p.x + 1 : p.x - 1; q.y = q.py = q.ry = p.y; }`).catch(() => 0); await sleep(1200);
    if (process.env.SHOT) { await A.screenshot({ path: path.join(process.env.SHOT, (PH ? 'ph' : 'dk') + '-onA.png') }); await B.screenshot({ path: path.join(process.env.SHOT, (PH ? 'ph' : 'dk') + '-onB.png') }); }
    ok('no errors on either page', !errs.length, errs.slice(0, 4));
  } catch (e) { bad++; console.log('FAIL', String(e.stack || e).slice(0, 600)); }
  const L = fs.readFileSync(lf, 'utf8').split('\n').filter(l => /ERROR|error/.test(l)); if (L.length) { bad++; console.log('server log:', L.slice(0, 5).join('\n')); } try { if (b) await b.close(); } catch (e) { } srv.kill();
}
(async () => { if (only != 'match') await rules(); if (only != 'rules') await match(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0); })();
