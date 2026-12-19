/* Smoke: every campaign level loads, its popups close with a key press, and it runs for a few seconds of walking about
   without a page error. Catches levels that crash on start, or that throw as soon as the player moves. */
const D = require('./driver.js');
module.exports = async (run, only) => {
  const lvs = only ? [+only] : Array.from({ length: 50 }, (_, i) => i + 1);
  await run('smoke: campaign levels ' + (only || '1-50') + ' load and run', async (page, errs) => {
    const bad = [];
    for (const lv of lvs) {
      const n0 = errs.length;
      try {
        await D.startLevel(page, lv); await D.god(page);
        const t0 = await page.evaluate(() => G.time), p0 = await page.evaluate(() => [G.ps[0].px || G.ps[0].x, G.ps[0].py || G.ps[0].y].join());
        for (const d of ['r', 'd', 'l', 'u']) { const k = await page.evaluate(d => KEYS[0][d], d); await page.keyboard.down(k); await D.sleep(400); await page.keyboard.up(k); await D.settle(page, 6); }
        const s = await page.evaluate(lv => ({ lv: G && G.camp, ticking: G && G.time !== undefined, ban: !!document.querySelector('#errban,.errban') }), lv);
        const t1 = await page.evaluate(() => G.time), p1 = await page.evaluate(() => [G.ps[0].px || G.ps[0].x, G.ps[0].py || G.ps[0].y].join());
        if (s.lv !== lv) bad.push(lv + ': level did not start (camp ' + s.lv + ')');
        else if (t1 === t0 && p1 === p0 && !(await page.evaluate(() => G.over || !!(G.hold && !G.hold.tap)))) bad.push(lv + ': frozen (the clock and the imp did not move)'); /* some early levels have no clock */
      } catch (e) { bad.push(lv + ': ' + String(e.message).slice(0, 120)); }
      if (errs.length > n0) bad.push(lv + ': page error: ' + errs[n0]);
    }
    errs.length = 0; /* reported per level above */
    if (bad.length) throw new Error(bad.length + ' level(s) failed:\n  ' + bad.join('\n  '));
  });
};
