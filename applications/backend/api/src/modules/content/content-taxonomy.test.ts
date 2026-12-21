import { describe, expect, it } from "vitest";
import { signAccessToken, generateEphemeralEd25519Keys } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { createContentModule, createInMemoryContentRepository } from "./content.router.js";

/**
 * CR-036: per-item Category/Collections on every Content Studio item type.
 * Category mirrors Person > Category (single FK, nullable); Collections
 * sync canonical collection_items membership on title create/update.
 */
const EDITOR = "11111111-1111-4111-8111-111111111111";
const TENANT = "00000000-0000-0000-0000-000000000001";
const CATEGORY_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const UNKNOWN_CATEGORY_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const UNKNOWN_COLLECTION_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

describe("CR-036: title category + collections (all item types)", () => {
  async function setup() {
    const keys = generateEphemeralEd25519Keys();
    const repo = createInMemoryContentRepository({
      rolesByUserId: new Map([[EDITOR, ["content_editor"]]]),
    });
    repo.seedCategory(CATEGORY_ID);
    // CR-037: managed genre names (taxonomy module seam).
    repo.seedGenre("Drama");
    repo.seedGenre("News");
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
        createContentModule({ repository: repo, jwtPublicKeyPem: keys.publicKeyPem }),
      ],
    });
    const token = signAccessToken(
      { sub: EDITOR, tenantId: TENANT, roles: ["content_editor"], mfaVerified: true },
      { privateKeyPem: keys.privateKeyPem },
    );
    const headers = { authorization: `Bearer ${token}` };

    const colRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/collections",
      headers,
      payload: {
        slug: "staff-picks",
        title: "Staff Picks",
        kind: "editorial",
        sortOrder: 1,
        isActive: true,
        titleIds: [],
      },
    });
    expect(colRes.statusCode).toBe(201);
    const collectionId = colRes.json().data.id as string;
    return { app, repo, headers, collectionId };
  }

  it("round-trips categoryId + collectionIds on create and get (movie)", async () => {
    const { app, headers, collectionId } = await setup();
    const created = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles",
      headers,
      payload: {
        slug: "cat-movie",
        type: "movie",
        title: "Cat Movie",
        maturityRating: "pg13",
        categoryId: CATEGORY_ID,
        collectionIds: [collectionId],
      },
    });
    expect(created.statusCode).toBe(201);
    const body = created.json();
    expect(body.data.metadata.categoryId).toBe(CATEGORY_ID);
    expect(body.data.metadata.collectionIds).toEqual([collectionId]);

    const fetched = await app.inject({
      method: "GET",
      url: `/api/v1/admin/titles/${body.data.id}`,
      headers,
    });
    expect(fetched.statusCode).toBe(200);
    expect(fetched.json().data.metadata.categoryId).toBe(CATEGORY_ID);
    expect(fetched.json().data.metadata.collectionIds).toEqual([collectionId]);

    // Membership is visible from the collection side too (single source).
    const cols = await app.inject({ method: "GET", url: "/api/v1/admin/collections", headers });
    expect(cols.statusCode).toBe(200);
    const staffPicks = cols.json().data.find((c: { id: string }) => c.id === collectionId);
    expect(staffPicks.titleIds).toEqual([body.data.id]);
  });

  it("works for live_tv items and clears category + collections on update (Person pattern)", async () => {
    const { app, headers, collectionId } = await setup();
    const created = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles",
      headers,
      payload: {
        slug: "cat-live",
        type: "live_tv",
        title: "Cat Live",
        maturityRating: "pg",
        categoryId: CATEGORY_ID,
        collectionIds: [collectionId],
        streamUrl: "https://example.com/live.m3u8",
        channelNumber: "7",
      },
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().data.id as string;

    const updated = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/titles/${id}`,
      headers,
      payload: {
        slug: "cat-live",
        type: "live_tv",
        title: "Cat Live",
        maturityRating: "pg",
        categoryId: null,
        collectionIds: [],
        version: 1,
      },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().data.metadata.categoryId).toBeNull();
    expect(updated.json().data.metadata.collectionIds).toEqual([]);

    const cols = await app.inject({ method: "GET", url: "/api/v1/admin/collections", headers });
    const staffPicks = cols.json().data.find((c: { id: string }) => c.id === collectionId);
    expect(staffPicks.titleIds).toEqual([]);
  });

  it("rejects unknown category and collection ids with ERR_VALIDATION", async () => {
    const { app, headers } = await setup();
    const badCategory = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles",
      headers,
      payload: {
        slug: "bad-cat",
        type: "short",
        title: "Bad Cat",
        maturityRating: "pg",
        categoryId: UNKNOWN_CATEGORY_ID,
      },
    });
    expect(badCategory.statusCode).toBe(400);
    expect(badCategory.json().error.code).toBe("ERR_VALIDATION");

    const badCollection = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles",
      headers,
      payload: {
        slug: "bad-col",
        type: "series",
        title: "Bad Col",
        maturityRating: "pg",
        collectionIds: [UNKNOWN_COLLECTION_ID],
      },
    });
    expect(badCollection.statusCode).toBe(400);
    expect(badCollection.json().error.code).toBe("ERR_VALIDATION");
  });

  it("omitting collectionIds on update preserves membership", async () => {
    const { app, headers, collectionId } = await setup();
    const created = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles",
      headers,
      payload: {
        slug: "keep-col",
        type: "trailer",
        title: "Keep Col",
        maturityRating: "pg",
        collectionIds: [collectionId],
      },
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().data.id as string;

    const updated = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/titles/${id}`,
      headers,
      payload: {
        slug: "keep-col",
        type: "trailer",
        title: "Keep Col Renamed",
        maturityRating: "pg",
        version: 1,
      },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().data.metadata.collectionIds).toEqual([collectionId]);
  });

  // CR-037: Genres are managed items — titles only assign existing names.
  it("assigns managed genres and rejects unknown genre names (CR-037)", async () => {
    const { app, headers } = await setup();
    const ok = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles",
      headers,
      payload: {
        slug: "genre-ok",
        type: "movie",
        title: "Genre OK",
        maturityRating: "pg13",
        genres: ["Drama"],
      },
    });
    expect(ok.statusCode).toBe(201);
    expect(ok.json().data.genres).toEqual(["Drama"]);

    const bad = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles",
      headers,
      payload: {
        slug: "genre-bad",
        type: "movie",
        title: "Genre Bad",
        maturityRating: "pg13",
        genres: ["Not A Managed Genre"],
      },
    });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error.code).toBe("ERR_VALIDATION");
    expect(bad.json().error.details.issues[0].path).toBe("genres");

    // Update path is validated too.
    const id = ok.json().data.id as string;
    const badUpdate = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/titles/${id}`,
      headers,
      payload: {
        slug: "genre-ok",
        type: "movie",
        title: "Genre OK",
        maturityRating: "pg13",
        genres: ["Drama", "Freestyle"],
        version: 1,
      },
    });
    expect(badUpdate.statusCode).toBe(400);
    expect(badUpdate.json().error.code).toBe("ERR_VALIDATION");
  });
});
