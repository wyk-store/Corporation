/* WYKHT App — PWA : service worker, installation, mise à jour, thème automatique, alertes.
   API publique : window.WYKApp (utilisée par la page « Mon compte »). */
(function () {
  'use strict';
  var VERSION = '1.5.0';
  var LS = (function () { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage; } catch (e) { return { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} }; } })();
  var ua = navigator.userAgent || '';
  var App = window.WYKApp = { version: VERSION, updateReady: false, reg: null };
  var deferred = window.__wykBIP || null, listeners = [], bipWait = [];

  function emit() { listeners.forEach(function (f) { try { f(App.state()); } catch (e) {} }); try { window.dispatchEvent(new CustomEvent('wyk:pwa')); } catch (e) {} }
  App.on = function (f) { listeners.push(f); };

  /* ---------- plateforme ---------- */
  var isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /android/i.test(ua);
  var browser = /SamsungBrowser/i.test(ua) ? 'samsung' : /Edg\/|EdgA\/|EdgiOS\//.test(ua) ? 'edge' : /Firefox|FxiOS/i.test(ua) ? 'firefox' : /OPR\/|OPT\/|OPiOS/.test(ua) ? 'opera' : /Chrome|CriOS/i.test(ua) ? 'chrome' : /Safari/i.test(ua) ? 'safari' : 'other';
  function standalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  App.platform = isIOS ? 'ios' : isAndroid ? 'android' : 'desktop';
  App.browser = browser;
  /* Installation : on ne se fie JAMAIS à un souvenir local. Une appli désinstallée doit être de nouveau proposée.
     « installée » = ouverte en mode application, ou détectée par le navigateur (getInstalledRelatedApps). */
  var relInstalled = false, justInstalled = false;
  function detectRelated() {
    try { if (navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then(function (l) { var v = !!(l && l.length); if (v !== relInstalled) { relInstalled = v; emit(); } }).catch(function () {}); } catch (e) {}
  }
  App.canInstallAnywhere = function () { return !(browser === 'firefox' && App.platform === 'desktop') && !(browser === 'opera' && App.platform === 'desktop' && !deferred); };
  App.state = function () {
    var inst = standalone();
    return { installed: inst, installedBefore: inst || relInstalled || justInstalled, canPrompt: !!deferred, canGuide: App.canInstallAnywhere(), platform: App.platform, browser: browser, updateReady: App.updateReady, version: VERSION, sw: 'serviceWorker' in navigator };
  };

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; window.__wykBIP = e; bipWait.splice(0).forEach(function (f) { f(true); }); relInstalled = false; justInstalled = false; try { LS.removeItem('wyk-pwa-installed'); } catch (x) {} emit(); });
  window.addEventListener('appinstalled', function () { deferred = null; justInstalled = true; hideBanner(); emit(); });
  window.addEventListener('load', detectRelated);
  try { matchMedia('(display-mode: standalone)').addEventListener('change', emit); } catch (e) {}

  /* ---------- guide d'installation adapté à l'appareil ---------- */
  var SHARE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"/></svg>';
  var DOTS = '<b>⋮</b>', MENU = '<b>☰</b>';
  App.guideSteps = function () {
    var T = 'Installer WYKHT';
    if (isIOS) {
      var other = browser !== 'safari';
      return { title: T + ' sur iPhone / iPad', steps: [other ? 'Pour de meilleurs résultats, ouvrez <b>wykht.com</b> dans <b>Safari</b> (ou utilisez le menu de votre navigateur).' : 'Ouvrez <b>wykht.com</b> dans <b>Safari</b>.', 'Touchez le bouton <b>Partager</b> ' + SHARE + ' dans la barre du navigateur.', 'Faites défiler puis touchez <b>« Sur l’écran d’accueil »</b>.', 'Touchez <b>Ajouter</b> : WYKHT apparaît comme une application.'], note: 'Les notifications nécessitent iOS 16.4 ou plus et l’application ajoutée à l’écran d’accueil.' };
    }
    if (browser === 'samsung') return { title: T + ' (Samsung Internet)', steps: ['Touchez le menu ' + MENU + ' en bas à droite.', 'Choisissez <b>« Ajouter la page à »</b> puis <b>« Écran d’accueil »</b>.', 'Confirmez avec <b>Ajouter</b>.'] };
    if (browser === 'opera' && isAndroid) return { title: T + ' (Opera)', steps: ['Touchez le menu ' + DOTS + ' d’Opera.', 'Choisissez <b>« Ajouter à… »</b> puis <b>« Écran d’accueil »</b>.', 'Confirmez avec <b>Ajouter</b> : WYKHT s’ouvre ensuite comme une application.'] };
    if (browser === 'firefox' && isAndroid) return { title: T + ' (Firefox)', steps: ['Touchez le menu ' + DOTS + ' de Firefox.', 'Choisissez <b>« Installer »</b> (ou « Ajouter à l’écran d’accueil »).', 'Confirmez avec <b>Ajouter</b>.'] };
    if (isAndroid) return { title: T + ' sur Android', steps: ['Ouvrez le menu ' + DOTS + ' de votre navigateur.', 'Touchez <b>« Installer l’application »</b> (ou « Ajouter à l’écran d’accueil »).', 'Confirmez avec <b>Installer</b>.'] };
    if (browser === 'safari') return { title: T + ' sur Mac', steps: ['Dans la barre de menus de Safari, ouvrez <b>Fichier</b>.', 'Choisissez <b>« Ajouter au Dock… »</b>.', 'Confirmez avec <b>Ajouter</b>.'], note: 'Nécessite Safari 17 ou plus (macOS Sonoma).' };
    if (browser === 'firefox') return { title: 'Installation depuis Firefox', steps: ['Firefox pour ordinateur ne permet pas encore d’installer des applications web.', 'Pour installer WYKHT, ouvrez <b>wykht.com</b> dans <b>Chrome</b>, <b>Edge</b> ou <b>Opera</b>.', 'Vous pouvez aussi ajouter WYKHT à vos <b>favoris</b> pour le retrouver vite.'] };
    if (browser === 'opera') return { title: T + ' (Opera)', steps: ['Cherchez l’icône <b>d’installation</b> à droite de la barre d’adresse d’Opera.', 'Si elle n’apparaît pas, ouvrez <b>wykht.com</b> dans <b>Chrome</b> ou <b>Edge</b> pour installer l’application.', 'Dans Opera, ajoutez aussi WYKHT à votre <b>Accès rapide</b>.'] };
    return { title: T + ' sur ordinateur', steps: ['Cliquez sur l’icône <b>d’installation</b> à droite de la barre d’adresse.', 'Ou ouvrez le menu ' + DOTS + ' puis <b>« Installer WYKHT »</b>.', 'Confirmez avec <b>Installer</b>.'] };
  };

  var sheet = null;
  function css() {
    if (document.getElementById('wyk-pwa-css')) return;
    var s = document.createElement('style'); s.id = 'wyk-pwa-css';
    s.textContent = '.wpw{--b:rgba(255,255,255,.86);--i:#1d1d1f;--m:#6e6e73;--l:rgba(60,60,67,.14);--c:rgba(120,120,128,.12);font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,system-ui,sans-serif;-webkit-font-smoothing:antialiased}[data-theme=dark] .wpw{--b:rgba(34,34,38,.86);--i:#f5f5f7;--m:#a1a1a6;--l:rgba(255,255,255,.12);--c:rgba(255,255,255,.08)}' +
      '.wpw-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.42);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .3s}.wpw-ov.on{opacity:1}' +
      '.wpw-sh{overscroll-behavior:contain;width:min(480px,100%);background:var(--b);-webkit-backdrop-filter:blur(30px) saturate(1.8);backdrop-filter:blur(30px) saturate(1.8);color:var(--i);border-radius:30px 30px 0 0;padding:10px 22px calc(24px + env(safe-area-inset-bottom,0px));transform:translateY(40px);transition:transform .45s cubic-bezier(.22,1,.36,1);box-shadow:0 -20px 60px rgba(0,0,0,.25);max-height:92vh;overflow:auto}.wpw-ov.on .wpw-sh{transform:none}' +
      '@media(min-width:600px){.wpw-ov{align-items:center}.wpw-sh{border-radius:30px;padding-top:24px}.wpw-gr{display:none}}' +
      '.wpw-gr{display:block;width:38px;height:5px;border-radius:3px;background:var(--l);margin:0 auto 18px}' +
      '.wpw-hd{display:flex;align-items:center;gap:14px;margin-bottom:18px}.wpw-hd img{width:56px;height:56px;border-radius:14px;box-shadow:0 6px 18px rgba(0,0,0,.18);background:#fff}.wpw-hd h3{margin:0;font-size:19px;font-weight:700;letter-spacing:-.02em;line-height:1.2}.wpw-hd p{margin:3px 0 0;font-size:13px;color:var(--m)}' +
      '.wpw-sh ol{margin:0 0 14px;padding:0;list-style:none;counter-reset:s;border-radius:18px;background:var(--c);overflow:hidden}.wpw-sh li{counter-increment:s;display:flex;gap:13px;align-items:flex-start;padding:13px 15px;font-size:14.5px;line-height:1.45}.wpw-sh li+li{border-top:1px solid var(--l)}' +
      '.wpw-sh li:before{content:counter(s);flex:none;width:24px;height:24px;border-radius:50%;background:#e8192c;color:#fff;font-size:12.5px;font-weight:700;display:grid;place-items:center;margin-top:0}' +
      '.wpw-ok{margin:0 0 14px;padding:22px;border-radius:18px;background:rgba(52,199,89,.14);color:#1f9d48;text-align:center;font-size:16px;font-weight:700}' +
      '.wpw-nt{margin:0 2px 16px;font-size:12.5px;line-height:1.5;color:var(--m)}' +
      '.wpw-bt{display:flex;align-items:center;justify-content:center;width:100%;height:50px;border:0;border-radius:15px;background:#e8192c;color:#fff;font-weight:600;font-size:16px;line-height:1.2;font-family:inherit;cursor:pointer;transition:transform .15s}.wpw-bt:active{transform:scale(.98)}' +
      '.wpw-bn{position:fixed;z-index:2147482000;left:50%;bottom:calc(96px + env(safe-area-inset-bottom,0px));width:min(430px,calc(100% - 20px));transform:translate(-50%,30px) scale(.97);opacity:0;pointer-events:none;transition:.5s cubic-bezier(.22,1,.36,1);display:flex;align-items:center;gap:12px;padding:12px 12px 12px 12px;border-radius:24px;background:var(--b);-webkit-backdrop-filter:blur(28px) saturate(1.8);backdrop-filter:blur(28px) saturate(1.8);color:var(--i);border:1px solid var(--l);box-shadow:0 18px 50px rgba(0,0,0,.22)}.wpw-bn.on{transform:translate(-50%,0);opacity:1;pointer-events:auto}' +
      '@media(min-width:900px){.wpw-bn{bottom:24px;left:auto;right:24px;transform:translate(0,30px) scale(.97)}.wpw-bn.on{transform:none}}' +
      '.wpw-bn img{width:46px;height:46px;border-radius:12px;flex:none;box-shadow:0 4px 12px rgba(0,0,0,.16);background:#fff}.wpw-bn div{flex:1;min-width:0;font-size:12.5px;color:var(--m);line-height:1.35}.wpw-bn b{display:block;color:var(--i);font-size:14.5px;font-weight:700;letter-spacing:-.01em}' +
      '.wpw-bn .go{flex:none;height:36px;padding:0 17px;border:0;border-radius:18px;background:#e8192c;color:#fff;font-weight:600;font-size:13.5px;line-height:1.2;font-family:inherit;cursor:pointer}.wpw-bn .x{flex:none;width:28px;height:28px;border:0;border-radius:50%;background:var(--c);color:var(--m);font-size:17px;line-height:1;cursor:pointer}' +
      '.wpw-up{position:fixed;z-index:2147482000;left:50%;bottom:calc(96px + env(safe-area-inset-bottom,0px));transform:translate(-50%,20px);opacity:0;pointer-events:none;transition:.4s;display:flex;align-items:center;gap:12px;padding:10px 10px 10px 18px;border-radius:30px;background:var(--b);-webkit-backdrop-filter:blur(28px) saturate(1.8);backdrop-filter:blur(28px) saturate(1.8);color:var(--i);border:1px solid var(--l);box-shadow:0 14px 40px rgba(0,0,0,.22);font-size:13.5px;font-weight:600;white-space:nowrap}.wpw-up.on{transform:translate(-50%,0);opacity:1;pointer-events:auto}' +
      '.wpw-up button{height:34px;padding:0 15px;border:0;border-radius:17px;background:#e8192c;color:#fff;font-weight:600;font-size:13px;line-height:1.2;font-family:inherit;cursor:pointer}.wpw-up .x{width:30px;padding:0;background:var(--c);color:var(--m);font-size:17px}' +
      '@media(prefers-reduced-motion:reduce){.wpw-ov,.wpw-sh,.wpw-bn,.wpw-up{transition:none}}';
    document.head.appendChild(s);
  }
  App.showGuide = function () {
    css(); if (sheet) return;
    var onInst = function () { if (!sheet) return; var b = sheet.querySelector('.wpw-bt'); sheet.querySelector('ol').outerHTML = '<div class="wpw-ok">✓ WYKHT est installée</div>'; if (b) b.textContent = 'Terminé'; };
    window.addEventListener('appinstalled', onInst, { once: true });
    var g = App.guideSteps();
    sheet = document.createElement('div'); sheet.className = 'wpw wpw-ov'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
    sheet.innerHTML = '<div class="wpw-sh"><i class="wpw-gr"></i><div class="wpw-hd"><img src="/favicon-192.png" alt=""><div><h3>' + g.title + '</h3><p>WYKHT · Boutique en ligne</p></div></div><ol>' + g.steps.map(function (x) { return '<li><span>' + x + '</span></li>'; }).join('') + '</ol>' + (g.note ? '<p class="wpw-nt">' + g.note + '</p>' : '') + '<button class="wpw-bt" type="button">J’ai compris</button></div>';
    function close() { if (!sheet) return; var s = sheet; sheet = null; document.removeEventListener('keydown', esc); document.documentElement.style.overflow = ''; s.classList.remove('on'); setTimeout(function () { s.remove(); }, 300); }
    function esc(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', esc); document.documentElement.style.overflow = 'hidden';
    sheet.addEventListener('click', function (e) { if (e.target === sheet || e.target.className === 'wpw-bt') close(); });
    document.body.appendChild(sheet); requestAnimationFrame(function () { sheet.classList.add('on'); });
  };
  /* Lance la vraie invite d'installation quand le navigateur la fournit ; sinon affiche le guide adapté. */
  App.install = function () {
    if (standalone()) return Promise.resolve('installed');
    function go() {
      var d = deferred; deferred = null; window.__wykBIP = null;
      return d.prompt().then(function () { return d.userChoice; }).then(function (c) { if (c && c.outcome === 'accepted') { justInstalled = true; } emit(); return c && c.outcome; }).catch(function () { emit(); return 'error'; });
    }
    if (deferred) return go();
    /* le navigateur peut proposer l'installation directe quelques instants après le chargement : on l'attend brièvement */
    return new Promise(function (res) {
      var done = false, t = setTimeout(function () { if (done) return; done = true; App.showGuide(); res('guide'); }, 2200);
      bipWait.push(function () { if (done) return; done = true; clearTimeout(t); go().then(res); });
    });
  };
  /* ---------- bandeau discret sur la boutique ---------- */
  var banner = null, NOSHOW = /^\/(commande|payment|paiement|compte|command-|manager|employe|profil|offline|404)/i;
  /* une seule suggestion par période de la journée (matin / après-midi / soir) : revenir plus tard dans la journée la reproposera */
  function slotId() { var d = new Date(), h = d.getHours(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() + (h >= 5 && h < 12 ? 'm' : h >= 12 && h < 18 ? 'a' : 's'); }
  function hideBanner() { if (banner) { var b = banner; banner = null; b.classList.remove('on'); setTimeout(function () { b.remove(); }, 450); } }
  function maybeBanner() {
    if (banner || NOSHOW.test(location.pathname)) return;
    var s = App.state(); if (s.installedBefore || !(s.canPrompt || s.canGuide)) return;
    var sl = slotId(); try { if (LS.getItem('wyk-pwa-slot') === sl) return; LS.setItem('wyk-pwa-slot', sl); } catch (e) {}
    css(); banner = document.createElement('div'); banner.className = 'wpw wpw-bn'; banner.setAttribute('role', 'complementary');
    banner.innerHTML = '<img src="/favicon-192.png" alt=""><div><b>Installer WYKHT</b>Accès rapide, comme une vraie application.</div><button class="go" type="button">' + (s.canPrompt ? 'Installer' : 'Comment ?') + '</button><button class="x" type="button" aria-label="Fermer">×</button>';
    banner.querySelector('.go').onclick = function () { hideBanner(); App.install(); };
    banner.querySelector('.x').onclick = function () { hideBanner(); };
    document.body.appendChild(banner); setTimeout(function () { if (banner) banner.classList.add('on'); }, 30);
  }
  try { if (!sessionStorage.getItem('wyk-pwa-seen')) { sessionStorage.setItem('wyk-pwa-seen', '1'); LS.setItem('wyk-pwa-visits', String((+LS.getItem('wyk-pwa-visits') || 0) + 1)); } } catch (e) {}
  window.addEventListener('load', function () { setTimeout(maybeBanner, 7000); });
  App.on(function () { if (banner && App.state().installedBefore) hideBanner(); });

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
  App.notifEnabled = function () { return App.notifSupported() && Notification.permission === 'granted' && LS.getItem('wyk-notif') !== '0'; };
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

  /* ---------- hors connexion : indicateur, dernière synchronisation, gestion du stockage ---------- */
  function hhmm(t) { try { return new Date(+t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }
  App.lastSync = function () { var t = LS.getItem('wyk-last-sync'); return t ? +t : 0; };
  var offBar = null, syncWait = null;
  function offStyle() {
    if (document.getElementById('wpw-off-css')) return;
    var s = document.createElement('style'); s.id = 'wpw-off-css';
    s.textContent = '.wpw-off{position:fixed;z-index:2147482500;left:50%;top:calc(10px + env(safe-area-inset-top,0px));transform:translate(-50%,-24px) scale(.82);opacity:0;display:flex;align-items:center;gap:8px;padding:8px 15px 8px 11px;border-radius:999px;background:rgba(28,28,30,.78);-webkit-backdrop-filter:saturate(1.8) blur(18px);backdrop-filter:saturate(1.8) blur(18px);color:#fff;font:600 13px/1 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;letter-spacing:-.01em;box-shadow:0 8px 28px rgba(0,0,0,.28),inset 0 0 0 .5px rgba(255,255,255,.14);transition:transform .5s cubic-bezier(.32,1.3,.4,1),opacity .3s;pointer-events:none;white-space:nowrap}'
      + '.wpw-off.on{transform:translate(-50%,0) scale(1);opacity:1}.wpw-off svg{width:16px;height:16px;flex:none;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
      + '.wpw-off.ok svg{stroke:#30d158}.wpw-off:not(.ok) svg{stroke:#ff9f0a}@media(prefers-reduced-motion:reduce){.wpw-off{transition:opacity .2s}}';
    document.head.appendChild(s);
  }
  var offT = null;
  function showOff(ok) {
    offStyle();
    if (!offBar) { offBar = document.createElement('div'); offBar.setAttribute('role', 'status'); offBar.setAttribute('aria-live', 'polite'); document.body.appendChild(offBar); }
    offBar.className = 'wpw-off' + (ok ? ' ok' : '');
    offBar.innerHTML = ok ? '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Connexion rétablie' : '<svg viewBox="0 0 24 24"><path d="M2 8.8a15 15 0 0 1 4-2.6M22 8.8a15 15 0 0 0-9-3.7M5 12.9a10 10 0 0 1 2.9-1.8M19 12.9a10 10 0 0 0-3.1-1.9M8.5 16.4a5 5 0 0 1 7 0M12 20h.01M3 3l18 18"/></svg>Hors connexion';
    clearTimeout(offT);
    requestAnimationFrame(function () { requestAnimationFrame(function () { offBar.classList.add('on'); }); });
    offT = setTimeout(hideOff, ok ? 2600 : 3800);
  }
  function hideOff() { if (offBar) offBar.classList.remove('on'); }
  window.addEventListener('offline', function () { showOff(false); emit(); });
  window.addEventListener('online', function () { App.refreshData().then(function () { showOff(true); emit(); }); });
  if (navigator.onLine === false) window.addEventListener('load', function () { showOff(false); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.type === 'SYNC') { LS.setItem('wyk-last-sync', String(d.t || Date.now())); if (syncWait) { syncWait('ok'); syncWait = null; } emit(); }
    if (d.type === 'SYNC_FAIL' && syncWait) { syncWait('fail'); syncWait = null; }
    if (d.type === 'CLEARED') emit();
  });
  function toSW(msg) { var c = navigator.serviceWorker && navigator.serviceWorker.controller; if (c) { c.postMessage(msg); return true; } return false; }
  App.refreshData = function () {
    return new Promise(function (res) {
      if (!navigator.onLine || !toSW({ type: 'REFRESH_DATA' })) return res('fail');
      syncWait = res; setTimeout(function () { if (syncWait) { syncWait('fail'); syncWait = null; } }, 12000);
    });
  };
  App.clearCache = function () { return new Promise(function (res) { if (!toSW({ type: 'CLEAR_CACHES' })) return res(false); setTimeout(function () { res(true); }, 600); }); };
  App.storageInfo = function () {
    if (!navigator.storage || !navigator.storage.estimate) return Promise.resolve(null);
    return navigator.storage.estimate().then(function (r) { return { usage: r.usage || 0, quota: r.quota || 0 }; }).catch(function () { return null; });
  };
  var _st = App.state; App.state = function () { var o = _st(); o.online = navigator.onLine !== false; o.lastSync = App.lastSync(); return o; };

  /* ---------- Web Push (application fermée) : actif dès qu'une clé VAPID est renseignée ---------- */
  /* window.WYK_VAPID = 'clé publique' (à définir dans /pwa-config.js ou dans la page) */
  function b64(u) { var p = '='.repeat((4 - u.length % 4) % 4), s = (u + p).replace(/-/g, '+').replace(/_/g, '/'), r = atob(s), o = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
  function getDb() { return (window.WYK && window.WYK.ensureDb) ? window.WYK.ensureDb() : Promise.resolve(null); }
  App.pushSupported = function () { return !!(window.WYK_VAPID && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window); };
  App.syncPush = function (on) {
    if (!App.pushSupported() || !App.reg) return Promise.resolve('unsupported');
    return App.reg.pushManager.getSubscription().then(function (sub) {
      if (!on) { return sub ? getDb().then(function (db) { return db && db.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); }).then(function () { return sub.unsubscribe(); }).then(function () { return 'off'; }) : 'off'; }
      return (sub || App.reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(window.WYK_VAPID) })).then(function (s) {
        var j = s.toJSON(); return getDb().then(function (db) { if (!db) return 'nodb'; return db.auth.getSession().then(function (r) { var u = r && r.data && r.data.session && r.data.session.user; if (!u) return 'nouser';
          return db.from('push_subscriptions').upsert({ user_id: u.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_agent: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' }).then(function () { return 'on'; }); }); });
      });
    }).catch(function () { return 'error'; });
  };
  
  /* ---------- demande d'autorisation (feuille style iOS) + aide si bloqué ---------- */
  App.notifState = function () {
    if (!App.notifSupported()) return App.platform === 'ios' && !App.state().installed ? 'needinstall' : 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    if (Notification.permission === 'default') return 'default';
    return LS.getItem('wyk-notif') === '0' ? 'off' : 'on';
  };
  function sheetCss() {
    if (document.getElementById('wyk-ns-css')) return;
    var s = document.createElement('style'); s.id = 'wyk-ns-css';
    s.textContent = '.wns-b{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .25s;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}.wns-b.on{opacity:1}'
      + '.wns{width:100%;max-width:460px;background:#fff;color:#111;border-radius:26px 26px 0 0;padding:26px 22px calc(22px + env(safe-area-inset-bottom));transform:translateY(40px);transition:transform .3s cubic-bezier(.2,.8,.2,1);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;text-align:center}.wns-b.on .wns{transform:none}'
      + '@media(min-width:600px){.wns-b{align-items:center}.wns{border-radius:26px}}'
      + '.wns .ic{width:64px;height:64px;border-radius:16px;margin:0 auto 14px;background:#111 url(/favicon-192.png) center/cover;position:relative;box-shadow:0 6px 18px rgba(0,0,0,.2)}.wns .ic i{position:absolute;right:-6px;top:-6px;min-width:22px;height:22px;border-radius:11px;background:#e11d2e;color:#fff;font:700 12px/22px sans-serif;border:2px solid #fff}'
      + '.wns h3{margin:0 0 8px;font-size:20px;font-weight:700;letter-spacing:-.01em}.wns p{margin:0 0 18px;font-size:14.5px;line-height:1.45;color:#555}.wns ul{list-style:none;margin:0 0 18px;padding:0;text-align:left;font-size:14px;color:#333}.wns li{padding:7px 0 7px 26px;position:relative}.wns li:before{content:"";position:absolute;left:4px;top:11px;width:8px;height:8px;border-radius:50%;background:#e11d2e}'
      + '.wns button{display:block;width:100%;border:0;border-radius:14px;padding:14px;font-weight:600;font-size:16px;line-height:1.2;font-family:inherit;cursor:pointer}.wns .go{background:#111;color:#fff}.wns .no{background:transparent;color:#777;margin-top:6px;font-weight:500;font-size:14.5px}'
      + '.wns ol{text-align:left;margin:0 0 16px;padding-left:20px;font-size:14px;line-height:1.5;color:#333}'
      + '[data-theme=dark] .wns{background:#1c1c1e;color:#f2f2f2}[data-theme=dark] .wns p,[data-theme=dark] .wns ul,[data-theme=dark] .wns ol{color:#c7c7cc}[data-theme=dark] .wns .go{background:#fff;color:#111}[data-theme=dark] .wns .ic i{border-color:#1c1c1e}';
    document.head.appendChild(s);
  }
  function wnSheet(html, onGo) {
    sheetCss();
    var old = document.querySelector('.wns-b'); if (old) old.remove();
    var b = document.createElement('div'); b.className = 'wns-b'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true');
    b.innerHTML = '<div class="wns">' + html + '</div>';
    function close() { b.classList.remove('on'); setTimeout(function () { b.remove(); }, 260); }
    b.addEventListener('click', function (e) { if (e.target === b) close(); });
    b.querySelector('.no').addEventListener('click', close);
    b.querySelector('.go').addEventListener('click', function () { close(); if (onGo) onGo(); });
    document.body.appendChild(b); requestAnimationFrame(function () { b.classList.add('on'); });
    return b;
  }
  App.notifHelp = function () {
    var p = App.platform, br = App.browser || 'other', steps;
    if (p === 'ios') steps = '<li>Ouvrez <b>Réglages</b> de l’iPhone</li><li>Touchez <b>Notifications</b>, puis <b>WYKHT</b></li><li>Activez <b>Autoriser les notifications</b></li>';
    else if (p === 'android') steps = '<li>Touchez l’icône 🔒 (ou ⋮ puis <b>Infos</b>) à côté de l’adresse</li><li>Ouvrez <b>Autorisations</b> ou <b>Paramètres du site</b></li><li>Passez <b>Notifications</b> sur <b>Autoriser</b></li><li>Revenez sur WYKHT</li>';
    else if (br === 'firefox') steps = '<li>Cliquez sur le cadenas à gauche de l’adresse</li><li>Dans <b>Autorisations</b>, retirez le blocage de <b>Notifications</b></li><li>Rechargez la page</li>';
    else if (br === 'safari') steps = '<li>Menu <b>Safari › Réglages › Sites web › Notifications</b></li><li>Choisissez <b>Autoriser</b> pour wykht.com</li>';
    else steps = '<li>Cliquez sur le cadenas (ou ⓘ) à gauche de l’adresse</li><li>Mettez <b>Notifications</b> sur <b>Autoriser</b></li><li>Rechargez la page</li>';
    wnSheet('<h3>Notifications bloquées</h3><p>Votre navigateur bloque les alertes de WYKHT. Pour les réactiver :</p><ol>' + steps + '</ol><button class="go">Compris</button><button class="no" style="display:none">.</button>');
  };
  App.askNotifs = function (done) {
    var st = App.notifState();
    if (st === 'denied') { App.notifHelp(); return; }
    if (st === 'needinstall') { wnSheet('<h3>Installez WYKHT d’abord</h3><p>Sur iPhone, les notifications fonctionnent une fois WYKHT ajouté à l’écran d’accueil (Partager › Sur l’écran d’accueil), puis ouvert depuis son icône.</p><button class="go">Voir comment</button><button class="no">Plus tard</button>', function () { App.install(); }); return; }
    if (st !== 'default' && st !== 'off') return;
    wnSheet('<div class="ic"><i>1</i></div><h3>Restez informé, comme dans une vraie appli</h3><p>Recevez une alerte sur votre téléphone, même quand WYKHT est fermé :</p><ul><li>Votre commande est validée ou en route</li><li>L’équipe WYK vous répond (vous pouvez répondre depuis la notification)</li><li>Les actualités et offres importantes</li></ul><button class="go">Activer les notifications</button><button class="no">Pas maintenant</button>',
      function () { App.setNotif(true).then(function (r) { try { LS.setItem('wyk-ask-at', String(Date.now())); } catch (e) {} if (r === 'denied') App.notifHelp(); if (done) done(r); }); });
    try { LS.setItem('wyk-ask-at', String(Date.now())); } catch (e) {}
  };
  /* au lancement : synchronise l'abonnement, ou propose l'autorisation à un client connecté */
  function autoNotif() {
    if (!App.notifSupported()) return;
    getDb().then(function (db) { if (!db) return; return db.auth.getSession().then(function (r) {
      var u = r && r.data && r.data.session; if (!u) return;
      var st = App.notifState();
      if (st === 'on') App.syncPush(true);
      else if (st === 'default') { var last = +LS.getItem('wyk-ask-at') || 0; if (Date.now() - last > 3 * 864e5 && !/\/(paiement|payment|checkout)/.test(location.pathname)) setTimeout(function () { if (document.visibilityState === 'visible' && !document.querySelector('.wns-b')) App.askNotifs(); }, 3500); }
    }); }).catch(function () {});
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.type === 'RESYNC_PUSH') App.syncPush(true); });
  if (document.readyState === 'complete') setTimeout(autoNotif, 1200); else window.addEventListener('load', function () { setTimeout(autoNotif, 1200); });
  /* synchronisation périodique du catalogue en arrière-plan (Chrome / Edge, appli installée) */
  navigator.serviceWorker && navigator.serviceWorker.ready.then(function (r) { if (r.periodicSync) r.periodicSync.register('wyk-refresh', { minInterval: 12 * 3600 * 1000 }).catch(function () {}); }).catch(function () {});
  var _sn = App.setNotif; App.setNotif = function (on) { return _sn(on).then(function (r) { if (r === 'on') App.syncPush(true); else if (r === 'off') App.syncPush(false); return r; }); };

  /* ---------- compatibilité (affichée dans Mon compte > Application) ---------- */
  var BNAME = { chrome: 'Chrome', edge: 'Edge', opera: 'Opera', samsung: 'Samsung Internet', firefox: 'Firefox', safari: 'Safari', other: 'Navigateur' };
  var PNAME = { ios: 'iPhone / iPad', android: 'Android', desktop: 'ordinateur' };
  App.compat = function () {
    var st = App.state(), sw = 'serviceWorker' in navigator, ctl = sw && !!navigator.serviceWorker.controller;
    var inst = st.installed ? ['ok', 'Application déjà ouverte en mode installé'] : st.canPrompt ? ['ok', 'Installation directe disponible'] : st.canGuide ? ['mid', 'Via le menu de votre navigateur'] : ['no', 'Non prise en charge par ce navigateur'];
    var notif = !App.notifSupported() ? ['no', 'Non prises en charge'] : (App.platform === 'ios' && !st.installed) ? ['mid', 'Ajoutez d’abord WYKHT à l’écran d’accueil'] : App.pushSupported() ? ['ok', 'Alertes, même application fermée'] : ['mid', 'Alertes quand l’application est ouverte'];
    return [
      ['Navigateur', BNAME[browser] + ' · ' + PNAME[App.platform], 'ok'],
      ['Connexion sécurisée', location.protocol === 'https:' || location.hostname === 'localhost' ? 'HTTPS actif' : 'HTTPS requis', location.protocol === 'https:' || location.hostname === 'localhost' ? 'ok' : 'no'],
      ['Installation'].concat([inst[1], inst[0]]),
      ['Mode hors connexion', !sw ? 'Non pris en charge' : ctl ? 'Prêt' : 'En préparation (rechargez la page)', !sw ? 'no' : ctl ? 'ok' : 'mid'],
      ['Notifications'].concat([notif[1], notif[0]])
    ];
  };

  /* ---------- bannière de notification dans le site (style iOS) ---------- */
  var ibQ = [], ibOn = false, ibIds = {};
  function ibCss() {
    if (document.getElementById('wpw-ib-css')) return;
    var s = document.createElement('style'); s.id = 'wpw-ib-css';
    s.textContent = '.wpw-ib{position:fixed;z-index:2147483200;left:50%;top:calc(10px + env(safe-area-inset-top,0px));width:min(420px,calc(100% - 20px));transform:translate(-50%,-150%);transition:transform .55s cubic-bezier(.22,1,.36,1);display:grid;grid-template-columns:40px minmax(0,1fr);gap:0 12px;align-items:start;padding:13px 14px;border-radius:24px;background:rgba(250,250,252,.82);-webkit-backdrop-filter:blur(30px) saturate(1.8);backdrop-filter:blur(30px) saturate(1.8);color:#1d1d1f;border:1px solid rgba(60,60,67,.12);box-shadow:0 22px 60px -16px rgba(0,0,0,.4);font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,system-ui,sans-serif;cursor:pointer;touch-action:none;-webkit-tap-highlight-color:transparent}' +
      '[data-theme=dark] .wpw-ib{background:rgba(44,44,46,.84);color:#f5f5f7;border-color:rgba(255,255,255,.12)}' +
      '.wpw-ib.on{transform:translate(-50%,0)}.wpw-ib img{grid-row:1/4;width:40px;height:40px;border-radius:10px;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.18)}' +
      '.wpw-ib .h{display:flex;justify-content:space-between;gap:8px;font-size:12px;font-weight:600;letter-spacing:.01em;text-transform:uppercase;opacity:.55}' +
      '.wpw-ib b{display:block;margin-top:2px;font-size:15px;font-weight:600;letter-spacing:-.01em;line-height:1.3}' +
      '.wpw-ib p{margin:2px 0 0;font-size:14px;line-height:1.35;opacity:.8;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
      '.wpw-ib .rp{grid-column:2;justify-self:start;margin-top:9px;height:30px;padding:0 14px;border:0;border-radius:15px;background:#e8192c;color:#fff;font-weight:600;font-size:13px;line-height:1.2;font-family:inherit;cursor:pointer}' +
      '@media(prefers-reduced-motion:reduce){.wpw-ib{transition:none}}';
    document.head.appendChild(s);
  }
  function ibShow(n) {
    if (!n || (n.id && ibIds[n.id])) return; if (n.id) ibIds[n.id] = 1;
    if (/^\/notifications/.test(location.pathname)) return;
    if (n.kind === 'message' && /^\/support/.test(location.pathname)) return;
    ibQ.push(n); ibNext();
  }
  function ibNext() {
    if (ibOn || !ibQ.length || document.visibilityState !== 'visible') return;
    var n = ibQ.shift(); ibOn = true; ibCss();
    var el = document.createElement('div'); el.className = 'wpw-ib'; el.setAttribute('role', 'status');
    var msg = n.kind === 'message';
    el.innerHTML = '<img src="/favicon-192.png" alt=""><div class="h"><span>WYKHT</span><span>maintenant</span></div><div><b></b><p></p></div>' + (msg ? '<button class="rp" type="button">Répondre</button>' : '');
    el.querySelector('b').textContent = n.title || 'WYKHT'; el.querySelector('p').textContent = n.body || '';
    document.body.appendChild(el); requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('on'); }); });
    var tm = setTimeout(close, 5800);
    function close() { clearTimeout(tm); el.classList.remove('on'); setTimeout(function () { el.remove(); ibOn = false; ibNext(); }, 520); }
    function go(u) { close(); try { if (n.id) getDb().then(function (db) { db && db.from('notifications').update({ read: true }).eq('id', n.id).then(function () { if (window.WYK && WYK.notifRefresh) WYK.notifRefresh(); }); }); } catch (e) {} location.href = u; }
    el.addEventListener('click', function (e) { if (e.target.closest('.rp')) { go('/support?reply=1'); return; } go((n.url && /^(\/(?!\/)|https:\/\/)/.test(n.url)) ? n.url : '/notifications'); });
    var y0 = null; el.addEventListener('touchstart', function (e) { y0 = e.touches[0].clientY; clearTimeout(tm); }, { passive: true });
    el.addEventListener('touchmove', function (e) { if (y0 === null) return; var d = Math.min(0, e.touches[0].clientY - y0); el.style.transform = 'translate(-50%,' + d + 'px)'; }, { passive: true });
    el.addEventListener('touchend', function (e) { if (y0 === null) return; var d = e.changedTouches[0].clientY - y0; y0 = null; el.style.transform = ''; if (d < -30) close(); else tm = setTimeout(close, 3000); });
  }
  function ibStart() {
    if (!window.WYK || !WYK.ensureDb) return;
    WYK.ensureDb().then(function (db) {
      if (!db) return;
      db.auth.getSession().then(function (r) {
        var u = r && r.data && r.data.session && r.data.session.user; if (!u) return;
        var key = 'wyk-ib-' + u.id, since = +LS.getItem(key) || (Date.now() - 2 * 864e5);
        db.from('notifications').select('id,kind,stage,title,body,url,created_at').eq('user_id', u.id).eq('read', false).gt('created_at', new Date(since).toISOString()).order('created_at', { ascending: true }).limit(3).then(function (res) {
          LS.setItem(key, String(Date.now()));
          ((res && res.data) || []).forEach(ibShow);
        });
        try { db.channel('wyk-ib-' + u.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + u.id }, function (p) { LS.setItem(key, String(Date.now())); ibShow(p.new); }).subscribe(); } catch (e) {}
      });
    }).catch(function () {});
  }
  window.addEventListener('load', function () { setTimeout(ibStart, 1200); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.type === 'PUSH') ibShow(e.data.n); });
  document.addEventListener('visibilitychange', ibNext);
})();
