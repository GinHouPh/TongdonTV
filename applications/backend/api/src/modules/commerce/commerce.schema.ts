import { z } from "zod";

export const PlansQuerySchema = z.object({
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .optional(),
});

export const CheckoutBodySchema = z
  .object({
    planId: z.string().uuid().optional(),
    titleId: z.string().uuid().optional(),
    purchaseType: z.enum(["subscription", "tvod"]),
    successUrl: z.string().url(),
    cancelUrl: z.string().url(),
  })
  .strict()
  .superRefine((val, ctx) => {
    const hasPlan = Boolean(val.planId);
    const hasTitle = Boolean(val.titleId);
    if (hasPlan === hasTitle) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide exactly one of planId or titleId",
        path: ["planId"],
      });
    }
  });

export const WebhookProviderParamSchema = z.object({
  provider: z.string().min(1).max(32),
});

export const WebhookPayloadSchema = z.object({
  id: z.string().min(1).max(160),
  type: z.enum([
    "checkout.session.completed",
    "invoice.paid",
    "customer.subscription.updated",
    "customer.subscription.deleted",
    "charge.refunded",
  ]),
  data: z.object({
    userId: z.string().uuid(),
    planId: z.string().uuid().optional(),
    titleId: z.string().uuid().optional(),
    purchaseType: z.enum(["subscription", "tvod"]).optional(),
    amountMinor: z.number().int().min(0).default(0),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .default("USD"),
    providerSubscriptionId: z.string().min(1).max(128).optional(),
    subscriptionStatus: z
      .enum(["trialing", "active", "past_due", "grace", "canceled", "expired"])
      .optional(),
  }),
});

export const RefundCreateSchema = z
  .object({
    paymentTransactionId: z.string().uuid(),
    amountMinor: z.number().int().min(1),
    reason: z.string().min(1).max(1000),
  })
  .strict();

export const CommerceUserParamSchema = z.object({
  id: z.string().uuid(),
});

export const AnalyticsRangeQuerySchema = z.object({
  range: z.enum(["7d", "30d", "90d"]).default("30d"),
});
