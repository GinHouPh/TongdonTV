"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type JSX,
} from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { TitleDetailDto } from "@tongdontv/react-shared-models";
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
  ApproveCheckIcon,
  CheckPublishIcon,
  EditPencilIcon,
  EyePreviewIcon,
  FilterSlidersIcon,
  GlobeTerritoryIcon,
  ImportDownloadIcon,
  PlusCreateIcon,
  PublishRocketIcon,
  SelectAllIcon,
  SendDraftIcon,
  SendReviewIcon,
  TrashDeleteIcon,
  TvDeviceIcon,
} from "@/components/admin-icons";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import {
  EDITORIAL_STATUSES,
  MATURITY_RATINGS,
  resolveMediaLibrary,
  statusBadgeTone,
} from "@/lib/content-helpers";
import { useBookmarkableFilters } from "@/lib/url-filters";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const DEFAULT_CONTENT_FILTERS = {
  q: "",
  status: "all",
  type: "all",
  maturity: "all",
  seriesId: "all",
  seasonId: "all",
};

function ContentStudioPageInner(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const pathname = usePathname();
  // This route is the list-only library surface (filter/action bar +
  // Editorial Catalog). Importing lives on /content/import-wizard and manual
  // creation on /content/new; legacy ?section=import|create deep-links below
  // redirect to those pages, carrying ?source= / ?library= through.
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

  // Parent TV Show / Season filter options for separated Seasons & Episodes pages.
  const [parentSeriesOptions, setParentSeriesOptions] = useState<TitleDetailDto[]>([]);
  const [parentSeasonOptions, setParentSeasonOptions] = useState<TitleDetailDto[]>([]);
  const [parentSeriesQuery, setParentSeriesQuery] = useState("");

  useEffect(() => {
    setSelectedIds([]);
    setPendingDelete(null);
    setBulkDeleteConfirmOpen(false);
    setBulkTerritoryOpen(false);
    setBulkTerritoryType("all");
    setParentSeriesQuery("");
    setPage(1);
  }, [library.id]);

  // CR-032 delete confirms: title pending single delete + bulk pending flag.
  const [pendingDelete, setPendingDelete] = useState<TitleDetailDto | null>(null);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Bulk territorial-rights editor: applies one access term (country set +
  // access type + allowed flag) to all selected titles, optionally narrowed to
  // a single media type within the current library.
  const [bulkTerritoryOpen, setBulkTerritoryOpen] = useState(false);
  const [bulkTerritoryCountries, setBulkTerritoryCountries] = useState("US, GB");
  const [bulkTerritoryAccessType, setBulkTerritoryAccessType] = useState<
    "svod" | "tvod" | "avod" | "free"
  >("svod");
  const [bulkTerritoryAllowed, setBulkTerritoryAllowed] = useState(true);
  const [bulkTerritoryType, setBulkTerritoryType] = useState<string>("all");
  const [bulkTerritoryValidUntil, setBulkTerritoryValidUntil] = useState("");

  // Legacy deep-links into the old singleton page: ?section=import routes to
  // the clean import-wizard page (carrying ?source= through), ?section=create
  // routes to the dedicated new-title page for this library.
  const sectionParam = searchParams?.get("section");
  const sourceParam = searchParams?.get("source");
  const shouldRedirectToImport = sectionParam === "import";
  const shouldRedirectToCreate = sectionParam === "create";
  // CR-037: ?section=collections deep-links land on the restored Collections
  // management page, scoped to the current library (?from=). Media edit mode
  // only assigns existing collections (CR-036 sections retained there).
  const shouldRedirectToCollections = sectionParam === "collections";
  const router = useRouter();
  useEffect(() => {
    if (shouldRedirectToImport) {
      const source =
        sourceParam === "omdb" || sourceParam === "csv" ? `&source=${sourceParam}` : "";
      router.replace(`/content/import-wizard?library=${library.id}${source}`);
    } else if (shouldRedirectToCreate) {
      router.replace(
        library.id === "live" ? "/content/live/create" : `/content/new?library=${library.id}`,
      );
    } else if (shouldRedirectToCollections) {
      router.replace(`/content/collections?from=${library.id}`);
    }
  }, [
    shouldRedirectToImport,
    shouldRedirectToCreate,
    shouldRedirectToCollections,
    sourceParam,
    router,
    library.id,
  ]);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refreshTitles = useCallback(async () => {
    setLoadingTitles(true);
    setLoadError(null);
    try {
      const parentFilter =
        library.id === "seasons" && filters.seriesId !== "all"
          ? { parentTitleId: filters.seriesId }
          : library.id === "episodes" && filters.seasonId !== "all"
            ? { parentTitleId: filters.seasonId }
            : library.id === "episodes" && filters.seriesId !== "all"
              ? { seriesId: filters.seriesId }
              : {};
      const res = await createAdminApiClient().adminListTitles({
        type: library.types.join(","),
        ...parentFilter,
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
  }, [library.id, library.types, filters.seriesId, filters.seasonId, page]);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    setLoadingTitles(true);
    setLoadError(null);
    const parentFilter =
      library.id === "seasons" && filters.seriesId !== "all"
        ? { parentTitleId: filters.seriesId }
        : library.id === "episodes" && filters.seasonId !== "all"
          ? { parentTitleId: filters.seasonId }
          : library.id === "episodes" && filters.seriesId !== "all"
            ? { seriesId: filters.seriesId }
            : {};
    createAdminApiClient()
      .adminListTitles({ type: library.types.join(","), ...parentFilter, page, limit: PAGE_LIMIT })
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
  }, [accessToken, library.id, library.types, filters.seriesId, filters.seasonId, page]);

  // Load TV Show options for Seasons/Episodes parent filter, and Seasons for Episodes.
  useEffect(() => {
    if (!accessToken || (library.id !== "seasons" && library.id !== "episodes")) {
      return;
    }
    let active = true;
    createAdminApiClient()
      .adminListTitles({ type: "series", page: 1, limit: 100 })
      .then((res) => {
        if (active) setParentSeriesOptions(res.data);
      })
      .catch(() => {
        if (active) setParentSeriesOptions([]);
      });
    return () => {
      active = false;
    };
  }, [accessToken, library.id]);

  useEffect(() => {
    if (!accessToken || library.id !== "episodes") {
      return;
    }
    let active = true;
    createAdminApiClient()
      .adminListTitles({
        type: "season",
        ...(filters.seriesId !== "all" ? { parentTitleId: filters.seriesId } : {}),
        page: 1,
        limit: 100,
      })
      .then((res) => {
        if (active) setParentSeasonOptions(res.data);
      })
      .catch(() => {
        if (active) setParentSeasonOptions([]);
      });
    return () => {
      active = false;
    };
  }, [accessToken, library.id, filters.seriesId]);

  const filteredSeriesOptions = useMemo(() => {
    const q = parentSeriesQuery.trim().toLowerCase();
    if (!q) return parentSeriesOptions;
    return parentSeriesOptions.filter((s) =>
      `${s.title} ${s.slug}`.toLowerCase().includes(q),
    );
  }, [parentSeriesOptions, parentSeriesQuery]);

  const parentTitleMap = useMemo(() => {
    const map = new Map<string, TitleDetailDto>();
    for (const s of parentSeriesOptions) map.set(s.id, s);
    for (const s of parentSeasonOptions) map.set(s.id, s);
    return map;
  }, [parentSeriesOptions, parentSeasonOptions]);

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

  const BULK_STATUS_LABEL: Record<string, string> = {
    review: "Submitted for review",
    approved: "Approved",
    published: "Published",
    draft: "Sent to draft",
  };

  async function handleBulkTransition(targetStatus: "review" | "approved" | "published" | "draft") {
    if (selectedIds.length === 0) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const res = await createAdminApiClient().adminBulkTransitionTitles({
        ids: selectedIds,
        targetStatus,
      });
      const updated = res.data.filter((r) => r.status === "updated");
      const failed = res.data.filter((r) => r.status === "error");
      setSelectedIds([]);
      await refreshTitles();
      setStatusMessage(
        `${BULK_STATUS_LABEL[targetStatus] ?? `Moved to ${targetStatus}`}: ${updated.length} updated, ${failed.length} blocked.`,
      );
      if (failed.length > 0) {
        const labelById = new Map(filteredTitles.map((t) => [t.id, t.title]));
        const notes = failed
          .slice(0, 10)
          .map((f) => {
            const blockers = f.blockers && f.blockers.length > 0 ? ` (${f.blockers.join(", ")})` : "";
            return `${labelById.get(f.id) ?? f.id}: ${f.error ?? "Blocked"}${blockers}`;
          });
        if (failed.length > 10) notes.push(`+${failed.length - 10} more`);
        setErrorMessage(notes.join(" · "));
      }
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Bulk transition failed.");
    } finally {
      setBusy(false);
    }
  }

  /** Every title in the current library matching the active filters (all pages). */
  async function fetchAllFilteredTitles(): Promise<TitleDetailDto[]> {
    const client = createAdminApiClient();
    const query = filters.q.trim().toLowerCase();
    const out: TitleDetailDto[] = [];
    let p = 1;
    let pages = 1;
    do {
      const res = await client.adminListTitles({
        type: library.types.join(","),
        page: p,
        limit: 100,
      });
      pages = res.pagination.pages;
      for (const item of res.data) {
        if (query) {
          const hay = `${item.title} ${item.slug} ${item.synopsis ?? ""}`.toLowerCase();
          if (!hay.includes(query)) continue;
        }
        if (filters.status !== "all" && (item.editorialStatus ?? "draft") !== filters.status) continue;
        if (filters.type !== "all" && item.type !== filters.type) continue;
        if (filters.maturity !== "all" && item.maturityRating !== filters.maturity) continue;
        out.push(item);
      }
      p += 1;
    } while (p <= pages && p <= 100);
    return out;
  }

  async function handleSelectAllMatching() {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const all = await fetchAllFilteredTitles();
      setSelectedIds(all.map((t) => t.id));
      setStatusMessage(`Selected all ${all.length} title(s) matching current filters.`);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Unable to select all matching titles.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleApplyBulkTerritories() {
    if (selectedIds.length === 0) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const codes = Array.from(
      new Set(
        bulkTerritoryCountries
          .split(/[\s,;]+/)
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean),
      ),
    );
    const invalid = codes.filter((c) => !/^[A-Z]{2}$/.test(c));
    if (codes.length === 0) {
      setErrorMessage("Enter at least one 2-letter territory code (e.g. US, GB).");
      return;
    }
    if (invalid.length > 0) {
      setErrorMessage(`Invalid territory code(s): ${invalid.join(", ")}. Use 2-letter ISO codes.`);
      return;
    }
    setBusy(true);
    try {
      let targetIds = selectedIds;
      if (bulkTerritoryType !== "all") {
        // Resolve types across all pages so "Select all matching" selections
        // can be narrowed by media type too.
        const all = await fetchAllFilteredTitles();
        const typeById = new Map(all.map((t) => [t.id, t.type]));
        targetIds = selectedIds.filter((id) => {
          const known = typeById.get(id);
          if (known) return known === bulkTerritoryType;
          return filteredTitles.find((t) => t.id === id)?.type === bulkTerritoryType;
        });
      }
      if (targetIds.length === 0) {
        setErrorMessage(`No selected titles match media type "${bulkTerritoryType}".`);
        return;
      }
      const res = await createAdminApiClient().adminBulkUpsertTerritoryRights({
        ids: targetIds,
        countryCodes: codes,
        accessType: bulkTerritoryAccessType,
        isAllowed: bulkTerritoryAllowed,
        ...(bulkTerritoryValidUntil
          ? { validUntil: new Date(`${bulkTerritoryValidUntil}T23:59:59.000Z`).toISOString() }
          : {}),
      });
      const updated = res.data.filter((r) => r.status === "updated");
      const failed = res.data.filter((r) => r.status === "error");
      setBulkTerritoryOpen(false);
      setStatusMessage(
        `Territory rights (${codes.join(", ")} · ${bulkTerritoryAccessType}${bulkTerritoryAllowed ? "" : " · blocked"}): ${updated.length} title(s) updated, ${failed.length} failed.`,
      );
      if (failed.length > 0) {
        const labelById = new Map(filteredTitles.map((t) => [t.id, t.title]));
        setErrorMessage(
          failed
            .slice(0, 10)
            .map((f) => `${labelById.get(f.id) ?? f.id}: ${f.error ?? "failed"}`)
            .join(" · "),
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Bulk territory update failed.",
      );
    } finally {
      setBusy(false);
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
        {/* Per-library header block removed: the AdminShell title + toolbar
            carry the page; lists open straight into the filter/action bar. */}
        {/* StreamIt-Inspired Opposed 2-Cluster Studio Action & Filter Toolbar */}
        <section className="td-card admin-studio-toolbar" data-testid="content-toolbar">
          <div className="admin-toolbar-cluster admin-toolbar-cluster--left">
            <BadgeTag tone={selectedIds.length > 0 ? "coral" : "neutral"}>
              {selectedIds.length} selected
            </BadgeTag>
            <button
              type="button"
              className="admin-icon-action"
              disabled={busy || loadingTitles || totalTitles === 0}
              aria-label="Select all matching"
              title="Select every title matching the current filters across all pages"
              data-hint="Select all matching"
              data-hint-pos="bottom"
              onClick={() => void handleSelectAllMatching()}
            >
              <SelectAllIcon />
            </button>
            <button
              type="button"
              className="admin-icon-action"
              disabled={selectedIds.length === 0 || busy}
              aria-label="Submit for review"
              title="Submit all selected titles for editorial review"
              data-hint="Submit for review"
              data-hint-pos="bottom"
              onClick={() => void handleBulkTransition("review")}
            >
              <SendReviewIcon />
            </button>
            <button
              type="button"
              className="admin-icon-action"
              disabled={selectedIds.length === 0 || busy}
              aria-label={`Bulk approve (${selectedIds.length})`}
              title="Approve all selected titles (reviewer/publisher role)"
              data-hint="Bulk approve"
              data-hint-pos="bottom"
              onClick={() => void handleBulkTransition("approved")}
            >
              <ApproveCheckIcon />
            </button>
            <button
              type="button"
              className="admin-icon-action"
              disabled={selectedIds.length === 0 || busy}
              aria-label={`Bulk publish (${selectedIds.length})`}
              title="Publish all selected titles (reviewer/publisher role; territory right required)"
              data-hint="Bulk publish"
              data-hint-pos="bottom"
              onClick={() => void handleBulkTransition("published")}
            >
              <PublishRocketIcon />
            </button>
            <button
              type="button"
              className="admin-icon-action"
              disabled={selectedIds.length === 0 || busy}
              aria-label={`Send to draft (${selectedIds.length})`}
              title="Send all selected titles back to draft"
              data-hint="Send to draft"
              data-hint-pos="bottom"
              onClick={() => void handleBulkTransition("draft")}
            >
              <SendDraftIcon />
            </button>
            <button
              type="button"
              className="admin-icon-action"
              disabled={selectedIds.length === 0 || busy}
              aria-label={`Territorial rights (${selectedIds.length})`}
              title="Edit territorial rights for all selected titles"
              data-hint="Territorial rights"
              data-hint-pos="bottom"
              onClick={() => setBulkTerritoryOpen(true)}
            >
              <GlobeTerritoryIcon />
            </button>
            <button
              type="button"
              className="admin-icon-action"
              disabled={selectedIds.length === 0 || busy || deleting}
              aria-label={`Delete selected (${selectedIds.length})`}
              title="Delete all selected titles (published titles are blocked)"
              data-hint="Delete selected"
              data-hint-pos="bottom"
              onClick={() => setBulkDeleteConfirmOpen(true)}
            >
              <TrashDeleteIcon />
            </button>
          </div>

          <div className="admin-toolbar-cluster admin-toolbar-cluster--right">
            <select
              id="content-status-filter"
              aria-label="Editorial Status"
              className="td-input"
              style={{ width: "auto", minWidth: 132 }}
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

            {library.id === "seasons" || library.id === "episodes" ? (
              <div
                className="admin-row-actions"
                data-testid="parent-media-filter"
                style={{ gap: "8px", flexWrap: "wrap" }}
              >
                <input
                  type="search"
                  aria-label="Search TV shows"
                  placeholder="Search TV shows…"
                  className="td-input"
                  style={{ width: "auto", minWidth: 150 }}
                  value={parentSeriesQuery}
                  onChange={(e) => setParentSeriesQuery(e.target.value)}
                />
                <select
                  id="parent-series-filter"
                  aria-label="Filter by TV Show"
                  className="td-input"
                  style={{ width: "auto", minWidth: 170 }}
                  value={filters.seriesId}
                  onChange={(e) => {
                    setFilter("seriesId", e.target.value);
                    setFilter("seasonId", "all");
                    setPage(1);
                  }}
                >
                  <option value="all">All TV Shows</option>
                  {filteredSeriesOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
                {library.id === "episodes" ? (
                  <select
                    id="parent-season-filter"
                    aria-label="Filter by Season"
                    className="td-input"
                    style={{ width: "auto", minWidth: 150 }}
                    value={filters.seasonId}
                    onChange={(e) => {
                      setFilter("seasonId", e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="all">All Seasons</option>
                    {parentSeasonOptions.map((season) => {
                      const sNum = season.seasonNumber ?? season.metadata?.seasonNumber;
                      return (
                        <option key={season.id} value={season.id}>
                          {sNum != null ? `S${sNum}: ` : ""}
                          {season.title}
                        </option>
                      );
                    })}
                  </select>
                ) : null}
              </div>
            ) : null}

            <input
              type="search"
              aria-label="Search titles"
              name="contentSearch"
              className="td-input"
              style={{ width: "auto", minWidth: 190 }}
              value={filters.q}
              onChange={(e) => setFilter("q", e.target.value)}
              placeholder="Search title, slug, synopsis"
            />

            <button
              type="button"
              className="admin-icon-action admin-icon-action-count"
              aria-expanded={advancedFilterOpen}
              aria-label="Advanced filter"
              title="Open advanced catalog filters"
              data-hint="Advanced filter"
              data-hint-pos="bottom"
              data-count={advancedFilterCount > 0 ? advancedFilterCount : undefined}
              onClick={() => setAdvancedFilterOpen(true)}
            >
              <FilterSlidersIcon />
            </button>

            {library.id === "live" ? (
              <Link
                href="/content/live/schedule"
                className="admin-icon-action"
                aria-label="Live TV schedule"
                title="Open Live TV schedule & EPG editor"
                data-hint="Schedule & EPG"
                data-hint-pos="bottom"
              >
                <TvDeviceIcon />
              </Link>
            ) : null}

            <Link
              href={`/content/import-wizard?library=${library.id}`}
              className="admin-icon-action"
              aria-label={`Import ${library.label} titles`}
              title={`Import ${library.label} titles`}
              data-hint={`Import ${library.label} titles`}
              data-hint-pos="bottom"
            >
              <ImportDownloadIcon />
            </Link>

            <Link
              href={
                library.id === "live"
                  ? "/content/live/create"
                  : `/content/new?library=${library.id}`
              }
              className="admin-icon-action admin-icon-action--cta"
              aria-label="New draft"
              title="Create new editorial draft"
              data-hint="New draft"
              data-hint-pos="bottom"
            >
              <PlusCreateIcon />
            </Link>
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
                    imageUrl={
                      item.metadata?.posterUrl ??
                      item.metadata?.backdropUrl ??
                      null
                    }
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
                      {library.id === "tv" ? (
                        <>
                          <th scope="col">Seasons / Episodes</th>
                          <th scope="col">Year / Air Status</th>
                        </>
                      ) : null}
                      {library.id === "seasons" ? <th scope="col">Season #</th> : null}
                      {library.id === "episodes" ? <th scope="col">Episode / Runtime</th> : null}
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
                      const artworkUrl =
                        item.metadata?.posterUrl ?? item.metadata?.backdropUrl ?? null;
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
                              <div
                                className={`admin-media-thumb${artworkUrl ? " admin-media-thumb--image" : ""}`}
                                aria-hidden="true"
                              >
                                {artworkUrl ? (
                                  <img src={artworkUrl} alt="" loading="lazy" />
                                ) : (
                                  <span>{initials || "TD"}</span>
                                )}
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
                          {library.id === "tv" ? (
                            <>
                              <td>
                                <span className="admin-media-meta">
                                  {item.metadata?.numberOfSeasons ?? "—"} seasons ·{" "}
                                  {item.metadata?.numberOfEpisodes ?? "—"} episodes
                                </span>
                              </td>
                              <td>
                                <span className="admin-media-meta">
                                  {item.metadata?.year ?? "—"}
                                  {item.metadata?.inProduction
                                    ? " · In Production"
                                    : item.metadata?.releaseStatus
                                      ? ` · ${item.metadata.releaseStatus}`
                                      : ""}
                                </span>
                              </td>
                            </>
                          ) : null}
                          {library.id === "seasons" ? (
                            <td>
                              <span className="admin-media-meta">
                                {item.seasonNumber ?? item.metadata?.seasonNumber ?? "—"}
                              </span>
                            </td>
                          ) : null}
                          {library.id === "episodes" ? (
                            <td>
                              <span className="admin-media-meta">
                                {item.seasonNumber ?? item.metadata?.seasonNumber != null
                                  ? `S${item.seasonNumber ?? item.metadata?.seasonNumber}`
                                  : "S—"}
                                {" · "}
                                {item.episodeNumber ?? item.metadata?.episodeNumber != null
                                  ? `E${item.episodeNumber ?? item.metadata?.episodeNumber}`
                                  : "E—"}
                                {item.metadata?.runtimeMinutes
                                  ? ` · ${item.metadata.runtimeMinutes}m`
                                  : ""}
                              </span>
                            </td>
                          ) : null}
                          {library.showParentColumn ? (
                            <td>
                              {item.parentTitleId ? (
                                <Link href={`/content/${item.parentTitleId}`} className="admin-media-meta">
                                  {parentTitleMap.get(item.parentTitleId)?.title ??
                                    `${item.parentTitleId.slice(0, 8)}…`}
                                </Link>
                              ) : (
                                <span className="admin-media-meta">—</span>
                              )}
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

        {bulkTerritoryOpen ? (
          <div className="admin-filter-drawer-backdrop" role="presentation">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="bulk-territory-title"
              className="admin-card"
              data-testid="bulk-territory-dialog"
              style={{ maxWidth: "560px", margin: "8vh auto" }}
              onKeyDown={(e) => {
                if (e.key === "Escape" && !busy) setBulkTerritoryOpen(false);
              }}
            >
              <h2 id="bulk-territory-title">Bulk edit territorial rights</h2>
              <p className="admin-media-meta">
                Apply the same access terms to <strong>{selectedIds.length}</strong> selected
                title(s). Existing rights for the chosen territories are overwritten.
              </p>
              <div className="admin-stack-md">
                <Input
                  label="Territories (2-letter codes, comma separated)"
                  name="bulkTerritoryCountries"
                  value={bulkTerritoryCountries}
                  onChange={(e) => setBulkTerritoryCountries(e.target.value)}
                  placeholder="US, GB, NG"
                />
                <label htmlFor="bulk-territory-type" className="td-field">
                  <span className="td-label">Media type</span>
                  <select
                    id="bulk-territory-type"
                    className="td-input"
                    value={bulkTerritoryType}
                    onChange={(e) => setBulkTerritoryType(e.target.value)}
                  >
                    <option value="all">All selected types</option>
                    {library.types.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <label htmlFor="bulk-territory-access" className="td-field">
                  <span className="td-label">Access type</span>
                  <select
                    id="bulk-territory-access"
                    className="td-input"
                    value={bulkTerritoryAccessType}
                    onChange={(e) =>
                      setBulkTerritoryAccessType(
                        e.target.value as "svod" | "tvod" | "avod" | "free",
                      )
                    }
                  >
                    <option value="svod">SVOD</option>
                    <option value="tvod">TVOD</option>
                    <option value="avod">AVOD</option>
                    <option value="free">Free</option>
                  </select>
                </label>
                <label htmlFor="bulk-territory-until" className="td-field">
                  <span className="td-label">Valid until (optional)</span>
                  <input
                    id="bulk-territory-until"
                    type="date"
                    className="td-input"
                    value={bulkTerritoryValidUntil}
                    onChange={(e) => setBulkTerritoryValidUntil(e.target.value)}
                  />
                </label>
                <label
                  htmlFor="bulk-territory-allowed"
                  className="admin-toolbar-group"
                  style={{ gap: "8px", alignItems: "center" }}
                >
                  <input
                    id="bulk-territory-allowed"
                    type="checkbox"
                    checked={bulkTerritoryAllowed}
                    onChange={(e) => setBulkTerritoryAllowed(e.target.checked)}
                  />
                  <span>Allowed in these territories (uncheck to block)</span>
                </label>
              </div>
              <div className="admin-row-actions">
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => setBulkTerritoryOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  disabled={busy || selectedIds.length === 0}
                  loading={busy}
                  onClick={() => void handleApplyBulkTerritories()}
                >
                  Apply Territory Rights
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
