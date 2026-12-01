// Service worker de Semio360 -- deliberadamente mínimo.
//
// Lo ÚNICO que hace es mostrar /offline.html cuando una navegación falla por
// falta de red. No cachea páginas, respuestas de API ni assets de la app:
// las pantallas tienen historias clínicas y datos de pacientes, y nada de eso
// tiene que quedar guardado en el dispositivo. Todo lo demás va directo a la
// red como si el service worker no existiera.
//
// Al cambiar OFFLINE_ASSETS o offline.html, subir CACHE para que se reemplace.
const CACHE = "semio360-offline-v1";
const OFFLINE_URL = "/offline.html";
const OFFLINE_ASSETS = [OFFLINE_URL, "/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // `reload`: no tomar una copia vieja del cache HTTP del navegador.
      .then((cache) => cache.addAll(OFFLINE_ASSETS.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)));
    return;
  }

  // Los recursos de la propia página offline (el logo), que sin red no se
  // podrían bajar. Solo esos: cualquier otro pedido no se toca.
  const url = new URL(request.url);
  if (url.origin === self.location.origin && OFFLINE_ASSETS.includes(url.pathname)) {
    event.respondWith(caches.match(url.pathname).then((cached) => cached || fetch(request)));
  }
});
