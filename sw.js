// Service Worker für Budget 2 - komplett offline nutzbar, auch bei schwachem Netz
// Strategie: Cache zuerst (sofort, ohne Warten), Aktualisierung im Hintergrund

const CACHE = 'budget2-v2';
const REQUIRED = ['./', './index.html'];
const OPTIONAL = ['./manifest.webmanifest', './icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // Diese Dateien müssen klappen, sonst gibt es keinen Offline-Betrieb
    await c.addAll(REQUIRED);
    // Diese Dateien sind optional
    await Promise.all(OPTIONAL.map(u => c.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);

  // Nur eigene GET-Anfragen behandeln, Server-Sync (/api/) nie cachen
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });

    // Netz im Hintergrund aktualisieren (blockiert nicht, auch bei schwachem Empfang)
    const network = fetch(req)
      .then(res => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      })
      .catch(() => null);

    // Sofort aus dem Cache antworten, wenn vorhanden
    if (cached) return cached;

    // Nicht im Cache: auf Netz warten
    const res = await network;
    if (res) return res;

    // Offline und unbekannt: Startseite für Seitenaufrufe
    if (req.mode === 'navigate') {
      const home = await cache.match('./index.html', { ignoreSearch: true });
      if (home) return home;
    }
    return Response.error();
  })());
});
