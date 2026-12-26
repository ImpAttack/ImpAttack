/* The machines of the Lava Forge and the bosses with a body of their own: every machine stands on solid tiles only and beside nothing you use, it goes when its tile opens, both views load and draw them
   on a computer and a phone, and the four secret bosses are drawn from their own files.   node tests/forge-scenery.js   (needs CHROME_PATH) */
const R = require('path').join(__dirname, '..'), pw = require(R + '/server/node_modules/playwright'), D = require('./driver.js'), http = require('http'), fs = require('fs'), path = require('path');
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, JSON.stringify(v)); };
const TY = { html: 'text/html', js: 'text/javascript', webp: 'image/webp', avif: 'image/avif', png: 'image/png', json: 'application/json' };
const B = [[1078, 'slg', 'rjk', 'rockjaw'], [1083, 'clk', 'chp', 'undefeated'], [1088, 'csm', 'gdr', 'ghostdriver'], [1098, 'csm', 'poc', 'kettle']];
(async () => {
  const s = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname); fs.readFile(path.join(R, u === '/' ? 'index.html' : u), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TY[u.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }); await new Promise(r => s.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1';
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const open = async (v3, ph) => { const p = await (await b.newContext(ph ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1000, height: 640 } })).newPage(); p.er = []; p.got = []; p.on('pageerror', e => p.er.push(e.message)); p.on('console', m => { if (/^tp /.test(m.text())) p.er.push(m.text()); }); p.on('response', r => p.got.push(r.url().split('/').slice(3).join('/') + ' ' + r.status()));
    await p.addInitScript(v => localStorage.setItem('impCam3', v), v3 ? '1' : '0'); await D.open(p, base + (v3 ? '&tp=1' : '')); return p; };
  const go = (p, l) => p.evaluate(l => { S.kseen = S.kseen || {}; for (const k in MON) S.kseen[k] = 1; startCampaign0(l); }, l);
  try {
    const views = [[0, 0], [1, 0], [0, 1], [1, 1]];
    await Promise.all([(async () => {
      const p = await open(0, 0), out = [], n = []; for (const l of await p.evaluate(() => Object.keys(LFD).map(Number))) { await go(p, l); const v = await p.evaluate(() => { const L = lfDec(), e = [], use = [].concat(G.zp || [], G.kgate || [], G.klev || [], G.plates || [], G.kfire || [], G.zpr || []).filter(o => o.x !== undefined); for (const d of L) { if (!lfDecOn(d)) e.push('not solid ' + d.k + d.x + ',' + d.y); for (const o of use) if (o.y == d.y && o.x >= d.x && o.x < d.x + d.w) e.push('on ' + o.k + d.x + ',' + d.y); }
        const d = L[0], g0 = G.grid[d.y][d.x]; G.grid[d.y][d.x] = 0; if (lfDecOn(d) || lfDecAt(d.x, d.y)) e.push('stays when its tile opens'); G.grid[d.y][d.x] = g0; return [L.length, e]; }); n.push(v[0]); if (v[0] < 10 || v[1].length) out.push([l, v]); }
      ok('machines stand on solid tiles in every level, and go when the tile opens', n.length >= 28 && !out.length, [n.length, Math.min(...n), Math.max(...n), out.slice(0, 3)]); ok('no page errors', !p.er.length, p.er.slice(0, 2));
    })(), ...views.map(async ([v3, ph]) => {
      const p = await open(v3, ph), nm = (ph ? 'phone' : 'desktop') + (v3 ? ' 3D' : '') + ': ', f = v3 ? 'land3d/forge' + (ph ? '-s' : '') + '.bin' : 'land2d/forge.webp'; await go(p, 88); await p.waitForFunction(v => v ? TP.forge().n > 0 : LFDC.im && LFDC.im.naturalWidth > 0, v3, { timeout: 15000 }).catch(() => {});
      const v = await p.evaluate(v => v ? TP.forge() : { w: LFDC.im && LFDC.im.naturalWidth }, v3); ok(nm + 'the machines are loaded and drawn', (v3 ? v.ok && v.n > 9000 && v.n < (ph ? 60000 : 160000) : v.w == 1512) && p.got.includes(f + ' 200'), v);
      const r = []; for (const [l, k, tn, dir] of B) { await go(p, l); await p.evaluate(([k, tn]) => { const q = G.ps[0]; q.hp = 1e6; G.mons = []; let a = [q.x, q.y]; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (G.grid[q.y + y][q.x + x] === 0) a = [q.x + x, q.y + y]; const m = window.__m = cMon(k, a[0], a[1], tnOpts(tn, { hp: 900, max: 900, alert: 1, sleep: 0 })); G.mons.push(m); }, [k, tn]); await p.waitForFunction(([k, tn, v]) => { const Z = costH3D({ k, tn }); return Z && Z.walk.ok && Z.atk.ok && Z.die.ok; }, [k, tn], { timeout: 15000 }).catch(() => {}); await D.sleep(1200);
        const q = await p.evaluate(([k, tn]) => { const Z = costH3D({ k, tn }); return [Z && Z.walk.u, !!(Z && Z.walk.ok && Z.atk.ok && Z.die.ok)]; }, [k, tn]); const has = p.got.some(g => v3 ? g == 'm3d/' + tn + '.bin 200' : g.startsWith('npc/' + dir + '/walk.') && g.endsWith(' 200')); if (!has || q[0] != 'npc/' + dir + '/walk.webp' || !q[1]) r.push([tn, has, q]); }
      ok(nm + 'the four secret bosses have a body of their own', !r.length, r); ok(nm + 'no errors', !p.er.length, p.er.slice(0, 3));
    })]);
  } catch (e) { bad++; console.log('FAIL', e.message.slice(0, 400)); }
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
