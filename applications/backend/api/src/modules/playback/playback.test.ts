import { Writable } from "node:stream";
import { describe, expect, it } from "vitest";
import { MediaMtxStreamingAdapter } from "@tongdontv/services/streaming";
import { generateEphemeralEd25519Keys, signAccessToken } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { createPlaybackModule, createInMemoryPlaybackRepository } from "./playback.router.js";

describe("playback authorization engine (DR-001, WF-002, ARCH-20, DR-005)", () => {
  const viewerId = "11111111-1111-4111-8111-111111111111";
  const adminId = "22222222-2222-4222-8222-222222222222";
  const profileAdultId = "33333333-3333-4333-8333-333333333333";
  const profileKidsId = "44444444-4444-4444-8444-444444444444";
  const device1Id = "55555555-5555-4555-8555-555555555555";
  const device2Id = "66666666-6666-4666-8666-666666666666";
  const publishedTitleId = "77777777-7777-4777-8777-777777777777";
  const draftTitleId = "88888888-8888-4888-8888-888888888888";

  it("enforces DR-001 allow/deny, concurrency limit with Redis fallback, admin preview audit, and log redaction", async () => {
    const keys = generateEphemeralEd25519Keys();
    const logLines: string[] = [];
    const logSink = new Writable({
      write(chunk, _enc, cb) {
        logLines.push(chunk.toString("utf8"));
        cb();
      },
    });

    const repo = createInMemoryPlaybackRepository({
      rolesByUserId: new Map([
        [viewerId, ["viewer"]],
        [adminId, ["content_editor", "reviewer_publisher"]],
      ]),
      profiles: [
        { id: profileAdultId, userId: viewerId, maturityRating: "adult", isKids: false },
        { id: profileKidsId, userId: viewerId, maturityRating: "pg", isKids: true },
      ],
      devices: [
        { id: device1Id, userId: viewerId, revokedAt: null },
        { id: device2Id, userId: viewerId, revokedAt: null },
      ],
      titles: [
        {
          id: publishedTitleId,
          slug: "night-horizon",
          type: "movie",
          title: "Night Horizon",
          synopsis: "Restricted thriller",
          maturityRating: "r",
          editorialStatus: "published",
          publishAt: null,
          allowedCountries: new Set(["US"]),
          videoStorageKey: "packaged/night-horizon/master.m3u8",
          captions: [{ language: "en", label: "English", url: "https://cdn.local/en.vtt" }],
        },
        {
          id: draftTitleId,
          slug: "unreleased-cut",
          type: "movie",
          title: "Unreleased Cut",
          synopsis: "Internal draft",
          maturityRating: "pg13",
          editorialStatus: "draft",
          publishAt: null,
          allowedCountries: new Set(["US"]),
          videoStorageKey: "packaged/unreleased/master.m3u8",
          captions: [],
        },
      ],
      entitlements: [],
    });

    const adapter = new MediaMtxStreamingAdapter({
      baseUrl: "http://localhost:8888",
      signingSecret: "playback_hmac_secret_123",
    });

    // Simulate broken Redis client so ARCH-20 fallback to PostgreSQL/repo lease tracking triggers seamlessly
    const failingRedisStore = {
      async acquireOrRenewLease(): Promise<{ allowed: boolean }> {
        throw new Error("ECONNREFUSED Redis down");
      },
      async releaseLease(): Promise<void> {
        throw new Error("ECONNREFUSED Redis down");
      },
    };

    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        PORT: "4000",
        DATABASE_URL: "postgresql://tongdontv:tongdontv_dev@localhost:15432/tongdontv",
        REDIS_URL: "redis://localhost:16379",
        LOG_LEVEL: "info",
      }),
      postgresCheck: async () => true,
      redisCheck: async () => false,
      logDestination: logSink,
      modulesDir: "__nonexistent_modules_dir__",
      extraModules: [
        createPlaybackModule({
          repository: repo,
          adapter,
          leaseStore: failingRedisStore,
          jwtPublicKeyPem: keys.publicKeyPem,
        }),
      ],
    });

    const viewerToken = signAccessToken(
      {
        sub: viewerId,
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["viewer"],
        mfaVerified: true,
      },
      { privateKeyPem: keys.privateKeyPem },
    );
    const adminToken = signAccessToken(
      {
        sub: adminId,
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["content_editor", "reviewer_publisher"],
        mfaVerified: true,
      },
      { privateKeyPem: keys.privateKeyPem },
    );

    // 1. Missing entitlement -> 403
    const noEnt = await app.inject({
      method: "POST",
      url: "/api/v1/playback/authorize",
      headers: { authorization: `Bearer ${viewerToken}`, "x-country-code": "US" },
      payload: { titleId: publishedTitleId, profileId: profileAdultId, deviceId: device1Id },
    });
    expect(noEnt.statusCode).toBe(403);

    // Grant active subscription entitlement with maxConcurrentStreams = 1
    repo.grantEntitlement({
      userId: viewerId,
      scopeType: "plan",
      scopeId: "99999999-9999-4999-8999-999999999999",
      maxConcurrentStreams: 1,
    });

    // 2. Geo-blocked country (JP) -> 403
    const geoDenied = await app.inject({
      method: "POST",
      url: "/api/v1/playback/authorize",
      headers: { authorization: `Bearer ${viewerToken}`, "x-country-code": "JP" },
      payload: { titleId: publishedTitleId, profileId: profileAdultId, deviceId: device1Id },
    });
    expect(geoDenied.statusCode).toBe(403);

    // 3. Kids profile trying R-rated movie -> 403
    const maturityDenied = await app.inject({
      method: "POST",
      url: "/api/v1/playback/authorize",
      headers: { authorization: `Bearer ${viewerToken}`, "x-country-code": "US" },
      payload: { titleId: publishedTitleId, profileId: profileKidsId, deviceId: device1Id },
    });
    expect(maturityDenied.statusCode).toBe(403);

    // 4. Consumer authorized under ARCH-20 Redis-down fallback -> 200
    const okRes = await app.inject({
      method: "POST",
      url: "/api/v1/playback/authorize",
      headers: { authorization: `Bearer ${viewerToken}`, "x-country-code": "US" },
      payload: {
        titleId: publishedTitleId,
        profileId: profileAdultId,
        deviceId: device1Id,
        preferredProtocol: "hls",
      },
    });
    expect(okRes.statusCode).toBe(200);
    const authBody = okRes.json();
    expect(authBody.heartbeatIntervalSec).toBe(30);
    expect(authBody.streamUrl).toContain("token=");

    // 5. Second concurrent device when maxConcurrentStreams = 1 -> 403
    const concDenied = await app.inject({
      method: "POST",
      url: "/api/v1/playback/authorize",
      headers: { authorization: `Bearer ${viewerToken}`, "x-country-code": "US" },
      payload: { titleId: publishedTitleId, profileId: profileAdultId, deviceId: device2Id },
    });
    expect(concDenied.statusCode).toBe(403);

    // 6. Heartbeat saves watch progress + Stop releases concurrency lease -> second device allowed
    const hbRes = await app.inject({
      method: "POST",
      url: "/api/v1/playback/heartbeat",
      headers: { authorization: `Bearer ${viewerToken}` },
      payload: { sessionId: authBody.sessionId, positionSeconds: 45, durationSeconds: 1200 },
    });
    expect(hbRes.statusCode).toBe(200);

    const cwRes = await app.inject({
      method: "GET",
      url: `/api/v1/me/continue-watching?profileId=${profileAdultId}`,
      headers: { authorization: `Bearer ${viewerToken}` },
    });
    expect(cwRes.statusCode).toBe(200);
    expect(cwRes.json().data.length).toBe(1);
    expect(cwRes.json().data[0].positionSeconds).toBe(45);

    const stopRes = await app.inject({
      method: "POST",
      url: "/api/v1/playback/stop",
      headers: { authorization: `Bearer ${viewerToken}` },
      payload: { sessionId: authBody.sessionId, positionSeconds: 50 },
    });
    expect(stopRes.statusCode).toBe(204);

    const okAfterStop = await app.inject({
      method: "POST",
      url: "/api/v1/playback/authorize",
      headers: { authorization: `Bearer ${viewerToken}`, "x-country-code": "US" },
      payload: { titleId: publishedTitleId, profileId: profileAdultId, deviceId: device2Id },
    });
    expect(okAfterStop.statusCode).toBe(200);

    // 7. Admin preview playback on draft title <= 5 min + AuditEvent (DR-001 / DR-004)
    const previewRes = await app.inject({
      method: "POST",
      url: `/api/v1/admin/titles/${draftTitleId}/preview-playback`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { preferredProtocol: "hls" },
    });
    expect(previewRes.statusCode).toBe(200);
    expect(repo.auditEvents.some((e) => e.action === "cms.title.preview_playback")).toBe(true);

    // DR-005: signed stream URL tokens must never appear in emitted logs
    const combinedLogs = logLines.join("\n");
    expect(combinedLogs).not.toContain("token=");
    expect(combinedLogs).not.toContain(authBody.streamUrl);

    await app.close();
  });
});
