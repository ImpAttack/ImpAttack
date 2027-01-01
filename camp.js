/* IMP CAMP, the player's side. The camps are caves full of players that the server runs by itself (server/camps.js); this page walks its own imp and shows the others where the server says they are.
   The cave and its rules are in index.html (IMP CAMP), the 3D models in third-person.js (icUp).
   A stall opens the part of the menu screen it stands for, over the camp. The gates lead to the campaign and to matches: you leave the camp and come back when you are done.
   Signing in: a new player goes straight into the intro and level 1, one who has beaten level 3 straight into a camp. Pages with ?server= (the tests) stay on the menu unless they also say go=1. */
(function () {
  if (DED) return;
  const $ = id => document.getElementById(id), menu = $('menu'), onl = $('onl'), map = $('camp'), HOLD = 32/* as in server/camps.js */;
  const css = document.createElement('style'); css.textContent = `
#cmpv{position:fixed;inset:0;z-index:99000;display:none;background:#0d0907 url(art/signin-wide.webp) center/cover}@media (max-aspect-ratio:1000/900){#cmpv{background-image:url(art/signin-tall.webp)}}body.campin #cmpv{display:block}body.campin #loadp{display:block!important;z-index:99001!important}
body.cmpw #menu.ph{position:fixed;inset:0;z-index:53;box-sizing:border-box;height:100vh!important;height:100dvh!important;max-width:none;margin:0;padding:58px max(12px,calc(50vw - 460px)) 10px;background:rgba(10,6,5,.93)}
body.cmpw #menu.ph #phbar{display:none!important}body.cmpw:not(.mapset) #phtabs{display:none!important}/* a stall opens one window: no way over to the other */body.tocmp #menu{display:none!important}body.tocmpl #loadp{display:block!important}body.cmpw:not(.mapset) #acctbar{display:none!important}
#cmpin{position:fixed;left:50%;top:24%;z-index:52;transform:translate(-50%,-50%);--mw:60px;--mo:17px;box-sizing:border-box;padding:12px 44px 14px;border:14px solid transparent;background:#100c0a padding-box;border-image:url(hud/m-window.webp) 172 fill/var(--mw)/var(--mo) stretch;color:#ffd27a;font:400 clamp(26px,7vh,46px)/1.15 Rocker,serif;letter-spacing:3px;text-align:center;white-space:nowrap;pointer-events:none;opacity:0;visibility:hidden;transition:opacity .8s,visibility 0s .8s}#cmpin.on{opacity:1;visibility:visible;transition:opacity .15s}#cmpin::before{content:'';display:block;width:58px;height:35px;margin:-38px auto 4px;background:url(hud/m-gem.webp) center/contain no-repeat}
#cmpx{display:none;position:fixed;right:30px;top:84px;z-index:54;width:40px;height:40px}body.cmpw #cmpx{display:block}
#hudw{position:fixed;right:10px;top:8px;z-index:54;display:none;box-sizing:border-box;min-width:128px;padding:1px 10px 2px 6px;border:9px solid transparent;border-image:url(hud/m-card.webp) 24 fill/9px stretch;background:#17100c padding-box;font:bold 16px/1.35 "Trebuchet MS",sans-serif;color:#ffd23f;text-align:left;pointer-events:none}#hudw.on{display:block}
body:has(#menu:not(.hide)) #hudw{right:56px}/* beside the music button */
#menu.ph #phtabs{padding-right:max(0px,min(190px,calc(670px - 50vw)))}
#cmpg{position:fixed;inset:0;z-index:56;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.5);font-family:"Trebuchet MS",sans-serif}#cmpg.on{display:flex}
#cmpg .pl{width:min(360px,92vw);max-height:92vh;overflow:auto;box-sizing:border-box;padding:16px 18px;text-align:center;color:#f3ece2;border:2px solid #050303;border-radius:10px;box-shadow:inset 0 0 0 1px var(--gc,#e8832f),0 10px 40px rgba(0,0,0,.7);background:linear-gradient(#33211a,#170d0a)}
#cmpg h3{margin:0 0 10px;font-size:19px;letter-spacing:1px;color:var(--gc,#ffd27a)}#cmpg button{display:block;width:100%;margin:8px 0 0;padding:12px;font:bold 15px "Trebuchet MS",sans-serif;color:#f3ece2;background:linear-gradient(#4a2a20,#22120d);border:1px solid #85705f;border-radius:7px;cursor:var(--cur,pointer)}
#cmpg .cmpj{display:flex;gap:8px;margin-top:8px}#cmpg .cmpj button{flex:1;margin:0}#cmpg .cmpj input{flex:1;min-width:0;box-sizing:border-box;text-align:center;text-transform:uppercase;letter-spacing:2px;font:bold 15px "Trebuchet MS",sans-serif;color:#f3ece2;background:#120a07;border:1px solid #85705f;border-radius:7px}
#cmpg .pkx{display:inline-block;margin:0}#cmpg button:hover{border-color:#ff8a3a}#cmpg button.go{color:#1a0d02;background:linear-gradient(#f0a04a,#c8672a)}#cmpg small{display:block;margin-top:5px;color:#cdbfae;font-size:12px}#cmpg select{margin-left:6px;font:inherit;background:#22120d;color:#f3ece2;border:1px solid #85705f;border-radius:5px;padding:4px}`; document.head.appendChild(css);
  const bx = document.createElement('button'); bx.id = 'cmpx'; bx.textContent = '\u2715'; bx.title = 'Back to the camp'; document.body.appendChild(bx);
  const xb = document.createElement('button'); xb.id = 'xgb'; xb.style.display = 'none'; document.body.appendChild(xb);/* holds the news of the public sandbox (lobSay) */
  const pg = document.createElement('div'); pg.id = 'cmpg'; pg.innerHTML = '<div class="pl"></div>'; document.body.appendChild(pg);
  const hw = document.createElement('div'); hw.id = 'hudw'; hw.className = 'walv'; document.body.appendChild(hw);/* gold and wheel tokens, at the top right of the camp and the menu */
  /* coming into the camp: its name for two seconds, then it fades */
  const nm = document.createElement('div'); nm.id = 'cmpin'; nm.textContent = 'IMP CAMP'; document.body.appendChild(nm); let nmT = 0;
  const title = () => { cancelAnimationFrame(nmT); nm.classList.add('on'); let ms = 0, was = 0; /* two seconds that were really seen: a long frame, while the camp is still being built, counts as 50 ms */
    const f = t => { if (was) ms += Math.min(50, t - was); was = t; if (ms < 2000) nmT = requestAnimationFrame(f); else nm.classList.remove('on'); }; nmT = requestAnimationFrame(f); };
  /* the loading picture: from signing in until the camp (or whatever opens instead) is really there to be seen, with its ground, stalls and imps */
  const cov = document.createElement('div'); cov.id = 'cmpv'; document.body.appendChild(cov); let inV = 0/* came into the camp, not all there yet: since when */, calm = 0, logV = 0/* signed in, nothing opened yet: since when */;
  const inCamp = () => !!(G && G.cmp && !ONM.active), up = () => !!(SRV.acct && SRV.prof && SRV.ws && SRV.ws.readyState == 1);
  /* has this account beaten the level */
  const beat = lv => { const p = SRV.prof; return !!(p && (p.all || p.camp && p.camp.done && p.camp.done[lv] !== undefined)); };

  /* ---------- who is in the camp ---------- */
  let cid = 0, sock = null, heard = 0, want = 0, stay = 0/* the player went to the main menu on purpose */, went = 0, last = '', acc = 0, slp = null/* my last slap */; const seat = new Map();/* id -> place in G.ps */
  const wear = (i, ch, colr, sk) => { ch = chIx(ch); CHR[i] = ch; COL[i] = PAL[Math.min(14, Math.max(0, colr | 0))][0]; BODY[i] = CHARS[ch].body; VAR[i] = Object.assign(VAR[i] || {}, { sz: 1, hl: 1, ear: 1, eye: '#ffb21a', mk: 0, sk: sk || 0 }); };
  const skOf = w => { const n = CHARS[chIx(w.ch)].n, k = n + ((w.sk || {})[n] | 0); return skNum(n, k) ? k : 0; };/* the skin they wear on that imp */
  let mk = ''; const mine = () => { const me = chIx(S.ch), sk = skWorn(CHARS[me].n), k = [me, S.colr, sk, SRV.acct && SRV.acct.name].join(); wear(0, me, S.colr, sk); NAMES[0] = SRV.acct ? SRV.acct.name : CHARS[me].n; if (k !== mk) { mk = k; try { IMP[0] = mkImpIcon(0); } catch (e) { } } };
  { const f = assignChars; assignChars = function () { if (inCamp()) { mine(); return; } mk = ''; return f.apply(this, arguments); }; }/* the menu's buttons call this: it would deal out bots over the other players */
  { const f = newGame; newGame = function () { if (!CMPON) for (const a of [CHR, COL, BODY, NAMES, VAR]) if (a.length > 8) a.length = 8; return f.apply(this, arguments); }; }
  const blank = i => { const p = G.ps[i]; p.alive = false; p.human = false; p.off = 1; p.exd = 1/* gone, not dead: nothing falls over */; p.exT = 0; p.tw = null; p.x = p.y = p.rx = p.ry = p.px = p.py = 1; };
  function build() {
    for (let i = 8; i < HOLD; i++) wear(i, 0, 0, 0), NAMES[i] = '';
    SBXON = 1; CMPON = 1; newGame(8, 1); for (let i = 8; i < HOLD; i++) { const p = JSON.parse(JSON.stringify(G.ps[7])); p.i = i; G.ps.push(p); G.lairs.push({ x: G.lairs[7].x, y: G.lairs[7].y, i }); }
    for (let i = 1; i < HOLD; i++) blank(i); mine();
  }
  function sit(w) {
    let i = seat.get(w.id); if (!i) { i = G.ps.findIndex((p, k) => k && p.off); if (i < 1) return; seat.set(w.id, i); const p = G.ps[i]; Object.assign(p, { alive: true, off: 0, exd: 0, exT: 0, hp: 100, x: Math.round(w.x), y: Math.round(w.y), rx: w.x, ry: w.y, px: w.x, py: w.y, fx: w.f, fy: w.g, tw: null, lg: null }); }
    wear(i, w.ch, w.colr, skOf(w)); NAMES[i] = String(w.n).slice(0, 16);
  }
  /* the others walk from where they are seen to where they were last told to be */
  function walk(dt) {
    /* one that goes through a gate flexes and shrinks into its light */
    G.ps.forEach((p, i) => { if (i && p.exT > 0 && (p.exT -= dt) <= 0) blank(i); });
    for (const p of G.ps) { const q = p.tw; if (!q) continue; q.t += dt; const k = Math.min(1, q.t / .13); p.rx = p.px = q.x0 + (q.x - q.x0) * k; p.ry = p.py = q.y0 + (q.y - q.y0) * k; p.x = Math.round(p.rx); p.y = Math.round(p.ry); if (k == 1) p.tw = null; }
    if ((acc += dt) < .1) return; acc = 0; const p = G.ps[0], n = v => Math.round(v * 100) / 100, m = { ctl: 'cp', x: n(p.rx === undefined ? p.x : p.rx), y: n(p.ry === undefined ? p.y : p.ry), f: n(p.fx), g: n(p.fy) }, k = JSON.stringify(m); if (k !== last && cid && SRV.ws === sock) { last = k; srvSend(m); }
  }
  { const f = update; update = function () { if (!inCamp()) return f.apply(this, arguments); const g0 = G, a = G.ps; G.ps = [a[0]]; try { if (fxt) return; return f.apply(this, arguments); } finally { g0.ps = a; if (G === g0) { walk(arguments[0] || 0); if (a[0].lg && a[0].lg !== slp && cid) { slp = a[0].lg; srvSend({ ctl: 'ca' }); } } } }; }/* the game only moves this page's own imp */
  function camp(m) {
    heard = Date.now();
    if (m.ctl == 'cfull') { want = 0; stay = 1; loadShow(0); srvToast('Both camps are full right now. Try again in a minute.'); return; }
    if (m.ctl == 'cin') {
      if (!want && !inCamp() || SRV.room || ONM.active) { want = 0; srvSend({ ctl: 'cl' }); return; }
      const was = inCamp(); want = 0; stay = 0; went = 1; cid = m.id; sock = SRV.ws; last = ''; seat.clear(); if (was) for (let i = 1; i < HOLD; i++) blank(i); else { try { build(); } catch (e) { errBanner(e); } const p = G.ps[0]; p.vx = p.vy = 0; p.x = p.rx = p.px = Math.round(m.x); p.y = p.ry = p.py = Math.round(m.y); menu.classList.add('hide'); map.classList.remove('on'); onl.classList.remove('on'); cv.style.display = ''; resizeView(); touchUpdate(); try { musicNext(); } catch (e) { } }
      G.cmpN = m.c; for (const w of m.l) sit(w); loadShow(0); if (!was) { inV = Date.now(); calm = 0; cover(); } if (m.mv) srvToast('That camp got stuck, so you moved to Imp Camp ' + m.c + '.', true); return;
    }
    if (!inCamp() || !cid) return;
    if (m.ctl == 'cnew') { if (m.w.id !== cid) sit(m.w); return; }
    for (const [id, x, y, f, g] of m.p || []) { const p = G.ps[seat.get(id) || 0]; if (!seat.has(id)) continue; p.fx = f; p.fy = g; if (Math.hypot(x - p.rx, y - p.ry) > 4) { p.tw = null; p.rx = p.px = x; p.ry = p.py = y; p.x = Math.round(x); p.y = Math.round(y); } else p.tw = { x0: p.rx, y0: p.ry, x, y, t: 0 }; }
    for (const [id, k] of m.e || []) if (seat.has(id) && window.EMO) EMO.show(G.ps[seat.get(id)], k);
    for (const id of m.a || []) if (seat.has(id)) { const p = G.ps[seat.get(id)], t = performance.now(); p.lg = { x: p.fx, y: p.fy, t }; (G.slaps = G.slaps || []).push({ cells: [], t, ox: p.rx, oy: p.ry, an: Math.atan2(p.fy, p.fx), hit: false, p }); }
    for (const id of m.o || []) if (seat.has(id)) { const p = G.ps[seat.get(id)]; seat.delete(id); p.tw = null; p.exT = p.exM = 1.7; }
  }

  /* ---------- windows ---------- */
  const anyOn = () => !!(PK || menu && !menu.classList.contains('hide') || map.classList.contains('on') || pg.classList.contains('on') || onl.classList.contains('on') || document.querySelector('#gwp.on,#lbw.on'));
  function show(k, f) { if (CMPW) return; try { joyRelease(); } catch (e) { } pzStill(); CMPW = { k }; try { f(); } catch (e) { errBanner(e); } touchUpdate(); }
  function shut() { if (!CMPW) return; CMPW = null; document.body.classList.remove('cmpw'); if (G && G.cmp) { menu.classList.add('hide'); cv.style.display = ''; } if (PK) closePick(); pg.classList.remove('on'); map.classList.remove('on'); try { gwShut(); } catch (e) { } { const l = $('lbw'); if (l) l.classList.remove('on'); } try { document.activeElement.blur(); } catch (e) { } pzStill(); touchUpdate(); }
  { const f = touchUpdate; touchUpdate = function () { const r = f.apply(this, arguments); if (CMPW) touchEl.style.display = 'none'; return r; }; }
  window.cmpShut = shut; bx.onclick = () => document.body.classList.contains('mapset') ? toMap() : shut();
  const tab = (t, top) => { document.body.classList.add('cmpw'); menu.classList.remove('hide'); const b = document.querySelector('#phtabs [data-t=' + t + ']'); if (b) b.click(); try { renderImp(); renderLair(); fitMenu(); } catch (e) { } const sc = $(t == 'imp' ? 'scrI' : 'scrL'), go = () => { const h = $('home'); for (const e of [sc, h]) if (e) e.scrollTop = 0; if (top) { const n = document.querySelector('[data-pk=main]'); if (n) n.scrollIntoView({ block: 'center' }); } }; go(); setTimeout(go, 60); };
  const GATE = {
    /* no window: you walk straight into the public lobby (a new one when none has room), and leaving it brings you back */cm_ffa: () => join(''), cm_tdm: () => join('tdm'), cm_sbx: () => join('sbx'),
    cm_camp: () => $('campb').click(), cm_gnt: () => gwOpen(), cm_smith: () => tab('imp', 1), cm_brd: () => lbOpen(), cm_lair: () => tab('lair'), cm_gear: () => openPick('upg'), cm_whl: () => { CHTAB = 'wheel'; openPick('chal'); } };
  const join = gm => { shut(); setTimeout(() => mpFind(gm), 0)/* not in the middle of a step of the game */; };
  /* through a gate: the imp stands still and flexes first */
  let fxt = 0; const FLEX = { cm_ffa: 1, cm_tdm: 1, cm_sbx: 1, cm_camp: 1, cm_gnt: 1 };
  window.cmpOpen = k => { if (!GATE[k] || !inCamp() || CMPW || fxt || inV) return; if (!FLEX[k]) { show(k, GATE[k]); return; } const g0 = G, p = G.ps[0]; p.vx = p.vy = 0; p.flN = (p.flN | 0) + 1; fxt = setTimeout(() => { fxt = 0; if (G === g0 && inCamp()) show(k, GATE[k]); }, 1200); };
  /* the gates lead to public games; a match with friends or against bots is started here, from the pause menu in the camp */
  function gate(gm) {
    const e = pg.firstChild; e.style.setProperty('--gc', 'rgb(' + (gm ? '255,60,50' : '255,214,50') + ')');
    e.innerHTML = '<div class="pkxw"><button data-g="x" class="pkx" title="Close" aria-label="Close">&#10005;</button></div><h3>PRIVATE MATCH</h3><div class="cmpj"><button data-g="ffa"' + (gm ? '' : ' class="go"') + '>Treasure Hunt</button><button data-g="tdm"' + (gm ? ' class="go"' : '') + '>Battle Ground</button></div><button data-g="solo">Play against bots</button>' + (!gm ? '<small>Imps in the match <select id="cmpn">' + [2, 4, 6, 8].map(q => '<option' + (q == 4 ? ' selected' : '') + '>' + q + '</option>').join('') + '</select></small>' : '<small>Map <select id="cmpt"><option value="">Random</option>' + Object.keys(TDMAPS).map(k => '<option value="' + k + '"' + (tdmKey(S.tm) == k ? ' selected' : '') + '>' + TDMAPS[k].n + '</option>').join('') + '</select></small>') + '<button data-g="priv">New private room</button><div class="cmpj"><input id="cmpc" maxlength="4" placeholder="ROOM CODE" aria-label="Room code" autocomplete="off" autocapitalize="characters" spellcheck="false"><button data-g="join">Join a friend</button></div>';
    e.onclick = v => { const b = v.target.closest('[data-g]'); if (!b) return; const a = b.dataset.g; if (a == 'x') return shut(); if (a == 'ffa' || a == 'tdm') return gate(a == 'tdm' ? 'tdm' : '');
      const q = $('cmpn'), tm = $('cmpt'), code = $('cmpc').value.trim().toUpperCase(); if (a == 'join' && code.length != 4) { $('cmpc').focus(); srvToast('Type the 4-letter room code.'); return; } if (tm) S.tm = tdmKey(tm.value); S.gm = gm; try { save(); } catch (x) { } const s = $('gmode'); if (s) s.value = gm || 'ffa'; SRV.soloN = q ? +q.value : 8; leave(); audio(); SRV.err = ''; SRV.busy = 1; if (a == 'solo') { loadShow(1); solo = Date.now(); srvSend({ ctl: 'solo' }); } else { srvSend(a == 'join' ? { ctl: 'join', room: code } : { ctl: 'create' }); onl.classList.add('on'); onlRender(); } };
    pg.classList.add('on');
  }
  let solo = 0;
  window.CMPOK = () => !!(SRV.acct && beat(3));
  /* what the imp in the camp carries: the loadout and the bomb as they are set now, so the bar at the bottom shows them */
  function kit() { const p = G.ps[0]; p.lo = loOf(0).map(l => ({ main: eqSN(0, l, 'main'), sec: eqSN(0, l, 'sec'), buff: eqS(0, l, 'buff') })); p.lc = S.lc[0] | 0; p.sel = p.lo[p.lc]; p.bm = bmOpen((S.bm || [])[0]) ? S.bm[0] : 'fire'; for (const c in p.sel) { const k = p.sel[c]; if (k) p.ammo[k] = c == 'buff' ? capP(0, k) : Math.min(capP(0, k), S.inv[0][k] || 0); } }
  /* the wallet, and the red X in the corner of the open window */
  let hk = '', tb = null; const OV = '.modal.on,#gwp.on,#onl.on,#camp.on,#cmpg.on,#opt.on'; setInterval(() => {
    document.body.classList.toggle('wov', innerHeight <= 520 && !!document.querySelector(OV));
    /* on a phone the tabs keep clear of the account name and the wallet */
    if (innerHeight <= 520 && menu.classList.contains('ph') && !menu.classList.contains('hide') && !document.body.classList.contains('wov')) { tb = tb || $('phtabs'); const r = tb && tb.getBoundingClientRect(), a = $('acctbar'), l = a && a.getClientRects().length ? a.firstElementChild.getBoundingClientRect().right : 0, w = hw.classList.contains('on') ? hw.getBoundingClientRect().left : innerWidth - 52; if (r && r.width) { const L = Math.max(0, Math.round(l + 8 - r.left)) + 'px', R = Math.max(0, Math.round(r.right - w + 8)) + 'px'; if (tb.dataset.p !== L + R) { tb.dataset.p = L + R; tb.style.setProperty('--tl', L); tb.style.setProperty('--tr', R); } } }
    const m = !menu.classList.contains('hide'), on = (inCamp() || m) && !map.classList.contains('on') && !document.body.classList.contains('tocmp') && !(G && G.cine); hw.classList.toggle('on', on);
    if (on) { const k = [S.w[0], SRV.acct && SRV.acct.name, SRV.prof && SRV.prof.tk].join(); if (k !== hk) { hk = k; walletUpd(); } }
    if (inCamp()) kit();
    if (document.body.classList.contains('cmpw')) { const e = [$('home'), document.querySelector('#menu details.setup')].find(e => e && e.getClientRects().length); if (e) { const r = e.getBoundingClientRect(); bx.style.right = Math.max(8, innerWidth - r.right + 14) + 'px'; bx.style.top = Math.max(8, r.top + 14) + 'px'; } }
  }, 200);
  /* a window was closed by its own button */
  setInterval(() => { document.body.classList.toggle('incmp', inCamp()); veil(); if (CMPW && !inCamp()) { document.body.classList.remove('cmpw'); pg.classList.remove('on'); if (PK) closePick(); CMPW = null; } else if (CMPW && !anyOn()) shut(); if (inCamp()) mine(); }, 120);
  /* keys belong to the window while it is open: Esc closes it */
  addEventListener('keydown', e => { if (!CMPW || PK || typing(e)) return; if (e.code == 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); shut(); } else if (!['Tab', 'Enter', 'Space', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'KeyM'].includes(e.code)) e.stopImmediatePropagation(); }, true);
  /* the signs of the public gates say whether a lobby is open now */
  setInterval(() => { if (!inCamp()) return; try { lobAsk(); } catch (e) { } for (const [k, id] of [['cm_ffa', 'cgb'], ['cm_tdm', 'tgb'], ['cm_sbx', 'xgb']]) { const b = $(id), t = b && b.dataset.lob; SBXD[k].h = 'play' + (t ? ' \u00b7 ' + t : ''); } }, 5000);
  /* the switch key on a stall */
  { const f = cycleBase; cycleBase = function (p) { if (inCamp()) { const q = G.ps[0], d = G.dist.find(o => o.x == q.x && o.y == q.y && GATE[o.k]); if (d) cmpOpen(d.k); return; } return f.apply(this, arguments); }; }
  /* a level that was left: its task box goes too */
  { const f = showMenu; showMenu = function () { cmEl.style.display = 'none'; const r = f.apply(this, arguments); veil(); return r; }; }
  /* on the way back to the camp there is only the loading window, never the menu screen behind it. It shows when the player asked for it (Main menu), when there is no camp to go to, or when they shop while a room waits */
  const winOn = () => !!(PK || MPF || G && G.cine || cwEl.classList.contains('on') || document.querySelector('#pod.on') || ['camp', 'onl', 'mpf', 'res', 'gwp', 'lbw'].some(i => { const e = $(i); return e && e.classList.contains('on'); }));
  function cover() {
    const n = Date.now(); if (inV) { if (!inCamp()) inV = 0; else { let c = false; try { c = !window.TP || !TP.calm || TP.calm(); } catch (e) { } calm = c ? calm + 1 : 0; if (calm > 4 || n - inV > 15000) { inV = 0; title(); } } }
    if (logV && (n - logV > 20000 || !SRV.acct || inCamp() || SRV.room || ONM.active || stay || winOn() || G && !G.cmp && menu.classList.contains('hide'))) logV = 0;
    document.body.classList.toggle('campin', !!(inV || logV || document.body.classList.contains('tocmpl')));
  }
  let left = 0;/* when a match was left */
  function veil() { const w = winOn(), on = (AUTO || went) && !stay && up() && beat(3) && !inCamp() && !menu.classList.contains('hide') && !(SRV.room && !SRV.solo && !ONM.active && !w && Date.now() - left > 3000); document.body.classList.toggle('tocmp', on); document.body.classList.toggle('tocmpl', on && !w); cover(); }

  /* the pause menu: from the camp to the main menu; and leaving a match means leaving its room as well */
  { const f = pzRender; pzRender = function () { const r = f.apply(this, arguments), b = $('pzl'); if (!b) return r; if (inCamp()) { b.textContent = 'Main menu'; if (!$('pzpm')) { const m = b.cloneNode(false); m.id = 'pzpm'; m.textContent = 'Private match'; m.onclick = () => { pauseClose(); setTimeout(() => { if (inCamp()) show('pm', () => gate(S.gm == 'tdm' ? 'tdm' : '')); }, 0); }; b.before(m); } b.onclick = () => { pauseClose(); stay = 1; cid = 0; srvSend({ ctl: 'cl' }); G = null; showMenu(''); }; }
    else { const o = b.onclick; b.onclick = function () { const sure = b.dataset.sure; if (sure) left = Date.now(); const x = o.apply(this, arguments); if (sure && SRV.acct && beat(3) && (AUTO || went)) { loadShow(1); setTimeout(() => { onl.classList.remove('on'); if (SRV.room) { srvSend({ ctl: 'leave' }); srvToLobby(); } setTimeout(() => { if (!want) loadShow(0); }, 4000); }, 80); } else if (sure && mapHome()) toMap(); return x; }; } return r; }; }

  /* ---------- in and out ---------- */
  function go() { if (!up() || SRV.room || ONM.active || want) return; want = Date.now(); loadShow(1); audio(); srvSend({ ctl: 'cj' }); }
  /* a gate was used: the camp is left now; when the player is done they come back */
  function leave() { if (!inCamp()) return; shut(); cid = 0; srvSend({ ctl: 'cl' }); G = null; showMenu(''); }
  for (const n of ['startCampaign', 'mpFind', 'gwStart']) { const f = window[n]; if (typeof f == 'function') window[n] = function () { leave(); return f.apply(this, arguments); }; }
  const busy = own => !up() || SRV.room && !(own && SRV.solo && !solo) || ONM.active || SRV.busy || MPF || LVW || SOFT || PK || menu.classList.contains('hide') || ['camp', 'onl', 'mpf', 'res', 'gwp'].some(i => { const e = $(i); return e && e.classList.contains('on'); }) || cwEl.classList.contains('on') || G && G.cine || document.querySelector('#pod.on');
  const AUTO = /[?&]go=1/.test(location.search) || !/[?&](server|nogate)=/.test(location.search); let first = 1, look = 0, idle = 0, idle2 = 0;
  { const f = srvMsg; srvMsg = function (m) {
    if (m && /^c(in|new|s|full)$/.test(m.ctl)) { camp(m); return; } const r = f.apply(this, arguments);
    if (m && m.ctl == 'auth') { if (!m.name && !m.quiet) { first = 1; begun = went = stay = 0; mset(0); map.classList.remove('on'); if (inCamp()) { G = null; showMenu(''); } } else if (m.name && first) { first = 0; if (AUTO) { logV = Date.now(); cover(); begin(); } } }
    if (m && m.ctl == 'room') stay = 0;
    return r; }; }
  /* what signing in opens */
  function begin() { let n = 0; const t = setInterval(() => { if (++n > 100 || SRV.room || ONM.active || inCamp() || G && G.cine) { clearInterval(t); begun = 1; return; } if (!up() || SRV.busy || !(window.TP && TP.start) || !$('cgb') || !(S.camp && S.camp.done)) return; clearInterval(t);
    begun = 1; if (!beat(1)) startCampaign(1); else if (!beat(3)) $('campb').click(); else go(); }, 150); }
  /* until level 3 is beaten the campaign map is home: there is no way from it to the menu, only to the settings, which lead back to it */
  let begun = 0; const mapHome = () => begun && AUTO && SRV.acct && SRV.prof && !beat(3), mset = on => { document.body.classList.toggle('mapset', !!on); document.body.classList.toggle('cmpw', !!on); bx.title = 'Back to the ' + (on ? 'map' : 'camp'); bx.setAttribute('aria-label', bx.title); };
  function toMap() { mset(0); if (PK) closePick(); $('campb').click(); }
  { const b = $('campx'), f = b.onclick; b.onclick = function () { if (!mapHome()) return f.apply(this, arguments); map.classList.remove('on'); menu.classList.remove('hide'); mset(1); const t = document.querySelector('#phtabs [data-t=match]'); if (t) t.click(); try { fitMenu(); } catch (e) { } }; }
  const bt = document.createElement('button'); bt.id = 'cmb'; bt.textContent = 'Imp Camp'; bt.onclick = go;
  setInterval(() => {
    const bar = $('phbar'); if (bar && $('cgb') && $('cgb').parentNode === bar && bt.parentNode !== bar) $('cgb').before(bt); bt.style.display = SRV.acct && beat(3) ? '' : 'none'; if (bar) bar.classList.toggle('five', !bt.style.display);
    /* once level 3 is beaten the camp is home: leaving a match, a level or the campaign map leads there */
    const home = (AUTO || went) && !stay && SRV.acct && beat(3); if (map.classList.contains('on')) stay = 0;
    const mh = mapHome(), cx = $('campx'), tx = mh ? 'Settings' : 'Back'; if (cx.textContent !== tx) cx.textContent = tx; if (!mh && document.body.classList.contains('mapset')) mset(0);
    if (mh && !document.body.classList.contains('mapset') && !busy(1)) { if (++idle2 > 1) { idle2 = 0; toMap(); } } else idle2 = 0;
    if (cid && !inCamp()) { cid = 0; srvSend({ ctl: 'cl' }); }
    const n = Date.now();
    if (want && n - want > 12000) { want = 0; stay = 1; loadShow(0); srvToast('The camp did not answer. Please try again.'); }
    if (inCamp() && up()) { if (SRV.ws !== sock) { sock = SRV.ws; cid = 0; heard = n; srvSend({ ctl: 'cj' }); }/* the connection was lost and is back */ else if (n - heard > 6000) { heard = n; srvSend({ ctl: 'cj', not: G.cmpN }); }/* nothing heard: this camp is stuck, ask for another */ }
    /* a match against bots, or a sandbox alone, was left: its room is not needed any more */
    if (solo && (ONM.active || n - solo > 25000)) { solo = 0; if (!LVW) loadShow(0); }
    if (home && SRV.room && SRV.solo && !solo && !ONM.active && SRV.started && !menu.classList.contains('hide') && !resEl.classList.contains('on') && !document.querySelector('#pod.on') && !cwEl.classList.contains('on')) { if (++idle > 3) { idle = 0; onl.classList.remove('on'); srvSend({ ctl: 'leave' }); srvToLobby(); } } else idle = 0;
    look = home && !want && !inCamp() && !busy() ? look + 1 : 0; if (look > 1) { look = 0; go(); }
  }, 300);
  /* level 3 is beaten: its hole leads straight into the camp */
  window.cmpHome = () => { if (!up() || !beat(3)) return false; went = 1; stay = 0; left = Date.now(); loadShow(1); onl.classList.remove('on'); if (SRV.room) { srvSend({ ctl: 'leave' }); srvToLobby(); } setTimeout(() => { if (!want && !inCamp()) loadShow(0); }, 6000); return true; };
  window.cmpGo = go; window.cmpSt = () => ({ cid, stay, want, n: seat.size, camp: G && G.cmpN, cover: !!(inV || logV) });
})();
