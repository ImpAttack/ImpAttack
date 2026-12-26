"""Trees, cactuses, palms and rocks of the normal view (land2d/props.webp), pictures of the same free (CC0) models the turning camera uses.
  python tools/land2d/props.py <work folder>    each prop needs <work folder>/<name>/ with pos.npy uv.npy nor.npy idx.npy tex0.bin (see tools/land3d/props.py)
One sheet of 4 x 4 places, 204 x 216 each (3 times the game's 68 x 72 units, the middle of the prop at 34, 42), in the order of PSK in index.html. Seen a little from above, like the characters, lit from the top left."""
import sys, os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from concurrent.futures import ProcessPoolExecutor
W = os.path.abspath(sys.argv[1]); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'land2d', 'props.webp'); SW, SH, Q, CX, FT, XP = 204, 216, 3, 34, 54, 1
# place: model, turn, height or width in units (h/w), brightness, tint
S = [('boul', 40, ('w', 34), 1.15, (1, .92, .78)), ('saguaro', 20, ('h', 44), 1.25, (1, 1, 1)), ('srock', 10, ('w', 34), 1.0, (1, 1, 1)), ('snowpine', 0, ('h', 50), 1.12, (.93, 1, 1.02)), ('junt', 0, ('h', 50), 1.35, (.74, .92, .72)), ('oak', 0, ('h', 48), 1.3, (.60, .80, .60)), ('oak', 130, ('h', 50), 1.25, (.66, .80, .56)), None] + [('palm', k * 45 + 10, ('h', 48), 1.12, (.86, 1.0, .58)) for k in range(8)]
def shot(a):
    im = np.zeros((SH, SW, 4))
    if a is None: return im
    n, tn, (ax, u), br, ti = a; D = os.path.join(W, n); P, UV, N = (np.load(os.path.join(D, f + '.npy')).astype(np.float32) for f in ('pos', 'uv', 'nor')); I = np.load(os.path.join(D, 'idx.npy')).reshape(-1, 3).astype(int); tx = np.fromfile(os.path.join(D, 'tex0.bin'), np.uint8); z = int(round((len(tx) / 3) ** .5)); tx = tx.reshape(z, z, 3)
    r = np.random.default_rng(3); A, B, C = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]; ar = np.linalg.norm(np.cross(B - A, C - A), axis=1); k = r.choice(len(I), 5000000, p=ar / ar.sum()); a1, b1 = r.random((2, len(k), 1)).astype(np.float32); f = a1 + b1 > 1; a1, b1 = np.where(f, 1 - a1, a1), np.where(f, 1 - b1, b1); w = 1 - a1 - b1
    mix = lambda V: V[I[k, 0]] * w + V[I[k, 1]] * a1 + V[I[k, 2]] * b1; p, uv, no = mix(P), mix(UV), mix(N); no /= np.linalg.norm(no, axis=1, keepdims=True) + 1e-9
    c = np.radians(tn); R = np.array([[np.cos(c), 0, np.sin(c)], [0, 1, 0], [-np.sin(c), 0, np.cos(c)]]); p = p @ R.T; no = no @ R.T; p[:, 1] -= p[:, 1].min(); p[:, [0, 2]] -= (p[:, [0, 2]].max(0) + p[:, [0, 2]].min(0)) / 2 if ax == 'w' else np.median(p[p[:, 1] < np.ptp(p[:, 1]) * .1][:, [0, 2]], axis=0)
    s = u / (np.ptp(p[:, 1]) if ax == 'h' else np.ptp(p[:, 0])); e = np.radians(28); X = p[:, 0] * s; Y = -(p[:, 1] * np.cos(e) - p[:, 2] * np.sin(e)) * s; Z = p[:, 1] * np.sin(e) + p[:, 2] * np.cos(e)
    foot = FT; m = 3 * Q; xi, yi = ((X + CX) * m).astype(int), ((Y + foot - (0 if ax == 'h' else 2)) * m).astype(int); g = (xi >= 0) & (yi >= 0) & (xi < SW * Q) & (yi < SH * Q); xi, yi = xi[g], yi[g]; out = 1 - g.mean()
    L = np.array([-.48, .72, .50]); L /= np.linalg.norm(L); col = tx[np.clip((uv[g, 1] % 1 * z).astype(int), 0, z - 1), np.clip((uv[g, 0] % 1 * z).astype(int), 0, z - 1)] / 255.; h = np.clip(p[g, 1] / np.ptp(p[:, 1]), 0, 1); li = .42 + .75 * np.clip(no[g] @ L, 0, 1) + .12 * np.clip(-no[g, 0], 0, 1)
    col = col * (li * (.72 + .38 * h) * br)[:, None] * ti; o = np.argsort(Z[g]); B_ = np.zeros((SH * Q, SW * Q, 4)); B_[yi[o], xi[o], :3] = col[o]; B_[yi[o], xi[o], 3] = 1
    B_[..., :3] *= B_[..., 3:]; B_ = B_.reshape(SH, Q, SW, Q, 4).mean((1, 3)); al = np.clip(B_[..., 3:] * 1.6, 0, 1); rgb = np.where(B_[..., 3:] > 0, B_[..., :3] / np.maximum(B_[..., 3:], 1e-6), 0)
    rgb = np.clip(rgb + .45 * (rgb - gaussian_filter(rgb * al, (1, 1, 0)) / np.maximum(gaussian_filter(al, (1, 1, 0)), 1e-3)) * al, 0, 1)
    rim = np.clip(gaussian_filter(al[..., 0], 1.1) * 1.7, 0, 1)  # a thin dark edge: it stands out from leaves of the same colour
    yy, xx = np.mgrid[0:SH, 0:SW] / 3.; sw = {'h': 13, 'w': u * .52}[ax]; sha = .42 * np.clip(1.25 - np.hypot((xx - CX - 3) / sw, (yy - foot + 1) / (sw * .38)), 0, 1)
    under = np.maximum(sha, rim * .55); A_ = al[..., 0] + under * (1 - al[..., 0]); im[..., :3] = rgb * (al / np.maximum(A_[..., None], 1e-6)); im[..., 3] = A_
    print(n, tn, 'outside %.3f' % out); return im
if __name__ == '__main__':
    with ProcessPoolExecutor(8) as ex: I = list(ex.map(shot, S))
    o = np.zeros((SH * 4, SW * 4, 4))
    for i, a in enumerate(I): o[i // 4 * SH:(i // 4 + 1) * SH, i % 4 * SW:(i % 4 + 1) * SW] = a
    Image.fromarray((np.clip(o, 0, 1) * 255).astype(np.uint8), 'RGBA').save(OUT, quality=86, method=6); print(os.path.getsize(OUT) // 1024, 'KB')
