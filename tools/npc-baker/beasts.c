#include "core.h"
enum{K_RAM,K_STL,K_HLB,K_GND,K_EGL,K_VLT,K_SCP,K_COB,K_RDD,K_CRC,K_MKY,K_DJN,K_CNB,K_CBP,K_CPR,K_JAG,K_VIN,K_STG,K_EXE,K_CMD,K_IDL,K_N};
static const char*NM[]={"ram","stalker","halberd","grenadier","eagle","vulture","scorpion","cobra","raider","croc","monkey","djinn","cannibal","blowpipe","priest","jaguar","vine","sentinel","executioner","commander","idol"};
static int mm_[24];
#define M_(i) mm_[i]
/* ---------------- humanoid ---------------- */
typedef struct{float leg,arm,tor,hip,sh,head,limb,chest,belly,hunch;int skin,top,pants,boot,glove;}HP;
typedef struct{V root;float lean,twist,roll,hp,hy;float lp[2],lk[2],lo[2];float ap[2],ao[2],ae[2],tw[2];M body;}HS;
typedef struct{F hips,chest,neck,head,hand[2],fore[2],foot[2],shin[2],sho[2];}HJ;
static HS hstand(){HS s;memset(&s,0,sizeof s);s.body=I3();s.lo[0]=s.lo[1]=.12f;s.ao[0]=s.ao[1]=.22f;s.ae[0]=s.ae[1]=.35f;return s;}
static HS hwalk(float t,float A){HS s=hstand();if(t<0){s.ap[0]=.05f;s.ap[1]=.05f;return s;}float f=t*2*PI;for(int i=0;i<2;i++){float q=f+i*PI;s.lp[i]=A*sinf(q);s.lk[i]=.12f+1.0f*A*fmaxf(0,cosf(q));s.ap[i]=-A*.75f*sinf(q);s.ae[i]=.45f+.25f*fmaxf(0,-sinf(q));}s.twist=.14f*sinf(f);s.lean=.09f;s.root.y=.025f*fabsf(cosf(f))-.03f;s.roll=.03f*sinf(f);return s;}
static void hdeath(HS*s,float t){float k=ss(0,.75f,t);s->body=rx(-1.45f*k*k*(1.0f));s->root.y=-.02f*k;s->root.z=.25f*k;for(int i=0;i<2;i++){s->ap[i]=mixf(s->ap[i],i?.5f:.9f,k);s->ao[i]=mixf(s->ao[i],1.25f,k);s->ae[i]=mixf(s->ae[i],.4f,k);s->lp[i]=mixf(s->lp[i],i?.5f:.1f,k);s->lk[i]=mixf(s->lk[i],i?.9f:.2f,k);}s->hp=-.3f*k;}
static HJ human(HP h,HS s){HJ j;float L=h.leg/2,drop=0;float lo=1e9;
  /* keep the lower foot on the ground */
  for(int i=0;i<2;i++){float y=L*cosf(s.lp[i])+L*cosf(s.lp[i]-s.lk[i]);if(-y<lo)lo=-y;}drop=-lo;
  float fall=s.body.b.y;F root=fr(v(s.root.x,0,s.root.z),I3());float hy=(drop+.09f)*cl(fall*1.05f,0,1)+.17f*(1-cl(fall*1.05f,0,1));
  root.p.y=hy+s.root.y;root.R=s.body;j.hips=ch(root,v(0,0,0),rz(s.roll));
  F sp=ch(j.hips,v(0,.04f,0),mm(rx(s.lean+h.hunch*.5f),ry(s.twist)));j.chest=ch(sp,v(0,h.tor*.62f,0),rx(h.hunch*.5f));
  j.neck=ch(j.chest,v(0,h.tor*.38f,.0f),rx(-s.lean*.6f-h.hunch*.8f));j.head=ch(j.neck,v(0,h.head*1.02f,h.head*.12f),mm(ry(-s.twist*.8f+s.hy),rx(s.hp)));
  /* torso */
  cap(at(j.hips,v(-h.hip*.45f,0,0)),at(j.hips,v(h.hip*.45f,0,0)),h.hip*.72f,h.hip*.72f,h.pants,.05f);
  ell(ch(j.hips,v(0,h.tor*.3f,h.belly*.25f),I3()),v(h.hip*.95f+h.belly*.6f,h.tor*.36f,h.hip*.7f+h.belly),h.top,.07f);
  ell(ch(j.chest,v(0,.01f,0),I3()),v(h.chest,h.tor*.4f,h.chest*.68f),h.top,.07f);
  cap(at(j.chest,v(-h.sh*.8f,h.tor*.24f,0)),at(j.chest,v(h.sh*.8f,h.tor*.24f,0)),h.limb*1.15f,h.limb*1.15f,h.top,.06f);
  cap(at(j.neck,v(0,-.04f,0)),j.head.p,h.head*.42f,h.head*.4f,h.skin,.03f);
  for(int i=0;i<2;i++){float g=i?1:-1;
    F a=ch(j.chest,v(g*h.sh,h.tor*.25f,0),mm(rz(g*s.ao[i]),mm(rx(-s.ap[i]),ry(-g*s.tw[i]))));j.sho[i]=a;F e=ch(a,v(0,-h.arm*.5f,0),rx(-s.ae[i]));j.fore[i]=e;F w=ch(e,v(0,-h.arm*.5f,0),I3());j.hand[i]=w;
    cap(a.p,e.p,h.limb,h.limb*.8f,h.top,.03f);cap(e.p,w.p,h.limb*.8f,h.limb*.62f,h.glove,.02f);ell(ch(w,v(0,-.03f,0),I3()),v(h.limb*.72f,h.limb*.85f,h.limb*.8f),h.skin,.02f);
    F l=ch(j.hips,v(g*h.hip*.55f,-.02f,0),mm(rz(g*s.lo[i]*.7f),rx(-s.lp[i])));F k=ch(l,v(0,-L,0),rx(s.lk[i]));F f=ch(k,v(0,-L,0),rx(s.lp[i]-s.lk[i]));j.shin[i]=k;j.foot[i]=f;
    cap(l.p,k.p,h.limb*1.35f,h.limb*1.0f,h.pants,.05f);cap(k.p,f.p,h.limb*.98f,h.limb*.72f,h.boot,.03f);cap(at(f,v(0,-.02f,-.03f)),at(f,v(0,-.045f,h.limb*1.9f)),h.limb*.7f,h.limb*.55f,h.boot,.03f);}
  return j;}
static void face(F h,float r,int skin,int eye,int brow){/* head with nose, brow and eyes */
  ell(h,v(r*.86f,r*1.05f,r*.92f),skin,.02f);ell(ch(h,v(0,-r*.55f,r*.22f),I3()),v(r*.6f,r*.5f,r*.62f),skin,.05f);
  ell(ch(h,v(0,-r*.12f,r*.92f),I3()),v(r*.16f,r*.24f,r*.24f),skin,.03f);
  for(int g=-1;g<2;g+=2){ell(ch(h,v(g*r*.36f,r*.1f,r*.76f),I3()),v(r*.17f,r*.12f,r*.14f),eye,0);cap(at(h,v(g*r*.14f,r*.27f,r*.9f)),at(h,v(g*r*.58f,r*.33f,r*.68f)),r*.09f,r*.07f,brow,.02f);ell(ch(h,v(g*r*.88f,-r*.05f,0),I3()),v(r*.12f,r*.25f,r*.18f),skin,.02f);}}
static void pole(F w,float back,float fwd,float r,int m){cap(at(w,v(0,-.03f,-back)),at(w,v(0,-.03f,fwd)),r,r,m,0);}
/* attack timing: wind up over frames 0-4, strike 5-7 */
static float wnd(float t){return ss(0,.55f,t)*(1-ss(.6f,.74f,t));}static float stk(float t){return ss(.58f,.76f,t);}
/* ---------------- four-legged ---------------- */
typedef struct{float len,hgt,rf,rb,neck,headr,leg,limb;int fur,bel,leg_,claw;}QP;
typedef struct{F body,chest,neck,head,rump;V paw[4];}QJ;
static QJ quad(QP q,int anim,float t,float crouch,float stretch,float nod,M body,float sink){QJ j;float f=t<0?0:t*2*PI,mv=(anim==0&&t>=0)?1:0;float bob=mv*.025f*sinf(f*2);float hy=q.leg+q.rf*.3f-crouch;
  F b=fr(v(0,hy+bob-sink,0),body);j.body=b;float hl=q.len/2;F fc=ch(b,v(0,.02f+stretch*.05f,hl),rx(-stretch*.25f+mv*.05f*sinf(f))),rc=ch(b,v(0,0,-hl),rx(stretch*.2f-mv*.05f*sinf(f)));j.chest=fc;j.rump=rc;
  cap(fc.p,rc.p,q.rf,q.rb,q.fur,.08f);ell(fc,v(q.rf*1.02f,q.rf*1.12f,q.rf*1.15f),q.fur,.08f);ell(rc,v(q.rb*1.05f,q.rb*1.1f,q.rb*1.2f),q.fur,.08f);cap(at(fc,v(0,-q.rf*.45f,0)),at(rc,v(0,-q.rb*.3f,0)),q.rf*.72f,q.rb*.6f,q.bel,.06f);
  j.neck=ch(fc,v(0,q.rf*.35f,q.rf*.6f),rx(-.75f+nod));F hd=ch(j.neck,v(0,0,q.neck),rx(.75f-nod*.4f+stretch*.15f));j.head=hd;cap(j.neck.p,hd.p,q.rf*.72f,q.headr*.9f,q.fur,.08f);
  const float ph[4]={0,.5f,.55f,.05f};
  for(int i=0;i<4;i++){float g=i&1?1:-1;int fr_=i<2;F o=fr_?fc:rc;float a=mv?sinf(f+ph[i]*2*PI):0,lf=mv?fmaxf(0,cosf(f+ph[i]*2*PI)):0;V hip=at(o,v(g*(fr_?q.rf:q.rb)*.62f,-.03f,fr_?.02f:-.02f));
    V paw=v(hip.x+g*.02f,.05f+lf*.13f,hip.z+a*.24f+(fr_?.03f:-.02f));if(anim==1&&fr_){paw.z+=stretch*.4f;paw.y+=stretch*.35f;}if(anim==1&&!fr_)paw.z-=stretch*.2f;
    if(body.b.y<.9f){paw=at(o,v(g*(q.rf*.6f),-q.leg*.75f,fr_?.12f:-.1f));if(paw.y<.05f)paw.y=.05f;}
    V mid=mul(add(hip,paw),.5f);mid.z+=(fr_?-.07f:.1f);mid.y+=.03f;
    cap(hip,mid,q.limb*(fr_?1.35f:1.7f),q.limb,q.fur,.06f);cap(mid,paw,q.limb*.95f,q.limb*.72f,q.leg_,.03f);cap(add(paw,v(0,-.01f,-.02f)),add(paw,v(0,-.02f,q.limb*1.1f)),q.limb*.85f,q.limb*.75f,q.claw,.02f);j.paw[i]=paw;}
  return j;}
static M fallside(float t){return rz(1.35f*ss(0,.7f,t));}
static void horn(F h,float g,int m){V p=at(h,v(g*.07f,.1f,-.02f));for(int i=0;i<9;i++){float a=i/8.f*5.0f,r=.155f-.006f*i;V n=at(h,v(g*(.1f+.03f*i*.55f),.08f+r*sinf(a+1.1f)*.95f-.03f,-.1f+-r*cosf(a+1.1f)*-1.f*.95f-.02f));if(i)cap(p,n,.062f-.005f*(i-1),.062f-.005f*i,m,.01f);p=n;}}
/* ---------------- creatures ---------------- */
static void initm(int k){nM=0;for(int i=0;i<24;i++)mm_[i]=0;
  #define A(i,c,d,p,s,sp,g) mm_[i]=mat(c,d,p,s,sp,g)
  A(0,0x140f0c,0x241c16,P_NONE,3,.6f,40);/* 0 dark (eyes) */A(1,0x6b4a2a,0x3f2914,P_WOOD,9,.1f,12);/* 1 wood */A(2,0xb9c0cc,0x7c8492,P_METAL,6,.9f,36);/* 2 steel */A(3,0xd9a52e,0x9a6a14,P_METAL,6,.9f,30);/* 3 gold */A(4,0xe9dfc4,0xb7a67e,P_BONE,10,.3f,20);/* 4 bone */
  switch(k){
  case K_RAM:A(5,0xd8d0c0,0x8f8270,P_FUR,9,.05f,8);A(6,0xefe9dc,0xb8ac98,P_FUR,9,.05f,8);A(7,0x5a4a3c,0x3c3026,P_FUR,10,.05f,8);A(8,0xa58a60,0x5e4a2e,P_SCALE,5,.25f,16);A(9,0x2a221c,0x14100c,P_NONE,4,.3f,20);A(10,0xffb020,0xffb020,P_GLOW,1,0,1);break;
  case K_STL:A(5,0xeef2f8,0x59626e,P_SPOT,11,.08f,10);A(6,0xffffff,0xd3dae4,P_FUR,9,.05f,8);A(7,0xe4e9f0,0x6c7683,P_SPOT,13,.05f,8);A(8,0xc9d0da,0x9aa3b0,P_FUR,9,.05f,8);A(9,0x3a2a30,0x20161a,P_NONE,4,.4f,30);A(10,0x6fe0ff,0x6fe0ff,P_GLOW,1,0,1);break;
  case K_JAG:A(5,0xe0962e,0x2a160a,P_SPOT,11,.1f,12);A(6,0xf3e2c0,0xd8b880,P_FUR,9,.05f,8);A(7,0xd88a28,0x2a160a,P_SPOT,14,.08f,10);A(8,0xc97c22,0x8a4e12,P_FUR,9,.05f,8);A(9,0x3a1e18,0x20100c,P_NONE,4,.4f,30);A(10,0xb8ff3a,0xb8ff3a,P_GLOW,1,0,1);break;
  case K_HLB:A(5,0xd7a07a,0xb07a56,P_SKIN,8,.15f,14);A(6,0x2c303c,0x171a22,P_CLOTH,12,.08f,8);A(7,0x3c4354,0x20242f,P_METAL,6,.8f,30);A(8,0x6a1f3a,0x3c0f20,P_CLOTH,11,.08f,8);A(9,0x241a14,0x140e0a,P_CLOTH,10,.25f,16);A(10,0xff5a3a,0xff5a3a,P_GLOW,1,0,1);break;
  case K_GND:A(5,0xd7a07a,0xb07a56,P_SKIN,8,.15f,14);A(6,0x7a3a1e,0x4a2010,P_CLOTH,12,.12f,10);A(7,0x3a2a1c,0x1e150e,P_CLOTH,10,.3f,18);A(8,0x2a2c33,0x15161a,P_NONE,5,.8f,34);A(9,0x8a6a40,0x5a4224,P_CLOTH,10,.1f,8);A(10,0xffa030,0xffa030,P_GLOW,1,0,1);A(11,0xc8a070,0x8a6a44,P_FUR,10,.05f,8);break;
  case K_EGL:A(5,0x5a3c22,0x2e1c0e,P_FEATH,6,.08f,10);A(6,0xf4efe4,0xcfc6b4,P_FUR,9,.05f,8);A(7,0x7a5432,0x3a2412,P_FEATH,7,.06f,8);A(8,0xf0a81e,0xb87408,P_NONE,5,.4f,24);break;
  case K_VLT:A(5,0x3a302c,0x1a1412,P_FEATH,6,.08f,10);A(6,0xd8867a,0x9a4a44,P_SKIN,9,.2f,14);A(7,0x5a4c44,0x241c18,P_FEATH,7,.06f,8);A(8,0xd8c49a,0x8a7450,P_NONE,5,.4f,24);A(9,0xe8e0d0,0xb0a490,P_FUR,12,.05f,8);break;
  case K_SCP:A(5,0xc98a34,0x7a4a14,P_SCALE,4,.6f,26);A(6,0xe2b05a,0x9a6a24,P_SCALE,5,.5f,22);A(7,0x5a2a10,0x2e1206,P_NONE,5,.7f,30);A(8,0xff3a2a,0xff3a2a,P_GLOW,1,0,1);break;
  case K_COB:A(5,0xcaa05a,0x6a4420,P_SCALE,6,.4f,22);A(6,0xf0dcae,0xc8a870,P_SCALE,5,.3f,18);A(7,0xb07a34,0x3a2010,P_STRIPE,5,.35f,20);A(8,0xffd020,0xffd020,P_GLOW,1,0,1);A(9,0xd0324a,0x8a1a2a,P_NONE,5,.3f,20);break;
  case K_RDD:A(5,0xa5714a,0x7a4c2c,P_SKIN,8,.15f,14);A(6,0xe4d2a4,0xb89a64,P_CLOTH,11,.05f,8);A(7,0x9a2f24,0x5e1812,P_CLOTH,11,.06f,8);A(8,0x4a3220,0x2a1a0e,P_CLOTH,10,.2f,14);A(9,0x1f4f5a,0x10303a,P_CLOTH,11,.06f,8);break;
  case K_CRC:A(5,0x566b34,0x26331a,P_SCALE,5,.45f,22);A(6,0xc9c08a,0x8f8656,P_SCALE,4,.3f,18);A(7,0x3c4c26,0x1c2612,P_SCALE,4,.4f,20);A(8,0xffd84a,0xffd84a,P_GLOW,1,0,1);A(9,0x9a3a44,0x5a1c24,P_NONE,4,.4f,24);break;
  case K_MKY:A(5,0x7a4a26,0x42240f,P_FUR,10,.06f,8);A(6,0xe2b48a,0xb88458,P_SKIN,8,.15f,14);A(7,0xc89a5a,0x8a6230,P_FUR,10,.05f,8);A(8,0xffe070,0xffe070,P_GLOW,1,0,1);A(9,0xb03050,0x701830,P_CLOTH,10,.08f,8);break;
  case K_DJN:A(5,0x3a8ec8,0x1c4a86,P_SKIN,6,.5f,26);A(6,0x7fd8ff,0x3a90d8,P_STONE,5,.3f,18);A(7,0xb8ecff,0x58b0e8,P_STONE,6,.2f,14);A(8,0xfff2a0,0xfff2a0,P_GLOW,1,0,1);A(9,0x5a2a8a,0x341458,P_CLOTH,10,.1f,8);break;
  case K_CNB:case K_CBP:case K_CPR:A(5,0x5f8a52,0x35583a,P_SKIN,8,.3f,18);A(6,0xb58a48,0x6e4c20,P_LEAF,14,.05f,8);A(7,0xd8c8a0,0xa08a5a,P_WOOD,8,.15f,12);A(8,0xc02a1e,0x7a140e,P_FEATH,9,.05f,8);A(9,0xf2ead6,0xf2ead6,P_NONE,5,.1f,10);A(10,0xffe04a,0xffe04a,P_GLOW,1,0,1);A(11,0x1f8a7a,0x0f4a44,P_FEATH,9,.06f,8);A(12,0x7aff5a,0x7aff5a,P_GLOW,1,0,1);A(13,0x4a2a1a,0x2a140a,P_SKIN,8,.2f,16);break;
  case K_VIN:A(5,0x4a7a26,0x1e3c10,P_LEAF,9,.2f,16);A(6,0xc8326a,0x7a1440,P_SPOT,9,.45f,24);A(7,0x7ab83a,0x3a6a1a,P_LEAF,8,.2f,16);A(8,0xf2f0d0,0xc8c090,P_BONE,8,.4f,24);A(9,0x5a1030,0x30061a,P_NONE,5,.5f,24);A(10,0x9aff5a,0x9aff5a,P_GLOW,1,0,1);break;
  case K_STG:A(5,0x8a8672,0x565240,P_STONE,8,.08f,8);A(6,0x9c9880,0x66624c,P_STONE,9,.08f,8);A(7,0x4f7a34,0x2c4a1c,P_LEAF,11,.05f,8);A(8,0x4affd0,0x4affd0,P_GLOW,1,0,1);A(9,0x6e6a56,0x403c2e,P_STONE,8,.05f,8);break;
  case K_EXE:A(5,0xc89470,0x96664a,P_SKIN,7,.3f,18);A(6,0x2a1214,0x140808,P_CLOTH,10,.12f,10);A(7,0x3a2a20,0x1c140e,P_CLOTH,10,.3f,16);A(8,0x7a1a16,0x3e0a08,P_CLOTH,10,.1f,8);A(9,0x20181a,0x100c0c,P_CLOTH,9,.2f,12);A(10,0xff4a1a,0xff4a1a,P_GLOW,1,0,1);break;
  case K_CMD:A(5,0x32343f,0x191a22,P_METAL,5,1.0f,38);A(6,0x474b5a,0x23252f,P_METAL,6,1.0f,38);A(7,0x5a1470,0x2c0838,P_CLOTH,8,.12f,8);A(8,0xff3050,0xff3050,P_GLOW,1,0,1);A(9,0x15151b,0x0a0a0e,P_CLOTH,10,.2f,12);break;
  case K_IDL:A(5,0xf0b428,0xa8700c,P_METAL,4,1.1f,34);A(6,0xffd450,0xc08a18,P_METAL,5,1.1f,34);A(7,0x20a890,0x0c5a50,P_NONE,6,.9f,40);A(8,0xff4a20,0xff4a20,P_GLOW,1,0,1);A(9,0x8a5a0c,0x4a2e04,P_METAL,6,.7f,26);break;}}
static const HP BASE={.82f,.66f,.56f,.15f,.21f,.15f,.066f,.2f,.02f,0,5,6,6,9,6};
static void skirt(HJ j,float r0,float r1,float len,int m,int n,float sw){for(int i=0;i<n;i++){float a=i*2*PI/n;V o=v(r0*sinf(a),.0f,r0*.8f*cosf(a)),e=v(r1*sinf(a),-len*(.9f+.1f*sinf(i*2.3f)),r1*.85f*cosf(a)+sw*.05f*sinf(a*2));cap(at(j.hips,o),at(j.hips,e),.055f,.035f,m,.02f);}}
static void cape(HJ j,int m,float w,float len,float sway){for(int i=-3;i<=3;i++){V a=at(j.chest,v(i*w/3*.8f,.15f,-.13f)),b=at(j.hips,v(i*w/3*1.1f,-.05f,-.25f-.04f*sinf(i*1.7f))),c=at(j.hips,v(i*w/3*1.35f+sway*.05f,-len,-.32f-.05f*sinf(i*2.1f)-sway*.06f));if(c.y<.05f)c.y=.05f;cap(a,b,.05f,.045f,m,.05f);cap(b,c,.045f,.035f,m,.05f);}}
static void pads(HJ j,HP h,int m,float r,int spike){for(int i=0;i<2;i++){float g=i?1:-1;ell(ch(j.sho[i],v(g*.02f,.03f,0),I3()),v(r,r*.85f,r),m,.01f);if(spike)cap(at(j.sho[i],v(g*.03f,r*.7f,0)),at(j.sho[i],v(g*.1f,r*1.9f,0)),r*.22f,.004f,2,0);}}
static void halberd(F w,int wood,int st){pole(w,.55f,.75f,.022f,wood);F t=ch(w,v(0,-.03f,.72f),I3());box(ch(t,v(0,-.11f,0),I3()),v(.008f,.12f,.09f),.012f,st,0);cap(at(t,v(0,.03f,0)),at(t,v(0,.15f,-.02f)),.025f,.004f,st,0);cap(at(t,v(0,0,.05f)),at(t,v(0,0,.32f)),.03f,.003f,st,0);}
static void sword(F w,float L,float wd,int hilt,int st){cap(at(w,v(0,-.03f,-.1f)),at(w,v(0,-.03f,.08f)),.022f,.022f,1,0);box(ch(w,v(0,-.03f,.09f),I3()),v(.016f,.1f,.018f),.008f,hilt,0);box(ch(w,v(0,-.03f,.1f+L/2),I3()),v(.008f,wd,L/2),.006f,st,0);cap(at(w,v(0,-.03f,.1f+L)),at(w,v(0,-.03f,.18f+L)),wd*.7f,.004f,st,0);}
static void scim(F w,int hilt,int st){cap(at(w,v(0,-.03f,-.09f)),at(w,v(0,-.03f,.06f)),.02f,.02f,hilt,0);V p=at(w,v(0,-.03f,.07f));for(int i=1;i<=6;i++){float u=i/6.f;V n=at(w,v(0,-.03f+.16f*u*u,.07f+.52f*u));cap(p,n,.034f-.002f*i,.034f-.004f*i,st,0);p=n;}}
static void tribal(HJ j,HP h,int k,float t){/* grass skirt, bone necklace, big wooden mask with feathers */
  skirt(j,.13f,.2f,.24f,6,12,0);for(int i=0;i<7;i++){float a=(i-3)*.32f;ell(ch(j.chest,v(.16f*sinf(a),.13f-.05f*cosf(a*1.3f),.14f*cosf(a)),I3()),v(.022f,.032f,.022f),4,0);}
  float r=h.head;F H=j.head;ell(H,v(r*.88f,r,r*.9f),5,.02f);F mk=ch(H,v(0,-.02f,r*.82f),I3());ell(mk,v(r*1.0f,r*1.5f,r*.36f),7,.01f);
  for(int g=-1;g<2;g+=2){ell(ch(mk,v(g*r*.4f,r*.32f,r*.3f),rz(g*.35f)),v(r*.27f,r*.15f,r*.1f),0,0);ell(ch(mk,v(g*r*.4f,r*.32f,r*.38f),I3()),v(r*.08f,r*.08f,r*.06f),10,0);cap(at(mk,v(g*r*.2f,r*.75f,r*.28f)),at(mk,v(g*r*.75f,r*.95f,r*.12f)),r*.08f,r*.05f,8,0);cap(at(mk,v(g*r*.55f,-r*.1f,r*.27f)),at(mk,v(g*r*.62f,-r*.75f,r*.2f)),r*.07f,r*.05f,9,0);}
  box(ch(mk,v(0,-r*.72f,r*.26f),I3()),v(r*.42f,r*.16f,r*.06f),r*.05f,0,0);for(int i=-2;i<=2;i++)box(ch(mk,v(i*r*.18f,-r*.72f+(i&1?r*.07f:-r*.07f),r*.33f),I3()),v(r*.05f,r*.08f,r*.03f),r*.01f,4,0);
  cap(at(mk,v(0,r*.35f,r*.33f)),at(mk,v(0,-r*.25f,r*.42f)),r*.11f,r*.17f,7,.02f);
  int n=k==K_CPR?9:5;float L=k==K_CPR?.36f:.2f;for(int i=0;i<n;i++){float a=(i-(n-1)/2.f)*(k==K_CPR?.3f:.33f);V b=at(H,v(r*.7f*sinf(a),r*.85f,r*.2f)),e=at(H,v((r+L)*sinf(a)*1.0f,r*.75f+L*cosf(a),-.02f));cap(b,mul(add(b,e),.5f),.016f,.036f,i&1?11:8,0);cap(mul(add(b,e),.5f),e,.036f,.012f,i&1?11:8,0);}}
static void pose(int k,int an,float t){float w=an==1?wnd(t):0,s=an==1?stk(t):0,d=an==2?t:0;
  switch(k){
  case K_RAM:{QP q={.46f,0,.23f,.2f,.2f,.12f,.4f,.05f,5,6,7,9};M b=an==2?fallside(t):I3();QJ j=quad(q,an,t,w*.08f,s*.35f,an==1?(.55f*w+.5f*s):0,b,an==2?.38f*ss(0,.7f,t):0);F h=j.head;
    cap(h.p,at(h,v(0,-.09f,.2f)),.105f,.06f,7,.04f);cap(at(h,v(0,-.12f,.23f)),at(h,v(0,-.13f,.25f)),.055f,.05f,9,.02f);cap(at(h,v(0,-.17f,.13f)),at(h,v(0,-.32f,.1f)),.045f,.01f,6,.03f);
    for(int g=-1;g<2;g+=2){horn(h,g,8);ell(ch(h,v(g*.075f,.0f,.1f),I3()),v(.022f,.022f,.022f),10,0);cap(at(h,v(g*.1f,.0f,-.02f)),at(h,v(g*.2f,-.06f,-.03f)),.03f,.015f,7,.01f);}
    for(int i=0;i<5;i++)ell(ch(j.body,v(.05f*((i&1)*2-1),.13f,-.2f+i*.1f),I3()),v(.13f,.12f,.11f),5,.06f);cap(at(j.rump,v(0,.08f,-.2f)),at(j.rump,v(0,-.03f,-.29f)),.04f,.025f,5,.03f);break;}
  case K_STL:case K_JAG:{QP q={.52f,0,.165f,.15f,.15f,.12f,.36f,.052f,5,6,7,8};M b=an==2?fallside(t):rx(-.35f*s);QJ j=quad(q,an,t,w*.14f,s,w*.25f-s*.2f,b,an==2?.33f*ss(0,.7f,t):0);F h=j.head;
    ell(h,v(.125f,.115f,.13f),5,.04f);ell(ch(h,v(0,-.045f,.12f),I3()),v(.07f,.055f,.075f),6,.03f);ell(ch(h,v(0,-.02f,.19f),I3()),v(.025f,.018f,.02f),9,0);
    float jw=w*.5f+s*.9f;cap(at(h,v(0,-.08f,.03f)),at(h,v(0,-.1f-.07f*jw,.13f)),.05f,.035f,6,.02f);if(an==1)for(int g=-1;g<2;g+=2)cap(at(h,v(g*.035f,-.07f,.17f)),at(h,v(g*.033f,-.13f,.17f)),.012f,.003f,4,0);
    for(int g=-1;g<2;g+=2){ell(ch(h,v(g*.055f,.025f,.108f),I3()),v(.021f,.017f,.016f),10,0);cap(at(h,v(g*.085f,.08f,-.01f)),at(h,v(g*.105f,.145f,-.02f)),.04f,.018f,5,.02f);}
    float f=t<0?0:t*2*PI;V p=at(j.rump,v(0,.05f,-.17f));for(int i=1;i<=7;i++){V n=add(p,mx(j.rump.R,v(.04f*sinf(f+i*.6f),i<4?-.035f:.045f,-.085f)));if(n.y<.05f)n.y=.05f;cap(p,n,k==K_STL?.052f:.036f,k==K_STL?.054f:.034f,5,.02f);p=n;}break;}
  case K_HLB:{HP h=BASE;h.glove=7;h.boot=7;HS q=an==0?hwalk(t,.5f):hstand();q.ap[1]=.75f+(an==0?.1f*q.ap[1]:0);q.ae[1]=.8f;q.ap[0]=.5f;q.ae[0]=1.2f;
    if(an==1){q.twist=.95f*w-1.0f*s;q.lean=.05f+.3f*s;q.ap[1]=1.3f;q.ae[1]=.35f;q.ao[1]=.5f;q.ap[0]=1.2f;q.ae[0]=.6f;q.lp[0]=-.3f;q.lk[0]=.3f;q.lp[1]=.45f;q.lk[1]=.45f;}if(an==2)hdeath(&q,d);
    HJ j=human(h,q);pads(j,h,7,.11f,0);ell(ch(j.chest,v(0,.0f,.03f),I3()),v(.195f,.2f,.15f),7,.02f);skirt(j,.13f,.17f,.2f,8,10,0);cape(j,8,.17f,.5f,an==0&&t>=0?sinf(t*6.28f):0);
    F H=j.head;face(H,.13f,5,0,0);ell(ch(H,v(0,.045f,-.01f),I3()),v(.15f,.135f,.155f),7,.01f);box(ch(H,v(0,.05f,.13f),I3()),v(.15f,.012f,.035f),.008f,7,0);cap(at(H,v(0,.16f,0)),at(H,v(0,.24f,-.02f)),.02f,.008f,2,0);cap(at(H,v(0,.2f,-.03f)),at(H,v(0,.1f,-.25f)),.05f,.02f,8,.02f);
    F a=j.hand[1];a.R=mm(j.chest.R,mm(ry(an==1?.2f:-.15f),rx(an==1?-.05f:-1.05f)));halberd(a,1,2);break;}
  case K_GND:{HP h=BASE;h.belly=.07f;h.chest=.21f;h.pants=7;h.glove=5;h.leg=.72f;HS q=an==0?hwalk(t,.5f):hstand();q.ap[1]=.6f;q.ae[1]=1.4f;
    if(an==1){q.ap[1]=.6f+2.3f*w+.9f*s;q.ae[1]=1.4f-.5f*w-1.0f*s;q.ap[0]=.4f+.8f*w;q.lean=-.25f*w+.4f*s;q.twist=-.5f*w+.5f*s;q.lp[0]=.35f*s;q.lk[0]=.3f*s;q.lp[1]=-.25f*s;}if(an==2)hdeath(&q,d);
    HJ j=human(h,q);cap(at(j.chest,v(-.17f,.15f,.09f)),at(j.hips,v(.16f,.05f,.14f)),.028f,.028f,9,0);for(int i=0;i<4;i++){float u=(i+.5f)/4;V p=add(mul(at(j.chest,v(-.17f,.15f,.13f)),1-u),mul(at(j.hips,v(.16f,.05f,.2f)),u));ell(fr(p,j.chest.R),v(.042f,.042f,.042f),8,0);}
    F H=j.head;face(H,.135f,5,0,11);for(int i=0;i<7;i++){float a=(i-3)*.33f;ell(ch(H,v(.1f*sinf(a),-.12f-.03f*cosf(a),.1f*cosf(a)),I3()),v(.045f,.07f,.045f),11,.03f);}ell(ch(H,v(0,.07f,-.02f),I3()),v(.145f,.1f,.15f),7,.01f);tor(ch(H,v(0,.06f,0),I3()),.14f,.028f,11,0);
    for(int g=-1;g<2;g+=2)tor(ch(H,v(g*.05f,.095f,.135f),rx(1.45f)),.035f,.012f,3,0);
    cap(at(j.chest,v(0,-.12f,-.24f)),at(j.chest,v(0,.18f,-.24f)),.13f,.13f,1,.01f);for(int i=0;i<2;i++)tor(ch(j.chest,v(0,-.08f+.22f*i,-.24f),I3()),.132f,.014f,2,0);
    if(s<.3f&&an<2){F a=j.hand[1];ell(ch(a,v(0,-.1f,.02f),I3()),v(.085f,.085f,.085f),8,0);cap(at(a,v(0,-.16f,.05f)),at(a,v(.02f,-.23f,.07f)),.012f,.009f,9,0);ell(ch(a,v(.02f,-.24f,.07f),I3()),v(.024f,.024f,.024f),10,0);}break;}
  case K_EGL:case K_VLT:{float f=(t<0?0:t)*2*PI,fl=an==0?(t<0?.25f:sinf(f)):an==1?(w*1.1f-s*.5f):-.6f;float dv=an==1?w*.5f-s*.9f:0;float y=an==2?.75f*(1-ss(0,.7f,t))+.12f:.85f+.05f*(an==0?-fl:0);F b=fr(v(0,y,0),mm(rx(-dv*.6f),rz(an==2?2.2f*ss(0,.8f,t):0)));
    ell(b,v(.13f,.125f,.26f),5,.04f);ell(ch(b,v(0,-.02f,.13f),I3()),v(.115f,.115f,.13f),k==K_VLT?7:5,.05f);
    for(int i=-3;i<=3;i++)cap(at(b,v(i*.02f,.0f,-.2f)),at(b,v(i*.065f,.0f,-.5f+.012f*i*i)),.04f,.026f,i&1?7:5,.01f);
    F H=ch(b,v(0,.13f,.28f),I3());if(k==K_VLT){cap(at(b,v(0,.03f,.2f)),at(b,v(0,.02f,.34f)),.06f,.045f,6,.03f);cap(at(b,v(0,.02f,.34f)),H.p,.045f,.045f,6,.03f);H=ch(H,v(0,-.01f,.06f),I3());tor(ch(b,v(0,.06f,.2f),rx(1.0f)),.085f,.05f,9,.03f);}else cap(at(b,v(0,.04f,.18f)),H.p,.095f,.08f,6,.05f);
    ell(H,v(.075f,.075f,.09f),6,.03f);cap(at(H,v(0,-.005f,.07f)),at(H,v(0,-.02f,.15f)),.036f,.024f,8,.01f);cap(at(H,v(0,-.02f,.15f)),at(H,v(0,-.075f,.165f)),.024f,.004f,8,.01f);
    for(int g=-1;g<2;g+=2){ell(ch(H,v(g*.055f,.02f,.05f),I3()),v(.016f,.016f,.016f),0,0);
      V sh=at(b,v(g*.1f,.06f,.08f)),el=at(b,v(g*.42f,.06f+.24f*fl,.14f)),tp=at(b,v(g*.88f,.06f+.24f*fl+.34f*(fl>0?fl*.7f:fl),.02f));if(an==2){el=at(b,v(g*.34f,.1f,.05f));tp=at(b,v(g*.6f,.05f,-.15f));}cap(sh,el,.06f,.045f,5,.04f);cap(el,tp,.045f,.02f,5,.03f);
      for(int i=0;i<9;i++){float u=i/8.f;V p=u<.5f?add(mul(sh,1-u*2),mul(el,u*2)):add(mul(el,2-u*2),mul(tp,u*2-1));float L=mixf(.3f,.36f,ss(0,.8f,u));V e=add(p,mx(b.R,v(g*(.05f+.2f*u*u),-.02f,-L)));cap(p,e,.045f,.024f,i&1?7:5,.012f);}
      V ft=at(b,v(g*.06f,-.12f-.1f*(w+s),.02f+.12f*(w+s)));cap(at(b,v(g*.055f,-.08f,-.02f)),ft,.035f,.018f,k==K_VLT?6:8,.01f);for(int c=-1;c<2;c++)cap(ft,add(ft,mx(b.R,v(c*.03f,-.04f,.05f))),.014f,.004f,8,0);}break;}
  case K_SCP:{float f=(t<0?0:t)*2*PI,mv=an==0&&t>=0?1:0;float sk=an==2?ss(0,.6f,t):0;F b=fr(v(0,.24f-.1f*sk,0),rz(sk*2.6f));if(sk>0)b.p.y=.2f;
    ell(ch(b,v(0,0,.1f),I3()),v(.19f,.105f,.2f),5,.03f);for(int i=0;i<5;i++)ell(ch(b,v(0,.015f,-.06f-i*.075f),I3()),v(.19f-.018f*i,.1f-.006f*i,.07f),i&1?6:5,.01f);
    V p=at(b,v(0,.03f,-.4f));float cur=.42f-.12f*w+.03f*sinf(f);float a=-2.7f;for(int i=0;i<7;i++){float ad=an==1?(cur*(1-.0f)+s*-.06f*(i>3)):cur;a-=0;float an2=2.9f-ad*(i+1)*1.0f;V n=add(p,mx(b.R,mul(v(0,sinf(an2),cosf(an2)),.115f)));if(s>0)n=add(n,mx(b.R,v(0,-.01f*i*s,.035f*i*s)));cap(p,n,.062f-.004f*i,.058f-.004f*i,i&1?6:5,.01f);ell(fr(n,b.R),v(.052f,.052f,.052f),6,.01f);p=n;}(void)a;
    ell(fr(p,b.R),v(.062f,.062f,.075f),7,.02f);cap(p,add(p,mx(b.R,v(0,-.09f,.13f))),.035f,.003f,7,.01f);
    for(int g=-1;g<2;g+=2){for(int i=0;i<4;i++){float q=f+i*1.6f+(g>0?PI:0),l=mv*fmaxf(0,sinf(q))*.07f,z=.16f-i*.1f+mv*.05f*cosf(q);V h=at(b,v(g*.15f,-.01f,.12f-i*.09f)),m=at(b,v(g*(.33f),.12f,z)),e=v(0,0,0);e=at(b,v(g*(.47f),0,z+(i<2?.05f:-.08f)));if(sk<.1f)e.y=.02f+l;else e=at(b,v(g*.3f,.02f,z));cap(h,m,.034f,.026f,6,.01f);cap(m,e,.026f,.009f,7,.01f);}
      float o=w*.12f;V h=at(b,v(g*.14f,.0f,.24f)),e=at(b,v(g*(.33f+o),.06f+o*.5f,.36f-o)),c=at(b,v(g*(.24f+o),.05f+o,.54f-o*.8f+s*.05f));cap(h,e,.045f,.045f,5,.01f);cap(e,c,.045f,.06f,5,.02f);ell(fr(c,mm(b.R,ry(-g*.25f))),v(.075f,.06f,.115f),6,.02f);
      F cf=fr(c,mm(b.R,ry(-g*(.25f))));cap(at(cf,v(g*.035f,0,.07f)),at(cf,v(g*.02f,0,.24f)),.036f,.006f,7,.01f);cap(at(cf,v(-g*.04f,0,.07f)),at(cf,v(-g*(.01f+.04f*(1-s)),0,.21f)),.028f,.006f,7,.01f);
      ell(ch(b,v(g*.045f,.09f,.24f),I3()),v(.02f,.02f,.02f),8,0);}break;}
  case K_COB:{float f=(t<0?0:t)*2*PI,up=an==2?1-.9f*ss(0,.6f,t):1;V p=v(0,.07f,0);/* coil */for(int i=0;i<16;i++){float a=i*.55f,r=.27f-.006f*i;V n=v(r*sinf(a+.0f),.075f+.007f*i,r*cosf(a)-.1f);if(i)cap(p,n,.05f+.0025f*i,.052f+.0025f*i,7,.01f);p=n;}
    V q=p;for(int i=1;i<=7;i++){float u=i/7.f;V n=v(.07f*sinf(u*5+f)*(1-u*.6f),(.15f+.78f*u)*up+.06f*(1-up),-.12f+.12f*u+(-.22f*w+.42f*s)*u*u+(1-up)*u*.6f);cap(q,n,.092f-.006f*i,.09f-.006f*i,5,.03f);q=n;}
    F H=fr(q,mm(ry(.12f*sinf(f)),rx(-.1f+.35f*s-.25f*w)));for(int i=-4;i<=4;i++){float a=i*.32f;cap(at(H,v(.03f*i,-.02f,-.02f)),at(H,v(.055f*i,-.26f+.012f*i*i,-.02f)),.045f,.05f,abs(i)<2?6:5,.03f);}
    ell(ch(H,v(0,.03f,.05f),I3()),v(.085f,.06f,.12f),5,.03f);float jw=w*.6f+s;cap(at(H,v(0,-.02f,.03f)),at(H,v(0,-.03f-.07f*jw,.15f)),.05f,.03f,6,.01f);
    for(int g=-1;g<2;g+=2){ell(ch(H,v(g*.055f,.065f,.1f),I3()),v(.019f,.019f,.019f),8,0);if(jw>.2f)cap(at(H,v(g*.03f,.01f,.15f)),at(H,v(g*.028f,-.07f,.155f)),.01f,.002f,4,0);cap(at(H,v(0,-.02f,.16f)),at(H,v(g*.025f,-.04f,.3f)),.009f,.004f,9,0);}break;}
  case K_RDD:{HP h=BASE;h.pants=6;h.boot=8;h.glove=5;h.top=6;HS q=an==0?hwalk(t,.62f):hstand();q.ae[1]=1.1f;q.ap[1]+=.35f;q.ae[0]=1.0f;
    if(an==1){q.ap[1]=.4f+2.2f*w+1.0f*s;q.ao[1]=.35f+.5f*w-.6f*s;q.ae[1]=1.0f-.6f*s;q.twist=-.8f*w+.8f*s;q.lean=.1f+.35f*s;q.lp[0]=.6f*s;q.lk[0]=.5f*s;q.lp[1]=-.5f*s;q.ap[0]=-.5f*s;}if(an==2)hdeath(&q,d);
    HJ j=human(h,q);skirt(j,.13f,.2f,.33f,6,12,an==0?sinf(t*6.28f):0);tor(ch(j.hips,v(0,.09f,0),I3()),.155f,.045f,7,.01f);cap(at(j.chest,v(.15f,.14f,.11f)),at(j.hips,v(-.13f,.1f,.14f)),.03f,.03f,8,0);
    F H=j.head;face(H,.128f,5,0,0);ell(ch(H,v(0,-.075f,.045f),I3()),v(.115f,.075f,.105f),7,.02f);for(int i=0;i<4;i++)tor(ch(H,v(0,.05f+.035f*i,-.01f),mm(rz(.12f*(i&1?1:-1)),rx(-.12f))),.112f-.018f*i,.036f,i&1?9:6,.01f);ell(ch(H,v(0,.09f,0),I3()),v(.11f,.09f,.11f),6,.01f);cap(at(H,v(0,.02f,-.13f)),at(H,v(.06f,-.28f,-.22f)),.045f,.025f,6,.03f);ell(ch(H,v(0,.09f,.14f),I3()),v(.024f,.024f,.02f),3,0);
    F a=j.hand[1];a.R=mm(a.R,rx(-.3f));scim(a,3,2);ell(ch(j.hand[0],v(0,-.03f,.03f),I3()),v(.13f,.13f,.03f),8,.01f);tor(ch(j.hand[0],v(0,-.03f,.04f),rx(PI/2)),.13f,.014f,3,0);break;}
  case K_CRC:{float f=(t<0?0:t)*2*PI,mv=an==0&&t>=0?1:0,k2=an==2?ss(0,.7f,t):0;F b=fr(v(0,.19f,-.02f+s*.12f),rz(k2*2.9f));if(k2>0)b.p.y=.18f;
    for(int i=0;i<5;i++)ell(ch(b,v(mv*.02f*sinf(f+i),0,.24f-i*.13f),I3()),v(.17f+.02f*(2-abs(i-2)),.115f,.12f),5,.05f);cap(at(b,v(0,-.05f,.24f)),at(b,v(0,-.05f,-.26f)),.11f,.1f,6,.04f);
    V p=at(b,v(0,0,-.32f));for(int i=1;i<=7;i++){V n=at(b,v((mv*.09f+.05f)*sinf(f+i*.7f)*i/4,-.01f*i,-.32f-i*.09f));cap(p,n,.115f-.013f*(i-1),.115f-.013f*i,5,.03f);if(i<7)cap(add(n,mx(b.R,v(0,.07f-.006f*i,.02f))),add(n,mx(b.R,v(0,.13f-.012f*i,-.02f))),.022f,.004f,7,.01f);p=n;}
    for(int i=0;i<6;i++)for(int g=-1;g<2;g+=2)cap(at(b,v(g*.06f,.09f,.28f-i*.1f)),at(b,v(g*.065f,.15f,.26f-i*.1f)),.028f,.005f,7,.01f);
    float jw=(an==1?w*.75f+s*.12f:.06f);F H=ch(b,v(0,.02f,.38f),I3()),U=ch(H,v(0,.03f,0),rx(-jw)),L=ch(H,v(0,-.045f,0),rx(jw*.5f));ell(H,v(.125f,.09f,.12f),5,.04f);
    cap(at(U,v(0,0,.04f)),at(U,v(0,-.005f,.42f)),.085f,.055f,5,.03f);ell(ch(U,v(0,.025f,.44f),I3()),v(.055f,.035f,.04f),7,.02f);cap(at(L,v(0,0,.04f)),at(L,v(0,0,.4f)),.07f,.045f,6,.02f);if(jw>.2f)cap(at(L,v(0,.03f,.05f)),at(L,v(0,.03f,.34f)),.045f,.03f,9,.01f);
    for(int g=-1;g<2;g+=2){for(int i=0;i<6;i++){cap(at(U,v(g*(.068f-.005f*i),-.03f,.1f+i*.062f)),at(U,v(g*(.07f-.005f*i),-.085f,.1f+i*.062f)),.013f,.002f,4,0);if(jw>.2f)cap(at(L,v(g*(.055f-.004f*i),.02f,.12f+i*.055f)),at(L,v(g*(.055f-.004f*i),.075f,.12f+i*.055f)),.011f,.002f,4,0);}
      ell(ch(U,v(g*.06f,.075f,.03f),I3()),v(.038f,.04f,.045f),7,.02f);ell(ch(U,v(g*.077f,.085f,.055f),I3()),v(.018f,.018f,.018f),8,0);
      for(int i=0;i<2;i++){float q=f+(g>0?PI:0)+i*PI,z=(i?-.22f:.2f)+mv*.08f*sinf(q);V h=at(b,v(g*.14f,-.02f,i?-.2f:.18f)),m=at(b,v(g*.27f,.02f,z)),e=at(b,v(g*.29f,0,z+.06f));if(k2<.1f)e.y=.03f+mv*fmaxf(0,cosf(q))*.06f;cap(h,m,.06f,.045f,5,.03f);cap(m,e,.042f,.035f,7,.02f);for(int c=-1;c<2;c++)cap(e,add(e,mx(b.R,v(c*.035f,-.01f,.06f))),.02f,.004f,7,.01f);}}break;}
  case K_MKY:{HP h=BASE;h.leg=.46f;h.arm=.74f;h.tor=.42f;h.hunch=.55f;h.chest=.15f;h.hip=.12f;h.sh=.15f;h.limb=.05f;h.head=.15f;h.skin=6;h.top=h.pants=h.glove=5;h.boot=5;HS q=an==0?hwalk(t,.75f):hstand();q.lo[0]=q.lo[1]=.5f;if(an==0&&t<0){q.lk[0]=q.lk[1]=.9f;q.lp[0]=q.lp[1]=.5f;}q.ao[0]=q.ao[1]=.45f;
    if(an==1){q.ap[1]=.4f+2.6f*w+1.2f*s;q.ae[1]=1.2f-1.0f*s;q.ap[0]=.6f;q.root.y=.12f*w;q.twist=-.4f*w+.4f*s;}if(an==2)hdeath(&q,d);HJ j=human(h,q);F H=j.head;
    ell(ch(j.chest,v(0,-.05f,.06f),I3()),v(.1f,.15f,.09f),7,.03f);ell(H,v(.15f,.145f,.14f),5,.02f);ell(ch(H,v(0,-.02f,.075f),I3()),v(.115f,.095f,.08f),6,.02f);ell(ch(H,v(0,-.065f,.12f),I3()),v(.075f,.055f,.06f),6,.03f);ell(ch(H,v(0,-.075f,.17f),I3()),v(.045f,.012f+.02f*w,.014f),0,0);
    for(int g=-1;g<2;g+=2){ell(ch(H,v(g*.15f,.01f,0),I3()),v(.03f,.06f,.05f),6,.01f);ell(ch(H,v(g*.045f,.02f,.142f),I3()),v(.026f,.03f,.02f),9,0);ell(ch(H,v(g*.045f,.02f,.158f),I3()),v(.013f,.016f,.012f),0,0);}
    MT[M_(9)]=(Mat){hexc(0xfff6e0),hexc(0xfff6e0),P_NONE,4,.5f,30};float f=(t<0?0:t)*2*PI;V p=at(j.hips,v(0,.02f,-.1f));for(int i=1;i<=9;i++){float a=i*.36f;V n=at(j.hips,v(.1f*sinf(f+i*.4f)*i/9,.02f+.055f*i*sinf(a*.7f),-.1f-.05f*i+.004f*i*i));if(n.y<.04f)n.y=.04f;cap(p,n,.03f,.028f,5,.01f);p=n;}
    if(an==1&&s<.3f)ell(ch(j.hand[1],v(0,-.09f,0),I3()),v(.075f,.075f,.075f),1,0);break;}
  case K_DJN:{float f=(t<0?0:t)*2*PI,k2=an==2?ss(0,.8f,t):0,sz=1-.75f*k2;HP h=BASE;h.leg=.7f;h.chest=.24f;h.sh=.27f;h.limb=.085f;h.hip=.12f;h.arm=.68f;h.top=h.glove=h.pants=h.boot=5;HS q=hstand();q.ap[0]=q.ap[1]=.7f;q.ae[0]=q.ae[1]=1.7f;q.ao[0]=q.ao[1]=.15f;q.root.y=.06f*sinf(f);if(an==1){for(int i=0;i<2;i++){q.ap[i]=.7f+2.2f*w+.8f*s;q.ae[i]=1.7f-1.3f*w-1.5f*s;q.ao[i]=.15f+.6f*w;}q.lean=-.15f*w+.25f*s;}
    int n0=SC->n;HJ j=human(h,q);/* drop the legs: a whirl of sand and air instead */
    int n=0;for(int i=0;i<SC->n;i++){Pr*r=&SC->p[i];float lo=fminf(r->a.y,r->b.y);if(i>=n0&&r->t==CAP&&lo<j.hips.p.y-.12f&&r->m==5&&(fabsf(r->a.x)<.3f)&&r->a.y<j.hips.p.y+.02f)continue;SC->p[n++]=*r;}SC->n=n;
    for(int i=0;i<26;i++){float u=i/25.f,a=u*13-f*1.0f,r=(.05f+.2f*u*u)*sz;V c=v(r*sinf(a),.06f+(j.hips.p.y-.03f)*u,r*cosf(a));ell(fr(c,ry(a)),v(.07f+.08f*u,.05f,.07f+.08f*u),i&1?6:7,.06f);}
    pads(j,h,3,.1f,0);tor(ch(j.hips,v(0,.08f,0),I3()),.16f,.04f,9,.01f);F H=j.head;face(H,.135f,5,8,0);cap(at(H,v(0,-.13f,.09f)),at(H,v(0,-.27f,.12f)),.035f,.006f,9,.02f);for(int i=0;i<3;i++)tor(ch(H,v(0,.06f+.04f*i,-.01f),I3()),.115f-.02f*i,.038f,9,.01f);ell(ch(H,v(0,.09f,.13f),I3()),v(.03f,.035f,.025f),8,0);cap(at(H,v(0,.16f,0)),at(H,v(0,.32f,-.12f)),.03f,.006f,7,.01f);for(int i=0;i<2;i++)tor(ch(j.hand[i],v(0,.05f,0),I3()),.065f,.02f,3,0);break;}
  case K_CNB:case K_CBP:case K_CPR:{HP h=BASE;h.leg=k==K_CPR?.7f:.56f;h.arm=.6f;h.tor=.46f;h.head=.16f;h.chest=.17f;h.sh=.19f;h.hunch=.15f;h.top=h.pants=h.boot=h.glove=5;h.belly=.04f;HS q=an==0?hwalk(t,.68f):hstand();q.lo[0]=q.lo[1]=.35f;
    q.ap[1]=.7f+.3f*q.ap[1];q.ae[1]=1.0f;if(k==K_CBP){q.ap[1]=.9f;q.ae[1]=1.1f;q.ap[0]=.8f;q.ae[0]=1.2f;}
    if(an==1){if(k==K_CNB){q.ap[1]=.7f+1.5f*w+.8f*s;q.ae[1]=1.4f*(1-s)+.1f;q.twist=-.6f*w+.6f*s;q.lean=.05f+.3f*s;q.lp[0]=.5f*s;q.lk[0]=.4f*s;q.lp[1]=-.4f*s;}else if(k==K_CBP){q.ap[0]=q.ap[1]=1.35f;q.ae[0]=1.3f;q.ae[1]=1.5f;q.ao[0]=q.ao[1]=-.05f;q.lean=-.12f*w+.12f*s;}else{q.ap[0]=q.ap[1]=.8f+2.0f*(w+s);q.ae[0]=q.ae[1]=.5f;q.root.y=.05f*w;q.lean=-.15f*w;}}if(an==2)hdeath(&q,d);
    HJ j=human(h,q);tribal(j,h,k,t);for(int i=0;i<2;i++){tor(ch(j.fore[i],v(0,-.2f,0),I3()),.058f,.02f,4,0);tor(ch(j.shin[i],v(0,-.12f,0),I3()),.075f,.026f,8,0);}for(int i=0;i<3;i++)cap(at(j.chest,v(-.1f,.06f-.05f*i,.125f)),at(j.chest,v(.1f,.06f-.05f*i,.125f)),.011f,.011f,9,0);
    F a=j.hand[1];if(k==K_CNB){a.R=mm(j.chest.R,rx(an==1?-.02f:-.85f));pole(a,.4f,.55f,.017f,1);F tp=ch(a,v(0,-.03f,.55f),I3());cap(tp.p,at(tp,v(0,0,.2f)),.042f,.003f,9,0);tor(ch(tp,v(0,0,-.01f),rx(PI/2)),.028f,.016f,8,0);cap(at(tp,v(0,0,-.02f)),at(tp,v(0,-.13f,-.06f)),.02f,.01f,8,0);}
    else if(k==K_CBP){F m=an==1?ch(j.head,v(0,-.09f,.2f),I3()):fr(at(a,v(0,0,0)),mm(j.chest.R,rx(-.5f)));cap(at(m,v(0,0,-.05f)),at(m,v(0,0,.62f)),.024f,.02f,7,0);for(int i=0;i<3;i++)tor(ch(m,v(0,0,.1f+.2f*i),rx(PI/2)),.024f,.012f,i&1?11:8,0);cap(at(j.hips,v(.16f,.02f,-.03f)),at(j.hips,v(.2f,-.16f,-.03f)),.045f,.035f,1,0);}
    else{a.R=mm(j.chest.R,rx(-1.45f));pole(a,.5f,.62f,.021f,1);F sk=ch(a,v(0,-.03f,.72f),rx(1.45f));ell(sk,v(.075f,.085f,.085f),4,.01f);ell(ch(sk,v(0,-.07f,.03f),I3()),v(.05f,.04f,.05f),4,.02f);for(int g=-1;g<2;g+=2){ell(ch(sk,v(g*.032f,.0f,.07f),I3()),v(.022f,.024f,.02f),12,0);cap(at(sk,v(g*.06f,.05f,0)),at(sk,v(g*.17f,.16f,-.03f)),.022f,.005f,4,0);}cape(j,11,.15f,.35f,0);}break;}
  case K_VIN:{float f=(t<0?0:t)*2*PI,k2=an==2?ss(0,.8f,t):0;V p=v(0,.02f,-.05f);for(int i=1;i<=7;i++){float u=i/7.f;V n=v(.09f*sinf(u*4+f)*(1-k2),(.92f*u)*(1-.8f*k2)+.04f,-.05f-.18f*sinf(u*3)+(-.2f*w+.5f*s)*u*u+k2*u*.6f);cap(p,n,.085f-.004f*i,.081f-.004f*i,i&1?5:7,.02f);if(i<6)cap(n,add(n,v(.09f*((i&1)*2-1),.03f,.03f)),.018f,.003f,8,0);p=n;}
    F H=fr(p,rx(-.35f+.55f*s-.2f*w+k2));float jw=.35f+.6f*w-.75f*s;if(jw<.06f)jw=.06f;F U=ch(H,v(0,0,.0f),rx(-jw)),L=ch(H,v(0,0,.0f),rx(jw*.8f));ell(H,v(.13f,.12f,.12f),5,.05f);ell(ch(U,v(0,.055f,.17f),I3()),v(.17f,.075f,.2f),5,.02f);ell(ch(U,v(0,.02f,.17f),I3()),v(.15f,.05f,.18f),6,.0f);ell(ch(L,v(0,-.055f,.17f),I3()),v(.165f,.07f,.19f),7,.02f);ell(ch(L,v(0,-.02f,.17f),I3()),v(.145f,.05f,.17f),9,0);
    for(int i=-4;i<=4;i++){float a=i*.36f;cap(at(U,v(.15f*sinf(a),.0f,.17f+.18f*cosf(a))),at(U,v(.16f*sinf(a),-.08f,.17f+.2f*cosf(a))),.016f,.002f,8,0);cap(at(L,v(.14f*sinf(a),.0f,.17f+.17f*cosf(a))),at(L,v(.15f*sinf(a),.07f,.17f+.19f*cosf(a))),.014f,.002f,8,0);}
    for(int i=0;i<7;i++){float a=i*.9f+.3f;V b=v(.05f*sinf(a),.05f,.05f*cosf(a)),m=v(.3f*sinf(a),.2f+.03f*sinf(f+i),.3f*cosf(a)),e=v(.5f*sinf(a),.04f,.5f*cosf(a));cap(b,m,.03f,.055f,i&1?5:7,.02f);cap(m,e,.055f,.01f,i&1?5:7,.02f);}
    for(int g=-1;g<2;g+=2){V q=v(g*.06f,.06f,0);for(int i=1;i<=6;i++){V n=v(g*(.06f+.075f*i),.06f+.075f*i*(1-k2)+.03f*sinf(f+i),.02f*i+(w*-.03f+s*.09f)*i);cap(q,n,.034f-.003f*i,.031f-.003f*i,5,.01f);q=n;}}break;}
  case K_STG:{HP h=BASE;h.leg=.74f;h.arm=.72f;h.tor=.58f;h.chest=.27f;h.sh=.31f;h.hip=.19f;h.limb=.105f;h.head=.19f;h.skin=h.top=h.pants=h.boot=h.glove=5;HS q=an==0?hwalk(t,.38f):hstand();if(an==0&&t<0){q.ap[0]=q.ap[1]=.35f;q.ae[0]=q.ae[1]=1.5f;q.ao[0]=q.ao[1]=.1f;}
    if(an==1){q.ap[0]=q.ap[1]=.3f+2.5f*w+.9f*s;q.ae[0]=q.ae[1]=.8f-.6f*s;q.lean=-.2f*w+.45f*s;q.lk[0]=q.lk[1]=.4f*s;q.lp[0]=q.lp[1]=.2f*s;}if(an==2)hdeath(&q,d);HJ j=human(h,q);
    box(ch(j.chest,v(0,.0f,.1f),I3()),v(.19f,.15f,.08f),.03f,6,.02f);for(int i=0;i<2;i++){box(ch(j.sho[i],v(0,.0f,0),I3()),v(.1f,.1f,.11f),.03f,6,.01f);box(ch(j.fore[i],v(0,-.2f,0),I3()),v(.085f,.12f,.085f),.03f,9,.02f);box(ch(j.shin[i],v(0,-.16f,0),I3()),v(.09f,.13f,.09f),.03f,9,.02f);}
    F H=j.head;box(H,v(.15f,.15f,.13f),.04f,6,.01f);box(ch(H,v(0,.19f,0),I3()),v(.19f,.035f,.15f),.02f,9,.01f);for(int i=-2;i<=2;i++)box(ch(H,v(i*.08f,.28f-.02f*abs(i),0),I3()),v(.025f,.06f,.03f),.012f,6,0);cap(at(H,v(0,.05f,.17f)),at(H,v(0,-.05f,.2f)),.035f,.05f,6,.02f);box(ch(H,v(0,-.12f,.165f),I3()),v(.09f,.02f,.02f),.01f,0,0);
    for(int g=-1;g<2;g+=2)box(ch(H,v(g*.085f,.045f,.165f),I3()),v(.035f,.02f,.012f),.008f,8,0);tor(ch(j.chest,v(0,.02f,.2f),rx(PI/2)),.07f,.018f,8,0);ell(ch(j.chest,v(0,.02f,.2f),I3()),v(.025f,.025f,.015f),8,0);
    ell(ch(j.sho[0],v(-.03f,.12f,-.02f),I3()),v(.12f,.05f,.1f),7,.03f);ell(ch(j.chest,v(.12f,-.13f,.16f),I3()),v(.1f,.06f,.05f),7,.03f);ell(ch(H,v(-.1f,.23f,-.05f),I3()),v(.1f,.035f,.09f),7,.02f);break;}
  case K_EXE:{HP h=BASE;h.leg=.8f;h.arm=.74f;h.tor=.62f;h.chest=.27f;h.sh=.3f;h.hip=.19f;h.limb=.098f;h.belly=.08f;h.head=.15f;h.top=5;h.pants=7;h.boot=9;h.glove=5;HS q=an==0?hwalk(t,.42f):hstand();q.ap[1]=.55f+.2f*q.ap[1];q.ae[1]=1.1f;q.ap[0]=.75f;q.ae[0]=1.15f;
    if(an==1){q.ap[0]=q.ap[1]=.7f+2.3f*w+.45f*s;q.ae[0]=q.ae[1]=1.0f-.75f*s;q.ao[0]=q.ao[1]=.1f;q.lean=-.3f*w+.6f*s;q.lp[0]=.5f*s;q.lk[0]=.55f*s;q.lp[1]=-.25f*s;}if(an==2)hdeath(&q,d);HJ j=human(h,q);
    for(int g=-1;g<2;g+=2){ell(ch(j.chest,v(g*.1f,.07f,.14f),I3()),v(.11f,.09f,.07f),5,.04f);cap(at(j.chest,v(g*.2f,.18f,.08f)),at(j.hips,v(-g*.16f,.1f,.2f)),.032f,.032f,7,0);}ell(ch(j.chest,v(0,-.02f,.225f),I3()),v(.05f,.05f,.02f),2,0);
    tor(ch(j.hips,v(0,.07f,.03f),I3()),.22f,.045f,7,.01f);ell(ch(j.hips,v(0,.07f,.26f),I3()),v(.06f,.055f,.02f),3,0);skirt(j,.17f,.25f,.42f,8,12,an==0?sinf(t*6.28f):0);pads(j,h,2,.14f,1);
    for(int i=0;i<2;i++){for(int c=0;c<3;c++)tor(ch(j.fore[i],v(0,-.12f-.08f*c,0),I3()),.082f,.022f,c&1?2:7,0);}
    F H=j.head;cap(at(H,v(0,-.14f,.01f)),at(H,v(0,.05f,0)),.175f,.165f,9,.03f);cap(at(H,v(0,.05f,0)),at(H,v(0,.29f,-.08f)),.155f,.02f,9,.05f);for(int g=-1;g<2;g+=2)ell(ch(H,v(g*.06f,.0f,.155f),rz(g*.3f)),v(.032f,.014f,.02f),10,0);
    F a=j.hand[1];a.R=mm(a.R,rx(an==0?-.35f:-.15f));pole(a,.42f,.85f,.03f,1);F x=ch(a,v(0,-.03f,.72f),I3());for(int g=-1;g<2;g+=2){ell(ch(x,v(0,g*.17f,0),I3()),v(.022f,.15f,.13f),2,.02f);ell(ch(x,v(0,g*.25f,0),I3()),v(.014f,.075f,.2f),2,.02f);}cap(at(x,v(0,0,.08f)),at(x,v(0,0,.26f)),.03f,.004f,2,0);break;}
  case K_CMD:{HP h=BASE;h.leg=.88f;h.arm=.7f;h.tor=.6f;h.chest=.23f;h.sh=.265f;h.hip=.165f;h.limb=.085f;h.head=.145f;h.skin=h.top=h.glove=5;h.pants=9;h.boot=6;HS q=an==0?hwalk(t,.45f):hstand();q.ap[1]=.35f+.3f*q.ap[1];q.ae[1]=.7f;
    if(an==1){q.ap[1]=.5f+2.4f*w+1.0f*s;q.ae[1]=1.0f-.85f*s;q.ap[0]=.6f+2.2f*w+1.0f*s;q.ae[0]=1.3f-.6f*s;q.ao[0]=q.ao[1]=.05f;q.twist=-.35f*w+.25f*s;q.lean=-.2f*w+.5f*s;q.lp[0]=.65f*s;q.lk[0]=.6f*s;q.lp[1]=-.4f*s;}if(an==2)hdeath(&q,d);HJ j=human(h,q);
    cape(j,7,.24f,.8f,an==0&&t>=0?sinf(t*6.28f):0);ell(ch(j.chest,v(0,.02f,.04f),I3()),v(.24f,.22f,.18f),6,.02f);cap(at(j.chest,v(0,.16f,.2f)),at(j.chest,v(0,-.16f,.19f)),.02f,.012f,3,.01f);pads(j,h,6,.15f,1);for(int i=0;i<2;i++){tor(ch(j.sho[i],v(0,-.03f,0),I3()),.12f,.018f,3,0);ell(ch(j.shin[i],v(0,.0f,.05f),I3()),v(.075f,.08f,.06f),6,.02f);cap(at(j.fore[i],v(0,-.05f,0)),at(j.fore[i],v(0,-.3f,0)),.095f,.075f,6,.01f);}
    skirt(j,.15f,.21f,.26f,6,8,0);tor(ch(j.hips,v(0,.08f,0),I3()),.175f,.028f,3,.01f);F H=j.head;ell(ch(H,v(0,.02f,0),I3()),v(.15f,.175f,.165f),6,.01f);box(ch(H,v(0,-.08f,.07f),I3()),v(.09f,.07f,.07f),.03f,5,.03f);box(ch(H,v(0,.02f,.158f),I3()),v(.095f,.014f,.012f),.006f,8,0);cap(at(H,v(0,.0f,.165f)),at(H,v(0,-.14f,.16f)),.013f,.013f,3,0);
    for(int g=-1;g<2;g+=2){V p=at(H,v(g*.12f,.1f,0));for(int i=1;i<=5;i++){V n=at(H,v(g*(.12f+.055f*i-.004f*i*i),.1f+.035f*i+.008f*i*i,-.02f*i*.4f));cap(p,n,.038f-.006f*(i-1),.038f-.007f*i,4,.01f);p=n;}}cap(at(H,v(0,.18f,.02f)),at(H,v(0,.3f,-.16f)),.03f,.05f,7,.02f);cap(at(H,v(0,.3f,-.16f)),at(H,v(0,.1f,-.38f)),.05f,.015f,7,.03f);
    F a=j.hand[1];a.R=mm(a.R,rx(an==0?-.55f:-.1f));sword(a,.95f,.048f,3,2);cap(at(a,v(0,-.03f,.2f)),at(a,v(0,-.03f,.85f)),.013f,.008f,8,0);break;}
  case K_IDL:{HP h=BASE;h.leg=.62f;h.arm=.78f;h.tor=.6f;h.chest=.3f;h.sh=.35f;h.hip=.21f;h.limb=.12f;h.head=.24f;h.skin=h.top=h.pants=h.boot=h.glove=5;h.belly=.05f;HS q=an==0?hwalk(t,.34f):hstand();q.lo[0]=q.lo[1]=.25f;if(an==0&&t<0){q.ap[0]=q.ap[1]=.5f;q.ae[0]=q.ae[1]=1.3f;q.ao[0]=q.ao[1]=.35f;}
    if(an==1){q.ap[0]=q.ap[1]=.4f+2.5f*w+.8f*s;q.ae[0]=q.ae[1]=1.1f-.9f*s;q.ao[0]=q.ao[1]=.3f;q.lean=-.25f*w+.5f*s;q.lk[0]=q.lk[1]=.45f*s;q.lp[0]=q.lp[1]=.22f*s;}if(an==2)hdeath(&q,d);HJ j=human(h,q);
    tor(ch(j.chest,v(0,.02f,.22f),rx(PI/2)),.12f,.03f,6,.01f);ell(ch(j.chest,v(0,.02f,.23f),I3()),v(.075f,.075f,.03f),7,.0f);for(int i=0;i<8;i++){float a=i*PI/4;cap(at(j.chest,v(.13f*sinf(a),.02f+.13f*cosf(a),.22f)),at(j.chest,v(.2f*sinf(a),.02f+.2f*cosf(a),.19f)),.022f,.006f,6,0);}
    skirt(j,.2f,.27f,.3f,6,12,0);tor(ch(j.hips,v(0,.08f,.02f),I3()),.245f,.04f,7,.01f);for(int i=0;i<2;i++){tor(ch(j.fore[i],v(0,-.22f,0),I3()),.1f,.03f,7,0);tor(ch(j.sho[i],v(0,-.12f,0),I3()),.125f,.026f,6,0);tor(ch(j.shin[i],v(0,-.12f,0),I3()),.115f,.026f,7,0);box(ch(j.sho[i],v(0,.08f,0),I3()),v(.11f,.04f,.11f),.03f,6,.02f);}
    F H=j.head;box(H,v(.17f,.17f,.13f),.06f,5,.02f);cap(at(H,v(0,.06f,.2f)),at(H,v(0,-.05f,.24f)),.035f,.06f,6,.02f);float mo=.03f+.05f*(w+s);box(ch(H,v(0,-.15f,.18f),I3()),v(.12f,mo,.02f),.012f,0,0);for(int i=-3;i<=3;i++){box(ch(H,v(i*.035f,-.15f+mo,.2f),I3()),v(.012f,.014f,.01f),.005f,6,0);box(ch(H,v(i*.035f,-.15f-mo,.2f),I3()),v(.012f,.014f,.01f),.005f,6,0);}
    for(int g=-1;g<2;g+=2){tor(ch(H,v(g*.1f,.05f,.185f),rx(PI/2)),.045f,.018f,7,0);ell(ch(H,v(g*.1f,.05f,.2f),I3()),v(.04f,.04f,.03f),8,0);tor(ch(H,v(g*.25f,-.06f,0),rz(PI/2)),.06f,.025f,6,0);}
    for(int i=0;i<11;i++){float a=(i-5)*.27f,L=.34f-.012f*abs(i-5);V b=at(H,v(.2f*sinf(a),.16f+.06f*cosf(a),-.02f)),e=at(H,v((.2f+L)*sinf(a),.16f+(.06f+L)*cosf(a),-.08f));cap(b,e,.03f,.045f,i&1?7:6,.0f);ell(fr(e,H.R),v(.045f,.045f,.03f),i&1?6:7,0);}box(ch(H,v(0,.2f,.05f),I3()),v(.2f,.035f,.12f),.02f,6,.01f);break;}
  }}
int main(int c,char**a){if(c<3){return 1;}int only=-1;for(int i=0;i<K_N;i++)if(!strcmp(a[1],NM[i]))only=i;if(only<0){fprintf(stderr,"?\n");return 1;}
  int prev=c>3;initm(only);float q=(only>=K_EXE)?1.5f:1,pu=52*q;if(only==K_EXE||only==K_CMD||only==K_IDL||only==K_STG)pu*=.9f;char p[300];
  int s0=(int)(128*q),s1=(int)(160*q),s2=(int)(160*q);float fd=.345f*128*q;if(only>=K_EXE){s1=s2=224;}
  if(prev){sprintf(p,"%s/%s_w.raw",a[2],a[1]);sheet(pose,only,0,8,9,s0,pu,s0*.5f+fd,p);sprintf(p,"%s/%s_a.raw",a[2],a[1]);sheet(pose,only,1,2,8,s1,pu,s1*.5f+fd,p);sprintf(p,"%s/%s_d.raw",a[2],a[1]);sheet(pose,only,2,1,8,s2,pu,s2*.5f+fd,p);return 0;}
  sprintf(p,"%s/%s_walk.raw",a[2],a[1]);sheet(pose,only,0,q>1?8:16,9,s0,pu,s0*.5f+fd,p);sprintf(p,"%s/%s_attack.raw",a[2],a[1]);sheet(pose,only,1,8,8,s1,pu,s1*.5f+fd,p);sprintf(p,"%s/%s_death.raw",a[2],a[1]);sheet(pose,only,2,4,8,s2,pu,s2*.5f+fd,p);return 0;}
