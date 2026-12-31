/* The game's files for the players' browsers.
   - Text (page, scripts, 3D models) goes out compressed: made once per file, off the main thread, and kept in memory.
   - Every file carries a mark of its contents (ETag): a browser that still has the same file gets a short "not changed" (304) instead of the file.
   The page and the scripts are asked about on every visit, so a release is seen at once. Pictures and sounds are used for 10 minutes without asking, the same as on impattack.com. */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const TEXT = new Set(['.html', '.js', '.css', '.svg', '.json', '.txt', '.glb', '.wav', '.webmanifest']), ASK = new Set(['.html', '.js', '.css', '.json', '.txt', '.webmanifest']), MINZ = 1000, KEEP = 40e6 /* bytes of compressed files kept */;
const F = new Map(); let kept = 0; /* file -> { m, s: time and size on the disk, tag, z: { br, gzip } } */
const zip = { br: (d, cb) => zlib.brotliCompress(d, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: d.length } }, cb), gzip: (d, cb) => zlib.gzip(d, { level: 8 }, cb) };
function drop(f) { const o = F.get(f); if (!o) return; for (const k in o.z) if (o.z[k].length) kept -= o.z[k].length; F.delete(f); }
/* the encoding this browser takes, best first ("br;q=0" means it does not) */
function wants(h) { const l = String(h || '').split(',').map(s => s.trim().toLowerCase()).filter(s => !/;\s*q=0(\.0*)?$/.test(s)).map(s => s.split(';')[0].trim()); return l.includes('br') ? 'br' : l.includes('gzip') ? 'gzip' : ''; }
function send(req, res, f, mime) {
  const no = () => { res.statusCode = 404; res.end('not found'); };
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) return no();
    const x = path.extname(f).toLowerCase(); let o = F.get(f); if (o && (o.m !== st.mtimeMs || o.s !== st.size)) { drop(f); o = null; }
    /* the match engine on this same computer asks without the proxy in between: compressing would only cost it time */
    const enc = TEXT.has(x) && st.size >= MINZ && req.headers['x-forwarded-for'] ? wants(req.headers['accept-encoding']) : '';
    const head = () => { res.setHeader('Content-Type', mime); res.setHeader('Cache-Control', ASK.has(x) ? 'no-cache' : 'max-age=600'); if (TEXT.has(x)) res.setHeader('Vary', 'Accept-Encoding'); res.setHeader('ETag', 'W/"' + o.tag + '"'); };
    const same = () => String(req.headers['if-none-match'] || '').split(',').some(t => t.trim().replace(/^W\//, '') === '"' + o.tag + '"');
    const out = b => { if (enc) res.setHeader('Content-Encoding', enc); res.setHeader('Content-Length', b.length); res.end(req.method === 'HEAD' ? undefined : b); };
    if (o) { head(); if (same()) { res.statusCode = 304; res.end(); return; } if (enc && o.z[enc]) { out(o.z[enc]); return; } }
    fs.readFile(f, (e2, d) => {
      if (e2) return no();
      if (!o) { o = F.get(f); if (!o || o.m !== st.mtimeMs || o.s !== st.size) { o = { m: st.mtimeMs, s: st.size, tag: crypto.createHash('sha1').update(d).digest('base64url').slice(0, 20), z: {} }; F.set(f, o); } head(); if (same()) { res.statusCode = 304; res.end(); return; } }
      if (!enc) { res.setHeader('Content-Length', d.length); res.end(req.method === 'HEAD' ? undefined : d); return; }
      if (o.z[enc]) { out(o.z[enc]); return; }
      zip[enc](d, (e3, z) => { if (e3) { res.setHeader('Content-Length', d.length); res.end(d); return; } if (F.get(f) === o && !o.z[enc] && kept + z.length <= KEEP) { o.z[enc] = z; kept += z.length; } out(z); });
    });
  });
}
module.exports = { send, wants };
