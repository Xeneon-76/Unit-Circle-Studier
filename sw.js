/* Offline support: serve from the network when online (so updates show up right away),
   fall back to the cached copy when offline. */
const CACHE = "unit-circle-study-v2";
const FILES = [
  "./", "index.html", "manifest.webmanifest", "icons/icon.svg", "icons/icon-32.png", "icons/icon-192.png", "icons/icon-512.png", "css/styles.css",
  "js/trig.js", "js/unitcircle.js", "js/slider.js", "js/study.js", "js/practice.js", "js/app.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
