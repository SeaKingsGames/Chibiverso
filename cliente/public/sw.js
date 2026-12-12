// Service worker de Chibiverso: hace el juego instalable y acelera las cargas.
// La página siempre se pide primero a la red (así nunca se queda una versión vieja);
// los archivos con hash de /assets/ y el arte se guardan para cargar rápido.
const CACHE = 'chibiverso-v2';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((r) => { const copia = r.clone(); caches.open(CACHE).then((c) => c.put('/', copia)); return r; })
        .catch(() => caches.match('/')),
    );
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    // nombres con hash: si ya está guardado, nunca cambia
    e.respondWith(caches.match(req).then((g) => g || fetch(req).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); }
      return r;
    })));
    return;
  }

  // arte, íconos, etc.: lo guardado al instante y se actualiza por detrás
  e.respondWith(caches.match(req).then((g) => {
    const red = fetch(req).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); }
      return r;
    }).catch(() => g);
    return g || red;
  }));
});
