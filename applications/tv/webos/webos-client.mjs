import { createTvFocusEngine } from "../poc/dpad-focus.mjs";

const WEBPACKED_KEY_MAP = new Map([
  [37, "ArrowLeft"],
  [38, "ArrowUp"],
  [39, "ArrowRight"],
  [40, "ArrowDown"],
  [13, "Enter"],
  [27, "Escape"],
  [8, "Back"],
  [461, "Back"],
  [415, "MediaPlay"],
  [19, "MediaPause"],
  [412, "MediaRewind"],
  [417, "MediaFastForward"],
]);

/** Maps webOS Magic/Standard RCU keyCode values and standard DOM keys into canonical actions. */
export function normalizeWebOsKey(event) {
  if (event && typeof event.keyCode === "number" && WEBPACKED_KEY_MAP.has(event.keyCode)) {
    return WEBPACKED_KEY_MAP.get(event.keyCode);
  }
  const key = event?.key ?? "";
  if (key === "Backspace" || key === "Escape" || key === "GoBack") return "Back";
  if (key === "Select") return "Enter";
  return key || "Unknown";
}

/** Redacts signed stream URLs and query credentials before showing or logging TV errors (DR-005). */
export function sanitizeTvError(error) {
  const raw = typeof error === "string" ? error : String(error?.message ?? error ?? "");
  return raw
    .replace(/https?:\/\/\S+/gi, "[STREAM_URL_REDACTED]")
    .replace(/(?:token|sig|signature|secret|key)=[^&\s]+/gi, "[REDACTED]");
}

/** Validates LG webOS MSE/EME capabilities cleanly, falling back to MediaMTX sandbox streams per ADR-009. */
export function validateWebOsCapabilities({ mediaSourceSupported = false, emeKeySystems = [] } = {}) {
  const normalizedEme = Array.isArray(emeKeySystems) ? emeKeySystems : [];
  let drmMode = "clear-mediamtx-sandbox";
  if (normalizedEme.includes("com.widevine.alpha")) {
    drmMode = "widevine";
  } else if (normalizedEme.includes("com.microsoft.playready")) {
    drmMode = "playready";
  }
  return {
    platform: "lg_webos",
    protocol: mediaSourceSupported ? "hls" : "native-hls",
    drmMode,
    mediaSourceSupported: Boolean(mediaSourceSupported),
  };
}

export function createWebOsTvAppController({
  apiBaseUrl = "http://127.0.0.1:4000",
  fetchImpl = globalThis.fetch,
} = {}) {
  let rails = [];
  let focusEngine = createTvFocusEngine({ rails: [] });
  let accessToken = null;
  let user = null;
  let profiles = [];
  let activeProfile = null;
  let registeredDevice = null;
  let playbackSession = null;
  let sessionExpired = false;
  let errorMessage = null;
  let activationCode = null;

  async function apiJson(path, init = {}) {
    const headers = {
      "content-type": "application/json",
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      ...(init.headers ?? {}),
    };
    const res = await fetchImpl(`${apiBaseUrl}${path}`, { ...init, headers });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = sanitizeTvError(body?.error?.message ?? `HTTP ${res.status}`);
      if (res.status === 401) {
        accessToken = null;
        playbackSession = null;
        sessionExpired = true;
      }
      errorMessage = msg;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return body;
  }

  return {
    getState() {
      return {
        authenticated: Boolean(accessToken),
        sessionExpired,
        user,
        profiles,
        activeProfile,
        registeredDevice,
        playbackSession,
        activeOverlay: focusEngine.getActiveOverlay(),
        focusedPosition: focusEngine.getFocusedPosition(),
        focusedItem: focusEngine.getFocusedItem(),
        activationCode,
        errorMessage,
      };
    },

    setExperience(experience) {
      rails = Array.isArray(experience?.rails) ? experience.rails : [];
      focusEngine = createTvFocusEngine({
        rails: rails.map((r) => ({ id: r.id, items: r.items })),
      });
    },

    openOverlay(name) {
      focusEngine.openOverlay(name);
    },

    handleRemoteKey(event) {
      const normalized = normalizeWebOsKey(event);
      return focusEngine.handleKey(normalized);
    },

    beginDeviceCodePairing(seed = "TDTV-9042") {
      activationCode = seed;
      return activationCode;
    },

    selectProfile(profileId) {
      const match = profiles.find((p) => p.id === profileId);
      if (match) activeProfile = match;
      return activeProfile;
    },

    async activateWithCredentials({ email, password }) {
      errorMessage = null;
      const login = await apiJson("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      accessToken = login.tokens?.accessToken ?? null;
      user = login.user ?? null;
      sessionExpired = false;
      activationCode = null;

      const profRes = await apiJson("/api/v1/profiles", { method: "GET" });
      profiles = Array.isArray(profRes.data) ? profRes.data : [];
      activeProfile = profiles[0] ?? null;

      const devRes = await apiJson("/api/v1/devices", {
        method: "POST",
        body: JSON.stringify({
          fingerprint: "webos-tv-1",
          platform: "webos",
          displayName: "LG webOS TV",
        }),
      });
      registeredDevice = devRes.data ?? devRes;
      return this.getState();
    },

    async loadHomeExperience() {
      const query = activeProfile?.id
        ? `?platform=tv&profileId=${encodeURIComponent(activeProfile.id)}`
        : "?platform=tv";
      const exp = await apiJson(`/api/v1/experience/home${query}`, { method: "GET" });
      this.setExperience(exp);
      return exp;
    },

    async startPlayback(titleId) {
      if (!accessToken || !activeProfile || !registeredDevice?.id) {
        errorMessage = "Activate TV, select a profile, and register this display before watching.";
        return null;
      }
      errorMessage = null;
      try {
        const grant = await apiJson("/api/v1/playback/authorize", {
          method: "POST",
          body: JSON.stringify({
            titleId,
            profileId: activeProfile.id,
            deviceId: registeredDevice.id,
            preferredProtocol: "hls",
          }),
        });
        playbackSession = grant;
        focusEngine.openOverlay("player");
        return grant;
      } catch {
        return null;
      }
    },

    async stopPlayback(positionSeconds = 0) {
      if (playbackSession?.sessionId && accessToken) {
        await apiJson("/api/v1/playback/stop", {
          method: "POST",
          body: JSON.stringify({
            sessionId: playbackSession.sessionId,
            positionSeconds,
          }),
        }).catch(() => {});
      }
      playbackSession = null;
      focusEngine.handleKey("Back");
    },
  };
}

/**
 * Bounded LRU/FIFO media cache for LG webOS posters, backdrops, and thumbnails.
 * Uses CacheStorage when available on webOS Chromium and falls back to an
 * in-memory bounded Map for headless/Node environments.
 */
export function createWebOsMediaCache({
  cacheName = "tongdon-webos-media-v1",
  maxEntries = 250,
  fetchImpl = globalThis.fetch,
  cachesImpl = globalThis.caches,
} = {}) {
  const memoryFallback = new Map();

  function touchMemory(url, response) {
    if (memoryFallback.has(url)) {
      memoryFallback.delete(url);
    }
    memoryFallback.set(url, response);
    while (memoryFallback.size > maxEntries) {
      const oldestKey = memoryFallback.keys().next().value;
      memoryFallback.delete(oldestKey);
    }
  }

  return {
    cacheName,
    maxEntries,

    async get(url) {
      if (!url || typeof url !== "string") return null;

      if (cachesImpl && typeof cachesImpl.open === "function") {
        const cache = await cachesImpl.open(cacheName);
        const cached = await cache.match(url);
        try {
          const networkRes = await fetchImpl(url);
          if (networkRes && networkRes.ok) {
            await cache.put(url, networkRes.clone());
            const keys = await cache.keys();
            const excess = keys.length - maxEntries;
            for (let i = 0; i < excess; i += 1) {
              await cache.delete(keys[i]);
            }
            return networkRes;
          }
        } catch {
          if (cached) return cached;
          return null;
        }
        return cached ?? null;
      }

      const cachedMem = memoryFallback.get(url) ?? null;
      try {
        const networkRes = await fetchImpl(url);
        if (networkRes && networkRes.ok) {
          touchMemory(url, networkRes.clone ? networkRes.clone() : networkRes);
          return networkRes;
        }
      } catch {
        if (cachedMem) {
          touchMemory(url, cachedMem);
          return cachedMem;
        }
        return null;
      }
      return cachedMem;
    },

    async clear() {
      memoryFallback.clear();
      if (cachesImpl && typeof cachesImpl.delete === "function") {
        return cachesImpl.delete(cacheName);
      }
      return true;
    },

    size() {
      return memoryFallback.size;
    },
  };
}
