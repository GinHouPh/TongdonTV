import type {
  ContentCollectionDto,
  ExperienceCardStyle,
  ExperiencePlatform,
  ExperienceSectionDto,
  ExperienceSectionType,
  HomeExperienceDto,
  TitleDetailDto,
} from "@tongdontv/react-shared-models";

export const EXPERIENCE_PLATFORMS: readonly ExperiencePlatform[] = [
  "all",
  "web",
  "mobile",
  "desktop",
  "tv",
];

export const DEFAULT_PAGE_SLUGS: readonly string[] = [
  "home",
  "movies",
  "series",
  "kids",
  "live",
];

export const SECTION_TYPE_META: Record<
  ExperienceSectionType,
  { label: string; badge: string; defaultTitle: string }
> = {
  hero_banner: { label: "Hero Banner", badge: "Hero", defaultTitle: "Spotlight Banner" },
  hero_carousel: { label: "Hero Carousel", badge: "Carousel", defaultTitle: "Featured Carousel" },
  collection_rail: { label: "Collection Rail", badge: "Rail", defaultTitle: "Featured Rail" },
  continue_watching: { label: "Continue Watching", badge: "Personalized", defaultTitle: "Continue Watching" },
  promo_banner: { label: "Promo Banner", badge: "Promo", defaultTitle: "Promotional Strip" },
  category_filter_bar: { label: "Category Filter Bar", badge: "Filter", defaultTitle: "Browse Categories" },
  collection_grid: { label: "Collection Grid", badge: "Grid", defaultTitle: "Catalog Grid" },
};

export const CARD_STYLE_LABELS: Record<ExperienceCardStyle, string> = {
  portrait: "2:3 Portrait Poster",
  landscape_16_9: "16:9 Landscape",
  top_10_ranked: "Top 10 Ranked",
};

export function asPlatformTarget(value: string): ExperiencePlatform {
  if (value === "all" || value === "web" || value === "mobile" || value === "desktop" || value === "tv") {
    return value;
  }
  return "web";
}

export function sanitizePageSlug(value: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned.slice(0, 80) || "home";
}

export function createSectionDraft(type: ExperienceSectionType): ExperienceSectionDto {
  const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id: `sec-${suffix}`,
    type,
    title: SECTION_TYPE_META[type].defaultTitle,
    cardStyle: type === "collection_grid" ? "portrait" : "landscape_16_9",
    collectionId: null,
    titleIds: [],
    ...(type === "promo_banner" || type === "hero_banner"
      ? { headline: "Featured Premiere", subheadline: "Included with your plan", ctaLabel: "Explore", ctaHref: "/browse" }
      : {}),
    items: [],
  };
}

export function deriveInitialSections(exp: HomeExperienceDto): ExperienceSectionDto[] {
  if (exp.sections && exp.sections.length > 0) {
    return exp.sections.map((s) => ({
      ...s,
      titleIds: s.titleIds && s.titleIds.length > 0 ? s.titleIds : s.items.map((item) => item.id),
    }));
  }
  if (exp.rails.length > 0) {
    return exp.rails.map((rail) => ({
      id: rail.id,
      type: "collection_rail",
      title: rail.title,
      cardStyle: "landscape_16_9",
      collectionId: null,
      titleIds: rail.items.map((item) => item.id),
      items: rail.items,
    }));
  }
  return [];
}

export function buildExperienceLayoutPayload(params: {
  heroTitleId: string;
  sections: readonly ExperienceSectionDto[];
  fallbackRailTitle: string;
  fallbackTitleIdsCsv: string;
}): Record<string, unknown> {
  const csvIds = params.fallbackTitleIdsCsv
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const normalizedSections =
    params.sections.length > 0
      ? params.sections.map((s) => ({
          id: s.id,
          type: s.type,
          title: s.title.trim() || SECTION_TYPE_META[s.type].defaultTitle,
          ...(s.cardStyle ? { cardStyle: s.cardStyle } : {}),
          ...(s.collectionId ? { collectionId: s.collectionId } : {}),
          ...(s.titleIds && s.titleIds.length > 0 ? { titleIds: s.titleIds } : {}),
          ...(s.headline ? { headline: s.headline } : {}),
          ...(s.subheadline ? { subheadline: s.subheadline } : {}),
          ...(s.ctaLabel ? { ctaLabel: s.ctaLabel } : {}),
          ...(s.ctaHref ? { ctaHref: s.ctaHref } : {}),
          ...(s.artworkUrl ? { artworkUrl: s.artworkUrl } : {}),
        }))
      : [
          {
            id: "11111111-1111-4111-8111-111111111111",
            type: "collection_rail" as const,
            title: params.fallbackRailTitle.trim() || "Featured",
            cardStyle: "landscape_16_9" as const,
            titleIds: csvIds,
          },
        ];

  const primaryHeroId = params.heroTitleId.trim() || csvIds[0] || "";
  const railsProjection =
    normalizedSections
      .filter((s) => s.type === "collection_rail" || s.type === "collection_grid")
      .map((s, idx) => ({
        id: /^[0-9a-f-]{36}$/i.test(s.id) ? s.id : `11111111-1111-4111-8111-${String(idx + 1).padStart(12, "0")}`,
        title: s.title,
        titleIds: "titleIds" in s && Array.isArray(s.titleIds) ? s.titleIds : csvIds,
      }));

  return {
    hero: primaryHeroId ? { titleId: primaryHeroId } : null,
    sections: normalizedSections,
    rails:
      railsProjection.length > 0
        ? railsProjection
        : [
            {
              id: "11111111-1111-4111-8111-111111111111",
              title: params.fallbackRailTitle.trim() || "Featured",
              titleIds: csvIds,
            },
          ],
  };
}

export function resolvePreviewItemsForSection(
  section: ExperienceSectionDto,
  titlesById: ReadonlyMap<string, TitleDetailDto>,
  collectionsById: ReadonlyMap<string, ContentCollectionDto>,
): Array<{ id: string; title: string; maturityRating: string; isUnpublished: boolean }> {
  const col = section.collectionId ? collectionsById.get(section.collectionId) : undefined;
  const candidateIds = col
    ? col.titleIds
    : section.titleIds && section.titleIds.length > 0
      ? section.titleIds
      : section.items.map((item) => item.id);

  if (candidateIds.length === 0 && section.items.length > 0) {
    return section.items.map((item) => {
      const cat = titlesById.get(item.id);
      return {
        id: item.id,
        title: item.title,
        maturityRating: item.maturityRating,
        isUnpublished: Boolean(cat && cat.editorialStatus && cat.editorialStatus !== "published"),
      };
    });
  }

  return candidateIds.map((id) => {
    const cat = titlesById.get(id);
    if (cat) {
      return {
        id: cat.id,
        title: cat.title,
        maturityRating: cat.maturityRating,
        isUnpublished: Boolean(cat.editorialStatus && cat.editorialStatus !== "published"),
      };
    }
    const existing = section.items.find((item) => item.id === id);
    return {
      id,
      title: existing?.title ?? id.slice(0, 8),
      maturityRating: existing?.maturityRating ?? "pg13",
      isUnpublished: false,
    };
  });
}
