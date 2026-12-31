/* Weekly public-room leaderboard (2026-12-16).
   Two boards, each the best single-match results from public rooms this week, one entry per account (its best match):
   gold extracted (the gold banked and taken home from one match) and kills (imps, creatures, humans and knights in one match).
   The week ends at Monday 00:00 in Edmonton (America/Edmonton, so it follows daylight saving time). Then 1st place on the gold
   board gets PRIZE_GOLD gold and 1st place on the kills board gets PRIZE_XP XP, and both boards start again.
   Kept in DATA_DIR/weekly.json; a reset that was due while the server was down is paid when it starts. */
const fs = require('fs'), path = require('path');
const TZ = 'America/Edmonton', PRIZE_GOLD = 10000, PRIZE_XP = 1000, SHOW = 5, KEEP = 20;
const FILE = () => path.join(process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, 'data'), 'weekly.json');
const fmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short' });
/* wall-clock parts in Edmonton for a moment */
function parts(ms) { const o = {}; for (const p of fmt.formatToParts(new Date(ms))) o[p.type] = p.value; return { y: +o.year, mo: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second, wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday) }; }
/* how far Edmonton's clock is ahead of UTC at a moment (negative: behind) */
function offset(ms) { const p = parts(ms); return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000; }
/* the next Monday 00:00 Edmonton time strictly after ms */
function nextReset(ms) {
  if (+process.env.WEEK_TEST_MS) return ms + +process.env.WEEK_TEST_MS; /* local testing only: a short "week" */
  const p = parts(ms), days = ((1 - p.wd + 7) % 7) || 7; /* Monday -> next Monday */
  const wall = Date.UTC(p.y, p.mo - 1, p.d + days, 0, 0, 0);
  let t = wall - offset(ms); t = wall - offset(t); return t;
}
let B = null;
/* all: the all-time record for each board, one holder each (it never resets); last: last week's winners (their imps wear an aura until the next winners) */
function blank(now) { return { ends: nextReset(now), gold: [], kills: [], last: B && B.last || null, all: B && B.all || { gold: null, kills: null } }; }
function load() { try { B = JSON.parse(fs.readFileSync(FILE(), 'utf8')); if (!B || !B.ends || !Array.isArray(B.gold) || !Array.isArray(B.kills)) throw 0; if (!B.all) B.all = { gold: null, kills: null }; } catch (e) { B = null; B = blank(Date.now()); save(); } }
function save() { const f = FILE(), tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(B)); fs.renameSync(tmp, f); }
function put(list, id, n, v, now, b) {
  v = Math.floor(+v); if (!(v > 0)) return false;
  const e = list.find(x => x.id === id);
  if (e) { if (v <= e.v) return false; e.v = v; e.t = now; e.n = n; e.b = b; } else list.push({ id, n, v, t: now, b });
  list.sort((a, b) => b.v - a.v || a.t - b.t); list.length = Math.min(list.length, KEEP); return list.some(x => x.id === id);
}
/* one player's result from one public match; true when a board changed */
function record(id, name, gold, kills, bio) {
  if (!B) load(); const now = Date.now(); if (now >= B.ends) return false; /* the reset is about to run: it belongs to next week */
  bio = bio == 'k' || bio == 'd' || bio == 'l' ? bio : 'c';
  const a = put(B.gold, id, name, gold, now, bio), b = put(B.kills, id, name, kills, now, bio);
  /* all-time records: only beaten by a higher number */
  let c = false; for (const [k, v] of [['gold', Math.floor(+gold)], ['kills', Math.floor(+kills)]]) if (v > 0 && (!B.all[k] || v > B.all[k].v)) { B.all[k] = { id, n: name, v, b: bio, t: now }; c = true; }
  if (a || b || c) save(); return a || b || c;
}
/* what the clients see */
function view() {
  if (!B) load(); const row = x => x ? { n: x.n, v: x.v, b: x.b || 'c' } : null, L = B.last;
  const last = L ? { ends: L.ends, gold: L.gold ? Object.assign(row(L.gold), { won: PRIZE_GOLD }) : null, kills: L.kills ? Object.assign(row(L.kills), { won: PRIZE_XP }) : null } : null;
  /* aura: last week's winners; crown: the all-time record holders (names, for drawing over their imps) */
  const aura = [L && L.gold && L.gold.n, L && L.kills && L.kills.n].filter(Boolean), crown = [B.all.gold && B.all.gold.n, B.all.kills && B.all.kills.n].filter(Boolean);
  return { ctl: 'lb', left: Math.max(0, B.ends - Date.now()), gold: B.gold.slice(0, SHOW).map(row), kills: B.kills.slice(0, SHOW).map(row), last, all: { gold: row(B.all.gold), kills: row(B.all.kills) }, aura, crown, prize: { gold: PRIZE_GOLD, xp: PRIZE_XP } };
}
/* run often: when the week is over, start a new one and pay the winners. pay(id, gold, xp, why) does the paying.
   The new week is saved before anyone is paid, so a crash can never pay the same week twice. */
function tick(pay) {
  if (!B) load(); const now = Date.now(); if (now < B.ends) return false;
  const g = B.gold[0], k = B.kills[0];
  /* a board with no entries this week keeps its winner: the aura stays until a new winner takes it */
  const P = B.last || {}; B.last = { ends: B.ends, gold: g ? { n: g.n, v: g.v, b: g.b } : P.gold || null, kills: k ? { n: k.n, v: k.v, b: k.b } : P.kills || null };
  B.ends = nextReset(now); B.gold = []; B.kills = []; save();
  if (g) try { pay(g.id, PRIZE_GOLD, 0, 'You were 1st for gold extracted this week (' + g.v + ' gold in one match)! You won ' + PRIZE_GOLD + ' gold.'); } catch (e) {}
  if (k) try { pay(k.id, 0, PRIZE_XP, 'You were 1st for kills this week (' + k.v + ' kills in one match)! You won ' + PRIZE_XP + ' XP.'); } catch (e) {}
  return true;
}
module.exports = { record, view, tick, nextReset, parts, PRIZE_GOLD, PRIZE_XP };
