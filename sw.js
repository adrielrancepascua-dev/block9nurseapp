const CACHE_NAME = 'nursepath-v2.4.46';

// Paths relative to this script so the app works when hosted in a subdirectory (e.g. university pages).
const BASE = new URL('./', self.location);
const OFFLINE_URL = new URL('index.html', BASE).href;
const OFFLINE_FALLBACK_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NursePath Offline</title>
<style>body{margin:0;background:#020617;color:#e2e8f0;font-family:Segoe UI,Arial,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}main{max-width:520px;border:1px solid #334155;background:#0f172a;border-radius:14px;padding:20px}h1{font-size:20px;margin:0 0 10px;color:#67e8f9}p{line-height:1.5;color:#cbd5e1}small{color:#94a3b8}</style></head>
<body><main><h1>NursePath is Offline</h1><p>The core app shell is not available yet on this device. Open NursePath once while online so it can cache required files for reliable offline use.</p><small>Learning companion for nursing students. Verify with your CI and textbooks.</small></main></body></html>`;

const STATIC_ASSETS = [
  BASE.href,
  new URL('index.html', BASE).href,
  new URL('manifest.json', BASE).href,
  new URL('assets/icons/icon-192.png', BASE).href,
  new URL('assets/icons/icon-512.png', BASE).href,
  new URL('assets/icons/icon-512-maskable.png', BASE).href,
  new URL('assets/icons/favicon-32.png', BASE).href,
  new URL('assets/brand/logo-wordmark-dark.png', BASE).href,
  new URL('assets/brand/logo-icon.png', BASE).href,
  new URL('browserconfig.xml', BASE).href,
  new URL('assets/ui-helpers.js', BASE).href,
  new URL('assets/clinical-calculators.js', BASE).href,
  new URL('assets/iv-drug-study.js', BASE).href,
  new URL('assets/otc-data.js', BASE).href,
  new URL('assets/vitals-engine.js', BASE).href,
  new URL('assets/scale-rubrics.js', BASE).href,
  new URL('assets/tool-content.js', BASE).href,
  new URL('assets/interpretation-content.js', BASE).href,
  new URL('assets/study-drills.js', BASE).href,
  new URL('assets/pnle-medsurg.js', BASE).href,
  new URL('assets/pnle-concepts.js', BASE).href,
  new URL('assets/pnle-session.js', BASE).href,
  new URL('assets/lab-values.js', BASE).href,
  new URL('assets/abbreviations.js', BASE).href,
  new URL('assets/sizes.js', BASE).href,
  new URL('css/styles.css', BASE).href,
  new URL('css/hub-redesign.css', BASE).href,
  new URL('css/settings.css', BASE).href,
  new URL('css/auth.css', BASE).href,
  new URL('css/reference-redesign.css', BASE).href,
  new URL('css/pnle-study.css', BASE).href,
  new URL('css/pnle-layout.css', BASE).href,
  new URL('js/script-1.js', BASE).href,
  new URL('js/script-2.js', BASE).href,
  new URL('js/settings.js', BASE).href,
  new URL('js/script-3.js', BASE).href,
  new URL('js/script-4.js', BASE).href,
  new URL('js/script-5.js', BASE).href,
  new URL('js/pnle-study.js', BASE).href,
  new URL('js/tool-icons.js', BASE).href,
  new URL('assets/screenshots/tools-hub-narrow.png', BASE).href,
  new URL('assets/screenshots/otc-search-narrow.png', BASE).href,
  new URL('assets/screenshots/vitals-narrow.png', BASE).href,
  self.location.href
];

// Settings asks the active worker for its own version and actual cache coverage.
self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'NURSEPATH_PACK_STATUS' || !event.ports[0]) return;
  event.waitUntil((async () => {
    try {
      const exists = await caches.has(CACHE_NAME);
      const cache = exists ? await caches.open(CACHE_NAME) : null;
      const resources = await Promise.all(STATIC_ASSETS.map(async (url) => {
        const response = cache && await cache.match(url);
        return Boolean(response && response.ok);
      }));
      event.ports[0].postMessage({
        version: CACHE_NAME,
        ready: resources.every(Boolean),
        cached: resources.filter(Boolean).length,
        required: STATIC_ASSETS.length
      });
    } catch (error) {
      event.ports[0].postMessage({ version: CACHE_NAME, ready: false, error: 'Cache storage is unavailable.' });
    }
  })());
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => {});
    }).then(() => {
      self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') {
    return;
  }

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, networkResponse.clone());
            });
          }
        }).catch(() => {});

        return cachedResponse;
      }

      return fetch(request).then((networkResponse) => {
        if (networkResponse && networkResponse.ok) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseToCache);
          });
        }
        return networkResponse;
      }).catch(() => {
        if (request.mode === 'navigate') {
          return caches.match(OFFLINE_URL).then((offlinePage) => {
            if (offlinePage) {
              return offlinePage;
            }
            return new Response(OFFLINE_FALLBACK_HTML, {
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
              status: 200
            });
          });
        }
      });
    })
  );
});
