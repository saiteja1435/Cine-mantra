const STATIC_V = 'cm-react-static-v4';
const API_V = 'cm-react-api-v1';
const IMG_V = 'cm-react-img-v2';
const MAX_IMG_CACHE = 260;
const ALL_CACHES = [STATIC_V, API_V, IMG_V];

const SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
  '/static/images/placeholder.svg',
  '/static/images/icon-180.png',
  '/static/images/icon-192.png',
  '/static/images/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(STATIC_V)
      .then((c) => c.addAll(SHELL).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !ALL_CACHES.includes(k)).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);

  if (req.method !== 'GET') return;

  // TMDB / YouTube images — cache first
  if (url.hostname.includes('image.tmdb.org') || url.hostname.includes('img.youtube.com')) {
    e.respondWith(cacheFirst(req, IMG_V));
    return;
  }

  if (url.origin !== self.location.origin) return;

  // TMDB image proxy — CACHE FIRST for instant repeat poster loads!
  if (url.pathname.startsWith('/api/tmdb-img/')) {
    e.respondWith(cacheFirst(req, IMG_V, MAX_IMG_CACHE));
    return;
  }

  // API — network first with stale fallback
  if (url.pathname.startsWith('/api/')) {
    e.respondWith(networkFirstAPI(req));
    return;
  }

  // Manifest & service worker — always fetch fresh so PWA install stays up to date
  if (url.pathname === '/manifest.json' || url.pathname === '/sw.js') {
    e.respondWith(fetch(req).catch(() => caches.match(req)));
    return;
  }

  // Static / built assets — cache first
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/static/')) {
    e.respondWith(cacheFirst(req, STATIC_V));
    return;
  }

  // SPA navigation — network first, fallback to cached index.html
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(STATIC_V).then((c) => c.put('/index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('/index.html').then((r) => r || new Response('Offline', { status: 503 })))
    );
  }
});

async function cacheFirst(req, cacheName, maxEntries = 0) {
  const cached = await caches.match(req);
  if (cached) return cached;
  try {
    const res = await fetch(req);
    if (res.ok) {
      const c = await caches.open(cacheName);
      await c.put(req, res.clone());
      if (maxEntries > 0) {
        c.keys().then((keys) => {
          if (keys.length > maxEntries) {
            const overflow = keys.length - maxEntries;
            for (let i = 0; i < overflow; i++) {
              c.delete(keys[i]);
            }
          }
        }).catch(() => {});
      }
    }
    return res;
  } catch {
    return new Response('', { status: 503 });
  }
}

async function networkFirstAPI(req) {
  const url = new URL(req.url);
  const cached = await caches.match(req);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(req, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const c = await caches.open(API_V);
      c.put(req, res.clone());
    }
    return res;
  } catch {
    clearTimeout(timer);
    if (cached) return cached;
    if (url.pathname === '/api/watchlist' || url.pathname === '/api/recent') {
      return new Response(JSON.stringify({ ok: true, offline: true, results: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.pathname === '/api/ai/chat') {
      return new Response(
        JSON.stringify({
          ok: true,
          reply: 'You are offline. Please connect to the internet to use CineMantra AI. 🎬',
          movies: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(JSON.stringify({ ok: false, offline: true, error: 'You are offline' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

self.addEventListener('message', (e) => {
  if (e.data?.type === 'CACHE_MOVIE' && e.data.apiUrl) {
    fetch(e.data.apiUrl)
      .then((res) => {
        if (res.ok) caches.open(API_V).then((c) => c.put(e.data.apiUrl, res));
      })
      .catch(() => {});
  }
  if (e.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
