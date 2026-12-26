/* A controller keeps working in the window that comes after a story scene (story.js): the first level, the campaign map, the next level and the win card.
   Played with a pretend controller only; no mouse, no keys. Offline by default, "online" signs in on a local server (throwaway account).
   Needs CHROME_PATH; online also server/econ.json: cd server && node mkecon.js
   node tests/story-pad.js [online]   (PHONE=1: a phone's screen) */
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..'), { chromium } = require(path.join(R, 'server/node_modules/playwright')), sleep = ms => new Promise(r => setTimeout(r, ms)), ON = process.argv[2] == 'online'; let bad = 0;
const ok = (c, n, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
const pad = () => { const B = Array(17).fill(0), A = [0, 0, 0, 0]; window.__pad = { B, A }; navigator.getGamepads = () => [{ connected: true, id: 'Test pad', index: 0, mapping: 'standard', axes: A.slice(), buttons: B.map(v => ({ pressed: !!v, value: v })), timestamp: performance.now() }]; localStorage.setItem('impCam3', '0'); };
const press = async (p, i, ms) => { await p.evaluate(i => { __pad.B[i] = 1; }, i); await sleep(ms || 130); await p.evaluate(i => { __pad.B[i] = 0; }, i); await sleep(150); };
const st = p => p.evaluate(() => ({ el: PNAV.el ? (PNAV.el.id || (PNAV.el.textContent || '').trim().slice(0, 20)) : null, on: PNAV.on, ring: PNAV.ring ? PNAV.ring.style.display : '', G: !!G, camp: G && G.camp, over: G && G.over, cine: !!CINE, act: ONM.active, guest: ONM.guest, menu: !document.getElementById('menu').classList.contains('hide'), card: cwEl.classList.contains('on'), map: document.getElementById('camp').classList.contains('on'), paused }));
/* the ring shows, and the D-pad moves it to something else */
const alive = async (p, n) => { const seen = new Set(); let s; for (const b of [13, 15, 13, 14, 12, 15]) { await press(p, b); s = await st(p); if (s.on && s.el && s.ring != 'none') seen.add(s.el); } ok(seen.size > 1, n + ': the D-pad moves the ring', [s, [...seen]]); return s; };
const pick = async (p, id) => { for (const b of [14, 14, 14, 15, 15, 15, 13, 14, 14, 12, 15, 15]) { const s = await st(p); if (s.on && s.el == id) return true; await press(p, b); } ok(false, 'the ring gets to ' + id, await st(p)); return false; };
const scene = async (p, how) => { await p.waitForFunction(() => CINE && CINE.st == 'run', null, { timeout: 15000 }); await sleep(700); await press(p, how); await p.waitForFunction(() => !CINE, null, { timeout: 6000 }); await sleep(500); };
const gone = p => p.waitForFunction(() => cwEl.classList.contains('on') && document.getElementById('cwst'), null, { timeout: 15000 });
async function play(p, win) {
  const lvl = async lv => { await p.evaluate(([lv, on]) => { if (on) srvSend({ ctl: 'camp', lv }); else startCampaign0(lv); }, [lv, ON]); await p.waitForFunction(lv => G && G.camp === lv && !G.cine, lv, { timeout: 15000 }).catch(async () => { throw new Error('level ' + lv + ' did not start: ' + JSON.stringify([await st(p), await p.evaluate(() => [SRV.err, SRV.room, SRV.ws && SRV.ws.readyState])])); }); await sleep(900); };
  /* the intro, then level 1: its opening window answers the A button and the imp walks */
  await p.evaluate(() => startCampaign(1)); await scene(p, 9); await p.waitForFunction(() => G && G.camp === 1, null, { timeout: 30000 }); await sleep(1500);
  const open = () => p.evaluate(() => ({ hold: !!(G && G.hold), msg: document.getElementById('cmsg') ? document.getElementById('cmsg').style.display : '', bub: !!(G && G.bub), paused, soft: typeof pzSoft != 'undefined' && !!pzSoft })), a = await open(); for (let k = 0; k < 14; k++) await press(p, 0, 90); const z = await open(); const x0 = await p.evaluate(() => { const q = MYP() || G.ps[0]; return [q.px === undefined ? q.x : q.px, q.py === undefined ? q.y : q.py]; });
  let moved = 0; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { await p.evaluate(a => { __pad.A[0] = a[0]; __pad.A[1] = a[1]; }, [ax, ay]); await sleep(500); moved = Math.max(moved, await p.evaluate(o => { const q = MYP() || G.ps[0]; return Math.hypot((q.px === undefined ? q.x : q.px) - o[0], (q.py === undefined ? q.y : q.py) - o[1]); }, x0)); } await p.evaluate(() => { __pad.A[0] = __pad.A[1] = 0; }); ok(moved > .5, 'after the intro: the first windows of level 1 close with A and the imp walks', [a, z, moved, await st(p)]);
  /* a boss level: the card, A on Continue, the scene, then the map */
  await p.evaluate(() => { if (ONM.active) { srvSend({ ctl: 'leave' }); srvToLobby(); } G = null; showMenu(''); }); await sleep(ON ? 1800 : 300);
  await lvl(10); await win(p); await gone(p); await sleep(400); await alive(p, 'the win card before the scene'); if (await pick(p, 'cwst')) { await press(p, 0); await scene(p, 9); await alive(p, 'the win card after watching with Story'); }
  if (await pick(p, 'cwgo')) { await press(p, 0); await sleep(700); if (await p.evaluate(() => !!CINE)) await scene(p, 9); await alive(p, 'the campaign map after the card'); }
  await p.evaluate(() => { localStorage.setItem('ia_story', '["intro"]'); if (ONM.active) { srvSend({ ctl: 'leave' }); srvToLobby(); } G = null; showMenu(''); }); await sleep(ON ? 1800 : 300);
  await lvl(15); await win(p); await gone(p); await sleep(400); if (await pick(p, 'cwgo')) { await press(p, 0); await scene(p, 9); await alive(p, 'the window after a scene that played by itself'); }
}
module.exports = { pad, press, st, alive, pick, scene, gone };
if (require.main === module) (async () => {
  let b, srv; const V = process.env.PHONE ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 720 } }, er = [];
  try {
    b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] }); const p = await (await b.newContext(V)).newPage(); p.on('pageerror', e => er.push(e.message)); await p.addInitScript(pad); let win = p => p.evaluate(() => { G.hold = null; G.bub = null; campWin(); });
    if (ON) {
      const port = 8600 + Math.floor(Math.random() * 800), dbg = port + 1000, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'impsp-')), log = fs.openSync(path.join(tmp, 'server.log'), 'w'), hook = path.join(tmp, 'hook.js');
      fs.writeFileSync(hook, `setTimeout(()=>{require(${JSON.stringify(path.join(R, 'server/accounts.js'))}).campOk=()=>true;},600);/* every level is open to the test account */const c=require(${JSON.stringify(path.join(R, 'server/node_modules/playwright'))}).chromium,l=c.launch;let b;c.launch=async function(o){return b=await l.call(c,o);};
require('http').createServer((q,r)=>{let t='';q.on('data',d=>t+=d);q.on('end',async()=>{let v;try{const L=b.contexts().flatMap(x=>x.pages()).filter(x=>/dedicated=/.test(x.url()));v={v:await L[L.length-1].evaluate('('+t+')()')};}catch(e){v={e:String(e)};}r.end(JSON.stringify(v));});}).listen(${dbg},'127.0.0.1');`);
      win = async () => { const v = await (await fetch('http://127.0.0.1:' + dbg, { method: 'POST', body: '() => { G.hold = null; campWin(); return 1; }' })).json(); if (v.e) throw new Error(v.e); };
      srv = cp.spawn(process.execPath, ['--require', hook, 'server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, process.env, { PORT: port, DATA_DIR: tmp, START_CASH: 5000, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] }); await sleep(2500);
      await p.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(900); await p.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await p.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1); await p.evaluate(([n, q]) => srvSend({ ctl: 'register', name: n, pass: q }), ['sp' + Date.now().toString(36).slice(-7), crypto.randomBytes(9).toString('hex')]); await p.waitForFunction(() => SRV.acct && SRV.prof);
    } else { await p.goto('file:///' + path.join(R, 'index.html').replace(/\\/g, '/') + '?nogate=1'); await p.waitForFunction(() => document.body.classList.contains('mready')); }
    await play(p, win); ok(!er.length, 'no page errors', er.slice(0, 3));
  } catch (e) { ok(false, 'the test ran', String(e.stack || e).slice(0, 600)); } finally { if (b) await b.close(); if (srv) srv.kill(); }
  console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0); })();
