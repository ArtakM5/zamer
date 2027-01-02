const PREFIX = "zamer-";
const CACHE = PREFIX + "v82";
const FILES = [
  "./",
  "./index.html",
  "./computer.json",
  "./draw.js?v=82",
  "./pdf.js?v=82",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
];

/* Новая версия включается, только если скачалась целиком. */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

/* На этом же адресе живёт приложение «Мои деньги»: чужой кэш не трогаем. */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const page = event.request.mode === "navigate";
    const key = page ? "./index.html" : event.request;
    try {
      const fresh = await fetch(event.request, { cache: "reload" });
      if (fresh && fresh.ok) await cache.put(key, fresh.clone());
      return fresh;
    } catch (error) {
      const cached = await cache.match(key);
      if (cached) return cached;
      throw error;
    }
  })());
});
