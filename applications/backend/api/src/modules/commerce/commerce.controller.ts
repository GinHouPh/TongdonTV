import type { FastifyReply, FastifyRequest } from "fastify";
import type { z } from "zod";
import type { AccessTokenClaims } from "@tongdontv/services/identity";
import { AppError } from "../../core/errors.js";
import {
  AnalyticsRangeQuerySchema,
  CheckoutBodySchema,
  CommerceUserParamSchema,
  PlansQuerySchema,
  RefundCreateSchema,
  WebhookProviderParamSchema,
} from "./commerce.schema.js";
import type { CommerceService } from "./commerce.service.js";

export const RAW_WEBHOOK_BODY = Symbol("rawWebhookBody");

function parseWithSchema<T extends z.ZodTypeAny>(schema: T, payload: unknown): z.infer<T> {
  const result = schema.safeParse(payload);
  if (!result.success) {
    throw new AppError(400, "ERR_VALIDATION", "Request validation failed", {
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  return result.data;
}

function extractBearerToken(request: FastifyRequest): string {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AppError(401, "ERR_AUTH_REQUIRED", "Missing bearer access token");
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    throw new AppError(401, "ERR_AUTH_REQUIRED", "Missing bearer access token");
  }
  return token;
}

export class CommerceController {
  constructor(
    private readonly getService: () => CommerceService,
    private readonly verifyToken: (token: string) => AccessTokenClaims,
  ) {}

  private authenticate(request: FastifyRequest): AccessTokenClaims {
    const token = extractBearerToken(request);
    try {
      return this.verifyToken(token);
    } catch {
      throw new AppError(401, "ERR_AUTH_REQUIRED", "Invalid or expired access token");
    }
  }

  listPlans = async (request: FastifyRequest, reply: FastifyReply) => {
    const query = parseWithSchema(PlansQuerySchema, request.query ?? {});
    const res = await this.getService().listPlans(query.currency);
    return reply.status(200).send(res);
  };

  createCheckoutSession = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(CheckoutBodySchema, request.body);
    const res = await this.getService().createCheckoutSession({
      claims,
      planId: body.planId,
      titleId: body.titleId,
      purchaseType: body.purchaseType,
      successUrl: body.successUrl,
      cancelUrl: body.cancelUrl,
    });
    return reply.status(201).send(res);
  };

  listMySubscriptions = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const res = await this.getService().listMySubscriptions(claims.sub);
    return reply.status(200).send(res);
  };

  listMyEntitlements = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const res = await this.getService().listMyEntitlements(claims.sub);
    return reply.status(200).send(res);
  };

  receivePaymentWebhook = async (request: FastifyRequest, reply: FastifyReply) => {
    const { provider } = parseWithSchema(WebhookProviderParamSchema, request.params);
    const rawHeader = request.headers["stripe-signature"];
    const signatureHeader = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    const rawBody =
      (request as unknown as Record<symbol, Buffer | undefined>)[RAW_WEBHOOK_BODY] ??
      JSON.stringify(request.body ?? {});

    const result = await this.getService().receivePaymentWebhook({
      provider,
      rawBody,
      parsedBody: request.body,
      signatureHeader,
      correlationId: request.id,
    });
    return reply.status(200).send(result);
  };

  createRefund = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(RefundCreateSchema, request.body);
    const refund = await this.getService().createRefund({
      claims,
      paymentTransactionId: body.paymentTransactionId,
      amountMinor: body.amountMinor,
      reason: body.reason,
      correlationId: request.id,
    });
    return reply.status(201).send({ data: refund });
  };

  adminGetUserBilling = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(CommerceUserParamSchema, request.params);
    const result = await this.getService().adminGetUserBilling({
      claims,
      userId: id,
      correlationId: request.id,
    });
    return reply.status(200).send(result);
  };

  adminGetCommerceSummary = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const summary = await this.getService().adminGetCommerceSummary({
      claims,
      correlationId: request.id,
    });
    return reply.status(200).send(summary);
  };

  adminGetBusinessAnalytics = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(AnalyticsRangeQuerySchema, request.query ?? {});
    const result = await this.getService().adminGetBusinessAnalytics({
      claims,
      range: query.range,
      correlationId: request.id,
    });
    return reply.status(200).send(result);
  };
}
