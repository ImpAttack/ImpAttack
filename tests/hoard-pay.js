/* The one-time back-pay for the gold the Golden Idol (75) and Grudge (100) did not drop before 2026-12-26: right amounts, only once, and never for a win made after it.   node tests/hoard-pay.js */
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'); process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'imp-hp-'));
const A = require('../server/accounts.js'); let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + n, c ? '' : JSON.stringify(v)); };
(async () => {
  let i = 0; const old = async done => { const id = (await A.register('hp' + i++ + Date.now() % 1e6, crypto.randomBytes(9).toString('hex'))).id, p = A.profile(id); p.w = 5000; for (const l of done) { p.camp.done[l] = 900; p.camp.st[l] = 2; p.camp.paid1[l] = 1; } delete p.hrd; A.q.pSet.run(id, JSON.stringify(p), Date.now()); return id; };
  for (const [d, n] of [[[74], 0], [[75], 600], [[100], 800], [[75, 100], 1400]]) { const id = await old(d), a = A.profile(id).w, b = A.profile(id).w; A.grantPrize(id, 10, 0); const c = A.profile(id).w; ok('beat ' + d.join(' and ') + ' before: $' + n + ', once', a == 5000 + n && b == a && c == a + 10, [a, b, c]); }
  const id = await old([74]); A.profile(id); const p = A.profile(id); p.camp.done[75] = 900; A.saveProfile(id, p); ok('beaten after it: nothing on top', A.profile(id).w == 5000, A.profile(id).w);
  const nw = (await A.register('hpn' + Date.now() % 1e6, crypto.randomBytes(9).toString('hex'))).id, w = A.profile(nw).w, r = A.profile(nw); r.camp.done[100] = 900; A.saveProfile(nw, r); ok('a new account gets none', A.profile(nw).w == w, [w, A.profile(nw).w]);
  console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
