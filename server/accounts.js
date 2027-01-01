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
CREATE TABLE IF NOT EXISTS profiles(acct INTEGER PRIMARY KEY, json TEXT NOT NULL, updated INTEGER);
CREATE TABLE IF NOT EXISTS promos(code TEXT PRIMARY KEY, gold INTEGER DEFAULT 0, pts INTEGER DEFAULT 0, uses_max INTEGER DEFAULT 0, uses INTEGER DEFAULT 0, expires INTEGER DEFAULT 0, off INTEGER DEFAULT 0, created INTEGER, note TEXT);
CREATE TABLE IF NOT EXISTS promo_used(code TEXT NOT NULL, acct INTEGER NOT NULL, at INTEGER, PRIMARY KEY(code, acct));
CREATE TABLE IF NOT EXISTS promo_dead(code TEXT PRIMARY KEY, at INTEGER);`);
/* newer promo columns: tk = wheel tokens; unlock = unlocks everything; kill = when it ends it is deleted and its name can never be used again */
for (const c of ['unlock', 'kill', 'tk']) try { db.exec('ALTER TABLE promos ADD COLUMN ' + c + ' INTEGER DEFAULT 0'); } catch (e) {}
const ECON = JSON.parse(fs.readFileSync(path.join(__dirname, 'econ.json'), 'utf8'));
const ITEM = new Map(ECON.items.map(t => [t.k, t])), LW = new Map(ECON.lw.map(t => [t.k, t])), LAIR = new Map(ECON.lair.map(t => [t.k, t]));
const MERC_MAX = 2, isMerc = k => /^merc_/.test(k || '');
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
  prGet: db.prepare('SELECT * FROM promos WHERE code=?'), prList: db.prepare('SELECT * FROM promos ORDER BY created'),
  prIns: db.prepare('INSERT INTO promos(code,gold,pts,uses_max,uses,expires,off,created,note,unlock,kill,tk) VALUES(?,?,?,?,0,?,0,?,?,?,?,?)'),
  prDead: db.prepare('SELECT 1 FROM promo_dead WHERE code=?'), prKill: db.prepare('INSERT OR IGNORE INTO promo_dead(code,at) VALUES(?,?)'), prDel: db.prepare('DELETE FROM promos WHERE code=?'),
  prEnded: db.prepare('SELECT code FROM promos WHERE kill=1 AND expires>0 AND expires<?'),
  prOff: db.prepare('UPDATE promos SET off=? WHERE code=?'), prUse: db.prepare('UPDATE promos SET uses=uses+1 WHERE code=?'),
  prUsed: db.prepare('SELECT 1 FROM promo_used WHERE code=? AND acct=?'), prMark: db.prepare('INSERT INTO promo_used(code,acct,at) VALUES(?,?,?)'),
};
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const scrypt = (pw, salt) => new Promise((res, rej) => crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => e ? rej(e) : res(k.toString('hex'))));
const int = (v, lo, hi, d) => { v = Math.floor(+v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
/* ---- XP, levels and level points ----
   Level 1 needs 0 XP; going from level n to n+1 takes 100 + 50*(n-1) XP. Every level up gives 1 point.
   Points raise a weapon's carry capacity (starts at 1) or buy the permanent upgrades (everything except the shield, which stays gold). */
const FREEPTS = 3; /* free points for accounts made before 2026-12-15 (fp missing); newer accounts have fp 0 */
const LVMAX = 100, xpCum = L => 100 * (L - 1) + 25 * (L - 1) * (L - 2);
const levelOf = xp => { let L = 1; while (L < LVMAX && xp >= xpCum(L + 1)) L++; return L; };
const isWeapon = t => t && (t.t == 'main' || t.t == 'sec' || t.t == 'buff');
const UNLOCK_COST = 500, UNLOCK_K = { lightning_strike: 10000, bone_spear: 25000, blood_pact: 25000 }, unlockCost = k => UNLOCK_K[k] || UNLOCK_COST; /* keep in step with UNLOCKK in index.html */
const PCOST = { backspin: 2, lava_boots: 2, bomb_leash: 3 }, pcost = k => PCOST[k] || 1; /* backspin is one very strong upgrade: it costs 2 points */
const isPtUp = t => t && t.t == 'up' && t.k != 'shield';
const spentOf = p => { let n = 0; for (const [k, t] of ITEM) { if (isWeapon(t)) n += Math.max(0, (p.cap && p.cap[k]) || 0) + ((p.bp && p.bp[k]) ? 1 : 0); else if (isPtUp(t)) n += Math.max(0, ((p.inv && p.inv[k]) || 0) - (FREE1.has(k) ? 1 : 0)) * pcost(k); } return n; };
/* equipment is free to wear once owned: its first level costs no points. Keep in step with FREE1 in index.html (every Equipment slot item) */
const FREE1 = new Set(['iron_hide', 'ember_plate', 'toxin_mail', 'frost_guard', 'storm_cloak', 'stone_shell', 'spiked_knuckles', 'miners_mitts', 'bombers_gloves', 'stone_fists', 'fire_gauntlets', 'lava_boots', 'mole_boots', 'water_walkers', 'sand_striders', 'spring_boots', 'spike_treads', 'sprint_boots', 'pitcher_gloves', 'bowling_boots', 'ring_mending', 'ring_blast', 'ring_vampire', 'ring_echoes', 'ring_miser', 'ring_lair']);
const xpGain = xp => int(xp, 0, 2000, 0); /* the host page reports the XP each imp earned: NPC kills, imp kills, hearts, boss kill, win */
function fresh() { const cap = {}; for (const [k, t] of ITEM) if (t.t == 'main' || t.t == 'sec') cap[k] = -1; /* new players start with capacity 0 on primary and secondary weapons */
  return { v: 2, nc: 1, newc: 1, fp: 0, xp: 0, cap, bp: {}, w: START_CASH, inv: {}, sel: {}, lo: [{}, {}, {}], lc: 0, lw: { own: {}, sel: 'slate' }, fl: null, ch: 0, colr: 0, lair: { '1,0': 'supply', '-1,0': 'armoury' }, camp: campFresh() }; }
/* ---- CAMPAIGN on the account ----
   Levels run on the server (the room's headless game page); this file keeps each account's record: done[lv] = best gold, st[lv] = best stars,
   got[lv] = treasure tiles already claimed, paid1[lv] = the level's other gold was paid once. Every account starts at level 1 and opens one level at a time.
   newc marks accounts made after the campaign went online: only they earn imps and weapons through it (older accounts keep everything). */
const CAMP_ONLINE_MAX = 100; /* levels playable online (Dirt Caves 1-25, the Kingdom 26-50, the Desert 51-75, the Lava Forge 76-100); must match KMAX in index.html */
const campFresh = () => ({ done: {}, st: {}, got: {}, paid1: {}, sf: {}, sd: {} });
/* secret levels: found through a hidden exit in their parent level (sf), cleared once for an unlock (sd). Keep in step with SECL in index.html.
   They give no gold or XP: only the unlock ('fp' = one extra level point, otherwise a gear item the account may then equip). */
const SEC_P = { 3: 'fp', 8: 'iron_hide', 13: 'mole_boots', 18: 'dragon_breath', 23: 'spiked_knuckles', 28: 'ring_mending', 33: 'stone_shell', 38: 'storm_cloak', 43: 'toxin_mail', 48: 'ember_plate', 53: 'ring_miser', 58: 'spike_treads', 63: 'sand_striders', 68: 'water_walkers', 73: 'ring_vampire', 78: 'drill_charge', 83: 'wrecking_ball', 88: 'reverse_polarity', 93: 'spike_wave', 98: 'wyrm_fang' }, SEC_GEAR = { ring_miser: 53, spike_treads: 58, sand_striders: 63, water_walkers: 68, ring_vampire: 73, iron_hide: 8, ring_mending: 28, mole_boots: 13, spiked_knuckles: 23, ember_plate: 48, toxin_mail: 43, storm_cloak: 38, stone_shell: 33 }, SEC_W = { dragon_breath: 18, drill_charge: 78, wrecking_ball: 83, reverse_polarity: 88, spike_wave: 93, wyrm_fang: 98 };
/* secret gear is yours once its secret level is cleared (or unlocked before). Iron Hide was free before 2026-12-19: older accounts, and anyone with points in it, keep it */
const secGearOwn = (p, k) => !!(p.all || (p.sunl && p.sunl[k]) || (SEC_P[SEC_GEAR[k]] === k && p.camp && p.camp.sd && p.camp.sd[SEC_GEAR[k]]) || (PRELOCK.has(k) && (!p.newc || (p.inv && p.inv[k] > 0))));
const PRELOCK = new Set(['iron_hide', 'ember_plate', 'toxin_mail', 'storm_cloak', 'stone_shell']); /* armour that was free before it was locked (2026-12-19) */
const secGearMsg = k => SEC_P[SEC_GEAR[k]] === k ? 'find and beat ' + SEC_GEAR[k] + '-Secret.' : 'a secret level coming soon unlocks it.';
/* keep these in step with CUNL, CAMP_W and MINION_STARS in index.html, and CHAR_NAMES with the order of CHARS */
const CUNL_W = { pebble_toss: 1, boulder: 10, spider_web: 15, cave_in: 20, quake_stomp: 25, stalactite_rain: 30, call_to_arms: 35, charge: 40, disease: 45, word_of_power: 50, gargoyle_gaze: 70, magma_maw: 85, meteor: 95, soul_chain: 110, armageddon: 120 };
const CUNL_C = { Swoop: 15, Skrrt: 30, Sett: 70, Panzer: 90, Grudge: 110, Glutt: 120, Galvic: 125 };
const CAMP_W = new Set(['lightning_strike', 'pebble_toss', 'boulder', 'cave_in', 'spider_web', 'quake_stomp', 'stalactite_rain', 'call_to_arms', 'charge', 'word_of_power', 'disease', 'gargoyle_gaze', 'magma_maw', 'meteor']), MINION_STARS = 75;
const CHAR_NAMES = ['Diggler', 'Skrrt', 'Glutt', 'Grudge', 'Sett', 'Swoop', 'Panzer', 'Galvic', 'Pinch', 'Switch', 'Wick', 'Latch', 'Morbid'];
const CSOON = new Set(['Pinch', 'Switch', 'Wick', 'Latch', 'Morbid']); /* 2026-12-23 imps: locked for every account ('soon' in CHARS) until won on the Fortune Wheel */
const campMax = p => { let m = 0; for (const k in (p.camp && p.camp.done) || {}) m = Math.max(m, +k); return m; };
const campStars = p => { let n = 0; const s = (p.camp && p.camp.st) || {}; for (let l = 1; l <= 25; l++) n += Math.min(3, s[l] | 0); return n; }; /* Minion: all 3 stars on every first-zone level (1-25) */
const campOk = (p, lv) => Number.isInteger(lv) && (lv > 1000 ? !!(SEC_P[lv - 1000] && (p.all || (p.camp && p.camp.sf && p.camp.sf[lv - 1000]))) : lv >= 1 && lv <= CAMP_ONLINE_MAX && (p.all || lv <= campMax(p) + 1));
const cleared = (p, lv) => !!(p.camp && p.camp.done && p.camp.done[lv] !== undefined);
const WNEW = new Set(['foam_blast','ice_lance','chain_lightning','black_ice','storm_totem','static_dash','thunder_hammer','plague_cloud','wrecking_ball','chain_ball','echo_bomb','spike_wave','bone_boomerang','fireball_volley','frost_nova','drill_charge','reverse_polarity','magma_geyser','bomb_magnet','monster_magnet','spring_pad','mirror_shard','hellfire_ring','mirror_image','sticky_fingers','swap','trigger','cling','raise']); /* 2026-12-18 and 2026-12-22 weapons: coming soon for every account */
function weaponLock(p, k) { /* a reason string when a new account may not unlock, buy or equip this weapon yet */
  if (p.won && p.won[k]) return ''; /* won on the Fortune Wheel or with a challenge */
  if (!p.all && wheelKs.has(k) && (WNEW.has(k) || p.newc) && !(k == 'lava_trap' && p.lt15)) { const t0 = ITEM.get(k); return ((t0 && t0.n) || k) + ' is locked: win it on the Fortune Wheel' + (chalOf(k) ? ' or with the ' + chalOf(k).n + ' challenge.' : '.'); }
  if ((WNEW.has(k) || p.newc) && !p.all && (WIMP.some(q => q.b == k) || chalOf(k))) { const t0 = ITEM.get(k), q = WIMP.find(q => q.b == k); return ((t0 && t0.n) || k) + ' is locked: ' + (q ? 'win ' + q.n + ' on the Fortune Wheel.' : 'finish tiers of the ' + chalOf(k).n + ' challenge.'); }
  if (SEC_W[k] && WNEW.has(k) && !p.all) { const t0 = ITEM.get(k); return p.sunl && p.sunl[k] ? '' : ((t0 && t0.n) || k) + ' is locked: find and beat ' + SEC_W[k] + '-Secret.'; } /* newer weapons a secret level unlocks: locked for older accounts too */
  if (WNEW.has(k) && !p.all) { const t0 = ITEM.get(k); return ((t0 && t0.n) || k) + ' is coming soon.'; } /* a tester code (all) opens the coming-soon weapons too */
  if (!p.newc || p.all) return ''; const t = ITEM.get(k); if (!t || (t.t != 'main' && t.t != 'sec')) return '';
  if (k == 'minion') return campStars(p) < MINION_STARS ? (t.n || k) + ' is locked: get all 3 stars on every Dirt Caves level (1-25).' : '';
  if (CUNL_W[k] && !cleared(p, CUNL_W[k])) return (t.n || k) + ' is locked: clear campaign level ' + CUNL_W[k] + '.';
  if (SEC_W[k]) return p.sunl && p.sunl[k] ? '' : (t.n || k) + ' is locked: find and beat ' + SEC_W[k] + '-Secret.';
  if (k == 'lava_trap' && p.lt15) return ''; /* cleared level 15 back when it gave Lava Trap: keeps it */
  if (!CAMP_W.has(k)) return (t.n || k) + ' is coming soon.';
  return ''; }
/* Bomb Belt: which bombs an account has, from its PUBLIC matches (bst: p played, s survived, w won). Keep in step with BOMBT in index.html */
const BOMBN = { fire: null, poison: ['s', 1, 'survive 1 public match'], lightning: ['p', 5, 'play 5 public matches'], frost: ['w', 5, 'win 5 public matches'], napalm: ['soon', 1, 'coming soon'] }; /* 'soon' is never counted: only a tester code opens it */
const bombOpen = (p, k) => Object.hasOwn(BOMBN, k) && (!BOMBN[k] || !!p.all || ((p.bst && p.bst[BOMBN[k][0]]) | 0) >= BOMBN[k][1]);
/* ---- CHALLENGES AND THE FORTUNE WHEEL (2026-12-22) ----
   econ.json carries the lists (CHAL, CHR_R, WHEEL, WPOOL and WIMP in index.html). bst counts what an account did in PUBLIC matches; chc[id] = tiers already claimed;
   tk = wheel tokens (challenges, campaign stars and the daily gift, never sold); cpt = level points won; won[k] = weapons and gear won, won['imp:Name'] = imps won. The server counts, pays and picks every prize. */
const CHAL = ECON.chal || [], CHR_R = ECON.chr || { t: [], p: [], g: 0, own: 0 }, WHEEL = ECON.wheel || [], WPOOL = ECON.wpool || {}, WIMP = ECON.wimp || [];
const BST = ['p', 's', 'w', 'e', 'k', 'h', 'b', 'ep', 'el', 'ef', 'fz', 't', 'tm', 'tp', 't2', 'ti', 'td', 'tl'], wheelKs = new Set([].concat(...Object.values(WPOOL))), wonKs = new Set([...wheelKs, ...CHAL.flatMap(c => [c.r1, c.r3, c.r4]).filter(k => ITEM.has(k)), ...WIMP.flatMap(q => ['imp:' + q.n, q.b])]);
const chalOf = k => CHAL.find(c => c.r1 == k || c.r3 == k || c.r4 == k), chRw = (c, i) => [c.r1, null, c.r3, c.r4][i] || null; /* the extra reward of tier i (from 0) */
/* one public match counted: r.pl played, r.sv survived, r.wn won, r.t a Team Deathmatch win, r.ch what the imp did (e escaped with the gold, k knock-outs, h hearts, b with bombs, ep/el/ef by element, fz hit by frost; Battle Ground only: tm played, tp with poison, t2 two within 10 s, ti in their lair, td in your own, tl won with 3 or more lives) */
function matchStat(id, r) { const p = profile(id), b = p.bst; if (r.pl) b.p++; if (r.sv) b.s++; if (r.wn) b.w++; if (r.wn && r.t) b.t++; if (r.pl && r.t) b.tm++;
  if (r.pl && r.ch && typeof r.ch == 'object') { const c = r.ch; if (c.e) b.e++; if (c.fz && r.sv) b.fz++; if (c.tl && r.t && r.wn) b.tl++; for (const k of ['k', 'h', 'b', 'ep', 'el', 'ef', ...(r.t ? ['tp', 't2', 'ti', 'td'] : [])]) b[k] += int(c[k], 0, 60, 0); }
  if (r.pl || r.sv || r.wn) saveProfile(id, p); return p; }
const chalVal = (p, c) => c.s == 'el3' ? Math.min(p.bst.ep, p.bst.el, p.bst.ef) : p.bst[c.s] | 0;
const ownsK = (p, k) => { const t = ITEM.get(k); return isWeapon(t) ? !weaponLock(p, k) : !!(p.all || (p.won && p.won[k])); };
function giveK(p, k) { p.won = p.won || {}; p.won[k] = 1; if ((p.cap[k] || 0) < 0) delete p.cap[k]; } /* a weapon that is won is unlocked for free: no gold unlock fee */
/* 1 wheel token for every STAR_TK gold stars earned in the campaign (the user's rule, 2026-12-26; the blue stars of secret levels do not count). sct = tokens already claimed */
const STAR_TK = (ECON.startk | 0) || 15, goldStars = p => { let n = 0; const s = (p.camp && p.camp.st) || {}; for (const l in s) n += Math.min(3, s[l] | 0); return n; };
function starClaim(id) {
  const p = profile(id), n = Math.floor(goldStars(p) / STAR_TK) - p.sct; if (n < 1) return { err: 'No star token to claim yet: you get one for every ' + STAR_TK + ' gold stars in the campaign.' };
  p.sct += n; p.tk += n; saveProfile(id, p); return { p: profile(id), msg: 'Star Collector: ' + n + ' token' + (n > 1 ? 's' : '') + ' for the Fortune Wheel!' };
}
/* claim the next finished tier of a challenge */
function claim(id, cid) {
  if (cid === 'stars') return starClaim(id);
  const c = CHAL.find(x => x.id === cid); if (!c) return { err: 'Unknown challenge.' }; const p = profile(id), n = p.chc[c.id] | 0;
  if (n >= c.g.length) return { err: 'You have finished this challenge.' }; if (chalVal(p, c) < c.g[n]) return { err: 'This tier is not finished yet.' };
  let tk = CHR_R.t[n] | 0; const pt = CHR_R.p[n] | 0, got = [], k = chRw(c, n); let gold = 0;
  if (k == 'gold') gold = CHR_R.g; else if (k && ITEM.has(k)) { if (ownsK(p, k)) tk += CHR_R.own; else { giveK(p, k); got.push((ITEM.get(k).n || k) + ' unlocked'); } }
  if (gold) { p.w = Math.min(MAX_CASH, p.w + gold); got.push('$' + gold.toLocaleString('en-US')); } if (pt) { p.cpt += pt; got.push(pt + ' level point' + (pt > 1 ? 's' : '')); }
  p.tk += tk; got.unshift(tk + ' token' + (tk > 1 ? 's' : '')); p.chc[c.id] = n + 1; saveProfile(id, p);
  return { p: profile(id), msg: c.n + ' tier ' + (n + 1) + ': ' + got.join(', ') + '!' };
}
/* the daily gift: 1 wheel token a day. The day changes at midnight Mountain Time on the SERVER's clock (the user's rule, 2026-12-22): nothing the player's device says is used.
   mtDay: that day as a running number; dg = the last day claimed. */
const MT = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', year: 'numeric', month: 'numeric', day: 'numeric' });
function mtDay(now) { const o = {}; for (const x of MT.formatToParts(now || Date.now())) o[x.type] = +x.value; return Math.floor(Date.UTC(o.year, o.month - 1, o.day) / 864e5); }
function daily(id, now) {
  const p = profile(id), day = mtDay(now);
  if (day <= p.dg) return { err: 'You already claimed today\'s token. Come back tomorrow!' };
  p.dg = day; p.tk++; saveProfile(id, p); return { p: profile(id), msg: 'Daily gift: 1 token for the Fortune Wheel! Come back tomorrow for another.' };
}
/* THE GAUNTLET, the weekly challenge (levels 901 and up in index.html, ten a week). gw on a profile: w = the week it belongs to, l = the next level (1-10, 11 = all beaten), h = lives left,
   t = the token of level 5 was paid, u = the unlock that was won ('tk' = 3 tokens, for an account that has them all). The week starts on Monday 00:00 Mountain Time, on the SERVER's clock.
   A life is taken when a level STARTS and given back when it is won, so leaving costs one too. Out of lives: back to level 1, or to 6 once the checkpoint (level 5) is beaten. */
/* GW_SET: which package of ten levels is open. 1 = 901-910 (stored), 2 = 911-920. A run belongs to its package (s): opening another one starts everybody at its first level, the week's token and unlock are still paid once */
const GW_LIVES = 5, GW_CHECK = 5, GW_N = 10, GW_SET = 2, GW_BASE = 890 + 10 * GW_SET;
const gwWeek = now => Math.floor((mtDay(now) - 4) / 7); /* day 4 of the running number was a Monday */
/* the week's unlock: the Fortune Wheel's own list, one after the other in a mixed order, so every item comes round */
function gwPrize(w) { const l = [...wheelKs].filter(k => ITEM.has(k)), n = l.length; if (!n) return null; let s = 7; const gcd = (a, b) => b ? gcd(b, a % b) : a; while (gcd(s, n) > 1) s++; return l[(w * s) % n]; }
const gwClean = g => g && typeof g == 'object' ? { w: int(g.w, 0, 1e6, 0), l: int(g.l, 1, GW_N + 1, 1), h: int(g.h, 0, GW_LIVES, 0), t: g.t ? 1 : 0, s: int(g.s, 1, 99, 1), u: g.u && (g.u === 'tk' || ITEM.has(g.u)) ? String(g.u) : '' } : null;
/* this week's state, with a used-up run started again */
function gwNow(p, now) { const w = gwWeek(now); let g = p.gw; if (!g || g.w !== w) g = { w, l: 1, h: GW_LIVES, t: 0, s: GW_SET, u: '' }; if ((g.s || 1) !== GW_SET) g = { w, l: 1, h: GW_LIVES, t: g.t, s: GW_SET, u: g.u }; if (g.h <= 0 && g.l <= GW_N) { g.l = g.l > GW_CHECK ? GW_CHECK + 1 : 1; g.h = GW_LIVES; } return g; }
function gwInfo(id, now) { const p = profile(id), w = gwWeek(now), k = gwPrize(w); return { w, k, own: k && ownsK(p, k) ? 1 : 0, b: GW_BASE + 1 }; }
/* the level this account may play now (900 + 1..10), or a reason why not */
function gwNext(id, now) { const g = gwNow(profile(id), now); return g.l > GW_N ? { err: 'You have beaten the Gauntlet this week. A new one opens on Monday.' } : { lv: GW_BASE + g.l }; }
function gwBegin(id, lv, now) { const p = profile(id), g = gwNow(p, now); if (GW_BASE + g.l === lv) g.h--; p.gw = g; saveProfile(id, p); return profile(id); }
/* the server's own fault (a restart, an engine that stopped): the life comes back */
function gwRefund(id) { const p = profile(id); if (p.gw) { p.gw.h = Math.min(GW_LIVES, p.gw.h + 1); saveProfile(id, p); } return p; }
function gwWin(id, lv) {
  const p = profile(id), g = p.gw; if (!g || GW_BASE + g.l !== lv) return { p }; let msg = '';
  g.l++; g.h = Math.min(GW_LIVES, g.h + 1);
  if (lv === GW_BASE + GW_CHECK) { if (!g.t) { g.t = 1; p.tk++; msg = 'Gauntlet level 5: 1 token for the Fortune Wheel!'; } }
  if (g.l > GW_N && !g.u) { let k = gwPrize(g.w); if (!k || ownsK(p, k)) { const l = [...wheelKs].filter(x => ITEM.has(x) && !ownsK(p, x)); k = l.length ? l[crypto.randomInt(l.length)] : null; }
    if (k) { giveK(p, k); g.u = k; msg = 'You beat the Gauntlet! ' + (ITEM.get(k).n || k) + ' unlocked!'; } else { g.u = 'tk'; p.tk += 3; msg = 'You beat the Gauntlet! You own every unlock, so here are 3 tokens.'; } }
  saveProfile(id, p); return { p: profile(id), msg };
}
/* one spin: takes a token, picks a slice by its weight, then evenly from what the account does not have in it; an empty slice pays gold */
function spin(id) {
  const p = profile(id); if (!WHEEL.length) return { err: 'The Fortune Wheel is closed right now.' }; if (p.tk < 1) return { err: 'You need a token to spin. Finish challenges or claim your daily gift to get them.' };
  let r = crypto.randomInt(WHEEL.reduce((a, s) => a + s[1], 0)), i = 0; while (r >= WHEEL[i][1]) r -= WHEEL[i++][1];
  const s = WHEEL[i][0], o = { i, s }; p.tk--;
  if (s == 'gold' || s == 'gold2') o.gold = s == 'gold' ? 1000 : 2500; else if (s == 'pt') { p.cpt++; o.pt = 1; }
  else if (s == 'imp') { const l = WIMP.filter(q => !p.all && !p.won['imp:' + q.n]); if (l.length) { const q = l[crypto.randomInt(l.length)]; o.k = 'imp:' + q.n; p.won[o.k] = 1; giveK(p, q.b); } else { o.gold = 2500; o.full = 1; } }
  else if (s == 'skin') { /* evenly from the skins the account does not have yet, for the imps it owns; tokens only when it has every skin of all of them */ const l = [...SKIN.values()].filter(q => !skinOwn(p, q.k) && !impLock(p, CHAR_NAMES.indexOf(q.i))); if (l.length) { const q = l[crypto.randomInt(l.length)]; p.skn[q.k] = 1; o.k = 'skin:' + q.k; } else { o.tk = ECON.wsktk || 2; p.tk += o.tk; o.full = 1; } }
  else { const l = (WPOOL[s] || []).filter(k => ITEM.has(k) && !ownsK(p, k)); if (l.length) { o.k = l[crypto.randomInt(l.length)]; giveK(p, o.k); } else { o.gold = 2500; o.full = 1; } }
  if (o.gold) p.w = Math.min(MAX_CASH, p.w + o.gold); saveProfile(id, p); o.p = profile(id); return o;
}
function impLock(p, ch) { if (p.all) return ''; if (CSOON.has(CHAR_NAMES[ch])) return p.won && p.won['imp:' + CHAR_NAMES[ch]] ? '' : CHAR_NAMES[ch] + ' is locked: win this imp on the Fortune Wheel.'; if (!p.newc) return ''; const n = CHAR_NAMES[ch], lv = CUNL_C[n]; return lv && !cleared(p, lv) ? n + ' is locked: clear campaign level ' + lv + '.' : ''; }
function cleanCamp(c) { const o = campFresh(); if (!c || typeof c != 'object') return o;
  for (let lv = 1; lv <= 125; lv++) {
    if (c.done && c.done[lv] !== undefined) o.done[lv] = int(c.done[lv], 0, 1e6, 0);
    if (c.st && c.st[lv]) o.st[lv] = int(c.st[lv], 1, 3, 1);
    if (c.got && Array.isArray(c.got[lv])) { const g = c.got[lv].filter(s => typeof s == 'string' && /^\d{1,3},\d{1,3}$/.test(s)).slice(0, 300); if (g.length) o.got[lv] = Array.from(new Set(g)); }
    if (c.paid1 && c.paid1[lv]) o.paid1[lv] = 1; }
  for (const n in SEC_P) { if (c.sf && c.sf[n]) o.sf[n] = 1; if (c.sd && c.sd[n]) o.sd[n] = 1; }
  if (c.lair) o.lair = 1; return o; }
/* cosmetics (for show only): bought with gold, one worn per imp. The list comes from LOOKS in index.html; k = the imp's name and the look's number */
const SKIN = new Map((ECON.skins || []).map(s => [s.k, s])), skinOwn = (p, k) => SKIN.has(k) && !!(p.all || (p.skn && p.skn[k]));
function buySkin(id, k) {
  const t = SKIN.get(k); if (!t) return { err: 'Unknown skin.' }; const p = profile(id);
  { const lk = impLock(p, CHAR_NAMES.indexOf(t.i)); if (lk) return { err: lk }; }
  if (skinOwn(p, k)) return { err: 'You already own ' + t.n + '.' }; if (p.w < t.c) return { err: 'Not enough money.' };
  p.w -= t.c; p.skn[k] = 1; p.skw[t.i] = +k.slice(-1); saveProfile(id, p); return { p: profile(id) };
}
const cellOk = c => { const m = /^(-?\d),(-?\d)$/.exec(c); if (!m) return false; const x = +m[1], y = +m[2]; return x >= -2 && x <= 2 && y >= -2 && y <= 2 && (x || y); };
/* Make any profile safe: only known items, counts within caps, valid selections. */
/* the old internal weapon names are renamed to the in-game names; saved profiles are converted when they load */
const RNK = {"big":"cave_in","cluster":"word_of_power","rocket":"boulder","mine":"lava_trap","laser":"lightning_strike","mush":"flesh_mushroom","slug":"cluster_slug","creeper":"silent_creeper","breath":"dragon_breath","plague":"disease","web":"spider_web","stone":"stoneskin","arms":"call_to_arms","armag":"armageddon","drain":"drain_life","sight":"sight_of_evil","spike":"spike_trap","stalac":"stalactite_rain","bone":"bone_spear","gaze":"gargoyle_gaze","fang":"wyrm_fang","egg":"rotten_egg","spore":"fungal_spores","tar":"tar_pit","wail":"banshee_wail","chain":"soul_chain","maw":"magma_maw","bats":"bat_swarm","idol":"cursed_idol","stomp":"quake_stomp","pact":"blood_pact","gloom":"gloom_shroud","spider":"crypt_spider","fatleg":"fat_leg"};
function remapKeys(p) {
  if (!p || typeof p != 'object') return p; const o = Object.assign({}, p);
  for (const f of ['inv', 'cap', 'bp']) if (o[f] && typeof o[f] == 'object') { const r = {}; for (const k of Object.keys(o[f])) r[RNK[k] || k] = o[f][k]; o[f] = r; }
  const sv = s => { if (!s || typeof s != 'object') return s; const r = {}; for (const k of Object.keys(s)) r[k] = RNK[s[k]] || s[k]; return r; };
  if (o.sel) o.sel = sv(o.sel); if (Array.isArray(o.lo)) o.lo = o.lo.map(sv); return o;
}
function clean(p) {
  p = remapKeys(p);
  p = p && typeof p == 'object' ? p : {}; const o = fresh(); o.cap = {}; /* a profile only keeps capacity 0 if it says so itself (nc marks the new-start rules; older rows never had capacity 0 as a start) */
  o.w = int(p.w, 0, MAX_CASH, o.w);
  o.xp = int(p.xp, 0, 1e8, 0);
  o.wl2 = 1; o.hrd = 1; if (p.lt15) o.lt15 = 1; if (p.off) o.off = 1; /* approved for offline test play */
  o.sfp = int(p.sfp, 0, 20, 0); /* extra level points from secret levels */
  o.ppt = int(p.ppt, 0, 100, 0); /* extra level points from promo codes */
  o.cpt = int(p.cpt, 0, 5000, 0); o.tk = int(p.tk, 0, 99999, 0); o.dg = int(p.dg, 0, 1e6, 0); o.sct = int(p.sct, 0, 999, 0); /* level points and wheel tokens from challenges and the Fortune Wheel */
  { const g = gwClean(p.gw); if (g) o.gw = g; }
  o.won = {}; for (const k of wonKs) if (p.won && p.won[k]) o.won[k] = 1; o.chc = {}; for (const c of CHAL) { const n = int(p.chc && p.chc[c.id], 0, c.g.length, 0); if (n) o.chc[c.id] = n; }
  o.fp = p.fp === 0 ? 0 : FREEPTS; /* accounts made after 2026-12-15 have fp 0: no free points. Older rows have no fp and keep their 3 */
  for (const [k, t] of ITEM) if (isWeapon(t)) { const e = int(p.cap && p.cap[k], t.t == 'buff' ? 0 : -1, t.cap - 1, 0); if (e && (e > 0 || p.nc)) o.cap[k] = e; }
  /* a tier 3 weapon added after the account had already claimed tier 3 */ for (const c of CHAL) if (c.r3 && ITEM.has(c.r3) && (o.chc[c.id] | 0) > 2 && !o.won[c.r3]) giveK(o, c.r3);
  for (const [k, t] of ITEM) { const n = int(p.inv && p.inv[k], 0, isWeapon(t) ? 1 + (o.cap[k] || 0) : t.cap, 0); if (n) o.inv[k] = n; }
  o.bp = {}; for (const [k, t] of ITEM) if (isWeapon(t) && p.bp && p.bp[k] && (o.cap[k] || 0) >= 0) o.bp[k] = 1;
  { /* never more points spent than the level has earned: trim upgrades first, then capacity */
    let over = spentOf(o) - (levelOf(o.xp) - 1 + o.fp + o.sfp + o.ppt + o.cpt);
    for (const [k, t] of ITEM) { while (over > 0 && isPtUp(t) && o.inv[k] > 0) { o.inv[k]--; over -= pcost(k); if (!o.inv[k]) delete o.inv[k]; } }
    for (const k in o.bp) { if (over <= 0) break; delete o.bp[k]; over--; o.cap[k] = -1; o.inv[k] = 0; delete o.inv[k]; }
    for (const [k, t] of ITEM) { while (over > 0 && isWeapon(t) && o.cap[k] > 0) { o.cap[k]--; over--; if (!o.cap[k]) delete o.cap[k]; if ((o.inv[k] || 0) > 1 + (o.cap[k] || 0)) o.inv[k] = 1 + (o.cap[k] || 0); } }
  }
  const cs = s => { const r = {}; for (const ty of ['main', 'sec', 'buff']) { const k = s && s[ty]; const it = ITEM.get(k); if (it && it.t == ty) r[ty] = k; } return r; };
  /* three loadout slots; sel is always the active one (kept for everything that only knows about one loadout) */
  o.lc = int(p.lc, 0, 2, 0);
  if (Array.isArray(p.lo)) { o.lo = [0, 1, 2].map(k => cs(p.lo[k])); } else { o.lo = [cs(p.sel), {}, {}]; o.lc = 0; }
  o.sel = o.lo[o.lc];
  /* auto-buy, one switch per loadout: after each match the account refills that loadout's weapons (see autoBuy) */
  o.ab = [0, 1, 2].map(k => Array.isArray(p.ab) && p.ab[k] ? 1 : 0);
  const own = {}; for (const [k, t] of LW) if (t.c > 0 && p.lw && p.lw.own && p.lw.own[k]) own[k] = 1;
  const ls = p.lw && p.lw.sel; o.lw = { own, sel: ls == 'slate' || own[ls] ? ls : 'slate' };
  o.fl = p.fl == null ? null : int(p.fl, 0, 10, null); o.ch = int(p.ch, 0, ECON.chars - 1, 0); o.colr = int(p.colr, 0, ECON.colors - 1, 0);
  if (p.lair && typeof p.lair == 'object') { o.lair = {}; let nt = 0, nw = 0, nm = 0; for (const c of Object.keys(p.lair)) { const t = LAIR.get(p.lair[c]); if (!t || !cellOk(c)) continue; if (t.kind == 'trap' && ++nt > 4) continue; if (t.ward && ++nw > 1) continue; if (isMerc(t.k) && ++nm > MERC_MAX) continue; o.lair[c] = t.k; } }
  o.ksn = {}; if (p.ksn && typeof p.ksn == 'object') for (const k of Object.keys(p.ksn).slice(0, 80)) if (/^[a-z]{2,5}$/.test(k)) o.ksn[k] = 1; /* the enemies this account has been introduced to */
  o.og = int(p.og, 0, 3, 0); /* Haunting Organ range upgrades */
  o.sunl = {}; for (const k of [...Object.keys(SEC_GEAR), ...Object.keys(SEC_W), 'bomb_leash']) if (p.sunl && p.sunl[k]) o.sunl[k] = 1;
  if (o.inv.bomb_leash && !o.sunl.bomb_leash) delete o.inv.bomb_leash; /* Bomb Leash needs its gold unlock */ /* gear unlocked by clearing a secret level */
  o.skn = {}; o.skw = {}; for (const [k, t] of SKIN) { if (p.skn && p.skn[k]) o.skn[k] = 1; const n = +k.slice(-1); if (p.skw && (p.skw[t.i] | 0) === n && skinOwn(p, k)) o.skw[t.i] = n; } /* cosmetics owned and worn */
  { const s = cleanSet(p.set); if (s) o.set = s; } /* the player's own settings, the same on every device */
  o.newc = p.newc ? 1 : 0; if (p.all) o.all = 1; /* everything unlocked (a tester promo code) */ o.camp = cleanCamp(p.camp); for (const k in CUNL_W) if ((o.cap[k] || 0) < 0 && cleared(o, CUNL_W[k])) delete o.cap[k]; if ((o.cap.minion || 0) < 0 && campStars(o) >= MINION_STARS) delete o.cap.minion; /* a weapon earned in the campaign is unlocked for free: no gold unlock fee */
  { const b = (p.bst && typeof p.bst == 'object') ? p.bst : {}; o.bst = {}; for (const k of BST) o.bst[k] = int(b[k], 0, 1e7, 0); o.bm = bombOpen(o, p.bm) ? p.bm : 'fire'; }
  return o;
}
/* one-time move to the XP system: weapons above the new starting capacity of 1 and gold-bought upgrades are refunded in gold */
/* 2026-12-17: level 15 gives Spider Web instead of Lava Trap (now coming soon). Accounts that had cleared 15 before keep Lava Trap (lt15); wl2 marks the check done */
function migrateWl(raw) { if (raw.wl2) return false; raw.wl2 = 1; if (raw.newc && raw.camp && raw.camp.done && raw.camp.done[15] !== undefined) raw.lt15 = 1; return true; }
function migrate(raw) { const a = migrate1(raw), b = migrateNc(raw), c = migrateWl(raw), d = migratePact(raw) | migratePeb(raw), e = migrateHoard(raw); return a || b || c || d || e; }
/* 2026-12-26: the Golden Idol (level 75) and Grudge (level 100) did not drop their gold until this day. Accounts that had already beaten them get it once; hrd marks the check done, so nobody is paid for a win made after it */
const HOARD = { 75: 600, 100: 800 };
function migrateHoard(raw) { if (raw.hrd) return false; raw.hrd = 1; const d = (raw.camp && raw.camp.done) || {}; let n = 0; for (const lv in HOARD) if (d[lv] !== undefined) n += HOARD[lv]; if (n) raw.w = int((+raw.w || 0) + n, 0, MAX_CASH, 0); return true; }
/* 2026-12-22: Blood Pact never uses up its charge, so only 1 can be carried: extras already bought are refunded at their price (spent capacity points come back by themselves) */
/* 2026-12-29: Pebble Toss has one level now (its charges are found in the match): extras already bought are refunded at their price, and spent capacity points come back by themselves */
function migratePeb(raw) { const t = ITEM.get('pebble_toss'), n = int(raw.inv && raw.inv.pebble_toss, 0, 999, 0); if (!t || t.cap !== 1 || n <= 1) return false; raw.w = int((+raw.w || 0) + (n - 1) * t.c, 0, MAX_CASH, 0); raw.inv.pebble_toss = 1; return true; }
function migratePact(raw) { const t = ITEM.get('blood_pact'), n = int(raw.inv && raw.inv.blood_pact, 0, 999, 0); if (!t || t.cap !== 1 || n <= 1) return false; raw.w = int((+raw.w || 0) + (n - 1) * t.c, 0, MAX_CASH, 0); raw.inv.blood_pact = 1; return true; }
/* one-time move to the new-start rules (nc): every primary and secondary weapon goes to capacity 0. Each unit of capacity taken is refunded $250 in cash,
   and anything held of those weapons is refunded at its price. Capacity points that were spent come back as free points by themselves. */
function migrateNc(raw) {
  if (raw.nc) return false;
  let refund = 0, taken = 0; raw.inv = raw.inv || {}; raw.cap = raw.cap || {};
  for (const [k, t] of ITEM) if (t.t == 'main' || t.t == 'sec') {
    taken += 1 + Math.max(0, int(raw.cap[k], -1, 99, 0)); /* a stored -1 is a capacity the earlier bug had already zeroed: it was 1 */
    const n = int(raw.inv[k], 0, 999, 0); if (n > 0) { refund += n * t.c; delete raw.inv[k]; }
    raw.cap[k] = -1;
  }
  refund += taken * 250; raw.bp = {}; raw.nc = 1;
  raw.w = int((+raw.w || 0) + refund, 0, MAX_CASH, 0); return true;
}
function migrate1(raw) {
  if (raw.v === 2) return false;
  let refund = 0; raw.inv = raw.inv || {};
  for (const [k, t] of ITEM) { const n = int(raw.inv[k], 0, 999, 0); if (isWeapon(t) && n > 1) { refund += (n - 1) * t.c; raw.inv[k] = 1; } else if (isPtUp(t) && n > 0) { refund += n * t.c; delete raw.inv[k]; } }
  raw.w = int((+raw.w || 0) + refund, 0, MAX_CASH, 0); raw.v = 2; raw.xp = raw.xp || 0; raw.cap = raw.cap || {}; return true;
}
const profile = id => { const r = q.pGet.get(id); try { const raw = remapKeys(JSON.parse(r.json)); const m = migrate(raw) || r.json.indexOf('"rocket"') >= 0 || r.json.indexOf('"fatleg"') >= 0; const p = clean(raw); if (m) q.pSet.run(id, JSON.stringify(p), Date.now()); return p; } catch (e) { return fresh(); } };
const saveProfile = (id, p) => q.pSet.run(id, JSON.stringify(clean(p)), Date.now());
const NAME_RE = /^[A-Za-z0-9_-]{3,16}$/;
const BAD = /(fuck|shit|cunt|nigg|fagg|rape|nazi|hitler)/i;
/* offline test play (?nogate=1): the owner's account, and accounts the owner approved with admin.js offline <name> on */
const offlineOk = who => /^fattoe$/i.test(who.name) || !!profile(who.id).off;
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
/* ---- promo codes (giveaways) ----
   Made with admin.js (promo add CODE gold=5000 points=1 tokens=5 uses=100 days=14). Each account can redeem a code once.
   Codes are matched without case or spaces. Too many wrong tries in a row lock redeeming for a while, so codes cannot be guessed. */
const promoNorm = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24);
const PROMO_TRY = new Map(); /* acct -> { n, t } wrong tries */
function promoRedeem(id, raw) {
  const code = promoNorm(raw); if (code.length < 3) return { err: 'Type a promo code.' };
  const tr = PROMO_TRY.get(id), now = Date.now();
  if (tr && tr.n >= 8 && now - tr.t < 15 * 60e3) return { err: 'Too many wrong codes. Try again in a few minutes.' };
  promoSweep(); const pr = q.prGet.get(code), bad = msg => { const o = PROMO_TRY.get(id); PROMO_TRY.set(id, { n: (o && now - o.t < 15 * 60e3 ? o.n : 0) + 1, t: now }); return { err: msg }; };
  if (!pr || pr.off) return bad('That code does not exist.');
  if (pr.expires && now > pr.expires) return { err: 'That code has expired.' };
  if (pr.uses_max && pr.uses >= pr.uses_max) return { err: 'That code has been used up.' };
  if (q.prUsed.get(code, id)) return { err: 'You have already used this code.' };
  PROMO_TRY.delete(id);
  const p = profile(id); p.w = int((p.w || 0) + (pr.gold | 0), 0, MAX_CASH, p.w); p.ppt = int((p.ppt | 0) + (pr.pts | 0), 0, 100, 0); p.tk = int((p.tk | 0) + (pr.tk | 0), 0, 99999, 0);
  if (pr.unlock) { /* everything: every weapon at capacity 1 or more (the coming-soon ones too), every imp, all secret gear, Bomb Leash, Minion, every level */
    p.all = 1; for (const [k, t] of ITEM) if (isWeapon(t) && (p.cap[k] || 0) < 0) delete p.cap[k];
    p.sunl = p.sunl || {}; for (const k of [...Object.keys(SEC_GEAR), ...Object.keys(SEC_W), 'bomb_leash']) p.sunl[k] = 1;
    p.camp = p.camp || {}; p.camp.sf = p.camp.sf || {}; for (const n in SEC_P) p.camp.sf[n] = 1; }
  q.prMark.run(code, id, now); q.prUse.run(code); saveProfile(id, p);
  const got = [pr.unlock ? 'EVERYTHING unlocked' : '', pr.gold ? '$' + pr.gold : '', pr.pts ? pr.pts + ' level point' + (pr.pts > 1 ? 's' : '') : '', pr.tk ? pr.tk + ' wheel token' + (pr.tk > 1 ? 's' : '') : ''].filter(Boolean).join(' and ');
  return { p: profile(id), msg: 'Code redeemed! You got ' + (got || 'nothing (an empty code)') + '.' };
}
/* a code made with kill=1 is deleted once it ends and its name goes on a list that can never be added again: no way to turn it back on */
function promoSweep() { for (const r of q.prEnded.all(Date.now())) { q.prKill.run(r.code, Date.now()); q.prDel.run(r.code); } }
setInterval(() => { try { promoSweep(); } catch (e) {} }, 60e3).unref();
function promoAdd(raw, gold, pts, uses, days, note, unlock, kill, tk) {
  promoSweep(); const code = promoNorm(raw); if (code.length < 3) return 'The code needs 3 or more letters or digits.';
  if (q.prDead.get(code)) return 'That code was closed forever and cannot be used again.';
  if (q.prGet.get(code)) return 'That code already exists.';
  if (kill && !(days > 0)) return 'A code that closes forever needs an end (hours= or days=).';
  q.prIns.run(code, int(gold, 0, 1e6, 0), int(pts, 0, 20, 0), int(uses, 0, 1e6, 0), days > 0 ? Date.now() + days * 864e5 : 0, Date.now(), note || '', unlock ? 1 : 0, kill ? 1 : 0, int(tk, 0, 100, 0));
  return 'added ' + code;
}
function buy(id, k) {
  const t = ITEM.get(k); if (!t) return { err: 'Unknown item.' }; const p = profile(id), have = p.inv[k] || 0;
  if (isPtUp(t)) return { err: 'This upgrade is bought with a level point, not gold.' };
  { const lk = weaponLock(p, k); if (lk) return { err: lk }; }
  if (have >= (isWeapon(t) ? 1 + (p.cap[k] || 0) : t.cap)) return { err: isWeapon(t) ? 'You are carrying your full capacity of this weapon. Spend a level point to raise it.' : 'You already own the most you can carry.' };
  if (p.w < t.c) return { err: 'Not enough money.' };
  p.w -= t.c; p.inv[k] = have + 1; saveProfile(id, p); return { p };
}
/* weapons are not sold one by one (2026-12-22): taking a capacity point back refunds the charge that no longer fits, and Reset Skills refunds everything, both at the full price */
const goldW = t => isWeapon(t) && t.t != 'buff' && t.t != 'base' && t.c > 0;
function redeemAll(id) {
  const p = profile(id); let pts = 0, gold = 0;
  for (const [k, t] of ITEM) { if (!isWeapon(t)) continue; if ((p.cap[k] || 0) > 0) { pts += p.cap[k]; delete p.cap[k]; } if (goldW(t) && (p.inv[k] || 0) > 0) { gold += p.inv[k] * t.c; delete p.inv[k]; } }
  if (!pts && !gold) return { err: 'You have no weapon points or weapons to reset.' };
  p.w = Math.min(MAX_CASH, p.w + gold); saveProfile(id, p);
  return { p: profile(id), msg: 'Skills reset: ' + [pts ? pts + ' level point' + (pts > 1 ? 's' : '') : '', gold ? '$' + gold.toLocaleString('en-US') : ''].filter(Boolean).join(' and ') + ' back!' };
}
function sell(id, k) { /* the shield: selling gives back 75% of the price */
  const t = ITEM.get(k); if (!t || isPtUp(t) || isWeapon(t) || !(t.c > 0)) return { err: 'That cannot be sold.' };
  const p = profile(id), have = p.inv[k] || 0; if (have < 1) return { err: 'You have none to sell.' };
  p.w = Math.min(MAX_CASH, p.w + Math.floor(t.c * 0.75)); if (have == 1) delete p.inv[k]; else p.inv[k] = have - 1; saveProfile(id, p); return { p };
}
function buyLw(id, k) {
  const t = LW.get(k); if (!t) return { err: 'Unknown style.' }; const p = profile(id);
  if (t.c > 0 && !p.lw.own[k]) { if (p.w < t.c) return { err: 'Not enough money.' }; p.w -= t.c; p.lw.own[k] = 1; }
  p.lw.sel = k; saveProfile(id, p); return { p };
}
/* the settings of an account (keys, controller, volume, view): only known names, numbers in range and short key codes get through, so the copy stays small */
function cleanSet(s) {
  if (!s || typeof s != 'object' || Array.isArray(s)) return null;
  const num = (v, a, b) => typeof v == 'number' && isFinite(v) ? Math.min(b, Math.max(a, Math.round(v * 1000) / 1000)) : undefined;
  const pick = (x, spec) => { const o = {}; if (x && typeof x == 'object') for (const k in spec) { const v = num(x[k], spec[k][0], spec[k][1]); if (v !== undefined) o[k] = v; } return o; };
  const names = (x, n, ok) => { const o = {}; if (x && typeof x == 'object' && !Array.isArray(x)) for (const k of Object.keys(x).slice(0, n)) if (/^[a-z][a-z0-9]{0,7}$/.test(k) && ok(x[k])) o[k] = x[k]; return o; };
  const btn = v => Number.isInteger(v) && v >= -1 && v < 40, code = v => typeof v == 'string' && /^[A-Za-z0-9]{0,24}$/.test(v) && !/^N\d/.test(v);
  const dev = x => { const o = pick(x, { zoom: [.2, 2], tz: [.5, 2], lh: [0, 1], touch: [0, 1] }); if (x && ['fit', 'fill', 'std'].includes(x.mode)) o.mode = x.mode; return o; };
  const o = { vol: pick(s.vol, { m: [0, 1], mu: [0, 2], fx: [0, 1.5], am: [0, 2] }), view: pick(s.view, { oct: [0, 1], lwwalk: [0, 1], tips: [0, 1], nomus: [0, 1], pxh: [0, 1], pxs: [0, 1], pxv: [0, 9], pxc: [0, 100], pxa: [0, 100], mate: [0, 20] }) };
  if (s.pad && typeof s.pad == 'object') { o.pad = pick(s.pad, { on: [0, 1], dz: [0, 1], sens: [0, 4], vib: [0, 1], inv: [0, 1], v: [0, 99] }); o.pad.map = names(s.pad.map, 24, btn); if (s.pad.own) o.pad.own = names(s.pad.own, 24, btn); }
  if (Array.isArray(s.keys)) o.keys = s.keys.slice(0, 2).map(k => names(k, 32, code));
  for (const k of ['p', 'd']) if (s[k] && typeof s[k] == 'object') o[k] = dev(s[k]);
  return o;
}
function setSettings(id, s) { const c = cleanSet(s); if (!c) return; const p = profile(id); if (JSON.stringify(p.set) === JSON.stringify(c)) return; p.set = c; saveProfile(id, p); }
/* an enemy was introduced to this player: never again */
function met(id, k) { if (!/^[a-z]{2,5}$/.test(k)) return; const p = profile(id); if (p.ksn[k]) return; p.ksn[k] = 1; saveProfile(id, p); }
function setLook(id, m) {
  const p = profile(id);
  if (m.ch != null && +m.ch !== p.ch) { const lk = impLock(p, int(m.ch, 0, ECON.chars - 1, 0)); if (lk) return { err: lk }; }
  if (m.sel && typeof m.sel == 'object') for (const ty in m.sel) { const lk = weaponLock(p, String(m.sel[ty])); if (lk) return { err: lk }; }
  if (m.bm != null && !bombOpen(p, String(m.bm))) { const q = Object.hasOwn(BOMBN, String(m.bm)) && BOMBN[m.bm]; return { err: q ? 'That bomb is locked: ' + q[2] + '.' : 'Unknown bomb.' }; }
  if (m.skw && typeof m.skw == 'object') { const i = String(m.skw.i), n = int(m.skw.n, 0, 3, 0); if (!CHAR_NAMES.includes(i)) return { err: 'Unknown imp.' }; if (n && !skinOwn(p, i + n)) return { err: 'You do not own that skin.' }; if (n) p.skw[i] = n; else delete p.skw[i]; }
  const lc = m.lc != null ? int(m.lc, 0, 2, p.lc) : p.lc, lo = p.lo.map(x => Object.assign({}, x)); lo[lc] = Object.assign({}, lo[lc], m.sel || {});
  const ab = (p.ab || [0, 0, 0]).slice(); if (m.ab && typeof m.ab == 'object') ab[int(m.ab.i, 0, 2, 0)] = m.ab.v ? 1 : 0;
  const n = clean(Object.assign({}, p, { lo, lc, ab, bm: m.bm != null ? String(m.bm) : p.bm, sel: lo[lc], ch: m.ch != null ? m.ch : p.ch, colr: m.colr != null ? m.colr : p.colr, fl: m.fl !== undefined ? m.fl : p.fl, lw: m.lwsel ? { own: p.lw.own, sel: m.lwsel } : p.lw }));
  saveProfile(id, n); return { p: n };
}
/* the Equipment tab's slots: one item worn in each, two rings. Points already in more than one (from before the slots) stay until the player swaps. */
const SLOTS = { armour: ['iron_hide', 'ember_plate', 'toxin_mail', 'frost_guard', 'storm_cloak', 'stone_shell'], gloves: ['spiked_knuckles', 'miners_mitts', 'bombers_gloves', 'stone_fists', 'fire_gauntlets', 'pitcher_gloves'], boots: ['lava_boots', 'mole_boots', 'water_walkers', 'sand_striders', 'spring_boots', 'spike_treads', 'sprint_boots', 'bowling_boots'], rings: ['ring_mending', 'ring_blast', 'ring_vampire', 'ring_echoes', 'ring_miser', 'ring_lair'] };
/* gear won on the Fortune Wheel or with a challenge (or, for the ones in SEC_GEAR, in a secret level): no points can go into it before that */
const FUTURE_GEAR = new Set(['frost_guard', 'ring_blast', 'ring_vampire', 'ring_echoes', 'ring_miser', 'ring_lair', 'miners_mitts', 'bombers_gloves', 'stone_fists', 'fire_gauntlets', 'water_walkers', 'sand_striders', 'spring_boots', 'spike_treads', 'sprint_boots', 'pitcher_gloves', 'bowling_boots']);
/* Bomb Leash unlock window: keep in step with LEASH_END/LEASH_C in index.html */
const LEASH_END = 1797906714421, LEASH_C = 5000;
function alloc(id, ty, k, d) {
  const t = ITEM.get(k); if (!t) return { err: 'Unknown item.' }; const p = profile(id); d = d > 0 ? 1 : -1; let msg;
  const avail = levelOf(p.xp) - 1 + p.fp + (p.sfp | 0) + (p.ppt | 0) + (p.cpt | 0) - spentOf(p);
  if (ty == 'cap') {
    if (!isWeapon(t)) return { err: 'That has no capacity to raise.' }; const cur = p.cap[k] || 0;
    if (d > 0) { const lk = weaponLock(p, k); if (lk) return { err: lk }; }
    if (d > 0 && cur < 0) { const uc = unlockCost(k); if (p.w < uc) return { err: 'Unlocking ' + (t.n || 'this weapon') + ' costs $' + uc + '.' }; p.w -= uc; delete p.cap[k]; } /* capacity 0 to 1 is bought with gold */
    else if (d > 0) { if (avail < 1) return { err: 'No level points left.' }; if (1 + cur >= t.cap) return { err: 'Already at the highest capacity.' }; p.cap[k] = cur + 1; }
    else if (cur == 0) { return { err: 'A weapon you have unlocked cannot go back to capacity 0.' }; }
    else { if (cur < 1) return { err: 'Nothing to take back.' }; if (goldW(t) && (p.inv[k] || 0) > cur) { const n = p.inv[k] - cur; msg = 'Refunded: 1 level point and $' + (n * t.c).toLocaleString('en-US'); p.w = Math.min(MAX_CASH, p.w + n * t.c); p.inv[k] = cur; } if (cur == 1) delete p.cap[k]; else p.cap[k] = cur - 1; }
  } else if (ty == 'up') {
    if (!isPtUp(t)) return { err: 'That upgrade is bought with gold.' }; const cur = p.inv[k] || 0;
    if (d > 0 && SEC_GEAR[k] && !secGearOwn(p, k)) return { err: (t.n || k) + ' is locked: ' + secGearMsg(k) };
    if (d > 0 && k == 'bomb_leash' && !(p.sunl && p.sunl.bomb_leash)) { /* $5000 unlock, only until LEASH_END; then locked until further notice */
      if (Date.now() >= LEASH_END) return { err: 'Bomb Leash is locked until further notice.' };
      if (avail < pcost(k)) return { err: 'Bomb Leash needs ' + pcost(k) + ' level points.' };
      if (p.w < LEASH_C) return { err: 'Unlocking Bomb Leash costs $' + LEASH_C + '.' };
      p.w -= LEASH_C; p.sunl = p.sunl || {}; p.sunl.bomb_leash = 1; }
    if (d > 0 && FUTURE_GEAR.has(k) && !SEC_GEAR[k] && !ownsK(p, k)) return { err: (t.n || k) + ' is locked: win it on the Fortune Wheel' + (chalOf(k) ? ' or with the ' + chalOf(k).n + ' challenge.' : '.') };
    if (d > 0) { if (avail < (FREE1.has(k) && !cur ? 0 : pcost(k))) return { err: 'Not enough level points (needs ' + pcost(k) + ').' }; if (cur >= t.cap) return { err: 'Already at the maximum.' };
      { const sl = Object.keys(SLOTS).find(x => SLOTS[x].includes(k)); if (!cur && sl && SLOTS[sl].filter(r => (p.inv[r] || 0) > 0).length >= (sl == 'rings' ? 2 : 1)) return { err: sl == 'rings' ? 'You wear two rings. Swap one in its ring slot.' : 'Your ' + sl + ' slot is taken. Tap the slot to swap.' }; } p.inv[k] = cur + 1; }
    else { if (cur < 1) return { err: 'Nothing to take back.' }; if (cur == 1) delete p.inv[k]; else p.inv[k] = cur - 1; }
  } else return { err: 'Unknown action.' };
  saveProfile(id, p); return { p, msg };
}
/* Haunting Organ: each upgrade reaches 1 more tile past the lair walls, 3 at most; $20,000, then double each time */
function orgUp(id) {
  const p = profile(id), lv = p.og | 0; if (lv >= 3) return { err: 'The Haunting Organ already reaches as far as it can.' };
  const c = 20000 * Math.pow(2, lv); if (p.w < c) return { err: 'The next Haunting Organ upgrade costs $' + c + '.' };
  p.w -= c; p.og = lv + 1; saveProfile(id, p); return { p };
}
/* Mercenary Post ($10,000 each, two at most): merc_b, merc_m and merc_n are the same post with a different mercenary, so switching one costs nothing */
function lairPut(id, cell, k) {
  if (!cellOk(cell)) return { err: 'That tile is not part of your lair.' };
  const p = profile(id), lay = p.lair, cur = lay[cell], cost = x => (LAIR.get(x) || { c: 0 }).c;
  if (k === 'erase') { if (!cur) return { err: 'Nothing to remove there.' }; p.w += cost(cur); delete lay[cell]; saveProfile(id, p); return { p }; }
  const t = LAIR.get(k); if (!t) return { err: 'Unknown trap.' }; if (cur === k) return { err: 'It is already there.' };
  let rm = null, extra = 0; if (t.ward) for (const c in lay) if (c !== cell && LAIR.get(lay[c]).ward) { rm = c; extra = cost(lay[c]); }
  if (k === 'armoury' && Object.keys(lay).some(c => c !== cell && lay[c] === 'armoury')) return { err: 'Only one Armoury fits in a lair.' };
  if (k === 'powder' && Object.keys(lay).some(c => c !== cell && lay[c] === 'powder')) return { err: 'Only one Powder Chamber fits in a lair.' };
  if (k === 'organ' && Object.keys(lay).some(c => c !== cell && lay[c] === 'organ')) return { err: 'Only one Haunting Organ fits in a lair.' };
  if (isMerc(k) && Object.keys(lay).filter(c => c !== cell && isMerc(lay[c])).length >= MERC_MAX) return { err: 'Only two Mercenary Posts fit in a lair.' };
  const nT = Object.values(lay).filter(v => LAIR.get(v).kind == 'trap').length, wasT = cur && LAIR.get(cur).kind == 'trap';
  if (t.kind == 'trap' && !wasT && nT >= 4) return { err: 'A lair holds at most 4 traps.' };
  const refund = cur ? cost(cur) : 0; if (p.w + refund + extra < t.c) return { err: 'Not enough money.' };
  p.w += refund + extra - t.c; lay[cell] = k; if (rm) delete lay[rm]; saveProfile(id, p); return { p };
}
/* ---- results of a match the server ran ---- */
/* buy the weapons of every loadout whose auto-buy switch is on, up to the capacity your level points allow, while the gold lasts (the loadout in use first) */
function autoBuy(p) {
  if (!Array.isArray(p.ab) || !Array.isArray(p.lo)) return null; let n = 0, c = 0;
  for (const li of [p.lc | 0, 0, 1, 2].filter((v, i, a) => a.indexOf(v) === i)) {
    if (!p.ab[li]) continue; const lo = p.lo[li] || {};
    for (const ty of ['main', 'sec']) {
      const k = lo[ty], t = ITEM.get(k); if (!t || !isWeapon(t) || isPtUp(t) || !(t.c > 0) || weaponLock(p, k)) continue;
      const cap = 1 + (p.cap[k] || 0); while ((p.inv[k] || 0) < cap && p.w >= t.c) { p.w -= t.c; p.inv[k] = (p.inv[k] || 0) + 1; n++; c += t.c; }
    }
  }
  return n ? { n, c } : null;
}
/* inv0: the inventory the match started with. With it, only what the match used comes off, so anything bought in the room's lobby
   (or a profile the match engine had from earlier) is kept; without it (an older engine) inv replaces the inventory as before */
function applyResult(id, earn, inv, xp, inv0) {
  const p = profile(id); earn = int(earn, -MAX_EARN, MAX_EARN, 0);
  if (inv0 && typeof inv0 == 'object' && inv && typeof inv == 'object') { const d = {}; for (const k of new Set(Object.keys(p.inv).concat(Object.keys(inv), Object.keys(inv0)))) { const v = (p.inv[k] || 0) + ((+inv[k] || 0) - (+inv0[k] || 0)); if (v > 0) d[k] = v; } inv = d; }
  p.w = Math.max(0, Math.min(MAX_CASH, p.w + earn)); const n = clean(Object.assign({}, p, { inv })); for (const [k, t] of ITEM) if (isPtUp(t)) { if (p.inv[k]) n.inv[k] = p.inv[k]; else delete n.inv[k]; } p.inv = n.inv; p.xp = Math.min(1e8, p.xp + xpGain(xp));
  const ab = autoBuy(p); saveProfile(id, p);
  q.stat.run(Math.max(0, earn), id); const r = profile(id); if (ab) r.abuy = ab; return r;
}
/* ---- result of a campaign level the server ran: the room's game page worked out the pay with the account's own record (no double dipping) ---- */
function applyCamp(id, lv, r) {
  const p = profile(id); if (!campOk(p, lv) || !r || !r.won) return p;
  if (lv > 1000) { const n = lv - 1000, c = p.camp; if (!c.sd[n]) { c.sd[n] = 1; const rw = SEC_P[n]; if (rw == 'fp') p.sfp = (p.sfp | 0) + 1; else { p.sunl = p.sunl || {}; p.sunl[rw] = 1; } } saveProfile(id, p); return profile(id); }
  if (r.sf && +r.sf === lv && SEC_P[lv]) p.camp.sf[lv] = 1; /* left through the hidden exit: the secret level is found */
  const c = p.camp, st0 = c.st[lv] | 0; c.done[lv] = Math.max(c.done[lv] || 0, int(r.cash, 0, 1e6, 0));
  if (st0 < 3) p.xp = Math.min(1e8, p.xp + xpGain(r.xp)); /* campaign kills count as XP until the level has 3 stars */ c.st[lv] = Math.max(c.st[lv] || 0, int(r.stars, 1, 3, 1));
  const first = c.done[lv] === undefined || !c.paid1[lv];
  c.got[lv] = Array.from(new Set((c.got[lv] || []).concat(Array.isArray(r.got) ? r.got : []))); c.paid1[lv] = 1; if (lv == 3) c.lair = 1;
  /* the first clear of level 4 puts Pebble Toss in Loadout 1's primary; level 15 puts Lava Trap in its secondary */
  if (first && (lv == 1 || lv == 15) && Array.isArray(p.lo) && p.lo[0]) { p.lo[0] = Object.assign({}, p.lo[0], lv == 1 ? { main: 'pebble_toss' } : { sec: 'spider_web' }); if ((p.lc | 0) == 0) p.sel = p.lo[0]; }
  const paid = int(r.paid, 0, MAX_EARN, 0); p.w = Math.min(MAX_CASH, p.w + paid); saveProfile(id, p); q.stat.run(paid, id); return profile(id);
}
/* ---- a weekly leaderboard prize (weekly.js): gold and/or XP added straight to the account ---- */
function grantPrize(id, gold, xp) {
  const p = profile(id); p.w = Math.min(MAX_CASH, p.w + int(gold, 0, 1e6, 0)); p.xp = Math.min(1e8, p.xp + int(xp, 0, 1e6, 0)); saveProfile(id, p); return p;
}
/* ---- Team Deathmatch wagers (2026-12-20): up to $5000 is taken when the match starts and held; the winning team gets 2x back ---- */
const WAGER_MAX = 5000;
function wagerTake(id, amt) { const p = profile(id), a = Math.max(0, Math.min(WAGER_MAX, int(amt, 0, WAGER_MAX, 0), Math.floor(p.w))); if (!a) return { a: 0, p }; p.w -= a; saveProfile(id, p); return { a, p: profile(id) }; }
function wagerGive(id, amt) { const p = profile(id); p.w = Math.min(MAX_CASH, p.w + int(amt, 0, 2 * WAGER_MAX, 0)); saveProfile(id, p); return profile(id); }
const nameOf = id => { const r = q.byId.get(id); return r ? r.name : '?'; };
setInterval(() => { try { q.sOld.run(Date.now() - SESSION_DAYS * 864e5); } catch (e) {} }, 6 * 3600e3).unref();
module.exports = { met, setSettings, offlineOk, weaponLock, gwWeek, gwInfo, gwNext, gwBegin, gwRefund, gwWin, daily, mtDay, redeemAll, matchStat, claim, spin, promoRedeem, promoAdd, promoNorm, promoSweep, WAGER_MAX, wagerTake, wagerGive, orgUp, grantPrize, nameOf, campOk, applyCamp, CAMP_ONLINE_MAX, register, login, newToken, resume, logout, profile, saveProfile, buy, sell, buyLw, buySkin, setLook, lairPut, applyResult, alloc, levelOf, xpCum, xpGain, clean, db, q, scrypt, DATA_DIR, fresh };
