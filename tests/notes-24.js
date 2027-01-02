/* The twenty-fourth list (the user, 2027-01-01/02): deaths by element, traps, echoes, webs, leash, minions, Golem, burrows.
   node tests/notes-24.js [word]   Desktop and phone. Exit code 0 when everything passes. */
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
const SH = process.env.SHOTS, shot = async (p, ph, n) => { if (SH) await p.screenshot({ path: path.join(SH, (ph ? 'ph-' : '') + n + '.png') }); };
const KIT = `clearInterval(window.IV);window.IV=setInterval(()=>{G.time=300;},16);{const q=G.ps[0];q.inv=0;q.human=true;}
 window.foe=(x,y,o)=>{const e=G.ps[1];Object.assign(e,{x,y,px:x,py:y,rx:x,ry:y,hp:100,alive:true,inv:0,stn:0,stk:0,dis:null,gl:0,chk:0,dash:null,cd:1e9,human:true},o||{});return e;};
 window.arm=(k,fx,fy)=>{const q=G.ps[0];q.w=WEAPONS.findIndex(w=>w.k==k);q.ammo[k]=5;q.cdw={};q.chg={};q.rc={};q.fx=fx;q.fy=fy;q.sel=q.sel||{};q.sel[WEAPONS[q.w].t]=k;AIM={};};
 window.shoot=(k,fx,fy)=>{arm(k,fx,fy);fire(G.ps[0]);};window.sim=t=>{let n=0;while(n<t){update(1/60);n+=1/60;}};`;
const MORE = `
 window.big=()=>{hall();clearInterval(window.IV);G.time=300;for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){G.grid[y][x]=0;G.hp[y][x]=0;G.water[y][x]=0;if(G.lava)G.lava[y][x]=0;if(G.sg)G.sg[y][x]=0;}for(const o of[G.xs,G.zw])for(const n in o)if(Array.isArray(o[n]))o[n]=[];for(const n of['beam','peb','vials','dcl','wv','bice'])G[n]=[];G.lairs.forEach((l,i)=>{l.x=-20;l.y=-20;});
  const q=G.ps[0];for(const v of G.ps)for(const n of['chain','drn','stq','dis','cta'])delete v[n];Object.assign(q,{inv:0,human:true,alive:true,hp:100,stn:0,dash:null,tp:0});G.ps.forEach((e,i)=>{if(i){e.x=e.px=e.rx=1;e.y=e.py=e.ry=i;}});};
 window.put=(q,x,y)=>Object.assign(q,{x:Math.round(x),y:Math.round(y),px:x,py:y,rx:x,ry:y});
 /* imp 0 uses k exactly toward angle a */
 window.use=(k,a)=>{const q=G.ps[0];arm(k,Math.round(Math.cos(a)),Math.round(Math.sin(a)));AIM=aimSet(q,Math.cos(a),Math.sin(a));try{fire(q);}finally{AIM=null;}};
 window.hurt=e=>e.hp<100||e.chk>0||e.stat>0||!!e.dis||e.chain||(G.beam||[]).some(b=>b.v===e.i)||G.ps[0].drn;
 window.reach=(k,a,far)=>{const t=d=>{big();const q=G.ps[0];put(q,W/2,H/2);const e=foe(1,1,{cd:0,stn:1e9,mir:0,sh:0,prt:0,stat:0,frz:0,psn:0,chl:0,burnT:0,bpT:0});put(e,W/2+Math.cos(a)*d,H/2+Math.sin(a)*d);use(k,a);for(let i=0;i<150;i++){update(1/60);if(hurt(e))return true;}return false;};
  let lo=1,hi=far;for(let i=0;i<6;i++){const m=(lo+hi)/2;if(t(m))lo=m;else hi=m;}return +lo.toFixed(2);};
`;
const T = {
  async hits(p, ph) { /* slap 15 at any angle; Charge stuns half a second and drops half the purse in five bags */
    const r = await p.evaluate(() => { const o = { slap: [], ch: null };
      for (let n = 0; n < 12; n++) { big(); const a = n * .5236 + .2, q = G.ps[0]; put(q, 20, 16); const e = foe(1, 1, { cd: 0, stn: 1e9, sh: 0, inv: 0 }); put(e, 20 + Math.cos(a) * 1.1, 16 + Math.sin(a) * 1.1); q.fx = Math.round(Math.cos(a)); q.fy = Math.round(Math.sin(a)); AIM = aimSet(q, Math.cos(a), Math.sin(a)); try { slap(q); } catch (x) { slapHit(q); } finally { AIM = null; } for (let i = 0; i < 20; i++) update(1 / 60); o.slap.push(100 - e.hp); }
      big(); const q = G.ps[0]; put(q, 14, 16); const e = foe(1, 1, { cd: 0, stn: 1e9, sh: 0, inv: 0 }); put(e, 19, 16); e.bag = 400; G.chests = []; use('charge', 0); let st = 0; for (let i = 0; i < 160 && !(e.hp < 100); i++) update(1 / 60); const L = (G.chests || []).map(c => [c.v, Math.hypot(c.x + (c.ox || 0) - hbPos(e)[0], c.y + (c.oy || 0) - hbPos(e)[1])]); o.ch = { hp: e.hp, bag: e.bag, n: L.length, sum: L.reduce((s, c) => s + c[0], 0), far: Math.max(0, ...L.map(c => c[1])) }; return o; });
    res(ph + 'Slap does 15 whatever the angle', r.slap.every(v => v === 15), r.slap);
    const mc = await p.evaluate(() => [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [0, 1]].map(([x, y]) => { big(); const q = G.ps[0]; put(q, 20, 16); const m = cMon('stl', 20 + x, 16 + y); G.mons = [m]; m.rx = 20 + x * 1.42; m.ry = 16 + y * 1.42; const h = m.hp; AIM = aimSet(q, x / Math.hypot(x, y), y / Math.hypot(x, y)); try { slapHit(q); } finally { AIM = null; } const d = h - m.hp; G.mons = []; return d; }));
    res(ph + 'whatever stands close enough to claw you can be slapped, on the slanting tiles too', mc.every(v => v === 15), mc);
    res(ph + 'Charge: half the purse in five bags, two tiles at most', r.ch.hp === 75 && r.ch.bag === 200 && r.ch.n === 5 && r.ch.sum === 200 && r.ch.far <= 2.05, r.ch);
  },
  async traps(p, ph) { /* laid in .3 s, right where you stand */
    const r = await p.evaluate(() => { const o = {}; for (const [k, L] of [['spike_trap', () => G.spk || []], ['lava_trap', () => G.mines || []]]) { big(); const q = G.ps[0]; put(q, 20.3, 16.2); G.spk = []; G.mines = []; use(k, .7); const a = L().length; for (let i = 0; i < 12; i++) update(1 / 60); const b = L().length; for (let i = 0; i < 12; i++) update(1 / 60); o[k] = [a, b, L().length]; } return o; });
    res(ph + 'Spike Trap and Lava Trap lie there after .3 seconds', Object.values(r).every(v => v.join() === '0,0,1'), r);
  },
  async echo(p, ph) { /* three blasts, each smaller */
    const r = await p.evaluate(() => { big(); const q = G.ps[0]; put(q, 6, 16); G.ps.forEach((v, i) => { if (i) v.inv = 999; }); G.bombs = []; const o = [], _e = explode; G.bombs.push({ x: 20, y: 16, t: 1, r: 3, o: q, pt: performance.now() }); use('echo_bomb', 0); let n0 = 0; for (let i = 0; i < 60 * 6; i++) { const w = G.fe || G.gfx || []; update(1 / 60); const c = G.fl.filter(f => f.x > 12).length; if (c && !n0) o.push(0); if (c) o[o.length - 1] = Math.max(o[o.length - 1], c); n0 = c; } return o; });
    res(ph + 'Echo Bomb: three blasts, each smaller than the one before', r.length === 3 && r[0] > r[1] && r[1] > r[2], r);
  },
  async stay(p, ph) { /* foam stays; walls and foam in a crater stand on its floor */
    const r = await p.evaluate(() => { big(); const q = G.ps[0]; put(q, 20, 16); use('foam_blast', 0); for (let i = 0; i < 120; i++) update(1 / 60); const n = () => Object.keys(G.foam || {}).length, a = n(); for (let i = 0; i < 60 * 40; i++) { q.inv = 9; update(1 / 60); } return [a, n()]; });
    res(ph + 'foam stays until it is dug', r[0] > 3 && r[0] === r[1], r);
  },
  async web(p, ph) { /* a rolling bomb is caught in a web */
    const r = await p.evaluate(() => { big(); const q = G.ps[0]; put(q, 14, 16); use('spider_web', 0); for (let i = 0; i < 30; i++) update(1 / 60); put(q, 12, 16); q.fx = 1; q.fy = 0; G.bombs = [{ x: 13, y: 16, t: 9, r: 1, o: q, pt: performance.now() }]; const b = G.bombs[0]; G.thr = []; b.kk = 1; b.tpr = { x: 13, y: 16, vx: 6, vy: 0, a: 3, kb: q }; for (let i = 0; i < 90; i++) { q.inv = 9; update(1 / 60); } const c = G.bombs[0]; return c ? [!!c.wbt, c.x + (c.ox || 0)] : ['gone']; });
    res(ph + 'a bomb gets stuck in a web', r[0] === true, r);
  },
  async minions(p, ph) { /* straight to a chicken and flat it is; round a wall when that is cheaper; stone is chipped */
    const r = await p.evaluate(() => { const o = {}, go = (walls, k) => { big(); const q = G.ps[0]; put(q, 6, 6); q.inv = 99; const e = foe(1, 1, { cd: 0, stn: 1e9, sh: 0, inv: 0, rt: 0, rl: 9, hp: 100, chk: 0, stat: 0 }); put(e, 18, 14); walls(); G.minions = [{ o: q, x: 11, y: 18, px: 11, py: 18, t: 20, cd: 0, dx: 1, dy: 0, run: 0 }]; let d = 0, x = 11, y = 18, t = 0; for (; t < 600; t++) { e.stn = 9; e.inv = 0; if (k == 'chk') e.chk = 9; else { e.stat = 9; if (e.hp < 100) break; } update(1 / 60); const m = G.minions[0]; if (m) { d += Math.hypot(m.px - x, m.py - y); x = m.px; y = m.py; } if (!e.alive) break; } return { dead: !e.alive, hp: e.hp, d: +d.toFixed(2), t: +(t / 60).toFixed(1) }; };
      o.open = go(() => { }, 'chk'); o.wall = go(() => { for (let y = 12; y < 20; y++) { G.grid[y][15] = 1; } }, 'chk'); o.dirt = go(() => { for (let y = 2; y < 30; y++) { G.grid[y][15] = 2; G.hp[y][15] = 40; } }, 'chk'); o.stone = go(() => { }, 'stat'); return o; });
    res(ph + 'a minion runs straight at a chicken and stomps it', r.open.dead && r.open.d < 8.6, r.open); res(ph + 'round a wall it cannot dig', r.wall.dead && r.wall.d < 17, r.wall); res(ph + 'through a thin wall of dirt', r.dirt.dead && r.dirt.d < 10, r.dirt); res(ph + 'a stone imp is chipped as before', !r.stone.dead && r.stone.hp < 100 && r.stone.d < 8.6, r.stone);
  },
  async golem(p, ph) { /* level 10: the roof comes down for every 100 life lost, and he is not boxed in */
    const r = await p.evaluate(() => { clearInterval(window.IV); startCampaign0(10); const m = G.cGol, q = G.ps[0]; G.cp.tq = []; G.hold = null; m.sleep = 0; const n = () => { let k = 0; for (let y = 3; y <= 18; y++) for (let x = 2; x <= 24; x++) k += G.grid[y][x] === 0 ? 1 : 0; return k; }, o = []; for (let k = 0; k < 3; k++) { G.drops = []; const a = n(); m.ram = 1; monHurt(m, k ? 100 : 101, q, 0); m.ram = 0; const R = new Set(G.zrl.map(c => c[0] + ',' + c[1])); o.push([+(G.drops.length / a).toFixed(2), G.drops.filter(d => R.has(d.x + ',' + d.y)).length]); } return o; });
    res(ph + 'the Golem drops 35 in 100 of the roof per 100 life, never on the rails', r.every(v => v[0] > .3 && v[0] < .37 && v[1] === 0), r);
  },
  async leash(p, ph) { /* as long as your kick, pulled at any angle; cut by a burrow */
    const r = await p.evaluate(() => { const q = G.ps[0], o = [Math.abs(leashR(q) - 5 - flOf(q)) < .01]; big(); put(q, 20, 16); q.lsh = 9; const b = { x: 24, y: 18, t: 99, r: 1, o: q, pt: performance.now(), ox: 0, oy: 0 }; G.bombs = [b]; const P = []; for (let i = 0; i < 20; i++) { dragTo(b, 20, 16, .15); P.push(frPos(b)); } const off = Math.max(...P.map(([x, y]) => Math.abs((y - 16) * 4 - (x - 20) * 2) / Math.hypot(4, 2))); o.push(+off.toFixed(3), +Math.hypot(P[19][0] - 24, P[19][1] - 18).toFixed(2)); return o; });
    res(ph + 'a leashed bomb is pulled in a straight line at any angle', r[0] && r[1] < .05 && r[2] > 2.8, r);
  },
  async deaths(p, ph) { /* each element leaves its own death */
    const r = await p.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)), o = {}; for (const k of ['poison', 'lightning', 'fire', 'ice', 'physical']) { big(); window.IV = setInterval(() => { }, 1e6); const q = G.ps[0]; put(q, 16, 20); q.inv = 999; const e = foe(1, 1, { sh: 0, inv: 0 }); put(e, 18, 18); KWT.set(e, [k, G.time]); kill(e, q); o[k] = e.dw; await w(700); } return { o, warn: TP.warned || null }; });
    res(ph + 'a death knows its element and every one draws', Object.values(r.o).join('') === 'plfib' && !r.warn, r);
  },
  async draw(p, ph) { /* burrows, pools, ice and an imp that dives and climbs out all draw without a fault */
    const r = await p.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); big(); const q = G.ps[0], e = G.ps[1]; for (const z of G.ps) put(z, 28, 28); put(q, 16, 20); q.inv = 999; let H_ = 0; G.holes = [{ a: { x: 14, y: 18, ox: 0, oy: 0 }, b: { x: 19, y: 17, ox: .2, oy: .1 } }]; setLava && setLava(18, 21, 1); put(e, 14, 18); e.inv = 0; e.frz = 1; await w(400); e.frz = 0; tunStart(e, { x: 19, y: 17, ox: .2, oy: .1 }, { x: 14, y: 18 }); e.tun.d = .5; for (let i = 0; i < 40 && (i < 12 || e.tun); i++) { await w(60); H_ = Math.max(H_, TP.holes || 0); } return { H_, out: !e.tun, gl: TP.gl ? TP.gl.getError() : 0, warn: TP.warned || null }; });
    res(ph + 'holes with depth, a dive and a climb out, all without a fault', r.H_ === 2 && r.out && !r.gl && !r.warn, r);
  },
};
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; } fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); const b = await pw.chromium.launch({ executablePath: EXE, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const jobs = []; for (const n in T) if (!process.argv[2] || n.includes(process.argv[2])) for (const ph of ['', 'phone ']) jobs.push([n, ph]);
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const [n, ph] = jobs.shift(), c = await b.newContext(ph ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 700 } }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); try { await D.open(p, 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1&tp=1'); await p.evaluate(HALL); await p.evaluate(() => { TP.bio = 'c'; TP.start(4, 'top'); if (typeof zInit == 'function') zInit(); if (typeof xInit == 'function') xInit(); }); await p.waitForTimeout(1800); if (n != 'castle') await p.evaluate(() => hall()); await p.evaluate(KIT); await p.evaluate(MORE); await T[n](p, ph); const w = await p.evaluate(() => Object.keys(TP.warned || {})); if (w.length) res(ph + n + ': the 3D view had no fault', false, w); } catch (e) { res(ph + n, false, String(e.message || e).slice(0, 300)); } if (errs.length) res(ph + n + ': no page errors', false, errs.slice(0, 3)); await c.close(); } }));
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
