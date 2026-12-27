/* The five new imps over a real server: locked for a normal account, playable for a tester account, every buff pressed on the keyboard and compared on the server and on the screen.
   node tests/imps-online.js   Needs CHROME_PATH, and server/econ.json made with: cd server && node mkecon.js */
require('./gpu.js');
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright')), sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(v)); };
(async () => {
  const port = 8600 + Math.floor(Math.random() * 800), dbg = port + 1000, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'impmp-')), lf = path.join(tmp, 'server.log'), log = fs.openSync(lf, 'w');
  /* open the engine's browser to this test, without touching the server's code */
  const hook = path.join(tmp, 'hook.js');
  fs.writeFileSync(hook, `const c=require(${JSON.stringify(path.join(R, 'server/node_modules/playwright'))}).chromium,l=c.launch;let b;c.launch=async function(o){return b=await l.call(c,o);};
require('http').createServer((q,r)=>{let t='';q.on('data',d=>t+=d);q.on('end',async()=>{let v;try{const pg=b.contexts().flatMap(x=>x.pages()).find(x=>/dedicated=/.test(x.url()));v={v:await pg.evaluate('('+t+')()')};}catch(e){v={e:String(e)};}r.end(JSON.stringify(v));});}).listen(${dbg},'127.0.0.1');`);
  const E = { evaluate: async f => { const v = await (await fetch('http://127.0.0.1:' + dbg, { method: 'POST', body: String(f) })).json(); if (v.e) throw new Error('engine: ' + v.e); return v.v; },
    waitForFunction: async (f, a, o) => { const t = Date.now(); for (;;) { let v = 0; try { v = await E.evaluate(f); } catch (e) {} if (v) return; if (Date.now() - t > o.timeout) throw new Error('engine: waited too long for ' + f); await sleep(100); } } };
  const srv = cp.spawn(process.execPath, ['--require', hook, 'server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, process.env, { NO_STICKS: 1, PORT: port, DATA_DIR: tmp, START_CASH: 5000, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] });
  let b;
  try {
    await sleep(2500); b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio'] });
    const A = await b.newPage(process.env.PHONE ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : {}); const errs = []; A.on('console', m => { if (/^online/.test(m.text())) errs.push(m.text().slice(0, 160)); }); A.on('pageerror', e => errs.push(e.message));
    await A.goto(`http://127.0.0.1:${port}/index.html?server=ws://127.0.0.1:${port}/ws`); await sleep(1000);
    await A.evaluate(() => { if (!SRV.ws) srvConnect(null); }); await A.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
    await A.evaluate(([n, p]) => srvSend({ ctl: 'register', name: n, pass: p }), ['mp' + Date.now().toString(36).slice(-6), crypto.randomBytes(9).toString('hex')]);
    await A.waitForFunction(() => SRV.acct && SRV.prof);
    const db = () => { const { DatabaseSync } = require('node:sqlite'); return new DatabaseSync(path.join(tmp, 'impattack.db')); }, NEW = ['Pinch', 'Switch', 'Wick', 'Latch', 'Morbid'];
    /* ---- a normal account: every new imp and its buff is refused by the server, and the arrows still go round ---- */
    const say = m => A.evaluate(async m => { SRV.err = ''; const w = new Promise(r => { const f = e => { let d; try { d = JSON.parse(e.data); } catch (x) { return; } if (d.ctl == 'shoperr' || d.ctl == 'prof') { SRV.ws.removeEventListener('message', f); r({ c: d.ctl, m: d.msg, ch: d.prof && d.prof.ch }); } }; SRV.ws.addEventListener('message', f); }); srvSend(m); return w; }, m);
    let v = []; for (let ch = 8; ch < 13; ch++) v.push(await say({ ctl: 'look', ch })); ok('the server refuses every new imp', v.every(q => q.c == 'shoperr' && /win this imp on the Fortune Wheel/.test(q.m) && q.ch < 8), v);
    v = []; for (const k of ['sticky_fingers', 'swap', 'trigger', 'cling', 'raise']) v.push(await say({ ctl: 'buy', k })); ok('and refuses to sell their buffs', v.every(q => q.c == 'shoperr' && /on the Fortune Wheel/.test(q.m)), v.map(q => q.m));
    v = []; for (let i = 0; i < 13; i++) { await A.evaluate(() => document.querySelector('#scrI [data-ch="1"]').click()); await sleep(250); v.push(await A.evaluate(() => [CHARS[S.ch].n, !!document.getElementById('implock'), SRV.prof.ch])); }
    ok('the arrows show all 13 imps, locked ones with a lock, and come back round', new Set(v.map(q => q[0])).size == 13 && NEW.every(n => v.find(q => q[0] == n)[1]) && v.every(q => q[2] < 8), v.map(q => q.join(':')).join(' '));
    /* ---- a tester account: a real match over the server, each buff pressed on the keyboard ---- */
    { const d = db(), r = d.prepare('SELECT acct,json FROM profiles').get(), o = JSON.parse(r.json); o.all = 1; d.prepare('UPDATE profiles SET json=? WHERE acct=?').run(JSON.stringify(o), r.acct); d.close(); }
    v = await say({ ctl: 'look', ch: 11 }); ok('a tester account may pick Latch', v.c == 'prof' && v.ch == 11, v); await sleep(300);
    await A.evaluate(() => { srvSend({ ctl: 'create', pub: false }); document.getElementById('onl').classList.add('on'); }); await A.waitForFunction(() => SRV.room && ONL.peers[0] && ONL.peers[0].st == 'open' && SRV.lob);
    await E.waitForFunction(() => !ONM.active && ONL.peers.some(p => p.st == 'open' && p.prof), null, { timeout: 15000 }); await sleep(500);
    await A.evaluate(() => onlAct('srvstart')); await E.waitForFunction(() => ONM.active && G && G.ps, null, { timeout: 20000 }); await A.waitForFunction(() => ONM.active && G && G.ps && G.ps[ONM.me], null, { timeout: 20000 });
    ok('the match has Latch in it, on the server and on the screen', await E.evaluate(() => CHARS[CHR[ONL.peers.find(q => q.prof).slot]].n) == 'Latch' && await A.evaluate(() => CHARS[CHR[ONM.me]].n) == 'Latch');
    /* a quiet corner of the server's match: open floor, one enemy that stands still, everybody else far away */
    await E.evaluate(() => { const me = G.ps[ONL.peers.find(q => q.prof).slot], o = G.ps.filter(q => q !== me), V = o[0], cx = Math.floor(W / 2), cy = Math.floor(H / 2); window.P_ = me; window.V_ = V; window.PUT = (q, x, y) => { q.x = q.px = q.rx = x; q.y = q.py = q.ry = y; q.vx = q.vy = 0; q.tun = null; q.dash = null; };
      for (let y = cy - 6; y <= cy + 6; y++) for (let x = cx - 9; x <= cx + 9; x++) { G.grid[y][x] = 0; G.water[y][x] = 0; } G.mons = []; G.gobT = 1e9; G.evPlan = []; window.C_ = [cx, cy];
      const u = update; update = function (dt) { for (const q of o) { q.cd = 9; q.wn = 1e9; q.hp = 100; } me.hp = Math.max(60, me.hp); G.time = Math.max(G.time, 200); return u.apply(this, arguments); }; });
    const set = (k, dx) => E.evaluate(`() => { const p = P_, [cx, cy] = C_; p.sel = Object.assign({}, p.sel, { buff: '${k}' }); p.ammo['${k}'] = 5; p.cdw = {}; p.bw = {}; p.hearts = []; p.niC = null; p.niT = p.niS = 0; p.bag = 0; p.sc = 0; G.bombs = []; G.fl = []; PUT(p, cx, cy); PUT(V_, cx + ${dx}, cy); V_.ug = null; V_.cn = 0; V_.hearts = []; V_.bag = 800; V_.sh = 0; V_.inv = 0; p.fx = 1; p.fy = 0; }`);
    const key = async () => { await A.evaluate(() => { const a = document.activeElement; if (a) a.blur(); }); await A.keyboard.down('ShiftLeft'); await sleep(120); await A.keyboard.up('ShiftLeft'); await sleep(450); }, both = async f => [await E.evaluate('() => { const p = P_, V = V_; return ' + f + '; }'), await A.evaluate('(() => { const p = G.ps[ONM.me]; const V = G.ps.find(q => q !== p); return ' + f + '; })()')];
    await set('sticky_fingers', 1); await sleep(300); await key(); v = await both('p.niS > 4'); ok('online Sticky Fingers', v[0] && v[1], v);
    await E.evaluate(() => { P_.base = 'slap'; PUT(V_, P_.x + 1, P_.y); V_.inv = 0; P_.fx = 1; P_.fy = 0; baseUse(P_); }); await sleep(400); v = await both('p.bag'); ok('  the slap robs 5% of the purse ($40 of $800), seen on the screen too', v[0] == 40 && v[1] == 40, v);
    await set('swap', 4); await sleep(300); const s0 = await E.evaluate(() => [P_.x, V_.x]); await key(); v = await both('p.x'); ok('online Swap', v[0] == s0[1] && v[1] == s0[1] && await E.evaluate(() => V_.x) == s0[0], [s0, v]);
    v = await both('[p.useN, p.useC]'); ok('online: the ability move is counted the same on both sides', v[0][0] > 0 && v[0].join() == v[1].join(), v);
    /* creatures: the same name on both sides, kept when an earlier one dies, and walking without jumps on the player's screen */
    await E.evaluate(() => { const [cx, cy] = C_; G.kz = G.kz || 0; const L = [cMon('spi', cx - 6, cy - 4), cMon('rat', cx - 2, cy - 4), cMon('grd', cx + 5, cy - 4)]; for (const m of L) { m.hp = m.max = 1e6; } L[2].home = [cx + 5, cy - 4]; G.mons = L; }); await sleep(700);
    const ids = 'G.mons.filter(m => m.alive).map(m => m.uq + m.k)'; const i1 = await both(ids); await E.evaluate(() => { G.mons.shift(); });
    const jm = await A.evaluate(async () => { let last = {}, mx = 0, n = 0; const t0 = performance.now(); while (performance.now() - t0 < 2500) { await new Promise(r => requestAnimationFrame(r)); for (const m of G.mons) { const l = last[m.uq]; if (l) { mx = Math.max(mx, Math.hypot(m.rx - l[0], m.ry - l[1])); n++; } last[m.uq] = [m.rx, m.ry]; } } return [+mx.toFixed(2), n]; });
    const i2 = await both(ids); ok('online: creatures keep their own name when an earlier one dies', i1[0].join() == i1[1].join() && i1[0].length == 3 && i2[1].join() == i1[1].slice(1).join(), [i1, i2]); ok('online: creatures walk without jumps on the other screen', jm[1] > 100 && jm[0] < .6, jm); await E.evaluate(() => { G.mons = []; });
    await set('trigger', 8); await sleep(300); await key(); v = await both('p.niT > 4'); await E.evaluate(() => { P_.base = 'bomb'; P_.bsup = 3; P_.max = 3; P_.bombs = 0; place(P_); PUT(P_, C_[0] - 7, C_[1] + 4); }); await sleep(3200); const held = await both('G.bombs.length'); await key(); const gone = await both('G.bombs.length'); ok('online Trigger: waits past the fuse, then all go off on the second press', v[0] && v[1] && held[0] == 1 && held[1] == 1 && gone[0] == 0 && gone[1] == 0, [v, held, gone]);
    await set('cling', 1); await sleep(300); await key(); v = await both('!!p.niC'); await E.evaluate(() => { PUT(V_, C_[0] + 4, C_[1]); }); await sleep(300); const ride = await both('p.x - G.ps.find(q => q.i === p.niC.i).x'); await key(); const hop = await both('[!p.niC, G.bombs.length]'); ok('online Cling: on, carried along, hop leaves a bomb', v[0] && v[1] && ride[0] == 0 && ride[1] == 0 && hop[0][0] && hop[1][0] && hop[0][1] == 1 && hop[1][1] == 1, [v, ride, hop]); await sleep(1500);
    await set('raise', 6); await E.evaluate(() => { G.bones = [{ x: C_[0] + 2, y: C_[1] + 1, k: 'spi', t: 10, m: {} }]; }); await sleep(400); const bn = await both('(G.bones || []).length'); if (process.env.SHOT) await A.screenshot({ path: path.join(process.env.SHOT, 'online-bones.png') }); await key(); v = await both('G.mons.filter(m => m.ra === p.i && m.alive).length'); ok('online Raise: the bones show on the screen and the creature rises there', bn[0] == 1 && bn[1] == 1 && v[0] == 1 && v[1] == 1, [bn, v]);
    if (process.env.SHOT) await A.screenshot({ path: path.join(process.env.SHOT, 'online-raised.png') });
    /* the one-off moves: each reaches the player's screen and starts there */
    v = await both('p.bfN || 0'); ok('online: the buff move, once per buff used, the same count on both sides', v[0] >= 5 && v[0] == v[1], v);
    await A.evaluate(() => { window.MV_ = {}; TP.ilog = (q, k, h) => { if (q !== G.ps[ONM.me]) return; MV_[k] = (MV_[k] || 0) + 1; if (h > 0) MV_.hurt = (MV_.hurt || 0) + 1; }; }); const trk = () => A.evaluate(() => ({ h: MV_.hurt || 0, f: MV_.flex || 0, fl: G.ps[ONM.me].flN || 0, all: MV_ }));
    await E.evaluate(() => { P_.hp = 100; P_.inv = 0; }); await sleep(700); const m0 = await trk(); await E.evaluate(() => { P_.hp = 75; }); await sleep(400); const m1 = await trk(); ok('online: a hit makes the imp flinch on the screen', m1.h > m0.h, [m0, m1]);
    await E.evaluate(() => { const m = { k: 'spi', x: C_[0] + 3, y: C_[1] + 3, rx: 0, ry: 0, hp: 25, max: 25, alive: true, dead: 0, t: 0, mv: 0, at: 0, inv: 0, fl: 0, fx: 1, fy: 0, st: '', st2: 0, fz: 0, wb: 0, tr: [], last: null }; G.mons.push(m); monKill(m, P_); }); await sleep(500); const m2 = await trk(); ok('online: a kill makes the imp flex on the screen', m2.fl == m1.fl + 1 && m2.f > 0, [m1, m2]);
    await A.evaluate(() => onlAct('leave')); await sleep(600); ok('no errors in the player\'s page', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', String(e).slice(0, 500)); }
  const L = fs.readFileSync(lf, 'utf8').split('\n').filter(l => /ERROR|error/.test(l)); if (L.length) { bad++; console.log('server log:', L.slice(0, 5).join('\n')); }
  try { if (b) await b.close(); } catch (e) {} srv.kill(); console.log(bad ? bad + ' FAILED' : 'all good'); process.exit(bad ? 1 : 0);
})();
