"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ExperiencePageSummaryDto,
  ExperiencePlatform,
  ExperienceSectionDto,
  ExperienceStarterWidgetType,
  HomeExperienceDto,
} from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { ExperienceLayoutTransferControls } from "@/components/experience-layout-transfer";
import { createAdminApiClient } from "@/lib/api";
import {
  CARD_STYLE_LABELS,
  DEFAULT_STARTER_PAGES,
  EXPERIENCE_PLATFORMS,
  SECTION_TYPE_META,
  asPlatformTarget,
  sanitizePageSlug,
} from "@/lib/experience-helpers";
import { useAdminSessionStore } from "@/stores/admin-session-store";

type PageSortKey = "updated_desc" | "name_asc" | "slug_asc" | "version_desc";
type ViewMode = "grid" | "list" | "hierarchy";

type PageLayoutState =
  | { status: "loading" }
  | { status: "ready"; data: HomeExperienceDto }
  | { status: "error"; message: string };

function pageLayoutKey(page: Pick<ExperiencePageSummaryDto, "pageSlug" | "platform">): string {
  return `${page.pageSlug}::${page.platform}`;
}

function sectionTypeLabel(type: string): string {
  const meta = SECTION_TYPE_META[type as keyof typeof SECTION_TYPE_META];
  return meta ? `${meta.label} (${type})` : type;
}

type MetaRow = { label: string; value: string };

interface SectionComponentNode {
  key: string;
  badge: string;
  label: string;
  meta: MetaRow[];
}

/** Card component name for a bound title type (Movie Card, TV Show Card, ...). */
function cardComponentBadge(type: string): string {
  const normalized = type.trim().toLowerCase();
  switch (normalized) {
    case "movie":
      return "Movie Card";
    case "series":
      return "TV Show Card";
    case "season":
      return "Season Card";
    case "episode":
      return "Episode Card";
    case "short":
    case "clip":
      return "Short Card";
    case "video":
    case "trailer":
      return "Video Card";
    case "audio":
    case "music":
      return "Audio Card";
    default: {
      const label = normalized ? normalized[0]!.toUpperCase() + normalized.slice(1) : "Title";
      return `${label} Card`;
    }
  }
}

function titleMetadataRows(item: ExperienceSectionDto["items"][number]): MetaRow[] {
  const rows: MetaRow[] = [
    { label: "Title", value: item.title },
    { label: "Type", value: item.type },
    { label: "Maturity rating", value: item.maturityRating || "Not rated" },
    { label: "Slug", value: `/${item.slug}` },
    { label: "Title ID", value: item.id },
  ];
  if (item.genres && item.genres.length > 0) rows.push({ label: "Genres", value: item.genres.join(", ") });
  if (item.castCrew && item.castCrew.length > 0) rows.push({ label: "Cast & crew", value: `${item.castCrew.length} credit(s)` });
  if (item.synopsis) rows.push({ label: "Synopsis", value: item.synopsis });
  return rows;
}

function isBannerSectionType(type: string): boolean {
  return (
    type === "main_banner" ||
    type === "hero_banner" ||
    type === "simple_banner" ||
    type === "promo_banner"
  );
}

/** Expands a section widget into its concrete child components + metadata. */
function describeSectionComponents(section: ExperienceSectionDto): SectionComponentNode[] {
  const items = section.items ?? [];
  const components: SectionComponentNode[] = [];

  if (isBannerSectionType(section.type)) {
    const isPromo = section.type === "simple_banner" || section.type === "promo_banner";
    const badge = isPromo
      ? "Banner"
      : section.type === "hero_banner"
        ? "Hero"
        : SECTION_TYPE_META[section.type]?.badge ?? "Hero";
    const meta: MetaRow[] = [];
    if (section.layoutVariant) meta.push({ label: "Layout variant", value: section.layoutVariant });
    if (section.headline) meta.push({ label: "Headline", value: section.headline });
    if (section.subheadline) meta.push({ label: "Subheadline", value: section.subheadline });
    if (section.ctaLabel || section.ctaHref) {
      meta.push({
        label: "CTA",
        value: `${section.ctaLabel ?? "Action"}${section.ctaHref ? ` → ${section.ctaHref}` : ""}`,
      });
    }
    if (section.artworkUrl) meta.push({ label: "Artwork URL", value: section.artworkUrl });
    if (items[0]) {
      meta.push({ label: "Featured title", value: items[0].title });
      meta.push({ label: "Featured type", value: items[0].type });
      meta.push({ label: "Featured rating", value: items[0].maturityRating || "Not rated" });
      meta.push({ label: "Featured slug", value: `/${items[0].slug}` });
    } else {
      meta.push({ label: "Bound title", value: "None bound (placeholder hero/banner)" });
    }
    components.push({
      key: `${section.id}-banner`,
      badge,
      label: `${badge} component`,
      meta,
    });
    return components;
  }

  if (section.type === "genre_tag_widget" || section.type === "category_filter_bar") {
    const genres = section.genres ?? [];
    const tags = section.tags ?? [];
    for (const genre of genres) {
      components.push({
        key: `${section.id}-genre-${genre}`,
        badge: "Genre Chip",
        label: genre,
        meta: [{ label: "Filter kind", value: "Genre" }],
      });
    }
    for (const tag of tags) {
      components.push({
        key: `${section.id}-tag-${tag}`,
        badge: "Tag Chip",
        label: tag,
        meta: [{ label: "Filter kind", value: "Tag" }],
      });
    }
    return components;
  }

  if (section.type === "live_tv_guide") {
    const pinnedIds = section.titleIds ?? [];
    const meta: MetaRow[] = [
      { label: "Widget", value: "Dedicated Live TV hero + tabs + EPG guide" },
      {
        label: "Hero mode",
        value: section.layoutVariant === "pinned" ? "Pinned to first channel" : "Follow live",
      },
      {
        label: "Movies tab",
        value: (section.displayMode ?? "tabs") !== "grid" ? "On" : "Off",
      },
      {
        label: "Channel source",
        value: section.collectionId
          ? `Collection ${section.collectionId}`
          : pinnedIds.length > 0
            ? `${pinnedIds.length} selected channel(s)`
            : "All Live TV channels",
      },
    ];
    if (section.genres && section.genres.length > 0) {
      meta.push({ label: "Category filter", value: section.genres.join(", ") });
    }
    if (typeof section.maxItems === "number") {
      meta.push({ label: "Max channels", value: String(section.maxItems) });
    }
    for (const item of items) {
      meta.push({ label: "Channel", value: item.title });
    }
    components.push({
      key: `${section.id}-live-tv-guide`,
      badge: "Live TV Guide",
      label: section.title || "Live TV Guide",
      meta,
    });
    return components;
  }

  if (section.type === "persons_card_rail") {
    for (const person of section.persons ?? []) {
      components.push({
        key: `${section.id}-person-${person.name}`,
        badge: "Person Card",
        label: person.name,
        meta: [
          { label: "Name", value: person.name },
          ...(person.role ? [{ label: "Role", value: person.role }] : []),
          ...(person.avatarUrl ? [{ label: "Avatar URL", value: person.avatarUrl }] : []),
        ],
      });
    }
    return components;
  }

  // Card-based widgets: one component node per bound item, typed as Movie Card,
  // TV Show Card, Season Card, Episode Card, etc.
  const ranked = section.type === "top_ten_slider";
  const isContinue = section.type === "continue_watching";
  items.forEach((item, itemIndex) => {
    const badge = isContinue ? "Continue Watching Card" : cardComponentBadge(item.type);
    const meta = titleMetadataRows(item);
    if (ranked && section.showRankNumbers !== false) {
      meta.unshift({ label: "Rank", value: `#${itemIndex + 1}` });
    }
    components.push({
      key: `${section.id}-item-${item.id}`,
      badge,
      label: item.title,
      meta,
    });
  });
  return components;
}

function SectionHierarchyNode({
  section,
  index,
}: {
  section: ExperienceSectionDto;
  index: number;
}): JSX.Element {
  const items = section.items ?? [];
  const titleIds = section.titleIds ?? [];
  const genres = section.genres ?? [];
  const tags = section.tags ?? [];
  const persons = section.persons ?? [];
  const components = describeSectionComponents(section);
  const props: Array<{ label: string; value: string }> = [
    { label: "Widget type", value: sectionTypeLabel(section.type) },
  ];
  if (section.headline) props.push({ label: "Headline", value: section.headline });
  if (section.subheadline) props.push({ label: "Subheadline", value: section.subheadline });
  if (section.ctaLabel || section.ctaHref) {
    props.push({
      label: "CTA",
      value: `${section.ctaLabel ?? "Action"}${section.ctaHref ? ` → ${section.ctaHref}` : ""}`,
    });
  }
  if (section.collectionId) props.push({ label: "Collection binding", value: section.collectionId });
  if (items.length > 0) {
    props.push({ label: "Bound titles", value: `${items.length} title(s)` });
  } else if (titleIds.length > 0) {
    props.push({ label: "Bound title IDs", value: `${titleIds.length} id(s): ${titleIds.join(", ")}` });
  } else if (
    section.type !== "continue_watching" &&
    section.type !== "genre_tag_widget" &&
    section.type !== "category_filter_bar" &&
    section.type !== "persons_card_rail" &&
    section.type !== "live_tv_guide"
  ) {
    props.push({ label: "Bound content", value: "None bound (uses page defaults)" });
  }
  if (genres.length > 0) props.push({ label: "Genres", value: genres.join(", ") });
  if (tags.length > 0) props.push({ label: "Tags", value: tags.join(", ") });
  if (persons.length > 0) {
    props.push({ label: "Persons", value: persons.map((p) => (p.role ? `${p.name} (${p.role})` : p.name)).join(", ") });
  }
  if (section.cardStyle) {
    props.push({ label: "Card style", value: CARD_STYLE_LABELS[section.cardStyle] ?? section.cardStyle });
  }
  if (typeof section.maxItems === "number") props.push({ label: "Max items", value: String(section.maxItems) });
  if (typeof section.showRankNumbers === "boolean") {
    props.push({ label: "Rank numbers", value: section.showRankNumbers ? "On" : "Off" });
  }
  if (typeof section.autoForSignedIn === "boolean") {
    props.push({ label: "Auto for signed-in", value: section.autoForSignedIn ? "On" : "Off" });
  }
  if (section.displayMode) props.push({ label: "Display mode", value: section.displayMode });
  if (section.artworkUrl) props.push({ label: "Artwork URL", value: section.artworkUrl });

  return (
    <li className="exp-tree-item">
      <div className="exp-tree-node">
        <span className="exp-tree-order">{index + 1}</span>
        <span className="exp-tree-badge">{SECTION_TYPE_META[section.type]?.badge ?? section.type}</span>
        <strong>{section.title || "(untitled section)"}</strong>
        <code className="exp-tree-id">{section.id}</code>
      </div>
      <ul className="exp-tree-props">
        {props.map((prop) => (
          <li key={prop.label}>
            <span className="exp-tree-prop-label">{prop.label}</span>
            <span className="exp-tree-prop-value">{prop.value}</span>
          </li>
        ))}
      </ul>
      <div className="exp-tree-components-wrap">
        <div className="exp-tree-components-title">
          Components ({components.length})
        </div>
        {components.length > 0 ? (
          <ul className="exp-tree-branch exp-tree-components">
            {components.map((component) => (
              <li key={component.key} className="exp-tree-item exp-tree-component">
                <div className="exp-tree-node">
                  <span className="exp-tree-badge exp-tree-badge--component">{component.badge}</span>
                  <strong>{component.label}</strong>
                </div>
                <ul className="exp-tree-props">
                  {component.meta.map((row) => (
                    <li key={row.label}>
                      <span className="exp-tree-prop-label">{row.label}</span>
                      <span className="exp-tree-prop-value">{row.value}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        ) : (
          <div className="exp-tree-empty">
            No {section.type === "continue_watching"
              ? "continue-watching items (auto-populated for signed-in viewers)"
              : "cards bound to this section yet."}
          </div>
        )}
      </div>
    </li>
  );
}

function PageLayoutHierarchy({ layout }: { layout: HomeExperienceDto }): JSX.Element {
  const meta = layout.pageMeta;
  const sections = layout.sections ?? [];
  const rails = layout.rails ?? [];
  return (
    <ul className="exp-tree-branch">
      {meta ? (
        <li className="exp-tree-item">
          <div className="exp-tree-node">
            <span className="exp-tree-badge">Meta</span>
            <strong>{meta.pageName || "Untitled page"}</strong>
            {meta.description ? <span className="exp-tree-muted">{meta.description}</span> : null}
          </div>
        </li>
      ) : null}
      {layout.hero ? (
        <li className="exp-tree-item">
          <div className="exp-tree-node">
            <span className="exp-tree-badge">Hero</span>
            <strong>Hero title binding</strong>
            <span className="exp-tree-muted">{JSON.stringify(layout.hero)}</span>
          </div>
        </li>
      ) : null}
      <li className="exp-tree-item">
        <div className="exp-tree-node">
          <span className="exp-tree-badge">Sections</span>
          <strong>{sections.length} widget section(s) in render order</strong>
        </div>
        {sections.length > 0 ? (
          <ul className="exp-tree-branch">
            {sections.map((section, index) => (
              <SectionHierarchyNode key={section.id} section={section} index={index} />
            ))}
          </ul>
        ) : (
          <div className="exp-tree-empty">No sections configured for this page.</div>
        )}
      </li>
      {rails.length > 0 ? (
        <li className="exp-tree-item">
          <div className="exp-tree-node">
            <span className="exp-tree-badge">Rails</span>
            <strong>{rails.length} legacy rail(s)</strong>
          </div>
          <ul className="exp-tree-props">
            {rails.map((rail) => (
              <li key={rail.id}>
                <span className="exp-tree-prop-label">{rail.title}</span>
                <span className="exp-tree-prop-value">{rail.items.length} item(s)</span>
              </li>
            ))}
          </ul>
        </li>
      ) : null}
    </ul>
  );
}

function formatPageDisplayName(page: ExperiencePageSummaryDto): string {
  if (page.pageName && page.pageName.trim()) return page.pageName.trim();
  if (page.pageSlug === "home") return "Mix";
  return page.pageSlug
    .split("-")
    .map((part) => (part ? part[0]!.toUpperCase() + part.slice(1) : ""))
    .join(" ");
}

function isSafeImageUrl(raw?: string): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  return /^https?:\/\//i.test(trimmed) || trimmed.startsWith("/");
}

export default function ExperiencePagesDirectoryPage(): JSX.Element {
  const router = useRouter();
  const accessToken = useAdminSessionStore((s) => s.accessToken);

  const [pages, setPages] = useState<ExperiencePageSummaryDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all_filter");
  const [sortBy, setSortBy] = useState<PageSortKey>("updated_desc");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [hierarchyLayouts, setHierarchyLayouts] = useState<Record<string, PageLayoutState>>({});
  const [collapsedPages, setCollapsedPages] = useState<Record<string, boolean>>({});
  const requestedLayoutKeys = useRef<Set<string>>(new Set());

  // Create Page Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [newPageName, setNewPageName] = useState("");
  const [newPageSlug, setNewPageSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [newDescription, setNewDescription] = useState("");
  const [newThumbnailUrl, setNewThumbnailUrl] = useState("");
  const [newSeoTitle, setNewSeoTitle] = useState("");
  const [newPlatform, setNewPlatform] = useState<ExperiencePlatform>("web");
  const [starterWidget, setStarterWidget] = useState<ExperienceStarterWidgetType>("main_banner");
  const [initialPublish, setInitialPublish] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Delete Confirmation Modal State
  const [deleteTarget, setDeleteTarget] = useState<ExperiencePageSummaryDto | null>(null);

  const loadPages = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await createAdminApiClient().adminListExperiencePages();
      setPages(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : "Failed to load pages.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    void loadPages();
  }, [accessToken, loadPages]);

  const filteredPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = pages.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (platformFilter !== "all_filter" && p.platform !== platformFilter) return false;
      if (!q) return true;
      const name = formatPageDisplayName(p).toLowerCase();
      return (
        name.includes(q) ||
        p.pageSlug.toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === "name_asc") {
        return formatPageDisplayName(a).localeCompare(formatPageDisplayName(b));
      }
      if (sortBy === "slug_asc") {
        return a.pageSlug.localeCompare(b.pageSlug);
      }
      if (sortBy === "version_desc") {
        return b.version - a.version;
      }
      const ta = new Date(a.updatedAt ?? a.publishedAt ?? 0).getTime();
      const tb = new Date(b.updatedAt ?? b.publishedAt ?? 0).getTime();
      return tb - ta;
    });
    return sorted;
  }, [pages, searchQuery, statusFilter, platformFilter, sortBy]);

  const loadPageLayout = useCallback(
    async (page: Pick<ExperiencePageSummaryDto, "pageSlug" | "platform">, force = false) => {
      const key = pageLayoutKey(page);
      if (!force && requestedLayoutKeys.current.has(key)) return;
      requestedLayoutKeys.current.add(key);
      setHierarchyLayouts((prev) => ({ ...prev, [key]: { status: "loading" } }));
      try {
        const data = await createAdminApiClient().adminGetExperience({
          platform: asPlatformTarget(page.platform),
          pageSlug: page.pageSlug,
        });
        setHierarchyLayouts((prev) => ({ ...prev, [key]: { status: "ready", data } }));
      } catch (err) {
        requestedLayoutKeys.current.delete(key);
        setHierarchyLayouts((prev) => ({
          ...prev,
          [key]: {
            status: "error",
            message: err instanceof ApiClientError ? err.message : "Failed to load page layout.",
          },
        }));
      }
    },
    [],
  );

  useEffect(() => {
    if (viewMode !== "hierarchy") return;
    for (const page of filteredPages) {
      void loadPageLayout(page);
    }
  }, [viewMode, filteredPages, loadPageLayout]);

  function openCreateModal() {
    setNewPageName("");
    setNewPageSlug("");
    setSlugTouched(false);
    setNewDescription("");
    setNewThumbnailUrl("");
    setNewSeoTitle("");
    setNewPlatform("web");
    setStarterWidget("main_banner");
    setInitialPublish(false);
    setModalError(null);
    setCreateOpen(true);
  }

  function handleNameChange(value: string) {
    setNewPageName(value);
    if (!slugTouched) {
      setNewPageSlug(
        value
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 80),
      );
    }
  }

  async function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = newPageName.trim();
    const cleanSlug = sanitizePageSlug(newPageSlug || cleanName);
    if (!cleanName || !cleanSlug) {
      setModalError("Page Name and Slug are required.");
      return;
    }

    setBusy(true);
    setModalError(null);
    setActionError(null);
    try {
      await createAdminApiClient().adminCreateExperiencePage({
        pageName: cleanName,
        pageSlug: cleanSlug,
        ...(newDescription.trim() ? { description: newDescription.trim() } : {}),
        ...(newThumbnailUrl.trim() ? { thumbnailUrl: newThumbnailUrl.trim() } : {}),
        ...(newSeoTitle.trim() ? { seoTitle: newSeoTitle.trim() } : {}),
        platform: newPlatform,
        starterWidgetType: starterWidget,
        publish: initialPublish,
      });
      setCreateOpen(false);
      await loadPages();
      router.push(
        `/experience/studio?pageSlug=${encodeURIComponent(cleanSlug)}&platform=${encodeURIComponent(newPlatform)}`,
      );
    } catch (err) {
      setModalError(
        err instanceof ApiClientError ? err.message : "Failed to create page.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    setActionError(null);
    setStatusMessage(null);
    try {
      await createAdminApiClient().adminDeleteExperiencePage(
        deleteTarget.pageSlug,
        asPlatformTarget(deleteTarget.platform),
      );
      const removedLabel = formatPageDisplayName(deleteTarget);
      setDeleteTarget(null);
      setStatusMessage(`Deleted page "${removedLabel}" cleanly.`);
      await loadPages();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Failed to delete page.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSeedStarterPages() {
    setBusy(true);
    setActionError(null);
    setStatusMessage(null);
    const client = createAdminApiClient();
    let createdCount = 0;
    try {
      for (const tpl of DEFAULT_STARTER_PAGES) {
        try {
          await client.adminCreateExperiencePage(tpl);
          createdCount += 1;
        } catch (err) {
          if (!(err instanceof ApiClientError && err.status === 409)) {
            throw err;
          }
        }
      }
      await loadPages();
      setStatusMessage(`Seeded ${createdCount} default OTT pages.`);
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Failed to seed default pages.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell title="Pages" requiredRoles={["content_editor", "super_admin"]}>
      <div className="exp-pages-fullwidth" style={{ display: "grid", gap: "16px" }}>
        {/* Header Toolbar */}
        <Card title="App Experience Pages Directory">
          <div style={{ display: "grid", gap: "12px" }}>
            <div className="exp-pages-toolbar">
              <Input
                label="Search pages"
                name="searchPages"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by page name, slug, or description..."
              />

              <label style={{ display: "grid", gap: "4px" }}>
                <span>Status</span>
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as "all" | "published" | "draft")
                  }
                >
                  <option value="all">All Statuses</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </label>

              <label style={{ display: "grid", gap: "4px" }}>
                <span>Platform</span>
                <select
                  aria-label="Filter by platform"
                  value={platformFilter}
                  onChange={(e) => setPlatformFilter(e.target.value)}
                >
                  <option value="all_filter">All Platforms (Any)</option>
                  {EXPERIENCE_PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p === "all" ? "Universal (all)" : p.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: "grid", gap: "4px" }}>
                <span>Sort by</span>
                <select
                  aria-label="Sort pages"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as PageSortKey)}
                >
                  <option value="updated_desc">Recently Updated</option>
                  <option value="name_asc">Page Name (A–Z)</option>
                  <option value="slug_asc">Slug (A–Z)</option>
                  <option value="version_desc">Highest Version</option>
                </select>
              </label>

              <div style={{ display: "flex", gap: "6px" }} role="group" aria-label="View mode">
                <Button
                  type="button"
                  variant={viewMode === "grid" ? "primary" : "secondary"}
                  aria-pressed={viewMode === "grid"}
                  onClick={() => setViewMode("grid")}
                >
                  Grid View
                </Button>
                <Button
                  type="button"
                  variant={viewMode === "list" ? "primary" : "secondary"}
                  aria-pressed={viewMode === "list"}
                  onClick={() => setViewMode("list")}
                >
                  List View
                </Button>
                <Button
                  type="button"
                  variant={viewMode === "hierarchy" ? "primary" : "secondary"}
                  aria-pressed={viewMode === "hierarchy"}
                  onClick={() => setViewMode("hierarchy")}
                >
                  Hierarchy View
                </Button>
              </div>

              <ExperienceLayoutTransferControls
                exportLabel="Export All Layouts"
                importLabel="Import Layouts"
                onImported={loadPages}
                onStatus={(msg) => {
                  setActionError(null);
                  setStatusMessage(msg);
                }}
                onError={(msg) => {
                  setStatusMessage(null);
                  setActionError(msg);
                }}
              />

              <Button type="button" onClick={openCreateModal}>
                + New Page
              </Button>
            </div>

            {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
            {actionError ? <Toast tone="danger" message={actionError} /> : null}
          </div>
        </Card>

        {/* Pages Collection View */}
        {loading ? (
          <Card title="Loading Pages">
            <div aria-busy="true" style={{ display: "grid", gap: "10px" }}>
              <Skeleton height={56} />
              <Skeleton height={56} />
              <Skeleton height={56} />
            </div>
          </Card>
        ) : loadError ? (
          <Card title="Load Error">
            <div style={{ display: "grid", gap: "10px" }}>
              <Toast tone="danger" message={loadError} />
              <Button variant="secondary" onClick={() => void loadPages()}>
                Retry
              </Button>
            </div>
          </Card>
        ) : filteredPages.length === 0 ? (
          <Card title="No Pages Found">
            <div style={{ display: "grid", gap: "12px", justifyItems: "start" }}>
              <p style={{ margin: 0, color: "var(--text-muted)" }}>
                {pages.length === 0
                  ? "No App Experience pages have been created yet. Create a custom page or load the 5 starter OTT pages."
                  : "No pages match the active search or filters."}
              </p>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <Button type="button" onClick={openCreateModal}>
                  + New Page
                </Button>
                {pages.length === 0 ? (
                  <Button
                    type="button"
                    variant="secondary"
                    loading={busy}
                    onClick={() => void handleSeedStarterPages()}
                  >
                    Load 5 Default Pages
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setSearchQuery("");
                      setStatusFilter("all");
                      setPlatformFilter("all_filter");
                    }}
                  >
                    Clear Filters
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ) : viewMode === "hierarchy" ? (
          <Card title={`Page Hierarchy (${filteredPages.length})`}>
            <div data-testid="exp-pages-hierarchy" className="exp-hierarchy">
              <ul className="exp-tree-root">
                {filteredPages.map((pg) => {
                  const displayName = formatPageDisplayName(pg);
                  const key = pageLayoutKey(pg);
                  const domId = `exp-tree-${pg.pageSlug}-${pg.platform}`.replace(/[^a-zA-Z0-9_-]/g, "-");
                  const collapsed = collapsedPages[key] ?? false;
                  const layoutState = hierarchyLayouts[key];
                  const studioHref = `/experience/studio?pageSlug=${encodeURIComponent(pg.pageSlug)}&platform=${encodeURIComponent(pg.platform)}`;
                  return (
                    <li key={key} className="exp-tree-page" data-testid={`exp-hierarchy-page-${pg.pageSlug}-${pg.platform}`}>
                      <div className="exp-tree-page-head">
                        <button
                          type="button"
                          className="exp-tree-toggle"
                          aria-expanded={!collapsed}
                          aria-controls={domId}
                          aria-label={`${collapsed ? "Expand" : "Collapse"} ${displayName} layout hierarchy`}
                          onClick={() =>
                            setCollapsedPages((prev) => ({ ...prev, [key]: !collapsed }))
                          }
                        >
                          {collapsed ? "▸" : "▾"}
                        </button>
                        <div className="exp-tree-page-title">
                          <strong>{displayName}</strong>
                          <code>/{pg.pageSlug}</code>
                          <span className="exp-tree-badge">{pg.platform.toUpperCase()}</span>
                          <span
                            className={`admin-status-pill admin-status-pill--${pg.status === "published" ? "live" : "partial"}`}
                          >
                            {pg.status.toUpperCase()} · v{pg.version}
                          </span>
                          <span className="exp-tree-muted">{pg.sectionCount} section(s)</span>
                        </div>
                        <Link
                          href={studioHref}
                          aria-label={`Edit ${displayName}`}
                          className="admin-header-chip-btn"
                        >
                          Edit
                        </Link>
                      </div>
                      {!collapsed ? (
                        <div id={domId} className="exp-tree-page-body">
                          {!layoutState || layoutState.status === "loading" ? (
                            <div aria-busy="true" style={{ display: "grid", gap: "6px" }}>
                              <Skeleton height={22} />
                              <Skeleton height={22} />
                            </div>
                          ) : layoutState.status === "error" ? (
                            <div style={{ display: "grid", gap: "8px", justifyItems: "start" }}>
                              <Toast tone="danger" message={layoutState.message} />
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={() => void loadPageLayout(pg, true)}
                              >
                                Retry layout
                              </Button>
                            </div>
                          ) : (
                            <PageLayoutHierarchy layout={layoutState.data} />
                          )}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          </Card>
        ) : viewMode === "grid" ? (
          <div data-testid="exp-pages-grid" className="exp-pages-grid">
            {filteredPages.map((pg) => {
              const displayName = formatPageDisplayName(pg);
              const studioHref = `/experience/studio?pageSlug=${encodeURIComponent(pg.pageSlug)}&platform=${encodeURIComponent(pg.platform)}`;
              return (
                <article key={`${pg.pageSlug}-${pg.platform}`} className="exp-page-card">
                  <div style={{ display: "grid", gap: "8px" }}>
                    <div
                      className="exp-page-thumb"
                      style={
                        isSafeImageUrl(pg.thumbnailUrl)
                          ? {
                              backgroundImage: `linear-gradient(180deg, rgba(10,10,14,0.18), rgba(10,10,14,0.82)), url("${encodeURI(pg.thumbnailUrl!.trim())}")`,
                              backgroundSize: "cover",
                              backgroundPosition: "center",
                            }
                          : undefined
                      }
                    >
                      <span className="exp-page-thumb-badge">/{pg.pageSlug}</span>
                      <span className="exp-page-thumb-badge">{pg.platform.toUpperCase()}</span>
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                      <strong>{displayName}</strong>
                      <span
                        className={`admin-status-pill admin-status-pill--${pg.status === "published" ? "live" : "partial"}`}
                      >
                        {pg.status.toUpperCase()} · v{pg.version}
                      </span>
                    </div>

                    <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-muted)" }}>
                      {pg.description || `${pg.sectionCount} configured widget section(s)`}
                    </p>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", borderTop: "1px solid var(--border)", paddingTop: "10px" }}>
                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                      {pg.sectionCount} section(s)
                    </span>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <Link
                        href={studioHref}
                        aria-label={`Edit ${displayName}`}
                        className="admin-header-chip-btn"
                      >
                        Edit
                      </Link>
                      <Button
                        type="button"
                        variant="secondary"
                        aria-label={`Delete ${displayName}`}
                        onClick={() => setDeleteTarget(pg)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <Card title={`Pages (${filteredPages.length})`}>
            <div data-testid="exp-pages-table" className="exp-pages-table-wrap" style={{ overflowX: "auto" }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Page Name</th>
                    <th>Slug</th>
                    <th>Platform</th>
                    <th>Status</th>
                    <th>Version</th>
                    <th>Sections</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPages.map((pg) => {
                    const displayName = formatPageDisplayName(pg);
                    const studioHref = `/experience/studio?pageSlug=${encodeURIComponent(pg.pageSlug)}&platform=${encodeURIComponent(pg.platform)}`;
                    return (
                      <tr key={`${pg.pageSlug}-${pg.platform}`}>
                        <td>
                          <strong>{displayName}</strong>
                          {pg.description ? (
                            <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                              {pg.description}
                            </div>
                          ) : null}
                        </td>
                        <td>
                          <code>/{pg.pageSlug}</code>
                        </td>
                        <td>{pg.platform.toUpperCase()}</td>
                        <td>
                          <span
                            className={`admin-status-pill admin-status-pill--${pg.status === "published" ? "live" : "partial"}`}
                          >
                            {pg.status}
                          </span>
                        </td>
                        <td>v{pg.version}</td>
                        <td>{pg.sectionCount}</td>
                        <td>
                          <div style={{ display: "flex", gap: "8px" }}>
                            <Link
                              href={studioHref}
                              aria-label={`Edit ${displayName}`}
                              className="admin-header-chip-btn"
                            >
                              Edit
                            </Link>
                            <Button
                              type="button"
                              variant="secondary"
                              aria-label={`Delete ${displayName}`}
                              onClick={() => setDeleteTarget(pg)}
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      {/* Create New Page Modal */}
      {createOpen ? (
        <div
          className="exp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Create New Page"
        >
          <div className="exp-modal-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0, fontSize: "1.15rem" }}>Create New Page</h2>
              <button
                type="button"
                className="admin-header-chip-btn"
                onClick={() => setCreateOpen(false)}
              >
                Close
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateSubmit(e)} style={{ display: "grid", gap: "12px" }}>
              <div className="exp-section-fields">
                <Input
                  label="Page Name"
                  name="pageName"
                  value={newPageName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. Kids Zone"
                  required
                />
                <Input
                  label="Page Slug"
                  name="pageSlug"
                  value={newPageSlug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setNewPageSlug(e.target.value);
                  }}
                  placeholder="e.g. kids-zone"
                  required
                />
              </div>

              <Input
                label="Thumbnail URL"
                name="thumbnailUrl"
                value={newThumbnailUrl}
                onChange={(e) => setNewThumbnailUrl(e.target.value)}
                placeholder="https://cdn.example/page-cover.jpg"
              />

              <Input
                label="Description"
                name="description"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Editorial summary shown on page cards & metadata"
              />

              <Input
                label="SEO Title (optional)"
                name="seoTitle"
                value={newSeoTitle}
                onChange={(e) => setNewSeoTitle(e.target.value)}
                placeholder="Optional HTML title override"
              />

              <div className="exp-section-fields">
                <label style={{ display: "grid", gap: "4px" }}>
                  <span>Target Platform</span>
                  <select
                    aria-label="New page platform"
                    value={newPlatform}
                    onChange={(e) => setNewPlatform(asPlatformTarget(e.target.value))}
                  >
                    {EXPERIENCE_PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p === "all" ? "All Platforms" : p.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={{ display: "grid", gap: "4px" }}>
                  <span>Starter Hero Layout</span>
                  <select
                    aria-label="Starter hero layout"
                    value={starterWidget}
                    onChange={(e) =>
                      setStarterWidget(e.target.value as ExperienceStarterWidgetType)
                    }
                  >
                    <option value="main_banner">Main Hero Banner</option>
                    <option value="main_card_slider">Hero Card Slider</option>
                    <option value="vertical_thumbnail_banner">Vertical Thumbnail Banner</option>
                    <option value="simple_banner">Simple Promo Banner</option>
                    <option value="live_tv_guide">Live TV Guide</option>
                    <option value="blank">Blank Canvas (Add manually)</option>
                  </select>
                </label>
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={initialPublish}
                  onChange={(e) => setInitialPublish(e.target.checked)}
                />
                <span>Publish immediately (otherwise saved as Draft)</span>
              </label>

              {modalError ? <Toast tone="danger" message={modalError} /> : null}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", paddingTop: "8px" }}>
                <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={busy}>
                  Create &amp; Open Studio
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Delete Page Confirmation Modal */}
      {deleteTarget ? (
        <div
          className="exp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Delete Page"
        >
          <div className="exp-modal-card" style={{ width: "min(440px, 100%)" }}>
            <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Delete Page</h2>
            <p style={{ margin: 0, color: "var(--text-muted)" }}>
              Delete page <strong>{formatPageDisplayName(deleteTarget)}</strong> (
              <code>/{deleteTarget.pageSlug}</code> · {deleteTarget.platform}) and its saved layout snapshots?
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                loading={busy}
                onClick={() => void handleConfirmDelete()}
              >
                Confirm Delete
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </AdminShell>
  );
}
