import crypto from "node:crypto";
import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { signAccessToken } from "@tongdontv/services/identity";
import { createCommerceRouter, createInMemoryCommerceRepository } from "../commerce/commerce.router.js";
import { createContentRouter, createInMemoryContentRepository } from "../content/content.router.js";
import { createIdentityRouter } from "./identity.router.js";
import { createInMemoryIdentityRepository } from "./identity.repository.js";
import { createMediaRouter, createInMemoryMediaRepository } from "../media/media.router.js";

function makeTestKeys() {
  return generateKeyPairSync("ed25519", {
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
}

describe("TASK-031 CR-006 Admin Operational Endpoints (unit)", () => {
  it("lists masked providers, inspects user profiles/devices/billing, summarizes titles/commerce, and lists/retries media jobs", async () => {
    const keys = makeTestKeys();
    const encKey = crypto.randomBytes(32).toString("base64");
    const identityRepo = createInMemoryIdentityRepository(encKey);
    const contentRepo = createInMemoryContentRepository();
    const mediaRepo = createInMemoryMediaRepository();
    const commerceRepo = createInMemoryCommerceRepository({
      plans: [
        {
          id: crypto.randomUUID(),
          code: "std",
          name: "Standard",
          billingInterval: "monthly",
          priceMinor: 999,
          currency: "USD",
          maxConcurrentStreams: 2,
          maxDevices: 5,
          trialDays: 0,
          isActive: true,
        },
      ],
    });

    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        PORT: "4000",
        DATABASE_URL: "postgresql://tongdontv:tongdontv_dev@localhost:5432/tongdontv",
        REDIS_URL: "redis://localhost:6379",
        JWT_PRIVATE_KEY: keys.privateKey,
        JWT_PUBLIC_KEY: keys.publicKey,
        APP_ENCRYPTION_KEY: encKey,
        LOG_LEVEL: "silent",
      }),
      postgresCheck: async () => true,
      redisCheck: async () => true,
      modulesDir: "__nonexistent_modules_dir__",
      extraModules: [
        {
          name: "identity",
          prefix: "/",
          register: createIdentityRouter({
            repository: identityRepo,
            jwtPrivateKeyPem: keys.privateKey,
            jwtPublicKeyPem: keys.publicKey,
            appEncryptionKey: encKey,
          }),
        },
        {
          name: "content",
          prefix: "/",
          register: createContentRouter({
            repository: contentRepo,
            jwtPublicKeyPem: keys.publicKey,
          }),
        },
        {
          name: "media",
          prefix: "/",
          register: createMediaRouter({
            repository: mediaRepo,
            jwtPublicKeyPem: keys.publicKey,
          }),
        },
        {
          name: "commerce",
          prefix: "/",
          register: createCommerceRouter({
            repository: commerceRepo,
            jwtPublicKeyPem: keys.publicKey,
          }),
        },
      ],
    });

    try {
      const superToken = signAccessToken(
        {
          sub: crypto.randomUUID(),
          tenantId: "00000000-0000-0000-0000-000000000001",
          roles: ["super_admin"],
          mfaVerified: true,
        },
        { privateKeyPem: keys.privateKey },
      );
      const editorToken = signAccessToken(
        {
          sub: crypto.randomUUID(),
          tenantId: "00000000-0000-0000-0000-000000000001",
          roles: ["content_editor"],
          mfaVerified: true,
        },
        { privateKeyPem: keys.privateKey },
      );

      // 1. Seed a provider and verify GET /admin/providers masks secrets
      const providerId = crypto.randomUUID();
      await app.inject({
        method: "PUT",
        url: `/api/v1/admin/providers/${providerId}`,
        headers: { authorization: `Bearer ${superToken}` },
        payload: {
          adapterKey: "mediamtx",
          config: { baseUrl: "http://localhost:8888", signingSecret: "raw-hmac-secret" },
          isActive: true,
        },
      });

      const deniedProviders = await app.inject({
        method: "GET",
        url: "/api/v1/admin/providers",
        headers: { authorization: `Bearer ${editorToken}` },
      });
      expect(deniedProviders.statusCode).toBe(403);

      const listProviders = await app.inject({
        method: "GET",
        url: "/api/v1/admin/providers",
        headers: { authorization: `Bearer ${superToken}` },
      });
      expect(listProviders.statusCode).toBe(200);
      expect(listProviders.body).not.toContain("raw-hmac-secret");
      const providersPayload = listProviders.json() as {
        data: Array<{ id: string; adapterKey: string; config: Record<string, unknown> }>;
      };
      expect(providersPayload.data[0]?.adapterKey).toBe("mediamtx");
      expect(providersPayload.data[0]?.config.signingSecret).toBe("••••");

      // 2. Register a customer + device, verify GET /admin/users/:id & /billing
      const regRes = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        payload: {
          email: "cust-detail@tongdontv.local",
          password: "StrongPassword!12345",
          displayName: "Main Profile",
        },
      });
      expect(regRes.statusCode).toBe(201);
      const regBody = regRes.json() as {
        user: { id: string };
        tokens: { accessToken: string };
      };
      const userId = regBody.user.id;
      await app.inject({
        method: "POST",
        url: "/api/v1/devices",
        headers: { authorization: `Bearer ${regBody.tokens.accessToken}` },
        payload: { fingerprint: "fp-cust-1", platform: "web", displayName: "Chrome" },
      });

      const userDetail = await app.inject({
        method: "GET",
        url: `/api/v1/admin/users/${userId}`,
        headers: { authorization: `Bearer ${superToken}` },
      });
      expect(userDetail.statusCode).toBe(200);
      const detailJson = userDetail.json() as {
        user: { id: string; email: string };
        profiles: Array<{ displayName: string }>;
      };
      expect(detailJson.user.email).toBe("cust-detail@tongdontv.local");
      expect(detailJson.profiles.length).toBeGreaterThanOrEqual(1);

      const userBilling = await app.inject({
        method: "GET",
        url: `/api/v1/admin/users/${userId}/billing`,
        headers: { authorization: `Bearer ${superToken}` },
      });
      expect(userBilling.statusCode).toBe(200);
      expect(userBilling.json()).toEqual({
        subscriptions: [],
        entitlements: [],
        transactions: [],
        refunds: [],
      });

      const commerceSummary = await app.inject({
        method: "GET",
        url: "/api/v1/admin/commerce/summary",
        headers: { authorization: `Bearer ${superToken}` },
      });
      expect(commerceSummary.statusCode).toBe(200);
      expect(commerceSummary.json()).toEqual({
        activeSubscriptions: 0,
        totalTransactions: 0,
        totalRefunds: 0,
      });

      // 3. Create title, verify GET /admin/titles/summary
      const titleRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/titles",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          slug: "admin-summary-film",
          type: "movie",
          title: "Admin Summary Film",
          maturityRating: "pg13",
        },
      });
      const titleId = (titleRes.json() as { data: { id: string } }).data.id;
      mediaRepo.addKnownTitle(titleId);

      const titleSummary = await app.inject({
        method: "GET",
        url: "/api/v1/admin/titles/summary",
        headers: { authorization: `Bearer ${editorToken}` },
      });
      expect(titleSummary.statusCode).toBe(200);
      const tsJson = titleSummary.json() as { total: number; byStatus: Record<string, number> };
      expect(tsJson.total).toBe(1);
      expect(tsJson.byStatus.draft).toBe(1);

      // 4. Create video_source upload, mark failed in memory, list & retry via /admin/jobs
      await app.inject({
        method: "POST",
        url: "/api/v1/admin/assets/upload-url",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          titleId,
          kind: "video_source",
          filename: "source.mp4",
          contentType: "video/mp4",
          byteSize: 1024,
          checksum: "sha256:abc",
        },
      });

      const jobsRes = await app.inject({
        method: "GET",
        url: "/api/v1/admin/jobs",
        headers: { authorization: `Bearer ${editorToken}` },
      });
      expect(jobsRes.statusCode).toBe(200);
      const jobsJson = jobsRes.json() as {
        data: Array<{ id: string; status: string; attempts: number }>;
      };
      expect(jobsJson.data.length).toBe(1);
      const jobId = jobsJson.data[0]!.id;

      mediaRepo.markJobFailedForTest(jobId, "FFmpeg exited 1");
      const retryRes = await app.inject({
        method: "POST",
        url: `/api/v1/admin/jobs/${jobId}/retry`,
        headers: { authorization: `Bearer ${editorToken}` },
      });
      expect(retryRes.statusCode).toBe(200);
      const retried = retryRes.json() as { data: { status: string; attempts: number } };
      expect(retried.data.status).toBe("queued");
      expect(retried.data.attempts).toBe(1);
    } finally {
      await app.close();
    }
  });
});
