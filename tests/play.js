/* Full playthroughs: start to exit with key presses only (god mode on: these check that a level can be finished).
   Each route is the intended solution, written as player actions. Add a level by adding a route. */
const D = require('./driver.js');
const crate = (page, x, y) => page.evaluate(([x, y]) => G.kdec.some(c => c.k == 'crate' && !c.gone && c.x == x && c.y == y), [x, y]);
const ROUTES = {
  /* Berry Fields: crates, boulders, the key pen */
  28: async page => {
    /* blue: the crate east along the start row, then south onto the second blue plate; a boulder north onto the first */
    await D.push(page, 5, 11, 'r', 11, 11);
    await D.push(page, 11, 11, 'd', 11, 16);
    await D.fireFrom(page, 8, 10, 'u');
    await D.waitFor(page, () => G.cp.gA, null, 8000, 'the blue gate');
    /* gold: the crate west, then south beside the gold plate as a stopper; a boulder east along the plate's row */
    await D.push(page, 25, 8, 'l', 23, 8);
    await D.push(page, 23, 8, 'd', 23, 11);
    await D.fireFrom(page, 17, 11, 'r');
    await D.waitFor(page, () => G.cp.gB, null, 8000, 'the gold plate (key pen)');
    /* the key, then the gold gate */
    await D.goTo(page, 28, 2); await D.waitFor(page, () => G.cp.kkey, null, 5000, 'the key');
    await D.goTo(page, 28, 15); await D.waitFor(page, () => G.cp.kdoor, null, 5000, 'the gold gate to unlock');
    /* pink: the crate east then south onto the south plate; a boulder north onto the north plate */
    await D.push(page, 35, 16, 'r', 36, 16);
    await D.push(page, 36, 16, 'd', 36, 19);
    await D.fireFrom(page, 33, 10, 'u');
    await D.waitFor(page, () => G.cp.gC, null, 8000, 'the pink gate');
    await D.goTo(page, 43, 10);
  },
};
module.exports = async (run, only) => {
  for (const lv of Object.keys(ROUTES).map(Number)) {
    if (only && +only !== lv) continue;
    await run('play: level ' + lv + ' start to exit', async page => {
      /* one retry: a miss by the test bot (a boulder fired a frame late) is not a broken level; failing twice in a row is */
      for (let t = 1; ; t++) {
        try { D.reset(); await D.startLevel(page, lv); await D.god(page); await ROUTES[lv](page); await D.waitFor(page, () => window.__won, null, 15000, 'the level to be won'); return; }
        catch (e) { if (t >= 2) throw e; console.log('  (retrying level ' + lv + ': ' + String(e.message).split('\n')[0].slice(0, 120) + ')'); }
      }
    });
  }
};
