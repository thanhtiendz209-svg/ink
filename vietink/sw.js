'use strict';

const cachePrefix = 'ink-study-web-shell-';
const cacheName = cachePrefix + '0.24.0';
const home = new URL('./', self.registration.scope);
const indexPage = new URL('index.html', home);

const CORE_ASSETS = [
  './',
  './index.html',
  './editor.css',
  './app.js',
  './editor.js',
  './storage.js',
  './install.js',
  './manifest.webmanifest',
  './icons/favicon.ico',
  './icons/app-icon.png',
  './icons/app-icon-512.png',
  './icons/app-icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(cacheName).then((cache) =>
      Promise.all(
        CORE_ASSETS.map((asset) => {
          const url = new URL(asset, home);
          return cache.add(new Request(url.href, { cache: 'reload' })).catch(() => {});
        }),
      ),
    ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function networkFirst(request) {
  try {
    const response = await fetch(request, { cache: 'no-store' });
    if (response && response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cache = await caches.open(cacheName);
    return (await cache.match(request, { ignoreSearch: true }))
      || (await cache.match(indexPage.href))
      || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    return Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== home.origin) {
    // Cache PDF.js CDN assets once loaded so PDF import also works offline
    if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('pdfjs-dist')) {
      event.respondWith(cacheFirst(request));
    }
    return;
  }
  if (url.pathname.includes('/icons/')) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (request.mode === 'navigate' ||
      url.pathname.endsWith('.js') ||
      url.pathname.endsWith('.mjs') ||
      url.pathname.endsWith('.css') ||
      url.pathname.endsWith('.html') ||
      url.pathname.endsWith('.webmanifest')) {
    event.respondWith(networkFirst(request));
  }
});
