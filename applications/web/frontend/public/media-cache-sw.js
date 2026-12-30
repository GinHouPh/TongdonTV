const CACHE_NAME = "tongdon-media-cache-v1";
const MAX_ENTRIES = 500;
const IMAGE_EXT_RE = /\.(?:png|jpe?g|webp|avif|gif|svg)(?:$|[?#])/i;
const MEDIA_PATH_RE = /\/(?:uploads|media|posters|backdrops|artwork)\//i;

function isMediaRequest(request) {
  if (!request || request.method !== "GET") return false;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  if (request.destination === "image") return true;
  return IMAGE_EXT_RE.test(url.pathname + url.search) || MEDIA_PATH_RE.test(url.pathname);
}

async function trimCache(cache) {
  const keys = await cache.keys();
  const excess = keys.length - MAX_ENTRIES;
  if (excess <= 0) return;
  for (let i = 0; i < excess; i += 1) {
    await cache.delete(keys[i]);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (!isMediaRequest(event.request)) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(event.request);

      const networkPromise = fetch(event.request)
        .then(async (response) => {
          if (response && (response.ok || response.type === "opaque")) {
            await cache.put(event.request, response.clone());
            await trimCache(cache);
          }
          return response;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkPromise);
        return cached;
      }

      const networkResponse = await networkPromise;
      if (networkResponse) return networkResponse;
      return Response.error();
    })(),
  );
});
