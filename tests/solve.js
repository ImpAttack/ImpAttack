/* Solve: levels 55-75 can really be finished, and their puzzles cannot be skipped.
   From where the imp starts, flood the open and diggable tiles, use every puzzle piece that can be reached through its own game
   code (levers, plates and crates, sign stones, drums, mirrors, beacons, water wheels, cages, thumpers, boulders, keys, bosses),
   flood again, and go on until the exit can be reached. On a puzzle level the exit must NOT be reachable before any of that. */
const D = require('./driver.js');
const LV = [55, 56, 57, 58, 59, 60, 61, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 904, 906, 907, 908, 910]; /* 901-910: the Gauntlet; its running levels are in tests/gauntlet.js */
module.exports = async (run, only) => {
  for (const lv of only ? [+only] : LV) await run('solve: level ' + lv, async (page) => {
    await D.startLevel(page, lv); await D.god(page);
    await D.sleep(700); await D.settle(page);
    await page.evaluate(() => { setInterval(() => { if (G && (G.hold || paused || G.cp && G.cp.q && G.cp.q.length || G.cp && G.cp.say)) { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code: 'KeyJ', key: 'j', bubbles: true })); } }, 120); });
    const r = await page.evaluate(async lv => {
      const zz = ms => new Promise(r => setTimeout(r, ms)), DR = [[1, 0], [-1, 0], [0, 1], [0, -1]], log = [];
      for (const m of G.mons) if (m !== G.kboss && m !== G.za) m.stn = 1e9; /* creatures stand still: this is about the map */
      const p = G.ps[0], put = (x, y) => { p.x = p.px = p.rx = x; p.y = p.py = p.ry = y; p.vx = p.vy = 0; p.hp = 100; p.inv = 1; };
      const pass = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return false; const c = G.grid[y][x]; if (kCrateAt(x, y)) return false; if (zpAt(x, y)) return false; if (c === 0) return true; if (zPlankAt(x, y)) return true; return c >= 2 && c != 4 && c != 5; };
      const flood = (sx, sy, block) => { const d = new Int32Array(W * H).fill(-1), q = [[sx, sy]]; d[sy * W + sx] = 0; for (let h = 0; h < q.length; h++) { const [x, y] = q[h]; for (const [a, b] of DR) { const X = x + a, Y = y + b; if (!pass(X, Y) || d[Y * W + X] >= 0 || block && X == block[0] && Y == block[1]) continue; d[Y * W + X] = d[y * W + x] + 1; q.push([X, Y]); } } return d; };
      const at = (d, x, y) => x >= 0 && y >= 0 && x < W && y < H ? d[y * W + x] : -1, near = (d, x, y) => { let b = null; for (const [a, c] of DR) { const v = at(d, x + a, y + c); if (v >= 0 && (!b || v < b[2])) b = [x + a, y + c, v]; } return b; };
      const home = [p.x, p.y], out = () => { if (!G.exit) return false; const d = flood(p.x, p.y); return at(d, G.exit.x, G.exit.y) >= 0; };
      const start = out(), ticks = async (n, f) => { for (let i = 0; i < n; i++) { f(1 / 60); if (i % 400 == 399) await zz(0); } };
      const done = {}, bad = [];
      const pushable = (cr, plt) => { /* breadth-first over crate positions, with the imp's side reachable each time */
        const seen = new Set(), k = (x, y, s) => x + ',' + y + ',' + s, q = [[cr.x, cr.y, p.x, p.y, 0]], gr = G.grid[cr.y][cr.x]; G.grid[cr.y][cr.x] = 0; cr.gone = 1; let ok = -1;
        while (q.length && ok < 0) { const [x, y, px, py, n] = q.shift(); const d = flood(px, py, [x, y]); for (const [a, b] of DR) { if (at(d, x - a, y - b) < 0) continue; const X = x + a, Y = y + b; if (seen.has(k(X, Y, a + ':' + b))) continue; if (X < 1 || Y < 1 || X > W - 2 || Y > H - 2 || G.grid[Y][X] !== 0 || kCrateAt(X, Y) || G.water[Y][X]) continue; seen.add(k(X, Y, a + ':' + b)); if (X == plt.x && Y == plt.y) { ok = n + 1; break; } q.push([X, Y, x, y, n + 1]); } if (seen.size > 1500) break; }
        G.grid[cr.y][cr.x] = gr; cr.gone = 0; return ok; };
      for (let round = 0; round < 60 && !out(); round++) {
        const d = flood(p.x, p.y), did = log.length; for (const m of G.mons) if (m.alive && m !== G.kboss && m !== G.za) m.stn = 1e9; put(p.x, p.y);
        for (const o of G.zp || []) { const id = o.k + o.x + ',' + o.y; if (done[id]) continue; const n = near(d, o.x, o.y);
          if (o.k == 'plt' && !kCrateAt(o.x, o.y)) { if (at(d, o.x, o.y) < 0) continue; for (const c of G.kdec.filter(c => c.k == 'crate' && !c.used)) { const t = pushable(c, o); if (t > 0) { kCrateSet(c, o.x, o.y); c.used = 1; log.push('crate onto plate in ' + t + ' pushes'); done[id] = 1; break; } } if (done[id]) break; else continue; }
          if (!n) continue;
          if (o.k == 'tlv') { const e = flood(n[0], n[1]); let best = 1e9; for (const q of G.kgate) if (q.g == o.g) { const m = near(e, q.x, q.y); if (m) best = Math.min(best, m[2]); } const sec = best / 5 + 1; if (sec > o.tm) bad.push('timed lever: needs ' + sec.toFixed(1) + ' s, has ' + o.tm); o.tm = 1e6; zUse(o, p); done[id] = 1; log.push('timed lever, gate ' + best + ' tiles away'); }
          else if (o.k == 'ctl') continue;
          else if (o.k == 'pad') { const c = G.zp.find(q => q.k == 'ctl' && q.grp == o.grp), L = G.zp.filter(q => q.k == 'pad' && q.grp == o.grp); if (c.ok || !L.every(q => near(d, q.x, q.y))) continue;
            if (c.mode == 'ord') { const tab = G.zp.filter(q => q.k == 'tab'); if (tab.some(q => !near(d, q.x, q.y))) continue; const says = tab.length > 1 ? tab.slice().sort((a, b) => a.nm.localeCompare(b.nm)).flatMap(q => q.sy) : tab[0].sy; if (JSON.stringify(says) != JSON.stringify(c.seq)) bad.push('the tablets do not show the order'); for (const i of says) { const q = L.find(q => q.i == i); q.ut = 0; zUse(q, p); } }
            else { const dr = G.zp.find(q => q.k == 'drm' && q.grp == o.grp); dr.ut = 0; zUse(dr, p); for (let k = 0; k < 9 && !c.ok; k++) { await ticks(900, dt => { if (c.st != 2) zpTick(dt); }); const n0 = c.len; for (let i = 0; i < n0; i++) { const q = L.find(q => q.i == c.seq[i]); q.ut = 0; zUse(q, p); } } }
            if (!c.ok) bad.push('the stones do not open in the right order'); for (const q of L) done['pad' + q.x + ',' + q.y] = 1; log.push('sign stones ' + c.mode); }
          else if (o.k == 'mir') { const M = G.zp.filter(q => q.k == 'mir' && near(d, q.x, q.y)); for (const g of new Set(G.zp.filter(q => q.k == 'tgt' && q.g && !zIsOpen(q.g)).map(q => q.g))) { let ok = 0, first = -1; const T = G.zp.filter(q => q.k == 'tgt' && q.g == g), s0 = M.map(q => q.d ? 1 : 0); for (let s = 0; s < 1 << M.length && !ok; s++) { M.forEach((q, i) => { q.d = s0[i] ^ (s >> i & 1); }); zBeams(); if (T.every(q => q.on)) { ok = 1; first = s; } } if (ok) { if (!first) bad.push('the light puzzle starts solved'); log.push('mirrors lit ' + g + ' of ' + M.length); } } }
          else if (o.k == 'bcn') { if (o.on) continue; const F = G.zp.filter(q => q.k == 'flm' && near(d, q.x, q.y)); if (!F.length) continue; let best = 1e9, tm = 0; for (const f of F) { const a = near(d, f.x, f.y), e = flood(a[0], a[1]), m = near(e, o.x, o.y); if (m && m[2] / 5 < best) { best = m[2] / 5; tm = f.tm || 14; } } if (best + 1 > tm) bad.push('flame lasts ' + tm + ' s, beacon is ' + best.toFixed(1) + ' s away'); p.zfl = 9; o.ut = 0; zUse(o, p); p.zfl = 0; done[id] = 1; log.push('beacon ' + best.toFixed(1) + ' s from the flame'); }
          else if (o.k == 'slu') { o.ut = 0; zUse(o, p); if (o.on) { await ticks(900, zpTick); done[id] = 1; log.push('water wheel' + (o.dn ? '' : ' NOT drained')); await zz(200); } }
          else if (o.k == 'cag') { for (let i = 0; i < 3; i++) { o.ut = 0; zUse(o, p); } done[id] = 1; log.push('cage'); await zz(200); }
          else if (o.k == 'thm') { const n0 = G.kgate.filter(q => q.open).length; put(...home); o.ut = 0; zUse(o, p); for (let i = 0; i < 60 && G.kgate.filter(q => q.open).length == n0; i++) { put(...home); await ticks(60, dt => { zpTick(dt); wormUpdate(dt); }); } G.worm = null; if (G.kgate.filter(q => q.open).length == n0) bad.push('the worm did not break the wall'); done[id] = 1; log.push('thumper'); }
        }
        for (const l of G.klev || []) if (!l.on && (at(d, l.x, l.y) >= 0 || near(d, l.x, l.y))) { l.t = 0; kLever(l); log.push('lever ' + l.c); }
        for (const q of G.kgate) if (q.skin == 'crk' && !q.open && near(d, q.x, q.y) && !(G.zp || []).some(o => o.k == 'thm')) { /* a boulder: a ram has to be able to run at it in a straight line of 3 tiles or more */
          const n = near(d, q.x, q.y); let run = 0; for (const [a, b] of DR) { let k = 0; while (k < 12 && pass(q.x + a * (k + 1), q.y + b * (k + 1)) && G.grid[q.y + b * (k + 1)][q.x + a * (k + 1)] === 0) k++; run = Math.max(run, k); } if (run < 3) { continue; } zCrack(q.x, q.y); log.push('boulder ' + q.g + ', run-up ' + run); }
        for (const k of G.kdec) if (k.k == 'key' && !k.taken && at(d, k.x, k.y) >= 0) { k.taken = 1; if (k.on) k.on(k); else G.cp.kkey = 1; log.push('key'); }
        for (const z of G.zcr || []) if (z.alive && z.onDie && at(d, z.x, z.y) >= 0) { z.alive = false; z.onDie(z); log.push('thief'); }
        /* keyed gates and story triggers: walk around */
        const e = flood(p.x, p.y), kg = G.kgate.find(q => q.g == 'K' && !q.open && near(e, q.x, q.y)); if (kg && G.cp.kkey) { const n = near(e, kg.x, kg.y); put(n[0], n[1]); await zz(300); }
        if (lv == 910) for (const y of [94, 62, 30]) if (!done['st' + y] && at(e, 24, y) >= 0) { done['st' + y] = 1; put(24, y); await zz(700); }
        for (const b of [G.kboss, G.za]) if (b && b.alive && (at(e, b.x, b.y) >= 0 || lv == 55 || lv == 75)) { put(...(near(e, b.x, b.y) || home)); await zz(400); for (let i = 0; i < 40; i++) { await zz(60); if (!G.hold && !(G.cp.q && G.cp.q.length) && i > 8) break; } if (b.k == 'cmd' && lv == 910) { G.zcut = 3; b.hp = 1; await zz(900); log.push('commander'); continue; } if (b.k == 'cmd') { G.zcut = 3; b.hp = 1; for (let i = 0; i < 60 && !G.over; i++) await zz(100); return { start, log: log.concat('commander'), bad, out: !!window.__won, end: 1 }; } b.hp = 0; monKill(b, p); log.push('boss ' + b.k); await zz(1200); }
        if (G.zwb && G.zwb.hp > 0) { G.zwb.hp = 0; log.push('worm'); await zz(600); }
        put(p.x, p.y); await zz(260); if (log.length == did && round > 4) break;
      }
      const o = out(); const d = flood(p.x, p.y);
      return { start, log, bad, out: o, shut: [...new Set(G.kgate.filter(q => !q.open).map(q => q.g))], ex: G.exit && [G.exit.x, G.exit.y], loot: G.tr.filter(t => at(d, t.x, t.y) < 0 && !t.c).map(t => t.x + ',' + t.y), mons: G.mons.filter(m => m.alive && !KHUM[m.k].fly && at(d, m.x, m.y) < 0).map(m => m.k + ' ' + m.x + ',' + m.y) };
    }, lv);
    if (process.env.LOG) console.log('  ' + lv + ': ' + r.log.join(' | ') + (r.loot && r.loot.length ? ' | loot out of reach ' + r.loot : '') + (r.mons && r.mons.length ? ' | walled in ' + r.mons : ''));
    const w = r.bad.slice(); if (!r.out) w.push('the exit cannot be reached; still shut: ' + r.shut + '; done: ' + r.log.join(', ')); if (r.start) w.push('the exit can be reached without solving anything'); if (r.loot && r.loot.length) w.push('treasure out of reach: ' + r.loot); if (r.mons && r.mons.length) w.push('creatures walled in: ' + r.mons);
    if (w.length) throw new Error(w.join('; '));
  });
};
