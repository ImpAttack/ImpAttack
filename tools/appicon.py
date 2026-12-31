"""The app icon (app/icon-*.png): the lit bomb in Diggler's hand beside Swoop and the purple imp, from our own sign-in picture (art/signin-tall.webp), with Diggler's ear painted out.   python tools/appicon.py"""
import os
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFilter
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
t = Image.open(os.path.join(R, 'art/signin-tall.webp')).convert('RGB'); X, Y, W = 98, 466, 354
m = Image.new('L', t.size, 0); d = ImageDraw.Draw(m)
d.polygon([(397, 556), (402, 546), (425, 542), (470, 545), (520, 560), (520, 665), (478, 655), (452, 628), (440, 600), (425, 578), (405, 565)], fill=255)   # the ear
d.polygon([(432, 473), (450, 455), (500, 430), (500, 480), (440, 482)], fill=255)   # the tip of a horn
d.polygon([(424, 800), (432, 782), (440, 772), (470, 760), (480, 830), (420, 830)], fill=255)   # the cap of a flask
q = np.asarray(t)[380:840, 180:560][:, :, ::-1].copy(); k = np.asarray(m)[380:840, 180:560]
f = cv2.inpaint(q, k, 5, cv2.INPAINT_TELEA); s = cv2.GaussianBlur(f, (0, 0), 7); a = cv2.GaussianBlur(k, (0, 0), 2)[..., None] / 255.0
f = (s * a + f * (1 - a)); f = np.clip(f + np.random.default_rng(1).normal(0, 2.5, f.shape[:2])[..., None] * a, 0, 255).astype('uint8')
t.paste(Image.fromarray(f[:, :, ::-1]), (180, 380))
o = t.crop((X, Y, X + W, Y + W)).resize((1024, 1024), Image.LANCZOS).filter(ImageFilter.UnsharpMask(4, 60, 2))
for n in (512, 192, 180): o.resize((n, n), Image.LANCZOS).save(os.path.join(R, 'app/icon-%d.png' % n), optimize=True)
