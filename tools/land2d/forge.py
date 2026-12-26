"""The machines of the Lava Forge in the normal view (land2d/forge.webp): pictures of the same free (CC0) models as land3d/forge (tools/land3d/things.py <work folder> forge).
  python tools/land2d/forge.py <work folder>
One sheet of 4 x 3 places, 378 x 297 each (3 times the game's 126 x 99 units; the foot of the machine at 63, 88), in the order of FDK in index.html."""
import sys, os, numpy as np
import props as K
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
K.SW, K.SH, K.CX, K.FT = 378, 297, 63, 88; OUT = K.OUT.replace('props.webp', 'forge.webp')
# model, width in units (40 = a tile), brightness
S = [('lbraz', 43, 1.35), ('mono', 58, 1.6), ('furn', 75, 2.0), ('valve', 62, 1.35), ('mcart', 45, 1.0), ('loco', 116, 2.1), ('lpil', 25, 1.3), ('boil', 38, 1.7), ('icage', 21, 2.0), ('wboil', 69, 1.3), ('ithr', 65, 2.6), ('pipes', 71, 1.3)]
if __name__ == '__main__':
    with ThreadPoolExecutor(4) as ex: I = list(ex.map(lambda s: K.shot((s[0], 0, ('w', s[1]), s[2], (1.15, .86, .70) if s[0] == 'furn' else (1, 1, 1))), S))
    o = np.zeros((K.SH * 3, K.SW * 4, 4))
    for i, a in enumerate(I): o[i // 4 * K.SH:(i // 4 + 1) * K.SH, i % 4 * K.SW:(i % 4 + 1) * K.SW] = a
    Image.fromarray((np.clip(o, 0, 1) * 255).astype(np.uint8), 'RGBA').save(OUT, quality=86, method=6); print(os.path.getsize(OUT) // 1024, 'KB')
