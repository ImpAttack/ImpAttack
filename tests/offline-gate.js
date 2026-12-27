/* Offline play is for testing only: on a public address nobody gets into a match without an account on the server, whatever the address says; an account approved with
   admin.js offline <name> on can open ?nogate=1, and loses it again when it is switched off.   node tests/offline-gate.js   Needs CHROME_PATH and server/econ.json (cd server && node mkecon.js) */
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright')), sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const port = 8600 + Math.floor(Math.random() * 800), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'impof-')), env = Object.assign({}, process.env, { NO_STICKS: 1, PORT: port, DATA_DIR: tmp, REG_LIMIT: 50, IP_TRIES: 50 });
  const srv = cp.spawn(process.execPath, ['server.js'], { cwd: path.join(R, 'server'), env, stdio: 'ignore' }), admin = (...a) => cp.execFileSync(process.execPath, ['admin.js', ...a], { cwd: path.join(R, 'server'), env }).toString().trim(); let b;
  /* a made-up public name that leads to this computer: the page must not think it is a local copy */
  const H = 'http://imp.example:' + port + '/index.html', WS = 'server=ws://127.0.0.1:' + port + '/ws';
  try {
    await sleep(2500); b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--host-resolver-rules=MAP imp.example 127.0.0.1', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] });
    const look = p => p.evaluate(() => { const g = document.getElementById('gate'); return { gate: g ? getComputedStyle(g).display : 'none', open: NOGATE, off: !!document.querySelector('[data-g=offline]') }; });
    for (const [n, o] of [['desktop', { viewport: { width: 1200, height: 760 } }], ['phone', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
      const c = await b.newContext(o), p = await c.newPage(), go = async q => { await p.goto(H + '?' + WS + q); await p.waitForFunction(() => window.TP && TP.start); await sleep(1500); };
      for (const q of ['', '&nogate=1', '&nogate=1&tp=1', '&sandbox=1']) { await go(q); const v = await look(p), g = await p.evaluate(async () => { const tr = [() => document.getElementById('go').click(), () => startCampaign(1), () => startCampaign(1003), () => onmStart(4), () => TP.start(8), () => onlAct('ostart')], r = []; for (const f of tr) { try { await f(); } catch (e) { r.push(String(e).slice(0, 80)); } await new Promise(r => setTimeout(r, 200)); if (G) r.push('started: ' + f); } return r; }); ok(n + ' stranger "' + q + '": sign-in screen, nothing starts', v.gate == 'flex' && !v.open && !v.off && !g.length, [v, g]); }
      const nm = n.slice(0, 2) + Date.now().toString(36).slice(-6); await go(''); await p.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await p.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
      await p.evaluate(([n, q]) => srvSend({ ctl: 'register', name: n, pass: q }), [nm, crypto.randomBytes(9).toString('hex')]); await p.waitForFunction(() => SRV.acct && SRV.prof); ok(n + ' account: not approved', !await p.evaluate(() => localStorage.getItem('impDev')), 0);
      await go('&nogate=1'); ok(n + ' account: ?nogate=1 stays shut', !(await look(p)).open, await look(p));
      const again = async () => { await go(''); await p.waitForFunction(() => SRV.acct && SRV.prof); await go('&nogate=1'); return look(p); };
      const msg = admin('offline', nm, 'on'); let v = await again(); ok(n + ' approved: opens', v.open && v.gate == 'none', [msg, v]);
      const m = await p.evaluate(async () => { document.getElementById('go').click(); await new Promise(r => setTimeout(r, 800)); return !!G; }); ok(n + ' approved: a test match starts', m, m);
      const old = await p.evaluate(() => localStorage.setItem('impDev', String(Date.now() - 8 * 864e5))); await go('&nogate=1'); ok(n + ' approved, not signed in for 8 days: shut', !(await look(p)).open, old);
      admin('offline', nm, 'off'); v = await again(); ok(n + ' switched off: shut again', !v.open && v.gate != 'none' || !v.open, v);
      /* signed in, the real thing still works: a match on the server */
      if (n == 'desktop') { await go(''); await p.waitForFunction(() => SRV.acct && SRV.prof); await p.evaluate(() => document.getElementById('go').click()); let s = 0; try { await p.waitForFunction(() => ONM.guest && G && G.grid, null, { timeout: 25000 }); s = 1; } catch (e) { } ok('signed in: Start still opens a match on the server', s, await p.evaluate(() => [document.getElementById('msg').textContent, SRV.err, SRV.room, SRV.busy, ONM.guest, !!SRV.acct])); }
      await c.close(); }
  } catch (e) { bad++; console.log('FAIL', String(e.stack || e).slice(0, 500)); }
  try { if (b) await b.close(); } catch (e) { } srv.kill(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
