import crypto from "node:crypto";
import type { Pool } from "pg";

export interface MediaAssetRecord {
  id: string;
  titleId: string;
  kind: string;
  storageKey: string;
  processingStatus: string;
  checksum: string | null;
  durationSeconds: number | null;
  createdAt?: string;
}

export interface MediaJobRecord {
  id: string;
  assetId: string;
  titleId: string;
  titleName: string | null;
  kind: string;
  storageKey: string;
  status: string;
  attempts: number;
  errorSummary: string | null;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface CreateMediaAssetInput {
  titleId: string;
  kind: string;
  storageKey: string;
  checksum: string;
  idempotencyKey?: string | undefined;
}

export interface MediaAuditInput {
  actorUserId: string | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string | null;
  correlationId: string;
  outcome: "success" | "denied" | "failure";
  metadataRedacted: Record<string, unknown>;
}

export interface MediaRepository {
  titleExists(titleId: string): Promise<boolean>;
  getUserRoles(userId: string): Promise<string[]>;
  createMediaAssetAndJob(input: CreateMediaAssetInput): Promise<{
    asset: MediaAssetRecord;
    jobId: string | null;
  }>;
  getAssetById(assetId: string): Promise<MediaAssetRecord | null>;
  listTitleAssets(titleId: string): Promise<MediaAssetRecord[]>;
  listMediaJobs(params: {
    status?: string | undefined;
    page: number;
    limit: number;
  }): Promise<{
    data: MediaJobRecord[];
    pagination: { total: number; page: number; limit: number; pages: number };
  }>;
  retryMediaJob(
    jobId: string,
  ): Promise<{ job: MediaJobRecord | null; conflict: boolean }>;
  insertAuditEvent(input: MediaAuditInput): Promise<void>;
}

export class InMemoryMediaRepository implements MediaRepository {
  private readonly knownTitleIds: Set<string>;
  private readonly rolesByUserId: Map<string, string[]>;
  private readonly assets = new Map<string, MediaAssetRecord>();
  private readonly jobs = new Map<string, MediaJobRecord>();
  readonly auditEvents: MediaAuditInput[] = [];

  constructor(options: {
    titleIds?: string[];
    rolesByUserId?: Map<string, string[]>;
  } = {}) {
    this.knownTitleIds = new Set(options.titleIds ?? []);
    this.rolesByUserId = options.rolesByUserId ?? new Map();
  }

  addKnownTitle(titleId: string): void {
    this.knownTitleIds.add(titleId);
  }

  async titleExists(titleId: string): Promise<boolean> {
    return this.knownTitleIds.has(titleId);
  }

  async getUserRoles(userId: string): Promise<string[]> {
    return this.rolesByUserId.get(userId) ?? [];
  }

  async createMediaAssetAndJob(input: CreateMediaAssetInput): Promise<{
    asset: MediaAssetRecord;
    jobId: string | null;
  }> {
    const id = crypto.randomUUID();
    const asset: MediaAssetRecord = {
      id,
      titleId: input.titleId,
      kind: input.kind,
      storageKey: input.storageKey,
      processingStatus: "uploaded",
      checksum: input.checksum,
      durationSeconds: null,
    };
    this.assets.set(id, asset);
    let jobId: string | null = null;
    if (input.kind === "video_source") {
      jobId = crypto.randomUUID();
      this.jobs.set(jobId, {
        id: jobId,
        assetId: id,
        titleId: input.titleId,
        titleName: null,
        kind: input.kind,
        storageKey: input.storageKey,
        status: "queued",
        attempts: 0,
        errorSummary: null,
        startedAt: null,
        finishedAt: null,
      });
    }
    return { asset, jobId };
  }

  markJobFailedForTest(jobId: string, errorSummary: string): void {
    const existing = this.jobs.get(jobId);
    if (existing) {
      this.jobs.set(jobId, { ...existing, status: "failed", errorSummary });
    }
  }

  async getAssetById(assetId: string): Promise<MediaAssetRecord | null> {
    return this.assets.get(assetId) ?? null;
  }

  async listTitleAssets(titleId: string): Promise<MediaAssetRecord[]> {
    return Array.from(this.assets.values())
      .filter((a) => a.titleId === titleId)
      .map((a) => ({ ...a, createdAt: a.createdAt ?? new Date().toISOString() }));
  }

  async listMediaJobs(params: {
    status?: string | undefined;
    page: number;
    limit: number;
  }) {
    const filtered = Array.from(this.jobs.values()).filter((job) =>
      params.status ? job.status === params.status : true,
    );
    const total = filtered.length;
    const offset = (params.page - 1) * params.limit;
    return {
      data: filtered.slice(offset, offset + params.limit),
      pagination: {
        total,
        page: params.page,
        limit: params.limit,
        pages: total === 0 ? 0 : Math.ceil(total / params.limit),
      },
    };
  }

  async retryMediaJob(jobId: string) {
    const existing = this.jobs.get(jobId);
    if (!existing) return { job: null, conflict: false };
    if (existing.status === "completed" || existing.status === "processing") {
      return { job: existing, conflict: true };
    }
    const updated: MediaJobRecord = {
      ...existing,
      status: "queued",
      attempts: existing.attempts + 1,
      errorSummary: null,
      startedAt: null,
      finishedAt: null,
    };
    this.jobs.set(jobId, updated);
    return { job: updated, conflict: false };
  }

  async insertAuditEvent(input: MediaAuditInput): Promise<void> {
    this.auditEvents.push(input);
  }
}

export function createPostgresMediaRepository(pool: Pool): MediaRepository {
  return {
    async titleExists(titleId) {
      const res = await pool.query<{ exists: boolean }>(
        `SELECT EXISTS(SELECT 1 FROM titles WHERE id = $1) AS exists`,
        [titleId],
      );
      return Boolean(res.rows[0]?.exists);
    },

    async getUserRoles(userId) {
      const res = await pool.query<{ slug: string }>(
        `
        SELECT r.slug
        FROM user_roles ur
        INNER JOIN roles r ON r.id = ur.role_id
        WHERE ur.user_id = $1
        `,
        [userId],
      );
      return res.rows.map((r) => r.slug);
    },

    async createMediaAssetAndJob(input) {
      const assetRes = await pool.query<{
        id: string;
        title_id: string;
        kind: string;
        storage_key: string;
        processing_status: string;
        checksum: string | null;
        duration_seconds: number | null;
      }>(
        `
        INSERT INTO media_assets (title_id, kind, storage_key, processing_status, checksum)
        VALUES ($1, $2, $3, 'uploaded', $4)
        RETURNING id, title_id, kind, storage_key, processing_status, checksum, duration_seconds
        `,
        [input.titleId, input.kind, input.storageKey, input.checksum],
      );
      const row = assetRes.rows[0]!;
      let jobId: string | null = null;
      if (input.kind === "video_source" && input.idempotencyKey) {
        const jobRes = await pool.query<{ id: string }>(
          `
          INSERT INTO transcode_jobs (asset_id, idempotency_key, status, attempts)
          VALUES ($1, $2, 'queued', 0)
          RETURNING id
          `,
          [row.id, input.idempotencyKey],
        );
        jobId = jobRes.rows[0]?.id ?? null;
      }

      return {
        asset: {
          id: row.id,
          titleId: row.title_id,
          kind: row.kind,
          storageKey: row.storage_key,
          processingStatus: row.processing_status,
          checksum: row.checksum,
          durationSeconds: row.duration_seconds,
        },
        jobId,
      };
    },

    async getAssetById(assetId) {
      const res = await pool.query<{
        id: string;
        title_id: string;
        kind: string;
        storage_key: string;
        processing_status: string;
        checksum: string | null;
        duration_seconds: number | null;
      }>(
        `SELECT id, title_id, kind, storage_key, processing_status, checksum, duration_seconds FROM media_assets WHERE id = $1 LIMIT 1`,
        [assetId],
      );
      const row = res.rows[0];
      if (!row) return null;
      return {
        id: row.id,
        titleId: row.title_id,
        kind: row.kind,
        storageKey: row.storage_key,
        processingStatus: row.processing_status,
        checksum: row.checksum,
        durationSeconds: row.duration_seconds,
      };
    },

    async listMediaJobs(params) {
      const conds: string[] = [];
      const args: unknown[] = [];
      if (params.status) {
        args.push(params.status);
        conds.push(`tj.status = $${args.length}`);
      }
      const whereClause = conds.length > 0 ? `WHERE ${conds.join(" AND ")}` : "";
      const countRes = await pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM transcode_jobs tj ${whereClause}`,
        args,
      );
      const total = Number(countRes.rows[0]?.count ?? "0");
      const offset = (params.page - 1) * params.limit;
      const rowsRes = await pool.query<{
        id: string;
        asset_id: string;
        title_id: string;
        title_name: string | null;
        kind: string;
        storage_key: string;
        status: string;
        attempts: number;
        error_summary: string | null;
        started_at: Date | null;
        finished_at: Date | null;
      }>(
        `
        SELECT tj.id, tj.asset_id, ma.title_id, t.title AS title_name, ma.kind, ma.storage_key,
               tj.status, tj.attempts, tj.error_summary, tj.started_at, tj.finished_at
        FROM transcode_jobs tj
        INNER JOIN media_assets ma ON ma.id = tj.asset_id
        LEFT JOIN titles t ON t.id = ma.title_id
        ${whereClause}
        ORDER BY COALESCE(tj.finished_at, tj.started_at, ma.created_at) DESC
        LIMIT $${args.length + 1} OFFSET $${args.length + 2}
        `,
        [...args, params.limit, offset],
      );
      return {
        data: rowsRes.rows.map((r) => ({
          id: r.id,
          assetId: r.asset_id,
          titleId: r.title_id,
          titleName: r.title_name,
          kind: r.kind,
          storageKey: r.storage_key,
          status: r.status,
          attempts: r.attempts,
          errorSummary: r.error_summary,
          startedAt: r.started_at ? r.started_at.toISOString() : null,
          finishedAt: r.finished_at ? r.finished_at.toISOString() : null,
        })),
        pagination: {
          total,
          page: params.page,
          limit: params.limit,
          pages: total === 0 ? 0 : Math.ceil(total / params.limit),
        },
      };
    },

    async retryMediaJob(jobId) {
      const existingRes = await pool.query<{ status: string }>(
        `SELECT status FROM transcode_jobs WHERE id = $1 LIMIT 1`,
        [jobId],
      );
      const current = existingRes.rows[0];
      if (!current) return { job: null, conflict: false };
      if (current.status === "completed" || current.status === "processing") {
        return { job: null, conflict: true };
      }
      const res = await pool.query<{
        id: string;
        asset_id: string;
        title_id: string;
        title_name: string | null;
        kind: string;
        storage_key: string;
        status: string;
        attempts: number;
        error_summary: string | null;
        started_at: Date | null;
        finished_at: Date | null;
      }>(
        `
        WITH updated AS (
          UPDATE transcode_jobs
          SET status = 'queued',
              attempts = attempts + 1,
              error_summary = NULL,
              started_at = NULL,
              finished_at = NULL
          WHERE id = $1
          RETURNING id, asset_id, status, attempts, error_summary, started_at, finished_at
        )
        SELECT u.id, u.asset_id, ma.title_id, t.title AS title_name, ma.kind, ma.storage_key,
               u.status, u.attempts, u.error_summary, u.started_at, u.finished_at
        FROM updated u
        INNER JOIN media_assets ma ON ma.id = u.asset_id
        LEFT JOIN titles t ON t.id = ma.title_id
        `,
        [jobId],
      );
      const r = res.rows[0];
      if (!r) return { job: null, conflict: false };
      await pool.query(
        `UPDATE media_assets SET processing_status = 'uploaded', updated_at = now() WHERE id = $1`,
        [r.asset_id],
      );
      return {
        job: {
          id: r.id,
          assetId: r.asset_id,
          titleId: r.title_id,
          titleName: r.title_name,
          kind: r.kind,
          storageKey: r.storage_key,
          status: r.status,
          attempts: r.attempts,
          errorSummary: r.error_summary,
          startedAt: r.started_at ? r.started_at.toISOString() : null,
          finishedAt: r.finished_at ? r.finished_at.toISOString() : null,
        },
        conflict: false,
      };
    },

    async insertAuditEvent(input) {
      await pool.query(
        `
        INSERT INTO audit_events (
          actor_user_id, actor_role, action, target_type, target_id, correlation_id, outcome, metadata_redacted
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
        `,
        [
          input.actorUserId,
          input.actorRole,
          input.action,
          input.targetType,
          input.targetId,
          input.correlationId,
          input.outcome,
          JSON.stringify(input.metadataRedacted),
        ],
      );
    },

    async listTitleAssets(titleId) {
      const res = await pool.query<{
        id: string;
        title_id: string;
        kind: string;
        storage_key: string;
        processing_status: string;
        checksum: string | null;
        duration_seconds: number | null;
        created_at: Date;
      }>(
        `SELECT id, title_id, kind, storage_key, processing_status, checksum, duration_seconds, created_at
         FROM media_assets
         WHERE title_id = $1
         ORDER BY created_at DESC`,
        [titleId],
      );
      return res.rows.map((r) => ({
        id: r.id,
        titleId: r.title_id,
        kind: r.kind,
        storageKey: r.storage_key,
        processingStatus: r.processing_status,
        checksum: r.checksum,
        durationSeconds: r.duration_seconds,
        createdAt: r.created_at.toISOString(),
      }));
    },
  };
}
