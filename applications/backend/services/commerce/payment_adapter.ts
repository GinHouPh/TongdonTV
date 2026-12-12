import crypto from "node:crypto";

export interface CheckoutSessionRequest {
  sessionId: string;
  userId: string;
  purchaseType: "subscription" | "tvod";
  planCode?: string | undefined;
  titleId?: string | undefined;
  amountMinor: number;
  currency: string;
  successUrl: string;
  cancelUrl: string;
}

export interface CheckoutSessionResult {
  checkoutSessionId: string;
  redirectUrl: string;
  provider: string;
}

export interface ProviderRefundRequest {
  paymentTransactionId: string;
  amountMinor: number;
  reason: string;
}

export interface ProviderRefundResult {
  providerRefundId: string;
  status: "succeeded" | "pending" | "failed";
}

export interface WebhookSignatureVerification {
  valid: boolean;
  timestampSec?: number | undefined;
  reason?: string | undefined;
}

export interface PaymentProviderAdapter {
  readonly provider: string;
  createCheckoutSession(input: CheckoutSessionRequest): Promise<CheckoutSessionResult>;
  issueRefund(input: ProviderRefundRequest): Promise<ProviderRefundResult>;
  verifyWebhook(rawBody: string | Buffer, signatureHeader: string | undefined): WebhookSignatureVerification;
}

/**
 * Computes a Stripe-compatible `t=<sec>,v1=<hex>` HMAC-SHA256 webhook signature header.
 */
export function computeStripeSignatureHeader(input: {
  rawBody: string | Buffer;
  secret: string;
  timestampSec?: number | undefined;
}): string {
  const timestampSec = input.timestampSec ?? Math.floor(Date.now() / 1000);
  const bodyStr = Buffer.isBuffer(input.rawBody) ? input.rawBody.toString("utf8") : input.rawBody;
  const signedPayload = `${timestampSec}.${bodyStr}`;
  const sig = crypto
    .createHmac("sha256", input.secret)
    .update(signedPayload, "utf8")
    .digest("hex");
  return `t=${timestampSec},v1=${sig}`;
}

/**
 * Verifies a Stripe `Stripe-Signature` header using constant-time HMAC comparison and replay window enforcement.
 */
export function verifyStripeWebhookSignature(input: {
  rawBody: string | Buffer;
  signatureHeader: string | undefined;
  secret: string;
  nowSec?: number | undefined;
  toleranceSec?: number | undefined;
}): WebhookSignatureVerification {
  if (!input.signatureHeader) {
    return { valid: false, reason: "Missing signature header" };
  }

  let timestampStr: string | undefined;
  const signatures: string[] = [];
  for (const part of input.signatureHeader.split(",")) {
    const [key, value] = part.trim().split("=");
    if (key === "t" && value) {
      timestampStr = value;
    } else if (key === "v1" && value) {
      signatures.push(value);
    }
  }

  if (!timestampStr || signatures.length === 0) {
    return { valid: false, reason: "Malformed signature header" };
  }

  const timestampSec = Number(timestampStr);
  if (!Number.isFinite(timestampSec)) {
    return { valid: false, reason: "Invalid signature timestamp" };
  }

  const nowSec = input.nowSec ?? Math.floor(Date.now() / 1000);
  const toleranceSec = input.toleranceSec ?? 300;
  if (Math.abs(nowSec - timestampSec) > toleranceSec) {
    return { valid: false, timestampSec, reason: "Webhook timestamp outside tolerance window" };
  }

  const bodyStr = Buffer.isBuffer(input.rawBody) ? input.rawBody.toString("utf8") : input.rawBody;
  const expectedHex = crypto
    .createHmac("sha256", input.secret)
    .update(`${timestampSec}.${bodyStr}`, "utf8")
    .digest("hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");

  for (const candidateHex of signatures) {
    if (!/^[a-fA-F0-9]+$/.test(candidateHex)) continue;
    const candidateBuf = Buffer.from(candidateHex, "hex");
    if (
      candidateBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(candidateBuf, expectedBuf)
    ) {
      return { valid: true, timestampSec };
    }
  }

  return { valid: false, timestampSec, reason: "Signature mismatch" };
}

export interface SandboxStripeAdapterOptions {
  webhookSecret: string;
  checkoutBaseUrl?: string | undefined;
  toleranceSec?: number | undefined;
}

/**
 * Sandbox Stripe payment provider adapter for deterministic local checkout, webhook verification, and refunds.
 */
export class SandboxStripeAdapter implements PaymentProviderAdapter {
  readonly provider = "stripe";
  private readonly checkoutBaseUrl: string;
  private readonly toleranceSec: number;

  constructor(private readonly options: SandboxStripeAdapterOptions) {
    this.checkoutBaseUrl = (options.checkoutBaseUrl ?? "https://sandbox.stripe.local/pay").replace(
      /\/+$/,
      "",
    );
    this.toleranceSec = options.toleranceSec ?? 300;
  }

  async createCheckoutSession(input: CheckoutSessionRequest): Promise<CheckoutSessionResult> {
    const checkoutSessionId = `cs_sandbox_${input.sessionId.replace(/-/g, "").slice(0, 24)}`;
    const params = new URLSearchParams({
      session: checkoutSessionId,
      mode: input.purchaseType,
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
    });
    return {
      checkoutSessionId,
      redirectUrl: `${this.checkoutBaseUrl}/${checkoutSessionId}?${params.toString()}`,
      provider: this.provider,
    };
  }

  async issueRefund(input: ProviderRefundRequest): Promise<ProviderRefundResult> {
    const digest = crypto
      .createHash("sha256")
      .update(`${input.paymentTransactionId}:${input.amountMinor}:${input.reason}`)
      .digest("hex")
      .slice(0, 16);
    return {
      providerRefundId: `re_sandbox_${digest}`,
      status: "succeeded",
    };
  }

  verifyWebhook(
    rawBody: string | Buffer,
    signatureHeader: string | undefined,
  ): WebhookSignatureVerification {
    return verifyStripeWebhookSignature({
      rawBody,
      signatureHeader,
      secret: this.options.webhookSecret,
      toleranceSec: this.toleranceSec,
    });
  }
}
