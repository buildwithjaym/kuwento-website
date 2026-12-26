/*
 * LetItOut service worker (v3)
 *
 * - App shell / navigations: network-first with cached-page fallback and a
 *   short timeout when a cached page exists (fast even on weak signal).
 * - RSC navigations: same idea, cached under a normalized URL (no `_rsc` nonce).
 * - Hashed static assets: cache-first in production, network-first in dev.
 * - Map tiles / style: cache-first, capped so storage stays bounded.
 * - Saved stories: the page asks us to warm `/story/<id>` plus its chunks.
 * - Private, authenticated, API and third-party requests are never cached.
 */

const VERSION = "v3";
const PREFIX = "kwento-";
const CACHE_STATIC = `${PREFIX}${VERSION}-static`;
const CACHE_PAGES = `${PREFIX}${VERSION}-pages`;
const CACHE_RSC = `${PREFIX}${VERSION}-rsc`;
const CACHE_MAP = `${PREFIX}${VERSION}-map`;
const ACTIVE_CACHES = [CACHE_STATIC, CACHE_PAGES, CACHE_RSC, CACHE_MAP];

const IS_DEV = new URL(self.location.href).searchParams.has("dev");

const CORE_ASSETS = [
  "/manifest.webmanifest",
  "/icon.svg",
  "/favicon.ico",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-192.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/maplibre/maplibre-gl-worker.mjs",
];

// `/` is the map shell; `/offline` and `/saved` are the offline fallbacks.
const CORE_PAGES = ["/", "/offline", "/saved"];

const CARTO_STYLE_URL =
  "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
const NAV_TIMEOUT_MS = 3200;
const RSC_TIMEOUT_MS = 2600;
const MAX_MAP_TILES = 140;
const MAX_MAP_ENTRIES = 220;

/** Routes that may contain account data: never read from or written to cache. */
const PRIVATE_PATHS = [
  "/admin",
  "/login",
  "/my-kwentos",
  "/share",
  "/report",
  "/more",
];

function isPrivatePath(pathname) {
  return PRIVATE_PATHS.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isCarto(url) {
  return (
    url.hostname === "basemaps.cartocdn.com" ||
    url.hostname.endsWith(".basemaps.cartocdn.com")
  );
}

function shouldBypass(request, url) {
  if (request.method !== "GET") return true;
  if (url.protocol !== "http:" && url.protocol !== "https:") return true;
  if (url.origin !== self.location.origin && !isCarto(url)) return true;
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith("/api/")) return true;
    if (
      url.pathname.startsWith("/_next/webpack-hmr") ||
      url.pathname.startsWith("/__nextjs")
    ) {
      return true;
    }
  }
  return false;
}

function absoluteUrl(path) {
  return new URL(path, self.location.origin).href;
}

function normalizedPageUrl(url) {
  const copy = new URL(url.href);
  copy.hash = "";
  return copy.href;
}

function normalizedPathUrl(url) {
  return new URL(url.pathname, url.origin).href;
}

/** RSC responses vary by a random `_rsc` nonce, so cache without that query. */
function normalizedRscUrl(url) {
  const copy = new URL(url.href);
  copy.hash = "";
  copy.searchParams.delete("_rsc");
  return copy.href;
}

function isRscRequest(request, url) {
  return (
    request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")
  );
}

/** Prefetch responses can be partial; never cache them as full navigations. */
function isRscPrefetch(request) {
  return (
    request.headers.has("next-router-prefetch") ||
    request.headers.has("next-router-segment-prefetch")
  );
}

function isStaticAssetPath(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/maplibre/") ||
    pathname.startsWith("/icons/") ||
    pathname === "/icon.svg" ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.webmanifest"
  );
}

function isCacheableResponse(response) {
  return Boolean(response) && response.status === 200 && !response.redirected;
}

function extractStaticAssets(html) {
  const assets = new Set();
  const pattern = /(?:src|href)=["']([^"']+)["']/g;
  let match;
  while ((match = pattern.exec(html)) !== null) {
    const raw = match[1].replace(/&amp;/g, "&");
    if (!raw.includes("/_next/static/")) continue;
    try {
      const resolved = new URL(raw, self.location.origin);
      if (resolved.origin !== self.location.origin) continue;
      if (!resolved.pathname.startsWith("/_next/static/")) continue;
      assets.add(resolved.href);
    } catch {
      // Ignore malformed URLs in markup.
    }
  }
  return [...assets];
}

function cachePutInBackground(event, cacheName, keyHref, responseClone) {
  const work = caches
    .open(cacheName)
    .then((cache) => cache.put(new Request(keyHref), responseClone))
    .catch(() => {});
  try {
    event.waitUntil(work);
  } catch {
    // Event is no longer active; the cache write is best-effort.
  }
}

/** Resolve with the network response, or `null` if it is slower than `ms`. */
async function withTimeout(promise, ms) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(null), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/* --------------------------------- Install -------------------------------- */

async function precacheAsset(staticCache, href) {
  const response = await fetch(new Request(href, { cache: "reload" }));
  if (!isCacheableResponse(response)) return;
  await staticCache.put(new Request(href), response);
}

async function precache() {
  const [staticCache, pagesCache, mapCache] = await Promise.all([
    caches.open(CACHE_STATIC),
    caches.open(CACHE_PAGES),
    caches.open(CACHE_MAP),
  ]);

  const pageResults = await Promise.allSettled([
    ...CORE_ASSETS.map((path) =>
      precacheAsset(staticCache, absoluteUrl(path)).catch(() => {}),
    ),
    ...CORE_PAGES.map((path) =>
      (async () => {
        const href = absoluteUrl(path);
        const response = await fetch(
          new Request(href, {
            cache: "reload",
            headers: { Accept: "text/html" },
          }),
        );
        if (!isCacheableResponse(response)) return [];
        const copy = response.clone();
        await pagesCache.put(new Request(href), response);
        const html = await copy.text();
        return extractStaticAssets(html);
      })().catch(() => []),
    ),
    (async () => {
      const response = await fetch(
        new Request(CARTO_STYLE_URL, { cache: "reload", mode: "cors" }),
      );
      if (response && (response.ok || response.type === "opaque")) {
        await mapCache.put(new Request(CARTO_STYLE_URL), response);
      }
    })().catch(() => {}),
  ]);

  const discovered = new Set();
  for (const result of pageResults) {
    if (result.status !== "fulfilled" || !Array.isArray(result.value)) continue;
    for (const asset of result.value) discovered.add(asset);
  }

  await Promise.allSettled(
    [...discovered].map((href) =>
      precacheAsset(staticCache, href).catch(() => {}),
    ),
  );

  await trimMapCache(mapCache).catch(() => {});
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().catch(() => {}));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (key) =>
              key.startsWith(PREFIX) && !ACTIVE_CACHES.includes(key),
          )
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

/* ---------------------------------- Map ----------------------------------- */

function isTileUrl(url) {
  return /\/\d+\/\d+\/\d+\.(?:mvt|pbf|png|jpe?g|webp)$/i.test(url.pathname);
}

async function trimMapCache(cache) {
  const keys = await cache.keys();
  const tiles = keys.filter((request) => {
    try {
      return isTileUrl(new URL(request.url));
    } catch {
      return false;
    }
  });

  const tileExcess = tiles.length - MAX_MAP_TILES;
  if (tileExcess > 0) {
    await Promise.all(
      tiles.slice(0, tileExcess).map((request) => cache.delete(request)),
    );
  }

  const remaining = await cache.keys();
  const totalExcess = remaining.length - MAX_MAP_ENTRIES;
  if (totalExcess > 0) {
    const removable = remaining.filter((request) => {
      try {
        return isTileUrl(new URL(request.url));
      } catch {
        return false;
      }
    });
    await Promise.all(
      removable
        .slice(0, totalExcess)
        .map((request) => cache.delete(request)),
    );
  }
}

async function handleCarto(event, request, url) {
  const cache = await caches.open(CACHE_MAP);
  const key = new Request(request.url);
  const cached = await cache.match(key);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response && (response.ok || response.type === "opaque")) {
      const copy = response.clone();
      const tile = isTileUrl(url);
      const work = (async () => {
        try {
          await cache.put(key, copy);
        } catch {
          // Quota: drop older tiles so subsequent tiles have room again.
          await trimMapCache(cache).catch(() => {});
          return;
        }
        if (tile) await trimMapCache(cache).catch(() => {});
      })();
      try {
        event.waitUntil(work.catch(() => {}));
      } catch {
        // best-effort
      }
    }
    return response;
  } catch {
    return cached || Response.error();
  }
}

/* ------------------------------- Static assets ----------------------------- */

async function handleManifest(event, request) {
  const cache = await caches.open(CACHE_STATIC);
  const key = new Request(request.url);
  try {
    const response = await fetch(request);
    if (isCacheableResponse(response)) {
      const copy = response.clone();
      cachePutInBackground(event, CACHE_STATIC, key.url, copy);
      return response;
    }
    return response;
  } catch {
    const cached = await cache.match(key, { ignoreVary: true });
    return cached || Response.error();
  }
}

async function handleStatic(event, request, url) {
  if (url.pathname === "/manifest.webmanifest") {
    return handleManifest(event, request);
  }

  const cache = await caches.open(CACHE_STATIC);
  const key = new Request(url.href);

  if (!IS_DEV) {
    const cached = await cache.match(key, { ignoreVary: true });
    if (cached) return cached;
  }

  try {
    const response = await fetch(request);
    if (isCacheableResponse(response)) {
      const copy = response.clone();
      cachePutInBackground(event, CACHE_STATIC, key.url, copy);
    }
    return response;
  } catch {
    const cached = await cache.match(key, { ignoreVary: true });
    if (cached) return cached;
    return Response.error();
  }
}

/* --------------------------------- Pages ---------------------------------- */

const OFFLINE_FALLBACK_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>You're offline - LetItOut</title>
<style>
  html,body{margin:0;min-height:100%;background:#0b0b0d;color:#f5f1e8;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
  main{min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box;text-align:center}
  .card{max-width:420px;border:1px solid rgba(255,255,255,.08);background:#141416;border-radius:24px;padding:28px}
  h1{font-size:26px;line-height:1.15;margin:0 0 10px;font-weight:600}
  p{color:#a0a0a0;font-size:14px;line-height:1.6;margin:0 0 20px}
  a{display:inline-block;background:#ffc629;color:#0b0b0d;font-weight:700;text-decoration:none;border-radius:999px;padding:12px 22px}
</style></head>
<body><main><div class="card"><h1>You're offline.</h1><p>Your saved stories are still ready on this device.</p><a href="/saved">Read saved stories</a></div></main></body></html>`;

async function offlineFallback() {
  try {
    const cache = await caches.open(CACHE_PAGES);
    const offline = await cache.match(absoluteUrl("/offline"), {
      ignoreVary: true,
    });
    if (offline) return offline;
    const saved = await cache.match(absoluteUrl("/saved"), {
      ignoreVary: true,
    });
    if (saved) return saved;
  } catch {
    // fall through to inline fallback
  }
  return new Response(OFFLINE_FALLBACK_HTML, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function handleNavigate(event, request, url) {
  const cache = await caches.open(CACHE_PAGES);
  const exactKey = normalizedPageUrl(url);
  const pathKey = normalizedPathUrl(url);
  let cached = await cache.match(exactKey, { ignoreVary: true });
  if (!cached && pathKey !== exactKey) {
    cached = await cache.match(pathKey, { ignoreVary: true });
  }

  const network = fetch(request);

  if (!cached) {
    try {
      const response = await network;
      if (isCacheableResponse(response)) {
        const copy = response.clone();
        cachePutInBackground(event, CACHE_PAGES, exactKey, copy);
      }
      return response;
    } catch {
      return offlineFallback();
    }
  }

  try {
    const response = await withTimeout(network, NAV_TIMEOUT_MS);
    if (response === null) {
      const update = network
        .then(async (late) => {
          if (isCacheableResponse(late)) {
            await cache.put(new Request(exactKey), late.clone());
          }
        })
        .catch(() => {});
      try {
        event.waitUntil(update);
      } catch {
        // best-effort background refresh
      }
      return cached;
    }
    if (isCacheableResponse(response)) {
      const copy = response.clone();
      cachePutInBackground(event, CACHE_PAGES, exactKey, copy);
      return response;
    }
    if (response.status >= 500) return cached;
    return response;
  } catch {
    return cached;
  }
}

async function handleRsc(event, request, url) {
  const cache = await caches.open(CACHE_RSC);
  const key = normalizedRscUrl(url);
  const cached = await cache.match(key, { ignoreVary: true });
  const network = fetch(request);

  if (!cached) {
    try {
      const response = await network;
      if (isRscCacheable(response)) {
        const copy = response.clone();
        cachePutInBackground(event, CACHE_RSC, key, copy);
      }
      return response;
    } catch {
      return Response.error();
    }
  }

  try {
    const response = await withTimeout(network, RSC_TIMEOUT_MS);
    if (response === null) {
      const update = network
        .then(async (late) => {
          if (isRscCacheable(late)) {
            await cache.put(new Request(key), late.clone());
          }
        })
        .catch(() => {});
      try {
        event.waitUntil(update);
      } catch {
        // best-effort background refresh
      }
      return cached;
    }
    if (isRscCacheable(response)) {
      const copy = response.clone();
      cachePutInBackground(event, CACHE_RSC, key, copy);
      return response;
    }
    if (response.status >= 500) return cached;
    return response;
  } catch {
    return cached;
  }
}

function isRscCacheable(response) {
  if (!isCacheableResponse(response)) return false;
  const contentType = response.headers.get("content-type") || "";
  return !contentType.includes("text/html");
}

/* ------------------------- Warm saved story offline ------------------------ */

async function warmStory(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl, self.location.origin);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith("/story/")) return;
  if (isPrivatePath(url.pathname)) return;

  const pagesCache = await caches.open(CACHE_PAGES);
  const staticCache = await caches.open(CACHE_STATIC);
  const href = normalizedPageUrl(url);

  try {
    const response = await fetch(
      new Request(href, {
        cache: "reload",
        headers: { Accept: "text/html" },
      }),
    );
    if (!isCacheableResponse(response)) return;

    const copy = response.clone();
    await pagesCache.put(new Request(href), response);
    const html = await copy.text();
    const assets = extractStaticAssets(html);

    await Promise.allSettled(
      assets.map((asset) =>
        precacheAsset(staticCache, asset).catch(() => {}),
      ),
    );
  } catch {
    // Warm-up is best-effort; the saved snapshot still works from localStorage.
  }
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if (data.type === "CACHE_STORY" && typeof data.url === "string") {
    const work = warmStory(data.url).catch(() => {});
    try {
      event.waitUntil(work);
    } catch {
      // best-effort
    }
    return;
  }

  if (data.type === "WARM_URLS" && Array.isArray(data.urls)) {
    const work = Promise.allSettled(
      data.urls
        .filter((item) => typeof item === "string")
        .map((item) => warmStory(item)),
    );
    try {
      event.waitUntil(work);
    } catch {
      // best-effort
    }
  }
});

/* ---------------------------------- Fetch --------------------------------- */

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (shouldBypass(request, url)) return;

  if (isCarto(url)) {
    event.respondWith(handleCarto(event, request, url));
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (isStaticAssetPath(url.pathname)) {
    event.respondWith(handleStatic(event, request, url));
    return;
  }

  // Private/account routes: always live network, offline page on failure.
  if (isPrivatePath(url.pathname)) {
    if (request.mode === "navigate") {
      event.respondWith(
        fetch(request).catch(() => offlineFallback()),
      );
    }
    return;
  }

  if (isRscRequest(request, url)) {
    // Prefetches may be partial responses; let them go straight to the network.
    if (isRscPrefetch(request)) return;
    event.respondWith(handleRsc(event, request, url));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(handleNavigate(event, request, url));
  }
});
