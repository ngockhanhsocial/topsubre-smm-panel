// This service worker intentionally does nothing.
// It exists only so that any previously registered SW gets replaced with this no-op version,
// which will then be unregistered by main.tsx on next load.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
  );
  self.clients.claim();
});
