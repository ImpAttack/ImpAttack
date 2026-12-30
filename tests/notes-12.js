/* The twelfth list (2026-12-28): the boulder pushes straight on, the cursor pulls the wrecking ball, the spear stuns where it lands, smaller and changed weapons, the key that switches backwards, and levels 78, 78-secret, 90 and 95.
   node tests/notes-12.js [word]   only the tests with that word in their name. Desktop and phone. Exit code 0 when everything passes. */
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
  async boulder(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}, f0 = freeIn; let go = [0, 0, 0]; freeIn = e => e === v ? go : [0, 0, 0];
      /* pushed: it stays the same bit ahead of the boulder, never sideways, never through it */
      for (const [n, ux, uy, y] of [['straight', 1, 0, 18.25], ['slanted', .8, .6, 20.9]]) { hall(); put(q, 12, 18); put(v, 16, y); go = [0, 0, 0]; shoot('boulder', ux, uy); const b = G.prj[0], y0 = v.ry; let lo = 9, hi = 0, side = 0, n1 = 0; sim(1.4, () => { if (!G.prj.includes(b) || v.hp == 100) return; const [X, Y] = aimGo(b, 1 - Math.max(0, Math.min(1, b.cd / .15))), al = (v.rx - X) * ux + (v.ry - Y) * uy; n1++; lo = Math.min(lo, al); hi = Math.max(hi, al); side = Math.max(side, Math.abs((v.ry - Y) * ux - (v.rx - X) * uy)); }); o[n] = [n1, r2(lo), r2(hi), r2(side), v.hp]; }
      /* walking out from in front of it */ hall(); put(q, 12, 18); put(v, 16, 18.1); shoot('boulder', 1, 0); sim(1.6, () => { if (v.hp < 100) go = [0, 1, 1]; }); o.out = [v.alive, v.hp, r2(v.rx), r2(v.ry)];
      /* nobody moves: against the wall it squishes */ hall(); put(q, 24, 18); put(v, 28, 18); go = [0, 0, 0]; shoot('boulder', 1, 0); sim(3); o.sq = [v.alive, G.grid[18][32]]; freeIn = f0; return o; });
    res(ph + 'boulder: pushes at its own speed, straight ahead', r.straight[0] > 30 && r.straight[1] > .4 && r.straight[2] < .8 && r.straight[3] < .4 && r.straight[4] == 85 && r.slanted[0] > 20 && r.slanted[1] > .25 && r.slanted[2] < .85, r); res(ph + 'boulder: an imp can walk out of its way', r.out[0] && r.out[1] == 85 && r.out[3] > 18.65, r); res(ph + 'boulder: squished against a wall', !r.sq[0], r);
  },
  async spear(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1]; hall(); put(v, 24, 18.2); shoot('bone_spear', 1, 0); const b = G.xs.bone[0], o = { early: 0, late: 0, moved: 0 }; sim(1.2, () => { if (!b.st) o.early = Math.max(o.early, v.stn); else o.late = Math.max(o.late, v.stn); }); o.x = v.rx; return o; });
    res(ph + 'bone spear: stunned only once it has landed', r.early == 0 && r.late > .2 && r.late <= .3 && r.x > 30, r);
  },
  async wrecker(p, ph) {
    /* since the fifteenth list only the way its imp moves swings it; the cursor does nothing */
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}; let a = 0; const L = lookOf; lookOf = e => e === q ? [Math.cos(a), Math.sin(a)] : L(e); const ring = i => { const c = i / 60 * 5; q.px = q.rx = 20 + Math.cos(c) * .8 - .8; q.py = q.ry = 18 + Math.sin(c) * .8; q.x = Math.round(q.px); q.y = Math.round(q.py); q.vx = q.vy = 0; };
      hall(); shoot('chain_ball', 1, 0); const b = G.zw.wb[0]; sim(.5); const x0 = b.x, y0 = b.y; a = Math.PI / 2; sim(1.6); o.cur = r2(Math.hypot(b.x - x0, b.y - y0));
      let far = 0, near = 9, top = 0; sim(3, i => { ring(i); const d = Math.hypot(b.x - q.rx, b.y - q.ry); far = Math.max(far, d); if (i > 90) near = Math.min(near, d); top = Math.max(top, Math.hypot(b.vx, b.vy)); }); o.top = r2(top); o.far = r2(far); o.near = r2(near); o.stn = q.stn;
      o.dmg = [WKV * .25, WKV * .5, WKV * .75, WKV].map(wreckHit); lookOf = L; return o; });
    res(ph + 'wrecking ball: the cursor does not move it', r.cur < .1, r); res(ph + 'wrecking ball: running in circles winds it up, 1.5 tile chain, 0 to 40 damage by speed', r.top > 7 && r.far < 1.75 && r.near > .4 && !r.stn && r.dmg.join() == '0,13,27,40', r);
  },
  async small(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], v = G.ps[1], o = {}, f0 = freeIn;
      /* Frost Nova: 3.1 tiles to the body */ const nova = d => { hall(); put(v, 20 + d, 18); shoot('frost_nova', 1, 0); sim(1); return v.hp < 100; }; o.nova = [nova(3), nova(3.7)];
      /* Hellfire Ring melts Black Ice */ hall(); put(q, 14, 18); shoot('black_ice', 1, 0); sim(1.2); o.ice = [G.bice.length]; put(q, 20, 18); sim(.5); o.ice.push(G.bice.length); shoot('hellfire_ring', 1, 0); sim(2.6); o.ice.push(G.bice.length);
      /* one bug a slap */ hall(); put(v, 22, 21); shoot('rotten_egg', 1, .2); sim(.2, () => 0); const B = G.xs.beet; B.length = 0; for (let i = 0; i < 4; i++) B.push({ x: 21, y: 18, px: 21 + i * .05, py: 18, o: v, t: 9, hp: 1, id: 900 + i, cd: 9 }); q.fx = 1; q.fy = 0; o.bug = [B.length]; slapHit(q); o.bug.push(G.xs.beet.length);
      /* Spring Pad: the way it walks, not the way it aims */ hall(); put(q, 18, 18); q.fx = 1; q.fy = 0; shoot('spring_pad', 1, 0); const d = G.zw.pad[0], [x, y] = pdMid(d); put(v, x, y - 1.6); v.fx = 1; v.fy = 0; const L = lookOf; lookOf = () => [1, 0]; freeIn = e => e === v ? [0, 1, 1] : [0, 0, 0]; let u = null; sim(1, () => { u = u || v.tun && { ux: v.tun.ux, uy: v.tun.uy, d: v.tun.by - v.tun.ay }; }); o.pad = u; lookOf = L; freeIn = f0; return o; });
    res(ph + 'frost nova: half a tile less', r.nova[0] && !r.nova[1], r); res(ph + 'hellfire ring melts black ice', r.ice[1] > 0 && r.ice[2] < r.ice[1], r.ice); res(ph + 'one bug a slap', r.bug[0] == 4 && r.bug[1] == 3, r.bug); res(ph + 'spring pad: thrown the way it moves', r.pad && r.pad.uy > .95 && r.pad.d >= 3, r.pad);
  },
  async cycle(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], o = {}; hall(); G.dist = [{ x: 20, y: 18, k: 'armoury', o: q }]; q.lo = [0, 1, 2].map(() => Object.assign({}, q.sel)); q.lc = 0; const key = c => { dispatchEvent(new KeyboardEvent('keydown', { code: c, bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { code: c, bubbles: true })); return q.lc; }; o.key = [key(KEYS[0].v), key(KEYS[0].v), key(KEYS[0].w)]; o.name = [KEYS[0].v, ACTS.some(a => a[0] == 'v'), PADACTS.includes('v'), S.pad.map.v];
      put(q, 23, 18); q.base = 'bomb'; key(KEYS[0].v); o.base = q.base; return o; });
    res(ph + 'the key to go back: loadout 1, 3, 2, then forward to 3', r.key.join() == '2,1,2' && r.name[0] == 'Digit1' && r.name[1] && r.name[2] && r.name[3] == 15 && r.base == 'bomb' /* it never switches between bomb and slap */, r);
  },
  async levels(p, ph) {
    const r = await p.evaluate(() => { const o = {}, run = (t, f) => { for (let i = 0; i < t * 60; i++) { update(1 / 60); if (f) f(i); } }; o.name = KLV[78].name; S.camp = S.camp || {};
      newCampaign(1078); { G.q = null; const p = G.ps[0], c = G.cp, at = q => { p.x = q.x; p.y = q.y + 1; p.px = p.rx = p.x; p.py = p.ry = p.y; G.mons = []; p.hp = 100; }, sb = G.snpc; c.q = null; for (const q of sb.slice(1, 3)) { at(q); for (let i = 0; i < 400; i++) sNpcTick(p, c); } o.before = [G.s1078.n, !!c.go]; at(sb[0]); for (let i = 0; i < 2500; i++) sNpcTick(p, c); o.dobb = !!c.go; at(sb[1]); for (let i = 0; i < 400; i++) sNpcTick(p, c); at({ x: 30, y: 30 }); sNpcTick(p, c); at(sb[1]); for (let i = 0; i < 400; i++) sNpcTick(p, c); o.after = G.s1078.n; }
      newCampaign(90); { const l = G.mons.filter(m => m.k == 'cat'); o.cats = l.length; o.free = l.every(m => G.grid[m.y][m.x] === 0); for (const m of l) { monHurt(m, 500, G.ps[0]); monKill(m, G.ps[0]); } o.alive = l.filter(m => m.alive && m.hp == m.max).length; }
      newCampaign(95); { const b = G.kboss, c = G.cp, seen = []; c.kf = 1; c.q = null; const lv = (x, y) => { for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) if (G.lava && G.lava[y + a] && G.lava[y + a][x + e]) return 1; return 0; }; for (const k of [.6, .45, .3]) { b.hp = b.max * k; const n = G.mons.length; KLV[95].logic(G.ps[0], c); for (const m of G.mons.slice(n)) seen.push([m.k, m.x, m.y, lv(m.x, m.y)]); } o.wave = seen; } return o; });
    const w = await p.evaluate(() => { const bad = []; for (const k of cineKeys()) { let fin = 0, n = 0, last = null; cinePlay(isNaN(k) ? k : +k, () => { fin = 1; }); while (!fin && n++ < 9000) { update(.05); if (CINE && CINE.st == 'load') CINE.lt = 9; if (G && G.bub && G.bub !== last) { last = G.bub; const a = CINE.act[last.who]; if (!a || last.who == 'q') continue; const x = Math.round(a.kind == 'gk' ? a.o.fx : a.o.rx), y = Math.round(a.kind == 'gk' ? a.o.fy : a.o.ry); if (!(G.grid[y] && G.grid[y][x] === 0) && !(G.cdr || []).some(d => d.x == x && d.y == y)) bad.push([k, last.who, x, y, last.txt]); } } } return bad; });
    res(ph + 'scenes: nobody speaks from inside a wall', !w.length, w);
    res(ph + '78 is called 3 Way Rail', r.name == '3 Way Rail'); res(ph + '78 secret: miners wait for the foreman', r.before[0] === 0 && !r.before[1] && r.dobb && r.after == 1, r); res(ph + '90: four catapults nothing breaks', r.cats == 4 && r.free && r.alive == 4, r); res(ph + '95: more enemies, near the middle, off the lava', r.wave.length >= 15 && r.wave.every(w => w[1] >= 13 && w[1] <= 33 && w[2] >= 9 && w[2] <= 36 && !w[3]), r.wave);
  }
};
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; } fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1&tp=1';
  const b = await pw.chromium.launch({ executablePath: EXE, args: ['--mute-audio'] }), jobs = [];
  for (const n in T) if (!process.argv[2] || n.includes(process.argv[2])) for (const ph of ['', 'phone ']) jobs.push([n, ph]);
  const run = async () => { while (jobs.length) { const [n, ph] = jobs.shift(), c = await b.newContext(ph ? { viewport: { width: 812, height: 375 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1100, height: 760 } }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); try { await D.open(p, url); await p.evaluate(h => { (0, eval)(h); S.view.tips = 0; S.fog = 0; S.bio = 'c'; TP.bio = 'c'; TP.start(4, 'top'); TP.noAim = 1; }, HALL); await p.waitForFunction(() => TP.on && TP.g === G, null, { timeout: 30000 }); await T[n](p, ph); if (errs.length) res(ph + n + ': no page errors', false, errs.slice(0, 2)); } catch (e) { res(ph + n, false, String(e.message).slice(0, 400)); } await c.close(); } };
  await Promise.all(Array.from({ length: 5 }, run)); await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
