export type DevicePlatform =
  | "web"
  | "android"
  | "ios"
  | "windows"
  | "macos"
  | "linux"
  | "tizen"
  | "webos"
  | "android_tv"
  | "fire_tv"
  | "tvos"
  | "roku";

export type TitleType =
  "movie" | "series" | "season" | "episode" | "short" | "trailer" | "audio" | "live_tv";

export interface CastCrewMemberDto {
  name: string;
  role: string;
}

/**
 * TMDb-aligned descriptive metadata for a title (movie/tv detail payloads,
 * https://developer.themoviedb.org/reference/movie-details). All fields are
 * optional — manual/CSV titles may carry any subset. Field names mirror the
 * camelCased TMDb payload so CSV import columns line up 1:1.
 */
export interface VideoSourceDto {
  id: string;
  name: string;
  url: string;
  isAffiliate: boolean;
  language: string;
  quality: string;
  dateAdded: string;
  downloadUrl: string;
}

export interface UploadSourceDto {
  id: string;
  label: string;
  fileName?: string;
  storageKey?: string;
  url?: string;
}

export interface ArtworkSourceDto {
  id: string;
  kind: "poster" | "landscape" | "tv_artwork" | "thumbnail" | "backdrop";
  label: string;
  url: string;
}

export interface TitleMetadataDto {
  /** Release year (TMDb `release_date` / `first_air_date`). */
  year?: number | null;
  /** Full release/air date, ISO `YYYY-MM-DD`. */
  releaseDate?: string | null;
  /** TV only: last air date (TMDb `last_air_date`). */
  lastAirDate?: string | null;
  /** Movie `runtime`; TV `episode_run_time[0]`. */
  runtimeMinutes?: number | null;
  /** TMDb `vote_average` (0–10). */
  rating?: number | null;
  /** TMDb `vote_count`. */
  voteCount?: number | null;
  /** TMDb id as string (numeric upstream). */
  tmdbId?: string | null;
  /** IMDb id, e.g. `tt0076759`. */
  imdbId?: string | null;
  /** TMDb `tagline`. */
  tagline?: string | null;
  /** TMDb `original_title` / `original_name`. */
  originalTitle?: string | null;
  /** TMDb `original_language`, e.g. `en`. */
  originalLanguage?: string | null;
  /** TMDb `status`, e.g. `Released` / `Ended` / `Returning Series`. */
  releaseStatus?: string | null;
  /** Absolute poster URL (TMDb `poster_path` expanded to w500). */
  posterUrl?: string | null;
  /** Absolute backdrop URL (TMDb `backdrop_path` expanded to w1280). */
  backdropUrl?: string | null;
  /** TMDb `homepage`. */
  homepage?: string | null;
  /** Movie only: TMDb `budget` (USD, 0 = unknown upstream). */
  budget?: number | null;
  /** Movie only: TMDb `revenue` (USD, 0 = unknown upstream). */
  revenue?: number | null;
  /** TMDb `popularity` score. */
  popularity?: number | null;
  /** TMDb `origin_country`, e.g. `["US"]`. */
  originCountries?: string[];
  /** TV only: TMDb `languages`, e.g. `["en"]`. */
  languages?: string[];
  /** TMDb `production_companies[].name`. */
  productionCompanies?: string[];
  /** TMDb `production_countries[].name`. */
  productionCountries?: string[];
  /** TMDb `spoken_languages` english names, e.g. `["English"]`. */
  spokenLanguages?: string[];
  /** Movie only: TMDb `belongs_to_collection.name`. */
  collectionName?: string | null;
  /** TV only: TMDb `number_of_seasons`. */
  numberOfSeasons?: number | null;
  /** TV only: TMDb `number_of_episodes`. */
  numberOfEpisodes?: number | null;
  /** Season/Episode only: 0-based or 1-based season index (CR-047). */
  seasonNumber?: number | null;
  /** Episode only: episode number within the season (CR-047). */
  episodeNumber?: number | null;
  /** TV only: TMDb `in_production`. */
  inProduction?: boolean | null;
  /** TV only: TMDb `networks[].name`. */
  networks?: string[];
  /** Content Studio extras (Dec 2026): metadata, ads & asset lists. */
  author?: string | null;
  excerpt?: string | null;
  thumbnailUrl?: string | null;
  seoDescription?: string | null;
  trailerUrl?: string | null;
  viewCount?: number;
  notificationEnabled?: boolean;
  upcoming?: boolean;
  adsEnabled?: boolean;
  censorRating?: string | null;
  tagIds?: string[];
  /** Single taxonomy Category (Person > Category pattern, CR-036). */
  categoryId?: string | null;
  /** Collection memberships (canonical in `collection_items`, CR-036). */
  collectionIds?: string[];
  relatedProductIds?: string[];
  assetSourceMode?: "upload" | "embed" | "url";
  videoSources?: VideoSourceDto[];
  audioSources?: UploadSourceDto[];
  subtitleSources?: UploadSourceDto[];
  artworkSources?: ArtworkSourceDto[];
}

export interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    correlationId: string;
    details?: Record<string, unknown>;
  };
}

export interface PaginationDto {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationDto;
}

export interface UserDto {
  id: string;
  email: string;
  status: "pending" | "active" | "suspended" | "deleted" | string;
}

export interface AuthTokensDto {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthTokensResponse {
  user: UserDto;
  tokens: AuthTokensDto;
}

export interface LoginResponse {
  user?: UserDto;
  mfaRequired: boolean;
  mfaChallengeToken?: string;
  tokens?: AuthTokensDto;
}

export interface ProfileDto {
  id: string;
  displayName: string;
  maturityRating: string;
  isKids: boolean;
  preferredLocale: string;
}

export interface ProfileWriteDto {
  displayName: string;
  maturityRating: string;
  isKids: boolean;
  preferredLocale: string;
}

export interface DeviceDto {
  id: string;
  fingerprint: string;
  platform: DevicePlatform;
  displayName: string | null;
  lastSeenAt: string;
}

export interface DeviceRegistrationDto {
  fingerprint: string;
  platform: DevicePlatform;
  displayName?: string;
}

export interface TitleSummaryDto {
  id: string;
  slug: string;
  type: TitleType;
  parentTitleId?: string | null;
  seasonNumber?: number | null;
  episodeNumber?: number | null;
  title: string;
  synopsis?: string | null;
  maturityRating: string;
  genres?: string[];
  castCrew?: CastCrewMemberDto[];
  relatedTitleIds?: string[];
  streamUrl?: string | null;
  channelNumber?: string | null;
  /** TMDb-aligned descriptive metadata (see {@link TitleMetadataDto}). */
  metadata?: TitleMetadataDto;
}

export interface TitleSeasonHierarchyDto extends TitleDetailDto {
  episodes?: TitleDetailDto[];
}

export interface TitleHierarchyDto {
  series: TitleDetailDto;
  seasons: TitleSeasonHierarchyDto[];
  orphanEpisodes?: TitleDetailDto[];
}

export interface TitleDetailDto extends TitleSummaryDto {
  editorialStatus?: string;
  publishAt?: string | null;
  version?: number;
  territoryAvailable?: boolean;
  assets?: Array<Record<string, unknown>>;
  /** Live TV only (deep-scan fix): HLS/DASH playlist URL for the channel. */
  streamUrl?: string | null;
  /** Live TV only: operator-facing channel number label. */
  channelNumber?: string | null;
  /** TV Series only (CR-047): published seasons and episodes. */
  seasons?: TitleSeasonHierarchyDto[];
}

export type ExperiencePlatform = "all" | "web" | "mobile" | "desktop" | "tv";

export type ExperienceSectionType =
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

export type ExperienceCardStyle = "portrait" | "landscape_16_9" | "top_10_ranked";

export interface ExperienceSectionPersonDto {
  name: string;
  role?: string;
  avatarUrl?: string;
}

export interface ExperienceSectionDto {
  id: string;
  type: ExperienceSectionType;
  title: string;
  layoutVariant?: string;
  cardStyle?: ExperienceCardStyle;
  collectionId?: string | null;
  titleIds?: string[];
  parentTitleId?: string | null;
  genres?: string[];
  tags?: string[];
  persons?: ExperienceSectionPersonDto[];
  showRankNumbers?: boolean;
  autoForSignedIn?: boolean;
  showViewAll?: boolean;
  viewAllLabel?: string;
  viewAllHref?: string;
  maxItems?: number;
  displayMode?: "slider" | "grid" | "tabs" | "list";
  headline?: string;
  subheadline?: string;
  ctaLabel?: string;
  ctaHref?: string;
  artworkUrl?: string;
  items: TitleSummaryDto[];
}

export interface CollectionRailDto {
  id: string;
  title: string;
  items: TitleSummaryDto[];
}

export interface ExperiencePageMetaDto {
  pageName?: string;
  description?: string;
  thumbnailUrl?: string;
  seoTitle?: string;
}

export type ExperienceStarterWidgetType =
  | "main_banner"
  | "main_card_slider"
  | "vertical_thumbnail_banner"
  | "simple_banner"
  | "live_tv_guide"
  | "blank";

export interface CreateExperiencePageRequest {
  pageName: string;
  pageSlug: string;
  description?: string;
  thumbnailUrl?: string;
  seoTitle?: string;
  platform: ExperiencePlatform;
  starterWidgetType?: ExperienceStarterWidgetType;
  publish?: boolean;
}

export interface HomeExperienceDto {
  id?: string;
  pageSlug?: string;
  platform?: string;
  status?: "draft" | "published";
  version?: number;
  publishedAt?: string | null;
  pageMeta?: ExperiencePageMetaDto;
  hero: Record<string, unknown> | null;
  sections?: ExperienceSectionDto[];
  rails: CollectionRailDto[];
}

export interface ExperiencePageSummaryDto {
  pageSlug: string;
  pageName?: string;
  description?: string;
  thumbnailUrl?: string;
  platform: string;
  status: "draft" | "published";
  version: number;
  sectionCount: number;
  publishedAt?: string | null;
  updatedAt?: string | null;
}

export interface ExperienceVersionSummaryDto {
  id: string;
  pageSlug: string;
  platform: string;
  status: "draft" | "published";
  version: number;
  publishedAt?: string | null;
  createdAt: string;
}

export interface ExperienceNavItemDto {
  id: string;
  parentId?: string | null;
  label: string;
  targetPageSlug: string;
  icon?: string | null;
  sortOrder: number;
  isActive: boolean;
  platforms: ExperiencePlatform[];
}

export interface ExperienceHeaderActionDto {
  id: string;
  kind: "search" | "library" | "playlist" | "account" | "custom";
  label: string;
  href?: string;
  enabled: boolean;
  sortOrder?: number;
}

export interface ExperienceHeaderConfigDto {
  logoShape: "square" | "rectangle";
  logoUrl?: string;
  logoText: string;
  logoAlt?: string;
  logoHref?: string;
  styleVariant: "solid" | "transparent_overlay" | "sticky";
  alignment?: "left" | "center";
  heightPx?: number;
  actions: ExperienceHeaderActionDto[];
}

export interface ExperienceNavigationEnvelopeDto {
  id?: string | null;
  platform: string;
  status: "draft" | "published";
  version: number;
  publishedAt?: string | null;
  items: ExperienceNavItemDto[];
  header?: ExperienceHeaderConfigDto;
}

export interface ExperienceLayoutBundlePageDto {
  pageSlug: string;
  platform: ExperiencePlatform;
  status: "draft" | "published";
  layoutJson: Record<string, unknown>;
}

export interface ExperienceLayoutBundleNavigationDto {
  platform: ExperiencePlatform;
  status: "draft" | "published";
  items: ExperienceNavItemDto[];
  header?: ExperienceHeaderConfigDto;
}

export interface ExperienceLayoutBundleDto {
  format: "tongdontv.experience.layout";
  version: 1;
  exportedAt: string;
  scope?: {
    platform?: ExperiencePlatform;
    pageSlug?: string;
  };
  pages: ExperienceLayoutBundlePageDto[];
  navigation: ExperienceLayoutBundleNavigationDto[];
}

export interface ExperienceLayoutImportResultDto {
  mode: "merge" | "replace";
  importedPages: number;
  importedNavigation: number;
  skippedPages: number;
  importedAt: string;
}

export interface ExperienceThemePresetDto {
  presetName: string;
  accentColor: string;
  surfaceMode: "dark" | "light";
  bannerText: string;
  bannerHref?: string;
}

export interface ExperiencePopupDto {
  id: string;
  title: string;
  message: string;
  ctaLabel: string;
  ctaHref: string;
  validFrom?: string | null;
  validUntil?: string | null;
  isActive: boolean;
}

export interface ExperienceFooterLinkDto {
  id: string;
  label: string;
  href: string;
}

export interface ExperienceFooterColumnDto {
  id: string;
  title: string;
  links: ExperienceFooterLinkDto[];
}

export interface ExperienceFooterConfigDto {
  companyName: string;
  companyDescription: string;
  copyrightText: string;
  columns: ExperienceFooterColumnDto[];
  socialLinks?: ExperienceFooterLinkDto[];
}

export interface ExperienceAppearanceEnvelopeDto {
  id?: string | null;
  platform: string;
  status: "draft" | "published";
  version: number;
  publishedAt?: string | null;
  theme: ExperienceThemePresetDto;
  popups: ExperiencePopupDto[];
  footer?: ExperienceFooterConfigDto;
}

export interface ExperienceBootstrapDto {
  platform: string;
  pageSlug: string;
  page: HomeExperienceDto;
  navigation: ExperienceNavigationEnvelopeDto;
  appearance: ExperienceAppearanceEnvelopeDto;
}

export interface ContinueWatchingItemDto {
  title: TitleSummaryDto;
  positionSeconds: number;
  durationSeconds: number;
  updatedAt?: string;
}

export interface SubtitleTrackDto {
  language: string;
  label: string;
  url: string;
}

export interface PlaybackAuthorizationDto {
  sessionId: string;
  protocol: "hls" | "dash";
  streamUrl: string;
  expiresAt: string;
  heartbeatIntervalSec: 30;
  captions: SubtitleTrackDto[];
}

export interface PlanDto {
  id: string;
  code: string;
  name: string;
  billingInterval: "monthly" | "annual" | "one_time";
  priceMinor: number;
  currency: string;
  maxConcurrentStreams: number;
  maxDevices: number;
  trialDays?: number;
}

export interface CheckoutResponseDto {
  checkoutSessionId: string;
  redirectUrl: string;
  provider: string;
}

export interface SubscriptionDto {
  id: string;
  planId: string;
  status: "trialing" | "active" | "past_due" | "grace" | "canceled" | "expired";
  currentPeriodStart: string;
  currentPeriodEnd: string;
  provider: string;
}

export interface EntitlementDto {
  id: string;
  scopeType: "plan" | "title_tvod" | "live_ppv";
  scopeId: string;
  sourceType: "subscription" | "purchase" | "admin_grant";
  status: "active" | "expired" | "revoked";
  validFrom: string;
  validUntil?: string | null;
}

export interface AdminUserSummaryDto {
  id: string;
  email: string;
  status: string;
  createdAt?: string;
}

export interface RolePermissionDto {
  resource: string;
  action: string;
  scope: "own" | "all";
}

export interface RoleDto {
  id: string;
  slug: string;
  description?: string | null;
  permissions: RolePermissionDto[];
}

export interface AuditEventDto {
  id: string;
  actorUserId?: string | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  correlationId: string;
  outcome: string;
  metadataRedacted?: Record<string, unknown>;
  createdAt: string;
}

export interface RefundDto {
  id: string;
  paymentTransactionId: string;
  amountMinor: number;
  reason: string;
  status: string;
}

export interface ProviderConfigDto {
  id: string;
  adapterKey: string;
  config: Record<string, unknown>;
  isActive: boolean;
}

export interface TitleSummaryCountsDto {
  total: number;
  byStatus: Record<string, number>;
}

export type MetadataImportSource = "tmdb" | "omdb";

export type MetadataImportMediaType = "movie" | "series";

export interface MetadataImportSearchResultDto {
  source: MetadataImportSource;
  externalId: string;
  mediaType: MetadataImportMediaType;
  title: string;
  year?: number;
  synopsis?: string;
  posterUrl?: string;
}

export interface MetadataImportSearchRequestDto {
  source: MetadataImportSource;
  query: string;
  year?: number;
  /** Restricts the upstream search to movies or series (Movie/TV tab). */
  mediaType?: MetadataImportMediaType;
}

export interface MetadataImportRequestDto {
  source: MetadataImportSource;
  externalId: string;
  mediaType?: MetadataImportMediaType;
  includeSeasonsAndEpisodes?: boolean;
}

export interface MetadataImportTitleDetailDto extends TitleDetailDto {
  importedFrom?: {
    source: MetadataImportSource;
    externalId: string;
    imdbId?: string;
    importedSeasons?: number;
    importedEpisodes?: number;
  };
}

/** One TMDb/OMDb id in a bulk import request. `mediaType` is a hint for
 * TMDb ids (movie vs series detail endpoint); OMDb `tt…` ids need none. */
export interface MetadataImportBulkItemDto {
  externalId: string;
  mediaType?: MetadataImportMediaType;
}

export interface MetadataBulkImportRequestDto {
  source: MetadataImportSource;
  items: MetadataImportBulkItemDto[];
}

export interface MetadataBulkImportResultDto {
  externalId: string;
  mediaType?: MetadataImportMediaType;
  status: "created" | "error";
  titleId?: string;
  slug?: string;
  title?: string;
  error?: string;
}

export interface TerritoryRightDto {
  id: string;
  titleId: string;
  countryCode: string;
  accessType: string;
  validFrom: string;
  validUntil?: string | null;
  isAllowed: boolean;
}

export interface MediaJobDto {
  id: string;
  assetId: string;
  titleId: string;
  titleName?: string | null;
  kind: string;
  storageKey: string;
  status: string;
  attempts: number;
  errorSummary?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
}

export interface AdminUserDetailDto {
  user: AdminUserSummaryDto;
  profiles: ProfileDto[];
  devices: DeviceDto[];
}

export interface PaymentTransactionDto {
  id: string;
  subscriptionId?: string | null;
  provider: string;
  amountMinor: number;
  currency: string;
  status: string;
  createdAt: string;
}

export interface AdminUserBillingDto {
  subscriptions: SubscriptionDto[];
  entitlements: EntitlementDto[];
  transactions: PaymentTransactionDto[];
  refunds: RefundDto[];
}

export interface CommerceSummaryDto {
  activeSubscriptions: number;
  totalTransactions: number;
  totalRefunds: number;
}

export interface AdminOperatorSummaryDto {
  id: string;
  email: string;
  status: string;
  mfaEnabled: boolean;
  roles: string[];
  createdAt: string;
}

export interface SecurityPolicyDto {
  mfaRequiredForAdmins: boolean;
  sessionIdleTimeoutMinutes: number;
  maxFailedLoginAttempts: number;
  lockoutDurationMinutes: number;
  ipAllowlist: string[];
  updatedAt?: string;
}

export interface SecurityPolicyStatusDto {
  policy: SecurityPolicyDto;
  summary: {
    deniedEvents24h: number;
    failedLogins24h: number;
    activeAdminSessions: number;
  };
  recentEvents: AuditEventDto[];
}

export type AnalyticsRange = "7d" | "30d" | "90d";

export interface BusinessAnalyticsDto {
  range: AnalyticsRange;
  revenueMinor: number;
  refundedMinor: number;
  refundCount: number;
  transactionCount: number;
  activeSubscriptions: number;
  trialingSubscriptions: number;
  canceledSubscriptions: number;
  subscriptionsByPlan: Array<{ planCode: string; planName: string; count: number }>;
  revenueTrend: Array<{ date: string; revenueMinor: number; transactions: number }>;
}

export interface StreamingAnalyticsDto {
  range: AnalyticsRange;
  activeSessions: number;
  totalSessions: number;
  completedWatches: number;
  averagePositionSeconds: number;
  sessionsByPlatform: Record<string, number>;
  topTitles: Array<{ titleId: string; title: string; sessions: number }>;
}

export interface MediaAssetItemDto {
  id: string;
  titleId: string;
  kind: string;
  storageKey: string;
  processingStatus: string;
  checksum?: string | null;
  durationSeconds?: number | null;
  createdAt?: string;
}

export type PersonStatus = "draft" | "published";

export interface PersonDto {
  id: string;
  name: string;
  slug: string;
  author: string | null;
  status: PersonStatus;
  excerpt: string | null;
  biography: string | null;
  thumbnailUrl: string | null;
  knownAs: string | null;
  placeOfBirth: string | null;
  birthDate: string | null;
  deathDate: string | null;
  seoDescription: string | null;
  categoryId: string | null;
  tagIds: string[];
  awards: string[];
  officialSite: string | null;
  height: string | null;
  personalData: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface PersonWriteDto {
  name: string;
  slug?: string;
  author?: string | null;
  status?: PersonStatus;
  excerpt?: string | null;
  biography?: string | null;
  thumbnailUrl?: string | null;
  knownAs?: string | null;
  placeOfBirth?: string | null;
  birthDate?: string | null;
  deathDate?: string | null;
  seoDescription?: string | null;
  categoryId?: string | null;
  tagIds?: string[];
  awards?: string[];
  officialSite?: string | null;
  height?: string | null;
  personalData?: Record<string, string>;
}

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryWriteDto {
  name: string;
  slug?: string;
  parentId?: string | null;
  description?: string | null;
}

export interface TagDto {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
}

export interface TagWriteDto {
  name: string;
  slug?: string;
}

/** Managed Genre item (CR-037): created from library menus, assigned by name on media. */
export interface GenreDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GenreWriteDto {
  name: string;
  slug?: string;
  description?: string | null;
}

export interface BulkDeleteResultDto {
  id: string;
  status: "deleted" | "error";
  error?: string;
}

export interface ContentCollectionDto {
  id: string;
  slug: string;
  title: string;
  kind: string;
  sortOrder: number;
  isActive: boolean;
  titleIds: string[];
}

/** CR-041: one programme in a Live TV channel schedule (CR-040 endpoints). */
export interface LiveTvProgrammeDto {
  id: string;
  title: string;
  description: string;
  episode: string | null;
  start: string;
  end: string;
  isMovie: boolean;
}

/** CR-041: programme input accepted by the admin schedule replace endpoint. */
export interface LiveTvProgrammeInputDto {
  title: string;
  description?: string;
  episode?: string | null;
  start: string;
  end: string;
  isMovie?: boolean;
}

/** CR-041: admin payload for one Live TV channel's full schedule. */
export interface LiveTvChannelScheduleDto {
  channelId: string;
  slug: string;
  name: string;
  channelNumber: string | null;
  streamUrl: string | null;
  category: string;
  genres: string[];
  artworkUrl: string | null;
  programmes: LiveTvProgrammeDto[];
}

/** CR-041: replace request body for `PUT /api/v1/admin/live-tv/schedule`. */
export interface LiveTvScheduleReplaceRequestDto {
  channelId: string;
  programmes: LiveTvProgrammeInputDto[];
}
