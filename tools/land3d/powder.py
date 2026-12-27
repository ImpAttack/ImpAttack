"""The Powder Chamber (a lair district): two powder kegs, and a tray with one bomb of each kind in front of them. Added to land3d/things.* without baking the rest again.
   python powder.py <work folder>    <work folder>/keg/ holds the free (CC0) keg model as props.py wants it, with qem.exe beside it. It can be run again: the old Powder Chamber is replaced.
   Its picture shares the last cell of the sheet with the colour strips of things.py (crystal, wood, leaf), which move together to the left
"""
import sys, os, json, struct, numpy as np
import props as K
from PIL import Image
OUT = K.OUT; G = 5; SL = .22; X0, KEG = .25, .72  # shares of a cell: the strips, where the keg's picture starts, how big it is
COL = ['#ff8a2a', '#7fd03d', '#46d8ff', '#cfeaff']  # fire, poison, lightning, frost
h = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float)
def paint(c):
    im = np.zeros((c, c, 3)); y0 = int(c * .75); H = c - y0; w = (1 - X0) * c / 7
    for i in range(7):
        a, b = int(X0 * c + i * w), int(X0 * c + (i + 1) * w); t = np.linspace(0, 1, H)[:, None, None]; r = np.random.default_rng(i)
        if i < 4: k = h(COL[i]); g = np.where(t < .12, 255 * (1 - t / .12) + k * t / .12, k * np.clip(1.12 - .95 * t, .2, 1.1)); im[y0:, a:b] = np.broadcast_to(g, (H, b - a, 3))
        elif i == 4: n = r.random((H, 1, 1)) * .22 + r.random((H, b - a, 1)) * .1 + .8; im[y0:, a:b] = h('#8a5c33') * n
        elif i == 5: im[y0:, a:b] = h('#3b3f47') * (1.25 - .7 * t)
        else: im[y0:, a:b] = h('#d8bd86') * (.75 + .3 * (np.indices((H, b - a)).sum(0) // max(2, c // 100) % 2))[..., None]
    return np.clip(im, 0, 255)
def patch(i, u, v): return np.stack([X0 + (1 - X0) * (i + .25 + .5 * np.asarray(u)) / 7, .76 + .225 * np.asarray(v)], -1)
def parts(low):
    P, N, U = [], [], []
    def tri(p, n, uv): P.append(p); N.append(n); U.append(uv)
    def box(c, s, k, sh=0):
        c, s = np.array(c, float), np.array(s, float) / 2
        for ax in range(3):
            for d in (-1, 1):
                if ax == 1 and d < 0: continue
                n = np.zeros(3); n[ax] = d; a, b = [i for i in range(3) if i != ax]; q = []
                for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)): v = c.copy(); v[ax] += d * s[ax]; v[a] += i * s[a]; v[b] += j * s[b]; q.append(v)
                if np.dot(np.cross(q[1] - q[0], q[2] - q[0]), n) < 0: q = q[::-1]
                e = patch(k, [0, 1, 1, 0], np.array([0, 0, 1, 1]) * .9 + .05)
                for t in ((0, 1, 2), (0, 2, 3)): tri([q[i] for i in t], [n] * 3, [e[i] for i in t])
    def ball(c, r, k):
        A, B = (8, 5) if low else (14, 8); L = np.array([-.4, .8, .45]) / np.linalg.norm([-.4, .8, .45]); V = lambda i, j: np.array([np.cos(i / A * 6.2832) * np.sin(j / B * 3.1416), np.cos(j / B * 3.1416), np.sin(i / A * 6.2832) * np.sin(j / B * 3.1416)])
        for i in range(A):
            for j in range(B):
                q = [V(i, j), V(i + 1, j), V(i + 1, j + 1), V(i, j + 1)]
                for t in ((0, 1, 2), (0, 2, 3)):
                    p = [q[z] for z in t]
                    if np.linalg.norm(np.cross(p[1] - p[0], p[2] - p[0])) < 1e-6: continue
                    if np.dot(np.cross(p[1] - p[0], p[2] - p[0]), sum(p)) < 0: p = p[::-1]
                    tri([np.array(c) + r * x for x in p], p, [patch(k, .5, (1 - x @ L) / 2 * .96 + .02) for x in p])
    def rod(a, b, r0, r1, k):
        a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); s = np.cross(d, [0, 0, 1.] if abs(d[2]) < .9 else [1., 0, 0]); s /= np.linalg.norm(s); t = np.cross(d, s); m = 5 if low else 8; R = lambda i: np.cos(i / m * 6.2832) * s + np.sin(i / m * 6.2832) * t
        for i in range(m):
            q = [(a + r0 * R(i), R(i), (0, 0)), (a + r0 * R(i + 1), R(i + 1), (1, 0)), (b + r1 * R(i + 1), R(i + 1), (1, 1)), (b + r1 * R(i), R(i), (0, 1))]
            for z in ((0, 1, 2), (0, 2, 3)):
                p = [q[y] for y in z]
                if np.dot(np.cross(p[1][0] - p[0][0], p[2][0] - p[0][0]), p[0][1]) < 0: p = p[::-1]
                tri([x[0] for x in p], [x[1] for x in p], [patch(k, *x[2]) for x in p])
            if r1 > .004: p = [b, b + r1 * R(i), b + r1 * R(i + 1)]; p = p if np.dot(np.cross(p[1] - p[0], p[2] - p[0]), d) > 0 else p[::-1]; tri(p, [d] * 3, [patch(k, .5, .1)] * 3)
    for i in range(4): box((0, .02, -.3 + i * .2), (.9, .04, .186), 4)  # the planks it all stands on
    box((0, .10, .19), (.86, .12, .02), 4); box((0, .10, .41), (.86, .12, .02), 4); box((-.42, .10, .30), (.02, .12, .22), 4); box((.42, .10, .30), (.02, .12, .22), 4); box((0, .06, .3), (.84, .04, .2), 4)
    for i in range(4): x = -.303 + i * .202; ball((x, .175, .3), .088, i); rod((x, .245, .3), (x, .285, .3), .036, .032, 5); rod((x, .28, .3), (x + .03, .335, .315), .011, .008, 6)
    return np.array(P), np.array(N), np.array(U)
def turn(p, a): c, s = np.cos(a), np.sin(a); return p @ np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])
if __name__ == '__main__':
    for low, full, sfx in ((0, 2048, ''), (1, 1024, '-s')):
        b = open(f'{OUT}/things{sfx}.bin', 'rb').read(); n = struct.unpack_from('<i', b)[0]; head = json.loads(b[4:4 + n]); T = np.dtype([('p', '<i2', 3), ('n', 'i1', 3), ('s', 'i1'), ('u', '<u2', 2)]); D = np.frombuffer(b, T, offset=4 + n).copy(); im = np.array(Image.open(f'{OUT}/things{sfx}.webp').convert('RGB')).astype(float); c = full // G; o = (G - 1) * c
        if 'powder' in head: at, k = head.pop('powder'); D = D[:at]; assert at + k >= len(D)
        else:  # the strips move to the left of their cell, and what uses them follows
            S = Image.fromarray(im[o:o + c, o:o + c].astype(np.uint8)).resize((int(c * SL), c), Image.BILINEAR); im[o:o + c, o:o + int(c * SL)] = np.array(S)
            for q in ('cry', 'rotor'): a, k = head[q]; u = D['u'][a:a + k, 0] / 65535 * full; D['u'][a:a + k, 0] = np.round((o + (u - o) * SL) / full * 65535)
        cell = paint(c); cell[:, :int(c * SL)] = im[o:o + c, o:o + int(c * SL)]; cell[:, int(c * SL):int(X0 * c)] = im[o:o + c, o + int(c * SL) - 1][:, None]; z = int(KEG * c)
        pic, p, vn, uv = K.bake('keg', (620, 260)[low], 0, z, 1.35, .9); cell[:z, int(X0 * c):int(X0 * c) + z] = pic; im[o:o + c, o:o + c] = cell; uv = uv * z / c + np.array([int(X0 * c) / c, 0])
        q = p.reshape(-1, 3); p = p - [(q[:, 0].min() + q[:, 0].max()) / 2, q[:, 1].min(), (q[:, 2].min() + q[:, 2].max()) / 2]; wide = np.ptp(q[:, 0]); P, N, U = parts(low); P, N, U = [P], [N], [U]
        for x, zz, s, a in ((-.225, -.235, .41, .3), (.225, -.245, .37, 2.2)): P.append(turn(p * s / wide, a) + [x, .04, zz]); N.append(turn(vn, a)); U.append(uv)
        P, N, U = np.concatenate(P).reshape(-1, 3), np.concatenate(N).reshape(-1, 3), np.concatenate(U).reshape(-1, 2); r = np.zeros(len(P), T); r['p'] = np.round(P * 8192); r['n'] = np.round(N / np.linalg.norm(N, axis=1, keepdims=True) * 127); r['u'] = np.round(np.clip((o + U * c) / full, 0, 1) * 65535)
        head['powder'] = [len(D), len(r)]; e = json.dumps(head).encode(); e += b' ' * (-len(e) % 4); open(f'{OUT}/things{sfx}.bin', 'wb').write(np.int32(len(e)).tobytes() + e + D.tobytes() + r.tobytes()); Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(f'{OUT}/things{sfx}.webp', quality=88, method=6)
        print(sfx or 'full', len(r) // 3, 'triangles, top', round(P[:, 1].max(), 2), [os.path.getsize(f'{OUT}/things{sfx}.{x}') // 1024 for x in ('bin', 'webp')], 'KB')
