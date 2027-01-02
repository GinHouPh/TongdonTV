import crypto from "node:crypto";
import {
  canTransitionEditorialStatus,
  evaluatePublishBlockers,
  maturityRank,
  slugifyImportTitle,
  type ConsumerCatalogTitle,
  type EditorialStatus,
  type ExperienceRailConfig,
  type MetadataImportMediaType,
  type MetadataImportSource,
  type MediaStorageClient,
  resolveStorageConfig,
  S3MediaStorageClient,
} from "@tongdontv/services/content";
import {
  MetadataImportClient,
  type MetadataImportFetch,
} from "./metadata-import.client.js";
import {
  hasRequiredRole,
  redactAuditMetadata,
  type AccessTokenClaims,
} from "@tongdontv/services/identity";
import { AppError } from "../../core/errors.js";
import { TitleWriteSchema } from "./content.schema.js";
import type {
  CastCrewMember,
  ContentRepository,
  ContentTitleRecord,
  ExperienceConfigRecord,
  ExperienceFooterConfigRecord,
  ExperienceHeaderConfigRecord,
  ExperienceNavItemRecord,
  ExperiencePopupRecord,
  ExperienceThemePresetRecord,
  LiveTvProgrammeInput,
  LiveTvProgrammeRecord,
  TitleMetadataFields,
} from "./content.repository.js";

export type { TitleMetadataFields } from "./content.repository.js";

const EDITOR_ROLES = ["content_editor", "reviewer_publisher", "super_admin"];
const PUBLISHER_ROLES = ["reviewer_publisher", "super_admin"];
const EXPERIENCE_ADMIN_ROLES = ["content_editor", "super_admin"];

const SECTION_TYPES = new Set([
  "main_banner",
  "main_card_slider",
  "vertical_thumbnail_banner",
  "simple_banner",
  "collection_rail",
  "collection_grid",
  "top_ten_slider",
  "genre_tag_widget",
  "persons_card_rail",
  "tvshow_season",
  "tvshow_tab",
  "continue_watching",
  "hero_banner",
  "hero_carousel",
  "promo_banner",
  "category_filter_bar",
  "live_tv_guide",
] as const);

const CARD_STYLES = new Set(["portrait", "landscape_16_9", "top_10_ranked"] as const);
const DISPLAY_MODES = new Set(["slider", "grid", "tabs", "list"] as const);

interface ParsedSectionConfig {
  id: string;
  type:
    | "main_banner"
    | "main_card_slider"
    | "vertical_thumbnail_banner"
    | "simple_banner"
    | "collection_rail"
    | "collection_grid"
    | "top_ten_slider"
    | "genre_tag_widget"
    | "persons_card_rail"
    | "tvshow_season"
    | "tvshow_tab"
    | "continue_watching"
    | "hero_banner"
    | "hero_carousel"
    | "promo_banner"
    | "category_filter_bar"
    | "live_tv_guide";
  title: string;
  layoutVariant?: string | undefined;
  cardStyle?: "portrait" | "landscape_16_9" | "top_10_ranked" | undefined;
  collectionId?: string | null | undefined;
  titleIds?: string[] | undefined;
  parentTitleId?: string | null | undefined;
  genres?: string[] | undefined;
  tags?: string[] | undefined;
  persons?: Array<{ name: string; role?: string; avatarUrl?: string }> | undefined;
  showRankNumbers?: boolean | undefined;
  autoForSignedIn?: boolean | undefined;
  showViewAll?: boolean | undefined;
  viewAllLabel?: string | undefined;
  viewAllHref?: string | undefined;
  maxItems?: number | undefined;
  displayMode?: "slider" | "grid" | "tabs" | "list" | undefined;
  headline?: string | undefined;
  subheadline?: string | undefined;
  ctaLabel?: string | undefined;
  ctaHref?: string | undefined;
  artworkUrl?: string | undefined;
}

const DEFAULT_APPEARANCE_THEME: ExperienceThemePresetRecord = {
  presetName: "Editorial Crimson Dark",
  accentColor: "#D90429",
  surfaceMode: "dark",
  bannerText: "",
};

const DEFAULT_HEADER_CONFIG: ExperienceHeaderConfigRecord = {
  logoShape: "rectangle",
  logoText: "TongdonTV",
  logoHref: "/",
  styleVariant: "solid",
  alignment: "left",
  heightPx: 64,
  actions: [
    { id: "act-search", kind: "search", label: "Search", href: "/search", enabled: true, sortOrder: 0 },
    { id: "act-library", kind: "library", label: "Library", href: "/browse", enabled: true, sortOrder: 1 },
    { id: "act-playlist", kind: "playlist", label: "Playlist", href: "/profiles", enabled: true, sortOrder: 2 },
    { id: "act-account", kind: "account", label: "Account", href: "/account", enabled: true, sortOrder: 3 },
  ],
};

const DEFAULT_FOOTER_CONFIG: ExperienceFooterConfigRecord = {
  companyName: "TongdonTV",
  companyDescription: "Multi-screen OTT streaming platform.",
  copyrightText: "© 2026 TongdonTV. All rights reserved.",
  columns: [],
  socialLinks: [],
};

function buildPagination(total: number, page: number, limit: number) {
  return {
    total,
    page,
    limit,
    pages: total === 0 ? 0 : Math.ceil(total / limit),
  };
}

const TITLE_METADATA_KEYS = [
  "seasonNumber",
  "episodeNumber",
  "year",
  "releaseDate",
  "lastAirDate",
  "runtimeMinutes",
  "rating",
  "voteCount",
  "tmdbId",
  "imdbId",
  "tagline",
  "originalTitle",
  "originalLanguage",
  "releaseStatus",
  "posterUrl",
  "backdropUrl",
  "homepage",
  "budget",
  "revenue",
  "popularity",
  "originCountries",
  "languages",
  "productionCompanies",
  "productionCountries",
  "spokenLanguages",
  "collectionName",
  "numberOfSeasons",
  "numberOfEpisodes",
  "inProduction",
  "networks",
  "author",
  "excerpt",
  "thumbnailUrl",
  "seoDescription",
  "trailerUrl",
  "viewCount",
  "notificationEnabled",
  "upcoming",
  "adsEnabled",
  "censorRating",
  "tagIds",
  "categoryId",
  "collectionIds",
  "relatedProductIds",
  "assetSourceMode",
  "videoSources",
  "audioSources",
  "subtitleSources",
  "artworkSources",
] as const;

/** Copies only the defined metadata fields from a write payload. */
function pickTitleMetadata(input: TitleMetadataFields): TitleMetadataFields {
  const out: TitleMetadataFields = {};
  for (const key of TITLE_METADATA_KEYS) {
    const value = input[key];
    if (value !== undefined) (out as Record<string, unknown>)[key] = value;
  }
  return out;
}

/**
 * Maps a provider import draft onto the structured metadata columns. The
 * draft type (services package) carries the same TMDb field names; only
 * defined values are forwarded so absent facts stay NULL rather than 0.
 */
function draftMetadataFields(draft: {
  source: string;
  externalId: string;
}): TitleMetadataFields {
  const source = draft as Record<string, unknown>;
  const out: TitleMetadataFields = {};
  for (const key of TITLE_METADATA_KEYS) {
    const value = source[key];
    if (value !== undefined) (out as Record<string, unknown>)[key] = value;
  }
  if (draft.source === "tmdb" && draft.externalId) out.tmdbId = draft.externalId;
  return out;
}

function serializeTitleSummary(t: ContentTitleRecord) {
  return {
    id: t.id,
    slug: t.slug,
    type: t.type,
    parentTitleId: t.parentTitleId,
    seasonNumber: t.seasonNumber,
    episodeNumber: t.episodeNumber,
    title: t.title,
    synopsis: t.synopsis,
    maturityRating: t.maturityRating,
    genres: t.genres,
    castCrew: t.castCrew,
    relatedTitleIds: t.relatedTitleIds,
    streamUrl: t.streamUrl,
    channelNumber: t.channelNumber,
    metadata: {
      year: t.year,
      releaseDate: t.releaseDate,
      lastAirDate: t.lastAirDate,
      runtimeMinutes: t.runtimeMinutes,
      rating: t.rating,
      voteCount: t.voteCount,
      tmdbId: t.tmdbId,
      imdbId: t.imdbId,
      tagline: t.tagline,
      originalTitle: t.originalTitle,
      originalLanguage: t.originalLanguage,
      releaseStatus: t.releaseStatus,
      posterUrl: t.posterUrl,
      backdropUrl: t.backdropUrl,
      homepage: t.homepage,
      budget: t.budget,
      revenue: t.revenue,
      popularity: t.popularity,
      originCountries: t.originCountries,
      languages: t.languages,
      productionCompanies: t.productionCompanies,
      productionCountries: t.productionCountries,
      spokenLanguages: t.spokenLanguages,
      collectionName: t.collectionName,
      numberOfSeasons: t.numberOfSeasons,
      numberOfEpisodes: t.numberOfEpisodes,
      inProduction: t.inProduction,
      networks: t.networks,
      author: t.author,
      excerpt: t.excerpt,
      thumbnailUrl: t.thumbnailUrl,
      seoDescription: t.seoDescription,
      trailerUrl: t.trailerUrl,
      viewCount: t.viewCount,
      notificationEnabled: t.notificationEnabled,
      upcoming: t.upcoming,
      adsEnabled: t.adsEnabled,
      censorRating: t.censorRating,
      tagIds: t.tagIds,
      categoryId: t.categoryId,
      // collectionIds is projected by serializeWithCollections(); the
      // placeholder below is overwritten there. Default [] keeps the
      // metadata shape stable for every other serializer caller.
      collectionIds: [] as string[],
      relatedProductIds: t.relatedProductIds,
      assetSourceMode: t.assetSourceMode,
      videoSources: t.videoSources,
      audioSources: t.audioSources,
      subtitleSources: t.subtitleSources,
      artworkSources: t.artworkSources,
    },
  };
}

/** CR-040: serializes one programme in the public/admin schedule shapes. */
function serializeLiveTvProgramme(p: LiveTvProgrammeRecord) {
  return {
    id: p.id,
    title: p.title,
    description: p.description,
    episode: p.episode,
    start: p.startsAt.toISOString(),
    end: p.endsAt.toISOString(),
    isMovie: p.isMovie,
  };
}

/** Channel metadata shared by the public and admin schedule endpoints. */
function serializeLiveTvChannelFields(channel: ContentTitleRecord) {
  return {
    slug: channel.slug,
    name: channel.title,
    channelNumber: channel.channelNumber,
    streamUrl: channel.streamUrl,
    category: channel.genres[0] ?? "Live",
    genres: channel.genres,
    artworkUrl: channel.backdropUrl ?? channel.thumbnailUrl ?? channel.posterUrl ?? null,
  };
}

function serializePublicLiveTvChannel(channel: ContentTitleRecord, programmes: LiveTvProgrammeRecord[]) {
  return {
    id: channel.id,
    ...serializeLiveTvChannelFields(channel),
    programmes: programmes.map(serializeLiveTvProgramme),
  };
}

function serializeAdminLiveTvSchedule(channel: ContentTitleRecord, programmes: LiveTvProgrammeRecord[]) {
  return {
    data: {
      channelId: channel.id,
      ...serializeLiveTvChannelFields(channel),
      programmes: programmes.map(serializeLiveTvProgramme),
    },
  };
}

const LIVE_TV_DEFAULT_WINDOW_BEFORE_MS = 2 * 60 * 60 * 1000;
const LIVE_TV_DEFAULT_WINDOW_AFTER_MS = 26 * 60 * 60 * 1000;

function serializeTitleDetail(t: ContentTitleRecord) {
  return {
    ...serializeTitleSummary(t),
    editorialStatus: t.editorialStatus,
    publishAt: t.publishAt ? t.publishAt.toISOString() : null,
    version: t.version,
  };
}

/**
 * CR-036: projects canonical `collection_items` membership onto
 * `metadata.collectionIds` (synced by the service on title writes). The
 * spread overrides the `[]` placeholder from serializeTitleSummary.
 */
async function serializeWithCollections(
  record: ContentTitleRecord,
  repository: ContentRepository,
): Promise<ReturnType<typeof serializeTitleDetail>> {
  const map = await repository.getCollectionIdsByTitleIds([record.id]);
  const summary = serializeTitleSummary(record);
  return {
    ...serializeTitleDetail(record),
    metadata: { ...summary.metadata, collectionIds: map.get(record.id) ?? [] },
  };
}

async function serializeListWithCollections(
  records: ContentTitleRecord[],
  repository: ContentRepository,
): Promise<Array<ReturnType<typeof serializeTitleDetail>>> {
  const map = await repository.getCollectionIdsByTitleIds(records.map((r) => r.id));
  return records.map((record) => {
    const summary = serializeTitleSummary(record);
    return {
      ...serializeTitleDetail(record),
      metadata: { ...summary.metadata, collectionIds: map.get(record.id) ?? [] },
    };
  });
}

/**
 * CR-036 validation: referenced category/collections must exist before a
 * title write lands (a dangling id would otherwise surface as an FK error
 * or silently-empty membership). Mirrors the Person category check.
 *
 * CR-037: genres are assignment-only on title writes — every assigned name
 * must be a managed genre (created from the library menus). Unknown names
 * are rejected instead of being silently stored as free-text.
 */
async function validateTitleTaxonomy(
  repository: ContentRepository,
  metadata: Pick<TitleMetadataFields, "categoryId" | "collectionIds"> & {
    genres?: string[] | undefined;
  },
): Promise<void> {
  if (metadata.categoryId) {
    const exists = await repository.categoryExists(metadata.categoryId);
    if (!exists) {
      throw new AppError(400, "ERR_VALIDATION", `Category ${metadata.categoryId} does not exist`, {
        issues: [{ path: "categoryId", message: "Category does not exist" }],
      });
    }
  }
  if (metadata.collectionIds && metadata.collectionIds.length > 0) {
    const all = await repository.listCollections();
    const known = new Set(all.map((c) => c.id));
    const unknown = metadata.collectionIds.filter((id) => !known.has(id));
    if (unknown.length > 0) {
      throw new AppError(
        400,
        "ERR_VALIDATION",
        `Unknown collection id(s): ${unknown.join(", ")}`,
        { issues: [{ path: "collectionIds", message: "Collection does not exist" }] },
      );
    }
  }
  if (metadata.genres && metadata.genres.length > 0) {
    const known = new Set(await repository.listGenreNames());
    const unknown = metadata.genres.filter((g) => !known.has(g));
    if (unknown.length > 0) {
      throw new AppError(
        400,
        "ERR_VALIDATION",
        `Unknown genre(s): ${unknown.join(", ")}. Create the genre from the library menu first (CR-037).`,
        { issues: [{ path: "genres", message: "Genre is not a managed genre" }] },
      );
    }
  }
}

export interface ExperiencePageMetaRecord {
  pageName?: string;
  description?: string;
  thumbnailUrl?: string;
  seoTitle?: string;
}

function parseExperiencePageMeta(raw: unknown): ExperiencePageMetaRecord | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const rec = raw as Record<string, unknown>;
  const meta: ExperiencePageMetaRecord = {
    ...(typeof rec.pageName === "string" && rec.pageName.trim() ? { pageName: rec.pageName.trim() } : {}),
    ...(typeof rec.description === "string" && rec.description.trim()
      ? { description: rec.description.trim() }
      : {}),
    ...(typeof rec.thumbnailUrl === "string" && rec.thumbnailUrl.trim()
      ? { thumbnailUrl: rec.thumbnailUrl.trim() }
      : {}),
    ...(typeof rec.seoTitle === "string" && rec.seoTitle.trim() ? { seoTitle: rec.seoTitle.trim() } : {}),
  };
  return Object.keys(meta).length > 0 ? meta : undefined;
}

function parseExperienceLayout(layoutJson: Record<string, unknown>): {
  pageMeta?: ExperiencePageMetaRecord;
  hero: Record<string, unknown> | null;
  rails: ExperienceRailConfig[];
  sections: ParsedSectionConfig[];
  allTitleIds: string[];
  allCollectionIds: string[];
} {
  const pageMeta = parseExperiencePageMeta(layoutJson.pageMeta);
  const hero =
    layoutJson.hero && typeof layoutJson.hero === "object"
      ? (layoutJson.hero as Record<string, unknown>)
      : null;
  const rawRails = Array.isArray(layoutJson.rails) ? layoutJson.rails : [];
  const rawSections = Array.isArray(layoutJson.sections) ? layoutJson.sections : null;
  const allTitleIds: string[] = [];
  const allCollectionIds: string[] = [];

  if (hero && typeof hero.titleId === "string") {
    allTitleIds.push(hero.titleId);
  }

  const rails: ExperienceRailConfig[] = [];
  for (const r of rawRails) {
    if (!r || typeof r !== "object") continue;
    const rec = r as Record<string, unknown>;
    const id = typeof rec.id === "string" ? rec.id : "00000000-0000-4000-8000-000000000000";
    const title = typeof rec.title === "string" ? rec.title : "Featured";
    const titleIds = Array.isArray(rec.titleIds)
      ? rec.titleIds.filter((item): item is string => typeof item === "string")
      : [];
    allTitleIds.push(...titleIds);
    rails.push({ id, title, titleIds });
  }

  const sections: ParsedSectionConfig[] = [];
  if (rawSections) {
    for (const s of rawSections) {
      if (!s || typeof s !== "object") continue;
      const rec = s as Record<string, unknown>;
      const id = typeof rec.id === "string" && rec.id.length > 0 ? rec.id : crypto.randomUUID();
      const rawType = typeof rec.type === "string" ? rec.type : "collection_rail";
      const type = SECTION_TYPES.has(rawType as ParsedSectionConfig["type"])
        ? (rawType as ParsedSectionConfig["type"])
        : "collection_rail";
      const title = typeof rec.title === "string" ? rec.title : "";
      const rawCardStyle = typeof rec.cardStyle === "string" ? rec.cardStyle : undefined;
      const cardStyle =
        rawCardStyle && CARD_STYLES.has(rawCardStyle as NonNullable<ParsedSectionConfig["cardStyle"]>)
          ? (rawCardStyle as ParsedSectionConfig["cardStyle"])
          : undefined;
      const collectionId = typeof rec.collectionId === "string" && rec.collectionId.length > 0
        ? rec.collectionId
        : null;
      if (collectionId) allCollectionIds.push(collectionId);
      const parentTitleId = typeof rec.parentTitleId === "string" && rec.parentTitleId.length > 0
        ? rec.parentTitleId
        : null;
      if (parentTitleId) allTitleIds.push(parentTitleId);
      const titleIds = Array.isArray(rec.titleIds)
        ? rec.titleIds.filter((item): item is string => typeof item === "string")
        : [];
      allTitleIds.push(...titleIds);
      const genres = Array.isArray(rec.genres)
        ? rec.genres.filter((item): item is string => typeof item === "string")
        : undefined;
      const tags = Array.isArray(rec.tags)
        ? rec.tags.filter((item): item is string => typeof item === "string")
        : undefined;
      const persons = Array.isArray(rec.persons)
        ? rec.persons.filter(
            (p): p is { name: string; role?: string; avatarUrl?: string } =>
              typeof p === "object" && p !== null && typeof (p as { name?: unknown }).name === "string",
          )
        : undefined;
      const rawDisplayMode = typeof rec.displayMode === "string" ? rec.displayMode : undefined;
      const displayMode =
        rawDisplayMode && DISPLAY_MODES.has(rawDisplayMode as NonNullable<ParsedSectionConfig["displayMode"]>)
          ? (rawDisplayMode as ParsedSectionConfig["displayMode"])
          : undefined;

      sections.push({
        id,
        type,
        title,
        ...(typeof rec.layoutVariant === "string" ? { layoutVariant: rec.layoutVariant } : {}),
        ...(cardStyle ? { cardStyle } : {}),
        ...(collectionId ? { collectionId } : {}),
        ...(parentTitleId ? { parentTitleId } : {}),
        ...(titleIds.length > 0 ? { titleIds } : {}),
        ...(genres && genres.length > 0 ? { genres } : {}),
        ...(tags && tags.length > 0 ? { tags } : {}),
        ...(persons && persons.length > 0 ? { persons } : {}),
        ...(typeof rec.showRankNumbers === "boolean" ? { showRankNumbers: rec.showRankNumbers } : {}),
        ...(typeof rec.autoForSignedIn === "boolean" ? { autoForSignedIn: rec.autoForSignedIn } : {}),
        ...(typeof rec.showViewAll === "boolean" ? { showViewAll: rec.showViewAll } : {}),
        ...(typeof rec.viewAllLabel === "string" ? { viewAllLabel: rec.viewAllLabel } : {}),
        ...(typeof rec.viewAllHref === "string" ? { viewAllHref: rec.viewAllHref } : {}),
        ...(typeof rec.maxItems === "number" ? { maxItems: rec.maxItems } : {}),
        ...(displayMode ? { displayMode } : {}),
        ...(typeof rec.headline === "string" ? { headline: rec.headline } : {}),
        ...(typeof rec.subheadline === "string" ? { subheadline: rec.subheadline } : {}),
        ...(typeof rec.ctaLabel === "string" ? { ctaLabel: rec.ctaLabel } : {}),
        ...(typeof rec.ctaHref === "string" ? { ctaHref: rec.ctaHref } : {}),
        ...(typeof rec.artworkUrl === "string" ? { artworkUrl: rec.artworkUrl } : {}),
      });
    }
  } else {
    if (hero && typeof hero.titleId === "string") {
      sections.push({
        id: "hero",
        type: "hero_banner",
        title: "Featured Hero",
        titleIds: [hero.titleId],
      });
    }
    for (const r of rails) {
      sections.push({
        id: r.id,
        type: "collection_rail",
        title: r.title,
        titleIds: [...r.titleIds],
      });
    }
  }

  return {
    ...(pageMeta ? { pageMeta } : {}),
    hero,
    rails,
    sections,
    allTitleIds,
    allCollectionIds,
  };
}

function isConsumerVisible(
  t: ConsumerCatalogTitle,
  countryCode: string,
  maxMaturityRating: string,
  nowMs: number,
): boolean {
  if (t.editorialStatus !== "published") return false;
  if (t.publishAt && t.publishAt.getTime() > nowMs) return false;
  if (!t.allowedCountries.has(countryCode.toUpperCase())) return false;
  if (maturityRank(t.maturityRating) > maturityRank(maxMaturityRating)) return false;
  return true;
}

function toTitleSummaryDto(t: ConsumerCatalogTitle) {
  return {
    id: t.id,
    slug: t.slug,
    type: t.type,
    title: t.title,
    synopsis: t.synopsis,
    maturityRating: t.maturityRating,
  };
}

export class ContentService {
  private readonly metadataImportClient: MetadataImportClient;
  private readonly mediaStorage: MediaStorageClient;

  constructor(
    private readonly repository: ContentRepository,
    options: {
      metadataImportFetch?: MetadataImportFetch | undefined;
      mediaStorage?: MediaStorageClient | undefined;
    } = {},
  ) {
    this.metadataImportClient = new MetadataImportClient({
      ...(options.metadataImportFetch ? { fetchImpl: options.metadataImportFetch } : {}),
    });
    this.mediaStorage = options.mediaStorage ?? new S3MediaStorageClient(resolveStorageConfig());
  }

  private async resolveRoles(claims: AccessTokenClaims): Promise<string[]> {
    const dbRoles = await this.repository.getUserRoles(claims.sub);
    return Array.from(new Set([...claims.roles, ...dbRoles]));
  }

  private async requireRole(
    claims: AccessTokenClaims,
    allowedRoles: readonly string[],
    auditMeta: { action: string; targetType: string; targetId: string | null; correlationId: string },
  ): Promise<string[]> {
    const roles = await this.resolveRoles(claims);
    if (!hasRequiredRole(roles, allowedRoles)) {
      await this.repository.insertAuditEvent({
        actorUserId: claims.sub,
        actorRole: roles[0] ?? "viewer",
        action: auditMeta.action,
        targetType: auditMeta.targetType,
        targetId: auditMeta.targetId,
        correlationId: auditMeta.correlationId,
        outcome: "denied",
        metadataRedacted: redactAuditMetadata({ reason: "ERR_FORBIDDEN" }),
      });
      throw new AppError(403, "ERR_FORBIDDEN", "Insufficient role for content operation");
    }
    return roles;
  }

  async adminListTitles(input: {
    claims: AccessTokenClaims;
    status?: EditorialStatus | undefined;
    types?: string[] | undefined;
    parentTitleId?: string | undefined;
    seriesId?: string | undefined;
    page: number;
    limit: number;
    correlationId: string;
  }) {
    await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.title.list",
      targetType: "title",
      targetId: null,
      correlationId: input.correlationId,
    });
    const res = await this.repository.listTitles({
      status: input.status,
      types: input.types,
      parentTitleId: input.parentTitleId,
      seriesId: input.seriesId,
      page: input.page,
      limit: input.limit,
    });
    return {
      data: await serializeListWithCollections(res.items, this.repository),
      pagination: buildPagination(res.total, input.page, input.limit),
    };
  }

  /** Single-title read (deep-scan fix): replaces the edit page's full-list scan. */
  async adminGetTitle(input: { claims: AccessTokenClaims; id: string; correlationId: string }) {
    await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.title.get",
      targetType: "title",
      targetId: input.id,
      correlationId: input.correlationId,
    });
    const title = await this.repository.getTitleById(input.id);
    if (!title) {
      throw new AppError(404, "ERR_NOT_FOUND", "Title not found");
    }
    return serializeWithCollections(title, this.repository);
  }

  /**
   * Returns the full Series -> Seasons -> Episodes hierarchy for a title
   * (accepts a series ID, or resolves upward from a season/episode ID) (CR-047).
   */
  async adminGetTitleHierarchy(input: {
    claims: AccessTokenClaims;
    id: string;
    correlationId: string;
  }) {
    await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.title.hierarchy",
      targetType: "title",
      targetId: input.id,
      correlationId: input.correlationId,
    });
    const target = await this.repository.getTitleById(input.id);
    if (!target) {
      throw new AppError(404, "ERR_NOT_FOUND", "Title not found");
    }
    let series = target;
    if (target.type === "season" && target.parentTitleId) {
      const parent = await this.repository.getTitleById(target.parentTitleId);
      if (parent) series = parent;
    } else if (target.type === "episode" && target.parentTitleId) {
      const season = await this.repository.getTitleById(target.parentTitleId);
      if (season?.parentTitleId) {
        const parent = await this.repository.getTitleById(season.parentTitleId);
        if (parent) series = parent;
      }
    }

    const directChildren = await this.repository.listTitlesByParentIds([series.id]);
    const seasonRecords = directChildren.filter((c) => c.type === "season");
    const orphanEpisodes = directChildren.filter((c) => c.type === "episode");
    const seasonIds = seasonRecords.map((s) => s.id);
    const episodeRecords =
      seasonIds.length > 0 ? await this.repository.listTitlesByParentIds(seasonIds) : [];

    const episodesBySeason = new Map<string, ContentTitleRecord[]>();
    for (const ep of episodeRecords) {
      if (!ep.parentTitleId) continue;
      const list = episodesBySeason.get(ep.parentTitleId) ?? [];
      list.push(ep);
      episodesBySeason.set(ep.parentTitleId, list);
    }

    const seriesDto = await serializeWithCollections(series, this.repository);
    const seasonsDto = await Promise.all(
      seasonRecords.map(async (season) => {
        const sDto = await serializeWithCollections(season, this.repository);
        const eps = episodesBySeason.get(season.id) ?? [];
        const epDtos = await Promise.all(
          eps.map((ep) => serializeWithCollections(ep, this.repository)),
        );
        return { ...sDto, episodes: epDtos };
      }),
    );
    const orphanDtos = await Promise.all(
      orphanEpisodes.map((ep) => serializeWithCollections(ep, this.repository)),
    );

    return {
      series: seriesDto,
      seasons: seasonsDto,
      orphanEpisodes: orphanDtos,
    };
  }

  /** Collects a title and all descendant titles (series -> seasons -> episodes). */
  private async collectTitleSubtree(root: ContentTitleRecord): Promise<ContentTitleRecord[]> {
    const subtree: ContentTitleRecord[] = [root];
    const visited = new Set<string>([root.id]);
    let frontier: string[] = [root.id];
    while (frontier.length > 0) {
      const children = await this.repository.listTitlesByParentIds(frontier);
      const next: string[] = [];
      for (const child of children) {
        if (visited.has(child.id)) continue;
        visited.add(child.id);
        subtree.push(child);
        next.push(child.id);
      }
      frontier = next;
    }
    return subtree;
  }

  private async collectMediaStorageKeys(titles: ContentTitleRecord[]): Promise<string[]> {
    const keys = new Set<string>();
    const addKey = (value: unknown): void => {
      if (typeof value === "string" && value.trim().length > 0) keys.add(value.trim());
    };
    for (const title of titles) {
      for (const field of [
        title.videoSources,
        title.audioSources,
        title.subtitleSources,
        title.artworkSources,
      ]) {
        for (const source of field) addKey(source.storageKey);
      }
      const assets = await this.repository.getTitleAssets(title.id);
      for (const asset of assets) addKey(asset.storageKey);
    }
    return [...keys];
  }

  /**
   * Removes object-storage files for deleted titles. Runs after the database
   * commit, so a storage outage never leaves metadata pointing at gone files;
   * failures are recorded in the audit log for cleanup.
   */
  private async deleteTitleMedia(input: {
    titles: ContentTitleRecord[];
    keys: string[];
    actorUserId: string;
    actorRole: string;
    correlationId: string;
  }): Promise<void> {
    if (input.titles.length === 0) return;
    const keys = input.keys;
    if (keys.length === 0) return;
    const prefixes = input.titles.flatMap((title) => [
      `uploads/${title.id}/`,
      `packaged/${title.id}/`,
    ]);
    try {
      const result = await this.mediaStorage.deleteObjects({ keys, prefixes });
      if (result.failed.length > 0) {
        await this.repository
          .insertAuditEvent({
            actorUserId: input.actorUserId,
            actorRole: input.actorRole,
            action: "cms.title.media_delete",
            targetType: "title",
            targetId: input.titles[0]?.id ?? null,
            correlationId: input.correlationId,
            outcome: "failure",
            metadataRedacted: redactAuditMetadata({
              requestedKeys: keys.length,
              deletedKeys: result.deletedKeys.length,
              failedCount: result.failed.length,
            }),
          })
          .catch(() => undefined);
      }
    } catch (err) {
      await this.repository
        .insertAuditEvent({
          actorUserId: input.actorUserId,
          actorRole: input.actorRole,
          action: "cms.title.media_delete",
          targetType: "title",
          targetId: input.titles[0]?.id ?? null,
          correlationId: input.correlationId,
          outcome: "failure",
          metadataRedacted: redactAuditMetadata({
            requestedKeys: keys.length,
            failedCount: keys.length,
            reason: err instanceof Error ? err.message.slice(0, 240) : "storage delete failed",
          }),
        })
        .catch(() => undefined);
    }
  }

  /**
   * Hard delete (CR-032): published titles (and their published seasons or
   * episodes) must be unpublished first (`409 ERR_CONFLICT` otherwise).
   * Deleting a series deletes its seasons and episodes and removes the
   * associated object-storage media files. Audited per title.
   */
  async adminDeleteTitle(input: {
    claims: AccessTokenClaims;
    id: string;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.title.delete",
      targetType: "title",
      targetId: input.id,
      correlationId: input.correlationId,
    });
    const existing = await this.repository.getTitleById(input.id);
    if (!existing) {
      throw new AppError(404, "ERR_NOT_FOUND", "Title not found");
    }
    if (existing.editorialStatus === "published") {
      throw new AppError(409, "ERR_CONFLICT", "Unpublish the title before deleting it");
    }
    const subtree = await this.collectTitleSubtree(existing);
    if (subtree.slice(1).some((child) => child.editorialStatus === "published")) {
      throw new AppError(
        409,
        "ERR_CONFLICT",
        "Unpublish child titles (seasons/episodes) before deleting it",
      );
    }
    // Collect storage keys before the database delete cascades media_assets.
    const mediaKeys = await this.collectMediaStorageKeys(subtree);
    const deleted = await this.repository.deleteTitle(input.id);
    if (!deleted) throw new AppError(404, "ERR_NOT_FOUND", "Title not found");
    await this.deleteTitleMedia({
      titles: subtree,
      keys: mediaKeys,
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      correlationId: input.correlationId,
    });
    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.title.delete",
      targetType: "title",
      targetId: input.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        slug: existing.slug,
        type: existing.type,
        deletedTitleCount: subtree.length,
      }),
    });
  }

  /** Bulk hard delete (CR-032): per-id results, batch never aborts early. */
  async adminBulkDeleteTitles(input: {
    claims: AccessTokenClaims;
    ids: string[];
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.title.bulk_delete",
      targetType: "title",
      targetId: null,
      correlationId: input.correlationId,
    });
    const results: Array<{ id: string; status: "deleted" | "error"; error?: string }> = [];
    let deletedCount = 0;
    for (const id of input.ids) {
      try {
        const existing = await this.repository.getTitleById(id);
        if (!existing) throw new AppError(404, "ERR_NOT_FOUND", "Title not found");
        if (existing.editorialStatus === "published") {
          results.push({ id, status: "error", error: "Unpublish the title before deleting it" });
          continue;
        }
        const subtree = await this.collectTitleSubtree(existing);
        if (subtree.slice(1).some((child) => child.editorialStatus === "published")) {
          results.push({
            id,
            status: "error",
            error: "Unpublish child titles (seasons/episodes) before deleting it",
          });
          continue;
        }
        const mediaKeys = await this.collectMediaStorageKeys(subtree);
        await this.repository.deleteTitle(id);
        await this.deleteTitleMedia({
          titles: subtree,
          keys: mediaKeys,
          actorUserId: input.claims.sub,
          actorRole: roles[0] ?? "content_editor",
          correlationId: input.correlationId,
        });
        results.push({ id, status: "deleted" });
        deletedCount += 1;
      } catch (err) {
        if (err instanceof AppError) {
          results.push({ id, status: "error", error: err.message });
        } else {
          results.push({ id, status: "error", error: "Delete failed" });
        }
      }
    }
    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.title.bulk_delete",
      targetType: "title",
      targetId: null,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        requested: input.ids.length,
        deleted: deletedCount,
      }),
    });
    return { data: results };
  }

  /**
   * Bulk WF-001 transitions (approve / publish / send to draft / review).
   * Each title goes through `transitionTitle` unchanged, so role checks,
   * transition rules, publish blockers and per-title audit events behave
   * exactly as the single-title action; failures are reported per id and
   * never abort the batch.
   */
  async bulkTransitionTitles(input: {
    claims: AccessTokenClaims;
    ids: string[];
    targetStatus: EditorialStatus;
    publishAt?: string | undefined;
    correlationId: string;
  }) {
    const requiresPublisher =
      input.targetStatus === "approved" ||
      input.targetStatus === "scheduled" ||
      input.targetStatus === "published" ||
      input.targetStatus === "archived";
    await this.requireRole(input.claims, requiresPublisher ? PUBLISHER_ROLES : EDITOR_ROLES, {
      action: "cms.title.bulk_transition",
      targetType: "title",
      targetId: null,
      correlationId: input.correlationId,
    });

    const results: Array<{
      id: string;
      status: "updated" | "error";
      error?: string;
      blockers?: string[];
    }> = [];
    let updatedCount = 0;

    for (const id of input.ids) {
      try {
        await this.transitionTitle({
          claims: input.claims,
          id,
          targetStatus: input.targetStatus,
          publishAt: input.publishAt,
          correlationId: input.correlationId,
        });
        results.push({ id, status: "updated" });
        updatedCount += 1;
      } catch (err) {
        if (err instanceof AppError) {
          const rawBlockers = err.details?.blockers;
          const blockers = Array.isArray(rawBlockers)
            ? rawBlockers.filter((b): b is string => typeof b === "string")
            : undefined;
          results.push({
            id,
            status: "error",
            error: err.message,
            ...(blockers && blockers.length > 0 ? { blockers } : {}),
          });
        } else {
          results.push({ id, status: "error", error: "Transition failed" });
        }
      }
    }

    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: "content_editor",
      action: "cms.title.bulk_transition",
      targetType: "title",
      targetId: null,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        targetStatus: input.targetStatus,
        requested: input.ids.length,
        updated: updatedCount,
      }),
    });

    return { data: results };
  }

  /**
   * Bulk territorial-rights edit: upserts the same access terms for every
   * requested country on each selected title. Per-title results; a bad id
   * never aborts the batch.
   */
  async bulkUpsertTerritoryRights(input: {
    claims: AccessTokenClaims;
    ids: string[];
    countryCodes: string[];
    accessType: string;
    validFrom?: string | undefined;
    validUntil?: string | null | undefined;
    isAllowed: boolean;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.territory.bulk_upsert",
      targetType: "title",
      targetId: null,
      correlationId: input.correlationId,
    });

    const countryCodes = Array.from(
      new Set(input.countryCodes.map((code) => code.trim().toUpperCase())),
    );
    const results: Array<{
      id: string;
      status: "updated" | "error";
      countriesUpdated?: number;
      error?: string;
    }> = [];
    let titlesUpdated = 0;
    let rightsUpserted = 0;

    for (const id of input.ids) {
      try {
        const existing = await this.repository.getTitleById(id);
        if (!existing) throw new AppError(404, "ERR_NOT_FOUND", "Title not found");
        for (const countryCode of countryCodes) {
          await this.repository.upsertTerritoryRight({
            titleId: id,
            countryCode,
            accessType: input.accessType,
            validFrom: input.validFrom ? new Date(input.validFrom) : new Date(),
            validUntil: input.validUntil ? new Date(input.validUntil) : null,
            isAllowed: input.isAllowed,
          });
          rightsUpserted += 1;
        }
        titlesUpdated += 1;
        results.push({ id, status: "updated", countriesUpdated: countryCodes.length });
      } catch (err) {
        results.push({
          id,
          status: "error",
          error: err instanceof AppError ? err.message : "Territory update failed",
        });
      }
    }

    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.territory.bulk_upsert",
      targetType: "title",
      targetId: null,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        requested: input.ids.length,
        titlesUpdated,
        rightsUpserted,
        countryCodes,
        accessType: input.accessType,
        isAllowed: input.isAllowed,
      }),
    });

    return { data: results };
  }

  /**
   * CSV import (CR-032): the wizard parses the file client-side and submits
   * normalized rows; each row goes through the same create path as
   * `adminCreateTitle` (per-row audit) and failures are reported per row
   * without aborting the batch.
   */
  async adminImportTitlesCsv(input: {
    claims: AccessTokenClaims;
    rows: unknown[];
    correlationId: string;
  }) {
    await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.title.import_csv",
      targetType: "title",
      targetId: null,
      correlationId: input.correlationId,
    });
    const results: Array<{
      index: number;
      slug: string;
      status: "created" | "error";
      titleId?: string;
      error?: string;
    }> = [];
    const createdBySlug = new Map<string, string>();
    for (let index = 0; index < input.rows.length; index += 1) {
      const rawRow = input.rows[index];
      // Deep-scan fix: validate each row independently so one bad row is a
      // per-row error result, not a batch-wide 400.
      const parsed = TitleWriteSchema.safeParse(rawRow);
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0];
        const issuePath = firstIssue?.path.join(".");
        results.push({
          index,
          slug:
            typeof rawRow === "object" && rawRow !== null && "slug" in rawRow
              ? String((rawRow as { slug?: unknown }).slug ?? "")
              : "",
          status: "error",
          error: firstIssue
            ? `${issuePath ? `${issuePath}: ` : ""}${firstIssue.message}`
            : "Invalid row",
        });
        continue;
      }
      const row = parsed.data;
      try {
        let resolvedParentId = row.parentTitleId ?? undefined;
        if (!resolvedParentId && row.parentSlug) {
          resolvedParentId = createdBySlug.get(row.parentSlug);
          if (!resolvedParentId) {
            const existingParent = await this.repository.getTitleBySlug(row.parentSlug);
            if (existingParent) resolvedParentId = existingParent.id;
          }
          if (!resolvedParentId) {
            throw new AppError(400, "ERR_VALIDATION", `Unknown parentSlug: ${row.parentSlug}`);
          }
        }
        const created = await this.adminCreateTitle({
          claims: input.claims,
          slug: row.slug,
          type: row.type,
          parentTitleId: resolvedParentId,
          title: row.title,
          synopsis: row.synopsis ?? undefined,
          maturityRating: row.maturityRating,
          genres: row.genres,
          castCrew: row.castCrew,
          relatedTitleIds: row.relatedTitleIds,
          streamUrl: row.streamUrl ?? undefined,
          channelNumber: row.channelNumber ?? undefined,
          ...pickTitleMetadata(row),
          correlationId: input.correlationId,
        });
        createdBySlug.set(created.slug, created.id);
        results.push({ index, slug: row.slug, status: "created", titleId: created.id });
      } catch (err) {
        results.push({
          index,
          slug: row.slug,
          status: "error",
          error: err instanceof AppError ? err.message : "Row import failed",
        });
      }
    }
    return { data: results };
  }

  async adminGetTitleSummary(input: { claims: AccessTokenClaims; correlationId: string }) {
    await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.title.summary",
      targetType: "title",
      targetId: null,
      correlationId: input.correlationId,
    });
    return this.repository.getTitleSummaryCounts();
  }

  async adminCreateTitle(
    input: {
      claims: AccessTokenClaims;
      slug: string;
      type: string;
      parentTitleId?: string | null | undefined;
      title: string;
      synopsis?: string | null | undefined;
      maturityRating: string;
      genres?: string[] | undefined;
      castCrew?: CastCrewMember[] | undefined;
      relatedTitleIds?: string[] | undefined;
      streamUrl?: string | null | undefined;
      channelNumber?: string | null | undefined;
      correlationId: string;
    } & TitleMetadataFields,
  ) {
    const roles = await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.title.create",
      targetType: "title",
      targetId: null,
      correlationId: input.correlationId,
    });

    try {
      await validateTitleTaxonomy(this.repository, input);
      await this.validateTitleParent(input.type, input.parentTitleId ?? null);
      const created = await this.repository.createTitle({
        slug: input.slug,
        type: input.type,
        parentTitleId: input.parentTitleId ?? null,
        title: input.title,
        synopsis: input.synopsis ?? null,
        maturityRating: input.maturityRating,
        genres: input.genres ?? [],
        castCrew: input.castCrew ?? [],
        relatedTitleIds: input.relatedTitleIds ?? [],
        streamUrl: input.streamUrl ?? null,
        channelNumber: input.channelNumber ?? null,
        ...pickTitleMetadata(input),
      });

      await this.repository.syncTitleCollections(created.id, input.collectionIds);
      await this.repository.syncPersonsFromCastCrew(created.castCrew);

      await this.repository.insertAuditEvent({
        actorUserId: input.claims.sub,
        actorRole: roles[0] ?? "content_editor",
        action: "cms.title.create",
        targetType: "title",
        targetId: created.id,
        correlationId: input.correlationId,
        outcome: "success",
        metadataRedacted: redactAuditMetadata({ slug: created.slug, type: created.type }),
      });
      return serializeWithCollections(created, this.repository);
    } catch (err) {
      if (err instanceof Error && err.message === "DUPLICATE_SLUG") {
        throw new AppError(409, "ERR_CONFLICT", "Title slug already exists");
      }
      throw err;
    }
  }

  /**
   * Resolves a metadata-provider API key server-side only (DR-005):
   * env (`TMDB_API_KEY` / `OMDB_API_KEY`) first, then the encrypted
   * provider-config store. The value is never returned to clients.
   */
  private async resolveMetadataProviderKey(
    source: MetadataImportSource,
  ): Promise<string | null> {
    const envKey =
      source === "tmdb" ? process.env.TMDB_API_KEY : process.env.OMDB_API_KEY;
    if (envKey && envKey.trim().length > 0) return envKey;
    const adapterKey = source === "tmdb" ? "metadata_tmdb" : "metadata_omdb";
    return this.repository.getMetadataProviderApiKey(adapterKey);
  }

  /**
   * Distinct from "provider unavailable": no key is configured at all, so the
   * fix is configuration, not retrying. Still redacted (no key material) —
   * this message previously read as an outage and made misconfiguration
   * indistinguishable from a TMDb failure.
   */
  private metadataProviderNotConfigured(source: MetadataImportSource): AppError {
    return source === "tmdb"
      ? new AppError(
          503,
          "ERR_PROVIDER_NOT_CONFIGURED",
          "TMDb API key is not configured — set TMDB_API_KEY (v3 API key or v4 access token) in the API environment, or save a metadata_tmdb provider config with apiKey (requires APP_ENCRYPTION_KEY)",
        )
      : new AppError(
          503,
          "ERR_PROVIDER_NOT_CONFIGURED",
          "OMDb API key is not configured — set OMDB_API_KEY in the API environment, or save a metadata_omdb provider config with apiKey (requires APP_ENCRYPTION_KEY)",
        );
  }

  async adminSearchMetadataImport(input: {
    claims: AccessTokenClaims;
    source: MetadataImportSource;
    query: string;
    year?: number | undefined;
    mediaType?: MetadataImportMediaType | undefined;
    correlationId: string;
  }) {
    await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.title.metadata_import.search",
      targetType: "title",
      targetId: null,
      correlationId: input.correlationId,
    });
    const apiKey = await this.resolveMetadataProviderKey(input.source);
    if (!apiKey) throw this.metadataProviderNotConfigured(input.source);
    const results = await this.metadataImportClient.search({
      source: input.source,
      query: input.query,
      year: input.year,
      mediaType: input.mediaType,
      apiKey,
    });
    return { data: results };
  }

  private async validateTitleParent(
    type: string,
    parentTitleId: string | null,
    selfId?: string,
  ): Promise<void> {
    if (!parentTitleId) return;
    if (selfId && parentTitleId === selfId) {
      throw new AppError(400, "ERR_VALIDATION", "A title cannot be its own parent");
    }
    if (type === "series" || type === "movie" || type === "live_tv") {
      throw new AppError(400, "ERR_VALIDATION", `Titles of type ${type} cannot have a parentTitleId`);
    }
    const parent = await this.repository.getTitleById(parentTitleId);
    if (!parent) {
      throw new AppError(400, "ERR_VALIDATION", "Referenced parentTitleId does not exist");
    }
    if (type === "season" && parent.type !== "series") {
      throw new AppError(400, "ERR_VALIDATION", "A season must have a series parentTitleId");
    }
    if (type === "episode" && parent.type !== "season" && parent.type !== "series") {
      throw new AppError(400, "ERR_VALIDATION", "An episode must have a season or series parentTitleId");
    }
  }

  private async createUniqueImportTitle(input: {
    baseSlug: string;
    fallbackSuffix: string;
    type: string;
    parentTitleId: string | null;
    title: string;
    synopsis: string | null;
    maturityRating: string;
    genres: string[];
    castCrew: CastCrewMember[];
    metadata: TitleMetadataFields;
  }): Promise<ContentTitleRecord> {
    let slug = input.baseSlug;
    try {
      return await this.repository.createTitle({
        slug,
        type: input.type,
        parentTitleId: input.parentTitleId,
        title: input.title,
        synopsis: input.synopsis,
        maturityRating: input.maturityRating,
        genres: input.genres,
        castCrew: input.castCrew,
        relatedTitleIds: [],
        ...input.metadata,
      });
    } catch (err) {
      if (!(err instanceof Error) || err.message !== "DUPLICATE_SLUG") throw err;
      slug = slugifyImportTitle(`${input.baseSlug}-${input.fallbackSuffix}`);
      try {
        return await this.repository.createTitle({
          slug,
          type: input.type,
          parentTitleId: input.parentTitleId,
          title: input.title,
          synopsis: input.synopsis,
          maturityRating: input.maturityRating,
          genres: input.genres,
          castCrew: input.castCrew,
          relatedTitleIds: [],
          ...input.metadata,
        });
      } catch (retryErr) {
        if (retryErr instanceof Error && retryErr.message === "DUPLICATE_SLUG") {
          throw new AppError(409, "ERR_CONFLICT", "Title slug already exists");
        }
        throw retryErr;
      }
    }
  }

  async adminImportMetadataTitle(input: {
    claims: AccessTokenClaims;
    source: MetadataImportSource;
    externalId: string;
    mediaType?: MetadataImportMediaType | undefined;
    includeSeasonsAndEpisodes?: boolean | undefined;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.title.metadata_import",
      targetType: "title",
      targetId: null,
      correlationId: input.correlationId,
    });
    const apiKey = await this.resolveMetadataProviderKey(input.source);
    if (!apiKey) throw this.metadataProviderNotConfigured(input.source);

    const includeSeasonsAndEpisodes = input.includeSeasonsAndEpisodes !== false;
    const draft = await this.metadataImportClient.getDraft({
      source: input.source,
      externalId: input.externalId,
      mediaType: input.mediaType,
      includeSeasonsAndEpisodes,
      apiKey,
    });

    // Synopsis is the provider overview only; every other fact now lands in
    // structured metadata columns instead of being buried in prose.
    const synopsis = draft.synopsis ?? null;
    const metadata = draftMetadataFields(draft);

    const created = await this.createUniqueImportTitle({
      baseSlug: draft.slug,
      fallbackSuffix: `${draft.source}-${draft.externalId}`,
      type: draft.type,
      parentTitleId: null,
      title: draft.title,
      synopsis,
      maturityRating: draft.maturityRating,
      genres: draft.genres,
      castCrew: draft.castCrew,
      metadata,
    });

    let importedSeasons = 0;
    let importedEpisodes = 0;
    if (draft.type === "series" && includeSeasonsAndEpisodes && Array.isArray(draft.seasons)) {
      for (const seasonDraft of draft.seasons) {
        const createdSeason = await this.createUniqueImportTitle({
          baseSlug: seasonDraft.slug,
          fallbackSuffix: `${draft.source}-${seasonDraft.externalId}`,
          type: "season",
          parentTitleId: created.id,
          title: seasonDraft.title,
          synopsis: seasonDraft.synopsis ?? null,
          maturityRating: draft.maturityRating,
          genres: draft.genres,
          castCrew: [],
          metadata: {
            seasonNumber: seasonDraft.seasonNumber,
            ...(seasonDraft.releaseDate ? { releaseDate: seasonDraft.releaseDate } : {}),
            ...(seasonDraft.posterUrl ? { posterUrl: seasonDraft.posterUrl } : {}),
            ...(seasonDraft.numberOfEpisodes !== undefined
              ? { numberOfEpisodes: seasonDraft.numberOfEpisodes }
              : {}),
          },
        });
        importedSeasons += 1;
        for (const epDraft of seasonDraft.episodes) {
          await this.createUniqueImportTitle({
            baseSlug: epDraft.slug,
            fallbackSuffix: `${draft.source}-${epDraft.externalId}`,
            type: "episode",
            parentTitleId: createdSeason.id,
            title: epDraft.title,
            synopsis: epDraft.synopsis ?? null,
            maturityRating: draft.maturityRating,
            genres: draft.genres,
            castCrew: [],
            metadata: {
              seasonNumber: seasonDraft.seasonNumber,
              episodeNumber: epDraft.episodeNumber,
              ...(epDraft.releaseDate ? { releaseDate: epDraft.releaseDate } : {}),
              ...(epDraft.runtimeMinutes !== undefined
                ? { runtimeMinutes: epDraft.runtimeMinutes }
                : {}),
              ...(epDraft.rating !== undefined ? { rating: epDraft.rating } : {}),
              ...(epDraft.voteCount !== undefined ? { voteCount: epDraft.voteCount } : {}),
              ...(epDraft.posterUrl ? { posterUrl: epDraft.posterUrl } : {}),
              ...(epDraft.thumbnailUrl ? { thumbnailUrl: epDraft.thumbnailUrl } : {}),
            },
          });
          importedEpisodes += 1;
        }
      }
    }

    await this.repository.syncPersonsFromCastCrew(created.castCrew);

    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.title.metadata_import",
      targetType: "title",
      targetId: created.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        source: draft.source,
        externalId: draft.externalId,
        slug: created.slug,
        type: created.type,
        importedSeasons,
        importedEpisodes,
      }),
    });

    return {
      ...serializeTitleDetail(created),
      importedFrom: {
        source: draft.source,
        externalId: draft.externalId,
        ...(draft.imdbId ? { imdbId: draft.imdbId } : {}),
        ...(draft.type === "series" ? { importedSeasons, importedEpisodes } : {}),
      },
    };
  }

  /**
   * Bulk provider-id import (textbox/CSV of TMDb or OMDb ids). Each id goes
   * through the single-import path sequentially — upstream calls stay
   * rate-friendly — and failures are reported per id instead of failing the
   * whole batch, mirroring the CSV titles import. Provider/config errors
   * (missing key) still fail fast before any import is attempted.
   */
  async adminBulkImportMetadataTitles(input: {
    claims: AccessTokenClaims;
    source: MetadataImportSource;
    items: Array<{ externalId: string; mediaType?: MetadataImportMediaType | undefined }>;
    correlationId: string;
  }) {
    await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.title.metadata_import.bulk",
      targetType: "title",
      targetId: null,
      correlationId: input.correlationId,
    });
    const apiKey = await this.resolveMetadataProviderKey(input.source);
    if (!apiKey) throw this.metadataProviderNotConfigured(input.source);

    const results: Array<{
      externalId: string;
      mediaType?: MetadataImportMediaType;
      status: "created" | "error";
      titleId?: string;
      slug?: string;
      title?: string;
      error?: string;
    }> = [];
    for (const item of input.items) {
      try {
        const created = await this.adminImportMetadataTitle({
          claims: input.claims,
          source: input.source,
          externalId: item.externalId,
          mediaType: item.mediaType,
          correlationId: input.correlationId,
        });
        results.push({
          externalId: item.externalId,
          ...(item.mediaType ? { mediaType: item.mediaType } : {}),
          status: "created",
          titleId: created.id,
          slug: created.slug,
          title: created.title,
        });
      } catch (err) {
        results.push({
          externalId: item.externalId,
          ...(item.mediaType ? { mediaType: item.mediaType } : {}),
          status: "error",
          error: err instanceof AppError ? err.message : "Import failed",
        });
      }
    }
    return { data: results };
  }

  async adminUpdateTitle(
    input: {
      claims: AccessTokenClaims;
      id: string;
      slug: string;
      type: string;
      parentTitleId?: string | null | undefined;
      title: string;
      synopsis?: string | null | undefined;
      maturityRating: string;
      genres?: string[] | undefined;
      castCrew?: CastCrewMember[] | undefined;
      relatedTitleIds?: string[] | undefined;
      streamUrl?: string | null | undefined;
      channelNumber?: string | null | undefined;
      version: number;
      correlationId: string;
    } & TitleMetadataFields,
  ) {
    const roles = await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.title.update",
      targetType: "title",
      targetId: input.id,
      correlationId: input.correlationId,
    });

    await validateTitleTaxonomy(this.repository, input);
    await this.validateTitleParent(input.type, input.parentTitleId ?? null, input.id);
    const result = await this.repository.updateTitle({
      id: input.id,
      slug: input.slug,
      type: input.type,
      parentTitleId: input.parentTitleId ?? null,
      title: input.title,
      synopsis: input.synopsis ?? null,
      maturityRating: input.maturityRating,
      genres: input.genres ?? [],
      castCrew: input.castCrew ?? [],
      relatedTitleIds: input.relatedTitleIds ?? [],
      streamUrl: input.streamUrl ?? null,
      channelNumber: input.channelNumber ?? null,
      ...pickTitleMetadata(input),
      expectedVersion: input.version,
    });

    if (result.conflict) {
      throw new AppError(409, "ERR_CONFLICT", "Title version mismatch");
    }
    if (!result.title) {
      throw new AppError(404, "ERR_NOT_FOUND", "Title not found");
    }

    await this.repository.syncTitleCollections(result.title.id, input.collectionIds);
    await this.repository.syncPersonsFromCastCrew(result.title.castCrew);

    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.title.update",
      targetType: "title",
      targetId: result.title.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({ version: result.title.version }),
    });

    return serializeWithCollections(result.title, this.repository);
  }

  async transitionTitle(input: {
    claims: AccessTokenClaims;
    id: string;
    targetStatus: EditorialStatus;
    publishAt?: string | undefined;
    correlationId: string;
  }) {
    const requiresPublisher =
      input.targetStatus === "approved" ||
      input.targetStatus === "scheduled" ||
      input.targetStatus === "published" ||
      input.targetStatus === "archived";

    const roles = await this.requireRole(
      input.claims,
      requiresPublisher ? PUBLISHER_ROLES : EDITOR_ROLES,
      {
        action: "cms.title.transition",
        targetType: "title",
        targetId: input.id,
        correlationId: input.correlationId,
      },
    );

    const existing = await this.repository.getTitleById(input.id);
    if (!existing) {
      throw new AppError(404, "ERR_NOT_FOUND", "Title not found");
    }

    if (!canTransitionEditorialStatus(existing.editorialStatus, input.targetStatus)) {
      throw new AppError(
        400,
        "ERR_INVALID_TRANSITION",
        `Editorial status cannot transition directly from ${existing.editorialStatus} to ${input.targetStatus}`,
      );
    }

    if (input.targetStatus === "scheduled" || input.targetStatus === "published") {
      const [assets, rights] = await Promise.all([
        this.repository.getTitleAssets(existing.id),
        this.repository.getTerritoryRights(existing.id),
      ]);
      const blockers = evaluatePublishBlockers({
        assets,
        territoryRights: rights,
      });
      if (blockers.length > 0) {
        await this.repository.insertAuditEvent({
          actorUserId: input.claims.sub,
          actorRole: roles[0] ?? "reviewer_publisher",
          action: "cms.title.transition",
          targetType: "title",
          targetId: existing.id,
          correlationId: input.correlationId,
          outcome: "denied",
          metadataRedacted: redactAuditMetadata({
            targetStatus: input.targetStatus,
            blockers,
          }),
        });
        throw new AppError(400, "ERR_PUBLISH_BLOCKED", "Publish blockers remain unresolved", {
          blockers,
        });
      }
    }

    const publishAtDate = input.publishAt
      ? new Date(input.publishAt)
      : input.targetStatus === "published"
        ? new Date()
        : existing.publishAt;

    const updated = await this.repository.updateTitleStatus({
      id: existing.id,
      targetStatus: input.targetStatus,
      publishAt: publishAtDate,
    });

    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.title.transition",
      targetType: "title",
      targetId: existing.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        fromStatus: existing.editorialStatus,
        toStatus: input.targetStatus,
      }),
    });

    return serializeTitleDetail(updated!);
  }

  async upsertTerritoryRight(input: {
    claims: AccessTokenClaims;
    titleId: string;
    countryCode: string;
    accessType: string;
    validFrom?: string | undefined;
    validUntil?: string | null | undefined;
    isAllowed: boolean;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.territory.upsert",
      targetType: "title",
      targetId: input.titleId,
      correlationId: input.correlationId,
    });

    const title = await this.repository.getTitleById(input.titleId);
    if (!title) {
      throw new AppError(404, "ERR_NOT_FOUND", "Title not found");
    }

    const record = await this.repository.upsertTerritoryRight({
      titleId: input.titleId,
      countryCode: input.countryCode,
      accessType: input.accessType,
      validFrom: input.validFrom ? new Date(input.validFrom) : new Date(),
      validUntil: input.validUntil ? new Date(input.validUntil) : null,
      isAllowed: input.isAllowed,
    });

    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.territory.upsert",
      targetType: "territory_right",
      targetId: record.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        titleId: input.titleId,
        countryCode: record.countryCode,
        isAllowed: record.isAllowed,
      }),
    });

    return {
      id: record.id,
      titleId: record.titleId,
      countryCode: record.countryCode,
      accessType: record.accessType,
      validFrom: record.validFrom.toISOString(),
      validUntil: record.validUntil ? record.validUntil.toISOString() : null,
      isAllowed: record.isAllowed,
    };
  }

  private async hydrateExperienceConfig(
    config: ExperienceConfigRecord,
    options: { includeDrafts: boolean; countryCode?: string; maxMaturityRating?: string },
  ) {
    const parsed = parseExperienceLayout(config.layoutJson);
    const collectionsMap = await this.repository.getCollectionsByIds(
      Array.from(new Set(parsed.allCollectionIds)),
    );
    const expandedTitleIds = new Set(parsed.allTitleIds);
    for (const col of collectionsMap.values()) {
      if (options.includeDrafts || col.isActive) {
        for (const id of col.titleIds) expandedTitleIds.add(id);
      }
    }

    // Resolve bound TV series (`parentTitleId`) for tvshow_season / tvshow_tab
    // (or any section using parentTitleId without explicit collectionId/titleIds),
    // as well as series items inside tvshow_season collections/titleIds.
    const tvSeasonExplicitParentIds = new Set<string>();
    for (const s of parsed.sections) {
      if (s.type !== "tvshow_season") continue;
      const col = s.collectionId ? collectionsMap.get(s.collectionId) : undefined;
      const ids = s.collectionId
        ? col && (options.includeDrafts || col.isActive)
          ? col.titleIds
          : []
        : s.titleIds ?? [];
      for (const id of ids) tvSeasonExplicitParentIds.add(id);
    }

    const boundParentIds = Array.from(
      new Set([
        ...parsed.sections
          .filter(
            (s) =>
              typeof s.parentTitleId === "string" &&
              s.parentTitleId.length > 0 &&
              !s.collectionId &&
              (s.titleIds ?? []).length === 0,
          )
          .map((s) => s.parentTitleId as string),
        ...tvSeasonExplicitParentIds,
      ]),
    );
    const childRecordById = new Map<string, ContentTitleRecord>();
    const directChildrenByParent = new Map<string, ContentTitleRecord[]>();
    const episodesBySeason = new Map<string, ContentTitleRecord[]>();

    if (boundParentIds.length > 0) {
      const directChildren = await this.repository.listTitlesByParentIds(boundParentIds);
      const seasonIds: string[] = [];
      for (const child of directChildren) {
        childRecordById.set(child.id, child);
        expandedTitleIds.add(child.id);
        if (child.parentTitleId) {
          const list = directChildrenByParent.get(child.parentTitleId) ?? [];
          list.push(child);
          directChildrenByParent.set(child.parentTitleId, list);
        }
        if (child.type === "season") seasonIds.push(child.id);
      }
      if (seasonIds.length > 0) {
        const seasonEpisodes = await this.repository.listTitlesByParentIds(seasonIds);
        for (const ep of seasonEpisodes) {
          childRecordById.set(ep.id, ep);
          expandedTitleIds.add(ep.id);
          if (ep.parentTitleId) {
            const list = episodesBySeason.get(ep.parentTitleId) ?? [];
            list.push(ep);
            episodesBySeason.set(ep.parentTitleId, list);
          }
        }
      }
    }

    const sortByEpisodeOrder = (a: ContentTitleRecord, b: ContentTitleRecord) => {
      const seasonDiff = (a.seasonNumber ?? 0) - (b.seasonNumber ?? 0);
      if (seasonDiff !== 0) return seasonDiff;
      const epDiff = (a.episodeNumber ?? 0) - (b.episodeNumber ?? 0);
      if (epDiff !== 0) return epDiff;
      return a.title.localeCompare(b.title);
    };

    const titlesMap = await this.repository.getTitlesWithCountriesByIds(
      Array.from(expandedTitleIds),
    );

    const nowMs = Date.now();
    const resolveItem = (id: string) => {
      const t = titlesMap.get(id);
      if (!t) return undefined;
      const childRec = childRecordById.get(id);
      const isChildHierarchy =
        childRec !== undefined && (t.type === "season" || t.type === "episode");
      if (!options.includeDrafts) {
        if (isChildHierarchy && t.allowedCountries.size === 0) {
          if (t.editorialStatus !== "published") return undefined;
          if (t.publishAt && t.publishAt.getTime() > nowMs) return undefined;
          if (maturityRank(t.maturityRating) > maturityRank(options.maxMaturityRating ?? "adult")) {
            return undefined;
          }
        } else if (
          !isConsumerVisible(t, options.countryCode ?? "US", options.maxMaturityRating ?? "adult", nowMs)
        ) {
          return undefined;
        }
      }
      return {
        ...toTitleSummaryDto(t),
        ...(childRec
          ? {
              parentTitleId: childRec.parentTitleId,
              seasonNumber: childRec.seasonNumber,
              episodeNumber: childRec.episodeNumber,
            }
          : {}),
      };
    };

    let hero = parsed.hero;
    if (!options.includeDrafts && hero && typeof hero.titleId === "string") {
      if (!resolveItem(hero.titleId)) {
        hero = null;
      }
    }

    const resolveParentSectionIds = (
      parentTitleId: string,
      sectionType: string,
    ): string[] => {
      const direct = [...(directChildrenByParent.get(parentTitleId) ?? [])].sort(sortByEpisodeOrder);
      const seasons = direct.filter((c) => c.type === "season");
      const directEpisodes = direct.filter((c) => c.type !== "season");
      const seasonEpisodes = seasons.flatMap((s) =>
        [...(episodesBySeason.get(s.id) ?? [])].sort(sortByEpisodeOrder),
      );
      const allEpisodes = [...seasonEpisodes, ...directEpisodes];

      if (sectionType === "tvshow_tab") {
        if (seasons.length > 0) {
          return [...seasons.map((s) => s.id), ...allEpisodes.map((e) => e.id)];
        }
        return allEpisodes.map((e) => e.id);
      }
      if (sectionType === "tvshow_season") {
        return allEpisodes.length > 0
          ? allEpisodes.map((e) => e.id)
          : seasons.map((s) => s.id);
      }
      return direct.map((c) => c.id);
    };

    const sections = parsed.sections.map((section) => {
      const col = section.collectionId ? collectionsMap.get(section.collectionId) : undefined;
      const explicitIds = section.collectionId
        ? col && (options.includeDrafts || col.isActive)
          ? col.titleIds
          : []
        : section.titleIds ?? [];
      const explicitHierarchyIds =
        section.type === "tvshow_season" && explicitIds.length > 0
          ? explicitIds.flatMap((id) => {
              const direct = [...(directChildrenByParent.get(id) ?? [])].sort(sortByEpisodeOrder);
              const seasons = direct.filter((c) => c.type === "season");
              const directEpisodes = direct.filter((c) => c.type !== "season");
              const seasonEpisodes = seasons.flatMap((s) =>
                [...(episodesBySeason.get(s.id) ?? [])].sort(sortByEpisodeOrder),
              );
              return [
                ...seasons.map((s) => s.id),
                ...seasonEpisodes.map((e) => e.id),
                ...directEpisodes.map((e) => e.id),
              ];
            })
          : [];
      const sourceIds =
        explicitIds.length > 0
          ? Array.from(new Set([...explicitIds, ...explicitHierarchyIds]))
          : section.parentTitleId
            ? resolveParentSectionIds(section.parentTitleId, section.type)
            : [];
      const items = sourceIds
        .map(resolveItem)
        .filter((item): item is NonNullable<typeof item> => item !== undefined);
      return {
        ...section,
        items,
      };
    });

    const rails =
      parsed.rails.length > 0
        ? parsed.rails.map((r) => ({
            id: r.id,
            title: r.title,
            items: r.titleIds
              .map(resolveItem)
              .filter((item): item is NonNullable<typeof item> => item !== undefined),
          }))
        : sections
            .filter((s) => s.type === "collection_rail" || s.type === "collection_grid")
            .map((s) => ({
              id: s.id,
              title: s.title,
              items: s.items,
            }));

    return {
      id: config.id,
      pageSlug: config.pageSlug,
      platform: config.platform,
      status: config.status,
      version: config.version,
      publishedAt: config.publishedAt ? config.publishedAt.toISOString() : null,
      ...(parsed.pageMeta ? { pageMeta: parsed.pageMeta } : {}),
      hero,
      sections,
      rails,
    };
  }

  async adminGetExperience(input: {
    claims: AccessTokenClaims;
    platform: string;
    pageSlug?: string;
    correlationId: string;
  }) {
    await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.experience.read",
      targetType: "experience_config",
      targetId: null,
      correlationId: input.correlationId,
    });

    const pageSlug = input.pageSlug ?? "home";
    const config = await this.repository.getExperienceConfig(input.platform, true, pageSlug);
    if (!config) {
      return {
        pageSlug,
        platform: input.platform,
        status: "draft" as const,
        version: 0,
        publishedAt: null,
        hero: null,
        sections: [],
        rails: [],
      };
    }
    return this.hydrateExperienceConfig(config, { includeDrafts: true });
  }

  async adminUpdateExperience(input: {
    claims: AccessTokenClaims;
    platform: string;
    pageSlug?: string;
    layoutJson: Record<string, unknown>;
    publish: boolean;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.experience.update",
      targetType: "experience_config",
      targetId: null,
      correlationId: input.correlationId,
    });

    const saved = await this.repository.saveExperienceConfig({
      platform: input.platform,
      pageSlug: input.pageSlug ?? "home",
      layoutJson: input.layoutJson,
      publish: input.publish,
    });

    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.experience.update",
      targetType: "experience_config",
      targetId: saved.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        platform: saved.platform,
        pageSlug: saved.pageSlug,
        version: saved.version,
        status: saved.status,
      }),
    });

    return this.hydrateExperienceConfig(saved, { includeDrafts: true });
  }

  async adminListExperiencePages(input: {
    claims: AccessTokenClaims;
    platform?: string | undefined;
    correlationId: string;
  }) {
    await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.experience.pages.list",
      targetType: "experience_config",
      targetId: null,
      correlationId: input.correlationId,
    });
    const rows = await this.repository.listExperiencePages(input.platform);
    return {
      data: rows.map((row) => {
        const parsed = parseExperienceLayout(row.layoutJson);
        return {
          pageSlug: row.pageSlug,
          ...(parsed.pageMeta?.pageName ? { pageName: parsed.pageMeta.pageName } : {}),
          ...(parsed.pageMeta?.description ? { description: parsed.pageMeta.description } : {}),
          ...(parsed.pageMeta?.thumbnailUrl ? { thumbnailUrl: parsed.pageMeta.thumbnailUrl } : {}),
          platform: row.platform,
          status: row.status,
          version: row.version,
          sectionCount: parsed.sections.length,
          publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
          updatedAt: row.createdAt.toISOString(),
        };
      }),
    };
  }

  async adminCreateExperiencePage(input: {
    claims: AccessTokenClaims;
    pageName: string;
    pageSlug: string;
    description?: string | undefined;
    thumbnailUrl?: string | undefined;
    seoTitle?: string | undefined;
    platform: string;
    starterWidgetType?:
      | "main_banner"
      | "main_card_slider"
      | "vertical_thumbnail_banner"
      | "simple_banner"
      | "live_tv_guide"
      | "blank"
      | undefined;
    publish: boolean;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.experience.page.create",
      targetType: "experience_config",
      targetId: null,
      correlationId: input.correlationId,
    });

    const sanitizedSlug = input.pageSlug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);
    if (!sanitizedSlug) {
      throw new AppError(400, "ERR_VALIDATION", "Valid page slug is required");
    }

    const existing = await this.repository.listExperiencePages(input.platform);
    const conflict = existing.some(
      (row) => row.pageSlug === sanitizedSlug && row.platform === input.platform,
    );
    if (conflict) {
      throw new AppError(409, "ERR_CONFLICT", "Experience page already exists for this platform");
    }

    const pageMeta: ExperiencePageMetaRecord = {
      pageName: input.pageName.trim(),
      ...(input.description?.trim() ? { description: input.description.trim() } : {}),
      ...(input.thumbnailUrl?.trim() ? { thumbnailUrl: input.thumbnailUrl.trim() } : {}),
      ...(input.seoTitle?.trim() ? { seoTitle: input.seoTitle.trim() } : {}),
    };

    const starterType =
      input.starterWidgetType && input.starterWidgetType !== "blank"
        ? input.starterWidgetType
        : input.starterWidgetType === undefined
          ? "main_banner"
          : null;

    const initialSections = starterType
      ? [
          {
            id: `sec-hero-${crypto.randomUUID().slice(0, 8)}`,
            type: starterType,
            title: input.pageName.trim(),
            headline: input.pageName.trim(),
            subheadline: input.description?.trim() || "Curated streaming showcase",
            ctaLabel: "Watch Now",
            ctaHref: `/p/${sanitizedSlug}`,
            artworkUrl: input.thumbnailUrl?.trim() || undefined,
            titleIds: [],
            ...(starterType === "live_tv_guide"
              ? { layoutVariant: "follow_live", displayMode: "tabs" }
              : {}),
          },
        ]
      : [];

    const saved = await this.repository.saveExperienceConfig({
      platform: input.platform,
      pageSlug: sanitizedSlug,
      layoutJson: {
        pageMeta,
        hero: null,
        rails: [],
        sections: initialSections,
      },
      publish: input.publish,
    });

    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.experience.page.create",
      targetType: "experience_config",
      targetId: saved.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        platform: saved.platform,
        pageSlug: saved.pageSlug,
        status: saved.status,
      }),
    });

    return this.hydrateExperienceConfig(saved, { includeDrafts: true });
  }

  async adminDeleteExperiencePage(input: {
    claims: AccessTokenClaims;
    pageSlug: string;
    platform?: string | undefined;
    correlationId: string;
  }): Promise<void> {
    const roles = await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.experience.page.delete",
      targetType: "experience_config",
      targetId: null,
      correlationId: input.correlationId,
    });
    const deleted = await this.repository.deleteExperiencePage(input.pageSlug, input.platform);
    if (deleted === 0) {
      throw new AppError(404, "ERR_NOT_FOUND", "Experience page not found");
    }

    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.experience.page.delete",
      targetType: "experience_config",
      targetId: null,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        pageSlug: input.pageSlug,
        platform: input.platform ?? "any",
        deletedVersions: deleted,
      }),
    });
  }

  async adminGetExperienceHistory(input: {
    claims: AccessTokenClaims;
    platform: string;
    pageSlug: string;
    correlationId: string;
  }) {
    await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.experience.history.read",
      targetType: "experience_config",
      targetId: null,
      correlationId: input.correlationId,
    });
    const rows = await this.repository.listExperienceHistory(input.platform, input.pageSlug);
    return {
      data: rows.map((row) => ({
        id: row.id,
        pageSlug: row.pageSlug,
        platform: row.platform,
        status: row.status,
        version: row.version,
        publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  async adminRollbackExperience(input: {
    claims: AccessTokenClaims;
    versionId: string;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.experience.rollback",
      targetType: "experience_config",
      targetId: input.versionId,
      correlationId: input.correlationId,
    });
    const target = await this.repository.getExperienceConfigById(input.versionId);
    if (!target) {
      throw new AppError(404, "ERR_NOT_FOUND", "Experience version not found");
    }
    const saved = await this.repository.saveExperienceConfig({
      platform: target.platform,
      pageSlug: target.pageSlug,
      layoutJson: target.layoutJson,
      publish: true,
    });
    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.experience.rollback",
      targetType: "experience_config",
      targetId: saved.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        platform: saved.platform,
        pageSlug: saved.pageSlug,
        restoredFromVersionId: input.versionId,
        restoredFromVersion: target.version,
        newVersion: saved.version,
      }),
    });
    return this.hydrateExperienceConfig(saved, { includeDrafts: true });
  }

  async adminGetExperienceNavigation(input: {
    claims: AccessTokenClaims;
    platform: string;
    correlationId: string;
  }) {
    await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.experience.navigation.read",
      targetType: "experience_navigation",
      targetId: null,
      correlationId: input.correlationId,
    });
    const rec = await this.repository.getExperienceNavigation(input.platform, true);
    if (!rec) {
      return {
        id: null,
        platform: input.platform,
        status: "draft" as const,
        version: 0,
        publishedAt: null,
        items: [],
        header: DEFAULT_HEADER_CONFIG,
      };
    }
    return {
      id: rec.id,
      platform: rec.platform,
      status: rec.status,
      version: rec.version,
      publishedAt: rec.publishedAt ? rec.publishedAt.toISOString() : null,
      items: rec.items,
      header: rec.header ?? DEFAULT_HEADER_CONFIG,
    };
  }

  async adminUpdateExperienceNavigation(input: {
    claims: AccessTokenClaims;
    platform: string;
    items: ExperienceNavItemRecord[];
    header?: ExperienceHeaderConfigRecord | undefined;
    publish: boolean;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.experience.navigation.update",
      targetType: "experience_navigation",
      targetId: null,
      correlationId: input.correlationId,
    });
    const saved = await this.repository.saveExperienceNavigation({
      platform: input.platform,
      items: input.items,
      header: input.header,
      publish: input.publish,
    });
    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.experience.navigation.update",
      targetType: "experience_navigation",
      targetId: saved.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        platform: saved.platform,
        status: saved.status,
        version: saved.version,
        itemCount: saved.items.length,
        hasHeader: Boolean(saved.header),
      }),
    });
    return {
      id: saved.id,
      platform: saved.platform,
      status: saved.status,
      version: saved.version,
      publishedAt: saved.publishedAt ? saved.publishedAt.toISOString() : null,
      items: saved.items,
      header: saved.header ?? DEFAULT_HEADER_CONFIG,
    };
  }

  /** Strips content-specific bindings (titleIds, collectionId, parentTitleId, items) so exported/imported bundles carry pure layout only. */
  private stripContentBindingsFromLayoutJson(layoutJson: Record<string, unknown>): Record<string, unknown> {
    const cloned = JSON.parse(JSON.stringify(layoutJson)) as Record<string, unknown>;
    if (cloned.hero && typeof cloned.hero === "object" && !Array.isArray(cloned.hero)) {
      const heroObj = { ...(cloned.hero as Record<string, unknown>) };
      delete heroObj.titleId;
      cloned.hero = heroObj;
    }
    if (Array.isArray(cloned.rails)) {
      cloned.rails = cloned.rails.map((rail) => {
        if (!rail || typeof rail !== "object") return rail;
        const r = { ...(rail as Record<string, unknown>) };
        r.titleIds = [];
        delete r.items;
        return r;
      });
    }
    if (Array.isArray(cloned.sections)) {
      cloned.sections = cloned.sections.map((section) => {
        if (!section || typeof section !== "object") return section;
        const s = { ...(section as Record<string, unknown>) };
        s.collectionId = null;
        s.parentTitleId = null;
        s.titleIds = [];
        delete s.items;
        if (Array.isArray(s.rows)) {
          s.rows = s.rows.map((row) => {
            if (!row || typeof row !== "object") return row;
            const r = { ...(row as Record<string, unknown>) };
            r.titleIds = [];
            delete r.items;
            return r;
          });
        }
        return s;
      });
    }
    return cloned;
  }

  async adminExportExperienceLayouts(input: {
    claims: AccessTokenClaims;
    platform?: string | undefined;
    pageSlug?: string | undefined;
    correlationId: string;
  }) {
    await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.experience.export",
      targetType: "experience_config",
      targetId: null,
      correlationId: input.correlationId,
    });

    const pageRows = await this.repository.listExperiencePages(input.platform);
    const filteredPages = input.pageSlug
      ? pageRows.filter((p) => p.pageSlug === input.pageSlug)
      : pageRows;

    const navRows = input.pageSlug
      ? []
      : await this.repository.listExperienceNavigations(input.platform);

    return {
      format: "tongdontv.experience.layout" as const,
      version: 1 as const,
      exportedAt: new Date().toISOString(),
      scope: {
        ...(input.platform ? { platform: input.platform } : {}),
        ...(input.pageSlug ? { pageSlug: input.pageSlug } : {}),
      },
      pages: filteredPages.map((p) => ({
        pageSlug: p.pageSlug,
        platform: p.platform,
        status: p.status,
        layoutJson: this.stripContentBindingsFromLayoutJson(p.layoutJson),
      })),
      navigation: navRows.map((n) => ({
        platform: n.platform,
        status: n.status,
        items: n.items,
        ...(n.header ? { header: n.header } : {}),
      })),
    };
  }

  async adminImportExperienceLayouts(input: {
    claims: AccessTokenClaims;
    bundle: {
      format: "tongdontv.experience.layout";
      version: 1;
      scope?: { platform?: string | undefined; pageSlug?: string | undefined } | undefined;
      pages: Array<{
        pageSlug: string;
        platform: string;
        status: "draft" | "published";
        layoutJson: Record<string, unknown>;
      }>;
      navigation: Array<{
        platform: string;
        status: "draft" | "published";
        items: ExperienceNavItemRecord[];
        header?: ExperienceHeaderConfigRecord | undefined;
      }>;
    };
    mode: "merge" | "replace";
    publish?: boolean | undefined;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.experience.import",
      targetType: "experience_config",
      targetId: null,
      correlationId: input.correlationId,
    });

    if (input.mode === "replace") {
      const targetPlatform = input.bundle.scope?.platform;
      const scopePlatform = targetPlatform && targetPlatform !== "all" ? targetPlatform : undefined;
      if (input.bundle.scope?.pageSlug) {
        await this.repository.deleteExperiencePage(input.bundle.scope.pageSlug, scopePlatform);
      } else {
        await this.repository.deleteExperienceConfigsByPlatform(scopePlatform);
        if (input.bundle.navigation.length > 0) {
          await this.repository.deleteExperienceNavigationsByPlatform(scopePlatform);
        }
      }
    }

    let importedPages = 0;
    let skippedPages = 0;
    for (const page of input.bundle.pages) {
      const sanitizedSlug = page.pageSlug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 80);
      if (!sanitizedSlug) {
        skippedPages += 1;
        continue;
      }
      const cleanLayout = this.stripContentBindingsFromLayoutJson(page.layoutJson);
      const shouldPublish = input.publish ?? page.status === "published";
      await this.repository.saveExperienceConfig({
        platform: page.platform,
        pageSlug: sanitizedSlug,
        layoutJson: cleanLayout,
        publish: shouldPublish,
      });
      importedPages += 1;
    }

    let importedNavigation = 0;
    for (const nav of input.bundle.navigation) {
      const shouldPublish = input.publish ?? nav.status === "published";
      await this.repository.saveExperienceNavigation({
        platform: nav.platform,
        items: nav.items,
        ...(nav.header ? { header: nav.header } : {}),
        publish: shouldPublish,
      });
      importedNavigation += 1;
    }

    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.experience.import",
      targetType: "experience_config",
      targetId: null,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        mode: input.mode,
        importedPages,
        importedNavigation,
        skippedPages,
      }),
    });

    return {
      mode: input.mode,
      importedPages,
      importedNavigation,
      skippedPages,
      importedAt: new Date().toISOString(),
    };
  }

  async adminGetExperienceAppearance(input: {
    claims: AccessTokenClaims;
    platform: string;
    correlationId: string;
  }) {
    await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.experience.appearance.read",
      targetType: "experience_appearance",
      targetId: null,
      correlationId: input.correlationId,
    });
    const rec = await this.repository.getExperienceAppearance(input.platform, true);
    if (!rec) {
      return {
        id: null,
        platform: input.platform,
        status: "draft" as const,
        version: 0,
        publishedAt: null,
        theme: DEFAULT_APPEARANCE_THEME,
        popups: [],
        footer: DEFAULT_FOOTER_CONFIG,
      };
    }
    return {
      id: rec.id,
      platform: rec.platform,
      status: rec.status,
      version: rec.version,
      publishedAt: rec.publishedAt ? rec.publishedAt.toISOString() : null,
      theme: rec.theme,
      popups: rec.popups,
      footer: rec.footer ?? DEFAULT_FOOTER_CONFIG,
    };
  }

  async adminUpdateExperienceAppearance(input: {
    claims: AccessTokenClaims;
    platform: string;
    theme: ExperienceThemePresetRecord;
    popups: ExperiencePopupRecord[];
    footer?: ExperienceFooterConfigRecord | undefined;
    publish: boolean;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.experience.appearance.update",
      targetType: "experience_appearance",
      targetId: null,
      correlationId: input.correlationId,
    });
    const saved = await this.repository.saveExperienceAppearance({
      platform: input.platform,
      theme: input.theme,
      popups: input.popups,
      footer: input.footer,
      publish: input.publish,
    });
    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.experience.appearance.update",
      targetType: "experience_appearance",
      targetId: saved.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({
        platform: saved.platform,
        status: saved.status,
        version: saved.version,
        presetName: saved.theme.presetName,
        popupCount: saved.popups.length,
        hasFooter: Boolean(saved.footer),
      }),
    });
    return {
      id: saved.id,
      platform: saved.platform,
      status: saved.status,
      version: saved.version,
      publishedAt: saved.publishedAt ? saved.publishedAt.toISOString() : null,
      theme: saved.theme,
      popups: saved.popups,
      footer: saved.footer ?? DEFAULT_FOOTER_CONFIG,
    };
  }

  private async resolveMaxMaturityRating(
    profileId: string | undefined,
    claims: AccessTokenClaims | undefined,
  ): Promise<string> {
    if (!profileId || !claims) return "adult";
    const profile = await this.repository.getProfileForUser(profileId, claims.sub);
    if (!profile) return "adult";
    return profile.isKids ? "pg" : profile.maturityRating;
  }

  async getHomeExperience(input: {
    platform?: string | undefined;
    profileId?: string | undefined;
    claims?: AccessTokenClaims | undefined;
    countryCode: string;
  }) {
    const maxMaturityRating = await this.resolveMaxMaturityRating(input.profileId, input.claims);
    const platform = input.platform ?? "web";
    const config = await this.repository.getExperienceConfig(platform, false, "home");
    if (!config) {
      return { pageSlug: "home", platform, hero: null, sections: [], rails: [] };
    }
    return this.hydrateExperienceConfig(config, {
      includeDrafts: false,
      countryCode: input.countryCode,
      maxMaturityRating,
    });
  }

  async getExperiencePage(input: {
    pageSlug: string;
    platform?: string | undefined;
    profileId?: string | undefined;
    claims?: AccessTokenClaims | undefined;
    countryCode: string;
  }) {
    const maxMaturityRating = await this.resolveMaxMaturityRating(input.profileId, input.claims);
    const platform = input.platform ?? "web";
    const config = await this.repository.getExperienceConfig(platform, false, input.pageSlug);
    if (!config) {
      throw new AppError(404, "ERR_NOT_FOUND", "Experience page not found or unpublished");
    }
    return this.hydrateExperienceConfig(config, {
      includeDrafts: false,
      countryCode: input.countryCode,
      maxMaturityRating,
    });
  }

  async getExperienceBootstrap(input: {
    platform?: string | undefined;
    pageSlug?: string | undefined;
    profileId?: string | undefined;
    claims?: AccessTokenClaims | undefined;
    countryCode: string;
  }) {
    const maxMaturityRating = await this.resolveMaxMaturityRating(input.profileId, input.claims);
    const platform = input.platform ?? "web";
    const pageSlug = input.pageSlug ?? "home";

    const [pageConfig, navRec, appRec] = await Promise.all([
      this.repository.getExperienceConfig(platform, false, pageSlug),
      this.repository.getExperienceNavigation(platform, false),
      this.repository.getExperienceAppearance(platform, false),
    ]);

    const page = pageConfig
      ? await this.hydrateExperienceConfig(pageConfig, {
          includeDrafts: false,
          countryCode: input.countryCode,
          maxMaturityRating,
        })
      : { pageSlug, platform, hero: null, sections: [], rails: [] };

    const navigation = navRec
      ? {
          id: navRec.id,
          platform: navRec.platform,
          status: navRec.status,
          version: navRec.version,
          publishedAt: navRec.publishedAt ? navRec.publishedAt.toISOString() : null,
          items: navRec.items.filter((item) => item.isActive),
          header: navRec.header ?? DEFAULT_HEADER_CONFIG,
        }
      : {
          id: null,
          platform,
          status: "published" as const,
          version: 0,
          publishedAt: null,
          items: [],
          header: DEFAULT_HEADER_CONFIG,
        };

    const appearance = appRec
      ? {
          id: appRec.id,
          platform: appRec.platform,
          status: appRec.status,
          version: appRec.version,
          publishedAt: appRec.publishedAt ? appRec.publishedAt.toISOString() : null,
          theme: appRec.theme,
          popups: appRec.popups.filter((p) => p.isActive),
          footer: appRec.footer ?? DEFAULT_FOOTER_CONFIG,
        }
      : {
          id: null,
          platform,
          status: "published" as const,
          version: 0,
          publishedAt: null,
          theme: DEFAULT_APPEARANCE_THEME,
          popups: [],
          footer: DEFAULT_FOOTER_CONFIG,
        };

    return {
      platform,
      pageSlug,
      page,
      navigation,
      appearance,
    };
  }

  async listCatalogTitles(input: {
    countryCode: string;
    type?: string | undefined;
    maturity?: string | undefined;
    page: number;
    limit: number;
  }) {
    const res = await this.repository.listPublishedTitles({
      countryCode: input.countryCode,
      type: input.type,
      maturity: input.maturity,
      page: input.page,
      limit: input.limit,
    });
    return {
      data: res.items.map(serializeTitleSummary),
      pagination: buildPagination(res.total, input.page, input.limit),
    };
  }

  async searchCatalog(input: {
    countryCode: string;
    q: string;
    page: number;
    limit: number;
  }) {
    const res = await this.repository.listPublishedTitles({
      countryCode: input.countryCode,
      searchQ: input.q,
      page: input.page,
      limit: input.limit,
    });
    return {
      data: res.items.map(serializeTitleSummary),
      pagination: buildPagination(res.total, input.page, input.limit),
    };
  }

  async getCatalogTitle(input: {
    slug: string;
    countryCode: string;
    profileId?: string | undefined;
    claims?: AccessTokenClaims | undefined;
  }) {
    const title = await this.repository.getTitleBySlug(input.slug);
    if (!title || title.editorialStatus !== "published") {
      throw new AppError(404, "ERR_NOT_FOUND", "Title not found or unpublished");
    }
    if (title.publishAt && title.publishAt.getTime() > Date.now()) {
      throw new AppError(404, "ERR_NOT_FOUND", "Title not yet published");
    }

    if (input.profileId && input.claims) {
      const profile = await this.repository.getProfileForUser(input.profileId, input.claims.sub);
      if (profile) {
        const limit = profile.isKids ? "pg" : profile.maturityRating;
        if (maturityRank(title.maturityRating) > maturityRank(limit)) {
          throw new AppError(404, "ERR_NOT_FOUND", "Title restricted for selected profile");
        }
      }
    }

    const [rights, assets] = await Promise.all([
      this.repository.getTerritoryRights(title.id),
      this.repository.getTitleAssets(title.id),
    ]);
    const now = Date.now();
    const territoryAvailable = rights.some(
      (r) =>
        r.isAllowed &&
        r.countryCode.toUpperCase() === input.countryCode.toUpperCase() &&
        r.validFrom.getTime() <= now &&
        (r.validUntil === null || r.validUntil.getTime() > now),
    );

    if (!territoryAvailable) {
      throw new AppError(404, "ERR_NOT_FOUND", "Title unavailable in current territory");
    }

    let seasons: Array<ReturnType<typeof serializeTitleDetail> & { episodes: ReturnType<typeof serializeTitleDetail>[] }> | undefined;
    if (title.type === "series") {
      const seasonRecords = (await this.repository.listTitlesByParentIds([title.id])).filter(
        (c) =>
          c.type === "season" &&
          c.editorialStatus === "published" &&
          (!c.publishAt || c.publishAt.getTime() <= now),
      );
      const seasonIds = seasonRecords.map((s) => s.id);
      const episodeRecords =
        seasonIds.length > 0
          ? (await this.repository.listTitlesByParentIds(seasonIds)).filter(
              (c) =>
                c.type === "episode" &&
                c.editorialStatus === "published" &&
                (!c.publishAt || c.publishAt.getTime() <= now),
            )
          : [];
      const episodesBySeason = new Map<string, ContentTitleRecord[]>();
      for (const ep of episodeRecords) {
        if (!ep.parentTitleId) continue;
        const list = episodesBySeason.get(ep.parentTitleId) ?? [];
        list.push(ep);
        episodesBySeason.set(ep.parentTitleId, list);
      }
      seasons = seasonRecords.map((season) => ({
        ...serializeTitleDetail(season),
        episodes: (episodesBySeason.get(season.id) ?? []).map((ep) => serializeTitleDetail(ep)),
      }));
    }

    return {
      data: {
        ...serializeTitleSummary(title),
        editorialStatus: title.editorialStatus,
        publishAt: title.publishAt ? title.publishAt.toISOString() : null,
        territoryAvailable,
        assets,
        ...(seasons !== undefined ? { seasons } : {}),
      },
    };
  }

  async adminListCollections(input: { claims: AccessTokenClaims; correlationId: string }) {
    await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.collection.list",
      targetType: "collection",
      targetId: null,
      correlationId: input.correlationId,
    });
    return this.repository.listCollections();
  }

  async adminCreateCollection(input: {
    claims: AccessTokenClaims;
    slug: string;
    title: string;
    kind: string;
    sortOrder: number;
    isActive: boolean;
    titleIds: string[];
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.collection.create",
      targetType: "collection",
      targetId: null,
      correlationId: input.correlationId,
    });
    try {
      const col = await this.repository.createCollection({
        slug: input.slug,
        title: input.title,
        kind: input.kind,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
        titleIds: input.titleIds,
      });
      await this.repository.insertAuditEvent({
        actorUserId: input.claims.sub,
        actorRole: roles[0] ?? "content_editor",
        action: "cms.collection.create",
        targetType: "collection",
        targetId: col.id,
        correlationId: input.correlationId,
        outcome: "success",
        metadataRedacted: redactAuditMetadata({ slug: col.slug, titleCount: col.titleIds.length }),
      });
      return col;
    } catch (err) {
      if (err instanceof Error && err.message === "DUPLICATE_SLUG") {
        throw new AppError(409, "ERR_CONFLICT", "Collection slug already exists");
      }
      throw err;
    }
  }

  async adminUpdateCollection(input: {
    claims: AccessTokenClaims;
    id: string;
    slug: string;
    title: string;
    kind: string;
    sortOrder: number;
    isActive: boolean;
    titleIds: string[];
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.collection.update",
      targetType: "collection",
      targetId: input.id,
      correlationId: input.correlationId,
    });
    const col = await this.repository.updateCollection(input.id, {
      slug: input.slug,
      title: input.title,
      kind: input.kind,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
      titleIds: input.titleIds,
    });
    if (!col) {
      throw new AppError(404, "ERR_NOT_FOUND", "Collection not found");
    }
    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.collection.update",
      targetType: "collection",
      targetId: col.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({ slug: col.slug, titleCount: col.titleIds.length }),
    });
    return col;
  }

  /** CR-040: public DR-002 Live TV schedule for the requested window. */
  async getLiveTvSchedule(input: {
    countryCode: string;
    from?: string | undefined;
    to?: string | undefined;
    channelSlug?: string | undefined;
  }) {
    const now = Date.now();
    const fromDate = input.from
      ? new Date(input.from)
      : new Date(now - LIVE_TV_DEFAULT_WINDOW_BEFORE_MS);
    const toDate = input.to
      ? new Date(input.to)
      : new Date(now + LIVE_TV_DEFAULT_WINDOW_AFTER_MS);
    if (
      Number.isNaN(fromDate.getTime()) ||
      Number.isNaN(toDate.getTime()) ||
      fromDate.getTime() >= toDate.getTime()
    ) {
      throw new AppError(400, "ERR_VALIDATION", "Schedule window requires from before to");
    }
    const rows = await this.repository.listPublishedLiveTvSchedule({
      countryCode: input.countryCode,
      from: fromDate,
      to: toDate,
      channelSlug: input.channelSlug,
    });
    return {
      data: rows.map((row) => serializePublicLiveTvChannel(row.channel, row.programmes)),
      window: { from: fromDate.toISOString(), to: toDate.toISOString() },
    };
  }

  /** CR-037/CR-040: admin read of one channel's full schedule. */
  async adminGetLiveTvSchedule(input: {
    claims: AccessTokenClaims;
    channelId: string;
    correlationId: string;
  }) {
    await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.live_tv.schedule.read",
      targetType: "live_tv_channel",
      targetId: input.channelId,
      correlationId: input.correlationId,
    });
    const channel = await this.requireLiveTvChannel(input.channelId);
    const programmes = await this.repository.listLiveTvProgrammes(channel.id);
    return serializeAdminLiveTvSchedule(channel, programmes);
  }

  /** CR-040: admin replace of one channel's programmes (audited, DR-004). */
  async adminReplaceLiveTvSchedule(input: {
    claims: AccessTokenClaims;
    channelId: string;
    programmes: {
      title: string;
      description?: string | undefined;
      episode?: string | null | undefined;
      start: string;
      end: string;
      isMovie?: boolean | undefined;
    }[];
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.live_tv.schedule.replace",
      targetType: "live_tv_channel",
      targetId: input.channelId,
      correlationId: input.correlationId,
    });
    const channel = await this.requireLiveTvChannel(input.channelId);
    const mapped: LiveTvProgrammeInput[] = input.programmes.map((p) => ({
      title: p.title,
      description: p.description ?? "",
      episode: p.episode ?? null,
      start: new Date(p.start),
      end: new Date(p.end),
      isMovie: p.isMovie ?? false,
    }));
    for (const p of mapped) {
      if (
        Number.isNaN(p.start.getTime()) ||
        Number.isNaN(p.end.getTime()) ||
        p.start.getTime() >= p.end.getTime()
      ) {
        throw new AppError(400, "ERR_VALIDATION", "Programme end must be after start");
      }
    }
    const saved = await this.repository.replaceLiveTvProgrammes(channel.id, mapped);
    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.live_tv.schedule.replace",
      targetType: "live_tv_channel",
      targetId: channel.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({ programmeCount: saved.length }),
    });
    return serializeAdminLiveTvSchedule(channel, saved);
  }

  private async requireLiveTvChannel(channelId: string): Promise<ContentTitleRecord> {
    const channel = await this.repository.getTitleById(channelId);
    if (!channel) {
      throw new AppError(404, "ERR_NOT_FOUND", "Live TV channel not found");
    }
    if (channel.type !== "live_tv") {
      throw new AppError(400, "ERR_VALIDATION", "Title is not a live_tv channel");
    }
    return channel;
  }

  async adminDeleteCollection(input: {
    claims: AccessTokenClaims;
    id: string;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.collection.delete",
      targetType: "collection",
      targetId: input.id,
      correlationId: input.correlationId,
    });
    const deleted = await this.repository.deleteCollection(input.id);
    if (!deleted) {
      throw new AppError(404, "ERR_NOT_FOUND", "Collection not found");
    }
    await this.repository.insertAuditEvent({
      actorUserId: input.claims.sub,
      actorRole: roles[0] ?? "content_editor",
      action: "cms.collection.delete",
      targetType: "collection",
      targetId: input.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: redactAuditMetadata({ deleted: true }),
    });
  }
}
