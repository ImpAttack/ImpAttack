/* Music: every track is heard within a second of starting (the boss track once began with 27 seconds of silence), and on boss levels the boss track starts with the fight: a normal track plays until the boss's opening bubbles are closed.
   node tests/music.js   Needs CHROME_PATH */
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav' };
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, JSON.stringify(v)); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await D.open(p, 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1');
    for (const f of fs.readdirSync(path.join(ROOT, 'music'))) {
      const v = await p.evaluate(async f => { const d = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await (await fetch('./music/' + f)).arrayBuffer()), a = d.getChannelData(0), r = d.sampleRate; let i = 0, j = a.length - 1; while (i < a.length && Math.abs(a[i]) < .003) i++; while (j > 0 && Math.abs(a[j]) < .003) j--; return { start: +(i / r).toFixed(2), end: +((a.length - j) / r).toFixed(2), len: Math.round(d.duration) }; }, f);
      ok(f + ' starts at once', v.start < 1 && v.len > 60, v); if (/boss|menu/.test(f)) ok(f + ' loops without a gap', v.start + v.end < 1, v);
    }
    /* [level, where the fight is triggered (none: right after the opening talk)] */
    for (const [l, at] of [[15], [20, [14, 18]], [25, [15, 19]], [30, [16, 21]], [35, [15, 19]], [40, [16, 20]], [45, [16, 20]], [50, [16, 21]], [55, [13, 17]], [60], [65], [70], [75, [24, 33]], [910, [24, 95]], [14], [16]]) {
      const boss = l % 5 == 0, v = await p.evaluate(async ([l, at, boss]) => {
        startCampaign0(l); const t0 = performance.now(), isB = () => !!MUS && /boss/.test(MUS.src), q = G.ps[0]; let talk = 0, early = 0, moved = 0, last = 0, on = 0, quiet0 = 0;
        const first = { boss: isB(), src: MUS.src.split('/').pop() };
        while (performance.now() - t0 < 45000) { await new Promise(r => setTimeout(r, 30)); if (!G || G.over) break; const n = performance.now(); q.hp = 100; q.alive = true;
          if (isB()) { on = n; if (G.hold) early = 1; break; }
          if (G.hold) { talk++; last = n; if (!(G.hold.wait > 0)) clrHold(); }
          else if (at && !moved && n - last > 1500 && G.cp.topen !== undefined || at && !moved && n - t0 > 9000) { moved = 1; let b = null, d = 1e9; for (let y = 1; y <= at[1]; y++) for (let x = 1; x < W - 1; x++) if (G.grid[y][x] === 0 && !(G.water[y] && G.water[y][x]) && !(G.lava[y] && G.lava[y][x]) && (l != 55 || x >= 12)) { const e = Math.hypot(x - at[0], y - at[1]); if (e < d) { d = e; b = [x, y]; } } const a = G.ps[0]; a.x = a.rx = a.px = b[0]; a.y = a.ry = a.py = b[1]; }
          if (!boss && n - t0 > 6000) break; }
        const m = MUS; await new Promise(r => setTimeout(r, 900)); return { first, talk, early, waited: on ? Math.round(on - last) : -1, moved, boss: isB(), on: !!MUS && !MUS.paused, at: +MUS.currentTime.toFixed(1), vol: +MUS.volume.toFixed(2), same: m === MUS, hold: !!G.hold }; }, [l, at, boss]);
      if (boss) ok('level ' + l + ': the boss track starts when the talking is over and the fight begins', !v.first.boss && v.talk > 0 && !v.early && v.waited >= 0 && v.waited < (at && l != 910 ? 1000 : 1600) && v.boss && v.on && v.at > .3 && v.vol > 0 && v.same, v);
      else ok('level ' + l + ' keeps a normal track', !v.first.boss && !v.boss && v.on, v);
    }
    ok('no page errors', !errs.length, errs.slice(0, 2));
  } catch (e) { bad++; console.log('FAIL', String(e.message).slice(0, 400)); }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
