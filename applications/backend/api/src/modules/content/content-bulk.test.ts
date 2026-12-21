import { describe, expect, it } from "vitest";
import { signAccessToken, generateEphemeralEd25519Keys } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { createContentModule, createInMemoryContentRepository } from "./content.router.js";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const EDITOR_ID = "33333333-3333-4333-8333-333333333333";
const MISSING_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

async function setup() {
  const keys = generateEphemeralEd25519Keys();
  const repo = createInMemoryContentRepository({
    rolesByUserId: new Map([
      [ADMIN_ID, ["content_editor", "reviewer_publisher"]],
      [EDITOR_ID, ["content_editor"]],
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
    extraModules: [createContentModule({ repository: repo, jwtPublicKeyPem: keys.publicKeyPem })],
  });

  const adminToken = signAccessToken(
    {
      sub: ADMIN_ID,
      tenantId: "00000000-0000-0000-0000-000000000001",
      roles: ["content_editor", "reviewer_publisher"],
      mfaVerified: true,
    },
    { privateKeyPem: keys.privateKeyPem },
  );
  const editorToken = signAccessToken(
    {
      sub: EDITOR_ID,
      tenantId: "00000000-0000-0000-0000-000000000001",
      roles: ["content_editor"],
      mfaVerified: true,
    },
    { privateKeyPem: keys.privateKeyPem },
  );

  return { app, repo, adminToken, editorToken };
}

async function seedTitle(
  repo: Awaited<ReturnType<typeof setup>>["repo"],
  slug: string,
  status: "draft" | "review" | "approved" | "published" = "draft",
) {
  const created = await repo.createTitle({
    slug,
    type: "movie",
    parentTitleId: null,
    title: slug,
    synopsis: null,
    maturityRating: "pg13",
    genres: [],
    castCrew: [],
    relatedTitleIds: [],
  });
  if (status !== "draft") {
    await repo.updateTitleStatus({ id: created.id, targetStatus: status, publishAt: null });
  }
  return created;
}

describe("bulk editorial transitions & bulk territorial rights", () => {
  it("applies WF-001 transition rules per title and reports per-id errors without aborting the batch", async () => {
    const { app, repo, adminToken } = await setup();
    const reviewTitle = await seedTitle(repo, "ready-for-approval", "review");
    const draftTitle = await seedTitle(repo, "still-draft", "draft");

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/bulk-transition",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        ids: [reviewTitle.id, draftTitle.id, MISSING_ID],
        targetStatus: "approved",
      },
    });
    expect(res.statusCode).toBe(200);
    const results = res.json().data as Array<{
      id: string;
      status: "updated" | "error";
      error?: string;
    }>;
    expect(results).toHaveLength(3);
    expect(results[0]).toEqual({ id: reviewTitle.id, status: "updated" });
    expect(results[1]?.status).toBe("error");
    expect(results[1]?.error).toMatch(/cannot transition directly from draft to approved/i);
    expect(results[2]?.status).toBe("error");
    expect(results[2]?.error).toMatch(/Title not found/i);

    expect((await repo.getTitleById(reviewTitle.id))?.editorialStatus).toBe("approved");
    expect((await repo.getTitleById(draftTitle.id))?.editorialStatus).toBe("draft");

    // One summary audit event for the batch, alongside the per-title transition audits.
    const bulkAudits = repo.auditEvents.filter((e) => e.action === "cms.title.bulk_transition");
    expect(bulkAudits).toHaveLength(1);
    expect(bulkAudits[0]).toMatchObject({
      actorUserId: ADMIN_ID,
      targetType: "title",
      targetId: null,
      outcome: "success",
    });
    expect(bulkAudits[0]?.metadataRedacted).toMatchObject({
      targetStatus: "approved",
      requested: 3,
      updated: 1,
    });
    // Per-title success keeps the same cms.title.transition audit as the single action
    // (invalid/not-found titles fail before any audit, exactly like the single-title route).
    const perTitle = repo.auditEvents.filter((e) => e.action === "cms.title.transition");
    expect(perTitle).toHaveLength(1);
    expect(perTitle[0]).toMatchObject({
      targetId: reviewTitle.id,
      outcome: "success",
    });

    await app.close();
  });

  it("bulk publish keeps the MISSING_TERRITORY_RIGHT gate per title", async () => {
    const { app, repo, adminToken } = await setup();
    const allowed = await seedTitle(repo, "has-rights", "review");
    const blocked = await seedTitle(repo, "no-rights", "review");
    await repo.upsertTerritoryRight({
      titleId: allowed.id,
      countryCode: "US",
      accessType: "svod",
      validFrom: new Date(Date.now() - 60_000),
      validUntil: null,
      isAllowed: true,
    });

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/bulk-transition",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { ids: [allowed.id, blocked.id], targetStatus: "published" },
    });
    expect(res.statusCode).toBe(200);
    const results = res.json().data as Array<{
      id: string;
      status: "updated" | "error";
      blockers?: string[];
    }>;
    expect(results[0]).toEqual({ id: allowed.id, status: "updated" });
    expect(results[1]?.status).toBe("error");
    expect(results[1]?.blockers).toContain("MISSING_TERRITORY_RIGHT");

    expect((await repo.getTitleById(allowed.id))?.editorialStatus).toBe("published");
    expect((await repo.getTitleById(blocked.id))?.editorialStatus).toBe("review");

    await app.close();
  });

  it("enforces role separation: editors can send to draft/review but not approve or publish", async () => {
    const { app, repo, adminToken, editorToken } = await setup();
    const published = await seedTitle(repo, "live-title", "published");
    const review = await seedTitle(repo, "queued-title", "review");

    const editorPublish = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/bulk-transition",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { ids: [review.id], targetStatus: "approved" },
    });
    expect(editorPublish.statusCode).toBe(403);
    expect((await repo.getTitleById(review.id))?.editorialStatus).toBe("review");

    const editorDraft = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/bulk-transition",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { ids: [published.id], targetStatus: "draft" },
    });
    expect(editorDraft.statusCode).toBe(200);
    expect(editorDraft.json().data).toEqual([{ id: published.id, status: "updated" }]);
    expect((await repo.getTitleById(published.id))?.editorialStatus).toBe("draft");

    // Admin can move it back through review to approved.
    const backToReview = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/bulk-transition",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { ids: [published.id], targetStatus: "review" },
    });
    expect(backToReview.statusCode).toBe(200);
    const approve = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/bulk-transition",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { ids: [published.id], targetStatus: "approved" },
    });
    expect(approve.statusCode).toBe(200);
    expect((await repo.getTitleById(published.id))?.editorialStatus).toBe("approved");

    await app.close();
  });

  it("bulk-upserts normalized country rights for each selected title and reports per-id errors", async () => {
    const { app, repo, editorToken } = await setup();
    const first = await seedTitle(repo, "rights-one");
    const second = await seedTitle(repo, "rights-two");
    const validUntil = new Date(Date.now() + 86_400_000).toISOString();

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/bulk-territories",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        ids: [first.id, second.id, MISSING_ID],
        countryCodes: ["us", "gb", "NG"],
        accessType: "tvod",
        validUntil,
        isAllowed: true,
      },
    });
    expect(res.statusCode).toBe(200);
    const results = res.json().data as Array<{
      id: string;
      status: "updated" | "error";
      countriesUpdated?: number;
      error?: string;
    }>;
    expect(results).toHaveLength(3);
    expect(results[0]).toEqual({ id: first.id, status: "updated", countriesUpdated: 3 });
    expect(results[1]).toEqual({ id: second.id, status: "updated", countriesUpdated: 3 });
    expect(results[2]?.status).toBe("error");
    expect(results[2]?.error).toMatch(/Title not found/i);

    const rights = await repo.getTerritoryRights(first.id);
    expect(rights.map((r) => r.countryCode).sort()).toEqual(["GB", "NG", "US"]);
    for (const right of rights) {
      expect(right.accessType).toBe("tvod");
      expect(right.isAllowed).toBe(true);
      expect(right.validUntil?.toISOString()).toBe(validUntil);
    }

    // Re-applying with isAllowed=false overwrites the same country rows.
    const blockRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/bulk-territories",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        ids: [first.id],
        countryCodes: ["US"],
        accessType: "avod",
        isAllowed: false,
      },
    });
    expect(blockRes.statusCode).toBe(200);
    const after = await repo.getTerritoryRights(first.id);
    expect(after).toHaveLength(3);
    expect(after.find((r) => r.countryCode === "US")).toMatchObject({
      accessType: "avod",
      isAllowed: false,
    });

    const bulkAudits = repo.auditEvents.filter((e) => e.action === "cms.territory.bulk_upsert");
    expect(bulkAudits).toHaveLength(2);
    expect(bulkAudits[0]?.metadataRedacted).toMatchObject({
      requested: 3,
      titlesUpdated: 2,
      rightsUpserted: 6,
      accessType: "tvod",
      isAllowed: true,
    });
    expect(bulkAudits[0]?.metadataRedacted).toMatchObject({
      countryCodes: ["US", "GB", "NG"],
    });

    await app.close();
  });

  it("rejects malformed bulk territory payloads and requires a role", async () => {
    const { app, repo, editorToken } = await setup();
    const title = await seedTitle(repo, "payload-check");

    const badCountry = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/bulk-territories",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { ids: [title.id], countryCodes: ["USA"], accessType: "svod" },
    });
    expect(badCountry.statusCode).toBe(400);

    const emptyIds = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/bulk-territories",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { ids: [], countryCodes: ["US"], accessType: "svod" },
    });
    expect(emptyIds.statusCode).toBe(400);

    const badStatus = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/bulk-transition",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { ids: [title.id], targetStatus: "deleted" },
    });
    expect(badStatus.statusCode).toBe(400);

    const unauthenticated = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/bulk-territories",
      payload: { ids: [title.id], countryCodes: ["US"], accessType: "svod" },
    });
    expect(unauthenticated.statusCode).toBe(401);
    expect(await repo.getTerritoryRights(title.id)).toEqual([]);

    await app.close();
  });
});
