/* Reach: in every level (campaign 1-100 and every secret level), every open area can be reached from where the imp starts,
   by walking or digging. Every lever gate is opened the way the game opens it (so a rope bridge lowers), puzzle gates and a vault door
   count as open; unbreakable rock does not. Catches a doorway that was never carved (33-Secret's start room) and a gate that opens
   onto solid rock (levels 57, 59 and 68 had rocks, trees or a maze wall right behind a gate).
   An open area that should stay sealed (a secret reached by a special way in, a fenced garden) goes in ALLOW with the reason. */
const D = require('./driver.js');
const ALLOW = {
  /* level: [[x0, y0, x1, y1, why], ...]: an unreachable area lying wholly inside one of these boxes is expected.
     Only empty pockets go here: an area with a character, chest, monster or treasure in it is always reported. */
  38: [[42, 26, 43, 29, 'an empty pocket in the rock at the map edge'], [35, 29, 38, 30, 'an empty pocket in the rock at the map edge']],
  1028: [[8, 18, 20, 28, 'the bramble maze: its root plates open the way']],
  1063: [[4, 20, 7, 38, 'the hall of yesterday: your shadows open the doors'], [9, 20, 13, 38, 'the hall of yesterday'], [15, 20, 19, 38, 'the hall of yesterday']],
  1058: [[2, 60, 13, 74, 'the far side of the ice mirror: only the reflection walks there']],
  1033: [[8, 18, 20, 28, 'the islands of the sinking slabs: the slabs between them are the way']],
};
module.exports = async (run, only) => {
  const lvs = only ? [+only] : Array.from({ length: 100 }, (_, i) => i + 1).concat(Array.from({ length: 20 }, (_, i) => 1003 + 5 * i));
  await run('reach: every open area of ' + (only || '100 levels and 20 secret levels') + ' can be reached', async (page, errs) => {
    const bad = [];
    for (const lv of lvs) {
      try {
        await D.startLevel(page, lv);
        await page.evaluate(() => { for (const g of new Set((G.kgate || []).map(q => q.g))) kOpenGates(g); });
        await D.sleep(300); /* a level's own logic follows the gates (59 lowers the second row of each bridge) */
        const r = await page.evaluate(allow => {
          /* doors that open as you play: kingdom gates, puzzle gates (level 16), a vault door opened by its plate */
          const p = G.ps[0], gate = new Set((G.kgate || []).concat(G.gates || []).flatMap(g => (g.cells || [[g.x, g.y]]).map(([x, y]) => x + ',' + y)));
          for (const q of (G.tw && G.tw.cracks || []).concat((G.crw || []).map(([x, y]) => ({ x, y })))) gate.add(q.x + ',' + q.y); /* cracked walls: a beetle, a keg or a cart opens them */
          if (G.camp === 8) gate.add('59,9'); /* the rival's door: opens when the cart race is won (tests/level8.js) */
          if (G.tw && G.tw.vault) gate.add(G.tw.vault.x + ',' + G.tw.vault.y);
          const dig = (x, y) => { const c = G.grid[y][x]; return c >= 2 && c != 4 && !(G.k1 && G.k1[y] && G.k1[y][x]) && !((G.hp[y] || [])[x] >= 9999); };
          const pass = (x, y) => x >= 0 && y >= 0 && x < W && y < H && (G.grid[y][x] === 0 || gate.has(x + ',' + y) || dig(x, y));
          const seen = new Uint8Array(W * H), q = [[p.x, p.y]]; seen[p.y * W + p.x] = 1;
          while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (!pass(X, Y) || seen[Y * W + X]) continue; seen[Y * W + X] = 1; q.push([X, Y]); } }
          /* group the open floor that was not reached into areas */
          const out = [], done = new Uint8Array(W * H);
          for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
            if (G.grid[y][x] !== 0 || seen[y * W + x] || done[y * W + x]) continue;
            const cells = [], st = [[x, y]]; done[y * W + x] = 1;
            while (st.length) { const [a, b] = st.pop(); cells.push([a, b]); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = a + u, Y = b + v; if (X < 0 || Y < 0 || X >= W || Y >= H || G.grid[Y][X] !== 0 || seen[Y * W + X] || done[Y * W + X]) continue; done[Y * W + X] = 1; st.push([X, Y]); } }
            const has = k => cells.some(([a, b]) => k(a, b));
            const what = [has((a, b) => (G.npcs || G.snpc || []).some(n => n.x == a && n.y == b)) && 'a character', has((a, b) => (G.kchest || G.chests || []).some(c => c.x == a && c.y == b)) && 'a chest',
              has((a, b) => (G.mons || []).some(m => m.alive && m.x == a && m.y == b)) && 'a monster', has((a, b) => (G.tr || []).some(t => t.x == a && t.y == b)) && 'treasure'].filter(Boolean);
            if (cells.length < 4 && !what.length) continue; /* a stray pocket in the rock */
            if (!what.length && (allow || []).some(([a, b, c, d]) => cells.every(([u, v]) => u >= a && u <= c && v >= b && v <= d))) continue;
            const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
            out.push(cells.length + ' tiles at x ' + Math.min(...xs) + '-' + Math.max(...xs) + ', y ' + Math.min(...ys) + '-' + Math.max(...ys) + (what.length ? ' with ' + what.join(', ') : ''));
          }
          return out;
        }, ALLOW[lv] || []);
        for (const a of r) bad.push(lv + ': sealed area: ' + a);
      } catch (e) { bad.push(lv + ': ' + String(e.message).slice(0, 120)); }
    }
    errs.length = 0;
    if (bad.length) throw new Error(bad.length + ' sealed area(s):\n  ' + bad.join('\n  '));
  });
};
