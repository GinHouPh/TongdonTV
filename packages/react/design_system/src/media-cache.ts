export const MEDIA_CACHE_NAME = "tongdon-media-cache-v1";
export const MEDIA_CACHE_MAX_ENTRIES = 500;

const IMAGE_EXT_RE = /\.(?:png|jpe?g|webp|avif|gif|svg)(?:$|[?#])/i;
const MEDIA_PATH_RE = /\/(?:uploads|media|posters|backdrops|artwork)\//i;

export interface MediaCacheStats {
  entryCount: number;
}

export function isMediaAssetRequest(url: string, destination?: string): boolean {
  if (!url) return false;
  let parsed: URL;
  try {
    parsed = new URL(url, "http://localhost");
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }
  if (destination === "image") {
    return true;
  }
  return IMAGE_EXT_RE.test(parsed.pathname + parsed.search) || MEDIA_PATH_RE.test(parsed.pathname);
}

export async function registerMediaCacheServiceWorker(
  swPath = "/media-cache-sw.js",
): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return null;
  }
  if (!("serviceWorker" in navigator) || !navigator.serviceWorker) {
    return null;
  }
  try {
    return await navigator.serviceWorker.register(swPath, { scope: "/" });
  } catch {
    return null;
  }
}

export async function clearMediaCache(cacheName = MEDIA_CACHE_NAME): Promise<boolean> {
  if (typeof caches === "undefined") {
    return false;
  }
  try {
    return await caches.delete(cacheName);
  } catch {
    return false;
  }
}

export async function getMediaCacheStats(
  cacheName = MEDIA_CACHE_NAME,
): Promise<MediaCacheStats> {
  if (typeof caches === "undefined") {
    return { entryCount: 0 };
  }
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    return { entryCount: keys.length };
  } catch {
    return { entryCount: 0 };
  }
}
