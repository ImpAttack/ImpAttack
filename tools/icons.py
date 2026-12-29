"""Cuts the painted 4 x 4 sheets into the skill icons of icons/. python tools/icons.py <folder with s1.png..s5.png and sheets.json>"""
import sys, os, json
import numpy as np
from PIL import Image, ImageFilter
D = sys.argv[1]; out = os.path.join(os.path.dirname(__file__), '..', 'icons'); n = 0
for i, L in enumerate(json.load(open(os.path.join(D, 'sheets.json')))):
    f = os.path.join(D, 's%d.png' % (i + 1))
    if not os.path.exists(f): continue
    im = Image.open(f).convert('RGB'); W = im.width / 4; e = W * .022
    for j, x in enumerate(L):
        k = x.split('|')[0]
        if k[0] == 'x': continue
        a, b = j % 4 * W, j // 4 * W
        c = im.crop((round(a + e), round(b + e), round(a + W - e), round(b + W - e))).resize((112, 112), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1, 60, 2)); c.save(os.path.join(out, k + '.webp'), quality=80, method=6); n += 1
print(n, 'icons', sum(os.path.getsize(os.path.join(out, q)) for q in os.listdir(out)) // 1024, 'KB')
