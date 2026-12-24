
const CACHE = 'taper-shell-v29';

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(async cache => {
      for (const url of ['./', './index.html', './manifest.json', './manifest.json?v=12', './icon6-192.png', './icon6-512.png', './splash-icon.svg']) {
        try {
          const response = await fetch(url, { cache: 'no-store' });
          if (response.ok) await cache.put(url, response);
        } catch (_) {}
      }
      await self.skipWaiting();
    })
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', e => {
  const request = e.request;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;
  // Update probes must reach the network, never read an old offline shell.
  if (url.origin === self.location.origin && url.searchParams.has('_taper_update')) return;
  if (url.hostname.endsWith('google.com')) return;
  if (url.hostname.endsWith('googleusercontent.com')) return;

  if (request.mode === 'navigate' && url.origin === self.location.origin) {
    e.respondWith((async () => {
      try {
        const freshURL = new URL(request.url);
        freshURL.searchParams.set('_refresh', Date.now());

        const response = await fetch(freshURL, {
          cache: 'no-store',
          credentials: 'same-origin'
        });

        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put('./index.html', response.clone()).catch(() => {});
        }

        return response;
      } catch (_) {
        const cache = await caches.open(CACHE);

        return await cache.match('./index.html')
          || await caches.match('./index.html')
          || Response.error();
      }
    })());

    return;
  }

  if (url.origin !== self.location.origin &&
      url.hostname !== 'unpkg.com') return;

  e.respondWith((async () => {
    try {
      const response = await fetch(request);

      if (response.ok || response.type === 'opaque') {
        const cache = await caches.open(CACHE);
        await cache.put(request, response.clone()).catch(() => {});
      }

      return response;
    } catch (_) {
      const cache = await caches.open(CACHE);

      return await cache.match(request)
        || await caches.match(request)
        || Response.error();
    }
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();

  e.waitUntil(
    self.clients.matchAll({ type: 'window' })
      .then(cs => cs.length
        ? cs[0].focus()
        : self.clients.openWindow('./'))
  );
});
