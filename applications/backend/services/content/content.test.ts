import { describe, expect, it } from "vitest";
import {
  canTransitionEditorialStatus,
  evaluatePublishBlockers,
  filterHomeExperienceForConsumer,
  generatePresignedPutUrl,
  generatePresignedS3Url,
  mapOmdbDetailToImportDraft,
  mapOmdbSearchResults,
  mapTmdbDetailToImportDraft,
  mapTmdbSearchResults,
  S3MediaStorageClient,
  slugifyImportTitle,
} from "./index.js";

describe("content editorial state machine and publish blockers (WF-001, DR-002)", () => {
  it("denies skipping from draft directly to published", () => {
    expect(canTransitionEditorialStatus("draft", "published")).toBe(false);
    expect(canTransitionEditorialStatus("draft", "review")).toBe(true);
    expect(canTransitionEditorialStatus("review", "approved")).toBe(true);
    expect(canTransitionEditorialStatus("review", "published")).toBe(true);
    expect(canTransitionEditorialStatus("published", "archived")).toBe(true);
  });

  it("blocks publication only on a missing territory right; source and artwork no longer gate publishing", () => {
    const blockers = evaluatePublishBlockers({
      assets: [{ id: "a1", kind: "video_source", processingStatus: "uploaded" }],
      territoryRights: [],
      now: new Date("2026-12-12T18:00:00Z"),
    });

    expect(blockers).toContain("MISSING_TERRITORY_RIGHT");
    expect(blockers).not.toContain("MISSING_READY_VIDEO_SOURCE");
    expect(blockers).not.toContain("MISSING_PRIMARY_ARTWORK");
  });

  it("allows publishing with no assets at all when an active territory right exists", () => {
    const blockers = evaluatePublishBlockers({
      assets: [],
      territoryRights: [
        {
          countryCode: "US",
          accessType: "svod",
          validFrom: new Date("2026-12-01T00:00:00Z"),
          validUntil: null,
          isAllowed: true,
        },
      ],
      now: new Date("2026-12-12T18:00:00Z"),
    });

    expect(blockers).toEqual([]);
  });

  it("passes publish blocker evaluation when video_source is ready, artwork exists, and an active territory right is present", () => {
    const blockers = evaluatePublishBlockers({
      assets: [
        { id: "a1", kind: "video_source", processingStatus: "ready" },
        { id: "a2", kind: "poster", processingStatus: "uploaded" },
      ],
      territoryRights: [
        {
          countryCode: "US",
          accessType: "svod",
          validFrom: new Date("2026-12-01T00:00:00Z"),
          validUntil: null,
          isAllowed: true,
        },
      ],
      now: new Date("2026-12-12T18:00:00Z"),
    });

    expect(blockers).toEqual([]);
  });

  it("enforces DR-002: hides unpublished and geo-blocked titles even when placed in homepage rails", () => {
    const home = filterHomeExperienceForConsumer({
      hero: { titleId: "t-draft", title: "Hidden Hero" },
      rails: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          title: "Featured",
          titleIds: ["t-draft", "t-geo-blocked", "t-live"],
        },
      ],
      titlesById: new Map([
        [
          "t-draft",
          {
            id: "t-draft",
            slug: "hidden-hero",
            type: "movie",
            title: "Hidden Hero",
            synopsis: null,
            maturityRating: "pg13",
            editorialStatus: "draft",
            publishAt: null,
            allowedCountries: new Set(["US"]),
          },
        ],
        [
          "t-geo-blocked",
          {
            id: "t-geo-blocked",
            slug: "jp-only",
            type: "movie",
            title: "JP Only",
            synopsis: null,
            maturityRating: "pg13",
            editorialStatus: "published",
            publishAt: null,
            allowedCountries: new Set(["JP"]),
          },
        ],
        [
          "t-live",
          {
            id: "t-live",
            slug: "live-film",
            type: "movie",
            title: "Live Film",
            synopsis: "Ready to stream",
            maturityRating: "pg13",
            editorialStatus: "published",
            publishAt: new Date("2026-12-01T00:00:00Z"),
            allowedCountries: new Set(["US"]),
          },
        ],
      ]),
      countryCode: "US",
      maxMaturityRating: "adult",
      now: new Date("2026-12-12T18:00:00Z"),
    });

    expect(home.hero).toBeNull();
    expect(home.rails[0]?.items.map((item) => item.id)).toEqual(["t-live"]);
  });

  it("generates AWS SigV4 presigned PUT URLs without exposing secret keys", () => {
    const url = generatePresignedPutUrl({
      endpoint: "http://localhost:9000",
      bucket: "tongdontv-raw",
      key: "titles/t1/source.mp4",
      accessKeyId: "minioadmin",
      secretAccessKey: "super-secret-minio-key",
      region: "us-east-1",
      expiresSeconds: 900,
    });

    expect(url).toContain("X-Amz-Signature=");
    expect(url).toContain("/tongdontv-raw/titles/t1/source.mp4");
    expect(url).not.toContain("super-secret-minio-key");
  });

  it("signs DELETE and list URLs with the requested HTTP method and extra query params", () => {
    const base = {
      endpoint: "http://localhost:9000",
      bucket: "tongdontv-media",
      accessKeyId: "minioadmin",
      secretAccessKey: "super-secret-minio-key",
      region: "us-east-1",
    };
    const put = generatePresignedPutUrl({ ...base, key: "uploads/t1/audio.m4a" });
    const del = generatePresignedS3Url({ ...base, key: "uploads/t1/audio.m4a", method: "DELETE" });
    const list = generatePresignedS3Url({
      ...base,
      key: "",
      method: "GET",
      extraQuery: { "list-type": "2", prefix: "uploads/t1/" },
    });
    expect(del).toContain("/tongdontv-media/uploads/t1/audio.m4a?");
    expect(del).not.toEqual(put);
    expect(list).toContain("list-type=2");
    expect(list).toContain("prefix=uploads%2Ft1%2F");
    expect(list).toContain("X-Amz-Signature=");
  });

  it("deletes media objects by key and cleans up objects under title prefixes", async () => {
    const calls: Array<{ url: string; method: string }> = [];
    const storage = new S3MediaStorageClient({
      endpoint: "http://localhost:9000",
      bucket: "tongdontv-media",
      accessKeyId: "minioadmin",
      secretAccessKey: "super-secret-minio-key",
      region: "us-east-1",
      fetchImpl: async (url, init) => {
        const method = init?.method ?? "GET";
        calls.push({ url, method });
        if (method === "GET") {
          return {
            ok: true,
            status: 200,
            text: async () =>
              "<ListBucketResult><Contents><Key>uploads/t1/stale-source.mp4</Key></Contents>" +
              "<Contents><Key>packaged/t1/asset-1/master.m3u8</Key></Contents></ListBucketResult>",
          };
        }
        return { ok: true, status: 204, text: async () => "" };
      },
    });

    const result = await storage.deleteObjects({
      keys: ["uploads/t1/audio.m4a"],
      prefixes: ["uploads/t1/", "packaged/t1/"],
    });

    expect(result.failed).toEqual([]);
    expect(result.deletedKeys.sort()).toEqual(
      [
        "packaged/t1/asset-1/master.m3u8",
        "uploads/t1/audio.m4a",
        "uploads/t1/stale-source.mp4",
      ].sort(),
    );
    const listCalls = calls.filter((c) => c.method === "GET");
    expect(listCalls).toHaveLength(2);
    expect(listCalls[0]!.url).toContain("prefix=uploads%2Ft1%2F");
    const deleteCalls = calls.filter((c) => c.method === "DELETE");
    expect(deleteCalls).toHaveLength(3);
    expect(deleteCalls.some((c) => c.url.includes("/tongdontv-media/uploads/t1/audio.m4a?"))).toBe(true);
  });
});

describe("TMDb / OMDb metadata import mapping (CR-031)", () => {
  it("slugifies import titles deterministically", () => {
    expect(slugifyImportTitle("Stellar Drift: Requiem!")).toBe("stellar-drift-requiem");
    expect(slugifyImportTitle("  --Already--Sluggy--  ")).toBe("already-sluggy");
    expect(slugifyImportTitle("!!!")).toBe("imported-title");
  });

  it("maps TMDb multi-search results into import search DTOs", () => {
    const results = mapTmdbSearchResults({
      results: [
        {
          id: 603,
          media_type: "movie",
          title: "The Matrix",
          release_date: "1999-03-31",
          overview: "A hacker learns the truth.",
          poster_path: "/matrix.jpg",
          genre_ids: [28, 878],
        },
        {
          id: 1399,
          media_type: "tv",
          name: "Game of Thrones",
          first_air_date: "2011-04-17",
          overview: "Nine noble families wage war.",
          poster_path: "/got.jpg",
        },
        { id: 999, media_type: "person", name: "Keanu Reeves" },
      ],
    });
    expect(results).toEqual([
      {
        source: "tmdb",
        externalId: "603",
        mediaType: "movie",
        title: "The Matrix",
        year: 1999,
        synopsis: "A hacker learns the truth.",
        posterUrl: "https://image.tmdb.org/t/p/w500/matrix.jpg",
      },
      {
        source: "tmdb",
        externalId: "1399",
        mediaType: "series",
        title: "Game of Thrones",
        year: 2011,
        synopsis: "Nine noble families wage war.",
        posterUrl: "https://image.tmdb.org/t/p/w500/got.jpg",
      },
    ]);
  });

  it("maps a TMDb movie detail (credits + release dates + external ids) into a draft payload", () => {
    const draft = mapTmdbDetailToImportDraft(
      {
        id: 603,
        title: "The Matrix",
        overview: "A hacker learns the truth.",
        release_date: "1999-03-31",
        runtime: 136,
        poster_path: "/matrix.jpg",
        backdrop_path: "/matrix-bg.jpg",
        genres: [{ id: 28, name: "Action" }, { id: 878, name: "Science Fiction" }],
        credits: {
          cast: [{ name: "Keanu Reeves", character: "Neo" }],
          crew: [{ name: "Lana Wachowski", job: "Director" }, { name: "Lilly Wachowski", job: "Director" }],
        },
        release_dates: {
          results: [
            {
              iso_3166_1: "US",
              release_dates: [{ certification: "R" }],
            },
          ],
        },
        external_ids: { imdb_id: "tt0133093" },
        vote_average: 8.7,
      },
      "movie",
    );
    expect(draft).toMatchObject({
      source: "tmdb",
      externalId: "603",
      imdbId: "tt0133093",
      type: "movie",
      slug: "the-matrix",
      title: "The Matrix",
      synopsis: "A hacker learns the truth.",
      year: 1999,
      maturityRating: "r",
      runtimeMinutes: 136,
      genres: ["Action", "Science Fiction"],
      posterUrl: "https://image.tmdb.org/t/p/w500/matrix.jpg",
      backdropUrl: "https://image.tmdb.org/t/p/w1280/matrix-bg.jpg",
      rating: 8.7,
    });
    expect(draft.castCrew).toEqual([
      { name: "Keanu Reeves", role: "Neo" },
      { name: "Lana Wachowski", role: "Director" },
      { name: "Lilly Wachowski", role: "Director" },
    ]);
  });

  it("maps a TMDb series detail (content ratings) with TV maturity fallback", () => {
    const draft = mapTmdbDetailToImportDraft(
      {
        id: 1399,
        name: "Game of Thrones",
        overview: "Nine noble families wage war.",
        first_air_date: "2011-04-17",
        genres: [{ id: 10765, name: "Sci-Fi & Fantasy" }],
        content_ratings: { results: [{ iso_3166_1: "US", rating: "TV-MA" }] },
        external_ids: { imdb_id: "tt0944947" },
      },
      "series",
    );
    expect(draft).toMatchObject({
      type: "series",
      title: "Game of Thrones",
      slug: "game-of-thrones",
      maturityRating: "adult",
      imdbId: "tt0944947",
    });
  });

  it("maps OMDb search results and filters series entries to series type", () => {
    const results = mapOmdbSearchResults({
      Search: [
        { Title: "The Matrix", Year: "1999", imdbID: "tt0133093", Type: "movie", Poster: "https://img/matrix.jpg" },
        { Title: "The Matrix Reloaded", Year: "2003", imdbID: "tt0234215", Type: "movie", Poster: "N/A" },
        { Title: "Matrix: Behind", Year: "2004–2006", imdbID: "tt0000001", Type: "series", Poster: "N/A" },
      ],
      Response: "True",
      totalResults: "3",
    });
    expect(results).toEqual([
      {
        source: "omdb",
        externalId: "tt0133093",
        mediaType: "movie",
        title: "The Matrix",
        year: 1999,
        posterUrl: "https://img/matrix.jpg",
      },
      {
        source: "omdb",
        externalId: "tt0234215",
        mediaType: "movie",
        title: "The Matrix Reloaded",
        year: 2003,
      },
      {
        source: "omdb",
        externalId: "tt0000001",
        mediaType: "series",
        title: "Matrix: Behind",
        year: 2004,
      },
    ]);
  });

  it("maps an OMDb detail into a draft payload (Rated PG-13 -> pg13, N/A handling)", () => {
    const draft = mapOmdbDetailToImportDraft({
      Title: "The Matrix",
      Year: "1999",
      Rated: "PG-13",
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
    expect(draft).toMatchObject({
      source: "omdb",
      externalId: "tt0133093",
      imdbId: "tt0133093",
      type: "movie",
      slug: "the-matrix",
      title: "The Matrix",
      maturityRating: "pg13",
      runtimeMinutes: 136,
      genres: ["Action", "Sci-Fi"],
      posterUrl: "https://img/matrix.jpg",
      rating: 8.7,
    });
    expect(draft.castCrew).toEqual([
      { name: "Keanu Reeves", role: "Cast" },
      { name: "Laurence Fishburne", role: "Cast" },
      { name: "Lana Wachowski", role: "Director" },
      { name: "Lilly Wachowski", role: "Director" },
    ]);
  });

  it("falls back to pg13 maturity when OMDb Rated is N/A", () => {
    const draft = mapOmdbDetailToImportDraft({
      Title: "Obscure Short",
      Year: "1980",
      Rated: "N/A",
      Runtime: "N/A",
      Genre: "N/A",
      Director: "N/A",
      Actors: "N/A",
      Plot: "N/A",
      Poster: "N/A",
      imdbRating: "N/A",
      imdbID: "tt0000002",
      Type: "movie",
      Response: "True",
    });
    expect(draft.maturityRating).toBe("pg13");
    expect(draft.runtimeMinutes).toBeUndefined();
    expect(draft.genres).toEqual([]);
    expect(draft.castCrew).toEqual([]);
    expect(draft.posterUrl).toBeUndefined();
  });
});
