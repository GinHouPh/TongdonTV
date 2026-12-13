import { z } from "zod";

export const PlaybackProtocolSchema = z.enum(["hls", "dash"]);

export const PlaybackAuthorizeSchema = z
  .object({
    titleId: z.string().uuid(),
    profileId: z.string().uuid(),
    deviceId: z.string().uuid(),
    preferredProtocol: PlaybackProtocolSchema.default("hls"),
  })
  .strict();

export const PlaybackHeartbeatSchema = z
  .object({
    sessionId: z.string().uuid(),
    positionSeconds: z.number().int().min(0),
    durationSeconds: z.number().int().min(0),
  })
  .strict();

export const PlaybackStopSchema = z
  .object({
    sessionId: z.string().uuid(),
    positionSeconds: z.number().int().min(0),
  })
  .strict();

export const PreviewPlaybackSchema = z
  .object({
    preferredProtocol: PlaybackProtocolSchema.default("hls"),
  })
  .strict();

export const ContinueWatchingQuerySchema = z.object({
  profileId: z.string().uuid(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const UuidParamSchema = z.object({
  id: z.string().uuid(),
});

export const StreamingAnalyticsQuerySchema = z.object({
  range: z.enum(["7d", "30d", "90d"]).default("30d"),
});
