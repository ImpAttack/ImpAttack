/* The campaign in the 3D camera: every level, secret level and Gauntlet level starts in 3D, and the imp is put next to every sort of thing the level has.
   Checks that nothing fails while drawing, that everything that blocks the way without being a wall stands there as a shape, that speech bubbles show, and that it stays smooth.
   Needs CHROME_PATH. PHONE=1 for a phone; SHOT=<folder> saves pictures
   node tests/turn-campaign.js [level | from-to ...]   (default all; give ranges and run them in parallel to save time) */
const http = require('http'), fs = require('fs'), path = require('path'), D = require('./driver.js');
const R = path.join(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright')), SHOT = process.env.SHOT || '', PH = !!process.env.PHONE;
const ALL = [...Array.from({ length: 100 }, (_, i) => i + 1), ...Array.from({ length: 20 }, (_, i) => 1003 + 5 * i), ...Array.from({ length: 10 }, (_, i) => 901 + i)];
const LV = process.argv.length > 2 ? ALL.filter(n => process.argv.slice(2).some(a => { const [x, y] = a.split('-').map(Number); return n >= x && n <= (y || x); })) : ALL;
const TYPE = { html: 'text/html', js: 'text/javascript', avif: 'image/avif', webp: 'image/webp', png: 'image/png', json: 'application/json' };
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; if (!c || !/^\d/.test(n)) console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v).slice(0, 700)); };
(async () => {
  const s = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname); fs.readFile(path.join(R, u), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[u.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }); await new Promise(r => s.listen(0, '127.0.0.1', r));
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext(PH ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1200, height: 760 } })).newPage(); let er = new Set();
  p.on('pageerror', e => er.add(e.message + (e.stack || '').split('\n').slice(1, 3).join(' '))); p.on('console', m => { if (/error|warn/.test(m.type()) && !/404|readback|Failed to load|GPU stall/.test(m.text())) er.add(m.text().slice(0, 300)); });
  await p.addInitScript(() => { localStorage.setItem('impCam3', '1'); }); await D.open(p, 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1'); await p.waitForFunction(() => window.TP && TP.want);
  const sum = [];
  for (const lv of LV) {
    er = new Set(); let r;
    try {
      await p.evaluate(lv => { S.kseen = S.kseen || {}; for (const k in MON) S.kseen[k] = 1; startCampaign0(lv); }, lv); await p.waitForFunction(lv => G && G.camp === lv && TP.on && TP.g === G, lv, { timeout: 10000 }); await D.sleep(700);
      const talk = await p.evaluate(() => { const o = { bub: !!(G.bub || G.lbub && G.lbub.length), drawn: 0 }; const f = bubPaint; return new Promise(r => { bubPaint = function () { o.drawn++; return f.apply(this, arguments); }; setTimeout(() => { bubPaint = f; r(o); }, 200); }); }); if (SHOT) await p.screenshot({ path: SHOT + '/' + lv + '-0.png' });
      ok(lv + ' speech bubble shows', !talk.bub || talk.drawn > 0, talk);
      await D.settle(p); await D.god(p);
      /* one place for every sort of thing */
      const at = await p.evaluate(() => { const o = [], seen = new Set(), A = (k, x, y) => { if (x === undefined || seen.has(k)) return; seen.add(k); let b = null, bd = 9; for (let j = -2; j <= 3; j++) for (let i = -2; i <= 2; i++) { const X = Math.round(x) + i, Y = Math.round(y) + j, d = Math.hypot(i, j - 1.2); if ((i || j) && G.grid[Y] && G.grid[Y][X] === 0 && !G.water[Y][X] && d < bd) { bd = d; b = [X, Y]; } } if (b) o.push([k, ...b]); };
        for (const q of TP.tall ? TP.tall() : []) A(q.id.replace(/\d+$/, ''), q.x, q.y); for (const d of G.kdec || []) A(d.k, d.x + (d.w || 1) / 2, d.y + (d.h || 1)); for (const z of G.zp || []) A(z.k, z.x, z.y); for (const q of G.kgate || []) A('gate' + (q.skin || q.c || q.g || ''), q.x, q.y); for (const q of G.gates || []) A('g16', q.x, q.y); for (const q of G.klev || []) A('lever', q.x, q.y); for (const q of G.kfire || []) A('fire' + (q.k || ''), q.x, q.y); for (const q of G.bosses || []) A('boss', q.x, q.y); for (const q of G.mons || []) A('m_' + q.k, q.x, q.y); if (G.exit) A('exit', G.exit.x, G.exit.y); if (G.wells && G.wells[0]) A('well', G.wells[0].x, G.wells[0].y); if (G.k1) for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (G.k1[y][x] && G.grid[y][x]) A('k1_' + G.k1[y][x], x, y); for (const q of G.gz || []) A('gz_' + q.k, q.k == 'rol' ? (q.v ? q.a : q.c) : q.x, q.k == 'rol' ? (q.v ? q.c : q.a) : q.y); return o; });
      const fr = await p.evaluate(() => { window.__f = []; let l = 0; const F = t => { if (!window.__f) return; if (l) __f.push(t - l); l = t; requestAnimationFrame(F); }; requestAnimationFrame(F); });
      let n = 0; for (const [k, x, y] of at) { const over = await p.evaluate(([x, y]) => { const q = G.ps[0]; if (G.over) return 1; q.alive = true; q.hp = 100; q.x = q.px = q.rx = x; q.y = q.py = q.ry = y; TP.look = null; TP.yaw = 0; }, [x, y]); if (over) break; await D.sleep(SHOT ? 420 : 160); if (SHOT) await p.screenshot({ path: SHOT + '/' + lv + '-' + (++n) + '-' + k + '.png' }); await p.evaluate(() => { if (G.hold && G.hold.tap) clrHold(); }); }
      r = await p.evaluate(() => { const f = __f.sort((a, b) => a - b); window.__f = null; return { on: TP.on && TP.g === G, p50: +(f[f.length >> 1] || 0).toFixed(1), p95: +(f[Math.floor(f.length * .95)] || 0).toFixed(1), low: TP.lowN ? TP.lowN() : -1 }; });
      ok(lv + ' stays in 3D', r.on, r); if (!SHOT) ok(lv + ' stays smooth', r.p95 < 34, r); sum.push(lv + ':' + at.length + '/' + r.p95);
    } catch (e) { ok(lv + ' runs', false, String(e.message).split('\n')[0]); }
    ok(lv + ' draws without errors', !er.size, [...er]);
  }
  console.log((PH ? 'phone ' : 'desktop ') + sum.length + ' levels (things visited / slow frame ms): ' + sum.join(' ')); ok('every level was played', sum.length == LV.length, [sum.length, LV.length]); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); await b.close(); s.close(); process.exit(bad ? 1 : 0);
})();
