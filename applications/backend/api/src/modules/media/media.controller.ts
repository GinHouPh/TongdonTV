import type { FastifyReply, FastifyRequest } from "fastify";
import type { z } from "zod";
import type { AccessTokenClaims } from "@tongdontv/services/identity";
import { AppError } from "../../core/errors.js";
import { AssetIdParamSchema, AssetUploadSchema, MediaJobsQuerySchema } from "./media.schema.js";
import type { MediaService } from "./media.service.js";

function parseWithSchema<T extends z.ZodTypeAny>(schema: T, payload: unknown): z.infer<T> {
  const result = schema.safeParse(payload);
  if (!result.success) {
    throw new AppError(400, "ERR_VALIDATION", "Request validation failed", {
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  return result.data;
}

function extractBearerToken(request: FastifyRequest): string {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AppError(401, "ERR_AUTH_REQUIRED", "Missing bearer access token");
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    throw new AppError(401, "ERR_AUTH_REQUIRED", "Missing bearer access token");
  }
  return token;
}

export class MediaController {
  constructor(
    private readonly getService: () => MediaService,
    private readonly verifyToken: (token: string) => AccessTokenClaims,
  ) {}

  private authenticate(request: FastifyRequest): AccessTokenClaims {
    const token = extractBearerToken(request);
    try {
      return this.verifyToken(token);
    } catch {
      throw new AppError(401, "ERR_AUTH_REQUIRED", "Invalid or expired access token");
    }
  }

  createUploadUrl = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(AssetUploadSchema, request.body);
    const result = await this.getService().createAssetUploadUrl({
      claims,
      titleId: body.titleId,
      kind: body.kind,
      filename: body.filename,
      contentType: body.contentType,
      byteSize: body.byteSize,
      checksum: body.checksum,
      correlationId: request.id,
    });
    return reply.status(201).send(result);
  };

  listJobs = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(MediaJobsQuerySchema, request.query ?? {});
    const page = await this.getService().listMediaJobs({
      claims,
      status: query.status,
      page: query.page,
      limit: query.limit,
      correlationId: request.id,
    });
    return reply.status(200).send(page);
  };

  retryJob = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(AssetIdParamSchema, request.params);
    const job = await this.getService().retryMediaJob({
      claims,
      jobId: id,
      correlationId: request.id,
    });
    return reply.status(200).send({ data: job });
  };

  listTitleAssets = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(AssetIdParamSchema, request.params);
    const data = await this.getService().listTitleAssets({
      claims,
      titleId: id,
      correlationId: request.id,
    });
    return reply.status(200).send({ data });
  };
}
