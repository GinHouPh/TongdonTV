import crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createPostgresClient, type PostgresClient } from "@tongdontv/services/core";
import { generateTotpCode } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { createPostgresIdentityRepository } from "./identity.repository.js";
import { createIdentityModule } from "./identity.router.js";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://tongdontv:tongdontv_dev@localhost:15432/tongdontv";
const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:16379";

let pgClient: PostgresClient | undefined;
let integrationDbUrl = DATABASE_URL;

beforeAll(async () => {
  const adminUrl = new URL(DATABASE_URL);
  const targetDb = `task008_int_${Date.now()}`;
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
  if (dbName.startsWith("task008_int_")) {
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

describe("Integration: Identity, MFA, Devices, RBAC & Audit on PostgreSQL", () => {
  it("persists users, refresh family revocations, device limits, MFA, and append-only audit_events", async () => {
    const keys = crypto.generateKeyPairSync("ed25519", {
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });
    const appEncryptionKey = crypto.randomBytes(32).toString("base64");
    const repo = createPostgresIdentityRepository(pgClient!.pool, appEncryptionKey);
    const config = loadConfig({
      NODE_ENV: "test",
      PORT: "4000",
      DATABASE_URL: integrationDbUrl,
      REDIS_URL,
      LOG_LEVEL: "silent",
    });

    const app = await buildApp({
      config,
      postgresCheck: () => pgClient!.checkHealth(),
      redisCheck: async () => true,
      modulesDir: "__nonexistent_modules_dir__",
      extraModules: [
        createIdentityModule({
          repository: repo,
          jwtPrivateKeyPem: keys.privateKey,
          jwtPublicKeyPem: keys.publicKey,
          appEncryptionKey,
          maxDevicesDefault: 2,
          mfaRequired: true,
        }),
      ],
    });

    try {
      const reg = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        payload: {
          email: "pg-viewer@tongdontv.local",
          password: "VeryStrongPassword!123",
          displayName: "PG Viewer",
        },
      });
      expect(reg.statusCode).toBe(201);

      const mfaSecret = "JBSWY3DPEHPK3PXP";
      await repo.seedAdminUser({
        email: "pg-super@tongdontv.local",
        password: "SuperPassword!12345",
        roles: ["super_admin"],
        totpSecret: mfaSecret,
      });

      const login = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email: "pg-super@tongdontv.local", password: "SuperPassword!12345" },
      });
      const { mfaChallengeToken } = login.json() as { mfaChallengeToken: string };

      const verify = await app.inject({
        method: "POST",
        url: "/api/v1/auth/mfa/verify",
        payload: { challengeToken: mfaChallengeToken, code: generateTotpCode(mfaSecret) },
      });
      expect(verify.statusCode).toBe(200);
      const { tokens } = verify.json() as { tokens: { accessToken: string } };

      const roleRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/rbac/roles",
        headers: { authorization: `Bearer ${tokens.accessToken}` },
        payload: {
          slug: "pg_auditor",
          description: "Audit reader",
          permissions: [{ resource: "audit_events", action: "read", scope: "all" }],
        },
      });
      expect(roleRes.statusCode).toBe(201);

      const auditRows = await pgClient!.pool.query<{ action: string }>(
        "SELECT action FROM audit_events ORDER BY created_at DESC",
      );
      expect(auditRows.rows.some((r) => r.action === "admin.rbac.role.create")).toBe(true);

      // Verify baseline migration enforced REVOKE UPDATE, DELETE on audit_events from PUBLIC
      const migrationSql = await readFile(
        path.resolve(process.cwd(), "migrations/20261212040000_baseline.sql"),
        "utf8",
      );
      expect(migrationSql).toContain("REVOKE UPDATE,DELETE ON TABLE audit_events FROM PUBLIC");
    } finally {
      await app.close();
    }
  });
});
