"""The chicken, the bone boomerang and the horseshoe magnet as m3d files. Run in the folder that holds chk/, bmr/ and hmg/ (each made by extract_glb, weld, qem, split and bake).
100 = one tile. Chicken frames: 0 standing, 1-12 running, 13-20 pecking, 21 stomped flat"""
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
I=np.eye(3)
def rx(a):c,s=np.cos(a),np.sin(a);return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def ry(a):c,s=np.cos(a),np.sin(a);return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def rz(a):c,s=np.cos(a),np.sin(a);return np.array([[c,-s,0],[s,c,0],[0,0,1]])
at=lambda R,p,m=(0,0,0):np.c_[R,np.array(p)-R@np.array(p)+np.array(m)]
mul=lambda A,B:np.c_[A[:,:3]@B[:,:3],A[:,:3]@B[:,3]+A[:,3]]
def still(k,P,F,N,C,shine):
    n=len(P);write(k,P,F,N,C,np.full(n,shine) if np.isscalar(shine) else shine,np.zeros(n),np.zeros((n,4),int),np.tile([1.,0,0,0],(n,1)),np.c_[I,np.zeros(3)][None,None])
def chicken():
    P,F,C,N=load('chk');K=50.;x,y,z=P.T;w=np.zeros((len(P),7))
    w[:,1]=ss(.0,.3,y)*ss(-.3,-.05,z);w[:,6]=ss(-.35,-.62,z);wg=ss(.42,.5,abs(x))*ss(-.47,-.38,y)*ss(.12,.02,y)
    w[:,2]=wg*(x>0);w[:,3]=wg*(x<0);lg=ss(-.77,-.82,y);w[:,4]=lg*(x>0);w[:,5]=lg*(x<0);w[:,1:]*=(1/np.maximum(1,w[:,1:].sum(1)))[:,None];w[:,0]=1-w[:,1:].sum(1)
    J=np.argsort(-w,1)[:,:4];W=np.take_along_axis(w,J,1)
    fr=[]
    def pose(bob=0,roll=0,pitch=0,head=(0,0),flap=0,legs=((0,0),(0,0)),tail=0):
        B=mul(at(I,(0,0,0),(0,bob,0)),at(rz(roll)@rx(pitch),(0,-.8,.18)));o=[B,mul(B,at(rx(head[0]),(0,.05,.3),(0,0,head[1]))),mul(B,at(rz(flap),(.42,0,.3))),mul(B,at(rz(-flap),(-.42,0,.3)))]
        for s,(a,l) in zip((1,-1),legs):o.append(at(rx(a),(s*.2,-.74,.18),(0,l+bob*.4,-np.sin(a)*.22)))
        o.append(mul(B,at(rx(tail),(0,-.1,-.45))));fr.append(np.stack(o))
    pose()
    for i in range(12):
        a=i/12*2*np.pi;s,c=np.sin(a),np.cos(a);pose(.05+.05*abs(s),.09*s,.14,(-.08+.1*np.cos(2*a),.05*np.cos(2*a)),.45+.35*np.sin(2*a),((-.75*s,.12*max(0,c)),(.75*s,.12*max(0,-c))),.12*np.cos(2*a))
    for i in range(8):
        k=np.sin(np.pi*(i+.5)/8);pose(0,0,.42*k,(.75*k,.05*k),.12*k,((0,0),(0,0)),-.25*k)
    # stomped: over on its side, wing up, and flat as a plate
    L=np.diag([1.16,.13,1.16])@rz(np.pi/2);one=np.c_[L,np.array([0,-.95+.075,0])];fr.append(np.stack([one]*7))
    M=np.stack(fr);P=P*K;M=M.copy();M[...,3]*=K;M[...,1,3]+=.95*K;C=np.clip(C*np.array([.9,.885,.85]),0,255);write('chk',P,F,N,C,np.full(len(P),.05),np.zeros(len(P)),J,W,M)
def boomerang():
    P,F,C,N=load('bmr');l=(C@np.array([.3,.55,.15]))/255;red=np.clip((C[:,0]-C[:,1]-25)/70,0,1);t=np.clip(.12+l*1.15+red*.28,0,1)[:,None]
    a,b,c=np.array([70,52,38.]),np.array([186,164,126.]),np.array([246,236,210.]);B=np.where(t<.45,a+(b-a)*t/.45,b+(c-b)*(t-.45)/.55)
    mid=np.array([0,-.5,0]);Q=P-mid;P=np.c_[Q[:,2],Q[:,0]*1.7,-Q[:,1]]*45;N=np.c_[N[:,2],N[:,0],-N[:,1]];P=P+N*2.4;still('bmr',P,F,N,B,.12)
def magnet():
    P,F,C,N=load('hmg');T=P[F];fn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);fn/=np.maximum(np.linalg.norm(fn,axis=1,keepdims=True),1e-9);m=T.mean(1)
    steel=m[:,1]>.57;V=[];U={};G=np.zeros_like(F)
    # corners belong to one paint and one side: sharp edges between the red and the steel, and round the bar
    for f in range(len(F)):
        n=fn[f];s=int(np.argmax([abs(n[2]),np.hypot(n[0],n[1])]))
        for i in range(3):
            q=(int(F[f,i]),bool(steel[f]),s,1 if n[2]>0 else 0) if s==0 else (int(F[f,i]),bool(steel[f]),s,round(np.arctan2(n[1],n[0])/.8))
            if q not in U:U[q]=len(V);V.append([F[f,i],steel[f],np.zeros(3)])
            G[f,i]=U[q];V[U[q]][2]+=n
    P=P[[v[0] for v in V]];st=np.array([v[1] for v in V]);N=np.array([v[2] for v in V]);N/=np.linalg.norm(N,axis=1,keepdims=True);sh=(.82+.18*np.clip(P[:,1]*.6+.6,0,1))[:,None]
    C=np.where(st[:,None],np.array([214,220,228.]),np.array([206,28,36.]))*sh
    # poles down: it leans back a little, so its shape shows from above
    P=P*np.array([1,1,1.35]);P[:,1]+=.95;P=P@rx(-.42).T;P[:,1]-=P[:,1].min();P[:,2]-=(P[:,2].min()+P[:,2].max())/2;still('hmg',P*37,G,N@rx(-.42).T,C,np.where(st,.75,.5))
chicken();boomerang();magnet()
