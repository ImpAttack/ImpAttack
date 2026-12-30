"""Builds sounds/voices.pak (+ voices-mp3.pak) from recordings of the imps.

  python -I tools/sounds/voices.py <folder with the recordings> [sheet.png]

The recordings are named "<Imp> <Moment>.ogg" (or .wav, .mp3): Moment is Hit, Death, Gold or Laugh. Each holds three takes with a pause between them.
The chicken (an imp under the hex) has Walking (three takes), Transform and Death (one take each). An imp without
recordings keeps the common sounds. Every take is cut out, made mono, cleaned of rumble, brought closer to the tone of the others (2.5 dB at most, so every imp stays
itself) and set to the loudness of the sound it replaces: the loudest 120 ms after K-weighting, in dB. The files have the format of effects.pak (see make.py); the names are imp_moment.
Needs numpy, scipy and imageio_ffmpeg."""
import sys, os, json, struct, subprocess, glob
import numpy as np, imageio_ffmpeg
from scipy.signal import lfilter, butter, sosfiltfilt
from scipy.ndimage import maximum_filter1d, gaussian_filter1d
F = imageio_ffmpeg.get_ffmpeg_exe(); FS = 48000; N = 3
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); OUT = os.path.join(ROOT, 'sounds')
LEVEL = {'hit': -10.5, 'death': -11, 'gold': -16, 'laugh': -14, 'transform': -11, 'walking': -18}  # measured: hits -9.1 to -12.4, deaths -9.4 and -13.5; a gold line sits a little over the coins (-20), a laugh under the hits
def dec(f): return np.frombuffer(subprocess.run([F, '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(FS), 'pipe:1'], capture_output=True, check=True).stdout, np.float32).astype(float)
def kw(x): return lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x))
def loud(x, s=.12):  # the loudest s seconds
    y = np.concatenate([kw(x) ** 2, np.zeros(int(s * FS))]); c = np.concatenate([[0], np.cumsum(y)]); n = int(s * FS); return 10 * np.log10(((c[n:] - c[:-n]) / n).max() + 1e-12)
def limit(x, top=.89):  # turns down only the moments that would go over the top
    n = int(.004 * FS); p = maximum_filter1d(np.abs(x), 2 * n + 1); return x * gaussian_filter1d(maximum_filter1d(-np.minimum(1, top / np.maximum(p, 1e-9)), 2 * n + 1) * -1, n / 2)
def takes(x, N=N, soft=24):  # the N takes: everything well above the noise, parted at the N - 1 longest pauses. Takes that run close together need a stricter line between voice and noise
    h = FS // 200; d = 10 * np.log10(np.mean(x[:len(x) // h * h].reshape(-1, h) ** 2, 1) + 1e-12); d = gaussian_filter1d(d, 1.5); lo = max(np.percentile(d, 8) + 9, d.max() - 44)
    for th in np.arange(lo, d.max() - 14, 2):
        on = np.where(d > th)[0]; run = [[on[0], on[0]]]
        for i in on[1:]:
            if i - run[-1][1] > 6: run.append([i, i])
            else: run[-1][1] = i
        run = [r for r in run if r[1] - r[0] >= 3 and d[r[0]:r[1] + 1].max() > d.max() - 34]
        gap = sorted(sorted(range(1, len(run)), key=lambda k: run[k - 1][1] - run[k][0])[:N - 1])
        if len(gap) < N - 1: continue
        S = [(run[a][0], run[b - 1][1] + 1) for a, b in zip([0] + gap, gap + [len(run)])]
        if all(d[a:b].max() > d.max() - 24 and b - a >= 24 for a, b in S): break
    else: raise ValueError('fewer than %d takes' % N)
    out = []
    for a, b in S:
        p = d[a:b].max(); k = a + np.where(d[a:b] > max(p - 36, min(p - 12, np.percentile(d, 8) + 12)))[0]; f = a + np.where(d[a:b] > p - soft)[0][0]; out.append((max(a, k[0] - 4, f - 12) * h, min(b, k[-1] + 8) * h))  # starts at most 60 ms before it is well heard, no hiss before or after a quiet take
    return out
BD = [(100, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 14000)]
def tone(x): s = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / FS); v = np.array([10 * np.log10(s[(f >= a) & (f < b)].sum() + 1e-9) for a, b in BD]); return v - v[1:5].mean()
def shape(x, g):  # g: dB for each band, smooth between them
    f = np.fft.rfftfreq(len(x), 1 / FS); c = [np.sqrt(a * b) for a, b in BD]; return np.fft.irfft(np.fft.rfft(x) * 10 ** (np.interp(np.log(np.maximum(f, 1)), np.log(c), g) / 20), len(x))
def enc(x, kind):
    a = ['-c:a', 'libopus', '-b:a', '56k', '-f', 'ogg'] if kind == 'ogg' else ['-c:a', 'libmp3lame', '-b:a', '64k', '-ar', '44100', '-f', 'mp3']
    r = subprocess.run([F, '-v', 'error', '-f', 'f32le', '-ar', str(FS), '-ac', '1', '-i', 'pipe:0', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact'] + a + ['pipe:1'], input=x.astype(np.float32).tobytes(), capture_output=True); assert r.stdout, r.stderr; return r.stdout
MID = np.array([-27.664046983363146, -8.043807041925783, 2.960456015649585, 3.6264320796749607, -1.1370078013689013, -10.48048284610496, -20.9416805237845])  # the median tone of the first nine imps: fixed, so new imps never change the older ones
def main():
    sos = butter(2, 85, 'high', fs=FS, output='sos'); C = {}
    for f in sorted(glob.glob(os.path.join(sys.argv[1], '*'))):
        q = os.path.splitext(os.path.basename(f))[0].lower().split()
        if len(q) != 2 or q[1] not in LEVEL or not f.lower().endswith(('.ogg', '.wav', '.mp3')): print('skipped', os.path.basename(f)); continue
        x = dec(f); s = takes(x, 1, 40) if q[0] == 'chicken' and q[1] != 'walking' else takes(x); C[q[0] + '_' + q[1]] = (x, s)
    T = {}
    for n, (x, s) in C.items():
        y = sosfiltfilt(sos, x); T[n] = [y[max(0, a - int(.012 * FS)):b + int(.05 * FS)].copy() for a, b in s]
    imps = sorted({n.split('_')[0] for n in T}); mean = {i: np.mean([tone(t) for n in T if n.startswith(i + '_') for t in T[n]], 0) for i in imps}; mid = MID
    print('median tone of these', np.median(list(mean.values()), 0).tolist())
    for n in T:  # a low rumble before the voice (more than .1 s of it) goes too
        for k, t in enumerate(T[n]):
            h = FS // 200; e = 10 * np.log10(np.mean(kw(t)[:len(t) // h * h].reshape(-1, h) ** 2, 1) + 1e-12); a = max(0, np.where(e > e.max() - 30)[0][0] - 8) * h
            if a > .1 * FS and not n.startswith('chicken'): T[n][k] = t[a:]; print('rumble cut', n, k, '%.2fs' % (a / FS))
    J = []
    for n in sorted(T):
        i, m = n.split('_'); g = np.clip((mid - mean[i]) * .35, -2.5, 2.5) * (i != 'chicken')
        for k, t in enumerate(T[n]):
            t = shape(np.concatenate([t, np.zeros(480)]), g)[:len(t)]; e = min(int(.045 * FS), len(t) // 4); t[:240] *= np.linspace(0, 1, 240); t[-e:] *= np.linspace(1, 0, e) ** 1.5
            for _ in range(4): t = limit(t * 10 ** (min(26, LEVEL[m] - loud(t)) / 20))
            J.append((n, k, t, C[n][1][k], g))
    for kind, nm in (('ogg', 'voices.pak'), ('mp3', 'voices-mp3.pak')):
        ix, o, D = {}, 0, [enc(j[2], kind) for j in J]
        for j, d in zip(J, D): ix.setdefault(j[0], []).append([o, len(d)]); o += len(d)
        h = json.dumps(ix, separators=(',', ':')).encode(); open(os.path.join(OUT, nm), 'wb').write(struct.pack('<I', len(h)) + h + b''.join(D)); print(nm, len(J), 'takes', o // 1024, 'KB')
    for n in sorted(T): q = [j for j in J if j[0] == n]; print('%-14s' % n, ' '.join('%.2f-%.2f (%.2fs %.1fdB pk%.2f)' % (j[3][0] / FS, j[3][1] / FS, len(j[2]) / FS, loud(j[2]), np.abs(j[2]).max()) for j in q))
    for i in imps: print(i, 'tone', np.round([j[4] for j in J if j[0].startswith(i + '_')][0], 1))
    if len(sys.argv) > 2:
        from PIL import Image, ImageDraw
        im = Image.new('RGB', (1500, 46 * len(C)), 'white'); d = ImageDraw.Draw(im)
        for r, n in enumerate(sorted(C)):
            x, s = C[n]; w = 1380 / len(x); p = np.sqrt(np.abs(x) / np.abs(x).max())
            for a, b in s: d.rectangle([110 + a * w, 46 * r + 2, 110 + b * w, 46 * r + 43], fill='#bfe3c0')
            for i, q in enumerate(np.array_split(p, 1380)): d.line([110 + i, 46 * r + 23 - q.max() * 20, 110 + i, 46 * r + 23 + q.max() * 20], fill='black')
            d.text((2, 46 * r + 16), n, fill='red')
        im.save(sys.argv[2])
if __name__ == '__main__': main()
