"""Write files.json: every picture, model and sound of the game with a mark of its contents, and the version of the page and scripts (v). sw.js keeps files on the players' devices by it.
Run it as the LAST step before every commit that changes a file of the game:   python tools/filelist.py      (tests/app.js fails when it was forgotten)"""
import hashlib, json, os, subprocess
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = ('server/', 'tests/', 'tools/', '.claude/'); EXT = ('.webp', '.avif', '.png', '.bin', '.pak', '.ogg', '.mp3', '.m4a', '.wav', '.glb', '.txt', '.woff2', '.json')
names = subprocess.run(['git', '-C', R, 'ls-files', '-z', '-c', '-o', '--exclude-standard'], capture_output=True, check=True).stdout.decode().split('\0')
def data(n):
    b = open(os.path.join(R, n), 'rb').read()
    return b.replace(b'\r\n', b'\n') if n.endswith(('.txt', '.json', '.js', '.html')) else b   # as the sites send it
names = sorted(n for n in names if n and not n.startswith(OUT) and n != 'files.json' and os.path.isfile(os.path.join(R, n)))
files = {n: hashlib.sha1(data(n)).hexdigest()[:10] for n in names if n.endswith(EXT)}
v = hashlib.sha1(b''.join(data(n) for n in names if n == 'index.html' or n.endswith('.js'))).hexdigest()[:10]
open(os.path.join(R, 'files.json'), 'w', encoding='utf8', newline='\n').write(json.dumps({'v': v, 'files': files}, separators=(',', ':')).replace('","', '",\n"') + '\n')
print(len(files), 'files, version', v)
