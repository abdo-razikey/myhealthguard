/* HealthGuard Service Worker v3 */
const CACHE = "healthguard-v3";
const CORE  = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

/* Install: cache core shell */
self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())
  );
});

/* Activate: delete old caches */
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

/* Fetch: cache-first for app shell, network-first for API calls */
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);

  /* Always go to network for Anthropic API (AI calls) */
  if (url.hostname === "api.anthropic.com" || url.hostname.includes("googleapis.com") || url.hostname.includes("gstatic.com")) {
    e.respondWith(fetch(e.request));
    return;
  }

  /* Cache-first strategy for everything else */
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(response => {
        if (!response || response.status !== 200 || response.type === "opaque") return response;
        const clone = response.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
        return response;
      }).catch(() => {
        /* Offline fallback for navigation requests */
        if (e.request.mode === "navigate") return caches.match("./index.html");
      });
    })
  );
});

/* Message: force update */
self.addEventListener("message", e => {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});
