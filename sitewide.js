/* ============================================================================
   GAME HUB — sitewide.js
   Loaded on every page. Does five things:
     1. Site banner + maintenance mode + remote lock + switched-off games (set from the staff panel,
        stored in Supabase so they apply to EVERY visitor on EVERY page)
     2. Privacy-friendly analytics (no cookies, no IP, respects Do-Not-Track)
     3. Pro upgrade links: attaches the player's account id so the payment is matched to the right account
     4. A "waiting for payment" watcher that unlocks Pro by itself (works in the desktop app too)
     5. Detects the desktop app
   The anon key below is PUBLIC by design. The database rules decide what it can do.
   ========================================================================= */
(function () {
  'use strict';
  var SB = 'https://rxdkdylcfspmiljicwdd.supabase.co';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ4ZGtkeWxjZnNwbWlsamljd2RkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAzNjQxMDAsImV4cCI6MjEwNTk0MDEwMH0.ifhyyUye28DlGEOcScRDz5lpFW_1soXjzPaS1PrMxmU';

  var PATH = location.pathname.toLowerCase();
  var FILE = PATH.split('/').pop() || 'index.html';
  var REL = (PATH.indexOf('/archive/') >= 0 ? 'archive/' : '') + FILE;
  var NO_MAINT = ['staff.html', 'contact.html', 'unsubscribe.html', 'status.html'];   // these always stay reachable
  var NO_TRACK = ['staff.html', 'status.html', 'unsubscribe.html'];
  var cfg = { poll: 4000, settingsTtl: 30000 };

  var IS_APP = /Electron\//i.test(navigator.userAgent) || !!(window.process && window.process.versions && window.process.versions.electron);
  if (IS_APP) document.documentElement.setAttribute('data-app', '1');

  function H(extra) {
    var h = { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' };
    for (var k in extra) h[k] = extra[k];
    return h;
  }
  function session() {
    try {
      var raw = localStorage.getItem('sb-rxdkdylcfspmiljicwdd-auth-token'); if (!raw) return null;
      var j = JSON.parse(raw), s = (j && j.currentSession) || j;
      if (!s || !s.access_token || !s.user) return null;
      if (s.expires_at && s.expires_at * 1000 < Date.now()) return { expired: true };
      return s;
    } catch (e) { return null; }
  }
  function writeSession(s) { try { localStorage.setItem('sb-rxdkdylcfspmiljicwdd-auth-token', JSON.stringify(s)); } catch (e) { } }
  /* Returns a valid login (refreshing it automatically if it expired), or null if the player is not signed in. */
  function freshSession() {
    var raw = null; try { raw = localStorage.getItem('sb-rxdkdylcfspmiljicwdd-auth-token'); } catch (e) { }
    if (!raw) return Promise.resolve(null);
    var j; try { j = JSON.parse(raw); } catch (e) { return Promise.resolve(null); }
    var s = (j && j.currentSession) || j;
    if (!s || !s.user || !s.access_token) return Promise.resolve(null);
    if (!s.expires_at || s.expires_at * 1000 > Date.now() + 60000) return Promise.resolve(s);
    if (!s.refresh_token) return Promise.resolve(null);
    return fetch(SB + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh_token }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (n) {
        if (!n || !n.access_token) return null;
        var ns = { access_token: n.access_token, token_type: n.token_type || 'bearer', expires_in: n.expires_in, expires_at: n.expires_at || Math.floor(Date.now() / 1000) + (n.expires_in || 3600), refresh_token: n.refresh_token || s.refresh_token, user: n.user || s.user };
        writeSession(ns); return ns;
      }).catch(function () { return null; });
  }
  function el(tag, css, text) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  function norm(s) { return String(s == null ? '' : s).trim().toLowerCase(); }

  /* ─────────────────────────── 2. ANALYTICS ─────────────────────────── */
  var DNT = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.msDoNotTrack === '1';
  function optedOut() { try { return DNT || localStorage.getItem('gh_noanalytics') === '1'; } catch (e) { return DNT; } }
  function vid() {
    try {
      var v = localStorage.getItem('gh_vid');
      if (!v || v.length > 64) {
        v = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(12)), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
        localStorage.setItem('gh_vid', v);
      }
      return v;
    } catch (e) { return null; }
  }
  function source() {
    try { var s = sessionStorage.getItem('gh_src'); if (s) return s; } catch (e) { }
    var q = new URLSearchParams(location.search);
    var src = (q.get('src') || q.get('utm_source') || '').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40);
    if (!src && IS_APP) src = 'app';
    if (!src && document.referrer) {
      try { var h = new URL(document.referrer).hostname.replace(/^www\./, ''); if (h && h !== location.hostname) src = h.slice(0, 40); } catch (e) { }
    }
    if (!src) src = 'direct';
    try { sessionStorage.setItem('gh_src', src); } catch (e) { }
    return src;
  }
  function track(kind, game, meta) {
    if (optedOut() || NO_TRACK.indexOf(FILE) >= 0) return;
    try {
      fetch(SB + '/rest/v1/rpc/log_event', {
        method: 'POST', keepalive: true, headers: H(),
        body: JSON.stringify({ p_kind: kind, p_path: REL, p_game: game || null, p_vid: vid(), p_src: source(), p_meta: meta || null })
      }).catch(function () { });
    } catch (e) { }
  }

  /* ─────────────────────────── toast (payment watcher) ─────────────────────────── */
  var toastEl = null, toastTimer = null;
  function toast(text, color, ms) {
    if (!toastEl) {
      toastEl = el('div', 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:100000;max-width:90vw;padding:12px 20px;border-radius:8px;font:12px/1.5 Consolas,monospace;letter-spacing:1.5px;text-align:center;background:rgba(3,3,12,.96);border:1px solid #00fff2;box-shadow:0 0 24px rgba(0,255,242,.25)');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = text; toastEl.style.color = color || '#00fff2'; toastEl.style.borderColor = color || '#00fff2'; toastEl.style.display = 'block';
    clearTimeout(toastTimer); if (ms) toastTimer = setTimeout(function () { if (toastEl) toastEl.style.display = 'none'; }, ms);
  }

  /* ─────────────────────────── 3 + 4. PRO PAYMENT FLOW ─────────────────────────── */
  var watching = false;
  function markProLocally() {
    try {
      var u = JSON.parse(localStorage.getItem('gh_user') || 'null');
      if (u) { u.isPro = true; u.is_pro = true; localStorage.setItem('gh_user', JSON.stringify(u)); }
    } catch (e) { }
  }
  function startWatch() {
    if (watching) return;
    var s = session(); if (!s || s.expired) return;
    watching = true;
    var started = parseInt((function () { try { return sessionStorage.getItem('gh_waiting_pro'); } catch (e) { return null; } })() || Date.now(), 10);
    toast('⏳ Waiting for your payment… keep playing. Pro unlocks by itself.', '#ffe600');
    (function poll() {
      freshSession().then(function (s2) {
        if (!s2) { watching = false; return null; }
        return fetch(SB + '/rest/v1/profiles?select=is_pro&id=eq.' + encodeURIComponent(s2.user.id), { headers: H({ Authorization: 'Bearer ' + s2.access_token }) });
      })
        .then(function (r) { return r && r.ok ? r.json() : (r === null ? null : []); })
        .then(function (rows) {
          if (rows === null) return;
          if (rows && rows[0] && rows[0].is_pro === true) {
            watching = false;
            try { sessionStorage.removeItem('gh_waiting_pro'); } catch (e) { }
            markProLocally();
            toast("🎉 You're Pro! Thank you for supporting Game Hub!", '#39ff14', 7000);
            window.dispatchEvent(new Event('gh-pro-activated'));
            if (FILE === 'pro.html') setTimeout(function () { location.reload(); }, 1500);
            return;
          }
          if (Date.now() - started > 15 * 60 * 1000) { watching = false; toast("Still waiting… if you've paid, open the Pro page or contact us from the Contact page.", '#ff6a00', 12000); return; }
          setTimeout(poll, cfg.poll);
        })
        .catch(function () { setTimeout(poll, cfg.poll * 2); });
    })();
  }
  function onStripeClick(e, a) {
    track('pro_click');
    var s = session();
    if (s && s.expired) {            // login merely expired → refresh it quietly, then continue to payment
      e.preventDefault();
      freshSession().then(function (f) { if (f) { a.dataset.fresh = '1'; a.click(); } else { location.href = 'login.html'; } });
      return;
    }
    if (!s || s.expired) {
      var goLogin = false;
      try { goLogin = window.confirm('You are not signed in.\n\nPro is linked to your account, so please sign in FIRST and then upgrade.\n\nOK = go to the sign-in page\nCancel = continue to payment anyway'); } catch (x) { }
      if (goLogin) { e.preventDefault(); location.href = 'login.html'; }
      return;
    }
    var u; try { u = new URL(a.href); } catch (x) { return; }
    u.searchParams.set('client_reference_id', s.user.id);          // ← this is what ties the payment to THIS account
    if (s.user.email) u.searchParams.set('prefilled_email', s.user.email);
    a.href = u.toString();
    e.preventDefault();
    window.open(u.toString(), 'ghExt');                              // payment opens in the browser; this page stays and watches
    try { sessionStorage.setItem('gh_waiting_pro', String(Date.now())); } catch (x) { }
    setTimeout(startWatch, 600);
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var href = a.getAttribute('href') || '';
    if (/^https:\/\/buy\.stripe\.com\//i.test(href)) { onStripeClick(e, a); return; }
    if (/buymeacoffee\.com/i.test(href)) { track('coffee_click'); return; }
    if (a.classList.contains('card') && /^[a-z0-9_\/-]+\.html$/i.test(href)) track('game_click', href.toLowerCase());
  }, true);

  /* ─────────────────────────── 1. SITE SETTINGS ─────────────────────────── */
  function getSettings(cb) {
    try {
      var c = JSON.parse(sessionStorage.getItem('gh_ss') || 'null');
      if (c && Date.now() - c.t < cfg.settingsTtl) { cb(c.d); return; }
    } catch (e) { }
    fetch(SB + '/rest/v1/site_settings?select=key,value', { headers: H() })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var d = {}; (rows || []).forEach(function (x) { d[x.key] = x.value; });
        try { sessionStorage.setItem('gh_ss', JSON.stringify({ t: Date.now(), d: d })); } catch (e) { }
        cb(d);
      })
      .catch(function () { cb({}); });
  }
  function hash(s) { var h = 5381; s = String(s); for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h >>> 0); }

  function showBanner(b) {
    var colors = { info: '#00fff2', success: '#39ff14', warn: '#ffe600', event: '#ff2fd0' }, col = colors[b.type] || colors.info;
    var key = 'gh_bn_' + hash(b.msg);
    try { if (sessionStorage.getItem(key)) return; } catch (e) { }
    var bar = el('div', 'position:relative;z-index:99990;text-align:center;padding:10px 42px 10px 16px;font:12px/1.5 Consolas,monospace;letter-spacing:2px;color:' + col + ';background:rgba(0,0,0,.9);border-bottom:1px solid ' + col, b.msg);
    bar.id = 'siteBanner';
    var x = el('span', 'position:absolute;right:14px;top:9px;cursor:pointer;opacity:.7', '✕');
    x.onclick = function () { bar.remove(); try { sessionStorage.setItem(key, '1'); } catch (e) { } };
    bar.appendChild(x);
    document.body.insertBefore(bar, document.body.firstChild);
  }
  function fullScreen(id, title, text, titleColor) {
    var o = el('div', 'position:fixed;inset:0;z-index:99999;background:#03030c;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:24px;font-family:Consolas,monospace;color:#00fff2');
    o.id = id;
    o.appendChild(el('div', 'font-size:clamp(24px,6vw,42px);letter-spacing:6px;font-weight:bold;color:' + titleColor + ';text-shadow:0 0 14px ' + titleColor, title));
    o.appendChild(el('div', 'font-size:13px;color:#b9c4cc;max-width:460px;line-height:1.8', text));
    var a = el('a', 'color:#00fff2;font-size:11px;letter-spacing:3px;text-decoration:none;border:1px solid #00fff2;padding:8px 16px;border-radius:4px;margin-top:6px', '◄ GAME HUB');
    a.href = 'index.html'; o.appendChild(a);
    document.body.appendChild(o); document.body.style.overflow = 'hidden';
    return o;
  }

  /* remote lock: same password rules as lock.json (hashed or plain passwords) */
  function sha256(s) {
    if (!(window.crypto && window.crypto.subtle && window.TextEncoder)) return Promise.resolve(null);
    return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  function remoteLock(l) {
    var key = 'gh_ru_' + (l.since || 'x');
    try { if (sessionStorage.getItem(key)) return; } catch (e) { }
    var o = fullScreen('remoteLock', 'LOCKED 🔒', l.message || 'Game Hub is locked right now.', '#ff003c');
    o.appendChild(el('div', 'font-size:11px;color:#334', 'Hold SHIFT + any key · or tap 3×'));
    function ok(v) {
      v = norm(v); if (!v) return Promise.resolve(false);
      return fetch(SB + '/functions/v1/lock-check', { method: 'POST', headers: H(), body: JSON.stringify({ password: v }) })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (j) { return j.ok === true; }).catch(function () { return false; });
    }
    function ask() {
      o.innerHTML = '';
      o.appendChild(el('div', 'font-size:clamp(22px,5vw,34px);color:#ffe600;letter-spacing:6px;font-weight:bold', 'PASSWORD 🔑'));
      var i = el('input', 'background:rgba(0,0,0,.65);border:2px solid rgba(0,255,242,.4);color:#fff;padding:13px 20px;font:20px Consolas,monospace;letter-spacing:6px;border-radius:6px;outline:none;width:280px;max-width:90vw;text-align:center');
      i.type = 'password'; i.autocomplete = 'off'; i.placeholder = '••••••••';
      var b = el('button', 'background:transparent;color:#00fff2;border:2px solid #00fff2;padding:11px 28px;font:14px Consolas,monospace;letter-spacing:3px;border-radius:4px;cursor:pointer', '▶ UNLOCK');
      var e = el('div', 'color:#ff003c;font-size:12px;min-height:18px');
      o.appendChild(i); o.appendChild(b); o.appendChild(e); i.focus();
      function go() { ok(i.value).then(function (g) { if (g) { try { sessionStorage.setItem(key, '1'); } catch (x) { } o.remove(); document.body.style.overflow = ''; } else { e.textContent = 'Incorrect'; i.value = ''; i.focus(); setTimeout(function () { e.textContent = ''; }, 2200); } }); }
      b.onclick = go; i.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') go(); });
    }
    var sh = false;
    function kd(ev) { if (ev.key === 'Shift') { sh = true; return; } if (sh) { document.removeEventListener('keydown', kd); ask(); } }
    document.addEventListener('keydown', kd);
    document.addEventListener('keyup', function (ev) { if (ev.key === 'Shift') sh = false; });
    var t = 0, tc = 0; o.addEventListener('click', function () { var n = Date.now(); if (n - t > 700) tc = 0; t = n; if (++tc >= 3) { tc = 0; ask(); } });
  }

  function apply(S) {
    var exempt = NO_MAINT.indexOf(FILE) >= 0;
    if (S.banner && S.banner.msg && S.banner.on !== false) showBanner(S.banner);
    var off = Array.isArray(S.disabled_games) ? S.disabled_games.map(norm) : [];
    if (off.length) {
      var st = el('style'); st.textContent = 'a.card.gh-off{opacity:.28;pointer-events:none;filter:grayscale(.7);position:relative}a.card.gh-off::after{content:"TEMPORARILY OFF";position:absolute;top:10px;right:10px;font-size:9px;letter-spacing:2px;background:#ff003c;color:#fff;padding:3px 7px;border-radius:3px}';
      document.head.appendChild(st);
      Array.prototype.forEach.call(document.querySelectorAll('a.card[href]'), function (a) {
        if (off.indexOf(norm(a.getAttribute('href'))) >= 0) { a.classList.add('gh-off'); a.removeAttribute('href'); a.title = 'Temporarily unavailable'; }
      });
      if (!exempt && off.indexOf(REL) >= 0 && FILE !== 'index.html') fullScreen('gameOff', 'UNAVAILABLE', 'This game is switched off for a little while. Please try another one!', '#ffe600');
    }
    if (!exempt && S.maintenance && S.maintenance.on) fullScreen('maintOverlay', '🔧 MAINTENANCE', S.maintenance.message || "We're doing some updates. Back soon!", '#ffe600');
    else if (!exempt && S.lock && S.lock.on) remoteLock(S.lock);
  }

  /* ─────────────────────────── boot ─────────────────────────── */
  function init() {
    track('pageview');
    getSettings(apply);
    var q = new URLSearchParams(location.search);
    var waiting = false; try { waiting = !!sessionStorage.getItem('gh_waiting_pro'); } catch (e) { }
    if (q.get('payment') === 'success') { try { if (!sessionStorage.getItem('gh_waiting_pro')) sessionStorage.setItem('gh_waiting_pro', String(Date.now())); } catch (e) { } waiting = true; }
    if (waiting) startWatch();
  }
  window.GHSite = { freshSession: freshSession, cfg: cfg, track: track, session: session, getSettings: getSettings, startWatch: startWatch, isApp: IS_APP, apply: apply };
  window.GHTrack = track;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
