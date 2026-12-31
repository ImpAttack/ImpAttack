/* The input driver: everything the player does goes through real key presses (Playwright's keyboard), the same events a keyboard sends.
   Paths are worked out from the live map in the page; each step holds a direction key until the imp reaches the next tile. */
require('./gpu.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DIR = { r: [1, 0], l: [-1, 0], d: [0, 1], u: [0, -1] };
const ANY = 'KeyJ'; /* not bound to anything: the "press any key" key (Space and Enter drop bombs) */

/* a key of KEYS can be a mouse button or a turn of the wheel now, which playwright's keyboard does not know: those go to the page as the game itself hands them on */
function keys(page) { const k = page.keyboard; if (k._w) return; k._w = 1; const snd = (t, c) => page.evaluate(([t, c]) => { (document.activeElement || document.body).dispatchEvent(new KeyboardEvent(t, { code: c, key: c, bubbles: true, cancelable: true })); }, [t, c]), mo = c => /^(Wheel|Mouse)/.test(c), d = k.down.bind(k), u = k.up.bind(k), r = k.press.bind(k);
  k.down = c => mo(c) ? snd('keydown', c) : d(c); k.up = c => mo(c) ? snd('keyup', c) : u(c); k.press = async (c, o) => { if (!mo(c)) return r(c, o); await snd('keydown', c); await sleep(40); await snd('keyup', c); }; }
async function open(page, url) { keys(page);
  await page.goto(url);
  await page.waitForFunction(() => typeof G !== 'undefined' && typeof startCampaign0 === 'function' && document.body.classList.contains('mready'), null, { timeout: 30000 });
  /* tests never write the player's save; a win is recorded where the test can see it */
  await page.evaluate(() => { window.save = () => {}; window.__won = 0; const w = campWin; campWin = function () { window.__won = 1; return w.apply(this, arguments); }; });
}
/* every enemy intro already read, so the popups are the level's own */
async function startLevel(page, lv) {
  await page.evaluate(lv => { S.kseen = S.kseen || {}; for (const k in MON) S.kseen[k] = 1; window.__won = 0; startCampaign0(lv); }, lv);
  await page.waitForFunction(lv => G && G.camp === lv && G.ps && G.ps[0], lv, { timeout: 10000 });
  await settle(page);
}
const st = page => page.evaluate(() => { const p = G && G.ps[0]; return p ? { x: p.x, y: p.y, alive: p.alive, hp: p.hp, hold: !!G.hold, paused: !!paused, over: !!G.over, won: window.__won, q: !!(G.cp && G.cp.q && G.cp.q.length), lv: G.camp } : null; });
/* close popups and speech bubbles with a key press until the game runs */
async function settle(page, max = 40) {
  for (let i = 0; i < max; i++) {
    const s = await st(page); if (!s || s.over) return s;
    const blocked = await page.evaluate(() => !!(G.hold && G.hold.tap) || !!document.querySelector('#cw.on') || (typeof paused !== 'undefined' && paused) || !!(G.cp && G.cp.q && G.cp.q.length) || !!(G.cp && typeof G.cp.say == 'string'));
    if (!blocked) return s;
    /* a tutorial step waiting for a control ("Press 2 to switch to bombs"): press that control's key */
    const need = await page.evaluate(() => { const h = G.hold; if (!h || h.tap) return null; const a = h.cat == 'cycle' ? (h.need == 'bomb' ? 'b' : 's') : { base: 's', drop: 'b', kick: 'b', buff: 'z', main: 'c', sec: 'f' }[h.cat]; return a ? KEYS[0][a] : null; });
    await page.keyboard.press(need || ANY); await sleep(250);
  }
  return st(page);
}
/* god mode keeps the imp alive: these tests check that a level can be finished, not how well the test plays */
const god = page => page.evaluate(() => { clearInterval(window.__god); window.__god = setInterval(() => { const p = G && G.ps[0]; if (p && p.alive) p.hp = Math.max(p.hp, 100); }, 100); });

/* shortest path over the live map: open floor costs 1, diggable dirt/shrubs 3 (holding the key digs through), no water, lava, crates or walls */
/* moves that failed (a fence edge, a corner): the path finder routes around them */
const BAD = new Set();
const pathTo = (page, tx, ty, opt) => page.evaluate(([tx, ty, opt, bad]) => {
  const p = G.ps[0], key = (x, y) => y * W + x, cost = (x, y) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return 0; if ((x == 0 || y == 0 || x == W - 1 || y == H - 1) && !(x == tx && y == ty)) return 0; const c = G.grid[y][x]; /* edges only as the target: the exit sits on the edge */
    if (G.water[y][x] || (G.lava && G.lava[y][x])) return 0; if (typeof kCrateAt == 'function' && kCrateAt(x, y)) return 0;
    if (opt && opt.avoid && opt.avoid.some(a => a[0] == x && a[1] == y)) return 0;
    if (G.mons.some(m => m.alive && m.x == x && m.y == y)) return opt && opt.thru ? 6 : 0; /* a creature blocks the tile; with thru the path may go through it (the driver slaps it out of the way) */
    return c === 0 ? 1 : (c === 2 && !(opt && opt.noDig)) ? 3 : 0;
  };
  const dist = new Map([[key(p.x, p.y), 0]]), prev = new Map(), open = [[0, p.x, p.y]];
  while (open.length) {
    open.sort((a, b) => a[0] - b[0]); const [d, x, y] = open.shift(); if (x == tx && y == ty) break; if (d > dist.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy, c = cost(a, b); if (!c) continue; if (bad.includes(x + ',' + y + '>' + a + ',' + b)) continue; const nd = d + c, k = key(a, b);
      if (!dist.has(k) || nd < dist.get(k)) { dist.set(k, nd); prev.set(k, [x, y]); open.push([nd, a, b]); } }
  }
  if (!dist.has(key(tx, ty))) return null; const out = []; let c = [tx, ty];
  while (!(c[0] == p.x && c[1] == p.y)) { out.unshift(c); c = prev.get(key(c[0], c[1])); }
  return out;
}, [tx, ty, opt || null, [...BAD]]);

const keyOf = (page, d) => page.evaluate(d => KEYS[0][d], d);
/* hold a key until cond(arg) is true. The key goes down as a real key press; it comes up from inside the page on the very frame
   cond turns true (a keyup event, the same one a keyboard sends), because a release sent from outside lands a few frames late
   and the imp or a crate overshoots. Returns false on timeout. */
async function holdUntil(page, k, cond, arg, ms) {
  await page.evaluate(([src, arg, k]) => {
    const f = new Function('arg', 'return (' + src + ')(arg)'), h = window.__hu = { done: 0 };
    const tick = () => { if (h.done) return; let ok = false; try { ok = f(arg); } catch (e) {}
      if (ok) { h.done = 1; window.dispatchEvent(new KeyboardEvent('keyup', { code: k, bubbles: true })); } else requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }, [cond.toString(), arg === undefined ? null : arg, k]);
  await page.keyboard.down(k);
  try { await page.waitForFunction(() => window.__hu.done, null, { timeout: ms || 6000, polling: 16 }); return true; }
  catch (e) { return false; }
  finally { await page.evaluate(() => { window.__hu.done = 1; }); await page.keyboard.up(k); }
}
const dirOf = (dx, dy) => dx > 0 ? 'r' : dx < 0 ? 'l' : dy > 0 ? 'd' : 'u';
/* in the 3D camera weapons go toward the pointer: point at that tile */
async function aim(page, x, y) {
  const s = await page.evaluate(([x, z]) => { if (!window.TP || !TP.on || TP.g !== G || !TP.vp) return null; const m = TP.vp, y = TP.hill ? TP.hill().at(x, z) : 0 /* the ground has hills */, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * innerWidth, (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * innerHeight]; }, [x, y]);
  if (s) { await page.mouse.move(...s); await sleep(60); }
}
/* one tile: hold the direction key until the imp stands on it (digging on the way if it has to) */
async function step(page, nx, ny) {
  await align(page, nx, ny);
  const s0 = await st(page), d = dirOf(nx - s0.x, ny - s0.y), k = await keyOf(page, d);
  /* only the way it walks counts: an imp a little off the middle of its row used to run on until the time was up, shoving crates away */
  await holdUntil(page, k, ([nx, ny, ax]) => { const p = G.ps[0]; if (!p.alive || G.over || G.hold || (G.cp && G.cp.q && G.cp.q.length)) return true; return p.x == nx && p.y == ny && (!p.free || (ax ? Math.abs(p.px - nx) : Math.abs(p.py - ny)) < .3); }, [nx, ny, d == 'l' || d == 'r'], 6000);
}
/* free-moving imps: line up with the middle of the row (or column) first, as a player does, so a corner does not catch the imp */
async function align(page, nx, ny) {
  for (let i = 0; i < 8; i++) {
    const o = await page.evaluate(([nx, ny]) => { const p = G.ps[0]; if (!p.free) return null; const o = nx != p.x ? { off: p.py - p.y, a: 'd', b: 'u', dx: 0, dy: p.py < p.y ? 1 : -1 } : { off: p.px - p.x, a: 'r', b: 'l', dx: p.px < p.x ? 1 : 0, dy: 0 }; if (!o.dy) o.dx = p.px < p.x ? 1 : -1;
      /* never nudge into a crate (that would push it) */o.crate = typeof kCrateAt == 'function' && !!kCrateAt(p.x + o.dx, p.y + o.dy); return o; }, [nx, ny]);
    if (!o || Math.abs(o.off) < .12 || o.crate) return;
    const k = await keyOf(page, o.off < 0 ? o.a : o.b); await page.keyboard.down(k); await sleep(Math.min(120, 40 + Math.abs(o.off) * 200)); await page.keyboard.up(k);
  }
}
async function goTo(page, tx, ty, opt) {
  for (let tries = 0; tries < 6; tries++) {
    await settle(page); const s = await st(page); if (s.x == tx && s.y == ty) return;
    const path = await pathTo(page, tx, ty, opt) || await pathTo(page, tx, ty, Object.assign({}, opt, { thru: 1 })); if (!path) throw new Error('no path to ' + tx + ',' + ty + ' from ' + s.x + ',' + s.y);
    try { for (const [x, y] of path) { const s1 = await st(page); await clearMon(page, x, y); await step(page, x, y); const s2 = await st(page); if (s2.x != x || s2.y != y) { if (s2.x == s1.x && s2.y == s1.y && !s2.hold && !s2.q) BAD.add(s1.x + ',' + s1.y + '>' + x + ',' + y); break; } } } catch (e) { /* a monster in the way or a popup: work out the path again */ }
  }
  const s = await st(page); if (s.x != tx || s.y != ty) { const nx = await pathTo(page, tx, ty, opt), info = nx && nx[0] ? await page.evaluate(([x, y]) => ({ tile: G.grid[y][x], mon: (G.mons.find(m => m.alive && m.x == x && m.y == y) || {}).k || null, ps: G.ps.filter(p => p.alive && Math.abs(p.x - x) < 2 && Math.abs(p.y - y) < 2).map(p => p.i + '@' + p.x + ',' + p.y), dec: (G.kdec || []).filter(d => !d.gone && d.x == x && d.y == y).map(d => d.k), dist: G.dist.filter(d => d.x == x && d.y == y).map(d => d.k), free: !!G.ps[0].free, px: +(G.ps[0].px || 0).toFixed(2), py: +(G.ps[0].py || 0).toFixed(2), hold: !!G.hold, stn: G.ps[0].stn || 0, near: G.mons.filter(m => m.alive && Math.abs(m.x - x) < 4 && Math.abs(m.y - y) < 4).map(m => m.k + '@' + m.x + ',' + m.y + (m.st ? ':' + m.st : '')) }), nx[0]) : null;
    throw new Error('could not reach ' + tx + ',' + ty + ' (stuck at ' + s.x + ',' + s.y + (nx && nx[0] ? ', next tile ' + nx[0] + ' ' + JSON.stringify(info) : ', no path') + ')'); }
}
/* a creature on the next tile: face it and slap (Space) until it is gone or has moved, as a player would */
async function clearMon(page, x, y) {
  for (let i = 0; i < 40; i++) {
    const here = await page.evaluate(([x, y]) => G.mons.some(m => m.alive && m.x == x && m.y == y), [x, y]); if (!here) return;
    const s = await st(page), k = await keyOf(page, dirOf(x - s.x, y - s.y));
    await page.evaluate(() => { const p = G.ps[0]; if (p.base !== 'slap') p.base = 'slap'; });
    await page.keyboard.down(k); await sleep(60); await page.keyboard.up(k); await aim(page, x, y);
    await page.keyboard.press(await keyOf(page, 'b')); await sleep(300); await settle(page, 4);
  }
}
/* walk one tile in a direction (to face that way), only if that tile is open */
async function face(page, d) { const k = await keyOf(page, d); await page.keyboard.press(k); await sleep(120); }
/* push the crate at (cx,cy) in direction d until it reaches (tx,ty) */
async function push(page, cx, cy, d, tx, ty) {
  const [dx, dy] = DIR[d], k = await keyOf(page, d), at = (x, y) => page.evaluate(([x, y]) => G.kdec.some(c => c.k == 'crate' && !c.gone && c.x == x && c.y == y), [x, y]);
  let x = cx, y = cy;
  while (x != tx || y != ty) {
    /* one tile at a time: stand behind the crate, hold the key until it moves one tile, let go (a player taps it along the same way) */
    await goTo(page, x - dx, y - dy); await align(page, x, y);
    if (!(await holdUntil(page, k, ([x, y]) => G.kdec.some(c => c.k == 'crate' && !c.gone && Math.round(c.x) == x && Math.round(c.y) == y) || !!G.hold, [x + dx, y + dy], 6000))) { const w = await page.evaluate(() => ({ me: [G.ps[0].x, G.ps[0].y, +(G.ps[0].px || 0).toFixed(2), +(G.ps[0].py || 0).toFixed(2)], crates: G.kdec.filter(c => c.k == 'crate' && !c.gone).map(c => c.x + ',' + c.y) })); throw new Error('push ' + d + ' of the crate at ' + x + ',' + y + ' (heading for ' + tx + ',' + ty + ') stalled: ' + JSON.stringify(w)); }
    await settle(page);
    if (await at(x + dx, y + dy)) { x += dx; y += dy; } else if (!(await at(x, y))) throw new Error('lost the crate that was at ' + x + ',' + y);
  }
}
/* fire the primary weapon (Q) facing direction d from tile (x,y): walk in from the opposite side so the imp faces d */
async function fireFrom(page, x, y, d) {
  const [dx, dy] = DIR[d]; await goTo(page, x - dx, y - dy); await step(page, x, y); await settle(page); await aim(page, x + dx * 2, y + dy * 2);
  const k = await keyOf(page, 'c'); await page.keyboard.press(k); await sleep(1500); await settle(page);
}
async function waitFor(page, fn, arg, ms, what) {
  try { await page.waitForFunction(fn, arg, { timeout: ms || 10000, polling: 50 }); }
  catch (e) { throw new Error('timed out waiting for ' + (what || 'condition')); }
}
const reset = () => BAD.clear();
module.exports = { keys, reset, open, startLevel, settle, god, goTo, step, face, push, aim, fireFrom, st, waitFor, sleep, pathTo, ANY };
