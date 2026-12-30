import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  createWebOsMediaCache,
  createWebOsTvAppController,
  normalizeWebOsKey,
  sanitizeTvError,
  validateWebOsCapabilities,
} from "./webos-client.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test("LG webOS remote key normalization & focus restoration across overlay close", () => {
  assert.equal(normalizeWebOsKey({ key: "Unidentified", keyCode: 461 }), "Back");
  assert.equal(normalizeWebOsKey({ key: "", keyCode: 39 }), "ArrowRight");
  assert.equal(normalizeWebOsKey({ key: "", keyCode: 13 }), "Enter");

  const ctrl = createWebOsTvAppController({ apiBaseUrl: "http://127.0.0.1:4000" });
  ctrl.setExperience({
    rails: [
      { id: "hero", items: [{ id: "t-1", slug: "orbit-zero", title: "Orbit Zero" }] },
      { id: "trending", items: [{ id: "t-2", slug: "solar-forge", title: "Solar Forge" }] },
    ],
  });

  ctrl.handleRemoteKey({ key: "ArrowDown" });
  assert.equal(ctrl.getState().focusedItem?.id, "t-2");

  ctrl.openOverlay("player");
  assert.equal(ctrl.getState().activeOverlay, "player");

  ctrl.handleRemoteKey({ key: "Unidentified", keyCode: 461 });
  assert.equal(ctrl.getState().activeOverlay, null);
  assert.equal(ctrl.getState().focusedItem?.id, "t-2");
});

test("LG webOS activation, profile gate, expired-session recovery, and authorized playback redaction", async () => {
  let expiredSessionTriggered = false;
  const fetchMock = async (url, init = {}) => {
    const pathname = new URL(url).pathname;
    if (pathname === "/api/v1/auth/login") {
      return new Response(
        JSON.stringify({
          user: { id: "u-tv-1", email: "tv@tongdontv.local", status: "active" },
          tokens: { accessToken: "at-tv-1", refreshToken: "rt-tv-1", expiresIn: 900 },
        }),
        { status: 200 },
      );
    }
    if (pathname === "/api/v1/profiles") {
      return new Response(
        JSON.stringify({
          data: [{ id: "prof-tv-1", displayName: "Living Room", maturityRating: "adult" }],
        }),
        { status: 200 },
      );
    }
    if (pathname === "/api/v1/devices" && init.method === "POST") {
      return new Response(
        JSON.stringify({ data: { id: "dev-webos-1", platform: "webos" } }),
        { status: 201 },
      );
    }
    if (pathname === "/api/v1/playback/authorize") {
      if (!expiredSessionTriggered) {
        expiredSessionTriggered = true;
        return new Response(
          JSON.stringify({
            error: {
              code: "ERR_AUTH_EXPIRED",
              message:
                "Token expired for http://localhost:8888/packaged/t-1/master.m3u8?token=tvsecret99&sig=bad",
            },
          }),
          { status: 401 },
        );
      }
      return new Response(
        JSON.stringify({
          sessionId: "sess-webos-1",
          protocol: "hls",
          streamUrl: "http://localhost:8888/packaged/t-1/master.m3u8?token=mediamtxsandbox",
          heartbeatIntervalSec: 30,
          captions: [],
        }),
        { status: 200 },
      );
    }
    return new Response(JSON.stringify({ data: [] }), { status: 200 });
  };

  const ctrl = createWebOsTvAppController({
    apiBaseUrl: "http://127.0.0.1:4000",
    fetchImpl: fetchMock,
  });

  await ctrl.activateWithCredentials({ email: "tv@tongdontv.local", password: "StrongPassword!123" });
  assert.equal(ctrl.getState().authenticated, true);
  assert.equal(ctrl.getState().activeProfile?.id, "prof-tv-1");

  // 401 expires session and forces re-activation cleanly without leaking signed URL params (DR-005).
  await ctrl.startPlayback("t-1");
  assert.equal(ctrl.getState().sessionExpired, true);
  assert.equal(ctrl.getState().authenticated, false);
  assert.equal(ctrl.getState().errorMessage.includes("tvsecret99"), false);

  // Re-activate & play succeeds with MediaMTX sandbox stream.
  await ctrl.activateWithCredentials({ email: "tv@tongdontv.local", password: "StrongPassword!123" });
  await ctrl.startPlayback("t-1");
  assert.equal(ctrl.getState().playbackSession?.sessionId, "sess-webos-1");
  assert.equal(
    sanitizeTvError("Failure at https://edge.local/stream.m3u8?token=abc&sig=xyz").includes("abc"),
    false,
  );
});

test("LG webOS capability probe and Content Store packaging manifest validate cleanly", () => {
  const cap = validateWebOsCapabilities({
    mediaSourceSupported: true,
    emeKeySystems: ["com.widevine.alpha"],
  });
  assert.equal(cap.protocol, "hls");
  assert.equal(cap.drmMode, "widevine");

  const fallback = validateWebOsCapabilities({
    mediaSourceSupported: true,
    emeKeySystems: [],
  });
  assert.equal(fallback.drmMode, "clear-mediamtx-sandbox");

  const appinfo = JSON.parse(fs.readFileSync(path.join(__dirname, "appinfo.json"), "utf8"));
  assert.equal(appinfo.id, "tv.tongdon.webos");
  assert.equal(appinfo.resolution, "1920x1080");
  assert.equal(appinfo.disableBackHistoryAPI, true);

  const storeManifest = JSON.parse(
    fs.readFileSync(path.join(__dirname, "packaging", "lg-content-store-manifest.json"), "utf8"),
  );
  assert.equal(storeManifest.platform, "lg_webos");
  assert.ok(storeManifest.supportedVersions.length > 0);
});

test("LG webOS media cache stores artwork, evicts LRU beyond maxEntries, and falls back offline", async () => {
  let offline = false;
  const fetchMock = async (url) => {
    if (offline) throw new Error("network down");
    return new Response(`bytes:${url}`, { status: 200 });
  };

  const cache = createWebOsMediaCache({
    maxEntries: 2,
    fetchImpl: fetchMock,
    cachesImpl: null,
  });

  const first = await cache.get("https://cdn.example.com/poster-1.jpg");
  assert.equal(await first.text(), "bytes:https://cdn.example.com/poster-1.jpg");
  await cache.get("https://cdn.example.com/poster-2.jpg");
  await cache.get("https://cdn.example.com/poster-3.jpg");
  assert.equal(cache.size(), 2);

  offline = true;
  const offlineHit = await cache.get("https://cdn.example.com/poster-3.jpg");
  assert.ok(offlineHit);
  const offlineMiss = await cache.get("https://cdn.example.com/poster-1.jpg");
  assert.equal(offlineMiss, null);

  await cache.clear();
  assert.equal(cache.size(), 0);
});
