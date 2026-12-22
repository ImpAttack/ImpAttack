/* NPC gate: every 3D enemy must pass this before it ships.
   node tests/npc-gate.js <kind> <level> [--quick] [--nosmoke]
     kind  : the enemy's MON key, e.g. tod (it must have an H3D entry, or an NPS entry for a critter such as bee)
     level : a campaign level the check can start (any level works: the enemy is placed next to the imp)
   Stages (PASS/FAIL each, exit code 1 on any FAIL):
     1 sheets    walk/attack/death load (AVIF first where present), and with AVIF blocked they still load from WebP
     2 fallback  with the enemy's folder blocked the game still draws it (code drawing) with no errors
     3 memory    decoded sheets of this enemy stay under 32 MB
     4 look      screenshots of walk, attack, hurt and death, desktop and phone (look at them!)
     5 cost      33 of this enemy on screen: drawing stays cheap and frames smooth, desktop and phone
     6 play      45 s of real play on the level, desktop and phone: no long frames, no heap growth, no errors
     7 online    a 60 s online match through a local copy of the server (past the 6:02 mark), desktop and phone:
                 the clock keeps running, the connection stays, no stall, no packed-update misses, no server errors
     8 smoke     the normal smoke test
   Missing files (404) anywhere in stages 1-6 fail the gate. --quick skips 6 and 7.
   Screenshots and logs go to <temp>/impattack-gate/<kind>/. Needs Edge or Chrome (CHROME_PATH to override). */
const path = require('path'), fs = require('fs'), http = require('http'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const pw = require(path.join(ROOT, 'server/node_modules/playwright'));
const D = require('./driver.js');
const K = process.argv[2], LV = +(process.argv[3] || 48), QUICK = process.argv.includes('--quick');
if (!K) { console.log('usage: node tests/npc-gate.js <kind> <level> [--quick]'); process.exit(2); }
const OUT = path.join(os.tmpdir(), 'impattack-gate', K); fs.mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME_PATH || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f));
const MT = { '.html': 'text/html', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json', '.txt': 'text/plain', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.png': 'image/png', '.js': 'text/javascript' };
const DEV = {
  desk: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' }
};
const R = []; const res = (stage, ok, info) => { R.push({ stage, ok, info }); console.log((ok ? 'PASS ' : 'FAIL ') + stage + (info ? '  ' + info : '')); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* a static file server for the game; logs every request so missing files and AVIF/WebP use can be checked */
const REQ = [], MISS = new Set();
function serve() { return new Promise(ok => { const s = http.createServer((q, r) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
  fs.readFile(f, (e, b) => { REQ.push(p); if (e) { if (!/favicon/.test(p) && !/\.ogg$/.test(p)) MISS.add(p); r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MT[path.extname(p)] || 'application/octet-stream' }); r.end(b); }); }).listen(0, () => ok(s)); }); }
/* ogg is tried first for every sound and falls back to wav/mp3 by design, so a missing .ogg is not a failure */

/* in-page helpers: unpause, god mode, spawn this enemy near the imp */
const H = `const w=ms=>new Promise(r=>setTimeout(r,ms));const unp=async n=>{for(let i=0;i<(n||3);i++){try{clrHold();}catch(e){}paused=false;if(G.cp)G.cp.q=null;await w(130);}for(let i=0;i<30&&G.hold;i++){try{clrHold();}catch(e){}paused=false;await w(120);}};const p=G.ps[0];`;
const SPAWN = `const K='${K}';const ZZ=()=>K=='kbs'?KB3:H3D[K]?H3D[K]:{walk:NPS[K],atk:{ok:1},die:{ok:1},crit:1};G.cp&&(G.cp.in=1);p.hp=1e9;p.max=1e9;for(const m of G.mons){m.sleep=1;m.calm=1;}
  const src=K=='kbs'?null:G.mons.find(m=>m.k==K)||(H3D[K]?G.mons.find(m=>KHUM[m.k]):null)||G.mons.find(m=>!KHUM[m.k])||G.mons[0];
  const mk=K=='kbs'?(x,y)=>{if(!window.__slay0){window.__slay0=slay;slay=function(q){if(q===G.ps[0])return;return __slay0.apply(this,arguments);};}G.bosses=G.bosses||[];const b={x,y,rx:x,ry:y,hp:500,max:500,fx:0,fy:1,drop:0,alive:true,inv:0,sw:0,sc:0,mv:.6,ban:0,hit:true,chop:false,fl:0,last:null,dead:0,t:0,skin:G.bosses.length%3};G.bosses.push(b);return b;}
   :(x,y)=>{const m=Object.assign({},src,{k:K,hp:MON[K].hp,max:MON[K].hp,alive:true,dead:0,wu:0,sw2:0,fl:0,sleep:0,calm:1});m.x=m.rx=m.px=x;m.y=m.ry=m.py=y;G.mons.push(m);return m;};`;
async function page(b, dev, url, route) { const ctx = await b.newContext(DEV[dev]); if (route) await ctx.route(route, r => r.abort()); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); await D.open(pg, url); return { ctx, pg, errs }; }
const run = (pg, code) => pg.evaluate(new Function('return (async()=>{' + H + code + '})()'));

(async () => {
  const s = await serve(), URL0 = 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1';
  const b = await pw.chromium.launch({ executablePath: CHROME, args: ['--mute-audio', '--enable-precise-memory-info'] });
  try {
    /* 1 sheets, 3 memory, 4 look, 5 cost: desktop and phone */
    for (const dev of ['desk', 'phone']) {
      const { ctx, pg, errs } = await page(b, dev, URL0);
      const has = await pg.evaluate(k => !!((window.H3D && H3D[k]) || (window.NPS && NPS[k]) || (k == 'kbs' && window.KB3)), K); if (!has) { res('1 sheets', false, K + ' has no H3D or NPS entry in index.html'); await ctx.close(); break; }
      await D.startLevel(pg, LV); REQ.length = 0;
      const sh = await run(pg, `await unp(6);${SPAWN}const px=Math.round(p.x),py=Math.round(p.y);window.__T=[mk(px-2,py-1),mk(px,py-2),mk(px+2,py-1)];window.__T.forEach(m=>{m.lfx=0;m.lfy=1;});
        const Z=ZZ();for(let i=0;i<60&&!(Z.walk.ok&&Z.atk.ok&&Z.die.ok);i++)await w(100);
        let by=0;for(const c of [Z.walk,Z.atk,Z.die])if(c.img)by+=(c.img.width||0)*(c.img.height||0)*4;
        return {ok:[Z.walk.ok,Z.atk.ok,Z.die.ok].map(x=>x?1:0).join(''),mb:+(by/1048576).toFixed(1),u:Z.walk.u,crit:!!Z.crit};`);
      const dir = sh.u.split('/')[0], got = REQ.filter(p => p.startsWith('/' + dir + '/'));
      res('1 sheets ' + dev, sh.ok === '111', 'walk/attack/death loaded ' + sh.ok + ', files: ' + [...new Set(got)].map(p => path.basename(p)).join(' '));
      res('3 memory ' + dev, sh.mb > 0 && sh.mb <= 32, sh.mb + ' MB decoded (limit 32)');
      await sleep(1500); await pg.screenshot({ path: path.join(OUT, dev + '_1walk.png') });
      await run(pg, K=='kbs'?`const T=window.__T;bossStep=function(){};T[0].sw=.4;T[0].hit=false;T[1].sw=.08;T[1].hit=false;T[2].fl=.3;await w(40);`:`const T=window.__T;T[0].wu=(KHUM[T[0].k]&&KHUM[T[0].k].wu||1)*.15;T[1].sw2=.2;T[2].fl=.3;if(!KHUM[T[0].k]){T[0].fz=.4;T[1].wu=.1;}await w(40);`); await pg.screenshot({ path: path.join(OUT, dev + '_2attack_hurt.png') });
      await run(pg, K=='kbs'?`const T=window.__T;T[0].sw=0;T[0].alive=false;T[0].dead=2;await w(30);`:`const T=window.__T;T[0].wu=0;T[0].alive=false;T[0].dead=.3;await w(30);`); await pg.screenshot({ path: path.join(OUT, dev + '_3death.png') });
      res('4 look ' + dev, true, 'screenshots in ' + OUT);
      const cost = await run(pg, `const src=window.__T[1];const KB='${K}'=='kbs';for(let i=0;i<30;i++){const m=Object.assign({},src,{alive:true,dead:0,wu:0,sw2:0,sw:0,fl:0});m.x=m.rx=m.px=p.x-5+(i%10)*1.1;m.y=m.ry=m.py=p.y-3+Math.floor(i/10)*1.2;(KB?G.bosses:G.mons).push(m);}
        await w(800);let fr=[],last=performance.now(),on=1;const f=()=>{const t=performance.now();fr.push(t-last);last=t;if(on)requestAnimationFrame(f);};requestAnimationFrame(f);
        let n=0,tt=0;const FN=KB?'drawBoss':'kDrawHums',o=window[FN];window[FN]=function(){const a=performance.now();o.apply(this,arguments);tt+=performance.now()-a;n++;};await w(3000);on=0;window[FN]=o;fr.sort((a,b)=>a-b);
        return {draw:+(tt/Math.max(1,n)).toFixed(2),p95:+fr[Math.floor(fr.length*.95)].toFixed(1),worst:+fr[fr.length-1].toFixed(0)};`);
      await pg.screenshot({ path: path.join(OUT, dev + '_4crowd.png') });
      res('5 cost ' + dev, cost.draw < 6 && cost.p95 < 40, '33 on screen: draw ' + cost.draw + ' ms/frame, 95% of frames under ' + cost.p95 + ' ms, worst ' + cost.worst + ' ms');
      if (errs.length) res('page errors ' + dev, false, errs.slice(0, 3).join(' | '));
      await ctx.close();
    }
    /* 1b: AVIF blocked -> WebP; 2: the whole folder blocked -> code drawing, no errors */
    { const dir = await (async () => { const { ctx, pg } = await page(b, 'desk', URL0); const u = await pg.evaluate(k => (k == 'kbs' && KB3.walk.u) || (H3D[k] && H3D[k].walk.u) || (NPS[k] && NPS[k].u), K); await ctx.close(); return u ? u.split('/')[0] : null; })();
      if (dir) {
        for (const [stage, route] of [['1 sheets webp fallback', '**/' + dir + '/*.avif'], ['2 fallback (no sheets)', '**/' + dir + '/**']]) {
          const { ctx, pg, errs } = await page(b, 'desk', URL0, route); await D.startLevel(pg, LV);
          const r = await run(pg, `await unp(6);${SPAWN}const px=Math.round(p.x),py=Math.round(p.y);const a=mk(px-1,py-1),c=mk(px+1,py-1);const Z=ZZ();for(let i=0;i<50&&!Z.walk.ok;i++)await w(100);const ok0=Z.walk.ok?1:0;/* read now: a sheet no creature on the map uses is released a moment later (sheetTrim) */
            let fr=0,on=1;const f=()=>{fr++;if(on)requestAnimationFrame(f);};requestAnimationFrame(f);await w(1500);on=0;return {ok:ok0,frames:fr};`);
          await pg.screenshot({ path: path.join(OUT, 'desk_' + (stage[0] == '1' ? '5webp' : '6nosheets') + '.png') });
          if (stage[0] == '1') res(stage, r.ok === 1 && !errs.length, 'loaded from WebP: ' + (r.ok ? 'yes' : 'no') + (errs.length ? ', errors: ' + errs[0] : ''));
          else res(stage, r.frames > 30 && !errs.length, 'game kept drawing (' + r.frames + ' frames in 1.5 s)' + (errs.length ? ', errors: ' + errs[0] : ''));
          await ctx.close();
        }
      }
    }
    /* 6 play: 45 s on the level with the enemy awake around the imp */
    if (!QUICK) for (const dev of ['desk', 'phone']) {
      const { ctx, pg, errs } = await page(b, dev, URL0); await D.startLevel(pg, LV);
      await run(pg, `await unp(8);${SPAWN}for(const m of G.mons){m.sleep=0;m.calm=0;}const px=Math.round(p.x),py=Math.round(p.y);for(let i=0;i<4;i++){const m=mk(px-3+i*2,py-3);m.calm=0;}
        window.__ft=[];let lt=performance.now();const f=()=>{const t=performance.now();__ft.push(t-lt);lt=t;requestAnimationFrame(f);};requestAnimationFrame(f);
        let k=0;window.__wan=setInterval(()=>{try{clrHold();}catch(e){}paused=false;if(G.cp)G.cp.q=null;p.hp=1e9;k++;const key=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'][(k>>2)%4];document.dispatchEvent(new KeyboardEvent('keydown',{key,code:key,bubbles:true}));setTimeout(()=>document.dispatchEvent(new KeyboardEvent('keyup',{key,code:key,bubbles:true})),400);},500);`);
      const heap = () => pg.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0);
      await sleep(5000); const h0 = await heap(); await pg.evaluate(() => { __ft.length = 0; }); await sleep(40000);
      const r = await pg.evaluate(() => { const f = __ft.splice(0); return { n: f.length, long: f.filter(x => x > 250).length, worst: Math.round(Math.max(0, ...f)) }; }); const h1 = await heap();
      res('6 play ' + dev, r.long === 0 && h1 - h0 < 40 && !errs.length, '40 s: ' + Math.round(r.n / 40) + ' fps, frames over 250 ms: ' + r.long + ' (worst ' + r.worst + ' ms), heap ' + h0 + ' -> ' + h1 + ' MB' + (errs.length ? ', errors: ' + errs.slice(0, 2).join(' | ') : ''));
      await ctx.close();
    }
    res('no missing files', MISS.size === 0, MISS.size ? [...MISS].slice(0, 6).join(' ') : 'every file the game asked for was there');
  } finally { await b.close(); s.close(); }

  /* 7 online: a local copy of the server, one match per device, 60 s */
  if (!QUICK) {
    const port = 8100 + Math.floor(Math.random() * 400), data = fs.mkdtempSync(path.join(os.tmpdir(), 'impgate-'));
    const log = fs.openSync(path.join(OUT, 'server.log'), 'w');
    const srv = cp.spawn(process.execPath, ['server.js'], { cwd: path.join(ROOT, 'server'), env: Object.assign({}, process.env, { PORT: port, REG_LIMIT: 500, IP_TRIES: 500, DATA_DIR: data, CHROME_PATH: CHROME }), stdio: ['ignore', log, log] });
    try {
      await sleep(3000);
      const b2 = await pw.chromium.launch({ executablePath: CHROME, args: ['--mute-audio'] });
      for (const dev of ['desk', 'phone']) {
        const ctx = await b2.newContext(DEV[dev]); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
        try {
          await pg.goto('http://127.0.0.1:' + port + '/index.html?nogate=1&server=ws://127.0.0.1:' + port + '/ws'); await sleep(3000);
          const nm = 'g' + Date.now().toString(36), pwd = require('crypto').randomBytes(9).toString('hex');
          await pg.evaluate(() => srvConnect(null)); await pg.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1, null, { timeout: 15000 });
          await pg.evaluate(([n, p]) => srvSend({ ctl: 'register', name: n, pass: p }), [nm, pwd]); await pg.waitForFunction(() => SRV.acct, null, { timeout: 15000 });
          await pg.evaluate(() => srvSend({ ctl: 'create', pub: true })); await pg.waitForFunction(() => SRV.room && ONL.peers[0] && ONL.peers[0].st == 'open', null, { timeout: 30000 }); await sleep(2500);
          await pg.evaluate(() => { oSend(ONL.peers[0], { t: 'sstart', n: 8, o: Object.assign({}, srvOpts(), { bio: Math.random() < .5 ? 'k' : 'c' }) }, true); });
          await pg.waitForFunction(() => G && G.ps && G.ps[0] && !G.over && G.mons && G.mons.length, null, { timeout: 30000 }); await sleep(1500);
          const t0 = await pg.evaluate(() => +G.time); const ks = ['KeyD', 'KeyS', 'KeyA', 'KeyW']; const end = Date.now() + 60000; let k = 0;
          while (Date.now() < end) { const key = ks[k++ % 4]; await pg.keyboard.down(key); await sleep(600 + Math.random() * 900); await pg.keyboard.up(key); }
          const r = await pg.evaluate(() => ({ t: +G.time, room: !!SRV.room, ws: SRV.ws ? SRV.ws.readyState : -1, stall: !!ONM.stall, zbad: ONM.zbad || 0, over: !!G.over }));
          await pg.screenshot({ path: path.join(OUT, dev + '_7online.png') });
          const ran = t0 - r.t; res('7 online ' + dev, ran > 50 && r.room && r.ws == 1 && !r.stall && !r.zbad && !errs.length, 'clock ran ' + ran.toFixed(0) + ' s in 60 s (now ' + Math.floor(r.t / 60) + ':' + String(Math.floor(r.t % 60)).padStart(2, '0') + '), in room ' + r.room + ', connection ' + (r.ws == 1 ? 'open' : 'closed') + ', stall ' + r.stall + ', packed-update misses ' + r.zbad + (errs.length ? ', errors: ' + errs.slice(0, 2).join(' | ') : ''));
        } catch (e) { res('7 online ' + dev, false, e.message.split('\n')[0]); }
        await ctx.close();
      }
      await b2.close();
    } finally { srv.kill(); await sleep(500); }
    const L = fs.readFileSync(path.join(OUT, 'server.log'), 'utf8').split('\n').filter(l => /ERROR|stall|went back|refused/.test(l) && !/went back from \d+ to [0-3]\b/.test(l));
    res('7 online server log', !L.length, L.length ? L.slice(0, 3).join(' | ') : 'no engine or player errors');
  }
  /* 8 smoke (--nosmoke: skip it when many enemies are checked at once and smoke runs on its own) */
  if (!process.argv.includes('--nosmoke')) {
  const sm = cp.spawnSync(process.execPath, [path.join(__dirname, 'run.js'), 'smoke'], { cwd: ROOT, encoding: 'utf8', timeout: 600000 });
  const last = (sm.stdout || '').trim().split('\n').pop(); res('8 smoke', /0 failed/.test(last), last);
  }
  const bad = R.filter(x => !x.ok); console.log('\n' + (bad.length ? 'GATE FAILED: ' + bad.map(x => x.stage).join(', ') : 'GATE PASSED for ' + K) + '   (screenshots: ' + OUT + ')');
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.log('GATE ERROR', e.stack); process.exit(1); });
