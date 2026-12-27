# the pictures of hand.js in one, smaller, for the game: python tools/sticks/pack.py <folder with the png files> <pixels per unit they were made with>
# prints the table PIC of sticks.js: name: [x, y, width, height in the picture, left, top in units of the hand]
import json, os, sys
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'sticks')
os.makedirs(R, exist_ok=True)
U, K, W = 300, float(sys.argv[2]), 1560
ims, tab, x, y, row = [], {}, 0, 0, 0
for n in ['back', 'front'] + ['b%d' % i for i in range(7)] + ['loose', 'face']:
    m = Image.open(os.path.join(sys.argv[1], n + '.png')).convert('RGBa'); m = m.resize((round(m.width * U / K), round(m.height * U / K)), Image.LANCZOS).convert('RGBA')
    bx = m.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox(); c = m.crop(bx); l, t = (-.26, 1.04) if n in ('loose', 'face') else (-1.95, 2.05)
    ims.append((n, c, round(l + bx[0] / U, 4), round(t - bx[1] / U, 4)))
for n, c, l, t in sorted(ims, key=lambda q: -q[1].height):
    if x + c.width + 2 > W: x, y, row = 0, y + row + 2, 0
    tab[n] = [x, y, c.width, c.height, l, t]; x += c.width + 2; row = max(row, c.height)
o = Image.new('RGBA', (W, y + row))
for n, c, l, t in ims: o.paste(c, tuple(tab[n][:2]))
o.save(os.path.join(R, 'hand.webp'), quality=84, method=6)
print(json.dumps(tab, separators=(',', ':')))
