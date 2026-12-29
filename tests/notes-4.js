/* The list of 2026-12-27, campaign part: fog and push puzzles, crates, Sparky, arrows and bosses of the Lava Forge, talk in the forge, the ground layer when zoomed out, sounds.
   node tests/notes-4.js [word]   only the tests with that word in their name. Desktop and phone. Exit code 0 when everything passes. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
const EXE = process.env.CHROME_PATH || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f));
let bad = 0; const res = (n, ok, i) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i))); };
const T = {
  async puzzles(p, ph) {
    for (const [lv, boxes] of [[1013, [[12, 14, 21, 21]]]]) {
      await D.startLevel(p, lv);
      const r = await p.evaluate(boxes => { const q = G.ps[0]; q.inv = 1e9; G.fog = 1; /* signed in, every level has fog */ const o = []; for (const [x, y] of [[q.x, q.y], [W - 4, H - 4]]) { Object.assign(q, { x, y, px: x, py: y, rx: x, ry: y }); updateFog(); let hid = 0; for (const b of boxes) for (let j = b[1] + 1; j < b[3]; j++) for (let i = b[0] + 1; i < b[2]; i++) if (G.vis[j][i] !== 1 || !G.exp[j][i]) hid++; o.push(hid); } return { hid: o, fog: G.fogOn }; }, boxes);
      res(ph + lv + ': no fog inside the push puzzles, from anywhere', r.fog && r.hid.every(v => v == 0), r);
    }
    await D.startLevel(p, 1023); /* 13-Secret has the wooden crate model since 2026-12-29, 18-Secret has no crates */
    const c = await p.evaluate(async () => { const d = G.kdec.find(d => d.k == 'crate'), x = d.x, y = d.y, w = t => new Promise(r => setTimeout(r, t)), at = () => TP.solid().list.filter(a => a[0] == 'crk').length; Object.assign(G.ps[0], { x: x, y: y + 3, px: x, py: y + 3, rx: x, ry: y + 3 }); await w(500); return at(); });
    res(ph + 'crates: drawn as solid pieces', c > 0, c);
  },
  async sparky(p, ph) {
    await D.startLevel(p, 1018);
    const r = await p.evaluate(async () => { const q = G.ps[0]; q.inv = 1e9; G.snpc.push({ i: G.snpc.length, x: q.x + 1, y: q.y, ch: 0, dragon: 1, nm: 'Sparky', col: '#ff9a2a', t: 0, li: 0, near: 0, lines: ['Prrr'] }); CSPK['sn' + (G.snpc.length - 1)] = ['SPARKY', '#ff9a2a']; const k = TP.m3; for (let i = 0; i < 80 && TP.m3is('spk') !== 1; i++) await new Promise(r => setTimeout(r, 100)); return { err: TP.m3e || null, on: TP.m3is ? TP.m3is('spk') : null }; });
    res(ph + 'Sparky: his new model is there', r.on === 1 && !r.err, r);
  },
  async shots(p, ph) {
    await D.startLevel(p, 48);
    const r = await p.evaluate(async () => { const q = G.ps[0], w = []; q.inv = 1e9; const cw = console.warn; console.warn = (...a) => { w.push(a.join(' ').slice(0, 160)); }; const iv = setInterval(() => { G.karw = [{ x: q.x - 1, y: q.y, vx: 9, vy: 1, t: 1, d: 0 }]; G.zaxe = [{ ox: q.x, oy: q.y, x: q.x + 1, y: q.y, dx: 0, dy: 0, L: 0, t: .4, T: 9, d: 0 }]; }, 5); for (let i = 0; i < 80 && !['aro', 'blt', 'axe'].every(k => TP.m3is(k) === 1); i++) await new Promise(r => setTimeout(r, 100)); await new Promise(r => setTimeout(r, 1000)); clearInterval(iv); console.warn = cw; return { w, m: ['aro', 'blt', 'axe'].map(k => TP.m3is(k)) }; });
    res(ph + 'arrows, bolts and axes: their models are there and draw without a warning', r.m.every(v => v === 1) && !r.w.length, r);
  },
  async talk(p, ph) {
    await D.startLevel(p, 78); await D.god(p);
    const r = await p.evaluate(() => { const o = { said: [], q: 0 }, all = Object.keys(LFTALK).map(Number); o.levels = all.length; o.odd = []; for (const n of all) for (const e of LFTALK[n]) for (const l of e) if (!'aygp'.includes(l[0]) || !l[1] || l[1].length > 120) o.odd.push(l); const c = cLive; cLive = (w, t) => { o.said.push(w); }; try { G.lft = null; for (let i = 0; i < 60 * 100; i++) { G.hold = null; if (G.cp) G.cp.q = []; G.lbub = []; lfTalk(1 / 60); } o.n = o.said.length; G.lft.w = 0; lfWord('lava'); lfWord('lava'); o.word = o.said.length - o.n; } finally { cLive = c; } return o; });
    res(ph + 'the forge: talk on every level, one conversation after another', r.levels == 25 && !r.odd.length && r.n >= 5 && r.said.includes('ally') && r.said.includes('you'), r); res(ph + 'the forge: a word about burnt feet, not twice in a row', r.word == 1, r.word);
  },
  async zoom(p, ph) {
    await D.startLevel(p, 79);
    const r = await p.evaluate(async () => { const o = [], w = t => new Promise(r => setTimeout(r, t)); for (const h of [11, 22]) { TP.hd = h; await w(400); o.push(TP.ground()); } return o; });
    res(ph + 'zoomed out: the ground layer reaches further', r[0] == 30 && r[1] >= 46 && r[1] % 2 == 0, r);
  },
  async sounds(p, ph) {
    await p.mouse.click(5, 5); await p.keyboard.press('KeyJ');
    const r = await p.evaluate(async () => { for (let i = 0; i < 60 && !(SPK && SPK.ix); i++) await new Promise(r => setTimeout(r, 100)); return ['bushbump', 'clack'].map(k => SPK.ix && SPK.ix[k] && SPK.ix[k].length); }).catch(e => String(e).slice(0, 200));
    res(ph + 'sounds: bushes and knocking bombs have their own clips', Array.isArray(r) && r[0] >= 3 && r[1] >= 3, r);
  },
};
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; } fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); const b = await pw.chromium.launch({ executablePath: EXE, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const jobs = []; for (const n in T) if (!process.argv[2] || n.includes(process.argv[2])) for (const ph of ['', 'phone ']) jobs.push([n, ph]);
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const [n, ph] = jobs.shift(), c = await b.newContext(ph ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 700 } }), p = await c.newPage(), er = []; p.on('pageerror', e => er.push(e.message)); try { await D.open(p, 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1'); await T[n](p, ph); } catch (e) { res(ph + n, false, String(e.message).slice(0, 400)); } if (er.length) res(ph + n + ': no page errors', false, er.slice(0, 3)); await c.close(); } }));
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
