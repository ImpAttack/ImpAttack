/* Packed drawing, part four: creatures of one kind are drawn in one call, bodies outside the picture are left out, all small pictures lie on one sheet, a weapon button is one stamp.
   The picture must stay exactly the same as when each body is drawn by itself.
   node tests/packed-bodies.js   Needs CHROME_PATH and a graphics card */
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const one = async (nm, o, lv) => {
    const p = await (await b.newContext(o)).newPage(), errs = [], N = nm + ' level ' + lv, ph = !!o.isMobile; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/GL|one by one|tp ground|tp gfx/i.test(m.text())) errs.push(m.text().slice(0, 200)); });
    await p.addInitScript(() => { localStorage.setItem('ia_story', '["intro"]'); const P = WebGLRenderingContext.prototype; window.__n = 0; for (const k of ['drawArrays', 'drawElements']) { const f = P[k]; P[k] = function () { __n++; return f.apply(this, arguments); }; } });
    await D.open(p, 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1');
    await p.evaluate(lv => { window.save = () => { }; for (const k in MON) (S.kseen = S.kseen || {})[k] = 1; startCampaign0(lv); if (G.hold) clrHold(); G.bub = null; const q = G.ps[0]; let i = 0;
      for (const m of G.mons) { const a = i * 2.4, r = 1.5 + .9 * Math.sqrt(i); m.x = m.rx = Math.round(q.x + Math.cos(a) * r); m.y = m.ry = Math.round(q.y + Math.sin(a) * r); m.alive = true; if (i++ % 4 == 0) m.hit = m.fl = .3; }
      for (let k = 0; k < 8; k++) G.bombs.push({ x: Math.round(q.x + Math.cos(k) * 3), y: Math.round(q.y + Math.sin(k) * 3), t: 2, r: 2, o: q, pt: k, bk: ['fire', 'poison', 'frost'][k % 3] });
      update = () => { G.fogOn = false; for (const r of G.vis) r.fill(1); }; }, lv); await p.waitForTimeout(4500);
    const v = await p.evaluate(() => {
      if (G.hold) clrHold(); G.bub = null; window.requestAnimationFrame = () => 0; const t = performance.now(); performance.now = () => t; Math.random = () => .5; paused = true; const gl = document.getElementById('tpc');
      const shot = (inst, cull) => { TP.inst = inst; TP.cull = cull; for (let i = 0; i < 12; i++) draw(); __n = 0; draw(); const n = __n, k = document.createElement('canvas'); k.width = gl.width; k.height = gl.height; const x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(gl, 0, 0); return { n, d: x.getImageData(0, 0, k.width, k.height).data }; };
      const df = (a, b) => { let n = 0; for (let i = 0; i < a.d.length; i += 4) if (Math.max(Math.abs(a.d[i] - b.d[i]), Math.abs(a.d[i + 1] - b.d[i + 1]), Math.abs(a.d[i + 2] - b.d[i + 2])) > 8) n++; return n; }; shot(false, false);
      const A = shot(false, false), A2 = shot(false, false), C = shot(false, true), I = shot(true, true); let lit = 0; for (let i = 0; i < A.d.length; i += 4) if (A.d[i] + A.d[i + 1] + A.d[i + 2] > 60) lit++; return { lit, again: df(A, A2), cull: df(A, C), inst: df(A, I), calls: [A.n, C.n, I.n], groups: TP.inN, bodies: TP.m3d, sheet: TP.sheet() }; });
    ok(N + ': there is a picture with creatures in it', v.lit > 20000 && v.bodies > 5, v); ok(N + ': the same with the bodies outside the picture left out', v.cull <= v.again + 30); ok(N + ': the same with each kind drawn together', v.inst <= v.again + 30);
    if (!ph) ok(N + ': kinds are drawn together, in fewer calls', v.groups > 0 && v.calls[2] < v.calls[0], v.calls); ok(N + ': the sheet has room for more pictures', v.sheet.y < v.sheet.h * .9, v.sheet); ok(N + ': no errors', !errs.length, errs.slice(0, 3)); await p.close();
  };
  const PC = { viewport: { width: 1100, height: 650 } }, PH = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };
  await Promise.all([one('desktop', PC, 27), one('desktop', PC, 48), one('phone', PH, 27)]);
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL GOOD'); process.exit(bad ? 1 : 0);
})();
