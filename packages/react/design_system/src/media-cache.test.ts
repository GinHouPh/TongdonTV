import { describe, expect, it, vi } from "vitest";
import {
  clearMediaCache,
  getMediaCacheStats,
  isMediaAssetRequest,
  MEDIA_CACHE_MAX_ENTRIES,
  MEDIA_CACHE_NAME,
  registerMediaCacheServiceWorker,
} from "./media-cache.js";

describe("web media cache helpers", () => {
  it("identifies poster, backdrop, and upload image requests", () => {
    expect(isMediaAssetRequest("https://cdn.example.com/posters/movie.webp")).toBe(true);
    expect(isMediaAssetRequest("https://cdn.example.com/uploads/backdrop-1")).toBe(true);
    expect(isMediaAssetRequest("https://cdn.example.com/api/v1/titles", "image")).toBe(true);
    expect(isMediaAssetRequest("https://cdn.example.com/api/v1/titles", "fetch")).toBe(false);
    expect(isMediaAssetRequest("data:image/png;base64,AAA", "image")).toBe(false);
    expect(MEDIA_CACHE_MAX_ENTRIES).toBe(500);
  });

  it("registers service worker and manages CacheStorage entries safely", async () => {
    const registerMock = vi.fn().mockResolvedValue({ scope: "/" });
    Object.defineProperty(globalThis.navigator, "serviceWorker", {
      value: { register: registerMock },
      configurable: true,
    });

    const reg = await registerMediaCacheServiceWorker();
    expect(registerMock).toHaveBeenCalledWith("/media-cache-sw.js", { scope: "/" });
    expect(reg).toEqual({ scope: "/" });

    const keysMock = vi.fn().mockResolvedValue(["a", "b"]);
    const deleteMock = vi.fn().mockResolvedValue(true);
    vi.stubGlobal("caches", {
      open: vi.fn().mockResolvedValue({ keys: keysMock }),
      delete: deleteMock,
    });

    const stats = await getMediaCacheStats();
    expect(stats.entryCount).toBe(2);

    const cleared = await clearMediaCache();
    expect(cleared).toBe(true);
    expect(deleteMock).toHaveBeenCalledWith(MEDIA_CACHE_NAME);

    vi.unstubAllGlobals();
  });
});
