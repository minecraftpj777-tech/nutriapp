// Service worker de la app web del cliente (/app).
// Guarda la app para que abra rápido y funcione sin conexión;
// los datos (/api) siempre se piden al servidor y nunca se guardan.
const CACHE = "nutriapp-v1";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith("/app")) return;

  // Pantallas: primero la red (siempre la última versión), si no hay conexión la copia guardada.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("/app/index.html", copy));
          return res;
        })
        .catch(() => caches.match("/app/index.html")),
    );
    return;
  }

  // Archivos de la app (JS, iconos, fuentes): la copia guardada y se actualiza en segundo plano.
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
