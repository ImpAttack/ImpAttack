/* Imp Attack dedicated server.
   - Serves the game files (so the headless host page and players load the same build).
   - Players connect by WebSocket (/ws) and join or create a room by a 4-letter code.
   - For every room it starts one headless Chromium page that runs the game as the match host (/host, local only).
   - The server itself never reads game messages: it only moves them between the room's players and that page. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const A = require('./accounts');
const W = require('./weekly');
const FILES = require('./files.js');

const PORT = +process.env.PORT || 8080;
const ROOT = path.resolve(process.env.GAME_DIR || path.join(__dirname, '..'));
const HOST_KEY = process.env.HOST_KEY || crypto.randomBytes(16).toString('hex');
const MAX_ROOMS = +process.env.MAX_ROOMS || 4;
const MAX_PLAYERS = 8;
const ORIGINS = (process.env.ALLOW_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean); // empty = allow all
const IDLE_MS = 10000, LOG = process.env.QUIET ? () => {} : (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.json': 'application/json', '.glb': 'model/gltf-binary', '.txt': 'text/plain', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.m4a': 'audio/mp4', '.avif': 'image/avif' };

/* ---------- static files ---------- */
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/health') { res.end(JSON.stringify({ ok: true, rooms: rooms.size, online: online.size, camps: CAMPS.count() })); return; }
  /* the main menu's buttons ask whether a public lobby is open: how many players sit in the fullest one, per mode. No names, no codes */
  if (u.pathname === '/lobbies') { const l = roomList(), m = (gm, busy) => l.filter(r => (r.gm || '') === gm && !!r.busy === busy && r.n < MAX_PLAYERS).reduce((a, r) => Math.max(a, r.n), 0); res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify({ ffa: { open: m('', false), busy: m('', true) }, tdm: { open: m('tdm', false), busy: m('tdm', true) }, sbx: { open: Math.max(m('sbx', false), m('sbx', true)), busy: 0 } /* you can walk into a running sandbox */ })); return; }
  let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
  if (/^\/(server|\.git)(\/|$)/.test(p)) { res.statusCode = 404; res.end('not found'); return; }
  const f = path.resolve(path.join(ROOT, p));
  if (!f.startsWith(ROOT + path.sep) && f !== ROOT) { res.statusCode = 403; res.end('no'); return; }
  FILES.send(req, res, f, MIME[path.extname(f).toLowerCase()] || 'application/octet-stream');
});

/* the public Imp Camps (camps.js). While you are in one you are in no room, so the shop works as in the menu */
const CAMPS = require('./camps.js'), campLook = ws => { try { const p = A.profile(ws.acct.id), ch = Math.max(0, p.ch | 0); return { n: ws.acct.name, ch, colr: p.colr | 0, sk: p.skw || {} }; } catch (e) { return null; } };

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
    const b = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--no-sandbox', '--disable-gpu', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required'] });
    b.on('disconnected', () => { browserP = null; LOG('browser closed'); for (const r of rooms.values()) gwBack(r); for (const r of rooms.values()) closeRoom(r, 'The game engine restarted. Please create the room again.'); });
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
    page.on('close', () => { if (rooms.get(room.code) === room) { gwBack(room); closeRoom(room, 'The match engine stopped.'); } });
    await page.goto('http://127.0.0.1:' + PORT + '/index.html?dedicated=' + room.code + '&key=' + HOST_KEY + (process.env.FAST_END ? '&fastend=1' : '') + (process.env.NO_STICKS ? '&nosticks=1' : ''));
  } catch (e) { LOG('launch failed', e.message); closeRoom(room, 'The server could not start the match engine.'); }
}
function closeRoom(room, why) {
  if (room.closed) return; wagerSettle(room, null); room.closed = true; rooms.delete(room.code); clearTimeout(room.idle);
  for (const ws of room.clients.values()) { ws.room = null; ctl(ws, why ? { ctl: 'err', msg: why, left: 1 } : { ctl: 'left' }); }
  try { if (room.host) room.host.close(); } catch (e) {}
  (async () => { try { if (room.ctx) await room.ctx.close(); } catch (e) {} })();
  LOG('room', room.code, 'closed', why || '');
}
function addClient(room, ws) {
  CAMPS.leave(ws); const cid = room.next++; room.clients.set(cid, ws); ws.cid = cid; ws.room = room; clearTimeout(room.idle);
  if (ws.acct) room.accts.set(cid, ws.acct.id);
  ctl(ws, { ctl: 'room', code: room.code, id: cid, pub: room.pub, gm: room.gm, solo: room.solo });
  toHost(room, cid, 2, JSON.stringify({ join: cid, acct: ws.acct ? { name: ws.acct.name, prof: A.profile(ws.acct.id) } : null, camp: room.camp || 0, pub: !!room.pub, gm: room.gm }));
  LOG('room', room.code, 'player', cid, ws.acct ? ws.acct.name : '(guest)', 'joined', room.clients.size);
  if (room.pub) ctl(ws, W.view());
}
function leaveRoom(ws) {
  const room = ws.room; if (!room) return; ws.room = null; ws.wager = 0;
  if (room.closed) return;
  room.clients.delete(ws.cid); toHost(room, ws.cid, 2, JSON.stringify({ leave: ws.cid }));
  LOG('room', room.code, 'player', ws.cid, 'left', room.clients.size);
  if (!room.clients.size) room.idle = setTimeout(() => closeRoom(room, ''), IDLE_MS);
}
/* the modes with public lobbies of their own; '' is Free for all */
const GM = g => g === 'tdm' || g === 'sbx' ? g : '';
function makeRoom(ws, o) {
  if (rooms.size >= MAX_ROOMS) { ctl(ws, { ctl: 'err', msg: 'The server is full right now. Try again in a few minutes.' }); return null; }
  const code = newCode(); if (!code) return null;
  const room = { code, clients: new Map(), accts: new Map(), next: 1, host: null, queue: [], busy: false, closed: false, created: Date.now(), pub: !!o.pub, gm: GM(o.gm), /* a Team Deathmatch lobby, listed apart from the Free for all ones */ solo: !!o.solo, camp: o.camp || 0 };
  rooms.set(code, room); addClient(room, ws); launchHostPage(room); LOG('room', code, 'created', room.pub ? 'public' : room.solo ? 'solo' : 'private'); return room;
}
/* ---------- Team Deathmatch wagers ----------
   The engine sends {tdm:{cid:team}} when a Team Deathmatch starts: each signed-in player's wager is taken from their gold then and held.
   {tdmwin:team} pays the winning team 2x their wager; the losing team's wagers are gone. A draw (-1), a match that stops without a result,
   or a closed room gives every held wager back. Held wagers are also written to disk, so a server crash refunds them at the next start. */
const WFILE = path.join(A.DATA_DIR, 'wagers.json');
const wagerSave = () => { try { const o = []; for (const r of rooms.values()) if (r.wag) for (const w of r.wag.values()) o.push({ id: w.id, a: w.a }); fs.writeFileSync(WFILE, JSON.stringify(o)); } catch (e) { LOG('wager save error', e.message); } };
try { const o = JSON.parse(fs.readFileSync(WFILE, 'utf8')); if (Array.isArray(o)) for (const w of o) { A.wagerGive(w.id, w.a); LOG('wager refunded after restart: account', w.id, w.a); } fs.writeFileSync(WFILE, '[]'); } catch (e) {}
function wagerHold(room, teams) {
  wagerSettle(room, null); if (!room.pub) return; /* wagers are for public matches only */ room.wag = new Map();
  for (const [cid, ws] of room.clients) { const t = teams[cid]; if (!(Number.isInteger(t) && t >= 0 && t < 4) || !ws.acct || !(ws.wager > 0)) continue;
    const r = A.wagerTake(ws.acct.id, ws.wager); ws.wager = 0; if (!r.a) continue;
    room.wag.set(cid, { id: ws.acct.id, a: r.a, t }); LOG('room', room.code, 'wager held: account', ws.acct.id, r.a, 'team', t); ctl(ws, { ctl: 'prof', prof: r.p }); ctl(ws, { ctl: 'wager', v: 0, held: r.a }); toHost(room, cid, 2, JSON.stringify({ wheld: cid, a: r.a })); /* for the match results */ }
  wagerSave();
}
function wagerSettle(room, win) {
  if (!room.wag || !room.wag.size) { room.wag = null; return; }
  for (const [cid, w] of room.wag) { const pay = win === null || win === -1 ? w.a : w.t === win ? 2 * w.a : 0;
    let p = null; if (pay) p = A.wagerGive(w.id, pay); LOG('room', room.code, 'wager', win === null ? 'refunded' : win === -1 ? 'draw, refunded' : w.t === win ? 'won' : 'lost', ': account', w.id, 'paid', pay);
    const ws = online.get(w.id); if (ws) { if (p) ctl(ws, { ctl: 'prof', prof: p }); ctl(ws, { ctl: 'wagres', a: w.a, pay, won: win !== null && win !== -1 && w.t === win, back: win === null || win === -1 }); } }
  room.wag = null; wagerSave();
}
/* players in a room, in the order they joined (the first is the leader): name and level */
const roomPlayers = r => { const o = []; for (const w of r.clients.values()) { let lv = 0; if (w.acct) try { lv = A.levelOf(A.profile(w.acct.id).xp | 0); } catch (e) {} o.push({ n: w.acct ? w.acct.name : 'Guest', lv }); } return o; };
const leaderName = r => { let best = null; for (const [cid, w] of r.clients) if (best === null || cid < best) best = cid; const w = r.clients.get(best); return w && w.acct ? w.acct.name : '...'; };
function roomList() { const out = []; for (const r of rooms.values()) if (r.pub && !r.closed) out.push({ code: r.code, n: r.clients.size, gm: r.gm, busy: r.busy, by: leaderName(r), pl: roomPlayers(r) }); return out.sort((a, b) => b.n - a.n); }
function joinRoom(ws, code) {
  const room = rooms.get(String(code || '').toUpperCase().trim());
  if (!room || room.solo) { ctl(ws, { ctl: 'err', msg: 'No room with that code.' }); return false; }
  if (room.pub && !ws.acct) { ctl(ws, { ctl: 'err', msg: 'Sign in to join public rooms.' }); return false; }
  if (room.clients.size >= MAX_PLAYERS) { ctl(ws, { ctl: 'err', msg: 'That room is full (8 players).' }); return false; }
  /* a match running is fine: the new player waits in the room and plays in the next match */
  addClient(room, ws); return true;
}
/* ---------- accounts over the socket ---------- */
const online = new Map(); // account id -> socket (one sign-in at a time)
const tries = new Map(); // ip or name -> {n, last, until}: attempts are counted when they START, so parallel guesses cannot slip past the limit
function take(k, limit) { const now = Date.now(); let f = tries.get(k); if (!f || (now - f.last > 600e3 && f.until < now)) f = { n: 0, last: now, until: 0 }; f.last = now; tries.set(k, f);
  if (f.until > now) return false; if (++f.n > limit) { f.until = now + 600e3; f.n = 0; return false; } return true; }
setInterval(() => { const now = Date.now(); for (const [k, f] of tries) if (now - f.last > 900e3 && f.until < now) tries.delete(k); }, 60e3).unref();
const REG_LIMIT = +process.env.REG_LIMIT || 5, IP_TRIES = +process.env.IP_TRIES || 30;
function signedIn(ws, who, token) {
  const old = online.get(who.id);
  /* the same account opening in another tab or device used to sign the match window out mid-match (a background tab reconnects on its own,
     so every match froze a little after it started). While the old connection is in a room, the new one is told so instead */
  if (old && old !== ws && old.room && old.readyState === 1) { LOG('room', old.room.code, 'player', old.cid, who.name, 'signed in from another window: refused while in the room');
    ctl(ws, { ctl: 'auth', name: null, err: 'You are in a match in another window. Finish or leave it there first.' }); return; }
  if (old && old !== ws) { LOG('lobby', who.name, 'signed in somewhere else: the older connection is signed out'); ctl(old, { ctl: 'err', msg: 'You signed in somewhere else.' }); try { old.close(); } catch (e) {} }
  ws.acct = who; online.set(who.id, ws);
  ctl(ws, { ctl: 'auth', name: who.name, token, prof: A.profile(who.id), day: A.mtDay(), off: A.offlineOk(who) ? 1 : 0, mail: MAIL.info(who.id) });
}
/* password recovery by email (mail.js). into: a new password was set with a code: whoever was signed in to the account is sent out, also out of a match, and this socket is signed in */
const MAIL = require('./mail'), mailMsg = MAIL.init({ LOG, ctl, take, into: (ws, who) => { const old = online.get(who.id); if (old && old !== ws) { online.delete(who.id); ctl(old, { ctl: 'err', msg: 'The password of this account was changed.' }); try { old.close(); } catch (e) {} } if (ws.acct && ws.acct.id !== who.id && online.get(ws.acct.id) === ws) online.delete(ws.acct.id); signedIn(ws, who, A.newToken(who.id)); } });
async function authMsg(ws, m) {
  const key = 'n|' + String(m.name || '').toLowerCase().slice(0, 40);
  if (m.ctl === 'logout') { A.logout(m.token); CAMPS.leave(ws); if (ws.acct && online.get(ws.acct.id) === ws) online.delete(ws.acct.id); ws.acct = null; ctl(ws, { ctl: 'auth', name: null }); return; }
  if (m.ctl === 'resume') { const r = A.resume(m.token); if (r.err) { ctl(ws, { ctl: 'auth', name: null, err: r.err, quiet: true }); return; } signedIn(ws, r, m.token); return; }
  if (m.ctl === 'register') {
    if (!take('ip|' + ws.ip, IP_TRIES)) { ctl(ws, { ctl: 'auth', name: null, err: 'Too many tries. Wait 10 minutes.' }); return; }
    if ((regs.get(ws.ip) || 0) >= REG_LIMIT) { ctl(ws, { ctl: 'auth', name: null, err: 'Too many new accounts from this connection today.' }); return; }
    const r = await A.register(m.name, m.pass); if (r.err) { ctl(ws, { ctl: 'auth', name: null, err: r.err }); return; }
    regs.set(ws.ip, (regs.get(ws.ip) || 0) + 1); signedIn(ws, r, A.newToken(r.id)); return;
  }
  if (!take('ip|' + ws.ip, IP_TRIES) || !take(key, 8)) { ctl(ws, { ctl: 'auth', name: null, err: 'Too many tries. Wait 10 minutes.' }); return; }
  const r = await A.login(m.name, m.pass); if (r.err) { ctl(ws, { ctl: 'auth', name: null, err: r.err }); return; }
  tries.delete(key); signedIn(ws, r, A.newToken(r.id));
}
const regs = new Map(); setInterval(() => regs.clear(), 24 * 3600e3).unref();
function lobbyMsg(ws, m) {
  const need = () => { if (!ws.acct) { ctl(ws, { ctl: 'err', msg: 'Sign in first.', soft: 1 }); return false; } return true; };
  if (m.ctl === 'list') { ws.watch = true; ctl(ws, { ctl: 'list', rooms: roomList() }); return; }
  if (m.ctl === 'create') { if (m.pub && !need()) return; makeRoom(ws, { pub: !!m.pub, gm: m.gm }); return; }
  if (m.ctl === 'solo') { if (!need()) return; makeRoom(ws, { solo: true }); return; }
  /* a campaign level: a solo room whose game page plays that level. Only the next level you have reached is allowed. */
  if (m.ctl === 'camp') { if (!need()) return; if (ws.room) return; const lv = +m.lv;
    if (!A.campOk(A.profile(ws.acct.id), lv)) { ctl(ws, { ctl: 'err', msg: lv > 1000 ? 'Find that secret level first.' : lv > A.CAMP_ONLINE_MAX ? 'That level is coming soon.' : 'Level ' + lv + ' is locked. Beat level ' + (lv - 1) + ' first.' }); return; }
    makeRoom(ws, { solo: true, camp: lv }); return; }
  if (m.ctl === 'join') { joinRoom(ws, m.room); return; }
  if (m.ctl === 'quick') {
    if (!need()) return; const open = roomList().filter(r => (!r.busy || r.gm === 'sbx') && r.n < MAX_PLAYERS && r.gm === GM(m.gm));
    if (open.length) { joinRoom(ws, open[0].code); return; } makeRoom(ws, { pub: true, gm: m.gm }); return;
  }
  /* the Gauntlet (weekly challenge): what this week holds, and starting the next level of this account's run */
  if (m.ctl === 'gw') { if (!need()) return; const i = A.gwInfo(ws.acct.id); ctl(ws, { ctl: 'gw', w: i.w, k: i.k, own: i.own, b: i.b, left: W.nextReset(Date.now()) - Date.now(), prof: A.profile(ws.acct.id) }); return; }
  if (m.ctl === 'gaunt') { if (!need() || ws.room) return; const r = A.gwNext(ws.acct.id); if (r.err) { ctl(ws, { ctl: 'err', msg: r.err }); return; } makeRoom(ws, { solo: true, camp: r.lv }); return; }
  if (m.ctl === 'lb') { ctl(ws, W.view()); return; }
  if (m.ctl === 'prof') { if (need()) ctl(ws, { ctl: 'prof', prof: A.profile(ws.acct.id) }); return; }
  if (m.ctl === 'promo') { if (!need()) return; if (ws.room && ws.room.busy) { ctl(ws, { ctl: 'promo', err: 'Redeem codes between matches.' }); return; }
    const r = A.promoRedeem(ws.acct.id, m.code); ctl(ws, r.err ? { ctl: 'promo', err: r.err } : { ctl: 'promo', msg: r.msg, prof: r.p });
    if (!r.err && ws.room) toHost(ws.room, ws.cid, 2, JSON.stringify({ prof: ws.cid, p: r.p })); return; }
  if (m.ctl === 'spin') { if (!need() || (ws.room && ws.room.busy)) return; const r = A.spin(ws.acct.id); if (r.err) { ctl(ws, { ctl: 'shoperr', msg: r.err, prof: A.profile(ws.acct.id) }); return; }
    LOG('wheel: account', ws.acct.id, 'won', r.k || (r.pt ? 'a level point' : r.tk ? r.tk + ' tokens' : '$' + r.gold)); ctl(ws, { ctl: 'spin', i: r.i, s: r.s, k: r.k, gold: r.gold, pt: r.pt, tk: r.tk, miss: r.miss, full: r.full, prof: r.p }); if (ws.room) toHost(ws.room, ws.cid, 2, JSON.stringify({ prof: ws.cid, p: r.p })); return; }
  if (m.ctl === 'buy' || m.ctl === 'sell' || m.ctl === 'buylw' || m.ctl === 'skin' || m.ctl === 'look' || m.ctl === 'lair' || m.ctl === 'alloc' || m.ctl === 'orgup' || m.ctl === 'claim' || m.ctl === 'daily' || m.ctl === 'redeem') {
    if (!need()) return; if (ws.room && ws.room.busy) return; /* in a room only between matches: onClient refuses them while a match runs */
    const r = m.ctl === 'buy' ? A.buy(ws.acct.id, String(m.k)) : m.ctl === 'sell' ? A.sell(ws.acct.id, String(m.k)) : m.ctl === 'buylw' ? A.buyLw(ws.acct.id, String(m.k)) : m.ctl === 'skin' ? A.buySkin(ws.acct.id, String(m.k)) : m.ctl === 'lair' ? A.lairPut(ws.acct.id, String(m.cell), String(m.put)) : m.ctl === 'alloc' ? A.alloc(ws.acct.id, String(m.t), String(m.k), +m.d) : m.ctl === 'orgup' ? A.orgUp(ws.acct.id) : m.ctl === 'redeem' ? A.redeemAll(ws.acct.id) : m.ctl === 'claim' ? A.claim(ws.acct.id, String(m.id)) : m.ctl === 'daily' ? A.daily(ws.acct.id) : A.setLook(ws.acct.id, m);
    ctl(ws, r.err ? { ctl: 'shoperr', msg: r.err, prof: A.profile(ws.acct.id) } : { ctl: 'prof', prof: r.p, msg: r.msg });
    if (!r.err && ws.room) toHost(ws.room, ws.cid, 2, JSON.stringify({ prof: ws.cid, p: r.p })); /* the match engine starts the next match with this */ return;
  }
}

/* ---------- sockets ---------- */
const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
const perIp = new Map();
server.on('upgrade', (req, sock, head) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/host') {
    const ip = req.socket.remoteAddress || '';
    if (u.searchParams.get('key') !== HOST_KEY || !/(^::1$|127\.0\.0\.1)/.test(ip)) { sock.destroy(); return; }
    wss.handleUpgrade(req, sock, head, ws => onHost(ws, u.searchParams.get('room')));
  } else if (u.pathname === '/ws') {
    if (ORIGINS.length && !ORIGINS.includes(req.headers.origin || '')) { sock.destroy(); return; }
    const ra = req.socket.remoteAddress || '', ip = /127\.0\.0\.1|::1/.test(ra) && req.headers['x-forwarded-for'] ? String(req.headers['x-forwarded-for']).split(',')[0].trim() : ra;
    if ((perIp.get(ip) || 0) >= 12) { sock.destroy(); return; }
    wss.handleUpgrade(req, sock, head, ws => { ws.ip = ip; perIp.set(ip, (perIp.get(ip) || 0) + 1); onClient(ws); });
  } else sock.destroy();
});
function onHost(ws, code) {
  const room = rooms.get(code); if (!room) { ws.close(); return; }
  room.host = ws; ws.isHost = true; LOG('room', code, 'engine ready');
  for (const f of room.queue.splice(0)) ws.send(f, { binary: true });
  ws.on('message', (d, bin) => {
    room.hostT = Date.now();
    if (!bin || d.length < 3) return;
    const buf = Buffer.isBuffer(d) ? d : Buffer.from(d), cid = buf.readUInt16BE(0), kind = buf.readUInt8(2), payload = buf.subarray(3);
    if (kind === 3) {
      try {
        const c = JSON.parse(payload.toString()); if (typeof c.busy === 'boolean') { const was = room.busy; room.busy = c.busy; room.sbx = !!(c.busy && c.sbx); if (c.busy && !was) { room.pubM = room.pub; if (gwRoom(room)) for (const [cid, id] of room.accts) { room.gwLife = id; const p = A.gwBegin(id, room.camp), w = room.clients.get(cid); LOG('room', room.code, 'gauntlet level', room.camp, 'account', id, 'lives left', p.gw.h); if (w) ctl(w, { ctl: 'prof', prof: p }); } } if (was && !c.busy) room.gwLife = null;  /* public from start to end: only those matches count for the Bomb Belt */ /* a sandbox runs: nothing is paid, and the room stays private */ if (was && !c.busy && room.solo) setTimeout(() => closeRoom(room, ''), 500); }
        if (c.tdm && typeof c.tdm == 'object') wagerHold(room, c.tdm);
        if (c.tdmwin !== undefined) wagerSettle(room, c.tdmwin);
        if (c.busy === false) wagerSettle(room, null);
        if (c.lag) LOG('room', room.code, 'SLOW engine: frames average', c.lag.avg, 'ms, worst', c.lag.max, 'ms');
        if (c.err) LOG('room', room.code, 'ENGINE ERROR', String(c.err).slice(0, 400));
        if (c.diag) LOG('room', room.code, 'ENGINE STATE', JSON.stringify(c.diag).slice(0, 400));
        if (c.kick) { const w = room.clients.get(c.kick); if (w) w.close(); }
        if (c.campres && gwRoom(room)) { const id = room.accts.get(c.campres.cid); if (id && c.campres.won && room.gwLife) { room.gwLife = null; const r = A.gwWin(id, room.camp), w = room.clients.get(c.campres.cid); LOG('room', room.code, 'gauntlet level', room.camp, 'won by account', id, r.msg || ''); if (w) ctl(w, { ctl: 'prof', prof: r.p, msg: r.msg || undefined }); } }
        else if (c.campres && room.camp) { const r = c.campres, id = room.accts.get(r.cid); if (id) { const p = A.applyCamp(id, room.camp, r); LOG('room', room.code, 'campaign level', room.camp, r.won ? 'won' : 'lost', 'account', id, 'paid', r.paid | 0); const w = room.clients.get(r.cid); if (w) ctl(w, { ctl: 'prof', prof: p }); } }
        if (Array.isArray(c.bmw) && pubMatch(room)) for (const cid of c.bmw) { const id = room.accts.get(cid); if (!id) continue; const p = A.matchStat(id, { wn: 1, t: 1 }), w = room.clients.get(cid); toHost(room, cid, 2, JSON.stringify({ prof: cid, p })); if (w) ctl(w, { ctl: 'prof', prof: p }); }
        if (Array.isArray(c.result) && !room.sbx) for (const r of c.result) { // match finished: pay the accounts
          const id = room.accts.get(r.cid); if (!id) continue;
          if (pubMatch(room)) A.matchStat(id, r);
          const p = A.applyResult(id, r.earn, r.inv, r.xp, r.inv0); LOG('room', room.code, 'paid account', id, r.earn, p.abuy ? 'auto-buy ' + p.abuy.n + ' for ' + p.abuy.c : '');
          toHost(room, r.cid, 2, JSON.stringify({ prof: r.cid, p })); /* the next match in this room starts from the account as it is now */
          if (room.pub && !room.camp && !room.solo) try { if (W.record(id, A.nameOf(id), r.earn, r.kills, r.bio)) { lbDirty = true; LOG('room', room.code, 'weekly board: account', id, 'gold', r.earn | 0, 'kills', r.kills | 0); } } catch (e) { LOG('weekly error', e.message); }
          const w = room.clients.get(r.cid); if (w) ctl(w, { ctl: 'prof', prof: p });
        }
      } catch (e) { LOG('host ctl error', e.message); } return;
    }
    if (cid === 0xFFFF) { for (const w of room.clients.values()) send(w, payload, kind === 1); }
    else send(room.clients.get(cid), payload, kind === 1);
  });
  ws.on('close', () => { if (room.host === ws) { room.host = null; if (!room.closed) gwBack(room); closeRoom(room, 'The match engine stopped.'); } });
}
const gwRoom = room => room.camp > 900 && room.camp < 1000;
/* a Gauntlet level that ended through no fault of the player: give the life back */
function gwBack(room) { if (!room.gwLife) return; const id = room.gwLife; room.gwLife = null; try { const p = A.gwRefund(id); for (const w of room.clients.values()) if (w.acct && w.acct.id === id) ctl(w, { ctl: 'prof', prof: p }); LOG('room', room.code, 'gauntlet life given back to account', id); } catch (e) {} }
const pubMatch = room => !!(room.pub && room.pubM && !room.camp && !room.solo && !room.sbx);
function onClient(ws) {
  ws.isAlive = true; ws.lastPong = ws.lastMsg = Date.now(); ws.on('pong', () => { ws.isAlive = true; ws.lastPong = Date.now(); }); ws.msgs = 0;
  if (MAIL.on) ctl(ws, { ctl: 'mail', on: 1 }); /* the sign-in window may offer recovery */
  const rl = setInterval(() => { ws.msgs = 0; }, 1000);
  ws.on('message', (d, bin) => {
    ws.lastMsg = Date.now();
    if (bin) return;
    if (++ws.msgs > 300) return; // simple flood limit
    const txt = d.toString();
    if (txt.charCodeAt(2) === 99 && txt.startsWith('{"ctl"') || !ws.room) { // control message (game messages start with {"t")
      let m; try { m = JSON.parse(txt); } catch (e) { return; }
      if (!m || typeof m.ctl !== 'string') return;
      if (m.ctl === 'cerr') { if ((ws.cerrN = (ws.cerrN || 0) + 1) <= 12) { const r = ws.room; LOG(r ? 'room ' + r.code : 'lobby', 'player', ws.acct ? ws.acct.id : '-', 'CLIENT ERROR', String(m.b || '').slice(0, 20), String(m.m || '').slice(0, 300), r ? '| engine last sent ' + (r.hostT ? Date.now() - r.hostT : '?') + ' ms ago, waiting to send to this player ' + (ws.bufferedAmount | 0) + ' bytes' : '');
        if (r && /^stall/.test(String(m.m || ''))) toHost(r, 0, 2, JSON.stringify({ diag: 1 })); } return; }
      if (/^(mset|mok|mdel|mforgot|mreset)$/.test(m.ctl)) { if (ws.mailT) return; ws.mailT = 1; mailMsg(ws, m).catch(e => LOG('mail error', e.message)).finally(() => { ws.mailT = 0; }); return; }
      if (!ws.room && CAMPS.msg(ws, m)) return;
      if (m.ctl === 'set') { if (ws.acct) A.setSettings(ws.acct.id, m.set); return; } /* the account's settings: allowed at any time, also during a match */
      if (ws.room && m.ctl === 'met') { if (ws.acct && ws.room.camp) A.met(ws.acct.id, String(m.k)); return; }
      if (ws.room && m.ctl === 'wager') { const r = ws.room; if (!ws.acct || r.solo || r.camp) return; if (!r.pub) { ws.wager = 0; ctl(ws, { ctl: 'wager', v: 0 }); return; } if (r.busy) { ctl(ws, { ctl: 'wager', v: ws.wager | 0 }); return; }
        let gold = 0; try { gold = Math.floor(A.profile(ws.acct.id).w); } catch (e) {} ws.wager = Math.max(0, Math.min(A.WAGER_MAX, gold, Math.floor(+m.v) || 0)); ctl(ws, { ctl: 'wager', v: ws.wager }); toHost(r, ws.cid, 2, JSON.stringify({ wager: ws.cid, v: ws.wager })); return; }
      if (ws.room) { if (m.ctl === 'leave') leaveRoom(ws); else if (m.ctl === 'pub' && ws.acct && ws.room.clients.keys().next().value === ws.cid && !ws.room.solo) { if (ws.room.sbx && m.v) { ctl(ws, { ctl: 'pub', v: ws.room.pub }); return; } ws.room.pub = !!m.v; ctl(ws, { ctl: 'pub', v: ws.room.pub }); if (!ws.room.pub && !ws.room.busy) for (const [cid, w] of ws.room.clients) if (w.wager) { w.wager = 0; ctl(w, { ctl: 'wager', v: 0 }); toHost(ws.room, cid, 2, JSON.stringify({ wager: cid, v: 0 })); } /* wagers are for public matches only */ toHost(ws.room, ws.cid, 2, JSON.stringify({ pub: ws.room.pub })); if (ws.room.pub) for (const w of ws.room.clients.values()) ctl(w, W.view()); } else if (m.ctl === 'lb') ctl(ws, W.view()); else if (ws.acct && /^(buy|sell|buylw|look|lair|alloc|orgup|claim|spin|redeem)$/.test(m.ctl)) { if (ws.room.busy) ctl(ws, { ctl: 'shoperr', msg: 'A match is running. You can shop and change your loadout when it ends.', prof: A.profile(ws.acct.id) }); else try { lobbyMsg(ws, m); } catch (e) { LOG('lobby error', e.message); } } return; }
      if (/^(register|login|resume|logout)$/.test(m.ctl)) { authMsg(ws, m).catch(e => LOG('auth error', e.message)); return; }
      try { lobbyMsg(ws, m); if (ws.camp && m.ctl !== 'prof') CAMPS.changed(ws); } catch (e) { LOG('lobby error', e.message); } return;
    }
    toHost(ws.room, ws.cid, 0, txt);
  });
  ws.on('close', (code, reason) => {
    /* why a player in a room went: the close code, and how long since its last heartbeat reply and its last message */
    if (ws.room) { const n = Date.now(); LOG('room', ws.room.code, 'player', ws.cid, 'connection closed', code, String(reason || '').slice(0, 60), ws.hbDrop ? 'by heartbeat' : '', '| last pong', n - ws.lastPong, 'ms ago, last message', n - ws.lastMsg, 'ms ago'); }
    clearInterval(rl); perIp.set(ws.ip, Math.max(0, (perIp.get(ws.ip) || 1) - 1));
    if (ws.acct && online.get(ws.acct.id) === ws) online.delete(ws.acct.id);
    CAMPS.leave(ws); leaveRoom(ws);
  });
  ws.on('error', () => {});
}
/* weekly leaderboard: push a changed board to everyone in a public room, and end the week on time (weekly.js) */
let lbDirty = false;
function lbPush() { const v = JSON.stringify(W.view()); for (const r of rooms.values()) if (r.pub && !r.closed) for (const w of r.clients.values()) send(w, v); }
function lbPay(id, gold, xp, msg) {
  const p = A.grantPrize(id, gold, xp); LOG('weekly prize: account', id, A.nameOf(id), 'gold', gold, 'xp', xp);
  const w = online.get(id); if (w) { ctl(w, { ctl: 'prof', prof: p }); ctl(w, { ctl: 'lbwin', msg }); }
}
setInterval(() => { try { if (W.tick(lbPay)) { LOG('weekly board reset'); lbDirty = true; } } catch (e) { LOG('weekly error', e.message); } if (lbDirty) { lbDirty = false; lbPush(); } }, 5000).unref();
try { W.tick(lbPay); } catch (e) { LOG('weekly error', e.message); }
/* a new day (midnight Mountain Time): tell everyone who is signed in, so their daily gift button comes back */
let dayNow = A.mtDay(); setInterval(() => { const d = A.mtDay(); if (d === dayNow) return; dayNow = d; for (const ws of wss.clients) if (ws.acct) ctl(ws, { ctl: 'day', d }); }, 5000).unref();
setInterval(() => { const l = JSON.stringify({ ctl: 'list', rooms: roomList() }); for (const ws of wss.clients) if (ws.watch && !ws.room) send(ws, l); }, 3000).unref();
/* heartbeat every 20 s. A player that is still sending (inputs come several times a second in a match) is alive even if its heartbeat reply is late or lost:
   those players used to be cut off mid-match, which froze their world. Only a connection with no reply and no message for 40 s is dropped. */
setInterval(() => { const n = Date.now(); for (const ws of wss.clients) { if (ws.isHost) continue;
  if (ws.isAlive === false) { if (n - ws.lastMsg > 40000) { ws.hbDrop = 1; ws.terminate(); continue; }
    if (ws.room && !ws.hbNote) { ws.hbNote = 1; LOG('room', ws.room.code, 'player', ws.cid, 'no heartbeat reply for', n - ws.lastPong, 'ms, but still sending: kept'); } }
  ws.isAlive = false; try { ws.ping(); } catch (e) {} } }, 20000);

CAMPS.init({ LOG, look: campLook });
server.listen(PORT, () => LOG('Imp Attack server on port', PORT, 'serving', ROOT, 'max rooms', MAX_ROOMS));
process.on('SIGTERM', () => { for (const r of rooms.values()) gwBack(r); for (const r of rooms.values()) closeRoom(r, 'The server is restarting.'); setTimeout(() => process.exit(0), 500); });
