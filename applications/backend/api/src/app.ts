import crypto from "node:crypto";
import Fastify, {
  type FastifyBaseLogger,
  type FastifyError,
  type FastifyInstance,
} from "fastify";
import { createRedactedLogger, type LogDestination } from "@tongdontv/services/core";
import type { AppConfig } from "./core/config.js";
import { AppError, formatErrorEnvelope } from "./core/errors.js";
import { healthRouter, type DependencyHealthCheck } from "./core/health.router.js";
import { createCoreMetrics } from "./core/metrics.js";
import { discoverAndRegisterModules, type BackendModule } from "./core/module_registry.js";

export interface BuildAppOptions {
  config: AppConfig;
  postgresCheck: DependencyHealthCheck;
  redisCheck: DependencyHealthCheck;
  modulesDir?: string | undefined;
  extraModules?: BackendModule[] | undefined;
  logDestination?: LogDestination | undefined;
}

const REQUEST_DURATION_START = Symbol("requestDurationStart");

function sanitizeRequestId(rawHeader: string | string[] | undefined): string {
  const candidate = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  if (candidate && /^[A-Za-z0-9._-]{1,128}$/.test(candidate)) {
    return candidate;
  }
  return crypto.randomUUID();
}

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const logger = createRedactedLogger({
    level: options.config.logLevel,
    destination: options.logDestination,
  });

  const app = Fastify({
    loggerInstance: logger as unknown as FastifyBaseLogger,
    genReqId: (req) => sanitizeRequestId(req.headers["x-request-id"]),
  });

  const metrics = createCoreMetrics();

  app.addHook("onRequest", async (request, reply) => {
    reply.header("x-request-id", request.id);
    (request as unknown as Record<symbol, bigint>)[REQUEST_DURATION_START] = process.hrtime.bigint();
  });

  app.addHook("onResponse", async (request, reply) => {
    const start = (request as unknown as Record<symbol, bigint | undefined>)[
      REQUEST_DURATION_START
    ];
    const route = request.routeOptions?.url ?? "unmatched";
    const labels = {
      method: request.method,
      route,
      status_code: String(reply.statusCode),
    };
    metrics.httpRequestsTotal.inc(labels);
    if (start !== undefined) {
      const elapsedSeconds = Number(process.hrtime.bigint() - start) / 1e9;
      metrics.httpRequestDurationSeconds.observe(labels, elapsedSeconds);
    }
  });

  app.setErrorHandler((err: FastifyError | AppError | Error, request, reply) => {
    if (err instanceof AppError) {
      return reply.status(err.statusCode).send(
        formatErrorEnvelope({
          code: err.code,
          message: err.message,
          correlationId: request.id,
          details: err.details,
        }),
      );
    }

    const fastifyErr = err as FastifyError;
    if (fastifyErr.validation) {
      return reply.status(400).send(
        formatErrorEnvelope({
          code: "ERR_VALIDATION",
          message: "Request validation failed",
          correlationId: request.id,
        }),
      );
    }

    const statusCode =
      typeof fastifyErr.statusCode === "number" && fastifyErr.statusCode >= 400
        ? fastifyErr.statusCode
        : 500;

    request.log.error({ err, correlationId: request.id }, "Unhandled request error");

    return reply.status(statusCode).send(
      formatErrorEnvelope({
        code: statusCode >= 500 ? "ERR_INTERNAL" : "ERR_VALIDATION",
        message: statusCode >= 500 ? "Internal server error" : "Request error",
        correlationId: request.id,
      }),
    );
  });

  await app.register(healthRouter, {
    postgresCheck: options.postgresCheck,
    redisCheck: options.redisCheck,
  });

  // Internal network access is enforced at the ingress/reverse-proxy layer (infrastructure.md).
  app.get("/metrics", async (_request, reply) => {
    reply.header("content-type", metrics.registry.contentType);
    return metrics.registry.metrics();
  });

  await discoverAndRegisterModules(app, {
    modulesDir: options.modulesDir,
    extraModules: options.extraModules,
  });

  return app;
}
