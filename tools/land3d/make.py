"""Ground and wall pictures for the 3D camera, made from nothing but noise (needs numpy, scipy, PIL):  python tools/land3d/make.py [name ...]
Every material is 1024 px for 4 x 4 tiles and repeats without a seam. land3d/<name>.webp is the colour without any light in it;
land3d/<name>_n.webp is which way each spot leans: two grey pictures side by side (left-right, up-down). The -s ones are half size, for phones."""
import os, sys
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from PIL import Image
N = 1024; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'land3d')
Y, X = np.mgrid[0:N, 0:N] / N
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def blur(a, s): return gaussian_filter(a, s, mode='wrap')
def noise(seed, lo, hi, p=1.0, st=(1, 1)):
    """smooth random hills between lo and hi waves per picture, -1..1 or so"""
    r = np.random.default_rng(seed); f = np.fft.fftfreq(N) * N; k = np.hypot(f[:, None] * st[1], f[None, :] * st[0]); a = np.where((k >= lo) & (k <= hi), 1 / np.maximum(k, 1) ** (p + 0), 0)
    z = np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * a).real; return z / (z.std() * 2.2)
def cells(seed, n, warp=0, even=0, k=3):
    """nearest random points: distance to the nearest, to the border with the next, and which one"""
    r = np.random.default_rng(seed); P = r.random((n, 2))
    if even: m = int(round(n ** .5)); g = np.stack(np.meshgrid(np.arange(m), np.arange(m)), -1).reshape(-1, 2); P = ((g + .5 + (r.random((m * m, 2)) - .5) * even) / m) % 1
    x = (X + warp * noise(seed + 1, 2, 14)) % 1; y = (Y + warp * noise(seed + 2, 2, 14)) % 1; d, i = cKDTree(P, boxsize=1).query(np.stack([x, y], -1).reshape(-1, 2), k=k, workers=-1)
    d = d.reshape(N, N, k); i = i.reshape(N, N, k); a, b = P[i[..., 0]], P[i[..., 1]]; q = b - a; q -= np.round(q); e = (d[..., 1] ** 2 - d[..., 0] ** 2) / (2 * np.hypot(q[..., 0], q[..., 1]) + 1e-9)
    v = np.stack([x, y], -1) - a; v -= np.round(v); return d[..., 0], e, i[..., 0], v, len(P)
def mix(a, b, t): return a + (b - a) * t[..., None]
def rgb(*c): return np.array(c, float) / 255
def cavity(h, s): return h - blur(h, s)
def save(name, c, h, depth):
    """h in tiles (a tile is 256 px)"""
    h = h * depth * 256; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2; l = np.sqrt(gx * gx + gy * gy + 1); n = [np.clip(-g / l * .5 + .5, 0, 1) for g in (gx, gy)]
    im = Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype('uint8')); nm = [Image.fromarray((v * 255 + .5).astype('uint8')) for v in n]; os.makedirs(OUT, exist_ok=True)
    for sfx, s, q in (('', N, 80), ('-s', N // 2, 78)):
        im.resize((s, s), Image.LANCZOS).save(f'{OUT}/{name}{sfx}.webp', quality=q, method=6); w = Image.new('L', (s * 2, s)); [w.paste(v.resize((s, s), Image.LANCZOS), (i * s, 0)) for i, v in enumerate(nm)]; w.convert('RGB').save(f'{OUT}/{name}_n{sfx}.webp', quality=q, method=6)
    print(name, [os.path.getsize(f'{OUT}/{name}{x}.webp') // 1024 for x in ('', '_n', '-s', '_n-s')], 'KB')
def stone():
    r = np.random.default_rng(3); d, e, i, v, n = cells(11, 30, .010); t = r.normal(0, 1, (n, 2)) * 1.5; lv = r.random(n); d2, e2, i2, v2, n2 = cells(21, 260, .010); t2 = r.normal(0, 1, (n2, 2)) * 1.6; lv2 = r.random(n2)
    big = lv[i] * .55 + (v * t[i]).sum(-1) * 2.2; chip = lv2[i2] * .22 + (v2 * t2[i2]).sum(-1) * 4.2; crack = np.exp(-(e / .0028) ** 2); lip = 1 - np.exp(-e / .016); fine = noise(31, 20, 170, .9) * .07 + noise(32, 4, 40, 1.2) * .2; cr2 = np.exp(-(e2 / .0018) ** 2) * sm(-.1, .5, noise(33, 2, 8))
    h = big * .5 + chip * .6 + lip * .5 + fine - crack * .4 - cr2 * .1; c = mix(rgb(96, 97, 108), rgb(132, 126, 122), lv[i]); c = c * (1 + (lv2[i2] - .5) * .22)[..., None]; c = mix(c, rgb(140, 116, 88), .4 * sm(.1, .9, noise(34, 2, 9))); c = mix(c, rgb(92, 104, 78), .28 * sm(.35, 1.0, noise(35, 3, 14)) * sm(-.2, .3, noise(36, 30, 200, .6)))
    cv = cavity(h, 9); c *= (1 + np.clip(cv * 1.5, -.45, .42))[..., None] * (1 - .55 * crack - .3 * cr2)[..., None] * (1 + noise(37, 40, 220, .5) * .08)[..., None]; save('stone', c, h, .085)
def dirt():
    r = np.random.default_rng(5); d, e, i, v, n = cells(41, 900, .012); on = r.random(n) < .11; R = r.uniform(.004, .0125, n); q = np.where(on[i], np.clip(1 - (d / R[i]) ** 2, 0, 1), 0) ** .5; clod = noise(42, 6, 60, 1.25) * .75 + noise(43, 40, 170, 1) * .16; d2, e2, i2, v2, n2 = cells(44, 60, .06); crack = np.exp(-(e2 / .0035) ** 2) * sm(-.3, .4, noise(45, 2, 7)); d3, e3, i3, v3, n3 = cells(46, 1500, .02); lump = (1 - np.exp(-e3 / .006)) * .3 + r.random(n3)[i3] * .25
    h = clod + lump * .8 - crack * .5 + q * .75; c = mix(rgb(112, 74, 44), rgb(158, 112, 70), sm(-.8, .9, clod + lump * .6 + noise(47, 2, 10) * .6)); c = mix(c, rgb(84, 56, 38), .55 * sm(.1, .9, noise(48, 2, 8))); pc = mix(rgb(104, 90, 76), rgb(148, 128, 104), r.random(n)[i]); c = mix(c, pc, sm(.02, .3, q)); cv = cavity(h, 8); c *= (1 + np.clip(cv * .8, -.5, .35))[..., None] * (1 - .55 * crack)[..., None] * (1 + noise(49, 50, 240, .4) * .1)[..., None]; save('dirt', c, h, .07)
def pack(seed, n, warp=.006):
    d, e, i, v, m = cells(seed, n, warp); r = np.random.default_rng(seed + 9); s = 1 / n ** .5; dome = 1 - np.exp(-e / (s * .16)); t = r.normal(0, 1, (m, 2)); return np.clip(dome, 0, 1) ** .8 * (.75 + .5 * r.random(m)[i]) + (v * t[i]).sum(-1) / s * .22, r.random(m)[i], e / s
def gravel():
    a, ca, ea = pack(61, 330); b, cb, eb = pack(71, 2600, .003); w = sm(-.25, .25, noise(62, 2, 9) + noise(63, 10, 40, .8) * .35); h = a * w + (b * .42 + .1) * (1 - w) + noise(64, 30, 170, .9) * .05; tone = ca * w + cb * (1 - w); gap = np.clip(ea * w + eb * (1 - w), 0, 1); c = mix(rgb(88, 86, 94), rgb(142, 136, 134), tone); c = mix(c, rgb(136, 112, 88), .35 * sm(.55, .9, tone * .5 + .35 + noise(65, 2, 10) * .4)); cv = cavity(h, 9); c *= (.42 + .58 * sm(.0, .13, gap))[..., None] * (1 + np.clip(cv * .5, -.35, .3))[..., None] * (1 + noise(66, 60, 480, .5) * .12)[..., None]; save('gravel', c, h, .05)
def slab():
    wx = noise(81, 8, 60, 1) * .0035; wy = noise(82, 8, 60, 1) * .0035; u = (X + wx) * 4; v = (Y + wy) * 4; ix = np.floor(u).astype(int) % 4; iy = np.floor(v).astype(int) % 4; fx = u % 1; fy = v % 1; k = iy * 4 + ix; r = np.random.default_rng(8); ed = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)); chip = np.clip(noise(83, 6, 40, 1), 0, 1) * .05; e = ed - chip - .012; top = sm(0, .035, e); t = r.normal(0, .5, (16, 2)); lv = r.random(16)
    d2, e2, i2, v2, n2 = cells(84, 14, .07); crack = np.exp(-(e2 / .0022) ** 2) * sm(.05, .45, noise(85, 2, 6)); wear = noise(86, 3, 24, 1.1); fine = noise(87, 24, 170, .9); h = top * (.75 + .2 * lv[k] + (fx - .5) * t[k, 0] * .2 + (fy - .5) * t[k, 1] * .2) + wear * .08 + fine * .05 - crack * .35 * top + (1 - top) * noise(88, 30, 170, .6) * .1
    c = mix(rgb(108, 105, 112), rgb(138, 132, 130), lv[k]); c *= (1 + wear * .14)[..., None]; c = mix(c, rgb(128, 110, 92), .3 * sm(.2, .9, noise(89, 2, 9))); c = mix(rgb(62, 52, 44) * (1 + noise(90, 40, 400, .5) * .25)[..., None], c, top); cv = cavity(h, 10); c *= (1 + np.clip(cv * .7, -.4, .3))[..., None] * (1 - .6 * crack * top)[..., None] * (1 + fine * .1)[..., None]; save('slab', c, h, .06)
def ash():
    w = noise(91, 2, 6, 1.3) * .9; rip = np.sin(2 * np.pi * (9 * X + 3 * Y + w * .9)) * .5 + .5; r = np.random.default_rng(9); d, e, i, v, n = cells(92, 700); on = r.random(n) < .10; R = r.uniform(.003, .010, n); q = np.where(on[i], np.clip(1 - (d / R[i]) ** 2, 0, 1), 0) ** .5; h = rip ** 1.4 * .5 * sm(-.7, .5, noise(93, 2, 7)) + noise(94, 6, 60, 1.2) * .3 + noise(95, 40, 170, .9) * .1 + q * .8
    c = mix(rgb(92, 88, 86), rgb(134, 127, 121), sm(-.4, 1.1, h)); c = mix(c, rgb(74, 68, 70), .45 * sm(0, .9, noise(96, 2, 9))); c = mix(c, mix(rgb(70, 66, 70), rgb(160, 150, 142), r.random(n)[i]), sm(.02, .3, q)); cv = cavity(h, 8); c *= (1 + np.clip(cv * .6, -.4, .3))[..., None] * (1 + noise(97, 100, 500, .3) * .15)[..., None]; save('ash', c, h, .05)
if __name__ == '__main__':
    for n in sys.argv[1:] or ['stone', 'dirt', 'gravel', 'slab', 'ash']: globals()[n]()
