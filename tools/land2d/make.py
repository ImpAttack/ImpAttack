"""The normal view's ground and wall pictures (land2d/<name>.webp, 320 x 320 = 8 x 8 tiles, seamless), made from the detailed ones of the turning camera (land3d/).
  python -I tools/land2d/make.py [sheet.png <folder with the old pictures>]
Seen straight from above there is no light to turn, so the light (from the top left, as everywhere in the normal view) is painted in with the normal map. Each picture keeps the average colour given in its
row, close to the drawn picture it replaces, so floors and walls stay as easy to tell apart, and floors are kept calmer than walls so creatures and treasure stand out."""
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); N = 320
# name: (picture, average colour, contrast, light, [patches: picture, average colour, share, contrast])
T = {
 'grass': ('grass', (70, 108, 44), .95, .55, ('dirt', (92, 90, 50), .09, .5)), 'hedge': ('leaf', (45, 86, 33), 1.35, 1.2, None), 'forest': ('leaf', (20, 45, 19), 1.2, 1.0, None), 'road': ('dirt', (138, 108, 72), .5, .7, None),
 'crate': ('crate', (120, 84, 50), 1.1, .8, None), 'brick': ('brick', (58, 57, 64), 1.15, 1.0, None), 'flag': ('slab', (60, 58, 61), .95, .8, None),
 'wood': ('wood', (62, 74, 36), .95, .7, ('litter', (66, 84, 36), .5, .9)), 'marsh': ('marsh', (72, 78, 42), 1.0, .7, None), 'reed': ('reed', (86, 86, 42), 1.3, 1.1, None),
 'desg': ('sand', (212, 180, 124), .9, .9, ('gravel', (186, 156, 108), .16, .5)), 'dess': ('dune', (186, 138, 80), 1.3, 1.3, None), 'desw': ('sandrock', (158, 104, 60), 1.2, 1.0, None),
 'mtng': ('scree', (94, 91, 84), .85, .8, ('snow', (186, 194, 204), .10, .8)), 'mtns': ('rubble', (160, 152, 138), .74, .8, None), 'mtnw': ('stone', (72, 70, 70), 1.1, 1.0, None),
 'oasg': ('grass', (104, 138, 62), .9, .6, ('sand', (176, 158, 104), .22, .7)), 'oass': ('frond', (58, 104, 38), 1.35, 1.2, None), 'oasw': ('broad', (34, 60, 25), 1.2, 1.0, None),
 'jung': ('litter', (70, 74, 34), .95, .8, ('dirt', (74, 62, 38), .2, .8)), 'juns': ('vine', (42, 76, 28), 1.35, 1.2, None), 'junw': ('broad', (30, 54, 22), 1.2, 1.0, None),
 'lavg': ('basalt', (76, 70, 70), .85, .8, None), 'lavs': ('slag', (118, 92, 76), .8, .62, None), 'lavw': ('magrock', (52, 42, 42), 1.25, 1.0, None)}
def pic(n, avg, con, light):
    a = np.asarray(Image.open(os.path.join(R, 'land3d', n + '.webp')).convert('RGB'), float) / 255; m = np.asarray(Image.open(os.path.join(R, 'land3d', n + '_n.webp')).convert('RGB'), float)[..., 0] / 127.5 - 1; s = m.shape[0]
    nx, ny = m[:, :s], m[:, s:]
    if light < 0: ny = -ny
    a = a * np.clip(1 + abs(light) * (-.62 * nx - .62 * ny), .25, 1.9)[..., None]  # the light comes from the top left
    a = np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((N, N), 3, reducing_gap=3), float); b = np.stack([gaussian_filter(a[..., i], 1, mode='wrap') for i in range(3)], -1); a = a + .5 * (a - b)
    if n == 'crate': a = np.asarray(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((N // 2, N // 2), 3), float); a = np.tile(a, (2, 2, 1))  # one crate a tile: each breaks by itself
    if n in ('wood', 'litter', 'leaf', 'vine', 'broad', 'grass'): a[..., 0] = np.minimum(a[..., 0], a[..., 1] * 1.12)  # no red leaves on the ground: they look like berries
    low = np.stack([gaussian_filter(a[..., i], 40, mode='wrap') for i in range(3)], -1); a = a - .6 * (low - a.mean((0, 1)))  # no big light or dark areas: they would show the 8-tile repeat
    mean = a.mean((0, 1)); k = np.array(avg, float); g = k.mean() / mean.mean(); return k + (a - mean) * g * con
def noise(seed, sg): r = np.random.default_rng(seed).normal(size=(N, N)); r = gaussian_filter(r, sg, mode='wrap'); return r / r.std()
def make(n):
    src, avg, con, li, pa = T[n]; a = pic(src, avg, con, li)
    if pa:
        v = noise(sum(map(ord, n)), 15) + .35 * noise(7, 4) + .12 * noise(9, 1.2); t = np.quantile(v, 1 - pa[2]); k = np.clip((v - t) / .5 + .5, 0, 1)[..., None]; a = a * (1 - k) + pic(pa[0], pa[1], pa[3], li) * k
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def web(seed, n, k):  # the net of light on the bottom of a pond, seamless: bright where two cells meet
    r = np.random.default_rng(seed); p = r.random((n, 2)) * N; yy, xx = np.mgrid[0:N, 0:N].astype(float); xx = xx + 7 * noise(seed + 1, 16); yy = yy + 7 * noise(seed + 2, 16)
    d = np.sort(np.stack([np.hypot((xx - a + N / 2) % N - N / 2, (yy - b + N / 2) % N - N / 2) for a, b in p]), 0); return np.exp(-(d[1] - d[0]) / k)
def water():
    a = np.array([30, 92, 148.]) + noise(5, 34)[..., None] * [5, 13, 15] + noise(6, 9)[..., None] * [2, 5, 6] + web(3, 46, 5.5)[..., None] * [36, 62, 62]; Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(os.path.join(R, 'land2d', 'water.webp'), quality=84, method=6)
    w = web(9, 60, 2.6) * np.clip(.55 + .4 * noise(8, 30), 0, 1); o = np.zeros((N, N, 4)); o[..., :3] = [214, 244, 255]; o[..., 3] = 150 * w; Image.fromarray(o.astype(np.uint8), 'RGBA').save(os.path.join(R, 'land2d', 'glint.webp'), quality=80, method=6)
if __name__ == '__main__':
    water()
    I = {n: make(n) for n in T}; tot = 0
    for n, i in I.items(): f = os.path.join(R, 'land2d', n + '.webp'); i.save(f, quality=84, method=6); tot += os.path.getsize(f)
    print(len(I), 'pictures', tot // 1024, 'KB')
    if len(sys.argv) > 2:
        O = {n: ('KT.' if n in ('grass', 'hedge', 'forest', 'road', 'crate', 'brick', 'flag') else 'KT2.' if n in ('wood', 'marsh', 'reed') else 'KT3.%s.' % n[:3]) + (n if n[:3] not in ('des', 'mtn', 'oas', 'jun', 'lav') else n[3]) for n in T}
        o = Image.new('RGB', (8 * 324, 6 * 324))
        for i, n in enumerate(T): o.paste(Image.open(os.path.join(sys.argv[2], O[n] + '.png')).convert('RGB'), (i % 4 * 648, i // 4 * 324)); o.paste(I[n], (i % 4 * 648 + 322, i // 4 * 324))
        o.resize((o.width * 2 // 3, o.height * 2 // 3)).save(sys.argv[1])
