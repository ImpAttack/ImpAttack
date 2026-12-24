/* the code-made creatures as real 3D meshes, for the turning camera (see m3.py, which drives this)
   mesh prims <kind> <out>            every primitive of every frame
   mesh solid <kind> <frame> <cell> <w_pos> <w_idx> <w_meta>   the surface of one frame (surface nets), input for qem
   mesh shade <kind> <frame> <pos.bin> <out>   normal, colour, glow and distance to every primitive, for each vertex */
#define main beasts_main
#include "beasts.c"
#undef main
#include "cave.c"
#define POSE(k,a,t) do{if((k)<100)pose(k,a,t);else posec((k)-100,a,t);}while(0)
#define NFR 29
static void posef(int kind,int f){if(f==0)POSE(kind,0,-1);else if(f<13)POSE(kind,0,(f-1)/12.f);else if(f<21)POSE(kind,1,(f-13)/7.f);else POSE(kind,2,(f-21)/7.f);}
/* nothing thinner than a cell, or the grid would miss it */
static void thick(Sc*s,float r){for(int i=0;i<s->n;i++){Pr*q=&s->p[i];if(q->t==CAP){q->r1=fmaxf(q->r1,r);q->r2=fmaxf(q->r2,r*.8f);}else if(q->t==ELL){q->h.x=fmaxf(q->h.x,r);q->h.y=fmaxf(q->h.y,r);q->h.z=fmaxf(q->h.z,r);}else if(q->t==BOX){float m=fminf(q->h.x,fminf(q->h.y,q->h.z))+q->r1;if(m<r)q->r1+=r-m;}else q->r2=fmaxf(q->r2,r);q->br+=r;}}
int main(int c,char**a){if(getenv("PSTC"))PSTC=atoi(getenv("PSTC"));/* which of the hiring posts or sandbox things */int kind=-1;for(int i=0;i<K_N;i++)if(!strcmp(a[2],NM[i]))kind=i;for(int i=0;i<C_N;i++)if(!strcmp(a[2],CNM[i]))kind=100+i;if(kind<0)return 1;if(kind<100)initm(kind);else initc(kind-100);Sc s;SC=&s;
  if(!strcmp(a[1],"prims")){FILE*o=fopen(a[3],"wb");for(int f=0;f<NFR;f++){s.n=0;posef(kind,f);fwrite(&s.n,4,1,o);for(int i=0;i<s.n;i++){Pr*q=&s.p[i];float v[18]={q->t,q->a.x,q->a.y,q->a.z,q->b.x,q->b.y,q->b.z,q->R.a.x,q->R.a.y,q->R.a.z,q->R.b.x,q->R.b.y,q->R.b.z,q->R.c.x,q->R.c.y,q->R.c.z,q->t==CAP?fmaxf(q->r1,q->r2):q->t==TOR?q->r1:len(q->h),q->m};fwrite(v,4,18,o);}}fclose(o);return 0;}
  s.n=0;posef(kind,atoi(a[3]));
  if(!strcmp(a[1],"solid")){float h=atof(a[4]);thick(&s,h*.95f);V lo=v(9,9,9),hi=v(-9,-9,-9);for(int i=0;i<s.n;i++){Pr*q=&s.p[i];lo.x=fminf(lo.x,q->bc.x-q->br);lo.y=fminf(lo.y,q->bc.y-q->br);lo.z=fminf(lo.z,q->bc.z-q->br);hi.x=fmaxf(hi.x,q->bc.x+q->br);hi.y=fmaxf(hi.y,q->bc.y+q->br);hi.z=fmaxf(hi.z,q->bc.z+q->br);}
    const int B=8;int nx=((int)((hi.x-lo.x)/h)/B+2)*B,ny=((int)((hi.y-lo.y)/h)/B+2)*B,nz=((int)((hi.z-lo.z)/h)/B+2)*B;long N=(long)(nx+1)*(ny+1)*(nz+1);float*g=malloc(N*4);
    #define AT(x,y,z) g[(long)(z)*(ny+1)*(nx+1)+(long)(y)*(nx+1)+(x)]
    for(long i=0;i<N;i++)g[i]=1;
    #pragma omp parallel for schedule(dynamic,1)
    for(int bz=0;bz<nz/B;bz++)for(int by=0;by<ny/B;by++)for(int bx=0;bx<nx/B;bx++){V m=v(lo.x+(bx+.5f)*B*h,lo.y+(by+.5f)*B*h,lo.z+(bz+.5f)*B*h);float R=B*h*.87f+h;short k[220];int n=0;for(int i=0;i<s.n;i++)if(len(sub(s.p[i].bc,m))<s.p[i].br+R+.03f)k[n++]=i;if(!n)continue;
      for(int z=0;z<=B;z++)for(int y=0;y<=B;y++)for(int x=0;x<=B;x++){if((x==B&&bx<nx/B-1)||(y==B&&by<ny/B-1)||(z==B&&bz<nz/B-1))continue;int X=bx*B+x,Y=by*B+y,Z=bz*B+z;AT(X,Y,Z)=map(&s,k,n,v(lo.x+X*h,lo.y+Y*h,lo.z+Z*h),0);}}
    int*id=malloc((long)nx*ny*nz*4);int nv=0;V*vs=malloc(sizeof(V)*6000000);
    for(int z=0;z<nz;z++)for(int y=0;y<ny;y++)for(int x=0;x<nx;x++){long ii=(long)z*ny*nx+(long)y*nx+x;id[ii]=-1;float e[8];int in=0;for(int k=0;k<8;k++){e[k]=AT(x+(k&1),y+((k>>1)&1),z+(k>>2));in+=e[k]<0;}if(!in||in==8)continue;V p=v(0,0,0);int m=0;
      static const int E[12][2]={{0,1},{2,3},{4,5},{6,7},{0,2},{1,3},{4,6},{5,7},{0,4},{1,5},{2,6},{3,7}};for(int k=0;k<12;k++){int A=E[k][0],D=E[k][1];if((e[A]<0)==(e[D]<0))continue;float t=e[A]/(e[A]-e[D]);p=add(p,v(mixf(A&1,D&1,t),mixf((A>>1)&1,(D>>1)&1,t),mixf(A>>2,D>>2,t)));m++;}
      p=mul(p,1.f/m);vs[nv]=v(lo.x+(x+p.x)*h,lo.y+(y+p.y)*h,lo.z+(z+p.z)*h);id[ii]=nv++;}
    #define ID(x,y,z) id[(long)(z)*ny*nx+(long)(y)*nx+(x)]
    FILE*o=fopen(a[6],"wb");int nf=0;for(int z=1;z<nz;z++)for(int y=1;y<ny;y++)for(int x=1;x<nx;x++){float e=AT(x,y,z);for(int k=0;k<3;k++){float d=k==0?AT(x+1,y,z):k==1?AT(x,y+1,z):AT(x,y,z+1);if((e<0)==(d<0))continue;int q[4];
        if(k==0){q[0]=ID(x,y-1,z-1);q[1]=ID(x,y,z-1);q[2]=ID(x,y,z);q[3]=ID(x,y-1,z);}else if(k==1){q[0]=ID(x-1,y,z-1);q[1]=ID(x-1,y,z);q[2]=ID(x,y,z);q[3]=ID(x,y,z-1);}else{q[0]=ID(x-1,y-1,z);q[1]=ID(x,y-1,z);q[2]=ID(x,y,z);q[3]=ID(x-1,y,z);}
        int t[6]={q[0],q[1],q[2],q[0],q[2],q[3]};if(e>=0){int w=t[1];t[1]=t[2];t[2]=w;w=t[4];t[4]=t[5];t[5]=w;}fwrite(t,4,6,o);nf+=2;}}
    fclose(o);o=fopen(a[5],"wb");fwrite(vs,sizeof(V),nv,o);fclose(o);o=fopen(a[7],"w");fprintf(o,"%d %d\n",nv,nf);fclose(o);printf("%d %d\n",nv,nf);return 0;}
  FILE*o=fopen(a[4],"rb");fseek(o,0,SEEK_END);int n=ftell(o)/12;rewind(o);V*P=malloc(n*12);if(fread(P,12,n,o)!=(size_t)n)return 1;fclose(o);int w=8+s.n;float*r=malloc((long)n*w*4);short all[220];for(int i=0;i<s.n;i++)all[i]=i;
  #pragma omp parallel for schedule(dynamic,64)
  for(int i=0;i<n;i++){V p=P[i];const float e=.006f;int bi;map(&s,all,s.n,p,&bi);V N=nrm(v(map(&s,all,s.n,add(p,v(e,0,0)),0)-map(&s,all,s.n,sub(p,v(e,0,0)),0),map(&s,all,s.n,add(p,v(0,e,0)),0)-map(&s,all,s.n,sub(p,v(0,e,0)),0),map(&s,all,s.n,add(p,v(0,0,e)),0)-map(&s,all,s.n,sub(p,v(0,0,e)),0)));
    float ao=0,k=1;for(int j=1;j<=4;j++){float q=.045f*j;ao+=(q-map(&s,all,s.n,add(p,mul(N,q)),0))*k;k*=.7f;}ao=cl(1-ao*2.2f,.35f,1);const Mat*m=&MT[s.p[bi].m];V l=loc(&s.p[bi],p),C=colr(m,l);float*q=r+(long)i*w,g=m->pat==P_GLOW;
    float ht=g?1:(.86f+.28f*cl(hgt(m,l),0,1));q[0]=N.x;q[1]=N.y;q[2]=N.z;q[3]=C.x*ht;q[4]=C.y*ht;q[5]=C.z*ht;q[6]=g?1:ao;q[7]=g?1:m->pat==P_METAL?.35f:0;for(int j=0;j<s.n;j++)q[8+j]=sd(&s.p[j],p);}
  o=fopen(a[5],"wb");fwrite(&n,4,1,o);fwrite(&w,4,1,o);fwrite(r,4,(long)n*w,o);fclose(o);return 0;}
