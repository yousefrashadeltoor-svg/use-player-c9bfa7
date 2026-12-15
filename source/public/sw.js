// USE PLAYER — Offline-First Service Worker (v2.0.0)
// Developer: Joseph MR
const CACHE_NAME = "use-player-shell-v2";
const PRECACHE_URLS = [
  "/",
  "/manifest.webmanifest",
  "/pdf.worker.min.mjs",
  "/images/album-art.png",
  "/images/player-bg.jpg",
  "/images/polar-bg.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("use-player-") && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never cache live streaming endpoints or mutating APIs
  if (url.pathname.startsWith("/api/health") || url.pathname.includes("/stream")) return;

  // Network-first for API JSON & navigation
  if (url.pathname.startsWith("/api/") || req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || (req.mode === "navigate" ? caches.match("/") : Response.error())))
    );
    return;
  }

  // Cache-first for static assets, fonts, JS, CSS, images, pdf.worker
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
