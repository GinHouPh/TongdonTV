import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

export interface PostgresClientOptions {
  connectionString: string;
  queryTimeoutMs?: number | undefined;
  maxPoolSize?: number | undefined;
}

export interface PostgresClient {
  pool: Pool;
  db: NodePgDatabase;
  checkHealth: () => Promise<boolean>;
  close: () => Promise<void>;
}

/** Creates a Drizzle + pg Pool client with bounded query timeouts and safe health checks. */
export function createPostgresClient(options: PostgresClientOptions): PostgresClient {
  const queryTimeoutMs = options.queryTimeoutMs ?? 5000;
  const pool = new Pool({
    connectionString: options.connectionString,
    max: options.maxPoolSize ?? 10,
    connectionTimeoutMillis: queryTimeoutMs,
    query_timeout: queryTimeoutMs,
    statement_timeout: queryTimeoutMs,
  });

  // Prevent unhandled error events from idle pool clients crashing the process.
  pool.on("error", () => {});

  const db = drizzle(pool);

  async function checkHealth(): Promise<boolean> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeoutPromise = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error("PostgreSQL health check timeout")), queryTimeoutMs);
      });
      const queryPromise = pool.query("SELECT 1");
      queryPromise.catch(() => {});
      await Promise.race([queryPromise, timeoutPromise]);
      return true;
    } catch {
      return false;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  async function close(): Promise<void> {
    await pool.end();
  }

  return { pool, db, checkHealth, close };
}
