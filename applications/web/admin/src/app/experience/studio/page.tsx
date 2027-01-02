"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type DragEvent, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ContentCollectionDto,
  ExperienceCardStyle,
  ExperiencePageMetaDto,
  ExperiencePageSummaryDto,
  ExperienceSectionDto,
  ExperienceSectionType,
  ExperienceVersionSummaryDto,
  GenreDto,
  HomeExperienceDto,
  PersonDto,
  TagDto,
  TitleDetailDto,
} from "@tongdontv/react-shared-models";
import { Button, Card, Input, MainCardSlider, MainHeroBanner, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { ExperienceLayoutTransferControls } from "@/components/experience-layout-transfer";
import {
  AdminIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  DragHandleIcon,
  MonitorDeviceIcon,
  MobileDeviceIcon,
  TabletDeviceIcon,
  TvDeviceIcon,
} from "@/components/admin-icons";
import { createAdminApiClient } from "@/lib/api";
import {
  CARD_STYLE_LABELS,
  CORE_PAGE_TABS,
  DEFAULT_PAGE_SLUGS,
  HERO_WIDGET_TYPES,
  VIEW_ALL_WIDGET_TYPES,
  SECTION_TYPE_META,
  WIDGET_TOOLBOX,
  asPlatformTarget,
  buildExperienceLayoutPayload,
  createSectionDraft,
  deriveInitialSections,
  pageRequiresLeadingHero,
  resolvePreviewItemsForSection,
  sanitizePageSlug,
  type WidgetCategory,
} from "@/lib/experience-helpers";
import { useBookmarkableFilters } from "@/lib/url-filters";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const DEFAULT_EXPERIENCE_FILTERS = {
  platform: "web",
  pageSlug: "home",
};

const TOOLBOX_CATEGORIES: readonly WidgetCategory[] = [
  "Heroes & Banners",
  "Media Rows & Filters",
  "TV Shows & Resume",
];

/** Page-chip icons: known slugs match their AdminIcon identity, custom pages fall back to a clean page glyph. */
function PageTabIcon({ slug }: { slug: string }): JSX.Element {
  const normalized = slug.trim().toLowerCase();
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.85,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (normalized === "home" || normalized === "mix") {
    return (
      <svg {...common}>
        <path d="M3 10.5L12 3L21 10.5" />
        <path d="M5 9.5V21H19V9.5" />
        <path d="M9.5 21V14H14.5V21" />
      </svg>
    );
  }
  if (normalized === "movies" || normalized === "movie") return <AdminIcon name="movies" />;
  if (normalized === "tv-shows" || normalized === "series" || normalized === "tv") return <AdminIcon name="tv" />;
  if (normalized === "videos" || normalized === "video") return <AdminIcon name="videos" />;
  if (normalized === "live-tv" || normalized === "live") return <AdminIcon name="live" />;
  if (normalized === "shorts" || normalized === "short") return <AdminIcon name="shorts" />;
  if (normalized === "persons" || normalized === "person" || normalized === "cast") return <AdminIcon name="persons" />;
  if (normalized === "collections" || normalized === "collection") return <AdminIcon name="collections" />;
  if (normalized === "genres" || normalized === "genre") return <AdminIcon name="genres" />;
  if (normalized === "tags" || normalized === "tag") return <AdminIcon name="tags" />;
  if (normalized === "categories" || normalized === "category") return <AdminIcon name="categories" />;
  if (normalized === "search" || normalized === "discover") return <AdminIcon name="discovery" />;
  return (
    <svg {...common}>
      <path d="M6 3H14.5L19 7.5V21H6V3Z" />
      <path d="M14.5 3V7.5H19" />
      <path d="M9.5 12H15.5M9.5 16H13.5" />
    </svg>
  );
}

/** CR-038: compact monochrome glyph per widget family for the 2-col square thumbnails. */
function WidgetThumbIcon({ type }: { type: ExperienceSectionType }): JSX.Element {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (type === "main_banner" || type === "hero_banner") {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M3 15L9 10L14 15L17 12L21 15" />
      </svg>
    );
  }
  if (type === "main_card_slider" || type === "hero_carousel") {
    return (
      <svg {...common}>
        <rect x="3" y="6" width="12" height="12" rx="2" />
        <path d="M18 8V16M21 10V14" />
      </svg>
    );
  }
  if (type === "collection_rail") {
    return (
      <svg {...common}>
        <rect x="2.5" y="7" width="6.5" height="10" rx="1.5" />
        <rect x="11" y="7" width="6.5" height="10" rx="1.5" />
        <path d="M20 9V15" />
      </svg>
    );
  }
  if (type === "vertical_thumbnail_banner") {
    return (
      <svg {...common}>
        <rect x="7" y="3" width="10" height="18" rx="2" />
        <path d="M9.5 14L12 10.5L14.5 14" />
      </svg>
    );
  }
  if (type === "persons_card_rail") {
    return (
      <svg {...common}>
        <rect x="7" y="3" width="10" height="18" rx="2" />
        <circle cx="12" cy="9" r="2" />
        <path d="M9 17C9.5 14.8 10.7 14 12 14C13.3 14 14.5 14.8 15 17" />
      </svg>
    );
  }
  if (type === "simple_banner" || type === "promo_banner") {
    return (
      <svg {...common}>
        <rect x="3" y="7" width="18" height="10" rx="2" />
        <path d="M7 12H13M16 12H17" />
      </svg>
    );
  }
  if (type === "top_ten_slider") {
    return (
      <svg {...common}>
        <path d="M5 19V11M10 19V6M15 19V13M20 19V9" />
      </svg>
    );
  }
  if (type === "collection_grid") {
    return (
      <svg {...common}>
        <rect x="4" y="4" width="7" height="7" rx="1.5" />
        <rect x="13" y="4" width="7" height="7" rx="1.5" />
        <rect x="4" y="13" width="7" height="7" rx="1.5" />
        <rect x="13" y="13" width="7" height="7" rx="1.5" />
      </svg>
    );
  }
  if (type === "genre_tag_widget") {
    return (
      <svg {...common}>
        <path d="M4 7H20M4 12H20M4 17H14" />
        <circle cx="17" cy="17" r="2.5" />
      </svg>
    );
  }
  if (type === "category_filter_bar") {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="7.5" height="5.5" rx="1.5" />
        <rect x="13.5" y="5" width="7.5" height="5.5" rx="1.5" />
        <rect x="3" y="13.5" width="18" height="5.5" rx="1.5" />
      </svg>
    );
  }
  if (type === "tvshow_season") {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="12" rx="2" />
        <path d="M8 21H16M12 17V21M8 2.8L12 5L16 2.8" />
      </svg>
    );
  }
  if (type === "tvshow_tab") {
    return (
      <svg {...common}>
        <path d="M4 7H10L11.5 9H20V19H4V7Z" />
        <path d="M8 13H16" />
      </svg>
    );
  }
  if (type === "continue_watching") {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="12" rx="2" />
        <path d="M10.5 9L14.5 11L10.5 13V9Z" />
        <path d="M5 19.5H19M5 19.5H13" />
      </svg>
    );
  }
  if (type === "live_tv_guide") {
    return (
      <svg {...common}>
        <rect x="3" y="4" width="18" height="11" rx="2" />
        <path d="M7 19H17M7 19V15M12 19V15M17 19V15" />
        <path d="M9 8.2L12.5 10L9 11.8Z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M10 8.5L16 12L10 15.5Z" />
    </svg>
  );
}

export default function ExperienceStudioPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const { filters, setFilter } = useBookmarkableFilters(DEFAULT_EXPERIENCE_FILTERS);
  const platform = asPlatformTarget(filters.platform);
  const pageSlug = sanitizePageSlug(filters.pageSlug);

  const [experience, setExperience] = useState<HomeExperienceDto>({ hero: null, rails: [] });
  const [pageMeta, setPageMeta] = useState<ExperiencePageMetaDto>({});
  const [sections, setSections] = useState<ExperienceSectionDto[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  // CR-038: device preview is a modal opened from the page-header device icons.
  const [customPageSlug, setCustomPageSlug] = useState("");
  const [heroTitleId, setHeroTitleId] = useState("");
  const [railTitle, setRailTitle] = useState("Featured Tonight");
  const [titleIdsCsv, setTitleIdsCsv] = useState("");
  const [widgetSearch, setWidgetSearch] = useState("");
  const [draggedWidgetType, setDraggedWidgetType] = useState<ExperienceSectionType | null>(null);
  const [draggedSectionIdx, setDraggedSectionIdx] = useState<number | null>(null);
  const [edgeInsertIndex, setEdgeInsertIndex] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [dragOverAfter, setDragOverAfter] = useState(false);
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile" | "tablet" | "tv">("desktop");
  const [propsTab, setPropsTab] = useState<"content" | "layout" | "data" | "media">("content");

  const [catalogTitles, setCatalogTitles] = useState<TitleDetailDto[]>([]);
  const [collections, setCollections] = useState<ContentCollectionDto[]>([]);
  const [personsCatalog, setPersonsCatalog] = useState<PersonDto[]>([]);
  const [genresCatalog, setGenresCatalog] = useState<GenreDto[]>([]);
  const [tagsCatalog, setTagsCatalog] = useState<TagDto[]>([]);
  const [configuredPages, setConfiguredPages] = useState<ExperiencePageSummaryDto[]>([]);
  const [historyVersions, setHistoryVersions] = useState<ExperienceVersionSummaryDto[]>([]);
  const [titleQuery, setTitleQuery] = useState("");
  const [personQuery, setPersonQuery] = useState("");
  const [taxonomyQuery, setTaxonomyQuery] = useState("");
  const [titleTypeFilter, setTitleTypeFilter] = useState("all");
  const [newPersonName, setNewPersonName] = useState("");
  const [newPersonRole, setNewPersonRole] = useState("Actor");
  const [newPersonAvatarUrl, setNewPersonAvatarUrl] = useState("");

  const [loadingExperience, setLoadingExperience] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const titlesById = useMemo(
    () => new Map(catalogTitles.map((t) => [t.id, t])),
    [catalogTitles],
  );
  const collectionsById = useMemo(
    () => new Map(collections.map((c) => [c.id, c])),
    [collections],
  );

  const selectedSection = useMemo(
    () => sections.find((s) => s.id === selectedSectionId) ?? sections[0] ?? null,
    [sections, selectedSectionId],
  );

  const filteredCatalogTitles = useMemo(() => {
    const q = titleQuery.trim().toLowerCase();
    const sectionType = selectedSection?.type;
    return catalogTitles
      .filter((t) => {
        if (sectionType === "live_tv_guide" && t.type !== "live_tv") return false;
        if (
          (sectionType === "tvshow_season" || sectionType === "tvshow_tab") &&
          t.type !== "series" &&
          t.type !== "season" &&
          t.type !== "episode"
        ) {
          return false;
        }
        if (titleTypeFilter !== "all" && t.type !== titleTypeFilter) return false;
        if (!q) return true;
        return t.title.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q);
      })
      .slice(0, 60);
  }, [catalogTitles, selectedSection?.type, titleQuery, titleTypeFilter]);

  const filteredPersonsCatalog = useMemo(() => {
    const q = personQuery.trim().toLowerCase();
    return personsCatalog
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.knownAs ?? "").toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q)
        );
      })
      .slice(0, 60);
  }, [personsCatalog, personQuery]);

  const filteredGenresCatalog = useMemo(() => {
    const q = taxonomyQuery.trim().toLowerCase();
    return genresCatalog.filter(
      (g) => !q || g.name.toLowerCase().includes(q) || g.slug.toLowerCase().includes(q),
    );
  }, [genresCatalog, taxonomyQuery]);

  const filteredTagsCatalog = useMemo(() => {
    const q = taxonomyQuery.trim().toLowerCase();
    return tagsCatalog.filter(
      (t) => !q || t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q),
    );
  }, [tagsCatalog, taxonomyQuery]);

  const seriesTitles = useMemo(
    () => catalogTitles.filter((t) => t.type === "series"),
    [catalogTitles],
  );

  const liveChannelTitles = useMemo(
    () => catalogTitles.filter((t) => t.type === "live_tv"),
    [catalogTitles],
  );

  const pageSlugOptions = useMemo(() => {
    const set = new Set<string>([...DEFAULT_PAGE_SLUGS, pageSlug]);
    for (const p of configuredPages) {
      if (p.pageSlug) set.add(p.pageSlug);
    }
    return Array.from(set);
  }, [configuredPages, pageSlug]);

  const studioPageTabs = useMemo(() => {
    const tabs: Array<{ slug: string; label: string }> = [];
    const seen = new Set<string>();
    for (const core of CORE_PAGE_TABS) {
      tabs.push({ slug: core.slug, label: core.label });
      seen.add(core.slug);
    }
    for (const p of configuredPages) {
      if (!p.pageSlug || seen.has(p.pageSlug)) continue;
      tabs.push({ slug: p.pageSlug, label: p.pageName?.trim() || p.pageSlug });
      seen.add(p.pageSlug);
    }
    if (pageSlug && !seen.has(pageSlug)) {
      tabs.push({ slug: pageSlug, label: pageMeta.pageName?.trim() || pageSlug });
      seen.add(pageSlug);
    }
    return tabs;
  }, [configuredPages, pageSlug, pageMeta.pageName]);

  const hasHeroAtTop = sections.length > 0 && HERO_WIDGET_TYPES.has(sections[0]!.type);
  const requiresLeadingHero = pageRequiresLeadingHero(pageSlug);

  const applyLoadedExperience = useCallback((res: HomeExperienceDto) => {
    setExperience(res);
    setPageMeta(res.pageMeta ?? {});
    const derived = deriveInitialSections(res);
    setSections(derived);
    setSelectedSectionId((prev) =>
      prev && derived.some((s) => s.id === prev) ? prev : derived[0]?.id ?? null,
    );
    const heroId =
      res.hero && typeof res.hero.titleId === "string" ? res.hero.titleId : "";
    setHeroTitleId(heroId);
    if (res.rails[0]) {
      setRailTitle(res.rails[0].title);
      setTitleIdsCsv(res.rails[0].items.map((item) => item.id).join(", "));
    } else if (derived[0]) {
      setRailTitle(derived[0].title);
      setTitleIdsCsv((derived[0].titleIds ?? []).join(", "));
    }
  }, []);

  const loadWorkspace = useCallback(
    async (opts?: { explicitQuery?: boolean; preserveOn404?: boolean }) => {
      setLoadingExperience(true);
      setLoadError(null);
      const client = createAdminApiClient();
      try {
        const expRes = opts?.explicitQuery
          ? await client.adminGetExperience({ platform, pageSlug })
          : await client.adminGetExperience();
        applyLoadedExperience(expRes);
      } catch (err) {
        if (opts?.preserveOn404 && err instanceof ApiClientError && err.status === 404) {
          setLoadingExperience(false);
          return;
        }
        setLoadError(
          err instanceof ApiClientError ? err.message : "Failed to load CMS experience.",
        );
      } finally {
        setLoadingExperience(false);
      }

      const loadAllTitles = async (): Promise<TitleDetailDto[]> => {
        const byId = new Map<string, TitleDetailDto>();
        const firstPage = await client.adminListTitles({ page: 1, limit: 100 });
        for (const item of firstPage?.data ?? []) byId.set(item.id, item);
        const totalPages = Math.min(firstPage?.pagination?.pages ?? 1, 10);
        if (totalPages > 1) {
          const rest = await Promise.allSettled(
            Array.from({ length: totalPages - 1 }, (_, i) =>
              client.adminListTitles({ page: i + 2, limit: 100 }),
            ),
          );
          for (const res of rest) {
            if (res.status === "fulfilled") {
              for (const item of res.value?.data ?? []) byId.set(item.id, item);
            }
          }
        }
        // Always ensure all TV series are loaded even if the catalog has many episodes.
        const seriesPage = await client.adminListTitles({ type: "series", page: 1, limit: 100 });
        for (const item of seriesPage?.data ?? []) byId.set(item.id, item);
        const seriesTotalPages = Math.min(seriesPage?.pagination?.pages ?? 1, 5);
        if (seriesTotalPages > 1) {
          const restSeries = await Promise.allSettled(
            Array.from({ length: seriesTotalPages - 1 }, (_, i) =>
              client.adminListTitles({ type: "series", page: i + 2, limit: 100 }),
            ),
          );
          for (const res of restSeries) {
            if (res.status === "fulfilled") {
              for (const item of res.value?.data ?? []) byId.set(item.id, item);
            }
          }
        }
        return Array.from(byId.values());
      };

      const settled = await Promise.allSettled([
        loadAllTitles(),
        client.adminListCollections(),
        client.adminListExperiencePages(platform),
        client.adminGetExperienceHistory({ platform, pageSlug }),
        typeof client.adminListPersons === "function"
          ? client.adminListPersons({ limit: 100 })
          : Promise.resolve({ data: [] as PersonDto[] }),
        typeof client.adminListGenres === "function"
          ? client.adminListGenres()
          : Promise.resolve({ data: [] as GenreDto[] }),
        typeof client.adminListTags === "function"
          ? client.adminListTags()
          : Promise.resolve({ data: [] as TagDto[] }),
      ]);
      if (settled[0].status === "fulfilled" && Array.isArray(settled[0].value)) {
        setCatalogTitles(settled[0].value);
      }
      if (settled[1].status === "fulfilled" && Array.isArray(settled[1].value?.data)) {
        setCollections(settled[1].value.data);
      }
      if (settled[2].status === "fulfilled" && Array.isArray(settled[2].value?.data)) {
        setConfiguredPages(settled[2].value.data);
      }
      if (settled[3].status === "fulfilled" && Array.isArray(settled[3].value?.data)) {
        setHistoryVersions(settled[3].value.data);
      }
      if (settled[4].status === "fulfilled" && Array.isArray(settled[4].value?.data)) {
        setPersonsCatalog(settled[4].value.data);
      }
      if (settled[5].status === "fulfilled" && Array.isArray(settled[5].value?.data)) {
        setGenresCatalog(settled[5].value.data);
      }
      if (settled[6].status === "fulfilled" && Array.isArray(settled[6].value?.data)) {
        setTagsCatalog(settled[6].value.data);
      }
    },
    [applyLoadedExperience, pageSlug, platform],
  );

  useEffect(() => {
    setPreviewDevice(platform === "tv" ? "tv" : platform === "mobile" ? "mobile" : "desktop");
  }, [platform]);

  useEffect(() => {
    if (!accessToken) return;
    const hasSearchQuery =
      typeof window !== "undefined" &&
      (new URLSearchParams(window.location.search).has("pageSlug") ||
        new URLSearchParams(window.location.search).has("platform"));
    void loadWorkspace({ explicitQuery: hasSearchQuery, preserveOn404: true });
  }, [accessToken, loadWorkspace]);

  function addSection(type: ExperienceSectionType, atIndex?: number) {
    const next = createSectionDraft(type);
    setSections((prev) => {
      if (typeof atIndex === "number" && atIndex >= 0 && atIndex <= prev.length) {
        const copy = [...prev];
        copy.splice(atIndex, 0, next);
        return copy;
      }
      return [...prev, next];
    });
    setSelectedSectionId(next.id);
  }

  function updateSection(
    id: string,
    patch: { [K in keyof ExperienceSectionDto]?: ExperienceSectionDto[K] | undefined },
  ) {
    setSections((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const next = { ...s } as Record<string, unknown>;
        for (const [key, value] of Object.entries(patch)) {
          if (value === undefined) {
            delete next[key];
          } else {
            next[key] = value;
          }
        }
        return next as unknown as ExperienceSectionDto;
      }),
    );
  }

  function moveSection(index: number, direction: -1 | 1) {
    setSections((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      if (moved) copy.splice(target, 0, moved);
      return copy;
    });
  }

  function duplicateSection(section: ExperienceSectionDto, index: number) {
    const clone: ExperienceSectionDto = {
      ...section,
      id: `sec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${section.title} (Copy)`,
    };
    setSections((prev) => {
      const copy = [...prev];
      copy.splice(index + 1, 0, clone);
      return copy;
    });
    setSelectedSectionId(clone.id);
  }

  function removeSection(id: string) {
    setSections((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (selectedSectionId === id) {
        setSelectedSectionId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
  }

  function resetDragState() {
    setDraggedWidgetType(null);
    setDraggedSectionIdx(null);
    setDragOverIdx(null);
    setDragOverAfter(false);
  }

  function handleCardDragOver(e: DragEvent<HTMLElement>, index: number) {
    e.preventDefault();
    e.stopPropagation();
    const isWidgetDrag = Boolean(draggedWidgetType);
    if (!isWidgetDrag && draggedSectionIdx === null) return;
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = isWidgetDrag ? "copy" : "move";
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const after = rect.height > 0 && e.clientY > rect.top + rect.height / 2;
    setDragOverIdx(index);
    setDragOverAfter(after);
  }

  function handleCanvasDrop(e: DragEvent<HTMLElement>, dropIndex?: number) {
    e.preventDefault();
    const widgetRaw = (e.dataTransfer?.getData("application/x-tongdon-widget") ?? "") as
      | ExperienceSectionType
      | "";
    const widgetType = widgetRaw || draggedWidgetType;
    if (widgetType) {
      const target =
        typeof dropIndex === "number"
          ? dropIndex + (dragOverAfter ? 1 : 0)
          : undefined;
      addSection(widgetType, target);
      resetDragState();
      return;
    }
    if (draggedSectionIdx !== null && typeof dropIndex === "number") {
      let target = dropIndex + (dragOverAfter ? 1 : 0);
      if (target > draggedSectionIdx) target -= 1;
      if (target !== draggedSectionIdx) {
        setSections((prev) => {
          if (draggedSectionIdx < 0 || draggedSectionIdx >= prev.length) return prev;
          const copy = [...prev];
          const [moved] = copy.splice(draggedSectionIdx, 1);
          if (moved) copy.splice(target, 0, moved);
          return copy;
        });
      }
    }
    resetDragState();
  }

  function assignTitleToActiveSection(titleId: string) {
    if (sections.length === 0) {
      const created = createSectionDraft("collection_rail");
      created.title = railTitle.trim() || "Featured Rail";
      created.titleIds = [titleId];
      setSections([created]);
      setSelectedSectionId(created.id);
      return;
    }
    const targetId = selectedSection?.id ?? sections[0]!.id;
    setSections((prev) =>
      prev.map((s) => {
        if (s.id !== targetId) return s;
        const currentIds = s.titleIds ?? [];
        if (currentIds.includes(titleId)) return s;
        return { ...s, collectionId: null, titleIds: [...currentIds, titleId] };
      }),
    );
  }

  function removeTitleFromSection(sectionId: string, titleId: string) {
    setSections((prev) =>
      prev.map((s) =>
        s.id === sectionId
          ? { ...s, titleIds: (s.titleIds ?? []).filter((id) => id !== titleId) }
          : s,
      ),
    );
  }

  async function saveExperience(publish: boolean) {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const layoutJson = buildExperienceLayoutPayload({
        pageMeta,
        heroTitleId,
        sections,
        fallbackRailTitle: railTitle,
        fallbackTitleIdsCsv: titleIdsCsv,
      });
      const updated = await createAdminApiClient().adminUpdateExperience({
        platform,
        pageSlug,
        publish,
        layoutJson,
      });
      applyLoadedExperience(updated);
      try {
        const hist = await createAdminApiClient().adminGetExperienceHistory({
          platform,
          pageSlug,
        });
        if (Array.isArray(hist?.data)) setHistoryVersions(hist.data);
      } catch {
        // non-blocking history refresh
      }
      setStatusMessage(
        publish
          ? `Experience configuration published (${pageSlug} · ${platform}).`
          : `Experience draft saved (${pageSlug} · ${platform}).`,
      );
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Failed to save experience.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await saveExperience(true);
  }

  async function handleRollback(versionId: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const restored = await createAdminApiClient().adminRollbackExperience(versionId);
      applyLoadedExperience(restored);
      setStatusMessage(`Rolled back & published v${restored.version ?? "latest"} for ${pageSlug}.`);
      try {
        const hist = await createAdminApiClient().adminGetExperienceHistory({
          platform,
          pageSlug,
        });
        if (Array.isArray(hist?.data)) setHistoryVersions(hist.data);
      } catch {
        // non-blocking
      }
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to rollback experience version.",
      );
    } finally {
      setBusy(false);
    }
  }

  const activePreviewSections: ExperienceSectionDto[] =
    sections.length > 0 ? sections : deriveInitialSections(experience);
  const heroCatalogTitle = heroTitleId ? titlesById.get(heroTitleId) : undefined;

  return (
    <AdminShell title="Widget Studio" requiredRoles={["content_editor", "super_admin"]}>
      <div className="exp-studio-page">
        <Toast
          tone="info"
          message="DR-002: Placement does not publish. Unpublished or geo-blocked titles placed into rails are filtered automatically from public APIs."
        />

        {/* Page tabs, preview controls, metadata & target bar (inline header row removed) */}
        <Card className="exp-studio-context-card">
          <div style={{ display: "grid", gap: "12px" }}>
            <div className="exp-studio-context-row">
              <div className="exp-core-page-tabs" role="navigation" aria-label="Created pages">
                {studioPageTabs.map((tab) => {
                  return (
                    <button
                      key={tab.slug}
                      type="button"
                      className="admin-tab exp-page-chip"
                      data-active={pageSlug === tab.slug ? "true" : "false"}
                      title={tab.label}
                      data-hint={tab.label}
                      data-hint-pos="bottom"
                      aria-label={tab.label}
                      aria-current={pageSlug === tab.slug ? "page" : undefined}
                      onClick={() => setFilter("pageSlug", tab.slug)}
                    >
                      <PageTabIcon slug={tab.slug} />
                    </button>
                  );
                })}
              </div>
              <div className="exp-studio-quicklinks">
                <div
                  className="exp-device-icon-group"
                  role="group"
                  aria-label="Device layout preview"
                >
                  {([
                    { id: "desktop", label: "Open desktop preview", Icon: MonitorDeviceIcon },
                    { id: "mobile", label: "Open mobile preview", Icon: MobileDeviceIcon },
                    { id: "tablet", label: "Open tablet preview", Icon: TabletDeviceIcon },
                    { id: "tv", label: "Open TV preview", Icon: TvDeviceIcon },
                  ] as const).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      className="admin-icon-action"
                      aria-label={label}
                      title={label}
                      data-hint={label}
                      data-hint-pos="bottom"
                      onClick={() => {
                        setPreviewDevice(id);
                        setPreviewOpen(true);
                      }}
                    >
                      <Icon />
                    </button>
                  ))}
                </div>
                <span className={`admin-status-pill admin-status-pill--${experience.status === "published" ? "live" : "partial"}`}>
                  {(experience.status ?? "draft").toUpperCase()} · v{experience.version ?? 0}
                </span>
              </div>
            </div>

            <details className="exp-raw-rails-details">
              <summary style={{ cursor: "pointer", fontSize: "0.85rem", color: "var(--text-muted)" }}>
                Page Parameters (Name, Thumbnail &amp; SEO Description)
              </summary>
              <div className="exp-section-fields" style={{ marginTop: "10px" }}>
                <Input
                  label="Studio Page Name"
                  name="studioPageName"
                  value={pageMeta.pageName ?? ""}
                  onChange={(e) => setPageMeta((prev) => ({ ...prev, pageName: e.target.value }))}
                  placeholder="e.g. Action Hits"
                />
                <Input
                  label="Page Thumbnail URL"
                  name="studioPageThumbnail"
                  value={pageMeta.thumbnailUrl ?? ""}
                  onChange={(e) => setPageMeta((prev) => ({ ...prev, thumbnailUrl: e.target.value }))}
                  placeholder="https://cdn.example/cover.jpg"
                />
                <Input
                  label="Page Description"
                  name="studioPageDescription"
                  value={pageMeta.description ?? ""}
                  onChange={(e) => setPageMeta((prev) => ({ ...prev, description: e.target.value }))}
                />
              </div>
            </details>

            <div className="exp-target-bar">
              <label htmlFor="platform-select" style={{ display: "grid", gap: "6px" }}>
                <span>Target platform</span>
                <select
                  id="platform-select"
                  value={platform}
                  onChange={(e) => setFilter("platform", asPlatformTarget(e.target.value))}
                >
                  <option value="all">All Platforms</option>
                  <option value="web">Consumer Web</option>
                  <option value="mobile">Mobile</option>
                  <option value="desktop">Desktop</option>
                  <option value="tv">TV</option>
                </select>
              </label>

              <label htmlFor="page-slug-select" style={{ display: "grid", gap: "6px" }}>
                <span>Target page slug</span>
                <select
                  id="page-slug-select"
                  value={pageSlug}
                  onChange={(e) => setFilter("pageSlug", sanitizePageSlug(e.target.value))}
                >
                  {pageSlugOptions.map((slug) => (
                    <option key={slug} value={slug}>
                      /{slug}
                    </option>
                  ))}
                </select>
              </label>

              <div style={{ display: "grid", gap: "6px" }}>
                <span>Create custom slug</span>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    aria-label="New page slug"
                    placeholder="e.g. bollywood-1995"
                    value={customPageSlug}
                    onChange={(e) => setCustomPageSlug(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      if (!customPageSlug.trim()) return;
                      const slug = sanitizePageSlug(customPageSlug);
                      setFilter("pageSlug", slug);
                      setCustomPageSlug("");
                    }}
                  >
                    Open Slug
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* 3-Pane Elementor-Style Studio: Left Widget Toolbox | Middle Section Stack | Right Properties Inspector */}
        <div className="exp-3pane-builder">
          {/* LEFT PANE: Widget Toolbox */}
          <div className="exp-pane-sticky exp-toolbox-pane">
            <Card title="Widget Toolbox" className="exp-toolbox-pane-card">
              <div
                data-testid="exp-widget-toolbox"
                className="exp-toolbox-panel"
                style={{ display: "grid", gap: "12px" }}
              >
                <Input
                  label="Filter widgets"
                  name="widgetSearch"
                  value={widgetSearch}
                  onChange={(e) => setWidgetSearch(e.target.value)}
                  placeholder="Search banners, top 10, TV tabs..."
                />
                {TOOLBOX_CATEGORIES.map((category) => {
                  const q = widgetSearch.trim().toLowerCase();
                  const items = WIDGET_TOOLBOX.filter(
                    (w) =>
                      w.category === category &&
                      (!q ||
                        w.label.toLowerCase().includes(q) ||
                        w.description.toLowerCase().includes(q)),
                  );
                  if (items.length === 0) return null;
                  const collapsed = Boolean(collapsedCategories[category]) && !q;
                  const listId = `exp-widget-cat-${category.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
                  return (
                    <div key={category} style={{ display: "grid", gap: "8px" }}>
                      <button
                        type="button"
                        className="exp-category-head"
                        aria-expanded={!collapsed}
                        aria-controls={listId}
                        onClick={() =>
                          setCollapsedCategories((prev) => ({
                            ...prev,
                            [category]: !prev[category],
                          }))
                        }
                      >
                        <span className="exp-toolbox-category" style={{ margin: 0 }}>
                          {category}
                        </span>
                        {collapsed ? <ChevronRightIcon /> : <ChevronDownIcon />}
                      </button>
                      {!collapsed ? (
                        <div id={listId} className="exp-toolbox-grid">
                          {items.map((w) => (
                            <div
                              key={w.type}
                              draggable
                              onDragStart={(e) => {
                                e.stopPropagation();
                                setDraggedSectionIdx(null);
                                setDraggedWidgetType(w.type);
                                setDragOverIdx(null);
                                setDragOverAfter(false);
                                if (e.dataTransfer) {
                                  e.dataTransfer.effectAllowed = "copy";
                                  e.dataTransfer.setData("application/x-tongdon-widget", w.type);
                                  e.dataTransfer.setData("text/plain", w.type);
                                }
                              }}
                              onDragEnd={() => resetDragState()}
                              className="exp-widget-thumb"
                              title={w.description}
                            >
                              <button
                                type="button"
                                className="admin-icon-action exp-widget-thumb-add"
                                aria-label={`Add ${w.label}`}
                                title={`Add ${w.label}`}
                                data-hint={`Add ${w.label}`}
                                data-hint-pos="bottom"
                                onClick={() => addSection(w.type)}
                              >
                                +
                              </button>
                              <span className="exp-widget-thumb-name">{w.label}</span>
                              <span className="exp-widget-thumb-icon">
                                <WidgetThumbIcon type={w.type} />
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          {/* MIDDLE PANE: Page Section Stack & Preview Canvas */}
          <div
            className="exp-pane-sticky exp-stack-pane"
            style={{ display: "grid", gap: "14px", alignContent: "start" }}
          >
            <Card title={`Widget Stack (/${pageSlug})`}>
              <form onSubmit={(e) => void handleSaveSubmit(e)} className="exp-stack-form">
                {requiresLeadingHero && !hasHeroAtTop ? (
                  <div className="exp-hero-rule-banner">
                    <span>
                      Client rule: Catalog pages begin with a <strong>Hero / Banner</strong> layout.
                      Live TV, Genres, Playlist and Library pages are exempt.
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => addSection("main_banner", 0)}
                    >
                      + Add Hero Banner at Top
                    </Button>
                  </div>
                ) : null}

                <div
                  data-testid="exp-section-canvas"
                  className="exp-section-canvas"
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (e.dataTransfer) {
                      e.dataTransfer.dropEffect = draggedWidgetType ? "copy" : "move";
                    }
                    if (draggedWidgetType) {
                      setDragOverIdx(sections.length);
                      setDragOverAfter(true);
                    }
                  }}
                  onDrop={(e) => handleCanvasDrop(e)}
                >
                  {sections.length === 0 ? (
                    <div className="exp-canvas-empty">
                      <p style={{ margin: 0 }}>
                        Drag widgets from the Widget Toolbox or click <strong>+</strong> to build{" "}
                        <code>/{pageSlug}</code> row by row.
                      </p>
                    </div>
                  ) : (
                    sections.map((section, index) => {
                      const previewItems = resolvePreviewItemsForSection(
                        section,
                        titlesById,
                        collectionsById,
                      );
                      const isSelected = selectedSection?.id === section.id;
                      const isHeroSlot = index === 0 && HERO_WIDGET_TYPES.has(section.type);
                      const isDragging = draggedSectionIdx === index;
                      const isDropTarget =
                        dragOverIdx === index &&
                        (draggedSectionIdx !== null || draggedWidgetType !== null);
                      const dropBefore = isDropTarget && !dragOverAfter;
                      const dropAfter = isDropTarget && dragOverAfter;
                      return (
                        <div key={section.id} style={{ display: "grid", gap: "8px" }}>
                          {edgeInsertIndex === index ? (
                            <div className="exp-edge-picker" data-testid="exp-edge-picker">
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <strong style={{ fontSize: "0.78rem" }}>Insert widget above #{index + 1}</strong>
                                <button
                                  type="button"
                                  className="admin-header-chip-btn"
                                  onClick={() => setEdgeInsertIndex(null)}
                                >
                                  Close
                                </button>
                              </div>
                              <div className="exp-edge-picker-grid">
                                {WIDGET_TOOLBOX.map((w) => (
                                  <button
                                    key={w.type}
                                    type="button"
                                    className="exp-edge-picker-item"
                                    onClick={() => {
                                      addSection(w.type, index);
                                      setEdgeInsertIndex(null);
                                    }}
                                  >
                                    <span>+ {w.label}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          ) : null}
                          <div
                            draggable
                            onDragStart={(e) => {
                              e.stopPropagation();
                              setDraggedWidgetType(null);
                              setDraggedSectionIdx(index);
                              setDragOverIdx(null);
                              setDragOverAfter(false);
                              if (e.dataTransfer) {
                                e.dataTransfer.effectAllowed = "move";
                                e.dataTransfer.setData(
                                  "application/x-tongdon-widget-index",
                                  String(index),
                                );
                                e.dataTransfer.setData("text/plain", section.id);
                              }
                            }}
                            onDragEnd={() => resetDragState()}
                            onDragOver={(e) => handleCardDragOver(e, index)}
                            onDrop={(e) => {
                              e.stopPropagation();
                              handleCanvasDrop(e, index);
                            }}
                            className={`exp-section-card${isSelected ? " exp-section-card--selected" : ""}${isDragging ? " exp-stack-dragging" : ""}${dropBefore ? " exp-stack-drop-before" : ""}${dropAfter ? " exp-stack-drop-after" : ""}`}
                          >
                            <button
                              type="button"
                              className="exp-edge-add-btn exp-edge-add-btn--top"
                              aria-label={`Add widget above section ${index + 1}`}
                              title="Add widget above"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEdgeInsertIndex((prev) => (prev === index ? null : index));
                              }}
                            >
                              +
                            </button>
                          <div className="exp-section-card-head">
                            <button
                              type="button"
                              className="exp-section-select-btn"
                              onClick={() => setSelectedSectionId(section.id)}
                            >
                              <span className="exp-section-type-badge" style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                <DragHandleIcon />
                                {isHeroSlot ? "HERO SLOT" : `#${index + 1}`} ·{" "}
                                {SECTION_TYPE_META[section.type].label}
                              </span>
                              <strong>{section.title || SECTION_TYPE_META[section.type].defaultTitle}</strong>
                            </button>
                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                              <button
                                type="button"
                                className="admin-header-chip-btn"
                                onClick={() => setSelectedSectionId(section.id)}
                              >
                                {isSelected ? "Inspecting" : "Edit"}
                              </button>
                              <button
                                type="button"
                                className="admin-header-chip-btn"
                                onClick={() => moveSection(index, -1)}
                                disabled={index === 0}
                                aria-label={`Move section ${index + 1} up`}
                              >
                                Up
                              </button>
                              <button
                                type="button"
                                className="admin-header-chip-btn"
                                onClick={() => moveSection(index, 1)}
                                disabled={index === sections.length - 1}
                                aria-label={`Move section ${index + 1} down`}
                              >
                                Down
                              </button>
                              <button
                                type="button"
                                className="admin-header-chip-btn"
                                onClick={() => duplicateSection(section, index)}
                                aria-label={`Duplicate section ${index + 1}`}
                              >
                                Copy
                              </button>
                              <button
                                type="button"
                                className="admin-header-chip-btn"
                                onClick={() => removeSection(section.id)}
                                aria-label={`Remove section ${index + 1}`}
                              >
                                Remove
                              </button>
                            </div>
                          </div>

                          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", display: "flex", gap: "10px", flexWrap: "wrap" }}>
                            {section.cardStyle ? <span>Style: {CARD_STYLE_LABELS[section.cardStyle]}</span> : null}
                            {section.collectionId ? (
                              <span>
                                Collection: {collectionsById.get(section.collectionId)?.title ?? section.collectionId}
                              </span>
                            ) : null}
                            {section.genres && section.genres.length > 0 ? (
                              <span>Genres: {section.genres.join(", ")}</span>
                            ) : null}
                            {section.showRankNumbers ? <span>Ranked #1-10</span> : null}
                            {section.autoForSignedIn ? <span>Auto when signed in</span> : null}
                            {section.showViewAll ? (
                              <span>
                                View all: {section.viewAllLabel?.trim() || "View all"}
                                {section.viewAllHref?.trim() ? ` (${section.viewAllHref.trim()})` : ""}
                              </span>
                            ) : null}
                            {section.type === "live_tv_guide" ? (
                              <>
                                <span>
                                  Hero:{" "}
                                  {section.layoutVariant === "pinned"
                                    ? "Pinned to first channel"
                                    : "Follow live"}
                                </span>
                                <span>
                                  Movies tab:{" "}
                                  {(section.displayMode ?? "tabs") !== "grid" ? "On" : "Off"}
                                </span>
                                {typeof section.maxItems === "number" ? (
                                  <span>Max channels: {section.maxItems}</span>
                                ) : null}
                              </>
                            ) : null}
                          </div>

                          {previewItems.length > 0 ? (
                            <div className="exp-placed-chips">
                              {previewItems.map((item) => (
                                <span key={item.id} className="exp-placed-chip">
                                  <span>{item.title} · {item.maturityRating}</span>
                                  {item.isUnpublished ? (
                                    <span className="exp-dr002-badge">Unpublished (DR-002)</span>
                                  ) : null}
                                  {!section.collectionId ? (
                                    <button
                                      type="button"
                                      aria-label={`Remove ${item.title}`}
                                      onClick={() => removeTitleFromSection(section.id, item.id)}
                                      style={{ background: "none", border: 0, color: "inherit", cursor: "pointer" }}
                                    >
                                      ×
                                    </button>
                                  ) : null}
                                </span>
                              ))}
                            </div>
                          ) : null}
                            <button
                              type="button"
                              className="exp-edge-add-btn exp-edge-add-btn--bottom"
                              aria-label={`Add widget below section ${index + 1}`}
                              title="Add widget below"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEdgeInsertIndex((prev) =>
                                  prev === index + 1 ? null : index + 1,
                                );
                              }}
                            >
                              +
                            </button>
                          </div>
                          {index === sections.length - 1 && edgeInsertIndex === sections.length ? (
                            <div className="exp-edge-picker" data-testid="exp-edge-picker">
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <strong style={{ fontSize: "0.78rem" }}>Insert widget at end</strong>
                                <button
                                  type="button"
                                  className="admin-header-chip-btn"
                                  onClick={() => setEdgeInsertIndex(null)}
                                >
                                  Close
                                </button>
                              </div>
                              <div className="exp-edge-picker-grid">
                                {WIDGET_TOOLBOX.map((w) => (
                                  <button
                                    key={w.type}
                                    type="button"
                                    className="exp-edge-picker-item"
                                    onClick={() => {
                                      addSection(w.type, sections.length);
                                      setEdgeInsertIndex(null);
                                    }}
                                  >
                                    <span>+ {w.label}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Legacy-compatible quick inputs for raw rail placement & automated tests */}
                <details open className="exp-raw-rails-details">
                  <summary style={{ cursor: "pointer", fontSize: "0.85rem", color: "var(--text-muted)" }}>
                    Direct Rail &amp; UUID Fallback Fields
                  </summary>
                  <div style={{ display: "grid", gap: "10px", marginTop: "10px" }}>
                    <Input
                      label="Featured rail title"
                      name="railTitle"
                      value={railTitle}
                      onChange={(e) => setRailTitle(e.target.value)}
                    />
                    <Input
                      label="Placed Title IDs (comma-separated UUIDs)"
                      name="titleIds"
                      value={titleIdsCsv}
                      onChange={(e) => setTitleIdsCsv(e.target.value)}
                    />
                  </div>
                </details>

                {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
                {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}

                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                  <Button
                    type="button"
                    variant="secondary"
                    loading={busy}
                    onClick={() => void saveExperience(false)}
                  >
                    Save Draft
                  </Button>
                  <Button type="submit" loading={busy}>
                    Save &amp; Publish Experience
                  </Button>
                  <ExperienceLayoutTransferControls
                    platform={platform}
                    pageSlug={pageSlug}
                    exportLabel="Export Page Layout"
                    importLabel="Import Layouts"
                    onImported={() => loadWorkspace({ explicitQuery: true })}
                    onStatus={(msg) => {
                      setErrorMessage(null);
                      setStatusMessage(msg);
                    }}
                    onError={(msg) => {
                      setStatusMessage(null);
                      setErrorMessage(msg);
                    }}
                  />
                </div>
              </form>
            </Card>

          </div>

          {/* RIGHT PANE: Contextual Widget Properties + Media Picker + Rollback */}
          <div
            className="exp-pane-sticky exp-props-pane"
            style={{ display: "grid", gap: "14px", alignContent: "start" }}
          >
            <Card title="Widget Properties">
              <div data-testid="exp-properties-inspector" style={{ display: "grid", gap: "12px" }}>
                {!selectedSection ? (
                  <p style={{ margin: 0, color: "var(--text-muted)" }}>
                    Select or add a widget on the left to inspect its properties and attach media.
                  </p>
                ) : (
                  <>
                    <div className="exp-props-tabs" role="tablist" aria-label="Widget property groups">
                      {([
                        { id: "content", label: "Content" },
                        { id: "layout", label: "Layout" },
                        { id: "data", label: "Data" },
                        { id: "media", label: "Media" },
                      ] as const).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={propsTab === tab.id}
                          className="admin-tab"
                          data-active={propsTab === tab.id ? "true" : "false"}
                          onClick={() => setPropsTab(tab.id)}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                      <span className="exp-section-type-badge">
                        {SECTION_TYPE_META[selectedSection.type].label}
                      </span>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                        {selectedSection.id}
                      </span>
                    </div>

                    <div className="exp-props-panel" hidden={propsTab !== "content"}>
                    <Input
                      label="Section heading"
                      name="inspectorTitle"
                      value={selectedSection.title}
                      onChange={(e) => updateSection(selectedSection.id, { title: e.target.value })}
                    />
                    {HERO_WIDGET_TYPES.has(selectedSection.type) ||
                    selectedSection.type === "promo_banner" ||
                    selectedSection.type === "tvshow_season" ? (
                      <div style={{ display: "grid", gap: "8px", marginTop: "8px" }}>
                        <Input
                          label="Headline"
                          name="inspectorHeadline"
                          value={selectedSection.headline ?? ""}
                          onChange={(e) =>
                            updateSection(selectedSection.id, { headline: e.target.value })
                          }
                        />
                        <Input
                          label="Subheadline / Synopsis"
                          name="inspectorSubheadline"
                          value={selectedSection.subheadline ?? ""}
                          onChange={(e) =>
                            updateSection(selectedSection.id, { subheadline: e.target.value })
                          }
                        />
                        <Input
                          label="CTA label"
                          name="inspectorCta"
                          value={selectedSection.ctaLabel ?? ""}
                          onChange={(e) =>
                            updateSection(selectedSection.id, { ctaLabel: e.target.value })
                          }
                        />
                        <Input
                          label="CTA link / route"
                          name="inspectorCtaHref"
                          placeholder="/watch/... or /browse"
                          value={selectedSection.ctaHref ?? ""}
                          onChange={(e) =>
                            updateSection(selectedSection.id, { ctaHref: e.target.value })
                          }
                        />
                        <Input
                          label="Custom artwork URL"
                          name="inspectorArtworkUrl"
                          placeholder="https://..."
                          value={selectedSection.artworkUrl ?? ""}
                          onChange={(e) =>
                            updateSection(selectedSection.id, { artworkUrl: e.target.value })
                          }
                        />
                        {selectedSection.type === "main_banner" || selectedSection.type === "hero_banner" ? (
                          <Input
                            label="Fallback genres (comma-separated)"
                            name="inspectorHeroGenres"
                            placeholder="Action, Drama"
                            value={(selectedSection.genres ?? []).join(", ")}
                            onChange={(e) =>
                              updateSection(selectedSection.id, {
                                genres: e.target.value.split(",").map((v) => v.trim()).filter(Boolean),
                              })
                            }
                          />
                        ) : null}
                      </div>
                    ) : null}
                    </div>

                    <div className="exp-props-panel" hidden={propsTab !== "layout"}>
                    {selectedSection.type === "live_tv_guide" ? (
                      <div className="exp-section-fields" data-testid="exp-live-tv-guide-props">
                        <label style={{ display: "grid", gap: "4px" }}>
                          <span>Hero mode</span>
                          <select
                            aria-label="Live TV hero mode"
                            value={selectedSection.layoutVariant ?? "follow_live"}
                            onChange={(e) =>
                              updateSection(selectedSection.id, {
                                layoutVariant: e.target.value,
                              })
                            }
                          >
                            <option value="follow_live">Follow live / selected channel</option>
                            <option value="pinned">Pin hero to first channel</option>
                          </select>
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <input
                            type="checkbox"
                            aria-label="Show Movies tab"
                            checked={(selectedSection.displayMode ?? "tabs") !== "grid"}
                            onChange={(e) =>
                              updateSection(selectedSection.id, {
                                displayMode: e.target.checked ? "tabs" : "grid",
                              })
                            }
                          />
                          <span>Show Movies tab</span>
                        </label>
                        <label style={{ display: "grid", gap: "4px" }}>
                          <span>Max channels</span>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            aria-label="Max channels"
                            placeholder="All channels"
                            value={selectedSection.maxItems ?? ""}
                            onChange={(e) => {
                              const raw = e.target.value.trim();
                              const parsed = raw ? Number.parseInt(raw, 10) : NaN;
                              updateSection(selectedSection.id, {
                                maxItems: Number.isFinite(parsed) && parsed > 0 ? parsed : undefined,
                              });
                            }}
                          />
                        </label>
                        <Input
                          label="Category filter (comma-separated)"
                          name="inspectorLiveCategories"
                          value={(selectedSection.genres ?? []).join(", ")}
                          onChange={(e) =>
                            updateSection(selectedSection.id, {
                              genres: e.target.value.split(",").map((v) => v.trim()).filter(Boolean),
                            })
                          }
                        />
                      </div>
                    ) : (
                    <div className="exp-section-fields">
                      <label style={{ display: "grid", gap: "4px" }}>
                        <span>Card style</span>
                        <select
                          value={selectedSection.cardStyle ?? "landscape_16_9"}
                          onChange={(e) =>
                            updateSection(selectedSection.id, {
                              cardStyle: e.target.value as ExperienceCardStyle,
                            })
                          }
                        >
                          {(Object.keys(CARD_STYLE_LABELS) as ExperienceCardStyle[]).map(
                            (styleKey) => (
                              <option key={styleKey} value={styleKey}>
                                {CARD_STYLE_LABELS[styleKey]}
                              </option>
                            ),
                          )}
                        </select>
                      </label>

                      <label style={{ display: "grid", gap: "4px" }}>
                        <span>Display mode</span>
                        <select
                          value={selectedSection.displayMode ?? "slider"}
                          onChange={(e) =>
                            updateSection(selectedSection.id, {
                              displayMode: e.target.value as "slider" | "grid" | "tabs" | "list",
                            })
                          }
                        >
                          <option value="slider">Slider / Row</option>
                          <option value="grid">Grid</option>
                          <option value="tabs">Tabbed Switcher</option>
                          <option value="list">Compact List</option>
                        </select>
                      </label>
                    </div>
                    )}

                    {HERO_WIDGET_TYPES.has(selectedSection.type) ||
                    selectedSection.type === "promo_banner" ||
                    selectedSection.type === "tvshow_season" ? (
                      <div style={{ display: "grid", gap: "8px" }}>
                        <label style={{ display: "grid", gap: "4px" }}>
                          <span>Hero / Banner layout variant</span>
                          <select
                            value={selectedSection.layoutVariant ?? "showcase"}
                            onChange={(e) =>
                              updateSection(selectedSection.id, { layoutVariant: e.target.value })
                            }
                          >
                            <option value="showcase">Full-Width Showcase Hero</option>
                            <option value="centered">Centered Editorial Hero</option>
                            <option value="split_card">Split Preview + Action Card</option>
                            <option value="vertical_switcher">Vertical Thumbnail Switcher</option>
                          </select>
                        </label>
                      </div>
                    ) : null}
                    {selectedSection.type !== "live_tv_guide" &&
                    selectedSection.type !== "genre_tag_widget" &&
                    selectedSection.type !== "category_filter_bar" ? (
                      <label style={{ display: "grid", gap: "4px", marginTop: "8px" }}>
                        <span>Max items</span>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          aria-label="Max items"
                          placeholder="Default (all)"
                          value={selectedSection.maxItems ?? ""}
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            const parsed = raw ? Number.parseInt(raw, 10) : NaN;
                            updateSection(selectedSection.id, {
                              maxItems: Number.isFinite(parsed) && parsed > 0 ? parsed : undefined,
                            });
                          }}
                        />
                      </label>
                    ) : null}
                    </div>

                    <div className="exp-props-panel" hidden={propsTab !== "content"}>
                    {selectedSection.type === "top_ten_slider" ? (
                      <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <input
                          type="checkbox"
                          checked={Boolean(selectedSection.showRankNumbers ?? true)}
                          onChange={(e) =>
                            updateSection(selectedSection.id, { showRankNumbers: e.target.checked })
                          }
                        />
                        <span>Show 1-10 Rank Overlay Numbers</span>
                      </label>
                    ) : null}

                    {VIEW_ALL_WIDGET_TYPES.has(selectedSection.type) ? (
                      <div style={{ display: "grid", gap: "8px", marginTop: "8px" }} data-testid="exp-view-all-props">
                        <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <input
                            type="checkbox"
                            aria-label="Show View all action"
                            checked={Boolean(selectedSection.showViewAll)}
                            onChange={(e) =>
                              updateSection(selectedSection.id, { showViewAll: e.target.checked })
                            }
                          />
                          <span>Show &ldquo;View all&rdquo; action</span>
                        </label>
                        {selectedSection.showViewAll ? (
                          <div style={{ display: "grid", gap: "8px" }}>
                            <Input
                              label="View all label"
                              name="inspectorViewAllLabel"
                              placeholder="View all"
                              value={selectedSection.viewAllLabel ?? ""}
                              onChange={(e) =>
                                updateSection(selectedSection.id, { viewAllLabel: e.target.value })
                              }
                            />
                            <Input
                              label="View all link / route"
                              name="inspectorViewAllHref"
                              placeholder="/p/movies or /browse"
                              value={selectedSection.viewAllHref ?? ""}
                              onChange={(e) =>
                                updateSection(selectedSection.id, { viewAllHref: e.target.value })
                              }
                            />
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {selectedSection.type === "continue_watching" ? (
                      <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <input
                          type="checkbox"
                          checked={Boolean(selectedSection.autoForSignedIn ?? true)}
                          onChange={(e) =>
                            updateSection(selectedSection.id, { autoForSignedIn: e.target.checked })
                          }
                        />
                        <span>Auto-show for returning signed-in viewers</span>
                      </label>
                    ) : null}

                    {selectedSection.type === "genre_tag_widget" || selectedSection.type === "category_filter_bar" ? (
                      <div style={{ display: "grid", gap: "8px" }}>
                        <Input
                          label="Genres (comma-separated)"
                          name="inspectorGenres"
                          value={(selectedSection.genres ?? []).join(", ")}
                          onChange={(e) =>
                            updateSection(selectedSection.id, {
                              genres: e.target.value.split(",").map((v) => v.trim()).filter(Boolean),
                            })
                          }
                        />
                        <Input
                          label="Tags (e.g. Top War Movies, Bollywood Hits 1995)"
                          name="inspectorTags"
                          value={(selectedSection.tags ?? []).join(", ")}
                          onChange={(e) =>
                            updateSection(selectedSection.id, {
                              tags: e.target.value.split(",").map((v) => v.trim()).filter(Boolean),
                            })
                          }
                        />
                      </div>
                    ) : null}

                    {selectedSection.type === "tvshow_season" || selectedSection.type === "tvshow_tab" ? (
                      <label style={{ display: "grid", gap: "4px" }}>
                        <span>Bind TV Series</span>
                        <select
                          value={selectedSection.parentTitleId ?? ""}
                          onChange={(e) =>
                            updateSection(selectedSection.id, {
                              parentTitleId: e.target.value || null,
                            })
                          }
                        >
                          <option value="">Select Series...</option>
                          {seriesTitles.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : null}

                    {selectedSection.type === "persons_card_rail" ? (
                      <div style={{ display: "grid", gap: "8px" }}>
                        <strong>Featured Cast &amp; Crew Cards</strong>
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          <input
                            aria-label="Person name"
                            placeholder="Person name"
                            value={newPersonName}
                            onChange={(e) => setNewPersonName(e.target.value)}
                          />
                          <input
                            aria-label="Person role"
                            placeholder="Role"
                            value={newPersonRole}
                            onChange={(e) => setNewPersonRole(e.target.value)}
                          />
                          <input
                            aria-label="Person avatar URL"
                            placeholder="Avatar URL (optional)"
                            value={newPersonAvatarUrl}
                            onChange={(e) => setNewPersonAvatarUrl(e.target.value)}
                          />
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                              if (!newPersonName.trim()) return;
                              const avatar = newPersonAvatarUrl.trim();
                              updateSection(selectedSection.id, {
                                persons: [
                                  ...(selectedSection.persons ?? []),
                                  {
                                    name: newPersonName.trim(),
                                    role: newPersonRole.trim() || "Actor",
                                    ...(avatar ? { avatarUrl: avatar } : {}),
                                  },
                                ],
                              });
                              setNewPersonName("");
                              setNewPersonAvatarUrl("");
                            }}
                          >
                            Add Person
                          </Button>
                        </div>
                        {(selectedSection.persons ?? []).map((p, idx) => (
                          <div key={`${p.name}-${idx}`} className="exp-picker-row">
                            <span>{p.name} ({p.role})</span>
                            <button
                              type="button"
                              className="admin-header-chip-btn"
                              onClick={() =>
                                updateSection(selectedSection.id, {
                                  persons: (selectedSection.persons ?? []).filter((_, i) => i !== idx),
                                })
                              }
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    </div>

                    <div className="exp-props-panel" hidden={propsTab !== "data"}>
                    {selectedSection.type === "persons_card_rail" ? (
                      <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--text-muted)" }}>
                        This widget is populated from Cast &amp; Crew cards. Add or remove people in
                        the <strong>Content</strong> or <strong>Media</strong> tab.
                      </p>
                    ) : selectedSection.type === "genre_tag_widget" ||
                      selectedSection.type === "category_filter_bar" ? (
                      <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--text-muted)" }}>
                        This widget is populated from Genres &amp; Tags. Configure them in the{" "}
                        <strong>Content</strong> or <strong>Media</strong> tab.
                      </p>
                    ) : (
                      <label style={{ display: "grid", gap: "4px" }}>
                        <span>
                          {selectedSection.type === "live_tv_guide"
                            ? "Channel source collection (optional; empty = all channels)"
                            : selectedSection.type === "continue_watching"
                              ? "Fallback collection (optional; auto-populated when signed in)"
                              : "Bind Catalog Collection (optional)"}
                        </span>
                        <select
                          value={selectedSection.collectionId ?? ""}
                          onChange={(e) =>
                            updateSection(selectedSection.id, {
                              collectionId: e.target.value || null,
                            })
                          }
                        >
                          <option value="">
                            {selectedSection.type === "live_tv_guide"
                              ? "All Live TV channels"
                              : "Manual Title Placement"}
                          </option>
                          {collections.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.title} ({c.titleIds.length} titles)
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {selectedSection.type === "live_tv_guide" ? (
                      <div style={{ display: "grid", gap: "8px", marginTop: "10px" }}>
                        <strong>Channel selection (optional)</strong>
                        {liveChannelTitles.length === 0 ? (
                          <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-muted)" }}>
                            No live_tv titles loaded. Leave empty to use all channels, or bind a
                            collection above.
                          </p>
                        ) : (
                          <div className="exp-picker-list">
                            {liveChannelTitles.map((t) => {
                              const pinned = (selectedSection.titleIds ?? []).includes(t.id);
                              return (
                                <label key={t.id} className="exp-picker-row">
                                  <span>
                                    {t.title}
                                    {t.channelNumber ? ` (${t.channelNumber})` : ""}
                                  </span>
                                  <input
                                    type="checkbox"
                                    aria-label={`Include channel ${t.title}`}
                                    checked={pinned}
                                    onChange={(e) => {
                                      const current = selectedSection.titleIds ?? [];
                                      updateSection(selectedSection.id, {
                                        titleIds: e.target.checked
                                          ? [...current, t.id]
                                          : current.filter((id) => id !== t.id),
                                      });
                                    }}
                                  />
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : null}
                    </div>
                  </>
                )}

                {/* Visual Media & Metadata Link Picker (scoped to the active widget type) */}
                {propsTab === "media" ? (
                selectedSection?.type === "persons_card_rail" ? (
                <div
                  data-testid="exp-persons-media-picker"
                  style={{ borderTop: "1px solid var(--border)", paddingTop: "10px", display: "grid", gap: "8px" }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                    <strong>Person / Cast &amp; Crew Library</strong>
                    <Link href="/content/persons" className="admin-header-chip-btn">
                      Manage Persons
                    </Link>
                  </div>
                  <Input
                    label="Search persons"
                    name="pickerPersonQuery"
                    value={personQuery}
                    onChange={(e) => setPersonQuery(e.target.value)}
                    placeholder="Filter by name or known as..."
                  />
                  {filteredPersonsCatalog.length === 0 ? (
                    <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-muted)" }}>
                      No matching persons found — add people in Content → Persons or manually in the
                      Content tab.
                    </p>
                  ) : (
                    <div className="exp-picker-list">
                      {filteredPersonsCatalog.map((person) => {
                        const existing = selectedSection.persons ?? [];
                        const added = existing.some(
                          (entry) => entry.name.toLowerCase() === person.name.toLowerCase(),
                        );
                        return (
                          <div key={person.id} className="exp-picker-row">
                            <div>
                              <strong>{person.name}</strong>{" "}
                              {person.knownAs ? (
                                <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>
                                  ({person.knownAs})
                                </span>
                              ) : null}
                            </div>
                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={() => {
                                  if (added) {
                                    updateSection(selectedSection.id, {
                                      persons: existing.filter(
                                        (entry) => entry.name.toLowerCase() !== person.name.toLowerCase(),
                                      ),
                                    });
                                    return;
                                  }
                                  updateSection(selectedSection.id, {
                                    persons: [
                                      ...existing,
                                      {
                                        name: person.name,
                                        role: person.knownAs?.trim() || "Actor",
                                        ...(person.thumbnailUrl ? { avatarUrl: person.thumbnailUrl } : {}),
                                      },
                                    ],
                                  });
                                }}
                              >
                                {added ? "Remove" : "+ Person"}
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                ) : selectedSection?.type === "genre_tag_widget" ||
                  selectedSection?.type === "category_filter_bar" ? (
                <div
                  data-testid="exp-taxonomy-media-picker"
                  style={{ borderTop: "1px solid var(--border)", paddingTop: "10px", display: "grid", gap: "8px" }}
                >
                  <strong>Genres &amp; Tags Library</strong>
                  <Input
                    label="Filter genres & tags"
                    name="pickerTaxonomyQuery"
                    value={taxonomyQuery}
                    onChange={(e) => setTaxonomyQuery(e.target.value)}
                    placeholder="Search genres or tags..."
                  />
                  {filteredGenresCatalog.length === 0 && filteredTagsCatalog.length === 0 ? (
                    <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-muted)" }}>
                      No matching genres or tags loaded — enter comma-separated values in the Content
                      tab.
                    </p>
                  ) : (
                    <div className="exp-picker-list">
                      {filteredGenresCatalog.map((genre) => {
                        const current = selectedSection.genres ?? [];
                        const active = current.some(
                          (g) => g.toLowerCase() === genre.name.toLowerCase(),
                        );
                        return (
                          <div key={`genre-${genre.id}`} className="exp-picker-row">
                            <div>
                              <strong>{genre.name}</strong>{" "}
                              <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>
                                (Genre)
                              </span>
                            </div>
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() =>
                                updateSection(selectedSection.id, {
                                  genres: active
                                    ? current.filter((g) => g.toLowerCase() !== genre.name.toLowerCase())
                                    : [...current, genre.name],
                                })
                              }
                            >
                              {active ? "Remove" : "+ Genre"}
                            </Button>
                          </div>
                        );
                      })}
                      {filteredTagsCatalog.map((tag) => {
                        const current = selectedSection.tags ?? [];
                        const active = current.some(
                          (t) => t.toLowerCase() === tag.name.toLowerCase(),
                        );
                        return (
                          <div key={`tag-${tag.id}`} className="exp-picker-row">
                            <div>
                              <strong>{tag.name}</strong>{" "}
                              <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>
                                (Tag)
                              </span>
                            </div>
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() =>
                                updateSection(selectedSection.id, {
                                  tags: active
                                    ? current.filter((t) => t.toLowerCase() !== tag.name.toLowerCase())
                                    : [...current, tag.name],
                                })
                              }
                            >
                              {active ? "Remove" : "+ Tag"}
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                ) : (
                <div style={{ borderTop: "1px solid var(--border)", paddingTop: "10px", display: "grid", gap: "8px" }}>
                  <strong>
                    {selectedSection?.type === "live_tv_guide"
                      ? "Live TV Channel Picker"
                      : selectedSection?.type === "tvshow_season" ||
                          selectedSection?.type === "tvshow_tab"
                        ? "TV Series & Episode Picker"
                        : "Media Library Picker & Metadata"}
                  </strong>
                  <div style={{ display: "grid", gap: "6px" }}>
                    <Input
                      label="Search catalog titles to place"
                      name="pickerQuery"
                      value={titleQuery}
                      onChange={(e) => setTitleQuery(e.target.value)}
                      placeholder="Filter by title or slug..."
                    />
                    {selectedSection?.type !== "live_tv_guide" ? (
                    <label style={{ display: "grid", gap: "4px" }}>
                      <span>Filter by type</span>
                      <select
                        value={titleTypeFilter}
                        onChange={(e) => setTitleTypeFilter(e.target.value)}
                      >
                        <option value="all">
                          {selectedSection?.type === "tvshow_season" ||
                          selectedSection?.type === "tvshow_tab"
                            ? "All TV Types"
                            : "All Media Types"}
                        </option>
                        {selectedSection?.type === "tvshow_season" ||
                        selectedSection?.type === "tvshow_tab" ? (
                          <>
                            <option value="series">TV Series</option>
                            <option value="season">Season</option>
                            <option value="episode">Episode</option>
                          </>
                        ) : (
                          <>
                            <option value="movie">Movie</option>
                            <option value="series">TV Series</option>
                            <option value="season">Season</option>
                            <option value="episode">Episode</option>
                            <option value="short">Short / Video</option>
                            <option value="trailer">Trailer</option>
                            <option value="audio">Audio</option>
                            <option value="live_tv">Live TV</option>
                          </>
                        )}
                      </select>
                    </label>
                    ) : null}
                  </div>

                  {filteredCatalogTitles.length === 0 ? (
                    <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-muted)" }}>
                      No matching titles loaded — create titles in Content Studio or use raw UUIDs.
                    </p>
                  ) : (
                    <div className="exp-picker-list">
                      {filteredCatalogTitles.map((t) => {
                        const unpublished = t.editorialStatus && t.editorialStatus !== "published";
                        return (
                          <div key={t.id} className="exp-picker-row">
                            <div>
                              <strong>{t.title}</strong>{" "}
                              <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>
                                ({t.type} · {t.maturityRating})
                              </span>
                              {unpublished ? (
                                <span className="exp-dr002-badge" style={{ marginLeft: "6px" }}>
                                  Unpublished · {t.editorialStatus}
                                </span>
                              ) : null}
                            </div>
                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={() => {
                                  setHeroTitleId(t.id);
                                  if (
                                    selectedSection &&
                                    (HERO_WIDGET_TYPES.has(selectedSection.type) ||
                                      selectedSection.type === "promo_banner")
                                  ) {
                                    assignTitleToActiveSection(t.id);
                                  }
                                }}
                              >
                                Set Hero
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={() => assignTitleToActiveSection(t.id)}
                              >
                                + Section
                              </Button>
                              <Link href={`/content/${t.id}`} className="admin-header-chip-btn">
                                Edit Metadata
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                )
                ) : null}
              </div>
            </Card>

            <div id="history">
              <details className="exp-history-details">
                <summary className="exp-history-summary">
                  <span>Version History &amp; Rollback</span>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                    {historyVersions.length} snapshot{historyVersions.length === 1 ? "" : "s"}
                  </span>
                </summary>
                <div className="exp-history-body">
                  {historyVersions.length === 0 ? (
                    <p style={{ margin: 0, color: "var(--text-muted)" }}>
                      No saved snapshots for /{pageSlug} ({platform}) yet.
                    </p>
                  ) : (
                    <div style={{ display: "grid", gap: "8px" }}>
                      {historyVersions.map((ver) => (
                        <div key={ver.id} className="exp-history-row">
                          <div>
                            <strong>v{ver.version}</strong>{" "}
                            <span className={`admin-status-pill admin-status-pill--${ver.status === "published" ? "live" : "partial"}`}>
                              {ver.status}
                            </span>
                            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                              {ver.platform} · {new Date(ver.createdAt).toLocaleString()}
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={busy}
                            onClick={() => void handleRollback(ver.id)}
                          >
                            Restore v{ver.version}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </details>
            </div>
          </div>
        </div>
        {previewOpen ? (
          <div
            className="exp-device-preview-modal-backdrop"
            onClick={() => setPreviewOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Device layout preview"
              className="exp-device-preview-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="admin-popover-head" style={{ marginBottom: "12px" }}>
                <strong>Device Layout Preview</strong>
                <div
                  className="exp-device-icon-group"
                  role="group"
                  aria-label="Preview viewport mode"
                >
                  {([
                    { id: "desktop", label: "Desktop preview", Icon: MonitorDeviceIcon },
                    { id: "mobile", label: "Mobile preview", Icon: MobileDeviceIcon },
                    { id: "tablet", label: "Tablet preview", Icon: TabletDeviceIcon },
                    { id: "tv", label: "TV preview", Icon: TvDeviceIcon },
                  ] as const).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      className={`admin-icon-action${previewDevice === id ? " admin-icon-action--cta" : ""}`}
                      aria-label={label}
                      aria-pressed={previewDevice === id}
                      title={label}
                      data-hint={label}
                      data-hint-pos="bottom"
                      onClick={() => setPreviewDevice(id)}
                    >
                      <Icon />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="admin-icon-action"
                  aria-label="Close device preview"
                  title="Close device preview"
                  onClick={() => setPreviewOpen(false)}
                >
                  ×
                </button>
              </div>

              {loadingExperience ? (
                <div aria-busy="true" style={{ display: "grid", gap: "8px" }}>
                  <Skeleton height={48} />
                  <Skeleton height={48} />
                </div>
              ) : loadError ? (
                <div style={{ display: "grid", gap: "10px" }}>
                  <Toast tone="danger" message={loadError} />
                  <div>
                    <Button variant="secondary" onClick={() => void loadWorkspace({ explicitQuery: false })}>
                      Retry Loading Experience
                    </Button>
                  </div>
                </div>
              ) : previewDevice === "tv" ? (
                <div className="tv-safe-frame" data-testid="device-preview-tv">
                  <strong>10-Foot TV Safe-Area Preview (5% overscan margin · D-Pad Focus)</strong>
                  {activePreviewSections.length === 0 ? (
                    <p style={{ margin: 0 }}>No TV rails published yet.</p>
                  ) : (
                    activePreviewSections.map((sec) => {
                      const items = resolvePreviewItemsForSection(sec, titlesById, collectionsById);
                      return (
                        <div key={sec.id} style={{ display: "grid", gap: "8px" }}>
                          <div>
                            <strong>{sec.title}</strong>{" "}
                            <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>
                              ({SECTION_TYPE_META[sec.type].badge})
                            </span>
                          </div>
                          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                            {items.map((item) => (
                              <div key={item.id} className="tv-focus-card" tabIndex={0}>
                                <strong>{item.title}</strong>
                                <div style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>
                                  16:9 TV Card · {item.maturityRating}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : (
                <div
                  data-testid={`device-preview-${previewDevice}`}
                  className={
                    previewDevice === "mobile"
                      ? "exp-device-frame exp-device-frame--mobile"
                      : previewDevice === "tablet"
                        ? "exp-device-frame exp-device-frame--tablet"
                        : "exp-device-frame exp-device-frame--desktop"
                  }
                >
                  <p style={{ margin: 0, color: "var(--text-muted)" }}>
                    Rendering {previewDevice} layout preview for /{pageSlug} ({activePreviewSections.length} section(s))
                  </p>
                  {(() => {
                    const heroSection = activePreviewSections.find(
                      (s) => s.type === "main_banner" || s.type === "hero_banner",
                    );
                    if (heroSection) {
                      const previewItems = resolvePreviewItemsForSection(
                        heroSection,
                        titlesById,
                        collectionsById,
                      );
                      const firstItem = heroSection.items[0];
                      const previewSection: ExperienceSectionDto = {
                        ...heroSection,
                        items: firstItem
                          ? heroSection.items
                          : previewItems
                              .map((item) => item.id)
                              .map((id) => titlesById.get(id))
                              .filter((t): t is TitleDetailDto => Boolean(t))
                              .map((t) => ({
                                id: t.id,
                                slug: t.slug,
                                type: t.type,
                                title: t.title,
                                synopsis: t.synopsis ?? null,
                                maturityRating: t.maturityRating,
                              })),
                      };
                      return (
                        <div data-testid="exp-preview-hero-banner">
                          <MainHeroBanner section={previewSection} />
                        </div>
                      );
                    }
                    return heroCatalogTitle ? (
                      <div className="exp-preview-hero">
                        <span className="exp-section-type-badge">HERO</span>
                        <strong>{heroCatalogTitle.title}</strong>
                      </div>
                    ) : null;
                  })()}
                  {(() => {
                    const sliderSection = activePreviewSections.find(
                      (s) => s.type === "main_card_slider" || s.type === "hero_carousel",
                    );
                    if (!sliderSection) return null;
                    const previewItems = resolvePreviewItemsForSection(
                      sliderSection,
                      titlesById,
                      collectionsById,
                    );
                    const previewSection: ExperienceSectionDto = {
                      ...sliderSection,
                      items:
                        sliderSection.items.length > 0
                          ? sliderSection.items
                          : previewItems
                              .map((item) => item.id)
                              .map((id) => titlesById.get(id))
                              .filter((t): t is TitleDetailDto => Boolean(t))
                              .map((t) => ({
                                id: t.id,
                                slug: t.slug,
                                type: t.type,
                                title: t.title,
                                synopsis: t.synopsis ?? null,
                                maturityRating: t.maturityRating,
                              })),
                    };
                    return (
                      <div data-testid="exp-preview-card-slider">
                        <MainCardSlider section={previewSection} />
                      </div>
                    );
                  })()}
                  {activePreviewSections.length === 0 ? (
                    <p style={{ margin: 0 }}>No sections configured yet.</p>
                  ) : (
                    <ul style={{ margin: 0, paddingLeft: "18px", display: "grid", gap: "8px" }}>
                      {activePreviewSections.map((sec) => {
                        const items = resolvePreviewItemsForSection(
                          sec,
                          titlesById,
                          collectionsById,
                        );
                        return (
                          <li key={sec.id}>
                            <strong>{sec.title || SECTION_TYPE_META[sec.type].label}</strong>{" "}
                            <span style={{ color: "var(--text-muted)" }}>
                              [{SECTION_TYPE_META[sec.type].badge}]
                            </span>{" "}
                            — {items.length} item(s)
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </AdminShell>
  );
}
