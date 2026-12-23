/* The imp page: switching imps never shows another drawing of an imp (the first-generation models used to flash), only the chosen imp's own model, or an empty spot while it loads.
   node tests/impmenu.js   (PHONE=1, SHOT=<folder>)   Needs CHROME_PATH */
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json', '.txt': 'text/plain' };
let bad = 0, slow = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); setTimeout(() => fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }), /(model\.txt|walk\.(avif|webp)|col\.webp)$/.test(f) ? slow : 0); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1';
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const opt = process.env.PHONE ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1200, height: 800 } }, errs = [];
  const open = async init => { const c = await b.newContext(opt), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); if (init) await p.addInitScript(init); await D.open(p, url); return p; };
  /* every frame: which canvases of the imp spot are showing, is anything drawn there, and is it the chosen imp */
  const watch = () => { window.WW = []; window.CTX = 0; const gc = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k) { if (/webgl/.test(k) && !this.__c) { this.__c = 1; CTX++; } return gc.apply(this, arguments); };
    const _m = dgMenu; dgMenu = function (t) { const r = _m(t); const vis = [...document.querySelectorAll('#impw canvas')].filter(c => getComputedStyle(c).display != 'none'); let px = 0;
      if (DGGL) { const gl = DGGL.gl, n = 24, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, a = new Uint8Array(4); for (let i = 0; i < n; i++) { gl.readPixels(w * (.35 + .3 * (i % 5) / 4) | 0, h * (.3 + .4 * (i / n)) | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, a); if (a[3]) px++; } }
      const me = CHARS[CHR[0]].n; WW.push({ me, n: vis.length, dgc: vis.every(c => c.className == 'dgc'), px, on: DGGL && DGGL.on ? DGGL.on.name : '', rdy: !!dgOfName(me).gl }); return r; }; };
  try {
    slow = 0; let p = await open(); await p.evaluate(watch);
    ok('the first-generation models are gone', await p.evaluate(() => typeof gl3Frame == 'undefined' && typeof draw3 == 'undefined' && !document.getElementById('impg') && !CHARS.some(c => c.d3)));
    await p.waitForFunction(() => { const d = dgOf(0); return d.gl && [1, -1].every(s => dgOfName(CHARS[(CHR[0] + s + 13) % 13].n).mt == 3); }, null, { timeout: 20000 }); ok('the imps on both sides are ready before you press', true);
    /* round once, slowly served */
    slow = 500; const seen = new Set(), wait = []; await p.evaluate(() => { WW.length = 0; });
    for (let i = 0; i < 13; i++) { const t0 = Date.now(); await p.evaluate(() => document.querySelector('#scrI [data-ch="1"]').click()); await p.waitForFunction(() => { const w = WW[WW.length - 1]; return w && w.me == CHARS[CHR[0]].n && w.rdy && w.px > 2; }, null, { timeout: 15000 }); wait.push(Date.now() - t0); seen.add(await p.evaluate(() => CHARS[CHR[0]].n));
      if (process.env.SHOT && i % 4 == 0) await p.screenshot({ path: path.join(process.env.SHOT, (process.env.PHONE ? 'ph' : 'dk') + '-switch' + i + '.png') }); await p.waitForTimeout(i % 3 ? 900 : 60); }
    let w = await p.evaluate(() => WW), wrong = w.filter(f => f.n != 1 || !f.dgc || (f.px && f.on != f.me) || (!f.rdy && f.px));
    ok('all 13 come round on a slow connection, each with its own model', seen.size == 13, [...seen]); ok('in ' + w.length + ' frames never another drawing, never two at once', w.length > 60 && !wrong.length, wrong.slice(0, 3)); ok('one 3D canvas for all of them', await p.evaluate(() => CTX <= 1 && document.querySelectorAll('.dgc').length == 1), await p.evaluate(() => CTX));
    ok('the fog of war note sits under its setting, not on the imp page', await p.evaluate(() => { const f = document.getElementById('fwsm'); return !!f.previousElementSibling.querySelector('#fw') && !f.getClientRects().length; }));
    /* a locked imp is only a shape, from the very first frame; an unlocked one is never dimmed; winning it brings it out */
    slow = 0; await p.evaluate(() => { window.SIL = []; const _m = dgMenu; dgMenu = function (t) { const r = _m(t), k = CHR[0], vis = [...document.querySelectorAll('#impw canvas')].find(c => getComputedStyle(c).display != 'none'); SIL.push([CHARS[k].n, !!(impSoon(k) || impLockLv(k)), /brightness\(0\)/.test(getComputedStyle(vis).filter)]); return r; }; });
    for (let i = 0; i < 13; i++) { await p.evaluate(() => document.querySelector('#scrI [data-ch="1"]').click()); await p.waitForTimeout(350); if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, (process.env.PHONE ? 'ph' : 'dk') + '-sil-' + await p.evaluate(() => CHARS[CHR[0]].n) + '.png') }); }
    const sil = await p.evaluate(() => SIL), lk = new Set(sil.filter(q => q[1]).map(q => q[0])), un = new Set(sil.filter(q => !q[1]).map(q => q[0]));
    ok('locked imps are silhouettes in every frame, unlocked ones never', lk.size > 5 && un.size > 0 && sil.every(q => q[1] == q[2]), [[...lk], [...un], sil.filter(q => q[1] != q[2]).slice(0, 3)]); console.log('     locked:', [...lk].join(' '), '| unlocked:', [...un].join(' '));
    await p.waitForFunction(() => { if (impSoon(CHR[0])) return true; document.querySelector('#scrI [data-ch="1"]').click(); return false; }, null, { polling: 150 }); await p.evaluate(() => { window._ws = wonImp; wonImp = () => true; }); await p.waitForTimeout(900);
    ok('an imp just won shows in full', await p.evaluate(() => !document.getElementById('impw').classList.contains('silh'))); await p.evaluate(() => { wonImp = _ws; });
    /* hammering the arrow */
    await p.evaluate(() => { WW.length = 0; let n = 0; window.HM = setInterval(() => { document.querySelector('#scrI [data-ch="1"]').click(); if (++n > 20) { clearInterval(HM); HM = 0; } }, 45); }); await p.waitForFunction(() => !HM && WW[WW.length - 1].px > 2, null, { timeout: 20000 });
    w = await p.evaluate(() => WW); wrong = w.filter(f => f.n != 1 || !f.dgc || (f.px && f.on != f.me)); ok('pressing the arrow very fast: the same', !wrong.length, wrong.slice(0, 3)); ok('at most five imps kept on the graphics card', await p.evaluate(() => Object.values(DGS).filter(d => d.gl).length) <= 5);
    /* the browser takes the 3D canvas away */
    await p.evaluate(() => { window.OLD = DGGL.cv; DGGL.gl.getExtension('WEBGL_lose_context').loseContext(); }); await p.waitForFunction(() => DGGL && DGGL.cv !== OLD && WW[WW.length - 1].px > 2, null, { timeout: 8000 }).then(() => ok('the imp comes back when the browser drops its 3D canvas', true), () => ok('the imp comes back when the browser drops its 3D canvas', false)); await p.context().close();
    /* a first visit on a slow connection: icons and logo wait for the new look */
    slow = 1200; p = await open(() => { window.FLAT = 0; }); const flat = await p.evaluate(() => { const ink = u => new Promise(r => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 80; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, 80, 80).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; r(n); }; im.src = u; }); const d = dgOf(0); return ink(IMP[0]).then(n => [d.ok, n]); });
    ok('icons stay empty until the new sheet is in', flat[0] || flat[1] == 0, flat); await p.waitForFunction(() => dgOf(0).ok, null, { timeout: 15000 }); await p.waitForTimeout(500); ok('then they show the imp', await p.evaluate(() => IMP[0].length > 1500)); await p.context().close();
    /* no 3D on the device: the still picture of the same, new imp */
    slow = 0; p = await open(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k) { return /webgl/.test(k) ? null : g.apply(this, arguments); }; }); await p.waitForFunction(() => dgOf(0).ok, null, { timeout: 15000 }); await p.evaluate(() => document.querySelector('#scrI [data-ch="1"]').click()); await p.waitForFunction(() => dgOf(0).ok, null, { timeout: 15000 }); await p.waitForTimeout(400);
    ok('without 3D the new still picture shows', await p.evaluate(() => { const c = document.getElementById('impc'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return getComputedStyle(c).display != 'none' && n > 2000; }));
    console.log('     press to picture on a slow connection, ms:', wait.join(' '));
  } catch (e) { bad++; console.log('FAIL', String(e.message).split('\n')[0]); }
  ok('no script errors', !errs.length, errs.slice(0, 3)); await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
