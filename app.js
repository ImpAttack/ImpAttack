/* IMP ATTACK ON THE HOME SCREEN: an Install button where the browser can do that (Android, computers), a short how-to on an iPhone, which only lets the player do it; the files kept on the device (sw.js);
   and a new version taken up when the player comes back to a game that was left open. It is the same online game: nothing here works without the internet. */
var APP = (function () {
  const none = { can: () => '', go() {}, stale: async () => false }; if (typeof DED != 'undefined' && DED) return none;
  const mm = q => { try { return matchMedia(q).matches; } catch (e) { return false; } }, inApp = navigator.standalone === true || !document.fullscreenElement && mm('(display-mode: fullscreen),(display-mode: standalone)');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1; let ask = null;
  const can = () => inApp ? '' : ask ? 'ask' : ios ? 'ios' : '', paint = () => { for (const b of document.querySelectorAll('.appb')) b.style.display = can() ? '' : 'none'; };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; paint(); }); addEventListener('appinstalled', () => { ask = null; paint(); });
  /* An Android phone gets ONE icon and cuts it to its own shape, which a page cannot ask about. The makers whose icons are square by default are known by the phone's model: they get the square picture, all others the round one.
     The model is only looked at here, it is never sent anywhere */
  const SQ = /^(SM-|SAMSUNG|Galaxy|Redmi|POCO|Mi |MIX |M20\d\d|2[0-4]\d{4}|22\d{6}|RMX|CPH|V2\d{3}|vivo|HUAWEI|HONOR|[A-Z]{3}-[A-Z]{1,2}\d)/i, shape = m => { if (SQ.test(m || '')) { const l = document.querySelector('link[rel=manifest]'); if (l) l.href = 'app-square.webmanifest'; } };
  if (/Android/.test(navigator.userAgent)) { const u = navigator.userAgentData; if (u && u.getHighEntropyValues) u.getHighEntropyValues(['model']).then(v => shape(v.model), () => {}); else shape((/Android [^;)]*; ([^;)]+)/.exec(navigator.userAgent) || [])[1]); }
  const css = document.createElement('style'); css.textContent = '#appw{z-index:100001;--cw:420px}#appw .card{position:relative;text-align:center}#appw img{width:72px;height:72px;border-radius:16px}#appw ol{text-align:left;margin:10px auto;padding-left:26px;max-width:300px;line-height:1.7;color:#ffe3b8}#appw svg{width:20px;height:20px;vertical-align:-4px}#appw .pkx{position:absolute;right:4px;top:4px}'; document.head.appendChild(css);
  const tip = () => { let w = document.getElementById('appw'); if (!w) { w = document.createElement('div'); w.id = 'appw'; w.className = 'modal'; w.innerHTML = '<div class="card"><button class="pkx" title="Close" aria-label="Close">&#10005;</button><img src="app/icon-192.png" alt=""><h2>Imp Attack on your home screen</h2><ol><li>Tap Share <svg viewBox="0 0 24 24" fill="none" stroke="#ffd27a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg> in your browser</li><li>Tap Add to Home Screen</li><li>Tap Add</li></ol></div>'; w.onclick = e => { if (e.target === w || e.target.closest('.pkx')) w.classList.remove('on'); }; document.body.appendChild(w); } w.classList.add('on'); };
  const go = () => { if (ask) { const a = ask; ask = null; a.prompt(); a.userChoice.then(paint, paint); } else if (ios) tip(); };
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.appb'); if (b) { e.preventDefault(); e.stopPropagation(); go(); } }, true);
  /* the button: the caller puts it where it belongs */ const button = () => '<button type="button" class="appb"' + (can() ? '' : ' style="display:none"') + '>Install the game</button>';
  const live = /^(www\.)?(play\.)?impattack\.com$/.test(location.hostname), test = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]sw=1/.test(location.search);
  /* files.json also carries the version of the page itself. Left open for a while and then taken up again: when there is a newer one, start it, but never in the middle of a match, a level or a lobby */
  const ver = async () => { const r = await fetch('files.json', { cache: 'no-cache' }); return r.ok ? (await r.json()).v : ''; }; let mine = '', left = 0;
  const free = () => { try { if (ONM.active || SRV.room) return false; const m = document.getElementById('menu'); return !G || !!G.cmp || !m.classList.contains('hide') && !document.body.classList.contains('cine'); } catch (e) { return false; } };
  const stale = async () => { try { const v = await ver(); return !!(v && mine && v !== mine); } catch (e) { return false; } };
  if (live || test) { addEventListener('load', () => setTimeout(() => { ver().then(v => { mine = v; }, () => {}); if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {}); }, 2500));
    document.addEventListener('visibilitychange', async () => { if (document.hidden) { left = Date.now(); return; } if (!left || Date.now() - left < (test ? 0 : 60000)) return; left = 0; if (free() && await stale() && free()) location.reload(); }); }
  return { can, go, button, inApp, stale, free };
})();
