import crypto from "node:crypto";
import { generatePresignedPutUrl } from "@tongdontv/services/content";
import { hasRequiredRole, redactAuditMetadata, type AccessTokenClaims } from "@tongdontv/services/identity";
import { AppError } from "../../core/errors.js";
import type { MediaRepository } from "./media.repository.js";

export interface TranscodeEnqueuePayload {
  assetId: string;
  titleId: string;
  sourceKey: string;
  idempotencyKey: string;
}

export interface MediaServiceOptions {
  repository: MediaRepository;
  s3Endpoint?: string | undefined;
  s3Bucket?: string | undefined;
  s3AccessKeyId?: string | undefined;
  s3SecretAccessKey?: string | undefined;
  s3Region?: string | undefined;
  onEnqueueTranscode?: ((payload: TranscodeEnqueuePayload) => Promise<void>) | undefined;
}

const UPLOAD_ALLOWED_ROLES = ["content_editor", "super_admin"];
const JOB_ADMIN_ROLES = ["content_editor", "reviewer_publisher", "super_admin"];

function sanitizeFilename(raw: string): string {
  return raw.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "asset.bin";
}

export class MediaService {
  private readonly endpoint: string;
  private readonly bucket: string;
  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;
  private readonly region: string;

  constructor(private readonly options: MediaServiceOptions) {
    this.endpoint = options.s3Endpoint ?? process.env.MINIO_ENDPOINT ?? "http://localhost:9000";
    this.bucket = options.s3Bucket ?? process.env.MINIO_BUCKET_MEDIA ?? "tongdontv-media";
    this.accessKeyId = options.s3AccessKeyId ?? process.env.MINIO_ACCESS_KEY ?? "minioadmin";
    this.secretAccessKey =
      options.s3SecretAccessKey ?? process.env.MINIO_SECRET_KEY ?? "minioadmin_dev_only";
    this.region = options.s3Region ?? process.env.S3_REGION ?? "us-east-1";
  }

  private async resolveRoles(claims: AccessTokenClaims): Promise<string[]> {
    const dbRoles = await this.options.repository.getUserRoles(claims.sub);
    return Array.from(new Set([...claims.roles, ...dbRoles]));
  }

  async createAssetUploadUrl(input: {
    claims: AccessTokenClaims;
    titleId: string;
    kind: string;
    filename: string;
    contentType: string;
    byteSize: number;
    checksum: string;
    correlationId: string;
  }): Promise<{ assetId: string; uploadUrl: string; storageKey: string }> {
    const roles = await this.resolveRoles(input.claims);
    if (!hasRequiredRole(roles, UPLOAD_ALLOWED_ROLES)) {
      await this.options.repository.insertAuditEvent({
        actorUserId: input.claims.sub,
        actorRole: roles[0] ?? "viewer",
        action: "media.upload_url.create",
        targetType: "title",
        targetId: input.titleId,
        correlationId: input.correlationId,
        outcome: "denied",
        metadataRedacted: redactAuditMetadata({ reason: "ERR_FORBIDDEN" }),
      });
      throw new AppError(403, "ERR_FORBIDDEN", "Editorial or admin role required");
    }

    const exists = await this.options.repository.titleExists(input.titleId);
    if (!exists) {
      throw new AppError(404, "ERR_NOT_FOUND", "Title not found");
    }

    const storageKey = `uploads/${input.titleId}/${crypto.randomUUID()}-${sanitizeFilename(input.filename)}`;
    const idempotencyKey = `${input.titleId}:${input.checksum}:${crypto.randomUUID()}`;

    const { asset } = await this.options.repository.createMediaAssetAndJob({
      titleId: input.titleId,
      kind: input.kind,
      storageKey,
      checksum: input.checksum,
      idempotencyKey,
    });

    const uploadUrl = generatePresignedPutUrl({
      endpoint: this.endpoint,
      bucket: this.bucket,
      key: storageKey,
      accessKeyId: this.accessKeyId,
      secretAccessKey: this.secretAccessKey,
      region: this.region,
      expiresSeconds: 900,
    });

    if (input.kind === "video_source" && this.options.onEnqueueTranscode) {
      await this.options.onEnqueueTranscode({
        assetId: asset.id,
        titleId: input.titleId,
        sourceKey: storageKey,
        idempotencyKey,
      });
    }

    await this.options.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "media.upload_url.create",
      targetType: "media_asset",
      targetId: asset.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        titleId: input.titleId,
        kind: input.kind,
        contentType: input.contentType,
        byteSize: input.byteSize,
        storageKey,
      }),
    });

    return {
      assetId: asset.id,
      uploadUrl,
      storageKey,
    };
  }

  async listMediaJobs(input: {
    claims: AccessTokenClaims;
    status?: string | undefined;
    page: number;
    limit: number;
    correlationId: string;
  }) {
    const roles = await this.resolveRoles(input.claims);
    if (!hasRequiredRole(roles, JOB_ADMIN_ROLES)) {
      await this.options.repository.insertAuditEvent({
        actorUserId: input.claims.sub,
        actorRole: roles[0] ?? "viewer",
        action: "media.jobs.list",
        targetType: "transcode_job",
        targetId: null,
        correlationId: input.correlationId,
        outcome: "denied",
        metadataRedacted: redactAuditMetadata({ reason: "ERR_FORBIDDEN" }),
      });
      throw new AppError(403, "ERR_FORBIDDEN", "Editorial or admin role required");
    }
    return this.options.repository.listMediaJobs({
      status: input.status,
      page: input.page,
      limit: input.limit,
    });
  }

  async retryMediaJob(input: {
    claims: AccessTokenClaims;
    jobId: string;
    correlationId: string;
  }) {
    const roles = await this.resolveRoles(input.claims);
    if (!hasRequiredRole(roles, JOB_ADMIN_ROLES)) {
      await this.options.repository.insertAuditEvent({
        actorUserId: input.claims.sub,
        actorRole: roles[0] ?? "viewer",
        action: "media.job.retry",
        targetType: "transcode_job",
        targetId: input.jobId,
        correlationId: input.correlationId,
        outcome: "denied",
        metadataRedacted: redactAuditMetadata({ reason: "ERR_FORBIDDEN" }),
      });
      throw new AppError(403, "ERR_FORBIDDEN", "Editorial or admin role required");
    }

    const result = await this.options.repository.retryMediaJob(input.jobId);
    if (result.conflict) {
      throw new AppError(
        409,
        "ERR_CONFLICT",
        "Cannot retry a media job that is already processing or completed",
      );
    }
    if (!result.job) {
      throw new AppError(404, "ERR_NOT_FOUND", "Media job not found");
    }

    if (this.options.onEnqueueTranscode) {
      await this.options.onEnqueueTranscode({
        assetId: result.job.assetId,
        titleId: result.job.titleId,
        sourceKey: result.job.storageKey,
        idempotencyKey: `${result.job.assetId}:retry:${result.job.attempts}`,
      });
    }

    await this.options.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "media.job.retry",
      targetType: "transcode_job",
      targetId: result.job.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        assetId: result.job.assetId,
        attempts: result.job.attempts,
      }),
    });

    return result.job;
  }

  async listTitleAssets(input: {
    claims: AccessTokenClaims;
    titleId: string;
    correlationId: string;
  }) {
    const roles = await this.resolveRoles(input.claims);
    if (!hasRequiredRole(roles, JOB_ADMIN_ROLES)) {
      await this.options.repository.insertAuditEvent({
        actorUserId: input.claims.sub,
        actorRole: roles[0] ?? "viewer",
        action: "media.title_assets.read",
        targetType: "title",
        targetId: input.titleId,
        correlationId: input.correlationId,
        outcome: "denied",
        metadataRedacted: redactAuditMetadata({ reason: "ERR_FORBIDDEN" }),
      });
      throw new AppError(403, "ERR_FORBIDDEN", "Editorial or admin role required");
    }
    const exists = await this.options.repository.titleExists(input.titleId);
    if (!exists) {
      throw new AppError(404, "ERR_NOT_FOUND", "Title not found");
    }
    return this.options.repository.listTitleAssets(input.titleId);
  }
}
