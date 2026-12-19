import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateEphemeralEd25519Keys, signAccessToken } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { createContentModule, createInMemoryContentRepository } from "./content.router.js";

const EDITOR_ID = "11111111-1111-4111-8111-111111111111";
const VIEWER_ID = "99999999-9999-4999-8999-999999999999";
const TENANT_ID = "00000000-0000-0000-0000-000000000001";

async function buildTestApp() {
  const keys = generateEphemeralEd25519Keys();
  const repo = createInMemoryContentRepository({
    rolesByUserId: new Map([
      [EDITOR_ID, ["content_editor"]],
      [VIEWER_ID, ["viewer"]],
    ]),
  });
  // Seed across media types
  const movie = await repo.createTitle({
    slug: "a-movie",
    type: "movie",
    parentTitleId: null,
    title: "A Movie",
    synopsis: null,
    maturityRating: "pg13",
    genres: [],
    castCrew: [],
    relatedTitleIds: [],
  });
  const series = await repo.createTitle({
    slug: "a-series",
    type: "series",
    parentTitleId: null,
    title: "A Series",
    synopsis: null,
    maturityRating: "tv14",
    genres: [],
    castCrew: [],
    relatedTitleIds: [],
  });
  const live = await repo.createTitle({
    slug: "a-live-channel",
    type: "live_tv",
    parentTitleId: null,
    title: "A Live Channel",
    synopsis: null,
    maturityRating: "pg",
    genres: [],
    castCrew: [],
    relatedTitleIds: [],
  });
  const published = await repo.createTitle({
    slug: "live-now",
    type: "movie",
    parentTitleId: null,
    title: "Live Now",
    synopsis: null,
    maturityRating: "r",
    genres: [],
    castCrew: [],
    relatedTitleIds: [],
  });
  await repo.updateTitleStatus({ id: published.id, targetStatus: "published", publishAt: null });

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
    ],
  });
  const editorToken = signAccessToken(
    { sub: EDITOR_ID, tenantId: TENANT_ID, roles: ["content_editor"], mfaVerified: true },
    { privateKeyPem: keys.privateKeyPem },
  );
  const viewerToken = signAccessToken(
    { sub: VIEWER_ID, tenantId: TENANT_ID, roles: ["viewer"], mfaVerified: true },
    { privateKeyPem: keys.privateKeyPem },
  );
  return { app, repo, editorToken, viewerToken, movie, series, live, published };
}

function headers(token: string) {
  return { authorization: `Bearer ${token}` };
}

describe("Live TV stream/channel fields round-trip (deep-scan fix)", () => {
  it("persists streamUrl/channelNumber on create, list, get-by-id and update", async () => {
    const { app, editorToken } = await buildTestApp();
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles",
      headers: headers(editorToken),
      payload: {
        slug: "news-24",
        type: "live_tv",
        title: "News 24",
        maturityRating: "pg",
        streamUrl: "https://cdn.example.com/news24/playlist.m3u8",
        channelNumber: "101",
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = (createRes.json() as { data: Record<string, unknown> }).data;
    expect(created.streamUrl).toBe("https://cdn.example.com/news24/playlist.m3u8");
    expect(created.channelNumber).toBe("101");

    const getRes = await app.inject({
      method: "GET",
      url: `/api/v1/admin/titles/${created.id}`,
      headers: headers(editorToken),
    });
    expect(getRes.statusCode).toBe(200);
    const fetched = (getRes.json() as { data: Record<string, unknown> }).data;
    expect(fetched.channelNumber).toBe("101");

    const updateRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/titles/${created.id}`,
      headers: headers(editorToken),
      payload: {
        slug: "news-24",
        type: "live_tv",
        title: "News 24 HD",
        maturityRating: "pg",
        streamUrl: "https://cdn.example.com/news24hd/playlist.m3u8",
        channelNumber: "102",
        version: 1,
      },
    });
    expect(updateRes.statusCode).toBe(200);
    const updated = (updateRes.json() as { data: Record<string, unknown> }).data;
    expect(updated.channelNumber).toBe("102");
    expect(updated.streamUrl).toContain("news24hd");

    const missing = await app.inject({
      method: "GET",
      url: "/api/v1/admin/titles/00000000-0000-4000-8000-000000000000",
      headers: headers(editorToken),
    });
    expect(missing.statusCode).toBe(404);
    await app.close();
  });
});

describe("CR-032 per-media libraries backend (TASK-094)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("filters adminListTitles by repeatable/comma-separated type (OR semantics)", async () => {
    const { app, editorToken } = await buildTestApp();
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/admin/titles?type=series,season&type=episode&limit=50",
      headers: headers(editorToken),
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { data: Array<{ slug: string; type: string }> };
    expect(body.data.map((t) => t.slug)).toEqual(["a-series"]);
    expect(body.data.every((t) => t.type === "series")).toBe(true);

    const liveRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/titles?type=live_tv&limit=50",
      headers: headers(editorToken),
    });
    const liveBody = liveRes.json() as { data: Array<{ slug: string }> };
    expect(liveBody.data.map((t) => t.slug)).toEqual(["a-live-channel"]);
    await app.close();
  });

  it("creates a live_tv draft via the normal create path", async () => {
    const { app, editorToken } = await buildTestApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles",
      headers: headers(editorToken),
      payload: {
        slug: "news-24",
        type: "live_tv",
        title: "News 24",
        maturityRating: "pg",
      },
    });
    expect(res.statusCode).toBe(201);
    expect((res.json() as { data: { type: string } }).data.type).toBe("live_tv");
    await app.close();
  });

  it("hard-deletes a draft title and 409s on a published title", async () => {
    const { app, repo, editorToken, movie, published } = await buildTestApp();

    const ok = await app.inject({
      method: "DELETE",
      url: `/api/v1/admin/titles/${movie.id}`,
      headers: headers(editorToken),
    });
    expect(ok.statusCode).toBe(204);
    expect(await repo.getTitleById(movie.id)).toBeNull();

    const blocked = await app.inject({
      method: "DELETE",
      url: `/api/v1/admin/titles/${published.id}`,
      headers: headers(editorToken),
    });
    expect(blocked.statusCode).toBe(409);
    expect(await repo.getTitleById(published.id)).not.toBeNull();
    await app.close();
  });

  it("bulk-deletes with per-id results and one result row per requested id", async () => {
    const { app, repo, editorToken, series, published } = await buildTestApp();
    const missing = "55555555-5555-4555-8555-555555555555";
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/bulk-delete",
      headers: headers(editorToken),
      payload: { ids: [series.id, published.id, missing] },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      data: Array<{ id: string; status: string; error?: string }>;
    };
    expect(body.data).toHaveLength(3);
    expect(body.data.find((r) => r.id === series.id)?.status).toBe("deleted");
    expect(body.data.find((r) => r.id === published.id)?.status).toBe("error");
    expect(body.data.find((r) => r.id === missing)?.status).toBe("error");
    expect(await repo.getTitleById(series.id)).toBeNull();
    expect(await repo.getTitleById(published.id)).not.toBeNull();
    await app.close();
  });

  it("CSV import creates drafts per row without aborting on a bad row, and caps at 500 rows", async () => {
    const { app, repo, editorToken } = await buildTestApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import/csv",
      headers: headers(editorToken),
      payload: {
        rows: [
          { slug: "csv-one", type: "movie", title: "CSV One", maturityRating: "pg13" },
          { slug: "a-movie", type: "movie", title: "Duplicate Slug", maturityRating: "pg13" },
          { slug: "csv-two", type: "short", title: "CSV Two", maturityRating: "pg" },
        ],
      },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      data: Array<{ index: number; slug: string; status: string; error?: string }>;
    };
    expect(body.data.map((r) => r.status)).toEqual(["created", "error", "created"]);
    expect(body.data[1]?.error).toBeTruthy();
    expect(await repo.getTitleBySlug("csv-one")).not.toBeNull();
    expect(await repo.getTitleBySlug("csv-two")).not.toBeNull();

    // Deep-scan fix: a schema-invalid row (over-long slug) is a per-row
    // error result, not a batch-wide 400; valid neighbours still import.
    const mixed = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import/csv",
      headers: headers(editorToken),
      payload: {
        rows: [
          { slug: "csv-valid-a", type: "movie", title: "Valid A", maturityRating: "pg13" },
          { slug: "x".repeat(161), type: "movie", title: "Slug Too Long", maturityRating: "pg13" },
          { slug: "csv-valid-b", type: "movie", title: "Valid B", maturityRating: "pg13" },
        ],
      },
    });
    expect(mixed.statusCode).toBe(200);
    const mixedBody = mixed.json() as {
      data: Array<{ index: number; slug: string; status: string; error?: string }>;
    };
    expect(mixedBody.data.map((r) => r.status)).toEqual(["created", "error", "created"]);
    expect(mixedBody.data[1]?.error).toMatch(/slug/i);
    expect(await repo.getTitleBySlug("csv-valid-a")).not.toBeNull();
    expect(await repo.getTitleBySlug("csv-valid-b")).not.toBeNull();

    const tooMany = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import/csv",
      headers: headers(editorToken),
      payload: {
        rows: Array.from({ length: 501 }, (_, i) => ({
          slug: `bulk-${i}`,
          type: "movie",
          title: `Bulk ${i}`,
          maturityRating: "pg13",
        })),
      },
    });
    expect(tooMany.statusCode).toBe(400);
    await app.close();
  });

  it("denies delete/bulk-delete/csv-import to non-editor roles (403)", async () => {
    const { app, viewerToken, movie } = await buildTestApp();
    const del = await app.inject({
      method: "DELETE",
      url: `/api/v1/admin/titles/${movie.id}`,
      headers: headers(viewerToken),
    });
    expect(del.statusCode).toBe(403);
    const bulk = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/bulk-delete",
      headers: headers(viewerToken),
      payload: { ids: [movie.id] },
    });
    expect(bulk.statusCode).toBe(403);
    const csv = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import/csv",
      headers: headers(viewerToken),
      payload: { rows: [{ slug: "nope", type: "movie", title: "Nope", maturityRating: "pg" }] },
    });
    expect(csv.statusCode).toBe(403);
    await app.close();
  });
});
