/* WYKHT — Service Worker. Version : changez VERSION pour forcer une mise à jour chez tous les clients.
   Règles de sécurité : aucune donnée personnelle n'est mise en cache. Compte, commande, paiement, admin
   et toutes les requêtes API (Supabase) passent toujours par le réseau. */
const VERSION = '1.6.2';
const STATIC = 'wyk-static-' + VERSION;
const PAGES = 'wyk-pages-' + VERSION;
const IMAGES = 'wyk-images-v1';
const DATA = 'wyk-data-v1';
const KEEP = [STATIC, PAGES, IMAGES, DATA];
const PRECACHE = [
  '/offline.html', '/manifest.webmanifest', '/favicon-192.png', '/favicon-512.png', '/apple-touch-icon.png',
  '/assets/brand/wyk-logo-secondaire-transparent.png', '/assets/brand/wyk-logo-secondaire-dark-transparent.png', '/assets/brand/wyk-logo.png'
];
/* Pages privées ou sensibles : toujours le réseau, jamais le cache. */
const PRIVATE = /^\/(compte|commande|panier|profil|notifications|support|admin|command-[a-z0-9-]+|manager|employe|payment)(\/|$|\.html)/i;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(STATIC).then(c => Promise.all(PRECACHE.map(u => c.add(u).catch(() => {})))));
  /* pas de skipWaiting automatique : la page propose « Actualiser » pour ne pas casser une commande en cours */
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith('wyk-') && !KEEP.includes(n)).map(n => caches.delete(n)));
    if (self.registration.navigationPreload) { try { await self.registration.navigationPreload.enable(); } catch (_) {} }
    await self.clients.claim();
  })());
});

/* Données publiques du catalogue (produits, catégories) : réseau d'abord, copie locale si hors connexion. */
const DATA_RX = /\/storage\/v1\/object\/public\/public-data\/[^/]+\.json$/;
async function tellClients(msg) { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(msg); }
async function dataFirst(req) {
  const c = await caches.open(DATA);
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 7000);
    const net = await fetch(req, { signal: ctl.signal }); clearTimeout(t);
    if (net && net.ok) { await c.put(req.url, net.clone()); tellClients({ type: 'SYNC', t: Date.now() }); return net; }
    throw 0;
  } catch (_) {
    const hit = await c.match(req.url);
    if (hit) { tellClients({ type: 'OFFLINE_DATA' }); return hit; }
    return Response.error();
  }
}
async function refreshData() {
  const c = await caches.open(DATA); let ok = false;
  for (const k of await c.keys()) { try { const r = await fetch(k.url, { cache: 'reload' }); if (r && r.ok) { await c.put(k.url, r); ok = true; } } catch (_) {} }
  tellClients({ type: ok ? 'SYNC' : 'SYNC_FAIL', t: Date.now() });
}

self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'REFRESH_DATA') e.waitUntil(refreshData());
  if (d.type === 'CLEAR_CACHES') e.waitUntil((async () => { for (const n of [PAGES, IMAGES, DATA]) await caches.delete(n); tellClients({ type: 'CLEARED' }); })());
  if (d.type === 'SKIP_WAITING') self.skipWaiting();
  if (d.type === 'GET_VERSION' && e.source) e.source.postMessage({ type: 'VERSION', version: VERSION });
});

async function trim(name, max) {
  const c = await caches.open(name), keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

function offlinePage() { return caches.match('/offline.html').then(r => r || new Response('Hors connexion', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })); }

async function navigate(e) {
  const req = e.request, url = new URL(req.url);
  if (PRIVATE.test(url.pathname)) {
    try { return (await e.preloadResponse) || await fetch(req); } catch (_) { return offlinePage(); }
  }
  try {
    const net = (await e.preloadResponse) || await fetch(req);
    if (net && net.ok && net.type === 'basic') { const copy = net.clone(); caches.open(PAGES).then(c => c.put(req, copy)).then(() => trim(PAGES, 60)).catch(() => {}); }
    return net;
  } catch (_) {
    return (await caches.match(req, { ignoreSearch: true })) || offlinePage();
  }
}

async function swr(req, cacheName, max) {
  const c = await caches.open(cacheName), hit = await c.match(req);
  const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) { c.put(req, r.clone()).then(() => max && trim(cacheName, max)).catch(() => {}); } return r; }).catch(() => null);
  return hit || (await net) || Response.error();
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') { e.respondWith(navigate(e)); return; }
  if (url.origin !== location.origin) {
    /* uniquement les photos publiques de produits ; tout le reste (API, auth, paiement) n'est jamais intercepté */
    if (DATA_RX.test(url.pathname)) { e.respondWith(dataFirst(req)); return; }
    if (req.destination === 'image' && /\/storage\/v1\/object\/public\//.test(url.pathname)) e.respondWith(swr(req, IMAGES, 150));
    return;
  }
  if (url.pathname === '/sw.js' || PRIVATE.test(url.pathname)) return;
  if (/^\/(assets|og)\//.test(url.pathname) || /\.(png|jpe?g|webp|gif|svg|ico|woff2?|css|js|webmanifest)$/i.test(url.pathname)) {
    e.respondWith(swr(req, STATIC, 120));
  }
});

/* Notifications Push (application fermée) : envoyées par la fonction send-push de Supabase */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // application ouverte et visible : la bannière du site s'en charge, pas de doublon système
    if (wins.some(c => c.visibilityState === 'visible')) { wins.forEach(c => c.postMessage({ type: 'PUSH', n: d })); return; }
    const isMsg = d.kind === 'message', isOrd = d.kind === 'order';
    await self.registration.showNotification(d.title || 'WYKHT', {
      body: d.body || '', icon: '/favicon-192.png', badge: '/favicon-192.png',
      tag: d.tag || 'wyk', renotify: true, timestamp: Date.now(), vibrate: [120, 60, 120],
      actions: isMsg ? [{ action: 'reply', type: 'text', title: 'Répondre', placeholder: 'Votre réponse…' }] : isOrd ? [{ action: 'open', title: 'Suivre ma commande' }] : [],
      data: { url: isMsg ? '/support' : (d.url || '/notifications'), kind: d.kind || 'info', id: d.id || null, rt: d.rt || null, ru: d.ru || null }
    });
    if (self.navigator && navigator.setAppBadge) { try { navigator.setAppBadge(1); } catch (_) {} }
  })());
});

/* Clic sur une notification : ouvre la bonne page de l'application */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const dd = e.notification.data || {};
  let target = dd.url || '/compte';
  // réponse écrite directement depuis la notification (navigateurs qui la prennent en charge)
  if (e.action === 'reply' && typeof e.reply === 'string' && e.reply.trim() && dd.rt && dd.ru) {
    e.waitUntil((async () => {
      let ok = false;
      try { const r = await fetch(dd.ru, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: dd.rt, text: e.reply.trim().slice(0, 500) }) }); ok = r.ok; } catch (_) {}
      await self.registration.showNotification(ok ? 'Réponse envoyée' : 'Réponse non envoyée', {
        body: ok ? 'L’équipe WYK a reçu votre message.' : 'Touchez pour réessayer dans l’application.',
        icon: '/favicon-192.png', badge: '/favicon-192.png', tag: 'wyk-reply', data: { url: '/support?reply=1' }
      });
    })());
    return;
  }
  if (e.action === 'reply') target = '/support?reply=1';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { c.navigate(target).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(target);
  }));
});

/* abonnement push renouvelé par le navigateur : on le recrée et on demande au site de le réenregistrer */
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil((async () => {
    try { if (e.oldSubscription) await self.registration.pushManager.subscribe(e.oldSubscription.options); } catch (_) {}
    for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage({ type: 'RESYNC_PUSH' });
  })());
});

/* synchronisation périodique en arrière-plan (Chrome, appli installée) */
self.addEventListener('periodicsync', e => { if (e.tag === 'wyk-refresh') e.waitUntil(refreshData()); });

