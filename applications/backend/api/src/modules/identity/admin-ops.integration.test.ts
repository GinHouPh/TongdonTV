import crypto from "node:crypto";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createPostgresClient, type PostgresClient } from "@tongdontv/services/core";
import { signAccessToken } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";

const BASE_PG_URL =
  process.env.DATABASE_URL ?? "postgresql://tongdontv:tongdontv_dev@127.0.0.1:15432/postgres";
const targetDb = `admin_ops_it_${Date.now()}`;

let pgClient: PostgresClient | null = null;
let integrationDbUrl = "";

describe("TASK-031 & TASK-036 Admin Operational Endpoints (PostgreSQL integration)", () => {
  beforeAll(async () => {
    const adminUrl = new URL(BASE_PG_URL);
    adminUrl.pathname = "/postgres";
    const bootstrap = createPostgresClient({ connectionString: adminUrl.toString() });
    try {
      await bootstrap.pool.query(`CREATE DATABASE ${targetDb}`);
    } finally {
      await bootstrap.close();
    }
    const dbUrl = new URL(BASE_PG_URL);
    dbUrl.pathname = `/${targetDb}`;
    integrationDbUrl = dbUrl.toString();

    pgClient = createPostgresClient({ connectionString: integrationDbUrl });
    await migrate(pgClient.db, {
      migrationsFolder: path.resolve(process.cwd(), "migrations"),
    });
  });

  afterAll(async () => {
    if (pgClient) {
      await pgClient.close();
      pgClient = null;
    }
    const adminUrl = new URL(BASE_PG_URL);
    adminUrl.pathname = "/postgres";
    const bootstrap = createPostgresClient({ connectionString: adminUrl.toString() });
    try {
      await bootstrap.pool.query(`DROP DATABASE IF EXISTS ${targetDb} WITH (FORCE)`);
    } finally {
      await bootstrap.close();
    }
  });

  it("persists and queries providers, customer detail/billing, title/commerce summaries, and media job retry in PG16", async () => {
    const keys = crypto.generateKeyPairSync("ed25519", {
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });
    const encKey = crypto.randomBytes(32).toString("base64");
    process.env.DATABASE_URL = integrationDbUrl;
    process.env.JWT_PRIVATE_KEY = keys.privateKey;
    process.env.JWT_PUBLIC_KEY = keys.publicKey;
    process.env.APP_ENCRYPTION_KEY = encKey;

    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        PORT: "4000",
        DATABASE_URL: integrationDbUrl,
        REDIS_URL: process.env.REDIS_URL ?? "redis://127.0.0.1:16379",
        JWT_PRIVATE_KEY: keys.privateKey,
        JWT_PUBLIC_KEY: keys.publicKey,
        APP_ENCRYPTION_KEY: encKey,
        LOG_LEVEL: "silent",
      }),
      postgresCheck: () => pgClient!.checkHealth(),
      redisCheck: async () => true,
    });

    try {
      const superId = crypto.randomUUID();
      await pgClient!.pool.query(
        `INSERT INTO users (id, email, status, mfa_enabled) VALUES ($1, 'super-it@tongdontv.local', 'active', true)`,
        [superId],
      );
      const token = signAccessToken(
        {
          sub: superId,
          tenantId: "00000000-0000-0000-0000-000000000001",
          roles: ["super_admin", "content_editor", "finance_operator"],
          mfaVerified: true,
        },
        { privateKeyPem: keys.privateKey },
      );

      const providerId = crypto.randomUUID();
      await app.inject({
        method: "PUT",
        url: `/api/v1/admin/providers/${providerId}`,
        headers: { authorization: `Bearer ${token}` },
        payload: {
          adapterKey: "stripe",
          config: { webhookSecret: "whsec_pg_secret", mode: "sandbox" },
          isActive: true,
        },
      });
      const listProv = await app.inject({
        method: "GET",
        url: "/api/v1/admin/providers",
        headers: { authorization: `Bearer ${token}` },
      });
      expect(listProv.statusCode).toBe(200);
      expect(listProv.body).not.toContain("whsec_pg_secret");
      expect((listProv.json() as { data: Array<{ id: string }> }).data[0]?.id).toBe(providerId);

      const regRes = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        payload: {
          email: "pg-cust@tongdontv.local",
          password: "StrongPassword!12345",
          displayName: "Living Room",
        },
      });
      const custId = (regRes.json() as { user: { id: string } }).user.id;
      const userDetail = await app.inject({
        method: "GET",
        url: `/api/v1/admin/users/${custId}`,
        headers: { authorization: `Bearer ${token}` },
      });
      expect(userDetail.statusCode).toBe(200);
      expect(
        (userDetail.json() as { profiles: Array<{ displayName: string }> }).profiles[0]?.displayName,
      ).toBe("Living Room");

      const titleRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/titles",
        headers: { authorization: `Bearer ${token}` },
        payload: {
          slug: "pg-admin-title",
          type: "movie",
          title: "PG Admin Title",
          maturityRating: "pg13",
        },
      });
      const titleId = (titleRes.json() as { data: { id: string } }).data.id;
      await app.inject({
        method: "POST",
        url: "/api/v1/admin/assets/upload-url",
        headers: { authorization: `Bearer ${token}` },
        payload: {
          titleId,
          kind: "video_source",
          filename: "pg.mp4",
          contentType: "video/mp4",
          byteSize: 2048,
          checksum: "sha256:pg",
        },
      });
      await pgClient!.pool.query(
        `UPDATE transcode_jobs SET status = 'failed', error_summary = 'ffmpeg exit 1'`,
      );

      const jobsRes = await app.inject({
        method: "GET",
        url: "/api/v1/admin/jobs?status=failed",
        headers: { authorization: `Bearer ${token}` },
      });
      expect(jobsRes.statusCode).toBe(200);
      const jobId = (jobsRes.json() as { data: Array<{ id: string }> }).data[0]!.id;

      const retryRes = await app.inject({
        method: "POST",
        url: `/api/v1/admin/jobs/${jobId}/retry`,
        headers: { authorization: `Bearer ${token}` },
      });
      expect(retryRes.statusCode).toBe(200);
      expect((retryRes.json() as { data: { status: string; attempts: number } }).data.status).toBe(
        "queued",
      );

      const titleSum = await app.inject({
        method: "GET",
        url: "/api/v1/admin/titles/summary",
        headers: { authorization: `Bearer ${token}` },
      });
      expect(titleSum.statusCode).toBe(200);
      expect((titleSum.json() as { total: number }).total).toBe(1);

      const commerceSum = await app.inject({
        method: "GET",
        url: "/api/v1/admin/commerce/summary",
        headers: { authorization: `Bearer ${token}` },
      });
      expect(commerceSum.statusCode).toBe(200);

      // CR-007 PG Integration: Module 14 (Admins & Security Policy), Module 1 (Business & Streaming Analytics), Module 2 (Collections, Assets & Extended Titles)
      const createdAdmin = await app.inject({
        method: "POST",
        url: "/api/v1/admin/admins",
        headers: { authorization: `Bearer ${token}` },
        payload: {
          email: "pg-op@tongdontv.local",
          password: "OperatorPass!12345",
          roles: ["support_operator"],
        },
      });
      expect(createdAdmin.statusCode).toBe(201);

      const secPolicy = await app.inject({
        method: "PUT",
        url: "/api/v1/admin/security/policy",
        headers: { authorization: `Bearer ${token}` },
        payload: {
          mfaRequiredForAdmins: true,
          sessionIdleTimeoutMinutes: 45,
          maxFailedLoginAttempts: 6,
          lockoutDurationMinutes: 15,
          ipAllowlist: ["127.0.0.1/32"],
        },
      });
      expect(secPolicy.statusCode).toBe(200);
      expect((secPolicy.json() as { policy: { sessionIdleTimeoutMinutes: number } }).policy.sessionIdleTimeoutMinutes).toBe(45);

      const bizAnalytics = await app.inject({
        method: "GET",
        url: "/api/v1/admin/analytics/business?range=30d",
        headers: { authorization: `Bearer ${token}` },
      });
      expect(bizAnalytics.statusCode).toBe(200);

      const streamAnalytics = await app.inject({
        method: "GET",
        url: "/api/v1/admin/analytics/streaming?range=30d",
        headers: { authorization: `Bearer ${token}` },
      });
      expect(streamAnalytics.statusCode).toBe(200);

      const colCreate = await app.inject({
        method: "POST",
        url: "/api/v1/admin/collections",
        headers: { authorization: `Bearer ${token}` },
        payload: {
          slug: "pg-featured",
          title: "PG Featured",
          kind: "editorial",
          sortOrder: 1,
          isActive: true,
          titleIds: [titleId],
        },
      });
      expect(colCreate.statusCode).toBe(201);

      const assetsList = await app.inject({
        method: "GET",
        url: `/api/v1/admin/titles/${titleId}/assets`,
        headers: { authorization: `Bearer ${token}` },
      });
      expect(assetsList.statusCode).toBe(200);
      expect((assetsList.json() as { data: unknown[] }).data).toHaveLength(1);
    } finally {
      await app.close();
    }
  });
});
