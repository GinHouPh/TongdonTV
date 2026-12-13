import crypto from "node:crypto";
import type { Pool } from "pg";
import type { RedisClient } from "@tongdontv/services/core";
import { maturityRank } from "@tongdontv/services/content";

export interface PlaybackCaptionTrack {
  language: string;
  label: string;
  url: string;
}

export interface PlaybackTitleRecord {
  id: string;
  slug: string;
  type: string;
  title: string;
  synopsis: string | null;
  maturityRating: string;
  editorialStatus: string;
  publishAt: Date | null;
  allowedCountries: ReadonlySet<string>;
  videoStorageKey: string | null;
  captions: PlaybackCaptionTrack[];
}

export interface PlaybackProfileRecord {
  id: string;
  userId: string;
  maturityRating: string;
  isKids: boolean;
}

export interface PlaybackDeviceRecord {
  id: string;
  userId: string;
  revokedAt: Date | null;
}

export interface PlaybackSessionRecord {
  id: string;
  userId: string;
  profileId: string;
  deviceId: string;
  titleId: string;
  providerId: string;
  isPreview: boolean;
  status: "active" | "stopped" | "expired";
  territoryCode: string;
  lastHeartbeatAt: Date;
  expiresAt: Date;
}

export interface ContinueWatchingItem {
  title: {
    id: string;
    slug: string;
    type: string;
    title: string;
    synopsis: string | null;
    maturityRating: string;
  };
  positionSeconds: number;
  durationSeconds: number;
  updatedAt: Date;
}

export interface PlaybackAuditInput {
  actorUserId: string | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string | null;
  correlationId: string;
  outcome: "success" | "denied" | "failure";
  metadataRedacted: Record<string, unknown>;
}

export interface ConcurrencyLeaseStore {
  acquireOrRenewLease(input: {
    userId: string;
    sessionId: string;
    maxConcurrentStreams: number;
    ttlSeconds: number;
  }): Promise<{ allowed: boolean }>;
  releaseLease(input: { userId: string; sessionId: string }): Promise<void>;
}

export class RedisConcurrencyLeaseStore implements ConcurrencyLeaseStore {
  constructor(private readonly redis: RedisClient) {}

  async acquireOrRenewLease(input: {
    userId: string;
    sessionId: string;
    maxConcurrentStreams: number;
    ttlSeconds: number;
  }): Promise<{ allowed: boolean }> {
    const key = `tongdontv:concurrency:${input.userId}`;
    const now = Date.now();
    const exp = now + input.ttlSeconds * 1000;

    await this.redis.client.zremrangebyscore(key, "-inf", now - 1);
    const activeMembers = await this.redis.client.zrange(key, 0, -1);
    const otherActiveCount = activeMembers.filter((m) => m !== input.sessionId).length;
    if (otherActiveCount >= input.maxConcurrentStreams) {
      return { allowed: false };
    }
    await this.redis.client.zadd(key, exp, input.sessionId);
    await this.redis.client.pexpire(key, (input.ttlSeconds + 30) * 1000);
    return { allowed: true };
  }

  async releaseLease(input: { userId: string; sessionId: string }): Promise<void> {
    const key = `tongdontv:concurrency:${input.userId}`;
    await this.redis.client.zrem(key, input.sessionId);
  }
}

export interface StreamingAnalyticsRecord {
  range: "7d" | "30d" | "90d";
  activeSessions: number;
  totalSessions: number;
  completedWatches: number;
  averagePositionSeconds: number;
  sessionsByPlatform: Record<string, number>;
  topTitles: Array<{ titleId: string; title: string; sessions: number }>;
}

export interface PlaybackRepository {
  getUserRoles(userId: string): Promise<string[]>;
  getOwnedProfile(profileId: string, userId: string): Promise<PlaybackProfileRecord | null>;
  getOwnedDevice(deviceId: string, userId: string): Promise<PlaybackDeviceRecord | null>;
  getTitleForPlayback(titleId: string): Promise<PlaybackTitleRecord | null>;
  getMaxConcurrentEntitlement(userId: string, titleId: string): Promise<number | null>;
  ensureDefaultProviderId(): Promise<string>;
  countActiveNonPreviewSessions(userId: string, excludeSessionId?: string): Promise<number>;
  createPlaybackSession(session: Omit<PlaybackSessionRecord, "id"> & { id?: string }): Promise<PlaybackSessionRecord>;
  getOwnedSession(sessionId: string, userId: string): Promise<PlaybackSessionRecord | null>;
  renewSession(sessionId: string, expiresAt: Date): Promise<void>;
  stopSession(sessionId: string): Promise<void>;
  upsertWatchProgress(input: {
    profileId: string;
    titleId: string;
    positionSeconds: number;
    durationSeconds?: number | undefined;
  }): Promise<void>;
  listContinueWatching(input: {
    profileId: string;
    maxMaturityRating: string;
    limit: number;
  }): Promise<ContinueWatchingItem[]>;
  getStreamingAnalytics(range: "7d" | "30d" | "90d"): Promise<StreamingAnalyticsRecord>;
  insertAuditEvent(input: PlaybackAuditInput): Promise<void>;
}

export class InMemoryPlaybackRepository implements PlaybackRepository {
  private readonly rolesByUserId: Map<string, string[]>;
  private readonly profiles = new Map<string, PlaybackProfileRecord>();
  private readonly devices = new Map<string, PlaybackDeviceRecord>();
  private readonly titles = new Map<string, PlaybackTitleRecord>();
  private readonly sessions = new Map<string, PlaybackSessionRecord>();
  private readonly progress = new Map<
    string,
    { profileId: string; titleId: string; positionSeconds: number; durationSeconds: number; completed: boolean; updatedAt: Date }
  >();
  private readonly userEntitlements: Array<{
    userId: string;
    scopeType: "plan" | "title_tvod";
    scopeId: string;
    maxConcurrentStreams: number;
  }>;
  readonly auditEvents: PlaybackAuditInput[] = [];
  private readonly defaultProviderId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

  constructor(
    options: {
      rolesByUserId?: Map<string, string[]>;
      profiles?: PlaybackProfileRecord[];
      devices?: PlaybackDeviceRecord[];
      titles?: PlaybackTitleRecord[];
      entitlements?: Array<{
        userId: string;
        scopeType: "plan" | "title_tvod";
        scopeId: string;
        maxConcurrentStreams: number;
      }>;
    } = {},
  ) {
    this.rolesByUserId = options.rolesByUserId ?? new Map();
    for (const p of options.profiles ?? []) this.profiles.set(p.id, p);
    for (const d of options.devices ?? []) this.devices.set(d.id, d);
    for (const t of options.titles ?? []) this.titles.set(t.id, t);
    this.userEntitlements = [...(options.entitlements ?? [])];
  }

  grantEntitlement(entry: {
    userId: string;
    scopeType: "plan" | "title_tvod";
    scopeId: string;
    maxConcurrentStreams: number;
  }): void {
    this.userEntitlements.push(entry);
  }

  async getUserRoles(userId: string): Promise<string[]> {
    return this.rolesByUserId.get(userId) ?? [];
  }

  async getOwnedProfile(profileId: string, userId: string): Promise<PlaybackProfileRecord | null> {
    const p = this.profiles.get(profileId);
    return p && p.userId === userId ? p : null;
  }

  async getOwnedDevice(deviceId: string, userId: string): Promise<PlaybackDeviceRecord | null> {
    const d = this.devices.get(deviceId);
    return d && d.userId === userId ? d : null;
  }

  async getTitleForPlayback(titleId: string): Promise<PlaybackTitleRecord | null> {
    return this.titles.get(titleId) ?? null;
  }

  async getMaxConcurrentEntitlement(userId: string, titleId: string): Promise<number | null> {
    const matches = this.userEntitlements.filter(
      (e) =>
        e.userId === userId &&
        (e.scopeType === "plan" || (e.scopeType === "title_tvod" && e.scopeId === titleId)),
    );
    if (matches.length === 0) return null;
    return Math.max(...matches.map((m) => m.maxConcurrentStreams));
  }

  async ensureDefaultProviderId(): Promise<string> {
    return this.defaultProviderId;
  }

  async countActiveNonPreviewSessions(userId: string, excludeSessionId?: string): Promise<number> {
    const now = Date.now();
    let count = 0;
    for (const s of this.sessions.values()) {
      if (
        s.userId === userId &&
        !s.isPreview &&
        s.status === "active" &&
        s.expiresAt.getTime() > now &&
        s.id !== excludeSessionId
      ) {
        count += 1;
      }
    }
    return count;
  }

  async createPlaybackSession(
    session: Omit<PlaybackSessionRecord, "id"> & { id?: string },
  ): Promise<PlaybackSessionRecord> {
    const rec: PlaybackSessionRecord = {
      id: session.id ?? crypto.randomUUID(),
      userId: session.userId,
      profileId: session.profileId,
      deviceId: session.deviceId,
      titleId: session.titleId,
      providerId: session.providerId,
      isPreview: session.isPreview,
      status: session.status,
      territoryCode: session.territoryCode,
      lastHeartbeatAt: session.lastHeartbeatAt,
      expiresAt: session.expiresAt,
    };
    this.sessions.set(rec.id, rec);
    return rec;
  }

  async getOwnedSession(sessionId: string, userId: string): Promise<PlaybackSessionRecord | null> {
    const s = this.sessions.get(sessionId);
    return s && s.userId === userId ? s : null;
  }

  async renewSession(sessionId: string, expiresAt: Date): Promise<void> {
    const s = this.sessions.get(sessionId);
    if (s) {
      s.lastHeartbeatAt = new Date();
      s.expiresAt = expiresAt;
    }
  }

  async stopSession(sessionId: string): Promise<void> {
    const s = this.sessions.get(sessionId);
    if (s) {
      s.status = "stopped";
    }
  }

  async upsertWatchProgress(input: {
    profileId: string;
    titleId: string;
    positionSeconds: number;
    durationSeconds?: number | undefined;
  }): Promise<void> {
    const key = `${input.profileId}:${input.titleId}`;
    const prev = this.progress.get(key);
    const dur = input.durationSeconds ?? prev?.durationSeconds ?? 0;
    const completed = dur > 0 && input.positionSeconds >= dur * 0.9;
    this.progress.set(key, {
      profileId: input.profileId,
      titleId: input.titleId,
      positionSeconds: input.positionSeconds,
      durationSeconds: dur,
      completed,
      updatedAt: new Date(),
    });
  }

  async listContinueWatching(input: {
    profileId: string;
    maxMaturityRating: string;
    limit: number;
  }): Promise<ContinueWatchingItem[]> {
    const limitRank = maturityRank(input.maxMaturityRating);
    const items: ContinueWatchingItem[] = [];
    for (const p of this.progress.values()) {
      if (p.profileId !== input.profileId || p.completed) continue;
      const t = this.titles.get(p.titleId);
      if (!t || t.editorialStatus !== "published") continue;
      if (maturityRank(t.maturityRating) > limitRank) continue;
      items.push({
        title: {
          id: t.id,
          slug: t.slug,
          type: t.type,
          title: t.title,
          synopsis: t.synopsis,
          maturityRating: t.maturityRating,
        },
        positionSeconds: p.positionSeconds,
        durationSeconds: p.durationSeconds,
        updatedAt: p.updatedAt,
      });
    }
    return items
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .slice(0, input.limit);
  }

  async insertAuditEvent(input: PlaybackAuditInput): Promise<void> {
    this.auditEvents.push(input);
  }

  async getStreamingAnalytics(range: "7d" | "30d" | "90d"): Promise<StreamingAnalyticsRecord> {
    const now = Date.now();
    const sessions = Array.from(this.sessions.values()).filter((s) => !s.isPreview);
    const activeSessions = sessions.filter(
      (s) => s.status === "active" && s.expiresAt.getTime() > now,
    ).length;
    const progressVals = Array.from(this.progress.values());
    const completedWatches = progressVals.filter((p) => p.completed).length;
    const averagePositionSeconds =
      progressVals.length === 0
        ? 0
        : Math.round(
            progressVals.reduce((acc, p) => acc + p.positionSeconds, 0) / progressVals.length,
          );
    const titleCounts = new Map<string, number>();
    for (const s of sessions) {
      titleCounts.set(s.titleId, (titleCounts.get(s.titleId) ?? 0) + 1);
    }
    const topTitles = Array.from(titleCounts.entries())
      .map(([titleId, count]) => ({
        titleId,
        title: this.titles.get(titleId)?.title ?? titleId,
        sessions: count,
      }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 5);
    return {
      range,
      activeSessions,
      totalSessions: sessions.length,
      completedWatches,
      averagePositionSeconds,
      sessionsByPlatform: sessions.length > 0 ? { web: sessions.length } : {},
      topTitles,
    };
  }
}

export function createPostgresPlaybackRepository(pool: Pool): PlaybackRepository {
  return {
    async getUserRoles(userId) {
      const res = await pool.query<{ slug: string }>(
        `SELECT r.slug FROM user_roles ur INNER JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1`,
        [userId],
      );
      return res.rows.map((r) => r.slug);
    },

    async getOwnedProfile(profileId, userId) {
      const res = await pool.query<{
        id: string;
        user_id: string;
        maturity_rating: string;
        is_kids: boolean;
      }>(`SELECT id, user_id, maturity_rating, is_kids FROM profiles WHERE id = $1 AND user_id = $2 LIMIT 1`, [
        profileId,
        userId,
      ]);
      const r = res.rows[0];
      if (!r) return null;
      return { id: r.id, userId: r.user_id, maturityRating: r.maturity_rating, isKids: r.is_kids };
    },

    async getOwnedDevice(deviceId, userId) {
      const res = await pool.query<{ id: string; user_id: string; revoked_at: Date | null }>(
        `SELECT id, user_id, revoked_at FROM devices WHERE id = $1 AND user_id = $2 LIMIT 1`,
        [deviceId, userId],
      );
      const r = res.rows[0];
      if (!r) return null;
      return { id: r.id, userId: r.user_id, revokedAt: r.revoked_at };
    },

    async getTitleForPlayback(titleId) {
      const tRes = await pool.query<{
        id: string;
        slug: string;
        type: string;
        title: string;
        synopsis: string | null;
        maturity_rating: string;
        editorial_status: string;
        publish_at: Date | null;
      }>(
        `SELECT id, slug, type, title, synopsis, maturity_rating, editorial_status, publish_at FROM titles WHERE id = $1 LIMIT 1`,
        [titleId],
      );
      const t = tRes.rows[0];
      if (!t) return null;

      const [rightsRes, assetsRes] = await Promise.all([
        pool.query<{ country_code: string }>(
          `
          SELECT country_code
          FROM territory_rights
          WHERE title_id = $1 AND is_allowed = true AND valid_from <= now() AND (valid_until IS NULL OR valid_until > now())
          `,
          [titleId],
        ),
        pool.query<{ kind: string; storage_key: string; processing_status: string }>(
          `SELECT kind, storage_key, processing_status FROM media_assets WHERE title_id = $1 ORDER BY created_at DESC`,
          [titleId],
        ),
      ]);

      const allowedCountries = new Set(
        rightsRes.rows.map((r) => r.country_code.trim().toUpperCase()),
      );
      const videoAsset =
        assetsRes.rows.find((a) => a.kind === "video_source" && a.processing_status === "ready") ??
        assetsRes.rows.find((a) => a.kind === "video_source");

      const captions: PlaybackCaptionTrack[] = assetsRes.rows
        .filter((a) => a.kind === "subtitle")
        .map((a, idx) => ({
          language: idx === 0 ? "en" : `lang-${idx}`,
          label: idx === 0 ? "English" : `Track ${idx}`,
          url: `https://captions.tongdontv.local/${a.storage_key}`,
        }));

      return {
        id: t.id,
        slug: t.slug,
        type: t.type,
        title: t.title,
        synopsis: t.synopsis,
        maturityRating: t.maturity_rating,
        editorialStatus: t.editorial_status,
        publishAt: t.publish_at,
        allowedCountries,
        videoStorageKey: videoAsset ? videoAsset.storage_key : null,
        captions,
      };
    },

    async getMaxConcurrentEntitlement(userId, titleId) {
      const planRes = await pool.query<{ max_streams: number }>(
        `
        SELECT p.max_concurrent_streams AS max_streams
        FROM entitlements e
        INNER JOIN plans p ON p.id = e.scope_id
        WHERE e.user_id = $1
          AND e.scope_type = 'plan'
          AND e.status = 'active'
          AND e.valid_from <= now()
          AND (e.valid_until IS NULL OR e.valid_until > now())
        ORDER BY p.max_concurrent_streams DESC
        LIMIT 1
        `,
        [userId],
      );
      if (planRes.rows[0]) {
        return planRes.rows[0].max_streams;
      }

      const tvodRes = await pool.query<{ id: string }>(
        `
        SELECT id
        FROM entitlements
        WHERE user_id = $1
          AND scope_type = 'title_tvod'
          AND scope_id = $2
          AND status = 'active'
          AND valid_from <= now()
          AND (valid_until IS NULL OR valid_until > now())
        LIMIT 1
        `,
        [userId, titleId],
      );
      if (tvodRes.rows[0]) {
        return 2;
      }
      return null;
    },

    async ensureDefaultProviderId() {
      const found = await pool.query<{ id: string }>(
        `SELECT id FROM streaming_providers WHERE is_active = true ORDER BY priority ASC LIMIT 1`,
      );
      if (found.rows[0]) {
        return found.rows[0].id;
      }
      const inserted = await pool.query<{ id: string }>(
        `
        INSERT INTO streaming_providers (adapter_key, display_name, config_encrypted, is_active, priority)
        VALUES ('mediamtx', 'MediaMTX Origin', '{}', true, 1)
        RETURNING id
        `,
      );
      return inserted.rows[0]!.id;
    },

    async countActiveNonPreviewSessions(userId, excludeSessionId) {
      const values: unknown[] = [userId];
      let excludeClause = "";
      if (excludeSessionId) {
        values.push(excludeSessionId);
        excludeClause = "AND id <> $2";
      }
      const res = await pool.query<{ count: string }>(
        `
        SELECT COUNT(*)::text AS count
        FROM playback_sessions
        WHERE user_id = $1
          AND is_preview = false
          AND status = 'active'
          AND expires_at > now()
          ${excludeClause}
        `,
        values,
      );
      return Number(res.rows[0]?.count ?? "0");
    },

    async createPlaybackSession(session) {
      const id = session.id ?? crypto.randomUUID();
      const res = await pool.query<{
        id: string;
        user_id: string;
        profile_id: string;
        device_id: string;
        title_id: string;
        provider_id: string;
        is_preview: boolean;
        status: "active" | "stopped" | "expired";
        territory_code: string;
        last_heartbeat_at: Date;
        expires_at: Date;
      }>(
        `
        INSERT INTO playback_sessions (id, user_id, profile_id, device_id, title_id, provider_id, is_preview, status, territory_code, last_heartbeat_at, expires_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING id, user_id, profile_id, device_id, title_id, provider_id, is_preview, status, territory_code, last_heartbeat_at, expires_at
        `,
        [
          id,
          session.userId,
          session.profileId,
          session.deviceId,
          session.titleId,
          session.providerId,
          session.isPreview,
          session.status,
          session.territoryCode,
          session.lastHeartbeatAt,
          session.expiresAt,
        ],
      );
      const r = res.rows[0]!;
      return {
        id: r.id,
        userId: r.user_id,
        profileId: r.profile_id,
        deviceId: r.device_id,
        titleId: r.title_id,
        providerId: r.provider_id,
        isPreview: r.is_preview,
        status: r.status,
        territoryCode: r.territory_code.trim(),
        lastHeartbeatAt: r.last_heartbeat_at,
        expiresAt: r.expires_at,
      };
    },

    async getOwnedSession(sessionId, userId) {
      const res = await pool.query<{
        id: string;
        user_id: string;
        profile_id: string;
        device_id: string;
        title_id: string;
        provider_id: string;
        is_preview: boolean;
        status: "active" | "stopped" | "expired";
        territory_code: string;
        last_heartbeat_at: Date;
        expires_at: Date;
      }>(
        `
        SELECT id, user_id, profile_id, device_id, title_id, provider_id, is_preview, status, territory_code, last_heartbeat_at, expires_at
        FROM playback_sessions
        WHERE id = $1 AND user_id = $2
        LIMIT 1
        `,
        [sessionId, userId],
      );
      const r = res.rows[0];
      if (!r) return null;
      return {
        id: r.id,
        userId: r.user_id,
        profileId: r.profile_id,
        deviceId: r.device_id,
        titleId: r.title_id,
        providerId: r.provider_id,
        isPreview: r.is_preview,
        status: r.status,
        territoryCode: r.territory_code.trim(),
        lastHeartbeatAt: r.last_heartbeat_at,
        expiresAt: r.expires_at,
      };
    },

    async renewSession(sessionId, expiresAt) {
      await pool.query(
        `UPDATE playback_sessions SET last_heartbeat_at = now(), expires_at = $2 WHERE id = $1`,
        [sessionId, expiresAt],
      );
    },

    async stopSession(sessionId) {
      await pool.query(`UPDATE playback_sessions SET status = 'stopped' WHERE id = $1`, [sessionId]);
    },

    async upsertWatchProgress(input) {
      const duration = input.durationSeconds ?? 0;
      const completed = duration > 0 && input.positionSeconds >= duration * 0.9;
      await pool.query(
        `
        INSERT INTO watch_progress (profile_id, title_id, position_seconds, duration_seconds, completed, updated_at)
        VALUES ($1, $2, $3, $4, $5, now())
        ON CONFLICT (profile_id, title_id) DO UPDATE
          SET position_seconds = EXCLUDED.position_seconds,
              duration_seconds = GREATEST(watch_progress.duration_seconds, EXCLUDED.duration_seconds),
              completed = CASE
                WHEN GREATEST(watch_progress.duration_seconds, EXCLUDED.duration_seconds) > 0
                  AND EXCLUDED.position_seconds >= GREATEST(watch_progress.duration_seconds, EXCLUDED.duration_seconds) * 0.9
                THEN true
                ELSE false
              END,
              updated_at = now()
        `,
        [input.profileId, input.titleId, input.positionSeconds, duration, completed],
      );
    },

    async listContinueWatching(input) {
      const res = await pool.query<{
        id: string;
        slug: string;
        type: string;
        title: string;
        synopsis: string | null;
        maturity_rating: string;
        position_seconds: number;
        duration_seconds: number;
        updated_at: Date;
      }>(
        `
        SELECT t.id, t.slug, t.type, t.title, t.synopsis, t.maturity_rating,
               wp.position_seconds, wp.duration_seconds, wp.updated_at
        FROM watch_progress wp
        INNER JOIN titles t ON t.id = wp.title_id
        WHERE wp.profile_id = $1
          AND wp.completed = false
          AND t.editorial_status = 'published'
          AND (t.publish_at IS NULL OR t.publish_at <= now())
        ORDER BY wp.updated_at DESC
        LIMIT $2
        `,
        [input.profileId, input.limit * 2],
      );
      const limitRank = maturityRank(input.maxMaturityRating);
      return res.rows
        .filter((r) => maturityRank(r.maturity_rating) <= limitRank)
        .slice(0, input.limit)
        .map((r) => ({
          title: {
            id: r.id,
            slug: r.slug,
            type: r.type,
            title: r.title,
            synopsis: r.synopsis,
            maturityRating: r.maturity_rating,
          },
          positionSeconds: r.position_seconds,
          durationSeconds: r.duration_seconds,
          updatedAt: r.updated_at,
        }));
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

    async getStreamingAnalytics(range) {
      const days = range === "7d" ? 7 : range === "90d" ? 90 : 30;
      const [activeRes, totalRes, watchRes, platformRes, topTitlesRes] = await Promise.all([
        pool.query<{ count: string }>(
          `SELECT COUNT(*)::text AS count FROM playback_sessions
           WHERE is_preview = false AND status = 'active' AND expires_at > now()`,
        ),
        pool.query<{ count: string }>(
          `SELECT COUNT(*)::text AS count FROM playback_sessions
           WHERE is_preview = false AND created_at >= now() - ($1::int || ' days')::interval`,
          [days],
        ),
        pool.query<{ completed: string; avg_pos: string }>(
          `SELECT COUNT(*) FILTER (WHERE completed = true)::text AS completed,
                  COALESCE(ROUND(AVG(position_seconds)), 0)::text AS avg_pos
           FROM watch_progress
           WHERE updated_at >= now() - ($1::int || ' days')::interval`,
          [days],
        ),
        pool.query<{ platform: string; count: string }>(
          `SELECT COALESCE(d.platform, 'unknown') AS platform, COUNT(*)::text AS count
           FROM playback_sessions ps
           LEFT JOIN devices d ON d.id = ps.device_id
           WHERE ps.is_preview = false AND ps.created_at >= now() - ($1::int || ' days')::interval
           GROUP BY 1 ORDER BY 2 DESC`,
          [days],
        ),
        pool.query<{ title_id: string; title: string; sessions: string }>(
          `SELECT ps.title_id, t.title, COUNT(*)::text AS sessions
           FROM playback_sessions ps
           INNER JOIN titles t ON t.id = ps.title_id
           WHERE ps.is_preview = false AND ps.created_at >= now() - ($1::int || ' days')::interval
           GROUP BY ps.title_id, t.title
           ORDER BY COUNT(*) DESC, t.title ASC
           LIMIT 5`,
          [days],
        ),
      ]);
      const sessionsByPlatform: Record<string, number> = {};
      for (const row of platformRes.rows) {
        sessionsByPlatform[row.platform] = Number(row.count);
      }
      return {
        range,
        activeSessions: Number(activeRes.rows[0]?.count ?? "0"),
        totalSessions: Number(totalRes.rows[0]?.count ?? "0"),
        completedWatches: Number(watchRes.rows[0]?.completed ?? "0"),
        averagePositionSeconds: Number(watchRes.rows[0]?.avg_pos ?? "0"),
        sessionsByPlatform,
        topTitles: topTitlesRes.rows.map((r) => ({
          titleId: r.title_id,
          title: r.title,
          sessions: Number(r.sessions),
        })),
      };
    },
  };
}
