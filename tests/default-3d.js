/* The game has one view, the turning 3D camera: everybody gets it, on desktop and phone, also who had switched it off in an older version, also when a match starts before its file has arrived,
   also without a graphics chip (then in fewer pixels); it comes back by itself when the graphics card lets go of it; a device that cannot show it says so.   node tests/default-3d.js   Needs CHROME_PATH */
const http = require('http'), fs = require('fs'), path = require('path'), R = path.resolve(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright'));
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' }, sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0, slow = 0, lose = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const miss = new Set(), srv = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = path.join(R, u); if (u == '/third-person.js' && lose > 0) { lose--; r.writeHead(503); r.end(); return; } setTimeout(() => fs.readFile(f, (e, b) => { if (e && !/favicon|\.ogg$/.test(u)) miss.add(u); r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }), slow && u == '/third-person.js' ? slow : 0); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const U = 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1', L = a => pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', ...a] });
  const b = await L(['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']);
  const open = async (o, br, old) => { const p = await (await (br || b).newContext(o)).newPage(); p.er = []; p.on('pageerror', e => p.er.push(e.message)); if (old) await p.addInitScript(() => localStorage.setItem('impCam3', '0')); await p.goto(U, { waitUntil: slow || lose ? 'commit' : 'load' }); await p.waitForFunction(() => typeof G !== 'undefined' && document.body.classList.contains('mready'), null, { timeout: 30000 }); return p; };
  const go = p => p.evaluate(() => { S.fog = 0; document.getElementById('go').onclick(); }), wait3 = (p, ms) => p.waitForFunction(() => window.TP && TP.on && TP.g === G && document.body.classList.contains('tp3'), null, { timeout: ms || 9000 }).then(() => true, () => false);
  const see = p => p.evaluate(() => ({ on: !!(window.TP && TP.on && TP.g === G), soft: window.TP && TP.soft, pr: window.TP && TP.pr, why: CAM3E, sw: ['cam', 'cam3', 'pz3'].filter(i => document.getElementById(i)) }));
  /* how many different colours the match shows: a black screen has hardly any */
  const seen = async p => { const s = (await p.screenshot()).toString('base64'); return p.evaluate(async s => { const i = new Image(); await new Promise(r => { i.onload = r; i.src = 'data:image/png;base64,' + s; }); const c = document.createElement('canvas'); c.width = 160; c.height = 90; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 160, 90); const d = x.getImageData(40, 20, 80, 50).data, n = new Set(); for (let k = 0; k < d.length; k += 4) n.add((d[k] >> 3) + ',' + (d[k + 1] >> 3) + ',' + (d[k + 2] >> 3)); return n.size; }, s); };
  const de = { viewport: { width: 1200, height: 750 } }, ph = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  try {
    await Promise.all([['desktop', de], ['phone', ph]].map(async ([nm, o]) => {
      const p = await open(o, null, 1); await go(p); const on = await wait3(p); await sleep(1200); let v = await see(p), n = await seen(p); ok(nm + ': the match is in 3D, also for someone who had switched it off', on && n > 40, [v, n]);
      await p.evaluate(() => pauseOpen()); v = await see(p); ok(nm + ': no switch for another view in Settings or the pause menu', !v.sw.length, v.sw); await p.evaluate(() => pauseClose());
      /* the graphics card lets go of it, twice */
      for (let i = 0; i < 2; i++) { await p.evaluate(() => { window.__o = TP; document.getElementById('tpc').getContext('webgl').getExtension('WEBGL_lose_context').loseContext(); }); await p.waitForFunction(() => window.TP !== window.__o, null, { timeout: 9000 }).catch(() => { }); const w = await wait3(p); await sleep(1500); n = await seen(p); ok(nm + ': the picture comes back after the graphics card let go of it (' + (i + 1) + ')', w && n > 40 && await p.evaluate(() => document.querySelectorAll('#tpc').length == 1), [await see(p), n]); }
      ok(nm + ': no errors', !p.er.length, p.er);
    }));
    slow = 7000; { const p = await open(de); await go(p); await sleep(1500); const a = await see(p), n = await seen(p); const w = await wait3(p, 15000); ok('a match that starts before the 3D file has arrived says it is loading, then shows', !a.on && n > 2 && w && !p.er.length, [a, n, w, p.er]); await p.close(); } slow = 0;
    lose = 2; { const p = await open(de); await go(p); await sleep(700); const a = await see(p), w = await wait3(p, 15000), v = await see(p); ok('the 3D file is asked for again when it did not arrive', !!a.why && w && !v.why, [a, v]); await p.close(); } lose = 0;
    const c = await L(['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); { const p = await open(de, c); await go(p); const w = await wait3(p, 20000); await sleep(2500); const v = await see(p), n = await seen(p); ok('no graphics chip: the same view in fewer pixels', w && v.soft == 1 && v.pr < 1 && n > 30 && !p.er.length, [v, n, p.er]); } await c.close();
    const d = await L(['--disable-gpu', '--disable-3d-apis', '--disable-software-rasterizer']); { const p = await open(de, d); await go(p); await sleep(1500); const v = await see(p), n = await seen(p); ok('no WebGL at all: the screen says so', !v.on && /cannot show/.test(v.why && v.why[0]) && n > 2 && !p.er.length, [v, n, p.er]); } await d.close();
    ok('no file is missing', !miss.size, [...miss]);
  } catch (e) { bad++; console.log('FAIL', e.message.slice(0, 400)); }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
