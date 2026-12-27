import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateEphemeralEd25519Keys, signAccessToken } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { createContentModule, createInMemoryContentRepository } from "./content.router.js";

const EDITOR_ID = "11111111-1111-4111-8111-111111111111";
const VIEWER_ID = "99999999-9999-4999-8999-999999999999";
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
    rolesByUserId: new Map([
      [EDITOR_ID, ["content_editor"]],
      [VIEWER_ID, ["viewer"]],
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
        metadataImportFetch: fetchStub,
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
  return { app, repo, editorToken, viewerToken };
}

describe("TMDb / OMDb metadata import endpoints (CR-031)", () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.TMDB_API_KEY;
    delete process.env.OMDB_API_KEY;
    delete process.env.APP_ENCRYPTION_KEY;
  });

  afterEach(() => {
    process.env = { ...savedEnv };
    vi.unstubAllGlobals();
  });

  it("searches TMDb multi-search with the server-side key and never echoes it", async () => {
    process.env.TMDB_API_KEY = "tmdb-test-key-123";
    const seenUrls: string[] = [];
    const fetchStub = vi.fn(async (input: string | URL | Request) => {
      seenUrls.push(String(input));
      return jsonResponse({
        page: 1,
        total_results: 1,
        results: [
          {
            id: 603,
            media_type: "movie",
            title: "The Matrix",
            release_date: "1999-03-31",
            overview: "A hacker learns the truth.",
            poster_path: "/matrix.jpg",
          },
        ],
      });
    }) as unknown as typeof fetch;

    const { app, editorToken } = await buildTestApp(fetchStub);
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import/search",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { source: "tmdb", query: "The Matrix" },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json() as { data: Array<Record<string, unknown>> };
    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({
      source: "tmdb",
      externalId: "603",
      mediaType: "movie",
      title: "The Matrix",
      year: 1999,
    });
    expect(seenUrls[0]).toContain("api_key=tmdb-test-key-123");
    expect(res.body).not.toContain("tmdb-test-key-123");
    await app.close();
  });

  it("imports a TMDb movie as a draft title via the create path", async () => {
    process.env.TMDB_API_KEY = "tmdb-test-key-123";
    const seenUrls: string[] = [];
    const fetchStub = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      seenUrls.push(url);
      // append_to_response shape: one detail request carrying the nested
      // credits / external_ids / release_dates payloads.
      return jsonResponse({
        id: 603,
        title: "The Matrix",
        overview: "A hacker learns the truth.",
        release_date: "1999-03-31",
        runtime: 136,
        poster_path: "/matrix.jpg",
        backdrop_path: "/matrix-bg.jpg",
        genres: [{ id: 28, name: "Action" }],
        vote_average: 8.7,
        vote_count: 24000,
        imdb_id: "tt0133093",
        tagline: "Welcome to the Real World.",
        original_title: "The Matrix",
        original_language: "en",
        status: "Released",
        budget: 63000000,
        revenue: 467222728,
        popularity: 90.5,
        origin_country: ["US"],
        production_companies: [{ id: 79, name: "Village Roadshow Pictures", origin_country: "US" }],
        production_countries: [{ iso_3166_1: "US", name: "United States of America" }],
        spoken_languages: [{ english_name: "English", iso_639_1: "en", name: "English" }],
        credits: {
          cast: [{ name: "Keanu Reeves", character: "Neo" }],
          crew: [{ name: "Lana Wachowski", job: "Director" }],
        },
        external_ids: { imdb_id: "tt0133093" },
        release_dates: {
          results: [{ iso_3166_1: "US", release_dates: [{ certification: "R" }] }],
        },
      });
    }) as unknown as typeof fetch;

    const { app, repo, editorToken } = await buildTestApp(fetchStub);
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { source: "tmdb", externalId: "603", mediaType: "movie" },
    });

    expect(res.statusCode).toBe(201);
    // Single append_to_response detail call (no per-endpoint fan-out).
    expect(seenUrls).toHaveLength(1);
    expect(seenUrls[0]).toContain("append_to_response=credits%2Cexternal_ids%2Crelease_dates");
    const body = res.json() as { data: Record<string, unknown> };
    expect(body.data).toMatchObject({
      slug: "the-matrix",
      type: "movie",
      title: "The Matrix",
      maturityRating: "r",
      editorialStatus: "draft",
      genres: ["Action"],
    });
    // Structured TMDb metadata lands on the title (not buried in synopsis).
    expect(body.data.metadata).toMatchObject({
      year: 1999,
      releaseDate: "1999-03-31",
      runtimeMinutes: 136,
      rating: 8.7,
      voteCount: 24000,
      tmdbId: "603",
      imdbId: "tt0133093",
      tagline: "Welcome to the Real World.",
      originalTitle: "The Matrix",
      originalLanguage: "en",
      releaseStatus: "Released",
      budget: 63000000,
      revenue: 467222728,
      popularity: 90.5,
      originCountries: ["US"],
      productionCompanies: ["Village Roadshow Pictures"],
      spokenLanguages: ["English"],
      posterUrl: "https://image.tmdb.org/t/p/w500/matrix.jpg",
      backdropUrl: "https://image.tmdb.org/t/p/w1280/matrix-bg.jpg",
    });
    expect(body.data.synopsis).toBe("A hacker learns the truth.");
    expect(body.data.castCrew).toEqual([
      { name: "Keanu Reeves", role: "Neo" },
      { name: "Lana Wachowski", role: "Director" },
    ]);
    const listed = await repo.listTitles({ page: 1, limit: 10 });
    expect(listed.total).toBe(1);
    await app.close();
  });

  it("bulk-imports TMDb ids with per-id results (one failure does not fail the batch)", async () => {
    process.env.TMDB_API_KEY = "tmdb-test-key-123";
    const fetchStub = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/movie/603")) {
        return jsonResponse({ id: 603, title: "The Matrix", overview: "Neo.", release_date: "1999-03-31", runtime: 136 });
      }
      if (url.includes("/tv/1399")) {
        return jsonResponse({
          id: 1399,
          name: "Game of Thrones",
          overview: "Westeros.",
          first_air_date: "2011-04-17",
          episode_run_time: [60],
          number_of_seasons: 8,
          number_of_episodes: 73,
          in_production: false,
          created_by: [{ id: 9813, name: "David Benioff" }],
          networks: [{ id: 49, name: "HBO" }],
          content_ratings: { results: [{ iso_3166_1: "US", rating: "TV-MA" }] },
        });
      }
      return jsonResponse({ success: false, status_message: "Not found" }, 404);
    }) as unknown as typeof fetch;

    const { app, repo, editorToken } = await buildTestApp(fetchStub);
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import/bulk",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        source: "tmdb",
        items: [
          { externalId: "603" },
          { externalId: "1399", mediaType: "series" },
          { externalId: "999999" },
        ],
      },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      data: Array<{ externalId: string; status: string; slug?: string; titleId?: string; error?: string }>;
    };
    expect(body.data).toHaveLength(3);
    expect(body.data[0]).toMatchObject({ externalId: "603", status: "created", slug: "the-matrix" });
    expect(body.data[1]).toMatchObject({ externalId: "1399", status: "created", slug: "game-of-thrones" });
    expect(body.data[2]).toMatchObject({ externalId: "999999", status: "error" });

    // TV metadata: episode_run_time + created_by + counts mapped per reference.
    const series = await repo.getTitleBySlug("game-of-thrones");
    expect(series).not.toBeNull();
    expect(series?.runtimeMinutes).toBe(60);
    expect(series?.numberOfSeasons).toBe(8);
    expect(series?.numberOfEpisodes).toBe(73);
    expect(series?.inProduction).toBe(false);
    expect(series?.networks).toEqual(["HBO"]);
    expect(series?.maturityRating).toBe("adult");
    expect(series?.castCrew).toContainEqual({ name: "David Benioff", role: "Creator" });
    await app.close();
  });

  it("searches and imports via OMDb, including IMDb-id lookup", async () => {
    process.env.OMDB_API_KEY = "omdb-test-key-456";
    const fetchStub = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("i=tt0133093")) {
        return jsonResponse({
          Title: "The Matrix",
          Year: "1999",
          Rated: "R",
          Runtime: "136 min",
          Genre: "Action, Sci-Fi",
          Director: "Lana Wachowski, Lilly Wachowski",
          Actors: "Keanu Reeves, Laurence Fishburne",
          Plot: "A hacker learns the truth.",
          Poster: "https://img/matrix.jpg",
          imdbRating: "8.7",
          imdbID: "tt0133093",
          Type: "movie",
          Response: "True",
        });
      }
      return jsonResponse({
        Search: [
          {
            Title: "The Matrix",
            Year: "1999",
            imdbID: "tt0133093",
            Type: "movie",
            Poster: "https://img/matrix.jpg",
          },
        ],
        Response: "True",
        totalResults: "1",
      });
    }) as unknown as typeof fetch;

    const { app, editorToken } = await buildTestApp(fetchStub);
    const searchRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import/search",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { source: "omdb", query: "The Matrix" },
    });
    expect(searchRes.statusCode).toBe(200);
    expect((searchRes.json() as { data: unknown[] }).data).toHaveLength(1);
    expect(searchRes.body).not.toContain("omdb-test-key-456");

    const importRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { source: "omdb", externalId: "tt0133093" },
    });
    expect(importRes.statusCode).toBe(201);
    const body = importRes.json() as { data: Record<string, unknown> };
    expect(body.data).toMatchObject({
      slug: "the-matrix",
      title: "The Matrix",
      maturityRating: "r",
      editorialStatus: "draft",
    });
    await app.close();
  });

  it("returns a redacted 503 when no API key is configured", async () => {
    const fetchStub = vi.fn(async () => jsonResponse({})) as unknown as typeof fetch;
    const { app, editorToken } = await buildTestApp(fetchStub);
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import/search",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { source: "tmdb", query: "The Matrix" },
    });
    expect(res.statusCode).toBe(503);
    const body = res.json() as { error: { code: string; message: string } };
    // Deep-scan fix: distinguish "not configured" from "provider unavailable"
    // so misconfiguration is diagnosable from the Admin UI.
    expect(body.error.code).toBe("ERR_PROVIDER_NOT_CONFIGURED");
    expect(body.error.message).toMatch(/TMDB_API_KEY/);
    expect(fetchStub).not.toHaveBeenCalled();
    await app.close();
  });

  it("sends a TMDb v4 access token as a Bearer header (not ?api_key=)", async () => {
    const v4Token = "eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiIxMjM0NTY3ODkwIn0.signaturepart";
    process.env.TMDB_API_KEY = v4Token;
    let seenUrl = "";
    let seenAuth: unknown;
    const fetchStub = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      seenUrl = String(input);
      seenAuth = (init?.headers as Record<string, string> | undefined)?.authorization;
      return jsonResponse({ results: [] });
    }) as unknown as typeof fetch;

    const { app, editorToken } = await buildTestApp(fetchStub);
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import/search",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { source: "tmdb", query: "The Matrix" },
    });
    expect(res.statusCode).toBe(200);
    expect(seenAuth).toBe(`Bearer ${v4Token}`);
    expect(seenUrl).not.toContain("api_key=");
    expect(res.body).not.toContain(v4Token);
    await app.close();
  });

  it("reports a rejected TMDb key (401) clearly, still redacted", async () => {
    process.env.TMDB_API_KEY = "tmdb-bad-key";
    const fetchStub = vi.fn(async () =>
      jsonResponse({ success: false, status_message: "Invalid API key" }, 401),
    ) as unknown as typeof fetch;

    const { app, editorToken } = await buildTestApp(fetchStub);
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import/search",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { source: "tmdb", query: "The Matrix" },
    });
    expect(res.statusCode).toBe(503);
    const body = res.json() as { error: { code: string; message: string } };
    expect(body.error.code).toBe("ERR_PROVIDER_UNAVAILABLE");
    expect(body.error.message).toMatch(/rejected the configured API key/);
    expect(res.body).not.toContain("tmdb-bad-key");
    await app.close();
  });

  it("returns a redacted 503 when the upstream provider fails", async () => {
    process.env.TMDB_API_KEY = "tmdb-test-key-123";
    const fetchStub = vi.fn(async () => jsonResponse({ success: false }, 500)) as unknown as typeof fetch;
    const { app, editorToken } = await buildTestApp(fetchStub);
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import/search",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { source: "tmdb", query: "The Matrix" },
    });
    expect(res.statusCode).toBe(503);
    const body = res.json() as { error: { code: string } };
    expect(body.error.code).toBe("ERR_PROVIDER_UNAVAILABLE");
    expect(res.body).not.toContain("tmdb-test-key-123");
    expect(fetchStub).toHaveBeenCalledTimes(4);
    await app.close();
  });

  it("retries a transient TMDb 429/network failure and succeeds", async () => {
    process.env.TMDB_API_KEY = "tmdb-test-key-123";
    let calls = 0;
    const fetchStub = vi.fn(async () => {
      calls += 1;
      if (calls === 1) throw new TypeError("fetch failed");
      if (calls === 2) return jsonResponse({ status_message: "Too many requests" }, 429);
      return jsonResponse({
        page: 1,
        total_results: 1,
        results: [
          {
            id: 1396,
            media_type: "tv",
            name: "Breaking Bad",
            first_air_date: "2008-01-20",
            overview: "A chemistry teacher turns to crime.",
          },
        ],
      });
    }) as unknown as typeof fetch;

    const { app, editorToken } = await buildTestApp(fetchStub);
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import/search",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { source: "tmdb", query: "Breaking Bad", mediaType: "series" },
    });
    expect(res.statusCode).toBe(200);
    expect(calls).toBe(3);
    const body = res.json() as { data: Array<Record<string, unknown>> };
    expect(body.data[0]).toMatchObject({ externalId: "1396", title: "Breaking Bad" });
    await app.close();
  });

  it("returns 404 when OMDb reports no match", async () => {
    process.env.OMDB_API_KEY = "omdb-test-key-456";
    const fetchStub = vi.fn(async () =>
      jsonResponse({ Response: "False", Error: "Movie not found!" }),
    ) as unknown as typeof fetch;
    const { app, editorToken } = await buildTestApp(fetchStub);
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { source: "omdb", externalId: "tt9999999" },
    });
    expect(res.statusCode).toBe(404);
    await app.close();
  });

  it("denies import search to non-editor roles (403)", async () => {
    process.env.TMDB_API_KEY = "tmdb-test-key-123";
    const fetchStub = vi.fn(async () => jsonResponse({ results: [] })) as unknown as typeof fetch;
    const { app, viewerToken } = await buildTestApp(fetchStub);
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/import/search",
      headers: { authorization: `Bearer ${viewerToken}` },
      payload: { source: "tmdb", query: "The Matrix" },
    });
    expect(res.statusCode).toBe(403);
    await app.close();
  });
});
