/* Online updates are unpacked the moment they arrive, so they keep their order.
   Checks the unpacker against zlib on thousands of messages, on damaged ones, and times it on match-sized updates.   Run: node tests/unpack.js   (no browser needed) */
const fs=require('fs'),path=require('path'),zlib=require('zlib'),s=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const i=s.indexOf('const unzNow='),e=s.indexOf('})();',i);const un=new Function(s.slice(i,e+5)+'return unzNow;')();
let bad=0;const ok=(c,t)=>{if(!c)bad++;console.log((c?'ok   ':'FAIL ')+t);};let r=12345;const rn=n=>(r=(r*48271)%2147483647)%n;
const text=n=>{let t='';while(t.length<n)t+=rn(3)?JSON.stringify({x:rn(40),y:rn(33),k:['grd','wolf','\u00e9\u4e2d\ud83d\ude00'][rn(3)],hp:rn(9999)/7,v:rn(2)>0}):String.fromCharCode(32+rn(90)).repeat(1+rn(300));return t;};
let n=0,wrong=0;for(let k=0;k<3000;k++){const t=k?text(rn(k%50?3000:200000)):'';for(const o of[{level:rn(10)},{strategy:zlib.constants.Z_FIXED},{strategy:zlib.constants.Z_HUFFMAN_ONLY}]){if(t.length>9000&&o.strategy)continue;n++;let q=null;try{q=un(zlib.deflateRawSync(t,o));}catch(x){}if(q!==t)wrong++;}}
ok(!wrong,n+' messages unpacked, wrong: '+wrong);
let hung=0,cut=0;for(let k=0;k<2000;k++){const t=text(2000),z=Buffer.from(zlib.deflateRawSync(t)),t0=Date.now();if(k%2){z[rn(z.length)]^=1<<rn(8);try{un(z);}catch(x){}}else{try{un(z.subarray(0,rn(z.length-1)));cut++;}catch(x){}}if(Date.now()-t0>300)hung++;}
ok(!hung,'damaged messages never hang it');ok(!cut,'a message cut short is refused ('+cut+' let through)');
const big=zlib.deflateRawSync(text(60000)),t0=process.hrtime.bigint();for(let k=0;k<200;k++)un(big);const ms=Number(process.hrtime.bigint()-t0)/2e8;ok(ms<4,'60 KB in '+ms.toFixed(2)+' ms');
console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0);
