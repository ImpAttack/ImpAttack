/* Music: every track is heard within a second of starting (the boss track once began with 27 seconds of silence), and on boss levels the boss track starts with the fight: a normal track plays until the boss's opening bubbles are closed.
   And when the last boss drops, the victory track cuts in.   BEATEN=1 node tests/music.js [level ...]   only that last part.   node tests/music.js   Needs CHROME_PATH */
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
      ok(f + ' starts at once', v.start < 1 && v.len > (f == 'lose.m4a' ? 15 : 60), v); if (/boss|menu/.test(f)) ok(f + ' loops without a gap', v.start + v.end < 1, v);
    }
    /* [level, where the fight is triggered (none: right after the opening talk)] */
    const only = process.argv.length > 2 ? process.argv.slice(2).map(Number) : null;
    for (const [l, at] of process.env.BEATEN ? [] : [[5, [15, 14]], [10, [13, 9]], [15], [20, [14, 18]], [25, [15, 19]], [30, [16, 21]], [35, [15, 19]], [40, [16, 20]], [45, [16, 20]], [50, [16, 21]], [55, [13, 17]], [60], [65], [70], [75, [24, 33]], [80, [21, 26]], [85, [22, 30]], [90, [23, 27]], [95, [24, 32]], [100, [26, 32]], [910, [24, 95]], [14], [16]].filter(q => !only || only.includes(q[0]))) {
      const boss = l % 5 == 0, v = await p.evaluate(async ([l, at, boss]) => {
        startCampaign0(l); const t0 = performance.now(), isB = () => !!MUS && /boss/.test(MUS.src), q = G.ps[0]; let talk = 0, early = 0, moved = 0, last = 0, on = 0, quiet0 = 0;
        const first = { boss: isB(), src: MUS.src.split('/').pop() };
        while (performance.now() - t0 < 45000) { await new Promise(r => setTimeout(r, 30)); if (!G || G.over) break; const n = performance.now(); q.hp = 100; q.alive = true;
          if (isB()) { on = n; if (G.hold) early = 1; break; }
          if (G.hold) { talk++; last = n; if (!(G.hold.wait > 0)) clrHold(); }
          else if (at && !moved && n - last > 1500 && G.cp.topen !== undefined || at && !moved && n - t0 > 9000) { moved = 1; let b = null, d = 1e9; for (let y = 1; y <= at[1]; y++) for (let x = 1; x < W - 1; x++) if (G.grid[y][x] === 0 && !(G.water[y] && G.water[y][x]) && !(G.lava[y] && G.lava[y][x]) && (l != 55 || x >= 12)) { const e = Math.hypot(x - at[0], y - at[1]); if (e < d) { d = e; b = [x, y]; } } const a = G.ps[0]; a.x = a.rx = a.px = b[0]; a.y = a.ry = a.py = b[1]; last = Math.max(last, performance.now()); /* the wait before walking in is the test's own */ }
          if (!boss && n - t0 > 6000) break; }
        const m = MUS; await new Promise(r => setTimeout(r, 900)); return { first, talk, early, waited: on ? Math.round(on - last) : -1, moved, boss: isB(), on: !!MUS && !MUS.paused, at: +MUS.currentTime.toFixed(1), vol: +MUS.volume.toFixed(2), same: m === MUS, hold: !!G.hold }; }, [l, at, boss]);
      if (boss) ok('level ' + l + ': the boss track starts when the talking is over and the fight begins', !v.first.boss && v.talk > 0 && !v.early && v.waited >= 0 && v.waited < (at ? 1000 : 1600) && v.boss && v.on && v.at > .3 && v.vol > 0 && v.same, v);
      else ok('level ' + l + ' keeps a normal track', !v.first.boss && !v.boss && v.on, v);
    }
    /* the boss is beaten: the boss track stops at once and the victory track plays from its start, only when the LAST boss has dropped; when it ends, a normal track follows */
    for (const l of (only ? only.filter(l => l % 5 == 0) : [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 905, 910])) {
      const v = await p.evaluate(async l => {
        const w = ms => new Promise(r => setTimeout(r, ms)), src = () => MUS ? MUS.src.split('/').pop() : ''; window.cineOffer = () => { }; /* the scene after a boss has its own test */ startCampaign0(l); const t0 = performance.now(), q = G.ps[0]; const iv = setInterval(() => { if (G && G.ps && !G.over) { q.hp = 100; q.alive = true; if (G.hold && !(G.hold.wait > 0)) clrHold(); } }, 30);
        if (l == 20) { G.gk = G.gk || { x: 14, y: 5, nx: 14, ny: 5, pr: 1, fx: 14, fy: 5, t: 1e9, intro: 9, st: 0, sm: 0, tgt: null, hoard: 0, kills: 0, state: 'run', dead: 0, face: 1, prev: null, ph: 0, stuck: 0 }; }
        await w(400); G.bfm = 1; const c = G.cp, big = G.kboss; await w(500); const before = src(), bvol = MUS.volume; let half = '';
        if (l == 25) { c.fight = 1; c.a2 = 1; G.mons.push(cMon('gol', 4, 4)); G.cGol.sleep = 0; monKill(G.cGol, q); await w(350); half = src(); }
        if (l == 910) { c.s1 = c.e1 = 1; monKill(G.mons.find(m => m.k == 'cmd'), q); await w(350); c.s2 = c.e2 = 1; monKill(G.mons.find(m => m.k == 'exe'), q); await w(350); half = src(); }
        const t1 = performance.now(), m0 = MUS;
        if (l == 5) c.bdead = 1; else if (l == 10) monKill(G.cGol, q); else if (l == 15) c.kdead = 1; else if (l == 20) gkDie(G.gk, 'lava'); else if (l == 25) G.mons.filter(m => m.k == 'gol').forEach(m => m.alive && monKill(m, q)); else if (l == 30) { const b = cMon('msh', 16, 5); G.mons.push(b); G.kboss = b; await w(200); half = src(); monKill(b, q); } else if (l == 60) c.fall = 1; else if (l == 65) c.dead = 1; else if (l == 70) G.zteam.won = 1, G.zteam.t = 3; else if (l == 905) c.dn = 1; else if (l == 910) { c.s3 = 1; monKill(G.mons.find(m => m.k == 'idl'), q); } else monKill(G.kboss, q);
        let ms = -1; while (performance.now() - t1 < 4000) { await w(20); if (/victory/.test(src())) { ms = Math.round(performance.now() - t1); break; } }
        const m = MUS; await w(700); const r = { before, bvol: +bvol.toFixed(3), half, ms, stopped: m0 !== m && m0.paused, on: !m.paused && m === MUS, at: +m.currentTime.toFixed(1), vol: +m.volume.toFixed(3) };
        if (l == 30 || l == 10) { m.onended(); await w(400); r.next = src(); }
        clearInterval(iv); return r; }, l);
      ok('level ' + l + ': the victory track cuts in when the last boss drops', v.ms >= 0 && v.ms < 700 && v.stopped && v.on && v.at > .2 && Math.abs(v.vol - .3 * 2.99) < .002 && Math.abs(v.bvol - .3 * 2.756) < .002 && !/victory/.test(v.before + v.half) && /boss/.test(v.before) && (v.next === undefined || /drips/.test(v.next)), v);
    }
    ok('no page errors', !errs.length, errs.slice(0, 2));
  } catch (e) { bad++; console.log('FAIL', String(e.message).slice(0, 400)); }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
