"""Creatures as small 3D files for the turning camera: m3/<kind>.bin
   m3.py mesh <kind> <folder>   from a rigged model folder (lp_*.npy, rig.py, anim.py)
   m3.py code <kind> <name>     from the code-made creatures (mesh.c), run from a folder holding mesh.exe and qem.exe
   (mesh.exe: gcc -O3 -fopenmp mesh.c; qem.exe: any quadric edge-collapse tool that reads w_pos.bin, w_idx.bin, w_meta.txt and writes the two files named). The result is gzipped into m3d/
File: uint32 header length, JSON header {nv,nt,nb,nf}, vertices (24 bytes: pos int16x3 /200 px, normal int8x3, shine u8, colour u8x3, glow u8, bones u8x4, weights u8x4, 2 pad), triangles uint16, matrices int16 (nf x nb x 12; turn /8192, move /200 px)
Frames: 0 standing, 1-12 walking, 13-20 attack, 21-28 falling. "px" = pixels in a 128 px picture cell, so a creature keeps the size (D) it has in the normal view."""
import sys,os,json,struct,subprocess,difflib
import numpy as np
OUT=os.environ.get('M3OUT','.')
def write(kind,P,F,N,C,shine,glow,J,W,M):
    nv,nt,nf,nb=len(P),len(F),M.shape[0],M.shape[1];assert nb<=32 and nv<65536,(nb,nv)
    w=np.maximum(0,W);w/=w.sum(1,keepdims=True);w8=np.floor(w*255+.5).astype(int);w8[np.arange(nv),w8.argmax(1)]+=255-w8.sum(1)
    # neighbours next to each other in the file: better vertex cache and smaller when zipped
    o=np.argsort(F.min(1),kind='stable');F=F[o]
    d=np.zeros(nv,np.dtype([('p','<i2',3),('n','i1',3),('s','u1'),('c','u1',3),('g','u1'),('j','u1',4),('w','u1',4),('z','<u2')]))
    assert np.abs(P).max()<163,np.abs(P).max();d['p']=np.round(P*200);d['n']=np.round(np.clip(N,-1,1)*127);d['s']=np.round(np.clip(shine,0,1)*255);d['c']=np.clip(np.round(C),0,255);d['g']=np.round(np.clip(glow,0,1)*255);d['j']=J;d['w']=w8
    m=M.reshape(nf,nb,3,4).copy();m[...,:3]*=8192;m[...,3]*=200;assert np.abs(m).max()<32767,(np.abs(m[...,:3]).max()/8192,np.abs(m[...,3]).max()/200)
    h=json.dumps(dict(nv=nv,nt=nt,nb=nb,nf=nf),separators=(',',':')).encode();h+=b' '*(-(4+len(h))%4)
    b=struct.pack('<I',len(h))+h+d.tobytes()+F.astype('<u2').tobytes();b+=b'\0'*(-len(b)%4)+np.round(m).astype('<i2').tobytes()
    open(os.path.join(OUT,kind+'.bin'),'wb').write(b);import gzip;print(kind,'verts',nv,'tris',nt,'bones',nb,'KB',len(b)//1024,'zipped',len(gzip.compress(b))//1024)
def stretch(P,F,J,W,M):
    """how far each triangle's longest edge is pulled out in the worst frame"""
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);L0=np.linalg.norm(P[e[:,0]]-P[e[:,1]],axis=1);worst=np.zeros(len(e));add=np.zeros(len(e));H=np.c_[P,np.ones(len(P))]
    for f in range(len(M)):
        A=M[f].reshape(-1,3,4);Q=np.einsum('vk,vkij,vj->vi',W,A[J],H);l=np.linalg.norm(Q[e[:,0]]-Q[e[:,1]],axis=1);worst=np.maximum(worst,l/np.maximum(L0,1e-4));add=np.maximum(add,l-L0)
    return worst.reshape(3,-1).max(0),add.reshape(3,-1).max(0)
def mesh(kind,folder):
    os.chdir(folder);sys.path.insert(0,folder);import rig,anim
    from PIL import Image
    P=np.load('lp_LP.npy').astype(np.float64);F=np.load('lp_LF.npy');uv=np.load('lp_uv.npy');col=np.array(Image.open('lp_col.png').convert('RGB')).astype(float);nrm=np.array(Image.open('lp_nrm.png').convert('RGB')).astype(float)/127.5-1
    u,inv=np.unique(np.round(P,6),axis=0,return_inverse=True);S=col.shape[0];nv=len(P)
    J,W=rig.weights(P.astype(np.float32),F)
    C=np.zeros((nv,3));N=np.zeros((nv,3));c=np.zeros(nv);mid=uv.mean(1)
    for k in range(3):
        for t in(.08,.2,.32):
            q=uv[:,k]*(1-t)+mid*t;x=np.clip((q[:,0]*S).astype(int),0,S-1);y=np.clip((q[:,1]*S).astype(int),0,S-1);np.add.at(C,F[:,k],col[y,x]);np.add.at(N,F[:,k],nrm[y,x]);np.add.at(c,F[:,k],1)
    used=c>0;C/=np.maximum(c,1)[:,None];N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-6)
    fr=[anim.stand()]+[anim.walk(i/12) for i in range(12)]
    if hasattr(anim,'attack'):fr+=[anim.attack((i+.5)/8 if kind=='grd' else i) for i in range(8)]+[anim.death(i/7) for i in range(8)]
    M=np.stack([rig.skin(*x[:2]) for x in fr]).astype(np.float64)
    fix=np.cumsum(used)-1;P,C,N,J,W,F=P[used],C[used],N[used],np.asarray(J)[used],np.asarray(W)[used],fix[F]
    s,a=stretch(P,F,J,W,M);bad=(s>4)&(a>.12);print('  pulled triangles taken out:',bad.sum());F=F[~bad]
    # feet on the ground (y=0) in the picture's own scale
    k=SCALE_A;H=np.c_[P,np.ones(len(P))];Q=np.einsum('vk,vkij,vj->vi',W,M[0].reshape(-1,3,4)[J],H);g=float(os.environ.get('FEET',Q[:,1].min()))
    P=P*k;M=M.reshape(len(M),-1,3,4);M[...,3]*=k;P[:,1]-=0;M[...,1,3]-=g*k
    lum=C.mean(1);write(kind,P,F,N,C,np.zeros(len(P)),np.zeros(len(P)),J,W,M)
SCALE_A=.84*64/1.15
# ---------------- code-made creatures ----------------
def prims(b):
    o=0;fr=[]
    while o<len(b):n=struct.unpack_from('<i',b,o)[0];fr.append(np.frombuffer(b,'<f4',n*18,o+4).reshape(n,18));o+=4+n*72
    return fr
def pts(q):
    """4 points that move with a part"""
    a=q[:,1:4];cap=q[:,0]==0;s=np.maximum(q[:,16:17],.03);X=np.stack([a,a+q[:,7:10]*s,a+q[:,10:13]*s,a+q[:,13:16]*s],1);b=q[:,4:7];X[cap]=np.stack([a,b,(a+b)/2,a],1)[cap];return X
def fit(A,B):
    """turn + move taking points A (n,3) to B (f,n,3)"""
    ca=A.mean(0);cb=B.mean(1);H=np.einsum('ni,fnj->fij',A-ca,B-cb[:,None])+1e-7*np.eye(3);U,_,V=np.linalg.svd(H);d=np.sign(np.linalg.det(np.einsum('fji,fkj->fik',V,U)));D=np.tile(np.eye(3),(len(B),1,1));D[:,2,2]=d
    R=np.einsum('fji,fjk,flk->fil',V,D,U);t=cb-np.einsum('fij,j->fi',R,ca);e=np.linalg.norm(np.einsum('fij,nj->fni',R,A)+t[:,None]-B,axis=2).max();return R,t,e
def code(kind,name,rest=None,tris=6000,cell=.009,small=1.0):
    run=lambda*a:subprocess.run(['./mesh.exe',*map(str,a)],check=True,capture_output=True,text=True).stdout
    T=kind+'_';run('prims',name,T+'p');fr=prims(open(T+'p','rb').read());best=None
    for r in([rest] if rest is not None else [0,4,17,20]):
        R0=fr[r];n=len(R0);key=[(int(q[0]),int(q[17])) for q in R0];X=np.zeros((len(fr),n,4,3));ok=np.zeros((len(fr),n),bool)
        for f,q in enumerate(fr):
            if len(q)==n:X[f]=pts(q);ok[f]=1
            else:
                k2=[(int(z[0]),int(z[17])) for z in q];Y=pts(q)
                for a,b,m in difflib.SequenceMatcher(None,key,k2,False).get_matching_blocks():X[f,a:a+m]=Y[b:b+m];ok[f,a:a+m]=1
        good=ok.all(1);A=X[r]
        cl=[[i] for i in range(n)];ff=np.where(good)[0]
        err=lambda c:fit(A[c].reshape(-1,3),X[ff][:,c].reshape(len(ff),-1,3))[2]
        E=np.full((n,n),9.);
        for i in range(n):
            for j in range(i+1,n):E[i,j]=err([i,j])
        live=list(range(n))
        while len(live)>1:
            i,j=np.unravel_index(E.argmin(),E.shape);e=E[i,j]
            if e>(.004 if len(live)<=31 else 1):break
            cl[i]=cl[i]+cl[j];live.remove(j);E[j,:]=9;E[:,j]=9
            for k in live:
                if k!=i:a,b=min(i,k),max(i,k);E[a,b]=err(cl[i]+cl[k])
            last=e
        cl=[cl[i] for i in live];M=np.zeros((len(fr),len(cl),3,4))
        for b,c in enumerate(cl):
            R,t,e=fit(A[c].reshape(-1,3),X[:,c].reshape(len(fr),-1,3))
            for f in np.where(~good)[0]:
                m=[i for i in c if ok[f,i]]
                if m:R[f],t[f]=[z[0] for z in fit(A[m].reshape(-1,3),X[f:f+1,m].reshape(1,-1,3))[:2]]
                else:R[f],t[f]=R[f-1],t[f-1]
            if len(c)==1 and R0[c[0],0]==0: # a lone limb may also grow longer or shorter
                a,b2=A[c[0],0],A[c[0],1];l=np.linalg.norm(b2-a);d=(b2-a)/max(l,1e-6)
                for f in range(len(fr)):
                    s=np.linalg.norm(X[f,c[0],1]-X[f,c[0],0])/max(l,1e-3);s=np.clip(s,.3,3);Q=R[f]@(np.eye(3)+(s-1)*np.outer(d,d));m=(a+b2)/2;t[f]=X[f,c[0]].mean(0)*0+(X[f,c[0],0]+X[f,c[0],1])/2-Q@m;R[f]=Q
            M[:,b,:,:3]=R;M[:,b,:,3]=t
        run('solid',name,r,cell,T+'w_pos',T+'w_idx',T+'w_meta');d=T+'q';os.makedirs(d,exist_ok=True)
        for x in('w_pos','w_idx'):os.replace(T+x,d+'/'+x+'.bin')
        os.replace(T+'w_meta',d+'/w_meta.txt');subprocess.run([os.path.abspath('qem.exe'),str(tris),'lp_pos.bin','lp_idx.bin'],cwd=d,check=True,capture_output=True)
        P=np.fromfile(d+'/lp_pos.bin','<f4').reshape(-1,3).astype(float);F=np.fromfile(d+'/lp_idx.bin','<i4').reshape(-1,3)
        run('shade',name,r,d+'/lp_pos.bin',T+'s');b=open(T+'s','rb').read();nv,w=struct.unpack_from('<2i',b);Q=np.frombuffer(b,'<f4',nv*w,8).reshape(nv,w);D=np.stack([Q[:,8:][:,c].min(1) for c in cl],1)
        W=np.exp(-np.maximum(0,D-D.min(1,keepdims=True))/.012);J=np.argsort(-W,1)[:,:4];W=np.take_along_axis(W,J,1);W[W<.03]=0;W/=W.sum(1,keepdims=True)
        if J.shape[1]<4:J=np.pad(J,((0,0),(0,4-J.shape[1])));W=np.pad(W,((0,0),(0,4-W.shape[1])))
        s,a=stretch(P,F,J,W,M);bad=(s>3)&(a>.07);ar=np.linalg.norm(np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]),axis=1)/2;score=ar[bad].sum()/ar.sum()
        print(' ',kind,'from frame',r,'bones',len(cl),'pulled area %.3f'%score,'fit',round(float(last),3))
        if best is None or score<best[0]-.002:best=(score,P,F[~bad],Q.copy(),J,W,M)
        if score<.004:break
    _,P,F,Q,J,W,M=best;k=52*small;u=np.unique(F);fix=np.zeros(len(P),int);fix[u]=np.arange(len(u));P,Q,J,W,F=P[u],Q[u],J[u],W[u],fix[F]
    C=255*np.clip(Q[:,3:6]*np.where(Q[:,7:8]==1,1,1.25),0,1)**(1/2.2)*(.35+.65*Q[:,6:7]);glow=(Q[:,7]==1).astype(float);shine=np.where(Q[:,7]==1,0,Q[:,7]*2.5)
    P=P*k;M[...,3]*=k;write(kind,P,F,Q[:,:3],C,shine,glow,J,W,M)
if __name__=='__main__':
    if sys.argv[1]=='mesh':OUT=os.path.abspath(OUT);mesh(sys.argv[2],os.path.abspath(sys.argv[3]))
    else:code(sys.argv[2],sys.argv[3],**json.loads(sys.argv[4] if len(sys.argv)>4 else '{}'))
