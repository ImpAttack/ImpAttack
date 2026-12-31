"""Pack the painted icons (icons/*.webp) into one file, icons/all.pak, so that the page fetches one file instead of a hundred.
Format, the same as the sound packs: 4 bytes (little endian) = length of the list, the list as JSON {name: [start, length]}, then the pictures as they are.
Run it again after an icon changes:   python tools/iconpak.py      It also writes the pack's mark (PICV) into index.html, so nobody keeps an old pack."""
import glob, hashlib, json, os, re, struct
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ix, body = {}, b''
for f in sorted(glob.glob(os.path.join(R, 'icons', '*.webp'))):
    d = open(f, 'rb').read(); ix[os.path.basename(f)[:-5]] = [len(body), len(d)]; body += d
j = json.dumps(ix, separators=(',', ':')).encode(); out = struct.pack('<I', len(j)) + j + body
open(os.path.join(R, 'icons', 'all.pak'), 'wb').write(out); v = hashlib.sha1(out).hexdigest()[:8]
p = os.path.join(R, 'index.html'); s = open(p, encoding='utf8', newline='').read(); n, k = re.subn(r"PICV='\w*'", "PICV='" + v + "'", s); assert k == 1
if n != s: open(p, 'w', encoding='utf8', newline='').write(n)
print(len(ix), 'icons,', len(out), 'bytes, mark', v)
