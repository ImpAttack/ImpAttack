/* ======== THE PODIUM (2026-12-26): how a public match, Free for All or Team Deathmatch, ends. The best imps stand on stone blocks and every imp gets one title
   for something it really did. For show only: no gold, no XP. The match results (the money) follow under it.
   1. Counting: whoever runs the match (this page, the host or the server's engine) counts what each imp does. Kept in a WeakMap, so nothing extra is sent during a match.
   2. Choosing: buildResults adds rs.pod = {top, rest, tie, win, t: {imp: [title, number]}}; it travels with the results to every player.
   3. Showing: showResults (index.html) calls podShow; the money table waits underneath (PODON) until Continue. ======== */
var PODON = false, PODT = {}, podShow = null;
(function () {
  /* ---------- 1. counting ---------- */
  const PM = new WeakMap(), live = () => typeof G !== 'undefined' && G && G.ps && !G.camp && !G.sbx && !G.over && !G.cine;
  const st = p => { let s = PM.get(p); if (!s) PM.set(p, s = { ko: 0, kb: 0, sl: 0, wk: 0, pay: 0, run: 0, best: 0, first: 0, last: 0, ff: 0, dead: 0, self: 0, lava: 0, worm: 0, hole: 0, env: 0, dmg: 0, slap: 0, whiff: 0, kick: 0, bomb: 0, use: 0, mon: 0, dig: 0, bag: 0, walk: 0, still: 0, low: 0, ug: 0, cn: 0, chk: 0, burn: 0, frz: 0, wet: 0, by: null }); return s; };
  window.podStat = st;
  { const _k = kill; kill = function (p, by) {
    const was = live() && p && p.alive && !p.sd, n = was && !by ? G.notes[G.notes.length - 1] : null, r = _k.apply(this, arguments); if (!was || p.alive) return r;
    try {
      const s = st(p); s.dead++; s.run = 0; s.hp = undefined;
      if (by === p) s.self++;
      else if (by && by.i !== undefined && G.ps[by.i] === by) {
        const b = st(by), w = KWT.get(p), wt = w && w[1] === G.time ? w[0] : ''; s.by = by;
        if (G.tdm && by.team === p.team) b.ff++; else { b.ko++; b.run++; b.best = Math.max(b.best, b.run); if (b.by === p) { b.pay++; b.by = null; } if (KBM.get(p) === G.time) b.kb++; else if (wt == 'melee') b.sl++; else b.wk++; if (!G.podF) { G.podF = 1; b.first = 1; } for (const q of G.ps) st(q).last = 0; b.last = 1; }
      } else { const t = n && n.t > 1.3 ? String(n.txt) : ''; if (/^Burned/.test(t)) s.lava++; else if (/Sand Worm/.test(t)) s.worm++; else if (/abyss/.test(t)) s.hole++; else s.env++; }
    } catch (e) { } return r; }; }
  { const _s = slapHit; slapHit = function (p) { const on = live() && p && p.i !== undefined, n = on && G.slaps ? G.slaps[G.slaps.length - 1] : null, r = _s.apply(this, arguments); try { if (on && r && G.slaps) { const l = G.slaps[G.slaps.length - 1]; if (l && l !== n && l.p === p) st(p)[l.hit ? 'slap' : 'whiff']++; } } catch (e) { } return r; }; }
  { const _k = kick; kick = function (p) { const r = _k.apply(this, arguments); if (r && live() && p && p.i !== undefined) st(p).kick++; return r; }; }
  { const _m = monKill; monKill = function (m, by) { const was = m && m.alive, r = _m.apply(this, arguments); if (was && !m.alive && live() && by && G.ps[by.i] === by) st(by).mon++; return r; }; }
  { const _h = hit; hit = function (x, y, d, o, dig) { const c = dig && live() && o && G.ps[o.i] === o && G.grid[y] ? G.grid[y][x] : 0, r = _h.apply(this, arguments); if (c >= 2 && G.grid[y][x] === 0) st(o).dig++; return r; }; }
  const ammo = p => { let n = 0; for (const k in p.ammo || {}) n += p.ammo[k] | 0; return n; };
  function count(dt) {
    for (const p of G.ps) {
      const s = st(p); if (!p.alive) { s.x = undefined; continue; }
      if (s.hp !== undefined && p.hp < s.hp) s.dmg += s.hp - Math.max(0, p.hp); s.hp = p.hp;
      if (s.x !== undefined) { const d = Math.abs(p.x - s.x) + Math.abs(p.y - s.y); if (d && d <= 2) { s.walk += d; s.st = 0; } else if (!d) { s.st = (s.st || 0) + dt; if (s.st > 2) s.still += dt; } } s.x = p.x; s.y = p.y;
      if ((p.bag | 0) > s.bag) s.bag = p.bag | 0; if (p.lb && p.lb !== s.lb) { s.lb = p.lb; s.bomb++; }
      const a = ammo(p); if (s.am !== undefined && a < s.am) s.use += s.am - a; s.am = a;
      if (p.hp <= 25) s.low += dt; if (p.ug) s.ug += dt; if (p.cn > 0) s.cn += dt; if (p.chk > 0) s.chk += dt; if (p.burnT > 0) s.burn += dt; if (p.frz > 0) s.frz += dt; if (!p.ug && G.water && G.water[p.y] && G.water[p.y][p.x]) s.wet += dt;
    }
  }
  { const _u = update; update = function (dt) { const r = _u.apply(this, arguments); if (live() && !ONM.guest) try { count(dt); } catch (e) { } return r; }; }

  /* ---------- 2. the titles: name, what it says (# is the number, $ gold, ~ seconds), the count, the least that counts, how special it is ---------- */
  const T1 = {
    boom: ['Boom Baron', '# knock-outs with bombs', s => s.kb, 2, .55], terror: ['Terror of the Tunnels', '# knock-outs in all', s => s.ko, 3, .6], palm: ['Open Palm of Doom', '# knock-outs by slapping', s => s.sl, 1, .7], weap: ['Weapon Master', '# knock-outs with weapons', s => s.wk, 2, .55],
    slap: ['Slap Happy', 'landed # slaps', s => s.slap, 4, .5], air: ['Air Boxer', 'slapped thin air # times', s => s.whiff, 5, .6], kick: ['Bomb Footballer', 'kicked # bombs', s => s.kick, 4, .5], fuse: ['Short Fuse', 'dropped # bombs', s => s.bomb, 12, .3], pay: ['Payback', 'got even # times', s => s.pay, 1, .7], run: ['Unstoppable', '# knock-outs in a row', s => s.best, 3, .7],
    first: ['First Blood', 'made the first knock-out', s => s.first, 1, .3], last: ['The Last Word', 'made the last knock-out', s => s.last, 1, .35], arms: ['Walking Armoury', 'fired # weapon charges', s => s.use, 5, .4], hunt: ['Monster Hunter', 'beat # creatures', s => s.mon, 2, .5], heart: ['Heartbreaker', 'stole # hearts', (s, r, h) => h, 1, .6], ff: ['Friendly Fire', 'knocked out # teammates', s => s.ff, 1, .9],
    greed: ['Greediest', 'carried $ at once', s => s.bag, 300, .45], mole: ['Mole', 'dug through # tiles', s => s.dig, 40, .35], gold: ['Gold Nose', 'dug up $ of gold', (s, r) => r.harv, 300, .4], thief: ['Sticky Fingers', 'stole $ from the others', (s, r) => r.stolen, 100, .6], close: ['So Close!', 'left $ behind at the end', (s, r) => r.lost, 200, .5], piggy: ['Walking Piggy Bank', 'was robbed of $', (s, r) => -r.stolen, 100, .55], chest: ['X Marks the Spot', 'found the treasure chest', (s, r) => r.tch ? 1 : 0, 1, .5], king: ['Royal Donor', 'gave the Goblin King $', (s, r) => r.gk, 50, .7], mim: ['Never Trust a Chest', 'lost $ to a mimic', (s, r) => r.mim, 50, .7],
    un: ['Untouchable', 'the only one never knocked out', s => s.dead ? 0 : 1, 1, .75], slip: ['Slippery', 'was hurt the least', (s, r, h, p) => inGame(p) ? 1e5 - Math.round(s.dmg) : 0, 1, .2], bag: ['Punching Bag', 'took # damage', s => s.dmg, 200, .4], thread: ['Hanging by a Thread', '~ nearly knocked out', s => s.low, 8, .5], fly: ['Frequent Flyer', 'was knocked out # times', s => s.dead, 2, .4], portal: ['Great Escape', 'the only one out through a portal', (s, r) => r.ex ? 1 : 0, 1, .5], cellar: ['Basement Dweller', '~ underground', s => s.ug, 6, .5], who: ['Who Was That?', '~ unseen', s => s.cn, 4, .5],
    own: ['Own Worst Enemy', 'blown up by their own work: #', s => s.self, 1, .85], lava: ['Lava Swimmer', 'swims in the lava: #', s => s.lava, 1, .8], worm: ['Worm Food', 'eaten by the Sand Worm', s => s.worm, 1, .9], hole: ['Into the Void', 'swallowed by the black hole', s => s.hole, 1, .9], blame: ['Blames the Dungeon', 'beaten by the dungeon itself: #', s => s.env, 1, .5], tour: ['Tourist', 'saw # tiles, knocked out nobody', s => s.ko ? 0 : s.walk, 150, .45], far: ['Marathon Imp', 'ran # tiles', s => s.walk, 200, .3], rock: ['Statue', '~ without moving', s => s.still, 30, .45], hen: ['Chicken Impression', '~ as a chicken', s => s.chk, 2, .8], hot: ['Hot Foot', '~ on fire', s => s.burn, 4, .55], ice: ['Ice Lolly', '~ frozen', s => s.frz, 2, .6], sock: ['Wet Socks', '~ wading', s => s.wet, 8, .45]
  };
  /* for an imp that led in nothing: true of them all the same */
  const T2 = {
    alive: ['Still Standing', 'was there to the end', (s, r, h, p) => inGame(p)], peace: ['Peacekeeper', 'knocked out nobody', s => !s.ko], steady: ['Steady Hands', 'never caught in their own blast', s => !s.self && s.bomb > 3], dry: ['Dry Socks', 'never set foot in the water', s => s.wet === 0], broke: ['Flat Broke', 'went home with nothing', (s, r, h, p) => !G.tdm && !(p.cash > 0)], brave: ['Brave Heart', 'fought to the last life', (s, r, h, p) => !inGame(p)],
    sport: ['Good Sport', 'gave it a proper go'], crowd: ['Crowd Pleaser', 'the ghosts loved it'], legend: ['Local Legend', 'ask anyone down here'], next: ['Future Champion', 'next time for sure', (s, r, h, p, w) => !w], myst: ['Mystery Imp', 'nobody saw a thing'], moral: ['Moral Victory', 'won it in their heart', (s, r, h, p, w) => !w], home: ['Cave Dweller', 'feels at home down here'], dirt: ['Dirt Lover', 'took half the mine home on their feet']
  };
  Object.assign(PODT, T1, T2);
  function choose(rows, won) {
    const H = G.ps.map(p => (G.steals || []).filter(q => q.to === p.i).length), all = [], t = {}, used = {};
    for (const k in T1) { const [, , f, min, w] = T1[k], v = G.ps.map((p, i) => +f(st(p), rows[i], H[i], p) || 0), m = Math.max(...v); if (m < min) continue; const i = v.indexOf(m); if (v.lastIndexOf(m) !== i) continue; /* a tie: nobody can call it theirs */ const sec = Math.max(0, ...v.filter((_, j) => j !== i)); all.push([w + .4 * (m - sec) / m + Math.random() * .3, k, i, Math.round(m)]); }
    all.sort((a, b) => b[0] - a[0]); for (const [, k, i, v] of all) if (!t[i]) { t[i] = [k, v]; used[k] = 1; }
    const sh = a => a.map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(q => q[1]), order = sh(Object.keys(T2).filter(k => T2[k][2])).concat(sh(Object.keys(T2).filter(k => !T2[k][2])));
    G.ps.forEach((p, i) => { if (t[i]) return; const k = order.find(k => !used[k] && (!T2[k][2] || T2[k][2](st(p), rows[i], H[i], p, won.includes(i)))); t[i] = [k, 0]; used[k] = 1; }); return t;
  }
  function podOf(w, rs) {
    const P = G.ps, ko = p => st(p).ko, val = p => [p === w ? 1 : 0, G.tdm ? 0 : inGame(p) ? 1 : 0, G.tdm ? 0 : p.cash | 0, ko(p), -st(p).dead], cmp = (a, b) => { const x = val(a), y = val(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return a.i - b.i; };
    const win = G.tdm ? G.tdmWin : -1, all = P.slice().sort(cmp), team = win >= 0 ? all.filter(p => p.team === win) : null, top = (team || all.slice(0, 3)).map(p => p.i), out = { top, rest: all.filter(p => !top.includes(p.i)).map(p => p.i), win: win >= 0 ? win : -1, draw: G.tdm ? (win < 0 ? 1 : 0) : w ? 0 : 1, t: choose(rs.rows, win >= 0 ? top : w ? [w.i] : []) };
    return out;
  }
  { const _b = buildResults; buildResults = function (w) { const rs = _b.apply(this, arguments); try { if (G && !G.camp && !G.sbx && G.ps.length > 1) rs.pod = podOf(w, rs); } catch (e) { errBanner(e); } return rs; }; }

  /* ---------- 3. the show ---------- */
  if (DED) return;
  const says = a => { const t = PODT[a && a[0]]; if (!t) return ['', '']; const n = (a[1] | 0), u = n == 1; return [t[0], t[1].replace('#', n).replace('$', '$$' + n).replace('~', n + (u ? ' second' : ' seconds')).replace(/^1 knock-outs/, '1 knock-out').replace(/\b1 (times|hearts|teammates|slaps|bombs|creatures)/, (m, q) => '1 ' + q.slice(0, -1))]; };
  window.podSays = says;
  const css = document.createElement('style'); css.textContent = '#pod{display:none;position:fixed;inset:0;z-index:61;background:#0b0807;color:#f0e2c4;font-family:"Trebuchet MS",sans-serif;user-select:none;-webkit-user-select:none;flex-direction:column;overflow:hidden;padding:var(--st,env(safe-area-inset-top,0px)) var(--sr,env(safe-area-inset-right,0px)) var(--sb,env(safe-area-inset-bottom,0px)) var(--sl,env(safe-area-inset-left,0px));box-sizing:border-box}#pod.on{display:flex}'
    + '#podS{position:relative;flex:1 1 auto;min-height:0;min-width:0;overflow:hidden}#podS canvas{position:absolute;inset:0;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;margin:0}#podH{position:absolute;left:8px;right:8px;top:8px;text-align:center;font-weight:bold;font-size:clamp(20px,4.4vmin,42px);letter-spacing:2px;color:#ffd23f;text-shadow:0 3px 0 #3a1c00,0 0 18px #000}'
    + '.podp{position:absolute;box-sizing:border-box;text-align:center;padding:0 7px;opacity:0;transform:scale(1.5);transition:opacity .25s,transform .28s cubic-bezier(.2,1.5,.5,1)}.podp.on,.podc.on{opacity:1;transform:none}.podp b,.podc b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.podp b{font-size:15px;text-shadow:0 1px 2px #000}.podp span{display:block;font-weight:bold;font-size:17px;line-height:1.12;color:#ffd23f;text-shadow:0 2px 2px #000;margin:3px 0}.podp small{display:block;font-size:13px;line-height:1.15;color:#e6d9c4;text-shadow:0 1px 2px #000}'
    + '#podL{flex:0 0 auto;display:flex;flex-direction:column;padding:8px;gap:8px;background:#15100d;border-top:2px solid #4a3a2c}#podR{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:6px}.podc{display:flex;align-items:center;gap:8px;min-width:0;padding:5px 8px;background:#231a15;border:1px solid #4a3a2c;border-radius:8px;opacity:0;transform:translateY(14px);transition:opacity .25s,transform .25s}.podc img{width:42px;height:42px;flex:none}.podc div{min-width:0;line-height:1.15}.podc b{font-size:13px}.podc span{display:block;font-weight:bold;font-size:15px;color:#ffd23f}.podc small{font-size:12px;color:#cfc0aa}#podG{align-self:center;min-width:150px;min-height:44px;font-weight:bold;font-size:17px}'
    + '#pod.side{flex-direction:row}#pod.side #podL{width:36%;max-width:340px;border-top:0;border-left:2px solid #4a3a2c;box-sizing:border-box;overflow:hidden}#pod.side #podR{grid-template-columns:1fr;gap:4px;flex:1;min-height:0;overflow-y:auto;align-content:start}#pod.side #podL.none{width:auto;justify-content:flex-end}#pod.slim .podp{padding:0 4px}#pod.slim .podp b{font-size:12px}#pod.slim .podp span{font-size:14px}#pod.slim .podp small{font-size:12px}#pod.slim #podR{grid-template-columns:1fr 1fr}#pod.slim .podc{padding:4px 5px;gap:5px}#pod.slim .podc img{width:32px;height:32px}#pod.slim .podc span{font-size:13px}#pod.side.slim #podR{grid-template-columns:1fr}'; document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'pod'; el.innerHTML = '<div id="podS"><canvas></canvas><div id="podH"></div></div><div id="podL"><div id="podR"></div><button id="podG">Continue</button></div>'; document.body.appendChild(el);
  const box = el.querySelector('#podS'), cv2 = box.querySelector('canvas'), c = cv2.getContext('2d'), eH = el.querySelector('#podH'), eL = el.querySelector('#podL'), eR = el.querySelector('#podR'); let P = null, bg = null;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), snd = (...a) => { try { const l = listener(); sfx(a[0], l.x, l.y, a[1]); } catch (e) { } };

  podShow = function (rs) {
    const d = rs && rs.pod; if (!d || !d.top || !d.top.length) return; const name = i => (rs.rows.find(r => r.i === i) || {}).name || NAMES[i];
    const at = d.win >= 0 || d.draw ? d.top.map(() => 0) : d.top.map((_, k) => k), n = d.top.length, place = n == 2 ? [0, 1] : n == 4 ? [1, 2, 0, 3] : n == 3 ? [1, 0, 2] : [0];
    P = { t: 0, last: performance.now(), wait: 0, n, order: [], S: [], C: [], coins: [], G0: G, team: d.win };
    box.querySelectorAll('.podp').forEach(q => q.remove()); eR.textContent = '';
    const fill = (e, i) => { const [a, b] = says(d.t[i]), h = (t, x) => { const q = document.createElement(t); q.textContent = x; return q; }, nm = h('b', name(i)); nm.style.color = COL[i]; e.append(nm, h('span', a), h('small', b)); };
    d.top.forEach((i, k) => { const e = document.createElement('div'); e.className = 'podp'; fill(e, i); box.appendChild(e); const D = dgOf(i); if (D) try { dgModel(D); } catch (x) { } P.S.push({ i, k, e, D, col: COL[i], h: at[k], slot: place.indexOf(k), at: .5 + (n - 1 - k) * (at[n - 1] ? 1.1 : .45), done: 0 }); });
    const end = Math.max(...P.S.map(s => s.at)) + 1; d.rest.forEach((i, k) => { const e = document.createElement('div'), im = document.createElement('img'), q = document.createElement('div'); e.className = 'podc'; im.src = IMP[i]; im.alt = ''; fill(q, i); e.append(im, q); eR.appendChild(e); P.C.push({ e, at: end + k * .25 }); }); eL.classList.toggle('none', !d.rest.length); eR.style.display = d.rest.length ? '' : 'none';
    eH.textContent = d.win >= 0 ? TDM_T[d.win].n + ' WINS!' : d.draw ? 'IT IS A DRAW!' : name(d.top[0]).toUpperCase() + ' WINS!'; eH.style.color = d.win >= 0 ? TDM_T[d.win].c : ''; eH.style.visibility = 'hidden'; P.head = P.S[0].at + .45;
    PODON = true; bg = null; el.classList.add('on'); layout(); requestAnimationFrame(frame);
    try { if (missed(d.top)) lostMusic(); else { VMUS = VPOD; vicMusic(); MUS.loop = true; } VPOD = LPOD = null; } catch (e) { }
  };
  /* the podium plays the track of a beaten boss (the user's wish, 2026-12-27), as loud as there. It loads in the last 20 seconds, so that it starts at once; only for whoever stands on the podium, over and over until the menu, the room or a new match */
  let VPOD = null, LPOD = null; setInterval(() => { try { if (!live()) return; if (!VPOD && (G.time < 20 || G.ps.filter(inGame).length < 3)) { VPOD = vicAud(); LPOD = lostAud(); } } catch (e) { } }, 500);
  /* whoever is not on the podium hears another track of the user's instead (music/podium-lose.m4a), over and over until the menu, the room or a new match. It measures 1.4 dB louder than the victory track: 2.545 plays it just as loud. */
  const missed = top => { return ONM.guest && ONM.ghost || !G.ps.some(p => bubMine(p) && top.includes(p.i)); }, lostAud = () => { const a = new Audio('music/podium-lose.m4a'); a.preload = 'auto'; return a; };
  function lostMusic() { if (MUS) { MUS.onended = null; MUS.pause(); } const m = MUS = LPOD && !LPOD.error ? LPOD : lostAud(); m._pod = 1; m._g = 2.545; m.loop = true; m.volume = Math.min(1, .3 * m._g * S.vol.m * S.vol.mu); m.muted = muted || musOff(); const go = () => { if (MUS === m && m.paused) m.play().catch(() => { }); }; m.play().catch(() => { for (const e of ['pointerup', 'keydown']) addEventListener(e, go, { once: true, capture: true }); }); }
  function close() { P = null; bg = null; PODON = false; el.classList.remove('on'); }
  window.podClose = close;
  function layout() {
    const w = innerWidth, h = innerHeight; el.classList.toggle('side', w > h && h < 560); el.classList.toggle('slim', Math.min(w, h) < 560);
    const r = box.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W2 = Math.round(r.width), H2 = Math.round(r.height); P.W = W2; P.H = H2; P.iw = w; P.ih = h; cv2.width = W2 * dpr; cv2.height = H2 * dpr; P.dpr = dpr; bg = null;
    const cw = Math.min(230, (W2 - 12) / P.n); P.cw = cw; let th = 0; for (const s of P.S) { s.e.style.width = cw + 'px'; th = Math.max(th, s.e.offsetHeight); } th += 16; const fl = 8, step = cl((H2 - th) * .09, 8, 46); P.th = th; P.step = step;
    const lift = Math.max(...P.S.map(s => 2 - s.h)) * step, room = H2 - fl - th - lift - 40; P.sz = cl(Math.min(cw * 1.45, room * 1.12), 70, 380);
    for (const s of P.S) { s.x = W2 / 2 + (s.slot - (P.n - 1) / 2) * cw; s.bh = th + (2 - s.h) * step; s.y = H2 - fl - s.bh; s.e.style.left = s.x - cw / 2 + 'px'; s.e.style.top = s.y + 13 + 'px'; }
  }
  /* the hall: a brick wall, two torches, a floor and heaps of gold; painted once per size */
  function hall() {
    const b = document.createElement('canvas'); b.width = cv2.width; b.height = cv2.height; const x = b.getContext('2d'), W2 = P.W, H2 = P.H; x.scale(P.dpr, P.dpr); let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    x.fillStyle = '#17110e'; x.fillRect(0, 0, W2, H2); const bw = 58, bh = 26; for (let y = 0, r = 0; y < H2; y += bh, r++) for (let X = r % 2 ? -bw / 2 : 0; X < W2; X += bw) { const v = 34 + rnd() * 14; x.fillStyle = `rgb(${v + 12 | 0},${v + 2 | 0},${v - 5 | 0})`; x.fillRect(X + 1.5, y + 1.5, bw - 3, bh - 3); x.fillStyle = 'rgba(255,220,170,.05)'; x.fillRect(X + 1.5, y + 1.5, bw - 3, 2); }
    const fy = H2 - 34; let g2 = x.createLinearGradient(0, fy, 0, H2); g2.addColorStop(0, '#3a2c22'); g2.addColorStop(1, '#1c1410'); x.fillStyle = g2; x.fillRect(0, fy, W2, 40); x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, fy - 5, W2, 5);
    for (const sd of [-1, 1]) { const cx = W2 / 2 + sd * Math.min(W2 * .47, P.cw * P.n / 2 + 90), R = 74; for (let k = 0; k < 170; k++) { const a = (rnd() + rnd() - 1) * R, hh = (1 - Math.abs(a) / R) * 46; const X = cx + a, Y = H2 - 6 - rnd() * hh; x.fillStyle = ['#ffd23f', '#e0a820', '#b97d12', '#ffe68a'][rnd() * 4 | 0]; x.beginPath(); x.ellipse(X, Y, 6, 3.4, rnd() - .5, 0, 7); x.fill(); x.strokeStyle = 'rgba(70,40,0,.55)'; x.lineWidth = .8; x.stroke(); } }
    g2 = x.createRadialGradient(W2 / 2, H2 * .45, 30, W2 / 2, H2 * .5, Math.max(W2, H2) * .7); g2.addColorStop(0, 'rgba(255,190,90,.20)'); g2.addColorStop(.5, 'rgba(0,0,0,.12)'); g2.addColorStop(1, 'rgba(0,0,0,.75)'); x.fillStyle = g2; x.fillRect(0, 0, W2, H2); return b;
  }
  function torch(x, y, t, s) {
    c.fillStyle = '#4a3020'; c.fillRect(x - 3 * s, y, 6 * s, 30 * s); c.fillStyle = '#2b2422'; c.fillRect(x - 7 * s, y - 3 * s, 14 * s, 8 * s); c.save(); c.globalCompositeOperation = 'lighter'; const f = .85 + .15 * Math.sin(t * 11 + x); let q = c.createRadialGradient(x, y - 14 * s, 4, x, y - 14 * s, 110 * s * f); q.addColorStop(0, 'rgba(255,160,60,.42)'); q.addColorStop(1, 'rgba(255,120,30,0)'); c.fillStyle = q; c.fillRect(x - 120 * s, y - 134 * s, 240 * s, 240 * s); c.restore();
    for (const [r, k, col] of [[9, 1, '#ff7a1e'], [6, .72, '#ffb52e'], [3, .45, '#fff0a0']]) { const h = 30 * k * s * (.88 + .12 * Math.sin(t * 14 + x + r)), w = r * s, sw = Math.sin(t * 7 + x) * 3 * s; c.fillStyle = col; c.beginPath(); c.moveTo(x - w, y - 3 * s); c.quadraticCurveTo(x - w, y - h * .6, x + sw, y - h - 3 * s); c.quadraticCurveTo(x + w, y - h * .6, x + w, y - 3 * s); c.fill(); }
  }
  function block(s, y) {
    const w = P.cw - 6, x = s.x - w / 2, gold = P.team >= 0 ? TDM_T[P.team].c : ['#ffd23f', '#cfd6de', '#cf8a4a'][s.h]; let q = c.createLinearGradient(0, y, 0, y + s.bh); q.addColorStop(0, '#54483f'); q.addColorStop(1, '#2a221d'); c.fillStyle = q; c.fillRect(x, y, w, s.bh + 40);
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.beginPath(); for (let k = 1, Y = y + 30; Y < y + s.bh; Y += 30, k++) { c.moveTo(x, Y); c.lineTo(x + w, Y); const o = k % 2 ? .3 : .62; c.moveTo(x + w * o, Y); c.lineTo(x + w * o, Math.min(Y + 30, y + s.bh)); } c.stroke();
    c.fillStyle = 'rgba(12,8,6,.42)'; c.fillRect(x + 4, y + 9, w - 8, P.th - 8); c.fillStyle = '#6d5f53'; c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x + 9, y - 13); c.lineTo(x + w - 9, y - 13); c.lineTo(x + w + 3, y); c.fill(); c.fillStyle = gold; c.fillRect(x - 3, y - 1, w + 6, 6); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - 3, y - 1, w + 6, 1.5);
  }
  /* one imp, live in 3D (the menu's own canvas, one after another), or its walk picture where 3D does not work */
  function imp(s, y, t) {
    const D = s.D, u = t - s.at - .35, z = P.sz, land = cl(u / .3, 0, 1), dy = (1 - land * land) * -P.H * .8, sq = u > .3 && u < .55 ? Math.sin((u - .3) / .25 * Math.PI) * .13 : 0, a = Math.max(0, u - .6), win = s.h == 0; if (u <= 0) return; let yaw = Math.sin(a * .9 + s.k * 2) * .22, clip = 'idle', ct = a / 4, hop = 0;
    const fx = a % (win ? 6.2 : 9); if (win && a > 0) { if (fx < 2.2) { clip = 'flex'; ct = Math.min(.972, fx / 2.2 * .973); } else if (fx < 4.4) { const k = (fx - 2.2) / 2.2; clip = 'walk'; ct = k * 3; yaw = Math.PI * 2 * k * k * (3 - 2 * k); hop = Math.abs(Math.sin(k * Math.PI * 4)) * .09; } else if (fx < 5.6) hop = Math.abs(Math.sin((fx - 4.4) / 1.2 * Math.PI * 3)) * .13; } else if (a > 0 && fx > 1 + s.k && fx < 3.2 + s.k) { clip = 'flex'; ct = Math.min(.972, (fx - 1 - s.k) / 2.2 * .973); }
    c.fillStyle = `rgba(0,0,0,${.45 * land * (1 - hop * 3)})`; c.beginPath(); c.ellipse(s.x, y - 6, z * .24, z * .055, 0, 0, 7); c.fill(); let src = null;
    if (D && D.mt !== 2 && D.mt > 1 && D.md && dgCtx()) try {
      if (!D.gl) dgUp(D); const Q = DGGL, gl = Q.gl, px = Math.min(640, Math.round(z * P.dpr)); if (Q.cv.width !== px || Q.cv.height !== px) { Q.cv.width = px; Q.cv.height = px; } gl.viewport(0, 0, px, px); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); dgUse(D);
      dgPose(D, D.gl.an[clip] || D.gl.an.idle, ct); gl.uniform4fv(D.gl.uB, D.gl.G); const pt = .16, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pt), sp = Math.sin(pt); gl.uniformMatrix3fv(D.gl.uV, false, new Float32Array([cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy])); gl.uniform3f(D.gl.uS, .77, .77, -.12); gl.drawArrays(gl.TRIANGLES, 0, D.gl.n); src = Q.cv;
    } catch (e) { D.mt = 2; }
    c.save(); c.translate(s.x, y - 6 + dy - hop * z); c.scale(1 + sq, 1 - sq); if (src) c.drawImage(src, -z / 2, -z * .92, z, z); else if (D && D.ok) c.drawImage(D.img, -z / 2, -z * .85, z, z); else try { const m = P['i' + s.i] || (P['i' + s.i] = Object.assign(new Image(), { src: IMP[s.i] })); if (m.complete && m.naturalWidth) c.drawImage(m, -z * .35, -z * .72, z * .7, z * .7); } catch (e) { } c.restore();
  }
  const ready = () => P.S.every(s => !s.D || s.D.mt > 1);
  function frame() {
    if (!P) return; if (!resEl.classList.contains('on') || (G && G !== P.G0 && !G.over)) { close(); return; } /* the room moved on */
    const nw = performance.now(), dt = Math.min(.05, (nw - P.last) / 1000); P.last = nw; if (P.wait >= 0) { P.wait += dt; if (ready() || P.wait > 3) P.wait = -1; } else P.t += dt; const t = P.t; if (innerWidth !== P.iw || innerHeight !== P.ih) layout();
    c.setTransform(1, 0, 0, 1, 0, 0); if (!bg) bg = hall(); c.drawImage(bg, 0, 0); c.setTransform(P.dpr, 0, 0, P.dpr, 0, 0); const W2 = P.W, H2 = P.H, ts = cl(H2 / 560, .55, 1.2), tx = Math.min(W2 * .44, P.cw * P.n / 2 + 60); for (const q of [-1, 1]) torch(W2 / 2 + q * tx, H2 * .34, nw / 1000, ts);
    const S0 = P.S[0], hot = cl((t - S0.at - .3) / .5, 0, 1); if (hot) { c.save(); c.globalCompositeOperation = 'lighter'; for (const s of P.S) if (!s.h) { const q = c.createLinearGradient(0, 0, 0, s.y); q.addColorStop(0, `rgba(255,225,140,${.26 * hot})`); q.addColorStop(1, `rgba(255,225,140,${.05 * hot})`); c.fillStyle = q; c.beginPath(); c.moveTo(s.x - 14, 0); c.lineTo(s.x + 14, 0); c.lineTo(s.x + P.cw * .5, s.y); c.lineTo(s.x - P.cw * .5, s.y); c.fill(); } c.restore(); }
    for (const s of P.S) { const k = cl((t - s.at) / .35, 0, 1); if (k <= 0) continue; const y = s.y + (1 - k * k * (3 - 2 * k)) * (s.bh + 20); block(s, y); imp(s, y, t); if (!s.done && t > s.at + .65) { s.done = 1; snd('stone', true); s.e.classList.add('on'); if (!s.k) { snd('gong', true); try { const l = listener(); coinSfx(100, l.x, l.y); } catch (e) { } } } }
    if (t > P.head) eH.style.visibility = ''; for (const q of P.C) if (!q.on && t > q.at) { q.on = 1; q.e.classList.add('on'); }
    /* a shower of coins for the winner */
    if (t > S0.at + .7 && t < S0.at + 5 && P.coins.length < 46 && Math.random() < .5) P.coins.push({ x: S0.x + (Math.random() - .5) * P.cw * (P.team >= 0 ? P.n : 1.7), y: -10, v: 60 + Math.random() * 90, a: Math.random() * 6 });
    for (const q of P.coins) { q.v += 260 * dt; q.y += q.v * dt; q.a += dt * 9; c.fillStyle = Math.cos(q.a) > 0 ? '#ffd23f' : '#c98f18'; c.beginPath(); c.ellipse(q.x, q.y, 5.5 * Math.abs(Math.cos(q.a)) + 1, 5.5, 0, 0, 7); c.fill(); } P.coins = P.coins.filter(q => q.y < H2 + 10);
    requestAnimationFrame(frame);
  }
  const rush = () => { if (!P) return; const e = Math.max(...P.S.map(s => s.at), ...P.C.map(q => q.at)) + 1; if (P.t < e) { P.wait = -1; P.t = e; } };
  el.addEventListener('pointerdown', e => { if (e.target.id !== 'podG') rush(); }); el.querySelector('#podG').onclick = close; el.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { if (!P || e.repeat) return; if (e.key == 'Escape' || e.key == 'Enter' || e.key == ' ') { e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);
})();
