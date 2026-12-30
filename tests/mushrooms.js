/* Mushrooms grow on rock, sand and crates, berries on leaves: the right one grows in every land, both heal 1 for each of the wall's nine parts, and fire burns both.   node tests/mushrooms.js   (needs CHROME_PATH) */
const R = require('path').join(__dirname, '..'), pw = require(R + '/server/node_modules/playwright'), D = require('./driver.js');
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, JSON.stringify(v)); };
/* level: does it have mushrooms? 28 hedges, 59 mountains, 61 desert, 66 oasis, 73 jungle, 90 forge */
const L = [[28, 0], [59, 1], [61, 1], [66, 0], [73, 0], [90, 1]];
(async () => {
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] });
  await Promise.all([['desktop', { viewport: { width: 1000, height: 640 } }], ['phone', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]].map(async ([nm, o]) => {
    const p = await (await b.newContext(o)).newPage(), er = []; p.on('pageerror', e => er.push(e.message)); await D.open(p, 'file:///' + R.replace(/\\/g, '/') + '/index.html?nogate=1');
    for (const [l, m] of L) {
      const v = await p.evaluate(async l => { S.kseen = S.kseen || {}; for (const k in MON) S.kseen[k] = 1; startCampaign0(l); G.fogOn = false; const q = G.ps[0], says = [], n0 = note; let n = 0; for (let y = 2; y < H - 2 && n < 2; y++) for (let x = 2; x < W - 2 && n < 2; x++) if (G.grid[y][x] === 0 && Math.hypot(x - q.x, y - q.y) > 3) { G.grid[y][x] = 2; G.hp[y][x] = 120; G.kber.add(x + ',' + y); (window.__t = window.__t || []).push([x, y]); n++; }
        const t = window.__t.splice(0), sh = kShroom() ? 1 : 0, be = 1 - sh;
        note = (x, y, s) => says.push(s); try { q.hp = 50; hit(t[0][0], t[0][1], 900, q, 1); const h = q.hp; KFIRE = 1; hit(t[1][0], t[1][1], 900, q); KFIRE = 0; return { sh, be, h, h2: q.hp, says }; } finally { note = n0; KFIRE = 0; } }, l);
      ok(nm + ' level ' + l + ': ' + (m ? 'mushrooms' : 'berries'), v.sh == m && v.be == 1 - m && v.h == 59 && v.h2 == 59 && v.says.includes(m ? '+9 HP mushrooms!' : '+9 HP berries!') && v.says.includes(m ? 'Mushrooms burnt!' : 'Berries burnt!'), v);
    }
    ok(nm + ': no page errors', !er.length, er.slice(0, 2));
  }));
  await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message.slice(0, 400)); process.exit(1); });
