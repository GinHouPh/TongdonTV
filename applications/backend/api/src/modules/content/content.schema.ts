import { z } from "zod";

export const TitleTypeSchema = z.enum([
  "movie",
  "series",
  "season",
  "episode",
  "short",
  "trailer",
  "audio",
]);

export const CastCrewItemSchema = z
  .object({
    name: z.string().min(1).max(128),
    role: z.string().min(1).max(64),
  })
  .strict();

export const TitleWriteSchema = z
  .object({
    slug: z.string().min(1).max(160),
    type: TitleTypeSchema,
    parentTitleId: z.string().uuid().nullable().optional(),
    title: z.string().min(1).max(255),
    synopsis: z.string().nullable().optional(),
    maturityRating: z.string().min(1).max(16),
    genres: z.array(z.string().min(1).max(64)).optional(),
    castCrew: z.array(CastCrewItemSchema).optional(),
    relatedTitleIds: z.array(z.string().uuid()).optional(),
    version: z.number().int().min(1).optional(),
  })
  .strict();

export const TitleUpdateSchema = TitleWriteSchema.extend({
  version: z.number().int().min(1),
}).strict();

export const TitleTransitionSchema = z
  .object({
    targetStatus: z.enum([
      "review",
      "approved",
      "scheduled",
      "published",
      "archived",
      "draft",
    ]),
    publishAt: z.string().datetime().optional(),
  })
  .strict();

export const TerritoryRightUpsertSchema = z
  .object({
    countryCode: z.string().length(2),
    accessType: z.enum(["svod", "tvod", "avod", "free"]).default("svod"),
    validFrom: z.string().datetime().optional(),
    validUntil: z.string().datetime().nullable().optional(),
    isAllowed: z.boolean().default(true),
  })
  .strict();

export const ExperienceUpdateSchema = z
  .object({
    platform: z.enum(["all", "web", "mobile", "desktop", "tv"]),
    layoutJson: z.record(z.string(), z.unknown()),
    publish: z.boolean().default(false),
  })
  .strict();

export const CatalogQuerySchema = z.object({
  type: TitleTypeSchema.optional(),
  maturity: z.string().max(16).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const SearchQuerySchema = z.object({
  q: z.string().min(1).max(200),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const HomeQuerySchema = z.object({
  platform: z.enum(["web", "mobile", "desktop", "tv"]).optional(),
  profileId: z.string().uuid().optional(),
});

export const AdminTitlesQuerySchema = z.object({
  status: z.enum(["draft", "review", "approved", "scheduled", "published", "archived"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const AdminExperienceQuerySchema = z.object({
  platform: z.enum(["all", "web", "mobile", "desktop", "tv"]).default("all"),
});

export const UuidParamSchema = z.object({
  id: z.string().uuid(),
});

export const SlugParamSchema = z.object({
  slug: z.string().min(1).max(160),
});

export const TitleDetailQuerySchema = z.object({
  profileId: z.string().uuid().optional(),
});

export const CollectionWriteSchema = z
  .object({
    slug: z.string().min(1).max(160),
    title: z.string().min(1).max(255),
    kind: z.string().min(1).max(32),
    sortOrder: z.number().int().default(0),
    isActive: z.boolean().default(true),
    titleIds: z.array(z.string().uuid()).default([]),
  })
  .strict();
