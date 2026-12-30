import type {
  ContentCollectionDto,
  CreateExperiencePageRequest,
  ExperienceCardStyle,
  ExperienceFooterConfigDto,
  ExperienceHeaderConfigDto,
  ExperiencePageMetaDto,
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

export const CORE_PAGE_TABS: ReadonlyArray<{ slug: string; label: string }> = [
  { slug: "home", label: "Mix" },
  { slug: "movies", label: "Movies" },
  { slug: "tv-shows", label: "TV Shows" },
  { slug: "videos", label: "Videos" },
  { slug: "live-tv", label: "Live TV" },
];

export const DEFAULT_STARTER_PAGES: readonly CreateExperiencePageRequest[] = [
  {
    pageName: "Mix",
    pageSlug: "home",
    description: "Primary multi-format OTT storefront combining movies, series & live picks.",
    platform: "all",
    starterWidgetType: "main_banner",
    publish: true,
  },
  {
    pageName: "Movies",
    pageSlug: "movies",
    description: "Feature films showcase with Top 10 and genre rails.",
    platform: "all",
    starterWidgetType: "main_card_slider",
    publish: true,
  },
  {
    pageName: "TV Shows",
    pageSlug: "tv-shows",
    description: "Episodic series, season tabs, and binge rails.",
    platform: "all",
    starterWidgetType: "vertical_thumbnail_banner",
    publish: true,
  },
  {
    pageName: "Videos",
    pageSlug: "videos",
    description: "Short-form clips, behind-the-scenes features, and trailers.",
    platform: "all",
    starterWidgetType: "simple_banner",
    publish: true,
  },
  {
    pageName: "Live TV",
    pageSlug: "live-tv",
    description: "Live channels, scheduled premieres, and broadcast cards.",
    platform: "all",
    starterWidgetType: "live_tv_guide",
    publish: true,
  },
];

export const DEFAULT_PAGE_SLUGS: readonly string[] = CORE_PAGE_TABS.map((p) => p.slug);

export type WidgetCategory = "Heroes & Banners" | "Media Rows & Filters" | "TV Shows & Resume";

export interface WidgetToolboxItem {
  type: ExperienceSectionType;
  category: WidgetCategory;
  label: string;
  badge: string;
  defaultTitle: string;
  description: string;
}

export const WIDGET_TOOLBOX: readonly WidgetToolboxItem[] = [
  {
    type: "main_banner",
    category: "Heroes & Banners",
    label: "Main Hero Banner",
    badge: "Hero",
    defaultTitle: "Featured Hero Banner",
    description: "Primary spotlight hero for Mix, Movies, TV Shows, Videos or Live TV.",
  },
  {
    type: "main_card_slider",
    category: "Heroes & Banners",
    label: "Main Card Slider",
    badge: "Hero Slider",
    defaultTitle: "Main Card Slider",
    description: "Interactive multi-slide hero & showcase carousel.",
  },
  {
    type: "vertical_thumbnail_banner",
    category: "Heroes & Banners",
    label: "Vertical Thumbnail Banner",
    badge: "Vert Hero",
    defaultTitle: "Vertical Thumbnail Spotlight",
    description: "Backdrop banner paired with a vertical switcher rail.",
  },
  {
    type: "simple_banner",
    category: "Heroes & Banners",
    label: "Simple Banner",
    badge: "Banner",
    defaultTitle: "Promotional Banner",
    description: "Clean single-call-to-action promo or announcement banner.",
  },
  {
    type: "collection_rail",
    category: "Media Rows & Filters",
    label: "Collection Card Rail",
    badge: "Card Rail",
    defaultTitle: "Trending Movies",
    description: "Horizontal row bound to curated titles, collections, or tags.",
  },
  {
    type: "top_ten_slider",
    category: "Media Rows & Filters",
    label: "Top 10 Ranked Slider",
    badge: "Top 10",
    defaultTitle: "Top 10 IMDB Movies",
    description: "Ranked 1–10 numbered chart row (movies or shows).",
  },
  {
    type: "collection_grid",
    category: "Media Rows & Filters",
    label: "Collection Grid",
    badge: "Grid",
    defaultTitle: "Explore Catalog Grid",
    description: "Responsive multi-column catalog showcase grid.",
  },
  {
    type: "genre_tag_widget",
    category: "Media Rows & Filters",
    label: "Genre & Tag Filter Widget",
    badge: "Genre / Tag",
    defaultTitle: "Browse by Genre & Tag",
    description: "Filterable genre/tag row (e.g. Top War Movies, Bollywood Hits 1995).",
  },
  {
    type: "live_tv_guide",
    category: "Media Rows & Filters",
    label: "Live TV Guide",
    badge: "Live TV",
    defaultTitle: "Live TV Guide",
    description: "Dedicated Live TV hero, tabs and EPG guide with channel bindings.",
  },
  {
    type: "persons_card_rail",
    category: "Media Rows & Filters",
    label: "Persons / Cast & Crew Rail",
    badge: "Persons",
    defaultTitle: "Featured Stars & Directors",
    description: "Actor, director, and creator portrait cards.",
  },
  {
    type: "tvshow_season",
    category: "TV Shows & Resume",
    label: "TV Show Season Selector",
    badge: "Season",
    defaultTitle: "Seasons & Episodes",
    description: "Featured show spotlight, season tabs, and horizontal episode strip for TV series.",
  },
  {
    type: "tvshow_tab",
    category: "TV Shows & Resume",
    label: "TV Show Tabbed Details",
    badge: "TV Tabs",
    defaultTitle: "Series Hub (Episodes / Cast / Related)",
    description: "Tabbed showcase switching between Episodes, Cast, and Related.",
  },
  {
    type: "continue_watching",
    category: "TV Shows & Resume",
    label: "Continue Watching (Auto)",
    badge: "Auto Resume",
    defaultTitle: "Continue Watching",
    description: "Automatically shown for returning signed-in viewers across apps.",
  },
];

export const HERO_WIDGET_TYPES: ReadonlySet<ExperienceSectionType> = new Set([
  "main_banner",
  "main_card_slider",
  "vertical_thumbnail_banner",
  "simple_banner",
  "hero_banner",
  "hero_carousel",
]);

export const VIEW_ALL_WIDGET_TYPES: ReadonlySet<ExperienceSectionType> = new Set([
  "main_card_slider",
  "hero_carousel",
  "top_ten_slider",
  "collection_rail",
  "collection_grid",
  "continue_watching",
  "persons_card_rail",
]);

export const SECTION_TYPE_META: Record<
  ExperienceSectionType,
  { label: string; badge: string; defaultTitle: string }
> = {
  main_banner: { label: "Main Hero Banner", badge: "Hero", defaultTitle: "Featured Hero Banner" },
  main_card_slider: { label: "Main Card Slider", badge: "Hero Slider", defaultTitle: "Main Card Slider" },
  vertical_thumbnail_banner: { label: "Vertical Thumbnail Banner", badge: "Vert Hero", defaultTitle: "Vertical Thumbnail Spotlight" },
  simple_banner: { label: "Simple Banner", badge: "Banner", defaultTitle: "Promotional Banner" },
  collection_rail: { label: "Collection Card Rail", badge: "Card Rail", defaultTitle: "Trending Movies" },
  collection_grid: { label: "Collection Grid", badge: "Grid", defaultTitle: "Catalog Grid" },
  top_ten_slider: { label: "Top 10 Ranked Slider", badge: "Top 10", defaultTitle: "Top 10 IMDB Movies" },
  genre_tag_widget: { label: "Genre & Tag Filter Widget", badge: "Genre / Tag", defaultTitle: "Browse by Genre & Tag" },
  persons_card_rail: { label: "Persons / Cast & Crew Rail", badge: "Persons", defaultTitle: "Featured Cast & Crew" },
  tvshow_season: { label: "TV Show Season Selector", badge: "Season", defaultTitle: "Seasons & Episodes" },
  tvshow_tab: { label: "TV Show Tabbed Details", badge: "TV Tabs", defaultTitle: "Series Hub" },
  continue_watching: { label: "Continue Watching (Auto)", badge: "Auto Resume", defaultTitle: "Continue Watching" },
  hero_banner: { label: "Main Hero Banner", badge: "Hero", defaultTitle: "Spotlight Banner" },
  hero_carousel: { label: "Main Card Slider", badge: "Carousel", defaultTitle: "Featured Carousel" },
  promo_banner: { label: "Simple Banner", badge: "Promo", defaultTitle: "Promotional Strip" },
  category_filter_bar: { label: "Genre & Tag Filter Widget", badge: "Filter", defaultTitle: "Browse Categories" },
  live_tv_guide: { label: "Live TV Guide", badge: "Live TV", defaultTitle: "Live TV Guide" },
};

export const CARD_STYLE_LABELS: Record<ExperienceCardStyle, string> = {
  portrait: "2:3 Portrait Poster",
  landscape_16_9: "16:9 Landscape",
  top_10_ranked: "Top 10 Ranked",
};

export const DEFAULT_HEADER_CONFIG: ExperienceHeaderConfigDto = {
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

export const DEFAULT_FOOTER_CONFIG: ExperienceFooterConfigDto = {
  companyName: "TongdonTV",
  companyDescription: "Multi-screen OTT streaming across Web, Desktop, Mobile & Smart TV.",
  copyrightText: "© 2026 TongdonTV. All rights reserved.",
  columns: [
    {
      id: "col-company",
      title: "Company",
      links: [
        { id: "lnk-about", label: "About TongdonTV", href: "/p/about" },
        { id: "lnk-contact", label: "Support", href: "/p/support" },
      ],
    },
    {
      id: "col-quick",
      title: "Quick Links",
      links: [
        { id: "lnk-movies", label: "Movies", href: "/p/movies" },
        { id: "lnk-tv", label: "TV Shows", href: "/p/tv-shows" },
        { id: "lnk-live", label: "Live TV", href: "/p/live-tv" },
      ],
    },
  ],
  socialLinks: [],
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

/**
 * CR-038 follow-up: the "Every page begins with a Hero / Banner" client rule
 * applies to catalog/library pages only. Live TV and non-library pages
 * (Genres, Playlist, Library) do not require a leading hero widget.
 */
const NO_LEADING_HERO_SLUG_PATTERNS: readonly RegExp[] = [
  /^live(?:-tv)?(?:-|$)/,
  /^genres?(?:-|$)/,
  /^playlists?(?:-|$)/,
  /^my-list(?:-|$)/,
  /^librar(?:y|ies)(?:-|$)/,
];

export function pageRequiresLeadingHero(pageSlug: string): boolean {
  const slug = sanitizePageSlug(pageSlug);
  return !NO_LEADING_HERO_SLUG_PATTERNS.some((pattern) => pattern.test(slug));
}

/**
 * Section types each core storefront page can host. Grounded in the starter
 * widget per page (DEFAULT_STARTER_PAGES) and the native client fallback
 * layouts in applications/flutter/desktop/lib/src/desktop_experience.dart.
 */
const PAGE_SECTION_TYPES: Readonly<Record<string, readonly ExperienceSectionType[]>> = {
  home: [
    "main_banner",
    "main_card_slider",
    "vertical_thumbnail_banner",
    "simple_banner",
    "collection_rail",
    "collection_grid",
    "top_ten_slider",
    "genre_tag_widget",
    "persons_card_rail",
    "continue_watching",
  ],
  movies: [
    "main_banner",
    "main_card_slider",
    "vertical_thumbnail_banner",
    "simple_banner",
    "collection_rail",
    "collection_grid",
    "top_ten_slider",
    "genre_tag_widget",
    "persons_card_rail",
  ],
  "tv-shows": [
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
  ],
  videos: [
    "main_banner",
    "simple_banner",
    "collection_rail",
    "collection_grid",
    "genre_tag_widget",
    "persons_card_rail",
  ],
  "live-tv": [
    "live_tv_guide",
    "main_banner",
    "simple_banner",
    "collection_rail",
    "collection_grid",
    "genre_tag_widget",
    "persons_card_rail",
  ],
};

/** Custom/unknown pages have no dedicated fallback; offer the generic catalog widgets. */
const CUSTOM_PAGE_SECTION_TYPES: readonly ExperienceSectionType[] = [
  "main_banner",
  "main_card_slider",
  "vertical_thumbnail_banner",
  "simple_banner",
  "collection_rail",
  "collection_grid",
  "top_ten_slider",
  "genre_tag_widget",
  "persons_card_rail",
  "continue_watching",
];

/**
 * Section types available for a page slug. Used by Font Studio (and other
 * page-scoped editors) so widget pickers only list what the selected page can
 * render. Unknown/custom slugs resolve to a safe generic catalog set.
 */
export function availableSectionTypesForPage(
  pageSlug: string | null | undefined,
): ExperienceSectionType[] {
  const slug = sanitizePageSlug(pageSlug ?? "home");
  const exact = PAGE_SECTION_TYPES[slug];
  if (exact) return [...exact];
  if (/^live(?:-tv)?(?:-|$)/.test(slug)) return [...PAGE_SECTION_TYPES["live-tv"]!];
  if (/^tv(?:-shows?)?(?:-|$)/.test(slug) || /^series(?:-|$)/.test(slug)) {
    return [...PAGE_SECTION_TYPES["tv-shows"]!];
  }
  if (/^movies?(?:-|$)/.test(slug)) return [...PAGE_SECTION_TYPES.movies!];
  if (/^(?:videos?|shorts?|clips?)(?:-|$)/.test(slug)) return [...PAGE_SECTION_TYPES.videos!];
  if (/^(?:home|mix)(?:-|$)/.test(slug)) return [...PAGE_SECTION_TYPES.home!];
  return [...CUSTOM_PAGE_SECTION_TYPES];
}

/** Starter widget configured for a page, falling back to its first available type. */
export function starterWidgetForPage(pageSlug: string | null | undefined): ExperienceSectionType {
  const slug = sanitizePageSlug(pageSlug ?? "home");
  const allowed = availableSectionTypesForPage(slug);
  const starter = DEFAULT_STARTER_PAGES.find((page) => page.pageSlug === slug)?.starterWidgetType as
    | ExperienceSectionType
    | undefined;
  if (starter && allowed.includes(starter)) return starter;
  return allowed[0] ?? "main_banner";
}

export function createSectionDraft(type: ExperienceSectionType): ExperienceSectionDto {
  const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const meta = SECTION_TYPE_META[type];
  return {
    id: `sec-${suffix}`,
    type,
    title: meta.defaultTitle,
    ...(type === "main_banner" ? { layoutVariant: "showcase" } : {}),
    cardStyle:
      type === "top_ten_slider"
        ? "top_10_ranked"
        : type === "collection_grid"
          ? "portrait"
          : "landscape_16_9",
    collectionId: null,
    titleIds: [],
    ...(type === "top_ten_slider" ? { showRankNumbers: true, maxItems: 10 } : {}),
    ...(type === "continue_watching" ? { autoForSignedIn: true, maxItems: 12 } : {}),
    ...(type === "live_tv_guide"
      ? { layoutVariant: "follow_live", displayMode: "tabs" as const }
      : {}),
    ...(type === "genre_tag_widget" ? { genres: ["Action", "Drama"], tags: ["Trending"] } : {}),
    ...(type === "persons_card_rail" ? { persons: [{ name: "Maya Lin", role: "Director" }] } : {}),
    ...(HERO_WIDGET_TYPES.has(type) || type === "promo_banner"
      ? { headline: "Featured Premiere", subheadline: "Included with your plan", ctaLabel: "Watch Now", ctaHref: "/browse" }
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
  pageMeta?: ExperiencePageMetaDto;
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
          ...(s.layoutVariant ? { layoutVariant: s.layoutVariant } : {}),
          ...(s.cardStyle ? { cardStyle: s.cardStyle } : {}),
          ...(s.collectionId ? { collectionId: s.collectionId } : {}),
          ...(s.parentTitleId ? { parentTitleId: s.parentTitleId } : {}),
          ...(s.titleIds && s.titleIds.length > 0 ? { titleIds: s.titleIds } : {}),
          ...(s.genres && s.genres.length > 0 ? { genres: s.genres } : {}),
          ...(s.tags && s.tags.length > 0 ? { tags: s.tags } : {}),
          ...(s.persons && s.persons.length > 0 ? { persons: s.persons } : {}),
          ...(typeof s.showRankNumbers === "boolean" ? { showRankNumbers: s.showRankNumbers } : {}),
          ...(typeof s.autoForSignedIn === "boolean" ? { autoForSignedIn: s.autoForSignedIn } : {}),
          ...(typeof s.maxItems === "number" ? { maxItems: s.maxItems } : {}),
          ...(s.displayMode ? { displayMode: s.displayMode } : {}),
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
      .filter((s) => s.type === "collection_rail" || s.type === "collection_grid" || s.type === "top_ten_slider")
      .map((s, idx) => ({
        id: /^[0-9a-f-]{36}$/i.test(s.id) ? s.id : `11111111-1111-4111-8111-${String(idx + 1).padStart(12, "0")}`,
        title: s.title,
        titleIds: "titleIds" in s && Array.isArray(s.titleIds) ? s.titleIds : csvIds,
      }));

  const cleanMeta: ExperiencePageMetaDto | undefined = params.pageMeta
    ? {
        ...(params.pageMeta.pageName?.trim() ? { pageName: params.pageMeta.pageName.trim() } : {}),
        ...(params.pageMeta.description?.trim() ? { description: params.pageMeta.description.trim() } : {}),
        ...(params.pageMeta.thumbnailUrl?.trim() ? { thumbnailUrl: params.pageMeta.thumbnailUrl.trim() } : {}),
        ...(params.pageMeta.seoTitle?.trim() ? { seoTitle: params.pageMeta.seoTitle.trim() } : {}),
      }
    : undefined;

  return {
    ...(cleanMeta && Object.keys(cleanMeta).length > 0 ? { pageMeta: cleanMeta } : {}),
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
