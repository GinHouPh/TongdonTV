"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ExperiencePageSummaryDto,
  ExperiencePlatform,
  ExperienceStarterWidgetType,
} from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import {
  DEFAULT_STARTER_PAGES,
  EXPERIENCE_PLATFORMS,
  asPlatformTarget,
  sanitizePageSlug,
} from "@/lib/experience-helpers";
import { useAdminSessionStore } from "@/stores/admin-session-store";

type PageSortKey = "updated_desc" | "name_asc" | "slug_asc" | "version_desc";
type ViewMode = "grid" | "list";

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
      <div style={{ display: "grid", gap: "16px" }}>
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
              </div>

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
            <div data-testid="exp-pages-table" style={{ overflowX: "auto" }}>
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
