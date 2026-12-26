/* The story scenes (story.js): the intro before level 1 and the scene after every boss level.
   Every scene runs to its end with real speakers and no errors; a scene plays once by itself after the win card, again from the Story button, and Skip, Esc, a tap or any key work.
   node tests/story-scenes.js            the scenes, and the game around them for a player who is not signed in
   node tests/story-scenes.js online     the same card for a signed-in player on a real local server (needs server/econ.json: cd server && node mkecon.js) */
require('./flat.js');
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), R = path.join(__dirname, '..'), { chromium } = require('../server/node_modules/playwright'), D = require('./driver.js');
let bad = 0; const ok = (c, m, x) => { console.log((c ? 'ok   ' : 'FAIL ') + m + (c || x === undefined ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; }, sleep = ms => new Promise(r => setTimeout(r, ms));
const KEYS = ['intro', ...Array.from({ length: 19 }, (_, i) => String(10 + i * 5))], ARGS = { executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] };
const runs = p => p.waitForFunction(() => CINE && CINE.st == 'run', null, { timeout: 9000 }), ended = p => p.waitForFunction(() => !CINE, null, { timeout: 6000 }), playing = p => p.evaluate(() => CINE ? String(CINE.k) : '');
async function offline() {
  const b = await chromium.launch(ARGS), p = await (await b.newContext({ viewport: { width: 1000, height: 650 } })).newPage(), er = []; p.on('pageerror', e => er.push(e.message));
  await p.addInitScript(() => localStorage.setItem('impCam3', '0')); await D.open(p, 'file:///' + path.join(R, 'index.html').replace(/\\/g, '/') + '?nogate=1'); await p.evaluate(() => { for (const k in MON) (S.kseen = S.kseen || {})[k] = 1; });
  ok((await p.evaluate(() => cineKeys())).slice().sort().join() == KEYS.slice().sort().join(), 'there is an intro and a scene for every boss level from 10 to 100', await p.evaluate(() => cineKeys()));
  /* every scene, fast: the clock is run by hand */
  for (const imp of ['Diggler', 'Skrrt', 'Swoop']) {
    const r = await p.evaluate(({ K, imp }) => { const o = {}, i0 = CHR[0]; CHR[0] = CHARS.findIndex(c => c.n == imp); const eb = errBanner; let er = []; errBanner = e => er.push(String(e && e.message || e)); for (const k of K) { er = []; let fin = 0, n = 0, talk = 0; const odd = []; cinePlay(isNaN(k) ? k : +k, () => { fin = 1; }); let last = null; while (!fin && n++ < 9000) { update(.05); if (CINE && CINE.st == 'load') CINE.lt = 9; if (G && G.bub && G.bub !== last) { last = G.bub; talk++; if (!CINE.act[last.who] || !last.nm || !last.txt) odd.push(last.who + ': ' + last.txt); } if (G && CINE) for (const i in CINE.act) { const q = CINE.act[i], x = q.kind == 'gk' ? q.o.fx : q.o.rx, y = q.kind == 'gk' ? q.o.fy : q.o.ry; if (!(x > -9 && y > -9 && x < W + 9 && y < H + 9)) odd.push(i + ' at ' + x + ',' + y); } } o[k] = { fin, talk, odd: odd.slice(0, 3), er: er.slice(0, 2), sec: Math.round(n / 20) }; if (!fin) { cineSkip(); for (let j = 0; j < 40; j++)update(.05); } } errBanner = eb; CHR[0] = i0; return o; }, { K: KEYS, imp });
    const wr = Object.entries(r).filter(([, v]) => !v.fin || v.talk < 3 || v.odd.length || v.er.length || v.sec > 100); ok(!wr.length, 'as ' + imp + ' all ' + KEYS.length + ' scenes run to the end, everybody who speaks is there (' + Math.min(...Object.values(r).map(v => v.sec)) + ' to ' + Math.max(...Object.values(r).map(v => v.sec)) + ' seconds)', wr);
  }
  const card = lv => p.evaluate(lv => { startCampaign0(lv); G.hold = null; campWin(); return { on: cwEl.classList.contains('on'), st: !!document.getElementById('cwst') }; }, lv);
  await p.evaluate(() => { localStorage.removeItem('ia_story'); showMenu(''); });
  /* the intro */
  await p.evaluate(() => startCampaign(1)); await runs(p); ok(await playing(p) == 'intro', 'the first time level 1 starts, the intro plays'); ok(await p.evaluate(() => CHARS[CHR[0]].n == 'Diggler' || !!CINE.solo), 'it is about Diggler');
  await sleep(300); await p.click('#cineS'); await ended(p); await p.waitForFunction(() => G && G.camp === 1 && !G.cine, null, { timeout: 5000 }); ok(true, 'Skip ends it and level 1 begins');
  await p.evaluate(() => { G = null; startCampaign(1); }); await sleep(500); ok(await p.evaluate(() => !CINE && G && G.camp === 1), 'the second time level 1 starts at once');
  /* after a boss level */
  let c = await card(7); ok(c.on && !c.st, 'a level without a boss has no Story button', c); await p.evaluate(() => { cwEl.classList.remove('on'); G = null; showMenu(''); });
  c = await card(10); ok(c.on && c.st, 'the win card of level 10 has a Story button', c); await p.click('#cwgo'); await runs(p); ok(await playing(p) == '10', 'leaving the card plays the scene first');
  await p.waitForFunction(() => G && G.bub, null, { timeout: 9000 }); const t0 = await p.evaluate(() => G.bub.txt); await sleep(400); await p.keyboard.press('KeyJ'); await p.waitForFunction(t => !G.bub || G.bub.txt != t, t0, { timeout: 1200 }).then(() => ok(true, 'a key moves the talk on'), () => ok(false, 'a key moves the talk on'));
  await p.waitForFunction(() => G && G.bub, null, { timeout: 9000 }); const t1 = await p.evaluate(() => G.bub.txt); await sleep(400); await p.mouse.click(400, 500); await p.waitForFunction(t => !G.bub || G.bub.txt != t, t1, { timeout: 1200 }).then(() => ok(true, 'so does a tap'), () => ok(false, 'so does a tap'));
  await p.keyboard.press('Escape'); await ended(p); await sleep(300); ok(await p.evaluate(() => !document.body.classList.contains('cine') && !document.getElementById('menu').classList.contains('hide') && !cwEl.classList.contains('on')), 'Esc ends it and the campaign map is there');
  c = await card(10); await p.click('#cwgo'); await sleep(500); ok(!await playing(p), 'the second time the card goes straight on'); c = await card(10); await p.click('#cwst'); await runs(p); ok(await playing(p) == '10', 'the Story button plays it again'); await p.keyboard.press('Escape'); await ended(p); ok(await p.evaluate(() => cwEl.classList.contains('on')), 'and brings the card back');
  /* level 30: breaking the cage goes straight to the scene, every time, and the win card comes after it */
  for (const n of ['first', 'second']) {
    await p.evaluate(() => { cwEl.classList.remove('on'); startCampaign0(30); G.hold = null; const c = G.cp, k = G.kcage; c.h0 = c.topen = c.t0 = c.kf = c.sdead = 1; c.q = []; window.said = []; const s = cSay; window.cSay0 = s; cSay = function (w, t) { if (!CINE) said.push(t); return s.apply(this, arguments); }; G.grid[k.y + 1][k.x] = 0; });
    await runs(p).catch(() => { }); const q = await p.evaluate(() => { cSay = cSay0; return { k: CINE && CINE.k, on: cwEl.classList.contains('on'), said }; }); ok(q.k === 30 && !q.on && !q.said.length, 'the ' + n + ' time the cage of level 30 breaks, its scene starts at once', q);
    await sleep(300); await p.keyboard.press('Escape'); await ended(p); ok(await p.evaluate(() => cwEl.classList.contains('on') && !!document.getElementById('cwgo')), 'then the win card is there');
  }
  await p.click('#cwgo'); await sleep(500); ok(!await playing(p) && await p.evaluate(() => !document.getElementById('menu').classList.contains('hide')), 'and leaving the card goes to the map');
  await p.evaluate(() => { cwEl.classList.remove('on'); startCampaign0(20); G.hold = null; campFail('x'); }); ok(await p.evaluate(() => !document.getElementById('cwst')), 'a lost level has no Story button');
  /* the zoom and the player's imp are back to normal */
  const z = await p.evaluate(() => { const a = [Z, CHR[0]]; startCampaign0(12); const r = [Z === a[0], CHR[0] === a[1]]; return r; }); ok(z[0] && z[1], 'the view and the imp are as before', z); ok(!er.length, 'no page errors', er.slice(0, 3)); await b.close();
}
async function online() {
  const port = 8600 + Math.floor(Math.random() * 800), dbg = port + 1000, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'impst-')), log = fs.openSync(path.join(tmp, 'server.log'), 'w'), hook = path.join(tmp, 'hook.js');
  fs.writeFileSync(hook, `const c=require(${JSON.stringify(path.join(R, 'server/node_modules/playwright'))}).chromium,l=c.launch;let b;c.launch=async function(o){return b=await l.call(c,o);};
const A=require(${JSON.stringify(path.join(R, 'server/accounts.js'))});A.campOk=()=>true;
require('http').createServer((q,r)=>{let t='';q.on('data',d=>t+=d);q.on('end',async()=>{let v;try{const L=b.contexts().flatMap(x=>x.pages()).filter(x=>/dedicated=/.test(x.url()));v={v:await L[L.length-1].evaluate('('+t+')()')};}catch(e){v={e:String(e)};}r.end(JSON.stringify(v));});}).listen(${dbg},'127.0.0.1');`);
  const E = async f => { const v = await (await fetch('http://127.0.0.1:' + dbg, { method: 'POST', body: String(f) })).json(); if (v.e) throw new Error('engine: ' + v.e); return v.v; };
  const srv = cp.spawn(process.execPath, ['--require', hook, 'server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, process.env, { PORT: port, DATA_DIR: tmp, START_CASH: 5000, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] }); let b;
  try {
    await sleep(2500); b = await chromium.launch(ARGS); const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })).newPage(), er = []; p.on('pageerror', e => er.push(e.message));
    await p.addInitScript(() => localStorage.setItem('impCam3', '0')); await p.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(900); await p.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await p.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
    await p.evaluate(([n, q]) => srvSend({ ctl: 'register', name: n, pass: q }), ['st' + Date.now().toString(36).slice(-7), crypto.randomBytes(9).toString('hex')]); await p.waitForFunction(() => SRV.acct && SRV.prof);
    await p.evaluate(() => startCampaign(1)); await runs(p); ok(await playing(p) == 'intro', 'signed in on a phone: the intro plays before level 1'); await sleep(400); await p.tap('#cineS'); await p.waitForFunction(() => ONM.guest && G && G.camp === 1, null, { timeout: 30000 }); ok(true, 'then level 1 runs on the server');
    await p.evaluate(() => { srvSend({ ctl: 'leave' }); srvToLobby(); G = null; showMenu(''); }); await sleep(1800); await p.evaluate(() => srvSend({ ctl: 'camp', lv: 15 })); await p.waitForFunction(() => ONM.guest && G && G.camp === 15, null, { timeout: 30000 }); await sleep(1200);
    await E(() => { G.hold = null; campWin(); return 1; }); await p.waitForFunction(() => cwEl.classList.contains('on') && document.getElementById('cwst'), null, { timeout: 15000 }); ok(true, 'the win card from the server has the Story button');
    await p.tap('#cwgo'); await runs(p); ok(await playing(p) == '15', 'leaving it plays the scene'); await p.waitForFunction(() => G && G.bub, null, { timeout: 9000 }); await sleep(3000); ok(await playing(p) == '15' && await p.evaluate(() => !!(G && G.cine)), 'the room closing does not disturb it'); await p.tap('#cineS'); await ended(p); await sleep(500);
    ok(await p.evaluate(() => !document.getElementById('menu').classList.contains('hide')), 'Skip leads to the campaign map');
    await sleep(1500); await p.evaluate(() => srvSend({ ctl: 'camp', lv: 30 })); await p.waitForFunction(() => ONM.guest && G && G.camp === 30, null, { timeout: 30000 }); await sleep(1200);
    await E(() => { G.hold = null; campWin(); return 1; }); await runs(p); ok(await playing(p) == '30' && await p.evaluate(() => !cwEl.classList.contains('on')), 'level 30 on the server: the scene comes before the win card'); await sleep(3000); await p.tap('#cineS'); await ended(p); ok(await p.evaluate(() => cwEl.classList.contains('on')), 'and the card after it'); await p.tap('#cwgo'); await sleep(500); ok(!await playing(p) && await p.evaluate(() => !document.getElementById('menu').classList.contains('hide')), 'then the campaign map'); ok(!er.length, 'no page errors', er.slice(0, 3));
  } catch (e) { ok(false, 'the online part ran', String(e.message || e).slice(0, 400)); console.log(fs.readFileSync(path.join(tmp, 'server.log'), 'utf8').slice(-600)); } finally { if (b) await b.close(); srv.kill(); }
}
(async () => { await (process.argv[2] == 'online' ? online() : offline()); console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0); })().catch(e => { console.log('FAIL', e.stack || e); process.exit(1); });
