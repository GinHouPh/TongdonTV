import crypto from "node:crypto";
import type { Pool } from "pg";
import { decryptSecret } from "@tongdontv/services/identity";
import type {
  ConsumerCatalogTitle,
  EditorialStatus,
  PublishBlockerAsset,
  PublishBlockerTerritoryRight,
} from "@tongdontv/services/content";

export interface CastCrewMember {
  name: string;
  role: string;
}

export interface ContentTitleRecord {
  id: string;
  slug: string;
  type: string;
  parentTitleId: string | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
  title: string;
  synopsis: string | null;
  maturityRating: string;
  editorialStatus: EditorialStatus;
  publishAt: Date | null;
  version: number;
  genres: string[];
  castCrew: CastCrewMember[];
  relatedTitleIds: string[];
  /** Live TV only; null for other types. */
  streamUrl: string | null;
  channelNumber: string | null;
  /** TMDb-aligned descriptive metadata; nulls/empties when unset. */
  year: number | null;
  releaseDate: string | null;
  lastAirDate: string | null;
  runtimeMinutes: number | null;
  rating: number | null;
  voteCount: number | null;
  tmdbId: string | null;
  imdbId: string | null;
  tagline: string | null;
  originalTitle: string | null;
  originalLanguage: string | null;
  releaseStatus: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  homepage: string | null;
  budget: number | null;
  revenue: number | null;
  popularity: number | null;
  originCountries: string[];
  languages: string[];
  productionCompanies: string[];
  productionCountries: string[];
  spokenLanguages: string[];
  collectionName: string | null;
  numberOfSeasons: number | null;
  numberOfEpisodes: number | null;
  inProduction: boolean | null;
  networks: string[];
  author: string | null;
  excerpt: string | null;
  thumbnailUrl: string | null;
  seoDescription: string | null;
  trailerUrl: string | null;
  viewCount: number;
  notificationEnabled: boolean;
  upcoming: boolean;
  adsEnabled: boolean;
  censorRating: string | null;
  tagIds: string[];
  categoryId: string | null;
  relatedProductIds: string[];
  assetSourceMode: string;
  videoSources: Record<string, unknown>[];
  audioSources: Record<string, unknown>[];
  subtitleSources: Record<string, unknown>[];
  artworkSources: Record<string, unknown>[];
  createdAt: Date;
}

/** One entry in a Live TV channel's programme schedule (CR-040). */
export interface LiveTvProgrammeRecord {
  id: string;
  channelTitleId: string;
  title: string;
  description: string;
  episode: string | null;
  startsAt: Date;
  endsAt: Date;
  isMovie: boolean;
}

/** A Live TV channel together with its (windowed or full) programme list. */
export interface LiveTvScheduleChannelRecord {
  channel: ContentTitleRecord;
  programmes: LiveTvProgrammeRecord[];
}

export interface LiveTvProgrammeInput {
  title: string;
  description?: string | undefined;
  episode?: string | null | undefined;
  start: Date;
  end: Date;
  isMovie?: boolean | undefined;
}

/** Write-side fields for the TMDb-aligned metadata columns (all optional). */
export interface TitleMetadataFields {
  seasonNumber?: number | null | undefined;
  episodeNumber?: number | null | undefined;
  year?: number | null | undefined;
  releaseDate?: string | null | undefined;
  lastAirDate?: string | null | undefined;
  runtimeMinutes?: number | null | undefined;
  rating?: number | null | undefined;
  voteCount?: number | null | undefined;
  tmdbId?: string | null | undefined;
  imdbId?: string | null | undefined;
  tagline?: string | null | undefined;
  originalTitle?: string | null | undefined;
  originalLanguage?: string | null | undefined;
  releaseStatus?: string | null | undefined;
  posterUrl?: string | null | undefined;
  backdropUrl?: string | null | undefined;
  homepage?: string | null | undefined;
  budget?: number | null | undefined;
  revenue?: number | null | undefined;
  popularity?: number | null | undefined;
  originCountries?: string[] | undefined;
  languages?: string[] | undefined;
  productionCompanies?: string[] | undefined;
  productionCountries?: string[] | undefined;
  spokenLanguages?: string[] | undefined;
  collectionName?: string | null | undefined;
  numberOfSeasons?: number | null | undefined;
  numberOfEpisodes?: number | null | undefined;
  inProduction?: boolean | null | undefined;
  networks?: string[] | undefined;
  author?: string | null | undefined;
  excerpt?: string | null | undefined;
  thumbnailUrl?: string | null | undefined;
  seoDescription?: string | null | undefined;
  trailerUrl?: string | null | undefined;
  viewCount?: number | null | undefined;
  notificationEnabled?: boolean | null | undefined;
  upcoming?: boolean | null | undefined;
  adsEnabled?: boolean | null | undefined;
  censorRating?: string | null | undefined;
  tagIds?: string[] | undefined;
  categoryId?: string | null | undefined;
  collectionIds?: string[] | undefined;
  relatedProductIds?: string[] | undefined;
  assetSourceMode?: string | undefined;
  videoSources?: Record<string, unknown>[] | undefined;
  audioSources?: Record<string, unknown>[] | undefined;
  subtitleSources?: Record<string, unknown>[] | undefined;
  artworkSources?: Record<string, unknown>[] | undefined;
}

export interface TitleWriteFields extends TitleMetadataFields {
  slug: string;
  type: string;
  parentTitleId: string | null;
  title: string;
  synopsis: string | null;
  maturityRating: string;
  genres: string[];
  castCrew: CastCrewMember[];
  relatedTitleIds: string[];
  streamUrl?: string | null | undefined;
  channelNumber?: string | null | undefined;
}

export interface ContentCollectionRecord {
  id: string;
  slug: string;
  title: string;
  kind: string;
  sortOrder: number;
  isActive: boolean;
  titleIds: string[];
}

export interface TerritoryRightRecord {
  id: string;
  titleId: string;
  countryCode: string;
  accessType: string;
  validFrom: Date;
  validUntil: Date | null;
  isAllowed: boolean;
}

export interface ExperienceConfigRecord {
  id: string;
  pageSlug: string;
  platform: string;
  layoutJson: Record<string, unknown>;
  status: "draft" | "published";
  version: number;
  publishedAt: Date | null;
  createdAt: Date;
}

export interface ExperienceNavItemRecord {
  id: string;
  parentId?: string | null | undefined;
  label: string;
  targetPageSlug: string;
  icon?: string | null | undefined;
  sortOrder: number;
  isActive: boolean;
  platforms: string[];
}

export interface ExperienceHeaderActionRecord {
  id: string;
  kind: "search" | "library" | "playlist" | "account" | "custom";
  label: string;
  href?: string | undefined;
  enabled: boolean;
  sortOrder?: number | undefined;
}

export interface ExperienceHeaderConfigRecord {
  logoShape: "square" | "rectangle";
  logoUrl?: string | undefined;
  logoText: string;
  logoAlt?: string | undefined;
  logoHref?: string | undefined;
  styleVariant: "solid" | "transparent_overlay" | "sticky";
  alignment?: "left" | "center" | undefined;
  heightPx?: number | undefined;
  actions: ExperienceHeaderActionRecord[];
}

export interface ExperienceNavigationRecord {
  id: string;
  platform: string;
  items: ExperienceNavItemRecord[];
  header?: ExperienceHeaderConfigRecord | undefined;
  status: "draft" | "published";
  version: number;
  publishedAt: Date | null;
  createdAt: Date;
}

export interface ExperienceThemePresetRecord {
  presetName: string;
  accentColor: string;
  surfaceMode: "dark" | "light";
  bannerText: string;
  bannerHref?: string | undefined;
}

export interface ExperiencePopupRecord {
  id: string;
  title: string;
  message: string;
  ctaLabel: string;
  ctaHref: string;
  validFrom?: string | null | undefined;
  validUntil?: string | null | undefined;
  isActive: boolean;
}

export interface ExperienceFooterLinkRecord {
  id: string;
  label: string;
  href: string;
}

export interface ExperienceFooterColumnRecord {
  id: string;
  title: string;
  links: ExperienceFooterLinkRecord[];
}

export interface ExperienceFooterConfigRecord {
  companyName: string;
  companyDescription: string;
  copyrightText: string;
  columns: ExperienceFooterColumnRecord[];
  socialLinks?: ExperienceFooterLinkRecord[] | undefined;
}

export interface ExperienceAppearanceRecord {
  id: string;
  platform: string;
  theme: ExperienceThemePresetRecord;
  popups: ExperiencePopupRecord[];
  footer?: ExperienceFooterConfigRecord | undefined;
  status: "draft" | "published";
  version: number;
  publishedAt: Date | null;
  createdAt: Date;
}

export interface ContentAuditInput {
  actorUserId: string | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string | null;
  correlationId: string;
  outcome: "success" | "denied" | "failure";
  metadataRedacted: Record<string, unknown>;
}

export interface ContentRepository {
  getUserRoles(userId: string): Promise<string[]>;
  getProfileForUser(
    profileId: string,
    userId: string,
  ): Promise<{ id: string; maturityRating: string; isKids: boolean } | null>;

  createTitle(input: TitleWriteFields): Promise<ContentTitleRecord>;

  updateTitle(
    input: TitleWriteFields & { id: string; expectedVersion: number },
  ): Promise<{ title: ContentTitleRecord | null; conflict: boolean }>;

  getTitleById(id: string): Promise<ContentTitleRecord | null>;
  getTitleBySlug(slug: string): Promise<ContentTitleRecord | null>;
  listTitlesByParentIds(parentIds: string[]): Promise<ContentTitleRecord[]>;

  listTitles(options: {
    status?: EditorialStatus | undefined;
    types?: string[] | undefined;
    parentTitleId?: string | undefined;
    seriesId?: string | undefined;
    page: number;
    limit: number;
  }): Promise<{ items: ContentTitleRecord[]; total: number }>;

  /**
   * Hard-deletes a title row and its dependents (assets, territory rights,
   * collection memberships). The caller (service) applies the published
   * guard; this is a raw row removal (CR-032).
   */
  deleteTitle(id: string): Promise<boolean>;

  getTitleSummaryCounts(): Promise<{
    total: number;
    byStatus: Record<EditorialStatus, number>;
  }>;

  listPublishedTitles(options: {
    countryCode: string;
    type?: string | undefined;
    maturity?: string | undefined;
    searchQ?: string | undefined;
    page: number;
    limit: number;
  }): Promise<{ items: ContentTitleRecord[]; total: number }>;

  /**
   * CR-040: published, publish_at-due, territory-visible `live_tv` channels
   * that have at least one programme overlapping `[from, to)`, ordered by
   * channel number then name. Programmes are filtered to the same window.
   */
  listPublishedLiveTvSchedule(options: {
    countryCode: string;
    from: Date;
    to: Date;
    channelSlug?: string | undefined;
  }): Promise<LiveTvScheduleChannelRecord[]>;

  /** All programmes for one channel, ordered by start time. */
  listLiveTvProgrammes(channelTitleId: string): Promise<LiveTvProgrammeRecord[]>;

  /** Atomically replaces a channel's programmes; returns them ordered by start. */
  replaceLiveTvProgrammes(
    channelTitleId: string,
    programmes: LiveTvProgrammeInput[],
  ): Promise<LiveTvProgrammeRecord[]>;

  getTitleAssets(titleId: string): Promise<PublishBlockerAsset[]>;
  getTerritoryRights(titleId: string): Promise<PublishBlockerTerritoryRight[]>;
  upsertTerritoryRight(input: {
    titleId: string;
    countryCode: string;
    accessType: string;
    validFrom: Date;
    validUntil: Date | null;
    isAllowed: boolean;
  }): Promise<TerritoryRightRecord>;

  updateTitleStatus(input: {
    id: string;
    targetStatus: EditorialStatus;
    publishAt: Date | null;
  }): Promise<ContentTitleRecord | null>;

  getExperienceConfig(
    platform: string,
    includeDrafts: boolean,
    pageSlug?: string,
  ): Promise<ExperienceConfigRecord | null>;
  getExperienceConfigById(id: string): Promise<ExperienceConfigRecord | null>;
  saveExperienceConfig(input: {
    platform: string;
    pageSlug?: string;
    layoutJson: Record<string, unknown>;
    publish: boolean;
  }): Promise<ExperienceConfigRecord>;
  listExperiencePages(platform?: string): Promise<ExperienceConfigRecord[]>;
  deleteExperiencePage(pageSlug: string, platform?: string): Promise<number>;
  listExperienceHistory(platform: string, pageSlug: string): Promise<ExperienceConfigRecord[]>;

  getExperienceNavigation(
    platform: string,
    includeDrafts: boolean,
  ): Promise<ExperienceNavigationRecord | null>;
  listExperienceNavigations(platform?: string): Promise<ExperienceNavigationRecord[]>;
  deleteExperienceConfigsByPlatform(platform?: string): Promise<number>;
  deleteExperienceNavigationsByPlatform(platform?: string): Promise<number>;
  saveExperienceNavigation(input: {
    platform: string;
    items: ExperienceNavItemRecord[];
    header?: ExperienceHeaderConfigRecord | undefined;
    publish: boolean;
  }): Promise<ExperienceNavigationRecord>;

  getExperienceAppearance(
    platform: string,
    includeDrafts: boolean,
  ): Promise<ExperienceAppearanceRecord | null>;
  saveExperienceAppearance(input: {
    platform: string;
    theme: ExperienceThemePresetRecord;
    popups: ExperiencePopupRecord[];
    footer?: ExperienceFooterConfigRecord | undefined;
    publish: boolean;
  }): Promise<ExperienceAppearanceRecord>;

  getTitlesWithCountriesByIds(ids: readonly string[]): Promise<Map<string, ConsumerCatalogTitle>>;
  getCollectionsByIds(ids: readonly string[]): Promise<Map<string, ContentCollectionRecord>>;

  /**
   * CR-036: collection memberships for titles, keyed by title id. Membership
   * is canonical in `collection_items`; the service projects it onto
   * `metadata.collectionIds` so title payloads and collection payloads agree.
   */
  getCollectionIdsByTitleIds(
    titleIds: readonly string[],
  ): Promise<Map<string, string[]>>;

  /**
   * CR-036: replaces a title's collection memberships (position = array order).
   * Called by the service after a title create/update that sent
   * `metadata.collectionIds`. No-op when the caller sent no collectionIds
   * (`undefined`), so imports/partials never wipe memberships accidentally.
   */
  syncTitleCollections(
    titleId: string,
    collectionIds: readonly string[] | undefined,
  ): Promise<void>;

  /** CR-036: whether a taxonomy category row exists (write validation). */
  categoryExists(id: string): Promise<boolean>;

  /**
   * CR-037: distinct managed genre names (genres table; in-memory: seeded
   * names). Titles only assign existing genres — unknown names are rejected
   * on title write by validateTitleTaxonomy.
   */
  listGenreNames(): Promise<string[]>;

  listCollections(): Promise<ContentCollectionRecord[]>;
  createCollection(input: {
    slug: string;
    title: string;
    kind: string;
    sortOrder: number;
    isActive: boolean;
    titleIds: string[];
  }): Promise<ContentCollectionRecord>;
  updateCollection(
    id: string,
    input: {
      slug: string;
      title: string;
      kind: string;
      sortOrder: number;
      isActive: boolean;
      titleIds: string[];
    },
  ): Promise<ContentCollectionRecord | null>;
  deleteCollection(id: string): Promise<boolean>;

  /**
   * Upserts each cast/crew name into the Person database (slugified, unique
   * per tenant). Called after every title create/update/import so Persons
   * stay in sync with imported media (Dec 2026).
   */
  syncPersonsFromCastCrew(members: CastCrewMember[]): Promise<void>;

  insertAuditEvent(input: ContentAuditInput): Promise<void>;

  /**
   * Resolves the encrypted metadata-provider API key (`metadata_tmdb` /
   * `metadata_omdb`) from `streaming_providers`. Returns the decrypted
   * `apiKey` field, or null when no active provider/key row exists.
   * The decrypted value must never leave the server (DR-005).
   */
  getMetadataProviderApiKey(adapterKey: string): Promise<string | null>;
}

export class InMemoryContentRepository implements ContentRepository {
  private readonly titles = new Map<string, ContentTitleRecord>();
  private readonly assets = new Map<string, PublishBlockerAsset[]>();
  private readonly rights = new Map<string, TerritoryRightRecord[]>();
  private readonly liveTvProgrammes = new Map<string, LiveTvProgrammeRecord[]>();
  private readonly experiences: ExperienceConfigRecord[] = [];
  private readonly experienceNavigations: ExperienceNavigationRecord[] = [];
  private readonly experienceAppearances: ExperienceAppearanceRecord[] = [];
  private readonly collections = new Map<string, ContentCollectionRecord>();
  readonly syncedPersons = new Map<string, { slug: string; name: string; excerpt: string | null }>();
  /** CR-036 test seam: category ids the taxonomy module would have created. */
  readonly categories = new Set<string>();

  seedCategory(id: string): void {
    this.categories.add(id);
  }

  /** CR-037 test seam: managed genre names the taxonomy module would have created. */
  readonly genreNames = new Set<string>();

  seedGenre(name: string): void {
    this.genreNames.add(name);
  }
  private readonly rolesByUserId: Map<string, string[]>;
  private readonly profiles = new Map<
    string,
    { id: string; userId: string; maturityRating: string; isKids: boolean }
  >();
  readonly auditEvents: ContentAuditInput[] = [];
  readonly metadataProviderKeys = new Map<string, string>();

  constructor(
    options: {
      rolesByUserId?: Map<string, string[]>;
      initialAssets?: Map<string, PublishBlockerAsset[]>;
    } = {},
  ) {
    this.rolesByUserId = options.rolesByUserId ?? new Map();
    if (options.initialAssets) {
      for (const [titleId, list] of options.initialAssets) {
        this.assets.set(titleId, [...list]);
      }
    }
  }

  seedAsset(titleId: string, asset: PublishBlockerAsset): void {
    const existing = this.assets.get(titleId) ?? [];
    existing.push(asset);
    this.assets.set(titleId, existing);
  }

  seedProfile(profile: { id: string; userId: string; maturityRating: string; isKids: boolean }): void {
    this.profiles.set(profile.id, profile);
  }

  async getUserRoles(userId: string): Promise<string[]> {
    return this.rolesByUserId.get(userId) ?? [];
  }

  async getProfileForUser(profileId: string, userId: string) {
    const profile = this.profiles.get(profileId);
    if (!profile || profile.userId !== userId) return null;
    return { id: profile.id, maturityRating: profile.maturityRating, isKids: profile.isKids };
  }

  async createTitle(input: TitleWriteFields): Promise<ContentTitleRecord> {
    for (const existing of this.titles.values()) {
      if (existing.slug === input.slug) {
        throw new Error("DUPLICATE_SLUG");
      }
    }
    const record: ContentTitleRecord = {
      id: crypto.randomUUID(),
      slug: input.slug,
      type: input.type,
      parentTitleId: input.parentTitleId,
      seasonNumber: input.seasonNumber ?? null,
      episodeNumber: input.episodeNumber ?? null,
      title: input.title,
      synopsis: input.synopsis,
      maturityRating: input.maturityRating,
      editorialStatus: "draft",
      publishAt: null,
      version: 1,
      genres: input.genres,
      castCrew: input.castCrew,
      relatedTitleIds: input.relatedTitleIds,
      streamUrl: input.streamUrl ?? null,
      channelNumber: input.channelNumber ?? null,
      year: input.year ?? null,
      releaseDate: input.releaseDate ?? null,
      lastAirDate: input.lastAirDate ?? null,
      runtimeMinutes: input.runtimeMinutes ?? null,
      rating: input.rating ?? null,
      voteCount: input.voteCount ?? null,
      tmdbId: input.tmdbId ?? null,
      imdbId: input.imdbId ?? null,
      tagline: input.tagline ?? null,
      originalTitle: input.originalTitle ?? null,
      originalLanguage: input.originalLanguage ?? null,
      releaseStatus: input.releaseStatus ?? null,
      posterUrl: input.posterUrl ?? null,
      backdropUrl: input.backdropUrl ?? null,
      homepage: input.homepage ?? null,
      budget: input.budget ?? null,
      revenue: input.revenue ?? null,
      popularity: input.popularity ?? null,
      originCountries: input.originCountries ?? [],
      languages: input.languages ?? [],
      productionCompanies: input.productionCompanies ?? [],
      productionCountries: input.productionCountries ?? [],
      spokenLanguages: input.spokenLanguages ?? [],
      collectionName: input.collectionName ?? null,
      numberOfSeasons: input.numberOfSeasons ?? null,
      numberOfEpisodes: input.numberOfEpisodes ?? null,
      inProduction: input.inProduction ?? null,
      networks: input.networks ?? [],
      author: input.author ?? null,
      excerpt: input.excerpt ?? null,
      thumbnailUrl: input.thumbnailUrl ?? null,
      seoDescription: input.seoDescription ?? null,
      trailerUrl: input.trailerUrl ?? null,
      viewCount: input.viewCount ?? 0,
      notificationEnabled: input.notificationEnabled ?? false,
      upcoming: input.upcoming ?? false,
      adsEnabled: input.adsEnabled ?? false,
      censorRating: input.censorRating ?? null,
      tagIds: input.tagIds ?? [],
      categoryId: input.categoryId ?? null,
      relatedProductIds: input.relatedProductIds ?? [],
      assetSourceMode: input.assetSourceMode ?? "upload",
      videoSources: input.videoSources ?? [],
      audioSources: input.audioSources ?? [],
      subtitleSources: input.subtitleSources ?? [],
      artworkSources: input.artworkSources ?? [],
      createdAt: new Date(),
    };
    this.titles.set(record.id, record);
    return record;
  }

  async updateTitle(input: TitleWriteFields & {
    id: string;
    expectedVersion: number;
  }): Promise<{ title: ContentTitleRecord | null; conflict: boolean }> {
    const existing = this.titles.get(input.id);
    if (!existing) {
      return { title: null, conflict: false };
    }
    if (existing.version !== input.expectedVersion) {
      return { title: null, conflict: true };
    }
    const updated: ContentTitleRecord = {
      ...existing,
      slug: input.slug,
      type: input.type,
      parentTitleId: input.parentTitleId,
      seasonNumber:
        input.seasonNumber === undefined ? existing.seasonNumber : input.seasonNumber,
      episodeNumber:
        input.episodeNumber === undefined ? existing.episodeNumber : input.episodeNumber,
      title: input.title,
      synopsis: input.synopsis,
      maturityRating: input.maturityRating,
      genres: input.genres,
      castCrew: input.castCrew,
      relatedTitleIds: input.relatedTitleIds,
      streamUrl: input.streamUrl ?? existing.streamUrl,
      channelNumber: input.channelNumber ?? existing.channelNumber,
      // Metadata: undefined keeps the stored value; explicit null clears it
      // (matches the streamUrl semantics above and the edit-page payload).
      year: input.year === undefined ? existing.year : input.year,
      releaseDate: input.releaseDate === undefined ? existing.releaseDate : input.releaseDate,
      lastAirDate: input.lastAirDate === undefined ? existing.lastAirDate : input.lastAirDate,
      runtimeMinutes:
        input.runtimeMinutes === undefined ? existing.runtimeMinutes : input.runtimeMinutes,
      rating: input.rating === undefined ? existing.rating : input.rating,
      voteCount: input.voteCount === undefined ? existing.voteCount : input.voteCount,
      tmdbId: input.tmdbId === undefined ? existing.tmdbId : input.tmdbId,
      imdbId: input.imdbId === undefined ? existing.imdbId : input.imdbId,
      tagline: input.tagline === undefined ? existing.tagline : input.tagline,
      originalTitle:
        input.originalTitle === undefined ? existing.originalTitle : input.originalTitle,
      originalLanguage:
        input.originalLanguage === undefined
          ? existing.originalLanguage
          : input.originalLanguage,
      releaseStatus:
        input.releaseStatus === undefined ? existing.releaseStatus : input.releaseStatus,
      posterUrl: input.posterUrl === undefined ? existing.posterUrl : input.posterUrl,
      backdropUrl: input.backdropUrl === undefined ? existing.backdropUrl : input.backdropUrl,
      homepage: input.homepage === undefined ? existing.homepage : input.homepage,
      budget: input.budget === undefined ? existing.budget : input.budget,
      revenue: input.revenue === undefined ? existing.revenue : input.revenue,
      popularity: input.popularity === undefined ? existing.popularity : input.popularity,
      // JSON list fields are always sent by the edit page; undefined keeps.
      originCountries: input.originCountries ?? existing.originCountries,
      languages: input.languages ?? existing.languages,
      productionCompanies: input.productionCompanies ?? existing.productionCompanies,
      productionCountries: input.productionCountries ?? existing.productionCountries,
      spokenLanguages: input.spokenLanguages ?? existing.spokenLanguages,
      collectionName:
        input.collectionName === undefined ? existing.collectionName : input.collectionName,
      numberOfSeasons:
        input.numberOfSeasons === undefined ? existing.numberOfSeasons : input.numberOfSeasons,
      numberOfEpisodes:
        input.numberOfEpisodes === undefined
          ? existing.numberOfEpisodes
          : input.numberOfEpisodes,
      inProduction: input.inProduction === undefined ? existing.inProduction : input.inProduction,
      networks: input.networks ?? existing.networks,
      author: input.author === undefined ? existing.author : input.author,
      excerpt: input.excerpt === undefined ? existing.excerpt : input.excerpt,
      thumbnailUrl: input.thumbnailUrl === undefined ? existing.thumbnailUrl : input.thumbnailUrl,
      seoDescription:
        input.seoDescription === undefined ? existing.seoDescription : input.seoDescription,
      trailerUrl: input.trailerUrl === undefined ? existing.trailerUrl : input.trailerUrl,
      viewCount: input.viewCount === undefined || input.viewCount === null ? existing.viewCount : input.viewCount,
      notificationEnabled:
        input.notificationEnabled === undefined || input.notificationEnabled === null
          ? existing.notificationEnabled
          : input.notificationEnabled,
      upcoming: input.upcoming === undefined || input.upcoming === null ? existing.upcoming : input.upcoming,
      adsEnabled: input.adsEnabled === undefined || input.adsEnabled === null ? existing.adsEnabled : input.adsEnabled,
      censorRating: input.censorRating === undefined ? existing.censorRating : input.censorRating,
      tagIds: input.tagIds ?? existing.tagIds,
      categoryId: input.categoryId === undefined ? existing.categoryId : input.categoryId,
      relatedProductIds: input.relatedProductIds ?? existing.relatedProductIds,
      assetSourceMode: input.assetSourceMode ?? existing.assetSourceMode,
      videoSources: input.videoSources ?? existing.videoSources,
      audioSources: input.audioSources ?? existing.audioSources,
      subtitleSources: input.subtitleSources ?? existing.subtitleSources,
      artworkSources: input.artworkSources ?? existing.artworkSources,
      version: existing.version + 1,
    };
    this.titles.set(existing.id, updated);
    return { title: updated, conflict: false };
  }

  async getTitleById(id: string): Promise<ContentTitleRecord | null> {
    return this.titles.get(id) ?? null;
  }

  async getTitleBySlug(slug: string): Promise<ContentTitleRecord | null> {
    for (const t of this.titles.values()) {
      if (t.slug === slug) return t;
    }
    return null;
  }

  async listTitlesByParentIds(parentIds: string[]): Promise<ContentTitleRecord[]> {
    if (parentIds.length === 0) return [];
    const allowed = new Set(parentIds);
    return Array.from(this.titles.values())
      .filter((t) => t.parentTitleId !== null && allowed.has(t.parentTitleId))
      .sort((a, b) => {
        const numA = a.type === "season" ? (a.seasonNumber ?? Number.MAX_SAFE_INTEGER) : (a.episodeNumber ?? Number.MAX_SAFE_INTEGER);
        const numB = b.type === "season" ? (b.seasonNumber ?? Number.MAX_SAFE_INTEGER) : (b.episodeNumber ?? Number.MAX_SAFE_INTEGER);
        if (numA !== numB) return numA - numB;
        return a.createdAt.getTime() - b.createdAt.getTime();
      });
  }

  async listTitles(options: {
    status?: EditorialStatus | undefined;
    types?: string[] | undefined;
    parentTitleId?: string | undefined;
    seriesId?: string | undefined;
    page: number;
    limit: number;
  }): Promise<{ items: ContentTitleRecord[]; total: number }> {
    const seriesChildIds = options.seriesId
      ? new Set(
          [...this.titles.values()]
            .filter((t) => t.parentTitleId === options.seriesId)
            .map((t) => t.id),
        )
      : null;
    const all = [...this.titles.values()]
      .filter((t) => (options.status ? t.editorialStatus === options.status : true))
      .filter((t) => (options.types && options.types.length > 0 ? options.types.includes(t.type) : true))
      .filter((t) => (options.parentTitleId ? t.parentTitleId === options.parentTitleId : true))
      .filter((t) =>
        options.seriesId
          ? t.parentTitleId === options.seriesId ||
            (t.parentTitleId !== null && (seriesChildIds?.has(t.parentTitleId) ?? false))
          : true,
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const start = (options.page - 1) * options.limit;
    return { items: all.slice(start, start + options.limit), total: all.length };
  }

  async deleteTitle(id: string): Promise<boolean> {
    if (!this.titles.has(id)) return false;
    // Delete the entire title tree (series -> seasons -> episodes) root-last
    // so children never violate the self-referencing parent FK.
    const subtreeIds = new Set<string>();
    const collect = (parentId: string): void => {
      for (const t of this.titles.values()) {
        if (t.parentTitleId === parentId && !subtreeIds.has(t.id)) {
          subtreeIds.add(t.id);
          collect(t.id);
        }
      }
    };
    subtreeIds.add(id);
    collect(id);
    for (const titleId of subtreeIds) {
      this.titles.delete(titleId);
      this.liveTvProgrammes.delete(titleId);
      this.assets.delete(titleId);
      this.rights.delete(titleId);
      for (const [collectionId, collection] of this.collections.entries()) {
        if (collection.titleIds.includes(titleId)) {
          this.collections.set(collectionId, {
            ...collection,
            titleIds: collection.titleIds.filter((item) => item !== titleId),
          });
        }
      }
    }
    for (const [titleId, title] of this.titles.entries()) {
      if (title.relatedTitleIds.some((relatedId) => subtreeIds.has(relatedId))) {
        this.titles.set(titleId, {
          ...title,
          relatedTitleIds: title.relatedTitleIds.filter((relatedId) => !subtreeIds.has(relatedId)),
        });
      }
    }
    return true;
  }

  async getTitleSummaryCounts() {
    const byStatus: Record<EditorialStatus, number> = {
      draft: 0,
      review: 0,
      approved: 0,
      scheduled: 0,
      published: 0,
      archived: 0,
    };
    for (const t of this.titles.values()) {
      byStatus[t.editorialStatus] = (byStatus[t.editorialStatus] ?? 0) + 1;
    }
    return { total: this.titles.size, byStatus };
  }

  async listPublishedTitles(options: {
    countryCode: string;
    type?: string | undefined;
    maturity?: string | undefined;
    searchQ?: string | undefined;
    page: number;
    limit: number;
  }): Promise<{ items: ContentTitleRecord[]; total: number }> {
    const now = Date.now();
    const country = options.countryCode.toUpperCase();
    const q = options.searchQ?.trim().toLowerCase();
    const filtered = [...this.titles.values()].filter((t) => {
      if (t.editorialStatus !== "published") return false;
      if (t.publishAt && t.publishAt.getTime() > now) return false;
      if (options.type && t.type !== options.type) return false;
      if (options.maturity && t.maturityRating.toLowerCase() !== options.maturity.toLowerCase()) {
        return false;
      }
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !(t.synopsis ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      const titleRights = this.rights.get(t.id) ?? [];
      return titleRights.some(
        (r) =>
          r.isAllowed &&
          r.countryCode.toUpperCase() === country &&
          r.validFrom.getTime() <= now &&
          (r.validUntil === null || r.validUntil.getTime() > now),
      );
    });
    const start = (options.page - 1) * options.limit;
    return { items: filtered.slice(start, start + options.limit), total: filtered.length };
  }

  async listPublishedLiveTvSchedule(options: {
    countryCode: string;
    from: Date;
    to: Date;
    channelSlug?: string | undefined;
  }): Promise<LiveTvScheduleChannelRecord[]> {
    const now = Date.now();
    const country = options.countryCode.toUpperCase();
    const fromMs = options.from.getTime();
    const toMs = options.to.getTime();
    const result: LiveTvScheduleChannelRecord[] = [];
    for (const channel of this.titles.values()) {
      if (channel.type !== "live_tv") continue;
      if (channel.editorialStatus !== "published") continue;
      if (channel.publishAt && channel.publishAt.getTime() > now) continue;
      if (options.channelSlug && channel.slug !== options.channelSlug) continue;
      const rights = this.rights.get(channel.id) ?? [];
      const visible = rights.some(
        (r) =>
          r.isAllowed &&
          r.countryCode.toUpperCase() === country &&
          r.validFrom.getTime() <= now &&
          (r.validUntil === null || r.validUntil.getTime() > now),
      );
      if (!visible) continue;
      const programmes = (this.liveTvProgrammes.get(channel.id) ?? [])
        .filter((p) => p.startsAt.getTime() < toMs && p.endsAt.getTime() > fromMs)
        .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
      if (programmes.length === 0) continue;
      result.push({ channel, programmes });
    }
    result.sort((a, b) => {
      const cmp = compareChannelNumbers(a.channel.channelNumber, b.channel.channelNumber);
      if (cmp !== 0) return cmp;
      return a.channel.title.localeCompare(b.channel.title);
    });
    return result;
  }

  async listLiveTvProgrammes(channelTitleId: string): Promise<LiveTvProgrammeRecord[]> {
    return [...(this.liveTvProgrammes.get(channelTitleId) ?? [])].sort(
      (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
    );
  }

  async replaceLiveTvProgrammes(
    channelTitleId: string,
    programmes: LiveTvProgrammeInput[],
  ): Promise<LiveTvProgrammeRecord[]> {
    const records: LiveTvProgrammeRecord[] = programmes.map((p) => ({
      id: crypto.randomUUID(),
      channelTitleId,
      title: p.title,
      description: p.description ?? "",
      episode: p.episode ?? null,
      startsAt: p.start,
      endsAt: p.end,
      isMovie: p.isMovie ?? false,
    }));
    records.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
    this.liveTvProgrammes.set(channelTitleId, records);
    return [...records];
  }

  async getTitleAssets(titleId: string): Promise<PublishBlockerAsset[]> {
    return this.assets.get(titleId) ?? [];
  }

  async getTerritoryRights(titleId: string): Promise<PublishBlockerTerritoryRight[]> {
    return this.rights.get(titleId) ?? [];
  }

  async upsertTerritoryRight(input: {
    titleId: string;
    countryCode: string;
    accessType: string;
    validFrom: Date;
    validUntil: Date | null;
    isAllowed: boolean;
  }): Promise<TerritoryRightRecord> {
    const list = this.rights.get(input.titleId) ?? [];
    const upperCountry = input.countryCode.toUpperCase();
    const filtered = list.filter((r) => r.countryCode !== upperCountry);
    const created: TerritoryRightRecord = {
      id: crypto.randomUUID(),
      titleId: input.titleId,
      countryCode: upperCountry,
      accessType: input.accessType,
      validFrom: input.validFrom,
      validUntil: input.validUntil,
      isAllowed: input.isAllowed,
    };
    filtered.push(created);
    this.rights.set(input.titleId, filtered);
    return created;
  }

  async updateTitleStatus(input: {
    id: string;
    targetStatus: EditorialStatus;
    publishAt: Date | null;
  }): Promise<ContentTitleRecord | null> {
    const existing = this.titles.get(input.id);
    if (!existing) return null;
    const updated: ContentTitleRecord = {
      ...existing,
      editorialStatus: input.targetStatus,
      publishAt: input.publishAt,
      version: existing.version + 1,
    };
    this.titles.set(existing.id, updated);
    return updated;
  }

  async getExperienceConfig(platform: string, includeDrafts: boolean, pageSlug = "home") {
    const candidates = this.experiences.filter((e) => {
      const pageMatch = e.pageSlug === pageSlug;
      const platformMatch = e.platform === platform || e.platform === "all";
      const statusMatch = includeDrafts ? true : e.status === "published";
      return pageMatch && platformMatch && statusMatch;
    });
    // CR-052: a newer `all`-platform publish must not be shadowed by an older
    // exact-platform row; exact platform only wins when it is at least as fresh.
    // Mirrors the Postgres ORDER BY COALESCE(published_at, created_at) DESC.
    const effectiveTime = (e: ExperienceConfigRecord) =>
      (e.publishedAt ?? e.createdAt).getTime();
    candidates.sort((a, b) => {
      const aTime = effectiveTime(a);
      const bTime = effectiveTime(b);
      if (aTime !== bTime) return bTime - aTime;
      const aExact = a.platform === platform ? 0 : 1;
      const bExact = b.platform === platform ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      if (a.version !== b.version) return b.version - a.version;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });
    return candidates[0] ?? null;
  }

  async getExperienceConfigById(id: string) {
    return this.experiences.find((e) => e.id === id) ?? null;
  }

  async saveExperienceConfig(input: {
    platform: string;
    pageSlug?: string;
    layoutJson: Record<string, unknown>;
    publish: boolean;
  }): Promise<ExperienceConfigRecord> {
    const pageSlug = input.pageSlug ?? "home";
    const maxVersion = this.experiences
      .filter((e) => e.platform === input.platform && e.pageSlug === pageSlug)
      .reduce((acc, e) => Math.max(acc, e.version), 0);
    const now = new Date();
    const rec: ExperienceConfigRecord = {
      id: crypto.randomUUID(),
      pageSlug,
      platform: input.platform,
      layoutJson: input.layoutJson,
      status: input.publish ? "published" : "draft",
      version: maxVersion + 1,
      publishedAt: input.publish ? now : null,
      createdAt: now,
    };
    this.experiences.push(rec);
    return rec;
  }

  async listExperiencePages(platform?: string): Promise<ExperienceConfigRecord[]> {
    const latest = new Map<string, ExperienceConfigRecord>();
    for (const e of this.experiences) {
      if (platform && e.platform !== platform && e.platform !== "all") continue;
      const key = `${e.pageSlug}::${e.platform}`;
      const prev = latest.get(key);
      if (
        !prev ||
        e.version > prev.version ||
        (e.version === prev.version && e.createdAt.getTime() > prev.createdAt.getTime())
      ) {
        latest.set(key, e);
      }
    }
    return Array.from(latest.values()).sort((a, b) => a.pageSlug.localeCompare(b.pageSlug));
  }

  async deleteExperiencePage(pageSlug: string, platform?: string): Promise<number> {
    let deleted = 0;
    for (let i = this.experiences.length - 1; i >= 0; i -= 1) {
      const e = this.experiences[i]!;
      if (e.pageSlug === pageSlug && (!platform || e.platform === platform)) {
        this.experiences.splice(i, 1);
        deleted += 1;
      }
    }
    return deleted;
  }

  async listExperienceHistory(platform: string, pageSlug: string): Promise<ExperienceConfigRecord[]> {
    return this.experiences
      .filter((e) => e.pageSlug === pageSlug && (e.platform === platform || e.platform === "all"))
      .sort((a, b) => {
        const aExact = a.platform === platform ? 0 : 1;
        const bExact = b.platform === platform ? 0 : 1;
        if (aExact !== bExact) return aExact - bExact;
        if (a.version !== b.version) return b.version - a.version;
        return b.createdAt.getTime() - a.createdAt.getTime();
      });
  }

  async getExperienceNavigation(platform: string, includeDrafts: boolean) {
    const candidates = this.experienceNavigations.filter(
      (n) => (n.platform === platform || n.platform === "all") && (includeDrafts || n.status === "published"),
    );
    candidates.sort((a, b) => {
      const aExact = a.platform === platform ? 0 : 1;
      const bExact = b.platform === platform ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      if (a.version !== b.version) return b.version - a.version;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });
    return candidates[0] ?? null;
  }

  async listExperienceNavigations(platform?: string): Promise<ExperienceNavigationRecord[]> {
    const latest = new Map<string, ExperienceNavigationRecord>();
    for (const n of this.experienceNavigations) {
      if (platform && n.platform !== platform && n.platform !== "all") continue;
      const prev = latest.get(n.platform);
      if (
        !prev ||
        n.version > prev.version ||
        (n.version === prev.version && n.createdAt.getTime() > prev.createdAt.getTime())
      ) {
        latest.set(n.platform, n);
      }
    }
    return Array.from(latest.values()).sort((a, b) => a.platform.localeCompare(b.platform));
  }

  async deleteExperienceConfigsByPlatform(platform?: string): Promise<number> {
    let deleted = 0;
    for (let i = this.experiences.length - 1; i >= 0; i -= 1) {
      const e = this.experiences[i]!;
      if (!platform || e.platform === platform) {
        this.experiences.splice(i, 1);
        deleted += 1;
      }
    }
    return deleted;
  }

  async deleteExperienceNavigationsByPlatform(platform?: string): Promise<number> {
    let deleted = 0;
    for (let i = this.experienceNavigations.length - 1; i >= 0; i -= 1) {
      const n = this.experienceNavigations[i]!;
      if (!platform || n.platform === platform) {
        this.experienceNavigations.splice(i, 1);
        deleted += 1;
      }
    }
    return deleted;
  }

  async saveExperienceNavigation(input: {
    platform: string;
    items: ExperienceNavItemRecord[];
    header?: ExperienceHeaderConfigRecord | undefined;
    publish: boolean;
  }): Promise<ExperienceNavigationRecord> {
    const maxVersion = this.experienceNavigations
      .filter((n) => n.platform === input.platform)
      .reduce((acc, n) => Math.max(acc, n.version), 0);
    const now = new Date();
    const rec: ExperienceNavigationRecord = {
      id: crypto.randomUUID(),
      platform: input.platform,
      items: input.items,
      ...(input.header ? { header: input.header } : {}),
      status: input.publish ? "published" : "draft",
      version: maxVersion + 1,
      publishedAt: input.publish ? now : null,
      createdAt: now,
    };
    this.experienceNavigations.push(rec);
    return rec;
  }

  async getExperienceAppearance(platform: string, includeDrafts: boolean) {
    const candidates = this.experienceAppearances.filter(
      (a) => (a.platform === platform || a.platform === "all") && (includeDrafts || a.status === "published"),
    );
    candidates.sort((a, b) => {
      const aExact = a.platform === platform ? 0 : 1;
      const bExact = b.platform === platform ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      if (a.version !== b.version) return b.version - a.version;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });
    return candidates[0] ?? null;
  }

  async saveExperienceAppearance(input: {
    platform: string;
    theme: ExperienceThemePresetRecord;
    popups: ExperiencePopupRecord[];
    footer?: ExperienceFooterConfigRecord | undefined;
    publish: boolean;
  }): Promise<ExperienceAppearanceRecord> {
    const maxVersion = this.experienceAppearances
      .filter((a) => a.platform === input.platform)
      .reduce((acc, a) => Math.max(acc, a.version), 0);
    const now = new Date();
    const rec: ExperienceAppearanceRecord = {
      id: crypto.randomUUID(),
      platform: input.platform,
      theme: input.theme,
      popups: input.popups,
      ...(input.footer ? { footer: input.footer } : {}),
      status: input.publish ? "published" : "draft",
      version: maxVersion + 1,
      publishedAt: input.publish ? now : null,
      createdAt: now,
    };
    this.experienceAppearances.push(rec);
    return rec;
  }

  async getCollectionsByIds(ids: readonly string[]): Promise<Map<string, ContentCollectionRecord>> {
    const map = new Map<string, ContentCollectionRecord>();
    for (const id of ids) {
      const col = this.collections.get(id);
      if (col) map.set(id, col);
    }
    return map;
  }

  async getTitlesWithCountriesByIds(ids: readonly string[]): Promise<Map<string, ConsumerCatalogTitle>> {
    const now = Date.now();
    const map = new Map<string, ConsumerCatalogTitle>();
    for (const id of ids) {
      const title = this.titles.get(id);
      if (!title) continue;
      const titleRights = this.rights.get(id) ?? [];
      const allowedCountries = new Set(
        titleRights
          .filter(
            (r) =>
              r.isAllowed &&
              r.validFrom.getTime() <= now &&
              (r.validUntil === null || r.validUntil.getTime() > now),
          )
          .map((r) => r.countryCode.toUpperCase()),
      );
      map.set(id, {
        id: title.id,
        slug: title.slug,
        type: title.type,
        title: title.title,
        synopsis: title.synopsis,
        maturityRating: title.maturityRating,
        editorialStatus: title.editorialStatus,
        publishAt: title.publishAt,
        allowedCountries,
      });
    }
    return map;
  }

  async syncPersonsFromCastCrew(members: CastCrewMember[]): Promise<void> {
    for (const member of members) {
      const slug = personSlug(member.name);
      if (!slug || this.syncedPersons.has(slug)) continue;
      this.syncedPersons.set(slug, {
        slug,
        name: member.name,
        excerpt: member.role ? `Known for ${member.role}` : null,
      });
    }
  }

  async getCollectionIdsByTitleIds(
    titleIds: readonly string[],
  ): Promise<Map<string, string[]>> {
    const map = new Map<string, string[]>();
    if (titleIds.length === 0) return map;
    const wanted = new Set(titleIds);
    for (const col of this.collections.values()) {
      for (const titleId of col.titleIds) {
        if (!wanted.has(titleId)) continue;
        const list = map.get(titleId) ?? [];
        list.push(col.id);
        map.set(titleId, list);
      }
    }
    return map;
  }

  async syncTitleCollections(
    titleId: string,
    collectionIds: readonly string[] | undefined,
  ): Promise<void> {
    if (collectionIds === undefined) return;
    const wanted = new Set(collectionIds);
    for (const [collectionId, col] of this.collections.entries()) {
      const has = col.titleIds.includes(titleId);
      const want = wanted.has(collectionId);
      if (has && !want) {
        this.collections.set(collectionId, {
          ...col,
          titleIds: col.titleIds.filter((id) => id !== titleId),
        });
      } else if (!has && want) {
        this.collections.set(collectionId, {
          ...col,
          titleIds: [...col.titleIds, titleId],
        });
      }
    }
  }

  async categoryExists(id: string): Promise<boolean> {
    return this.categories.has(id);
  }

  async listGenreNames(): Promise<string[]> {
    return Array.from(this.genreNames);
  }

  async insertAuditEvent(input: ContentAuditInput): Promise<void> {
    this.auditEvents.push(input);
  }

  async getMetadataProviderApiKey(adapterKey: string): Promise<string | null> {
    return this.metadataProviderKeys.get(adapterKey) ?? null;
  }

  async listCollections(): Promise<ContentCollectionRecord[]> {
    return Array.from(this.collections.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async createCollection(input: {
    slug: string;
    title: string;
    kind: string;
    sortOrder: number;
    isActive: boolean;
    titleIds: string[];
  }): Promise<ContentCollectionRecord> {
    for (const existing of this.collections.values()) {
      if (existing.slug === input.slug) {
        throw new Error("DUPLICATE_SLUG");
      }
    }
    const rec: ContentCollectionRecord = {
      id: crypto.randomUUID(),
      ...input,
    };
    this.collections.set(rec.id, rec);
    return rec;
  }

  async updateCollection(
    id: string,
    input: {
      slug: string;
      title: string;
      kind: string;
      sortOrder: number;
      isActive: boolean;
      titleIds: string[];
    },
  ): Promise<ContentCollectionRecord | null> {
    if (!this.collections.has(id)) return null;
    const rec: ContentCollectionRecord = { id, ...input };
    this.collections.set(id, rec);
    return rec;
  }

  async deleteCollection(id: string): Promise<boolean> {
    return this.collections.delete(id);
  }
}

interface TitleRow {
  id: string;
  slug: string;
  type: string;
  parent_title_id: string | null;
  season_number?: number | null;
  episode_number?: number | null;
  title: string;
  synopsis: string | null;
  maturity_rating: string;
  editorial_status: EditorialStatus;
  publish_at: Date | null;
  version: number;
  genres?: unknown;
  cast_crew?: unknown;
  related_title_ids?: unknown;
  stream_url?: string | null;
  channel_number?: string | null;
  year?: number | null;
  release_date?: string | Date | null;
  last_air_date?: string | Date | null;
  runtime_minutes?: number | null;
  rating?: string | number | null;
  vote_count?: number | null;
  tmdb_id?: string | null;
  imdb_id?: string | null;
  tagline?: string | null;
  original_title?: string | null;
  original_language?: string | null;
  release_status?: string | null;
  poster_url?: string | null;
  backdrop_url?: string | null;
  homepage?: string | null;
  budget?: string | number | null;
  revenue?: string | number | null;
  popularity?: string | number | null;
  origin_countries?: unknown;
  languages?: unknown;
  production_companies?: unknown;
  production_countries?: unknown;
  spoken_languages?: unknown;
  collection_name?: string | null;
  number_of_seasons?: number | null;
  number_of_episodes?: number | null;
  in_production?: boolean | null;
  networks?: unknown;
  author?: string | null;
  excerpt?: string | null;
  thumbnail_url?: string | null;
  seo_description?: string | null;
  trailer_url?: string | null;
  view_count?: number | null;
  notification_enabled?: boolean | null;
  upcoming?: boolean | null;
  ads_enabled?: boolean | null;
  censor_rating?: string | null;
  tag_ids?: unknown;
  category_id?: string | null;
  related_product_ids?: unknown;
  asset_source_mode?: string | null;
  video_sources?: unknown;
  audio_sources?: unknown;
  subtitle_sources?: unknown;
  artwork_sources?: unknown;
  created_at: Date;
}

function toDateOnly(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
}

function toNumberOrNull(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Positional params for the metadata columns ($12–$38 on INSERT, $14–$40 on
 * UPDATE where $13 is the expected version). On update, scalar fields use
 * COALESCE semantics like stream_url (undefined/null keeps the stored
 * value) while jsonb lists always serialize (empty = cleared).
 */
function metadataParams(
  input: TitleMetadataFields,
  existing?: ContentTitleRecord | null,
): unknown[] {
  const scalar = (value: unknown, current?: unknown) =>
    value === undefined || value === null ? (existing ? current ?? null : null) : value;
  const list = (value: string[] | undefined, current?: string[]) =>
    JSON.stringify(value ?? (existing ? current ?? [] : []));
  return [
    scalar(input.year, existing?.year),
    scalar(input.releaseDate, existing?.releaseDate),
    scalar(input.lastAirDate, existing?.lastAirDate),
    scalar(input.runtimeMinutes, existing?.runtimeMinutes),
    scalar(input.rating, existing?.rating),
    scalar(input.voteCount, existing?.voteCount),
    scalar(input.tmdbId, existing?.tmdbId),
    scalar(input.imdbId, existing?.imdbId),
    scalar(input.tagline, existing?.tagline),
    scalar(input.originalTitle, existing?.originalTitle),
    scalar(input.originalLanguage, existing?.originalLanguage),
    scalar(input.releaseStatus, existing?.releaseStatus),
    scalar(input.posterUrl, existing?.posterUrl),
    scalar(input.backdropUrl, existing?.backdropUrl),
    scalar(input.homepage, existing?.homepage),
    scalar(input.budget, existing?.budget),
    scalar(input.revenue, existing?.revenue),
    scalar(input.popularity, existing?.popularity),
    list(input.originCountries, existing?.originCountries),
    list(input.languages, existing?.languages),
    list(input.productionCompanies, existing?.productionCompanies),
    list(input.productionCountries, existing?.productionCountries),
    list(input.spokenLanguages, existing?.spokenLanguages),
    scalar(input.collectionName, existing?.collectionName),
    scalar(input.numberOfSeasons, existing?.numberOfSeasons),
    scalar(input.numberOfEpisodes, existing?.numberOfEpisodes),
    // in_production: COALESCE keeps stored value when the caller omits it.
    scalar(input.inProduction, existing?.inProduction),
    list(input.networks, existing?.networks),
    scalar(input.author, existing?.author),
    scalar(input.excerpt, existing?.excerpt),
    scalar(input.thumbnailUrl, existing?.thumbnailUrl),
    scalar(input.seoDescription, existing?.seoDescription),
    scalar(input.trailerUrl, existing?.trailerUrl),
    input.viewCount === undefined || input.viewCount === null
      ? existing
        ? existing.viewCount
        : 0
      : input.viewCount,
    input.notificationEnabled === undefined || input.notificationEnabled === null
      ? existing
        ? existing.notificationEnabled
        : false
      : input.notificationEnabled,
    input.upcoming === undefined || input.upcoming === null
      ? existing
        ? existing.upcoming
        : false
      : input.upcoming,
    input.adsEnabled === undefined || input.adsEnabled === null
      ? existing
        ? existing.adsEnabled
        : false
      : input.adsEnabled,
    scalar(input.censorRating, existing?.censorRating),
    list(input.tagIds, existing?.tagIds),
    // Category is nullable by design (Person pattern): on update the edit
    // page always sends the field, so `null` must clear it rather than keep
    // the stored value. Sentinel keeps COALESCE from swallowing the clear.
    input.categoryId === undefined
      ? (existing?.categoryId ?? null)
      : (input.categoryId ?? "__clear__"),
    list(input.relatedProductIds, existing?.relatedProductIds),
    input.assetSourceMode ?? existing?.assetSourceMode ?? "upload",
    objects(input.videoSources, existing?.videoSources),
    objects(input.audioSources, existing?.audioSources),
    objects(input.subtitleSources, existing?.subtitleSources),
    objects(input.artworkSources, existing?.artworkSources),
    input.seasonNumber === undefined ? (existing?.seasonNumber ?? null) : input.seasonNumber,
    input.episodeNumber === undefined ? (existing?.episodeNumber ?? null) : input.episodeNumber,
  ];
}

function objects(
  value: Record<string, unknown>[] | undefined,
  current?: Record<string, unknown>[],
): string {
  return JSON.stringify(value ?? current ?? []);
}

function asObjectArray(raw: unknown): Record<string, unknown>[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (v): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v),
  );
}

export function personSlug(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 160);
}

function asStringArray(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string") : [];
}

function asCastCrewArray(raw: unknown): CastCrewMember[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (v): v is CastCrewMember =>
      typeof v === "object" &&
      v !== null &&
      typeof (v as CastCrewMember).name === "string" &&
      typeof (v as CastCrewMember).role === "string",
  );
}

/** Orders channel numbers numerically when numeric, then as text, nulls last. */
function compareChannelNumbers(a: string | null, b: string | null): number {
  const aEmpty = a === null || a.trim() === "";
  const bEmpty = b === null || b.trim() === "";
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;
  const aNum = /^\d+$/.test(a!) ? Number(a) : null;
  const bNum = /^\d+$/.test(b!) ? Number(b) : null;
  if (aNum !== null && bNum !== null) {
    if (aNum !== bNum) return aNum - bNum;
    return a!.localeCompare(b!);
  }
  if (aNum !== null) return -1;
  if (bNum !== null) return 1;
  return a!.localeCompare(b!);
}

interface LiveTvProgrammeRow {
  id: string;
  channel_title_id: string;
  title: string;
  description: string;
  episode: string | null;
  starts_at: Date;
  ends_at: Date;
  is_movie: boolean;
}

function mapLiveTvProgrammeRow(row: LiveTvProgrammeRow): LiveTvProgrammeRecord {
  return {
    id: row.id,
    channelTitleId: row.channel_title_id,
    title: row.title,
    description: row.description ?? "",
    episode: row.episode ?? null,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    isMovie: row.is_movie ?? false,
  };
}

function mapTitleRow(row: TitleRow): ContentTitleRecord {
  return {
    id: row.id,
    slug: row.slug,
    type: row.type,
    parentTitleId: row.parent_title_id,
    seasonNumber: row.season_number ?? null,
    episodeNumber: row.episode_number ?? null,
    title: row.title,
    synopsis: row.synopsis,
    maturityRating: row.maturity_rating,
    editorialStatus: row.editorial_status,
    publishAt: row.publish_at,
    version: row.version,
    genres: asStringArray(row.genres),
    castCrew: asCastCrewArray(row.cast_crew),
    relatedTitleIds: asStringArray(row.related_title_ids),
    streamUrl: row.stream_url ?? null,
    channelNumber: row.channel_number ?? null,
    year: row.year ?? null,
    releaseDate: toDateOnly(row.release_date),
    lastAirDate: toDateOnly(row.last_air_date),
    runtimeMinutes: row.runtime_minutes ?? null,
    rating: toNumberOrNull(row.rating),
    voteCount: row.vote_count ?? null,
    tmdbId: row.tmdb_id ?? null,
    imdbId: row.imdb_id ?? null,
    tagline: row.tagline ?? null,
    originalTitle: row.original_title ?? null,
    originalLanguage: row.original_language ?? null,
    releaseStatus: row.release_status ?? null,
    posterUrl: row.poster_url ?? null,
    backdropUrl: row.backdrop_url ?? null,
    homepage: row.homepage ?? null,
    budget: toNumberOrNull(row.budget),
    revenue: toNumberOrNull(row.revenue),
    popularity: toNumberOrNull(row.popularity),
    originCountries: asStringArray(row.origin_countries),
    languages: asStringArray(row.languages),
    productionCompanies: asStringArray(row.production_companies),
    productionCountries: asStringArray(row.production_countries),
    spokenLanguages: asStringArray(row.spoken_languages),
    collectionName: row.collection_name ?? null,
    numberOfSeasons: row.number_of_seasons ?? null,
    numberOfEpisodes: row.number_of_episodes ?? null,
    inProduction: row.in_production ?? null,
    networks: asStringArray(row.networks),
    author: row.author ?? null,
    excerpt: row.excerpt ?? null,
    thumbnailUrl: row.thumbnail_url ?? null,
    seoDescription: row.seo_description ?? null,
    trailerUrl: row.trailer_url ?? null,
    viewCount: row.view_count ?? 0,
    notificationEnabled: row.notification_enabled ?? false,
    upcoming: row.upcoming ?? false,
    adsEnabled: row.ads_enabled ?? false,
    censorRating: row.censor_rating ?? null,
    tagIds: asStringArray(row.tag_ids),
    categoryId: row.category_id ?? null,
    relatedProductIds: asStringArray(row.related_product_ids),
    assetSourceMode: row.asset_source_mode ?? "upload",
    videoSources: asObjectArray(row.video_sources),
    audioSources: asObjectArray(row.audio_sources),
    subtitleSources: asObjectArray(row.subtitle_sources),
    artworkSources: asObjectArray(row.artwork_sources),
    createdAt: row.created_at,
  };
}

export function createPostgresContentRepository(pool: Pool): ContentRepository {
  return {
    async getUserRoles(userId) {
      const res = await pool.query<{ slug: string }>(
        `SELECT r.slug FROM user_roles ur INNER JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1`,
        [userId],
      );
      return res.rows.map((r) => r.slug);
    },

    async getProfileForUser(profileId, userId) {
      const res = await pool.query<{ id: string; maturity_rating: string; is_kids: boolean }>(
        `SELECT id, maturity_rating, is_kids FROM profiles WHERE id = $1 AND user_id = $2 LIMIT 1`,
        [profileId, userId],
      );
      const row = res.rows[0];
      if (!row) return null;
      return { id: row.id, maturityRating: row.maturity_rating, isKids: row.is_kids };
    },

    async createTitle(input) {
      try {
        const res = await pool.query<TitleRow>(
          `
          INSERT INTO titles (slug, type, parent_title_id, title, synopsis, maturity_rating, genres, cast_crew, related_title_ids, stream_url, channel_number, year, release_date, last_air_date, runtime_minutes, rating, vote_count, tmdb_id, imdb_id, tagline, original_title, original_language, release_status, poster_url, backdrop_url, homepage, budget, revenue, popularity, origin_countries, languages, production_companies, production_countries, spoken_languages, collection_name, number_of_seasons, number_of_episodes, in_production, networks, author, excerpt, thumbnail_url, seo_description, trailer_url, view_count, notification_enabled, upcoming, ads_enabled, censor_rating, tag_ids, category_id, related_product_ids, asset_source_mode, video_sources, audio_sources, subtitle_sources, artwork_sources, season_number, episode_number)
          VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30::jsonb, $31::jsonb, $32::jsonb, $33::jsonb, $34::jsonb, $35, $36, $37, $38, $39::jsonb, $40, $41, $42, $43, $44, $45, $46, $47, $48, $49, $50::jsonb, NULLIF($51, '__clear__')::uuid, $52::jsonb, $53, $54::jsonb, $55::jsonb, $56::jsonb, $57::jsonb, $58, $59)
          RETURNING id, slug, type, parent_title_id, season_number, episode_number, title, synopsis, maturity_rating, editorial_status, publish_at, version, genres, cast_crew, related_title_ids, stream_url, channel_number, year, release_date, last_air_date, runtime_minutes, rating, vote_count, tmdb_id, imdb_id, tagline, original_title, original_language, release_status, poster_url, backdrop_url, homepage, budget, revenue, popularity, origin_countries, languages, production_companies, production_countries, spoken_languages, collection_name, number_of_seasons, number_of_episodes, in_production, networks, author, excerpt, thumbnail_url, seo_description, trailer_url, view_count, notification_enabled, upcoming, ads_enabled, censor_rating, tag_ids, category_id, related_product_ids, asset_source_mode, video_sources, audio_sources, subtitle_sources, artwork_sources, created_at
          `,
          [
            input.slug,
            input.type,
            input.parentTitleId,
            input.title,
            input.synopsis,
            input.maturityRating,
            JSON.stringify(input.genres),
            JSON.stringify(input.castCrew),
            JSON.stringify(input.relatedTitleIds),
            input.streamUrl ?? null,
            input.channelNumber ?? null,
            ...metadataParams(input, undefined),
          ],
        );
        return mapTitleRow(res.rows[0]!);
      } catch (err) {
        if (typeof err === "object" && err !== null && "code" in err && err.code === "23505") {
          throw new Error("DUPLICATE_SLUG");
        }
        throw err;
      }
    },

    async updateTitle(input) {
      const updated = await pool.query<TitleRow>(
        `
        UPDATE titles
        SET slug = $2,
            type = $3,
            parent_title_id = $4,
            title = $5,
            synopsis = $6,
            maturity_rating = $7,
            genres = $8::jsonb,
            cast_crew = $9::jsonb,
            related_title_ids = $10::jsonb,
            stream_url = COALESCE($11, stream_url),
            channel_number = COALESCE($12, channel_number),
            year = COALESCE($14, year),
            release_date = COALESCE($15, release_date),
            last_air_date = COALESCE($16, last_air_date),
            runtime_minutes = COALESCE($17, runtime_minutes),
            rating = COALESCE($18, rating),
            vote_count = COALESCE($19, vote_count),
            tmdb_id = COALESCE($20, tmdb_id),
            imdb_id = COALESCE($21, imdb_id),
            tagline = COALESCE($22, tagline),
            original_title = COALESCE($23, original_title),
            original_language = COALESCE($24, original_language),
            release_status = COALESCE($25, release_status),
            poster_url = COALESCE($26, poster_url),
            backdrop_url = COALESCE($27, backdrop_url),
            homepage = COALESCE($28, homepage),
            budget = COALESCE($29::bigint, budget),
            revenue = COALESCE($30::bigint, revenue),
            popularity = COALESCE($31::numeric, popularity),
            origin_countries = $32::jsonb,
            languages = $33::jsonb,
            production_companies = $34::jsonb,
            production_countries = $35::jsonb,
            spoken_languages = $36::jsonb,
            collection_name = COALESCE($37, collection_name),
            number_of_seasons = COALESCE($38, number_of_seasons),
            number_of_episodes = COALESCE($39, number_of_episodes),
            in_production = COALESCE($40, in_production),
            networks = $41::jsonb,
            author = $42,
            excerpt = $43,
            thumbnail_url = $44,
            seo_description = $45,
            trailer_url = $46,
            view_count = $47,
            notification_enabled = $48,
            upcoming = $49,
            ads_enabled = $50,
            censor_rating = $51,
            tag_ids = $52::jsonb,
            category_id = CASE WHEN $53 = '__clear__' THEN NULL ELSE COALESCE($53::uuid, category_id) END,
            related_product_ids = $54::jsonb,
            asset_source_mode = $55,
            video_sources = $56::jsonb,
            audio_sources = $57::jsonb,
            subtitle_sources = $58::jsonb,
            artwork_sources = $59::jsonb,
            season_number = $60,
            episode_number = $61,
            version = version + 1,
            updated_at = now()
        WHERE id = $1 AND version = $13
        RETURNING id, slug, type, parent_title_id, season_number, episode_number, title, synopsis, maturity_rating, editorial_status, publish_at, version, genres, cast_crew, related_title_ids, stream_url, channel_number, year, release_date, last_air_date, runtime_minutes, rating, vote_count, tmdb_id, imdb_id, tagline, original_title, original_language, release_status, poster_url, backdrop_url, homepage, budget, revenue, popularity, origin_countries, languages, production_companies, production_countries, spoken_languages, collection_name, number_of_seasons, number_of_episodes, in_production, networks, author, excerpt, thumbnail_url, seo_description, trailer_url, view_count, notification_enabled, upcoming, ads_enabled, censor_rating, tag_ids, category_id, related_product_ids, asset_source_mode, video_sources, audio_sources, subtitle_sources, artwork_sources, created_at
        `,
        [
          input.id,
          input.slug,
          input.type,
          input.parentTitleId,
          input.title,
          input.synopsis,
          input.maturityRating,
          JSON.stringify(input.genres),
          JSON.stringify(input.castCrew),
          JSON.stringify(input.relatedTitleIds),
          input.streamUrl ?? null,
          input.channelNumber ?? null,
          input.expectedVersion,
          ...metadataParams(input, await this.getTitleById(input.id)),
        ],
      );
      if (updated.rows[0]) {
        return { title: mapTitleRow(updated.rows[0]), conflict: false };
      }
      const exists = await pool.query<{ id: string }>(`SELECT id FROM titles WHERE id = $1 LIMIT 1`, [
        input.id,
      ]);
      if (exists.rows[0]) {
        return { title: null, conflict: true };
      }
      return { title: null, conflict: false };
    },

    async getTitleById(id) {
      const res = await pool.query<TitleRow>(
        `SELECT id, slug, type, parent_title_id, season_number, episode_number, title, synopsis, maturity_rating, editorial_status, publish_at, version, genres, cast_crew, related_title_ids, stream_url, channel_number, year, release_date, last_air_date, runtime_minutes, rating, vote_count, tmdb_id, imdb_id, tagline, original_title, original_language, release_status, poster_url, backdrop_url, homepage, budget, revenue, popularity, origin_countries, languages, production_companies, production_countries, spoken_languages, collection_name, number_of_seasons, number_of_episodes, in_production, networks, author, excerpt, thumbnail_url, seo_description, trailer_url, view_count, notification_enabled, upcoming, ads_enabled, censor_rating, tag_ids, category_id, related_product_ids, asset_source_mode, video_sources, audio_sources, subtitle_sources, artwork_sources, created_at FROM titles WHERE id = $1 LIMIT 1`,
        [id],
      );
      return res.rows[0] ? mapTitleRow(res.rows[0]) : null;
    },

    async getTitleBySlug(slug) {
      const res = await pool.query<TitleRow>(
        `SELECT id, slug, type, parent_title_id, season_number, episode_number, title, synopsis, maturity_rating, editorial_status, publish_at, version, genres, cast_crew, related_title_ids, stream_url, channel_number, year, release_date, last_air_date, runtime_minutes, rating, vote_count, tmdb_id, imdb_id, tagline, original_title, original_language, release_status, poster_url, backdrop_url, homepage, budget, revenue, popularity, origin_countries, languages, production_companies, production_countries, spoken_languages, collection_name, number_of_seasons, number_of_episodes, in_production, networks, author, excerpt, thumbnail_url, seo_description, trailer_url, view_count, notification_enabled, upcoming, ads_enabled, censor_rating, tag_ids, category_id, related_product_ids, asset_source_mode, video_sources, audio_sources, subtitle_sources, artwork_sources, created_at FROM titles WHERE slug = $1 LIMIT 1`,
        [slug],
      );
      return res.rows[0] ? mapTitleRow(res.rows[0]) : null;
    },

    async listTitlesByParentIds(parentIds) {
      if (parentIds.length === 0) return [];
      const res = await pool.query<TitleRow>(
        `SELECT id, slug, type, parent_title_id, season_number, episode_number, title, synopsis, maturity_rating, editorial_status, publish_at, version, genres, cast_crew, related_title_ids, stream_url, channel_number, year, release_date, last_air_date, runtime_minutes, rating, vote_count, tmdb_id, imdb_id, tagline, original_title, original_language, release_status, poster_url, backdrop_url, homepage, budget, revenue, popularity, origin_countries, languages, production_companies, production_countries, spoken_languages, collection_name, number_of_seasons, number_of_episodes, in_production, networks, author, excerpt, thumbnail_url, seo_description, trailer_url, view_count, notification_enabled, upcoming, ads_enabled, censor_rating, tag_ids, category_id, related_product_ids, asset_source_mode, video_sources, audio_sources, subtitle_sources, artwork_sources, created_at FROM titles WHERE parent_title_id = ANY($1::uuid[]) ORDER BY COALESCE(season_number, 2147483647) ASC, COALESCE(episode_number, 2147483647) ASC, created_at ASC`,
        [parentIds],
      );
      return res.rows.map(mapTitleRow);
    },

    async listTitles(options) {
      const values: unknown[] = [];
      const clauses: string[] = [];
      if (options.status) {
        values.push(options.status);
        clauses.push(`editorial_status = $${values.length}`);
      }
      if (options.types && options.types.length > 0) {
        values.push(options.types);
        clauses.push(`type = ANY($${values.length}::varchar[])`);
      }
      if (options.parentTitleId) {
        values.push(options.parentTitleId);
        clauses.push(`parent_title_id = $${values.length}`);
      }
      if (options.seriesId) {
        values.push(options.seriesId);
        clauses.push(
          `(parent_title_id = $${values.length} OR parent_title_id IN (SELECT id FROM titles WHERE parent_title_id = $${values.length}))`,
        );
      }
      const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
      const countRes = await pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM titles ${where}`,
        values,
      );
      const total = Number(countRes.rows[0]?.count ?? "0");
      const offset = (options.page - 1) * options.limit;
      const rowsRes = await pool.query<TitleRow>(
        `
        SELECT id, slug, type, parent_title_id, season_number, episode_number, title, synopsis, maturity_rating, editorial_status, publish_at, version, genres, cast_crew, related_title_ids, stream_url, channel_number, year, release_date, last_air_date, runtime_minutes, rating, vote_count, tmdb_id, imdb_id, tagline, original_title, original_language, release_status, poster_url, backdrop_url, homepage, budget, revenue, popularity, origin_countries, languages, production_companies, production_countries, spoken_languages, collection_name, number_of_seasons, number_of_episodes, in_production, networks, author, excerpt, thumbnail_url, seo_description, trailer_url, view_count, notification_enabled, upcoming, ads_enabled, censor_rating, tag_ids, category_id, related_product_ids, asset_source_mode, video_sources, audio_sources, subtitle_sources, artwork_sources, created_at
        FROM titles
        ${where}
        ORDER BY created_at DESC
        LIMIT $${values.length + 1} OFFSET $${values.length + 2}
        `,
        [...values, options.limit, offset],
      );
      return { items: rowsRes.rows.map(mapTitleRow), total };
    },

    async getTitleSummaryCounts() {
      const byStatus: Record<EditorialStatus, number> = {
        draft: 0,
        review: 0,
        approved: 0,
        scheduled: 0,
        published: 0,
        archived: 0,
      };
      const res = await pool.query<{ editorial_status: EditorialStatus; count: string }>(
        `SELECT editorial_status, COUNT(*)::text AS count FROM titles GROUP BY editorial_status`,
      );
      let total = 0;
      for (const row of res.rows) {
        const count = Number(row.count);
        byStatus[row.editorial_status] = count;
        total += count;
      }
      return { total, byStatus };
    },

    async listPublishedTitles(options) {
      const values: unknown[] = [options.countryCode.toUpperCase()];
      const conditions = [
        "t.editorial_status = 'published'",
        "(t.publish_at IS NULL OR t.publish_at <= now())",
        "EXISTS (SELECT 1 FROM territory_rights tr WHERE tr.title_id = t.id AND tr.country_code = $1 AND tr.is_allowed = true AND tr.valid_from <= now() AND (tr.valid_until IS NULL OR tr.valid_until > now()))",
      ];
      if (options.type) {
        values.push(options.type);
        conditions.push(`t.type = $${values.length}`);
      }
      if (options.maturity) {
        values.push(options.maturity);
        conditions.push(`lower(t.maturity_rating) = lower($${values.length})`);
      }
      if (options.searchQ) {
        values.push(`%${options.searchQ}%`);
        conditions.push(
          `(t.title ILIKE $${values.length} OR COALESCE(t.synopsis, '') ILIKE $${values.length})`,
        );
      }
      const where = conditions.join(" AND ");
      const countRes = await pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM titles t WHERE ${where}`,
        values,
      );
      const total = Number(countRes.rows[0]?.count ?? "0");
      const offset = (options.page - 1) * options.limit;
      const rowsRes = await pool.query<TitleRow>(
        `
        SELECT t.id, t.slug, t.type, t.parent_title_id, t.title, t.synopsis, t.maturity_rating, t.editorial_status, t.publish_at, t.version, t.created_at
        FROM titles t
        WHERE ${where}
        ORDER BY t.publish_at DESC NULLS LAST, t.created_at DESC
        LIMIT $${values.length + 1} OFFSET $${values.length + 2}
        `,
        [...values, options.limit, offset],
      );
      return { items: rowsRes.rows.map(mapTitleRow), total };
    },

    async listPublishedLiveTvSchedule(options) {
      const values: unknown[] = [options.countryCode.toUpperCase(), options.from, options.to];
      const conditions = [
        "t.type = 'live_tv'",
        "t.editorial_status = 'published'",
        "(t.publish_at IS NULL OR t.publish_at <= now())",
        "EXISTS (SELECT 1 FROM territory_rights tr WHERE tr.title_id = t.id AND tr.country_code = $1 AND tr.is_allowed = true AND tr.valid_from <= now() AND (tr.valid_until IS NULL OR tr.valid_until > now()))",
        "EXISTS (SELECT 1 FROM live_tv_programmes p WHERE p.channel_title_id = t.id AND p.starts_at < $3 AND p.ends_at > $2)",
      ];
      if (options.channelSlug) {
        values.push(options.channelSlug);
        conditions.push(`t.slug = $${values.length}`);
      }
      const channelsRes = await pool.query<TitleRow>(
        `
        SELECT t.id, t.slug, t.type, t.parent_title_id, t.title, t.synopsis, t.maturity_rating, t.editorial_status, t.publish_at, t.version, t.genres, t.cast_crew, t.related_title_ids, t.stream_url, t.channel_number, t.year, t.release_date, t.last_air_date, t.runtime_minutes, t.rating, t.vote_count, t.tmdb_id, t.imdb_id, t.tagline, t.original_title, t.original_language, t.release_status, t.poster_url, t.backdrop_url, t.homepage, t.budget, t.revenue, t.popularity, t.origin_countries, t.languages, t.production_companies, t.production_countries, t.spoken_languages, t.collection_name, t.number_of_seasons, t.number_of_episodes, t.in_production, t.networks, t.author, t.excerpt, t.thumbnail_url, t.seo_description, t.trailer_url, t.view_count, t.notification_enabled, t.upcoming, t.ads_enabled, t.censor_rating, t.tag_ids, t.category_id, t.related_product_ids, t.asset_source_mode, t.video_sources, t.audio_sources, t.subtitle_sources, t.artwork_sources, t.created_at
        FROM titles t
        WHERE ${conditions.join(" AND ")}
        ORDER BY
          CASE WHEN t.channel_number ~ '^[0-9]+$' THEN t.channel_number::int END NULLS LAST,
          t.channel_number NULLS LAST,
          t.title
        `,
        values,
      );
      if (channelsRes.rows.length === 0) return [];
      const channels = channelsRes.rows.map(mapTitleRow);
      const programmesRes = await pool.query<LiveTvProgrammeRow>(
        `
        SELECT id, channel_title_id, title, description, episode, starts_at, ends_at, is_movie
        FROM live_tv_programmes
        WHERE channel_title_id = ANY($1::uuid[]) AND starts_at < $3 AND ends_at > $2
        ORDER BY starts_at ASC, id ASC
        `,
        [channels.map((c) => c.id), options.from, options.to],
      );
      const byChannel = new Map<string, LiveTvProgrammeRecord[]>();
      for (const row of programmesRes.rows) {
        const record = mapLiveTvProgrammeRow(row);
        const list = byChannel.get(record.channelTitleId) ?? [];
        list.push(record);
        byChannel.set(record.channelTitleId, list);
      }
      const result: LiveTvScheduleChannelRecord[] = [];
      for (const channel of channels) {
        const programmes = byChannel.get(channel.id) ?? [];
        if (programmes.length === 0) continue;
        result.push({ channel, programmes });
      }
      return result;
    },

    async listLiveTvProgrammes(channelTitleId) {
      const res = await pool.query<LiveTvProgrammeRow>(
        `
        SELECT id, channel_title_id, title, description, episode, starts_at, ends_at, is_movie
        FROM live_tv_programmes
        WHERE channel_title_id = $1
        ORDER BY starts_at ASC, id ASC
        `,
        [channelTitleId],
      );
      return res.rows.map(mapLiveTvProgrammeRow);
    },

    async replaceLiveTvProgrammes(channelTitleId, programmes) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(`DELETE FROM live_tv_programmes WHERE channel_title_id = $1`, [
          channelTitleId,
        ]);
        const inserted: LiveTvProgrammeRecord[] = [];
        for (const p of programmes) {
          const res = await client.query<LiveTvProgrammeRow>(
            `
            INSERT INTO live_tv_programmes (channel_title_id, title, description, episode, starts_at, ends_at, is_movie)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING id, channel_title_id, title, description, episode, starts_at, ends_at, is_movie
            `,
            [
              channelTitleId,
              p.title,
              p.description ?? "",
              p.episode ?? null,
              p.start,
              p.end,
              p.isMovie ?? false,
            ],
          );
          inserted.push(mapLiveTvProgrammeRow(res.rows[0]!));
        }
        await client.query("COMMIT");
        return inserted.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },

    async getTitleAssets(titleId) {
      const res = await pool.query<{
        id: string;
        kind: string;
        processing_status: string;
        storage_key: string;
      }>(
        `SELECT id, kind, processing_status, storage_key FROM media_assets WHERE title_id = $1`,
        [titleId],
      );
      return res.rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        processingStatus: r.processing_status,
        storageKey: r.storage_key,
      }));
    },

    async getTerritoryRights(titleId) {
      const res = await pool.query<{
        country_code: string;
        access_type: string;
        valid_from: Date;
        valid_until: Date | null;
        is_allowed: boolean;
      }>(
        `SELECT country_code, access_type, valid_from, valid_until, is_allowed FROM territory_rights WHERE title_id = $1`,
        [titleId],
      );
      return res.rows.map((r) => ({
        countryCode: r.country_code.trim(),
        accessType: r.access_type,
        validFrom: r.valid_from,
        validUntil: r.valid_until,
        isAllowed: r.is_allowed,
      }));
    },

    async upsertTerritoryRight(input) {
      const country = input.countryCode.toUpperCase();
      await pool.query(
        `DELETE FROM territory_rights WHERE title_id = $1 AND country_code = $2`,
        [input.titleId, country],
      );
      const res = await pool.query<{
        id: string;
        title_id: string;
        country_code: string;
        access_type: string;
        valid_from: Date;
        valid_until: Date | null;
        is_allowed: boolean;
      }>(
        `
        INSERT INTO territory_rights (title_id, country_code, access_type, valid_from, valid_until, is_allowed)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, title_id, country_code, access_type, valid_from, valid_until, is_allowed
        `,
        [input.titleId, country, input.accessType, input.validFrom, input.validUntil, input.isAllowed],
      );
      const row = res.rows[0]!;
      return {
        id: row.id,
        titleId: row.title_id,
        countryCode: row.country_code.trim(),
        accessType: row.access_type,
        validFrom: row.valid_from,
        validUntil: row.valid_until,
        isAllowed: row.is_allowed,
      };
    },

    async updateTitleStatus(input) {
      const res = await pool.query<TitleRow>(
        `
        UPDATE titles
        SET editorial_status = $2,
            publish_at = $3,
            version = version + 1,
            updated_at = now()
        WHERE id = $1
        RETURNING id, slug, type, parent_title_id, title, synopsis, maturity_rating, editorial_status, publish_at, version, created_at
        `,
        [input.id, input.targetStatus, input.publishAt],
      );
      return res.rows[0] ? mapTitleRow(res.rows[0]) : null;
    },

    async getExperienceConfig(platform, includeDrafts, pageSlug = "home") {
      const statusClause = includeDrafts ? "" : "AND status = 'published'";
      const res = await pool.query<{
        id: string;
        page_slug: string;
        platform: string;
        layout_json: Record<string, unknown>;
        status: "draft" | "published";
        version: number;
        published_at: Date | null;
        created_at: Date;
      }>(
        `
        SELECT id, page_slug, platform, layout_json, status, version, published_at, created_at
        FROM experience_configs
        WHERE page_slug = $2
          AND (platform = $1 OR platform = 'all') ${statusClause}
        ORDER BY COALESCE(published_at, created_at) DESC,
          CASE WHEN platform = $1 THEN 0 ELSE 1 END,
          version DESC,
          created_at DESC
        LIMIT 1
        `,
        [platform, pageSlug],
      );
      const row = res.rows[0];
      if (!row) return null;
      return {
        id: row.id,
        pageSlug: row.page_slug,
        platform: row.platform,
        layoutJson: row.layout_json,
        status: row.status,
        version: row.version,
        publishedAt: row.published_at,
        createdAt: row.created_at,
      };
    },

    async getExperienceConfigById(id) {
      const res = await pool.query<{
        id: string;
        page_slug: string;
        platform: string;
        layout_json: Record<string, unknown>;
        status: "draft" | "published";
        version: number;
        published_at: Date | null;
        created_at: Date;
      }>(
        `SELECT id, page_slug, platform, layout_json, status, version, published_at, created_at FROM experience_configs WHERE id = $1 LIMIT 1`,
        [id],
      );
      const row = res.rows[0];
      if (!row) return null;
      return {
        id: row.id,
        pageSlug: row.page_slug,
        platform: row.platform,
        layoutJson: row.layout_json,
        status: row.status,
        version: row.version,
        publishedAt: row.published_at,
        createdAt: row.created_at,
      };
    },

    async saveExperienceConfig(input) {
      const pageSlug = input.pageSlug ?? "home";
      const status = input.publish ? "published" : "draft";
      const publishedAt = input.publish ? new Date() : null;
      const verRes = await pool.query<{ max_ver: number }>(
        `SELECT COALESCE(MAX(version), 0) AS max_ver FROM experience_configs WHERE platform = $1 AND page_slug = $2`,
        [input.platform, pageSlug],
      );
      const nextVersion = Number(verRes.rows[0]?.max_ver ?? 0) + 1;
      const res = await pool.query<{
        id: string;
        page_slug: string;
        platform: string;
        layout_json: Record<string, unknown>;
        status: "draft" | "published";
        version: number;
        published_at: Date | null;
        created_at: Date;
      }>(
        `
        INSERT INTO experience_configs (platform, page_slug, layout_json, status, version, published_at)
        VALUES ($1, $2, $3::jsonb, $4, $5, $6)
        RETURNING id, page_slug, platform, layout_json, status, version, published_at, created_at
        `,
        [input.platform, pageSlug, JSON.stringify(input.layoutJson), status, nextVersion, publishedAt],
      );
      const row = res.rows[0]!;
      return {
        id: row.id,
        pageSlug: row.page_slug,
        platform: row.platform,
        layoutJson: row.layout_json,
        status: row.status,
        version: row.version,
        publishedAt: row.published_at,
        createdAt: row.created_at,
      };
    },

    async listExperiencePages(platform) {
      const res = platform
        ? await pool.query<{
            id: string;
            page_slug: string;
            platform: string;
            layout_json: Record<string, unknown>;
            status: "draft" | "published";
            version: number;
            published_at: Date | null;
            created_at: Date;
          }>(
            `
            SELECT DISTINCT ON (page_slug, platform)
              id, page_slug, platform, layout_json, status, version, published_at, created_at
            FROM experience_configs
            WHERE platform = $1 OR platform = 'all'
            ORDER BY page_slug ASC, platform ASC, version DESC, created_at DESC
            `,
            [platform],
          )
        : await pool.query<{
            id: string;
            page_slug: string;
            platform: string;
            layout_json: Record<string, unknown>;
            status: "draft" | "published";
            version: number;
            published_at: Date | null;
            created_at: Date;
          }>(
            `
            SELECT DISTINCT ON (page_slug, platform)
              id, page_slug, platform, layout_json, status, version, published_at, created_at
            FROM experience_configs
            ORDER BY page_slug ASC, platform ASC, version DESC, created_at DESC
            `,
          );
      return res.rows.map((row) => ({
        id: row.id,
        pageSlug: row.page_slug,
        platform: row.platform,
        layoutJson: row.layout_json,
        status: row.status,
        version: row.version,
        publishedAt: row.published_at,
        createdAt: row.created_at,
      }));
    },

    async deleteExperiencePage(pageSlug, platform) {
      const res = platform
        ? await pool.query(
            `DELETE FROM experience_configs WHERE page_slug = $1 AND platform = $2`,
            [pageSlug, platform],
          )
        : await pool.query(`DELETE FROM experience_configs WHERE page_slug = $1`, [pageSlug]);
      return res.rowCount ?? 0;
    },

    async listExperienceHistory(platform, pageSlug) {
      const res = await pool.query<{
        id: string;
        page_slug: string;
        platform: string;
        layout_json: Record<string, unknown>;
        status: "draft" | "published";
        version: number;
        published_at: Date | null;
        created_at: Date;
      }>(
        `
        SELECT id, page_slug, platform, layout_json, status, version, published_at, created_at
        FROM experience_configs
        WHERE page_slug = $2 AND (platform = $1 OR platform = 'all')
        ORDER BY CASE WHEN platform = $1 THEN 0 ELSE 1 END, version DESC, created_at DESC
        LIMIT 50
        `,
        [platform, pageSlug],
      );
      return res.rows.map((row) => ({
        id: row.id,
        pageSlug: row.page_slug,
        platform: row.platform,
        layoutJson: row.layout_json,
        status: row.status,
        version: row.version,
        publishedAt: row.published_at,
        createdAt: row.created_at,
      }));
    },

    async getExperienceNavigation(platform, includeDrafts) {
      const statusClause = includeDrafts ? "" : "AND status = 'published'";
      const res = await pool.query<{
        id: string;
        platform: string;
        items_json: ExperienceNavItemRecord[];
        header_json: Record<string, unknown>;
        status: "draft" | "published";
        version: number;
        published_at: Date | null;
        created_at: Date;
      }>(
        `
        SELECT id, platform, items_json, header_json, status, version, published_at, created_at
        FROM experience_navigation
        WHERE (platform = $1 OR platform = 'all') ${statusClause}
        ORDER BY CASE WHEN platform = $1 THEN 0 ELSE 1 END, version DESC, created_at DESC
        LIMIT 1
        `,
        [platform],
      );
      const row = res.rows[0];
      if (!row) return null;
      const header =
        row.header_json && typeof row.header_json === "object" && "logoShape" in row.header_json
          ? (row.header_json as unknown as ExperienceHeaderConfigRecord)
          : undefined;
      return {
        id: row.id,
        platform: row.platform,
        items: Array.isArray(row.items_json) ? row.items_json : [],
        ...(header ? { header } : {}),
        status: row.status,
        version: row.version,
        publishedAt: row.published_at,
        createdAt: row.created_at,
      };
    },

    async listExperienceNavigations(platform) {
      const res = platform
        ? await pool.query<{
            id: string;
            platform: string;
            items_json: ExperienceNavItemRecord[];
            header_json: Record<string, unknown>;
            status: "draft" | "published";
            version: number;
            published_at: Date | null;
            created_at: Date;
          }>(
            `
            SELECT DISTINCT ON (platform)
              id, platform, items_json, header_json, status, version, published_at, created_at
            FROM experience_navigation
            WHERE platform = $1 OR platform = 'all'
            ORDER BY platform ASC, version DESC, created_at DESC
            `,
            [platform],
          )
        : await pool.query<{
            id: string;
            platform: string;
            items_json: ExperienceNavItemRecord[];
            header_json: Record<string, unknown>;
            status: "draft" | "published";
            version: number;
            published_at: Date | null;
            created_at: Date;
          }>(
            `
            SELECT DISTINCT ON (platform)
              id, platform, items_json, header_json, status, version, published_at, created_at
            FROM experience_navigation
            ORDER BY platform ASC, version DESC, created_at DESC
            `,
          );
      return res.rows.map((row) => {
        const header =
          row.header_json && typeof row.header_json === "object" && "logoShape" in row.header_json
            ? (row.header_json as unknown as ExperienceHeaderConfigRecord)
            : undefined;
        return {
          id: row.id,
          platform: row.platform,
          items: Array.isArray(row.items_json) ? row.items_json : [],
          ...(header ? { header } : {}),
          status: row.status,
          version: row.version,
          publishedAt: row.published_at,
          createdAt: row.created_at,
        };
      });
    },

    async deleteExperienceConfigsByPlatform(platform) {
      const res = platform
        ? await pool.query(`DELETE FROM experience_configs WHERE platform = $1`, [platform])
        : await pool.query(`DELETE FROM experience_configs`);
      return res.rowCount ?? 0;
    },

    async deleteExperienceNavigationsByPlatform(platform) {
      const res = platform
        ? await pool.query(`DELETE FROM experience_navigation WHERE platform = $1`, [platform])
        : await pool.query(`DELETE FROM experience_navigation`);
      return res.rowCount ?? 0;
    },

    async saveExperienceNavigation(input) {
      const status = input.publish ? "published" : "draft";
      const publishedAt = input.publish ? new Date() : null;
      const verRes = await pool.query<{ max_ver: number }>(
        `SELECT COALESCE(MAX(version), 0) AS max_ver FROM experience_navigation WHERE platform = $1`,
        [input.platform],
      );
      const nextVersion = Number(verRes.rows[0]?.max_ver ?? 0) + 1;
      const res = await pool.query<{
        id: string;
        platform: string;
        items_json: ExperienceNavItemRecord[];
        header_json: Record<string, unknown>;
        status: "draft" | "published";
        version: number;
        published_at: Date | null;
        created_at: Date;
      }>(
        `
        INSERT INTO experience_navigation (platform, items_json, header_json, status, version, published_at)
        VALUES ($1, $2::jsonb, $3::jsonb, $4, $5, $6)
        RETURNING id, platform, items_json, header_json, status, version, published_at, created_at
        `,
        [
          input.platform,
          JSON.stringify(input.items),
          JSON.stringify(input.header ?? {}),
          status,
          nextVersion,
          publishedAt,
        ],
      );
      const row = res.rows[0]!;
      const header =
        row.header_json && typeof row.header_json === "object" && "logoShape" in row.header_json
          ? (row.header_json as unknown as ExperienceHeaderConfigRecord)
          : undefined;
      return {
        id: row.id,
        platform: row.platform,
        items: Array.isArray(row.items_json) ? row.items_json : [],
        ...(header ? { header } : {}),
        status: row.status,
        version: row.version,
        publishedAt: row.published_at,
        createdAt: row.created_at,
      };
    },

    async getExperienceAppearance(platform, includeDrafts) {
      const statusClause = includeDrafts ? "" : "AND status = 'published'";
      const res = await pool.query<{
        id: string;
        platform: string;
        theme_json: ExperienceThemePresetRecord;
        popups_json: ExperiencePopupRecord[];
        footer_json: Record<string, unknown>;
        status: "draft" | "published";
        version: number;
        published_at: Date | null;
        created_at: Date;
      }>(
        `
        SELECT id, platform, theme_json, popups_json, footer_json, status, version, published_at, created_at
        FROM experience_appearance
        WHERE (platform = $1 OR platform = 'all') ${statusClause}
        ORDER BY CASE WHEN platform = $1 THEN 0 ELSE 1 END, version DESC, created_at DESC
        LIMIT 1
        `,
        [platform],
      );
      const row = res.rows[0];
      if (!row) return null;
      const footer =
        row.footer_json && typeof row.footer_json === "object" && "companyName" in row.footer_json
          ? (row.footer_json as unknown as ExperienceFooterConfigRecord)
          : undefined;
      return {
        id: row.id,
        platform: row.platform,
        theme: row.theme_json,
        popups: Array.isArray(row.popups_json) ? row.popups_json : [],
        ...(footer ? { footer } : {}),
        status: row.status,
        version: row.version,
        publishedAt: row.published_at,
        createdAt: row.created_at,
      };
    },

    async saveExperienceAppearance(input) {
      const status = input.publish ? "published" : "draft";
      const publishedAt = input.publish ? new Date() : null;
      const verRes = await pool.query<{ max_ver: number }>(
        `SELECT COALESCE(MAX(version), 0) AS max_ver FROM experience_appearance WHERE platform = $1`,
        [input.platform],
      );
      const nextVersion = Number(verRes.rows[0]?.max_ver ?? 0) + 1;
      const res = await pool.query<{
        id: string;
        platform: string;
        theme_json: ExperienceThemePresetRecord;
        popups_json: ExperiencePopupRecord[];
        footer_json: Record<string, unknown>;
        status: "draft" | "published";
        version: number;
        published_at: Date | null;
        created_at: Date;
      }>(
        `
        INSERT INTO experience_appearance (platform, theme_json, popups_json, footer_json, status, version, published_at)
        VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb, $5, $6, $7)
        RETURNING id, platform, theme_json, popups_json, footer_json, status, version, published_at, created_at
        `,
        [
          input.platform,
          JSON.stringify(input.theme),
          JSON.stringify(input.popups),
          JSON.stringify(input.footer ?? {}),
          status,
          nextVersion,
          publishedAt,
        ],
      );
      const row = res.rows[0]!;
      const footer =
        row.footer_json && typeof row.footer_json === "object" && "companyName" in row.footer_json
          ? (row.footer_json as unknown as ExperienceFooterConfigRecord)
          : undefined;
      return {
        id: row.id,
        platform: row.platform,
        theme: row.theme_json,
        popups: Array.isArray(row.popups_json) ? row.popups_json : [],
        ...(footer ? { footer } : {}),
        status: row.status,
        version: row.version,
        publishedAt: row.published_at,
        createdAt: row.created_at,
      };
    },

    async getCollectionsByIds(ids) {
      const map = new Map<string, ContentCollectionRecord>();
      if (ids.length === 0) return map;
      const [colRes, itemRes] = await Promise.all([
        pool.query<{
          id: string;
          slug: string;
          title: string;
          kind: string;
          sort_order: number;
          is_active: boolean;
        }>(
          `SELECT id, slug, title, kind, sort_order, is_active FROM collections WHERE id = ANY($1::uuid[])`,
          [ids],
        ),
        pool.query<{ collection_id: string; title_id: string }>(
          `SELECT collection_id, title_id FROM collection_items WHERE collection_id = ANY($1::uuid[]) ORDER BY position ASC`,
          [ids],
        ),
      ]);
      const itemsByCol = new Map<string, string[]>();
      for (const row of itemRes.rows) {
        const list = itemsByCol.get(row.collection_id) ?? [];
        list.push(row.title_id);
        itemsByCol.set(row.collection_id, list);
      }
      for (const c of colRes.rows) {
        map.set(c.id, {
          id: c.id,
          slug: c.slug,
          title: c.title,
          kind: c.kind,
          sortOrder: c.sort_order,
          isActive: c.is_active,
          titleIds: itemsByCol.get(c.id) ?? [],
        });
      }
      return map;
    },

    async getTitlesWithCountriesByIds(ids) {
      const map = new Map<string, ConsumerCatalogTitle>();
      if (ids.length === 0) return map;

      const titlesRes = await pool.query<TitleRow>(
        `SELECT id, slug, type, parent_title_id, title, synopsis, maturity_rating, editorial_status, publish_at, version, created_at FROM titles WHERE id = ANY($1::uuid[])`,
        [ids],
      );
      const rightsRes = await pool.query<{
        title_id: string;
        country_code: string;
      }>(
        `
        SELECT title_id, country_code
        FROM territory_rights
        WHERE title_id = ANY($1::uuid[])
          AND is_allowed = true
          AND valid_from <= now()
          AND (valid_until IS NULL OR valid_until > now())
        `,
        [ids],
      );
      const countriesByTitle = new Map<string, Set<string>>();
      for (const r of rightsRes.rows) {
        const set = countriesByTitle.get(r.title_id) ?? new Set<string>();
        set.add(r.country_code.trim().toUpperCase());
        countriesByTitle.set(r.title_id, set);
      }

      for (const t of titlesRes.rows) {
        map.set(t.id, {
          id: t.id,
          slug: t.slug,
          type: t.type,
          title: t.title,
          synopsis: t.synopsis,
          maturityRating: t.maturity_rating,
          editorialStatus: t.editorial_status,
          publishAt: t.publish_at,
          allowedCountries: countriesByTitle.get(t.id) ?? new Set<string>(),
        });
      }
      return map;
    },

    async getMetadataProviderApiKey(adapterKey) {
      const encryptionKey = process.env.APP_ENCRYPTION_KEY;
      if (!encryptionKey) return null;
      const res = await pool.query<{ config_encrypted: string }>(
        `SELECT config_encrypted FROM streaming_providers WHERE adapter_key = $1 AND is_active = true ORDER BY priority ASC LIMIT 1`,
        [adapterKey],
      );
      const row = res.rows[0];
      if (!row) return null;
      try {
        const parsed = JSON.parse(decryptSecret(row.config_encrypted, encryptionKey)) as Record<
          string,
          unknown
        >;
        const apiKey = parsed.apiKey;
        return typeof apiKey === "string" && apiKey.trim().length > 0 ? apiKey : null;
      } catch {
        return null;
      }
    },

    async deleteTitle(id) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        // Delete the whole title tree (series -> seasons -> episodes).
        const subtreeRes = await client.query<{ id: string; depth: number }>(
          `
          WITH RECURSIVE subtree AS (
            SELECT id, 0 AS depth FROM titles WHERE id = $1
            UNION ALL
            SELECT t.id, s.depth + 1
            FROM titles t
            INNER JOIN subtree s ON t.parent_title_id = s.id
          )
          SELECT id, depth FROM subtree
          `,
          [id],
        );
        if (subtreeRes.rows.length === 0) {
          await client.query("ROLLBACK");
          return false;
        }
        const subtreeIds = subtreeRes.rows.map((r) => r.id);
        const maxDepth = Math.max(...subtreeRes.rows.map((r) => r.depth));
        // Dependents mostly cascade from titles; delete playback_sessions
        // explicitly because its FK historically lacked ON DELETE CASCADE
        // (migration 20261219200000 fixes the constraint, but this keeps
        // delete working on databases that have not applied it yet).
        await client.query(`DELETE FROM playback_sessions WHERE title_id = ANY($1::uuid[])`, [subtreeIds]);
        await client.query(`DELETE FROM live_tv_programmes WHERE channel_title_id = ANY($1::uuid[])`, [subtreeIds]);
        // Delete deepest descendants first so the self-referencing
        // parent_title_id FK is satisfied at every statement.
        for (let depth = maxDepth; depth >= 0; depth -= 1) {
          const levelIds = subtreeRes.rows
            .filter((r) => r.depth === depth)
            .map((r) => r.id);
          if (levelIds.length > 0) {
            await client.query(`DELETE FROM titles WHERE id = ANY($1::uuid[])`, [levelIds]);
          }
        }
        await client.query("COMMIT");
        return true;
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },

    async syncPersonsFromCastCrew(members) {
      for (const member of members) {
        const slug = personSlug(member.name);
        if (!slug) continue;
        await pool.query(
          `INSERT INTO persons (slug, name, author, status, excerpt)
           VALUES ($1, $2, 'cast-crew import', 'draft', $3)
           ON CONFLICT (tenant_id, slug) DO NOTHING`,
          [
            slug,
            member.name.trim().slice(0, 200),
            member.role ? `Known for ${member.role}`.slice(0, 2000) : null,
          ],
        );
      }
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

    async listCollections() {
      const [colRes, itemRes] = await Promise.all([
        pool.query<{
          id: string;
          slug: string;
          title: string;
          kind: string;
          sort_order: number;
          is_active: boolean;
        }>(
          `SELECT id, slug, title, kind, sort_order, is_active FROM collections ORDER BY sort_order ASC, title ASC`,
        ),
        pool.query<{ collection_id: string; title_id: string }>(
          `SELECT collection_id, title_id FROM collection_items ORDER BY position ASC`,
        ),
      ]);
      const itemsByCol = new Map<string, string[]>();
      for (const row of itemRes.rows) {
        const list = itemsByCol.get(row.collection_id) ?? [];
        list.push(row.title_id);
        itemsByCol.set(row.collection_id, list);
      }
      return colRes.rows.map((c) => ({
        id: c.id,
        slug: c.slug,
        title: c.title,
        kind: c.kind,
        sortOrder: c.sort_order,
        isActive: c.is_active,
        titleIds: itemsByCol.get(c.id) ?? [],
      }));
    },

    async createCollection(input) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const colRes = await client.query<{
          id: string;
          slug: string;
          title: string;
          kind: string;
          sort_order: number;
          is_active: boolean;
        }>(
          `INSERT INTO collections (slug, title, kind, sort_order, is_active)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, slug, title, kind, sort_order, is_active`,
          [input.slug, input.title, input.kind, input.sortOrder, input.isActive],
        );
        const col = colRes.rows[0]!;
        for (let i = 0; i < input.titleIds.length; i += 1) {
          await client.query(
            `INSERT INTO collection_items (collection_id, title_id, position) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
            [col.id, input.titleIds[i], i],
          );
        }
        await client.query("COMMIT");
        return {
          id: col.id,
          slug: col.slug,
          title: col.title,
          kind: col.kind,
          sortOrder: col.sort_order,
          isActive: col.is_active,
          titleIds: input.titleIds,
        };
      } catch (err) {
        await client.query("ROLLBACK");
        if (typeof err === "object" && err !== null && "code" in err && err.code === "23505") {
          throw new Error("DUPLICATE_SLUG");
        }
        throw err;
      } finally {
        client.release();
      }
    },

    async updateCollection(id, input) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const colRes = await client.query<{
          id: string;
          slug: string;
          title: string;
          kind: string;
          sort_order: number;
          is_active: boolean;
        }>(
          `UPDATE collections SET slug = $2, title = $3, kind = $4, sort_order = $5, is_active = $6
           WHERE id = $1
           RETURNING id, slug, title, kind, sort_order, is_active`,
          [id, input.slug, input.title, input.kind, input.sortOrder, input.isActive],
        );
        const col = colRes.rows[0];
        if (!col) {
          await client.query("ROLLBACK");
          return null;
        }
        await client.query(`DELETE FROM collection_items WHERE collection_id = $1`, [id]);
        for (let i = 0; i < input.titleIds.length; i += 1) {
          await client.query(
            `INSERT INTO collection_items (collection_id, title_id, position) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
            [col.id, input.titleIds[i], i],
          );
        }
        await client.query("COMMIT");
        return {
          id: col.id,
          slug: col.slug,
          title: col.title,
          kind: col.kind,
          sortOrder: col.sort_order,
          isActive: col.is_active,
          titleIds: input.titleIds,
        };
      } catch (err) {
        await client.query("ROLLBACK");
        if (typeof err === "object" && err !== null && "code" in err && err.code === "23505") {
          throw new Error("DUPLICATE_SLUG");
        }
        throw err;
      } finally {
        client.release();
      }
    },

    async getCollectionIdsByTitleIds(titleIds: readonly string[]) {
      const map = new Map<string, string[]>();
      if (titleIds.length === 0) return map;
      const res = await pool.query<{ collection_id: string; title_id: string }>(
        `SELECT collection_id, title_id FROM collection_items WHERE title_id = ANY($1::uuid[]) ORDER BY position ASC`,
        [titleIds],
      );
      for (const row of res.rows) {
        const list = map.get(row.title_id) ?? [];
        list.push(row.collection_id);
        map.set(row.title_id, list);
      }
      return map;
    },

    async syncTitleCollections(
      titleId: string,
      collectionIds: readonly string[] | undefined,
    ): Promise<void> {
      if (collectionIds === undefined) return;
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(`DELETE FROM collection_items WHERE title_id = $1`, [titleId]);
        for (let i = 0; i < collectionIds.length; i += 1) {
          await client.query(
            `INSERT INTO collection_items (collection_id, title_id, position) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
            [collectionIds[i], titleId, i],
          );
        }
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    },

    async categoryExists(id: string): Promise<boolean> {
      const res = await pool.query<{ id: string }>(
        `SELECT id FROM categories WHERE id = $1 LIMIT 1`,
        [id],
      );
      return res.rows.length > 0;
    },

    async listGenreNames(): Promise<string[]> {
      const res = await pool.query<{ name: string }>(
        `SELECT name FROM genres ORDER BY name ASC`,
      );
      return res.rows.map((r) => r.name);
    },

    async deleteCollection(id) {
      const res = await pool.query(`DELETE FROM collections WHERE id = $1`, [id]);
      return (res.rowCount ?? 0) > 0;
    },
  };
}
