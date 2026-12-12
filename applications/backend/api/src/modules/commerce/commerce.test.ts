import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { computeStripeSignatureHeader } from "@tongdontv/services/commerce";
import { generateEphemeralEd25519Keys, signAccessToken } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { createCommerceModule, createInMemoryCommerceRepository } from "./commerce.router.js";

describe("commerce module (DR-003 webhook idempotency, WF-003 entitlements, DR-004 refunds)", () => {
  it("never activates entitlements on checkout creation, rejects unverified webhooks, deduplicates (provider, provider_event_id), and audits finance refunds", async () => {
    const keys = generateEphemeralEd25519Keys();
    const webhookSecret = "whsec_commerce_unit_test_secret";
    const viewerId = "11111111-1111-4111-8111-111111111111";
    const financeId = "22222222-2222-4222-8222-222222222222";
    const planId = "33333333-3333-4333-8333-333333333333";

    const repo = createInMemoryCommerceRepository({
      plans: [
        {
          id: planId,
          code: "standard_monthly",
          name: "Standard Monthly",
          billingInterval: "monthly",
          priceMinor: 1299,
          currency: "USD",
          maxConcurrentStreams: 2,
          maxDevices: 5,
          trialDays: 0,
          isActive: true,
        },
      ],
      rolesByUserId: new Map([
        [viewerId, ["viewer"]],
        [financeId, ["finance_operator"]],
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
        createCommerceModule({
          repository: repo,
          jwtPublicKeyPem: keys.publicKeyPem,
          webhookSecret,
        }),
      ],
    });

    const viewerToken = signAccessToken(
      {
        sub: viewerId,
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["viewer"],
        mfaVerified: true,
      },
      { privateKeyPem: keys.privateKeyPem },
    );
    const financeToken = signAccessToken(
      {
        sub: financeId,
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["finance_operator"],
        mfaVerified: true,
      },
      { privateKeyPem: keys.privateKeyPem },
    );

    // 1. Checkout session does NOT grant entitlements (WF-003)
    const checkoutRes = await app.inject({
      method: "POST",
      url: "/api/v1/checkout/session",
      headers: { authorization: `Bearer ${viewerToken}` },
      payload: {
        planId,
        purchaseType: "subscription",
        successUrl: "http://localhost:3000/success",
        cancelUrl: "http://localhost:3000/plans",
      },
    });
    expect(checkoutRes.statusCode).toBe(201);

    const entsBefore = await app.inject({
      method: "GET",
      url: "/api/v1/me/entitlements",
      headers: { authorization: `Bearer ${viewerToken}` },
    });
    expect(entsBefore.statusCode).toBe(200);
    expect(entsBefore.json().data).toEqual([]);

    // 2. Unverified webhook signature -> 401
    const webhookBody = JSON.stringify({
      id: "evt_checkout_001",
      type: "checkout.session.completed",
      data: {
        userId: viewerId,
        planId,
        purchaseType: "subscription",
        amountMinor: 1299,
        currency: "USD",
        providerSubscriptionId: "sub_stripe_001",
      },
    });
    const badSigRes = await app.inject({
      method: "POST",
      url: "/api/v1/webhooks/payments/stripe",
      headers: {
        "content-type": "application/json",
        "stripe-signature": "t=1700000000,v1=invalid",
      },
      payload: webhookBody,
    });
    expect(badSigRes.statusCode).toBe(401);

    // 3. Verified webhook -> activates subscription + entitlement + invoice
    const sigHeader = computeStripeSignatureHeader({
      rawBody: webhookBody,
      secret: webhookSecret,
      timestampSec: Math.floor(Date.now() / 1000),
    });
    const goodWebhook1 = await app.inject({
      method: "POST",
      url: "/api/v1/webhooks/payments/stripe",
      headers: {
        "content-type": "application/json",
        "stripe-signature": sigHeader,
      },
      payload: webhookBody,
    });
    expect(goodWebhook1.statusCode).toBe(200);
    expect(goodWebhook1.json()).toEqual({ received: true, idempotentDuplicate: false });

    // Duplicate delivery of exact same event -> idempotentDuplicate: true, still only 1 entitlement
    const goodWebhook2 = await app.inject({
      method: "POST",
      url: "/api/v1/webhooks/payments/stripe",
      headers: {
        "content-type": "application/json",
        "stripe-signature": sigHeader,
      },
      payload: webhookBody,
    });
    expect(goodWebhook2.statusCode).toBe(200);
    expect(goodWebhook2.json()).toEqual({ received: true, idempotentDuplicate: true });

    const entsAfter = await app.inject({
      method: "GET",
      url: "/api/v1/me/entitlements",
      headers: { authorization: `Bearer ${viewerToken}` },
    });
    expect(entsAfter.statusCode).toBe(200);
    expect(entsAfter.json().data.length).toBe(1);
    expect(entsAfter.json().data[0].status).toBe("active");

    // 4. Viewer cannot issue refunds (403), finance_operator can (201) + audit event
    const txId = repo.listTransactions()[0]!.id;
    const forbiddenRefund = await app.inject({
      method: "POST",
      url: "/api/v1/admin/refunds",
      headers: { authorization: `Bearer ${viewerToken}` },
      payload: { paymentTransactionId: txId, amountMinor: 500, reason: "Unauthorized attempt" },
    });
    expect(forbiddenRefund.statusCode).toBe(403);

    const financeRefund = await app.inject({
      method: "POST",
      url: "/api/v1/admin/refunds",
      headers: { authorization: `Bearer ${financeToken}` },
      payload: { paymentTransactionId: txId, amountMinor: 1299, reason: "Duplicate charge relief" },
    });
    expect(financeRefund.statusCode).toBe(201);
    expect(financeRefund.json().data.amountMinor).toBe(1299);
    expect(repo.auditEvents.some((e) => e.action === "finance.refund.create" && e.outcome === "success")).toBe(
      true,
    );

    await app.close();
    void crypto;
  });
});
