/* Imp Attack dedicated server.
   - Serves the game files (so the headless host page and players load the same build).
   - Players connect by WebSocket (/ws) and join or create a room by a 4-letter code.
   - For every room it starts one headless Chromium page that runs the game as the match host (/host, local only).
   - The server itself never reads game messages: it only moves them between the room's players and that page. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = +process.env.PORT || 8080;
const ROOT = path.resolve(process.env.GAME_DIR || path.join(__dirname, '..'));
const HOST_KEY = process.env.HOST_KEY || crypto.randomBytes(16).toString('hex');
const MAX_ROOMS = +process.env.MAX_ROOMS || 4;
const MAX_PLAYERS = 8;
const ORIGINS = (process.env.ALLOW_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean); // empty = allow all
const IDLE_MS = 10000, LOG = process.env.QUIET ? () => {} : (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.json': 'application/json', '.glb': 'model/gltf-binary', '.txt': 'text/plain', '.webp': 'image/webp' };

/* ---------- static files ---------- */
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/health') { res.end(JSON.stringify({ ok: true, rooms: rooms.size })); return; }
  let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
  if (/^\/(server|\.git)(\/|$)/.test(p)) { res.statusCode = 404; res.end('not found'); return; }
  const f = path.resolve(path.join(ROOT, p));
  if (!f.startsWith(ROOT + path.sep) && f !== ROOT) { res.statusCode = 403; res.end('no'); return; }
  fs.readFile(f, (e, d) => {
    if (e) { res.statusCode = 404; res.end('not found'); return; }
    res.setHeader('Content-Type', MIME[path.extname(f).toLowerCase()] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-cache'); res.end(d);
  });
});

/* ---------- rooms ---------- */
const rooms = new Map();
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O
function newCode() { for (let t = 0; t < 200; t++) { let c = ''; for (let i = 0; i < 4; i++) c += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]; if (!rooms.has(c)) return c; } return null; }
const send = (ws, d, bin) => { try { if (ws && ws.readyState === 1) ws.send(d, { binary: !!bin }); } catch (e) {} };
const ctl = (ws, o) => send(ws, JSON.stringify(o));
function toHost(room, cid, kind, payload) { // header: u16 client id, u8 kind (0 text, 2 control), then payload
  const body = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
  const h = Buffer.alloc(3); h.writeUInt16BE(cid, 0); h.writeUInt8(kind, 2);
  const frame = Buffer.concat([h, body]);
  if (room.host && room.host.readyState === 1) room.host.send(frame, { binary: true }); else room.queue.push(frame);
}
let browserP = null;
async function getBrowser() {
  if (!browserP) browserP = (async () => {
    const { chromium } = require('playwright');
    const b = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-gpu', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required'] });
    b.on('disconnected', () => { browserP = null; LOG('browser closed'); for (const r of rooms.values()) closeRoom(r, 'The game engine restarted. Please create the room again.'); });
    return b;
  })();
  return browserP;
}
async function launchHostPage(room) {
  try {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 800, height: 600 } });
    const page = await ctx.newPage(); room.page = page; room.ctx = ctx;
    page.on('pageerror', e => LOG('[' + room.code + '] page error:', String(e).slice(0, 200)));
    page.on('console', m => { if (process.env.DEBUG_PAGE && m.type() !== 'debug') LOG('[' + room.code + '] page:', m.text().slice(0, 200)); });
    page.on('close', () => { if (rooms.get(room.code) === room) closeRoom(room, 'The match engine stopped.'); });
    await page.goto('http://127.0.0.1:' + PORT + '/index.html?dedicated=' + room.code + '&key=' + HOST_KEY + (process.env.FAST_END ? '&fastend=1' : ''));
  } catch (e) { LOG('launch failed', e.message); closeRoom(room, 'The server could not start the match engine.'); }
}
function closeRoom(room, why) {
  if (room.closed) return; room.closed = true; rooms.delete(room.code); clearTimeout(room.idle);
  for (const ws of room.clients.values()) { if (why) ctl(ws, { ctl: 'err', msg: why }); try { ws.close(); } catch (e) {} }
  try { if (room.host) room.host.close(); } catch (e) {}
  (async () => { try { if (room.ctx) await room.ctx.close(); } catch (e) {} })();
  LOG('room', room.code, 'closed', why || '');
}
function addClient(room, ws) {
  const cid = room.next++; room.clients.set(cid, ws); ws.cid = cid; ws.room = room; clearTimeout(room.idle);
  ctl(ws, { ctl: 'room', code: room.code, id: cid });
  toHost(room, cid, 2, JSON.stringify({ join: cid }));
  LOG('room', room.code, 'player', cid, 'joined', room.clients.size);
}

/* ---------- sockets ---------- */
const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
server.on('upgrade', (req, sock, head) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/host') {
    const ip = req.socket.remoteAddress || '';
    if (u.searchParams.get('key') !== HOST_KEY || !/(^::1$|127\.0\.0\.1)/.test(ip)) { sock.destroy(); return; }
    wss.handleUpgrade(req, sock, head, ws => onHost(ws, u.searchParams.get('room')));
  } else if (u.pathname === '/ws') {
    if (ORIGINS.length && !ORIGINS.includes(req.headers.origin || '')) { sock.destroy(); return; }
    wss.handleUpgrade(req, sock, head, ws => onClient(ws));
  } else sock.destroy();
});
function onHost(ws, code) {
  const room = rooms.get(code); if (!room) { ws.close(); return; }
  room.host = ws; LOG('room', code, 'engine ready');
  for (const f of room.queue.splice(0)) ws.send(f, { binary: true });
  ws.on('message', (d, bin) => {
    if (!bin || d.length < 3) return;
    const buf = Buffer.isBuffer(d) ? d : Buffer.from(d), cid = buf.readUInt16BE(0), kind = buf.readUInt8(2), payload = buf.subarray(3);
    if (kind === 3) { try { const c = JSON.parse(payload.toString()); if (typeof c.busy === 'boolean') room.busy = c.busy; if (c.kick) { const w = room.clients.get(c.kick); if (w) w.close(); } } catch (e) {} return; }
    if (cid === 0xFFFF) { for (const w of room.clients.values()) send(w, payload, kind === 1); }
    else send(room.clients.get(cid), payload, kind === 1);
  });
  ws.on('close', () => { if (room.host === ws) { room.host = null; closeRoom(room, 'The match engine stopped.'); } });
}
function onClient(ws) {
  ws.isAlive = true; ws.on('pong', () => { ws.isAlive = true; }); ws.msgs = 0;
  const rl = setInterval(() => { ws.msgs = 0; }, 1000);
  ws.on('message', (d, bin) => {
    if (bin) return;
    if (++ws.msgs > 300) return; // simple flood limit
    const txt = d.toString();
    if (!ws.room) { // first message must choose a room
      let m; try { m = JSON.parse(txt); } catch (e) { return; }
      if (m.ctl === 'create') {
        if (rooms.size >= MAX_ROOMS) { ctl(ws, { ctl: 'err', msg: 'The server is full right now. Try again in a few minutes.' }); return; }
        const code = newCode(); if (!code) return;
        const room = { code, clients: new Map(), next: 1, host: null, queue: [], busy: false, closed: false, created: Date.now() };
        rooms.set(code, room); addClient(room, ws); launchHostPage(room); LOG('room', code, 'created');
      } else if (m.ctl === 'join') {
        const room = rooms.get(String(m.room || '').toUpperCase().trim());
        if (!room) { ctl(ws, { ctl: 'err', msg: 'No room with that code.' }); return; }
        if (room.clients.size >= MAX_PLAYERS) { ctl(ws, { ctl: 'err', msg: 'That room is full (8 players).' }); return; }
        if (room.busy) { ctl(ws, { ctl: 'err', msg: 'A match is already running in that room. Try again when it ends.' }); return; }
        addClient(room, ws);
      }
      return;
    }
    toHost(ws.room, ws.cid, 0, txt);
  });
  ws.on('close', () => {
    clearInterval(rl); const room = ws.room; if (!room || room.closed) return;
    room.clients.delete(ws.cid); toHost(room, ws.cid, 2, JSON.stringify({ leave: ws.cid }));
    LOG('room', room.code, 'player', ws.cid, 'left', room.clients.size);
    if (!room.clients.size) room.idle = setTimeout(() => closeRoom(room, ''), IDLE_MS);
  });
  ws.on('error', () => {});
}
setInterval(() => { for (const ws of wss.clients) { if (ws.isAlive === false) { ws.terminate(); continue; } if (ws.room) { ws.isAlive = false; try { ws.ping(); } catch (e) {} } } }, 20000);

server.listen(PORT, () => LOG('Imp Attack server on port', PORT, 'serving', ROOT, 'max rooms', MAX_ROOMS));
process.on('SIGTERM', () => { for (const r of rooms.values()) closeRoom(r, 'The server is restarting.'); setTimeout(() => process.exit(0), 500); });
