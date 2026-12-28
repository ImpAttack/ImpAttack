/* Who is there and who says what: levels 26-100 with each of the eight imps picked. Nobody meets himself, an imp who leaves or comes back has a line at the start of the level,
   and a teammate's lines are spoken by the imp they belong to. node tests/cast.js   desktop and phone. SHOTS=<folder> saves pictures. Exit code 0 when everything passes. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
const EXE = process.env.CHROME_PATH || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f));
let bad = 0; const res = (n, ok, i) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok || i === undefined ? '' : '  ' + JSON.stringify(i).slice(0, 900))); };
const IMPS = ['Diggler', 'Swoop', 'Skrrt', 'Glutt', 'Grudge', 'Sett', 'Panzer', 'Galvic'];
const run = async (b, port, o, ph) => {
  const c = await b.newContext(o), p = await c.newPage(), errs = new Set(); p.on('pageerror', e => errs.add(String(e).slice(0, 200)));
  await D.open(p, 'http://127.0.0.1:' + port + '/index.html?nogate=1'); if (ph) await p.setViewportSize(o.viewport);
  const r = await p.evaluate(IMPS => { S.camp = S.camp || {}; S.camp.done = {}; for (let i = 1; i <= 100; i++) S.camp.done[i] = 0; const o = { twice: [], line: [], who: [], names: [], n: 0, err: [] }, LFT = { gru: 'Grudge', pzb: 'Panzer' };
    for (const me of IMPS) { S.ch = CHARS.findIndex(q => q.n == me); assignChars(false); let was = false;
      for (let lv = 26; lv <= 100; lv++) { try { startCampaign0(lv); } catch (e) { o.err.push([me, lv, String(e).slice(0, 80)]); continue; } o.n++;
        const L = KLV[lv], pl = NAMES[0], here = G.ps.map((q, i) => i ? NAMES[q.i] : pl).concat(G.mons.map(m => LFT[m.k]).filter(Boolean)); if (new Set(here).size != here.length) o.twice.push([me, lv, here.join()]);
        /* somebody who speaks in the opening from the other side is not you either */
        for (const q of (L && L.open) || []) if (['glutt', 'galvic', 'sett', 'grudge', 'panzer'].includes(q[0]) && q[0] == pl.toLowerCase()) o.twice.push([me, lv, 'speaks: ' + q[0]]);
        const gone = pl != me, t = cFirst(lv); if (lv > 26 && gone != was && !(t.length && t[0][0] == 'you')) o.line.push([me, lv, gone ? 'gone' : 'back', 'no line']); if (t.length && lv > 26 && gone == was) o.line.push([me, lv, 'a line for nothing']); was = gone;
        const role = lv >= 33 && lv <= 69 ? 'Skrrt' : lv >= 71 && lv <= 90 ? 'Sett' : lv >= 91 ? 'Panzer' : null, mate = G.ps[1] && (G.ps[1].cally || G.ps[1].team !== undefined && G.ps[1].team === G.ps[0].team);
        if (mate && role) { const s = cWho('ally') == 'ally' ? NAMES[1] : pl; if (s != role) o.who.push([me, lv, s]); }
        if (mate && L && L.intro) for (const x of [L.intro[1], L.win, ...L.steps.map(q => q[1])]) if (cSwp() && new RegExp('\\b' + pl + '\\b').test(cNm(x) || '')) o.names.push([me, lv]); } }
    G = null; cRestoreChr(); return o; }, IMPS);
  res(ph + 'all ' + r.n + ' starts work', !r.err.length && r.n == 600, r.err); res(ph + 'nobody meets himself', !r.twice.length, r.twice); res(ph + 'whoever leaves or comes back has a line at the start', !r.line.length, r.line);
  res(ph + 'the lines of Skrrt, Sett and Panzer are said by them, also when you play them', !r.who.length, r.who); res(ph + 'tips name the teammate you have', !r.names.length, r.names);
  /* really played: the first bubbles, in order */
  const say = async (me, lv, shot) => { await p.evaluate(([me, lv]) => { document.getElementById('menu').classList.add('hide'); S.ch = CHARS.findIndex(q => q.n == me); assignChars(false); startCampaign0(lv); }, [me, lv]); const got = [];
    for (let i = 0; i < 80 && got.length < 2; i++) { await p.waitForTimeout(60); const b = await p.evaluate(() => { if (!G.hold) return null; if (G.bub) return [G.bub.nm, G.bub.txt]; clrHold(); return null; }); if (b && !got.some(g => g[1] == b[1])) { got.push(b); if (got.length == 1 && process.env.SHOTS && shot) { await p.waitForTimeout(500); await p.screenshot({ path: path.join(process.env.SHOTS, (ph ? 'ph-' : '') + 'cast-' + me + lv + '.png') }); } await p.evaluate(() => clrHold()); } } return got; };
  const a = await say('Skrrt', 32, 1), g = await say('Glutt', 54, 1), z = await say('Panzer', 91, 1), w = await say('Panzer', 94), u = await say('Diggler', 94), f = await say('Grudge', 77, 1);
  res(ph + 'Skrrt is back in 32 and says so', a[0] && a[0][0] == 'SKRRT (you)' && /skeleton/.test(a[0][1]), a); res(ph + 'Glutt is gone in 54, and Diggler says so', g[0] && g[0][0] == 'DIGGLER (you)' && /Glutt/.test(g[0][1]), g);
  res(ph + 'Panzer and Grudge are back', z[0] && z[0][0] == 'PANZER (you)' && /FIRED/.test(z[0][1]) && f[0] && f[0][0] == 'GRUDGE (you)' && /FRAUD/.test(f[0][1]), [z, f]);
  res(ph + '94: the same lines, the right mouths', w[0] && u[0] && w[0][1] == u[0][1] && w[0][0].split(' ')[0] == u[0][0].split(' ')[0] && w[1][0].split(' ')[0] == u[1][0].split(' ')[0], [w, u]);
  res(ph + 'no page errors', !errs.size, [...errs]); await c.close(); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }); await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await pw.chromium.launch({ executablePath: EXE, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }), P = srv.address().port;
  await Promise.all([run(b, P, { viewport: { width: 1280, height: 720 } }, ''), run(b, P, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }, 'phone: ')].map(q => q.catch(e => { bad++; console.log('FAIL ' + String(e).slice(0, 400)); })));
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0); })();
