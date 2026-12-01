/* WYKHT — Service Worker. Version : changez VERSION pour forcer une mise à jour chez tous les clients.
   Règles de sécurité : aucune donnée personnelle n'est mise en cache. Compte, commande, paiement, admin
   et toutes les requêtes API (Supabase) passent toujours par le réseau. */
const VERSION = '1.1.0';
const STATIC = 'wyk-static-' + VERSION;
const PAGES = 'wyk-pages-' + VERSION;
const IMAGES = 'wyk-images-v1';
const KEEP = [STATIC, PAGES, IMAGES];
const PRECACHE = [
  '/offline.html', '/manifest.webmanifest', '/favicon-192.png', '/favicon-512.png', '/apple-touch-icon.png',
  '/assets/brand/wyk-logo-secondaire-transparent.png', '/assets/brand/wyk-logo-secondaire-dark-transparent.png', '/assets/brand/wyk-logo.png'
];
/* Pages privées ou sensibles : toujours le réseau, jamais le cache. */
const PRIVATE = /^\/(compte|commande|panier|profil|notifications|support|admin|manager|employe|payment)(\/|$|\.html)/i;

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

self.addEventListener('message', e => {
  const d = e.data || {};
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
    if (net && net.ok && net.type === 'basic') { const copy = net.clone(); caches.open(PAGES).then(c => c.put(req, copy)).then(() => trim(PAGES, 40)).catch(() => {}); }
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
    if (req.destination === 'image' && /\/storage\/v1\/object\/public\//.test(url.pathname)) e.respondWith(swr(req, IMAGES, 150));
    return;
  }
  if (url.pathname === '/sw.js' || PRIVATE.test(url.pathname)) return;
  if (/^\/(assets|og)\//.test(url.pathname) || /\.(png|jpe?g|webp|gif|svg|ico|woff2?|css|js|webmanifest)$/i.test(url.pathname)) {
    e.respondWith(swr(req, STATIC, 120));
  }
});

/* Clic sur une notification : ouvre la bonne page de l'application */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || '/compte';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { c.navigate(target).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(target);
  }));
});
