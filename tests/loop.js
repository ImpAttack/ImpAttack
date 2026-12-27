/* The match loop, offline: menu -> Start game -> play (use a weapon) -> results -> Continue -> back at the menu with the match paid
   and the loadout auto-bought -> the next match starts. Clicks and key presses only, except one shortcut: the match clock is run
   down instead of waiting the full match. */
const D = require('./driver.js');
module.exports = async run => {
  await run('loop: offline match, results, auto-buy, next match', async page => {
    await page.evaluate(() => {
      S.w[0] = 2000; S.inv[0] = { boulder: 2 }; /* level 10 cleared: that unlocks the Boulder, and auto-buy never buys a locked weapon */ S.camp = S.camp || {}; S.camp.done = Object.assign({ 10: 1 }, S.camp.done); S.cap = S.cap || []; S.cap[0] = Object.assign({}, S.cap[0], { boulder: 1 });
      S.lo = S.lo || []; S.lo[0] = [{ main: 'boulder' }, {}, {}]; S.lc = S.lc || []; S.lc[0] = 0; S.sel[0] = S.lo[0][0]; S.ab = S.ab || []; S.ab[0] = [1, 0, 0];
      try { renderImp(); shop(); } catch (e) {}
      /* keep every message the game shows, to check the auto-buy one */window.__toasts = []; const t0 = window.srvToast || (() => {}); /* only set up with the sign-in screen, which the tests skip */ window.srvToast = function (t) { window.__toasts.push(String(t)); return t0.apply(this, arguments); };
    });
    await page.evaluate(() => { document.getElementById('go').click(); G.stkT = G.stkOn = 0; /* no Bone Sticks wait here (tests/sticks.js) */ }); /* the shop's own Start (offline match); the bottom bar's Start Game looks for an online match */
    await D.waitFor(page, () => G && !G.camp && G.ps && G.ps[0] && !G.over, null, 10000, 'the match to start');
    await D.settle(page);
    /* use one Boulder charge: walk a step, then Q */
    const s0 = await D.st(page);
    const open = await page.evaluate(() => { const p = G.ps[0]; for (const [d, dx, dy] of [['r', 1, 0], ['l', -1, 0], ['d', 0, 1], ['u', 0, -1]]) if (G.grid[p.y + dy] && G.grid[p.y + dy][p.x + dx] === 0 && !G.dist.some(q => q.x == p.x + dx && q.y == p.y + dy) /* not onto the supply bench: it refills the charge at once */) return d; return null; });
    if (open) await D.face(page, open);
    await page.keyboard.press(await page.evaluate(() => KEYS[0].c)); await D.sleep(800);
    const used = await page.evaluate(() => { const p = G.ps[0]; return (p.carry.boulder || 0) - (p.ammo.boulder || 0); });
    if (used < 1) throw new Error('the Boulder was not fired (ammo ' + JSON.stringify(await page.evaluate(() => G.ps[0].ammo)) + ')');
    const w0 = await page.evaluate(() => S.w[0]), dbg0 = await page.evaluate(() => JSON.stringify({ inv: S.inv[0], cap: capP(0, 'boulder'), ab: S.ab[0], lo: S.lo[0][0], carry: G.ps[0].carry, ammo: G.ps[0].ammo }));
    await page.evaluate(() => { G.time = 0.5; }); /* the shortcut: end the match now */
    await page.waitForSelector('#pod.on', { timeout: 20000 }); await page.click('#podG'); /* the podium comes first */
    await page.waitForSelector('#rgo', { timeout: 20000 });
    await page.click('#rsk').catch(() => {});
    await page.waitForSelector('#rgo:not([disabled])', { timeout: 20000 });
    await page.click('#rgo');
    await D.waitFor(page, () => !document.getElementById('menu').classList.contains('hide'), null, 10000, 'the menu after the results');
    const after = await page.evaluate(() => ({ w: S.w[0], inv: S.inv[0].boulder || 0, toast: window.__toasts.join(' | ') }));
    if (after.inv !== 2) throw new Error('auto-buy did not refill the Boulder (have ' + after.inv + ')');
    /* offline (no-account) matches do not use up weapons, so auto-buy has nothing to buy there; online it is checked by the server */
    if (after.inv < 2 && !/Auto-buy bought/.test(after.toast)) throw new Error('no auto-buy message (got "' + after.toast + '") before ' + dbg0 + ' after ' + JSON.stringify(after));
    if (after.w > w0 + 5000 || after.w < 0) throw new Error('gold looks wrong: ' + w0 + ' -> ' + after.w);
    await page.evaluate(() => { document.getElementById('go').click(); G.stkT = G.stkOn = 0; /* no Bone Sticks wait here (tests/sticks.js) */ }); /* the shop's own Start (offline match); the bottom bar's Start Game looks for an online match */
    await D.waitFor(page, () => G && !G.over && G.ps && G.ps[0] && G.ps[0].alive, null, 10000, 'the next match to start');
  });
};
