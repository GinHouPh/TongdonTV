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
import { encryptSecret, hashPassword, signAccessToken } from "@tongdontv/services/identity";

const BASE_PG_URL =
  process.env.DATABASE_URL ?? "postgresql://tongdontv:tongdontv_dev@127.0.0.1:15432/postgres";
const REDIS_URL = process.env.REDIS_URL ?? "redis://127.0.0.1:16379";

export interface LiveStackOptions {
  enableAdmin?: boolean;
}

export interface LiveStackHandle {
  apiBaseUrl: string;
  webBaseUrl: string;
  adminBaseUrl: string;
  adminAccessToken: string;
  financeAccessToken: string;
  webhookSecret: string;
  defaultPlanId: string;
  adminOperator: {
    email: string;
    password: string;
    totpSecret: string;
  };
  seededAdminData: {
    failedJobId: string;
    failedJobError: string;
    customerId: string;
    customerEmail: string;
    transactionId: string;
    providerId: string;
  };
  markAssetReady: (assetId: string) => Promise<void>;
  markTitleAssetsReady: (slug: string) => Promise<string>;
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

export async function startLiveStack(options: LiveStackOptions = {}): Promise<LiveStackHandle> {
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
  const journalRaw = readFileSync(
    path.join(repoRoot, "applications/backend/api/migrations/meta/_journal.json"),
    "utf8",
  );
  const journal = JSON.parse(journalRaw) as { entries: Array<{ tag: string }> };
  for (const entry of journal.entries) {
    const migrationSql = readFileSync(
      path.join(repoRoot, "applications/backend/api/migrations", `${entry.tag}.sql`),
      "utf8",
    );
    await pgClient.pool.query(migrationSql);
  }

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

  const liveAdminEmail = "live-admin@tongdontv.local";
  const liveAdminPassword = "LiveAdminPass!123456";
  const liveAdminTotpSecret = "JBSWY3DPEHPK3PXP";
  const failedJobId = crypto.randomUUID();
  const failedJobError = "FFmpeg live pipeline error exit 1";
  const customerId = crypto.randomUUID();
  const customerEmail = "live-customer@tongdontv.local";
  const transactionId = crypto.randomUUID();
  const providerId = crypto.randomUUID();

  if (options.enableAdmin) {
    const adminPasswordHash = await hashPassword(liveAdminPassword);
    const adminEncryptedTotp = encryptSecret(liveAdminTotpSecret, appEncryptionKey);
    const liveAdminId = crypto.randomUUID();

    await pgClient.pool.query(
      `INSERT INTO users (id, email, password_hash, status, mfa_enabled) VALUES ($1, $2, $3, 'active', true)`,
      [liveAdminId, liveAdminEmail, adminPasswordHash],
    );
    await pgClient.pool.query(
      `INSERT INTO mfa_factors (user_id, type, secret_encrypted, recovery_codes_hash, verified_at)
       VALUES ($1, 'totp', $2, '[]'::jsonb, now())`,
      [liveAdminId, adminEncryptedTotp],
    );
    const superRoleRes = await pgClient.pool.query<{ id: string }>(
      `INSERT INTO roles (slug, description) VALUES ('super_admin', 'Super administrators')
       ON CONFLICT (slug) DO UPDATE SET slug = EXCLUDED.slug RETURNING id`,
    );
    await pgClient.pool.query(
      `INSERT INTO roles (slug, description) VALUES ('support_operator', 'Customer and device support operators')
       ON CONFLICT (slug) DO NOTHING`,
    );
    await pgClient.pool.query(
      `INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [liveAdminId, superRoleRes.rows[0]!.id],
    );

    const failedTitleId = crypto.randomUUID();
    const failedAssetId = crypto.randomUUID();
    await pgClient.pool.query(
      `INSERT INTO titles (id, slug, type, title, synopsis, maturity_rating, editorial_status)
       VALUES ($1, 'seed-failed-media-title', 'movie', 'Seeded Media Pipeline Sample', 'Pre-seeded failed transcode sample', 'pg', 'draft')`,
      [failedTitleId],
    );
    await pgClient.pool.query(
      `INSERT INTO media_assets (id, title_id, kind, storage_key, processing_status)
       VALUES ($1, $2, 'video_source', 'uploads/seed-failed/source.mp4', 'failed')`,
      [failedAssetId, failedTitleId],
    );
    await pgClient.pool.query(
      `INSERT INTO transcode_jobs (id, asset_id, idempotency_key, status, attempts, error_summary)
       VALUES ($1, $2, $3, 'failed', 1, $4)`,
      [failedJobId, failedAssetId, `seed-failed-${failedJobId}`, failedJobError],
    );

    const subscriptionId = crypto.randomUUID();
    const profileId = crypto.randomUUID();
    const deviceId = crypto.randomUUID();
    const entitlementId = crypto.randomUUID();
    const customerHash = await hashPassword("CustomerPass!123456");

    await pgClient.pool.query(
      `INSERT INTO users (id, email, password_hash, status, mfa_enabled) VALUES ($1, $2, $3, 'active', false)`,
      [customerId, customerEmail, customerHash],
    );
    await pgClient.pool.query(
      `INSERT INTO profiles (id, user_id, display_name, maturity_rating) VALUES ($1, $2, 'Main Viewer', 'adult')`,
      [profileId, customerId],
    );
    await pgClient.pool.query(
      `INSERT INTO devices (id, user_id, device_fingerprint, platform, display_name) VALUES ($1, $2, 'live-fp-1', 'web', 'Chrome Desktop')`,
      [deviceId, customerId],
    );
    await pgClient.pool.query(
      `INSERT INTO subscriptions (id, user_id, plan_id, status, current_period_start, current_period_end, provider, provider_subscription_id)
       VALUES ($1, $2, $3, 'active', now(), now() + interval '30 days', 'stripe', 'sub_live_seed_1')`,
      [subscriptionId, customerId, planId],
    );
    await pgClient.pool.query(
      `INSERT INTO entitlements (id, user_id, scope_type, scope_id, source_type, status, valid_from)
       VALUES ($1, $2, 'subscription', $3, 'subscription', 'active', now())`,
      [entitlementId, customerId, subscriptionId],
    );
    await pgClient.pool.query(
      `INSERT INTO payment_transactions (id, user_id, subscription_id, provider, provider_event_id, amount_minor, currency, status)
       VALUES ($1, $2, $3, 'stripe', $4, 1299, 'USD', 'succeeded')`,
      [transactionId, customerId, subscriptionId, `evt_live_seed_${transactionId}`],
    );

    const sealedProviderCfg = encryptSecret(
      JSON.stringify({ baseUrl: "http://127.0.0.1:8888", signingSecret: "initial-seed-secret-999" }),
      appEncryptionKey,
    );
    await pgClient.pool.query(
      `INSERT INTO streaming_providers (id, adapter_key, display_name, config_encrypted, is_active, priority)
       VALUES ($1, 'mediamtx', 'MediaMTX Live Edge', $2, true, 1)`,
      [providerId, sealedProviderCfg],
    );
    await pgClient.pool.query(
      `INSERT INTO playback_sessions (id, user_id, profile_id, device_id, title_id, provider_id, is_preview, status, territory_code, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, false, 'active', 'US', now() + interval '1 hour')`,
      [crypto.randomUUID(), customerId, profileId, deviceId, failedTitleId, providerId],
    );
    await pgClient.pool.query(
      `INSERT INTO watch_progress (id, profile_id, title_id, position_seconds, duration_seconds, completed)
       VALUES ($1, $2, $3, 600, 600, true)`,
      [crypto.randomUUID(), profileId, failedTitleId],
    );
  }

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

  let adminProc: ChildProcess | null = null;
  if (options.enableAdmin) {
    const adminNextBin = path.join(
      repoRoot,
      "applications/web/admin/node_modules/next/dist/bin/next",
    );
    adminProc = spawn(
      process.execPath,
      [adminNextBin, "start", "-H", "127.0.0.1", "-p", "3101"],
      {
        cwd: path.join(repoRoot, "applications/web/admin"),
        env: {
          ...process.env,
          PORT: "3101",
          ADMIN_API_BASE_URL: "http://127.0.0.1:4000",
        },
        stdio: "ignore",
      },
    );
    await waitForHttpReady("http://127.0.0.1:3101/api/admin/health");
  }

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
    adminBaseUrl: "http://127.0.0.1:3101",
    adminAccessToken,
    financeAccessToken,
    webhookSecret,
    defaultPlanId: planId,
    adminOperator: {
      email: liveAdminEmail,
      password: liveAdminPassword,
      totpSecret: liveAdminTotpSecret,
    },
    seededAdminData: {
      failedJobId,
      failedJobError,
      customerId,
      customerEmail,
      transactionId,
      providerId,
    },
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
    async markTitleAssetsReady(slug: string) {
      const titleRes = await pgClient.pool.query<{ id: string }>(
        `SELECT id FROM titles WHERE slug = $1 LIMIT 1`,
        [slug],
      );
      const titleId = titleRes.rows[0]!.id;
      await pgClient.pool.query(
        `UPDATE transcode_jobs
         SET status = 'completed', attempts = 1, finished_at = now()
         WHERE asset_id IN (SELECT id FROM media_assets WHERE title_id = $1)`,
        [titleId],
      );
      await pgClient.pool.query(
        `UPDATE media_assets SET processing_status = 'ready', duration_seconds = 600 WHERE title_id = $1`,
        [titleId],
      );
      return titleId;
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
      adminProc?.kill("SIGTERM");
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
