import type { FastifyReply, FastifyRequest } from "fastify";
import type { z } from "zod";
import type { AccessTokenClaims } from "@tongdontv/services/identity";
import { AppError } from "../../core/errors.js";
import {
  AdminExperiencePagesQuerySchema,
  AdminExperiencePlatformQuerySchema,
  AdminExperienceQuerySchema,
  AdminLiveTvScheduleQuerySchema,
  AdminTitlesQuerySchema,
  BulkDeleteTitlesSchema,
  BulkTerritoryRightsSchema,
  BulkTransitionTitlesSchema,
  CsvImportTitlesSchema,
  BootstrapQuerySchema,
  CatalogQuerySchema,
  CollectionWriteSchema,
  ExperienceAppearanceUpdateSchema,
  ExperienceLayoutExportQuerySchema,
  ExperienceLayoutImportSchema,
  ExperienceNavigationUpdateSchema,
  ExperiencePageCreateSchema,
  ExperiencePageDeleteQuerySchema,
  ExperienceRollbackSchema,
  ExperienceUpdateSchema,
  HomeQuerySchema,
  LiveTvScheduleQuerySchema,
  LiveTvScheduleReplaceSchema,
  MetadataBulkImportSchema,
  MetadataImportSchema,
  MetadataImportSearchSchema,
  SearchQuerySchema,
  SlugParamSchema,
  TerritoryRightUpsertSchema,
  TitleDetailQuerySchema,
  TitleTransitionSchema,
  TitleUpdateSchema,
  TitleWriteSchema,
  UuidParamSchema,
} from "./content.schema.js";
import type { ContentService } from "./content.service.js";

const BODY_METADATA_KEYS = [
  "seasonNumber", "episodeNumber",
  "year", "releaseDate", "lastAirDate", "runtimeMinutes", "rating", "voteCount",
  "tmdbId", "imdbId", "tagline", "originalTitle", "originalLanguage",
  "releaseStatus", "posterUrl", "backdropUrl", "homepage", "budget", "revenue",
  "popularity", "originCountries", "languages", "productionCompanies",
  "productionCountries", "spokenLanguages", "collectionName",
  "numberOfSeasons", "numberOfEpisodes", "inProduction", "networks",
  "author", "excerpt", "thumbnailUrl", "seoDescription", "trailerUrl",
  "viewCount", "notificationEnabled", "upcoming", "adsEnabled", "censorRating",
  "tagIds", "categoryId", "collectionIds", "relatedProductIds", "assetSourceMode", "videoSources",
  "audioSources", "subtitleSources", "artworkSources",
] as const;

/** Forwards only the defined TMDb-aligned metadata fields from a parsed body. */
function pickBodyMetadata(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of BODY_METADATA_KEYS) {
    if (body[key] !== undefined) out[key] = body[key];
  }
  return out;
}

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

export class ContentController {
  constructor(
    private readonly getService: () => ContentService,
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

  private tryAuthenticate(request: FastifyRequest): AccessTokenClaims | undefined {
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return undefined;
    }
    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) return undefined;
    try {
      return this.verifyToken(token);
    } catch {
      return undefined;
    }
  }

  adminListTitles = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(AdminTitlesQuerySchema, request.query ?? {});
    const result = await this.getService().adminListTitles({
      claims,
      status: query.status,
      types: query.type,
      parentTitleId: query.parentTitleId,
      seriesId: query.seriesId,
      page: query.page,
      limit: query.limit,
      correlationId: request.id,
    });
    return reply.status(200).send(result);
  };

  adminSearchMetadataImport = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(MetadataImportSearchSchema, request.body);
    const result = await this.getService().adminSearchMetadataImport({
      claims,
      source: body.source,
      query: body.query,
      year: body.year,
      mediaType: body.mediaType,
      correlationId: request.id,
    });
    return reply.status(200).send(result);
  };

  adminImportMetadataTitle = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(MetadataImportSchema, request.body);
    const created = await this.getService().adminImportMetadataTitle({
      claims,
      source: body.source,
      externalId: body.externalId,
      mediaType: body.mediaType,
      includeSeasonsAndEpisodes: body.includeSeasonsAndEpisodes,
      correlationId: request.id,
    });
    return reply.status(201).send({ data: created });
  };

  adminBulkImportMetadataTitles = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(MetadataBulkImportSchema, request.body);
    const result = await this.getService().adminBulkImportMetadataTitles({
      claims,
      source: body.source,
      items: body.items,
      correlationId: request.id,
    });
    return reply.status(200).send(result);
  };

  adminDeleteTitle = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    await this.getService().adminDeleteTitle({
      claims,
      id,
      correlationId: request.id,
    });
    return reply.status(204).send();
  };

  adminBulkDeleteTitles = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(BulkDeleteTitlesSchema, request.body);
    const result = await this.getService().adminBulkDeleteTitles({
      claims,
      ids: body.ids,
      correlationId: request.id,
    });
    return reply.status(200).send(result);
  };

  adminBulkTransitionTitles = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(BulkTransitionTitlesSchema, request.body);
    const result = await this.getService().bulkTransitionTitles({
      claims,
      ids: body.ids,
      targetStatus: body.targetStatus,
      publishAt: body.publishAt,
      correlationId: request.id,
    });
    return reply.status(200).send(result);
  };

  adminBulkUpsertTerritoryRights = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(BulkTerritoryRightsSchema, request.body);
    const result = await this.getService().bulkUpsertTerritoryRights({
      claims,
      ids: body.ids,
      countryCodes: body.countryCodes,
      accessType: body.accessType,
      validFrom: body.validFrom,
      validUntil: body.validUntil,
      isAllowed: body.isAllowed,
      correlationId: request.id,
    });
    return reply.status(200).send(result);
  };

  adminImportTitlesCsv = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(CsvImportTitlesSchema, request.body);
    const result = await this.getService().adminImportTitlesCsv({
      claims,
      rows: body.rows,
      correlationId: request.id,
    });
    return reply.status(200).send(result);
  };

  adminGetTitle = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const title = await this.getService().adminGetTitle({
      claims,
      id,
      correlationId: request.id,
    });
    return reply.status(200).send({ data: title });
  };

  adminGetTitleHierarchy = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const hierarchy = await this.getService().adminGetTitleHierarchy({
      claims,
      id,
      correlationId: request.id,
    });
    return reply.status(200).send({ data: hierarchy });
  };

  adminGetTitleSummary = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const summary = await this.getService().adminGetTitleSummary({
      claims,
      correlationId: request.id,
    });
    return reply.status(200).send(summary);
  };

  adminCreateTitle = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(TitleWriteSchema, request.body);
    const created = await this.getService().adminCreateTitle({
      claims,
      slug: body.slug,
      type: body.type,
      parentTitleId: body.parentTitleId,
      title: body.title,
      synopsis: body.synopsis,
      maturityRating: body.maturityRating,
      genres: body.genres,
      castCrew: body.castCrew,
      relatedTitleIds: body.relatedTitleIds,
      streamUrl: body.streamUrl,
      channelNumber: body.channelNumber,
      ...pickBodyMetadata(body),
      correlationId: request.id,
    });
    return reply.status(201).send({ data: created });
  };

  adminUpdateTitle = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const body = parseWithSchema(TitleUpdateSchema, request.body);
    const updated = await this.getService().adminUpdateTitle({
      claims,
      id,
      slug: body.slug,
      type: body.type,
      parentTitleId: body.parentTitleId,
      title: body.title,
      synopsis: body.synopsis,
      maturityRating: body.maturityRating,
      genres: body.genres,
      castCrew: body.castCrew,
      relatedTitleIds: body.relatedTitleIds,
      streamUrl: body.streamUrl,
      channelNumber: body.channelNumber,
      ...pickBodyMetadata(body),
      version: body.version,
      correlationId: request.id,
    });
    return reply.status(200).send({ data: updated });
  };

  transitionTitle = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const body = parseWithSchema(TitleTransitionSchema, request.body);
    const updated = await this.getService().transitionTitle({
      claims,
      id,
      targetStatus: body.targetStatus,
      publishAt: body.publishAt,
      correlationId: request.id,
    });
    return reply.status(200).send({ data: updated });
  };

  upsertTerritoryRight = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const body = parseWithSchema(TerritoryRightUpsertSchema, request.body);
    const saved = await this.getService().upsertTerritoryRight({
      claims,
      titleId: id,
      countryCode: body.countryCode,
      accessType: body.accessType,
      validFrom: body.validFrom,
      validUntil: body.validUntil,
      isAllowed: body.isAllowed,
      correlationId: request.id,
    });
    return reply.status(200).send({ data: saved });
  };

  adminGetExperience = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(AdminExperienceQuerySchema, request.query ?? {});
    const exp = await this.getService().adminGetExperience({
      claims,
      platform: query.platform,
      pageSlug: query.pageSlug,
      correlationId: request.id,
    });
    return reply.status(200).send(exp);
  };

  adminUpdateExperience = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(ExperienceUpdateSchema, request.body);
    const exp = await this.getService().adminUpdateExperience({
      claims,
      platform: body.platform,
      pageSlug: body.pageSlug,
      layoutJson: body.layoutJson,
      publish: body.publish,
      correlationId: request.id,
    });
    return reply.status(200).send(exp);
  };

  adminListExperiencePages = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(AdminExperiencePagesQuerySchema, request.query ?? {});
    const res = await this.getService().adminListExperiencePages({
      claims,
      platform: query.platform,
      correlationId: request.id,
    });
    return reply.status(200).send(res);
  };

  adminCreateExperiencePage = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(ExperiencePageCreateSchema, request.body);
    const exp = await this.getService().adminCreateExperiencePage({
      claims,
      pageName: body.pageName,
      pageSlug: body.pageSlug,
      description: body.description,
      thumbnailUrl: body.thumbnailUrl,
      seoTitle: body.seoTitle,
      platform: body.platform,
      starterWidgetType: body.starterWidgetType,
      publish: body.publish,
      correlationId: request.id,
    });
    return reply.status(201).send(exp);
  };

  adminDeleteExperiencePage = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { slug } = parseWithSchema(SlugParamSchema, request.params);
    const query = parseWithSchema(ExperiencePageDeleteQuerySchema, request.query ?? {});
    await this.getService().adminDeleteExperiencePage({
      claims,
      pageSlug: slug,
      platform: query.platform,
      correlationId: request.id,
    });
    return reply.status(204).send();
  };

  adminGetExperienceHistory = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(AdminExperienceQuerySchema, request.query ?? {});
    const res = await this.getService().adminGetExperienceHistory({
      claims,
      platform: query.platform,
      pageSlug: query.pageSlug,
      correlationId: request.id,
    });
    return reply.status(200).send(res);
  };

  adminRollbackExperience = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(ExperienceRollbackSchema, request.body);
    const exp = await this.getService().adminRollbackExperience({
      claims,
      versionId: body.versionId,
      correlationId: request.id,
    });
    return reply.status(200).send(exp);
  };

  adminGetExperienceNavigation = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(AdminExperiencePlatformQuerySchema, request.query ?? {});
    const res = await this.getService().adminGetExperienceNavigation({
      claims,
      platform: query.platform,
      correlationId: request.id,
    });
    return reply.status(200).send(res);
  };

  adminUpdateExperienceNavigation = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(ExperienceNavigationUpdateSchema, request.body);
    const res = await this.getService().adminUpdateExperienceNavigation({
      claims,
      platform: body.platform,
      items: body.items,
      header: body.header,
      publish: body.publish,
      correlationId: request.id,
    });
    return reply.status(200).send(res);
  };

  adminExportExperienceLayouts = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(ExperienceLayoutExportQuerySchema, request.query ?? {});
    const res = await this.getService().adminExportExperienceLayouts({
      claims,
      platform: query.platform,
      pageSlug: query.pageSlug,
      correlationId: request.id,
    });
    return reply.status(200).send(res);
  };

  adminImportExperienceLayouts = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(ExperienceLayoutImportSchema, request.body);
    const res = await this.getService().adminImportExperienceLayouts({
      claims,
      bundle: body.bundle,
      mode: body.mode,
      publish: body.publish,
      correlationId: request.id,
    });
    return reply.status(200).send(res);
  };

  adminGetExperienceAppearance = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(AdminExperiencePlatformQuerySchema, request.query ?? {});
    const res = await this.getService().adminGetExperienceAppearance({
      claims,
      platform: query.platform,
      correlationId: request.id,
    });
    return reply.status(200).send(res);
  };

  adminUpdateExperienceAppearance = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(ExperienceAppearanceUpdateSchema, request.body);
    const res = await this.getService().adminUpdateExperienceAppearance({
      claims,
      platform: body.platform,
      theme: body.theme,
      popups: body.popups,
      footer: body.footer,
      publish: body.publish,
      correlationId: request.id,
    });
    return reply.status(200).send(res);
  };

  adminListCollections = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const data = await this.getService().adminListCollections({
      claims,
      correlationId: request.id,
    });
    return reply.status(200).send({ data });
  };

  adminCreateCollection = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(CollectionWriteSchema, request.body);
    const data = await this.getService().adminCreateCollection({
      claims,
      slug: body.slug,
      title: body.title,
      kind: body.kind,
      sortOrder: body.sortOrder,
      isActive: body.isActive,
      titleIds: body.titleIds,
      correlationId: request.id,
    });
    return reply.status(201).send({ data });
  };

  adminUpdateCollection = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const body = parseWithSchema(CollectionWriteSchema, request.body);
    const data = await this.getService().adminUpdateCollection({
      claims,
      id,
      slug: body.slug,
      title: body.title,
      kind: body.kind,
      sortOrder: body.sortOrder,
      isActive: body.isActive,
      titleIds: body.titleIds,
      correlationId: request.id,
    });
    return reply.status(200).send({ data });
  };

  adminDeleteCollection = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    await this.getService().adminDeleteCollection({
      claims,
      id,
      correlationId: request.id,
    });
    return reply.status(204).send();
  };

  getHomeExperience = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.tryAuthenticate(request);
    const query = parseWithSchema(HomeQuerySchema, request.query ?? {});
    const exp = await this.getService().getHomeExperience({
      platform: query.platform,
      profileId: query.profileId,
      claims,
      countryCode: resolveCountryCode(request),
    });
    return reply.status(200).send(exp);
  };

  getExperiencePage = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.tryAuthenticate(request);
    const { slug } = parseWithSchema(SlugParamSchema, request.params);
    const query = parseWithSchema(HomeQuerySchema, request.query ?? {});
    const exp = await this.getService().getExperiencePage({
      pageSlug: slug,
      platform: query.platform,
      profileId: query.profileId,
      claims,
      countryCode: resolveCountryCode(request),
    });
    return reply.status(200).send(exp);
  };

  getExperienceBootstrap = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.tryAuthenticate(request);
    const query = parseWithSchema(BootstrapQuerySchema, request.query ?? {});
    const boot = await this.getService().getExperienceBootstrap({
      platform: query.platform,
      pageSlug: query.pageSlug,
      profileId: query.profileId,
      claims,
      countryCode: resolveCountryCode(request),
    });
    return reply.status(200).send(boot);
  };

  listCatalogTitles = async (request: FastifyRequest, reply: FastifyReply) => {
    const query = parseWithSchema(CatalogQuerySchema, request.query ?? {});
    const res = await this.getService().listCatalogTitles({
      countryCode: resolveCountryCode(request),
      type: query.type,
      maturity: query.maturity,
      page: query.page,
      limit: query.limit,
    });
    return reply.status(200).send(res);
  };

  searchCatalog = async (request: FastifyRequest, reply: FastifyReply) => {
    const query = parseWithSchema(SearchQuerySchema, request.query ?? {});
    const res = await this.getService().searchCatalog({
      countryCode: resolveCountryCode(request),
      q: query.q,
      page: query.page,
      limit: query.limit,
    });
    return reply.status(200).send(res);
  };

  getCatalogTitle = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.tryAuthenticate(request);
    const { slug } = parseWithSchema(SlugParamSchema, request.params);
    const query = parseWithSchema(TitleDetailQuerySchema, request.query ?? {});
    const res = await this.getService().getCatalogTitle({
      slug,
      countryCode: resolveCountryCode(request),
      profileId: query.profileId,
      claims,
    });
    return reply.status(200).send(res);
  };

  getLiveTvSchedule = async (request: FastifyRequest, reply: FastifyReply) => {
    const query = parseWithSchema(LiveTvScheduleQuerySchema, request.query ?? {});
    const res = await this.getService().getLiveTvSchedule({
      countryCode: resolveCountryCode(request),
      from: query.from,
      to: query.to,
      channelSlug: query.channel,
    });
    return reply.status(200).send(res);
  };

  adminGetLiveTvSchedule = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(AdminLiveTvScheduleQuerySchema, request.query ?? {});
    const res = await this.getService().adminGetLiveTvSchedule({
      claims,
      channelId: query.channelId,
      correlationId: request.id,
    });
    return reply.status(200).send(res);
  };

  adminReplaceLiveTvSchedule = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(LiveTvScheduleReplaceSchema, request.body);
    const res = await this.getService().adminReplaceLiveTvSchedule({
      claims,
      channelId: body.channelId,
      programmes: body.programmes,
      correlationId: request.id,
    });
    return reply.status(200).send(res);
  };
}
