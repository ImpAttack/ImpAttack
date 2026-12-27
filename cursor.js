/* The mouse cursor: an imp's pointing hand, the tip of the claw is where you click (pictures: tools/cursor). It has the skin of the imp and the look shown on the imp page, and changes
   the moment you switch. A locked imp changes nothing: its colours are still a secret. Style sheets write cursor:var(--cur0,default) and cursor:var(--cur,pointer): the same hand. */
(() => {
  /* the four looks of each imp, the original first: skin (a/b = a hand in two halves), then the wristband and the claws where they are not leather and horn */
  const COL = {
    Diggler: ['d8754f', '5fc4dc', 'e6c090 d8402f', 'd8754f d9a35c'], Swoop: ['7484cc', 'cc5660', 'd8bc3c', 'eef2f2 d8b84a 8a7a6c'], Skrrt: ['b8b85c', 'c8433a e8e4dc', '44447a 6adcd8', 'cc9a5a f07a24'],
    Glutt: ['f2c440 7a3a5a', 'f4b48c f4f0ea', 'f49abc 8a4634', '78d088 3a3448'], Grudge: ['d8483a', '4e3c32 f4811a f4811a', 'f098cc', 'd8483a ecc04c'], Sett: ['8e4a96', 'a4bed4 d8443c', '78a058 e03c30', 'b48c5c'],
    Panzer: ['9a968f', '6e9050 d84a3a', 'cc9c38 c03a30', 'aca698 4a70b8'], Galvic: ['f08a40', 'a45ae4 f0d84c', 'd4d8d6 b03a34 6a6460', 'f258c4 e8ecf4'], Pinch: ['b48c96', '9c8674 b02c34', '5c5aa4 b8404a', '48b45c d8a83c'],
    Switch: ['d85c78/ece0d8 6a4c94', '46424a/ece6e0 1c1a1e', 'd85c78/ece0d8 34d888', 'f2cc58/6876c4 e8e0d0'], Wick: ['d08a5a', 'f0a8c8 f4ecd8', 'd08a5a e83a2e', '6498e0 e8d84a'], Latch: ['c4a84c', '8cc848 f080b0', '54b8c4 6a2c94', 'ec849c e83460'],
    Morbid: ['ecdcc8 6c4866 5c4a48', 'ecdfc4 2c262c 3a3230', 'e8dcc0 3c7048 5a5040', 'd8ecf4 3c6488 4a6a88'] };
  const root = document.documentElement, memo = {}, hex = h => [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)), W = 34, H = 46; let src = null, now = '', want = 'Diggler0';
  /* light and shade in a colour: dark and a little warmer in the folds, nearly white where it shines */
  const shade = (c, l, o) => { for (let i = 0; i < 3; i++) { const v = l < .62 ? c[i] * (.16 + 1.355 * l) : c[i] + (255 - c[i]) * (l - .62) * .75; o[i] = Math.min(255, v + (i ? 0 : 10 * (1 - l) * l)); } };
  async function make(key) {
    const n = key.slice(0, -1), [s, b = 'a8804f', k = ''] = COL[n][+key.slice(-1)].split(' '), sk = s.split('/').map(hex), light = sk.every(c => (c[0] * .3 + c[1] * .59 + c[2] * .11) > 205), cl = hex(k || (light ? '6a5a4c' : 'dccdb0')), bd = hex(b);
    const c = document.createElement('canvas'); c.width = W * 3; c.height = H * 3; const g = c.getContext('2d'); g.drawImage(src, 0, 0); const im = g.getImageData(0, 0, c.width, c.height), d = im.data, A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0];
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (!d[i + 3]) continue; const l = d[i] / 255, u = d[i + 1] / 255, w = d[i + 2] / 255, z = Math.max(0, 1 - u - w), px = (x + .5) / 3, py = (y + .5) / 3, t = sk[1] ? Math.min(1, Math.max(0, (px - 8.96 - (py - 10.57) * .507) * 2 + .5)) : 0;
      shade(sk[0], l, A); if (t) { shade(sk[1], l, B); for (let q = 0; q < 3; q++) A[q] += (B[q] - A[q]) * t; } shade(bd, l, B); shade(cl, l, C); for (let q = 0; q < 3; q++) d[i + q] = A[q] * u + B[q] * w + (l < .04 ? [22, 8, 4][q] : C[q]) * z; }
    g.putImageData(im, 0, 0);
    return Promise.all([1, 2, 3].map(async k => { let e = c; if (k < 3) { e = document.createElement('canvas'); e.width = W * k; e.height = H * k; const q = e.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, e.width, e.height); } const u = URL.createObjectURL(await new Promise(r => e.toBlob(r))), i = new Image(); i.src = u; await i.decode(); return u; })); }
  const set = CSS.supports('cursor', 'image-set(url(a.png) 1x) 1 1, auto');
  async function show(key) { want = key; if (!src || key === now) return; try { const u = await (memo[key] = memo[key] || make(key)); if (want !== key) return; now = key; const v = (set ? 'image-set(' + u.map((q, i) => 'url(' + q + ') ' + (i + 1) + 'x').join(',') + ')' : 'url(' + u[0] + ')') + ' 2 2,'; root.style.setProperty('--cur0', v + 'default'); root.style.setProperty('--cur', v + 'pointer'); root.dataset.cur = key; ahead(key.slice(0, -1)); } catch (e) { delete memo[key]; } }
  /* the other looks of this imp are made ready while nothing else happens, so a tap on one shows at once */
  const ahead = n => { for (let j = 0; j < 4; j++) (window.requestIdleCallback || (f => setTimeout(f, 60)))(() => { const k = n + j; if (!memo[k]) (memo[k] = make(k)).catch(() => { delete memo[k]; }); }); };
  /* the look on the imp page: the one tried on, else the one worn */
  function look() { try { const ci = S.ch | 0, n = CHARS[ci].n; if (!COL[n] || impSoon(ci) || impLockLv(ci)) return; show(n + (skNum(n, SKP) || (SKP === n + '0' ? 0 : skNum(n, skWorn(n))))); } catch (e) { /* page still starting */ } }
  window.curLook = look;
  if (!DED && matchMedia('(any-pointer:fine)').matches) { const _r = renderImp; renderImp = function () { const r = _r.apply(this, arguments); look(); return r; }; const i = new Image(); i.onload = () => { src = i; look(); }; i.src = 'cursor/hand.png'; }
})();
