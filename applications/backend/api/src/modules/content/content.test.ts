import { describe, expect, it } from "vitest";
import { signAccessToken, generateEphemeralEd25519Keys } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { createMediaModule, createInMemoryMediaRepository } from "../media/media.router.js";
import { createContentModule, createInMemoryContentRepository } from "./content.router.js";

describe("content & media CMS module (WF-001, DR-002)", () => {
  it("denies skipping draft -> published, blocks publish without media/territory, and hides unpublished items from home experience", async () => {
    const keys = generateEphemeralEd25519Keys();
    const repo = createInMemoryContentRepository({
      rolesByUserId: new Map([
        ["11111111-1111-4111-8111-111111111111", ["content_editor", "reviewer_publisher"]],
        ["33333333-3333-4333-8333-333333333333", ["content_editor"]],
      ]),
    });
    const mediaRepo = createInMemoryMediaRepository({
      rolesByUserId: new Map([
        ["33333333-3333-4333-8333-333333333333", ["content_editor"]],
      ]),
    });

    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        PORT: "4000",
        DATABASE_URL: "postgresql://tongdontv:tongdontv_dev@localhost:15432/tongdontv",
        REDIS_URL: "redis://localhost:16379",
        LOG_LEVEL: "silent",
      }),
      postgresCheck: async () => true,
      redisCheck: async () => true,
      modulesDir: "__nonexistent_modules_dir__",
      extraModules: [
        createContentModule({
          repository: repo,
          jwtPublicKeyPem: keys.publicKeyPem,
        }),
        createMediaModule({
          repository: mediaRepo,
          jwtPublicKeyPem: keys.publicKeyPem,
        }),
      ],
    });

    const adminToken = signAccessToken(
      {
        sub: "11111111-1111-4111-8111-111111111111",
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["content_editor", "reviewer_publisher"],
        mfaVerified: true,
      },
      { privateKeyPem: keys.privateKeyPem },
    );
    const editorOnlyToken = signAccessToken(
      {
        sub: "33333333-3333-4333-8333-333333333333",
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["content_editor"],
        mfaVerified: true,
      },
      { privateKeyPem: keys.privateKeyPem },
    );

    const createdRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        slug: "stellar-drift",
        type: "movie",
        title: "Stellar Drift",
        synopsis: "Deep space thriller",
        maturityRating: "pg13",
      },
    });
    expect(createdRes.statusCode).toBe(201);
    const createdBody = createdRes.json();
    const titleId = createdBody.data.id as string;

    // DR-002: placing draft title into homepage experience must not expose it publicly
    const expRes = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/experience",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        platform: "all",
        publish: true,
        layoutJson: {
          hero: { titleId },
          rails: [{ id: "22222222-2222-4222-8222-222222222222", title: "Featured", titleIds: [titleId] }],
        },
      },
    });
    expect(expRes.statusCode).toBe(200);

    const homeBeforePublish = await app.inject({ method: "GET", url: "/api/v1/experience/home" });
    expect(homeBeforePublish.statusCode).toBe(200);
    expect(homeBeforePublish.json().rails[0].items).toEqual([]);

    // WF-001: cannot jump from draft directly to published
    const skipRes = await app.inject({
      method: "POST",
      url: `/api/v1/admin/titles/${titleId}/transition`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { targetStatus: "published" },
    });
    expect(skipRes.statusCode).toBe(400);

    // Move draft -> review, then attempt publish without media/territory -> blocked
    const reviewRes = await app.inject({
      method: "POST",
      url: `/api/v1/admin/titles/${titleId}/transition`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { targetStatus: "review" },
    });
    expect(reviewRes.statusCode).toBe(200);

    const blockedPublishRes = await app.inject({
      method: "POST",
      url: `/api/v1/admin/titles/${titleId}/transition`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { targetStatus: "published" },
    });
    expect(blockedPublishRes.statusCode).toBe(400);
    expect(blockedPublishRes.json().error.code).toBe("ERR_PUBLISH_BLOCKED");

    // content_editor cannot publish (DR-004 role separation)
    const editorPublishRes = await app.inject({
      method: "POST",
      url: `/api/v1/admin/titles/${titleId}/transition`,
      headers: { authorization: `Bearer ${editorOnlyToken}` },
      payload: { targetStatus: "published" },
    });
    expect(editorPublishRes.statusCode).toBe(403);

    // Optimistic version conflict on PATCH -> 409
    const staleUpdateRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/titles/${titleId}`,
      headers: { authorization: `Bearer ${editorOnlyToken}` },
      payload: {
        slug: "stellar-drift",
        type: "movie",
        title: "Updated",
        maturityRating: "pg13",
        version: 99,
      },
    });
    expect(staleUpdateRes.statusCode).toBe(409);

    // Media upload URL issuance
    mediaRepo.addKnownTitle(titleId);
    const uploadUrlRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/assets/upload-url",
      headers: { authorization: `Bearer ${editorOnlyToken}` },
      payload: {
        titleId,
        kind: "video_source",
        filename: "stellar.mp4",
        contentType: "video/mp4",
        byteSize: 1024000,
        checksum: "sha256:abc123",
      },
    });
    expect(uploadUrlRes.statusCode).toBe(201);
    expect(uploadUrlRes.json().uploadUrl).toContain("X-Amz-Signature=");

    await app.close();
  });
});
