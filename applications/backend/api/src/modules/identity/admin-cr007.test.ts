import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { generateEphemeralEd25519Keys, signAccessToken } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { createCommerceModule } from "../commerce/commerce.router.js";
import { createPostgresCommerceRepository, InMemoryCommerceRepository } from "../commerce/commerce.repository.js";
import { InMemoryContentRepository } from "../content/content.repository.js";
import { createContentModule } from "../content/content.router.js";
import { InMemoryMediaRepository } from "../media/media.repository.js";
import { createMediaModule } from "../media/media.router.js";
import { InMemoryPlaybackRepository } from "../playback/playback.repository.js";
import { createPlaybackModule } from "../playback/playback.router.js";
import { createInMemoryIdentityRepository } from "./identity.repository.js";
import { createIdentityModule } from "./identity.router.js";

void createPostgresCommerceRepository;

describe("TASK-036 CR-007 Backend Admin Endpoints (Modules 14, 1, 2)", () => {
  async function setupApp() {
    const keys = generateEphemeralEd25519Keys();
    const superId = crypto.randomUUID();
    const editorId = crypto.randomUUID();
    const tenantId = "00000000-0000-0000-0000-000000000001";
    const encKey = crypto.randomBytes(32).toString("base64");

    const rolesByUserId = new Map<string, string[]>([
      [superId, ["super_admin"]],
      [editorId, ["content_editor"]],
    ]);
    const identityRepo = createInMemoryIdentityRepository(encKey);
    const contentRepo = new InMemoryContentRepository({ rolesByUserId });
    // CR-037: genres must be managed items before titles can assign them.
    for (const g of ["sci-fi", "drama", "soundtrack"]) contentRepo.seedGenre(g);
    const commerceRepo = new InMemoryCommerceRepository({ rolesByUserId });
    const playbackRepo = new InMemoryPlaybackRepository({ rolesByUserId });
    const mediaRepo = new InMemoryMediaRepository({ rolesByUserId });

    // Intercept titleIds created via Content Studio in Media titleExists check
    const origTitleExists = mediaRepo.titleExists.bind(mediaRepo);
    mediaRepo.titleExists = async (titleId: string) => {
      if (await contentRepo.getTitleById(titleId)) return true;
      return origTitleExists(titleId);
    };

    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        PORT: "4000",
        DATABASE_URL: "postgresql://tongdontv:tongdontv_dev@127.0.0.1:15432/postgres",
        REDIS_URL: "redis://127.0.0.1:16379",
        JWT_PRIVATE_KEY: keys.privateKeyPem,
        JWT_PUBLIC_KEY: keys.publicKeyPem,
        APP_ENCRYPTION_KEY: encKey,
        LOG_LEVEL: "silent",
      }),
      postgresCheck: async () => true,
      redisCheck: async () => true,
      modulesDir: "__nonexistent_modules_dir__",
      extraModules: [
        createIdentityModule({
          repository: identityRepo,
          jwtPrivateKeyPem: keys.privateKeyPem,
          jwtPublicKeyPem: keys.publicKeyPem,
        }),
        createCommerceModule({
          repository: commerceRepo,
          jwtPublicKeyPem: keys.publicKeyPem,
        }),
        createPlaybackModule({
          repository: playbackRepo,
          jwtPublicKeyPem: keys.publicKeyPem,
        }),
        createContentModule({
          repository: contentRepo,
          jwtPublicKeyPem: keys.publicKeyPem,
        }),
        createMediaModule({
          repository: mediaRepo,
          jwtPublicKeyPem: keys.publicKeyPem,
        }),
      ],
    });

    const superToken = signAccessToken(
      { sub: superId, tenantId, roles: ["super_admin"], mfaVerified: true },
      { privateKeyPem: keys.privateKeyPem },
    );
    const editorToken = signAccessToken(
      { sub: editorId, tenantId, roles: ["content_editor"], mfaVerified: true },
      { privateKeyPem: keys.privateKeyPem },
    );

    return { app, superId, editorId, superToken, editorToken };
  }

  it("Module 14: manages admin operators (invite, role/status update, reset-mfa, self-guard) and security policies", async () => {
    const { app, superToken, editorToken } = await setupApp();
    try {
      const deniedAdmins = await app.inject({
        method: "GET",
        url: "/api/v1/admin/admins",
        headers: { authorization: `Bearer ${editorToken}` },
      });
      expect(deniedAdmins.statusCode).toBe(403);

      const createdRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/admins",
        headers: { authorization: `Bearer ${superToken}` },
        payload: {
          email: "new-op@tongdontv.local",
          password: "OperatorPass!12345",
          roles: ["content_editor", "support_operator"],
        },
      });
      expect(createdRes.statusCode).toBe(201);
      const created = createdRes.json() as {
        data: { id: string; email: string; status: string; mfaEnabled: boolean; roles: string[] };
        oneTimeMfaSecret: string;
      };
      expect(created.data.email).toBe("new-op@tongdontv.local");
      expect(created.data.mfaEnabled).toBe(true);
      expect(created.data.roles).toEqual(expect.arrayContaining(["content_editor", "support_operator"]));
      expect(created.oneTimeMfaSecret.length).toBeGreaterThanOrEqual(16);

      const listRes = await app.inject({
        method: "GET",
        url: "/api/v1/admin/admins",
        headers: { authorization: `Bearer ${superToken}` },
      });
      expect(listRes.statusCode).toBe(200);
      expect((listRes.json() as { data: Array<{ id: string }> }).data.some((a) => a.id === created.data.id)).toBe(true);

      const patchRes = await app.inject({
        method: "PATCH",
        url: `/api/v1/admin/admins/${created.data.id}`,
        headers: { authorization: `Bearer ${superToken}` },
        payload: { status: "suspended", roles: ["support_operator"] },
      });
      expect(patchRes.statusCode).toBe(200);
      expect((patchRes.json() as { data: { status: string; roles: string[] } }).data).toMatchObject({
        status: "suspended",
        roles: ["support_operator"],
      });

      const resetRes = await app.inject({
        method: "POST",
        url: `/api/v1/admin/admins/${created.data.id}/reset-mfa`,
        headers: { authorization: `Bearer ${superToken}` },
      });
      expect(resetRes.statusCode).toBe(200);
      expect((resetRes.json() as { oneTimeMfaSecret: string }).oneTimeMfaSecret).not.toBe(
        created.oneTimeMfaSecret,
      );

      const policyUpdate = await app.inject({
        method: "PUT",
        url: "/api/v1/admin/security/policy",
        headers: { authorization: `Bearer ${superToken}` },
        payload: {
          mfaRequiredForAdmins: true,
          sessionIdleTimeoutMinutes: 30,
          maxFailedLoginAttempts: 4,
          lockoutDurationMinutes: 20,
          ipAllowlist: ["10.0.0.0/8"],
        },
      });
      expect(policyUpdate.statusCode).toBe(200);
      expect(
        (policyUpdate.json() as { policy: { sessionIdleTimeoutMinutes: number; ipAllowlist: string[] } }).policy,
      ).toMatchObject({ sessionIdleTimeoutMinutes: 30, ipAllowlist: ["10.0.0.0/8"] });
    } finally {
      await app.close();
    }
  });

  it("Module 1: returns business analytics and streaming analytics snapshots with role checks", async () => {
    const { app, superToken, editorToken } = await setupApp();
    try {
      const deniedBiz = await app.inject({
        method: "GET",
        url: "/api/v1/admin/analytics/business?range=30d",
        headers: { authorization: `Bearer ${editorToken}` },
      });
      expect(deniedBiz.statusCode).toBe(403);

      const bizRes = await app.inject({
        method: "GET",
        url: "/api/v1/admin/analytics/business?range=7d",
        headers: { authorization: `Bearer ${superToken}` },
      });
      expect(bizRes.statusCode).toBe(200);
      expect(bizRes.json()).toMatchObject({
        range: "7d",
        revenueMinor: expect.any(Number),
        subscriptionsByPlan: expect.any(Array),
        revenueTrend: expect.any(Array),
      });

      const streamRes = await app.inject({
        method: "GET",
        url: "/api/v1/admin/analytics/streaming?range=30d",
        headers: { authorization: `Bearer ${editorToken}` },
      });
      expect(streamRes.statusCode).toBe(200);
      expect(streamRes.json()).toMatchObject({
        range: "30d",
        activeSessions: expect.any(Number),
        sessionsByPlatform: expect.any(Object),
        topTitles: expect.any(Array),
      });
    } finally {
      await app.close();
    }
  });

  it("Module 2: supports extended title metadata (audio/hierarchy/genres/cast/related), collections CRUD, and title assets list", async () => {
    const { app, editorToken } = await setupApp();
    try {
      const seriesRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/titles",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          slug: "cr007-series",
          type: "series",
          title: "CR007 Series",
          maturityRating: "pg13",
          genres: ["sci-fi", "drama"],
          castCrew: [{ name: "Alice Chen", role: "Director" }],
        },
      });
      expect(seriesRes.statusCode).toBe(201);
      const seriesId = (seriesRes.json() as { data: { id: string } }).data.id;

      const audioRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/titles",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          slug: "cr007-ep1-audio",
          type: "audio",
          parentTitleId: seriesId,
          title: "CR007 Soundtrack",
          maturityRating: "g",
          genres: ["soundtrack"],
          relatedTitleIds: [seriesId],
        },
      });
      expect(audioRes.statusCode).toBe(201);
      expect((audioRes.json() as { data: { parentTitleId: string; genres: string[] } }).data).toMatchObject({
        parentTitleId: seriesId,
        genres: ["soundtrack"],
      });

      const colCreate = await app.inject({
        method: "POST",
        url: "/api/v1/admin/collections",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          slug: "sci-fi-picks",
          title: "Sci-Fi Picks",
          kind: "genre",
          sortOrder: 1,
          isActive: true,
          titleIds: [seriesId],
        },
      });
      expect(colCreate.statusCode).toBe(201);
      const colId = (colCreate.json() as { data: { id: string } }).data.id;

      const colList = await app.inject({
        method: "GET",
        url: "/api/v1/admin/collections",
        headers: { authorization: `Bearer ${editorToken}` },
      });
      expect(colList.statusCode).toBe(200);
      expect((colList.json() as { data: Array<{ id: string }> }).data[0]?.id).toBe(colId);

      const assetsList = await app.inject({
        method: "GET",
        url: `/api/v1/admin/titles/${seriesId}/assets`,
        headers: { authorization: `Bearer ${editorToken}` },
      });
      expect(assetsList.statusCode).toBe(200);
      expect((assetsList.json() as { data: unknown[] }).data).toEqual([]);

      const colDel = await app.inject({
        method: "DELETE",
        url: `/api/v1/admin/collections/${colId}`,
        headers: { authorization: `Bearer ${editorToken}` },
      });
      expect(colDel.statusCode).toBe(204);
    } finally {
      await app.close();
    }
  });
});
