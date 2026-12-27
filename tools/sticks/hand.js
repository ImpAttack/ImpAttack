/* Makes the pictures of the imp's hand with its seven bones (sticks.js): our own model, rounded shapes blended together and lit in one scene, so the bones really lie in the
   grip: across the palm, the fingers round the left side, the thumb on the front. Layers: the hand, each bone, the parts of the hand in front of the bones, and two loose bones, blank and for the carving.
   CHROME_PATH=... node tools/sticks/hand.js <folder for the png files> [pixels per unit]   then: python tools/sticks/pack.py <folder> <pixels per unit> */
const { chromium } = require('../../server/node_modules/playwright'), fs = require('fs'), O = process.argv[2];
const FS = `precision highp float;uniform vec2 R;uniform float L;
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return ns(p)*.55+ns(p*2.1)*.28+ns(p*4.3)*.17;}
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float sq(float x){return x*x;}
float cap(vec3 p,vec3 a,vec3 b,float r,float s){vec3 q=p-a,d=b-a;float h=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*h)-mix(r,s,h);}
float ell(vec3 p,vec3 c,vec3 r){p-=c;float k=length(p/r);return k*(k-1.)/length(p/(r*r));}
float finger(vec3 p,float y,float r,float x,float e){vec3 A=vec3(-.25,y-.05,-.44),B=vec3(x,y-.015,-.2),C=vec3(x+.05,y,.2),D=vec3(e,y+.012,.335);float d=cap(p,A,B,r*1.15,r*1.12);d=sm(d,cap(p,B,C,r*1.1,r*1.05),.06);d=sm(d,length(p-C)-r*1.12,.05);d=sm(d,cap(p,C,D,r*1.02,r*.84),.06);return d;}
float claw(vec3 p,vec3 a,vec3 b,vec3 c,float r){return min(cap(p,a,b,r,r*.72),cap(p,b,c,r*.72,.012));}
float fclaw(vec3 p,float y,float e,float r){return claw(p,vec3(e+.05,y+.02,.35),vec3(e+.2,y+.005,.35),vec3(e+.33,y-.05,.27),r);}
/* a bone standing on its middle */
float bon(vec3 q){float y=abs(q.y);float d=max(length(q.xz)-(.079+.02*q.y*q.y),y-.9);vec3 k=vec3(abs(q.x)-.066,y-.885,q.z);return sm(d*.95,length(k)-.103,.07);}
/* the drawn bone, wide and flat enough for a carving */
float face(vec3 q){float y=abs(q.y);float d=max(length(vec2(q.x,q.z*1.25))-(.158-.075*q.y*q.y),y-.9)*.8;return sm(d,length(vec3(abs(q.x)-.082,y-.885,q.z))-.115,.09);}
float bone1(vec3 p,float i){float c=i-3.,a=c*.23;vec2 d=vec2(sin(a),cos(a)),q=p.xy-vec2(c*.112,-.2);float z=mod(i,2.)>.5?.078:-.068;return bon(vec3(q.x*d.y-q.y*d.x,dot(q,d)-.95,p.z-z));}
float bones(vec3 p){float d=1e3;if(p.y<-.55)return p.y*-1.-.3;for(int i=0;i<7;i++)d=min(d,bone1(p,float(i)));return d;}
/* x distance, y what it is: 0 skin, 1 claw, 2 leather, 3 stud, 4 bone */
vec2 hnd(vec3 p){float d=1e3,cl=1e3;
 d=ell(p,vec3(.0,-.22,-.44),vec3(.72,.52,.22));d=sm(d,ell(p,vec3(.42,-.48,-.2),vec3(.3,.34,.27)),.2);d=sm(d,ell(p,vec3(.52,-.36,.06),vec3(.27,.36,.25)),.16);d=sm(d,ell(p,vec3(-.28,-.52,-.3),vec3(.3,.26,.24)),.18);
 float f=finger(p,.13,.13,-.83,-.3);f=min(f,finger(p,-.125,.137,-.73,-.1));f=min(f,finger(p,-.38,.129,-.66,-.08));f=min(f,finger(p,-.6,.108,-.58,-.13));d=sm(d,f,.05);
 float th=cap(p,vec3(.52,-.55,-.12),vec3(.84,-.16,.1),.2,.165);th=sm(th,cap(p,vec3(.84,-.16,.1),vec3(.74,.13,.31),.16,.145),.07);th=sm(th,length(p-vec3(.74,.13,.31))-.155,.05);th=sm(th,cap(p,vec3(.74,.13,.31),vec3(.33,.2,.36),.142,.115),.06);d=sm(d,th,.08);
 d=sm(d,cap(p,vec3(.12,-.68,-.32),vec3(.2,-1.12,-.3),.33,.205),.2);d=sm(d,cap(p,vec3(.2,-1.12,-.3),vec3(.34,-2.,-.3),.205,.31),.12);d=sm(d,cap(p,vec3(.34,-2.,-.3),vec3(.46,-3.6,-.3),.31,.3),.2);
 cl=fclaw(p,.13,-.3,.083);cl=min(cl,fclaw(p,-.125,-.1,.087));cl=min(cl,fclaw(p,-.38,-.08,.081));cl=min(cl,fclaw(p,-.6,-.13,.068));cl=min(cl,claw(p,vec3(.28,.215,.385),vec3(.11,.235,.4),vec3(-.03,.21,.345),.092));
 vec2 r=vec2(d,0.);if(cl<r.x)r=vec2(cl,1.);
 vec3 a=vec3(.215,-1.2,-.3),n=normalize(vec3(.1,-.9,0.)),q=p-a;float t=dot(q,n),rr=length(q-n*t),w=max(abs(rr-.245-.03*t)-.035,abs(t)-.17)-.012;w-=.012*sin(t*95.);if(w<r.x)r=vec2(w*.7,2.);
 for(int i=0;i<5;i++){float g=-1.25+float(i)*.62;vec3 u=normalize(cross(n,vec3(0,0,1))),v=cross(u,n);vec3 c=a+(u*sin(g)+(v.z>0.?v:-v)*cos(g))*.287;float s=length(p-c)-.042;if(s<r.x)r=vec2(s,3.);}
 return r;}
uniform float NO;/* the bone that is looked at alone: -1 all of them, 9 a loose one with nothing round it */
vec2 map(vec3 p){if(NO>8.5)return vec2(NO>9.5?face(p):bon(p),4.);vec2 h=hnd(p);float b=bones(p);return b<h.x?vec2(b,4.):h;}
vec2 look(vec3 p){if(NO>8.5)return vec2(NO>9.5?face(p):bon(p),4.);if(NO>-.5)return vec2(bone1(p,NO),4.);return hnd(p);}
float bump(vec3 p,float m){if(m<.5){float cr=0.;for(int i=0;i<4;i++){float y=i==0?.13:i==1?-.125:i==2?-.375:-.59,x=i==0?-.6:i==1?-.49:i==2?-.45:-.41;if(abs(p.y-y)<.14&&p.z>.12){float q=p.x-x;cr+=exp(-pow(q*30.,2.))*.6+exp(-pow((q-.045)*34.,2.))*.4+exp(-pow((q+.04)*34.,2.))*.35;}}
  if(p.x>.4&&p.z>.2&&p.y>0.){float q=p.x-.56;cr+=exp(-pow(q*30.,2.))*.6+exp(-pow((q-.045)*34.,2.))*.4;}
  if(p.z<.05&&p.y<0.&&p.y>-.8){cr+=exp(-pow((length(p.xy-vec2(.62,-.62))-.42)*24.,2.))*.7+exp(-pow((p.y+.42+p.x*.25)*26.,2.))*.6;}
  float w=smoothstep(.74,.96,ns(p*13.));return fb(p*9.)*.012+fb(p*28.)*.007+w*.007-cr*.013;}if(m<1.5)return fb(vec3(p.x*7.,p.y*30.,p.z*12.))*.008;if(m<2.5)return fb(p*30.)*.012;if(m<3.5)return 0.;return fb(p*vec3(9.,5.,9.))*.014+fb(p*24.)*.003-smoothstep(.76,.95,ns(p*34.))*.003;}
float mb(vec3 p){vec2 m=look(p);return m.x-bump(p,m.y);}
vec3 nor(vec3 p){vec3 n=vec3(0);for(int i=0;i<4;i++){vec3 e=i==0?vec3(1,-1,-1):i==1?vec3(-1,-1,1):i==2?vec3(-1,1,-1):vec3(1);n+=e*mb(p+e*.0025);}return normalize(n);}
float shd(vec3 p,vec3 l){float r=1.,t=.03;for(int i=0;i<34;i++){float d=map(p+l*t).x;r=min(r,9.*d/t);t+=clamp(d,.015,.12);if(r<.01||t>2.)break;}return clamp(r,0.,1.);}
float ao(vec3 p,vec3 n){float o=0.,s=1.;for(int i=1;i<6;i++){float h=.045*float(i);o+=(h-map(p+n*h).x)*s;s*=.75;}return clamp(1.-1.7*o,0.,1.);}
uniform vec4 V;void main(){vec2 u=gl_FragCoord.xy/R;vec3 ro=vec3(mix(V.x,V.y,u.x),mix(V.z,V.w,u.y),1.6),rd=vec3(0,0,-1);float t=.6;vec2 m;bool ok=false;for(int i=0;i<150;i++){m=look(ro+rd*t);if(m.x<.0012){ok=true;break;}t+=m.x*.75;if(t>2.8)break;}
 if(!ok){gl_FragColor=vec4(0);return;}vec3 p=ro+rd*t;if(L>.5&&p.z<.03){gl_FragColor=vec4(0);return;}
 vec3 n=nor(p),l=normalize(vec3(-.55,.75,.62)),v=-rd,h=normalize(l+v);float df=max(dot(n,l),0.),s=shd(p+n*.01,l),o=ao(p,n),fr=pow(1.-max(dot(n,v),0.),3.);vec3 c;float sp=.0,gl=20.;
 if(m.y<.5){float a=fb(p*3.),b=fb(p*8.+4.);c=mix(vec3(.40,.062,.028),vec3(.60,.135,.05),smoothstep(.25,.75,a));c=mix(c,vec3(.20,.028,.028),smoothstep(.55,.8,b)*.55);float wt=smoothstep(.74,.96,ns(p*13.));c=mix(c,vec3(.62,.26,.11),wt*.3);c=mix(c,vec3(.30,.06,.05),(p.z>.1&&p.x<.45?smoothstep(-.55,-.2,p.x)*(p.x<.0?1.:0.)*.45:0.));c=mix(c,vec3(.34,.07,.045),smoothstep(-1.2,-2.4,p.y)*.35);sp=.32;gl=22.;}
 else if(m.y<1.5){float g=fb(vec3(p.x*5.,p.y*26.,p.z*8.));c=mix(vec3(.10,.07,.055),vec3(.36,.27,.18),g*smoothstep(.2,-.2,p.x*(p.y>.17?-1.:1.)));sp=.75;gl=46.;}
 else if(m.y<2.5){c=mix(vec3(.15,.075,.035),vec3(.30,.165,.08),fb(p*12.));sp=.18;gl=14.;}else if(m.y<3.5){c=vec3(.66,.47,.2);sp=1.1;gl=40.;}else{float g=fb(p*vec3(6.,3.,6.));c=mix(vec3(.80,.66,.42),vec3(.55,.40,.21),smoothstep(.35,.8,g));c=mix(c,vec3(.26,.16,.08),smoothstep(.76,.95,ns(p*34.))*.4);sp=.35;gl=24.;}
 vec3 k=vec3(1.,.86,.66)*2.35*df*s,a2=mix(vec3(.17,.10,.075),vec3(.22,.24,.32),n.y*.5+.5)*o*1.25;vec3 sss=m.y<.5||m.y>3.5?vec3(.5,.14,.04)*(1.-s*df)*.16*o:vec3(0);
 vec3 q=c*(k+a2)+sss*c*2.+sp*pow(max(dot(n,h),0.),gl)*s*vec3(1.,.9,.75)*.55;q+=fr*vec3(1.,.48,.16)*.34*o*smoothstep(-.2,.7,n.x)+fr*vec3(.35,.45,.7)*.16*o;q*=mix(1.,.55,smoothstep(-1.2,-2.8,NO>8.5?0.:p.y));
 q*=.78;q=q/(q+.9)*1.6;q=pow(clamp(q,0.,1.),vec3(1./2.2));gl_FragColor=vec4(q,1.);}`;
(async () => {
  const U = +process.argv[3] || 480, b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--ignore-gpu-blocklist', '--use-angle=' + (process.env.ANGLE || 'vulkan'), '--disable-gpu-watchdog'] }), p = await b.newPage();
  const V = [-1.95, 1.95, -3, 2.05], A = [['back', 0, -1, V], ['front', 1, -1, V], ...[0, 1, 2, 3, 4, 5, 6].map(i => ['b' + i, 0, i, V]), ['loose', 0, 9, [-.26, .26, -1.04, 1.04]], ['face', 0, 10, [-.26, .26, -1.04, 1.04]]];
  await p.evaluate(fs => { const c = window.c = document.createElement('canvas'), g = window.g = c.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false }), sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o; }, q = window.q = g.createProgram(); g.attachShader(q, sh(g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}')); g.attachShader(q, sh(g.FRAGMENT_SHADER, fs)); g.linkProgram(q); if (!g.getProgramParameter(q, g.LINK_STATUS)) throw new Error('link ' + g.getProgramInfoLog(q)); g.useProgram(q); if (g.isContextLost()) throw new Error('lost'); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.enable(g.SCISSOR_TEST); }, FS);
  for (const [n, l, k, v] of A) { const u = await p.evaluate(([l, k, v, U]) => { const W = c.width = Math.round((v[1] - v[0]) * U), H = c.height = Math.round((v[3] - v[2]) * U), f = (n, ...a) => g['uniform' + a.length + 'f'](g.getUniformLocation(q, n), ...a); g.viewport(0, 0, W, H); f('R', W, H); f('L', l); f('NO', k); f('V', ...v); /* in strips, so the graphics card is never busy for long; a bone is only above the palm */ g.scissor(0, 0, W, H); g.clear(g.COLOR_BUFFER_BIT); for (let y = k >= 0 && k < 9 ? Math.floor(H * .5) : 0; y < H; y += 80) { g.scissor(0, y, W, 80); g.drawArrays(g.TRIANGLES, 0, 3); g.finish(); } if (g.isContextLost()) throw new Error('context lost'); return c.toDataURL('image/png'); }, [l, k, v, U]); fs.writeFileSync(O + '/' + n + '.png', Buffer.from(u.split(',')[1], 'base64')); }
  await b.close(); })().catch(e => { console.log(String(e).slice(0, 1500)); process.exit(1); });
