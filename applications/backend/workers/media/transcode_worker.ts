import crypto from "node:crypto";
import { createRedactedLogger, type PostgresClient, type RedisClient } from "@tongdontv/services/core";
import { z } from "zod";
import type { FfmpegPackagerAdapter } from "./packager.js";

export * from "./packager.js";

export const TranscodeJobPayloadSchema = z.object({
  assetId: z.string().min(1),
  titleId: z.string().min(1),
  sourceKey: z.string().min(1),
  idempotencyKey: z.string().min(1),
});

export type TranscodeJobPayload = z.infer<typeof TranscodeJobPayloadSchema>;

export interface WorkerAssetRecord {
  id: string;
  titleId: string;
  kind: string;
  storageKey: string;
  processingStatus: string;
  durationSeconds: number | null;
}

export interface WorkerTranscodeJobRecord {
  id: string;
  assetId: string;
  idempotencyKey: string;
  status: "queued" | "running" | "completed" | "failed";
  attempts: number;
  errorSummary: string | null;
}

export interface TranscodeRepository {
  claimOrGetJob(payload: TranscodeJobPayload): Promise<{
    job: WorkerTranscodeJobRecord;
    alreadyCompleted: boolean;
  }>;
  markCompleted(input: {
    jobId: string;
    assetId: string;
    durationSeconds: number;
    outputStorageKey: string;
  }): Promise<void>;
  markFailed(input: { jobId: string; assetId: string; errorSummary: string }): Promise<void>;
}

export class InMemoryTranscodeRepository implements TranscodeRepository {
  private readonly assets = new Map<string, WorkerAssetRecord>();
  private readonly jobsByIdempotency = new Map<string, WorkerTranscodeJobRecord>();

  constructor(initialAssets: WorkerAssetRecord[] = []) {
    for (const asset of initialAssets) {
      this.assets.set(asset.id, { ...asset });
    }
  }

  getAsset(id: string): WorkerAssetRecord | undefined {
    return this.assets.get(id);
  }

  async claimOrGetJob(payload: TranscodeJobPayload): Promise<{
    job: WorkerTranscodeJobRecord;
    alreadyCompleted: boolean;
  }> {
    const existing = this.jobsByIdempotency.get(payload.idempotencyKey);
    if (existing) {
      if (existing.status === "completed") {
        return { job: existing, alreadyCompleted: true };
      }
      existing.attempts += 1;
      existing.status = "running";
      return { job: existing, alreadyCompleted: false };
    }

    const created: WorkerTranscodeJobRecord = {
      id: crypto.randomUUID(),
      assetId: payload.assetId,
      idempotencyKey: payload.idempotencyKey,
      status: "running",
      attempts: 1,
      errorSummary: null,
    };
    this.jobsByIdempotency.set(payload.idempotencyKey, created);
    return { job: created, alreadyCompleted: false };
  }

  async markCompleted(input: {
    jobId: string;
    assetId: string;
    durationSeconds: number;
    outputStorageKey: string;
  }): Promise<void> {
    for (const job of this.jobsByIdempotency.values()) {
      if (job.id === input.jobId) {
        job.status = "completed";
        job.errorSummary = null;
      }
    }
    const asset = this.assets.get(input.assetId);
    if (asset) {
      asset.processingStatus = "ready";
      asset.durationSeconds = input.durationSeconds;
      asset.storageKey = input.outputStorageKey;
    }
  }

  async markFailed(input: { jobId: string; assetId: string; errorSummary: string }): Promise<void> {
    for (const job of this.jobsByIdempotency.values()) {
      if (job.id === input.jobId) {
        job.status = "failed";
        job.errorSummary = input.errorSummary;
      }
    }
    const asset = this.assets.get(input.assetId);
    if (asset) {
      asset.processingStatus = "failed";
    }
  }
}

export class PostgresTranscodeRepository implements TranscodeRepository {
  constructor(private readonly pg: PostgresClient) {}

  async claimOrGetJob(payload: TranscodeJobPayload): Promise<{
    job: WorkerTranscodeJobRecord;
    alreadyCompleted: boolean;
  }> {
    const upsert = await this.pg.pool.query<{
      id: string;
      asset_id: string;
      idempotency_key: string;
      status: "queued" | "running" | "completed" | "failed";
      attempts: number;
      error_summary: string | null;
    }>(
      `
      INSERT INTO transcode_jobs (asset_id, idempotency_key, status, attempts, started_at)
      VALUES ($1, $2, 'running', 1, now())
      ON CONFLICT (idempotency_key) DO UPDATE
        SET attempts = CASE
              WHEN transcode_jobs.status = 'completed' THEN transcode_jobs.attempts
              ELSE transcode_jobs.attempts + 1
            END,
            status = CASE
              WHEN transcode_jobs.status = 'completed' THEN transcode_jobs.status
              ELSE 'running'
            END,
            started_at = CASE
              WHEN transcode_jobs.status = 'completed' THEN transcode_jobs.started_at
              ELSE now()
            END
      RETURNING id, asset_id, idempotency_key, status, attempts, error_summary
      `,
      [payload.assetId, payload.idempotencyKey],
    );

    const row = upsert.rows[0]!;
    return {
      job: {
        id: row.id,
        assetId: row.asset_id,
        idempotencyKey: row.idempotency_key,
        status: row.status,
        attempts: row.attempts,
        errorSummary: row.error_summary,
      },
      alreadyCompleted: row.status === "completed",
    };
  }

  async markCompleted(input: {
    jobId: string;
    assetId: string;
    durationSeconds: number;
    outputStorageKey: string;
  }): Promise<void> {
    await this.pg.pool.query(
      `UPDATE transcode_jobs SET status = 'completed', error_summary = NULL, finished_at = now() WHERE id = $1`,
      [input.jobId],
    );
    await this.pg.pool.query(
      `UPDATE media_assets SET processing_status = 'ready', duration_seconds = $2, storage_key = $3, updated_at = now() WHERE id = $1`,
      [input.assetId, input.durationSeconds, input.outputStorageKey],
    );
  }

  async markFailed(input: { jobId: string; assetId: string; errorSummary: string }): Promise<void> {
    await this.pg.pool.query(
      `UPDATE transcode_jobs SET status = 'failed', error_summary = $2, finished_at = now() WHERE id = $1`,
      [input.jobId, input.errorSummary],
    );
    await this.pg.pool.query(
      `UPDATE media_assets SET processing_status = 'failed', updated_at = now() WHERE id = $1`,
      [input.assetId],
    );
  }
}

export interface ProcessTranscodeResult {
  jobId: string;
  status: "completed" | "failed";
  deduplicated: boolean;
  hlsManifestPath?: string;
  dashManifestPath?: string;
}

const logger = createRedactedLogger({ level: process.env.LOG_LEVEL ?? "silent" });

/**
 * Idempotently packages a media asset into HLS + DASH and updates transcode_jobs/media_assets.
 */
export async function processTranscodeJob(
  rawPayload: TranscodeJobPayload,
  deps: { repository: TranscodeRepository; packager: FfmpegPackagerAdapter },
): Promise<ProcessTranscodeResult> {
  const payload = TranscodeJobPayloadSchema.parse(rawPayload);
  const { job, alreadyCompleted } = await deps.repository.claimOrGetJob(payload);
  if (alreadyCompleted) {
    logger.info({ jobId: job.id, assetId: payload.assetId }, "Skipping completed transcode job");
    return {
      jobId: job.id,
      status: "completed",
      deduplicated: true,
    };
  }

  try {
    const packaged = await deps.packager.packageAsset({
      assetId: payload.assetId,
      sourcePathOrKey: payload.sourceKey,
    });
    const outputKey = `packaged/${payload.titleId}/${payload.assetId}/master.m3u8`;
    await deps.repository.markCompleted({
      jobId: job.id,
      assetId: payload.assetId,
      durationSeconds: packaged.durationSeconds,
      outputStorageKey: outputKey,
    });
    return {
      jobId: job.id,
      status: "completed",
      deduplicated: false,
      hlsManifestPath: packaged.hlsManifestPath,
      dashManifestPath: packaged.dashManifestPath,
    };
  } catch (err) {
    const summary = err instanceof Error ? err.message.slice(0, 240) : "Unknown packager error";
    await deps.repository.markFailed({
      jobId: job.id,
      assetId: payload.assetId,
      errorSummary: summary,
    });
    return {
      jobId: job.id,
      status: "failed",
      deduplicated: false,
    };
  }
}

export const MEDIA_TRANSCODE_STREAM = "tongdontv:media:transcode";

/**
 * Redis Streams producer/consumer for durable media packaging jobs.
 */
export class RedisMediaQueueAdapter {
  constructor(private readonly redis: RedisClient) {}

  async enqueue(payload: TranscodeJobPayload): Promise<string | null> {
    const parsed = TranscodeJobPayloadSchema.parse(payload);
    return this.redis.client.xadd(
      MEDIA_TRANSCODE_STREAM,
      "*",
      "payload",
      JSON.stringify(parsed),
    );
  }
}
