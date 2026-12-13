import { z } from "zod";

export const AssetKindSchema = z.enum([
  "video_source",
  "audio",
  "subtitle",
  "poster",
  "backdrop",
  "tv_artwork",
]);

export const AssetUploadSchema = z
  .object({
    titleId: z.string().uuid(),
    kind: AssetKindSchema,
    filename: z.string().min(1).max(255),
    contentType: z.string().min(1).max(128),
    byteSize: z.number().int().min(1),
    checksum: z.string().min(1).max(128),
  })
  .strict();

export const AssetIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const MediaJobsQuerySchema = z.object({
  status: z.enum(["queued", "processing", "completed", "failed"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
