// Service worker de Chibiverso: hace el juego instalable y que abra rápido.
// - Página: primero internet (siempre la versión nueva); sin internet o si tarda, la guardada.
// - /assets/ (nombres con huella): se guardan y se reusan.
// - El servidor del juego y todo lo de otros dominios: nunca se guarda.
// OJO: Android no abre la app instalada si el service worker le entrega una respuesta
// marcada como redirigida (pasó en Cartas del Quinto Sol). Por eso cada respuesta se
// "limpia" antes de usarla o guardarla, y la página se guarda siempre como "/".
const CACHE = 'chibiverso-v3';
const INICIO = '/';
const BASICOS = [INICIO, '/manifest.webmanifest', '/iconos/icono-192.png', '/iconos/icono-512.png'];
const ESPERA_RED_MS = 4000;

// Copia sin la marca de redirección.
async function limpia(r) {
  if (!r.redirected) return r;
  const cuerpo = await r.blob();
  return new Response(cuerpo, { status: r.status, statusText: r.statusText, headers: r.headers });
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const url of BASICOS) {
      try {
        const r = await fetch(url, { cache: 'reload' });
        if (r.ok) await cache.put(url, await limpia(r));
      } catch { /* sin internet: igual funciona en línea */ }
    }
    await self.skipWaiting();
  })());
});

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
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const red = fetch(req).then(async (r) => {
        const ok = await limpia(r);
        if (ok.ok && url.pathname === '/') cache.put(INICIO, ok.clone());
        return ok;
      });
      // con señal débil, abre con lo guardado en vez de quedarse en negro
      const tiempo = new Promise((listo) => setTimeout(listo, ESPERA_RED_MS, null));
      try {
        const rapida = await Promise.race([red, tiempo]);
        if (rapida) return rapida;
      } catch { /* sin internet */ }
      const guardada = await cache.match(INICIO);
      if (guardada) return guardada;
      return red.catch(() => Response.error());
    })());
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then((g) => g || fetch(req).then(async (r) => {
      const ok = await limpia(r);
      if (ok.ok) { const copia = ok.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); }
      return ok;
    })));
    return;
  }

  // arte, íconos, etc.: lo guardado al instante y se actualiza por detrás
  e.respondWith(caches.match(req).then((g) => {
    const red = fetch(req).then(async (r) => {
      const ok = await limpia(r);
      if (ok.ok) { const copia = ok.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); }
      return ok;
    }).catch(() => g || Response.error());
    return g || red;
  }));
});
