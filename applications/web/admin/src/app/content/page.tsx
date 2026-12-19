"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type JSX,
} from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ContentCollectionDto,
  TitleDetailDto,
  TitleType,
} from "@tongdontv/react-shared-models";
import {
  BadgeTag,
  Button,
  Card,
  CoverCard,
  FooterMetaStrip,
  Input,
  Skeleton,
  Toast,
  ViewModeToggle,
  type StudioViewMode,
} from "@tongdontv/react-design-system";
import {
  CheckPublishIcon,
  EditPencilIcon,
  EyePreviewIcon,
  FilterSlidersIcon,
  TrashDeleteIcon,
} from "@/components/admin-icons";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import {
  EDITORIAL_STATUSES,
  MATURITY_RATINGS,
  resolveMediaLibrary,
  parseCastCrewLines,
  parseCsvList,
  statusBadgeTone,
} from "@/lib/content-helpers";
import { CsvImportWizard } from "@/components/import/csv-import-wizard";
import { ProviderImportWizard } from "@/components/import/provider-import-wizard";
import { useBookmarkableFilters } from "@/lib/url-filters";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const DEFAULT_CONTENT_FILTERS = {
  q: "",
  status: "all",
  type: "all",
  maturity: "all",
};

export function ContentStudioPageInner(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const pathname = usePathname();
  // ?section=import|create and ?source=tmdb|omdb|csv deep-links (sidebar
  // Import/Create entries + legacy /content/import redirects) scroll to the
  // right section and preselect the import source.
  const searchParams = useSearchParams();
  // CR-032: one parameterized library per media (Movies at /content).
  const library = resolveMediaLibrary(pathname ?? "/content");
  const { filters, setFilter, resetFilters } = useBookmarkableFilters(DEFAULT_CONTENT_FILTERS);

  const [titles, setTitles] = useState<TitleDetailDto[]>([]);
  // Deep-scan fix: real server pagination (was hard-coded page 1 / limit 50).
  const [page, setPage] = useState(1);
  const [totalTitles, setTotalTitles] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const PAGE_LIMIT = 50;
  const [loadingTitles, setLoadingTitles] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [advancedFilterOpen, setAdvancedFilterOpen] = useState(false);
  const [viewMode, setViewMode] = useState<StudioViewMode>("list");

  const [slug, setSlug] = useState("");
  const [titleText, setTitleText] = useState("");
  const [createType, setCreateType] = useState<TitleType>(library.defaultCreateType);
  useEffect(() => {
    setCreateType(library.defaultCreateType);
    setSelectedIds([]);
    setPendingDelete(null);
    setBulkDeleteConfirmOpen(false);
    setPage(1);
  }, [library.id, library.defaultCreateType]);
  const [parentTitleId, setParentTitleId] = useState("");
  const [maturityRating, setMaturityRating] = useState("pg13");
  const [synopsis, setSynopsis] = useState("");
  const [genresText, setGenresText] = useState("");
  const [castCrewText, setCastCrewText] = useState("");
  const [relatedIdsText, setRelatedIdsText] = useState("");

  // CR-032 delete confirms: title pending single delete + bulk pending flag.
  const [pendingDelete, setPendingDelete] = useState<TitleDetailDto | null>(null);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Per-library Import section (CR-032 follow-up): source tab state for the
  // embedded wizards. The wizards are scoped to this library's types.
  const [importSource, setImportSource] = useState<"tmdb" | "omdb" | "csv">("tmdb");

  // Sidebar Import/Create deep-links: ?section=import|create (+ optional
  // ?source=tmdb|omdb|csv from legacy redirects) preselects the source tab
  // and scrolls to the matching section once on mount / param change.
  useEffect(() => {
    const sourceParam = searchParams?.get("source");
    if (sourceParam === "omdb" || sourceParam === "csv" || sourceParam === "tmdb") {
      setImportSource(sourceParam);
    }
    const section = searchParams?.get("section");
    const anchor =
      section === "create"
        ? "create-editorial-draft"
        : section === "import"
          ? "library-import"
          : null;
    if (anchor) {
      document.getElementById(anchor)?.scrollIntoView({ block: "start" });
    }
  }, [searchParams]);

  const [collections, setCollections] = useState<ContentCollectionDto[]>([]);
  const [collectionsLoaded, setCollectionsLoaded] = useState(false);
  const [loadingCollections, setLoadingCollections] = useState(false);
  const [savingCollection, setSavingCollection] = useState(false);
  const [editingCollection, setEditingCollection] = useState<ContentCollectionDto | null>(null);
  const [collectionTitle, setCollectionTitle] = useState("");
  const [collectionSlug, setCollectionSlug] = useState("");
  const [collectionKind, setCollectionKind] = useState("genre");
  const [collectionSortOrder, setCollectionSortOrder] = useState("1");
  const [collectionTitleIdsCsv, setCollectionTitleIdsCsv] = useState("");

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refreshTitles = useCallback(async () => {
    setLoadingTitles(true);
    setLoadError(null);
    try {
      const res = await createAdminApiClient().adminListTitles({
        type: library.types.join(","),
        page,
        limit: PAGE_LIMIT,
      });
      setTitles(res.data);
      setTotalTitles(res.pagination.total);
      setTotalPages(res.pagination.pages);
      if (page > res.pagination.pages && res.pagination.pages > 0) setPage(res.pagination.pages);
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError ? err.message : "Unable to load editorial titles.",
      );
    } finally {
      setLoadingTitles(false);
    }
  }, [library.types, page]);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    setLoadingTitles(true);
    setLoadError(null);
    createAdminApiClient()
      .adminListTitles({ type: library.types.join(","), page, limit: PAGE_LIMIT })
      .then((res) => {
        if (!active) return;
        setTitles(res.data);
        setTotalTitles(res.pagination.total);
        setTotalPages(res.pagination.pages);
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof ApiClientError ? err.message : "Unable to load editorial titles.",
          );
        }
      })
      .finally(() => {
        if (active) setLoadingTitles(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken, library.types, page]);

  const filteredTitles = useMemo(() => {
    const query = filters.q.trim().toLowerCase();
    return titles.filter((item) => {
      if (query) {
        const hay = `${item.title} ${item.slug} ${item.synopsis ?? ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      if (
        filters.status !== "all" &&
        (item.editorialStatus ?? "draft") !== filters.status
      ) {
        return false;
      }
      if (filters.type !== "all" && item.type !== filters.type) return false;
      if (filters.maturity !== "all" && item.maturityRating !== filters.maturity) return false;
      return true;
    });
  }, [titles, filters]);

  const advancedFilterCount =
    (filters.type !== "all" ? 1 : 0) + (filters.maturity !== "all" ? 1 : 0);

  const allVisibleSelected =
    filteredTitles.length > 0 && filteredTitles.every((t) => selectedIds.includes(t.id));

  function toggleSelectAllVisible() {
    if (allVisibleSelected) {
      const visibleIds = new Set(filteredTitles.map((t) => t.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.has(id)));
      return;
    }
    setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredTitles.map((t) => t.id)])));
  }

  function toggleSelected(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function loadCollections() {
    setErrorMessage(null);
    setLoadingCollections(true);
    try {
      const res = await createAdminApiClient().adminListCollections();
      setCollections(res.data);
      setCollectionsLoaded(true);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to load collections.",
      );
    } finally {
      setLoadingCollections(false);
    }
  }

  async function handleSaveCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!collectionTitle.trim() || !collectionSlug.trim()) {
      setErrorMessage("Collection title and slug are required.");
      return;
    }
    const payload = {
      slug: collectionSlug.trim(),
      title: collectionTitle.trim(),
      kind: collectionKind.trim() || "genre",
      sortOrder: Number.parseInt(collectionSortOrder, 10) || 0,
      isActive: true,
      titleIds: parseCsvList(collectionTitleIdsCsv),
    };
    setSavingCollection(true);
    try {
      if (editingCollection) {
        const res = await createAdminApiClient().adminUpdateCollection(
          editingCollection.id,
          payload,
        );
        setCollections((prev) =>
          prev.map((c) => (c.id === editingCollection.id ? res.data : c)),
        );
        setStatusMessage(`Updated collection ${res.data.title}.`);
        setEditingCollection(null);
      } else {
        const res = await createAdminApiClient().adminCreateCollection(payload);
        setCollections((prev) => [...prev, res.data]);
        setCollectionsLoaded(true);
        setStatusMessage(`Created collection ${res.data.title}.`);
      }
      setCollectionTitle("");
      setCollectionSlug("");
      setCollectionTitleIdsCsv("");
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Failed to save collection.");
    } finally {
      setSavingCollection(false);
    }
  }

  async function handleDeleteCollection(col: ContentCollectionDto) {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      await createAdminApiClient().adminDeleteCollection(col.id);
      setCollections((prev) => prev.filter((c) => c.id !== col.id));
      setStatusMessage(`Deleted collection ${col.title}.`);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Delete collection failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateTitle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!slug.trim() || !titleText.trim()) {
      setErrorMessage("Slug and Title are required.");
      return;
    }
    setBusy(true);
    try {
      const genres = parseCsvList(genresText);
      const castCrew = parseCastCrewLines(castCrewText);
      const relatedTitleIds = parseCsvList(relatedIdsText);
      const created = await createAdminApiClient().adminCreateTitle({
        slug: slug.trim(),
        type: createType,
        ...(parentTitleId.trim() ? { parentTitleId: parentTitleId.trim() } : {}),
        title: titleText.trim(),
        ...(synopsis.trim() ? { synopsis: synopsis.trim() } : {}),
        maturityRating: maturityRating.trim() || "pg13",
        ...(genres.length > 0 ? { genres } : {}),
        ...(castCrew.length > 0 ? { castCrew } : {}),
        ...(relatedTitleIds.length > 0 ? { relatedTitleIds } : {}),
      });
      setStatusMessage(`Created draft title ${created.data.title}`);
      setSlug("");
      setTitleText("");
      setParentTitleId("");
      setSynopsis("");
      setGenresText("");
      setCastCrewText("");
      setRelatedIdsText("");
      await refreshTitles();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Create title failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setDeleting(true);
    try {
      await createAdminApiClient().adminDeleteTitle(pendingDelete.id);
      setStatusMessage(`Deleted ${pendingDelete.title}`);
      setPendingDelete(null);
      setSelectedIds((prev) => prev.filter((id) => id !== pendingDelete.id));
      await refreshTitles();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  // Published titles cannot be hard-deleted (server 409). The lifecycle graph
  // allows published -> draft, so this unpublishes first and then deletes in
  // one confirmed step instead of leaving editors at a dead end.
  async function handleUnpublishAndDelete() {
    if (!pendingDelete) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setDeleting(true);
    try {
      const client = createAdminApiClient();
      await client.adminTransitionTitle(pendingDelete.id, { targetStatus: "draft" });
      await client.adminDeleteTitle(pendingDelete.id);
      setStatusMessage(`Unpublished and deleted ${pendingDelete.title}`);
      setPendingDelete(null);
      setSelectedIds((prev) => prev.filter((id) => id !== pendingDelete.id));
      await refreshTitles();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Unpublish & delete failed.",
      );
    } finally {
      setDeleting(false);
    }
  }

  async function handleConfirmBulkDelete() {
    if (selectedIds.length === 0) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setDeleting(true);
    try {
      const res = await createAdminApiClient().adminBulkDeleteTitles({ ids: selectedIds });
      const deleted = res.data.filter((r) => r.status === "deleted").length;
      const blocked = res.data.filter((r) => r.status === "error");
      setBulkDeleteConfirmOpen(false);
      setStatusMessage(`Bulk delete complete: ${deleted} deleted, ${blocked.length} blocked.`);
      if (blocked.length > 0) {
        setErrorMessage(blocked.map((r) => r.error ?? r.id).join(" · "));
      }
      setSelectedIds([]);
      await refreshTitles();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Bulk delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleTransition(id: string, title: string, targetStatus: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await createAdminApiClient().adminTransitionTitle(id, { targetStatus });
      setTitles((prev) => prev.map((t) => (t.id === id ? { ...t, ...res.data } : t)));
      setStatusMessage(`Title ${title} moved to ${targetStatus}.`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        const blockers = Array.isArray(err.details?.blockers)
          ? ` (${err.details.blockers.join(", ")})`
          : "";
        setErrorMessage(`${err.message}${blockers}`);
      } else {
        setErrorMessage("Transition failed.");
      }
    }
  }

  async function handleBulkSubmitReview() {
    if (selectedIds.length === 0) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    let succeeded = 0;
    let blocked = 0;
    const blockerNotes: string[] = [];

    for (const id of selectedIds) {
      try {
        await createAdminApiClient().adminTransitionTitle(id, { targetStatus: "review" });
        succeeded += 1;
      } catch (err) {
        blocked += 1;
        if (err instanceof ApiClientError) {
          blockerNotes.push(`${id}: ${err.message}`);
        }
      }
    }

    setBusy(false);
    setSelectedIds([]);
    // Deep-scan fix: reload so statuses reflect the transitions just applied.
    await refreshTitles();
    setStatusMessage(`Bulk transition: ${succeeded} succeeded, ${blocked} blocked.`);
    if (blockerNotes.length > 0) {
      setErrorMessage(blockerNotes.join(" · "));
    }
  }

  async function handlePreview(id: string, title: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const grant = await createAdminApiClient().adminPreviewPlayback(id, "hls");
      setPreviewUrl(grant.streamUrl);
      setStatusMessage(`Preview authorized for ${title} until ${grant.expiresAt}.`);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Preview authorization failed.");
    }
  }

  return (
    <AdminShell
      title={library.label}
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg">
        <section aria-labelledby="content-library-heading" data-testid="content-library-heading">
          <h1 id="content-library-heading" className="admin-page-title">
            {library.label}
          </h1>
          <p className="admin-page-subtitle">
            Browse, edit, and manage {library.label.toLowerCase()} titles. Use the sidebar to
            switch libraries, or <a href="#library-import">import</a> /{" "}
            <a href="#create-editorial-draft">create</a> {library.label.toLowerCase()} titles
            below.
          </p>
        </section>
        {/* StreamIt-Inspired Opposed 2-Cluster Studio Action & Filter Toolbar */}
        <section className="td-card admin-studio-toolbar" data-testid="content-toolbar">
          <div className="admin-toolbar-cluster admin-toolbar-cluster--left">
            <BadgeTag tone={selectedIds.length > 0 ? "coral" : "neutral"}>
              {selectedIds.length} selected
            </BadgeTag>
            <Button
              variant="secondary"
              disabled={selectedIds.length === 0 || busy}
              hint="Submit all selected titles for editorial review"
              onClick={() => void handleBulkSubmitReview()}
            >
              Submit Selected for Review
            </Button>
            <Button
              variant="secondary"
              disabled={selectedIds.length === 0 || busy || deleting}
              hint="Delete all selected titles (published titles are blocked)"
              onClick={() => setBulkDeleteConfirmOpen(true)}
            >
              Delete Selected ({selectedIds.length})
            </Button>
          </div>

          <div className="admin-toolbar-cluster admin-toolbar-cluster--right">
            <label htmlFor="content-status-filter" className="td-field">
              <span className="td-label">Editorial Status</span>
              <select
                id="content-status-filter"
                className="td-input"
                value={filters.status}
                onChange={(e) => setFilter("status", e.target.value)}
              >
                <option value="all">All statuses</option>
                {EDITORIAL_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>

            <Input
              label="Search titles"
              name="contentSearch"
              value={filters.q}
              onChange={(e) => setFilter("q", e.target.value)}
              placeholder="Search title, slug, synopsis"
            />

            <button
              type="button"
              className="admin-header-chip-btn"
              aria-expanded={advancedFilterOpen}
              data-hint="Open advanced catalog filters"
              onClick={() => setAdvancedFilterOpen(true)}
            >
              <FilterSlidersIcon />
              <span>Advanced Filter</span>
              {advancedFilterCount > 0 ? (
                <BadgeTag tone="coral">{advancedFilterCount}</BadgeTag>
              ) : null}
            </button>

            <a
              href="#library-import"
              className="admin-header-chip-btn"
              title={`Import ${library.label} titles`}
              data-hint={`Import ${library.label} titles`}
            >
              Import
            </a>

            <a
              href="#create-editorial-draft"
              className="admin-header-cta"
              title="Create new editorial draft"
              data-hint="Create new editorial draft"
            >
              + New Draft
            </a>
          </div>
        </section>

        {/* Slide-Over Advanced Filter Drawer (keeps main Content Library toolbar uncluttered) */}
        {advancedFilterOpen ? (
          <div className="admin-filter-drawer-backdrop">
            <div
              role="dialog"
              aria-modal="false"
              aria-label="Advanced Content Filters"
              className="admin-filter-drawer"
            >
              <div className="admin-popover-head">
                <h2 className="admin-section-title">Advanced Filter</h2>
                <button
                  type="button"
                  className="admin-close-btn"
                  aria-label="Close advanced filters"
                  data-hint="Close advanced filters"
                  onClick={() => setAdvancedFilterOpen(false)}
                >
                  ×
                </button>
              </div>

              <div className="admin-stack-md">
                <label htmlFor="content-type-filter" className="td-field">
                  <span className="td-label">Filter by type</span>
                  <select
                    id="content-type-filter"
                    className="td-input"
                    value={filters.type}
                    onChange={(e) => setFilter("type", e.target.value)}
                  >
                    <option value="all">All types</option>
                    {library.types.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>

                <label htmlFor="content-maturity-filter" className="td-field">
                  <span className="td-label">Filter by maturity</span>
                  <select
                    id="content-maturity-filter"
                    className="td-input"
                    value={filters.maturity}
                    onChange={(e) => setFilter("maturity", e.target.value)}
                  >
                    <option value="all">All ratings</option>
                    {MATURITY_RATINGS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>

              </div>

              <div className="admin-toolbar-group" style={{ justifyContent: "space-between", marginTop: "auto" }}>
                <Button variant="ghost" onClick={resetFilters}>
                  Clear filters
                </Button>
                <Button variant="secondary" onClick={() => setAdvancedFilterOpen(false)}>
                  Done
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

        {/* Structured StreamIt-Inspired Editorial Media DataTable */}
        <Card title="Editorial Catalog">
          <div className="admin-stack-md">
            <div className="admin-section-header">
              <FooterMetaStrip
                items={[
                  `Showing ${filteredTitles.length} of ${totalTitles} title(s) · page ${page} of ${Math.max(totalPages, 1)}`,
                  "Click a title or Edit to open /content/[id]",
                ]}
              />
              <ViewModeToggle value={viewMode} onChange={setViewMode} />
            </div>

            {loadingTitles ? (
              <Skeleton height={80} label="Loading editorial catalog" />
            ) : loadError ? (
              <Toast tone="danger" message={loadError} />
            ) : filteredTitles.length === 0 ? (
              <div className="admin-stack-sm">
                <p>No titles match current filters.</p>
                <div>
                  <Button variant="secondary" onClick={resetFilters}>
                    Clear title filters
                  </Button>
                </div>
              </div>
            ) : viewMode !== "list" ? (
              <div
                data-testid="content-cover-grid"
                className={viewMode === "thumbnail" ? "studio-grid-portrait" : "studio-grid-landscape"}
              >
                {filteredTitles.map((item) => (
                  <CoverCard
                    key={item.id}
                    seed={item.id}
                    orientation={viewMode === "thumbnail" ? "portrait" : "landscape"}
                    title={item.title}
                    subtitle={`${item.type} · ${item.maturityRating}`}
                    caption={item.slug}
                    topLeftBadge={
                      <BadgeTag tone={statusBadgeTone(item.editorialStatus)}>
                        {item.editorialStatus ?? "draft"}
                      </BadgeTag>
                    }
                    topRightBadge={<BadgeTag tone="neutral">v{item.version ?? 1}</BadgeTag>}
                    actions={
                      <div className="admin-action-icons">
                        <Link
                          href={`/content/${item.id}`}
                          className="admin-icon-btn"
                          aria-label={`Edit ${item.title}`}
                          title={`Edit ${item.title}`}
                          data-hint="Edit media details"
                        >
                          <EditPencilIcon />
                        </Link>
                        <button
                          type="button"
                          className="admin-icon-btn"
                          aria-label={`Preview ${item.title}`}
                          title={`Preview ${item.title}`}
                          data-hint="Preview stream"
                          onClick={() => void handlePreview(item.id, item.title)}
                        >
                          <EyePreviewIcon />
                        </button>
                        <button
                          type="button"
                          className="admin-icon-btn"
                          aria-label={`Delete ${item.title}`}
                          title={`Delete ${item.title}`}
                          data-hint="Delete title"
                          onClick={() => setPendingDelete(item)}
                        >
                          <TrashDeleteIcon />
                        </button>
                      </div>
                    }
                  />
                ))}
              </div>
            ) : (
              <div className="admin-table-scroll">
                <table className="admin-table-clean admin-media-table" data-testid="content-catalog-table">
                  <thead>
                    <tr>
                      <th scope="col" className="admin-table-check-col">
                        <input
                          type="checkbox"
                          aria-label="Select all visible titles"
                          checked={allVisibleSelected}
                          onChange={toggleSelectAllVisible}
                        />
                      </th>
                      <th scope="col">Media</th>
                      <th scope="col">Type</th>
                      {library.showParentColumn ? <th scope="col">Parent</th> : null}
                      <th scope="col">Maturity</th>
                      <th scope="col">Version</th>
                      <th scope="col">Status</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTitles.map((item) => {
                      const initials = item.title
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((w) => w[0]?.toUpperCase() ?? "")
                        .join("");
                      return (
                        <tr key={item.id}>
                          <td className="admin-table-check-col">
                            <input
                              type="checkbox"
                              aria-label={`Select ${item.title}`}
                              checked={selectedIds.includes(item.id)}
                              onChange={() => toggleSelected(item.id)}
                            />
                          </td>
                          <td>
                            <div className="admin-media-identity">
                              <div className="admin-media-thumb" aria-hidden="true">
                                <span>{initials || "TD"}</span>
                              </div>
                              <div className="admin-media-details">
                                <Link
                                  href={`/content/${item.id}`}
                                  className="admin-media-title-link"
                                >
                                  {item.title}
                                </Link>
                                {item.genres && item.genres.length > 0 ? (
                                  <span className="admin-media-genres">
                                    {item.genres.join(", ")}
                                  </span>
                                ) : null}
                                <span className="admin-media-meta">{item.slug}</span>
                              </div>
                            </div>
                          </td>
                          <td>
                            <BadgeTag tone="neutral">{item.type}</BadgeTag>
                          </td>
                          {library.showParentColumn ? (
                            <td>
                              <span className="admin-media-meta">
                                {item.parentTitleId ? item.parentTitleId.slice(0, 8) + "…" : "—"}
                              </span>
                            </td>
                          ) : null}
                          <td>
                            <span className="admin-media-meta">{item.maturityRating}</span>
                          </td>
                          <td>
                            <span className="admin-media-meta">v{item.version ?? 1}</span>
                          </td>
                          <td>
                            <BadgeTag tone={statusBadgeTone(item.editorialStatus)}>
                              {item.editorialStatus ?? "draft"}
                            </BadgeTag>
                          </td>
                          <td>
                            <div className="admin-action-icons">
                              <Link
                                href={`/content/${item.id}`}
                                className="admin-icon-btn"
                                aria-label={`Edit ${item.title}`}
                                title={`Edit ${item.title}`}
                                data-hint="Edit media details"
                                data-hint-pos="left"
                              >
                                <EditPencilIcon />
                              </Link>
                              <button
                                type="button"
                                className="admin-icon-btn"
                                aria-label={`Preview ${item.title}`}
                                title={`Preview ${item.title}`}
                                data-hint="Preview stream"
                                data-hint-pos="left"
                                onClick={() => void handlePreview(item.id, item.title)}
                              >
                                <EyePreviewIcon />
                              </button>
                              <button
                                type="button"
                                className="admin-icon-btn"
                                aria-label={`Publish ${item.title}`}
                                title={`Publish ${item.title}`}
                                data-hint="Publish live (WF-001)"
                                data-hint-pos="left"
                                onClick={() => void handleTransition(item.id, item.title, "published")}
                              >
                                <CheckPublishIcon />
                              </button>
                              <button
                                type="button"
                                className="admin-icon-btn"
                                aria-label={`Delete ${item.title}`}
                                title={`Delete ${item.title}`}
                                data-hint="Delete title"
                                data-hint-pos="left"
                                onClick={() => setPendingDelete(item)}
                              >
                                <TrashDeleteIcon />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {totalPages > 1 ? (
              <div className="admin-row-actions" data-testid="content-pagination">
                <Button
                  variant="secondary"
                  disabled={page <= 1 || loadingTitles}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous page
                </Button>
                <span className="admin-media-meta">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="secondary"
                  disabled={page >= totalPages || loadingTitles}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next page
                </Button>
              </div>
            ) : null}
          </div>
        </Card>

        {pendingDelete ? (
          <div className="admin-filter-drawer-backdrop" role="presentation">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="confirm-delete-title"
              className="admin-card"
              data-testid="confirm-delete-dialog"
              style={{ maxWidth: "480px", margin: "10vh auto" }}
              onKeyDown={(e) => {
                if (e.key === "Escape" && !deleting) setPendingDelete(null);
              }}
            >
              <h2 id="confirm-delete-title">Delete?</h2>
              <p>
                Delete <strong>{pendingDelete.title}</strong>? This permanently removes the
                title and cannot be undone.{" "}
                {pendingDelete.editorialStatus === "published"
                  ? "This title is published — unpublish it first, or use “Unpublish & delete” to do both steps."
                  : "Published titles must be unpublished first."}
              </p>
              <div className="admin-row-actions">
                <Button
                  variant="secondary"
                  disabled={deleting}
                  onClick={() => setPendingDelete(null)}
                >
                  Cancel
                </Button>
                {pendingDelete.editorialStatus === "published" ? (
                  <Button
                    variant="secondary"
                    disabled={deleting}
                    loading={deleting}
                    hint="Return the title to draft, then delete it"
                    onClick={() => void handleUnpublishAndDelete()}
                  >
                    Unpublish &amp; Delete {pendingDelete.title}
                  </Button>
                ) : null}
                <Button
                  variant="primary"
                  disabled={deleting}
                  onClick={() => void handleConfirmDelete()}
                >
                  Confirm Delete {pendingDelete.title}
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        {bulkDeleteConfirmOpen ? (
          <div className="admin-filter-drawer-backdrop" role="presentation">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="confirm-bulk-delete-title"
              className="admin-card"
              data-testid="confirm-bulk-delete-dialog"
              style={{ maxWidth: "480px", margin: "10vh auto" }}
              onKeyDown={(e) => {
                if (e.key === "Escape" && !deleting) setBulkDeleteConfirmOpen(false);
              }}
            >
              <h2 id="confirm-bulk-delete-title">Delete selected titles?</h2>
              <p>
                Permanently delete <strong>{selectedIds.length}</strong> selected titles?
                Published titles will be blocked and reported; the rest are removed.
              </p>
              <div className="admin-row-actions">
                <Button
                  variant="secondary"
                  disabled={deleting}
                  onClick={() => setBulkDeleteConfirmOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  disabled={deleting || selectedIds.length === 0}
                  onClick={() => void handleConfirmBulkDelete()}
                >
                  Confirm Delete Selected ({selectedIds.length})
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        {previewUrl ? (
          <Card title="Admin Preview Player">
            <video
              aria-label="Admin preview player"
              src={previewUrl}
              controls
              style={{ width: "100%", maxHeight: "360px", background: "#000", borderRadius: "0px" }}
            />
          </Card>
        ) : null}

        {/* Per-library Import + Create (CR-032 follow-up): every library
            carries its own Import (TMDb/OMDb/CSV, scoped to its types) and
            Create options — no separate top-level import pages. */}
        <section id="library-import" data-testid="library-import-section">
          <h2 className="admin-section-title">
            Import {library.label} titles
          </h2>
          <p className="admin-muted-small">
            Imports are scoped to the {library.label} library (
            <code>{library.types.join(", ")}</code>) and always create drafts.
          </p>
          <nav aria-label="Import source" className="admin-tabs" role="tablist">
            {(
              [
                { id: "tmdb", label: "TMDb" },
                { id: "omdb", label: "OMDb" },
                { id: "csv", label: "CSV" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`library-import-tab-${t.id}`}
                aria-selected={importSource === t.id}
                aria-controls={`library-import-panel-${t.id}`}
                className="admin-tab"
                data-active={importSource === t.id ? "true" : "false"}
                onClick={() => setImportSource(t.id)}
              >
                {t.label}
              </button>
            ))}
          </nav>
          {importSource === "tmdb" ? (
            <div
              id="library-import-panel-tmdb"
              role="tabpanel"
              aria-labelledby="library-import-tab-tmdb"
            >
              <ProviderImportWizard source="tmdb" library={library} />
            </div>
          ) : null}
          {importSource === "omdb" ? (
            <div
              id="library-import-panel-omdb"
              role="tabpanel"
              aria-labelledby="library-import-tab-omdb"
            >
              <ProviderImportWizard source="omdb" library={library} />
            </div>
          ) : null}
          {importSource === "csv" ? (
            <div
              id="library-import-panel-csv"
              role="tabpanel"
              aria-labelledby="library-import-tab-csv"
            >
              <CsvImportWizard library={library} />
            </div>
          ) : null}
        </section>

        <div className="admin-grid-2">
          <div id="create-editorial-draft">
            <Card title={`Create ${library.label} Draft`}>
              <form onSubmit={(e) => void handleCreateTitle(e)} className="admin-form-grid-2">
                <label htmlFor="create-title-type" className="td-field">
                  <span className="td-label">New title type</span>
                  <select
                    id="create-title-type"
                    className="td-input"
                    value={createType}
                    onChange={(e) => setCreateType(e.target.value as TitleType)}
                  >
                    {library.types.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <Input
                  label="Parent title ID (optional)"
                  name="parentTitleId"
                  value={parentTitleId}
                  onChange={(e) => setParentTitleId(e.target.value)}
                  placeholder="UUID of Series or Season"
                />
                <Input
                  label="Title name"
                  name="title"
                  value={titleText}
                  onChange={(e) => setTitleText(e.target.value)}
                  placeholder="Night Sky"
                />
                <Input
                  label="URL slug"
                  name="slug"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="night-sky"
                />
                <Input
                  label="Maturity rating"
                  name="maturityRating"
                  value={maturityRating}
                  onChange={(e) => setMaturityRating(e.target.value)}
                />
                <Input
                  label="Synopsis"
                  name="synopsis"
                  value={synopsis}
                  onChange={(e) => setSynopsis(e.target.value)}
                />
                <Input
                  label="Genres (comma-separated)"
                  name="genres"
                  value={genresText}
                  onChange={(e) => setGenresText(e.target.value)}
                  placeholder="sci-fi, drama"
                />
                <Input
                  label="Related Title IDs (comma-separated UUIDs)"
                  name="relatedTitleIds"
                  value={relatedIdsText}
                  onChange={(e) => setRelatedIdsText(e.target.value)}
                />
                <label htmlFor="create-cast-crew" className="td-field admin-col-span-2">
                  <span className="td-label">Cast &amp; Crew (Name:Role per line)</span>
                  <textarea
                    id="create-cast-crew"
                    rows={2}
                    className="td-input"
                    value={castCrewText}
                    onChange={(e) => setCastCrewText(e.target.value)}
                    placeholder="Aria Lin:Director"
                  />
                </label>
                <div className="admin-col-span-2">
                  <Button type="submit" loading={busy} hint="Save new draft title to catalog">
                    Create Draft Title
                  </Button>
                </div>
              </form>
            </Card>
          </div>

          <Card title="Categories & Collections">
            <div className="admin-stack-md">
              <div>
                <Button
                  variant="secondary"
                  loading={loadingCollections}
                  hint="Fetch curated genres, editorial rails & franchises"
                  onClick={() => void loadCollections()}
                >
                  Load Categories &amp; Collections
                </Button>
              </div>
              {collectionsLoaded ? (
                collections.length === 0 ? (
                  <p style={{ margin: 0 }}>No collections created yet.</p>
                ) : (
                  <ul className="admin-clean-list">
                    {collections.map((col) => (
                      <li key={col.id} className="admin-clean-list-row">
                        <span>
                          <strong>{col.title}</strong> ({col.slug} · {col.kind} ·{" "}
                          {col.titleIds.length} title(s))
                        </span>
                        <div className="admin-toolbar-group">
                          <Button
                            variant="ghost"
                            onClick={() => {
                              setEditingCollection(col);
                              setCollectionTitle(col.title);
                              setCollectionSlug(col.slug);
                              setCollectionKind(col.kind);
                              setCollectionSortOrder(String(col.sortOrder));
                              setCollectionTitleIdsCsv(col.titleIds.join(", "));
                            }}
                          >
                            Edit {col.slug}
                          </Button>
                          <Button
                            variant="ghost"
                            aria-label={`Delete collection ${col.slug}`}
                            onClick={() => void handleDeleteCollection(col)}
                          >
                            Delete
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )
              ) : null}

              <form onSubmit={(e) => void handleSaveCollection(e)} className="admin-form-grid-2">
                <Input
                  label="Collection title"
                  name="collectionTitle"
                  value={collectionTitle}
                  onChange={(e) => setCollectionTitle(e.target.value)}
                />
                <Input
                  label="Collection slug"
                  name="collectionSlug"
                  value={collectionSlug}
                  onChange={(e) => setCollectionSlug(e.target.value)}
                />
                <label htmlFor="collection-kind-select" className="td-field">
                  <span className="td-label">Collection kind</span>
                  <select
                    id="collection-kind-select"
                    className="td-input"
                    value={collectionKind}
                    onChange={(e) => setCollectionKind(e.target.value)}
                  >
                    <option value="genre">Genre</option>
                    <option value="editorial">Editorial</option>
                    <option value="franchise">Franchise</option>
                    <option value="playlist">Playlist</option>
                  </select>
                </label>
                <Input
                  label="Sort order"
                  name="collectionSortOrder"
                  type="number"
                  value={collectionSortOrder}
                  onChange={(e) => setCollectionSortOrder(e.target.value)}
                />
                <div className="admin-col-span-2">
                  <Input
                    label="Collection title IDs (comma-separated UUIDs)"
                    name="collectionTitleIds"
                    value={collectionTitleIdsCsv}
                    onChange={(e) => setCollectionTitleIdsCsv(e.target.value)}
                  />
                </div>
                <div className="admin-toolbar-group admin-col-span-2">
                  <Button type="submit" loading={savingCollection} hint="Persist collection items & order">
                    Save Collection
                  </Button>
                  {editingCollection ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setEditingCollection(null);
                        setCollectionTitle("");
                        setCollectionSlug("");
                        setCollectionTitleIdsCsv("");
                      }}
                    >
                      Cancel Collection Edit
                    </Button>
                  ) : null}
                </div>
              </form>
            </div>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}

// useSearchParams() in the inner component requires a Suspense boundary
// for static prerendering (Next.js csr-bailout rule).
export default function ContentStudioPage(): JSX.Element {
  return (
    <Suspense fallback={null}>
      <ContentStudioPageInner />
    </Suspense>
  );
}
