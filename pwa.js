/* WYKHT App — PWA : service worker, installation, mise à jour, thème automatique, alertes.
   API publique : window.WYKApp (utilisée par la page « Mon compte »). */
(function () {
  'use strict';
  var VERSION = '1.1.0';
  var LS = (function () { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage; } catch (e) { return { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} }; } })();
  var ua = navigator.userAgent || '';
  var App = window.WYKApp = { version: VERSION, updateReady: false, reg: null };
  var deferred = null, listeners = [];

  function emit() { listeners.forEach(function (f) { try { f(App.state()); } catch (e) {} }); try { window.dispatchEvent(new CustomEvent('wyk:pwa')); } catch (e) {} }
  App.on = function (f) { listeners.push(f); };

  /* ---------- plateforme ---------- */
  var isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /android/i.test(ua);
  var browser = /SamsungBrowser/i.test(ua) ? 'samsung' : /Edg\//.test(ua) ? 'edge' : /Firefox|FxiOS/i.test(ua) ? 'firefox' : /OPR\//.test(ua) ? 'opera' : /Chrome|CriOS/i.test(ua) ? 'chrome' : /Safari/i.test(ua) ? 'safari' : 'other';
  function standalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  App.platform = isIOS ? 'ios' : isAndroid ? 'android' : 'desktop';
  App.browser = browser;
  App.state = function () {
    var inst = standalone();
    return { installed: inst, installedBefore: inst || LS.getItem('wyk-pwa-installed') === '1', canPrompt: !!deferred, platform: App.platform, browser: browser, updateReady: App.updateReady, version: VERSION, sw: 'serviceWorker' in navigator };
  };

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; emit(); });
  window.addEventListener('appinstalled', function () { deferred = null; LS.setItem('wyk-pwa-installed', '1'); hideBanner(); emit(); });
  try { matchMedia('(display-mode: standalone)').addEventListener('change', emit); } catch (e) {}

  /* ---------- guide d'installation adapté à l'appareil ---------- */
  var SHARE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"/></svg>';
  App.guideSteps = function () {
    if (isIOS) return { title: 'Installer WYKHT sur iPhone / iPad', steps: ['Ouvrez wykht.com dans <b>Safari</b>.', 'Touchez le bouton <b>Partager</b> ' + SHARE + ' en bas de l’écran.', 'Faites défiler puis touchez <b>« Sur l’écran d’accueil »</b>.', 'Touchez <b>Ajouter</b> : WYKHT apparaît comme une application.'] };
    if (browser === 'samsung') return { title: 'Installer WYKHT (Samsung Internet)', steps: ['Touchez le menu <b>☰</b> en bas à droite.', 'Choisissez <b>« Ajouter la page à »</b> puis <b>« Écran d’accueil »</b>.', 'Confirmez avec <b>Ajouter</b>.'] };
    if (isAndroid) return { title: 'Installer WYKHT sur Android', steps: ['Ouvrez le menu <b>⋮</b> de votre navigateur.', 'Touchez <b>« Installer l’application »</b> (ou « Ajouter à l’écran d’accueil »).', 'Confirmez avec <b>Installer</b>.'] };
    if (browser === 'chrome' || browser === 'edge' || browser === 'opera') return { title: 'Installer WYKHT sur ordinateur', steps: ['Cliquez sur l’icône <b>d’installation</b> à droite de la barre d’adresse.', 'Ou ouvrez le menu <b>⋮</b> puis <b>« Installer WYKHT »</b>.', 'Confirmez avec <b>Installer</b>.'] };
    return { title: 'Installation non disponible', steps: ['Votre navigateur ne permet pas d’installer l’application.', 'Ouvrez <b>wykht.com</b> dans <b>Chrome</b> ou <b>Edge</b> pour installer WYKHT.'] };
  };

  var sheet = null;
  function css() {
    if (document.getElementById('wyk-pwa-css')) return;
    var s = document.createElement('style'); s.id = 'wyk-pwa-css';
    s.textContent = '.wpw{--b:#fff;--i:#141923;--m:#687384;--l:#e6eaf0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}[data-theme=dark] .wpw{--b:#191f29;--i:#f5f7fb;--m:#a7b0bf;--l:#2b3441}' +
      '.wpw-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .25s}.wpw-ov.on{opacity:1}' +
      '.wpw-sh{width:min(460px,100%);background:var(--b);color:var(--i);border-radius:26px 26px 0 0;padding:22px 22px calc(24px + env(safe-area-inset-bottom,0px));transform:translateY(30px);transition:transform .35s cubic-bezier(.22,1,.36,1)}.wpw-ov.on .wpw-sh{transform:none}@media(min-width:600px){.wpw-ov{align-items:center}.wpw-sh{border-radius:26px}}' +
      '.wpw-sh h3{margin:0 0 14px;font-size:18px;letter-spacing:-.01em}.wpw-sh ol{margin:0 0 18px;padding:0;list-style:none;counter-reset:s}.wpw-sh li{counter-increment:s;display:flex;gap:12px;align-items:flex-start;padding:10px 0;font-size:14.5px;line-height:1.5;border-bottom:1px solid var(--l)}.wpw-sh li:last-child{border:0}.wpw-sh li:before{content:counter(s);flex:none;width:26px;height:26px;border-radius:50%;background:rgba(232,25,44,.12);color:#e8192c;font-weight:800;font-size:13px;display:grid;place-items:center}' +
      '.wpw-bt{display:flex;align-items:center;justify-content:center;width:100%;height:48px;border:0;border-radius:14px;background:#e8192c;color:#fff;font:700 15px inherit;font-family:inherit;cursor:pointer}' +
      '.wpw-bn{position:fixed;z-index:80;left:50%;bottom:calc(92px + env(safe-area-inset-bottom,0px));width:min(420px,calc(100% - 24px));transform:translate(-50%,24px);opacity:0;pointer-events:none;transition:.4s cubic-bezier(.22,1,.36,1);display:flex;align-items:center;gap:12px;padding:12px 12px 12px 14px;border-radius:20px;background:var(--b);color:var(--i);border:1px solid var(--l);box-shadow:0 18px 44px rgba(0,0,0,.2)}.wpw-bn.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}@media(min-width:760px){.wpw-bn{bottom:24px;left:auto;right:24px;transform:translate(0,24px)}.wpw-bn.on{transform:none}}' +
      '.wpw-bn img{width:44px;height:44px;border-radius:12px;flex:none}.wpw-bn div{flex:1;min-width:0;font-size:12.5px;color:var(--m);line-height:1.35}.wpw-bn b{display:block;color:var(--i);font-size:14px}' +
      '.wpw-bn .go{flex:none;height:38px;padding:0 16px;border:0;border-radius:12px;background:#e8192c;color:#fff;font:700 13px inherit;font-family:inherit;cursor:pointer}.wpw-bn .x{flex:none;width:30px;height:30px;border:0;border-radius:50%;background:transparent;color:var(--m);font-size:20px;line-height:1;cursor:pointer}' +
      '.wpw-up{position:fixed;z-index:2147482000;left:50%;bottom:calc(96px + env(safe-area-inset-bottom,0px));transform:translate(-50%,20px);opacity:0;pointer-events:none;transition:.35s;display:flex;align-items:center;gap:12px;padding:12px 12px 12px 18px;border-radius:16px;background:#141923;color:#fff;font-size:13.5px;font-weight:600;box-shadow:0 14px 36px rgba(0,0,0,.3);max-width:calc(100% - 24px)}.wpw-up.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}.wpw-up button{border:0;border-radius:10px;height:34px;padding:0 14px;font:700 13px inherit;font-family:inherit;cursor:pointer;background:#e8192c;color:#fff}.wpw-up .x{background:transparent;color:#aab;padding:0 6px;font-size:18px}' +
      '@media(prefers-reduced-motion:reduce){.wpw-ov,.wpw-sh,.wpw-bn,.wpw-up{transition:none}}';
    document.head.appendChild(s);
  }
  App.showGuide = function () {
    css(); if (sheet) return;
    var g = App.guideSteps();
    sheet = document.createElement('div'); sheet.className = 'wpw wpw-ov'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
    sheet.innerHTML = '<div class="wpw-sh"><h3>' + g.title + '</h3><ol>' + g.steps.map(function (x) { return '<li><span>' + x + '</span></li>'; }).join('') + '</ol><button class="wpw-bt" type="button">J’ai compris</button></div>';
    function close() { if (!sheet) return; var s = sheet; sheet = null; s.classList.remove('on'); setTimeout(function () { s.remove(); }, 260); }
    sheet.addEventListener('click', function (e) { if (e.target === sheet || e.target.className === 'wpw-bt') close(); });
    document.body.appendChild(sheet); requestAnimationFrame(function () { sheet.classList.add('on'); });
  };
  /* Lance la vraie invite d'installation quand le navigateur la fournit ; sinon affiche le guide adapté. */
  App.install = function () {
    if (standalone()) return Promise.resolve('installed');
    if (deferred) {
      var d = deferred; deferred = null;
      return d.prompt().then(function () { return d.userChoice; }).then(function (c) { if (c && c.outcome === 'accepted') { LS.setItem('wyk-pwa-installed', '1'); } emit(); return c && c.outcome; }).catch(function () { emit(); return 'error'; });
    }
    App.showGuide(); return Promise.resolve('guide');
  };

  /* ---------- bandeau discret sur la boutique ---------- */
  var banner = null, SHOP = /^\/(index\.html|categories|categorie|ebook|restolakay)?\/?$/i;
  function hideBanner() { if (banner) { var b = banner; banner = null; b.classList.remove('on'); setTimeout(function () { b.remove(); }, 450); } }
  function maybeBanner() {
    if (!SHOP.test(location.pathname) || standalone() || LS.getItem('wyk-pwa-installed') === '1') return;
    var until = +LS.getItem('wyk-pwa-dismiss') || 0; if (Date.now() < until) return;
    var visits = +LS.getItem('wyk-pwa-visits') || 0; if (visits < 2) return;
    var s = App.state(); if (!s.canPrompt && !isIOS) return;
    css(); banner = document.createElement('div'); banner.className = 'wpw wpw-bn'; banner.setAttribute('role', 'complementary');
    banner.innerHTML = '<img src="/favicon-192.png" alt=""><div><b>Installer WYKHT</b>Accès rapide, comme une vraie application.</div><button class="go" type="button">Installer</button><button class="x" type="button" aria-label="Fermer">×</button>';
    banner.querySelector('.go').onclick = function () { hideBanner(); App.install(); };
    banner.querySelector('.x').onclick = function () { LS.setItem('wyk-pwa-dismiss', String(Date.now() + 30 * 864e5)); hideBanner(); };
    document.body.appendChild(banner); setTimeout(function () { if (banner) banner.classList.add('on'); }, 30);
  }
  try { if (!sessionStorage.getItem('wyk-pwa-seen')) { sessionStorage.setItem('wyk-pwa-seen', '1'); LS.setItem('wyk-pwa-visits', String((+LS.getItem('wyk-pwa-visits') || 0) + 1)); } } catch (e) {}
  window.addEventListener('load', function () { setTimeout(maybeBanner, 14000); });

  /* ---------- service worker + mises à jour ---------- */
  var userUpdate = false, upBar = null, lastCheck = 0;
  function showUpdate(worker) {
    App.updateReady = true; App.waiting = worker; emit();
    if (/^\/(commande|payment|compte)/i.test(location.pathname)) return;  /* jamais en plein paiement */
    css(); if (upBar) return;
    upBar = document.createElement('div'); upBar.className = 'wpw wpw-up'; upBar.innerHTML = '<span>Une nouvelle version est disponible</span><button type="button">Actualiser</button><button class="x" type="button" aria-label="Plus tard">×</button>';
    upBar.querySelector('button').onclick = function () { App.applyUpdate(); };
    upBar.querySelector('.x').onclick = function () { var b = upBar; upBar = null; b.classList.remove('on'); setTimeout(function () { b.remove(); }, 400); };
    document.body.appendChild(upBar); setTimeout(function () { if (upBar) upBar.classList.add('on'); }, 30);
  }
  App.applyUpdate = function () { userUpdate = true; if (App.waiting) App.waiting.postMessage({ type: 'SKIP_WAITING' }); else location.reload(); };
  App.checkUpdate = function () {
    if (!App.reg) return Promise.resolve('unsupported');
    return App.reg.update().then(function () { return new Promise(function (res) { setTimeout(function () { res(App.updateReady ? 'available' : 'uptodate'); }, 1200); }); }).catch(function () { return 'error'; });
  };
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').then(function (reg) {
        App.reg = reg; emit();
        if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
        reg.addEventListener('updatefound', function () { var nw = reg.installing; if (!nw) return; nw.addEventListener('statechange', function () { if (nw.state === 'installed' && navigator.serviceWorker.controller) showUpdate(nw); }); });
        document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && Date.now() - lastCheck > 30 * 60e3) { lastCheck = Date.now(); reg.update().catch(function () {}); } });
      }).catch(function () {});
    });
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (userUpdate) { userUpdate = false; location.reload(); } });
  }

  /* ---------- thème : clair / sombre / automatique ---------- */
  var root = document.documentElement, applied = null, tc0 = (document.querySelector('meta[name=theme-color]') || {}).content, mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  App.getThemeMode = function () { var m = LS.getItem('wyk-theme-mode'); return m === 'auto' || m === 'dark' || m === 'light' ? m : (LS.getItem('wyk-theme') === 'dark' ? 'dark' : 'light'); };
  function apply(t) { applied = t; root.setAttribute('data-theme', t); LS.setItem('wyk-theme', t); var c = document.querySelector('meta[name=theme-color]'); if (c && !standalone()) c.setAttribute('content', t === 'dark' ? '#101319' : (tc0 || '#ffffff')); }
  App.setThemeMode = function (m) { LS.setItem('wyk-theme-mode', m); apply(m === 'auto' ? (mq && mq.matches ? 'dark' : 'light') : m); emit(); };
  if (LS.getItem('wyk-theme-mode') === 'auto' && mq) { apply(mq.matches ? 'dark' : 'light'); }
  if (mq) { var chg = function () { if (LS.getItem('wyk-theme-mode') === 'auto') apply(mq.matches ? 'dark' : 'light'); }; try { mq.addEventListener('change', chg); } catch (e) { mq.addListener && mq.addListener(chg); } }
  /* un clic sur le bouton lune/soleil du site passe en mode manuel */
  try { new MutationObserver(function () { var t = root.getAttribute('data-theme'); if (t && t !== applied && (t === 'dark' || t === 'light')) { applied = t; LS.setItem('wyk-theme-mode', t); LS.setItem('wyk-theme', t); emit(); } }).observe(root, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) {}
  if (!applied) applied = root.getAttribute('data-theme');

  /* ---------- alertes (application ouverte) ---------- */
  App.notifSupported = function () { return 'Notification' in window; };
  App.notifEnabled = function () { return App.notifSupported() && Notification.permission === 'granted' && LS.getItem('wyk-notif') === '1'; };
  App.setNotif = function (on) {
    if (!App.notifSupported()) return Promise.resolve('unsupported');
    if (!on) { LS.setItem('wyk-notif', '0'); emit(); return Promise.resolve('off'); }
    if (Notification.permission === 'denied') return Promise.resolve('denied');
    var go = Notification.permission === 'granted' ? Promise.resolve('granted') : Notification.requestPermission();
    return Promise.resolve(go).then(function (p) { LS.setItem('wyk-notif', p === 'granted' ? '1' : '0'); emit(); return p === 'granted' ? 'on' : p; });
  };
  App.notify = function (title, body, url, tag) {
    if (!App.notifEnabled() || document.visibilityState === 'visible') return;
    var o = { body: body || '', icon: '/favicon-192.png', badge: '/favicon-192.png', tag: tag || 'wyk', data: { url: url || '/compte' } };
    try { if (App.reg && App.reg.showNotification) App.reg.showNotification(title, o); else new Notification(title, o); } catch (e) {}
  };
})();
