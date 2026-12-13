import crypto from "node:crypto";
import type { Pool } from "pg";

export interface PlanRecord {
  id: string;
  code: string;
  name: string;
  billingInterval: "monthly" | "annual" | "one_time";
  priceMinor: number;
  currency: string;
  maxConcurrentStreams: number;
  maxDevices: number;
  trialDays: number;
  isActive: boolean;
}

export interface SubscriptionRecord {
  id: string;
  userId: string;
  planId: string;
  status: "trialing" | "active" | "past_due" | "grace" | "canceled" | "expired";
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  provider: string;
  providerSubscriptionId: string | null;
}

export interface PaymentTransactionRecord {
  id: string;
  userId: string;
  subscriptionId: string | null;
  provider: string;
  providerEventId: string;
  amountMinor: number;
  currency: string;
  status: string;
  createdAt: Date;
}

export interface EntitlementRecord {
  id: string;
  userId: string;
  scopeType: "plan" | "title_tvod" | "live_ppv";
  scopeId: string;
  sourceType: "subscription" | "purchase" | "admin_grant";
  status: "active" | "expired" | "revoked";
  validFrom: Date;
  validUntil: Date | null;
}

export interface RefundRecord {
  id: string;
  paymentTransactionId: string;
  actorUserId: string;
  amountMinor: number;
  reason: string;
  providerRefundId: string | null;
  status: string;
}

export interface CommerceAuditInput {
  actorUserId: string | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string | null;
  correlationId: string;
  outcome: "success" | "denied" | "failure";
  metadataRedacted: Record<string, unknown>;
}

export interface WebhookReconcileInput {
  provider: string;
  providerEventId: string;
  eventType:
    | "checkout.session.completed"
    | "invoice.paid"
    | "customer.subscription.updated"
    | "customer.subscription.deleted"
    | "charge.refunded";
  userId: string;
  planId?: string | undefined;
  titleId?: string | undefined;
  purchaseType?: "subscription" | "tvod" | undefined;
  amountMinor: number;
  currency: string;
  providerSubscriptionId?: string | undefined;
  subscriptionStatus?: SubscriptionRecord["status"] | undefined;
}

export interface BusinessAnalyticsRecord {
  range: "7d" | "30d" | "90d";
  revenueMinor: number;
  refundedMinor: number;
  refundCount: number;
  transactionCount: number;
  activeSubscriptions: number;
  trialingSubscriptions: number;
  canceledSubscriptions: number;
  subscriptionsByPlan: Array<{ planCode: string; planName: string; count: number }>;
  revenueTrend: Array<{ date: string; revenueMinor: number; transactions: number }>;
}

export interface CommerceRepository {
  getUserRoles(userId: string): Promise<string[]>;
  listPlans(currency?: string): Promise<PlanRecord[]>;
  getPlanById(planId: string): Promise<PlanRecord | null>;
  listUserSubscriptions(userId: string): Promise<SubscriptionRecord[]>;
  listUserEntitlements(userId: string): Promise<EntitlementRecord[]>;
  listUserTransactions(userId: string): Promise<PaymentTransactionRecord[]>;
  listUserRefunds(userId: string): Promise<RefundRecord[]>;
  getCommerceSummary(): Promise<{
    activeSubscriptions: number;
    totalTransactions: number;
    totalRefunds: number;
  }>;
  getBusinessAnalytics(range: "7d" | "30d" | "90d"): Promise<BusinessAnalyticsRecord>;
  reconcileWebhookEvent(input: WebhookReconcileInput): Promise<{ idempotentDuplicate: boolean }>;
  getPaymentTransactionById(id: string): Promise<PaymentTransactionRecord | null>;
  getTotalRefundedForTransaction(paymentTransactionId: string): Promise<number>;
  createRefund(input: {
    paymentTransactionId: string;
    actorUserId: string;
    amountMinor: number;
    reason: string;
    providerRefundId: string;
    status: string;
  }): Promise<RefundRecord>;
  insertAuditEvent(input: CommerceAuditInput): Promise<void>;
}

export class InMemoryCommerceRepository implements CommerceRepository {
  private readonly plans: PlanRecord[];
  private readonly rolesByUserId: Map<string, string[]>;
  private readonly subscriptions: SubscriptionRecord[] = [];
  private readonly transactions: PaymentTransactionRecord[] = [];
  private readonly eventKeys = new Set<string>();
  private readonly entitlements: EntitlementRecord[] = [];
  private readonly refunds: RefundRecord[] = [];
  readonly auditEvents: CommerceAuditInput[] = [];

  constructor(
    options: {
      plans?: PlanRecord[];
      rolesByUserId?: Map<string, string[]>;
    } = {},
  ) {
    this.plans = [...(options.plans ?? [])];
    this.rolesByUserId = options.rolesByUserId ?? new Map();
  }

  listTransactions(): PaymentTransactionRecord[] {
    return [...this.transactions];
  }

  async getUserRoles(userId: string): Promise<string[]> {
    return this.rolesByUserId.get(userId) ?? [];
  }

  async listPlans(currency?: string): Promise<PlanRecord[]> {
    return this.plans.filter(
      (p) => p.isActive && (!currency || p.currency === currency.toUpperCase()),
    );
  }

  async getPlanById(planId: string): Promise<PlanRecord | null> {
    return this.plans.find((p) => p.id === planId && p.isActive) ?? null;
  }

  async listUserSubscriptions(userId: string): Promise<SubscriptionRecord[]> {
    return this.subscriptions.filter((s) => s.userId === userId);
  }

  async listUserEntitlements(userId: string): Promise<EntitlementRecord[]> {
    return this.entitlements.filter((e) => e.userId === userId);
  }

  async listUserTransactions(userId: string): Promise<PaymentTransactionRecord[]> {
    return this.transactions.filter((t) => t.userId === userId);
  }

  async listUserRefunds(userId: string): Promise<RefundRecord[]> {
    const userTxIds = new Set(
      this.transactions.filter((t) => t.userId === userId).map((t) => t.id),
    );
    return this.refunds.filter((r) => userTxIds.has(r.paymentTransactionId));
  }

  async getCommerceSummary() {
    return {
      activeSubscriptions: this.subscriptions.filter((s) => s.status === "active").length,
      totalTransactions: this.transactions.length,
      totalRefunds: this.refunds.length,
    };
  }

  async reconcileWebhookEvent(
    input: WebhookReconcileInput,
  ): Promise<{ idempotentDuplicate: boolean }> {
    const key = `${input.provider}:${input.providerEventId}`;
    if (this.eventKeys.has(key)) {
      return { idempotentDuplicate: true };
    }
    this.eventKeys.add(key);

    const now = new Date();
    const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    let subId: string | null = null;

    if (
      (input.eventType === "checkout.session.completed" || input.eventType === "invoice.paid") &&
      input.planId
    ) {
      let existingSub = this.subscriptions.find(
        (s) =>
          s.userId === input.userId &&
          s.planId === input.planId &&
          (input.providerSubscriptionId
            ? s.providerSubscriptionId === input.providerSubscriptionId
            : true),
      );
      if (!existingSub) {
        existingSub = {
          id: crypto.randomUUID(),
          userId: input.userId,
          planId: input.planId,
          status: input.subscriptionStatus ?? "active",
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          provider: input.provider,
          providerSubscriptionId: input.providerSubscriptionId ?? null,
        };
        this.subscriptions.push(existingSub);
      } else {
        existingSub.status = input.subscriptionStatus ?? "active";
        existingSub.currentPeriodEnd = periodEnd;
      }
      subId = existingSub.id;

      const hasActiveEnt = this.entitlements.some(
        (e) =>
          e.userId === input.userId &&
          e.scopeType === "plan" &&
          e.scopeId === input.planId &&
          e.status === "active",
      );
      if (!hasActiveEnt) {
        this.entitlements.push({
          id: crypto.randomUUID(),
          userId: input.userId,
          scopeType: "plan",
          scopeId: input.planId,
          sourceType: "subscription",
          status: "active",
          validFrom: now,
          validUntil: periodEnd,
        });
      }
    } else if (input.eventType === "checkout.session.completed" && input.titleId) {
      this.entitlements.push({
        id: crypto.randomUUID(),
        userId: input.userId,
        scopeType: "title_tvod",
        scopeId: input.titleId,
        sourceType: "purchase",
        status: "active",
        validFrom: now,
        validUntil: new Date(now.getTime() + 48 * 60 * 60 * 1000),
      });
    } else if (input.eventType === "customer.subscription.updated") {
      for (const s of this.subscriptions) {
        if (
          s.userId === input.userId &&
          (!input.providerSubscriptionId || s.providerSubscriptionId === input.providerSubscriptionId)
        ) {
          s.status = input.subscriptionStatus ?? "past_due";
          subId = s.id;
        }
      }
    } else if (input.eventType === "customer.subscription.deleted") {
      for (const s of this.subscriptions) {
        if (
          s.userId === input.userId &&
          (!input.providerSubscriptionId || s.providerSubscriptionId === input.providerSubscriptionId)
        ) {
          s.status = "canceled";
          subId = s.id;
        }
      }
      for (const e of this.entitlements) {
        if (e.userId === input.userId && e.sourceType === "subscription") {
          e.status = "revoked";
        }
      }
    }

    this.transactions.push({
      id: crypto.randomUUID(),
      userId: input.userId,
      subscriptionId: subId,
      provider: input.provider,
      providerEventId: input.providerEventId,
      amountMinor: input.amountMinor,
      currency: input.currency,
      status: input.eventType === "charge.refunded" ? "refunded" : "succeeded",
      createdAt: now,
    });

    return { idempotentDuplicate: false };
  }

  async getPaymentTransactionById(id: string): Promise<PaymentTransactionRecord | null> {
    return this.transactions.find((t) => t.id === id) ?? null;
  }

  async getTotalRefundedForTransaction(paymentTransactionId: string): Promise<number> {
    return this.refunds
      .filter((r) => r.paymentTransactionId === paymentTransactionId && r.status === "succeeded")
      .reduce((acc, r) => acc + r.amountMinor, 0);
  }

  async createRefund(input: {
    paymentTransactionId: string;
    actorUserId: string;
    amountMinor: number;
    reason: string;
    providerRefundId: string;
    status: string;
  }): Promise<RefundRecord> {
    const record: RefundRecord = {
      id: crypto.randomUUID(),
      paymentTransactionId: input.paymentTransactionId,
      actorUserId: input.actorUserId,
      amountMinor: input.amountMinor,
      reason: input.reason,
      providerRefundId: input.providerRefundId,
      status: input.status,
    };
    this.refunds.push(record);
    return record;
  }

  async insertAuditEvent(input: CommerceAuditInput): Promise<void> {
    this.auditEvents.push(input);
  }

  async getBusinessAnalytics(range: "7d" | "30d" | "90d"): Promise<BusinessAnalyticsRecord> {
    const days = range === "7d" ? 7 : range === "90d" ? 90 : 30;
    const cutoffMs = Date.now() - days * 24 * 60 * 60 * 1000;
    const recentTx = this.transactions.filter(
      (tx) => tx.createdAt.getTime() >= cutoffMs && tx.status === "succeeded",
    );
    const revenueMinor = recentTx.reduce((acc, tx) => acc + tx.amountMinor, 0);
    const refundedMinor = this.refunds
      .filter((r) => r.status === "succeeded")
      .reduce((acc, r) => acc + r.amountMinor, 0);
    const byPlanMap = new Map<string, { planCode: string; planName: string; count: number }>();
    for (const s of this.subscriptions) {
      const plan = this.plans.find((p) => p.id === s.planId);
      const code = plan?.code ?? "unknown";
      const cur = byPlanMap.get(code) ?? { planCode: code, planName: plan?.name ?? code, count: 0 };
      cur.count += 1;
      byPlanMap.set(code, cur);
    }
    const trendMap = new Map<string, { date: string; revenueMinor: number; transactions: number }>();
    for (const tx of recentTx) {
      const day = tx.createdAt.toISOString().slice(0, 10);
      const cur = trendMap.get(day) ?? { date: day, revenueMinor: 0, transactions: 0 };
      cur.revenueMinor += tx.amountMinor;
      cur.transactions += 1;
      trendMap.set(day, cur);
    }
    return {
      range,
      revenueMinor,
      refundedMinor,
      refundCount: this.refunds.length,
      transactionCount: recentTx.length,
      activeSubscriptions: this.subscriptions.filter((s) => s.status === "active").length,
      trialingSubscriptions: this.subscriptions.filter((s) => s.status === "trialing").length,
      canceledSubscriptions: this.subscriptions.filter((s) => s.status === "canceled").length,
      subscriptionsByPlan: Array.from(byPlanMap.values()),
      revenueTrend: Array.from(trendMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    };
  }
}

export function createPostgresCommerceRepository(pool: Pool): CommerceRepository {
  return {
    async getUserRoles(userId) {
      const res = await pool.query<{ slug: string }>(
        `SELECT r.slug FROM user_roles ur INNER JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1`,
        [userId],
      );
      return res.rows.map((r) => r.slug);
    },

    async listPlans(currency) {
      const values: unknown[] = [];
      let filter = "WHERE is_active = true";
      if (currency) {
        values.push(currency.toUpperCase());
        filter += " AND currency = $1";
      }
      const res = await pool.query<{
        id: string;
        code: string;
        name: string;
        billing_interval: "monthly" | "annual" | "one_time";
        price_minor: number;
        currency: string;
        max_concurrent_streams: number;
        max_devices: number;
        trial_days: number;
        is_active: boolean;
      }>(
        `
        SELECT id, code, name, billing_interval, price_minor, currency, max_concurrent_streams, max_devices, trial_days, is_active
        FROM plans
        ${filter}
        ORDER BY price_minor ASC
        `,
        values,
      );
      return res.rows.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        billingInterval: r.billing_interval,
        priceMinor: r.price_minor,
        currency: r.currency.trim(),
        maxConcurrentStreams: r.max_concurrent_streams,
        maxDevices: r.max_devices,
        trialDays: r.trial_days,
        isActive: r.is_active,
      }));
    },

    async getPlanById(planId) {
      const res = await pool.query<{
        id: string;
        code: string;
        name: string;
        billing_interval: "monthly" | "annual" | "one_time";
        price_minor: number;
        currency: string;
        max_concurrent_streams: number;
        max_devices: number;
        trial_days: number;
        is_active: boolean;
      }>(
        `
        SELECT id, code, name, billing_interval, price_minor, currency, max_concurrent_streams, max_devices, trial_days, is_active
        FROM plans
        WHERE id = $1 AND is_active = true
        LIMIT 1
        `,
        [planId],
      );
      const r = res.rows[0];
      if (!r) return null;
      return {
        id: r.id,
        code: r.code,
        name: r.name,
        billingInterval: r.billing_interval,
        priceMinor: r.price_minor,
        currency: r.currency.trim(),
        maxConcurrentStreams: r.max_concurrent_streams,
        maxDevices: r.max_devices,
        trialDays: r.trial_days,
        isActive: r.is_active,
      };
    },

    async listUserSubscriptions(userId) {
      const res = await pool.query<{
        id: string;
        user_id: string;
        plan_id: string;
        status: SubscriptionRecord["status"];
        current_period_start: Date;
        current_period_end: Date;
        provider: string;
        provider_subscription_id: string | null;
      }>(
        `
        SELECT id, user_id, plan_id, status, current_period_start, current_period_end, provider, provider_subscription_id
        FROM subscriptions
        WHERE user_id = $1
        ORDER BY created_at DESC
        `,
        [userId],
      );
      return res.rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        planId: r.plan_id,
        status: r.status,
        currentPeriodStart: r.current_period_start,
        currentPeriodEnd: r.current_period_end,
        provider: r.provider,
        providerSubscriptionId: r.provider_subscription_id,
      }));
    },

    async listUserEntitlements(userId) {
      const res = await pool.query<{
        id: string;
        user_id: string;
        scope_type: EntitlementRecord["scopeType"];
        scope_id: string;
        source_type: EntitlementRecord["sourceType"];
        status: EntitlementRecord["status"];
        valid_from: Date;
        valid_until: Date | null;
      }>(
        `
        SELECT id, user_id, scope_type, scope_id, source_type, status, valid_from, valid_until
        FROM entitlements
        WHERE user_id = $1
        ORDER BY created_at DESC
        `,
        [userId],
      );
      return res.rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        scopeType: r.scope_type,
        scopeId: r.scope_id,
        sourceType: r.source_type,
        status: r.status,
        validFrom: r.valid_from,
        validUntil: r.valid_until,
      }));
    },

    async reconcileWebhookEvent(input) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const txRes = await client.query<{ id: string }>(
          `
          INSERT INTO payment_transactions (user_id, subscription_id, provider, provider_event_id, amount_minor, currency, status)
          VALUES ($1, NULL, $2, $3, $4, $5, $6)
          ON CONFLICT (provider, provider_event_id) DO NOTHING
          RETURNING id
          `,
          [
            input.userId,
            input.provider,
            input.providerEventId,
            input.amountMinor,
            input.currency,
            input.eventType === "charge.refunded" ? "refunded" : "succeeded",
          ],
        );

        if (txRes.rows.length === 0) {
          await client.query("ROLLBACK");
          return { idempotentDuplicate: true };
        }
        const txId = txRes.rows[0]!.id;
        const now = new Date();
        const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        let subscriptionId: string | null = null;

        if (
          (input.eventType === "checkout.session.completed" || input.eventType === "invoice.paid") &&
          input.planId
        ) {
          const existingSub = await client.query<{ id: string }>(
            `
            SELECT id FROM subscriptions
            WHERE user_id = $1 AND plan_id = $2
              AND ($3::text IS NULL OR provider_subscription_id = $3)
            LIMIT 1
            `,
            [input.userId, input.planId, input.providerSubscriptionId ?? null],
          );

          if (existingSub.rows[0]) {
            subscriptionId = existingSub.rows[0].id;
            await client.query(
              `UPDATE subscriptions SET status = $2, current_period_end = $3, updated_at = now() WHERE id = $1`,
              [subscriptionId, input.subscriptionStatus ?? "active", periodEnd],
            );
          } else {
            const subInsert = await client.query<{ id: string }>(
              `
              INSERT INTO subscriptions (user_id, plan_id, status, current_period_start, current_period_end, provider, provider_subscription_id)
              VALUES ($1, $2, $3, $4, $5, $6, $7)
              RETURNING id
              `,
              [
                input.userId,
                input.planId,
                input.subscriptionStatus ?? "active",
                now,
                periodEnd,
                input.provider,
                input.providerSubscriptionId ?? null,
              ],
            );
            subscriptionId = subInsert.rows[0]!.id;
          }

          await client.query(`UPDATE payment_transactions SET subscription_id = $2 WHERE id = $1`, [
            txId,
            subscriptionId,
          ]);

          await client.query(
            `
            INSERT INTO invoices (user_id, payment_transaction_id, invoice_number, total_minor, currency)
            VALUES ($1, $2, $3, $4, $5)
            `,
            [
              input.userId,
              txId,
              `INV-${Date.now()}-${txId.slice(0, 8).toUpperCase()}`,
              input.amountMinor,
              input.currency,
            ],
          );

          const existingEnt = await client.query<{ id: string }>(
            `SELECT id FROM entitlements WHERE user_id = $1 AND scope_type = 'plan' AND scope_id = $2 AND status = 'active' LIMIT 1`,
            [input.userId, input.planId],
          );
          if (!existingEnt.rows[0]) {
            await client.query(
              `
              INSERT INTO entitlements (user_id, scope_type, scope_id, source_type, status, valid_from, valid_until)
              VALUES ($1, 'plan', $2, 'subscription', 'active', $3, $4)
              `,
              [input.userId, input.planId, now, periodEnd],
            );
          }
        } else if (input.eventType === "checkout.session.completed" && input.titleId) {
          await client.query(
            `
            INSERT INTO entitlements (user_id, scope_type, scope_id, source_type, status, valid_from, valid_until)
            VALUES ($1, 'title_tvod', $2, 'purchase', 'active', $3, $4)
            `,
            [input.userId, input.titleId, now, new Date(now.getTime() + 48 * 60 * 60 * 1000)],
          );
          await client.query(
            `
            INSERT INTO invoices (user_id, payment_transaction_id, invoice_number, total_minor, currency)
            VALUES ($1, $2, $3, $4, $5)
            `,
            [
              input.userId,
              txId,
              `INV-${Date.now()}-${txId.slice(0, 8).toUpperCase()}`,
              input.amountMinor,
              input.currency,
            ],
          );
        } else if (input.eventType === "customer.subscription.updated") {
          await client.query(
            `
            UPDATE subscriptions
            SET status = $2, updated_at = now()
            WHERE user_id = $1 AND ($3::text IS NULL OR provider_subscription_id = $3)
            `,
            [input.userId, input.subscriptionStatus ?? "past_due", input.providerSubscriptionId ?? null],
          );
        } else if (input.eventType === "customer.subscription.deleted") {
          await client.query(
            `
            UPDATE subscriptions
            SET status = 'canceled', updated_at = now()
            WHERE user_id = $1 AND ($2::text IS NULL OR provider_subscription_id = $2)
            `,
            [input.userId, input.providerSubscriptionId ?? null],
          );
          await client.query(
            `UPDATE entitlements SET status = 'revoked' WHERE user_id = $1 AND source_type = 'subscription'`,
            [input.userId],
          );
        }

        await client.query("COMMIT");
        return { idempotentDuplicate: false };
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    },

    async getPaymentTransactionById(id) {
      const res = await pool.query<{
        id: string;
        user_id: string;
        subscription_id: string | null;
        provider: string;
        provider_event_id: string;
        amount_minor: number;
        currency: string;
        status: string;
        created_at: Date;
      }>(
        `
        SELECT id, user_id, subscription_id, provider, provider_event_id, amount_minor, currency, status, created_at
        FROM payment_transactions
        WHERE id = $1
        LIMIT 1
        `,
        [id],
      );
      const r = res.rows[0];
      if (!r) return null;
      return {
        id: r.id,
        userId: r.user_id,
        subscriptionId: r.subscription_id,
        provider: r.provider,
        providerEventId: r.provider_event_id,
        amountMinor: r.amount_minor,
        currency: r.currency.trim(),
        status: r.status,
        createdAt: r.created_at,
      };
    },

    async getTotalRefundedForTransaction(paymentTransactionId) {
      const res = await pool.query<{ total: string }>(
        `SELECT COALESCE(SUM(amount_minor), 0)::text AS total FROM refunds WHERE payment_transaction_id = $1 AND status = 'succeeded'`,
        [paymentTransactionId],
      );
      return Number(res.rows[0]?.total ?? "0");
    },

    async createRefund(input) {
      const res = await pool.query<{
        id: string;
        payment_transaction_id: string;
        actor_user_id: string;
        amount_minor: number;
        reason: string;
        provider_refund_id: string | null;
        status: string;
      }>(
        `
        INSERT INTO refunds (payment_transaction_id, actor_user_id, amount_minor, reason, provider_refund_id, status)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, payment_transaction_id, actor_user_id, amount_minor, reason, provider_refund_id, status
        `,
        [
          input.paymentTransactionId,
          input.actorUserId,
          input.amountMinor,
          input.reason,
          input.providerRefundId,
          input.status,
        ],
      );
      const r = res.rows[0]!;
      return {
        id: r.id,
        paymentTransactionId: r.payment_transaction_id,
        actorUserId: r.actor_user_id,
        amountMinor: r.amount_minor,
        reason: r.reason,
        providerRefundId: r.provider_refund_id,
        status: r.status,
      };
    },

    async listUserTransactions(userId) {
      const res = await pool.query<{
        id: string;
        user_id: string;
        subscription_id: string | null;
        provider: string;
        provider_event_id: string;
        amount_minor: number;
        currency: string;
        status: string;
        created_at: Date;
      }>(
        `SELECT id, user_id, subscription_id, provider, provider_event_id, amount_minor, currency, status, created_at
         FROM payment_transactions
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [userId],
      );
      return res.rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        subscriptionId: r.subscription_id,
        provider: r.provider,
        providerEventId: r.provider_event_id,
        amountMinor: r.amount_minor,
        currency: r.currency.trim(),
        status: r.status,
        createdAt: r.created_at,
      }));
    },

    async listUserRefunds(userId) {
      const res = await pool.query<{
        id: string;
        payment_transaction_id: string;
        actor_user_id: string;
        amount_minor: number;
        reason: string;
        provider_refund_id: string | null;
        status: string;
      }>(
        `SELECT rf.id, rf.payment_transaction_id, rf.actor_user_id, rf.amount_minor, rf.reason, rf.provider_refund_id, rf.status
         FROM refunds rf
         INNER JOIN payment_transactions pt ON pt.id = rf.payment_transaction_id
         WHERE pt.user_id = $1
         ORDER BY rf.created_at DESC`,
        [userId],
      );
      return res.rows.map((r) => ({
        id: r.id,
        paymentTransactionId: r.payment_transaction_id,
        actorUserId: r.actor_user_id,
        amountMinor: r.amount_minor,
        reason: r.reason,
        providerRefundId: r.provider_refund_id,
        status: r.status,
      }));
    },

    async getCommerceSummary() {
      const [subsRes, txRes, refRes] = await Promise.all([
        pool.query<{ count: string }>(
          `SELECT COUNT(*)::text AS count FROM subscriptions WHERE status = 'active'`,
        ),
        pool.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM payment_transactions`),
        pool.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM refunds`),
      ]);
      return {
        activeSubscriptions: Number(subsRes.rows[0]?.count ?? "0"),
        totalTransactions: Number(txRes.rows[0]?.count ?? "0"),
        totalRefunds: Number(refRes.rows[0]?.count ?? "0"),
      };
    },

    async getBusinessAnalytics(range) {
      const days = range === "7d" ? 7 : range === "90d" ? 90 : 30;
      const [txTotalsRes, refTotalsRes, subCountsRes, planRes, trendRes] = await Promise.all([
        pool.query<{ revenue_minor: string; tx_count: string }>(
          `SELECT COALESCE(SUM(amount_minor), 0)::text AS revenue_minor, COUNT(*)::text AS tx_count
           FROM payment_transactions
           WHERE status = 'succeeded' AND created_at >= now() - ($1::int || ' days')::interval`,
          [days],
        ),
        pool.query<{ refunded_minor: string; refund_count: string }>(
          `SELECT COALESCE(SUM(amount_minor), 0)::text AS refunded_minor, COUNT(*)::text AS refund_count
           FROM refunds
           WHERE created_at >= now() - ($1::int || ' days')::interval`,
          [days],
        ),
        pool.query<{ status: string; count: string }>(
          `SELECT status, COUNT(*)::text AS count FROM subscriptions GROUP BY status`,
        ),
        pool.query<{ plan_code: string; plan_name: string; count: string }>(
          `SELECT p.code AS plan_code, p.name AS plan_name, COUNT(s.id)::text AS count
           FROM plans p LEFT JOIN subscriptions s ON s.plan_id = p.id
           GROUP BY p.id, p.code, p.name
           ORDER BY COUNT(s.id) DESC, p.code ASC`,
        ),
        pool.query<{ day: string; revenue_minor: string; tx_count: string }>(
          `SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
                  COALESCE(SUM(amount_minor), 0)::text AS revenue_minor,
                  COUNT(*)::text AS tx_count
           FROM payment_transactions
           WHERE status = 'succeeded' AND created_at >= now() - ($1::int || ' days')::interval
           GROUP BY 1 ORDER BY 1 ASC`,
          [days],
        ),
      ]);
      const byStatus = new Map<string, number>();
      for (const r of subCountsRes.rows) {
        byStatus.set(r.status, Number(r.count));
      }
      return {
        range,
        revenueMinor: Number(txTotalsRes.rows[0]?.revenue_minor ?? "0"),
        refundedMinor: Number(refTotalsRes.rows[0]?.refunded_minor ?? "0"),
        refundCount: Number(refTotalsRes.rows[0]?.refund_count ?? "0"),
        transactionCount: Number(txTotalsRes.rows[0]?.tx_count ?? "0"),
        activeSubscriptions: byStatus.get("active") ?? 0,
        trialingSubscriptions: byStatus.get("trialing") ?? 0,
        canceledSubscriptions: byStatus.get("canceled") ?? 0,
        subscriptionsByPlan: planRes.rows.map((r) => ({
          planCode: r.plan_code,
          planName: r.plan_name,
          count: Number(r.count),
        })),
        revenueTrend: trendRes.rows.map((r) => ({
          date: r.day,
          revenueMinor: Number(r.revenue_minor),
          transactions: Number(r.tx_count),
        })),
      };
    },

    async insertAuditEvent(input) {
      await pool.query(
        `
        INSERT INTO audit_events (
          actor_user_id, actor_role, action, target_type, target_id, correlation_id, outcome, metadata_redacted
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
        `,
        [
          input.actorUserId,
          input.actorRole,
          input.action,
          input.targetType,
          input.targetId,
          input.correlationId,
          input.outcome,
          JSON.stringify(input.metadataRedacted),
        ],
      );
    },
  };
}
