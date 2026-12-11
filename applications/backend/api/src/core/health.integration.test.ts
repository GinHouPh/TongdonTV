import { describe, expect, it } from "vitest";
import { createPostgresClient, createRedisClient } from "@tongdontv/services/core";
import { buildApp } from "../app.js";
import { loadConfig } from "./config.js";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://tongdontv:tongdontv_dev@localhost:5432/tongdontv";
const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:16379";

describe("Integration: GET /health/ready against PostgreSQL and Redis", () => {
  it("returns 200 ready when Docker PostgreSQL and Redis are reachable", async () => {
    const config = loadConfig({
      NODE_ENV: "test",
      PORT: "4000",
      DATABASE_URL,
      REDIS_URL,
    });

    const pgClient = createPostgresClient({
      connectionString: config.databaseUrl,
      queryTimeoutMs: config.pgQueryTimeoutMs,
    });
    const redisClient = createRedisClient({
      url: config.redisUrl,
      commandTimeoutMs: config.redisCommandTimeoutMs,
    });

    const app = await buildApp({
      config,
      postgresCheck: () => pgClient.checkHealth(),
      redisCheck: () => redisClient.checkHealth(),
    });

    try {
      const res = await app.inject({ method: "GET", url: "/health/ready" });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({
        status: "ready",
        checks: {
          postgres: "up",
          redis: "up",
        },
      });
    } finally {
      await app.close();
      await pgClient.close();
      await redisClient.close();
    }
  });

  it("returns 503 ERR_PROVIDER_UNAVAILABLE without leaking credentials when PostgreSQL is unreachable", async () => {
    const unreachableUrl = "postgresql://tongdontv:super_secret_pg_pw@127.0.0.1:59999/tongdontv";
    const config = loadConfig({
      NODE_ENV: "test",
      PORT: "4000",
      DATABASE_URL: unreachableUrl,
      REDIS_URL,
    });

    const pgClient = createPostgresClient({
      connectionString: config.databaseUrl,
      queryTimeoutMs: 500,
    });
    const redisClient = createRedisClient({
      url: config.redisUrl,
      commandTimeoutMs: 500,
    });

    const app = await buildApp({
      config,
      postgresCheck: () => pgClient.checkHealth(),
      redisCheck: () => redisClient.checkHealth(),
    });

    try {
      const res = await app.inject({ method: "GET", url: "/health/ready" });
      expect(res.statusCode).toBe(503);
      expect(res.body).not.toContain("super_secret_pg_pw");
      expect(res.body).not.toContain("59999");

      const body = res.json() as {
        error: { code: string; message: string; correlationId: string };
      };
      expect(body.error.code).toBe("ERR_PROVIDER_UNAVAILABLE");
      expect(body.error.message).toBe("Dependencies unavailable");
      expect(typeof body.error.correlationId).toBe("string");
    } finally {
      await app.close();
      await pgClient.close();
      await redisClient.close();
    }
  });
});
