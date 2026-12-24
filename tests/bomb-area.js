/* The faint red area round a bomb: exactly the tiles its blast hits, in the normal view and the turning camera, for straight and diagonal bombs of every size;
   stronger just before it goes off; none for bombs or tiles you cannot see; nothing extra sent to other players. Usage: node bomb-area.js (desktop and phone) */
const pw=require('../server/node_modules/playwright'),D=require('./driver.js'),http=require('http'),fs=require('fs'),path=require('path'),R=path.join(__dirname,'..');
let bad=0;const ok=(c,t)=>{console.log((c?'ok   ':'FAIL ')+t);if(!c)bad++;};
(async()=>{const s=http.createServer((q,r)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);fs.readFile(path.join(R,u),(e,b)=>{r.writeHead(e?404:200,{'content-type':{html:'text/html',js:'text/javascript'}[u.split('.').pop()]||'application/octet-stream'});r.end(b);});});await new Promise(r=>s.listen(0,'127.0.0.1',r));
const b=await pw.chromium.launch({executablePath:process.env.CHROME_PATH,args:['--mute-audio','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
await Promise.all(['desktop','phone'].map(async dev=>{const p=await(await b.newContext(dev=='phone'?{viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true}:{viewport:{width:1200,height:760}})).newPage();const er=[];p.on('pageerror',e=>er.push(e.message));p.on('console',m=>{if(/tp ground|bomb area/.test(m.text()))er.push(m.text());});
await p.addInitScript(()=>localStorage.setItem('impCam3','1'));await D.open(p,'http://127.0.0.1:'+s.address().port+'/index.html?nogate=1&tp=1');await p.waitForFunction(()=>window.TP&&TP.want);
const r=await p.evaluate(()=>{DSLAND='';TP.bio='c';TP.start(8,'top');G.evPlan=[];G.subPlan=[];G.mons=[];const me=G.ps[0],out={};
  /* what bombArea paints, as tiles with their strength */
  const seen=()=>{const M=new Map(),q=g,f=q.fillRect;q.fillRect=function(x,y){M.set(x/T+','+y/T,+/([\d.]+)\)$/.exec(q.fillStyle.replace(/^#.*/,'1)'))[1]);};try{bombArea();}finally{delete q.fillRect;}return M;};
  const hit=B=>{const F=G.fl,Q=G.fq;G.fl=[];G.fq=[];const grid=G.grid.map(r=>r.slice());BLSQ=B.sq||0;BMK='';detonate(B.x,B.y,B.r,0,3,B.o,false,false,true);BLSQ=0;const s=new Set([...G.fl,...G.fq].map(f=>f.x+','+f.y));G.fl=F;G.fq=Q;return s;};
  for(const r of G.vis)r.fill(1);const spots=[];for(let y=6;y<H-6;y+=3)for(let x=6;x<W-6;x+=3)if(G.grid[y][x]===0&&!G.water[y][x]&&Math.abs(x-me.x)<9&&Math.abs(y-me.y)<6&&vs(x,y))spots.push([x,y]);
  out.n=0;out.diff=0;for(const[x,y]of spots)for(const rr of[1,2,3,5])for(const sq of[undefined,[1,1],[1,-1]]){const B={x,y,ox:0,oy:0,t:2,r:rr,o:me,free:1,sq};G.bombs=[B];const a=seen(),w=[...hit(B)].filter(k=>vs(...k.split(',').map(Number)));out.n++;if(a.size!==w.length||w.some(k=>!a.has(k)))out.diff++;}
  const[x,y]=spots[0],B={x,y,ox:0,oy:0,t:2.2,r:2,o:me,free:1};G.bombs=[B];const v=()=>[...seen().values()][0];out.early=v();B.t=.02;let hi=0;for(let i=0;i<40;i++){const t=performance.now();while(performance.now()-t<5);hi=Math.max(hi,v());}out.late=hi;out.keys=Object.keys(B).join();
  G.fogOn=true;B.t=2;G.vis[y][x]=0;out.dark=seen().size;G.vis[y][x]=1;const nb=[[0,1],[1,0],[0,-1],[-1,0]].map(([a,b])=>[x+a,y+b]).find(([a,b])=>seen().has(a+','+b));if(nb){G.vis[nb[1]][nb[0]]=0;out.part=seen().has(nb+'');}
  G.bombs=[];out.none=seen().size;return out;});
ok(r.n>30&&r.diff===0,`${dev}: the marked tiles are the ones the blast hits (${r.n} bombs, ${r.diff} different)`);ok(r.early>.05&&r.early<.22&&r.late>r.early*1.6,`${dev}: faint at first, stronger before it goes off (${r.early} then ${r.late})`);
ok(r.dark===0&&r.part===false&&r.none===0,`${dev}: nothing for a bomb or tile in the fog, or without bombs`);ok(r.keys==='x,y,ox,oy,t,r,o,free',`${dev}: nothing extra is sent to other players`);
/* it is really painted in both views */
for(const v of['top','tp','2d']){const n=await p.evaluate(async v=>{G.fogOn=false;if(v=='2d')TP.on=0;else{TP.on=1;TP.view=v;}const q=G.ps[0];let n=0;const f=bombArea;bombArea=function(){n++;return f();};const iv=setInterval(()=>{q.hp=100;G.bombs=[{x:q.x,y:q.y,ox:0,oy:0,t:2,r:2,o:q,free:1}];},50);await new Promise(r=>setTimeout(r,700));clearInterval(iv);bombArea=f;G.bombs=[];return n;},v);ok(n>3,`${dev}: painted in the ${v} view (${n} times)`);}
ok(!er.length,`${dev}: no errors ${er.slice(0,2).join(' | ')}`);}));
await b.close();s.close();console.log(bad?bad+' FAILED':'ALL OK');process.exit(bad?1:0);})().catch(e=>{console.log('FAIL',e);process.exit(1);});
