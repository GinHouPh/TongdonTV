import { spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  createPostgresClient,
  createRedisClient,
  type PostgresClient,
  type RedisClient,
} from "@tongdontv/services/core";
import { signAccessToken } from "@tongdontv/services/identity";

const BASE_PG_URL =
  process.env.DATABASE_URL ?? "postgresql://tongdontv:tongdontv_dev@127.0.0.1:15432/postgres";
const REDIS_URL = process.env.REDIS_URL ?? "redis://127.0.0.1:16379";

export interface LiveStackHandle {
  apiBaseUrl: string;
  webBaseUrl: string;
  adminAccessToken: string;
  financeAccessToken: string;
  webhookSecret: string;
  defaultPlanId: string;
  markAssetReady: (assetId: string) => Promise<void>;
  findUserIdByEmail: (email: string) => Promise<string>;
  findTransactionIdByEvent: (providerEventId: string) => Promise<string>;
  loginConsumer: (email: string, password: string) => Promise<{ accessToken: string }>;
  stop: () => Promise<void>;
}

async function waitForHttpReady(url: string, timeoutMs = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Wait for listener bind
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

export async function startLiveStack(): Promise<LiveStackHandle> {
  const repoRoot = path.resolve(import.meta.dirname, "../../..");
  const targetDb = `s003_e2e_${Date.now()}`;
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
  const integrationDbUrl = dbUrl.toString();

  const pgClient: PostgresClient = createPostgresClient({ connectionString: integrationDbUrl });
  const redisClient: RedisClient = createRedisClient({ url: REDIS_URL });
  const baselineSql = readFileSync(
    path.join(repoRoot, "applications/backend/api/migrations/20261212040000_baseline.sql"),
    "utf8",
  );
  await pgClient.pool.query(baselineSql);

  const keys = crypto.generateKeyPairSync("ed25519", {
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  const webhookSecret = "whsec_s003_live_e2e_secret";
  const appEncryptionKey = crypto.randomBytes(32).toString("base64");

  process.env.NODE_ENV = "test";
  process.env.PORT = "4000";
  process.env.DATABASE_URL = integrationDbUrl;
  process.env.REDIS_URL = REDIS_URL;
  process.env.LOG_LEVEL = "silent";
  process.env.JWT_PRIVATE_KEY = keys.privateKey;
  process.env.JWT_PUBLIC_KEY = keys.publicKey;
  process.env.STRIPE_WEBHOOK_SECRET = webhookSecret;
  process.env.APP_ENCRYPTION_KEY = appEncryptionKey;

  const adminUserId = crypto.randomUUID();
  const financeUserId = crypto.randomUUID();
  const planId = crypto.randomUUID();

  await pgClient.pool.query(
    `INSERT INTO users (id, email, status, mfa_enabled) VALUES ($1, $2, 'active', true), ($3, $4, 'active', true)`,
    [adminUserId, "s003-admin@tongdontv.local", financeUserId, "s003-finance@tongdontv.local"],
  );
  await pgClient.pool.query(
    `INSERT INTO plans (id, code, name, billing_interval, price_minor, currency, max_concurrent_streams, max_devices, trial_days, is_active) VALUES ($1, 'mvp_standard', 'MVP Standard', 'monthly', 1299, 'USD', 2, 5, 0, true)`,
    [planId],
  );

  const appModuleUrl = pathToFileURL(path.join(repoRoot, "applications/backend/api/dist/app.js")).href;
  const configModuleUrl = pathToFileURL(
    path.join(repoRoot, "applications/backend/api/dist/core/config.js"),
  ).href;

  const [{ buildApp }, { loadConfig }] = await Promise.all([
    import(appModuleUrl) as Promise<{
      buildApp: (opts: {
        config: unknown;
        postgresCheck: () => Promise<boolean>;
        redisCheck: () => Promise<boolean>;
      }) => Promise<{ listen: (opts: { host: string; port: number }) => Promise<string>; close: () => Promise<void> }>;
    }>,
    import(configModuleUrl) as Promise<{ loadConfig: (env: Record<string, string | undefined>) => unknown }>,
  ]);

  const apiApp = await buildApp({
    config: loadConfig(process.env),
    postgresCheck: () => pgClient.checkHealth(),
    redisCheck: () => redisClient.checkHealth(),
  });
  await apiApp.listen({ host: "127.0.0.1", port: 4000 });

  const nextBin = path.join(
    repoRoot,
    "applications/web/frontend/node_modules/next/dist/bin/next",
  );
  const webProc: ChildProcess = spawn(
    process.execPath,
    [nextBin, "start", "-H", "127.0.0.1", "-p", "3100"],
    {
      cwd: path.join(repoRoot, "applications/web/frontend"),
      env: { ...process.env, PORT: "3100" },
      stdio: "ignore",
    },
  );

  await waitForHttpReady("http://127.0.0.1:3100/api/readiness");

  const adminAccessToken = signAccessToken(
    {
      sub: adminUserId,
      tenantId: "00000000-0000-0000-0000-000000000001",
      roles: ["super_admin", "content_editor", "reviewer_publisher"],
      mfaVerified: true,
    },
    { privateKeyPem: keys.privateKey },
  );

  const financeAccessToken = signAccessToken(
    {
      sub: financeUserId,
      tenantId: "00000000-0000-0000-0000-000000000001",
      roles: ["finance_operator"],
      mfaVerified: true,
    },
    { privateKeyPem: keys.privateKey },
  );

  return {
    apiBaseUrl: "http://127.0.0.1:4000",
    webBaseUrl: "http://127.0.0.1:3100",
    adminAccessToken,
    financeAccessToken,
    webhookSecret,
    defaultPlanId: planId,
    async markAssetReady(assetId: string) {
      await pgClient.pool.query(
        `UPDATE transcode_jobs SET status = 'completed', attempts = 1, finished_at = now() WHERE asset_id = $1`,
        [assetId],
      );
      await pgClient.pool.query(
        `UPDATE media_assets SET processing_status = 'ready', duration_seconds = 600 WHERE id = $1`,
        [assetId],
      );
    },
    async findUserIdByEmail(email: string) {
      const res = await pgClient.pool.query<{ id: string }>(
        `SELECT id FROM users WHERE lower(email) = lower($1) LIMIT 1`,
        [email],
      );
      return res.rows[0]!.id;
    },
    async findTransactionIdByEvent(providerEventId: string) {
      const res = await pgClient.pool.query<{ id: string }>(
        `SELECT id FROM payment_transactions WHERE provider_event_id = $1 LIMIT 1`,
        [providerEventId],
      );
      return res.rows[0]!.id;
    },
    async loginConsumer(email: string, password: string) {
      const res = await fetch("http://127.0.0.1:4000/api/v1/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { tokens: { accessToken: string } };
      return { accessToken: data.tokens.accessToken };
    },
    async stop() {
      webProc.kill("SIGTERM");
      await apiApp.close();
      await redisClient.close();
      await pgClient.close();

      const dropClient = createPostgresClient({ connectionString: adminUrl.toString() });
      try {
        await dropClient.pool.query(
          `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
          [targetDb],
        );
        await dropClient.pool.query(`DROP DATABASE IF EXISTS ${targetDb}`);
      } finally {
        await dropClient.close();
      }
    },
  };
}
