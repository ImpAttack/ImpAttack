/* Password recovery by email.
   An email is optional. It is confirmed with a 6-digit code before it counts, it is only used for recovery and for messages about the account's own safety, and it never goes into the profile:
   other players, rooms and match engines never see it; its owner sees it shortened (g***@e***.com).
   Settings in /etc/impattack.env (nothing is sent, and the game shows no email boxes, until they are there):
     MAIL_KEY=...            the secret key of the mail service
     MAIL_FROM=noreply@impattack.com
     MAIL_KIND=resend        or brevo
     MAIL_DAY=90             most emails in a day (the free plans have a limit)
   Codes: 6 digits, 15 minutes, 5 tries, kept only as a hash. Nobody can find out here whether a name or an address exists: asking for a code always gets the same answer. */
const crypto = require('crypto'), A = require('./accounts');
const E = process.env, KEY = E.MAIL_KEY || '', FROM = E.MAIL_FROM || 'noreply@impattack.com', KIND = E.MAIL_KIND === 'brevo' ? 'brevo' : 'resend', DAY = +E.MAIL_DAY || 90, LIFE = (+E.MAIL_LIFE || 900) * 1000, TRIES = 5;
/* tests: a pretend mail service on this computer, and nowhere else */
const TEST = /^http:\/\/127\.0\.0\.1:\d+\//.test(E.MAIL_TEST_URL || '') ? E.MAIL_TEST_URL : '', on = !!(KEY || TEST);
A.db.exec(`CREATE TABLE IF NOT EXISTS emails(acct INTEGER PRIMARY KEY, email TEXT NOT NULL, lc TEXT NOT NULL, at INTEGER);
CREATE INDEX IF NOT EXISTS emails_lc ON emails(lc);
CREATE TABLE IF NOT EXISTS mailcodes(acct INTEGER NOT NULL, kind TEXT NOT NULL, hash TEXT NOT NULL, email TEXT NOT NULL, until INTEGER NOT NULL, tries INTEGER DEFAULT 0, PRIMARY KEY(acct, kind));`);
const q = { get: A.db.prepare('SELECT * FROM emails WHERE acct=?'), by: A.db.prepare('SELECT * FROM emails WHERE lc=? ORDER BY acct LIMIT 5'), put: A.db.prepare('INSERT INTO emails(acct,email,lc,at) VALUES(?,?,?,?) ON CONFLICT(acct) DO UPDATE SET email=excluded.email, lc=excluded.lc, at=excluded.at'), del: A.db.prepare('DELETE FROM emails WHERE acct=?'),
  cGet: A.db.prepare('SELECT * FROM mailcodes WHERE acct=? AND kind=?'), cPut: A.db.prepare('INSERT INTO mailcodes(acct,kind,hash,email,until,tries) VALUES(?,?,?,?,?,0) ON CONFLICT(acct,kind) DO UPDATE SET hash=excluded.hash, email=excluded.email, until=excluded.until, tries=0'), cTry: A.db.prepare('UPDATE mailcodes SET tries=tries+1 WHERE acct=? AND kind=?'), cDel: A.db.prepare('DELETE FROM mailcodes WHERE acct=? AND kind=?'), cAll: A.db.prepare('DELETE FROM mailcodes WHERE acct=?'), cOld: A.db.prepare('DELETE FROM mailcodes WHERE until<?') };
const GOOD = /^[A-Za-z0-9._%+-]{1,64}@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/, norm = s => { s = String(s || '').trim(); return s.length <= 120 && GOOD.test(s) && !/\.\.|^\.|\.@/.test(s) ? s : ''; };
const short = e => { const [a, b] = e.split('@'), i = b.lastIndexOf('.'); return a[0] + '***@' + b[0] + '***' + b.slice(i); };
const hash = (acct, kind, code) => crypto.createHash('sha256').update(acct + '|' + kind + '|' + code).digest('hex');
/* how often: a name for the limit, how many, in how many minutes */
const seen = new Map(), may = (k, n, min) => { const now = Date.now(), l = (seen.get(k) || []).filter(t => now - t < min * 60e3); seen.set(k, l); if (l.length >= n) return false; l.push(now); return true; };
setInterval(() => { const now = Date.now(); for (const [k, l] of seen) if (!l.some(t => now - t < 864e5)) seen.delete(k); try { q.cOld.run(now); } catch (e) { } }, 600e3).unref();
let LOG = () => { };
async function send(to, subject, text) {
  try { const b = KIND === 'brevo' ? { sender: { name: 'Imp Attack', email: FROM }, to: [{ email: to }], subject, textContent: text } : { from: 'Imp Attack <' + FROM + '>', to: [to], subject, text };
    const r = await fetch(TEST || (KIND === 'brevo' ? 'https://api.brevo.com/v3/smtp/email' : 'https://api.resend.com/emails'), { method: 'POST', signal: AbortSignal.timeout(12000), headers: { 'content-type': 'application/json', accept: 'application/json', ...(KIND === 'brevo' ? { 'api-key': KEY } : { authorization: 'Bearer ' + KEY }) }, body: JSON.stringify(b) });
    if (!r.ok) LOG('mail: the mail service said', r.status); return r.ok; } catch (e) { LOG('mail: not sent,', e.name); return false; } }
/* may another one go out to this address? part: how much of the day this kind of email may use, so that new addresses can never use up what recovery needs */
const room = (to, part) => may('to|' + to.toLowerCase(), 4, 60) && may('day', Math.floor(DAY * part), 1440);
function code(acct, kind, email) { const c = String(crypto.randomInt(0, 1e6)).padStart(6, '0'); q.cPut.run(acct, kind, hash(acct, kind, c), email, Date.now() + LIFE); return c; }
/* the code is right: gives the address it went to, and the code is used up */
function check(acct, kind, c) { const r = q.cGet.get(acct, kind); if (!r) return ''; if (r.until < Date.now() || r.tries >= TRIES) { q.cDel.run(acct, kind); return ''; }
  q.cTry.run(acct, kind); if (!crypto.timingSafeEqual(Buffer.from(hash(acct, kind, String(c || '').replace(/\D/g, '').slice(0, 6)), 'hex'), Buffer.from(r.hash, 'hex'))) return ''; q.cDel.run(acct, kind); return r.email; }
const MIN = Math.round(LIFE / 60e3), END = '\n\nIf this was not you, you can ignore this email. Nobody can do anything without the code, so never give it to anyone.\n\nImp Attack\nhttps://impattack.com';
const passOk = async (id, pass) => { const a = A.q.byId.get(id); if (!a) return false; const h = await A.scrypt(String(pass || ''), a.salt); return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(a.hash, 'hex')); };
const info = id => { if (!on) return { on: 0 }; const r = q.get.get(id); return { on: 1, e: r ? short(r.email) : '' }; };
const who = s => { s = String(s || '').trim().toLowerCase(); if (s.includes('@')) return q.by.all(s); const a = A.q.byName.get(s), r = a && q.get.get(a.id); return r ? [r] : []; };
/* ctl, take and into (signs a socket in) come from server.js */
function init(o) { LOG = o.LOG; const { ctl, take, into } = o, say = (ws, m) => ctl(ws, { ctl: 'mail', ...m }), BUSY = 'Too many tries. Wait 10 minutes.';
  const ipOk = ws => take('mail|' + ws.ip, +E.IP_TRIES || 20), pwOk = async (ws, m) => { if (!ipOk(ws) || !take('n|' + ws.acct.name.toLowerCase(), 8)) { say(ws, { err: BUSY }); return false; } const id = ws.acct.id; if (!await passOk(id, m.pass)) { say(ws, { err: 'Wrong password.' }); return false; } return !!ws.acct && ws.acct.id === id; };
  return async (ws, m) => {
    if (!on) { say(ws, { err: 'Email is not available right now.' }); return; }
    if (m.ctl === 'mset') { if (!ws.acct) return; const e = norm(m.email); if (!e) { say(ws, { err: 'That does not look like an email address.' }); return; } if (!await pwOk(ws, m)) return;
      if (!may('set|' + ws.acct.id, 5, 60) || !room(e, .6)) { say(ws, { err: 'Too many emails for now. Try again later.' }); return; }
      const c = code(ws.acct.id, 'set', e), sent = await send(e, 'Your Imp Attack code: ' + c, 'Hello ' + ws.acct.name + ',\n\nyour code to confirm this email address is ' + c + '. It works for ' + MIN + ' minutes.' + END); say(ws, sent ? { st: 'code', e: short(e) } : { err: 'The email could not be sent. Check the address, or try again later.' }); return; }
    if (m.ctl === 'mok') { if (!ws.acct) return; if (!ipOk(ws)) { say(ws, { err: BUSY }); return; } const id = ws.acct.id, e = check(id, 'set', m.code); if (!e) { say(ws, { err: 'Wrong or old code.' }); return; }
      const old = q.get.get(id); q.put.run(id, e, e.toLowerCase(), Date.now()); q.cDel.run(id, 'reset'); LOG('mail: account', id, old ? 'changed its email' : 'added an email'); say(ws, { st: 'done', ...info(id) });
      if (old && old.lc !== e.toLowerCase()) send(old.email, 'Your Imp Attack email was changed', 'Hello ' + ws.acct.name + ',\n\nthe email of your Imp Attack account was changed just now. This address no longer belongs to it.\n\nIf this was not you, change your password in the game.\n\nImp Attack\nhttps://impattack.com'); return; }
    if (m.ctl === 'mdel') { if (!ws.acct || !await pwOk(ws, m)) return; const id = ws.acct.id, old = q.get.get(id); q.del.run(id); q.cAll.run(id); LOG('mail: account', id, 'removed its email'); say(ws, { st: 'gone', ...info(id) });
      if (old) send(old.email, 'Your email was removed from Imp Attack', 'Hello ' + ws.acct.name + ',\n\nthis email address was removed from your Imp Attack account just now, and is deleted there.\n\nImp Attack\nhttps://impattack.com'); return; }
    if (m.ctl === 'mforgot') { if (!ipOk(ws) || !may('ask|' + ws.ip, TEST ? 99 : 8, 60)) { say(ws, { err: BUSY }); return; } say(ws, { st: 'sent', min: MIN });
      /* after the answer, which is the same for every name and address */ const l = who(m.who).filter(r => { const a = A.q.byId.get(r.acct); return a && !a.banned && may('rec|' + r.acct, 3, 60); }); if (!l.length) return; if (!room(l[0].email, 1)) { LOG('mail: limit reached, no recovery code sent'); return; }
      const t = l.map(r => A.nameOf(r.acct) + ': ' + code(r.acct, 'reset', r.email)); LOG('mail: recovery code for account', l.map(r => r.acct).join()); send(l[0].email, 'Your Imp Attack recovery code', 'Hello,\n\nsomebody asked for a new password for Imp Attack. ' + (t.length > 1 ? 'These accounts use this address. Type the code of the one you want to open:' : 'This is the code for your account:') + '\n\n' + t.join('\n') + '\n\nIt works for ' + MIN + ' minutes.' + END); return; }
    if (m.ctl === 'mreset') { if (!ipOk(ws)) { say(ws, { err: BUSY }); return; } const p = String(m.pass || ''); if (p.length < 6 || p.length > 100) { say(ws, { err: 'Passwords need at least 6 characters.' }); return; }
      let id = 0, to = ''; for (const r of who(m.who)) { const a = A.q.byId.get(r.acct); if (!a || a.banned) continue; const e = check(r.acct, 'reset', m.code); if (e) { id = r.acct; to = e; break; } } if (!id) { say(ws, { err: 'Wrong or old code.' }); return; }
      const s = crypto.randomBytes(16).toString('hex'), h = await A.scrypt(p, s); A.q.setPw.run(s, h, id); A.q.sDelAcct.run(id); /* every other device is signed out */ q.cAll.run(id); LOG('mail: account', id, 'has a new password by email'); into(ws, { id, name: A.nameOf(id) });
      send(to, 'Your Imp Attack password was changed', 'Hello ' + A.nameOf(id) + ',\n\nyour password was changed just now with a code from this email address, and every other device was signed out.\n\nImp Attack\nhttps://impattack.com'); }
  }; }
module.exports = { on, info, init, short, norm, q };
