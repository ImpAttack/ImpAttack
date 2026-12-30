/* The imps' own voices (sounds/voices.pak): every take decodes, starts at once and is as loud as its neighbours; hit, death, gold and laugh come from the right imp at the right moment; imps
   without recordings keep the old sounds; the chicken has its own sounds; one voice at a time for each imp. (Online: sounds.js.)   node tests/voices.js   Exit code 0 when everything passes. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const EXE = process.env.CHROME_PATH || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f));
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
let bad = 0; const res = (n, ok, i) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok || i === undefined ? '' : '  ' + JSON.stringify(i))); };
const pack = f => { const b = fs.readFileSync(path.join(ROOT, 'sounds', f)); return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0))); };
const IMPS = [...new Set(Object.keys(pack('voices.pak')).map(k => k.split('_')[0]))].filter(i => i != 'chicken'), CHK = { chicken_transform: 1, chicken_death: 1, chicken_walking: 3 }, WHAT = ['death', 'gold', 'hit', 'laugh'];
(async () => {
  res('all 13 imps have three takes of all four, the chicken has its five, in both files', IMPS.length == 13 && ['voices.pak', 'voices-mp3.pak'].every(f => { const x = pack(f); return Object.keys(x).length == IMPS.length * 4 + 3 && Object.keys(CHK).every(k => x[k] && x[k].length == CHK[k]) && IMPS.every(i => WHAT.every(w => x[i + '_' + w] && x[i + '_' + w].length == 3)); }), IMPS);
  const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; } fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1', b = await pw.chromium.launch({ executablePath: EXE, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  await Promise.all([['desktop ', { viewport: { width: 1000, height: 700 } }], ['phone ', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]].map(async ([ph, o]) => {
    const p = await (await b.newContext(o)).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await D.open(p, url);
    const v = await p.evaluate(async () => {
      const w = ms => new Promise(r => setTimeout(r, ms)), o = { faulty: [], loud: {}, said: {} }; audio(); for (let i = 0; i < 200 && !VOX.ix; i++) await w(50);
      const C = new OfflineAudioContext(1, 1, 48000);
      for (const f of ['voices.pak', 'voices-mp3.pak']) { const b = await (await fetch('sounds/' + f)).arrayBuffer(), n = new DataView(b).getUint32(0, true), ix = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
        for (const k in ix) for (const [a, l] of ix[k]) { const x = (await C.decodeAudioData(b.slice(4 + n + a, 4 + n + a + l))).getChannelData(0), W = 5760; let pk = 0, at = -1, e = 0, m = 0; for (let i = 0; i < x.length; i++) { pk = Math.max(pk, Math.abs(x[i])); e += x[i] ** 2 - (i >= W ? x[i - W] ** 2 : 0); m = Math.max(m, e / W); } for (let i = 0; i < x.length && at < 0; i++) if (Math.abs(x[i]) > pk * .1) at = i / 48000;
          const t = k.split('_')[1]; (o.loud[t] = o.loud[t] || []).push(10 * Math.log10(m)); if (pk > 1.15 || at > .2 || x.length < 7000 || x.length > 48000 * 3) o.faulty.push([f, k, +pk.toFixed(2), +at.toFixed(2), x.length]); } }
      for (const t in o.loud) { const l = o.loud[t]; o.loud[t] = +(Math.max(...l) - Math.min(...l)).toFixed(1); }
      newGame(4, 1); evInit(); G.evPlan = []; paused = true; G.mons = []; const P = G.ps[0], Q = G.ps[1], old = []; const c0 = CHR.slice(), f0 = AC.createBufferSource; Q.x = Q.px = Q.rx = P.x + 1; Q.y = Q.py = Q.ry = P.y;
      AC.createBufferSource = function () { const q = f0.call(this), st = q.start; q.start = function () { old.push(q.buffer); return st.apply(q, arguments); }; return q; };
      const fresh = () => { VOX.cur.clear(); old.length = 0; }, cur = q => (VOX.cur.get(q.i) || {}).n || '';
      const R = Math.random; Math.random = () => .1; let t = 100;
      for (const [i, c] of CHARS.entries()) { CHR[0] = i; const r = o.said[c.n.toLowerCase()] = [], one = async (f, q) => { G.time = t += 50; fresh(); f(); const n = cur(P); await w(n ? 25 : 0); r.push(n || (old.length ? 'old' : '')); };
        Object.assign(P, { alive: true, hp: 100, inv: 0, rl: 2, chk: 0 }); await one(() => hurtSfx(P)); await one(() => voxGold(P, 100)); await one(() => { voxPlay(P, 'laugh'); }); await one(() => dieSfx(P)); }
      /* the real moments */
      CHR[0] = CHARS.findIndex(c => c.n == 'Diggler'); CHR[1] = CHARS.findIndex(c => c.n == 'Wick'); const real = o.real = {}; G.time = t += 50; Object.assign(P, { alive: true, hp: 100, inv: 0, bag: 0, chk: 0 }); Object.assign(Q, { alive: true, hp: 100, inv: 0, sh: 0, prt: 0, chk: 0, bag: 0 });
      fresh(); nwHurt(Q, 10, P); real.hit = cur(Q); Q.inv = 0; nwHurt(Q, 5, P); real.thud = VOX.cur.get(1).n; Q.inv = 0; nwHurt(Q, 200, P); real.death = cur(Q); real.killer0 = cur(P); await w(750); real.killer = cur(P);
      fresh(); G.time = t += 50; P.ug = P.tun = null; P.free = false; P.bag = 0; G.tr = [{ x: P.x, y: P.y, v: 100 }]; paused = false; update(1 / 60); paused = true; real.gold = cur(P); real.bag = P.bag;
      fresh(); P.chk = 3; hurtSfx(P); real.chicken = cur(P); P.chk = 0; fresh(); voxPlay(P, 'death'); hurtSfx(P); voxPlay(P, 'gold'); real.first = cur(P); fresh(); voxPlay(P, 'gold'); await w(60); hurtSfx(P); real.cut = cur(P);
      const seq = []; for (let i = 0; i < 12; i++) { fresh(); voxPlay(P, 'hit'); seq.push(VOX.cur.get(0).i); } Math.random = R; const s2 = []; for (let i = 0; i < 40; i++) { fresh(); voxPlay(P, 'hit'); s2.push(VOX.cur.get(0).i); } real.twice = s2.some((q, i) => i && q === s2[i - 1]); real.all = new Set(s2).size;
      /* the chicken: the hex, its walk, its end */
      const K = o.chk = {}, rest = () => { fresh(); G.over = false; Object.assign(Q, { x: P.x + 1, px: P.x + 1, rx: P.x + 1, y: P.y, py: P.y, ry: P.y, alive: true, hp: 100, inv: 0, sh: 0, prt: 0, chk: 0, stn: 0 }); };
      rest(); chkSfx(Q, 'transform'); K.turn = cur(Q); await w(30); chkWalk(Q); K.first = cur(Q); rest(); chkWalk(Q); K.imp = cur(Q); Q.chk = 6; stepSfx(Q); K.walk = cur(Q); await w(120); const m1 = VOX.cur.get(1); chkWalk(Q); K.one = VOX.cur.get(1) === m1;
      const n1 = old.length; nwHurt(Q, 500, P); K.dead = cur(Q); K.alive = Q.alive; await w(120); K.lost = old.slice(n1).some(b => DIE.includes(b));
      rest(); Q.chk = .3; chkWalk(Q); const m2 = VOX.cur.get(1); let end = 0; for (let i = 0; i < 30 && !m2.s; i++) await w(20); if (m2.s) { m2.s.addEventListener('ended', () => end = 1); await w(1300 > m2.s.buffer.duration * 1000 ? 700 : 900); } K.stops = end; Q.chk = 0;
      const ix = VOX.ix; VOX.ix = null; rest(); Q.chk = 3; let c0k = 0; const s0 = sfx0; sfx0 = function (k) { if (k == 'cluck') c0k++; return s0.apply(this, arguments); }; chkSfx(Q, 'transform'); chkSfx(Q, 'death'); chkWalk(Q); K.old = c0k; sfx0 = s0; VOX.ix = ix; rest();
      AC.createBufferSource = f0; c0.forEach((q, i) => CHR[i] = q); return o; });
    res(ph + 'every take decodes, starts at once, never too loud', !v.faulty.length, v.faulty); res(ph + 'the takes of one kind are about equally loud', Object.values(v.loud).every(x => x < 9), v.loud);
    const wrong = Object.entries(v.said).filter(([n, r]) => IMPS.includes(n) ? r.join() != ['hit', 'gold', 'laugh', 'death'].map(k => n + '_' + k).join() : r[0] != 'old' || r[3] != 'old' || r.some(q => q.includes('_'))); res(ph + 'each imp speaks with its own voice, the others keep the old sounds', Object.keys(v.said).length == 13 && !wrong.length, wrong);
    const r = v.real; res(ph + 'a hit, a death, the laugh of the killer after it, gold picked up', r.hit == 'wick_hit' && r.death == 'wick_death' && !r.killer0 && r.killer == 'diggler_laugh' && r.gold == 'diggler_gold' && r.bag > 0, r);
    const K = v.chk; res(ph + 'the chicken: its own sound when it turns, walks and falls, one line at a time, quiet again as an imp; the old cluck without recordings', K.turn == 'chicken_transform' && K.first == 'chicken_transform' && !K.imp && K.walk == 'chicken_walking' && K.one && K.dead == 'chicken_death' && !K.alive && !K.lost && K.stops && K.old == 2, K);
    res(ph + 'a chicken has no imp voice; death goes before all, a hit before gold; never the same take twice in a row', !r.chicken && r.first == 'diggler_death' && r.cut == 'diggler_hit' && !r.twice && r.all == 3, r); res(ph + 'no page errors', !errs.length, errs.slice(0, 2));
  }));
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
