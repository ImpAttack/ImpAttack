/* The five weapons of the Lava Forge secrets, on the account code itself, with a throwaway data folder.
   First: cd server && node mkecon.js     Then: node tests/secret-unlocks.js */
const os = require('os'), fs = require('fs'), path = require('path'); process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ia-sec-'));
const A = require('../server/accounts.js'); let bad = 0;
const T = (n, ok, i) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '  ' + JSON.stringify(i))); }, L = { 78: 'drill_charge', 83: 'wrecking_ball', 88: 'reverse_polarity', 93: 'spike_wave', 98: 'wyrm_fang' };
(async () => {
  const mk = async n => (await A.register('se_' + n + Date.now() % 1e5, require('crypto').randomBytes(9).toString('hex'))).id, a = await mk('a'), P = () => A.profile(a);
  for (const lv in L) {
    const k = L[lv], up = () => A.alloc(a, 'up', k, 1); let p = P(); p.newc = 1; p.cpt = 5; p.w = 5e4; p.camp = p.camp || {}; for (let i = 1; i <= 100; i++) p.camp.done[i] = 1; A.saveProfile(a, p);
    T(k + ' is locked at first', A.weaponLock(P(), k).includes(lv + '-Secret'), A.weaponLock(P(), k)); T(k + ' cannot be bought or levelled while locked', !!A.buy(a, k).err && !!up().err, [A.buy(a, k), up()]);
    A.applyCamp(a, 1000 + +lv, { won: 1 }); T('beating a secret that was never found gives nothing', !P().sunl || !P().sunl[k], P().sunl);
    A.applyCamp(a, +lv, { won: 1, sf: +lv }); const b = P(); T(lv + '-Secret is found', b.camp.sf[lv] === 1, b.camp.sf); const w = b.w, x = b.xp;
    A.applyCamp(a, 1000 + +lv, { won: 1 }); const c = P(); T('beating it unlocks ' + k + ', no gold, no XP', c.sunl[k] === 1 && !A.weaponLock(c, k) && c.camp.sd[lv] === 1 && c.w === w && c.xp === x, [c.sunl, A.weaponLock(c, k)]);
    const cp = A.alloc(a, 'cap', k, 1), v = A.buy(a, k); T(k + ' can be opened and bought', !cp.err && !v.err && P().inv[k] === 1, [cp.err, v.err]);
  }
  const o = await mk('b'), q = A.profile(o); q.newc = 0; T('older accounts must find the four newer ones too', ['drill_charge', 'wrecking_ball', 'reverse_polarity', 'spike_wave'].every(k => A.weaponLock(q, k))); T('Wyrm Fang stays free for older accounts', !A.weaponLock(q, 'wyrm_fang'), A.weaponLock(q, 'wyrm_fang'));
  q.all = 1; T('a tester account has them all', Object.values(L).every(k => !A.weaponLock(q, k)));
  console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
})();
