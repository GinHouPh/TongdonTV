import type {
  ContinueWatchingItemDto,
  ExperienceAppearanceEnvelopeDto,
  ExperienceBootstrapDto,
  ExperienceHeaderActionDto,
  ExperienceHeaderConfigDto,
  ExperienceNavItemDto,
  ExperienceNavigationEnvelopeDto,
  ExperienceSectionDto,
  TitleSummaryDto,
} from "@tongdontv/react-shared-models";

export interface DesktopPageTarget {
  pageSlug: string;
  query: Record<string, string>;
}

export type DesktopPageKind =
  | "mix"
  | "movies"
  | "tvShows"
  | "videos"
  | "shorts"
  | "liveTv"
  | "genres"
  | "dramas"
  | "custom";

export interface DesktopDramaRegion {
  slug: string;
  label: string;
  countryCode: string;
  keywords: string[];
}

export interface DesktopNavEntry {
  id: string;
  label: string;
  pageSlug: string;
  href: string;
  sortOrder: number;
  children: DesktopNavEntry[];
}

export const DESKTOP_DRAMA_REGIONS: readonly DesktopDramaRegion[] = [
  { slug: "korean", label: "Korean (KR)", countryCode: "KR", keywords: ["korean", "k-drama", "korea"] },
  { slug: "chinese", label: "Chinese (CN)", countryCode: "CN", keywords: ["chinese", "c-drama", "china"] },
  { slug: "japanese", label: "Japanese (JP)", countryCode: "JP", keywords: ["japanese", "j-drama", "japan", "anime"] },
  { slug: "us", label: "US (US)", countryCode: "US", keywords: ["us", "american", "usa"] },
  { slug: "filipino", label: "Pilipino (PH)", countryCode: "PH", keywords: ["filipino", "pilipino", "philippines"] },
  { slug: "thai", label: "Thai (TH)", countryCode: "TH", keywords: ["thai", "thailand"] },
  { slug: "indian", label: "Indian (IN)", countryCode: "IN", keywords: ["indian", "india", "bollywood"] },
  { slug: "turkish", label: "Turkish (TR)", countryCode: "TR", keywords: ["turkish", "turkey"] },
];

export function parseDesktopPageTarget(raw: string): DesktopPageTarget {
  let cleaned = (raw ?? "").trim();
  if (!cleaned) return { pageSlug: "home", query: {} };

  const hashIndex = cleaned.indexOf("#");
  if (hashIndex >= 0) cleaned = cleaned.slice(0, hashIndex);

  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const parsed = new URL(cleaned);
      cleaned = `${parsed.pathname}${parsed.search}`;
    } catch {
      // Fall through to path parsing
    }
  }

  let queryPart = "";
  const qIndex = cleaned.indexOf("?");
  if (qIndex >= 0) {
    queryPart = cleaned.slice(qIndex + 1);
    cleaned = cleaned.slice(0, qIndex);
  }

  const query: Record<string, string> = {};
  if (queryPart) {
    const params = new URLSearchParams(queryPart);
    params.forEach((value, key) => {
      query[key] = value;
    });
  }

  cleaned = cleaned.replace(/^\/+/, "").replace(/\/+$/, "");
  if (cleaned.startsWith("p/")) {
    cleaned = cleaned.slice(2);
  }
  if (cleaned.startsWith("browse/")) {
    cleaned = cleaned.slice(7);
  }

  const firstSegment = (cleaned.split("/")[0] ?? "").trim().toLowerCase();
  if (!firstSegment || firstSegment === "mix" || firstSegment === "browse" || firstSegment === "home") {
    return { pageSlug: "home", query };
  }

  if (firstSegment.startsWith("dramas-")) {
    const region = firstSegment.slice("dramas-".length).trim();
    if (region) {
      return { pageSlug: "dramas", query: { ...query, region } };
    }
  }

  return { pageSlug: firstSegment, query };
}

export function desktopTargetCacheKey(target: DesktopPageTarget): string {
  const entries = Object.entries(target.query).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return target.pageSlug;
  const qs = new URLSearchParams(entries).toString();
  return `${target.pageSlug}?${qs}`;
}

export function desktopTargetToHref(target: DesktopPageTarget): string {
  const qs = new URLSearchParams(target.query).toString();
  if (target.pageSlug === "home") {
    return qs ? `/browse?${qs}` : "/browse";
  }
  if (target.pageSlug === "live-tv" || target.pageSlug === "live") {
    return qs ? `/live-tv?${qs}` : "/live-tv";
  }
  return qs ? `/p/${encodeURIComponent(target.pageSlug)}?${qs}` : `/p/${encodeURIComponent(target.pageSlug)}`;
}

export function desktopPageKindFor(pageSlug: string): DesktopPageKind {
  switch (pageSlug.trim().toLowerCase()) {
    case "home":
    case "mix":
      return "mix";
    case "movies":
      return "movies";
    case "tv-shows":
    case "tv_shows":
    case "tvshows":
    case "tv-show":
    case "tv":
    case "series":
      return "tvShows";
    case "videos":
      return "videos";
    case "shorts":
      return "shorts";
    case "live-tv":
    case "live":
      return "liveTv";
    case "genres":
    case "genre":
      return "genres";
    case "dramas":
    case "drama":
      return "dramas";
    default:
      return "custom";
  }
}

export function defaultDesktopNavigation(): DesktopNavEntry[] {
  return [
    { id: "nav-mix", label: "Mix", pageSlug: "home", href: "/browse", sortOrder: 0, children: [] },
    { id: "nav-movies", label: "Movies", pageSlug: "movies", href: "/p/movies", sortOrder: 1, children: [] },
    { id: "nav-tv-shows", label: "TV Shows", pageSlug: "tv-shows", href: "/p/tv-shows", sortOrder: 2, children: [] },
    { id: "nav-videos", label: "Videos", pageSlug: "videos", href: "/p/videos", sortOrder: 3, children: [] },
    { id: "nav-shorts", label: "Shorts", pageSlug: "shorts", href: "/p/shorts", sortOrder: 4, children: [] },
    { id: "nav-live-tv", label: "Live TV", pageSlug: "live-tv", href: "/live-tv", sortOrder: 5, children: [] },
    { id: "nav-genres", label: "Genres", pageSlug: "genres", href: "/p/genres", sortOrder: 6, children: [] },
    {
      id: "nav-dramas",
      label: "Dramas",
      pageSlug: "dramas",
      href: "/p/dramas",
      sortOrder: 7,
      children: DESKTOP_DRAMA_REGIONS.map((r, idx) => ({
        id: `nav-dramas-${r.slug}`,
        label: r.label,
        pageSlug: `dramas-${r.slug}`,
        href: `/p/dramas?region=${r.slug}`,
        sortOrder: idx,
        children: [],
      })),
    },
  ];
}

function mapNavItem(
  item: ExperienceNavItemDto,
  childrenByParent: Map<string, ExperienceNavItemDto[]>,
): DesktopNavEntry {
  const parsed = parseDesktopPageTarget(item.targetPageSlug || "home");
  const children = (childrenByParent.get(item.id) ?? [])
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((child) => mapNavItem(child, childrenByParent));

  return {
    id: item.id,
    label: item.label,
    pageSlug: parsed.pageSlug,
    href: desktopTargetToHref(parsed),
    sortOrder: item.sortOrder,
    children,
  };
}

export function buildDesktopNavigation(
  navigation?: ExperienceNavigationEnvelopeDto | null,
): DesktopNavEntry[] {
  const eligible = (navigation?.items ?? []).filter(
    (item) =>
      item.isActive &&
      (!item.platforms?.length ||
        item.platforms.some((p) => p === "web" || p === "desktop")),
  );
  if (eligible.length === 0) return defaultDesktopNavigation();

  const childrenByParent = new Map<string, ExperienceNavItemDto[]>();
  const roots: ExperienceNavItemDto[] = [];
  for (const item of eligible) {
    if (item.parentId) {
      const list = childrenByParent.get(item.parentId) ?? [];
      list.push(item);
      childrenByParent.set(item.parentId, list);
    } else {
      roots.push(item);
    }
  }

  const items = roots
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item) => mapNavItem(item, childrenByParent));

  return items.length > 0 ? items : defaultDesktopNavigation();
}

export function desktopPageIsLinked(bootstrap?: ExperienceBootstrapDto | null): boolean {
  if (!bootstrap) return false;
  if (bootstrap.page?.id && bootstrap.page.id.trim().length > 0) return true;
  return bootstrap.page?.status === "published";
}

export function desktopLogoShowsText(header?: ExperienceHeaderConfigDto | null): boolean {
  return header?.logoShape !== "square";
}

export function desktopHeaderActions(
  header?: ExperienceHeaderConfigDto | null,
): ExperienceHeaderActionDto[] {
  const authored = (header?.actions ?? [])
    .filter((a) => a.enabled)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  if (authored.length > 0) return authored;

  return [
    { id: "act-search", kind: "search", label: "Search", href: "/search", enabled: true, sortOrder: 0 },
    { id: "act-library", kind: "library", label: "Library", href: "/browse", enabled: true, sortOrder: 1 },
    { id: "act-playlist", kind: "playlist", label: "Playlists", href: "/playlists", enabled: true, sortOrder: 2 },
    { id: "act-account", kind: "account", label: "Account", href: "/account", enabled: true, sortOrder: 3 },
  ];
}

export function desktopAccentColor(appearance?: ExperienceAppearanceEnvelopeDto | null): string {
  const raw = appearance?.theme?.accentColor?.trim();
  if (!raw) return "#e11d48";
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(raw)) {
    return raw;
  }
  return "#e11d48";
}

export function buildDesktopFallbackSections(
  target: DesktopPageTarget,
  catalog: TitleSummaryDto[],
  continueWatching: ContinueWatchingItemDto[],
): ExperienceSectionDto[] {
  const kind = desktopPageKindFor(target.pageSlug);
  const filterByType = (types: string[]): TitleSummaryDto[] => {
    const matched = catalog.filter((t) => types.includes(t.type.toLowerCase()));
    return matched.length > 0 ? matched : catalog;
  };

  if (kind === "movies") {
    const items = filterByType(["movie", "film"]);
    return [
      ...(items.length > 0
        ? [{ id: "fallback-movies-hero", type: "main_banner" as const, title: "Movies", items: items.slice(0, 5) }]
        : []),
      { id: "fallback-movies-grid", type: "collection_grid" as const, title: "All Movies", items },
    ];
  }

  if (kind === "tvShows") {
    const items = filterByType(["series", "tv_show", "show"]);
    return [
      ...(items.length > 0
        ? [{ id: "fallback-tv-hero", type: "main_banner" as const, title: "TV Shows", items: items.slice(0, 5) }]
        : []),
      { id: "fallback-tv-rail", type: "collection_rail" as const, title: "Series & Shows", items },
    ];
  }

  if (kind === "videos") {
    const items = filterByType(["video", "clip", "trailer"]);
    return [
      { id: "fallback-videos-grid", type: "collection_grid" as const, title: "Videos", cardStyle: "landscape_16_9", items },
    ];
  }

  if (kind === "shorts") {
    const items = filterByType(["short", "shorts"]);
    return [
      { id: "fallback-shorts-grid", type: "collection_grid" as const, title: "Shorts", items },
    ];
  }

  if (kind === "genres") {
    return [
      {
        id: "fallback-genres-bar",
        type: "genre_tag_widget",
        title: "Browse by Genre",
        genres: ["Action", "Drama", "Sci-Fi", "Thriller", "Comedy", "Documentary"],
        items: [],
      },
      { id: "fallback-genres-grid", type: "collection_grid", title: "Featured Catalog", items: catalog },
    ];
  }

  if (kind === "dramas") {
    const region = target.query.region
      ? DESKTOP_DRAMA_REGIONS.find((r) => r.slug === target.query.region?.toLowerCase())
      : undefined;
    const regionItems = region
      ? catalog.filter((t) =>
          region.keywords.some(
            (kw) =>
              t.title.toLowerCase().includes(kw) ||
              (t.synopsis ?? "").toLowerCase().includes(kw),
          ),
        )
      : catalog;
    const items = regionItems.length > 0 ? regionItems : catalog;
    return [
      {
        id: "fallback-dramas-grid",
        type: "collection_grid",
        title: region ? `${region.label} Dramas` : "Dramas",
        items,
      },
    ];
  }

  const sections: ExperienceSectionDto[] = [];
  if (catalog.length > 0) {
    sections.push({
      id: "fallback-home-hero",
      type: "main_banner",
      title: "Featured",
      items: catalog.slice(0, 5),
    });
  }
  if (continueWatching.length > 0) {
    sections.push({
      id: "fallback-continue-watching",
      type: "continue_watching",
      title: "Continue Watching",
      items: continueWatching.map((c) => c.title),
    });
  }
  if (catalog.length > 0) {
    sections.push({
      id: "fallback-trending-rail",
      type: "collection_rail",
      title: "Trending Now",
      items: catalog,
    });
  }
  return sections;
}
