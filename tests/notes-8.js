/* The list of 2026-12-28: a burrow is dug first and a bomb can follow, traps to rearm, tar by lava, a softer curse for small bites, the creeper's 3 seconds, the boomerang, bombs in Team Deathmatch,
   the castle's sound, tips on and off, the smaller King, level 46 after the scene, the toad pond of 43, the poison bar, the Tyrant in his pools, imps that are away, the scene buttons on the map.
   node tests/notes-8.js [word]   only the tests with that word in their name; SHOTS=<folder> also saves pictures. Desktop and phone. Exit code 0 when everything passes. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
const EXE = process.env.CHROME_PATH || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f));
let bad = 0; const res = (n, ok, i) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i))); };
/* an empty hall round imp 0; the others are parked far away and stay in the match */
const HALL = `window.hall=()=>{const q=G.ps[0];G.lairs.forEach(l=>{l.x=l.y=2;});for(let y=8;y<29;y++)for(let x=8;x<34;x++){const e=y==8||y==28||x==8||x==33;G.grid[y][x]=e?3:0;G.hp[y][x]=e?240:0;G.water[y][x]=0;if(G.lava)G.lava[y][x]=0;}
 for(const f of['prj','fl','fq','bombs','drops','met','arm','bolts','mines','webs','traps','tr','notes'])if(G[f]&&f!='tr')G[f]=[];G.mons=[];G.bosses=[];G.mimics=[];G.gobs=[];G.gobT=1e9;G.evPlan=[];G.subPlan=[];Object.defineProperty(G,'fogOn',{configurable:true,get:()=>false,set(){}});
 G.ps.forEach((e,i)=>{e.cd=1e9;e.hp=100;e.alive=true;if(i){e.stn=1e9;e.x=e.px=e.rx=2;e.y=e.py=e.ry=2+i;}});Object.assign(q,{x:20,px:20,rx:20,y:18,py:18,ry:18,vx:0,vy:0,fx:0,fy:1,cd:0,stn:0,inv:1e9});clearInterval(window.IV);window.IV=setInterval(()=>{G.time=300;q.hp=100;q.alive=true;},16);};
 window.frames=n=>new Promise(r=>{const f=()=>n--?requestAnimationFrame(f):r();f();});window.wait=t=>new Promise(r=>setTimeout(r,t));`;
const SH = process.env.SHOTS, shot = async (p, ph, n) => { if (SH) await p.screenshot({ path: path.join(SH, (ph ? 'ph-' : '') + n + '.png') }); };
const KIT = `clearInterval(window.IV);window.IV=setInterval(()=>{G.time=300;},16);{const q=G.ps[0];q.inv=0;q.human=true;}
 window.foe=(x,y,o)=>{const e=G.ps[1];Object.assign(e,{x,y,px:x,py:y,rx:x,ry:y,hp:100,alive:true,inv:0,stn:0,stk:0,dis:null,gl:0,chk:0,dash:null,cd:1e9,human:true,psn:0,psnT:1,rev:0,cur:0,frz:0,burnT:0,vx:0,vy:0,tar:0,stat:0,mute:0},o||{});return e;};
 window.arm=(k,fx,fy)=>{const q=G.ps[0];q.w=WEAPONS.findIndex(w=>w.k==k);q.ammo[k]=5;q.cdw={};q.chg={};q.rc={};q.fx=fx;q.fy=fy;q.sel=q.sel||{};q.sel[WEAPONS[q.w].t]=k;AIM={};};
 window.shoot=(k,fx,fy)=>{arm(k,fx,fy);fire(G.ps[0]);};window.go=(k,x,y)=>{const q=G.ps[0],l=Math.hypot(x,y);arm(k,Math.abs(x/l)>.38?Math.sign(x):0,Math.abs(y/l)>.38?Math.sign(y):0);q.cd=0;q.stn=0;AIM=aimSet(q,x/l,y/l);try{return fire(q);}finally{AIM=null;}};window.sim=t=>{let n=0;while(n<t){update(1/60);n+=1/60;}};`;
const PUT = `window.put=(e,x,y)=>Object.assign(e,{x,y,px:x,py:y,rx:x,ry:y,vx:0,vy:0,dash:null,tun:null,fly:null});window.wipe=()=>{for(let y=9;y<28;y++)for(let x=9;x<33;x++){G.grid[y][x]=0;G.water[y][x]=0;if(G.lava)G.lava[y][x]=0;}for(const f of['bombs','slugs','thr','fl','fq','mines','spk','bice','minions','holes','lpool','mons','mimics','gobs','evPlan','subPlan'])G[f]=[];G.ev=null;G.gobT=1e9;G.time=280;for(const h of[G.xs,G.zw])if(h)for(const f in h)if(Array.isArray(h[f]))h[f]=[];put(G.ps[0],12,18);foe(2,3);G.ps[0].cd=0;G.ps[0].inv=0;G.ps[0].stn=0;};
 window.roll=(b,dx,dy,p)=>{const keep=[p.x,p.y];put(p,b.x-dx,b.y-dy);p.fl=0;p.cd=0;FRD=[dx,dy,b];const k=kick(p);FRD=null;put(p,...keep);return k;};window.bomb=(x,y,o,t)=>{const b={x,y,t:t||30,r:1,o,ox:0,oy:0};G.bombs.push(b);return b;};window.flame=(x,y,o)=>G.fl.push({x,y,t:.3,o:o||G.ps[0],d:0,wt:'fire'});`;
const T = {
  async burrow(p, ph) {
    const r = await p.evaluate(() => { const o = {}, q = G.ps[0], e = G.ps[1], dig = () => { wipe(); q.alive = true; q.hp = 100; q.ug = q.bdg = null; q.hearts = []; put(q, 14, 18); arm('burrow', 1, 0); q.bw = {}; fire(q); };
      dig(); o.start = [!!q.bdg, !!q.ug]; sim(.5); o.half = [!!q.bdg, !!q.ug, q.alive]; const h = q.hp; nwHurt(q, 5, null, 'fire'); o.open = q.hp < h; sim(.3); o.down = [!!q.bdg, !!q.ug]; o.stay = [q.x, q.y].join();
      /* a kicked bomb falls in; still down when it blows: dead */
      let b = bomb(17, 18, e, 1.2); roll(b, -1, 0, e); sim(.7); o.fell = !!b.hole && b.x == 14; sim(1); o.dead = !q.alive;
      /* out at the far end in time: alive, and the tunnel is gone */
      dig(); sim(.8); b = bomb(17, 18, e, 1.4); roll(b, -1, 0, e); sim(.6); o.fell2 = !!b.hole; put(q, 14, 25); q.inv = 0; surface(q); o.up = !q.ug && G.holes.length; sim(1.4); o.saved = q.alive && !G.holes.length;
      /* filled in again: the bomb is back on the floor */
      dig(); sim(.8); b = bomb(17, 18, e, 9); roll(b, -1, 0, e); sim(.6); put(q, 15, 20); surface(q); o.shut = !b.hole && !q.ug;
      /* thrown off the spot while digging */
      dig(); sim(.3); const n = q.ammo.burrow; put(q, 16, 18); sim(.1); o.off = [!q.bdg, !q.ug, n, q.ammo.burrow]; sim(2); o.again = !(q.cdw.burrow > 0);
      dig(); sim(.8); put(q, 14, 25); surface(q); sim(.1); o.cd = q.cdw.burrow; return o; });
    res(ph + 'Burrow: .75 s of digging in plain sight, then down', r.start.join() == 'true,false' && r.half.join() == 'true,false,true' && r.open && r.down.join() == 'false,true' && r.stay == '14,18', r);
    res(ph + 'Burrow: a bomb kicked in kills whoever is still down there, not somebody who came out', r.fell && r.dead && r.fell2 && r.up && r.saved && r.shut, r); res(ph + 'Burrow: thrown off the spot, the charge comes back; 30 seconds to recharge', r.off[0] && r.off[1] && r.off[3] >= 1 && r.again && r.cd > 20 && r.cd <= 30, r);
    await p.evaluate(() => { const q = G.ps[0]; wipe(); q.alive = true; q.ug = null; put(q, 20, 18); arm('burrow', 1, 0); fire(q); q.bdg.t = .3; }); await p.waitForTimeout(120); await shot(p, ph, 'dig');
  },
  async spikes(p, ph) {
    const r = await p.evaluate(() => { const o = {}, q = G.ps[0]; wipe(); G.spk = []; put(q, 14, 18); go('spike_trap', 1, 0); const s = G.spk[0], e = foe(24, 24); put(q, 13, 18); sim(1.1); put(e, 14, 18); sim(.1); o.sprung = [s.hit, e.hp]; e.stk = 0; sim(3); o.stays = G.spk.length;
      cycleBase(e); sim(.5); o.mid = [s.hit, s.o === q]; put(e, 16, 18); sim(.1); o.left = !s.rb && s.hit; put(e, 14, 18); cycleBase(e); sim(1.1); o.done = [s.hit, s.o === e, e.hp]; put(e, 16, 18); q.inv = 0; const h = q.hp; put(q, 14, 18); sim(.1); o.bite = h - q.hp; put(q, 12, 18); const w = q.base; cycleBase(q); o.sw = q.base != w; return o; });
    res(ph + 'Spike Trap: once sprung it stays, a second on it makes it yours, and it bites its old owner', r.sprung[0] == 1 && r.sprung[1] <= 70 && r.stays == 1 && r.mid[0] == 1 && r.mid[1] && r.left && r.done[0] == 0 && r.done[1] && r.bite >= 30 && !r.sw /* the station key does not change bomb and slap */, r);
    await p.evaluate(() => { const q = G.ps[0]; wipe(); G.spk = [{ x: 20, y: 18, o: G.ps[1], hit: 1, show: 0, t: 60, arm: 0 }]; put(q, 20, 18); q.hp = 100; cycleBase(q); G.spk[0].rt = 1; }); await p.waitForTimeout(450); await shot(p, ph, 'rearm');
    res(ph + 'Spike Trap: the switch key rearms it on the page too', await p.waitForFunction(() => G.spk[0] && !G.spk[0].hit && G.spk[0].o === G.ps[0], null, { timeout: 4000 }).then(() => true, () => false));
  },
  async tar(p, ph) {
    const r = await p.evaluate(() => { const at = d => { wipe(); G.xs.tar = []; if (!G.lava) G.lava = G.grid.map(r => new Array(r.length).fill(0)); put(G.ps[0], 14, 18); go('tar_pit', 1, 0); sim(.7); const t = G.xs.tar[0], b0 = !!t.burn; if (d) G.lava[18][18 + d] = 1; sim(.2); return [b0, !!t.burn]; }; return { no: at(0), near: at(1), far: at(4) }; });
    res(ph + 'Tar Pit: lava that touches it sets it on fire', !r.no[1] && !r.near[0] && r.near[1] && !r.far[1], r);
  },
  async curse(p, ph) {
    const r = await p.evaluate(() => { const e = foe(20, 18), q = G.ps[0], go_ = f => { let a = 99, b = 0; for (let i = 0; i < 200; i++) { Object.assign(e, { hp: 100, cur: 5, curH: 100, curS: 0, inv: 0, alive: true, sh: 0 }); f(); const h = e.hp; curTick(.001); a = Math.min(a, h - e.hp); b = Math.max(b, h - e.hp); } return [a, b]; }; wipe(); return { bite: go_(() => curSoft(() => nwHurt(e, 5, q, 'poison'))), hit: go_(() => nwHurt(e, 5, q, 'dark')), src: [/curSoft\(\(\)=>xHit\(b\.x/, /curSoft\(\(\)=>nwHurt\(tg,5/].length }; });
    res(ph + 'Curse: 1 to 3 more for the bites of beetles and spiders, 1 to 10 for the rest', r.bite.join() == '1,3' && r.hit.join() == '1,10', r);
    const s = await p.evaluate(() => { wipe(); const q = G.ps[0], e = foe(17, 18); put(q, 14, 18); e.cur = 9; e.curH = 100; go('crypt_spider', 1, 0); let m = 0; const L = []; for (let i = 0; i < 240; i++) { e.cur = 5; update(1 / 60); L.push(100 - e.hp); if (e.hp < 40) break; } for (let i = 10; i < L.length; i++) m = Math.max(m, L[i] - L[i - 10]); return m; });
    res(ph + 'Curse: a real spider bite costs a cursed imp 8 at most', s >= 6 && s <= 8, s);
  },
  async creeper(p, ph) {
    const r = await p.evaluate(() => { wipe(); const q = G.ps[0]; put(q, 12, 18); q.cr = 0; arm('silent_creeper', 1, 0); q.bw = {}; fire(q); const seen = new Set(); let t = 0; for (let i = 0; i < 40; i++) { put(q, 12 + i % 16, 18); G.fl.length = 0; creep(q); if (G.fl.length) { seen.add(i); } for (let k = 0; k < 6; k++) update(1 / 60); t += .1; if (!(q.cr > 0)) break; } return { n: seen.size, t: +t.toFixed(1), cd: q.cdw.silent_creeper }; });
    res(ph + 'Silent Creeper: 3 seconds, however many tiles', r.n > 20 && Math.abs(r.t - 3) < .2, r);
  },
  async boomerang(p, ph) { const r = await p.evaluate(() => { wipe(); go('bone_boomerang', 1, 0); return [G.ps[0].cdw.bone_boomerang, WEAPONS.find(w => w.k == 'bone_boomerang').d]; }); res(ph + 'Bone Boomerang: 4 second cooldown', r[0] == 4 && /4 second cooldown/.test(r[1]), r); },
  async tdmbombs(p, ph) {
    const r = await p.evaluate(() => { clearInterval(window.IV); TDMON = 1; TDMAP = 0; newGame(8, 1); const q = G.ps[0]; q.human = true; q.bsup = 5; const l = []; let c = null; for (const [y, row] of G.grid.entries()) for (let x = 2; x < row.length - 6; x++) if (!c && [0, 1, 2, 3, 4].every(i => row[x + i] === 0 && !G.water[y][x + i] && !bombAt(x + i, y))) c = [x, y]; const at = i => { q.x = q.px = c[0] + i; q.y = q.py = c[1]; return !!place(q); }; q.cd = 0; G.tdmC = 10; l.push(at(0)); G.tdmC = 10.2; l.push(at(1)); G.tdmC = 10.31; l.push(at(1)); G.tdmC = 10.7; l.push(at(2)); return [l, q.bsup]; });
    res(ph + 'Team Deathmatch: .3 seconds between two bombs', r[0].join() == 'true,false,true,true' && r[1] == 2, r);
  },
  async sound(p, ph) {
    const r = await p.evaluate(async () => { const k = G.kz; G.kz = 'i'; const c = ambLand(); G.kz = k; const b = await (await fetch('sounds/effects.pak')).arrayBuffer(), n = new DataView(b).getUint32(0, true), ix = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); return { c: c.c, all: c.c.every(q => ix[q]), old: !!ix.a_hall, loop: !!c.b.hall }; });
    res(ph + 'the castle creaks now and then, without the old hum, and every sound it calls for is there', r.c.includes('a_creak') && r.all && !r.old && !r.loop && !r.c.includes('a_hall'), r);
  },
  async tips(p, ph) {
    const r = await p.evaluate(() => { const o = {}; S.view.tips = 1; clrHold(); setTimedHold('', 'T', 'x'); o.on = !!G.hold; tipsSet(false); o.drop = !G.hold; setTimedHold('', 'T', 'x'); o.off = !G.hold; setHold('cycle', 'SWITCH', '', { need: 'bomb' }); o.lesson = !!G.hold; clrHold(); const w = document.querySelector('[data-bf]') || document.body.appendChild(Object.assign(document.createElement('b'), {})); w.dataset.bf = 'burrow'; bfTip(w); o.hover = document.getElementById('bftip').classList.contains('on'); tipsSet(true); bfTip(w); o.hover2 = document.getElementById('bftip').classList.contains('on'); return o; });
    res(ph + 'Tips off: no explaining boxes and no hover notes; lessons that wait for a button stay', r.on && r.drop && r.off && r.lesson && !r.hover && r.hover2, r);
    await p.evaluate(() => { document.getElementById('bftip').classList.remove('on'); G.over = 0; pauseOpen(); }); await p.waitForTimeout(200); await shot(p, ph, 'pause'); const b = await p.evaluate(() => { const e = document.getElementById('pzt'), r = e.getBoundingClientRect(); e.click(); return [r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth, document.getElementById('pzt').textContent, tipsOn()]; }); res(ph + 'Tips: the switch in the pause menu', b[0] && b[1] == 'Tips: Off' && !b[2], b);
  },
  async level46(p, ph) {
    const r = await p.evaluate(async () => { clearInterval(window.IV); for (const k in MON) (S.kseen = S.kseen || {})[k] = 1; startCampaign0(46); window.IV = setInterval(() => { const q = G.ps[0]; q.hp = 100; q.inv = 1; if (G.hold && G.hold.tap) clrHold(); G.bub = null; if (G.cp) G.cp.q = []; }, 40); const v = G.mons.filter(m => m.van), k = v.map(m => m.k).sort().join(), p0 = [G.ps[0].x, G.ps[0].y].join(), a0 = G.cp.amb; await wait(1500); const a1 = G.cp.amb; for (const m of v) monHurt(m, 9999, G.ps[0], 0); await wait(2500); return { n: v.length, k, p0, awake: v.every(m => !m.sleep), a0, a1, a2: G.cp.amb, h: H3D.kin }; });
    res(ph + 'Level 46 opens with the six soldiers from the end of the scene; the ambush comes after them', r.n == 6 && r.k == 'grd,grd,grd,kng,kng,kng' && r.p0 == '20,33' && r.awake && !r.a1 && r.a2, r); res(ph + 'the King is 40% smaller', r.h.D == 173, r.h);
  },
  async pond(p, ph) {
    const r = await p.evaluate(async () => { clearInterval(window.IV); const out = []; for (const y of [9, 17]) { startCampaign0(43); clearInterval(window.IV); window.IV = setInterval(() => { G.ps[0].hp = 100; if (G.hold && G.hold.tap) clrHold(); G.bub = null; if (G.cp) G.cp.q = []; }, 40); const q = G.ps[0], c = G.kboss; put(q, 23, 11); c.sleep = 0; put(c, 23, y); G.cp.cs = 1; monHurt(c, 9999, q, 0); await wait(2600); out.push([G.s43.st, !!G.s43.m]); } monHurt(G.s43.m, 9999, G.ps[0], 0); await wait(900); return { out, dry: !G.water[17][23], st: G.s43.st }; });
    res(ph + 'Level 43: the Chief must fall in the pond to wake the Big Toad; then the pond drains', r.out[0].join() == '0,false' && r.out[1].join() == '1,true' && r.dry && r.st == 2, r);
  },
  async poison(p, ph) {
    const r = await p.evaluate(async () => { clearInterval(window.IV); startCampaign0(1043); window.IV = setInterval(() => { G.ps[0].hp = 100; if (G.hold && G.hold.tap) clrHold(); G.bub = null; if (G.cp) G.cp.q = []; }, 40); G.s1043.on = 1; G.s1043.tox = 60; await wait(1500); const b = toxBox(), c = g.canvas, px = (f) => { const x = (b[0] + 8 + (b[2] - 16) * f) * KS, y = (b[1] + 23) * KS, d = g.getImageData(Math.round(x), Math.round(y), 1, 1).data; return d[1] > 120; }; return { full: px(.3), empty: px(.9), hud: bubHud().some(q => q[0] == b[0] && q[1] == b[1]) }; });
    res(ph + '43-Secret: the poison is a bar, full on the left and empty on the right, and bubbles keep off it', r.full && !r.empty && r.hud, r); await shot(p, ph, 'poison');
  },
  async tyrant(p, ph) {
    const r = await p.evaluate(async () => { clearInterval(window.IV); startCampaign0(1048); clrHold(); window.IV = setInterval(() => { const q = G.ps[0]; q.hp = 100; q.inv = 1; if (G.hold && G.hold.tap) clrHold(); G.bub = null; if (G.cp) G.cp.q = []; }, 40); const m = G.styr; m.sleep = 0; let q = 0; for (let i = 0; i < 90 && !q; i++) { const P = G.ps[0]; if (m.x != 38 || m.y > 5) put(P, m.x < 38 ? 41 : 35, 5); else put(P, 38, 9); await wait(200); q = G.s1048.q > 0; } const h = m.hp; monHurt(m, 100, G.ps[0], 0); const cool = h - m.hp; monHurt(m, 9999, G.ps[0], 0); await wait(400); return { q, cool, dead: !m.alive }; });
    res(ph + '48-Secret: the Forge Tyrant walks into a pool, cools down and can be beaten', r.q && r.cool >= 100 && r.dead, r);
  },
  async away(p, ph) {
    const r = await p.evaluate(() => { clearInterval(window.IV); S.camp = S.camp || {}; S.camp.done = {}; for (let i = 1; i <= 100; i++) S.camp.done[i] = 0; const o = {}; for (const [me, lv] of [['Swoop', 30], ['Swoop', 31], ['Swoop', 50], ['Swoop', 75], ['Skrrt', 80], ['Grudge', 50], ['Swoop', 1033]]) { S.ch = CHARS.findIndex(c => c.n == me); assignChars(false); startCampaign0(lv); o[me + lv] = CHARS[CHR[0]].n + (G.ps[1] && G.ps[1].cally ? '+' + CHARS[CHR[1]].n : ''); G = null; cRestoreChr(); if (CHARS[CHR[0]].n != me) o.lost = me + lv; } return o; });
    res(ph + 'an imp who left the story is not playable in those levels: Diggler steps in, and it is back afterwards', !r.lost && /^Swoop/.test(r.Swoop30) && /^Diggler/.test(r.Swoop31) && /^Diggler/.test(r.Swoop50) && !/Swoop/.test(r.Swoop50 + r.Grudge50 + r.Swoop1033) && /^Swoop/.test(r.Swoop75) && /^Diggler/.test(r.Skrrt80) && /^Grudge/.test(r.Grudge50), r);
  },
  async replay(p, ph) {
    const r = await p.evaluate(async () => { clearInterval(window.IV); G = null; S.camp = S.camp || {}; S.camp.done = {}; S.camp.st = {}; for (let i = 1; i <= 12; i++) { S.camp.done[i] = 60; S.camp.st[i] = 3; } showMenu(''); document.getElementById('campb').click(); await wait(1500); const l = [...document.querySelectorAll('#campscroll .cnb')], n = l.length; if (n) l[n - 1].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); await wait(1200); return { n, plays: !!CINE }; });
    res(ph + 'the map has a play button beside a beaten boss level (and the intro), none beside the others', r.n == 3 && r.plays, r);
  },
};
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; } fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); const b = await pw.chromium.launch({ executablePath: EXE, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const jobs = []; for (const n in T) if (!process.argv[2] || n.includes(process.argv[2])) for (const ph of ['', 'phone ']) jobs.push([n, ph]);
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const [n, ph] = jobs.shift(), c = await b.newContext(ph ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 700 } }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); try { await D.open(p, 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1&tp=1'); await p.evaluate(HALL); await p.evaluate(() => { TP.bio = 'c'; TP.start(4, 'top'); if (typeof zInit == 'function') zInit(); if (typeof xInit == 'function') xInit(); }); await p.waitForTimeout(1800); if (n != 'castle') await p.evaluate(() => hall()); await p.evaluate(KIT + PUT); await T[n](p, ph); const w = await p.evaluate(() => Object.keys(TP.warned || {})); if (w.length) res(ph + n + ': the 3D view had no fault', false, w); } catch (e) { res(ph + n, false, String(e.message || e).slice(0, 300)); } { const eb = await p.evaluate(() => (document.getElementById('errb') || {}).textContent); if (eb) errs.push(eb); } if (errs.length) res(ph + n + ': no page errors', false, errs.slice(0, 3)); await c.close(); } }));
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
