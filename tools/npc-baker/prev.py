import sys,struct
from PIL import Image
def raw(p):
    b=open(p,'rb').read();w,h=struct.unpack('ii',b[:8]);return Image.frombuffer('RGBA',(w,h),b[8:],'raw','RGBA',0,1).copy()
if __name__=='__main__':
    ims=[]
    for n in sys.argv[2:]:
        a,b,c=[raw('raw/%s_%s.raw'%(n,k)) for k in 'wad'];ims.append((a,b,c))
    # per creature: walk facings 0,1,2,3,4,6 standing + 4 walk frames, attack row right-ish, death
    rows=[]
    for a,b,c in ims:
        s0=a.width//9;s1=b.width//8;s2=c.width//8
        r=Image.new('RGBA',(s0*7+s1*0,s0),(0,0,0,0))
        for i,(f,d) in enumerate([(8,0),(8,1),(8,2),(8,4),(8,7),(1,2),(5,1)]):r.paste(a.crop((f*s0,d*s0,f*s0+s0,d*s0+s0)),(i*s0,0))
        r2=Image.new('RGBA',(s1*8,s1),(0,0,0,0))
        for i,(f,d) in enumerate([(1,0),(3,0),(5,0),(7,0),(3,1),(6,1)]):r2.paste(b.crop((f*s1,d*s1,f*s1+s1,d*s1+s1)),(i*s1,0))
        for i,f in enumerate([3,7]):r2.paste(c.crop((f*s2,0,f*s2+s2,s2)),((6+i)*s1,0))
        rr=Image.new('RGBA',(r.width+r2.width,max(r.height,r2.height)),(0,0,0,0));rr.paste(r,(0,rr.height-r.height));rr.paste(r2,(r.width,0));rows.append(rr)
    W=max(r.width for r in rows);H=sum(r.height for r in rows);o=Image.new('RGBA',(W,H),(110,105,92,255));y=0
    for r in rows:o.alpha_composite(r,(0,y));y+=r.height
    o.convert('RGB').save(sys.argv[1])
