/* Egypt Nilevia dashboard service worker (D-066). Scope: /dashboard only; the public website has none.
 * It caches nothing but the offline page and the app icons: dashboard data is always fetched live,
 * so staff never see stale bookings. */
const VERSION = "v1";
const CACHE = `nilevia-dashboard-${VERSION}`;
const OFFLINE = "/dashboard-offline.html";
const ASSETS = [OFFLINE, "/icons/pwa-192.png", "/icons/pwa-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("nilevia-dashboard-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.mode !== "navigate") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith("/dashboard")) return;
  event.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
});
