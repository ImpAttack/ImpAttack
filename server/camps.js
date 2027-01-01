/* The public Imp Camps: caves full of players, run by the server itself. No host and no match engine: a camp only knows who is in it, how they look and where they stand,
   and tells everybody ten times a second. Each player's own page walks its own imp. Nothing can be won, lost or bought through a camp (the shop messages go to the lobby as always), so there is nothing to cheat for.
   Every camp runs in a thread of its own. A camp that has not been heard from for STALL ms counts as frozen: it is thrown away and started again, and its imps are moved to another camp that works
   (the ones that do not fit wait in the fresh one). The page watches too: when it hears nothing it asks for another camp by itself (ctl 'cj' with not: number).
   Number of camps: env CAMPS (2). Room in each: env CAMP_MAX (24; the page has places for 32, so moved imps fit above the limit).
   page -> server  {ctl:'cj',not?} come in   {ctl:'cp',x,y,f,g} I am here, facing f,g   {ctl:'ca'} I slapped   {ctl:'ce',k} an emote (0-4)   {ctl:'cl'} I leave
   server -> page  {ctl:'cin',c,id,x,y,l:[who...],mv?} you are in   {ctl:'cnew',w:who} came in or looks different   {ctl:'cs',p:[[id,x,y,f,g]],a:[id],e:[[id,k]],o:[id gone]} what happened (empty: only a sign of life)   {ctl:'cfull'}
   who: {id,n,ch,colr,sk,x,y,f,g} */
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const TICK = 100, BEAT = 1000, HOLD = 32;
const HOME = [[19, 15], [25, 15], [18, 17], [26, 17], [19, 19], [25, 19], [21, 20], [23, 20], [20, 14], [24, 14], [17, 16], [27, 16], [17, 18], [27, 18], [20, 20], [24, 20]];

if (!isMainThread) {
  /* ---------- one camp ---------- */
  const who = new Map(); let mv = new Set(), act = [], emo = new Map(), out = [], beat = 0, spot = workerData.c * 3;
  const num = (v, a, b) => { v = +v; return v >= a && v <= b ? Math.round(v * 100) / 100 : null; }, all = o => parentPort.postMessage({ s: JSON.stringify(o) });
  parentPort.on('message', m => {
    if (m.freeze) for (;;); /* tests only (main refuses it otherwise) */
    if (m.t === 'in') {
      const h = HOME[spot++ % HOME.length], w = Object.assign({ x: h[0], y: h[1], f: 0, g: 1 }, m.at || {}, m.w);
      all({ ctl: 'cnew', w }); who.set(w.id, w); parentPort.postMessage({ to: w.id, s: JSON.stringify({ ctl: 'cin', c: workerData.c, id: w.id, x: w.x, y: w.y, l: [...who.values()].filter(q => q !== w), mv: m.mv }) });
    } else if (m.t === 'look') { const w = who.get(m.w.id); if (w) { Object.assign(w, m.w); all({ ctl: 'cnew', w }); } }
    else if (m.t === 'out') { if (who.delete(m.id)) { mv.delete(m.id); out.push(m.id); } }
    else if (m.t === 'at') { const w = who.get(m.id), x = num(m.x, 1, 43), y = num(m.y, 1, 33), f = num(m.f, -1, 1), g = num(m.g, -1, 1); if (w && x !== null && y !== null) { w.x = x; w.y = y; if (f !== null) w.f = f; if (g !== null) w.g = g; mv.add(m.id); } }
    else if (m.t === 'act') { if (who.has(m.id) && !act.includes(m.id)) act.push(m.id); }
    else if (m.t === 'emo') { if (who.has(m.id)) emo.set(m.id, m.k); }
  });
  setInterval(() => {
    const n = Date.now(); if (!mv.size && !act.length && !emo.size && !out.length && n - beat < BEAT) return; beat = n;
    const o = { ctl: 'cs' }; if (mv.size) o.p = [...mv].map(id => { const w = who.get(id); return [id, w.x, w.y, w.f, w.g]; }); if (act.length) o.a = act; if (emo.size) o.e = [...emo]; if (out.length) o.o = out;
    mv = new Set(); act = []; emo = new Map(); out = []; all(o);
  }, TICK);
} else {
  /* ---------- the server's side: which imp is in which camp, and whether every camp is still alive ---------- */
  const N = +process.env.CAMPS || 2, MAX = Math.min(HOLD, +process.env.CAMP_MAX || 24), STALL = +process.env.CAMP_STALL || 4000;
  let LOG = () => {}, look = () => null, next = 1; const camps = [];
  const put = (ws, s) => { try { if (ws.readyState === 1 && ws.bufferedAmount < 262144) ws.send(s); } catch (e) {} };
  function start(i) {
    const c = camps[i] = { n: i + 1, in: new Map(), last: Date.now() + 3000, t0: Date.now(), w: new Worker(__filename, { workerData: { c: i + 1 }, execArgv: [] }) };
    c.w.on('message', m => { if (camps[i] !== c) return; c.last = Math.max(c.last, Date.now()); if (m.to) { const ws = c.in.get(m.to); if (ws) put(ws, m.s); } else for (const ws of c.in.values()) put(ws, m.s); });
    c.w.on('error', e => { LOG('camp', c.n, 'error', e && e.message); fail(c, 'crashed'); }); c.w.on('exit', () => fail(c, 'stopped')); c.w.unref(); return c;
  }
  /* a camp that froze or broke: a fresh one takes its number, and its imps go to a camp that works, to the same spot they stood on */
  function fail(c, why) {
    const i = c.n - 1; if (camps[i] !== c) return; const l = [...c.in.values()]; LOG('camp', c.n, why, '| imps to move:', l.length);
    /* one that breaks right after it opened stays shut for a moment, or it would open and break without end */
    if (Date.now() - c.t0 < 2000) { const z = camps[i] = { n: c.n, in: new Map(), shut: 1, last: Infinity, w: { postMessage() {}, terminate: async () => {} } }; setTimeout(() => { if (camps[i] === z) start(i); }, 2000).unref(); } else start(i); c.w.terminate().catch(() => {});
    for (const ws of l) { const at = ws.camp && ws.camp.at; ws.camp = null; if (ws.readyState === 1) join(ws, c.n, at, 1); }
  }
  setInterval(() => { const n = Date.now(); for (const c of [...camps]) if (n - c.last > STALL) fail(c, 'froze'); }, 500).unref();
  /* the fullest camp that has room, so that players meet; "not" is only used when no other one has any */
  function pick(not) { const r = camps.filter(c => !c.shut && c.in.size < MAX).sort((a, b) => b.in.size - a.in.size || a.n - b.n); return r.find(c => c.n !== not) || r[0] || (not ? camps.find(c => !c.shut && c.in.size < HOLD) : null); }
  function join(ws, not, at, mv) {
    if (!ws.acct) return; leave(ws); const c = pick(+not || 0); if (!c) { put(ws, '{"ctl":"cfull"}'); return; }
    const id = next++, w = look(ws); if (!w) return; w.id = id; ws.camp = { c, id, at }; c.in.set(id, ws); c.w.postMessage({ t: 'in', w, at, mv }); LOG('camp', c.n, 'account', ws.acct.id, mv ? 'moved here' : 'came in', c.in.size);
  }
  function leave(ws) { const q = ws.camp; if (!q) return; ws.camp = null; if (q.c.in.delete(q.id)) q.c.w.postMessage({ t: 'out', id: q.id }); }
  module.exports = {
    init(o) { LOG = o.LOG || LOG; look = o.look; for (let i = 0; i < N; i++) start(i); },
    join, leave, count: () => camps.map(c => c.in.size),
    /* the account changed: its imp may look different now */
    changed(ws) { const q = ws.camp, w = q && look(ws); if (!w) return; w.id = q.id; const k = JSON.stringify(w); if (k !== q.k) { q.k = k; q.c.w.postMessage({ t: 'look', w }); } },
    /* true: the message was for the camps */
    msg(ws, m) {
      if (m.ctl === 'cj') { if (!ws.room) join(ws, m.not); return true; } if (m.ctl === 'cl') { leave(ws); return true; } const q = ws.camp;
      if (m.ctl === 'cp') { if (q) { const x = +m.x, y = +m.y; if (x >= 1 && x <= 43 && y >= 1 && y <= 33) q.at = { x, y }; q.c.w.postMessage({ t: 'at', id: q.id, x: m.x, y: m.y, f: m.f, g: m.g }); } return true; }
      if (m.ctl === 'ca') { if (q) q.c.w.postMessage({ t: 'act', id: q.id }); return true; }
      if (m.ctl === 'ce') { const n = Date.now(); if (q && Number.isInteger(m.k) && m.k >= 0 && m.k < 5 && !(n - q.em < 300)) { q.em = n; q.c.w.postMessage({ t: 'emo', id: q.id, k: m.k }); } return true; } return false;
    },
    freeze(n) { if (process.env.CAMP_TEST) camps[n - 1].w.postMessage({ freeze: 1 }); }
  };
}
