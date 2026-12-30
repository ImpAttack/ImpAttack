/* The painted HUD windows (hud/): they load, keep clear of each other, the pause button and the goal box at many screen sizes, the buttons sit in the bar's sockets,
   and the plain plates stand in when a picture is missing.
   node tests/hud-windows.js   Needs CHROME_PATH */
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..'), pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); }); await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] }), url = 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1&nosticks=1', errs = [];
  try {
    for (const [name, opt, sizes, miss] of [['PC', {}, [[1920, 1080], [1280, 720], [1024, 768]], 0], ['phone', { hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, [[932, 430], [844, 390], [740, 360], [667, 375], [568, 320]], 0], ['PC without the pictures', {}, [[1280, 720]], 1]]) {
      const p = await (await b.newContext({ viewport: { width: sizes[0][0], height: sizes[0][1] }, ...opt })).newPage(); p.on('pageerror', e => errs.push(e.message)); if (miss) await p.route('**/hud/*', r => r.abort());
      await D.open(p, url); await D.startLevel(p, 50); await p.waitForTimeout(1200);
      for (const [w, h] of sizes) {
        await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500);
        const r = await p.evaluate(() => {
          const c = cv.getBoundingClientRect(), z = c.width / VW, box = s => { const e = document.querySelector(s); if (!e || getComputedStyle(e).display == 'none') return null; const r = e.getBoundingClientRect(); return r.width > 4 ? [(r.left - c.left) / z, (r.top - c.top) / z, r.width / z, r.height / z] : null; };
          const H = hudRects(), all = { card: H[0], clock: H[1], bar: H[2], pause: box('#phpz'), goal: box('#cmsg') }, k = Object.keys(all).filter(q => all[q]), hits = [];
          for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) { const a = all[k[i]], b = all[k[j]]; if (a[0] < b[0] + b[2] - 2 && a[0] + a[2] > b[0] + 2 && a[1] < b[1] + b[3] - 2 && a[1] + a[3] > b[1] + 2) hits.push([k[i], k[j]]); }
          for (const q of k) { const a = all[q]; if (a[0] + a[2] > VW + 2 || a[1] + a[3] > VH + 2) hits.push([q, 'off the screen']); }
          return { hits, art: ['ring', 'card', 'clock'].map(huaOk).concat(H[2] ? huaOk('bar') : []), slots: SKTIP.r.length, all };
        });
        ok(name + ' ' + w + 'x' + h + ': no window touches another or leaves the screen', !r.hits.length, r);
        ok(name + ' ' + w + 'x' + h + (miss ? ': the plain plates are used' : ': the pictures are there'), r.art.every(v => v === !miss), r.art);
        if (name != 'phone') ok(name + ' ' + w + 'x' + h + ': the buttons can still be pointed at', r.slots >= 3, r.slots);
      }
      await p.context().close();
    }
    /* the menu in the same look: every part is a picture that loads, the window stays on the screen, the gem is not squashed */
    for (const [w, h, m] of [[1600, 900, 0], [1024, 700, 0], [844, 390, 1], [667, 375, 1], [568, 320, 1]]) {
      const p = await (await b.newContext({ viewport: { width: w, height: h }, ...(m ? { hasTouch: true, isMobile: true } : {}) })).newPage(); p.on('pageerror', e => errs.push(e.message)); await D.open(p, url); await p.waitForTimeout(700); const got = {};
      for (const t of ['imp', 'lair', 'match']) { await p.evaluate(t => document.querySelector('#phtabs [data-t=' + t + ']').click(), t); await p.waitForTimeout(500);
        got[t] = await p.evaluate(async t => { const M = document.getElementById('menu'), e = t == 'match' ? M.querySelector('details.setup') : document.getElementById('home'), r = e.getBoundingClientRect(), bar = document.getElementById('phbar').getBoundingClientRect(), gem = getComputedStyle(M, '::before'), url = [...new Set([...M.querySelectorAll('*')].map(q => getComputedStyle(q)).flatMap(c => (c.borderImageSource + c.backgroundImage).match(/hud\/m-[a-z-]+\.webp/g) || []))], miss = [];
          for (const u of url) if (!(await fetch(u)).ok) miss.push(u); return { l: r.left, r: r.right, h: r.height, low: r.bottom <= bar.top + 1 && bar.bottom <= innerHeight + 1, wide: document.documentElement.scrollWidth, gem: parseFloat(gem.height), parts: url.length, miss }; }, t); }
      ok('menu ' + w + 'x' + h + ': all three tabs fit and their pictures load', Object.values(got).every(q => q.l >= 0 && q.r <= w && q.wide <= w && q.low && q.gem >= 34 && q.h >= 60 && q.parts >= 5 && !q.miss.length), got); await p.context().close();
    }
    ok('no page errors', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', e.message); }
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
