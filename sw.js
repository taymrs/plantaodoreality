/**
 * Plantão Reality · Service Worker Oficial (sw.js)
 * - Estratégia NETWORK-FIRST obrigatória para HTML e JSON de parciais (/data/parciais.json, /api/*)
 *   garantindo que o usuário NUNCA receba parcial velha em cache!
 * - Stale-While-Revalidate apenas para estáticos visuais (CSS, JS, ícones PNG/JPG).
 */

const CACHE_STATIC = 'plantao-reality-static-v12';
const CACHE_DATA = 'plantao-reality-live-v12';

const PRECACHE_ASSETS = [
  '/styles.css',
  '/tab-blinker.js',
  '/pwa-install.js',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/logo-termometro-27.jpg',
  '/manifest.webmanifest'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_STATIC).then((cache) => cache.addAll(PRECACHE_ASSETS).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_STATIC && k !== CACHE_DATA)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Nunca interceptar anúncios Google AdSense, Analytics ou links externos de afiliado
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;
  const isHtmlNav =
    req.mode === 'navigate' ||
    path.endsWith('/') ||
    path.endsWith('.html') ||
    !path.includes('.');

  const isLiveJson =
    path.includes('/data/parciais.json') ||
    path.includes('/data/achadinhos.json') ||
    path.startsWith('/api/') ||
    path.endsWith('.json');

  // 1. NETWORK-FIRST estrito (no-store) para HTML e Parciais Ao Vivo
  if (isHtmlNav || isLiveJson) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((freshResp) => {
          if (freshResp && freshResp.status === 200) {
            const copy = freshResp.clone();
            caches.open(CACHE_DATA).then((c) => c.put(req, copy)).catch(() => {});
          }
          return freshResp;
        })
        .catch(() =>
          caches.match(req).then((cached) => {
            if (cached) return cached;
            if (isHtmlNav) return caches.match('/');
            return new Response(JSON.stringify({ offline: true }), {
              status: 503,
              headers: { 'Content-Type': 'application/json; charset=utf-8' }
            });
          })
        )
    );
    return;
  }

  // 2. Stale-While-Revalidate para CSS, JS e imagens locais
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((resp) => {
          if (resp && resp.status === 200) {
            const copy = resp.clone();
            caches.open(CACHE_STATIC).then((c) => c.put(req, copy)).catch(() => {});
          }
          return resp;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
