/* Account admin (run on the server, from this folder):
     node admin.js list
     node admin.js ban <name>        node admin.js unban <name>
     node admin.js password <name> <newpassword>      (for players without an email, or who lost that too)
     node admin.js email <name> [off]                (the recovery email, shortened; off: remove it)
     node admin.js give <name> <amount>               (add or remove money)
     node admin.js offline <name> on|off              (may this account open offline test play, ?nogate=1? Nobody else can)
     node admin.js promo add <CODE> gold=5000 points=1 tokens=5 uses=100 days=14 note="..."   (a giveaway code: every part but the code is optional;
                                                      uses=0 or days=0 means no limit; each account can redeem a code once)
     node admin.js promo add <CODE> unlock=1 hours=1 kill=1   (unlocks everything; hours= works like days=; kill=1 deletes the code when it
                                                      ends and blocks its name for good, so it can never be turned back on)
     node admin.js promo list                         node admin.js promo off <CODE>        node admin.js promo on <CODE> */
const A = require('./accounts'), crypto = require('crypto');
(async () => {
  const [c, name, arg] = process.argv.slice(2);
  if (c === 'promo') { const kv = {}; for (const a of process.argv.slice(5)) { const i = a.indexOf('='); if (i > 0) kv[a.slice(0, i)] = a.slice(i + 1); }
    if (name === 'add' && arg) console.log(A.promoAdd(arg, +kv.gold || 0, +kv.points || 0, +kv.uses || 0, (+kv.days || 0) + (+kv.hours || 0) / 24, kv.note, +kv.unlock || 0, +kv.kill || 0, +kv.tokens || 0));
    else if (name === 'list') { A.promoSweep(); for (const r of A.q.prList.all()) console.log(r.code.padEnd(16), ('$' + r.gold).padStart(8), (r.pts + ' pts').padStart(7), ((r.tk || 0) + ' tokens').padStart(10), r.unlock ? 'UNLOCKS ALL' : '', 'used', r.uses + (r.uses_max ? '/' + r.uses_max : ''), r.expires ? 'ends ' + new Date(r.expires).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'no end', r.kill ? 'closes forever' : '', r.off ? 'OFF' : '', r.note || ''); }
    else if ((name === 'off' || name === 'on') && arg) { const k = A.promoNorm(arg); if (!A.q.prGet.get(k)) console.log('No such code.'); else { A.q.prOff.run(name === 'off' ? 1 : 0, k); console.log(k, name); } }
    else console.log('Usage: see top of admin.js'); return; }
  const acct = name && A.q.byName.get(name.toLowerCase());
  if (c === 'list') { for (const a of A.q.list.all()) console.log(String(a.id).padStart(4), a.name.padEnd(17), a.banned ? 'BANNED ' : '       ', 'matches', a.matches, 'earned', a.earned, 'last', new Date(a.last_login).toISOString().slice(0, 10)); return; }
  if (!acct) return console.log('No such account.');
  if (c === 'ban' || c === 'unban') { A.q.ban.run(c === 'ban' ? 1 : 0, acct.id); if (c === 'ban') A.q.sDelAcct.run(acct.id); console.log(c, 'done'); }
  else if (c === 'password' && arg) { const s = crypto.randomBytes(16).toString('hex'); A.q.setPw.run(s, await A.scrypt(arg, s), acct.id); A.q.sDelAcct.run(acct.id); console.log('password changed'); }
  else if (c === 'offline' && (arg === 'on' || arg === 'off')) { const p = A.profile(acct.id); if (arg === 'on') p.off = 1; else delete p.off; A.saveProfile(acct.id, p); console.log('offline test play', arg, 'for', acct.name, '(from the next sign-in)'); }
  else if (c === 'email') { const M = require('./mail'), r = M.q.get.get(acct.id); if (arg === 'off') { M.q.del.run(acct.id); M.q.cAll.run(acct.id); } console.log(r ? M.short(r.email) + (arg === 'off' ? ' removed' : '') : 'no email'); }
  else if (c === 'give' && arg) { const p = A.profile(acct.id); p.w += +arg | 0; A.saveProfile(acct.id, p); console.log('wallet now', A.profile(acct.id).w); }
  else console.log('Usage: see top of admin.js');
})();
