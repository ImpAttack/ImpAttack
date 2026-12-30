/* Sounds: every clip and land loop decodes in both formats and can be heard, every sound the code asks for exists, creatures hurt, die and strike with their own voice, sounds come from the right side
   (also with the 3D camera turned), each land has its own background, the slider turns it off, the old sounds play while the pack is missing, and online players hear creatures too.
   node tests/sounds.js   (needs CHROME_PATH and server/econ.json: cd server && node mkecon.js) */
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..'), pw = require(path.join(R, 'server/node_modules/playwright')), D = require('./driver.js'), sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, JSON.stringify(v)); };
const SRC = fs.readFileSync(path.join(R, 'index.html'), 'utf8').split('id="junk"')[0];
const KINDS = [...new Set([...SRC.matchAll(/\b(?:sfx|csfx|zSnd)\('([a-z_]+)'/g), ...SRC.matchAll(/\bsnd:(?:\w+\?''?:)?'([a-z_]+)'/g)].map(m => m[1]).filter(k => !k.endsWith('_')))];
(async () => {
  const port = 8600 + Math.floor(Math.random() * 800), dbg = port + 1000, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'impsn-')), log = fs.openSync(path.join(tmp, 'server.log'), 'w'), hook = path.join(tmp, 'hook.js');
  fs.writeFileSync(hook, `const c=require(${JSON.stringify(path.join(R, 'server/node_modules/playwright'))}).chromium,l=c.launch;let b;c.launch=async function(o){return b=await l.call(c,o);};
require('http').createServer((q,r)=>{let t='';q.on('data',d=>t+=d);q.on('end',async()=>{let v;try{const pg=b.contexts().flatMap(x=>x.pages()).find(x=>/dedicated=/.test(x.url()));v={v:await pg.evaluate('('+t+')()')};}catch(e){v={e:String(e)};}r.end(JSON.stringify(v));});}).listen(${dbg},'127.0.0.1');`);
  const E = async f => { const v = await (await fetch('http://127.0.0.1:' + dbg, { method: 'POST', body: String(f) })).json(); if (v.e) throw new Error('engine: ' + v.e); return v.v; };
  const srv = cp.spawn(process.execPath, ['--require', hook, 'server.js'], { cwd: path.join(R, 'server'), env: Object.assign({}, process.env, { NO_STICKS: 1, PORT: port, DATA_DIR: tmp, REG_LIMIT: 50, IP_TRIES: 50 }), stdio: ['ignore', log, log] });
  let b;
  try {
    await sleep(2500); b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
    const base = `http://127.0.0.1:${port}/index.html`;
    await Promise.all([
      (async () => { /* online: the server's creatures are heard on the player's page */
        const A = await (await b.newContext()).newPage(); await A.goto(base + `?server=ws://127.0.0.1:${port}/ws`); await sleep(1000);
        await A.evaluate(() => { audio(); if (!SRV.ws) srvConnect(null); }); await A.waitForFunction(() => SRV.ws && SRV.ws.readyState == 1);
        await A.evaluate(([n, p]) => srvSend({ ctl: 'register', name: n, pass: p }), ['sn' + Date.now().toString(36).slice(-6), crypto.randomBytes(9).toString('hex')]);
        await A.waitForFunction(() => SRV.acct && SRV.prof); await A.evaluate(() => srvSend({ ctl: 'solo' })); await A.waitForFunction(() => SRV.room && ONL.peers[0] && ONL.peers[0].st == 'open');
        await sleep(1500); await A.evaluate(() => oSend(ONL.peers[0], { t: 'sstart', n: 4, o: srvOpts() }, true)); await A.waitForFunction(() => ONM.guest && G && G.ps && G.ps[ONM.me] && SPK.ix, null, { timeout: 20000 }); await sleep(1000);
        await A.evaluate(() => { window.__s = []; const _p = spkPlay; spkPlay = function (n, x, y, o) { __s.push([n, o && o.p]); return _p.apply(this, arguments); }; window.__v = []; const _x = voxPlay; voxPlay = function (p, k) { const r = _x.apply(this, arguments); __v.push([p && p.i, k, r, voxName(p, k)]); return r; }; });
        const pack = await E(() => { const p = G.ps.find(q => q.human); p.hp = 100; const m = { k: 'crc', x: p.x + 1, y: p.y, px: p.x + 1, py: p.y, hp: 60, max: 60, alive: true, inv: 0, sleep: 1 }; G.mons.push(m); monHurt(m, 5, p, 0); sfx('armageddon', p.x, p.y, true); G.time += 60; const v = G.ps.find(q => q !== p && q.alive && !q.ug); p.inv = 0; p.sh = 0; hurtSfx(p); voxGold(p, 200); kill(v, p); return { me: p.i, foe: v.i, vox: VOX.st, st: SPK.st, amb: Object.keys(AMB.buf).length }; });
        await sleep(900); const v = await A.evaluate(() => __s); ok('online: a creature\'s cry and a weapon reach the player, and the server loads no sounds', v.some(q => q[0] == 'crochurt' && q[1] == .8) && v.some(q => q[0] == 'armageddon') && !pack.st && !pack.amb, [v.slice(0, 5), pack]);
        await sleep(700); const vo = await A.evaluate(() => __v), has = (i, k) => vo.some(q => q[0] == i && q[1] == k); ok('online: the imps\' own voices reach the player: hit, gold, a death and the laugh after it', has(pack.me, 'hit') && has(pack.me, 'gold') && has(pack.foe, 'death') && has(pack.me, 'laugh') && !pack.vox && vo.every(q => q[2] == !!q[3]), [vo.slice(0, 8), pack]);
        /* the chicken: turned and knocked out by the server, its walk made by the page itself */
        const pk = await E(() => { const v = G.ps.find(q => q.alive && !q.ug && !q.human) || G.ps.find(q => q.alive && !q.ug); v.inv = 0; v.sh = 0; v.chk = 6; chkSfx(v, 'transform'); return { v: v.i, hu: !!v.human }; }); await sleep(700); const wk = await A.evaluate(i => { const q = G.ps[i], c = q.chk; VOX.cur.clear(); STPM.delete(q); stepSfx(q); return { c, n: (VOX.cur.get(i) || {}).n }; }, pk.v);
        await E(`() => { const v = G.ps[${pk.v}]; v.inv = 0; v.sh = 0; v.hp = 1; v.chk = 6; kill(v, G.ps.find(q => q !== v && q.alive)); return 1; }`); await sleep(700); const vc = (await A.evaluate(() => __v)).filter(q => q[0] == pk.v); ok('online: the chicken is heard turning, walking and falling, without the imp\'s own scream', vc.some(q => q[1] == '*transform' && q[2]) && vc.some(q => q[1] == '*death' && q[2]) && !vc.some(q => q[1] == 'death') && wk.c > 0 && vc.some(q => q[1] == '*walking' && q[3] == 'chicken_walking'), [vc.slice(-8), wk, pk]);
      })(),
      (async () => { /* no pack: the old sounds */
        const p = await (await b.newContext()).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route('**/sounds/**', r => r.abort()); await D.open(p, base + '?nogate=1');
        const v = await p.evaluate(async kinds => { audio(); newGame(4, 1); evInit(); G.evPlan = []; await new Promise(r => setTimeout(r, 700)); const P = G.ps[0], out = {}; let n = 0; for (const c of ['createBufferSource', 'createOscillator']) { const f = AC[c]; AC[c] = function () { n++; return f.call(this); }; }
          for (const k of kinds) { n = 0; for (const q in lastT) delete lastT[q]; if (CSMP_F[k]) continue; sfx(k, P.x, P.y, true); if (!n) out[k] = 1; await new Promise(r => setTimeout(r, 12)); } return { st: SPK.st, silent: Object.keys(out) }; }, KINDS);
        ok('without the pack every sound still has its old stand-in', v.silent.filter(k => k != 'talk' && k != 'batcry').length == 0 && !errs.length, [v, errs.slice(0, 2)]);
      })(),
      ...[['desktop', { viewport: { width: 1100, height: 760 } }], ['phone', { viewport: { width: 812, height: 375 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]].map(async ([nm, o]) => {
        const p = await (await b.newContext(o)).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await D.open(p, base + '?nogate=1');
        const v = await p.evaluate(async kinds => { audio(); const w = ms => new Promise(r => setTimeout(r, ms)), o = {}; newGame(4, 1); evInit(); G.evPlan = []; paused = true; for (let i = 0; i < 100 && !SPK.ix; i++) await w(50); for (let i = 0; i < 200 && !(window.TP && TP.start && TP.on); i++) await w(50); /* the 3D view sets TP when it has loaded */
          const P = G.ps[0], SPKBASE = new Set([...String(sfx0).matchAll(/kind=='([a-z_]+)'/g)].map(m => m[1]).concat('pick', 'coin', 'tick')), used = new Set([...kinds, ...Object.values(MVOX).concat(Object.values(TVOX)).flatMap(q => q.slice(0, 4)).filter(Boolean)]);
          o.missing = [...used].filter(k => !SPK.ix[k] && !CSMP_F[k] && !SPKBASE.has(k)); o.badSub = Object.keys(SPKB).filter(k => SPKB[k] && !SPKBASE.has(SPKB[k])); o.noVoice = Object.keys(MON).filter(k => !MVOX[k] && !['rat', 'dum'].includes(k));
          o.unused = Object.keys(SPK.ix).filter(k => !used.has(k) && !k.startsWith('a_') && !SPKBASE.has(k));
          /* both packs */
          const C = new OfflineAudioContext(1, 1, 48000); o.clips = {}; o.faulty = [];
          for (const f of ['effects.pak', 'effects-mp3.pak']) { const b = await (await fetch('sounds/' + f)).arrayBuffer(), n = new DataView(b).getUint32(0, true), ix = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let c = 0;
            for (const k in ix) for (const [a, l] of ix[k]) { c++; const d = await C.decodeAudioData(b.slice(4 + n + a, 4 + n + a + l)), x = d.getChannelData(0); let m = 0, at = -1; for (let i = 0; i < x.length; i++) { const q = Math.abs(x[i]); if (q > m) m = q; } for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > m * .1) { at = i / 48000; break; }
              if (m < .02 || m > 1.35 || at > (k == 'a_cicada' ? 1 : .15) || d.duration > 5.2) o.faulty.push([f, k, +m.toFixed(2), +at.toFixed(2), +d.duration.toFixed(1)]); } o.clips[f] = c; }
          o.loops = {}; for (const k of ['wind', 'birds', 'crickets', 'drips', 'swamp', 'leaves', 'water', 'fire']) for (const e of ['ogg', 'mp3']) { const d = await C.decodeAudioData(await (await fetch('./sounds/' + k + '.' + e)).arrayBuffer()); if (!(d.duration > 6)) o.loops[k + e] = d.duration; }
          /* the right side */
          const pans = []; const _c = AC.createStereoPanner; AC.createStereoPanner = function () { const q = _c.call(this); setTimeout(() => pans.push(+q.pan.value.toFixed(2)), 0); return q; };
          const at = async (dx, dy) => { pans.length = 0; for (const k in SPK.last) SPK.last[k].t = -9; sfx('shatter', P.x + dx, P.y + dy, true); await w(120); return pans[0] || 0; }; await at(0, 0); await w(300);
          const f = listener(), dr = draw; draw = () => {}; TP.yaw = 0; o.pan = [await at(-5, 0), await at(5, 0), await at(0, 5)]; TP.yaw = Math.PI / 2; o.turned = [await at(0, 5), await at(0, -5), await at(5, 0)]; TP.yaw = 0; draw = dr; AC.createStereoPanner = _c;
          /* voices */
          const calls = [], _p = spkPlay; spkPlay = function (n) { calls.push(n); return _p.apply(this, arguments); }; o.voice = [];
          for (const [k, tn] of Object.keys(MVOX).map(k => [k]).concat([['slg', 'rjk'], ['clk', 'chp'], ['csm', 'gdr'], ['csm', 'poc']])) { if (!MON[k]) { o.voice.push('no ' + k); continue; } const V = TVOX[tn] || MVOX[k], m = { k, tn, x: P.x + 1, y: P.y, px: P.x + 1, py: P.y, hp: 900, max: 900, alive: true, inv: 0, sw2: 0, sleep: 0, fx: 1, fy: 0 }; G.mons = [m]; calls.length = 0; G.time += 1; try { mVox(m, 0); mVoxTick(.01); m.sw2 = .3; mVoxTick(.01); mVox(m, 1); } catch (e) { o.voice.push(k + e.message); }
            const miss = [V[0], V[1], V[2]].filter(x => x && !CSMP_F[x] && !calls.includes(x)); if (miss.length) o.voice.push(k + ':' + miss); } G.mons = [];
          calls.length = 0; const m = { k: 'gol', x: P.x + 1, y: P.y, px: P.x + 1, py: P.y, hp: 40, max: 40, alive: true, inv: 0 }; G.mons = [m]; G.time += 1; monHurt(m, 5, P, 0); m.inv = 0; monHurt(m, 500, P, 0); o.real = calls.slice(); G.mons = []; spkPlay = _p;
          /* lands */
          const land = async (kz, kzt, night, x) => { Object.assign(G, { kz, kzt, night, kswp: 0, kwood: 0, over: 0 }, x || {}); for (let i = 0; i < 60; i++) { await w(100); const L = ambLand(), want = Object.keys(L.b).filter(k => L.b[k] > .02); if (want.every(k => AMB.on[k] && AMB.on[k].L.out.gain.value > .1)) break; } return Object.keys(AMB.on).filter(k => AMB.on[k].L.out.gain.value > .1 && k != 'water' && k != 'fire' && !AMB.on[k].q).sort().join('+'); };
          o.land = [await land(undefined, null, 0), await land('i', null, 0), await land('o', null, 0), await land('o', null, 1), await land('o', null, 0, { kswp: 1 }), await land('o', 'des', 0), await land('o', 'oas', 0), await land('o', 'jun', 0), await land('o', 'mtn', 0)];
          G.water[P.y][P.x + 1] = 1; o.near = ambNear(listener()).water; G.water[P.y][P.x + 1] = 0;
          S.vol.am = 0; await w(3600); o.off = Object.keys(AMB.on).length; S.vol.am = 1; await w(700); o.back = Object.keys(AMB.on).length; G.over = 1; await w(3600); o.after = Object.keys(AMB.on).length;
          optShow(); o.slider = !!optEl.querySelector('[data-v="am"]'); return o; }, KINDS);
        ok(nm + ': every sound asked for exists, and every creature has a voice', !v.missing.length && !v.badSub.length && !v.noVoice.length && !v.unused.length, [KINDS.length, v.missing, v.badSub, v.noVoice, v.unused]);
        ok(nm + ': every clip decodes in both formats, starts at once and is loud enough', v.clips['effects.pak'] > 250 && v.clips['effects.pak'] == v.clips['effects-mp3.pak'] && !v.faulty.length && !Object.keys(v.loops).length, [v.clips, v.faulty, v.loops]);
        ok(nm + ': sounds come from the side they happen on, also with the camera turned', v.pan[0] < -.3 && v.pan[1] > .3 && Math.abs(v.pan[2]) < .1 && v.turned[0] > .3 && v.turned[1] < -.3 && Math.abs(v.turned[2]) < .1, [v.pan, v.turned]);
        ok(nm + ': creatures hurt, die and strike with their own voice', !v.voice.length && v.real.includes('rockhurt') && v.real.includes('rockdie'), [v.voice, v.real]);
        ok(nm + ': each land has its own background, and it stops when it should', v.land.join() == 'drips,wind,birds+wind,crickets+wind,swamp,wind,birds+leaves,birds+leaves,wind' && v.near > .5 && v.off == 0 && v.back > 0 && v.after == 0 && v.slider, [v.land, v.near, v.off, v.back, v.after, v.slider]);
        ok(nm + ': no page errors', !errs.length, errs.slice(0, 2));
      })]);
  } catch (e) { bad++; console.log('FAIL', e.message.slice(0, 400)); }
  if (b) await b.close(); srv.kill(); await sleep(300); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
