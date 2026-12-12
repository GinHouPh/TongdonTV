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
  insertAuditEvent(input: MediaAuditInput): Promise<void>;
}

export class InMemoryMediaRepository implements MediaRepository {
  private readonly knownTitleIds: Set<string>;
  private readonly rolesByUserId: Map<string, string[]>;
  private readonly assets = new Map<string, MediaAssetRecord>();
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
    const jobId = input.kind === "video_source" ? crypto.randomUUID() : null;
    return { asset, jobId };
  }

  async getAssetById(assetId: string): Promise<MediaAssetRecord | null> {
    return this.assets.get(assetId) ?? null;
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
  };
}
