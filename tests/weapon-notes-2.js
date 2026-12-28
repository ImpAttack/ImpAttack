/* The second list of weapon notes (2026-12-26): what the changed weapons do. Rings, beams, ice, springs, magnets, burrows, stone, mirrors.
   node tests/weapon-notes-2.js [word]   only the tests with that word in their name; SHOTS=<folder> also saves pictures. Desktop and phone. Exit code 0 when everything passes. */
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
 window.foe=(x,y,o)=>{const e=G.ps[1];Object.assign(e,{x,y,px:x,py:y,rx:x,ry:y,hp:100,alive:true,inv:0,stn:0,stk:0,dis:null,gl:0,chk:0,dash:null,cd:1e9,human:true},o||{});return e;};
 window.arm=(k,fx,fy)=>{const q=G.ps[0];q.w=WEAPONS.findIndex(w=>w.k==k);q.ammo[k]=5;q.cdw={};q.chg={};q.rc={};q.fx=fx;q.fy=fy;q.sel=q.sel||{};q.sel[WEAPONS[q.w].t]=k;AIM={};};
 window.shoot=(k,fx,fy)=>{arm(k,fx,fy);fire(G.ps[0]);};window.sim=t=>{let n=0;while(n<t){update(1/60);n+=1/60;}};`;
const T = {
  async stone(p, ph) {
    const r = await p.evaluate(() => { const o = {}; for (const [k, n, s] of [['quake_stomp', 1, .8], ['thunder_hammer', 1, .5], ['drill_charge', 2, 1.4], ['wyrm_fang', 2, 1.2], ['bone_spear', 3, .8], ['ice_lance', 3, .8]]) for (const st of [0, 1]) { G.ps[0].x = G.ps[0].px = G.ps[0].rx = 20; const e = foe(20 + n, 18, { prt: 0, stat: 0, frz: 0 }); e.bpT = 0; TP.aimOf = p => p === G.ps[0] ? [1, 0] : null; shoot(k, 1, 0); let t = 0; while (t < s) { e.bpT = 0; if (st) { e.stat = e.prt = e.stn = 3; } update(1 / 60); t += 1 / 60; } o[k + st] = 100 - e.hp; for (const h of [G.xs, G.zw]) if (h) for (const q in h) if (Array.isArray(h[q])) h[q] = []; } return o; });
    res(ph + 'stone: what breaks blocks hits twice as hard, the rest half', r.quake_stomp1 == 50 && r.quake_stomp0 == 25 && r.thunder_hammer1 == 2 * r.thunder_hammer0 && r.drill_charge1 == 2 * r.drill_charge0 && r.wyrm_fang1 == 2 * r.wyrm_fang0 && r.bone_spear1 == r.bone_spear0 / 2 && r.ice_lance1 == r.ice_lance0 / 2, r);
    const m = await p.evaluate(() => { const e = foe(22, 18); G.ps[0].x = G.ps[0].px = 12; G.minions = [{ x: 21, y: 18, px: 21, py: 18, dx: 1, dy: 0, o: G.ps[0], t: 5, cd: 0, run: 9 }]; let t = 0; while (t < 1.5) { e.stat = e.prt = e.stn = 3; update(1 / 60); t += 1 / 60; } G.minions = []; return e.hp; });
    res(ph + 'stone: a minion chips at a statue in its way', m >= 40 && m <= 60, m);
  },
  async beams(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], o = {}; for (const k of ['gargoyle_gaze', 'chicken', 'soul_chain', 'chain_lightning']) { q.x = q.px = q.rx = 20; q.stn = 0; G.beam = []; const e = foe(25, 18); shoot(k, 1, 0); const at0 = e.stat > 0 || e.chk > 0 || !!e.chain || e.hp < 100; let n = 0; while (n < 60 && !(e.stat > 0 || e.chk > 0 || e.chain || e.hp < 100)) { update(1 / 60); n++; } o[k] = [at0 ? 1 : 0, n]; sim(1.5); e.chain = null; e.stat = e.prt = e.chk = 0; } return o; });
    res(ph + 'beams: they travel, and only work when they get there', Object.values(r).every(v => !v[0] && v[1] >= 4 && v[1] < 14), r);
  },
  async rings(p, ph) {
    const r = await p.evaluate(() => { const o = {}; for (const k of ['frost_nova', 'call_to_arms', 'banshee_wail', 'quake_stomp']) { const q = G.ps[0]; q.x = q.px = q.rx = 20; q.stn = 0; const e = foe(21, 18), f = G.ps[2]; Object.assign(f, { x: 18, y: 18, px: 18, py: 18, rx: 18, ry: 18, hp: 100, alive: true, inv: 0, stn: 0, human: true, cd: 1e9, frz: 0 }); if (k != 'frost_nova') { f.x = f.px = 17; } shoot(k, 1, 0); const s0 = e.stn > 0 || f.stn > 0; let a = 0, b = 0, n = 0; while (n < 90 && !(a && b)) { n++; update(1 / 60); if (!a && (e.stn > 0 || e.cta)) a = n; if (!b && (f.stn > 0 || f.cta)) b = n; } o[k] = [s0 ? 1 : 0, a, b, e.x, f.x, f.stk > 0 ? 1 : 0]; sim(1); f.x = f.px = 2; } return o; });
    res(ph + 'rings: the closest is hit first', Object.values(r).every(v => !v[0] && v[1] > 0 && v[2] > v[1]), r); res(ph + 'rings: the wail does not shove and is no web, the stomp shoves one tile', r.banshee_wail[3] == 21 && r.banshee_wail[4] == 17 && !r.banshee_wail[5] && r.quake_stomp[3] == 22 && r.quake_stomp[4] == 16, r);
  },
  async ice(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], o = {}, snd = [], s0 = sfx, s1 = csfx; q.x = q.px = q.rx = 12; shoot('black_ice', 1, 0); o.now = G.bice.filter(c => c.t >= 0).length; sim(.2); o.mid = G.bice.filter(c => c.t >= 0).length; sim(.8); o.all = G.bice.filter(c => c.t >= 0).length; const e = foe(12, 17); e.ready = 1; e.px = 12.4; e.py = 17.1; e.x = 12; e.vx = 3.4; e.vy = 1.1; e.free = true; e.cd = 0;
      e.x = 13; e.px = e.rx = 12.55; e.py = e.ry = 17.2; e.free = true; iceStep(e, 1, 0); const D = e.dash && { ...e.dash }; const path = []; for (let i = 0; i < 80 && e.dash; i++) { update(1 / 60); path.push([e.px, e.py]); } o.D = D && [D.ux, D.uy]; const a = path[3], b = path[Math.min(12, path.length - 1)]; o.dir = a && b ? (b[1] - a[1]) / (b[0] - a[0]) : null; o.end = [e.x, e.y]; o.last = Math.max(...G.bice.map(c => c.x)); return o; });
    res(ph + 'black ice: spreads out from the caster', r.now < 4 && r.mid > r.now && r.mid < 18 && r.all == 18, r); res(ph + 'black ice: slides exactly the way you came in, off the ice and no further', r.D && Math.abs(r.dir - 1.1 / 3.4) < .02 && r.end[0] >= r.last - 1 && r.end[0] <= r.last + 1, r);
  },
  async dash(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0]; q.x = q.px = q.rx = 20; q.y = q.py = q.ry = 18; const e = foe(22, 18); shoot('static_dash', 1, 0); const xs = []; for (let i = 0; i < 25; i++) { update(1 / 60); xs.push(q.rx); } return { xs: xs.map(x => +x.toFixed(2)), x: q.x, hp: e.hp }; });
    const n = r.xs.filter(x => x > 20.05 && x < 23.95).length; res(ph + 'static dash: a quick zip you can see, not a jump', r.x == 26 && n >= 8 && n < 20 && r.hp == 80, r);
  },
  async burrow(p, ph) {
    const r = await p.evaluate(async () => { const q = G.ps[0], o = {}; const h = () => { TP.yaw = 0; /* walking to the side turns the camera, and the keys with it */ G.holes = [{ a: { x: 22, y: 18 }, b: { x: 28, y: 20 } }]; G.bombs = []; Object.assign(q, { x: 21, px: 21, rx: 21, y: 18, py: 18, ry: 18, onHole: null, tun: null, chk: 0, stn: 0, cd: 0 }); };
      const walk = () => { let went = 0; down.ArrowRight = down.KeyD = true; const k = KEYS[0]; for (const c of [].concat(k.r || k.right || [])) down[c] = true; for (let i = 0; i < 70 && !went; i++) { update(1 / 60); if (q.tun) went = 1; } for (const c in down) delete down[c]; return went; };
      h(); o.open = walk(); h(); G.bombs.push({ x: 28, y: 20, t: 9, r: 1, o: G.ps[1] }); o.plugged = walk(); sim(3); o.back = [q.x, q.y]; h(); q.chk = 5; o.chicken = walk(); G.holes = []; G.bombs = []; q.chk = 0; q.tun = null; return o; });
    res(ph + 'burrow holes: in from the open side when the other end is plugged, and back out', r.open && r.plugged && Math.abs(r.back[0] - 22) <= 1 && r.back[1] == 18, r); res(ph + 'burrow holes: not as a chicken', !r.chicken, r);
    const s = await p.evaluate(async () => { const q = G.ps[0], o = {}, snd = [], c0 = csfx; csfx = function (k) { snd.push(k); return c0.apply(this, arguments); }; Object.assign(q, { x: 14, px: 14.2, rx: 14.2, y: 14, py: 14.1, ry: 14.1, free: true, stn: 0, cd: 0, ug: null, tun: null, vx: 0, vy: 0, onHole: null }); G.lairs.forEach(l => { l.x = l.y = 2; }); TP.yaw = 0; startBurrow(q); sim(.8); /* dug first */ o.off = [q.ug.ox, q.ug.oy]; const k = KEYS[0]; o.k = k; for (const c of [].concat(k.r || k.right || [])) down[c] = true; for (const c of [].concat(k.d || k.down || [])) down[c] = true; const pts = []; for (let i = 0; i < 40; i++) { update(1 / 60); pts.push([q.px, q.py]); } for (const c in down) delete down[c]; csfx = c0; const st = pts.slice(1).map((v, i) => Math.hypot(v[0] - pts[i][0], v[1] - pts[i][1])); o.max = Math.max(...st); o.d = [q.px - 14.2, q.py - 14.1]; o.rum = snd.filter(k => k == 'rumble').length; q.ug = null; return o; });
    res(ph + 'digging along: smooth, at an angle, rumbling, holes where you dug', s.max < .2 && /* the way you push depends on where the camera stands */ Math.hypot(...s.d) > 3.5 && Math.min(...s.d.map(Math.abs)) > .3 && s.rum >= 1 && s.off[0] == .2 && s.off[1] == .1, s);
  },
  async slug(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], o = {}; S.inv[0].bomb_leash = 1; q.r = 3; Object.assign(q, { x: 14, px: 14, rx: 14, y: 18, py: 18, ry: 18 }); foe(2, 3); shoot('cluster_slug', 1, 0); const b = G.slugs.find(b => b.sg); o.r = b.r; o.bk = b.bk; const x0 = b.x, y0 = b.y; q.x = q.px = 24; for (let i = 0; i < 60; i++) update(1 / 60); const c = G.slugs.find(b => b.sg); o.stay = c && c.x == x0 && c.y == y0; for (let i = 0; i < 80; i++) update(1 / 60); const d = G.slugs.find(b => b.sg); o.fly = !!d && (d.hx || 0) ** 2 + (d.hy || 0) ** 2 > 0; G.slugs = []; q.r = 2; delete S.inv[0].bomb_leash; q.x = q.px = q.rx = 20; return o; });
    res(ph + 'cluster slug: poison, one tile smaller, not on the leash, flies on', r.r == 2 && r.bk == 'poison' && r.stay && r.fly, r);
  },
  async mirror(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], o = {}; G.karw = []; Object.assign(q, { x: 20, px: 20, rx: 20, y: 18, py: 18, ry: 18, mir: 5, inv: 0, sh: 0, hp: 100 }); const m = { k: 'rat', x: 25, y: 18, px: 25, py: 18, rx: 25, ry: 18, hp: 60, max: 60, alive: true, dead: 0, t: 0, mv: 1e9, at: 1e9, inv: 0, fl: 0, fx: -1, fy: 0, tr: [], stn: 99, fixed: 1 }; G.mons = [m]; foe(2, 3); G.karw.push({ x: 23, y: 18, vx: -8, vy: 0, t: 2, d: 12 }); for (let i = 0; i < 70; i++) { update(1 / 60); kArrows(1 / 60); } o.hp = q.hp; o.m = m.hp; o.mir = q.mir; o.left = G.karw.length; G.mons = []; q.mir = 0; return o; });
    res(ph + 'mirror: an arrow goes back to the creature', r.hp == 100 && r.m < 60 && !(r.mir > 0), r);
  },
  async magnet(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0], o = {}; Object.assign(q, { x: 14, px: 14, rx: 14, y: 18, py: 18, ry: 18 }); foe(2, 3); G.bombs = []; const b = { x: 22, y: 21, t: 20, r: 1, o: G.ps[1], ox: 0, oy: 0 }; shoot('bomb_magnet', 1, 0); const m = G.zw.mag[0]; o.fly = m.fl > 0; G.bombs.push(b); let mx = 0, last = null; const line = []; for (let i = 0; i < 200; i++) { update(1 / 60); const at = [b.x + (b.ox || 0), b.y + (b.oy || 0)]; if (last) mx = Math.max(mx, Math.hypot(at[0] - last[0], at[1] - last[1])); last = at; line.push(at); } o.step = mx; o.end = Math.hypot(last[0] - m.x, last[1] - m.y); const ux = m.x - 22, uy = m.y - 21, l = Math.hypot(ux, uy); o.off = Math.max(...line.map(a => Math.abs((a[0] - 22) * uy - (a[1] - 21) * ux) / l)); G.bombs = []; G.zw.mag = [];
      return o; });
    res(ph + 'bomb magnet: thrown, then it draws a lying bomb in along a straight line', r.fly && r.step < .3 && r.end < 1.2 && r.off < .06, r);
  },
  async trap(p, ph) {
    const r = await p.evaluate(() => { const o = {}; G.mines = [{ x: 24, y: 18, ox: 0, oy: 0, o: G.ps[0], arm: 0 }]; sim(.3); o.stays = G.mines.length; xPool(24, 18, G.ps[1], 2); sim(.1); o.left = G.mines.length; G.fl = []; G.lpool = []; return o; });
    res(ph + 'lava trap: lava sets it off', r.stays == 1 && r.left == 0, r);
  },
  async decoys(p, ph) {
    const r = await p.evaluate(() => { const q = G.ps[0]; Object.assign(q, { x: 20, px: 20, rx: 20, y: 18, py: 18, ry: 18 }); shoot('mirror_image', 1, 0); const d = G.zw.decoy; const o = { n: d.length }; let mx = 0, far = 0, ang = new Set(); for (let i = 0; i < 200; i++) { const a = d.map(e => [e.px, e.py]); update(1 / 60); G.zw.decoy.forEach((e, j) => { const s = Math.hypot(e.px - a[j][0], e.py - a[j][1]); mx = Math.max(mx, s); far = Math.max(far, Math.hypot(e.px - 20, e.py - 18)); if (s > .02) ang.add(Math.round(Math.atan2(e.py - a[j][1], e.px - a[j][0]) * 8)); if (G.grid[e.y][e.x] !== 0) o.wall = 1; }); } return { ...o, mx, far, ang: ang.size }; });
    res(ph + 'mirror image: walks smoothly, any way, round the walls', r.n == 2 && r.mx < .16 && r.far > 2 && r.ang > 5 && !r.wall, r);
  },
  async sight(p, ph) {
    const r = await p.evaluate(() => [...'x'].map(() => { const q = G.ps[0]; q.x = q.px = 20; const c = pxCells(q, 'sight_of_evil'); return [SOER, c.length]; })[0]); res(ph + 'sight of evil: 11 tiles', r[0] == 11, r);
  },
  async boulder(p, ph) {
    const r = await p.evaluate(() => { const e = foe(22, 18); G.ps[0].x = G.ps[0].px = 20; for (const [x, y] of [[23, 18], [22, 17], [22, 19], [23, 17], [23, 19]]) { G.grid[y][x] = 3; G.hp[y][x] = 240; } G.grid[17][23] = 0; shoot('boulder', 1, 0); let o = []; for (let i = 0; i < 90 && e.alive; i++) { o = [e.x, e.y]; update(1 / 60); } o.unshift(e.alive); for (const [x, y] of [[23, 18], [22, 17], [22, 19], [23, 17], [23, 19]]) G.grid[y][x] = 0; return o; });
    res(ph + 'boulder: crushed against a wall, never squeezed round its corner', !r[0] && r[1] == 22 && r[2] == 18, r);
  },
  async geyser(p, ph) {
    const r = await p.evaluate(() => { const o = [], q = G.ps[0]; q.x = q.px = q.rx = 14; q.stn = 0; G.lpool = []; G.fl = []; G.lairs.forEach(l => { l.x = l.y = 2; }); foe(2, 3); shoot('magma_geyser', 1, 0); const g = G.zw.gey[0], seen = new Set(); let el = 0; for (let i = 0; i < 400; i++) { update(1 / 60); let n = 0; for (const l of G.lpool) if (!seen.has(l)) { seen.add(l); n++; o.push([i, +Math.hypot(l.u - g.u, l.v - g.v).toFixed(1)]); } } return o; });
    res(ph + 'geyser: a bulge, then three sprays from the middle out to 6 tiles', r.length > 30 && r[0][0] > 30 && r[0][1] < 2 && Math.max(...r.map(q => q[1])) > 5 && Math.max(...r.map(q => q[1])) < 6.4 && r[r.length - 1][0] - r[0][0] > 90, [r.length, r[0], r[r.length - 1]]);
  },
};
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; } fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); const b = await pw.chromium.launch({ executablePath: EXE, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const jobs = []; for (const n in T) if (!process.argv[2] || n.includes(process.argv[2])) for (const ph of ['', 'phone ']) jobs.push([n, ph]);
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const [n, ph] = jobs.shift(), c = await b.newContext(ph ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 700 } }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); try { await D.open(p, 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1&tp=1'); await p.evaluate(HALL); await p.evaluate(() => { TP.bio = 'c'; TP.start(4, 'top'); if (typeof zInit == 'function') zInit(); if (typeof xInit == 'function') xInit(); }); await p.waitForTimeout(1800); if (n != 'castle') await p.evaluate(() => hall()); await p.evaluate(KIT); await T[n](p, ph); const w = await p.evaluate(() => Object.keys(TP.warned || {})); if (w.length) res(ph + n + ': the 3D view had no fault', false, w); } catch (e) { res(ph + n, false, String(e.message || e).slice(0, 300)); } if (errs.length) res(ph + n + ': no page errors', false, errs.slice(0, 3)); await c.close(); } }));
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
