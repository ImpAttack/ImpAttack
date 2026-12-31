/* The thirteenth list (2026-12-29): the mirror sends back the very same shot, tar and fire, the half-second swap, Frenzy, the magnet, the decoy on somebody's back, stone and ice, raised creatures, the fog.
   node tests/notes-13.js [word]   only the tests with that word in their name. Desktop and phone. Exit code 0 when everything passes. */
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
  async mirror(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}; for (const [k, d, t] of [['pebble_toss', 5, 1.5], ['disease', 5, 1.6], ['boulder', 4, 2.4], ['bone_spear', 5, 1.6], ['ice_lance', 5, 1.4], ['bone_boomerang', 4, 3], ['drill_charge', 4, 2.4], ['magma_maw', 4, 3], ['lightning_strike', 3, 1.4], ['fireball_volley', 4, 2], ['bat_swarm', 4, 3], ['chicken', 4, 1.2], ['chain_lightning', 4, 1.2], ['gargoyle_gaze', 4, 1.4], ['soul_chain', 4, 1.2], ['drain_life', 3, 1.2]]) {
        hall(); put(v, 20 + d, 18); v.mir = 10; const w = { chk: 0, stat: 0 }; let sent = 0; shoot(k, 1, 0); sim(t, () => { if (!(v.mir > 0)) sent = 1; w.chk = Math.max(w.chk, q.chk || 0); w.stat = Math.max(w.stat, q.stat || 0); }); o[k] = [r2(v.hp), k == 'disease' ? (q.dis ? 50 : 100) : r2(q.hp), sent, w.chk > 0 ? 1 : 0, w.stat > 0 ? 1 : 0, r2(q.rx)]; } return o; });
    for (const k in r) { const [v, q, s, c, st] = r[k]; res(ph + 'mirror: ' + k + ' goes back whole', v == 100 && s && (k == 'chicken' ? c : k == 'gargoyle_gaze' ? st : k == 'soul_chain' ? r[k][5] > 20.4 : q < 100), r[k]); }
  },
  async through(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}; hall(); put(v, 22, 18); v.mir = 10; shoot('frost_nova', 1, 0); sim(1); o.nova = [v.hp, v.mir > 0]; hall(); put(v, 22, 18); v.mir = 10; flRound(22, 18, 1, { t: 3, o: q, d: 15, wt: 'poison', c: 'rgba(110,210,80,.6)' }); sim(.5); o.gas = [v.hp, v.mir > 0]; hall(); put(v, 22, 18); v.mir = 10; detonate(21, 18, 2, 40, 2, q, false); sim(.6); o.bomb = [v.hp, v.mir > 0]; return o; });
    res(ph + 'mirror: clouds, blasts and rings go through', Object.values(r).every(a => a[0] < 100 && a[1]), r);
  },
  async tar(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}, go = f => { hall(); shoot('tar_pit', 1, 0); sim(.7); const a = !!G.xs.tar.some(t => t.burn); f(); sim(1.4); return [a, !!G.xs.tar.some(t => t.burn)]; }; o.none = go(() => { }); o.maw = go(() => shoot('magma_maw', 1, 0)); o.ring = go(() => { shoot('hellfire_ring', 1, 0); }); o.ball = go(() => shoot('fireball_volley', 1, 0)); o.breath = go(() => shoot('dragon_breath', 1, 0)); o.imp = go(() => { put(v, 23, 18); v.burnT = 3; }); return o; });
    for (const k in r) res(ph + 'tar: ' + k, !r[k][0] && r[k][1] == (k != 'none'), r[k]);
  },
  async swap(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}; hall(); put(v, 24, 20); shoot('swap', 1, 0); sim(.25); o.mid = [r2(q.rx), r2(v.rx)]; sim(.35); o.end = [q.x, q.y, v.x, v.y, !!q.tun, !!v.tun]; hall(); put(v, 23, 18); shoot('swap', 1, 0); G.bombs.push({ x: 20, y: 18, ox: 0, oy: 0, t: 9, r: 2, o: q, free: 1, pt: 0 }); sim(.7); o.bomb = [q.x, v.x]; return o; });
    res(ph + 'swap: half a second across', r.mid[0] > 20.5 && r.mid[0] < 23.6 && r.end.join() == '24,20,20,18,false,false', r); res(ph + 'swap: ends exactly where the other stood', r.bomb.join() == '23,20', r.bomb);
  },
  async frenzy(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], o = {}, f = freeIn, run = k => { hall(); for (let y = 16; y < 21; y++) for (let x = 14; x < 20; x++) { G.grid[y][x] = 3; G.hp[y][x] = 240; } put(q, 12, 18); q.frn = 0; q.dcd = 0; if (k) shoot('frenzy', 1, 0); const at = q.rx; sim(.5); return r2(q.rx - at); }; freeIn = p => p === q ? [1, 0, 1] : [0, 0, 0]; o.no = run(0); o.yes = run(1); hall(); put(q, 12, 18); q.frn = 0; sim(1); o.walk = r2(q.rx - 12); hall(); put(q, 12, 18); shoot('frenzy', 1, 0); sim(.45); o.fast = r2((q.rx - 12) / .45); sim(.15); o.end = q.frn; freeIn = f; return o; });
    res(ph + 'frenzy: up to twice as fast and back down within half a second', r.fast / r.walk > 1.5 && r.fast / r.walk < 1.85 && r.end === 0, r); res(ph + 'frenzy: claws through walls', r.no < 2.2 && r.yes > r.walk * .7, r);
  },
  async magnet(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], o = {}; hall(); G.tr = [{ x: 24, y: 20, v: 25 }, { x: 26, y: 18, v: 25 }]; q.bag = 0; q.mg = 8; const l = []; sim(3, () => { const t = G.tr.find(t => t.rv > 0); if (t) l.push([t.fx, t.fy, t.rv]); }); o.bag = q.bag; o.left = G.tr.length; o.off = Math.max(...l.map(([x, y]) => Math.abs((y - 18) - (x - 20) * .5))); o.v = [l[5][2], l[l.length - 1][2]]; return o; });
    res(ph + 'magnet: 5 tiles round, straight, faster when near', r.bag == 25 && r.left == 1 && r.off < .05 && r.v[1] > r.v[0] * 2, r);
  },
  async stiff(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}; for (const k of ['stat', 'frz']) { hall(); put(v, 21, 18); q.base = 'slap'; q.sc = 0; q[k] = 2; if (k == 'stat') q.stn = 2; shoot('ice_lance', 1, 0); q.fx = 1; q.fy = 0; baseUse(q); place(q); slot(q, 'main'); sim(.4); o[k] = [G.zw.lance.length, v.hp, G.bombs.length]; } return o; });
    res(ph + 'stone and frozen: no ability, no slap, no bomb', Object.values(r).every(a => a.join() == '0,100,0'), r);
  },
  async decoy(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = { nm: WEAPONS.find(w => w.k == 'monster_magnet').n }; hall(); put(v, 24, 18); put(q, 21, 18); G.mons = [cMon('rat', 24, 23), cMon('rat', 25, 14)]; shoot('monster_magnet', 1, 0); sim(.6); const m = G.zw.mag[0]; o.st = m.stick === v; put(v, 26, 20); sim(.1); o.with = [m.x, m.y]; put(q, 24, 18); sim(2.5); o.hp = [v.hp, q.hp]; o.on = G.mons.map(e => e.dcI); return o; });
    res(ph + 'decoy: rides on the back, creatures go for the carrier', r.nm == 'Decoy' && r.st && r.with.join() == '26,20' && r.hp[0] < 100 && r.on.every(i => i == 1), r);
  },
  async small(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], o = {}; hall(); q.gl = 6; NEWW.sight_of_evil(q); sim(.5); o.a = r2(q.gl); sim(1.5); o.b = q.gl; hall(); q.cr = 1; sim(1.3); o.cr = q.hp; hall(); put(q, 10, 18); shoot('static_dash', 1, 0); sim(1.5); const go = d => { const x = q.rx; q.fx = d; q.fy = 0; AIM = aimSet(q, d, 0); fire(q); AIM = null; sim(1.5); return Math.abs(q.rx - x) > 3; }; q.x0 = 0; o.two = go(1); o.three = go(-1); o.ch = [CH.static_dash, RCH.static_dash]; o.wk = WKL; return o; });
    res(ph + 'sight of evil: blindness lifts bit by bit', r.a > .3 && r.a < 1 && r.b === 0, r); res(ph + 'silent creeper: the caster is safe', r.cr == 100, r); res(ph + 'static dash: two charges', r.two && !r.three && r.ch.join() == '2,7', r); res(ph + 'wrecking ball: half a tile longer', r.wk == 1.5);
  },
  async fog(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], o = {}; G.lairs.forEach(l => { l.x = l.y = 2; }); for (let y = 8; y < 29; y++) for (let x = 8; x < 34; x++) { G.grid[y][x] = 3; G.hp[y][x] = 240; } for (let x = 12; x < 28; x++) G.grid[18][x] = 0; G.fog = 1; G.vis.forEach(r => r.fill(0)); G.exp.forEach(r => r.fill(0)); put(q, 14, 18); q.fx = 0; q.fy = -1; updateFog(); o.near = [G.vis[17][20] > 0, G.vis[16][20] > 0, G.vis[15][20] > 0]; o.up = [G.vis[16][14], G.vis[17][14], vs(20, 16)]; const a = G.vis.map(r => r.map(v => v > 0 ? 1 : 0)); q.fx = 1; q.fy = 0; updateFog(); put(q, 26, 18); updateFog(); o.lost = 0; a.forEach((r, y) => r.forEach((v, x) => { if (v && !G.vis[y][x]) o.lost++; })); return o; });
    res(ph + 'fog: walls show two deep, never three', r.near.join() == 'true,true,false' && !r.up[2], r); res(ph + 'fog: nothing uncovered goes black again', r.lost === 0, r);
  },
  async raise(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = { err: [], off: [], none: [] }; const L = Object.keys(MON).filter(k => !['dum', 'mbw', 'mmt', 'mnb', 'chicken'].includes(k) && !(KHUM[k] && KHUM[k].boss) && MON[k].hp < 300); o.n = L.length;
      for (const k of L) { try { hall(); q.inv = 9; const m = cMon(k, 22, 18); if (k == 'mol') m.st = 'up'; if (k == 'bat') m.px = 22, m.py = 18; G.kgate = G.kgate || []; G.mons = [m]; G.bones = []; monKill(m, q); if (!G.bones.length) { o.none.push(k); continue; } G.mons = []; NEWW.raise(q); const a = G.mons.find(e => e.ra === 0); a.hp = a.max = 1e5; put(v, 28, 18); v.hp = 1e5; let far = 0, moved = 0; sim(4, () => { far = Math.max(far, Math.hypot(a.rx - a.x, a.ry - a.y)); moved = Math.max(moved, Math.abs(a.x - 22)); }); if (far > 1.2) o.off.push(k + ' ' + r2(far)); if (k == 'gol') { sim(9); o.gol = [moved, r2(far), v.hp < 1e5]; } if (k == 'arc') { o.arc = 0; put(v, 26, 20); for (let i = 0; i < 300; i++) { update(1 / 60); if (a.aim > 0) { o.arc = [a.atx, a.aty]; break; } } } } catch (e) { o.err.push(k + ' ' + e.message); } } return o; });
    res(ph + 'raise: every creature leaves remains', !r.none.length && !r.err.length && r.n > 40, r); res(ph + 'raise: the body stays where the drawing is', !r.off.length, r.off); res(ph + 'raise: a golem walks up and fights', r.gol && r.gol[0] >= 2 && r.gol[2], r.gol); res(ph + 'raise: an archer aims at the enemy', r.arc && Math.hypot(r.arc[0] - 26, r.arc[1] - 20) < 1.5, r.arc);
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
