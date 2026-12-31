"""Adds the flapping frames to m3d/chk.bin (after weapon-models.py made it): 22-29, one beat of the wings, body leaning forward, legs hanging. Run in the game's folder; running it twice changes nothing"""
import gzip,json,struct,numpy as np
f='m3d/chk.bin';b=gzip.decompress(open(f,'rb').read());n=struct.unpack('<I',b[:4])[0];h=json.loads(b[4:4+n]);nb=h['nb'];K=50.
o=4+n+h['nv']*24+h['nt']*6;o+=-o%4;M=np.frombuffer(b[o:],'<i2').reshape(-1,nb,3,4)[:22]
I=np.eye(3)
def rx(a):c,s=np.cos(a),np.sin(a);return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def rz(a):c,s=np.cos(a),np.sin(a);return np.array([[c,-s,0],[s,c,0],[0,0,1]])
at=lambda R,p,m=(0,0,0):np.c_[R,np.array(p)-R@np.array(p)+np.array(m)]
mul=lambda A,B:np.c_[A[:,:3]@B[:,:3],A[:,:3]@B[:,3]+A[:,3]]
fr=[]
for i in range(8):
    a=i/8*2*np.pi;w=.95+.8*np.sin(a);B=mul(at(I,(0,0,0),(0,-.05*np.cos(a),0)),at(rx(.2),(0,-.8,.18)))
    q=[B,mul(B,at(rx(-.2),(0,.05,.3))),mul(B,at(rz(w),(.42,0,.3))),mul(B,at(rz(-w),(-.42,0,.3)))]+[at(rx(.75+.12*np.sin(a+s)),(s*.2,-.74,.18)) for s in(1,-1)]+[mul(B,at(rx(.25),(0,-.1,-.45)))]
    fr.append(np.stack(q))
A=np.stack(fr);A[...,3]*=K
# the body is stored standing on the floor: the same lift as in weapon-models.py
A[...,1,3]+=.95*K;A[...,:3]*=8192;A[...,3]*=200
# points are stored with y up from the middle, so the lift sits in the matrix only
M=np.concatenate([M,np.round(A).astype('<i2')]);h['nf']=len(M);j=json.dumps(h,separators=(',',':')).encode();j+=b' '*(-(4+len(j))%4)
c=struct.pack('<I',len(j))+j+b[4+n:4+n+h['nv']*24+h['nt']*6];c+=b'\0'*(-len(c)%4)+M.tobytes();open(f,'wb').write(gzip.compress(c,9,mtime=0));print(h,len(c))
