import { z } from "zod";

export const TitleTypeSchema = z.enum([
  "movie",
  "series",
  "season",
  "episode",
  "short",
  "trailer",
  "audio",
  "live_tv",
]);

export const CastCrewItemSchema = z
  .object({
    name: z.string().min(1).max(128),
    role: z.string().min(1).max(64),
  })
  .strict();

// Media Assets & Quality lists (stored as jsonb on titles so every source
// travels with the title record and stays editable without a join).
export const VideoSourceSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    name: z.string().trim().min(1).max(160),
    url: z.string().trim().max(2048),
    isAffiliate: z.boolean().default(false),
    language: z.string().trim().max(32).default(""),
    quality: z.string().trim().max(32).default(""),
    dateAdded: z.string().trim().max(40).default(""),
    downloadUrl: z.string().trim().max(2048).default(""),
  })
  .strict();

export const UploadSourceSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    label: z.string().trim().min(1).max(160),
    fileName: z.string().trim().max(260).optional(),
    storageKey: z.string().trim().max(512).optional(),
    url: z.string().trim().max(2048).optional(),
  })
  .strict();

export const ArtworkSourceSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    kind: z.enum(["poster", "landscape", "tv_artwork", "thumbnail", "backdrop"]),
    label: z.string().trim().max(160).default(""),
    url: z.string().trim().min(1).max(2048),
  })
  .strict();

export const TitleWriteSchema = z
  .object({
    slug: z.string().min(1).max(160),
    type: TitleTypeSchema,
    parentTitleId: z.string().uuid().nullable().optional(),
    parentSlug: z.string().trim().min(1).max(160).optional(),
    seasonNumber: z.number().int().min(0).nullable().optional(),
    episodeNumber: z.number().int().min(0).nullable().optional(),
    title: z.string().min(1).max(255),
    synopsis: z.string().nullable().optional(),
    maturityRating: z.string().min(1).max(16),
    genres: z.array(z.string().min(1).max(64)).optional(),
    castCrew: z.array(CastCrewItemSchema).optional(),
    relatedTitleIds: z.array(z.string().uuid()).optional(),
    // Live TV channel fields (CR-032 deep-scan fix).
    streamUrl: z.string().url().max(2048).nullable().optional(),
    channelNumber: z.string().min(1).max(32).nullable().optional(),
    // TMDb-aligned descriptive metadata (see TitleMetadataDto). Optional on
    // every write path so manual, CSV, and provider imports share one model.
    year: z.number().int().min(1900).max(2100).nullable().optional(),
    releaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    lastAirDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    runtimeMinutes: z.number().int().min(0).max(100000).nullable().optional(),
    rating: z.number().min(0).max(10).nullable().optional(),
    voteCount: z.number().int().min(0).nullable().optional(),
    tmdbId: z.string().trim().min(1).max(32).nullable().optional(),
    imdbId: z
      .string()
      .trim()
      .regex(/^tt\d+$/)
      .max(32)
      .nullable()
      .optional(),
    tagline: z.string().max(500).nullable().optional(),
    originalTitle: z.string().min(1).max(255).nullable().optional(),
    originalLanguage: z.string().trim().min(1).max(16).nullable().optional(),
    releaseStatus: z.string().trim().min(1).max(64).nullable().optional(),
    posterUrl: z.string().url().max(2048).nullable().optional(),
    backdropUrl: z.string().url().max(2048).nullable().optional(),
    homepage: z.string().url().max(2048).nullable().optional(),
    budget: z.number().int().min(0).nullable().optional(),
    revenue: z.number().int().min(0).nullable().optional(),
    popularity: z.number().min(0).nullable().optional(),
    originCountries: z.array(z.string().trim().min(1).max(8)).max(20).optional(),
    languages: z.array(z.string().trim().min(1).max(16)).max(20).optional(),
    productionCompanies: z.array(z.string().min(1).max(128)).max(50).optional(),
    productionCountries: z.array(z.string().min(1).max(128)).max(50).optional(),
    spokenLanguages: z.array(z.string().min(1).max(64)).max(20).optional(),
    collectionName: z.string().min(1).max(255).nullable().optional(),
    numberOfSeasons: z.number().int().min(0).nullable().optional(),
    numberOfEpisodes: z.number().int().min(0).nullable().optional(),
    inProduction: z.boolean().nullable().optional(),
    networks: z.array(z.string().min(1).max(128)).max(50).optional(),
    // Content Studio metadata & assets extras (Dec 2026).
    author: z.string().trim().max(160).nullable().optional(),
    excerpt: z.string().max(2000).nullable().optional(),
    thumbnailUrl: z.string().trim().max(2048).nullable().optional(),
    seoDescription: z.string().max(1000).nullable().optional(),
    trailerUrl: z.string().trim().max(2048).nullable().optional(),
    viewCount: z.number().int().min(0).nullable().optional(),
    notificationEnabled: z.boolean().nullable().optional(),
    upcoming: z.boolean().nullable().optional(),
    adsEnabled: z.boolean().nullable().optional(),
    censorRating: z.string().trim().max(16).nullable().optional(),
    tagIds: z.array(z.string().uuid()).max(100).optional(),
    // CR-036: per-item taxonomy copied from Person > Category/Tag. categoryId
    // is a single Category FK; collectionIds sync canonical collection_items.
    categoryId: z.string().uuid().nullable().optional(),
    collectionIds: z.array(z.string().uuid()).max(100).optional(),
    relatedProductIds: z.array(z.string().trim().min(1).max(120)).max(100).optional(),
    assetSourceMode: z.enum(["upload", "embed", "url"]).optional(),
    videoSources: z.array(VideoSourceSchema).max(100).optional(),
    audioSources: z.array(UploadSourceSchema).max(100).optional(),
    subtitleSources: z.array(UploadSourceSchema).max(100).optional(),
    artworkSources: z.array(ArtworkSourceSchema).max(200).optional(),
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

export const ExperiencePlatformSchema = z.enum(["all", "web", "mobile", "desktop", "tv"]);

export const ExperiencePageSlugSchema = z.string().trim().min(1).max(80);

export const ExperienceUpdateSchema = z
  .object({
    platform: ExperiencePlatformSchema,
    pageSlug: ExperiencePageSlugSchema.default("home"),
    layoutJson: z.record(z.string(), z.unknown()),
    publish: z.boolean().default(false),
  })
  .strict();

export const ExperienceRollbackSchema = z
  .object({
    versionId: z.string().uuid(),
  })
  .strict();

export const ExperienceNavItemSchema = z
  .object({
    id: z.string().min(1).max(80),
    parentId: z.string().min(1).max(80).nullable().optional(),
    label: z.string().min(1).max(100),
    targetPageSlug: ExperiencePageSlugSchema,
    icon: z.string().trim().min(1).max(500).nullable().optional(),
    sortOrder: z.number().int(),
    isActive: z.boolean(),
    platforms: z.array(ExperiencePlatformSchema),
  })
  .strict();

export const ExperienceHeaderActionSchema = z
  .object({
    id: z.string().min(1).max(80),
    kind: z.enum(["search", "library", "playlist", "account", "custom"]),
    label: z.string().min(1).max(80),
    href: z.string().max(500).optional(),
    enabled: z.boolean(),
    sortOrder: z.number().int().optional(),
  })
  .strict();

export const ExperienceHeaderConfigSchema = z
  .object({
    logoShape: z.enum(["square", "rectangle"]),
    logoUrl: z.string().max(500).optional(),
    logoText: z.string().max(120),
    logoAlt: z.string().max(120).optional(),
    logoHref: z.string().max(500).optional(),
    styleVariant: z.enum(["solid", "transparent_overlay", "sticky"]),
    alignment: z.enum(["left", "center"]).optional(),
    heightPx: z.number().int().min(48).max(120).optional(),
    actions: z.array(ExperienceHeaderActionSchema),
  })
  .strict();

export const ExperienceNavigationUpdateSchema = z
  .object({
    platform: ExperiencePlatformSchema,
    items: z.array(ExperienceNavItemSchema),
    header: ExperienceHeaderConfigSchema.optional(),
    publish: z.boolean().default(false),
  })
  .strict();

export const ExperienceLayoutExportQuerySchema = z.object({
  platform: ExperiencePlatformSchema.optional(),
  pageSlug: ExperiencePageSlugSchema.optional(),
});

export const ExperienceLayoutBundlePageSchema = z.object({
  pageSlug: ExperiencePageSlugSchema,
  platform: ExperiencePlatformSchema,
  status: z.enum(["draft", "published"]).default("draft"),
  layoutJson: z.record(z.string(), z.unknown()),
});

export const ExperienceLayoutBundleNavigationSchema = z.object({
  platform: ExperiencePlatformSchema,
  status: z.enum(["draft", "published"]).default("draft"),
  items: z.array(ExperienceNavItemSchema),
  header: ExperienceHeaderConfigSchema.optional(),
});

export const ExperienceLayoutBundleSchema = z.object({
  format: z.literal("tongdontv.experience.layout"),
  version: z.literal(1),
  exportedAt: z.string().optional(),
  scope: z
    .object({
      platform: ExperiencePlatformSchema.optional(),
      pageSlug: ExperiencePageSlugSchema.optional(),
    })
    .optional(),
  pages: z.array(ExperienceLayoutBundlePageSchema).max(200),
  navigation: z.array(ExperienceLayoutBundleNavigationSchema).max(20),
});

export const ExperienceLayoutImportSchema = z
  .object({
    bundle: ExperienceLayoutBundleSchema,
    mode: z.enum(["merge", "replace"]).default("merge"),
    publish: z.boolean().optional(),
  })
  .strict();

export const ExperienceThemePresetSchema = z
  .object({
    presetName: z.string().min(1).max(80),
    accentColor: z.string().min(1).max(32),
    surfaceMode: z.enum(["dark", "light"]),
    bannerText: z.string().max(500),
    bannerHref: z.string().max(500).optional(),
  })
  .strict();

export const ExperiencePopupSchema = z
  .object({
    id: z.string().min(1).max(80),
    title: z.string().min(1).max(160),
    message: z.string().min(1).max(1000),
    ctaLabel: z.string().max(80),
    ctaHref: z.string().max(500),
    validFrom: z.string().datetime().nullable().optional(),
    validUntil: z.string().datetime().nullable().optional(),
    isActive: z.boolean(),
  })
  .strict();

export const ExperienceFooterLinkSchema = z
  .object({
    id: z.string().min(1).max(80),
    label: z.string().min(1).max(100),
    href: z.string().min(1).max(500),
  })
  .strict();

export const ExperienceFooterColumnSchema = z
  .object({
    id: z.string().min(1).max(80),
    title: z.string().min(1).max(100),
    links: z.array(ExperienceFooterLinkSchema),
  })
  .strict();

export const ExperienceFooterConfigSchema = z
  .object({
    companyName: z.string().max(120),
    companyDescription: z.string().max(600),
    copyrightText: z.string().max(300),
    columns: z.array(ExperienceFooterColumnSchema),
    socialLinks: z.array(ExperienceFooterLinkSchema).optional(),
  })
  .strict();

export const ExperienceAppearanceUpdateSchema = z
  .object({
    platform: ExperiencePlatformSchema,
    theme: ExperienceThemePresetSchema,
    popups: z.array(ExperiencePopupSchema),
    footer: ExperienceFooterConfigSchema.optional(),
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

export const BootstrapQuerySchema = z.object({
  platform: z.enum(["web", "mobile", "desktop", "tv"]).optional(),
  pageSlug: ExperiencePageSlugSchema.default("home"),
  profileId: z.string().uuid().optional(),
});

export const AdminTitlesQuerySchema = z.object({
  status: z.enum(["draft", "review", "approved", "scheduled", "published", "archived"]).optional(),
  // Repeatable (`?type=series&type=episode`) or comma-separated (`?type=series,episode`);
  // OR semantics across the listed types (CR-032 per-media libraries).
  type: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((value) => {
      if (value === undefined) return undefined;
      const values = (Array.isArray(value) ? value : [value])
        .flatMap((entry) => entry.split(","))
        .map((entry) => entry.trim())
        .filter(Boolean);
      return values.length > 0 ? values : undefined;
    })
    .pipe(z.array(TitleTypeSchema).optional()),
  parentTitleId: z.string().uuid().optional(),
  seriesId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const BulkDeleteTitlesSchema = z
  .object({
    ids: z.array(z.string().uuid()).min(1).max(500),
  })
  .strict();

export const BulkTransitionTitlesSchema = z
  .object({
    ids: z.array(z.string().uuid()).min(1).max(500),
    targetStatus: z.enum(["review", "approved", "scheduled", "published", "draft"]),
    publishAt: z.string().datetime().optional(),
  })
  .strict();

export const BulkTerritoryRightsSchema = z
  .object({
    ids: z.array(z.string().uuid()).min(1).max(500),
    countryCodes: z
      .array(
        z
          .string()
          .trim()
          .regex(/^[A-Za-z]{2}$/, "Country code must be 2 letters (e.g. US)")
          .transform((v) => v.toUpperCase()),
      )
      .min(1)
      .max(50),
    accessType: z.enum(["svod", "tvod", "avod", "free"]).default("svod"),
    validFrom: z.string().datetime().optional(),
    validUntil: z.string().datetime().nullable().optional(),
    isAllowed: z.boolean().default(true),
  })
  .strict();

export const CsvImportTitlesSchema = z
  .object({
    // Per-row validation happens in the service (deep-scan fix): a bad row
    // becomes a per-row `error` result instead of failing the whole batch
    // with a single 400. The array-level cap still guards payload size.
    rows: z.array(z.unknown()).min(1).max(500),
  })
  .strict();

export const AdminExperienceQuerySchema = z.object({
  platform: ExperiencePlatformSchema.default("all"),
  pageSlug: ExperiencePageSlugSchema.default("home"),
});

export const AdminExperiencePagesQuerySchema = z.object({
  platform: ExperiencePlatformSchema.optional(),
});

export const ExperiencePageCreateSchema = z
  .object({
    pageName: z.string().trim().min(1).max(120),
    pageSlug: ExperiencePageSlugSchema,
    description: z.string().max(500).optional(),
    thumbnailUrl: z.string().max(500).optional(),
    seoTitle: z.string().max(160).optional(),
    platform: ExperiencePlatformSchema.default("all"),
    starterWidgetType: z
      .enum(["main_banner", "main_card_slider", "vertical_thumbnail_banner", "simple_banner", "live_tv_guide", "blank"])
      .optional(),
    publish: z.boolean().default(false),
  })
  .strict();

export const ExperiencePageDeleteQuerySchema = z.object({
  platform: ExperiencePlatformSchema.optional(),
});

export const AdminExperiencePlatformQuerySchema = z.object({
  platform: ExperiencePlatformSchema.default("all"),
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

export const MetadataImportSourceSchema = z.enum(["tmdb", "omdb"]);

export const MetadataImportSearchSchema = z
  .object({
    source: MetadataImportSourceSchema,
    query: z.string().trim().min(1).max(200),
    year: z.number().int().min(1900).max(2100).optional(),
    // Optional media filter from the Movie/TV tab: restricts the upstream
    // search (TMDb /search/movie|tv, OMDb type=movie|series) server-side.
    mediaType: z.enum(["movie", "series"]).optional(),
  })
  .strict();

export const MetadataImportSchema = z
  .object({
    source: MetadataImportSourceSchema,
    externalId: z.string().trim().min(1).max(64),
    mediaType: z.enum(["movie", "series"]).optional(),
    includeSeasonsAndEpisodes: z.boolean().optional(),
  })
  .strict();

// Bulk id import: a textarea/CSV of TMDb ids (optionally `movie:123` /
// `tv:456` hints) or OMDb `tt…` ids, imported one-by-one server-side into
// drafts with per-id results (mirrors the CSV titles import shape).
export const MetadataBulkImportItemSchema = z
  .object({
    externalId: z.string().trim().min(1).max(64),
    mediaType: z.enum(["movie", "series"]).optional(),
  })
  .strict();

export const MetadataBulkImportSchema = z
  .object({
    source: MetadataImportSourceSchema,
    items: z.array(MetadataBulkImportItemSchema).min(1).max(100),
  })
  .strict();

// CR-040: Live TV schedule queries and per-channel programme replacement.
export const LiveTvScheduleQuerySchema = z
  .object({
    from: z.string().datetime({ offset: true }).optional(),
    to: z.string().datetime({ offset: true }).optional(),
    channel: z.string().trim().min(1).max(160).optional(),
  })
  .strict();

export const AdminLiveTvScheduleQuerySchema = z
  .object({
    channelId: z.string().uuid(),
  })
  .strict();

export const LiveTvProgrammeInputSchema = z
  .object({
    title: z.string().trim().min(1).max(255),
    description: z.string().max(4000).optional(),
    episode: z.string().trim().max(80).nullable().optional(),
    start: z.string().datetime({ offset: true }),
    end: z.string().datetime({ offset: true }),
    isMovie: z.boolean().optional(),
  })
  .strict()
  .refine(
    (programme) => new Date(programme.start).getTime() < new Date(programme.end).getTime(),
    { message: "Programme end must be after start", path: ["end"] },
  );

export const LiveTvScheduleReplaceSchema = z
  .object({
    channelId: z.string().uuid(),
    programmes: z.array(LiveTvProgrammeInputSchema).max(500),
  })
  .strict();
