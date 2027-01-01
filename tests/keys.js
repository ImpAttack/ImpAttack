/* Second keys and mouse buttons: every action has two boxes in the settings and in the pause menu; keys, mouse buttons (also those at the thumb) and the wheel can be put in them, and they really play.
   Also the bar that makes the highlight fainter or stronger.   node tests/keys.js   (SHOT=<folder>)   Needs CHROME_PATH */
require('./gpu.js');
const http = require('http'), fs = require('fs'), path = require('path'); const ROOT = path.resolve(__dirname, '..');
const pw = require(path.join(ROOT, 'server/node_modules/playwright')), D = require('./driver.js');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json' };
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : '  ' + JSON.stringify(x))); };
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }); await new Promise(r => s.listen(0, '127.0.0.1', r));
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 1100, height: 700 } })).newPage(), errs = [], cdp = await p.context().newCDPSession(p); p.on('pageerror', e => errs.push(e.message));
  const E = (f, a) => p.evaluate(f, a), wait = D.sleep, shot = n => process.env.SHOT ? p.screenshot({ path: path.join(process.env.SHOT, 'keys-' + n + '.png') }) : 0;
  /* the buttons at the thumb: playwright knows only three */
  const thumb = async (n, x, y) => { const q = { x, y, button: n == 3 ? 'back' : 'forward', clickCount: 1 }; await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...q, buttons: n == 3 ? 8 : 16 }); await wait(60); await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...q }); await wait(60); };
  try {
    const U = 'http://127.0.0.1:' + s.address().port + '/index.html?nogate=1&nosticks=1'; await D.open(p, U);
    const k = () => E(() => JSON.parse(JSON.stringify(KEYS[0])));
    let v = await k(); ok([v.b, v.b2, v.s, v.s2, v.c, v.f, v.z, v.z2, v.v, v.w, v.zi, v.zo].join() === 'Mouse2,,Mouse0,KeyF,Space,ShiftLeft,ControlLeft,Mouse3,KeyQ,KeyE,Digit1,Digit2', 'the defaults the user chose', v);
    /* saves from before: never changed = the new ones; changed = they stay as they are */
    v = await E(() => { const O = { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD', b: 'Space', s: 'KeyF', f: 'KeyE', c: 'KeyQ', z: 'ShiftLeft', w: 'Digit2', v: 'Digit1', x: 'KeyC', y: 'KeyV' }, a = keysOld([{ ...O }, {}])[0], b = keysOld([{ ...O, c: 'KeyT' }, {}])[0], c = keysOld([{ ...KDEF[0], c: 'KeyQ' }, {}])[0]; return [Object.keys(a).length, b.c, b.v, b.zi, b.z2, c.c, c.f]; }); ok(v.join() === '0,KeyT,Digit1,,,KeyQ,ShiftLeft', 'old saves: unchanged keys move over, changed ones stay', v);
    await E(() => { startCampaign0(16); clrHold(); window.L = []; for (const n of ['baseAs', 'slot', 'cycleBase', 'cycleBack']) { const f = window[n]; window[n] = function (p, c) { if (p === G.ps[0]) L.push(n == 'baseAs' || n == 'slot' ? c : n); }; }
      G.fogOn = false; setInterval(() => { if (!G) return; const q = G.ps[0]; q.hp = 100; q.inv = 9; if (G.hold && G.hold.tap) clrHold(); if (G.cp) G.cp.q = []; G.mons = []; TP.hc = 0; }, 50); }); await wait(2500);
    const L = async () => { await wait(120); return E(() => L.splice(0).join()); }; await L();
    await p.mouse.move(550, 300); await p.mouse.click(550, 300); ok(await L() === 'slap', 'left click slaps once'); await p.mouse.click(550, 300, { button: 'right' }); ok(await L() === 'bomb', 'right click is one bomb');
    await p.mouse.wheel(0, -100); v = [await L()]; await wait(300); await p.mouse.wheel(0, 100); v.push(await L()); await thumb(3, 550, 300); v.push(await L()); for (const q of ['ControlLeft', 'KeyQ', 'KeyE']) { await p.keyboard.press(q); v.push(await L()); } ok(v.join('|') === 'main|sec|buff|buff|cycleBack|cycleBase', 'the defaults play: wheel up, wheel down, thumb, Ctrl, Q and E', v);
    { const z = async q => { const a = await E(() => TP.hd); await p.keyboard.down(q); await wait(250); await p.keyboard.up(q); await wait(60); return await E(() => TP.hd) - a; }; v = [await z('Digit1'), await z('Digit2')]; ok(v[0] < -1 && v[1] > 1 && await L() === '', '1 zooms in, 2 zooms out', v); }
    /* from here on with the old keys: every box is filled by hand */
    await E(() => { Object.assign(KEYS[0], { b: 'Space', b2: 'Mouse2', s: 'KeyF', s2: 'Mouse0', c: 'KeyQ', c2: '', f: 'KeyE', f2: '', z: 'ShiftLeft', z2: '', w: 'Digit2', v: 'Digit1', zi: '', zo: '' }); });
    const z0 = await E(() => TP.hd); await p.mouse.wheel(0, 100); await wait(200); ok(await E(() => TP.hd) !== z0 && await L() === '', 'the wheel zooms while nothing is bound to it');
    /* put new ones in, in the pause menu */
    const box = async (a, how) => { await E(() => { pauseOpen(); pzTab = 'ctl'; pzRender(); }); const q = p.locator('#pause [data-pk2="' + a + '"], [data-pk2="' + a + '"]').first(); await q.scrollIntoViewIfNeeded(); await q.click(); await wait(60); const w = await E(() => binding && binding[1]); const r = await q.boundingBox(); await how(r.x + r.width / 2, r.y + r.height / 2); await wait(120); const o = await E(a => [binding, pzEl.classList.contains('on'), [...pzEl.querySelectorAll('[data-pk2="' + a + '"]')].map(b => b.textContent)[0]], a); return [w, ...o]; };
    v = await box('c2', async () => { await p.mouse.move(550, 350); await p.mouse.wheel(0, -100); }); ok(v[0] === 'c2' && !v[1] && v[2] && v[3] === 'Wheel up', 'primary weapon: wheel up', v); await shot('pause'); await wait(500);
    v = await box('f2', async (x, y) => thumb(3, x, y)); ok(v[3] === 'Mouse 4' && await p.url().includes('index.html'), 'secondary weapon: the lower thumb button, and the page does not go back', v);
    v = await box('z2', async (x, y) => thumb(4, x, y)); ok(v[3] === 'Mouse 5', 'buff: the upper thumb button', v);
    v = await box('w2', async (x, y) => p.mouse.click(x, y, { button: 'middle' })); ok(v[3] === 'Wheel click', 'the switch at a station: the wheel button', v);
    v = await box('v2', async () => p.keyboard.press('KeyG')); ok(v[3] === 'G', 'the switch back: G as its second key', v);
    v = await box('u2', async () => p.keyboard.press('ArrowUp')); ok(v[3] === 'Up', 'walking up: the arrow as well', v);
    v = await box('l2', async () => p.keyboard.press('Escape')); ok(v[3] === '-' && !v[1], 'Esc cancels', v);
    await E(() => pauseClose()); await wait(300); await L();
    await p.mouse.move(550, 300); await p.mouse.wheel(0, -100); v = [await L()]; await wait(300); await thumb(3, 550, 300); v.push(await L()); await thumb(4, 550, 300); v.push(await L()); await p.mouse.click(550, 300, { button: 'middle' }); v.push(await L()); await p.keyboard.press('KeyG'); v.push(await L()); await p.keyboard.press('KeyQ'); v.push(await L()); await p.keyboard.press('Space'); v.push(await L());
    ok(v.join('|') === 'main|sec|buff|cycleBase|cycleBack|main|bomb', 'they play, once a press, and the first keys still do too', v); ok(await p.url().includes('index.html'), 'the thumb buttons never leave the page');
    /* both keys of one direction held: letting go of one keeps walking */
    v = await E(() => [KEYS[0].u]); await p.keyboard.down('ArrowUp'); await wait(40); const w1 = await E(() => !!down.KeyW); await p.keyboard.down('KeyW'); await p.keyboard.up('ArrowUp'); await wait(40); const w2 = await E(() => !!down.KeyW); await p.keyboard.up('KeyW'); await wait(40); const w3 = await E(() => !!down.KeyW); ok(w1 && w2 && !w3, 'the second key walks, and letting go of one of two keeps walking', [w1, w2, w3]);
    /* the same key twice: the two swap; the left button by a second click; empty a box */
    v = await box('em2', async () => p.keyboard.press('KeyG')); ok(await E(() => KEYS[0].em2 === 'KeyG' && KEYS[0].v2 === ''), 'a key that was used moves to its new place', await k());
    v = await box('em2', async (x, y) => p.mouse.click(x, y)); ok(v[3] === 'L-Click' && await E(() => KEYS[0].s2 === 'KeyG'), 'a second click on the box means the left mouse button, and the two swap', v);
    v = await box('em2', async () => p.keyboard.press('Delete')); ok(v[3] === '-', 'Delete empties a box', v);
    v = await box('s', async () => p.keyboard.press('Delete')); ok(await E(() => KEYS[0].s === 'KeyG' && KEYS[0].s2 === ''), 'the first box emptied: the second key moves up', await k());
    await box('s', async (x, y) => p.mouse.click(x, y)); await E(() => pauseClose()); await wait(200); await L(); await p.mouse.click(550, 300); ok(await L() === 'slap', 'a mouse button can also be the first key');
    ok(await E(() => { const h = keysOnly(() => keyName(KEYS[0].s)); return h == 'L-Click'; }), 'and it is named L-Click'); await shot('hud');
    /* typing and menus are left alone */
    await E(() => { pauseOpen(); pzTab = 'ctl'; pzRender(); }); await L(); await p.locator('#pzr').click(); v = [await L(), await E(() => paused)]; ok(v[0] === '' && !v[1], 'in the menu the mouse only clicks', v);
    /* kept, also after a reload; Reset brings the old ones back */
    await E(() => { keysSave(); save(); }); await D.open(p, U); v = await k(); ok(v.c2 === 'WheelUp' && v.f2 === 'Mouse3' && v.s === 'Mouse0', 'kept after a reload', v);
    v = await E(() => { document.getElementById('optb').click(); const n = optEl.querySelectorAll('[data-a]').length; optEl.querySelector('[data-o=reset]').click(); return [n, KEYS[0].s, KEYS[0].s2, KEYS[0].c, KEYS[0].b2]; }); ok(v.join() === '28,Mouse0,KeyF,Space,', 'Settings: two boxes for each of 14 actions, and Reset', v); await shot('settings');
    /* the transparency bar */
    v = await E(() => { const f = g.fill, o = []; const probe = n => { const e = optEl.querySelector('[data-pxa]'); e.value = n; e.dispatchEvent(new Event('input', { bubbles: true })); let a = 0; const c = g; const fl = g.fill; g.fill = function () { a = +/, ?([\d.]+)\)$/.exec(this.fillStyle)[1]; }; try { pxDraw([{ c: [5, 5, 1] }], .5); } finally { g.fill = fl; } return a; }; for (const n of [0, 50, 100]) o.push(probe(n)); probe(50); return [o, optEl.querySelectorAll('.pxbar').length, optEl.querySelector('[data-pxa]').closest('label').previousElementSibling.querySelector('[data-pxc]') ? 1 : 0]; }); ok(v[0][0] > 0 && v[0][0] < .04 && Math.abs(v[0][1] - .085) < .01 && v[0][2] > .3 && v[1] === 2 && v[2] === 1, 'below the colour bar: from nearly gone to strong, the middle is how it was', v);
    await E(() => optEl.querySelector('[data-pxa]').scrollIntoView({ block: 'center' })); await shot('bar'); ok(!errs.length, 'no errors', errs.slice(0, 4));
  } catch (e) { ok(false, 'ran to the end', e.message.slice(0, 500)); }
  await b.close(); s.close(); console.log(bad ? bad + ' failed' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
