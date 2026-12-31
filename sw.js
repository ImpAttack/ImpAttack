/* Keeps the game's pictures, models and sounds on the player's device, so that it opens faster the next time.
   - files.json (python tools/filelist.py) lists every such file with a mark of its contents. It is asked for anew at every visit. A kept file is only used while its mark is the current one,
     so a release reaches everybody at once and only the changed files are fetched. A file that does not match the list is passed on but never kept.
   - The page, the scripts, the server's answers and anything not on the list are never kept: there is no playing offline.
   - "off": 1 in files.json takes all of this away again from every device. */
const BOX = 'imp-files', EXT = /\.(webp|avif|png|bin|pak|ogg|mp3|m4a|wav|glb|txt|woff2|json)$/;
let list = null; /* a promise: { path: mark }, or null when it could not be had */
const load = async () => { try { const c = new AbortController(), t = setTimeout(() => c.abort(), 4000), r = await fetch('files.json', { cache: 'no-cache', signal: c.signal }); if (!r.ok) throw 0; const j = await r.json(); clearTimeout(t); if (j.off) { await caches.delete(BOX); await self.registration.unregister(); return null; } return j.files; } catch (e) { return null; } };
const key = (p, h) => '/' + p + '?mark=' + h;
/* what an earlier version left behind */
const tidy = async l => { if (!l) return; const c = await caches.open(BOX); for (const q of await c.keys()) { const u = new URL(q.url); if (l[decodeURIComponent(u.pathname).slice(1)] !== u.searchParams.get('mark')) await c.delete(q); } };
const mark = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-1', b))].slice(0, 5).map(x => x.toString(16).padStart(2, '0')).join('');
const NONET = '<!doctype html><meta name="viewport" content="width=device-width"><title>Imp Attack</title><body style="margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#0d0907;color:#ffd27a;font:18px Trebuchet MS,sans-serif"><b>No internet connection</b><button onclick="location.reload()" style="font:inherit;padding:10px 24px;background:#5e1612;color:#ffd27a;border:2px solid #9a7a5c">Try again</button>';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin) return;
  if (q.mode === 'navigate') { list = load(); e.waitUntil(list.then(tidy).catch(() => {})); e.respondWith(fetch(q).catch(() => new Response(NONET, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }))); return; }
  /* long music asks for pieces: straight from the net, so that it starts at once */ if (q.headers.has('range') || !EXT.test(u.pathname) || u.pathname === '/files.json') return;
  e.respondWith((async () => {
    const p = decodeURIComponent(u.pathname).slice(1), l = await (list || (list = load())), h = l && Object.prototype.hasOwnProperty.call(l, p) ? l[p] : ''; if (!h) return fetch(q);
    let c; try { c = await caches.open(BOX); const have = await c.match(key(p, h)); if (have) return have; } catch (x) { return fetch(q); }
    const r = await fetch(u.pathname + u.search, { cache: 'no-cache' }); if (!r.ok) return r; const d = r.clone();
    e.waitUntil((async () => { try { const b = await d.arrayBuffer(); if (await mark(b) === h) await c.put(key(p, h), new Response(b, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } })); } catch (x) { /* no room left on the device */ } })()); return r;
  })());
});
