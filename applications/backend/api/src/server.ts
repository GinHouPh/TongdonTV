import { fileURLToPath } from "node:url";
import { createPostgresClient, createRedisClient } from "@tongdontv/services/core";
import { buildApp } from "./app.js";
import { loadConfig } from "./core/config.js";

/**
 * Loads the monorepo-root `.env` into `process.env` at process start so
 * provider keys such as TMDB_API_KEY / OMDB_API_KEY are available in both
 * `dev` (src/server.ts) and `start` (dist/server.js) runs. Existing shell
 * variables take precedence (same semantics as node --env-file).
 */
function loadRootEnv(): void {
  const envPath = fileURLToPath(new URL("../../../../.env", import.meta.url));
  try {
    process.loadEnvFile(envPath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
  }
}

async function start(): Promise<void> {
  loadRootEnv();
  const config = loadConfig(process.env);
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

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    app.log.info({ signal }, "Shutting down API server");
    try {
      await app.close();
      await Promise.allSettled([pgClient.close(), redisClient.close()]);
    } finally {
      process.exit(0);
    }
  };

  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });

  try {
    await app.listen({ port: config.port, host: "0.0.0.0" });
  } catch (err) {
    app.log.fatal({ err }, "Failed to bind Fastify server");
    await Promise.allSettled([pgClient.close(), redisClient.close()]);
    process.exit(1);
  }
}

void start();
