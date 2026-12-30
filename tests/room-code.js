/* Typing a private room's code: the lobby list that arrives every 3 seconds must not empty the box, take the cursor away or close a phone's keyboard, and the typed code joins the room.
   First: cd server && node mkecon.js     Then: node tests/room-code.js   Needs CHROME_PATH */
require('./gpu.js'); const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), R = path.join(__dirname, '..'), pw = require('../server/node_modules/playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
(async () => {
  const port = 8600 + Math.floor(Math.random() * 800), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'imprc-')), log = fs.openSync(path.join(tmp, 'server.log'), 'w');
  const srv = cp.spawn(process.execPath, ['server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, process.env, { NO_STICKS: 1, PORT: port, DATA_DIR: tmp, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] }); let b;
  try {
    await sleep(2500); b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] }); const errs = [];
    const page = async o => { const p = await (await b.newContext(o)).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(900); await p.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await p.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
      await p.evaluate(([n, q]) => srvSend({ ctl: 'register', name: n, pass: q }), ['rc' + crypto.randomBytes(4).toString('hex'), crypto.randomBytes(9).toString('hex')]); await p.waitForFunction(() => SRV.acct && SRV.prof); await p.evaluate(() => { document.getElementById('onl').classList.add('on'); srvSend({ ctl: 'list' }); onlRender(); }); return p; };
    const H = await page({ viewport: { width: 1100, height: 750 } }), D = await page({ viewport: { width: 1100, height: 750 } }), P = await page({ viewport: { width: 812, height: 375 }, isMobile: true, hasTouch: true });
    await H.evaluate(() => srvSend({ ctl: 'create', pub: false })); await H.waitForFunction(() => SRV.room); const code = await H.evaluate(() => SRV.room);
    const type = async (p, n) => {
      await p.evaluate(() => { window.LN = 0; const r = onlRender; onlRender = function () { LN++; return r.apply(this, arguments); }; window.BOX = document.getElementById('onroom'); window.BL = 0; BOX.addEventListener('blur', () => BL++); }); if (n == 'phone') await p.tap('#onroom'); else await p.click('#onroom');
      for (const c of code) { await p.keyboard.type(c.toLowerCase()); await sleep(1700); } const v = await p.evaluate(() => ({ v: onroom.value, foc: document.activeElement === onroom, same: onroom === BOX, blur: BL, draws: LN, at: onroom.selectionStart }));
      ok(n + ': typed slowly over several updates, the code stays', v.v.toUpperCase() == code && v.foc && v.same && !v.blur && v.draws >= 2 && v.at == 4, v);
    };
    await Promise.all([type(D, 'desktop'), type(P, 'phone')]);
    /* a public lobby appears above the box, and a message too: the box still keeps its text */
    const Q = await page({ viewport: { width: 900, height: 700 } }); await Q.evaluate(() => srvSend({ ctl: 'create', pub: true })); await D.waitForFunction(() => (SRV.list || []).length == 1, null, { timeout: 9000 }); await sleep(300);
    let v = await D.evaluate(() => { SRV.err = 'x'; onlRender(); const e = /lobby<\/b>/.test(document.getElementById('onbody').innerHTML); SRV.err = ''; onlRender(); return [onroom.value, document.activeElement === onroom, e, document.querySelectorAll('#onroom').length]; }); ok('a new public lobby shows and the code is still there', v[0].toUpperCase() == code && v[1] && v[2] && v[3] == 1, v);
    await D.click('[data-o=srvjoin]'); await P.tap('[data-o=srvjoin]'); for (const [p, n] of [[D, 'desktop'], [P, 'phone']]) ok(n + ': the typed code joins the room', await p.waitForFunction(c => SRV.room === c && SRV.lob, code, { timeout: 9000 }).then(() => 1, () => 0));
    await D.evaluate(() => onlAct('leave')); await sleep(500); await D.evaluate(() => { document.getElementById('onl').classList.add('on'); onlRender(); }); ok('after leaving, the box is empty again', await D.evaluate(() => onroom.value) === '');
    /* a wrong code says so and can be corrected; a changed box shows its news */
    await D.fill('#onroom', 'ab'); await D.click('[data-o=srvjoin]'); v = await D.evaluate(() => [document.getElementById('onbody').textContent.includes('Type the 4-letter'), onroom.value]); ok('too short: the message shows and the letters stay', v[0] && v[1] == 'ab', v);
    ok('no page errors', !errs.length, errs.slice(0, 3));
  } catch (e) { ok('ran to the end', false, String(e.message || e).slice(0, 400)); } finally { if (b) await b.close(); srv.kill(); }
  console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
})();
