import crypto from "node:crypto";
import { createRedactedLogger, type PostgresClient } from "@tongdontv/services/core";
import { z } from "zod";

/**
 * WF-001 scheduled publish & rights-expiry sweep (CR-034 / TASK-103).
 *
 * - `scheduled` titles whose `publish_at <= now` promote to `published` only
 *   when the server-side publish blockers still pass at fire time
 *   (ready `video_source`, primary artwork, >=1 active allowed territory
 *   right); otherwise they stay `scheduled` and a `publish_blocked` audit
 *   event is written (DR-004).
 * - `published` titles with no currently-active allowed territory right
 *   (all rights expired/not-yet-valid/disallowed) unpublish to `draft`,
 *   the code's existing unpublished-equivalent (no `unpublished` enum yet).
 * - All transitions are conditional (`WHERE editorial_status = expected`),
 *   version-bumped, and idempotent: raced or re-run sweeps are no-ops.
 */

export type PublishSchedulerStatus =
  | "draft"
  | "review"
  | "approved"
  | "scheduled"
  | "published"
  | "archived";

export interface PublishScheduleTitleRecord {
  id: string;
  slug: string;
  editorialStatus: PublishSchedulerStatus;
  publishAt: Date | null;
  version: number;
}

export interface PublishSchedulerAssetRecord {
  id: string;
  titleId: string;
  kind: string;
  processingStatus: string;
}

export interface PublishSchedulerTerritoryRightRecord {
  id: string;
  titleId: string;
  countryCode: string;
  accessType: string;
  validFrom: Date;
  validUntil: Date | null;
  isAllowed: boolean;
}

export interface PublishSchedulerAuditEvent {
  /** Null for system rows: audit_events.actor_user_id is a nullable FK. */
  actorUserId: string | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  correlationId: string;
  outcome: "success" | "denied";
  metadataRedacted: Record<string, unknown>;
}

export type PublishBlockerCode =
  | "MISSING_READY_VIDEO_SOURCE"
  | "MISSING_PRIMARY_ARTWORK"
  | "MISSING_TERRITORY_RIGHT";

/** Mirrors `evaluatePublishBlockers` in services/content/editorial.ts. */
export function evaluatePublishBlockers(input: {
  assets: readonly PublishSchedulerAssetRecord[];
  territoryRights: readonly PublishSchedulerTerritoryRightRecord[];
  now?: Date;
}): PublishBlockerCode[] {
  const now = input.now ?? new Date();
  const blockers: PublishBlockerCode[] = [];

  const hasReadyVideo = input.assets.some(
    (asset) => asset.kind === "video_source" && asset.processingStatus === "ready",
  );
  if (!hasReadyVideo) blockers.push("MISSING_READY_VIDEO_SOURCE");

  const hasArtwork = input.assets.some(
    (asset) =>
      (asset.kind === "poster" || asset.kind === "backdrop") &&
      (asset.processingStatus === "uploaded" || asset.processingStatus === "ready"),
  );
  if (!hasArtwork) blockers.push("MISSING_PRIMARY_ARTWORK");

  if (!hasActiveTerritoryRight(input.territoryRights, now)) {
    blockers.push("MISSING_TERRITORY_RIGHT");
  }

  return blockers;
}

export function hasActiveTerritoryRight(
  rights: readonly PublishSchedulerTerritoryRightRecord[],
  now: Date,
): boolean {
  return rights.some(
    (right) =>
      right.isAllowed &&
      right.validFrom.getTime() <= now.getTime() &&
      (right.validUntil === null || right.validUntil.getTime() > now.getTime()),
  );
}

export interface PublishScheduleRepository {
  listDueScheduled(now: Date, limit: number): Promise<PublishScheduleTitleRecord[]>;
  listPublishedAtRisk(now: Date, limit: number): Promise<PublishScheduleTitleRecord[]>;
  getTitleAssets(titleId: string): Promise<PublishSchedulerAssetRecord[]>;
  getTitleRights(titleId: string): Promise<PublishSchedulerTerritoryRightRecord[]>;
  /**
   * Conditional status update: applies only when the title is still in
   * `expectedStatus`. Returns true when the transition was applied.
   */
  transitionTitleIfStatus(input: {
    id: string;
    expectedStatus: PublishSchedulerStatus;
    targetStatus: PublishSchedulerStatus;
  }): Promise<boolean>;
  insertAuditEvent(event: PublishSchedulerAuditEvent): Promise<void>;
}

export class InMemoryPublishScheduleRepository implements PublishScheduleRepository {
  private readonly titles = new Map<string, PublishScheduleTitleRecord>();
  private readonly assetsByTitle = new Map<string, PublishSchedulerAssetRecord[]>();
  private readonly rightsByTitle = new Map<string, PublishSchedulerTerritoryRightRecord[]>();
  readonly auditEvents: PublishSchedulerAuditEvent[] = [];

  constructor(input: {
    titles?: PublishScheduleTitleRecord[];
    assets?: PublishSchedulerAssetRecord[];
    territoryRights?: PublishSchedulerTerritoryRightRecord[];
  } = {}) {
    for (const title of input.titles ?? []) this.titles.set(title.id, { ...title });
    for (const asset of input.assets ?? []) {
      const list = this.assetsByTitle.get(asset.titleId) ?? [];
      list.push({ ...asset });
      this.assetsByTitle.set(asset.titleId, list);
    }
    for (const right of input.territoryRights ?? []) {
      const list = this.rightsByTitle.get(right.titleId) ?? [];
      list.push({ ...right });
      this.rightsByTitle.set(right.titleId, list);
    }
  }

  getTitle(id: string): PublishScheduleTitleRecord | undefined {
    const title = this.titles.get(id);
    return title ? { ...title } : undefined;
  }

  /** Test helper: mutate status without a version bump (simulates a manual edit). */
  forceStatus(id: string, status: PublishSchedulerStatus): void {
    const title = this.titles.get(id);
    if (title) title.editorialStatus = status;
  }

  async listDueScheduled(now: Date, limit: number): Promise<PublishScheduleTitleRecord[]> {
    return [...this.titles.values()]
      .filter(
        (t) =>
          t.editorialStatus === "scheduled" &&
          t.publishAt !== null &&
          t.publishAt.getTime() <= now.getTime(),
      )
      .slice(0, limit)
      .map((t) => ({ ...t }));
  }

  async listPublishedAtRisk(now: Date, limit: number): Promise<PublishScheduleTitleRecord[]> {
    void now;
    return [...this.titles.values()]
      .filter((t) => t.editorialStatus === "published")
      .slice(0, limit)
      .map((t) => ({ ...t }));
  }

  async getTitleAssets(titleId: string): Promise<PublishSchedulerAssetRecord[]> {
    return (this.assetsByTitle.get(titleId) ?? []).map((a) => ({ ...a }));
  }

  async getTitleRights(
    titleId: string,
  ): Promise<PublishSchedulerTerritoryRightRecord[]> {
    return (this.rightsByTitle.get(titleId) ?? []).map((r) => ({ ...r }));
  }

  async transitionTitleIfStatus(input: {
    id: string;
    expectedStatus: PublishSchedulerStatus;
    targetStatus: PublishSchedulerStatus;
  }): Promise<boolean> {
    const title = this.titles.get(input.id);
    if (!title || title.editorialStatus !== input.expectedStatus) return false;
    title.editorialStatus = input.targetStatus;
    title.version += 1;
    return true;
  }

  async insertAuditEvent(event: PublishSchedulerAuditEvent): Promise<void> {
    this.auditEvents.push({ ...event, metadataRedacted: { ...event.metadataRedacted } });
  }
}

interface TitleRow {
  id: string;
  slug: string;
  editorial_status: PublishSchedulerStatus;
  publish_at: Date | null;
  version: number;
}

interface AssetRow {
  id: string;
  title_id: string;
  kind: string;
  processing_status: string;
}

interface RightRow {
  id: string;
  title_id: string;
  country_code: string;
  access_type: string;
  valid_from: Date;
  valid_until: Date | null;
  is_allowed: boolean;
}

export class PostgresPublishScheduleRepository implements PublishScheduleRepository {
  constructor(private readonly pg: PostgresClient) {}

  async listDueScheduled(now: Date, limit: number): Promise<PublishScheduleTitleRecord[]> {
    const res = await this.pg.pool.query<TitleRow>(
      `SELECT id, slug, editorial_status, publish_at, version
       FROM titles
       WHERE editorial_status = 'scheduled' AND publish_at IS NOT NULL AND publish_at <= $1
       ORDER BY publish_at ASC
       LIMIT $2`,
      [now, limit],
    );
    return res.rows.map(mapTitleRow);
  }

  async listPublishedAtRisk(
    now: Date,
    limit: number,
  ): Promise<PublishScheduleTitleRecord[]> {
    // Published titles with no currently-active allowed right: every right is
    // expired, not yet valid, or disallowed (titles with zero rights included).
    const res = await this.pg.pool.query<TitleRow>(
      `SELECT t.id, t.slug, t.editorial_status, t.publish_at, t.version
       FROM titles t
       WHERE t.editorial_status = 'published'
         AND NOT EXISTS (
           SELECT 1 FROM territory_rights r
           WHERE r.title_id = t.id
             AND r.is_allowed = TRUE
             AND r.valid_from <= $1
             AND (r.valid_until IS NULL OR r.valid_until > $1)
         )
       ORDER BY t.updated_at ASC
       LIMIT $2`,
      [now, limit],
    );
    return res.rows.map(mapTitleRow);
  }

  async getTitleAssets(titleId: string): Promise<PublishSchedulerAssetRecord[]> {
    const res = await this.pg.pool.query<AssetRow>(
      `SELECT id, title_id, kind, processing_status FROM media_assets WHERE title_id = $1`,
      [titleId],
    );
    return res.rows.map((row: AssetRow) => ({
      id: row.id,
      titleId: row.title_id,
      kind: row.kind,
      processingStatus: row.processing_status,
    }));
  }

  async getTitleRights(
    titleId: string,
  ): Promise<PublishSchedulerTerritoryRightRecord[]> {
    const res = await this.pg.pool.query<RightRow>(
      `SELECT id, title_id, country_code, access_type, valid_from, valid_until, is_allowed
       FROM territory_rights WHERE title_id = $1`,
      [titleId],
    );
    return res.rows.map(mapRightRow);
  }

  async transitionTitleIfStatus(input: {
    id: string;
    expectedStatus: PublishSchedulerStatus;
    targetStatus: PublishSchedulerStatus;
  }): Promise<boolean> {
    const res = await this.pg.pool.query(
      `UPDATE titles
       SET editorial_status = $3, version = version + 1, updated_at = now()
       WHERE id = $1 AND editorial_status = $2`,
      [input.id, input.expectedStatus, input.targetStatus],
    );
    return (res.rowCount ?? 0) > 0;
  }

  async insertAuditEvent(event: PublishSchedulerAuditEvent): Promise<void> {
    await this.pg.pool.query(
      `INSERT INTO audit_events
         (actor_user_id, actor_role, action, target_type, target_id, correlation_id, outcome, metadata_redacted)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        event.actorUserId,
        event.actorRole,
        event.action,
        event.targetType,
        event.targetId,
        event.correlationId,
        event.outcome,
        JSON.stringify(event.metadataRedacted),
      ],
    );
  }
}

function mapTitleRow(row: TitleRow): PublishScheduleTitleRecord {
  return {
    id: row.id,
    slug: row.slug,
    editorialStatus: row.editorial_status,
    publishAt: row.publish_at,
    version: row.version,
  };
}

function mapRightRow(row: RightRow): PublishSchedulerTerritoryRightRecord {
  return {
    id: row.id,
    titleId: row.title_id,
    countryCode: row.country_code,
    accessType: row.access_type,
    validFrom: row.valid_from,
    validUntil: row.valid_until,
    isAllowed: row.is_allowed,
  };
}

export interface PublishSweepResult {
  promoted: number;
  unpublished: number;
  blocked: number;
  raced: number;
}

const logger = createRedactedLogger({ level: process.env.LOG_LEVEL ?? "silent" });

function systemAudit(input: {
  titleId: string;
  outcome: "success" | "denied";
  metadataRedacted: Record<string, unknown>;
}): PublishSchedulerAuditEvent {
  return {
    actorUserId: null,
    actorRole: "system",
    action: "cms.title.transition",
    targetType: "title",
    targetId: input.titleId,
    correlationId: crypto.randomUUID(),
    outcome: input.outcome,
    metadataRedacted: input.metadataRedacted,
  };
}

/**
 * One WF-001 sweep: promote due scheduled titles (blocker re-check at fire
 * time) and unpublish published titles whose rights have all expired.
 * Idempotent and race-safe via conditional updates.
 */
export async function runPublishSweep(input: {
  repository: PublishScheduleRepository;
  now?: Date;
  batchLimit?: number;
}): Promise<PublishSweepResult> {
  const now = input.now ?? new Date();
  const limit = input.batchLimit ?? 100;
  const result: PublishSweepResult = { promoted: 0, unpublished: 0, blocked: 0, raced: 0 };

  const due = await input.repository.listDueScheduled(now, limit);
  for (const title of due) {
    const [assets, rights] = await Promise.all([
      input.repository.getTitleAssets(title.id),
      input.repository.getTitleRights(title.id),
    ]);
    const blockers = evaluatePublishBlockers({ assets, territoryRights: rights, now });
    if (blockers.length > 0) {
      await input.repository.insertAuditEvent(
        systemAudit({
          titleId: title.id,
          outcome: "denied",
          metadataRedacted: {
            fromStatus: "scheduled",
            toStatus: "published",
            reason: "publish_blocked",
            blockers,
          },
        }),
      );
      result.blocked += 1;
      continue;
    }
    const applied = await input.repository.transitionTitleIfStatus({
      id: title.id,
      expectedStatus: "scheduled",
      targetStatus: "published",
    });
    if (!applied) {
      result.raced += 1;
      continue;
    }
    await input.repository.insertAuditEvent(
      systemAudit({
        titleId: title.id,
        outcome: "success",
        metadataRedacted: {
          fromStatus: "scheduled",
          toStatus: "published",
          reason: "scheduled_publish",
        },
      }),
    );
    result.promoted += 1;
  }

  const atRisk = await input.repository.listPublishedAtRisk(now, limit);
  for (const title of atRisk) {
    // Re-check in-process: the repository pre-filters, but the in-memory repo
    // and any future implementation must honor the same invariant here.
    const rights = await input.repository.getTitleRights(title.id);
    if (hasActiveTerritoryRight(rights, now)) continue;
    const applied = await input.repository.transitionTitleIfStatus({
      id: title.id,
      expectedStatus: "published",
      targetStatus: "draft",
    });
    if (!applied) {
      result.raced += 1;
      continue;
    }
    await input.repository.insertAuditEvent(
      systemAudit({
        titleId: title.id,
        outcome: "success",
        metadataRedacted: {
          fromStatus: "published",
          toStatus: "draft",
          reason: "rights_expired",
        },
      }),
    );
    result.unpublished += 1;
  }

  logger.info({ ...result }, "WF-001 publish sweep completed");
  return result;
}

export const PublishSchedulerConfigSchema = z.object({
  intervalMs: z.coerce.number().int().min(1000).max(3_600_000).default(60_000),
  batchLimit: z.coerce.number().int().min(1).max(1000).default(100),
});

export type PublishSchedulerConfig = z.infer<typeof PublishSchedulerConfigSchema>;

/**
 * Starts the periodic sweep loop. Returns a stop handle; each tick is
 * isolated so one failing sweep never kills the scheduler.
 */
export function startPublishScheduler(input: {
  repository: PublishScheduleRepository;
  config?: Partial<PublishSchedulerConfig>;
  now?: () => Date;
}): { stop: () => void; tick: () => Promise<PublishSweepResult> } {
  const config = PublishSchedulerConfigSchema.parse(input.config ?? {});
  const clock = input.now ?? (() => new Date());

  const tick = async (): Promise<PublishSweepResult> =>
    runPublishSweep({ repository: input.repository, now: clock(), batchLimit: config.batchLimit });

  const timer = setInterval(() => {
    void tick().catch((err: unknown) => {
      logger.error(
        { error: err instanceof Error ? err.message : "unknown scheduler error" },
        "WF-001 publish sweep failed",
      );
    });
  }, config.intervalMs);
  timer.unref?.();

  return {
    stop: () => clearInterval(timer),
    tick,
  };
}

