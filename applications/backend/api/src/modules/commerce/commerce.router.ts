import crypto from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import { SandboxStripeAdapter, type PaymentProviderAdapter } from "@tongdontv/services/commerce";
import { createPostgresClient, type PostgresClient } from "@tongdontv/services/core";
import { generateEphemeralEd25519Keys, verifyAccessToken } from "@tongdontv/services/identity";
import { AppError } from "../../core/errors.js";
import type { BackendModule } from "../../core/module_registry.js";
import { CommerceController, RAW_WEBHOOK_BODY } from "./commerce.controller.js";
import {
  createPostgresCommerceRepository,
  InMemoryCommerceRepository,
  type CommerceRepository,
  type PlanRecord,
} from "./commerce.repository.js";
import { CommerceService } from "./commerce.service.js";

export const prefix = "/";

export interface CommerceRouterOptions {
  repository?: CommerceRepository | undefined;
  adapter?: PaymentProviderAdapter | undefined;
  jwtPublicKeyPem?: string | undefined;
  webhookSecret?: string | undefined;
}

function resolvePublicKeyPem(explicit?: string): string {
  const pub = explicit ?? process.env.JWT_PUBLIC_KEY;
  if (pub) return pub;
  if (process.env.NODE_ENV === "production" || process.env.NODE_ENV === "staging") {
    throw new Error("JWT_PUBLIC_KEY is required in staging/production");
  }
  return generateEphemeralEd25519Keys().publicKeyPem;
}

function resolveWebhookSecret(explicit?: string): string {
  const sec = explicit ?? process.env.STRIPE_WEBHOOK_SECRET;
  if (sec) return sec;
  if (process.env.NODE_ENV === "production" || process.env.NODE_ENV === "staging") {
    throw new Error("STRIPE_WEBHOOK_SECRET is required in staging/production");
  }
  return "whsec_dev_sandbox_only";
}

export function createInMemoryCommerceRepository(
  options: { plans?: PlanRecord[]; rolesByUserId?: Map<string, string[]> } = {},
): InMemoryCommerceRepository {
  return new InMemoryCommerceRepository(options);
}

export function createCommerceRouter(options: CommerceRouterOptions = {}): FastifyPluginAsync {
  return async (app) => {
    let ownedPgClient: PostgresClient | null = null;
    let serviceInstance: CommerceService | null = null;
    const publicKeyPem = resolvePublicKeyPem(options.jwtPublicKeyPem);
    const webhookSecret = resolveWebhookSecret(options.webhookSecret);

    const getService = (): CommerceService => {
      if (serviceInstance) return serviceInstance;
      let repo = options.repository;
      if (!repo) {
        const databaseUrl = process.env.DATABASE_URL;
        if (!databaseUrl) {
          throw new Error("DATABASE_URL is required for commerce module");
        }
        ownedPgClient = createPostgresClient({ connectionString: databaseUrl });
        repo = createPostgresCommerceRepository(ownedPgClient.pool);
      }
      const adapter = options.adapter ?? new SandboxStripeAdapter({ webhookSecret });
      serviceInstance = new CommerceService(repo, adapter);
      return serviceInstance;
    };

    app.addHook("onClose", async () => {
      if (ownedPgClient) {
        await ownedPgClient.close();
        ownedPgClient = null;
      }
    });

    const controller = new CommerceController(getService, (token) => {
      const claims = verifyAccessToken(token, { publicKeyPem });
      return { ...claims, sub: claims.sub || crypto.randomUUID() };
    });

    app.get("/plans", controller.listPlans);
    app.post("/checkout/session", controller.createCheckoutSession);
    app.get("/me/subscriptions", controller.listMySubscriptions);
    app.get("/me/entitlements", controller.listMyEntitlements);
    app.get("/admin/users/:id/billing", controller.adminGetUserBilling);
    app.get("/admin/commerce/summary", controller.adminGetCommerceSummary);
    app.get("/admin/analytics/business", controller.adminGetBusinessAnalytics);
    app.post("/admin/refunds", controller.createRefund);

    // Encapsulated raw-body JSON parser so Stripe-Signature HMAC verifies exact bytes
    await app.register(async (webhookApp) => {
      webhookApp.addContentTypeParser(
        "application/json",
        { parseAs: "buffer" },
        (req, body: Buffer, done) => {
          (req as unknown as Record<symbol, Buffer>)[RAW_WEBHOOK_BODY] = body;
          if (body.length === 0) {
            done(null, {});
            return;
          }
          try {
            done(null, JSON.parse(body.toString("utf8")));
          } catch {
            done(new AppError(400, "ERR_VALIDATION", "Malformed JSON webhook body"), undefined);
          }
        },
      );
      webhookApp.post("/webhooks/payments/:provider", controller.receivePaymentWebhook);
    });
  };
}

export function createCommerceModule(options: CommerceRouterOptions = {}): BackendModule {
  return {
    name: "commerce",
    prefix,
    register: createCommerceRouter(options),
  };
}

const commerceRouter: FastifyPluginAsync = createCommerceRouter();
export default commerceRouter;
