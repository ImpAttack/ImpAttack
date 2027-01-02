/* Password recovery by email: one small window for everything about it (server/mail.js does the work).
   - "Forgot password?" in the sign-in window: name or email, then the code and a new password
   - a new account is asked once whether it wants an email; "Skip" goes straight on
   - Settings, "Password recovery": add, change or remove the email
   Nothing of this shows while the server sends no emails (SRV.mail.on) */
if (!DED) (() => {
  const st = document.createElement('style'); st.textContent = `#mlw{position:fixed;inset:0;z-index:100001;background:#000a;display:none;align-items:center;justify-content:center}#mlw.on{display:flex}#mlw>.card{--cw:440px;width:92%;text-align:center;box-sizing:border-box}
#mlw h2{margin:0 0 6px}#mlw p{margin:0 0 8px;color:#e9dcc8;font-size:15px;line-height:1.35}#mlw small{display:block;margin:8px 0 0;color:#c8b49a;font-size:12.5px;line-height:1.3}
#mlw input{display:block;width:100%;box-sizing:border-box;margin:6px 0;padding:8px 10px;font:16px sans-serif;border-radius:3px;border:2px solid #050303;box-shadow:inset 0 0 0 1px #6a5646,inset 0 3px 6px rgba(0,0,0,.6);background:#120c09;color:#eee}#mlw input.code{text-align:center;font:700 24px Consolas,monospace;letter-spacing:.3em}
#mlw input.code::placeholder{color:#4a4038;font-weight:400}#mlw .er{color:#ff8a8a}#mlw .ok{color:#9fe870}#mlw .row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:8px 0 0}#mlw form{margin:0}#gate .fgt{display:block;margin:8px auto 0;padding:4px 8px!important;font-size:13px}
@media(max-height:520px){#mlw p{font-size:14px;margin-bottom:4px}#mlw input{margin:4px 0;padding:6px 10px}#mlw small{margin-top:5px;font-size:11.5px}}`; document.head.appendChild(st);
  const w = document.createElement('div'); w.id = 'mlw'; w.className = 'modal'; document.body.appendChild(w);
  const esc = s => String(s || '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), val = k => { const e = w.querySelector('[name=' + k + ']'); return e ? e.value : ''; };
  let step = '', err = '', busy = 0, busyT = 0, to = '', who = '', pass = '', hold = null, reg = null;
  const have = () => !!(SRV.mail && SRV.mail.on), mine = () => SRV.mail && SRV.mail.e || '';
  const NOTE = '<small>Only used to recover your password and for messages about your account\'s safety. No advertising, and other players never see it. You can remove it at any time. Under 13? Use a parent\'s email, and ask them first.</small>';
  const V = {
    /* a new account, before the game starts */
    first: () => ['Add a recovery email', '<p>Add an email, and you can get back in if you ever forget your password.</p><input name="email" type="email" maxlength="120" placeholder="email (optional)" autocomplete="email">', 'Send code', 'Skip', NOTE],
    home: () => ['Password recovery', mine() ? '<p>Your recovery email is <b>' + esc(mine()) + '</b>.</p>' : '<p>There is no email on this account yet. With one, you can get back in if you forget your password.</p>', mine() ? 'Change email' : 'Add email', mine() ? 'Remove email' : '', NOTE],
    add: () => [mine() ? 'Change email' : 'Add email', '<input name="email" type="email" maxlength="120" placeholder="' + (mine() ? 'new email' : 'email') + '" autocomplete="email"><input name="pass" type="password" maxlength="100" placeholder="your password" autocomplete="current-password">', 'Send code', 'Back', NOTE],
    code: () => ['Check your email', '<p>We sent a code to <b>' + esc(to) + '</b>. It can take a minute, and may be in the spam folder.</p><input name="code" class="code" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code">', 'Confirm', hold ? 'Skip' : 'Back', ''],
    gone: () => ['Remove email', '<p>Without an email, a forgotten password cannot be recovered.</p><input name="pass" type="password" maxlength="100" placeholder="your password" autocomplete="current-password">', 'Remove', 'Back', ''],
    done: () => ['All set', '<p class="ok">Your email is confirmed.</p>', hold ? 'Play' : 'OK', '', ''],
    ask: () => ['Forgot your password?', '<p>Type your name or your email, and we send you a code.</p><input name="who" maxlength="120" placeholder="name or email" autocomplete="username" value="' + esc(who) + '">', 'Send code', 'Back', '<small>This only works if you added an email to your account.</small>'],
    reset: () => ['New password', '<p>If the account has an email, a code is on its way. It may be in the spam folder.</p><input name="code" class="code" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code"><input name="pass" type="password" maxlength="100" placeholder="new password" autocomplete="new-password">', 'Save and sign in', 'Back', ''] };
  function draw() { if (!step) { w.classList.remove('on'); w.innerHTML = ''; return; } const [h, b, yes, no, note] = V[step](), x = ['home', 'add', 'gone', 'ask', 'reset'].includes(step) || step == 'code' && !hold;
    w.innerHTML = '<div class="card">' + (x ? '<div class="pkxw"><button type="button" data-ml="x" class="pkx" title="Close" aria-label="Close">&#10005;</button></div>' : '') + '<h2>' + h + '</h2><form novalidate>' + b + '<p class="er" role="alert"' + (err ? '' : ' hidden') + '>' + esc(err) + '</p><div class="row"><button type="submit">' + yes + '</button>' + (no ? '<button type="button" data-ml="no">' + no + '</button>' : '') + '</div></form>' + note + '</div>'; w.classList.add('on');
    const i = w.querySelector('input'); if (i && !TCHONLY()) i.focus(); }
  const go = (s, e) => { step = s; err = e || ''; work(0); draw(); }, fail = t => { err = t; work(0); const p = w.querySelector('.er'); if (p) { p.textContent = t; p.hidden = !t; } };
  function work(on) { busy = on; clearTimeout(busyT); const b = w.querySelector('[type=submit]'); if (b) b.disabled = !!on; if (on) { const p = w.querySelector('.er'); if (p) p.hidden = true; busyT = setTimeout(() => fail('No answer from the server. Try again.'), 16000); } }
  const ask = m => { if (!SRV.ws || SRV.ws.readyState != 1) { fail('No connection to the server. Try again in a moment.'); return; } work(1); srvSend(m); };
  /* the new account goes on into the game: its sign-in was kept back while this window was open */
  const play = () => { const m = hold; hold = null; pass = ''; step = ''; draw(); if (m && SRV.ws && SRV.ws.readyState == 1 && !SRV.acct) srvMsg(m); };
  const shut = () => { if (hold) { play(); return; } step = ''; pass = ''; draw(); };
  const CODE = () => { const c = val('code').replace(/\D/g, ''); if (c.length != 6) { fail('The code has 6 digits.'); return ''; } return c; }, MAIL = () => { const e = val('email').trim(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) { fail('That does not look like an email address.'); return ''; } return e; };
  const YES = { first: () => { const e = MAIL(); if (e) ask({ ctl: 'mset', email: e, pass }); }, home: () => go('add'), add: () => { const e = MAIL(); if (!e) return; if (!val('pass')) { fail('Type your password too.'); return; } ask({ ctl: 'mset', email: e, pass: val('pass') }); }, code: () => { const c = CODE(); if (c) ask({ ctl: 'mok', code: c }); },
    gone: () => { if (!val('pass')) { fail('Type your password.'); return; } ask({ ctl: 'mdel', pass: val('pass') }); }, done: shut, ask: () => { who = val('who').trim(); if (!who) { fail('Type your name or your email.'); return; } ask({ ctl: 'mforgot', who }); }, reset: () => { const c = CODE(); if (!c) return; if (val('pass').length < 6) { fail('Passwords need at least 6 characters.'); return; } ask({ ctl: 'mreset', who, code: c, pass: val('pass') }); } };
  const NO = { first: shut, home: () => go('gone'), add: () => go('home'), code: () => hold ? play() : go('home'), gone: () => go('home'), ask: shut, reset: () => go('ask') };
  w.addEventListener('submit', e => { e.preventDefault(); if (!busy) YES[step](); });
  w.addEventListener('click', e => { const b = e.target.closest('[data-ml]'); if (b) b.dataset.ml == 'x' ? shut() : NO[step](); });
  /* typing here is not playing: no key of it reaches the game behind */
  for (const t of ['keydown', 'keyup', 'keypress']) window.addEventListener(t, e => { if (!step) return; e.stopPropagation(); if (t == 'keydown' && e.key == 'Escape' && step != 'first') { e.preventDefault(); shut(); } }, true);
  /* what the server says */
  { const _m = srvMsg; srvMsg = function (m) {
    if (m && m.ctl == 'mail') { if (m.on !== undefined) { SRV.mail = { on: m.on, e: m.e !== undefined ? m.e : mine() }; } if (m.err) { if (step) fail(m.err); return; }
      if (m.st == 'code' && step) { to = m.e; go('code'); } else if (m.st == 'done') { if (step) go('done'); } else if (m.st == 'gone') { if (step) go('home'); } else if (m.st == 'sent' && step == 'ask') go('reset'); return; }
    if (m && m.ctl == 'auth') { if (m.mail) SRV.mail = { on: m.mail.on, e: m.mail.e || '' }; if (!m.name) { if (SRV.mail) SRV.mail.e = ''; reg = null; }
      /* a new account made in the sign-in window: first the question about the email. The sign-in is saved already, so closing the page loses nothing */
      if (m.name && reg && have() && !mine()) { pass = reg; reg = null; hold = m; if (m.token) try { localStorage.setItem('impTok', m.token); } catch (e) { } go('first'); return; }
      if (m.name) { reg = null; if (step) { const r = step == 'reset'; hold = null; pass = ''; step = ''; draw(); if (r && window.srvToast) srvToast('Your new password is saved.', 1); } hint(m.name); } }
    return _m.apply(this, arguments); }; }
  /* accounts from before: told once, in the camp, that they can add one */
  function hint(n) { const k = 'impMail_' + n; try { if (!have() || mine() || localStorage.getItem(k)) return; } catch (e) { return; } let c = 0; const t = setInterval(() => { if (!SRV.acct || ++c > 400) { clearInterval(t); return; } if (!(G && G.cmp) || ONM.active || SRV.room || document.body.classList.contains('campin') || c < 8) return; clearInterval(t); if (mine()) return; try { localStorage.setItem(k, '1'); } catch (e) { } if (window.srvToast) srvToast('New: add an email in Settings, and you can recover a forgotten password.', 1); }, 1000); }
  /* the button in the Settings, beside the promo code */
  const b = document.createElement('button'); b.type = 'button'; b.id = 'mlb'; b.textContent = 'Password recovery'; b.onclick = () => go('home');
  setInterval(() => { const on = have() && !!SRV.acct, p = document.getElementById('phmore'); if (p && b.parentNode !== p) p.appendChild(b); const d = on ? '' : 'none'; if (b.style.display !== d) b.style.display = d;
    /* the connection went while the new account's window was open: the sign-in starts again by itself, with the saved token */ if (hold && (!SRV.ws || SRV.ws.readyState > 1)) { hold = null; pass = ''; step = ''; draw(); } }, 400);
  window.mailUI = { forgot: n => { who = n || ''; go('ask'); }, reg: p => { reg = p; }, state: () => ({ step, hold: !!hold, busy }) };
})();
