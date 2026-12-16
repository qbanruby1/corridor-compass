/* Corridor Compass sign-in edition: auth gate + team features.
   Talks to Supabase Auth (email + password) and the Supabase REST API with the public anon key from config.js.
   Content (the app, lexicon, Today, etc.) is fetched only after an approved sign-in; row-level security enforces it server-side.
   Nothing here stores location. Session tokens are kept in localStorage under "cc_auth_v1" and removed on sign-out.
   Prepared by Emi Rubio | Open source */
(function () {
  'use strict';
  var CFG = window.CC_CONFIG || {};
  var API = String(CFG.SUPABASE_URL || '').replace(/\/+$/, '');
  var KEY = String(CFG.SUPABASE_ANON_KEY || '');
  var SITE_URL = CFG.SITE_URL || (location.origin + location.pathname);
  var CONFIGURED = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(API) && KEY.length > 20 && KEY.indexOf('PASTE_') < 0;
  var SKEY = 'cc_auth_v1';
  var ICON = {"star":"<svg class=\"cc-ico\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z\" /></svg>","sticky-note":"<svg class=\"cc-ico\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8Z\" /> <path d=\"M15 3v4a2 2 0 0 0 2 2h4\" /></svg>","lightbulb":"<svg class=\"cc-ico\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5\" /> <path d=\"M9 18h6\" /> <path d=\"M10 22h4\" /></svg>","shield-check":"<svg class=\"cc-ico\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\" /> <path d=\"m9 12 2 2 4-4\" /></svg>","info":"<svg class=\"cc-ico\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M12 16v-4\" /> <path d=\"M12 8h.01\" /></svg>","log-out":"<svg class=\"cc-ico\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\" /> <polyline points=\"16 17 21 12 16 7\" /> <line x1=\"21\" x2=\"9\" y1=\"12\" y2=\"12\" /></svg>","user-check":"<svg class=\"cc-ico\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /> <circle cx=\"9\" cy=\"7\" r=\"4\" /> <polyline points=\"16 11 18 13 22 9\" /></svg>"};
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // ------------------------------------------------------------ session + HTTP
  var session = null;
  function loadSession() { try { return JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { return null; } }
  function saveSession(s) { session = s; try { if (s) localStorage.setItem(SKEY, JSON.stringify(s)); else localStorage.removeItem(SKEY); } catch (e) { } }
  function fromTokenResponse(r) {
    return { access_token: r.access_token, refresh_token: r.refresh_token, expires_at: r.expires_at || (Math.floor(Date.now() / 1000) + (Number(r.expires_in) || 3600)), user: r.user ? { id: r.user.id, email: r.user.email } : null };
  }
  function errText(body, status) {
    if (body && typeof body === 'object') return body.msg || body.error_description || body.message || body.error || ('Request failed (' + status + ')');
    return 'Request failed (' + status + ')';
  }
  function http(method, path, body, opts) {
    opts = opts || {};
    var headers = { apikey: KEY, 'Content-Type': 'application/json' };
    // New sb_publishable_ keys go on the apikey header only; a Bearer token is sent only for a signed-in user (or a legacy eyJ anon key).
    var bearer = (!opts.anon && session) ? session.access_token : (/^eyJ/.test(KEY) ? KEY : null);
    if (bearer) headers.Authorization = 'Bearer ' + bearer;
    if (opts.prefer) headers.Prefer = opts.prefer;
    return fetch(API + path, { method: method, headers: headers, body: body == null ? undefined : JSON.stringify(body), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' })
      .then(function (r) {
        return r.text().then(function (t) {
          var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
          if (!r.ok) { var err = new Error(errText(j, r.status)); err.status = r.status; throw err; }
          return j;
        });
      });
  }
  function refreshSession() {
    if (!session || !session.refresh_token) return Promise.reject(new Error('Signed out'));
    return http('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh_token }, { anon: true })
      .then(function (r) { var s = fromTokenResponse(r); if (!s.user) s.user = session.user; saveSession(s); return s; });
  }
  function fresh() {
    if (!session) return Promise.reject(new Error('Signed out'));
    if (session.expires_at - 90 > Date.now() / 1000) return Promise.resolve(session);
    return refreshSession();
  }
  function rest(method, path, body, prefer) {
    return fresh().then(function () { return http(method, '/rest/v1/' + path, body, { prefer: prefer }); })
      .catch(function (e) {
        if (e && e.status === 401 && session) return refreshSession().then(function () { return http(method, '/rest/v1/' + path, body, { prefer: prefer }); });
        throw e;
      });
  }
  function rpc(fn, args) { return rest('POST', 'rpc/' + fn, args || {}); }

  // ------------------------------------------------------------ gate screens
  var PANELS = ['ccSignIn', 'ccSignUp', 'ccForgot', 'ccNewPw', 'ccPending', 'ccDisabled', 'ccLoading'];
  function show(id) { PANELS.forEach(function (p) { var el = $(p); if (el) el.classList.toggle('hidden', p !== id); }); var f = $(id) && $(id).querySelector('input'); if (f && id !== 'ccLoading') { try { f.focus({ preventScroll: true }); } catch (e) { } } }
  function msg(text, isErr) { var m = $('ccMsg'); if (!m) return; m.textContent = text || ''; m.classList.toggle('hidden', !text); m.classList.toggle('err', !!isErr); }
  function busy(form, on) { if (!form) return; Array.prototype.forEach.call(form.querySelectorAll('button, input'), function (el) { el.disabled = !!on; }); }

  document.addEventListener('click', function (e) {
    var s = e.target.closest && e.target.closest('[data-cc-show]');
    if (s) { msg(''); show(s.getAttribute('data-cc-show')); return; }
    if (e.target.closest && e.target.closest('[data-cc-signout]')) { signOut(); }
  });

  function bindForms() {
    $('ccSignInForm').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.currentTarget;
      var email = $('ccInEmail').value.trim(), pw = $('ccInPw').value;
      if (!email || !pw) { msg('Enter your email and password.', true); return; }
      busy(f, true); msg('');
      http('POST', '/auth/v1/token?grant_type=password', { email: email, password: pw }, { anon: true })
        .then(function (r) { $('ccInPw').value = ''; saveSession(fromTokenResponse(r)); return route(); })
        .catch(function (err) { msg(/confirm/i.test(err.message) ? 'Confirm your email first: open the link we sent you, then sign in.' : (err.status === 400 ? 'Email or password is not right.' : err.message), true); })
        .then(function () { busy(f, false); });
    });
    $('ccSignUpForm').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.currentTarget;
      var user = $('ccUpUser').value.trim(), email = $('ccUpEmail').value.trim(), pw = $('ccUpPw').value, pw2 = $('ccUpPw2').value;
      if (!/^[A-Za-z0-9_.-]{3,32}$/.test(user)) { msg('Username: 3 to 32 letters, numbers, dot, underscore or dash.', true); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg('Enter a valid email.', true); return; }
      if (pw.length < 10) { msg('Password must be at least 10 characters.', true); return; }
      if (pw !== pw2) { msg('Passwords do not match.', true); return; }
      busy(f, true); msg('');
      http('POST', '/auth/v1/signup?redirect_to=' + encodeURIComponent(SITE_URL), { email: email, password: pw, data: { username: user } }, { anon: true })
        .then(function (r) {
          $('ccUpPw').value = ''; $('ccUpPw2').value = '';
          if (r && r.access_token) { saveSession(fromTokenResponse(r)); return route(); }
          show('ccSignIn'); $('ccInEmail').value = email;
          msg('Account created. Check your email and open the confirmation link, then sign in. Your account will still need approval.');
        })
        .catch(function (err) { msg(err.message, true); })
        .then(function () { busy(f, false); });
    });
    $('ccForgotForm').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.currentTarget; var email = $('ccFgEmail').value.trim();
      if (!email) { msg('Enter your email.', true); return; }
      busy(f, true);
      http('POST', '/auth/v1/recover?redirect_to=' + encodeURIComponent(SITE_URL), { email: email }, { anon: true })
        .then(function () { msg('If that email has an account, a reset link is on its way.'); show('ccSignIn'); })
        .catch(function (err) { msg(err.message, true); })
        .then(function () { busy(f, false); });
    });
    $('ccNewPwForm').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.currentTarget; var pw = $('ccNpPw').value;
      if (pw.length < 10) { msg('Password must be at least 10 characters.', true); return; }
      busy(f, true);
      fresh().then(function () { return http('PUT', '/auth/v1/user', { password: pw }); })
        .then(function () { $('ccNpPw').value = ''; msg('Password saved.'); return route(); })
        .catch(function (err) { msg(err.message, true); })
        .then(function () { busy(f, false); });
    });
    $('ccPendingCheck').addEventListener('click', function () { msg(''); route(); });
  }

  function signOut() {
    var s = session;
    saveSession(null);
    var done = function () { location.replace(location.pathname); };
    if (s && s.access_token && CONFIGURED) {
      fetch(API + '/auth/v1/logout', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + s.access_token }, credentials: 'omit' }).then(done, done);
    } else done();
  }

  // Links from confirmation / reset emails arrive as #access_token=...&type=signup|recovery
  function readHash() {
    if (!location.hash || location.hash.length < 2) return Promise.resolve(null);
    var p = new URLSearchParams(location.hash.slice(1));
    var clean = function () { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } };
    if (p.get('error_description') || p.get('error')) { clean(); msg((p.get('error_description') || p.get('error')).replace(/\+/g, ' '), true); return Promise.resolve(null); }
    if (!p.get('access_token')) return Promise.resolve(null);
    var s = { access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_at: Number(p.get('expires_at')) || (Math.floor(Date.now() / 1000) + (Number(p.get('expires_in')) || 3600)), user: null };
    var type = p.get('type'); clean(); saveSession(s);
    return http('GET', '/auth/v1/user').then(function (u) { s.user = { id: u.id, email: u.email }; saveSession(s); return type; })
      .catch(function () { saveSession(null); msg('That link has expired. Sign in or request a new one.', true); return null; });
  }

  var profile = null;
  function route() {
    if (!session || !session.user) { show('ccSignIn'); return Promise.resolve(); }
    show('ccLoading');
    return rest('GET', 'profiles?select=id,username,email,status,role,welcome_ack_at&id=eq.' + encodeURIComponent(session.user.id))
      .then(function (rows) {
        profile = rows && rows[0];
        if (!profile || profile.status === 'pending') { $('ccPendingUser').textContent = profile ? profile.username : (session.user.email || ''); show('ccPending'); return; }
        if (profile.status !== 'approved') { show('ccDisabled'); return; }
        return loadApp();
      })
      .catch(function (err) {
        if (err && (err.status === 400 || err.status === 401 || err.message === 'Signed out')) { saveSession(null); show('ccSignIn'); msg('Please sign in again.', true); return; }
        show('ccSignIn'); msg('Could not reach the sign-in service. Check your connection and try again.', true);
      });
  }

  // ------------------------------------------------------------ load the app after approval
  var TEAM = { terms: [], cats: [], favs: {}, notes: {} };
  function loadApp() {
    return Promise.all([
      rest('GET', 'content?select=key,data'),
      rest('GET', 'favorites?select=term_id'),
      rest('GET', 'notes?select=term_id,body')
    ]).then(function (res) {
      var c = {}; (res[0] || []).forEach(function (r) { c[r.key] = r.data; });
      var need = ['app_body', 'app_js', 'lexicon', 'tcos', 'geo', 'meta', 'reference', 'today'];
      var missing = need.filter(function (k) { return c[k] == null; });
      if (missing.length) { show('ccLoading'); $('ccLoading').querySelector('.cc-body').textContent = 'Not ready yet.'; msg('The app content is not loaded yet (' + missing.join(', ') + '). The admin needs to run the seed step.', true); return; }
      (res[1] || []).forEach(function (r) { TEAM.favs[r.term_id] = true; });
      (res[2] || []).forEach(function (r) { TEAM.notes[r.term_id] = r.body; });
      TEAM.terms = (c.lexicon.terms || []); TEAM.cats = c.lexicon.categories || [];
      window.__CC_DATA = { lexicon: c.lexicon, tcos: c.tcos, geo: c.geo, meta: c.meta, reference: c.reference, today: c.today, map: c.map || null };
      var gate = $('ccGate'); if (gate) gate.parentNode.removeChild(gate);
      document.body.insertAdjacentHTML('afterbegin', String(c.app_body));
      var s = document.createElement('script'); s.textContent = String(c.app_js); document.body.appendChild(s);
      c = null;
      initTeam();
    });
  }

  // ------------------------------------------------------------ team features (inside the app)
  function modal(id, title, inner, opts) {
    opts = opts || {};
    var old = $(id); if (old) old.parentNode.removeChild(old);
    var w = document.createElement('div');
    w.className = 'modal-overlay cc-modal open'; w.id = id; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', id + 'T');
    w.innerHTML = '<div class="modal-card"><div class="modal-top"><span id="' + id + 'T" style="font-family: var(--font-mono); font-size: 12px; font-weight: 800; color: var(--accent-cyan-text);">' + esc(title) + '</span>' +
      (opts.noClose ? '' : '<button type="button" data-cc-close aria-label="Close" style="width:48px;height:48px;font-size:18px;color:var(--text-secondary);">✕</button>') +
      '</div><div class="modal-body">' + inner + '</div></div>';
    $('ccTeam').appendChild(w);
    if (!opts.noClose) {
      w.addEventListener('click', function (e) { if (e.target === w || (e.target.closest && e.target.closest('[data-cc-close]'))) closeModal(w); });
    }
    w._noClose = !!opts.noClose;
    var f = w.querySelector('input, textarea, select, button:not([data-cc-close])') || w.querySelector('button'); if (f) { try { f.focus({ preventScroll: true }); } catch (e) { } }
    return w;
  }
  function closeModal(w) { if (w && w.parentNode) w.parentNode.removeChild(w); }
  document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; var ms = document.querySelectorAll('#ccTeam .cc-modal'); var m = ms[ms.length - 1]; if (m && !m._noClose) { e.stopPropagation(); closeModal(m); } }, true);
  function toast(text) { var t = $('ccToast'); if (!t) { t = document.createElement('div'); t.id = 'ccToast'; t.className = 'cc-msg'; t.setAttribute('role', 'status'); t.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(12px + env(safe-area-inset-top,0px));z-index:90;max-width:460px;margin:0 auto;'; $('ccTeam').appendChild(t); } t.textContent = text; t.classList.remove('hidden'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.add('hidden'); }, 3200); }
  function termById(id) { for (var i = 0; i < TEAM.terms.length; i++) if (TEAM.terms[i].id === id) return TEAM.terms[i]; return null; }

  function decorateCards() {
    var grid = $('lexiconCardsGrid'); if (!grid) return;
    Array.prototype.forEach.call(grid.querySelectorAll('.lex-card[data-id]'), function (card) {
      var id = card.getAttribute('data-id');
      var sig = (TEAM.favs[id] ? 1 : 0) + ':' + (TEAM.notes[id] || '').length;
      if (card.getAttribute('data-cc') === sig) return;
      card.setAttribute('data-cc', sig);
      var acts = card.querySelector('.lex-actions'); if (!acts) return;
      Array.prototype.forEach.call(card.querySelectorAll('.cc-act, details.cc-note'), function (n) { n.parentNode.removeChild(n); });
      var fav = !!TEAM.favs[id], note = TEAM.notes[id];
      acts.insertAdjacentHTML('beforeend',
        '<button type="button" class="small-action-btn cc-act" data-cc-star="' + esc(id) + '" aria-pressed="' + fav + '">' + ICON.star + (fav ? 'STARRED' : 'STAR') + '</button>' +
        '<button type="button" class="small-action-btn cc-act" data-cc-note="' + esc(id) + '">' + ICON['sticky-note'] + (note ? 'EDIT NOTE' : 'NOTE') + '</button>');
      if (note) acts.insertAdjacentHTML('beforebegin', '<details class="lex-more cc-note"><summary>MY NOTE (PRIVATE)</summary><p class="lex-body">' + esc(note) + '</p></details>');
    });
  }
  function toggleStar(id) {
    var on = !TEAM.favs[id];
    if (on) TEAM.favs[id] = true; else delete TEAM.favs[id];
    decorateCards();
    var p = on ? rest('POST', 'favorites?on_conflict=user_id,term_id', { term_id: id }, 'return=minimal,resolution=ignore-duplicates')
      : rest('DELETE', 'favorites?term_id=eq.' + encodeURIComponent(id), null, 'return=minimal');
    p.then(function () { toast(on ? 'Starred. Find it under MORE > FAVORITES.' : 'Star removed.'); })
      .catch(function (err) { if (on) delete TEAM.favs[id]; else TEAM.favs[id] = true; decorateCards(); toast('Could not save: ' + err.message); });
  }
  function openNote(id) {
    var t = termById(id); var cur = TEAM.notes[id] || '';
    var w = modal('ccNoteModal', 'MY NOTE // ' + (t ? t.term : id),
      '<p class="cc-warn">Private to your account. Public, open-source notes only. Nothing from work.</p>' +
      '<label class="f-label" for="ccNoteText">NOTE</label><textarea class="f-textarea" id="ccNoteText" maxlength="2000" rows="6">' + esc(cur) + '</textarea>' +
      '<div class="cc-count" id="ccNoteCount"></div>' +
      '<div class="cc-row"><button type="button" class="small-action-btn" id="ccNoteDel"' + (cur ? '' : ' disabled') + '>DELETE</button><button type="button" class="small-action-btn solid" id="ccNoteSave">SAVE</button></div>');
    var ta = w.querySelector('#ccNoteText'), cnt = w.querySelector('#ccNoteCount');
    var upd = function () { cnt.textContent = ta.value.length + ' / 2000'; }; upd(); ta.addEventListener('input', upd);
    w.querySelector('#ccNoteSave').addEventListener('click', function () {
      var body = ta.value.trim();
      if (!body) { toast('Write something, or use DELETE.'); return; }
      rest('POST', 'notes?on_conflict=user_id,term_id', { term_id: id, body: body, updated_at: new Date().toISOString() }, 'return=minimal,resolution=merge-duplicates')
        .then(function () { TEAM.notes[id] = body; decorateCards(); closeModal(w); toast('Note saved to your account.'); })
        .catch(function (err) { toast('Could not save: ' + err.message); });
    });
    w.querySelector('#ccNoteDel').addEventListener('click', function () {
      rest('DELETE', 'notes?term_id=eq.' + encodeURIComponent(id), null, 'return=minimal')
        .then(function () { delete TEAM.notes[id]; decorateCards(); closeModal(w); toast('Note deleted.'); })
        .catch(function (err) { toast('Could not delete: ' + err.message); });
    });
  }
  function goToTerm(id) {
    var t = termById(id); if (!t || !window.__compass) return;
    window.__compass.go('LEXICON');
    var inp = $('lexSearchInput'); if (inp) { inp.value = String(t.term).split(' / ')[0]; inp.dispatchEvent(new Event('input', { bubbles: true })); }
  }
  function openFavorites() {
    var ids = Object.keys(TEAM.favs).filter(function (id) { return termById(id); });
    var w = modal('ccFavModal', 'FAVORITES // STARRED TERMS',
      ids.length ? ids.map(function (id) { var t = termById(id); return '<button type="button" class="cc-fav" data-cc-go="' + esc(id) + '"><strong>' + esc(t.term) + '</strong><small>' + esc(t.gloss) + '</small></button>'; }).join('')
        : '<p>No starred terms yet. Tap STAR on any term in the Lexicon.</p>');
    w.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-cc-go]'); if (b) { closeModal(w); goToTerm(b.getAttribute('data-cc-go')); } });
  }
  function openSuggest(kind) {
    kind = kind || 'term';
    var termForm = '<p class="cc-warn">Only terms from public, open-source material. Nothing heard on shift.</p>' +
      '<label class="f-label" for="ccSgTerm">TERM *</label><input class="f-input" id="ccSgTerm" maxlength="200">' +
      '<label class="f-label" for="ccSgMeaning">MEANING *</label><input class="f-input" id="ccSgMeaning" maxlength="1000">' +
      '<label class="f-label" for="ccSgRegion">REGION</label><input class="f-input" id="ccSgRegion" maxlength="200">' +
      '<label class="f-label" for="ccSgUsedBy">USED BY</label><input class="f-input" id="ccSgUsedBy" maxlength="200">' +
      '<label class="f-label" for="ccSgSource">PUBLIC SOURCE OR URL *</label><input class="f-input" id="ccSgSource" maxlength="1000" placeholder="Article, court record or official post, with date">';
    var impForm = '<label class="f-label" for="ccSgBody">YOUR IDEA FOR THE APP *</label><textarea class="f-textarea" id="ccSgBody" maxlength="500" rows="4" placeholder="A feature you want, or something that is confusing"></textarea>' +
      '<p class="cc-fine">Keep work details out of it.</p>';
    var w = modal('ccSuggestModal', 'SUGGEST',
      '<div class="cc-tabs" role="group" aria-label="Suggestion type"><button type="button" class="chip-btn' + (kind === 'term' ? ' active' : '') + '" aria-pressed="' + (kind === 'term') + '" data-cc-kind="term">' + ICON.star + ' A TERM</button>' +
      '<button type="button" class="chip-btn' + (kind === 'improvement' ? ' active' : '') + '" aria-pressed="' + (kind === 'improvement') + '" data-cc-kind="improvement">' + ICON.lightbulb + ' AN IMPROVEMENT</button></div>' +
      (kind === 'term' ? termForm : impForm) +
      '<p class="cc-fine">The admin reviews every suggestion before anyone else sees it.</p>' +
      '<div class="cc-row"><button type="button" class="small-action-btn" data-cc-close>CANCEL</button><button type="button" class="small-action-btn solid" id="ccSgSend">SEND</button></div>');
    w.addEventListener('click', function (e) { var k = e.target.closest && e.target.closest('[data-cc-kind]'); if (k && k.getAttribute('data-cc-kind') !== kind) openSuggest(k.getAttribute('data-cc-kind')); });
    w.querySelector('#ccSgSend').addEventListener('click', function () {
      var v = function (id) { var el = w.querySelector('#' + id); return el ? el.value.trim() : ''; };
      var row;
      if (kind === 'term') {
        row = { kind: 'term', term: v('ccSgTerm'), meaning: v('ccSgMeaning'), region: v('ccSgRegion') || null, used_by: v('ccSgUsedBy') || null, source: v('ccSgSource') };
        if (!row.term || !row.meaning || !row.source) { toast('Term, meaning and public source are required.'); return; }
      } else {
        row = { kind: 'improvement', body: v('ccSgBody') };
        if (!row.body) { toast('Write your idea first.'); return; }
      }
      var btn = this; btn.disabled = true;
      rest('POST', 'suggestions', row, 'return=minimal')
        .then(function () { closeModal(w); toast('Sent for review. Thank you.'); })
        .catch(function (err) { btn.disabled = false; toast('Could not send: ' + err.message); });
    });
  }

  var WELCOME = '<p><strong>Corridor Compass</strong> is a public, unclassified, open-source reference for the El Paso–Juárez corridor, built by Emi Rubio on her own time. It is a reference tool, not an official system.</p>' +
    '<h3>THE TABS</h3><ul>' +
    '<li><strong>Lexicon:</strong> cartel and smuggler code words plus Mexican military and police terms, sorted into category buttons. Tap a category to list its words. Tap a word for its meaning, who uses it, its source and rating. STAR and NOTE save to your account only.</li>' +
    '<li><strong>Today:</strong> the last 7 days of activity that matters for the corridor, each with why it matters, plus the listen-for list (I&amp;W).</li>' +
    '<li><strong>Map, Ports and TCOs:</strong> public reference points, ports of entry with public wait times, and the criminal groups active around the corridor.</li>' +
    '<li><strong>Scanner:</strong> paste text and it flags known code words. The text stays on your device and is not saved.</li>' +
    '<li><strong>Handbook:</strong> quick reference for transcription, dialects, the TCO primer and quality checks.</li>' +
    '<li><strong>Reporting:</strong> dated, sourced cross-border reporting items.</li>' +
    '<li><strong>Suggest (in MORE):</strong> send a term from public material or an idea for the app. The admin approves it before anyone else sees it.</li></ul>' +
    '<h3>NEAR ME</h3><ul>' +
    '<li>Off until you tap TURN ON NEAR ME and allow location on your phone.</li>' +
    '<li>Once on, it ranks words, groups, reporting and reference points by how close they are to you, and updates as you move.</li>' +
    '<li>A "Current area" label near the top shows the closest public reference point, such as a port of entry.</li>' +
    '<li>Your position is never sent or saved. It lives only in the open app and is cleared when you tap TURN OFF or close the app.</li>' +
    '<li>The map does not re-center on you, so opening the map does not show where you are.</li></ul>' +
    '<h3>OPSEC AND SECURITY</h3><ul>' +
    '<li>Public, unclassified, open-source information only. It shows no U.S. positions, stations, checkpoints, staffing or military presence.</li>' +
    '<li>Keep work notes out of it, including your notes and suggestions.</li>' +
    '<li>Report through your normal channels. This is not an official system.</li>' +
    '<li>Use judgment about who you share the link with. Every new account needs approval.</li>' +
    '<li>Your password goes only to the sign-in service and is never stored in the app. Sign out from MORE on shared devices.</li></ul>';
  function openWelcome(first) {
    var w = modal('ccWelcomeModal', 'WELCOME // HOW THIS APP WORKS', WELCOME +
      '<div class="cc-row"><button type="button" class="small-action-btn solid" id="ccWelcomeAck">' + ICON['shield-check'] + " I'VE READ THIS</button></div>", { noClose: !!first });
    w.querySelector('#ccWelcomeAck').addEventListener('click', function () {
      var btn = this; btn.disabled = true;
      rpc('cc_ack_welcome').then(function (t) { profile.welcome_ack_at = t || new Date().toISOString(); closeModal(w); })
        .catch(function (err) { btn.disabled = false; toast('Could not save: ' + err.message); });
    });
  }

  function mtTime(ts) { try { return new Date(ts).toLocaleString('en-US', { timeZone: 'America/Denver', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' MT'; } catch (e) { return String(ts); } }
  var RATINGS = [['A1', 'OBSERVED'], ['A2', 'OBSERVED'], ['B2', 'OBSERVED'], ['B2', 'INFERRED'], ['C3', 'UNVERIFIED']];
  function openAdmin() {
    var w = modal('ccAdminModal', 'ADMIN // ACCOUNTS AND SUGGESTIONS', '<p>Loading…</p>');
    var body = w.querySelector('.modal-body');
    Promise.all([
      rest('GET', 'profiles?select=id,username,email,status,role,created_at&order=created_at.desc'),
      rest('GET', 'suggestions?select=*&status=eq.pending&order=created_at.asc')
    ]).then(function (res) {
      var users = res[0] || [], sugs = res[1] || [];
      var nameOf = {}; users.forEach(function (u) { nameOf[u.id] = u.username; });
      var pend = users.filter(function (u) { return u.status === 'pending'; });
      var others = users.filter(function (u) { return u.status !== 'pending' && u.id !== profile.id; });
      var userRow = function (u) {
        return '<div class="cc-item"><div class="cc-item-h">' + esc(u.username) + ' <span class="cc-meta">' + esc(u.status.toUpperCase()) + (u.role === 'admin' ? ' · ADMIN' : '') + '</span></div><div class="cc-meta">' + esc(u.email) + ' · joined ' + esc(mtTime(u.created_at)) + '</div><div class="cc-row">' +
          (u.status !== 'approved' ? '<button type="button" class="small-action-btn solid" data-cc-user="' + esc(u.id) + '" data-st="approved">APPROVE</button>' : '') +
          (u.status !== 'disabled' ? '<button type="button" class="small-action-btn" data-cc-user="' + esc(u.id) + '" data-st="disabled">' + (u.status === 'pending' ? 'DENY' : 'DISABLE') + '</button>' : '') + '</div></div>';
      };
      var catOpts = TEAM.cats.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
      var rateOpts = RATINGS.map(function (r, i) { return '<option value="' + r[0] + '|' + r[1] + '"' + (i === 4 ? ' selected' : '') + '>' + r[0] + ' · ' + r[1] + '</option>'; }).join('');
      var sugRow = function (s) {
        var who = esc(nameOf[s.user_id] || 'member') + ' · ' + esc(mtTime(s.created_at));
        if (s.kind === 'improvement') return '<div class="cc-item"><div class="cc-item-h">' + ICON.lightbulb + ' IMPROVEMENT</div><p>' + esc(s.body) + '</p><div class="cc-meta">' + who + '</div><div class="cc-row">' +
          '<button type="button" class="small-action-btn solid" data-cc-sug="' + esc(s.id) + '" data-dec="approved">ACCEPT</button><button type="button" class="small-action-btn" data-cc-sug="' + esc(s.id) + '" data-dec="rejected">DECLINE</button></div></div>';
        return '<div class="cc-item" data-sid="' + esc(s.id) + '"><div class="cc-item-h">' + ICON.star + ' TERM: ' + esc(s.term) + '</div><p>' + esc(s.meaning) + '</p>' +
          '<div class="cc-meta">REGION: ' + esc(s.region || 'not stated') + ' · USED BY: ' + esc(s.used_by || 'not stated') + '</div><div class="cc-meta">SOURCE: ' + esc(s.source) + '</div><div class="cc-meta">' + who + '</div>' +
          '<label class="f-label">CATEGORY</label><select class="f-select" data-f="cat">' + catOpts + '</select>' +
          '<label class="f-label">RATING / TAG</label><select class="f-select" data-f="rate">' + rateOpts + '</select>' +
          '<label class="f-label">CONFIDENCE</label><select class="f-select" data-f="conf"><option>Low</option><option>Moderate</option><option>High</option></select>' +
          '<p class="cc-fine">Check the public source before approving. Approved terms join the lexicon for everyone on their next open.</p>' +
          '<div class="cc-row"><button type="button" class="small-action-btn solid" data-cc-sug="' + esc(s.id) + '" data-dec="approved">APPROVE + ADD</button><button type="button" class="small-action-btn" data-cc-sug="' + esc(s.id) + '" data-dec="rejected">REJECT</button></div></div>';
      };
      body.innerHTML = '<h3>' + ICON['user-check'] + ' ACCOUNTS WAITING (' + pend.length + ')</h3>' + (pend.length ? pend.map(userRow).join('') : '<p>None.</p>') +
        '<h3>' + ICON['sticky-note'] + ' SUGGESTIONS WAITING (' + sugs.length + ')</h3>' + (sugs.length ? sugs.map(sugRow).join('') : '<p>None.</p>') +
        '<details class="lex-more"><summary>OTHER ACCOUNTS (' + others.length + ')</summary>' + (others.length ? others.map(userRow).join('') : '<p>None.</p>') + '</details>';
      setAdminBadge(pend.length + sugs.length);
    }).catch(function (err) { body.innerHTML = '<p class="cc-warn">Could not load: ' + esc(err.message) + '</p>'; });
    w.addEventListener('click', function (e) {
      var u = e.target.closest && e.target.closest('[data-cc-user]');
      if (u) { u.disabled = true; rpc('cc_admin_set_status', { target: u.getAttribute('data-cc-user'), new_status: u.getAttribute('data-st') }).then(function () { toast('Account updated.'); openAdmin(); }).catch(function (err) { u.disabled = false; toast(err.message); }); return; }
      var s = e.target.closest && e.target.closest('[data-cc-sug]');
      if (s) {
        var item = s.closest('.cc-item'); var dec = s.getAttribute('data-dec');
        var args = { sid: s.getAttribute('data-cc-sug'), decision: dec, category: null, rating: 'C3', tag: 'UNVERIFIED', confidence: 'Low', note: null };
        var cat = item.querySelector('[data-f="cat"]');
        if (cat) { var r = item.querySelector('[data-f="rate"]').value.split('|'); args.category = cat.value; args.rating = r[0]; args.tag = r[1]; args.confidence = item.querySelector('[data-f="conf"]').value; }
        s.disabled = true;
        rpc('cc_admin_review_suggestion', args).then(function () { toast(dec === 'approved' ? (cat ? 'Approved and added. Everyone sees it on their next open.' : 'Accepted.') : 'Declined.'); openAdmin(); })
          .catch(function (err) { s.disabled = false; toast(err.message); });
      }
    });
  }
  function setAdminBadge(n) { var b = $('ccAdminBadge'); if (b) { b.textContent = n > 0 ? String(n) : ''; b.classList.toggle('hidden', !(n > 0)); } }
  function refreshAdminBadge() {
    if (!profile || profile.role !== 'admin') return;
    Promise.all([rest('GET', 'profiles?select=id&status=eq.pending'), rest('GET', 'suggestions?select=id&status=eq.pending')])
      .then(function (r) { setAdminBadge((r[0] || []).length + (r[1] || []).length); }).catch(function () { });
  }

  function initTeam() {
    var sheet = $('moreSheet');
    if (sheet) {
      var item = function (key, icon, label, extra) { return '<button class="dock-btn more-item cc-more" data-cc-more="' + key + '" type="button"><span aria-hidden="true" style="display:inline-flex">' + ICON[icon] + '</span><span>' + label + (extra || '') + '</span></button>'; };
      sheet.insertAdjacentHTML('beforeend',
        item('favorites', 'star', 'FAVORITES') + item('suggest', 'lightbulb', 'SUGGEST') + item('welcome', 'info', 'WELCOME') +
        (profile.role === 'admin' ? item('admin', 'user-check', 'ADMIN', ' <span class="cc-badge hidden" id="ccAdminBadge"></span>') : '') +
        item('signout', 'log-out', 'SIGN OUT'));
      sheet.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-cc-more]'); if (!b) return;
        sheet.classList.add('hidden'); var mb = document.querySelector('.bottom-dock [data-action="more"]'); if (mb) mb.setAttribute('aria-expanded', 'false');
        var k = b.getAttribute('data-cc-more');
        if (k === 'favorites') openFavorites(); else if (k === 'suggest') openSuggest('term'); else if (k === 'welcome') openWelcome(false);
        else if (k === 'admin') openAdmin(); else if (k === 'signout') signOut();
      });
    }
    var grid = $('lexiconCardsGrid');
    if (grid) {
      grid.addEventListener('click', function (e) {
        var s = e.target.closest && e.target.closest('[data-cc-star]'); if (s) { toggleStar(s.getAttribute('data-cc-star')); return; }
        var n = e.target.closest && e.target.closest('[data-cc-note]'); if (n) openNote(n.getAttribute('data-cc-note'));
      });
      new MutationObserver(function () { decorateCards(); }).observe(grid, { childList: true });
      decorateCards();
    }
    if (!profile.welcome_ack_at) openWelcome(true);
    refreshAdminBadge();
    setInterval(function () { if (session && session.expires_at - 300 < Date.now() / 1000) refreshSession().catch(function () { }); }, 120000);
    document.documentElement.setAttribute('data-cc-team', '1');
  }

  // ------------------------------------------------------------ start
  function registerShellWorker() {
    // Registers the shell-only worker so old cached copies (which held data files) are deleted even before sign-in.
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    try { navigator.serviceWorker.register('sw.js').catch(function () { }); } catch (e) { }
  }
  function start() {
    bindForms();
    registerShellWorker();
    if (!CONFIGURED) { show('ccSignIn'); msg('Sign-in is not set up yet. The admin needs to add the project settings.', true); document.documentElement.setAttribute('data-cc-gate', 'unconfigured'); return; }
    session = loadSession();
    readHash().then(function (type) {
      if (type === 'recovery') { show('ccNewPw'); return; }
      if (type === 'signup' || type === 'magiclink') msg('Email confirmed.');
      return route();
    }).then(function () { document.documentElement.setAttribute('data-cc-gate', 'ready'); });
  }
  start();
  window.__ccAuth = { configured: CONFIGURED, signedIn: function () { return !!session; }, role: function () { return profile && profile.role; } };
})();
