// Service Worker: macht die App offline startbar. Daten laufen NICHT hierüber, die verwaltet die App selbst (Warteschlange).
var VERSION = 'budget-v13';
var DATEIEN = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(DATEIEN); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  var url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.indexOf('/api/') === 0) { return; }
  // Erst aus dem Zwischenspeicher (schnell, geht offline), im Hintergrund aktualisieren
  e.respondWith(
    caches.open(VERSION).then(function (c) {
      return c.match(req, { ignoreSearch: true }).then(function (treffer) {
        var netz = fetch(req).then(function (r) {
          if (r && r.ok) { c.put(req, r.clone()); }
          return r;
        }).catch(function () { return treffer; });
        return treffer || netz;
      });
    })
  );
});
