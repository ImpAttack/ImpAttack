import sys,os
from concurrent.futures import ThreadPoolExecutor
from prev import raw
import os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','npc','')
def one(a):
    n,k=a;im=raw('raw/%s_%s.raw'%(n,k));os.makedirs(R+n,exist_ok=True)
    im.save(R+n+'/%s.webp'%k,quality=82,method=6);im.save(R+n+'/%s.avif'%k,quality=48,speed=4);return im.size
N=" ".join(sys.argv[1:]).split() or "ram stalker halberd grenadier eagle vulture scorpion cobra raider croc monkey djinn cannibal blowpipe priest jaguar vine sentinel bulwark mortar nightblade executioner commander idol emberhound cindersmith bellows lavaserpent cinderbat slaggolem clockwork powder slagking smelter wyrm".split()
with ThreadPoolExecutor(20) as p:list(p.map(one,[(n,k) for n in N for k in('walk','attack','death')]))
print('packed')
