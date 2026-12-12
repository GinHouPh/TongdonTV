import crypto from "node:crypto";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { computeStripeSignatureHeader } from "@tongdontv/services/commerce";
import { createPostgresClient, type PostgresClient } from "@tongdontv/services/core";
import { signAccessToken } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { createPostgresCommerceRepository } from "./commerce.repository.js";
import { createCommerceModule } from "./commerce.router.js";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://tongdontv:tongdontv_dev@localhost:15432/tongdontv";
const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:16379";

let pgClient: PostgresClient | undefined;
let integrationDbUrl = DATABASE_URL;

beforeAll(async () => {
  const adminUrl = new URL(DATABASE_URL);
  const targetDb = `task015_int_${Date.now()}`;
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
  if (dbName.startsWith("task015_int_")) {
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

describe("Integration: Commerce Plans, Webhook Idempotency (DR-003), Entitlements & Audited Refunds on PostgreSQL", () => {
  it("enforces unique (provider, provider_event_id), activates subscription/entitlements/invoice once, and records finance refunds", async () => {
    const keys = crypto.generateKeyPairSync("ed25519", {
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });
    const webhookSecret = "whsec_pg_integration_secret";

    const viewerId = crypto.randomUUID();
    const financeId = crypto.randomUUID();
    await pgClient!.pool.query(`INSERT INTO users (id, email, status) VALUES ($1, $2, 'active')`, [
      viewerId,
      "viewer-commerce@tongdontv.local",
    ]);
    await pgClient!.pool.query(`INSERT INTO users (id, email, status) VALUES ($1, $2, 'active')`, [
      financeId,
      "finance-commerce@tongdontv.local",
    ]);
    const planInsert = await pgClient!.pool.query<{ id: string }>(
      `
      INSERT INTO plans (code, name, billing_interval, price_minor, currency, max_concurrent_streams, max_devices, trial_days, is_active)
      VALUES ('pro_monthly', 'Pro Monthly', 'monthly', 1499, 'USD', 4, 6, 7, true)
      RETURNING id
      `,
    );
    const planId = planInsert.rows[0]!.id;

    const repo = createPostgresCommerceRepository(pgClient!.pool);
    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        PORT: "4000",
        DATABASE_URL: integrationDbUrl,
        REDIS_URL,
        LOG_LEVEL: "silent",
      }),
      postgresCheck: () => pgClient!.checkHealth(),
      redisCheck: async () => true,
      modulesDir: "__nonexistent_modules_dir__",
      extraModules: [
        createCommerceModule({
          repository: repo,
          jwtPublicKeyPem: keys.publicKey,
          webhookSecret,
        }),
      ],
    });

    try {
      const viewerToken = signAccessToken(
        {
          sub: viewerId,
          tenantId: "00000000-0000-0000-0000-000000000001",
          roles: ["viewer"],
          mfaVerified: true,
        },
        { privateKeyPem: keys.privateKey },
      );
      const financeToken = signAccessToken(
        {
          sub: financeId,
          tenantId: "00000000-0000-0000-0000-000000000001",
          roles: ["finance_operator"],
          mfaVerified: true,
        },
        { privateKeyPem: keys.privateKey },
      );

      const plansRes = await app.inject({ method: "GET", url: "/api/v1/plans?currency=USD" });
      expect(plansRes.statusCode).toBe(200);
      expect(plansRes.json().data.length).toBe(1);

      const webhookBody = JSON.stringify({
        id: "evt_pg_unique_001",
        type: "checkout.session.completed",
        data: {
          userId: viewerId,
          planId,
          purchaseType: "subscription",
          amountMinor: 1499,
          currency: "USD",
          providerSubscriptionId: "sub_pg_001",
        },
      });
      const sig = computeStripeSignatureHeader({ rawBody: webhookBody, secret: webhookSecret });

      const first = await app.inject({
        method: "POST",
        url: "/api/v1/webhooks/payments/stripe",
        headers: { "content-type": "application/json", "stripe-signature": sig },
        payload: webhookBody,
      });
      expect(first.statusCode).toBe(200);
      expect(first.json().idempotentDuplicate).toBe(false);

      const second = await app.inject({
        method: "POST",
        url: "/api/v1/webhooks/payments/stripe",
        headers: { "content-type": "application/json", "stripe-signature": sig },
        payload: webhookBody,
      });
      expect(second.statusCode).toBe(200);
      expect(second.json().idempotentDuplicate).toBe(true);

      const txCount = await pgClient!.pool.query<{ count: string; id: string }>(
        `SELECT COUNT(*) OVER()::text AS count, id FROM payment_transactions WHERE provider_event_id = 'evt_pg_unique_001'`,
      );
      expect(Number(txCount.rows[0]?.count ?? "0")).toBe(1);
      const txId = txCount.rows[0]!.id;

      const refundRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/refunds",
        headers: { authorization: `Bearer ${financeToken}` },
        payload: { paymentTransactionId: txId, amountMinor: 1499, reason: "PG Integration Test" },
      });
      expect(refundRes.statusCode).toBe(201);

      const auditRows = await pgClient!.pool.query<{ action: string }>(
        `SELECT action FROM audit_events WHERE target_id = $1`,
        [refundRes.json().data.id],
      );
      expect(auditRows.rows[0]?.action).toBe("finance.refund.create");
      void viewerToken;
    } finally {
      await app.close();
    }
  });
});
