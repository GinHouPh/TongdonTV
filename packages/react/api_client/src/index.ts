import type {
  AdminOperatorSummaryDto,
  AdminUserBillingDto,
  AdminUserDetailDto,
  AdminUserSummaryDto,
  AnalyticsRange,
  AuditEventDto,
  AuthTokensResponse,
  BusinessAnalyticsDto,
  BulkDeleteResultDto,
  CastCrewMemberDto,
  CategoryDto,
  CategoryWriteDto,
  CheckoutResponseDto,
  CommerceSummaryDto,
  ContentCollectionDto,
  ContinueWatchingItemDto,
  CreateExperiencePageRequest,
  DeviceDto,
  DeviceRegistrationDto,
  EntitlementDto,
  ErrorEnvelope,
  ExperienceAppearanceEnvelopeDto,
  ExperienceBootstrapDto,
  ExperienceFooterConfigDto,
  ExperienceHeaderConfigDto,
  ExperienceLayoutBundleDto,
  ExperienceLayoutImportResultDto,
  ExperienceNavItemDto,
  ExperienceNavigationEnvelopeDto,
  ExperiencePageSummaryDto,
  ExperiencePlatform,
  ExperiencePopupDto,
  ExperienceThemePresetDto,
  ExperienceVersionSummaryDto,
  HomeExperienceDto,
  LiveTvChannelScheduleDto,
  LiveTvScheduleReplaceRequestDto,
  LoginResponse,
  MediaAssetItemDto,
  MediaJobDto,
  MetadataBulkImportRequestDto,
  MetadataBulkImportResultDto,
  MetadataImportRequestDto,
  MetadataImportSearchRequestDto,
  MetadataImportSearchResultDto,
  MetadataImportTitleDetailDto,
  PaginatedResponse,
  PersonDto,
  PersonWriteDto,
  PlanDto,
  PlaybackAuthorizationDto,
  ProfileDto,
  ProfileWriteDto,
  ProviderConfigDto,
  RefundDto,
  RoleDto,
  RolePermissionDto,
  SecurityPolicyDto,
  SecurityPolicyStatusDto,
  StreamingAnalyticsDto,
  SubscriptionDto,
  GenreDto,
  GenreWriteDto,
  TagDto,
  TagWriteDto,
  TerritoryRightDto,
  TitleDetailDto,
  TitleHierarchyDto,
  TitleMetadataDto,
  TitleSummaryCountsDto,
  TitleSummaryDto,
} from "@tongdontv/react-shared-models";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly correlationId: string | null;
  readonly details?: Record<string, unknown> | undefined;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    correlationId?: string | null | undefined;
    details?: Record<string, unknown> | undefined;
  }) {
    super(params.message);
    this.name = "ApiClientError";
    this.status = params.status;
    this.code = params.code;
    this.correlationId = params.correlationId ?? null;
    this.details = params.details;
  }
}

export interface TongdonApiClientOptions {
  baseUrl?: string | undefined;
  fetchImpl?: typeof fetch | undefined;
  getAccessToken?: (() => string | null | undefined) | undefined;
  /**
   * Called once when an authenticated request returns 401 so the host app can
   * exchange its refresh token for a new access token and retry transparently.
   * Return the new access token, or null when refresh is not possible.
   */
  refreshAccessToken?: (() => Promise<string | null>) | undefined;
}

export class TongdonApiClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private accessToken: string | null = null;
  private readonly getAccessTokenFn?: (() => string | null | undefined) | undefined;
  private readonly refreshAccessTokenFn?: (() => Promise<string | null>) | undefined;

  constructor(options: TongdonApiClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? "").replace(/\/+$/, "");
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.getAccessTokenFn = options.getAccessToken;
    this.refreshAccessTokenFn = options.refreshAccessToken;
  }

  setAccessToken(token: string | null): void {
    this.accessToken = token;
  }

  private async request<T>(
    method: string,
    path: string,
    options?: {
      body?: unknown;
      auth?: boolean | undefined;
      query?: Record<string, string | number | undefined> | undefined;
      headers?: Record<string, string> | undefined;
    },
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`, "http://localhost");
    if (options?.query) {
      for (const [k, v] of Object.entries(options.query)) {
        if (v !== undefined && v !== "") {
          url.searchParams.set(k, String(v));
        }
      }
    }
    const targetUrl = this.baseUrl ? url.toString() : `${url.pathname}${url.search}`;

    const headers: Record<string, string> = {
      ...(options?.body !== undefined ? { "content-type": "application/json" } : {}),
      ...(options?.headers ?? {}),
    };

    const token = this.getAccessTokenFn?.() ?? this.accessToken;
    if (options?.auth !== false && token) {
      headers.authorization = `Bearer ${token}`;
    }

    const send = (): Promise<Response> =>
      this.fetchImpl(targetUrl, {
        method,
        headers,
        ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      });

    let res = await send();

    // Expired access token (15-minute TTL): refresh once and replay the request
    // instead of surfacing "Invalid or expired access token" to the operator.
    if (res.status === 401 && options?.auth !== false && this.refreshAccessTokenFn) {
      const freshToken = await this.refreshAccessTokenFn().catch(() => null);
      if (freshToken) {
        headers.authorization = `Bearer ${freshToken}`;
        res = await send();
      }
    }

    if (res.status === 204) {
      return undefined as T;
    }

    const rawText = await res.text();
    let parsed: unknown = null;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }

    if (!res.ok) {
      const errEnv = parsed as Partial<ErrorEnvelope> | null;
      throw new ApiClientError({
        status: res.status,
        code: errEnv?.error?.code ?? `HTTP_${res.status}`,
        message: errEnv?.error?.message ?? `Request failed with status ${res.status}`,
        correlationId: errEnv?.error?.correlationId ?? null,
        details: errEnv?.error?.details,
      });
    }

    return parsed as T;
  }

  register(input: { email: string; password: string; displayName: string }): Promise<AuthTokensResponse> {
    return this.request("POST", "/api/v1/auth/register", { body: input, auth: false });
  }

  login(input: {
    email: string;
    password: string;
    device?: DeviceRegistrationDto;
  }): Promise<LoginResponse> {
    return this.request("POST", "/api/v1/auth/login", { body: input, auth: false });
  }

  verifyMfa(input: { challengeToken: string; code: string }): Promise<AuthTokensResponse> {
    return this.request("POST", "/api/v1/auth/mfa/verify", { body: input, auth: false });
  }

  refresh(refreshToken?: string): Promise<AuthTokensResponse> {
    return this.request("POST", "/api/v1/auth/refresh", {
      body: refreshToken ? { refreshToken } : {},
      auth: false,
    });
  }

  logout(refreshToken?: string): Promise<void> {
    return this.request("POST", "/api/v1/auth/logout", {
      body: refreshToken ? { refreshToken } : {},
    });
  }

  requestPasswordReset(email: string): Promise<{ message: string }> {
    return this.request("POST", "/api/v1/auth/password-reset", { body: { email }, auth: false });
  }

  listProfiles(): Promise<{ data: ProfileDto[] }> {
    return this.request("GET", "/api/v1/profiles");
  }

  createProfile(input: ProfileWriteDto): Promise<{ data: ProfileDto }> {
    return this.request("POST", "/api/v1/profiles", { body: input });
  }

  updateProfile(id: string, patch: Partial<ProfileWriteDto>): Promise<{ data: ProfileDto }> {
    return this.request("PATCH", `/api/v1/profiles/${id}`, { body: patch });
  }

  deleteProfile(id: string): Promise<void> {
    return this.request("DELETE", `/api/v1/profiles/${id}`);
  }

  listDevices(): Promise<{ data: DeviceDto[] }> {
    return this.request("GET", "/api/v1/devices");
  }

  registerDevice(input: DeviceRegistrationDto): Promise<{ data: DeviceDto }> {
    return this.request("POST", "/api/v1/devices", { body: input });
  }

  revokeDevice(id: string): Promise<void> {
    return this.request("DELETE", `/api/v1/devices/${id}`);
  }

  getHomeExperience(params?: {
    platform?: "web" | "mobile" | "desktop" | "tv";
    profileId?: string;
  }): Promise<HomeExperienceDto> {
    return this.request("GET", "/api/v1/experience/home", {
      ...(params ? { query: params } : {}),
      auth: true,
    });
  }

  getExperiencePage(
    slug: string,
    params?: {
      platform?: "web" | "mobile" | "desktop" | "tv";
      profileId?: string;
    },
  ): Promise<HomeExperienceDto> {
    return this.request("GET", `/api/v1/experience/pages/${encodeURIComponent(slug)}`, {
      ...(params ? { query: params } : {}),
      auth: true,
    });
  }

  getExperienceBootstrap(params?: {
    platform?: "web" | "mobile" | "desktop" | "tv";
    pageSlug?: string;
    profileId?: string;
  }): Promise<ExperienceBootstrapDto> {
    return this.request("GET", "/api/v1/experience/bootstrap", {
      ...(params ? { query: params } : {}),
      auth: true,
    });
  }

  listContinueWatching(profileId: string, limit = 20): Promise<{ data: ContinueWatchingItemDto[] }> {
    return this.request("GET", "/api/v1/me/continue-watching", {
      query: { profileId, limit },
    });
  }

  listCatalogTitles(params?: {
    type?: string;
    genre?: string;
    maturity?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<TitleSummaryDto>> {
    return this.request("GET", "/api/v1/catalog/titles", {
      ...(params ? { query: params } : {}),
      auth: false,
    });
  }

  getCatalogTitle(slug: string, profileId?: string): Promise<{ data: TitleDetailDto }> {
    return this.request("GET", `/api/v1/catalog/titles/${encodeURIComponent(slug)}`, {
      query: { profileId },
      auth: false,
    });
  }

  searchCatalog(q: string, page = 1, limit = 20): Promise<PaginatedResponse<TitleSummaryDto>> {
    return this.request("GET", "/api/v1/catalog/search", {
      query: { q, page, limit },
      auth: false,
    });
  }

  authorizePlayback(input: {
    titleId: string;
    profileId: string;
    deviceId: string;
    preferredProtocol?: "hls" | "dash";
  }): Promise<PlaybackAuthorizationDto> {
    return this.request("POST", "/api/v1/playback/authorize", { body: input });
  }

  heartbeatPlayback(input: {
    sessionId: string;
    positionSeconds: number;
    durationSeconds: number;
  }): Promise<{ sessionId: string; expiresAt: string }> {
    return this.request("POST", "/api/v1/playback/heartbeat", { body: input });
  }

  stopPlayback(input: { sessionId: string; positionSeconds: number }): Promise<void> {
    return this.request("POST", "/api/v1/playback/stop", { body: input });
  }

  listPlans(currency?: string): Promise<{ data: PlanDto[] }> {
    return this.request("GET", "/api/v1/plans", { query: { currency }, auth: false });
  }

  createCheckoutSession(input: {
    planId?: string;
    titleId?: string;
    purchaseType: "subscription" | "tvod";
    successUrl: string;
    cancelUrl: string;
  }): Promise<CheckoutResponseDto> {
    return this.request("POST", "/api/v1/checkout/session", { body: input });
  }

  listMySubscriptions(): Promise<{ data: SubscriptionDto[] }> {
    return this.request("GET", "/api/v1/me/subscriptions");
  }

  listMyEntitlements(): Promise<{ data: EntitlementDto[] }> {
    return this.request("GET", "/api/v1/me/entitlements");
  }

  adminSearchUsers(params?: {
    email?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<AdminUserSummaryDto>> {
    return this.request("GET", "/api/v1/admin/users", params ? { query: params } : undefined);
  }

  adminListRoles(): Promise<{ data: RoleDto[] }> {
    return this.request("GET", "/api/v1/admin/rbac/roles");
  }

  adminCreateRole(input: {
    slug: string;
    description?: string;
    permissions: RolePermissionDto[];
  }): Promise<{ data: RoleDto }> {
    return this.request("POST", "/api/v1/admin/rbac/roles", { body: input });
  }

  adminUpdateRole(input: {
    slug: string;
    description?: string;
    permissions: RolePermissionDto[];
  }): Promise<{ data: RoleDto }> {
    return this.request("PATCH", "/api/v1/admin/rbac/roles", { body: input });
  }

  adminListAuditLogs(params?: {
    actorId?: string;
    action?: string;
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<AuditEventDto>> {
    return this.request("GET", "/api/v1/admin/audit-logs", params ? { query: params } : undefined);
  }

  adminListTitles(params?: {
    status?: string;
    type?: string | string[];
    parentTitleId?: string;
    seriesId?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<TitleDetailDto>> {
    if (!params) return this.request("GET", "/api/v1/admin/titles");
    const query: Record<string, string | number | undefined> = {
      status: params.status,
      parentTitleId: params.parentTitleId,
      seriesId: params.seriesId,
      page: params.page,
      limit: params.limit,
    };
    if (params.type !== undefined) {
      // Comma-separated keeps the client's scalar query contract while the
      // server accepts both forms (CR-032).
      query.type = Array.isArray(params.type) ? params.type.join(",") : params.type;
    }
    return this.request("GET", "/api/v1/admin/titles", { query });
  }

  adminGetTitle(id: string): Promise<{ data: TitleDetailDto }> {
    return this.request("GET", `/api/v1/admin/titles/${id}`);
  }

  adminGetTitleHierarchy(id: string): Promise<{ data: TitleHierarchyDto }> {
    return this.request("GET", `/api/v1/admin/titles/${id}/hierarchy`);
  }

  /** CR-040: consumer read of all published Live TV channel schedules. */
  getLiveTvSchedule(): Promise<{ data: LiveTvChannelScheduleDto[] }> {
    return this.request("GET", "/api/v1/live-tv/schedule");
  }

  /** CR-041: admin read of one Live TV channel's full programme schedule. */
  adminGetLiveTvSchedule(channelId: string): Promise<{ data: LiveTvChannelScheduleDto }> {
    return this.request("GET", "/api/v1/admin/live-tv/schedule", {
      query: { channelId },
    });
  }

  /** CR-041: admin atomic replace of one Live TV channel's programmes. */
  adminReplaceLiveTvSchedule(
    input: LiveTvScheduleReplaceRequestDto,
  ): Promise<{ data: LiveTvChannelScheduleDto }> {
    return this.request("PUT", "/api/v1/admin/live-tv/schedule", { body: input });
  }

  adminDeleteTitle(id: string): Promise<void> {
    return this.request("DELETE", `/api/v1/admin/titles/${id}`);
  }

  adminBulkDeleteTitles(input: {
    ids: string[];
  }): Promise<{ data: Array<{ id: string; status: "deleted" | "error"; error?: string }> }> {
    return this.request("POST", "/api/v1/admin/titles/bulk-delete", { body: input });
  }

  adminBulkTransitionTitles(input: {
    ids: string[];
    targetStatus: "review" | "approved" | "scheduled" | "published" | "draft";
    publishAt?: string;
  }): Promise<{
    data: Array<{
      id: string;
      status: "updated" | "error";
      error?: string;
      blockers?: string[];
    }>;
  }> {
    return this.request("POST", "/api/v1/admin/titles/bulk-transition", { body: input });
  }

  adminBulkUpsertTerritoryRights(input: {
    ids: string[];
    countryCodes: string[];
    accessType?: "svod" | "tvod" | "avod" | "free";
    validFrom?: string;
    validUntil?: string | null;
    isAllowed?: boolean;
  }): Promise<{
    data: Array<{ id: string; status: "updated" | "error"; countriesUpdated?: number; error?: string }>;
  }> {
    return this.request("POST", "/api/v1/admin/titles/bulk-territories", { body: input });
  }

  adminImportTitlesCsv(input: {
    rows: Array<{
      slug: string;
      type: string;
      parentTitleId?: string | null;
      parentSlug?: string;
      seasonNumber?: number;
      episodeNumber?: number;
      title: string;
      synopsis?: string | null;
      maturityRating: string;
      genres?: string[];
      castCrew?: CastCrewMemberDto[] | undefined;
      relatedTitleIds?: string[];
      streamUrl?: string | null | undefined;
      channelNumber?: string | null | undefined;
      // TMDb-aligned metadata (mirrors TitleMetadataDto) — the server
      // validates each row against TitleWriteSchema, so CSV columns and
      // provider imports share exactly one field set.
      year?: number | undefined;
      runtimeMinutes?: number | undefined;
      rating?: number | undefined;
      voteCount?: number | undefined;
      tmdbId?: string | undefined;
      imdbId?: string | undefined;
      tagline?: string | undefined;
      originalTitle?: string | undefined;
      originalLanguage?: string | undefined;
      releaseStatus?: string | undefined;
      releaseDate?: string | undefined;
      lastAirDate?: string | undefined;
      posterUrl?: string | undefined;
      backdropUrl?: string | undefined;
      homepage?: string | undefined;
      budget?: number | undefined;
      revenue?: number | undefined;
      popularity?: number | undefined;
      originCountries?: string[] | undefined;
      languages?: string[] | undefined;
      productionCompanies?: string[] | undefined;
      productionCountries?: string[] | undefined;
      spokenLanguages?: string[] | undefined;
      collectionName?: string | undefined;
      numberOfSeasons?: number | undefined;
      numberOfEpisodes?: number | undefined;
      inProduction?: boolean | undefined;
      networks?: string[] | undefined;
    }>;
  }): Promise<{
    data: Array<{ index: number; slug: string; status: "created" | "error"; titleId?: string; error?: string }>;
  }> {
    return this.request("POST", "/api/v1/admin/titles/import/csv", { body: input });
  }

  adminGetTitleSummary(): Promise<TitleSummaryCountsDto> {
    return this.request("GET", "/api/v1/admin/titles/summary");
  }

  adminSearchMetadataImport(
    input: MetadataImportSearchRequestDto,
  ): Promise<{ data: MetadataImportSearchResultDto[] }> {
    return this.request("POST", "/api/v1/admin/titles/import/search", { body: input });
  }

  adminImportMetadataTitle(
    input: MetadataImportRequestDto,
  ): Promise<{ data: MetadataImportTitleDetailDto }> {
    return this.request("POST", "/api/v1/admin/titles/import", { body: input });
  }

  adminBulkImportMetadataTitles(
    input: MetadataBulkImportRequestDto,
  ): Promise<{ data: MetadataBulkImportResultDto[] }> {
    return this.request("POST", "/api/v1/admin/titles/import/bulk", { body: input });
  }

  adminCreateTitle(input: {
    slug: string;
    type: string;
    parentTitleId?: string | null;
    title: string;
    synopsis?: string;
    maturityRating: string;
    genres?: string[];
    castCrew?: CastCrewMemberDto[];
    relatedTitleIds?: string[];
    streamUrl?: string | null;
    channelNumber?: string | null;
    /** TMDb-aligned descriptive metadata, sent as flat body fields
     *  (mirrors TitleMetadataDto; same field set as provider imports). */
    metadata?: TitleMetadataDto;
  }): Promise<{ data: TitleDetailDto }> {
    const { metadata, ...rest } = input;
    return this.request("POST", "/api/v1/admin/titles", { body: { ...rest, ...metadata } });
  }

  adminUpdateTitle(
    id: string,
    input: {
      slug: string;
      type: string;
      parentTitleId?: string | null;
      parentSlug?: string;
      seasonNumber?: number;
      episodeNumber?: number;
      title: string;
      synopsis?: string | null;
      maturityRating: string;
      genres?: string[];
      castCrew?: CastCrewMemberDto[];
      relatedTitleIds?: string[];
      streamUrl?: string | null;
      channelNumber?: string | null;
      /** TMDb-aligned descriptive metadata, sent as flat body fields
       *  (mirrors TitleMetadataDto; omitted fields keep stored values). */
      metadata?: TitleMetadataDto;
      version: number;
    },
  ): Promise<{ data: TitleDetailDto }> {
    const { metadata, ...rest } = input;
    return this.request("PATCH", `/api/v1/admin/titles/${id}`, { body: { ...rest, ...metadata } });
  }

  adminUpsertTerritoryRight(
    id: string,
    input: {
      countryCode: string;
      accessType: "svod" | "tvod" | "avod" | "free";
      validFrom?: string;
      validUntil?: string | null;
      isAllowed: boolean;
    },
  ): Promise<{ data: TerritoryRightDto }> {
    return this.request("POST", `/api/v1/admin/titles/${id}/territories`, { body: input });
  }

  adminCreateAssetUploadUrl(input: {
    titleId: string;
    kind: string;
    filename: string;
    contentType: string;
    byteSize: number;
    checksum: string;
  }): Promise<{ assetId: string; uploadUrl: string; storageKey: string }> {
    return this.request("POST", "/api/v1/admin/assets/upload-url", { body: input });
  }

  adminListMediaJobs(params?: {
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<MediaJobDto>> {
    return this.request("GET", "/api/v1/admin/jobs", params ? { query: params } : undefined);
  }

  adminRetryMediaJob(id: string): Promise<{ data: MediaJobDto }> {
    return this.request("POST", `/api/v1/admin/jobs/${id}/retry`);
  }

  adminTransitionTitle(
    id: string,
    input: { targetStatus: string; publishAt?: string },
  ): Promise<{ data: TitleDetailDto }> {
    return this.request("POST", `/api/v1/admin/titles/${id}/transition`, { body: input });
  }

  adminPreviewPlayback(
    id: string,
    preferredProtocol?: "hls" | "dash",
  ): Promise<{ streamUrl: string; expiresAt: string }> {
    return this.request("POST", `/api/v1/admin/titles/${id}/preview-playback`, {
      body: preferredProtocol ? { preferredProtocol } : {},
    });
  }

  adminListPersons(params?: {
    q?: string;
    status?: "draft" | "published";
    categoryId?: string;
    tagId?: string;
    sort?: "name" | "createdAt" | "updatedAt" | "status";
    order?: "asc" | "desc";
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<PersonDto>> {
    const query: Record<string, string | number | undefined> = {
      q: params?.q,
      status: params?.status,
      categoryId: params?.categoryId,
      tagId: params?.tagId,
      sort: params?.sort,
      order: params?.order,
      page: params?.page,
      limit: params?.limit,
    };
    return this.request("GET", "/api/v1/admin/persons", params ? { query } : undefined);
  }

  adminGetPerson(id: string): Promise<{ data: PersonDto }> {
    return this.request("GET", `/api/v1/admin/persons/${id}`);
  }

  adminCreatePerson(input: PersonWriteDto): Promise<{ data: PersonDto }> {
    return this.request("POST", "/api/v1/admin/persons", { body: input });
  }

  adminUpdatePerson(id: string, input: Partial<PersonWriteDto>): Promise<{ data: PersonDto }> {
    return this.request("PATCH", `/api/v1/admin/persons/${id}`, { body: input });
  }

  adminDeletePerson(id: string): Promise<void> {
    return this.request("DELETE", `/api/v1/admin/persons/${id}`);
  }

  adminBulkDeletePersons(ids: string[]): Promise<{ data: BulkDeleteResultDto[] }> {
    return this.request("POST", "/api/v1/admin/persons/bulk-delete", { body: { ids } });
  }

  adminListCategories(params?: { q?: string }): Promise<{ data: CategoryDto[] }> {
    return this.request(
      "GET",
      "/api/v1/admin/categories",
      params ? { query: { q: params.q } } : undefined,
    );
  }

  adminCreateCategory(input: CategoryWriteDto): Promise<{ data: CategoryDto }> {
    return this.request("POST", "/api/v1/admin/categories", { body: input });
  }

  adminUpdateCategory(id: string, input: Partial<CategoryWriteDto>): Promise<{ data: CategoryDto }> {
    return this.request("PATCH", `/api/v1/admin/categories/${id}`, { body: input });
  }

  adminDeleteCategory(id: string): Promise<void> {
    return this.request("DELETE", `/api/v1/admin/categories/${id}`);
  }

  adminBulkDeleteCategories(ids: string[]): Promise<{ data: BulkDeleteResultDto[] }> {
    return this.request("POST", "/api/v1/admin/categories/bulk-delete", { body: { ids } });
  }

  adminListTags(params?: { q?: string }): Promise<{ data: TagDto[] }> {
    return this.request(
      "GET",
      "/api/v1/admin/tags",
      params ? { query: { q: params.q } } : undefined,
    );
  }

  adminCreateTag(input: TagWriteDto): Promise<{ data: TagDto }> {
    return this.request("POST", "/api/v1/admin/tags", { body: input });
  }

  adminUpdateTag(id: string, input: Partial<TagWriteDto>): Promise<{ data: TagDto }> {
    return this.request("PATCH", `/api/v1/admin/tags/${id}`, { body: input });
  }

  adminDeleteTag(id: string): Promise<void> {
    return this.request("DELETE", `/api/v1/admin/tags/${id}`);
  }

  adminBulkDeleteTags(ids: string[]): Promise<{ data: BulkDeleteResultDto[] }> {
    return this.request("POST", "/api/v1/admin/tags/bulk-delete", { body: { ids } });
  }

  adminListGenres(params?: { q?: string }): Promise<{ data: GenreDto[] }> {
    return this.request(
      "GET",
      "/api/v1/admin/genres",
      params ? { query: { q: params.q } } : undefined,
    );
  }

  adminCreateGenre(input: GenreWriteDto): Promise<{ data: GenreDto }> {
    return this.request("POST", "/api/v1/admin/genres", { body: input });
  }

  adminUpdateGenre(id: string, input: Partial<GenreWriteDto>): Promise<{ data: GenreDto }> {
    return this.request("PATCH", `/api/v1/admin/genres/${id}`, { body: input });
  }

  adminDeleteGenre(id: string): Promise<void> {
    return this.request("DELETE", `/api/v1/admin/genres/${id}`);
  }

  adminBulkDeleteGenres(ids: string[]): Promise<{ data: BulkDeleteResultDto[] }> {
    return this.request("POST", "/api/v1/admin/genres/bulk-delete", { body: { ids } });
  }

  adminGetExperience(params?: {
    platform?: ExperiencePlatform;
    pageSlug?: string;
  }): Promise<HomeExperienceDto> {
    return this.request("GET", "/api/v1/admin/experience", params ? { query: params } : undefined);
  }

  adminUpdateExperience(input: {
    platform: ExperiencePlatform;
    pageSlug?: string;
    layoutJson: Record<string, unknown>;
    publish?: boolean;
  }): Promise<HomeExperienceDto> {
    return this.request("PUT", "/api/v1/admin/experience", { body: input });
  }

  adminListExperiencePages(
    platform?: ExperiencePlatform,
  ): Promise<{ data: ExperiencePageSummaryDto[] }> {
    return this.request(
      "GET",
      "/api/v1/admin/experience/pages",
      platform ? { query: { platform } } : undefined,
    );
  }

  adminCreateExperiencePage(input: CreateExperiencePageRequest): Promise<HomeExperienceDto> {
    return this.request("POST", "/api/v1/admin/experience/pages", { body: input });
  }

  adminDeleteExperiencePage(pageSlug: string, platform?: ExperiencePlatform): Promise<void> {
    return this.request(
      "DELETE",
      `/api/v1/admin/experience/pages/${encodeURIComponent(pageSlug)}`,
      platform ? { query: { platform } } : undefined,
    );
  }

  adminGetExperienceHistory(params?: {
    platform?: ExperiencePlatform;
    pageSlug?: string;
  }): Promise<{ data: ExperienceVersionSummaryDto[] }> {
    return this.request(
      "GET",
      "/api/v1/admin/experience/history",
      params ? { query: params } : undefined,
    );
  }

  adminRollbackExperience(versionId: string): Promise<HomeExperienceDto> {
    return this.request("POST", "/api/v1/admin/experience/rollback", { body: { versionId } });
  }

  adminGetExperienceNavigation(
    platform?: ExperiencePlatform,
  ): Promise<ExperienceNavigationEnvelopeDto> {
    return this.request(
      "GET",
      "/api/v1/admin/experience/navigation",
      platform ? { query: { platform } } : undefined,
    );
  }

  adminUpdateExperienceNavigation(input: {
    platform: ExperiencePlatform;
    items: ExperienceNavItemDto[];
    header?: ExperienceHeaderConfigDto;
    publish?: boolean;
  }): Promise<ExperienceNavigationEnvelopeDto> {
    return this.request("PUT", "/api/v1/admin/experience/navigation", { body: input });
  }

  adminExportExperienceLayouts(params?: {
    platform?: ExperiencePlatform;
    pageSlug?: string;
  }): Promise<ExperienceLayoutBundleDto> {
    const query: Record<string, string> = {};
    if (params?.platform) query.platform = params.platform;
    if (params?.pageSlug) query.pageSlug = params.pageSlug;
    return this.request(
      "GET",
      "/api/v1/admin/experience/export",
      Object.keys(query).length > 0 ? { query } : undefined,
    );
  }

  adminImportExperienceLayouts(input: {
    bundle: ExperienceLayoutBundleDto;
    mode?: "merge" | "replace";
    publish?: boolean;
  }): Promise<ExperienceLayoutImportResultDto> {
    return this.request("POST", "/api/v1/admin/experience/import", { body: input });
  }

  adminGetExperienceAppearance(
    platform?: ExperiencePlatform,
  ): Promise<ExperienceAppearanceEnvelopeDto> {
    return this.request(
      "GET",
      "/api/v1/admin/experience/appearance",
      platform ? { query: { platform } } : undefined,
    );
  }

  adminUpdateExperienceAppearance(input: {
    platform: ExperiencePlatform;
    theme: ExperienceThemePresetDto;
    popups: ExperiencePopupDto[];
    footer?: ExperienceFooterConfigDto;
    publish?: boolean;
  }): Promise<ExperienceAppearanceEnvelopeDto> {
    return this.request("PUT", "/api/v1/admin/experience/appearance", { body: input });
  }

  adminGetUserDetail(id: string): Promise<AdminUserDetailDto> {
    return this.request("GET", `/api/v1/admin/users/${id}`);
  }

  adminGetUserBilling(id: string): Promise<AdminUserBillingDto> {
    return this.request("GET", `/api/v1/admin/users/${id}/billing`);
  }

  adminGetCommerceSummary(): Promise<CommerceSummaryDto> {
    return this.request("GET", "/api/v1/admin/commerce/summary");
  }

  adminCreateRefund(input: {
    paymentTransactionId: string;
    amountMinor: number;
    reason: string;
  }): Promise<{ data: RefundDto }> {
    return this.request("POST", "/api/v1/admin/refunds", { body: input });
  }

  adminListProviders(): Promise<{ data: ProviderConfigDto[] }> {
    return this.request("GET", "/api/v1/admin/providers");
  }

  adminUpdateProvider(
    id: string,
    input: { adapterKey: string; config: Record<string, unknown>; isActive: boolean },
  ): Promise<ProviderConfigDto> {
    return this.request("PUT", `/api/v1/admin/providers/${id}`, { body: input });
  }

  adminListAdmins(): Promise<{ data: AdminOperatorSummaryDto[] }> {
    return this.request("GET", "/api/v1/admin/admins");
  }

  adminCreateAdmin(input: {
    email: string;
    password: string;
    roles: string[];
  }): Promise<{ data: AdminOperatorSummaryDto; oneTimeMfaSecret: string }> {
    return this.request("POST", "/api/v1/admin/admins", { body: input });
  }

  adminUpdateAdmin(
    id: string,
    input: { status?: "active" | "suspended"; roles?: string[] },
  ): Promise<{ data: AdminOperatorSummaryDto }> {
    return this.request("PATCH", `/api/v1/admin/admins/${id}`, { body: input });
  }

  adminResetAdminMfa(
    id: string,
  ): Promise<{ data: AdminOperatorSummaryDto; oneTimeMfaSecret: string }> {
    return this.request("POST", `/api/v1/admin/admins/${id}/reset-mfa`);
  }

  adminGetSecurityPolicy(): Promise<SecurityPolicyStatusDto> {
    return this.request("GET", "/api/v1/admin/security/policy");
  }

  adminUpdateSecurityPolicy(
    input: Omit<SecurityPolicyDto, "updatedAt">,
  ): Promise<SecurityPolicyStatusDto> {
    return this.request("PUT", "/api/v1/admin/security/policy", { body: input });
  }

  adminGetBusinessAnalytics(range: AnalyticsRange = "30d"): Promise<BusinessAnalyticsDto> {
    return this.request("GET", "/api/v1/admin/analytics/business", { query: { range } });
  }

  adminGetStreamingAnalytics(range: AnalyticsRange = "30d"): Promise<StreamingAnalyticsDto> {
    return this.request("GET", "/api/v1/admin/analytics/streaming", { query: { range } });
  }

  adminListTitleAssets(titleId: string): Promise<{ data: MediaAssetItemDto[] }> {
    return this.request("GET", `/api/v1/admin/titles/${titleId}/assets`);
  }

  adminListCollections(): Promise<{ data: ContentCollectionDto[] }> {
    return this.request("GET", "/api/v1/admin/collections");
  }

  adminCreateCollection(input: {
    slug: string;
    title: string;
    kind: string;
    sortOrder?: number;
    isActive?: boolean;
    titleIds?: string[];
  }): Promise<{ data: ContentCollectionDto }> {
    return this.request("POST", "/api/v1/admin/collections", { body: input });
  }

  adminUpdateCollection(
    id: string,
    input: {
      slug: string;
      title: string;
      kind: string;
      sortOrder?: number;
      isActive?: boolean;
      titleIds?: string[];
    },
  ): Promise<{ data: ContentCollectionDto }> {
    return this.request("PATCH", `/api/v1/admin/collections/${id}`, { body: input });
  }

  adminDeleteCollection(id: string): Promise<void> {
    return this.request("DELETE", `/api/v1/admin/collections/${id}`);
  }
}
