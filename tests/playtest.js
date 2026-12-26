/* Playtest: every campaign level (1-100) and every secret level is played for a while with real key presses.
   The imp heads for treasure, enemies, levers and the exit in turn, digs, drops bombs and fires its weapons, then the level is won
   (campWin) to run the win screen. Fails on any page error, a level that does not start, an imp that never moves, or a level that
   runs badly: frame times are measured the whole time.
   PHONE=1 runs it at a phone size with touch and a 4x slower CPU.
   node tests/run.js playtest          all 90 levels
   node tests/run.js playtest 57       one level */
const D = require('./driver.js');
const SECS = +(process.env.SECS || 16);
module.exports = async (run, only) => {
  const lvs = only ? [+only] : Array.from({ length: 100 }, (_, i) => i + 1).concat(Array.from({ length: 20 }, (_, i) => 1003 + 5 * i));
  await run('playtest: ' + (only || '100 levels and 20 secret levels') + ' play smoothly' + (process.env.PHONE ? ' (phone)' : ''), async (page, errs) => {
    const bad = [], rows = [];
    const K = await page.evaluate(() => KEYS[0]);
    /* frame times; frames the test itself holds up (its path finder runs inside the page) are left out */
    await page.evaluate(() => { window.__ft = []; window.__tb = 0; let l = performance.now(); const f = t => { if (window.__tb > 0) window.__tb--; else window.__ft.push(t - l); l = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
    for (const lv of lvs) {
      const n0 = errs.length; let row = { lv };
      try {
        await D.startLevel(page, lv); await D.god(page);
        const p0 = await page.evaluate(() => [G.ps[0].x, G.ps[0].y]), seen = new Set([p0.join()]);
        await page.evaluate(() => { window.__ft.length = 0; });
        const t0 = Date.now(); let tgt = null, tt = 0, n = 0;
        while (Date.now() - t0 < SECS * 1000) {
          const s = await D.st(page); if (!s || s.over) break;
          if (s.hold || s.q || s.paused) {
            /* a tutorial step that waits for a control ("Press 2 to switch to bombs"): press that control, as a player would */
            const need = await page.evaluate(() => { const h = G.hold; if (!h || h.tap) return null; const a = { base: 'b', drop: 'b', kick: 'b', cycle: 'w', buff: 'z', main: 'c', sec: 'f' }[h.cat]; return a ? KEYS[0][a] : null; });
            if (need) { await page.keyboard.press(need); await D.sleep(350); } else await D.settle(page, 8);
            continue; }
          /* a new target every few seconds: treasure, an enemy, a lever, a gate or the exit, whichever the path finder can reach */
          if (!tgt || Date.now() - tt > 3500) {
            tgt = await page.evaluate(() => {
              const p = G.ps[0], c = [];
              for (const t of G.tr || []) if (!t.m) c.push([t.x, t.y]);
              for (const m of G.mons || []) if (m.alive) c.push([m.x, m.y]);
              for (const q of (G.klever || G.levers || [])) if (q && q.x != null) c.push([q.x, q.y]);
              for (const q of G.kgate || []) c.push([q.x, q.y]);
              if (G.exit) c.push([G.exit.x, G.exit.y]);
              c.sort(() => Math.random() - .5); return c.slice(0, 6);
            });
            let pick = null; for (const c of tgt) { await page.evaluate(() => { window.__tb = 2; }); const pth = await D.pathTo(page, c[0], c[1], { thru: 1 }); if (pth && pth.length) { pick = pth; break; } }
            tgt = pick; tt = Date.now();
            if (!tgt) { /* nothing reachable: wander */ tgt = [[p0[0] + (Math.random() * 6 - 3 | 0), p0[1] + (Math.random() * 6 - 3 | 0)]]; }
          }
          const me = await page.evaluate(() => [G.ps[0].x, G.ps[0].y]); seen.add(me.join());
          while (tgt.length && tgt[0][0] == me[0] && tgt[0][1] == me[1]) tgt.shift();
          let d = null;
          if (tgt.length) { const [x, y] = tgt[0], dx = Math.sign(x - me[0]), dy = Math.sign(y - me[1]); d = dx > 0 ? 'r' : dx < 0 ? 'l' : dy > 0 ? 'd' : dy < 0 ? 'u' : null; }
          if (!d) d = ['r', 'l', 'u', 'd'][Math.random() * 4 | 0];
          await page.keyboard.down(K[d]); await D.sleep(220); await page.keyboard.up(K[d]);
          if (!tgt.length) tgt = null;
          /* use everything now and then: bomb, main weapon, secondary, buff */
          if (++n % 6 == 0) { const a = ['b', 'c', 'f', 'z'][(n / 6 | 0) % 4]; if (K[a]) await page.keyboard.press(K[a]); await D.sleep(60); }
        }
        const fr = await page.evaluate(() => { const f = window.__ft.slice(3).filter(x => x < 5000).sort((a, b) => a - b); if (!f.length) return null;
          const q = k => f[Math.min(f.length - 1, Math.floor(f.length * k))]; return { n: f.length, med: q(.5), p95: q(.95), max: f[f.length - 1], long: f.filter(x => x > 100).length }; });
        const fin = await page.evaluate(() => ({ camp: G.camp, over: !!G.over, alive: G.ps[0].alive, x: G.ps[0].x, y: G.ps[0].y }));
        seen.add(fin.x + ',' + fin.y);
        row = { lv, fps: fr ? Math.round(1000 / fr.med) : 0, p95: fr ? Math.round(fr.p95) : 0, max: fr ? Math.round(fr.max) : 0, long: fr ? fr.long : 0, tiles: seen.size };
        if (fin.camp !== lv) bad.push(lv + ': left the level by itself (camp ' + fin.camp + ')');
        if (seen.size < 3 && !fin.over) bad.push(lv + ': the imp hardly moved (' + seen.size + ' tiles)');
        if (fr && fr.p95 > (process.env.PHONE ? 60 : 40)) bad.push(lv + ': runs slowly (95% of frames under ' + Math.round(fr.p95) + ' ms, median ' + Math.round(fr.med) + ' ms)');
        if (fr && fr.long > 3) bad.push(lv + ': ' + fr.long + ' hitches over 100 ms (worst ' + Math.round(fr.max) + ' ms)');
        /* win it, to run the win screen */
        if (!fin.over) { await page.evaluate(() => campWin()); await D.sleep(900); }
        const won = await page.evaluate(() => window.__won);
        if (!won && !fin.over) bad.push(lv + ': campWin did not finish the level');
      } catch (e) { bad.push(lv + ': ' + String(e.message).split('\n')[0].slice(0, 140)); }
      if (errs.length > n0) bad.push(lv + ': page error: ' + errs[n0]);
      rows.push(row); console.log('  ' + JSON.stringify(row));
    }
    errs.length = 0;
    if (bad.length) throw new Error(bad.length + ' problem(s):\n  ' + bad.join('\n  '));
  });
};
