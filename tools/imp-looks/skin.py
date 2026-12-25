"""skin.py <imp><n> [pv|bake]: an imp in one of its cosmetics. Body = the imp's own rig; pieces = <id>_add.png (mesh), _pc, _pn; _col = recoloured skin."""
# KIT = the imp rig kit's folder (kit.py, moves.py and one folder of rig data per imp); LOOKS_OUT = where export.js wrote its files
import sys,os,json,shutil;T=os.path.dirname(os.path.abspath(__file__));H=os.environ['KIT'];sys.path.insert(0,H)
import numpy as np;from PIL import Image
import kit;from moves import moves
O=os.environ['LOOKS_OUT']+'/';G=os.path.abspath(T+'/../..')+'/'
def load(id):
    n=id[:-1];os.chdir(H+'/'+n);s=kit.Rig(n);m=s.m;b=open(O+id+'_add.png','rb').read();k=int(np.frombuffer(b,np.int32,4)[1]);o=16
    ps=np.frombuffer(b,np.int16,3*k,o).reshape(-1,3)/16384;o+=6*k;uv=np.frombuffer(b,np.uint16,2*k,o).reshape(-1,2)/65535;o+=4*k;jt=np.frombuffer(b,np.uint8,4*k,o).reshape(-1,4);o+=4*k;wt=np.frombuffer(b,np.uint8,4*k,o).reshape(-1,4)/255
    c=O+id+'_col.png';body=np.array(Image.open(c).convert('RGB')) if os.path.exists(c) else m.col
    def at(a,p,f):x=np.zeros((2048,2048,3),np.uint8);x[:]=f;x[:1024,:1024]=a;x[:1024,1024:]=np.array(Image.open(O+id+p).convert('RGB'));return np.ascontiguousarray(x)
    m.col=at(body,'_pc.png',(90,80,70));m.nrm=at(m.nrm,'_pn.png',(128,128,255));A=lambda x,t:np.ascontiguousarray(x,t)
    m.uv=A(np.concatenate([m.uv*.5,uv*.5+[.5,0]]),np.float32);m.pos=A(np.concatenate([m.pos,ps]),np.float32);m.jt=A(np.concatenate([m.jt,jt]),np.uint8);m.wt=A(np.concatenate([m.wt,wt]),np.float32);return s,body
def cuts(im,ND,S,n):T=im.reshape(ND,S,n,S,4)[...,3];return[int((x>40).sum()) for x in(T[:,0],T[:,-1],T[...,0],T[...,-1])]
if __name__=='__main__':
    id=sys.argv[1];s,body=load(id);A=moves(s)
    if sys.argv[2]=='pv':
        R=[]
        for k in('idle','walk','dig','kick','buff','hurt','flex','death'):
            f,N,ND,S,gnd=A[k]
            if k=='idle':R.append(np.concatenate([kit.over(s.shot(s.mats(f(0),gnd),200,a,2)) for a in range(0,360,45)],1))
            else:R.append(np.concatenate([kit.over(s.shot(s.mats(f(i/8 if k in('walk','dig') else i/7),gnd),200,30,2)) for i in range(8)],1))
        Image.fromarray(np.concatenate(R,0)).save(O+'pv_'+id+'.png');sys.exit()
    out=G+id[:-1]+'/'+id[-1]+'/';os.makedirs(out,exist_ok=True);info={}
    for k,(f,N,ND,S,gnd) in A.items():
        if k=='idle':continue
        fr=[s.mats(f(i/N if k in('walk','dig') else i/(N-1)),gnd) for i in range(N)]
        if k in('walk','dig'):fr.append(s.mats(A['idle'][0](0),'foot'))
        im=np.zeros((ND*S,len(fr)*S,4),np.uint8)
        for a in range(ND):
            for i,M in enumerate(fr):im[a*S:a*S+S,i*S:i*S+S]=s.shot(M,S,a*360/ND)
        Image.fromarray(im).save(out+k+'.avif',quality=45,speed=4);info[k]=cuts(im,ND,S,len(fr))
        if k=='walk':
            a=Image.fromarray(im).crop((im.shape[1]-S,2*S,im.shape[1],3*S));bb=a.getbbox();w=max(bb[2]-bb[0],bb[3]-bb[1])+4;x=(bb[0]+bb[2])//2;y=(bb[1]+bb[3])//2;a.crop((x-w//2,y-w//2,x+w//2,y+w//2)).resize((96,96),Image.LANCZOS).save(out+'face.webp',quality=80,method=6)
    import base64
    open(out+'add.txt','w').write(base64.b64encode(open(O+id+'_add.png','rb').read()).decode())
    for a,b,q in(('_pc.png','pc.webp',86),('_pn.png','pn.webp',84)):Image.open(O+id+a).convert('RGB').save(out+b,quality=q,method=6)
    if os.path.exists(O+id+'_col.png'):Image.fromarray(body).save(out+'col.webp',quality=82,method=6)
    print(id,'cut',{k:v for k,v in info.items() if sum(v)},sum(os.path.getsize(out+f) for f in os.listdir(out))//1024,'KB')
