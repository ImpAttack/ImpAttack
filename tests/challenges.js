/* Challenges and the Fortune Wheel, on the account code itself, with a throwaway data folder.
   First: cd server && node mkecon.js     Then: node tests/challenges.js */
const os = require('os'), fs = require('fs'), path = require('path'); process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ia-chal-'));
const A = require('../server/accounts.js'), E = require('../server/econ.json'); let bad = 0;
const T = (n, ok, i) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '  ' + JSON.stringify(i))); };
(async () => {
  if (!E.chal) { console.log('FAIL econ.json is old: run server/mkecon.js first'); process.exit(1); }
  const mk = async n => (await A.register('ch_' + n + Date.now() % 1e5, require('crypto').randomBytes(9).toString('hex'))).id, P = id => A.profile(id);
  const a = await mk('a'), w0 = P(a).w;
  T('a new account has no tokens and cannot spin', P(a).tk === 0 && !!A.spin(a).err, P(a).tk);
  T('nothing to claim yet', !!A.claim(a, 'play').err); T('unknown challenge names are refused', ['x', 'constructor', '__proto__', ''].every(k => A.claim(a, k).err));
  A.matchStat(a, { pl: 0, ch: { e: 1, k: 9, h: 9 } }); T('leaving early counts nothing', P(a).bst.k === 0 && P(a).bst.e === 0 && P(a).bst.p === 0, P(a).bst);
  A.matchStat(a, { pl: 1, sv: 1, wn: 1, t: 1, ch: { e: 1, k: 999, h: 2, b: 5, ep: 1, el: 1, ef: 1, fz: 1 } }); const b = P(a).bst;
  T('one match counts everything, at most 60 knock-outs', b.p === 1 && b.s === 1 && b.w === 1 && b.t === 1 && b.e === 1 && b.k === 60 && b.h === 2 && b.b === 5 && b.fz === 1, b);
  A.matchStat(a, { pl: 1, sv: 0, ch: { fz: 1 } }); T('frost only counts when you survive', P(a).bst.fz === 1);
  T('Frost Guard is locked before it is won', /Fortune Wheel or with the Frostbitten/.test(A.alloc(a, 'up', 'frost_guard', 1).err || ''), A.alloc(a, 'up', 'frost_guard', 1));
  let r = A.claim(a, 'frost'); T('Frostbitten tier 1: a token and Frost Guard', !r.err && r.p.tk === 1 && r.p.won.frost_guard === 1, r.err || r.msg);
  T('the same tier cannot be claimed twice', !!A.claim(a, 'frost').err && P(a).tk === 1);
  r = A.claim(a, 'esc'); T('Clean Getaway tier 1: a token and $1,000', r.p.tk === 2 && r.p.w === w0 + 1000, r.err || r.msg);
  A.claim(a, 'kill'); r = A.claim(a, 'kill'); T('Imp Slayer tier 2: two tokens and a level point', r.p.cpt === 1 && r.p.tk === 5, r.err || r.msg);
  r = A.alloc(a, 'up', 'frost_guard', 1); T('the point goes into Frost Guard', !r.err && P(a).inv.frost_guard === 1, r.err);
  /* every weapon the campaign promises really opens with its level, and not before */
  { const g = await mk('lv'), L = { charge: 40, word_of_power: 50, gargoyle_gaze: 70, magma_maw: 85, meteor: 95 }, before = Object.keys(L).map(k => A.weaponLock(P(g), k)), q = P(g); for (let l = 1; l <= 95; l++) q.camp.done[l] = 60; A.saveProfile(g, q);
    T('level weapons: locked until their level is beaten, open after it', before.every((m, i) => m.endsWith('clear campaign level ' + Object.values(L)[i] + '.')) && Object.keys(L).every(k => !A.weaponLock(P(g), k)), [before, Object.keys(L).map(k => A.weaponLock(P(g), k))]); }
  /* the Battle Ground challenges and the six weapons they unlock */
  { const g = await mk('bg'), W = ['sight_of_evil', 'fungal_spores', 'banshee_wail', 'gloom_shroud', 'monster_magnet', 'spring_pad'], bg = ['vet', 'rot', 'twice', 'guest', 'home', 'whole'], ch = { k: 5, tp: 2, t2: 1, ti: 3, td: 1, tl: 1 }; let q = P(g);
    T('the six weapons name their challenge', W.every(k => /finish tiers of the/.test(A.weaponLock(q, k))), W.map(k => A.weaponLock(q, k)));
    A.matchStat(g, { pl: 1, sv: 1, wn: 1, ch }); q = P(g).bst; T('a Treasure Hunt counts for none of them', !(q.tm + q.tp + q.t2 + q.ti + q.td + q.tl), q);
    A.matchStat(g, { pl: 1, t: 1, ch }); A.matchStat(g, { pl: 1, wn: 1, t: 1, ch }); q = P(g).bst; T('two Battle Grounds, one of them won', [q.tm, q.tp, q.t2, q.ti, q.td, q.tl].join() == '2,4,2,6,2,1', q);
    for (let i = 0; i < 80; i++) A.matchStat(g, { pl: 1, wn: 1, t: 1, ch: { tp: 9, t2: 9, ti: 9, td: 9, tl: 1 } }); for (const c of bg) for (let i = 0; i < 3; i++) A.claim(g, c);
    const T4 = ['sight_of_evil', 'fungal_spores', 'monster_magnet']; T('tier 3 opens three of them', W.every(k => !P(g).won[k] === T4.includes(k)), Object.keys(P(g).won)); for (const c of bg) A.claim(g, c);
    T('tier 4 the other three', W.every(k => P(g).won[k] === 1 && !A.weaponLock(P(g), k)), Object.keys(P(g).won)); }
  /* everything, on a second account */
  const c = await mk('b'); for (let i = 0; i < 300; i++) A.matchStat(c, { pl: 1, sv: 1, wn: 1, t: 1, ch: { e: 1, k: 60, h: 60, b: 60, ep: 60, el: 60, ef: 60, fz: 1, tp: 60, t2: 60, ti: 60, td: 60, tl: 1 } });
  let n = 0; for (const x of E.chal) while (!A.claim(c, x.id).err) n++;
  T('five tiers each; all 80 tiers: 240 tokens and 64 points', E.chal.every(x => x.g.length === 5 && x.g.every((v, i) => !i || v > x.g[i - 1])) && n === 80 && P(c).tk === 240 && [1, 2, 3, 4, 5].every((v, i) => E.chr.t[i] === v) && P(c).cpt === 64, [n, P(c).tk, P(c).cpt]);
  { const R3 = E.chal.filter(x => x.r3).map(x => x.r3); T('tier 3 weapons: some challenges only, and won', R3.length > 1 && R3.length < E.chal.length && R3.every(k => P(c).won[k] === 1 && !A.weaponLock(P(c), k)), R3);
    const e = await mk('r'), q = P(e); T('they are locked before', R3.every(k => /is locked: finish tiers of/.test(A.weaponLock(q, k))), R3.map(k => A.weaponLock(q, k)));
    q.chc = { [E.chal.find(x => x.r3).id]: 3 }; A.saveProfile(e, q); T('an account that had claimed tier 3 already gets its weapon', P(e).won[R3[0]] === 1 && !P(e).won[R3[1]], P(e).won);
    const z = await mk('i'), zp = P(z); T('the new imps and their buffs are locked', E.wimp.length === 5 && E.wimp.every(w => /Fortune Wheel/.test(A.setLook(z, { ch: 8 + E.wimp.indexOf(w) }).err || '') && /Fortune Wheel/.test(A.weaponLock(zp, w.b))));
    zp.tk = 6000; A.saveProfile(z, zp); const im = []; let full = 0, odd = 0, N = 0; while (P(z).tk > 0) { const s = A.spin(z); N++; if (s.s == 'imp') { odd++; if (s.k) im.push(s.k); else if (s.full && s.gold === 2500) full++; } }
    T('6,000 spins: the imp slice comes up 1% of the time (' + (odd / N * 100).toFixed(2) + '%)', odd / N > .006 && odd / N < .014, odd); T('each of the five imps once, then gold', im.length === 5 && new Set(im).size === 5 && full === odd - 5, [im, full, odd]);
    T('a won imp can be picked, with its buff, and stays after a save', E.wimp.every((w, i) => { const r = A.setLook(z, { ch: 8 + i }); return !r.err && r.p.ch === 8 + i && !A.weaponLock(P(z), w.b); }));
    T('the Gauntlet never gives an imp away', !Object.values(E.wpool).flat().some(k => /^imp:/.test(k))); }
  /* the enemies an account has met stay met, whatever is updated */
  { const m = await mk('m'); A.met(m, 'grd'); A.met(m, 'arc'); A.met(m, 'grd'); A.met(m, '__proto__'); const k = P(m).ksn; T('enemies already met are kept on the account', k.grd === 1 && k.arc === 1 && Object.keys(k).length === 2, k); }
  /* the skin slice: always a skin the account does not have yet, for one of its imps; 2 tokens only when none is left */
  { const s = await mk('s'), q0 = P(s); q0.tk = 9000; A.saveProfile(s, q0); const NAMES = [...new Set(E.skins.map(x => x.i))], mine = new Set(E.skins.map(x => x.i).filter((n, i) => { const e = A.buySkin(s, n + 1).err || ''; return !/is locked/.test(e); }));
    const won = [], N = 8000; let hits = 0, right = 1, full = 0, bad = null; for (let i = 0; i < N; i++) { const b = P(s).tk, r = A.spin(s); if (r.s != 'skin') { if (r.s == 'imp' && r.k) mine.add(r.k.slice(4)); continue; } hits++; const t = r.k && E.skins.find(x => 'skin:' + x.k == r.k), left = E.skins.filter(x => mine.has(x.i) && !won.includes(x.k)).length;
      const fine = t ? mine.has(t.i) && !won.includes(t.k) && r.p.skn[t.k] == 1 && !r.tk && r.p.tk == b - 1 : !left && r.full && r.tk == 2 && r.p.tk == b + 1; if (!fine) { right = 0; bad = bad || r; } if (t) won.push(t.k); else full++; }
    T('the skin slice comes up 5% of the time (' + (hits / N * 100).toFixed(2) + '%)', E.wheel.filter(w => w[0] == 'skin').reduce((a, w) => a + w[1], 0) * 20 == E.wheel.reduce((a, w) => a + w[1], 0) && hits / N > .04 && hits / N < .06, hits);
    T('a skin the account does not have, for one of its imps, every time until none is left; then 2 tokens', right && won.length > 5 && full > 5, [won.length, full, bad && [bad.k, bad.tk]]); T('a skin won is not put on by itself, and can be worn', !Object.keys(P(s).skw).length && !A.setLook(s, { skw: { i: won[0].slice(0, -1), n: +won[0].slice(-1) } }).err && P(s).skw[won[0].slice(0, -1)] == won[0].slice(-1), P(s).skw);
    const q = P(s); q.all = 1; q.tk = 400; A.saveProfile(s, q); let f = 0, o = 0; for (let i = 0; i < 400; i++) { const r = A.spin(s); if (r.s == 'skin') { f++; if (!(r.full && r.tk == 2 && !r.k)) o++; } } T('with every skin owned it pays 2 tokens', f && !o, [f, o]); }
  const got = [], pool = [...Object.values(E.wpool).flat(), ...E.wimp.map(w => 'imp:' + w.n), ...E.skins.map(x => 'skin:' + x.k)], had = new Set(Object.keys(P(c).won)); let cash = P(c).w, back = 0, okc = true;
  { const q = P(c); q.tk = 150; A.saveProfile(c, q); }
  for (let i = 0; i < 150; i++) { const q = A.spin(c); if (q.err) { okc = false; break; } if (q.k) got.push(q.k); back += q.tk || 0; cash += q.gold || 0; if (q.p.w !== cash || E.wheel[q.i][0] !== q.s) okc = false; }
  { const k = P(c).tk, q = P(c); q.tk = 0; A.saveProfile(c, q); T('150 spins pay what they say, then the tokens are gone', okc && k === back && !!A.spin(c).err, [k, back]); }
  T('no prize twice, nothing already owned, only from the lists', new Set(got).size === got.length && got.every(k => pool.includes(k) && !had.has(k)), got);
  T('Crypt Spider is not a prize', !pool.includes('crypt_spider') && !E.chal.some(x => x.r1 == 'crypt_spider' || x.r4 == 'crypt_spider'));
  const wp = got.find(k => A.weaponLock ? !A.weaponLock(P(c), k) : true); T('prizes are kept after a save and load', got.every(k => k.startsWith('skin:') ? P(c).skn[k.slice(5)] === 1 : P(c).won[k] === 1), wp);
  /* the odds: many spins on one account with everything left out of the count of prizes */
  const d = await mk('c'), cnt = {}, N = 3000; for (let i = 0; i < 300; i++) A.matchStat(d, { pl: 1, sv: 1, wn: 1, t: 1, ch: { e: 1, k: 60, h: 60, b: 60, ep: 60, el: 60, ef: 60, fz: 1, tp: 60, t2: 60, ti: 60, td: 60, tl: 1 } });
  const p0 = P(d); p0.tk = N; if (A.saveProfile) { A.saveProfile(d, p0); for (let i = 0; i < N; i++) { const q = A.spin(d); cnt[q.s] = (cnt[q.s] || 0) + 1; }
    const tot = E.wheel.reduce((x, s) => x + s[1], 0), off = Object.keys(cnt).map(s => [s, cnt[s] / N * 100, E.wheel.filter(q => q[0] == s).reduce((x, q) => x + q[1], 0) / tot * 100]); T('the odds over ' + N + ' spins match the table (within 3%)', off.length === 10 && off.every(o => Math.abs(o[1] - o[2]) < 3), off); } else console.log('skip odds: saveProfile is not exported');
  /* a token for every 15 gold stars of the campaign */
  { const g = await mk('st'), put = (st, sd) => { const q = P(g); q.camp.st = st; q.camp.sd = sd || {}; A.saveProfile(g, q); }, some = n => { const o = {}; for (let l = 1; n > 0; l++, n -= 3) o[l] = Math.min(3, n); return o; };
    put(some(14), { 3: 1, 8: 1, 13: 1 }); T('star token: 14 gold stars and 3 blue ones give nothing', !!A.claim(g, 'stars').err && P(g).tk === 0, P(g).camp);
    put(some(15)); let q = A.claim(g, 'stars'); T('star token: one at 15 gold stars', !q.err && P(g).tk === 1 && P(g).sct === 1, q.err); T('star token: only once', !!A.claim(g, 'stars').err && P(g).tk === 1);
    put(some(29)); T('star token: nothing new at 29', !!A.claim(g, 'stars').err); put(some(62)); q = A.claim(g, 'stars'); T('star token: 62 stars pay the three that are due in one go', !q.err && P(g).tk === 4 && P(g).sct === 4 && /3 tokens/.test(q.msg), q);
    put(some(300)); A.claim(g, 'stars'); T('star token: 20 for all 300 stars', P(g).tk === 20 && E.startk === 15, P(g).tk); }
  /* the daily gift */
  { const g = await mk('d'), at = (...a) => Date.UTC(...a); let q = A.daily(g, at(2027, 0, 10, 12)); T('daily gift: one token', !q.err && P(g).tk === 1, q.err);
    T('daily gift: once a day, until midnight Mountain Time', !!A.daily(g, at(2027, 0, 10, 23)).err && !!A.daily(g, at(2027, 0, 11, 6, 59)).err && P(g).tk === 1);
    T('daily gift: back at midnight Mountain Time', !A.daily(g, at(2027, 0, 11, 7, 1)).err && P(g).tk === 2 && !!A.daily(g, at(2027, 0, 11, 7, 2)).err);
    T('daily gift: midnight in summer time as well', !A.daily(g, at(2027, 6, 1, 5, 59)).err && !!A.daily(g, at(2027, 6, 1, 5, 59, 30)).err && !A.daily(g, at(2027, 6, 1, 6, 1)).err && P(g).tk === 4); }
  console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
})();
