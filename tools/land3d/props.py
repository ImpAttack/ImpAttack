"""Small models of trees, cactuses, rocks and plants for the turning camera, made from detailed .glb models (free, CC0).
   python props.py <work folder>    each prop needs <work folder>/<name>/ with pos.npy uv.npy nor.npy idx.npy tex0.bin (see extract_glb.py of the character tools) and qem.exe beside it
   Writes land3d/props.webp + props.bin and, for phones, props-s.webp + props-s.bin: all models in one picture and one file.
   props.bin: int32 length of the json head, the head {name: [first corner, corners]}, then per corner int16 x y z (1/8192 units), int8 normal x y z, int8 sway, uint16 u v */
"""
import sys, os, json, subprocess, numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from PIL import Image
W = os.path.abspath(sys.argv[1]); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'land3d')
# name: triangles, triangles on a phone, shell (0: keep the model's own surface; else grid size: one closed skin round the leaves), sway of the top, brightness, lift of the dark parts (1 = none)
PROPS = dict(oak=[520, 220, 72, .6, 1.35, 1], snowpine=[460, 200, 72, .35, 1.15, 1], palm=[480, 240, 0, .9, 1.08, 1], saguaro=[300, 150, 0, 0, 1.25, 1], junt=[520, 240, 72, .6, 1.4, .92], boul=[220, 100, 60, 0, 1.15, 1], srock=[200, 90, 60, 0, 1.0, 1], pear=[300, 150, 0, 0, 1.3, 1],
    fern=[240, 110, 0, .8, 1.12, 1], mush=[130, 70, 0, 0, 1.2, 1], lily=[120, 70, 0, 0, 1.35, .95], reed=[240, 110, 0, 1, 1.3, 1], bones=[300, 140, 0, 0, 1.6, .55], stump=[160, 80, 60, 0, 1.25, 1])
TINT = dict(palm=[.82, 1.0, .52], oak=[.55, .75, .60], junt=[.74, .92, .72])  # palms warmer than the original's mint green, the leafy trees deeper
CROWN = dict(oak=9, junt=8)  # how wide the gaps in a crown are that get filled
# our own small plants, drawn from strips of colour (dark at the root, light at the tip) in the 'kit' part of the picture
STRIPS = ['#2c5a1c #8cc94a', '#24501c #6fb03c', '#8a6f3a #e2c886', '#4d6a3a #cfe0d8', '#f4f0e4 #ffffff', '#e8a818 #ffe060', '#7a4ac0 #c8a0ff', '#3f7fd0 #b4dcff', '#20401a #4f8a34', '#7a5a20 #f0c040']
def plant(kind):
    r = np.random.default_rng(len(kind) * 7 + ord(kind[-1])); T = []
    def tri(a, b, c, ca, cb, cc): T.append(([a, b, c], [ca, cb, cc]))
    def blade(x, z, a, h, l, w, k):
        d = np.array([np.cos(a), 0, np.sin(a)]); q = np.array([-d[2], 0, d[0]]) * w; o = np.array([x, 0, z]); m = o + d * l * .35 + [0, h * .6, 0]; t = o + d * l + [0, h, 0]; u = (k + .5) / len(STRIPS); tri(o - q, o + q, m + q * .7, (u, 0), (u, 0), (u, .55)); tri(o - q, m + q * .7, m - q * .7, (u, 0), (u, .55), (u, .55)); tri(m - q * .7, m + q * .7, t, (u, .55), (u, .55), (u, 1))
    n = 11 if kind in ('grass', 'dry', 'frost') else 5; g = {'grass': (0, 1), 'dry': (2, 2), 'frost': (3, 3)}.get(kind, (0, 8))
    for i in range(n): a = i / n * 6.283 + r.random() * .7; e = r.random() * .22; blade(np.cos(a) * e, np.sin(a) * e, a + r.random() - .5, (.9 if n > 5 else .45) * (.6 + .6 * r.random()), .3 + .35 * r.random(), .055, g[i % 2])
    if kind[:2] == 'fl':
        k = {'a': 4, 'b': 5, 'c': 6, 'd': 7}[kind[-1]]; u = (k + .5) / len(STRIPS); y = (5.5 + (4 if k != 5 else 3.6)) / len(STRIPS); yc = (9.5 if k != 5 else 9.5) / len(STRIPS)
        for j in range(3):
            a = j * 2.1 + r.random(); o = np.array([np.cos(a) * .28, .62 + .3 * r.random(), np.sin(a) * .28]); s = (8.5) / len(STRIPS); tri(np.array([o[0] * .3 - .025, 0, o[2] * .3]), np.array([o[0] * .3 + .025, 0, o[2] * .3]), o, (s, 0), (s, 0), (s, 1))
            for i in range(5): b = i * 1.2566 + r.random() * .2; c = b + .5; v = lambda t, q, hh: o + [np.cos(t) * q, hh, np.sin(t) * q]; tri(o, v(b - .5, .15, .05), v(c - .5 + .1, .19, .03), (u, 0), (u, .8), (u, 1))
            for i in range(3): tri(o + [0, .045, 0], *[o + [np.cos(i * 2.1 + z) * .055, .03, np.sin(i * 2.1 + z) * .055] for z in (0, 2.1)], (yc, 1), (yc, .7), (yc, .7))
    p = np.array([t[0] for t in T], float); uv = np.array([t[1] for t in T], float); nn = p * [.5, 0, .5] + [0, 1, 0]; nn /= np.linalg.norm(nn, axis=2, keepdims=True); return p, nn, uv
PLANTS = ['grass', 'dry', 'frost', 'fla', 'flb', 'flc', 'fld']
def strips(size):
    h = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float); im = np.zeros((size, size, 3)); t = np.linspace(0, 1, size)[:, None]
    for i, s in enumerate(STRIPS): a, b = map(h, s.split()); x0, x1 = i * size // len(STRIPS), (i + 1) * size // len(STRIPS); im[:, x0:x1] = (a + (b - a) * t)[:, None]
    return im.astype(np.uint8)
def shell(P, F, n, th, cl):
    r = np.random.default_rng(1); a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; ar = np.linalg.norm(np.cross(b - a, c - a), axis=1); k = r.choice(len(F), 1500000, p=ar / ar.sum()); u, v = r.random((2, len(k), 1)); f = u + v > 1; u = np.where(f, 1 - u, u); v = np.where(f, 1 - v, v); Q = a[k] + u * (b[k] - a[k]) + v * (c[k] - a[k])
    s = np.ptp(P, axis=0).max() / n; o = P.min(0) - 12 * s; d = (np.ptp(P, axis=0) / s).astype(int) + 25; G = np.zeros(d, np.float32); i = ((Q - o) / s).astype(int); G[i[:, 0], i[:, 1], i[:, 2]] = 1; 
    if cl > 2: top = np.zeros(d, bool); y0 = int(d[1] * .48); top[:, y0:] = nd.binary_closing(G, iterations=cl)[:, y0:]; G = (G > 0) | top  # crowns are filled, the trunk and its roots are not
    G = nd.binary_fill_holes(nd.binary_closing(G, iterations=2)).astype(np.float32); G = nd.gaussian_filter(G, .9) - th; G[0] = G[-1] = -1
    ins = G > 0; cn = [(x, y, z) for x in (0, 1) for y in (0, 1) for z in (0, 1)]; A = np.stack([G[x:d[0] - 1 + x, y:d[1] - 1 + y, z:d[2] - 1 + z] for x, y, z in cn]); act = (A > 0).any(0) & (A <= 0).any(0); id_ = -np.ones(act.shape, int); id_[act] = np.arange(act.sum()); cell = np.argwhere(act); g = A[:, act]; S = np.zeros((len(cell), 3)); N = np.zeros(len(cell))
    for p in range(8):
        for q in range(p + 1, 8):
            if sum(abs(x - y) for x, y in zip(cn[p], cn[q])) != 1: continue
            m = (g[p] > 0) != (g[q] > 0); t = g[p][m] / (g[p][m] - g[q][m]); S[m] += np.array(cn[p]) + t[:, None] * (np.array(cn[q]) - np.array(cn[p])); N[m] += 1
    V = (cell + S / N[:, None] + .5) * s + o; T = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3; e = [slice(None)] * 3; f = [slice(None)] * 3; e[ax] = slice(0, -1); f[ax] = slice(1, None); X = np.argwhere(ins[tuple(e)] != ins[tuple(f)]); X = X[(X[:, u] > 0) & (X[:, v] > 0) & (X[:, u] < d[u] - 1) & (X[:, v] < d[v] - 1)]; up = ins[X[:, 0], X[:, 1], X[:, 2]]
        def at(a, b): Y = X.copy(); Y[:, u] -= a; Y[:, v] -= b; return id_[Y[:, 0], Y[:, 1], Y[:, 2]]
        q = np.stack([at(1, 1), at(0, 1), at(0, 0), at(1, 0)], 1); q[~up] = q[~up][:, ::-1]; T += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    return V.astype(np.float32), np.concatenate(T).astype(np.int32)
SPECK = {}
def bake(name, tris, sh, size, bright, lift, src=None):  # src: (points, normals, colours) on the surface, for a model that has no picture
    D = os.path.join(W, name); os.chdir(D)
    if src is None: P, UV, NO = np.load('pos.npy'), np.load('uv.npy'), np.load('nor.npy'); I = np.load('idx.npy').reshape(-1, 3).astype(int); tx = np.fromfile('tex0.bin', np.uint8).reshape(2048, 2048, 3)
    else: P = src[0]
    if sh: V, F = shell(P, I, sh, .42, CROWN.get(name, 2))
    else: V, F = np.fromfile('w_pos0.bin', np.float32).reshape(-1, 3), np.fromfile('w_idx0.bin', np.int32).reshape(-1, 3)
    V.tofile('w_pos.bin'); F.astype(np.int32).tofile('w_idx.bin'); open('w_meta.txt', 'w').write(f'{len(V)} {len(F)}\n'); subprocess.run([os.path.join(W, 'qem.exe'), str(tris), 'lp_pos.bin', 'lp_idx.bin'], check=True, stdout=subprocess.DEVNULL)
    L = np.fromfile('lp_pos.bin', np.float32).reshape(-1, 3); F = np.fromfile('lp_idx.bin', np.int32).reshape(-1, 3); e = np.linalg.norm(np.cross(L[F[:, 1]] - L[F[:, 0]], L[F[:, 2]] - L[F[:, 0]]), axis=1); F = F[e > 1e-7]; n = len(F); A, B, C = L[F[:, 0]], L[F[:, 1]], L[F[:, 2]]
    # dense colour points on the detailed surface
    if src is not None: q, qn, co = src
    else:
     r = np.random.default_rng(2); a, b, c = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]; ar = np.linalg.norm(np.cross(b - a, c - a), axis=1); k = r.choice(len(I), 700000, p=ar / ar.sum()); u, v = r.random((2, len(k), 1)); f = u + v > 1; u = np.where(f, 1 - u, u); v = np.where(f, 1 - v, v); w = 1 - u - v; q = w * a[k] + u * b[k] + v * c[k]; t = w * UV[I[k, 0]] + u * UV[I[k, 1]] + v * UV[I[k, 2]]; qn = w * NO[I[k, 0]] + u * NO[I[k, 1]] + v * NO[I[k, 2]]; qn /= np.linalg.norm(qn, axis=1, keepdims=True) + 1e-9
     co = tx[(t[:, 1] % 1 * 2047).astype(int), (t[:, 0] % 1 * 2047).astype(int)].astype(np.float32)
    if name == 'mush': co = co @ np.array([[.62, .34, .16], [.20, .42, .12], [.10, .10, .40]], np.float32)  # a brown cap: small red things on the ground look like berries
    if name[:-1] in SPECK:  # thin straw or boards with dark insides that shine through as specks: each point takes the brighter half of its neighbours
        d_, ix = cKDTree(q).query(q, k=SPECK[name[:-1]], workers=6); g_ = co[ix]; l_ = g_.sum(2); m_ = (l_ >= np.quantile(l_, .5 if SPECK[name[:-1]] < 20 else .8, axis=1, keepdims=True))[..., None]; co = (g_ * m_).sum(1) / m_.sum(1)
    # how open each point is to the sky: how much of the model is round it and above it
    s = 1.9 / 48; o = P.min(0) - .4; gd = ((np.ptp(P, axis=0) + .8) / s).astype(int) + 2; G = np.zeros(gd, np.float32); i = ((q - o) / s).astype(int); G[i[:, 0], i[:, 1], i[:, 2]] = 1; G = nd.gaussian_filter(nd.binary_fill_holes(G).astype(np.float32), 2.2)
    def sky(p, nn): x = ((p + nn * .07 + np.array([0, .07, 0]) - o) / s).T; return np.clip(1.22 - 1.05 * nd.map_coordinates(G, x, order=1, mode='nearest'), .8 if SPECK.get(name[:-1], 0) > 20 else .35, 1.1)
    ab = np.linalg.norm(B - A, axis=1); cx = ((B - A) * (C - A)).sum(1) / np.maximum(ab, 1e-9); cy = np.sqrt(np.maximum(((C - A) ** 2).sum(1) - cx ** 2, 1e-12)); mn = np.minimum(0, cx); wd = np.maximum(ab, cx) - mn; PAD = 2
    def pack(k):
        ws, hs = np.ceil(wd * k).astype(int) + 2 * PAD + 1, np.ceil(cy * k).astype(int) + 2 * PAD + 1; x = y = rh = 0; pos = np.zeros((n, 2), int)
        for i in np.argsort(-hs):
            if x + ws[i] > size: x = 0; y += rh; rh = 0
            pos[i] = (x, y); x += ws[i]; rh = max(rh, hs[i])
        return y + rh if ws.max() < size else 9e9, pos, ws, hs
    lo, hi = 1., 3000.
    for _ in range(24): m = (lo + hi) / 2; lo, hi = (m, hi) if pack(m)[0] <= size else (lo, m)
    k = lo; _, pos, ws, hs = pack(k); lc = np.zeros((n, 3, 2)); lc[:, 1, 0] = ab; lc[:, 2, 0] = cx; lc[:, 2, 1] = cy; uv = np.stack([pos[:, None, 0] + PAD + (lc[..., 0] - mn[:, None]) * k + .5, pos[:, None, 1] + PAD + lc[..., 1] * k + .5], -1) / size
    pts, dst = [], []
    for i in range(n):
        gx, gy = np.meshgrid(np.arange(ws[i]), np.arange(hs[i])); lx = (gx - PAD) / k + mn[i]; ly = (gy - PAD) / k; tt = ly / cy[i]; ss = (lx - tt * cx[i]) / max(ab[i], 1e-9); pts.append((A[i] + ss[..., None] * (B[i] - A[i]) + tt[..., None] * (C[i] - A[i])).reshape(-1, 3)); dst.append(np.stack([(gy + pos[i, 1]).ravel(), (gx + pos[i, 0]).ravel()], 1))
    pts, dst = np.concatenate(pts), np.concatenate(dst); tr = cKDTree(q); d, ix = tr.query(pts, k=2, workers=2); wg = 1 / (d + 2e-3); wg /= wg.sum(1, keepdims=True); cl = (co[ix] * wg[..., None]).sum(1); nn = (qn[ix] * wg[..., None]).sum(1); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
    fn = np.cross(B - A, C - A); fn /= np.linalg.norm(fn, axis=1, keepdims=True); fr = np.repeat(fn, ws * hs, axis=0); lit = np.clip(.80 + .45 * ((nn - fr) @ np.array([-.55, .75, .35])), .55, 1.35)  # the fine shape, as light and dark
    im = np.zeros((size, size, 3), np.float32); im[:] = cl.mean(0); im[dst[:, 0], dst[:, 1]] = cl * (sky(pts, nn) * lit * bright)[:, None]; im = 255 * np.clip(im / 255 * TINT.get(name, 1), 0, 1) ** lift
    vn = np.zeros_like(L); [np.add.at(vn, F[:, j], np.cross(B - A, C - A)) for j in range(3)]; vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-9; vn = .75 * vn[F] + .25 * fn[:, None]; vn /= np.linalg.norm(vn, axis=2, keepdims=True)
    return im.astype(np.uint8), np.stack([A, B, C], 1) + np.array([0, .95, 0]), vn, uv
if __name__ == '__main__':
    for d in PROPS:
        for x in ('pos', 'idx'):
            if not os.path.exists(f'{W}/{d}/w_{x}0.bin'): os.rename(f'{W}/{d}/w_{x}.bin', f'{W}/{d}/w_{x}0.bin')
    from concurrent.futures import ProcessPoolExecutor as E
    for s, tile, sfx in ((0, 512, ''), (1, 256, '-s')):
        nm = list(PROPS); g = 4; im = np.zeros((g * tile, g * tile, 3), np.uint8); head, body, at = {}, [], 0
        R = [bake(q, PROPS[q][s], PROPS[q][2], tile, PROPS[q][4], PROPS[q][5]) for q in nm]
        for q in PLANTS: p, vn, uv = plant(q); R.append((None, p, vn, uv * (1 - 8 / tile) + 4 / tile))
        im[3 * tile:, 3 * tile:] = strips(tile)
        for i, (q, (pic, p, vn, uv)) in enumerate(zip(nm + PLANTS, R)):
            y, x = divmod(min(i, 15) if pic is not None else 15, g); sw = PROPS[q][3] if pic is not None else .9; hi = 1.9 if pic is not None else 1.0
            if pic is not None: im[y * tile:(y + 1) * tile, x * tile:(x + 1) * tile] = pic
            uv = (uv + np.array([x, y])) / g; p, vn, uv = p.reshape(-1, 3), vn.reshape(-1, 3), uv.reshape(-1, 2); rec = np.zeros(len(p), np.dtype([('p', '<i2', 3), ('n', 'i1', 3), ('s', 'i1'), ('u', '<u2', 2)])); rec['p'] = np.round(p * 8192); rec['n'] = np.round(vn * 127); rec['s'] = np.round(127 * sw * np.clip(p[:, 1] / hi, 0, 1) ** 1.5); rec['u'] = np.round(np.clip(uv, 0, 1) * 65535); head[q] = [at, len(p)]; at += len(p); body.append(rec.tobytes()); print(sfx, q, len(p) // 3)
        h = json.dumps(head).encode(); h += b' ' * (-len(h) % 4); open(f'{OUT}/props{sfx}.bin', 'wb').write(np.int32(len(h)).tobytes() + h + b''.join(body)); Image.fromarray(im).save(f'{OUT}/props{sfx}.webp', quality=84, method=6); print(sfx or 'full', [os.path.getsize(f'{OUT}/props{sfx}.{e}') // 1024 for e in ('bin', 'webp')], 'KB')
