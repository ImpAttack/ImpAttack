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
# ---------- what grows: every leaf and blade is laid down one by one, the later ones on top ----------
def leaves(c, h, r, n, L, W, cols, lo=0.0, up=.55, curl=.5, at=None):
    """n pointed leaves, L long and W wide (pixels), in the given colours; h rises from lo by up as they pile"""
    for k in range(n):
        l = r.uniform(*L) / 2; w = r.uniform(*W) / 2; a = r.uniform(0, 2 * np.pi); x, y = r.uniform(0, N, 2) if at is None else at(r); R = int(l + 3); gx, gy = np.meshgrid(np.arange(-R, R + 1), np.arange(-R, R + 1)); fx = x % 1; fy = y % 1
        u = ((gx - fx) * np.cos(a) + (gy - fy) * np.sin(a)) / l; v = (-(gx - fx) * np.sin(a) + (gy - fy) * np.cos(a)) / w; half = np.clip(1 - np.abs(u), 0, 1) ** .62 * (1 - .25 * u); q = np.abs(v) / np.maximum(half, 1e-3); m = np.clip((1 - q) * half * w * .9, 0, 1) * (np.abs(u) < 1)
        ii = (int(y) + gy) % N; jj = (int(x) + gx) % N; base = lo + up * k / n; z = base + (r.uniform(-.09, .09) * u + r.uniform(-.09, .09) * v) - curl * .10 * (q * half) ** 2 - .05 * np.exp(-(v * w / 1.1) ** 2); col = cols[r.integers(len(cols))] * r.uniform(.82, 1.14) * (.66 + .42 * k / n); rib = np.exp(-(v * w / .9) ** 2) * .22 + np.maximum(0, np.cos((np.abs(v) * w * .7 - u * l) * 1.1)) * .05
        C = col[None, None] * (1 + rib - .12 * q * half)[..., None]; c[ii, jj] = c[ii, jj] * (1 - m[..., None]) + C * m[..., None]; h[ii, jj] = h[ii, jj] * (1 - m) + z * m
def blades(c, h, r, n, L, W, cols, lean=None, lo=0.0, up=.5, where=None):
    """n curved blades of grass, dark at the foot and light at the tip"""
    for k in range(n):
        x, y = r.uniform(0, N, 2)
        if where is not None and where[int(y), int(x)] < r.random(): continue
        l = r.uniform(*L); w = r.uniform(*W); a = r.uniform(0, 2 * np.pi) if lean is None else r.normal(*lean); b = r.normal(0, .5); s = np.linspace(0, 1, max(6, int(l / 2.2))); th = a + b * s; px = np.cumsum(np.cos(th)) * l / len(s); py = np.cumsum(np.sin(th)) * l / len(s); x0, x1, y0, y1 = int(px.min()) - 4, int(px.max()) + 5, int(py.min()) - 4, int(py.max()) + 5; gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); d = np.hypot(gx[..., None] - px - x % 1, gy[..., None] - py - y % 1); i = d.argmin(-1); q = d.min(-1); t = s[i]; hw = w * .5 * (1 - t ** 1.7) + .35; m = np.clip(hw - q + .5, 0, 1)
        ii = (int(y) + gy) % N; jj = (int(x) + gx) % N; col = cols[r.integers(len(cols))] * r.uniform(.8, 1.15) * (.72 + .34 * k / n); C = col[None, None] * (.55 + .6 * t)[..., None]; z = lo + up * k / n + .30 * t - .07 * (q / np.maximum(hw, .5)) ** 2; c[ii, jj] = c[ii, jj] * (1 - m[..., None]) + C * m[..., None]; h[ii, jj] = h[ii, jj] * (1 - m) + z * m
def flower(c, h, x, y, R, col, r):
    a0 = r.uniform(0, 6.28); g = int(R * 1.6) + 2; gx, gy = np.meshgrid(np.arange(-g, g + 1), np.arange(-g, g + 1)); d = np.hypot(gx, gy); a = np.arctan2(gy, gx); pet = R * (.62 + .38 * np.abs(np.cos((a - a0) * 2.5))); m = np.clip(pet - d + .5, 0, 1); eye = np.clip(R * .3 - d + .5, 0, 1); C = col[None, None] * (.78 + .26 * d / R)[..., None]; C = C * (1 - eye[..., None]) + rgb(236, 188, 60) * eye[..., None]; ii = (int(y) + gy) % N; jj = (int(x) + gx) % N; c[ii, jj] = c[ii, jj] * (1 - m[..., None]) + C * m[..., None]; h[ii, jj] = h[ii, jj] * (1 - m) + (1.0 + .1 * eye) * m
def soil(a, b, seed): f = noise(seed, 6, 60, 1.2) * .5 + noise(seed + 1, 30, 170, .9) * .12; return mix(rgb(*a), rgb(*b), sm(-.7, .8, f)), f * .25
def grass():
    r = np.random.default_rng(101); c, h = soil((44, 40, 24), (70, 62, 36), 102); g = [rgb(62, 98, 34), rgb(78, 114, 40), rgb(94, 128, 48), rgb(70, 104, 46), rgb(112, 138, 58)]; dry = [rgb(136, 140, 70), rgb(120, 128, 60)]; dens = .55 + .45 * sm(-.5, .3, noise(104, 3, 14)); blades(c, h, r, 15000, (20, 46), (3.0, 5.6), g, where=dens); blades(c, h, r, 1500, (24, 52), (2.4, 4.4), dry, lo=.45, up=.1, where=sm(-.1, .7, noise(105, 2, 8)))
    leaves(c, h, r, 260, (13, 22), (11, 18), [rgb(74, 116, 48), rgb(88, 126, 56)], .5, .1)
    for k in range(34): flower(c, h, *r.uniform(0, N, 2), r.uniform(5, 8), [rgb(236, 232, 220), rgb(232, 206, 92), rgb(214, 142, 160), rgb(156, 176, 214)][r.integers(4)], r)
    c *= (1 + noise(106, 2, 8) * .10)[..., None] * (1 + np.clip(cavity(h, 7) * .9, -.4, .3))[..., None]; save('grass', c, h, .055)
def wood():
    r = np.random.default_rng(111); c, h = soil((40, 32, 22), (68, 54, 36), 112); moss = sm(-.15, .55, noise(114, 2, 10)); blades(c, h, r, 9000, (14, 32), (2.6, 4.6), [rgb(52, 80, 36), rgb(64, 92, 40), rgb(46, 72, 38)], where=moss); leaves(c, h, r, 1500, (20, 38), (10, 18), [rgb(98, 66, 36), rgb(118, 78, 38), rgb(84, 60, 38), rgb(134, 94, 46), rgb(76, 72, 40)], .15, .5, 1.0); leaves(c, h, r, 90, (22, 36), (11, 17), [rgb(168, 92, 36), rgb(158, 62, 36), rgb(176, 124, 48)], .7, .1, 1.0); blades(c, h, r, 160, (50, 130), (4, 7), [rgb(74, 56, 40), rgb(92, 72, 52)], lo=.5, up=.2); blades(c, h, r, 2200, (16, 36), (2.6, 4.4), [rgb(70, 100, 44), rgb(84, 112, 50)], lo=.55, up=.2, where=moss * .8)
    c *= (1 + np.clip(cavity(h, 7) * .8, -.4, .3))[..., None]; save('wood', c, h, .055)
def marsh():
    r = np.random.default_rng(121); c, h = soil((40, 36, 24), (74, 64, 40), 122); wet = sm(.1, .6, noise(124, 2, 9)); c = mix(c, rgb(34, 34, 26), wet * .7); h = h * (1 - .7 * wet); d = 1 - .9 * wet; blades(c, h, r, 9000, (18, 44), (2.8, 5), [rgb(70, 80, 34), rgb(88, 94, 42), rgb(104, 104, 50), rgb(60, 72, 36)], where=d * .9); leaves(c, h, r, 420, (12, 22), (10, 17), [rgb(82, 98, 44), rgb(70, 84, 40)], .4, .1); leaves(c, h, r, 160, (18, 34), (9, 15), [rgb(88, 66, 38), rgb(70, 54, 34)], .4, .1); c *= (1 + np.clip(cavity(h, 7) * .8, -.4, .3))[..., None]; save('marsh', c, h, .05)
def leaf():
    r = np.random.default_rng(131); c, h = np.ones((N, N, 3)) * rgb(18, 26, 12), np.zeros((N, N)); lump = noise(132, 3, 9, .8) * .35; cols = [rgb(58, 92, 34), rgb(70, 108, 40), rgb(84, 122, 46), rgb(52, 84, 38), rgb(100, 134, 54)]; leaves(c, h, r, 5200, (30, 56), (15, 26), cols, 0, .9, 1.0); h = h + lump; leaves(c, h, r, 10, (30, 40), (15, 20), cols); c *= (1 + np.clip(cavity(h - lump, 10) * 1.1, -.5, .3) + lump * .3)[..., None]; save('leaf', c, h, .085)
def reed():
    r = np.random.default_rng(141); c, h = np.ones((N, N, 3)) * rgb(30, 28, 14), np.zeros((N, N)); blades(c, h, r, 6500, (90, 210), (5, 10), [rgb(104, 104, 48), rgb(128, 122, 62), rgb(146, 136, 74), rgb(86, 94, 44), rgb(116, 100, 54)], lean=(-np.pi / 2, .16)); c *= (1 + np.clip(cavity(h, 8) * .9, -.45, .3))[..., None]; save('reed', c, h, .07)
def brick():
    r = np.random.default_rng(151); wx = noise(152, 6, 40, 1) * .0022; wy = noise(153, 6, 40, 1) * .0022; v = (Y + wy) * 10; j = np.floor(v).astype(int) % 10; u = (X + wx) * 6 + (j % 2) * .5 + r.uniform(-.12, .12, 10)[j]; i = np.floor(u).astype(int) % 6; k = j * 6 + i; fu = u % 1; fv = v % 1; e = np.minimum(np.minimum(fu, 1 - fu) / 6, np.minimum(fv, 1 - fv) / 10) - np.clip(noise(154, 8, 50, 1), 0, 1) * .006 - .0035; top = sm(0, .008, e); t = r.normal(0, .5, (60, 2)); lv = r.random(60); f = noise(155, 20, 170, .9); w = noise(156, 4, 30, 1.1); h = top * (.65 + .35 * lv[k] + (fu - .5) * t[k, 0] * .35 + (fv - .5) * t[k, 1] * .3) + w * .1 + f * .06
    c = mix(rgb(94, 94, 104), rgb(142, 136, 130), lv[k]) * (1 + w * .14)[..., None]; c = mix(c, rgb(136, 112, 88), .3 * sm(.1, .9, noise(157, 2, 9))); c = mix(rgb(62, 56, 52) * (1 + f * .2)[..., None], c, top); c = mix(c, rgb(78, 94, 54), .5 * sm(.45, 1, noise(158, 2, 12)) * (1 - .6 * top)); c *= (1 + np.clip(cavity(h, 8) * .8, -.45, .35))[..., None] * (1 + f * .08)[..., None]; save('brick', c, h, .06)
def crate():
    r = np.random.default_rng(161); u = X * 4; v = Y * 4; ix = np.floor(u).astype(int); iy = np.floor(v).astype(int); k = iy * 4 + ix; fu = u % 1; fv = v % 1; B = .145; g1 = noise(162, 3, 200, .85, (.08, 1)); g2 = noise(163, 3, 200, .85, (1, .08)); g3 = noise(164, 3, 200, .85, (.5, .5))
    pl = np.floor(fv * 5).astype(int); pe = np.minimum(fv * 5 % 1, 1 - fv * 5 % 1) / 5; h = .15 + .1 * sm(0, .02, pe) + g1 * .035; lv = r.random((16, 5)); c = mix(rgb(120, 82, 46), rgb(158, 112, 66), lv[k, pl]) * (1 + g1 * .22)[..., None] * (.55 + .45 * sm(0, .014, pe))[..., None]
    s = np.where(k % 2 == 0, 1, -1); q = np.where(s > 0, fu - fv, fu + fv - 1); dg = np.abs(q) / 2 ** .5; m = sm(.082, .072, dg); c = mix(c * (.6 + .4 * sm(.07, .13, dg))[..., None], rgb(142, 98, 56) * (1 + g3 * .2)[..., None], m); h = h * (1 - m) + (.42 + g3 * .03) * m
    e = np.minimum(np.minimum(fu, 1 - fu), np.minimum(fv, 1 - fv)); hz = np.minimum(fv, 1 - fv) < np.minimum(fu, 1 - fu); m = sm(B + .006, B - .006, e); gg = np.where(hz, g1, g2); joint = np.exp(-((np.minimum(fv, 1 - fv) - np.minimum(fu, 1 - fu)) / .008) ** 2) * m; c = mix(c * (.55 + .45 * sm(B, B + .06, e))[..., None], rgb(150, 104, 60) * (1 + gg * .22)[..., None] * (1 - .45 * joint)[..., None], m); h = h * (1 - m) + (.72 + gg * .03 - .15 * joint) * m; gap = sm(.018, .004, e); c *= (1 - .7 * gap)[..., None]; h -= gap * .5
    for a in (.075, .925):
        for b in (.075, .925): d = np.hypot(fu - a, fv - b); m = sm(.030, .024, d); c = mix(c, rgb(150, 150, 156) * (1.15 - 9 * d)[..., None], m); h = h * (1 - m) + (.8 + .2 * np.sqrt(np.clip(1 - (d / .03) ** 2, 0, 1))) * m
    c = mix(c, c * rgb(150, 120, 90), .5 * sm(.1, .9, noise(166, 2, 10))); save('crate', c, h, .055)
def sand():
    r = np.random.default_rng(171); f = noise(172, 30, 250, .5); big = noise(173, 2, 9); wv = noise(174, 2, 14, 1.2); rp = np.sin(2 * np.pi * (Y * 22 + wv * 1.1)) * sm(-.9, .5, noise(175, 2, 7)); h = rp * .16 + noise(176, 4, 24, 1) * .10 + f * .05; c = mix(rgb(176, 146, 98), rgb(206, 178, 128), sm(-.9, .9, big + rp * .25)) * (1 + f * .06)[..., None]
    for k in range(420):
        x, y = r.uniform(0, N, 2); R = r.uniform(1.6, 5.5) if k > 40 else r.uniform(6, 11); g = int(R * 1.5) + 2; gx, gy = np.meshgrid(np.arange(-g, g + 1), np.arange(-g, g + 1)); a = np.arctan2(gy, gx); d = np.hypot(gx, gy * r.uniform(1, 1.4)) / (R * (1 + .16 * np.sin(a * 3 + k))); m = np.clip((1 - d) * R * .8, 0, 1); col = [rgb(150, 128, 100), rgb(212, 198, 170), rgb(118, 104, 90)][r.integers(3)]; ii = (int(y) + gy) % N; jj = (int(x) + gx) % N; c[ii, jj] = c[ii, jj] * (1 - m[..., None]) + col * m[..., None]; h[ii, jj] = h[ii, jj] * (1 - m) + (.12 + .035 * R * np.sqrt(np.clip(1 - d * d, 0, 1))) * m
    c *= (1 + np.clip(cavity(h, 7) * .8, -.3, .2))[..., None]; save('sand', c, h, .035)
def fronds(c, h, r, n, L, cols, lo, up):
    """palm and fern fronds: a curved rib with a row of narrow leaflets on each side"""
    for k in range(n):
        x, y = r.uniform(0, N, 2); l = r.uniform(*L); a = r.uniform(0, 2 * np.pi); b = r.normal(0, .7); m = 15; col = cols[r.integers(len(cols))] * r.uniform(.8, 1.15); base = lo + up * k / n; px, py = x, y
        for i in range(m):
            s = i / m; th = a + b * s; px += np.cos(th) * l / m; py += np.sin(th) * l / m; q = l * .36 * np.sin(np.pi * (.12 + .86 * s)) ** .8
            for sd in (-1, 1): stroke(c, h, px, py, th + sd * (1.05 - .5 * s), q, l * .034, col * (.74 + .3 * s), base + .10 * s, r)
        stroke(c, h, x, y, a + b * .5, l * .95, l * .016, col * 1.25, base + .14, r, b)
def stroke(c, h, x, y, a, l, w, col, z, r, bend=0.0):
    s = np.linspace(0, 1, max(5, int(l / 3))); th = a + bend * (s - .5); px = np.cumsum(np.cos(th)) * l / len(s); py = np.cumsum(np.sin(th)) * l / len(s); x0, x1, y0, y1 = int(px.min()) - 6, int(px.max()) + 7, int(py.min()) - 6, int(py.max()) + 7; gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); d = np.hypot(gx[..., None] - px - x % 1, gy[..., None] - py - y % 1); i = d.argmin(-1); q = d.min(-1); t = s[i]; hw = w * np.sin(np.pi * (.15 + .83 * t)) + .3; m = np.clip(hw - q + .5, 0, 1); ii = (int(y) + gy) % N; jj = (int(x) + gx) % N; C = col[None, None] * (.86 + .22 * t + .14 * np.exp(-(q / .9) ** 2))[..., None]; Z = z - .06 * (q / np.maximum(hw, .5)) ** 2 - .05 * t; c[ii, jj] = c[ii, jj] * (1 - m[..., None]) + C * m[..., None]; h[ii, jj] = h[ii, jj] * (1 - m) + Z * m
def frond():
    r = np.random.default_rng(181); c, h = np.ones((N, N, 3)) * rgb(20, 28, 12), np.zeros((N, N)); lump = noise(182, 2, 7, .8) * .3; leaves(c, h, r, 1700, (30, 60), (14, 24), [rgb(48, 76, 30), rgb(58, 88, 34)], 0, .25); fronds(c, h, r, 190, (150, 290), [rgb(80, 118, 40), rgb(98, 136, 48), rgb(68, 106, 42), rgb(122, 148, 60)], .28, .6); h = h + lump; c *= (1 + np.clip(cavity(h - lump, 9), -.5, .3) + lump * .3)[..., None]; save('frond', c, h, .08)
def broad():
    r = np.random.default_rng(191); c, h = np.ones((N, N, 3)) * rgb(14, 22, 12), np.zeros((N, N)); lump = noise(192, 2, 7, .8) * .35; leaves(c, h, r, 900, (70, 130), (38, 66), [rgb(44, 78, 32), rgb(56, 92, 36), rgb(70, 108, 44), rgb(40, 72, 38)], 0, .9, 1.2); h = h + lump; c *= (1 + np.clip(cavity(h - lump, 13), -.5, .3) + lump * .3)[..., None]; save('broad', c, h, .10)
def roots(c, h, r, n, L, W, cols, z0, zz):
    """long winding roots and vines"""
    for k in range(n): stroke(c, h, *r.uniform(0, N, 2), r.uniform(0, 2 * np.pi), r.uniform(*L), r.uniform(*W), cols[r.integers(len(cols))] * r.uniform(.8, 1.15), z0 + zz * k / n, r, r.normal(0, 1.6))
def litter():
    r = np.random.default_rng(201); c, h = soil((34, 30, 20), (60, 50, 32), 202); moss = sm(-.75, .15, noise(204, 2, 9)); c = mix(c, rgb(50, 66, 28), .7 * moss); blades(c, h, r, 15000, (14, 32), (3, 5.2), [rgb(62, 94, 34), rgb(80, 112, 40), rgb(54, 84, 38)], where=moss); roots(c, h, r, 16, (220, 460), (5, 9), [rgb(84, 66, 46), rgb(70, 56, 40)], .35, .15); leaves(c, h, r, 420, (44, 84), (22, 38), [rgb(92, 72, 38), rgb(76, 62, 38), rgb(66, 78, 36), rgb(112, 88, 42), rgb(58, 74, 38)], .2, .5, 1.2); leaves(c, h, r, 700, (16, 30), (9, 15), [rgb(104, 82, 40), rgb(78, 92, 40), rgb(88, 66, 38)], .6, .15, 1.0); fronds(c, h, r, 5, (80, 130), [rgb(62, 86, 38), rgb(70, 88, 40)], .75, .1); c = c * .7 + c.mean((0, 1)) * .3  # calm: traps on this floor must be easy to see
    c *= (1 + np.clip(cavity(h, 8) * .8, -.4, .3))[..., None]; save('litter', c, h, .06)
def vine():
    r = np.random.default_rng(211); c, h = np.ones((N, N, 3)) * rgb(18, 24, 12), np.zeros((N, N)); lump = noise(212, 2, 7, .8) * .32; leaves(c, h, r, 1300, (40, 76), (24, 44), [rgb(46, 80, 32), rgb(58, 94, 36), rgb(40, 72, 36)], 0, .45, 1.2); fronds(c, h, r, 34, (150, 260), [rgb(74, 112, 40), rgb(90, 124, 46)], .45, .15)
    for k in range(46): stroke(c, h, *r.uniform(0, N, 2), np.pi / 2 + r.normal(0, .18), r.uniform(200, 420), r.uniform(3.4, 6.5), [rgb(98, 76, 46), rgb(82, 92, 44), rgb(112, 88, 54)][r.integers(3)], .66, r, r.normal(0, .9))
    leaves(c, h, r, 420, (30, 58), (20, 36), [rgb(74, 116, 42), rgb(92, 132, 50), rgb(62, 102, 40)], .62, .3, 1.2); h = h + lump
    for k in range(9): x, y = r.uniform(0, N, 2); [flower(c, h, x + r.normal(0, 22), y + r.normal(0, 22), r.uniform(9, 14), rgb(176, 150, 214) if k % 3 else rgb(226, 220, 236), r) for _ in range(3)]
    c *= (1 + np.clip(cavity(h - lump, 11), -.5, .3) + lump * .3)[..., None]; save('vine', c, h, .09)
def stones(c, h, r, n, R, cols, z0, zz, pw=2.5):
    """n rounded, slightly flattened stones, small ones first"""
    S = np.sort(R[0] + (R[1] - R[0]) * r.random(n) ** pw)
    for k in range(n):
        x, y = r.uniform(0, N, 2); q = S[k]; g = int(q * 1.6) + 2; gx, gy = np.meshgrid(np.arange(-g, g + 1), np.arange(-g, g + 1)); b = r.uniform(0, 6.28); u = gx * np.cos(b) + gy * np.sin(b); v = (-gx * np.sin(b) + gy * np.cos(b)) * r.uniform(1, 1.5); a = np.arctan2(v, u); d = np.hypot(u, v) / (q * (1 + .07 * np.sin(a * 2 + k) + .035 * np.sin(a * 3 + k * 2.3) - .05 * np.abs(np.sin(a * 2.5 + k * 1.7)))); m = np.clip((1 - d) * q * .8, 0, 1); dome = np.clip(1 - d ** 3, 0, 1) ** .6; tl = r.normal(0, .18, 2); col = cols[r.integers(len(cols))] * r.uniform(.8, 1.18); ii = (int(y) + gy) % N; jj = (int(x) + gx) % N
        c[ii, jj] = c[ii, jj] * (1 - m[..., None]) + col * (.72 + .32 * dome)[..., None] * m[..., None]; h[ii, jj] = h[ii, jj] * (1 - m) + (z0 + zz * q / R[1] * dome + (tl[0] * u + tl[1] * v) / q * .25 * q / R[1]) * m
def dune():
    wv = noise(222, 2, 10, 1.3); w2 = noise(223, 4, 30, 1.1); f = noise(224, 30, 250, .5); p = Y * 11 + wv * .95 + w2 * .12; tri = p % 1; rp = np.where(tri < .72, tri / .72, (1 - tri) / .28); rp = rp * rp * (3 - 2 * rp); am = sm(-1.1, .4, noise(225, 2, 8)); h = rp * .34 * (.35 + .65 * am) + noise(226, 2, 9, 1) * .10 + f * .04; c = mix(rgb(168, 124, 72), rgb(214, 172, 112), np.clip(.25 + .6 * rp * am + .2 * noise(227, 2, 9), 0, 1)) * (1 + f * .07)[..., None]; c *= (1 + np.clip(cavity(h, 10) * .6, -.3, .2))[..., None]; save('dune', c, h, .055)
def sandrock():
    r = np.random.default_rng(231); wv = noise(232, 2, 8, 1.4); w2 = noise(233, 6, 50, 1.1); p = Y * 14 + wv * .45 + w2 * .10; L = np.floor(p).astype(int) % 14; e = p % 1; lv = r.random(14); hard = lv[L]; edge = sm(0, .16, e) * sm(1, .86, e); f = noise(234, 20, 200, .8); u = X * 5 + r.random(14)[L] * 5 + w2 * .10; crack = np.exp(-(((u % 1) - .5) / .035) ** 2) * (hard > .45) * edge; pit = np.clip(noise(235, 14, 60, .7) - 1.1, 0, 1) * (hard < .5); h = edge * (.35 + .55 * hard) - crack * .35 - pit * .3 + f * .05 + noise(236, 3, 20, 1) * .12
    c = mix(rgb(150, 92, 52), rgb(206, 150, 94), hard) * (1 + f * .09 + noise(237, 2, 12, 1.2) * .07)[..., None]; c = mix(c, rgb(120, 72, 44), .5 * (1 - edge)); c *= (1 + np.clip(cavity(h, 9) * .85, -.45, .3))[..., None]; save('sandrock', c, h, .065)
GREY = [rgb(120, 116, 108), rgb(142, 137, 126), rgb(98, 96, 94), rgb(156, 150, 138), rgb(112, 104, 94)]
def scree():
    r = np.random.default_rng(241); c, h = soil((62, 58, 50), (96, 90, 78), 242); f = noise(243, 40, 250, .4); c *= (1 + f * .10)[..., None]; h += f * .05; moss = sm(.1, .8, noise(244, 2, 10)); c = mix(c, rgb(78, 84, 48), .55 * moss); stones(c, h, r, 4200, (2, 24), GREY, .12, .8, 7); blades(c, h, r, 1500, (12, 26), (2.2, 3.8), [rgb(104, 108, 58), rgb(128, 122, 72)], lo=.3, up=.2, where=moss); c = c * .8 + c.mean((0, 1)) * .2; c *= (1 + np.clip(cavity(h, 7) * .8, -.4, .3))[..., None]; save('scree', c, h, .05)
def rubble():
    r = np.random.default_rng(251); c, h = np.ones((N, N, 3)) * rgb(52, 48, 44), np.zeros((N, N)); stones(c, h, r, 1500, (8, 30), GREY, 0, .5, 1.5); stones(c, h, r, 520, (24, 74), GREY, .15, .85, 2); f = noise(252, 20, 200, .8); h += f * .025; c *= (1 + f * .08)[..., None] * (1 + np.clip(cavity(h, 12) * .9, -.55, .3))[..., None]; save('rubble', c, h, .10)
def snow():
    f = noise(262, 40, 250, .3); b = noise(263, 2, 14, 1.2); h = b * .16 + noise(264, 8, 50, 1) * .05 + f * .035; c = mix(rgb(186, 198, 216), rgb(238, 242, 246), sm(-1.2, .8, b)) * (1 + f * .035)[..., None]; save('snow', c, h, .035)
ALL = ['stone', 'dirt', 'gravel', 'slab', 'ash', 'grass', 'wood', 'marsh', 'leaf', 'reed', 'brick', 'crate', 'sand', 'frond', 'broad', 'litter', 'vine', 'dune', 'sandrock', 'scree', 'rubble', 'snow', 'basalt', 'slag', 'magrock']
# ---------- the Lava Forge: worn basalt paving, heaps of slag, and black rock with fire in its cracks ----------
def basalt():
    r = np.random.default_rng(401); d, e, i, v, n = cells(402, 196, .006, .55); lv = r.random(n); t = r.normal(0, 1, (n, 2)); top = sm(.0012, .0075, e); fine = noise(403, 30, 200, .8); wear = noise(404, 3, 22, 1.1)
    d2, e2, i2, v2, n2 = cells(405, 40, .03); crack = np.exp(-(e2 / .0016) ** 2) * sm(.1, .5, noise(406, 2, 7)); h = top * (.7 + .22 * lv[i] + (v * t[i]).sum(-1) * 1.6) + fine * .05 + wear * .06 - crack * .3
    c = mix(rgb(84, 80, 84), rgb(116, 109, 108), lv[i]); c *= (1 + wear * .13)[..., None]; c = mix(c, rgb(128, 116, 104), .32 * sm(.2, .9, noise(407, 2, 9))); c = mix(rgb(44, 40, 42) * (1 + fine * .2)[..., None], c, top); cv = cavity(h, 8); c *= (1 + np.clip(cv * .8, -.4, .3))[..., None] * (1 - .5 * crack)[..., None] * (1 + noise(408, 60, 400, .4) * .1)[..., None]; save('basalt', c, h, .045)
def slag():
    r = np.random.default_rng(411); a, ca, ea = pack(412, 210, .012); b, cb, eb = pack(413, 1500, .006); w = sm(-.2, .3, noise(414, 2, 9)); h = a * (.35 + .65 * w) + b * .4 * (1 - .5 * w) + noise(415, 30, 200, .9) * .08; tone = ca * w + cb * (1 - w); gap = np.clip(ea * w + eb * (1 - w), 0, 1)
    c = mix(rgb(92, 78, 70), rgb(150, 128, 112), tone); c = mix(c, rgb(120, 104, 110), .45 * sm(.4, .9, cb)); rust = sm(0, .8, noise(416, 3, 16)); c = mix(c, rgb(146, 92, 58), .45 * rust); pit = np.exp(-(cells(417, 2600, .01)[0] / .0035) ** 2); c *= (.38 + .62 * sm(0, .12, gap))[..., None] * (1 - .4 * pit * w)[..., None] * (1 + np.clip(cavity(h, 9) * .6, -.4, .35))[..., None] * (1 + noise(418, 50, 420, .5) * .13)[..., None]; h -= pit * .12; save('slag', c, h, .075)
def magrock():
    r = np.random.default_rng(421); d, e, i, v, n = cells(422, 46, .022); t = r.normal(0, 1, (n, 2)) * 1.4; lv = r.random(n); d2, e2, i2, v2, n2 = cells(423, 420, .010); t2 = r.normal(0, 1, (n2, 2)) * 1.5; lv2 = r.random(n2); live = sm(-.15, .35, noise(424, 2, 6)); vein = np.exp(-(e / .0042) ** 2) * live; halo = np.exp(-(e / .016) ** 2) * live
    h = lv[i] * .5 + (v * t[i]).sum(-1) * 2.0 + (lv2[i2] * .25 + (v2 * t2[i2]).sum(-1) * 3.6) * .6 + (1 - np.exp(-e / .014)) * .55 + noise(425, 20, 180, .9) * .07 - np.exp(-(e / .003) ** 2) * .3; c = mix(rgb(70, 64, 68), rgb(104, 94, 94), lv[i]) * (1 + (lv2[i2] - .5) * .3)[..., None]; c *= (1 + np.clip(cavity(h, 9) * 1.4, -.45, .4))[..., None] * (1 + noise(426, 40, 260, .5) * .1)[..., None]
    c = mix(c, rgb(150, 52, 20), .55 * halo); c = mix(c, rgb(255, 128, 36), vein); c = mix(c, rgb(255, 214, 120), np.exp(-(e / .0016) ** 2) * live); save('magrock', c, h, .08)
if __name__ == '__main__':
    for n in sys.argv[1:] or ALL: globals()[n]()
