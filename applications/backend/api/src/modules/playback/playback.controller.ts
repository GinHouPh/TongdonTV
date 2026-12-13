import type { FastifyReply, FastifyRequest } from "fastify";
import type { z } from "zod";
import type { AccessTokenClaims } from "@tongdontv/services/identity";
import { AppError } from "../../core/errors.js";
import {
  ContinueWatchingQuerySchema,
  PlaybackAuthorizeSchema,
  PlaybackHeartbeatSchema,
  PlaybackStopSchema,
  PreviewPlaybackSchema,
  StreamingAnalyticsQuerySchema,
  UuidParamSchema,
} from "./playback.schema.js";
import type { PlaybackService } from "./playback.service.js";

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

function resolveCountryCode(request: FastifyRequest): string {
  const raw = request.headers["x-country-code"];
  if (typeof raw === "string" && /^[A-Za-z]{2}$/.test(raw.trim())) {
    return raw.trim().toUpperCase();
  }
  return "US";
}

export class PlaybackController {
  constructor(
    private readonly getService: () => PlaybackService,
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

  authorize = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(PlaybackAuthorizeSchema, request.body);
    const result = await this.getService().authorizePlayback({
      claims,
      titleId: body.titleId,
      profileId: body.profileId,
      deviceId: body.deviceId,
      preferredProtocol: body.preferredProtocol,
      countryCode: resolveCountryCode(request),
    });
    return reply.status(200).send(result);
  };

  adminPreview = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const body = parseWithSchema(PreviewPlaybackSchema, request.body ?? {});
    const result = await this.getService().adminPreviewPlayback({
      claims,
      titleId: id,
      preferredProtocol: body.preferredProtocol,
      correlationId: request.id,
    });
    return reply.status(200).send(result);
  };

  heartbeat = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(PlaybackHeartbeatSchema, request.body);
    const result = await this.getService().heartbeatPlayback({
      claims,
      sessionId: body.sessionId,
      positionSeconds: body.positionSeconds,
      durationSeconds: body.durationSeconds,
    });
    return reply.status(200).send(result);
  };

  stop = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(PlaybackStopSchema, request.body);
    await this.getService().stopPlayback({
      claims,
      sessionId: body.sessionId,
      positionSeconds: body.positionSeconds,
    });
    return reply.status(204).send();
  };

  continueWatching = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(ContinueWatchingQuerySchema, request.query ?? {});
    const result = await this.getService().listContinueWatching({
      claims,
      profileId: query.profileId,
      limit: query.limit,
    });
    return reply.status(200).send(result);
  };

  adminGetStreamingAnalytics = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(StreamingAnalyticsQuerySchema, request.query ?? {});
    const result = await this.getService().adminGetStreamingAnalytics({
      claims,
      range: query.range,
      correlationId: request.id,
    });
    return reply.status(200).send(result);
  };
}
