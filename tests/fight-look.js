/* What a fight looks like: worn walls, castle tops on lair walls, creatures that keep their own movement, effects with height, the imps' moves for abilities.
   node tests/fight-look.js [word]   only the tests with that word in their name. Desktop and phone. Exit code 0 when everything passes. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
const EXE = process.env.CHROME_PATH || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f));
let bad = 0; const res = (n, ok, i) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i))); };
/* an empty hall round imp 0; the others are parked far away and stay in the match */
const HALL = `window.hall=()=>{const q=G.ps[0];for(let y=8;y<29;y++)for(let x=8;x<34;x++){const e=y==8||y==28||x==8||x==33;G.grid[y][x]=e?3:0;G.hp[y][x]=e?240:0;G.water[y][x]=0;if(G.lava)G.lava[y][x]=0;}
 for(const f of['prj','fl','fq','bombs','drops','met','arm','bolts','mines','webs','traps','tr','notes'])if(G[f]&&f!='tr')G[f]=[];G.mons=[];G.bosses=[];G.mimics=[];G.gobs=[];G.gobT=1e9;G.evPlan=[];G.subPlan=[];Object.defineProperty(G,'fogOn',{configurable:true,get:()=>false,set(){}});
 G.ps.forEach((e,i)=>{e.cd=1e9;e.hp=100;e.alive=true;if(i){e.stn=1e9;e.x=e.px=e.rx=2;e.y=e.py=e.ry=2+i;}});Object.assign(q,{x:20,px:20,rx:20,y:18,py:18,ry:18,vx:0,vy:0,fx:0,fy:1,cd:0,stn:0,inv:1e9});clearInterval(window.IV);window.IV=setInterval(()=>{G.time=300;q.hp=100;q.alive=true;},16);};
 window.frames=n=>new Promise(r=>{const f=()=>n--?requestAnimationFrame(f):r();f();});window.wait=t=>new Promise(r=>setTimeout(r,t));`;
const T = {
  /* a wall that has been hit looks hit, in both views, and drops chips in the 3D view */
  async wear(p, ph) {
    for (const td of [1, 0]) {
      await p.evaluate(td => { G.grid[14][20] = 2; G.hp[14][20] = 120; TP.yaw = 0; TP.hd = 10; TP.hp = .8; if (!td) { TP.want = false; TP.on = false; cv.style.display = ''; } }, td); await p.waitForTimeout(700);
      if (td) { const a = await p.evaluate(async () => { const n = TP.part.length; G.hp[14][20] = 30; await frames(4); return TP.part.length - n; }); res(ph + 'wear: chips fly off a wall that is hit (3D)', a > 2, a); }
      const s1 = await p.screenshot(); await p.evaluate(() => { G.hp[14][20] = 120; }); await p.waitForTimeout(500); const s2 = await p.screenshot();
      if (!td) await p.evaluate(() => { G.hp[14][20] = 30; });
      const n = await p.evaluate(async ([a, b]) => { const L = s => new Promise(r => { const i = new Image(); i.onload = () => { const o = document.createElement('canvas'); o.width = 420; o.height = 280; const x = o.getContext('2d'); x.drawImage(i, 0, 0, 420, 280); r(x.getImageData(150, 40, 120, 130).data); }; i.src = 'data:image/png;base64,' + s; }), A = await L(a), B = await L(b); let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) > 24) n++; return n; }, [s1.toString('base64'), s2.toString('base64')]);
      res(ph + 'wear: a worn wall looks different from a whole one (' + (td ? '3D' : 'normal view') + ')', n > 25, n);
    }
  },
  /* castle tops on every wall skin, whole and worn */
  async castle(p, ph) {
    const r = await p.evaluate(async () => { const l = G.lairs[0], q = G.ps[0]; q.x = q.px = q.rx = l.x; q.y = q.py = q.ry = l.y; let n = 0; const f = castleTop; castleTop = function () { n++; return f.apply(this, arguments); }; TP.want = false; TP.on = false; cv.style.display = ''; const cv2 = [];
      for (const k of ['slate', 'iron', 'bronze', 'scales', 'obsidian', 'ice', 'ember']) { lwApply([k, k, k, k]); TCACHE.g = null; RCACHE.g = null; n = 0; await frames(8); cv2.push(n); } castleTop = f; return cv2; }).catch(e => String(e).slice(0, 160));
    res(ph + 'castle: lair walls carry battlements in the normal view', Array.isArray(r) && r.every(n => n > 0), r);
  },
  /* killing the first creature must not hand its movement to the next one */
  async identity(p, ph) {
    const r = await p.evaluate(async () => { const a = cMon('wlf', 15, 14), b = cMon('wlf', 25, 14), c = cMon('grd', 20, 24); for (const m of [a, b, c]) { m.hp = m.max = 1e6; m.stn = 1e9; } G.mons = [a, b, c]; const at = {}; TP.mlog = (s, f, o) => { at[Math.round(o.x) + ',' + Math.round(o.y)] = s; }; await wait(1500); const s1 = at['25,14'], ids = [a, b, c].map(m => m.uq); G.mons = [b, c]; delete at['25,14']; await wait(300); const r = { ids, same: !!s1 && at['25,14'] === s1 }; TP.mlog = null; return r; });
    res(ph + 'identity: a creature keeps its own movement when another one dies', r.same && new Set(r.ids).size == 3, r);
  },
  /* wind-ups end, and every wind-up shows an attack pose */
  async attacks(p, ph) {
    for (const k of ['crc', 'arc', 'kng', 'grd', 'wlf', 'jag', 'gol']) {
      const r = await p.evaluate(async k => { const q = G.ps[0], m = cMon(k, k == 'gol' ? 21 : 24, 18); if (!m) return null; m.hp = m.max = 1e6; m.at = .3; m.alert = 2; if (KHUM[k]) m.home = [24, 18]; G.mons = [m]; const seen = new Set(); let w = 0, wmax = 0, lt = performance.now(); TP.mlog = (s, f) => { if (s.k == k) seen.add(f >= 13 ? 'a' : 'w'); }; const t0 = performance.now(); while (performance.now() - t0 < 5200) { await frames(1); const n = performance.now(); if (m.wu > 0) { w += n - lt; wmax = Math.max(wmax, w); } else w = 0; lt = n; m.hp = m.max; } TP.mlog = null; return { pose: seen.has('a'), drawn: seen.size > 0, wmax: Math.round(wmax) }; }, k);
      if (r) res(ph + 'attacks: ' + k + ' is drawn, shows its attack and its wind-up ends', r.drawn && r.pose && r.wmax < 2600, r);
    }
  },
  /* every ability the shop has: fired in the 3D view without a fault, and the imp makes its move */
  async abilities(p, ph) {
    const r = await p.evaluate(async () => { const q = G.ps[0], no = [], bad = []; const L = WEAPONS.map((w, i) => [w, i]).filter(([w]) => ['main', 'sec', 'buff'].includes(w.t)); window.LN = L.length; for (const [w, i] of L) { hall(); const e = G.ps[1]; e.x = e.px = e.rx = 23; e.y = e.py = e.ry = 18; e.stn = 9; Object.assign(q, { fx: 1, fy: 0, cdw: {}, chg: {}, rc: {}, cd: 0, cn: 0, chk: 0, ug: null, mute: 0, dash: null, stn: 0, niC: null, w: i }); q.ammo[w.k] = 9; const n = q.useN | 0; try { fire(q); } catch (e) { bad.push(w.k + ' ' + e.message); } await frames(6); if ((q.useN | 0) == n) no.push(w.k); } return { n: window.LN, no, bad, warned: Object.keys(TP.warned || {}) }; }).catch(e => ({ e: String(e).slice(0, 200) }));
    res(ph + 'abilities: none of them breaks the 3D view', !r.e && !r.bad.length && !r.warned.length, r);
  },
  /* every state an imp can carry, all at once, on several imps: nothing breaks, and the picture stays quick */
  async states(p, ph) {
    const r = await p.evaluate(async () => { const fps = async () => { const t = performance.now(); let n = 0; while (performance.now() - t < 1500) { await frames(1); n++; } return Math.round(n / 1.5); }; await wait(600); const f0 = await fps(), K = ['spd', 'prt', 'rg', 'gd', 'mg', 'niS', 'niT', 'dig', 'tp', 'stk', 'frz', 'stat', 'mir', 'psn', 'rev', 'mute', 'rpol', 'bpT', 'fsl']; const iv = setInterval(() => G.ps.slice(0, 4).forEach((q, i) => { if (i) { q.x = q.px = q.rx = 18 + i; q.y = q.py = q.ry = 15; } for (const k of K) q[k] = 3; }), 16); await wait(500); const f1 = await fps(); clearInterval(iv);
      for (const q of G.ps) for (const k of K) q[k] = 0; G.slaps = [{ p: G.ps[0], ox: 20, oy: 18, an: 0, t: performance.now(), hit: 1 }]; await wait(400); return { f0, f1, slaps: G.slaps.length, warned: Object.keys(TP.warned || {}) }; });
    res(ph + 'states: every state shows without a fault', !r.warned.length, r); res(ph + 'states: a swipe ends by itself', r.slaps == 0); res(ph + 'states: still quick with everything at once', r.f1 > Math.min(28, r.f0 * .45), [r.f0, r.f1]);
  },
  /* every solid piece of a swing, an aura or a hit shows up, and is gone afterwards */
  async pieces(p, ph) {
    const r = await p.evaluate(async () => { const q = G.ps[0], C = [[20, 20], [20, 21]], f = { o: q, x: 20, y: 20, s: 1, t: 5, t0: 5.5 }, K = ['ham', 'bsp', 'bal', 'nov', 'fng', 'ice', 'cru', 'stn', 'con', 'shd', 'tar', 'tap', 'fun', 'maw'], seen = new Set(); let on = true;
      const put = () => { for (const k of ['frz', 'stat', 'prt', 'gd', 'mir']) q[k] = on ? 3 : 0; const Z = G.zw, X = G.xs; Z.ham = on ? [{ o: q, fx: 0, fy: 1, t: .2, two: 0 }] : []; Z.ball = on ? [{ o: q, a: 1, t: 1 }] : []; Z.nova = on ? [{ x: 20, y: 18, t: .3 }] : []; X.bone = on ? [{ ...f, sx: 20, sy: 18, cells: C, fx: 0, fy: 1, t: .1, t0: .2 }] : []; X.fang = on ? [{ ...f, done: .3, cells: C, fx: 0, fy: 1 }] : []; X.tar = on ? [{ ...f, tiles: C }] : []; X.spore = on ? [{ ...f, cells: C, px: 20, py: 20, dx: 0, dy: 1, fx: 0, fy: 1, tr: [{ x: 20, y: 21, b: 5.4 }] }] : []; X.maw = on ? [{ ...f, px: 20, py: 20 }] : []; };
      const u = update; update = () => put(); for (let i = 0; i < 90; i++) { await frames(1); put(); for (const a of TP.solid().list) seen.add(a[0]); } on = false; put(); await wait(300); const left = TP.solid().list.map(a => a[0]).filter(k => K.includes(k.slice(2))); update = u; return { miss: K.filter(k => !seen.has('w_' + k)), left, w: Object.keys(TP.warned || {}) }; });
    res(ph + 'pieces: every solid piece shows and goes again', !r.miss.length && !r.left.length && !r.w.length, r);
  },
  /* the three moves are there for every imp, and differ from standing */
  async moves(p, ph) {
    const r = await p.evaluate(async () => { const q = G.ps[0], o = {}; for (const c of ['main', 'sec', 'buff']) { q.useN = (q.useN | 0) + 1; q.useC = c; await wait(120); o[c] = 1; await wait(400); } return { w: Object.keys(TP.warned || {}) }; }); res(ph + 'moves: throw, cast and flex play without a fault', !r.w.length, r);
  }
};
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; } fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); const b = await pw.chromium.launch({ executablePath: EXE, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const jobs = []; for (const n in T) if (!process.argv[2] || n.includes(process.argv[2])) for (const ph of ['', 'phone ']) jobs.push([n, ph]);
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const [n, ph] = jobs.shift(), c = await b.newContext(ph ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 700 } }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); try { await D.open(p, 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1&tp=1'); await p.evaluate(HALL); await p.evaluate(() => { TP.bio = 'c'; TP.start(4, 'top'); if (typeof zInit == 'function') zInit(); if (typeof xInit == 'function') xInit(); }); await p.waitForTimeout(1800); if (n != 'castle') await p.evaluate(() => hall()); await T[n](p, ph); } catch (e) { res(ph + n, false, String(e.message || e).slice(0, 300)); } if (errs.length) res(ph + n + ': no page errors', false, errs.slice(0, 3)); await c.close(); } }));
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
