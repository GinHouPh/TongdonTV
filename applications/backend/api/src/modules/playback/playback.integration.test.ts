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
import {
  createPostgresPlaybackRepository,
  RedisConcurrencyLeaseStore,
} from "./playback.repository.js";
import { createPlaybackModule } from "./playback.router.js";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://tongdontv:tongdontv_dev@localhost:15432/tongdontv";
const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:16379";

let pgClient: PostgresClient | undefined;
let integrationDbUrl = DATABASE_URL;

beforeAll(async () => {
  const adminUrl = new URL(DATABASE_URL);
  const targetDb = `task016_int_${Date.now()}`;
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
  if (dbName.startsWith("task016_int_")) {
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

describe("Integration: Playback Authorization, Redis Concurrency Lease & PG Watch Progress on PostgreSQL + Redis", () => {
  it("enforces entitlement, territory, maturity, Redis concurrency limit, heartbeat progress, and admin preview audit", async () => {
    const keys = crypto.generateKeyPairSync("ed25519", {
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });

    const userId = crypto.randomUUID();
    const adminId = crypto.randomUUID();
    const profileId = crypto.randomUUID();
    const device1Id = crypto.randomUUID();
    const device2Id = crypto.randomUUID();
    const titleId = crypto.randomUUID();
    const planId = crypto.randomUUID();

    await pgClient!.pool.query(`INSERT INTO users (id, email, status) VALUES ($1, $2, 'active')`, [
      userId,
      "viewer-playback@tongdontv.local",
    ]);
    await pgClient!.pool.query(`INSERT INTO users (id, email, status) VALUES ($1, $2, 'active')`, [
      adminId,
      "admin-playback@tongdontv.local",
    ]);
    await pgClient!.pool.query(
      `INSERT INTO profiles (id, user_id, display_name, maturity_rating, is_kids) VALUES ($1, $2, 'Adult', 'adult', false)`,
      [profileId, userId],
    );
    await pgClient!.pool.query(
      `INSERT INTO devices (id, user_id, device_fingerprint, platform, display_name) VALUES ($1, $2, 'fp-1', 'web', 'Browser 1'), ($3, $2, 'fp-2', 'web', 'Browser 2')`,
      [device1Id, userId, device2Id],
    );
    await pgClient!.pool.query(
      `INSERT INTO plans (id, code, name, billing_interval, price_minor, currency, max_concurrent_streams, max_devices, trial_days, is_active) VALUES ($1, 'basic', 'Basic', 'monthly', 999, 'USD', 1, 5, 0, true)`,
      [planId],
    );
    await pgClient!.pool.query(
      `INSERT INTO entitlements (user_id, scope_type, scope_id, source_type, status, valid_from) VALUES ($1, 'plan', $2, 'subscription', 'active', now() - interval '1 hour')`,
      [userId, planId],
    );
    await pgClient!.pool.query(
      `INSERT INTO titles (id, slug, type, title, synopsis, maturity_rating, editorial_status, publish_at) VALUES ($1, 'playback-pg-film', 'movie', 'Playback Film', 'Feature', 'pg13', 'published', now() - interval '1 hour')`,
      [titleId],
    );
    await pgClient!.pool.query(
      `INSERT INTO territory_rights (title_id, country_code, access_type, valid_from, is_allowed) VALUES ($1, 'US', 'svod', now() - interval '1 hour', true)`,
      [titleId],
    );
    await pgClient!.pool.query(
      `INSERT INTO media_assets (title_id, kind, storage_key, processing_status, duration_seconds) VALUES ($1, 'video_source', 'packaged/playback-pg-film/master.m3u8', 'ready', 600)`,
      [titleId],
    );

    const redis = createRedisClient({ url: REDIS_URL });
    const repo = createPostgresPlaybackRepository(pgClient!.pool);
    const leaseStore = new RedisConcurrencyLeaseStore(redis);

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
        createPlaybackModule({
          repository: repo,
          leaseStore,
          jwtPublicKeyPem: keys.publicKey,
        }),
      ],
    });

    try {
      const viewerToken = signAccessToken(
        {
          sub: userId,
          tenantId: "00000000-0000-0000-0000-000000000001",
          roles: ["viewer"],
          mfaVerified: true,
        },
        { privateKeyPem: keys.privateKey },
      );
      const adminToken = signAccessToken(
        {
          sub: adminId,
          tenantId: "00000000-0000-0000-0000-000000000001",
          roles: ["content_editor"],
          mfaVerified: true,
        },
        { privateKeyPem: keys.privateKey },
      );

      const auth1 = await app.inject({
        method: "POST",
        url: "/api/v1/playback/authorize",
        headers: { authorization: `Bearer ${viewerToken}`, "x-country-code": "US" },
        payload: { titleId, profileId, deviceId: device1Id, preferredProtocol: "hls" },
      });
      expect(auth1.statusCode).toBe(200);
      const sessionId = auth1.json().sessionId as string;

      // Second concurrent device blocked by Redis 90s lease
      const auth2Blocked = await app.inject({
        method: "POST",
        url: "/api/v1/playback/authorize",
        headers: { authorization: `Bearer ${viewerToken}`, "x-country-code": "US" },
        payload: { titleId, profileId, deviceId: device2Id, preferredProtocol: "hls" },
      });
      expect(auth2Blocked.statusCode).toBe(403);

      // Heartbeat + continue-watching + stop
      const hb = await app.inject({
        method: "POST",
        url: "/api/v1/playback/heartbeat",
        headers: { authorization: `Bearer ${viewerToken}` },
        payload: { sessionId, positionSeconds: 120, durationSeconds: 600 },
      });
      expect(hb.statusCode).toBe(200);

      const cw = await app.inject({
        method: "GET",
        url: `/api/v1/me/continue-watching?profileId=${profileId}`,
        headers: { authorization: `Bearer ${viewerToken}` },
      });
      expect(cw.statusCode).toBe(200);
      expect(cw.json().data[0].positionSeconds).toBe(120);

      const stopped = await app.inject({
        method: "POST",
        url: "/api/v1/playback/stop",
        headers: { authorization: `Bearer ${viewerToken}` },
        payload: { sessionId, positionSeconds: 130 },
      });
      expect(stopped.statusCode).toBe(204);

      // Preview audit check
      const preview = await app.inject({
        method: "POST",
        url: `/api/v1/admin/titles/${titleId}/preview-playback`,
        headers: { authorization: `Bearer ${adminToken}` },
        payload: { preferredProtocol: "hls" },
      });
      expect(preview.statusCode).toBe(200);

      const audit = await pgClient!.pool.query<{ action: string }>(
        `SELECT action FROM audit_events WHERE target_id = $1`,
        [titleId],
      );
      expect(audit.rows[0]?.action).toBe("cms.title.preview_playback");
    } finally {
      await redis.client.del(`tongdontv:concurrency:${userId}`);
      await redis.close();
      await app.close();
    }
  });
});
