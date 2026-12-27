/* The Gauntlet online: the server keeps the lives, the checkpoint, the token of level 5 and the week's unlock.
   Runs the real server with its own match engine on 127.0.0.1, a clock the test can move, and throwaway accounts (one on a desktop, one on a phone).
   Needs CHROME_PATH, and server/econ.json made with: cd server && node mkecon.js
   node tests/gauntlet-server.js     SHOT=<folder> saves pictures */
require('./gpu.js');
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright')), sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const port = 8600 + Math.floor(Math.random() * 800), dbg = port + 1000, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'impgw-')), lf = path.join(tmp, 'server.log'), log = fs.openSync(lf, 'w'), hook = path.join(tmp, 'hook.js');
  fs.writeFileSync(hook, `const r0=Date.now;let off=0;Date.now=()=>r0()+off;const c=require(${JSON.stringify(path.join(R, 'server/node_modules/playwright'))}).chromium,l=c.launch;let b;c.launch=async function(o){return b=await l.call(c,o);};
require('http').createServer((q,r)=>{let t='';q.on('data',d=>t+=d);q.on('end',async()=>{let v;try{if(q.url=='/clock'){off+=+t;v={v:off};}else if(q.url=='/stop'){const L=b.contexts().flatMap(x=>x.pages()).filter(x=>/dedicated=/.test(x.url()));await L[L.length-1].close();v={v:1};}else{const L=b.contexts().flatMap(x=>x.pages()).filter(x=>/dedicated=/.test(x.url()));v={v:await L[L.length-1].evaluate('('+t+')()')};}}catch(e){v={e:String(e)};}r.end(JSON.stringify(v));});}).listen(${dbg},'127.0.0.1');`);
  const post = async (u, t) => { const v = await (await fetch('http://127.0.0.1:' + dbg + u, { method: 'POST', body: t })).json(); if (v.e) throw new Error('engine: ' + v.e); return v.v; }, eng = f => post('/', String(f));
  const srv = cp.spawn(process.execPath, ['--require', hook, 'server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, process.env, { NO_STICKS: 1, PORT: port, DATA_DIR: tmp, START_CASH: 5000, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] });
  let b; const errs = [];
  const player = async phone => {
    const c = await b.newContext(phone ? { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } }), A = await c.newPage(); A.on('console', m => { if (/^online/.test(m.text())) errs.push(m.text().slice(0, 160)); }); A.on('pageerror', e => errs.push(e.message));
    await A.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(1000); await A.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await A.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
    await A.evaluate(([n, p]) => srvSend({ ctl: 'register', name: n, pass: p }), ['gw' + (phone ? 'p' : 'd') + Date.now().toString(36).slice(-6), crypto.randomBytes(9).toString('hex')]); await A.waitForFunction(() => SRV.acct && SRV.prof);
    const P = { A, st: () => A.evaluate(() => Object.assign({ tk: SRV.prof.tk || 0, gold: SRV.prof.w, xp: SRV.prof.xp }, SRV.prof.gw)), shot: async n => { if (process.env.SHOT) await A.screenshot({ path: path.join(process.env.SHOT, (phone ? 'p_' : 'd_') + n + '.png') }); },
      play: async (sel, lv) => { await A.evaluate(s => document.querySelector(s).click(), sel); await A.waitForFunction(lv => SRV.room && G && G.camp == lv && ONM.guest, lv, { timeout: 30000 }).catch(async e => { throw new Error('level ' + lv + ' did not start: ' + await A.evaluate(() => (G && G.camp) + ' ' + document.getElementById('msg').textContent + ' ' + JSON.stringify(SRV.prof.gw))); }); await sleep(500); return P.st(); },
      end: async won => { await eng(won ? () => { if (G.hold) clrHold(); campWin(); } : () => { if (G.hold) clrHold(); const p = G.ps[0]; p.inv = 0; p.sh = 0; p.hp = 0; kill(p, null); }); await A.waitForFunction(() => document.querySelector('.gwcard') && cwEl.classList.contains('on'), null, { timeout: 15000 }); await sleep(900); return P.st(); },
      card: () => A.evaluate(() => document.querySelector('.gwcard').innerText.replace(/\s+/g, ' ')) }; return P; };
  try {
    await sleep(2500); b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] });
    /* ---- desktop: the whole run ---- */
    const D = await player(false), s0 = await D.st();
    ok('the button is in the settings', await D.A.evaluate(() => !!document.querySelector('details.setup #gwbtn')));
    await D.A.evaluate(() => document.getElementById('gwbtn').click()); await D.A.waitForFunction(() => document.querySelector('#gwp .gwz')); await D.shot('panel');
    const pn = await D.A.evaluate(() => ({ n: document.querySelectorAll('#gwp li').length, k: SRV.gw.k, left: SRV.gw.end - performance.now(), h: document.querySelectorAll('#gwp .gwh .on').length, own: SRV.gw.own })); ok('the panel shows 10 levels, 5 lives, a prize and the time left', pn.n == 10 && pn.h == 5 && pn.k && !pn.own && pn.left > 0 && pn.left <= 7 * 864e5 + 36e5, pn);
    let s = await D.play('#gwgo2', 901); ok('starting level 1 takes a life', s.h == 4 && s.l == 1, s);
    await eng(() => { if (G.hold) clrHold(); }); await sleep(1200); await D.shot('901');
    const sm = await D.A.evaluate(() => new Promise(r => { const L = []; let n = 0; const f = () => { L.push(gzPos(G.gz[0], gzNow())[0]); if (++n < 60) requestAnimationFrame(f); else r(L); }; f(); })); let j = 0; for (let i = 1; i < sm.length; i++) j = Math.max(j, Math.abs(sm[i] - sm[i - 1])); ok('stones roll smoothly on the player\'s screen', j > 0 && j < .8, j);
    s = await D.end(false); ok('dying keeps it lost', s.h == 4 && s.l == 1, s); ok('the card says so', /You died/.test(await D.card()), await D.card()); ok('the retry track plays', await D.A.evaluate(() => !!(MUS && MUS._lose && !MUS.paused))); await D.shot('died');
    s = await D.play('#gwgo', 901); ok('Try again takes the next life', s.h == 3, s); s = await D.end(true); ok('winning gives the life back and moves on', s.h == 4 && s.l == 2, s); ok('a win does not play it', await D.A.evaluate(() => !(MUS && MUS._lose))); await D.shot('won');
    await D.A.evaluate(() => { srvSend({ campres: { won: 1, cid: SRV.id } }); srvSend({ ctl: 'camp', lv: 910 }); srvSend({ ctl: 'camp', lv: 905 }); }); await sleep(1500); const ch = await D.st(); ok('a player cannot claim a win or jump to a level', ch.l == 2 && ch.h == 4 && !(await D.A.evaluate(() => SRV.room)), ch);
    s = await D.play('#gwgo', 902); ok('Next level starts level 2', s.h == 3, s); await D.A.evaluate(() => srvSend({ ctl: 'leave' })); await sleep(1500); s = await D.st(); ok('leaving costs the life', s.h == 3 && s.l == 2, s);
    await D.A.evaluate(() => { srvToLobby(); G = null; showMenu(''); gwOpen(); }); await sleep(600);
    s = await D.play('#gwgo2', 902); s = await D.end(true); for (const lv of [903, 904]) { s = await D.play('#gwgo', lv); s = await D.end(true); } ok('at level 5 with no token yet', s.l == 5 && s.tk == s0.tk, s);
    s = await D.play('#gwgo', 905); s = await D.end(true); ok('level 5: one token, lives full, checkpoint', s.tk == s0.tk + 1 && s.h == 5 && s.l == 6, s); ok('the card tells it', /Checkpoint/.test(await D.card())); await D.shot('token');
    for (let i = 0; i < 5; i++) { s = await D.play('#gwgo', 906); s = await D.end(false); } ok('five deaths: out of lives', s.h == 0, s); ok('the card offers a new run at level 6', /level 6/.test(await D.card()), await D.card());
    s = await D.play('#gwgo', 906); ok('the new run starts at the checkpoint', s.l == 6 && s.h == 4, s); s = await D.end(true);
    for (const lv of [907, 908, 909, 910]) { s = await D.play('#gwgo', lv); s = await D.end(true); }
    const inv = await D.A.evaluate(k => ({ i: SRV.prof.inv[k] || 0, w: (SRV.prof.won || {})[k] || 0 }), pn.k); ok('all ten: the week\'s unlock is theirs', s.l == 11 && s.u == pn.k && (inv.i || inv.w), [s, inv]); ok('no gold or XP was paid', s.gold == s0.gold && s.xp == s0.xp && s.tk == s0.tk + 1, [s0, s]); ok('the end card names the prize', /BEATEN/i.test(await D.card()), await D.card()); await D.shot('prize');
    await D.A.evaluate(() => { document.getElementById('gwbk').click(); }); await sleep(700); await D.shot('done'); await D.A.evaluate(() => srvSend({ ctl: 'gaunt' })); await sleep(1200); ok('it cannot be played again this week', !(await D.A.evaluate(() => SRV.room)));
    /* ---- next week ---- */
    await post('/clock', String(7 * 864e5)); await D.A.evaluate(() => gwOpen()); await sleep(700); const w2 = await D.A.evaluate(() => ({ s: gwState(), k: SRV.gw.k })); ok('a week later it starts again, with another prize', w2.s.l == 1 && w2.s.h == 5 && !w2.s.t && w2.k != pn.k, w2);
    /* ---- phone: another account, on the new week ---- */
    const F = await player(true); await F.A.evaluate(() => { const d = document.querySelector('details.setup'); d.open = true; document.getElementById('gwbtn').scrollIntoView(); }); await F.A.evaluate(() => { const t = [...document.querySelectorAll('button')].find(b => b.textContent.trim() == 'Settings'); if (t) t.click(); }); await sleep(1500); await F.A.evaluate(() => document.getElementById('gwbtn').scrollIntoView({ block: 'center' })); await sleep(300); await F.shot('button'); await F.A.evaluate(() => document.getElementById('gwbtn').click()); await F.A.waitForFunction(() => document.querySelector('#gwp .gwz')); await F.shot('panel');
    const ft = await F.A.evaluate(() => { const r = document.querySelector('#gwp .gwb').getBoundingClientRect(), g = document.getElementById('gwgo2').getBoundingClientRect(); return { l: r.left, r: r.right, h: g.height, over: document.querySelector('#gwp .gwb').scrollWidth - document.querySelector('#gwp .gwb').clientWidth }; }); ok('the panel fits a phone', ft.l >= 0 && ft.r <= 375 && ft.h >= 44 && ft.over <= 1, ft);
    s = await F.play('#gwgo2', 901); await eng(() => { if (G.hold) clrHold(); }); await sleep(900); await F.shot('901'); s = await F.end(false); await F.shot('died'); ok('phone: dying costs a life', s.h == 4, s);
    s = await F.play('#gwgo', 901); ok('phone: the second life is taken', s.h == 3, s); await post('/stop', ''); await sleep(2000); s = await F.st(); ok('the engine stops: the life comes back', s.h == 4 && s.l == 1, s); await F.A.close(); await sleep(1500);
    ok('no errors in the players\' pages', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', String(e).slice(0, 500)); }
  const T = fs.readFileSync(lf, 'utf8'), L = T.split('\n').filter(l => /ERROR|error/.test(l)); if (L.length) { bad++; console.log('server log:', L.slice(0, 5).join('\n')); } if (process.env.LOGS) console.log(T.split('\n').filter(l => /gauntlet/.test(l)).slice(-8).join('\n'));
  try { if (b) await b.close(); } catch (e) {} srv.kill(); console.log(bad ? bad + ' FAILED' : 'all good'); process.exit(bad ? 1 : 0);
})();
