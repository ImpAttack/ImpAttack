# the mouse cursor's pictures from hand.js, tilted and with a dark edge: python tools/cursor/pack.py <folder with hand.png>
#   cursor/imp1-3.png  the hand in its own colours (1x, 2x, 3x), shown until cursor.js has coloured it
#   cursor/hand.png    what cursor.js colours for the imp and the skin you have on (3x): red = light and shade, green = how much skin, blue = how much wristband, neither = claw or edge
# prints where the claw's tip is and the line that parts the two halves of a two-coloured hand, in points of the 1x picture
import math, os, sys
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
from scipy.ndimage import distance_transform_edt as edt
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'cursor')
os.makedirs(R, exist_ok=True)
SIZE, TILT = 46, 24
m = Image.open(os.path.join(sys.argv[1], 'hand.png')).convert('RGBA').crop((0, 0, 800, 1192))  # nothing below the wristband
a = np.asarray(m).astype(float) / 255; rgb = a[..., :3]; sat = 1 - rgb.min(2) / (rgb.max(2) + 1e-6); y, x = np.mgrid[0:1192, 0:800]
soft = lambda v, r: np.asarray(Image.fromarray((v * 255).astype('uint8')).filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.GaussianBlur(r))).astype(float) / 255
claw = soft(((((x > 270) & (x < 392) & (y < 274)) | ((x < 185) & (y > 470) & (y < 634))) & (sat < .5)).astype(float), 1.5); band = (y >= 1040).astype(float); skin = (1 - claw) * (1 - band)
lum = (rgb * [.3, .59, .11]).sum(2); on = a[..., 3] > .9; mid = np.median(lum[on & (skin > .9)])
# the small lumps and folds drawn stronger, or they are lost at this size
im = lambda r: np.asarray(Image.fromarray((np.clip(np.where(on, lum, mid), 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r))).astype(float) / 255
lum = np.where(band > 0, lum * 1.5, np.where(claw > .5, lum * 1.3, .53 + (im(5) - mid) * 2.3 + (im(5) - im(26)) * 2.4))
code = Image.fromarray((np.dstack([np.clip(lum, 0, 1), skin, band, a[..., 3]]) * 255).astype('uint8'), 'RGBA')
def tilt(m):
    c = Image.new('RGBA', (2000, 2000)); c.alpha_composite(m, (600, 380)); return c.convert('RGBa').rotate(TILT, Image.BICUBIC).convert('RGBA')
box = tilt(m).getchannel('A').point(lambda v: 255 if v > 90 else 0).getbbox()
def pic(m, k):
    S, p = SIZE * k, 2 * k; c = tilt(m).crop(box); q = c.convert('RGBa').resize((round(c.width * (S - 2 * p) / c.height), S - 2 * p), Image.LANCZOS).convert('RGBA'); o = Image.new('RGBA', (34 * k, S)); o.alpha_composite(q, (p, p)); return o
def edge(o, col, k):
    big = o.getchannel('A').resize((o.width * 4, o.height * 4), Image.BICUBIC); d = edt(np.asarray(big) < 128) / 4; r = Image.fromarray((np.clip(1.15 * k - d + .5, 0, 1) * 255).astype('uint8')).resize(o.size, Image.BOX)
    z = Image.new('RGBA', o.size); z.paste(col + (255,), mask=r); z.alpha_composite(o); return z
c = ImageEnhance.Contrast(ImageEnhance.Brightness(m).enhance(1.08)).enhance(1.12)
for k in (1, 2, 3): edge(pic(c, k).filter(ImageFilter.UnsharpMask(.6 * k, 70, 0)), (22, 8, 4), k).save(os.path.join(R, f'imp{k}.png'), optimize=True)
edge(pic(code, 3), (0, 0, 0), 3).save(os.path.join(R, 'hand.png'), optimize=True)
f = (SIZE - 4) / (box[3] - box[1]); t = math.radians(TILT)
def at(px, py): u, v = px + 600 - 1000, py + 380 - 1000; return 2 + (u * math.cos(t) + v * math.sin(t) + 1000 - box[0]) * f, 2 + (-u * math.sin(t) + v * math.cos(t) + 1000 - box[1]) * f
print('tip', at(326, 36), 'parting', at(395, 300), at(440, 1192))
