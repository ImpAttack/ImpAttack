/* Gates: in every level a closed gate really shuts the way. With one gate closed (and every other one open) the ground behind it must not be reachable from the start by walking or digging;
   otherwise there is a hole in the wall beside it (3-Secret's side room once opened straight into the hall behind the gate).
   Gates that have another way round on purpose go in ALLOW with the reason. */
const D = require('./driver.js');
const ALLOW = { /* level: { gate letter: why } */
  31: { X: 'the cells: the way out is the tunnel dug along the back' }, 1013: { XA: 'a shed in the yard: the doors only shut you in', XB: 'a shed in the yard: the doors only shut you in' },
  1093: { k0: 'stands alone in the hall', k1: 'stands alone in the hall', k2: 'stands alone in the hall', k3: 'stands alone in the hall' },
};
module.exports = async (run, only) => {
  const lvs = only ? String(only).split(',').map(Number) : Array.from({ length: 100 }, (_, i) => i + 1).concat(Array.from({ length: 20 }, (_, i) => 1003 + 5 * i));
  await run('gates: no way round a closed gate in ' + (only || '100 levels and 20 secret levels'), async (page, errs) => {
    const bad = []; let n = 0;
    for (const lv of lvs) {
      try {
        await D.startLevel(page, lv);
        const r = await page.evaluate(() => {
          const p = G.ps[0], cells = g => g.cells || [[g.x, g.y]], all = (G.kgate || []).filter(g => !g.open), any = new Set(all.flatMap(cells).map(c => c.join())), out = [], gs = [...new Set(all.map(g => g.g))];
          const dig = (x, y) => { const c = G.grid[y][x]; return c >= 2 && c != 4 && !(G.k1 && G.k1[y] && G.k1[y][x]) && !((G.hp[y] || [])[x] >= 9999); };
          for (const k of gs) {
            const mine = all.filter(g => g.g === k), shut = new Set(mine.flatMap(cells).map(c => c.join())), pass = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !shut.has(x + ',' + y) && (G.grid[y][x] === 0 || any.has(x + ',' + y) || dig(x, y));
            const seen = new Set([p.x + ',' + p.y]), q = [[p.x, p.y]]; while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, s = X + ',' + Y; if (seen.has(s) || !pass(X, Y)) continue; seen.add(s); q.push([X, Y]); } }
            /* a gate cell with reached ground on two opposite sides stands open to both */
            const c = mine.flatMap(cells).filter(([x, y]) => [[1, 0], [0, 1]].some(([a, b]) => seen.has((x + a) + ',' + (y + b)) && seen.has((x - a) + ',' + (y - b)))); if (c.length) out.push([k, c.map(v => v.join()).join(' ')]);
          }
          return { n: gs.length, out };
        });
        n += r.n; for (const [k, c] of r.out) if (!(ALLOW[lv] && ALLOW[lv][k])) bad.push(lv + ': gate ' + k + ' at ' + c + ' can be walked round');
      } catch (e) { bad.push(lv + ': ' + String(e.message).slice(0, 120)); }
    }
    errs.length = 0; console.log('  ' + n + ' gates looked at'); if (bad.length) throw new Error(bad.length + ' gate(s):\n  ' + bad.join('\n  '));
  });
};
