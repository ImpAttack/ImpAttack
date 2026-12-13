/* Imp Attack accounts: usernames + passwords (scrypt), session tokens, and each player's saved profile.
   Stored in one SQLite file (DATA_DIR/impattack.db). The server is the only place that changes money and items:
   purchases are checked against econ.json, and match earnings come from matches the server itself ran. */
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const { DatabaseSync } = require('node:sqlite');
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, 'impattack.db'));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS accounts(id INTEGER PRIMARY KEY, name TEXT NOT NULL, name_lc TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, hash TEXT NOT NULL, created INTEGER, last_login INTEGER, banned INTEGER DEFAULT 0, matches INTEGER DEFAULT 0, earned INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(th TEXT PRIMARY KEY, acct INTEGER NOT NULL, created INTEGER, seen INTEGER);
CREATE TABLE IF NOT EXISTS profiles(acct INTEGER PRIMARY KEY, json TEXT NOT NULL, updated INTEGER);`);
const ECON = JSON.parse(fs.readFileSync(path.join(__dirname, 'econ.json'), 'utf8'));
const ITEM = new Map(ECON.items.map(t => [t.k, t])), LW = new Map(ECON.lw.map(t => [t.k, t])), LAIR = new Map(ECON.lair.map(t => [t.k, t]));
const START_CASH = +process.env.START_CASH || 1000, MAX_CASH = 1e8, MAX_EARN = 20000, SESSION_DAYS = 60;
const q = {
  byName: db.prepare('SELECT * FROM accounts WHERE name_lc=?'), byId: db.prepare('SELECT * FROM accounts WHERE id=?'),
  ins: db.prepare('INSERT INTO accounts(name,name_lc,salt,hash,created,last_login) VALUES(?,?,?,?,?,?)'),
  login: db.prepare('UPDATE accounts SET last_login=? WHERE id=?'), setPw: db.prepare('UPDATE accounts SET salt=?,hash=? WHERE id=?'),
  ban: db.prepare('UPDATE accounts SET banned=? WHERE id=?'), stat: db.prepare('UPDATE accounts SET matches=matches+1, earned=earned+? WHERE id=?'),
  sIns: db.prepare('INSERT INTO sessions(th,acct,created,seen) VALUES(?,?,?,?)'), sGet: db.prepare('SELECT * FROM sessions WHERE th=?'),
  sSeen: db.prepare('UPDATE sessions SET seen=? WHERE th=?'), sDel: db.prepare('DELETE FROM sessions WHERE th=?'), sDelAcct: db.prepare('DELETE FROM sessions WHERE acct=?'),
  sOld: db.prepare('DELETE FROM sessions WHERE seen<?'),
  pGet: db.prepare('SELECT json FROM profiles WHERE acct=?'), pSet: db.prepare('INSERT INTO profiles(acct,json,updated) VALUES(?,?,?) ON CONFLICT(acct) DO UPDATE SET json=excluded.json, updated=excluded.updated'),
  list: db.prepare('SELECT id,name,created,last_login,banned,matches,earned FROM accounts ORDER BY id'),
};
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const scrypt = (pw, salt) => new Promise((res, rej) => crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => e ? rej(e) : res(k.toString('hex'))));
const int = (v, lo, hi, d) => { v = Math.floor(+v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
function fresh() { return { w: START_CASH, inv: {}, sel: {}, lo: [{}, {}, {}], lc: 0, lw: { own: {}, sel: 'slate' }, fl: null, ch: 0, colr: 0, lair: { '1,0': 'supply' } }; }
const cellOk = c => { const m = /^(-?\d),(-?\d)$/.exec(c); if (!m) return false; const x = +m[1], y = +m[2]; return x >= -2 && x <= 2 && y >= -2 && y <= 2 && (x || y); };
/* Make any profile safe: only known items, counts within caps, valid selections. */
function clean(p) {
  p = p && typeof p == 'object' ? p : {}; const o = fresh();
  o.w = int(p.w, 0, MAX_CASH, o.w);
  for (const [k, t] of ITEM) { const n = int(p.inv && p.inv[k], 0, t.cap, 0); if (n) o.inv[k] = n; }
  const cs = s => { const r = {}; for (const ty of ['main', 'sec', 'buff']) { const k = s && s[ty]; const it = ITEM.get(k); if (it && it.t == ty) r[ty] = k; } return r; };
  /* three loadout slots; sel is always the active one (kept for everything that only knows about one loadout) */
  o.lc = int(p.lc, 0, 2, 0);
  if (Array.isArray(p.lo)) { o.lo = [0, 1, 2].map(k => cs(p.lo[k])); } else { o.lo = [cs(p.sel), {}, {}]; o.lc = 0; }
  o.sel = o.lo[o.lc];
  const own = {}; for (const [k, t] of LW) if (t.c > 0 && p.lw && p.lw.own && p.lw.own[k]) own[k] = 1;
  const ls = p.lw && p.lw.sel; o.lw = { own, sel: ls == 'slate' || own[ls] ? ls : 'slate' };
  o.fl = p.fl == null ? null : int(p.fl, 0, 10, null); o.ch = int(p.ch, 0, ECON.chars - 1, 0); o.colr = int(p.colr, 0, ECON.colors - 1, 0);
  if (p.lair && typeof p.lair == 'object') { o.lair = {}; let nt = 0, nw = 0; for (const c of Object.keys(p.lair)) { const t = LAIR.get(p.lair[c]); if (!t || !cellOk(c)) continue; if (t.kind == 'trap' && ++nt > 4) continue; if (t.ward && ++nw > 1) continue; o.lair[c] = t.k; } }
  return o;
}
const profile = id => { const r = q.pGet.get(id); try { return clean(JSON.parse(r.json)); } catch (e) { return fresh(); } };
const saveProfile = (id, p) => q.pSet.run(id, JSON.stringify(clean(p)), Date.now());
const NAME_RE = /^[A-Za-z0-9_-]{3,16}$/;
const BAD = /(fuck|shit|cunt|nigg|fagg|rape|nazi|hitler)/i;
async function register(name, pass) {
  name = String(name || '').trim(); pass = String(pass || '');
  if (!NAME_RE.test(name)) return { err: 'Names are 3 to 16 letters, numbers, _ or -.' };
  if (BAD.test(name)) return { err: 'Please pick a different name.' };
  if (pass.length < 6 || pass.length > 100) return { err: 'Passwords need at least 6 characters.' };
  if (q.byName.get(name.toLowerCase())) return { err: 'That name is taken.' };
  const salt = crypto.randomBytes(16).toString('hex'), hash = await scrypt(pass, salt);
  try { const r = q.ins.run(name, name.toLowerCase(), salt, hash, Date.now(), Date.now()); saveProfile(+r.lastInsertRowid, fresh()); return { id: +r.lastInsertRowid, name }; }
  catch (e) { return { err: 'That name is taken.' }; }
}
async function login(name, pass) {
  const a = q.byName.get(String(name || '').trim().toLowerCase());
  if (!a) { await scrypt(String(pass || ''), 'x'.repeat(32)); return { err: 'Wrong name or password.' }; }
  const h = await scrypt(String(pass || ''), a.salt);
  if (!crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(a.hash, 'hex'))) return { err: 'Wrong name or password.' };
  if (a.banned) return { err: 'This account is suspended.' };
  q.login.run(Date.now(), a.id); return { id: a.id, name: a.name };
}
function newToken(id) { const t = crypto.randomBytes(32).toString('hex'); q.sIns.run(sha(t), id, Date.now(), Date.now()); return t; }
function resume(tok) {
  tok = String(tok || ''); if (!/^[0-9a-f]{64}$/.test(tok)) return { err: 'Please sign in again.' };
  const s = q.sGet.get(sha(tok)); if (!s || Date.now() - s.seen > SESSION_DAYS * 864e5) return { err: 'Please sign in again.' };
  const a = q.byId.get(s.acct); if (!a || a.banned) return { err: 'This account is suspended.' };
  q.sSeen.run(Date.now(), sha(tok)); return { id: a.id, name: a.name };
}
const logout = tok => { try { q.sDel.run(sha(String(tok || ''))); } catch (e) {} };
/* ---- shop actions (the only way money goes down) ---- */
function buy(id, k) {
  const t = ITEM.get(k); if (!t) return { err: 'Unknown item.' }; const p = profile(id), have = p.inv[k] || 0;
  if (have >= t.cap) return { err: 'You already own the most you can carry.' };
  if (p.w < t.c) return { err: 'Not enough money.' };
  p.w -= t.c; p.inv[k] = have + 1; saveProfile(id, p); return { p };
}
function buyLw(id, k) {
  const t = LW.get(k); if (!t) return { err: 'Unknown style.' }; const p = profile(id);
  if (t.c > 0 && !p.lw.own[k]) { if (p.w < t.c) return { err: 'Not enough money.' }; p.w -= t.c; p.lw.own[k] = 1; }
  p.lw.sel = k; saveProfile(id, p); return { p };
}
function setLook(id, m) {
  const p = profile(id), lc = m.lc != null ? int(m.lc, 0, 2, p.lc) : p.lc, lo = p.lo.map(x => Object.assign({}, x)); lo[lc] = Object.assign({}, lo[lc], m.sel || {});
  const n = clean(Object.assign({}, p, { lo, lc, sel: lo[lc], ch: m.ch != null ? m.ch : p.ch, colr: m.colr != null ? m.colr : p.colr, fl: m.fl !== undefined ? m.fl : p.fl, lw: m.lwsel ? { own: p.lw.own, sel: m.lwsel } : p.lw }));
  saveProfile(id, n); return { p: n };
}
function lairPut(id, cell, k) {
  if (!cellOk(cell)) return { err: 'That tile is not part of your lair.' };
  const p = profile(id), lay = p.lair, cur = lay[cell], cost = x => (LAIR.get(x) || { c: 0 }).c;
  if (k === 'erase') { if (!cur) return { err: 'Nothing to remove there.' }; p.w += cost(cur); delete lay[cell]; saveProfile(id, p); return { p }; }
  const t = LAIR.get(k); if (!t) return { err: 'Unknown trap.' }; if (cur === k) return { err: 'It is already there.' };
  let rm = null, extra = 0; if (t.ward) for (const c in lay) if (c !== cell && LAIR.get(lay[c]).ward) { rm = c; extra = cost(lay[c]); }
  const nT = Object.values(lay).filter(v => LAIR.get(v).kind == 'trap').length, wasT = cur && LAIR.get(cur).kind == 'trap';
  if (t.kind == 'trap' && !wasT && nT >= 4) return { err: 'A lair holds at most 4 traps.' };
  const refund = cur ? cost(cur) : 0; if (p.w + refund + extra < t.c) return { err: 'Not enough money.' };
  p.w += refund + extra - t.c; lay[cell] = k; if (rm) delete lay[rm]; saveProfile(id, p); return { p };
}
/* ---- results of a match the server ran ---- */
function applyResult(id, earn, inv) {
  const p = profile(id); earn = int(earn, -MAX_EARN, MAX_EARN, 0);
  p.w = Math.max(0, Math.min(MAX_CASH, p.w + earn)); const n = clean({ inv }); p.inv = n.inv; saveProfile(id, p);
  q.stat.run(Math.max(0, earn), id); return p;
}
setInterval(() => { try { q.sOld.run(Date.now() - SESSION_DAYS * 864e5); } catch (e) {} }, 6 * 3600e3).unref();
module.exports = { register, login, newToken, resume, logout, profile, saveProfile, buy, buyLw, setLook, lairPut, applyResult, clean, db, q, scrypt, DATA_DIR, fresh };
