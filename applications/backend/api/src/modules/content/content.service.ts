import {
  canTransitionEditorialStatus,
  evaluatePublishBlockers,
  filterHomeExperienceForConsumer,
  maturityRank,
  type EditorialStatus,
  type ExperienceRailConfig,
} from "@tongdontv/services/content";
import {
  hasRequiredRole,
  redactAuditMetadata,
  type AccessTokenClaims,
} from "@tongdontv/services/identity";
import { AppError } from "../../core/errors.js";
import type {
  CastCrewMember,
  ContentRepository,
  ContentTitleRecord,
} from "./content.repository.js";

const EDITOR_ROLES = ["content_editor", "reviewer_publisher", "super_admin"];
const PUBLISHER_ROLES = ["reviewer_publisher", "super_admin"];
const EXPERIENCE_ADMIN_ROLES = ["content_editor", "super_admin"];

function buildPagination(total: number, page: number, limit: number) {
  return {
    total,
    page,
    limit,
    pages: total === 0 ? 0 : Math.ceil(total / limit),
  };
}

function serializeTitleSummary(t: ContentTitleRecord) {
  return {
    id: t.id,
    slug: t.slug,
    type: t.type,
    parentTitleId: t.parentTitleId,
    title: t.title,
    synopsis: t.synopsis,
    maturityRating: t.maturityRating,
    genres: t.genres,
    castCrew: t.castCrew,
    relatedTitleIds: t.relatedTitleIds,
  };
}

function serializeTitleDetail(t: ContentTitleRecord) {
  return {
    ...serializeTitleSummary(t),
    editorialStatus: t.editorialStatus,
    publishAt: t.publishAt ? t.publishAt.toISOString() : null,
    version: t.version,
  };
}

function parseRailsFromLayout(layoutJson: Record<string, unknown>): {
  hero: Record<string, unknown> | null;
  rails: ExperienceRailConfig[];
  allTitleIds: string[];
} {
  const hero =
    layoutJson.hero && typeof layoutJson.hero === "object"
      ? (layoutJson.hero as Record<string, unknown>)
      : null;
  const rawRails = Array.isArray(layoutJson.rails) ? layoutJson.rails : [];
  const allTitleIds: string[] = [];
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

  return { hero, rails, allTitleIds };
}

export class ContentService {
  constructor(private readonly repository: ContentRepository) {}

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
      page: input.page,
      limit: input.limit,
    });
    return {
      data: res.items.map(serializeTitleDetail),
      pagination: buildPagination(res.total, input.page, input.limit),
    };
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

  async adminCreateTitle(input: {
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
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.title.create",
      targetType: "title",
      targetId: null,
      correlationId: input.correlationId,
    });

    try {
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
      });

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
      return serializeTitleDetail(created);
    } catch (err) {
      if (err instanceof Error && err.message === "DUPLICATE_SLUG") {
        throw new AppError(409, "ERR_CONFLICT", "Title slug already exists");
      }
      throw err;
    }
  }

  async adminUpdateTitle(input: {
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
    version: number;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, EDITOR_ROLES, {
      action: "cms.title.update",
      targetType: "title",
      targetId: input.id,
      correlationId: input.correlationId,
    });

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
      expectedVersion: input.version,
    });

    if (result.conflict) {
      throw new AppError(409, "ERR_CONFLICT", "Title version mismatch");
    }
    if (!result.title) {
      throw new AppError(404, "ERR_NOT_FOUND", "Title not found");
    }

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

    return serializeTitleDetail(result.title);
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

  async adminGetExperience(input: {
    claims: AccessTokenClaims;
    platform: string;
    correlationId: string;
  }) {
    await this.requireRole(input.claims, EXPERIENCE_ADMIN_ROLES, {
      action: "cms.experience.read",
      targetType: "experience_config",
      targetId: null,
      correlationId: input.correlationId,
    });

    const config = await this.repository.getExperienceConfig(input.platform, true);
    if (!config) {
      return { hero: null, rails: [] };
    }
    const { hero, rails, allTitleIds } = parseRailsFromLayout(config.layoutJson);
    const titlesMap = await this.repository.getTitlesWithCountriesByIds(allTitleIds);
    return {
      hero,
      rails: rails.map((r) => ({
        id: r.id,
        title: r.title,
        items: r.titleIds
          .map((id) => titlesMap.get(id))
          .filter((item): item is NonNullable<typeof item> => item !== undefined)
          .map((t) => ({
            id: t.id,
            slug: t.slug,
            type: t.type,
            title: t.title,
            synopsis: t.synopsis,
            maturityRating: t.maturityRating,
          })),
      })),
    };
  }

  async adminUpdateExperience(input: {
    claims: AccessTokenClaims;
    platform: string;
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
      metadataRedacted: redactAuditMetadata({ platform: saved.platform, status: saved.status }),
    });

    const { hero, rails } = parseRailsFromLayout(saved.layoutJson);
    return {
      hero,
      rails: rails.map((r) => ({ id: r.id, title: r.title, items: [] })),
    };
  }

  async getHomeExperience(input: {
    platform?: string | undefined;
    profileId?: string | undefined;
    claims?: AccessTokenClaims | undefined;
    countryCode: string;
  }) {
    let maxMaturityRating = "adult";
    if (input.profileId && input.claims) {
      const profile = await this.repository.getProfileForUser(input.profileId, input.claims.sub);
      if (profile) {
        maxMaturityRating = profile.isKids ? "pg" : profile.maturityRating;
      }
    }

    const config = await this.repository.getExperienceConfig(input.platform ?? "web", false);
    if (!config) {
      return { hero: null, rails: [] };
    }

    const { hero, rails, allTitleIds } = parseRailsFromLayout(config.layoutJson);
    const titlesById = await this.repository.getTitlesWithCountriesByIds(allTitleIds);

    return filterHomeExperienceForConsumer({
      hero,
      rails,
      titlesById,
      countryCode: input.countryCode,
      maxMaturityRating,
    });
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

    return {
      data: {
        ...serializeTitleSummary(title),
        editorialStatus: title.editorialStatus,
        publishAt: title.publishAt ? title.publishAt.toISOString() : null,
        territoryAvailable,
        assets,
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
