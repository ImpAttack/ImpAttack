/* Imp Attack playthrough tests (2026-12-19).
   Serves the game from this folder, opens it in a headless browser (Edge by default) and plays it with real key presses.
   Run:  node tests/run.js                 all groups
         node tests/run.js smoke            one group (smoke, reach, gates, solve, playtest, play, loop); PHONE=1 for a phone; CAM3=1 plays in the 3D camera
         node tests/run.js play 28          one level's playthrough
         SHOW=1 node tests/run.js play 28   watch it in a window
   Needs the playwright package that the server already installs (server/node_modules).
   Exit code 0 when everything passes, 1 otherwise. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
let pw; try { pw = require(path.join(ROOT, 'server', 'node_modules', 'playwright')); } catch (e) { pw = require('playwright'); }
const D = require('./driver.js');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.css': 'text/css', '.ico': 'image/x-icon' };
function serve() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p); if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
      fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' }); r.end(b); });
    });
    s.listen(0, '127.0.0.1', () => res(s));
  });
}

async function main() {
  const [group, arg] = process.argv.slice(2);
  const srv = await serve(), base = 'http://127.0.0.1:' + srv.address().port + '/index.html?nogate=1';
  const exe = process.env.CHROME_PATH || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
  const browser = await pw.chromium.launch({ headless: !process.env.SHOW, executablePath: exe || undefined, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio', ...(process.env.CAM3 ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : [])] });
  const results = [];
  const run = async (name, fn) => {
    const ctx = await browser.newContext(process.env.PHONE ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1024, height: 768 } }), page = await ctx.newPage(), errs = []; if (process.env.CAM3) { await page.addInitScript(() => localStorage.setItem('impCam3', '1')); page.on('console', m => { if (/^tp ground/.test(m.text())) errs.push(m.text().slice(0, 200)); }); }
    if (process.env.PHONE) { try { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); } catch (e) {} }
    page.on('pageerror', e => errs.push(String(e && e.message || e).slice(0, 200)));
    const t0 = Date.now(); let ok = false, why = '';
    try { await D.open(page, base); await fn(page, errs); ok = !errs.length; if (!ok) why = 'page error: ' + errs[0]; }
    catch (e) { why = String(e && e.message || e).split('\n').filter(l => !/^\s*(Call log|- |at )/.test(l)).join('\n').slice(0, 2000); }
    if (!ok) try { const f = path.join(__dirname, 'fail-' + name.replace(/\W+/g, '_') + '.png'); await page.screenshot({ path: f }); why += ' (screenshot: tests/' + path.basename(f) + ')'; } catch (e) {}
    results.push({ name, ok, why, s: ((Date.now() - t0) / 1000).toFixed(1) });
    console.log((ok ? 'PASS ' : 'FAIL ') + name + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + 's)' + (ok ? '' : ': ' + why));
    await ctx.close();
  };
  const groups = { smoke: require('./smoke.js'), reach: require('./reach.js'), gates: require('./gates.js'), playtest: require('./playtest.js'), play: require('./play.js'), loop: require('./loop.js'), solve: require('./solve.js') };
  for (const [g, mod] of Object.entries(groups)) if (group ? group === g : g != 'playtest') /* playtest is long: run it by name */ await mod(run, arg);
  await browser.close(); srv.close();
  const bad = results.filter(r => !r.ok);
  console.log('\n' + (results.length - bad.length) + ' passed, ' + bad.length + ' failed');
  process.exit(bad.length ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
