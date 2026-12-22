/* small SDF ray marcher that bakes posed creatures into sprite sheets */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <omp.h>
typedef struct{float x,y,z;}V;typedef struct{V a,b,c;}M;/* columns */typedef struct{V p;M R;}F;
#define PI 3.14159265f
static V v(float x,float y,float z){V r={x,y,z};return r;}
static V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);}static V sub(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);}
static V mul(V a,float s){return v(a.x*s,a.y*s,a.z*s);}static float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static V cross(V a,V b){return v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static float len(V a){return sqrtf(dot(a,a));}static V nrm(V a){float l=len(a);return l>1e-9f?mul(a,1/l):v(0,1,0);}
static V mx(M m,V p){return add(add(mul(m.a,p.x),mul(m.b,p.y)),mul(m.c,p.z));}
static V mt(M m,V p){return v(dot(m.a,p),dot(m.b,p),dot(m.c,p));}
static M mm(M p,M q){M r={mx(p,q.a),mx(p,q.b),mx(p,q.c)};return r;}
static M I3(){M r={{1,0,0},{0,1,0},{0,0,1}};return r;}
static M rx(float t){float c=cosf(t),s=sinf(t);M r={{1,0,0},{0,c,s},{0,-s,c}};return r;}
static M ry(float t){float c=cosf(t),s=sinf(t);M r={{c,0,-s},{0,1,0},{s,0,c}};return r;}
static M rz(float t){float c=cosf(t),s=sinf(t);M r={{c,s,0},{-s,c,0},{0,0,1}};return r;}
static F fr(V p,M R){F f={p,R};return f;}
static V at(F f,V o){return add(f.p,mx(f.R,o));}
static F ch(F f,V o,M R){return fr(at(f,o),mm(f.R,R));}
static float cl(float x,float a,float b){return x<a?a:x>b?b:x;}
static float mixf(float a,float b,float t){return a+(b-a)*t;}
static float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);}
/* materials */
enum{P_NONE,P_FUR,P_SPOT,P_STRIPE,P_SCALE,P_CLOTH,P_METAL,P_WOOD,P_STONE,P_FEATH,P_GLOW,P_SKIN,P_BONE,P_LEAF};
typedef struct{V c,d;int pat;float sc,spec,gloss;}Mat;
static Mat MT[64];static int nM;
static V hexc(unsigned h){float r=((h>>16)&255)/255.f,g=((h>>8)&255)/255.f,b=(h&255)/255.f;return v(powf(r,2.2f),powf(g,2.2f),powf(b,2.2f));}
static int mat(unsigned c,unsigned d,int pat,float sc,float spec,float gloss){Mat m={hexc(c),hexc(d),pat,sc,spec,gloss};MT[nM]=m;return nM++;}
/* primitives */
enum{CAP,ELL,BOX,TOR};
typedef struct{int t,m;V a,b,h;M R;float r1,r2,k,L,br;V bc;}Pr;
typedef struct{Pr p[220];int n;}Sc;
static __thread Sc *SC;
static void pushp(Pr q){if(SC->n<220)SC->p[SC->n++]=q;}
static void cap(V a,V b,float r1,float r2,int m,float k){Pr q;memset(&q,0,sizeof q);q.t=CAP;q.m=m;q.a=a;q.b=b;q.r1=r1;q.r2=r2;q.k=k;V d=sub(b,a);q.L=len(d);V y=q.L>1e-6f?mul(d,1/q.L):v(0,1,0);V x=nrm(cross(fabsf(y.x)<.8f?v(1,0,0):v(0,0,1),y));q.R.b=y;q.R.a=x;q.R.c=cross(x,y);q.bc=mul(add(a,b),.5f);q.br=q.L/2+fmaxf(r1,r2)+k*.5f;pushp(q);}
static void ell(F f,V h,int m,float k){Pr q;memset(&q,0,sizeof q);q.t=ELL;q.m=m;q.a=f.p;q.R=f.R;q.h=h;q.k=k;q.bc=f.p;q.br=fmaxf(h.x,fmaxf(h.y,h.z))+k*.5f;pushp(q);}
static void box(F f,V h,float r,int m,float k){Pr q;memset(&q,0,sizeof q);q.t=BOX;q.m=m;q.a=f.p;q.R=f.R;q.h=h;q.r1=r;q.k=k;q.bc=f.p;q.br=len(h)+r+k*.5f;pushp(q);}
static void tor(F f,float R,float r,int m,float k){Pr q;memset(&q,0,sizeof q);q.t=TOR;q.m=m;q.a=f.p;q.R=f.R;q.r1=R;q.r2=r;q.k=k;q.bc=f.p;q.br=R+r+k*.5f;pushp(q);}
static V loc(const Pr*q,V p){return mt(q->R,sub(p,q->a));}
static float sd(const Pr*q,V p){
  if(q->t==CAP){V l=sub(p,q->a),d=sub(q->b,q->a);float h=q->L>1e-6f?cl(dot(l,d)/(q->L*q->L),0,1):0;return len(sub(l,mul(d,h)))-mixf(q->r1,q->r2,h);}
  V l=loc(q,p);
  if(q->t==ELL){V a=v(l.x/q->h.x,l.y/q->h.y,l.z/q->h.z),b=v(a.x/q->h.x,a.y/q->h.y,a.z/q->h.z);float k0=len(a),k1=len(b);return k1>1e-6f?k0*(k0-1)/k1:-fminf(q->h.x,fminf(q->h.y,q->h.z));}
  if(q->t==BOX){V e=v(fabsf(l.x)-q->h.x,fabsf(l.y)-q->h.y,fabsf(l.z)-q->h.z);V o=v(fmaxf(e.x,0),fmaxf(e.y,0),fmaxf(e.z,0));return len(o)+fminf(fmaxf(e.x,fmaxf(e.y,e.z)),0)-q->r1;}
  float a=sqrtf(l.x*l.x+l.z*l.z)-q->r1;return sqrtf(a*a+l.y*l.y)-q->r2;}
static float map(const Sc*s,const short*c,int n,V p,int*bi){float d=1e3;int b=-1;float bd=1e3;for(int i=0;i<n;i++){const Pr*q=&s->p[c[i]];float e=sd(q,p);if(e<bd){bd=e;b=c[i];}if(q->k>0&&d<900){float h=cl(.5f+.5f*(d-e)/q->k,0,1);d=mixf(d,e,h)-q->k*h*(1-h);}else d=fminf(d,e);}if(bi)*bi=b;return d;}
/* noise */
static float hs(int x,int y,int z){unsigned h=(unsigned)x*374761393u+(unsigned)y*668265263u+(unsigned)z*2147483647u;h=(h^(h>>13))*1274126177u;return((h^(h>>16))&0xffffff)/16777215.f;}
static float vn(V p){int x=floorf(p.x),y=floorf(p.y),z=floorf(p.z);float fx=p.x-x,fy=p.y-y,fz=p.z-z;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);fz=fz*fz*(3-2*fz);
  #define L_(a,b,t) ((a)+((b)-(a))*(t))
  return L_(L_(L_(hs(x,y,z),hs(x+1,y,z),fx),L_(hs(x,y+1,z),hs(x+1,y+1,z),fx),fy),L_(L_(hs(x,y,z+1),hs(x+1,y,z+1),fx),L_(hs(x,y+1,z+1),hs(x+1,y+1,z+1),fx),fy),fz);}
static float fbm(V p){return vn(p)*.55f+vn(mul(p,2.1f))*.3f+vn(mul(p,4.3f))*.15f;}
static V cmix(V a,V b,float t){return v(mixf(a.x,b.x,t),mixf(a.y,b.y,t),mixf(a.z,b.z,t));}
/* colour of a material at a local point; *bmp = small height for the normal */
static float hgt(const Mat*m,V l){float s=m->sc;switch(m->pat){
  case P_FUR:return fbm(v(l.x*s*3,l.y*s*.8f,l.z*s*3))*.9f;case P_SPOT:return fbm(v(l.x*s*3,l.y*s*2,l.z*s*3))*.5f;case P_STRIPE:return fbm(mul(l,s*3))*.4f;
  case P_SCALE:{float a=sinf(l.x*s*9+(((int)floorf(l.y*s*3))&1)*1.57f)*sinf(l.y*s*9.42f);return a*.5f;}
  case P_CLOTH:return fbm(v(l.x*s,l.y*s*.35f,l.z*s))*1.1f;case P_WOOD:return fbm(v(l.x*s*4,l.y*s*.5f,l.z*s*4));case P_STONE:return fbm(mul(l,s))*1.6f;case P_FEATH:return fabsf(sinf(l.y*s*7+l.x*s*2))*.8f;case P_LEAF:return fbm(mul(l,s))*.9f;case P_BONE:return fbm(mul(l,s))*.6f;default:return fbm(mul(l,s*2))*.25f;}}
static V colr(const Mat*m,V l){float s=m->sc,n=fbm(mul(l,s*1.7f)),t=0;switch(m->pat){
  case P_FUR:t=ss(.35f,.7f,fbm(v(l.x*s*4,l.y*s,l.z*s*4)));break;
  case P_SPOT:{V q=mul(l,s);int X=floorf(q.x),Y=floorf(q.y),Z=floorf(q.z);float bd=9;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){V o=v(X+a+hs(X+a,Y+b,Z+c),Y+b+hs(Y+b,Z+c,X+a),Z+c+hs(Z+c,X+a,Y+b));float d=len(sub(o,q));if(d<bd)bd=d;}t=ss(.44f,.36f,bd)*(1-.55f*ss(.2f,.1f,bd));break;}
  case P_STRIPE:t=ss(.1f,.45f,sinf(l.y*s*6+fbm(mul(l,s*2))*3));break;
  case P_SCALE:t=ss(-.2f,.8f,sinf(l.x*s*9)*sinf(l.y*s*9.42f))*.6f+n*.3f;break;
  case P_CLOTH:t=ss(.3f,.75f,fbm(v(l.x*s,l.y*s*.35f,l.z*s)));break;
  case P_WOOD:t=ss(.3f,.7f,fbm(v(l.x*s*5,l.y*s*.6f,l.z*s*5)));break;
  case P_STONE:t=ss(.35f,.7f,fbm(mul(l,s)));break;
  case P_FEATH:t=ss(.2f,.9f,fabsf(sinf(l.y*s*7+l.x*s*2)));break;
  case P_LEAF:t=ss(.3f,.7f,n);break;case P_GLOW:t=0;break;default:t=ss(.35f,.8f,n)*.6f;}
  return cmix(m->c,m->d,t);}
typedef void(*PoseFn)(int kind,int anim,float t);
/* render one frame: size S, px per unit pu, feet row fy (pixels from the top) */
static void frame(PoseFn fn,int kind,int anim,float t,float yaw,int S,float pu,float fy,unsigned char*out,int stride){
  Sc s;s.n=0;SC=&s;fn(kind,anim,t);const float p=25*PI/180,cp=cosf(p),sp=sinf(p);M Y=ry(yaw);
  for(int i=0;i<s.n;i++){Pr*q=&s.p[i];q->a=mx(Y,q->a);q->b=mx(Y,q->b);q->bc=mx(Y,q->bc);q->R=mm(Y,q->R);}
  const V X=v(1,0,0),U=v(0,cp,-sp),D=v(0,sp,cp),Lk=nrm(v(-.55f,1.0f,.62f)),Lf=nrm(v(.8f,.25f,.5f));
  const int A=3;float*acc=calloc(S*S*4,4);
  for(int py=0;py<S;py++)for(int px=0;px<S;px++)for(int k=0;k<A*A;k++){
    float sx=(px+(k%A+.5f)/A-S*.5f)/pu,sy=(fy-(py+(k/A+.5f)/A))/pu;V o=add(mul(X,sx),mul(U,sy));
    short c[220];int n=0;for(int i=0;i<s.n;i++){V e=sub(s.p[i].bc,o);float a=dot(e,X),b=dot(e,U);if(a*a+b*b<(s.p[i].br+.03f)*(s.p[i].br+.03f))c[n++]=i;}
    if(!n)continue;float z=4,d;int hit=0,bi=-1;for(int i=0;i<90&&z>-4;i++){d=map(&s,c,n,add(o,mul(D,z)),&bi);if(d<.0025f){hit=1;break;}z-=fmaxf(d*.9f,.0015f);}if(!hit)continue;
    V P=add(o,mul(D,z));const float e=.004f;V N=nrm(v(map(&s,c,n,add(P,v(e,0,0)),0)-map(&s,c,n,sub(P,v(e,0,0)),0),map(&s,c,n,add(P,v(0,e,0)),0)-map(&s,c,n,sub(P,v(0,e,0)),0),map(&s,c,n,add(P,v(0,0,e)),0)-map(&s,c,n,sub(P,v(0,0,e)),0)));
    const Pr*q=&s.p[bi];const Mat*m=&MT[q->m];V l=loc(q,P);
    {float b=.02f,h0=hgt(m,l),am=m->pat==P_GLOW||m->pat==P_METAL?.05f:.35f;V gx=v(hgt(m,add(l,v(b,0,0)))-h0,hgt(m,add(l,v(0,b,0)))-h0,hgt(m,add(l,v(0,0,b)))-h0);N=nrm(sub(N,mul(mx(q->R,gx),am)));}
    V col=colr(m,l);
    short all[220];int na=0;for(int i=0;i<s.n;i++)all[na++]=i;
    /* soft shadow and ambient occlusion */
    float sh=1,h=.04f;for(int i=0;i<16&&h<2.2f;i++){float dd=map(&s,all,na,add(P,add(mul(N,.015f),mul(Lk,h))),0);sh=fminf(sh,9*dd/h);if(sh<.01f){sh=0;break;}h+=cl(dd,.03f,.25f);}sh=cl(sh,0,1);
    float ao=0,w=1;for(int i=1;i<=4;i++){float r=.045f*i;ao+=(r-map(&s,all,na,add(P,mul(N,r)),0))*w;w*=.7f;}ao=cl(1-ao*2.6f,.25f,1);
    if(m->pat==P_GLOW){float g=.75f+.5f*fmaxf(0,dot(N,D));acc[(py*S+px)*4]+=col.x*g*1.5f;acc[(py*S+px)*4+1]+=col.y*g*1.5f;acc[(py*S+px)*4+2]+=col.z*g*1.5f;acc[(py*S+px)*4+3]+=1;continue;}
    float nl=fmaxf(0,dot(N,Lk))*sh,nf=fmaxf(0,dot(N,Lf)),sky=.5f+.5f*N.y,rim=powf(1-fmaxf(0,dot(N,D)),3);
    V H=nrm(add(Lk,D));float spc=powf(fmaxf(0,dot(N,H)),m->gloss)*m->spec*sh;
    V li=add(add(mul(v(2.35f,2.2f,1.95f),nl),mul(v(.42f,.5f,.72f),sky*ao)),mul(v(.35f,.38f,.5f),nf*ao));
    V r=v(col.x*li.x,col.y*li.y,col.z*li.z);if(m->pat==P_METAL){float en=ss(-.1f,.9f,N.y*.7f+N.x*.3f+.25f*sinf(N.x*6));r=add(mul(r,.55f),mul(col,en*1.5f*ao));r=add(r,mul(cmix(col,v(1,1,1),.6f),spc));}else r=add(r,mul(v(1,.96f,.9f),spc));
    r=add(r,mul(v(.5f,.55f,.7f),rim*.28f*ao));
    acc[(py*S+px)*4]+=r.x;acc[(py*S+px)*4+1]+=r.y;acc[(py*S+px)*4+2]+=r.z;acc[(py*S+px)*4+3]+=1;}
  for(int y=0;y<S;y++)for(int x=0;x<S;x++){float*a=acc+(y*S+x)*4;unsigned char*q=out+y*stride+x*4;if(a[3]<=0){q[0]=q[1]=q[2]=q[3]=0;continue;}for(int c=0;c<3;c++){float f=a[c]/a[3];f=f*(1+f*.12f)/(1+f*.55f);f=powf(cl(f*1.12f,0,1),1/2.2f);q[c]=(unsigned char)(f*255+.5f);}q[3]=(unsigned char)(a[3]/(A*A)*255+.5f);}
  free(acc);}
static void sheet(PoseFn fn,int kind,int anim,int ND,int NF,int S,float pu,float fy,const char*path){
  int W=S*NF,H=S*ND,st=W*4;unsigned char*b=calloc(st*H,1);
  #pragma omp parallel for schedule(dynamic,1)
  for(int i=0;i<ND*NF;i++){int r=i/NF,f=i%NF;frame(fn,kind,anim,anim==0?(f==8?-1:f/8.f):f/(float)(NF-1),r*2*PI/ND,S,pu,fy,b+r*S*st+f*S*4,st);}
  FILE*o=fopen(path,"wb");int hd[2]={W,H};fwrite(hd,4,2,o);fwrite(b,1,st*H,o);fclose(o);free(b);}
