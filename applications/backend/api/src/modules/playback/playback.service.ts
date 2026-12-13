import crypto from "node:crypto";
import { maturityRank } from "@tongdontv/services/content";
import {
  hasRequiredRole,
  redactAuditMetadata,
  type AccessTokenClaims,
} from "@tongdontv/services/identity";
import type { StreamingProviderAdapter } from "@tongdontv/services/streaming";
import { AppError } from "../../core/errors.js";
import type { ConcurrencyLeaseStore, PlaybackRepository } from "./playback.repository.js";

const PREVIEW_ROLES = ["content_editor", "reviewer_publisher", "super_admin"];
const LEASE_TTL_SECONDS = 90;
const HEARTBEAT_INTERVAL_SEC = 30;
const GRANT_TTL_SECONDS = 300;

export class PlaybackService {
  constructor(
    private readonly repository: PlaybackRepository,
    private readonly adapter: StreamingProviderAdapter,
    private readonly leaseStore?: ConcurrencyLeaseStore | undefined,
  ) {}

  private async resolveRoles(claims: AccessTokenClaims): Promise<string[]> {
    const dbRoles = await this.repository.getUserRoles(claims.sub);
    return Array.from(new Set([...claims.roles, ...dbRoles]));
  }

  private async acquireConcurrencyLease(input: {
    userId: string;
    sessionId: string;
    maxConcurrentStreams: number;
  }): Promise<void> {
    if (this.leaseStore) {
      try {
        const res = await this.leaseStore.acquireOrRenewLease({
          userId: input.userId,
          sessionId: input.sessionId,
          maxConcurrentStreams: input.maxConcurrentStreams,
          ttlSeconds: LEASE_TTL_SECONDS,
        });
        if (!res.allowed) {
          throw new AppError(403, "ERR_CONCURRENCY_EXCEEDED", "Maximum concurrent streams reached");
        }
        return;
      } catch (err) {
        if (err instanceof AppError) throw err;
        // ARCH-20 degraded fallback to PostgreSQL playback_sessions when Redis is unavailable
      }
    }

    const active = await this.repository.countActiveNonPreviewSessions(
      input.userId,
      input.sessionId,
    );
    if (active >= input.maxConcurrentStreams) {
      throw new AppError(403, "ERR_CONCURRENCY_EXCEEDED", "Maximum concurrent streams reached");
    }
  }

  private async renewConcurrencyLease(input: {
    userId: string;
    sessionId: string;
    maxConcurrentStreams: number;
  }): Promise<void> {
    if (!this.leaseStore) return;
    try {
      await this.leaseStore.acquireOrRenewLease({
        userId: input.userId,
        sessionId: input.sessionId,
        maxConcurrentStreams: input.maxConcurrentStreams,
        ttlSeconds: LEASE_TTL_SECONDS,
      });
    } catch {
      // ARCH-20 DB expires_at update remains authoritative when Redis is unreachable
    }
  }

  private async releaseConcurrencyLease(userId: string, sessionId: string): Promise<void> {
    if (!this.leaseStore) return;
    try {
      await this.leaseStore.releaseLease({ userId, sessionId });
    } catch {
      // Safe no-op under Redis degradation
    }
  }

  async authorizePlayback(input: {
    claims: AccessTokenClaims;
    titleId: string;
    profileId: string;
    deviceId: string;
    preferredProtocol: "hls" | "dash";
    countryCode: string;
  }) {
    const [profile, device, title] = await Promise.all([
      this.repository.getOwnedProfile(input.profileId, input.claims.sub),
      this.repository.getOwnedDevice(input.deviceId, input.claims.sub),
      this.repository.getTitleForPlayback(input.titleId),
    ]);

    if (!profile) {
      throw new AppError(403, "ERR_PLAYBACK_DENIED", "Invalid viewer profile for account");
    }
    if (!device || device.revokedAt !== null) {
      throw new AppError(403, "ERR_PLAYBACK_DENIED", "Device missing or revoked");
    }
    if (!title) {
      throw new AppError(404, "ERR_NOT_FOUND", "Title not found");
    }
    if (
      title.editorialStatus !== "published" ||
      (title.publishAt !== null && title.publishAt.getTime() > Date.now())
    ) {
      throw new AppError(403, "ERR_PLAYBACK_DENIED", "Title is not currently published");
    }

    const maxConcurrentStreams = await this.repository.getMaxConcurrentEntitlement(
      input.claims.sub,
      title.id,
    );
    if (maxConcurrentStreams === null) {
      throw new AppError(403, "ERR_PLAYBACK_DENIED", "Active subscription or purchase required");
    }

    if (!title.allowedCountries.has(input.countryCode.toUpperCase())) {
      throw new AppError(403, "ERR_PLAYBACK_DENIED", "Title unavailable in current territory");
    }

    const effectiveProfileRating = profile.isKids ? "pg" : profile.maturityRating;
    if (maturityRank(title.maturityRating) > maturityRank(effectiveProfileRating)) {
      throw new AppError(403, "ERR_PLAYBACK_DENIED", "Title exceeds profile maturity limit");
    }

    if (!title.videoStorageKey) {
      throw new AppError(403, "ERR_PLAYBACK_DENIED", "Packaged video stream unavailable");
    }

    const sessionId = crypto.randomUUID();
    await this.acquireConcurrencyLease({
      userId: input.claims.sub,
      sessionId,
      maxConcurrentStreams,
    });

    const providerId = await this.repository.ensureDefaultProviderId();
    const now = new Date();
    const leaseExpires = new Date(now.getTime() + LEASE_TTL_SECONDS * 1000);

    await this.repository.createPlaybackSession({
      id: sessionId,
      userId: input.claims.sub,
      profileId: profile.id,
      deviceId: device.id,
      titleId: title.id,
      providerId,
      isPreview: false,
      status: "active",
      territoryCode: input.countryCode.toUpperCase(),
      lastHeartbeatAt: now,
      expiresAt: leaseExpires,
    });

    const grant = await this.adapter.issuePlaybackGrant({
      assetKey: title.videoStorageKey,
      sessionId,
      protocol: input.preferredProtocol,
      ttlSeconds: GRANT_TTL_SECONDS,
      now,
    });

    return {
      sessionId,
      protocol: grant.protocol,
      streamUrl: grant.streamUrl,
      expiresAt: grant.expiresAt.toISOString(),
      heartbeatIntervalSec: HEARTBEAT_INTERVAL_SEC,
      captions: title.captions,
    };
  }

  async adminPreviewPlayback(input: {
    claims: AccessTokenClaims;
    titleId: string;
    preferredProtocol: "hls" | "dash";
    correlationId: string;
  }) {
    const roles = await this.resolveRoles(input.claims);
    if (!hasRequiredRole(roles, PREVIEW_ROLES)) {
      await this.repository.insertAuditEvent({
        actorUserId: input.claims.sub,
        actorRole: roles[0] ?? "viewer",
        action: "cms.title.preview_playback",
        targetType: "title",
        targetId: input.titleId,
        correlationId: input.correlationId,
        outcome: "denied",
        metadataRedacted: redactAuditMetadata({ reason: "ERR_FORBIDDEN" }),
      });
      throw new AppError(403, "ERR_FORBIDDEN", "Editorial role required for preview playback");
    }

    const title = await this.repository.getTitleForPlayback(input.titleId);
    if (!title) {
      throw new AppError(404, "ERR_NOT_FOUND", "Title not found");
    }
    if (!title.videoStorageKey) {
      throw new AppError(403, "ERR_PLAYBACK_DENIED", "Video source unavailable for preview");
    }

    const sessionId = crypto.randomUUID();
    const grant = await this.adapter.issuePlaybackGrant({
      assetKey: title.videoStorageKey,
      sessionId,
      protocol: input.preferredProtocol,
      ttlSeconds: 300,
    });

    // DR-004 + DR-005: audit preview action without storing signed URL
    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.title.preview_playback",
      targetType: "title",
      targetId: title.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        sessionId,
        protocol: grant.protocol,
        editorialStatus: title.editorialStatus,
      }),
    });

    return {
      streamUrl: grant.streamUrl,
      expiresAt: grant.expiresAt.toISOString(),
    };
  }

  async heartbeatPlayback(input: {
    claims: AccessTokenClaims;
    sessionId: string;
    positionSeconds: number;
    durationSeconds: number;
  }) {
    const session = await this.repository.getOwnedSession(input.sessionId, input.claims.sub);
    if (!session || session.status !== "active") {
      throw new AppError(404, "ERR_NOT_FOUND", "Active playback session not found");
    }

    const newExpiry = new Date(Date.now() + LEASE_TTL_SECONDS * 1000);
    await Promise.all([
      this.repository.renewSession(session.id, newExpiry),
      this.repository.upsertWatchProgress({
        profileId: session.profileId,
        titleId: session.titleId,
        positionSeconds: input.positionSeconds,
        durationSeconds: input.durationSeconds,
      }),
      this.renewConcurrencyLease({
        userId: input.claims.sub,
        sessionId: session.id,
        maxConcurrentStreams: 4,
      }),
    ]);

    return {
      sessionId: session.id,
      expiresAt: newExpiry.toISOString(),
    };
  }

  async stopPlayback(input: {
    claims: AccessTokenClaims;
    sessionId: string;
    positionSeconds: number;
  }) {
    const session = await this.repository.getOwnedSession(input.sessionId, input.claims.sub);
    if (!session) {
      throw new AppError(404, "ERR_NOT_FOUND", "Playback session not found");
    }

    await Promise.all([
      this.repository.stopSession(session.id),
      this.repository.upsertWatchProgress({
        profileId: session.profileId,
        titleId: session.titleId,
        positionSeconds: input.positionSeconds,
      }),
      this.releaseConcurrencyLease(input.claims.sub, session.id),
    ]);
  }

  async listContinueWatching(input: {
    claims: AccessTokenClaims;
    profileId: string;
    limit: number;
  }) {
    const profile = await this.repository.getOwnedProfile(input.profileId, input.claims.sub);
    if (!profile) {
      throw new AppError(404, "ERR_NOT_FOUND", "Profile not found");
    }

    const maxMaturityRating = profile.isKids ? "pg" : profile.maturityRating;
    const items = await this.repository.listContinueWatching({
      profileId: profile.id,
      maxMaturityRating,
      limit: input.limit,
    });

    return {
      data: items.map((item) => ({
        title: item.title,
        positionSeconds: item.positionSeconds,
        durationSeconds: item.durationSeconds,
        updatedAt: item.updatedAt.toISOString(),
      })),
    };
  }

  async adminGetStreamingAnalytics(input: {
    claims: AccessTokenClaims;
    range: "7d" | "30d" | "90d";
    correlationId: string;
  }) {
    const roles = await this.resolveRoles(input.claims);
    if (!hasRequiredRole(roles, PREVIEW_ROLES)) {
      await this.repository.insertAuditEvent({
        actorUserId: input.claims.sub,
        actorRole: roles[0] ?? "viewer",
        action: "playback.analytics.read",
        targetType: "playback",
        targetId: null,
        correlationId: input.correlationId,
        outcome: "denied",
        metadataRedacted: redactAuditMetadata({ reason: "ERR_FORBIDDEN" }),
      });
      throw new AppError(403, "ERR_FORBIDDEN", "Editorial or admin role required");
    }
    return this.repository.getStreamingAnalytics(input.range);
  }
}
