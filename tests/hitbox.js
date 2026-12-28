/* Aimed shots hit an imp's body where it is drawn, not its tile, and every imp has the same hitbox (the user, 2026-12-27).
   node tests/hitbox.js [word]   Desktop and phone. Exit code 0 when everything passes. */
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
const W1 = ['boulder', 'pebble_toss', 'disease', 'ice_lance', 'bone_spear', 'fireball_volley', 'bone_boomerang', 'bat_swarm', 'chicken', 'gargoyle_gaze', 'soul_chain', 'chain_lightning', 'lightning_strike', 'charge'];
const MORE = `window.W1=${JSON.stringify(W1)};
 /* imp 0 at y=me shoots right at a player who stands still at fx,fy. What happened to them? */
 window.duel=(k,me,fx,fy,more,end)=>{hall();clearInterval(window.IV);G.time=300;for(const o of[G.xs,G.zw])for(const n in o)if(Array.isArray(o[n]))o[n]=[];G.beam=[];G.peb=[];G.vials=[];G.dcl=[];const q=G.ps[0];for(const v of G.ps)for(const n of ['chn','chain','sc','dr','drain'])delete v[n];Object.assign(q,{inv:0,human:true,x:20,px:20,rx:20,y:Math.round(me),py:me,ry:me,alive:true,hp:100});
  const e=foe(Math.round(fx),Math.round(fy),Object.assign({px:fx,py:fy,rx:fx,ry:fy,cd:0,stn:1e9,vx:0,vy:0,mir:0,sh:0,prt:0,stat:0,frz:0,psn:0,burnT:0,bpT:0,chl:0},more||{}));shoot(k,1,0);let hit=0;const x0=e.x,y0=e.y;
  for(let i=0;i<150&&!hit;i++){update(1/60);if(e.hp<100||e.chk>0||e.stat>0||e.dis||(G.beam||[]).some(b=>b.v===e.i)||e.x!=x0||e.y!=y0)hit=1;if(end&&end())break;/* the cloud of a bottle that breaks further on still goes by tile */}return{hit,hp:e.hp,at:[+hbPos(e)[0].toFixed(2),+hbPos(e)[1].toFixed(2)],me:[q.x,q.hp]};};`;
const T = {
  async body(p, ph) {
    const r = await p.evaluate(() => W1.map(k => [k, duel(k, 18.45, 24, 18.7).hit, k == 'bat_swarm' ? 0 : duel(k, 18.45, k == 'disease' ? 22 : 24, 17.6, null, k == 'disease' ? () => !G.vials.length : null).hit]));
    res(ph + 'a shot that touches the body hits, also when the imp stands on the next tile', r.every(q => q[1]), r.filter(q => !q[1])); res(ph + 'a shot past the body misses, also on the same tile', r.every(q => !q[2]), r.filter(q => q[2]));
  },
  async same(p, ph) {
    const r = await p.evaluate(() => { const o = [], c0 = CHR[1], v0 = VAR[1]; for (let c = 0; c < CHARS.length; c++) { CHR[1] = c; VAR[1] = Object.assign({}, v0, { sz: c % 2 ? 1.3 : .75 }); for (const [k, r] of [['pebble_toss', .15], ['ice_lance', .15], ['chicken', .15], ['bone_boomerang', .25], ['boulder', .38]]) { const a = duel(k, 18, 24, 18 + (r > .19 ? 1 : 0) * 0 + Math.min(.49, HBR + r - .01)).hit, b = HBR + r < .49 ? duel(k, 18, 24, 18 + HBR + r + .01).hit : duel(k, 18 - .3, 24, 18 - .3 + HBR + r + .01).hit; if (!a || b) o.push([CHARS[c].n, k, a, b, G.ps[1].hp, G.ps[1].chk]); } } CHR[1] = c0; VAR[1] = v0; return { n: CHARS.length, o, r: HBR }; });
    res(ph + 'all 13 imps, big or small, have exactly the same hitbox', r.n == 13 && !r.o.length, r);
  },
  async cross(p, ph) { /* someone runs across the way of a slow shot: hit exactly when the two touch on the screen */
    const r = await p.evaluate(() => { const bad = [], n = [0, 0]; for (const [k, list, T_, rr] of [['disease', () => G.vials, .15, .15], ['boulder', () => G.prj, .15, .38], ['pebble_toss', () => G.peb, PEBT, .15]]) for (let s = 0; s < 24; s++) { hall(); clearInterval(window.IV); G.vials = []; G.peb = []; G.dcl = []; Object.assign(G.ps[0], { inv: 0, human: true }); const e = foe(23, 15, { cd: 0, stn: 1e9, vx: 0, vy: 0 }); shoot(k, 1, 0); const q = list()[0]; let d = 9, hit = 0, Y = 18 - 6 * (.12 + s * .035) + .2; for (let i = 0; i < 60 && list().includes(q) && !hit; i++) { Y += 6 / 60; e.y = Math.round(Y); e.py = e.ry = Y; e.x = 23; e.px = e.rx = 23; const X0 = aimGo(q, 1 - Math.max(0, q.cd) / T_)[0]; update(1 / 60); const now = Math.abs(Y - 18), X1 = X0 + 1 / 60 / T_; if (e.hp < 100 || e.dis || e.x != 23) hit = 1; else d = Math.min(d, k == 'boulder' && X0 > 22.9 ? 9 /* it has rolled past */ : Math.hypot(23 - Math.max(X0, Math.min(X1, 23)), now)); } n[hit]++; if (!hit && d < HBR + rr - .06) bad.push([k, s, +d.toFixed(2)]); } return { bad, n }; });
    res(ph + 'nobody slips through a slow shot between two steps, and some do run past it', !r.bad.length && r.n[0] > 3 && r.n[1] > 3, r);
  },
  async once(p, ph) {
    const r = await p.evaluate(() => { const o = {}, go = (k, x, t, y) => { duel(k, 18, x, y || 18); sim(t); return G.ps[1].hp; }; o.volley = go('fireball_volley', 21.3, .3); o.spear = go('bone_spear', 23, .6); o.boom = go('bone_boomerang', 24, 1.6); o.lance = go('ice_lance', 24, .5); o.bolt = go('lightning_strike', 23.5, .3); o.boulder = go('boulder', 24, .5);
      hall(); clearInterval(window.IV); const q = G.ps[0]; Object.assign(q, { inv: 0, human: true, px: 20.42, rx: 20.42 }); foe(2, 3); shoot('boulder', 1, 0); sim(.6); o.me = [q.x, q.hp]; const e = foe(24, 18, { rx: 23.4 }); o.bot = hbPos(e)[0]; return o; });
    res(ph + 'the damage is what it was', r.volley >= 79 && r.volley <= 85 && r.spear == 70 && r.boom == 50 && r.lance == 75 && r.bolt == 65 && r.boulder == 85, r); res(ph + 'a boulder leaves its thrower alone; a bot is hit where it is drawn', r.me.join() == '20,100' && r.bot == 23.4, [r.me, r.bot]);
  },
};
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; } fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); const b = await pw.chromium.launch({ executablePath: EXE, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const jobs = []; for (const n in T) if (!process.argv[2] || n.includes(process.argv[2])) for (const ph of ['', 'phone ']) jobs.push([n, ph]);
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const [n, ph] = jobs.shift(), c = await b.newContext(ph ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 700 } }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); try { await D.open(p, 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1&tp=1'); await p.evaluate(HALL); await p.evaluate(() => { TP.bio = 'c'; TP.start(4, 'top'); if (typeof zInit == 'function') zInit(); if (typeof xInit == 'function') xInit(); }); await p.waitForTimeout(1800); if (n != 'castle') await p.evaluate(() => hall()); await p.evaluate(KIT); await p.evaluate(MORE); await T[n](p, ph); const w = await p.evaluate(() => Object.keys(TP.warned || {})); if (w.length) res(ph + n + ': the 3D view had no fault', false, w); } catch (e) { res(ph + n, false, String(e.message || e).slice(0, 300)); } if (errs.length) res(ph + n + ': no page errors', false, errs.slice(0, 3)); await c.close(); } }));
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
