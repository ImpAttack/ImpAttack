/* Makes the picture of the mouse cursor: an imp's pointing hand, our own model in the same style as the hand of the Bone Sticks (tools/sticks/hand.js).
   CHROME_PATH=... node tools/cursor/hand.js <folder for hand.png>   then: python tools/cursor/pack.py <folder> */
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
/* a right hand seen from the back, pointing up: index finger out, the other three curled away, the thumb on the index finger's side. x distance, y what it is: 0 skin, 1 claw, 2 leather, 3 stud */
float curl(vec3 p,vec3 k,float r,float h){vec3 a=k+vec3(.015,h,-.06),b=k+vec3(.01,h*.55,-.34);float d=cap(p,k,a,r*1.04,r);d=sm(d,length(p-k-vec3(0,.0,.035))-r*1.03,.05);return sm(d,cap(p,a,b,r,r*.9),.05);}
vec2 map(vec3 p){float d=ell(p,vec3(.03,-.42,-.03),vec3(.55,.5,.25));d=sm(d,ell(p,vec3(-.24,-.55,.0),vec3(.3,.34,.23)),.15);
 float f=cap(p,vec3(-.31,-.02,.07),vec3(-.33,.5,.12),.158,.145);f=sm(f,length(p-vec3(-.33,.5,.12))-.158,.05);f=sm(f,cap(p,vec3(-.33,.5,.12),vec3(-.325,.92,.08),.142,.122),.05);f=sm(f,length(p-vec3(-.31,-.02,.09))-.165,.06);
 float g=curl(p,vec3(-.035,.04,.08),.15,.25);g=min(g,curl(p,vec3(.235,.0,.05),.145,.22));g=min(g,curl(p,vec3(.475,-.1,.0),.125,.19));f=min(f,g);d=sm(d,f,.07);
 float th=cap(p,vec3(-.3,-.72,.0),vec3(-.68,-.38,.06),.2,.165);th=sm(th,length(p-vec3(-.68,-.38,.07))-.17,.05);th=sm(th,cap(p,vec3(-.68,-.38,.06),vec3(-.79,-.02,.08),.155,.125),.05);d=sm(d,th,.1);
 d=sm(d,cap(p,vec3(.03,-.78,-.04),vec3(.06,-1.3,-.05),.36,.25),.2);
 float cl=claw(p,vec3(-.325,.95,.1),vec3(-.33,1.22,.1),vec3(-.335,1.5,.05),.108);cl=min(cl,claw(p,vec3(-.795,.0,.1),vec3(-.8,.18,.1),vec3(-.76,.36,.06),.1));
 vec2 r=vec2(d,0.);if(cl<r.x)r=vec2(cl,1.);vec3 q=p-vec3(.055,-1.2,-.05);float w=max(abs(length(q.xz)-.29)-.05,abs(q.y)-.17)-.015;w-=.012*sin(q.y*70.);if(w<r.x)r=vec2(w*.7,2.);
 for(int i=0;i<3;i++){float g=(float(i)-1.)*.7;float s=length(q-vec3(sin(g)*.345,0.,cos(g)*.345))-.06;if(s<r.x)r=vec2(s,3.);}return r;}
vec2 look(vec3 p){return map(p);}
float bump(vec3 p,float m){if(m<.5){float cr=0.,q=p.y-.5;if(abs(p.x+.33)<.2&&p.z>.0)cr+=exp(-pow(q*24.,2.))*.7+exp(-pow((q-.06)*30.,2.))*.5+exp(-pow((q+.06)*30.,2.))*.5;q=dot(p.xy-vec2(-.68,-.38),normalize(vec2(-.11,.36)));if(p.x<-.5)cr+=exp(-pow(q*26.,2.))*.6+exp(-pow((q-.055)*30.,2.))*.4;
  /* the cords on the back of the hand */
  if(p.y<0.&&p.y>-.75&&p.z>.1)for(int i=0;i<4;i++){float x=(i==0?-.3:i==1?-.03:i==2?.22:.45)*(1.+p.y*.75);cr-=exp(-pow((p.x-x)*17.,2.))*1.3*smoothstep(-.75,-.4,p.y)*smoothstep(.0,-.12,p.y);}
  float w=smoothstep(.74,.96,ns(p*13.));return fb(p*9.)*.012+fb(p*28.)*.006+w*.007-cr*.014;}if(m<1.5)return fb(vec3(p.x*7.,p.y*30.,p.z*12.))*.008;if(m<2.5)return fb(p*30.)*.012;if(m<3.5)return 0.;return fb(p*vec3(9.,5.,9.))*.014+fb(p*24.)*.003-smoothstep(.76,.95,ns(p*34.))*.003;}
float mb(vec3 p){vec2 m=look(p);return m.x-bump(p,m.y);}
vec3 nor(vec3 p){vec3 n=vec3(0);for(int i=0;i<4;i++){vec3 e=i==0?vec3(1,-1,-1):i==1?vec3(-1,-1,1):i==2?vec3(-1,1,-1):vec3(1);n+=e*mb(p+e*.0025);}return normalize(n);}
float shd(vec3 p,vec3 l){float r=1.,t=.03;for(int i=0;i<34;i++){float d=map(p+l*t).x;r=min(r,9.*d/t);t+=clamp(d,.015,.12);if(r<.01||t>2.)break;}return clamp(r,0.,1.);}
float ao(vec3 p,vec3 n){float o=0.,s=1.;for(int i=1;i<6;i++){float h=.045*float(i);o+=(h-map(p+n*h).x)*s;s*=.75;}return clamp(1.-1.7*o,0.,1.);}
uniform vec4 V;void main(){vec2 u=gl_FragCoord.xy/R;vec3 ro=vec3(mix(V.x,V.y,u.x),mix(V.z,V.w,u.y),1.6),rd=vec3(0,0,-1);float t=.6;vec2 m;bool ok=false;for(int i=0;i<150;i++){m=look(ro+rd*t);if(m.x<.0012){ok=true;break;}t+=m.x*.75;if(t>2.8)break;}
 if(!ok){gl_FragColor=vec4(0);return;}vec3 p=ro+rd*t;
 vec3 n=nor(p),l=normalize(vec3(-.15,.8,.75)),v=-rd,h=normalize(l+v);float df=max(dot(n,l),0.),s=shd(p+n*.01,l),o=ao(p,n),fr=pow(1.-max(dot(n,v),0.),3.);vec3 c;float sp=.0,gl=20.;
 if(m.y<.5){float a=fb(p*3.),b=fb(p*8.+4.);c=mix(vec3(.40,.062,.028),vec3(.60,.135,.05),smoothstep(.25,.75,a));c=mix(c,vec3(.20,.028,.028),smoothstep(.55,.8,b)*.55);float wt=smoothstep(.74,.96,ns(p*13.));c=mix(c,vec3(.62,.26,.11),wt*.3);c=mix(c,vec3(.34,.07,.045),smoothstep(-1.2,-2.4,p.y)*.35);sp=.32;gl=22.;}
 else if(m.y<1.5){float g=fb(vec3(p.x*5.,p.y*26.,p.z*8.));c=mix(vec3(.16,.12,.085),vec3(.55,.44,.30),g*smoothstep(1.5,.9,p.y*(p.x<-.6?3.:1.)));sp=.75;gl=46.;}
 else if(m.y<2.5){c=mix(vec3(.15,.075,.035),vec3(.30,.165,.08),fb(p*12.));sp=.18;gl=14.;}else if(m.y<3.5){c=vec3(.66,.47,.2);sp=1.1;gl=40.;}else{float g=fb(p*vec3(6.,3.,6.));c=mix(vec3(.80,.66,.42),vec3(.55,.40,.21),smoothstep(.35,.8,g));c=mix(c,vec3(.26,.16,.08),smoothstep(.76,.95,ns(p*34.))*.4);sp=.35;gl=24.;}
 vec3 k=vec3(1.,.86,.66)*2.35*df*s,a2=mix(vec3(.17,.10,.075),vec3(.22,.24,.32),n.y*.5+.5)*o*1.25;vec3 sss=m.y<.5||m.y>3.5?vec3(.5,.14,.04)*(1.-s*df)*.16*o:vec3(0);
 vec3 q=c*(k+a2)+sss*c*2.+sp*pow(max(dot(n,h),0.),gl)*s*vec3(1.,.9,.75)*.55;q+=fr*vec3(1.,.48,.16)*.34*o*smoothstep(-.2,.7,n.x)+fr*vec3(.35,.45,.7)*.16*o;q*=mix(1.,.55,smoothstep(-1.2,-2.8,p.y*.0));
 q*=.78;q=q/(q+.9)*1.6;q=pow(clamp(q,0.,1.),vec3(1./2.2));gl_FragColor=vec4(q,1.);}`;
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--ignore-gpu-blocklist', '--use-angle=' + (process.env.ANGLE || 'vulkan'), '--disable-gpu-watchdog'] }), p = await b.newPage(), V = [-1.15, .85, -1.5, 1.6];
  const u = await p.evaluate(([fs, V]) => { const U = 400, c = document.createElement('canvas'), W = c.width = (V[1] - V[0]) * U, H = c.height = (V[3] - V[2]) * U, g = c.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false }), q = g.createProgram(), sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); g.attachShader(q, o); };
    sh(g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'); sh(g.FRAGMENT_SHADER, fs); g.linkProgram(q); if (!g.getProgramParameter(q, g.LINK_STATUS)) throw new Error('link ' + g.getProgramInfoLog(q)); g.useProgram(q); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.viewport(0, 0, W, H); g.uniform2f(g.getUniformLocation(q, 'R'), W, H); g.uniform4f(g.getUniformLocation(q, 'V'), ...V); g.enable(g.SCISSOR_TEST);
    for (let y = 0; y < H; y += 80) { g.scissor(0, y, W, 80); g.drawArrays(g.TRIANGLES, 0, 3); g.finish(); } if (g.isContextLost()) throw new Error('lost'); return c.toDataURL('image/png'); }, [FS, V]);
  fs.writeFileSync(O + '/hand.png', Buffer.from(u.split(',')[1], 'base64')); await b.close(); })().catch(e => { console.log(String(e).slice(0, 1500)); process.exit(1); });
