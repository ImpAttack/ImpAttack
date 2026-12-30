"""The bats of the swarm, the whirlwind's mace, the thunder hammer, the rotten egg, its bugs and the roast chicken as m3d files (all from free CC0 Meshy models).
Run in the folder that holds bts/, mce/, ham/, egg/, btl/ and rch/ (each made by extract_glb, weld, qem and bake). 100 = one tile.
Frames 1-12 are a loop for the 3D view, so movements that only go to and fro start at frame 13."""
import os,sys,numpy as np
from PIL import Image
from m3 import write
def load(k):
    P=np.load(k+'/lp_LP.npy').astype(float);F=np.load(k+'/lp_LF.npy');uv=np.load(k+'/lp_uv.npy');col=np.array(Image.open(k+'/lp_col.png').convert('RGB')).astype(float);nr=np.array(Image.open(k+'/lp_nrm.png').convert('RGB')).astype(float)/127.5-1
    S=col.shape[0];C=np.zeros((len(P),3));N=C.copy();c=np.zeros(len(P));mid=uv.mean(1)
    for i in range(3):
        for t in(.08,.2,.32):
            q=uv[:,i]*(1-t)+mid*t;x=np.clip((q[:,0]*S).astype(int),0,S-1);y=np.clip((q[:,1]*S).astype(int),0,S-1);np.add.at(C,F[:,i],col[y,x]);np.add.at(N,F[:,i],nr[y,x]);np.add.at(c,F[:,i],1)
    return P,F,C/np.maximum(c,1)[:,None],N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-6)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
I=np.eye(3);lum=lambda C:(C@np.array([.3,.59,.11]))[:,None]
def rx(a):c,s=np.cos(a),np.sin(a);return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def ry(a):c,s=np.cos(a),np.sin(a);return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def rz(a):c,s=np.cos(a),np.sin(a);return np.array([[c,-s,0],[s,c,0],[0,0,1]])
at=lambda R,p,m=(0,0,0):np.c_[R,np.array(p)-R@np.array(p)+np.array(m)]
mul=lambda A,B:np.c_[A[:,:3]@B[:,:3],A[:,:3]@B[:,3]+A[:,3]]
def out(k,P,F,N,C,shine,glow,w,fr):
    n=len(P);w=np.c_[w,np.zeros((n,max(0,4-w.shape[1])))];J=np.argsort(-w,1)[:,:4];W=np.take_along_axis(w,J,1);b=len(fr[0]);J=np.where(W>0,J,0)
    write(k,P,F,N,np.clip(C,0,255),np.full(n,shine) if np.isscalar(shine) else shine,np.full(n,glow) if np.isscalar(glow) else glow,J,W,np.stack([np.stack(f) for f in fr]))
def bat():
    P,F,C,N=load('bts');head=(P[:,2]>.12)&(P[:,1]>-.45);eye=(C[:,0]-C[:,2]>18)&head
    P=P-np.array([0,-.5,0]);R=rx(np.radians(42));P=P@R.T;N=N@R.T;P[:,1]-=.05;K=36.;P*=K;x=P[:,0]/K
    m=lum(C)/60.;C=np.clip(np.array([96,40,48.])*(.35+m*1.5)+C*.5,0,255);wing=ss(.12,.3,abs(x))[:,None];C=C*(1-wing*.5)+wing*.5*np.array([150,44,38.])*(.4+m*1.4)
    C=(C*.6+lum(C)*np.array([.42,.36,.4])*.6)*.62;C[eye]=[255,60,30];g=np.where(eye,1.,0.)
    a=ss(.1,.24,x)-ss(.36,.6,x);b=ss(.36,.6,x);c=ss(.1,.24,-x)-ss(.36,.6,-x);d=ss(.36,.6,-x);w=np.c_[1-a-b-c-d,a,b,c,d]
    def pose(u,v,bob):
        B=at(I,(0,0,0),(0,bob,0));A=mul(B,at(rz(u),(.12*K,0,0)));L=mul(B,at(rz(-u),(-.12*K,0,0)));return [B,A,mul(A,at(rz(v),(.46*K,.1*K,0))),L,mul(L,at(rz(-v),(-.46*K,.1*K,0)))]
    fr=[pose(.1,0,0)]+[pose(.05+.42*np.cos(i/12*6.2832),.42*np.cos(i/12*6.2832-1.05),-2.6*np.cos(i/12*6.2832)) for i in range(12)]
    out('bts',P,F,N,C,.15,g,w,fr)
def mace():
    P,F,C,N=load('mce');y=P[:,1];hd=y>.6;P=np.c_[P[:,0],P[:,2],y];N=np.c_[N[:,0],N[:,2],N[:,1]] # along +z
    l=lum(C);teal=np.clip((C[:,2]-C[:,0]-5)/50,0,1)[:,None];C=C*(1-teal)+teal*np.array([190,150,84.])*(.4+l/200)
    st=hd[:,None];spike=np.clip((l-95)/70,0,1);C=np.where(st,(np.array([84,90,102.])*(.35+l/110))*(1-spike)+np.array([214,222,234.])*spike,C*1.15)
    H=2.35*100;Q=P.copy();Q[:,:2]*=H*np.where(hd,.86,1.15)[:,None];Q[:,2]=np.where(hd,(P[:,2]-.78)*H*.86,0);s=np.where(hd,1,np.clip((P[:,2]+.95)/(.6+.95),0,1)) # 0 at its end, 1 at the head
    Q[:,2]+=s*100;w=np.c_[1-s,s]
    # frame 13+i: the head i/20 * 2 tiles from the imp's hands
    fr=[[np.c_[I,[0,0,0]]]*2]*13+[[np.c_[I,[0,0,0]],np.c_[I,[0,0,i*10.-100]]] for i in range(21)]
    out('mce',Q,F,N,C*.6,np.where(hd,.75,.25),0.,w,fr)
def hammer():
    P,F,C,N=load('ham');y=P[:,1];hd=y>.66;P=np.c_[P[:,2],P[:,0],y];N=np.c_[N[:,2],N[:,0],N[:,1]] # the handle along +z, the head across it, up and down
    l=lum(C);C=np.where(hd[:,None],np.array([150,162,184.])*(.25+l/125),np.array([132,82,48.])*(.35+l/75));band=(y>.5)&~hd|(abs(y+.13)<.08)|(y<-.8);C[band]=(np.array([176,184,198.])*(.3+l/130))[band]
    H=118.;z=np.where(hd,(y-.83)*H+110,12+(y+.95)/(.66+.95)*(110-.17*H-12));Q=np.c_[P[:,0]*H*1.15,P[:,1]*H,z];Q[~hd,:2]*=.8
    # frame 13+i: the angle over the ground, -.35 to 2.35
    fr=[[np.c_[I,[0,0,0]]]]*13+[[np.c_[rx(-(-.35+i*.09)),[0,0,0]]] for i in range(31)]
    out('thm',Q,F,N,C*.5,np.where(hd,.7,.2),0.,np.ones((len(P),1)),fr)
def egg():
    P,F,C,N=load('egg');l=lum(C);crack=1-ss(70,125,l);rng=np.random.RandomState(4);D=rng.normal(size=(14,3));D/=np.linalg.norm(D,axis=1,keepdims=True);n=P/np.linalg.norm(P,axis=1,keepdims=True)
    blot=np.max(ss(.86,.95,n@D.T-.03*(np.arange(14)%4)),1)[:,None];C=np.array([226,214,170.])*(.42+l/250);C=C*(1-blot*.75)+blot*.75*np.array([116,134,52.])*(.5+l/300)
    C=C*(1-crack)+crack*np.array([150,235,40.]);Q=P*np.array([1,1,1])*25;Q[:,1]+=.95*25
    out('reg',Q,F,N,C*.6,.3,crack[:,0]*.4,np.ones((len(P),1)),[[np.c_[I,[0,0,0]]]])
def beetle():
    P,F,C,N=load('btl');x,y,z=P.T;K=15.;l=lum(C);C=C*.5+l*np.array([.52,.72,.2])*.75
    lg=ss(.36,.5,abs(x))*ss(-.5,-.66,y);tri=((z>.15)|(z<-.45))==(x>0);w=np.c_[1-lg,lg*tri,lg*~tri];Q=P*K;Q[:,1]+=.95*K
    def pose(a,b,u,v):return [np.c_[I,[0,abs(a)*.7,0]],np.c_[ry(a),[0,u,0]],np.c_[ry(b),[0,v,0]]]
    fr=[pose(0,0,0,0)]+[(lambda p:pose(.3*np.sin(p),-.3*np.sin(p),1.5*max(0,np.cos(p)),1.5*max(0,-np.cos(p))))(i/12*6.2832) for i in range(12)]
    out('btl',Q,F,N,C,.6,0.,w,fr)
def roast():
    P,F,C,N=load('rch');l=lum(C);C=(C*.75+l*.25)*np.array([.8,.72,.62]);Q=P*30.;Q[:,1]+=.95*30
    out('rch',Q,F,N,C,.55,0.,np.ones((len(P),1)),[[np.c_[I,[0,0,0]]]])
for f in sys.argv[1:] or ['bat','mace','hammer','egg','beetle','roast']:globals()[f]()
