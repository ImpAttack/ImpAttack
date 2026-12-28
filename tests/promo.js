/* Promo codes: gold, level points and wheel tokens, once per account, with an end date; then the box in Settings against a real server.
   First: cd server && node mkecon.js     Then: node tests/promo.js   (PHONE=1, SHOT=<folder>)   Needs CHROME_PATH */
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..'), PH = !!process.env.PHONE, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ia-promo-')), sleep = ms => new Promise(r => setTimeout(r, ms)), pass = () => crypto.randomBytes(9).toString('hex');
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  process.env.DATA_DIR = tmp;
  /* a database from before codes could give tokens */
  { const D = require('node:sqlite').DatabaseSync, d = new D(path.join(tmp, 'impattack.db')); d.exec("CREATE TABLE promos(code TEXT PRIMARY KEY, gold INTEGER DEFAULT 0, pts INTEGER DEFAULT 0, uses_max INTEGER DEFAULT 0, uses INTEGER DEFAULT 0, expires INTEGER DEFAULT 0, off INTEGER DEFAULT 0, created INTEGER, note TEXT); INSERT INTO promos(code,gold) VALUES('OLDCODE',50)"); d.close(); }
  const A = require('../server/accounts.js'), env = Object.assign({}, process.env, { DATA_DIR: tmp }), adm = (...a) => cp.execFileSync(process.execPath, ['admin.js', ...a], { cwd: path.join(R, 'server'), env }).toString();
  const mk = async n => (await A.register(n + Date.now() % 1e6, pass())).id, a = await mk('pa'), b = await mk('pb'), P = i => A.profile(i);
  ok('admin makes a code with tokens', /added TESTTOK/.test(adm('promo', 'add', 'testtok', 'tokens=5', 'days=7')));
  const row = A.q.prGet.get('TESTTOK'); ok('it ends after seven days', row.tk == 5 && Math.abs(row.expires - Date.now() - 7 * 864e5) < 60e3, row); ok('the list shows the tokens', /TESTTOK.*5 tokens.*ends/.test(adm('promo', 'list')));
  const b0 = P(a), r = A.promoRedeem(a, ' Test tok '); ok('5 tokens and nothing else', !r.err && P(a).tk == (b0.tk | 0) + 5 && P(a).w == b0.w && P(a).ppt == b0.ppt && /5 wheel tokens/.test(r.msg), r.err || r.msg);
  ok('only once per account', /already used/.test(A.promoRedeem(a, 'TESTTOK').err) && P(a).tk == (b0.tk | 0) + 5);
  const o = A.promoRedeem(b, 'oldcode'); ok('a code from before still pays its gold and no tokens', !o.err && !P(b).tk && /\$50/.test(o.msg), o);
  A.db.prepare('UPDATE promos SET expires=? WHERE code=?').run(Date.now() - 1000, 'TESTTOK'); ok('after its end it pays nobody', /expired/.test(A.promoRedeem(b, 'TESTTOK').err) && !P(b).tk);
  /* the box in Settings */
  adm('promo', 'add', 'PAGETOK', 'tokens=5', 'days=7');
  const port = 8600 + Math.floor(Math.random() * 800), log = fs.openSync(path.join(tmp, 'server.log'), 'w'), srv = cp.spawn(process.execPath, ['server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, env, { PORT: port, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] }); let br;
  try {
    await sleep(2500); br = await require(path.join(R, 'server/node_modules/playwright')).chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] });
    const p = await (await br.newContext(PH ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(1000); await p.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await p.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
    await p.evaluate(([n, w]) => srvSend({ ctl: 'register', name: n, pass: w }), ['pp' + Date.now().toString(36).slice(-6), pass()]); await p.waitForFunction(() => SRV.acct && SRV.prof); await sleep(500);
    const t = await p.evaluate(() => { const e = document.querySelector('[data-tab=match]:not(#menu)') || document.querySelector('[data-t=match]'); if (e) e.click(); return !!e; }); await sleep(400); if (!t || !await p.locator('#promoIn').isVisible()) await p.evaluate(() => { document.getElementById('menu').dataset.tab = 'match'; });
    await p.locator('#promoIn').scrollIntoViewIfNeeded(); const t0 = await p.evaluate(() => SRV.prof.tk | 0);
    await p.fill('#promoIn', 'pagetok'); await p.click('#promoGo'); ok('typing the code in Settings gives 5 tokens', await p.waitForFunction(n => (SRV.prof.tk | 0) == n + 5, t0, { timeout: 6000 }).then(() => 1, () => 0));
    ok('and says so', /5 wheel tokens/.test(await p.textContent('#promoMsg')), await p.textContent('#promoMsg')); if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, (PH ? 'ph-' : 'dk-') + 'promo.png') });
    ok('the token count on the menu follows', await p.evaluate(n => (document.querySelector('#scrI .tkw') || {}).textContent == (n + 5) + ' tokens', t0), await p.evaluate(() => (document.querySelector('#scrI .tkw') || {}).textContent));
    await sleep(300); await p.fill('#promoIn', 'pagetok'); await p.click('#promoGo'); ok('a second try is refused', await p.waitForFunction(() => /already used/.test(document.getElementById('promoMsg').textContent), null, { timeout: 6000 }).then(() => 1, () => 0) && await p.evaluate(() => SRV.prof.tk | 0) == t0 + 5);
    ok('no page errors', !errs.length, errs);
  } catch (e) { ok('the page part ran', 0, String(e)); } finally { if (br) await br.close(); srv.kill(); }
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
