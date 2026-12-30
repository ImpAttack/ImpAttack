/* Dying in a campaign level: the retry screen cuts every other track and plays music/lose.m4a once, as loud as the victory track; Retry and the map end it. Normal, boss, secret and Gauntlet levels, desktop and phone.   node tests/lose-music.js   Needs CHROME_PATH */
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav' };
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  await Promise.all([['desktop', { viewport: { width: 1280, height: 720 } }], ['phone', { viewport: { width: 812, height: 375 }, isMobile: true, hasTouch: true }]].map(async ([n, o]) => { try {
    const p = await (await b.newContext(o)).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await D.open(p, 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1');
    await p.evaluate(() => { campLockedLv = () => false; }); /* a new player has not reached these levels */
    const die = (l, boss) => p.evaluate(async ([l, boss]) => { const w = ms => new Promise(r => setTimeout(r, ms)); startCampaign0(l); await w(500); if (boss) { G.bfm = 1; await w(400); } const m0 = MUS, was = MUS.src.split('/').pop(), t = performance.now(); if (G.hold) clrHold(); campFail(); let ms = -1; while (performance.now() - t < 3000) { if (MUS && MUS._lose) { ms = performance.now() - t; break; } await w(10); } const m = MUS; await w(700);
      return { was, ms: Math.round(ms), cut: m0 !== m && m0.paused, on: MUS === m && !m.paused, at: m.currentTime, vol: m.volume, loop: m.loop, card: cwEl.innerText.slice(0, 40), ac: AC && AC.state }; }, [l, boss]);
    for (const [l, boss] of [[12], [15, 1], [1008], [901]]) { const v = await die(l, boss); ok(n + ' level ' + l + ': the retry screen cuts the music and plays the track', v.ms >= 0 && v.ms < 800 && v.cut && v.on && v.at > .2 && Math.abs(v.vol - .978) < .002 && !v.loop && !/lose/.test(v.was) && (!boss || /boss/.test(v.was)), v);
      if (l == 901) continue; const r = await p.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)), m = MUS; document.getElementById('cwre').click(); await w(900); return [m.paused, !!MUS && !MUS._lose && !MUS.paused, !!G && !G.over]; }); ok(n + ' level ' + l + ': Retry ends it and the level has its music', r.every(Boolean), r); }
    await p.evaluate(() => { document.getElementById('gwbk').click(); }); await p.waitForTimeout(400); ok(n + ': leaving ends it', await p.evaluate(() => !MUS || MUS.paused)); 
    await die(12); const e = await p.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)), m = MUS; const t = performance.now(); while (!m.ended && performance.now() - t < 22000) await w(100); await w(500); const a = [m.ended, MUS === m]; document.getElementById('cwmp').click(); await w(400); return a.concat(!MUS || MUS.paused); }); ok(n + ': it plays once, then quiet until you choose', e.every(Boolean), e);
    ok(n + ': no page errors', !errs.length, errs.slice(0, 2));
  } catch (e) { ok(n + ' ran', 0, String(e.stack || e).slice(0, 500)); } }));
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
