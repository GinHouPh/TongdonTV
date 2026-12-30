import { describe, expect, it } from "vitest";
import type { MediaStorageClient, MediaStorageDeleteRequest, MediaStorageDeleteResult } from "@tongdontv/services/content";
import { generateEphemeralEd25519Keys, signAccessToken } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { createContentModule, createInMemoryContentRepository } from "./content.router.js";

const EDITOR_ID = "11111111-1111-4111-8111-111111111111";
const TENANT_ID = "00000000-0000-0000-0000-000000000001";

function createFakeStorage() {
  const requests: MediaStorageDeleteRequest[] = [];
  const client: MediaStorageClient = {
    async deleteObjects(request): Promise<MediaStorageDeleteResult> {
      requests.push(request);
      return { deletedKeys: [...request.keys], failed: [] };
    },
  };
  return { client, requests };
}

async function buildAppWithStorage() {
  const keys = generateEphemeralEd25519Keys();
  const repo = createInMemoryContentRepository({
    rolesByUserId: new Map([[EDITOR_ID, ["content_editor"]]]),
  });
  const storage = createFakeStorage();

  const series = await repo.createTitle({
    slug: "delete-series",
    type: "series",
    parentTitleId: null,
    title: "Delete Series",
    synopsis: null,
    maturityRating: "tv14",
    genres: [],
    castCrew: [],
    relatedTitleIds: [],
  });
  const season = await repo.createTitle({
    slug: "delete-series-s1",
    type: "season",
    parentTitleId: series.id,
    title: "Season 1",
    synopsis: null,
    maturityRating: "tv14",
    genres: [],
    castCrew: [],
    relatedTitleIds: [],
    seasonNumber: 1,
  });
  const episode = await repo.createTitle({
    slug: "delete-series-s1e1",
    type: "episode",
    parentTitleId: season.id,
    title: "Episode 1",
    synopsis: null,
    maturityRating: "tv14",
    genres: [],
    castCrew: [],
    relatedTitleIds: [],
    seasonNumber: 1,
    episodeNumber: 1,
    audioSources: [{ id: "audio-1", label: "Audio", storageKey: "uploads/episode/audio.m4a" }],
  });

  repo.seedAsset(series.id, {
    id: "asset-series",
    kind: "video_source",
    processingStatus: "ready",
    storageKey: "packaged/series/master.m3u8",
  });
  repo.seedAsset(season.id, {
    id: "asset-season",
    kind: "video_source",
    processingStatus: "ready",
    storageKey: "packaged/season/master.m3u8",
  });
  repo.seedAsset(episode.id, {
    id: "asset-episode",
    kind: "video_source",
    processingStatus: "ready",
    storageKey: "packaged/episode/master.m3u8",
  });

  const movie = await repo.createTitle({
    slug: "delete-movie",
    type: "movie",
    parentTitleId: null,
    title: "Delete Movie",
    synopsis: null,
    maturityRating: "pg13",
    genres: [],
    castCrew: [],
    relatedTitleIds: [],
    subtitleSources: [{ id: "sub-1", label: "Subtitles", storageKey: "uploads/movie/en.srt" }],
  });
  repo.seedAsset(movie.id, {
    id: "asset-movie",
    kind: "video_source",
    processingStatus: "ready",
    storageKey: "uploads/movie/source.mp4",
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
        mediaStorage: storage.client,
      }),
    ],
  });
  const editorToken = signAccessToken(
    { sub: EDITOR_ID, tenantId: TENANT_ID, roles: ["content_editor"], mfaVerified: true },
    { privateKeyPem: keys.privateKeyPem },
  );
  return { app, repo, storage, editorToken, series, season, episode, movie };
}

function headers(token: string) {
  return { authorization: `Bearer ${token}` };
}

describe("Title deletion cascades to seasons, episodes, media files and other dependents", () => {
  it("deleting a TV show deletes its seasons and episodes and their stored media", async () => {
    const { app, repo, storage, editorToken, series, season, episode } =
      await buildAppWithStorage();

    const res = await app.inject({
      method: "DELETE",
      url: `/api/v1/admin/titles/${series.id}`,
      headers: headers(editorToken),
    });

    expect(res.statusCode).toBe(204);
    expect(await repo.getTitleById(series.id)).toBeNull();
    expect(await repo.getTitleById(season.id)).toBeNull();
    expect(await repo.getTitleById(episode.id)).toBeNull();

    expect(storage.requests).toHaveLength(1);
    const request = storage.requests[0]!;
    expect(request.keys).toEqual(
      expect.arrayContaining([
        "packaged/series/master.m3u8",
        "packaged/season/master.m3u8",
        "packaged/episode/master.m3u8",
        "uploads/episode/audio.m4a",
      ]),
    );
    expect(request.prefixes).toEqual(
      expect.arrayContaining([
        `uploads/${series.id}/`,
        `packaged/${series.id}/`,
        `uploads/${season.id}/`,
        `packaged/${season.id}/`,
        `uploads/${episode.id}/`,
        `packaged/${episode.id}/`,
      ]),
    );
    await app.close();
  });

  it("deleting a movie removes its media files from object storage", async () => {
    const { app, repo, storage, editorToken, movie } = await buildAppWithStorage();

    const res = await app.inject({
      method: "DELETE",
      url: `/api/v1/admin/titles/${movie.id}`,
      headers: headers(editorToken),
    });

    expect(res.statusCode).toBe(204);
    expect(await repo.getTitleById(movie.id)).toBeNull();
    expect(storage.requests).toHaveLength(1);
    expect(storage.requests[0]!.keys).toEqual(
      expect.arrayContaining(["uploads/movie/source.mp4", "uploads/movie/en.srt"]),
    );
    expect(storage.requests[0]!.prefixes).toEqual(
      expect.arrayContaining([`uploads/${movie.id}/`, `packaged/${movie.id}/`]),
    );
    await app.close();
  });

  it("blocks deleting a show while any season or episode is published", async () => {
    const { app, repo, storage, editorToken, series, season, episode } =
      await buildAppWithStorage();
    await repo.updateTitleStatus({ id: episode.id, targetStatus: "published", publishAt: null });

    const res = await app.inject({
      method: "DELETE",
      url: `/api/v1/admin/titles/${series.id}`,
      headers: headers(editorToken),
    });

    expect(res.statusCode).toBe(409);
    expect(await repo.getTitleById(series.id)).not.toBeNull();
    expect(await repo.getTitleById(season.id)).not.toBeNull();
    expect(await repo.getTitleById(episode.id)).not.toBeNull();
    expect(storage.requests).toHaveLength(0);
    await app.close();
  });

  it("bulk delete cascades the full TV show tree and removes media files", async () => {
    const { app, repo, storage, editorToken, series, season, episode } =
      await buildAppWithStorage();

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles/bulk-delete",
      headers: headers(editorToken),
      payload: { ids: [series.id] },
    });

    expect(res.statusCode).toBe(200);
    expect((res.json() as { data: Array<{ status: string }> }).data[0]?.status).toBe("deleted");
    expect(await repo.getTitleById(series.id)).toBeNull();
    expect(await repo.getTitleById(season.id)).toBeNull();
    expect(await repo.getTitleById(episode.id)).toBeNull();
    expect(storage.requests).toHaveLength(1);
    expect(storage.requests[0]!.keys).toEqual(
      expect.arrayContaining(["packaged/series/master.m3u8", "packaged/episode/master.m3u8"]),
    );
    await app.close();
  });

  it("still deletes title metadata when object-storage deletion fails and audits the failure", async () => {
    const { app, repo, editorToken, movie } = await buildAppWithStorage();
    const failingStorage: MediaStorageClient = {
      async deleteObjects() {
        return { deletedKeys: [], failed: [{ key: "uploads/movie/source.mp4", error: "HTTP 500" }] };
      },
    };
    const keys = generateEphemeralEd25519Keys();
    const failingApp = await buildApp({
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
          mediaStorage: failingStorage,
        }),
      ],
    });
    const token = signAccessToken(
      { sub: EDITOR_ID, tenantId: TENANT_ID, roles: ["content_editor"], mfaVerified: true },
      { privateKeyPem: keys.privateKeyPem },
    );

    const res = await failingApp.inject({
      method: "DELETE",
      url: `/api/v1/admin/titles/${movie.id}`,
      headers: headers(token),
    });

    expect(res.statusCode).toBe(204);
    expect(await repo.getTitleById(movie.id)).toBeNull();
    expect(
      repo.auditEvents.some(
        (event) => event.action === "cms.title.media_delete" && event.outcome === "failure",
      ),
    ).toBe(true);
    await failingApp.close();
    await app.close();
    expect(editorToken).toBeTruthy();
  });
});
