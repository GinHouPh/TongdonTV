import crypto from "node:crypto";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import {
  createPostgresClient,
  createRedisClient,
  type PostgresClient,
} from "@tongdontv/services/core";
import { signAccessToken } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { createPostgresMediaRepository } from "../media/media.repository.js";
import { createMediaModule } from "../media/media.router.js";
import { createPostgresContentRepository } from "./content.repository.js";
import { createContentModule } from "./content.router.js";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://tongdontv:tongdontv_dev@localhost:15432/tongdontv";
const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:16379";

let pgClient: PostgresClient | undefined;
let integrationDbUrl = DATABASE_URL;

beforeAll(async () => {
  const adminUrl = new URL(DATABASE_URL);
  const targetDb = `task014_int_${Date.now()}`;
  const bootstrapUrl = new URL(DATABASE_URL);
  bootstrapUrl.pathname = "/postgres";
  const bootstrapClient = createPostgresClient({ connectionString: bootstrapUrl.toString() });
  try {
    await bootstrapClient.pool.query(`CREATE DATABASE ${targetDb}`);
  } finally {
    await bootstrapClient.close();
  }
  adminUrl.pathname = `/${targetDb}`;
  integrationDbUrl = adminUrl.toString();
  pgClient = createPostgresClient({ connectionString: integrationDbUrl });
  await migrate(pgClient.db, { migrationsFolder: path.resolve(process.cwd(), "migrations") });
});

afterAll(async () => {
  await pgClient?.close();
  const dbName = new URL(integrationDbUrl).pathname.slice(1);
  if (dbName.startsWith("task014_int_")) {
    const bootstrapUrl = new URL(DATABASE_URL);
    bootstrapUrl.pathname = "/postgres";
    const bootstrapClient = createPostgresClient({ connectionString: bootstrapUrl.toString() });
    try {
      await bootstrapClient.pool.query(
        `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
        [dbName],
      );
      await bootstrapClient.pool.query(`DROP DATABASE IF EXISTS ${dbName}`);
    } finally {
      await bootstrapClient.close();
    }
  }
});

describe("Integration: CMS Title, Media Upload Queue, WF-001 Publish & Experience on PostgreSQL + Redis", () => {
  it("flows a Title end-to-end: create -> upload-url -> Redis queue + asset ready -> territory -> review -> publish -> home experience", async () => {
    const keys = crypto.generateKeyPairSync("ed25519", {
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });

    const redis = createRedisClient({ url: REDIS_URL });
    const streamKey = `tongdontv:test:transcode:${Date.now()}`;

    const contentRepo = createPostgresContentRepository(pgClient!.pool);
    const mediaRepo = createPostgresMediaRepository(pgClient!.pool);

    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        PORT: "4000",
        DATABASE_URL: integrationDbUrl,
        REDIS_URL,
        LOG_LEVEL: "silent",
      }),
      postgresCheck: () => pgClient!.checkHealth(),
      redisCheck: () => redis.checkHealth(),
      modulesDir: "__nonexistent_modules_dir__",
      extraModules: [
        createContentModule({ repository: contentRepo, jwtPublicKeyPem: keys.publicKey }),
        createMediaModule({
          repository: mediaRepo,
          jwtPublicKeyPem: keys.publicKey,
          onEnqueueTranscode: async (payload) => {
            await redis.client.xadd(streamKey, "*", "payload", JSON.stringify(payload));
          },
        }),
      ],
    });

    try {
      const editorUserId = crypto.randomUUID();
      await pgClient!.pool.query(
        `INSERT INTO users (id, email, status) VALUES ($1, $2, 'active')`,
        [editorUserId, `editor-${editorUserId.slice(0, 8)}@tongdontv.local`],
      );
      const editorToken = signAccessToken(
        {
          sub: editorUserId,
          tenantId: "00000000-0000-0000-0000-000000000001",
          roles: ["content_editor", "reviewer_publisher"],
          mfaVerified: true,
        },
        { privateKeyPem: keys.privateKey },
      );

      // 1. Create title draft
      const createRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/titles",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          slug: "horizon-zero-dawn",
          type: "movie",
          title: "Horizon Signal",
          synopsis: "Original sci-fi feature.",
          maturityRating: "pg13",
        },
      });
      expect(createRes.statusCode).toBe(201);
      const titleId = createRes.json().data.id as string;

      // 2. Upload video source & poster artwork
      const videoRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/assets/upload-url",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          titleId,
          kind: "video_source",
          filename: "horizon.mp4",
          contentType: "video/mp4",
          byteSize: 2048000,
          checksum: "sha256:horizon001",
        },
      });
      expect(videoRes.statusCode).toBe(201);
      const videoAssetId = videoRes.json().assetId as string;

      const posterRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/assets/upload-url",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          titleId,
          kind: "poster",
          filename: "horizon-poster.jpg",
          contentType: "image/jpeg",
          byteSize: 54000,
          checksum: "sha256:poster001",
        },
      });
      expect(posterRes.statusCode).toBe(201);

      // Verify Redis enqueue occurred
      const queuedMsgs = await redis.client.xrange(streamKey, "-", "+");
      expect(queuedMsgs.length).toBe(1);

      // Simulate worker completion updating transcode_jobs + media_assets in Postgres
      await pgClient!.pool.query(
        `UPDATE transcode_jobs SET status = 'completed', attempts = 1, finished_at = now() WHERE asset_id = $1`,
        [videoAssetId],
      );
      await pgClient!.pool.query(
        `UPDATE media_assets SET processing_status = 'ready', duration_seconds = 120 WHERE id = $1`,
        [videoAssetId],
      );

      // 3. Submit review -> attempt publish without territory -> blocked
      await app.inject({
        method: "POST",
        url: `/api/v1/admin/titles/${titleId}/transition`,
        headers: { authorization: `Bearer ${editorToken}` },
        payload: { targetStatus: "review" },
      });
      const blocked = await app.inject({
        method: "POST",
        url: `/api/v1/admin/titles/${titleId}/transition`,
        headers: { authorization: `Bearer ${editorToken}` },
        payload: { targetStatus: "published" },
      });
      expect(blocked.statusCode).toBe(400);
      expect(blocked.json().error.details.blockers).toContain("MISSING_TERRITORY_RIGHT");

      // 4. Add US territory right and publish
      const territoryRes = await app.inject({
        method: "POST",
        url: `/api/v1/admin/titles/${titleId}/territories`,
        headers: { authorization: `Bearer ${editorToken}` },
        payload: { countryCode: "US", accessType: "svod", isAllowed: true },
      });
      expect(territoryRes.statusCode).toBe(200);

      const pubRes = await app.inject({
        method: "POST",
        url: `/api/v1/admin/titles/${titleId}/transition`,
        headers: { authorization: `Bearer ${editorToken}` },
        payload: { targetStatus: "published" },
      });
      expect(pubRes.statusCode).toBe(200);
      expect(pubRes.json().data.editorialStatus).toBe("published");

      // 5. Place into homepage experience and verify country filtering (US visible, JP hidden)
      await app.inject({
        method: "PUT",
        url: "/api/v1/admin/experience",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          platform: "web",
          publish: true,
          layoutJson: {
            hero: { titleId },
            rails: [
              {
                id: "44444444-4444-4444-8444-444444444444",
                title: "New Releases",
                titleIds: [titleId],
              },
            ],
          },
        },
      });

      const usHome = await app.inject({
        method: "GET",
        url: "/api/v1/experience/home?platform=web",
        headers: { "x-country-code": "US" },
      });
      expect(usHome.statusCode).toBe(200);
      expect(usHome.json().rails[0].items.map((i: { slug: string }) => i.slug)).toEqual([
        "horizon-zero-dawn",
      ]);

      const jpHome = await app.inject({
        method: "GET",
        url: "/api/v1/experience/home?platform=web",
        headers: { "x-country-code": "JP" },
      });
      expect(jpHome.statusCode).toBe(200);
      expect(jpHome.json().rails[0].items).toEqual([]);

      // 6. CR-017 SDUI Postgres integration: multi-page slug, collection binding, rollback, navigation & appearance
      const colRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/collections",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          slug: "pg-curated-movies",
          title: "Curated Movies",
          kind: "curated",
          sortOrder: 0,
          isActive: true,
          titleIds: [titleId],
        },
      });
      expect(colRes.statusCode).toBe(201);
      const collectionId = colRes.json().data.id as string;

      const sduiV1 = await app.inject({
        method: "PUT",
        url: "/api/v1/admin/experience",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          platform: "web",
          pageSlug: "movies",
          publish: true,
          layoutJson: {
            hero: { titleId },
            sections: [
              {
                id: "pg-rail-1",
                type: "collection_rail",
                title: "Trending in PG",
                cardStyle: "top_10_ranked",
                collectionId,
              },
            ],
          },
        },
      });
      expect(sduiV1.statusCode).toBe(200);
      expect(sduiV1.json().pageSlug).toBe("movies");
      expect(sduiV1.json().version).toBe(1);
      const v1Id = sduiV1.json().id as string;

      const pgMoviesUs = await app.inject({
        method: "GET",
        url: "/api/v1/experience/pages/movies?platform=web",
        headers: { "x-country-code": "US" },
      });
      expect(pgMoviesUs.statusCode).toBe(200);
      expect(pgMoviesUs.json().sections[0].items.map((i: { slug: string }) => i.slug)).toEqual([
        "horizon-zero-dawn",
      ]);

      await app.inject({
        method: "PUT",
        url: "/api/v1/admin/experience",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          platform: "web",
          pageSlug: "movies",
          publish: true,
          layoutJson: { hero: null, sections: [] },
        },
      });

      const rollbackRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/experience/rollback",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: { versionId: v1Id },
      });
      expect(rollbackRes.statusCode).toBe(200);
      expect(rollbackRes.json().version).toBe(3);

      const navRes = await app.inject({
        method: "PUT",
        url: "/api/v1/admin/experience/navigation",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          platform: "web",
          publish: true,
          items: [
            {
              id: "pg-nav-movies",
              parentId: null,
              label: "Movies",
              targetPageSlug: "movies",
              sortOrder: 1,
              isActive: true,
              platforms: ["web"],
            },
            {
              id: "pg-nav-sub",
              parentId: "pg-nav-movies",
              label: "Action",
              targetPageSlug: "movies",
              sortOrder: 2,
              isActive: true,
              platforms: ["web"],
            },
          ],
          header: {
            logoShape: "square",
            logoText: "TongdonTV",
            styleVariant: "solid",
            actions: [{ id: "a1", kind: "search", label: "Search", enabled: true, sortOrder: 0 }],
          },
        },
      });
      expect(navRes.statusCode).toBe(200);
      expect(navRes.json().header.logoShape).toBe("square");

      const appRes = await app.inject({
        method: "PUT",
        url: "/api/v1/admin/experience/appearance",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          platform: "web",
          publish: true,
          theme: {
            presetName: "Crimson Dark",
            accentColor: "#D90429",
            surfaceMode: "dark",
            bannerText: "Festivals live",
          },
          popups: [],
          footer: {
            companyName: "TongdonTV",
            companyDescription: "OTT Studio",
            copyrightText: "© 2026 TongdonTV",
            columns: [],
          },
        },
      });
      expect(appRes.statusCode).toBe(200);
      expect(appRes.json().footer.companyName).toBe("TongdonTV");

      const bootstrapPg = await app.inject({
        method: "GET",
        url: "/api/v1/experience/bootstrap?platform=web&pageSlug=movies",
        headers: { "x-country-code": "US" },
      });
      expect(bootstrapPg.statusCode).toBe(200);
      expect(bootstrapPg.json().navigation.items[1].parentId).toBe("pg-nav-movies");
      expect(bootstrapPg.json().appearance.footer.companyName).toBe("TongdonTV");
      expect(bootstrapPg.json().page.sections[0].items.map((i: { slug: string }) => i.slug)).toEqual([
        "horizon-zero-dawn",
      ]);

      // CR-019: PG16 page create, metadata list & delete + DR-004 audit
      const pgPageCreate = await app.inject({
        method: "POST",
        url: "/api/v1/admin/experience/pages",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          pageName: "Anime Hub",
          pageSlug: "anime-hub",
          description: "Curated anime premieres",
          thumbnailUrl: "https://cdn.example/anime.jpg",
          platform: "web",
          starterWidgetType: "vertical_thumbnail_banner",
          publish: false,
        },
      });
      expect(pgPageCreate.statusCode).toBe(201);
      expect(pgPageCreate.json().pageMeta?.pageName).toBe("Anime Hub");

      const pgPageList = await app.inject({
        method: "GET",
        url: "/api/v1/admin/experience/pages?platform=web",
        headers: { authorization: `Bearer ${editorToken}` },
      });
      expect(pgPageList.statusCode).toBe(200);
      expect(
        pgPageList.json().data.some(
          (p: { pageSlug: string; pageName?: string }) =>
            p.pageSlug === "anime-hub" && p.pageName === "Anime Hub",
        ),
      ).toBe(true);

      const pgPageDel = await app.inject({
        method: "DELETE",
        url: "/api/v1/admin/experience/pages/anime-hub?platform=web",
        headers: { authorization: `Bearer ${editorToken}` },
      });
      expect(pgPageDel.statusCode).toBe(204);

      const auditRows = await pgClient!.pool.query<{ action: string }>(
        `SELECT action FROM audit_events WHERE action LIKE 'cms.experience.%'`,
      );
      expect(auditRows.rows.map((r) => r.action)).toContain("cms.experience.rollback");
      expect(auditRows.rows.map((r) => r.action)).toContain("cms.experience.page.create");
      expect(auditRows.rows.map((r) => r.action)).toContain("cms.experience.page.delete");
    } finally {
      await redis.client.del(streamKey);
      await redis.close();
      await app.close();
    }
  });
});
