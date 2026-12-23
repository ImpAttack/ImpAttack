/* The event switches in Settings: grouped by biome, all of them there, visible and saved, and an event that is switched off never gets picked in its biome.
   node tests/event-switches.js   (SHOT=<folder>)   Needs CHROME_PATH */
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] });
  try {
    await Promise.all([['desktop', { viewport: { width: 1100, height: 1000 } }], ['phone', { viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true }]].map(async ([nm, o]) => {
      const p = await (await b.newContext(o)).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await D.open(p, 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1'); await p.waitForTimeout(500);
      await p.evaluate(() => { [...document.querySelectorAll('button')].find(b => b.textContent.trim() == 'Settings' && b.getClientRects().length).click(); document.querySelectorAll('#setup, #evbox').forEach(d => d.open = true); document.getElementById('evbox').scrollIntoView(); }); await p.waitForTimeout(300);
      if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, 'events-' + nm + '.png') });
      const v = await p.evaluate(() => { const box = document.getElementById('evbox').getBoundingClientRect(), g = [...document.querySelectorAll('.evg')].map(d => d.firstChild.textContent + ': ' + [...d.querySelectorAll('label')].map(l => l.firstChild.textContent.trim()).join(', '));
        const out = [...document.querySelectorAll('.evg label')].filter(l => { const r = l.getBoundingClientRect(), s = l.querySelector('select').getBoundingClientRect(); return !r.width || s.right > box.right + 1 || s.left < box.left; }).length;
        const set = (id, x) => { const e = document.getElementById(id); e.value = x; e.onchange(); }, pick = (bio, land) => { const n = {}; for (let i = 0; i < 25; i++) { window.DSLAND = land; S.bio = bio; newGame(4, 1); /* the Caves pick at the first tick */ if (!G.evPlan) evInit(); for (const e of G.evPlan || []) n[e.k || e[0] || e.e || JSON.stringify(e)] = 1; } return Object.keys(n); };
        const all = pick('d', 'mtn'); set('avw', '0'); set('ssw', '0'); const off = [S.avaOff, S.ssOff], des = pick('d', 'mtn'); set('avw', '1'); set('ssw', '1'); set('bw', '0'); const cave = pick('c'); set('bw', '1'); return { g, out, off, all, des, cave, on: [S.avaOff, S.ssOff, S.bhOff] }; });
      ok(nm + ': grouped by biome', v.g.join(' | ') == 'The Desert: Sandstorm, Quicksand, Rockslide | The Caves: Fissures, Lava Spouts, Black Hole | The Caves and The Desert: Sand Worm | The Caves and The Kingdom: Knights, Goblin King | Every biome: Water Spouts, Gas Veins | The Caves: Tremors', v.g);
      ok(nm + ': every switch fits', v.out == 0, v.out); ok(nm + ': switches are saved', v.off.join() == '1,1' && v.on.join() == '0,0,0', [v.off, v.on]);
      ok(nm + ': an event switched off never strikes', v.all.includes('ava') && v.all.includes('ss') && v.des.length > 0 && !v.des.includes('ava') && !v.des.includes('ss') && v.cave.length > 2 && !v.cave.includes('bh'), [v.all, v.des, v.cave]); ok(nm + ': no page errors', !errs.length, errs.slice(0, 2));
    }));
  } catch (e) { bad++; console.log('FAIL', String(e.message).slice(0, 300)); }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
