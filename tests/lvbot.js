/* the bot of tests/level1.js and level2.js: LB.go(x, y) walks and digs to a tile through the game's own code, answers every lesson and slaps what comes close */
/* the bot, in the page. The game's own clock is stopped: every step is one update of 1/60 s */
const BOT = () => {
  const U = update, LB = window.LB = { on: 0, log: [], t: 0, dead: 0, seen: {}, lava: 99 }; update = function () { if (LB.on) return U.apply(this, arguments); };
  const DR = [[1, 0], [-1, 0], [0, 1], [0, -1]], P = () => G.ps[0], act = f => { /* the bot aims, not the camera */ const o = window.TP && TP.on; if (o) TP.on = false; try { AIM = null; f(); } finally { if (o) TP.on = o; } };
  LB.start = lv => { startCampaign0(lv || 1); LB.log = []; LB.t = 0; LB.dead = 0; LB.lava = 99; LB.was = true; LB.hc = 0; };
  const dist = (tx, ty) => { /* cheapest way to a tile: dirt costs more than floor, rock more than dirt */
    const c = (x, y) => { const v = G.grid[y][x]; if (v === 1 || v === 4 || v === 5 || G.hp[y][x] > 9000 || G.lava[y][x] || G.traps.some(t => t.x == x && t.y == y && !t.gone) || (G.tch || []).some(t => t.mim && t.x == x && t.y == y)) return 1e9; if (G.camp === 4 && G.klev.some(l => l.x == x && l.y == y)) return 20; /* round a lever, not over it */ return v === 0 ? (G.water[y][x] ? 2 : 1) : v === 2 ? 5 : 11; };
    const d = new Float64Array(W * H).fill(1e9), q = [[0, tx, ty]]; d[ty * W + tx] = 0; while (q.length) { q.sort((a, b) => b[0] - a[0]); const [v, x, y] = q.pop(); if (v > d[y * W + x]) continue; const k = c(x, y); for (const [a, b] of DR) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= W || Y >= H || c(X, Y) >= 1e9) continue; const n = v + k; if (n < d[Y * W + X]) { d[Y * W + X] = n; q.push([n, X, Y]); } } } return d; };
  LB.step = () => { const p = P(), c = G.cp;  LB.on = 1; const wx = p.x, wy = p.y; try { U(1 / 60); } finally { LB.on = 0; } LB.t += 1 / 60; if (p.alive !== LB.was) { LB.was = p.alive; if (!p.alive) { LB.dead++; LB.log.push('died at ' + wx + ',' + wy + ' step ' + c.step + ' ' + (G.notes || []).slice(-2).map(n => n.t || n.s || '').join('/')); } }
    const h = G.hold; if (!h) return; LB.hc += 1 / 60; if (h.tap) { if (h.wait <= 0) { const t = G.bub ? G.bub.nm + ': ' + G.bub.txt : chEl.querySelector('b') && chEl.querySelector('b').textContent; if (t) LB.seen[t] = 1; clrHold(); } return; } if (LB.hc < .3) return; LB.hc = 0; LB.seen[h.cat] = 1;
    act(() => { if (h.cat == 'cycle') cycleBase(p); else if (h.cat == 'base' || h.cat == 'drop' || h.cat == 'kick') baseUse(p); else slot(p, h.cat); }); };
  /* walk to a tile, slapping whatever comes close */
  const K = KEYS[0], key = (x, y) => { down[K.l] = x < 0; down[K.r] = x > 0; down[K.u] = y < 0; down[K.d] = y > 0; };
  LB.go = (...a) => { try { return go(...a); } finally { key(0, 0); } };
  const go = (x, y, sec, stop) => { let d = null, n = 0, sl = 0; const t0 = LB.t; while (LB.t - t0 < (sec || 60)) { if (G.over) return true; const p = P(); if (stop && stop(p)) return true; if (p.alive && p.x == x && p.y == y && !G.hold && Math.abs(p.rx - x) < .3 && Math.abs(p.ry - y) < .3) return true; LB.step(); if (G.hold || !p.alive) continue;
      if (c1run()) for (let r = 0; r < 9; r++) { let hit = 0; for (let a = -r; a <= r && !hit; a++) for (const [u, v] of [[a, -r], [a, r], [-r, a], [r, a]]) if (G.lava[p.y + v] && G.lava[p.y + v][p.x + u] && p.x > 8 | 0) { hit = 1; break; } if (hit) { LB.lava = Math.min(LB.lava, r); break; } }
      sl -= 1 / 60; const m = G.mons.concat(G.mimics || [], G.gobs || []).find(m => m.alive && !m.sleep && m.st != 'dig' && Math.max(Math.abs(m.x - p.x), Math.abs(m.y - p.y)) == 1); if (m && sl <= 0) { p.fx = Math.sign(m.x - p.x); p.fy = Math.sign(m.y - p.y); p.base = 'slap'; act(() => baseUse(p)); sl = .45; }
      if (n-- <= 0) { d = dist(x, y); n = 20; } let b = null, bv = d[p.y * W + p.x]; for (const [a, e] of DR) { const v = d[(p.y + e) * W + p.x + a] + (G.camp === 4 && (p.x + a !== x || p.y + e !== y) && G.klev.some(l => l.x == p.x + a && l.y == p.y + e) ? 20 : 0); if (v < bv) { bv = v; b = [a, e]; } } if (!b) continue; const vt = (G.vents || []).some(q => q.x == p.x + b[0] && q.y == p.y + b[1]) && LB.vent && LB.vent(p.x + b[0], p.y + b[1]); key(0, 0); if (!vt) { /* line up with the tile first, so corners do not catch */ const ax = p.x - p.rx, ay = p.y - p.ry; key(b[0] || (Math.abs(ax) > .12 ? Math.sign(ax) : 0), b[1] || (Math.abs(ay) > .12 ? Math.sign(ay) : 0)); } }
    return false; };
  const c1run = () => G && G.cp && G.cp.run; LB.dist = dist;
  /* a vent that is about to blast */ LB.vent = (x, y) => (G.vents || []).some(v => v.x == x && v.y == y && (G.clk + v.ph) % 4 > 2.1);
  LB.bell = (y) => { if (!LB.go(8, y, 60)) return false; for (let k = 0; k < 3; k++) { const p = P(); p.fx = -1; p.fy = 0; act(() => slot(p, 'main')); for (let i = 0; i < 100; i++) LB.step(); if (G.tw.bells.some(q => q.rung && q.y == y || q.rung && y == 23 && q.x == 3)) return true; } return false; };
};
module.exports = BOT;
