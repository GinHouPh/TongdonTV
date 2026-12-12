import { Redis } from "ioredis";

export interface RedisClientOptions {
  url: string;
  commandTimeoutMs?: number | undefined;
}

export interface RedisClient {
  client: Redis;
  checkHealth: () => Promise<boolean>;
  close: () => Promise<void>;
}

/** Creates an ioredis client with bounded command timeouts and non-blocking health checks. */
export function createRedisClient(options: RedisClientOptions): RedisClient {
  const commandTimeoutMs = options.commandTimeoutMs ?? 1000;
  const client = new Redis(options.url, {
    commandTimeout: commandTimeoutMs,
    connectTimeout: commandTimeoutMs,
    maxRetriesPerRequest: 1,
    enableReadyCheck: true,
    lazyConnect: true,
    retryStrategy: (times: number) => Math.min(times * 100, 2000),
  });

  // Prevent unhandled error events on transient Redis outages.
  client.on("error", () => {});

  async function checkHealth(): Promise<boolean> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeoutPromise = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error("Redis health check timeout")), commandTimeoutMs);
      });
      const probe = (async () => {
        if (client.status === "wait") {
          await client.connect();
        }
        const pong = await client.ping();
        return pong === "PONG";
      })();
      probe.catch(() => {});
      return await Promise.race([probe, timeoutPromise]);
    } catch {
      return false;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  async function close(): Promise<void> {
    if (client.status === "ready") {
      try {
        await client.quit();
        return;
      } catch {
        // Fallback to immediate socket disconnect if quit fails.
      }
    }
    client.disconnect();
  }

  return { client, checkHealth, close };
}
