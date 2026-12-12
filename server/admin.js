/* Account admin (run on the server, from this folder):
     node admin.js list
     node admin.js ban <name>        node admin.js unban <name>
     node admin.js password <name> <newpassword>      (players have no email, so this is how a forgotten password is reset)
     node admin.js give <name> <amount>               (add or remove money) */
const A = require('./accounts'), crypto = require('crypto');
(async () => {
  const [c, name, arg] = process.argv.slice(2), acct = name && A.q.byName.get(name.toLowerCase());
  if (c === 'list') { for (const a of A.q.list.all()) console.log(String(a.id).padStart(4), a.name.padEnd(17), a.banned ? 'BANNED ' : '       ', 'matches', a.matches, 'earned', a.earned, 'last', new Date(a.last_login).toISOString().slice(0, 10)); return; }
  if (!acct) return console.log('No such account.');
  if (c === 'ban' || c === 'unban') { A.q.ban.run(c === 'ban' ? 1 : 0, acct.id); if (c === 'ban') A.q.sDelAcct.run(acct.id); console.log(c, 'done'); }
  else if (c === 'password' && arg) { const s = crypto.randomBytes(16).toString('hex'); A.q.setPw.run(s, await A.scrypt(arg, s), acct.id); A.q.sDelAcct.run(acct.id); console.log('password changed'); }
  else if (c === 'give' && arg) { const p = A.profile(acct.id); p.w += +arg | 0; A.saveProfile(acct.id, p); console.log('wallet now', A.profile(acct.id).w); }
  else console.log('Usage: see top of admin.js');
})();
