/* Going from level to level, signed in: only the LOADING popup shows while the server starts the next level, never the main screen. Next level, Retry, Restart from the pause menu, the campaign map and the Gauntlet;
   and when the server says no, the main screen comes back with the reason. Local server, throwaway account.
   Needs CHROME_PATH and server/econ.json (cd server && node mkecon.js).   node tests/level-loading.js [phone] [picture folder] */
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..'), { chromium } = require(path.join(R, 'server/node_modules/playwright')), sleep = ms => new Promise(r => setTimeout(r, ms)), PH = process.argv.includes('phone'), OUT = process.argv.slice(2).find(a => a != 'phone'); let bad = 0;
const ok = (c, n, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const port = 8700 + Math.floor(Math.random() * 900), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'impll-')), log = fs.openSync(path.join(tmp, 'server.log'), 'w'), hook = path.join(tmp, 'hook.js');
  fs.writeFileSync(hook, `setTimeout(()=>{require(${JSON.stringify(path.join(R, 'server/accounts.js'))}).campOk=()=>true;},600);`);
  const srv = cp.spawn(process.execPath, ['--require', hook, 'server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, process.env, { PORT: port, DATA_DIR: tmp, START_CASH: 5000, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] });
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] });
  try {
    await sleep(2500); const p = await (await b.newContext(PH ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 720 } })).newPage(), er = []; p.on('pageerror', e => er.push(e.message));
    await p.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(900); await p.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await p.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
    await p.evaluate(([n, q]) => srvSend({ ctl: 'register', name: n, pass: q }), ['ll' + crypto.randomBytes(4).toString('hex'), crypto.randomBytes(9).toString('hex')]); await p.waitForFunction(() => SRV.acct && SRV.prof); await sleep(400);
    await p.evaluate(() => { window.__s = null; const f = () => { requestAnimationFrame(f); if (!__s) return; const m = document.getElementById('menu'), l = document.getElementById('loadp'); __s.n++; if (!m.classList.contains('hide') && getComputedStyle(m).display != 'none') { __s.menu++; __s.at.push(__s.n); } if (getComputedStyle(l).display != 'none') __s.load++; else if (!G) __s.bare++; }; f(); });
    const go = async (n, f, lv, pic) => { await p.evaluate(s => { const f = eval(s); __s = { n: 0, menu: 0, load: 0, bare: 0, at: [] }; f(); }, '(' + f + ')'); if (pic && OUT) { await sleep(150); await p.screenshot({ path: path.join(OUT, 'loading' + (PH ? '-phone' : '') + '.png') }); }
      const t = await p.waitForFunction(l => ONM.active && G && (l === 0 || G.camp === l) && !document.body.classList.contains('lvw'), lv, { timeout: 15000 }).then(() => 1, () => 0); const s = await p.evaluate(() => { const s = __s; __s = null; s.on = getComputedStyle(document.getElementById('loadp')).display; s.err = SRV.err; return s; }); ok(t && !s.menu && s.load > 0 && !s.bare && s.on == 'none', n + ': loading popup only, never the main screen (' + s.n + ' frames)', s); await sleep(500); };
    const over = won => p.evaluate(w => { G.over = true; cwEl.classList.add('on'); ONL.onmsg(ONL.peers[0], { t: 'cend', lv: G.camp, won: w, html: '<div class="card"><h2>x</h2><button id="cwgo">Map</button>' + (w ? '' : '<button id="cwre">Retry level</button>') + '</div>' }); }, won);
    await p.evaluate(() => { campLockedLv = () => false; }); /* a new account has not reached these levels */
    await go('from the campaign map', () => startCampaign(12), 12); await over(true); await go('Next level', () => document.getElementById('cwnx').click(), 13, 1); await over(false); await go('Retry', () => document.getElementById('cwre').click(), 13);
    await go('Restart in the pause menu', () => { pauseOpen(); document.getElementById('pzrs').click(); document.getElementById('pzrs').click(); }, 13); await p.evaluate(() => { showMenu(''); }); await sleep(1300); await go('the Gauntlet', () => gwStart(), 0);
    await p.evaluate(() => showMenu('')); await sleep(1300); const e = await p.evaluate(async () => { const o = srvSend; srvSend = () => { }; startCampaign(12); srvSend = o; const d = document.getElementById('menu'), h = getComputedStyle(d).display; srvMsg({ ctl: 'err', msg: 'The server is full.' }); await new Promise(r => setTimeout(r, 1200)); return [h, getComputedStyle(d).display != 'none', getComputedStyle(document.getElementById('loadp')).display, document.getElementById('msg').textContent]; });
    ok(e[0] == 'none' && e[1] && e[2] == 'none' && /full/.test(e[3]), 'the server says no: the main screen is back and says why', e); ok(!er.length, 'no page errors', er.slice(0, 3));
  } catch (e) { ok(false, 'the test ran', String(e.stack || e).slice(0, 600)); } finally { await b.close(); srv.kill(); }
  console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
})();
