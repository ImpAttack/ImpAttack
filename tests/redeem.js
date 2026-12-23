/* Taking weapon points back and Reset Skills, on the account code itself, with a throwaway data folder.
   First: cd server && node mkecon.js     Then: node tests/redeem.js */
const os = require('os'), fs = require('fs'), path = require('path'); process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ia-redeem-'));
const A = require('../server/accounts.js'), E = require('../server/econ.json'); let bad = 0;
const T = (n, ok, i) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '  ' + JSON.stringify(i))); };
(async () => {
  const id = (await A.register('rd_' + Date.now() % 1e5, require('crypto').randomBytes(9).toString('hex'))).id, P = () => A.profile(id);
  const it = k => { for (const l of Object.values(E)) if (Array.isArray(l)) { const x = l.find(q => q && q.k === k); if (x) return x; } }, k = 'dragon_breath', t = it(k);
  T('nothing to redeem on an empty account', !P().inv[k] && (Object.keys(P().inv).some(x => x != 'shield') || !!A.redeemAll(id).err));
  const p = P(); p.w = 100000; p.cpt = 20; p.cap = {}; p.inv = { iron_hide: 1 }; p.camp = Object.assign(p.camp || {}); p.newc = 0; A.saveProfile(id, p);
  const w0 = P().w; for (let i = 0; i < 2; i++) { const r = A.alloc(id, 'cap', k, 1); if (r.err) T('raise', false, r.err); } for (let i = 0; i < 3; i++) { const r = A.buy(id, k); if (r.err) T('buy', false, r.err); }
  T('three charges bought at capacity 3', P().inv[k] === 3 && P().cap[k] === 2 && P().w === w0 - 3 * t.c, [P().inv, P().cap, P().w]);
  let r = A.alloc(id, 'cap', k, -1); T('minus at full: the point and the full price come back', !r.err && P().inv[k] === 2 && P().cap[k] === 1 && P().w === w0 - 2 * t.c && /1 level point and \$/.test(r.msg), [r.err, r.msg, P().w]);
  T('weapons cannot be sold any more', !!A.sell(id, k).err && P().inv[k] === 2);
  A.redeemAll(id); A.alloc(id, 'cap', k, 1); const w1 = P().w; r = A.alloc(id, 'cap', k, -1); T('minus with room to spare refunds no gold', !r.err && P().w === w1 && !r.msg, r);
  T('minus stops at capacity 1', !!A.alloc(id, 'cap', k, -1).err);
  A.alloc(id, 'cap', k, 1); A.alloc(id, 'cap', 'fireball_volley', 1); A.buy(id, k); A.buy(id, k); const b = E, ih = P().inv.iron_hide; r = A.redeemAll(id);
  T('Reset Skills: all gold back, no points in weapons, no charges, equipment kept', !r.err && P().w === w0 && !Object.values(P().cap).some(v => v > 0) && !P().inv[k] && P().inv.iron_hide === ih, [r.msg, P().w, w0, P().cap, P().inv]);
  T('a second Reset Skills gives nothing', !!A.redeemAll(id).err && P().w === w0);
  const q = P(); q.cap = { [k]: -1 }; A.saveProfile(id, q); A.redeemAll(id); T('a weapon not unlocked yet stays not unlocked', P().cap[k] === -1, P().cap);
  console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
})();
