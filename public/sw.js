const CACHE_VERSION = "kwento-v1";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

const PRECACHE_URLS = [
  "/",
  "/explore",
  "/random",
  "/more",
  "/icon.svg",
  "/maplibre/maplibre-gl-worker.mjs",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((url) =>
            cache.add(new Request(url, { cache: "reload" })).catch(() => null),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith("kwento-") &&
                key !== STATIC_CACHE &&
                key !== RUNTIME_CACHE,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/maplibre/") ||
    url.pathname === "/icon.svg" ||
    url.pathname === "/favicon.ico"
  );
}

function isMapTileOrStyle(url) {
  return url.hostname.endsWith("basemaps.cartocdn.com");
}

function shouldBypass(url, request) {
  if (request.method !== "GET") return true;
  if (url.protocol !== "http:" && url.protocol !== "https:") return true;
  if (url.hostname.includes("supabase.co")) return true;
  if (url.hostname.includes("bigdatacloud.net")) return true;
  if (url.pathname.startsWith("/api/")) return true;
  return false;
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (shouldBypass(url, event.request)) return;

  // Immutable app bundles, worker, and map assets: cache-first, background refresh for tiles.
  if (isStaticAsset(url) || isMapTileOrStyle(url)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) return cached;

        const response = await fetch(event.request);
        if (response && (response.ok || response.type === "opaque")) {
          cache.put(event.request, response.clone()).catch(() => null);
        }
        return response;
      }),
    );
    return;
  }

  // Page navigations: network-first with 2.5s timeout fallback to cache for fast (<3s) loads.
  if (event.request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(RUNTIME_CACHE);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2500);

        try {
          const response = await fetch(event.request, {
            signal: controller.signal,
          });
          clearTimeout(timer);
          if (response && response.ok) {
            cache.put(event.request, response.clone()).catch(() => null);
          }
          return response;
        } catch {
          clearTimeout(timer);
          const cached =
            (await cache.match(event.request)) ||
            (await caches.match("/"));
          if (cached) return cached;
          return new Response("Offline — please check your connection.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }
      })(),
    );
    return;
  }

  // Other same-origin GET requests: stale-while-revalidate.
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const cached = await cache.match(event.request);
        const networkPromise = fetch(event.request)
          .then((response) => {
            if (response && response.ok) {
              cache.put(event.request, response.clone()).catch(() => null);
            }
            return response;
          })
          .catch(() => null);

        return cached || (await networkPromise) || Response.error();
      }),
    );
  }
});
