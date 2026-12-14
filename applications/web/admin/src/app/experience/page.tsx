"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ContentCollectionDto,
  ExperienceCardStyle,
  ExperiencePageSummaryDto,
  ExperiencePlatform,
  ExperienceSectionDto,
  ExperienceSectionType,
  ExperienceVersionSummaryDto,
  HomeExperienceDto,
  TitleDetailDto,
} from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import {
  CARD_STYLE_LABELS,
  DEFAULT_PAGE_SLUGS,
  SECTION_TYPE_META,
  asPlatformTarget,
  buildExperienceLayoutPayload,
  createSectionDraft,
  deriveInitialSections,
  resolvePreviewItemsForSection,
  sanitizePageSlug,
} from "@/lib/experience-helpers";
import { useBookmarkableFilters } from "@/lib/url-filters";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const DEFAULT_EXPERIENCE_FILTERS = {
  platform: "web",
  pageSlug: "home",
};

export default function ExperienceBuilderPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const { filters, setFilter } = useBookmarkableFilters(DEFAULT_EXPERIENCE_FILTERS);
  const platform = asPlatformTarget(filters.platform);
  const pageSlug = sanitizePageSlug(filters.pageSlug);

  const [experience, setExperience] = useState<HomeExperienceDto>({ hero: null, rails: [] });
  const [sections, setSections] = useState<ExperienceSectionDto[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [previewPlatform, setPreviewPlatform] = useState<ExperiencePlatform>(platform);
  const [customPageSlug, setCustomPageSlug] = useState("");
  const [heroTitleId, setHeroTitleId] = useState("");
  const [railTitle, setRailTitle] = useState("Featured Tonight");
  const [titleIdsCsv, setTitleIdsCsv] = useState("");

  const [catalogTitles, setCatalogTitles] = useState<TitleDetailDto[]>([]);
  const [collections, setCollections] = useState<ContentCollectionDto[]>([]);
  const [configuredPages, setConfiguredPages] = useState<ExperiencePageSummaryDto[]>([]);
  const [historyVersions, setHistoryVersions] = useState<ExperienceVersionSummaryDto[]>([]);
  const [titleQuery, setTitleQuery] = useState("");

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
    if (!q) return catalogTitles.slice(0, 12);
    return catalogTitles
      .filter((t) => t.title.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q))
      .slice(0, 12);
  }, [catalogTitles, titleQuery]);

  const pageSlugOptions = useMemo(() => {
    const set = new Set<string>([...DEFAULT_PAGE_SLUGS, pageSlug]);
    for (const p of configuredPages) {
      if (p.pageSlug) set.add(p.pageSlug);
    }
    return Array.from(set);
  }, [configuredPages, pageSlug]);

  const applyLoadedExperience = useCallback((res: HomeExperienceDto) => {
    setExperience(res);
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

  function addSection(type: ExperienceSectionType) {
    const next = createSectionDraft(type);
    setSections((prev) => [...prev, next]);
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

  function removeSection(id: string) {
    setSections((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (selectedSectionId === id) {
        setSelectedSectionId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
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
    const targetId = selectedSectionId ?? sections[0]!.id;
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
    <AdminShell title="Experience Rail Builder" requiredRoles={["content_editor", "super_admin"]}>
      <div style={{ display: "grid", gap: "16px" }}>
        <Toast
          tone="info"
          message="DR-002: Placement does not publish. Unpublished or geo-blocked titles placed into rails are filtered automatically from public APIs."
        />

        <Card title="SDUI Studio Target & Subpage Bar">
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
                  placeholder="e.g. kids-summer"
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

            <div className="exp-studio-quicklinks">
              <span className={`admin-status-pill admin-status-pill--${experience.status === "published" ? "live" : "partial"}`}>
                {(experience.status ?? "draft").toUpperCase()} · v{experience.version ?? 0}
              </span>
              <Link href="/experience/pages" className="admin-header-chip-btn">
                Pages &amp; Nav
              </Link>
              <Link href="/experience/appearance" className="admin-header-chip-btn">
                Themes &amp; Popups
              </Link>
            </div>
          </div>
        </Card>

        <div className="exp-studio-grid">
          <div style={{ display: "grid", gap: "16px" }}>
            <Card title="Homepage Rails Configuration">
              <form onSubmit={(e) => void handleSaveSubmit(e)} style={{ display: "grid", gap: "14px" }}>
                <div className="exp-hero-box">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <strong>Hero Spotlight Title</strong>
                    {heroCatalogTitle && heroCatalogTitle.editorialStatus !== "published" ? (
                      <span className="exp-dr002-badge">DR-002 · Unpublished ({heroCatalogTitle.editorialStatus})</span>
                    ) : null}
                  </div>
                  <label htmlFor="hero-title-select" style={{ display: "grid", gap: "6px" }}>
                    <span>Select Hero Title</span>
                    <select
                      id="hero-title-select"
                      value={heroTitleId}
                      onChange={(e) => setHeroTitleId(e.target.value)}
                    >
                      <option value="">No Hero Override</option>
                      {catalogTitles.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title} ({t.editorialStatus ?? "published"})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="exp-section-stack-header">
                  <strong>Typed SDUI Section Stack ({sections.length})</strong>
                  <div className="exp-add-section-bar">
                    {(
                      [
                        "hero_banner",
                        "collection_rail",
                        "continue_watching",
                        "promo_banner",
                        "collection_grid",
                        "category_filter_bar",
                      ] as ExperienceSectionType[]
                    ).map((kind) => (
                      <Button
                        key={kind}
                        type="button"
                        variant="secondary"
                        onClick={() => addSection(kind)}
                      >
                        + {SECTION_TYPE_META[kind].label}
                      </Button>
                    ))}
                  </div>
                </div>

                {sections.length === 0 ? (
                  <p style={{ margin: 0, color: "var(--text-muted)" }}>
                    No custom SDUI sections configured yet. Add a section above or use the featured rail fields below.
                  </p>
                ) : (
                  <div style={{ display: "grid", gap: "10px" }}>
                    {sections.map((section, index) => {
                      const previewItems = resolvePreviewItemsForSection(
                        section,
                        titlesById,
                        collectionsById,
                      );
                      const isSelected = selectedSectionId === section.id;
                      return (
                        <div
                          key={section.id}
                          className={`exp-section-card${isSelected ? " exp-section-card--selected" : ""}`}
                        >
                          <div className="exp-section-card-head">
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                              <span className="exp-section-type-badge">
                                #{index + 1} · {SECTION_TYPE_META[section.type].label}
                              </span>
                              <button
                                type="button"
                                className="admin-header-chip-btn"
                                onClick={() => setSelectedSectionId(section.id)}
                              >
                                {isSelected ? "Active Target" : "Target Picker Here"}
                              </button>
                            </div>
                            <div style={{ display: "flex", gap: "6px" }}>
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
                                onClick={() => removeSection(section.id)}
                                aria-label={`Remove section ${index + 1}`}
                              >
                                Remove
                              </button>
                            </div>
                          </div>

                          <div className="exp-section-fields">
                            <label style={{ display: "grid", gap: "4px" }}>
                              <span>Section heading</span>
                              <input
                                value={section.title}
                                onChange={(e) => updateSection(section.id, { title: e.target.value })}
                              />
                            </label>
                            <label style={{ display: "grid", gap: "4px" }}>
                              <span>Card style</span>
                              <select
                                value={section.cardStyle ?? "landscape_16_9"}
                                onChange={(e) =>
                                  updateSection(section.id, {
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
                          </div>

                          {section.type === "collection_rail" || section.type === "collection_grid" ? (
                            <label style={{ display: "grid", gap: "4px" }}>
                              <span>Bind Catalog Collection (optional)</span>
                              <select
                                value={section.collectionId ?? ""}
                                onChange={(e) =>
                                  updateSection(section.id, {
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
                          ) : null}

                          {section.type === "promo_banner" || section.type === "hero_banner" ? (
                            <div className="exp-section-fields">
                              <label style={{ display: "grid", gap: "4px" }}>
                                <span>Banner headline</span>
                                <input
                                  value={section.headline ?? ""}
                                  onChange={(e) =>
                                    updateSection(section.id, { headline: e.target.value })
                                  }
                                />
                              </label>
                              <label style={{ display: "grid", gap: "4px" }}>
                                <span>CTA label</span>
                                <input
                                  value={section.ctaLabel ?? ""}
                                  onChange={(e) =>
                                    updateSection(section.id, { ctaLabel: e.target.value })
                                  }
                                />
                              </label>
                            </div>
                          ) : null}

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
                    })}
                  </div>
                )}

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

            <Card title="Visual Title &amp; Collection Picker">
              <div style={{ display: "grid", gap: "12px" }}>
                <Input
                  label="Search catalog titles to place"
                  name="pickerQuery"
                  value={titleQuery}
                  onChange={(e) => setTitleQuery(e.target.value)}
                  placeholder="Filter by title or slug..."
                />
                {filteredCatalogTitles.length === 0 ? (
                  <p style={{ margin: 0, color: "var(--text-muted)" }}>
                    No catalog titles loaded yet — create or publish titles in Content Studio, or paste UUIDs directly above.
                  </p>
                ) : (
                  <div className="exp-picker-list">
                    {filteredCatalogTitles.map((t) => {
                      const unpublished = t.editorialStatus && t.editorialStatus !== "published";
                      return (
                        <div key={t.id} className="exp-picker-row">
                          <div>
                            <strong>{t.title}</strong>{" "}
                            <span style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                              ({t.type} · {t.maturityRating})
                            </span>
                            {unpublished ? (
                              <span className="exp-dr002-badge" style={{ marginLeft: "8px" }}>
                                Unpublished · {t.editorialStatus}
                              </span>
                            ) : null}
                          </div>
                          <div style={{ display: "flex", gap: "6px" }}>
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
                              + Add to Section
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </Card>
          </div>

          <div style={{ display: "grid", gap: "16px", alignContent: "start" }}>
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
                    {heroCatalogTitle ? (
                      <div className="exp-preview-hero">
                        <span className="exp-section-type-badge">HERO</span>
                        <strong>{heroCatalogTitle.title}</strong>
                      </div>
                    ) : null}
                    {activePreviewSections.length === 0 ? (
                      <p style={{ margin: 0 }}>No rails published yet.</p>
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
                              — {items.length} placed item(s)
                              {sec.type === "promo_banner" && sec.headline ? (
                                <span style={{ color: "var(--text-muted)" }}> · &ldquo;{sec.headline}&rdquo;</span>
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </Card>

            <Card title="Version History &amp; 1-Click Rollback">
              {historyVersions.length === 0 ? (
                <p style={{ margin: 0, color: "var(--text-muted)" }}>
                  No saved snapshots for /{pageSlug} ({platform}) yet. Save a draft or publish to start versioning.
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
                        <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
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
    </AdminShell>
  );
}
