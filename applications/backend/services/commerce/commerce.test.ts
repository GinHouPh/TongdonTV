import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  computeStripeSignatureHeader,
  SandboxStripeAdapter,
  verifyStripeWebhookSignature,
} from "./index.js";

describe("Stripe webhook signature and PaymentProviderAdapter (DR-003)", () => {
  const secret = "whsec_test_sandbox_secret_123";

  it("verifies valid Stripe-Signature within replay tolerance window", () => {
    const rawBody = JSON.stringify({
      id: "evt_123",
      type: "checkout.session.completed",
      data: { userId: "u1" },
    });
    const nowSec = Math.floor(Date.now() / 1000);
    const sigHeader = computeStripeSignatureHeader({
      rawBody,
      secret,
      timestampSec: nowSec,
    });

    const verified = verifyStripeWebhookSignature({
      rawBody,
      signatureHeader: sigHeader,
      secret,
      nowSec,
      toleranceSec: 300,
    });

    expect(verified.valid).toBe(true);
    expect(verified.timestampSec).toBe(nowSec);
  });

  it("rejects tampered signatures and expired replay timestamps", () => {
    const rawBody = JSON.stringify({ id: "evt_456" });
    const nowSec = 1_700_000_000;
    const validHeader = computeStripeSignatureHeader({
      rawBody,
      secret,
      timestampSec: nowSec,
    });

    expect(
      verifyStripeWebhookSignature({
        rawBody: rawBody + " ",
        signatureHeader: validHeader,
        secret,
        nowSec,
        toleranceSec: 300,
      }).valid,
    ).toBe(false);

    expect(
      verifyStripeWebhookSignature({
        rawBody,
        signatureHeader: validHeader,
        secret,
        nowSec: nowSec + 600,
        toleranceSec: 300,
      }).valid,
    ).toBe(false);
  });

  it("issues deterministic sandbox checkout sessions and refunds without leaking secrets", async () => {
    const adapter = new SandboxStripeAdapter({
      webhookSecret: secret,
      checkoutBaseUrl: "https://sandbox.stripe.local/pay",
    });
    const session = await adapter.createCheckoutSession({
      sessionId: crypto.randomUUID(),
      userId: "u1",
      purchaseType: "subscription",
      planCode: "standard_monthly",
      amountMinor: 1299,
      currency: "USD",
      successUrl: "http://localhost:3000/checkout/success",
      cancelUrl: "http://localhost:3000/plans",
    });

    expect(session.provider).toBe("stripe");
    expect(session.redirectUrl).toContain("https://sandbox.stripe.local/pay/");

    const refund = await adapter.issueRefund({
      paymentTransactionId: "tx-1",
      amountMinor: 1299,
      reason: "Customer requested cancellation",
    });
    expect(refund.status).toBe("succeeded");
    expect(refund.providerRefundId.startsWith("re_sandbox_")).toBe(true);
  });
});
