// Service Worker: speichert NUR die App-Dateien für schnellen Start.
// Fotos und alle Anfragen an Google laufen nie über diesen Cache.
const CACHE = 'tagesplan-v2';
const DATEIEN = [
  './', 'index.html', 'styles.css', 'config.js', 'manifest.webmanifest',
  'js/util.js', 'js/auth.js', 'js/api.js', 'js/calendar.js', 'js/drive.js', 'js/image.js', 'js/app.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(namen => Promise.all(namen.filter(n => n !== CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  // Nur eigene App-Dateien; Google, Bilder, Uploads usw. werden nicht angefasst.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const pfad = url.pathname.slice(new URL(self.registration.scope).pathname.length) || './';
  const istApp = DATEIEN.includes(pfad) || req.mode === 'navigate';
  if (!istApp) return;

  // Erst Netz (damit Updates sofort ankommen), ohne Netz aus dem Cache
  // cache: 'no-cache' -> immer beim Server nachfragen, ob es eine neue Version gibt
  e.respondWith(
    fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then(antwort => {
        if (antwort.ok && antwort.type === 'basic') {
          const kopie = antwort.clone();
          caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? './' : req, kopie));
        }
        return antwort;
      })
      .catch(() => caches.match(req.mode === 'navigate' ? './' : req))
  );
});
