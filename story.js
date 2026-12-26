/* ======== STORY SCENES: the intro before level 1 and a short scene after every boss level of the campaign.
   They are filmed in the game itself: each shot builds a real level map, clears it, puts actors on it and moves the camera; no level logic runs.
   A scene plays once by itself (after the win card, on the way to the map or the next level) and again from the card's Story button. Any key, tap or controller button moves the talk on; Skip or Esc ends the scene.
   The 3D camera reads CINE.cam (third-person.js); the normal view is centred on the same spot. ======== */
var CINE = null, CINESHADE = null;
if (!DED) (function () {
  const KEY = 'ia_story', seen = k => { try { return JSON.parse(localStorage.getItem(KEY) || '[]').includes(k); } catch (e) { return false; } }, mark = k => { try { const l = JSON.parse(localStorage.getItem(KEY) || '[]'); if (!l.includes(k)) l.push(k); localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) { } };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k), up = s => s.toUpperCase();
  /* ---------- the picture's frame: two bars, a caption, a title, the black between shots and the Skip button ---------- */
  const css = document.createElement('style'); css.textContent = '#cine{display:none;position:fixed;inset:0;z-index:128;touch-action:none;user-select:none;-webkit-user-select:none;cursor:default}body.cine #cine{display:block}body.cine #touch,body.cine #jz,body.cine #phpz,body.cine #cmsg,body.cine #chold,body.cine #chbd,body.cine #tpside,body.cine #tpwo{visibility:hidden!important}'
    + '#cine i{position:absolute;left:0;right:0;background:#000;display:block}#cineF{position:absolute;inset:0;background:#000}#cineC{position:absolute;left:16px;right:16px;text-align:center;font:italic 18px Georgia,serif;color:#f0e2c4;text-shadow:0 2px 4px #000;transition:opacity .35s;opacity:0}#cineT{position:absolute;left:0;right:0;text-align:center;font:bold clamp(26px,6vw,54px) "Trebuchet MS",sans-serif;letter-spacing:3px;color:#ffd23f;text-shadow:0 3px 0 #3a1c00,0 0 22px #000;transition:opacity .6s;opacity:0}'
    + '#cineS{position:absolute;right:calc(12px + env(safe-area-inset-right,0px));top:calc(8px + env(safe-area-inset-top,0px));min-width:72px;height:44px;padding:0 16px;font:bold 15px "Trebuchet MS",sans-serif;color:#e8dccb;background:rgba(20,16,14,.75);border:2px solid #6a5a50;border-radius:10px;cursor:pointer;touch-action:manipulation}'; document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'cine'; el.innerHTML = '<div id="cineF"></div><i></i><i></i><div id="cineT"></div><div id="cineC"></div><button id="cineS">Skip</button>'; document.body.appendChild(el);
  const [barA, barB] = el.querySelectorAll('i'), eF = el.querySelector('#cineF'), eC = el.querySelector('#cineC'), eT = el.querySelector('#cineT'), eS = el.querySelector('#cineS');
  function frameBars() { const r = cv.getBoundingClientRect(), h = Math.round(cl(r.height * .1, 38, 84)); if (CINE) CINE.bar = h * VH / Math.max(1, r.height); barA.style.top = 0; barA.style.height = Math.max(0, r.top) + h + 'px'; barB.style.top = 'auto'; barB.style.bottom = 0; barB.style.height = Math.max(0, innerHeight - r.bottom) + h + 'px'; eC.style.top = r.bottom - h + Math.max(4, h / 2 - 13) + 'px'; eT.style.top = r.top + r.height * .36 + 'px'; }

  /* ---------- actors ---------- */
  const COLS = { Diggler: '#8a5a2b', Skrrt: '#4f7a36', Swoop: '#3d7a1c', Sett: '#6a5acd', Panzer: '#2f7a68', Grudge: '#b3261e', Glutt: '#b07a10', Galvic: '#b8501e' };
  const other = nm => CHARS[CHR[0]] && CHARS[CHR[0]].n == nm ? nm == 'Swoop' ? 'Diggler' : 'Swoop' : nm;
  function add(C, id, kind, x, y, o) {
    o = o || {}; const a = { id, kind, path: [], sp: o.sp || (kind.startsWith('imp') || kind == 'ally' ? 3.4 : 2.4), h: o.h || 1.25, nm: o.nm || { rat: 'RAT', tod: 'TOAD' }[kind] || up(id), col: o.col || '#6a4a3a' }, p0 = G.ps[0];
    if (kind == 'me') { a.o = p0; p0.alive = true; a.nm = C.solo ? up(C.solo) : up(NAMES[0] || 'You') + ' (you)'; a.col = '#1f6fb2'; }
    else if (kind == 'ally' || kind.startsWith('imp:')) { const i = G.ps.length, nm = kind == 'ally' ? C.allyN || other('Swoop') : other(kind.slice(4)); zSlot(i, nm); a.o = Object.assign({}, p0, { i, human: false, alive: true, hearts: [], team: undefined }); G.ps.push(a.o); a.nm = up(nm); a.col = COLS[nm] || '#6a4a3a'; }
    else if (kind == 'gk') { a.o = G.gk = { x, y, nx: x, ny: y, pr: 0, fx: x, fy: y, t: 1e9, intro: 0, st: 0, sm: 0, tgt: null, hoard: 0, kills: 0, state: 'run', dead: 0, face: 1, prev: null, ph: 0, stuck: 0 }; a.h = o.h || 2.6; }
    else if (kind == 'kbs') { a.o = Object.assign({ x, y, rx: x, ry: y, alive: true, dead: 0, hp: 100, max: 100, sw: 0, fl: 0, ban: 0, drop: 0, fx: 0, fy: 1, px: x, py: y }, o.m); (G.bosses = G.bosses || []).push(a.o); a.h = o.h || 2.4; }
    else { a.o = cMon(kind, x, y, Object.assign({ px: x, py: y, mv: 9e9, calm: 1 }, o.m)); if (o.tn) { a.o.tn = o.tn; const t = TNT[o.tn]; if (t && t.sc && !(o.m && o.m.sc)) a.o.sc = t.sc; } a.o.wb = 0; G.mons.push(a.o); a.o.t = 1 + G.mons.length; }
    put(a, x, y); face(a, o.fx || 0, o.fy === undefined ? o.fx ? 0 : 1 : o.fy); if (o.dead) die(a); C.act[id] = a; return a;
  }
  function pos(a) { const o = a.o; return a.kind == 'gk' ? { x: o.fx, y: o.fy } : { x: o.rx, y: o.ry }; }
  function put(a, x, y) { const o = a.o; if (a.kind == 'gk') { o.fx = x; o.fy = y; } else { o.rx = o.px = x; o.ry = o.py = y; } o.x = Math.round(x); o.y = Math.round(y); }
  function face(a, dx, dy) { const o = a.o, l = Math.hypot(dx, dy); if (!l || a.kind == 'gk') return; dx /= l; dy /= l; o.lfx = dx; o.lfy = dy; const r = v => Math.abs(v) < .38 ? 0 : Math.sign(v); o.fx = r(dx); o.fy = r(dy); }
  function die(a) { const o = a.o; a.path = []; if (a.kind == 'gk') { o.state = 'dead'; o.dead = 2.2; a.sink = 1; return; } o.alive = false; o.dead = a.kind == 'kbs' ? 1.3 : KHUM[a.kind] ? .27 : .34; }
  function walk(C, a, dt) {
    if (!a.path.length) return; const o = a.o; let d = a.sp * dt, { x, y } = pos(a); while (d > 0 && a.path.length) { const [tx, ty] = a.path[0], l = Math.hypot(tx - x, ty - y); if (l > .01) face(a, tx - x, ty - y); if (l <= d) { x = tx; y = ty; d -= l; a.path.shift(); } else { x += (tx - x) / l * d; y += (ty - y) / l * d; d = 0; } }
    put(a, x, y); if (a.kind == 'me' || G.ps.includes(o)) { o.mt = performance.now() / 1000; o.dv = null; } a.stp = (a.stp || 0) - dt; if (a.stp <= 0 && a.h > 2) { a.stp = .55; if (a.kind != 'ovl') try { sfx('stone', x, y); } catch (e) { } }
  }

  /* ---------- the Overlord: a great cloud of dark smoke with a pair of clawed hands (npc/overlord/hands.webp: four pictures, the fingers closing). Drawn here for both views; the 3D camera stands the picture up ---------- */
  MON.ovl = { hp: 100, rw: 0, xp: 0, nm: 'The Overlord' }; const HND = new Image(); let puffs = null; const handsUp = () => HND.complete && HND.naturalWidth > 0;
  const PUFFC = [['#a58cc4', '#5b4679', '#2a1c3c'], ['#7d669e', '#40305a', '#1c1229'], ['#4c3a66', '#271b39', '#120b1c']];
  function puffArt() { let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; return PUFFC.map(C => [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = c.height = 96; const q = c.getContext('2d'); for (let k = 0; k < 15; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * 23, R = 13 + r() * 12, x = 48 + Math.cos(a) * d, y = 48 + Math.sin(a) * d, m = q.createRadialGradient(x - R * .3, y - R * .4, 0, x, y, R); m.addColorStop(0, C[0]); m.addColorStop(.45, C[1]); m.addColorStop(1, C[2] + '00'); q.globalAlpha = .8; q.fillStyle = m; q.beginPath(); q.arc(x, y, R, 0, 7); q.fill(); } return c; })); }
  function drawOvl(m) {
    if (!HND.src) HND.src = 'npc/overlord/hands.webp'; if (!puffs) puffs = puffArt(); const nw = performance.now(), dt = Math.min(.1, (nw - (m.nw || nw)) / 1000), t = nw / 1000, to = (k, v, w) => { m[k] = m[k] === undefined ? v : m[k] + (v - m[k]) * Math.min(1, dt * w); return m[k]; }; m.nw = nw;
    if (m.wu > 0 && !(m.wu0 > 0)) m.at0 = nw; m.wu0 = m.wu; const hitU = m.at0 ? (nw - m.at0) / 700 : 9, talk = !!(G.bub && CINE && CINE.act[G.bub.who] && CINE.act[G.bub.who].o === m), px = m.px0 === undefined ? m.rx : m.px0, py = m.py0 === undefined ? m.ry : m.py0, vx = dt ? (m.rx - px) / dt : 0, vy = dt ? (m.ry - py) / dt : 0; m.px0 = m.rx; m.py0 = m.ry;
    const slp = to('kS', m.sleep ? 1 : 0, 3), tk = to('kT', talk || hitU < 1 ? 1 : 0, 6), lean = to('kL', Math.max(-1, Math.min(1, vx / 5)), 5), run = to('kR', Math.min(1, Math.hypot(vx, vy) / 4), 5), H = (112 - 44 * slp) * (1 + .035 * Math.sin(t * (m.sleep ? 1.3 : 2.3)) + .07 * tk), WD = 47 + 9 * slp + 3 * tk;
    g.save(); g.translate(m.rx * T + 20, m.ry * T + 30); g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(0, 0, 50, 15, 0, 0, 7); g.fill();
    /* the cloud: dark at the back, lighter in front, every puff climbing out of the floor, swelling and thinning at the top */
    const N = 40, spd = .2 + .12 * tk + .1 * run - .09 * slp; m.ph0 = (m.ph0 || 0) + dt * spd; const P = []; for (let i = 0; i < N; i++) { const l = i < 15 ? 2 : i < 29 ? 1 : 0, u = (m.ph0 * (1 + .25 * (i % 3)) + i * .6180339) % 1, w = Math.sin(Math.min(1, u * 1.15 + .2) * Math.PI) * .75 + .3, a = i * 2.39996 + t * (.35 + .25 * tk) * (l == 1 ? -1 : 1), x = Math.cos(a) * WD * w * (l == 2 ? .75 : l ? .95 : .7) - lean * 34 * u * u, y = -8 - u * H + Math.sin(a) * 9, R = (l == 2 ? 41 : l ? 33 : 24) * (.72 + .5 * Math.sin(u * Math.PI)); P.push([l, i % 3, x, y, R, Math.min(1, u * 6, (1 - u) * 3.2) * (l == 2 ? 1 : l ? .95 : .75), a]); }
    for (const l of [2, 1, 0]) { for (const [L, v, x, y, R, al, a] of P) if (L == l) { g.globalAlpha = al; g.save(); g.translate(x, y); g.rotate(a * .35); g.drawImage(puffs[l][v], -R, -R, R * 2, R * 2); g.restore(); } if (l == 1) { g.save(); g.globalCompositeOperation = 'lighter'; const k = .16 + .3 * tk + .05 * Math.sin(t * 5), q = g.createRadialGradient(-lean * 10, -H * .5, 2, -lean * 10, -H * .5, 40); q.addColorStop(0, `rgba(170,80,255,${k * (1 - .7 * slp)})`); q.addColorStop(1, 'rgba(120,40,220,0)'); g.globalAlpha = 1; g.fillStyle = q; g.fillRect(-60, -H - 20, 120, H + 20); g.restore(); } }
    /* the hands: resting and drumming, thrown wide when he speaks, brought down together when he strikes */
    if (handsUp()) for (const s of [-1, 1]) { const w = t * 2.1 + s * .8, sl = hitU < 1 ? hitU < .35 ? Math.sin(hitU / .35 * 1.57) : Math.cos(Math.min(1, (hitU - .35) / .2) * 1.57) : 0, dn = hitU >= .35 && hitU < 1 ? Math.sin(Math.min(1, (hitU - .35) / .15) * 1.57) * (1 - Math.max(0, (hitU - .7) / .3)) : 0, up = Math.max(0, tk * (.72 + .28 * Math.sin(t * 5.3 + s)) * (hitU < 1 ? 0 : 1)); const x = s * (36 + 16 * up + 6 * sl - 12 * dn + 3 * Math.sin(w * .6)) - lean * 8 + (run > .3 ? lean * 20 * run : 0), y = -H * (.6 - .16 * slp) - 22 * up - 26 * sl + 12 * dn + 3 * Math.sin(w), an = -s * (.28 + 1.55 * up + 2.1 * sl - .1 * dn + .06 * Math.sin(w * 1.3)) * (1 - .6 * slp), f = Math.max(0, Math.min(3, Math.round(slp > .5 ? 1.4 : hitU < 1 ? (sl > .4 ? 0 : 3) : up > .4 ? 1.5 + 1.5 * Math.sin(t * 6 + s) : .9 + .9 * Math.sin(t * 2.6 + s * 1.1)))), h = 86;
      g.globalAlpha = 1; g.save(); g.translate(x, y); g.scale(-s, 1); g.rotate(an * -s); g.drawImage(HND, f * 160, 0, 160, 240, -h * .667 * .22, -4, h * .667, h); g.restore(); /* smoke round the wrist, so the hand grows out of the cloud */ for (let k = 0; k < 4; k++) { const a = t * .9 + k * 1.57 + s, R = 20 + 3 * Math.sin(a * 1.7); g.globalAlpha = .85; g.drawImage(puffs[k & 1][k % 3], x - s * 5 + Math.cos(a) * 6 - R, y - 1 + Math.sin(a) * 5 - R, R * 2, R * 2); } }
    g.restore();
  }
  { const _d = drawMons; drawMons = function () { const l = G && G.mons, o = G && G.cine && l && l.filter(m => m.k == 'ovl'); if (!o || !o.length) return _d.apply(this, arguments); G.mons = l.filter(m => m.k != 'ovl'); try { _d.apply(this, arguments); } finally { G.mons = l; } for (const m of o) if (vs(Math.round(m.rx), Math.round(m.ry))) drawOvl(m); }; }

  /* ---------- what a shot can do ---------- */
  function kit(C) {
    const A = id => C.act[id] || { o: {}, path: [], h: 1 };
    const c = {
      a: A, at: id => pos(A(id)),
      go(id, ...pts) { const a = A(id); let sp = pts.length && typeof pts[pts.length - 1] == 'number' ? pts.pop() : 0; if (sp) a.sp = sp; a.path = pts.slice(); return () => !a.path.length; },
      arr: (...ids) => () => ids.every(i => !A(i).path.length),
      look(id, x, y) { const a = A(id); if (typeof x == 'string') { const p = pos(a), q = pos(A(x)); x = q.x - p.x; y = q.y - p.y; } face(a, x, y); },
      say(id, txt, s) { const a = A(id); G.bub = { who: id, nm: a.nm, col: a.col, txt, t0: performance.now() }; try { sfx('talk', C.ear.x, C.ear.y, true); } catch (e) { } C.skipT = 0; const end = C.t + (s || 1.35 + txt.length * .058); return () => { if (C.t < end && !(C.skipT && C.t > .25)) return false; C.skipT = 0; G.bub = null; return true; }; },
      cap(t) { eC.textContent = t || ''; eC.style.opacity = t ? 1 : 0; }, dark(k) { C.dk = k || 0; }, title(t) { if (t) eT.textContent = t; eT.style.opacity = t ? 1 : 0; },
      cut(x, y, hd, yaw, hp, z) { C.mv = null; Object.assign(C.cam, { x, y, hd: hd || 9, yaw: yaw || 0, hp: hp || .8, z: z || .5 }); },
      pan(s, x, y, hd, yaw, hp, z) { const f = Object.assign({}, C.cam), t = { x, y, hd: hd || f.hd, yaw: yaw === undefined ? f.yaw : yaw, hp: hp || f.hp, z: z || f.z || .5 }; C.mv = { f, t, a: C.t, s }; return () => !C.mv; },
      snd(k, x, y) { try { sfx(k, x === undefined ? C.ear.x : x, y === undefined ? C.ear.y : y, true); } catch (e) { } },
      boom(x, y, r) { r = r || 1; for (let j = -r; j <= r; j++)for (let i = -r; i <= r; i++)if (Math.abs(i) + Math.abs(j) <= r && G.grid[y + j] && G.grid[y + j][x + i] === 0) G.fl.push({ x: x + i, y: y + j, t: .45, o: null, d: 0, wt: 'fire' }); c.snd('boom', x, y); c.shake(.7); smokePuff(x, y, 1.6); },
      fire(x, y, t) { G.fl.push({ x, y, t: t || 9, o: null, d: 0, wt: 'fire', c: '#ff6a1f' }); }, puff(x, y, k) { smokePuff(x, y, k || 1); }, shake(k) { if (window.TP) TP.shake = Math.max(TP.shake || 0, k || .6); C.shk = Math.max(C.shk || 0, k || .6); },
      dig(id, x, y) { const a = A(id); a.o.digN = (a.o.digN | 0) + 1; a.o.digT = a.o.digS = performance.now(); if (x !== undefined && G.grid[y][x] >= 2) { const s = G.hp[y][x]; hit(x, y, s + 1, null); G.grid[y][x] = 0; G.mc[y][x] = 0; } else c.snd('dirt', ...Object.values(c.at(id))); },
      atk(id) { const a = A(id), o = a.o; if (a.kind == 'kbs') o.sw = .5; else if (a.kind == 'gk') o.swg = 1; else o.wu = KHUM[a.kind] ? KHUM[a.kind].wu : .28; }, use(id) { const o = A(id).o; o.useN = (o.useN | 0) + 1; }, die: id => die(A(id)), rise(id) { const o = A(id).o; o.alive = true; o.dead = 0; },
      add: (id, kind, x, y, o) => add(C, id, kind, x, y, o), rid(id) { const a = A(id), q = l => { const i = (l || []).indexOf(a.o); if (i >= 0) l.splice(i, 1); }; q(G.mons); q(G.bosses); if (a.o !== G.ps[0]) q(G.ps); if (a.kind == 'gk') G.gk = null; delete C.act[id]; },
      gold(x, y, v) { G.tr.push({ x, y, v: v || 75 }); }, ungold(x, y, r) { G.tr = G.tr.filter(t => Math.hypot(t.x - x, t.y - y) > (r || .6)); }, map: f => f(G), C
    }; return c;
  }

  /* ---------- running a scene ---------- */
  function build(C) {
    const s = C.shots[C.i]; if (cChrSwap) cRestoreChr(); if (typeof s.map == 'function') s.map(); else { newCampaign(s.map); } if (C.solo) cForceImp(C.solo); else if (typeof s.map == 'number') { const f = cLvImp(s.map); if (f) cForceImp(f); }
    C.allyN = G.ps[1] && NAMES[1]; const p = G.ps[0]; G.ps.length = 1; Object.assign(p, { alive: !!0, hp: 100, inv: 0, hearts: [], human: true });
    Object.assign(G, { cine: C, fogOn: false, mons: [], bosses: [], gobs: [], mimics: [], gk: null, cGol: null, kboss: null, worm: null, hold: null, bub: null, lbub: [], exit: null, zcr: null, snpc: null, dist: [], traps: [], bombs: [], fl: [], notes: [], zsb: null, zteam: null, over: false, evb: null }); if (G.tw) G.tw.boss = G.tw.rival = null; if (G.cp) { G.cp.q = []; G.cp.tq = []; }
    C.act = {}; C.cam = { x: p.x, y: p.y, yaw: 0, hp: .8, hd: 9, z: .5 }; C.mv = null; C.wait = null; C.t = 0; C.st = 'load'; C.lt = 0; C.skipT = 0; C.ear = { x: p.x, y: p.y, rx: p.x, ry: p.y, i: 0, fx: 0, fy: 0, alive: true };
    eC.style.opacity = eT.style.opacity = 0; C.dk = 0; C.c = kit(C); C.gen = s.go(C.c); C.wait = C.gen.next().value; /* a shot's first yield comes after its actors and camera are set */ aim(C, 0); cv.style.display = ''; document.getElementById('menu').classList.add('hide'); touchUpdate(); frameBars();
  }
  /* are the models of this shot here (the 3D camera), so nobody pops up late? */
  function ready() { try { if (G.mons.some(m => m.k == 'ovl') && !handsUp()) { if (!HND.src) HND.src = 'npc/overlord/hands.webp'; return false; } if (window.TP && TP.g === G && TP.castUp) return TP.castUp(); return G.ps.every(p => { const d = dgOf(p.i); return !d || d.ok; }); } catch (e) { return true; } }
  function aim(C, dt) { const m = C.mv, q = C.cam; if (m) { const k = ease(cl((C.t - m.a) / m.s, 0, 1)); for (const n in m.t) q[n] = m.f[n] + (m.t[n] - m.f[n]) * k; if (C.t - m.a >= m.s) C.mv = null; } Object.assign(C.ear, { x: q.x, y: q.y, rx: q.x, ry: q.y }); C.shk = Math.max(0, (C.shk || 0) - dt * 2); const j = () => (Math.random() - .5) * C.shk * 14; if (!(window.TP && TP.on)) Z = cl(VH / (T * TYS * (q.hd * (VW < VH ? 1.15 : .85) + 1.5 + (q.z - .5) * 1.6)), .35, 2.4); G.cam.x = q.x * T + 20 - VW / Z / 2 + j(); G.cam.y = (q.y - (q.z - .5) * 1.3) * T + 20 - VH / (Z * TYS) / 2 + j(); }
  function next(C) { let n = 0; while (n++ < 60) { const w = C.wait; if (typeof w == 'number') { if (C.wT === undefined) C.wT = C.t + w; if (C.t < C.wT) return false; C.wT = undefined; } else if (typeof w == 'function' && !w()) return false; const r = C.gen.next(); if (r.done) return true; C.wait = r.value; } return false; }
  function tick(dt) {
    const C = CINE; C.age += dt; if (C.st == 'wait') { if (!ONM.active || C.age > 4) { C.i = 0; build(C); } return; } if (!G || G.cine !== C) return;
    if ((C.fb = (C.fb || 0) - dt) < 0) { C.fb = .4; frameBars(); }
    if (C.st == 'load') { C.lt += dt; if (C.lt > .3 && (ready() || C.lt > 5)) C.st = 'run'; } else {
      C.t += dt; for (const id in C.act) { const a = C.act[id], o = a.o; walk(C, a, dt); if (o.wu > 0) o.wu = Math.max(0, o.wu - dt); if (o.sw > 0) o.sw = Math.max(0, o.sw - dt); if (o.swg > 0) o.swg = Math.max(0, o.swg - dt); if (a.sink && o.dead > .02) o.dead = Math.max(.02, o.dead - dt); }
      G.fl = G.fl.filter(f => (f.t -= dt) > 0); G.notes = G.notes.filter(f => (f.t -= dt) > 0); if (C.st == 'run' && next(C)) C.st = 'out'; if (C.st == 'out' && C.k0 >= 1) { if (++C.i < C.shots.length) build(C); else return finish(); }
    }
    aim(C, dt); C.k0 = cl((C.k0 === undefined ? 1 : C.k0) + (C.st == 'run' ? -dt / .55 : dt / .45), 0, 1); eF.style.opacity = C.k0; if (C.st == 'quit' && C.k0 >= 1) finish();
  }
  function finish() { const C = CINE; if (!C) return; CINE = null; document.body.classList.remove('cine'); if (G) G.bub = null; G = null; cv.style.display = 'none'; resizeView(); try { cRestoreChr(); } catch (e) { } musicStop(); touchUpdate(); try { C.done(); } catch (e) { errBanner(e); } }
  function play(k, done) {
    if (CINE || !SCENES[k]) { done(); return; } mark(k); audio(); paused = false; if (G && G.hold) clrHold(); CINE = { k, done, shots: SCENES[k], i: 0, st: 'wait', age: 0, act: {}, k0: 1, solo: k == 'intro' ? 'Diggler' : null }; eF.style.opacity = 1; eC.style.opacity = eT.style.opacity = 0; G = null; document.body.classList.add('cine'); try { document.activeElement.blur(); } catch (e) { }
    if (!MUS) try { musicNext(); } catch (e) { } if (!ONM.active) build(CINE);
  }
  const skip = () => { const C = CINE; if (C && C.age > .25) { if (C.st == 'wait') finish(); else C.st = 'quit'; } }, on = () => { const C = CINE; if (C && C.st == 'run') C.skipT = 1; };

  /* ---------- hooks: while a scene plays, nothing of the game itself runs ---------- */
  const _u = update; update = function (dt) { if (!CINE) return _u.apply(this, arguments); try { tick(dt); } catch (e) { errBanner(e); finish(); } };
  const _pp = padPoll; let pb = [1]; padPoll = function () { if (!CINE) return _pp.apply(this, arguments); let b = []; try { for (const g of navigator.getGamepads ? navigator.getGamepads() : []) if (g) { b = g.buttons.map(q => q.pressed ? 1 : 0); break; } } catch (e) { } const e = i => b[i] && !pb[i]; if (CINE.age > .3) { if (e(8) || e(9)) skip(); else if (b.some((v, i) => v && !pb[i])) on(); } pb = b; padPrev = b.slice(); /* the button that ended the scene is not pressed again in the window after it */ };
  const _po = pauseOpen; pauseOpen = function () { if (!CINE) return _po.apply(this, arguments); };
  const _ms = showMenuSoft; showMenuSoft = function () { if (!CINE) return _ms.apply(this, arguments); }; /* the finished level's room closes while the scene plays */
  const _li = listener; listener = function () { return CINE && G && G.cine ? CINE.ear : _li.apply(this, arguments); };
  const _dh = drawHud; drawHud = function () { if (!(G && G.cine)) return _dh.apply(this, arguments); shade(); };
  /* night: a blue shade over the picture, under the speech bubbles (both views) */
  const shade = CINESHADE = () => { const k = CINE && CINE.dk; if (k) { g.save(); g.globalAlpha = k; g.fillStyle = '#070b2c'; g.fillRect(0, 0, VW, VH); g.restore(); } };
  const _bo = bubObs; bubObs = function () { return G && G.cine ? [] : _bo.apply(this, arguments); };
  const _sa = cSpeakerAt; cSpeakerAt = function (who) { const a = G && G.cine && G.cine.act[who]; if (!a) return G && G.cine ? { x: G.cine.cam.x, y: G.cine.cam.y, h: 1 } : _sa.apply(this, arguments); const p = pos(a); return window.TP && TP.g === G && TP.on ? { x: p.x, y: p.y, h: a.h } : { x: p.x, y: p.y - (a.h - 1.2) * .8, h: a.h }; };
  addEventListener('keydown', e => { if (!CINE || e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key)) return; e.stopImmediatePropagation(); e.preventDefault(); if (e.repeat) return; if (e.key == 'Escape') skip(); else on(); }, true);
  el.addEventListener('pointerdown', e => { if (e.target !== eS) on(); }); eS.onclick = e => { e.stopPropagation(); skip(); }; el.addEventListener('contextmenu', e => e.preventDefault());

  /* ---------- when a scene plays ---------- */
  let off = null; const keyOf = lv => lv == 1 ? 'intro' : lv;
  window.cineOffer = function (lv, won) { off = null; const k = keyOf(lv), go = document.getElementById('cwgo'); if (!won || !SCENES[k] || !go) return; off = { k }; if (!document.getElementById('cwst')) (document.getElementById('cwnx') || go).insertAdjacentHTML('afterend', ' <button id="cwst">Story</button>'); };
  { const _w = campWin; campWin = function () { const g = G, was = g && g.over, r = _w.apply(this, arguments); if (g && !was && g.over && cwEl.classList.contains('on')) cineOffer(g.camp, 1); return r; }; }
  { const _f = campFail; campFail = function () { off = null; return _f.apply(this, arguments); }; }
  cwEl.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'), o = off; if (!b || !o || CINE) return; const stop = () => { e.stopImmediatePropagation(); e.preventDefault(); cwEl.classList.remove('on'); }; if (b.id == 'cwst') { stop(); play(o.k, () => cwEl.classList.add('on')); } else if ((b.id == 'cwgo' || b.id == 'cwnx') && !seen(o.k) && o.k != 'intro') { stop(); play(o.k, () => b.click()); } }, true);
  { const _sc = startCampaign; startCampaign = function (lv) { if (lv !== 1 || ONM.active || CINE || seen('intro')) return _sc.apply(this, arguments); const cp = document.getElementById('camp'); play('intro', () => { showMenu(''); _sc(1); }); }; }
  window.cinePlay = (k, done) => play(k, done || (() => showMenu(''))); window.cineSkip = skip; window.cineKeys = () => Object.keys(SCENES);

  /* ======================== THE STORY ======================== */
  const S1 = (map, go) => ({ map, go });
  /* the Overlord's mine: a hall with a throne, dirt all round, and a way out to the east that is not there yet */
  function mine() {
    const M = cMap(37, 21, 2); cRect(M, 4, 4, 22, 14, 0); cRect(M, 11, 3, 15, 3, 0); for (const [x, y] of [[7, 7], [19, 7], [7, 12], [19, 12]]) cSet(M, x, y, 1); cRect(M, 27, 8, 35, 10, 0); cRect(M, 10, 2, 16, 2, 1); cRect(M, 27, 7, 35, 7, 1); cRect(M, 27, 11, 35, 11, 1); for (const [x, y] of [[2, 6], [3, 9], [23, 5], [24, 13], [9, 16], [17, 17], [13, 17]]) cSet(M, x, y, 6);
    const tr = cTr(M, [[10, 4, 100], [11, 3, 100], [12, 3, 75], [14, 3, 75], [15, 3, 100], [16, 4, 100], [11, 4, 50], [15, 4, 50], [10, 5, 50], [16, 5, 50]]); cStart(1, M, cImp(20, 9, 1, 0, {}), { tr });
  }
  const OV = { tn: 'ovl', nm: 'THE OVERLORD', col: '#5b2a86', h: 3.2 }, KG = { nm: "KING'S GUARD", col: '#44506a' };
  const SCENES = {
    /* Diggler digs for the Overlord until one night he keeps a coin */
    intro: [
      S1(mine, function* (c) {
        c.add('o', 'ovl', 13, 5, OV); c.add('me', 'me', 20, 9, { fx: 1 }); c.add('i1', 'imp:Skrrt', 5, 8, { fx: -1 }); c.add('i2', 'imp:Glutt', 9, 13, { fy: 1 }); c.add('i3', 'imp:Galvic', 17, 13, { fy: 1 }); c.cut(13, 8.5, 15, 0, .85, 1); c.cap('Deep under the mountain, the Overlord’s imps dig. Day and night.'); yield .6;
        c.pan(4.5, 13, 5.2, 10.5, 0, .75, 1.3); for (let k = 0; k < 8; k++) { c.dig(['me', 'i1', 'i2', 'i3'][k % 4]); if (k % 2) c.dig(['i2', 'i3', 'i1', 'me'][k % 4]); yield .5; } c.cap('');
        c.atk('o'); c.shake(.5); c.snd('ogre', 13, 5); yield c.say('o', 'DIG! Faster! Every coin in this mountain is MINE!');
        c.go('me', [20, 7], [16, 7], [13, 8.3]); c.pan(2, 13, 5.6, 9.6, 0, .72, 1.3); yield c.arr('me'); c.look('me', 0, -1); yield c.say('me', 'I found this one all by myself, boss. Can I...'); c.atk('o'); c.snd('ogre', 13, 5); c.shake(.5); yield c.say('o', 'MINE!');
        c.gold(13, 4, 25); c.snd('coin'); c.look('me', 0, 1); yield .5; yield c.say('me', '...keep it?');
      }),
      S1(mine, function* (c) {
        c.add('o', 'ovl', 13, 4, OV); c.a('o').o.sleep = 1; c.add('me', 'me', 20, 9, { fx: -1 }); c.gold(13, 5, 25); c.dark(.5); c.cut(16.5, 7, 10, .1, .78); c.cap('That night...'); yield 1.5; c.pan(1.6, 20.5, 9, 7, .25, .75); yield 1.2; c.cap('');
        yield c.say('me', 'A thousand coins I dug up. And not ONE of them is mine.'); c.look('me', 1, 0); yield c.say('me', 'If I can dig for him... I can dig for ME.');
        c.pan(3.2, 23.5, 9, 8, .1); c.go('me', [22, 9]); yield c.arr('me'); for (const x of [23, 24, 25, 26]) { c.dig('me'); yield .32; c.dig('me', x, 9); yield .14; yield c.go('me', [x, 9]); }
        c.a('o').o.sleep = 0; c.cut(13, 5, 9, 0, .75, 1.2); yield .35; c.atk('o'); c.shake(.9); c.snd('roar', 13, 5); yield c.say('o', 'WHO is digging without my ORDER?!'); c.cut(24, 9, 8, .1); c.look('me', -1, 0); yield c.say('me', 'ME! And from now on it is all for ME!');
        c.go('o', [13, 9], [21, 9], 5); c.go('me', [34, 9], 4.6); c.pan(2.2, 25, 8.5, 9, 0); yield 1.5; c.boom(25, 9, 1); yield .15; c.boom(24, 9, 1); c.map(g => { for (const [x, y] of [[23, 9], [24, 9], [25, 9], [26, 9]]) { g.grid[y][x] = 3; g.hp[y][x] = 240; g.mc[y][x] = 3; } }); c.snd('rockdie', 26, 9); yield 1.1;
        yield c.say('o', 'COME BACK HERE, LITTLE IMP!'); yield c.arr('me');
      }),
      S1(1, function* (c) {
        c.add('me', 'me', 1.2, 7, { fx: 1 }); c.cut(3.5, 7, 7.5, -.2, .72); yield .3; c.go('me', [4.4, 7], 2.2); yield c.arr('me'); c.look('me', 0, 1); yield c.say('me', 'No Overlord. No orders. Just me...'); c.look('me', 1, 0); c.pan(4, 9, 7, 12, 0, .85); yield c.say('me', '...and a whole mountain full of treasure that belongs to NOBODY yet.'); c.title('IMP ATTACK'); c.snd('gong'); yield 2.6; c.title();
      })],
    /* the Rock Golem is rubble; the rats take the gold */
    10: [
      S1(10, function* (c) {
        c.add('g', 'gol', 13, 8, { dead: 1 }); c.add('me', 'me', 13, 13, { fy: -1 }); c.gold(11, 9, 75); c.gold(15, 9, 75); c.gold(12, 10, 50); c.cut(13, 10, 8.5, -.15); c.map(() => cOpenNorth(13, 2)); G.exit = null; yield .3; c.go('me', [13, 11.4], 2.6); yield c.arr('me'); yield c.say('me', 'You are not breathing any more, are you? Good. Rocks should not breathe.'); yield c.say('me', 'And all of this is mine! Mine, mine, mi...');
        c.snd('hiss'); c.add('r1', 'rat', 3, 8); c.add('r2', 'rat', 23, 9); c.add('r3', 'rat', 3, 10); c.pan(1.4, 13, 9, 10.5, 0, .9); c.go('r1', [11, 9], 7); c.go('r2', [15, 9], 7); c.go('r3', [12, 10], 7); yield c.arr('r1', 'r2', 'r3'); c.ungold(11, 9); c.ungold(15, 9); c.ungold(12, 10); c.snd('coin'); c.go('r1', [10.4, 6], [13, 4], [13, 0], 6.5); c.go('r2', [15.6, 6], [13, 4], [13, 0], 6.5); c.go('r3', [10.4, 7], [13, 4], [13, 0], 6.5);
        c.look('me', 0, -1); yield c.say('me', 'HEY! That was MY gold! Get back here!'); c.go('me', [10.6, 9], [10.8, 6], [13, 4], [13, 0], 4.6); c.pan(1.6, 13, 5, 9); yield 1.5;
      }),
      S1(11, function* (c) {
        c.add('k', 'rat', 7.2, 9, { nm: 'THE RAT KING', col: '#7a4a9a', fx: -1, h: 1.6, m: { sc: 1.8 } }); for (const [i, x, y] of [[0, 5, 8], [1, 5, 10], [2, 4, 9], [3, 6.2, 11]]) c.add('r' + i, 'rat', x, y, { fx: 1 }); c.map(() => { for (let y = 8; y <= 11; y++)for (let x = 5; x <= 8; x++)if (G.grid[y][x] >= 2) { G.grid[y][x] = 0; G.hp[y][x] = 0; } }); c.gold(6, 8, 75); c.gold(6, 10, 75); c.gold(8, 8, 50); c.gold(8, 10, 100); c.cut(6, 9, 6.5, .35, .72); yield .5;
        yield c.say('k', 'Lovely. Shiny. Well done, my children.'); yield c.say('r2', 'Squeak!'); c.snd('hiss'); yield c.say('k', 'An imp is coming? HERE? Into MY warren?'); c.pan(3, 6, 9, 5.4, .6); yield c.say('k', 'Good. We were running out of cheese.');
      })],
    /* the Knight is beaten and Swoop stays */
    15: [
      S1(15, function* (c) {
        c.map(() => cOpenNorth(13, 2)); G.exit = null; c.add('k', 'kbs', 13, 8, { nm: 'THE KNIGHT', col: '#c0392b', dead: 1, h: 1.2 }); c.add('me', 'me', 12, 10.4, { fx: 1 }); c.add('s', 'imp:Swoop', 14.4, 10.4, { fx: -1 }); c.cut(13, 9.4, 7, .1, .72); yield .6;
        yield c.say('me', 'You came back for me. Nobody ever came back for me.'); yield c.say('s', 'Imps stick together. Also, that cage was ugly.'); c.look('me', 0, -1); c.look('s', 0, -1); yield c.say('k', 'The Goblin King... will hear... of this...'); c.look('me', 's'); yield c.say('me', 'Who is the Goblin King?'); c.look('s', 'me'); yield c.say('s', 'Big. Green. Owns more gold than this whole mountain.');
        yield .4; yield c.say('me', '...Which way?'); c.go('me', [11, 8], [13, 5], [13, 0], 4); c.go('s', [15.2, 8], [14, 5], [13, 1], 4); c.pan(2, 13, 6, 9); yield 1.8;
      }),
      S1(20, function* (c) {
        c.add('gk', 'gk', 14, 7, { nm: 'THE GOBLIN KING', col: '#a87c10' }); c.add('r', 'rat', 14, 11, { fy: -1, nm: 'RAT' }); for (const [x, y] of [[11, 5], [12, 5], [16, 5], [17, 5], [10, 6], [18, 6], [13, 4], [15, 4]]) c.gold(x, y, 100); c.cut(14, 8, 9.5, -.3, .72, 1.1); yield .6; yield c.say('r', 'Squeak. Squeak squeak SQUEAK!'); c.atk('gk'); c.shake(.7); c.snd('ogre', 14, 7); yield c.say('gk', 'Somebody beat my KNIGHT?!'); c.pan(3, 14, 7.4, 8, .1, .7, 1.4); yield c.say('gk', 'Lock the gates. Lock ALL of them. Nobody touches my gold!');
      })],
    /* the Goblin King sinks */
    20: [
      S1(20, function* (c) {
        c.map(g => { for (let y = 10; y <= 14; y++)for (let x = 12; x <= 16; x++)if (Math.hypot(x - 14, y - 12) < 2.6) { g.grid[y][x] = 0; g.water[y][x] = 0; setLava(x, y); } cOpenNorth(14, 2); g.exit = null; }); c.add('gk', 'gk', 14, 12, { nm: 'THE GOBLIN KING', col: '#a87c10', h: 2 }); c.add('me', 'me', 14, 16, { fy: -1 }); c.cut(14, 13.4, 9.6, .15, .8, 1); yield .4;
        c.shake(.6); c.snd('ogre', 14, 12); c.say('gk', 'My gold... MY GOOOLD...'); yield 1.1; c.die('gk'); c.snd('geyser'); c.snd('fire', 14, 12); c.puff(14, 12, 3); yield 1.6; G.bub = null; c.puff(14, 12, 3); yield .9; c.rid('gk'); yield c.say('me', 'You can keep the crown. I will look after the rest.');
        for (const [x, y] of [[13, 9], [15, 9], [14, 8], [12, 8], [16, 8]]) { c.gold(x, y, 100); c.snd('coin'); } c.go('me', [11, 15], [11, 9], [13, 8.8], 4); c.pan(2.4, 13.5, 9.5, 7.5, -.1); yield c.arr('me'); c.shake(.8); c.snd('quake'); yield 1; c.look('me', 0, -1); yield c.say('me', 'What was THAT? It came from down there. From the Deep.');
      }),
      S1(25, function* (c) {
        c.add('g', 'gol', 15, 8, { nm: 'THE GOLEM KING', col: '#b0603a', h: 3.4 }); c.add('a', 'gol', 10, 10, { h: 2, m: { sc: .5 } }); c.add('b', 'gol', 20, 10, { h: 2, m: { sc: .5 } }); c.cut(15, 9, 15, -.5, .7, 1.2); c.cap('Far below...'); yield 1; c.cap(''); c.pan(5, 15, 8.4, 11, .1, .66, 1.8); c.shake(.8); c.snd('stoneroar', 15, 8); yield c.say('g', 'SMALL... FEET... ABOVE...'); c.shake(.9); c.snd('quake'); yield c.say('g', 'LET... THEM... COME... DOWN.');
      })],
    /* out of the caves */
    25: [
      S1(25, function* (c) {
        c.map(() => cOpenNorth(15, 2)); G.exit = null; c.add('g', 'gol', 15, 8, { dead: 1 }); c.add('me', 'me', 14, 12, { fy: -1 }); c.add('al', 'ally', 16.2, 12, { fy: -1 }); c.cut(15, 10.4, 9, .2, .74); yield .5; yield c.say('al', 'That was the biggest rock I ever broke.'); c.look('me', 'al'); yield c.say('me', 'WE broke. And it broke most of ME.'); c.look('al', 0, -1); yield c.say('al', 'Wait. Do you feel that? The air is... moving.'); c.pan(2.6, 15, 4.5, 9, 0, .7); c.look('me', 0, -1); yield 1.1;
        yield c.say('me', 'Is that a LIGHT?'); c.go('me', [12.6, 9], [14.6, 4], [15, 0], 4.4); c.go('al', [18, 9], [15.6, 4], [15, 0], 4.4); yield 2.4;
      }),
      S1(26, function* (c) {
        c.add('me', 'me', 1, 10.8, { fx: 1 }); c.add('al', 'ally', 1, 12, { fx: 1 }); c.cut(6, 11, 9, -.35, .68); yield .2; c.go('me', [6.4, 10.6], 2.6); c.go('al', [5, 12], 2.4); yield c.arr('me', 'al'); c.look('me', 0, 1); yield c.say('me', 'It hurts my eyes. Everything is so... GREEN.'); c.look('al', 0, 1); yield c.say('al', 'And what is that big yellow thing up there?'); yield c.say('me', 'I do not know. But it looks like GOLD.'); c.pan(4, 13, 10, 13, -.15, .8); yield 2.2;
      }),
      S1(30, function* (c) {
        c.add('m', 'shf', 16, 9, { nm: 'THE MARSHAL', col: '#8a2a1a', h: 2.3 }); c.add('g1', 'grd', 14, 11, { fy: -1, ...KG }); c.add('g2', 'grd', 18, 11, { fy: -1, ...KG }); c.cut(16, 10, 8.4, .3, .72, 1); yield .5; yield c.say('g1', 'Two imps, Marshal. Out of the old mountain. With sacks of gold!'); yield c.say('m', 'Imps? In the KING’s land? Without paying tax?'); c.atk('m'); c.snd('bell'); yield c.say('m', 'Put up the posters. I want them in a cage by Friday.');
      })],
    /* Skrrt is free, then everybody is caught */
    30: [
      S1(30, function* (c) {
        c.map(g => { g.kdec = (g.kdec || []).filter(d => d.k != 'cage'); for (let y = 11; y <= 13; y++)for (let x = 15; x <= 17; x++) { g.grid[y][x] = 0; g.hp[y][x] = 0; } for (let y = 28; y <= 30; y++) { g.grid[y][16] = 0; } }); c.add('m', 'shf', 19, 8, { dead: 1, nm: 'THE MARSHAL', h: 1 }); c.add('me', 'me', 15, 13.6, { fy: -1 }); c.add('al', 'ally', 14, 12.6, { fx: 1 }); c.add('sk', 'imp:Skrrt', 16, 12, { fy: 1 }); c.cut(15.6, 12.4, 7, .2, .74); yield .5;
        yield c.say('sk', 'You broke my cage! NOBODY breaks my cage! ...Thank you!'); yield c.say('me', 'You are welcome. Now, where does this King keep his gold?'); c.snd('bell'); c.shake(.4); yield .7; c.look('al', 0, 1); yield c.say('al', 'Um. Do you hear marching?');
        const N = []; [[4, 6, 11, 11], [4, 18, 11, 14], [28, 6, 20, 11], [28, 18, 20, 14], [16, 21, 16, 17], [12, 21, 13, 17], [20, 21, 19, 17], [10, 5, 13, 9], [22, 5, 18, 9.4]].forEach(([x, y, a, b], i) => { c.add('k' + i, i == 4 ? 'cpt' : i % 3 == 1 ? 'arc' : 'kng', x, y, i == 4 ? { nm: 'THE CAPTAIN', col: '#9b2226' } : KG); c.go('k' + i, [a, b], 3.6); N.push('k' + i); }); c.pan(2.4, 16, 13, 14, 0, .95); c.snd('steel'); yield c.arr(...N); for (const n of N) c.look(n, 'sk');
        yield c.say('k4', 'In the name of the King: DO NOT MOVE!'); c.look('me', 'k4'); c.pan(2, 16, 14, 9); yield c.say('sk', 'I was free for one whole minute. It was nice.');
      }),
      S1(31, function* (c) {
        c.add('w', 'wdn', 27, 9.6, { nm: 'THE WARDEN', col: '#4a4f5a', h: 2.4, fx: -1, m: { sc: .62 } }); c.add('me', 'me', 4, 5, { fy: 1 }); c.add('sk', 'imp:Skrrt', 14, 5, { fy: 1 }); c.cut(16, 9.4, 9, .3, .74); yield .3; c.go('w', [15, 9.6], 2.6); c.pan(4.4, 12, 8.4, 9.5, 0); c.snd('key'); yield c.arr('w'); c.look('w', 0, -1); yield c.say('w', 'Comfortable? Good. You will be here FOREVER.'); c.snd('lever'); c.go('w', [27, 9.6], 3); yield 1.4;
        c.pan(1.6, 9, 5.4, 8.5, 0, .8); yield c.say('me', 'Skrrt? Are you there?'); yield c.say('sk', 'Two cells down! It smells of old cheese!'); yield c.say('me', 'Hold on. I have dug my way out of worse places than this.');
      })],
    /* out of the dungeon with the Warden's keys */
    35: [
      S1(35, function* (c) {
        c.map(() => cOpenNorth(15, 2)); G.exit = null; c.add('w', 'wdn', 15, 7.6, { dead: 1, nm: 'THE WARDEN', col: '#4a4f5a', h: 1.2, m: { sc: .8 } }); c.add('me', 'me', 14, 10, { fy: -1 }); c.add('al', 'ally', 16.4, 10, { fy: -1 }); c.cut(15, 9, 7.6, -.2, .74); yield .5; c.go('al', [16, 9], 2); yield c.arr('al'); c.dig('al'); c.snd('key'); yield c.say('al', 'KEYS! The big jingly KEYS! I have dreamed about these!'); yield c.say('me', 'One of them must be for the way OUT.'); yield c.say('w', 'The King... will burn the woods... to find you...'); c.look('me', 'al'); yield c.say('me', 'What is in the woods?'); yield c.say('al', 'A witch. They say she sells real magic.');
        yield c.say('me', 'Then we are going SHOPPING.'); c.go('me', [12.6, 7], [14.6, 4], [15, 0], 4.4); c.go('al', [18, 7], [15.6, 4], [15, 0], 4.4); c.pan(2, 15, 5, 9); yield 2;
      }),
      S1(36, function* (c) {
        c.add('me', 'me', 1, 15, { fx: 1 }); c.add('al', 'ally', 1, 16, { fx: 1 }); c.cut(6, 15, 9, -.3, .7); yield .2; c.go('me', [7, 14.6], 2.8); c.go('al', [5.6, 15.8], 2.6); yield c.arr('me', 'al'); c.snd('a_owl'); yield c.say('al', 'These trees are looking at me.'); yield c.say('me', 'Trees do not LOOK.'); c.pan(3.4, 13, 14, 12, -.1); c.snd('treewake'); c.shake(.3); yield 1.2; c.look('al', 'me'); yield c.say('al', '...That one just blinked.');
      }),
      S1(45, function* (c) {
        c.add('w', 'wtc', 15, 6, { nm: 'THE WITCH', col: '#6a3a8a', h: 1.7 }); c.add('ct', 'cat', 17, 7, { fx: -1, h: .9 }); c.cut(15.6, 6.6, 7.4, .35, .7); c.cap('Deep in the swamp...'); yield 1.2; c.cap(''); yield c.say('w', 'Imps in my woods. With pockets full of the King’s gold.'); c.look('w', 'ct'); yield c.say('w', 'Set the table, kitty. We are having guests.'); c.snd('cat');
      })],
    /* the Giant Boar is down; the road sinks */
    40: [
      S1(40, function* (c) {
        c.add('b', 'brb', 16, 8, { dead: 1 }); c.add('me', 'me', 15, 11, { fy: -1 }); c.add('al', 'ally', 17.4, 11, { fy: -1 }); c.cut(16.2, 9.8, 7.6, .2, .74); yield .5; yield c.say('al', 'That is a LOT of bacon.'); yield c.say('me', 'It ate a whole TREE. I am not eating something that eats trees.'); c.look('al', 0, -1); c.snd('a_frog'); yield c.say('al', 'Do you smell that? Mud. And... soup?'); c.look('me', 'al'); yield c.say('me', 'Witches make soup. We are close.');
      }),
      S1(41, function* (c) {
        c.add('me', 'me', 1, 13, { fx: 1 }); c.add('al', 'imp:Skrrt', 1, 12, { fx: 1 }); c.cut(5, 13, 8.5, -.3, .7); yield .2; c.go('me', [5.6, 13.2], 2.6); c.go('al', [4.6, 12], 2.6); yield c.arr('me', 'al'); yield c.say('me', 'The road just... sinks.'); yield c.say('al', 'I am NOT getting my feet wet. I will find a way around and meet you there.'); c.go('al', [1, 12], 4); c.look('me', 1, 0); c.pan(3, 10, 12, 11, -.1); c.add('t1', 'tod', 12, 9, { nm: 'TOAD', col: '#3f7a2e', fx: -1 }); c.add('t2', 'tod', 12, 12.4, { fx: -1 }); yield 1; c.snd('frog'); yield c.say('t1', 'Croak. Two legs in the reeds. Tell the Chief.'); c.go('t1', [16, 9], 3.4); c.go('t2', [17, 13], 3.4); yield 1.1;
      })],
    /* the spellbook, and the King's whole army */
    45: [
      S1(45, function* (c) {
        c.add('w', 'wtc', 16, 8, { dead: 1, nm: 'THE WITCH', col: '#6a3a8a', h: 1 }); c.add('me', 'me', 15, 10, { fy: -1 }); c.add('al', 'ally', 17.4, 9.6, { fx: -1 }); c.cut(16, 9, 7, -.2, .74); yield .5; c.dig('me'); yield c.say('me', 'Her spellbook! Real magic! It even smells of magic.'); yield c.say('al', 'That is the soup.'); yield c.say('w', 'Take it... You will need it... He is coming for you...'); c.look('me', 0, 1); c.snd('ogre'); c.shake(.3); yield 1.1; yield c.say('al', 'Please tell me that was a frog.');
      }),
      S1(50, function* (c) {
        c.add('k', 'kin', 16, 5.4, { nm: 'THE KING', col: '#7a2a8a', h: 4 }); c.add('cp', 'cpt', 14, 8.4, { fy: -1, nm: 'THE CAPTAIN', col: '#9b2226' }); c.add('g1', 'kng', 12, 6, KG); c.add('g2', 'kng', 20, 6, KG); c.cut(16, 7, 11, .25, .7, 1.8); yield .6; yield c.say('k', 'My Marshal. My Warden. And now my WITCH?'); yield c.say('cp', 'They are only imps, sire. How many soldiers shall I take?'); c.atk('k'); c.shake(.6); c.pan(2.4, 16, 6.2, 9, .05, .62, 2.1); yield c.say('k', 'ALL OF THEM!');
      }),
      S1(46, function* (c) {
        c.add('me', 'me', 20, 36, { fy: -1 }); c.add('al', 'ally', 21.2, 36.4, { fy: -1 }); c.cut(20.5, 34, 9, 0, .7); yield .3; c.go('me', [20, 33], 2.8); c.go('al', [21.2, 33.4], 2.8); yield c.arr('me', 'al'); yield c.say('al', 'Listen! Drums!'); c.snd('quake'); c.shake(.35); yield .9; c.shake(.35); yield c.say('me', 'Those are not drums. Those are BOOTS.'); for (let i = 0; i < 6; i++) { c.add('k' + i, i % 2 ? 'kng' : 'grd', 18.6 + i % 3 * 1.4, 22 - Math.floor(i / 3) * 1.6, KG); c.go('k' + i, [18.6 + i % 3 * 1.4, 28 - Math.floor(i / 3) * 1.6], 1.8); } c.pan(2.4, 20, 28, 12, 0, .8); c.snd('steel'); yield 2.6;
      })],
    /* the King has fallen; the city burns */
    50: [
      S1(50, function* (c) {
        c.add('k', 'kin', 19.6, 9.4, { dead: 1 }); c.add('me', 'me', 16, 5.4, { fy: 1 }); c.add('al', 'ally', 14, 7.6, { fx: 1, fy: -1 }); c.cut(16, 7, 7.6, .1, .74); yield .5; yield c.say('al', 'Go on! Sit on the throne!'); yield c.say('me', 'I did. It is hard. And cold. Why did he want it so much?'); yield c.say('al', 'Because of the room full of gold behind it?'); c.look('me', 0, -1); yield c.say('me', '...Oh.'); c.snd('crowd'); c.shake(.3); yield .8; c.look('al', 0, 1); yield c.say('al', 'Do you smell smoke?');
      }),
      S1(51, function* (c) {
        const R = { tn: 'rio', nm: 'RIOTER', col: '#8a6a4a', m: { skin: 'farm' } }; c.add('a', 'thg', 20, 9, { ...R, fx: 1 }); c.add('b', 'thg', 23, 9, { ...R, fx: -1 }); c.add('d', 'thg', 21, 7.4, R); c.add('e', 'thg', 24, 7.6, R); for (const [x, y] of [[17, 7], [26, 10], [19, 11], [25, 6]]) c.fire(x, y, 40); c.cut(21.6, 8.6, 10, -.4, .74); c.snd('crowd'); yield .6; yield c.say('a', 'The King is gone! No more taxes!'); yield c.say('b', 'No more guards! No more BREAD! Who did this?!'); c.pan(2, 18, 10, 12, -.1); c.add('me', 'me', 11, 13, { fx: 1 }); c.add('al', 'ally', 10, 12, { fx: 1 }); c.go('me', [14, 12], 3); c.go('al', [13, 11], 3); yield c.arr('me', 'al'); for (const i of 'abde') c.look(i, 'me');
        yield c.say('d', 'IT WAS THEM! GET THE IMPS!'); c.snd('crowd'); for (const i of 'abde') c.go(i, [15.5, 11.6], 3.4); yield .5; c.go('me', [8, 13], 5); c.go('al', [7, 12], 5); yield c.say('al', 'I liked it better when they did not know us!');
      })],
    /* the way to the mountains */
    55: [
      S1(55, function* (c) {
        c.add('x', 'exe', 24, 17, { dead: 1 }); c.add('me', 'me', 22, 18.6, { fx: 1 }); c.add('al', 'ally', 22, 16, { fx: 1 }); c.cut(24, 17.4, 8, -.2, .74); yield .5; yield c.say('me', 'No more heads for you.'); yield c.say('al', 'Can we go somewhere QUIET now? Like a mountain?'); c.snd('bell'); c.add('m', 'cmd', 37, 17, { nm: 'THE COMMANDER', col: '#3a3550', h: 3.6, fx: -1 }); c.add('s1', 'grd', 38.4, 15.6, { tn: 'sol', fx: -1 }); c.add('s2', 'grd', 38.4, 18.4, { tn: 'sol', fx: -1 }); c.pan(1.8, 34, 17, 10, .2, .68, 1.8); c.go('m', [33, 17], 2.6); c.go('s1', [34.4, 15.6], 2.6); c.go('s2', [34.4, 18.4], 2.6); yield c.arr('m');
        yield c.say('m', 'The King was a fool. I am NOT.'); yield c.say('m', 'Run to the mountains, little thieves. Every pass up there is MINE.'); c.go('m', [44, 17], 3.4); c.go('s1', [44, 16], 3.4); c.go('s2', [44, 18], 3.4); yield 1.6;
      }),
      S1(56, function* (c) {
        c.add('me', 'me', 20, 71, { fy: -1 }); c.add('al', 'imp:Skrrt', 21.4, 71, { fy: -1 }); c.cut(20.6, 69.6, 8.4, .15, .66); c.snd('gust'); yield .4; c.go('me', [20, 68.6], 2.4); c.go('al', [21.4, 69], 2.4); yield c.arr('me', 'al'); yield c.say('al', 'That is a lot of UP.'); c.look('me', 'al'); yield c.say('me', 'Two imps on one path are easy to see. You take the goat trail.'); c.look('al', 'me'); yield c.say('al', 'Fine. Last one at the top is a rotten egg!'); c.go('al', [27, 66], [31, 63], 4.6); c.look('me', 0, -1); c.pan(3, 20.6, 64, 13, 0, .75); yield 2.2;
      })],
    /* the bridge falls */
    60: [
      S1(60, function* (c) {
        c.add('m', 'cmd', 23, 13, { nm: 'THE COMMANDER', col: '#3a3550', h: 3.6 }); c.add('me', 'me', 22, 19, { fy: -1 }); c.add('al', 'ally', 24.4, 19, { fy: -1 }); c.cut(23, 16.6, 12, .1, .7, 1.7); yield .5; yield c.say('me', 'It is over! You have no soldiers left!'); yield c.say('m', 'I do not need soldiers. I have a very old BRIDGE.'); c.atk('m'); yield .6;
        for (const [x, y] of [[20, 15], [26, 15], [23, 16], [18, 18], [28, 18], [21, 21], [25, 21]]) { c.boom(x, y, 1); c.shake(1); yield .26; } c.look('me', 'al'); c.look('al', 'me'); yield c.say('al', 'Is it supposed to TILT?', 1.6); for (const [x, y] of [[22, 17], [24, 17], [23, 20], [20, 19], [26, 19]]) { c.boom(x, y, 2); c.shake(1); yield .18; }
      }),
      S1(61, function* (c) {
        c.add('me', 'me', 28.4, 52, { fy: 1 }); c.add('al', 'ally', 30.6, 51.4, { fy: 1 }); c.cut(29.6, 51, 7.6, -.2, .72); c.cap('They fell. And fell. And then fell some more.'); c.puff(28, 52, 3); c.puff(31, 51, 3); c.snd('giant'); c.shake(.9); yield 2; c.cap(''); yield c.say('al', 'Ow.'); yield c.say('me', 'We are alive! And it is... warm?'); c.look('al', 0, -1); yield c.say('al', 'I have sand in my horns. HOW do I have sand in my horns?'); c.pan(4, 30, 46, 17, .1, .8); c.snd('a_vulture'); yield 1.6; c.snd('quake'); c.shake(.5); yield 1; yield c.say('al', 'Did the sand just MOVE?'); yield c.say('me', 'Sand does not move. Keep walking.');
      })],
    /* past the worm, water */
    65: [
      S1(65, function* (c) {
        c.add('me', 'me', 25, 20, { fy: 1 }); c.add('al', 'ally', 27.2, 20, { fy: 1 }); c.cut(26, 19.6, 8.4, .2, .72); for (const [x, y] of [[22, 17], [29, 18], [24, 23], [30, 22]]) c.puff(x, y, 3); yield .5; yield c.say('al', 'It is raining WORM.'); yield c.say('me', 'You asked if the sand moved. I owe you a coin.'); c.look('al', 'me'); yield c.say('al', 'Keep it. I would trade all our gold for one cup of water.'); c.look('me', 0, -1); yield c.say('me', 'Look there! Past the dunes. Is that... a TREE?'); c.go('me', [26, 14], 4.4); c.go('al', [27.4, 14], 4.8); c.pan(2, 26, 16, 11, 0); yield 1.6;
      }),
      S1(66, function* (c) {
        c.add('me', 'me', 29, 35, { fy: -1 }); c.add('al', 'ally', 31, 35, { fy: -1 }); c.cut(30, 32, 10, 0, .7); yield .3; c.go('al', [31, 29.6], 5); c.go('me', [29, 30], 4); yield c.arr('al', 'me'); c.snd('splash', 31, 28); yield c.say('al', 'WATER! Real water! I am never leaving!'); c.pan(3, 30, 25, 15, 0, .8); yield 1.8;
        c.add('t', 'thg', 36, 33, { tn: 'oth', fx: -1, nm: '???', col: '#5a5a8a' }); c.gold(29, 31, 100); c.gold(30, 31, 75); c.pan(1.6, 31.4, 31, 8.4, .2, .74); c.go('t', [30.4, 31.6], 5); yield c.arr('t'); c.ungold(29, 31); c.ungold(30, 31); c.snd('coin'); yield c.say('t', 'Hee hee!'); c.go('t', [40, 32], 6.5); c.look('me', 1, 0); c.look('al', 1, 0); yield .5; yield c.say('me', 'Was that OUR gold bag?!');
      })],
    /* Sett can hear treasure */
    70: [
      S1(70, function* (c) {
        c.map(g => { for (let y = 19; y <= 24; y++)for (let x = 26; x <= 32; x++) { g.grid[y][x] = x == 26 || y == 19 ? g.grid[y][x] : 0; } }); c.add('s', 'imp:Sett', 30, 23.6, { fx: -1 }); c.add('me', 'me', 28, 22.9, { fx: 1 }); c.add('al', 'imp:Skrrt', 28, 21.2, { fx: 1 }); c.cut(29.1, 23, 6.6, .2, .76); yield .5; yield c.say('s', 'Shhh! Everybody quiet! Hear that?'); yield c.say('me', 'I do not hear anything.'); yield c.say('s', 'Down there. In the jungle. Gold. SO much gold that it hums.'); c.look('al', 'me'); yield c.say('al', 'The jungle has snakes. I will stay here and guard what we HAVE.'); c.look('me', 's'); yield c.say('me', 'Deal. Lead the way, big ears.');
      }),
      S1(71, function* (c) {
        c.add('me', 'me', 30, 66, { fy: -1 }); c.add('s', 'imp:Sett', 31.4, 66, { fy: -1 }); c.cut(30.6, 63.6, 8.6, -.1, .68); c.snd('a_cicada'); yield .3; c.go('me', [30, 62.6], 2.8); c.go('s', [31.4, 62], 2.8); yield c.arr('me', 's'); yield c.say('s', 'That way. Under the big stone face. It hums louder!'); yield c.say('me', 'It is very quiet in here. TOO quiet.'); c.add('n1', 'cnb', 26, 54, { tn: 'cnb', nm: 'CANNIBAL', col: '#a0602a' }); c.add('n2', 'cnb', 28.4, 53.4, { tn: 'cnb', nm: 'CANNIBAL', col: '#a0602a' }); c.pan(2.6, 27.6, 55, 8, .3, .72); yield 2.2; yield c.say('n1', 'Guests!'); c.look('n2', 'n1'); yield c.say('n2', 'I will put the pot on.');
      })],
    /* a mountain of gold, and somebody watching */
    75: [
      S1(75, function* (c) {
        const P = []; for (let y = 12; y <= 17; y++)for (let x = 20; x <= 28; x++)if ((x * 7 + y * 5) % 3 && Math.hypot(x - 24, (y - 14.5) * 1.4) < 4.6) P.push([x, y]); for (const [x, y] of P) c.gold(x, y, [50, 75, 100][(x + y) % 3]); c.add('me', 'me', 23, 19, { fy: -1 }); c.add('s', 'imp:Sett', 25.4, 19, { fy: -1 }); c.cut(24, 16, 10, .15, .74); yield .6; yield c.say('s', 'I told you! I TOLD you it was humming!'); c.go('me', [23.4, 15], 3.4); yield c.arr('me'); c.snd('coin'); c.look('me', 0, 1); yield c.say('me', 'We are rich. We are the richest imps in the WORLD!');
        c.add('g', 'imp:Grudge', 40.4, 8, { fx: -1 }); c.add('p', 'imp:Panzer', 41.6, 9.4, { fx: -1 }); c.pan(2.4, 40.4, 8.6, 6.4, -.4, .7); yield 2; yield c.say('g', 'Panzer. Do you see what I see?'); yield c.say('p', 'Two imps, boss.'); c.look('g', 'p'); yield c.say('g', 'GOLD, you shell-head! MY gold! They just do not know it yet!'); yield c.say('p', 'Should we tell them, boss?');
      }),
      S1(76, function* (c) {
        c.map(g => { g.tr = []; }); c.add('g', 'imp:Grudge', 27, 54, { fy: -1 }); c.add('p', 'imp:Panzer', 28.6, 55, { fy: -1 }); c.cut(27.6, 53, 8.4, .2, .7); c.cap('Under the temple, the road runs down into the fire.'); yield .4; c.go('g', [27, 52], 2); c.go('p', [28.6, 52.4], 2); yield 2.2; c.cap(''); c.look('g', 0, 1); yield c.say('g', 'Bring it all down to my forge. Every last coin.'); yield c.say('p', 'And the little imps, boss?'); c.pan(2.4, 27.8, 52, 6.6, 0, .68); c.snd('fire'); yield c.say('g', 'Let them follow. It has been SO long since I burned anybody.');
      })],
    /* the Slag King is a statue */
    80: [
      S1(80, function* (c) {
        c.add('k', 'sgk', 23, 12, { dead: 1 }); c.add('me', 'me', 22, 15, { fy: -1 }); c.add('s', 'imp:Sett', 24.6, 15, { fy: -1 }); c.cut(23.2, 13, 9.4, .2, .78); yield .5; yield c.say('s', 'He makes a nice statue.'); yield c.say('me', 'He makes an UGLY statue. But he stands very still.'); c.add('g', 'imp:Grudge', 23, 2, { fy: 1 }); c.add('p', 'imp:Panzer', 24.2, 1, { fy: 1 }); c.go('g', [23, 6], 2.4); c.go('p', [24.4, 5.4], 2.4); c.snd('slap'); yield .5; c.snd('slap'); c.pan(1.8, 23.4, 6.8, 7.4, -.15, .7); yield .5; c.snd('slap'); yield c.arr('g', 'p');
        yield c.say('g', 'Clap. Clap. Clap. You broke my King. Do you know how long he took to POUR?'); yield c.say('p', 'Eleven days, boss.'); yield c.say('g', 'I have worse things than him. MUCH worse.'); yield c.say('p', 'Oh! The Smelter! She is behind the two halls with the presses and...'); c.look('g', 'p'); c.shake(.4); yield c.say('g', 'PANZER!'); yield c.say('p', 'Sorry, boss.');
      }),
      S1(81, function* (c) {
        c.add('me', 'me', 1, 22, { fx: 1 }); c.add('s', 'imp:Sett', 1, 21, { fx: 1 }); c.cut(6, 21.8, 9, -.25, .7); yield .2; c.go('me', [6, 22.2], 3); c.go('s', [5, 21], 3); yield c.arr('me', 's'); yield c.say('me', 'What is a Smelter?'); c.look('s', 'me'); yield c.say('s', 'I can hear her. She is... CHEWING.');
      })],
    /* the Great Smelter goes out */
    85: [
      S1(85, function* (c) {
        c.add('k', 'smr', 23, 9, { dead: 1 }); c.add('me', 'me', 22, 13, { fy: -1 }); c.add('s', 'imp:Sett', 24.6, 13, { fy: -1 }); c.cut(23.2, 11.2, 9.6, -.2, .72, 1); c.puff(23, 9, 3); c.puff(22, 8, 3); yield .6; c.snd('giant'); c.puff(24, 9, 3); yield 1; yield c.say('s', 'Excuse YOU.'); yield c.say('me', 'It is getting cold. In a FORGE. He will not like that.');
      }),
      S1(90, function* (c) {
        c.add('g', 'imp:Grudge', 23, 9, { fy: 1 }); c.add('p', 'imp:Panzer', 25, 10, { fx: -1 }); c.cut(23.8, 9.6, 6.8, .25, .72); yield .4; c.shake(.6); yield c.say('g', 'My SMELTER! It took me nine YEARS to light her!'); c.look('g', 'p'); yield c.say('p', 'I could light her again, boss. I have a match.'); yield c.say('g', 'Send out the trains. ALL of them. Let them get lost in the tunnels!'); yield c.say('p', 'And if they do not get lost, boss?'); c.pan(2.4, 24, 9.6, 5.8, 0, .68); yield c.say('g', 'Then YOU will stop them. Or you are FIRED.');
      }),
      S1(86, function* (c) { c.add('me', 'me', 1, 20, { fx: 1 }); c.add('s', 'imp:Sett', 1, 21, { fx: 1 }); c.cut(6, 20.6, 9.5, -.2, .72); yield .2; c.go('me', [5.6, 21.6], 3); c.go('s', [4.4, 20.6], 3); yield c.arr('me', 's'); c.snd('kettle'); c.shake(.35); yield .8; yield c.say('s', 'Rails. And something with a very loud whistle.'); yield c.say('me', 'Then we ride.'); })],
    /* Panzer changes sides */
    90: [
      S1(90, function* (c) {
        c.add('p', 'imp:Panzer', 23, 8.6, { fy: 1 }); c.add('me', 'me', 21.6, 10.4, { fx: 1, fy: -1 }); c.add('s', 'imp:Sett', 24.6, 10.4, { fx: -1, fy: -1 }); c.cut(23.1, 9.6, 6.8, .1, .74); yield .5; yield c.say('p', 'You hit really hard. For somebody so small.'); yield c.say('me', 'You could have flattened us. Why didn’t you?'); yield c.say('p', 'I did not want to. I never want to.'); yield c.say('p', 'I carry his gold. I carry his hammer. Once I carried HIM.'); yield c.say('s', 'We carry our own things. And we have snacks.'); yield .5; yield c.say('p', '...What KIND of snacks?');
      }),
      S1(91, function* (c) {
        c.add('p', 'imp:Panzer', 1, 19.6, { fx: 1 }); c.add('me', 'me', 1, 20.8, { fx: 1 }); c.add('s', 'imp:Sett', 1, 21.8, { fx: 1 }); c.cut(8, 20, 10, -.3, .7); yield .2; c.go('p', [12, 18.6], 3.4); c.go('me', [10.8, 20], 3.2); c.go('s', [9.6, 18.8], 3); yield c.arr('p', 'me', 's'); c.pan(3, 13, 19.2, 11, -.1, .78); c.look('p', 'me'); yield c.say('p', 'The boss lives past the lava lake. The crust holds, if you do not stand still.'); yield c.say('s', 'And if you DO stand still?'); yield c.say('p', 'Then it is soup.'); c.look('s', 'me'); yield c.say('s', 'I will guard the snacks. From HERE.');
      })],
    /* the Magma Wyrm sinks; Grudge is alone */
    95: [
      S1(95, function* (c) {
        c.add('me', 'me', 22, 31.4, { fy: -1 }); c.add('p', 'imp:Panzer', 24.6, 31.4, { fy: -1 }); c.cut(23.4, 28.6, 9.6, .15, .74); c.puff(23, 25, 3); c.puff(22, 26, 3); c.snd('fire', 23, 26); yield .8; c.puff(24, 24, 3); yield c.say('p', 'Eight. Nine. Ten. All still there!'); c.look('me', 'p'); yield c.say('me', 'Was that his last monster?'); c.look('p', 'me'); yield c.say('p', 'Yes. Now there is only him.'); yield .3; yield c.say('p', 'He gets loud when he is scared. So... he will be VERY loud.');
      }),
      S1(100, function* (c) {
        c.add('g', 'imp:Grudge', 26, 8, { fy: 1 }); c.cut(26, 10, 13, -.35, .7); yield .5; c.pan(6, 26, 8.6, 6.4, .05, .68); yield 1; yield c.say('g', 'Let them come! I never needed the Slag King! Or the Smelter! Or the Wyrm!'); yield c.say('g', 'I do not need ANYBODY! Isn’t that right, Panzer?'); yield 1.2; c.look('g', 1, 0); yield 1; yield c.say('g', '...Right.');
      }),
      S1(96, function* (c) { c.add('me', 'me', 26, 55, { fy: -1 }); c.add('p', 'imp:Panzer', 27.4, 55, { fy: -1 }); c.cut(26.6, 52.6, 9, 0, .68); yield .2; c.go('me', [26, 51], 2.8); c.go('p', [27.4, 51.2], 2.8); yield c.arr('me', 'p'); yield c.say('me', 'Ready?'); yield c.say('p', 'No. Let’s go anyway.'); c.go('me', [26, 44], 4); c.go('p', [27.4, 44], 4); c.pan(2.4, 26.4, 45, 13, 0, .78); yield 1.8; })],
    /* the forge is conquered */
    100: [
      S1(100, function* (c) {
        c.add('g', 'imp:Grudge', 26, 7.2, { fy: 1 }); c.add('p', 'imp:Panzer', 27.8, 8.6, { fx: -1 }); c.add('me', 'me', 24.4, 9, { fx: 1, fy: -1 }); c.cut(26, 8, 7, .15, .74); c.puff(25, 6, 2); c.puff(27, 6, 2); yield .7; yield c.say('g', 'No hammer. No gold. No monsters. Go on then. LAUGH.'); c.go('p', [27.2, 7.6], 1.6); yield c.arr('p'); c.look('p', 'g'); yield c.say('p', 'No hard feelings, boss.'); c.look('g', 'p'); yield c.say('g', 'I FIRED you.'); yield c.say('p', 'You do that every week, boss.'); yield .4; c.look('g', 0, 1); yield c.say('g', '...Do I at least get to keep ONE coin?'); yield c.say('me', 'I once asked somebody that very same thing.'); c.gold(25, 8, 100); c.snd('coin'); yield .5; yield c.say('me', 'Here. It’s yours.');
      }),
      S1(26, function* (c) {
        const D = CHARS[CHR[0]].n == 'Diggler' ? 'me' : 'dg', X = [[6, 11], [7.4, 10], [8.8, 11], [10, 10.4]]; for (let y = 8; y <= 13; y++)for (let x = 6; x <= 13; x++)if ((x * 3 + y * 5) % 4 && G.grid[y][x] === 0 && y > 11) c.gold(x, y, [50, 75, 100][(x + y) % 3]); c.add('me', 'me', 7.4, 10, { fy: 1 }); if (D == 'dg') c.add('dg', 'imp:Diggler', 8.8, 11, { fy: 1 });
        [['sw', 'Swoop', 5, 10.6], ['sk', 'Skrrt', 6.1, 11.2], ['se', 'Sett', 10.2, 10.6], ['pz', 'Panzer', 11.6, 9.8]].forEach(([i, n, x, y]) => { if (CHARS[CHR[0]].n != n) c.add(i, 'imp:' + n, x, y, { fy: 1 }); }); c.cut(8.4, 11, 11, -.25, .72); c.cap('Up in the sunshine...'); yield 1.6; c.cap('');
        yield c.say(D, 'I ran away from the Overlord to find a treasure of my own.'); c.pan(8, 8.4, 11, 7.6, .1, .7); if (c.a('sk').id) yield c.say('sk', 'And did you find it?'); c.look(D, 0, 1); yield .4; yield c.say(D, 'I found a whole mountain of it.'); yield c.say(D, 'And then I found all of YOU.'); if (c.a('se').id) yield c.say('se', '...Shhh. Do you hear humming?'); c.title('THE LAVA FORGE IS CONQUERED'); c.snd('gong'); yield 3.2; c.title();
      })]
  };
})();
