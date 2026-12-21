import { z } from "zod";

export class ConfigValidationError extends Error {
  readonly missingOrInvalidKeys: string[];

  constructor(keys: string[]) {
    super(`Invalid or missing required environment variables: ${keys.join(", ")}`);
    this.name = "ConfigValidationError";
    this.missingOrInvalidKeys = keys;
  }
}

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "staging", "production"]),
  PORT: z.coerce.number().int().min(1).max(65535),
  DATABASE_URL: z
    .string()
    .min(1)
    .refine(
      (val) => val.startsWith("postgresql://") || val.startsWith("postgres://"),
      "Must be a PostgreSQL connection URL",
    ),
  REDIS_URL: z
    .string()
    .min(1)
    .refine(
      (val) => val.startsWith("redis://") || val.startsWith("rediss://"),
      "Must be a Redis connection URL",
    ),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  CORS_ORIGINS: z.string().default("http://localhost:3000,http://localhost:3101"),
  PG_QUERY_TIMEOUT_MS: z.coerce.number().int().min(100).max(30000).default(5000),
  REDIS_COMMAND_TIMEOUT_MS: z.coerce.number().int().min(50).max(10000).default(1000),
});

export interface AppConfig {
  nodeEnv: "development" | "test" | "staging" | "production";
  port: number;
  databaseUrl: string;
  redisUrl: string;
  logLevel: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
  corsOrigins: string[];
  pgQueryTimeoutMs: number;
  redisCommandTimeoutMs: number;
}

/** Validates required boot environment variables without leaking secret values in errors. */
export function loadConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const keys = Array.from(
      new Set(
        parsed.error.issues.map((issue) =>
          issue.path.length > 0 ? String(issue.path[0]) : "UNKNOWN",
        ),
      ),
    );
    throw new ConfigValidationError(keys);
  }

  return {
    nodeEnv: parsed.data.NODE_ENV,
    port: parsed.data.PORT,
    databaseUrl: parsed.data.DATABASE_URL,
    redisUrl: parsed.data.REDIS_URL,
    logLevel: parsed.data.LOG_LEVEL,
    corsOrigins: parsed.data.CORS_ORIGINS.split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0),
    pgQueryTimeoutMs: parsed.data.PG_QUERY_TIMEOUT_MS,
    redisCommandTimeoutMs: parsed.data.REDIS_COMMAND_TIMEOUT_MS,
  };
}
