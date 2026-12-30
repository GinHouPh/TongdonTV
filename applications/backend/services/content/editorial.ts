export type EditorialStatus =
  | "draft"
  | "review"
  | "approved"
  | "scheduled"
  | "published"
  | "archived";

export interface PublishBlockerAsset {
  id: string;
  kind: string;
  processingStatus: string;
  /** Object-storage key for the asset, when available. */
  storageKey?: string | undefined;
}

export interface PublishBlockerTerritoryRight {
  countryCode: string;
  accessType: string;
  validFrom: Date;
  validUntil: Date | null;
  isAllowed: boolean;
}

export interface PublishBlockerInput {
  assets: readonly PublishBlockerAsset[];
  territoryRights: readonly PublishBlockerTerritoryRight[];
  now?: Date;
}

/**
 * Publish blockers that gate scheduled/published transitions.
 *
 * NOTE: `MISSING_READY_VIDEO_SOURCE` and `MISSING_PRIMARY_ARTWORK` were
 * removed as hard gates (titles may publish before source upload/artwork
 * exist) but remain in the union for backwards compatibility with stored
 * audit events and external consumers that reference the codes.
 */
export type PublishBlockerCode =
  | "MISSING_READY_VIDEO_SOURCE"
  | "MISSING_PRIMARY_ARTWORK"
  | "MISSING_TERRITORY_RIGHT";

const ALLOWED_TRANSITIONS: Record<EditorialStatus, ReadonlySet<EditorialStatus>> = {
  draft: new Set(["review", "archived"]),
  review: new Set(["draft", "approved", "scheduled", "published", "archived"]),
  approved: new Set(["draft", "review", "scheduled", "published", "archived"]),
  scheduled: new Set(["draft", "review", "published", "archived"]),
  published: new Set(["draft", "archived"]),
  archived: new Set(["draft"]),
};

/**
 * Checks whether an editorial transition is permitted under WF-001.
 * Draft titles cannot skip review/approval directly to published or scheduled.
 */
export function canTransitionEditorialStatus(
  from: EditorialStatus,
  to: EditorialStatus,
): boolean {
  if (from === to) {
    return false;
  }
  return ALLOWED_TRANSITIONS[from].has(to);
}

/**
 * Evaluates server-side publish blockers required before a title enters scheduled or published states.
 *
 * Ready video source and primary artwork are advisory only: titles may enter
 * scheduled/published without them (upload/artwork can be added later). The
 * territory-right gate remains the only hard publish blocker.
 */
export function evaluatePublishBlockers(input: PublishBlockerInput): PublishBlockerCode[] {
  const now = input.now ?? new Date();
  const blockers: PublishBlockerCode[] = [];

  // Source upload and primary artwork no longer gate publishing.
  void input.assets;

  const hasActiveRight = input.territoryRights.some((right) => {
    if (!right.isAllowed) return false;
    if (right.validFrom.getTime() > now.getTime()) return false;
    if (right.validUntil !== null && right.validUntil.getTime() <= now.getTime()) return false;
    return true;
  });
  if (!hasActiveRight) {
    blockers.push("MISSING_TERRITORY_RIGHT");
  }

  return blockers;
}

const MATURITY_RANK: Record<string, number> = {
  kids: 1,
  g: 1,
  "tv-y": 1,
  pg: 2,
  "tv-pg": 2,
  pg13: 3,
  "pg-13": 3,
  "13+": 3,
  "tv-14": 3,
  r: 4,
  "16+": 4,
  adult: 5,
  "18+": 5,
  nc17: 5,
  "tv-ma": 5,
};

export function maturityRank(rating: string): number {
  return MATURITY_RANK[rating.trim().toLowerCase()] ?? 5;
}

export interface ConsumerCatalogTitle {
  id: string;
  slug: string;
  type: string;
  title: string;
  synopsis: string | null;
  maturityRating: string;
  editorialStatus: EditorialStatus;
  publishAt: Date | null;
  allowedCountries: ReadonlySet<string>;
}

export interface PublicTitleSummary {
  id: string;
  slug: string;
  type: string;
  title: string;
  synopsis: string | null;
  maturityRating: string;
}

export interface ExperienceRailConfig {
  id: string;
  title: string;
  titleIds: readonly string[];
}

export interface FilterHomeExperienceInput {
  hero?: { titleId?: string | undefined; [key: string]: unknown } | null | undefined;
  rails: readonly ExperienceRailConfig[];
  titlesById: ReadonlyMap<string, ConsumerCatalogTitle>;
  countryCode: string;
  maxMaturityRating: string;
  now?: Date;
}

export interface FilteredHomeExperience {
  hero: Record<string, unknown> | null;
  rails: Array<{
    id: string;
    title: string;
    items: PublicTitleSummary[];
  }>;
}

export function isTitleVisibleToConsumer(
  title: ConsumerCatalogTitle,
  options: { countryCode: string; maxMaturityRating: string; now?: Date },
): boolean {
  const now = options.now ?? new Date();
  if (title.editorialStatus !== "published") {
    return false;
  }
  if (title.publishAt !== null && title.publishAt.getTime() > now.getTime()) {
    return false;
  }
  if (!title.allowedCountries.has(options.countryCode.toUpperCase())) {
    return false;
  }
  if (maturityRank(title.maturityRating) > maturityRank(options.maxMaturityRating)) {
    return false;
  }
  return true;
}

/**
 * Enforces DR-002 (Placement != Publication): filters placed hero & rail items
 * so unpublished, future-scheduled, geo-blocked, or maturity-exceeded titles are never leaked.
 */
export function filterHomeExperienceForConsumer(
  input: FilterHomeExperienceInput,
): FilteredHomeExperience {
  const now = input.now ?? new Date();
  const countryCode = input.countryCode.toUpperCase();

  let filteredHero: Record<string, unknown> | null = null;
  if (input.hero && typeof input.hero.titleId === "string") {
    const heroTitle = input.titlesById.get(input.hero.titleId);
    if (
      heroTitle &&
      isTitleVisibleToConsumer(heroTitle, {
        countryCode,
        maxMaturityRating: input.maxMaturityRating,
        now,
      })
    ) {
      filteredHero = {
        ...input.hero,
        titleId: heroTitle.id,
        slug: heroTitle.slug,
        title: heroTitle.title,
        synopsis: heroTitle.synopsis,
        maturityRating: heroTitle.maturityRating,
      };
    }
  } else if (input.hero && input.hero.titleId === undefined) {
    filteredHero = { ...input.hero };
  }

  const rails = input.rails.map((rail) => {
    const items: PublicTitleSummary[] = [];
    for (const id of rail.titleIds) {
      const candidate = input.titlesById.get(id);
      if (
        candidate &&
        isTitleVisibleToConsumer(candidate, {
          countryCode,
          maxMaturityRating: input.maxMaturityRating,
          now,
        })
      ) {
        items.push({
          id: candidate.id,
          slug: candidate.slug,
          type: candidate.type,
          title: candidate.title,
          synopsis: candidate.synopsis,
          maturityRating: candidate.maturityRating,
        });
      }
    }
    return {
      id: rail.id,
      title: rail.title,
      items,
    };
  });

  return {
    hero: filteredHero,
    rails,
  };
}
