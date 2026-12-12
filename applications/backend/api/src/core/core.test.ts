import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Writable } from "node:stream";
import type { FastifyInstance } from "fastify";
import { describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { loadConfig } from "./config.js";
import { AppError } from "./errors.js";
import { discoverAndRegisterModules } from "./module_registry.js";

const BASE_ENV = {
  NODE_ENV: "test",
  PORT: "4000",
  DATABASE_URL: "postgresql://tongdontv:tongdontv_dev@localhost:5432/tongdontv",
  REDIS_URL: "redis://localhost:6379",
};

describe("Core config validation (US-001 Edge)", () => {
  it("fails immediately with an actionable error when required env vars are missing", () => {
    expect(() => loadConfig({ NODE_ENV: "test" })).toThrowError(
      /DATABASE_URL|REDIS_URL/,
    );
  });

  it("never echoes secret connection credentials in config errors", () => {
    expect(() =>
      loadConfig({
        NODE_ENV: "test",
        PORT: "not-a-port",
        DATABASE_URL: "postgresql://user:super_secret_pass@localhost:5432/db",
        REDIS_URL: "redis://localhost:6379",
      }),
    ).toThrowError(/PORT/);

    try {
      loadConfig({
        NODE_ENV: "test",
        PORT: "not-a-port",
        DATABASE_URL: "postgresql://user:super_secret_pass@localhost:5432/db",
        REDIS_URL: "redis://localhost:6379",
      });
    } catch (err) {
      expect(String(err)).not.toContain("super_secret_pass");
    }
  });
});

describe("Fastify core health, metrics, and module auto-discovery", () => {
  it("serves GET /health/live with ok status and x-request-id", async () => {
    const app = await buildApp({
      config: loadConfig(BASE_ENV),
      postgresCheck: async () => true,
      redisCheck: async () => true,
    });

    const res = await app.inject({
      method: "GET",
      url: "/health/live",
      headers: { "x-request-id": "corr-live-1" },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers["x-request-id"]).toBe("corr-live-1");
    const body = res.json() as { status: string; timestamp: string };
    expect(body.status).toBe("ok");
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);

    await app.close();
  });

  it("serves GET /health/ready 200 when Postgres and Redis are up", async () => {
    const app = await buildApp({
      config: loadConfig(BASE_ENV),
      postgresCheck: async () => true,
      redisCheck: async () => true,
    });

    const res = await app.inject({ method: "GET", url: "/health/ready" });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      status: "ready",
      checks: {
        postgres: "up",
        redis: "up",
      },
    });

    await app.close();
  });

  it("returns 503 ERR_PROVIDER_UNAVAILABLE with zero connection strings when dependencies are down (DR-005)", async () => {
    const logLines: string[] = [];
    const logDestination = new Writable({
      write(chunk, _encoding, callback) {
        logLines.push(chunk.toString("utf8"));
        callback();
      },
    });

    const app = await buildApp({
      config: loadConfig({
        ...BASE_ENV,
        DATABASE_URL: "postgresql://tongdontv:leaky_pg_secret@pg-host:5432/tongdontv",
        REDIS_URL: "redis://:leaky_redis_secret@redis-host:6379",
      }),
      postgresCheck: async () => {
        throw new Error(
          "connect ECONNREFUSED postgresql://tongdontv:leaky_pg_secret@pg-host:5432/tongdontv",
        );
      },
      redisCheck: async () => false,
      logDestination,
    });

    const res = await app.inject({
      method: "GET",
      url: "/health/ready",
      headers: { "x-request-id": "corr-ready-fail" },
    });

    expect(res.statusCode).toBe(503);
    expect(res.body).not.toContain("leaky_pg_secret");
    expect(res.body).not.toContain("leaky_redis_secret");
    expect(res.body).not.toContain("pg-host");
    expect(res.body).not.toContain("ECONNREFUSED");
    expect(logLines.join("\n")).not.toContain("leaky_pg_secret");
    expect(logLines.join("\n")).not.toContain("leaky_redis_secret");

    const body = res.json() as {
      error: { code: string; message: string; correlationId: string };
    };
    expect(body).toEqual({
      error: {
        code: "ERR_PROVIDER_UNAVAILABLE",
        message: "Dependencies unavailable",
        correlationId: "corr-ready-fail",
      },
    });

    await app.close();
  });

  it("exposes Prometheus /metrics baseline", async () => {
    const app = await buildApp({
      config: loadConfig(BASE_ENV),
      postgresCheck: async () => true,
      redisCheck: async () => true,
    });

    await app.inject({ method: "GET", url: "/health/live" });
    const res = await app.inject({ method: "GET", url: "/metrics" });

    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("text/plain");
    expect(res.body).toContain("http_requests_total");
    expect(res.body).toContain("playback_authorize_total");
    expect(res.body).toContain("redis_fallback_total");

    await app.close();
  });

  it("auto-discovers domain module routers without editing app.ts", async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "tongdontv-modreg-"));
    const modDir = path.join(tmpRoot, "sample");
    fs.mkdirSync(modDir, { recursive: true });
    fs.writeFileSync(
      path.join(modDir, "sample.router.mjs"),
      `export const prefix = "/sample";\nexport default async function sampleRouter(app) {\n  app.get("/ping", async () => ({ ok: true }));\n}\n`,
      "utf8",
    );

    const app = await buildApp({
      config: loadConfig(BASE_ENV),
      postgresCheck: async () => true,
      redisCheck: async () => true,
      modulesDir: tmpRoot,
    });

    const res = await app.inject({ method: "GET", url: "/api/v1/sample/ping" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true });

    await app.close();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it("safely handles missing modules directory", async () => {
    const mounted: string[] = [];
    const fakeApp = {
      register: async (_fn: unknown, opts?: { prefix?: string }) => {
        if (opts?.prefix) mounted.push(opts.prefix);
      },
    } as unknown as FastifyInstance;

    const loaded = await discoverAndRegisterModules(fakeApp, {
      modulesDir: path.join(os.tmpdir(), "nonexistent-tongdontv-modules-dir"),
    });
    expect(loaded).toEqual([]);
    expect(mounted).toEqual([]);
  });

  it("formats AppError and Fastify validation errors into the standard error envelope and bounds 404 metric labels", async () => {
    const app = await buildApp({
      config: loadConfig(BASE_ENV),
      postgresCheck: async () => true,
      redisCheck: async () => true,
      extraModules: [
        {
          name: "faults",
          prefix: "/faults",
          register: async (mod) => {
            mod.get("/forbidden", async () => {
              throw new AppError(403, "ERR_FORBIDDEN", "Access denied", { reason: "test" });
            });
            mod.post(
              "/validate",
              {
                schema: {
                  body: {
                    type: "object",
                    required: ["titleId"],
                    properties: { titleId: { type: "string" } },
                  },
                },
              },
              async () => ({ ok: true }),
            );
          },
        },
      ],
    });

    const forbiddenRes = await app.inject({
      method: "GET",
      url: "/api/v1/faults/forbidden",
      headers: { "x-request-id": "corr-err-1" },
    });
    expect(forbiddenRes.statusCode).toBe(403);
    expect(forbiddenRes.json()).toEqual({
      error: {
        code: "ERR_FORBIDDEN",
        message: "Access denied",
        correlationId: "corr-err-1",
        details: { reason: "test" },
      },
    });

    const validationRes = await app.inject({
      method: "POST",
      url: "/api/v1/faults/validate",
      headers: { "x-request-id": "corr-val-1" },
      payload: {},
    });
    expect(validationRes.statusCode).toBe(400);
    expect(validationRes.json()).toEqual({
      error: {
        code: "ERR_VALIDATION",
        message: "Request validation failed",
        correlationId: "corr-val-1",
      },
    });

    await app.inject({ method: "GET", url: "/arbitrary/unmatched/path/123" });
    const metricsRes = await app.inject({ method: "GET", url: "/metrics" });
    expect(metricsRes.body).toContain('route="unmatched"');
    expect(metricsRes.body).not.toContain("/arbitrary/unmatched/path/123");

    await app.close();
  });
});
