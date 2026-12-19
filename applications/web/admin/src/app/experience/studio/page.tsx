"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type DragEvent, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ContentCollectionDto,
  ExperienceCardStyle,
  ExperiencePageMetaDto,
  ExperiencePageSummaryDto,
  ExperiencePlatform,
  ExperienceSectionDto,
  ExperienceSectionType,
  ExperienceVersionSummaryDto,
  HomeExperienceDto,
  TitleDetailDto,
} from "@tongdontv/react-shared-models";
import { Button, Card, Input, MainCardSlider, MainHeroBanner, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import {
  CARD_STYLE_LABELS,
  CORE_PAGE_TABS,
  DEFAULT_PAGE_SLUGS,
  HERO_WIDGET_TYPES,
  SECTION_TYPE_META,
  WIDGET_TOOLBOX,
  asPlatformTarget,
  buildExperienceLayoutPayload,
  createSectionDraft,
  deriveInitialSections,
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

export default function ExperienceStudioPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const { filters, setFilter } = useBookmarkableFilters(DEFAULT_EXPERIENCE_FILTERS);
  const platform = asPlatformTarget(filters.platform);
  const pageSlug = sanitizePageSlug(filters.pageSlug);

  const [experience, setExperience] = useState<HomeExperienceDto>({ hero: null, rails: [] });
  const [pageMeta, setPageMeta] = useState<ExperiencePageMetaDto>({});
  const [sections, setSections] = useState<ExperienceSectionDto[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [previewPlatform, setPreviewPlatform] = useState<ExperiencePlatform>(platform);
  const [customPageSlug, setCustomPageSlug] = useState("");
  const [heroTitleId, setHeroTitleId] = useState("");
  const [railTitle, setRailTitle] = useState("Featured Tonight");
  const [titleIdsCsv, setTitleIdsCsv] = useState("");
  const [widgetSearch, setWidgetSearch] = useState("");
  const [draggedWidgetType, setDraggedWidgetType] = useState<ExperienceSectionType | null>(null);
  const [draggedSectionIdx, setDraggedSectionIdx] = useState<number | null>(null);

  const [catalogTitles, setCatalogTitles] = useState<TitleDetailDto[]>([]);
  const [collections, setCollections] = useState<ContentCollectionDto[]>([]);
  const [configuredPages, setConfiguredPages] = useState<ExperiencePageSummaryDto[]>([]);
  const [historyVersions, setHistoryVersions] = useState<ExperienceVersionSummaryDto[]>([]);
  const [titleQuery, setTitleQuery] = useState("");
  const [titleTypeFilter, setTitleTypeFilter] = useState("all");
  const [newPersonName, setNewPersonName] = useState("");
  const [newPersonRole, setNewPersonRole] = useState("Actor");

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

  const filteredCatalogTitles = useMemo(() => {
    const q = titleQuery.trim().toLowerCase();
    return catalogTitles
      .filter((t) => {
        if (titleTypeFilter !== "all" && t.type !== titleTypeFilter) return false;
        if (!q) return true;
        return t.title.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q);
      })
      .slice(0, 12);
  }, [catalogTitles, titleQuery, titleTypeFilter]);

  const seriesTitles = useMemo(
    () => catalogTitles.filter((t) => t.type === "series"),
    [catalogTitles],
  );

  const pageSlugOptions = useMemo(() => {
    const set = new Set<string>([...DEFAULT_PAGE_SLUGS, pageSlug]);
    for (const p of configuredPages) {
      if (p.pageSlug) set.add(p.pageSlug);
    }
    return Array.from(set);
  }, [configuredPages, pageSlug]);

  const selectedSection = useMemo(
    () => sections.find((s) => s.id === selectedSectionId) ?? sections[0] ?? null,
    [sections, selectedSectionId],
  );

  const hasHeroAtTop = sections.length > 0 && HERO_WIDGET_TYPES.has(sections[0]!.type);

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

      const settled = await Promise.allSettled([
        client.adminListTitles({ limit: 50 }),
        client.adminListCollections(),
        client.adminListExperiencePages(platform),
        client.adminGetExperienceHistory({ platform, pageSlug }),
      ]);
      if (settled[0].status === "fulfilled" && Array.isArray(settled[0].value?.data)) {
        setCatalogTitles(settled[0].value.data);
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
    },
    [applyLoadedExperience, pageSlug, platform],
  );

  useEffect(() => {
    setPreviewPlatform(platform === "all" ? "web" : platform);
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

  function updateSection(id: string, patch: Partial<ExperienceSectionDto>) {
    setSections((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...patch } : s)),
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

  function handleCanvasDrop(e: DragEvent<HTMLElement>, dropIndex?: number) {
    e.preventDefault();
    const widgetRaw = e.dataTransfer?.getData("application/x-tongdon-widget") as ExperienceSectionType | "";
    const widgetType = widgetRaw || draggedWidgetType;
    if (widgetType) {
      addSection(widgetType, dropIndex);
      setDraggedWidgetType(null);
      return;
    }
    if (draggedSectionIdx !== null && typeof dropIndex === "number" && draggedSectionIdx !== dropIndex) {
      setSections((prev) => {
        const copy = [...prev];
        const [moved] = copy.splice(draggedSectionIdx, 1);
        if (moved) copy.splice(dropIndex, 0, moved);
        return copy;
      });
    }
    setDraggedSectionIdx(null);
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

  const effectivePreviewMode: ExperiencePlatform =
    platform === "tv" ? "tv" : previewPlatform;
  const activePreviewSections: ExperienceSectionDto[] =
    sections.length > 0 ? sections : deriveInitialSections(experience);
  const heroCatalogTitle = heroTitleId ? titlesById.get(heroTitleId) : undefined;

  return (
    <AdminShell title="3-Pane Widget Studio" requiredRoles={["content_editor", "super_admin"]}>
      <div style={{ display: "grid", gap: "14px" }}>
        <Toast
          tone="info"
          message="DR-002: Placement does not publish. Unpublished or geo-blocked titles placed into rails are filtered automatically from public APIs."
        />

        {/* Top Page Breadcrumb, Tabs, Slug, Platform & Metadata Bar */}
        <Card title="Page Context & Target Bar">
          <div style={{ display: "grid", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <Link href="/experience" className="admin-header-chip-btn">
                  ← Back to Pages
                </Link>
                <strong>{pageMeta.pageName || `/${pageSlug}`}</strong>
                <code style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>/{pageSlug}</code>
              </div>
              <div className="exp-studio-quicklinks">
                <span className={`admin-status-pill admin-status-pill--${experience.status === "published" ? "live" : "partial"}`}>
                  {(experience.status ?? "draft").toUpperCase()} · v{experience.version ?? 0}
                </span>
                <Link href="/experience/pages" className="admin-header-chip-btn">
                  Header &amp; Menus
                </Link>
                <Link href="/experience/appearance" className="admin-header-chip-btn">
                  Footer &amp; Appearance
                </Link>
              </div>
            </div>

            <div className="exp-core-page-tabs" role="navigation" aria-label="Core client pages">
              {CORE_PAGE_TABS.map((tab) => (
                <button
                  key={tab.slug}
                  type="button"
                  className="admin-tab"
                  data-active={pageSlug === tab.slug ? "true" : "false"}
                  onClick={() => setFilter("pageSlug", tab.slug)}
                >
                  {tab.label}
                </button>
              ))}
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
          <Card title="Section Toolbox">
            <div data-testid="exp-widget-toolbox" style={{ display: "grid", gap: "12px" }}>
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
                return (
                  <div key={category} style={{ display: "grid", gap: "6px" }}>
                    <div className="exp-toolbox-category">{category}</div>
                    {items.map((w) => (
                      <div
                        key={w.type}
                        draggable
                        onDragStart={(e) => {
                          setDraggedWidgetType(w.type);
                          e.dataTransfer?.setData("application/x-tongdon-widget", w.type);
                        }}
                        onDragEnd={() => setDraggedWidgetType(null)}
                        className="exp-toolbox-card"
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                            <strong style={{ fontSize: "0.86rem" }}>{w.label}</strong>
                            <span className="exp-section-type-badge">{w.badge}</span>
                          </div>
                          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                            {w.description}
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="secondary"
                          aria-label={`Add ${w.label}`}
                          onClick={() => addSection(w.type)}
                        >
                          +
                        </Button>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </Card>

          {/* MIDDLE PANE: Page Section Stack & Preview Canvas */}
          <div style={{ display: "grid", gap: "14px", alignContent: "start" }}>
            <Card title={`Page Section Stack (/${pageSlug})`}>
              <form onSubmit={(e) => void handleSaveSubmit(e)} style={{ display: "grid", gap: "12px" }}>
                {!hasHeroAtTop ? (
                  <div className="exp-hero-rule-banner">
                    <span>
                      Client rule: Every page begins with a <strong>Hero / Banner</strong> layout.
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
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleCanvasDrop(e)}
                >
                  {sections.length === 0 ? (
                    <div className="exp-canvas-empty">
                      <p style={{ margin: 0 }}>
                        Drag widgets from the Toolbox or click <strong>+</strong> to build{" "}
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
                      return (
                        <div
                          key={section.id}
                          draggable
                          onDragStart={() => setDraggedSectionIdx(index)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.stopPropagation();
                            handleCanvasDrop(e, index);
                          }}
                          className={`exp-section-card${isSelected ? " exp-section-card--selected" : ""}`}
                        >
                          <div className="exp-section-card-head">
                            <button
                              type="button"
                              className="exp-section-select-btn"
                              onClick={() => setSelectedSectionId(section.id)}
                            >
                              <span className="exp-section-type-badge">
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
                            {section.showRankNumbers ? <span>Ranked #1–10</span> : null}
                            {section.autoForSignedIn ? <span>Auto when signed in</span> : null}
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

                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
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
                </div>
              </form>
            </Card>

            <div id="preview">
              <Card title={`Device Layout Preview (${platform.toUpperCase()})`}>
              <div style={{ display: "grid", gap: "12px" }}>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }} role="group" aria-label="Preview viewport mode">
                  {(["web", "desktop", "mobile", "tv"] as ExperiencePlatform[]).map((mode) => (
                    <Button
                      key={mode}
                      type="button"
                      variant={effectivePreviewMode === mode ? "primary" : "secondary"}
                      onClick={() => {
                        setPreviewPlatform(mode);
                        if (mode !== platform) setFilter("platform", mode);
                      }}
                    >
                      {mode.toUpperCase()}
                    </Button>
                  ))}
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
                ) : effectivePreviewMode === "tv" ? (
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
                    data-testid={`device-preview-${platform}`}
                    className={
                      effectivePreviewMode === "mobile"
                        ? "exp-device-frame exp-device-frame--mobile"
                        : "exp-device-frame exp-device-frame--desktop"
                    }
                  >
                    <p style={{ margin: 0, color: "var(--text-muted)" }}>
                      Rendering {platform} layout preview for /{pageSlug} ({activePreviewSections.length} section(s))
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
              </Card>
            </div>
          </div>

          {/* RIGHT PANE: Contextual Section Properties Inspector + Media Picker + Rollback */}
          <div style={{ display: "grid", gap: "14px", alignContent: "start" }}>
            <Card title="Section Properties Inspector">
              <div data-testid="exp-properties-inspector" style={{ display: "grid", gap: "12px" }}>
                {!selectedSection ? (
                  <p style={{ margin: 0, color: "var(--text-muted)" }}>
                    Select or add a widget on the left to inspect its properties and attach media.
                  </p>
                ) : (
                  <>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                      <span className="exp-section-type-badge">
                        {SECTION_TYPE_META[selectedSection.type].label}
                      </span>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                        {selectedSection.id}
                      </span>
                    </div>

                    <Input
                      label="Section heading"
                      name="inspectorTitle"
                      value={selectedSection.title}
                      onChange={(e) => updateSection(selectedSection.id, { title: e.target.value })}
                    />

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

                    {HERO_WIDGET_TYPES.has(selectedSection.type) || selectedSection.type === "promo_banner" ? (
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
                        <Input
                          label="Headline"
                          name="inspectorHeadline"
                          value={selectedSection.headline ?? ""}
                          onChange={(e) =>
                            updateSection(selectedSection.id, { headline: e.target.value })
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
                      </div>
                    ) : null}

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
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                              if (!newPersonName.trim()) return;
                              updateSection(selectedSection.id, {
                                persons: [
                                  ...(selectedSection.persons ?? []),
                                  { name: newPersonName.trim(), role: newPersonRole.trim() || "Actor" },
                                ],
                              });
                              setNewPersonName("");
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

                    <label style={{ display: "grid", gap: "4px" }}>
                      <span>Bind Catalog Collection (optional)</span>
                      <select
                        value={selectedSection.collectionId ?? ""}
                        onChange={(e) =>
                          updateSection(selectedSection.id, {
                            collectionId: e.target.value || null,
                          })
                        }
                      >
                        <option value="">Manual Title Placement</option>
                        {collections.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title} ({c.titleIds.length} titles)
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}

                {/* Visual Media & Metadata Link Picker */}
                <div style={{ borderTop: "1px solid var(--border)", paddingTop: "10px", display: "grid", gap: "8px" }}>
                  <strong>Media Library Picker &amp; Metadata</strong>
                  <div style={{ display: "grid", gap: "6px" }}>
                    <Input
                      label="Search catalog titles to place"
                      name="pickerQuery"
                      value={titleQuery}
                      onChange={(e) => setTitleQuery(e.target.value)}
                      placeholder="Filter by title or slug..."
                    />
                    <label style={{ display: "grid", gap: "4px" }}>
                      <span>Filter by type</span>
                      <select
                        value={titleTypeFilter}
                        onChange={(e) => setTitleTypeFilter(e.target.value)}
                      >
                        <option value="all">All Media Types</option>
                        <option value="movie">Movie</option>
                        <option value="series">TV Series</option>
                        <option value="episode">Episode</option>
                        <option value="short">Short / Video</option>
                      </select>
                    </label>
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
                                onClick={() => setHeroTitleId(t.id)}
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
              </div>
            </Card>

            <div id="history">
              <Card title="Version History &amp; Rollback">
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
              </Card>
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
