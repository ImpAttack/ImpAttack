/* The 3D camera is what a new player gets, on desktop and phone, also when a match starts before its file has arrived; who switched it off keeps the normal view, also after a reload;
   a device without a graphics chip quietly starts in the normal view and can still switch 3D on.   node tests/default-3d.js   Needs CHROME_PATH */
const http = require('http'), fs = require('fs'), path = require('path'), R = path.resolve(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright')), launch = pw.chromium.launch.bind(pw.chromium);
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' }, sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0, slow = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = path.join(R, u); setTimeout(() => fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }), slow && u == '/third-person.js' ? slow : 0); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const U = 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1', L = a => launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', ...a] });
  const b = await L(['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']);
  const load = p => p.waitForFunction(() => typeof G !== 'undefined' && document.body.classList.contains('mready'), null, { timeout: 30000 });
  const open = async (o, br) => { const p = await (await (br || b).newContext(o)).newPage(); p.er = []; p.on('pageerror', e => p.er.push(e.message)); await p.goto(U, { waitUntil: slow ? 'commit' : 'load' }); await load(p); return p; };
  const go = p => p.evaluate(() => { S.fog = 0; window.__n = []; const n = note; note = function (x, y, t) { __n.push(t); return n.apply(this, arguments); }; newGame(4, 1); evInit(); document.getElementById('menu').classList.add('hide'); cv.style.display = ''; });
  const see = p => p.evaluate(() => ({ on: !!(window.TP && TP.on && TP.g === G), tp3: document.body.classList.contains('tp3'), sw: document.getElementById('cam3').value, sv: localStorage.getItem('impCam3'), n: __n.filter(t => /3D camera/.test(t)) }));
  const de = { viewport: { width: 1200, height: 750 } }, ph = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  try {
    for (const [nm, o] of [['desktop', de], ['phone', ph]]) { const p = await open(o); await go(p); await p.waitForFunction(() => document.body.classList.contains('tp3'), null, { timeout: 9000 }).catch(() => { }); let v = await see(p); ok(nm + ': a new player starts in 3D, and Settings says On', v.on && v.tp3 && v.sw == '1', v);
      await p.evaluate(() => { pauseOpen(); document.getElementById('pz3').click(); pauseClose(); }); await sleep(300); v = await see(p); ok(nm + ': the pause menu switches it off in the middle of a match', !v.on && !v.tp3 && v.sv == '0', v);
      await p.reload(); await load(p); await go(p); await sleep(1500); v = await see(p); ok(nm + ': and it stays off after a reload', !v.on && !v.tp3 && v.sw == '0', v); ok(nm + ': no errors', !p.er.length, p.er); }
    slow = 7000; { const p = await open(de); await go(p); const a = await see(p); await p.waitForFunction(() => document.body.classList.contains('tp3'), null, { timeout: 15000 }).catch(() => { }); const v = await see(p); ok('a match that starts before the 3D file has arrived turns to 3D when it does', !a.on && v.on && v.tp3 && !p.er.length, [a, v, p.er]); } slow = 0;
    const c = await L(['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); { const p = await open(de, c); await go(p); await sleep(2500); let v = await see(p); ok('no graphics chip: the normal view, without a message', !v.on && !v.tp3 && v.sw == '0' && !v.n.length, v);
      await p.evaluate(() => cam3Set(true)); await p.waitForFunction(() => document.body.classList.contains('tp3'), null, { timeout: 15000 }).catch(() => { }); v = await see(p); if (!v.on) { await go(p); await p.waitForFunction(() => document.body.classList.contains('tp3'), null, { timeout: 15000 }).catch(() => { }); v = await see(p); } ok('and its player can still switch it on', v.on && v.tp3 && !p.er.length, [v, p.er]); } await c.close();
  } catch (e) { bad++; console.log('FAIL', e.message.slice(0, 400)); }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
