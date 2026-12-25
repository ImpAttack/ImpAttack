/* The normal view's detailed pictures (land2d/): every land gets its own ground, walls, plants and water, they show without a reload, the picture stays clear (floor and walls differ), no red on the ground,
   and without the files the drawn pictures stay.   node tests/lands-art.js   Needs CHROME_PATH */
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, JSON.stringify(v)); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const U = 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1', b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] });
  const go = async (nm, o, block) => {
    const p = await (await b.newContext(o)).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); if (block) await p.route('**/land2d/**', r => r.abort()); await D.open(p, U);
    const v = await p.evaluate(async block => {
      const w = ms => new Promise(r => setTimeout(r, ms)), out = {}, sum = c => { const d = c.getContext('2d').getImageData(0, 0, 320, 320).data; let R = 0, G_ = 0, B = 0, red = 0; for (let i = 0; i < d.length; i += 4) { R += d[i]; G_ += d[i + 1]; B += d[i + 2]; if (d[i] > 95 && d[i] > d[i + 1] * 1.9 && d[i] > d[i + 2] * 1.9) red++; } const n = d.length / 4; return [R / n, G_ / n, B / n, red / n]; };
      S.fog = 0; S.kseen = {}; for (const k in MON) S.kseen[k] = 1;
      for (const [n, bio, land, wall, camp] of [['kingdom', 'k', '', () => KT.hedge], ['des', 'd', 'des', () => KT3.des.s], ['oas', 'd', 'oas', () => KT3.oas.s], ['jun', 'd', 'jun', () => KT3.jun.s], ['mtn', 'd', 'mtn', () => KT3.mtn.s], ['swamp', '', '', () => KT2.reed, 41], ['wood', '', '', () => KT.hedge, 37], ['castle', '', '', () => KT.crate, 33]]) {
        if (camp) startCampaign0(camp); else { S.bio = bio; window.DSLAND = land; newGame(4, 1); evInit(); G.evPlan = []; G.subPlan = []; } document.getElementById('menu').classList.add('hide'); cv.style.display = ''; resizeView();
        const L = l2dOf(G.kz == 'i' ? 'ki' : G.kzt || 'ko'), floor = L.grass || L.marsh || L.wood || L.flag || L[G.kzt + 'g'], c0 = G.ps[0]; for (let i = 0; i < 60; i++) { draw(); if (Object.keys(L).every(k => L2D.st[k] == 2) && (G.kz == 'i' || L2D.pr) && L2D.gl) break; await w(50); if (block && i > 8) break; }
        draw(); const f = sum(floor), a = sum(wall()); out[n] = { ready: Object.keys(L).every(k => L2D.st[k] == 2), n: Object.keys(L).length, diff: Math.round(Math.hypot(f[0] - a[0], f[1] - a[1], f[2] - a[2])), red: +Math.max(f[3], n == 'des' ? 0 : a[3]).toFixed(4) };
        const t0 = GLY.v; draw(); draw(); out[n].still = GLY.v - t0; }
      out.props = !!L2D.pr; out.neg = (() => { const s = PSH_ON; let v = 0; const _k = kPropV; kPropV = z => { if (z != 'lav') v++; /* the forge's two plants are drawn by code */ }; G.kds && 0; const g_ = g; GMAIN && (g = GMAIN); for (let h = -40; h < 40; h++) for (const z of ['des', 'mtn', 'oas', 'jun']) kProp(z, 50, 50, 1, h); g = g_; kPropV = _k; PSH_ON = s; return v; })();
      out.vote = ['c', 'k', 'd'].map(k => (bioPic(k) || '').length > 3000); return out; }, block);
    const L = Object.entries(v).filter(([, q]) => q && q.n); if (block) ok(nm + ': without the files the drawn pictures stay and nothing breaks', L.length == 8 && L.every(([, q]) => !q.ready && q.diff > 5) && !v.props && !errs.length, [L.map(([k, q]) => k + q.diff), errs.slice(0, 2)]);
    else { ok(nm + ': all eight lands get their pictures', L.length == 8 && L.every(([, q]) => q.ready) && v.props, L.map(([k, q]) => k + ':' + q.n)); ok(nm + ': floor and walls are easy to tell apart, and nothing on the ground is red', L.every(([, q]) => q.diff >= 14 && q.red < .002), L.map(([k, q]) => [k, q.diff, q.red]));
      ok(nm + ': the ground is painted once, not every frame', L.every(([, q]) => q.still <= 1), L.map(([, q]) => q.still)); ok(nm + ': every plant uses the new pictures', v.neg == 0, v.neg); ok(nm + ': the vote pictures are there', v.vote.every(Boolean), v.vote); ok(nm + ': no page errors', !errs.length, errs.slice(0, 2)); } };
  const de = { viewport: { width: 1200, height: 750 } }, ph = { viewport: { width: 812, height: 375 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
  await Promise.all([go('desktop', de), go('phone', ph), go('desktop', de, 1)].map(q => q.catch(e => { bad++; console.log('FAIL', e.message.slice(0, 300)); })));
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
