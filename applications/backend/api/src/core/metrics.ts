import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from "prom-client";

export interface CoreMetrics {
  registry: Registry;
  httpRequestsTotal: Counter<"method" | "route" | "status_code">;
  httpRequestDurationSeconds: Histogram<"method" | "route" | "status_code">;
  playbackAuthorizeTotal: Counter<"outcome">;
  ffmpegQueueDepth: Gauge;
  ffmpegQueueFailuresTotal: Counter;
  redisFallbackTotal: Counter;
}

/** Creates an isolated Prometheus metrics registry with TongdonTV baseline counters/histograms. */
export function createCoreMetrics(): CoreMetrics {
  const registry = new Registry();
  collectDefaultMetrics({ register: registry });

  const httpRequestsTotal = new Counter({
    name: "http_requests_total",
    help: "Total HTTP requests processed by the Fastify API",
    labelNames: ["method", "route", "status_code"] as const,
    registers: [registry],
  });

  const httpRequestDurationSeconds = new Histogram({
    name: "http_request_duration_seconds",
    help: "HTTP request duration in seconds",
    labelNames: ["method", "route", "status_code"] as const,
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [registry],
  });

  const playbackAuthorizeTotal = new Counter({
    name: "playback_authorize_total",
    help: "Total playback authorization decisions by outcome",
    labelNames: ["outcome"] as const,
    registers: [registry],
  });
  playbackAuthorizeTotal.inc({ outcome: "allow" }, 0);
  playbackAuthorizeTotal.inc({ outcome: "deny" }, 0);

  const ffmpegQueueDepth = new Gauge({
    name: "ffmpeg_queue_depth",
    help: "Current pending FFmpeg transcoding job depth",
    registers: [registry],
  });

  const ffmpegQueueFailuresTotal = new Counter({
    name: "ffmpeg_queue_failures_total",
    help: "Total FFmpeg worker job failures",
    registers: [registry],
  });

  const redisFallbackTotal = new Counter({
    name: "redis_fallback_total",
    help: "Total times Redis unavailability triggered PostgreSQL fallback",
    registers: [registry],
  });

  return {
    registry,
    httpRequestsTotal,
    httpRequestDurationSeconds,
    playbackAuthorizeTotal,
    ffmpegQueueDepth,
    ffmpegQueueFailuresTotal,
    redisFallbackTotal,
  };
}
