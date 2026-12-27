import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { generateEphemeralEd25519Keys, signAccessToken } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { createContentModule, createInMemoryContentRepository } from "./content.router.js";

const EDITOR_ID = "11111111-1111-4111-8111-111111111111";
const TENANT_ID = "00000000-0000-0000-0000-000000000001";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function buildTestApp(fetchStub: typeof fetch) {
  const keys = generateEphemeralEd25519Keys();
  const repo = createInMemoryContentRepository({
    rolesByUserId: new Map([[EDITOR_ID, ["content_editor", "reviewer_publisher"]]]),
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
        metadataImportFetch: fetchStub,
      }),
    ],
  });
  const editorToken = signAccessToken(
    { sub: EDITOR_ID, tenantId: TENANT_ID, roles: ["content_editor", "reviewer_publisher"], mfaVerified: true },
    { privateKeyPem: keys.privateKeyPem },
  );
  return { app, repo, editorToken };
}

describe("TV Shows, Seasons & Episodes hierarchy (CR-047)", () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    process.env.TMDB_API_KEY = "tmdb_test_key";
  });

  afterEach(() => {
    process.env = { ...savedEnv };
  });

  it("recursively imports TMDb TV series, seasons, and episodes and exposes /admin/titles/:id/hierarchy", async () => {
    const fetchStub: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("/tv/1399?")) {
        return jsonResponse({
          id: 1399,
          name: "Game of Thrones",
          overview: "Seven noble families fight for control.",
          first_air_date: "2011-04-17",
          number_of_seasons: 1,
          number_of_episodes: 2,
          seasons: [{ season_number: 1, name: "Season 1", episode_count: 2 }],
        });
      }
      if (url.includes("/tv/1399/season/1")) {
        return jsonResponse({
          id: 3624,
          season_number: 1,
          name: "Season 1",
          overview: "The first season.",
          air_date: "2011-04-17",
          episodes: [
            { id: 63056, episode_number: 1, name: "Winter Is Coming", overview: "Pilot.", air_date: "2011-04-17", runtime: 62 },
            { id: 63057, episode_number: 2, name: "The Kingsroad", overview: "Second.", air_date: "2011-04-24", runtime: 56 },
          ],
        });
      }
      return jsonResponse({}, 404);
    };

    const { app, editorToken } = await buildTestApp(fetchStub);
    const importRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { source: "tmdb", externalId: "1399", mediaType: "series" },
    });
    expect(importRes.statusCode).toBe(201);
    const imported = importRes.json().data;
    expect(imported.type).toBe("series");
    expect(imported.importedFrom.importedSeasons).toBe(1);
    expect(imported.importedFrom.importedEpisodes).toBe(2);

    const hierarchyRes = await app.inject({
      method: "GET",
      url: `/api/v1/admin/titles/${imported.id}/hierarchy`,
      headers: { authorization: `Bearer ${editorToken}` },
    });
    expect(hierarchyRes.statusCode).toBe(200);
    const tree = hierarchyRes.json().data;
    expect(tree.series.id).toBe(imported.id);
    expect(tree.seasons).toHaveLength(1);
    expect(tree.seasons[0].seasonNumber).toBe(1);
    expect(tree.seasons[0].episodes).toHaveLength(2);
    expect(tree.seasons[0].episodes[0].title).toBe("Winter Is Coming");
    expect(tree.seasons[0].episodes[0].episodeNumber).toBe(1);
    expect(tree.seasons[0].episodes[1].episodeNumber).toBe(2);
  });

  it("enforces parent-type validation and resolves CSV parentSlug", async () => {
    const { app, editorToken } = await buildTestApp(async () => jsonResponse({}));

    const movieRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { slug: "some-movie", type: "movie", title: "Some Movie", maturityRating: "pg13" },
    });
    expect(movieRes.statusCode).toBe(201);
    const movieId = movieRes.json().data.id;

    const badSeason = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { slug: "bad-season", type: "season", parentTitleId: movieId, title: "S1", maturityRating: "pg13" },
    });
    expect(badSeason.statusCode).toBe(400);

    const csvRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import/csv",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        rows: [
          { slug: "nova-series", type: "series", title: "Nova", maturityRating: "pg13" },
          { slug: "nova-s1", type: "season", parentSlug: "nova-series", seasonNumber: 1, title: "Nova S1", maturityRating: "pg13" },
          { slug: "nova-s1-e1", type: "episode", parentSlug: "nova-s1", seasonNumber: 1, episodeNumber: 1, title: "Nova Ep 1", maturityRating: "pg13" },
        ],
      },
    });
    expect(csvRes.statusCode).toBe(200);
    const rows = csvRes.json().data;
    expect(rows.every((r: { status: string }) => r.status === "created")).toBe(true);

    const treeRes = await app.inject({
      method: "GET",
      url: `/api/v1/admin/titles/${rows[0].titleId}/hierarchy`,
      headers: { authorization: `Bearer ${editorToken}` },
    });
    expect(treeRes.statusCode).toBe(200);
    expect(treeRes.json().data.seasons[0].episodes[0].id).toBe(rows[2].titleId);

    // Filter seasons by parentTitleId (series) and episodes by seriesId / parentTitleId (season).
    const seasonsBySeries = await app.inject({
      method: "GET",
      url: `/api/v1/admin/titles?type=season&parentTitleId=${rows[0].titleId}`,
      headers: { authorization: `Bearer ${editorToken}` },
    });
    expect(seasonsBySeries.statusCode).toBe(200);
    expect(seasonsBySeries.json().data).toHaveLength(1);
    expect(seasonsBySeries.json().data[0].id).toBe(rows[1].titleId);

    const episodesBySeries = await app.inject({
      method: "GET",
      url: `/api/v1/admin/titles?type=episode&seriesId=${rows[0].titleId}`,
      headers: { authorization: `Bearer ${editorToken}` },
    });
    expect(episodesBySeries.statusCode).toBe(200);
    expect(episodesBySeries.json().data).toHaveLength(1);
    expect(episodesBySeries.json().data[0].id).toBe(rows[2].titleId);
  });

  it("includes published seasons and episodes in getCatalogTitle for a published series", async () => {
    const { app, repo, editorToken } = await buildTestApp(async () => jsonResponse({}));

    const s = await repo.createTitle({
      slug: "cat-series",
      type: "series",
      parentTitleId: null,
      title: "Catalog Series",
      synopsis: "Synopsis",
      maturityRating: "pg13",
      genres: [],
      castCrew: [],
      relatedTitleIds: [],
    });
    const season = await repo.createTitle({
      slug: "cat-s1",
      type: "season",
      parentTitleId: s.id,
      seasonNumber: 1,
      title: "Season 1",
      synopsis: null,
      maturityRating: "pg13",
      genres: [],
      castCrew: [],
      relatedTitleIds: [],
    });
    const ep = await repo.createTitle({
      slug: "cat-s1-e1",
      type: "episode",
      parentTitleId: season.id,
      seasonNumber: 1,
      episodeNumber: 1,
      title: "Pilot",
      synopsis: null,
      maturityRating: "pg13",
      genres: [],
      castCrew: [],
      relatedTitleIds: [],
    });

    const rightRes = await app.inject({
      method: "POST",
      url: `/api/v1/admin/titles/${s.id}/territories`,
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        countryCode: "US",
        accessType: "svod",
        validFrom: new Date(Date.now() - 1000).toISOString(),
        isAllowed: true,
      },
    });
    expect(rightRes.statusCode).toBe(200);
    for (const id of [s.id, season.id, ep.id]) {
      await repo.updateTitleStatus({ id, targetStatus: "published", publishAt: null });
    }

    const catRes = await app.inject({
      method: "GET",
      url: "/api/v1/catalog/titles/cat-series",
      headers: { "x-country-code": "US", authorization: `Bearer ${editorToken}` },
    });
    expect(catRes.statusCode).toBe(200);
    const data = catRes.json().data;
    expect(data.seasons).toHaveLength(1);
    expect(data.seasons[0].episodes).toHaveLength(1);
    expect(data.seasons[0].episodes[0].title).toBe("Pilot");
  });
});
