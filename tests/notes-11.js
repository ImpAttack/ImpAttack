/* The eleventh list (2026-12-28): weapons work by position instead of by tile. How the charges, pushes, mirrors, traps, pads, clouds and the two spinning weapons behave, and the controller, the sandbox lever and won imps.
   node tests/notes-11.js [word]   only the tests with that word in their name. Desktop and phone. Exit code 0 when everything passes. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
const EXE = process.env.CHROME_PATH || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f));
let bad = 0; const res = (n, ok, i) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok || i === undefined ? '' : '  ' + JSON.stringify(i))); };
/* an empty hall with imp q in the middle and imp v far off; shoot() fires at any angle, sim() runs the match */
const HALL = `window.hall=()=>{const q=G.ps[0];G.lairs.forEach(l=>{l.x=l.y=2;});for(let y=8;y<29;y++)for(let x=8;x<34;x++){const e=y==8||y==28||x==8||x==33;G.grid[y][x]=e?3:0;G.hp[y][x]=e?240:0;G.water[y][x]=0;if(G.lava)G.lava[y][x]=0;}
 for(const f of['prj','fl','fq','bombs','drops','met','arm','bolts','mines','webs','traps','fis','lpool','dcl','spk','minions','beam','holes'])G[f]=[];G.bice=[];G.wv=[];G.xs=null;G.zw=null;xInit();zInit();G.mons=[];G.bosses=[];G.mimics=[];G.gobs=[];G.gobT=1e9;G.evPlan=[];G.subPlan=[];Object.defineProperty(G,'fogOn',{configurable:true,get:()=>false,set(){}});TP.aimOf=()=>null;
 G.ps.forEach((e,i)=>{Object.assign(e,{cd:0,hp:100,alive:true,stn:0,stk:0,stat:0,prt:0,sh:0,dis:null,dash:null,chk:0,gl:0,psn:0,frz:0,gs:0,mir:0,rpol:0,drn:null,inv:0,tun:null,ug:null,bdg:null,niC:null,padc:0,chl:0,burnT:0,bpT:0,psh:null,cta:null,stq:0,free:true,human:true,ammo:{},cdw:{},chg:{},rc:{},vx:0,vy:0});if(i>1){e.stn=1e9;e.human=false;put(e,2,2+i);}});put(q,20,18);put(G.ps[1],2,3);};
 window.put=(p,x,y)=>{p.x=Math.round(x);p.y=Math.round(y);p.px=p.rx=x;p.py=p.ry=y;p.vx=p.vy=0;p.dash=null;};
 window.shoot=(k,ux,uy,p)=>{const q=p||G.ps[0],L=Math.hypot(ux,uy);q.ammo[k]=9;q.cdw={};q.chg={};q.rc={};q.cd=0;q.fx=Math.abs(ux)>.38*L?Math.sign(ux):0;q.fy=Math.abs(uy)>.38*L?Math.sign(uy):0;q.sel=q.sel||{};q.sel[WEAPONS.find(w=>w.k==k).t]=k;q.w=WEAPONS.findIndex(w=>w.k==k);AIM=aimSet(q,ux/L,uy/L);try{return fire(q);}finally{AIM=null;}};
 window.sim=(t,f)=>{const n=Math.round(t*60);for(let i=0;i<n;i++){G.time=300;update(1/60);if(f)f(i);}};window.r2=a=>+(+a).toFixed(2);`;
const T = {
  async charge(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], o = {}, l = []; hall(); put(q, 10.2, 18.2); shoot('charge', 1, 0); let x = q.rx; sim(1.6, () => { l.push((q.rx - x) * 60); x = q.rx; }); o.first = l[1]; o.top = Math.max(...l); o.brake = l.slice(l.indexOf(o.top)).filter(v => v > .5 && v < 15).length; o.len = q.rx - 10.2;
      hall(); put(q, 10.2, 12.2); const f = freeIn; shoot('charge', 1, 0); freeIn = () => [0, 1, 1]; let a = 0, px = q.rx, py = q.ry; sim(1.6, () => { if (q.dash && q.rx > px + .01) a = Math.max(a, Math.atan2(q.ry - py, q.rx - px) * 57.3); px = q.rx; py = q.ry; }); freeIn = f; o.turn = a; return o; });
    res(ph + 'charge: gathers speed, brakes, 12 tiles', r.first < 7 && r.top > 18 && r.brake >= 3 && Math.abs(r.len - 12) < .6, r); res(ph + 'charge: steered 30 degrees at most', r.turn > 20 && r.turn < 32, r);
  },
  async pushes(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}; const big = () => { let m = 0, x = v.rx, y = v.ry; return { f: () => { m = Math.max(m, Math.hypot(v.rx - x, v.ry - y)); x = v.rx; y = v.ry; }, m: () => r2(m) }; };
      hall(); put(v, 24, 18.2); shoot('boulder', 1, 0); let b = big(); sim(1.5, b.f); o.boulder = [v.hp, b.m(), v.rx > 26]; hall(); put(v, 24, 18.2); shoot('bone_spear', 1, 0); let st = 0; sim(.7, () => { st = Math.max(st, v.stn); }); o.spear = [v.hp, r2(v.rx), r2(st)];
      hall(); put(v, 24, 18.4); shoot('spike_wave', 1, 0); b = big(); st = 0; sim(1.2, () => { b.f(); st = Math.max(st, v.stn); }); o.spike = [v.hp, r2(v.ry), r2(st), b.m()]; hall(); put(v, 25, 18.3); shoot('call_to_arms', 1, 0); let t = 0; st = 0; sim(2, () => { if (v.cta) t += 1 / 60; st = Math.max(st, v.stn); }); o.arms = [r2(t), st, v.rx < 24.5]; return o; });
    res(ph + 'boulder: pushes smoothly', r.boulder[0] == 85 && r.boulder[1] < .3 && r.boulder[2], r); res(ph + 'bone spear: carries to its end, then .3 s', r.spear[0] == 70 && r.spear[1] > 30 && r.spear[2] <= .3 && r.spear[2] > .2, r); res(ph + 'spike wave: thrown aside, .3 s', r.spike[0] == 70 && r.spike[1] > 19 && r.spike[2] <= .3 && r.spike[3] < .4, r); res(ph + 'call to arms: 1 second, never dazed', Math.abs(r.arms[0] - 1) < .1 && !r.arms[1] && r.arms[2], r);
  },
  async bites(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}; hall(); let a = [1, 0]; TP.aimOf = p => p === q ? a : null; put(v, 21, 18); shoot('wyrm_fang', 1, 0); let w = []; sim(1.1, i => { if (i == 27) a = [0, 1]; const f = G.xs.fang[0]; if (f) w = f.w.map(e => e.slice(0, 2)); }); o.w = w; o.hp = v.hp; sim(5); o.after = v.hp;
      hall(); put(v, 24, 18); shoot('fireball_volley', 1, 0); sim(7); o.fire = v.hp; hall(); put(v, 23, 18); shoot('ice_lance', 1, 0); sim(1); o.chill = [v.chl > 3, v.frz > 0, v.hp, r2(v.rx)]; v.inv = 0; shoot('ice_lance', 1, 0); sim(.6); o.frz = v.frz; return o; });
    res(ph + 'wyrm fang: three bites that follow the aim, 40 and 5 poison', r.w.length == 3 && Math.abs(r.w[0][0] - 20.95) < .1 && r.w[2][1] > 20.5 && r.hp <= 60 && r.after == 55, r); res(ph + 'fireball: 5 more from burning', r.fire <= 80 && r.fire % 5 == 0 && r.fire >= 60, r.fire); res(ph + 'ice lance: chills, the second one freezes', r.chill[0] && !r.chill[1] && r.frz > 1.2 && r.frz <= 2, r);
  },
  async stomp(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1]; hall(); put(v, 22, 18); shoot('quake_stomp', 1, 0); sim(.4); const a = v.hp; sim(.6); return [a, v.hp]; }); res(ph + 'quake stomp: half a second first', r.join() == '100,75', r);
  },
  async dash(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}; hall(); put(q, 12, 12); put(v, 15, 12.9); shoot('static_dash', 1, .3); sim(.8); o.len = Math.hypot(q.rx - 12, q.ry - 12); o.hit = v.hp; hall(); for (let y = 10; y < 27; y++) G.water[y][23] = G.water[y][24] = 1; shoot('static_dash', 1, 0); sim(.8); o.wet = q.rx; hall(); for (let y = 10; y < 27; y++) G.water[y][23] = 1; put(v, 22, 18); shoveBy(v, 1, 0, 3); sim(1.5); o.push = v.rx; return o; });
    res(ph + 'static dash: 6 tiles at any angle, over water too', r.len >= 5.9 && r.len < 7.3 && r.hit == 80 && r.wet >= 25.9, r); res(ph + 'an imp is pushed through water', r.push > 24, r);
  },
  async boomerang(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}; hall(); put(q, 10, 18); put(v, 14, 18.2); shoot('bone_boomerang', 1, 0); let m = 0; sim(3, i => { const b = G.zw.boom[0]; if (b) m = Math.max(m, b.x); }); o.out = [r2(m), v.hp]; hall(); put(q, 28, 18); shoot('bone_boomerang', 1, 0); let d = 1, x = 0; sim(1.6, () => { const b = G.zw.boom[0]; if (b) { d = b.dir; x = b.x; } }); o.wall = [d, r2(x)]; return o; });
    res(ph + 'boomerang: 10 tiles, both ways; at a wall it falls', Math.abs(r.out[0] - 20) < .3 && r.out[1] == 50 && r.wall[0] === 0 && r.wall[1] > 29, r);
  },
  async mirror(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}; hall(); put(v, 25, 18); v.mir = 10; shoot('ice_lance', 1, 0); sim(1.2); o.hit = [v.hp, q.hp]; hall(); put(v, 26, 18); v.mir = 10; shoot('ice_lance', 1, 0); sim(1.2, () => { if (v.mir <= 0 && q.ry < 19) put(q, 20, 20); }); o.dodge = [v.hp, q.hp]; return o; });
    res(ph + 'mirror: the shot flies back, and can be dodged', r.hit.join() == '100,75' && r.dodge.join() == '100,100', r);
  },
  async wreck(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}; hall(); let d = 0, sp = 0; const ring = i => { const c = i / 60 * 5; q.px = q.rx = 20 + Math.cos(c) * .8 - .8; q.py = q.ry = 18 + Math.sin(c) * .8; q.x = Math.round(q.px); q.y = Math.round(q.py); q.vx = q.vy = 0; }; shoot('chain_ball', 1, 0); const b = G.zw.wb[0]; sim(3, i => { ring(i); d = Math.max(d, Math.hypot(b.x - q.rx, b.y - q.ry)); sp = Math.max(sp, Math.hypot(b.vx, b.vy)); }); o.d = r2(d); o.sp = r2(sp); put(v, 20.6, 18); v.inv = 0; sim(1.3, i => { ring(180 + i); }); o.hit = v.hp; sim(6.3); o.left = G.zw.wb.length;
      hall(); shoot('chain_ball', 1, 0); const c = G.zw.wb[0]; sim(.2); c.x = 21.6; c.y = 18; c.vx = c.vy = 0; wreckBlast(22.6, 18, 2); let s = 0; sim(.6, () => { s = Math.max(s, q.stn); }); o.own = [q.hp, r2(s)]; hall(); shoot('chain_ball', 1, 0); sim(.1); G.zw.mag.push({ o: q, kind: 'bomb', x: 25, y: 18, sx: 20, sy: 18, fl: 0, f0: 1, stick: null, t: 8, s: 1 }); sim(2); o.mag = r2(q.rx);
      hall(); put(v, 22, 18); shoot('wrecking_ball', 1, 0); let n = 0; sim(3, () => { if (whirlOf(q)) n++; }); o.whirl = [v.hp, r2(n / 60)]; o.nm = [WEAPONS.find(w => w.k == 'wrecking_ball').n, WEAPONS.find(w => w.k == 'chain_ball').n]; return o; });
    res(ph + 'wrecking ball: 1.5 tiles of chain, swings fast, hits, gone after 10 s', r.d > 1.3 && r.d <= 1.75 && r.sp > 6 && r.hit < 90 && !r.left, r); res(ph + 'wrecking ball: your own only stuns you', r.own[0] == 100 && r.own[1] >= .5 && r.own[1] <= 2, r); res(ph + 'wrecking ball: a magnet drags its owner along', r.mag > 21, r); res(ph + 'whirlwind: 25 a hit, 2.5 s, new names', r.whirl[0] <= 75 && r.whirl[0] % 25 == 0 && Math.abs(r.whirl[1] - 2.5) < .1 && r.nm.join() == 'Whirlwind,Wrecking Ball', r);
  },
  async latch(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}, on = () => { hall(); put(v, 21, 18); q.niC = { i: v.i, m: 0, t: 8, x: 21, y: 18, sh: 0, lt: .6 }; }; on(); for (let i = 0; i < 60; i++) { v.px = v.rx = 21 + i * .05; v.x = Math.round(v.rx); update(1 / 60); } o.walk = r2(q.niC.t); o.hb = hbSeg(q, 20, 18, 28, 18, .3); on(); for (let i = 0; i < 60; i++) { const a = i / 60 * 7; v.px = v.rx = 21 + Math.cos(a) * .25; v.py = v.ry = 18 + Math.sin(a) * .25; update(1 / 60); } o.circle = r2(q.niC.t); q.niC = null; return o; });
    res(ph + 'latch: no hitbox while riding; 2 tiles or a full circle cost .75 s', r.hb == -1 && r.walk == 6.25 && r.circle == 6.25, r);
  },
  async swap(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}; hall(); put(v, 14, 14); shoot('mirror_image', 1, 0, v); sim(.4); const d = G.zw.decoy[0]; put(v, 30, 26); put(q, d.x + 2, d.y + 1); const a = G.zw.decoy.map(e => [e.x, e.y]); shoot('swap', 1, 0); sim(.6); o.img = a.some(e => Math.hypot(q.rx - e[0], q.ry - e[1]) < .8); hall(); put(v, 12, 12); shoot('minion', 1, 0, v); sim(.6); put(v, 30, 26); const m = G.minions[0], b = [m.x, m.y]; put(q, m.x + 3, m.y); shoot('swap', 1, 0); sim(.6); o.min = Math.hypot(q.rx - b[0], q.ry - b[1]) < .8; return o; });
    res(ph + 'switch: works on a mirror image and a minion', r.img && r.min, r);
  },
  async bottle(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0]; hall(); put(q, 12, 18); shoot('disease', 1, 0); let last = 0; sim(1.4, () => { const b = (G.vials || [])[0]; if (b) last = aimGo(b, 1 - Math.max(0, Math.min(1, b.cd / .15)))[0]; }); return [r2(last), G.dcl[0] && G.dcl[0].u]; });
    res(ph + 'disease: the cloud is where the bottle breaks', r[1] && Math.abs(r[0] - r[1]) < .3, r);
  },
  async models(p, ph) {
    const r = await p.evaluate(async () => { const q = G.ps[0], v = G.ps[1], w = t => new Promise(r => setTimeout(r, t)), o = {}, seen = {}; hall(); const see = n => { seen[n] = seen[n] || []; for (const e of TP.shw || []) if (!seen[n].includes(e[0])) seen[n].push(e[0]); };
      put(v, 22, 18); const iv = setInterval(() => { G.time = 300; v.hp = 100; if (o.on) { v.chk = 5; } }, 8); o.on = 1; for (let i = 0; i < 12; i++) { await w(100); see('chicken'); } G.zw.mag.push({ o: q, kind: 'bomb', x: 18, y: 18, sx: 18, sy: 18, fl: 0, f0: 1, stick: null, t: 60, s: 1 }); for (let i = 0; i < 12; i++) { if (!G.zw.boom.length) shoot('bone_boomerang', 1, 0); await w(80); see('things'); } o.on = 0; clearInterval(iv); v.chk = 5; v.inv = 0; G.zw.boom = []; kill(v, null); await w(500); see('flat'); o.err = TP.m3e; return { ...seen, err: o.err }; });
    res(ph + 'models: chicken, flat chicken, boomerang and magnet are the real ones', (r.chicken || []).includes('chk') && ['bmr', 'hmg'].every(k => r.things.includes(k)) && r.flat.includes('chk') && !r.err, r);
  },
  async won(p, ph) {
    const r = await p.evaluate(() => { const names = WEAPONS.map(w => w.n), long = WEAPONS.filter(w => w.d.length < 40).map(w => w.k); return { names: ['Bomb Bag', 'Decoy', 'Whirlwind', 'Wrecking Ball'].filter(n => !names.includes(n)), dup: names.filter((n, i) => names.indexOf(n) != i), long, lock: wSoon('chain_ball') }; });
    res(ph + 'new names are in the shop, and the new weapon waits for a later unlock', !r.names.length && !r.dup.length && !r.long.length && r.lock, r);
  },
};
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; } fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1&tp=1';
  const b = await pw.chromium.launch({ executablePath: EXE, args: ['--mute-audio'] }), jobs = [];
  for (const n in T) if (!process.argv[2] || n.includes(process.argv[2])) for (const ph of ['', 'phone ']) jobs.push([n, ph]);
  const run = async () => { while (jobs.length) { const [n, ph] = jobs.shift(), c = await b.newContext(ph ? { viewport: { width: 812, height: 375 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1100, height: 760 } }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); try { await D.open(p, url); await p.evaluate(h => { (0, eval)(h); S.view.tips = 0; S.fog = 0; S.bio = 'c'; TP.bio = 'c'; TP.start(4, 'top'); TP.noAim = 1; }, HALL); await p.waitForFunction(() => TP.on && TP.g === G, null, { timeout: 30000 }); await T[n](p, ph); if (errs.length) res(ph + n + ': no page errors', false, errs.slice(0, 2)); } catch (e) { res(ph + n, false, String(e.message).slice(0, 400)); } await c.close(); } };
  await Promise.all(Array.from({ length: 5 }, run)); await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
