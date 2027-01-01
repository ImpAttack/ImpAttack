/* ======== BONE STICKS CHALLENGES (2026-12-27): Free for All, and Team Deathmatch with challenges of its own (t...). The match waits 8 seconds; in the first 5 an imp's hand holds out seven bones
   and every player draws one (or one is drawn for them); the carving on it tells what their challenge is. Finishing it banks $500 at once;
   in Team Deathmatch the $500 is paid with the match results, win or lose (p.skb), to everybody who did it before being out for good.
   1. Rules and counting: whoever runs the match (this page, the host or the server's engine). A player only hears about their own challenge ({t:'stk'}).
   2. The choosing screen and the progress line: every player's page.
   Bots get none. No challenge is given that the map cannot offer, and no two players get the same one. ======== */
var stkAim = null; /* for the test: whom a Bounty marks */
var STKON = false, stkArm = null, stkHit = null, stkPad = () => { }, stkLit = () => -1, STKC = {};
(function () {
  const WAIT = 8, SHOW = 3, PAY = 500, BONES = 7, off = /[?&]nosticks=1/.test(location.search);
  /* name, what to do, goal, can this map (still) offer it to this imp */
  const others = p => G.ps.filter(q => q !== p && inGame(q)), veins = () => { let n = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (G.grid[y][x] === 6 && !(G.mim && G.mim.has(x + ',' + y))) n++; return n; };
  const lairsLeft = p => others(p).filter(q => !(p.sto || []).includes(q.i)).length + p.hearts.length, realChest = () => (G.tch || []).some(c => !c.mim);
  Object.assign(STKC, {
    bounty: ['Bounty', 'Knock out #', 1, p => others(p).length > 0], treasure: ['Treasure Hunter', 'Pick up $1000 of treasure', 1000, () => true],
    npc: ['NPC Killer', 'Defeat 10 creatures', 10, () => (G.mons || []).filter(m => m.alive).length >= 15], heart: ['Heart Stealer', 'Bring 2 stolen hearts to your lair', 2, (p, n) => lairsLeft(p) >= 2 - n],
    dig: ['Tile Digger', 'Dig out 60 tiles', 60, () => true], gold: ['Gold Digger', 'Dig out 10 gold veins', 10, (p, n, st) => veins() >= (st ? 20 : 10 - n)], chest: ['Chest Finder', 'Open a treasure chest that is not a Mimic', 1, () => realChest()],
    slap: ['Slap Happy', 'Slap other imps 10 times', 10, p => others(p).length > 0], bomb: ['Bomb Expert', 'Knock out 2 imps with bombs', 2, p => others(p).length > 1], pot: ['Hot Potato', 'Hit an imp with a bomb you kicked', 1, p => others(p).length > 0],
    haul: ['Big Haul', 'Bank $800 in one trip', 800, () => true], pay: ['Payback', 'Knock out an imp who knocked you out', 1, p => others(p).length > 0], un: ['Untouchable', 'Last 2 minutes without losing a life, and hit 3 imps', 120, p => others(p).length > 2]
  });
  /* Team Deathmatch: only enemies count. has: the damage types an imp carries (weapons, the Weapons Rack and Table, its bomb; a slap is melee) */
  const foes = p => G.ps.filter(q => q.team !== p.team && inGame(q)), GUARD = 15, EARLY = 120;
  const has = p => { const o = new Set(['melee']), add = k => { const w = WTYPE[k], b = BOMBT[bmOf(p)].wt; for (const t of w == 'mix' ? ['fire', 'poison', 'lightning', 'ice'] : w == 'belt' ? [b] : w ? [w] : []) o.add(t); }; for (const k in p.sel || {}) if (p.sel[k]) add(p.sel[k]); const a = typeof SBA != 'undefined' && SBA[p.i]; if (a) for (const k in a) for (const w of a[k] || []) add(w); o.add(BOMBT[bmOf(p)].wt); return o; };
  const EL = { tfire: 'fire', tbolt: 'lightning', tice: 'ice', tpois: 'poison', trock: 'rock', tmel: 'melee' }, elem = k => p => has(p).has(EL[k]);
  Object.assign(STKC, {
    tfire: ['Firestarter', 'Knock out 3 enemies with fire', 3, elem('tfire'), 1], tbolt: ['Storm Caller', 'Knock out 3 enemies with lightning', 3, elem('tbolt'), 1], tice: ['Cold Blooded', 'Knock out 3 enemies with frost', 3, elem('tice'), 1],
    tpois: ['Plague Doctor', 'Knock out 3 enemies with poison', 3, elem('tpois'), 1], trock: ['Rock Solid', 'Knock out 3 enemies with stone', 3, elem('trock'), 1], tmel: ['Up Close', 'Knock out 3 enemies with slaps or melee hits', 3, elem('tmel'), 1],
    tbomb: ['Bomb Expert', 'Knock out 3 enemies with bombs', 3, () => true, 1], tpot: ['Hot Potato', 'Hit 5 enemies with bombs you kicked', 5, () => true, 1], tmix: ['Mixed Bag', 'Knock out enemies with 3 different damage types', 3, p => has(p).size >= 3, 1],
    trun: ['Hot Streak', 'Get 3 knock-outs without being knocked out', 3, () => true, 1], tpay: ['Payback', 'Knock out 2 enemies who knocked you out', 2, () => true, 1], tbnty: ['Bounty', 'Knock out # twice', 2, p => foes(p).length > 0, 1],
    tguard: ['Bodyguard', 'Knock out 2 enemies who just knocked out a teammate', 2, p => G.ps.some(q => q !== p && q.team === p.team), 1], tfirst: ['First Strike', 'Knock out 2 enemies in the first 2 minutes', 2, () => true, 1]
  });
  /* an enemy was knocked out by p in Team Deathmatch. w: the damage type, b: with a bomb */
  function tdKill(p, v, w, b) { const s = S0(p); if (!s || s.d || p.team === v.team) return; const k = s.k;
    if (EL[k]) { if (w == EL[k]) s.n++; } else if (k == 'tbomb') { if (b) s.n++; } else if (k == 'tmix') { if (w) { s.hs.add(w); s.n = s.hs.size; } } else if (k == 'trun') s.n++; else if (k == 'tpay') { if (s.by.delete(v.i)) s.n++; } else if (k == 'tbnty') { if (v.i === s.t) s.n++; }
    else if (k == 'tguard') { const q = KO.get(v); if (q && q[1] !== p.i && (G.tdmC || 0) - q[0] <= GUARD) { s.n++; KO.delete(v); } } else if (k == 'tfirst' && !s.f) s.n++;
    if (s.n >= STKC[k][2]) win(p, s); }
  let KO = new WeakMap(); /* who knocked out a teammate of the others, and when */
  /* ---------- 1. rules and counting ---------- */
  let SM = new WeakMap(), sent = {}, acc = 0, slow = 0; const L = {}; /* L: what this page shows, by imp */
  stkAim = i => { const s = SM.get(G.ps[i]); return s ? s.t : -1; };
  const run = () => !!(G && G.stkOn && !G.over && !ONM.guest), frozen = () => !!(G && G.stkT > 0), S0 = p => SM.get(p);
  stkArm = function () { if (off || !G || G.camp || G.sbx || G.cine || G.ps.length < 2) return; SM = new WeakMap(); KO = new WeakMap(); sent = {}; for (const k in L) delete L[k]; G.stkOn = 1; G.stkT = WAIT; G.stkB = []; };
  function give(p, st) {
    const used = new Set(G.ps.map(q => S0(q)).filter(Boolean).map(s => s.k)), mine = S0(p), can = Object.keys(STKC).filter(k => !STKC[k][4] === !G.tdm && !used.has(k) && !(mine && mine.was.includes(k)) && STKC[k][3](p, 0, st));
    const k = can[Math.floor(Math.random() * can.length)]; if (!k) return; const s = { k, n: 0, d: 0, was: (mine ? mine.was : []).concat(k), hv: p.hv | 0, bk: p.bk | 0, tch: p.tch | 0, re: mine ? 1 : 0, t: -1, up: 0, f: 0, hs: new Set(), by: new Set() };
    const q = podStat(p); s.b = { mon: q.mon, kb: q.kb, pay: q.pay, st: G.steals.filter(a => a.to === p.i).length }; SM.set(p, s); if (k == 'bounty' || k == 'tbnty') aim(p, s); }
  function aim(p, s) { const o = G.tdm ? foes(p) : others(p); s.t = o.length ? o[Math.floor(Math.random() * o.length)].i : -1; }
  function win(p, s) { if (s.d || p.paidE) return; s.d = 1; s.n = STKC[s.k][2]; if (!G.tdm) p.cash += PAY; p.skb = (p.skb || 0) + PAY; note(p.x, p.y - .6, STKC[s.k][0] + '! +$' + PAY, '#ffd23f'); try { coinSfx(100, p.x, p.y); } catch (e) { } }
  const add = (p, k, n) => { const s = p && S0(p); if (run() && s && s.k == k && !s.d) s.n += n || 1; };
  /* an imp hurt by another imp (called where the damage is done, index.html). f: the blast it came from */
  stkHit = function (by, v, slap, f) { if (!run() || !v || v.i === undefined) return; if (by && by !== v && by.i !== undefined) { if (slap) add(by, 'slap'); const s = S0(by); if (s && s.k == 'un') s.hs.add(v.i); } if (f && f.kq !== undefined && G.ps[f.kq] !== v) potHit(G.ps[f.kq], v); };
  function potHit(p, v) { add(p, 'pot'); const s = p && S0(p); if (run() && s && s.k == 'tpot' && !s.d && v.team !== p.team && ++s.n >= STKC.tpot[2]) win(p, s); }
  { const _h = hit; hit = function (x, y, d, o) { const c = run() && o && G.ps[o.i] === o && G.grid[y] ? G.grid[y][x] : 0, m = c === 6 && G.mim && G.mim.has(x + ',' + y), r = _h.apply(this, arguments); if (c >= 2 && !m && G.grid[y][x] === 0) { add(o, 'dig'); if (c === 6) add(o, 'gold'); } return r; }; }
  { const _k = kill; kill = function (p, by) { const was = run() && p && p.alive && !p.sd, r = _k.apply(this, arguments); if (was && !p.alive) { const s = S0(p); if (s && s.k == 'un') { s.up = 0; s.hs.clear(); } const q = by && by !== p && S0(by); if (q && q.k == 'bounty' && q.t === p.i) add(by, 'bounty'); if (q && q.k == 'un') q.hs.add(p.i);
    if (G.tdm) { if (s && !s.d && s.k == 'trun') s.n = 0; if (by && by !== p && G.ps[by.i] === by && by.team !== p.team) { if (s) s.by.add(by.i); const w = KWT.get(p), t = w && w[1] === G.time ? w[0] == 'blast' ? 'fire' : w[0] : ''; tdKill(by, p, t, KBM.get(p) === G.time); KO.set(by, [G.tdmC || 0, p.i]); } } } return r; }; }
  { const _e = explode; explode = function (b) { const n = G.fl.length, r = _e.apply(this, arguments); if (b.kq !== undefined && run()) for (let i = n; i < G.fl.length; i++) if (G.fl[i].o === b.o) G.fl[i].kq = b.kq; return r; }; }
  { const _b = bombStrike; bombStrike = function (b, nx, ny) { const k = run() && b.kq !== undefined ? G.ps[b.kq] : null, q = k && G.ps.find(v => v.alive && !v.ug && v !== k && v !== b.o && v.x == nx && v.y == ny), r = _b.apply(this, arguments); if (r && q) potHit(k, q); return r; }; }
  function count(dt) {
    slow -= dt; const chk = slow <= 0; if (chk) slow = 1;
    for (const p of G.ps) { const s = S0(p); if (!s || s.d || !inGame(p)) continue; const c = STKC[s.k], q = podStat(p);
      if (s.k == 'treasure') s.n = (p.hv | 0) - s.hv; else if (s.k == 'npc') s.n = q.mon - s.b.mon; else if (s.k == 'bomb') s.n = q.kb - s.b.kb; else if (s.k == 'pay') s.n = q.pay - s.b.pay; else if (s.k == 'chest') s.n = (p.tch | 0) > s.tch ? 1 : 0;
      else if (s.k == 'heart') s.n = G.steals.filter(a => a.to === p.i).length - s.b.st; else if (s.k == 'haul') { const v = (p.bk | 0) - s.bk; s.bk = p.bk | 0; if (v >= c[2]) s.n = v; } else if (s.k == 'un' && p.alive) s.up += dt, s.n = s.up;
      if (s.k == 'tfirst' && G.tdmC > EARLY) s.f = 1; /* too late */
      if ((s.k == 'bounty' || s.k == 'tbnty') && s.n < c[2] && !(G.ps[s.t] && inGame(G.ps[s.t]))) aim(p, s);
      if (s.n >= c[2] && (s.k != 'un' || s.hs.size >= 3)) win(p, s); else if (chk && G.time > 30 && /^(heart|gold|chest)$/.test(s.k) && !c[3](p, s.n)) give(p); }
  }
  const face = p => { const s = S0(p); return s ? { k: s.k, n: Math.floor(Math.min(s.n, STKC[s.k][2])), d: s.d, f: s.f, t: s.t, h: s.hs.size, re: s.re } : null; };
  function tell(dt) { acc += dt; if (acc < .2) return; acc = 0; for (const p of G.ps) { if (!p.human) continue; const f = face(p), j = JSON.stringify(f); if (sent[p.i] === j) continue; const q = ONM.active ? ONL.peers.find(q => q.slot === p.i && q.st == 'open') : null; if (q) { if (f) oSend(q, { t: 'stk', o: f }, true); } else if (!DED && f) L[p.i] = f; sent[p.i] = j; } }
  /* G.stkB: [bone, imp] of every bone a player drew. It goes along with the match, so that bone leaves the hand on every screen. The last bone is never taken: everybody can always draw one */
  function choose(p, b) { if (frozen() && !ONM.guest && p && p.human && !S0(p)) { give(p, 1); acc = 9; const l = G.stkB = G.stkB || []; if (Number.isInteger(b) && b >= 0 && b < BONES && l.length < BONES - 1 && !l.some(q => q[0] === b)) G.stkB = l.concat([[b, p.i]]); } }
  { const _u = update; update = function (dt) {
    if (!G || ONM.guest || !G.stkOn) return _u.apply(this, arguments);
    if (G.stkT > 0) { /* the first tiny step puts the creatures and chests on the map; then everything waits */
      if (!G.stkI) { G.stkI = 1; _u.call(this, .001); return; }
      G.stkT = Math.max(0, G.stkT - dt); if (G.stkT <= SHOW) for (const p of G.ps) choose(p); tell(dt); try { follow(false); } catch (e) { } if (ONM.host) onmHostTick(dt); return; }
    const r = _u.apply(this, arguments); try { if (run()) { count(dt); tell(dt); } } catch (e) { errBanner(e); } return r; }; }
  /* nobody acts while the match waits, whatever the button or the way in */
  for (const n of ['place', 'kick', 'baseUse', 'baseAs', 'cycleBase', 'slot']) { const f = window[n]; if (typeof f == 'function') window[n] = function () { return frozen() ? false : f.apply(this, arguments); }; }
  { const _v = onmVec; onmVec = function () { const v = _v.apply(this, arguments); return frozen() ? Object.assign(v, { x: 0, y: 0, m: 0 }) : v; }; }
  { const _f = onmFromGuest; onmFromGuest = function (p, m) { if (m && m.t == 'stk') { if (G && p.slot != null) choose(G.ps[p.slot], m.b); return true; } if (frozen() && m && (m.t == 'a' || m.t == 'k')) return true; return _f.apply(this, arguments); }; }
  { const _b = buildResults; buildResults = function () { const rs = _b.apply(this, arguments); for (const r of rs.rows || []) { const s = G.ps[r.i] && S0(G.ps[r.i]); if (s) r.stk = [s.k, s.d]; } return rs; }; }
  if (DED) return;

  /* ---------- 2. the choosing screen and the progress line ---------- */
  { const _o = ONL.onmsg; ONL.onmsg = function (p, m) { if (m && m.t == 'start') for (const k in L) delete L[k]; if (m && m.t == 'stk' && m.o && ONM.guest) { L[ONM.me] = m.o; return; } return _o.apply(this, arguments); }; }
  const goalOf = o => STKC[o.k][1].replace('#', o.t >= 0 ? NAMES[o.t] : 'an imp');
  const mmss = n => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
  const prog = o => { const c = STKC[o.k]; if (o.d) return 'Done! +$' + PAY + (G.tdm ? ' at the end' : ''); if (o.f) return 'Too late'; if (o.k == 'tbnty') return (o.t >= 0 ? NAMES[o.t] : '') + ' ' + o.n + ' / 2'; if (o.k == 'un') return mmss(o.n) + ' / 2:00, hits ' + Math.min(3, o.h) + '/3'; if (o.k == 'bounty') return o.t >= 0 ? NAMES[o.t] : ''; if (o.k == 'treasure') return '$' + o.n + ' / $1000'; if (o.k == 'haul') return '$' + Math.min(800, (G.ps[me()] || {}).bag | 0) + ' / $800'; return o.n + ' / ' + c[2]; };
  /* the carving of each challenge: strokes in a box from -1 to 1 */
  const ring = (x, y, r, a = 0, b = 6.29, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; });
  const RUNE = {
    bounty: [ring(0, 0, .62), [[0, -1], [0, -.3]], [[0, .3], [0, 1]], [[-1, 0], [-.3, 0]], [[.3, 0], [1, 0]]], treasure: [[[-.9, -.25], [-.5, -.8], [.5, -.8], [.9, -.25], [0, .9], [-.9, -.25], [.9, -.25]], [[-.35, -.25], [0, .9], [.35, -.25]]],
    npc: [[[-.75, -.8], [-.45, 0], [-.7, .85]], [[-.1, -.9], [.15, 0], [-.1, .95]], [[.55, -.8], [.8, 0], [.5, .85]]], heart: [[[0, .9], [-.85, 0], [-.85, -.45], [-.5, -.75], [-.15, -.65], [0, -.3], [.15, -.65], [.5, -.75], [.85, -.45], [.85, 0], [0, .9]]],
    dig: [[[-.7, .9], [.4, -.5]], ring(-.25, .25, 1.05, -1.75, .2, 12)], gold: [ring(0, 0, .85), [[.35, -.35], [0, -.5], [-.32, -.3], [-.2, -.05], [.22, .08], [.32, .32], [0, .5], [-.35, .35]], [[0, -.68], [0, .68]]],
    chest: [[[-.85, -.1], [-.85, .75], [.85, .75], [.85, -.1], [-.85, -.1], [-.7, -.65], [.7, -.65], [.85, -.1]], [[-.15, -.1], [-.15, .25], [.15, .25], [.15, -.1]]], slap: [[[-.5, -.05], [-.5, .5], [-.2, .9], [.35, .9], [.6, .5], [.6, -.5]], [[-.5, -.6], [-.5, .1]], [[-.12, -.9], [-.12, .05]], [[.25, -.85], [.25, .05]], [[-.5, .4], [-.9, 0]]],
    bomb: [ring(-.1, .25, .62), [[.3, -.25], [.55, -.6], [.8, -.55]], [[.8, -.95], [.8, -.75]], [[.98, -.4], [.9, -.45]]], pot: [ring(.4, .1, .48), [[-.95, -.2], [-.3, -.2]], [[-.8, .15], [-.25, .15]], [[-.95, .5], [-.2, .5]], [[.6, -.35], [.8, -.75]]],
    haul: [[[-.25, -.4], [-.75, .2], [-.7, .75], [-.3, .92], [.3, .92], [.7, .75], [.75, .2], [.25, -.4], [-.25, -.4], [-.45, -.9], [0, -.75], [.45, -.9], [.25, -.4]]], pay: [[[-.9, -.4], [.8, -.4]], [[.45, -.8], [.85, -.4], [.45, 0]], [[.9, .45], [-.8, .45]], [[-.45, .05], [-.85, .45], [-.45, .85]]],
    un: [[[0, -.95], [.75, -.65], [.7, .15], [0, .95], [-.7, .15], [-.75, -.65], [0, -.95]], [[0, -.5], [0, .5]], [[-.35, -.1], [.35, -.1]]],
    tfire: [[[0, -.95], [.25, -.45], [.65, 0], [.6, .55], [.2, .92], [-.3, .92], [-.65, .5], [-.55, 0], [-.3, .15], [0, -.95]], [[0, .15], [.22, .55], [0, .85], [-.2, .55], [0, .15]]], tbolt: [[[.3, -.95], [-.45, .1], [.1, .1], [-.3, .95], [.55, -.2], [0, -.2], [.3, -.95]]],
    tice: [0, 1, 2].map(i => [[Math.sin(i * 1.047) * .9, -Math.cos(i * 1.047) * .9], [-Math.sin(i * 1.047) * .9, Math.cos(i * 1.047) * .9]]).concat([0, 1, 2, 3, 4, 5].map(i => [-.3, 0, .3].map(d => { const a = i * 1.047 + d, r = d ? .82 : .5; return [Math.sin(a) * r, -Math.cos(a) * r]; }))),
    tpois: [ring(0, -.2, .62, 2.5, 6.93), [[-.5, .2], [-.4, .75], [.4, .75], [.5, .2]], ring(-.24, -.18, .14, 0, 6.29, 8), ring(.24, -.18, .14, 0, 6.29, 8), [[-.13, .5], [-.13, .75]], [[.13, .5], [.13, .75]]], trock: [[[-.85, .6], [-.7, -.2], [-.2, -.7], [.45, -.6], [.85, 0], [.7, .65], [-.85, .6]], [[-.2, -.7], [0, -.1], [-.35, .3]], [[0, -.1], [.45, .1]]],
    tmix: [ring(0, -.45, .4), ring(-.45, .4, .4), ring(.45, .4, .4)], trun: [[[-.7, -.3], [0, -.9], [.7, -.3]], [[-.7, .25], [0, -.35], [.7, .25]], [[-.7, .8], [0, .2], [.7, .8]]], tfirst: [[[-.6, -.9], [.6, -.9], [-.6, .9], [.6, .9], [-.6, -.9]], [[-.25, .65], [.25, .65]]] };
  RUNE.tmel = RUNE.slap; RUNE.tbomb = RUNE.bomb; RUNE.tpot = RUNE.pot; RUNE.tpay = RUNE.pay; RUNE.tbnty = RUNE.bounty; RUNE.tguard = RUNE.un;
  const path = (c, k, x, y, s) => { c.beginPath(); for (const l of RUNE[k]) l.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](x + q[0] * s, y + q[1] * s)); };
  /* the hand and its bones: one picture (tools/sticks/hand.js, pack.py). [x, y, width, height in it, left, top in units of the hand], 300 pixels a unit. The bones go between
     back and front: 0 2 4 6 lie behind 1 3 5. Bone i stands on (c * .112, -.2) and leans c * .23, c = i - 3 */
  const PIC = {"back":[0,0,608,997,-0.9967,0.3233],"front":[610,0,594,768,-0.95,0.3233],"face":[1206,0,124,606,-0.2067,1.01],"b3":[1332,0,106,598,-0.1767,1.7467],"loose":[1440,0,106,598,-0.1767,0.9967],"b2":[0,999,227,593,-0.7067,1.7133],"b4":[229,999,227,593,-0.05,1.7133],"b1":[458,999,339,561,-1.21,1.5867],"b5":[799,999,339,561,0.08,1.5867],"b0":[0,1594,437,502,-1.67,1.37],"b6":[439,1594,437,502,0.2133,1.37]}, PU = 300, IMG = new Image(), hand = () => { if (!IMG.src) IMG.src = 'sticks/hand.webp'; }, ready = () => IMG.complete && IMG.naturalWidth > 0, BC = {};
  /* the drawn bone with its carving: a dark groove with light on the edge away from the lamp */
  function carved(k) { if (BC[k]) return BC[k]; const q = PIC.face, a = document.createElement('canvas'), c = a.getContext('2d'); a.width = q[2]; a.height = q[3]; c.drawImage(IMG, q[0], q[1], q[2], q[3], 0, 0, q[2], q[3]); const X = q[2] / 2, Y = q[3] / 2, all = () => { path(c, k, X, Y, 32); c.stroke(); for (const y of [-72, -58, 58, 72]) { c.beginPath(); c.moveTo(X - 25, Y + y + 2); c.lineTo(X + 25, Y + y - 2); c.stroke(); } };
    c.lineCap = c.lineJoin = 'round'; for (const [dx, dy, w, s] of [[1.8, 2, 7, 'rgba(255,244,214,.75)'], [0, 0, 8.5, '#4a2f17'], [-.8, -1, 4, '#24140a']]) { c.save(); c.translate(dx, dy); c.strokeStyle = s; c.lineWidth = w; all(); c.restore(); } return BC[k] = a; }
  const css = document.createElement('style'); css.textContent = '#stk{display:none;position:fixed;inset:0;z-index:8;background:linear-gradient(rgba(6,4,3,.96) 9%,rgba(6,4,3,0) 24%),radial-gradient(ellipse at 50% 55%,rgba(20,13,9,.55),rgba(6,4,3,.86));color:#f0e2c4;font-family:"Trebuchet MS",sans-serif;text-align:center;user-select:none;-webkit-user-select:none;touch-action:manipulation}#stk.on{display:block}#stk canvas{position:absolute;inset:0;width:100%;height:100%;max-width:none;border:0;border-radius:0;box-shadow:none;background:none;margin:0}'
    + '#stkT{position:absolute;left:8px;right:8px;top:calc(var(--st,env(safe-area-inset-top,0px)) + 2.2vh);font-weight:bold;letter-spacing:2px;color:#ffd23f;font-size:clamp(17px,4.6vmin,36px);text-shadow:0 3px 0 #3a1c00,0 0 14px #000}#stkN{position:absolute;left:0;right:0;font-weight:bold;text-shadow:0 2px 3px #000;font-size:clamp(13px,2.9vmin,20px)}#stkN b{display:inline-block;min-width:1.2em;font-size:clamp(26px,7.4vmin,58px);line-height:1;color:#fff;vertical-align:-.14em;text-shadow:0 3px 0 #7a1d10,0 0 16px #000}'
    + '#stk button{position:absolute;background:none!important;border:0!important;box-shadow:none!important;padding:0;margin:0;min-width:0;min-height:0;cursor:var(--cur,pointer);border-radius:14px}#stkG{position:absolute;left:0;right:0;opacity:0;transform:scale(.8);transition:opacity .25s,transform .3s cubic-bezier(.2,1.6,.5,1);text-shadow:0 2px 3px #000}#stkG.on{opacity:1;transform:none}#stkG b{display:block;color:#ffd23f;font-size:clamp(24px,6.4vmin,50px);line-height:1.1}#stkG span{display:block;font-size:clamp(15px,3.5vmin,26px);font-weight:bold;padding:0 12px}#stkG i{display:inline-block;font-style:normal;font-weight:bold;color:#7dffa8;font-size:clamp(17px,3.9vmin,29px)}'
    + '#stkP{display:none;position:fixed;z-index:4;pointer-events:none;align-items:center;gap:6px;padding:3px 9px 3px 5px;background:rgba(24,16,11,.86);border:1px solid #6b5236;border-radius:8px;color:#f0e2c4;font:bold 13px "Trebuchet MS",sans-serif;white-space:nowrap;transform:translateX(-50%)}#stkP.r{transform:none}#stkP canvas{width:20px;height:20px;border:0;border-radius:0;box-shadow:none;background:none;margin:0;max-width:none}#stkP span{color:#ffd23f}#stkP.d{border-color:#7dffa8;box-shadow:0 0 12px rgba(125,255,168,.6)}#stkP.d span{color:#7dffa8}';
  document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'stk'; el.innerHTML = '<canvas></canvas><div id="stkT">BONE STICKS CHALLENGE</div><div id="stkN"></div><div id="stkG" aria-live="polite"></div>' + Array.from({ length: BONES }, (_, i) => '<button data-i="' + i + '" aria-label="Bone ' + (i + 1) + '"></button>').join(''); document.body.appendChild(el);
  const cs = el.querySelector('canvas'), cx = cs.getContext('2d'), tN = el.querySelector('#stkN'), tG = el.querySelector('#stkG'), bs = [...el.querySelectorAll('button')], pl = document.createElement('div'); pl.id = 'stkP'; document.body.appendChild(pl);
  let GLOWI = -1; stkLit = () => GLOWI; /* for the test */
  let O = null, hov = -1, cur = -1, plK = '', dT = 0; const me = () => ONM.guest ? ONM.me : O && O.i !== undefined ? O.i : 0;
  const mineL = () => !G || !G.ps ? [] : ONM.guest ? (G.ps[ONM.me] && G.ps[ONM.me].human ? [ONM.me] : []) : ONM.active ? [0] : G.ps.filter(p => p.human).map(p => p.i);
  /* bones the others drew (yours stays: you are looking at it) */
  const gone = i => !!(O && O.pk !== i && G && (G.stkB || []).some(q => q[0] === i)), freeB = () => Array.from({ length: BONES }, (_, i) => i).filter(i => !gone(i));
  const nextB = (c, d) => { for (let k = 0; k < BONES; k++) { c = (c + d + BONES) % BONES; if (!gone(c)) return c; } return c; };
  function pick(i, auto) { if (!O || O.pk >= 0 || gone(i)) return; O.pk = i; O.t1 = performance.now(); O.x = 0; try { const p = G.ps[me()]; sfx('clack', p.x, p.y, false); } catch (e) { } if (auto) return; if (ONM.guest) { const h = ONL.peers[0]; if (h) oSend(h, { t: 'stk', b: i }, true); } else choose(G.ps[O.i], i); }
  bs.forEach((b, i) => { b.onclick = e => { e.stopPropagation(); pick(i); }; b.onpointerenter = () => { hov = i; }; b.onpointerleave = () => { if (hov == i) hov = -1; }; });
  addEventListener('keydown', e => { if (!STKON || paused || optEl.classList.contains('on') || /^(Escape|KeyM|F\d+)$/.test(e.code)) return; const n = /^(?:Digit|Numpad)([1-7])$/.exec(e.code); e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat || !O || O.pk >= 0) return; if (n) pick(n[1] - 1); else if (/^(ArrowLeft|KeyA|ArrowUp)$/.test(e.code)) cur = cur < 0 ? nextB(-1, 1) : nextB(cur, -1); else if (/^(ArrowRight|KeyD|ArrowDown)$/.test(e.code)) cur = nextB(cur, 1); else if (/^(Enter|Space|NumpadEnter)$/.test(e.code) && cur >= 0) pick(cur); }, true);
  /* a controller: either stick or the D-pad goes from bone to bone, any face button (not B) or trigger draws the lit one. The middle bone is lit from the start */
  let pD = 0, pT = 0;
  stkPad = (bt, edge, ax) => { pnavOff(); if (!O || O.pk >= 0) return; if (PAD.active && (cur < 0 || gone(cur))) cur = gone(3) ? nextB(3, 1) : 3; const s = [ax[0], ax[2], ax[1], ax[3]].map(v => v || 0).reduce((a, v) => Math.abs(v) > Math.abs(a) ? v : a, 0), d = bt[14] || bt[12] ? -1 : bt[15] || bt[13] ? 1 : Math.abs(s) > .5 ? Math.sign(s) : 0, now = performance.now();
    if (d && (d !== pD || now > pT)) { cur = cur < 0 ? 3 : nextB(cur, d); pT = now + (d !== pD ? 320 : 150); padRumble(0, .15, 25); } pD = d; if ([0, 2, 3, 5, 7, 4, 6].some(edge)) pick(cur < 0 ? 3 : cur); };
  const clack = v => { try { const p = G.ps[me()]; sfx('clack', p.x, p.y, v); } catch (e) { } }, ez = u => u < 0 ? 0 : u > 1 ? 1 : 1 - (1 - u) ** 3;
  /* a loose bone, u pixels a unit. k: with this carving; sq: how far it is turned over (1 or -1 flat, 0 on its side) */
  function shaft(k, x, y, a, u, sq, lift, al) { if (!ready()) return; const q = PIC[k ? 'face' : 'loose'], w = q[2] / PU * u * Math.max(.3, Math.abs(sq)), h = q[3] / PU * u; cx.save(); cx.globalAlpha = al * .5 / (1 + lift / 60); cx.translate(x + .05 * u + lift * .35, y + .07 * u + lift * .6); cx.rotate(a); cx.fillStyle = '#000'; cx.beginPath(); cx.ellipse(0, 0, w * .42, h * .48, 0, 0, 7); cx.fill(); cx.restore();
    cx.save(); cx.globalAlpha = al; cx.translate(x, y - lift); cx.rotate(a); if (k) cx.drawImage(carved(k), -w / 2, -h / 2, w, h); else cx.drawImage(IMG, q[0], q[1], q[2], q[3], -w / 2, -h / 2, w, h); cx.restore(); }
  setTimeout(hand, 4000);
  const ang = i => (i - 3) * .23, fit = (w, h) => { const u = Math.min(w * .97 / 3.4, h * .77 / 3.05, 235); return { u, x: w / 2, y: Math.max(h * .2 + u * 2.05, h - u * 2.9) }; };
  const at = (F, i, r) => [F.x + ((i - 3) * .112 + Math.sin(ang(i)) * r) * F.u, F.y + (.2 - Math.cos(ang(i)) * r) * F.u];
  function fist(F, now, dy, skip, hot, pull) {
    if (!ready()) return; const u = F.u, put = (n, x, y) => { const q = PIC[n]; cx.drawImage(IMG, q[0], q[1], q[2], q[3], F.x + (q[4] + x) * u, F.y + (y - q[5]) * u, q[2] / PU * u, q[3] / PU * u); };
    cx.save(); /* the arm is never quite still */ cx.translate(F.x, F.y + dy + 2.5 * u); cx.rotate(Math.sin(now / 1100) * .008); cx.translate(-F.x, -F.y - 2.5 * u); put('back', 0, 0);
    for (const i of [0, 2, 4, 6, 1, 3, 5]) { if (i == skip || gone(i)) continue; const up = O.up[i] = (O.up[i] || 0) + ((hot == i ? .2 : 0) - (O.up[i] || 0)) * .25, d = pull && hot == i ? pull : up;
      /* the lit bone shines along its own outline */ const lit = up > .02 ? Math.min(1, up * 5) : 0, P = () => put('b' + i, Math.sin(ang(i)) * d, -Math.cos(ang(i)) * d);
      if (lit) { cx.save(); cx.shadowColor = 'rgba(255,190,50,' + lit.toFixed(2) + ')'; const r = Math.min(2, devicePixelRatio || 1); for (const b of [.05, .05, .16]) { cx.shadowBlur = b * u * r; P(); } cx.restore(); GLOWI = i; } P(); }
    put('front', 0, 0); cx.restore(); }
  function draw2(now) {
    const w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1); if (cs.width != Math.round(w * d) || cs.height != Math.round(h * d)) { cs.width = Math.round(w * d); cs.height = Math.round(h * d); } cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, w, h);
    const low = h < 480, F = fit(w, h), A = O.t0 || (O.t0 = now), rise = (1 - ez((now - A) / 550)) * h * .8;
    tN.style.top = (low ? h * .115 : h * .085) + 'px'; bs.forEach((b, i) => { b.style.display = O.pk < 0 && !gone(i) ? '' : 'none'; const a = ang(i), [x, y] = at(F, i, 1.45), bw = .5 * F.u, bh = 1.15 * F.u; b.style.left = x - bw / 2 + 'px'; b.style.top = y - bh / 2 + 'px'; b.style.width = bw + 'px'; b.style.height = bh + 'px'; b.style.transform = 'rotate(' + a.toFixed(3) + 'rad)'; });
    { const m = (G.stkB || []).length; if (O.tk !== undefined && m > O.tk && O.pk < 0) clack(false); O.tk = m; if (gone(cur)) cur = -1; if (gone(hov)) hov = -1; }
    if (O.pk < 0) { fist(F, now, rise, -1, PNAV.on && bs.includes(PNAV.el) ? bs.indexOf(PNAV.el) : cur >= 0 ? cur : hov); return; }
    /* the bone is drawn out of the fist, the fist sinks away, and the bone turns over: the carving was on the other side */
    const t = (now - O.t1) / 1000, k = O.o && O.o.k, a0 = ang(O.pk), out = ez(t / .4), U2 = Math.min(h * (low ? .5 : .46) / 2.08, 230), S2 = U2 / 144, cY = low ? h * .5 : h * .44;
    if (!k && t > .42) O.t1 = now - 420; const T = Math.max(0, t - .4), sink = (T / .5) ** 2 * h * .8; if (T <= 0) { fist(F, now, 0, -1, O.pk, .18 + out); return; } if (T < .55) fist(F, now, sink, O.pk, -1);
    const v = Math.min(1, T / .75), e = v * v * (3 - 2 * v), [bx, by] = at(F, O.pk, .95 + .18 + out), turn = e * Math.PI * 3, sq = Math.cos(turn), U3 = F.u + (U2 - F.u) * e;
    if (T > .8) { const g1 = Math.min(1, (T - .8) / .4), R = 250 * S2, g0 = cx.createRadialGradient(w / 2, cY, 0, w / 2, cY, R); g0.addColorStop(0, 'rgba(255,196,80,' + .6 * g1 + ')'); g0.addColorStop(1, 'rgba(255,150,30,0)'); cx.fillStyle = g0; cx.fillRect(w / 2 - R, cY - R, R * 2, R * 2); }
    if (v >= 1 && !O.x) { O.x = 1; clack(true); } shaft(sq < 0 ? k : '', bx + (w / 2 - bx) * e, by + (cY - by) * e, a0 * (1 - e) + .04 * e, U3, sq, Math.sin(v * Math.PI) * 60 * S2, 1);
    if (T > .95) { const p = .6 + .4 * Math.sin(now / 160); cx.save(); cx.translate(w / 2, cY); cx.rotate(.04); cx.strokeStyle = 'rgba(255,214,90,' + (.75 * p).toFixed(3) + ')'; cx.lineWidth = .011 * U2; cx.lineCap = cx.lineJoin = 'round'; cx.shadowColor = '#ffb020'; cx.shadowBlur = 14; path(cx, k, 0, 0, 32 / PU * U2); cx.stroke(); cx.restore(); }
    tG.style.top = (cY + 160 * S2 + (low ? 0 : 10)) + 'px'; if (T > .9 && !O.g) { O.g = 1; tG.innerHTML = '<b></b><span></span><i>+$' + PAY + (G.tdm ? ' at the end' : '') + '</i>'; tG.children[0].textContent = STKC[k][0]; tG.children[1].textContent = goalOf(O.o); tG.classList.add('on'); }
  }
  function line(now) { /* the progress line under the clock */
    const i = G && G.stkOn && !frozen() ? mineL()[0] : undefined, o = i !== undefined ? L[i] : null, menu = !document.getElementById('menu').classList.contains('hide');
    if (!o || menu || G.over || resEl.classList.contains('on') || !(G.ps[i] && inGame(G.ps[i]))) { if (plK) { plK = ''; pl.style.display = 'none'; } return; } if (o.d) { if (!dT) dT = now; if (now - dT > 6000) { pl.style.display = 'none'; plK = '-'; return; } } else dT = 0;
    const r = hudRects()[1], y1 = r[1] + r[3], tb = G.tdm && TDHB, low = tb && y1 + 31 > tb[0]; if (tb) tb[2] = low ? 1 : 0; /* no room between the clock and the team names: under them */ const right = low || r[0] + r[2] / 2 > innerWidth * .7, top = Math.round(low ? tb[1] + 3 : y1 + 2), k = [o.k, prog(o), o.d, right, top, innerWidth].join(); if (k === plK) return; plK = k;
    if (pl.dataset.k !== o.k) { pl.dataset.k = o.k; pl.innerHTML = '<canvas width="40" height="40"></canvas><b></b><span></span>'; const c = pl.firstChild.getContext('2d'); c.strokeStyle = '#ffd98a'; c.lineWidth = 3.4; c.lineCap = c.lineJoin = 'round'; path(c, o.k, 20, 20, 15); c.stroke(); }
    pl.children[1].textContent = STKC[o.k][0]; pl.children[2].textContent = prog(o); pl.className = (right ? 'r' : '') + (o.d ? ' d' : ''); pl.style.display = 'flex'; pl.style.top = top + 'px'; pl.style.left = right ? 'auto' : Math.round(r[0] + r[2] / 2) + 'px'; pl.style.right = right ? '8px' : 'auto'; }
  (function tick(now) { requestAnimationFrame(tick); try {
    const l = frozen() && !G.over ? mineL() : []; if (O && (O.G !== G || !l.length)) { O = null; STKON = false; el.classList.remove('on'); pnavOff(); }
    /* two players on one page choose one after the other */
    if (l.length && (!O || O.g && now - O.t1 > 2300 && l.some(i => !L[i]))) { const i = l.find(i => !L[i]); if (i !== undefined || !O) { O = { G, i: i === undefined ? l[0] : i, pk: -1, x: 0, up: [] }; hand(); cur = -1; tG.classList.remove('on'); el.classList.add('on'); STKON = true; } }
    if (O) { /* the camera tip waits for the match */ if (typeof TP != 'undefined' && TP && TP.hint > now) TP.hint = Math.max(TP.hint, now + 5000); O.o = L[O.i] || null; if (O.o && O.pk < 0) { const l = freeB(); pick(l[Math.floor(Math.random() * l.length)], 1); } const n = Math.ceil(G.stkT), a = Math.ceil(G.stkT - SHOW), who = l.length > 1 ? NAMES[O.i] + ': ' : ''; const s = (O.pk < 0 ? who + 'Pick a bone <b>' + Math.max(1, a) + '</b>' : 'Match starts in <b>' + Math.max(1, n) + '</b>'); if (O.s !== s) { O.s = s; tN.innerHTML = s; } draw2(now); }
    line(now); } catch (e) { errBanner(e); } })(performance.now());
})();
