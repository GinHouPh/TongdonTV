import type { FastifyPluginAsync } from "fastify";
import { formatErrorEnvelope } from "./errors.js";

export type DependencyHealthCheck = () => Promise<boolean>;

export interface HealthRouterOptions {
  postgresCheck: DependencyHealthCheck;
  redisCheck: DependencyHealthCheck;
}

async function runSafeCheck(check: DependencyHealthCheck): Promise<boolean> {
  try {
    return await check();
  } catch {
    return false;
  }
}

/** Root unprefixed readiness and liveness probes conforming to api_contracts.md and DR-005. */
export const healthRouter: FastifyPluginAsync<HealthRouterOptions> = async (app, opts) => {
  app.get("/health/live", async () => {
    return {
      status: "ok",
      timestamp: new Date().toISOString(),
    };
  });

  app.get("/health/ready", async (request, reply) => {
    const [postgresUp, redisUp] = await Promise.all([
      runSafeCheck(opts.postgresCheck),
      runSafeCheck(opts.redisCheck),
    ]);

    if (!postgresUp || !redisUp) {
      request.log.warn(
        {
          correlationId: request.id,
          postgres: postgresUp ? "up" : "down",
          redis: redisUp ? "up" : "down",
        },
        "Readiness check failed",
      );

      return reply.status(503).send(
        formatErrorEnvelope({
          code: "ERR_PROVIDER_UNAVAILABLE",
          message: "Dependencies unavailable",
          correlationId: request.id,
        }),
      );
    }

    return {
      status: "ready",
      checks: {
        postgres: "up",
        redis: "up",
      },
    };
  });
};
