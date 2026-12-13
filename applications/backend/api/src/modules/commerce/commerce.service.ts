import crypto from "node:crypto";
import type { PaymentProviderAdapter } from "@tongdontv/services/commerce";
import {
  hasRequiredRole,
  redactAuditMetadata,
  type AccessTokenClaims,
} from "@tongdontv/services/identity";
import { AppError } from "../../core/errors.js";
import type { CommerceRepository } from "./commerce.repository.js";
import { WebhookPayloadSchema } from "./commerce.schema.js";

const FINANCE_ROLES = ["finance_operator", "super_admin"];
const SUPPORT_OR_FINANCE_ROLES = ["support_operator", "finance_operator", "super_admin"];

export class CommerceService {
  constructor(
    private readonly repository: CommerceRepository,
    private readonly adapter: PaymentProviderAdapter,
  ) {}

  private async resolveRoles(claims: AccessTokenClaims): Promise<string[]> {
    const dbRoles = await this.repository.getUserRoles(claims.sub);
    return Array.from(new Set([...claims.roles, ...dbRoles]));
  }

  async listPlans(currency?: string) {
    const plans = await this.repository.listPlans(currency);
    return {
      data: plans.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        billingInterval: p.billingInterval,
        priceMinor: p.priceMinor,
        currency: p.currency,
        maxConcurrentStreams: p.maxConcurrentStreams,
        maxDevices: p.maxDevices,
        trialDays: p.trialDays,
      })),
    };
  }

  async createCheckoutSession(input: {
    claims: AccessTokenClaims;
    planId?: string | undefined;
    titleId?: string | undefined;
    purchaseType: "subscription" | "tvod";
    successUrl: string;
    cancelUrl: string;
  }) {
    let amountMinor = 499;
    let currency = "USD";
    let planCode: string | undefined;

    if (input.planId) {
      const plan = await this.repository.getPlanById(input.planId);
      if (!plan) {
        throw new AppError(404, "ERR_NOT_FOUND", "Plan not found");
      }
      amountMinor = plan.priceMinor;
      currency = plan.currency;
      planCode = plan.code;
    }

    return this.adapter.createCheckoutSession({
      sessionId: crypto.randomUUID(),
      userId: input.claims.sub,
      purchaseType: input.purchaseType,
      planCode,
      titleId: input.titleId,
      amountMinor,
      currency,
      successUrl: input.successUrl,
      cancelUrl: input.cancelUrl,
    });
  }

  async listMySubscriptions(userId: string) {
    const subs = await this.repository.listUserSubscriptions(userId);
    return {
      data: subs.map((s) => ({
        id: s.id,
        planId: s.planId,
        status: s.status,
        currentPeriodStart: s.currentPeriodStart.toISOString(),
        currentPeriodEnd: s.currentPeriodEnd.toISOString(),
        provider: s.provider,
      })),
    };
  }

  async listMyEntitlements(userId: string) {
    const ents = await this.repository.listUserEntitlements(userId);
    return {
      data: ents.map((e) => ({
        id: e.id,
        scopeType: e.scopeType,
        scopeId: e.scopeId,
        sourceType: e.sourceType,
        status: e.status,
        validFrom: e.validFrom.toISOString(),
        validUntil: e.validUntil ? e.validUntil.toISOString() : null,
      })),
    };
  }

  async receivePaymentWebhook(input: {
    provider: string;
    rawBody: Buffer | string;
    parsedBody: unknown;
    signatureHeader: string | undefined;
    correlationId: string;
  }) {
    if (input.provider !== this.adapter.provider) {
      throw new AppError(400, "ERR_VALIDATION", "Unsupported payment provider");
    }

    const verification = this.adapter.verifyWebhook(input.rawBody, input.signatureHeader);
    if (!verification.valid) {
      throw new AppError(
        401,
        "ERR_AUTH_REQUIRED",
        verification.reason ?? "Invalid webhook signature",
      );
    }

    const parsed = WebhookPayloadSchema.safeParse(input.parsedBody);
    if (!parsed.success) {
      throw new AppError(400, "ERR_VALIDATION", "Invalid webhook payload", {
        issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      });
    }

    const evt = parsed.data;
    const { idempotentDuplicate } = await this.repository.reconcileWebhookEvent({
      provider: input.provider,
      providerEventId: evt.id,
      eventType: evt.type,
      userId: evt.data.userId,
      planId: evt.data.planId,
      titleId: evt.data.titleId,
      purchaseType: evt.data.purchaseType,
      amountMinor: evt.data.amountMinor,
      currency: evt.data.currency,
      providerSubscriptionId: evt.data.providerSubscriptionId,
      subscriptionStatus: evt.data.subscriptionStatus,
    });

    await this.repository.insertAuditEvent({
      actorUserId: evt.data.userId,
      actorRole: "payment_webhook",
      action: `commerce.webhook.${evt.type}`,
      targetType: "payment_transaction",
      targetId: evt.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        provider: input.provider,
        idempotentDuplicate,
        amountMinor: evt.data.amountMinor,
      }),
    });

    return {
      received: true as const,
      idempotentDuplicate,
    };
  }

  async createRefund(input: {
    claims: AccessTokenClaims;
    paymentTransactionId: string;
    amountMinor: number;
    reason: string;
    correlationId: string;
  }) {
    const roles = await this.resolveRoles(input.claims);
    if (!hasRequiredRole(roles, FINANCE_ROLES)) {
      await this.repository.insertAuditEvent({
        actorUserId: input.claims.sub,
        actorRole: roles[0] ?? "viewer",
        action: "finance.refund.create",
        targetType: "payment_transaction",
        targetId: input.paymentTransactionId,
        correlationId: input.correlationId,
        outcome: "denied",
        metadataRedacted: redactAuditMetadata({ reason: "ERR_FORBIDDEN" }),
      });
      throw new AppError(403, "ERR_FORBIDDEN", "Finance operator or super admin role required");
    }

    const tx = await this.repository.getPaymentTransactionById(input.paymentTransactionId);
    if (!tx) {
      throw new AppError(404, "ERR_NOT_FOUND", "Payment transaction not found");
    }

    const alreadyRefunded = await this.repository.getTotalRefundedForTransaction(tx.id);
    if (alreadyRefunded + input.amountMinor > tx.amountMinor) {
      throw new AppError(400, "ERR_VALIDATION", "Refund amount exceeds remaining transaction total");
    }

    const providerResult = await this.adapter.issueRefund({
      paymentTransactionId: tx.id,
      amountMinor: input.amountMinor,
      reason: input.reason,
    });

    const refund = await this.repository.createRefund({
      paymentTransactionId: tx.id,
      actorUserId: input.claims.sub,
      amountMinor: input.amountMinor,
      reason: input.reason,
      providerRefundId: providerResult.providerRefundId,
      status: providerResult.status,
    });

    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "finance_operator",
      action: "finance.refund.create",
      targetType: "refund",
      targetId: refund.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        paymentTransactionId: tx.id,
        amountMinor: refund.amountMinor,
        reason: refund.reason,
      }),
    });

    return {
      id: refund.id,
      paymentTransactionId: refund.paymentTransactionId,
      amountMinor: refund.amountMinor,
      reason: refund.reason,
      status: refund.status,
    };
  }

  async adminGetUserBilling(input: {
    claims: AccessTokenClaims;
    userId: string;
    correlationId: string;
  }) {
    const roles = await this.resolveRoles(input.claims);
    if (!hasRequiredRole(roles, SUPPORT_OR_FINANCE_ROLES)) {
      await this.repository.insertAuditEvent({
        actorUserId: input.claims.sub,
        actorRole: roles[0] ?? "viewer",
        action: "finance.user_billing.read",
        targetType: "user",
        targetId: input.userId,
        correlationId: input.correlationId,
        outcome: "denied",
        metadataRedacted: redactAuditMetadata({ reason: "ERR_FORBIDDEN" }),
      });
      throw new AppError(403, "ERR_FORBIDDEN", "Support or finance role required");
    }

    const [subscriptions, entitlements, transactions, refunds] = await Promise.all([
      this.repository.listUserSubscriptions(input.userId),
      this.repository.listUserEntitlements(input.userId),
      this.repository.listUserTransactions(input.userId),
      this.repository.listUserRefunds(input.userId),
    ]);

    return {
      subscriptions: subscriptions.map((s) => ({
        id: s.id,
        planId: s.planId,
        status: s.status,
        currentPeriodStart: s.currentPeriodStart.toISOString(),
        currentPeriodEnd: s.currentPeriodEnd.toISOString(),
        provider: s.provider,
      })),
      entitlements: entitlements.map((e) => ({
        id: e.id,
        scopeType: e.scopeType,
        scopeId: e.scopeId,
        sourceType: e.sourceType,
        status: e.status,
        validFrom: e.validFrom.toISOString(),
        validUntil: e.validUntil ? e.validUntil.toISOString() : null,
      })),
      transactions: transactions.map((t) => ({
        id: t.id,
        subscriptionId: t.subscriptionId,
        provider: t.provider,
        amountMinor: t.amountMinor,
        currency: t.currency,
        status: t.status,
        createdAt: t.createdAt.toISOString(),
      })),
      refunds: refunds.map((r) => ({
        id: r.id,
        paymentTransactionId: r.paymentTransactionId,
        amountMinor: r.amountMinor,
        reason: r.reason,
        status: r.status,
      })),
    };
  }

  async adminGetCommerceSummary(input: { claims: AccessTokenClaims; correlationId: string }) {
    const roles = await this.resolveRoles(input.claims);
    if (!hasRequiredRole(roles, SUPPORT_OR_FINANCE_ROLES)) {
      await this.repository.insertAuditEvent({
        actorUserId: input.claims.sub,
        actorRole: roles[0] ?? "viewer",
        action: "finance.summary.read",
        targetType: "commerce",
        targetId: null,
        correlationId: input.correlationId,
        outcome: "denied",
        metadataRedacted: redactAuditMetadata({ reason: "ERR_FORBIDDEN" }),
      });
      throw new AppError(403, "ERR_FORBIDDEN", "Support or finance role required");
    }
    return this.repository.getCommerceSummary();
  }

  async adminGetBusinessAnalytics(input: {
    claims: AccessTokenClaims;
    range: "7d" | "30d" | "90d";
    correlationId: string;
  }) {
    const roles = await this.resolveRoles(input.claims);
    if (!hasRequiredRole(roles, SUPPORT_OR_FINANCE_ROLES)) {
      await this.repository.insertAuditEvent({
        actorUserId: input.claims.sub,
        actorRole: roles[0] ?? "viewer",
        action: "finance.analytics.read",
        targetType: "commerce",
        targetId: null,
        correlationId: input.correlationId,
        outcome: "denied",
        metadataRedacted: redactAuditMetadata({ reason: "ERR_FORBIDDEN" }),
      });
      throw new AppError(403, "ERR_FORBIDDEN", "Support or finance role required");
    }
    return this.repository.getBusinessAnalytics(input.range);
  }
}
